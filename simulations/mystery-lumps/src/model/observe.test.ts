import { describe, expect, it } from "vitest";
import { bathMeltStep, examine, liquidMassAfter, massAfter, observe } from "./observe";

describe("observe", () => {
  it("sorts the lumps by handling into a rough pair and a waxy pair", () => {
    expect(observe("sea-salt", "handle").caption).toBe("Pale and rough.");
    expect(observe("paraffin", "handle").caption).toBe("Pale and waxy.");
    // The pairs read word for word the same — that is the whole point.
    expect(observe("shell-rock", "handle")).toEqual(observe("sea-salt", "handle"));
    expect(observe("palm-oil", "handle")).toEqual(observe("paraffin", "handle"));
  });

  it("fizzes only the shell rock in vinegar", () => {
    expect(observe("shell-rock", "vinegar").visual).toBe("fizzing");
    for (const s of ["palm-oil", "paraffin"] as const) {
      expect(observe(s, "vinegar").visual).toBe("none");
    }
    // Salt dissolves in vinegar too — it is mostly water — but without bubbles.
    expect(observe("sea-salt", "vinegar").visual).toBe("dissolving");
  });

  it("says no more than that when a test does nothing", () => {
    expect(observe("paraffin", "water").caption).toBe("No change.");
    expect(observe("paraffin", "vinegar").caption).toBe("No change.");
    expect(observe("shell-rock", "bath").caption).toBe("No change.");
  });

  it("dissolves the salt in water and leaves everything else alone", () => {
    expect(observe("sea-salt", "water").visual).toBe("dissolving");
    for (const s of ["shell-rock", "palm-oil", "paraffin"] as const) {
      expect(observe(s, "water").visual).toBe("none");
    }
  });

  it("steps the bath from room temperature up to 65 °C and back, splitting the waxes between the steps", () => {
    expect(observe("palm-oil", "bath")).toEqual({
      caption: "At 35\u00a0°C, softens, then runs into a pool. Back at 20\u00a0°C, hardens.",
      visual: "melting",
    });
    expect(observe("paraffin", "bath")).toEqual({
      caption:
        "No change at 35\u00a0°C. " +
        "At 55\u00a0°C, turns glossy and soft, then melts into a clear pool. Back at 20\u00a0°C, hardens.",
      visual: "melting",
    });
    expect(bathMeltStep("palm-oil")).toBe(1);
    expect(bathMeltStep("paraffin")).toBe(2);
    expect(bathMeltStep("sea-salt")).toBeNull();
  });

  it("leaves the salt and shell rock alone in the bath, since the dish keeps them dry", () => {
    for (const s of ["sea-salt", "shell-rock"] as const) {
      expect(observe(s, "bath").visual).toBe("none");
    }
  });

  it("describes what the lump is like now, not what it was before its test", () => {
    const fresh = observe("palm-oil", "handle").caption;
    const melted = observe("palm-oil", "handle", { test: "bath" }).caption;
    expect(melted).not.toBe(fresh);
    expect(melted).toMatch(/flat disc/i);

    // Salt that has dissolved cannot be picked up at all.
    expect(observe("sea-salt", "handle", { test: "water" }).caption).toBe(
      "No lump is left to pick up. The water looks clear.",
    );
    expect(observe("sea-salt", "handle", { test: "vinegar" }).caption).toBe(
      "No lump is left to pick up. The vinegar looks clear.",
    );
  });

  it("leaves a lump that its test did not change feeling the same", () => {
    const fresh = observe("shell-rock", "handle").caption;
    expect(observe("shell-rock", "handle", { test: "bath" }).caption).toBe(fresh);
    expect(observe("shell-rock", "handle", { test: "water" }).caption).toBe(fresh);
  });

  it("never interprets a result", () => {
    const banned = /carbonate|calcium|wax is|salt is|shell is|it is .*(oil|wax|shell|rock|salt)/i;
    for (const s of ["shell-rock", "sea-salt", "palm-oil", "paraffin"] as const) {
      for (const t of ["handle", "water", "vinegar", "bath"] as const) {
        expect(observe(s, t).caption).not.toMatch(banned);
      }
    }
  });
});

describe("massAfter", () => {
  it("drops to nothing when the lump dissolves", () => {
    expect(massAfter("sea-salt", "water", 67.3)).toBe(0);
  });

  it("loses a little when the shell rock fizzes, but not in plain water", () => {
    expect(massAfter("shell-rock", "vinegar", 97.2)).toBe(96.8);
    expect(massAfter("shell-rock", "water", 97.2)).toBe(97.2);
  });

  it("keeps all its mass when it only melts or softens", () => {
    expect(massAfter("palm-oil", "bath", 35.6)).toBe(35.6);
    expect(massAfter("paraffin", "bath", 34.2)).toBe(34.2);
  });
});

describe("liquidMassAfter", () => {
  it("takes on everything the dissolved salt loses", () => {
    expect(liquidMassAfter("sea-salt", "water", 67.3)).toBeCloseTo(317.3);
    expect(liquidMassAfter("sea-salt", "vinegar", 67.3)).toBeCloseTo(317.3);
  });

  it("takes on only part of what the shell rock loses, since the rest leaves as gas", () => {
    expect(liquidMassAfter("shell-rock", "vinegar", 97.2)).toBeCloseTo(250.2);
  });

  it("stays as it was when the lump does nothing", () => {
    expect(liquidMassAfter("shell-rock", "water", 97.2)).toBe(250);
    expect(liquidMassAfter("paraffin", "vinegar", 34.2)).toBe(250);
  });
});

describe("examine", () => {
  it("describes and draws what looking and feeling reveal", () => {
    const fresh = examine("palm-oil");
    expect(fresh.caption).toBe("Pale and waxy.");
    expect(fresh.visual).toBe("waxy");
    expect(examine("palm-oil", { test: "bath" }).caption).toBe("A thin, flat disc. Pale and waxy.");
  });
});
