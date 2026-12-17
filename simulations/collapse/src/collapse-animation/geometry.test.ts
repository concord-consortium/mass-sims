import { describe, expect, it } from "vitest";
import {
  CAVE_FLOOR_Y,
  LAND,
  LAND_X0,
  lerpAt,
  WSTEP,
  WXL,
  WXR,
  WY0,
  wallL,
  wallR,
} from "./geometry";

describe("geometry tables", () => {
  it("LAND covers x 60 to 215 and ends on the cave floor", () => {
    expect(LAND_X0).toBe(60);
    expect(LAND).toHaveLength(156);
    expect(LAND[0]).toBe(CAVE_FLOOR_Y);
    expect(LAND[LAND.length - 1]).toBe(CAVE_FLOOR_Y);
  });

  it("the walls cover y 77 to 228, one sample per unit", () => {
    expect(WY0).toBe(77);
    expect(WSTEP).toBe(1);
    expect(WXL).toHaveLength(152);
    expect(WXR).toHaveLength(152);
  });

  it("the left wall is always left of the right wall", () => {
    for (const [i, x] of WXL.entries()) expect(x).toBeLessThan(WXR[i]);
  });
});

describe("lerpAt", () => {
  const arr = [10, 20, 40];

  it("interpolates between samples", () => {
    expect(lerpAt(arr, 0.5)).toBe(15);
    expect(lerpAt(arr, 1.25)).toBe(25);
  });

  it("holds the end values outside the table", () => {
    expect(lerpAt(arr, -3)).toBe(10);
    expect(lerpAt(arr, 2)).toBe(40);
    expect(lerpAt(arr, 9)).toBe(40);
  });
});

describe("wallL and wallR", () => {
  it("read the tables by height", () => {
    expect(wallL(77)).toBe(WXL[0]);
    expect(wallR(78)).toBe(WXR[1]);
    expect(wallL(77.5)).toBeCloseTo((WXL[0] + WXL[1]) / 2, 10);
    expect(wallR(500)).toBe(WXR[WXR.length - 1]);
  });
});
