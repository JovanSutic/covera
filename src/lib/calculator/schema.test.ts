import { describe, expect, it } from "vitest";
import { EMPTY_VALUES, NUMERIC_KEYS, type CalculatorValues } from "./fields";
import { NUMERIC_RULES, calculatorSchema, readNumber } from "./schema";

const VALID: CalculatorValues = {
  ...EMPTY_VALUES,
  role: "owner",
  cleaning_responsibility: "owner",
  repairs_responsibility: "operator",
  other_costs_responsibility: "shared",
  area_sqm: "50",
  avg_nightly_rate: "70",
  occupied_days_month: "20",
  avg_stay_nights: "3",
  building_age_years: "40",
  years_since_renovation: "5",
  checkin_mode: "mixed",
  had_damage_last_12m: "none",
  unit_insured: "yes",
  contents_insured: "yes",
  deposit_collected: "no",
  smoking_allowed: "no",
  fire_extinguisher: "yes",
  host_cancellations_12m: "none",
  uses_pre_stay_docs: "yes",
  pre_stay_record_storage: "live_timestamped",
};

function issuesFor(values: CalculatorValues) {
  const result = calculatorSchema.safeParse(values);

  return result.success ? [] : result.error.issues;
}

function pathsFor(values: CalculatorValues): string[] {
  return issuesFor(values).map((issue) => String(issue.path[0]));
}

describe("readNumber — the one string→number boundary (D5)", () => {
  it("reads a blank as not-entered, not as zero", () => {
    expect(readNumber(EMPTY_VALUES, "area_sqm")).toBeNull();
    expect(readNumber({ ...EMPTY_VALUES, area_sqm: "   " }, "area_sqm")).toBeNull();
  });

  it("reads a decimal, and rejects a non-number or a non-finite one", () => {
    expect(readNumber({ ...EMPTY_VALUES, area_sqm: " 42.5 " }, "area_sqm")).toBe(42.5);
    expect(readNumber({ ...EMPTY_VALUES, area_sqm: "abc" }, "area_sqm")).toBeNull();
    expect(readNumber({ ...EMPTY_VALUES, area_sqm: "Infinity" }, "area_sqm")).toBeNull();
  });
});

describe("the calculator schema", () => {
  it("accepts a fully answered form", () => {
    expect(calculatorSchema.safeParse(VALID).success).toBe(true);
  });

  it("asks for every required field on a blank form, and only those", () => {
    expect([...pathsFor(EMPTY_VALUES)].sort()).toEqual([
      "area_sqm",
      "avg_nightly_rate",
      "avg_stay_nights",
      "building_age_years",
      "checkin_mode",
      "cleaning_responsibility",
      "contents_insured",
      "deposit_collected",
      "fire_extinguisher",
      "had_damage_last_12m",
      "host_cancellations_12m",
      "occupied_days_month",
      "other_costs_responsibility",
      "repairs_responsibility",
      "role",
      "smoking_allowed",
      "unit_insured",
      "uses_pre_stay_docs",
      "years_since_renovation",
    ]);
    expect(issuesFor(EMPTY_VALUES).every((issue) => issue.message === "validation.required")).toBe(
      true,
    );
  });

  it("holds area_sqm to 12–500 and nightly rate above zero", () => {
    expect(calculatorSchema.safeParse({ ...VALID, area_sqm: "12" }).success).toBe(true);
    expect(calculatorSchema.safeParse({ ...VALID, area_sqm: "500" }).success).toBe(true);
    expect(issuesFor({ ...VALID, area_sqm: "11.9" })[0]?.message).toBe("validation.areaRange");
    expect(issuesFor({ ...VALID, area_sqm: "500.1" })[0]?.message).toBe("validation.areaRange");
    expect(issuesFor({ ...VALID, avg_nightly_rate: "0" })[0]?.message).toBe(
      "validation.ratePositive",
    );
  });

  it("holds the day and stay windows", () => {
    expect(issuesFor({ ...VALID, occupied_days_month: "0" })[0]?.message).toBe(
      "validation.daysRange",
    );
    expect(issuesFor({ ...VALID, occupied_days_month: "32" })[0]?.message).toBe(
      "validation.daysRange",
    );
    expect(issuesFor({ ...VALID, avg_stay_nights: "91" })[0]?.message).toBe(
      "validation.stayRange",
    );
  });

  it("holds the three percentage ceilings", () => {
    expect(issuesFor({ ...VALID, platform_fee_pct: "36" })[0]?.message).toBe(
      "validation.platformFeeRange",
    );
    expect(issuesFor({ ...VALID, management_fee_pct: "51" })[0]?.message).toBe(
      "validation.managementFeeRange",
    );
    expect(issuesFor({ ...VALID, payment_processing_pct: "11" })[0]?.message).toBe(
      "validation.processingRange",
    );
    expect(issuesFor({ ...VALID, direct_booking_share: "101" })[0]?.message).toBe(
      "validation.percent0to100",
    );
  });

  it("requires the two age fields to be integers, and rejects the rest being negative", () => {
    expect(issuesFor({ ...VALID, building_age_years: "40.5" })[0]?.message).toBe(
      "validation.ageRange",
    );
    expect(issuesFor({ ...VALID, years_since_renovation: "2.5" })[0]?.message).toBe(
      "validation.renovationRange",
    );
    expect(issuesFor({ ...VALID, utilities_monthly: "-1" })[0]?.message).toBe(
      "validation.nonNegative",
    );
    expect(issuesFor({ ...VALID, monthly_turnovers: "0.4" })[0]?.message).toBe(
      "validation.turnoverRange",
    );
  });

  it("reports a wrong peak or trough on the field to change", () => {
    expect(issuesFor({ ...VALID, highest_nightly_rate: "60" })[0]?.message).toBe(
      "validation.highestBelowAvg",
    );
    expect(issuesFor({ ...VALID, highest_nightly_rate: "60" })[0]?.path[0]).toBe(
      "highest_nightly_rate",
    );
    expect(issuesFor({ ...VALID, lowest_nightly_rate: "80" })[0]?.message).toBe(
      "validation.lowestAboveAvg",
    );
    expect(issuesFor({ ...VALID, highest_nightly_rate: "70" }).length).toBe(0);
  });

  it("rejects a renovation older than the building", () => {
    expect(
      issuesFor({ ...VALID, building_age_years: "30", years_since_renovation: "31" })[0]?.message,
    ).toBe("validation.renovationAfterBuild");
    expect(
      issuesFor({ ...VALID, building_age_years: "30", years_since_renovation: "30" }).length,
    ).toBe(0);
  });

  it("requires a claim outcome only once damage is reported (prep §3)", () => {
    expect(
      issuesFor({ ...VALID, had_damage_last_12m: "one_two", damage_claim_outcome: "" })[0]?.path[0],
    ).toBe("damage_claim_outcome");
    expect(
      issuesFor({
        ...VALID,
        had_damage_last_12m: "three_plus",
        damage_claim_outcome: "denied_or_unclaimed",
      }).length,
    ).toBe(0);
    expect(
      issuesFor({ ...VALID, had_damage_last_12m: "none", damage_claim_outcome: "" }).length,
    ).toBe(0);
  });

  it("requires a storage method only when documentation is kept", () => {
    expect(
      issuesFor({ ...VALID, uses_pre_stay_docs: "yes", pre_stay_record_storage: "" })[0]?.path[0],
    ).toBe("pre_stay_record_storage");
    expect(
      issuesFor({
        ...VALID,
        uses_pre_stay_docs: "yes",
        pre_stay_record_storage: "chat_or_gallery",
      }).length,
    ).toBe(0);
    expect(
      issuesFor({ ...VALID, uses_pre_stay_docs: "no", pre_stay_record_storage: "" }).length,
    ).toBe(0);
  });

  it("leaves a blank optional field alone, and still rejects a non-number typed into it", () => {
    // The three answers must stay distinct: absent is fine, `abc` is not, and neither is a range
    // complaint about a value that is not a number at all.
    expect(issuesFor({ ...VALID, utilities_monthly: "" }).length).toBe(0);
    expect(issuesFor({ ...VALID, guest_cleaning_fee: "   " }).length).toBe(0);
    expect(issuesFor({ ...VALID, utilities_monthly: "abc" })[0]?.message).toBe(
      "validation.number",
    );
    expect(issuesFor({ ...VALID, utilities_monthly: "abc" })[0]?.path[0]).toBe(
      "utilities_monthly",
    );
    expect(issuesFor({ ...VALID, quick_monthly_costs: "12,5" })[0]?.message).toBe(
      "validation.number",
    );
  });

  it("has exactly one rule for every numeric field, and none for a non-numeric one", () => {
    expect([...NUMERIC_RULES.map((rule) => rule.key)].sort()).toEqual([...NUMERIC_KEYS].sort());
    expect(NUMERIC_RULES).toHaveLength(28);
  });
});
