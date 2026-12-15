/**
 * The two wet limestone frames the collapse is built from, as markup: year 10 (the roof still up)
 * and year 0 (the roof down). About 1.1 MB together, so they are a separate chunk, loaded the
 * first time they are asked for and then kept.
 */
export interface CollapseFrames {
  year0: string;
  year10: string;
}

let loading: Promise<CollapseFrames> | null = null;

export function loadCollapseFrames(): Promise<CollapseFrames> {
  if (!loading) {
    loading = Promise.all([
      import("../../collapse-animation/art/limestone-wet-0.svg?raw"),
      import("../../collapse-animation/art/limestone-wet-10.svg?raw"),
    ]).then(([y0, y10]) => ({ year0: y0.default, year10: y10.default }));
    // A failed load can be tried again the next time.
    loading.catch(() => {
      loading = null;
    });
  }
  return loading;
}
