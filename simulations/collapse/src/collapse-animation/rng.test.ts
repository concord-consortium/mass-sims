import { describe, expect, it } from "vitest";
import { makeRng } from "./rng";
import { SEED } from "./tuning";

/** The 1st to 5th and the 1000th values, from the prototype's own `mkrng`. */
const REFERENCE: [number, number[]][] = [
  [
    SEED,
    [
      0.5625084477942437, 0.7158509120345116, 0.10402108519338071, 0.9154694015160203,
      0.9069859655573964, 0.743919859174639,
    ],
  ],
  [
    SEED ^ 0x5bf03635,
    [
      0.4214039344806224, 0.6896859500557184, 0.25597619567997754, 0.10232492163777351,
      0.7486459382344037, 0.12703773891553283,
    ],
  ],
  [
    0,
    [
      0.00006295018829405308, 0.015747428173199296, 0.6164041024167091, 0.07161863497458398,
      0.5584883580449969, 0.06285453750751913,
    ],
  ],
];

describe("makeRng", () => {
  it.each(REFERENCE)("matches the prototype's sequence for seed %i", (seed, expected) => {
    const rnd = makeRng(seed);
    const got: number[] = [];
    for (let i = 0; i < 1000; i++) {
      const v = rnd();
      if (i < 5 || i === 999) got.push(v);
    }
    expect(got).toEqual(expected);
  });

  it("gives the same sequence for the same seed", () => {
    const a = makeRng(SEED);
    const b = makeRng(SEED);
    for (let i = 0; i < 100; i++) expect(a()).toBe(b());
  });

  it("stays in [0, 1)", () => {
    const rnd = makeRng(SEED);
    for (let i = 0; i < 10000; i++) {
      const v = rnd();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });
});
