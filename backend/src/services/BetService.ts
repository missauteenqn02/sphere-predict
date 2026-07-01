import { v4 as uuidv4 } from 'uuid';
import { getDatabase } from '../db/database.js';
import type { Bet, CreateBetIntentInput } from '../db/types.js';
import { MarketService } from './MarketService.js';
import { getMarketAgent, getAgentAddress } from '../sphere/agent.js';
import { config } from '../config.js';
import { logger } from '../utils/logger.js';

const marketService = new MarketService();

export class BetService {
  /**
   * Step 1: Create a bet intent.
   * The Market Agent sends a payment request to the player's nametag.
   * The player must pay this request within the timeout to confirm the bet.
   *
   * @returns The bet record with status PENDING and the payment request ID
   */
  async createBetIntent(input: CreateBetIntentInput): Promise<Bet> {
    const db = getDatabase();

    // Validate market is still OPEN
    const market = marketService.getMarket(input.marketId);
    if (!market) throw new Error(`Market ${input.marketId} not found`);
    if (market.status !== 'OPEN') throw new Error(`Market is ${market.status} — bets not accepted`);
    if (market.deadline <= Date.now()) throw new Error('Market has passed its deadline');

    // Validate amount
    const amount = BigInt(input.amount);
    if (amount <= 0n) throw new Error('Bet amount must be positive');

    const sphere = getMarketAgent();
    const betId = uuidv4();

    // Encode market + side into payment request message for traceability
    const message = `BET:${input.marketId}:${input.side}:${betId}`;

    logger.info('Sending payment request to player', {
      betId,
      marketId: input.marketId,
      playerNametag: input.playerNametag,
      side: input.side,
      amount: input.amount,
    });

    // Send payment request — Market Agent requests funds from player
    const requestResult = await sphere.payments.sendPaymentRequest(
      input.playerNametag,
      {
        amount: input.amount,
        coinId: 'UCT',
        message,
      },
    );

    if (!requestResult.success || !requestResult.requestId) {
      throw new Error(`Failed to send payment request: ${requestResult.error ?? 'unknown error'}`);
    }

    const bet: Bet = {
      id: betId,
      marketId: input.marketId,
      playerNametag: input.playerNametag,
      playerAddress: input.playerAddress,
      side: input.side,
      amount: input.amount,
      paymentRequestId: requestResult.requestId,
      status: 'PENDING',
      createdAt: Date.now(),
    };

    db.prepare(`
      INSERT INTO bets (id, marketId, playerNametag, playerAddress, side, amount, paymentRequestId, status, createdAt)
      VALUES (@id, @marketId, @playerNametag, @playerAddress, @side, @amount, @paymentRequestId, @status, @createdAt)
    `).run(bet);

    logger.info('Bet intent created', {
      betId,
      paymentRequestId: requestResult.requestId,
      playerNametag: input.playerNametag,
    });

    // Start background confirmation listener (non-blocking)
    this.awaitBetConfirmation(betId, requestResult.requestId, input.marketId, input.side, input.amount);

    return bet;
  }

  /**
   * Step 2: Wait for the player to pay the payment request.
   * Runs in the background. When paid, updates bet to CONFIRMED and
   * adds the stake to the market pool.
   *
   * If the player doesn't pay within the timeout, the bet is CANCELLED.
   */
  private async awaitBetConfirmation(
    betId: string,
    requestId: string,
    marketId: string,
    side: 'YES' | 'NO',
    amount: string,
  ): Promise<void> {
    const db = getDatabase();
    const sphere = getMarketAgent();

    try {
      logger.info('Awaiting payment response', {
        betId,
        requestId,
        timeoutMs: config.betPaymentTimeoutMs,
      });

      // Wait for player to pay — SDK handles polling internally
      const response = await sphere.payments.waitForPaymentResponse(
        requestId,
        config.betPaymentTimeoutMs,
      );

      if (response.responseType === 'paid') {
        // Payment received — confirm the bet
        const now = Date.now();
        db.prepare(`
          UPDATE bets SET status = 'CONFIRMED', confirmedAt = ?
          WHERE id = ?
        `).run(now, betId);

        // Add stake to market pool
        marketService.addStake(marketId, side, amount);

        logger.info('Bet confirmed — payment received!', {
          betId,
          requestId,
          transferId: response.transferId,
          amount,
          side,
          marketId,
        });
      } else {
        // Rejected or timeout
        db.prepare(`UPDATE bets SET status = 'CANCELLED' WHERE id = ?`).run(betId);
        logger.info('Bet cancelled — payment not received', {
          betId,
          requestId,
          responseType: response.responseType,
        });
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);

      if (message.includes('timeout') || message.includes('TIMEOUT')) {
        // Payment request timed out
        db.prepare(`UPDATE bets SET status = 'CANCELLED' WHERE id = ?`).run(betId);
        logger.info('Bet cancelled — payment request timed out', { betId, requestId });
      } else {
        // Unexpected error — log but don't crash
        logger.error('Error awaiting bet confirmation', { betId, requestId, error: message });
        db.prepare(`UPDATE bets SET status = 'CANCELLED' WHERE id = ?`).run(betId);
      }
    }
  }

  /**
   * Get all bets for a specific market.
   */
  getBetsForMarket(marketId: string): Bet[] {
    const db = getDatabase();
    return db.prepare('SELECT * FROM bets WHERE marketId = ? ORDER BY createdAt ASC').all(marketId) as Bet[];
  }

  /**
   * Get a player's bet history across all markets.
   */
  getPlayerBets(playerNametag: string): Bet[] {
    const db = getDatabase();
    return db.prepare('SELECT * FROM bets WHERE playerNametag = ? ORDER BY createdAt DESC').all(playerNametag) as Bet[];
  }

  /**
   * Get all CONFIRMED bets for a market (for payout calculation).
   */
  getConfirmedBetsForMarket(marketId: string): Bet[] {
    const db = getDatabase();
    return db.prepare(`
      SELECT * FROM bets WHERE marketId = ? AND status = 'CONFIRMED'
    `).all(marketId) as Bet[];
  }

  /**
   * Mark a bet as PAID_OUT with the on-chain transfer ID.
   */
  markBetPaidOut(betId: string, payoutAmount: string, payoutTxId: string): void {
    const db = getDatabase();
    db.prepare(`
      UPDATE bets
      SET status = 'PAID_OUT', payoutAmount = ?, payoutTxId = ?, paidAt = ?
      WHERE id = ?
    `).run(payoutAmount, payoutTxId, Date.now(), betId);
  }

  /**
   * Mark a bet as REFUNDED (used when one pool is empty).
   */
  markBetRefunded(betId: string, refundAmount: string, refundTxId: string): void {
    const db = getDatabase();
    db.prepare(`
      UPDATE bets
      SET status = 'REFUNDED', payoutAmount = ?, payoutTxId = ?, paidAt = ?
      WHERE id = ?
    `).run(refundAmount, refundTxId, Date.now(), betId);
  }

  /**
   * Mark all confirmed bets on the losing side as LOST.
   */
  markBetsLost(marketId: string, losingSide: 'YES' | 'NO'): void {
    const db = getDatabase();
    db.prepare(`
      UPDATE bets SET status = 'LOST'
      WHERE marketId = ? AND side = ? AND status = 'CONFIRMED'
    `).run(marketId, losingSide);
    logger.info('Losing bets marked', { marketId, losingSide });
  }
}
