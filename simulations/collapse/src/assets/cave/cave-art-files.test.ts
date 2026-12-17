import { describe, expect, it } from "vitest";

// The large drawings, as text. The overlay that draws the ruler assumes each one is exactly
// 285 × 257 with a matching viewBox, so one drawing unit is one CSS pixel.
const drawings = import.meta.glob<string>("./*.svg", {
  query: "?raw",
  import: "default",
  eager: true,
});

describe("cave drawings", () => {
  it("has all 64 drawings", () => {
    expect(Object.keys(drawings)).toHaveLength(64);
  });

  it.each(Object.entries(drawings))("%s is 285 × 257 with viewBox 0 0 285 257", (_name, svg) => {
    const root = svg.match(/^<svg\b[^>]*>/)?.[0] ?? "";
    expect(root).toContain(' width="285"');
    expect(root).toContain(' height="257"');
    expect(root).toContain(' viewBox="0 0 285 257"');
  });
});
