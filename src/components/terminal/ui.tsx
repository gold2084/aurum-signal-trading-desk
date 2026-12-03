import { useEffect, type ReactNode } from "react";
import { X, Bitcoin, Coins, CircleDollarSign } from "lucide-react";

import { cn } from "@/lib/utils";
import type { Side } from "@/lib/trading-types";

export function Panel({ children, className }: { children: ReactNode; className?: string }) {
  return <section className={cn("glass rounded-xl", className)}>{children}</section>;
}

export function SectionHeading({ eyebrow, title, action }: { eyebrow?: string; title: string; action?: ReactNode }) {
  return (
    <div className="flex min-h-11 items-center justify-between gap-3 border-b border-border px-4 py-3">
      <div>
        {eyebrow && <div className="label-caps mb-0.5">{eyebrow}</div>}
        <h2 className="font-display text-sm font-medium tracking-tight text-foreground">{title}</h2>
      </div>
      {action}
    </div>
  );
}

export function SideBadge({ side, leverage, className }: { side: Side; leverage?: number; className?: string }) {
  return (
    <span className={cn(
      "numeric inline-flex h-5 items-center gap-1 rounded px-1.5 text-[10px] font-semibold tracking-wide",
      side === "LONG" ? "bg-long/10 text-long" : "bg-short/10 text-short",
      className,
    )}>
      <span className={cn("size-1 rounded-full", side === "LONG" ? "bg-long" : "bg-short")} />
      {side}{leverage !== undefined && <span className="opacity-75">{leverage}x</span>}
    </span>
  );
}

export function SymbolMark({ symbol, size = "md" }: { symbol: string; size?: "sm" | "md" | "lg" }) {
  const gold = symbol.includes("PAXG") || symbol.includes("XAUT") || symbol.includes("GC=");
  const Icon = gold ? Coins : symbol.includes("BTC") ? Bitcoin : CircleDollarSign;
  return (
    <span className={cn(
      "inline-flex shrink-0 items-center justify-center rounded-lg border",
      gold ? "border-gold/20 bg-gold/10 text-gold" : "border-cyan/15 bg-cyan/5 text-cyan",
      size === "sm" ? "size-7" : size === "lg" ? "size-11" : "size-9",
    )}>
      <Icon className={size === "sm" ? "size-3.5" : "size-4.5"} strokeWidth={1.6} />
    </span>
  );
}

export function Modal({ title, description, onClose, children, wide = false }: {
  title: string;
  description?: string;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
}) {
  useEffect(() => {
    const handler = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label={title}>
      <button className="absolute inset-0 cursor-default bg-background/80 backdrop-blur-md" onClick={onClose} aria-label="Close dialog" />
      <div className={cn("glass-raised relative max-h-[88vh] w-full overflow-y-auto rounded-2xl", wide ? "max-w-3xl" : "max-w-md")}>
        <div className="flex items-start justify-between border-b border-border px-5 py-4">
          <div>
            <h2 className="font-display text-lg font-medium tracking-tight">{title}</h2>
            {description && <p className="mt-1 text-xs leading-5 text-muted-foreground">{description}</p>}
          </div>
          <button onClick={onClose} className="focus-ring rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground" aria-label="Close">
            <X className="size-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (checked: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cn("focus-ring relative h-5 w-9 rounded-full border transition-colors", checked ? "border-cyan/30 bg-cyan/20" : "border-border bg-muted")}
    >
      <span className={cn("absolute top-0.5 size-3.5 rounded-full transition-all", checked ? "left-[18px] bg-cyan" : "left-0.5 bg-muted-foreground")} />
    </button>
  );
}

export function TinyStat({ label, value, tone }: { label: string; value: string; tone?: "long" | "short" | "gold" | "cyan" }) {
  return (
    <div>
      <div className="label-caps">{label}</div>
      <div className={cn("numeric mt-1 text-xs font-medium", tone ? `text-${tone}` : "text-foreground")}>{value}</div>
    </div>
  );
}

export function EmptyState({ icon, title, description }: { icon: ReactNode; title: string; description: string }) {
  return (
    <div className="flex min-h-40 flex-col items-center justify-center px-6 py-10 text-center">
      <div className="mb-3 flex size-10 items-center justify-center rounded-xl border border-border bg-muted/40 text-muted-foreground">{icon}</div>
      <h3 className="font-display text-sm font-medium">{title}</h3>
      <p className="mt-1 max-w-xs text-xs leading-5 text-muted-foreground">{description}</p>
    </div>
  );
}
