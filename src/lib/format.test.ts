import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { isSameAddress, normalizeAddress, timeAgo } from "./format";

describe("address helpers", () => {
  it("normalizes only accidental whitespace", () => {
    expect(normalizeAddress("  abcdef  ")).toBe("abcdef");
    expect(normalizeAddress(null)).toBe("");
  });

  it("compares Xian addresses without Ethereum-style prefix handling", () => {
    expect(isSameAddress("  aabbcc  ", "aabbcc")).toBe(true);
    expect(isSameAddress("0xaabbcc", "aabbcc")).toBe(false);
    expect(isSameAddress("AABBcc", "aabbCC")).toBe(false);
    expect(isSameAddress("", "")).toBe(false);
  });
});

describe("timeAgo", () => {
  const NOW = Date.UTC(2026, 11, 22);
  beforeEach(() => vi.useFakeTimers({ now: NOW }));
  afterEach(() => vi.useRealTimers());

  const MINUTE = 60_000;
  const DAY = 24 * 60 * MINUTE;
  it.each([
    [0, "0s ago"], [59_999, "59s ago"], [MINUTE, "1m ago"], [60 * MINUTE, "1h ago"], [DAY, "1d ago"],
    [29 * DAY, "29d ago"], [30 * DAY, "1mo ago"], [364 * DAY, "12mo ago"], [365 * DAY, "1y ago"], [800 * DAY, "2y ago"],
    [-MINUTE, "just now"]
  ])("puts %d ms as %s", (elapsed, text) => {
    expect(timeAgo(NOW - elapsed)).toBe(text);
  });
  it("shows a dash without a valid date", () => {
    expect(timeAgo(null)).toBe("—");
    expect(timeAgo("yesterday-ish")).toBe("—");
  });
});
