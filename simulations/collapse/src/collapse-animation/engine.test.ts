import { afterEach, describe, expect, it } from "vitest";
import mounted from "./__fixtures__/mounted.svg?raw";
import seek025 from "./__fixtures__/seek-0.25.json";
import seek075 from "./__fixtures__/seek-0.75.json";
import seek15 from "./__fixtures__/seek-1.5.json";
import seek3 from "./__fixtures__/seek-3.json";
import seek6 from "./__fixtures__/seek-6.json";
import settled from "./__fixtures__/settled.json";
import year0 from "./art/limestone-wet-0.svg?raw";
import year10 from "./art/limestone-wet-10.svg?raw";
import { type FrameClock, mountCollapse, settledMarkup } from "./engine";
import { HOLD } from "./tuning";

type Change = [number, string, Record<string, string | null>];
interface Fixture {
  elementCount: number;
  /** Runs of the element order, as [first number, count]. */
  order: number[][];
  changes: Change[];
}

afterEach(() => {
  document.body.innerHTML = "";
});

/** Mounts the collapse on a fresh copy of the year-0 frame, in the page. */
function mountFresh(frames?: FrameClock) {
  const fig = document.createElement("div");
  fig.innerHTML = year0;
  document.body.appendChild(fig);
  const svg = fig.querySelector("svg") as SVGSVGElement;
  let finished = 0;
  const handle = mountCollapse(svg, year10, { frames, onFinished: () => finished++ });
  if (!handle) throw new Error("mountCollapse refused the frames");
  // Each element's number is its place in document order just after mounting, as in the fixtures.
  // querySelectorAll, not getElementsByTagName: in jsdom, reading the live list is very slow.
  const numbers = new Map(Array.from(svg.querySelectorAll("*"), (el, i) => [el, i]));
  const base = Array.from(numbers.keys(), (el) => attrsOf(el));
  return { svg, handle, numbers, base, finished: () => finished };
}

function attrsOf(el: Element) {
  const attrs: Record<string, string> = {};
  for (const a of Array.from(el.attributes)) attrs[a.name] = a.value;
  return attrs;
}

/** The drawing's element order and changed attributes, in the fixtures' format. */
function capture({ svg, numbers, base }: ReturnType<typeof mountFresh>): Fixture {
  const now = Array.from(svg.querySelectorAll("*"));
  const order: [number, number][] = [];
  const changes: Change[] = [];
  for (const el of now) {
    const i = numbers.get(el);
    if (i === undefined) throw new Error("the engine added an element");
    const last = order[order.length - 1];
    if (last && last[0] + last[1] === i) last[1]++;
    else order.push([i, 1]);
    const attrs = attrsOf(el);
    const delta: Record<string, string | null> = {};
    for (const n of new Set([...Object.keys(attrs), ...Object.keys(base[i])])) {
      const v = n in attrs ? attrs[n] : null;
      if (v !== (n in base[i] ? base[i][n] : null)) delta[n] = v;
    }
    if (Object.keys(delta).length) changes.push([i, el.tagName, delta]);
  }
  changes.sort((x, y) => x[0] - y[0]);
  return { elementCount: now.length, order, changes };
}

/**
 * Where two strings first differ, with some text around it, or null if they are the same. Used
 * instead of `toBe` on the 2.4 MB drawing, because vitest's text diff of it takes a long time.
 */
function firstDifference(a: string, b: string) {
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  return i === a.length && i === b.length
    ? null
    : { at: i, got: a.slice(i - 80, i + 80), want: b.slice(i - 80, i + 80) };
}

/** Compares a captured state with a fixture, reporting the first few differences. */
function expectFixture(got: Fixture, want: Fixture) {
  expect(got.elementCount).toBe(want.elementCount);
  expect(got.order).toEqual(want.order);
  const wanted = new Map(want.changes.map((c) => [c[0], c]));
  const diffs: string[] = [];
  for (const c of got.changes) {
    const w = wanted.get(c[0]);
    if (JSON.stringify(c) !== JSON.stringify(w))
      diffs.push(`got ${JSON.stringify(c)}\nwant ${JSON.stringify(w)}`);
    wanted.delete(c[0]);
  }
  for (const w of wanted.values()) diffs.push(`missing ${JSON.stringify(w)}`);
  expect(diffs.slice(0, 5)).toEqual([]);
}

/** A clock that runs animation frames by hand, `ms` apart. */
function fakeFrames() {
  let queue: ((now: number) => void)[] = [];
  let now = 1000;
  const clock: FrameClock = {
    request: (cb) => queue.push(cb),
    cancel: () => {
      queue = [];
    },
  };
  const runFrames = (n: number, ms: number) => {
    for (let i = 0; i < n && queue.length; i++) {
      const next = queue;
      queue = [];
      now += ms;
      for (const cb of next) cb(now);
    }
  };
  return { clock, runFrames, pending: () => queue.length };
}

/**
 * Each mount builds the 16,000-element drawing in jsdom, which takes several seconds on CI (about
 * 0.2 s on a fast laptop), so these tests have more than Vitest's default 5 s.
 */
const MOUNT_TIMEOUT = 30_000;

describe("mountCollapse", { timeout: MOUNT_TIMEOUT }, () => {
  it("lays year 10's pieces over year 0, exactly as the prototype does", () => {
    const { svg } = mountFresh();
    expect(firstDifference(svg.outerHTML, mounted)).toBeNull();
  });

  it("builds the same drawing again from the cached year-10 frame", () => {
    // The year-10 frame is parsed once and reused, so a mount must not change it.
    const first = mountFresh();
    const second = mountFresh();
    expect(firstDifference(first.svg.outerHTML, mounted)).toBeNull();
    expect(firstDifference(second.svg.outerHTML, mounted)).toBeNull();
  });

  it.each([
    [0.25, seek025],
    [0.75, seek075],
    [1.5, seek15],
    [3, seek3],
    [6, seek6],
  ])("seek(%s) matches the prototype", (t, fixture) => {
    const m = mountFresh();
    m.handle.seek(t);
    expectFixture(capture(m), fixture as Fixture);
  });

  it("settle() matches the prototype's end pose", () => {
    const m = mountFresh();
    m.handle.settle();
    expectFixture(capture(m), settled as Fixture);
  });

  it("settledMarkup gives the same end pose as settle()", () => {
    const m = mountFresh();
    m.handle.settle();
    expect(firstDifference(settledMarkup(year0, year10) ?? "", m.svg.outerHTML)).toBeNull();
  });

  it("returns null for the wrong art", () => {
    const fig = document.createElement("div");
    fig.innerHTML = year10;
    expect(mountCollapse(fig.querySelector("svg") as SVGSVGElement, year10)).toBeNull();
  });
});

describe("play", { timeout: MOUNT_TIMEOUT }, () => {
  /**
   * 64 frames a second. The clock keeps counting across plays, and 15.625 is exact in binary, so
   * every frame is the same length on every play. At 1000 / 60, rounding can end the hold a frame
   * earlier or later on a replay.
   */
  const FRAME_MS = 15.625;
  const SAMPLE = 16;
  /** The hold, the engine's 15-second cap, and 5 s of margin. A run takes about 800 frames. */
  const MAX_FRAMES = Math.ceil(((HOLD + 15 + 5) * 1000) / FRAME_MS);

  /**
   * What the drawing shows: every piece's position, opacity and stacking order, and the dust
   * circles. A hidden crumb or dust circle keeps the position it last had, so only the fact that
   * it is hidden is kept.
   */
  function visible(svg: SVGSVGElement) {
    return Array.from(svg.querySelectorAll("[data-cs], circle"), (el) =>
      el.getAttribute("opacity") === "0"
        ? "-"
        : ["data-cs", "transform", "opacity", "fill"].map((n) => el.getAttribute(n)).join("|"),
    ).join(";");
  }

  /** A short hash of a string (FNV-1a), so many states can be compared without keeping them. */
  function hash(s: string) {
    let h = 0x811c9dc5;
    for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193);
    return h >>> 0;
  }

  /**
   * Plays to the end at 64 frames a second. Returns the number of frames, and a hash of what shows
   * after every `SAMPLE`th frame (reading the drawing after every frame is slow in jsdom).
   */
  function playThrough(m: ReturnType<typeof mountFresh>, f: ReturnType<typeof fakeFrames>) {
    const hashes: number[] = [];
    let count = 0;
    m.handle.play();
    while (f.pending()) {
      // This loop never yields, so the test's time limit can't stop it: stop it here instead.
      if (count >= MAX_FRAMES) throw new Error(`the run was still going after ${count} frames`);
      f.runFrames(1, FRAME_MS);
      if (++count % SAMPLE === 0) hashes.push(hash(visible(m.svg)));
    }
    return { count, hashes };
  }

  it("plays the same collapse every time, and ends on the settled pose", () => {
    const f = fakeFrames();
    const m = mountFresh(f.clock);
    const first = playThrough(m, f);
    const second = playThrough(m, f);
    expect(second).toEqual(first);
    expect(m.finished()).toBe(2);
    // The hold, then more than ten seconds of collapse.
    expect(first.count).toBeGreaterThan(((HOLD + 10) * 1000) / FRAME_MS);
    const s = mountFresh();
    s.handle.settle();
    expect(visible(m.svg)).toBe(visible(s.svg));
  });

  it("stop() cancels the pending frame even when its id is 0", () => {
    const pending = new Map<number, (now: number) => void>();
    let nextId = 0;
    const clock: FrameClock = {
      request: (cb) => {
        pending.set(nextId, cb);
        return nextId++;
      },
      cancel: (id) => {
        pending.delete(id);
      },
    };
    const m = mountFresh(clock);
    m.handle.play();
    expect([...pending.keys()]).toEqual([0]);
    m.handle.stop();
    expect(pending.size).toBe(0);
  });

  it("stop() ends a run without finishing it", () => {
    const f = fakeFrames();
    const m = mountFresh(f.clock);
    m.handle.play();
    f.runFrames(60, FRAME_MS);
    m.handle.stop();
    expect(f.pending()).toBe(0);
    expect(m.finished()).toBe(0);
  });
});
