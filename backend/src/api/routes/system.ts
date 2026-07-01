import { Router, Request, Response } from 'express';
import { getAgentAddress, getAgentNametag, getAgentBalance } from '../../sphere/agent.js';
import { MarketService } from '../../services/MarketService.js';
import { BetService } from '../../services/BetService.js';
import { logger } from '../../utils/logger.js';

const router = Router();
const marketService = new MarketService();
const betService = new BetService();

/**
 * GET /system/status
 * System health and Market Agent info.
 */
router.get('/status', async (req: Request, res: Response) => {
  try {
    const balance = await getAgentBalance();
    const markets = marketService.listMarkets();

    res.json({
      status: 'online',
      agent: {
        address: getAgentAddress(),
        nametag: getAgentNametag() || null,
        balance,
      },
      stats: {
        totalMarkets: markets.length,
        openMarkets: markets.filter(m => m.status === 'OPEN').length,
        lockedMarkets: markets.filter(m => m.status === 'LOCKED').length,
        resolvedMarkets: markets.filter(m => m.status === 'RESOLVED').length,
      },
      timestamp: new Date().toISOString(),
    });
  } catch (err: unknown) {
    res.status(500).json({
      status: 'error',
      error: err instanceof Error ? err.message : 'Unknown error',
    });
  }
});

/**
 * GET /system/resolution-log
 * Full resolution history — transparency log for Builder Program reviewers.
 */
router.get('/resolution-log', (req: Request, res: Response) => {
  const resolvedMarkets = marketService.listMarkets('RESOLVED');

  const log = resolvedMarkets.map(market => {
    const bets = betService.getBetsForMarket(market.id);
    const totalPaidOut = bets
      .filter(b => b.status === 'PAID_OUT' || b.status === 'REFUNDED')
      .reduce((sum, b) => sum + BigInt(b.payoutAmount ?? '0'), 0n);

    return {
      marketId: market.id,
      question: market.question,
      outcome: market.outcome,
      resolvedAt: market.resolvedAt,
      resolutionSeed: market.resolutionSeed,
      totalYesStake: market.totalYesStake,
      totalNoStake: market.totalNoStake,
      totalPaidOut: totalPaidOut.toString(),
      participantCount: new Set(bets.map(b => b.playerNametag)).size,
      resolutionLog: market.resolutionLog ? JSON.parse(market.resolutionLog) : null,
    };
  });

  res.json({ resolutionLog: log });
});

export default router;
