/**
 * Pure Deterministic PRNG & Seed Hashing
 * Zero DOM/browser globals.
 */

const DEFAULT_SEED = 0x9e3779b9;

/**
 * Hashes a numeric or string seed into an unsigned 32-bit integer.
 * Uses FNV-1a 32-bit for strings and bit-mixing for numbers.
 * @param {number|string} seedInput
 * @returns {number}
 */
export function hashSeed(seedInput) {
  if (typeof seedInput === 'number' && Number.isFinite(seedInput)) {
    let x = (Math.floor(seedInput) >>> 0) || DEFAULT_SEED;
    x ^= x >>> 16;
    x = Math.imul(x, 0x85ebca6b) >>> 0;
    x ^= x >>> 13;
    x = Math.imul(x, 0xc2b2ae35) >>> 0;
    x ^= x >>> 16;
    return x >>> 0;
  }

  const str = seedInput == null ? 'siegeforge-default' : String(seedInput);
  let hash = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash === 0 ? DEFAULT_SEED : hash >>> 0;
}

/**
 * Creates a deterministic Mulberry32 PRNG instance.
 * @param {number|string} seed
 * @returns {{
 *   seed: number,
 *   next: () => number,
 *   int: (min: number, max: number) => number,
 *   range: (min: number, max: number) => number,
 *   chance: (p: number) => boolean,
 *   pick: <T>(arr: readonly T[]) => T | undefined,
 *   weightedPick: <T>(items: readonly T[]) => T | undefined,
 *   shuffle: <T>(arr: readonly T[]) => T[],
 *   fork: (salt: number|string) => ReturnType<typeof createRng>
 * }}
 */
export function createRng(seed = DEFAULT_SEED) {
  const initialSeed = hashSeed(seed);
  let state = initialSeed;
  let stepCount = 0;

  function next() {
    stepCount += 1;
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  function range(min, max) {
    const lo = Number(min);
    const hi = Number(max);
    if (hi <= lo) return lo;
    return lo + next() * (hi - lo);
  }

  function int(min, max) {
    const lo = Math.ceil(Math.min(min, max));
    const hi = Math.floor(Math.max(min, max));
    if (hi <= lo) return lo;
    return lo + Math.floor(next() * (hi - lo + 1));
  }

  function chance(p) {
    if (p <= 0) return false;
    if (p >= 1) return true;
    return next() < p;
  }

  function pick(arr) {
    if (!Array.isArray(arr) || arr.length === 0) return undefined;
    return arr[Math.floor(next() * arr.length)];
  }

  function weightedPick(items) {
    if (!Array.isArray(items) || items.length === 0) return undefined;
    let total = 0;
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      const w = Array.isArray(item)
        ? Number(item[1] ?? 1)
        : Number(item?.weight ?? 1);
      if (w > 0) total += w;
    }
    if (total <= 0) return pick(items);

    let roll = next() * total;
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      const w = Array.isArray(item)
        ? Number(item[1] ?? 1)
        : Number(item?.weight ?? 1);
      if (w <= 0) continue;
      roll -= w;
      if (roll <= 0) {
        return Array.isArray(item) ? item[0] : item;
      }
    }
    const last = items[items.length - 1];
    return Array.isArray(last) ? last[0] : last;
  }

  function shuffle(arr) {
    if (!Array.isArray(arr)) return [];
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(next() * (i + 1));
      const tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  }

  function fork(salt = 'fork') {
    const saltHash = hashSeed(salt);
    const derived = (initialSeed ^ saltHash ^ Math.imul(stepCount + 1, 0x9e3779b1)) >>> 0;
    return createRng(derived);
  }

  return {
    seed: initialSeed,
    next,
    int,
    range,
    chance,
    pick,
    weightedPick,
    shuffle,
    fork,
  };
}
