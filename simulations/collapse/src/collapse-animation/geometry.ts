/**
 * Measured data for the collapse, in the drawing's own units (the 285 × 257 canvas; about 15
 * units to the meter). Ported unchanged from the prototype's `CSX`.
 */

// ---- the breach ------------------------------------------------------------------------------

/**
 * The four cut edges, measured off the year-0 frame. Each is exactly vertical, so the outermost
 * soil and slab pieces butt against the backdrop with no seam.
 */
export const SOIL_X0 = 77.799;
export const SOIL_X1 = 193.811; // soil the breach takes out
export const SLAB_X0 = 81.354;
export const SLAB_X1 = 191.441; // museum floor it takes out
/** The museum floor's top face and underside. */
export const TOP_Y = 77.545;
export const SLAB_BOT = 82.877;
/** Where the arch lets go first. */
export const CROWN_X = 142.0;
export const CROWN_Y = 87.0;
/** The middle of the breach: things lean here. */
export const MID = 135.8;

// ---- the cars --------------------------------------------------------------------------------

/** A car's box. */
export interface Box {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}

/**
 * Car boxes, measured off the art generator's placement file (`getBBox()` reads 0 when the panel
 * is off-screen). Both boxes are shifted 2 units to match where the generator moved the cars:
 * the left car +2, the right car −2.
 */
export const LEFT_CAR: Readonly<Box> = { x0: 82.6, x1: 113.5, y0: 66.7, y1: 77.0 };
export const RIGHT_CAR: Readonly<Box> = { x0: 169.9, x1: 201.5, y0: 67.1, y1: 77.0 };
/**
 * The middle of the right car's rear wheel print, its pivot with `RIGHT_CAR.y1`. 195, not 197:
 * the wheel moved 2 units left with the car.
 */
export const RIGHT_CAR_WHEEL_X = 195.0;

// ---- the heap --------------------------------------------------------------------------------

/** The cave floor, and what the ends of `LAND` are. */
export const CAVE_FLOOR_Y = 225.7;
/** The canvas x of `LAND[0]`. One sample per unit of x. */
export const LAND_X0 = 60;
/**
 * The top of the breakdown heap per canvas x, from x 60 to 215. This is only the starting value:
 * at mount the engine reads a fresh line off the heap's own outline in the year-0 frame (which
 * has the same length) and then applies `LAND_EDIT`. The table is used only if that outline is
 * missing.
 */
export const LAND: readonly number[] = [
  225.7, 225.7, 225.7, 225.7, 225.7, 225.7, 225.7, 225.7, 225.7, 225.7, 225.7, 225.7, 225.7, 225.7,
  225.7, 225.7, 225.7, 225.7, 225.7, 225.7, 225.7, 225.7, 225.7, 225.7, 225.7, 225.7, 223.3, 223.7,
  225.7, 225.7, 223.8, 223.5, 223.2, 222.1, 221.8, 222, 223.2, 222.7, 219.3, 217.1, 210.9, 208.9,
  202.1, 201.2, 199.7, 198.1, 197.7, 194.9, 193.8, 193, 192.5, 187.5, 186.8, 186.6, 182.6, 182.2,
  181.8, 177, 174.7, 173.9, 173.5, 173.4, 171.8, 171.1, 171.1, 169.8, 168.6, 168.1, 166.9, 162.9,
  161.8, 160.9, 160.7, 160.7, 157.7, 156.4, 155.6, 155.1, 154.9, 154.6, 154.6, 155, 155.8, 156.7,
  159.5, 157.7, 157.4, 157, 156.8, 156.7, 156.7, 156.9, 157.2, 157.9, 158.6, 160.8, 161.4, 164.2,
  164.1, 164.6, 168.8, 168.9, 169.1, 169.6, 175.5, 177.1, 178.5, 179.6, 180.8, 183.7, 182.7, 182.7,
  183.1, 184.3, 187.2, 188.2, 191.4, 192.9, 195.7, 198.5, 199.2, 203.5, 204.1, 205.4, 205.4, 205.3,
  205.6, 206.7, 208.4, 217.9, 220.9, 221.1, 221.9, 221.4, 221.2, 221.3, 223, 223.2, 222.9, 223.1,
  225.7, 225.7, 225.7, 225.7, 225.7, 225.7, 225.7, 225.7, 225.7, 225.7, 225.7, 225.7, 225.7, 225.7,
  225.7, 225.7,
];
/**
 * Hand-set changes to the landing line, applied after it is read off the heap: where the pieces
 * should stop, which is not quite the heap's outline. Each entry is `[canvas x, dy, reach]`,
 * blended in as a raised cosine. A positive dy is downward.
 */
export const LAND_EDIT: readonly (readonly [number, number, number])[] = [
  [136, 1.9, 18],
  [145, 0.0, 18],
  [124, 0.46, 18],
  [113, 0.37, 18],
  [105, 1.49, 18],
  [99, -3.01, 18],
  [174, 1.19, 18],
  [190, -5.31, 18],
  [185, 2.27, 18],
  [178, -1.41, 18],
];

// ---- the breach walls ------------------------------------------------------------------------

/** The y of `WXL[0]` and `WXR[0]`, and the step between samples. */
export const WY0 = 77;
export const WSTEP = 1;
/**
 * The left and right breach walls: x at every unit of y from 77 down to 228, read off the year-0
 * hole. A piece that touches a wall is turned by the lean it touched.
 */
export const WXL: readonly number[] = [
  78.078, 79.454, 80.156, 80.848, 81.197, 81.07, 80.515, 78.144, 77.452, 77.203, 77.353, 77.532,
  77.7, 78.0, 78.2, 78.5, 78.7, 78.9, 79.2, 79.3, 79.3, 79.3, 79.3, 79.3, 79.3, 79.3, 79.3, 79.0,
  78.6, 78.2, 78.0, 78.0, 78.0, 78.0, 78.0, 78.0, 77.939, 77.859, 78.303, 79.227, 80.411, 81.333,
  82.362, 82.727, 82.717, 82.405, 82.3, 82.751, 83.243, 83.427, 83.656, 84.0, 83.8, 83.7, 83.6,
  83.4, 83.3, 83.2, 83.2, 83.1, 83.0, 83.2, 83.4, 83.7, 84.0, 84.3, 84.6, 84.9, 85.2, 85.4, 85.7,
  85.9, 85.6, 85.2, 84.8, 84.4, 83.7, 82.9, 82.1, 81.1, 80.2, 79.2, 78.7, 78.7, 78.7, 78.7, 78.7,
  78.6, 78.6, 78.5, 78.5, 78.4, 78.4, 78.4, 78.3, 78.2, 78.1, 78.0, 77.9, 77.8, 77.7, 77.6, 77.6,
  77.6, 77.5, 77.5, 77.5, 77.538, 77.536, 77.658, 77.757, 77.694, 77.757, 77.758, 77.636, 77.638,
  77.7, 77.8, 77.8, 77.9, 78.0, 78.1, 78.3, 78.6, 78.8, 79.1, 79.3, 79.6, 80.0, 80.6, 81.2, 81.8,
  82.2, 82.5, 82.8, 83.2, 83.5, 83.8, 83.9, 84.1, 84.3, 84.4, 84.5, 84.6, 84.8, 84.9, 85.0, 85.1,
  85.1, 85.2, 85.2, 85.2,
];
export const WXR: readonly number[] = [
  204.37, 192.601, 191.384, 189.775, 188.366, 187.933, 188.618, 190.136, 192.123, 193.862, 194.789,
  194.724, 194.328, 194.007, 193.869, 193.705, 193.454, 193.35, 193.3, 193.3, 193.3, 193.3, 193.3,
  193.3, 193.3, 194.1, 204.2, 204.6, 205.0, 205.3, 205.3, 205.3, 205.3, 205.3, 205.3, 205.3, 205.3,
  204.7, 204.1, 203.5, 203.0, 202.8, 202.6, 202.5, 202.3, 202.1, 202.0, 201.8, 201.8, 201.8, 201.8,
  201.8, 201.8, 201.8, 201.8, 201.8, 201.6, 201.4, 201.2, 201.1, 201.2, 201.3, 201.4, 201.5, 201.6,
  201.8, 201.9, 201.9, 201.7, 201.4, 201.1, 200.8, 200.6, 200.4, 200.3, 200.1, 199.858, 199.528,
  199.535, 199.507, 199.495, 199.438, 199.563, 199.808, 200.157, 200.552, 200.861, 201.266, 201.614,
  201.993, 202.31, 202.7, 203.0, 203.4, 203.7, 204.0, 203.8, 203.6, 203.4, 203.4, 203.6, 203.9,
  204.2, 204.5, 204.6, 204.2, 203.8, 203.3, 202.9, 202.5, 202.1, 201.7, 201.5, 201.3, 201.1, 200.9,
  200.7, 200.8, 200.8, 200.9, 201.0, 201.0, 201.1, 201.1, 201.1, 201.1, 201.2, 201.2, 201.2, 201.3,
  201.3, 201.3, 201.3, 201.3, 201.2, 201.2, 201.1, 201.1, 201.0, 201.0, 200.9, 200.9, 200.8, 200.8,
  200.7, 200.7, 200.8, 200.9, 201.0, 201.1, 201.2, 201.2,
];

// ---- cutting the pieces ----------------------------------------------------------------------

/**
 * Every piece is cut this far wide of where it ends, so neighbors overlap. Two clipped shapes
 * that only touch leave a hairline of backdrop showing between them.
 */
export const LAP = 0.7;
/**
 * The outermost slab edges overlap more. The floor that stays ends on a jagged face, which can
 * sit up to about 3 units behind the cut line; the falling slab must cover that gap.
 */
export const SLAB_LAP_OUT = 5.0;
/**
 * Where slab08's body is cut on the right. The drawn floor end moved 7.7 units right, but
 * slab08's body stays where it was so its fall doesn't change.
 */
export const SLAB08_BODY_R = 192.141;

// ---- colors read off the art -----------------------------------------------------------------

/** The fills of the specks inside the roof blocks. */
export const CLAST: Readonly<Record<string, 1>> = { "#8B7F6B": 1, "#A89C88": 1, "#F1E8D6": 1 };
/**
 * The outline a block takes on when it lets go, the same as the heap's stones: this color, at a
 * width from 0.22 to 0.66 for a block size from 1.15 to 6.60. Nothing is outlined before it falls,
 * so the opening frame is unchanged.
 */
export const INK = "#5A5146";
export const INK_R: readonly [number, number] = [1.15, 6.6];
export const INK_W: readonly [number, number] = [0.22, 0.66];
/** The dark brown between the stones (the mortar). */
export const MORTAR = "#5A5146";

// ---- reading the tables ----------------------------------------------------------------------

/** Linear interpolation into `arr` at a fractional index, held at the ends. */
export function lerpAt(arr: readonly number[], i: number): number {
  if (i <= 0) return arr[0];
  if (i >= arr.length - 1) return arr[arr.length - 1];
  const j = Math.floor(i);
  return arr[j] + (arr[j + 1] - arr[j]) * (i - j);
}

/** The x of the left breach wall at height y. */
export function wallL(y: number): number {
  return lerpAt(WXL, (y - WY0) / WSTEP);
}

/** The x of the right breach wall at height y. */
export function wallR(y: number): number {
  return lerpAt(WXR, (y - WY0) / WSTEP);
}
