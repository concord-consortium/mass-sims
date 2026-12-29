import { describe, expect, it } from "vitest";
import {
  applyTest,
  canWeigh,
  clearTrial,
  makeEmptyTrial,
  markExamined,
  markWeighed,
  resetLumpTest,
  untestedLumps,
} from "./trial";

describe("trial", () => {
  it("starts with four lumps, none touched", () => {
    const trial = makeEmptyTrial();
    expect(untestedLumps(trial)).toEqual(["W", "X", "Y", "Z"]);
    expect(trial.lumps.W).toEqual({
      examined: { before: false, after: false },
      weighed: { before: [], after: false },
      result: null,
    });
  });

  it("offers a weighing for the liquids only, and after a test only for the one it used", () => {
    const fresh = makeEmptyTrial();
    expect(canWeigh(fresh.lumps.X, "water")).toBe(true);
    expect(canWeigh(fresh.lumps.X, "vinegar")).toBe(true);
    expect(canWeigh(fresh.lumps.X, "bath")).toBe(false);
    const tested = applyTest(fresh, "X", "water");
    expect(canWeigh(tested.lumps.X, "water")).toBe(true);
    expect(canWeigh(tested.lumps.X, "vinegar")).toBe(false);
  });

  it("keeps a weighing from before the test when the test is reset, and drops the one after", () => {
    let trial = markWeighed(makeEmptyTrial(), "X", "water");
    trial = markWeighed(applyTest(trial, "X", "water"), "X", "water");
    expect(trial.lumps.X.weighed).toEqual({ before: ["water"], after: true });
    expect(resetLumpTest(trial, "X").lumps.X.weighed).toEqual({ before: ["water"], after: false });
  });

  it("spends a lump's one shot, and offers it no more", () => {
    const trial = applyTest(makeEmptyTrial(), "Z", "bath");
    expect(trial.lumps.Z.result).toEqual({ test: "bath" });
    expect(untestedLumps(trial)).toEqual(["W", "X", "Y"]);
  });

  it("refuses a second destructive test on the same lump", () => {
    const once = applyTest(makeEmptyTrial(), "Z", "bath");
    const twice = applyTest(once, "Z", "vinegar");
    expect(twice.lumps.Z.result).toEqual({ test: "bath" });
    expect(twice).toBe(once); // unchanged, same reference
  });

  it("lets a lump be examined even after its test is spent", () => {
    let trial = applyTest(makeEmptyTrial(), "Y", "bath");
    trial = markExamined(trial, "Y");
    expect(trial.lumps.Y.examined).toEqual({ before: false, after: true });
    expect(trial.lumps.Y.result).toEqual({ test: "bath" });
  });

  it("keeps a before and an after observation apart", () => {
    // The pair is the argument: waxy and pale beforehand, a greasy pool after the bath.
    let trial = markExamined(makeEmptyTrial(), "Y");
    trial = applyTest(trial, "Y", "bath");
    trial = markExamined(trial, "Y");
    expect(trial.lumps.Y.examined).toEqual({ before: true, after: true });
  });

  it("drops the post-test observations when the test is reset, and keeps the earlier ones", () => {
    let trial = markExamined(makeEmptyTrial(), "Y");
    trial = applyTest(trial, "Y", "bath");
    trial = markExamined(trial, "Y");

    const back = resetLumpTest(trial, "Y");
    // What was seen before the test still happened; what was seen after describes a lump that
    // no longer exists.
    expect(back.lumps.Y.examined).toEqual({ before: true, after: false });
    expect(back.lumps.Y.result).toBeNull();
  });

  it("clears a trial in place, keeping its id", () => {
    const trial = markExamined(applyTest(makeEmptyTrial(), "W", "water"), "X");
    const cleared = clearTrial(trial);
    expect(cleared.id).toBe(trial.id);
    expect(untestedLumps(cleared)).toHaveLength(4);
    expect(cleared.lumps.X.examined).toEqual({ before: false, after: false });
  });

  it("does not mutate the trial it was given", () => {
    const before = makeEmptyTrial();
    applyTest(before, "W", "water");
    expect(before.lumps.W.result).toBeNull();
  });
});
