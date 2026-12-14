import type { Moisture, RockType } from "../trial-conditions";

export interface Conditions {
  rock: RockType;
  moisture: Moisture;
}

/**
 * Base erosion rate in mm per 1,000 years, from the "Rules matrix" tab of content design's
 * "Collapse Outcomes Table" sheet. Limestone loses rock at this rate (the roof thins). Granite
 * (`thickens: true`) gains it instead: the number is the depth of its weathered layer, which grows
 * toward year 0.
 */
export const ROCK_MODEL: Record<
  RockType,
  Record<Moisture, { baseRate: number; thickens?: boolean }>
> = {
  Limestone: { Wet: { baseRate: 55 }, Dry: { baseRate: 25 } },
  Granite: { Wet: { baseRate: 2, thickens: true }, Dry: { baseRate: 0.05, thickens: true } },
};

/**
 * Erosion is counted from 200,000 years before the collapse, so even the earliest sample on the
 * timeline starts from here.
 */
export const EROSION_START_YEARS = 200000;

/**
 * The weathered rock at the start, in mm, for every trial. From the sheet: 12 m of roof, of which
 * wet limestone erodes 11 by year 0.
 *
 * The sheet differs from this model in four ways. All four are on purpose; don't "fix" them:
 * 1. The sheet's granite columns are in metres, though headed "(mm)": they read 12 → 12.4 (wet) and
 *    12 → 12.01 (dry). Here they are × 1,000: 12,000 → 12,400 mm and 12,000 → 12,010 mm (Michael,
 *    2026-12-10). The sheet's note "Granite is .4mm deeper" means 0.4 m.
 * 2. The sheet shows wet limestone at year 0 as 1,000. Here it is 0, because `roofAt` reports 0
 *    once the roof has failed (see `CAVE_ROOF_FAIL`).
 * 3. A side note in the sheet says "remaining on collapse 2 m". The sheet's own table and its
 *    explanation both put the collapse at 1 m, and 2 m would make the cave fall in at 10,000 years.
 *    The threshold is 1,000 mm.
 * 4. The sheet has a 5-year row. It is not a timeline stop, so the sim never shows it.
 */
export const CAVE_ROOF_START = 12000;

/**
 * The roof fails at or below this, in mm. Wet limestone removes 55 / 1,000 × 200,000 = 11,000 mm
 * over the run, and 12,000 − 11,000 = 1,000, so only limestone + wet fails, and only at year 0
 * (year 10 still has 1,000.55 mm). Granite only gains rock, so it never fails. Roofs fail with
 * rock still standing, which is why the threshold is not zero. Once it fails, `roofAt` reports 0:
 * there is no cave left to have rock above it.
 */
export const CAVE_ROOF_FAIL = 1000;

/**
 * The reported rate scatters ±15% per sample; the roof uses the base rate. The scatter is what
 * makes sampling the same year twice worth doing. The two columns therefore do not reconcile
 * (kept on purpose; set this to 0 to make them).
 *
 * Never apply the jitter to the roof: the roof would then change every time the same year is
 * sampled, and at ±15% the limestone-wet collapse would fire only about half the time. A dependable
 * collapse needs a deterministic roof.
 */
export const RATE_JITTER = 0.15;

/**
 * The weathered rock at `years` before collapse, in mm. Granite's grows from the start value;
 * limestone's shrinks, and is 0 once the roof has failed. Deterministic.
 */
export function roofAt(conditions: Conditions, years: number): number {
  const { baseRate, thickens } = ROCK_MODEL[conditions.rock][conditions.moisture];
  const elapsed = Math.max(0, EROSION_START_YEARS - years);
  const depth = (baseRate / 1000) * elapsed;
  const standing = thickens ? CAVE_ROOF_START + depth : Math.max(0, CAVE_ROOF_START - depth);
  return isCollapsed(standing) ? 0 : standing;
}

/** One sample: a jittered rate and the deterministic roof. `rng` returns values in [0, 1). */
export function sampleAt(
  conditions: Conditions,
  years: number,
  rng: () => number,
): { years: number; rate: number; roof: number } {
  const { baseRate } = ROCK_MODEL[conditions.rock][conditions.moisture];
  const rate = baseRate * (1 + (rng() * 2 - 1) * RATE_JITTER);
  return { years, rate, roof: roofAt(conditions, years) };
}

export function isCollapsed(roof: number): boolean {
  return roof <= CAVE_ROOF_FAIL;
}

/** A whole number with thousands separators, for the table's cells. */
export function formatWhole(n: number): string {
  return Math.round(n).toLocaleString("en-US");
}

/** A rate for display: 2 decimals when it is between 0 and 1 (granite dry is 0.05), else whole. */
export function formatRate(n: number): string {
  return n > 0 && n < 1 ? n.toFixed(2) : formatWhole(n);
}
