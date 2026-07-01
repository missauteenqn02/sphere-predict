/**
 * Browser-side Sphere wallet initialization.
 * Supports two modes:
 *   1. In-browser wallet (createBrowserProviders + createWalletApiProviders)
 *   2. Sphere Extension via ConnectClient
 */

const ORACLE_API_KEY = import.meta.env.VITE_ORACLE_API_KEY ?? 'sk_ddc3cfcc001e4a28ac3fad7407f99590';
const WALLET_API_BASE_URL = import.meta.env.VITE_WALLET_API_BASE_URL ?? 'https://wallet-api.unicity.network';

export interface SphereIdentity {
  directAddress: string;
  nametag?: string;
  chainPubkey?: string;
}

/**
 * Initialize an in-browser Sphere wallet.
 * The mnemonic is stored in the browser's IndexedDB via the SDK's BrowserStorageProvider.
 */
export async function initBrowserWallet(): Promise<{
  sphere: unknown;
  identity: SphereIdentity;
  created: boolean;
  generatedMnemonic?: string;
}> {
  // Dynamic import to avoid SSR issues and reduce initial bundle
  const { Sphere } = await import('@unicitylabs/sphere-sdk');
  const { createBrowserProviders } = await import('@unicitylabs/sphere-sdk/impl/browser');
  const { createWalletApiProviders } = await import('@unicitylabs/sphere-sdk/impl/shared/wallet-api');

  const base = createBrowserProviders({
    network: 'testnet',
    oracle: { apiKey: ORACLE_API_KEY },
  });

  const providers = createWalletApiProviders(base, {
    baseUrl: WALLET_API_BASE_URL,
    network: 'testnet2',
    deviceId: `sphere-predict-browser-${Date.now()}`,
  });

  const { sphere, created, generatedMnemonic } = await Sphere.init({
    ...providers,
    network: 'testnet2',
    autoGenerate: true,
  });

  const id = sphere.identity;
  const identity: SphereIdentity = {
    directAddress: id?.directAddress ?? '',
    nametag: id?.nametag,
    chainPubkey: id?.chainPubkey,
  };

  return { sphere, identity, created, generatedMnemonic };
}

/**
 * Register a nametag for the in-browser wallet.
 */
export async function registerNametag(sphere: unknown, nametag: string): Promise<void> {
  await (sphere as { registerNametag: (n: string) => Promise<void> }).registerNametag(nametag);
}

/**
 * Get UCT balance for the in-browser wallet.
 */
export async function getBalance(sphere: unknown): Promise<string> {
  const assets = await (sphere as { payments: { getAssets: () => Promise<Array<{ symbol?: string; coinId: string; totalAmount?: bigint }>> } }).payments.getAssets();
  const uct = assets.find(a => (a.symbol ?? a.coinId).toLowerCase() === 'uct');
  return uct?.totalAmount?.toString() ?? '0';
}

/**
 * Self-mint UCT tokens into the in-browser wallet.
 */
export async function mintTestTokens(sphere: unknown, amount = 1000000n): Promise<{ success: boolean; error?: string }> {
  const { getCoinIdBySymbol } = await import('@unicitylabs/sphere-sdk');
  const coinId = getCoinIdBySymbol('UCT');
  if (!coinId) return { success: false, error: 'UCT coinId not found' };

  const result = await (sphere as {
    payments: { mintFungibleToken: (coinId: string, amount: bigint) => Promise<{ success: boolean; error?: string }> }
  }).payments.mintFungibleToken(coinId, amount);

  return result;
}

/**
 * Pay a payment request from the backend.
 * This sends UCT from the player's wallet to the Market Agent (escrow).
 */
export async function payPaymentRequest(sphere: unknown, requestId: string): Promise<void> {
  await (sphere as {
    payments: { payPaymentRequest: (id: string) => Promise<void> }
  }).payments.payPaymentRequest(requestId);
}
