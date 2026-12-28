import argparse
import collections
import json
import mimetypes
import os
import re
import subprocess
import sys
import threading
import time
from datetime import datetime
from curl_cffi import CurlMime, requests
from dsk.pow import DeepSeekPOW

try:
    from mss import mss
    HAS_MSS = True
except Exception:
    HAS_MSS = False

try:
    from PIL import Image, ImageGrab
    HAS_IMAGEGRAB = True
except Exception:
    Image = None
    HAS_IMAGEGRAB = False

try:
    from gemini_bot import GeminiBot
    HAS_GEMINI = True
    GEMINI_ERR = ""
except Exception as e:
    HAS_GEMINI = False
    GEMINI_ERR = str(e)

try:
    from aistudio_bot import AIStudioBot
    HAS_AISTUDIO = True
    AISTUDIO_ERR = ""
except Exception as e:
    HAS_AISTUDIO = False
    AISTUDIO_ERR = str(e)

# Token is NOT hardcoded anymore - source of truth is dsk/cookies.json (field "token").
# When the token expires (40003 / HTTP 401), the agent tries to refresh via browser.
from dsk.token_manager import (
    load_token_from_cookies as _load_tok,
    save_token_to_cookies as _save_tok,
    refresh_token_via_browser as _refresh_tok,
    check_token_valid as _check_tok,
    refresh_token_silent as _refresh_tok_silent,
)
from dsk.accounts import (
    load_accounts as _load_accounts,
    find_account as _find_account,
    ensure_account_cookies_file as _ensure_acc_cookies,
    ensure_accounts_file as _ensure_accounts_file,
)
from dsk.agent_tools import (
    grep_files as _grep_files,
    git_status as _git_status, git_diff as _git_diff, git_log as _git_log, git_commit as _git_commit,
    checkpoint_create as _cp_create, checkpoint_list as _cp_list, checkpoint_restore as _cp_restore,
    todo_set as _todo_set, todo_get as _todo_get, todo_update as _todo_update,
    web_fetch as _web_fetch,
)
TOKEN = _load_tok() or os.environ.get("DEEPSEEK_TOKEN", "")
SHARED_DIR = os.path.abspath("./workspace")
SPLIT_DIR_1 = os.path.abspath("./workspace_1")
SPLIT_DIR_2 = os.path.abspath("./workspace_2")
os.makedirs(SHARED_DIR, exist_ok=True)

SYS_FILE = os.path.abspath("./system.txt")
COOKIES_FILE = os.path.abspath("dsk/cookies.json")
_DEFAULT_PROFILE_DIR = os.path.abspath("dsk/deepseek_profile")

MIN_MSG_INTERVAL_SEC = 10.0  # 10s gap for DeepSeek/Gemini (Hydrogen has 0s!)
IMAGE_EXTS = (".png", ".jpg", ".jpeg", ".webp")

# --- Agent context persistence (compact, bot-written) ---
# Every N steps the bot is asked to (re)write a compact context file in the workspace.
# Used to preserve working state across account switches / restarts.
AGENT_CONTEXT_INTERVAL = 10          # steps between checkpoints (0 = disabled)
AGENT_CONTEXT_MAX_CHARS = 2000       # hard cap when reading context file
AGENT_CONTEXT_FILENAME = ".agent_context_{aid}.md"

# --- Configurable at runtime (/timeout, /autovision) ---
RUN_TIMEOUT_SEC = 500
AUTO_VISION_MAX = 1

# --- Read cache (token savings) ---
# Key: absolute path. Value: (mtime, size, set_of_ranges).
# If file unchanged and same range -> skip content (CACHE HIT).
READ_CACHE = {}
READ_CACHE_LOCK = threading.Lock()

# --- Session stats (/stats) ---
STATS = {
    "reads": 0,
    "read_cache_hits": 0,
    "chars_sent": 0,
    "cmds": 0,
    "patches": 0,
    "files_written": 0,
}

PRINT_LOCK = threading.Lock()
POW_LOCK = threading.Lock()
FILE_LOCK = threading.Lock()
DS_SLOT_LOCK = threading.Lock()
_NEXT_DS_ALLOWED_TIME = 0.0

if os.path.exists(COOKIES_FILE):
    try:
        with open(COOKIES_FILE, "r", encoding="utf-8") as f:
            cookie_cfg = json.load(f)
    except Exception:
        cookie_cfg = {}
else:
    cookie_cfg = {}

COOKIES = cookie_cfg.get("cookies", {})
USER_AGENT = cookie_cfg.get(
    "user_agent",
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
)

BASE_URL = "https://chat.deepseek.com/api/v0"
BASE_HEADERS = {
    "authorization": f"Bearer {TOKEN}",
    "origin": "https://chat.deepseek.com",
    "referer": "https://chat.deepseek.com/",
    "user-agent": USER_AGENT,
    "x-client-platform": "web",
    "x-client-version": "2.7.0",
}
JSON_H = {"content-type": "application/json"}


def _update_token(new_token: str):
    """Sets new token and updates Authorization header in BASE_HEADERS."""
    global TOKEN
    TOKEN = (new_token or "").strip()
    BASE_HEADERS["authorization"] = f"Bearer {TOKEN}"
    try:
        _save_tok(TOKEN)
    except Exception:
        pass

BASE_SYS_PROMPT = """Autonomous engineer (Windows, `workspace` directory). Analyze, code, test and fix.

Token savings:
- While working return ONLY tool blocks (zero comments). Summarize briefly before `[[DONE]]`.
- Batch actions (many `[[READ]]`/`[[PATCH]]`/`[[FILE]]`) and CMD commands with &&.
- For small changes use `[[PATCH]]` instead of `[[FILE]]`.
- Do not repeat `[[READ]]` for known files; limit logs in `[[RUN]]`.
- Images `.png`/`.jpg` from `[[RUN]]` arrive automatically - do not duplicate `[[INSPECT]]`.

Tools (`[[...]]`, paths without `workspace/`):
1. Write file:
[[FILE:file.ext]]
content
[[END_FILE]]
2. Point edit:
[[PATCH:file.ext]]
<<<OLD
old
===
new
>>>
[[END_PATCH]]
3. Read (opt. `:from-to`): `[[READ:file.ext]]`
4. CMD (no PowerShell Start-Job):
[[RUN]]
command
[[END_RUN]]
5. Desktop screenshot: `[[SCREENSHOT:name.png]]`
6. Image preview: `[[INSPECT:name.png]]`
7. **Grep** (search in files): `[[GREP:pattern]]`, optionally `|ext=.py,.txt` `|literal` `|-i` `|max=100`
8. **Git**: `[[GIT:status]]`, `[[GIT:diff]]`, `[[GIT:diff staged]]`, `[[GIT:log 20]]`, `[[GIT:commit change description]]`
9. **Checkpoint** (undo): `[[CHECKPOINT:create label]]`, `[[CHECKPOINT:list]]`, `[[CHECKPOINT:restore]]` (restores latest), `[[CHECKPOINT:restore cp_123]]`
10. **TODO plan**: `[[TODO:item1 | item2 | item3]]`, `[[TODO:]]` (preview), `[[TODO:done 2]]`, `[[TODO:undone 2]]`
11. **Web fetch**: `[[WEB:https://...]]` (fetches page text)
12. Done (separate line after tests): `[[DONE]]`

The user can inject messages at any time while you work - they appear as "[USER MESSAGE - injected while you were working]" at your next step; read and act on them.
Greetings/general questions: plain text without tools."""

TEAM_LEAD_RULES = """[TEAM - LEADER (AGENT 1)]
You work in parallel with AGENT 2 in the same `workspace`. Partner sees only files, board and `[[MSG]]...[[END_MSG]]` messages (does not see plain text!).
Team tools: `[[MSG]]...[[END_MSG]]`, `[[CLAIM:what you do / files]]`, `[[WAIT]]`.
Zasady:
1. In step 1 send AGENT 2 a briefing via `[[MSG]]...[[END_MSG]]` (project, known bugs, tasks/files, instruction to send results via `[[MSG]]`).
2. Claim your part (`[[CLAIM:...]]`) and act immediately (`[[READ:...]]`/`[[PATCH:...]]`/`[[FILE:...]]`/`[[RUN]]`/`[[SCREENSHOT:...]]`).
3. Do not write `[[DONE]]` until the whole project is checked."""

TEAM_PARTNER_RULES = """[TEAM - PARTNER (AGENT 2)]
You work in parallel with AGENT 1 in the same `workspace`. AGENT 1 sees only files and `[[MSG]]...[[END_MSG]]` messages (does not see plain text!).
Team tools: `[[MSG]]...[[END_MSG]]`, `[[CLAIM:what you do / files]]`, `[[WAIT]]`.
Rules:
1. Read the briefing in [MESSAGES FROM PARTNER].
2. Do not create many `audit_*.py` files - use one working file and one clean fix file.
3. Claim your part (`[[CLAIM:...]]`), read/test (`[[READ:...]]`/`[[RUN]]`), use `[[PATCH:...]]` for small changes.
4. After tests send AGENT 1 concrete results, error lines and fixes via `[[MSG]]...[[END_MSG]]` (without a report `[[DONE]]` will be rejected)."""

EVENT_LOCK = threading.Lock()
EVENT_LISTENERS = []
EVENT_HISTORY = collections.deque(maxlen=600)
_EVENT_SEQ = 0
_ANSI_RE = re.compile(r"\x1b\[[0-9;?]*[A-Za-z]")


def emit_event(kind: str, data: dict = None, store_history: bool = True):
    global _EVENT_SEQ
    with EVENT_LOCK:
        _EVENT_SEQ += 1
        ev = {
            "id": _EVENT_SEQ,
            "ts": time.time(),
            "kind": kind,
            **(data or {}),
        }
        if store_history:
            EVENT_HISTORY.append(ev)
        listeners = list(EVENT_LISTENERS)
    for cb in listeners:
        try:
            cb(ev)
        except Exception:
            pass


def register_event_listener(cb):
    with EVENT_LOCK:
        if cb not in EVENT_LISTENERS:
            EVENT_LISTENERS.append(cb)


def unregister_event_listener(cb):
    with EVENT_LOCK:
        if cb in EVENT_LISTENERS:
            EVENT_LISTENERS.remove(cb)


def get_event_history(limit: int = 250) -> list:
    with EVENT_LOCK:
        items = list(EVENT_HISTORY)
    return items[-limit:]


def safe_print(*args, **kwargs):
    with PRINT_LOCK:
        print(*args, **kwargs)
    try:
        sep = kwargs.get("sep", " ")
        msg = sep.join(str(a) for a in args)
        clean = _ANSI_RE.sub("", msg).strip("\r\n")
        if clean:
            emit_event("log", {"text": clean})
    except Exception:
        pass


def _interruptible_sleep(seconds: float, stop_event: threading.Event = None) -> bool:
    end_t = time.time() + seconds
    while time.time() < end_t:
        if stop_event is not None and stop_event.is_set():
            return False
        time.sleep(min(0.25, max(0.0, end_t - time.time())))
    return True


def _wait_for_ds_slot(min_gap: float = MIN_MSG_INTERVAL_SEC, stop_event: threading.Event = None) -> bool:
    global _NEXT_DS_ALLOWED_TIME
    with DS_SLOT_LOCK:
        now = time.time()
        wait_until = max(now, _NEXT_DS_ALLOWED_TIME)
        _NEXT_DS_ALLOWED_TIME = wait_until + min_gap
    delay = wait_until - time.time()
    if delay > 0.2:
        safe_print(f"[DeepSeek anti-bot] Waiting {delay:.1f}s before sending message...")
        return _interruptible_sleep(delay, stop_event=stop_event)
    return True


def _mark_ds_finished(min_gap: float = MIN_MSG_INTERVAL_SEC):
    global _NEXT_DS_ALLOWED_TIME
    with DS_SLOT_LOCK:
        _NEXT_DS_ALLOWED_TIME = max(_NEXT_DS_ALLOWED_TIME, time.time() + min_gap)


def has_standalone_done(text: str) -> bool:
    cleaned = re.sub(r"(?:<<<|\[\[)FILE:[^\n>\]]+(?:>>>|\]\]).*?(?:<<<|\[\[)END_FILE(?:>>>|\]\])", "", text, flags=re.S)
    cleaned = re.sub(r"(?:<<<|\[\[)PATCH:[^\n>\]]+(?:>>>|\]\]).*?(?:<<<|\[\[)END_PATCH(?:>>>|\]\])", "", cleaned, flags=re.S)
    cleaned = re.sub(r"(?:<<<|\[\[)MSG(?:>>>|\]\]).*?(?:<<<|\[\[)END_MSG(?:>>>|\]\])", "", cleaned, flags=re.S)
    cleaned = re.sub(r"(?:<<<|\[\[)RUN(?:>>>|\]\]).*?(?:<<<|\[\[)END_RUN(?:>>>|\]\])", "", cleaned, flags=re.S)
    cleaned = re.sub(r"(?:<<<|\[\[)CLAIM(?:>>>|\]\]).*?(?:<<<|\[\[)END_CLAIM(?:>>>|\]\])", "", cleaned, flags=re.S)
    cleaned = re.sub(r"(?:<<<|\[\[)MSG:[^\n>\]]+(?:>>>|\]\])", "", cleaned, flags=re.S)
    cleaned = re.sub(r"(?:<<<|\[\[)CLAIM:[^\n>\]]+(?:>>>|\]\])", "", cleaned, flags=re.S)
    cleaned = re.sub(r"```.*?```", "", cleaned, flags=re.S)
    cleaned = re.sub(r"`[^`\n]*(?:<<<DONE>>>|\[\[DONE\]\])[^`\n]*`", "", cleaned)

    if re.search(r"^\s*(?:<<<DONE>>>|\[\[DONE\]\])\s*$", cleaned, re.M):
        return True
    stripped = cleaned.rstrip()
    if stripped.endswith("<<<DONE>>>") or stripped.endswith("[[DONE]]"):
        return True
    return False


def get_custom_system_prompt() -> str:
    if os.path.exists(SYS_FILE):
        try:
            with open(SYS_FILE, "r", encoding="utf-8") as f:
                return f.read().strip()
        except Exception:
            pass
    return ""


def set_custom_system_prompt(text: str):
    with open(SYS_FILE, "w", encoding="utf-8") as f:
        f.write(text.strip() + "\n")


def _agent_ctx_path(work_dir: str, agent_id: int) -> str:
    return os.path.join(work_dir, AGENT_CONTEXT_FILENAME.format(aid=agent_id))


def _read_agent_ctx(work_dir: str, agent_id: int, max_chars: int = AGENT_CONTEXT_MAX_CHARS) -> str:
    p = _agent_ctx_path(work_dir, agent_id)
    if not os.path.exists(p):
        return ""
    try:
        with open(p, "r", encoding="utf-8", errors="replace") as f:
            txt = f.read()
    except Exception:
        return ""
    txt = txt.strip()
    if len(txt) > max_chars:
        txt = txt[:max_chars] + "\n...[truncated]"
    return txt


def _context_checkpoint_instruction(agent_id: int) -> str:
    fn = AGENT_CONTEXT_FILENAME.format(aid=agent_id)
    return (
        f"[SYSTEM - CONTEXT CHECKPOINT]\n"
        f"Before continuing, (re)write the compact context file `{fn}` in the workspace "
        f"(max ~1500 chars, plain markdown). It is what a future account/session will read "
        f"to pick up where you left off.\n"
        f"Include:\n"
        f"- Task: what is the current goal (1-2 sentences)\n"
        f"- Done: what is already finished (bullet list)\n"
        f"- Files: paths of created/modified files (short)\n"
        f"- Findings: key bugs, decisions, blockers\n"
        f"- Next: next concrete steps\n\n"
        f"Use exactly: [[FILE:{fn}]]\n(content)\n[[END_FILE]]\n"
        f"Keep it SMALL - do not dump the whole chat. Then continue with your normal next step."
    )


def build_effective_prompt(
    task_text: str,
    include_base_sys: bool,
    team_rules_block: str = "",
    team_role_header: str = "",
    board_snapshot: str = "",
    inbox_msgs: list = None,
) -> str:
    parts = []
    if include_base_sys:
        parts.append(BASE_SYS_PROMPT)
        custom_sys = get_custom_system_prompt()
        if custom_sys:
            parts.append(f"[ADDITIONAL USER GUIDELINES]:\n{custom_sys}")
    if team_rules_block:
        parts.append(team_rules_block)
    if team_role_header:
        parts.append(team_role_header)
    if board_snapshot:
        parts.append(f"[SHARED TEAM BOARD]:\n{board_snapshot}")
    if inbox_msgs:
        parts.append("[MESSAGES FROM PARTNER]:\n" + "\n\n".join(inbox_msgs))
    parts.append(task_text)
    return "\n\n".join(parts)


def fmt_time(ts) -> str:
    try:
        return datetime.fromtimestamp(float(ts)).strftime("%d.%m.%Y %H:%M")
    except Exception:
        return ""


def _downscale_screenshot(path: str, max_width: int = 1280):
    if Image is None or not os.path.exists(path):
        return
    try:
        with Image.open(path) as img:
            w, h = img.size
            if w > max_width:
                nh = max(1, int(h * (max_width / w)))
                img = img.resize((max_width, nh), Image.LANCZOS)
            img.save(path, optimize=True)
    except Exception:
        pass


def _take_desktop_screenshot(out_path: str) -> bool:
    if HAS_MSS:
        try:
            with mss() as sct:
                # BUGFIX: sct.shot() doklada wlasne rozszerzenie do output,
                # wiec podajac sciezke z .png dostawalismy shot.png.png
                # i os.path.exists(out_path) zwracalo False (zawsze fallback).
                mon = sct.monitors[0] if sct.monitors else sct.monitors[1]
                shot = sct.grab(mon)
                shot.save(out_path)
            if os.path.exists(out_path):
                _downscale_screenshot(out_path)
                return True
        except Exception:
            pass
    if HAS_IMAGEGRAB:
        try:
            img = ImageGrab.grab()
            img.save(out_path)
            if os.path.exists(out_path):
                _downscale_screenshot(out_path)
                return True
        except Exception:
            pass
    return False


class TeamBoard:
    def __init__(self):
        self.lock = threading.Lock()
        self.claims = []
        self.events = []
        self.file_owners = {}
        self.inboxes = {1: [], 2: []}
        self.done_flags = {1: False, 2: False}
        self.total_msgs_sent = {1: 0, 2: 0}
        self.needs_report = {1: False, 2: False}
        self.wake_events = {1: threading.Event(), 2: threading.Event()}
        self.initial_ready = threading.Event()

    def reset(self):
        with self.lock:
            self.claims.clear()
            self.events.clear()
            self.file_owners.clear()
            self.inboxes = {1: [], 2: []}
            self.done_flags = {1: False, 2: False}
            self.total_msgs_sent = {1: 0, 2: 0}
            self.needs_report = {1: False, 2: False}
            self.wake_events[1].clear()
            self.wake_events[2].clear()
            self.initial_ready.clear()

    def add_claim(self, agent_id: int, text: str):
        with self.lock:
            self.claims.append((agent_id, text.strip()))

    def add_event(self, agent_id: int, text: str):
        with self.lock:
            self.events.append(f"[AGENT {agent_id}] {text.strip()}")
            if len(self.events) > 25:
                self.events = self.events[-25:]

    def mark_worked(self, agent_id: int):
        with self.lock:
            self.needs_report[agent_id] = True

    def set_file_owner(self, rel_path: str, agent_id: int):
        with self.lock:
            self.file_owners[rel_path] = agent_id

    def send_msg(self, from_id: int, to_id: int, text: str):
        with self.lock:
            self.inboxes[to_id].append(f"Od AGENT {from_id}:\n{text.strip()}")
            self.total_msgs_sent[from_id] += 1
            self.needs_report[from_id] = False
            self.wake_events[to_id].set()

    def must_report_before_done(self, agent_id: int) -> bool:
        with self.lock:
            if agent_id == 2 and self.total_msgs_sent[2] == 0:
                return True
            return self.needs_report[agent_id]

    def has_inbox(self, agent_id: int) -> bool:
        with self.lock:
            return len(self.inboxes[agent_id]) > 0

    def pop_inbox(self, agent_id: int) -> list:
        with self.lock:
            msgs = list(self.inboxes[agent_id])
            self.inboxes[agent_id].clear()
            return msgs

    def set_done(self, agent_id: int, val: bool):
        partner_id = 2 if agent_id == 1 else 1
        with self.lock:
            self.done_flags[agent_id] = val
            self.wake_events[partner_id].set()

    def snapshot(self, work_dir: str) -> str:
        with self.lock:
            claims_str = "\n".join(
                f"- AGENT {aid}: {txt}" for aid, txt in self.claims
            ) or "(no claims - board empty)"
            events_str = "\n".join(self.events[-8:]) or "(no actions)"
            owners_copy = dict(self.file_owners)
            d1 = "READY" if self.done_flags[1] else "WORKING"
            d2 = "READY" if self.done_flags[2] else "WORKING"

        code_files = []
        other_files = []
        try:
            for root, dirs, fnames in os.walk(work_dir):
                dirs[:] = [d for d in dirs if not d.startswith(("__pycache__", ".bak", ".git", "venv"))]
                for fn in fnames:
                    rel = os.path.relpath(os.path.join(root, fn), work_dir)
                    owner = owners_copy.get(rel)
                    tag = f" (author: AGENT {owner})" if owner else ""
                    entry = f"{rel}{tag}"
                    if fn.lower().endswith((".py", ".json", ".md", ".txt", ".bat", ".ps1")):
                        code_files.append(entry)
                    else:
                        other_files.append(entry)
        except Exception:
            pass

        prioritized = sorted(code_files) + sorted(other_files)
        files_str = ", ".join(prioritized[:30]) or "(empty)"
        if len(prioritized) > 30:
            files_str += f" ... (+{len(prioritized) - 30} more)"

        return (
            f"Status: AGENT 1 [{d1}] | AGENT 2 [{d2}]\n"
            f"Files in workspace: {files_str}\n"
            f"Task claims (CLAIM):\n{claims_str}\n"
            f"Recent team actions and results:\n{events_str}"
        )


class DeepSeekStreamParser:
    """Assembles DeepSeek SSE stream (p/o/v patches). Fragment type tracked independently of printing."""

    def __init__(self):
        self.path = ""
        self.ftype = "RESPONSE"

    def feed(self, obj: dict) -> list:
        out = []
        self._apply(obj.get("p"), obj.get("o"), obj.get("v"), out)
        return out

    def _emit(self, text, out):
        if text:
            _ft = (self.ftype or "").upper()
            _is_think = ("THINK" in _ft) or ("REASON" in _ft)
            out.append(("think" if _is_think else "answer", text))

    def _add_fragments(self, fragments, out):
        for f in fragments:
            if isinstance(f, dict):
                self.ftype = str(f.get("type") or "RESPONSE").upper()
                self._emit(f.get("content"), out)
        # subsequent chunks without "p" belong to the last fragment content
        self.path = "response/fragments/-1/content"

    def _apply(self, p, o, v, out):
        if p is not None:
            self.path = p
        path = self.path

        if isinstance(v, dict):
            if "response" in v:  # first packet: whole message
                self._add_fragments(v["response"].get("fragments") or [], out)
        elif isinstance(v, list):
            if o == "BATCH":
                for op in v:
                    self._apply(f"{path}/{op.get('p', '')}", op.get("o"), op.get("v"), out)
            elif path.endswith("fragments"):  # NEW fragment, e.g. start of response
                self._add_fragments(v, out)
        elif isinstance(v, str) and path.endswith("content"):
            if path.endswith("thinking_content"):  # starszy format
                self.ftype = "THINK"
            elif path == "response/content":
                self.ftype = "RESPONSE"
            self._emit(v, out)


class DeepSeekBot:
    def __init__(self, account: dict = None):
        self.account = account or {}
        self.account_id = self.account.get("id") or "acc1"
        self.account_label = self.account.get("label") or self.account_id
        self.cookies_file = self.account.get("cookies") or COOKIES_FILE
        self.profile_dir = self.account.get("profile") or str(_DEFAULT_PROFILE_DIR)
        _ensure_acc_cookies(self.account) if self.account else None
        self.pow_solver = DeepSeekPOW()
        self.session_id = None
        self.current_title = "(new chat)"
        self.parent_id = None
        self.is_loaded_history = False
        self.cached_sessions = []
        self.thinking_enabled = True
        self.search_enabled = False
        self.show_thoughts = True
        self.last_think = ""
        self.token = ""
        self.cookies = {}
        self.user_agent = USER_AGENT
        self.headers = {}
        self._load_credentials()

    def _load_credentials(self):
        """Loads token/cookies/UA for THIS account from its own cookies file."""
        cfg = {}
        try:
            with open(self.cookies_file, "r", encoding="utf-8") as f:
                cfg = json.load(f) or {}
        except Exception:
            cfg = {}
        tok = (cfg.get("token") or "").strip()
        if not tok:
            try:
                tok = (_load_tok(self.cookies_file) or "").strip()
            except Exception:
                tok = ""
        if not tok and self.account_id == "acc1":
            tok = os.environ.get("DEEPSEEK_TOKEN", "") or TOKEN
        self.token = tok
        self.cookies = cfg.get("cookies", {}) or {}
        self.user_agent = cfg.get("user_agent") or USER_AGENT
        self.headers = {
            "authorization": f"Bearer {self.token}",
            "origin": "https://chat.deepseek.com",
            "referer": "https://chat.deepseek.com/",
            "user-agent": self.user_agent,
            "x-client-platform": "web",
            "x-client-version": "2.7.0",
        }

    def set_token(self, new_token: str):
        self.token = (new_token or "").strip()
        self.headers["authorization"] = f"Bearer {self.token}"
        try:
            _save_tok(self.token, cookies_file=self.cookies_file)
        except Exception:
            pass
        # After a re-login the browser has fresh cookies + UA. Reload them from the
        # cookies file so requests keep using the SAME session instead of stale
        # cookies (stale cookies made DeepSeek treat it as a brand-new chat).
        self.reload_cookies_from_file()

    def reload_cookies_from_file(self):
        try:
            with open(self.cookies_file, "r", encoding="utf-8") as f:
                cfg = json.load(f) or {}
        except Exception:
            return
        ck = cfg.get("cookies") or {}
        if ck:
            self.cookies = ck
        ua = cfg.get("user_agent") or ""
        if ua:
            self.user_agent = ua
            self.headers["user-agent"] = ua

    def refresh_token_interactive(self, login_timeout: int = 300):
        new_tok = _refresh_tok(
            interactive=True,
            login_timeout=login_timeout,
            headless=False,
            cookies_file=self.cookies_file,
            profile_dir=self.profile_dir,
            force_relogin=bool(self.token),
            ignore_token=self.token,
        )
        if new_tok:
            self.set_token(new_tok)
        return new_tok

    def _unwrap(self, res):
        try:
            data = res.json()
        except Exception:
            raise RuntimeError(f"HTTP error {res.status_code}: {res.text[:200]}")
        if data.get("code") != 0:
            raise RuntimeError(f"API error {data.get('code')}: {data.get('msg')}")
        d = data.get("data") or {}
        return d.get("biz_data", d)

    def _get(self, path, params=None):
        r = requests.get(
            f"{BASE_URL}{path}",
            headers=self.headers,
            cookies=self.cookies,
            params=params,
            impersonate="chrome120",
            timeout=30,
        )
        return self._unwrap(r)

    def _post(self, path, payload):
        r = requests.post(
            f"{BASE_URL}{path}",
            headers={**self.headers, **JSON_H},
            cookies=self.cookies,
            json=payload,
            impersonate="chrome120",
            timeout=30,
        )
        return self._unwrap(r)

    def list_models(self):
        return ["deepseek-chat (V3/Flash)", "deepseek-reasoner (R1 Thinking)"]

    def create_session(self, title=None) -> str:
        biz = self._post("/chat_session/create", {"agent": "chat"})
        self.session_id = (biz.get("chat_session") or biz)["id"]
        self.parent_id = None
        self.is_loaded_history = False
        self.current_title = title or "(new chat)"
        return self.session_id

    def list_sessions(self) -> list:
        biz = self._get("/chat_session/fetch_page", {"lte_cursor.pinned": "false"})
        sessions = (biz or {}).get("chat_sessions") or []
        self.cached_sessions = []
        for s in sessions[:30]:
            self.cached_sessions.append({
                "id": s.get("id"),
                "title": s.get("title") or "(untitled)",
                "updated_at": s.get("updated_at"),
            })
        return self.cached_sessions

    def open_session(self, sid: str, title: str = None) -> tuple:
        try:
            biz = self._get("/chat/history_messages", {"chat_session_id": sid})
            messages = (biz or {}).get("chat_messages") or []
            best_id = None
            best_num = -1
            last_preview = ""
            for m in messages:
                mid = m.get("message_id") if m.get("message_id") is not None else m.get("id")
                if mid is None:
                    continue
                try:
                    num = int(mid)
                    if num >= best_num:
                        best_num = num
                        best_id = mid
                except Exception:
                    best_id = mid

            if messages:
                last_m = messages[-1]
                frs = last_m.get("fragments")
                if frs:
                    last_preview = "".join(
                        f.get("content", "") for f in frs if str(f.get("type", "")).upper() != "THINK"
                    )
                else:
                    last_preview = last_m.get("content") or ""
                last_preview = last_preview.strip().replace("\n", " ")[:140]

            self.session_id = sid
            self.parent_id = best_id
            self.is_loaded_history = bool(messages)
            self.current_title = title or "(loaded chat)"
            return True, len(messages), last_preview
        except Exception as e:
            safe_print(f"[Chat open error]: {e}")
            return False, 0, ""

    def delete_session(self, sid: str):
        self._post("/chat_session/delete", {"chat_session_id": sid})
        if self.session_id == sid:
            self.create_session()

    def rename_session(self, sid: str, new_title: str):
        self._post("/chat_session/update_title", {"chat_session_id": sid, "title": new_title})
        if self.session_id == sid:
            self.current_title = new_title

    def _solve_pow(self, target="/api/v0/chat/completion") -> str:
        ch_biz = self._post("/chat/create_pow_challenge", {"target_path": target})
        with POW_LOCK:
            return self.pow_solver.solve_challenge(ch_biz["challenge"])

    def upload_file(self, file_path: str):
        if not os.path.exists(file_path):
            return None
        mp = None
        try:
            filename = os.path.basename(file_path)
            ctype = mimetypes.guess_type(filename)[0] or "image/png"
            safe_print(f"[DeepSeek] Sending image for analysis: {filename}...")
            upload_pow = self._solve_pow("/api/v0/file/upload_file")

            mp = CurlMime()
            mp.addpart(
                name="file",
                content_type=ctype,
                filename=filename,
                local_path=file_path,
            )
            res = requests.post(
                f"{BASE_URL}/file/upload_file",
                headers={**self.headers, "x-ds-pow-response": upload_pow},
                cookies=self.cookies,
                multipart=mp,
                impersonate="chrome120",
                timeout=30,
            )
            data = res.json()
            if data.get("code") == 0:
                biz = data.get("data", {}).get("biz_data", {})
                fid = biz.get("id") or biz.get("file_id")
                safe_print(f"[DeepSeek] Image attached (ID: {fid})")
                return fid
            safe_print(f"[DeepSeek] Image upload error: {data}")
        except Exception as e:
            safe_print(f"[DeepSeek] Image upload error: {e}")
        finally:
            if mp is not None:
                try:
                    mp.close()
                except Exception:
                    pass
        return None

    def ask(self, prompt_text: str, files=None, stream_print: bool = True, stop_event: threading.Event = None) -> str:
        self.last_think = ""
        self.last_limit_hit = False
        if not self.session_id:
            self.create_session()

        ref_file_ids = []
        if files:
            for fp in files:
                fid = self.upload_file(fp)
                if fid:
                    ref_file_ids.append(fid)

        for attempt in range(3):
            if not _wait_for_ds_slot(MIN_MSG_INTERVAL_SEC, stop_event=stop_event):
                return ""

            pow_header = self._solve_pow("/api/v0/chat/completion")
            stream_headers = {
                **self.headers,
                **JSON_H,
                "accept": "text/event-stream",
                "x-ds-pow-response": pow_header,
            }
            payload = {
                "chat_session_id": self.session_id,
                "parent_message_id": self.parent_id,
                "prompt": prompt_text,
                "ref_file_ids": ref_file_ids,
                "thinking_enabled": self.thinking_enabled,
                "search_enabled": self.search_enabled and not ref_file_ids,
            }

            res = requests.post(
                f"{BASE_URL}/chat/completion",
                headers=stream_headers,
                cookies=self.cookies,
                json=payload,
                stream=True,
                impersonate="chrome120",
                timeout=(15, 240),
            )

            full_response = ""
            full_think = ""
            in_think = False
            rate_limited = False
            invalid_token = False
            parser = DeepSeekStreamParser()

            if res.status_code == 401:
                invalid_token = True

            for raw_line in res.iter_lines():
                if stop_event is not None and stop_event.is_set():
                    break
                line = raw_line.decode("utf-8", errors="ignore").strip()
                if not line:
                    continue

                if not line.startswith("data:"):
                    if line.startswith("{"):
                        try:
                            err_obj = json.loads(line)
                            code = err_obj.get("code")
                            if code in (40006, 40004, 429):
                                rate_limited = True
                            elif code == 40003:
                                invalid_token = True
                            elif code != 0:
                                safe_print(f"\n[DeepSeek server error]: {err_obj.get('msg')} (code {code})")
                        except Exception:
                            pass
                    continue

                data_content = line[5:].strip()
                if not data_content or data_content == "[DONE]":
                    continue

                try:
                    msg_obj = json.loads(data_content)
                    if "response_message_id" in msg_obj:
                        self.parent_id = msg_obj["response_message_id"]

                    v = msg_obj.get("v")
                    if isinstance(v, dict) and v.get("response", {}).get("message_id"):
                        self.parent_id = v["response"]["message_id"]

                    for kind, txt in parser.feed(msg_obj):
                        aid_tag = getattr(self, "_agent_id", 1)
                        if kind == "think":
                            full_think += txt
                            if self.show_thoughts:
                                emit_event("stream_chunk", {"agent_id": aid_tag, "chunk_kind": "think", "text": txt}, store_history=False)
                            if stream_print and self.show_thoughts:
                                if not in_think:
                                    print("\033[90m[thinking] ", end="", flush=True)
                                    in_think = True
                                print(txt, end="", flush=True)
                        else:
                            if in_think:
                                if stream_print:
                                    print("\033[0m\n")
                                in_think = False
                            full_response += txt
                            emit_event("stream_chunk", {"agent_id": aid_tag, "chunk_kind": "answer", "text": txt}, store_history=False)
                            if stream_print:
                                print(txt, end="", flush=True)
                except Exception:
                    pass

            if stream_print:
                if in_think:
                    print("\033[0m")
                print()

            _mark_ds_finished(MIN_MSG_INTERVAL_SEC)

            self.last_think = full_think

            if invalid_token:
                if attempt < 2:
                    safe_print(f"\n[Token:{self.account_id}] Token expired (error 40003/401). Trying silent refresh (attempt {attempt + 1}/3)...")
                    new_tok = ""
                    try:
                        new_tok = _refresh_tok_silent(
                            cookies_file=self.cookies_file,
                            profile_dir=self.profile_dir,
                            old_token=self.token,
                        ) or ""
                    except Exception as _e:
                        safe_print(f"[Token:{self.account_id}] Silent refresh error: {_e}")
                    if new_tok:
                        self.set_token(new_tok)
                        safe_print(f"[Token:{self.account_id}] Refreshed silently. Retrying request...")
                        continue
                    safe_print(f"[Token:{self.account_id}] Silent refresh failed. Falling back to browser login (interactive)...")
                    try:
                        new_tok = self.refresh_token_interactive(login_timeout=300)
                    except Exception as _e:
                        safe_print(f"[Token:{self.account_id}] Refresh error: {_e}")
                        new_tok = ""
                    if new_tok:
                        safe_print(f"[Token:{self.account_id}] Refreshed. Retrying request...")
                        continue
                    safe_print(f"[Token:{self.account_id}] Failed to refresh token.")
                return full_response

            if rate_limited and attempt < 2:
                safe_print(f"[DeepSeek cooldown] Waiting 15s and retrying ({attempt + 1}/3)...")
                if not _interruptible_sleep(15.0, stop_event=stop_event):
                    return ""
                continue

            if rate_limited:
                self.last_limit_hit = True
                safe_print(f"[DeepSeek:{self.account_id}] Rate/usage limit reached on this account.")
            return full_response

        return ""


def call_bot_ask(bot, prompt: str, files=None, stream_print: bool = True, stop_event: threading.Event = None) -> str:
    if isinstance(bot, DeepSeekBot):
        return bot.ask(prompt, files=files, stream_print=stream_print, stop_event=stop_event)
    return bot.ask(prompt, files=files)


def _kill_proc_tree(proc):
    try:
        if os.name == "nt":
            subprocess.run(
                ["taskkill", "/PID", str(proc.pid), "/T", "/F"],
                stdin=subprocess.DEVNULL,
                capture_output=True,
                timeout=10,
            )
        else:
            proc.kill()
    except Exception:
        try:
            proc.kill()
        except Exception:
            pass


def _run_shell_cmd(cmd: str, work_dir: str, timeout_sec: int = 90):
    env = dict(os.environ)
    env["PYTHONIOENCODING"] = "utf-8"
    env["PYTHONUTF8"] = "1"
    proc = subprocess.Popen(
        cmd,
        shell=True,
        cwd=work_dir,
        stdin=subprocess.DEVNULL,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        env=env,
    )
    try:
        out_b, err_b = proc.communicate(timeout=timeout_sec)
        rc = proc.returncode
    except subprocess.TimeoutExpired:
        _kill_proc_tree(proc)
        try:
            out_b, err_b = proc.communicate(timeout=5)
        except Exception:
            out_b, err_b = b"", b""
        rc = -1
        err_b = (err_b or b"") + f"\n[TIMEOUT: command exceeded {timeout_sec}s and was terminated]".encode("utf-8")

    ansi_re = re.compile(r"\x1b\[[0-9;?]*[A-Za-z]")
    out_s = ansi_re.sub("", (out_b or b"").decode("utf-8", errors="replace"))
    err_s = ansi_re.sub("", (err_b or b"").decode("utf-8", errors="replace"))
    if len(out_s) > 2500:
        out_s = out_s[:700] + "\n[... middle truncated ...]\n" + out_s[-1600:]
    if len(err_s) > 2000:
        err_s = err_s[:500] + "\n[... middle truncated ...]\n" + err_s[-1400:]
    return rc, out_s, err_s


def _clean_rel_path(raw_name: str, work_dir: str) -> str:
    clean_name = raw_name.strip().strip("'\"").lstrip("/\\")
    ws_base = os.path.basename(work_dir).lower()
    for pref in (f"{ws_base}/", f"{ws_base}\\"):
        if clean_name.lower().startswith(pref):
            clean_name = clean_name[len(pref):]
            break
    return clean_name


def _split_tool_and_inline_safe(text: str):
    """Splits text into multiline blocks outside markdown fences and text safe for single-line tags."""
    tool_open_re = re.compile(r"^\s*(?:<<<|\[\[)(FILE|PATCH|RUN|MSG|CLAIM)(?::([^\n>\]]+))?(?:>>>|\]\])\s*$")
    end_map = {
        "FILE": re.compile(r"^\s*(?:<<<|\[\[)END_FILE(?:>>>|\]\])\s*$"),
        "PATCH": re.compile(r"^\s*(?:<<<|\[\[)END_PATCH(?:>>>|\]\])\s*$"),
        "RUN": re.compile(r"^\s*(?:<<<|\[\[)END_RUN(?:>>>|\]\])\s*$"),
        "MSG": re.compile(r"^\s*(?:<<<|\[\[)END_MSG(?:>>>|\]\])\s*$"),
        "CLAIM": re.compile(r"^\s*(?:<<<|\[\[)END_CLAIM(?:>>>|\]\])\s*$"),
    }
    blocks = []
    prose_lines = []
    in_fence = False
    cur_tool = None
    cur_arg = ""
    cur_buf = []

    for line in text.splitlines(keepends=True):
        stripped = line.strip()
        if cur_tool is not None:
            if end_map[cur_tool].match(line):
                blocks.append((cur_tool, cur_arg, "".join(cur_buf)))
                cur_tool = None
                cur_arg = ""
                cur_buf = []
            else:
                cur_buf.append(line)
            continue

        if stripped.startswith("```"):
            in_fence = not in_fence
            continue
        if in_fence:
            continue

        m = tool_open_re.match(line)
        if m:
            cur_tool = m.group(1)
            cur_arg = (m.group(2) or "").strip()
            cur_buf = []
            continue

        # Fallback: single-line FILE/PATCH/RUN/MSG/CLAIM open/close on the same line (outside backticks)
        prose_lines.append(line)

    if cur_tool is not None:
        blocks.append(("MALFORMED", cur_tool, "".join(cur_buf)))

    prose = "".join(prose_lines)
    # Strip single-backtick fragments so examples in comments do not trigger tools
    prose_no_inline = re.sub(r"`[^`\n]*`", "", prose)
    return blocks, prose_no_inline


def _apply_patch_hunks(content: str, patch_body: str):
    """Applies <<<OLD ... === ... >>> blocks to file content. Returns (new_content, num_hunks, err)."""
    norm_body = patch_body.replace("\r\n", "\n")
    hunks = re.findall(r"<<<OLD\n(.*?)\n===\n(.*?)\n>>>", norm_body, re.S)
    if not hunks:
        return content, 0, "PATCH syntax error: no <<<OLD ... === ... >>> blocks."

    has_crlf = "\r\n" in content
    work = content.replace("\r\n", "\n")

    for idx, (old_seg, new_seg) in enumerate(hunks, 1):
        if old_seg in work:
            work = work.replace(old_seg, new_seg, 1)
            continue

        # Fallback: dopasowanie po rstrip() na liniach
        work_lines = work.splitlines(keepends=True)
        old_lines = old_seg.splitlines()
        n = len(old_lines)
        found_at = -1
        if n > 0:
            old_stripped = [l.rstrip() for l in old_lines]
            for i in range(len(work_lines) - n + 1):
                if [work_lines[i + j].rstrip("\r\n").rstrip() for j in range(n)] == old_stripped:
                    found_at = i
                    break
        if found_at == -1:
            preview = old_seg[:80].replace("\n", "\\n")
            return content, 0, f"PATCH error (block #{idx}): fragment not found '{preview}...'"

        replacement = new_seg + ("\n" if work_lines[found_at + n - 1].endswith("\n") and not new_seg.endswith("\n") else "")
        work = "".join(work_lines[:found_at]) + replacement + "".join(work_lines[found_at + n:])

    if has_crlf:
        work = work.replace("\n", "\r\n")
    return work, len(hunks), ""


def execute_actions(
    text: str,
    work_dir: str,
    prefix: str = "",
    agent_id: int = 1,
    board: TeamBoard = None,
    wake_partner_on_msg: bool = False,
):
    os.makedirs(work_dir, exist_ok=True)
    created_files = []
    read_logs = []
    terminal_logs = []
    team_actions = []
    images_to_send = []

    blocks, prose = _split_tool_and_inline_safe(text)

    for _kind, _arg, _body in blocks:
        if _kind == "MALFORMED":
            terminal_logs.append(
                f"MALFORMED TOOL BLOCK: [[{_arg}]] was opened but matching [[END_{_arg}]] was never found. "
                f"Block NOT executed. Put the open tag alone on a line and [[END_{_arg}]] alone on a line."
            )
    _seen_bad = set()
    for _m in re.finditer(r"(?:<<<|\[\[)(FILE|PATCH|RUN)(?::([^\n>\]]+))?(?:>>>|\]\])", prose):
        _t = _m.group(1)
        if _t not in _seen_bad:
            _seen_bad.add(_t)
            terminal_logs.append(
                f"MALFORMED TOOL TAG: [[{_t}]] used inline. Multi-line tools (FILE/PATCH/RUN) must have the open tag alone on a line "
                f"and [[END_{_t}]] alone on a line. NOT executed."
            )
    for _m in re.finditer(r"(?:<<<|\[\[)(MSG|CLAIM)(?:>>>|\]\])", prose):
        _t = _m.group(1)
        if _t not in _seen_bad:
            _seen_bad.add(_t)
            terminal_logs.append(
                f"MALFORMED TOOL TAG: [[{_t}]] used without content. Use [[{_t}:text]] or [[{_t}]]...[[END_{_t}]] on separate lines. NOT executed."
            )

    if board is not None:
        partner_id = 2 if agent_id == 1 else 1
        for kind, _, body in blocks:
            if kind == "CLAIM":
                ct = body.strip()
                if ct:
                    board.add_claim(agent_id, ct)
                    board.add_event(agent_id, f"Claimed: {ct[:120]}")
                    team_actions.append(f"CLAIM: {ct}")
                    safe_print(f"{prefix}[CLAIM]: {ct}")
            elif kind == "MSG":
                mt = body.strip()
                if mt:
                    board.send_msg(agent_id, partner_id, mt)
                    board.add_event(agent_id, f"Sent MSG to AGENT {partner_id}: {mt[:120]}")
                    team_actions.append(f"MSG -> AGENT {partner_id}")
                    safe_print(f"{prefix}[MSG -> AGENT {partner_id}]: {mt}")

        for claim_inline in re.findall(r"(?:<<<|\[\[)CLAIM:([^\n>\]]+)(?:>>>|\]\])", prose):
            ct = claim_inline.strip()
            if ct:
                board.add_claim(agent_id, ct)
                board.add_event(agent_id, f"Claimed: {ct[:120]}")
                team_actions.append(f"CLAIM: {ct}")
                safe_print(f"{prefix}[CLAIM]: {ct}")

        for msg_inline in re.findall(r"(?:<<<|\[\[)MSG:([^\n>\]]+)(?:>>>|\]\])", prose):
            mt = msg_inline.strip()
            if mt:
                board.send_msg(agent_id, partner_id, mt)
                board.add_event(agent_id, f"Sent MSG to AGENT {partner_id}: {mt[:120]}")
                team_actions.append(f"MSG -> AGENT {partner_id}")
                safe_print(f"{prefix}[MSG -> AGENT {partner_id}]: {mt}")

        if wake_partner_on_msg and team_actions:
            board.initial_ready.set()

    # FILE & PATCH
    for kind, arg, body in blocks:
        if kind not in ("FILE", "PATCH") or not arg:
            continue
        clean_name = _clean_rel_path(arg, work_dir)
        base = os.path.basename(clean_name)
        if not clean_name or not base or base in (".", ".."):
            continue
        full_path = os.path.normpath(os.path.join(work_dir, clean_name))
        try:
            if os.path.commonpath([work_dir, full_path]) != work_dir:
                continue
        except ValueError:
            continue
        if os.path.isdir(full_path):
            continue

        if kind == "FILE":
            try:
                with FILE_LOCK:
                    os.makedirs(os.path.dirname(full_path), exist_ok=True)
                    STATS["files_written"] += 1
                    with open(full_path, "w", encoding="utf-8") as f_out:
                        f_out.write(body.strip() + "\n")
                created_files.append(clean_name)
                if board is not None:
                    rel = os.path.relpath(full_path, work_dir)
                    board.set_file_owner(rel, agent_id)
                    board.add_event(agent_id, f"Wrote file {rel}")
                    board.mark_worked(agent_id)
                emit_event("tool_event", {"agent_id": agent_id, "tool": "FILE", "target": clean_name, "summary": f"Saved {clean_name}"})
                safe_print(f"{prefix}[File created/overwritten]: {full_path}")
            except Exception as e:
                safe_print(f"{prefix}[File write error {clean_name}]: {e}")
        else:
            if not (os.path.exists(full_path) and os.path.isfile(full_path)):
                terminal_logs.append(f"PATCH error: File '{clean_name}' nie istnieje.")
                continue
            try:
                with FILE_LOCK:
                    with open(full_path, "r", encoding="utf-8", errors="replace") as f_in:
                        orig = f_in.read()
                    patched, n_hunks, err = _apply_patch_hunks(orig, body)
                    if err:
                        terminal_logs.append(f"{clean_name}: {err}")
                        continue
                    with open(full_path, "w", encoding="utf-8") as f_out:
                        f_out.write(patched)
                STATS["patches"] += 1
                created_files.append(f"{clean_name} (patch x{n_hunks})")
                if board is not None:
                    rel = os.path.relpath(full_path, work_dir)
                    board.set_file_owner(rel, agent_id)
                    board.add_event(agent_id, f"Modified {rel} (patch x{n_hunks})")
                    board.mark_worked(agent_id)
                emit_event("tool_event", {"agent_id": agent_id, "tool": "PATCH", "target": clean_name, "hunks": n_hunks, "summary": f"Patched {clean_name} (x{n_hunks})"})
                safe_print(f"{prefix}[File modified (PATCH x{n_hunks})]: {full_path}")
            except Exception as e:
                terminal_logs.append(f"PATCH error '{clean_name}': {e}")

    # READ (with :start-end ranges, dedup and CACHE) - CACHE HIT saves tokens
    seen_reads = set()
    for raw_read in re.findall(r"(?:<<<|\[\[)READ:([^\n>\]]+)(?:>>>|\]\])", prose):
        req = raw_read.strip()
        start_line, end_line = 1, 250
        has_range = False
        m_range = re.match(r"^(.*?):(\d+)(?:-(\d+))?$", req)
        if m_range:
            req = m_range.group(1)
            start_line = max(1, int(m_range.group(2)))
            end_line = int(m_range.group(3)) if m_range.group(3) else (start_line + 249)
            end_line = min(end_line, start_line + 299)
            has_range = True

        clean_name = _clean_rel_path(req, work_dir)
        dedup_key = (clean_name, start_line, end_line)
        if dedup_key in seen_reads:
            continue
        seen_reads.add(dedup_key)

        full_path = os.path.normpath(os.path.join(work_dir, clean_name))
        if os.path.exists(full_path) and os.path.isfile(full_path):
            try:
                STATS["reads"] += 1
                # CACHE HIT: if file unchanged and same range, skip content.
                with READ_CACHE_LOCK:
                    _cached = READ_CACHE.get(full_path)
                _cache_hit = False
                if _cached is not None:
                    c_mtime, c_size, c_ranges = _cached
                    try:
                        st_c = os.stat(full_path)
                    except Exception:
                        st_c = None
                    _rk = (start_line, end_line, has_range)
                    if st_c and st_c.st_mtime == c_mtime and st_c.st_size == c_size and _rk in c_ranges:
                        _cache_hit = True
                if _cache_hit:
                    STATS["read_cache_hits"] += 1
                    read_logs.append(
                        f"--- {clean_name} (CACHE HIT: plik niezmieniony od ostatniego odczytu, "
                        f"zakres {start_line}-{end_line}) ---\n"
                        "[Content skipped for token savings - file identical to before. "
                        "To force a re-read, use a different range or modify the file.]"
                    )
                    emit_event("tool_event", {"agent_id": agent_id, "tool": "READ", "target": clean_name, "range": f"{start_line}-{end_line}", "cache_hit": True, "summary": f"CACHE HIT {clean_name} ({start_line}-{end_line})"})
                    safe_print(f"{prefix}[CACHE HIT]: {full_path} (range {start_line}-{end_line})")
                    continue
                with FILE_LOCK:
                    with open(full_path, "r", encoding="utf-8", errors="replace") as f_in:
                        lines = f_in.readlines()
                total = len(lines)
                s_idx = min(max(0, start_line - 1), total)
                e_idx = min(end_line, total)
                numbered = "".join(f"{i+1}| {lines[i]}" for i in range(s_idx, e_idx))
                hint = ""
                if e_idx < total and not has_range:
                    nxt_end = min(total, e_idx + 250)
                    hint = f"\n[... uci\u0119to na linii {e_idx}/{total}; more lines: [[READ:{clean_name}:{e_idx+1}-{nxt_end}]]]"
                block_txt = f"--- {clean_name} (lines {s_idx+1 if total else 0}-{e_idx} of {total}) ---\n{numbered}{hint}"
                read_logs.append(block_txt)
                STATS["chars_sent"] += len(block_txt)
                try:
                    st_now = os.stat(full_path)
                    with READ_CACHE_LOCK:
                        _prev = READ_CACHE.get(full_path)
                        _ranges = set(_prev[2]) if (_prev and _prev[0] == st_now.st_mtime and _prev[1] == st_now.st_size) else set()
                        _ranges.add((start_line, end_line, has_range))
                        READ_CACHE[full_path] = (st_now.st_mtime, st_now.st_size, _ranges)
                except Exception:
                    pass
                emit_event("tool_event", {"agent_id": agent_id, "tool": "READ", "target": clean_name, "range": f"{s_idx+1 if total else 0}-{e_idx}", "total": total, "cache_hit": False, "summary": f"Read {clean_name} ({s_idx+1 if total else 0}-{e_idx}/{total})"})
                safe_print(f"{prefix}[File read]: {full_path}")
            except Exception as e:
                read_logs.append(f"B\u0142\u0105d odczytu pliku {clean_name}: {e}")
        else:
            read_logs.append(f"B\u0142\u0105d: Plik '{clean_name}' does not exist in the working directory.")

    # NEW TOOLS: GREP / GIT / CHECKPOINT / TODO / WEB
    # GREP: [[
    for raw_grep in re.findall(r"(?:<<<|\[\[)GREP:([^\n>\]]+)(?:>>>|\]\])", prose):
        spec = raw_grep.strip()
        parts = [p.strip() for p in spec.split("|")]
        pat = parts[0] if parts else ""
        exts = ""
        icase = False
        literal = False
        maxr = 60
        for p in parts[1:]:
            low_p = p.lower()
            if low_p.startswith("ext="):
                exts = p[4:]
            elif low_p in ("-i", "ignorecase"):
                icase = True
            elif low_p == "literal":
                literal = True
            elif low_p.startswith("max="):
                try:
                    maxr = int(p[4:])
                except Exception:
                    pass
        out = _grep_files(pat, work_dir, max_results=maxr, extensions=exts, ignore_case=icase, literal=literal)
        terminal_logs.append(out)
        STATS["chars_sent"] += len(out)
        safe_print(f"{prefix}[GREP]: {pat[:60]}")

    # GIT
    for raw_git in re.findall(r"(?:<<<|\[\[)GIT:([^\n>\]]*)(?:>>>|\]\])", prose):
        gcmd = raw_git.strip()
        gl = gcmd.lower()
        if gl == "status" or gl == "":
            out = _git_status(work_dir)
        elif gl.startswith("diff"):
            out = _git_diff(work_dir, staged=("staged" in gl))
        elif gl.startswith("log"):
            n = 10
            mm = re.search(r"(\d+)", gcmd)
            if mm:
                n = int(mm.group(1))
            out = _git_log(work_dir, n=n)
        elif gl.startswith("commit"):
            msg = gcmd[6:].strip()
            out = _git_commit(work_dir, msg)
        else:
            out = f"Error: unknown GIT command '{gcmd}' (status, diff, log N, commit msg)"
        terminal_logs.append(out)
        STATS["chars_sent"] += len(out)
        safe_print(f"{prefix}[GIT]: {gcmd[:60]}")

    # CHECKPOINT
    for raw_cp in re.findall(r"(?:<<<|\[\[)CHECKPOINT(?::([^\n>\]]*))?(?:>>>|\]\])", prose):
        cpspec = (raw_cp or "").strip()
        cpl = cpspec.lower()
        if cpl == "" or cpl.startswith("create"):
            label = cpspec[6:].strip() if cpl.startswith("create") else ""
            out = _cp_create(work_dir, label=label)
        elif cpl == "list":
            out = _cp_list(work_dir)
        elif cpl.startswith("restore"):
            cp_id = cpspec[7:].strip()
            out = _cp_restore(work_dir, cp_id=cp_id)
        else:
            out = f"Error: unknown CHECKPOINT command '{cpspec}' (create [label], list, restore [id])"
        terminal_logs.append(out)
        STATS["chars_sent"] += len(out)
        safe_print(f"{prefix}[CHECKPOINT]: {cpspec[:60]}")

    # TODO
    for raw_todo in re.findall(r"(?:<<<|\[\[)TODO:([^\n>\]]*)(?:>>>|\]\])", prose):
        ts = raw_todo.strip()
        tl = ts.lower()
        if ts == "":
            out = _todo_get(work_dir)
        elif tl.startswith("done "):
            try:
                out = _todo_update(work_dir, int(ts.split()[1]), True)
            except Exception as e:
                out = f"Error: {e}"
        elif tl.startswith("undone "):
            try:
                out = _todo_update(work_dir, int(ts.split()[1]), False)
            except Exception as e:
                out = f"Error: {e}"
        else:
            items = [p.strip() for p in ts.split("|") if p.strip()]
            out = _todo_set(work_dir, items)
        terminal_logs.append(out)
        STATS["chars_sent"] += len(out)
        safe_print(f"{prefix}[TODO]: {ts[:60]}")

    # WEB
    for raw_web in re.findall(r"(?:<<<|\[\[)WEB:([^\n>\]]+)(?:>>>|\]\])", prose):
        url = raw_web.strip()
        out = _web_fetch(url)
        terminal_logs.append(out)
        STATS["chars_sent"] += len(out)
        safe_print(f"{prefix}[WEB]: {url[:60]}")

    # SCREENSHOT
    shot_requests = re.findall(r"(?:<<<|\[\[)SCREENSHOT(?::([^\n>\]]*))?(?:>>>|\]\])", prose)
    for raw_shot in shot_requests:
        sname = _clean_rel_path(raw_shot, work_dir) if raw_shot else ""
        if not sname:
            sname = f"live_shot_{int(time.time())}.png"
        if not sname.lower().endswith(IMAGE_EXTS):
            sname += ".png"
        spath = os.path.normpath(os.path.join(work_dir, sname))
        try:
            if os.path.commonpath([work_dir, spath]) != work_dir:
                continue
        except ValueError:
            continue
        os.makedirs(os.path.dirname(spath), exist_ok=True)
        if _take_desktop_screenshot(spath):
            emit_event("tool_event", {"agent_id": agent_id, "tool": "SCREENSHOT", "target": sname, "work_dir": work_dir, "summary": f"Screenshot: {sname}"})
            safe_print(f"{prefix}[Screenshot taken]: {sname}")
            if spath not in images_to_send:
                images_to_send.append(spath)
            terminal_logs.append(f"Screenshot '{sname}' attached.")
        else:
            terminal_logs.append("Error: failed to take screenshot (install mss or pillow).")

    # INSPECT
    for raw_insp in re.findall(r"(?:<<<|\[\[)INSPECT:([^\n>\]]+)(?:>>>|\]\])", prose):
        iname = _clean_rel_path(raw_insp, work_dir)
        ipath = os.path.normpath(os.path.join(work_dir, iname))
        if os.path.exists(ipath) and os.path.isfile(ipath):
            if ipath not in images_to_send:
                images_to_send.append(ipath)
                emit_event("tool_event", {"agent_id": agent_id, "tool": "INSPECT", "target": iname, "work_dir": work_dir, "summary": f"Inspect: {iname}"})
                safe_print(f"{prefix}[Image attached for inspection]: {iname}")
                terminal_logs.append(f"Image attached '{iname}'.")
        else:
            terminal_logs.append(f"Error: Image file '{iname}' nie istnieje w workspace.")

    # RUN
    run_cmds = [body for kind, _, body in blocks if kind == "RUN"]
    if run_cmds:
        run_start_ts = time.time() - 1.5
        for cmd in run_cmds:
            clean_cmd = cmd.strip()
            safe_print(f"{prefix}[Running command]: {clean_cmd}")
            STATS["cmds"] += 1
            rc, out_s, err_s = _run_shell_cmd(clean_cmd, work_dir, timeout_sec=RUN_TIMEOUT_SEC)
            err_part = f"\nSTDERR:\n{err_s}" if err_s.strip() else ""
            out_msg = f"CMD: `{clean_cmd}` (rc={rc})\nSTDOUT:\n{out_s}{err_part}"
            terminal_logs.append(out_msg)
            if board is not None:
                snippet_src = (out_s.strip() or err_s.strip()).replace("\n", " | ")
                tail = snippet_src[-220:] if snippet_src else "(no output)"
                board.add_event(agent_id, f"Ran `{clean_cmd}` (exit {rc}) -> {tail}")
                board.mark_worked(agent_id)
            emit_event("tool_event", {"agent_id": agent_id, "tool": "RUN", "cmd": clean_cmd, "rc": rc, "stdout": out_s, "stderr": err_s, "summary": f"CMD exit {rc}: {clean_cmd[:80]}"})
            safe_print(f"{prefix}   -> Exit code: {rc}")

        fresh_imgs = []
        try:
            for root, dirs, fnames in os.walk(work_dir):
                dirs[:] = [d for d in dirs if not d.startswith(("__pycache__", ".bak", ".git", "venv"))]
                for fn in fnames:
                    if fn.lower().endswith(IMAGE_EXTS):
                        fpath = os.path.join(root, fn)
                        mtime = os.path.getmtime(fpath)
                        if mtime >= run_start_ts:
                            fresh_imgs.append((mtime, fpath))
        except Exception:
            pass

        fresh_imgs.sort(key=lambda x: x[0], reverse=True)
        for _, fpath in fresh_imgs[:max(0, AUTO_VISION_MAX)]:
            if fpath not in images_to_send:
                images_to_send.append(fpath)
                _rel_av = os.path.relpath(fpath, work_dir)
                emit_event("tool_event", {"agent_id": agent_id, "tool": "AUTO_VISION", "target": _rel_av, "work_dir": work_dir, "summary": f"Auto-Vision: {_rel_av}"})
                safe_print(f"{prefix}[Auto-Vision] Detected fresh screenshot: {_rel_av}")
        if len(fresh_imgs) > max(0, AUTO_VISION_MAX):
            terminal_logs.append(f"(Auto-Vision attached 2 newest images from {len(fresh_imgs)}; older via [[INSPECT:nazwa]]).")

    wants_wait = ("<<<WAIT>>>" in prose) or (f"[[WAIT]]" in prose)
    all_logs = read_logs + terminal_logs
    return created_files, "\n\n".join(all_logs), team_actions, wants_wait, images_to_send

def read_multiline_input() -> str:
    print("[Paste mode: paste text, then type /end and Enter on a new line]:")
    lines = []
    while True:
        try:
            line = input()
            if line.strip() == "/end":
                break
            lines.append(line)
        except (KeyboardInterrupt, EOFError):
            break
    return "\n".join(lines).strip()


def show_chats_menu(bot):
    if not isinstance(bot, DeepSeekBot):
        print("[Info] Chat list is available only for the DeepSeek engine.")
        return
    print("\nFetching chat list...")
    try:
        sessions = bot.list_sessions()
    except Exception as e:
        print(f"Error fetching chat list: {e}")
        return

    print("\n" + "=" * 60)
    print("         TWOJE CZATY NA KONCIE DEEPSEEK")
    print("=" * 60)
    if not sessions:
        print("(No chats or connection error)")
    for i, s in enumerate(sessions, 1):
        cur_marker = " [*AKTYWNY*]" if s["id"] == bot.session_id else ""
        print(f"{i:2d}. {s['title'][:42]:<42} {fmt_time(s['updated_at'])}{cur_marker}")
    print("=" * 60)
    print("To load an old chat into Agent 1: /open <number>")
    print("To load an old chat into Agent 2: /open2 <number>")
    print("To delete a chat:                    /del <number>\n")


def print_help():
    print("""
Available commands:
  --- TWO-AGENT COLLABORATION ---
  /chats or /list         - list old chats from DeepSeek account
  /open <number>          - load old chat with history into Agent 1 (Leader!)
  /open2 <number>         - load chosen chat into Agent 2 (when using DeepSeek)
  /team on|off            - team mode: every command goes to both at once!
  /dual <task>            - both agents get the same task and collaborate until BOTH finish
  /dual <task1> || <task2> - manual separate tasks for A1 and A2
  /a1 <task>              - assign task to Agent 1 in background
  /a2 <task>              - assign task to Agent 2 in background
  /accounts               - list DeepSeek accounts (dsk/accounts.json)
  /a1_account <id|nr>     - assign DeepSeek account to Agent 1
  /a2_account <id|nr>     - assign DeepSeek account to Agent 2
  /token, /token2         - refresh DeepSeek token via browser (A1 / A2 account)
  /autotoken on|off|now|<sec> - auto-refresh token in background (default ON, every 300s)
  /autoswitch on|off|reset   - auto-switch DeepSeek account on limit (default ON)
  /autocontext <steps>       - save compact agent context every N steps (0=off)
  (optional) set CAPSOLVER_API_KEY or TWOCAPTCHA_API_KEY to auto-solve hCaptcha on login
  /a1_engine <engine>     - A1 engine: deepseek | gemini | hydrogen
  /a2_engine <engine>     - A2 engine: deepseek | gemini | hydrogen (you can set BOTH to hydrogen!)
  /ws split | shared      - shared = common workspace (recommended) | split = separate
  /status                 - state of both agents, last finish reason and their chats
  /stop                   - stop background agents

  --- ENGINES AND MODELS (Agent 1) ---
  /hydrogen, /aistudio    - switch A1 to Google AI Studio (Hydrogen in Chrome)
  /gemini                 - switch A1 to gemini.google.com
  /deepseek               - switch A1 to DeepSeek
  /models                 - list models
  /model <name|nr>        - change A1 model
  /think on|off           - thinking mode (DeepSeek R1 / Gemini)
  /show on|off            - show thinking trace
  /search on|off          - live web search

  --- CHAT MANAGER ---
  /new                    - new chat for Agent 1
  /rename <title>         - rename A1 chat
  /del [number]           - delete chat

  --- INPUT AND SYSTEM PROMPT ---
  /paste, /multi          - paste multiple lines (end with /end)
  /file <path>            - load task from text file
  /img <path>             - attach image/screenshot to prompt
  /sys [text|clear]       - set / view / clear System Prompt
  /timeout <sec>          - RUN command timeout (default 90s, range 5-3600)
  /autovision <0-4>       - how many fresh images to auto-attach after RUN (default 1)
  /stats                  - session stats (cache, chars, commands)
  /cacheclear             - clear read cache (force re-read)
  /help                   - this help
  /msg <text>             - inject a message into running agent(s) at any time
  (plain text while an agent is busy) - injected at its next step - no need to wait for [[DONE]]
  exit                    - exit
""")


def parse_toggle(arg: str, current: bool) -> bool:
    a = arg.strip().lower()
    if a in ("on", "1", "tak", "t", "true"):
        return True
    if a in ("off", "0", "nie", "n", "false"):
        return False
    return not current


class AgentManager:
    def __init__(self):
        _ensure_accounts_file()
        self.accounts = _load_accounts()
        self.account_idx = {
            1: 0,
            2: 1 if len(self.accounts) > 1 else 0,
        }
        b1_init = DeepSeekBot(account=self.accounts[self.account_idx[1]])
        b1_init._agent_id = 1
        b2_init = DeepSeekBot(account=self.accounts[self.account_idx[2]])
        b2_init._agent_id = 2
        self.bots = {
            "deepseek_1": b1_init,
            "deepseek_2": b2_init,
            "gemini_1": None,
            "gemini_2": None,
            "hydrogen_1": None,
            "hydrogen_2": None,
        }
        self.engines = {1: "deepseek", 2: "deepseek"}
        self.first_turn = {1: True, 2: True}
        self.team_introduced = {1: False, 2: False}
        self.split_ws = False
        self.team_mode = False
        self.board = TeamBoard()
        self.threads = {1: None, 2: None}
        self.stop_events = {1: threading.Event(), 2: threading.Event()}
        self.status = {
            1: {"busy": False, "step": 0, "task": "", "last_reason": "Ready"},
            2: {"busy": False, "step": 0, "task": "", "last_reason": "Ready"},
        }
        self.inject_lock = threading.Lock()
        self.inject_queue = {1: [], 2: []}
        self.launch_lock = threading.Lock()
        # --- Auto token refresh (periodic, silent, headless) ---
        self.auto_refresh_enabled = True
        self.auto_refresh_interval = 300.0  # seconds
        self._auto_refresh_stop = threading.Event()
        self._auto_refresh_thread = None
        self._auto_refresh_state = {}  # account_id -> last known status string
        self._auto_refresh_lock = threading.Lock()
        # --- Auto account switch (when a DeepSeek account hits its limit) ---
        self.auto_switch_enabled = True
        self._exhausted_accounts = set()  # account ids known to be limited

    def queue_user_message(self, agent_id: int, text: str) -> bool:
        """Queue a user message to inject into the running agent at its next step."""
        text = (text or "").strip()
        if not text:
            return False
        with self.inject_lock:
            self.inject_queue[agent_id].append(text)
        return True

    def pop_user_messages(self, agent_id: int) -> list:
        with self.inject_lock:
            msgs = list(self.inject_queue[agent_id])
            self.inject_queue[agent_id].clear()
            return msgs

    def _with_user_msgs(self, agent_id: int, base_msg: str) -> str:
        msgs = self.pop_user_messages(agent_id)
        if msgs:
            return base_msg + "\n\n[USER MESSAGE - injected while you were working]:\n" + "\n".join(msgs)
        return base_msg

    def get_work_dir(self, agent_id: int) -> str:
        if not self.split_ws:
            return SHARED_DIR
        return SPLIT_DIR_1 if agent_id == 1 else SPLIT_DIR_2

    def peek_bot(self, agent_id: int):
        eng = self.engines[agent_id]
        return self.bots.get(f"{eng}_{agent_id}")

    def get_bot(self, agent_id: int):
        eng = self.engines[agent_id]
        key = f"{eng}_{agent_id}"
        if eng == "deepseek":
            b = self.bots[key]
            b._agent_id = agent_id
            if not b.session_id:
                b.create_session(title=f"(Agent {agent_id} new chat)")
            return b
        elif eng == "gemini":
            if not HAS_GEMINI:
                raise RuntimeError(f"Problem z gemini_bot.py / gemini-webapi: {GEMINI_ERR}")
            if self.bots[key] is None:
                safe_print(f"[Agent {agent_id}] Connecting to Gemini Web...")
                gb = GeminiBot()
                gb.create_session()
                self.bots[key] = gb
            return self.bots[key]
        elif eng == "hydrogen":
            if not HAS_AISTUDIO:
                raise RuntimeError(f"Problem z aistudio_bot.py: {AISTUDIO_ERR}")
            if self.bots[key] is None:
                pos = (0, 0) if agent_id == 1 else (620, 40)
                ab = AIStudioBot(agent_label=f"Agent {agent_id}", window_pos=pos)
                ab.create_session()
                self.bots[key] = ab
            return self.bots[key]
        raise RuntimeError(f"Nieznany silnik: {eng}")

    def get_account(self, agent_id: int) -> dict:
        return self.accounts[self.account_idx.get(agent_id, 0)]

    def set_account(self, agent_id: int, key: str) -> dict:
        acc = _find_account(self.accounts, key)
        if acc is None:
            raise ValueError("Nieznane konto: '%s'. Dostepne: /accounts" % key)
        idx = self.accounts.index(acc)
        self.account_idx[agent_id] = idx
        _nb = DeepSeekBot(account=acc)
        _nb._agent_id = agent_id
        self.bots["deepseek_%d" % agent_id] = _nb
        self.first_turn[agent_id] = True
        self.team_introduced[agent_id] = False
        return acc

    def set_engine(self, agent_id: int, eng_name: str):
        e = eng_name.strip().lower()
        if e in ("ds", "deepseek"):
            e = "deepseek"
        elif e in ("gem", "gemini"):
            e = "gemini"
        elif e in ("hyd", "hydrogen", "aistudio"):
            e = "hydrogen"
        else:
            raise ValueError("Dozwolone silniki: deepseek, gemini, hydrogen")

        self.engines[agent_id] = e
        self.first_turn[agent_id] = True
        self.team_introduced[agent_id] = False
        self.get_bot(agent_id)

    def _standby_for_partner(self, agent_id: int, partner_id: int, prefix: str) -> bool:
        safe_print(f"{prefix}[Ready - standing by while AGENT {partner_id} pracuje...]")
        while not self.stop_events[agent_id].is_set():
            if self.board.has_inbox(agent_id):
                self.board.set_done(agent_id, False)
                safe_print(f"{prefix}[Got a new message from AGENT {partner_id} - resumes work!]")
                return True
            if not self.status[partner_id]["busy"] or self.board.done_flags[partner_id]:
                return False
            self.board.wake_events[agent_id].wait(timeout=0.5)
            self.board.wake_events[agent_id].clear()
        return False

    def _pause_before_next_message(self, agent_id: int, bot, prefix: str) -> bool:
        if self.engines[agent_id] == "hydrogen" or (HAS_AISTUDIO and isinstance(bot, AIStudioBot)):
            return True
        safe_print(f"{prefix}[Anti-bot] Waiting {int(MIN_MSG_INTERVAL_SEC)}s before sending next message...")
        return _interruptible_sleep(MIN_MSG_INTERVAL_SEC, stop_event=self.stop_events[agent_id])

    def run_task_sync(
        self,
        agent_id: int,
        task_text: str,
        pending_images=None,
        parallel_mode: bool = False,
        coop_mode: bool = False,
        wait_for_initial_split: bool = False,
        already_started: bool = False,
    ):
        if not already_started:
            with self.launch_lock:
                if self.status[agent_id]["busy"]:
                    safe_print(f"[Agent {agent_id}] is already busy! Check /status or stop with /stop.")
                    return
                self.status[agent_id] = {"busy": True, "step": 0, "task": task_text[:50], "last_reason": "Starting..."}

        self.stop_events[agent_id].clear()
        self.status[agent_id] = {"busy": True, "step": 0, "task": task_text[:50], "last_reason": "Working..."}
        eng_label = self.engines[agent_id].upper()
        partner_id = 2 if agent_id == 1 else 1
        work_dir = self.get_work_dir(agent_id)
        prefix = f"[AGENT {agent_id} | {eng_label}] " if parallel_mode else ""
        board = self.board if coop_mode else None
        finish_reason = "Finished"

        try:
            bot = self.get_bot(agent_id)

            if coop_mode and wait_for_initial_split:
                safe_print(f"{prefix}Waiting for briefing and task split from AGENT {partner_id}...")
                wait_deadline = time.time() + 180.0
                while not self.board.initial_ready.is_set():
                    if self.stop_events[agent_id].is_set() or time.time() > wait_deadline:
                        break
                    self.board.initial_ready.wait(timeout=0.5)
                if self.stop_events[agent_id].is_set():
                    finish_reason = "Stopped (/stop)"
                    return

            include_base = self.first_turn[agent_id]
            team_rules = ""
            role_hdr = ""
            if coop_mode and not self.team_introduced[agent_id]:
                team_rules = TEAM_LEAD_RULES if agent_id == 1 else TEAM_PARTNER_RULES
                has_hist = getattr(bot, "is_loaded_history", False) or (getattr(bot, "parent_id", None) is not None)
                if agent_id == 1 and has_hist:
                    role_hdr = (
                        f"You are AGENT 1 (OLD CHAT '{getattr(bot, 'current_title', '')}' with full history and error knowledge!). "
                        f"Send AGENT {partner_id} a complete briefing via [[MSG]]...[[END_MSG]]."
                    )
                else:
                    role_hdr = f"Your role: AGENT {agent_id}. Your partner: AGENT {partner_id}."
                self.team_introduced[agent_id] = True

            snap = board.snapshot(work_dir) if board is not None else ""
            inbox = board.pop_inbox(agent_id) if board is not None else []
            prev_ctx = _read_agent_ctx(work_dir, agent_id)
            ctx_block = ""
            if prev_ctx:
                ctx_block = (
                    "\n\n[RESUMED CONTEXT - saved by you in an earlier session/account]:\n"
                    + prev_ctx
                    + "\n[END RESUMED CONTEXT]\n"
                    "Continue from this state (do not repeat finished work). "
                    "If something is outdated, fix the context file on the next checkpoint."
                )

            effective_prompt = build_effective_prompt(
                f"[USER REQUEST]:\n{task_text}{ctx_block}",
                include_base_sys=include_base,
                team_rules_block=team_rules,
                team_role_header=role_hdr,
                board_snapshot=snap,
                inbox_msgs=inbox,
            )
            self.first_turn[agent_id] = False
            imgs = list(pending_images or [])

            step = 0
            empty_nudges = 0
            done_rejects = 0
            consec_empty = 0
            consec_err = 0
            MAX_SAFETY_STEPS = 100000000

            while step < MAX_SAFETY_STEPS and not self.stop_events[agent_id].is_set():
                step += 1
                self.status[agent_id]["step"] = step
                emit_event("step_start", {
                    "agent_id": agent_id,
                    "step": step,
                    "engine": self.engines[agent_id],
                    "work_dir": work_dir,
                    "task": self.status[agent_id].get("task", ""),
                })

                if not parallel_mode:
                    print(f"\n--- [Step {step} | {eng_label}] ---")
                else:
                    safe_print(f"\n{prefix}Step {step} (katalog: {os.path.basename(work_dir)})...")

                response = ""
                ask_err = None
                for net_try in range(2):
                    try:
                        response = call_bot_ask(
                            bot,
                            effective_prompt,
                            files=imgs,
                            stream_print=(not parallel_mode),
                            stop_event=self.stop_events[agent_id],
                        )
                        ask_err = None
                        break
                    except Exception as e:
                        ask_err = e
                        safe_print(f"\n{prefix}[Connection error (attempt {net_try + 1}/2)]: {e}")
                        if net_try == 0 and not self.stop_events[agent_id].is_set():
                            _interruptible_sleep(4.0, stop_event=self.stop_events[agent_id])

                if ask_err is not None:
                    imgs.clear()
                    consec_err += 1
                    if consec_err >= 6:
                        finish_reason = f"Error: {ask_err}"
                        if coop_mode and agent_id == 1:
                            self.board.initial_ready.set()
                        break
                    safe_print(f"{prefix}[Error - asking agent to retry ({consec_err}/6)]: {ask_err}")
                    nudge_err = self._with_user_msgs(
                        agent_id,
                        f"Your previous request failed with an error: {ask_err}\n"
                        "Please retry with your next step (a tool tag) or write [[DONE]] on a separate line when finished.",
                    )
                    new_snap = board.snapshot(work_dir) if board is not None else ""
                    new_inbox = board.pop_inbox(agent_id) if board is not None else []
                    effective_prompt = build_effective_prompt(
                        nudge_err, include_base_sys=False, board_snapshot=new_snap, inbox_msgs=new_inbox
                    )
                    if not self._pause_before_next_message(agent_id, bot, prefix):
                        finish_reason = "Stopped (/stop)"
                        break
                    continue

                imgs.clear()
                if self.stop_events[agent_id].is_set():
                    finish_reason = "Stopped (/stop)"
                    break

                # Auto-switch to next DeepSeek account when this one hit its limit
                if getattr(bot, "last_limit_hit", False) and self.engines[agent_id] == "deepseek":
                    if self.try_switch_account(agent_id):
                        bot = self.get_bot(agent_id)
                        # Retry this step with the new account (context file preserves state)
                        new_snap = board.snapshot(work_dir) if board is not None else ""
                        new_inbox = board.pop_inbox(agent_id) if board is not None else []
                        _sw_ctx = _read_agent_ctx(work_dir, agent_id)
                        _sw_msg = (
                            "[SYSTEM - ACCOUNT SWITCH]: Previous DeepSeek account hit its limit. "
                            "You are now on a different account. Here is the saved context file "
                            f"`{AGENT_CONTEXT_FILENAME.format(aid=agent_id)}` from the previous account - "
                            "continue from this state without losing work:"
                        )
                        if _sw_ctx:
                            _sw_msg += "\n\n" + _sw_ctx + "\n[END SAVED CONTEXT]"
                        else:
                            _sw_msg += (
                                "\n\n(no context file found yet - re-read the workspace and continue; "
                                "a context checkpoint will be written at the next multiple of "
                                f"{AGENT_CONTEXT_INTERVAL} steps)"
                            )
                        # New account = fresh DeepSeek session, so re-send the base system prompt
                        effective_prompt = build_effective_prompt(
                            _sw_msg + "\n\n" + effective_prompt,
                            include_base_sys=True,
                            board_snapshot=new_snap,
                            inbox_msgs=new_inbox,
                        )
                        if not self._pause_before_next_message(agent_id, bot, prefix):
                            finish_reason = "Stopped (/stop)"
                            break
                        continue
                    else:
                        finish_reason = "All accounts exhausted (rate limit)"
                        break

                if not response.strip():
                    consec_empty += 1
                    if consec_empty >= 5:
                        safe_print(f"{prefix}[No server response after 5 retries - giving up]")
                        finish_reason = "Empty server response (5x)"
                        if coop_mode and agent_id == 1:
                            self.board.initial_ready.set()
                        break
                    safe_print(f"{prefix}[No server response - asking agent to retry ({consec_empty}/5)]")
                    nudge_empty = self._with_user_msgs(
                        agent_id,
                        "You returned an empty response. Please respond again with your next step: "
                        "use a tool tag ([[READ:...]], [[PATCH:...]], [[RUN]]...[[END_RUN]], "
                        "[[FILE:...]]...[[END_FILE]], [[MSG]]...[[END_MSG]]) "
                        "or write [[DONE]] on a separate line when finished.",
                    )
                    new_snap = board.snapshot(work_dir) if board is not None else ""
                    new_inbox = board.pop_inbox(agent_id) if board is not None else []
                    effective_prompt = build_effective_prompt(
                        nudge_empty, include_base_sys=False, board_snapshot=new_snap, inbox_msgs=new_inbox
                    )
                    if not self._pause_before_next_message(agent_id, bot, prefix):
                        finish_reason = "Stopped (/stop)"
                        break
                    continue

                consec_empty = 0
                consec_err = 0

                if parallel_mode and isinstance(bot, DeepSeekBot) and response.strip():
                    safe_print(f"\n{'=' * 60}\n{prefix}RESPONSE (Step {step}):\n{'=' * 60}\n{response}\n")

                files, logs, team_acts, wants_wait, new_imgs = execute_actions(
                    response,
                    work_dir,
                    prefix=prefix,
                    agent_id=agent_id,
                    board=board,
                    wake_partner_on_msg=(coop_mode and agent_id == 1),
                )
                emit_event("agent_response", {
                    "agent_id": agent_id,
                    "step": step,
                    "engine": self.engines[agent_id],
                    "text": response,
                    "think": getattr(bot, "last_think", "") or "",
                    "files": files,
                    "logs": logs,
                    "team_acts": team_acts,
                    "images": [os.path.relpath(ip, work_dir) for ip in new_imgs],
                    "work_dir": work_dir,
                })
                if board is not None:
                    with board.lock:
                        emit_event("team_board", {
                            "claims": list(board.claims),
                            "events": list(board.events),
                            "file_owners": dict(board.file_owners),
                            "done_flags": dict(board.done_flags),
                            "inboxes": {1: len(board.inboxes[1]), 2: len(board.inboxes[2])},
                        })

                if coop_mode and agent_id == 1:
                    self.board.initial_ready.set()

                if has_standalone_done(response):
                    if board is not None and board.must_report_before_done(agent_id) and done_rejects < 2:
                        done_rejects += 1
                        safe_print(f"{prefix}[Rejected [[DONE]] - no [[MSG]] report for partner AGENT {partner_id}!]")
                        reject_msg = (
                            f"[SYSTEM - REJECTED [[DONE]]]: You did work or tests but did NOT send partner AGENT {partner_id} "
                            "any report with results or concrete fixes via [[MSG]]...[[END_MSG]]! "
                            f"Remember: AGENT {partner_id} does NOT see your plain text in chat. "
                            "Now send concrete findings and fix code in [[MSG]]...[[END_MSG]], and only then write [[DONE]] on a separate line."
                        )
                        reject_msg = self._with_user_msgs(agent_id, reject_msg)
                        new_snap = board.snapshot(work_dir)
                        new_inbox = board.pop_inbox(agent_id)
                        effective_prompt = build_effective_prompt(
                            reject_msg,
                            include_base_sys=False,
                            board_snapshot=new_snap,
                            inbox_msgs=new_inbox,
                        )
                        imgs = new_imgs
                        if not self._pause_before_next_message(agent_id, bot, prefix):
                            finish_reason = "Stopped (/stop)"
                            break
                        continue

                    if board is not None:
                        board.set_done(agent_id, True)
                        board.add_event(agent_id, "Reported [[DONE]]")
                        safe_print(f"\n{prefix}[Reported completion of its part: [[DONE]]]")
                        if self._standby_for_partner(agent_id, partner_id, prefix):
                            done_rejects = 0
                            new_snap = board.snapshot(work_dir)
                            new_inbox = board.pop_inbox(agent_id)
                            effective_prompt = build_effective_prompt(
                                self._with_user_msgs(agent_id, "Partner sent you a message before finishing. Read it and help/fix code, then send a reply via [[MSG]] and write [[DONE]]."),
                                include_base_sys=False,
                                board_snapshot=new_snap,
                                inbox_msgs=new_inbox,
                            )
                            if not self._pause_before_next_message(agent_id, bot, prefix):
                                finish_reason = "Stopped (/stop)"
                                break
                            continue
                    else:
                        safe_print(f"\n{prefix}[Task completed: [[DONE]]]")
                    finish_reason = "Completed ([[DONE]])"
                    break

                if not files and not logs and not team_acts and not wants_wait and not new_imgs:
                    empty_nudges += 1
                    if empty_nudges > 5:
                        finish_reason = "Finished (5x no actions)"
                        if board is not None:
                            board.set_done(agent_id, True)
                            if self._standby_for_partner(agent_id, partner_id, prefix):
                                empty_nudges = 0
                                new_snap = board.snapshot(work_dir)
                                new_inbox = board.pop_inbox(agent_id)
                                effective_prompt = build_effective_prompt(
                                    self._with_user_msgs(agent_id, "Partner sent you a message. Continue working."),
                                    include_base_sys=False,
                                    board_snapshot=new_snap,
                                    inbox_msgs=new_inbox,
                                )
                                if not self._pause_before_next_message(agent_id, bot, prefix):
                                    finish_reason = "Stopped (/stop)"
                                    break
                                continue
                        break

                    nudge_msg = (
                        "You used no tool tags ([[FILE:...]], [[READ:...]], [[RUN]], [[SCREENSHOT:...]], [[MSG]]...[[END_MSG]]) "
                        "nor wrote [[DONE]]. Use a tool tag for your next step, or write [[DONE]] on a separate line when finished."
                    )
                    nudge_msg = self._with_user_msgs(agent_id, nudge_msg)
                    new_snap = board.snapshot(work_dir) if board is not None else ""
                    new_inbox = board.pop_inbox(agent_id) if board is not None else []
                    effective_prompt = build_effective_prompt(
                        nudge_msg,
                        include_base_sys=False,
                        board_snapshot=new_snap,
                        inbox_msgs=new_inbox,
                    )
                    if not self._pause_before_next_message(agent_id, bot, prefix):
                        finish_reason = "Stopped (/stop)"
                        break
                    continue

                empty_nudges = 0

                if wants_wait and coop_mode:
                    if self.status[partner_id]["busy"] and not self.board.done_flags[partner_id]:
                        safe_print(f"{prefix}[Czeka na partnera AGENT {partner_id}...]")
                        self.board.wake_events[agent_id].wait(timeout=10.0)
                        self.board.wake_events[agent_id].clear()
                    else:
                        logs += f"\n[INFO]: AGENT {partner_id} already finished its part."

                feedback = []
                if logs:
                    feedback.append(f"Result:\n{logs}")
                if files:
                    feedback.append(f"Saved: {', '.join(files)}.")
                if new_imgs:
                    img_names = [os.path.relpath(p, work_dir) for p in new_imgs]
                    feedback.append(f"Attached images: {img_names}.")
                if team_acts and not files and not logs and not new_imgs:
                    feedback.append("Board/message updated.")
                if not feedback and wants_wait:
                    feedback.append("Resumed after waiting.")

                if coop_mode:
                    feedback.append(f"Continue (report via [[MSG]]...[[END_MSG]]) or finish ([[DONE]]).")
                else:
                    feedback.append(f"Continue or finish ([[DONE]]).")

                _umsg = self.pop_user_messages(agent_id)
                if _umsg:
                    feedback.append("[USER MESSAGE - injected while you were working]:\n" + "\n".join(_umsg))
                next_msg = "\n\n".join(feedback)
                imgs = new_imgs

                if AGENT_CONTEXT_INTERVAL and step > 0 and (step % int(AGENT_CONTEXT_INTERVAL)) == 0:
                    next_msg = next_msg + "\n\n" + _context_checkpoint_instruction(agent_id)

                new_snap = board.snapshot(work_dir) if board is not None else ""
                new_inbox = board.pop_inbox(agent_id) if board is not None else []
                effective_prompt = build_effective_prompt(
                    next_msg,
                    include_base_sys=False,
                    board_snapshot=new_snap,
                    inbox_msgs=new_inbox,
                )

                if not self._pause_before_next_message(agent_id, bot, prefix):
                    finish_reason = "Stopped (/stop)"
                    break

            if step >= MAX_SAFETY_STEPS:
                finish_reason = f"Reached limit {MAX_SAFETY_STEPS} steps"
            elif self.stop_events[agent_id].is_set():
                finish_reason = "Stopped (/stop)"

        except Exception as e:
            finish_reason = f"Critical error: {e}"
            safe_print(f"{prefix}[Agent critical error {agent_id}]: {e}")
            if coop_mode and agent_id == 1:
                self.board.initial_ready.set()
        finally:
            self.status[agent_id]["busy"] = False
            self.status[agent_id]["last_reason"] = finish_reason
            if coop_mode:
                self.board.set_done(agent_id, True)
                if agent_id == 1:
                    self.board.initial_ready.set()
            emit_event("agent_done", {
                "agent_id": agent_id,
                "reason": finish_reason,
                "step": self.status[agent_id].get("step", 0),
            })
            if parallel_mode:
                safe_print(f"{prefix}[Finished: {finish_reason}]")

    def start_background(
        self,
        agent_id: int,
        task_text: str,
        pending_images=None,
        stagger_sec: float = 0.0,
        coop_mode: bool = False,
        wait_for_initial_split: bool = False,
        parallel_mode: bool = True,
    ):
        with self.launch_lock:
            if self.status[agent_id]["busy"]:
                safe_print(f"[Agent {agent_id}] Already working! Wait or use /stop.")
                return None
            self.status[agent_id] = {"busy": True, "step": 0, "task": task_text[:50], "last_reason": "Starting..."}

        def _target():
            if stagger_sec > 0:
                time.sleep(stagger_sec)
            self.run_task_sync(
                agent_id,
                task_text,
                pending_images=pending_images,
                parallel_mode=parallel_mode,
                coop_mode=coop_mode,
                wait_for_initial_split=wait_for_initial_split,
                already_started=True,
            )

        t = threading.Thread(target=_target, daemon=True, name=f"AgentThread-{agent_id}")
        self.threads[agent_id] = t
        t.start()
        return t

    def wait_threads_interruptible(self, th1, th2):
        while (th1 and th1.is_alive()) or (th2 and th2.is_alive()):
            time.sleep(0.25)

    def start_collaborative(self, task_text: str, pending_images=None):
        """Starts both agents in background (non-blocking) - user can keep typing at any time."""
        self.board.reset()
        self.team_introduced[1] = False
        self.team_introduced[2] = False
        if self.engines[1] == "hydrogen" and self.engines[2] == "hydrogen":
            print("[Info] Both agents run on Hydrogen in two separate Chrome windows - make sure Hydrogen is selected on the right in both!")
        if self.split_ws:
            print("[Note] You have /ws split - for a shared project better use /ws shared so they see each other's files.")

        b1 = self.get_bot(1)
        b2 = self.get_bot(2)
        t1_name = getattr(b1, "current_title", self.engines[1])
        t2_name = getattr(b2, "current_title", self.engines[2])
        print("\n[TEAM START - background]")
        print(f"  AGENT 1 (Leader) [{self.engines[1].upper()}]: chat '{t1_name}'")
        print(f"  AGENT 2 (Partner)[{self.engines[2].upper()}]: chat '{t2_name}'")
        print("  Type anything at any time to inject a message (delivered at the next step). /status, /stop available.\n")

        th1 = self.start_background(
            1,
            task_text,
            pending_images=pending_images,
            stagger_sec=0.0,
            coop_mode=True,
            wait_for_initial_split=False,
        )
        th2 = self.start_background(
            2,
            task_text,
            pending_images=None,
            stagger_sec=0.2,
            coop_mode=True,
            wait_for_initial_split=True,
        )
        return th1, th2

    def run_collaborative(self, task_text: str, pending_images=None):
        th1, th2 = self.start_collaborative(task_text, pending_images=pending_images)
        try:
            self.wait_threads_interruptible(th1, th2)
            print("\n[TEAM END] Both agents finished collaboration.\n")
        except KeyboardInterrupt:
            self.stop_events[1].set()
            self.stop_events[2].set()
            self.board.initial_ready.set()
            self.board.wake_events[1].set()
            self.board.wake_events[2].set()
            print("\n[Interrupted both agents (Ctrl+C)]")

    def _account_available(self, acc: dict) -> bool:
        aid = acc.get("id")
        if aid in self._exhausted_accounts:
            return False
        return True

    def _next_available_account(self, current_idx: int):
        """Returns (index, acc) of the next account not marked exhausted, or (None, None)."""
        n = len(self.accounts)
        for off in range(1, n):
            idx = (current_idx + off) % n
            acc = self.accounts[idx]
            if self._account_available(acc):
                return idx, acc
        return None, None

    def try_switch_account(self, agent_id: int) -> bool:
        """Switches agent_id to the next non-exhausted DeepSeek account.

        Returns True if switched, False if no accounts left.
        """
        if not self.auto_switch_enabled:
            return False
        cur_idx = self.account_idx.get(agent_id, 0)
        cur_acc = self.accounts[cur_idx] if self.accounts else None
        if cur_acc is not None:
            self._exhausted_accounts.add(cur_acc.get("id"))
            safe_print(f"[AutoSwitch] Account {cur_acc.get('id')} marked as exhausted.")
        idx, acc = self._next_available_account(cur_idx)
        if acc is None:
            safe_print("[AutoSwitch] No more DeepSeek accounts available. All accounts are exhausted.")
            return False
        self.account_idx[agent_id] = idx
        _nb = DeepSeekBot(account=acc)
        _nb._agent_id = agent_id
        self.bots["deepseek_%d" % agent_id] = _nb
        self.first_turn[agent_id] = False  # keep context via .agent_context file
        self.team_introduced[agent_id] = True
        safe_print(f"[AutoSwitch] Agent {agent_id} switched to account {acc.get('id')} ({acc.get('label')}).")
        return True

    def reset_account_rotation(self):
        self._exhausted_accounts.clear()


    def reload_accounts(self):
        """Reloads accounts from dsk/accounts.json and repairs agent indices."""
        try:
            self.accounts = _load_accounts()
        except Exception:
            return self.accounts
        for aid in (1, 2):
            idx = self.account_idx.get(aid, 0)
            if idx >= len(self.accounts) or idx < 0:
                self.account_idx[aid] = min(aid - 1, max(0, len(self.accounts) - 1))
        for aid in (1, 2):
            acc = self.get_account(aid)
            b = self.bots.get("deepseek_%d" % aid)
            if b is None or getattr(b, "account_id", None) != acc.get("id"):
                try:
                    _nb = DeepSeekBot(account=acc)
                    _nb._agent_id = aid
                    self.bots["deepseek_%d" % aid] = _nb
                except Exception:
                    pass
        alive = {a.get("id") for a in self.accounts}
        self._exhausted_accounts &= alive
        return self.accounts

    def add_account(self, label: str = "", account_id: str = "") -> dict:
        """Creates a new account entry (id/label/cookies/profile) and persists it."""
        aid = (account_id or "").strip() or _next_account_id(self.accounts)
        existing = {a.get("id") for a in self.accounts}
        base = aid
        n = 1
        while aid in existing:
            n += 1
            aid = "%s_%d" % (base, n)
        acc = {
            "id": aid,
            "label": label or ("Konto %d" % (len(self.accounts) + 1)),
            "cookies": os.path.abspath("dsk/cookies_%s.json" % aid),
            "profile": os.path.abspath("dsk/deepseek_profile_%s" % aid),
        }
        _ensure_acc_cookies(acc)
        self.accounts.append(acc)
        _save_accounts(self.accounts)
        return acc

    def remove_account(self, account_id: str) -> bool:
        """Removes an account by id (never removes the last one)."""
        key = (account_id or "").strip()
        if not key or len(self.accounts) <= 1:
            return False
        before = len(self.accounts)
        self.accounts = [a for a in self.accounts if a.get("id") != key]
        if len(self.accounts) == before:
            return False
        _save_accounts(self.accounts)
        self.reload_accounts()
        return True

    def _refresh_account_token(self, acc: dict, interactive: bool = False) -> str:
        """Refreshes token for one DeepSeek account. Returns new token or ''."""
        cookies_file = acc.get("cookies") or ""
        profile_dir = acc.get("profile") or ""
        old_tok = ""
        try:
            old_tok = _load_tok(cookies_file) or ""
        except Exception:
            old_tok = ""
        new_tok = ""
        if not interactive:
            new_tok = _refresh_tok_silent(cookies_file=cookies_file, profile_dir=profile_dir,
                                          old_token=old_tok) or ""
        if not new_tok and interactive:
            new_tok = _refresh_tok(interactive=True, login_timeout=300, headless=False,
                                   cookies_file=cookies_file, profile_dir=profile_dir,
                                   force_relogin=bool(old_tok), ignore_token=old_tok) or ""
        if new_tok:
            # Propagate to bots that use this account
            for aid in (1, 2):
                b = self.bots.get("deepseek_%d" % aid)
                if b is not None and getattr(b, "account_id", None) == acc.get("id"):
                    try:
                        b.set_token(new_tok)
                    except Exception:
                        pass
            if acc.get("id") == "acc1":
                try:
                    _update_token(new_tok)
                except Exception:
                    pass
        return new_tok

    def auto_refresh_tick(self, force: bool = False) -> dict:
        """Checks all DeepSeek accounts; refreshes expired tokens silently.

        Returns dict account_id -> status ('ok'|'refreshed'|'needs_login'|'error').
        """
        results = {}
        for acc in self.accounts:
            aid = acc.get("id")
            cookies_file = acc.get("cookies") or ""
            try:
                with open(cookies_file, encoding="utf-8") as f:
                    cfg = json.load(f) or {}
            except Exception:
                cfg = {}
            tok = (cfg.get("token") or "").strip()
            ck = cfg.get("cookies") or {}
            ua = cfg.get("user_agent") or ""
            valid = _check_tok(tok, cookies=ck, user_agent=ua) if tok else False
            if valid is True and not force:
                results[aid] = "ok"
                continue
            if valid is None:
                results[aid] = "error"
                continue
            # Token expired (or forced) -> try silent refresh
            new_tok = self._refresh_account_token(acc, interactive=False)
            if new_tok:
                results[aid] = "refreshed"
                safe_print(f"[AutoToken:{aid}] Token refreshed silently (length: {len(new_tok)}).")
            else:
                results[aid] = "needs_login"
                if self._auto_refresh_state.get(aid) != "needs_login":
                    safe_print(f"[AutoToken:{aid}] Token expired and silent refresh failed. "
                               f"Run /token{'2' if aid == 'acc2' else ''} to log in via browser.")
        self._auto_refresh_state = dict(results)
        return results

    def _auto_refresh_loop(self):
        # Small initial delay so the app finishes starting first
        if self._auto_refresh_stop.wait(20.0):
            return
        while not self._auto_refresh_stop.is_set():
            if self.auto_refresh_enabled:
                try:
                    self.auto_refresh_tick()
                except Exception as e:
                    safe_print(f"[AutoToken] Error: {e}")
            if self._auto_refresh_stop.wait(max(30.0, float(self.auto_refresh_interval))):
                return

    def start_auto_refresh(self):
        if self._auto_refresh_thread is not None and self._auto_refresh_thread.is_alive():
            return
        self._auto_refresh_stop.clear()
        self._auto_refresh_thread = threading.Thread(
            target=self._auto_refresh_loop, daemon=True, name="AutoTokenRefresh")
        self._auto_refresh_thread.start()

    def stop_auto_refresh(self):
        self._auto_refresh_stop.set()

    def close_all(self):
        try:
            self.stop_auto_refresh()
        except Exception:
            pass
        self.stop_events[1].set()
        self.stop_events[2].set()
        self.board.initial_ready.set()
        self.board.wake_events[1].set()
        self.board.wake_events[2].set()
        for key in ("hydrogen_1", "hydrogen_2", "gemini_1", "gemini_2"):
            if self.bots.get(key) is not None:
                self.bots[key].close()


def resolve_task_input(arg: str):
    s = arg.strip()
    low = s.lower()
    if low in ("/paste", "/multi"):
        return read_multiline_input()
    if low.startswith("/file"):
        _, _, fpath = s.partition(" ")
        fpath = fpath.strip().strip("'\"")
        if not fpath or not os.path.exists(fpath):
            print(f"[Error]: File not found: '{fpath}'")
            return ""
        with open(fpath, "r", encoding="utf-8", errors="replace") as f:
            txt = f.read().strip()
        print(f"[Loaded {len(txt)} chars from file {fpath}]")
        return txt
    return s


def _open_gui_window(url: str):
    import shutil
    import webbrowser
    candidates = [
        r"C:\Program Files\Google\Chrome\Application\chrome.exe",
        r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
        r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
        r"C:\Program Files\Microsoft\Edge\Application\msedge.exe",
    ]
    for exe in candidates:
        if os.path.exists(exe):
            try:
                subprocess.Popen([exe, f"--app={url}"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
                return True
            except Exception:
                pass
    for name in ("chrome", "msedge"):
        found = shutil.which(name)
        if found:
            try:
                subprocess.Popen([found, f"--app={url}"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
                return True
            except Exception:
                pass
    try:
        webbrowser.open(url)
        return True
    except Exception:
        return False


def main():
    parser = argparse.ArgumentParser(description="NextAgent (Liquid Glass GUI + CLI)")
    parser.add_argument("--cli", "--cmd", action="store_true", help="Run in classic CMD mode only without GUI")
    parser.add_argument("--gui-only", action="store_true", help="Run GUI server without terminal input loop")
    parser.add_argument("--no-open", action="store_true", help="Do not open browser window automatically")
    parser.add_argument("--port", type=int, default=8765, help="GUI server port (default 8765)")
    args, _ = parser.parse_known_args()

    print("=" * 74)
    print("  NextAgent — Liquid Glass GUI + Multi-Agent Coding Engine")
    print("=" * 74)
    print(f"Default working directory: {SHARED_DIR}")

    cur_sys = get_custom_system_prompt()
    if cur_sys:
        print("[System Prompt]: Active (from system.txt)")

    mgr = AgentManager()
    mgr.start_auto_refresh()
    _accs = ", ".join("%s=%s" % (a["id"], a["label"]) for a in mgr.accounts)
    print(f"[Accounts] Available DeepSeek accounts: {_accs}")
    print(f"[Accounts] Agent 1 -> {mgr.get_account(1)['id']} | Agent 2 -> {mgr.get_account(2)['id']}")

    gui_url = None
    if not args.cli:
        try:
            import gui_server
            actual_port = gui_server.start_server_thread(mgr, host="127.0.0.1", port=args.port)
            gui_url = f"http://127.0.0.1:{actual_port}/"
            print(f"[GUI] Liquid Glass GUI running at: {gui_url}")
            if not args.no_open:
                _open_gui_window(gui_url)
        except Exception as e:
            print(f"[GUI warning] Could not start GUI server ({e}). Falling back to console mode.")

    def _connect_initial():
        safe_print("Connecting to DeepSeek account (Agent 1)...")
        try:
            bot1 = mgr.get_bot(1)
            safe_print(f"Connected! Agent 1 (DeepSeek) ready. ID: {bot1.session_id}")
        except Exception as e:
            safe_print(f"[Note] DeepSeek login error: {e}")
            safe_print("You can switch to /hydrogen or /gemini.")

    if gui_url:
        threading.Thread(target=_connect_initial, daemon=True, name="InitialConnect").start()
    else:
        _connect_initial()

    if args.gui_only or (gui_url and not (sys.stdin and sys.stdin.isatty())):
        print("[GUI] Running in GUI-only mode. Press Ctrl+C to stop.")
        try:
            while True:
                time.sleep(1.0)
        except KeyboardInterrupt:
            pass
        finally:
            mgr.close_all()
        return

    print("Tip: GUI is active; you can also type commands below (/help, /team, /dual, exit).\n")

    cached_models = []
    pending_images = []

    try:
        while True:
            try:
                eng1 = mgr.engines[1].upper()
                eng2 = mgr.engines[2].upper()
                b1 = "*" if mgr.status[1]["busy"] else ""
                b2 = "*" if mgr.status[2]["busy"] else ""
                tm = "TEAM" if mgr.team_mode else "SOLO"
                ws_mode = "SPLIT" if mgr.split_ws else "SHARED"
                raw_input = input(f"Ty [A1:{eng1}{b1} | A2:{eng2}{b2} | {tm} | {ws_mode}] > ").strip()
            except (KeyboardInterrupt, EOFError):
                break

            if not raw_input:
                continue

            low = raw_input.lower()
            if low in ("wyjdz", "exit", "quit"):
                _s = STATS
                _r = _s["reads"]
                _h = _s["read_cache_hits"]
                _p = (100.0 * _h / _r) if _r else 0.0
                print("\n=== SESSION SUMMARY ===")
                print(f"  Reads: {_r}, cache hits: {_h} ({_p:.1f}% saved)")
                print(f"  RUN commands: {_s['cmds']}, patche: {_s['patches']}, pliki: {_s['files_written']}")
                print(f"  Chars sent: {_s['chars_sent']}")
                print("===========================\n")
                break

            if low in ("/help", "/?"):
                print_help()
                continue

            if low.startswith("/team"):
                _, _, t_arg = raw_input.partition(" ")
                mgr.team_mode = parse_toggle(t_arg, mgr.team_mode)
                print(f"[2-agent team mode]: {'ON (A1 briefs A2 and they collaborate)' if mgr.team_mode else 'OFF (A1 works alone)'}")
                continue

            if low.startswith("/dual"):
                _, _, d_arg = raw_input.partition(" ")
                d_arg = d_arg.strip()
                if not d_arg:
                    print("Usage: /dual <shared task>  OR  /dual <task 1> || <task 2>")
                    continue

                if "||" in d_arg:
                    t1, _, t2 = d_arg.partition("||")
                    t1 = resolve_task_input(t1)
                    t2 = resolve_task_input(t2)
                    if not t1 or not t2:
                        continue
                    print(f"\n[DUAL INDEPENDENT - background] Agent 1 ({mgr.engines[1]}) || Agent 2 ({mgr.engines[2]})")
                    mgr.start_background(1, t1, pending_images=pending_images, stagger_sec=0.0, coop_mode=False)
                    mgr.start_background(2, t2, stagger_sec=1.5, coop_mode=False)
                    pending_images.clear()
                    print("  Type anything at any time to inject a message (delivered at the next step). /status, /stop available.\n")
                else:
                    task_txt = resolve_task_input(d_arg)
                    if task_txt:
                        mgr.start_collaborative(task_txt, pending_images=pending_images)
                        pending_images.clear()
                continue

            elif low.startswith("/a1 "):
                _, _, task_part = raw_input.partition(" ")
                task_txt = resolve_task_input(task_part)
                if task_txt:
                    if mgr.status[1]["busy"]:
                        mgr.queue_user_message(1, task_txt)
                        print("[Injected message to running Agent 1 - delivered at next step]")
                    else:
                        mgr.start_background(1, task_txt, pending_images=pending_images)
                        pending_images.clear()
                        print(f"[Agent 1 ({mgr.engines[1]}) uruchomiony w tle!]")
                continue

            elif low.startswith("/a2 "):
                _, _, task_part = raw_input.partition(" ")
                task_txt = resolve_task_input(task_part)
                if task_txt:
                    if mgr.status[2]["busy"]:
                        mgr.queue_user_message(2, task_txt)
                        print("[Injected message to running Agent 2 - delivered at next step]")
                    else:
                        mgr.start_background(2, task_txt, pending_images=pending_images)
                        pending_images.clear()
                        print(f"[Agent 2 ({mgr.engines[2]}) uruchomiony w tle!]")
                continue

            elif low == "/accounts":
                print("\n=== DEEPSEEK ACCOUNTS (dsk/accounts.json) ===")
                for i, a in enumerate(mgr.accounts, 1):
                    used = []
                    if mgr.account_idx[1] == i - 1:
                        used.append("A1")
                    if mgr.account_idx[2] == i - 1:
                        used.append("A2")
                    mark = " [used by " + "+".join(used) + "]" if used else ""
                    print(f"  {i}. {a['id']} ({a['label']}) cookies={os.path.basename(a['cookies'])} profile={os.path.basename(a['profile'])}{mark}")
                print("Use: /a1_account <id|number>  |  /a2_account <id|number>\n")
                continue

            elif low.startswith("/a1_account") or low.startswith("/a2_account"):
                _aid = 1 if low.startswith("/a1_account") else 2
                _, _, acc_arg = raw_input.partition(" ")
                acc_arg = acc_arg.strip()
                if not acc_arg:
                    _cur = mgr.get_account(_aid)
                    print(f"[Agent {_aid}] Current account: {_cur['id']} ({_cur['label']}) cookies={_cur['cookies']}")
                    continue
                try:
                    _acc = mgr.set_account(_aid, acc_arg)
                    print(f"[Agent {_aid}] Account set: {_acc['id']} ({_acc['label']}) -> {_acc['cookies']}")
                    print(f"  If the token is missing/expired: /token{_aid if _aid == 2 else ''}")
                except Exception as e:
                    print(f"[Agent {_aid} account error]: {e}")
                continue

            elif low.startswith("/a1_engine"):
                _, _, e_arg = raw_input.partition(" ")
                try:
                    mgr.set_engine(1, e_arg)
                    cached_models = []
                    print(f"[Agent 1] Engine set: {mgr.engines[1].upper()}")
                except Exception as e:
                    print(f"[Agent 1 error]: {e}")
                continue

            elif low.startswith("/a2_engine"):
                _, _, e_arg = raw_input.partition(" ")
                try:
                    mgr.set_engine(2, e_arg)
                    print(f"[Agent 2] Engine set: {mgr.engines[2].upper()}")
                except Exception as e:
                    print(f"[Agent 2 error]: {e}")
                continue

            elif low.startswith("/ws"):
                _, _, w_arg = raw_input.partition(" ")
                w_arg = w_arg.strip().lower()
                if w_arg == "split":
                    mgr.split_ws = True
                    os.makedirs(SPLIT_DIR_1, exist_ok=True)
                    os.makedirs(SPLIT_DIR_2, exist_ok=True)
                    print(f"[Workspace] SPLIT mode: A1 -> {SPLIT_DIR_1} | A2 -> {SPLIT_DIR_2}")
                elif w_arg == "shared":
                    mgr.split_ws = False
                    print(f"[Workspace] SHARED mode: both agents write in {SHARED_DIR}")
                else:
                    print(f"[Workspace] Current mode: {'SPLIT (separate)' if mgr.split_ws else 'SHARED (common)'}")
                continue

            elif low == "/status":
                for aid in (1, 2):
                    st = mgr.status[aid]
                    b = mgr.peek_bot(aid)
                    ctitle = getattr(b, "current_title", "(not started)") if b else "(not started)"
                    hist_tag = " [old chat with history]" if getattr(b, "is_loaded_history", False) else ""
                    stan = (
                        f"WORKING (step {st['step']}, task: '{st['task']}...')"
                        if st["busy"]
                        else f"IDLE ({st['last_reason']})"
                    )
                    acc_tag = ""
                    if mgr.engines[aid] == "deepseek":
                        _acc = getattr(b, "account_id", None) or mgr.get_account(aid)["id"]
                        acc_tag = f" acc={_acc}"
                    print(f"  Agent {aid} [{mgr.engines[aid].upper()}{acc_tag} | '{ctitle}'{hist_tag} | {os.path.basename(mgr.get_work_dir(aid))}]: {stan}")
                continue

            elif low == "/stop":
                mgr.stop_events[1].set()
                mgr.stop_events[2].set()
                mgr.board.initial_ready.set()
                mgr.board.wake_events[1].set()
                mgr.board.wake_events[2].set()
                print("[Sent STOP signal to both background agents]")
                continue

            elif low.startswith("/msg "):
                _mtext = raw_input.partition(" ")[2].strip()
                if not _mtext:
                    print("Usage: /msg <text>  (injects message to running agents)")
                    continue
                _q = []
                for _aid in (1, 2):
                    if mgr.status[_aid]["busy"]:
                        mgr.queue_user_message(_aid, _mtext)
                        _q.append(_aid)
                if _q:
                    print(f"[Injected message to running agent(s) {_q} - delivered at next step]")
                else:
                    print("[No agent is running. Use /a1, /a2 or /dual, or type plain text to run Agent 1.]")
                continue

            elif low in ("/hydrogen", "/aistudio"):
                try:
                    mgr.set_engine(1, "hydrogen")
                    cached_models = []
                    print("[Agent 1] Switched to: AI STUDIO (Hydrogen)")
                except Exception as e:
                    print(f"[AI Studio error]: {e}")
                continue

            elif low == "/gemini":
                try:
                    mgr.set_engine(1, "gemini")
                    cached_models = []
                    print(f"[Agent 1] Switched to: GEMINI | Model: {mgr.get_bot(1).model}")
                except Exception as e:
                    print(f"[Gemini error]: {e}")
                continue

            elif low == "/deepseek":
                try:
                    mgr.set_engine(1, "deepseek")
                    cached_models = []
                    print("[Agent 1] Switched to: DEEPSEEK")
                except Exception as e:
                    print(f"[DeepSeek error]: {e}")
                continue

            elif low.startswith("/autoswitch"):
                _, _, a_arg = raw_input.partition(" ")
                a_arg = a_arg.strip().lower()
                if a_arg == "on":
                    mgr.auto_switch_enabled = True
                    print("[AutoSwitch] ON")
                elif a_arg == "off":
                    mgr.auto_switch_enabled = False
                    print("[AutoSwitch] OFF")
                elif a_arg == "reset":
                    mgr.reset_account_rotation()
                    print("[AutoSwitch] Exhausted-account list cleared.")
                else:
                    _exh = ", ".join(sorted(mgr._exhausted_accounts)) or "(none)"
                    print(f"[AutoSwitch] enabled={mgr.auto_switch_enabled}, exhausted={_exh}")
                continue

            elif low.startswith("/autocontext"):
                _, _, a_arg = raw_input.partition(" ")
                a_arg = a_arg.strip()
                if not a_arg:
                    print(f"[AutoContext] interval={AGENT_CONTEXT_INTERVAL} steps")
                else:
                    try:
                        v = int(a_arg)
                        AGENT_CONTEXT_INTERVAL = max(0, v)
                        print(f"[AutoContext] interval set to {AGENT_CONTEXT_INTERVAL} steps")
                    except ValueError:
                        print("Usage: /autocontext <steps>  (0 = off)")
                continue

            elif low.startswith("/autotoken"):
                _, _, a_arg = raw_input.partition(" ")
                a_arg = a_arg.strip().lower()
                if a_arg in ("on", "off"):
                    mgr.auto_refresh_enabled = (a_arg == "on")
                    print(f"[AutoToken] Background auto-refresh: {'ON' if mgr.auto_refresh_enabled else 'OFF'}")
                elif a_arg == "now":
                    print("[AutoToken] Checking tokens now...")
                    res = mgr.auto_refresh_tick()
                    for k, v in res.items():
                        print(f"  {k}: {v}")
                elif a_arg:
                    try:
                        iv = float(a_arg)
                        if iv < 30:
                            print("[AutoToken] Minimum interval is 30 seconds.")
                            continue
                        mgr.auto_refresh_interval = iv
                        print(f"[AutoToken] Interval set to {int(iv)}s.")
                    except ValueError:
                        print("Usage: /autotoken on|off|now|<seconds>")
                else:
                    print(f"[AutoToken] enabled={mgr.auto_refresh_enabled}, interval={int(mgr.auto_refresh_interval)}s")
                continue

            elif low in ("/token", "/refresh", "/token1") or low.startswith("/token ") or low.startswith("/refresh "):
                _acc = mgr.get_account(1)
                print(f"[Token] Refreshing DeepSeek token via browser for {_acc['id']} ({_acc['label']})...")
                try:
                    new_tok = _refresh_tok(interactive=True, login_timeout=300, headless=False,
                                           cookies_file=_acc["cookies"], profile_dir=_acc["profile"])
                except Exception as _e:
                    print(f"[Token] Error: {_e}")
                    new_tok = ""
                if new_tok:
                    if mgr.engines[1] == "deepseek":
                        b = mgr.peek_bot(1)
                        if b is not None and getattr(b, "account_id", None) == _acc["id"]:
                            b.set_token(new_tok)
                    if _acc["id"] == "acc1":
                        _update_token(new_tok)
                    print(f"[Token] Saved for {_acc['id']} (length: {len(new_tok)}).")
                else:
                    print("[Token] Failed to refresh.")
                continue

            elif low in ("/token2", "/refresh2") or low.startswith("/token2 ") or low.startswith("/refresh2 "):
                _acc = mgr.get_account(2)
                print(f"[Token] Refreshing DeepSeek token via browser for {_acc['id']} ({_acc['label']})...")
                try:
                    new_tok = _refresh_tok(interactive=True, login_timeout=300, headless=False,
                                           cookies_file=_acc["cookies"], profile_dir=_acc["profile"])
                except Exception as _e:
                    print(f"[Token] Error: {_e}")
                    new_tok = ""
                if new_tok:
                    if mgr.engines[2] == "deepseek":
                        b = mgr.peek_bot(2)
                        if b is not None and getattr(b, "account_id", None) == _acc["id"]:
                            b.set_token(new_tok)
                    print(f"[Token] Saved for {_acc['id']} (length: {len(new_tok)}).")
                else:
                    print("[Token] Failed to refresh.")
                continue

            elif low.startswith("/timeout"):
                _, _, t_arg = raw_input.partition(" ")
                t_arg = t_arg.strip()
                if not t_arg:
                    print(f"[RUN command timeout]: {RUN_TIMEOUT_SEC}s (use: /timeout <seconds>)")
                    continue
                try:
                    new_t = int(t_arg)
                    if new_t < 5 or new_t > 3600:
                        print("[Error] Allowed range: 5-3600 seconds.")
                        continue
                    RUN_TIMEOUT_SEC = new_t
                    print(f"[RUN command timeout] set to {RUN_TIMEOUT_SEC}s")
                except ValueError:
                    print("[Error] Provide a number of seconds.")
                continue

            elif low.startswith("/autovision"):
                _, _, t_arg = raw_input.partition(" ")
                t_arg = t_arg.strip()
                if not t_arg:
                    print(f"[Auto-Vision]: {AUTO_VISION_MAX} image(s) per RUN command (use: /autovision 0-4)")
                    continue
                try:
                    n = int(t_arg)
                    if n < 0 or n > 4:
                        print("[Error] Allowed range: 0-4.")
                        continue
                    AUTO_VISION_MAX = n
                    print(f"[Auto-Vision] set to {AUTO_VISION_MAX} image(s) per RUN command")
                except ValueError:
                    print("[Error] Provide a number 0-4.")
                continue

            elif low == "/stats":
                hits = STATS["read_cache_hits"]
                reads = STATS["reads"]
                pct = (100.0 * hits / reads) if reads else 0.0
                print("\n=== SESSION STATS ===")
                print(f"  Files read:         {reads}")
                print(f"  Cache hits (saved): {hits} ({pct:.1f}%)")
                print(f"  Chars sent:         {STATS['chars_sent']}")
                print(f"  RUN commands:       {STATS['cmds']}")
                print(f"  Patches:            {STATS['patches']}")
                print(f"  Files written:      {STATS['files_written']}")
                print("=========================\n")
                continue

            elif low in ("/cacheclear", "/clearcache", "/cache", "/flushcache"):
                with READ_CACHE_LOCK:
                    READ_CACHE.clear()
                print("[Read cache] cleared.")
                continue

            elif low == "/models":
                b = mgr.get_bot(1)
                cached_models = b.list_models()
                print(f"\nAvailable models (Agent 1: {mgr.engines[1]}):")
                for idx, m in enumerate(cached_models, 1):
                    print(f"  {idx}. {m}")
                print("Use: /model <number_or_name>\n")
                continue

            elif low.startswith("/model"):
                if mgr.engines[1] == "hydrogen":
                    print("[Info] In AI Studio change the model in the Chrome window on the right.")
                    continue
                b = mgr.get_bot(1)
                _, _, m_arg = raw_input.partition(" ")
                m_arg = m_arg.strip()
                if not m_arg:
                    print(f"Current model: {getattr(b, 'model', mgr.engines[1])}")
                    continue
                if m_arg.isdigit():
                    if not cached_models:
                        cached_models = b.list_models()
                    idx = int(m_arg) - 1
                    if 0 <= idx < len(cached_models):
                        m_arg = cached_models[idx]
                    else:
                        print("Invalid model number.")
                        continue

                if mgr.engines[1] == "gemini":
                    try:
                        b.set_model(m_arg)
                        mgr.first_turn[1] = True
                        print(f"[Gemini] Model changed to: {b.model}")
                    except Exception as e:
                        print(f"[Model change error]: {e}")
                else:
                    if "r1" in m_arg.lower() or "reasoner" in m_arg.lower():
                        b.thinking_enabled = True
                        print("[DeepSeek] Mode: deepseek-reasoner (Thinking ON)")
                    else:
                        b.thinking_enabled = False
                        print("[DeepSeek] Mode: deepseek-chat (Thinking OFF)")
                continue

            elif low.startswith("/think"):
                b = mgr.get_bot(1)
                _, _, t_arg = raw_input.partition(" ")
                if mgr.engines[1] == "deepseek":
                    b.thinking_enabled = parse_toggle(t_arg, b.thinking_enabled)
                    print(f"[DeepSeek] Thinking: {'ON' if b.thinking_enabled else 'OFF'}")
                elif mgr.engines[1] == "gemini":
                    cur_think = ("pro" in b.model.lower() or "thinking" in b.model.lower())
                    want_think = parse_toggle(t_arg, cur_think)
                    new_m = "BASIC_PRO" if want_think else "BASIC_FLASH"
                    b.set_model(new_m)
                    mgr.first_turn[1] = True
                    print(f"[Gemini] Thinking: {'ON' if want_think else 'OFF'} ({new_m})")
                else:
                    print("[Info] In AI Studio set the thinking budget in Chrome.")
                continue

            elif low.startswith("/show"):
                b = mgr.get_bot(1)
                _, _, s_arg = raw_input.partition(" ")
                b.show_thoughts = parse_toggle(s_arg, b.show_thoughts)
                print(f"[Show thoughts]: {'TAK' if b.show_thoughts else 'NIE'}")
                continue

            elif low.startswith("/search"):
                b = mgr.get_bot(1)
                _, _, s_arg = raw_input.partition(" ")
                if mgr.engines[1] == "deepseek":
                    b.search_enabled = parse_toggle(s_arg, b.search_enabled)
                    print(f"[DeepSeek] Web search: {'ON' if b.search_enabled else 'OFF'}")
                elif mgr.engines[1] == "gemini":
                    b.search_hint = parse_toggle(s_arg, b.search_hint)
                    print(f"[Gemini] @Google Search: {'ON' if b.search_hint else 'OFF'}")
                else:
                    print("[Info] In AI Studio enable Google Search on the right in Chrome.")
                continue

            elif low.startswith("/img"):
                _, _, img_arg = raw_input.partition(" ")
                img_arg = img_arg.strip().strip("'\"")
                if not img_arg:
                    print("Provide an image path, e.g.: /img workspace\\screen.png")
                    continue
                if not os.path.exists(img_arg):
                    ws_try = os.path.join(SHARED_DIR, img_arg)
                    if os.path.exists(ws_try):
                        img_arg = ws_try
                    else:
                        print(f"[Error] Image not found: '{img_arg}'")
                        continue
                pending_images.append(os.path.abspath(img_arg))
                print(f"[Image attached]: {img_arg}")
                continue

            elif low in ("/chats", "/list", "/menu"):
                show_chats_menu(mgr.get_bot(1))
                continue

            elif low.startswith("/open2"):
                if mgr.engines[2] != "deepseek":
                    print("[Info] /open2 works when Agent 2 uses the DeepSeek engine.")
                    continue
                b1 = mgr.get_bot(1)
                b2 = mgr.get_bot(2)
                if not b2.cached_sessions and b1.cached_sessions:
                    b2.cached_sessions = b1.cached_sessions
                _, _, arg = raw_input.partition(" ")
                arg = arg.strip()
                if not arg.isdigit() or not b2.cached_sessions:
                    show_chats_menu(b1)
                    print("Podaj numer z listy, np.: /open2 2")
                    continue
                idx = int(arg) - 1
                if 0 <= idx < len(b2.cached_sessions):
                    target = b2.cached_sessions[idx]
                    ok, n_msgs, prev = b2.open_session(target["id"], target["title"])
                    if ok:
                        mgr.first_turn[2] = False
                        print(f"\n[Agent 2 loaded chat #{arg}]: '{target['title']}' ({n_msgs} messages)")
                        if prev:
                            print(f"   Last message: {prev}...")
                else:
                    print("Invalid chat number.")
                continue

            elif low.startswith("/open"):
                if mgr.engines[1] != "deepseek":
                    print("[Info] /open works when Agent 1 uses the DeepSeek engine.")
                    continue
                b = mgr.get_bot(1)
                _, _, arg = raw_input.partition(" ")
                arg = arg.strip()
                if not arg.isdigit() or not b.cached_sessions:
                    if not b.cached_sessions:
                        show_chats_menu(b)
                    print("Podaj numer z listy, np.: /open 1")
                    continue
                idx = int(arg) - 1
                if 0 <= idx < len(b.cached_sessions):
                    target = b.cached_sessions[idx]
                    ok, n_msgs, prev = b.open_session(target["id"], target["title"])
                    if ok:
                        mgr.first_turn[1] = (n_msgs == 0)
                        print(f"\n[Agent 1 loaded old chat #{arg}]: '{target['title']}' ({n_msgs} messages)")
                        if prev:
                            print(f"   Last message: {prev}...")
                else:
                    print("Invalid chat number.")
                continue

            elif low == "/new":
                b = mgr.get_bot(1)
                b.create_session()
                mgr.first_turn[1] = True
                mgr.team_introduced[1] = False
                pending_images.clear()
                print("\n[Created new chat for Agent 1]")
                continue

            elif low.startswith("/rename"):
                if mgr.engines[1] != "deepseek":
                    print("[Info] /rename works only with DeepSeek.")
                    continue
                b = mgr.get_bot(1)
                _, _, title_arg = raw_input.partition(" ")
                title_arg = title_arg.strip()
                if title_arg:
                    b.rename_session(b.session_id, title_arg)
                    print(f"[Title changed to]: {title_arg}")
                continue

            elif low.startswith("/del"):
                if mgr.engines[1] != "deepseek":
                    print("[Info] /del works only with DeepSeek.")
                    continue
                b = mgr.get_bot(1)
                _, _, del_arg = raw_input.partition(" ")
                del_arg = del_arg.strip()
                target_sid = b.session_id
                target_name = b.current_title
                if del_arg.isdigit() and b.cached_sessions:
                    d_idx = int(del_arg) - 1
                    if 0 <= d_idx < len(b.cached_sessions):
                        target_sid = b.cached_sessions[d_idx]["id"]
                        target_name = b.cached_sessions[d_idx]["title"]
                if input(f"Delete chat '{target_name}'? (y/n) > ").strip().lower() in ("t", "tak", "y"):
                    b.delete_session(target_sid)
                    print("[Chat deleted]")
                continue

            elif low in ("/paste", "/multi"):
                task_text = read_multiline_input()
                if not task_text:
                    print("[Cancelled - empty text]")
                    continue

            elif raw_input.startswith("/file"):
                task_text = resolve_task_input(raw_input)
                if not task_text:
                    continue

            elif raw_input.startswith("/sys"):
                _, _, sys_arg = raw_input.partition(" ")
                sys_arg = sys_arg.strip()
                if not sys_arg:
                    act = get_custom_system_prompt()
                    print(f"\n[Current System Prompt]:\n{act if act else '(none)'}\n")
                elif sys_arg.lower() == "clear":
                    set_custom_system_prompt("")
                    print("[System Prompt cleared]")
                else:
                    set_custom_system_prompt(sys_arg)
                    print(f"[System Prompt saved]:\n{sys_arg}")
                continue

            else:
                _any_busy = mgr.status[1]["busy"] or mgr.status[2]["busy"]
                if _any_busy:
                    _qto = []
                    for _aid in (1, 2):
                        if mgr.status[_aid]["busy"]:
                            mgr.queue_user_message(_aid, raw_input)
                            _qto.append(_aid)
                    if _qto:
                        print(f"[Injected message to running agent(s) {_qto} - delivered at next step]")
                        continue
                task_text = raw_input

            if mgr.team_mode:
                mgr.start_collaborative(task_text, pending_images=pending_images)
                pending_images.clear()
            else:
                mgr.start_background(1, task_text, pending_images=pending_images, parallel_mode=False)
                pending_images.clear()
                print("[Agent 1] Working in background - you can type anything at any time to inject a message (delivered at the next step).")
    finally:
        mgr.close_all()


if __name__ == "__main__":
    sys.modules["run_agent"] = sys.modules[__name__]
    main()