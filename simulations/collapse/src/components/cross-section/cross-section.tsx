import { Section } from "@concord-consortium/mass-sims-shared";
import { observer } from "mobx-react-lite";
import { useState } from "react";
import { caveAltText, caveArtFor } from "../../model/cave-art";
import { type Conditions, formatWhole } from "../../model/erosion";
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
import { useStores } from "../../stores/root-store";
import { type CollapseTrialLetter, TRIAL_CONDITIONS } from "../../trial-conditions";
import "./cross-section.scss";

/** The drawings' canvas: one drawing unit is one CSS pixel. */
const CANVAS_W = 285;
const CANVAS_H = 257;

/** What the panel shows for one sample. */
interface Picture {
  /** Changes whenever anything shown changes. */
  key: string;
  src: string | null;
  conditions: Conditions;
  years: number;
  roof: number;
}

/**
 * The Cross Section panel: the selected sample's drawing, with the measuring ruler and its reading
 * drawn over it, and a caption naming the moment. With no sample selected, it asks for one.
 *
 * When the selection changes, the old picture stays until the new drawing has loaded, so moving
 * quickly through the rows never shows an empty box.
 */
export const CrossSection = observer(function CrossSection() {
  const store = useStores();
  const sample = store.selectedSample;
  const conditions = TRIAL_CONDITIONS[store.ui.selectedTrialLetter as CollapseTrialLetter];
  const wanted: Picture | null =
    sample && conditions
      ? {
          key: `${conditions.rock}|${conditions.moisture}|${sample.years}|${sample.roof}`,
          src: caveArtFor(conditions, sample.years),
          conditions,
          years: sample.years,
          roof: sample.roof,
        }
      : null;

  const [shown, setShown] = useState<Picture | null>(wanted);
  // Show the wanted picture at once when there is nothing to keep, or when its drawing is the one
  // already showing. Otherwise wait for it to load (see the preload <img> below).
  if (wanted?.key !== shown?.key && (!wanted || !shown || wanted.src === shown.src)) {
    setShown(wanted);
  }
  const waiting = wanted && wanted.key !== shown?.key ? wanted : null;

  return (
    <Section
      title="Cross Section"
      className={shown ? "collapse-cross-section has-pic" : "collapse-cross-section"}
    >
      {shown ? (
        <Figure picture={shown} />
      ) : (
        <p className="collapse-placeholder">
          <i>Select a row in the table to see its cross section.</i>
        </p>
      )}
      {waiting?.src && (
        <img
          key={waiting.key}
          className="collapse-pic-preload"
          src={waiting.src}
          alt=""
          aria-hidden="true"
          onLoad={() => setShown(waiting)}
          onError={() => setShown(waiting)}
        />
      )}
    </Section>
  );
});

/** The drawing, the ruler and its reading, and the caption. Read out as one image. */
function Figure({ picture }: { picture: Picture }) {
  const { src, conditions, years, roof } = picture;
  const stick = stickFor(conditions, years, roof);
  return (
    <div className="collapse-pic" role="img" aria-label={caveAltText(conditions, years, roof)}>
      <div className="collapse-pic-canvas">
        {src && <img src={src} width={CANVAS_W} height={CANVAS_H} alt="" />}
        {stick && (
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
        )}
      </div>
      <p className="collapse-pic-caption" aria-hidden="true">
        {formatYears(years)} yr before collapse
      </p>
    </div>
  );
}
