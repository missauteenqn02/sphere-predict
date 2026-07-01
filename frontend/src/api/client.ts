import type { Market, Bet, ResolutionLogEntry, SystemStatus } from '../types';

const BASE_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3001';

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`, {
    headers: { 'Content-Type': 'application/json', ...options?.headers },
    ...options,
  });

  const data = await res.json() as T & { error?: string };

  if (!res.ok) {
    throw new Error((data as { error?: string }).error ?? `HTTP ${res.status}`);
  }

  return data;
}

// ─── Markets ─────────────────────────────────────────────────────────────────

export async function fetchMarkets(status?: string): Promise<{ markets: Market[] }> {
  const qs = status ? `?status=${status}` : '';
  return request(`/markets${qs}`);
}

export async function fetchMarket(id: string): Promise<{ market: Market; bets: Bet[] }> {
  return request(`/markets/${id}`);
}

export async function createBetIntent(
  marketId: string,
  body: { side: 'YES' | 'NO'; amount: string; playerNametag: string; playerAddress: string },
): Promise<{ bet: Bet & { paymentRequestId: string }; message: string }> {
  return request(`/markets/${marketId}/bet-intent`, {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export async function fetchResolutionLog(marketId: string): Promise<unknown> {
  return request(`/markets/${marketId}/resolution-log`);
}

// ─── Players ─────────────────────────────────────────────────────────────────

export async function fetchPlayerBets(nametag: string): Promise<{ bets: Bet[] }> {
  return request(`/players/${nametag}/bets`);
}

export async function claimFaucet(playerAddress: string, playerNametag?: string): Promise<{
  success: boolean;
  txId?: string;
  amount?: string;
  message?: string;
  error?: string;
}> {
  return request('/players/faucet', {
    method: 'POST',
    body: JSON.stringify({ playerAddress, playerNametag }),
  });
}

// ─── System ──────────────────────────────────────────────────────────────────

export async function fetchSystemStatus(): Promise<SystemStatus> {
  return request('/system/status');
}

export async function fetchFullResolutionLog(): Promise<{ resolutionLog: ResolutionLogEntry[] }> {
  return request('/system/resolution-log');
}
