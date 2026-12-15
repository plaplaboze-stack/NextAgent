# -*- coding: utf-8 -*-
"""Zarzadzanie tokenem DeepSeek (auto-refresh przez przegladarke).

Zrodlo prawdy: dsk/cookies.json (pole "token").
Gdy token wygasnie, otwieramy chat.deepseek.com w Chrome z trwalym profilem
(dsk/deepseek_profile), czytamy localStorage.userToken i zapisujemy do cookies.json.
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


def load_token_from_cookies():
    """Czyta pole 'token' z dsk/cookies.json. Zwraca '' gdy brak."""
    try:
        with open(COOKIES_FILE, encoding="utf-8") as f:
            data = json.load(f)
        return (data.get("token") or "").strip()
    except Exception:
        return ""


def save_token_to_cookies(token: str) -> bool:
    """Zapisuje 'token' do dsk/cookies.json zachowujac cookies i user_agent."""
    token = (token or "").strip()
    if not token:
        return False
    data = {}
    try:
        with open(COOKIES_FILE, encoding="utf-8") as f:
            data = json.load(f)
    except Exception:
        data = {"cookies": {}, "user_agent": ""}
    data["token"] = token
    try:
        COOKIES_FILE.parent.mkdir(parents=True, exist_ok=True)
        with open(COOKIES_FILE, "w", encoding="utf-8") as f:
            json.dump(data, f, indent=4, ensure_ascii=False)
        return True
    except Exception:
        return False


def refresh_token_via_browser(interactive: bool = True, login_timeout: int = 300, headless: bool = False) -> str:
    """Otwiera chat.deepseek.com z trwalym profilem Chrome, czyta localStorage.userToken, zapisuje do cookies.json.

    - Gdy login jeszcze dziala (profil ma wazne ciasteczka), token jest pobierany natychmiast.
    - Gdy login wygasl i interactive=True, okno zostaje otwarte — uzytkownik loguje sie recznie,
      a my co 2s sprawdzamy localStorage i zapisujemy token gdy sie pojawi.
    - Zwraca nowy token lub "" przy niepowodzeniu.
    """
    try:
        from playwright.sync_api import sync_playwright
    except ImportError:
        print("[Token] Brak playwright - zainstaluj: pip install playwright")
        return ""

    os.makedirs(PROFILE_DIR, exist_ok=True)
    token = ""

    with sync_playwright() as p:
        launch_args = ["--disable-blink-features=AutomationControlled"]
        context = None
        # Preferuj systemowego Chrome (z loginem), fallback do wbudowanego Chromium
        for channel in ("chrome", None):
            try:
                kw = dict(
                    user_data_dir=str(PROFILE_DIR),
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
                    print(f"[Token] Nie udalo sie uruchomic przegladarki: {e}")
                    return ""
        if context is None:
            return ""

        try:
            page = context.pages[0] if context.pages else context.new_page()
            print("[Token] Otwieram chat.deepseek.com...")
            try:
                page.goto("https://chat.deepseek.com", wait_until="domcontentloaded", timeout=60000)
            except Exception as e:
                print(f"[Token] Blad nawigacji: {e}")
            time.sleep(2.5)

            token = page.evaluate(_JS_GET_TOKEN) or ""

            if not token and interactive:
                print("=" * 68)
                print("  TOKEN DEEPSEEK WYGASL — ZALOGUJ SIE W OTWARTYM OKNIE CHROME")
                print(f"  Masz {login_timeout}s. Token zostanie wykryty i zapisany automatycznie.")
                print("  Po zalogowaniu NIE musisz nic kopiowac — poczekaj az zniknie ten komunikat.")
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
            print(f"[Token] Blad: {e}")
        finally:
            try:
                context.close()
            except Exception:
                pass

    if token:
        if save_token_to_cookies(token):
            print(f"[Token] Odswiezony i zapisany (dlugosc: {len(token)}).")
        else:
            print("[Token] Odswiezony, ale nie udalo sie zapisac do cookies.json!")
        return token
    print("[Token] Nie udalo sie pobrac tokenu (brak logowania / timeout).")
    return ""
