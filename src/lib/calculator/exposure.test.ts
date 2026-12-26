import { describe, expect, it } from "vitest";
import type { CalculatorValues } from "./fields";
import { EXPOSURE_MODEL, monthsOfNet } from "./exposure";
import { calculate } from "./result";
import { SCENARIO_A } from "./scenarios.test-data";

function resultOf(values: CalculatorValues) {
  const result = calculate(values);

  if (!result) throw new Error("scenario must be computable");

  return result;
}

function flagsOf(values: CalculatorValues): string[] {
  return resultOf(values).exposure.flags.map((flag) => flag.key);
}

function flag(values: CalculatorValues, key: string) {
  return resultOf(values).exposure.flags.find((entry) => entry.key === key);
}

/** Scenario A: 50 m², insured both ways, no deposit, no smoking, 20 occupied nights. */
const BASE = SCENARIO_A;

describe("assessExposure — the flags nothing else can see", () => {
  it("finds nothing in scenario A, which is well covered and busy", () => {
    expect(flagsOf(BASE)).toEqual([]);
  });

  it("flags smoking indoors with no extinguisher, and stops once one is there", () => {
    expect(flagsOf({ ...BASE, smoking_allowed: "yes", fire_extinguisher: "no" })).toContain(
      "fireHazard",
    );
    expect(flagsOf({ ...BASE, smoking_allowed: "yes", fire_extinguisher: "yes" })).not.toContain(
      "fireHazard",
    );
    expect(flagsOf({ ...BASE, smoking_allowed: "no", fire_extinguisher: "no" })).not.toContain(
      "fireHazard",
    );
  });

  it("escalates a fire to its own flag when the structure is uninsured too", () => {
    const keys = flagsOf({
      ...BASE,
      smoking_allowed: "yes",
      fire_extinguisher: "no",
      unit_insured: "no",
    });

    expect(keys).toContain("fireHazard");
    expect(keys).toContain("fireUninsured");
  });

  it("reads an old, unrenovated, uninsured building as one finding", () => {
    const found = flag(
      { ...BASE, unit_insured: "no", building_age_years: "60", years_since_renovation: "20" },
      "uninsuredOldBuilding",
    );

    expect(found?.severity).toBe("high");
    // The flag quotes the risk model's own infrastructure figure, not a second estimate.
    expect(found?.amount).toBeCloseTo(
      resultOf({
        ...BASE,
        unit_insured: "no",
        building_age_years: "60",
        years_since_renovation: "20",
      }).risk.factors.find((factor) => factor.key === "infrastructureAge")?.contribution ?? -1,
    );
    expect(found?.amount).toBeGreaterThan(0);
  });

  it("does not call a building old when it was renovated recently", () => {
    expect(
      flagsOf({ ...BASE, unit_insured: "no", building_age_years: "60", years_since_renovation: "3" }),
    ).not.toContain("uninsuredOldBuilding");
  });

  it("flags nothing insured and nothing spent on insurance", () => {
    const keys = flagsOf({ ...BASE, unit_insured: "no", contents_insured: "no" });

    expect(keys).toContain("noInsuranceSpend");
    // The insurance line resolves to zero for such a unit, so the flag and the costs agree.
    expect(resultOf({ ...BASE, unit_insured: "no", contents_insured: "no" }).costs.insurance).toBe(
      0,
    );
  });

  it("does not flag the spend when one of the two is still covered", () => {
    expect(flagsOf({ ...BASE, unit_insured: "no" })).not.toContain("noInsuranceSpend");
    expect(flagsOf({ ...BASE, contents_insured: "no" })).not.toContain("noInsuranceSpend");
  });

  it("flags high-value contents with no cover, and adds the missing deposit on top", () => {
    const uninsured = { ...BASE, contents_insured: "no", contents_value: "20000" } as const;

    expect(flagsOf(uninsured)).toContain("uninsuredHighValue");
    expect(flag(uninsured, "uninsuredHighValue")?.amount).toBe(20000);

    // A deposit is held: the contents are still exposed, but there is something to recover from.
    expect(flagsOf({ ...uninsured, deposit_collected: "yes" })).not.toContain(
      "uninsuredNoDeposit",
    );
    expect(flagsOf(uninsured)).toContain("uninsuredNoDeposit");
  });

  it("leaves a cheap, uninsured set of contents alone", () => {
    expect(
      flagsOf({
        ...BASE,
        contents_insured: "no",
        contents_value: String(EXPOSURE_MODEL.highValueThreshold - 1),
      }),
    ).not.toContain("uninsuredHighValue");
  });

  it("reads a premium rate nobody is paying as one finding, not two", () => {
    const keys = flagsOf({ ...BASE, avg_nightly_rate: "150", occupied_days_month: "12" });

    expect(keys).toContain("premiumRateLowOccupancy");
    expect(keys).not.toContain("lowOccupancy");
    expect(EXPOSURE_MODEL.premiumRate).toBe(120);
  });

  it("flags low occupancy on its own when the rate is not premium", () => {
    const keys = flagsOf({ ...BASE, avg_nightly_rate: "70", occupied_days_month: "12" });

    expect(keys).toContain("lowOccupancy");
    expect(keys).not.toContain("premiumRateLowOccupancy");
  });

  it("does not flag a busy premium unit", () => {
    expect(flagsOf({ ...BASE, avg_nightly_rate: "150", occupied_days_month: "25" })).toEqual([]);
  });

  it("prices the visitor's own cancellations in lost bookings", () => {
    const oneTwo = { ...BASE, host_cancellations_12m: "one_two" } as const;
    const threePlus = { ...BASE, host_cancellations_12m: "three_plus" } as const;

    // 1.5 cancellations of 4 nights at 80, then 3.5 of the same.
    expect(flag(oneTwo, "hostCancellations")?.amount).toBeCloseTo(1.5 * 4 * 80);
    expect(flag(threePlus, "hostCancellations")?.amount).toBeCloseTo(3.5 * 4 * 80);
    expect(resultOf(oneTwo).exposure.cancellationExposure).toBeCloseTo(480);
    expect(flagsOf(BASE)).not.toContain("hostCancellations");
  });

  it("gives an operator the uptime finding and never the owner", () => {
    const stalled = { ...BASE, occupied_days_month: "12" };

    expect(flagsOf({ ...stalled, role: "operator" })).toContain("operatorUptime");
    expect(flagsOf({ ...stalled, role: "owner" })).not.toContain("operatorUptime");
    // A busy operator has nothing to be told about their occupancy.
    expect(flagsOf({ ...BASE, role: "operator" })).not.toContain("operatorUptime");
  });

  it("ranks every high finding above every medium one", () => {
    const { flags } = resultOf({
      ...BASE,
      smoking_allowed: "yes",
      fire_extinguisher: "no",
      avg_nightly_rate: "150",
      occupied_days_month: "12",
    }).exposure;
    const severities = flags.map((entry) => entry.severity);
    const firstMedium = severities.indexOf("medium");

    // A fire hazard outranks a pricing question, and once the list turns medium it stays there.
    expect(flags[0].key).toBe("fireHazard");
    expect(firstMedium).toBeGreaterThan(0);
    expect(severities.slice(firstMedium).every((severity) => severity === "medium")).toBe(true);
  });
});

describe("worstCaseIncident", () => {
  it("is the contents value for a covered unit with no fire", () => {
    expect(resultOf(BASE).exposure.worstCaseIncident).toBeCloseTo(16000);
  });

  it("grows by the fire escalation when smoking is allowed without an extinguisher", () => {
    const withFire = resultOf({
      ...BASE,
      smoking_allowed: "yes",
      fire_extinguisher: "no",
    }).exposure.worstCaseIncident;

    expect(withFire).toBeCloseTo(16000 * EXPOSURE_MODEL.fireEscalation);
    expect(withFire).toBeGreaterThan(16000);
  });

  it("adds the structural event when the structure is uninsured", () => {
    const uninsured = resultOf({ ...BASE, unit_insured: "no" }).exposure.worstCaseIncident;

    // 50 m² at the model's 3.2 per m² per year, four years of it arriving at once.
    expect(uninsured).toBeCloseTo(16000 + 50 * 3.2 * EXPOSURE_MODEL.structuralEventYears);
  });
});

describe("monthsOfNet", () => {
  it("expresses one event as months of the visitor's own net", () => {
    expect(monthsOfNet(6000, 500)).toBe(12);
    expect(monthsOfNet(6000, 1000)).toBe(6);
  });

  it("returns zero rather than infinity when there is no net to divide by", () => {
    expect(monthsOfNet(6000, 0)).toBe(0);
    expect(monthsOfNet(6000, -100)).toBe(0);
  });
});
