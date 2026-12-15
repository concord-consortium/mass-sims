/**
 * Building the moving layer: year 10's roof blocks, soil, museum floor and mortar are laid back
 * over the year-0 drawing as separate pieces, so the start looks exactly like year 10. Each piece
 * then falls on its own.
 *
 * The pieces are built in the same order as the prototype, and draw from the same random number
 * streams in the same order. Changing the order changes every piece after it.
 */
import { type Anchors, type Block, type Leaf, ptIn, VOID, type YearTenSources } from "./frames";
import {
  INK_R,
  INK_W,
  LAP,
  LEFT_CAR,
  MID,
  MORTAR,
  RIGHT_CAR,
  RIGHT_CAR_WHEEL_X,
  SLAB_BOT,
  SLAB_LAP_OUT,
  SLAB_X0,
  SLAB_X1,
  SLAB08_BODY_R,
  SOIL_X0,
  SOIL_X1,
  TOP_Y,
} from "./geometry";
import { GOLDEN, PH_SLAB_L, PH_SPLIT, PH2_T, type PhasePlan, ROW_GAP, SLAB_CUTS } from "./phases";
import { makeRng } from "./rng";
import {
  BACK_PUFF_DX,
  DIRT_Q,
  DUST_ROCK,
  DUST_SLAB,
  FLOOR3_HOLD,
  GRAIN_OUT,
  GRAIN_PER,
  GRAIN_R,
  GRIP_CAR,
  GRIP_ROCK,
  GRIP_SLAB,
  GROAN_DUR,
  GROAN_HOLD,
  GROAN_STEP,
  HOLD_ROCK,
  HOLD_STILLER,
  LEFT_CAR_VX,
  MG_JIT,
  MG_LEAD,
  MG_R,
  MG_S,
  MG_SHRINK,
  REPOSE,
  ROCK_BACK,
  ROCK_FRONT,
  SEED,
  SETTLE_BED,
  SETTLE_LOW,
  SETTLE_SLOW,
  SLAB_LAG,
  SLAB_STEP,
  SLAB2_ADJ,
  SLAB3_OFF,
  SLAB4_DEG,
  SLIP_CAR,
  SLIP_ROCK,
  SLIP_SLAB,
  SOIL_FRONT,
  SOIL_LAG,
  SOIL_ROOF_Y,
  STONE_LAG,
} from "./tuning";

const SVGNS = "http://www.w3.org/2000/svg";

/** The lip: a strip of mortar this tall under the soil, from x `LIP_X0` to `LIP_X1`. */
const LIP_H = 2.6;
const LIP_X0 = 80.0;
const LIP_X1 = 191.5;
/** The soil lumps' grid step and radius. A lump fits inside the soil band. */
const SB_S = 2.4;
const SB_R = 2.3;
/** The heights the museum floor's cut lines pass through. */
const SLAB_YS: readonly number[] = [76.4, 77.8, 79.1, 80.4, 81.7, 83.9];
/** How many dust circles there are. At the busiest moment, 549 are in use. */
const PUFF_COUNT = 860;
/** The area the mortar covers. */
const AX0 = 66;
const AX1 = 214;
const AY0 = 84;
const AY1 = 140;
/** The derived seeds for the mortar grains and the lip, so they don't use the shared stream. */
const MORTAR_SEED = SEED ^ 0x5bf03635;
const LIP_SEED = SEED ^ 0x2f1e8d43;

export type Pt = [number, number];

/** What a rigid piece is built with: a roof block, a floor slab or a car. */
export interface BodyBuild {
  el: Element;
  dust: string;
  /** Center, half width and half height at rest. */
  cx: number;
  cy: number;
  hw: number;
  hh: number;
  mass: number;
  /**
   * How much it fights being moved along the ground, how easily it slides, and the steepest
   * slope it stays on.
   */
  grip: number;
  slip: number;
  hold: number;
  /** The radius it knocks other pieces with. */
  rad: number;
  /** The start values that `bodyStart` puts back on each play. */
  kvx: number;
  kvy: number;
  kva: number;
  pivot0: Pt | null;
  tip0: number;
  t00: number;
  // Roof blocks.
  roll?: boolean;
  rollR?: number;
  knockable?: boolean;
  ink?: number;
  fr?: boolean;
  low?: boolean;
  lift?: number;
  calm?: boolean;
  bk?: boolean;
  homeLay?: Element;
  frontLay?: Element;
  // The groan (see `groan` in phases.ts).
  gro?: boolean;
  groSign?: number;
  groPX?: number;
  groDeg?: number;
  // Floor slabs.
  floorPiece?: boolean;
  // Cars.
  align?: boolean;
  car?: boolean;
  canRoof?: boolean;
  fallImp?: boolean;
  spinUp?: number;
  spinMax?: number;
  dustAtTip?: boolean;
  jolt?: boolean;
  who?: "left" | "right";
  creep?: number;
  kickMul?: number;
  noseBig?: number;
  noseMore?: number;
  backBig?: number;
  backMore?: number;
  noseAtTip?: boolean;
  backPuffDx?: number;
  backAt?: number;
  ease?: boolean;
  tipGo?: number;
  spin?: number;
}

/** A rigid piece's state while it moves. `bodyStart` gives the values each play starts with. */
export interface BodyRun {
  /** Offset from where it is drawn, and its angle in degrees. */
  x: number;
  y: number;
  a: number;
  /** Speed and turn rate. */
  vx: number;
  vy: number;
  va: number;
  /** When it lets go. A knock can move this earlier. */
  t0: number;
  /** A small extra angle that only the drawing uses. */
  wob: number;
  /** For the right car: the point it tips about, its direction, and when it went over. */
  pivot: Pt | null;
  tipDir: number;
  held: number | null;
  /** Whether it is down, the angle and line it rests on, and the point a car falls over about. */
  rest: boolean;
  aRest: number;
  supY: number | null;
  plantX: number | null;
  plantY: number;
  topDrop: number;
  laid: boolean;
  /** Wall dust: already puffed, already grazed, and when it last touched a wall. */
  wallPuffed: boolean;
  wallGrazed: boolean;
  wallT: number | null;
  /** The cars' landings. */
  hopped: boolean;
  fallV: number;
  firstHit: boolean;
  carSink: number;
  bedded: boolean;
  bedSink: number;
  bedPuffed: boolean;
  dropVn: number;
  dropPX: number | null;
  dropPY: number | null;
  fallSink: number;
  fallRate: number;
  landPuffed: boolean;
  /** How far it still has to bed down. */
  sink: number;
  /** Whether it has its outline, and whether it has moved in front of the soil or to the back. */
  inked: boolean;
  fronted: boolean;
  bked: boolean;
}

export type Body = BodyBuild & BodyRun;

/** The state a body starts each play with. */
export function bodyStart(b: BodyBuild): BodyRun {
  return {
    x: 0,
    y: 0,
    a: 0,
    vx: b.kvx,
    vy: b.kvy,
    va: b.kva,
    t0: b.t00,
    wob: 0,
    pivot: b.pivot0,
    tipDir: b.tip0,
    held: null,
    rest: false,
    aRest: 0,
    supY: null,
    plantX: null,
    plantY: 0,
    topDrop: 0,
    laid: false,
    wallPuffed: false,
    wallGrazed: false,
    wallT: null,
    hopped: false,
    fallV: 0,
    firstHit: false,
    carSink: 0,
    bedded: false,
    bedSink: 0,
    bedPuffed: false,
    dropVn: 0,
    dropPX: null,
    dropPY: null,
    fallSink: 0,
    fallRate: 0,
    landPuffed: false,
    sink: 0,
    inked: false,
    fronted: false,
    bked: false,
  };
}

/** What a body is built from. `body()` fills in the rest. */
type BodyInit = Omit<
  BodyBuild,
  "rad" | "kvx" | "kvy" | "kva" | "pivot0" | "tip0" | "t00" | "hold"
> & {
  hold?: number;
  vx: number;
  vy: number;
  va: number;
  t0: number;
  pivot?: Pt;
  tipDir?: number;
};

/** A small piece that only falls (it doesn't push other pieces): a crumb, mortar or soil. */
export interface Grain {
  el: Element | null;
  /** A mortar grain or a lump of soil. Both are drawn from the start; a crumb is not. */
  mort?: boolean;
  soil?: boolean;
  r: number;
  cx: number;
  cy: number;
  kvx: number;
  kvy: number;
  kva: number;
  t0: number;
  /** The shrink a mortar grain takes when it lets go, as a transform to add. */
  sfx?: string;
  gro?: boolean;
  groSign?: number;
  groPX?: number;
  groDeg?: number;
  /** A soil lump that moves behind the heap as it falls, and the layers it moves between. */
  back?: boolean;
  homeLay?: Element;
  backLay?: Element | null;
  /** Whether it is showing (crumbs only start showing when they let go). */
  on?: boolean;
  /** Its state while it moves: offset, angle, speeds, down, and moved behind the heap. */
  x: number;
  y: number;
  a: number;
  vx: number;
  vy: number;
  va: number;
  rest: boolean;
  behind: boolean;
}

type GrainInit = Omit<Grain, "x" | "y" | "a" | "vx" | "vy" | "va" | "rest" | "behind">;

/** The state a grain starts each play with. */
export function grainStart(g: GrainInit) {
  return { x: 0, y: 0, a: 0, vx: g.kvx, vy: g.kvy, va: g.kva, rest: false, behind: false };
}

function grain(g: GrainInit): Grain {
  return { ...g, ...grainStart(g) };
}

/** A dust circle, reused from a fixed pool. */
export interface Puff {
  el: Element;
  life: number;
  max: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r0: number;
  r1: number;
  /** A rising wisp (true) or an ordinary puff that sinks. */
  rise: boolean;
  on?: boolean;
}

export interface Pieces {
  bodies: Body[];
  grains: Grain[];
  puffs: Puff[];
}

/** Rounds to 2 decimal places, for numbers written into the SVG. */
export function n2(v: number): number {
  return Math.round(v * 100) / 100;
}

const ptsStr = (p: readonly Pt[]) => p.map((q) => `${n2(q[0])},${n2(q[1])}`).join(" ");

/** A path's `d` (or a polygon's points) as a closed path. */
function ptsToD(p: string): string {
  const q = p.trim().split(/\s+/);
  return `M${q[0]} ${q
    .slice(1)
    .map((v) => `L${v}`)
    .join(" ")} Z`;
}

/** Fills in the values every body needs. */
function body(o: BodyInit): Body {
  const grip = o.grip || 1;
  const build: BodyBuild = {
    ...o,
    // The circle it knocks other pieces with: the geometric mean of its half sizes, so a long
    // thin slab doesn't get a slab-length circle.
    rad: 0.55 * Math.sqrt(o.hw * o.hh),
    grip,
    slip: o.slip || 0.22 * grip,
    hold: o.hold || REPOSE * grip,
    kvx: o.vx || 0,
    kvy: o.vy || 0,
    kva: o.va || 0,
    pivot0: o.pivot || null,
    tip0: o.tipDir || 0,
    // A knocked stone moves its own t0 earlier, so the first value is kept for the next play.
    t00: o.t0,
  };
  return { ...build, ...bodyStart(build) };
}

/** A craggy break between two heights: most points near x, about one in three well off it. */
function edge(x: number, ys: readonly number[], jit: number, rnd: () => number): Pt[] {
  return ys.map((y, i) => {
    if (!jit || i === 0 || i === ys.length - 1) return [x, y];
    let d = (rnd() - 0.5) * 2 * jit;
    if (rnd() < 0.38) d += (rnd() < 0.5 ? -1 : 1) * jit * (1.0 + rnd() * 1.5);
    return [x + d, y];
  });
}

/** A round lump: 16 points on a circle, with two slow waves in the radius. */
function blob(cx: number, cy: number, r: number, rnd: () => number): Pt[] {
  const n = 16;
  const o: Pt[] = [];
  const ph = rnd() * 6.283;
  const a1 = 0.1 + rnd() * 0.13;
  const a2 = 0.05 + rnd() * 0.09;
  const w1 = 2 + Math.floor(rnd() * 2);
  const w2 = 3 + Math.floor(rnd() * 3);
  for (let i = 0; i < n; i++) {
    const t = (i / n) * 6.283;
    const rr = r * (1 + a1 * Math.sin(ph + t * w1) + a2 * Math.sin(ph * 1.7 + t * w2));
    o.push([cx + rr * Math.cos(t), cy + rr * Math.sin(t)]);
  }
  return o;
}

/** The real span of a piece, from its own cut lines. */
function spanOf(left: readonly Pt[], right: readonly Pt[]) {
  const xs = left.concat(right).map((q) => q[0]);
  const a = Math.min(...xs);
  const b = Math.max(...xs);
  return { cx: (a + b) / 2, hw: (b - a) / 2 };
}

/**
 * The broken face of a floor stub that stays, read from the year-0 art, top to bottom. It runs
 * corner to corner: the points between the floor's top and bottom, plus the corner on each side.
 * Returns null for a straight saw cut.
 */
function stubFace(path: Element): Pt[] | null {
  const raw = (path.getAttribute("d") || "").match(/-?\d*\.?\d+/g) || [];
  const P: Pt[] = [];
  for (let i = 0; i + 1 < raw.length; i += 2) P.push([+raw[i], +raw[i + 1]]);
  const inner = (q: Pt) => q[1] > TOP_Y + 0.02 && q[1] < SLAB_BOT - 0.02;
  let a = -1;
  let b = -1;
  for (let i = 0; i < P.length; i++) {
    if (!inner(P[i])) continue;
    if (a < 0) a = i;
    b = i;
  }
  if (a < 0 || b <= a) return null;
  const f = P.slice(a, b + 1);
  f.unshift(P[(a - 1 + P.length) % P.length]);
  f.push(P[(b + 1) % P.length]);
  if (f[0][1] > f[f.length - 1][1]) f.reverse();
  return f;
}

/**
 * The stub's face as a cut line for the falling slab next to it: moved `dir * LAP` into the stub
 * (so no hairline shows at the join), and carried up and down to the ends of `ys`.
 */
function stubEdge(path: Element, dir: number, ys: readonly number[]): Pt[] | null {
  const f = stubFace(path);
  if (!f) return null;
  const e = f.map((q): Pt => [q[0] + dir * LAP, q[1]]);
  return [[e[0][0], ys[0]] as Pt].concat(e, [[e[e.length - 1][0], ys[ys.length - 1]]]);
}

/** The x of a car's first path point, to tell the left car from the right. */
function carX(g: Element): number {
  const m = (g.firstElementChild?.getAttribute("d") || "").match(/-?\d*\.?\d+/);
  return m ? +m[0] : 1e9;
}

/**
 * Builds the moving layer into the year-0 `svg`. `live` is the year-0 frame's shapes, `blocks` and
 * `plan` come from `falling` and `planPhases`.
 */
export function buildPieces(
  svg: Element,
  live: Leaf[],
  anchors: Anchors,
  src: YearTenSources,
  plan: PhasePlan,
): Pieces {
  const doc = svg.ownerDocument;
  const { hole, fFill, fEdge, cars } = anchors;
  const { ordered, inGroan, inJolt4, joltRock, rockT, phaseAt, phaseSoilAt } = plan;
  const slab4PX = plan.slab4PX;

  const mk = (name: string, attrs: Record<string, string | number>) => {
    const e = doc.createElementNS(SVGNS, name);
    for (const k in attrs) e.setAttribute(k, String(attrs[k]));
    return e;
  };
  /** Marks a piece with what it is, for example `data-cs="rock07"`. */
  const tagAs = <E extends Element>(el: E, kind: string, i: number, w = 2) => {
    el.setAttribute("data-cs", kind + String(i).padStart(w, "0"));
    return el;
  };
  const cloneLeaf = (rec: Leaf) => {
    const c = rec.el.cloneNode(true) as Element;
    // The fill may be on a <g> in the source, and that <g> doesn't come along.
    if (c.getAttribute("fill") === null && rec.fill !== null) c.setAttribute("fill", rec.fill);
    return c;
  };
  /** A <g> put around an element, so its transform can be set without touching the element's. */
  const wrapIn = (el: Element) => {
    const w = mk("g", {});
    el.parentNode?.insertBefore(w, el);
    w.appendChild(el);
    return w;
  };

  let clipDefs: Element | null = svg.querySelector("defs");
  if (!clipDefs) {
    clipDefs = svg.insertBefore(mk("defs", {}), svg.firstChild);
  }
  const defs = clipDefs;
  // Clip ids are numbered from 0 on each mount.
  let uid = 0;
  const clipOf = (d: string, rule?: string) => {
    const id = `cs-clip-${uid++}`;
    const cp = mk("clipPath", { id });
    const sh = mk("path", { d });
    if (rule) sh.setAttribute("clip-rule", rule);
    cp.appendChild(sh);
    defs.appendChild(cp);
    return `url(#${id})`;
  };
  /**
   * A piece cut from copies of `srcEls` by the polygon `ring`. The transform goes on the outer
   * <g> and the clip on the inner one, so the clip moves with the piece.
   */
  const ringPiece = (srcEls: Element[], ring: readonly Pt[]) => {
    const id = `cs-clip-${uid++}`;
    const cp = mk("clipPath", { id });
    cp.appendChild(mk("polygon", { points: ptsStr(ring) }));
    defs.appendChild(cp);
    const outer = mk("g", {});
    const inner = mk("g", { "clip-path": `url(#${id})` });
    for (const e of srcEls) inner.appendChild(e.cloneNode(true));
    outer.appendChild(inner);
    return outer;
  };
  /** A piece between a left and a right cut line, each top to bottom. */
  const piece = (srcEls: Element[], left: readonly Pt[], right: readonly Pt[]) =>
    ringPiece(srcEls, left.concat(right.slice().reverse()));

  // ---- the layers ----
  const par = hole.parentNode as Element;
  // An empty layer under the stones. Nothing is drawn in it, but it is kept so the markup
  // matches the prototype's.
  par.insertBefore(mk("g", {}), hole);
  // After the hole path, so the hole doesn't paint over the top of the arch.
  const layRock = par.insertBefore(mk("g", {}), hole.nextSibling);
  const laySoil = par.insertBefore(mk("g", {}), fFill[0]); // under the floor
  // Some stones fall in front of the soil.
  const layRockFront = laySoil.parentNode?.insertBefore(
    mk("g", {}),
    laySoil.nextSibling,
  ) as Element;
  const laySlab = fEdge[1].parentNode?.insertBefore(mk("g", {}), fEdge[1].nextSibling) as Element;
  // Some soil falls behind the heap. "Behind the heap" is just after the backdrop, which is the
  // only top-level <g> with more than 500 shapes. If there is not exactly one, all soil falls in
  // front.
  let bigG: Element | null = null;
  let nBig = 0;
  for (const kid of Array.from(svg.children)) {
    if (kid.tagName === "g" && kid.querySelectorAll("polygon,path,rect").length > 500) {
      bigG = kid;
      nBig++;
    }
  }
  const laySoilBack = nBig === 1 && bigG ? svg.insertBefore(mk("g", {}), bigG.nextSibling) : null;
  const layDust = svg.appendChild(mk("g", {})); // in front of everything

  const rnd = makeRng(SEED);
  const bodies: Body[] = [];
  const grains: Grain[] = [];

  /** The nearest block to (x, y), by distance to its box. */
  const nearestBlock = (x: number, y: number) => {
    let best = -1;
    let bestD = 1e9;
    for (let k = 0; k < ordered.length; k++) {
      const ob = ordered[k];
      const dx = Math.max(ob.x0 - x, 0, x - ob.x1);
      const dy = Math.max(ob.y0 - y, 0, y - ob.y1);
      const d = dx * dx + dy * dy;
      if (d < bestD) {
        bestD = d;
        best = k;
      }
    }
    return best;
  };
  /** The groan values for a piece bedded against block `n`. */
  const groanOf = (n: number) => ({
    gro: n >= 0 && (inGroan(n) || n === joltRock),
    groSign: n === joltRock ? -1 : 1,
    groPX: n === joltRock ? slab4PX : undefined,
    groDeg: n === joltRock ? SLAB4_DEG : undefined,
  });

  // ---- the mortar ----
  // Year 10's brown is a full-size rect behind everything. Where it shows in year 10 and not in
  // year 0 is: inside year 0's void, and outside year 10's. The mortar is that same rect, clipped
  // to that region and cut into small round grains that fall with the nearest block.
  let v0: string | null = null;
  let v0el: Element | null = null;
  for (const rec of live) {
    if (!v0 && rec.el.nodeName === "polygon" && rec.fill === VOID) {
      v0 = rec.el.getAttribute("points");
      v0el = rec.el;
    }
  }
  const v10 = src.void10;
  if (v0 && v0el) {
    const cIn0 = clipOf(ptsToD(v0));
    const cOut10 = clipOf(`M0 0 H285 V257 H0 Z ${ptsToD(v10)}`, "evenodd");
    // The prototype once cut the mortar into cells on a jittered 9 × 4 grid. The cells are gone,
    // but their corners still draw from the shared stream, so the same numbers are drawn here.
    const GX = 9;
    const GY = 4;
    for (let gy = 0; gy <= GY; gy++) {
      for (let gx = 0; gx <= GX; gx++) {
        if (gx && gx < GX) rnd();
        if (gy && gy < GY) rnd();
      }
    }

    const mgRnd = makeRng(MORTAR_SEED);
    const toPts = (s: string) =>
      s
        .trim()
        .split(/\s+/)
        .map((t) => t.split(",").map(Number));
    const mgP0 = toPts(v0);
    const mgP10 = toPts(v10);
    const mgBox = mk("g", {});
    let mgN = 0;
    const cGrid = clipOf(
      ptsToD(
        ptsStr([
          [AX0, AY0],
          [AX1, AY0],
          [AX1, AY1],
          [AX0, AY1],
        ]),
      ),
    );
    v0el.parentNode?.insertBefore(mgBox, v0el.nextSibling);
    for (let mgx = AX0; mgx <= AX1; mgx += MG_S) {
      for (let mgy = AY0; mgy <= AY1; mgy += MG_S) {
        const px = mgx + (mgRnd() - 0.5) * MG_S * 0.5;
        const py = mgy + (mgRnd() - 0.5) * MG_S * 0.5;
        const pr = MG_R * (0.92 + 0.22 * mgRnd());
        // Only where there is mortar.
        if (!ptIn(mgP0, px, py) || ptIn(mgP10, px, py)) continue;
        const pOut = tagAs(mk("g", {}), "mgrain", mgN++, 3);
        const pA = mk("g", { "clip-path": cIn0 });
        const pB = mk("g", { "clip-path": cOut10 });
        // The grid's outer edge too, so the grains don't reach past it.
        const pG = mk("g", { "clip-path": cGrid });
        const pC = mk("g", { "clip-path": clipOf(ptsToD(ptsStr(blob(px, py, pr, mgRnd)))) });
        pC.appendChild(mk("rect", { x: "0", y: "0", width: "285", height: "257", fill: MORTAR }));
        pG.appendChild(pC);
        pB.appendChild(pG);
        pA.appendChild(pB);
        pOut.appendChild(pA);
        mgBox.appendChild(pOut);
        const pn = nearestBlock(px, py);
        grains.push(
          grain({
            el: pOut,
            mort: true,
            r: pr * 0.8,
            cx: px,
            cy: py,
            sfx: ` translate(${n2(px)},${n2(py)}) scale(${MG_SHRINK}) translate(${n2(-px)},${n2(-py)})`,
            ...groanOf(pn),
            kvx: (mgRnd() - 0.5) * 13 + ((px - MID) / 58) * 6,
            kvy: 1 + mgRnd() * 10,
            kva: (mgRnd() - 0.5) * 220,
            t0: (pn >= 0 ? rockT(pn) : phaseAt(px)) + MG_LEAD + mgRnd() * MG_JIT,
          }),
        );
      }
    }

    // ---- the lip ----
    // A strip of mortar grains just under the soil. The hole path paints over the mortar there,
    // so the lip goes in front of the hole path. It stops short of both walls, where it would
    // paint over rock that stays.
    const rk = (src.soil.getAttribute("d") || "").match(/-?\d*\.?\d+/g) || [];
    const rp: Pt[] = [];
    for (let i = 0; i + 1 < rk.length; i += 2) {
      if (Math.abs(+rk[i + 1] - TOP_Y) > 0.01) rp.push([+rk[i], +rk[i + 1]]);
    }
    if (rp.length > 2) {
      const band = rp.concat(
        rp
          .slice()
          .reverse()
          .map((q): Pt => [q[0], q[1] + LIP_H]),
      );
      const cBand = clipOf(ptsToD(ptsStr(band)));
      const cSpan = clipOf(`M${n2(LIP_X0)} 0 H${n2(LIP_X1)} V257 H${n2(LIP_X0)} Z`);
      const lgRnd = makeRng(LIP_SEED);
      const lgBox = mk("g", {});
      let lgN = 0;
      let lgY0 = 1e9;
      let lgY1 = -1e9;
      for (const q of rp) {
        if (q[1] < lgY0) lgY0 = q[1];
        if (q[1] > lgY1) lgY1 = q[1];
      }
      lgY0 -= MG_R;
      lgY1 += LIP_H + MG_R;
      layRock.parentNode?.insertBefore(lgBox, layRock);
      // Denser than the main mortar: the band is too thin to hide gaps.
      const LIP_S = MG_S * 0.7;
      for (let lgx = LIP_X0 - MG_R; lgx <= LIP_X1 + MG_R; lgx += LIP_S) {
        for (let lgy = lgY0; lgy <= lgY1; lgy += LIP_S) {
          const qx = lgx + (lgRnd() - 0.5) * LIP_S * 0.5;
          const qy = lgy + (lgRnd() - 0.5) * LIP_S * 0.5;
          const qr = MG_R * (0.92 + 0.22 * lgRnd());
          if (!ptIn(band, qx, qy)) continue;
          const qOut = tagAs(mk("g", {}), "lip", lgN++, 3);
          const qA = mk("g", { "clip-path": cIn0 });
          const qB = mk("g", { "clip-path": cOut10 });
          const qC = mk("g", { "clip-path": cBand });
          const qD = mk("g", { "clip-path": cSpan });
          const qE = mk("g", { "clip-path": clipOf(ptsToD(ptsStr(blob(qx, qy, qr, lgRnd)))) });
          qE.appendChild(mk("rect", { x: "0", y: "0", width: "285", height: "257", fill: MORTAR }));
          qD.appendChild(qE);
          qC.appendChild(qD);
          qB.appendChild(qC);
          qA.appendChild(qB);
          qOut.appendChild(qA);
          lgBox.appendChild(qOut);
          const qn = nearestBlock(qx, qy);
          grains.push(
            grain({
              el: qOut,
              mort: true,
              r: qr * 0.8,
              cx: qx,
              cy: qy,
              sfx: ` translate(${n2(qx)},${n2(qy)}) scale(${MG_SHRINK}) translate(${n2(-qx)},${n2(-qy)})`,
              ...groanOf(qn),
              kvx: (lgRnd() - 0.5) * 13 + ((qx - MID) / 58) * 6,
              kvy: 1 + lgRnd() * 10,
              kva: (lgRnd() - 0.5) * 220,
              t0: (qn >= 0 ? rockT(qn) : phaseAt(qx)) + MG_LEAD + lgRnd() * MG_JIT,
            }),
          );
        }
      }
    }
  }

  // ---- the roof blocks ----
  ordered.forEach((b, n) => {
    const g = tagAs(mk("g", {}), "rock", n);
    g.appendChild(cloneLeaf(b.rec));
    for (const k of b.kids) g.appendChild(cloneLeaf(k));
    layRock.appendChild(g);
    // Crumbs from the joints around this block, just outside its edge.
    for (let q = 0; q < GRAIN_PER; q++) {
      const P = b.pts;
      const e = Math.floor(rnd() * P.length);
      const p0 = P[e];
      const p1 = P[(e + 1) % P.length];
      const f = rnd();
      const gx = p0[0] + (p1[0] - p0[0]) * f;
      const gy = p0[1] + (p1[1] - p0[1]) * f;
      const ox = gx - (b.x0 + b.x1) / 2;
      const oy = gy - (b.y0 + b.y1) / 2;
      const L = Math.hypot(ox, oy) || 1;
      grains.push(
        grain({
          el: null,
          r: GRAIN_R[0] + (GRAIN_R[1] - GRAIN_R[0]) * rnd(),
          cx: gx + (ox / L) * GRAIN_OUT,
          cy: gy + (oy / L) * GRAIN_OUT,
          kvx: (rnd() - 0.5) * 16,
          kvy: (rnd() - 0.5) * 6,
          kva: (rnd() - 0.5) * 320,
          ...groanOf(n),
          t0: rockT(n) + 0.04 + rnd() * 0.22,
        }),
      );
    }
    const w = b.x1 - b.x0;
    const h = b.y1 - b.y0;
    // The outline width it takes on when it falls, from its size. The scatter comes from its
    // index, not from the random stream.
    const ir = Math.sqrt((w / 2) * (h / 2));
    const it = Math.max(0, Math.min(1, (ir - INK_R[0]) / (INK_R[1] - INK_R[0])));
    const iu = (n * GOLDEN) % 1;
    bodies.push(
      body({
        el: g,
        dust: DUST_ROCK,
        cx: (b.x0 + b.x1) / 2,
        cy: (b.y0 + b.y1) / 2,
        hw: w / 2,
        hh: h / 2,
        vx: (rnd() - 0.5) * 7,
        vy: 0,
        va: (rnd() - 0.5) * 70,
        mass: Math.max(w, h),
        grip: GRIP_ROCK,
        slip: SLIP_ROCK,
        hold: HOLD_STILLER[n] || HOLD_ROCK,
        roll: true,
        rollR: Math.sqrt((w / 2) * (h / 2)),
        ...groanOf(n),
        knockable: plan.rockKnock[n] >= 0,
        ink: (INK_W[0] + (INK_W[1] - INK_W[0]) * it) * (0.72 + 0.56 * iu),
        // ROCK_FRONT of them pass in front of the soil. Scattered by √2, not the golden ratio,
        // so these aren't all the thin-outlined ones.
        fr: (n * 0.4142135624) % 1 < ROCK_FRONT,
        low: SETTLE_LOW.indexOf(n) >= 0,
        lift: SETTLE_BED[n] ? -SETTLE_BED[n] : 0,
        calm: SETTLE_SLOW.indexOf(n) >= 0,
        bk: ROCK_BACK.indexOf(n) >= 0,
        homeLay: layRock,
        frontLay: layRockFront,
        t0: rockT(n) + rnd() * 0.05,
      }),
    );
  });

  // Each crumb is a rounded polygon with 5 to 7 sides. Mortar grains already have their element.
  let nCrumb = 0;
  for (const gr of grains) {
    if (gr.mort) continue;
    const pts: string[] = [];
    const np = 5 + Math.floor(rnd() * 3);
    for (let a = 0; a < np; a++) {
      const th = (2 * Math.PI * a) / np + 0.5 * (rnd() - 0.5);
      const rr = gr.r * (0.66 + 0.5 * rnd());
      pts.push(`${n2(gr.cx + rr * Math.cos(th))},${n2(gr.cy + rr * Math.sin(th))}`);
    }
    gr.el = tagAs(
      mk("polygon", { points: pts.join(" "), fill: MORTAR, opacity: "0" }),
      "crumb",
      nCrumb++,
      3,
    );
    gr.on = false;
    layRock.appendChild(gr.el);
  }

  // ---- the soil ----
  // Overlapping round lumps of the year-10 soil, on a jittered grid. Each lump falls after the
  // roof stone under it.
  const soilT = new Map<number, number>();
  let nSoil = 0;
  for (let sbx = SOIL_X0 - 1.2; sbx <= SOIL_X1 + 1.2; sbx += SB_S) {
    for (let sby = 80.2; sby <= 91.4; sby += SB_S) {
      const bcx = sbx + (rnd() - 0.5) * 0.7;
      const bcy = sby + (rnd() - 0.5) * 0.7;
      const br = SB_R * (0.9 + rnd() * 0.26);
      const bRing = blob(bcx, bcy, br, rnd);
      const bLean = (MID - bcx) / 58;
      const bIx = nSoil++;
      const bEl = tagAs(ringPiece([src.soil], bRing), "soil", bIx, 3);
      laySoil.appendChild(bEl);
      const j4 = inJolt4(bcx);
      const gr = grain({
        el: bEl,
        soil: true,
        // The soil rides the floor it lies on: the left raft, or slab04.
        gro: bcx <= PH_SPLIT || j4,
        groSign: j4 ? -1 : 1,
        groPX: j4 ? slab4PX : undefined,
        groDeg: j4 ? SLAB4_DEG : undefined,
        // SOIL_FRONT of them stay in front; the rest go behind the heap.
        back: !!laySoilBack && (bIx * GOLDEN) % 1 >= SOIL_FRONT,
        homeLay: laySoil,
        backLay: laySoilBack,
        r: br * 0.8,
        cx: bcx,
        cy: bcy,
        kvx: bLean * 9 + (rnd() - 0.5) * 18,
        kvy: 1 + rnd() * 13,
        kva: (rnd() - 0.5) * 150,
        // After the highest roof stone over it, or else the nearest roof stone in x.
        t0:
          soilRelease(bcx, ordered, rockT, phaseSoilAt) +
          (Math.abs(bcx - MID) / 58) * 0.06 +
          rnd() * 0.1,
      });
      grains.push(gr);
      // Remember when this column's soil goes, so the floor above can follow it.
      const sc = Math.round(bcx);
      const prev = soilT.get(sc);
      if (prev === undefined || gr.t0 > prev) soilT.set(sc, gr.t0);
    }
  }

  // ---- the museum floor ----
  // Each side's floor goes after most of its soil (the DIRT_Q share), and never before the last
  // stone of its phase.
  const dirtDone = (x0: number, x1: number) => {
    const v: number[] = [];
    for (const [k, t] of soilT) if (k >= x0 && k <= x1) v.push(t);
    if (!v.length) return -1;
    v.sort((a, b) => a - b);
    return v[Math.min(v.length - 1, Math.floor(v.length * DIRT_Q))];
  };
  const lastGro =
    PH2_T +
    (plan.phRows[2] - 1) * ROW_GAP +
    GROAN_DUR +
    GROAN_HOLD +
    Math.max(0, plan.groN - 1) * GROAN_STEP;
  const lastTop3 = plan.ph3T + plan.tail3();
  const d2 = dirtDone(SLAB_X0 - 6, PH_SPLIT);
  const d3 = dirtDone(PH_SPLIT, SLAB_X1 + 6);
  const FLOOR2 = Math.max(d2 < 0 ? 0 : d2 + SLAB_LAG, lastGro + STONE_LAG);
  const FLOOR3 = Math.max(d3 < 0 ? 0 : d3 + SLAB_LAG, lastTop3 + STONE_LAG) + FLOOR3_HOLD;

  const cuts = SLAB_CUTS;
  const sb: Pt[][] = [];
  const sLap: Pt[][] = [];
  // The two ends follow the stubs' broken faces in the art; the cuts between are ours.
  const faceL = stubEdge(fFill[0], -1, SLAB_YS);
  const faceR = stubEdge(fFill[1], +1, SLAB_YS);
  for (let i = 0; i < cuts.length; i++) {
    const last = i === cuts.length - 1;
    sb.push(
      edge(SLAB_X0 + (SLAB_X1 - SLAB_X0) * cuts[i], SLAB_YS, i === 0 || last ? 0 : 1.25, rnd),
    );
    // Each piece is drawn a little wider than its cut, so neighbors overlap and no hairline
    // shows between them. SLAB_LAP_OUT is for art whose ends are straight saw cuts.
    const out = i === 0 ? -SLAB_LAP_OUT : last ? SLAB_LAP_OUT : LAP;
    sLap.push(sb[i].map((q): Pt => [q[0] + out, q[1]]));
  }
  if (faceL) {
    sb[0] = faceL;
    sLap[0] = faceL;
  }
  if (faceR) {
    // Drawn out to the stub's face, but the body's cut stays at SLAB08_BODY_R.
    sLap[cuts.length - 1] = faceR;
    let fmx = faceR[0][0];
    for (let fi = 1; fi < faceR.length; fi++) if (faceR[fi][0] > fmx) fmx = faceR[fi][0];
    const fdx = SLAB08_BODY_R - fmx;
    sb[cuts.length - 1] = faceR.map((q): Pt => [q[0] + fdx, q[1]]);
  }
  for (let i = 0; i < cuts.length - 1; i++) {
    const cL = i === 0 ? sLap[0] : sb[i];
    const cR = sLap[i + 1];
    // The body is the cut, not the drawing: the drawing's overlap would make it wider than the
    // gap it falls through.
    const sbd = spanOf(sb[i], sb[i + 1]);
    const sx = sbd.cx;
    const sl = tagAs(piece([src.floorFill, src.floorEdge], cL, cR), "slab", i);
    laySlab.appendChild(sl);
    // slab04 turns the other way, on its own right edge.
    const s4 = i === PH_SLAB_L + 1;
    bodies.push(
      body({
        el: sl,
        dust: DUST_SLAB,
        cx: sbd.cx,
        cy: 80.2,
        hw: sbd.hw,
        hh: 2.7,
        grip: GRIP_SLAB,
        slip: SLIP_SLAB,
        floorPiece: true,
        gro: i <= PH_SLAB_L + 1,
        groSign: s4 ? -1 : 1,
        groDeg: s4 ? SLAB4_DEG : undefined,
        groPX: s4 ? slab4PX : undefined,
        vx: ((MID - sx) / 58) * 5 + (rnd() - 0.5) * 3,
        vy: 0,
        va: (sx < MID ? -1 : 1) * (16 + rnd() * 34),
        mass: 9,
        // Phase 2's floor goes slab03 first, then outward. Phase 3's is hand-timed.
        t0:
          (i <= PH_SLAB_L
            ? FLOOR2 + (PH_SLAB_L - i) * SLAB_STEP + SLAB2_ADJ[i]
            : FLOOR3 + SLAB3_OFF[i - PH_SLAB_L - 1]) +
          rnd() * 0.03,
      }),
    );
  }

  // ---- the cars ----
  // The left car falls with its floor. The right car keeps its rear wheel on the floor that
  // stays, tips over it, and goes over nose first.
  let leftG = cars[0];
  let rightG = cars[1];
  if (carX(leftG) > carX(rightG)) {
    leftG = cars[1];
    rightG = cars[0];
  }
  // Moved by a wrapper <g>, so the car's own transform in the art is kept.
  leftG = wrapIn(leftG);
  rightG = wrapIn(rightG);
  leftG.setAttribute("data-cs", "carL");
  rightG.setAttribute("data-cs", "carR");
  bodies.push(
    body({
      el: leftG,
      dust: DUST_ROCK,
      align: true,
      car: true,
      canRoof: true,
      fallImp: true, // its landing is sized by the speed it fell at
      gro: true, // it is parked on the floor that groans
      cx: (LEFT_CAR.x0 + LEFT_CAR.x1) / 2,
      cy: (LEFT_CAR.y0 + LEFT_CAR.y1) / 2,
      hw: (LEFT_CAR.x1 - LEFT_CAR.x0) / 2,
      hh: (LEFT_CAR.y1 - LEFT_CAR.y0) / 2,
      vx: LEFT_CAR_VX,
      vy: 0,
      va: 0,
      spinUp: 400,
      spinMax: 210,
      mass: 20,
      grip: GRIP_CAR,
      slip: SLIP_CAR,
      // A beat after the last slab under it (slab00).
      t0: FLOOR2 + PH_SLAB_L * SLAB_STEP + 0.06,
      lift: 0,
      dustAtTip: true,
      jolt: true,
      who: "left",
      creep: 0.085,
      kickMul: 1.35,
      noseBig: 2.0,
      noseMore: 1.7,
      backBig: 0.95,
      backMore: 0.9,
    }),
  );
  bodies.push(
    body({
      el: rightG,
      dust: DUST_ROCK,
      align: true,
      car: true,
      cx: (RIGHT_CAR.x0 + RIGHT_CAR.x1) / 2,
      cy: (RIGHT_CAR.y0 + RIGHT_CAR.y1) / 2,
      hw: (RIGHT_CAR.x1 - RIGHT_CAR.x0) / 2,
      hh: (RIGHT_CAR.y1 - RIGHT_CAR.y0) / 2,
      vx: 0,
      vy: 0,
      va: 0,
      mass: 20,
      grip: GRIP_CAR,
      slip: SLIP_CAR,
      noseBig: 2.1,
      noseMore: 1.8,
      backBig: 1.55,
      backMore: 1.7,
      noseAtTip: true,
      jolt: true,
      who: "right",
      backPuffDx: BACK_PUFF_DX,
      backAt: RIGHT_CAR_WHEEL_X - (RIGHT_CAR.x0 + RIGHT_CAR.x1) / 2, // the rear wheel print
      ease: true,
      t0: plan.ph3T + plan.rowTail(3) + FLOOR3_HOLD + 0.62,
      // It tips on its rear wheel.
      pivot: [RIGHT_CAR_WHEEL_X, RIGHT_CAR.y1],
      tipDir: -1,
      tipGo: 52,
      spin: 240,
      // The prototype passes `true` here, which counts as 1 where a number is needed.
      hold: 1,
      creep: 0.085,
      kickMul: 1.35,
    }),
  );

  // ---- the dust pool ----
  const puffs: Puff[] = [];
  for (let i = 0; i < PUFF_COUNT; i++) {
    const c = mk("circle", { r: 1, cx: 0, cy: 0, fill: DUST_ROCK, opacity: 0 });
    layDust.appendChild(c);
    puffs.push({ el: c, life: 0, max: 1, x: 0, y: 0, vx: 0, vy: 0, r0: 1, r1: 2, rise: false });
  }

  return { bodies, grains, puffs };
}

/**
 * When the soil at x lets go, before its small offsets: after the highest roof stone over it, or
 * else after the nearest roof stone in x. Stones below `SOIL_ROOF_Y` are not roof stones, because
 * another course of stone is between them and the soil.
 */
function soilRelease(
  x: number,
  ordered: Block[],
  rockT: (n: number) => number,
  phaseSoilAt: (x: number) => number,
): number {
  let best = -1;
  let bestY = 1e9;
  let near = -1;
  let nearD = 1e9;
  for (let q = 0; q < ordered.length; q++) {
    const ob = ordered[q];
    if (ob.y0 > SOIL_ROOF_Y) continue;
    const d = Math.max(ob.x0 - x, 0, x - ob.x1);
    if (d < nearD) {
      nearD = d;
      near = q;
    }
    if (x < ob.x0 || x > ob.x1) continue;
    if (ob.y0 < bestY) {
      bestY = ob.y0;
      best = q;
    }
  }
  if (best < 0) best = near;
  return best >= 0 ? rockT(best) + SOIL_LAG : phaseSoilAt(x) + 0.16;
}
