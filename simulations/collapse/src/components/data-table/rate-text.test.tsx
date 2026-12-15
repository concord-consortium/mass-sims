import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { RateText } from "./rate-text";

describe("RateText", () => {
  it("puts a leading zero in a span of its own", () => {
    const { container } = render(<RateText rate={0.05} />);
    expect(container.textContent).toBe("0.05");
    expect(container.querySelector(".collapse-lead-zero")?.textContent).toBe("0");
  });

  it("adds no span to a whole number", () => {
    const { container } = render(<RateText rate={55.4} />);
    expect(container.textContent).toBe("55");
    expect(container.querySelector(".collapse-lead-zero")).toBeNull();
  });
});
