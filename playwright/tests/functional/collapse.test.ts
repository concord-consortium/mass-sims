import { expect, type Locator, test } from "@playwright/test";
import { CollapsePage } from "../../pages/collapse-page";

// Collapse functional spec: runs once per target width. Covers the timeline's pointer behavior, the
// data table's keyboard path and layout, and the cross-section drawings, with the real layout and
// real input, which the jsdom tests can only approximate.

let collapse: CollapsePage;

test.beforeEach(async ({ page }) => {
  collapse = new CollapsePage(page);
  await collapse.goto();
});

test.describe("Timeline pointer input", () => {
  test("pressing a landmark's dot snaps to that value and focuses the slider", async ({ page }) => {
    // Stops 0, 1, 4, and 5 (200,000 / 100,000 / 20 / 0) are also landable values.
    for (const [stop, value] of [
      [1, "100000"],
      [4, "20"],
      [5, "0"],
      [0, "200000"],
    ] as const) {
      const dot = await collapse.stopDotCenter(stop);
      await page.mouse.click(dot.x, dot.y);
      await expect(collapse.timelineSlider).toHaveAttribute("aria-valuenow", value);
    }
    await expect(collapse.timelineSlider).toBeFocused();
    await expect(collapse.timelineTrack).not.toHaveClass(/\bdragging\b/);
  });

  test("pressing a landmark's icon or label snaps to that value", async ({ page }) => {
    const track = await collapse.timelineTrack.boundingBox();
    if (!track) throw new Error("track not found");
    // The museum (20) and collapse (0) icons are the tallest, so their tops are the highest press
    // points on the timeline.
    for (const [stop, value] of [
      [4, "20"],
      [5, "0"],
    ] as const) {
      // Back to 200,000 first, so the flag is at the far left and not over the icon.
      await collapse.timelineSlider.focus();
      await page.keyboard.press("Home");
      const art = await collapse.stopPartBox(stop, "art");
      const y = art.y + 2;
      expect(y - track.y).toBeLessThan(11);
      await page.mouse.click(art.x + art.width / 2, y);
      await expect(collapse.timelineSlider).toHaveAttribute("aria-valuenow", value);
    }
    const label = await collapse.stopPartBox(1, "label");
    await page.mouse.click(label.x + label.width / 2, label.y + label.height / 2);
    await expect(collapse.timelineSlider).toHaveAttribute("aria-valuenow", "100000");
  });

  test("pressing the flag off center keeps the value; dragging moves the handle, not the pointer", async ({
    page,
  }) => {
    // 500, in the dense 5,000 → 20 stretch, where neighboring values are closest together.
    await collapse.timelineSlider.focus();
    await page.keyboard.press("End");
    for (let i = 0; i < 6; i++) await page.keyboard.press("ArrowLeft");
    await expect(collapse.timelineSlider).toHaveAttribute("aria-valuenow", "500");

    const flag = await collapse.timelineSlider.boundingBox();
    if (!flag) throw new Error("flag not found");
    const grab = { x: flag.x + 8, y: flag.y + flag.height / 2 };
    const offset = grab.x - (await collapse.handleX());
    expect(Math.abs(offset)).toBeGreaterThan(60);

    await page.mouse.move(grab.x, grab.y);
    await page.mouse.down();
    await expect(collapse.timelineTrack).toHaveClass(/\bdragging\b/);
    await page.mouse.move(grab.x + 1, grab.y);
    await expect(collapse.timelineSlider).toHaveAttribute("aria-valuenow", "500");

    // Drag so the handle (pointer minus the grab offset) lands on the 20 dot.
    const dot20 = await collapse.stopDotCenter(4);
    await page.mouse.move(dot20.x + offset, grab.y, { steps: 5 });
    await expect(collapse.timelineSlider).toHaveAttribute("aria-valuenow", "20");
    await page.mouse.up();
    await expect(collapse.timelineTrack).not.toHaveClass(/\bdragging\b/);
  });

  test("pressing the flag focuses the slider, so the arrow keys work at once", async ({ page }) => {
    await collapse.laterButton.click();
    await expect(collapse.laterButton).toBeFocused();
    await expect(collapse.timelineSlider).toHaveAttribute("aria-valuenow", "150000");

    const flag = await collapse.timelineSlider.boundingBox();
    if (!flag) throw new Error("flag not found");
    await page.mouse.click(flag.x + flag.width / 2, flag.y + flag.height / 2);
    await expect(collapse.timelineSlider).toBeFocused();
    await page.keyboard.press("ArrowRight");
    await expect(collapse.timelineSlider).toHaveAttribute("aria-valuenow", "100000");
  });

  test("a right-click on the stops changes nothing", async ({ page }) => {
    const dot = await collapse.stopDotCenter(1);
    await page.mouse.click(dot.x, dot.y, { button: "right" });
    await expect(collapse.timelineSlider).toHaveAttribute("aria-valuenow", "200000");
    await expect(collapse.timelineTrack).not.toHaveClass(/\bdragging\b/);
  });
});

test.describe("Data table", () => {
  test("keyboard: Tab to a row, arrow down, delete; selection follows focus", async ({ page }) => {
    for (const years of [200000, 100000, 0]) await collapse.sampleAt(years);
    // The last heading is the tab stop just before the first row.
    await collapse.sortButton("Weathered rock (mm)").focus();
    await page.keyboard.press("Tab");
    await expect(collapse.sampleRow(200000)).toBeFocused();
    await expect(collapse.sampleRow(200000)).toHaveClass(/\bkb-focus\b/);
    await expect(collapse.sampleRow(200000)).toHaveAttribute("aria-current", "true");

    await page.keyboard.press("ArrowDown");
    await expect(collapse.sampleRow(100000)).toBeFocused();
    await expect(collapse.sampleRow(100000)).toHaveAttribute("aria-current", "true");
    // Selecting must not drop the keyboard ring.
    await expect(collapse.sampleRow(100000)).toHaveClass(/\bkb-focus\b/);
    await expect(collapse.crossSectionCaption).toHaveText("100,000 yr before collapse");
    // Enter still turns the selection off.
    await page.keyboard.press("Enter");
    await expect(collapse.sampleRow(100000)).not.toHaveAttribute("aria-current");

    await page.keyboard.press("ArrowRight");
    await expect(collapse.deleteButton(100000)).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(collapse.tableRows).toHaveCount(2);
    // Same position: the row that moved up into it, on its delete button, which selects that row.
    await expect(collapse.deleteButton(0)).toBeFocused();
    await expect(collapse.crossSectionCaption).toHaveText("0 yr before collapse");
  });

  test("a click focuses a row without the keyboard ring", async () => {
    await collapse.sampleButton.click();
    await collapse.sampleRow(200000).click();
    await expect(collapse.sampleRow(200000)).toBeFocused();
    await expect(collapse.sampleRow(200000)).not.toHaveClass(/\bkb-focus\b/);
  });

  test("limestone + wet collapses at year 0", async ({ page }) => {
    await collapse.selectTrial("B");
    await collapse.timelineSlider.focus();
    await page.keyboard.press("End");
    await collapse.sampleButton.click();
    await expect(collapse.sampleRow(0).getByRole("cell").nth(3)).toHaveText("0");
    await expect(collapse.sampleRow(0)).toHaveAttribute("aria-label", /, collapsed$/);
  });

  test("the average row sits on the table's bottom edge", async () => {
    await collapse.sampleButton.click();
    const scroller = await collapse.tableScroller.boundingBox();
    const foot = await collapse.averageRow.boundingBox();
    if (!scroller || !foot) throw new Error("table not found");
    expect(Math.abs(scroller.y + scroller.height - (foot.y + foot.height))).toBeLessThanOrEqual(1);
  });

  test("with many rows, the rows scroll and the header and average row stay put", async ({
    page,
  }, testInfo) => {
    test.skip(!testInfo.project.name.endsWith("-767"), "checked at the narrowest width");
    for (const years of [200000, 150000, 100000, 50000, 20000, 10000]) {
      await collapse.sampleAt(years);
    }
    const head = page.locator(".collapse-thead th").nth(1);
    const box = async () => ({
      head: await head.boundingBox(),
      foot: await collapse.averageRow.locator("th").boundingBox(),
      first: await collapse.tableRows.first().boundingBox(),
    });
    // The newest row was scrolled into view, so scroll back to the top first.
    await collapse.tableScroller.evaluate((el) => {
      el.scrollTop = 0;
    });
    const before = await box();
    const scrolls = await collapse.tableScroller.evaluate((el) => {
      el.scrollTop = el.scrollHeight;
      return el.scrollTop > 0;
    });
    expect(scrolls).toBe(true);
    const after = await box();
    expect(after.head).toEqual(before.head);
    expect(after.foot).toEqual(before.foot);
    expect(after.first?.y).toBeLessThan(before.first?.y ?? 0);
  });

  test("pointing at any part of a heading's label hits that heading's sort button", async ({
    page,
  }) => {
    await collapse.sampleButton.click();
    // The label's and icon's outer edges, where a neighboring column would take the press. Polled:
    // until the webfonts load, the headings have the fallback font's widths, and the spacing is
    // measured again once they land.
    const misses = () =>
      page.evaluate(() => {
        const out: string[] = [];
        for (const button of document.querySelectorAll<HTMLElement>(".collapse-th-sort")) {
          for (const part of [".collapse-th-lines", ".collapse-sort-ico"]) {
            const box = button.querySelector(part)?.getBoundingClientRect();
            if (!box) throw new Error(`${button.textContent} has no ${part}`);
            for (const x of [box.left + 1, box.right - 1]) {
              const hit = document.elementFromPoint(x, box.top + box.height / 2);
              if (hit?.closest(".collapse-th-sort") !== button)
                out.push(`${button.textContent} ${part}`);
            }
          }
        }
        return out;
      });
    await expect.poll(misses).toEqual([]);
  });
});

/** Waits for an image to finish loading, and returns its natural width (0 if it failed). */
async function loadedWidth(img: Locator): Promise<number> {
  await expect.poll(() => img.evaluate((el: HTMLImageElement) => el.complete)).toBe(true);
  return img.evaluate((el: HTMLImageElement) => el.naturalWidth);
}

test.describe("Cross Section", () => {
  test("a selected row shows its drawing, with the ruler on it and its reading", async () => {
    await collapse.sampleAt(200000);
    await expect(collapse.crossSectionFigure).toHaveAccessibleName(
      /^Cross-section, 200,000 years before collapse\. .*limestone .*under 12,000 millimeters/,
    );
    expect(await loadedWidth(collapse.crossSectionDrawing)).toBe(285);
    await expect(collapse.crossSectionReading).toHaveText("12,000 mm");
    // The ruler's overlay covers the drawing exactly, so the ruler lines up with the art.
    const drawing = await collapse.crossSectionDrawing.boundingBox();
    const ruler = await collapse.crossSectionRuler.boundingBox();
    expect(ruler).toEqual(drawing);
  });

  test("rows show their thumbnails in the data table and in Compare Trials", async ({ page }) => {
    for (const years of [200000, 0]) await collapse.sampleAt(years);
    for (const years of [200000, 0]) {
      expect(await loadedWidth(collapse.thumbnail(collapse.sampleRow(years)))).toBe(132);
    }
    await collapse.compareButton.click();
    for (const years of [200000, 0]) {
      expect(await loadedWidth(collapse.thumbnail(collapse.compareRow("A", years)))).toBe(132);
    }
    await expect(page.locator(".collapse-pic-standin")).toHaveCount(0);
  });
});

const ROOF_GAVE_WAY = "The roof gave way. Both parked cars fell into the sinkhole.";
/**
 * How long to wait for a run to end. A run is about 12 s of collapse (see `CollapseFigure`), but
 * each animation frame moves it on by at most 0.1 s, so a machine that draws slowly plays it in
 * slow motion. CI draws in software, at about 4 frames a second, and a run took about 30 s there.
 */
const RUN_MS = 60000;

test.describe("The collapse", () => {
  test("wet limestone at year 0 plays the collapse, then offers Replay", async () => {
    test.setTimeout(RUN_MS + 30000);
    await collapse.recordAnnouncements();
    await collapse.selectTrial("B");
    await collapse.sampleAt(0);
    await expect(collapse.crossSectionBox).toHaveClass(/\bis-playing\b/);
    await expect(collapse.replayButton).toBeHidden();
    // The label follows the picture: year 10's text while the roof is still up.
    await expect(collapse.crossSectionFigure).toHaveAccessibleName(
      /^Cross-section, 0 years before collapse\. .*under 1,001 millimeters of rock/,
    );

    await expect(collapse.crossSectionBox).not.toHaveClass(/\bis-playing\b/, { timeout: RUN_MS });
    await expect(collapse.replayButton).toBeVisible();
    await expect(collapse.replayButton).toHaveAccessibleName("Replay the collapse");
    await expect(collapse.crossSectionFigure).toHaveAccessibleName(
      /limestone roof of the cave has given way/,
    );
    await expect.poll(() => collapse.announcements()).toContain(ROOF_GAVE_WAY);
  });
});

test.describe("The collapse, with reduced motion", () => {
  test.use({ contextOptions: { reducedMotion: "reduce" } });

  test("shows the end pose; the button plays it, returns focus and says what happened", async ({
    page,
  }) => {
    test.setTimeout(RUN_MS + 30000);
    await collapse.recordAnnouncements();
    await collapse.selectTrial("B");
    await collapse.sampleAt(0);
    await expect(collapse.crossSectionBox).not.toHaveClass(/\bis-playing\b/);
    await expect(collapse.crossSectionFigure).toHaveAccessibleName(
      /limestone roof of the cave has given way/,
    );
    await expect(collapse.replayButton).toHaveAccessibleName("Play the collapse");
    // The roof has collapsed, so there is no ruler or reading.
    await expect(collapse.crossSectionRuler).toHaveCount(0);
    await expect(collapse.crossSectionReading).toHaveCount(0);

    // One press. The unit tests cover a second press saying it again.
    await collapse.replayButton.focus();
    await page.keyboard.press("Enter");
    await expect(collapse.crossSectionBox).toHaveClass(/\bis-playing\b/);
    await expect(collapse.crossSectionBox).not.toHaveClass(/\bis-playing\b/, {
      timeout: RUN_MS,
    });
    await expect(collapse.replayButton).toBeFocused();
    await expect.poll(() => collapse.announcements()).toContain(ROOF_GAVE_WAY);
  });
});

test.describe("Compare Trials", () => {
  test("keyboard: headings, rows, pinning, crossing columns, the Tab trap, and Escape", async ({
    page,
  }) => {
    await collapse.sampleAt(0);
    await collapse.selectTrial("B");
    await collapse.sampleAt(0);
    await collapse.addOutsideButton();
    await collapse.compareButton.focus();
    await page.keyboard.press("Enter");
    await expect(collapse.compareCloseButton).toBeFocused();

    await page.keyboard.press("Tab");
    await expect(collapse.compareSortButton("A", "Years before collapse (yr)")).toBeFocused();
    for (let i = 0; i < 3; i++) await page.keyboard.press("ArrowRight");
    await expect(collapse.compareSortButton("B", "Years before collapse (yr)")).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await expect(collapse.compareRow("B", 0)).toBeFocused();
    await expect(collapse.compareRow("B", 0)).toHaveClass(/\bkb-focus\b/);

    // B's row was selected on opening, so year 0 is already pinned: Enter clears, Enter pins again.
    await page.keyboard.press("Enter");
    await expect(collapse.compareRow("A", 0)).not.toHaveAttribute("aria-current");
    await page.keyboard.press("Enter");
    await expect(collapse.compareRow("A", 0)).toHaveAttribute("aria-current", "true");
    await expect(collapse.compareRow("B", 0)).toHaveAttribute("aria-current", "true");

    await page.keyboard.press("ArrowLeft");
    await expect(collapse.compareRow("A", 0)).toBeFocused();

    // D has no rows, so its last heading is the frame's last tab stop; Tab wraps to the About button,
    // the first.
    await collapse.compareSortButton("D", "Weathered rock (mm)").focus();
    await page.keyboard.press("Tab");
    await expect(collapse.aboutButton).toBeFocused();
    await page.keyboard.press("Shift+Tab");
    await expect(collapse.compareSortButton("D", "Weathered rock (mm)")).toBeFocused();

    await page.keyboard.press("Escape");
    await expect(collapse.compareDialog).toHaveCount(0);
    await expect(collapse.compareButton).toBeFocused();
  });

  test("Tab from a lower row in the last column wraps to the About button", async ({ page }) => {
    await collapse.selectTrial("D");
    await collapse.sampleAt(200000);
    await collapse.sampleAt(0);
    await collapse.addOutsideButton();
    await collapse.compareButton.click();
    // D's first row is the frame's last tab stop; the second is reached only with the arrow keys.
    await collapse.compareRows("D").first().focus();
    await page.keyboard.press("ArrowDown");
    await expect(collapse.compareRows("D").nth(1)).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(collapse.aboutButton).toBeFocused();
  });

  test("after a click on the view's text, Escape still closes it", async ({ page }) => {
    await collapse.compareButton.click();
    await page.locator(".collapse-compare-legend").click();
    await expect(collapse.compareDialog).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(collapse.compareDialog).toHaveCount(0);
    await expect(collapse.compareButton).toBeFocused();
  });

  test("an open About panel stays open over the view, and the About button still toggles it", async ({
    page,
  }) => {
    await collapse.openAbout();
    await collapse.compareButton.click();
    await expect(collapse.aboutPanel).toBeVisible();
    await expect(collapse.compareCloseButton).toBeFocused();

    // A real click at the button's center, so it fails if anything covers the button.
    const about = await collapse.aboutButton.boundingBox();
    if (!about) throw new Error("About button not found");
    await page.mouse.click(about.x + about.width / 2, about.y + about.height / 2);
    await expect(collapse.aboutPanel).toBeHidden();
    await expect(collapse.compareDialog).toBeVisible();

    await collapse.compareCloseButton.click();
    await expect(collapse.compareButton).toBeFocused();
  });

  test("with the widest values, no cell is clipped and the grid never scrolls sideways", async () => {
    // The column widths come from the measured widest values, so a font or format change could clip.
    for (const letter of ["A", "B", "C", "D"]) {
      await collapse.selectTrial(letter);
      await collapse.sampleAt(200000);
      await collapse.sampleAt(0);
    }
    await collapse.compareButton.click();
    const { checked, clipped } = await collapse.compareClippedCells();
    expect(checked).toBeGreaterThan(0);
    expect(clipped).toEqual([]);
    const overflow = await collapse.compareGrid.evaluate((el) => el.scrollWidth - el.clientWidth);
    expect(overflow).toBe(0);
  });

  test("with many rows, a column scrolls and its heading and average row stay put", async ({
    page,
  }, testInfo) => {
    test.skip(!testInfo.project.name.endsWith("-767"), "checked at the narrowest width");
    // Ten: a column's rows are shorter than the data table's, so six still fit without scrolling.
    for (const years of [200000, 150000, 100000, 50000, 20000, 10000, 5000, 2000, 1000, 500]) {
      await collapse.sampleAt(years);
    }
    await collapse.compareButton.click();
    const scroller = page
      .locator(".collapse-compare-col")
      .first()
      .locator(".collapse-compare-rows");
    const head = collapse.compareColumn("A").locator("thead th").nth(1);
    const box = async () => ({
      head: await head.boundingBox(),
      foot: await collapse.compareAverageRow("A").locator("th").boundingBox(),
      first: await collapse.compareRows("A").first().boundingBox(),
    });
    // The pinned year's row was scrolled into view on opening, so scroll back to the top first.
    await scroller.evaluate((el) => {
      el.scrollTop = 0;
    });
    const before = await box();
    const scrolls = await scroller.evaluate((el) => {
      el.scrollTop = el.scrollHeight;
      return el.scrollTop > 0;
    });
    expect(scrolls).toBe(true);
    const after = await box();
    expect(after.head).toEqual(before.head);
    expect(after.foot).toEqual(before.foot);
    expect(after.first?.y).toBeLessThan(before.first?.y ?? 0);
  });

  test("pointing at any part of a heading's label hits that heading's sort button", async () => {
    await collapse.compareButton.click();
    await expect.poll(() => collapse.compareHeadingMisses()).toEqual([]);
  });
});
