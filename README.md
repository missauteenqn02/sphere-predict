# Sphere Predict 🔮

> **On-chain prediction market game on Unicity Testnet v2**  
> Built for the **Unicity Builder Program — Track: Games**

[![Testnet](https://img.shields.io/badge/Network-Unicity%20Testnet%20v2-6366f1)](https://gateway.testnet2.unicity.network)
[![SDK](https://img.shields.io/badge/SDK-@unicitylabs%2Fsphere--sdk-latest-blue)](https://npmjs.com/package/@unicitylabs/sphere-sdk)

---

## What is Sphere Predict?

**Sphere Predict** is a fully on-chain prediction market where players:

1. Register a **Unicity ID (nametag)** as their on-chain identity
2. Browse YES/NO prediction markets created by the system
3. **Stake real UCT testnet tokens** on the outcome they believe in
4. Receive **automatic payouts** when the market resolves — no manual claims, no gas approval screens

The market agent and resolver are fully autonomous: a background daemon watches for expired markets, resolves them via a provably-fair RNG oracle, and executes batch payouts to all winners — **no human ever approves individual transactions**.

---

## Track: Games 🎮

**Agentic Behaviour Claim:**

The Resolver Agent (`backend/src/services/ResolverAgent.ts`) operates as a fully autonomous economic agent:

- **Autonomous decision-making**: determines when to lock markets (past deadline) and when to resolve them (past resolution time) — no human trigger needed
- **Batch on-chain settlement**: loops through all winning bets and calls `sphere.payments.send()` for each one, sending UCT directly from the escrow wallet to each winner — **zero human approval per transaction**
- **Edge-case handling**: detects one-sided pools and automatically issues full refunds to all participants
- **Idempotency**: checks `payoutTxId` before each send to prevent double-payment on retry
- **DM notifications**: automatically sends encrypted DMs to all participants with the result via `sphere.communications.sendDM()`

This is the full agentic loop: **observe → decide → act → notify**, all without a human in the loop.

**AstridOS integration:** `false` (MVP; planned for v2)

---

## System Architecture

```
┌─────────────────┐        ┌──────────────────────┐        ┌─────────────────────┐
│  Frontend        │ REST   │  Backend API          │  SDK   │  Unicity Testnet v2  │
│  React + Vite    │ <----> │  Node.js / Express    │ <----> │  gateway.testnet2    │
│  TailwindCSS     │        └──────────┬───────────┘        └─────────────────────┘
└─────────────────┘                   │
                            ┌──────────┴───────────┐
                            │  Market Agent Wallet   │  ← holds all bet escrow
                            │  (@spherepredict)      │
                            └──────────┬───────────┘
                                       │
                            ┌──────────┴───────────┐
                            │  Resolver Agent       │  ← runs every 60s
                            │  (cron daemon)        │    locks → resolves → pays
                            └───────────────────────┘
```

---

## Market Agent

- **Nametag:** `@spherepredict`
- **Network:** Unicity Testnet v2 (`gateway.testnet2.unicity.network`)
- **Role:** Receives all bet stakes via payment requests, holds funds in escrow, automatically distributes winnings

---

## How Staking Works (Payment Request Pattern)

1. Player selects a market → chooses YES or NO → enters amount
2. **Backend** (Market Agent) calls `sphere.payments.sendPaymentRequest(playerNametag, { amount, coinId: 'UCT', message: 'BET:marketId:side' })`
3. Player approves the request in their Sphere wallet (or in-browser) — funds move from player → Market Agent escrow
4. Backend listens via `waitForPaymentResponse(requestId, 5min)` — on `paid` response, confirms the bet and adds stake to the pool
5. At resolution: Resolver Agent auto-sends winnings from Market Agent → winner wallets

---

## Resolution & Payout Formula (Pari-Mutuel)

```
winnings  = betAmount × losingPool / winningPool
totalPayout = betAmount + winnings
```

All math uses `BigInt` — no floating-point precision loss.

**Edge case:** If one pool is empty (no bets on one side), everyone gets a full refund.

---

## Resolution Oracle

For this MVP, outcomes are determined by a **cryptographically-secure RNG**:

```
seed = crypto.randomBytes(32)          // 256-bit entropy
outcome = seed[0] < 128 ? 'YES' : 'NO' // P(YES) = P(NO) = 50%
```

The seed is logged publicly with each resolution — anyone can verify:
```bash
node -e "const s = Buffer.from('<SEED>', 'hex'); console.log(s[0] < 128 ? 'YES' : 'NO')"
```

Future versions will integrate real-world oracles (CoinGecko price feeds, sports APIs).

---

## Project Structure

```
sphere-predict/
├── backend/
│   ├── src/
│   │   ├── config.ts              # Environment config
│   │   ├── index.ts               # Entry point
│   │   ├── api/
│   │   │   ├── server.ts          # Express app
│   │   │   └── routes/
│   │   │       ├── markets.ts     # Market endpoints
│   │   │       ├── players.ts     # Player bets + faucet
│   │   │       └── system.ts      # Status + resolution log
│   │   ├── db/
│   │   │   ├── database.ts        # SQLite init + schema
│   │   │   └── types.ts           # TypeScript types
│   │   ├── services/
│   │   │   ├── MarketService.ts   # Market CRUD
│   │   │   ├── BetService.ts      # Payment request flow
│   │   │   ├── FaucetService.ts   # UCT faucet
│   │   │   └── ResolverAgent.ts   # 🤖 Autonomous resolver
│   │   ├── sphere/
│   │   │   └── agent.ts           # Market Agent wallet
│   │   └── utils/
│   │       ├── payout.ts          # Pari-mutuel math
│   │       ├── rng.ts             # RNG oracle
│   │       └── logger.ts          # Winston logger
│   ├── tests/
│   │   ├── payout.test.ts         # Unit tests (pari-mutuel)
│   │   └── rng.test.ts            # Unit tests (RNG + verify)
│   └── scripts/
│       ├── test-connection.ts     # Testnet2 connection test
│       └── seed-markets.ts        # Demo market seeder
│
├── frontend/
│   └── src/
│       ├── App.tsx                # Routes
│       ├── pages/
│       │   ├── Home.tsx           # Landing page
│       │   ├── Onboarding.tsx     # Wallet connect + faucet
│       │   ├── Markets.tsx        # Market listing
│       │   ├── MarketDetail.tsx   # Market + bet form
│       │   ├── MyBets.tsx         # Player bet history
│       │   └── ResolutionLog.tsx  # Transparency log
│       ├── components/
│       │   ├── Navbar.tsx
│       │   ├── MarketCard.tsx
│       │   ├── CountdownTimer.tsx
│       │   ├── PoolBar.tsx
│       │   └── BetForm.tsx
│       ├── context/
│       │   └── WalletContext.tsx
│       ├── lib/
│       │   ├── sphereClient.ts    # Browser Sphere SDK
│       │   └── rngVerifier.ts     # Client-side audit
│       └── api/
│           └── client.ts          # REST API wrapper
│
└── README.md
```

---

## Prerequisites

- **Node.js** >= 18.0.0
- **npm** >= 9
- Internet connection (connects to Unicity Testnet v2)

---

## Quick Start

### 1. Clone and install

```bash
git clone https://github.com/YOUR_GITHUB/sphere-predict.git
cd sphere-predict
```

### 2. Setup backend

```bash
cd backend
npm install

# Copy env file
cp .env.example .env
# (No changes needed — the testnet2 API key is public)
```

### 3. Test the SDK connection (optional but recommended)

```bash
npm run test-connection
# Should output: wallet created/loaded, mint successful, balance shown
```

### 4. Run unit tests

```bash
npm test
# Should show 20+ passing tests for payout math and RNG
```

### 5. Start the backend

```bash
npm run dev
# Starts on port 3001
# On first run:
#   - Creates Market Agent wallet (saves to ./data/wallet/)
#   - Registers nametag @spherepredict
#   - Mints system reserve UCT
#   - Starts Resolver Agent cron (every 60s)
```

### 6. Seed demo markets (new terminal)

```bash
npm run seed
# Creates 5 demo markets with varying deadlines
```

### 7. Setup and start frontend

```bash
cd ../frontend
npm install
cp .env.example .env
npm run dev
# Starts on http://localhost:5173
```

---

## Using the App

1. **Open** `http://localhost:5173`
2. Click **"Create In-Browser Wallet"** on the Onboarding page
3. Save your recovery phrase!
4. Register a nametag (e.g. `alice`)
5. Click **"Get Free UCT Tokens"** — self-mints 1 UCT + claims from faucet
6. Go to **Markets** → pick a market → choose YES or NO → enter amount → Submit
7. Approve the payment request in your wallet (the UI handles this automatically for in-browser wallets)
8. Wait for the market to resolve (check the seed market deadlines — some are 2 minutes!)
9. Check **My Bets** → your winnings appear automatically when the Resolver Agent settles

---

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/markets` | List all markets (filter: `?status=OPEN`) |
| GET | `/markets/:id` | Market detail with bets |
| POST | `/markets` | Create market (requires `x-admin-secret` header) |
| POST | `/markets/:id/bet-intent` | Place a bet — sends payment request |
| GET | `/markets/:id/resolution-log` | Detailed resolution log |
| GET | `/players/:nametag/bets` | Player bet history |
| POST | `/players/faucet` | Claim testnet UCT |
| GET | `/system/status` | Agent info + stats |
| GET | `/system/resolution-log` | Full resolution transparency log |
| GET | `/health` | Health check |

---

## Environment Variables

**Backend** (`backend/.env`):

| Variable | Default | Description |
|----------|---------|-------------|
| `ORACLE_API_KEY` | `sk_ddc3cfcc001e4a28ac3fad7407f99590` | **Public** testnet2 API key (not a secret) |
| `WALLET_API_BASE_URL` | `https://wallet-api.unicity.network` | Wallet API endpoint |
| `WALLET_DATA_DIR` | `./data/wallet` | Persisted wallet storage (do NOT change after first run) |
| `SYSTEM_NAMETAG` | `spherepredict` | Market Agent's nametag |
| `ADMIN_SECRET` | `change-me-in-production` | For creating markets via API |
| `FAUCET_AMOUNT` | `1000000` | UCT given per faucet claim (base units = 1 UCT) |
| `BET_PAYMENT_TIMEOUT_MS` | `300000` | 5-minute window to pay a bet request |
| `RESOLVER_CRON` | `* * * * *` | How often the resolver checks (every minute) |

---

## Viewing Resolution Logs

- **UI:** Visit `/resolution-log` in the frontend
- **API:** `GET http://localhost:3001/system/resolution-log`
- **Log files:** `backend/data/logs/sphere-predict.log`

Each resolved market shows:
- The RNG seed (auditable)
- Total YES/NO pools
- Winning outcome
- Total UCT paid out
- On-chain transfer IDs for each payout

---

## Running Tests

```bash
cd backend
npm test
```

Tests cover:
- `payout.test.ts` — 10 cases: normal payouts, one winner, proportional splits, BigInt precision, zero-pool refunds, ignored bets
- `rng.test.ts` — 8 cases: valid outcomes, seed format, deterministic verification, tamper detection

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Blockchain | Unicity Testnet v2 (`gateway.testnet2.unicity.network`) |
| SDK | `@unicitylabs/sphere-sdk` v0.8.0+ |
| Backend | Node.js + TypeScript + Express |
| Database | SQLite (via `better-sqlite3`) |
| Scheduler | `node-cron` |
| Logging | Winston |
| Frontend | React 18 + TypeScript + Vite |
| Styling | TailwindCSS 3 |
| Testing | Vitest |

---

## Deployment

### Backend (Railway / Render)

1. Connect your GitHub repo to Railway or Render
2. Set root directory to `backend/`
3. Set build command: `npm install`
4. Set start command: `npm start` (or `npm run dev` for development)
5. Add a **persistent disk** mounted at `/app/data` (critical — wallet state must survive restarts)
6. Set environment variables from `.env.example`

### Frontend (Vercel / Netlify)

1. Connect your GitHub repo
2. Set root directory to `frontend/`
3. Build command: `npm run build`
4. Output directory: `dist/`
5. Set `VITE_API_URL` to your backend deployment URL

---

## Security Notes

- The **testnet2 API key** (`sk_ddc3cfcc001e4a28ac3fad7407f99590`) is public and intentionally included in docs
- Private keys / mnemonics are managed exclusively by the Sphere SDK (never stored in the database)
- The `ADMIN_SECRET` must be changed in production before deployment
- No mainnet keys are used or referenced

---

## Assumptions & Design Decisions

1. **Resolution oracle = Crypto-secure RNG** for MVP. Markets are framed as provably-fair coin-flip games. Real-world oracles (CoinGecko prices, sports feeds) would be plugged in for production. See `backend/src/utils/rng.ts`.

2. **Platform fee = 0%**. All winnings go to players. Adding a fee is a one-line change in `payout.ts`.

3. **Payment request pattern** for staking (not direct sends). This creates a two-way on-chain handshake that ties each fund movement to a specific market + side — critical for bookkeeping.

4. **AstridOS = false**. Not included in MVP. Planned as a follow-up to run the Resolver Agent inside an AstridOS sandbox.

5. **Frontend wallet is in-browser** (IndexedDB). The ConnectClient protocol is partially scaffolded but the primary UX uses the browser-native wallet for easy demo.

---

## Live Demo

- **Frontend:** `https://sphere-predict.vercel.app` *(deploy after repository is public)*
- **Backend API:** `https://sphere-predict-backend.railway.app` *(deploy after repository is public)*
- **Market Agent Nametag:** `@spherepredict`
- **Testnet Explorer:** Available via Unicity network tooling

---

## License

MIT — built for the Unicity Builder Program
