import { describe, expect, it } from "vitest";
import { caveAltText } from "./cave-art";
import { roofAt } from "./erosion";

describe("caveAltText", () => {
  it("describes limestone with grass before the museum is built", () => {
    const c = { rock: "Limestone", moisture: "Dry" } as const;
    expect(caveAltText(c, 20000, roofAt(c, 20000))).toBe(
      "Cross-section, 20,000 years before collapse. Under the grass and soil, the rock is " +
        "limestone all the way down. An arched cave has formed in it, under 7,500 millimeters " +
        "of rock. Blocks of limestone have fallen from the cave's ceiling and piled up on its floor.",
    );
  });

  it("names the museum and the cars from 20 years on", () => {
    const c = { rock: "Limestone", moisture: "Dry" } as const;
    expect(caveAltText(c, 20, 7000)).toBe(
      "Cross-section, 20 years before collapse. A museum has been built on the ground above, " +
        "with two cars parked inside it. Under the soil, the rock is limestone all the way down. " +
        "An arched cave has formed in it, under 7,000 millimeters of rock. Blocks of limestone " +
        "have fallen from the cave's ceiling and piled up on its floor.",
    );
  });

  it("says no cave has formed in granite, and gives the weathered layer's thickness", () => {
    const c = { rock: "Granite", moisture: "Wet" } as const;
    expect(caveAltText(c, 20000, roofAt(c, 20000))).toBe(
      "Cross-section, 20,000 years before collapse. Under the grass and red clay soil, the rock " +
        "is granite all the way down. No cave has formed in it. The top 12,360 millimeters are " +
        "weathered into rounded blocks, and below that the granite is solid.",
    );
    expect(caveAltText(c, 10, 12400)).toBe(
      "Cross-section, 10 years before collapse. A museum has been built on the ground above, " +
        "with two cars parked inside it. Under the red clay soil, the rock is granite all the " +
        "way down. No cave has formed in it. The top 12,400 millimeters are weathered into " +
        "rounded blocks, and below that the granite is solid.",
    );
  });

  it("says the roof has given way once it has collapsed", () => {
    const c = { rock: "Limestone", moisture: "Wet" } as const;
    expect(caveAltText(c, 0, roofAt(c, 0))).toBe(
      "Cross-section, 0 years before collapse. The limestone roof of the cave has given way, " +
        "opening a sinkhole. The ground above has sunk into the cave, taking the museum floor " +
        "and both parked cars down with it.",
    );
  });

  it("describes wet limestone year 0 before the fall with year 10's roof", () => {
    const c = { rock: "Limestone", moisture: "Wet" } as const;
    expect(caveAltText(c, 0, roofAt(c, 10))).toContain("under 1,001 millimeters of rock");
  });
});
