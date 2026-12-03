import type { SubstanceId } from "./substances";
import type { TestId } from "./tests";
import type { LumpRecord } from "./trial";

/** What a station draws. One per distinct thing a student can see or smell. */
export type VisualKey =
  | "none"
  | "rough"
  | "waxy"
  | "dissolving"
  | "fizzing"
  | "melting"
  | "no-smell";

export interface Observation {
  /** Describes what happens. Never names a substance or a class of substance. */
  caption: string;
  visual: VisualKey;
}

export interface PriorResult {
  test: TestId;
}

const NOTHING = "The lump sits where it was put. Nothing changes.";

// Each pair is deliberately word-for-word identical: handling sorts the lumps into a rough
// pair and a waxy pair and must never split one.
const HANDLE: Record<SubstanceId, Observation> = {
  "sea-salt": { caption: "Pale and rough.", visual: "rough" },
  "shell-rock": { caption: "Pale and rough.", visual: "rough" },
  paraffin: { caption: "Pale and waxy.", visual: "waxy" },
  "palm-oil": { caption: "Pale and waxy.", visual: "waxy" },
};

/**
 * Vinegar notes say the container is open: it is why the fizzing shell weighs less afterwards,
 * since the gas escapes rather than staying on the scale.
 */
function inVinegar(substance: SubstanceId): Observation {
  const outcome = inWater(substance, true);
  return { ...outcome, caption: `In an open container. ${outcome.caption}` };
}

function inWater(substance: SubstanceId, vinegar: boolean): Observation {
  if (substance === "sea-salt") {
    return {
      caption: vinegar
        ? "The lump shrinks away to nothing. No bubbles."
        : "The lump shrinks away to nothing. The water stays clear.",
      visual: "dissolving",
    };
  }
  if (vinegar && substance === "shell-rock") {
    return {
      caption: "A steady stream of small bubbles rises from the lump.",
      visual: "fizzing",
    };
  }
  return { caption: NOTHING, visual: "none" };
}

/** °C. One bath run warms the same lump through each in turn and reports every step. */
export const BATH_STEPS = [35, 55, 65] as const;

/** °C. Only the two waxes melt in the bath's range, and palm oil goes well before paraffin. */
const MELTING_POINT: Partial<Record<SubstanceId, number>> = { "palm-oil": 40, paraffin: 60 };

/** How each wax goes, softening first, at the step where it reaches its melting point. */
const MELTS: Partial<Record<SubstanceId, string>> = {
  "palm-oil": "the lump softens and slumps, then runs into a pool at the bottom of the dish.",
  paraffin: "the lump turns glossy and soft, sags, then melts into a clear pool in the dish.",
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
  const steps = BATH_STEPS.map((temp, i) => {
    const change =
      melt === null || i < melt
        ? "nothing changes."
        : i === melt
          ? MELTS[substance]
          : "the pool stays liquid.";
    return `At ${temp} °C, ${change}`;
  });
  return {
    caption: `In a dry dish inside the bath. ${steps.join(" ")}`,
    visual: melt === null ? "none" : "melting",
  };
}

/**
 * Handling a lump that has already been through a test describes what is there *now*, not what
 * was there before. The prior test's own outcome says what happened to it, so this reads that
 * rather than keeping a second table in step with the first.
 */
function handled(substance: SubstanceId, prior: PriorResult | null): Observation {
  // Only a destructive test is ever stored as a result, but guard anyway: handling or wafting
  // changes nothing, so there would be nothing new to describe.
  if (!prior || prior.test === "handle" || prior.test === "waft") return HANDLE[substance];

  const outcome = observe(substance, prior.test);
  switch (outcome.visual) {
    case "dissolving":
      return { caption: "There is nothing left to pick up.", visual: "dissolving" };
    case "melting":
      return { caption: "A shallow, greasy pool. It smears under a finger.", visual: "melting" };
    case "fizzing":
      return {
        caption: "Rougher than it was, and pitted where the bubbles came from.",
        visual: "fizzing",
      };
    default:
      return HANDLE[substance];
  }
}

/** None of the four lumps smells, before its test or after. */
const NO_SMELL: Observation = { caption: "No smell to speak of.", visual: "no-smell" };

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
    case "waft":
      return NO_SMELL;
    case "water":
      return inWater(substance, false);
    case "vinegar":
      return inVinegar(substance);
    case "bath":
      return inBath(substance);
  }
}

/**
 * What the scale reads once a lump's test is over. A melted or softened lump weighs what it did:
 * the material is all still there, just in another shape.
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

/**
 * Look, feel, smell: one free action, so the caption is the feel and the smell together. The
 * picture is what looking and feeling reveal; a smell has nothing to draw.
 */
export function examine(substance: SubstanceId, prior: PriorResult | null = null): Observation {
  const feel = handled(substance, prior);
  return { caption: `${feel.caption} ${NO_SMELL.caption}`, visual: feel.visual };
}

/**
 * The lump as it was last seen: its test's end state if it has one, otherwise what examining
 * it revealed, otherwise the anonymous blob every unexamined lump shares.
 */
export function lastSeen(substance: SubstanceId, record: LumpRecord): VisualKey | "unknown" {
  if (record.result) return observe(substance, record.result.test).visual;
  return record.examined.before ? examine(substance).visual : "unknown";
}
