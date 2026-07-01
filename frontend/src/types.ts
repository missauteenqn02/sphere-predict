// Shared types mirroring the backend (no import dependency)
export type MarketStatus = 'OPEN' | 'LOCKED' | 'RESOLVED' | 'CANCELLED';
export type Outcome = 'YES' | 'NO';
export type BetStatus = 'PENDING' | 'CONFIRMED' | 'PAID_OUT' | 'LOST' | 'REFUNDED' | 'CANCELLED';
export type BetSide = 'YES' | 'NO';

export interface Market {
  id: string;
  question: string;
  description: string;
  deadline: number;
  resolutionTime: number;
  resolutionSource: string;
  status: MarketStatus;
  outcome?: Outcome;
  totalYesStake: string;
  totalNoStake: string;
  createdAt: number;
  resolvedAt?: number;
  resolutionSeed?: string;
  totalBets?: number;
  uniquePlayers?: number;
}

export interface Bet {
  id: string;
  marketId: string;
  playerNametag: string;
  side: BetSide;
  amount: string;
  status: BetStatus;
  payoutAmount?: string;
  payoutTxId?: string;
}

export interface ResolutionLogEntry {
  marketId: string;
  question: string;
  outcome: Outcome;
  resolvedAt: number;
  resolutionSeed: string;
  totalYesStake: string;
  totalNoStake: string;
  totalPaidOut: string;
  participantCount: number;
  resolutionLog: Record<string, unknown>;
}

export interface SystemStatus {
  status: string;
  agent: {
    address: string;
    nametag: string | null;
    balance: Array<{ symbol: string; amount: string }>;
  };
  stats: {
    totalMarkets: number;
    openMarkets: number;
    lockedMarkets: number;
    resolvedMarkets: number;
  };
  timestamp: string;
}
