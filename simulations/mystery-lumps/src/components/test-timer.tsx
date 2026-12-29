import { useFrameLoop } from "@concord-consortium/mass-sims-shared";
import { useState } from "react";
import { formatSimTime, simDurationSeconds } from "../model/sim-time";
import type { TestId } from "../model/tests";

import "./test-timer.scss";

/**
 * Wall-clock time a test takes to run, whatever span of sim time it stands for. The bath gets
 * longer because each of its steps needs time to be seen.
 */
export function runMs(test: TestId): number {
  return test === "bath" ? 10_000 : 7000;
}

/**
 * How far through its run a test is, 0 to 1. Starts from zero on mount, so anything that reads
 * it shares the timer's `key` and is replaced with it.
 */
export function useRunProgress(test: TestId, running: boolean): number {
  const durationMs = runMs(test);
  const [elapsedMs, setElapsedMs] = useState(0);
  useFrameLoop(
    (deltaMs) => {
      setElapsedMs((ms) => Math.min(durationMs, ms + deltaMs));
    },
    running && elapsedMs < durationMs,
  );
  return elapsedMs / durationMs;
}

export interface TestTimerProps {
  test: TestId;
  /** The bar only advances while a test is actually running; otherwise it sits where it is. */
  running: boolean;
}

/**
 * The bar that counts a test out. It takes several real seconds to fill, while the number beside
 * it counts whatever span of sim time the test stands for — two minutes in the vinegar, ten in
 * the bath. Showing both is what keeps the compression honest rather than
 * hidden: the student can see that the clock on screen is not the clock in the story.
 *
 * It hangs off the top of the bench the whole time rather than appearing for a run, so a student
 * can see how long the test they have chosen is going to stand for before committing a lump to
 * it. Empty until Run, full afterwards.
 *
 * It starts from zero on mount and has no reset of its own; the bench gives it a `key` that
 * changes whenever the run or the chosen test does, so it is replaced rather than rewound.
 */
export function TestTimer({ test, running }: TestTimerProps) {
  const total = simDurationSeconds(test);
  const progress = useRunProgress(test, running);

  return (
    <div className="test-timer">
      <div
        className="timer-track"
        // The bar is the visible half of a progress readout; the label below carries the same
        // information as text, and these attributes carry it to a screen reader.
        role="progressbar"
        aria-label="Test progress"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={Math.round(progress * total)}
        aria-valuetext={`${formatSimTime(progress * total)} of ${formatSimTime(total)}`}
      >
        <div className="timer-fill" style={{ width: `${progress * 100}%` }} />
      </div>
      <div className="timer-label">
        {formatSimTime(progress * total)} / {formatSimTime(total)}
      </div>
    </div>
  );
}
