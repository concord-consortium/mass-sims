import { LUMP_ASSIGNMENT, type LumpId, type SubstanceId, startingMass } from "./substances";
import type { LiquidId, TestId } from "./tests";
import type { LumpRecord } from "./trial";

/** What a station draws. One per distinct thing a student can see or feel. */
export type VisualKey = "none" | "rough" | "waxy" | "dissolving" | "fizzing" | "melting";

export interface Observation {
  /** Describes what happens. Never names a substance or a class of substance. */
  caption: string;
  visual: VisualKey;
}

export interface PriorResult {
  test: TestId;
}

const NOTHING = "No change.";

// Each pair is deliberately word-for-word identical: handling sorts the lumps into a rough
// pair and a waxy pair and must never split one.
const HANDLE: Record<SubstanceId, Observation> = {
  "sea-salt": { caption: "Pale and rough.", visual: "rough" },
  "shell-rock": { caption: "Pale and rough.", visual: "rough" },
  paraffin: { caption: "Pale and waxy.", visual: "waxy" },
  "palm-oil": { caption: "Pale and waxy.", visual: "waxy" },
};

function inWater(substance: SubstanceId, vinegar: boolean): Observation {
  if (substance === "sea-salt") {
    return {
      caption: vinegar
        ? "Shrinks until no lump is left to weigh. No bubbles."
        : "Shrinks until no lump is left to weigh. Water stays clear.",
      visual: "dissolving",
    };
  }
  if (vinegar && substance === "shell-rock") {
    return {
      caption: "A steady stream of small bubbles.",
      visual: "fizzing",
    };
  }
  return { caption: NOTHING, visual: "none" };
}

/** °C. */
export const ROOM_TEMPERATURE = 20;

/**
 * °C. One bath run warms the same lump through each in turn, from room temperature and back to
 * it: a melted lump has to harden again before it can be tipped out of its dish and weighed.
 */
export const BATH_STEPS = [ROOM_TEMPERATURE, 35, 55, 65, ROOM_TEMPERATURE] as const;

/** °C. Only the two waxes melt in the bath's range, and palm oil goes well before paraffin. */
const MELTING_POINT: Partial<Record<SubstanceId, number>> = { "palm-oil": 35, paraffin: 55 };

/** How each wax goes, softening first, at the step where it reaches its melting point. */
const MELTS: Partial<Record<SubstanceId, string>> = {
  "palm-oil": "softens, then runs into a pool.",
  paraffin: "turns glossy and soft, then melts into a clear pool.",
};

/** Which of the bath's steps the lump melts at, or null if it never does. */
export function bathMeltStep(substance: SubstanceId): number | null {
  const point = MELTING_POINT[substance];
  if (point === undefined) return null;
  const step = BATH_STEPS.findIndex((temp) => temp >= point);
  return step < 0 ? null : step;
}

/**
 * The lump sits in a dry dish inside the bath, so only heat reaches it — which is why salt,
 * dissolving in every other liquid test, does nothing here.
 */
function inBath(substance: SubstanceId): Observation {
  const melt = bathMeltStep(substance);
  if (melt === null) return { caption: NOTHING, visual: "none" };
  // Non-breaking spaces keep each temperature with its unit in the narrow Data column.
  const unchanged = BATH_STEPS.slice(1, melt).map((temp) => `No change at ${temp}\u00a0°C.`);
  return {
    caption: [
      ...unchanged,
      `At ${BATH_STEPS[melt]}\u00a0°C, ${MELTS[substance]}`,
      `Back at ${ROOM_TEMPERATURE}\u00a0°C, hardens.`,
    ].join(" "),
    visual: "melting",
  };
}

/**
 * Handling a lump that has already been through a test describes what is there *now*, not what
 * was there before. The prior test's own outcome says what happened to it, so this reads that
 * rather than keeping a second table in step with the first.
 */
function handled(substance: SubstanceId, prior: PriorResult | null): Observation {
  // Only a destructive test is ever stored as a result, but guard anyway: handling changes
  // nothing, so there would be nothing new to describe.
  if (!prior || prior.test === "handle") return HANDLE[substance];

  const outcome = observe(substance, prior.test);
  switch (outcome.visual) {
    case "dissolving":
      return {
        caption: `No lump is left to pick up. The ${prior.test} looks clear.`,
        visual: "dissolving",
      };
    case "melting":
      return { caption: "A thin, flat disc. Pale and waxy.", visual: "melting" };
    case "fizzing":
      return {
        caption: "Pale, rough and pitted.",
        visual: "fizzing",
      };
    default:
      return HANDLE[substance];
  }
}

/**
 * What a student observes. Pure and exhaustive — every fact in the design spec's table lives
 * here and nowhere else, which is why the unit tests point at this function rather than at
 * the components that render it.
 *
 * `prior` is the lump's already-spent test. Handling depends on it: a lump that has melted feels
 * like a pool rather than a block. The three destructive tests ignore it, since a lump only ever
 * gets one of them.
 */
export function observe(
  substance: SubstanceId,
  test: TestId,
  prior: PriorResult | null = null,
): Observation {
  switch (test) {
    case "handle":
      return handled(substance, prior);
    case "water":
      return inWater(substance, false);
    case "vinegar":
      return inWater(substance, true);
    case "bath":
      return inBath(substance);
  }
}

/**
 * The lump's mass once its test is over. A melted lump weighs what it did: the material is all
 * still there, just in another shape.
 */
export function massAfter(substance: SubstanceId, test: TestId, before: number): number {
  switch (observe(substance, test).visual) {
    case "dissolving":
      return 0;
    // Two minutes of fizzing carries off a little of the shell as gas.
    case "fizzing":
      return Math.round((before - 0.4) * 10) / 10;
    default:
      return before;
  }
}

/** What the lump weighs as it is now, its test included if it has had one. */
export function currentMass(lump: LumpId, record: LumpRecord): number {
  const before = startingMass(lump);
  return record.result ? massAfter(LUMP_ASSIGNMENT[lump], record.result.test, before) : before;
}

/** Grams. Enough to dissolve all of the salt. */
export const LIQUID_MASS = 250;

/**
 * What the liquid weighs once the test is over, whatever has gone into it included. Fizzing takes
 * 0.4 g off the shell rock: about 0.2 g stays in the vinegar and the rest leaves as gas, so the
 * lump and the vinegar together come up short.
 */
export function liquidMassAfter(
  substance: SubstanceId,
  liquid: LiquidId,
  lumpMass: number,
): number {
  switch (observe(substance, liquid).visual) {
    case "dissolving":
      return LIQUID_MASS + lumpMass;
    case "fizzing":
      return LIQUID_MASS + 0.2;
    default:
      return LIQUID_MASS;
  }
}

/** What the liquid weighs as it is now: fresh until this lump's test has been run in it. */
export function currentLiquidMass(lump: LumpId, record: LumpRecord, liquid: LiquidId): number {
  return record.result?.test === liquid
    ? liquidMassAfter(LUMP_ASSIGNMENT[lump], liquid, startingMass(lump))
    : LIQUID_MASS;
}

export function formatMass(grams: number): string {
  return `${grams.toFixed(1)} g`;
}

/** Observe: the one free action. */
export function examine(substance: SubstanceId, prior: PriorResult | null = null): Observation {
  return handled(substance, prior);
}

/**
 * The lump as it was last seen: its test's end state if it has one, otherwise what examining
 * it revealed, otherwise the anonymous blob every unexamined lump shares.
 */
export function lastSeen(substance: SubstanceId, record: LumpRecord): VisualKey | "unknown" {
  if (record.result) return observe(substance, record.result.test).visual;
  return record.examined.before ? examine(substance).visual : "unknown";
}
