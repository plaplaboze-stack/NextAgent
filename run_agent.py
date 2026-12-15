import json
import mimetypes
import os
import re
import subprocess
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

# Token NIE jest juz hardkodowany - zrodlem prawdy jest dsk/cookies.json (pole "token").
# Gdy token wygasnie (blad 40003 / HTTP 401), agent sam sprobuje odswiezyc przez przegladarke.
from dsk.token_manager import (
    load_token_from_cookies as _load_tok,
    save_token_to_cookies as _save_tok,
    refresh_token_via_browser as _refresh_tok,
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

MIN_MSG_INTERVAL_SEC = 10.0  # Odstęp 10s dla DeepSeek/Gemini (Hydrogen ma 0s!)
IMAGE_EXTS = (".png", ".jpg", ".jpeg", ".webp")

# --- Konfigurowalne w locie (/timeout, /autovision) ---
RUN_TIMEOUT_SEC = 90
AUTO_VISION_MAX = 1

# --- Cache odczytow (oszczednosc tokenow) ---
# Klucz: absolutna sciezka. Wartosc: (mtime, size, set_of_ranges).
# Jesli plik niezmieniony i ten sam zakres -> pomijamy tresc (CACHE HIT).
READ_CACHE = {}
READ_CACHE_LOCK = threading.Lock()

# --- Statystyki sesji (/stats) ---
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
    """Ustawia nowy token i aktualizuje naglowek Authorization w BASE_HEADERS."""
    global TOKEN
    TOKEN = (new_token or "").strip()
    BASE_HEADERS["authorization"] = f"Bearer {TOKEN}"
    try:
        _save_tok(TOKEN)
    except Exception:
        pass

BASE_SYS_PROMPT = """Autonomiczny inżynier (Windows, katalog `workspace`). Analizuj, koduj, testuj i naprawiaj.

Oszczędzanie tokenów:
- Podczas pracy zwracaj TYLKO bloki narzędzi (zero komentarzy). Podsumuj krótko przed `[[DONE]]`.
- Łącz akcje naraz (wiele `[[READ]]`/`[[PATCH]]`/`[[FILE]]`) i komendy CMD przez &&.
- Do małych zmian używaj `[[PATCH]]` zamiast `[[FILE]]`.
- Nie powtarzaj `[[READ]]` dla znanych plików; ograniczaj logi w `[[RUN]]`.
- Obrazy `.png`/`.jpg` z `[[RUN]]` trafiają do Ciebie automatycznie — nie dubluj `[[INSPECT]]`.

Narzędzia (`[[...]]`, ścieżki bez `workspace/`):
1. Zapis pliku:
[[FILE:plik.ext]]
treść
[[END_FILE]]
2. Edycja punktowa:
[[PATCH:plik.ext]]
<<<OLD
stary
===
nowy
>>>
[[END_PATCH]]
3. Odczyt (opcj. `:od-do`): `[[READ:plik.ext]]`
4. CMD (bez PowerShell Start-Job):
[[RUN]]
komenda
[[END_RUN]]
5. Zrzut pulpitu: `[[SCREENSHOT:nazwa.png]]`
6. Podgląd obrazu: `[[INSPECT:nazwa.png]]`
7. **Grep** (szukanie w plikach): `[[GREP:wzorzec]]`, opcjonalnie `|ext=.py,.txt` `|literal` `|-i` `|max=100`
8. **Git**: `[[GIT:status]]`, `[[GIT:diff]]`, `[[GIT:diff staged]]`, `[[GIT:log 20]]`, `[[GIT:commit opis zmiany]]`
9. **Checkpoint** (undo): `[[CHECKPOINT:create label]]`, `[[CHECKPOINT:list]]`, `[[CHECKPOINT:restore]]` (przywraca ostatni), `[[CHECKPOINT:restore cp_123]]`
10. **TODO plan**: `[[TODO:pkt1 | pkt2 | pkt3]]`, `[[TODO:]]` (podgląd), `[[TODO:done 2]]`, `[[TODO:undone 2]]`
11. **Web fetch**: `[[WEB:https://...]]` (pobiera tekst strony)
12. Koniec (osobna linia po testach): `[[DONE]]`

Powitania/pytania ogólne: zwykły tekst bez narzędzi."""

TEAM_LEAD_RULES = """[ZESPÓŁ — LIDER (AGENT 1)]
Pracujesz równolegle z AGENTEM 2 w tym samym `workspace`. Partner widzi tylko pliki, tablicę i wiadomości `[[MSG]]...[[END_MSG]]` (nie widzi zwykłego tekstu!).
Narzędzia zespołu: `[[MSG]]...[[END_MSG]]`, `[[CLAIM:co robisz / pliki]]`, `[[WAIT]]`.
Zasady:
1. W 1. kroku wyślij AGENTOWI 2 briefing przez `[[MSG]]...[[END_MSG]]` (projekt, znane błędy, zadania/pliki, polecenie odesłania wyników przez `[[MSG]]`).
2. Zarezerwuj swoją część (`[[CLAIM:...]]`) i od razu działaj (`[[READ:...]]`/`[[PATCH:...]]`/`[[FILE:...]]`/`[[RUN]]`/`[[SCREENSHOT:...]]`).
3. Nie pisz `[[DONE]]` dopóki cały projekt nie jest sprawdzony."""

TEAM_PARTNER_RULES = """[ZESPÓŁ — PARTNER (AGENT 2)]
Pracujesz równolegle z AGENTEM 1 w tym samym `workspace`. AGENT 1 widzi tylko pliki i wiadomości `[[MSG]]...[[END_MSG]]` (nie widzi zwykłego tekstu!).
Narzędzia zespołu: `[[MSG]]...[[END_MSG]]`, `[[CLAIM:co robisz / pliki]]`, `[[WAIT]]`.
Zasady:
1. Przeczytaj briefing w [WIADOMOŚCI OD PARTNERA].
2. Nie twórz wielu plików `audit_*.py` — używaj jednego pliku roboczego i jednego czystego pliku poprawek.
3. Zarezerwuj część (`[[CLAIM:...]]`), czytaj/testuj (`[[READ:...]]`/`[[RUN]]`), używaj `[[PATCH:...]]` do małych zmian.
4. Po testach wyślij AGENTOWI 1 konkretne wyniki, linie błędów i poprawki przez `[[MSG]]...[[END_MSG]]` (bez raportu `[[DONE]]` zostanie odrzucone)."""

def safe_print(*args, **kwargs):
    with PRINT_LOCK:
        print(*args, **kwargs)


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
        safe_print(f"[Anty-bot DeepSeek] Czekam {delay:.1f}s przed wysłaniem wiadomości...")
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
            parts.append(f"[DODATKOWE WYTYCZNE OD UŻYTKOWNIKA]:\n{custom_sys}")
    if team_rules_block:
        parts.append(team_rules_block)
    if team_role_header:
        parts.append(team_role_header)
    if board_snapshot:
        parts.append(f"[WSPÓLNA TABLICA ZESPOŁU]:\n{board_snapshot}")
    if inbox_msgs:
        parts.append("[WIADOMOŚCI OD PARTNERA]:\n" + "\n\n".join(inbox_msgs))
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
            ) or "(brak rezerwacji — tablica pusta)"
            events_str = "\n".join(self.events[-8:]) or "(brak działań)"
            owners_copy = dict(self.file_owners)
            d1 = "GOTOWY" if self.done_flags[1] else "PRACUJE"
            d2 = "GOTOWY" if self.done_flags[2] else "PRACUJE"

        code_files = []
        other_files = []
        try:
            for root, dirs, fnames in os.walk(work_dir):
                dirs[:] = [d for d in dirs if not d.startswith(("__pycache__", ".bak", ".git", "venv"))]
                for fn in fnames:
                    rel = os.path.relpath(os.path.join(root, fn), work_dir)
                    owner = owners_copy.get(rel)
                    tag = f" (autor: AGENT {owner})" if owner else ""
                    entry = f"{rel}{tag}"
                    if fn.lower().endswith((".py", ".json", ".md", ".txt", ".bat", ".ps1")):
                        code_files.append(entry)
                    else:
                        other_files.append(entry)
        except Exception:
            pass

        prioritized = sorted(code_files) + sorted(other_files)
        files_str = ", ".join(prioritized[:30]) or "(pusto)"
        if len(prioritized) > 30:
            files_str += f" ... (+{len(prioritized) - 30} innych)"

        return (
            f"Status: AGENT 1 [{d1}] | AGENT 2 [{d2}]\n"
            f"Pliki w workspace: {files_str}\n"
            f"Rezerwacje zadań (CLAIM):\n{claims_str}\n"
            f"Ostatnie akcje i wyniki zespołu:\n{events_str}"
        )


class DeepSeekStreamParser:
    """Składa strumień SSE DeepSeeka (patche p/o/v). Typ fragmentu śledzimy niezależnie od drukowania."""

    def __init__(self):
        self.path = ""
        self.ftype = "RESPONSE"

    def feed(self, obj: dict) -> list:
        out = []
        self._apply(obj.get("p"), obj.get("o"), obj.get("v"), out)
        return out

    def _emit(self, text, out):
        if text:
            out.append(("think" if self.ftype.startswith("THINK") else "answer", text))

    def _add_fragments(self, fragments, out):
        for f in fragments:
            if isinstance(f, dict):
                self.ftype = str(f.get("type") or "RESPONSE").upper()
                self._emit(f.get("content"), out)
        # kolejne kawałki bez "p" należą do treści ostatniego fragmentu
        self.path = "response/fragments/-1/content"

    def _apply(self, p, o, v, out):
        if p is not None:
            self.path = p
        path = self.path

        if isinstance(v, dict):
            if "response" in v:  # pierwszy pakiet: cała wiadomość
                self._add_fragments(v["response"].get("fragments") or [], out)
        elif isinstance(v, list):
            if o == "BATCH":
                for op in v:
                    self._apply(f"{path}/{op.get('p', '')}", op.get("o"), op.get("v"), out)
            elif path.endswith("fragments"):  # NOWY fragment, np. początek odpowiedzi
                self._add_fragments(v, out)
        elif isinstance(v, str) and path.endswith("content"):
            if path.endswith("thinking_content"):  # starszy format
                self.ftype = "THINK"
            elif path == "response/content":
                self.ftype = "RESPONSE"
            self._emit(v, out)


class DeepSeekBot:
    def __init__(self):
        self.pow_solver = DeepSeekPOW()
        self.session_id = None
        self.current_title = "(nowy czat)"
        self.parent_id = None
        self.is_loaded_history = False
        self.cached_sessions = []
        self.thinking_enabled = True
        self.search_enabled = False
        self.show_thoughts = True

    def _unwrap(self, res):
        try:
            data = res.json()
        except Exception:
            raise RuntimeError(f"Błąd HTTP {res.status_code}: {res.text[:200]}")
        if data.get("code") != 0:
            raise RuntimeError(f"Błąd API {data.get('code')}: {data.get('msg')}")
        d = data.get("data") or {}
        return d.get("biz_data", d)

    def _get(self, path, params=None):
        r = requests.get(
            f"{BASE_URL}{path}",
            headers=BASE_HEADERS,
            cookies=COOKIES,
            params=params,
            impersonate="chrome120",
            timeout=30,
        )
        return self._unwrap(r)

    def _post(self, path, payload):
        r = requests.post(
            f"{BASE_URL}{path}",
            headers={**BASE_HEADERS, **JSON_H},
            cookies=COOKIES,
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
        self.current_title = title or "(nowy czat)"
        return self.session_id

    def list_sessions(self) -> list:
        biz = self._get("/chat_session/fetch_page", {"lte_cursor.pinned": "false"})
        sessions = (biz or {}).get("chat_sessions") or []
        self.cached_sessions = []
        for s in sessions[:30]:
            self.cached_sessions.append({
                "id": s.get("id"),
                "title": s.get("title") or "(bez tytułu)",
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
            self.current_title = title or "(załadowany czat)"
            return True, len(messages), last_preview
        except Exception as e:
            safe_print(f"[Błąd otwierania czatu]: {e}")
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
            safe_print(f"[DeepSeek] Wysyłam obraz do analizy: {filename}...")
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
                headers={**BASE_HEADERS, "x-ds-pow-response": upload_pow},
                cookies=COOKIES,
                multipart=mp,
                impersonate="chrome120",
                timeout=30,
            )
            data = res.json()
            if data.get("code") == 0:
                biz = data.get("data", {}).get("biz_data", {})
                fid = biz.get("id") or biz.get("file_id")
                safe_print(f"[DeepSeek] Załączono obraz (ID: {fid})")
                return fid
            safe_print(f"[DeepSeek] Błąd uploadu obrazu: {data}")
        except Exception as e:
            safe_print(f"[DeepSeek] Błąd uploadu obrazu: {e}")
        finally:
            if mp is not None:
                try:
                    mp.close()
                except Exception:
                    pass
        return None

    def ask(self, prompt_text: str, files=None, stream_print: bool = True, stop_event: threading.Event = None) -> str:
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
                **BASE_HEADERS,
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
                cookies=COOKIES,
                json=payload,
                stream=True,
                impersonate="chrome120",
                timeout=(15, 240),
            )

            full_response = ""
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
                                safe_print(f"\n[Błąd serwera DeepSeek]: {err_obj.get('msg')} (kod {code})")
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
                        if kind == "think":
                            if stream_print and self.show_thoughts:
                                if not in_think:
                                    print("\033[90m[myślenie] ", end="", flush=True)
                                    in_think = True
                                print(txt, end="", flush=True)
                        else:
                            if in_think:
                                print("\033[0m\n")
                                in_think = False
                            full_response += txt
                            if stream_print:
                                print(txt, end="", flush=True)
                except Exception:
                    pass

            if stream_print:
                if in_think:
                    print("\033[0m")
                print()

            _mark_ds_finished(MIN_MSG_INTERVAL_SEC)

            if invalid_token:
                if attempt < 2:
                    safe_print(f"\n[Token] Token wygasl (blad 40003/401). Probuje odswiezyc przez przegladarke (proba {attempt + 1}/3)...")
                    try:
                        new_tok = _refresh_tok(interactive=True, login_timeout=300, headless=False)
                    except Exception as _e:
                        safe_print(f"[Token] Blad odswiezania: {_e}")
                        new_tok = ""
                    if new_tok:
                        _update_token(new_tok)
                        safe_print("[Token] Odswiezony. Ponawiam zapytanie...")
                        continue
                    safe_print("[Token] Nie udalo sie odswiezyc tokenu.")
                return full_response

            if rate_limited and attempt < 2:
                safe_print(f"[Cooldown DeepSeek] Czekam 15s i ponawiam próbę ({attempt + 1}/3)...")
                if not _interruptible_sleep(15.0, stop_event=stop_event):
                    return ""
                continue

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
        err_b = (err_b or b"") + f"\n[TIMEOUT: komenda przekroczyła {timeout_sec}s i została zamknięta]".encode("utf-8")

    ansi_re = re.compile(r"\x1b\[[0-9;?]*[A-Za-z]")
    out_s = ansi_re.sub("", (out_b or b"").decode("utf-8", errors="replace"))
    err_s = ansi_re.sub("", (err_b or b"").decode("utf-8", errors="replace"))
    if len(out_s) > 2500:
        out_s = out_s[:700] + "\n[... obcięto środek ...]\n" + out_s[-1600:]
    if len(err_s) > 2000:
        err_s = err_s[:500] + "\n[... obcięto środek ...]\n" + err_s[-1400:]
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
    """Rozdziela tekst na bloki wieloliniowe poza markdown fences oraz tekst bezpieczny dla tagów jednoliniowych."""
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

        # Fallback: jednolinijkowe otwarcie/zamknięcie FILE/PATCH/RUN/MSG/CLAIM na tej samej linii (poza backtickami)
        prose_lines.append(line)

    prose = "".join(prose_lines)
    # Usuń fragmenty w pojedynczych backtickach, żeby przykłady w komentarzach nie odpalały narzędzi
    prose_no_inline = re.sub(r"`[^`\n]*`", "", prose)
    return blocks, prose_no_inline


def _apply_patch_hunks(content: str, patch_body: str):
    """Stosuje bloki <<<OLD ... === ... >>> na treści pliku. Zwraca (new_content, num_hunks, err)."""
    norm_body = patch_body.replace("\r\n", "\n")
    hunks = re.findall(r"<<<OLD\n(.*?)\n===\n(.*?)\n>>>", norm_body, re.S)
    if not hunks:
        return content, 0, "Błąd składni PATCH: brak bloków <<<OLD ... === ... >>>."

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
            return content, 0, f"Błąd PATCH (blok #{idx}): nie znaleziono fragmentu '{preview}...'"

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

    if board is not None:
        partner_id = 2 if agent_id == 1 else 1
        for kind, _, body in blocks:
            if kind == "CLAIM":
                ct = body.strip()
                if ct:
                    board.add_claim(agent_id, ct)
                    board.add_event(agent_id, f"Zarezerwował: {ct[:120]}")
                    team_actions.append(f"CLAIM: {ct}")
                    safe_print(f"{prefix}[CLAIM]: {ct}")
            elif kind == "MSG":
                mt = body.strip()
                if mt:
                    board.send_msg(agent_id, partner_id, mt)
                    board.add_event(agent_id, f"Wysłał MSG do AGENT {partner_id}: {mt[:120]}")
                    team_actions.append(f"MSG -> AGENT {partner_id}")
                    safe_print(f"{prefix}[MSG -> AGENT {partner_id}]: {mt}")

        for claim_inline in re.findall(r"(?:<<<|\[\[)CLAIM:([^\n>\]]+)(?:>>>|\]\])", prose):
            ct = claim_inline.strip()
            if ct:
                board.add_claim(agent_id, ct)
                board.add_event(agent_id, f"Zarezerwował: {ct[:120]}")
                team_actions.append(f"CLAIM: {ct}")
                safe_print(f"{prefix}[CLAIM]: {ct}")

        for msg_inline in re.findall(r"(?:<<<|\[\[)MSG:([^\n>\]]+)(?:>>>|\]\])", prose):
            mt = msg_inline.strip()
            if mt:
                board.send_msg(agent_id, partner_id, mt)
                board.add_event(agent_id, f"Wysłał MSG do AGENT {partner_id}: {mt[:120]}")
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
                    board.add_event(agent_id, f"Zapisał plik {rel}")
                    board.mark_worked(agent_id)
                safe_print(f"{prefix}[Plik utworzony/nadpisany]: {full_path}")
            except Exception as e:
                safe_print(f"{prefix}[Błąd zapisu pliku {clean_name}]: {e}")
        else:
            if not (os.path.exists(full_path) and os.path.isfile(full_path)):
                terminal_logs.append(f"Błąd PATCH: Plik '{clean_name}' nie istnieje.")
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
                    board.add_event(agent_id, f"Zmodyfikował {rel} (patch x{n_hunks})")
                    board.mark_worked(agent_id)
                safe_print(f"{prefix}[Plik zmodyfikowany (PATCH x{n_hunks})]: {full_path}")
            except Exception as e:
                terminal_logs.append(f"Błąd PATCH '{clean_name}': {e}")

    # READ (z obsługą zakresów :start-end, dedup i CACHE) — CACHE HIT oszczędza tokeny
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
                # CACHE HIT: jesli plik niezmieniony i ten sam zakres, pomijamy tresc.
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
                        "[Tresc pominieta dla oszczednosci tokenow - plik identyczny jak wczesniej. "
                        "Jesli chcesz wymusic ponowny odczyt, uzyj innego zakresu lub zmodyfikuj plik.]"
                    )
                    safe_print(f"{prefix}[CACHE HIT]: {full_path} (zakres {start_line}-{end_line})")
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
                    hint = f"\n[... uci\u0119to na linii {e_idx}/{total}; dalsze linie: [[READ:{clean_name}:{e_idx+1}-{nxt_end}]]]"
                block_txt = f"--- {clean_name} (linie {s_idx+1 if total else 0}-{e_idx} z {total}) ---\n{numbered}{hint}"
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
                safe_print(f"{prefix}[Plik odczytany]: {full_path}")
            except Exception as e:
                read_logs.append(f"B\u0142\u0105d odczytu pliku {clean_name}: {e}")
        else:
            read_logs.append(f"B\u0142\u0105d: Plik '{clean_name}' nie istnieje w katalogu roboczym.")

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
            out = f"Blad: nieznana komenda GIT '{gcmd}' (status, diff, log N, commit opis)"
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
            out = f"Blad: nieznana komenda CHECKPOINT '{cpspec}' (create [label], list, restore [id])"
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
                out = f"Blad: {e}"
        elif tl.startswith("undone "):
            try:
                out = _todo_update(work_dir, int(ts.split()[1]), False)
            except Exception as e:
                out = f"Blad: {e}"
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
            safe_print(f"{prefix}[Zrobiono zrzut ekranu]: {sname}")
            if spath not in images_to_send:
                images_to_send.append(spath)
            terminal_logs.append(f"Zrzut ekranu '{sname}' załączony.")
        else:
            terminal_logs.append("Błąd: nie udało się zrobić zrzutu ekranu (zainstaluj mss lub pillow).")

    # INSPECT
    for raw_insp in re.findall(r"(?:<<<|\[\[)INSPECT:([^\n>\]]+)(?:>>>|\]\])", prose):
        iname = _clean_rel_path(raw_insp, work_dir)
        ipath = os.path.normpath(os.path.join(work_dir, iname))
        if os.path.exists(ipath) and os.path.isfile(ipath):
            if ipath not in images_to_send:
                images_to_send.append(ipath)
                safe_print(f"{prefix}[Załączono obraz do inspekcji]: {iname}")
                terminal_logs.append(f"Załączono obraz '{iname}'.")
        else:
            terminal_logs.append(f"Błąd: Plik obrazu '{iname}' nie istnieje w workspace.")

    # RUN
    run_cmds = [body for kind, _, body in blocks if kind == "RUN"]
    if run_cmds:
        run_start_ts = time.time() - 1.5
        for cmd in run_cmds:
            clean_cmd = cmd.strip()
            safe_print(f"{prefix}[Wykonywanie komendy]: {clean_cmd}")
            STATS["cmds"] += 1
            rc, out_s, err_s = _run_shell_cmd(clean_cmd, work_dir, timeout_sec=RUN_TIMEOUT_SEC)
            err_part = f"\nSTDERR:\n{err_s}" if err_s.strip() else ""
            out_msg = f"CMD: `{clean_cmd}` (rc={rc})\nSTDOUT:\n{out_s}{err_part}"
            terminal_logs.append(out_msg)
            if board is not None:
                snippet_src = (out_s.strip() or err_s.strip()).replace("\n", " | ")
                tail = snippet_src[-220:] if snippet_src else "(brak wyjścia)"
                board.add_event(agent_id, f"Uruchomił `{clean_cmd}` (kod {rc}) -> {tail}")
                board.mark_worked(agent_id)
            safe_print(f"{prefix}   -> Kod wyjścia: {rc}")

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
                safe_print(f"{prefix}[Auto-Vision] Wykryto świeży screenshot: {os.path.relpath(fpath, work_dir)}")
        if len(fresh_imgs) > max(0, AUTO_VISION_MAX):
            terminal_logs.append(f"(Auto-Vision załączył 2 najnowsze obrazy z {len(fresh_imgs)}; starsze przez [[INSPECT:nazwa]]).")

    wants_wait = ("<<<WAIT>>>" in prose) or (f"[[WAIT]]" in prose)
    all_logs = read_logs + terminal_logs
    return created_files, "\n\n".join(all_logs), team_actions, wants_wait, images_to_send

def read_multiline_input() -> str:
    print("[Tryb wklejania: wklej tekst, a na końcu w nowej linii wpisz /end i Enter]:")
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
        print("[Info] Lista czatów jest dostępna tylko dla silnika DeepSeek.")
        return
    print("\nPobieranie listy czatów...")
    try:
        sessions = bot.list_sessions()
    except Exception as e:
        print(f"Błąd pobierania listy czatów: {e}")
        return

    print("\n" + "=" * 60)
    print("         TWOJE CZATY NA KONCIE DEEPSEEK")
    print("=" * 60)
    if not sessions:
        print("(Brak czatów lub błąd połączenia)")
    for i, s in enumerate(sessions, 1):
        cur_marker = " [*AKTYWNY*]" if s["id"] == bot.session_id else ""
        print(f"{i:2d}. {s['title'][:42]:<42} {fmt_time(s['updated_at'])}{cur_marker}")
    print("=" * 60)
    print("Aby załadować stary czat do Agenta 1: /open <numer>")
    print("Aby załadować stary czat do Agenta 2: /open2 <numer>")
    print("Aby usunąć czat:                     /del <numer>\n")


def print_help():
    print("""
Dostępne komendy:
  --- WSPÓŁPRACA DWÓCH AGENTÓW ---
  /chats lub /list        - pokazuje listę starych czatów z konta DeepSeek
  /open <numer>           - ładuje stary czat z historią do Agenta 1 (Lidera!)
  /open2 <numer>          - ładuje wybrany czat do Agenta 2 (gdy używa DeepSeeka)
  /team on|off            - tryb zespołowy: każde polecenie idzie do obu naraz!
  /dual <zadanie>         - oba agenty dostają to samo zadanie i współpracują aż OBA skończą
  /dual <zad1> || <zad2>  - ręczne osobne zadania dla A1 i A2
  /a1 <zadanie>           - zleca zadanie Agentowi 1 w tle
  /a2 <zadanie>           - zleca zadanie Agentowi 2 w tle
  /a1_engine <silnik>     - silnik A1: deepseek | gemini | hydrogen
  /a2_engine <silnik>     - silnik A2: deepseek | gemini | hydrogen (możesz ustawić OBA na hydrogen!)
  /ws split | shared      - shared = wspólny workspace (zalecane) | split = osobne
  /status                 - stan obu agentów, ostatni powód zakończenia i ich czaty
  /stop                   - zatrzymuje pracę agentów w tle

  --- SILNIKI I MODELE (Agent 1) ---
  /hydrogen, /aistudio    - przełącza A1 na Google AI Studio (Hydrogen w Chrome)
  /gemini                 - przełącza A1 na gemini.google.com
  /deepseek               - przełącza A1 na DeepSeek
  /models                 - lista modeli
  /model <nazwa|nr>       - zmiana modelu A1
  /think on|off           - tryb myślenia (DeepSeek R1 / Gemini)
  /show on|off            - pokazywanie toku myślenia
  /search on|off          - wyszukiwanie w internecie na żywo

  --- MENEDŻER CZATÓW ---
  /new                    - nowy czat dla Agenta 1
  /rename <tytuł>         - zmiana nazwy czatu A1
  /del [numer]            - usunięcie czatu

  --- WEJŚCIE I SYSTEM PROMPT ---
  /paste, /multi          - wklejanie wielu linijek (zakończ przez /end)
  /file <ścieżka>         - wczytanie zadania z pliku tekstowego
  /img <ścieżka>          - dołączenie obrazu/screenshotu do pytania
  /sys [tekst|clear]      - ustawienie / podgląd / wyczyszczenie System Promptu
  /timeout <sek>          - limit czasu komend RUN (domyslnie 90s, zakres 5-3600)
  /autovision <0-4>       - ile swiezych obrazow auto-zalaczac po RUN (domyslnie 1)
  /stats                  - statystyki sesji (cache, znaki, komendy)
  /cacheclear             - wyczysc cache odczytow (wymus ponowny odczyt)
  /help                   - ta pomoc
  wyjdz, exit             - wyjście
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
        self.bots = {
            "deepseek_1": DeepSeekBot(),
            "deepseek_2": DeepSeekBot(),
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
            1: {"busy": False, "step": 0, "task": "", "last_reason": "Gotowy"},
            2: {"busy": False, "step": 0, "task": "", "last_reason": "Gotowy"},
        }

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
            if not b.session_id:
                b.create_session(title=f"(Agent {agent_id} nowy czat)")
            return b
        elif eng == "gemini":
            if not HAS_GEMINI:
                raise RuntimeError(f"Problem z gemini_bot.py / gemini-webapi: {GEMINI_ERR}")
            if self.bots[key] is None:
                safe_print(f"[Agent {agent_id}] Łączenie z Gemini Web...")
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
        safe_print(f"{prefix}[Gotowy — w trybie czuwania, dopóki AGENT {partner_id} pracuje...]")
        while not self.stop_events[agent_id].is_set():
            if self.board.has_inbox(agent_id):
                self.board.set_done(agent_id, False)
                safe_print(f"{prefix}[Otrzymał nową wiadomość od AGENT {partner_id} — wznawia pracę!]")
                return True
            if not self.status[partner_id]["busy"] or self.board.done_flags[partner_id]:
                return False
            self.board.wake_events[agent_id].wait(timeout=0.5)
            self.board.wake_events[agent_id].clear()
        return False

    def _pause_before_next_message(self, agent_id: int, bot, prefix: str) -> bool:
        if self.engines[agent_id] == "hydrogen" or (HAS_AISTUDIO and isinstance(bot, AIStudioBot)):
            return True
        safe_print(f"{prefix}[Anty-bot] Odczekuję {int(MIN_MSG_INTERVAL_SEC)}s przed wysłaniem kolejnej wiadomości...")
        return _interruptible_sleep(MIN_MSG_INTERVAL_SEC, stop_event=self.stop_events[agent_id])

    def run_task_sync(
        self,
        agent_id: int,
        task_text: str,
        pending_images=None,
        parallel_mode: bool = False,
        coop_mode: bool = False,
        wait_for_initial_split: bool = False,
    ):
        if self.status[agent_id]["busy"]:
            safe_print(f"[Agent {agent_id}] Jest już zajęty! Sprawdź /status lub zatrzymaj przez /stop.")
            return

        self.stop_events[agent_id].clear()
        self.status[agent_id] = {"busy": True, "step": 0, "task": task_text[:50], "last_reason": "Pracuje..."}
        eng_label = self.engines[agent_id].upper()
        partner_id = 2 if agent_id == 1 else 1
        work_dir = self.get_work_dir(agent_id)
        prefix = f"[AGENT {agent_id} | {eng_label}] " if parallel_mode else ""
        board = self.board if coop_mode else None
        finish_reason = "Zakończono"

        try:
            bot = self.get_bot(agent_id)

            if coop_mode and wait_for_initial_split:
                safe_print(f"{prefix}Czeka na briefing i podział zadań od AGENTA {partner_id}...")
                wait_deadline = time.time() + 180.0
                while not self.board.initial_ready.is_set():
                    if self.stop_events[agent_id].is_set() or time.time() > wait_deadline:
                        break
                    self.board.initial_ready.wait(timeout=0.5)
                if self.stop_events[agent_id].is_set():
                    finish_reason = "Przerwano (/stop)"
                    return

            include_base = self.first_turn[agent_id]
            team_rules = ""
            role_hdr = ""
            if coop_mode and not self.team_introduced[agent_id]:
                team_rules = TEAM_LEAD_RULES if agent_id == 1 else TEAM_PARTNER_RULES
                has_hist = getattr(bot, "is_loaded_history", False) or (getattr(bot, "parent_id", None) is not None)
                if agent_id == 1 and has_hist:
                    role_hdr = (
                        f"Jesteś AGENT 1 (STARY CZAT '{getattr(bot, 'current_title', '')}' z pełną historią i wiedzą o błędach!). "
                        f"Wyślij AGENTOWI {partner_id} kompletny briefing przez [[MSG]]...[[END_MSG]]."
                    )
                else:
                    role_hdr = f"Twoja rola: AGENT {agent_id}. Twój partner: AGENT {partner_id}."
                self.team_introduced[agent_id] = True

            snap = board.snapshot(work_dir) if board is not None else ""
            inbox = board.pop_inbox(agent_id) if board is not None else []

            effective_prompt = build_effective_prompt(
                f"[POLECENIE UŻYTKOWNIKA]:\n{task_text}",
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
            MAX_SAFETY_STEPS = 40

            while step < MAX_SAFETY_STEPS and not self.stop_events[agent_id].is_set():
                step += 1
                self.status[agent_id]["step"] = step

                if not parallel_mode:
                    print(f"\n--- [Krok {step} | {eng_label}] ---")
                else:
                    safe_print(f"\n{prefix}Krok {step} (katalog: {os.path.basename(work_dir)})...")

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
                        safe_print(f"\n{prefix}[Błąd połączenia (próba {net_try + 1}/2)]: {e}")
                        if net_try == 0 and not self.stop_events[agent_id].is_set():
                            _interruptible_sleep(4.0, stop_event=self.stop_events[agent_id])

                if ask_err is not None:
                    imgs.clear()
                    finish_reason = f"Błąd: {ask_err}"
                    if coop_mode and agent_id == 1:
                        self.board.initial_ready.set()
                    break

                imgs.clear()
                if self.stop_events[agent_id].is_set():
                    finish_reason = "Przerwano (/stop)"
                    break

                if parallel_mode and isinstance(bot, DeepSeekBot) and response.strip():
                    safe_print(f"\n{'=' * 60}\n{prefix}ODPOWIEDŹ (Krok {step}):\n{'=' * 60}\n{response}\n")

                if not response.strip():
                    safe_print(f"{prefix}[Brak odpowiedzi serwera - przerywam pętlę]")
                    finish_reason = "Pusta odpowiedź serwera"
                    if coop_mode and agent_id == 1:
                        self.board.initial_ready.set()
                    break

                files, logs, team_acts, wants_wait, new_imgs = execute_actions(
                    response,
                    work_dir,
                    prefix=prefix,
                    agent_id=agent_id,
                    board=board,
                    wake_partner_on_msg=(coop_mode and agent_id == 1),
                )

                if coop_mode and agent_id == 1:
                    self.board.initial_ready.set()

                if has_standalone_done(response):
                    if board is not None and board.must_report_before_done(agent_id) and done_rejects < 2:
                        done_rejects += 1
                        safe_print(f"{prefix}[Odrzucono [[DONE]] — brak raportu [[MSG]] dla partnera AGENT {partner_id}!]")
                        reject_msg = (
                            f"[SYSTEM — ODRZUCONO [[DONE]]]: Wykonałeś pracę lub testy, ale NIE wysłałeś partnerowi AGENT {partner_id} "
                            "żadnego raportu z wynikami ani konkretnych poprawek przez [[MSG]]...[[END_MSG]]! "
                            f"Pamiętaj: AGENT {partner_id} NIE WIDZI Twojego zwykłego tekstu w czacie. "
                            "Wyślij teraz konkretne wnioski i kod poprawki w [[MSG]]...[[END_MSG]], a dopiero potem w osobnej linii napisz [[DONE]]."
                        )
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
                            finish_reason = "Przerwano (/stop)"
                            break
                        continue

                    if board is not None:
                        board.set_done(agent_id, True)
                        board.add_event(agent_id, "Zgłosił [[DONE]]")
                        safe_print(f"\n{prefix}[Zgłosił ukończenie swojej części: [[DONE]]]")
                        if self._standby_for_partner(agent_id, partner_id, prefix):
                            done_rejects = 0
                            new_snap = board.snapshot(work_dir)
                            new_inbox = board.pop_inbox(agent_id)
                            effective_prompt = build_effective_prompt(
                                "Partner wysłał Ci wiadomość zanim zakończył pracę. Odczytaj ją i pomóż/popraw kod, a potem wyślij odpowiedź przez [[MSG]] i napisz [[DONE]].",
                                include_base_sys=False,
                                board_snapshot=new_snap,
                                inbox_msgs=new_inbox,
                            )
                            if not self._pause_before_next_message(agent_id, bot, prefix):
                                finish_reason = "Przerwano (/stop)"
                                break
                            continue
                    else:
                        safe_print(f"\n{prefix}[Zadanie ukończone: [[DONE]]]")
                    finish_reason = "Ukończono ([[DONE]])"
                    break

                if not files and not logs and not team_acts and not wants_wait and not new_imgs:
                    if not coop_mode:
                        finish_reason = "Odpowiedź bez narzędzi (1 krok)"
                        break
                    empty_nudges += 1
                    if empty_nudges > 2:
                        finish_reason = "Zakończono (3x brak akcji)"
                        if board is not None:
                            board.set_done(agent_id, True)
                            if self._standby_for_partner(agent_id, partner_id, prefix):
                                empty_nudges = 0
                                new_snap = board.snapshot(work_dir)
                                new_inbox = board.pop_inbox(agent_id)
                                effective_prompt = build_effective_prompt(
                                    "Partner wysłał Ci wiadomość. Kontynuuj pracę.",
                                    include_base_sys=False,
                                    board_snapshot=new_snap,
                                    inbox_msgs=new_inbox,
                                )
                                if not self._pause_before_next_message(agent_id, bot, prefix):
                                    finish_reason = "Przerwano (/stop)"
                                    break
                                continue
                        break

                    nudge_msg = (
                        "Nie użyłeś żadnego znacznika narzędzi ([[FILE:...]], [[READ:...]], [[RUN]], [[SCREENSHOT:...]], [[MSG]]...[[END_MSG]]) "
                        "ani nie napisałeś [[DONE]]. Pamiętaj, że partner widzi tylko bloki [[MSG]] i pliki. Użyj narzędzi albo wyślij raport i napisz [[DONE]]."
                    )
                    new_snap = board.snapshot(work_dir) if board is not None else ""
                    new_inbox = board.pop_inbox(agent_id) if board is not None else []
                    effective_prompt = build_effective_prompt(
                        nudge_msg,
                        include_base_sys=False,
                        board_snapshot=new_snap,
                        inbox_msgs=new_inbox,
                    )
                    if not self._pause_before_next_message(agent_id, bot, prefix):
                        finish_reason = "Przerwano (/stop)"
                        break
                    continue

                empty_nudges = 0

                if wants_wait and coop_mode:
                    if self.status[partner_id]["busy"] and not self.board.done_flags[partner_id]:
                        safe_print(f"{prefix}[Czeka na partnera AGENT {partner_id}...]")
                        self.board.wake_events[agent_id].wait(timeout=10.0)
                        self.board.wake_events[agent_id].clear()
                    else:
                        logs += f"\n[INFO]: AGENT {partner_id} już zakończył swoją część."

                feedback = []
                if logs:
                    feedback.append(f"Wynik:\n{logs}")
                if files:
                    feedback.append(f"Zapisano: {', '.join(files)}.")
                if new_imgs:
                    img_names = [os.path.relpath(p, work_dir) for p in new_imgs]
                    feedback.append(f"Załączone obrazy: {img_names}.")
                if team_acts and not files and not logs and not new_imgs:
                    feedback.append("Tablica/wiadomość zaktualizowana.")
                if not feedback and wants_wait:
                    feedback.append("Wznowiono po oczekiwaniu.")

                if coop_mode:
                    feedback.append(f"Kontynuuj (raport przez [[MSG]]...[[END_MSG]]) lub zakończ ([[DONE]]).")
                else:
                    feedback.append(f"Kontynuuj lub zakończ ([[DONE]]).")

                next_msg = "\n\n".join(feedback)
                imgs = new_imgs

                new_snap = board.snapshot(work_dir) if board is not None else ""
                new_inbox = board.pop_inbox(agent_id) if board is not None else []
                effective_prompt = build_effective_prompt(
                    next_msg,
                    include_base_sys=False,
                    board_snapshot=new_snap,
                    inbox_msgs=new_inbox,
                )

                if not self._pause_before_next_message(agent_id, bot, prefix):
                    finish_reason = "Przerwano (/stop)"
                    break

            if step >= MAX_SAFETY_STEPS:
                finish_reason = f"Osiągnięto limit {MAX_SAFETY_STEPS} kroków"
            elif self.stop_events[agent_id].is_set():
                finish_reason = "Przerwano (/stop)"

        except Exception as e:
            finish_reason = f"Błąd krytyczny: {e}"
            safe_print(f"{prefix}[Błąd krytyczny Agenta {agent_id}]: {e}")
            if coop_mode and agent_id == 1:
                self.board.initial_ready.set()
        finally:
            self.status[agent_id]["busy"] = False
            self.status[agent_id]["last_reason"] = finish_reason
            if coop_mode:
                self.board.set_done(agent_id, True)
                if agent_id == 1:
                    self.board.initial_ready.set()
            if parallel_mode:
                safe_print(f"{prefix}[Zakończył pracę: {finish_reason}]")

    def start_background(
        self,
        agent_id: int,
        task_text: str,
        pending_images=None,
        stagger_sec: float = 0.0,
        coop_mode: bool = False,
        wait_for_initial_split: bool = False,
    ):
        if self.status[agent_id]["busy"]:
            safe_print(f"[Agent {agent_id}] Już pracuje! Poczekaj lub użyj /stop.")
            return None

        def _target():
            if stagger_sec > 0:
                time.sleep(stagger_sec)
            self.run_task_sync(
                agent_id,
                task_text,
                pending_images=pending_images,
                parallel_mode=True,
                coop_mode=coop_mode,
                wait_for_initial_split=wait_for_initial_split,
            )

        t = threading.Thread(target=_target, daemon=True, name=f"AgentThread-{agent_id}")
        self.threads[agent_id] = t
        t.start()
        return t

    def wait_threads_interruptible(self, th1, th2):
        while (th1 and th1.is_alive()) or (th2 and th2.is_alive()):
            time.sleep(0.25)

    def run_collaborative(self, task_text: str, pending_images=None):
        self.board.reset()
        self.team_introduced[1] = False
        self.team_introduced[2] = False
        if self.engines[1] == "hydrogen" and self.engines[2] == "hydrogen":
            print("[Info] Oba agenty działają na Hydrogen w dwóch osobnych oknach Chrome — upewnij się, że w obu po prawej wybrano Hydrogen!")
        if self.split_ws:
            print("[Uwaga] Masz /ws split — we wspólnym projekcie lepiej użyć /ws shared, żeby widziały swoje pliki.")

        b1 = self.get_bot(1)
        b2 = self.get_bot(2)
        t1_name = getattr(b1, "current_title", self.engines[1])
        t2_name = getattr(b2, "current_title", self.engines[2])
        print("\n[ZESPÓŁ START]")
        print(f"  AGENT 1 (Lider)  [{self.engines[1].upper()}]: czat '{t1_name}'")
        print(f"  AGENT 2 (Partner)[{self.engines[2].upper()}]: czat '{t2_name}'")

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
        try:
            self.wait_threads_interruptible(th1, th2)
            print("\n[ZESPÓŁ KONIEC] Oba agenty zakończyły współpracę.\n")
        except KeyboardInterrupt:
            self.stop_events[1].set()
            self.stop_events[2].set()
            self.board.initial_ready.set()
            self.board.wake_events[1].set()
            self.board.wake_events[2].set()
            print("\n[Przerwano oba agenty (Ctrl+C)]")

    def close_all(self):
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
            print(f"[Błąd]: Nie znaleziono pliku: '{fpath}'")
            return ""
        with open(fpath, "r", encoding="utf-8", errors="replace") as f:
            txt = f.read().strip()
        print(f"[Wczytano {len(txt)} znaków z pliku {fpath}]")
        return txt
    return s


def main():
    print("=" * 74)
    print("  Agent Kodujący ZESPOŁOWY + Auto-Vision (Tagi [[...]] dla AI Studio)")
    print("=" * 74)
    print(f"Domyślny katalog roboczy: {SHARED_DIR}")

    cur_sys = get_custom_system_prompt()
    if cur_sys:
        print("[System Prompt]: Aktywny (z pliku system.txt)")

    mgr = AgentManager()
    print("Łączenie z kontem DeepSeek (Agent 1)...")
    try:
        bot1 = mgr.get_bot(1)
        print(f"Połączono! Agent 1 (DeepSeek) gotowy. ID: {bot1.session_id}")
    except Exception as e:
        print(f"[Uwaga] Błąd logowania DeepSeek: {e}")
        print("Możesz przełączyć na /hydrogen lub /gemini.")

    print("Wskazówka: Dla 2x Hydrogen wpisz: /a1_engine hydrogen, potem /a2_engine hydrogen, potem /team on!\n")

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
                print("\n=== PODSUMOWANIE SESJI ===")
                print(f"  Odczyty: {_r}, cache hits: {_h} ({_p:.1f}% oszczednosci)")
                print(f"  Komendy RUN: {_s['cmds']}, patche: {_s['patches']}, pliki: {_s['files_written']}")
                print(f"  Znaki wyslane: {_s['chars_sent']}")
                print("===========================\n")
                break

            if low in ("/help", "/?"):
                print_help()
                continue

            if low.startswith("/team"):
                _, _, t_arg = raw_input.partition(" ")
                mgr.team_mode = parse_toggle(t_arg, mgr.team_mode)
                print(f"[Tryb zespołowy 2 agentów]: {'WŁĄCZONY (A1 wprowadza A2 i współpracują)' if mgr.team_mode else 'WYŁĄCZONY (działa sam A1)'}")
                continue

            if low.startswith("/dual"):
                _, _, d_arg = raw_input.partition(" ")
                d_arg = d_arg.strip()
                if not d_arg:
                    print("Użycie: /dual <wspólne zadanie>  LUB  /dual <zadanie 1> || <zadanie 2>")
                    continue

                if "||" in d_arg:
                    t1, _, t2 = d_arg.partition("||")
                    t1 = resolve_task_input(t1)
                    t2 = resolve_task_input(t2)
                    if not t1 or not t2:
                        continue
                    print(f"\n[DUAL NIEZALEŻNY] Agent 1 ({mgr.engines[1]}) || Agent 2 ({mgr.engines[2]})")
                    th1 = mgr.start_background(1, t1, pending_images=pending_images, stagger_sec=0.0, coop_mode=False)
                    th2 = mgr.start_background(2, t2, stagger_sec=1.5, coop_mode=False)
                    pending_images.clear()
                    try:
                        mgr.wait_threads_interruptible(th1, th2)
                        print("\n[DUAL KONIEC]\n")
                    except KeyboardInterrupt:
                        mgr.stop_events[1].set()
                        mgr.stop_events[2].set()
                        print("\n[Przerwano oba agenty (Ctrl+C)]")
                else:
                    task_txt = resolve_task_input(d_arg)
                    if task_txt:
                        mgr.run_collaborative(task_txt, pending_images=pending_images)
                        pending_images.clear()
                continue

            elif low.startswith("/a1 "):
                _, _, task_part = raw_input.partition(" ")
                task_txt = resolve_task_input(task_part)
                if task_txt:
                    mgr.start_background(1, task_txt, pending_images=pending_images)
                    pending_images.clear()
                    print(f"[Agent 1 ({mgr.engines[1]}) uruchomiony w tle!]")
                continue

            elif low.startswith("/a2 "):
                _, _, task_part = raw_input.partition(" ")
                task_txt = resolve_task_input(task_part)
                if task_txt:
                    mgr.start_background(2, task_txt, pending_images=pending_images)
                    pending_images.clear()
                    print(f"[Agent 2 ({mgr.engines[2]}) uruchomiony w tle!]")
                continue

            elif low.startswith("/a1_engine"):
                _, _, e_arg = raw_input.partition(" ")
                try:
                    mgr.set_engine(1, e_arg)
                    cached_models = []
                    print(f"[Agent 1] Ustawiono silnik: {mgr.engines[1].upper()}")
                except Exception as e:
                    print(f"[Błąd Agent 1]: {e}")
                continue

            elif low.startswith("/a2_engine"):
                _, _, e_arg = raw_input.partition(" ")
                try:
                    mgr.set_engine(2, e_arg)
                    print(f"[Agent 2] Ustawiono silnik: {mgr.engines[2].upper()}")
                except Exception as e:
                    print(f"[Błąd Agent 2]: {e}")
                continue

            elif low.startswith("/ws"):
                _, _, w_arg = raw_input.partition(" ")
                w_arg = w_arg.strip().lower()
                if w_arg == "split":
                    mgr.split_ws = True
                    os.makedirs(SPLIT_DIR_1, exist_ok=True)
                    os.makedirs(SPLIT_DIR_2, exist_ok=True)
                    print(f"[Workspace] Tryb SPLIT: A1 -> {SPLIT_DIR_1} | A2 -> {SPLIT_DIR_2}")
                elif w_arg == "shared":
                    mgr.split_ws = False
                    print(f"[Workspace] Tryb SHARED: oba agenty piszą w {SHARED_DIR}")
                else:
                    print(f"[Workspace] Obecny tryb: {'SPLIT (osobne)' if mgr.split_ws else 'SHARED (wspólny)'}")
                continue

            elif low == "/status":
                for aid in (1, 2):
                    st = mgr.status[aid]
                    b = mgr.peek_bot(aid)
                    ctitle = getattr(b, "current_title", "(nieuruchomiony)") if b else "(nieuruchomiony)"
                    hist_tag = " [stary czat z historią]" if getattr(b, "is_loaded_history", False) else ""
                    stan = (
                        f"PRACUJE (krok {st['step']}, zadanie: '{st['task']}...')"
                        if st["busy"]
                        else f"WOLNY ({st['last_reason']})"
                    )
                    print(f"  Agent {aid} [{mgr.engines[aid].upper()} | '{ctitle}'{hist_tag} | {os.path.basename(mgr.get_work_dir(aid))}]: {stan}")
                continue

            elif low == "/stop":
                mgr.stop_events[1].set()
                mgr.stop_events[2].set()
                mgr.board.initial_ready.set()
                mgr.board.wake_events[1].set()
                mgr.board.wake_events[2].set()
                print("[Wysłano sygnał STOP do obu agentów w tle]")
                continue

            elif low in ("/hydrogen", "/aistudio"):
                try:
                    mgr.set_engine(1, "hydrogen")
                    cached_models = []
                    print("[Agent 1] Przełączono na: AI STUDIO (Hydrogen)")
                except Exception as e:
                    print(f"[Błąd AI Studio]: {e}")
                continue

            elif low == "/gemini":
                try:
                    mgr.set_engine(1, "gemini")
                    cached_models = []
                    print(f"[Agent 1] Przełączono na: GEMINI | Model: {mgr.get_bot(1).model}")
                except Exception as e:
                    print(f"[Błąd Gemini]: {e}")
                continue

            elif low == "/deepseek":
                try:
                    mgr.set_engine(1, "deepseek")
                    cached_models = []
                    print("[Agent 1] Przełączono na: DEEPSEEK")
                except Exception as e:
                    print(f"[Błąd DeepSeek]: {e}")
                continue

            elif low.startswith("/token") or low.startswith("/refresh"):
                print("[Token] Odswiezam token DeepSeek przez przegladarke...")
                try:
                    new_tok = _refresh_tok(interactive=True, login_timeout=300, headless=False)
                except Exception as _e:
                    print(f"[Token] Blad: {_e}")
                    new_tok = ""
                if new_tok:
                    _update_token(new_tok)
                    print(f"[Token] Zapisany (dlugosc: {len(new_tok)}).")
                else:
                    print("[Token] Nie udalo sie odswiezyc.")
                continue

            elif low.startswith("/timeout"):
                _, _, t_arg = raw_input.partition(" ")
                t_arg = t_arg.strip()
                if not t_arg:
                    print(f"[Timeout komend RUN]: {RUN_TIMEOUT_SEC}s (uzyj: /timeout <sekundy>)")
                    continue
                try:
                    new_t = int(t_arg)
                    if new_t < 5 or new_t > 3600:
                        print("[Blad] Dozwolony zakres: 5-3600 sekund.")
                        continue
                    RUN_TIMEOUT_SEC = new_t
                    print(f"[Timeout komend RUN] ustawiono na {RUN_TIMEOUT_SEC}s")
                except ValueError:
                    print("[Blad] Podaj liczbe sekund.")
                continue

            elif low.startswith("/autovision"):
                _, _, t_arg = raw_input.partition(" ")
                t_arg = t_arg.strip()
                if not t_arg:
                    print(f"[Auto-Vision]: {AUTO_VISION_MAX} obraz(y) na komende RUN (uzyj: /autovision 0-4)")
                    continue
                try:
                    n = int(t_arg)
                    if n < 0 or n > 4:
                        print("[Blad] Dozwolony zakres: 0-4.")
                        continue
                    AUTO_VISION_MAX = n
                    print(f"[Auto-Vision] ustawiono na {AUTO_VISION_MAX} obraz(y) na komende RUN")
                except ValueError:
                    print("[Blad] Podaj liczbe 0-4.")
                continue

            elif low == "/stats":
                hits = STATS["read_cache_hits"]
                reads = STATS["reads"]
                pct = (100.0 * hits / reads) if reads else 0.0
                print("\n=== STATYSTYKI SESJI ===")
                print(f"  Odczyty plikow:     {reads}")
                print(f"  Cache hits (oszcz.):{hits} ({pct:.1f}%)")
                print(f"  Znaki wyslane:      {STATS['chars_sent']}")
                print(f"  Komendy RUN:        {STATS['cmds']}")
                print(f"  Patche:             {STATS['patches']}")
                print(f"  Pliki zapisane:     {STATS['files_written']}")
                print("=========================\n")
                continue

            elif low in ("/cacheclear", "/clearcache", "/cache", "/flushcache"):
                with READ_CACHE_LOCK:
                    READ_CACHE.clear()
                print("[Cache odczytow] wyczyszczony.")
                continue

            elif low == "/models":
                b = mgr.get_bot(1)
                cached_models = b.list_models()
                print(f"\nDostępne modele (Agent 1: {mgr.engines[1]}):")
                for idx, m in enumerate(cached_models, 1):
                    print(f"  {idx}. {m}")
                print("Użyj: /model <numer_lub_nazwa>\n")
                continue

            elif low.startswith("/model"):
                if mgr.engines[1] == "hydrogen":
                    print("[Info] W AI Studio model zmieniasz w oknie Chrome po prawej stronie.")
                    continue
                b = mgr.get_bot(1)
                _, _, m_arg = raw_input.partition(" ")
                m_arg = m_arg.strip()
                if not m_arg:
                    print(f"Obecny model: {getattr(b, 'model', mgr.engines[1])}")
                    continue
                if m_arg.isdigit():
                    if not cached_models:
                        cached_models = b.list_models()
                    idx = int(m_arg) - 1
                    if 0 <= idx < len(cached_models):
                        m_arg = cached_models[idx]
                    else:
                        print("Nieprawidłowy numer modelu.")
                        continue

                if mgr.engines[1] == "gemini":
                    try:
                        b.set_model(m_arg)
                        mgr.first_turn[1] = True
                        print(f"[Gemini] Zmieniono model na: {b.model}")
                    except Exception as e:
                        print(f"[Błąd zmiany modelu]: {e}")
                else:
                    if "r1" in m_arg.lower() or "reasoner" in m_arg.lower():
                        b.thinking_enabled = True
                        print("[DeepSeek] Tryb: deepseek-reasoner (Thinking ON)")
                    else:
                        b.thinking_enabled = False
                        print("[DeepSeek] Tryb: deepseek-chat (Thinking OFF)")
                continue

            elif low.startswith("/think"):
                b = mgr.get_bot(1)
                _, _, t_arg = raw_input.partition(" ")
                if mgr.engines[1] == "deepseek":
                    b.thinking_enabled = parse_toggle(t_arg, b.thinking_enabled)
                    print(f"[DeepSeek] Myślenie: {'ON' if b.thinking_enabled else 'OFF'}")
                elif mgr.engines[1] == "gemini":
                    cur_think = ("pro" in b.model.lower() or "thinking" in b.model.lower())
                    want_think = parse_toggle(t_arg, cur_think)
                    new_m = "BASIC_PRO" if want_think else "BASIC_FLASH"
                    b.set_model(new_m)
                    mgr.first_turn[1] = True
                    print(f"[Gemini] Myślenie: {'ON' if want_think else 'OFF'} ({new_m})")
                else:
                    print("[Info] W AI Studio budżet myślenia ustawiasz w Chrome.")
                continue

            elif low.startswith("/show"):
                b = mgr.get_bot(1)
                _, _, s_arg = raw_input.partition(" ")
                b.show_thoughts = parse_toggle(s_arg, b.show_thoughts)
                print(f"[Pokazywanie myśli]: {'TAK' if b.show_thoughts else 'NIE'}")
                continue

            elif low.startswith("/search"):
                b = mgr.get_bot(1)
                _, _, s_arg = raw_input.partition(" ")
                if mgr.engines[1] == "deepseek":
                    b.search_enabled = parse_toggle(s_arg, b.search_enabled)
                    print(f"[DeepSeek] Szukanie w sieci: {'ON' if b.search_enabled else 'OFF'}")
                elif mgr.engines[1] == "gemini":
                    b.search_hint = parse_toggle(s_arg, b.search_hint)
                    print(f"[Gemini] @Google Search: {'ON' if b.search_hint else 'OFF'}")
                else:
                    print("[Info] W AI Studio Google Search włączasz po prawej w Chrome.")
                continue

            elif low.startswith("/img"):
                _, _, img_arg = raw_input.partition(" ")
                img_arg = img_arg.strip().strip("'\"")
                if not img_arg:
                    print("Podaj ścieżkę obrazu, np.: /img workspace\\ekran.png")
                    continue
                if not os.path.exists(img_arg):
                    ws_try = os.path.join(SHARED_DIR, img_arg)
                    if os.path.exists(ws_try):
                        img_arg = ws_try
                    else:
                        print(f"[Błąd] Nie znaleziono obrazu: '{img_arg}'")
                        continue
                pending_images.append(os.path.abspath(img_arg))
                print(f"[Dołączono obraz]: {img_arg}")
                continue

            elif low in ("/chats", "/list", "/menu"):
                show_chats_menu(mgr.get_bot(1))
                continue

            elif low.startswith("/open2"):
                if mgr.engines[2] != "deepseek":
                    print("[Info] /open2 działa gdy Agent 2 ma silnik DeepSeek.")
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
                        print(f"\n[Agent 2 załadował czat #{arg}]: '{target['title']}' ({n_msgs} wiadomości)")
                        if prev:
                            print(f"   Ostatnia wiadomość: {prev}...")
                else:
                    print("Nieprawidłowy numer czatu.")
                continue

            elif low.startswith("/open"):
                if mgr.engines[1] != "deepseek":
                    print("[Info] /open działa gdy Agent 1 ma silnik DeepSeek.")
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
                        print(f"\n[Agent 1 załadował stary czat #{arg}]: '{target['title']}' ({n_msgs} wiadomości)")
                        if prev:
                            print(f"   Ostatnia wiadomość: {prev}...")
                else:
                    print("Nieprawidłowy numer czatu.")
                continue

            elif low == "/new":
                b = mgr.get_bot(1)
                b.create_session()
                mgr.first_turn[1] = True
                mgr.team_introduced[1] = False
                pending_images.clear()
                print("\n[Utworzono nowy czat dla Agenta 1]")
                continue

            elif low.startswith("/rename"):
                if mgr.engines[1] != "deepseek":
                    print("[Info] /rename działa tylko w DeepSeek.")
                    continue
                b = mgr.get_bot(1)
                _, _, title_arg = raw_input.partition(" ")
                title_arg = title_arg.strip()
                if title_arg:
                    b.rename_session(b.session_id, title_arg)
                    print(f"[Zmieniono tytuł na]: {title_arg}")
                continue

            elif low.startswith("/del"):
                if mgr.engines[1] != "deepseek":
                    print("[Info] /del działa tylko w DeepSeek.")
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
                if input(f"Usunąć czat '{target_name}'? (t/n) > ").strip().lower() in ("t", "tak", "y"):
                    b.delete_session(target_sid)
                    print("[Usunięto czat]")
                continue

            elif low in ("/paste", "/multi"):
                task_text = read_multiline_input()
                if not task_text:
                    print("[Anulowano - pusty tekst]")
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
                    print(f"\n[Aktualny System Prompt]:\n{act if act else '(brak)'}\n")
                elif sys_arg.lower() == "clear":
                    set_custom_system_prompt("")
                    print("[Wyczyszczono System Prompt]")
                else:
                    set_custom_system_prompt(sys_arg)
                    print(f"[Zapisano System Prompt]:\n{sys_arg}")
                continue

            else:
                task_text = raw_input

            if mgr.team_mode:
                mgr.run_collaborative(task_text, pending_images=pending_images)
                pending_images.clear()
            else:
                mgr.run_task_sync(1, task_text, pending_images=pending_images, parallel_mode=False)
                pending_images.clear()
    finally:
        mgr.close_all()


if __name__ == "__main__":
    main()