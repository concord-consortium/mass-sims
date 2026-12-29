import { Button, useFrameLoop } from "@concord-consortium/mass-sims-shared";
import clsx from "clsx";
import { useState } from "react";
import {
  BATH_STEPS,
  bathMeltStep,
  currentLiquidMass,
  currentMass,
  examine,
  formatMass,
  observe,
  ROOM_TEMPERATURE,
} from "../model/observe";
import { LUMP_ASSIGNMENT, type LumpId, type SubstanceId, startingMass } from "../model/substances";
import type { TestId } from "../model/tests";
import { canWeigh, type LumpRecord, type Trial } from "../model/trial";
import { TestPicker } from "./test-picker";
import { runMs, TestTimer, useRunProgress } from "./test-timer";

import "./test-lab.scss";

/**
 * Where the lump on the bench is: on the scale, in the apparatus for its test, on its way back to
 * the scale to be weighed again, or set aside while the test's liquid is weighed instead.
 */
export type Stage = "resting" | "testing" | "returning" | "weighing";

export interface TestLabProps {
  trial: Trial;
  /** The lump on the bench, spent or not, or null when the tray has not been used yet. */
  selectedLump: LumpId | null;
  test: TestId;
  stage: Stage;
  /** Changes whenever the meter should start over — a new run, or a reset of the lump's test. */
  timerEpoch: number;
  /** The most recent observation's caption, cleared when a different lump comes to the bench. */
  message: string | null;
  onTestChange: (test: TestId) => void;
  onExamine: () => void;
  /** Weighs the chosen test's liquid. */
  onWeigh: () => void;
  onRun: () => void;
  /** Undoes the test on the lump that is on the bench, giving it its material back. */
  onResetTest: () => void;
}

/**
 * The Test Lab: the bench, with the test picker down its right side. One lump at a time stands
 * on the scale, with the apparatus for the chosen test beside it, and a caption laid over the
 * bench for whatever was last observed.
 *
 * The scale weighs the bare lump. A test takes the lump off it, leaving it at zero, and brings back
 * whatever is left to be weighed again. Weigh test swaps the lump for the water or vinegar, with
 * the vessel zeroed out, so equipment never counts toward a reading.
 *
 * Observe stays on the counter when the lump goes to the apparatus; it is free, so it
 * is never part of the test area. Run and Reset Test share the bench's bottom-right corner: once a lump's test
 * has run, Reset replaces Run, because the lump has nothing left to test.
 *
 * A spent lump stays here until a different one is picked, which is the window in which it can
 * still be examined: how it feels after its test is evidence too.
 */
export function TestLab({
  trial,
  selectedLump,
  test,
  stage,
  timerEpoch,
  message,
  onTestChange,
  onExamine,
  onWeigh,
  onRun,
  onResetTest,
}: TestLabProps) {
  const record = selectedLump ? trial.lumps[selectedLump] : null;
  const substance = selectedLump ? LUMP_ASSIGNMENT[selectedLump] : null;
  const spent = record?.result != null;
  const weighing = stage === "weighing";
  const running = stage === "testing" || stage === "returning";
  const busy = running || weighing;
  // What its test does to the lump, played in the apparatus and then left standing on the scale.
  const outcome =
    substance && record?.result ? observe(substance, record.result.test).visual : "none";
  // A dissolved lump doesn't come back: the scale stands empty.
  const gone = outcome === "dissolving" && stage !== "testing";
  const look = substance && record?.examined.before ? examine(substance).visual : "unknown";

  const timerKey = `${timerEpoch}:${test}`;

  return (
    <div className="test-lab">
      <div className="lab-title">Test Lab</div>
      <div className="lab-body">
        <div className={clsx("bench", { running })}>
          {selectedLump === null ? (
            <p className="bench-prompt">Pick a sample from the tray to put it on the bench.</p>
          ) : (
            <>
              <div className={clsx("apparatus", `tool-${test}`, { weighing })} aria-hidden="true">
                {test === "bath" ? <HotPlate key={timerKey} running={running} /> : null}
                <span className="tool-label">{TOOL_LABELS[test]}</span>
              </div>
              {test === "bath" ? (
                <div className={clsx("bath-dish", spent && stage)} aria-hidden="true">
                  {/* Stands in for the lump while the dish is carried and turned over. */}
                  <span
                    className={clsx("bench-blob", `visual-${look}`, {
                      pool: outcome === "melting",
                    })}
                  />
                </div>
              ) : null}
              {gone ? null : (
                <div
                  // A different lump, or the same one handed back by a reset, arrives afresh.
                  key={`${selectedLump}:${spent}`}
                  className={clsx(
                    "bench-lump",
                    // Weighing adds to where the lump already is, so it doesn't arrive twice.
                    spent ? (weighing ? "resting" : stage) : "arriving",
                    `outcome-${outcome}`,
                    { tipped: record?.result?.test === "bath", weighing },
                  )}
                >
                  <span className="bench-letter">Sample {selectedLump}</span>
                  <span
                    className={clsx("bench-blob", `visual-${look}`)}
                    style={meltDelay(substance, record?.result?.test)}
                    aria-hidden="true"
                  />
                </div>
              )}
            </>
          )}
          <TestTimer
            // Replaced rather than rewound: a new run, or a change of test, gets a fresh bar.
            key={timerKey}
            test={test}
            running={running}
          />
          <Scale
            key={`${selectedLump}:${timerEpoch}`}
            lump={lumpReading(selectedLump, record, stage)}
            liquid={
              weighing && selectedLump && record && canWeigh(record, test)
                ? liquidReading(
                    currentMass(selectedLump, record),
                    currentLiquidMass(selectedLump, record, test),
                  )
                : null
            }
          />
          <div className="bench-counter">
            {selectedLump === null ? (
              <span />
            ) : (
              <>
                <Button
                  onPress={onExamine}
                  // Examining mid-run would describe the result before the test had finished.
                  isDisabled={busy}
                  action="lump_examined"
                >
                  <span aria-hidden="true">🔍</span> Observe
                </Button>
                <Button
                  onPress={onWeigh}
                  isDisabled={busy || record === null || !canWeigh(record, test)}
                  action="test_weighed"
                >
                  Weigh test
                </Button>
              </>
            )}
            {spent ? (
              <Button onPress={onResetTest} isDisabled={busy}>
                Reset Test
              </Button>
            ) : (
              <Button
                className="run-button"
                onPress={onRun}
                isDisabled={selectedLump === null || busy}
              >
                Run test
              </Button>
            )}
          </div>
          {message ? <p className="bench-message">{message}</p> : null}
        </div>
        <TestPicker test={test} running={busy} onTestChange={onTestChange} />
      </div>
    </div>
  );
}

/** What the drawn apparatus is called, for the student and for the placeholder art's caption. */
const TOOL_LABELS: Record<TestId, string> = {
  water: "beaker of water",
  // Open, which is why a fizzing lump can lose mass: the gas escapes.
  vinegar: "open tube of vinegar",
  bath: "dry dish in a warm bath",
  handle: "",
};

/**
 * The hot plate the bath stands on, its reading stepping up from room temperature and back down
 * to it as the run goes. Keyed with the timer, so a new run or a reset starts it over.
 */
function HotPlate({ running }: { running: boolean }) {
  const progress = useRunProgress("bath", running);
  const step = Math.min(BATH_STEPS.length - 1, Math.floor(progress * BATH_STEPS.length));
  const temperature = BATH_STEPS[step];
  return (
    <>
      <span className="hot-plate">
        <span className="plate-reading">{temperature} °C</span>
      </span>
      <span className="bath-phase">
        {temperature === ROOM_TEMPERATURE ? "Room temperature" : "Warming"}
      </span>
    </>
  );
}

/** A reading and the changes it goes through, each settling once its load lands or lifts. */
interface ReadingScript {
  from: number;
  changes: { atMs: number; to: number }[];
}

/** What the scale goes through at each stage: a lump landing on it, leaving it, or neither. */
function lumpReading(lump: LumpId | null, record: LumpRecord | null, stage: Stage): ReadingScript {
  if (lump === null || record === null) return { from: 0, changes: [] };
  const now = currentMass(lump, record);
  if (record.result === null) return { from: 0, changes: [{ atMs: ARRIVE_MS, to: now }] };
  switch (stage) {
    case "testing":
      return { from: startingMass(lump), changes: [{ atMs: 0, to: 0 }] };
    case "returning":
      return { from: 0, changes: [{ atMs: landingMs(record.result.test), to: now }] };
    case "resting":
    case "weighing":
      return { from: now, changes: [] };
  }
}

/** The lump comes off, the liquid goes on and off, and the lump goes back. */
function liquidReading(lumpMass: number, liquidMass: number): ReadingScript {
  return {
    from: lumpMass,
    changes: [
      { atMs: 0, to: 0 },
      { atMs: LIQUID_ON_MS, to: liquidMass },
      { atMs: LIQUID_OFF_MS, to: 0 },
      { atMs: LUMP_BACK_MS, to: lumpMass },
    ],
  };
}

/** The digital scale in the middle of the bench, its platform the place where the lump rests. */
function Scale({ lump, liquid }: { lump: ReadingScript; liquid: ReadingScript | null }) {
  return (
    <div className="bench-scale">
      {/* Hidden rather than replaced, so the lump doesn't land all over again afterwards. */}
      <div hidden={liquid !== null}>
        <Reading key={JSON.stringify(lump)} {...lump} />
      </div>
      {liquid ? <Reading {...liquid} /> : null}
    </div>
  );
}

function Reading({ from, changes }: ReadingScript) {
  const [elapsedMs, setElapsedMs] = useState(0);
  const endMs = Math.max(0, ...changes.map(({ atMs }) => atMs + SETTLE_MS));
  useFrameLoop((deltaMs) => setElapsedMs((ms) => Math.min(endMs, ms + deltaMs)), elapsedMs < endMs);
  let grams = from;
  let settling = false;
  for (const { atMs, to } of changes) {
    if (elapsedMs < atMs) break;
    const settled = Math.min(1, (elapsedMs - atMs) / SETTLE_MS);
    settling = settled < 1;
    grams += (to - grams) * settled;
  }
  return (
    // Announcing every frame would drown a screen reader; it hears where the reading settles.
    <output className="scale-reading" aria-label="Scale" aria-live={settling ? "off" : "polite"}>
      {formatMass(grams)}
    </output>
  );
}

// test-lab.scss animates the lump over the same times.
/** From the tray onto the scale. */
const ARRIVE_MS = 700;
/** Between the scale and the apparatus, either way. */
const TRAVEL_MS = 900;
/** The reading takes this long to come to rest once the lump lands or lifts. */
const SETTLE_MS = 400;

/** The bath's dish is carried over, turned out above the scale and taken back. */
const TIP_MS = 3200;
/** When the lump drops out of the upturned dish and lands on the scale. */
const TIP_LANDING_MS = 1800;

/** Weighing a liquid: when it lands on the scale, when it lifts, and when the lump is back. */
const LIQUID_ON_MS = 1700;
const LIQUID_OFF_MS = 3500;
const LUMP_BACK_MS = 5000;
/** When the liquid's reading has settled and can be recorded. */
export const LIQUID_READ_MS = LIQUID_ON_MS + SETTLE_MS;
/** The whole of it, until the lump's reading has settled again. */
export const WEIGH_MS = LUMP_BACK_MS + SETTLE_MS;

/** How long after its test a lump gets back to the scale. */
function landingMs(test: TestId): number {
  return test === "bath" ? TIP_LANDING_MS : TRAVEL_MS;
}

/** From the end of a test until the lump has been weighed again and the bench is still. */
export function returnMs(test: TestId): number {
  return test === "bath" ? TIP_MS : TRAVEL_MS + SETTLE_MS;
}

/** A lump melts at the bath step it happens at, and hardens again at the last one. */
function meltDelay(
  substance: SubstanceId | null,
  test: TestId | undefined,
): { animationDelay: string } | undefined {
  if (!substance || test !== "bath") return undefined;
  const step = bathMeltStep(substance);
  if (step === null) return undefined;
  const stepMs = runMs("bath") / BATH_STEPS.length;
  // One delay each for lump-melt and lump-harden.
  return { animationDelay: `${step * stepMs}ms, ${(BATH_STEPS.length - 1) * stepMs}ms` };
}
