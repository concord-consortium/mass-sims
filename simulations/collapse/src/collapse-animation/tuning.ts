/**
 * The collapse's physics and timing constants, ported unchanged from the prototype's `CSX`. Tuning
 * is finished: change these only from new prototype fixtures. Distances are in drawing units (one
 * unit is one screen pixel at the drawing's natural size), times in seconds.
 *
 * The constants for the three release phases live in `phases.ts`.
 */

// ---- the clock -------------------------------------------------------------------------------

/**
 * Gravity, 1.6 × true gravity at this scale (true would be 149). At true gravity the sequence
 * reads as slow motion.
 */
export const G = 240;
/** The fixed physics step. A fixed step makes every replay the same at any refresh rate. */
export const STEP = 1 / 120;
/** The most time one animation frame catches up. */
export const MAXCATCH = 0.1;
/** The hold showing year 10 before anything falls. */
export const HOLD = 0.5;
/** The random number seed, the same on every play. */
export const SEED = 0x5ca7e;
/** Speed below which a piece counts as still, and the time by which everything is calm. */
export const STILL = 1.2;
export const CALM = 12.5;

// ---- how pieces move -------------------------------------------------------------------------

export const BOUNCE = 0.22;
export const SLIDE = 0.55;
export const ROLL = 0.55;
export const SETTLE = 7.0;
export const DRAG = 0.975;
/** How much of a rolling stone's travel turns into rotation. 1 is rolling without slipping. */
export const ROLL_SPIN = 1.0;
/**
 * Spin from an impact, the drive of a stone that is rolling, and the speed below which it stops.
 */
export const ROLL_HIT = 0.85;
export const ROLL_GO = 2.6;
export const ROLL_STOP = 2.2;
/** The steepest slope a piece will sit on, times its grip. */
export const REPOSE = 0.3;
/** How much a piece fights being moved along the ground, which is what reads as weight. */
export const GRIP_SLAB = 5.5;
export const GRIP_CAR = 2.6;
export const GRIP_ROCK = 1.6;
/** How much sideways speed a contact with settled rubble takes away, per material. */
export const SLIP_SLAB = 0.6;
export const SLIP_CAR = 0.572;
export const SLIP_ROCK = 0.462;
/** A stone's angle of repose (0.58 is about 30 degrees). */
export const HOLD_ROCK = 0.58;
/** Two stones that rolled too far after landing, by block index (the rockNN name). */
export const HOLD_STILLER: Readonly<Record<number, number>> = { 7: 0.9, 20: 0.9 };
/** How much of an impact turns into travel along the slope, and the most it can be. */
export const KICK = 0.22;
export const KICK_MAX = 16;
/** How much sooner a piece stops on ground it can hold. */
export const LATCH = 2;
/** How hard pieces knock each other in the air, and how much a wall gives back. */
export const KNOCK = 0.26;
export const WALL_E = 0.35;

// ---- stones handled by name ------------------------------------------------------------------
// Block indices are release order, crown first, the same as the rockNN names. Rules applied to
// every stone made the heap look arranged instead of collapsed, so these are named stones.

/** Two stones that land across the step at the heap's toe: the lower end wins. */
export const SETTLE_LOW: readonly number[] = [16, 20];
/** rock00 beds into the heap this far instead of perching. */
export const SETTLE_BED: Readonly<Record<number, number>> = { 0: 4 };
/** Two stones that must be slow overall (below `SETTLE_V`) before a touch can stop them. */
export const SETTLE_SLOW: readonly number[] = [21, 23];
export const SETTLE_V = 11;
/** Moved behind the other stones when it lets go. */
export const ROCK_BACK: readonly number[] = [31];

// ---- what passes in front of what ------------------------------------------------------------

/** Clear of the breach path's underside (y 90.5) by a soil blob's radius. */
export const SOIL_BACK_Y = 93;
/** The share of the soil that stays in front of the heap. */
export const SOIL_FRONT = 0.35;
/** The share of the falling stones that pass in front of the soil. */
export const ROCK_FRONT = 0.3;
/** A block's top must be below this (clear of the soil wall) before it can swap. */
export const ROCK_FRONT_Y = 94;

// ---- the groan -------------------------------------------------------------------------------
// The floor, its soil, the car on it and the last course of roof under it "groan" a few degrees
// down about the floor's top-left corner, as one body, then there's a beat, then they fall. The
// groan is a jolt, not an easy rotation.

/** How far it turns, in degrees, and slab04's own amount (it's short, so it needs more). */
export const GROAN_DEG = 3.0;
export const SLAB4_DEG = 5.0;
/** The drop's length, which makes it a jolt. */
export const GROAN_DROP = 0.13;
/**
 * The shudder after it catches: size (share of the angle), how fast it dies, how fast it
 * shakes.
 */
export const GROAN_RING = 0.16;
export const GROAN_DAMP = 15;
export const GROAN_W = 44;
/** Drop plus shudder, and then the beat before it lets go. */
export const GROAN_DUR = 0.38;
export const GROAN_HOLD = 0.15;
/** The car's own rock on top of the floor's turn: degrees, how fast it dies, how fast it shakes. */
export const CAR_JOLT = 1.1;
export const CAR_JOLT_DAMP = 11;
export const CAR_JOLT_W = 30;
/** rock00 is shaken out partway through the drop. */
export const JOLT_LAG = -0.07;

// ---- release timing --------------------------------------------------------------------------

/** Between stones of the groaning raft, and between slabs. */
export const GROAN_STEP = 0.11;
export const SLAB_STEP = 0.09;
/** slab04 to slab08, seconds after phase 3's floor goes. */
export const SLAB3_OFF: readonly number[] = [0, 0.12, 0.28, 0.44, 0.6];
/** Nudges by slab number. */
export const SLAB2_ADJ: readonly number[] = [0, 0, -0.34, -0.31];
/**
 * Where phase 3's floor sits from its computed time. Negative: the floor comes down through the
 * last of the roof course.
 */
export const FLOOR3_HOLD = -0.58;
/** Soil goes this long after the stone holding it up. Only a roof stone (top above y 93) counts. */
export const SOIL_LAG = 0.1;
export const SOIL_ROOF_Y = 93;
/** The floor goes this long after the soil, once this share of the soil has gone. */
export const SLAB_LAG = 0.1;
export const DIRT_Q = 0.55;
/** The beat after the last stone of a phase. */
export const STONE_LAG = 0.08;

// ---- walls -----------------------------------------------------------------------------------

/** The most a car is pushed off a wall in one frame, and a slab's own (larger) rate. */
export const CONTAIN_STEP = 0.6;
export const SLAB_SLIDE = 0.12;
/** How much of its box a car offers to the walls. */
export const CAR_WALL = 0.7;
/** How fast a car slides out from under the lip. */
export const CLEAR_VX = 14;

// ---- the cars --------------------------------------------------------------------------------

/**
 * A car that lands the right way up gets one small hop of this height, and loses this share of
 * its sideways speed.
 */
export const CAR_HOP = 2.0;
export const CAR_LAND_SLIDE = 0.0;
/** How far from flat (degrees) a car may arrive and still land flat instead of hinging. */
export const CAR_FLAT_DEG = 14;
/** The left car's sideways speed as it leaves the lip. */
export const LEFT_CAR_VX = 0;
/** How far above the drawn heap a car may rest. */
export const CAR_CAP = 21;
/**
 * How hard a car that lands on its nose topples about the planted corner (a torque, not a time),
 * and its drag.
 */
export const TOPPLE = 1458;
export const TOPPLE_DRAG = 0.992;
/** The right car's planted corner sits this far below the rubble line. */
export const CAR_PLANT_DROP = 4;
/** The left car stops at the touch, and the rest of its drop is played over this time. */
export const CAR_FALL_MS = 0.08;
/** Then it presses this far into the rubble at this rate (units/s). */
export const CAR_BED = 0.1;
export const CAR_BED_V = 2.0;
/**
 * The right car is held still, takes up a set angle, holds, then goes. Times in s, angle in
 * degrees.
 */
export const RIGHT_CAR_HOLD_T0 = 7.58;
export const RIGHT_CAR_HOLD_TIP = 0.04;
export const RIGHT_CAR_HOLD_GO = 7.74;
export const RIGHT_CAR_HOLD_A = -6.981;

// ---- what a car's landing does to the rubble -------------------------------------------------

/**
 * The right car's nose knocks the rubble around it, and its back wheel the one or two stones
 * under it: radius, back radius, spin kick, sink distance, sink rate.
 */
export const JOLT_R = 38;
export const JOLT_BACK_R = 9;
export const JOLT_VA = 420;
export const JOLT_SINK = 4;
export const SINK_V = 9;
/** Per-car boosts and exclusions, by car (left or right) and block index. */
export const JOLT_MORE: Readonly<Record<string, Readonly<Record<number, number>>>> = {
  left: { 0: 1.8 },
};
export const JOLT_NONE: Readonly<Record<string, Readonly<Record<number, true>>>> = {
  right: { 0: true },
};
/**
 * The left car's landing: radius and strength, then a uniform sink for every piece under it,
 * paid out at a rate (units/s).
 */
export const CAR_LAND_JOLT_R = 30;
export const CAR_LAND_JOLT_K = 1.8;
export const CAR_LAND_SINK = 4;
export const CAR_LAND_SINK_V = 34;

// ---- dust ------------------------------------------------------------------------------------

/** Colors: rock (the cars throw this too) and concrete. */
export const DUST_ROCK = "#CBBB9B";
export const DUST_SLAB = "#C6C2BA";
/** Impact speed for ground dust: the first solid hit, not the rebounds. */
export const DUST_MIN = 45;
/** What lifts a rising puff, against gravity's 16 for the rest. */
export const DUST_LIFT = 1.5;
/** Size and count scales for the nose-first hit, and for the back settling. */
export const DUST_NOSE = 1.8;
export const DUST_NOSE_N = 1.5;
export const DUST_BACK = 0.75;
export const DUST_BACK_N = 0.7;
/** The left car's puff goes up this long before the touch, this far below it. */
export const CAR_LAND_LEAD = 0.02;
export const CAR_LAND_DUST_DY = 3;
/**
 * The car's second arrival makes two smaller puffs, either side along the car's own axis, at
 * this share of its half-length. 0 for `CAR_BED_DUST` turns them off.
 */
export const CAR_BED_DUST = 1;
export const CAR_BED_DUST_SPREAD = 0.5;
/** Hand nudges on the left car's three puffs: the primary, left and right. */
export const CAR_DUST_OFF = {
  d1x: -4.0,
  d1y: 5.0,
  dLx: -3.9,
  dLy: 2.3,
  dRx: -0.3,
  dRy: 2.9,
} as const;
/** The same for the right car's pair. All zero. */
export const CAR_DUST_OFF_RIGHT = { dLx: 0, dLy: 0, dRx: 0, dRy: 0 } as const;
/**
 * The puff pair from a stone the car beds down, at the back: size and count of each, how far
 * below the stone's lowest corner, and the second one's offset and spread.
 */
export const JOLT_PUFF1 = 0.85;
export const JOLT_PUFF1_N = 0.75;
export const JOLT_PUFF_DY = 5;
export const JOLT_PUFF2 = 0.7;
export const JOLT_PUFF2_N = 0.65;
export const JOLT_PUFF_DX2 = 10;
export const JOLT_PUFF_DY2 = 0;
export const JOLT_PUFF_SPREAD2 = 0.5;
/** The back wheel's puff sits this far left of the wheel print. */
export const BACK_PUFF_DX = -3;
/** Sideways speed a car needs for a wall to raise dust, and where that puff sits. */
export const DUST_WALL = 18;
export const DUST_WALL_X = 1.5;
export const DUST_WALL_Y = 5.0;
/**
 * A falling stone's wall dust: the sideways speed for a strike, the downward speed for a graze.
 */
export const DUST_WALL_ROCK = 20;
export const DUST_WALL_GRAZE = 70;
/** Size and count scales for a strike, and for a graze. */
export const WALL_PUFF = 1.0;
export const WALL_PUFF_N = 0.9;
export const WALL_GRAZE = 0.7;
export const WALL_GRAZE_N = 0.6;
/** A stone that leaves the wall for this long and comes back has touched it twice. */
export const WALL_AGAIN = 0.05;

// ---- mortar and grains -----------------------------------------------------------------------
// The dark brown between the stones falls as small particles or clumps.

/** Grains per block, their radius range, and how far out they start. */
export const GRAIN_PER = 5;
export const GRAIN_R: readonly [number, number] = [0.45, 1.5];
export const GRAIN_OUT = 0.8;
/** How long a cell of mortar takes to crumble, and the shorter time in phase 1. */
export const SHELL_FADE = 0.42;
export const PH1_SHELL_FADE = 0.22;
/** The mortar grid step, and a grain's radius (it must beat half the step's diagonal, 1.20). */
export const MG_S = 1.7;
export const MG_R = 2.0;
/** A mortar grain shrinks to this share when it lets go, so the brown doesn't multiply. */
export const MG_SHRINK = 0.6;
/** When a grain goes, against its own stone. */
export const MG_LEAD = 0.0;
/** How far the cave's blocks stand out from the hole's outline, below this depth. */
export const GRAIN_WALL_PAD = 2.5;
export const WALL_PAD_Y = 132;
/** What a grain keeps when it lands: upward speed, sideways speed, and the speed to hop once. */
export const GRAIN_HOP = 0.06;
export const GRAIN_SKID = 0.3;
export const GRAIN_HOP_V = 3.2;
