/**
 * Deterministic 32-bit mulberry32 PRNG shared across world generation, VFX, audio noise, and telemetry.
 * Supports optional `?seed=<int>` override in DEV for reproducible QA captures (`A-08`).
 */
export function createSeededRng(seed = 0x51a9c3) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function resolveSeedOverride(fallbackSeed = 0x51a9c3) {
  if (import.meta.env?.DEV && typeof window !== 'undefined') {
    try {
      const raw = new URLSearchParams(window.location.search).get('seed');
      if (raw !== null && raw !== '') {
        const parsed = Number.parseInt(raw, 10);
        if (Number.isFinite(parsed)) return parsed >>> 0;
      }
    } catch {
      // Ignore query parse failures
    }
  }
  return fallbackSeed >>> 0;
}
