import { render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { applyTest, makeEmptyTrial } from "../model/trial";
import { paint, stubFrames } from "../test-utils/frames";
import { returnMs, TestLab, WEIGH_MS } from "./test-lab";
import { runMs } from "./test-timer";

beforeEach(stubFrames);
afterEach(() => vi.unstubAllGlobals());

const base = {
  trial: makeEmptyTrial(),
  test: "vinegar" as const,
  stage: "resting" as const,
  timerEpoch: 0,
  message: null,
  onTestChange: () => undefined,
  onExamine: () => undefined,
  onWeigh: () => undefined,
  onRun: () => undefined,
  onResetTest: () => undefined,
};

describe("TestLab", () => {
  it("asks for a lump when the bench is empty", () => {
    const { getByText } = render(<TestLab {...base} selectedLump={null} />);
    expect(getByText(/pick a sample from the tray/i)).toBeInTheDocument();
  });

  it("names the apparatus for the chosen test", () => {
    const { getByText, rerender } = render(<TestLab {...base} selectedLump="W" />);
    expect(getByText(/tube of vinegar/i)).toBeInTheDocument();
    rerender(<TestLab {...base} selectedLump="W" test="bath" />);
    expect(getByText(/dry dish in a warm bath/i)).toBeInTheDocument();
  });

  it("reads the bath's temperature on its hot plate, up from room temperature and back down to it", () => {
    const { container, getByText } = render(
      <TestLab {...base} selectedLump="Y" test="bath" stage="testing" />,
    );
    const reached: (string | null)[] = [];
    paint(0);
    for (let step = 0; step < 5; step++) {
      paint(runMs("bath") * (step / 5 + 0.1));
      reached.push(container.querySelector(".plate-reading")?.textContent ?? null);
    }
    expect(reached).toEqual(["20 °C", "35 °C", "55 °C", "65 °C", "20 °C"]);
    expect(getByText("Room temperature")).toBeInTheDocument();
  });

  it("weighs a lump from the bath only once it has dropped out of its dish", () => {
    const trial = applyTest(makeEmptyTrial(), "Y", "bath");
    const { getByRole } = render(
      <TestLab {...base} trial={trial} selectedLump="Y" test="bath" stage="returning" />,
    );
    const scale = getByRole("status", { name: "Scale" });
    paint(0);
    paint(1700);
    expect(scale).toHaveTextContent("0.0 g");
    paint(returnMs("bath"));
    expect(scale).toHaveTextContent("35.6 g");
  });

  it("keeps a spent lump on the bench", () => {
    const trial = applyTest(makeEmptyTrial(), "Y", "bath");
    const { getByText } = render(<TestLab {...base} trial={trial} selectedLump="Y" />);
    expect(getByText("Sample Y")).toBeInTheDocument();
  });

  it("shows the span a test will take before anything is run", () => {
    // The meter is always on the bench, so a student can see what they are committing a lump to.
    const { getByRole } = render(<TestLab {...base} selectedLump="W" />);
    const bar = getByRole("progressbar");
    // Two minutes in the vinegar, whatever the seven real seconds the bar takes to fill.
    expect(bar).toHaveAttribute("aria-valuemax", "120");
    expect(bar).toHaveAttribute("aria-valuenow", "0");
  });

  it("keeps the meter up with an empty bench", () => {
    const { getByRole } = render(<TestLab {...base} selectedLump={null} />);
    expect(getByRole("progressbar")).toBeInTheDocument();
  });

  // These two fill the bar for real before checking it goes back to empty. Asserting it is at
  // zero without painting first would pass even if nothing reset it, since jsdom never paints.
  it("restarts the bar when the chosen test changes", () => {
    const { getByRole, rerender } = render(
      <TestLab {...base} selectedLump="W" test="bath" stage="testing" />,
    );
    paint(0);
    paint(runMs("bath"));
    expect(getByRole("progressbar")).toHaveAttribute("aria-valuenow", "600");

    rerender(<TestLab {...base} selectedLump="W" test="water" stage="testing" />);
    const bar = getByRole("progressbar");
    expect(bar).toHaveAttribute("aria-valuemax", "120");
    expect(bar).toHaveAttribute("aria-valuenow", "0");
  });

  it("empties the bar when the lump's test is reset", () => {
    const trial = applyTest(makeEmptyTrial(), "W", "vinegar");
    const { getByRole, rerender } = render(
      <TestLab {...base} trial={trial} selectedLump="W" stage="testing" />,
    );
    paint(0);
    paint(runMs("vinegar"));
    expect(getByRole("progressbar")).toHaveAttribute("aria-valuenow", "120");

    // What Reset Test does: the lump gets its material back and the epoch moves on.
    rerender(<TestLab {...base} selectedLump="W" timerEpoch={base.timerEpoch + 1} />);
    expect(getByRole("progressbar")).toHaveAttribute("aria-valuenow", "0");
  });

  it("counts the bath out over two minutes at each step", () => {
    const { getByRole } = render(
      <TestLab {...base} selectedLump="W" test="bath" stage="testing" />,
    );
    expect(getByRole("progressbar")).toHaveAttribute("aria-valuemax", "600");
  });

  it("takes the lump from the scale to the apparatus and back", () => {
    const { container, rerender } = render(<TestLab {...base} selectedLump="W" />);
    const lump = () => container.querySelector(".bench-lump");
    expect(lump()).toHaveClass("arriving");

    const trial = applyTest(makeEmptyTrial(), "W", "vinegar");
    for (const stage of ["testing", "returning", "resting"] as const) {
      rerender(<TestLab {...base} trial={trial} selectedLump="W" stage={stage} />);
      expect(lump()).toHaveClass(stage);
    }

    // Reset Test hands the lump back whole.
    rerender(<TestLab {...base} selectedLump="W" timerEpoch={1} />);
    expect(lump()).toHaveClass("arriving");
  });

  it("shows the latest observation", () => {
    const { getByText } = render(<TestLab {...base} selectedLump="W" message="Pale and waxy." />);
    expect(getByText("Pale and waxy.")).toBeInTheDocument();
  });

  it("keeps Observe on the counter, and out of reach while a test runs", () => {
    const { getByRole, queryByRole, rerender } = render(<TestLab {...base} selectedLump={null} />);
    expect(queryByRole("button", { name: /observe/i })).toBeNull();
    rerender(<TestLab {...base} selectedLump="W" />);
    const examine = getByRole("button", { name: /observe/i });
    // It stays on the counter rather than travelling to the apparatus with the lump.
    expect(examine.closest(".bench-lump")).toBeNull();
    expect(examine).toBeEnabled();
    rerender(<TestLab {...base} selectedLump="W" stage="testing" />);
    // Examining mid-run would describe the result before the test had finished.
    expect(getByRole("button", { name: /observe/i })).toBeDisabled();
  });

  it("swaps Run for Reset Test once the lump's test has run", () => {
    const { getByRole, queryByRole, rerender } = render(<TestLab {...base} selectedLump={null} />);
    expect(getByRole("button", { name: /run test/i })).toBeDisabled();
    rerender(<TestLab {...base} selectedLump="W" />);
    expect(getByRole("button", { name: /run test/i })).toBeEnabled();
    expect(queryByRole("button", { name: /reset test/i })).toBeNull();

    const trial = applyTest(makeEmptyTrial(), "W", "vinegar");
    rerender(<TestLab {...base} trial={trial} selectedLump="W" stage="testing" />);
    expect(queryByRole("button", { name: /run test/i })).toBeNull();
    expect(getByRole("button", { name: /reset test/i })).toBeDisabled();
    rerender(<TestLab {...base} trial={trial} selectedLump="W" />);
    expect(getByRole("button", { name: /reset test/i })).toBeEnabled();
  });

  it("has no control for resetting the whole trial", () => {
    // That belongs to the trial card; the bench reaches only the lump on it.
    const trial = applyTest(makeEmptyTrial(), "W", "vinegar");
    const { queryByRole } = render(<TestLab {...base} trial={trial} selectedLump="W" />);
    expect(queryByRole("button", { name: /reset trial/i })).toBeNull();
  });

  it("weighs the lump before and after its test, and nothing while the test runs", () => {
    const { getByRole, queryByText, rerender } = render(<TestLab {...base} selectedLump={null} />);
    const scale = () => getByRole("status", { name: "Scale" });
    expect(scale()).toHaveTextContent("0.0 g");

    // Z is the shell rock, which loses 0.4 g to the gas it gives off in vinegar.
    rerender(<TestLab {...base} selectedLump="Z" />);
    paint(0);
    expect(scale()).toHaveTextContent("0.0 g");
    paint(5000);
    expect(scale()).toHaveTextContent("97.2 g");

    const spent = {
      ...base,
      trial: applyTest(makeEmptyTrial(), "Z", "vinegar"),
      selectedLump: "Z" as const,
      timerEpoch: 1,
    };
    rerender(<TestLab {...spent} stage="testing" />);
    paint(6000);
    paint(12000);
    expect(scale()).toHaveTextContent("0.0 g");

    rerender(<TestLab {...spent} stage="returning" />);
    paint(13000);
    expect(scale()).toHaveTextContent("0.0 g");
    paint(13000 + returnMs("vinegar"));
    expect(scale()).toHaveTextContent("96.8 g");

    rerender(<TestLab {...spent} />);
    expect(scale()).toHaveTextContent("96.8 g");
    // Comparing with the mass before is the student's job, so the bench doesn't repeat it.
    expect(queryByText(/97\.2/)).toBeNull();
  });

  it("does not weigh the lump again when only the chosen test changes", () => {
    const { getByRole, rerender } = render(<TestLab {...base} selectedLump="W" />);
    paint(0);
    paint(5000);
    rerender(<TestLab {...base} selectedLump="W" test="water" />);
    expect(getByRole("status", { name: "Scale" })).toHaveTextContent("34.2 g");
  });

  it("swaps the lump for the liquid on the scale, then puts the lump back", () => {
    const { getByRole, rerender } = render(<TestLab {...base} selectedLump="Z" />);
    const scale = () => getByRole("status", { name: "Scale" });
    paint(0);
    paint(5000);
    rerender(<TestLab {...base} selectedLump="Z" stage="weighing" />);
    paint(5000);
    paint(6500);
    expect(scale()).toHaveTextContent("0.0 g");
    paint(7500);
    expect(scale()).toHaveTextContent("250.0 g");
    // The test itself has not started.
    expect(getByRole("progressbar")).toHaveAttribute("aria-valuenow", "0");
    paint(5000 + WEIGH_MS);
    expect(scale()).toHaveTextContent("97.2 g");
    // The lump is already there, so it does not land a second time.
    rerender(<TestLab {...base} selectedLump="Z" />);
    expect(scale()).toHaveTextContent("97.2 g");
  });

  it("offers Weigh test for the liquids but not the bath, nor while busy", () => {
    const { getByRole, rerender } = render(<TestLab {...base} selectedLump="W" />);
    const weigh = () => getByRole("button", { name: /weigh test/i });
    expect(weigh()).toBeEnabled();
    rerender(<TestLab {...base} selectedLump="W" test="bath" />);
    expect(weigh()).toBeDisabled();
    rerender(<TestLab {...base} selectedLump="W" stage="weighing" />);
    expect(weigh()).toBeDisabled();
    expect(getByRole("button", { name: /run test/i })).toBeDisabled();
  });

  it("leaves the scale empty once the lump has dissolved away", () => {
    const trial = applyTest(makeEmptyTrial(), "X", "water");
    const { container, getByRole, queryByText } = render(
      <TestLab {...base} trial={trial} selectedLump="X" />,
    );
    expect(getByRole("status", { name: "Scale" })).toHaveTextContent("0.0 g");
    expect(container.querySelector(".bench-lump")).toBeNull();
    expect(queryByText("Sample X")).toBeNull();
  });
});
