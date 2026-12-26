import { describe, expect, it } from "vitest";
import { CURRENCY, formatCount, formatMoney, formatMoneyPerM2, formatPercent } from "./format";

/**
 * Assert on the DIGITS, not on the whole string: the currency symbol's position, the grouping
 * separator and the space before the symbol all differ per locale, and a test that pins the
 * separators breaks the moment ICU is updated.
 */
const digitsOf = (rendered: string): string => rendered.replace(/[^0-9]/g, "");

describe("the calculator's formatters (D3, D13)", () => {
  it("renders whole euros", () => {
    expect(digitsOf(formatMoney("en", 1837.5))).toBe("1838");
    expect(digitsOf(formatMoney("en", 486.75))).toBe("487");
    expect(formatMoney("en", 100)).toContain("€");
  });

  // Two decimals, which is what `docs/calculator/manual-pass.md` shows the operator (€9.74 for
  // scenario A's 9.735). The plan's own copy of this test asserted three decimals for a formatter
  // the same plan declares at two; the manual-pass figures break the tie.
  it("keeps the decimals for a per-square-metre figure", () => {
    expect(digitsOf(formatMoneyPerM2("en", 9.735))).toBe("974");
    // The contrast the test exists for: whole euros drop them entirely.
    expect(digitsOf(formatMoney("en", 9.735))).toBe("10");
  });

  it("renders a ratio as a percentage", () => {
    expect(digitsOf(formatPercent("en", 0.2649))).toBe("265");
    expect(formatPercent("en", 0.2649)).toContain("%");
    expect(digitsOf(formatPercent("en", 0))).toBe("0");
  });

  it("renders a count with at most one decimal", () => {
    expect(formatCount("en", 5)).toBe("5");
    expect(digitsOf(formatCount("en", 5.5))).toBe("55");
  });

  it("follows the locale it is given, and uses euro in all four", () => {
    expect(CURRENCY).toBe("EUR");
    expect(formatMoney("de", 1837.5)).not.toBe(formatMoney("en", 1837.5));
    expect(formatMoney("tr", 1837.5)).toContain("€");
    expect(formatMoney("sr-Latn", 1837.5)).toContain("€");
    // The same value, the same digits, whichever locale renders it.
    for (const locale of ["en", "de", "tr", "sr-Latn"]) {
      expect(digitsOf(formatMoney(locale, 1837.5)), locale).toBe("1838");
    }
  });
});
