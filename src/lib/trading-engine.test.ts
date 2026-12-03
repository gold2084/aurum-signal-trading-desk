import { describe, expect, it } from "vitest";

import type { Market } from "./trading-types";
import {
  accountMetrics,
  assertRiskLimits,
  closePosition,
  createAccount,
  liquidationPrice,
  openPosition,
  riskReward,
  unrealizedPnl,
  updateAccountMarks,
} from "./trading-engine";

const baseInput = { symbol: "BTCUSDT", side: "LONG" as const, leverage: 10, margin: 50, entry: 100, marginMode: "ISOLATED" as const };

function market(price: number): Market {
  return { symbol: "BTCUSDT", name: "Bitcoin", price, change24h: 0, volume: 0, high: price, low: price, kind: "CRYPTO", precision: 2 };
}

describe("futures paper engine", () => {
  it("calculates long and short liquidation with 0.5% maintenance margin", () => {
    expect(liquidationPrice(100, "LONG", 10)).toBeCloseTo(90.5);
    expect(liquidationPrice(100, "SHORT", 10)).toBeCloseTo(109.5);
    expect(liquidationPrice(100, "LONG", 1)).toBeCloseTo(0.5);
  });

  it("locks $50 margin and deducts the $0.30 taker fee on a 10x open", () => {
    const account = openPosition(createAccount(500), baseInput);
    expect(account.balance).toBeCloseTo(449.7);
    expect(account.positions[0]?.qty).toBe(5);
    expect(account.positions[0]?.openFee).toBeCloseTo(0.3);
    expect(accountMetrics(account).equity).toBeCloseTo(499.7);
    expect(accountMetrics(account).usedMargin).toBe(50);
  });

  it("calculates live long P&L and ROE from mark price", () => {
    const account = openPosition(createAccount(500), baseInput);
    const position = { ...account.positions[0]!, mark: 110 };
    expect(unrealizedPnl(position)).toBe(50);
    expect(accountMetrics({ ...account, positions: [position] }).roe).toBe(100);
  });

  it("releases half the margin and allocates half of both fees on a 50% close", () => {
    const account = openPosition(createAccount(500), baseInput);
    const closed = closePosition(account, account.positions[0]!.id, 0.5, 110);
    expect(closed.balance).toBeCloseTo(499.535);
    expect(closed.positions[0]?.margin).toBe(25);
    expect(closed.trades[0]?.fees).toBeCloseTo(0.315);
    expect(closed.trades[0]?.pnl).toBeCloseTo(24.685);
    expect(closed.trades[0]?.roe).toBeCloseTo(98.74);
  });

  it("triggers a long take-profit at the exact target and records TP_HIT", () => {
    const account = openPosition(createAccount(500), { ...baseInput, tp: 110, sl: 95 });
    const updated = updateAccountMarks(account, [market(110)]);
    expect(updated.positions).toHaveLength(0);
    expect(updated.trades[0]?.reason).toBe("TP_HIT");
    expect(updated.trades[0]?.exit).toBe(110);
  });

  it("triggers a short stop-loss when price rises to the stop", () => {
    const account = openPosition(createAccount(500), { ...baseInput, side: "SHORT", tp: 90, sl: 105 });
    const updated = updateAccountMarks(account, [market(105)]);
    expect(updated.trades[0]?.reason).toBe("SL_HIT");
    expect(updated.trades[0]?.exit).toBe(105);
  });

  it("liquidates a long at $90.50 when the mark breaches liquidation", () => {
    const account = openPosition(createAccount(500), baseInput);
    const updated = updateAccountMarks(account, [market(90)]);
    expect(updated.trades[0]?.reason).toBe("LIQUIDATED");
    expect(updated.trades[0]?.exit).toBeCloseTo(90.5);
  });

  it("rejects an order when margin plus the opening fee exceeds available balance", () => {
    expect(() => openPosition(createAccount(500), { ...baseInput, margin: 500 })).toThrow("Insufficient available margin");
  });

  it("enforces a 2% maximum stop-loss risk on a $500 account", () => {
    const account = createAccount(500);
    expect(() => assertRiskLimits(account, { ...baseInput, sl: 95 }, { maxRisk: 2, dailyLossLimit: 10 })).toThrow("exceeds the 2% rule");
    expect(() => assertRiskLimits(account, { ...baseInput, sl: 99 }, { maxRisk: 2, dailyLossLimit: 10 })).not.toThrow();
  });

  it("locks new orders after a 10% daily loss on a $500 account", () => {
    const account = createAccount(500);
    account.trades = [{ id: "loss", positionId: "p", symbol: "BTCUSDT", side: "LONG", leverage: 10, margin: 50, qty: 5, entry: 100, exit: 90, fees: 0.6, pnl: -50.6, roe: -101.2, reason: "SL_HIT", closedAt: Date.now() }];
    expect(() => assertRiskLimits(account, baseInput, { maxRisk: 2, dailyLossLimit: 10 })).toThrow("Daily loss limit reached");
  });

  it("computes a valid 2:1 long reward-to-risk ratio", () => {
    expect(riskReward(100, 95, 110, "LONG")).toBe(2);
    expect(riskReward(100, 105, 110, "LONG")).toBe(0);
  });
});
