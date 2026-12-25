import { formatPrice } from "../lib/decimal";

/** A price in XIAN with every on-chain digit. Long ones wrap instead of being cut off. */
export function Price({ amount, className = "" }: {
  amount: string;
  className?: string;
}) {
  return (
    <span className={`tabular-nums wrap-anywhere ${className}`}>
      <span className="font-bold">{formatPrice(amount)}</span>{" "}
      <span className="text-[0.75em] font-medium opacity-70">XIAN</span>
    </span>
  );
}
