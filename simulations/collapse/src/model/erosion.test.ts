import { describe, expect, it } from "vitest";
import { TRIAL_CONDITIONS } from "../trial-conditions";
import {
  formatRate,
  formatWhole,
  isCollapsed,
  RATE_JITTER,
  ROCK_MODEL,
  roofAt,
  sampleAt,
} from "./erosion";
import { TIMELINE_VALUES } from "./timeline";

const limestoneWet = { rock: "Limestone", moisture: "Wet" } as const;
const limestoneDry = { rock: "Limestone", moisture: "Dry" } as const;
const graniteWet = { rock: "Granite", moisture: "Wet" } as const;
const graniteDry = { rock: "Granite", moisture: "Dry" } as const;

/**
 * Weathered rock in mm, typed in from the "Data outputs per outcome" table of content design's
 * "Collapse Outcomes Table" sheet. Not computed with the model's formula, so a mistake in both
 * can't pass. Two changes from the sheet: granite is × 1,000 (the sheet's granite is in metres),
 * and wet limestone at year 0 is 0 (the sim reports 0 once collapsed; the sheet shows 1,000). The
 * sheet's 5-year row is left out: it is not a timeline stop.
 *
 * Columns: years, limestone wet, limestone dry, granite wet, granite dry.
 */
const SHEET: readonly (readonly [number, number, number, number, number])[] = [
  [200000, 12000, 12000, 12000, 12000],
  [150000, 9250, 10750, 12100, 12002.5],
  [100000, 6500, 9500, 12200, 12005],
  [50000, 3750, 8250, 12300, 12007.5],
  [20000, 2100, 7500, 12360, 12009],
  [10000, 1550, 7250, 12380, 12009.5],
  [5000, 1275, 7125, 12390, 12009.75],
  [2000, 1110, 7050, 12396, 12009.9],
  [1000, 1055, 7025, 12398, 12009.95],
  [500, 1027.5, 7012.5, 12399, 12009.975],
  [200, 1011, 7005, 12399.6, 12009.99],
  [100, 1005.5, 7002.5, 12399.8, 12009.995],
  [50, 1002.75, 7001.25, 12399.9, 12009.9975],
  [20, 1001.1, 7000.5, 12399.96, 12009.999],
  [10, 1000.55, 7000.25, 12399.98, 12009.9995],
  [0, 0, 7000, 12400, 12010],
];

const TRIALS = [limestoneWet, limestoneDry, graniteWet, graniteDry] as const;

describe("erosion model", () => {
  it("has the sheet's four base rates", () => {
    expect(ROCK_MODEL.Limestone.Wet.baseRate).toBe(55);
    expect(ROCK_MODEL.Limestone.Dry.baseRate).toBe(25);
    expect(ROCK_MODEL.Granite.Wet.baseRate).toBe(2);
    expect(ROCK_MODEL.Granite.Dry.baseRate).toBe(0.05);
  });

  it("covers every timeline stop in the sheet table", () => {
    expect(SHEET.map(([years]) => years)).toEqual([...TIMELINE_VALUES].sort((a, b) => b - a));
  });

  it("matches the sheet for all 64 trial × year values", () => {
    for (const [years, ...expected] of SHEET) {
      TRIALS.forEach((conditions, i) => {
        expect(
          roofAt(conditions, years),
          `${conditions.rock} ${conditions.moisture} at ${years}`,
        ).toBeCloseTo(expected[i], 6);
      });
    }
  });

  it("starts every trial with 12,000 mm at 200,000 years", () => {
    for (const conditions of Object.values(TRIAL_CONDITIONS)) {
      expect(roofAt(conditions, 200000)).toBe(12000);
    }
  });

  it("grows granite and shrinks limestone, strictly, toward year 0", () => {
    const oldestFirst = SHEET.map(([years]) => years);
    for (const conditions of TRIALS) {
      const values = oldestFirst.map((years) => roofAt(conditions, years));
      for (let i = 1; i < values.length; i++) {
        if (conditions.rock === "Granite") expect(values[i]).toBeGreaterThan(values[i - 1]);
        else expect(values[i]).toBeLessThan(values[i - 1]);
      }
    }
  });

  it("collapses only limestone-wet, only at year 0, reporting 0 rock", () => {
    expect(roofAt(limestoneWet, 0)).toBe(0);
    expect(roofAt(limestoneWet, 10)).toBeCloseTo(1000.55, 6);
    for (const [years] of SHEET) {
      for (const conditions of TRIALS) {
        const collapsed = conditions === limestoneWet && years === 0;
        expect(isCollapsed(roofAt(conditions, years))).toBe(collapsed);
      }
    }
  });

  it("jitters the rate by up to ±15% around the base rate", () => {
    expect(RATE_JITTER).toBe(0.15);
    expect(sampleAt(limestoneWet, 0, () => 0.5).rate).toBe(55);
    expect(sampleAt(limestoneWet, 0, () => 1).rate).toBeCloseTo(55 * 1.15, 10);
    expect(sampleAt(limestoneWet, 0, () => 0).rate).toBeCloseTo(55 * 0.85, 10);
  });

  it("never jitters the roof", () => {
    for (const r of [0, 0.5, 1]) {
      const sample = sampleAt(limestoneDry, 50000, () => r);
      expect(sample.years).toBe(50000);
      expect(sample.roof).toBe(roofAt(limestoneDry, 50000));
    }
  });

  it("formats cells as rounded whole numbers with thousands separators", () => {
    expect(formatWhole(12000)).toBe("12,000");
    expect(formatWhole(1000.55)).toBe("1,001");
    expect(formatWhole(29.6)).toBe("30");
  });

  it("formats rates with 2 decimals only when between 0 and 1", () => {
    expect(formatRate(0.05)).toBe("0.05");
    expect(formatRate(0.0575)).toBe("0.06");
    expect(formatRate(55.4)).toBe("55");
    expect(formatRate(2)).toBe("2");
    expect(formatRate(0)).toBe("0");
  });
});
