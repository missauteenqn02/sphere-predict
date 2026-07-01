/**
 * Seed Script — Creates demo markets for testing/demo
 * Run: npm run seed
 *
 * Creates 5 markets with varying deadlines:
 *   1. Short (5 min) — good for quick demo
 *   2. Medium (30 min)
 *   3. Long (2 hours)
 *   4. Very short (2 min) — auto-resolves quickly
 *   5. Next-day prediction
 */
import 'dotenv/config';

const API_BASE = process.env.API_URL ?? 'http://localhost:3001';
const ADMIN_SECRET = process.env.ADMIN_SECRET ?? 'change-me-in-production';

const NOW = Date.now();
const MIN = 60_000;
const HOUR = 3600_000;

const markets = [
  {
    question: '🎲 Will the RNG oracle land on HEADS (YES) in the next 2 minutes?',
    description:
      'The autonomous Resolver Agent will flip a cryptographically-secure coin in 2 minutes. ' +
      'The seed is logged publicly for full auditability. Place your bet on the outcome!',
    deadline: NOW + 1.5 * MIN,
    resolutionTime: NOW + 2 * MIN,
    resolutionSource: 'Crypto-secure RNG — 32 random bytes, outcome = seed[0] < 128 ? YES : NO',
  },
  {
    question: '🚀 Will the Sphere Predict system still be online in 5 minutes?',
    description:
      'A simple uptime test — the Resolver Agent will check system status and resolve YES if the backend is alive. ' +
      'Resolved by RNG oracle (coin flip).',
    deadline: NOW + 4 * MIN,
    resolutionTime: NOW + 5 * MIN,
    resolutionSource: 'Crypto-secure RNG coin flip',
  },
  {
    question: '⚽ Will team A win the simulated match #001?',
    description:
      'A simulated football match between Team A and Team B. The autonomous oracle resolves the outcome ' +
      'using a cryptographically-secure random number — completely provably fair.',
    deadline: NOW + 25 * MIN,
    resolutionTime: NOW + 30 * MIN,
    resolutionSource: 'Simulated match result via crypto-secure RNG',
  },
  {
    question: '🪙 Will UCT price be higher in 1 hour?',
    description:
      'Predict whether the UCT testnet token will appreciate over the next hour. ' +
      'Resolved by the autonomous oracle using RNG for this MVP (production version will use real price data).',
    deadline: NOW + 55 * MIN,
    resolutionTime: NOW + HOUR,
    resolutionSource: 'Crypto-secure RNG (MVP) — will use CoinGecko price oracle in v2',
  },
  {
    question: '🌙 Will it rain in the simulated weather station tomorrow?',
    description:
      'A 24-hour weather prediction game on the Sphere Predict platform. ' +
      'The Resolver Agent uses a provably fair coin-flip oracle to determine the outcome.',
    deadline: NOW + 23 * HOUR,
    resolutionTime: NOW + 24 * HOUR,
    resolutionSource: 'Crypto-secure RNG coin flip',
  },
];

async function seed() {
  console.log('🌱 Seeding demo markets...\n');

  for (const market of markets) {
    try {
      const res = await fetch(`${API_BASE}/markets`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-secret': ADMIN_SECRET,
        },
        body: JSON.stringify(market),
      });

      if (!res.ok) {
        const err = await res.json() as { error?: string };
        console.error(`❌ Failed to create market: ${err.error}`);
        continue;
      }

      const data = await res.json() as { market?: { id: string; question: string } };
      console.log(`✅ Created: [${data.market?.id?.substring(0, 8)}...] ${market.question}`);
    } catch (err: unknown) {
      console.error(`❌ Error: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  console.log('\n✅ Seed complete! Visit http://localhost:5173 to see the markets.');
}

seed().catch(console.error);
