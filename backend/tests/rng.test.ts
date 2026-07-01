import { describe, it, expect } from 'vitest';
import { resolveWithRng, verifyResolution } from '../src/utils/rng.js';

describe('resolveWithRng', () => {
  it('returns YES or NO only', () => {
    for (let i = 0; i < 100; i++) {
      const result = resolveWithRng(`market-${i}`);
      expect(['YES', 'NO']).toContain(result.outcome);
    }
  });

  it('returns a 64-character hex seed', () => {
    const result = resolveWithRng('test-market');
    expect(result.seed).toMatch(/^[0-9a-f]{64}$/);
  });

  it('returns crypto-secure-rng as the method', () => {
    const result = resolveWithRng('test-market');
    expect(result.method).toBe('crypto-secure-rng');
  });

  it('returns a timestamp', () => {
    const before = Date.now();
    const result = resolveWithRng('test-market');
    const after = Date.now();
    expect(result.timestamp).toBeGreaterThanOrEqual(before);
    expect(result.timestamp).toBeLessThanOrEqual(after);
  });

  it('produces different seeds on each call', () => {
    const a = resolveWithRng('market-a');
    const b = resolveWithRng('market-b');
    expect(a.seed).not.toBe(b.seed);
  });
});

describe('verifyResolution', () => {
  it('verifies that a seed produces the stated outcome', () => {
    for (let i = 0; i < 20; i++) {
      const result = resolveWithRng(`market-${i}`);
      expect(verifyResolution(result.seed, result.outcome)).toBe(true);
    }
  });

  it('rejects the wrong outcome for a given seed', () => {
    const result = resolveWithRng('market-verify-test');
    const wrong = result.outcome === 'YES' ? 'NO' : 'YES';
    expect(verifyResolution(result.seed, wrong)).toBe(false);
  });

  it('rejects an invalid seed', () => {
    expect(verifyResolution('not-a-valid-hex-seed', 'YES')).toBe(false);
    expect(verifyResolution('', 'NO')).toBe(false);
  });
});
