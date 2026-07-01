import type { Market, Bet } from '../db/types.js';

export interface PayoutEntry {
  betId: string;
  playerAddress: string;
  playerNametag: string;
  originalStake: bigint;
  winnings: bigint;
  totalPayout: bigint;
}

export interface PayoutResult {
  payouts: PayoutEntry[];
  refunds: PayoutEntry[];  // Used when one side is empty
  platformFee: bigint;
  isRefund: boolean;       // true if one pool was empty — full refund mode
}

/**
 * Calculate pari-mutuel payout for a single bet.
 *
 * Formula (standard pari-mutuel, no platform fee in MVP):
 *   share      = betAmount * losingPool / winningPool
 *   totalPayout = betAmount + share
 *
 * This means:
 *   - Winners receive their original stake back PLUS a proportional share of the losing pool.
 *   - A bet of 100 UCT in a pool where winners have 200 UCT total and losers have 400 UCT
 *     gets: 100 + (100 * 400 / 200) = 100 + 200 = 300 UCT.
 *
 * @param betAmount      The size of this individual winning bet (base units, BigInt)
 * @param winningPool    Total staked on the winning side (base units, BigInt)
 * @param losingPool     Total staked on the losing side (base units, BigInt)
 * @returns              Total payout for this bet (stake + winnings)
 */
export function calculatePayout(
  betAmount: bigint,
  winningPool: bigint,
  losingPool: bigint,
): bigint {
  if (winningPool === 0n) throw new Error('Winning pool cannot be zero');
  if (losingPool === 0n) return betAmount; // No losers — winner just gets stake back
  // Pari-mutuel: original stake + proportional share of losing pool
  const winnings = (betAmount * losingPool) / winningPool;
  return betAmount + winnings;
}

/**
 * Calculate all payouts for a resolved market.
 * Handles the edge case where one side has no bets (full refund mode).
 *
 * @param market  The resolved market
 * @param bets    All CONFIRMED bets for this market
 * @returns       PayoutResult with payouts array and metadata
 */
export function calculateAllPayouts(market: Market, bets: Bet[]): PayoutResult {
  const confirmedBets = bets.filter(b => b.status === 'CONFIRMED');
  const outcome = market.outcome!;

  const winningBets = confirmedBets.filter(b => b.side === outcome);
  const losingBets = confirmedBets.filter(b => b.side !== outcome);

  const winningPool = BigInt(market.totalYesStake) > 0n || BigInt(market.totalNoStake) > 0n
    ? (outcome === 'YES' ? BigInt(market.totalYesStake) : BigInt(market.totalNoStake))
    : 0n;

  const losingPool = outcome === 'YES'
    ? BigInt(market.totalNoStake)
    : BigInt(market.totalYesStake);

  // Edge case: one side is empty → full refund to all bettors on the other side
  if (losingPool === 0n || winningPool === 0n) {
    const refunds: PayoutEntry[] = confirmedBets.map(bet => {
      const stake = BigInt(bet.amount);
      return {
        betId: bet.id,
        playerAddress: bet.playerAddress,
        playerNametag: bet.playerNametag,
        originalStake: stake,
        winnings: 0n,
        totalPayout: stake, // Full refund — no profit/loss
      };
    });
    return {
      payouts: [],
      refunds,
      platformFee: 0n,
      isRefund: true,
    };
  }

  // Normal pari-mutuel settlement
  const payouts: PayoutEntry[] = winningBets.map(bet => {
    const stake = BigInt(bet.amount);
    const totalPayout = calculatePayout(stake, winningPool, losingPool);
    return {
      betId: bet.id,
      playerAddress: bet.playerAddress,
      playerNametag: bet.playerNametag,
      originalStake: stake,
      winnings: totalPayout - stake,
      totalPayout,
    };
  });

  return {
    payouts,
    refunds: [],
    platformFee: 0n,
    isRefund: false,
  };
}
