import asyncio
import json
import os
from concurrent.futures import ThreadPoolExecutor
from gemini_webapi import GeminiClient
from gemini_webapi.constants import Model


class GeminiBot:
    def __init__(self, cookie_path="gemini_cookies.json"):
        if not os.path.exists(cookie_path):
            raise FileNotFoundError(f"Missing file {cookie_path}")
        with open(cookie_path, "r", encoding="utf-8") as f:
            cfg = json.load(f)

        self.psid = cfg.get("psid", "").strip()
        self.psidts = cfg.get("psidts", "").strip() or None
        self._executor = ThreadPoolExecutor(max_workers=1, thread_name_prefix="GeminiWorker")
        self.client = None
        self.chat = None
        self.model = "gemini-automatyczny"
        self.show_thoughts = True
        self.search_hint = False
        self.session_id = "gemini-web"
        self.current_title = "(Gemini Web)"

    def _resolve_model_obj(self, model_str: str):
        low = model_str.strip().lower()
        for m in Model:
            if low in (m.name.lower(), m.model_name.lower()):
                return m
        return model_str

    def _run_async(self, coro):
        def _runner():
            loop = asyncio.new_event_loop()
            asyncio.set_event_loop(loop)
            try:
                return loop.run_until_complete(coro)
            finally:
                loop.close()

        return self._executor.submit(_runner).result()

    def list_models(self):
        async def _worker():
            if self.client is None:
                self.client = GeminiClient(self.psid, self.psidts, proxy=None)
                await self.client.init(timeout=60, auto_close=False, auto_refresh=True)

            found = []
            try:
                for m in self.client.list_models():
                    name = getattr(m, "model_name", str(m))
                    if name not in found:
                        found.append(name)
            except Exception:
                pass

            for m in Model:
                if m.name not in found:
                    found.append(m.name)
            return found

        return self._run_async(_worker())

    def set_model(self, model_name: str):
        self.model = model_name.strip()
        self.create_session(title=f"Gemini [{self.model}]")

    def create_session(self, title=None) -> str:
        model_obj = self._resolve_model_obj(self.model)

        async def _worker():
            if self.client is None:
                self.client = GeminiClient(self.psid, self.psidts, proxy=None)
                await self.client.init(timeout=60, auto_close=False, auto_refresh=True)
            self.chat = self.client.start_chat(model=model_obj)
            return f"gemini-{self.model}"

        self.session_id = self._run_async(_worker())
        self.current_title = title or f"Gemini [{self.model}]"
        return self.session_id

    def ask(self, prompt_text: str, files=None) -> str:
        if self.chat is None:
            self.create_session()

        final_prompt = prompt_text
        if self.search_hint:
            final_prompt = f"@Google Search {prompt_text}"

        async def _worker():
            response = await self.chat.send_message(final_prompt, files=files or None)
            thoughts = getattr(response, "thoughts", None)
            if thoughts and self.show_thoughts:
                print(f"\033[90m[Gemini thinking]\n{thoughts}\033[0m\n")
            return response.text or ""

        print(f"[Gemini ({self.model}) thinking...]")
        text = self._run_async(_worker())
        print(text)
        return text

    def close(self):
        self._executor.shutdown(wait=False)