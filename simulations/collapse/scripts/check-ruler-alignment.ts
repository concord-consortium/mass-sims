/**
 * Checks that the sim's measuring ruler lands exactly on the red mark the prototype drew into
 * each limestone drawing.
 *
 *   yarn workspace collapse check-ruler <review folder>
 *
 * The review folder is the one `extract-art` writes. Its `red-mark/` folder holds a copy of each
 * limestone drawing with the prototype's red mark still in it. For each copy, this script:
 *
 * 1. Draws the copy in Chromium at 8× size, with the sim's ruler ink on top (no white halo,
 *    because the wide halo would hide red even when the ruler is a little off).
 * 2. Counts the pixels that are clearly red.
 * 3. Does the same with the committed drawing (no mark) and subtracts that count, because red
 *    parts of the art itself would otherwise count.
 * 4. Moves the ruler 0.25 units sideways and checks that red then shows, to prove the check
 *    can fail. (A move of 0.1 units shows no clearly red pixels, even at 8×: the thin strip
 *    blends with the colors next to it. That is well under one screen pixel.)
 *
 * A difference of 0 at step 3 means the ink covers the whole mark. The script also writes
 * `ruler-review.html` in the review folder: all 64 drawings with the full ruler (halo and ink)
 * on top, so the granite rulers, which have no mark, can be checked by eye.
 *
 * It isn't part of `yarn test` or CI. Run it after a change to `measure-stick.ts` or a re-import.
 */
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
import { type Conditions, roofAt } from "../src/model/erosion";
import {
  STICK_HALO,
  STICK_HALO_WIDTH,
  STICK_INK,
  STICK_INK_WIDTH,
  type Stick,
  stickFor,
  stickSegments,
} from "../src/model/measure-stick";

const here = path.dirname(fileURLToPath(import.meta.url));
const artDir = path.resolve(here, "../src/assets/cave");
const SCALE = 8;
const SHIFT = 0.25;
const YEARS = [
  200000, 150000, 100000, 50000, 20000, 10000, 5000, 2000, 1000, 500, 200, 100, 50, 20, 10, 0,
];
const ROCKS = ["Limestone", "Granite"] as const;
const MOISTURES = ["Dry", "Wet"] as const;

function log(message: string) {
  process.stdout.write(`${message}\n`);
}

function fileName(c: Conditions, years: number) {
  return `${c.rock.toLowerCase()}-${c.moisture.toLowerCase()}-${years}.svg`;
}

function rulerMarkup(stick: Stick, withHalo: boolean) {
  const d = stickSegments(stick)
    .map(([x1, y1, x2, y2]) => `M${x1} ${y1}L${x2} ${y2}`)
    .join("");
  const pass = (stroke: string, width: number) =>
    `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${width}" stroke-linecap="square"/>`;
  return (withHalo ? pass(STICK_HALO, STICK_HALO_WIDTH) : "") + pass(STICK_INK, STICK_INK_WIDTH);
}

/** Puts the ruler inside the drawing, just before the closing `</svg>`. */
function withRuler(svg: string, stick: Stick) {
  const end = svg.lastIndexOf("</svg>");
  if (end < 0) throw new Error("no closing </svg>");
  return `${svg.slice(0, end)}${rulerMarkup(stick, false)}${svg.slice(end)}`;
}

async function main() {
  const reviewDir = process.argv[2];
  if (!reviewDir) throw new Error("usage: check-ruler <review folder>");
  const markDir = path.join(path.resolve(reviewDir), "red-mark");
  const markFiles = readdirSync(markDir).filter((f) => f.endsWith(".svg"));

  const browser = await chromium.launch();
  const page = await browser.newPage();
  // tsx compiles this file with esbuild's keepNames, which wraps named functions in a
  // `__name(...)` call. The callback passed to page.evaluate runs in the browser, where that
  // helper doesn't exist, so define a stand-in.
  await page.addInitScript("globalThis.__name = (fn) => fn;");
  await page.setContent("<!DOCTYPE html><html><body></body></html>");

  const countRed = (svg: string) =>
    page.evaluate(
      async ({ svg, scale }) => {
        const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
        const img = new Image();
        img.src = url;
        await img.decode();
        const canvas = document.createElement("canvas");
        canvas.width = 285 * scale;
        canvas.height = 257 * scale;
        const ctx = canvas.getContext("2d");
        if (!ctx) throw new Error("no 2d context");
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        URL.revokeObjectURL(url);
        const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
        let red = 0;
        for (let i = 0; i < data.length; i += 4) {
          if (data[i] > 180 && data[i + 1] < 90 && data[i + 2] < 90) red++;
        }
        return red;
      },
      { svg, scale: SCALE },
    );

  let checked = 0;
  const failures: string[] = [];
  for (const rock of ["Limestone"] as const) {
    for (const moisture of MOISTURES) {
      for (const years of YEARS) {
        const c: Conditions = { rock, moisture };
        const stick = stickFor(c, years, roofAt(c, years));
        const name = fileName(c, years);
        const hasMark = markFiles.includes(name);
        if (!stick) {
          if (hasMark) failures.push(`${name}: has a red mark but the sim draws no ruler`);
          continue;
        }
        if (!hasMark) {
          failures.push(`${name}: the sim draws a ruler but there's no red-mark copy`);
          continue;
        }
        const marked = readFileSync(path.join(markDir, name), "utf8");
        const plain = readFileSync(path.join(artDir, name), "utf8");
        const baseline = await countRed(withRuler(plain, stick));
        const left = (await countRed(withRuler(marked, stick))) - baseline;
        const shifted = { ...stick, x: stick.x + SHIFT };
        const leftShifted = (await countRed(withRuler(marked, shifted))) - baseline;
        checked++;
        const ok = left === 0 && leftShifted > 0;
        log(`${ok ? "ok  " : "FAIL"} ${name}: red left ${left}, moved ${SHIFT} → ${leftShifted}`);
        if (left !== 0) failures.push(`${name}: ${left} red pixels not covered`);
        if (leftShifted <= 0) failures.push(`${name}: moving the ruler showed no red`);
      }
    }
  }
  const extra = markFiles.filter((f) => !f.startsWith("limestone-"));
  for (const f of extra) failures.push(`${f}: unexpected red-mark copy`);
  await browser.close();

  // The review page: every drawing, with the full ruler drawn over it.
  const cells: string[] = [];
  for (const rock of ROCKS) {
    for (const moisture of MOISTURES) {
      for (const years of YEARS) {
        const c: Conditions = { rock, moisture };
        const stick = stickFor(c, years, roofAt(c, years));
        const name = fileName(c, years);
        const overlay = stick ? `<svg viewBox="0 0 285 257">${rulerMarkup(stick, true)}</svg>` : "";
        cells.push(
          `<figure><div class="pic"><img src="${path.join(artDir, name)}" alt="">${overlay}</div>` +
            `<figcaption>${name}${stick ? "" : " (no ruler)"}</figcaption></figure>`,
        );
      }
    }
  }
  const reviewPage = path.join(path.resolve(reviewDir), "ruler-review.html");
  writeFileSync(
    reviewPage,
    `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Ruler review</title><style>
body{font:12px sans-serif;display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin:12px}
figure{margin:0}.pic{position:relative;aspect-ratio:285/257}
.pic img,.pic svg{position:absolute;inset:0;width:100%;height:100%}
</style></head><body>${cells.join("\n")}</body></html>\n`,
  );

  log(`\nChecked ${checked} limestone drawings. Review page: ${reviewPage}`);
  if (failures.length > 0) {
    throw new Error(`${failures.length} problem(s):\n${failures.join("\n")}`);
  }
  log("All rulers cover their red marks.");
}

main().catch((e) => {
  process.stderr.write(`${e instanceof Error ? e.message : e}\n`);
  process.exit(1);
});
