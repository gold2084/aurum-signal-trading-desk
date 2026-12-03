import type { ReactNode } from "react";
import {
  Bell,
  Bot,
  CandlestickChart,
  ChevronRight,
  Clock3,
  Cog,
  Layers3,
  Radio,
  ScanLine,
  Settings2,
  ShieldCheck,
  Sparkles,
  Volume2,
  VolumeX,
  WalletCards,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { formatMoney, formatPrice } from "@/lib/trading-engine";
import type { ViewId } from "@/lib/trading-types";
import type { TradingDesk } from "@/hooks/use-trading-desk";
import { SymbolMark, Toggle } from "./ui";

const NAV_ITEMS = [
  { id: "copilot" as const, label: "AI Copilot", caption: "Research & strategy", icon: Bot },
  { id: "scanner" as const, label: "Trading Panel", caption: "Whole-market scan", icon: ScanLine },
  { id: "exchange" as const, label: "Paper Exchange", caption: "Futures simulator", icon: CandlestickChart },
  { id: "alerts" as const, label: "Alerts & Logs", caption: "Signals & execution", icon: Radio },
];

const MODELS = ["Kronos", "Time Machine 60d", "Last30Days", "Crypto Regime", "TradingAgents", "OpenMarket"];

function Brand() {
  return (
    <div className="flex shrink-0 items-center gap-3">
      <div className="cyan-glow relative flex size-9 items-center justify-center overflow-hidden rounded-lg border border-cyan/25 bg-cyan/10">
        <Layers3 className="size-5 text-cyan" strokeWidth={1.5} />
        <span className="absolute bottom-0 left-0 h-px w-full bg-cyan/60" />
      </div>
      <div>
        <div className="font-display text-[13px] font-semibold tracking-[0.04em]">TRADING DESK <span className="text-cyan">AI</span></div>
        <div className="label-caps mt-0.5 text-[8px] tracking-[0.17em]">MEXC & GOLD · TERMINAL</div>
      </div>
    </div>
  );
}

export function CommandBar({ desk, onAlerts, onSettings }: { desk: TradingDesk; onAlerts: () => void; onSettings: () => void }) {
  const equityDelta = desk.metrics.equity - desk.account.startBalance;
  const equityPct = desk.account.startBalance ? equityDelta / desk.account.startBalance * 100 : 0;
  const activeAlerts = desk.alerts.filter((alert) => alert.active).length;
  return (
    <header className="glass sticky top-0 z-40 flex h-[68px] items-center gap-4 border-x-0 border-t-0 px-4 lg:px-5">
      <Brand />
      <div className="mx-1 hidden h-7 w-px bg-border xl:block" />
      <div className="flex min-w-0 flex-1 gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {desk.markets.map((market) => (
          <div key={market.symbol} className="flex shrink-0 items-center gap-2 rounded-md border border-transparent px-2 py-1.5 transition-colors hover:border-border hover:bg-muted/40">
            <span className={cn("numeric text-[10px] font-medium", market.kind === "GOLD" ? "text-gold" : "text-foreground/80")}>{market.symbol.replace("USDT", "")}</span>
            <span className="numeric text-[11px] font-medium">${formatPrice(market.price, market.precision)}</span>
            <span className={cn("numeric rounded px-1 py-0.5 text-[9px]", market.change24h >= 0 ? "bg-long/10 text-long" : "bg-short/10 text-short")}>
              {market.change24h >= 0 ? "+" : ""}{market.change24h.toFixed(2)}%
            </span>
          </div>
        ))}
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <div className="hidden items-center gap-2 rounded-md border border-long/15 bg-long/5 px-2.5 py-2 2xl:flex">
          <span className="live-dot size-1.5 rounded-full bg-long" />
          <span className="label-caps text-[9px] text-long">{desk.aiHealth.provider} / {desk.aiHealth.model}</span>
          <span className="text-[9px] text-muted-foreground">{desk.backendStatus === "online" ? "OK" : "SIM"}</span>
        </div>
        <div className="hidden items-center gap-2.5 rounded-md border border-border bg-muted/30 px-3 py-1.5 md:flex">
          <WalletCards className="size-3.5 text-cyan" />
          <div>
            <div className="numeric text-[11px] font-medium">{formatMoney(desk.metrics.equity)}</div>
            <div className={cn("numeric text-right text-[8px]", equityDelta >= 0 ? "text-long" : "text-short")}>{equityDelta >= 0 ? "+" : ""}{equityPct.toFixed(2)}%</div>
          </div>
        </div>
        <div className="hidden items-center gap-2 rounded-md border border-border px-2.5 py-2 sm:flex" title="Automatically read Copilot responses aloud">
          {desk.settings.autoVoice ? <Volume2 className="size-3.5 text-cyan" /> : <VolumeX className="size-3.5 text-muted-foreground" />}
          <Toggle checked={desk.settings.autoVoice} onChange={(autoVoice) => desk.setSettings((current) => ({ ...current, autoVoice }))} label="Auto-voice responses" />
        </div>
        <button onClick={onAlerts} className="focus-ring relative rounded-md border border-border p-2.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground" aria-label="Open price alerts">
          <Bell className="size-4" />
          {activeAlerts > 0 && <span className="numeric absolute -right-1 -top-1 flex size-4 items-center justify-center rounded-full bg-cyan text-[8px] font-semibold text-primary-foreground">{activeAlerts}</span>}
        </button>
        <button onClick={onSettings} className="focus-ring rounded-md border border-border p-2.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground" aria-label="Open settings">
          <Cog className="size-4" />
        </button>
      </div>
    </header>
  );
}

export function NavigationRail({ active, onChange, desk }: { active: ViewId; onChange: (view: ViewId) => void; desk: TradingDesk }) {
  return (
    <>
      <aside className="sticky top-[68px] hidden h-[calc(100vh-68px)] w-[218px] shrink-0 flex-col border-r border-border bg-background/30 lg:flex">
        <nav className="space-y-1.5 p-3" aria-label="Terminal views">
          <div className="label-caps px-2 pb-2 pt-1">Workspace</div>
          {NAV_ITEMS.map((item) => (
            <button key={item.id} onClick={() => onChange(item.id)} className={cn(
              "focus-ring group relative flex w-full items-center gap-3 overflow-hidden rounded-lg border px-3 py-2.5 text-left transition-all",
              active === item.id ? "border-cyan/20 bg-cyan/8 text-foreground" : "border-transparent text-muted-foreground hover:bg-muted/40 hover:text-foreground",
            )}>
              {active === item.id && <span className="absolute bottom-2 left-0 top-2 w-0.5 rounded-full bg-cyan shadow-[0_0_12px_var(--cyan)]" />}
              <item.icon className={cn("size-4", active === item.id && "text-cyan")} strokeWidth={1.7} />
              <span className="min-w-0 flex-1">
                <span className="block text-xs font-medium">{item.label}</span>
                <span className="mt-0.5 block text-[9px] text-muted-foreground">{item.caption}</span>
              </span>
              {item.id === "exchange" && desk.account.positions.length > 0 && <span className="numeric rounded bg-cyan/10 px-1.5 py-0.5 text-[9px] text-cyan">{desk.account.positions.length}</span>}
            </button>
          ))}
        </nav>
        <div className="mx-4 border-t border-border" />
        <div className="p-4">
          <div className="label-caps mb-3 flex items-center justify-between">AI stack <span className="flex items-center gap-1 text-[8px] text-long"><span className="size-1 rounded-full bg-long" />6 active</span></div>
          <div className="space-y-2.5">
            {MODELS.map((model, index) => (
              <div key={model} className="flex items-center gap-2 text-[10px] text-muted-foreground">
                {index === 0 ? <Sparkles className="size-3 text-cyan" /> : index === 5 ? <ShieldCheck className="size-3 text-gold" /> : <span className="size-1 rounded-full bg-long/70" />}
                <span className="flex-1">{model}</span>
                <span className="numeric text-[8px] text-long/70">READY</span>
              </div>
            ))}
          </div>
        </div>
        <div className="mx-4 border-t border-border" />
        <div className="min-h-0 flex-1 p-4">
          <div className="label-caps mb-2 flex items-center gap-1.5"><Clock3 className="size-3" />Recent sessions</div>
          {["Morning market brief", "ETH breakout review", "Gold correlation map"].map((session, index) => (
            <button key={session} onClick={() => onChange("copilot")} className="group flex w-full items-center gap-2 rounded-md px-2 py-2 text-left text-[10px] text-muted-foreground transition-colors hover:bg-muted/40 hover:text-foreground">
              <span className="truncate">{session}</span><ChevronRight className="ml-auto size-3 opacity-0 transition-opacity group-hover:opacity-100" />
              <span className="numeric text-[8px] opacity-50">{index === 0 ? "NOW" : `${index * 2}H`}</span>
            </button>
          ))}
        </div>
        <div className="m-3 rounded-lg border border-border bg-muted/20 p-3">
          <div className="flex items-center justify-between">
            <span className="label-caps text-[8px]">Engine</span>
            <span className={cn("numeric text-[8px]", desk.backendStatus === "online" ? "text-long" : "text-gold")}>{desk.backendStatus === "online" ? "FASTAPI LIVE" : "LOCAL SIM"}</span>
          </div>
          <div className="mt-2 flex items-center gap-2 text-[9px] text-muted-foreground"><span className="live-dot size-1 rounded-full bg-long" />All systems operational</div>
        </div>
      </aside>
      <nav className="glass flex gap-1 overflow-x-auto border-x-0 p-2 lg:hidden" aria-label="Mobile terminal views">
        {NAV_ITEMS.map((item) => (
          <button key={item.id} onClick={() => onChange(item.id)} className={cn("flex shrink-0 items-center gap-2 rounded-md px-3 py-2 text-xs", active === item.id ? "bg-cyan/10 text-cyan" : "text-muted-foreground")}>
            <item.icon className="size-3.5" />{item.label}
          </button>
        ))}
      </nav>
    </>
  );
}

export function TerminalShell({ children, desk, active, onChange, onAlerts, onSettings }: {
  children: ReactNode;
  desk: TradingDesk;
  active: ViewId;
  onChange: (view: ViewId) => void;
  onAlerts: () => void;
  onSettings: () => void;
}) {
  return (
    <div className="min-h-screen">
      <CommandBar desk={desk} onAlerts={onAlerts} onSettings={onSettings} />
      <div className="flex flex-col lg:flex-row">
        <NavigationRail active={active} onChange={onChange} desk={desk} />
        <main className="min-w-0 flex-1">{children}</main>
      </div>
    </div>
  );
}
