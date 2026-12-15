import { formatRate } from "../../model/erosion";

/**
 * A rate, with a leading zero in a span of its own. The Compare view hides that zero, but not from
 * screen readers, where its Rate column is too narrow for "0.06" (see `compare-trials.scss`).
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
