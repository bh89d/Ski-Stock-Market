import { movementClass, priceChange, signed } from "../utils/priceDisplay";

export function Sparkline({ prices }: { prices: number[] }) {
  const values = prices.filter(value => Number.isFinite(value) && value > 0);
  if (values.length < 2) return <span className="trend-empty">Collecting trend...</span>;
  const min = Math.min(...values), range = Math.max(...values) - min;
  const points = values.map((value, i) => `${4 + i / (values.length - 1) * 152},${range ? 46 - (value - min) / range * 36 : 28}`).join(" ");
  const change = priceChange(values.at(-1)!, values[0]);
  return <svg className={`sparkline ${movementClass(change)}`} viewBox="0 0 160 56" role="img" aria-label={`Recent recorded price trend: ${signed(change)} percent`}>
    <path d="M0 52 H160" stroke="var(--rule)" strokeWidth="1" />
    <polyline points={points} fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
  </svg>;
}
