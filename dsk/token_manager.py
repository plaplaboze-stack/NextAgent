# -*- coding: utf-8 -*-
"""DeepSeek token management (auto-refresh via browser).

Source of truth: dsk/cookies.json (field "token").
When the token expires we open chat.deepseek.com in Chrome with a persistent profile
(dsk/deepseek_profile), read localStorage.userToken and save to cookies.json.
"""
import json
import os
import time
from pathlib import Path

_THIS_DIR = Path(__file__).parent
COOKIES_FILE = _THIS_DIR / "cookies.json"
PROFILE_DIR = _THIS_DIR / "deepseek_profile"

_JS_GET_TOKEN = """
() => {
    try {
        const raw = localStorage.getItem("userToken");
        if (!raw) return "";
        const obj = JSON.parse(raw);
        return (obj && obj.value) ? obj.value : "";
    } catch (e) {
        return "";
    }
}
"""


def _cookies_path(cookies_file=None) -> Path:
    return Path(cookies_file) if cookies_file else COOKIES_FILE


def load_token_from_cookies(cookies_file=None):
    """Reads the 'token' field from cookies file (default dsk/cookies.json). Returns '' if missing."""
    try:
        with open(_cookies_path(cookies_file), encoding="utf-8") as f:
            data = json.load(f)
        return (data.get("token") or "").strip()
    except Exception:
        return ""


def save_token_to_cookies(token: str, cookies_file=None) -> bool:
    """Saves 'token' to the cookies file keeping cookies and user_agent."""
    token = (token or "").strip()
    if not token:
        return False
    cpath = _cookies_path(cookies_file)
    data = {}
    try:
        with open(cpath, encoding="utf-8") as f:
            data = json.load(f)
    except Exception:
        data = {"cookies": {}, "user_agent": ""}
    data["token"] = token
    try:
        cpath.parent.mkdir(parents=True, exist_ok=True)
        with open(cpath, "w", encoding="utf-8") as f:
            json.dump(data, f, indent=4, ensure_ascii=False)
        return True
    except Exception:
        return False


def refresh_token_via_browser(interactive: bool = True, login_timeout: int = 300, headless: bool = False, cookies_file=None, profile_dir=None) -> str:
    """Opens chat.deepseek.com with a persistent Chrome profile, reads localStorage.userToken, saves to cookies.json.

    - When login still works (profile has valid cookies), token is fetched immediately.
    - When login expired and interactive=True, the window stays open - user logs in manually,
      and we poll localStorage every 2s and save the token when it appears.
    - Returns new token or "" przy niepowodzeniu.
    """
    try:
        from playwright.sync_api import sync_playwright
    except ImportError:
        print("[Token] Missing playwright - install: pip install playwright")
        return ""

    cpath = _cookies_path(cookies_file)
    pdir = Path(profile_dir) if profile_dir else PROFILE_DIR
    os.makedirs(pdir, exist_ok=True)
    token = ""

    with sync_playwright() as p:
        launch_args = ["--disable-blink-features=AutomationControlled"]
        context = None
        # Preferuj systemowego Chrome (z loginem), fallback do wbudowanego Chromium
        for channel in ("chrome", None):
            try:
                kw = dict(
                    user_data_dir=str(pdir),
                    headless=headless if channel else False,
                    args=launch_args,
                    viewport={"width": 1240, "height": 820},
                )
                if channel:
                    kw["channel"] = channel
                context = p.chromium.launch_persistent_context(**kw)
                break
            except Exception as e:
                if channel is None:
                    print(f"[Token] Failed to launch browser: {e}")
                    return ""
        if context is None:
            return ""

        try:
            page = context.pages[0] if context.pages else context.new_page()
            print("[Token] Opening chat.deepseek.com...")
            try:
                page.goto("https://chat.deepseek.com", wait_until="domcontentloaded", timeout=60000)
            except Exception as e:
                print(f"[Token] Navigation error: {e}")
            time.sleep(2.5)

            token = page.evaluate(_JS_GET_TOKEN) or ""

            if not token and interactive:
                print("=" * 68)
                print("  DEEPSEEK TOKEN EXPIRED - LOG IN IN THE OPEN CHROME WINDOW")
                print(f"  Masz {login_timeout}s. Token will be detected and saved automatically.")
                print("  After login you do NOT need to copy anything - wait until this message disappears.")
                print("=" * 68)
                deadline = time.time() + login_timeout
                while time.time() < deadline:
                    time.sleep(2.0)
                    try:
                        token = page.evaluate(_JS_GET_TOKEN) or ""
                    except Exception:
                        token = ""
                    if token:
                        break
        except Exception as e:
            print(f"[Token] Error: {e}")
        finally:
            try:
                context.close()
            except Exception:
                pass

    if token:
        if save_token_to_cookies(token, cookies_file=cpath):
            print(f"[Token] Refreshed and saved to {cpath} (length: {len(token)}).")
        else:
            print(f"[Token] Refreshed, but failed to save to {cpath}!")
        return token
    print("[Token] Failed to fetch token (no login / timeout).")
    return ""
