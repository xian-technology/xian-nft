import { describe, expect, it } from "vitest";

import {
  compareDecimal,
  formatPrice,
  isPositiveDecimal,
  priceProblem,
  toDecimalString
} from "./decimal";

describe("decimal helpers", () => {
  describe("toDecimalString", () => {
    it("canonicalizes whitespace and trailing zeros", () => {
      expect(toDecimalString("  1.230000  ")).toBe("1.23");
      expect(toDecimalString("000123.4500")).toBe("123.45");
      expect(toDecimalString("0.0")).toBe("0");
      expect(toDecimalString("-0")).toBe("0");
    });

    it("preserves precision past Number's safe range", () => {
      // 21 significant digits — would round through Number.
      const raw = "123456789012345.6789012345";
      expect(toDecimalString(raw)).toBe(raw);
      expect(toDecimalString({ __fixed__: raw })).toBe(raw);
    });

    it("returns 0 for null/empty/garbage", () => {
      expect(toDecimalString(null)).toBe("0");
      expect(toDecimalString("")).toBe("0");
      expect(toDecimalString("abc")).toBe("0");
    });

    it("flattens scientific notation", () => {
      expect(toDecimalString("1.5e3")).toBe("1500");
      expect(toDecimalString("1.234567890123456789e20")).toBe("123456789012345678900");
      expect(toDecimalString("1.234e-6")).toBe("0.000001234");
      expect(toDecimalString("0001.23e2")).toBe("123");
    });

    it("accepts shorthand decimal strings", () => {
      expect(toDecimalString(".5")).toBe("0.5");
      expect(toDecimalString("1.")).toBe("1");
    });
  });

  describe("isPositiveDecimal", () => {
    it("recognises strictly-positive values only", () => {
      expect(isPositiveDecimal("0.0001")).toBe(true);
      expect(isPositiveDecimal("0")).toBe(false);
      expect(isPositiveDecimal("-0.5")).toBe(false);
      expect(isPositiveDecimal("")).toBe(false);
    });
  });

  describe("compareDecimal", () => {
    it("respects digit count over lexicographic order", () => {
      expect(compareDecimal("9", "10")).toBe(-1);
      expect(compareDecimal("100", "9")).toBe(1);
    });

    it("compares fractional parts after width alignment", () => {
      expect(compareDecimal("0.0001", "0.001")).toBe(-1);
      expect(compareDecimal("0.5", "0.50000")).toBe(0);
    });

    it("orders negatives correctly", () => {
      expect(compareDecimal("-5", "-3")).toBe(-1);
      expect(compareDecimal("-1", "0")).toBe(-1);
    });
  });

  describe("formatPrice", () => {
    it("shows nonzero prices smaller than one hundred-millionth of XIAN", () => {
      expect(formatPrice("0.000000001")).toBe("0.000000001");
    });

    it("preserves precision in price formatting", () => {
      expect(formatPrice("1.23456789")).toBe("1.23456789");
      expect(formatPrice("1000000.000000001")).toBe("1000000.000000001");
      expect(formatPrice("1.234567890123")).toBe("1.234567890123");
    });
  });
});

describe("priceProblem", () => {
  it.each(["1.5", "0.000000000000000001", " 12 "])("accepts %s", (text) => {
    expect(priceProblem(text)).toBeNull();
  });
  it.each(["0", "-1", "abc", ""])("asks for a number instead of '%s'", (text) => {
    expect(priceProblem(text)).toBe("Enter a number above 0.");
  });
  it.each(["1,5", "1,000", "1,000.50"])("does not guess what %s means", (text) => {
    expect(priceProblem(text)).toContain("Use a point for decimals");
  });
});
