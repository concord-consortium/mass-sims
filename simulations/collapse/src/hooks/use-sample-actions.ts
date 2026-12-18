import { useAnnounce, useLogEvent } from "@concord-consortium/mass-sims-shared";
import { formatRate, formatWhole, isCollapsed } from "../model/erosion";
import type { SortKey } from "../model/types";
import { useStores } from "../stores/root-store";
import { logLater, useLogEventInOrder } from "./deferred-log";

/** Each column's name in the sort announcement: its heading without the unit. */
export const SORT_NAMES: Record<SortKey, string> = {
  years: "Years before collapse",
  rate: "Erosion rate",
  roof: "Weathered rock",
};

const samplesWord = (n: number) => (n === 1 ? "sample" : "samples");

/**
 * The one write path for the data table's interactions, used by the Sample button and the table,
 * so each store write, its log event, and its announcement can't drift apart. Every action works
 * on the selected trial.
 */
export function useSampleActions() {
  const store = useStores();
  const { ui } = store;
  const logEvent = useLogEventInOrder();
  const logEventNow = useLogEvent();
  const announce = useAnnounce();

  const takeSample = () => {
    const trial = ui.selectedTrialLetter;
    const { id, years, rate, roof } = store.takeSample();
    const sampleCount = store.activeTrial.sampleCount;
    logEvent("sample_taken", {
      trial,
      id,
      years,
      rate,
      roof,
      collapsed: isCollapsed(roof),
      sampleCount,
    });
    announce(
      `Sampled ${formatWhole(years)} years before collapse. Erosion rate ${formatRate(rate)} ` +
        `millimeters per 1,000 years, weathered rock ${formatWhole(roof)} millimeters. ` +
        `Trial ${trial} now has ${sampleCount} ${samplesWord(sampleCount)}.`,
    );
  };

  /** Selects the sample `id`. Selecting the selected sample, or `null`, deselects. */
  const selectSample = (id: number | null) => {
    const trial = ui.selectedTrialLetter;
    const current = store.selectedSample;
    const target = id === null || id === current?.id ? null : store.activeTrial.sampleById(id);
    if (target === undefined) return;
    if (target === null) {
      if (!current) return;
      ui.selectSample(trial, null);
      logEvent("sample_selected", {
        trial,
        id: current.id,
        years: current.years,
        selected: false,
      });
      announce("Deselected. Select a row to see its cross section.");
      return;
    }
    ui.selectSample(trial, target.id);
    logEvent("sample_selected", { trial, id: target.id, years: target.years, selected: true });
    announce(`Selected the sample at ${formatWhole(target.years)} years before collapse.`);
  };

  /**
   * Selects the sample `id` when keyboard focus reaches its row, so arrowing through the rows plays
   * the cross sections as an animation. It never deselects. It does not announce: the screen reader
   * already reads the row's label when focus lands on it. Its log event waits until the student
   * stops on a row (see `logLater`).
   */
  const selectSampleOnFocus = (id: number) => {
    const trial = ui.selectedTrialLetter;
    if (store.selectedSample?.id === id) return;
    const target = store.activeTrial.sampleById(id);
    if (!target) return;
    ui.selectSample(trial, id);
    logLater("sample_selected", () =>
      logEventNow("sample_selected", { trial, id, years: target.years, selected: true }),
    );
  };

  const deleteSample = (id: number) => {
    const trial = ui.selectedTrialLetter;
    const sample = store.activeTrial.sampleById(id);
    if (!sample) return;
    store.deleteSample(trial, id);
    const remaining = store.activeTrial.sampleCount;
    logEvent("sample_deleted", { trial, id, years: sample.years, remaining });
    announce(`Row deleted. ${remaining} ${samplesWord(remaining)} left.`);
  };

  /** `view` says which heading was pressed: the data table's or the Compare Trials view's. */
  const cycleSort = (key: SortKey, view: "table" | "compare" = "table") => {
    ui.cycleSort(key);
    const { key: sorted, direction } = ui.sort;
    logEvent("table_sorted", {
      trial: ui.selectedTrialLetter,
      key,
      direction: sorted === null ? "none" : direction === 1 ? "ascending" : "descending",
      view,
    });
    announce(
      sorted === null
        ? "Not sorted. Back to the order you took the samples in."
        : `Sorted by ${SORT_NAMES[sorted]}, ${direction === 1 ? "lowest" : "highest"} first.`,
    );
  };

  return { takeSample, selectSample, selectSampleOnFocus, deleteSample, cycleSort };
}
