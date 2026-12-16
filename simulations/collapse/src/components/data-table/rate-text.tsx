import { formatRate } from "../../model/erosion";

/**
 * A rate, with a leading zero in a span of its own, which the Compare view can hide (see
 * `.collapse-lead-zero` in `compare-trials.scss`).
 */
export function RateText({ rate }: { rate: number }) {
  const text = formatRate(rate);
  if (!text.startsWith("0.")) return text;
  return (
    <>
      <span className="collapse-lead-zero">0</span>
      {text.slice(1)}
    </>
  );
}
