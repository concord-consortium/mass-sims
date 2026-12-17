# Cave cross-section art

The cross-section drawings for Collapse!: one per trial and timeline stop (4 × 16 = 64).

- `<rock>-<weather>-<years>.svg`: the large drawings, optimized with SVGO (2 decimal places,
  ids and transforms unchanged). Each keeps `width="285" height="257" viewBox="0 0 285 257"`.
- `thumbs/<same name>.png`: 132 px wide thumbnails for the table rows.

None of the drawings contain the measuring ruler; the sim draws it. `limestone-wet-0` shows the
end of the collapse (the settled pose of the animation), in both the drawing and the thumbnail.

## Where it comes from

The art is copied from the Mass Sims prototype: the `demos` repo, branch `masssims`, file
`index.html` (its `CAVE_IMG` table), at commit `e28951f` (v1.52). The art and the collapse are
unchanged at `e11f1b5` (v1.54). The prototype is the source of truth for the art. Don't edit these
files by hand.

## Re-running the import

If the art changes in the prototype, re-run the import and update the commit above:

```sh
yarn workspace collapse extract-art <path to demos index.html>
```

The script is `simulations/collapse/scripts/extract-cave-art.ts`. It needs Playwright's Chromium
(`yarn playwright:install`). It is not part of `yarn build`. It also rewrites:

- `src/collapse-animation/art/`: the two wet limestone frames (years 10 and 0) the collapse
  animation uses, exactly as the prototype has them;
- `src/collapse-animation/__fixtures__/`: reference states of the collapse animation;
- `src/model/__fixtures__/stick-fixture.json`: the prototype's red ruler mark in each limestone
  frame.

It also writes a review folder, outside the repo by default, and prints its path. Use
`--review-dir <dir>` to choose the folder. It holds:

- `contact-sheet.html`: original, optimized, pixel difference and thumbnail for every drawing;
- `red-mark/`: limestone drawings with the red mark left in, for the ruler alignment check. These
  are not committed, so run the check right after the import.

The contact sheet's images are in `original/` and `diff/`. Each run replaces only these four
items, so the folder can be one that holds other files.
