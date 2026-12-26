import { describe, expect, it } from "vitest";
import { EMPTY_VALUES, type CalculatorValues } from "./fields";
import { resolveDefaults } from "./defaults";
import { computeRevenue, readRiskInput } from "./engine";
import { resolveProfile } from "./profile";
import { calculate, computeCosts } from "./result";
import { EXPECTED, SCENARIO_A, SCENARIO_B } from "./scenarios.test-data";

const DEFAULTS = resolveDefaults(50);

/** Scenario A's revenue step, so the cost expectations below have a fixed base. */
const REVENUE_VALUES: CalculatorValues = {
  ...EMPTY_VALUES,
  area_sqm: "50",
  avg_nightly_rate: "80",
  occupied_days_month: "20",
  avg_stay_nights: "4",
};

function costsFor(values: CalculatorValues) {
  const revenue = computeRevenue(values, DEFAULTS);
  const profile = resolveProfile(values);
  const riskInput = readRiskInput(values, DEFAULTS);

  return computeCosts(values, DEFAULTS, revenue, profile, riskInput);
}

describe("computeCosts", () => {
  it("derives every line from the defaults when the step is skipped", () => {
    const costs = costsFor(REVENUE_VALUES);

    expect(costs.lines.map((line) => line.key)).toEqual([
      "platform_fee_pct",
      "management_fee_pct",
      "cleaning_cost_monthly",
      "laundry_cost_monthly",
      "consumables_cost",
      "property_tax_monthly",
      "tourist_and_income_tax",
      "utilities_monthly",
      "replacements_repairs_monthly",
      "preventive_maintenance_monthly",
      "insurance_monthly",
      "software_tools_monthly",
      "payment_processing_pct",
    ]);
    expect(costs.lines.every((line) => line.origin === "defaulted")).toBe(true);
    expect(costs.usedDefaults).toContain("direct_booking_share");
    expect(costs.usedDefaults).toHaveLength(14);
  });

  it("applies the platform commission to the platform's share only", () => {
    const entered = costsFor({ ...REVENUE_VALUES, platform_fee_pct: "15" });
    const direct = costsFor({ ...REVENUE_VALUES, platform_fee_pct: "15", direct_booking_share: "40" });

    // 15% of 1600 at a 10% direct share is 216; at a 40% share it is 144.
    expect(entered.platformFee).toBeCloseTo(216);
    expect(direct.platformFee).toBeCloseTo(144);
    expect(entered.lines[0].origin).toBe("entered");
  });

  it("reads the two cleaning lines as monthly totals, not per turnover", () => {
    // 235 and 85 a MONTH. A per-turnover reading would multiply these by the five turnovers and
    // report 1175 and 425, which is the bug this pair of fields was changed to remove.
    const costs = costsFor({
      ...REVENUE_VALUES,
      cleaning_cost_monthly: "235",
      laundry_cost_monthly: "85",
    });

    expect(costs.cleaningCost).toBe(235);
    expect(costs.laundryCost).toBe(85);
    expect(costs.lines.find((line) => line.key === "cleaning_cost_monthly")?.origin).toBe(
      "entered",
    );
  });

  it("defaults the cleaning lines to the per-turnover rate times the turnover count", () => {
    // The default is built from a per-turnover rate, but the field it fills is monthly.
    const costs = costsFor(REVENUE_VALUES);

    expect(costs.cleaningCost).toBeCloseTo(47 * 5);
    expect(costs.laundryCost).toBeCloseTo(17 * 5);
  });

  it("scales the tourist tax off gross revenue, not off area", () => {
    const costs = costsFor({ ...REVENUE_VALUES, tourist_and_income_tax: "" });

    expect(costs.touristIncomeTax).toBeCloseTo(110.25);
    expect(costs.usedDefaults).toContain("tourist_and_income_tax");
  });

  it("sums the thirteen lines into the total", () => {
    const costs = costsFor(REVENUE_VALUES);
    const sum = costs.lines.reduce((total, line) => total + line.amount, 0);

    expect(costs.totalMonthly).toBeCloseTo(sum);
    expect(costs.quickTotalApplied).toBe(false);
  });

  it("prefers the quick total while no cost line is touched, and drops it when one is (D7)", () => {
    const quick = costsFor({ ...REVENUE_VALUES, quick_monthly_costs: "900" });

    expect(quick.quickTotalApplied).toBe(true);
    expect(quick.totalMonthly).toBe(900);
    // The lines are still computed: the breakdown shows them as ignored, not as absent.
    expect(quick.lines).toHaveLength(13);

    const touched = costsFor({
      ...REVENUE_VALUES,
      quick_monthly_costs: "900",
      utilities_monthly: "150",
    });

    expect(touched.quickTotalApplied).toBe(false);
    expect(touched.totalMonthly).toBeCloseTo(
      touched.lines.reduce((total, line) => total + line.amount, 0),
    );
  });

  it("carries the two verdict inputs out by name", () => {
    const costs = costsFor({ ...REVENUE_VALUES, management_fee_pct: "18" });

    expect(costs.managementFee).toBeCloseTo(0.18 * 1837.5);
    expect(costs.managementFeePct).toBe(18);
    expect(costs.directBookingSharePct).toBe(10);
  });
});

describe("calculate — the page's one entry point (D30)", () => {
  it("returns null without a usable area, because nothing can be scaled", () => {
    expect(calculate(EMPTY_VALUES)).toBeNull();
    expect(calculate({ ...SCENARIO_A, area_sqm: "" })).toBeNull();
    expect(calculate({ ...SCENARIO_A, area_sqm: "abc" })).toBeNull();
    expect(calculate({ ...SCENARIO_A, area_sqm: "0" })).toBeNull();
  });

  it("computes scenario A exactly as measured (T7)", () => {
    const result = calculate(SCENARIO_A);

    expect(result).not.toBeNull();
    if (!result) return;

    expect(result.turnovers).toEqual({ value: 5, origin: "defaulted" });
    expect(result.revenue.grossMonthly).toBeCloseTo(EXPECTED.A.grossMonthly);
    expect(result.costs.totalMonthly).toBeCloseTo(EXPECTED.A.totalCostsMonthly);
    expect(result.netMonthly).toBeCloseTo(EXPECTED.A.netMonthly);
    expect(result.netAnnual).toBeCloseTo(EXPECTED.A.netAnnual);
    expect(result.netPerM2Monthly).toBeCloseTo(EXPECTED.A.netPerM2);
    expect(result.netMarginPct).toBeCloseTo(EXPECTED.A.netMarginPct, 6);
    expect(result.costs.platformFee).toBeCloseTo(EXPECTED.A.platformFee);
    expect(result.costs.cleaningCost).toBeCloseTo(EXPECTED.A.cleaningCost);
    expect(result.costs.paymentProcessing).toBeCloseTo(EXPECTED.A.paymentProcessing);
    expect(result.revenue.quickTotalApplied).toBe(false);
  });

  it("computes scenario B exactly as measured, quick total and all (T7, T8)", () => {
    const result = calculate(SCENARIO_B);

    expect(result).not.toBeNull();
    if (!result) return;

    expect(result.revenue.quickTotalApplied).toBe(true);
    expect(result.revenue.grossMonthly).toBe(EXPECTED.B.grossMonthly);
    expect(result.costs.quickTotalApplied).toBe(false);
    expect(result.costs.totalMonthly).toBeCloseTo(EXPECTED.B.totalCostsMonthly);
    expect(result.netMonthly).toBeCloseTo(EXPECTED.B.netMonthly);
    expect(result.netPerM2Monthly).toBeCloseTo(EXPECTED.B.netPerM2, 6);
    expect(result.netMarginPct).toBeCloseTo(EXPECTED.B.netMarginPct, 6);
    expect(result.costs.platformFee).toBeCloseTo(EXPECTED.B.platformFee);
    expect(result.costs.managementFee).toBeCloseTo(EXPECTED.B.managementFee);
    expect(result.turnovers.value).toBe(3);
  });

  it("lists the defaulted fields once each, across all three steps", () => {
    const result = calculate(SCENARIO_A);

    expect(result).not.toBeNull();
    if (!result) return;

    expect(result.usedDefaults).toContain("guest_cleaning_fee");
    expect(result.usedDefaults).not.toContain("utilities_monthly");
    expect(result.usedDefaults).toContain("contents_value");
    // `utilities_monthly` is entered in scenario A, so it is NOT a default there.
    expect(result.usedDefaults).not.toContain("tourist_and_income_tax");
    expect(new Set(result.usedDefaults).size).toBe(result.usedDefaults.length);
  });
});

describe("the role step's two defaults", () => {
  it("charges a self-managing owner no management fee, and an operator the usual one", () => {
    const owner = calculate({ ...SCENARIO_A, management_fee_pct: "" });
    const operator = calculate({ ...SCENARIO_A, role: "operator", management_fee_pct: "" });

    if (!owner || !operator) throw new Error("scenario must be computable");

    // A blank fee for an owner means nobody is paid to manage it, so the line is zero rather
    // than the 20 % an operator would charge — which would invent a cost they do not have.
    expect(owner.costs.managementFeePct).toBe(0);
    expect(owner.costs.managementFee).toBe(0);
    expect(operator.costs.managementFeePct).toBe(20);
    expect(operator.costs.managementFee).toBeCloseTo(0.2 * EXPECTED.A.grossMonthly);
  });

  it("stops charging a premium for a unit the visitor says nobody insures", () => {
    const neither = calculate({ ...SCENARIO_A, unit_insured: "no", contents_insured: "no" });
    const contentsOnly = calculate({ ...SCENARIO_A, unit_insured: "no" });

    if (!neither || !contentsOnly) throw new Error("scenario must be computable");

    expect(neither.costs.insurance).toBe(0);
    // One of the two is still covered, so the premium still stands.
    expect(contentsOnly.costs.insurance).toBeCloseTo(22.5);
  });

  it("selects the visitor's own P&L, and reports the other side beside it", () => {
    const asOwner = calculate(SCENARIO_A);
    const asOperator = calculate({ ...SCENARIO_A, role: "operator" });

    if (!asOwner || !asOperator) throw new Error("scenario must be computable");

    expect(asOwner.yourPnl).toBe(asOwner.pnl.owner);
    expect(asOwner.yourPnl.incomeMonthly).toBe(EXPECTED.A.grossMonthly);
    expect(asOwner.yourPnl.costsMonthly).toBeCloseTo(EXPECTED.A.totalCostsMonthly);

    expect(asOperator.yourPnl).toBe(asOperator.pnl.operator);
    // The operator keeps the fee, not the rent, even though the unit is the same one.
    expect(asOperator.yourPnl.incomeMonthly).toBeCloseTo(EXPECTED.A.managementFee);
    expect(asOperator.yourPnl.incomeMonthly).toBeLessThan(asOwner.yourPnl.incomeMonthly);
    // Scenario A's owner carries every line, so the operator carries none of them.
    expect(asOperator.yourPnl.costsMonthly).toBe(0);
  });
});
