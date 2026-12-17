import { describe, expect, it, vi } from "vitest";
import { loadCollapseFrames } from "./collapse-frames";

// Year 0's file fails to load the first time. Year 10's is the real file.
const mocks = vi.hoisted(() => ({ fail: true }));

vi.mock("../../collapse-animation/art/limestone-wet-0.svg?raw", () => {
  if (mocks.fail) throw new Error("network");
  return { default: "<svg>0</svg>" };
});

describe("loadCollapseFrames", () => {
  it("tries again after a failed load, and then keeps the frames", async () => {
    await expect(loadCollapseFrames()).rejects.toThrow();
    mocks.fail = false;
    const frames = await loadCollapseFrames();
    expect(frames.year0).toBe("<svg>0</svg>");
    expect(frames.year10).toContain("<svg");
    expect(loadCollapseFrames()).toBe(loadCollapseFrames());
  });
});
