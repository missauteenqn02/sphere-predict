import { Router, Request, Response, NextFunction } from 'express';
import { MarketService } from '../../services/MarketService.js';
import { BetService } from '../../services/BetService.js';
import { config } from '../../config.js';
import { logger } from '../../utils/logger.js';

const router = Router();
const marketService = new MarketService();
const betService = new BetService();

/**
 * GET /markets
 * List all markets, optionally filtered by status.
 */
router.get('/', (req: Request, res: Response) => {
  const { status } = req.query;
  const markets = marketService.listMarkets(status as string | undefined);

  // Enrich with bet count and player count per market
  const enriched = markets.map(market => {
    const bets = betService.getBetsForMarket(market.id);
    const confirmedBets = bets.filter(b => b.status === 'CONFIRMED');
    return {
      ...market,
      totalBets: confirmedBets.length,
      uniquePlayers: new Set(confirmedBets.map(b => b.playerNametag)).size,
    };
  });

  res.json({ markets: enriched });
});

/**
 * GET /markets/:id
 * Get a single market with all its bets.
 */
router.get('/:id', (req: Request, res: Response) => {
  const market = marketService.getMarket(req.params.id);
  if (!market) {
    return res.status(404).json({ error: 'Market not found' });
  }

  const bets = betService.getBetsForMarket(req.params.id);
  // Anonymize bets for public view (show nametag but not full address)
  const publicBets = bets
    .filter(b => b.status === 'CONFIRMED' || b.status === 'PAID_OUT' || b.status === 'LOST' || b.status === 'REFUNDED')
    .map(b => ({
      id: b.id,
      playerNametag: b.playerNametag,
      side: b.side,
      amount: b.amount,
      status: b.status,
      payoutAmount: b.payoutAmount,
      payoutTxId: b.payoutTxId,
    }));

  return res.json({ market, bets: publicBets });
});

/**
 * POST /markets
 * Create a new market (admin only — requires ADMIN_SECRET header).
 */
router.post('/', (req: Request, res: Response) => {
  const adminSecret = req.headers['x-admin-secret'];
  if (adminSecret !== config.adminSecret) {
    return res.status(403).json({ error: 'Forbidden' });
  }

  const { question, description, deadline, resolutionTime, resolutionSource } = req.body;

  if (!question || !description || !deadline || !resolutionTime) {
    return res.status(400).json({ error: 'Missing required fields: question, description, deadline, resolutionTime' });
  }

  marketService.createMarket({
    question,
    description,
    deadline: Number(deadline),
    resolutionTime: Number(resolutionTime),
    resolutionSource: resolutionSource ?? 'Crypto-secure RNG coin flip',
  }).then(market => {
    res.status(201).json({ market });
  }).catch((err: unknown) => {
    const message = err instanceof Error ? err.message : String(err);
    logger.error('Failed to create market', { error: message });
    res.status(400).json({ error: message });
  });

  return;
});

/**
 * POST /markets/:id/bet-intent
 * Place a bet — Market Agent sends a payment request to the player.
 * Player must approve the payment request in their Sphere wallet.
 */
router.post('/:id/bet-intent', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { side, amount, playerNametag, playerAddress } = req.body;

    if (!side || !amount || !playerNametag || !playerAddress) {
      return res.status(400).json({
        error: 'Missing required fields: side (YES|NO), amount, playerNametag, playerAddress',
      });
    }

    if (!['YES', 'NO'].includes(side)) {
      return res.status(400).json({ error: 'side must be YES or NO' });
    }

    const bet = await betService.createBetIntent({
      marketId: req.params.id,
      playerNametag,
      playerAddress,
      side,
      amount: amount.toString(),
    });

    return res.status(201).json({
      bet: {
        id: bet.id,
        status: bet.status,
        paymentRequestId: bet.paymentRequestId,
        side: bet.side,
        amount: bet.amount,
        marketId: bet.marketId,
      },
      message: 'Payment request sent to your Sphere wallet. Please approve it to confirm your bet.',
    });
  } catch (err: unknown) {
    next(err);
    return;
  }
});

/**
 * GET /markets/:id/resolution-log
 * Get the detailed resolution log for transparency / auditing.
 */
router.get('/:id/resolution-log', (req: Request, res: Response) => {
  const market = marketService.getMarket(req.params.id);
  if (!market) {
    return res.status(404).json({ error: 'Market not found' });
  }

  if (market.status !== 'RESOLVED') {
    return res.status(400).json({ error: 'Market not yet resolved' });
  }

  const bets = betService.getBetsForMarket(req.params.id);
  const log = market.resolutionLog ? JSON.parse(market.resolutionLog) : null;

  return res.json({
    market: {
      id: market.id,
      question: market.question,
      outcome: market.outcome,
      resolvedAt: market.resolvedAt,
      resolutionSeed: market.resolutionSeed,
      totalYesStake: market.totalYesStake,
      totalNoStake: market.totalNoStake,
    },
    resolutionLog: log,
    bets: bets.map(b => ({
      id: b.id,
      playerNametag: b.playerNametag,
      side: b.side,
      amount: b.amount,
      status: b.status,
      payoutAmount: b.payoutAmount,
      payoutTxId: b.payoutTxId,
    })),
  });
});

export default router;
