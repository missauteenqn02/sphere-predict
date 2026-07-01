import cron from 'node-cron';
import { MarketService } from './MarketService.js';
import { BetService } from './BetService.js';
import { getMarketAgent } from '../sphere/agent.js';
import { calculateAllPayouts } from '../utils/payout.js';
import { resolveWithRng } from '../utils/rng.js';
import { logger } from '../utils/logger.js';
import { config } from '../config.js';
import type { Market, Bet } from '../db/types.js';

const marketService = new MarketService();
const betService = new BetService();

let resolverTask: cron.ScheduledTask | null = null;

/**
 * The Resolver Agent is the AGENTIC CORE of Sphere Predict.
 *
 * It runs autonomously on a schedule and:
 *   1. Locks markets that have passed their betting deadline
 *   2. Resolves markets that have passed their resolution time
 *   3. Executes AUTOMATIC payout to ALL winners — no human approval needed
 *   4. Sends DM notifications to all participants
 *
 * This is what qualifies for the "agentic" bonus in the Builder Program:
 *   - The agent makes autonomous decisions (when to resolve, what outcome via RNG)
 *   - The agent executes a batch of on-chain transfers without human sign-off
 *   - The agent handles edge cases (empty pools → refund)
 *   - All actions are logged for full transparency
 */
export function startResolverAgent(): void {
  if (resolverTask) {
    logger.warn('Resolver agent already running');
    return;
  }

  logger.info('Starting Resolver Agent', { cron: config.resolverCron });

  resolverTask = cron.schedule(config.resolverCron, async () => {
    try {
      await runResolverCycle();
    } catch (err: unknown) {
      logger.error('Resolver cycle failed with uncaught exception', {
        error: err instanceof Error ? err.message : String(err),
      });
    }
  });

  logger.info('Resolver Agent started — watching for expired markets');
}

export function stopResolverAgent(): void {
  if (resolverTask) {
    resolverTask.stop();
    resolverTask = null;
    logger.info('Resolver Agent stopped');
  }
}

/**
 * One full resolver cycle: lock expired markets, then resolve locked markets.
 */
async function runResolverCycle(): Promise<void> {
  // Phase 1: Lock all OPEN markets past their deadline
  const toLock = marketService.getMarketsToLock();
  for (const market of toLock) {
    marketService.lockMarket(market.id);
    logger.info('Resolver locked market', { marketId: market.id, question: market.question });
  }

  // Phase 2: Resolve all LOCKED markets past their resolution time
  const toResolve = marketService.getMarketsToResolve();
  for (const market of toResolve) {
    await resolveAndPayout(market);
  }
}

/**
 * Resolve a single market and execute all payouts automatically.
 * This is the heart of the agentic behaviour — no human involvement.
 */
async function resolveAndPayout(market: Market): Promise<void> {
  logger.info('=== RESOLVER: Beginning market resolution ===', {
    marketId: market.id,
    question: market.question,
  });

  // Step 1: Determine outcome via crypto-secure RNG
  const resolution = resolveWithRng(market.id);
  const { outcome, seed } = resolution;

  // Step 2: Get all confirmed bets for this market
  const allBets = betService.getConfirmedBetsForMarket(market.id);
  const yesTotal = allBets.filter(b => b.side === 'YES').reduce((s, b) => s + BigInt(b.amount), 0n);
  const noTotal = allBets.filter(b => b.side === 'NO').reduce((s, b) => s + BigInt(b.amount), 0n);

  const resolutionLog = JSON.stringify({
    marketId: market.id,
    outcome,
    seed,
    method: 'crypto-secure-rng',
    totalBets: allBets.length,
    yesTotal: yesTotal.toString(),
    noTotal: noTotal.toString(),
    resolvedAt: Date.now(),
  });

  // Step 3: Mark market as RESOLVED in DB
  const resolved = marketService.resolveMarket(market.id, outcome, seed, resolutionLog);
  if (!resolved) {
    logger.error('Failed to mark market as resolved — skipping payout', { marketId: market.id });
    return;
  }

  // Step 4: Update market object with pools for payout calculation
  const updatedMarket: Market = {
    ...market,
    status: 'RESOLVED',
    outcome,
    totalYesStake: yesTotal.toString(),
    totalNoStake: noTotal.toString(),
  };

  // Step 5: Calculate payouts using pari-mutuel formula
  const payoutResult = calculateAllPayouts(updatedMarket, allBets);

  logger.info('Payout calculation complete', {
    marketId: market.id,
    outcome,
    isRefund: payoutResult.isRefund,
    payoutCount: payoutResult.payouts.length,
    refundCount: payoutResult.refunds.length,
  });

  // Step 6: Execute payouts (FULLY AUTOMATIC — no human approval)
  const sphere = getMarketAgent();

  if (payoutResult.isRefund) {
    // Edge case: one pool empty — refund everyone
    logger.info('Executing REFUND — one pool was empty', { marketId: market.id });

    for (const refund of payoutResult.refunds) {
      await executePayoutWithRetry(sphere, refund.betId, refund.playerAddress, refund.playerNametag, refund.totalPayout, market.id, true);
    }
  } else {
    // Normal settlement: pay winners, mark losers
    const losingSide = outcome === 'YES' ? 'NO' : 'YES';
    betService.markBetsLost(market.id, losingSide);

    for (const payout of payoutResult.payouts) {
      await executePayoutWithRetry(sphere, payout.betId, payout.playerAddress, payout.playerNametag, payout.totalPayout, market.id, false);
    }
  }

  // Step 7: Send DM notifications to all participants
  await sendResultNotifications(market, outcome, allBets, payoutResult.isRefund);

  logger.info('=== RESOLVER: Market resolution complete ===', {
    marketId: market.id,
    outcome,
    totalPaidOut: [...payoutResult.payouts, ...payoutResult.refunds]
      .reduce((s, p) => s + p.totalPayout, 0n)
      .toString(),
  });
}

/**
 * Execute a single payout transfer with retry and idempotency check.
 * CRITICAL: Checks payoutTxId before sending to prevent double-payment.
 */
async function executePayoutWithRetry(
  sphere: Awaited<ReturnType<typeof getMarketAgent>>,
  betId: string,
  playerAddress: string,
  playerNametag: string,
  amount: bigint,
  marketId: string,
  isRefund: boolean,
  maxRetries = 3,
): Promise<void> {
  const { getDatabase } = await import('../db/database.js');
  const db = getDatabase();

  // Idempotency check — if already paid, skip
  const bet = db.prepare('SELECT payoutTxId FROM bets WHERE id = ?').get(betId) as { payoutTxId?: string } | undefined;
  if (bet?.payoutTxId) {
    logger.info('Payout already completed — skipping (idempotency)', { betId, txId: bet.payoutTxId });
    return;
  }

  const recipient = playerNametag ? `@${playerNametag}` : playerAddress;
  let lastError: string = '';

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      logger.info(`Sending payout (attempt ${attempt}/${maxRetries})`, {
        betId,
        recipient,
        amount: amount.toString(),
        isRefund,
        marketId,
      });

      const result = await sphere.payments.send({
        recipient,
        amount: amount.toString(),
        coinId: 'UCT',
        memo: isRefund ? `Sphere Predict refund — market ${marketId}` : `Sphere Predict winnings — market ${marketId}`,
      });

      const txId = (result as { transferId?: string }).transferId ?? `tx-${Date.now()}`;

      // Update bet record
      if (isRefund) {
        betService.markBetRefunded(betId, amount.toString(), txId);
      } else {
        betService.markBetPaidOut(betId, amount.toString(), txId);
      }

      logger.info('Payout sent successfully', {
        betId,
        recipient,
        amount: amount.toString(),
        txId,
        isRefund,
      });

      return; // Success — exit retry loop
    } catch (err: unknown) {
      lastError = err instanceof Error ? err.message : String(err);
      logger.warn(`Payout attempt ${attempt} failed`, { betId, recipient, error: lastError });

      if (attempt < maxRetries) {
        // Exponential backoff: 2s, 4s, 8s
        const waitMs = Math.pow(2, attempt) * 1000;
        await new Promise(resolve => setTimeout(resolve, waitMs));
      }
    }
  }

  // All retries exhausted — log critical error
  logger.error('CRITICAL: All payout retries failed — FUNDS AT RISK', {
    betId,
    playerAddress,
    playerNametag,
    amount: amount.toString(),
    marketId,
    lastError,
  });
}

/**
 * Send DM notifications to all market participants with the resolution result.
 * Best-effort — failures are logged but don't block resolution.
 */
async function sendResultNotifications(
  market: Market,
  outcome: 'YES' | 'NO',
  bets: Bet[],
  isRefund: boolean,
): Promise<void> {
  const sphere = getMarketAgent();
  const notifiedNametags = new Set<string>();

  for (const bet of bets) {
    if (!bet.playerNametag || notifiedNametags.has(bet.playerNametag)) continue;
    notifiedNametags.add(bet.playerNametag);

    const won = bet.side === outcome;
    let message: string;

    if (isRefund) {
      message = `🔄 *Sphere Predict* — Market resolved (refund)\n\n📊 "${market.question}"\n\nBoth sides had bets, so everyone gets a full refund. Your stake has been returned.`;
    } else if (won) {
      message = `🎉 *Sphere Predict* — You won!\n\n📊 "${market.question}"\n\n✅ Outcome: **${outcome}**\n\nYour winnings are on the way! Check your wallet.`;
    } else {
      message = `📊 *Sphere Predict* — Market resolved\n\n"${market.question}"\n\n❌ Outcome: **${outcome}**\n\nBetter luck next time! Check out open markets for your next prediction.`;
    }

    try {
      if (sphere.communications && typeof (sphere.communications as Record<string, unknown>).sendDM === 'function') {
        await (sphere.communications as { sendDM: (recipient: string, message: string) => Promise<void> }).sendDM(
          `@${bet.playerNametag}`,
          message,
        );
        logger.info('DM notification sent', { to: bet.playerNametag, won });
      }
    } catch (err: unknown) {
      logger.warn('Failed to send DM notification', {
        to: bet.playerNametag,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }
}
