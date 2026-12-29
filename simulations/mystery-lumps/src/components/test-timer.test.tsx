import { render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { paint, stubFrames } from "../test-utils/frames";
import { runMs, TestTimer } from "./test-timer";

beforeEach(stubFrames);

afterEach(() => vi.unstubAllGlobals());

describe("TestTimer", () => {
  it("does not advance while no test is running", () => {
    const { getByRole } = render(<TestTimer test="vinegar" running={false} />);
    paint(0);
    paint(3000);
    expect(getByRole("progressbar")).toHaveAttribute("aria-valuenow", "0");
  });

  it("counts sim time out as the frames go by", () => {
    const { getByRole } = render(<TestTimer test="vinegar" running={true} />);
    // First frame establishes the clock; its delta is zero by design.
    paint(0);
    expect(getByRole("progressbar")).toHaveAttribute("aria-valuenow", "0");
    // Half the real run time is half the sim span: 60 of the vinegar's 120 seconds.
    paint(runMs("vinegar") / 2);
    expect(getByRole("progressbar")).toHaveAttribute("aria-valuenow", "60");
  });

  it("stops at the full span rather than running past it", () => {
    const { getByRole } = render(<TestTimer test="vinegar" running={true} />);
    paint(0);
    paint(runMs("vinegar") * 3);
    expect(getByRole("progressbar")).toHaveAttribute("aria-valuenow", "120");
  });

  it("counts out the bath's longer span", () => {
    const { getByRole } = render(<TestTimer test="bath" running={true} />);
    paint(0);
    paint(runMs("bath") / 2);
    expect(getByRole("progressbar")).toHaveAttribute("aria-valuenow", "300");
    expect(getByRole("progressbar")).toHaveAttribute("aria-valuetext", "5 min of 10 min");
  });
});
