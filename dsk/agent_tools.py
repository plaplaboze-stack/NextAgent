# -*- coding: utf-8 -*-
"""Narzedzia agenta inspirowane Antigravity CLI / Claude Code.

- grep_files: szybkie szukanie wzorca w plikach (regex, filtry rozszerzen)
- git_*: status/diff/commit/log
- checkpoint_*: tworzenie i przywracanie checkpointow (undo)
- todo_*: lista zadan (plan)
- web_fetch: pobieranie URL i ekstrakcja tekstu
"""
import fnmatch
import json
import os
import re
import shutil
import subprocess
import time
import urllib.request
import urllib.error

# ---------------------------------------------------------------------------
# GREP
# ---------------------------------------------------------------------------
_SKIP_DIRS = {"__pycache__", ".git", "node_modules", "venv", "venv312", ".venv",
              "dist", "build", ".pytest_cache", ".mypy_cache", "aistudio_profile"}

def grep_files(pattern: str, work_dir: str, max_results: int = 60,
               extensions: str = "", ignore_case: bool = False,
               literal: bool = False) -> str:
    """Szuka pattern w plikach tekstowych pod work_dir.

    extensions: np. ".py,.txt" (opcjonalnie)
    """
    if not pattern:
        return "Blad: pusty wzorzec."
    flags = re.IGNORECASE if ignore_case else 0
    try:
        rx = re.compile(re.escape(pattern) if literal else pattern, flags)
    except re.error as e:
        return f"Blad regex: {e}"

    exts = []
    if extensions:
        exts = [e.strip().lower() for e in extensions.split(",") if e.strip()]
        exts = [e if e.startswith(".") else "." + e for e in exts]

    hits = []
    files_scanned = 0
    try:
        for root, dirs, files in os.walk(work_dir):
            dirs[:] = [d for d in dirs if d not in _SKIP_DIRS and not d.startswith(".bak")]
            for fn in files:
                if exts and not any(fn.lower().endswith(e) for e in exts):
                    continue
                if fn.lower().endswith((".png", ".jpg", ".jpeg", ".webp", ".gif", ".exe",
                                        ".dll", ".pyc", ".zip", ".pdf", ".blend")):
                    continue
                fpath = os.path.join(root, fn)
                try:
                    if os.path.getsize(fpath) > 2_000_000:
                        continue
                    with open(fpath, "r", encoding="utf-8", errors="ignore") as f:
                        files_scanned += 1
                        for ln, line in enumerate(f, 1):
                            if rx.search(line):
                                rel = os.path.relpath(fpath, work_dir)
                                hits.append(f"{rel}:{ln}: {line.rstrip()[:200]}")
                                if len(hits) >= max_results:
                                    return (
                                        f"--- GREP '{pattern}' ({len(hits)}+ wynikow, przerwano) ---\n"
                                        + "\n".join(hits)
                                    )
                except Exception:
                    continue
    except Exception as e:
        return f"Blad grep: {e}"
    if not hits:
        return f"--- GREP '{pattern}' -> 0 wynikow (przeskanowano {files_scanned} plikow) ---"
    return f"--- GREP '{pattern}' ({len(hits)} wynikow) ---\n" + "\n".join(hits)


# ---------------------------------------------------------------------------
# GIT
# ---------------------------------------------------------------------------
def _git(args, cwd, timeout=20):
    try:
        r = subprocess.run(["git"] + args, cwd=cwd, capture_output=True, text=True,
                           timeout=timeout, encoding="utf-8", errors="replace")
        return r.returncode, (r.stdout or "").strip(), (r.stderr or "").strip()
    except FileNotFoundError:
        return -1, "", "git nie jest zainstalowany"
    except subprocess.TimeoutExpired:
        return -1, "", "git timeout"
    except Exception as e:
        return -1, "", str(e)

def git_status(work_dir: str) -> str:
    rc, out, err = _git(["status", "--short", "--branch"], work_dir)
    if rc != 0:
        return f"Git status blad: {err or out}"
    return "--- GIT STATUS ---\n" + (out or "(clean)")

def git_diff(work_dir: str, staged: bool = False, max_chars: int = 3000) -> str:
    args = ["diff"] + (["--cached"] if staged else [])
    rc, out, err = _git(args, work_dir)
    if rc != 0:
        return f"Git diff blad: {err or out}"
    if not out:
        return "--- GIT DIFF ---\n(brak zmian)"
    if len(out) > max_chars:
        out = out[:max_chars] + "\n[... ucieto ...]"
    return "--- GIT DIFF ---\n" + out

def git_log(work_dir: str, n: int = 10) -> str:
    rc, out, err = _git(["log", f"-{max(1, min(n, 50))}", "--oneline"], work_dir)
    if rc != 0:
        return f"Git log blad: {err or out}"
    return "--- GIT LOG ---\n" + (out or "(brak historii)")

def git_commit(work_dir: str, message: str, add_all: bool = True) -> str:
    if not message or not message.strip():
        return "Blad: podaj opis commita."
    if add_all:
        rc, _, err = _git(["add", "-A"], work_dir)
        if rc != 0:
            return f"Git add blad: {err}"
    rc, out, err = _git(["commit", "-m", message.strip()], work_dir, timeout=30)
    if rc != 0:
        return f"Git commit blad: {err or out}"
    return f"--- GIT COMMIT OK ---\n{out[:500]}"


# ---------------------------------------------------------------------------
# CHECKPOINT (undo)
# ---------------------------------------------------------------------------
CHECKPOINT_DIR_NAME = ".agent_checkpoints"
CHECKPOINT_INDEX = "index.json"

def _cp_root(work_dir: str) -> str:
    return os.path.join(work_dir, CHECKPOINT_DIR_NAME)

def _cp_index_path(work_dir: str) -> str:
    return os.path.join(_cp_root(work_dir), CHECKPOINT_INDEX)

def _load_cp_index(work_dir: str) -> list:
    p = _cp_index_path(work_dir)
    try:
        with open(p, "r", encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return []

def _save_cp_index(work_dir: str, idx: list):
    root = _cp_root(work_dir)
    os.makedirs(root, exist_ok=True)
    with open(_cp_index_path(work_dir), "w", encoding="utf-8") as f:
        json.dump(idx, f, indent=2, ensure_ascii=False)

def checkpoint_create(work_dir: str, label: str = "") -> str:
    """Tworzy snapshot wszystkich plikow tekstowych (poza ciezkimi katalogami)."""
    root = _cp_root(work_dir)
    os.makedirs(root, exist_ok=True)
    cp_id = f"cp_{int(time.time() * 1000)}"
    cp_dir = os.path.join(root, cp_id)
    os.makedirs(cp_dir, exist_ok=True)
    copied = 0
    for r, dirs, files in os.walk(work_dir):
        dirs[:] = [d for d in dirs if d not in _SKIP_DIRS and d != CHECKPOINT_DIR_NAME]
        for fn in files:
            if fn.lower().endswith((".png", ".jpg", ".jpeg", ".webp", ".gif", ".exe",
                                    ".dll", ".pyc", ".zip", ".pdf", ".blend", ".blend1")):
                continue
            src = os.path.join(r, fn)
            try:
                if os.path.getsize(src) > 5_000_000:
                    continue
                rel = os.path.relpath(src, work_dir)
                dst = os.path.join(cp_dir, rel)
                os.makedirs(os.path.dirname(dst), exist_ok=True)
                shutil.copy2(src, dst)
                copied += 1
            except Exception:
                continue
    idx = _load_cp_index(work_dir)
    idx.append({"id": cp_id, "ts": time.time(), "label": label, "files": copied})
    if len(idx) > 20:
        old = idx[:-20]
        for o in old:
            shutil.rmtree(os.path.join(root, o["id"]), ignore_errors=True)
        idx = idx[-20:]
    _save_cp_index(work_dir, idx)
    return f"Checkpoint '{cp_id}' utworzony ({copied} plikow). Label: {label or '(brak)'}"

def checkpoint_list(work_dir: str) -> str:
    idx = _load_cp_index(work_dir)
    if not idx:
        return "Brak checkpointow."
    lines = []
    for c in reversed(idx):
        ts = time.strftime("%Y-%m-%d %H:%M:%S", time.localtime(c.get("ts", 0)))
        lines.append(f"  {c['id']}  {ts}  ({c.get('files', 0)} plikow)  {c.get('label', '')}")
    return "--- CHECKPOINTY ---\n" + "\n".join(lines)

def checkpoint_restore(work_dir: str, cp_id: str = "") -> str:
    root = _cp_root(work_dir)
    idx = _load_cp_index(work_dir)
    if not idx:
        return "Brak checkpointow do przywrocenia."
    target = None
    if cp_id:
        for c in idx:
            if c["id"] == cp_id:
                target = c
                break
        if not target:
            return f"Nie znaleziono checkpointu '{cp_id}'."
    else:
        target = idx[-1]
    cp_dir = os.path.join(root, target["id"])
    if not os.path.isdir(cp_dir):
        return f"Katalog checkpointu zaginiony: {cp_id}"
    restored = 0
    # usun pliki zmienione po checkpoint
    for r, dirs, files in os.walk(work_dir):
        dirs[:] = [d for d in dirs if d not in _SKIP_DIRS and d != CHECKPOINT_DIR_NAME]
        for fn in files:
            full = os.path.join(r, fn)
            rel = os.path.relpath(full, work_dir)
            cp_file = os.path.join(cp_dir, rel)
            if not os.path.exists(cp_file):
                try:
                    os.remove(full)
                except Exception:
                    pass
    # przywroc z checkpointu
    for r, dirs, files in os.walk(cp_dir):
        for fn in files:
            src = os.path.join(r, fn)
            rel = os.path.relpath(src, cp_dir)
            dst = os.path.join(work_dir, rel)
            os.makedirs(os.path.dirname(dst), exist_ok=True)
            try:
                shutil.copy2(src, dst)
                restored += 1
            except Exception:
                continue
    return f"Przywrocono checkpoint '{target['id']}' ({restored} plikow)."


# ---------------------------------------------------------------------------
# TODO (plan)
# ---------------------------------------------------------------------------
TODO_FILE = ".agent_todo.json"

def _todo_path(work_dir: str) -> str:
    return os.path.join(work_dir, TODO_FILE)

def todo_set(work_dir: str, items: list) -> str:
    """items: lista stringow (lub dictow z 'text','done')."""
    norm = []
    for it in items:
        if isinstance(it, dict):
            norm.append({"text": str(it.get("text", "")), "done": bool(it.get("done", False))})
        else:
            norm.append({"text": str(it), "done": False})
    with open(_todo_path(work_dir), "w", encoding="utf-8") as f:
        json.dump(norm, f, indent=2, ensure_ascii=False)
    return f"TODO zapisane ({len(norm)} pozycji)."

def todo_get(work_dir: str) -> str:
    p = _todo_path(work_dir)
    if not os.path.exists(p):
        return "Brak TODO."
    try:
        with open(p, "r", encoding="utf-8") as f:
            items = json.load(f)
    except Exception:
        return "TODO uszkodzone."
    if not items:
        return "Brak TODO."
    lines = []
    for i, it in enumerate(items, 1):
        mark = "[x]" if it.get("done") else "[ ]"
        lines.append(f"{i}. {mark} {it.get('text', '')}")
    return "--- TODO ---\n" + "\n".join(lines)

def todo_update(work_dir: str, index: int, done: bool = True) -> str:
    p = _todo_path(work_dir)
    if not os.path.exists(p):
        return "Brak TODO."
    try:
        with open(p, "r", encoding="utf-8") as f:
            items = json.load(f)
    except Exception:
        return "TODO uszkodzone."
    if index < 1 or index > len(items):
        return f"Zly numer pozycji (1..{len(items)})."
    items[index - 1]["done"] = done
    with open(p, "w", encoding="utf-8") as f:
        json.dump(items, f, indent=2, ensure_ascii=False)
    return f"TODO #{index} -> {'[x]' if done else '[ ]'}"


# ---------------------------------------------------------------------------
# WEB FETCH
# ---------------------------------------------------------------------------
def web_fetch(url: str, max_chars: int = 3000) -> str:
    if not url or not re.match(r"^https?://", url):
        return "Blad: podaj pelny URL (http/https)."

    txt = None
    ctype = ""
    err_detail = ""

    # Metoda 1: curl_cffi (obsluga SSL + TLS fingerprint jak Chrome)
    try:
        from curl_cffi import requests as _creq
        r = _creq.get(url, impersonate="chrome120", timeout=25)
        ctype = (r.headers.get("content-type") or "")
        raw = r.content[:500_000]
        txt = raw.decode("utf-8", errors="ignore")
    except Exception as e:
        err_detail = str(e)

    # Metoda 2: urllib z certifi (fallback)
    if txt is None:
        try:
            import ssl, certifi
            ctx = ssl.create_default_context(cafile=certifi.where())
            req = urllib.request.Request(url, headers={
                "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
                              "(KHTML, like Gecko) Chrome/120.0 Safari/537.36",
                "Accept": "text/html,application/xhtml+xml,text/plain,*/*;q=0.8",
            })
            with urllib.request.urlopen(req, timeout=25, context=ctx) as resp:
                ctype = resp.headers.get("Content-Type", "")
                raw = resp.read(500_000)
            txt = raw.decode("utf-8", errors="ignore")
        except Exception as e:
            err_detail = err_detail + " | " + str(e)
            return f"Web fetch blad: {err_detail}"

    if "html" in ctype.lower() or "<html" in txt[:200].lower():
        txt = re.sub(r"<script[\s\S]*?</script>", " ", txt, flags=re.I)
        txt = re.sub(r"<style[\s\S]*?</style>", " ", txt, flags=re.I)
        txt = re.sub(r"<[^>]+>", " ", txt)
        txt = re.sub(r"\s+", " ", txt).strip()
    if len(txt) > max_chars:
        txt = txt[:max_chars] + "\n[... ucieto ...]"
    return f"--- WEB FETCH {url} ---\n{txt}"
