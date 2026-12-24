# NextAgent

> Autonomous, multi-agent AI engineer for Windows — with auto-vision, token cache,
> checkpoints (undo), Git integration, grep, TODO planning and web-fetch.

NextAgent is an evolution of a simple DeepSeek wrapper: **two AI agents working in parallel
collaboratively on one project**, with switchable engines (DeepSeek, Google Gemini Web,
Google AI Studio "Hydrogen") and a full set of engineering tools inspired by
Antigravity CLI / Claude Code.

## Features

### Multi-agent
- **Team mode** (`/team on`, `/dual <task>`) — Agent 1 (Leader) and Agent 2 (Partner) work in parallel
- **Two DeepSeek accounts at once** — Agent 1 and Agent 2 each have their own token, cookies and
  Chrome profile (`dsk/accounts.json`: `acc1` + `acc2`). Run both agents on two different DeepSeek
  accounts in one shared workspace (`/accounts`, `/a1_account <id>`, `/a2_account <id>`, `/token`, `/token2`).
- Shared board (`TeamBoard`): claims (`[[CLAIM]]`), messages (`[[MSG]]`), partner inbox
- Shared or separate workspace (`/ws shared|split`)
- Exchange of results and fixes between agents (Agent 2 cannot finish without a `[[MSG]]` report)
- **Live message injection** — you can send a message to a running agent at any time:
  just type plain text (or `/msg <text>`, or `/a1`/`/a2` while busy). The agent receives
  `[USER MESSAGE - injected while you were working]` at its next step — no need to wait for `[[DONE]]`.
- **All modes run in background** — solo, team (`/team`, `/dual`) and `/a1`/`/a2` never block the
  console, so you can type at any moment (even while the agent is thinking or running commands).
  The program waits until you press Enter, then delivers your message together with the command
  results in the next prompt.
- **Only `[[DONE]]` finishes the run** — an empty response, a network error, a reply with no tool tags
  or a malformed/unclosed tool block never silently ends the loop. The agent always gets a prompt
  back (error / "no tool used" / "malformed block" + your injected message) and keeps going until
  `[[DONE]]` (with a retry cap on hard failures).

### AI engines (switchable at runtime)
- **DeepSeek** (`/deepseek`) — via private API (WebAssembly PoW, SSE streaming, thinking, web search)
- **Gemini Web** (`/gemini`) — via `gemini-webapi` (cookies)
- **Google AI Studio "Hydrogen"** (`/hydrogen`) — via Playwright (real Chrome browser, visible thinking)

### Engineering tools (tags `[[...]]`)
| Tool | Syntax | Description |
|---|---|---|
| **FILE** | `[[FILE:file.ext]]...[[END_FILE]]` | Write/overwrite a file |
| **READ** | `[[READ:file]]` or `[[READ:file:10-50]]` | Read a file / line range (with cache) |
| **GREP** | `[[GREP:pattern\|ext=.py\|literal\|-i\|max=100]]` | Regex search in files |
| **RUN** | `[[RUN]]command[[END_RUN]]` | Run a CMD command (configurable timeout) |
| **GIT** | `[[GIT:status]]`, `[[GIT:diff]]`, `[[GIT:log 20]]`, `[[GIT:commit msg]]` | Git integration |
| **CHECKPOINT** | `[[CHECKPOINT:create label]]`, `[[CHECKPOINT:list]]`, `[[CHECKPOINT:restore]]` | Undo (file snapshot) |
| **TODO** | `[[TODO:item1 \| item2]]`, `[[TODO:]]`, `[[TODO:done 2]]` | Task plan |
| **WEB** | `[[WEB:https://...]]` | Fetch page text (curl_cffi + certifi) |
| **SCREENSHOT** | `[[SCREENSHOT:name.png]]` | Desktop screenshot (mss/pillow) |
| **INSPECT** | `[[INSPECT:name.png]]` | Image preview (auto-vision) |
| **MSG / CLAIM** | `[[MSG]]...[[END_MSG]]`, `[[CLAIM:...]]` | Team communication |
| **DONE** | `[[DONE]]` (separate line) | Finish the task |

### Token savings
- **Read cache** (`READ_CACHE`): re-reading an unchanged file → `CACHE HIT` instead of content
- **Automatic cache invalidation** on `mtime`/`size` change
- **Session stats** (`/stats`) — reads, cache hits, chars, commands
- **Auto-vision** with configurable limit (`/autovision 0-4`)

### DeepSeek token management
- **Single source of truth**: `dsk/cookies.json` (field `token`) — no hardcoded token in code
- **Multi-account**: `dsk/accounts.json` lists accounts; each account has its own `cookies` file
  (e.g. `dsk/cookies_acc2.json`) and `profile` dir (e.g. `dsk/deepseek_profile_acc2`).
  Agent 1 uses `acc1`, Agent 2 uses `acc2` by default — two separate DeepSeek accounts in one workspace.
- **Auto-refresh** on `40003 INVALID_TOKEN` / HTTP 401:
  opens Chrome with a persistent profile (`dsk/deepseek_profile`), reads `localStorage.userToken`, saves and retries
- **Auto-login**: when the session expired, the window stays open — after manual login the token is detected automatically
- `/token` command (alias `/refresh`) to refresh manually

### Resilience
- Cloudflare detection + auto-bypass (`dsk/bypass.py`, `dsk/server.py`)
- Retry with cooldown (DeepSeek: 3 attempts, 10s anti-bot slot)
- RUN command timeout (`/timeout <sec>`, default 90s)
- `KeyboardInterrupt` / `/stop` handling in team mode

## Installation

```bash
git clone https://github.com/plaplaboze-stack/NextAgent.git
cd NextAgent
pip install -r requirements.txt
playwright install chromium
```

## DeepSeek token configuration

The DeepSeek token is **not** kept in code. The source of truth is `dsk/cookies.json`:

```json
{
    "token": "YOUR_TOKEN",
    "cookies": { "as-waf-token": "...", "smidV2": "..." },
    "user_agent": "Mozilla/5.0 ..."
}
```

Options:
1. **First run**: run `/token` in the agent console — Chrome opens,
   log in to `chat.deepseek.com`, the token is detected and saved automatically.
2. **Manually**: paste the token into the `"token"` field in `dsk/cookies.json`.
3. **Environment variable**: `set DEEPSEEK_TOKEN=...` (fallback).

> The token expires when you log out of chat.deepseek.com — NextAgent will detect it
> (code 40003 / HTTP 401) and refresh the token via the browser automatically.

## Usage

### Liquid Glass GUI (default)
```bash
python run_agent.py
# or double-click:
start_gui.bat
```
First-time frontend build:
```bash
cd liquid-glass-main
pnpm install
pnpm build
```
Options:
- `python run_agent.py --gui-only` — run GUI server without console loop
- `python run_agent.py --port 8765 --no-open` — custom port without auto-opening browser
- `python run_agent.py --cli` — classic CMD-only mode

### Classic CMD mode
```bash
python run_agent.py --cli
```

### Console commands

```
--- TWO-AGENT COLLABORATION ---
/accounts               - list DeepSeek accounts (dsk/accounts.json)
/a1_account <id|nr>     - assign DeepSeek account to Agent 1
/a2_account <id|nr>     - assign DeepSeek account to Agent 2
/token, /token2         - refresh DeepSeek token via browser (A1 / A2 account)
/team on|off            - team mode
/dual <task>            - both agents get the same task
/dual <task1> || <task2> - separate tasks for A1 and A2
/a1 <task>              - assign task to Agent 1 in background (or inject if busy)
/a2 <task>              - assign task to Agent 2 in background (or inject if busy)
/a1_engine <engine>     - deepseek | gemini | hydrogen
/a2_engine <engine>     - deepseek | gemini | hydrogen
/ws split | shared      - common or separate workspace
/status                 - state of both agents
/stop                   - stop background agents
/msg <text>             - inject a message into running agent(s) at any time

--- ENGINES AND MODELS ---
/hydrogen, /aistudio    - A1 to Google AI Studio (Hydrogen)
/gemini                 - A1 to Gemini Web
/deepseek               - A1 to DeepSeek
/models                 - list models
/model <name|nr>        - change A1 model
/think on|off           - thinking mode
/show on|off            - show thinking trace
/search on|off          - live web search

--- TOOLS / OPTIMIZATION ---
/timeout <sec>          - RUN command timeout (default 90s)
/autovision <0-4>       - how many fresh images auto-attach after RUN
/stats                  - session stats (cache, chars, commands)
/cacheclear             - clear read cache
/token, /refresh        - refresh DeepSeek token via browser

--- CHAT MANAGER ---
/new                    - new A1 chat
/rename <title>         - rename chat
/del [number]           - delete chat
/chats                  - list old chats
/open <number>          - load chat into A1
/open2 <number>         - load chat into A2

--- INPUT AND SYSTEM PROMPT ---
/paste, /multi          - paste multiple lines (/end)
/file <path>            - load task from file
/img <path>             - attach image
/sys [text|clear]       - System Prompt
/help                   - help
exit                    - exit
```

> **Tip:** while an agent is running you don't have to wait for `[[DONE]]` —
> just type plain text and it will be injected into the running agent at its next step.

## Project structure

```
NextAgent/
├── run_agent.py           # main agent (loop, tools, TeamBoard, engines)
├── aistudio_bot.py        # Google AI Studio "Hydrogen" bot (Playwright)
├── gemini_bot.py          # Gemini Web bot (gemini-webapi)
├── dsk/
│   ├── api.py             # DeepSeek API (PoW, SSE, chat)
│   ├── pow.py             # proof-of-work solving (wasmtime)
│   ├── accounts.py        # multi-account config (accounts.json)
│   ├── accounts.json      # DeepSeek accounts (cookies + profile per account)
│   ├── token_manager.py   # token management + auto-refresh via browser
│   ├── agent_tools.py     # GREP/GIT/CHECKPOINT/TODO/WEB
│   ├── bypass.py          # Cloudflare bypass (starts server)
│   ├── server.py          # FastAPI + DrissionPage to get cf_clearance
│   ├── CloudflareBypasser.py
│   └── wasm/              # WebAssembly PoW
├── test_cache.py          # regression test for read cache
├── test_token.py          # regression test for token
├── requirements.txt
└── .gitignore             # ignores secrets, profiles, workspace
```

## Tests

```bash
python test_cache.py    # read cache (CACHE HIT, invalidation)
python test_token.py    # token load/save from cookies.json
```

## Security

`.gitignore` blocks committing:
- `dsk/cookies.json`, `gemini_cookies.json`, `aistudio_storage.json`
- browser profiles (`aistudio_profile/`, `deepseek_profile/`)
- `system.txt`, workspace, logs

**Never commit tokens or cookies.**

## License

MIT — see `LICENSE`.

## Acknowledgements

Based on [deepseek4free](https://github.com/xtekky/deepseek4free) (reverse-engineered DeepSeek API).
