import { expect, test } from "@playwright/test";
import { CollapsePage } from "../../pages/collapse-page";

// Collapse with scrollbars that take width, as on Windows. Playwright hides scrollbars by default,
// which is a browser launch option, so these tests need a file of their own.

test.use({ launchOptions: { ignoreDefaultArgs: ["--hide-scrollbars"] } });

let collapse: CollapsePage;

/** The room a Compare column keeps for its scrollbar, in px. */
const gutter = (letter: string) =>
  collapse
    .compareColumn(letter)
    .locator(".collapse-compare-rows")
    .evaluate((el: HTMLElement) => el.offsetWidth - el.clientWidth);

test.beforeEach(async ({ page }) => {
  collapse = new CollapsePage(page);
  await collapse.goto();
  // The same width on any OS: 17px, the widest in common use (Firefox on Windows). The page itself
  // does not scroll: the standalone frame's border makes it a few pixels larger than the window,
  // and the page's scrollbar would cover the frame's right edge.
  await page.addStyleTag({
    content: "::-webkit-scrollbar { width: 17px; } html { overflow: hidden; }",
  });
});

test("Compare Trials: while a column scrolls, every column keeps scrollbar room, hides the leading zero, and fits its values", async () => {
  test.skip(!test.info().project.name.endsWith("-767"), "checked at the narrowest width");
  await collapse.selectTrial("B");
  for (const years of [200000, 150000, 100000, 50000, 20000, 10000, 5000, 2000, 1000, 500, 0]) {
    await collapse.sampleAt(years);
  }
  // Granite dry, the only trial with a rate under 1 (up to "0.06").
  await collapse.selectTrial("C");
  for (const years of [200000, 0]) {
    await collapse.sampleAt(years);
  }
  await collapse.compareButton.click();
  // B scrolls, and every column keeps the scrollbar's room, even A's, which has no samples.
  expect(await gutter("B")).toBe(17);
  expect(await gutter("A")).toBe(17);
  // C's leading zeros are hidden on screen, in the rows and the average. The row label keeps them.
  const zeroWidths = await collapse
    .compareColumn("C")
    .locator(".collapse-lead-zero")
    .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().width));
  expect(zeroWidths).toHaveLength(3);
  for (const w of zeroWidths) expect(w).toBeLessThanOrEqual(1);
  await expect(collapse.compareRows("C").first()).toHaveAttribute(
    "aria-label",
    /erosion rate 0\.0\d mm per 1,000 years/,
  );
  const { checked, clipped } = await collapse.compareClippedCells();
  expect(checked).toBeGreaterThan(0);
  expect(clipped).toEqual([]);
  const overflow = await collapse.compareGrid.evaluate((el) => el.scrollWidth - el.clientWidth);
  expect(overflow).toBe(0);
  // Column B's table is the narrowest the view allows, which the hidden-scrollbar tests never reach.
  await expect.poll(() => collapse.compareHeadingMisses()).toEqual([]);
});

test("Compare Trials: while no column scrolls, no column keeps scrollbar room or hides the leading zero", async () => {
  test.skip(!test.info().project.name.endsWith("-767"), "checked at the narrowest width");
  await collapse.selectTrial("C");
  for (const years of [200000, 0]) {
    await collapse.sampleAt(years);
  }
  await collapse.compareButton.click();
  await expect(collapse.compareGrid).not.toHaveClass(/cmp-gutter/);
  expect(await gutter("C")).toBe(0);
  const zeroWidths = await collapse
    .compareColumn("C")
    .locator(".collapse-lead-zero")
    .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().width));
  expect(zeroWidths).toHaveLength(3);
  for (const w of zeroWidths) expect(w).toBeGreaterThan(1);
});
