import { Router, Request, Response, NextFunction } from 'express';
import { BetService } from '../../services/BetService.js';
import { FaucetService } from '../../services/FaucetService.js';
import { logger } from '../../utils/logger.js';

const router = Router();
const betService = new BetService();
const faucetService = new FaucetService();

/**
 * GET /players/:nametag/bets
 * Get all bets for a player across all markets.
 */
router.get('/:nametag/bets', (req: Request, res: Response) => {
  const { nametag } = req.params;
  const bets = betService.getPlayerBets(nametag);
  res.json({ bets });
});

/**
 * POST /players/faucet
 * Claim testnet UCT tokens (1 claim per address).
 */
router.post('/faucet', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { playerAddress, playerNametag } = req.body;

    if (!playerAddress) {
      return res.status(400).json({ error: 'playerAddress is required' });
    }

    const result = await faucetService.claimFaucet(playerAddress, playerNametag);

    if (result.success) {
      return res.json({
        success: true,
        txId: result.txId,
        amount: result.amount,
        message: `Sent ${result.amount} UCT to your wallet!`,
      });
    } else {
      return res.status(400).json({ success: false, error: result.error });
    }
  } catch (err: unknown) {
    next(err);
    return;
  }
});

export default router;
