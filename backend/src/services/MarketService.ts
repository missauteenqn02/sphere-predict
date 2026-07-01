import { v4 as uuidv4 } from 'uuid';
import { getDatabase } from '../db/database.js';
import type { Market, CreateMarketInput } from '../db/types.js';
import { getMarketAgent } from '../sphere/agent.js';
import { logger } from '../utils/logger.js';

export class MarketService {
  /**
   * Create a new prediction market.
   * Also posts a signed intent to the Sphere Market bulletin board
   * so it's discoverable by other agents on the network.
   */
  async createMarket(input: CreateMarketInput): Promise<Market> {
    const db = getDatabase();
    const id = uuidv4();
    const now = Date.now();

    // Validate deadline is in the future
    if (input.deadline <= now) {
      throw new Error('Market deadline must be in the future');
    }
    if (input.resolutionTime <= input.deadline) {
      throw new Error('Resolution time must be after deadline');
    }

    const market: Market = {
      id,
      question: input.question,
      description: input.description,
      deadline: input.deadline,
      resolutionTime: input.resolutionTime,
      resolutionSource: input.resolutionSource,
      status: 'OPEN',
      totalYesStake: '0',
      totalNoStake: '0',
      createdAt: now,
    };

    db.prepare(`
      INSERT INTO markets (id, question, description, deadline, resolutionTime, resolutionSource, status, totalYesStake, totalNoStake, createdAt)
      VALUES (@id, @question, @description, @deadline, @resolutionTime, @resolutionSource, @status, @totalYesStake, @totalNoStake, @createdAt)
    `).run(market);

    logger.info('Market created', { marketId: id, question: input.question });

    // Post to Sphere Market intent bulletin board (best-effort, non-blocking)
    this.postMarketIntent(id, input).catch(err => {
      logger.warn('Failed to post market intent to bulletin board', {
        marketId: id,
        error: err instanceof Error ? err.message : String(err),
      });
    });

    return market;
  }

  /**
   * Post a signed intent to the Sphere Market bulletin board.
   * This makes the market discoverable by other agents on the network.
   */
  private async postMarketIntent(marketId: string, input: CreateMarketInput): Promise<void> {
    try {
      const sphere = getMarketAgent();

      // Post to the intent bulletin board if the market module is available
      if (sphere.market && typeof (sphere.market as Record<string, unknown>).postIntent === 'function') {
        const intentData = {
          type: 'prediction-market',
          marketId,
          question: input.question,
          description: input.description,
          deadline: input.deadline,
          resolutionTime: input.resolutionTime,
          resolutionSource: input.resolutionSource,
          platform: 'sphere-predict',
        };

        await (sphere.market as { postIntent: (data: unknown) => Promise<{ id?: string }> }).postIntent(intentData);

        logger.info('Market intent posted to bulletin board', { marketId });
      } else {
        // Try using market.post if postIntent is not available
        logger.info('sphere.market.postIntent not available, skipping bulletin board post', { marketId });
      }
    } catch (err) {
      // Non-fatal — market still exists in local DB
      throw err;
    }
  }

  /**
   * Get a market by ID, including its bets.
   */
  getMarket(id: string): Market | null {
    const db = getDatabase();
    const row = db.prepare('SELECT * FROM markets WHERE id = ?').get(id) as Market | undefined;
    return row ?? null;
  }

  /**
   * List all markets, optionally filtered by status.
   */
  listMarkets(status?: string): Market[] {
    const db = getDatabase();
    if (status) {
      return db.prepare('SELECT * FROM markets WHERE status = ? ORDER BY createdAt DESC').all(status) as Market[];
    }
    return db.prepare('SELECT * FROM markets ORDER BY createdAt DESC').all() as Market[];
  }

  /**
   * Lock a market (OPEN → LOCKED). No more bets accepted.
   */
  lockMarket(id: string): boolean {
    const db = getDatabase();
    const result = db.prepare(`
      UPDATE markets SET status = 'LOCKED'
      WHERE id = ? AND status = 'OPEN'
    `).run(id);

    if (result.changes > 0) {
      logger.info('Market locked', { marketId: id });
      return true;
    }
    return false;
  }

  /**
   * Resolve a market — set outcome and status.
   * The ResolverAgent calls this after computing the outcome.
   */
  resolveMarket(
    id: string,
    outcome: 'YES' | 'NO',
    resolutionSeed: string,
    resolutionLog: string,
  ): boolean {
    const db = getDatabase();
    const now = Date.now();

    const result = db.prepare(`
      UPDATE markets
      SET status = 'RESOLVED', outcome = ?, resolvedAt = ?, resolutionSeed = ?, resolutionLog = ?
      WHERE id = ? AND status = 'LOCKED'
    `).run(outcome, now, resolutionSeed, resolutionLog, id);

    if (result.changes > 0) {
      logger.info('Market resolved', { marketId: id, outcome });
      return true;
    }
    return false;
  }

  /**
   * Cancel a market (e.g., admin action or technical failure).
   * Triggers full refund in the ResolverAgent.
   */
  cancelMarket(id: string): boolean {
    const db = getDatabase();
    const result = db.prepare(`
      UPDATE markets SET status = 'CANCELLED'
      WHERE id = ? AND status IN ('OPEN', 'LOCKED')
    `).run(id);

    if (result.changes > 0) {
      logger.info('Market cancelled', { marketId: id });
      return true;
    }
    return false;
  }

  /**
   * Add stake to the YES or NO pool of a market.
   * Called by BetService when a bet is confirmed.
   */
  addStake(marketId: string, side: 'YES' | 'NO', amount: string): void {
    const db = getDatabase();
    const market = this.getMarket(marketId);
    if (!market) throw new Error(`Market ${marketId} not found`);

    const field = side === 'YES' ? 'totalYesStake' : 'totalNoStake';
    const currentStake = BigInt(side === 'YES' ? market.totalYesStake : market.totalNoStake);
    const newStake = (currentStake + BigInt(amount)).toString();

    db.prepare(`UPDATE markets SET ${field} = ? WHERE id = ?`).run(newStake, marketId);
    logger.info('Stake added to market', { marketId, side, amount, newTotal: newStake });
  }

  /**
   * Get all markets that are past their deadline but still OPEN (need locking).
   */
  getMarketsToLock(): Market[] {
    const db = getDatabase();
    const now = Date.now();
    return db.prepare(`
      SELECT * FROM markets WHERE status = 'OPEN' AND deadline <= ?
    `).all(now) as Market[];
  }

  /**
   * Get all markets that are past their resolutionTime and still LOCKED (need resolving).
   */
  getMarketsToResolve(): Market[] {
    const db = getDatabase();
    const now = Date.now();
    return db.prepare(`
      SELECT * FROM markets WHERE status = 'LOCKED' AND resolutionTime <= ?
    `).all(now) as Market[];
  }
}
