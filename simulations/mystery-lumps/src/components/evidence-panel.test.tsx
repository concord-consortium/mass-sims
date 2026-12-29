import { render, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { applyTest, makeEmptyTrial, markExamined, markWeighed } from "../model/trial";
import { EvidencePanel } from "./evidence-panel";

describe("EvidencePanel", () => {
  it("says nothing has been observed yet on a fresh trial", () => {
    const { getByText } = render(<EvidencePanel trial={makeEmptyTrial()} />);
    expect(getByText(/nothing observed yet/i)).toBeInTheDocument();
  });

  /** A sample's cells: its notes before and after the test, then its mass before and after. */
  function cells(container: HTMLElement, lump: string) {
    const body = [...container.querySelectorAll("tbody")].find((b) =>
      b.textContent?.includes(`Sample ${lump}`),
    );
    if (!body) throw new Error(`no row for sample ${lump}`);
    return within(body)
      .getAllByRole("cell")
      .map((cell) => cell.textContent);
  }

  it("sets what was noticed before the test beside what was noticed after", () => {
    // Lump Z is the shell rock, which loses a little mass in vinegar.
    let trial = markExamined(makeEmptyTrial(), "Z");
    trial = markExamined(applyTest(trial, "Z", "vinegar"), "Z");
    const { container, getAllByRole } = render(<EvidencePanel trial={trial} />);
    expect(getAllByRole("columnheader").map((h) => h.textContent)).toEqual([
      "Pre Test",
      "Post Test",
    ]);
    expect(cells(container, "Z")).toEqual([
      "Pale and rough.",
      "Vinegar: A steady stream of small bubbles.Pale, rough and pitted.",
      "Mass: 97.2 g",
      "Mass: 96.8 g",
    ]);
  });

  it("leaves Pre Test blank when the student ran the test without looking first", () => {
    const trial = applyTest(makeEmptyTrial(), "Y", "water");
    const { container } = render(<EvidencePanel trial={trial} />);
    expect(cells(container, "Y")).toEqual(["—", "Water: No change.", "Mass: —", "Mass: 35.6 g"]);
  });

  it("adds a row for the liquid when it was weighed", () => {
    let trial = markWeighed(markExamined(makeEmptyTrial(), "X"), "X", "water");
    trial = markWeighed(applyTest(trial, "X", "water"), "X", "water");
    const { container } = render(<EvidencePanel trial={trial} />);
    expect(cells(container, "X").slice(2)).toEqual([
      "Mass: 67.3 g",
      "Mass: 0.0 g",
      "Mass of water: 250.0 g",
      "Mass of water: 317.3 g",
    ]);
  });

  it("leaves a dash when the liquid was only weighed after the test", () => {
    const trial = markWeighed(applyTest(makeEmptyTrial(), "Z", "vinegar"), "Z", "vinegar");
    const { container } = render(<EvidencePanel trial={trial} />);
    expect(cells(container, "Z").slice(4)).toEqual([
      "Mass of vinegar: —",
      "Mass of vinegar: 250.2 g",
    ]);
  });

  it("holds back the outcome and the mass until the test has finished running", () => {
    const trial = applyTest(makeEmptyTrial(), "X", "water");
    const { container } = render(<EvidencePanel trial={trial} runningLump="X" />);
    expect(cells(container, "X")).toEqual(["—", "Water: Running…", "Mass: —", "Mass: —"]);
  });
});
