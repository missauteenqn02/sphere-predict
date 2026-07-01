import { describe, it, expect } from 'vitest';
import { calculatePayout, calculateAllPayouts } from '../src/utils/payout.js';
import type { Market, Bet } from '../src/db/types.js';

// ─── Helpers ─────────────────────────────────────────────────────────────────

function makeBet(overrides: Partial<Bet> = {}): Bet {
  return {
    id: 'bet-1',
    marketId: 'market-1',
    playerNametag: 'alice',
    playerAddress: 'DIRECT://000abc',
    side: 'YES',
    amount: '1000',
    paymentRequestId: 'req-1',
    status: 'CONFIRMED',
    createdAt: Date.now(),
    ...overrides,
  };
}

function makeMarket(overrides: Partial<Market> = {}): Market {
  return {
    id: 'market-1',
    question: 'Test market?',
    description: 'Test',
    deadline: Date.now() + 3600_000,
    resolutionTime: Date.now() + 7200_000,
    resolutionSource: 'RNG',
    status: 'RESOLVED',
    outcome: 'YES',
    totalYesStake: '1000',
    totalNoStake: '1000',
    createdAt: Date.now() - 10_000,
    ...overrides,
  };
}

// ─── calculatePayout (unit) ───────────────────────────────────────────────────

describe('calculatePayout', () => {
  it('returns stake + full losing pool when only one winner', () => {
    // Winner bet 100, winning pool = 100, losing pool = 400
    // Expected: 100 + (100 * 400 / 100) = 100 + 400 = 500
    expect(calculatePayout(100n, 100n, 400n)).toBe(500n);
  });

  it('returns proportional share for multiple winners', () => {
    // Bet 100, winning pool = 200, losing pool = 400
    // share = 100 * 400 / 200 = 200; total = 300
    expect(calculatePayout(100n, 200n, 400n)).toBe(300n);
  });

  it('returns exactly double when pools are equal', () => {
    // Bet 500, winning pool = 1000, losing pool = 1000
    // share = 500 * 1000 / 1000 = 500; total = 1000
    expect(calculatePayout(500n, 1000n, 1000n)).toBe(1000n);
  });

  it('returns only stake when losing pool is zero (no losers)', () => {
    // No losing pool → winner just gets stake back (no winnings)
    expect(calculatePayout(500n, 1000n, 0n)).toBe(500n);
  });

  it('handles large BigInt values without overflow', () => {
    const betAmount = 1_000_000_000_000n;
    const winPool = 5_000_000_000_000n;
    const losePool = 3_000_000_000_000n;
    // share = 1T * 3T / 5T = 600B; total = 1.6T
    const result = calculatePayout(betAmount, winPool, losePool);
    expect(result).toBe(1_600_000_000_000n);
  });

  it('truncates (floors) when division is not exact — no floating point', () => {
    // Bet 1, winning pool = 3, losing pool = 10
    // share = 1 * 10 / 3 = 3 (integer division, floor)
    // total = 1 + 3 = 4
    expect(calculatePayout(1n, 3n, 10n)).toBe(4n);
  });

  it('throws when winning pool is zero', () => {
    expect(() => calculatePayout(100n, 0n, 500n)).toThrow('Winning pool cannot be zero');
  });
});

// ─── calculateAllPayouts (integration) ───────────────────────────────────────

describe('calculateAllPayouts', () => {
  it('calculates correct payouts for YES outcome with multiple bettors', () => {
    const market = makeMarket({
      outcome: 'YES',
      totalYesStake: '300',
      totalNoStake: '700',
    });
    const bets: Bet[] = [
      makeBet({ id: 'b1', side: 'YES', amount: '100', playerNametag: 'alice' }),
      makeBet({ id: 'b2', side: 'YES', amount: '200', playerNametag: 'bob' }),
      makeBet({ id: 'b3', side: 'NO', amount: '700', playerNametag: 'charlie' }),
    ];
    const result = calculateAllPayouts(market, bets);
    expect(result.isRefund).toBe(false);
    expect(result.payouts).toHaveLength(2);
    expect(result.refunds).toHaveLength(0);

    // alice: 100 + (100 * 700 / 300) = 100 + 233 = 333
    const alicePayout = result.payouts.find(p => p.playerNametag === 'alice');
    expect(alicePayout?.totalPayout).toBe(333n);

    // bob: 200 + (200 * 700 / 300) = 200 + 466 = 666
    const bobPayout = result.payouts.find(p => p.playerNametag === 'bob');
    expect(bobPayout?.totalPayout).toBe(666n);
  });

  it('calculates correct payouts for NO outcome', () => {
    const market = makeMarket({
      outcome: 'NO',
      totalYesStake: '500',
      totalNoStake: '500',
    });
    const bets: Bet[] = [
      makeBet({ id: 'b1', side: 'YES', amount: '500', playerNametag: 'alice' }),
      makeBet({ id: 'b2', side: 'NO', amount: '500', playerNametag: 'bob' }),
    ];
    const result = calculateAllPayouts(market, bets);
    expect(result.isRefund).toBe(false);
    expect(result.payouts).toHaveLength(1);
    expect(result.payouts[0].playerNametag).toBe('bob');
    // bob: 500 + (500 * 500 / 500) = 1000
    expect(result.payouts[0].totalPayout).toBe(1000n);
  });

  it('triggers REFUND mode when NO side has zero bets', () => {
    const market = makeMarket({
      outcome: 'YES',
      totalYesStake: '600',
      totalNoStake: '0',
    });
    const bets: Bet[] = [
      makeBet({ id: 'b1', side: 'YES', amount: '200', playerNametag: 'alice' }),
      makeBet({ id: 'b2', side: 'YES', amount: '400', playerNametag: 'bob' }),
    ];
    const result = calculateAllPayouts(market, bets);
    expect(result.isRefund).toBe(true);
    expect(result.payouts).toHaveLength(0);
    expect(result.refunds).toHaveLength(2);

    // Everyone gets their stake back
    const aliceRefund = result.refunds.find(r => r.playerNametag === 'alice');
    expect(aliceRefund?.totalPayout).toBe(200n);
    expect(aliceRefund?.winnings).toBe(0n);

    const bobRefund = result.refunds.find(r => r.playerNametag === 'bob');
    expect(bobRefund?.totalPayout).toBe(400n);
  });

  it('triggers REFUND mode when YES side has zero bets', () => {
    const market = makeMarket({
      outcome: 'NO',
      totalYesStake: '0',
      totalNoStake: '300',
    });
    const bets: Bet[] = [
      makeBet({ id: 'b1', side: 'NO', amount: '300', playerNametag: 'charlie' }),
    ];
    const result = calculateAllPayouts(market, bets);
    expect(result.isRefund).toBe(true);
    expect(result.refunds).toHaveLength(1);
    expect(result.refunds[0].totalPayout).toBe(300n);
  });

  it('handles a market with zero bets gracefully', () => {
    const market = makeMarket({
      outcome: 'YES',
      totalYesStake: '0',
      totalNoStake: '0',
    });
    const result = calculateAllPayouts(market, []);
    expect(result.isRefund).toBe(true);
    expect(result.payouts).toHaveLength(0);
    expect(result.refunds).toHaveLength(0);
    expect(result.platformFee).toBe(0n);
  });

  it('only counts CONFIRMED bets (ignores PENDING and CANCELLED)', () => {
    const market = makeMarket({
      outcome: 'YES',
      totalYesStake: '1000',
      totalNoStake: '1000',
    });
    const bets: Bet[] = [
      makeBet({ id: 'b1', side: 'YES', amount: '1000', status: 'CONFIRMED', playerNametag: 'alice' }),
      makeBet({ id: 'b2', side: 'NO', amount: '1000', status: 'CONFIRMED', playerNametag: 'bob' }),
      makeBet({ id: 'b3', side: 'YES', amount: '5000', status: 'PENDING', playerNametag: 'hacker' }),   // should be ignored
      makeBet({ id: 'b4', side: 'NO', amount: '5000', status: 'CANCELLED', playerNametag: 'hacker2' }), // should be ignored
    ];
    const result = calculateAllPayouts(market, bets);
    expect(result.isRefund).toBe(false);
    expect(result.payouts).toHaveLength(1);
    expect(result.payouts[0].playerNametag).toBe('alice');
    // alice: 1000 + (1000 * 1000 / 1000) = 2000
    expect(result.payouts[0].totalPayout).toBe(2000n);
  });
});
