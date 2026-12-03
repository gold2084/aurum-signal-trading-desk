export type Side = "LONG" | "SHORT";
export type MarginMode = "ISOLATED" | "CROSS";
export type OrderType = "MARKET" | "LIMIT";
export type ExitReason = "TP_HIT" | "SL_HIT" | "LIQUIDATED" | "MANUAL";
export type ViewId = "copilot" | "scanner" | "exchange" | "alerts";

export interface Market {
  symbol: string;
  name: string;
  price: number;
  change24h: number;
  volume: number;
  high: number;
  low: number;
  kind: "CRYPTO" | "GOLD";
  precision: number;
}

export interface Position {
  id: string;
  symbol: string;
  side: Side;
  leverage: number;
  margin: number;
  initialMargin: number;
  qty: number;
  entry: number;
  mark: number;
  liquidation: number;
  tp?: number;
  sl?: number;
  openFee: number;
  openedAt: number;
  marginMode: MarginMode;
}

export interface PendingOrder {
  id: string;
  symbol: string;
  side: Side;
  leverage: number;
  margin: number;
  limitPrice: number;
  tp?: number;
  sl?: number;
  createdAt: number;
  marginMode: MarginMode;
}

export interface ClosedTrade {
  id: string;
  positionId: string;
  symbol: string;
  side: Side;
  leverage: number;
  margin: number;
  qty: number;
  entry: number;
  exit: number;
  fees: number;
  pnl: number;
  roe: number;
  reason: ExitReason;
  closedAt: number;
}

export interface EquityPoint {
  time: number;
  equity: number;
}

export interface PaperAccount {
  startBalance: number;
  balance: number;
  realizedPnl: number;
  maxDrawdown: number;
  equityPeak: number;
  positions: Position[];
  orders: PendingOrder[];
  trades: ClosedTrade[];
  equityHistory: EquityPoint[];
}

export interface OpenOrderInput {
  symbol: string;
  side: Side;
  leverage: number;
  margin: number;
  entry: number;
  tp?: number;
  sl?: number;
  marginMode: MarginMode;
  feeRate?: number;
}

export interface Opportunity {
  id: string;
  symbol: string;
  side: Side;
  score: number;
  kronos: number;
  winRate: number;
  change24h: number;
  price: number;
  margin: number;
  leverage: number;
  sl: number;
  tp: number;
  selected: boolean;
}

export interface PriceAlert {
  id: string;
  symbol: string;
  condition: "ABOVE" | "BELOW";
  target: number;
  active: boolean;
  createdAt: number;
  triggeredAt?: number;
}

export interface LogEntry {
  id: string;
  type: "TRADE" | "AI" | "SYSTEM" | "ALERT";
  message: string;
  time: number;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  time: number;
  streaming?: boolean;
}

export interface DeskSettings {
  baseUrl: string;
  startingBalance: number;
  defaultLeverage: number;
  maxRisk: number;
  dailyLossLimit: number;
  morningBrief: string;
  autoVoice: boolean;
  configuredKeys: Record<string, boolean>;
}
