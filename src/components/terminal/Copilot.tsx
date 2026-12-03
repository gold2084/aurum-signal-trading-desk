import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  ArrowUp,
  AudioLines,
  Bot,
  Check,
  ChevronDown,
  Copy,
  Gauge,
  Globe2,
  LineChart,
  Mic,
  ScanSearch,
  Sparkles,
  Square,
  Volume2,
  Zap,
} from "lucide-react";

import { cn } from "@/lib/utils";
import type { TradingDesk } from "@/hooks/use-trading-desk";
import { formatPrice } from "@/lib/trading-engine";
import { Panel, SymbolMark } from "./ui";

function InlineMarkdown({ text }: { text: string }) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return <>{parts.map((part, index) => part.startsWith("**") && part.endsWith("**") ? <strong key={index} className="font-medium text-foreground">{part.slice(2, -2)}</strong> : <span key={index}>{part}</span>)}</>;
}

function MarkdownMessage({ content }: { content: string }) {
  const lines = content.split("\n");
  const blocks: ReactNode[] = [];
  let index = 0;
  while (index < lines.length) {
    const line = lines[index] ?? "";
    if (line.startsWith("|")) {
      const tableLines: string[] = [];
      while (index < lines.length && (lines[index] ?? "").startsWith("|")) {
        tableLines.push(lines[index] ?? "");
        index += 1;
      }
      const rows = tableLines.filter((row) => !/^\|[\s:|-]+\|$/.test(row)).map((row) => row.split("|").slice(1, -1).map((cell) => cell.trim()));
      const [headers, ...body] = rows;
      blocks.push(
        <div key={`table-${index}`} className="my-4 overflow-x-auto rounded-lg border border-border bg-background/30">
          <table className="w-full min-w-[540px] border-collapse text-left">
            <thead><tr className="border-b border-border bg-muted/30">{headers?.map((header, cell) => <th key={cell} className="label-caps px-3 py-2.5 font-medium">{header}</th>)}</tr></thead>
            <tbody>{body.map((row, rowIndex) => <tr key={rowIndex} className="border-b border-border/60 last:border-0">{row.map((cell, cellIndex) => <td key={cellIndex} className={cn("numeric whitespace-nowrap px-3 py-2.5 text-[11px]", cell === "LONG" ? "text-long" : cell === "SHORT" ? "text-short" : "text-foreground/85")}>{cell}</td>)}</tr>)}</tbody>
          </table>
        </div>,
      );
      continue;
    }
    if (line.startsWith("## ")) {
      blocks.push(<h3 key={index} className="mb-2 mt-1 font-display text-base font-medium tracking-tight text-foreground">{line.slice(3)}</h3>);
    } else if (line.startsWith("- ")) {
      blocks.push(<div key={index} className="my-2 flex gap-2.5 text-xs leading-5 text-muted-foreground"><span className="mt-2 size-1 shrink-0 rounded-full bg-cyan" /><p><InlineMarkdown text={line.slice(2)} /></p></div>);
    } else if (line.trim()) {
      blocks.push(<p key={index} className="my-2.5 text-xs leading-6 text-muted-foreground"><InlineMarkdown text={line} /></p>);
    }
    index += 1;
  }
  return <div>{blocks}</div>;
}

const QUICK_ACTIONS = [
  { label: "Scan entire MEXC", detail: "Open highest-conviction paper setup", icon: ScanSearch, prompt: "Scan Entire MEXC & Open Best Paper" },
  { label: "Top long & short", detail: "Cross-model ranked opportunities", icon: Zap, prompt: "Top Long & Short Now" },
  { label: "Crypto regime check", detail: "Trend, breadth & volatility", icon: Gauge, prompt: "Crypto Regime Check" },
  { label: "30-day sentiment", detail: "Flows, narrative & positioning", icon: LineChart, prompt: "30-Day Sentiment" },
];

export function Copilot({ desk, onOpenScanner }: { desk: TradingDesk; onOpenScanner: () => void }) {
  const [input, setInput] = useState("");
  const [language, setLanguage] = useState("AUTO");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<{ stop: () => void } | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const audioChunks = useRef<Blob[]>([]);
  const wasStreaming = useRef(false);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    const latest = desk.messages.at(-1);
    if (wasStreaming.current && latest && !latest.streaming && desk.settings.autoVoice) void desk.speak(latest.content);
    wasStreaming.current = latest?.streaming ?? false;
  }, [desk.messages, desk.settings.autoVoice, desk.speak]);

  const runQuickAction = async (prompt: string) => {
    if (prompt.startsWith("Scan Entire")) {
      await desk.runScanner();
      const best = [...desk.opportunities].sort((a, b) => b.score - a.score)[0];
      if (best) desk.openTrade({ symbol: best.symbol, side: best.side, leverage: best.leverage, margin: best.margin, entry: best.price, tp: best.tp, sl: best.sl, marginMode: "ISOLATED" });
    }
    await desk.sendMessage(prompt);
  };

  const toggleMicrophone = async () => {
    if (listening) {
      recognitionRef.current?.stop();
      recorderRef.current?.stop();
      setListening(false);
      return;
    }
    if (desk.backendStatus === "online" && navigator.mediaDevices?.getUserMedia) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const recorder = new MediaRecorder(stream);
        audioChunks.current = [];
        recorder.ondataavailable = (event) => audioChunks.current.push(event.data);
        recorder.onstop = async () => {
          stream.getTracks().forEach((track) => track.stop());
          const form = new FormData();
          form.append("audio", new Blob(audioChunks.current), "voice.webm");
          try {
            const response = await fetch(`${desk.settings.baseUrl.replace(/\/$/, "")}/api/voice/stt`, { method: "POST", body: form });
            if (response.ok) {
              const data = await response.json() as { text?: string; transcript?: string };
              setInput(data.text ?? data.transcript ?? "");
            }
          } catch { /* Browser speech recognition remains available offline. */ }
        };
        recorder.start();
        recorderRef.current = recorder;
        setListening(true);
        return;
      } catch { /* Fall through to browser recognition. */ }
    }
    const SpeechRecognition = (window as unknown as { SpeechRecognition?: new () => {
      lang: string; interimResults: boolean; continuous: boolean;
      onresult: (event: { results: ArrayLike<{ 0: { transcript: string } }> }) => void;
      onend: () => void; start: () => void; stop: () => void;
    }; webkitSpeechRecognition?: new () => {
      lang: string; interimResults: boolean; continuous: boolean;
      onresult: (event: { results: ArrayLike<{ 0: { transcript: string } }> }) => void;
      onend: () => void; start: () => void; stop: () => void;
    } }).SpeechRecognition ?? (window as unknown as { webkitSpeechRecognition?: new () => {
      lang: string; interimResults: boolean; continuous: boolean;
      onresult: (event: { results: ArrayLike<{ 0: { transcript: string } }> }) => void;
      onend: () => void; start: () => void; stop: () => void;
    } }).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setInput("Voice input is unavailable in this browser. Type your strategy request here.");
      return;
    }
    const recognition = new SpeechRecognition();
    recognition.lang = language === "RO" ? "ro-RO" : "en-US";
    recognition.interimResults = false;
    recognition.continuous = false;
    recognition.onresult = (event) => setInput(event.results[0]?.[0]?.transcript ?? "");
    recognition.onend = () => setListening(false);
    recognitionRef.current = recognition;
    recognition.start();
    setListening(true);
  };

  const submit = () => {
    if (!input.trim()) return;
    void desk.sendMessage(input);
    setInput("");
  };

  return (
    <div className="view-enter mx-auto max-w-[1500px] p-4 lg:p-5">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="label-caps mb-2 flex items-center gap-2 text-cyan"><Sparkles className="size-3" />Multi-model intelligence</div>
          <h1 className="font-display text-2xl font-medium tracking-[-0.035em] lg:text-[28px]">Your market reasoning layer.</h1>
          <p className="mt-1.5 text-xs text-muted-foreground">Ask across MEXC, tokenized gold, market regime, and trade risk.</p>
        </div>
        <div className="flex items-center gap-2 rounded-full border border-long/15 bg-long/5 px-3 py-1.5 text-[10px] text-long"><span className="live-dot size-1.5 rounded-full bg-long" />6 models online <span className="text-muted-foreground">·</span><span className="numeric">42ms</span></div>
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_270px]">
        <div className="min-w-0">
          <div className="mb-4 grid gap-2 sm:grid-cols-2 2xl:grid-cols-4">
            {QUICK_ACTIONS.map((action, index) => (
              <button key={action.label} disabled={desk.sending || desk.scanning} onClick={() => void runQuickAction(action.prompt)} className="glass focus-ring group relative overflow-hidden rounded-lg p-3 text-left transition-all hover:-translate-y-0.5 hover:border-cyan/25 disabled:opacity-50">
                <div className="mb-3 flex items-center justify-between"><action.icon className={cn("size-4", index === 3 ? "text-gold" : "text-cyan")} strokeWidth={1.6} /><ArrowUp className="size-3 rotate-45 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" /></div>
                <div className="text-[11px] font-medium">{action.label}</div>
                <div className="mt-1 text-[9px] leading-4 text-muted-foreground">{action.detail}</div>
              </button>
            ))}
          </div>

          <Panel className="overflow-hidden">
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <div className="flex items-center gap-2.5"><div className="flex size-7 items-center justify-center rounded-md border border-cyan/20 bg-cyan/10"><Bot className="size-3.5 text-cyan" /></div><div><div className="text-xs font-medium">Desk Copilot</div><div className="label-caps mt-0.5 text-[8px]">Research thread · live context</div></div></div>
              <button onClick={onOpenScanner} className="focus-ring rounded-md border border-border px-2.5 py-1.5 text-[10px] text-muted-foreground transition-colors hover:bg-accent hover:text-foreground">Open scanner</button>
            </div>
            <div className="max-h-[530px] min-h-[330px] overflow-y-auto px-4 py-5 lg:px-6">
              <div className="mx-auto max-w-3xl space-y-5">
                {desk.messages.map((message) => (
                  <div key={message.id} className={cn("flex", message.role === "user" ? "justify-end" : "justify-start")}>
                    {message.role === "user" ? (
                      <div className="max-w-[80%] rounded-xl rounded-tr-sm border border-cyan/15 bg-cyan/8 px-4 py-3 text-xs leading-5 text-foreground">{message.content}</div>
                    ) : (
                      <div className="group w-full">
                        <div className="mb-2 flex items-center gap-2"><span className="flex size-5 items-center justify-center rounded bg-cyan/10"><Sparkles className="size-3 text-cyan" /></span><span className="label-caps text-[8px]">Trading Desk AI</span><span className="numeric text-[8px] text-muted-foreground">{new Date(message.time).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span></div>
                        <div className="pl-7"><MarkdownMessage content={message.content} />{message.streaming && <span className="ml-1 inline-block h-3.5 w-1 animate-pulse bg-cyan align-middle" />}</div>
                        {!message.streaming && message.content && <div className="ml-7 mt-3 flex gap-1 opacity-60 transition-opacity group-hover:opacity-100">
                          <button onClick={() => { void navigator.clipboard.writeText(message.content); setCopiedId(message.id); window.setTimeout(() => setCopiedId(null), 1500); }} className="focus-ring flex items-center gap-1.5 rounded px-2 py-1 text-[9px] text-muted-foreground hover:bg-muted hover:text-foreground">{copiedId === message.id ? <Check className="size-3 text-long" /> : <Copy className="size-3" />}{copiedId === message.id ? "Copied" : "Copy"}</button>
                          <button onClick={() => void desk.speak(message.content)} className="focus-ring flex items-center gap-1.5 rounded px-2 py-1 text-[9px] text-muted-foreground hover:bg-muted hover:text-foreground"><Volume2 className="size-3" />Read aloud</button>
                        </div>}
                      </div>
                    )}
                  </div>
                ))}
                <div ref={endRef} />
              </div>
            </div>
            <div className="p-3 pt-0">
              <div className="glass-raised mx-auto max-w-3xl rounded-xl border-cyan/10 p-2">
                <textarea value={input} onChange={(event) => setInput(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); submit(); } }} placeholder="Ask about a market, setup, or portfolio risk…" rows={2} className="w-full resize-none bg-transparent px-2 py-1.5 text-xs leading-5 text-foreground outline-none placeholder:text-muted-foreground/70" />
                <div className="flex items-center justify-between px-1 pb-0.5">
                  <div className="flex items-center gap-2">
                    <div className="relative flex items-center"><Globe2 className="pointer-events-none absolute left-2 size-3 text-muted-foreground" /><select value={language} onChange={(event) => setLanguage(event.target.value)} className="numeric h-7 appearance-none rounded-md border border-border bg-muted/30 pl-7 pr-6 text-[9px] text-muted-foreground outline-none"><option>AUTO</option><option>EN</option><option>RO</option></select><ChevronDown className="pointer-events-none absolute right-1.5 size-3 text-muted-foreground" /></div>
                    <span className="hidden text-[9px] text-muted-foreground sm:inline">Shift + Enter for new line</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button onClick={() => void toggleMicrophone()} className={cn("focus-ring flex size-8 items-center justify-center rounded-lg border transition-all", listening ? "mic-active border-short/30 bg-short/15 text-short" : "border-border text-muted-foreground hover:bg-accent hover:text-foreground")} aria-label={listening ? "Stop recording" : "Start voice input"}>{listening ? <Square className="size-3" /> : <Mic className="size-3.5" />}</button>
                    <button onClick={submit} disabled={!input.trim() || desk.sending} className="focus-ring flex h-8 items-center gap-2 rounded-lg bg-cyan px-3 text-[10px] font-semibold text-primary-foreground transition-all hover:brightness-110 disabled:opacity-40"><ArrowUp className="size-3.5" />Send</button>
                  </div>
                </div>
              </div>
            </div>
          </Panel>
        </div>

        <div className="space-y-4">
          <Panel className="p-4">
            <div className="label-caps mb-4 flex items-center justify-between">Market regime <span className="text-long">RISK-ON</span></div>
            <div className="mb-5 flex items-center gap-4">
              <div className="relative flex size-20 items-center justify-center rounded-full border-[5px] border-long/15 border-t-long border-r-long/70"><div className="text-center"><div className="numeric text-xl font-medium">72</div><div className="label-caps text-[7px]">Score</div></div></div>
              <div><div className="text-xs font-medium">Constructive</div><p className="mt-1 text-[10px] leading-4 text-muted-foreground">Spot-led breadth with moderate volatility.</p></div>
            </div>
            {[["Trend", 82], ["Breadth", 68], ["Sentiment", 74], ["Volatility", 51]].map(([label, value]) => <div key={label} className="mb-3 last:mb-0"><div className="mb-1.5 flex justify-between text-[9px]"><span className="text-muted-foreground">{label}</span><span className="numeric">{value}</span></div><div className="h-1 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-cyan/70" style={{ width: `${value}%` }} /></div></div>)}
          </Panel>
          <Panel className="overflow-hidden">
            <div className="label-caps flex items-center justify-between border-b border-border px-4 py-3">Live watchlist <AudioLines className="size-3 text-cyan" /></div>
            <div className="p-2">{desk.markets.slice(0, 4).map((market) => <div key={market.symbol} className="flex items-center gap-2.5 rounded-md px-2 py-2.5"><SymbolMark symbol={market.symbol} size="sm" /><div className="min-w-0 flex-1"><div className={cn("numeric text-[10px]", market.kind === "GOLD" && "text-gold")}>{market.symbol}</div><div className="numeric mt-0.5 text-[9px] text-muted-foreground">${formatPrice(market.price, market.precision)}</div></div><span className={cn("numeric text-[9px]", market.change24h >= 0 ? "text-long" : "text-short")}>{market.change24h >= 0 ? "+" : ""}{market.change24h.toFixed(2)}%</span></div>)}</div>
          </Panel>
          <div className="rounded-lg border border-gold/10 bg-gold/5 p-3 text-[9px] leading-4 text-muted-foreground"><span className="font-medium text-gold">Paper environment.</span> No real orders are routed. AI output is research, not financial advice.</div>
        </div>
      </div>
    </div>
  );
}
