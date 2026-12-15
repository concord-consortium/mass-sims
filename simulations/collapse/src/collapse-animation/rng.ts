/**
 * A seeded xorshift random number generator, ported unchanged from the prototype. The engine
 * makes a new one with the same seed on every play, so every replay is the same replay.
 *
 * Returns a function that gives the next number in [0, 1) on each call. A seed of 0 is treated
 * as 1, because xorshift never leaves 0.
 */
export function makeRng(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5;
    s >>>= 0;
    return s / 4294967296;
  };
}
