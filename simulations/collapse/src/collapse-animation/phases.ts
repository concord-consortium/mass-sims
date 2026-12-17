/**
 * When each piece lets go. The collapse runs in three phases:
 *
 * 1. One stone (`PH1_ROCK`) falls alone.
 * 2. After it lands, the left side goes: its stones course by course (lowest course first), the
 *    soil, the floor and the left car. Before the floor goes, it drops a little and jolts (the
 *    "groan").
 * 3. Then the right side goes the same way, with the right car last.
 *
 * Everything here is a release time (`t0`). The physics doesn't know about phases.
 */
import type { Block } from "./frames";
import { CROWN_X, CROWN_Y, SLAB_X0, SLAB_X1, TOP_Y } from "./geometry";
import {
  CAR_JOLT,
  CAR_JOLT_DAMP,
  CAR_JOLT_W,
  GROAN_DAMP,
  GROAN_DEG,
  GROAN_DROP,
  GROAN_DUR,
  GROAN_HOLD,
  GROAN_RING,
  GROAN_STEP,
  GROAN_W,
  JOLT_LAG,
} from "./tuning";

/** The stone that falls alone in phase 1, by its index (`rockNN`). */
export const PH1_ROCK = 11;
/** How far either side of that stone the mortar goes with it. */
export const PH1_PAD = 6.0;
/**
 * The x that splits phase 2 (left) from phase 3 (right): slab04's left edge. rock00 and slab04,
 * which straddle the crown, go with the right side.
 */
export const PH_SPLIT = 133.0;
/** Slabs 00 to 03 are phase 2; 04 to 08 are phase 3. */
export const PH_SLAB_L = 3;
/** When the phase 1 stone lands, and the wait after that before phase 2. */
export const PH1_LAND = 0.92;
export const PH2_AFTER = 1.5;
/** The wait between the end of phase 2's stones and phase 3. */
export const PH3_GAP = 1.0;
/** The time between courses, the scatter within one course, and the gap that starts a course. */
export const ROW_GAP = 0.26;
export const ROW_SPREAD = 0.22;
export const ROW_BAND = 4.0;
/** Where the museum floor is cut, as shares of `SLAB_X0` to `SLAB_X1`. */
export const SLAB_CUTS: readonly number[] = [0, 0.11, 0.24, 0.35, 0.47, 0.56, 0.68, 0.79, 0.91, 1];
/**
 * The latest a bottom-course stone with a stone above it waits after that stone lets go. The hit
 * from above normally knocks it loose first; this only stops it from hanging forever.
 */
export const KNOCK_LAG = 1.2;

/** The golden ratio's fraction, used to scatter pieces without drawing random numbers. */
export const GOLDEN = 0.6180339887;

export const PH1_T = 0.0;
export const PH2_T = PH1_LAND + PH2_AFTER;

export interface PhasePlan {
  /** The falling blocks, nearest the crown first. A block's index here is its `rockNN`. */
  ordered: Block[];
  /** Each block's phase (1, 2 or 3) and course (0 is the lowest). */
  rockPh: number[];
  rockRow: number[];
  /** The number of courses in each phase. */
  phRows: Record<1 | 2 | 3, number>;
  /** When the groan starts. */
  groanT: number;
  /** When phase 3 starts. */
  ph3T: number;
  /** The stone that slab04 shakes loose during the groan. */
  joltRock: number;
  /** For a stone that waits to be knocked loose, the stone above it; otherwise -1. */
  rockKnock: number[];
  /** Slab04's left edge, and its right edge (its pivot). */
  slab4LX: number;
  slab4PX: number;
  /** The number of stones in the groan course, and in phase 3's top course. */
  groN: number;
  top3N: number;
  /** Whether stone `n` is in the last course of phase 2, which goes over during the groan. */
  inGroan(n: number): boolean;
  /** Whether x is over slab04, which turns with the groan the other way. */
  inJolt4(x: number): boolean;
  /** How long a phase's courses take. */
  rowTail(ph: number): number;
  /** How long phase 3's last course takes. */
  tail3(): number;
  /** When stone `n` lets go. */
  rockT(n: number): number;
  /** When a piece at x that is not a stone lets go. */
  phaseAt(x: number): number;
  /** When the soil at x lets go, if no stone holds it up. */
  phaseSoilAt(x: number): number;
}

/** Works out the release times for the falling blocks. */
export function planPhases(blocks: Block[]): PhasePlan {
  const dist = (b: Block) => Math.hypot((b.x0 + b.x1) / 2 - CROWN_X, (b.y0 + b.y1) / 2 - CROWN_Y);
  const ordered = blocks.slice().sort((a, b) => dist(a) - dist(b));
  const rockPh: number[] = [];
  const rockRow: number[] = [];
  const phList: Record<1 | 2 | 3, number[]> = { 1: [], 2: [], 3: [] };
  const phRows: Record<1 | 2 | 3, number> = { 1: 1, 2: 1, 3: 1 };
  let ph1X0 = 1e9;
  let ph1X1 = -1e9;
  const rockCY = (n: number) => (ordered[n].y0 + ordered[n].y1) / 2;

  ordered.forEach((b, n) => {
    const cx = (b.x0 + b.x1) / 2;
    const ph = n === PH1_ROCK ? 1 : cx <= PH_SPLIT ? 2 : 3;
    if (n === PH1_ROCK) {
      ph1X0 = b.x0;
      ph1X1 = b.x1;
    }
    rockPh[n] = ph;
    phList[ph].push(n);
  });
  // The courses are read off the art: lowest first, and a gap wider than ROW_BAND starts a new one.
  for (const ph of [1, 2, 3] as const) {
    const L = phList[ph].slice().sort((a, b) => rockCY(b) - rockCY(a));
    let row = 0;
    let prev: number | null = null;
    for (const n of L) {
      const cy = rockCY(n);
      if (prev !== null && prev - cy > ROW_BAND) row++;
      rockRow[n] = row;
      prev = cy;
    }
    phRows[ph] = row + 1;
  }

  const inGroan = (n: number) => rockPh[n] === 2 && rockRow[n] === phRows[2] - 1;
  // Phase 2 carries the groan, so everything after it waits too.
  const rowTail = (ph: number) =>
    (phRows[ph as 1 | 2 | 3] - 1) * ROW_GAP + ROW_SPREAD + (ph === 2 ? GROAN_DUR + GROAN_HOLD : 0);
  const groanT = PH2_T + (phRows[2] - 1) * ROW_GAP;

  const sumX = (n: number) => ordered[n].x0 + ordered[n].x1;
  const slab4LX = SLAB_X0 + (SLAB_X1 - SLAB_X0) * SLAB_CUTS[PH_SLAB_L + 1];
  const slab4PX = SLAB_X0 + (SLAB_X1 - SLAB_X0) * SLAB_CUTS[PH_SLAB_L + 2];
  const inJolt4 = (x: number) => x > slab4LX && x <= slab4PX;

  // The top courses go one stone at a time, outward from the break: phase 2's right to left,
  // phase 3's left to right. The prototype means to leave out the stone slab04 shakes loose
  // (`joltRock`), but it reads that stone's number before it sets it, so the stone keeps a place
  // in the order. That is kept here, so the timing matches the prototype.
  const groRank: number[] = [];
  const topRank: number[] = [];
  let groN = 0;
  let top3N = 0;
  phList[2]
    .filter((n) => rockRow[n] === phRows[2] - 1)
    .sort((a, b) => sumX(b) - sumX(a))
    .forEach((n, i) => {
      groRank[n] = i;
      groN = i + 1;
    });
  phList[3]
    .filter((n) => rockRow[n] === phRows[3] - 1)
    .sort((a, b) => sumX(a) - sumX(b))
    .forEach((n, i) => {
      topRank[n] = i;
      top3N = i + 1;
    });
  const tail3 = () => (phRows[3] - 1) * ROW_GAP + Math.max(0, top3N - 1) * GROAN_STEP;

  // The stone slab04 shakes loose: the one in phase 3's top course nearest the split.
  let joltRock = -1;
  let bd = 1e9;
  for (const n of phList[3]) {
    if (rockRow[n] !== phRows[3] - 1) continue;
    const dd = Math.abs(sumX(n) / 2 - PH_SPLIT);
    if (dd < bd) {
      bd = dd;
      joltRock = n;
    }
  }

  // A bottom-course stone with another stone above it waits to be knocked loose by that stone.
  // "Above" means the nearest stone of a higher course that overlaps it in x.
  const rockKnock: number[] = [];
  for (const ph of [1, 2, 3] as const) {
    for (const n of phList[ph]) {
      rockKnock[n] = -1;
      if (rockRow[n] !== 0 || phRows[ph] < 2) continue;
      const b = ordered[n];
      let best = -1;
      let bestY = -1e9;
      for (const m of phList[ph]) {
        if (m === n || rockRow[m] <= rockRow[n]) continue;
        const a = ordered[m];
        if (a.x1 <= b.x0 || a.x0 >= b.x1) continue; // nothing of it overhead
        if (a.y1 > b.y0 + 2.0) continue; // not actually above
        if (a.y1 > bestY) {
          bestY = a.y1;
          best = m;
        }
      }
      rockKnock[n] = best;
    }
  }
  const ph3T = PH2_T + rowTail(2) + 0.62 + PH3_GAP;

  // The mortar and crumbs right around the phase 1 stone go with it. Everything else goes with
  // its side.
  const phaseAt = (x: number) => {
    if (x >= ph1X0 - PH1_PAD && x <= ph1X1 + PH1_PAD) return PH1_T;
    return x <= PH_SPLIT ? PH2_T : ph3T;
  };
  // Soil never goes in phase 1: it needs the rock under it gone, and only one stone has.
  const phaseSoilAt = (x: number) => (x <= PH_SPLIT ? PH2_T + rowTail(2) : ph3T + rowTail(3));

  const rockT = (n: number): number => {
    if (rockPh[n] === 1) return PH1_T;
    if (n === joltRock) return groanT + GROAN_DROP + JOLT_LAG;
    if (rockKnock[n] >= 0) return rockT(rockKnock[n]) + KNOCK_LAG;
    const base = [0, PH1_T, PH2_T, ph3T][rockPh[n]] + rockRow[n] * ROW_GAP;
    if (inGroan(n)) return base + GROAN_DUR + GROAN_HOLD + groRank[n] * GROAN_STEP;
    if (topRank[n] !== undefined) return base + topRank[n] * GROAN_STEP;
    // Scattered by the golden ratio, so a course doesn't read as a wipe.
    return base + ((n * GOLDEN) % 1) * ROW_SPREAD;
  };

  return {
    ordered,
    rockPh,
    rockRow,
    phRows,
    groanT,
    ph3T,
    joltRock,
    rockKnock,
    slab4LX,
    slab4PX,
    groN,
    top3N,
    inGroan,
    inJolt4,
    rowTail,
    tail3,
    rockT,
    phaseAt,
    phaseSoilAt,
  };
}

/** A piece that the groan can turn. */
export interface GroanPose {
  gro?: boolean;
  /**
   * The angle it turns to (default `GROAN_DEG`), its direction (-1 turns the other way), and its
   * pivot x (default `SLAB_X0`).
   */
  groDeg?: number;
  groSign?: number;
  groPX?: number;
  car?: boolean;
  cx: number;
  cy: number;
  x: number;
  y: number;
  a: number;
  wob?: number;
}

/**
 * Turns a piece that rides the floor about the floor's pivot, `t` seconds into the run. The floor
 * speeds up into the stop (the jolt), then shudders and settles. A car also rocks a little on top
 * of that, in `wob`, which only the drawing uses.
 */
export function groan(o: GroanPose, t: number, groanT: number): void {
  if (!o.gro) return;
  const d = t - groanT;
  if (d <= 0) {
    o.x = 0;
    o.y = 0;
    o.a = 0;
    return;
  }
  const full = o.groDeg === undefined ? GROAN_DEG : o.groDeg;
  let deg: number;
  if (d < GROAN_DROP) {
    const u = d / GROAN_DROP;
    deg = full * u * u;
  } else {
    const r = d - GROAN_DROP;
    deg = full * (1 + GROAN_RING * Math.exp(-GROAN_DAMP * r) * Math.sin(GROAN_W * r));
  }
  deg *= o.groSign === undefined ? 1 : o.groSign;
  const th = (deg * Math.PI) / 180;
  const cs = Math.cos(th);
  const sn = Math.sin(th);
  const px = o.groPX === undefined ? SLAB_X0 : o.groPX;
  const py = TOP_Y;
  const ox = o.cx - px;
  const oy = o.cy - py;
  // Positive is clockwise (y runs down), so the far end of the floor goes down.
  o.x = px + ox * cs - oy * sn - o.cx;
  o.y = py + ox * sn + oy * cs - o.cy;
  o.a = deg;
  if (o.car && d > GROAN_DROP) {
    const cr = d - GROAN_DROP;
    o.wob = CAR_JOLT * Math.exp(-CAR_JOLT_DAMP * cr) * Math.sin(CAR_JOLT_W * cr);
  }
}
