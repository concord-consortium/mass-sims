/** Writing the pieces' positions into the SVG, and starting clouds of dust. */

import type { PuffFn, State } from "./physics";
import { n2 } from "./pieces";

/** Writes every piece's position, angle and opacity into the SVG. */
export function draw(S: State) {
  for (const b of S.bodies) {
    const ang = b.a + (b.wob || 0);
    let tr: string;
    if (b.pivot) {
      tr = `translate(${n2(b.x)},${n2(b.y)}) rotate(${n2(ang)},${n2(b.pivot[0])},${n2(b.pivot[1])})`;
    } else {
      tr = `translate(${n2(b.x)},${n2(b.y)})`;
      if (ang) tr += ` rotate(${n2(ang)},${n2(b.cx)},${n2(b.cy)})`;
    }
    b.el.setAttribute("transform", tr);
  }
  for (const gr of S.grains) {
    if (!gr.el) continue;
    // A crumb doesn't show until it lets go. Mortar and soil show from the start.
    const on = !!gr.soil || !!gr.mort || S.t >= gr.t0;
    if (on !== gr.on) {
      gr.el.setAttribute("opacity", on ? "1" : "0");
      gr.on = on;
    }
    if (!on) continue;
    let tr = `translate(${n2(gr.x)},${n2(gr.y)}) rotate(${n2(gr.a)},${n2(gr.cx)},${n2(gr.cy)})`;
    if (gr.sfx && S.t >= gr.t0) tr += gr.sfx;
    gr.el.setAttribute("transform", tr);
  }
  for (const p of S.puffs) {
    if (p.life <= 0) {
      if (p.on) {
        p.el.setAttribute("opacity", "0");
        p.on = false;
      }
      continue;
    }
    // Each puff is a unit circle: its size is the scale, so it takes two writes, not four.
    const u = 1 - p.life / p.max;
    p.el.setAttribute(
      "transform",
      `translate(${n2(p.x)},${n2(p.y)}) scale(${n2(p.r0 + (p.r1 - p.r0) * u)})`,
    );
    p.el.setAttribute("opacity", String(n2(0.55 * (1 - u) * (u < 0.18 ? u / 0.18 : 1))));
    p.on = true;
  }
}

/**
 * Returns the function that starts a cloud of dust: a few puffs that spread and sink, and some
 * small wisps that rise. The circles are reused from the pool in turn.
 */
export function spawnPuff(S: State): PuffFn {
  return (x, y, speed, tone, mass, big, more, spread) => {
    // Left out, each is 1: the ordinary size, count and width.
    big = big || 1;
    more = more || 1;
    spread = spread || 1;
    const n = Math.round(Math.min(6, 2 + Math.floor(speed / 60) + (mass > 11 ? 1 : 0)) * more);
    for (let m = 0; m < n; m++) {
      const p = S.puffs[S.next++ % S.puffs.length];
      p.x = x + (S.rnd() - 0.5) * mass * 0.9 * spread;
      p.y = y + (S.rnd() - 0.5) * 2.4;
      p.vx = (S.rnd() - 0.5) * (14 + speed * 0.1);
      p.vy = -(5 + S.rnd() * 13);
      p.r0 = (1.6 + S.rnd() * 2.2) * big;
      p.r1 = p.r0 * (2.6 + S.rnd() * 1.3);
      p.max = p.life = 0.95 + S.rnd() * 0.6;
      p.rise = false;
      p.el.setAttribute("fill", tone);
    }
    const nr = Math.round((5 + (speed > 110 ? 3 : 0)) * more);
    for (let m = 0; m < nr; m++) {
      const q = S.puffs[S.next++ % S.puffs.length];
      q.x = x + (S.rnd() - 0.5) * mass * 1.5 * spread;
      q.y = y - 1 - S.rnd() * 3;
      q.vx = (S.rnd() - 0.5) * 10;
      q.vy = -(4 + S.rnd() * 5);
      q.r0 = (0.5 + S.rnd() * 0.8) * big;
      q.r1 = q.r0 * (2.2 + S.rnd() * 1.1);
      q.max = q.life = 1.5 + S.rnd() * 0.9;
      q.rise = true;
      q.el.setAttribute("fill", tone);
    }
  };
}
