import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";

import { useTradingDesk } from "@/hooks/use-trading-desk";
import type { ViewId } from "@/lib/trading-types";
import { TerminalShell } from "@/components/terminal/Shell";
import { Copilot } from "@/components/terminal/Copilot";
import { Scanner } from "@/components/terminal/Scanner";
import { Exchange } from "@/components/terminal/Exchange";
import { AlertsModal, AlertsView } from "@/components/terminal/Alerts";
import { SettingsModal } from "@/components/terminal/SettingsModal";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Trading Desk AI · Crypto & Gold Futures Terminal" },
      { name: "description", content: "Scan MEXC and gold markets with six AI models, then execute realistic leveraged paper trades with live P&L, liquidation, fees, TP and SL." },
      { property: "og:title", content: "Trading Desk AI · Crypto & Gold Futures Terminal" },
      { property: "og:description", content: "Institutional-grade AI market intelligence and a realistic MEXC-style paper futures exchange." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: TradingDeskApp,
});

function TradingDeskApp() {
  const desk = useTradingDesk();
  const [activeView, setActiveView] = useState<ViewId>("exchange");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [alertsOpen, setAlertsOpen] = useState(false);
  return (
    <>
      <TerminalShell desk={desk} active={activeView} onChange={setActiveView} onAlerts={() => setAlertsOpen(true)} onSettings={() => setSettingsOpen(true)}>
        {activeView === "copilot" && <Copilot desk={desk} onOpenScanner={() => setActiveView("scanner")} />}
        {activeView === "scanner" && <Scanner desk={desk} onOpened={() => setActiveView("exchange")} />}
        {activeView === "exchange" && <Exchange desk={desk} />}
        {activeView === "alerts" && <AlertsView desk={desk} />}
      </TerminalShell>
      {settingsOpen && <SettingsModal desk={desk} onClose={() => setSettingsOpen(false)} />}
      {alertsOpen && <AlertsModal desk={desk} onClose={() => setAlertsOpen(false)} />}
    </>
  );
}
