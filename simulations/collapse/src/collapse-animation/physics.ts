/**
 * How the pieces move. Each tick moves time on by one fixed `STEP`: every body and grain takes a
 * step, then bodies that touch push each other apart, then any body outside the cave walls is put
 * back inside.
 *
 * The bodies don't collide as real shapes. A body lands on a line: the heap's outline (`land`),
 * raised where other bodies have come to rest under it (`restSup`).
 */
import { INK, LAND_X0, lerpAt, SLAB_BOT, TOP_Y, wallL, wallR } from "./geometry";
import { groan } from "./phases";
import { type Body, type Grain, n2, type Puff } from "./pieces";
import {
  BOUNCE,
  CAR_BED,
  CAR_BED_DUST,
  CAR_BED_DUST_SPREAD,
  CAR_BED_V,
  CAR_CAP,
  CAR_DUST_OFF,
  CAR_DUST_OFF_RIGHT,
  CAR_FALL_MS,
  CAR_FLAT_DEG,
  CAR_HOP,
  CAR_LAND_DUST_DY,
  CAR_LAND_JOLT_K,
  CAR_LAND_JOLT_R,
  CAR_LAND_LEAD,
  CAR_LAND_SINK,
  CAR_LAND_SINK_V,
  CAR_LAND_SLIDE,
  CAR_PLANT_DROP,
  CAR_WALL,
  CLEAR_VX,
  CONTAIN_STEP,
  DRAG,
  DUST_BACK,
  DUST_BACK_N,
  DUST_LIFT,
  DUST_MIN,
  DUST_NOSE,
  DUST_NOSE_N,
  DUST_WALL,
  DUST_WALL_GRAZE,
  DUST_WALL_ROCK,
  DUST_WALL_X,
  DUST_WALL_Y,
  G,
  GRAIN_HOP,
  GRAIN_HOP_V,
  GRAIN_SKID,
  GRAIN_WALL_PAD,
  JOLT_BACK_R,
  JOLT_MORE,
  JOLT_NONE,
  JOLT_PUFF_DX2,
  JOLT_PUFF_DY,
  JOLT_PUFF_DY2,
  JOLT_PUFF_SPREAD2,
  JOLT_PUFF1,
  JOLT_PUFF1_N,
  JOLT_PUFF2,
  JOLT_PUFF2_N,
  JOLT_R,
  JOLT_SINK,
  JOLT_VA,
  KICK,
  KICK_MAX,
  KNOCK,
  LATCH,
  RIGHT_CAR_HOLD_A,
  RIGHT_CAR_HOLD_GO,
  RIGHT_CAR_HOLD_T0,
  RIGHT_CAR_HOLD_TIP,
  ROCK_FRONT_Y,
  ROLL,
  ROLL_GO,
  ROLL_HIT,
  ROLL_SPIN,
  ROLL_STOP,
  SETTLE,
  SETTLE_V,
  SINK_V,
  SLIDE,
  SOIL_BACK_Y,
  STEP,
  STILL,
  TOPPLE,
  TOPPLE_DRAG,
  WALL_AGAIN,
  WALL_E,
  WALL_GRAZE,
  WALL_GRAZE_N,
  WALL_PAD_Y,
  WALL_PUFF,
  WALL_PUFF_N,
} from "./tuning";

/** Starts a cloud of dust. `big` scales the size, `more` the count, `spread` the width. */
export type PuffFn = (
  x: number,
  y: number,
  speed: number,
  tone: string,
  mass: number,
  big?: number,
  more?: number,
  spread?: number,
) => void;

/** Everything one run of the collapse needs. */
export interface State {
  bodies: Body[];
  grains: Grain[];
  puffs: Puff[];
  /** The time into the run, in seconds. */
  t: number;
  /** The next dust circle to use from the pool. */
  next: number;
  /** The random numbers for the dust, from the same seed on every play. */
  rnd: () => number;
  puff: PuffFn;
  /** The landing line for this mount (see `readLand`). */
  land: number[];
  /** When the groan starts. */
  groanT: number;
}

/**
 * The most a resting piece can be lifted above the heap by pieces under it. A higher support is
 * ignored: the piece falls past it. More than this leaves pieces resting on one corner with air
 * under the rest. A car may stand higher (`CAR_CAP`), on the rubble that has already landed.
 */
const CAP = 5.0;
/** The steepest a piece may rest, in degrees. */
const MAX_TILT = 42;

const DEG = Math.PI / 180;

function landY(S: State, x: number) {
  return lerpAt(S.land, x - LAND_X0);
}
function landSlope(S: State, x: number) {
  return (landY(S, x + 2) - landY(S, x - 2)) / 4;
}

/** Half the body's height, turned by its angle. */
function lowOf(b: Body) {
  const r = b.a * DEG;
  return b.hh * Math.abs(Math.cos(r)) + b.hw * Math.abs(Math.sin(r));
}
/** Half the body's width, turned by its angle. */
function sideOf(b: Body) {
  const r = b.a * DEG;
  return b.hw * Math.abs(Math.cos(r)) + b.hh * Math.abs(Math.sin(r));
}

/** Whether the right car has gone over its pivot and is still falling. */
function carFalling(b: Body) {
  return !!b.ease && b.held != null && !b.rest && b.plantX == null;
}

/**
 * The left and right walls a body must stay between: the tightest walls anywhere down its height.
 * A falling right car uses the walls at its own center instead.
 */
function wallsFor(b: Body): [number, number] {
  if (carFalling(b)) {
    const ye = Math.max(78, Math.min(227, b.cy + b.y));
    return [wallL(ye), wallR(ye)];
  }
  const hy = lowOf(b);
  const yc = b.cy + b.y;
  const a = Math.max(78, yc - hy);
  const c = Math.min(227, yc + hy);
  const m = (a + c) / 2;
  return [Math.max(wallL(a), wallL(m), wallL(c)), Math.min(wallR(a), wallR(m), wallR(c))];
}

/**
 * Puts a body back between the walls. The right car is moved at most `CONTAIN_STEP` a step, so it
 * slides in instead of jumping. Floor slabs are not moved here (see `step`). Returns true if the
 * body moved.
 */
function contain(b: Body) {
  if (b.t0 > 1e9) return false;
  if (b.floorPiece) return false;
  const w = wallsFor(b);
  const hx = sideOf(b);
  const X = b.cx + b.x;
  let d = 0;
  if (X - hx < w[0]) d = w[0] - (X - hx);
  else if (X + hx > w[1]) d = -(X + hx - w[1]);
  if (!d) return false;
  if (b.ease) d = Math.max(-CONTAIN_STEP, Math.min(CONTAIN_STEP, d));
  b.x += d;
  return true;
}

/** The top of a resting body at x (its highest edge crossing there), or null past its ends. */
function topAt(r: Body, x: number) {
  const rad = r.a * DEG;
  const cs = Math.cos(rad);
  const sn = Math.sin(rad);
  const ox = r.cx + r.x;
  const oy = r.cy + r.y;
  const p: [number, number][] = [];
  for (let k = 0; k < 4; k++) {
    const sx = k === 0 || k === 3 ? -r.hw : r.hw;
    const sy = k < 2 ? -r.hh : r.hh;
    p.push([ox + sx * cs - sy * sn, oy + sx * sn + sy * cs]);
  }
  let best: number | null = null;
  for (let k = 0; k < 4; k++) {
    const a = p[k];
    const c = p[(k + 1) % 4];
    if ((a[0] - x) * (c[0] - x) > 0) continue; // doesn't cross x
    const t = c[0] === a[0] ? 0 : (x - a[0]) / (c[0] - a[0]);
    const y = a[1] + (c[1] - a[1]) * t;
    if (best === null || y < best) best = y; // smaller y is higher
  }
  return best;
}

/**
 * The line a body would rest on with its center at xc: the height (`y`) and angle (`a`) of the
 * line through the ground under its two ends. The ground is the heap, or a resting body on it no
 * more than `CAP` higher.
 */
function restSup(S: State, b: Body, xc: number): { y: number; a: number } {
  const hw = sideOf(b) * 0.9;
  const xs = [xc - hw, xc + hw];
  const ys = [0, 0];
  const cap = b.car ? CAR_CAP : CAP;
  for (let i = 0; i < 2; i++) {
    let y = landY(S, xs[i]);
    const floor = y - cap;
    for (const r of S.bodies) {
      if (r === b || !r.rest) continue;
      if (Math.abs(r.cx + r.x - xs[i]) > sideOf(r)) continue;
      const top = topAt(r, xs[i]);
      if (top === null) continue;
      if (top < y && top >= floor) y = top; // smaller y is higher up
    }
    ys[i] = y;
  }
  // A body can be set to meet the ground a little early.
  if (b.lift) {
    ys[0] -= b.lift;
    ys[1] -= b.lift;
  }
  // A few stones rest on the lower end instead of tilting.
  if (b.low && Math.abs(ys[1] - ys[0]) > 2) {
    return { y: Math.max(ys[0], ys[1]), a: 0 }; // larger y is further down
  }
  const tilt = (Math.atan2(ys[1] - ys[0], 2 * hw) * 180) / Math.PI;
  return { y: (ys[0] + ys[1]) / 2, a: Math.max(-MAX_TILT, Math.min(MAX_TILT, tilt)) };
}

/** The body's lowest corner. */
function lowCorner(b: Body): [number, number] {
  const r = b.a * DEG;
  const cs = Math.cos(r);
  const sn = Math.sin(r);
  const cx = b.cx + b.x;
  const cy = b.cy + b.y;
  let best: [number, number] | null = null;
  for (let i = -1; i <= 1; i += 2) {
    for (let j = -1; j <= 1; j += 2) {
      const dx = i * b.hw;
      const dy = j * b.hh;
      const px = cx + dx * cs - dy * sn;
      const py = cy + dx * sn + dy * cs;
      if (!best || py > best[1]) best = [px, py];
    }
  }
  return best as [number, number];
}

/**
 * What a car does to the resting stones near (jx, jy), within radius R: it rocks them away and
 * beds them down. With `snap`, they all bed down by the same amount, quickly, and don't rock.
 * With `dusty`, a stone that beds down far enough puffs dust.
 */
function shake(
  S: State,
  b: Body,
  jx: number,
  jy: number,
  R: number,
  k: number,
  dusty?: boolean,
  snap?: boolean,
) {
  const none = b.who ? JOLT_NONE[b.who] : undefined;
  const more = b.who ? JOLT_MORE[b.who] : undefined;
  for (let i = 0; i < S.bodies.length; i++) {
    const o = S.bodies[i];
    if (o === b || o.car || !o.rest) continue;
    const ox = o.cx + o.x;
    const oy = o.cy + o.y;
    const jd = Math.hypot(ox - jx, oy - jy);
    if (jd > R) continue;
    // i is the body's index, which for the 32 blocks is the block's number.
    if (none?.[i]) continue;
    const jf = (1 - jd / R) * k * (more?.[i] || 1);
    const jdir = ox < jx ? -1 : 1;
    let add: number;
    if (snap) {
      add = CAR_LAND_SINK;
      // A stone may be marked as resting before it has worked out its support line.
      if (o.supY == null) {
        const fs = restSup(S, o, o.cx + o.x);
        o.supY = fs.y;
        o.aRest = fs.a;
      }
      o.carSink = (o.carSink || 0) + add;
    } else {
      o.va += (JOLT_VA * jf * jdir) / o.grip; // rocked away from it
      add = (JOLT_SINK * jf) / o.grip;
      o.sink = (o.sink || 0) + add; // and bedded down
    }
    if (dusty && add > 0.5) {
      const lc = lowCorner(o);
      S.puff(lc[0], lc[1] + JOLT_PUFF_DY, DUST_MIN, o.dust, o.mass, JOLT_PUFF1, JOLT_PUFF1_N);
      S.puff(
        lc[0] + JOLT_PUFF_DX2,
        lc[1] + JOLT_PUFF_DY2,
        DUST_MIN,
        o.dust,
        o.mass,
        JOLT_PUFF2,
        JOLT_PUFF2_N,
        JOLT_PUFF_SPREAD2,
      );
    }
  }
}

/**
 * The angle a body settles to. A car that can land on its roof and has turned past vertical
 * settles upside down and level.
 */
function restTarget(b: Body) {
  if (!b.canRoof) return b.aRest;
  const k = Math.round((b.a - b.aRest) / 180);
  if (!k) return b.aRest;
  return Math.round(b.a / 180) * 180;
}

/** The two puffs where a car's body beds down, left one first. */
function bedPuffs(
  S: State,
  b: Body,
  x: number,
  y: number,
  speed: number,
  off: { dLx: number; dLy: number; dRx: number; dRy: number },
) {
  const r = b.a * DEG;
  const s = CAR_BED_DUST_SPREAD * b.hw;
  const sx = s * Math.cos(r);
  const sy = s * Math.sin(r);
  let p = [
    [x - sx, y - sy],
    [x + sx, y + sy],
  ];
  if (p[0][0] > p[1][0]) p = [p[1], p[0]];
  S.puff(p[0][0] + off.dLx, p[0][1] + off.dLy, speed * CAR_BED_DUST, b.dust, b.mass, 1, 1, 1);
  S.puff(p[1][0] + off.dRx, p[1][1] + off.dRy, speed * CAR_BED_DUST, b.dust, b.mass, 1, 1, 1);
}

/**
 * A car falls over about the corner it planted, under its own weight, until it reaches the angle
 * it rests at. The turning force is strongest when it stands on its nose.
 */
function topple(b: Body, dt: number, S: State) {
  const u0 = b.cy + b.y + lowOf(b); // where its lowest point is now
  const va0 = b.va;
  const diff = restTarget(b) - b.a;
  const dir = diff > 0 ? 1 : -1;
  b.va += dir * TOPPLE * Math.abs(Math.sin(diff * DEG)) * dt;
  b.va *= TOPPLE_DRAG;
  let da = b.va * dt;
  if (Math.abs(da) >= Math.abs(diff)) {
    da = diff;
    b.va = 0;
  }
  const plantX = b.plantX as number;
  const rad = da * DEG;
  const cs = Math.cos(rad);
  const sn = Math.sin(rad);
  const cx = b.cx + b.x;
  const cy = b.cy + b.y;
  const ox = cx - plantX;
  const oy = cy - b.plantY;
  const nx = plantX + ox * cs - oy * sn;
  const ny = b.plantY + ox * sn + oy * cs;
  b.x += nx - cx;
  b.y += ny - cy;
  b.a += da;
  const u1 = b.cy + b.y + lowOf(b);
  b.topDrop = (b.topDrop || 0) + Math.max(0, u1 - u0);
  if (b.va === 0 || (b.topDrop > 0.5 && u1 <= u0 + 0.001)) {
    if (b.car) {
      // Dust where the back comes down: at the rear wheel for the right car.
      let bc = lowCorner(b);
      if (b.backAt != null) {
        const br = b.a * DEG;
        const bcs = Math.cos(br);
        const bsn = Math.sin(br);
        bc = [b.cx + b.x + b.backAt * bcs - b.hh * bsn, b.cy + b.y + b.backAt * bsn + b.hh * bcs];
      }
      S.puff(
        bc[0] + (b.backPuffDx || 0),
        bc[1],
        DUST_MIN,
        b.dust,
        b.mass,
        b.backBig || DUST_BACK,
        b.backMore || DUST_BACK_N,
      );
      if (b.jolt) shake(S, b, bc[0], bc[1], JOLT_BACK_R, 2, true);
    }
    if (b.car && !b.bedPuffed && CAR_BED_DUST > 0 && b.plantX != null) {
      b.bedPuffed = true;
      const rr = b.a * DEG;
      const rs = CAR_BED_DUST_SPREAD * b.hw;
      const rsx = rs * Math.cos(rr);
      const rsy = rs * Math.sin(rr);
      const rcx = b.cx + b.x;
      const rcy = b.cy + b.y;
      const rw = Math.abs(va0) * DEG;
      let rp = [
        [rcx - rsx, rcy - rsy],
        [rcx + rsx, rcy + rsy],
      ];
      if (rp[0][0] > rp[1][0]) rp = [rp[1], rp[0]]; // left first
      const offs = [
        [CAR_DUST_OFF_RIGHT.dLx, CAR_DUST_OFF_RIGHT.dLy],
        [CAR_DUST_OFF_RIGHT.dRx, CAR_DUST_OFF_RIGHT.dRy],
      ];
      for (let i = 0; i < 2; i++) {
        const qx = rp[i][0];
        const qy = rp[i][1];
        const sp = rw * Math.hypot(qx - plantX, qy - b.plantY);
        S.puff(
          qx + offs[i][0],
          restSup(S, b, qx).y + CAR_LAND_DUST_DY + offs[i][1],
          sp * CAR_BED_DUST,
          b.dust,
          b.mass,
          1,
          1,
          1,
        );
      }
    }
    b.rest = true;
    b.plantX = null;
    b.vx = b.vy = b.va = 0;
    b.topDrop = 0;
    b.laid = true;
    b.supY = u1;
  }
}

/** Puffs dust where a body hits a wall at `wx`. */
function wallDust(S: State, b: Body, wx: number, Y: number) {
  if (b.car && Math.abs(b.vx) > DUST_WALL) {
    S.puff(wx, Y + DUST_WALL_Y, Math.abs(b.vx), b.dust, b.mass);
  } else if (!b.car && !b.wallPuffed && Math.abs(b.vx) > DUST_WALL_ROCK) {
    b.wallPuffed = true;
    S.puff(wx, Y, Math.abs(b.vx), b.dust, b.mass, WALL_PUFF, WALL_PUFF_N);
  } else if (!b.car && !b.wallGrazed && Math.abs(b.vy) > DUST_WALL_GRAZE) {
    b.wallGrazed = true;
    S.puff(wx, Y, Math.abs(b.vy), b.dust, b.mass, WALL_GRAZE, WALL_GRAZE_N);
  }
}

/** Moves one body on by one step, at time t. */
function step(b: Body, t: number, S: State) {
  if (b.plantX != null) {
    topple(b, STEP, S);
    return;
  }
  if (t < b.t0) {
    groan(b, t, S.groanT);
    return;
  }
  // The right car rocks on its rear wheel, then holds, before it tips over.
  if (b.hold && b.pivot && t < RIGHT_CAR_HOLD_GO) {
    const hp =
      t < RIGHT_CAR_HOLD_T0 ? 0 : Math.min(1, (t - RIGHT_CAR_HOLD_T0) / RIGHT_CAR_HOLD_TIP);
    b.a = RIGHT_CAR_HOLD_A * hp;
    b.va = 0;
    b.vx = 0;
    b.vy = 0;
    return;
  }
  // A stone gets its outline when it lets go.
  if (b.ink && !b.inked) {
    b.inked = true;
    const ie = b.el.firstElementChild;
    if (ie) {
      ie.setAttribute("stroke", INK);
      ie.setAttribute("stroke-width", String(n2(b.ink)));
    }
  }
  // Some stones move in front of the soil once they are below it.
  if (b.fr && !b.fronted && b.frontLay && b.cy + b.y - b.hh > ROCK_FRONT_Y) {
    b.fronted = true;
    b.frontLay.appendChild(b.el);
  }
  // Some stones move behind the others.
  if (b.bk && !b.bked) {
    b.bked = true;
    const pn = b.el.parentNode;
    if (pn) pn.insertBefore(b.el, pn.firstChild);
  }
  const dt = STEP;

  if (b.rest) {
    // Down, but it may still be rolling.
    if (Math.abs(b.vx) > 0.02) {
      const s = landSlope(S, b.cx + b.x);
      const inv = 1 / Math.sqrt(1 + s * s);
      const dir = b.vx > 0 ? 1 : -1;
      const acc = G * (ROLL / b.grip) * inv * (s - dir * b.hold) * (b.roll ? ROLL_GO : 1);
      b.vx += acc * dt;
      if ((b.vx > 0 ? 1 : -1) !== dir) b.vx = 0;
      b.vx *= Math.max(0.9, DRAG - (b.grip - 1) * 0.02);
      if (
        Math.abs(b.vx) <
        STILL * b.grip * (b.roll ? ROLL_STOP : 1) * (Math.abs(s) <= b.hold ? LATCH : 1)
      ) {
        b.vx = 0;
      }
      b.x += b.vx * dt;
      b.supY = null;
      if (contain(b)) b.vx = 0;
    }
    const d = restTarget(b) - b.a;
    if (b.align && !b.laid && Math.abs(d) < 70) {
      if (Math.abs(d) < 0.3) b.a = restTarget(b);
      else b.a += d * Math.min(1, 7 * dt);
    } else {
      if (ROLL_SPIN && b.roll && b.vx) {
        b.a += ((b.vx * dt) / Math.max(0.6, b.rollR ?? 0)) * (180 / Math.PI) * ROLL_SPIN;
      }
      b.va *= 0.86;
      if (Math.abs(b.va) < 0.5) b.va = 0;
      b.a += b.va * dt;
    }
    if (b.supY == null) {
      const cs = restSup(S, b, b.cx + b.x);
      b.supY = cs.y;
      b.aRest = cs.a;
    }
    if (b.fallImp && !b.bedded) {
      b.bedded = true;
      b.bedSink = (b.bedSink || 0) + CAR_BED;
    }
    if (b.sink > 0) {
      const sd = Math.min(b.sink, SINK_V * dt);
      b.supY += sd;
      b.sink -= sd;
    }
    if (b.carSink > 0) {
      const cd = Math.min(b.carSink, CAR_LAND_SINK_V * dt);
      b.supY += cd;
      b.carSink -= cd;
    }
    if (b.fallSink > 0) {
      const fd = Math.min(b.fallSink, b.fallRate * dt);
      b.supY += fd;
      b.fallSink -= fd;
      if (b.fallSink <= 0) {
        b.fallSink = 0;
        b.bedSink = (b.bedSink || 0) + CAR_BED;
        if (!b.bedPuffed && b.dropVn > 0 && CAR_BED_DUST > 0) {
          b.bedPuffed = true;
          bedPuffs(S, b, b.dropPX as number, b.dropPY as number, b.dropVn, CAR_DUST_OFF);
        }
      }
    }
    if (b.bedSink > 0) {
      const bd = Math.min(b.bedSink, Math.max(0.1, CAR_BED_V) * dt);
      b.supY += bd;
      b.bedSink -= bd;
    }
    b.y = b.supY - lowOf(b) - b.cy;
    return;
  }

  if (b.pivot) {
    // Still hinged on its rear wheel.
    const over = Math.abs(b.cx - b.pivot[0]) / (b.hw * 2);
    b.va += b.tipDir * (b.spin ?? 0) * (over + 1.8 * Math.sin(Math.abs(b.a) * DEG)) * dt;
    b.a += b.va * dt;
    if (b.creep) {
      const cr = b.tipDir * b.creep * Math.abs(b.va) * dt;
      const crr = b.a * DEG;
      b.x += cr * Math.cos(crr);
      b.y += cr * Math.sin(crr);
    }
    if (Math.abs(b.a) >= (b.tipGo ?? 0)) {
      // Past balance: let go of the pivot and keep the speed it had.
      b.held = t;
      const rad = b.a * DEG;
      const cs = Math.cos(rad);
      const sn = Math.sin(rad);
      const dx = b.cx - b.pivot[0];
      const dy = b.cy - b.pivot[1];
      const rx = dx * cs - dy * sn;
      const ry = dx * sn + dy * cs;
      const w = b.va * DEG;
      b.x = b.pivot[0] + rx - b.cx + b.x;
      b.y = b.pivot[1] + ry - b.cy + b.y;
      b.vx = Math.abs(w * ry) * b.tipDir;
      b.vy = w * rx;
      b.va = 0;
      b.pivot = null;
      b.tipDir = 0;
      b.wob = 0;
    }
    return;
  }

  if (b.held != null) b.va = 0;
  // Once the right car is below the floor, it moves away from the wall it came over.
  if (carFalling(b) && b.cy + b.y - lowOf(b) < SLAB_BOT) {
    b.vx = CLEAR_VX * b.tip0; // tip0 is -1 for a car that went left
  }
  if (b.spinUp && !b.rest && b.plantX == null && !b.hopped && !b.firstHit) {
    b.va = Math.min(b.va + b.spinUp * dt, b.spinMax ?? 0);
  }
  if (b.firstHit) {
    b.va = 0;
    b.vx = 0;
  }
  b.vy += G * dt;
  if (b.fallImp && !b.rest && !b.hopped && b.vy > (b.fallV || 0)) b.fallV = b.vy;
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  b.a += b.va * dt;
  const X = b.cx + b.x;
  const Y = b.cy + b.y;
  const lo = lowOf(b);
  const w = wallsFor(b);
  const hx = sideOf(b) * (b.ease ? CAR_WALL : 1);
  const L = w[0] + hx;
  const R = w[1] - hx;
  // No wall correction for the floor slabs, or for the right car while it falls (both as in the
  // prototype). Of the rest, only the right car is eased back inside, by CONTAIN_STEP a step.
  const freeCar = carFalling(b) || !!b.floorPiece;
  if (!b.car && (X < L || X > R)) {
    // A stone that leaves the wall and comes back can puff again.
    if (b.wallT == null || S.t - b.wallT > WALL_AGAIN) {
      b.wallPuffed = false;
      b.wallGrazed = false;
    }
    b.wallT = S.t;
  }
  if (!freeCar && X < L) {
    wallDust(S, b, w[0] + DUST_WALL_X, Y);
    if (b.ease) {
      b.x += Math.min(L - X, CONTAIN_STEP);
      b.vx = Math.abs(b.vx) * WALL_E;
      b.vy *= 0.98;
    } else {
      b.x += L - X;
      b.vx =
        Math.abs(b.vx) * WALL_E +
        Math.max(0, (wallL(Y + 3) - wallL(Y - 3)) / 6) * Math.abs(b.vy) * 0.6;
      b.vy *= 0.94;
      b.va += 24 + Math.abs(b.vy) * 0.05;
    }
  } else if (!freeCar && X > R) {
    wallDust(S, b, w[1] - DUST_WALL_X, Y);
    if (b.ease) {
      b.x -= Math.min(X - R, CONTAIN_STEP);
      b.vx = -Math.abs(b.vx) * WALL_E;
      b.vy *= 0.98;
    } else {
      b.x -= X - R;
      b.vx =
        -Math.abs(b.vx) * WALL_E +
        Math.min(0, (wallR(Y + 3) - wallR(Y - 3)) / 6) * Math.abs(b.vy) * 0.6;
      b.vy *= 0.94;
      b.va -= 24 + Math.abs(b.vy) * 0.05;
    }
  }
  const sup = restSup(S, b, b.cx + b.x);
  const gy = sup.y;
  if (Y + lo < gy) return;

  // It reached the ground.
  const hit = b.vy;
  b.y = gy - lo - b.cy;
  const sl = landSlope(S, b.cx + b.x);
  if (b.car && hit > SETTLE) {
    let nx = b.cx + b.x; // where the rubble is shaken
    let ny = gy - lo * 0.4;
    let px = nx; // ...and where the dust goes
    let py = ny;
    if (b.noseAtTip) {
      const tc = lowCorner(b);
      nx = tc[0];
      ny = restSup(S, b, tc[0]).y;
      px = nx;
      py = ny;
    } else if (b.dustAtTip) {
      const td = lowCorner(b);
      px = td[0];
      py = restSup(S, b, td[0]).y;
    }
    const imp = b.firstHit ? 0 : b.fallImp ? Math.max(hit, b.fallV || 0) : hit;
    if (imp > DUST_MIN) {
      S.puff(px, py, imp, b.dust, b.mass, b.noseBig || DUST_NOSE, b.noseMore || DUST_NOSE_N);
    }
    if (b.jolt) shake(S, b, nx, ny, JOLT_R, 1);
    b.aRest = sup.a;
    b.supY = sup.y;
    if (!b.laid && Math.abs(restTarget(b) - b.a) > CAR_FLAT_DEG) {
      // Plant the corner that hit, and fall over about it (see `topple`).
      const pc = lowCorner(b);
      if (b.ease) {
        const gp = restSup(S, b, pc[0]).y + CAR_PLANT_DROP;
        b.y += gp - pc[1];
        pc[1] = gp;
      }
      b.plantX = pc[0];
      b.plantY = pc[1];
      b.vx = b.vy = 0;
      b.va *= 0.25;
    } else if (CAR_HOP > 0 && hit > SETTLE && !b.hopped) {
      b.hopped = true;
      if (CAR_LAND_JOLT_K > 0 && !b.firstHit) {
        shake(S, b, nx, ny, CAR_LAND_JOLT_R, CAR_LAND_JOLT_K, true);
      }
      b.va = 0;
      b.laid = true;
      b.vy = -Math.sqrt(2 * G * CAR_HOP);
      b.vx *= CAR_LAND_SLIDE;
    } else {
      b.vy = 0;
      b.rest = true;
      b.vx *= 0.5;
    }
  } else if (hit > SETTLE) {
    // A bounce.
    if (hit > DUST_MIN) S.puff(b.cx + b.x, gy - lo * 0.4, hit, b.dust, b.mass);
    b.vy = (-hit * BOUNCE) / b.grip;
    b.vx =
      b.vx * (SLIDE / b.grip) +
      Math.max(-KICK_MAX, Math.min(KICK_MAX, (sl * hit * KICK * (b.kickMul || 1)) / b.grip));
    if (ROLL_HIT && b.roll) {
      b.va = b.va * 0.5 + (b.vx / Math.max(0.6, b.rollR ?? 0)) * (180 / Math.PI) * ROLL_HIT;
    } else {
      b.va *= 0.55 / Math.sqrt(b.grip);
    }
  } else {
    b.vy = 0;
    b.rest = true;
    b.vx *= 0.6;
    b.aRest = sup.a;
    b.supY = sup.y;
  }
}

/** Moves one grain on by one step. Grains fall, bounce once or twice, and stop on the heap. */
function stepGrain(S: State, gr: Grain) {
  const t = S.t;
  if (t < gr.t0 || gr.rest) {
    if (!gr.rest) groan(gr, t, S.groanT);
    return;
  }
  gr.vy += G * STEP;
  gr.x += gr.vx * STEP;
  gr.y += gr.vy * STEP;
  gr.a += gr.va * STEP;
  const X = gr.cx + gr.x;
  const Y = gr.cy + gr.y;
  // Deep in the cave, the wall's blocks stand out from its outline, so grains keep clear of it.
  const wp = GRAIN_WALL_PAD * Math.max(0, Math.min(1, (Y - WALL_PAD_Y) / 8));
  const l = wallL(Y) + gr.r + wp;
  const r = wallR(Y) - gr.r - wp;
  if (X < l) {
    gr.x += l - X;
    gr.vx = Math.abs(gr.vx) * 0.3;
    gr.va = -gr.va * 0.6;
  } else if (X > r) {
    gr.x -= X - r;
    gr.vx = -Math.abs(gr.vx) * 0.3;
    gr.va = -gr.va * 0.6;
  }
  if (gr.back && !gr.behind && Y - gr.r > SOIL_BACK_Y && gr.el) {
    gr.behind = true;
    gr.backLay?.appendChild(gr.el);
  }
  const gy = landY(S, gr.cx + gr.x);
  if (Y + gr.r >= gy) {
    gr.y = gy - gr.r - gr.cy;
    if (gr.vy > SETTLE * GRAIN_HOP_V) {
      gr.vy = -gr.vy * GRAIN_HOP;
      gr.vx *= GRAIN_SKID;
      gr.va *= 0.35;
    } else {
      gr.vy = 0;
      gr.vx = 0;
      gr.va = 0;
      gr.rest = true;
    }
  }
}

/** Moves the whole collapse on by one step. */
export function tick(S: State) {
  S.t += STEP;
  for (const b of S.bodies) step(b, S.t, S);
  for (const gr of S.grains) stepGrain(S, gr);
  knock(S);
  for (const q of S.bodies) {
    if (S.t >= q.t0 && !q.pivot && !carFalling(q) && (!q.ease || q.cy + q.y - lowOf(q) > TOP_Y)) {
      contain(q);
    }
  }
  for (const p of S.puffs) {
    if (p.life <= 0) continue;
    p.life -= STEP;
    p.x += p.vx * STEP;
    p.y += p.vy * STEP;
    p.vy += (p.rise ? -DUST_LIFT : 16) * STEP;
    p.vx *= p.rise ? 0.988 : 0.975;
  }
}

/**
 * Bodies that touch push each other apart. Then each moving body is stopped by the resting bodies
 * it lands on, and by stones that haven't let go yet (a stone that can be knocked loose lets go
 * when one lands on it).
 */
function knock(S: State) {
  const B = S.bodies;
  const n = B.length;
  for (let i = 0; i < n; i++) {
    const a = B[i];
    if (a.rest || a.pivot || S.t < a.t0) continue;
    for (let j = i + 1; j < n; j++) {
      const b = B[j];
      if (b.rest || b.pivot || S.t < b.t0) continue;
      const dx = b.cx + b.x - (a.cx + a.x);
      const dy = b.cy + b.y - (a.cy + a.y);
      const rr = a.rad + b.rad;
      const d2 = dx * dx + dy * dy;
      if (d2 >= rr * rr || d2 < 1e-6) continue;
      const d = Math.sqrt(d2);
      const nx = dx / d;
      const ny = dy / d;
      const ma = a.mass;
      const mb = b.mass;
      const tot = ma + mb;
      const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (rel >= 0) continue;
      const pen = Math.min(rr - d, 0.3); // never more than this a step
      const imp = (-(1 + KNOCK) * rel) / tot;
      const spin = Math.max(-55, Math.min(55, rel * 0.6));
      a.x -= nx * pen * (mb / tot);
      a.y -= ny * pen * (mb / tot);
      b.x += nx * pen * (ma / tot);
      b.y += ny * pen * (ma / tot);
      a.vx -= imp * mb * nx;
      a.vy -= imp * mb * ny;
      a.va -= spin;
      b.vx += imp * ma * nx;
      b.vy += imp * ma * ny;
      b.va += spin;
    }
  }

  for (let i = 0; i < n; i++) {
    const a = B[i];
    if (a.rest || a.pivot || S.t < a.t0) continue;
    for (let j = 0; j < n; j++) {
      const b = B[j];
      const waiting = !b.rest && S.t < b.t0;
      if (b === a || (!b.rest && !waiting)) continue;
      let ux: number;
      let uy: number;
      let vn: number;
      let ep: number;
      if (waiting) {
        // A stone that hasn't let go yet is solid from above.
        if (a.vy <= 0) continue; // not coming down
        const axc = a.cx + a.x;
        const bxc = b.cx + b.x;
        if (Math.abs(axc - bxc) >= a.hw + b.hw) continue; // nothing overhead
        const aLow = a.cy + a.y + lowOf(a);
        const bTop = b.cy + b.y - lowOf(b);
        if (a.cy + a.y >= bTop) continue;
        if (a.gro && b.gro) continue;
        if (aLow < bTop) continue; // hasn't reached it
        if (b.knockable) b.t0 = S.t;
        ux = 0;
        uy = 1;
        vn = a.vy;
        ep = Math.min(aLow - bTop, 0.6);
      } else {
        const ex = b.cx + b.x - (a.cx + a.x);
        const ey = b.cy + b.y - (a.cy + a.y);
        const er = a.rad + b.rad;
        const e2 = ex * ex + ey * ey;
        // The left car puffs dust just before it touches the first thing it lands on.
        if (a.fallImp && !a.firstHit && !a.landPuffed && a.vy > 0 && e2 > 1e-6) {
          const led = Math.sqrt(e2);
          const lux = ex / led;
          const luy = ey / led;
          const lvn = a.vx * lux + a.vy * luy;
          if (lvn > SETTLE && led - er < lvn * CAR_LAND_LEAD) {
            a.landPuffed = true;
            const limp = Math.max(lvn, a.fallV || 0);
            if (limp > DUST_MIN) {
              S.puff(
                b.cx + b.x - lux * b.rad + CAR_DUST_OFF.d1x,
                b.cy + b.y - luy * b.rad + CAR_LAND_DUST_DY + CAR_DUST_OFF.d1y,
                limp,
                a.dust,
                a.mass,
                a.noseBig || DUST_NOSE,
                a.noseMore || DUST_NOSE_N,
                1,
              );
            }
          }
        }
        if (e2 >= er * er || e2 < 1e-6) continue;
        const ed = Math.sqrt(e2);
        ux = ex / ed;
        uy = ey / ed;
        vn = a.vx * ux + a.vy * uy;
        if (vn <= 0) continue; // already moving away from it
        ep = Math.min(er - ed, 0.3);
      }
      a.x -= ux * ep;
      a.y -= uy * ep;
      if (
        a.fallImp &&
        a.firstHit &&
        !a.rest &&
        !waiting &&
        vn >= SETTLE &&
        Number.isFinite(b.rad)
      ) {
        a.dropVn = vn;
        a.dropPX = b.cx + b.x - ux * b.rad;
        a.dropPY = b.cy + b.y - uy * b.rad + CAR_LAND_DUST_DY;
      }
      if (a.fallImp && !a.firstHit && !waiting && a.vy > 0 && vn > SETTLE) {
        // The left car's first hit: it stops dead, shakes the rubble, and sinks into it.
        a.firstHit = true;
        a.laid = true;
        a.va = 0;
        const cimp = Math.max(vn, a.fallV || 0);
        const cl = lowCorner(a);
        const cpx = b.cx + b.x - ux * b.rad + CAR_DUST_OFF.d1x;
        const cpy = b.cy + b.y - uy * b.rad + CAR_LAND_DUST_DY + CAR_DUST_OFF.d1y;
        if (cimp > DUST_MIN && !a.landPuffed) {
          a.landPuffed = true;
          S.puff(
            cpx,
            cpy,
            cimp,
            a.dust,
            a.mass,
            a.noseBig || DUST_NOSE,
            a.noseMore || DUST_NOSE_N,
            1,
          );
        }
        if (CAR_LAND_JOLT_K > 0) {
          shake(S, a, cl[0], cl[1], CAR_LAND_JOLT_R, CAR_LAND_JOLT_K, true, true);
        }
        if (!a.bedded) {
          a.bedded = true;
          a.rest = true;
          a.vx = a.vy = 0;
          const fr = restSup(S, a, a.cx + a.x);
          a.aRest = fr.a;
          a.supY = a.cy + a.y + lowOf(a);
          a.fallSink = Math.max(0, fr.y - a.supY);
          a.fallRate = a.fallSink / Math.max(0.001, CAR_FALL_MS);
          a.dropVn = Math.max(vn, a.fallV || 0);
          a.dropPX = cpx;
          a.dropPY = cpy;
        }
      }
      // As in the prototype, the bounce below still runs after the left car's first hit: it jumps
      // about 0.8 units sideways for one step, then stops.
      if (!waiting && vn < SETTLE && (!a.calm || Math.sqrt(a.vx * a.vx + a.vy * a.vy) < SETTLE_V)) {
        // Slow enough to stop on what it touched.
        const ks = restSup(S, a, a.cx + a.x);
        if (a.car && !a.laid && Math.abs(ks.a - a.a) > 8) {
          const pc = lowCorner(a);
          a.plantX = pc[0];
          a.plantY = pc[1];
          a.aRest = ks.a;
          a.vx = a.vy = 0;
          a.va *= 0.25;
          continue;
        }
        if (a.fallImp && !a.bedPuffed && a.dropVn > 0 && CAR_BED_DUST > 0) {
          a.bedPuffed = true;
          bedPuffs(S, a, a.dropPX as number, a.dropPY as number, a.dropVn, CAR_DUST_OFF);
        }
        a.vx = a.vy = a.va = 0;
        a.rest = true;
        a.supY = a.cy + a.y + lowOf(a);
        a.aRest = ks.a;
        continue;
      }
      // Bounce off it, and lose some of the sliding speed along it.
      a.vx -= (1 + KNOCK / a.grip) * vn * ux;
      a.vy -= (1 + KNOCK / a.grip) * vn * uy;
      const tx = -uy;
      const ty = ux;
      const vt = a.vx * tx + a.vy * ty;
      const ft = a.slip;
      a.vx -= vt * ft * tx;
      a.vy -= vt * ft * ty;
    }
  }
}

/** Stops everything where it is and puts every piece on the line it rests on. */
export function calm(S: State) {
  for (const gr of S.grains) {
    if (!gr.rest) {
      gr.rest = true;
      gr.vx = gr.vy = gr.va = 0;
      gr.y = landY(S, gr.cx + gr.x) - gr.r - gr.cy;
    }
  }
  for (const b of S.bodies) {
    b.vx = b.vy = b.va = 0;
    b.pivot = null;
    b.tipDir = 0;
    b.wob = 0;
    if (!b.rest) {
      b.rest = true;
      b.plantX = null;
      if (b.supY == null) {
        const cz = restSup(S, b, b.cx + b.x);
        b.supY = cz.y;
        b.aRest = cz.a;
      }
      b.y = b.supY - lowOf(b) - b.cy;
    }
    // After b.y is set, as in the prototype. Safe: only the cars align, and both are laid by now.
    if (b.align && !b.laid && Math.abs(b.aRest - b.a) < 70) b.a = b.aRest;
  }
}

/** Whether anything is still moving: a body, a grain or a dust circle. */
export function moving(S: State) {
  // As in the prototype, pending sinks aren't checked: none is left when stepping stops.
  for (const b of S.bodies) {
    const d = Math.abs(b.aRest - b.a);
    if (
      !b.rest ||
      Math.abs(b.vx) > 0.02 ||
      Math.abs(b.va) > 0.5 ||
      (b.align && !b.laid && d > 0.3 && d < 70)
    ) {
      return true;
    }
  }
  for (const gr of S.grains) if (!gr.rest) return true;
  for (const p of S.puffs) if (p.life > 0) return true;
  return false;
}
