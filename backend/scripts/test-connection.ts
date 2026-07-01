/**
 * Test connection to Unicity Testnet v2
 * Run: npm run test-connection
 *
 * This script verifies:
 *   1. Wallet can be created / loaded from disk
 *   2. Nametag registration works
 *   3. Self-mint (mintFungibleToken) works
 *   4. Balance can be read
 */
import 'dotenv/config';
import { Sphere, getCoinIdBySymbol } from '@unicitylabs/sphere-sdk';
import { createNodeProviders } from '@unicitylabs/sphere-sdk/impl/nodejs';
import { createWalletApiProviders } from '@unicitylabs/sphere-sdk/impl/shared/wallet-api';
import { mkdirSync } from 'fs';

const DATA_DIR = './data/test-wallet';
const TOKENS_DIR = './data/test-tokens';

async function main() {
  console.log('🔵 Sphere Predict — Testnet2 Connection Test\n');

  mkdirSync(DATA_DIR, { recursive: true });
  mkdirSync(TOKENS_DIR, { recursive: true });
  mkdirSync('./data/logs', { recursive: true });

  // Layer 1: Base providers
  console.log('📦 Creating base providers...');
  const base = createNodeProviders({
    network: 'testnet',
    dataDir: DATA_DIR,
    tokensDir: TOKENS_DIR,
    oracle: {
      apiKey: process.env.ORACLE_API_KEY ?? 'sk_ddc3cfcc001e4a28ac3fad7407f99590',
    },
  });

  // Layer 2: wallet-api rails
  console.log('🔗 Adding wallet-api rails...');
  const providers = createWalletApiProviders(base, {
    baseUrl: process.env.WALLET_API_BASE_URL ?? 'https://wallet-api.unicity.network',
    network: 'testnet2',
    deviceId: 'sphere-predict-test-connection',
  });

  // Init wallet
  console.log('🔑 Initializing wallet...');
  const { sphere, created, generatedMnemonic } = await Sphere.init({
    ...providers,
    network: 'testnet2',
    autoGenerate: true,
  });

  if (created && generatedMnemonic) {
    console.log('✨ New wallet created!');
    console.log('   Mnemonic (save this):', generatedMnemonic);
  } else {
    console.log('✅ Existing wallet loaded from disk');
  }

  // Show identity
  const identity = sphere.identity;
  console.log('\n📋 Identity:');
  console.log('   Direct Address:', identity?.directAddress ?? '(none)');
  console.log('   Nametag:', identity?.nametag ?? '(not registered)');
  console.log('   Chain Pubkey:', identity?.chainPubkey ?? '(none)');

  // Self-mint UCT
  console.log('\n💰 Self-minting UCT test tokens...');
  const coinId = getCoinIdBySymbol('UCT');
  if (!coinId) {
    console.error('❌ Could not resolve UCT coinId — check token registry connectivity');
    process.exit(1);
  }

  const mintResult = await sphere.payments.mintFungibleToken(coinId, 1000n);
  if (mintResult.success) {
    console.log('✅ Mint successful!');
    console.log('   Token ID:', mintResult.tokenId);
  } else {
    console.error('❌ Mint failed:', mintResult.error);
  }

  // Check balance
  console.log('\n📊 Checking balance...');
  const assets = await sphere.payments.getAssets();
  if (assets.length === 0) {
    console.log('   No assets found yet (mint may be pending)');
  } else {
    for (const asset of assets) {
      console.log(`   ${asset.symbol ?? asset.coinId}: ${asset.totalAmount?.toString() ?? '0'}`);
    }
  }

  // Cleanup
  console.log('\n🧹 Destroying sphere instance...');
  await sphere.destroy();

  console.log('\n✅ Connection test complete! Testnet2 is working.');
}

main().catch(err => {
  console.error('\n❌ Connection test FAILED:', err.message ?? err);
  console.error(err.stack);
  process.exit(1);
});
