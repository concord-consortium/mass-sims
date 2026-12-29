import { LUMP_IDS, type LumpId } from "./substances";
import { isLiquid, type LiquidId, type TestId } from "./tests";

/**
 * When the lump was examined, relative to its one destructive test. Both are kept because both
 * are real evidence and they can differ: a lump is waxy and pale before the bath and a greasy
 * pool after it, and the pair of observations is the argument.
 */
export interface Touches {
  before: boolean;
  after: boolean;
}

export interface LumpRecord {
  examined: Touches;
  /**
   * Which liquids were weighed. Before its test a lump can have either set beside it, so both may
   * be on record; afterwards only the one it was tested in is worth weighing.
   */
  weighed: { before: LiquidId[]; after: boolean };
  /** The one destructive test this lump has been given, or null while it still has material. */
  result: { test: TestId } | null;
}

const UNTOUCHED: Touches = { before: false, after: false };

export interface Trial {
  id: string;
  lumps: Record<LumpId, LumpRecord>;
}

// Ids are not security-sensitive; Math.random is fine, as in the Starter.
function makeTrialId(): string {
  return Math.random().toString(36).slice(2, 10);
}

export function makeEmptyTrial(): Trial {
  const lumps = {} as Record<LumpId, LumpRecord>;
  for (const id of LUMP_IDS) {
    lumps[id] = {
      examined: { ...UNTOUCHED },
      weighed: { before: [], after: false },
      result: null,
    };
  }
  return { id: makeTrialId(), lumps };
}

/** The lumps that still have material for a destructive test. */
export function untestedLumps(trial: Trial): LumpId[] {
  return LUMP_IDS.filter((id) => trial.lumps[id].result === null);
}

function withLump(trial: Trial, lump: LumpId, patch: Partial<LumpRecord>): Trial {
  return { ...trial, lumps: { ...trial.lumps, [lump]: { ...trial.lumps[lump], ...patch } } };
}

/**
 * Spends a lump's one shot. Returns the trial unchanged — same reference, so React skips the
 * render — if that lump has already been tested, which is the one-shot rule enforced in the
 * one place rather than in every caller.
 */
export function applyTest(trial: Trial, lump: LumpId, test: TestId): Trial {
  if (trial.lumps[lump].result !== null) return trial;
  return withLump(trial, lump, { result: { test } });
}

/** Whichever side of the lump's test we are on now. */
function phase(record: LumpRecord): keyof Touches {
  return record.result === null ? "before" : "after";
}

export function markExamined(trial: Trial, lump: LumpId): Trial {
  const record = trial.lumps[lump];
  return withLump(trial, lump, { examined: { ...record.examined, [phase(record)]: true } });
}

/** Whether there is a liquid to weigh: not the bath, nor one this lump's test did not use. */
export function canWeigh(record: LumpRecord, test: TestId): test is LiquidId {
  return isLiquid(test) && (record.result === null || record.result.test === test);
}

export function markWeighed(trial: Trial, lump: LumpId, liquid: LiquidId): Trial {
  const { weighed, result } = trial.lumps[lump];
  if (result !== null) return withLump(trial, lump, { weighed: { ...weighed, after: true } });
  if (weighed.before.includes(liquid)) return trial;
  return withLump(trial, lump, {
    weighed: { ...weighed, before: [...weighed.before, liquid] },
  });
}

/**
 * Gives one lump its material back, undoing the test it was given. What the student saw before
 * the test stays — they did look at it, and looking costs nothing.
 *
 * This is the narrow undo behind "Reset Test". Clearing a whole trial is `clearTrial`, reached
 * only from the trial card.
 */
export function resetLumpTest(trial: Trial, lump: LumpId): Trial {
  const record = trial.lumps[lump];
  if (record.result === null) return trial;
  // The post-test observations described a state that no longer exists, so they go with it.
  // What was seen beforehand still happened and stays.
  return withLump(trial, lump, {
    result: null,
    examined: { ...record.examined, after: false },
    weighed: { ...record.weighed, after: false },
  });
}

/** Empties a trial but keeps its identity, so its card stays in place. */
export function clearTrial(trial: Trial): Trial {
  return { ...makeEmptyTrial(), id: trial.id };
}
