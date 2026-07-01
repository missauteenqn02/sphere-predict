// Shared TypeScript types for the Sphere Predict system

export type MarketStatus = 'OPEN' | 'LOCKED' | 'RESOLVED' | 'CANCELLED';
export type Outcome = 'YES' | 'NO';
export type BetStatus = 'PENDING' | 'CONFIRMED' | 'PAID_OUT' | 'LOST' | 'REFUNDED' | 'CANCELLED';
export type BetSide = 'YES' | 'NO';

export interface Market {
  id: string;
  question: string;
  description: string;
  deadline: number;           // unix timestamp ms
  resolutionTime: number;     // unix timestamp ms
  resolutionSource: string;   // description of how outcome is determined
  status: MarketStatus;
  outcome?: Outcome;
  totalYesStake: string;      // base units as string (BigInt-safe)
  totalNoStake: string;       // base units as string (BigInt-safe)
  createdAt: number;
  resolvedAt?: number;
  resolutionSeed?: string;    // RNG seed for auditability
  resolutionLog?: string;     // JSON string of resolution details
  intentId?: string;          // Sphere Market intent bulletin board ID
}

export interface Bet {
  id: string;
  marketId: string;
  playerNametag: string;
  playerAddress: string;      // DIRECT:// address
  side: BetSide;
  amount: string;             // base units as string
  paymentRequestId: string;   // Sphere payment request ID
  status: BetStatus;
  payoutAmount?: string;
  payoutTxId?: string;        // on-chain transfer ID for winner payout
  createdAt: number;
  confirmedAt?: number;
  paidAt?: number;
}

export interface FaucetClaim {
  playerAddress: string;
  claimedAt: number;
  txId: string;
}

export interface CreateMarketInput {
  question: string;
  description: string;
  deadline: number;
  resolutionTime: number;
  resolutionSource: string;
}

export interface CreateBetIntentInput {
  marketId: string;
  playerNametag: string;
  playerAddress: string;
  side: BetSide;
  amount: string;
}
