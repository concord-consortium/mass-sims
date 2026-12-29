import { setInteractiveState, useInitMessage } from "@concord-consortium/lara-interactive-api";
import {
  SimulationFrame,
  TrialCard,
  useLogEvent,
  useReloadWarning,
} from "@concord-consortium/mass-sims-shared";
import { useCallback, useEffect, useRef, useState } from "react";
import { EvidencePanel } from "./components/evidence-panel";
import { LumpTray } from "./components/lump-tray";
import { LIQUID_READ_MS, returnMs, type Stage, TestLab, WEIGH_MS } from "./components/test-lab";
import { runMs } from "./components/test-timer";
import { TrialCardBody } from "./components/trial-card-body";
import { currentLiquidMass, currentMass, examine, formatMass, observe } from "./model/observe";
import type { SavedState } from "./model/saved-state";
import { formatSimTime, simDurationSeconds } from "./model/sim-time";
import type { LumpId } from "./model/substances";
import { LUMP_ASSIGNMENT } from "./model/substances";
import { CONSUMING_TESTS, type TestId } from "./model/tests";
import {
  applyTest,
  canWeigh,
  clearTrial,
  makeEmptyTrial,
  markExamined,
  markWeighed,
  resetLumpTest,
  type Trial,
} from "./model/trial";

import "./app.scss";

const TRIAL_LIMIT = 10; // Matches TrialCard's A–J letter cap.
const RUNNING_MESSAGE = "Running…";

export function App() {
  const [{ trials, selectedId }, setState] = useState(() => {
    const first = makeEmptyTrial();
    return { trials: [first] as Trial[], selectedId: first.id };
  });
  // The lump on the bench. It stays there after its test is spent — that window is the only
  // time it can still be examined.
  const [selectedLump, setSelectedLump] = useState<LumpId | null>(null);
  const [test, setTest] = useState<TestId>(CONSUMING_TESTS[0]);
  // The bench caption. Transient and never persisted, so a reload shows the Data column's
  // record rather than a stale one-off line.
  const [message, setMessage] = useState<string | null>(null);
  const [stage, setStage] = useState<Stage>("resting");
  // Bumped whenever the meter should start over: a run, or a reset handing the lump back.
  // Running the same test twice would otherwise leave the bar sitting full.
  const [timerEpoch, setTimerEpoch] = useState(0);
  const runTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const logEvent = useLogEvent();

  const initMsg = useInitMessage<SavedState>();
  const isEmbedded = initMsg !== null;
  useEffect(() => {
    if (initMsg && "interactiveState" in initMsg && initMsg.interactiveState) {
      setState(initMsg.interactiveState);
    }
  }, [initMsg]);
  useEffect(() => {
    setInteractiveState<SavedState>({ trials, selectedId });
  }, [trials, selectedId]);

  // Clear a pending animation on unmount so a late timer can't set state on a dead component.
  useEffect(
    () => () => {
      if (runTimer.current) clearTimeout(runTimer.current);
    },
    [],
  );

  const selected = trials.find((t) => t.id === selectedId) ?? trials[0];
  const anythingObserved = trials.some((t) =>
    Object.values(t.lumps).some(
      (l) =>
        l.result !== null || l.examined.before || l.examined.after || l.weighed.before.length > 0,
    ),
  );
  useReloadWarning(!isEmbedded && anythingObserved);

  const updateTrial = useCallback((id: string, change: (trial: Trial) => Trial) => {
    setState((prev) => ({
      ...prev,
      trials: prev.trials.map((t) => (t.id === id ? change(t) : t)),
    }));
  }, []);

  // Whatever takes the lump off the bench ends its run; the result is already in the record.
  const clearBench = useCallback(() => {
    if (runTimer.current) clearTimeout(runTimer.current);
    setStage("resting");
    setSelectedLump(null);
    setMessage(null);
  }, []);

  const addTrial = useCallback(() => {
    const trial = makeEmptyTrial();
    logEvent("trial_started", {});
    clearBench();
    setState((prev) =>
      prev.trials.length >= TRIAL_LIMIT
        ? prev
        : { trials: [...prev.trials, trial], selectedId: trial.id },
    );
  }, [clearBench, logEvent]);

  const selectTrial = useCallback(
    (id: string) => {
      if (id === selectedId) return;
      // A lump belongs to its trial, so the bench empties when the trial changes under it.
      clearBench();
      setState((prev) => ({ ...prev, selectedId: id }));
    },
    [clearBench, selectedId],
  );

  const resetTrial = useCallback(
    (id: string) => {
      logEvent("trial_reset", {});
      updateTrial(id, clearTrial);
      clearBench();
    },
    [clearBench, logEvent, updateTrial],
  );

  // Picking a different lump clears the bench caption: it described the lump that just left,
  // and its record lives in the Data column now.
  const pickLump = useCallback(
    (lump: LumpId) => {
      clearBench();
      setSelectedLump(lump);
    },
    [clearBench],
  );

  const examineLump = useCallback(() => {
    if (!selectedLump) return;
    logEvent("lump_examined", { lump: selectedLump });
    updateTrial(selected.id, (t) => markExamined(t, selectedLump));
    const record = selected.lumps[selectedLump];
    const { caption } = examine(LUMP_ASSIGNMENT[selectedLump], record.result);
    setMessage(`${caption} ${formatMass(currentMass(selectedLump, record))}.`);
  }, [logEvent, selected, selectedLump, updateTrial]);

  // Goes on record as soon as the reading settles, while the liquid is still on the scale.
  const weighTest = useCallback(() => {
    if (!selectedLump) return;
    const record = selected.lumps[selectedLump];
    if (!canWeigh(record, test)) return;
    logEvent("test_weighed", { lump: selectedLump, test });
    setMessage(null);
    setStage("weighing");
    if (runTimer.current) clearTimeout(runTimer.current);
    runTimer.current = setTimeout(() => {
      updateTrial(selected.id, (t) => markWeighed(t, selectedLump, test));
      setMessage(`Mass of ${test}: ${formatMass(currentLiquidMass(selectedLump, record, test))}.`);
      runTimer.current = setTimeout(() => setStage("resting"), WEIGH_MS - LIQUID_READ_MS);
    }, LIQUID_READ_MS);
  }, [logEvent, selected, selectedLump, test, updateTrial]);

  // Undoes just this lump's test, leaving it on the bench with its material back. Resetting a
  // whole trial stays on the trial card, which is the only control that reaches the other lumps.
  const resetTest = useCallback(() => {
    if (!selectedLump) return;
    logEvent("test_reset", { lump: selectedLump });
    updateTrial(selected.id, (t) => resetLumpTest(t, selectedLump));
    setMessage(null);
    setTimerEpoch((n) => n + 1);
  }, [logEvent, selected.id, selectedLump, updateTrial]);

  // The result is committed up front and the animation is only a delay before the student may
  // act again, so a reload mid-run loses nothing.
  const runTest = useCallback(() => {
    if (!selectedLump) return;
    logEvent("test_run", { lump: selectedLump, test });
    updateTrial(selected.id, (t) => applyTest(t, selectedLump, test));
    const result = observe(LUMP_ASSIGNMENT[selectedLump], test);
    const outcome = `${result.caption} (${formatSimTime(simDurationSeconds(test))})`;
    setMessage(RUNNING_MESSAGE);
    setStage("testing");
    setTimerEpoch((n) => n + 1);
    if (runTimer.current) clearTimeout(runTimer.current);
    runTimer.current = setTimeout(() => {
      setStage("returning");
      // The outcome waits until the lump has been weighed again.
      runTimer.current = setTimeout(
        () => {
          setStage("resting");
          setMessage(outcome);
        },
        // Nothing comes back from a lump that dissolved.
        result.visual === "dissolving" ? 0 : returnMs(test),
      );
    }, runMs(test));
  }, [logEvent, selected.id, selectedLump, test, updateTrial]);

  return (
    <SimulationFrame
      simTitle="Mystery Lumps"
      tagline="Choose one test to distinguish lumps"
      infoModalContent={
        <p>
          Four lumps were collected from a beach. Each one has enough material for a single test, so
          choose carefully — but you can look at them and handle them as often as you like. Record
          what you observe; the simulation will not tell you what anything is.
        </p>
      }
    >
      <SimulationFrame.Trials>
        {trials.map((trial, i) => (
          <TrialCard
            key={trial.id}
            index={i}
            selected={trial.id === selectedId}
            onSelect={() => selectTrial(trial.id)}
            onReset={() => resetTrial(trial.id)}
          >
            <TrialCardBody trial={trial} />
          </TrialCard>
        ))}
        {trials.length < TRIAL_LIMIT ? (
          <button
            type="button"
            className="new-trial-card"
            aria-label="New trial"
            onClick={addTrial}
          >
            <span className="new-trial-icon" aria-hidden="true">
              +
            </span>
            New
          </button>
        ) : null}
      </SimulationFrame.Trials>

      <SimulationFrame.Simulation instruction="Each sample has enough for one test — observation is free">
        <LumpTray trial={selected} selectedLump={selectedLump} onSelect={pickLump} />
        <TestLab
          trial={selected}
          selectedLump={selectedLump}
          test={test}
          stage={stage}
          timerEpoch={timerEpoch}
          message={message}
          onTestChange={setTest}
          onExamine={examineLump}
          onWeigh={weighTest}
          onRun={runTest}
          onResetTest={resetTest}
        />
      </SimulationFrame.Simulation>

      <SimulationFrame.Data>
        <EvidencePanel
          trial={selected}
          runningLump={stage === "testing" || stage === "returning" ? selectedLump : null}
        />
      </SimulationFrame.Data>
    </SimulationFrame>
  );
}
