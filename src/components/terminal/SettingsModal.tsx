import { useState } from "react";
import { Check, DatabaseZap, Eye, EyeOff, KeyRound, LockKeyhole, Save, Server, ShieldCheck, SlidersHorizontal } from "lucide-react";

import { cn } from "@/lib/utils";
import type { TradingDesk } from "@/hooks/use-trading-desk";
import type { DeskSettings } from "@/lib/trading-types";
import { backendRequest } from "@/lib/backend";
import { Modal, Toggle } from "./ui";

const PROVIDERS = ["Google Gemini", "NVIDIA NIM", "Anthropic", "OpenAI", "DeepSeek"];

export function SettingsModal({ desk, onClose }: { desk: TradingDesk; onClose: () => void }) {
  const [draft, setDraft] = useState<DeskSettings>({ ...desk.settings, configuredKeys: { ...desk.settings.configuredKeys } });
  const [keys, setKeys] = useState<Record<string, string>>({});
  const [visible, setVisible] = useState<Record<string, boolean>>({});
  const [tab, setTab] = useState<"CONNECTION" | "RISK">("CONNECTION");
  const save = () => {
    const configuredKeys = { ...draft.configuredKeys };
    for (const provider of PROVIDERS) if (keys[provider]?.trim()) configuredKeys[provider] = true;
    desk.saveSettings({ ...draft, configuredKeys });
    if (Object.values(keys).some((key) => key.trim())) {
      void backendRequest(draft.baseUrl, "/api/settings", { method: "POST", body: JSON.stringify({ apiKeys: keys }) }).catch(() => undefined);
    }
    setKeys({});
    onClose();
  };
  return <Modal title="Desk settings" description="Connection, credentials, and account-level risk controls." onClose={onClose} wide>
    <div className="flex border-b border-border px-5 pt-3">{(["CONNECTION", "RISK"] as const).map((item) => <button key={item} onClick={() => setTab(item)} className={cn("numeric border-b-2 px-3 py-2 text-[9px]", tab === item ? "border-cyan text-cyan" : "border-transparent text-muted-foreground")}>{item === "CONNECTION" ? "CONNECTION & AI" : "RISK & EXECUTION"}</button>)}</div>
    {tab === "CONNECTION" ? <div className="space-y-6 p-5">
      <section><div className="mb-3 flex items-center gap-2"><Server className="size-4 text-cyan" /><div><h3 className="text-xs font-medium">FastAPI backend</h3><p className="mt-0.5 text-[9px] text-muted-foreground">The terminal falls back to local simulation whenever this URL is offline.</p></div></div><label className="label-caps mb-1.5 block text-[8px]">Base URL</label><div className="flex gap-2"><input value={draft.baseUrl} onChange={(event) => setDraft((current) => ({ ...current, baseUrl: event.target.value }))} className="terminal-input numeric h-10 px-3 text-[11px]" placeholder="http://127.0.0.1:8765" /><span className={cn("numeric flex shrink-0 items-center gap-1.5 rounded-md border px-3 text-[8px]", desk.backendStatus === "online" ? "border-long/20 bg-long/5 text-long" : "border-gold/20 bg-gold/5 text-gold")}><span className={cn("size-1.5 rounded-full", desk.backendStatus === "online" ? "bg-long" : "bg-gold")} />{desk.backendStatus.toUpperCase()}</span></div></section>
      <section><div className="mb-3 flex items-center gap-2"><KeyRound className="size-4 text-gold" /><div><h3 className="text-xs font-medium">AI provider credentials</h3><p className="mt-0.5 text-[9px] text-muted-foreground">Keys are write-only here. Saved values are never returned to this interface.</p></div></div><div className="overflow-hidden rounded-lg border border-border">{PROVIDERS.map((provider) => <div key={provider} className="flex items-center gap-3 border-b border-border bg-background/20 px-3 py-2.5 last:border-0"><div className="w-28 shrink-0"><div className="text-[10px] font-medium">{provider}</div><div className={cn("numeric mt-0.5 text-[7px]", draft.configuredKeys[provider] ? "text-long" : "text-muted-foreground")}>{draft.configuredKeys[provider] ? "●●●●●●●● SAVED" : "NOT CONFIGURED"}</div></div><div className="relative flex-1"><LockKeyhole className="absolute left-2.5 top-2.5 size-3 text-muted-foreground" /><input type={visible[provider] ? "text" : "password"} autoComplete="off" value={keys[provider] ?? ""} onChange={(event) => setKeys((current) => ({ ...current, [provider]: event.target.value }))} placeholder={draft.configuredKeys[provider] ? "Enter a new key to replace" : "Paste API key"} className="terminal-input numeric h-8 pl-8 pr-8 text-[9px]" /><button type="button" onClick={() => setVisible((current) => ({ ...current, [provider]: !current[provider] }))} className="absolute right-2 top-2 text-muted-foreground hover:text-foreground" aria-label={`${visible[provider] ? "Hide" : "Show"} ${provider} key`}>{visible[provider] ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}</button></div></div>)}</div><p className="mt-2 text-[8px] leading-4 text-muted-foreground">Offline preview: only the configured status is retained; entered key text is discarded on save.</p></section>
    </div> : <div className="space-y-5 p-5">
      <div className="flex items-center gap-2"><SlidersHorizontal className="size-4 text-cyan" /><div><h3 className="text-xs font-medium">Account & risk rules</h3><p className="mt-0.5 text-[9px] text-muted-foreground">Starting balance applies when you reset the paper account.</p></div></div>
      <div className="grid gap-4 sm:grid-cols-2"><div><label className="label-caps mb-1.5 block text-[8px]">Starting balance · USD</label><input type="number" min="100" value={draft.startingBalance} onChange={(event) => setDraft((current) => ({ ...current, startingBalance: Number(event.target.value) }))} className="terminal-input numeric h-10 px-3 text-[11px]" /></div><div><label className="label-caps mb-1.5 block text-[8px]">Default leverage</label><select value={draft.defaultLeverage} onChange={(event) => setDraft((current) => ({ ...current, defaultLeverage: Number(event.target.value) }))} className="terminal-input numeric h-10 px-3 text-[11px]">{[1, 2, 5, 10, 20, 50].map((value) => <option key={value} value={value}>{value}x</option>)}</select></div><div><label className="label-caps mb-1.5 block text-[8px]">Max risk / trade · %</label><input type="number" min="0.1" max="100" step="0.1" value={draft.maxRisk} onChange={(event) => setDraft((current) => ({ ...current, maxRisk: Number(event.target.value) }))} className="terminal-input numeric h-10 px-3 text-[11px]" /></div><div><label className="label-caps mb-1.5 block text-[8px]">Daily loss limit · %</label><input type="number" min="1" max="100" value={draft.dailyLossLimit} onChange={(event) => setDraft((current) => ({ ...current, dailyLossLimit: Number(event.target.value) }))} className="terminal-input numeric h-10 px-3 text-[11px]" /></div></div>
      <div className="rounded-lg border border-gold/15 bg-gold/5 p-4"><div className="flex items-center gap-2 text-[10px] font-medium text-gold"><ShieldCheck className="size-4" />Pre-trade risk envelope</div><p className="mt-2 text-[9px] leading-5 text-muted-foreground">At the current {draft.maxRisk}% rule, a {formatStartingBalance(draft.startingBalance)} account risks at most <span className="numeric text-gold">{formatStartingBalance(draft.startingBalance * draft.maxRisk / 100)}</span> per idea. Liquidation assumes a 0.50% maintenance margin rate.</p></div>
      <div className="grid gap-4 sm:grid-cols-2"><div><label className="label-caps mb-1.5 block text-[8px]">Morning brief schedule</label><input type="time" value={draft.morningBrief} onChange={(event) => setDraft((current) => ({ ...current, morningBrief: event.target.value }))} className="terminal-input numeric h-10 px-3 text-[11px]" /></div><div className="flex items-center justify-between rounded-lg border border-border px-3"><div><div className="text-[10px] font-medium">Auto-voice</div><div className="mt-0.5 text-[8px] text-muted-foreground">Read completed AI responses</div></div><Toggle checked={draft.autoVoice} onChange={(autoVoice) => setDraft((current) => ({ ...current, autoVoice }))} label="Auto-voice" /></div></div>
    </div>}
    <div className="flex items-center justify-between border-t border-border bg-muted/20 px-5 py-4"><div className="flex items-center gap-1.5 text-[8px] text-muted-foreground"><DatabaseZap className="size-3" />Settings sync to FastAPI when available</div><button onClick={save} className="focus-ring flex items-center gap-2 rounded-lg bg-cyan px-4 py-2.5 text-[10px] font-semibold text-primary-foreground"><Save className="size-3.5" />Save settings</button></div>
  </Modal>;
}

function formatStartingBalance(value: number) {
  return `$${value.toFixed(2)}`;
}
