import { describe, expect, it } from "vitest";
import { caveAltText } from "./cave-art";
import { roofAt } from "./erosion";

describe("caveAltText", () => {
  it("names the soil, the rock and the reading for limestone", () => {
    const c = { rock: "Limestone", moisture: "Dry" } as const;
    expect(caveAltText(c, 20000, roofAt(c, 20000))).toBe(
      "Cross-section 20,000 years before collapse: soil over limestone, with 7,500 millimeters " +
        "of weathered rock.",
    );
  });

  it("names granite's three layers", () => {
    const c = { rock: "Granite", moisture: "Wet" } as const;
    expect(caveAltText(c, 20000, roofAt(c, 20000))).toBe(
      "Cross-section 20,000 years before collapse: red clay soil over 12,360 millimeters of " +
        "weathered rock with rounded corestones, over solid granite.",
    );
  });

  it("says the roof has given way once it has collapsed", () => {
    const c = { rock: "Limestone", moisture: "Wet" } as const;
    expect(caveAltText(c, 0, roofAt(c, 0))).toBe(
      "Cross-section 0 years before collapse: the limestone roof has given way and the ground " +
        "above has sunk into the cave.",
    );
  });
});
