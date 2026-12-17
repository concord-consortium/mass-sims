/**
 * Reading the two wet limestone frames: year 10 (the roof still up) and year 0 (the roof down).
 * The pieces that fall are the shapes that year 10 draws and year 0 doesn't.
 */
import { CAVE_FLOOR_Y, CLAST, LAND, LAND_EDIT, LAND_X0 } from "./geometry";

/** A shape in a frame, with the fill it has there (its own, or the nearest `<g>`'s). */
export interface Leaf {
  el: Element;
  fill: string | null;
}

/** A roof block that falls, with the speckles (clasts) drawn inside it. */
export interface Block {
  rec: Leaf;
  pts: [number, number][];
  kids: Leaf[];
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}

// The colors that pick out shapes in the art.
/** The fill of the dark hole (the void). */
export const VOID = "#2E2A26";
/** The fill of the heap's outline path in the year-0 frame. */
const HEAP_FILL = "#5A5146";
/** The fills and stroke of the soil and the museum floor. */
const SOIL_FILL = "#9C7B52";
const FLOOR_FILL = "#BFBCB6";
const FLOOR_EDGE = "#84817C";

/** Every shape under `root` that is not a `<g>`, in document order. `<defs>` is skipped. */
export function leavesOf(root: Element): Leaf[] {
  const out: Leaf[] = [];
  const walk = (el: Element, fill: string | null) => {
    for (let c = el.firstElementChild; c; c = c.nextElementSibling) {
      const t = c.nodeName;
      if (t === "defs") continue;
      const f = c.getAttribute("fill") ?? fill;
      if (t === "g") walk(c, f);
      else out.push({ el: c, fill: f });
    }
  };
  walk(root, null);
  return out;
}

/** A key that is the same for two shapes with the same tag, fill and attributes. */
function keyOf(rec: Leaf): string {
  const n: string[] = [];
  for (const a of Array.from(rec.el.attributes)) n.push(`${a.name}=${a.value}`);
  n.sort();
  return `${rec.el.nodeName}|${rec.fill}|${n.join(";")}`;
}

/** The points of a `<polygon>`. */
export function polyPts(el: Element): [number, number][] {
  const raw = (el.getAttribute("points") || "").match(/-?\d*\.?\d+/g) || [];
  const p: [number, number][] = [];
  for (let i = 0; i + 1 < raw.length; i += 2) p.push([+raw[i], +raw[i + 1]]);
  return p;
}

/** Whether a point is inside a polygon (even-odd rule). */
export function ptIn(P: readonly (readonly number[])[], px: number, py: number): boolean {
  let ins = false;
  const n = P.length;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const yi = P[i][1];
    const yj = P[j][1];
    if (yi > py !== yj > py && px < ((P[j][0] - P[i][0]) * (py - yi)) / (yj - yi) + P[i][0]) {
      ins = !ins;
    }
  }
  return ins;
}

/**
 * The blocks that fall: the polygons year 10 draws and year 0 (`live`) doesn't, each with the
 * clasts inside it. On the shipped art that is 32 blocks.
 */
export function falling(live: Leaf[], prevLeaves: Leaf[]): Block[] {
  const have: Record<string, number> = Object.create(null);
  for (const rec of live) {
    const k = keyOf(rec);
    have[k] = (have[k] || 0) + 1;
  }
  const only: Leaf[] = [];
  for (const rec of prevLeaves) {
    const k = keyOf(rec);
    if (have[k] > 0) have[k]--;
    else only.push(rec);
  }
  // The ruler is a <line> and the hole is the one dark polygon. Neither falls.
  const blocks: Leaf[] = [];
  const clasts: Leaf[] = [];
  for (const r of only) {
    if (r.el.nodeName !== "polygon" || r.fill === VOID) continue;
    (r.fill !== null && CLAST[r.fill] ? clasts : blocks).push(r);
  }
  const out: Block[] = blocks.map((b) => {
    const P = polyPts(b.el);
    const xs = P.map((p) => p[0]);
    const ys = P.map((p) => p[1]);
    return {
      rec: b,
      pts: P,
      kids: [],
      x0: Math.min(...xs),
      x1: Math.max(...xs),
      y0: Math.min(...ys),
      y1: Math.max(...ys),
    };
  });
  for (const clast of clasts) {
    const C = polyPts(clast.el);
    let cx = 0;
    let cy = 0;
    for (const [x, y] of C) {
      cx += x;
      cy += y;
    }
    cx /= C.length || 1;
    cy /= C.length || 1;
    let host: Block | null = null;
    for (const o of out) {
      if (cx >= o.x0 && cx <= o.x1 && cy >= o.y0 && cy <= o.y1 && ptIn(o.pts, cx, cy)) {
        host = o;
        break;
      }
    }
    if (!host) {
      // Doesn't happen on the shipped art: use the block with the nearest center.
      let best = Infinity;
      for (const o of out) {
        const dx = (o.x0 + o.x1) / 2 - cx;
        const dy = (o.y0 + o.y1) / 2 - cy;
        const d = dx * dx + dy * dy;
        if (d < best) {
          best = d;
          host = o;
        }
      }
    }
    host?.kids.push(clast);
  }
  return out;
}

/**
 * The landing line for this frame, as a new array: read from the heap's outline in year 0, then
 * moved by hand with `LAND_EDIT`. If the outline is missing, the `LAND` table is used instead.
 */
export function readLand(live: Leaf[]): number[] {
  let heapSil: Element | null = null;
  for (const rec of live) {
    if (rec.el.nodeName === "path" && rec.fill === HEAP_FILL) heapSil = rec.el;
  }
  let land = LAND.slice();
  if (heapSil) {
    const hpN = heapSil.getAttribute("d")?.match(/-?\d+(?:\.\d+)?/g) || [];
    const hp: [number, number][] = [];
    for (let i = 0; i + 1 < hpN.length; i += 2) hp.push([+hpN[i], +hpN[i + 1]]);
    if (hp.length >= 3) {
      land = LAND.map((_, ix) => {
        const xq = LAND_X0 + ix;
        let best: number | null = null;
        for (let sg = 0; sg < hp.length; sg++) {
          const qa = hp[sg];
          const qb = hp[(sg + 1) % hp.length];
          // The segment has to cross xq. A vertical side counts once.
          if ((qa[0] - xq) * (qb[0] - xq) > 0) continue;
          const qt = qb[0] === qa[0] ? 0 : (xq - qa[0]) / (qb[0] - qa[0]);
          const qy = qa[1] + (qb[1] - qa[1]) * qt;
          if (best === null || qy < best) best = qy;
        }
        // Past the ends of the heap, it is the cave floor.
        return best === null ? CAVE_FLOOR_Y : best;
      });
    }
  }
  // Each edit is [x, dy, reach], blended in with a raised cosine. dy is positive downward.
  for (let i = 0; i < land.length; i++) {
    const ex = LAND_X0 + i;
    let ey = land[i];
    for (const [x, dy, reach] of LAND_EDIT) {
      const et = Math.abs(ex - x) / reach;
      if (et < 1) ey += dy * 0.5 * (1 + Math.cos(Math.PI * et));
    }
    land[i] = Math.min(CAVE_FLOOR_Y, ey); // never below the cave floor
  }
  return land;
}

/** The shapes in the year-0 frame that the moving layer is placed around. */
export interface Anchors {
  /** The hole through the soil (the frame's only dark path). */
  hole: Element;
  /** The two stubs of museum floor that stay, and their two edge lines. */
  fFill: Element[];
  fEdge: Element[];
  /** The two cars' `<g>` elements, in document order. */
  cars: Element[];
}

/**
 * Finds the anchors in the year-0 frame, or returns null if the frame is not the art this engine
 * was built for.
 */
export function findAnchors(svg: Element, live: Leaf[]): Anchors | null {
  let hole: Element | null = null;
  const fFill: Element[] = [];
  const fEdge: Element[] = [];
  for (const rec of live) {
    const e = rec.el;
    if (e.nodeName !== "path") continue;
    if (rec.fill === VOID) hole = e;
    else if (rec.fill === FLOOR_FILL) fFill.push(e);
    else if (e.getAttribute("stroke") === FLOOR_EDGE) fEdge.push(e);
  }
  // Each car is drawn in its own unscaled <g>, and they are the only two such groups.
  const cars = Array.from(
    svg.querySelectorAll('g[transform^="translate("][transform$=") scale(1)"]'),
  );
  if (!hole || fFill.length !== 2 || fEdge.length !== 2 || cars.length !== 2) return null;
  return { hole, fFill, fEdge, cars };
}

/** The year-10 shapes the falling soil and floor are cut from. */
export interface YearTenSources {
  /** The soil, the museum floor's fill and the floor's edge line. */
  soil: Element;
  floorFill: Element;
  floorEdge: Element;
  /** The void polygon in year 10, as its `points`. */
  void10: string;
}

/** Finds the year-10 sources, or returns null if year 10 is not the art this was built for. */
export function yearTenSources(prevLeaves: Leaf[]): YearTenSources | null {
  let soil: Element | null = null;
  let floorFill: Element | null = null;
  let floorEdge: Element | null = null;
  let void10: string | null = null;
  for (const r of prevLeaves) {
    if (!void10 && r.el.nodeName === "polygon" && r.fill === VOID) {
      void10 = r.el.getAttribute("points");
    }
    if (r.el.nodeName !== "path") continue;
    if (r.fill === SOIL_FILL) soil = r.el;
    else if (r.fill === FLOOR_FILL) floorFill = r.el;
    else if (r.el.getAttribute("stroke") === FLOOR_EDGE) floorEdge = r.el;
  }
  if (!soil || !floorFill || !floorEdge || !void10) return null;
  return { soil, floorFill, floorEdge, void10 };
}
