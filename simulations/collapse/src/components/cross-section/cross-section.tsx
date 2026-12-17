import { Section, useReducedMotion } from "@concord-consortium/mass-sims-shared";
import { observer } from "mobx-react-lite";
import { useEffect, useState } from "react";
import { caveAltText, caveArtFor } from "../../model/cave-art";
import type { Conditions } from "../../model/erosion";
import { useStores } from "../../stores/root-store";
import { type CollapseTrialLetter, TRIAL_CONDITIONS } from "../../trial-conditions";
import { CollapseFigure } from "./collapse-figure";
import { loadCollapseFrames } from "./collapse-frames";
import { CANVAS_H, CANVAS_W, Caption, Ruler } from "./figure-parts";
import "./cross-section.scss";

/** What the panel shows for one sample. */
interface Picture {
  /** Changes whenever anything shown changes. */
  key: string;
  /** The trial and sample, as "B#7". */
  sampleKey: string;
  letter: string;
  src: string | null;
  conditions: Conditions;
  years: number;
  roof: number;
  /** Wet limestone at year 0: the collapse plays here. */
  live: boolean;
}

const isWetLimestone = (c: Conditions) => c.rock === "Limestone" && c.moisture === "Wet";

/**
 * The Cross Section panel: the selected sample's drawing, with the measuring ruler and its reading
 * drawn over it, and a caption naming the moment. With no sample selected, it asks for one. Wet
 * limestone at year 0 plays the collapse (see `CollapseFigure`).
 *
 * When the selection changes, the old picture stays until the new drawing has loaded, so moving
 * quickly through the rows never shows an empty box.
 */
export const CrossSection = observer(function CrossSection() {
  const store = useStores();
  const reduced = useReducedMotion();
  const sample = store.selectedSample;
  const letter = store.ui.selectedTrialLetter;
  const conditions = TRIAL_CONDITIONS[letter as CollapseTrialLetter];
  const sampleKey = sample ? `${letter}#${sample.id}` : null;
  let wanted: Picture | null = null;
  if (sample && sampleKey && conditions) {
    const live = isWetLimestone(conditions) && sample.years === 0;
    // A collapse that will play opens on year 10's picture; one that won't shows the end pose.
    const opensOnYear10 = live && !reduced && store.ui.collapsePlayed !== sampleKey;
    const src = caveArtFor(conditions, opensOnYear10 ? 10 : sample.years);
    wanted = {
      // A live picture chooses its own image once it shows (see `CollapseFigure`), so its key
      // doesn't change when the collapse starts and marks itself played.
      key: live ? `${sampleKey}|live` : `${sampleKey}|${sample.years}|${sample.roof}|${src}`,
      sampleKey,
      letter,
      src,
      conditions,
      years: sample.years,
      roof: sample.roof,
      live,
    };
  }

  // Start loading the collapse's frames as soon as wet limestone is selected, so they are usually
  // ready before its year-0 row is.
  const wetLimestone = !!conditions && isWetLimestone(conditions);
  useEffect(() => {
    if (wetLimestone) loadCollapseFrames().catch(() => {});
  }, [wetLimestone]);

  // Leaving a sample forgets that its collapse played, so coming back plays it again.
  useEffect(() => {
    if (store.ui.collapsePlayed && store.ui.collapsePlayed !== sampleKey) {
      store.ui.setCollapsePlayed(null);
    }
  }, [sampleKey, store]);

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
      {shown?.live ? (
        <CollapseFigure
          key={shown.sampleKey}
          conditions={shown.conditions}
          letter={shown.letter}
          years={shown.years}
          roof={shown.roof}
          sampleKey={shown.sampleKey}
          reduced={reduced}
        />
      ) : shown ? (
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
  return (
    <div className="collapse-pic">
      <div
        className="collapse-pic-figure"
        role="img"
        aria-label={caveAltText(conditions, years, roof)}
      >
        <div className="collapse-pic-canvas">
          {src && <img src={src} width={CANVAS_W} height={CANVAS_H} alt="" />}
          <Ruler conditions={conditions} years={years} roof={roof} />
        </div>
        <Caption years={years} />
      </div>
    </div>
  );
}
