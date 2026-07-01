import { getCoinIdBySymbol } from '@unicitylabs/sphere-sdk';
import { getDatabase } from '../db/database.js';
import type { FaucetClaim } from '../db/types.js';
import { getMarketAgent, getAgentAddress } from '../sphere/agent.js';
import { config } from '../config.js';
import { logger } from '../utils/logger.js';
import { v4 as uuidv4 } from 'uuid';

export class FaucetService {
  /**
   * Claim testnet UCT tokens for a new player.
   * Rate-limited to 1 claim per player address.
   */
  async claimFaucet(playerAddress: string, playerNametag?: string): Promise<{
    success: boolean;
    txId?: string;
    amount?: string;
    error?: string;
  }> {
    const db = getDatabase();

    // Check if already claimed
    const existing = db.prepare('SELECT * FROM faucet_claims WHERE playerAddress = ?').get(playerAddress) as FaucetClaim | undefined;

    if (existing) {
      return {
        success: false,
        error: `This address has already claimed testnet UCT (at ${new Date(existing.claimedAt).toISOString()})`,
      };
    }

    const sphere = getMarketAgent();
    const recipient = playerNametag ? `@${playerNametag}` : playerAddress;

    logger.info('Processing faucet claim', {
      playerAddress,
      playerNametag,
      amount: config.faucetAmount,
      recipient,
    });

    try {
      const result = await sphere.payments.send({
        recipient,
        amount: config.faucetAmount,
        coinId: 'UCT',
        memo: 'Sphere Predict faucet — welcome!',
      });

      const txId = (result as { transferId?: string; id?: string }).transferId
        ?? (result as { transferId?: string; id?: string }).id
        ?? uuidv4();

      // Record the claim
      db.prepare(`
        INSERT INTO faucet_claims (playerAddress, claimedAt, txId) VALUES (?, ?, ?)
      `).run(playerAddress, Date.now(), txId);

      logger.info('Faucet claim successful', {
        playerAddress,
        txId,
        amount: config.faucetAmount,
      });

      return {
        success: true,
        txId,
        amount: config.faucetAmount,
      };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      logger.error('Faucet claim failed', { playerAddress, error: message });
      return {
        success: false,
        error: `Faucet transfer failed: ${message}`,
      };
    }
  }

  /**
   * Check if an address has already claimed from the faucet.
   */
  hasClaimed(playerAddress: string): boolean {
    const db = getDatabase();
    const row = db.prepare('SELECT 1 FROM faucet_claims WHERE playerAddress = ?').get(playerAddress);
    return !!row;
  }

  /**
   * Mint tokens directly to the Market Agent's own wallet.
   * Used for topping up the system reserve (admin only).
   */
  async mintToAgent(amount: bigint): Promise<{ success: boolean; tokenId?: string; error?: string }> {
    const sphere = getMarketAgent();
    const coinId = getCoinIdBySymbol('UCT');

    if (!coinId) {
      return { success: false, error: 'Could not resolve UCT coinId' };
    }

    try {
      const result = await sphere.payments.mintFungibleToken(coinId, amount);
      logger.info('Admin mint to agent', { amount: amount.toString(), result });
      return result as { success: boolean; tokenId?: string; error?: string };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      return { success: false, error: message };
    }
  }
}
