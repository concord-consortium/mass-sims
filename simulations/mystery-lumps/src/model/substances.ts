export type SubstanceId = "shell-rock" | "sea-salt" | "palm-oil" | "paraffin";
export type LumpId = "W" | "X" | "Y" | "Z";

export const LUMP_IDS = ["W", "X", "Y", "Z"] as const satisfies readonly LumpId[];

/**
 * The same four lumps for every student, so a class can say "lump X" and mean one thing.
 * Within each look-alike pair the order is scrambled, so it gives nothing away.
 */
export const LUMP_ASSIGNMENT: Record<LumpId, SubstanceId> = {
  W: "paraffin",
  X: "sea-salt",
  Y: "palm-oil",
  Z: "shell-rock",
};

/** g/cm³. Shell rock is mostly calcium carbonate. */
const DENSITY: Record<SubstanceId, number> = {
  paraffin: 0.9,
  "sea-salt": 2.17,
  "palm-oil": 0.89,
  "shell-rock": 2.7,
};

/**
 * cm³, each roughly a 5–7 × 3 × 2 cm piece. The sizes differ on purpose: with equal volumes the
 * starting mass alone would rank the densities and split each look-alike pair for free.
 * Mass only becomes evidence when it changes.
 */
const VOLUME: Record<LumpId, number> = { W: 38, X: 31, Y: 40, Z: 36 };

/** Grams, to the scale's 0.1 g. */
export function startingMass(lump: LumpId): number {
  return Math.round(DENSITY[LUMP_ASSIGNMENT[lump]] * VOLUME[lump] * 10) / 10;
}
