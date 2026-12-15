import { describe, expect, it } from "vitest";
import mounted from "./__fixtures__/mounted.svg?raw";
import year0 from "./art/limestone-wet-0.svg?raw";
import year10 from "./art/limestone-wet-10.svg?raw";
import { falling, findAnchors, leavesOf, yearTenSources } from "./frames";
import { planPhases } from "./phases";
import { buildPieces, n2, type Pieces } from "./pieces";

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

/**
 * Does what the engine's `reset` and first draw do to the drawing, with every piece at rest. The
 * prototype's fixture was taken after them. `reset` moves each stone and soil lump to the end of
 * its layer, in build order, so the crumbs end up before the stones.
 */
function drawAtRest({ bodies, grains }: Pieces) {
  for (const b of bodies) b.homeLay?.appendChild(b.el);
  for (const gr of grains) if (gr.soil && gr.el) gr.homeLay?.appendChild(gr.el);
  for (const b of bodies) {
    const tr = "translate(0,0)";
    b.el.setAttribute(
      "transform",
      b.pivot ? `${tr} rotate(0,${n2(b.pivot[0])},${n2(b.pivot[1])})` : tr,
    );
  }
  for (const gr of grains) {
    if (!gr.el || !(gr.soil || gr.mort)) continue;
    gr.el.setAttribute("opacity", "1");
    let tr = `translate(0,0) rotate(0,${n2(gr.cx)},${n2(gr.cy)})`;
    if (gr.sfx && gr.t0 <= 0) tr += gr.sfx;
    gr.el.setAttribute("transform", tr);
  }
}

/** Where two strings first differ, with some text around it. */
function firstDifference(a: string, b: string) {
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  return i === a.length && i === b.length
    ? null
    : { at: i, got: a.slice(i - 80, i + 80), want: b.slice(i - 80, i + 80) };
}

describe("the falling blocks", () => {
  it("finds the 32 roof blocks that year 10 draws and year 0 doesn't", () => {
    expect(build().blocks).toHaveLength(32);
  });
});

describe("buildPieces", () => {
  it("builds the same drawing as the prototype's mount", () => {
    const { svg, pieces } = build();
    drawAtRest(pieces);
    expect(firstDifference(svg.outerHTML, mounted)).toBeNull();
  });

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
