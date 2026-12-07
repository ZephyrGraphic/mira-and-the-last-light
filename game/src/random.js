// Deterministic seeded PRNG (Mulberry32) and query-string seed parser.
// Ensures rain drops, lightning timing, stars, and screenshot frames are reproducible.

export function createSeededRng(seed = 1) {
  let state = (seed >>> 0) || 1;
  return function nextFloat() {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

export function randomRange(rng, min, max) {
  return min + rng() * (max - min);
}

export function parseSeedFromQuery(search = '') {
  const params = new URLSearchParams(search);
  const raw = params.get('seed');
  if (raw === null) return 1;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 1;
}
