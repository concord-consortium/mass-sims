import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { applyTest, makeEmptyTrial, markExamined } from "../model/trial";
import { EvidencePanel } from "./evidence-panel";

describe("EvidencePanel", () => {
  it("says nothing has been observed yet on a fresh trial", () => {
    const { getByText } = render(<EvidencePanel trial={makeEmptyTrial()} />);
    expect(getByText(/nothing observed yet/i)).toBeInTheDocument();
  });

  it("lists an examination and a test result in full", () => {
    let trial = markExamined(makeEmptyTrial(), "X");
    trial = applyTest(trial, "X", "water");
    const { getByText } = render(<EvidencePanel trial={trial} />);
    // Lump X is the sea salt.
    expect(getByText(/pale and rough/i)).toBeInTheDocument();
    expect(getByText(/shrinks away to nothing/i)).toBeInTheDocument();
  });

  it("names the test alongside the observation", () => {
    const trial = applyTest(makeEmptyTrial(), "W", "bath");
    const { getByText } = render(<EvidencePanel trial={trial} />);
    expect(getByText("Warm bath")).toBeInTheDocument();
  });

  it("records the mass before and after the test", () => {
    // Lump X is the sea salt, which dissolves to nothing; lump Y is palm oil, which melts but
    // keeps all its mass.
    let trial = applyTest(makeEmptyTrial(), "X", "water");
    trial = applyTest(trial, "Y", "bath");
    const { getByText } = render(<EvidencePanel trial={trial} />);
    expect(getByText(/67\.3 g before the test, 0\.0 g after/)).toBeInTheDocument();
    expect(getByText(/35\.6 g before the test, 35\.6 g after/)).toBeInTheDocument();
  });

  it("holds back the outcome and the mass after until the test has finished running", () => {
    const trial = applyTest(makeEmptyTrial(), "X", "water");
    const { getByText, queryByText } = render(<EvidencePanel trial={trial} runningLump="X" />);
    expect(getByText(/67\.3 g before the test\.$/)).toBeInTheDocument();
    expect(queryByText(/g after/)).not.toBeInTheDocument();
    expect(getByText(/running…/i)).toBeInTheDocument();
    expect(queryByText(/shrinks away/i)).not.toBeInTheDocument();
  });
});
