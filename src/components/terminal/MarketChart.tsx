import { useEffect, useMemo, useRef, useState } from "react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { CandlestickChart, LineChart } from "lucide-react";

import { cn } from "@/lib/utils";
import { formatMoney, formatPrice } from "@/lib/trading-engine";
import { makeCandles } from "@/lib/mock-data";
import type { Market, PaperAccount } from "@/lib/trading-types";

type Candle = ReturnType<typeof makeCandles>[number];

function CandleChart({ market }: { market: Market }) {
  const [candles, setCandles] = useState<Candle[]>(() => makeCandles(market.symbol, market.price));
  const [hovered, setHovered] = useState<number | null>(null);
  const previousPrice = useRef(market.price);
  useEffect(() => {
    setCandles((current) => {
      const next = [...current];
      const last = next.at(-1);
      if (!last) return current;
      next[next.length - 1] = { ...last, close: market.price, high: Math.max(last.high, market.price), low: Math.min(last.low, market.price) };
      return next;
    });
    previousPrice.current = market.price;
  }, [market.price]);

  const width = 900;
  const height = 290;
  const padding = { top: 15, right: 64, bottom: 24, left: 12 };
  const min = Math.min(...candles.map((candle) => candle.low));
  const max = Math.max(...candles.map((candle) => candle.high));
  const range = max - min || 1;
  const x = (index: number) => padding.left + index * ((width - padding.left - padding.right) / candles.length) + 5;
  const y = (price: number) => padding.top + (max - price) / range * (height - padding.top - padding.bottom);
  const step = (width - padding.left - padding.right) / candles.length;
  const active = hovered !== null ? candles[hovered] : undefined;
  return (
    <div className="relative h-[290px] w-full">
      <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" className="h-full w-full" onMouseLeave={() => setHovered(null)} onMouseMove={(event) => {
        const rect = event.currentTarget.getBoundingClientRect();
        const relative = (event.clientX - rect.left) / rect.width * width;
        setHovered(Math.max(0, Math.min(candles.length - 1, Math.floor((relative - padding.left) / step))));
      }}>
        {[0, 1, 2, 3, 4].map((line) => {
          const lineY = padding.top + line * ((height - padding.top - padding.bottom) / 4);
          const value = max - line * range / 4;
          return <g key={line}><line x1={padding.left} x2={width - padding.right} y1={lineY} y2={lineY} stroke="var(--border)" strokeWidth="1" /><text x={width - padding.right + 9} y={lineY + 3} fill="var(--muted-foreground)" fontSize="9" fontFamily="JetBrains Mono">{formatPrice(value, market.precision)}</text></g>;
        })}
        {candles.map((candle, index) => {
          const rising = candle.close >= candle.open;
          const color = rising ? "var(--long)" : "var(--short)";
          const bodyTop = y(Math.max(candle.open, candle.close));
          const bodyBottom = y(Math.min(candle.open, candle.close));
          return <g key={candle.time} opacity={hovered === null || hovered === index ? 1 : 0.55}><line x1={x(index)} x2={x(index)} y1={y(candle.high)} y2={y(candle.low)} stroke={color} strokeWidth="1" /><rect x={x(index) - Math.max(2, step * 0.28)} y={bodyTop} width={Math.max(3, step * 0.56)} height={Math.max(1.5, bodyBottom - bodyTop)} fill={color} rx="0.5" /></g>;
        })}
        <line x1={padding.left} x2={width - padding.right} y1={y(market.price)} y2={y(market.price)} stroke="var(--cyan)" strokeWidth="0.8" strokeDasharray="4 4" opacity="0.7" />
        <rect x={width - padding.right + 4} y={y(market.price) - 8} width="58" height="16" rx="3" fill="var(--cyan)" /><text x={width - padding.right + 33} y={y(market.price) + 3} textAnchor="middle" fill="var(--primary-foreground)" fontSize="9" fontFamily="JetBrains Mono" fontWeight="600">{formatPrice(market.price, market.precision)}</text>
        {hovered !== null && <line x1={x(hovered)} x2={x(hovered)} y1={padding.top} y2={height - padding.bottom} stroke="var(--muted-foreground)" strokeWidth="0.7" strokeDasharray="3 3" />}
      </svg>
      {active && hovered !== null && <div className="glass-raised pointer-events-none absolute top-2 rounded-md p-2.5" style={{ left: `${Math.min(76, Math.max(3, hovered / candles.length * 100))}%` }}><div className="label-caps mb-1.5 text-[7px]">{new Date(active.time).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</div><div className="numeric grid grid-cols-2 gap-x-3 gap-y-1 text-[9px]"><span className="text-muted-foreground">O <span className="text-foreground">{formatPrice(active.open, market.precision)}</span></span><span className="text-muted-foreground">H <span className="text-long">{formatPrice(active.high, market.precision)}</span></span><span className="text-muted-foreground">L <span className="text-short">{formatPrice(active.low, market.precision)}</span></span><span className="text-muted-foreground">C <span className="text-foreground">{formatPrice(active.close, market.precision)}</span></span></div></div>}
    </div>
  );
}

function EquityChart({ account }: { account: PaperAccount }) {
  const data = useMemo(() => account.equityHistory.map((point) => ({ ...point, label: new Date(point.time).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) })), [account.equityHistory]);
  return (
    <div className="h-[290px] w-full px-2 py-4">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 10, right: 14, bottom: 0, left: 0 }}>
          <defs><linearGradient id="equityFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--cyan)" stopOpacity={0.22} /><stop offset="100%" stopColor="var(--cyan)" stopOpacity={0} /></linearGradient></defs>
          <CartesianGrid stroke="var(--border)" vertical={false} />
          <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fill: "var(--muted-foreground)" }} minTickGap={55} />
          <YAxis domain={["dataMin - 2", "dataMax + 2"]} tickLine={false} axisLine={false} tick={{ fill: "var(--muted-foreground)" }} tickFormatter={(value) => `$${Number(value).toFixed(0)}`} width={52} />
          <Tooltip contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 8, fontFamily: "JetBrains Mono", fontSize: 10 }} labelStyle={{ color: "var(--muted-foreground)" }} formatter={(value) => [formatMoney(Number(value)), "Equity"]} />
          <Area type="monotone" dataKey="equity" stroke="var(--cyan)" strokeWidth={1.8} fill="url(#equityFill)" isAnimationActive={false} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function MarketChart({ market, account }: { market: Market; account: PaperAccount }) {
  const [mode, setMode] = useState<"CANDLES" | "EQUITY">("CANDLES");
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3">
        <div className="flex items-center gap-4"><div><div className="flex items-center gap-2"><span className={cn("numeric text-sm font-medium", market.kind === "GOLD" && "text-gold")}>{market.symbol}</span><span className="rounded border border-border px-1.5 py-0.5 text-[8px] text-muted-foreground">PERP</span></div><div className="numeric mt-1 text-[10px] text-muted-foreground">Mark ${formatPrice(market.price, market.precision)} <span className={market.change24h >= 0 ? "text-long" : "text-short"}>{market.change24h >= 0 ? "+" : ""}{market.change24h.toFixed(2)}%</span></div></div><div className="hidden md:block"><div className="label-caps text-[7px]">24h high / low</div><div className="numeric mt-1 text-[9px] text-muted-foreground">{formatPrice(market.high, market.precision)} / {formatPrice(market.low, market.precision)}</div></div></div>
        <div className="flex items-center gap-1 rounded-md border border-border bg-background/30 p-0.5"><button onClick={() => setMode("CANDLES")} className={cn("flex items-center gap-1.5 rounded px-2.5 py-1.5 text-[9px]", mode === "CANDLES" ? "bg-secondary text-foreground" : "text-muted-foreground")}><CandlestickChart className="size-3" />Candles</button><button onClick={() => setMode("EQUITY")} className={cn("flex items-center gap-1.5 rounded px-2.5 py-1.5 text-[9px]", mode === "EQUITY" ? "bg-secondary text-foreground" : "text-muted-foreground")}><LineChart className="size-3" />Equity curve</button></div>
      </div>
      {mode === "CANDLES" ? <CandleChart key={market.symbol} market={market} /> : <EquityChart account={account} />}
      <div className="flex items-center gap-4 border-t border-border px-4 py-2"><span className="numeric text-[8px] text-muted-foreground">5m</span><span className="label-caps text-[7px]">MEXC simulated feed</span><span className="ml-auto flex items-center gap-1.5 text-[8px] text-long"><span className="live-dot size-1 rounded-full bg-long" />Live mark price</span></div>
    </div>
  );
}
