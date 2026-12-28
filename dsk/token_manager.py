# -*- coding: utf-8 -*-
"""DeepSeek token management (auto-refresh via browser)."""
import json
import os
import time
import urllib.parse
import urllib.request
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

_JS_CLEAR_TOKEN = """
() => {
    try {
        localStorage.removeItem("userToken");
        sessionStorage.clear();
        return true;
    } catch (e) {
        return false;
    }
}
"""


def _cookies_path(cookies_file=None) -> Path:
    return Path(cookies_file) if cookies_file else COOKIES_FILE


def load_token_from_cookies(cookies_file=None):
    try:
        with open(_cookies_path(cookies_file), encoding="utf-8") as f:
            data = json.load(f)
        return (data.get("token") or "").strip()
    except Exception:
        return ""


def save_token_to_cookies(token: str, cookies_file=None, cookies: dict = None, user_agent: str = None) -> bool:
    token = (token or "").strip()
    if not token:
        return False
    cpath = _cookies_path(cookies_file)
    data = {}
    try:
        with open(cpath, encoding="utf-8") as f:
            data = json.load(f) or {}
    except Exception:
        data = {"cookies": {}, "user_agent": ""}
    data["token"] = token
    if cookies:
        merged = dict(data.get("cookies") or {})
        merged.update(cookies)
        data["cookies"] = merged
    if user_agent:
        data["user_agent"] = user_agent
    try:
        cpath.parent.mkdir(parents=True, exist_ok=True)
        with open(cpath, "w", encoding="utf-8") as f:
            json.dump(data, f, indent=4, ensure_ascii=False)
        return True
    except Exception:
        return False


# --- Optional hCaptcha auto-solver (CapSolver / 2Captcha) ---
# Set env var CAPSOLVER_API_KEY or TWOCAPTCHA_API_KEY to enable.
# Without a key this is a no-op (user solves the captcha manually in the browser).
def _detect_hcaptcha_sitekey(page) -> str:
    try:
        sk = page.evaluate(
            """() => {
                const el = document.querySelector('[data-sitekey]');
                if (el) return el.getAttribute('data-sitekey') || '';
                const ifr = document.querySelector('iframe[src*="hcaptcha"]');
                if (ifr) {
                    try {
                        const u = new URL(ifr.src);
                        const k = u.searchParams.get('sitekey');
                        if (k) return k;
                    } catch (e) {}
                }
                return '';
            }"""
        )
        return (sk or "").strip()
    except Exception:
        return ""


def _http_post_json(url, payload, timeout=30):
    data = json.dumps(payload).encode("utf-8")
    req = urllib.request.Request(url, data=data, headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return json.loads(r.read().decode("utf-8"))


def _http_get_json(url, timeout=30):
    req = urllib.request.Request(url, headers={"User-Agent": "NextAgent"})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return json.loads(r.read().decode("utf-8"))


def _solve_hcaptcha_capsolver(sitekey, page_url, api_key, timeout=180):
    try:
        r = _http_post_json("https://api.capsolver.com/createTask", {
            "clientKey": api_key,
            "task": {
                "type": "HCaptchaTaskProxyLess",
                "websiteURL": page_url,
                "websiteKey": sitekey,
            },
        })
        if r.get("errorId"):
            print(f"[Captcha] CapSolver createTask error: {r.get('errorDescription')}")
            return ""
        tid = r.get("taskId")
        deadline = time.time() + timeout
        while time.time() < deadline:
            time.sleep(5)
            rr = _http_post_json("https://api.capsolver.com/getTaskResult",
                                 {"clientKey": api_key, "taskId": tid})
            if rr.get("errorId"):
                print(f"[Captcha] CapSolver getTaskResult error: {rr.get('errorDescription')}")
                return ""
            if rr.get("status") == "ready":
                sol = rr.get("solution") or {}
                return (sol.get("gRecaptchaResponse") or sol.get("token") or "").strip()
        print("[Captcha] CapSolver timeout.")
        return ""
    except Exception as e:
        print(f"[Captcha] CapSolver exception: {e}")
        return ""


def _solve_hcaptcha_2captcha(sitekey, page_url, api_key, timeout=180):
    try:
        qs = urllib.parse.urlencode({
            "key": api_key, "method": "hcaptcha",
            "sitekey": sitekey, "pageurl": page_url, "json": 1,
        })
        r = _http_get_json(f"https://2captcha.com/in.php?{qs}")
        if r.get("status") != 1:
            print(f"[Captcha] 2Captcha in.php error: {r}")
            return ""
        rid = r.get("request")
        deadline = time.time() + timeout
        while time.time() < deadline:
            time.sleep(5)
            rr = _http_get_json("https://2captcha.com/res.php?" + urllib.parse.urlencode({
                "key": api_key, "action": "get", "id": rid, "json": 1}))
            if rr.get("status") == 1:
                return (rr.get("request") or "").strip()
            if rr.get("request") not in ("CAPCHA_NOT_READY",):
                print(f"[Captcha] 2Captcha res error: {rr}")
                return ""
        print("[Captcha] 2Captcha timeout.")
        return ""
    except Exception as e:
        print(f"[Captcha] 2Captcha exception: {e}")
        return ""


def solve_hcaptcha_if_present(page, page_url="https://chat.deepseek.com/sign_in"):
    """Detects hCaptcha on the page and solves it via a paid API if a key is set.

    Env vars: CAPSOLVER_API_KEY or TWOCAPTCHA_API_KEY.
    Returns True if a token was injected, False otherwise.
    """
    capsolver_key = (os.environ.get("CAPSOLVER_API_KEY") or "").strip()
    twocaptcha_key = (os.environ.get("TWOCAPTCHA_API_KEY") or "").strip()
    if not capsolver_key and not twocaptcha_key:
        return False
    try:
        present = page.evaluate(
            """() => !!(document.querySelector('[data-sitekey]')
                || document.querySelector('iframe[src*="hcaptcha"]')
                || document.querySelector('textarea[name="h-captcha-response"]'))"""
        )
    except Exception:
        present = False
    if not present:
        return False
    sitekey = _detect_hcaptcha_sitekey(page)
    if not sitekey:
        print("[Captcha] hCaptcha detected but sitekey not found.")
        return False
    print(f"[Captcha] hCaptcha detected (sitekey={sitekey[:12]}...). Solving via API...")
    token = ""
    if capsolver_key:
        token = _solve_hcaptcha_capsolver(sitekey, page_url, capsolver_key)
    if not token and twocaptcha_key:
        token = _solve_hcaptcha_2captcha(sitekey, page_url, twocaptcha_key)
    if not token:
        print("[Captcha] Failed to obtain hCaptcha token.")
        return False
    try:
        page.evaluate(
            """(tok) => {
                const setVal = (el) => {
                    try {
                        const proto = Object.getPrototypeOf(el);
                        const desc = Object.getOwnPropertyDescriptor(proto, 'value');
                        if (desc && desc.set) desc.set.call(el, tok);
                        else el.value = tok;
                    } catch (e) { try { el.value = tok; } catch (e2) {} }
                    el.dispatchEvent(new Event('input', {bubbles: true}));
                    el.dispatchEvent(new Event('change', {bubbles: true}));
                };
                document.querySelectorAll('textarea[name="h-captcha-response"], textarea[name="g-recaptcha-response"]').forEach(setVal);
                return true;
            }""",
            token,
        )
        print(f"[Captcha] Token injected (length: {len(token)}).")
        return True
    except Exception as e:
        print(f"[Captcha] Injection error: {e}")
        return False


def check_token_valid(token: str, cookies: dict = None, user_agent: str = None, timeout: int = 15):
    """Checks whether a DeepSeek token is still valid.

    Returns:
        True  - token accepted by API (code 0)
        False - token expired/logged out (HTTP 401 or code 40003)
        None  - could not determine (network error / unexpected response)
    """
    token = (token or "").strip()
    if not token:
        return False
    try:
        from curl_cffi import requests as creq
    except Exception:
        return None
    headers = {
        "authorization": f"Bearer {token}",
        "origin": "https://chat.deepseek.com",
        "referer": "https://chat.deepseek.com/",
        "user-agent": user_agent or "Mozilla/5.0",
        "x-client-platform": "web",
        "x-client-version": "2.7.0",
    }
    try:
        r = creq.get(
            "https://chat.deepseek.com/api/v0/users/current",
            headers=headers,
            cookies=cookies or {},
            impersonate="chrome120",
            timeout=timeout,
        )
    except Exception:
        return None
    if r.status_code == 401:
        return False
    try:
        data = r.json()
    except Exception:
        return None
    code = data.get("code")
    if code == 40003:
        return False
    if code == 0:
        return True
    return None


def refresh_token_silent(cookies_file=None, profile_dir=None, old_token: str = "", login_timeout: int = 20) -> str:
    """Tries to get a fresh token WITHOUT user interaction (headless browser).

    Works only if the persistent Chrome profile is still logged in.
    Returns new token or "" when a manual login is required.
    """
    old_token = (old_token or "").strip()
    try:
        return refresh_token_via_browser(
            interactive=False,
            login_timeout=login_timeout,
            headless=True,
            cookies_file=cookies_file,
            profile_dir=profile_dir,
            force_relogin=False,
            ignore_token=old_token,
        ) or ""
    except Exception:
        return ""


def refresh_token_via_browser(
    interactive: bool = True,
    login_timeout: int = 300,
    headless: bool = False,
    cookies_file=None,
    profile_dir=None,
    force_relogin: bool = False,
    ignore_token: str = "",
) -> str:
    try:
        from playwright.sync_api import sync_playwright
    except ImportError:
        print("[Token] Missing playwright - install: pip install playwright")
        return ""

    cpath = _cookies_path(cookies_file)
    pdir = Path(profile_dir) if profile_dir else PROFILE_DIR
    os.makedirs(pdir, exist_ok=True)
    ignore_token = (ignore_token or "").strip()
    token = ""
    extracted_cookies = {}
    extracted_ua = ""

    with sync_playwright() as p:
        launch_args = ["--disable-blink-features=AutomationControlled"]
        context = None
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

            token = (page.evaluate(_JS_GET_TOKEN) or "").strip()
            stale = bool(token and (force_relogin or (ignore_token and token == ignore_token)))
            if stale and interactive:
                print("[Token] Clearing stale localStorage token and waiting for fresh login...")
                try:
                    page.evaluate(_JS_CLEAR_TOKEN)
                    page.goto("https://chat.deepseek.com/sign_in", wait_until="domcontentloaded", timeout=60000)
                except Exception:
                    try:
                        page.reload(wait_until="domcontentloaded", timeout=60000)
                    except Exception:
                        pass
                if not ignore_token:
                    ignore_token = token
                token = ""

            if not token and interactive:
                print("=" * 68)
                print("  DEEPSEEK TOKEN EXPIRED - LOG IN IN THE OPEN CHROME WINDOW")
                print(f"  Masz {login_timeout}s. Token will be detected and saved automatically.")
                print("=" * 68)
                deadline = time.time() + login_timeout
                _cap_next = 0.0
                _cap_solved = 0
                while time.time() < deadline:
                    time.sleep(2.0)
                    try:
                        if page.is_closed():
                            break
                        cand = (page.evaluate(_JS_GET_TOKEN) or "").strip()
                    except Exception:
                        cand = ""
                    if cand and cand != ignore_token:
                        token = cand
                        break
                    # Auto-solve hCaptcha (if a solver API key is configured)
                    if time.time() >= _cap_next and _cap_solved < 3:
                        try:
                            if solve_hcaptcha_if_present(page, page_url="https://chat.deepseek.com/sign_in"):
                                _cap_solved += 1
                                _cap_next = time.time() + 8.0
                                # give the page a moment to process the captcha token
                                time.sleep(2.0)
                                try:
                                    cand2 = (page.evaluate(_JS_GET_TOKEN) or "").strip()
                                except Exception:
                                    cand2 = ""
                                if cand2 and cand2 != ignore_token:
                                    token = cand2
                                    break
                            else:
                                _cap_next = time.time() + 5.0
                        except Exception as _ce:
                            print(f"[Captcha] Error: {_ce}")
                            _cap_next = time.time() + 10.0

            if token:
                try:
                    for c in context.cookies(["https://chat.deepseek.com"]):
                        name = c.get("name")
                        val = c.get("value")
                        if name and val is not None:
                            extracted_cookies[name] = val
                except Exception:
                    pass
                try:
                    extracted_ua = page.evaluate("() => navigator.userAgent") or ""
                except Exception:
                    extracted_ua = ""
        except Exception as e:
            print(f"[Token] Error: {e}")
        finally:
            try:
                context.close()
            except Exception:
                pass

    if token:
        if save_token_to_cookies(token, cookies_file=cpath, cookies=extracted_cookies or None, user_agent=extracted_ua or None):
            print(f"[Token] Refreshed and saved to {cpath} (length: {len(token)}).")
        else:
            print(f"[Token] Refreshed, but failed to save to {cpath}!")
        return token
    print("[Token] Failed to fetch token (no login / timeout).")
    return ""
