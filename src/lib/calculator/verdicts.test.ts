import { describe, expect, it } from "vitest";
import type { CalculatorValues } from "./fields";
import { calculate } from "./result";
import { assessRisk } from "./risk";
import { SCENARIO_A, SCENARIO_B } from "./scenarios.test-data";
import {
  COST_GAP_FLOOR_MONTHLY,
  MAX_SUCCESS,
  MAX_WARNING,
  SUCCESS_ORDER,
  buildVerdicts,
} from "./verdicts";

function verdictsOf(values: CalculatorValues) {
  const result = calculate(values);

  if (!result) throw new Error("scenario must be computable");

  return buildVerdicts(result, assessRisk(result.riskInput));
}

function keysOf(decisions: readonly { key: string }[]): string[] {
  return decisions.map((decision) => decision.key);
}

describe("buildVerdicts — scenario A (T7)", () => {
  it("praises the insurance and nothing else", () => {
    expect(keysOf(verdictsOf(SCENARIO_A).success)).toEqual(["success.bothInsured"]);
  });

  it("flags the OTA fee first and the cleaning gap second, by amount", () => {
    const warning = verdictsOf(SCENARIO_A).warning;

    expect(keysOf(warning)).toEqual(["warning.otaFeeShare", "warning.cleaningTurnoverGap"]);
    expect(warning[0].params.amount).toBeCloseTo(216);
    expect(warning[1].params.amount).toBeCloseTo(82.5);
  });

  it("names the damage history as the alert, with its euro amount", () => {
    const alert = verdictsOf(SCENARIO_A).alert;

    expect(alert.key).toBe("risk.unclaimedDamage");
    expect(alert.params.amount).toBeCloseTo(96);
  });

  it("asks for the documentation transition, because the photos sit in a gallery", () => {
    expect(verdictsOf(SCENARIO_A).showDocumentationCta).toBe(true);
  });
});

describe("buildVerdicts — scenario B (T7)", () => {
  it("praises the margin and the direct bookings", () => {
    expect(keysOf(verdictsOf(SCENARIO_B).success)).toEqual([
      "success.netMarginStrong",
      "success.directBookingsStrong",
    ]);
  });

  it("flags only the cleaning gap, the one gap above the floor", () => {
    const warning = verdictsOf(SCENARIO_B).warning;

    expect(keysOf(warning)).toEqual(["warning.cleaningTurnoverGap"]);
    expect(warning[0].params.amount).toBeCloseTo(97.8);
  });

  it("names the building as the alert", () => {
    const alert = verdictsOf(SCENARIO_B).alert;

    expect(alert.key).toBe("risk.infrastructureAge");
    expect(alert.params.amount).toBeCloseTo(451.968);
  });
});

describe("buildVerdicts — the rules", () => {
  it("keeps the success list to four, in priority order", () => {
    const praised = verdictsOf({
      ...SCENARIO_A,
      guest_cleaning_fee: "200",
      pre_stay_record_storage: "live_timestamped",
      direct_booking_share: "40",
    });

    expect(MAX_SUCCESS).toBe(4);
    expect(SUCCESS_ORDER).toHaveLength(5);
    expect(keysOf(praised.success)).toEqual([
      "success.cleaningFeeCoversTurnover",
      "success.documentationInPlace",
      "success.netMarginStrong",
      "success.directBookingsStrong",
    ]);
  });

  it("holds the two percentage thresholds at their own boundary", () => {
    expect(
      keysOf(verdictsOf({ ...SCENARIO_A, avg_nightly_rate: "300" }).success),
    ).toContain("success.netMarginStrong");
    expect(keysOf(verdictsOf({ ...SCENARIO_A, direct_booking_share: "25" }).success)).toContain(
      "success.directBookingsStrong",
    );
    expect(keysOf(verdictsOf({ ...SCENARIO_A, direct_booking_share: "24.9" }).success)).not.toContain(
      "success.directBookingsStrong",
    );
  });

  it("watches the management fee only above 25 %", () => {
    expect(keysOf(verdictsOf({ ...SCENARIO_A, management_fee_pct: "25" }).warning)).not.toContain(
      "warning.managementFeeShare",
    );
    expect(keysOf(verdictsOf({ ...SCENARIO_A, management_fee_pct: "30" }).warning)).toContain(
      "warning.managementFeeShare",
    );
  });

  it("watches consumables and utilities per square metre, not in the absolute", () => {
    // A generous cleaning fee and a high direct share clear the other two gaps out of the way, so
    // this asserts the per-m² rules rather than which two survive the slice.
    const heavy = verdictsOf({
      ...SCENARIO_A,
      direct_booking_share: "40",
      guest_cleaning_fee: "100",
      consumables_cost: "200",
      utilities_monthly: "600",
    });

    expect(keysOf(heavy.warning)).toEqual(["warning.utilitiesPerM2", "warning.consumablesPerM2"]);
    expect(heavy.warning[0].params.amount).toBeCloseTo(475);
    expect(heavy.warning[1].params.amount).toBeCloseTo(160);
    expect(heavy.warning.length).toBeLessThanOrEqual(MAX_WARNING);
  });

  it("drops a gap below the reporting floor", () => {
    // Every figure here is MONTHLY now, on both sides of the comparison: 236 + 85 of cleaning and
    // laundry against 63.2 * 5 turnovers of fee income is a 5 EUR gap — real, and not worth a line.
    const tiny = verdictsOf({
      ...SCENARIO_A,
      cleaning_cost_monthly: "236",
      laundry_cost_monthly: "85",
      guest_cleaning_fee: "63.2",
    });

    expect(COST_GAP_FLOOR_MONTHLY).toBe(12);
    expect(keysOf(tiny.warning)).not.toContain("warning.cleaningTurnoverGap");
  });

  it("drops the documentation transition once the photos are timestamped", () => {
    expect(
      verdictsOf({ ...SCENARIO_A, pre_stay_record_storage: "live_timestamped" }).showDocumentationCta,
    ).toBe(false);
    expect(
      verdictsOf({ ...SCENARIO_A, uses_pre_stay_docs: "no", pre_stay_record_storage: "" })
        .showDocumentationCta,
    ).toBe(true);
  });

  it("falls back to the default alert when no single factor clears the floor", () => {
    const alert = verdictsOf({
      ...SCENARIO_B,
      area_sqm: "12",
      building_age_years: "0",
      years_since_renovation: "0",
      unit_insured: "yes",
      contents_value: "0",
    }).alert;

    expect(alert.key).toBe("risk.default");
    expect(alert.params).toEqual({});
  });

  it("withholds both praise and advice when a unit earns neither", () => {
    const bleak = verdictsOf({
      ...SCENARIO_B,
      unit_insured: "no",
      contents_insured: "no",
      had_damage_last_12m: "three_plus",
      damage_claim_outcome: "denied_or_unclaimed",
      uses_pre_stay_docs: "no",
      pre_stay_record_storage: "",
      pets_and_events: "yes",
      checkin_mode: "self_checkin",
    });

    expect(keysOf(bleak.success)).not.toContain("success.bothInsured");
    expect(keysOf(bleak.success)).not.toContain("success.documentationInPlace");
    expect(bleak.alert.key).toBe("risk.unclaimedDamage");
  });
});
