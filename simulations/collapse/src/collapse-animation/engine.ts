/**
 * The collapse of wet limestone at year 0, ported from the prototype's `CSX`. It works directly on
 * the year-0 SVG: `mountCollapse` lays year 10's roof, soil, floor and cars back over it as moving
 * pieces, and the handle plays, settles or seeks the collapse.
 */
import { draw, spawnPuff } from "./draw";
import { falling, findAnchors, type Leaf, leavesOf, readLand, yearTenSources } from "./frames";
import { planPhases } from "./phases";
import { calm, moving, type State, tick } from "./physics";
import { bodyStart, buildPieces, grainStart } from "./pieces";
import { makeRng } from "./rng";
import { CALM, HOLD, MAXCATCH, SEED, STEP } from "./tuning";

/** The longest a played run lasts, and the longest `seek` and `settle` run, in seconds. */
const PLAY_MAX = 15;
const SEEK_MAX = 12;
/** The most physics steps one animation frame runs. */
const STEPS_PER_FRAME = 24;

/** Schedules animation frames. The default is `requestAnimationFrame`; tests pass a fake one. */
export interface FrameClock {
  request(cb: (now: number) => void): number;
  cancel(id: number): void;
}

export interface CollapseOptions {
  /** Called when a played run ends. Not called by `settle`, `seek` or `stop`. */
  onFinished?: () => void;
  frames?: FrameClock;
}

export interface CollapseHandle {
  /** Plays the collapse from the start: a short hold on the year-10 pose, then the fall. */
  play(): void;
  /** Jumps to the end pose, without dust. */
  settle(): void;
  /** Shows the collapse `t` seconds in (after the hold). */
  seek(t: number): void;
  /** Stops a run where it is. */
  stop(): void;
}

const browserFrames: FrameClock = {
  request: (cb) => requestAnimationFrame(cb),
  cancel: (id) => cancelAnimationFrame(id),
};

const noPuff = () => {};

/** The year-10 frame's shapes, parsed once per markup. */
let year10Cache: { markup: string; leaves: Leaf[] } | null = null;
function year10Leaves(markup: string): Leaf[] {
  if (year10Cache?.markup !== markup) {
    const doc = new DOMParser().parseFromString(markup, "image/svg+xml");
    year10Cache = { markup, leaves: leavesOf(doc.documentElement) };
  }
  return year10Cache.leaves;
}

/** Puts every piece back where it starts, and draws that. */
function reset(S: State) {
  S.t = 0;
  S.next = 0;
  S.rnd = makeRng(SEED);
  for (const b of S.bodies) {
    if (b.inked) {
      const re = b.el.firstElementChild;
      if (re) {
        re.removeAttribute("stroke");
        re.removeAttribute("stroke-width");
      }
    }
    Object.assign(b, bodyStart(b));
  }
  for (const gr of S.grains) {
    Object.assign(gr, grainStart(gr));
    if (gr.el && gr.on && !gr.soil) {
      gr.el.setAttribute("opacity", "0");
      gr.on = false;
    }
  }
  // Every stone and soil lump goes back to the end of its own layer, in build order. They
  // overlap, so putting back only the ones that moved would change the stacking.
  for (const b of S.bodies) b.homeLay?.appendChild(b.el);
  for (const gr of S.grains) if (gr.soil && gr.el) gr.homeLay?.appendChild(gr.el);
  for (const p of S.puffs) p.life = 0;
  draw(S);
}

/** Runs the collapse to its end in one go, without dust, and draws the end pose. */
function settleState(S: State) {
  reset(S);
  S.puff = noPuff;
  for (let n = 0; n < CALM / STEP && moving(S); n++) tick(S);
  calm(S);
  for (const p of S.puffs) p.life = 0;
  draw(S);
}

/** Builds the moving layer into `svg`. Returns the state, or null if the art is not as expected. */
function build(svg: SVGSVGElement, year10: string): State | null {
  const prevLeaves = year10Leaves(year10);
  const live = leavesOf(svg);
  const blocks = falling(live, prevLeaves);
  if (!blocks.length) return null;
  const anchors = findAnchors(svg, live);
  const src = yearTenSources(prevLeaves);
  if (!anchors || !src) return null;
  const plan = planPhases(blocks);
  const land = readLand(live);
  const { bodies, grains, puffs } = buildPieces(svg, live, anchors, src, plan);
  const S: State = {
    bodies,
    grains,
    puffs,
    t: 0,
    next: 0,
    rnd: makeRng(SEED),
    puff: noPuff,
    land,
    groanT: plan.groanT,
  };
  reset(S);
  return S;
}

/**
 * Mounts the collapse on the year-0 drawing `svg`, which must be in the page. `year10` is the
 * year-10 drawing's markup. Returns null if either drawing is not the art this was built for.
 */
export function mountCollapse(
  svg: SVGSVGElement,
  year10: string,
  options: CollapseOptions = {},
): CollapseHandle | null {
  const S = build(svg, year10);
  if (!S) return null;
  const frames = options.frames ?? browserFrames;
  // The pending frame's id, or null for none. Null, not 0: a FrameClock may return 0.
  let raf: number | null = null;

  const stop = () => {
    if (raf !== null) {
      frames.cancel(raf);
      raf = null;
    }
  };

  const play = () => {
    stop();
    reset(S);
    S.puff = spawnPuff(S);
    let last = 0;
    let acc = 0;
    let held = 0;
    const frame = (now: number) => {
      // The drawing was taken out of the page: there is nothing left to move.
      if (!svg.isConnected) {
        raf = null;
        return;
      }
      if (!last) last = now;
      const dt = Math.min((now - last) / 1000, MAXCATCH);
      last = now;
      if (held < HOLD) {
        held += dt;
        raf = frames.request(frame);
        return;
      }
      acc += dt;
      for (let guard = 0; acc >= STEP && guard < STEPS_PER_FRAME; guard++) {
        acc -= STEP;
        tick(S);
      }
      if (S.t > CALM) calm(S);
      draw(S);
      if (moving(S) && S.t < PLAY_MAX) {
        raf = frames.request(frame);
      } else {
        // calm() here too, so a played run and a settle end on exactly the same pose.
        calm(S);
        draw(S);
        raf = null;
        options.onFinished?.();
      }
    };
    raf = frames.request(frame);
  };

  const settle = () => {
    stop();
    settleState(S);
  };

  const seek = (t: number) => {
    stop();
    reset(S);
    S.puff = spawnPuff(S);
    for (let k = 0; k < SEEK_MAX / STEP && S.t < t; k++) tick(S);
    draw(S);
  };

  return { play, settle, seek, stop };
}

/**
 * The end pose of the collapse as SVG markup, built on a copy of the year-0 drawing. Returns null
 * if the drawings are not the art this was built for.
 */
export function settledMarkup(year0: string, year10: string): string | null {
  const box = document.createElement("div");
  box.innerHTML = year0;
  const svg = box.querySelector("svg");
  if (!svg) return null;
  const S = build(svg, year10);
  if (!S) return null;
  settleState(S);
  return svg.outerHTML;
}
