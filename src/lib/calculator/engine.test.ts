import { describe, expect, it } from "vitest";
import { EMPTY_VALUES, type CalculatorValues } from "./fields";
import { resolveDefaults } from "./defaults";
import { computeRevenue, computeTurnovers, readRiskInput } from "./engine";

const DEFAULTS = resolveDefaults(50);

/** Scenario A's revenue step: 50 m², 80 a night, 20 nights, 4-night stays. */
const REVENUE_VALUES: CalculatorValues = {
  ...EMPTY_VALUES,
  area_sqm: "50",
  avg_nightly_rate: "80",
  occupied_days_month: "20",
  avg_stay_nights: "4",
};

describe("computeTurnovers (prep §3)", () => {
  it("uses an entered turnover count", () => {
    expect(computeTurnovers({ ...REVENUE_VALUES, monthly_turnovers: "6" })).toEqual({
      value: 6,
      origin: "entered",
    });
  });

  it("derives it from occupied days and stay length", () => {
    expect(computeTurnovers(REVENUE_VALUES)).toEqual({ value: 5, origin: "defaulted" });
  });

  it("stays total when the divisor is missing", () => {
    expect(computeTurnovers({ ...EMPTY_VALUES, occupied_days_month: "20" }).value).toBe(0);
    expect(computeTurnovers({ ...EMPTY_VALUES, occupied_days_month: "20", avg_stay_nights: "0" }).value).toBe(0);
  });
});

describe("computeRevenue", () => {
  it("adds the nightly revenue, the cleaning fee per turnover and the extras", () => {
    const revenue = computeRevenue(
      { ...REVENUE_VALUES, extra_guest_fee: "25" },
      DEFAULTS,
    );

    expect(revenue.nightlyRevenue).toBe(1600);
    expect(revenue.cleaningFeeRevenue).toBeCloseTo(237.5);
    expect(revenue.extraRevenue).toBe(25);
    expect(revenue.grossMonthly).toBeCloseTo(1862.5);
  });

  it("takes the guest cleaning fee default, and records the field as defaulted", () => {
    const revenue = computeRevenue(REVENUE_VALUES, DEFAULTS);

    expect(revenue.cleaningFeeRevenue).toBeCloseTo(237.5);
    expect(revenue.grossMonthly).toBeCloseTo(1837.5);
    expect(revenue.usedDefaults).toContain("guest_cleaning_fee");
    expect(revenue.usedDefaults).toContain("highest_nightly_rate");
    expect(revenue.usedDefaults).toContain("lowest_nightly_rate");
    expect(revenue.usedDefaults).toContain("extra_guest_fee");
  });

  it("records nothing as defaulted once the visitor fills the optional fields", () => {
    const revenue = computeRevenue(
      {
        ...REVENUE_VALUES,
        guest_cleaning_fee: "45",
        highest_nightly_rate: "120",
        lowest_nightly_rate: "60",
        extra_guest_fee: "0",
      },
      DEFAULTS,
    );

    expect(revenue.usedDefaults).toEqual([]);
    expect(revenue.cleaningFeeRevenue).toBe(225);
    expect(revenue.grossMonthly).toBe(1825);
  });

  it("derives the peak and trough rates when they are skipped", () => {
    const revenue = computeRevenue(REVENUE_VALUES, DEFAULTS);

    expect(revenue.highestNightlyRate).toBeCloseTo(116);
    expect(revenue.lowestNightlyRate).toBeCloseTo(56);
  });

  it("prefers the quick total while no line item is touched (D7)", () => {
    const revenue = computeRevenue({ ...REVENUE_VALUES, quick_monthly_revenue: "3000" }, DEFAULTS);

    expect(revenue.quickTotalApplied).toBe(true);
    expect(revenue.quickMonthlyRevenue).toBe(3000);
    expect(revenue.grossMonthly).toBe(3000);
  });

  it("drops the quick total as soon as one line item is touched (D7, T8)", () => {
    const touched = computeRevenue(
      { ...REVENUE_VALUES, quick_monthly_revenue: "3000", highest_nightly_rate: "120" },
      DEFAULTS,
    );

    expect(touched.quickTotalApplied).toBe(false);
    expect(touched.grossMonthly).toBeCloseTo(1837.5);

    // T8: a bookings share is NOT a revenue line item, so it leaves the total standing.
    const shared = computeRevenue(
      { ...REVENUE_VALUES, quick_monthly_revenue: "3000", direct_booking_share: "40" },
      DEFAULTS,
    );

    expect(shared.quickTotalApplied).toBe(true);
    expect(shared.grossMonthly).toBe(3000);
  });

  it("carries the area and the day count through for the later steps", () => {
    const revenue = computeRevenue(REVENUE_VALUES, DEFAULTS);

    expect(revenue.areaSqm).toBe(50);
    expect(revenue.avgNightlyRate).toBe(80);
    expect(revenue.occupiedDaysMonth).toBe(20);
    expect(revenue.turnovers).toBe(5);
  });

  it("splits the breakdown into the three revenue lines", () => {
    expect(computeRevenue(REVENUE_VALUES, DEFAULTS).lines.map((line) => line.key)).toEqual([
      "avg_nightly_rate",
      "guest_cleaning_fee",
      "extra_guest_fee",
    ]);
  });
});

describe("readRiskInput — step 3's conditional defaults (prep §3)", () => {
  const RISK_VALUES: CalculatorValues = {
    ...EMPTY_VALUES,
    area_sqm: "50",
    occupied_days_month: "20",
    avg_stay_nights: "4",
    building_age_years: "40",
    years_since_renovation: "5",
    checkin_mode: "mixed",
    had_damage_last_12m: "none",
    unit_insured: "yes",
    contents_insured: "yes",
    uses_pre_stay_docs: "yes",
    pre_stay_record_storage: "live_timestamped",
  };

  it("reads the answered fields through", () => {
    const input = readRiskInput(RISK_VALUES, DEFAULTS);

    expect(input.areaSqm).toBe(50);
    expect(input.turnovers).toBe(5);
    expect(input.buildingAgeYears).toBe(40);
    expect(input.yearsSinceRenovation).toBe(5);
    expect(input.checkinMode).toBe("mixed");
    expect(input.damageFrequency).toBe("none");
    expect(input.unitInsured).toBe("yes");
    expect(input.contentsInsured).toBe("yes");
    expect(input.documentsBeforeCheckin).toBe(true);
    expect(input.preStayStorage).toBe("live_timestamped");
  });

  it("defaults the contents value to 320 a square metre and records it (D8)", () => {
    const input = readRiskInput(RISK_VALUES, DEFAULTS);

    expect(input.contentsValue).toBe(16000);
    expect(input.usedDefaults).toEqual(["contents_value"]);
  });

  it("scores a skipped claim outcome as unrecovered, and skips pets", () => {
    const input = readRiskInput(
      { ...RISK_VALUES, had_damage_last_12m: "three_plus", damage_claim_outcome: "" },
      DEFAULTS,
    );

    expect(input.claimOutcome).toBe("denied_or_unclaimed");
    expect(input.petsAndEvents).toBe(false);
  });

  it("drops the storage method when no documentation is kept", () => {
    const input = readRiskInput(
      { ...RISK_VALUES, uses_pre_stay_docs: "no", pre_stay_record_storage: "live_timestamped" },
      DEFAULTS,
    );

    expect(input.documentsBeforeCheckin).toBe(false);
    expect(input.preStayStorage).toBeNull();
  });

  it("defaults a skipped storage method to chat_or_gallery", () => {
    const input = readRiskInput({ ...RISK_VALUES, pre_stay_record_storage: "" }, DEFAULTS);

    expect(input.preStayStorage).toBe("chat_or_gallery");
  });

  it("falls back rather than trusting a value outside its list", () => {
    const input = readRiskInput({ ...RISK_VALUES, checkin_mode: "telepathy" }, DEFAULTS);

    expect(input.checkinMode).toBe("mixed");
  });
});
