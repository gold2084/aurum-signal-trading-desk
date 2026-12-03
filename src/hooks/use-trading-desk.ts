import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import { backendRequest, streamChat } from "@/lib/backend";
import { copilotReply, createOpportunities, INITIAL_MARKETS, WELCOME_MESSAGE } from "@/lib/mock-data";
import {
  accountMetrics,
  assertRiskLimits,
  closePosition,
  createAccount,
  MAKER_FEE,
  openPosition,
  updateAccountMarks,
} from "@/lib/trading-engine";
import type {
  ChatMessage,
  DeskSettings,
  LogEntry,
  Market,
  OpenOrderInput,
  Opportunity,
  PaperAccount,
  PendingOrder,
  PriceAlert,
  Side,
} from "@/lib/trading-types";

const DEFAULT_SETTINGS: DeskSettings = {
  baseUrl: "http://127.0.0.1:8765",
  startingBalance: 500,
  defaultLeverage: 10,
  maxRisk: 2,
  dailyLossLimit: 10,
  morningBrief: "08:30",
  autoVoice: false,
  configuredKeys: {},
};

const ACCOUNT_KEY = "trading-desk-paper-v1";
const SETTINGS_KEY = "trading-desk-settings-v1";
const ALERTS_KEY = "trading-desk-alerts-v1";

function makeId(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function useTradingDesk() {
  const [markets, setMarkets] = useState<Market[]>(INITIAL_MARKETS);
  const [account, setAccount] = useState<PaperAccount>(() => createAccount(500));
  const [settings, setSettings] = useState<DeskSettings>(DEFAULT_SETTINGS);
  const [alerts, setAlerts] = useState<PriceAlert[]>([]);
  const [opportunities, setOpportunities] = useState<Opportunity[]>(() => createOpportunities(INITIAL_MARKETS));
  const [messages, setMessages] = useState<ChatMessage[]>([WELCOME_MESSAGE]);
  const [logs, setLogs] = useState<LogEntry[]>([
    { id: "boot-1", type: "SYSTEM", message: "Paper exchange initialized with $500.00 virtual equity", time: Date.now() },
    { id: "boot-2", type: "AI", message: "Six analytical models ready · offline market simulation active", time: Date.now() },
  ]);
  const [backendStatus, setBackendStatus] = useState<"checking" | "online" | "offline">("checking");
  const [aiHealth, setAiHealth] = useState({ provider: "NVIDIA", model: "Gemini", detail: "Simulation" });
  const [scanning, setScanning] = useState(false);
  const [sending, setSending] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const previousTradeId = useRef<string | undefined>(undefined);

  const addLog = useCallback((type: LogEntry["type"], message: string) => {
    setLogs((current) => [{ id: makeId("log"), type, message, time: Date.now() }, ...current].slice(0, 100));
  }, []);

  useEffect(() => {
    try {
      const storedAccount = window.localStorage.getItem(ACCOUNT_KEY);
      const storedSettings = window.localStorage.getItem(SETTINGS_KEY);
      const storedAlerts = window.localStorage.getItem(ALERTS_KEY);
      if (storedAccount) {
        const parsed = JSON.parse(storedAccount) as PaperAccount;
        if (Array.isArray(parsed.positions) && Array.isArray(parsed.trades)) setAccount(parsed);
      }
      if (storedSettings) setSettings({ ...DEFAULT_SETTINGS, ...JSON.parse(storedSettings) as Partial<DeskSettings> });
      if (storedAlerts) setAlerts(JSON.parse(storedAlerts) as PriceAlert[]);
    } catch {
      // Corrupt local state falls back to a clean simulated desk.
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    window.localStorage.setItem(ACCOUNT_KEY, JSON.stringify(account));
  }, [account, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  }, [settings, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    window.localStorage.setItem(ALERTS_KEY, JSON.stringify(alerts));
  }, [alerts, hydrated]);

  const connectBackend = useCallback(async (baseUrl: string) => {
    setBackendStatus("checking");
    try {
      const health = await backendRequest<{ provider?: string; model?: string; status?: string }>(baseUrl, "/api/health/ai");
      setAiHealth({ provider: health.provider ?? "NVIDIA", model: health.model ?? "Gemini", detail: health.status ?? "Connected" });
      setBackendStatus("online");
      addLog("SYSTEM", `FastAPI backend connected · ${baseUrl}`);
      try {
        const payload = await backendRequest<Market[] | { tickers?: Market[]; data?: Market[] }>(baseUrl, "/api/market/ticker");
        const tickers = Array.isArray(payload) ? payload : payload.tickers ?? payload.data ?? [];
        if (tickers.length) {
          setMarkets((current) => current.map((market) => ({ ...market, ...tickers.find((item) => item.symbol === market.symbol) })));
        }
      } catch {
        addLog("SYSTEM", "AI is online; market ticker unavailable, using simulated prices");
      }
      const [paperResult, alertsResult, settingsResult, scannerResult] = await Promise.allSettled([
        backendRequest<PaperAccount | { account?: PaperAccount }>(baseUrl, "/api/paper/status"),
        backendRequest<PriceAlert[] | { alerts?: PriceAlert[] }>(baseUrl, "/api/alerts"),
        backendRequest<Partial<DeskSettings> | { settings?: Partial<DeskSettings> }>(baseUrl, "/api/settings"),
        backendRequest<Opportunity[] | { opportunities?: Opportunity[]; data?: Opportunity[] }>(baseUrl, "/api/scanner/latest"),
      ]);
      if (paperResult.status === "fulfilled") {
        const payload = paperResult.value;
        const remote = "account" in payload && payload.account ? payload.account : payload as PaperAccount;
        if (typeof remote.balance === "number" && Array.isArray(remote.positions) && Array.isArray(remote.trades)) {
          setAccount((current) => ({ ...current, ...remote }));
        }
      }
      if (alertsResult.status === "fulfilled") {
        const payload = alertsResult.value;
        const remote = Array.isArray(payload) ? payload : payload.alerts;
        if (remote) setAlerts(remote);
      }
      if (settingsResult.status === "fulfilled") {
        const payload = settingsResult.value;
        const remote = "settings" in payload && payload.settings ? payload.settings : payload as Partial<DeskSettings>;
        setSettings((current) => ({
          ...current,
          ...(typeof remote.startingBalance === "number" ? { startingBalance: remote.startingBalance } : {}),
          ...(typeof remote.defaultLeverage === "number" ? { defaultLeverage: remote.defaultLeverage } : {}),
          ...(typeof remote.maxRisk === "number" ? { maxRisk: remote.maxRisk } : {}),
          ...(typeof remote.dailyLossLimit === "number" ? { dailyLossLimit: remote.dailyLossLimit } : {}),
          ...(typeof remote.morningBrief === "string" ? { morningBrief: remote.morningBrief } : {}),
        }));
      }
      if (scannerResult.status === "fulfilled") {
        const payload = scannerResult.value;
        const remote = Array.isArray(payload) ? payload : payload.opportunities ?? payload.data;
        if (remote?.length) setOpportunities(remote);
      }
      return true;
    } catch {
      setBackendStatus("offline");
      setAiHealth({ provider: "NVIDIA", model: "Gemini", detail: "Simulation" });
      return false;
    }
  }, [addLog]);

  useEffect(() => {
    if (hydrated) void connectBackend(settings.baseUrl);
  }, [hydrated]); // Connect once; settings saves explicitly reconnect.

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.hidden) return;
      setMarkets((current) => current.map((market) => {
        const volatility = market.kind === "GOLD" ? 0.00022 : 0.00065;
        const move = (Math.random() - 0.495) * volatility;
        const price = Math.max(market.price * (1 + move), 0.0001);
        return {
          ...market,
          price,
          change24h: market.change24h + move * 18,
          high: Math.max(market.high, price),
          low: Math.min(market.low, price),
        };
      }));
    }, 1800);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    setAccount((current) => updateAccountMarks(current, markets));
    setOpportunities((current) => current.map((opportunity) => {
      const market = markets.find((item) => item.symbol === opportunity.symbol);
      return market ? { ...opportunity, price: market.price, change24h: market.change24h } : opportunity;
    }));
  }, [markets]);

  useEffect(() => {
    const latest = account.trades[0];
    if (!latest || latest.id === previousTradeId.current) return;
    previousTradeId.current = latest.id;
    if (!hydrated) return;
    addLog("TRADE", `${latest.symbol} ${latest.side} closed · ${latest.reason} · P&L ${latest.pnl >= 0 ? "+" : ""}${latest.pnl.toFixed(2)} USD`);
    toast(latest.reason.replace("_", " "), {
      description: `${latest.symbol} · ${latest.pnl >= 0 ? "+" : ""}$${latest.pnl.toFixed(2)} net P&L`,
    });
  }, [account.trades, addLog, hydrated]);

  useEffect(() => {
    const triggered = alerts.filter((alert) => {
      if (!alert.active) return false;
      const market = markets.find((item) => item.symbol === alert.symbol);
      if (!market) return false;
      return alert.condition === "ABOVE" ? market.price >= alert.target : market.price <= alert.target;
    });
    if (!triggered.length) return;
    const triggeredIds = new Set(triggered.map((alert) => alert.id));
    setAlerts((current) => current.map((alert) => triggeredIds.has(alert.id) ? { ...alert, active: false, triggeredAt: Date.now() } : alert));
    for (const alert of triggered) {
      addLog("ALERT", `${alert.symbol} crossed ${alert.condition.toLowerCase()} ${alert.target}`);
      toast.warning(`Price alert · ${alert.symbol}`, { description: `${alert.condition} ${alert.target}` });
    }
  }, [markets, alerts, addLog]);

  const metrics = useMemo(() => accountMetrics(account), [account]);

  const openTrade = useCallback((input: OpenOrderInput, orderType: "MARKET" | "LIMIT" = "MARKET") => {
    try {
      assertRiskLimits(account, input, settings);
      if (orderType === "LIMIT") {
        if (input.entry <= 0) throw new Error("Enter a valid limit price.");
        const required = input.margin + input.margin * input.leverage * MAKER_FEE;
        if (required > account.balance) throw new Error("Insufficient available margin, including fees.");
        const order: PendingOrder = {
          id: makeId("order"),
          symbol: input.symbol,
          side: input.side,
          leverage: input.leverage,
          margin: input.margin,
          limitPrice: input.entry,
          ...(input.tp !== undefined && input.tp > 0 ? { tp: input.tp } : {}),
          ...(input.sl !== undefined && input.sl > 0 ? { sl: input.sl } : {}),
          createdAt: Date.now(),
          marginMode: input.marginMode,
        };
        setAccount((current) => ({ ...current, orders: [order, ...current.orders] }));
        addLog("TRADE", `${input.symbol} ${input.side} ${input.leverage}x limit order placed at ${input.entry}`);
        toast.success("Limit order queued", { description: `${input.symbol} · ${input.side} ${input.leverage}x` });
      } else {
        const nextAccount = openPosition(account, input);
        setAccount(nextAccount);
        addLog("TRADE", `${input.symbol} ${input.side} ${input.leverage}x opened · $${input.margin.toFixed(2)} isolated margin`);
        toast.success(`${input.side} position opened`, { description: `${input.symbol} · ${input.leverage}x · $${input.margin.toFixed(2)} margin` });
      }
      if (backendStatus === "online") {
        void backendRequest(settings.baseUrl, "/api/paper/open", { method: "POST", body: JSON.stringify({ ...input, orderType }) }).catch(() => undefined);
      }
      return true;
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to open position");
      return false;
    }
  }, [account, addLog, backendStatus, settings]);

  const closeTrade = useCallback((positionId: string, fraction: number) => {
    const position = account.positions.find((item) => item.id === positionId);
    setAccount((current) => closePosition(current, positionId, fraction));
    if (position) addLog("TRADE", `${position.symbol} ${fraction === 1 ? "fully" : "50%"} closed at market`);
    if (backendStatus === "online") {
      void backendRequest(settings.baseUrl, `/api/paper/close/${positionId}`, { method: "POST", body: JSON.stringify({ fraction }) }).catch(() => undefined);
    }
  }, [account.positions, addLog, backendStatus, settings.baseUrl]);

  const cancelOrder = useCallback((orderId: string) => {
    setAccount((current) => ({ ...current, orders: current.orders.filter((order) => order.id !== orderId) }));
    addLog("TRADE", "Limit order cancelled");
  }, [addLog]);

  const updateProtection = useCallback((positionId: string, tp?: number, sl?: number) => {
    setAccount((current) => ({
      ...current,
      positions: current.positions.map((position) => {
        if (position.id !== positionId) return position;
        const { tp: _previousTp, sl: _previousSl, ...rest } = position;
        return {
          ...rest,
          ...(tp !== undefined && tp > 0 ? { tp } : {}),
          ...(sl !== undefined && sl > 0 ? { sl } : {}),
        };
      }),
    }));
    toast.success("Position protection updated");
  }, []);

  const resetAccount = useCallback(() => {
    setAccount(createAccount(settings.startingBalance));
    addLog("SYSTEM", `Paper account reset to $${settings.startingBalance.toFixed(2)}`);
    toast.success("Paper account reset", { description: `Virtual balance restored to $${settings.startingBalance.toFixed(2)}` });
    if (backendStatus === "online") void backendRequest(settings.baseUrl, "/api/paper/reset", { method: "POST", body: "{}" }).catch(() => undefined);
  }, [settings.startingBalance, settings.baseUrl, backendStatus, addLog]);

  const updateOpportunity = useCallback((id: string, patch: Partial<Opportunity>) => {
    setOpportunities((current) => current.map((item) => item.id === id ? { ...item, ...patch } : item));
  }, []);

  const runScanner = useCallback(async () => {
    setScanning(true);
    addLog("AI", "Whole-market scan started · MEXC perpetuals + gold");
    const started = Date.now();
    if (backendStatus === "online") {
      void backendRequest(settings.baseUrl, "/api/scanner/run", { method: "POST", body: "{}" }).catch(() => undefined);
    }
    await new Promise((resolve) => window.setTimeout(resolve, Math.max(450, 1350 - (Date.now() - started))));
    setOpportunities((current) => createOpportunities(markets).map((fresh) => {
      const previous = current.find((item) => item.id === fresh.id);
      return previous ? { ...fresh, margin: previous.margin, leverage: previous.leverage, selected: previous.selected } : fresh;
    }));
    setScanning(false);
    addLog("AI", "Scan complete · 6 high-conviction setups from 48 markets");
    toast.success("Market scan complete", { description: "6 qualified setups · 48 markets analyzed" });
  }, [markets, backendStatus, settings.baseUrl, addLog]);

  const splitMargin = useCallback(() => {
    const selected = opportunities.filter((item) => item.selected);
    if (!selected.length) return;
    const allocation = Math.max(1, Math.floor((metrics.available * 0.95) / selected.length * 100) / 100);
    setOpportunities((current) => current.map((item) => item.selected ? { ...item, margin: allocation } : item));
    toast.success("Available margin split", { description: `$${allocation.toFixed(2)} allocated to each selected setup` });
  }, [opportunities, metrics.available]);

  const openSelected = useCallback(() => {
    const selected = opportunities.filter((item) => item.selected);
    let opened = 0;
    let next = account;
    for (const item of selected) {
      try {
        const orderInput: OpenOrderInput = {
          symbol: item.symbol,
          side: item.side,
          leverage: item.leverage,
          margin: item.margin,
          entry: markets.find((market) => market.symbol === item.symbol)?.price ?? item.price,
          tp: item.tp,
          sl: item.sl,
          marginMode: "ISOLATED",
        };
        assertRiskLimits(next, orderInput, settings);
        next = openPosition(next, orderInput);
        opened += 1;
      } catch {
        // Continue with affordable positions and report the result below.
      }
    }
    if (opened) setAccount(next);
    if (opened) {
      addLog("TRADE", `Batch execution · ${opened} paper positions opened`);
      toast.success(`${opened} paper position${opened === 1 ? "" : "s"} opened`);
      setOpportunities((current) => current.map((item) => ({ ...item, selected: false })));
      if (backendStatus === "online") void backendRequest(settings.baseUrl, "/api/paper/open-batch", { method: "POST", body: JSON.stringify(selected) }).catch(() => undefined);
    } else if (selected.length) {
      toast.error("No selected setup passed the available-margin and risk checks");
    }
    return opened;
  }, [account, opportunities, markets, backendStatus, settings, addLog]);

  const sendMessage = useCallback(async (content: string) => {
    const prompt = content.trim();
    if (!prompt || sending) return;
    setSending(true);
    const assistantId = makeId("assistant");
    setMessages((current) => [
      ...current,
      { id: makeId("user"), role: "user", content: prompt, time: Date.now() },
      { id: assistantId, role: "assistant", content: "", time: Date.now(), streaming: true },
    ]);
    let received = false;
    if (backendStatus === "online") {
      try {
        await streamChat(settings.baseUrl, prompt, (token) => {
          received = true;
          setMessages((current) => current.map((message) => message.id === assistantId ? { ...message, content: message.content + token } : message));
        });
      } catch {
        received = false;
      }
    }
    if (!received) {
      const reply = copilotReply(prompt);
      const chunks = reply.match(/.{1,18}(?:\s|$)/gs) ?? [reply];
      for (const chunk of chunks) {
        await new Promise((resolve) => window.setTimeout(resolve, 22));
        setMessages((current) => current.map((message) => message.id === assistantId ? { ...message, content: message.content + chunk } : message));
      }
    }
    setMessages((current) => current.map((message) => message.id === assistantId ? { ...message, streaming: false } : message));
    addLog("AI", `Copilot response generated · ${backendStatus === "online" && received ? "FastAPI stream" : "local strategy model"}`);
    setSending(false);
  }, [sending, backendStatus, settings.baseUrl, addLog]);

  const speak = useCallback(async (text: string) => {
    if (backendStatus === "online") {
      try {
        const response = await fetch(`${settings.baseUrl.replace(/\/$/, "")}/api/voice/tts`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text }),
        });
        if (response.ok) {
          const blob = await response.blob();
          const url = URL.createObjectURL(blob);
          const audio = new Audio(url);
          audio.onended = () => URL.revokeObjectURL(url);
          await audio.play();
          return;
        }
      } catch {
        // Browser speech synthesis is the offline fallback.
      }
    }
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(new SpeechSynthesisUtterance(text.replace(/[|#*-]/g, " ")));
    } else {
      toast.info("Read aloud is not supported by this browser");
    }
  }, [backendStatus, settings.baseUrl]);

  const addAlert = useCallback((symbol: string, condition: "ABOVE" | "BELOW", target: number) => {
    if (target <= 0) {
      toast.error("Enter a valid alert price");
      return;
    }
    const alert: PriceAlert = { id: makeId("alert"), symbol, condition, target, active: true, createdAt: Date.now() };
    setAlerts((current) => [alert, ...current]);
    addLog("ALERT", `${symbol} alert armed · ${condition} ${target}`);
    toast.success("Price alert armed");
    if (backendStatus === "online") void backendRequest(settings.baseUrl, "/api/alerts", { method: "POST", body: JSON.stringify(alert) }).catch(() => undefined);
  }, [backendStatus, settings.baseUrl, addLog]);

  const deleteAlert = useCallback((id: string) => {
    setAlerts((current) => current.filter((alert) => alert.id !== id));
    if (backendStatus === "online") void backendRequest(settings.baseUrl, `/api/alerts/${id}`, { method: "DELETE" }).catch(() => undefined);
  }, [backendStatus, settings.baseUrl]);

  const saveSettings = useCallback((next: DeskSettings) => {
    setSettings(next);
    addLog("SYSTEM", "Desk settings and risk rules saved");
    toast.success("Settings saved", { description: "Risk rules are active for new orders" });
    void connectBackend(next.baseUrl);
    void backendRequest(next.baseUrl, "/api/settings", { method: "POST", body: JSON.stringify({ ...next, configuredKeys: undefined }) }).catch(() => undefined);
  }, [addLog, connectBackend]);

  return {
    markets,
    account,
    metrics,
    settings,
    alerts,
    opportunities,
    messages,
    logs,
    backendStatus,
    aiHealth,
    scanning,
    sending,
    openTrade,
    closeTrade,
    cancelOrder,
    updateProtection,
    resetAccount,
    updateOpportunity,
    runScanner,
    splitMargin,
    openSelected,
    sendMessage,
    speak,
    addAlert,
    deleteAlert,
    saveSettings,
    setSettings,
    setAccount,
    addLog,
  };
}

export type TradingDesk = ReturnType<typeof useTradingDesk>;
