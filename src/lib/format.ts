import {
  copyToClipboard,
  maybeDate,
  shortAddress,
  toNumber
} from "@xian-tech/web-kit";
import { NATIVE_CURRENCY } from "./constants";

/** Number / address / time formatting helpers. */

export { copyToClipboard, maybeDate, shortAddress, toNumber };

export function normalizeAddress(value: unknown): string {
  if (typeof value !== "string") return "";
  return value.trim();
}

export function isSameAddress(a: unknown, b: unknown): boolean {
  const left = normalizeAddress(a);
  const right = normalizeAddress(b);
  return left.length > 0 && left === right;
}

export function timeAgo(dateLike: string | number | Date | null | undefined): string {
  if (dateLike == null) return "—";
  const date = dateLike instanceof Date ? dateLike : new Date(dateLike);
  const ms = Date.now() - date.getTime();
  if (!Number.isFinite(ms)) return "—";
  if (ms < 0) return "just now";
  const seconds = Math.floor(ms / 1000);
  if (seconds < 60) return `${seconds}s ago`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  if (days < 365) return `${Math.floor(days / 30)}mo ago`;
  return `${Math.floor(days / 365)}y ago`;
}

export function currencyLabel(currency: string | undefined): string {
  return currency === NATIVE_CURRENCY ? "XIAN" : (currency ?? "");
}
