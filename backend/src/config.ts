import 'dotenv/config';

function requireEnv(key: string, defaultValue?: string): string {
  const value = process.env[key] ?? defaultValue;
  if (value === undefined) {
    throw new Error(`Required environment variable ${key} is not set`);
  }
  return value;
}

export const config = {
  // Network
  oracleApiKey: requireEnv('ORACLE_API_KEY', 'sk_ddc3cfcc001e4a28ac3fad7407f99590'),
  walletApiBaseUrl: requireEnv('WALLET_API_BASE_URL', 'https://wallet-api.unicity.network'),
  network: requireEnv('NETWORK', 'testnet') as 'testnet' | 'mainnet',

  // Wallet storage (persisted — do not change after first run!)
  walletDataDir: requireEnv('WALLET_DATA_DIR', './data/wallet'),
  tokensDataDir: requireEnv('TOKENS_DATA_DIR', './data/tokens'),
  systemNametag: requireEnv('SYSTEM_NAMETAG', 'spherepredict'),
  deviceId: requireEnv('DEVICE_ID', 'sphere-predict-backend-v1'),

  // Server
  port: parseInt(requireEnv('PORT', '3001'), 10),
  corsOrigin: requireEnv('CORS_ORIGIN', 'http://localhost:5173'),

  // Admin
  adminSecret: requireEnv('ADMIN_SECRET', 'change-me-in-production'),

  // Market
  systemReserveAmount: BigInt(requireEnv('SYSTEM_RESERVE_AMOUNT', '10000000000')),
  faucetAmount: requireEnv('FAUCET_AMOUNT', '1000000'),
  betPaymentTimeoutMs: parseInt(requireEnv('BET_PAYMENT_TIMEOUT_MS', '300000'), 10),
  resolverCron: requireEnv('RESOLVER_CRON', '* * * * *'),

  // Database
  dbPath: './data/sphere-predict.db',
} as const;
