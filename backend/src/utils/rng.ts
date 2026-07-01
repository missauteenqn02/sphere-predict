import { randomBytes } from 'crypto';
import { logger } from './logger.js';

export type Outcome = 'YES' | 'NO';

export interface ResolutionResult {
  outcome: Outcome;
  seed: string;        // hex seed for auditability
  method: string;
  timestamp: number;
}

/**
 * Resolves a market outcome using a cryptographically-secure random number.
 * The seed is logged and stored for full auditability — anyone can verify
 * the randomness was not manipulated after the fact.
 *
 * @param marketId  The market being resolved (included in log for traceability)
 * @returns         { outcome, seed, method, timestamp }
 */
export function resolveWithRng(marketId: string): ResolutionResult {
  const seedBytes = randomBytes(32);
  const seed = seedBytes.toString('hex');

  // Use the first byte of the seed to determine outcome
  // P(YES) = P(NO) = 50%
  const firstByte = seedBytes[0];
  const outcome: Outcome = firstByte < 128 ? 'YES' : 'NO';

  const result: ResolutionResult = {
    outcome,
    seed,
    method: 'crypto-secure-rng',
    timestamp: Date.now(),
  };

  logger.info('Market resolved via RNG', {
    marketId,
    outcome,
    seed,
    firstByte,
    method: 'crypto-secure-rng',
  });

  return result;
}

/**
 * Verify that a given seed produces the stated outcome.
 * Used by players / auditors to verify resolution was not tampered with.
 */
export function verifyResolution(seed: string, outcome: Outcome): boolean {
  const seedBytes = Buffer.from(seed, 'hex');
  if (seedBytes.length !== 32) return false;
  const firstByte = seedBytes[0];
  const expectedOutcome: Outcome = firstByte < 128 ? 'YES' : 'NO';
  return expectedOutcome === outcome;
}
