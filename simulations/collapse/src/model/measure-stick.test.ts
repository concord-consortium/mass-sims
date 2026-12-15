import { describe, expect, it } from "vitest";
import { TRIAL_CONDITIONS } from "../trial-conditions";
import stickFixture from "./__fixtures__/stick-fixture.json";
import { type Conditions, roofAt } from "./erosion";
import { STICK_INK_WIDTH, type Stick, stickFor, stickSegments } from "./measure-stick";
import { TIMELINE_VALUES } from "./timeline";

const ALL_CONDITIONS = Object.values(TRIAL_CONDITIONS);
const LIMESTONE_WET: Conditions = { rock: "Limestone", moisture: "Wet" };

function stickAt(conditions: Conditions, years: number): Stick | null {
  return stickFor(conditions, years, roofAt(conditions, years));
}

describe("stickFor", () => {
  // stick-fixture.json is the prototype's red ruler mark, read from each limestone drawing by the
  // import script before the mark was removed.
  const fixture = stickFixture as Record<
    string,
    {
      x: number;
      top: number;
      bottom: number;
      lines: {
        stroke: string;
        strokeWidth: number;
        x1: number;
        y1: number;
        x2: number;
        y2: number;
      }[];
    }
  >;

  it("has a red mark for every limestone sample except wet year 0", () => {
    expect(Object.keys(fixture)).toHaveLength(31);
    expect(fixture["Limestone|Wet|0"]).toBeUndefined();
  });

  it.each(Object.entries(fixture))("matches the prototype's red mark for %s", (key, mark) => {
    const [rock, moisture, years] = key.split("|");
    const stick = stickAt({ rock, moisture } as Conditions, Number(years));
    expect(stick).not.toBeNull();
    const s = stick as Stick;
    expect(s.x).toBeCloseTo(mark.x, 3);
    expect(s.top).toBeCloseTo(mark.top, 3);
    expect(s.bottom).toBeCloseTo(mark.bottom, 3);

    const red = mark.lines.filter((l) => l.stroke === "#FF0000");
    const segments = stickSegments(s);
    expect(red).toHaveLength(segments.length);
    red.forEach((line, i) => {
      expect(line.strokeWidth).toBe(STICK_INK_WIDTH);
      [line.x1, line.y1, line.x2, line.y2].forEach((v, k) => {
        expect(segments[i][k]).toBeCloseTo(v, 3);
      });
    });
  });

  it("draws no ruler once the roof has collapsed (wet limestone, year 0)", () => {
    expect(stickAt(LIMESTONE_WET, 0)).toBeNull();
  });

  it("keeps the top fixed at the rockhead for every sample", () => {
    for (const c of ALL_CONDITIONS) {
      for (const years of TIMELINE_VALUES) {
        const s = stickAt(c, years);
        if (s) expect(s.top).toBe(88.21);
      }
    }
  });

  it("moves granite's bottom down toward year 0, and limestone's up", () => {
    for (const c of ALL_CONDITIONS) {
      const bottoms = TIMELINE_VALUES.map((y) => stickAt(c, y)?.bottom).filter(
        (b): b is number => b !== undefined,
      );
      const first = bottoms[0];
      const last = bottoms[bottoms.length - 1];
      for (let i = 1; i < bottoms.length; i++) {
        if (c.rock === "Granite") expect(bottoms[i]).toBeGreaterThanOrEqual(bottoms[i - 1]);
        else expect(bottoms[i]).toBeLessThanOrEqual(bottoms[i - 1]);
      }
      if (c.rock === "Granite") expect(last).toBeGreaterThan(first);
      else expect(last).toBeLessThan(first);
    }
  });

  it("uses the formula for granite: 12,400 mm is 116 × 0.62 design px long", () => {
    // 66 + 71.92 → 137.9 (1 decimal) → 137.9 × 1.185 + 10 = 173.4115
    expect(stickAt({ rock: "Granite", moisture: "Wet" }, 0)?.bottom).toBeCloseTo(173.412, 3);
  });
});
