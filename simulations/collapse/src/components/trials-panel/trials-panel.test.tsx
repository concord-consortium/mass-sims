import { Announcer } from "@concord-consortium/mass-sims-shared";
import { act, fireEvent, render } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";

// Mock only `useLogEvent`, keeping the real shared exports. `vi.hoisted` so the spy exists when
// `vi.mock` runs.
const { logEvent } = vi.hoisted(() => ({ logEvent: vi.fn() }));
vi.mock("@concord-consortium/mass-sims-shared", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@concord-consortium/mass-sims-shared")>()),
  useLogEvent: () => logEvent,
}));

import { logLater } from "../../hooks/deferred-log";
import {
  createRootStore,
  type RootStoreInstance,
  RootStoreProvider,
} from "../../stores/root-store";
import { TrialsPanel } from "./trials-panel";

function renderPanel(store: RootStoreInstance) {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <RootStoreProvider store={store}>
      <Announcer>{children}</Announcer>
    </RootStoreProvider>
  );
  const utils = render(<TrialsPanel />, { wrapper });
  const region = utils.container.querySelector('[aria-live="polite"]') as HTMLElement;
  return { region, ...utils };
}

describe("TrialsPanel — listbox structure", () => {
  it("renders a vertical listbox labeled Trials (single-select, no aria-multiselectable)", () => {
    const { getByRole } = renderPanel(createRootStore());
    const listbox = getByRole("listbox", { name: "Trials" });
    expect(listbox).toHaveAttribute("aria-orientation", "vertical");
    expect(listbox).not.toHaveAttribute("aria-multiselectable");
  });

  it("renders one role=option per trial (A–D), with aria-selected tracking selection", () => {
    const { getAllByRole } = renderPanel(createRootStore());
    const options = getAllByRole("option");
    expect(options).toHaveLength(4);
    expect(options[0]).toHaveAttribute("aria-selected", "true");
    expect(options[1]).toHaveAttribute("aria-selected", "false");
  });

  it("the listbox owns ONLY option cards — the reset is outside it, and there is no + New card", () => {
    const { getByRole, queryByRole } = renderPanel(createRootStore());
    const listbox = getByRole("listbox", { name: "Trials" });
    expect(listbox.contains(getByRole("button", { name: "Reset trial A" }))).toBe(false);
    expect(queryByRole("button", { name: "Add new trial" })).toBeNull();
    // Every child is a `role="none"` wrapper, so each option reads as a direct child of the listbox.
    for (const child of Array.from(listbox.children)) {
      expect(child).toHaveAttribute("role", "none");
    }
  });

  it("applies roving tabindex: only the selected option is tabbable, then its reset", () => {
    const store = createRootStore();
    store.takeSample(); // the reset is enabled once A has a sample
    const { getAllByRole, getByRole } = renderPanel(store);
    const options = getAllByRole("option");
    expect(options[0]).toHaveAttribute("tabindex", "0");
    expect(options[1]).toHaveAttribute("tabindex", "-1");
    expect(options[2]).toHaveAttribute("tabindex", "-1");
    expect(options[3]).toHaveAttribute("tabindex", "-1");
    // The reset is the panel's second tab stop.
    expect(getByRole("button", { name: "Reset trial A" })).toHaveAttribute("tabindex", "0");
  });
});

describe("TrialsPanel — narration", () => {
  it("announces 'Trial A reset.' when the panel reset is pressed", () => {
    const store = createRootStore();
    act(() => {
      store.takeSample();
    });
    const { getByRole, region } = renderPanel(store);
    fireEvent.click(getByRole("button", { name: "Reset trial A" }));
    expect(region).toHaveTextContent("Trial A reset.");
  });
});

describe("TrialsPanel — enriched aria-label and card body", () => {
  it("labels each card with its letter and conditions", () => {
    const { getAllByRole } = renderPanel(createRootStore());
    expect(getAllByRole("option").map((o) => o.getAttribute("aria-label"))).toEqual([
      "Trial A. Limestone, Dry, under 10 rainy days a year. Not yet sampled",
      "Trial B. Limestone, Wet, more than 50 rainy days a year. Not yet sampled",
      "Trial C. Granite, Dry, under 10 rainy days a year. Not yet sampled",
      "Trial D. Granite, Wet, more than 50 rainy days a year. Not yet sampled",
    ]);
  });

  it("counts the samples in the label, and enables the reset with the first sample", () => {
    const store = createRootStore();
    const { getByRole } = renderPanel(store);
    const reset = getByRole("button", { name: "Reset trial A" });
    expect(reset).toHaveAttribute("aria-disabled", "true");
    act(() => {
      store.takeSample();
    });
    expect(getByRole("option", { name: /^Trial A/ })).toHaveAttribute(
      "aria-label",
      "Trial A. Limestone, Dry, under 10 rainy days a year. Sampled 1 time",
    );
    expect(reset).not.toHaveAttribute("aria-disabled");
    act(() => {
      store.takeSample();
      store.takeSample();
    });
    expect(getByRole("option", { name: /^Trial A/ })).toHaveAttribute(
      "aria-label",
      "Trial A. Limestone, Dry, under 10 rainy days a year. Sampled 3 times",
    );
    expect(getByRole("option", { name: /^Trial B/ })).toHaveAttribute(
      "aria-label",
      "Trial B. Limestone, Wet, more than 50 rainy days a year. Not yet sampled",
    );
  });

  it("shows the rock type, moisture, and moisture note on the card (hidden from screen readers)", () => {
    const { getAllByRole } = renderPanel(createRootStore());
    const body = getAllByRole("option")[3].querySelector(".trial-card-body");
    expect(body).toHaveAttribute("aria-hidden", "true");
    expect(body).toHaveTextContent("Granite");
    expect(body).toHaveTextContent("Wet");
    expect(body).toHaveTextContent(">50 rainy days/yr");
  });
});

describe("TrialsPanel — trial-list logging", () => {
  it("logs trial_selected with the previous letter on card click", () => {
    const { getAllByRole } = renderPanel(createRootStore());
    logEvent.mockReset();
    fireEvent.click(getAllByRole("option")[1]);
    expect(logEvent).toHaveBeenCalledWith("trial_selected", { trial: "B", previous: "A" });
  });

  it("sends a waiting keyboard selection's event before trial_selected", () => {
    const { getAllByRole } = renderPanel(createRootStore());
    logEvent.mockReset();
    logLater("sample_selected", () => logEvent("sample_selected", { trial: "A" }));
    fireEvent.click(getAllByRole("option")[1]);
    expect(logEvent.mock.calls.map(([name]) => name)).toEqual([
      "sample_selected",
      "trial_selected",
    ]);
  });

  it("emits nothing when the already-selected card is clicked (no-op skip)", () => {
    const { getAllByRole } = renderPanel(createRootStore());
    logEvent.mockReset();
    fireEvent.click(getAllByRole("option")[0]); // A is selected by default
    expect(logEvent).not.toHaveBeenCalled();
  });

  it("logs trial_reset for the selected trial via the panel reset button", () => {
    const store = createRootStore();
    store.takeSample(); // give A progress so reset is enabled
    const { getByRole } = renderPanel(store);
    logEvent.mockReset();
    fireEvent.click(getByRole("button", { name: "Reset trial A" }));
    expect(logEvent).toHaveBeenCalledWith("trial_reset", { trial: "A" });
  });

  it("enables the reset for a moved flag with no samples, and the reset moves the flag back", () => {
    const store = createRootStore();
    const { getByRole } = renderPanel(store);
    logEvent.mockReset();
    const reset = getByRole("button", { name: "Reset trial A" });
    expect(reset).toHaveAttribute("aria-disabled", "true");
    act(() => store.activeTrial.setTimelineIndex(3));
    expect(reset).not.toHaveAttribute("aria-disabled");
    fireEvent.click(reset);
    expect(store.activeTrial.timelineIndex).toBe(0);
    expect(logEvent).toHaveBeenCalledWith("trial_reset", { trial: "A" });
    expect(reset).toHaveAttribute("aria-disabled", "true");
  });
});

describe("TrialsPanel — scroll selected into view", () => {
  it("scrolls the newly selected trial card into view on click", () => {
    // jsdom has no `scrollIntoView`, so stub it before spying and restore the original afterward.
    const originalScrollIntoView = HTMLElement.prototype.scrollIntoView;
    HTMLElement.prototype.scrollIntoView = () => {};
    const scrollSpy = vi
      .spyOn(HTMLElement.prototype, "scrollIntoView")
      .mockImplementation(() => {});
    const { getAllByRole } = renderPanel(createRootStore());
    scrollSpy.mockClear();
    fireEvent.click(getAllByRole("option")[1]);
    expect(scrollSpy).toHaveBeenCalledWith({ block: "nearest", behavior: "smooth" });
    scrollSpy.mockRestore();
    HTMLElement.prototype.scrollIntoView = originalScrollIntoView;
  });
});

describe("TrialsPanel — keyboard-nav wiring", () => {
  // The ring's behavior is tested in the shared use-trials-keyboard-nav.test.tsx. These tests check
  // only that this panel wires the hook up: the handlers reach the listbox, selection goes through
  // the logging funnel, and `canAddTrial: false` reaches the hook (the End / wrap test would catch
  // a reserved `+ New` slot). The tab order is checked in the roving-tabindex test above.
  it("ArrowDown on a card selects the next one and logs it (handler wired to the listbox)", () => {
    const store = createRootStore();
    const { getAllByRole } = renderPanel(store);
    logEvent.mockReset();
    fireEvent.keyDown(getAllByRole("option")[0], { key: "ArrowDown" });
    expect(store.ui.selectedTrialLetter).toBe("B");
    expect(logEvent).toHaveBeenCalledWith("trial_selected", { trial: "B", previous: "A" });
  });

  it("End selects D and ArrowDown from D wraps to A (no + New member in the ring)", () => {
    const store = createRootStore();
    const { getAllByRole } = renderPanel(store);
    fireEvent.keyDown(getAllByRole("option")[0], { key: "End" });
    expect(store.ui.selectedTrialLetter).toBe("D");
    fireEvent.keyDown(getAllByRole("option")[3], { key: "ArrowDown" });
    expect(store.ui.selectedTrialLetter).toBe("A");
  });

  it("ignores Enter in the listbox handler (native button activation selects — no double)", () => {
    // The listbox handler ignores Enter; the option button's native click does the selecting.
    const store = createRootStore();
    const { getAllByRole } = renderPanel(store);
    fireEvent.keyDown(getAllByRole("option")[1], { key: "Enter" });
    expect(store.ui.selectedTrialLetter).toBe("A"); // unchanged by the handler
    fireEvent.click(getAllByRole("option")[1]); // native activation selects exactly once
    expect(store.ui.selectedTrialLetter).toBe("B");
  });
});
