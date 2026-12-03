import { useState } from "react";
import { Bell, BellRing, Check, ChevronDown, Clock3, Mail, Plus, Radio, ScrollText, Send, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { cn } from "@/lib/utils";
import type { TradingDesk } from "@/hooks/use-trading-desk";
import { formatPrice } from "@/lib/trading-engine";
import { EmptyState, Modal, Panel, SymbolMark } from "./ui";

function AlertComposer({ desk, compact = false }: { desk: TradingDesk; compact?: boolean }) {
  const [symbol, setSymbol] = useState("BTCUSDT");
  const [condition, setCondition] = useState<"ABOVE" | "BELOW">("ABOVE");
  const [target, setTarget] = useState("");
  const submit = () => {
    desk.addAlert(symbol, condition, Number(target));
    setTarget("");
  };
  return <div className={cn("grid gap-2", compact ? "sm:grid-cols-[1fr_100px_1fr_auto]" : "sm:grid-cols-[1fr_120px_1fr_auto]")}>
    <div className="relative"><select aria-label="Alert market" value={symbol} onChange={(event) => setSymbol(event.target.value)} className="terminal-input numeric h-9 appearance-none px-3 text-[10px]">{desk.markets.map((market) => <option key={market.symbol}>{market.symbol}</option>)}</select><ChevronDown className="pointer-events-none absolute right-2.5 top-3 size-3 text-muted-foreground" /></div>
    <select aria-label="Alert condition" value={condition} onChange={(event) => setCondition(event.target.value as "ABOVE" | "BELOW")} className="terminal-input numeric h-9 px-2 text-[9px]"><option value="ABOVE">ABOVE</option><option value="BELOW">BELOW</option></select>
    <input aria-label="Alert target price" type="number" value={target} onChange={(event) => setTarget(event.target.value)} placeholder="Target price" className="terminal-input numeric h-9 px-3 text-[10px]" />
    <button onClick={submit} className="focus-ring flex h-9 items-center justify-center gap-1.5 rounded-lg bg-cyan px-3 text-[10px] font-semibold text-primary-foreground"><Plus className="size-3.5" />Arm alert</button>
  </div>;
}

function AlertList({ desk }: { desk: TradingDesk }) {
  if (!desk.alerts.length) return <EmptyState icon={<Bell className="size-4" />} title="No price alerts" description="Arm a level above or below the live mark. Alerts trigger once, then remain in this ledger." />;
  return <div className="divide-y divide-border">{desk.alerts.map((alert) => {
    const market = desk.markets.find((item) => item.symbol === alert.symbol);
    return <div key={alert.id} className="flex flex-wrap items-center gap-3 px-4 py-3"><SymbolMark symbol={alert.symbol} size="sm" /><div className="min-w-[120px]"><div className="numeric text-[10px] font-medium">{alert.symbol}</div><div className="numeric mt-1 text-[8px] text-muted-foreground">Mark {market ? formatPrice(market.price, market.precision) : "—"}</div></div><div className="numeric text-[10px]"><span className={alert.condition === "ABOVE" ? "text-long" : "text-short"}>{alert.condition}</span> {formatPrice(alert.target, market?.precision ?? 2)}</div><span className={cn("numeric rounded border px-2 py-1 text-[8px]", alert.active ? "border-long/15 bg-long/5 text-long" : "border-border text-muted-foreground")}>{alert.active ? "ARMED" : "TRIGGERED"}</span><button onClick={() => desk.deleteAlert(alert.id)} className="ml-auto rounded p-1.5 text-muted-foreground hover:bg-short/10 hover:text-short" aria-label={`Delete ${alert.symbol} alert`}><Trash2 className="size-3.5" /></button></div>;
  })}</div>;
}

async function testNotification() {
  if (!("Notification" in window)) {
    toast.info("Browser notifications are unavailable", { description: "Your FastAPI backend can still deliver macOS notifications." });
    return;
  }
  const permission = Notification.permission === "granted" ? "granted" : await Notification.requestPermission();
  if (permission === "granted") {
    new Notification("Trading Desk AI", { body: "Morning brief connected. Your desk notifications are working." });
    toast.success("Test notification sent");
  } else toast.info("Notification permission was not granted");
}

export function AlertsModal({ desk, onClose }: { desk: TradingDesk; onClose: () => void }) {
  return <Modal title="Price alerts" description="Alerts monitor live backend prices or the local simulated feed." onClose={onClose} wide><div className="space-y-5 p-5"><AlertComposer desk={desk} compact /><AlertList desk={desk} /><div className="flex items-center justify-between rounded-lg border border-border bg-muted/20 p-3"><div><div className="flex items-center gap-2 text-[10px] font-medium"><Mail className="size-3.5 text-gold" />Morning brief · {desk.settings.morningBrief}</div><div className="mt-1 text-[9px] text-muted-foreground">Scheduled desktop summary from your local backend</div></div><button onClick={() => void testNotification()} className="rounded-md border border-border px-2.5 py-1.5 text-[9px] text-muted-foreground hover:bg-muted hover:text-foreground">Test macOS notification</button></div></div></Modal>;
}

export function AlertsView({ desk }: { desk: TradingDesk }) {
  const [filter, setFilter] = useState<"ALL" | "TRADE" | "AI" | "ALERT" | "SYSTEM">("ALL");
  const visible = desk.logs.filter((log) => filter === "ALL" || log.type === filter);
  return <div className="view-enter mx-auto max-w-[1300px] p-4 lg:p-5"><div className="mb-5"><div className="label-caps mb-2 flex items-center gap-2 text-cyan"><Radio className="size-3" />Signals, alerts & audit trail</div><h1 className="font-display text-2xl font-medium tracking-[-0.035em]">Nothing happens off the record.</h1><p className="mt-1.5 text-xs text-muted-foreground">Monitor price levels and inspect every model, execution, and system event.</p></div><div className="mb-4 grid gap-4 xl:grid-cols-2"><Panel className="overflow-hidden"><div className="flex items-center gap-2 border-b border-border px-4 py-3"><BellRing className="size-4 text-cyan" /><div><h2 className="text-xs font-medium">Create price alert</h2><div className="mt-0.5 text-[9px] text-muted-foreground">One-shot trigger · all six tracked markets</div></div></div><div className="p-4"><AlertComposer desk={desk} /></div></Panel><Panel className="flex items-center justify-between p-4"><div className="flex items-center gap-3"><div className="gold-glow flex size-10 items-center justify-center rounded-lg border border-gold/15 bg-gold/5 text-gold"><Mail className="size-4" /></div><div><div className="text-xs font-medium">Morning intelligence brief</div><div className="mt-1 text-[9px] text-muted-foreground">Daily at <span className="numeric text-gold">{desk.settings.morningBrief}</span> · market regime, setups & risk</div></div></div><button onClick={() => void testNotification()} className="flex items-center gap-1.5 rounded-md border border-border px-3 py-2 text-[9px] text-muted-foreground hover:bg-muted hover:text-foreground"><Send className="size-3" />Test macOS</button></Panel></div><Panel className="mb-4 overflow-hidden"><div className="flex items-center justify-between border-b border-border px-4 py-3"><h2 className="font-display text-sm font-medium">Alert manager</h2><span className="numeric text-[9px] text-long">{desk.alerts.filter((alert) => alert.active).length} ARMED</span></div><AlertList desk={desk} /></Panel><Panel className="overflow-hidden"><div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3"><div className="flex items-center gap-2"><ScrollText className="size-4 text-muted-foreground" /><h2 className="font-display text-sm font-medium">Desk event log</h2></div><div className="flex gap-1">{(["ALL", "TRADE", "AI", "ALERT", "SYSTEM"] as const).map((item) => <button key={item} onClick={() => setFilter(item)} className={cn("numeric rounded px-2 py-1 text-[8px]", filter === item ? "bg-secondary text-foreground" : "text-muted-foreground hover:bg-muted")}>{item}</button>)}</div></div>{visible.length ? <div className="divide-y divide-border/60">{visible.map((log) => <div key={log.id} className="grid grid-cols-[70px_58px_1fr] items-center gap-3 px-4 py-3"><span className="numeric text-[8px] text-muted-foreground">{new Date(log.time).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}</span><span className={cn("numeric text-[8px]", log.type === "TRADE" ? "text-cyan" : log.type === "AI" ? "text-gold" : log.type === "ALERT" ? "text-long" : "text-muted-foreground")}>{log.type}</span><span className="text-[10px] leading-4 text-foreground/80">{log.message}</span></div>)}</div> : <EmptyState icon={<Clock3 className="size-4" />} title="No events in this filter" description="New desk activity will appear here automatically." />}</Panel></div>;
}
