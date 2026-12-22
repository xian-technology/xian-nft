import { formatPrice } from "../lib/decimal";
import { NATIVE_CURRENCY } from "../lib/constants";

/** A price with every on-chain digit. Long ones wrap instead of being cut off. */
export function Price({ amount, currency, className = "" }: {
  amount: string;
  currency?: string;
  className?: string;
}) {
  return (
    <span className={`tabular-nums wrap-anywhere ${className}`}>
      <span className="font-bold">{formatPrice(amount)}</span>{" "}
      <span className="text-[0.75em] font-medium opacity-70">{currencyLabel(currency)}</span>
    </span>
  );
}

export function currencyLabel(currency: string | undefined): string {
  return currency === NATIVE_CURRENCY ? "XIAN" : (currency ?? "");
}
