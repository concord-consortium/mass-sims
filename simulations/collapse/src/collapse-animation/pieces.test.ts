import { describe, expect, it } from "vitest";
import year0 from "./art/limestone-wet-0.svg?raw";
import year10 from "./art/limestone-wet-10.svg?raw";
import { falling, findAnchors, leavesOf, yearTenSources } from "./frames";
import { planPhases } from "./phases";
import { buildPieces } from "./pieces";

/** Builds the moving layer into a fresh copy of the year-0 frame, as the prototype mounts it. */
function build() {
  const fig = document.createElement("div");
  fig.innerHTML = year0;
  const svg = fig.querySelector("svg") as SVGSVGElement;
  const prevLeaves = leavesOf(
    new DOMParser().parseFromString(year10, "image/svg+xml").documentElement,
  );
  const live = leavesOf(svg);
  const anchors = findAnchors(svg, live);
  const src = yearTenSources(prevLeaves);
  if (!anchors || !src) throw new Error("the frames are not the expected art");
  const blocks = falling(live, prevLeaves);
  const plan = planPhases(blocks);
  const pieces = buildPieces(svg, live, anchors, src, plan);
  return { svg, blocks, plan, pieces };
}

/** Each build makes the 16,000-element drawing in jsdom, which takes several seconds on CI. */
const BUILD_TIMEOUT = 30_000;

describe("the falling blocks", { timeout: BUILD_TIMEOUT }, () => {
  it("finds the 32 roof blocks that year 10 draws and year 0 doesn't", () => {
    expect(build().blocks).toHaveLength(32);
  });
});

// The engine's tests check the built drawing against the prototype's (see engine.test.ts).
describe("buildPieces", { timeout: BUILD_TIMEOUT }, () => {
  it("builds 32 blocks, 9 slabs and 2 cars", () => {
    const { bodies } = build().pieces;
    expect(bodies).toHaveLength(43);
    expect(bodies.filter((b) => b.floorPiece)).toHaveLength(9);
    expect(bodies.filter((b) => b.car).map((b) => b.who)).toEqual(["left", "right"]);
  });

  it("builds the same pieces on every mount", () => {
    const a = build();
    const b = build();
    expect(a.svg.outerHTML).toBe(b.svg.outerHTML);
    expect(a.pieces.bodies.map((x) => x.t0)).toEqual(b.pieces.bodies.map((x) => x.t0));
  });
});
