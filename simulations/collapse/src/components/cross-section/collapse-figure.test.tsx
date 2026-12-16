import { act, fireEvent, render } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

// The engine and the frame loader are mocked: these tests check the panel's choices (when to play,
// what the label says, the button), not the physics, which the engine's own tests cover.
const mocks = vi.hoisted(() => ({
  announce: vi.fn(),
  log: vi.fn(),
  reduced: { value: false, listeners: new Set<() => void>() },
  mount: vi.fn(),
  frames: null as null | Promise<{ year0: string; year10: string }>,
  resolveFrames: null as null | ((v: { year0: string; year10: string }) => void),
  rejectFrames: null as null | ((e: Error) => void),
}));
// Like the real hook, the mocked setting re-renders its users when it changes (see setReduced).
vi.mock("@concord-consortium/mass-sims-shared", async (importOriginal) => {
  const { useSyncExternalStore } = await import("react");
  const subscribe = (cb: () => void) => {
    mocks.reduced.listeners.add(cb);
    return () => mocks.reduced.listeners.delete(cb);
  };
  return {
    ...(await importOriginal<typeof import("@concord-consortium/mass-sims-shared")>()),
    useAnnounce: () => mocks.announce,
    useReducedMotion: () => useSyncExternalStore(subscribe, () => mocks.reduced.value),
  };
});

/** Changes the reduced-motion setting, as the OS setting changing mid-session would. */
function setReduced(value: boolean) {
  act(() => {
    mocks.reduced.value = value;
    for (const cb of mocks.reduced.listeners) cb();
  });
}
vi.mock("@concord-consortium/lara-interactive-api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@concord-consortium/lara-interactive-api")>()),
  log: mocks.log,
}));
vi.mock("../../collapse-animation/engine", () => ({ mountCollapse: mocks.mount }));
// Like the real loader, one promise, shared by every caller.
vi.mock("./collapse-frames", () => ({
  loadCollapseFrames: () => {
    mocks.frames ??= new Promise((resolve, reject) => {
      mocks.resolveFrames = resolve;
      mocks.rejectFrames = reject;
    });
    return mocks.frames;
  },
}));

import { caveAltText } from "../../model/cave-art";
import { roofAt } from "../../model/erosion";
import { TIMELINE_VALUES } from "../../model/timeline";
import { createRootStore, RootStoreProvider } from "../../stores/root-store";
import { COLLAPSE_SAID } from "./collapse-figure";
import { CrossSection } from "./cross-section";

const WET_LIMESTONE = { rock: "Limestone", moisture: "Wet" } as const;
const REST_LABEL = caveAltText(WET_LIMESTONE, 0, roofAt(WET_LIMESTONE, 10));
const END_LABEL = caveAltText(WET_LIMESTONE, 0, 0);

/** A fake engine handle, and the `onFinished` it was given. */
function fakeEngine() {
  const handle = { play: vi.fn(), settle: vi.fn(), seek: vi.fn(), stop: vi.fn() };
  let finish = () => {};
  mocks.mount.mockImplementation((_svg, _year10, options) => {
    finish = () => options.onFinished();
    return handle;
  });
  return { handle, finish: () => act(() => finish()) };
}

function setup() {
  const store = createRootStore();
  const view = render(
    <RootStoreProvider store={store}>
      <CrossSection />
    </RootStoreProvider>,
  );
  const region = view.getByRole("region", { name: "Cross Section" });
  return { store, view, region };
}

function sample(store: ReturnType<typeof createRootStore>, letter: string, years: number) {
  act(() => {
    store.ui.selectTrial(letter);
    store.activeTrial.setTimelineIndex(TIMELINE_VALUES.indexOf(years));
    store.takeSample();
  });
}

async function loadFrames() {
  await act(async () => mocks.resolveFrames?.({ year0: "<svg></svg>", year10: "<svg></svg>" }));
}

const figure = (region: HTMLElement) => region.querySelector("[role=img]") as HTMLElement;
const box = (region: HTMLElement) => region.querySelector(".collapse-pic") as HTMLElement;
const replay = (region: HTMLElement) =>
  region.querySelector(".collapse-pic-replay") as HTMLButtonElement;

beforeEach(() => {
  mocks.announce.mockClear();
  mocks.log.mockClear();
  mocks.mount.mockReset();
  mocks.reduced.value = false;
  mocks.frames = null;
  mocks.resolveFrames = null;
});

describe("the collapse in the Cross Section", () => {
  it("opens on year 10's picture, ruler and text, then plays and says what happened", async () => {
    const { handle, finish } = fakeEngine();
    const { store, region } = setup();
    sample(store, "B", 0);
    expect(figure(region)).toHaveAttribute("aria-label", REST_LABEL);
    expect(figure(region).querySelector("img")?.getAttribute("src")).toMatch(
      /\/limestone-wet-10\.svg$/,
    );
    expect(region.querySelector(".collapse-pic-measure")).toHaveTextContent("1,001 mm");
    expect(box(region)).toHaveClass("is-playing");

    await loadFrames();
    expect(handle.play).toHaveBeenCalledTimes(1);
    expect(handle.settle).not.toHaveBeenCalled();
    expect(region.querySelector(".collapse-pic-live svg")).not.toBeNull();
    expect(region.querySelector(".collapse-pic-live")).toHaveAttribute("aria-hidden", "true");
    expect(region.querySelector(".collapse-pic-ghost")).toHaveClass("is-fading");
    expect(store.ui.collapsePlayed).toBe(`B#${store.selectedSample?.id}`);
    // An automatic play is not logged: the row selection already is.
    expect(mocks.log).not.toHaveBeenCalled();

    finish();
    expect(figure(region)).toHaveAttribute("aria-label", END_LABEL);
    expect(box(region)).not.toHaveClass("is-playing");
    expect(region.querySelector(".collapse-pic-ghost")).toBeNull();
    expect(mocks.announce).toHaveBeenCalledWith(COLLAPSE_SAID);
    expect(replay(region)).toHaveAccessibleName("Replay the collapse");
  });

  it("Replay plays again, logs once, announces again, and returns focus", async () => {
    const { handle, finish } = fakeEngine();
    const { store, region } = setup();
    sample(store, "B", 0);
    await loadFrames();
    finish();

    act(() => replay(region).focus());
    fireEvent.click(replay(region));
    expect(handle.play).toHaveBeenCalledTimes(2);
    expect(mocks.log).toHaveBeenCalledTimes(1);
    expect(mocks.log).toHaveBeenCalledWith("collapse_replayed", { trial: "B", years: 0 });
    expect(figure(region)).toHaveAttribute("aria-label", REST_LABEL);
    expect(region.querySelector(".collapse-pic-ghost")).toHaveClass("is-fading");

    // Focus fell to the page while the button was hidden.
    act(() => replay(region).blur());
    finish();
    expect(mocks.announce).toHaveBeenCalledTimes(2);
    expect(replay(region)).toHaveFocus();
  });

  it("under reduced motion, shows the end pose and plays only when asked", async () => {
    mocks.reduced.value = true;
    const { handle } = fakeEngine();
    const { store, region } = setup();
    sample(store, "B", 0);
    expect(figure(region)).toHaveAttribute("aria-label", END_LABEL);
    expect(figure(region).querySelector("img")?.getAttribute("src")).toMatch(
      /\/limestone-wet-0\.svg$/,
    );
    // The roof has collapsed, so no ruler or reading, and no ghost of year 10's.
    expect(region.querySelector(".collapse-pic-ruler")).toBeNull();
    expect(region.querySelector(".collapse-pic-measure")).toBeNull();
    expect(replay(region)).toHaveAccessibleName("Play the collapse");

    await loadFrames();
    expect(handle.settle).toHaveBeenCalledTimes(1);
    expect(handle.play).not.toHaveBeenCalled();

    fireEvent.click(replay(region));
    expect(handle.play).toHaveBeenCalledTimes(1);
    expect(mocks.log).toHaveBeenCalledWith("collapse_replayed", { trial: "B", years: 0 });
    expect(region.querySelector(".collapse-pic-ghost")).toBeNull();
  });

  it("settles instead of playing again when the panel is mounted again on the same sample", async () => {
    const first = fakeEngine();
    const { store, view } = setup();
    sample(store, "B", 0);
    await loadFrames();
    expect(first.handle.play).toHaveBeenCalledTimes(1);
    view.unmount();
    expect(first.handle.stop).toHaveBeenCalled();

    const second = fakeEngine();
    const again = render(
      <RootStoreProvider store={store}>
        <CrossSection />
      </RootStoreProvider>,
    );
    await loadFrames();
    expect(second.handle.settle).toHaveBeenCalledTimes(1);
    expect(second.handle.play).not.toHaveBeenCalled();
    const region = again.getByRole("region", { name: "Cross Section" });
    expect(figure(region)).toHaveAttribute("aria-label", END_LABEL);
  });

  it("stays settled when reduced motion is turned off before the frames load", async () => {
    mocks.reduced.value = true;
    const { handle } = fakeEngine();
    const { store, region } = setup();
    sample(store, "B", 0);
    expect(figure(region)).toHaveAttribute("aria-label", END_LABEL);
    setReduced(false);
    await loadFrames();
    expect(handle.settle).toHaveBeenCalledTimes(1);
    expect(handle.play).not.toHaveBeenCalled();
    expect(figure(region)).toHaveAttribute("aria-label", END_LABEL);
  });

  it("doesn't play on a remount after reduced motion is turned off", async () => {
    mocks.reduced.value = true;
    const first = fakeEngine();
    const { store, view } = setup();
    sample(store, "B", 0);
    await loadFrames();
    expect(first.handle.settle).toHaveBeenCalledTimes(1);
    setReduced(false);
    view.unmount();

    const second = fakeEngine();
    const again = render(
      <RootStoreProvider store={store}>
        <CrossSection />
      </RootStoreProvider>,
    );
    await loadFrames();
    expect(second.handle.settle).toHaveBeenCalledTimes(1);
    expect(second.handle.play).not.toHaveBeenCalled();
    const region = again.getByRole("region", { name: "Cross Section" });
    expect(figure(region)).toHaveAttribute("aria-label", END_LABEL);
  });

  it("plays again after leaving the sample and coming back", async () => {
    const { handle } = fakeEngine();
    const { store, region } = setup();
    sample(store, "B", 0);
    await loadFrames();
    const id = store.selectedSample?.id ?? null;
    act(() => store.ui.selectSample("B", null));
    expect(handle.stop).toHaveBeenCalled();
    expect(store.ui.collapsePlayed).toBeNull();

    const again = fakeEngine();
    act(() => store.ui.selectSample("B", id));
    await loadFrames();
    expect(again.handle.play).toHaveBeenCalledTimes(1);
    expect(figure(region)).toHaveAttribute("aria-label", REST_LABEL);
  });

  // In the two tests below, the other sample's drawing never loads in jsdom, so the collapse's
  // picture stays mounted while the student is away, as it does while a slow drawing loads.
  it("mounts and plays when the student comes back after the frames arrived while away", async () => {
    const { handle } = fakeEngine();
    const { store, region } = setup();
    sample(store, "B", 0);
    const id = store.selectedSample?.id ?? null;
    sample(store, "B", 200000);
    await loadFrames();
    expect(mocks.mount).not.toHaveBeenCalled();

    act(() => store.ui.selectSample("B", id));
    await act(async () => {});
    expect(mocks.mount).toHaveBeenCalledTimes(1);
    expect(handle.play).toHaveBeenCalledTimes(1);
    expect(box(region)).toHaveClass("is-playing");
  });

  it("plays again when the student comes back during a run", async () => {
    const { handle, finish } = fakeEngine();
    const { store, region } = setup();
    sample(store, "B", 0);
    const id = store.selectedSample?.id ?? null;
    await loadFrames();
    expect(handle.play).toHaveBeenCalledTimes(1);

    sample(store, "B", 200000);
    expect(handle.stop).toHaveBeenCalled();
    act(() => store.ui.selectSample("B", id));
    expect(mocks.mount).toHaveBeenCalledTimes(1);
    expect(handle.play).toHaveBeenCalledTimes(2);
    finish();
    expect(box(region)).not.toHaveClass("is-playing");
    expect(replay(region)).toHaveAccessibleName("Replay the collapse");
  });

  it("brings the button back when a retry after a failed load works", async () => {
    const { handle, finish } = fakeEngine();
    const { store, region } = setup();
    sample(store, "B", 0);
    const id = store.selectedSample?.id ?? null;
    // The real loader forgets a failed load, so the next arrival loads again.
    await act(async () => {
      const failed = mocks.frames;
      mocks.frames = null;
      mocks.rejectFrames?.(new Error("offline"));
      await failed?.catch(() => {});
    });
    expect(replay(region)).toBeNull();

    sample(store, "B", 200000);
    act(() => store.ui.selectSample("B", id));
    await loadFrames();
    expect(handle.play).toHaveBeenCalledTimes(1);
    finish();
    expect(replay(region)).toHaveAccessibleName("Replay the collapse");
  });

  it("turning on reduced motion ends a run that started by itself", async () => {
    const { handle } = fakeEngine();
    const { store, region } = setup();
    sample(store, "B", 0);
    await loadFrames();
    expect(handle.play).toHaveBeenCalledTimes(1);

    setReduced(true);
    expect(handle.settle).toHaveBeenCalledTimes(1);
    expect(box(region)).not.toHaveClass("is-playing");
    expect(figure(region)).toHaveAttribute("aria-label", END_LABEL);
    // Settling says nothing: nothing played to its end.
    expect(mocks.announce).not.toHaveBeenCalled();
  });

  it("a run the student asked for goes on when reduced motion is turned on", async () => {
    const { handle, finish } = fakeEngine();
    const { store, region } = setup();
    sample(store, "B", 0);
    await loadFrames();
    finish();
    fireEvent.click(replay(region));
    expect(handle.play).toHaveBeenCalledTimes(2);

    setReduced(true);
    expect(handle.settle).not.toHaveBeenCalled();
    expect(box(region)).toHaveClass("is-playing");
  });

  /** Plays automatically, then presses Replay and leaves during that run, then comes back. */
  async function replayLeaveAndReturn() {
    const engine = fakeEngine();
    const { store, region } = setup();
    sample(store, "B", 0);
    const id = store.selectedSample?.id ?? null;
    await loadFrames();
    engine.finish();
    fireEvent.click(replay(region));
    sample(store, "B", 200000);
    act(() => store.ui.selectSample("B", id));
    // The automatic play, the press, and the automatic play on coming back.
    expect(engine.handle.play).toHaveBeenCalledTimes(3);
    return { ...engine, region };
  }

  it("forgets a press cut short by leaving: reduced motion still ends the next run", async () => {
    const { handle } = await replayLeaveAndReturn();
    setReduced(true);
    expect(handle.settle).toHaveBeenCalledTimes(1);
  });

  it("forgets a press cut short by leaving: the next run doesn't take focus", async () => {
    const { finish, region } = await replayLeaveAndReturn();
    act(() => (document.activeElement as HTMLElement | null)?.blur());
    finish();
    expect(replay(region)).not.toHaveFocus();
  });

  it("hides Replay while another row is selected and its drawing loads", async () => {
    const { finish } = fakeEngine();
    const { store, region } = setup();
    sample(store, "B", 0);
    const id = store.selectedSample?.id ?? null;
    await loadFrames();
    finish();
    expect(replay(region)).not.toBeNull();

    sample(store, "B", 200000);
    // The old picture is still showing, but its button is gone.
    expect(figure(region)).toHaveAttribute("aria-label", END_LABEL);
    expect(replay(region)).toBeNull();

    act(() => store.ui.selectSample("B", id));
    expect(replay(region)).not.toBeNull();
  });

  it("doesn't mount when the student has moved on before the frames arrive", async () => {
    fakeEngine();
    const { store } = setup();
    sample(store, "B", 0);
    sample(store, "A", 200000);
    await loadFrames();
    expect(mocks.mount).not.toHaveBeenCalled();
  });

  it("shows the end pose without a button when the frames can't be used", async () => {
    mocks.mount.mockReturnValue(null);
    const { store, region } = setup();
    sample(store, "B", 0);
    await loadFrames();
    expect(figure(region)).toHaveAttribute("aria-label", END_LABEL);
    expect(figure(region).querySelector("img")?.getAttribute("src")).toMatch(
      /\/limestone-wet-0\.svg$/,
    );
    expect(replay(region)).toBeNull();
    expect(region.querySelector(".collapse-pic-ghost")).toBeNull();
  });
});
