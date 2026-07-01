import { Sphere, getCoinIdBySymbol } from '@unicitylabs/sphere-sdk';
import { createNodeProviders } from '@unicitylabs/sphere-sdk/impl/nodejs';
import { createWalletApiProviders } from '@unicitylabs/sphere-sdk/impl/shared/wallet-api';
import { mkdirSync } from 'fs';
import { config } from '../config.js';
import { logger } from '../utils/logger.js';

let sphereInstance: Sphere | null = null;
let agentAddress: string = '';
let agentNametag: string = '';

/**
 * Initialize the Market Agent wallet.
 * This is the system wallet (escrow) that:
 *   - Receives all player bets via payment requests
 *   - Holds funds until resolution
 *   - Automatically pays out winners after resolution
 *
 * The wallet is persisted to disk via FileStorageProvider, so the same
 * wallet (same mnemonic, same address, same nametag) survives restarts.
 */
export async function initMarketAgent(): Promise<Sphere> {
  if (sphereInstance) {
    logger.warn('Market agent already initialized, returning existing instance');
    return sphereInstance;
  }

  // Ensure storage directories exist
  mkdirSync(config.walletDataDir, { recursive: true });
  mkdirSync(config.tokensDataDir, { recursive: true });
  mkdirSync('./data/logs', { recursive: true });

  logger.info('Initializing Market Agent wallet...', {
    network: config.network,
    walletDataDir: config.walletDataDir,
    nametag: config.systemNametag,
  });

  // Layer 1: Base providers (storage + transport + oracle)
  const base = createNodeProviders({
    network: config.network,
    dataDir: config.walletDataDir,
    tokensDir: config.tokensDataDir,
    oracle: {
      apiKey: config.oracleApiKey,
    },
  });

  // Layer 2: wallet-api rails (delivery mailbox + token storage)
  // CRITICAL: Without this layer, send() and receive() silently fail
  const providers = createWalletApiProviders(base, {
    baseUrl: config.walletApiBaseUrl,
    network: 'testnet2',
    deviceId: config.deviceId,
  });

  // Init wallet — autoGenerate: true creates a new mnemonic if none exists on disk
  // On subsequent runs, it loads the existing wallet from disk (same identity)
  const result = await Sphere.init({
    ...providers,
    network: 'testnet2',
    autoGenerate: true,
  });

  const { sphere, created, generatedMnemonic } = result;
  sphereInstance = sphere;

  if (created && generatedMnemonic) {
    logger.warn('=== NEW WALLET CREATED ===');
    logger.warn('SAVE THIS RECOVERY PHRASE:', { mnemonic: generatedMnemonic });
    logger.warn('This mnemonic is stored encrypted in:', { path: config.walletDataDir });
    logger.warn('=========================');
  } else {
    logger.info('Loaded existing wallet from disk');
  }

  // Set agent identity info
  agentAddress = sphere.identity?.directAddress ?? '';
  agentNametag = sphere.identity?.nametag ?? '';

  logger.info('Market Agent wallet loaded', {
    address: agentAddress,
    nametag: agentNametag || '(not registered yet)',
  });

  // Register nametag on first run (or if not yet registered)
  if (!agentNametag && config.systemNametag) {
    await registerSystemNametag(sphere);
  }

  // Bootstrap: self-mint system reserve tokens
  if (created) {
    await mintSystemReserve(sphere);
  }

  return sphere;
}

async function registerSystemNametag(sphere: Sphere): Promise<void> {
  try {
    logger.info('Registering system nametag...', { nametag: config.systemNametag });
    await sphere.registerNametag(config.systemNametag);
    agentNametag = config.systemNametag;
    logger.info('System nametag registered', { nametag: agentNametag });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    if (message.includes('already taken') || message.includes('already registered') || message.includes('NAMETAG')) {
      // Nametag taken — this is expected on restarts if a different wallet already claimed it
      // or if our own wallet recovered its nametag from Nostr
      logger.warn('Nametag registration skipped', {
        reason: message,
        nametag: config.systemNametag,
      });
    } else {
      logger.error('Failed to register nametag', { error: message });
      // Non-fatal: the agent can still operate without a nametag (using directAddress)
    }
  }
}

async function mintSystemReserve(sphere: Sphere): Promise<void> {
  try {
    const coinId = getCoinIdBySymbol('UCT');
    if (!coinId) {
      logger.error('Could not resolve UCT coinId — is the token registry accessible?');
      return;
    }

    logger.info('Minting system reserve tokens...', {
      amount: config.systemReserveAmount.toString(),
      coinId,
    });

    const result = await sphere.payments.mintFungibleToken(coinId, config.systemReserveAmount);

    if (result.success) {
      logger.info('System reserve minted successfully', {
        tokenId: result.tokenId,
        amount: config.systemReserveAmount.toString(),
      });
    } else {
      logger.error('System reserve mint failed', { error: result.error });
    }
  } catch (err: unknown) {
    logger.error('Exception during system reserve mint', {
      error: err instanceof Error ? err.message : String(err),
    });
  }
}

export function getMarketAgent(): Sphere {
  if (!sphereInstance) {
    throw new Error('Market agent not initialized. Call initMarketAgent() first.');
  }
  return sphereInstance;
}

export function getAgentAddress(): string {
  return agentAddress;
}

export function getAgentNametag(): string {
  return agentNametag;
}

export async function getAgentBalance(): Promise<{ symbol: string; amount: string }[]> {
  const sphere = getMarketAgent();
  const assets = await sphere.payments.getAssets();
  return assets.map(a => ({
    symbol: a.symbol ?? a.coinId,
    amount: a.totalAmount?.toString() ?? '0',
  }));
}
