# Aurum Signal Trading Desk

Build a futuristic, ultra-premium, institutional-grade Crypto & Gold AI Trading Terminal desktop web app called "Trading Desk AI (MEXC & Gold)" with a realistic Futures-style Paper Trading Engine (supporting Leverage, Margin, Liquidation Price, Fees, TP/SL, and Live P&L).

### Visual Design & Aesthetic
- Ultra-sleek dark obsidian glassmorphism theme (#05070e background, subtle cyan #22d3ee and gold #f5b841 ambient glow, crisp 1px translucent borders rgba(255,255,255,0.08), backdrop-blur).
- Typography: Inter / Space Grotesk for UI, JetBrains Mono with tabular-nums for all prices, percentages, leverage, P&L, and order tickets.
- Emerald (#10b981) for LONG / positive P&L, Crimson (#f43f5e) for SHORT / negative P&L, Gold (#f5b841) for Gold assets (PAXGUSDT, XAUTUSDT, GC=F).
- Responsive multi-panel layout with smooth micro-animations and zero clutter.

### Backend Integration (Configurable Base URL, default http://127.0.0.1:8765)
Connect all panels cleanly to a local FastAPI backend (and include realistic mock fallback data if backend is offline so preview works in Lovable):
- `GET /api/market/ticker` (BTCUSDT, ETHUSDT, SOLUSDT, PAXGUSDT, XAUTUSDT, GC=F)
- `GET /api/health/ai` (Active AI status pill: provider & model)
- `POST /api/chat/stream` (SSE streaming AI Copilot)
- `POST /api/voice/stt` & `POST /api/voice/tts` (Voice mic + read aloud)
- `POST /api/scanner/run` & `GET /api/scanner/latest` (Whole-market MEXC + Gold LONG & SHORT scanner)
- `GET /api/paper/status`, `POST /api/paper/open`, `POST /api/paper/open-batch`, `POST /api/paper/close/{id}`, `POST /api/paper/reset`
- `GET/POST/DELETE /api/alerts` & `GET/POST /api/settings`

### Core Views & Features

1. **Top Command Bar**
   - Brand logo + "MEXC & GOLD · AI TERMINAL"
   - Live scrolling ticker pills (Symbol, Live Price, 24h % badge)
   - AI Health Status Pill (`🟢 NVIDIA / Gemini OK`), Total Paper Equity Pill (`$500.00 +1.03%`), Auto-Voice Toggle, Alerts Bell, Settings Gear.

2. **Left Navigation Rail**
   - Views switcher:
     1) **AI Copilot** (Chat + Voice + Quick Strategy Buttons)
     2) **Trading Panel** (Whole-Market Scanner with Select & Execute)
     3) **Paper Exchange** (Full Realistic Futures Paper Trading Terminal)
     4) **Alerts & Logs**
   - Active AI Stack status badges (Kronos, Time Machine 60d, Last30Days, Crypto Regime, TradingAgents, OpenMarket).
   - Recent chat sessions list.

3. **View 1: AI Copilot (Chat + Voice)**
   - Streaming markdown responses with styled LONG/SHORT entry tables, copy button, and "Read Aloud" button.
   - Quick-action cards ("Scan Entire MEXC & Open Best Paper", "Top Long & Short Now", "Crypto Regime Check", "30-Day Sentiment").
   - Floating glass composer dock with Language selector (RO / EN / Auto), animated pulsing Microphone button, and Send button.

4. **View 2: Interactive Trading Panel (Scanner -> Multi-Select Execution)**
   - Filter tabs: `All`, `LONG 🟢`, `SHORT 🔴`, plus "Scan MEXC (~45 Coins + Gold)" button.
   - Each opportunity card shows: Checkbox, `LONG`/`SHORT` badge, Symbol, AI Score (0–10), Kronos 12h probability, 60-day Time Machine win rate, 24h change, and editable inputs:
     - **Margin ($)**
     - **Leverage (`1x` to `50x` selector/slider)**
     - **Stop-Loss** & **Take-Profit**
     - Auto-calculated **Position Size (`Margin × Leverage`)**, **R:R Ratio**, and **Est. Liquidation Price**
   - Row buttons: `Copy Ticket` and `Open on MEXC` (copies ticket + opens MEXC Spot/Futures URL).
   - Bottom sticky bar: Total Selected Count, Total Margin Used, "Split Available Margin Equally" button, and primary CTA **"Open Selected on Paper"**.

5. **View 3: Realistic Paper Trading Exchange (MEXC Futures-Style Simulator)**
   - **Account Metrics Strip**: Total Equity ($), Available Margin ($), Used Margin ($), Unrealized P&L ($ & ROE%), Realized P&L ($), Win Rate (%), Max Drawdown (%).
   - **Live Candlestick / Equity Curve Chart** (interactive chart area using Recharts or Lightweight Charts style) + **Manual Order Ticket** on the right:
     - Symbol selector (BTCUSDT, ETHUSDT, SOLUSDT, PAXGUSDT, etc.)
     - **Isolated / Cross** toggle + **Leverage Slider (`1x`, `2x`, `5x`, `10x`, `20x`, `50x`)**
     - **Market / Limit** order tabs
     - **Margin ($)** input + quick percentage buttons (`25%`, `50%`, `75%`, `100%`)
     - **Take-Profit** & **Stop-Loss** inputs (with live % gain/loss preview)
     - Live calculated **Notional Value**, **Est. Liquidation Price**, **Est. Trading Fee (0.02% Maker / 0.06% Taker)**
     - Dual action buttons: **Open LONG (Green)** and **Open SHORT (Red)**.
   - **Open Positions Table**:
     - Symbol, Side + Leverage badge (e.g. `LONG 10x`), Margin ($), Size ($ / Qty), Entry Price, Live Mark Price, **Est. Liq Price**, TP / SL (with quick Edit button), Unrealized P&L ($ & **ROE %**), Fees, and **Close 50% / Close 100%** buttons.
   - **Order & Trade History Tabs**: Closed trades with exact Entry, Exit, Leverage, Fees paid, Realized P&L, Exit Reason (`TP_HIT`, `SL_HIT`, `LIQUIDATED`, `MANUAL`), plus "Reset Account ($500)" modal.

6. **Settings & Alerts Modals**
   - Masked API key manager (`Google Gemini`, `NVIDIA NIM`, `Anthropic`, `OpenAI`, `DeepSeek`) where keys are never displayed back once saved.
   - Risk rules (`Starting Balance`, `Default Leverage`, `Max Risk/Trade %`, `Daily Loss Limit`).
   - Price Alerts manager + Morning Brief schedule + Test macOS Notification button.

Ensure every interactive state (leverage math, ROE%, liquidation price formula for Long & Short, fees, margin locking, TP/SL triggers) works smoothly in the client preview as well as against the FastAPI endpoints.

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/cb83f73b-d19c-4249-a832-f650c0e1e5a1).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
