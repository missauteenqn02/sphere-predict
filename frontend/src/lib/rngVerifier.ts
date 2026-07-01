/**
 * Client-side RNG verification utility.
 * Mirrors the backend logic so players can audit outcomes in the browser.
 */
export function verifyResolution(seed: string, outcome: 'YES' | 'NO'): boolean {
  try {
    if (!seed || seed.length !== 64) return false;
    const bytes = hexToBytes(seed);
    if (bytes.length !== 32) return false;
    const firstByte = bytes[0];
    const expected: 'YES' | 'NO' = firstByte < 128 ? 'YES' : 'NO';
    return expected === outcome;
  } catch {
    return false;
  }
}

function hexToBytes(hex: string): number[] {
  const bytes: number[] = [];
  for (let i = 0; i < hex.length; i += 2) {
    bytes.push(parseInt(hex.slice(i, i + 2), 16));
  }
  return bytes;
}
