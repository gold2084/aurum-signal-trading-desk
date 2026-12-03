import { useMemo, useState } from "react";
import { ArrowDownRight, ArrowUpRight, Check, ChevronDown, Copy, ExternalLink, Filter, Layers, RefreshCw, ScanLine, SlidersHorizontal, Zap } from "lucide-react";

import { cn } from "@/lib/utils";
import { formatMoney, formatPrice, liquidationPrice, riskReward } from "@/lib/trading-engine";
import type { Opportunity, Side } from "@/lib/trading-types";
import type { TradingDesk } from "@/hooks/use-trading-desk";
import { Panel, SideBadge, SymbolMark } from "./ui";

function OpportunityRow({ opportunity, desk, copied, onCopy }: { opportunity: Opportunity; desk: TradingDesk; copied: boolean; onCopy: () => void }) {
  const market = desk.markets.find((item) => item.symbol === opportunity.symbol);
  const entry = market?.price ?? opportunity.price;
  const rr = riskReward(entry, opportunity.sl, opportunity.tp, opportunity.side);
  const liquidation = liquidationPrice(entry, opportunity.side, opportunity.leverage);
  const precision = market?.precision ?? 2;
  const ticket = `${opportunity.side} ${opportunity.symbol} | ${opportunity.leverage}x isolated | Entry ${entry} | SL ${opportunity.sl} | TP ${opportunity.tp} | Margin $${opportunity.margin}`;
  return (
    <div className={cn("group relative border-b border-border/70 transition-colors last:border-0 hover:bg-muted/20", opportunity.selected && "bg-cyan/[0.025]")}>
      <div className="grid min-w-[1300px] grid-cols-[34px_220px_90px_170px_160px_170px_130px_130px] items-center gap-3 px-4 py-4">
        <button onClick={() => desk.updateOpportunity(opportunity.id, { selected: !opportunity.selected })} className={cn("focus-ring flex size-4 items-center justify-center rounded border transition-colors", opportunity.selected ? "border-cyan bg-cyan text-primary-foreground" : "border-input bg-background/30 hover:border-cyan/40")} aria-label={`Select ${opportunity.symbol} ${opportunity.side}`}>
          {opportunity.selected && <Check className="size-3" strokeWidth={3} />}
        </button>
        <div className="flex items-center gap-3">
          <SymbolMark symbol={opportunity.symbol} />
          <div><div className="flex items-center gap-2"><span className={cn("numeric text-xs font-medium", market?.kind === "GOLD" && "text-gold")}>{opportunity.symbol}</span><SideBadge side={opportunity.side} /></div><div className="numeric mt-1 text-[10px] text-muted-foreground">${formatPrice(entry, precision)} <span className={opportunity.change24h >= 0 ? "text-long" : "text-short"}>{opportunity.change24h >= 0 ? "+" : ""}{opportunity.change24h.toFixed(2)}%</span></div></div>
        </div>
        <div><div className="flex items-baseline gap-1"><span className="numeric text-lg font-medium text-cyan">{opportunity.score.toFixed(1)}</span><span className="numeric text-[9px] text-muted-foreground">/10</span></div><div className="mt-1 h-0.5 w-16 overflow-hidden rounded-full bg-muted"><div className="h-full bg-cyan" style={{ width: `${opportunity.score * 10}%` }} /></div></div>
        <div className="grid grid-cols-2 gap-3"><div><div className="label-caps text-[8px]">Kronos 12h</div><div className="numeric mt-1 text-[11px] text-foreground/90">{opportunity.kronos}%</div></div><div><div className="label-caps text-[8px]">60d win rate</div><div className="numeric mt-1 text-[11px] text-foreground/90">{opportunity.winRate}%</div></div></div>
        <div><label className="label-caps text-[8px]">Margin · Leverage</label><div className="mt-1 flex gap-1.5"><div className="relative flex-1"><span className="absolute left-2 top-1.5 numeric text-[10px] text-muted-foreground">$</span><input aria-label={`${opportunity.symbol} margin`} type="number" min="1" value={opportunity.margin} onChange={(event) => desk.updateOpportunity(opportunity.id, { margin: Number(event.target.value) })} className="terminal-input numeric h-7 pl-5 pr-1 text-[10px]" /></div><select aria-label={`${opportunity.symbol} leverage`} value={opportunity.leverage} onChange={(event) => desk.updateOpportunity(opportunity.id, { leverage: Number(event.target.value) })} className="terminal-input numeric h-7 w-[62px] px-1.5 text-[10px]">{[1, 2, 5, 10, 20, 50].map((value) => <option key={value} value={value}>{value}x</option>)}</select></div></div>
        <div><label className="label-caps text-[8px]">Stop-loss · Take-profit</label><div className="mt-1 flex gap-1.5"><input aria-label={`${opportunity.symbol} stop loss`} type="number" value={Number(opportunity.sl.toFixed(precision))} onChange={(event) => desk.updateOpportunity(opportunity.id, { sl: Number(event.target.value) })} className="terminal-input numeric h-7 min-w-0 px-2 text-[10px] text-short" /><input aria-label={`${opportunity.symbol} take profit`} type="number" value={Number(opportunity.tp.toFixed(precision))} onChange={(event) => desk.updateOpportunity(opportunity.id, { tp: Number(event.target.value) })} className="terminal-input numeric h-7 min-w-0 px-2 text-[10px] text-long" /></div></div>
        <div><div className="label-caps text-[8px]">Position · R:R</div><div className="numeric mt-1 text-[11px]">{formatMoney(opportunity.margin * opportunity.leverage, 0)} <span className="text-muted-foreground">·</span> <span className={rr >= 2 ? "text-long" : "text-gold"}>{rr.toFixed(2)}R</span></div></div>
        <div><div className="label-caps text-[8px]">Est. liquidation</div><div className="numeric mt-1 text-[11px] text-short/80">${formatPrice(liquidation, precision)}</div></div>
      </div>
      <div className="flex items-center justify-end gap-1 px-4 pb-2 pt-0">
        <button onClick={() => { void navigator.clipboard.writeText(ticket); onCopy(); }} className="focus-ring flex items-center gap-1.5 rounded px-2 py-1 text-[9px] text-muted-foreground hover:bg-muted hover:text-foreground">{copied ? <Check className="size-3 text-long" /> : <Copy className="size-3" />}{copied ? "Copied" : "Copy ticket"}</button>
        <a href={`https://www.mexc.com/futures/${opportunity.symbol === "GC=F" ? "PAXGUSDT" : opportunity.symbol}`} target="_blank" rel="noreferrer" onClick={() => { void navigator.clipboard.writeText(ticket); }} className="focus-ring flex items-center gap-1.5 rounded px-2 py-1 text-[9px] text-muted-foreground hover:bg-muted hover:text-foreground">Open on MEXC <ExternalLink className="size-3" /></a>
      </div>
    </div>
  );
}

export function Scanner({ desk, onOpened }: { desk: TradingDesk; onOpened: () => void }) {
  const [filter, setFilter] = useState<"ALL" | Side>("ALL");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const visible = useMemo(() => desk.opportunities.filter((item) => filter === "ALL" || item.side === filter), [desk.opportunities, filter]);
  const selected = desk.opportunities.filter((item) => item.selected);
  const margin = selected.reduce((sum, item) => sum + item.margin, 0);
  return (
    <div className="view-enter mx-auto max-w-[1600px] p-4 pb-28 lg:p-5 lg:pb-28">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div><div className="label-caps mb-2 flex items-center gap-2 text-cyan"><ScanLine className="size-3" />Whole-market opportunity engine</div><h1 className="font-display text-2xl font-medium tracking-[-0.035em] lg:text-[28px]">Signal to execution, one desk.</h1><p className="mt-1.5 text-xs text-muted-foreground">Cross-validated setups with editable risk, sizing, and instant paper execution.</p></div>
        <button onClick={() => void desk.runScanner()} disabled={desk.scanning} className="focus-ring cyan-glow relative flex items-center gap-2 overflow-hidden rounded-lg bg-cyan px-4 py-2.5 text-[11px] font-semibold text-primary-foreground transition-all hover:brightness-110 disabled:opacity-70"><RefreshCw className={cn("size-3.5", desk.scanning && "animate-spin")} />{desk.scanning ? "Analyzing 48 markets…" : "Scan MEXC (~45 Coins + Gold)"}</button>
      </div>

      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <Panel className="flex items-center gap-3 p-3.5"><div className="flex size-9 items-center justify-center rounded-lg bg-cyan/10 text-cyan"><Layers className="size-4" /></div><div><div className="label-caps text-[8px]">Markets analyzed</div><div className="numeric mt-1 text-lg">48 <span className="text-[10px] font-normal text-muted-foreground">pairs</span></div></div><span className="numeric ml-auto text-[9px] text-long">LIVE</span></Panel>
        <Panel className="flex items-center gap-3 p-3.5"><div className="flex size-9 items-center justify-center rounded-lg bg-long/10 text-long"><ArrowUpRight className="size-4" /></div><div><div className="label-caps text-[8px]">Qualified setups</div><div className="numeric mt-1 text-lg">{desk.opportunities.length} <span className="text-[10px] font-normal text-muted-foreground">signals</span></div></div><span className="numeric ml-auto text-[9px] text-muted-foreground">≥ 7.5 AI</span></Panel>
        <Panel className="flex items-center gap-3 p-3.5"><div className="flex size-9 items-center justify-center rounded-lg bg-gold/10 text-gold"><Zap className="size-4" /></div><div><div className="label-caps text-[8px]">Best model agreement</div><div className="numeric mt-1 text-lg">84<span className="text-[10px] font-normal text-muted-foreground">%</span></div></div><span className="numeric ml-auto text-[9px] text-gold">ETH · 12H</span></Panel>
      </div>

      <Panel className={cn("relative overflow-hidden", desk.scanning && "scanning-line")}>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3">
          <div className="flex items-center gap-1 rounded-lg border border-border bg-background/30 p-1">
            {(["ALL", "LONG", "SHORT"] as const).map((item) => <button key={item} onClick={() => setFilter(item)} className={cn("focus-ring numeric flex h-7 items-center gap-1.5 rounded-md px-3 text-[9px] font-medium transition-colors", filter === item ? "bg-secondary text-foreground" : "text-muted-foreground hover:text-foreground")}>{item === "LONG" && <span className="size-1 rounded-full bg-long" />}{item === "SHORT" && <span className="size-1 rounded-full bg-short" />}{item === "ALL" ? `ALL · ${desk.opportunities.length}` : item}</button>)}
          </div>
          <div className="flex items-center gap-3 text-[9px] text-muted-foreground"><span className="flex items-center gap-1.5"><SlidersHorizontal className="size-3" />Risk inputs editable</span><span className="hidden items-center gap-1.5 sm:flex"><Filter className="size-3" />Sorted by AI score</span></div>
        </div>
        <div className="overflow-x-auto">
          <div className="grid min-w-[1300px] grid-cols-[34px_220px_90px_170px_160px_170px_130px_130px] gap-3 border-b border-border bg-muted/20 px-4 py-2"><span /><span className="label-caps text-[8px]">Market / side</span><span className="label-caps text-[8px]">AI score</span><span className="label-caps text-[8px]">Model validation</span><span className="label-caps text-[8px]">Capital</span><span className="label-caps text-[8px]">Protection</span><span className="label-caps text-[8px]">Sizing</span><span className="label-caps text-[8px]">Risk boundary</span></div>
          {visible.map((opportunity) => <OpportunityRow key={opportunity.id} opportunity={opportunity} desk={desk} copied={copiedId === opportunity.id} onCopy={() => { setCopiedId(opportunity.id); window.setTimeout(() => setCopiedId(null), 1500); }} />)}
        </div>
      </Panel>

      <div className="glass-raised fixed bottom-4 left-4 right-4 z-30 mx-auto flex max-w-[900px] flex-wrap items-center justify-between gap-3 rounded-xl p-3 lg:left-[234px]">
        <div className="flex items-center gap-5 px-1"><div><div className="label-caps text-[8px]">Selected</div><div className="numeric mt-0.5 text-sm">{selected.length} <span className="text-[9px] text-muted-foreground">setups</span></div></div><div className="h-7 w-px bg-border" /><div><div className="label-caps text-[8px]">Margin allocated</div><div className="numeric mt-0.5 text-sm">{formatMoney(margin)}</div></div></div>
        <div className="flex items-center gap-2"><button onClick={desk.splitMargin} disabled={!selected.length} className="focus-ring rounded-lg border border-border px-3 py-2 text-[10px] text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:opacity-40">Split available margin equally</button><button onClick={() => { if (desk.openSelected() > 0) onOpened(); }} disabled={!selected.length} className="focus-ring flex items-center gap-2 rounded-lg bg-cyan px-4 py-2 text-[10px] font-semibold text-primary-foreground transition-all hover:brightness-110 disabled:opacity-40">Open selected on Paper <ArrowUpRight className="size-3.5" /></button></div>
      </div>
    </div>
  );
}
