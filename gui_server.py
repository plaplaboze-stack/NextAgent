# -*- coding: utf-8 -*-
"""NextAgent Liquid Glass GUI Server (FastAPI + WebSocket + Static SPA)."""
import asyncio
import json
import mimetypes
import os
import socket
import threading
import time
import urllib.parse
from pathlib import Path
from typing import Any, Dict, List, Optional

import fastapi
from fastapi import FastAPI, File, Form, HTTPException, Query, UploadFile, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, HTMLResponse, JSONResponse, Response
import uvicorn

import run_agent as ra
from dsk.agent_tools import (
    _cp_index_path,
    _load_cp_index,
    checkpoint_create,
    checkpoint_list,
    checkpoint_restore,
    git_commit,
    git_diff,
    git_log,
    git_status,
    grep_files,
    todo_get,
    todo_set,
    todo_update,
    web_fetch,
)

PROJECT_ROOT = Path(__file__).resolve().parent
PUBLIC_DIR = PROJECT_ROOT / "liquid-glass-main" / ".output" / "public"


def _ws_dir(mgr, ws: str = "shared") -> str:
    if ws == "1":
        os.makedirs(ra.SPLIT_DIR_1, exist_ok=True)
        return ra.SPLIT_DIR_1
    if ws == "2":
        os.makedirs(ra.SPLIT_DIR_2, exist_ok=True)
        return ra.SPLIT_DIR_2
    if mgr is not None:
        return mgr.get_work_dir(1)
    return ra.SHARED_DIR


def _safe_under(base_dir: str, rel_or_abs: str) -> Optional[str]:
    if not rel_or_abs:
        return None
    base_abs = os.path.abspath(base_dir)
    cand = rel_or_abs if os.path.isabs(rel_or_abs) else os.path.join(base_abs, rel_or_abs)
    cand = os.path.normpath(os.path.abspath(cand))
    try:
        if os.path.commonpath([base_abs, cand]) == base_abs:
            return cand
    except ValueError:
        pass
    # Also allow paths inside PROJECT_ROOT (e.g., workspace_1 / workspace_2 / workspace)
    root_abs = str(PROJECT_ROOT)
    try:
        if os.path.commonpath([root_abs, cand]) == root_abs:
            return cand
    except ValueError:
        pass
    return None


def _resolve_image_paths(mgr, raw_paths: Optional[List[str]]) -> List[str]:
    out = []
    if not raw_paths:
        return out
    for raw in raw_paths:
        s = (raw or "").strip().strip("'\"")
        if not s:
            continue
        p = _safe_under(ra.SHARED_DIR, s)
        if p and os.path.exists(p) and os.path.isfile(p):
            out.append(p)
            continue
        if mgr is not None:
            for aid in (1, 2):
                p2 = _safe_under(mgr.get_work_dir(aid), s)
                if p2 and os.path.exists(p2) and os.path.isfile(p2):
                    out.append(p2)
                    break
    return out


def build_state(mgr) -> dict:
    agents = {}
    for aid in (1, 2):
        eng = mgr.engines[aid]
        bot = mgr.peek_bot(aid)
        st = dict(mgr.status[aid])
        acc = mgr.get_account(aid)
        with mgr.inject_lock:
            q_len = len(mgr.inject_queue[aid])
        is_ds = eng == "deepseek"
        model_name = getattr(bot, "model", None)
        if is_ds and bot is not None:
            model_name = "deepseek-reasoner (R1 Thinking)" if getattr(bot, "thinking_enabled", True) else "deepseek-chat (V3/Flash)"
        elif eng == "hydrogen":
            model_name = "AI Studio (Chrome)"
        agents[str(aid)] = {
            "id": aid,
            "engine": eng,
            "account_id": getattr(bot, "account_id", None) or acc["id"],
            "account_label": acc["label"],
            "busy": bool(st.get("busy")),
            "step": int(st.get("step") or 0),
            "task": st.get("task") or "",
            "last_reason": st.get("last_reason") or "Ready",
            "work_dir": mgr.get_work_dir(aid),
            "work_dir_name": os.path.basename(mgr.get_work_dir(aid)),
            "session_id": getattr(bot, "session_id", None) if bot else None,
            "current_title": getattr(bot, "current_title", "(not started)") if bot else "(not started)",
            "is_loaded_history": bool(getattr(bot, "is_loaded_history", False)) if bot else False,
            "model": model_name or eng,
            "thinking_enabled": bool(getattr(bot, "thinking_enabled", True)) if bot else True,
            "show_thoughts": bool(getattr(bot, "show_thoughts", True)) if bot else True,
            "search_enabled": bool(getattr(bot, "search_enabled", getattr(bot, "search_hint", False))) if bot else False,
            "inject_queue_len": q_len,
            "has_token": bool(getattr(bot, "token", "")) if (bot and is_ds) else (True if not is_ds else False),
        }

    with mgr.board.lock:
        board_data = {
            "claims": [{"agent_id": aid, "text": txt} for aid, txt in mgr.board.claims],
            "events": list(mgr.board.events),
            "file_owners": dict(mgr.board.file_owners),
            "done_flags": {"1": bool(mgr.board.done_flags[1]), "2": bool(mgr.board.done_flags[2])},
            "inboxes": {"1": len(mgr.board.inboxes[1]), "2": len(mgr.board.inboxes[2])},
            "total_msgs_sent": {"1": int(mgr.board.total_msgs_sent[1]), "2": int(mgr.board.total_msgs_sent[2])},
        }

    with ra.READ_CACHE_LOCK:
        cache_entries = len(ra.READ_CACHE)
    stats_copy = dict(ra.STATS)
    reads = stats_copy.get("reads", 0)
    hits = stats_copy.get("read_cache_hits", 0)
    stats_copy["cache_entries"] = cache_entries
    stats_copy["cache_hit_pct"] = round((100.0 * hits / reads), 1) if reads else 0.0

    return {
        "agents": agents,
        "accounts": [
            {
                "id": a["id"],
                "label": a["label"],
                "cookies": os.path.basename(a["cookies"]),
                "profile": os.path.basename(a["profile"]),
                "exhausted": a["id"] in (getattr(mgr, "_exhausted_accounts", set()) or set()),
            }
            for a in mgr.accounts
        ],
        "team_mode": bool(mgr.team_mode),
        "split_ws": bool(mgr.split_ws),
        "board": board_data,
        "config": {
            "run_timeout_sec": ra.RUN_TIMEOUT_SEC,
            "auto_vision_max": ra.AUTO_VISION_MAX,
            "custom_sys_prompt": ra.get_custom_system_prompt(),
            "shared_dir": ra.SHARED_DIR,
            "split_dir_1": ra.SPLIT_DIR_1,
            "split_dir_2": ra.SPLIT_DIR_2,
            "auto_refresh_enabled": bool(getattr(mgr, "auto_refresh_enabled", False)),
            "auto_refresh_interval": float(getattr(mgr, "auto_refresh_interval", 0) or 0),
            "auto_switch_enabled": bool(getattr(mgr, "auto_switch_enabled", False)),
            "exhausted_accounts": sorted(getattr(mgr, "_exhausted_accounts", set()) or set()),
            "agent_context_interval": int(ra.AGENT_CONTEXT_INTERVAL),
        },
        "stats": stats_copy,
        "capabilities": {
            "has_gemini": ra.HAS_GEMINI,
            "gemini_err": ra.GEMINI_ERR,
            "has_aistudio": ra.HAS_AISTUDIO,
            "aistudio_err": ra.AISTUDIO_ERR,
            "has_mss": ra.HAS_MSS,
            "has_pil": ra.HAS_IMAGEGRAB,
        },
    }


def _execute_slash_command(mgr, raw_input: str, pending_images: Optional[List[str]] = None) -> dict:
    raw = (raw_input or "").strip()
    low = raw.lower()
    imgs = list(pending_images or [])
    out_lines: List[str] = []

    def say(msg: str):
        out_lines.append(msg)
        ra.safe_print(msg)

    if low in ("/help", "/?"):
        say("Commands: /team on|off, /dual <task> [|| <task2>], /a1 <task>, /a2 <task>, /msg <text>, /stop, /status, /accounts, /a1_account, /a2_account, /token, /token2, /a1_engine, /a2_engine, /ws shared|split, /hydrogen, /gemini, /deepseek, /models, /model, /think on|off, /show on|off, /search on|off, /timeout <sec>, /autovision <0-4>, /autotoken on|off|now|<sec>, /autoswitch on|off|reset, /autocontext <steps>, /context [id], /stats, /cacheclear, /chats, /open <n>, /open2 <n>, /new, /rename <t>, /del [n], /sys [text|clear], /file <path>, /img <path>")
        return {"ok": True, "output": "\n".join(out_lines)}

    if low.startswith("/team"):
        _, _, t_arg = raw.partition(" ")
        mgr.team_mode = ra.parse_toggle(t_arg, mgr.team_mode)
        say(f"[2-agent team mode]: {'ON (A1 briefs A2 and they collaborate)' if mgr.team_mode else 'OFF (A1 works alone)'}")
    elif low.startswith("/dual"):
        _, _, d_arg = raw.partition(" ")
        d_arg = d_arg.strip()
        if not d_arg:
            return {"ok": False, "output": "Usage: /dual <shared task> OR /dual <task 1> || <task 2>"}
        if "||" in d_arg:
            t1, _, t2 = d_arg.partition("||")
            t1, t2 = t1.strip(), t2.strip()
            if not t1 or not t2:
                return {"ok": False, "output": "Provide both tasks around ||"}
            mgr.start_background(1, t1, pending_images=imgs, stagger_sec=0.0, coop_mode=False)
            mgr.start_background(2, t2, stagger_sec=1.5, coop_mode=False)
            say(f"[DUAL INDEPENDENT] Agent 1 ({mgr.engines[1]}) || Agent 2 ({mgr.engines[2]}) started.")
        else:
            mgr.start_collaborative(d_arg, pending_images=imgs)
            say("[TEAM START] Collaborative dual task started.")
    elif low.startswith("/a1 "):
        task_part = raw.partition(" ")[2].strip()
        if not task_part:
            return {"ok": False, "output": "Provide task text after /a1"}
        if mgr.status[1]["busy"]:
            mgr.queue_user_message(1, task_part)
            say("[Injected message to running Agent 1 - delivered at next step]")
        else:
            mgr.start_background(1, task_part, pending_images=imgs)
            say(f"[Agent 1 ({mgr.engines[1]}) started in background]")
    elif low.startswith("/a2 "):
        task_part = raw.partition(" ")[2].strip()
        if not task_part:
            return {"ok": False, "output": "Provide task text after /a2"}
        if mgr.status[2]["busy"]:
            mgr.queue_user_message(2, task_part)
            say("[Injected message to running Agent 2 - delivered at next step]")
        else:
            mgr.start_background(2, task_part, pending_images=imgs)
            say(f"[Agent 2 ({mgr.engines[2]}) started in background]")
    elif low == "/accounts":
        exh = getattr(mgr, "_exhausted_accounts", set()) or set()
        for i, a in enumerate(mgr.accounts, 1):
            used = []
            if mgr.account_idx[1] == i - 1:
                used.append("A1")
            if mgr.account_idx[2] == i - 1:
                used.append("A2")
            mark = f" [used by {'+'.join(used)}]" if used else ""
            ex_mark = " [EXHAUSTED]" if a.get("id") in exh else ""
            say(f"  {i}. {a['id']} ({a['label']}){mark}{ex_mark}")
        say(f"[Accounts] total: {len(mgr.accounts)} | auto-switch: {'ON' if getattr(mgr, 'auto_switch_enabled', False) else 'OFF'} | exhausted: {len(exh)}")
    elif low.startswith("/a1_account") or low.startswith("/a2_account"):
        aid = 1 if low.startswith("/a1_account") else 2
        acc_arg = raw.partition(" ")[2].strip()
        if not acc_arg:
            cur = mgr.get_account(aid)
            say(f"[Agent {aid}] Current account: {cur['id']} ({cur['label']})")
        else:
            acc = mgr.set_account(aid, acc_arg)
            say(f"[Agent {aid}] Account set: {acc['id']} ({acc['label']})")
    elif low.startswith("/a1_engine") or low.startswith("/a2_engine"):
        aid = 1 if low.startswith("/a1_engine") else 2
        e_arg = raw.partition(" ")[2].strip()
        mgr.set_engine(aid, e_arg)
        say(f"[Agent {aid}] Engine set: {mgr.engines[aid].upper()}")
    elif low in ("/hydrogen", "/aistudio"):
        mgr.set_engine(1, "hydrogen")
        say("[Agent 1] Switched to: AI STUDIO (Hydrogen)")
    elif low == "/gemini":
        mgr.set_engine(1, "gemini")
        say(f"[Agent 1] Switched to: GEMINI | Model: {mgr.get_bot(1).model}")
    elif low == "/deepseek":
        mgr.set_engine(1, "deepseek")
        say("[Agent 1] Switched to: DEEPSEEK")
    elif low.startswith("/ws"):
        w_arg = raw.partition(" ")[2].strip().lower()
        if w_arg == "split":
            mgr.split_ws = True
            os.makedirs(ra.SPLIT_DIR_1, exist_ok=True)
            os.makedirs(ra.SPLIT_DIR_2, exist_ok=True)
            say(f"[Workspace] SPLIT mode: A1 -> {ra.SPLIT_DIR_1} | A2 -> {ra.SPLIT_DIR_2}")
        elif w_arg == "shared":
            mgr.split_ws = False
            say(f"[Workspace] SHARED mode: {ra.SHARED_DIR}")
        else:
            say(f"[Workspace] Current mode: {'SPLIT' if mgr.split_ws else 'SHARED'}")
    elif low == "/status":
        for aid in (1, 2):
            st = mgr.status[aid]
            b = mgr.peek_bot(aid)
            ctitle = getattr(b, "current_title", "(not started)") if b else "(not started)"
            stan = f"WORKING (step {st['step']}, task: '{st['task']}...')" if st["busy"] else f"IDLE ({st['last_reason']})"
            say(f"Agent {aid} [{mgr.engines[aid].upper()} | '{ctitle}']: {stan}")
    elif low == "/stop":
        mgr.stop_events[1].set()
        mgr.stop_events[2].set()
        mgr.board.initial_ready.set()
        mgr.board.wake_events[1].set()
        mgr.board.wake_events[2].set()
        say("[Sent STOP signal to both background agents]")
    elif low.startswith("/msg "):
        mtext = raw.partition(" ")[2].strip()
        if not mtext:
            return {"ok": False, "output": "Usage: /msg <text>"}
        q = []
        for aid in (1, 2):
            if mgr.status[aid]["busy"]:
                mgr.queue_user_message(aid, mtext)
                q.append(aid)
        if q:
            say(f"[Injected message to running agent(s) {q} - delivered at next step]")
        else:
            return {"ok": False, "output": "No agent is running."}
    elif low in ("/token", "/refresh", "/token1", "/token2", "/refresh2") or low.startswith(("/token ", "/refresh ", "/token2 ", "/refresh2 ")):
        aid = 2 if "2" in low.split()[0] else 1
        acc = mgr.get_account(aid)
        def _bg_tok():
            ra.safe_print(f"[Token] Refreshing DeepSeek token via browser for {acc['id']} ({acc['label']})...")
            try:
                _db = mgr.bots.get(f"deepseek_{aid}")
                _old_tok = getattr(_db, "token", "") or ""
                nt = ra._refresh_tok(interactive=True, login_timeout=300, headless=False, cookies_file=acc["cookies"], profile_dir=acc["profile"], force_relogin=bool(_old_tok), ignore_token=_old_tok)
            except Exception as exc:
                ra.safe_print(f"[Token] Error: {exc}")
                nt = ""
            if nt:
                if mgr.engines[aid] == "deepseek":
                    b = mgr.peek_bot(aid)
                    if b is not None and getattr(b, "account_id", None) == acc["id"]:
                        b.set_token(nt)
                if aid == 1 and acc["id"] == "acc1":
                    ra._update_token(nt)
                ra.safe_print(f"[Token] Saved for {acc['id']} (length: {len(nt)}).")
                ra.emit_event("toast", {"level": "success", "title": f"Token refreshed ({acc['id']})", "description": f"Length: {len(nt)}"})
            else:
                ra.safe_print(f"[Token] Failed to refresh for {acc['id']}.")
                ra.emit_event("toast", {"level": "error", "title": f"Token refresh failed ({acc['id']})"})
        threading.Thread(target=_bg_tok, daemon=True).start()
        say(f"[Token] Browser token refresh started for {acc['id']} ({acc['label']})...")
    elif low.startswith("/autotoken"):
        a_arg = raw.partition(" ")[2].strip().lower()
        if a_arg in ("on", "off"):
            mgr.auto_refresh_enabled = (a_arg == "on")
            say(f"[AutoToken] Background auto-refresh: {'ON' if mgr.auto_refresh_enabled else 'OFF'}")
        elif a_arg == "now":
            say("[AutoToken] Checking tokens now...")
            def _bg_tick():
                try:
                    res = mgr.auto_refresh_tick()
                    for k, v in res.items():
                        ra.safe_print(f"[AutoToken] {k}: {v}")
                except Exception as exc:
                    ra.safe_print(f"[AutoToken] Error: {exc}")
            threading.Thread(target=_bg_tick, daemon=True).start()
        elif a_arg:
            try:
                iv = float(a_arg)
                if iv < 30:
                    return {"ok": False, "output": "Minimum interval is 30 seconds."}
                mgr.auto_refresh_interval = iv
                say(f"[AutoToken] Interval set to {int(iv)}s.")
            except ValueError:
                return {"ok": False, "output": "Usage: /autotoken on|off|now|<seconds>"}
        else:
            say(f"[AutoToken] enabled={mgr.auto_refresh_enabled}, interval={int(mgr.auto_refresh_interval)}s")
    elif low.startswith("/autoswitch"):
        a_arg = raw.partition(" ")[2].strip().lower()
        if a_arg == "on":
            mgr.auto_switch_enabled = True
            say("[AutoSwitch] ON")
        elif a_arg == "off":
            mgr.auto_switch_enabled = False
            say("[AutoSwitch] OFF")
        elif a_arg == "reset":
            mgr.reset_account_rotation()
            say("[AutoSwitch] Exhausted-account list cleared.")
        else:
            exh = ", ".join(sorted(getattr(mgr, "_exhausted_accounts", set()) or set())) or "(none)"
            say(f"[AutoSwitch] enabled={mgr.auto_switch_enabled}, exhausted={exh}")
    elif low.startswith("/autocontext"):
        a_arg = raw.partition(" ")[2].strip()
        if not a_arg:
            say(f"[AutoContext] interval={ra.AGENT_CONTEXT_INTERVAL} steps (max {ra.AGENT_CONTEXT_MAX_CHARS} chars)")
        else:
            try:
                v = int(a_arg)
                ra.AGENT_CONTEXT_INTERVAL = max(0, v)
                say(f"[AutoContext] interval set to {ra.AGENT_CONTEXT_INTERVAL} steps")
            except ValueError:
                return {"ok": False, "output": "Usage: /autocontext <steps>  (0 = off)"}
    elif low.startswith("/context"):
        c_arg = raw.partition(" ")[2].strip()
        aid = 2 if c_arg == "2" else 1
        wd = mgr.get_work_dir(aid)
        txt = ra._read_agent_ctx(wd, aid)
        p = ra._agent_ctx_path(wd, aid)
        if txt:
            say(f"[Context A{aid}] {p}\n" + "-" * 40 + "\n" + txt)
        else:
            say(f"[Context A{aid}] (empty) - will be written every {ra.AGENT_CONTEXT_INTERVAL} steps at {p}")
    elif low.startswith("/timeout"):
        t_arg = raw.partition(" ")[2].strip()
        if not t_arg:
            say(f"[RUN command timeout]: {ra.RUN_TIMEOUT_SEC}s")
        else:
            new_t = int(t_arg)
            if not (5 <= new_t <= 3600):
                return {"ok": False, "output": "Allowed range: 5-3600 seconds."}
            ra.RUN_TIMEOUT_SEC = new_t
            say(f"[RUN command timeout] set to {ra.RUN_TIMEOUT_SEC}s")
    elif low.startswith("/autovision"):
        t_arg = raw.partition(" ")[2].strip()
        if not t_arg:
            say(f"[Auto-Vision]: {ra.AUTO_VISION_MAX} image(s)")
        else:
            n = int(t_arg)
            if not (0 <= n <= 4):
                return {"ok": False, "output": "Allowed range: 0-4."}
            ra.AUTO_VISION_MAX = n
            say(f"[Auto-Vision] set to {ra.AUTO_VISION_MAX} image(s)")
    elif low == "/stats":
        s = ra.STATS
        pct = (100.0 * s["read_cache_hits"] / s["reads"]) if s["reads"] else 0.0
        say(f"Reads: {s['reads']} | Cache hits: {s['read_cache_hits']} ({pct:.1f}%) | Chars: {s['chars_sent']} | Cmds: {s['cmds']} | Patches: {s['patches']} | Files: {s['files_written']}")
    elif low in ("/cacheclear", "/clearcache", "/cache", "/flushcache"):
        with ra.READ_CACHE_LOCK:
            ra.READ_CACHE.clear()
        say("[Read cache] cleared.")
    elif low == "/models":
        b = mgr.get_bot(1)
        models = b.list_models()
        for idx, m in enumerate(models, 1):
            say(f"  {idx}. {m}")
    elif low.startswith("/model"):
        m_arg = raw.partition(" ")[2].strip()
        if mgr.engines[1] == "hydrogen":
            say("[Info] In AI Studio change the model in Chrome.")
        else:
            b = mgr.get_bot(1)
            if not m_arg:
                say(f"Current model: {getattr(b, 'model', mgr.engines[1])}")
            else:
                if m_arg.isdigit():
                    ms = b.list_models()
                    idx = int(m_arg) - 1
                    if 0 <= idx < len(ms):
                        m_arg = ms[idx]
                if mgr.engines[1] == "gemini":
                    b.set_model(m_arg)
                    mgr.first_turn[1] = True
                    say(f"[Gemini] Model changed to: {b.model}")
                else:
                    if "r1" in m_arg.lower() or "reasoner" in m_arg.lower():
                        b.thinking_enabled = True
                        say("[DeepSeek] Mode: deepseek-reasoner (Thinking ON)")
                    else:
                        b.thinking_enabled = False
                        say("[DeepSeek] Mode: deepseek-chat (Thinking OFF)")
    elif low.startswith("/think"):
        b = mgr.get_bot(1)
        t_arg = raw.partition(" ")[2].strip()
        if mgr.engines[1] == "deepseek":
            b.thinking_enabled = ra.parse_toggle(t_arg, b.thinking_enabled)
            say(f"[DeepSeek] Thinking: {'ON' if b.thinking_enabled else 'OFF'}")
        elif mgr.engines[1] == "gemini":
            cur_think = ("pro" in b.model.lower() or "thinking" in b.model.lower())
            want = ra.parse_toggle(t_arg, cur_think)
            new_m = "BASIC_PRO" if want else "BASIC_FLASH"
            b.set_model(new_m)
            mgr.first_turn[1] = True
            say(f"[Gemini] Thinking: {'ON' if want else 'OFF'} ({new_m})")
    elif low.startswith("/show"):
        b = mgr.get_bot(1)
        s_arg = raw.partition(" ")[2].strip()
        b.show_thoughts = ra.parse_toggle(s_arg, b.show_thoughts)
        say(f"[Show thoughts]: {'ON' if b.show_thoughts else 'OFF'}")
    elif low.startswith("/search"):
        b = mgr.get_bot(1)
        s_arg = raw.partition(" ")[2].strip()
        if mgr.engines[1] == "deepseek":
            b.search_enabled = ra.parse_toggle(s_arg, b.search_enabled)
            say(f"[DeepSeek] Web search: {'ON' if b.search_enabled else 'OFF'}")
        elif mgr.engines[1] == "gemini":
            b.search_hint = ra.parse_toggle(s_arg, b.search_hint)
            say(f"[Gemini] @Google Search: {'ON' if b.search_hint else 'OFF'}")
    elif low in ("/chats", "/list", "/menu"):
        b = mgr.get_bot(1)
        if not isinstance(b, ra.DeepSeekBot):
            say("[Info] Chat list is available only for DeepSeek.")
        else:
            sessions = b.list_sessions()
            for i, s in enumerate(sessions, 1):
                mark = " [*ACTIVE*]" if s["id"] == b.session_id else ""
                say(f"{i:2d}. {s['title'][:45]} ({ra.fmt_time(s['updated_at'])}){mark}")
    elif low.startswith("/open2"):
        arg = raw.partition(" ")[2].strip()
        b1 = mgr.get_bot(1)
        b2 = mgr.get_bot(2)
        if not isinstance(b2, ra.DeepSeekBot):
            return {"ok": False, "output": "/open2 requires DeepSeek on Agent 2"}
        if not b2.cached_sessions:
            b2.cached_sessions = b1.list_sessions() if isinstance(b1, ra.DeepSeekBot) else b2.list_sessions()
        idx = int(arg) - 1 if arg.isdigit() else -1
        if 0 <= idx < len(b2.cached_sessions):
            target = b2.cached_sessions[idx]
            ok, n_msgs, _ = b2.open_session(target["id"], target["title"])
            if ok:
                mgr.first_turn[2] = False
                say(f"[Agent 2 loaded chat #{arg}]: '{target['title']}' ({n_msgs} messages)")
    elif low.startswith("/open"):
        arg = raw.partition(" ")[2].strip()
        b = mgr.get_bot(1)
        if not isinstance(b, ra.DeepSeekBot):
            return {"ok": False, "output": "/open requires DeepSeek on Agent 1"}
        if not b.cached_sessions:
            b.list_sessions()
        idx = int(arg) - 1 if arg.isdigit() else -1
        if 0 <= idx < len(b.cached_sessions):
            target = b.cached_sessions[idx]
            ok, n_msgs, _ = b.open_session(target["id"], target["title"])
            if ok:
                mgr.first_turn[1] = (n_msgs == 0)
                say(f"[Agent 1 loaded chat #{arg}]: '{target['title']}' ({n_msgs} messages)")
    elif low == "/new":
        b = mgr.get_bot(1)
        b.create_session()
        mgr.first_turn[1] = True
        mgr.team_introduced[1] = False
        say("[Created new chat for Agent 1]")
    elif low.startswith("/rename"):
        b = mgr.get_bot(1)
        title_arg = raw.partition(" ")[2].strip()
        if isinstance(b, ra.DeepSeekBot) and title_arg:
            b.rename_session(b.session_id, title_arg)
            say(f"[Title changed to]: {title_arg}")
    elif low.startswith("/del"):
        b = mgr.get_bot(1)
        del_arg = raw.partition(" ")[2].strip()
        if isinstance(b, ra.DeepSeekBot):
            target_sid = b.session_id
            if del_arg.isdigit() and b.cached_sessions:
                idx = int(del_arg) - 1
                if 0 <= idx < len(b.cached_sessions):
                    target_sid = b.cached_sessions[idx]["id"]
            b.delete_session(target_sid)
            say("[Chat deleted]")
    elif low.startswith("/sys"):
        sys_arg = raw.partition(" ")[2].strip()
        if not sys_arg:
            act = ra.get_custom_system_prompt()
            say(f"[Current System Prompt]:\n{act if act else '(none)'}")
        elif sys_arg.lower() == "clear":
            ra.set_custom_system_prompt("")
            say("[System Prompt cleared]")
        else:
            ra.set_custom_system_prompt(sys_arg)
            say(f"[System Prompt saved]: {sys_arg}")
    elif low.startswith("/file"):
        fpath = raw.partition(" ")[2].strip().strip("'\"")
        safe_p = _safe_under(str(PROJECT_ROOT), fpath)
        if not safe_p or not os.path.exists(safe_p):
            return {"ok": False, "output": f"File not found in C:\\agent: {fpath}"}
        with open(safe_p, "r", encoding="utf-8", errors="replace") as f:
            txt = f.read().strip()
        if mgr.team_mode:
            mgr.start_collaborative(txt, pending_images=imgs)
        else:
            mgr.start_background(1, txt, pending_images=imgs, parallel_mode=False)
        say(f"[Loaded and started task from {fpath} ({len(txt)} chars)]")
    else:
        return {"ok": False, "output": f"Unknown command: {raw}"}

    return {"ok": True, "output": "\n".join(out_lines)}


def create_app(mgr) -> FastAPI:
    app = FastAPI(title="NextAgent Liquid Glass GUI API")
    app.add_middleware(
        CORSMiddleware,
        allow_origins=["*"],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    ws_clients: set[WebSocket] = set()
    ws_lock = threading.Lock()
    loop_holder: Dict[str, Optional[asyncio.AbstractEventLoop]] = {"loop": None}

    async def _broadcast(payload: dict):
        msg = json.dumps(payload, ensure_ascii=False, default=str)
        with ws_lock:
            clients = list(ws_clients)
        dead = []
        for ws in clients:
            try:
                await ws.send_text(msg)
            except Exception:
                dead.append(ws)
        if dead:
            with ws_lock:
                for ws in dead:
                    ws_clients.discard(ws)

    def _on_agent_event(ev: dict):
        lp = loop_holder["loop"]
        if lp is None or lp.is_closed():
            return
        try:
            asyncio.run_coroutine_threadsafe(_broadcast(ev), lp)
            if ev.get("kind") in ("step_start", "agent_done", "team_board", "tool_event"):
                asyncio.run_coroutine_threadsafe(
                    _broadcast({"kind": "state_sync", "ts": time.time(), "state": build_state(mgr)}),
                    lp,
                )
        except Exception:
            pass

    @app.on_event("startup")
    async def _startup():
        loop_holder["loop"] = asyncio.get_running_loop()
        ra.register_event_listener(_on_agent_event)

    @app.on_event("shutdown")
    async def _shutdown():
        ra.unregister_event_listener(_on_agent_event)

    @app.websocket("/ws")
    async def ws_endpoint(websocket: WebSocket):
        await websocket.accept()
        with ws_lock:
            ws_clients.add(websocket)
        try:
            init_payload = {
                "kind": "init",
                "ts": time.time(),
                "state": build_state(mgr),
                "history": ra.get_event_history(250),
            }
            await websocket.send_text(json.dumps(init_payload, ensure_ascii=False, default=str))
            while True:
                data = await websocket.receive_text()
                if data == "ping":
                    await websocket.send_text('{"kind":"pong"}')
        except WebSocketDisconnect:
            pass
        except Exception:
            pass
        finally:
            with ws_lock:
                ws_clients.discard(websocket)

    @app.get("/api/state")
    def api_state():
        return build_state(mgr)

    def _sync_push():
        lp = loop_holder["loop"]
        if lp and not lp.is_closed():
            asyncio.run_coroutine_threadsafe(
                _broadcast({"kind": "state_sync", "ts": time.time(), "state": build_state(mgr)}),
                lp,
            )

    @app.post("/api/task")
    def api_task(body: dict):
        mode = (body.get("mode") or "auto").strip().lower()
        text = (body.get("text") or "").strip()
        task2 = (body.get("task2") or "").strip()
        target_agent = int(body.get("target_agent") or 1)
        imgs = _resolve_image_paths(mgr, body.get("images") or [])

        if not text:
            raise HTTPException(status_code=400, detail="Empty prompt/task")

        if text.startswith("/") and mode in ("auto", "solo", "team"):
            try:
                res = _execute_slash_command(mgr, text, pending_images=imgs)
                _sync_push()
                return {**res, "state": build_state(mgr)}
            except Exception as e:
                raise HTTPException(status_code=400, detail=str(e))

        if mode == "inject":
            queued = []
            targets = (1, 2) if target_agent == 0 else (target_agent,)
            for aid in targets:
                if mgr.status[aid]["busy"]:
                    mgr.queue_user_message(aid, text)
                    queued.append(aid)
            if not queued:
                raise HTTPException(status_code=400, detail="Target agent(s) are not currently busy")
            ra.safe_print(f"[Injected message to running agent(s) {queued} - delivered at next step]")
            _sync_push()
            return {"ok": True, "injected": queued, "state": build_state(mgr)}

        if mode == "auto":
            any_busy = mgr.status[1]["busy"] or mgr.status[2]["busy"]
            if any_busy:
                queued = []
                for aid in (1, 2):
                    if mgr.status[aid]["busy"]:
                        mgr.queue_user_message(aid, text)
                        queued.append(aid)
                ra.safe_print(f"[Injected message to running agent(s) {queued} - delivered at next step]")
                _sync_push()
                return {"ok": True, "injected": queued, "state": build_state(mgr)}
            mode = "team" if mgr.team_mode else "solo"

        if mode == "dual":
            if task2 or "||" in text:
                if not task2 and "||" in text:
                    t1, _, t2 = text.partition("||")
                    t1, t2 = t1.strip(), t2.strip()
                else:
                    t1, t2 = text, task2
                if not t1 or not t2:
                    raise HTTPException(status_code=400, detail="Both tasks are required for dual split run")
                mgr.start_background(1, t1, pending_images=imgs, stagger_sec=0.0, coop_mode=False)
                mgr.start_background(2, t2, stagger_sec=1.5, coop_mode=False)
            else:
                mgr.start_collaborative(text, pending_images=imgs)
        elif mode == "team":
            mgr.start_collaborative(text, pending_images=imgs)
        elif mode == "a1":
            if mgr.status[1]["busy"]:
                mgr.queue_user_message(1, text)
            else:
                mgr.start_background(1, text, pending_images=imgs, parallel_mode=False)
        elif mode == "a2":
            if mgr.status[2]["busy"]:
                mgr.queue_user_message(2, text)
            else:
                mgr.start_background(2, text, pending_images=imgs, parallel_mode=True)
        else:
            mgr.start_background(1, text, pending_images=imgs, parallel_mode=False)

        _sync_push()
        return {"ok": True, "mode": mode, "state": build_state(mgr)}

    @app.post("/api/command")
    def api_command(body: dict):
        cmd = (body.get("command") or "").strip()
        imgs = _resolve_image_paths(mgr, body.get("images") or [])
        if not cmd:
            raise HTTPException(status_code=400, detail="Empty command")
        try:
            res = _execute_slash_command(mgr, cmd, pending_images=imgs)
            _sync_push()
            return {**res, "state": build_state(mgr)}
        except Exception as e:
            raise HTTPException(status_code=400, detail=str(e))

    @app.post("/api/stop")
    def api_stop(body: dict = None):
        aid = int((body or {}).get("agent_id") or 0)
        if aid in (0, 1):
            mgr.stop_events[1].set()
        if aid in (0, 2):
            mgr.stop_events[2].set()
        mgr.board.initial_ready.set()
        mgr.board.wake_events[1].set()
        mgr.board.wake_events[2].set()
        ra.safe_print("[Sent STOP signal to background agent(s)]")
        _sync_push()
        return {"ok": True, "state": build_state(mgr)}

    @app.post("/api/engine")
    def api_engine(body: dict):
        aid = int(body.get("agent_id") or 1)
        eng = (body.get("engine") or "").strip().lower()
        try:
            mgr.set_engine(aid, eng)
            ra.safe_print(f"[Agent {aid}] Engine set: {mgr.engines[aid].upper()}")
            _sync_push()
            return {"ok": True, "state": build_state(mgr)}
        except Exception as e:
            raise HTTPException(status_code=400, detail=str(e))

    @app.post("/api/accounts/add")
    def api_accounts_add(body: dict):
        try:
            label = (body.get("label") or "").strip()
            aid = (body.get("id") or "").strip()
            acc = mgr.add_account(label=label, account_id=aid)
            _sync_push()
            return {"ok": True, "account": acc, "state": build_state(mgr)}
        except Exception as e:
            raise HTTPException(status_code=400, detail=str(e))

    @app.post("/api/accounts/remove")
    def api_accounts_remove(body: dict):
        try:
            aid = (body.get("id") or "").strip()
            ok = mgr.remove_account(aid)
            if not ok:
                raise HTTPException(status_code=400, detail="Cannot remove account")
            _sync_push()
            return {"ok": True, "state": build_state(mgr)}
        except HTTPException:
            raise
        except Exception as e:
            raise HTTPException(status_code=400, detail=str(e))

    @app.post("/api/accounts/reload")
    def api_accounts_reload(body: dict):
        try:
            mgr.reload_accounts()
            _sync_push()
            return {"ok": True, "state": build_state(mgr)}
        except Exception as e:
            raise HTTPException(status_code=400, detail=str(e))

    @app.post("/api/account")
    def api_account(body: dict):
        aid = int(body.get("agent_id") or 1)
        acc_id = (body.get("account_id") or "").strip()
        try:
            acc = mgr.set_account(aid, acc_id)
            ra.safe_print(f"[Agent {aid}] Account set: {acc['id']} ({acc['label']})")
            _sync_push()
            return {"ok": True, "state": build_state(mgr)}
        except Exception as e:
            raise HTTPException(status_code=400, detail=str(e))

    @app.post("/api/token/refresh")
    def api_token_refresh(body: dict):
        aid = int(body.get("agent_id") or 1)
        acc = mgr.get_account(aid)
        def _worker():
            ra.safe_print(f"[Token] Refreshing DeepSeek token via browser for {acc['id']} ({acc['label']})...")
            try:
                _db = mgr.bots.get(f"deepseek_{aid}")
                _old_tok = getattr(_db, "token", "") or ""
                nt = ra._refresh_tok(interactive=True, login_timeout=300, headless=False, cookies_file=acc["cookies"], profile_dir=acc["profile"], force_relogin=bool(_old_tok), ignore_token=_old_tok)
            except Exception as exc:
                ra.safe_print(f"[Token] Refresh error: {exc}")
                nt = ""
            if nt:
                for k_aid in (1, 2):
                    if mgr.get_account(k_aid)["id"] == acc["id"]:
                        db = mgr.bots.get(f"deepseek_{k_aid}")
                        if db is not None:
                            db.set_token(nt)
                if aid == 1 and acc["id"] == "acc1":
                    ra._update_token(nt)
                ra.safe_print(f"[Token] Saved for {acc['id']} (length: {len(nt)}).")
                ra.emit_event("toast", {"level": "success", "title": f"Token refreshed ({acc['id']})", "description": f"Length: {len(nt)} chars"})
            else:
                ra.safe_print(f"[Token] Failed to refresh for {acc['id']}.")
                ra.emit_event("toast", {"level": "error", "title": f"Token refresh failed ({acc['id']})"})
            _sync_push()

        threading.Thread(target=_worker, daemon=True, name=f"TokenRefresh-{aid}").start()
        return {"ok": True, "message": f"Browser login opened for {acc['id']}"}

    @app.post("/api/context")
    def api_context(body: dict):
        try:
            if "steps" in body:
                ra.AGENT_CONTEXT_INTERVAL = max(0, int(body["steps"]))
            _sync_push()
            return {"ok": True, "state": build_state(mgr)}
        except Exception as e:
            raise HTTPException(status_code=400, detail=str(e))

    @app.post("/api/autoswitch")
    def api_autoswitch(body: dict):
        try:
            if "enabled" in body:
                mgr.auto_switch_enabled = bool(body["enabled"])
            if body.get("reset"):
                mgr.reset_account_rotation()
            _sync_push()
            return {"ok": True, "state": build_state(mgr)}
        except Exception as e:
            raise HTTPException(status_code=400, detail=str(e))

    @app.post("/api/autotoken")
    def api_autotoken(body: dict):
        try:
            if "enabled" in body:
                mgr.auto_refresh_enabled = bool(body["enabled"])
            if "interval" in body:
                mgr.auto_refresh_interval = max(30.0, float(body["interval"]))
            if body.get("now"):
                def _tick():
                    try:
                        res = mgr.auto_refresh_tick()
                        ra.safe_print(f"[AutoToken] {res}")
                    except Exception as exc:
                        ra.safe_print(f"[AutoToken] Error: {exc}")
                    _sync_push()
                threading.Thread(target=_tick, daemon=True).start()
            _sync_push()
            return {"ok": True, "state": build_state(mgr)}
        except Exception as e:
            raise HTTPException(status_code=400, detail=str(e))

    @app.post("/api/settings")
    def api_settings(body: dict):
        if "team_mode" in body:
            mgr.team_mode = bool(body["team_mode"])
        if "split_ws" in body:
            mgr.split_ws = bool(body["split_ws"])
            if mgr.split_ws:
                os.makedirs(ra.SPLIT_DIR_1, exist_ok=True)
                os.makedirs(ra.SPLIT_DIR_2, exist_ok=True)
        if "run_timeout_sec" in body:
            val = int(body["run_timeout_sec"])
            if not (5 <= val <= 3600):
                raise HTTPException(status_code=400, detail="Timeout must be 5-3600s")
            ra.RUN_TIMEOUT_SEC = val
        if "auto_vision_max" in body:
            val = int(body["auto_vision_max"])
            if not (0 <= val <= 4):
                raise HTTPException(status_code=400, detail="Auto-Vision must be 0-4")
            ra.AUTO_VISION_MAX = val
        if "custom_sys_prompt" in body:
            txt = (body["custom_sys_prompt"] or "").strip()
            ra.set_custom_system_prompt(txt)

        aid = int(body.get("agent_id") or 1)
        if any(k in body for k in ("thinking_enabled", "show_thoughts", "search_enabled", "model")):
            b = mgr.get_bot(aid)
            if "thinking_enabled" in body:
                want = bool(body["thinking_enabled"])
                if mgr.engines[aid] == "deepseek":
                    b.thinking_enabled = want
                elif mgr.engines[aid] == "gemini":
                    b.set_model("BASIC_PRO" if want else "BASIC_FLASH")
                    mgr.first_turn[aid] = True
            if "show_thoughts" in body:
                b.show_thoughts = bool(body["show_thoughts"])
            if "search_enabled" in body:
                want_s = bool(body["search_enabled"])
                if mgr.engines[aid] == "deepseek":
                    b.search_enabled = want_s
                elif mgr.engines[aid] == "gemini":
                    b.search_hint = want_s
            if "model" in body and body["model"]:
                m_arg = str(body["model"]).strip()
                if mgr.engines[aid] == "gemini":
                    b.set_model(m_arg)
                    mgr.first_turn[aid] = True
                elif mgr.engines[aid] == "deepseek":
                    b.thinking_enabled = ("r1" in m_arg.lower() or "reasoner" in m_arg.lower())

        _sync_push()
        return {"ok": True, "state": build_state(mgr)}

    @app.post("/api/cache/clear")
    def api_cache_clear():
        with ra.READ_CACHE_LOCK:
            ra.READ_CACHE.clear()
        ra.safe_print("[Read cache] cleared.")
        _sync_push()
        return {"ok": True, "state": build_state(mgr)}

    @app.get("/api/models")
    def api_models(agent_id: int = Query(1)):
        try:
            b = mgr.get_bot(agent_id)
            return {"ok": True, "engine": mgr.engines[agent_id], "models": b.list_models()}
        except Exception as e:
            return {"ok": False, "engine": mgr.engines[agent_id], "models": [], "error": str(e)}

    @app.get("/api/chats")
    def api_chats(agent_id: int = Query(1)):
        if mgr.engines.get(agent_id) != "deepseek":
            return {"ok": False, "error": "Historia czatów jest dostępna tylko dla silnika DeepSeek.", "chats": []}
        b = mgr.bots.get(f"deepseek_{agent_id}")
        if b is None:
            return {"ok": False, "error": "Brak zainicjalizowanego bota DeepSeek.", "chats": []}
        if not getattr(b, "token", ""):
            return {
                "ok": False,
                "needs_token": True,
                "error": f"Brak tokena DeepSeek dla konta {b.account_id} ({b.account_label}). Kliknij przycisk Token, aby zalogować się w przeglądarce.",
                "chats": [],
            }
        try:
            sessions = b.list_sessions()
            out = [
                {
                    "id": s["id"],
                    "title": s["title"],
                    "updated_at": s["updated_at"],
                    "updated_fmt": ra.fmt_time(s["updated_at"]),
                    "active": s["id"] == b.session_id,
                }
                for s in sessions
            ]
            return {"ok": True, "active_session_id": b.session_id, "chats": out}
        except Exception as e:
            err_s = str(e)
            needs_tok = "40003" in err_s or "401" in err_s or "INVALID_TOKEN" in err_s
            msg = (
                f"Token DeepSeek wygasł dla konta {b.account_id} ({b.account_label}). Kliknij Token, aby odświeżyć."
                if needs_tok
                else err_s
            )
            return {"ok": False, "needs_token": needs_tok, "error": msg, "chats": []}

    @app.post("/api/chats/open")
    def api_chats_open(body: dict):
        aid = int(body.get("agent_id") or 1)
        sid = (body.get("session_id") or "").strip()
        title = body.get("title") or "(loaded chat)"
        if mgr.engines.get(aid) != "deepseek":
            raise HTTPException(status_code=400, detail="Only DeepSeek engine supports loading chats")
        b = mgr.bots.get(f"deepseek_{aid}")
        if b is None:
            raise HTTPException(status_code=400, detail="DeepSeek bot not initialized")
        ok, n_msgs, prev = b.open_session(sid, title)
        if not ok:
            raise HTTPException(status_code=400, detail="Failed to open chat")
        mgr.first_turn[aid] = (n_msgs == 0) if aid == 1 else False
        ra.safe_print(f"[Agent {aid} loaded chat]: '{title}' ({n_msgs} messages)")
        _sync_push()
        return {"ok": True, "messages": n_msgs, "preview": prev, "state": build_state(mgr)}

    @app.post("/api/chats/new")
    def api_chats_new(body: dict):
        aid = int(body.get("agent_id") or 1)
        b = mgr.bots.get(f"deepseek_{aid}") if mgr.engines.get(aid) == "deepseek" else mgr.get_bot(aid)
        try:
            sid = b.create_session()
        except Exception as e:
            raise HTTPException(status_code=400, detail=str(e))
        mgr.first_turn[aid] = True
        mgr.team_introduced[aid] = False
        ra.safe_print(f"[Created new chat for Agent {aid}]")
        _sync_push()
        return {"ok": True, "session_id": sid, "state": build_state(mgr)}

    @app.post("/api/chats/rename")
    def api_chats_rename(body: dict):
        aid = int(body.get("agent_id") or 1)
        sid = (body.get("session_id") or "").strip()
        title = (body.get("title") or "").strip()
        b = mgr.get_bot(aid)
        if not isinstance(b, ra.DeepSeekBot):
            raise HTTPException(status_code=400, detail="Only DeepSeek supports renaming")
        b.rename_session(sid or b.session_id, title)
        _sync_push()
        return {"ok": True, "state": build_state(mgr)}

    @app.post("/api/chats/delete")
    def api_chats_delete(body: dict):
        aid = int(body.get("agent_id") or 1)
        sid = (body.get("session_id") or "").strip()
        b = mgr.get_bot(aid)
        if not isinstance(b, ra.DeepSeekBot):
            raise HTTPException(status_code=400, detail="Only DeepSeek supports deleting")
        b.delete_session(sid or b.session_id)
        _sync_push()
        return {"ok": True, "state": build_state(mgr)}

    @app.get("/api/workspace/files")
    def api_workspace_files(ws: str = Query("shared")):
        wdir = _ws_dir(mgr, ws)
        items = []
        skip_dirs = {"__pycache__", ".git", "node_modules", "venv", "venv312", ".agent_checkpoints"}
        with mgr.board.lock:
            owners = dict(mgr.board.file_owners)
        try:
            for root, dirs, fnames in os.walk(wdir):
                dirs[:] = sorted([d for d in dirs if d not in skip_dirs and not d.startswith(".bak")])
                for fn in sorted(fnames):
                    full = os.path.join(root, fn)
                    rel = os.path.relpath(full, wdir).replace("\\", "/")
                    try:
                        st = os.stat(full)
                        items.append({
                            "path": rel,
                            "size": st.st_size,
                            "mtime": st.st_mtime,
                            "is_image": fn.lower().endswith(ra.IMAGE_EXTS),
                            "owner": owners.get(rel.replace("/", os.sep)) or owners.get(rel),
                        })
                    except Exception:
                        pass
        except Exception as e:
            return {"ok": False, "work_dir": wdir, "files": [], "error": str(e)}
        return {"ok": True, "work_dir": wdir, "files": items[:500]}

    @app.get("/api/workspace/file")
    def api_workspace_file(path: str = Query(...), ws: str = Query("shared"), raw: int = Query(0)):
        wdir = _ws_dir(mgr, ws)
        full = _safe_under(wdir, path)
        if not full or not os.path.exists(full) or not os.path.isfile(full):
            raise HTTPException(status_code=404, detail="File not found")
        if raw or full.lower().endswith(ra.IMAGE_EXTS):
            ctype = mimetypes.guess_type(full)[0] or "application/octet-stream"
            return FileResponse(full, media_type=ctype)
        try:
            sz = os.path.getsize(full)
            with open(full, "r", encoding="utf-8", errors="replace") as f:
                content = f.read(200_000)
            return {"ok": True, "path": path, "size": sz, "truncated": sz > 200_000, "content": content}
        except Exception as e:
            raise HTTPException(status_code=500, detail=str(e))

    @app.post("/api/upload")
    async def api_upload(file: UploadFile = File(...), kind: str = Form("image"), ws: str = Form("shared")):
        wdir = _ws_dir(mgr, ws)
        safe_name = os.path.basename(file.filename or f"upload_{int(time.time())}.bin")
        data = await file.read()
        if kind == "task":
            text = data.decode("utf-8", errors="replace")
            return {"ok": True, "kind": "task", "filename": safe_name, "text": text}
        up_dir = os.path.join(wdir, ".agent_uploads")
        os.makedirs(up_dir, exist_ok=True)
        dest = os.path.join(up_dir, f"{int(time.time())}_{safe_name}")
        with open(dest, "wb") as f:
            f.write(data)
        rel = os.path.relpath(dest, wdir).replace("\\", "/")
        return {"ok": True, "kind": "image", "filename": safe_name, "path": dest, "rel_path": rel}

    @app.get("/api/tools/todo")
    def api_todo_get(ws: str = Query("shared")):
        wdir = _ws_dir(mgr, ws)
        todo_path = os.path.join(wdir, ".agent_todos.json")
        items = []
        if os.path.exists(todo_path):
            try:
                with open(todo_path, "r", encoding="utf-8") as f:
                    items = json.load(f)
            except Exception:
                items = []
        return {"ok": True, "items": items, "text": todo_get(wdir)}

    @app.post("/api/tools/todo")
    def api_todo_post(body: dict):
        wdir = _ws_dir(mgr, body.get("ws") or "shared")
        action = body.get("action") or "set"
        if action == "toggle":
            idx = int(body.get("index") or 1)
            done = bool(body.get("done"))
            out = todo_update(wdir, idx, done)
        else:
            items = body.get("items") or []
            out = todo_set(wdir, [str(x).strip() for x in items if str(x).strip()])
        return {"ok": True, "output": out, **api_todo_get(body.get("ws") or "shared")}

    @app.get("/api/tools/checkpoints")
    def api_cp_get(ws: str = Query("shared")):
        wdir = _ws_dir(mgr, ws)
        idx = _load_cp_index(wdir)
        return {"ok": True, "checkpoints": list(reversed(idx)), "text": checkpoint_list(wdir)}

    @app.post("/api/tools/checkpoints")
    def api_cp_post(body: dict):
        wdir = _ws_dir(mgr, body.get("ws") or "shared")
        action = body.get("action") or "create"
        if action == "restore":
            out = checkpoint_restore(wdir, body.get("id") or "")
        else:
            out = checkpoint_create(wdir, label=body.get("label") or "")
        ra.safe_print(f"[CHECKPOINT] {out}")
        return {"ok": True, "output": out, "checkpoints": list(reversed(_load_cp_index(wdir)))}

    @app.get("/api/tools/git")
    def api_git_get(ws: str = Query("shared"), include_diff: int = Query(0)):
        wdir = _ws_dir(mgr, ws)
        if not os.path.isdir(os.path.join(wdir, ".git")):
            return {
                "ok": True,
                "status": "--- GIT STATUS ---\n(no .git repository in this workspace)",
                "log": "",
                "diff": "",
            }
        return {
            "ok": True,
            "status": git_status(wdir),
            "log": git_log(wdir, n=15),
            "diff": git_diff(wdir, staged=False) if include_diff else "",
        }

    @app.post("/api/tools/git/commit")
    def api_git_commit(body: dict):
        wdir = _ws_dir(mgr, body.get("ws") or "shared")
        msg = (body.get("message") or "").strip()
        out = git_commit(wdir, msg)
        return {"ok": True, "output": out}

    @app.post("/api/tools/grep")
    def api_grep(body: dict):
        wdir = _ws_dir(mgr, body.get("ws") or "shared")
        pat = (body.get("pattern") or "").strip()
        ext = (body.get("extensions") or "").strip()
        icase = bool(body.get("ignore_case", True))
        literal = bool(body.get("literal", False))
        out = grep_files(pat, wdir, max_results=60, extensions=ext, ignore_case=icase, literal=literal)
        return {"ok": True, "output": out}

    @app.post("/api/tools/web")
    def api_web(body: dict):
        url = (body.get("url") or "").strip()
        out = web_fetch(url)
        return {"ok": True, "output": out}

    # --- Static Liquid Glass UI serving ---
    @app.get("/{full_path:path}")
    def serve_spa(full_path: str):
        if full_path.startswith("api/") or full_path == "ws":
            raise HTTPException(status_code=404, detail="Not found")
        if not PUBLIC_DIR.exists():
            return HTMLResponse(
                "<html><body style='font-family:sans-serif;padding:2rem'>"
                "<h2>Liquid Glass GUI build not found</h2>"
                "<p>Run <code>pnpm exec vite build</code> inside <code>C:\\agent\\liquid-glass-main</code>.</p>"
                "</body></html>",
                status_code=503,
            )

        clean = full_path.strip("/")
        candidates = []
        if not clean:
            candidates.append(PUBLIC_DIR / "index.html")
        else:
            candidates.append(PUBLIC_DIR / clean)
            candidates.append(PUBLIC_DIR / f"{clean}.html")
            candidates.append(PUBLIC_DIR / clean / "index.html")

        for cand in candidates:
            try:
                resolved = cand.resolve()
                if str(resolved).startswith(str(PUBLIC_DIR.resolve())) and resolved.is_file():
                    headers = {"Cache-Control": "no-cache"} if resolved.suffix == ".html" else {}
                    return FileResponse(resolved, headers=headers)
            except Exception:
                pass

        # SPA fallback
        agent_html = PUBLIC_DIR / "agent.html"
        index_html = PUBLIC_DIR / "index.html"
        fallback = agent_html if (clean.startswith("agent") and agent_html.exists()) else index_html
        if fallback.exists():
            return FileResponse(fallback, headers={"Cache-Control": "no-cache"})
        raise HTTPException(status_code=404, detail="Not found")

    return app


def _pick_free_port(host: str, preferred: int) -> int:
    for p in range(preferred, preferred + 20):
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
            try:
                s.bind((host, p))
                return p
            except OSError:
                continue
    return preferred


def start_server_thread(mgr, host: str = "127.0.0.1", port: int = 8765) -> int:
    actual_port = _pick_free_port(host, port)
    app = create_app(mgr)
    config = uvicorn.Config(app, host=host, port=actual_port, log_level="warning", access_log=False)
    server = uvicorn.Server(config)

    t = threading.Thread(target=server.run, daemon=True, name="NextAgentGUIServer")
    t.start()

    # Wait briefly until listening
    deadline = time.time() + 5.0
    while time.time() < deadline:
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
            if s.connect_ex((host, actual_port)) == 0:
                break
        time.sleep(0.05)

    return actual_port
