import { Button, useAnnounce } from "@concord-consortium/mass-sims-shared";
import { observer } from "mobx-react-lite";
import { useEffect, useRef, useState } from "react";
import ReplayIcon from "../../assets/replay-icon.svg?react";
import { type CollapseHandle, mountCollapse } from "../../collapse-animation/engine";
import { caveAltText, caveArtFor } from "../../model/cave-art";
import { type Conditions, roofAt } from "../../model/erosion";
import { useStores } from "../../stores/root-store";
import { loadCollapseFrames } from "./collapse-frames";
import { CANVAS_H, CANVAS_W, Caption, Ruler } from "./figure-parts";

/** What a played run says when it ends. */
export const COLLAPSE_SAID = "The roof gave way. Both parked cars fell into the sinkhole.";

/** The years whose ruler and reading show, faded, as the collapse starts. */
const GHOST_YEARS = 10;

export interface CollapseFigureProps {
  conditions: Conditions;
  /** The trial's letter and the sample, for logging. */
  letter: string;
  years: number;
  roof: number;
  /** The selected sample, as "B#7". The collapse plays once per arrival at a sample. */
  sampleKey: string;
  /** The live `prefers-reduced-motion` setting. */
  reduced: boolean;
}

/**
 * Wet limestone at year 0: the roof falls in. On arriving at the sample, the panel shows year 10's
 * picture, with year 10's ruler and reading, while the two frames load. Then it plays the collapse
 * (a short hold, then about ten seconds of fall) as the ruler fades out. The Replay button plays it
 * again.
 *
 * It ends on the settled pose without playing when this sample already played (the panel was
 * mounted again), and under reduced motion, where the button reads "Play the collapse" instead.
 */
export const CollapseFigure = observer(function CollapseFigure({
  conditions,
  letter,
  years,
  roof,
  sampleKey,
  reduced,
}: CollapseFigureProps) {
  const store = useStores();
  const announce = useAnnounce();
  // Decided once, at mount: what shows before the engine is mounted.
  const [startSettled] = useState(() => reduced || store.ui.collapsePlayed === sampleKey);
  const [buttonName] = useState(() => (reduced ? "Play the collapse" : "Replay the collapse"));
  const [phase, setPhase] = useState<"start" | "playing" | "done">(startSettled ? "done" : "start");
  const [mounted, setMounted] = useState(false);
  const [failed, setFailed] = useState(false);
  // The ghost ruler: not shown, shown, or fading. `ghostRun` restarts the fade on each play.
  const [ghost, setGhost] = useState<"none" | "shown" | "fading">(startSettled ? "none" : "shown");
  const [ghostRun, setGhostRun] = useState(0);

  const liveRef = useRef<HTMLDivElement>(null);
  const handle = useRef<CollapseHandle | null>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  /** Whether the button started the current run, so focus goes back to it at the end. */
  const pressed = useRef(false);
  /** A press that came before the frames had loaded. */
  const playWhenMounted = useRef(false);

  const isCurrent = () =>
    `${store.ui.selectedTrialLetter}#${store.selectedSample?.id}` === sampleKey;
  const current = isCurrent();

  const play = (h: CollapseHandle) => {
    setPhase("playing");
    if (!reduced) {
      setGhost("fading");
      setGhostRun((n) => n + 1);
    }
    h.play();
  };

  // Keep the latest callbacks for the engine, which is created once.
  const onFinished = useRef(() => {});
  onFinished.current = () => {
    setPhase("done");
    setGhost("none");
    announce(COLLAPSE_SAID);
  };

  /**
   * Arriving at the sample, with the engine mounted: play, or show the end pose under reduced
   * motion or when this sample has already played since it was selected.
   */
  const arrive = useRef((_h: CollapseHandle) => {});
  arrive.current = (h) => {
    const shownBefore = store.ui.collapsePlayed === sampleKey;
    // Recorded on every arrival, played or settled, so a remount on this sample shows the end pose.
    store.ui.setCollapsePlayed(sampleKey);
    if (playWhenMounted.current) {
      playWhenMounted.current = false;
      play(h);
    } else if (reduced || shownBefore) {
      h.settle();
      setPhase("done");
      setGhost("none");
    } else {
      play(h);
    }
  };

  const fail = () => {
    setFailed(true);
    setPhase("done");
    setGhost("none");
  };

  /** Whether the frames are loading now, so a second arrival doesn't start a second load. */
  const loading = useRef(false);
  // The end pose shows from the start under reduced motion (or for a sample already shown), so
  // record it now, not when the frames arrive: turning reduced motion off meanwhile mustn't play it.
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs once, at mount.
  useEffect(() => {
    if (startSettled) store.ui.setCollapsePlayed(sampleKey);
  }, []);

  const unmounted = useRef(false);
  useEffect(() => {
    unmounted.current = false;
    return () => {
      unmounted.current = true;
      handle.current?.stop();
      handle.current = null;
    };
  }, []);

  // Each time the sample becomes current (at mount, and when the student comes back while this
  // picture is still showing): mount the engine if it isn't yet, then arrive. Leaving stops the
  // run at once, even while the next picture is still loading.
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs when `current` changes, by design.
  useEffect(() => {
    if (!current) {
      handle.current?.stop();
      // A run cut short by leaving never ends, so forget the press with it.
      pressed.current = false;
      playWhenMounted.current = false;
      return;
    }
    if (handle.current) {
      arrive.current(handle.current);
      return;
    }
    if (loading.current) return;
    loading.current = true;
    loadCollapseFrames().then(
      ({ year0, year10 }) => {
        loading.current = false;
        const box = liveRef.current;
        if (unmounted.current || !box || handle.current) return;
        // A late load: the student has moved on. This effect tries again if they come back.
        if (!isCurrent()) return;
        box.innerHTML = year0;
        const svg = box.querySelector("svg");
        const h = svg && mountCollapse(svg, year10, { onFinished: () => onFinished.current() });
        if (!h) {
          box.innerHTML = "";
          fail();
          return;
        }
        handle.current = h;
        setMounted(true);
        // A retry after a failed load worked, so the button comes back.
        setFailed(false);
        arrive.current(h);
      },
      () => {
        loading.current = false;
        if (!unmounted.current) fail();
      },
    );
  }, [current]);

  // Turning on reduced motion during a run that started by itself ends it at once. A run the
  // student asked for with the button goes on.
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs when `reduced` changes, by design.
  useEffect(() => {
    if (!reduced || phase !== "playing" || pressed.current || !handle.current) return;
    handle.current.settle();
    setPhase("done");
    setGhost("none");
  }, [reduced]);

  // After a press, focus goes back to the button when the run ends, if it isn't somewhere else.
  useEffect(() => {
    if (phase !== "done" || !pressed.current) return;
    pressed.current = false;
    const active = document.activeElement;
    if (!active || active === document.body) {
      boxRef.current?.querySelector<HTMLElement>(".collapse-pic-replay")?.focus();
    }
  }, [phase]);

  const onPress = () => {
    pressed.current = true;
    if (handle.current) play(handle.current);
    else {
      playWhenMounted.current = true;
      setPhase("playing");
    }
  };

  const ended = phase === "done";
  // The label follows the picture: year 10's text until the run ends.
  const label = ended
    ? caveAltText(conditions, years, roof)
    : caveAltText(conditions, years, roofAt(conditions, GHOST_YEARS));
  const src = caveArtFor(conditions, startSettled || failed ? years : GHOST_YEARS);

  return (
    <div className={`collapse-pic${ended ? "" : " is-playing"}`} ref={boxRef}>
      {/* The picture is one image. The button is beside it, not in it: an image's contents are
          hidden from assistive tech. */}
      <div className="collapse-pic-figure" role="img" aria-label={label}>
        <div className="collapse-pic-canvas">
          {!mounted && src && <img src={src} width={CANVAS_W} height={CANVAS_H} alt="" />}
          {/* Hidden like the <img alt="">: the figure's label describes the picture. */}
          <div className="collapse-pic-live" ref={liveRef} aria-hidden="true" />
          {ghost !== "none" && (
            <div
              key={ghostRun}
              className={`collapse-pic-ghost${ghost === "fading" ? " is-fading" : ""}`}
              onAnimationEnd={() => setGhost("none")}
            >
              <Ruler
                conditions={conditions}
                years={GHOST_YEARS}
                roof={roofAt(conditions, GHOST_YEARS)}
              />
            </div>
          )}
        </div>
        <Caption years={years} />
      </div>
      {/* Only while this sample is selected: after leaving, the picture can stay a moment while
          the next drawing loads, and a press then would replay a sample that isn't selected. */}
      {!failed && current && (
        <Button
          className="collapse-control-button collapse-pic-replay"
          aria-label={buttonName}
          action="collapse_replayed"
          actionParams={{ trial: letter, years }}
          onPress={onPress}
        >
          <ReplayIcon className="collapse-control-icon" aria-hidden="true" />
        </Button>
      )}
    </div>
  );
});
