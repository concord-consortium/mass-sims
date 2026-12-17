import { type Conditions, isCollapsed } from "./erosion";

/**
 * The measuring ruler (I-beam) on the large cross-section drawing, in drawing units of the
 * 285 × 257 canvas (one unit is one CSS pixel at the drawing's natural size).
 *
 * "Stick" is the code's name for the ruler, from the prototype.
 *
 * Ported from the prototype's `STICK_GEOM` and `stickMarkup`. The numbers are first in the
 * prototype art generator's 240 × 200 design grid, then "baked" onto the canvas the way the
 * drawings were: x × 1.185 + 0.3, y × 1.185 + 10. Design values are rounded to 1 decimal before
 * baking, as the generator does, so the ruler lands exactly on the drawings' own red mark.
 */
const DESIGN = {
  /** The rockhead: the top of the measured layer, for both rocks. The ruler hangs from here. */
  ROCK_TOP: 66,
  /** Design px for the whole 20,000 mm the formula spans. */
  SPAN: 116,
  TOTAL_MM: 20000,
  /** The ruler's x, and the half-width of its end ticks. */
  X: 73,
  TICK: 4,
  /** The shortest ruler drawn (design px), so it still reads as a ruler. */
  MIN_LEN: 12,
  /** The ruler's ink and halo widths, and the gap from the halo to the reading. */
  INK: 1.5,
  HALO: 5.5,
  LABEL_GAP: 4,
} as const;

const BAKE = { scale: 1.185, dx: 0.3, dy: 10 } as const;

/**
 * Drawn lengths (design px) for limestone, set by eye. A stop listed here uses its value as is,
 * with no `MIN_LEN` floor. Granite has none: it always uses the formula. Wet limestone year 0 is
 * missing on purpose: the roof has collapsed, so there's no ruler.
 */
const LENGTHS: Record<string, number> = {
  "Limestone|Dry|200000": 69.5,
  "Limestone|Dry|150000": 64,
  "Limestone|Dry|100000": 58,
  "Limestone|Dry|50000": 48,
  "Limestone|Dry|20000": 44.5,
  "Limestone|Dry|10000": 44,
  "Limestone|Dry|5000": 41,
  "Limestone|Dry|2000": 40.5,
  "Limestone|Dry|1000": 40.5,
  "Limestone|Dry|500": 40.5,
  "Limestone|Dry|200": 40.5,
  "Limestone|Dry|100": 40.5,
  "Limestone|Dry|50": 40.5,
  "Limestone|Dry|20": 40.5,
  "Limestone|Dry|10": 40.5,
  "Limestone|Dry|0": 40.5,
  "Limestone|Wet|200000": 69.5,
  "Limestone|Wet|150000": 57.5,
  "Limestone|Wet|100000": 39.5,
  "Limestone|Wet|50000": 21.5,
  "Limestone|Wet|20000": 13,
  "Limestone|Wet|10000": 9.5,
  "Limestone|Wet|5000": 9,
  "Limestone|Wet|2000": 8.5,
  "Limestone|Wet|1000": 8,
  "Limestone|Wet|500": 8,
  "Limestone|Wet|200": 8,
  "Limestone|Wet|100": 8,
  "Limestone|Wet|50": 8,
  "Limestone|Wet|20": 8,
  "Limestone|Wet|10": 8,
};

/** Width of the ruler's dark ink line, as the prototype draws it (read off its red mark). */
export const STICK_INK_WIDTH = 1.778;
// The halo and the reading's offset are scaled from the design values by the same factor as the
// ink width (STICK_INK_WIDTH / DESIGN.INK), multiplied first, as the prototype does.
/** Width of the white halo drawn under the ink. */
export const STICK_HALO_WIDTH = (STICK_INK_WIDTH * DESIGN.HALO) / DESIGN.INK;
/**
 * How far left of the ruler's line the reading's edge sits: past the end ticks, past the halo,
 * and then a gap.
 */
export const STICK_LABEL_OFFSET =
  (STICK_INK_WIDTH * (DESIGN.TICK + DESIGN.HALO / 2 + DESIGN.LABEL_GAP)) / DESIGN.INK;
export const STICK_INK = "#1B1B1B";
export const STICK_HALO = "#FFFFFF";

export interface Stick {
  /** x of the vertical line. */
  x: number;
  /** y of the top tick (the rockhead). The same for every sample. */
  top: number;
  /** y of the bottom tick. */
  bottom: number;
  /** Half the width of each end tick. */
  tick: number;
}

/** Rounds like Python's `%.1f`, which the generator used: `toFixed`, not `Math.round`. */
const round1 = (v: number) => Number(v.toFixed(1));
/** The prototype writes coordinates with 3 decimals. */
const round3 = (v: number) => Number(v.toFixed(3));

/**
 * The ruler for one sample, in canvas units, or `null` when the roof has collapsed. `roof` is the
 * sample's weathered rock in mm.
 */
export function stickFor(conditions: Conditions, years: number, roof: number): Stick | null {
  if (isCollapsed(roof)) return null;
  const set = LENGTHS[`${conditions.rock}|${conditions.moisture}|${years}`];
  const fraction = Math.max(0, Math.min(1, roof / DESIGN.TOTAL_MM));
  const length = set ?? Math.max(fraction * DESIGN.SPAN, DESIGN.MIN_LEN);
  return {
    x: round3(round1(DESIGN.X) * BAKE.scale + BAKE.dx),
    top: round3(round1(DESIGN.ROCK_TOP) * BAKE.scale + BAKE.dy),
    bottom: round3(round1(DESIGN.ROCK_TOP + length) * BAKE.scale + BAKE.dy),
    tick: round3(round1(DESIGN.TICK) * BAKE.scale),
  };
}

/**
 * The ruler's three line segments, `[x1, y1, x2, y2]`, in the prototype's order: the vertical
 * line, then the top tick, then the bottom tick. Draw them with square line ends, the halo pass
 * first and the ink pass second.
 */
export function stickSegments(s: Stick): [number, number, number, number][] {
  const left = round3(s.x - s.tick);
  const right = round3(s.x + s.tick);
  return [
    [s.x, s.top, s.x, s.bottom],
    [left, s.top, right, s.top],
    [left, s.bottom, right, s.bottom],
  ];
}
