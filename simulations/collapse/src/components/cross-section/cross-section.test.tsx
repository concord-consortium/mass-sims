import { act, fireEvent, render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { caveAltText } from "../../model/cave-art";
import { TIMELINE_VALUES } from "../../model/timeline";
import { createRootStore, RootStoreProvider } from "../../stores/root-store";
import { CrossSection } from "./cross-section";

function setup() {
  const store = createRootStore();
  const view = render(
    <RootStoreProvider store={store}>
      <CrossSection />
    </RootStoreProvider>,
  );
  const region = view.getByRole("region", { name: "Cross Section" });
  return { store, view, region };
}

/** Takes a sample at `years` in `letter` (which also selects it). */
function sample(store: ReturnType<typeof createRootStore>, letter: string, years: number) {
  act(() => {
    store.ui.selectTrial(letter);
    store.activeTrial.setTimelineIndex(TIMELINE_VALUES.indexOf(years));
    store.takeSample();
  });
}

const caption = (region: HTMLElement) => region.querySelector(".collapse-pic-caption");
const preload = (region: HTMLElement) =>
  region.querySelector(".collapse-pic-preload") as HTMLImageElement | null;

describe("CrossSection", () => {
  it("asks for a row when no sample is selected", () => {
    const { region } = setup();
    expect(region).toHaveTextContent("Select a row in the table to see its cross section.");
    expect(region.querySelector("[role=img]")).toBeNull();
  });

  it("shows the sample's drawing, ruler and reading as one described image", () => {
    const { store, region, view } = setup();
    sample(store, "A", 200000);
    const figure = view.getByRole("img", {
      name: caveAltText({ rock: "Limestone", moisture: "Dry" }, 200000, 12000),
    });
    expect(figure.querySelector("img")?.getAttribute("src")).toMatch(
      /\/limestone-dry-200000\.svg$/,
    );
    expect(figure.querySelector("img")).toHaveAttribute("width", "285");
    // Three lines, each drawn twice: the halo, then the ink.
    expect(figure.querySelectorAll("svg line")).toHaveLength(6);
    expect(figure.querySelector(".collapse-pic-measure")).toHaveTextContent("12,000 mm");
    expect(caption(region)).toHaveTextContent("200,000 yr before collapse");
    expect(region).toHaveClass("has-pic");
  });

  it("draws no ruler once the roof has collapsed", () => {
    const { store, view } = setup();
    sample(store, "B", 0);
    const figure = view.getByRole("img");
    expect(figure).toHaveAccessibleName(/roof of the cave has given way/);
    expect(figure.querySelector("img")?.getAttribute("src")).toMatch(/\/limestone-wet-0\.svg$/);
    expect(figure.querySelector("svg")).toBeNull();
    expect(figure.querySelector(".collapse-pic-measure")).toBeNull();
  });

  it("keeps the old picture until the new drawing has loaded", () => {
    const { store, region } = setup();
    sample(store, "A", 200000);
    sample(store, "A", 20);
    expect(caption(region)).toHaveTextContent("200,000 yr before collapse");
    const next = preload(region);
    expect(next?.getAttribute("src")).toMatch(/\/limestone-dry-20\.svg$/);
    act(() => {
      if (next) fireEvent.load(next);
    });
    expect(caption(region)).toHaveTextContent("20 yr before collapse");
    expect(preload(region)).toBeNull();
  });

  it("switches at once when the drawing is the same", () => {
    const { store, region } = setup();
    sample(store, "A", 20);
    const first = store.selectedSample?.id;
    sample(store, "A", 20);
    expect(store.selectedSample?.id).not.toBe(first);
    expect(preload(region)).toBeNull();
    expect(caption(region)).toHaveTextContent("20 yr before collapse");
  });

  it("goes back to the prompt when the selection is cleared", () => {
    const { store, region } = setup();
    sample(store, "A", 200000);
    act(() => store.ui.selectSample("A", null));
    expect(region).toHaveTextContent("Select a row in the table to see its cross section.");
    expect(region).not.toHaveClass("has-pic");
  });
});
