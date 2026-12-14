import { UiStore as BaseUiStore } from "@concord-consortium/mass-sims-shared";
import type { Instance } from "mobx-state-tree";
import type { SortKey, SortState } from "../model/types";

/**
 * Per-session UI state: the shared `UiStore` base plus each trial's selected row, the table's sort,
 * and the Compare Trials view.
 *
 * `selectedSampleByTrial` maps a trial letter to the id of its selected sample. `sort` is one state
 * for all four trials, so switching trials keeps the columns comparable.
 *
 * `compareOpen` says whether the Compare Trials view is showing. `pinnedYear` is the year that view
 * highlights in every trial.
 *
 * `collapsePlayed` is the sample (as "B#7") whose collapse has been shown (played, or settled under
 * reduced motion) since it was selected, so the Cross Section shows its end pose instead of playing
 * it again if the panel is mounted again.
 *
 * All of these are `.volatile`, so they are not in snapshots: they are not saved, and restoring saved
 * state with `applySnapshot` does not reset them. A volatile value is observed by reference, so
 * every write replaces the object.
 */
export const UiStore = BaseUiStore.volatile(() => ({
  selectedSampleByTrial: {} as Readonly<Record<string, number>>,
  sort: { key: null, direction: 1 } as SortState,
  compareOpen: false,
  pinnedYear: null as number | null,
  collapsePlayed: null as string | null,
}))
  .views((self) => ({
    /** The id of the trial's selected sample, or `null`. The id may name a deleted sample. */
    selectedSampleId(letter: string): number | null {
      return self.selectedSampleByTrial[letter] ?? null;
    },
    isPinned(years: number): boolean {
      return self.pinnedYear === years;
    },
  }))
  .actions((self) => ({
    /** Selects the trial's sample `id`, or clears the trial's selection with `null`. */
    selectSample(letter: string, id: number | null) {
      const { [letter]: _previous, ...rest } = self.selectedSampleByTrial;
      self.selectedSampleByTrial = id === null ? rest : { ...rest, [letter]: id };
    },
    /** Clears every trial's selection. */
    clearSampleSelections() {
      self.selectedSampleByTrial = {};
    },
    /** Ascending → descending → not sorted. A different key starts at ascending. */
    cycleSort(key: SortKey) {
      const { key: current, direction } = self.sort;
      if (current !== key) self.sort = { key, direction: 1 };
      else if (direction === 1) self.sort = { key, direction: -1 };
      else self.sort = { key: null, direction: 1 };
    },
    /** Opens the view with `pinnedYear` pinned, or no pin for `null`. */
    openCompare(pinnedYear: number | null) {
      self.compareOpen = true;
      self.pinnedYear = pinnedYear;
    },
    /** Closes the view. The pin stays until the next open replaces it. */
    closeCompare() {
      self.compareOpen = false;
    },
    /** Records that the collapse played for `sampleKey`, or forgets it with `null`. */
    setCollapsePlayed(sampleKey: string | null) {
      self.collapsePlayed = sampleKey;
    },
    /** Pins `years`, whatever is pinned now. */
    pin(years: number) {
      self.pinnedYear = years;
    },
    /** Pins `years`. Pinning the pinned year clears the pin. */
    togglePin(years: number) {
      self.pinnedYear = self.pinnedYear === years ? null : years;
    },
  }));

export type UiStoreInstance = Instance<typeof UiStore>;
