import type { Conditions } from "../../model/erosion";
import { formatWhole } from "../../model/erosion";
import {
  STICK_HALO,
  STICK_HALO_WIDTH,
  STICK_INK,
  STICK_INK_WIDTH,
  STICK_LABEL_OFFSET,
  stickFor,
  stickSegments,
} from "../../model/measure-stick";
import { formatYears } from "../../model/timeline";

/** The drawings' canvas: one drawing unit is one CSS pixel. */
export const CANVAS_W = 285;
export const CANVAS_H = 257;

/**
 * The measuring ruler and its reading, drawn over the canvas, or nothing once the roof has
 * collapsed. `roof` is the weathered rock in mm.
 */
export function Ruler({
  conditions,
  years,
  roof,
}: {
  conditions: Conditions;
  years: number;
  roof: number;
}) {
  const stick = stickFor(conditions, years, roof);
  if (!stick) return null;
  return (
    <>
      <svg
        className="collapse-pic-ruler"
        width={CANVAS_W}
        height={CANVAS_H}
        viewBox={`0 0 ${CANVAS_W} ${CANVAS_H}`}
        aria-hidden="true"
      >
        {[
          [STICK_HALO, STICK_HALO_WIDTH],
          [STICK_INK, STICK_INK_WIDTH],
        ].map(([stroke, width]) =>
          stickSegments(stick).map(([x1, y1, x2, y2]) => (
            <line
              key={`${stroke}${x1},${y1}`}
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke={stroke as string}
              strokeWidth={width}
              strokeLinecap="square"
            />
          )),
        )}
      </svg>
      <span
        className="collapse-pic-measure"
        style={{ left: stick.x - STICK_LABEL_OFFSET, top: (stick.top + stick.bottom) / 2 }}
        aria-hidden="true"
      >
        {formatWhole(roof)} mm
      </span>
    </>
  );
}

/** Which moment the drawing shows. */
export function Caption({ years }: { years: number }) {
  return (
    <p className="collapse-pic-caption" aria-hidden="true">
      {formatYears(years)} yr before collapse
    </p>
  );
}
