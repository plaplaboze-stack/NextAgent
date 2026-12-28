# -*- coding: utf-8 -*-
"""Multi-account DeepSeek configuration (dsk/accounts.json).

Each account has its own:
  - cookies file  (e.g. dsk/cookies.json, dsk/cookies_acc2.json)
  - Chrome profile dir used for login / token auto-refresh
    (e.g. dsk/deepseek_profile, dsk/deepseek_profile_acc2)

dsk/accounts.json example:
{
    "accounts": [
        {"id": "acc1", "label": "Konto 1", "cookies": "dsk/cookies.json", "profile": "dsk/deepseek_profile"},
        {"id": "acc2", "label": "Konto 2", "cookies": "dsk/cookies_acc2.json", "profile": "dsk/deepseek_profile_acc2"}
    ]
}
Paths are relative to the project root (parent dir of dsk/).
"""
import json
import os
from pathlib import Path

THIS_DIR = Path(__file__).parent
PROJECT_ROOT = THIS_DIR.parent
ACCOUNTS_FILE = THIS_DIR / "accounts.json"

DEFAULT_ACCOUNTS = [
    {"id": "acc1", "label": "Konto 1", "cookies": "dsk/cookies.json", "profile": "dsk/deepseek_profile"},
    {"id": "acc2", "label": "Konto 2", "cookies": "dsk/cookies_acc2.json", "profile": "dsk/deepseek_profile_acc2"},
]


def _abs(p: str) -> str:
    p = (p or "").strip()
    if not p:
        return ""
    if os.path.isabs(p):
        return p
    return str((PROJECT_ROOT / p).resolve())


def ensure_accounts_file() -> bool:
    """Creates dsk/accounts.json with 2 default accounts when missing."""
    if ACCOUNTS_FILE.exists():
        return False
    try:
        ACCOUNTS_FILE.parent.mkdir(parents=True, exist_ok=True)
        with open(ACCOUNTS_FILE, "w", encoding="utf-8") as f:
            json.dump({"accounts": DEFAULT_ACCOUNTS}, f, indent=4, ensure_ascii=False)
        return True
    except Exception:
        return False


def load_accounts() -> list:
    """Returns list of account dicts with absolute paths (creates accounts.json if missing)."""
    ensure_accounts_file()
    data = None
    try:
        with open(ACCOUNTS_FILE, encoding="utf-8") as f:
            data = json.load(f)
    except Exception:
        data = None
    accs = []
    if isinstance(data, dict):
        accs = data.get("accounts") or []
    elif isinstance(data, list):
        accs = data
    if not accs:
        accs = list(DEFAULT_ACCOUNTS)

    out = []
    seen = set()
    for i, a in enumerate(accs):
        if not isinstance(a, dict):
            continue
        aid = str(a.get("id") or ("acc%d" % (i + 1))).strip() or ("acc%d" % (i + 1))
        if aid in seen:
            aid = "%s_%d" % (aid, i + 1)
        seen.add(aid)
        out.append({
            "id": aid,
            "label": str(a.get("label") or aid),
            "cookies": _abs(a.get("cookies") or ("dsk/cookies_%s.json" % aid)),
            "profile": _abs(a.get("profile") or ("dsk/deepseek_profile_%s" % aid)),
        })
    if not out:
        out = [{
            "id": "acc1",
            "label": "Konto 1",
            "cookies": _abs("dsk/cookies.json"),
            "profile": _abs("dsk/deepseek_profile"),
        }]
    return out


def find_account(accounts: list, key: str):
    """Match account by id, label or 1-based number. Returns dict or None."""
    key = str(key or "").strip()
    if not key:
        return None
    if key.isdigit():
        idx = int(key) - 1
        if 0 <= idx < len(accounts):
            return accounts[idx]
        return None
    for a in accounts:
        if a["id"].lower() == key.lower() or a["label"].lower() == key.lower():
            return a
    return None


def ensure_account_cookies_file(acc: dict) -> str:
    """Creates an empty cookies file for the account if it does not exist. Returns its path."""
    path = acc.get("cookies") or ""
    if path and not os.path.exists(path):
        try:
            os.makedirs(os.path.dirname(path), exist_ok=True)
            with open(path, "w", encoding="utf-8") as f:
                json.dump({"cookies": {}, "user_agent": "", "token": ""}, f, indent=4, ensure_ascii=False)
        except Exception:
            pass
    return path


def _rel(p: str) -> str:
    """Converts an absolute path back to a project-root-relative path when possible."""
    p = (p or "").strip()
    if not p:
        return ""
    try:
        root = PROJECT_ROOT.resolve()
        ap = Path(p).resolve()
        rel = ap.relative_to(root)
        return rel.as_posix()
    except Exception:
        return p


def save_accounts(accounts: list) -> bool:
    """Persists accounts list to dsk/accounts.json (paths stored relative when possible)."""
    try:
        ACCOUNTS_FILE.parent.mkdir(parents=True, exist_ok=True)
        clean = []
        seen = set()
        for i, a in enumerate(accounts or []):
            if not isinstance(a, dict):
                continue
            aid = str(a.get("id") or ("acc%d" % (i + 1))).strip() or ("acc%d" % (i + 1))
            base = aid
            n = 1
            while aid in seen:
                n += 1
                aid = "%s_%d" % (base, n)
            seen.add(aid)
            cookies = a.get("cookies") or ("dsk/cookies_%s.json" % aid)
            profile = a.get("profile") or ("dsk/deepseek_profile_%s" % aid)
            clean.append({
                "id": aid,
                "label": str(a.get("label") or aid),
                "cookies": _rel(cookies),
                "profile": _rel(profile),
            })
        with open(ACCOUNTS_FILE, "w", encoding="utf-8") as f:
            json.dump({"accounts": clean}, f, indent=4, ensure_ascii=False)
        return True
    except Exception:
        return False


def next_account_id(accounts: list) -> str:
    """Returns the next free id like acc3, acc4..."""
    existing = {str(a.get("id") or "").lower() for a in (accounts or []) if isinstance(a, dict)}
    n = 1
    while True:
        cand = "acc%d" % n
        if cand.lower() not in existing:
            return cand
        n += 1
