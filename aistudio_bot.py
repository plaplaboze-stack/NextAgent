import base64
import json
import mimetypes
import os
import threading
import time
from concurrent.futures import ThreadPoolExecutor
from playwright.sync_api import sync_playwright

AI_STUDIO_NEW_CHAT = "https://aistudio.google.com/prompts/new_chat"
STORAGE_FILE = os.path.abspath("./aistudio_storage.json")

STORAGE_LOCK = threading.Lock()
LOGIN_LOCK = threading.Lock()


def _extract_from_makersuite_json(raw_text: str):
    cleaned = raw_text.strip()
    if cleaned.startswith(")]}'"):
        cleaned = cleaned.split("\n", 1)[1].strip() if "\n" in cleaned else cleaned[4:].strip()

    try:
        data = json.loads(cleaned)
    except Exception:
        idx = cleaned.find("[")
        if idx == -1:
            return "", ""
        try:
            decoder = json.JSONDecoder()
            data, _ = decoder.raw_decode(cleaned[idx:])
        except Exception:
            return "", ""

    thoughts_parts = []
    answer_parts = []

    def walk(node):
        if not isinstance(node, list):
            return
        if len(node) >= 2 and node[1] == "model" and isinstance(node[0], list):
            for part in node[0]:
                if isinstance(part, list) and len(part) >= 2 and part[0] is None and isinstance(part[1], str):
                    txt = part[1]
                    is_thought = len(part) > 2 and any(x is True or x == 1 for x in part[2:])
                    if is_thought:
                        thoughts_parts.append(txt)
                    else:
                        answer_parts.append(txt)
            return
        for item in node:
            walk(item)

    walk(data)
    return "".join(thoughts_parts).strip(), "".join(answer_parts).strip()


_JS_FIND_BEST_TEXTAREA = """
() => {
    const pick = (excludeSidebars) => {
        const all = Array.from(document.querySelectorAll('textarea'));
        let best = null;
        let bestScore = -1;
        for (const el of all) {
            if (el.disabled || el.readOnly) continue;
            if (excludeSidebars && el.closest('ms-system-instructions, .system-instructions, ms-run-settings')) {
                continue;
            }
            const st = window.getComputedStyle(el);
            if (st.display === 'none' || st.visibility === 'hidden' || parseFloat(st.opacity) === 0) {
                continue;
            }
            const r = el.getBoundingClientRect();
            if (r.width < 180 || r.height < 10) continue;
            const score = r.bottom + r.width;
            if (score > bestScore) {
                bestScore = score;
                best = el;
            }
        }
        return best;
    };

    let target = pick(true) || pick(false);
    if (!target) return null;
    target.scrollIntoView({ block: 'center' });
    target.focus();
    const r = target.getBoundingClientRect();
    return {
        x: r.left + r.width / 2,
        y: r.top + r.height / 2,
        w: Math.round(r.width),
        h: Math.round(r.height)
    };
}
"""

_JS_SET_ACTIVE_TEXTAREA = """
(val) => {
    let el = document.activeElement;
    if (!el || el.tagName !== 'TEXTAREA' || el.disabled || el.readOnly) {
        const all = Array.from(document.querySelectorAll('textarea'));
        let best = null;
        let bestScore = -1;
        for (const t of all) {
            if (t.disabled || t.readOnly) continue;
            if (t.closest('ms-system-instructions, .system-instructions, ms-run-settings')) continue;
            const st = window.getComputedStyle(t);
            if (st.display === 'none' || st.visibility === 'hidden' || parseFloat(st.opacity) === 0) continue;
            const r = t.getBoundingClientRect();
            if (r.width < 180 || r.height < 10) continue;
            const sc = r.bottom + r.width;
            if (sc > bestScore) { bestScore = sc; best = t; }
        }
        el = best;
    }
    if (!el) return false;
    el.focus();
    const setter = Object.getOwnPropertyDescriptor(
        window.HTMLTextAreaElement.prototype, 'value'
    ).set;
    setter.call(el, val);
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
}
"""

_JS_COUNT_MEDIA_PREVIEWS = """
() => {
    const scope = document.querySelector('ms-prompt-input-wrapper, ms-chunk-input, footer') || document.body;
    const sels = [
        'img', 'ms-media-chip', 'ms-image-chip', '.media-chip',
        '.file-chip', '.attachment-preview', 'mat-chip',
        'button[aria-label*="Remove"]', 'button[aria-label*="Usuń"]'
    ];
    let total = 0;
    for (const s of sels) {
        total += scope.querySelectorAll(s).length;
    }
    return total;
}
"""

_JS_PASTE_IMAGE = """
([b64, fname, mime]) => {
    let el = document.activeElement;
    if (!el || el.tagName !== 'TEXTAREA') {
        el = document.querySelector('ms-prompt-input-wrapper textarea, ms-chunk-input textarea, textarea');
    }
    if (!el) return false;
    el.focus();
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const file = new File([bytes], fname, { type: mime });
    const dt = new DataTransfer();
    dt.items.add(file);
    const evt = new ClipboardEvent('paste', {
        bubbles: true,
        cancelable: true,
        clipboardData: dt
    });
    el.dispatchEvent(evt);
    return true;
}
"""


class AIStudioBot:
    def __init__(self, agent_label: str = "Agent 1", window_pos=None):
        self.agent_label = agent_label
        self.safe_tag = agent_label.lower().replace(" ", "_")
        self.window_pos = window_pos
        self._executor = ThreadPoolExecutor(
            max_workers=1,
            thread_name_prefix=f"AIStudio_{self.safe_tag}",
        )
        self.pw = None
        self.browser = None
        self.context = None
        self.page = None
        self.session_id = f"aistudio-{self.safe_tag}"
        self.current_title = f"(AI Studio: Hydrogen [{self.agent_label}])"
        self.show_thoughts = True
        self.initialized = False
        self._first_chat_ready = False

    def list_models(self):
        return ["models/gemini-4-hydrogen (wybierany w otwartym oknie AI Studio)"]

    def _wait_for_textarea_box(self, timeout_sec: float = 25.0):
        deadline = time.time() + timeout_sec
        while time.time() < deadline:
            try:
                box = self.page.evaluate(_JS_FIND_BEST_TEXTAREA)
                if box:
                    return box
            except Exception:
                pass
            time.sleep(0.35)
        return None

    def _ensure_browser_worker(self):
        if self.initialized and self.page and not self.page.is_closed():
            return

        with LOGIN_LOCK:
            self.pw = sync_playwright().start()
            print(f"[AI Studio | {self.agent_label}] Uruchamianie okna Chrome...")
            launch_args = ["--disable-blink-features=AutomationControlled"]
            if self.window_pos:
                launch_args.append(f"--window-position={self.window_pos[0]},{self.window_pos[1]}")

            self.browser = self.pw.chromium.launch(
                channel="chrome",
                headless=False,
                args=launch_args,
            )

            with STORAGE_LOCK:
                storage = STORAGE_FILE if os.path.exists(STORAGE_FILE) else None
                self.context = self.browser.new_context(
                    storage_state=storage,
                    viewport={"width": 1240, "height": 820},
                )
            self.page = self.context.new_page()

            print(f"[AI Studio | {self.agent_label}] Ładowanie Google AI Studio...")
            self.page.goto(AI_STUDIO_NEW_CHAT, wait_until="domcontentloaded", timeout=60000)

            box = self._wait_for_textarea_box(timeout_sec=8.0)
            logged_in = bool(box and "accounts.google.com" not in self.page.url)

            if not logged_in:
                print("\n" + "=" * 65)
                print(f"  LOGOWANIE DO GOOGLE AI STUDIO ({self.agent_label})")
                print("  1. Zaloguj się na konto Google w otwartym oknie Chrome.")
                print("  2. Po wejściu do AI Studio wybierz model Hydrogen po prawej.")
                print("  3. Wróć tutaj i naciśnij ENTER.")
                print("=" * 65)
                input("Naciśnij ENTER po zalogowaniu... > ")
                try:
                    with STORAGE_LOCK:
                        self.context.storage_state(path=STORAGE_FILE)
                    print(f"[AI Studio | {self.agent_label}] Zapisano sesję logowania do aistudio_storage.json!")
                except Exception as e:
                    print(f"[AI Studio | {self.agent_label}] Uwaga przy zapisie sesji: {e}")
            else:
                print(f"[AI Studio | {self.agent_label}] Załadowano zapisaną sesję! Upewnij się w tym oknie Chrome, że wybrano Hydrogen.")

            self.initialized = True
            self._first_chat_ready = True

    def create_session(self, title=None) -> str:
        def _worker():
            self._ensure_browser_worker()
            if not self._first_chat_ready:
                print(f"[AI Studio | {self.agent_label}] Otwieram nowy czat...")
                self.page.goto(AI_STUDIO_NEW_CHAT, wait_until="domcontentloaded", timeout=60000)
                self._wait_for_textarea_box(timeout_sec=25.0)
            self._first_chat_ready = False
            self.current_title = title or f"(AI Studio: Hydrogen [{self.agent_label}])"
            return self.session_id

        return self._executor.submit(_worker).result()

    def _count_previews(self) -> int:
        try:
            return int(self.page.evaluate(_JS_COUNT_MEDIA_PREVIEWS) or 0)
        except Exception:
            return 0

    def _wait_for_preview_increase(self, before_cnt: int, timeout_sec: float = 4.0) -> bool:
        deadline = time.time() + timeout_sec
        while time.time() < deadline:
            if self._count_previews() > before_cnt:
                return True
            time.sleep(0.25)
        return False

    def _attach_single_file(self, file_path: str) -> bool:
        if not os.path.exists(file_path):
            return False
        fname = os.path.basename(file_path)
        mime = mimetypes.guess_type(fname)[0] or "image/png"
        before_cnt = self._count_previews()

        # Metoda 1: Wklejenie obrazu przez syntetyczny schowek (ClipboardEvent paste)
        try:
            box = self._wait_for_textarea_box(timeout_sec=10.0)
            if box:
                self.page.mouse.click(box["x"], box["y"])
                time.sleep(0.15)
            with open(file_path, "rb") as f:
                b64 = base64.b64encode(f.read()).decode("ascii")
            pasted = self.page.evaluate(_JS_PASTE_IMAGE, [b64, fname, mime])
            if pasted and self._wait_for_preview_increase(before_cnt, timeout_sec=3.0):
                print(f"[AI Studio | {self.agent_label}] Załączono obraz przez paste: {fname}")
                return True
        except Exception as e:
            print(f"[AI Studio | {self.agent_label}] Próba paste nie weszła ({e}), próbuję input[type=file]...")

        # Metoda 2: Bezpośrednie input[type="file"] w DOM
        try:
            inputs = self.page.locator('input[type="file"]')
            cnt = inputs.count()
            for idx in range(cnt - 1, -1, -1):
                try:
                    inputs.nth(idx).set_input_files(file_path)
                    if self._wait_for_preview_increase(before_cnt, timeout_sec=3.5):
                        print(f"[AI Studio | {self.agent_label}] Załączono obraz przez input[file]: {fname}")
                        return True
                except Exception:
                    continue
        except Exception:
            pass

        # Metoda 3: Kliknięcie przycisku '+' (Insert) -> Upload File przez expect_file_chooser
        try:
            add_btn = self.page.locator(
                'button[aria-label*="Insert"], button[aria-label*="Add"], button[aria-label*="Dodaj"], '
                'button:has(mat-icon:text-is("add_circle")), button:has(mat-icon:text-is("add"))'
            ).last
            if add_btn.is_visible(timeout=2000):
                add_btn.click()
                time.sleep(0.4)
                inputs = self.page.locator('input[type="file"]')
                if inputs.count() > 0:
                    try:
                        inputs.last.set_input_files(file_path)
                        if self._wait_for_preview_increase(before_cnt, timeout_sec=3.5):
                            print(f"[AI Studio | {self.agent_label}] Załączono obraz po kliknięciu '+': {fname}")
                            return True
                    except Exception:
                        pass

                upload_item = self.page.locator(
                    '[role="menuitem"]:has-text("Upload"), button:has-text("Upload"), '
                    '[role="menuitem"]:has-text("Prześlij"), button:has-text("Prześlij")'
                ).first
                if upload_item.is_visible(timeout=2000):
                    with self.page.expect_file_chooser(timeout=5000) as fc_info:
                        upload_item.click()
                    fc_info.value.set_files(file_path)
                    if self._wait_for_preview_increase(before_cnt, timeout_sec=4.0):
                        print(f"[AI Studio | {self.agent_label}] Załączono obraz przez FileChooser: {fname}")
                        return True
        except Exception as e:
            print(f"[AI Studio | {self.agent_label}] Nie udało się załączyć {fname}: {e}")
        finally:
            try:
                if self.page.locator('[role="menu"]').count() > 0:
                    self.page.keyboard.press("Escape")
            except Exception:
                pass

        return False

    def _attach_files(self, files):
        attached = 0
        for fp in files:
            if self._attach_single_file(fp):
                attached += 1
                time.sleep(0.6)
        if attached > 0:
            time.sleep(1.5)
        return attached

    def _inject_prompt(self, prompt_text: str):
        box = self._wait_for_textarea_box(timeout_sec=25.0)
        if not box:
            raise RuntimeError(f"[{self.agent_label}] Nie znaleziono aktywnego pola tekstowego w oknie AI Studio.")

        try:
            self.page.mouse.click(box["x"], box["y"])
        except Exception:
            pass
        time.sleep(0.25)

        ok = self.page.evaluate(_JS_SET_ACTIVE_TEXTAREA, prompt_text)
        if not ok:
            time.sleep(0.5)
            ok = self.page.evaluate(_JS_SET_ACTIVE_TEXTAREA, prompt_text)
            if not ok:
                raise RuntimeError(f"[{self.agent_label}] Nie udało się wpisać promptu do textarea w AI Studio.")

        time.sleep(0.15)
        try:
            self.page.keyboard.press("End")
            self.page.keyboard.type(" ")
            self.page.keyboard.press("Backspace")
        except Exception:
            pass

    def _read_dom_fallback(self) -> str:
        try:
            text = self.page.evaluate("""() => {
                const turns = document.querySelectorAll('ms-chat-turn');
                if (!turns.length) return '';
                const last = turns[turns.length - 1].cloneNode(true);
                const removeSels = [
                    'ms-thought-chunk', '.thought-container', 'mat-expansion-panel',
                    'button', 'mat-icon', '.turn-footer', '.author-label'
                ];
                for (const s of removeSels) {
                    last.querySelectorAll(s).forEach(el => el.remove());
                }
                return (last.innerText || '').trim();
            }""")
            return text or ""
        except Exception:
            return ""

    def ask(self, prompt_text: str, files=None) -> str:
        def _worker():
            self._ensure_browser_worker()
            self._first_chat_ready = False

            if files:
                print(f"[AI Studio | {self.agent_label}] Przesyłam {len(files)} obraz(y) do analizy wzrokowej...")
                self._attach_files(files)

            self._inject_prompt(prompt_text)
            time.sleep(0.25)

            print(f"[AI Studio | {self.agent_label} (Hydrogen) generuje odpowiedź...]")

            raw_body = ""
            try:
                with self.page.expect_response(
                    lambda r: "GenerateContent" in r.url and r.request.method == "POST",
                    timeout=180000,
                ) as resp_info:
                    clicked = False
                    try:
                        run_btn = self.page.locator(
                            'ms-run-button button, button[aria-label*="Run"], button[aria-label*="Uruchom"], button:has-text("Run")'
                        ).first
                        for _ in range(30):
                            if run_btn.is_visible() and run_btn.is_enabled():
                                run_btn.click(timeout=2000)
                                clicked = True
                                break
                            time.sleep(0.2)
                    except Exception:
                        pass

                    if not clicked:
                        self.page.keyboard.press("Control+Enter")

                resp = resp_info.value
                if resp.status != 200:
                    print(f"[AI Studio | {self.agent_label}] Serwer zwrócił HTTP {resp.status}: {resp.text()[:300]}")
                else:
                    raw_body = resp.text()
                    try:
                        with open(f".last_aistudio_raw_{self.safe_tag}.txt", "w", encoding="utf-8") as dbg:
                            dbg.write(raw_body)
                    except Exception:
                        pass
            except Exception as e:
                print(f"[AI Studio | {self.agent_label}] Błąd przechwycenia odpowiedzi sieciowej: {e}")

            thoughts, answer = ("", "")
            if raw_body:
                thoughts, answer = _extract_from_makersuite_json(raw_body)

            if thoughts and self.show_thoughts:
                print(f"\033[90m[myślenie Hydrogen ({self.agent_label})]\n{thoughts}\033[0m\n")

            if not answer:
                time.sleep(0.8)
                answer = self._read_dom_fallback()

            try:
                with STORAGE_LOCK:
                    self.context.storage_state(path=STORAGE_FILE)
            except Exception:
                pass

            print(answer)
            return answer

        return self._executor.submit(_worker).result()

    def close(self):
        def _worker():
            try:
                if self.context:
                    self.context.close()
            except Exception:
                pass
            try:
                if self.browser:
                    self.browser.close()
            except Exception:
                pass
            try:
                if self.pw:
                    self.pw.stop()
            except Exception:
                pass

        try:
            self._executor.submit(_worker).result(timeout=5)
        except Exception:
            pass
        self._executor.shutdown(wait=False)