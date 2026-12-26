import { describe, expect, it } from "vitest";
import { DEFAULT_MODEL, resolveDefaults } from "./defaults";

describe("the area-scaled defaults (D9)", () => {
  it("reproduces prep §3's formulas at 50 m²", () => {
    const resolved = resolveDefaults(50);

    expect(resolved.guestCleaningFeePerStay).toBeCloseTo(47.5);
    expect(resolved.cleaningCostPerTurnover).toBeCloseTo(47);
    expect(resolved.laundryCostPerTurnover).toBeCloseTo(17);
    expect(resolved.consumablesMonthly).toBeCloseTo(32.5);
    expect(resolved.propertyTaxMonthly).toBeCloseTo(22.5);
    expect(resolved.utilitiesMonthly).toBeCloseTo(127.5);
    expect(resolved.replacementsMonthly).toBeCloseTo(45.5);
    expect(resolved.preventiveMonthly).toBeCloseTo(32);
    expect(resolved.insuranceMonthly).toBeCloseTo(22.5);
    expect(resolved.contentsValue).toBeCloseTo(16000);
  });

  it("carries the flat rates through unchanged", () => {
    const resolved = resolveDefaults(50);

    expect(resolved.softwareMonthly).toBe(18);
    expect(resolved.platformFeePct).toBe(15);
    expect(resolved.managementFeePctOperator).toBe(20);
    expect(resolved.paymentProcessingPct).toBe(1.8);
    expect(resolved.directBookingSharePct).toBe(10);
    expect(resolved.touristIncomeTaxRate).toBe(0.06);
  });

  it("stays finite and non-negative across the schema's whole area range", () => {
    for (const area of [12, 12.5, 100, 499.9, 500]) {
      const values = Object.values(resolveDefaults(area));

      expect(values.every((value) => Number.isFinite(value))).toBe(true);
      expect(values.every((value) => value >= 0)).toBe(true);
    }
  });

  it("scales every area-driven default strictly with area", () => {
    const small = resolveDefaults(30);
    const large = resolveDefaults(120);

    for (const key of [
      "guestCleaningFeePerStay",
      "cleaningCostPerTurnover",
      "laundryCostPerTurnover",
      "consumablesMonthly",
      "propertyTaxMonthly",
      "utilitiesMonthly",
      "replacementsMonthly",
      "preventiveMonthly",
      "insuranceMonthly",
      "contentsValue",
    ] as const) {
      expect(large[key], key).toBeGreaterThan(small[key]);
    }
  });

  it("keeps the peak rate above the trough rate", () => {
    expect(DEFAULT_MODEL.highestRateMultiplier).toBeGreaterThan(
      DEFAULT_MODEL.lowestRateMultiplier,
    );
  });
});
