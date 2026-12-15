# NextAgent

> Autonomiczny, wieloagentowy inżynier AI dla Windows — z auto-vision, cache tokenów,
> checkpointami (undo), integracją Git, grep, TODO-planem i web-fetch.

NextAgent to ewolucja prostego wrappera na DeepSeek: **dwa agenty AI pracujące równolegle
współdzielnie nad jednym projektem**, z możliwością przełączania silników (DeepSeek,
Google Gemini Web, Google AI Studio "Hydrogen") i pełnym zestawem narzędzi inżynierskich
wzorowanych na Antigravity CLI / Claude Code.

## ✨ Funkcje

### 🤖 Multi-agent
- **Tryb zespołowy** (`/team on`, `/dual <zadanie>`) — Agent 1 (Lider) i Agent 2 (Partner) pracują równolegle
- Wspólna tablica (`TeamBoard`): rezerwacje (`[[CLAIM]]`), wiadomości (`[[MSG]]`), inbox partnera
- Wspólny lub osobny workspace (`/ws shared|split`)
- Wymiana wyników i poprawek między agentami (Agent 2 nie zakończy pracy bez raportu `[[MSG]]`)

### 🧠 Silniki AI (przełączalne w locie)
- **DeepSeek** (`/deepseek`) — przez prywatne API (PoW WebAssembly, SSE streaming, thinking, web search)
- **Gemini Web** (`/gemini`) — przez `gemini-webapi` (cookies)
- **Google AI Studio "Hydrogen"** (`/hydrogen`) — przez Playwright (realna przeglądarka Chrome, myślenie widoczne)

### 🛠️ Narzędzia inżynierskie (tagi `[[...]]`)
| Narzędzie | Składnia | Opis |
|---|---|---|
| **FILE** | `[[FILE:plik.ext]]...
