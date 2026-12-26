import { describe, expect, it } from "vitest";
import { ADVICE_MODEL } from "./advice";
import type { CalculatorValues } from "./fields";
import { calculate } from "./result";
import { SCENARIO_A } from "./scenarios.test-data";

function adviceOf(values: CalculatorValues) {
  const result = calculate(values);

  if (!result) throw new Error("scenario must be computable");

  return result.advice;
}

function keysOf(values: CalculatorValues): string[] {
  return adviceOf(values).map((item) => item.key);
}

function adviceFor(values: CalculatorValues, key: string) {
  return adviceOf(values).find((item) => item.key === key);
}

/** Scenario A: insured both ways, no smoking, photos in a gallery, no deposit. */
const BASE = SCENARIO_A;

describe("buildAdvice — the price of closing a gap", () => {
  it("offers only the two gaps scenario A actually has", () => {
    // The deposit is worth more than the documentation here, so it leads the list.
    expect(keysOf(BASE)).toEqual(["collectDeposit", "liveDocumentation"]);
  });

  it("prices a remedy against the same model that produced the exposure", () => {
    // The claim the copy makes is that the remedy takes X off the modelled exposure, so that is
    // what is asserted: the benefit IS the drop in `expectedAnnualLoss` when the input is
    // flipped, not a second estimate that could drift from the first.
    const deposit = adviceFor(BASE, "collectDeposit");
    const flipped = calculate({ ...BASE, deposit_collected: "yes" });
    const unflipped = calculate(BASE);

    if (!flipped || !unflipped) throw new Error("scenario must be computable");

    expect(deposit?.params.cost).toBe(0);
    expect(deposit?.params.benefit).toBeCloseTo(
      unflipped.risk.expectedAnnualLoss - flipped.risk.expectedAnnualLoss,
    );
    // A deposit held recovers 35 % of the unrecovered damage, so the win is real and positive.
    expect(deposit?.params.benefit).toBeGreaterThan(0);
  });

  it("prices contents cover from the contents value, and only when it is missing", () => {
    const uninsured = { ...BASE, contents_insured: "no" } as const;

    expect(adviceFor(uninsured, "contentsInsurance")?.params.cost).toBeCloseTo(
      16000 * ADVICE_MODEL.contentsPremiumShare,
    );
    expect(adviceFor(uninsured, "contentsInsurance")?.params.benefit).toBeGreaterThan(0);
    expect(keysOf(BASE)).not.toContain("contentsInsurance");
  });

  it("prices structure cover from the floor area", () => {
    const uninsured = { ...BASE, unit_insured: "no" } as const;

    expect(adviceFor(uninsured, "unitInsurance")?.params.cost).toBeCloseTo(
      50 * ADVICE_MODEL.unitPremiumPerM2,
    );
    expect(adviceFor(uninsured, "unitInsurance")?.params.benefit).toBeGreaterThan(0);
    expect(keysOf(BASE)).not.toContain("unitInsurance");
  });

  it("halves the fire exposure with an extinguisher and removes it by moving smoking out", () => {
    const smoking = { ...BASE, smoking_allowed: "yes", fire_extinguisher: "no" } as const;
    const extinguisher = adviceFor(smoking, "fireExtinguisher");
    const outside = adviceFor(smoking, "noSmokingIndoors");

    // 1.2 % of 16 000 is 192 a year; an extinguisher halves it, stopping it removes all of it.
    expect(extinguisher?.params.cost).toBe(ADVICE_MODEL.fireExtinguisherAnnual);
    expect(extinguisher?.params.benefit).toBeCloseTo(96);
    expect(outside?.params.cost).toBe(0);
    expect(outside?.params.benefit).toBeCloseTo(192);

    expect(keysOf({ ...BASE, smoking_allowed: "yes", fire_extinguisher: "yes" })).not.toContain(
      "fireExtinguisher",
    );
    expect(keysOf(BASE)).not.toContain("noSmokingIndoors");
  });

  it("offers nothing for a gap that is already closed", () => {
    const perfect = {
      ...BASE,
      pre_stay_record_storage: "live_timestamped",
      deposit_collected: "yes",
      contents_insured: "yes",
      unit_insured: "yes",
      smoking_allowed: "no",
      fire_extinguisher: "yes",
    } as const;

    expect(keysOf(perfect)).toEqual([]);
  });

  it("orders the list by what each remedy buys, biggest win first", () => {
    const benefits = adviceOf({
      ...BASE,
      smoking_allowed: "yes",
      fire_extinguisher: "no",
      contents_insured: "no",
    }).map((item) => item.params.benefit);

    expect(benefits.length).toBeGreaterThan(1);
    expect([...benefits].sort((a, b) => b - a)).toEqual(benefits);
  });

  it("keeps the owner's own remedies off an operator's list, and the shared ones on it", () => {
    const uninsured = { ...BASE, unit_insured: "no", contents_insured: "no" } as const;

    const owner = keysOf({ ...uninsured, role: "owner" });
    const operator = keysOf({ ...uninsured, role: "operator" });

    // Buying cover is the owner's to do; holding a deposit and moving smoking out are not.
    expect(owner).toContain("unitInsurance");
    expect(owner).toContain("contentsInsurance");
    expect(operator).not.toContain("unitInsurance");
    expect(operator).not.toContain("contentsInsurance");
    expect(operator).toContain("collectDeposit");
    expect(operator).toContain("liveDocumentation");
  });

  it("never asks for money for nothing", () => {
    for (const item of adviceOf({ ...BASE, unit_insured: "no", contents_insured: "no" })) {
      expect(item.params.benefit, item.key).toBeGreaterThan(0);
      expect(item.params.cost, item.key).toBeGreaterThanOrEqual(0);
      expect(Number.isFinite(item.params.benefit), item.key).toBe(true);
    }
  });
});
