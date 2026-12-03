import type {
  ClosedTrade,
  ExitReason,
  Market,
  OpenOrderInput,
  PaperAccount,
  Position,
  Side,
  DeskSettings,
} from "./trading-types";

export const MAKER_FEE = 0.0002;
export const TAKER_FEE = 0.0006;
export const MAINTENANCE_MARGIN_RATE = 0.005;

export function liquidationPrice(entry: number, side: Side, leverage: number): number {
  if (entry <= 0 || leverage < 1) return 0;
  const offset = 1 / leverage - MAINTENANCE_MARGIN_RATE;
  return side === "LONG" ? entry * (1 - offset) : entry * (1 + offset);
}

export function unrealizedPnl(position: Pick<Position, "side" | "entry" | "mark" | "qty">): number {
  const direction = position.side === "LONG" ? 1 : -1;
  return (position.mark - position.entry) * position.qty * direction;
}

export function roe(pnl: number, margin: number): number {
  return margin > 0 ? (pnl / margin) * 100 : 0;
}

export function riskReward(entry: number, sl: number, tp: number, side: Side): number {
  const risk = Math.abs(entry - sl);
  const reward = Math.abs(tp - entry);
  if (risk <= 0 || reward <= 0) return 0;
  const valid = side === "LONG" ? sl < entry && tp > entry : sl > entry && tp < entry;
  return valid ? reward / risk : 0;
}

export function formatMoney(value: number, decimals = 2): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

export function formatPrice(value: number, precision = 2): string {
  return new Intl.NumberFormat("en-US", {
    minimumFractionDigits: precision,
    maximumFractionDigits: precision,
  }).format(value);
}

export function createAccount(startBalance = 500): PaperAccount {
  const now = Date.now();
  return {
    startBalance,
    balance: startBalance,
    realizedPnl: 0,
    maxDrawdown: 0,
    equityPeak: startBalance,
    positions: [],
    orders: [],
    trades: [],
    equityHistory: [{ time: now, equity: startBalance }],
  };
}

export function accountMetrics(account: PaperAccount) {
  const usedMargin = account.positions.reduce((sum, position) => sum + position.margin, 0);
  const pnl = account.positions.reduce((sum, position) => sum + unrealizedPnl(position), 0);
  const equity = account.balance + usedMargin + pnl;
  const winners = account.trades.filter((trade) => trade.pnl > 0).length;
  return {
    equity,
    available: account.balance,
    usedMargin,
    pnl,
    roe: roe(pnl, usedMargin),
    realized: account.realizedPnl,
    winRate: account.trades.length ? (winners / account.trades.length) * 100 : 0,
  };
}

export function assertRiskLimits(
  account: PaperAccount,
  input: OpenOrderInput,
  rules: Pick<DeskSettings, "maxRisk" | "dailyLossLimit">,
): void {
  const dayStart = new Date();
  dayStart.setHours(0, 0, 0, 0);
  const dailyPnl = account.trades
    .filter((trade) => trade.closedAt >= dayStart.getTime())
    .reduce((sum, trade) => sum + trade.pnl, 0);
  const dailyLimit = account.startBalance * rules.dailyLossLimit / 100;
  if (dailyPnl <= -dailyLimit) throw new Error(`Daily loss limit reached (${rules.dailyLossLimit}%). New orders are locked until tomorrow.`);
  if (input.sl !== undefined && input.sl > 0) {
    const estimatedRisk = Math.abs(input.entry - input.sl) * (input.margin * input.leverage / input.entry);
    const maxRisk = accountMetrics(account).equity * rules.maxRisk / 100;
    if (estimatedRisk > maxRisk + 1e-8) {
      throw new Error(`Estimated stop-loss risk $${estimatedRisk.toFixed(2)} exceeds the ${rules.maxRisk}% rule ($${maxRisk.toFixed(2)}).`);
    }
  }
}

export function openPosition(account: PaperAccount, input: OpenOrderInput): PaperAccount {
  const margin = Math.max(0, input.margin);
  const entry = input.entry;
  if (margin <= 0 || entry <= 0 || input.leverage < 1) throw new Error("Enter a valid margin and price.");
  if (input.side === "LONG" && ((input.tp !== undefined && input.tp <= entry) || (input.sl !== undefined && input.sl >= entry))) {
    throw new Error("For a LONG, take-profit must be above entry and stop-loss below entry.");
  }
  if (input.side === "SHORT" && ((input.tp !== undefined && input.tp >= entry) || (input.sl !== undefined && input.sl <= entry))) {
    throw new Error("For a SHORT, take-profit must be below entry and stop-loss above entry.");
  }
  const notional = margin * input.leverage;
  const openFee = notional * (input.feeRate ?? TAKER_FEE);
  const totalRequired = margin + openFee;
  if (totalRequired > account.balance + 1e-8) throw new Error("Insufficient available margin, including fees.");
  const now = Date.now();
  const position: Position = {
    id: `pos-${now}-${Math.random().toString(36).slice(2, 7)}`,
    symbol: input.symbol,
    side: input.side,
    leverage: input.leverage,
    margin,
    initialMargin: margin,
    qty: notional / entry,
    entry,
    mark: entry,
    liquidation: liquidationPrice(entry, input.side, input.leverage),
    ...(input.tp !== undefined && input.tp > 0 ? { tp: input.tp } : {}),
    ...(input.sl !== undefined && input.sl > 0 ? { sl: input.sl } : {}),
    openFee,
    openedAt: now,
    marginMode: input.marginMode,
  };
  const next = {
    ...account,
    balance: account.balance - totalRequired,
    positions: [...account.positions, position],
  };
  return appendEquity(next);
}

export function closePosition(
  account: PaperAccount,
  positionId: string,
  fraction = 1,
  exitPrice?: number,
  reason: ExitReason = "MANUAL",
): PaperAccount {
  const position = account.positions.find((item) => item.id === positionId);
  if (!position) return account;
  const safeFraction = Math.min(1, Math.max(0.01, fraction));
  const exit = exitPrice ?? position.mark;
  const qty = position.qty * safeFraction;
  const releasedMargin = position.margin * safeFraction;
  const gross = (exit - position.entry) * qty * (position.side === "LONG" ? 1 : -1);
  const openFeeShare = position.openFee * safeFraction;
  const closeFee = exit * qty * TAKER_FEE;
  const net = gross - openFeeShare - closeFee;
  const trade: ClosedTrade = {
    id: `trade-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    positionId,
    symbol: position.symbol,
    side: position.side,
    leverage: position.leverage,
    margin: releasedMargin,
    qty,
    entry: position.entry,
    exit,
    fees: openFeeShare + closeFee,
    pnl: net,
    roe: roe(net, releasedMargin),
    reason,
    closedAt: Date.now(),
  };
  const remaining = safeFraction >= 0.9999
    ? account.positions.filter((item) => item.id !== positionId)
    : account.positions.map((item) => item.id === positionId ? {
        ...item,
        margin: item.margin - releasedMargin,
        qty: item.qty - qty,
        openFee: item.openFee - openFeeShare,
      } : item);
  const next = {
    ...account,
    balance: account.balance + releasedMargin + gross - closeFee,
    realizedPnl: account.realizedPnl + net,
    positions: remaining,
    trades: [trade, ...account.trades],
  };
  return appendEquity(next);
}

export function updateAccountMarks(account: PaperAccount, markets: Market[]): PaperAccount {
  let next: PaperAccount = {
    ...account,
    positions: account.positions.map((position) => ({
      ...position,
      mark: markets.find((market) => market.symbol === position.symbol)?.price ?? position.mark,
    })),
  };

  const fillable = next.orders.filter((order) => {
    const price = markets.find((market) => market.symbol === order.symbol)?.price;
    if (!price) return false;
    return order.side === "LONG" ? price <= order.limitPrice : price >= order.limitPrice;
  });
  for (const order of fillable) {
    next = { ...next, orders: next.orders.filter((item) => item.id !== order.id) };
    try {
      next = openPosition(next, {
        symbol: order.symbol,
        side: order.side,
        leverage: order.leverage,
        margin: order.margin,
        entry: order.limitPrice,
        ...(order.tp !== undefined ? { tp: order.tp } : {}),
        ...(order.sl !== undefined ? { sl: order.sl } : {}),
        marginMode: order.marginMode,
      });
    } catch {
      // An order can lapse if other fills consumed the available balance.
    }
  }

  const triggered = next.positions.flatMap((position): { id: string; reason: ExitReason; price: number }[] => {
    if (position.side === "LONG") {
      if (position.mark <= position.liquidation) return [{ id: position.id, reason: "LIQUIDATED", price: position.liquidation }];
      if (position.sl && position.mark <= position.sl) return [{ id: position.id, reason: "SL_HIT", price: position.sl }];
      if (position.tp && position.mark >= position.tp) return [{ id: position.id, reason: "TP_HIT", price: position.tp }];
    } else {
      if (position.mark >= position.liquidation) return [{ id: position.id, reason: "LIQUIDATED", price: position.liquidation }];
      if (position.sl && position.mark >= position.sl) return [{ id: position.id, reason: "SL_HIT", price: position.sl }];
      if (position.tp && position.mark <= position.tp) return [{ id: position.id, reason: "TP_HIT", price: position.tp }];
    }
    return [];
  });

  for (const trigger of triggered) {
    next = closePosition(next, trigger.id, 1, trigger.price, trigger.reason);
  }
  return appendEquity(next);
}

export function appendEquity(account: PaperAccount): PaperAccount {
  const { equity } = accountMetrics(account);
  const equityPeak = Math.max(account.equityPeak, equity);
  const drawdown = equityPeak > 0 ? ((equityPeak - equity) / equityPeak) * 100 : 0;
  const last = account.equityHistory.at(-1);
  if (last && Math.abs(last.equity - equity) < 0.000001 && account.positions.length > 0) {
    return { ...account, equityPeak, maxDrawdown: Math.max(account.maxDrawdown, drawdown) };
  }
  return {
    ...account,
    equityPeak,
    maxDrawdown: Math.max(account.maxDrawdown, drawdown),
    equityHistory: [...account.equityHistory.slice(-79), { time: Date.now(), equity }],
  };
}
