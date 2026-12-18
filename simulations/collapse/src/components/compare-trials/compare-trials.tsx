import { observer } from "mobx-react-lite";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import CloseIcon from "../../assets/close-icon.svg?react";
import CompareIcon from "../../assets/compare-icon.svg?react";
import { flushLog } from "../../hooks/deferred-log";
import { useCompareActions } from "../../hooks/use-compare-actions";
import { useStores } from "../../stores/root-store";
import { COLLAPSE_TRIAL_LETTERS } from "../../trial-conditions";
import { COLUMN_NAMES } from "../data-table/table-head";
import { COLUMNS, CompareColumn } from "./compare-column";
import { useCompareKeyboardNav } from "./use-compare-keyboard-nav";
import { useDialogLifecycle } from "./use-dialog-lifecycle";
import { useFocusTrap } from "./use-focus-trap";
import "./compare-trials.scss";

const LEGEND = COLUMNS.map(({ key, label }) => [label, COLUMN_NAMES[key]] as const);

/**
 * All four trials' samples side by side, over the Trials and Simulation panels. Mounted only while
 * open.
 *
 * A dialog, but not `aria-modal`: that would hide the live region, which is outside the dialog, and
 * silence every announcement. Making the panels it covers inert does the isolating instead.
 */
export const CompareTrials = observer(function CompareTrials() {
  const rootRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const store = useStores();
  const { closeCompare, pinOnFocus } = useCompareActions();
  // The year under the pointer, and the year of the row with keyboard focus. Rows with the linked
  // year get the hover background in every column. Two values, so that a pointer leaving a row
  // gives the highlight back to the focused row instead of clearing it.
  const [hoveredYear, setHoveredYear] = useState<number | null>(null);
  const [focusedYear, setFocusedYear] = useState<number | null>(null);
  const linkedYear = hoveredYear ?? focusedYear;
  const allEmpty = !store.hasAnyProgress;
  useDialogLifecycle(rootRef, { initialFocus: closeRef, opener: ".collapse-compare-button" });
  useFocusTrap(rootRef);
  useCompareKeyboardNav(gridRef, setFocusedYear, pinOnFocus);
  // A keyboard pin's log event waits (see `logLater`). Send it before the view closes.
  useEffect(() => flushLog, []);
  // Scrollbar room in every column or in none: kept once any column scrolls, so the four tables
  // stay one width and their values line up across trials. It cannot flip back and forth: the room
  // narrows the columns but not their rows, so no column starts or stops scrolling because of it.
  const [gutter, setGutter] = useState(false);
  useLayoutEffect(() => {
    const grid = gridRef.current;
    if (!grid) return;
    // CSS cannot read the scrollbar's width, which is 0 for overlay scrollbars, so measure it on an
    // element that always scrolls. At 0 there is no room to keep.
    const probe = document.createElement("div");
    probe.style.cssText = "overflow-y: scroll; width: 100px; flex: none";
    grid.append(probe);
    const scrollbar = probe.offsetWidth - probe.clientWidth;
    probe.remove();
    grid.style.setProperty("--scrollbar", `${scrollbar}px`);
    if (scrollbar === 0) return;
    const scrollers = [...grid.querySelectorAll<HTMLElement>(".collapse-compare-rows")];
    const sync = () => setGutter(scrollers.some((s) => s.scrollHeight > s.clientHeight));
    sync();
    // The scrollers for a resize, their tables for rows coming and going.
    const observer = new ResizeObserver(sync);
    for (const s of scrollers) {
      observer.observe(s);
      if (s.firstElementChild) observer.observe(s.firstElementChild);
    }
    return () => observer.disconnect();
  }, []);

  return (
    <div
      aria-labelledby={titleId}
      className="collapse-compare"
      ref={rootRef}
      role="dialog"
      // A click on text in the view focuses the root, not `body`, so Escape still reaches it.
      tabIndex={-1}
      onKeyDown={(e) => {
        if (e.key !== "Escape") return;
        e.preventDefault();
        closeCompare("escape");
      }}
    >
      <div className="collapse-compare-head">
        <CompareIcon className="collapse-compare-head-icon" aria-hidden="true" />
        <div className="collapse-compare-titles">
          <h2 className="collapse-compare-title" id={titleId}>
            Compare Trials
          </h2>
          <div className="collapse-compare-legend">
            {LEGEND.map(([key, meaning], i) => (
              <span key={key}>
                {i > 0 && " | "}
                <b className="collapse-compare-key">{key}</b> = {meaning}
              </span>
            ))}
          </div>
        </div>
        <button
          aria-label="Close the trial comparison"
          className="collapse-compare-close"
          ref={closeRef}
          type="button"
          onClick={() => closeCompare("close")}
        >
          <CloseIcon className="collapse-compare-close-icon" aria-hidden="true" />
        </button>
      </div>
      <div
        className={`collapse-compare-grid${allEmpty ? " all-empty" : ""}${gutter ? " cmp-gutter" : ""}`}
        ref={gridRef}
      >
        {COLLAPSE_TRIAL_LETTERS.map((letter) => (
          <CompareColumn
            key={letter}
            letter={letter}
            linkedYear={linkedYear}
            onHover={setHoveredYear}
          />
        ))}
        {allEmpty && (
          // One prompt across the four columns, on the heading rule, instead of four notices.
          <div className="collapse-compare-prompt">
            <div className="collapse-prompt-pill">
              Take samples in <b>each trial</b>, then compare them here
            </div>
          </div>
        )}
      </div>
    </div>
  );
});
