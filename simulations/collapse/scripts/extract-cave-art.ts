/**
 * Imports the Collapse! cross-section art from the demos prototype (MAS-59 plan, decisions 2–3).
 *
 *   yarn workspace collapse extract-art <path to demos index.html> [--review-dir <dir>]
 *
 * It loads the prototype page in headless Chromium and reads its `CAVE_IMG` table (64 drawings:
 * 4 trials × 16 timeline stops). The page is served through a Playwright route that adds one line
 * to the served copy, so the page's private `CSX` (the collapse animation) and `CAVE_IMG` can be
 * reached. The file on disk is never changed.
 *
 * Outputs (paths relative to `simulations/collapse/`):
 * - `src/assets/cave/<rock>-<weather>-<years>.svg`: every drawing, ruler lines removed, optimized
 *   with SVGO. Wet limestone year 0 is the settled end of the collapse.
 * - `src/assets/cave/thumbs/<same name>.png`: 132 px wide thumbnails, drawn in Chromium.
 * - `src/collapse-animation/art/limestone-wet-{10,0}.svg`: the two frames the animation uses,
 *   exactly as the prototype has them.
 * - `src/model/__fixtures__/stick-fixture.json`: the red ruler mark in each limestone frame.
 * - `src/collapse-animation/__fixtures__/`: reference states of the collapse animation.
 * - `<review dir>/contact-sheet.html`: originals, optimized drawings and thumbnails side by side.
 * - `<review dir>/red-mark/*.svg`: limestone frames with the red mark left in, optimized with the
 *   same SVGO settings, for the ruler alignment check. Not committed: run the check right after
 *   the import.
 *
 * This is a one-time, re-runnable import. It is not part of `yarn build`.
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, extname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium, type Page } from "@playwright/test";
import { type Config, optimize } from "svgo";

// ---- constants -------------------------------------------------------------------------------

/** The prototype's drawing canvas. Every optimized SVG must keep this size and viewBox. */
const CANVAS = { width: 285, height: 257 } as const;
const THUMB_WIDTH = 132;
/** Times (seconds after the first movement) at which the animation's `seek` is recorded. */
const SEEK_TIMES = [0.25, 0.75, 1.5, 3, 6];
/** The red ruler mark: halo and ink lines. Only lines with these strokes are removed. */
const MARK_LINE = /<line\b[^>]*stroke="(?:#FF0000|#FFFFFF)"[^>]*\/>/g;
/** The line added to the served copy of the page, after this anchor. */
const INJECT_ANCHOR = "SIM._settledMarkup = CSX.settledMarkup;";
const INJECT_LINE = "window.__CSX = CSX; window.__CAVE_IMG = CAVE_IMG;";
const ORIGIN = "http://prototype.test";

// convertTransform is off: on the settled year-0 drawing it rewrote a small rotation as a turn
// about a far-away point, and rounding that angle moved a rubble grain into the open cave.
const SVGO_CONFIG: Config = {
  multipass: false,
  floatPrecision: 2,
  plugins: [
    {
      name: "preset-default",
      params: { overrides: { cleanupIds: false, convertTransform: false } },
    },
  ],
};

// ---- paths -----------------------------------------------------------------------------------

const SIM_DIR = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = {
  art: join(SIM_DIR, "src/assets/cave"),
  thumbs: join(SIM_DIR, "src/assets/cave/thumbs"),
  frames: join(SIM_DIR, "src/collapse-animation/art"),
  collapseFixtures: join(SIM_DIR, "src/collapse-animation/__fixtures__"),
  stickFixture: join(SIM_DIR, "src/model/__fixtures__/stick-fixture.json"),
};

// ---- page-side types -------------------------------------------------------------------------

type CaveImg = Record<string, Record<string, string>>;
interface Csx {
  mount(fig: Element, off?: boolean): unknown;
  seek(t: number): void;
  settle(): void;
  stop(): void;
}
declare global {
  interface Window {
    __CSX?: Csx;
    __CAVE_IMG?: CaveImg;
  }
}
declare const SIM: {
  selectedTrial: string;
  _settledMarkup(art: string): string | null;
  _renderData(row: { years: number; roof: number; rate: number } | null): void;
};

// ---- helpers ---------------------------------------------------------------------------------

function fail(message: string): never {
  throw new Error(message);
}

/** "Limestone|Wet", 10 → "limestone-wet-10" */
function fileName(conditions: string, years: number): string {
  return `${conditions.toLowerCase().replace("|", "-")}-${years}`;
}

function svgo(svg: string, label: string): string {
  const out = optimize(svg, SVGO_CONFIG).data;
  const root = out.match(/^<svg\b[^>]*>/)?.[0] ?? fail(`${label}: no root <svg> after SVGO`);
  for (const [name, value] of [
    ["width", String(CANVAS.width)],
    ["height", String(CANVAS.height)],
    ["viewBox", `0 0 ${CANVAS.width} ${CANVAS.height}`],
  ]) {
    if (!root.includes(` ${name}="${value}"`)) fail(`${label}: SVGO changed ${name} (${root})`);
  }
  const before = ids(svg);
  const after = ids(out);
  if (before.join() !== after.join()) fail(`${label}: SVGO changed the ids`);
  return out;
}

function ids(svg: string): string[] {
  return [...svg.matchAll(/\bid="([^"]*)"/g)].map((m) => m[1]).sort();
}

interface MarkLine {
  stroke: string;
  strokeWidth: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

function parseMark(svg: string): MarkLine[] {
  return [...svg.matchAll(MARK_LINE)].map(([line]) => {
    const attr = (name: string) =>
      line.match(new RegExp(`\\b${name}="([^"]*)"`))?.[1] ?? fail(`mark line missing ${name}`);
    return {
      stroke: attr("stroke"),
      strokeWidth: Number(attr("stroke-width")),
      x1: Number(attr("x1")),
      y1: Number(attr("y1")),
      x2: Number(attr("x2")),
      y2: Number(attr("y2")),
    };
  });
}

/** The vertical red line: its x, and its top and bottom y. */
function markSummary(lines: MarkLine[]) {
  const ink = lines.filter((l) => l.stroke === "#FF0000");
  const stem = ink.find((l) => l.x1 === l.x2) ?? fail("red mark has no vertical line");
  return { x: stem.x1, top: Math.min(stem.y1, stem.y2), bottom: Math.max(stem.y1, stem.y2) };
}

/**
 * The engine numbers the clipPaths it makes (`cs-clip-<n>`) from a counter shared by the whole
 * page, so every mount gets new numbers. Renumber them so the lowest in `svg` is 0.
 */
function renumberClips(svg: string): string {
  const numbers = [...svg.matchAll(/cs-clip-(\d+)/g)].map((m) => Number(m[1]));
  if (!numbers.length) return svg;
  const low = Math.min(...numbers);
  return svg.replace(/cs-clip-(\d+)/g, (_, n) => `cs-clip-${Number(n) - low}`);
}

function log(message: string) {
  process.stdout.write(`${message}\n`);
}

/** JSON files written this run, formatted with Biome at the end so `yarn lint` passes. */
const jsonWritten: string[] = [];

function writeText(path: string, content: string | Buffer) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, content);
}

function writeJson(path: string, value: unknown) {
  writeText(path, `${JSON.stringify(value, null, 2)}\n`);
  jsonWritten.push(path);
}

function dataUrlBytes(url: string): Buffer {
  return Buffer.from(url.slice(url.indexOf(",") + 1), "base64");
}

function svgDataUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

/** The prototype's own thumbnail method (`caveThumbSrc`): an <img> drawn onto a canvas. */
async function thumbnail(page: Page, svg: string): Promise<Buffer> {
  const url = await page.evaluate(
    async ({ src, width }) => {
      const img = new Image();
      img.src = src;
      await img.decode();
      const c = document.createElement("canvas");
      c.width = width;
      c.height = Math.round(width * (img.naturalHeight / img.naturalWidth)) || 110;
      c.getContext("2d")?.drawImage(img, 0, 0, c.width, c.height);
      return c.toDataURL("image/png");
    },
    { src: svgDataUrl(svg), width: THUMB_WIDTH },
  );
  return dataUrlBytes(url);
}

interface PixelDiff {
  /** Pixels (at 2× scale) where any color channel differs by more than 16 of 255. */
  changed: number;
  /** The largest difference in any channel, 0–255. */
  maxDelta: number;
  /** PNG: the original, faded, with changed pixels in magenta. */
  png: Buffer;
}

/** Draws two SVGs at 2× in Chromium and counts the pixels that differ. */
async function pixelDiff(page: Page, a: string, b: string): Promise<PixelDiff> {
  const result = await page.evaluate(
    async ({ srcA, srcB, w, h }) => {
      const draw = async (src: string) => {
        const img = new Image();
        img.src = src;
        await img.decode();
        const c = document.createElement("canvas");
        c.width = w * 2;
        c.height = h * 2;
        const ctx = c.getContext("2d") as CanvasRenderingContext2D;
        ctx.drawImage(img, 0, 0, c.width, c.height);
        return { c, data: ctx.getImageData(0, 0, c.width, c.height) };
      };
      const A = await draw(srcA);
      const B = await draw(srcB);
      const out = A.c.getContext("2d") as CanvasRenderingContext2D;
      const view = out.getImageData(0, 0, A.c.width, A.c.height);
      let changed = 0;
      let maxDelta = 0;
      for (let i = 0; i < A.data.data.length; i += 4) {
        let d = 0;
        for (let k = 0; k < 4; k++)
          d = Math.max(d, Math.abs(A.data.data[i + k] - B.data.data[i + k]));
        maxDelta = Math.max(maxDelta, d);
        if (d > 16) {
          changed++;
          view.data.set([255, 0, 255, 255], i);
        } else {
          for (let k = 0; k < 3; k++) view.data[i + k] = 255 - (255 - view.data[i + k]) * 0.25;
        }
      }
      out.putImageData(view, 0, 0);
      return { changed, maxDelta, png: A.c.toDataURL("image/png") };
    },
    { srcA: svgDataUrl(a), srcB: svgDataUrl(b), w: CANVAS.width, h: CANVAS.height },
  );
  return { ...result, png: dataUrlBytes(result.png) };
}

// ---- the prototype page ----------------------------------------------------------------------

async function openPrototype(
  htmlPath: string,
): Promise<{ page: Page; close: () => Promise<void> }> {
  const html = readFileSync(htmlPath, "utf8");
  const parts = html.split(INJECT_ANCHOR);
  if (parts.length !== 2) fail(`expected "${INJECT_ANCHOR}" exactly once in ${htmlPath}`);
  const served = parts.join(`${INJECT_ANCHOR}\n${INJECT_LINE}`);
  const root = dirname(htmlPath);

  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.on("pageerror", (e) => log(`prototype page error: ${e.message}`));
  // tsx compiles this file with esbuild's keepNames, which wraps named functions in a
  // `__name(...)` call. The callbacks passed to page.evaluate run in the browser, where that
  // helper doesn't exist, so define a no-op one there.
  await page.addInitScript("globalThis.__name = (fn) => fn;");
  await page.route(`${ORIGIN}/**`, async (route) => {
    const path = decodeURIComponent(new URL(route.request().url()).pathname);
    if (path === "/" || path === "/index.html") {
      await route.fulfill({ body: served, contentType: "text/html; charset=utf-8" });
      return;
    }
    const file = join(root, path);
    if (relative(root, file).startsWith("..")) return route.abort();
    try {
      const types: Record<string, string> = {
        ".svg": "image/svg+xml",
        ".png": "image/png",
        ".woff2": "font/woff2",
        ".woff": "font/woff",
        ".ttf": "font/ttf",
      };
      await route.fulfill({
        body: readFileSync(file),
        contentType: types[extname(file).toLowerCase()],
      });
    } catch {
      await route.fulfill({ status: 404 });
    }
  });
  await page.goto(`${ORIGIN}/index.html?sim=collapse`);
  await page.waitForFunction(() => !!window.__CSX && !!window.__CAVE_IMG, null, {
    timeout: 60_000,
  });
  return { page, close: () => browser.close() };
}

// ---- the collapse fixtures -------------------------------------------------------------------

/**
 * Records reference states of the collapse. Each state starts from a fresh mount of the untouched
 * year-0 frame, because the engine restacks pieces as they fall and a `seek` starts from whatever
 * order the last one left.
 *
 * - `mounted.svg`: the drawing just after mounting (looks exactly like year 10). Its elements, in
 *   document order (`svg.getElementsByTagName("*")`), are numbered from 0; that number names an
 *   element in the other files.
 * - `seek-<t>.json` and `settled.json`:
 *   - `order`: the elements' new document order, as runs `[first number, count]`;
 *   - `changes`: `[number, tag, { attribute: value }]` for every element whose attributes differ
 *     from `mounted.svg`. A `null` value means the attribute was removed.
 */
async function captureCollapse(page: Page) {
  return page.evaluate(
    ({ times }) => {
      const csx = window.__CSX as Csx;
      const art = (window.__CAVE_IMG as CaveImg)[0]["Limestone|Wet"];
      // See renumberClips: each mount's clipPath numbers are shifted so its lowest is 0.
      let low = 0;
      const renumber = (s: string) =>
        s.replace(/cs-clip-(\d+)/g, (_, n) => `cs-clip-${Number(n) - low}`);
      const attrsOf = (el: Element) => {
        const attrs: Record<string, string> = {};
        for (const a of Array.from(el.attributes)) attrs[a.name] = renumber(a.value);
        return attrs;
      };
      const mountFresh = () => {
        const fig = document.createElement("div");
        fig.innerHTML = art;
        if (!csx.mount(fig)) throw new Error("CSX.mount refused the year-0 art");
        const svg = fig.querySelector("svg") as SVGSVGElement;
        const clipNumbers = Array.from(svg.querySelectorAll('clipPath[id^="cs-clip-"]'), (c) =>
          Number(c.id.slice("cs-clip-".length)),
        );
        low = clipNumbers.length ? Math.min(...clipNumbers) : 0;
        const els = Array.from(svg.getElementsByTagName("*"));
        const numbers = new Map(els.map((el, i) => [el, i]));
        return { svg, els, numbers };
      };

      const first = mountFresh();
      const mounted = renumber(first.svg.outerHTML);
      const base = first.els.map((el) => ({ tag: el.tagName, attrs: attrsOf(el) }));

      const capture = (run: () => void) => {
        const { svg, numbers } = mountFresh();
        if (renumber(svg.outerHTML) !== mounted)
          throw new Error("two mounts gave different drawings");
        run();
        const now = Array.from(svg.getElementsByTagName("*"));
        if (now.length !== base.length) throw new Error("element count changed");
        const order: [number, number][] = [];
        const changes: [number, string, Record<string, string | null>][] = [];
        for (const el of now) {
          const i = numbers.get(el);
          if (i === undefined) throw new Error("the engine added an element");
          const last = order[order.length - 1];
          if (last && last[0] + last[1] === i) last[1]++;
          else order.push([i, 1]);
          const attrs = attrsOf(el);
          const delta: Record<string, string | null> = {};
          for (const n of new Set([...Object.keys(attrs), ...Object.keys(base[i].attrs)])) {
            const v = n in attrs ? attrs[n] : null;
            if (v !== (n in base[i].attrs ? base[i].attrs[n] : null)) delta[n] = v;
          }
          if (Object.keys(delta).length) changes.push([i, el.tagName, delta]);
        }
        changes.sort((x, y) => x[0] - y[0]);
        return { order, changes, outer: renumber(svg.outerHTML) };
      };

      const seeks = times.map((t) => ({ t, ...capture(() => csx.seek(t)) }));
      const settled = capture(() => csx.settle());
      csx.stop();
      return { mounted, elementCount: base.length, seeks, settled };
    },
    { times: SEEK_TIMES },
  );
}

/** Year 10's ghost ruler and reading, as the panel shows them when wet limestone year 0 opens. */
async function captureGhost(page: Page) {
  return page.evaluate(() => {
    SIM.selectedTrial = "B";
    SIM._renderData({ years: 0, roof: 0, rate: 0 });
    window.__CSX?.stop();
    const group = document.querySelector(".collapse-data-pic [data-cs-stick]");
    const measure = document.querySelector(".collapse-data-pic .collapse-pic-measure");
    if (!group || !measure) throw new Error("no ghost ruler on wet limestone year 0");
    const visible = Array.from(measure.childNodes)
      .filter((n) => n.nodeType === Node.TEXT_NODE)
      .map((n) => n.textContent)
      .join("");
    const lines = Array.from(group.querySelectorAll("line"), (l) => {
      const attrs: Record<string, string> = {};
      for (const a of Array.from(l.attributes)) attrs[a.name] = a.value;
      return attrs;
    });
    return {
      markup: group.innerHTML,
      lines,
      reading: visible,
      readingWithLabel: measure.textContent,
      ariaHidden: measure.getAttribute("aria-hidden"),
    };
  });
}

// ---- contact sheet ---------------------------------------------------------------------------

interface SheetRow {
  name: string;
  original: string;
  optimized: string;
  thumb: string;
  diffPng: string;
  diff: { changed: number; maxDelta: number };
  bytes: { original: number; optimized: number; thumb: number };
}

function contactSheet(rows: SheetRow[], reviewDir: string): string {
  const kb = (n: number) => `${(n / 1024).toFixed(0)} KB`;
  const href = (p: string) => relative(reviewDir, p).split("\\").join("/");
  const body = rows
    .map(
      (r) => `<tr>
  <th>${r.name}</th>
  <td><img src="${href(r.original)}" width="285" height="257" alt=""><br>${kb(r.bytes.original)}</td>
  <td><img src="${href(r.optimized)}" width="285" height="257" alt=""><br>${kb(r.bytes.optimized)}</td>
  <td><img src="${href(r.diffPng)}" width="285" height="257" alt=""><br>${r.diff.changed} px changed, max Δ ${r.diff.maxDelta}</td>
  <td><img src="${href(r.thumb)}" alt=""><br>${kb(r.bytes.thumb)}</td>
</tr>`,
    )
    .join("\n");
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Collapse! cave art: contact sheet</title>
<style>
  body { font: 13px system-ui, sans-serif; margin: 16px; }
  table { border-collapse: collapse; }
  th, td { border: 1px solid #ccc; padding: 6px; vertical-align: top; text-align: left; }
  thead th { position: sticky; top: 0; background: #fff; }
  img { display: block; image-rendering: auto; }
</style>
</head>
<body>
<h1>Collapse! cave art: contact sheet</h1>
<p>Original: the prototype's drawing with the ruler lines removed. Optimized: after SVGO
(2 decimal places, transforms left as they are). Difference: both drawn at 2× in Chromium; magenta marks pixels where a color
channel differs by more than 16 of 255. Thumbnail: the 132 px PNG.</p>
<table>
<thead><tr><th>Drawing</th><th>Original</th><th>Optimized</th><th>Difference</th><th>Thumbnail</th></tr></thead>
<tbody>
${body}
</tbody>
</table>
</body>
</html>
`;
}

// ---- main ------------------------------------------------------------------------------------

function parseArgs() {
  const args = process.argv.slice(2);
  const cwd = process.env.INIT_CWD ?? process.cwd();
  let html: string | undefined;
  let reviewDir = join(tmpdir(), "collapse-cave-art-review");
  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--review-dir")
      reviewDir = resolve(cwd, args[++i] ?? fail("--review-dir needs a path"));
    else html = resolve(cwd, args[i]);
  }
  if (!html) fail("usage: extract-art <path to demos index.html> [--review-dir <dir>]");
  return { html, reviewDir };
}

async function main() {
  const { html, reviewDir } = parseArgs();
  const { page, close } = await openPrototype(html);
  try {
    const caveImg = await page.evaluate(() => window.__CAVE_IMG as CaveImg);
    const years = Object.keys(caveImg)
      .map(Number)
      .sort((a, b) => b - a);
    const conditions = Object.keys(caveImg[years[0]]).sort();
    if (years.length !== 16 || conditions.length !== 4) {
      fail(`expected 16 years × 4 conditions, got ${years.length} × ${conditions.length}`);
    }

    const settledRaw = await page.evaluate(() =>
      SIM._settledMarkup((window.__CAVE_IMG as CaveImg)[0]["Limestone|Wet"]),
    );
    if (!settledRaw) fail("SIM._settledMarkup returned nothing for wet limestone year 0");
    const settled = renumberClips(settledRaw);

    // Clear old output. In src/assets/cave only the drawings and thumbnails: its README stays. In
    // the review folder only what this script writes, since the folder may be one the user chose.
    for (const dir of [OUT.thumbs, OUT.frames, OUT.collapseFixtures]) {
      rmSync(dir, { recursive: true, force: true });
    }
    for (const name of ["red-mark", "original", "diff", "contact-sheet.html"]) {
      rmSync(join(reviewDir, name), { recursive: true, force: true });
    }
    for (const file of existsSync(OUT.art) ? readdirSync(OUT.art) : []) {
      if (file.endsWith(".svg")) rmSync(join(OUT.art, file));
    }

    const stickFixture: Record<string, unknown> = {};
    const rows: SheetRow[] = [];
    for (const cond of conditions) {
      for (const yr of years) {
        const name = fileName(cond, yr);
        const raw = caveImg[yr][cond] ?? fail(`no art for ${cond} ${yr}`);
        const source = cond === "Limestone|Wet" && yr === 0 ? settled : raw;

        const mark = parseMark(source);
        const expected = cond.startsWith("Limestone") && !(cond === "Limestone|Wet" && yr === 0);
        if (mark.length !== (expected ? 6 : 0)) {
          fail(`${name}: expected ${expected ? 6 : 0} ruler lines, found ${mark.length}`);
        }
        const stripped = source.replace(MARK_LINE, "");
        const lineCount = (s: string) => (s.match(/<line\b/g) ?? []).length;
        if (lineCount(source) - lineCount(stripped) !== mark.length) {
          fail(`${name}: removed lines other than the ruler mark`);
        }

        const optimized = svgo(stripped, name);
        const artPath = join(OUT.art, `${name}.svg`);
        writeText(artPath, optimized);

        const thumb = await thumbnail(page, stripped);
        const thumbPath = join(OUT.thumbs, `${name}.png`);
        writeText(thumbPath, thumb);

        if (mark.length) {
          const key = `${cond}|${yr}`;
          stickFixture[key] = { ...markSummary(mark), lines: mark };
          writeText(join(reviewDir, "red-mark", `${name}.svg`), svgo(source, `${name} (red mark)`));
        }

        const originalPath = join(reviewDir, "original", `${name}.svg`);
        writeText(originalPath, stripped);
        const diff = await pixelDiff(page, stripped, optimized);
        const diffPath = join(reviewDir, "diff", `${name}.png`);
        writeText(diffPath, diff.png);
        rows.push({
          name,
          original: originalPath,
          optimized: artPath,
          thumb: thumbPath,
          diffPng: diffPath,
          diff: { changed: diff.changed, maxDelta: diff.maxDelta },
          bytes: {
            original: Buffer.byteLength(stripped),
            optimized: Buffer.byteLength(optimized),
            thumb: thumb.length,
          },
        });
        log(
          `${name}: ${(Buffer.byteLength(optimized) / 1024).toFixed(0)} KB, ` +
            `thumb ${(thumb.length / 1024).toFixed(1)} KB, ${diff.changed} px differ`,
        );
      }
    }
    writeJson(OUT.stickFixture, stickFixture);

    // The two frames the animation uses: exactly as the prototype has them.
    for (const yr of [10, 0]) {
      const path = join(OUT.frames, `limestone-wet-${yr}.svg`);
      writeText(path, caveImg[yr]["Limestone|Wet"]);
      if (readFileSync(path, "utf8") !== caveImg[yr]["Limestone|Wet"]) fail(`${path} differs`);
    }

    const collapse = await captureCollapse(page);
    if (collapse.settled.outer !== settled) {
      fail("CSX.settle() and SIM._settledMarkup() ended on different poses");
    }
    writeText(join(OUT.collapseFixtures, "mounted.svg"), collapse.mounted);
    for (const s of collapse.seeks) {
      writeJson(join(OUT.collapseFixtures, `seek-${s.t}.json`), {
        t: s.t,
        elementCount: collapse.elementCount,
        order: s.order,
        changes: s.changes,
      });
    }
    writeJson(join(OUT.collapseFixtures, "settled.json"), {
      elementCount: collapse.elementCount,
      order: collapse.settled.order,
      changes: collapse.settled.changes,
    });
    writeJson(join(OUT.collapseFixtures, "ghost-ruler.json"), await captureGhost(page));

    execFileSync(
      join(SIM_DIR, "../../node_modules/.bin/biome"),
      ["format", "--write", ...jsonWritten],
      {
        stdio: "ignore",
      },
    );

    writeText(join(reviewDir, "contact-sheet.html"), contactSheet(rows, reviewDir));
    log(`\nContact sheet: ${join(reviewDir, "contact-sheet.html")}`);
  } finally {
    await close();
  }
}

main().catch((e) => {
  process.stderr.write(`${e instanceof Error ? e.message : e}\n`);
  process.exit(1);
});
