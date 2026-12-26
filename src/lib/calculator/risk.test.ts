import { describe, expect, it } from "vitest";
import type { RiskInput } from "./engine";
import { calculate } from "./result";
import { EXPECTED, SCENARIO_A, SCENARIO_B } from "./scenarios.test-data";
import { FACTOR_ORDER, RISK_FLOOR_ANNUAL, RISK_MODEL, applyRisk, assessRisk } from "./risk";

function riskOf(scenario: typeof SCENARIO_A) {
  const result = calculate(scenario);

  if (!result) throw new Error("scenario must be computable");

  return assessRisk(result.riskInput);
}

/**
 * A minimal input so one multiplier can be moved at a time. `damageFrequency: "one_two"` and
 * `contentValue: 10000` put the gross exposure at 0.3 * 10000 * 0.04 = 120 EUR a year, and
 * `paid_full` recovers all of it — so a test that wants a non-zero base asks for
 * `claimOutcome: "denied_or_unclaimed"`.
 */
function inputWith(overrides: Partial<RiskInput>): RiskInput {
  return {
    areaSqm: 50,
    turnovers: 4,
    buildingAgeYears: 0,
    yearsSinceRenovation: 0,
    contentsValue: 10000,
    damageFrequency: "one_two",
    claimOutcome: "paid_full",
    unitInsured: "yes",
    contentsInsured: "yes",
    // Both held at "no protection" in the base input so a test that wants the deposit or the fire
    // term has to ask for it, and every other test's arithmetic is the damage chain alone.
    depositCollected: false,
    petsAndEvents: false,
    smokingAllowed: false,
    fireExtinguisher: true,
    hostCancellations: "none",
    checkinMode: "mixed",
    documentsBeforeCheckin: true,
    preStayStorage: "live_timestamped",
    usedDefaults: [],
    ...overrides,
  };
}

const UNRECOVERED: Partial<RiskInput> = { claimOutcome: "denied_or_unclaimed" };

const contribution = (key: string, input: RiskInput): number =>
  assessRisk(input).factors.find((factor) => factor.key === key)?.contribution ?? Number.NaN;

describe("assessRisk — the decomposition (D11)", () => {
  it("sums its factors to the expected annual loss, exactly", () => {
    for (const scenario of [SCENARIO_A, SCENARIO_B]) {
      const assessment = riskOf(scenario);
      const summed = assessment.factors.reduce((total, factor) => total + factor.contribution, 0);

      expect(summed).toBeCloseTo(assessment.expectedAnnualLoss, 6);
    }
  });

  it("partitions the unrecovered damage between the outcome and the missing insurance", () => {
    // Half recovered by the claim, contents fully insured: the unrecovered half is all outcome.
    const partial = inputWith({ claimOutcome: "paid_partial" });

    expect(contribution("unclaimedDamage", partial)).toBeCloseTo(60);
    expect(contribution("insuranceGap", partial)).toBeCloseTo(0);

    // The same input with contents NOT insured adds the 35 % shortfall, still without overlap.
    const uninsured = inputWith({ claimOutcome: "paid_partial", contentsInsured: "no" });

    expect(contribution("unclaimedDamage", uninsured)).toBeCloseTo(60);
    expect(contribution("insuranceGap", uninsured)).toBeCloseTo(39);
    expect(RISK_MODEL.contentsInsuranceRecovery.no).toBe(0.35);
  });

  it("leaves no base at all when the outcome recovered everything", () => {
    const recovered = inputWith({});

    expect(RISK_MODEL.incidentProbability.one_two).toBe(0.3);
    expect(contribution("unclaimedDamage", recovered)).toBeCloseTo(0);
    expect(contribution("turnoverExposure", recovered)).toBeCloseTo(0);
  });

  it("clamps the turnover exposure at both ends", () => {
    // 120 EUR of unrecovered exposure, so the multiplier's delta is visible.
    expect(contribution("turnoverExposure", inputWith({ ...UNRECOVERED, turnovers: 1 }))).toBeCloseTo(
      -48,
    );
    expect(contribution("turnoverExposure", inputWith({ ...UNRECOVERED, turnovers: 4 }))).toBeCloseTo(
      0,
    );
    expect(contribution("turnoverExposure", inputWith({ ...UNRECOVERED, turnovers: 30 }))).toBeCloseTo(
      90,
    );
    expect(RISK_MODEL.turnoverFloor).toBe(0.6);
    expect(RISK_MODEL.turnoverCap).toBe(1.75);
  });

  it("adds a pets-and-events premium only when they are allowed", () => {
    // 120 * 0.3 = 36 on top of the 120 base.
    expect(contribution("petsAndEvents", inputWith({ ...UNRECOVERED, petsAndEvents: true }))).toBeCloseTo(36);
    expect(contribution("petsAndEvents", inputWith({ ...UNRECOVERED }))).toBeCloseTo(0);
  });

  it("recovers part of an unrecovered loss through a deposit that is actually held", () => {
    // 120 of gross exposure, nothing recovered by the claim: a held deposit gives 35 % back.
    expect(contribution("depositProtection", inputWith({ ...UNRECOVERED }))).toBeCloseTo(0);
    expect(
      contribution("depositProtection", inputWith({ ...UNRECOVERED, depositCollected: true })),
    ).toBeCloseTo(-42);
    expect(RISK_MODEL.depositRecoveryShare).toBe(0.35);

    // A claim that already recovered everything is not improved by a deposit, and the cap must
    // not turn the factor into free money.
    expect(
      contribution("depositProtection", inputWith({ depositCollected: true })),
    ).toBeCloseTo(0);
  });

  it("prices smoking indoors on its own chain, and halves it with an extinguisher", () => {
    // 1.2 % of 10 000 a year, and it does not depend on how any claim was settled.
    const smoking = inputWith({ smokingAllowed: true, fireExtinguisher: false });

    expect(contribution("fireHazard", smoking)).toBeCloseTo(120);
    expect(contribution("fireHazard", inputWith({ smokingAllowed: true }))).toBeCloseTo(60);
    expect(contribution("fireHazard", inputWith({}))).toBeCloseTo(0);
    expect(RISK_MODEL.fireExtinguisherRelief).toBe(0.5);

    // The same fire in a building nobody insures costs half again as much.
    expect(
      contribution("fireHazard", inputWith({ smokingAllowed: true, unitInsured: "no" })),
    ).toBeCloseTo(96);
    expect(RISK_MODEL.fireUninsuredMultiplier).toBe(1.6);
  });

  it("scores an undocumented unit worse than a chat-or-gallery one (prep §4.3)", () => {
    const chat = inputWith({ ...UNRECOVERED, preStayStorage: "chat_or_gallery" });
    const none = inputWith({
      ...UNRECOVERED,
      documentsBeforeCheckin: false,
      preStayStorage: null,
    });

    expect(contribution("documentationGap", chat)).toBeCloseTo(18);
    expect(contribution("documentationGap", none)).toBeCloseTo(36);
    expect(contribution("documentationGap", none)).toBeGreaterThan(
      contribution("documentationGap", chat),
    );
    // A live timestamped record is worth a REDUCTION, so its factor is negative.
    expect(contribution("documentationGap", inputWith({ ...UNRECOVERED }))).toBeLessThan(0);
  });

  it("grows the infrastructure reserve with age and shrinks it with a renovation", () => {
    const old = inputWith({ buildingAgeYears: 100, yearsSinceRenovation: 0 });
    const renovated = inputWith({ buildingAgeYears: 100, yearsSinceRenovation: 15 });

    // 50 m² * 3.2 * min(2.2, 1 + 0.12 * 10) * 1 * 0.25 (the structure is insured)
    expect(contribution("infrastructureAge", old)).toBeCloseTo(88);
    expect(contribution("infrastructureAge", renovated)).toBeCloseTo(48.4);
    // The relief caps at 45 %, so sixty unrenovated years cost no more than fifteen.
    expect(contribution("infrastructureAge", inputWith({ buildingAgeYears: 100, yearsSinceRenovation: 60 }))).toBeCloseTo(48.4);
    // Uninsured structure: the whole reserve lands on the host.
    expect(contribution("infrastructureAge", inputWith({ unitInsured: "no" }))).toBeCloseTo(160);
  });
});

describe("assessRisk — selection and the floor (D14)", () => {
  it("names scenario A's damage history as the biggest risk (T7)", () => {
    const assessment = riskOf(SCENARIO_A);
    const byKey = Object.fromEntries(assessment.factors.map((f) => [f.key, f.contribution]));

    expect(byKey.unclaimedDamage).toBeCloseTo(96);
    expect(byKey.infrastructureAge).toBeCloseTo(50.32);
    expect(byKey.documentationGap).toBeCloseTo(16.56);
    expect(byKey.turnoverExposure).toBeCloseTo(14.4);
    expect(byKey.insuranceGap).toBeCloseTo(0);
    expect(byKey.checkinMethod).toBeCloseTo(0);
    expect(byKey.petsAndEvents).toBeCloseTo(0);
    expect(assessment.expectedAnnualLoss).toBeCloseTo(EXPECTED.A.expectedAnnualLoss);
    expect(assessment.topFactor?.key).toBe("unclaimedDamage");
  });

  it("names scenario B's old, unrenovated building as the biggest risk (T7)", () => {
    const assessment = riskOf(SCENARIO_B);
    const byKey = Object.fromEntries(assessment.factors.map((f) => [f.key, f.contribution]));

    expect(byKey.infrastructureAge).toBeCloseTo(451.968);
    expect(byKey.unclaimedDamage).toBeCloseTo(153.6);
    expect(byKey.documentationGap).toBeCloseTo(45.0432);
    expect(byKey.checkinMethod).toBeCloseTo(19.584);
    // NEGATIVE is correct: three turnovers a month is below the 1.0 baseline.
    expect(byKey.turnoverExposure).toBeCloseTo(-23.04);
    expect(assessment.expectedAnnualLoss).toBeCloseTo(EXPECTED.B.expectedAnnualLoss);
    expect(assessment.topFactor?.key).toBe("infrastructureAge");
  });

  it("ranks descending, and breaks a tie by FACTOR_ORDER", () => {
    const contributions = riskOf(SCENARIO_A).ranked.map((factor) => factor.contribution);

    expect([...contributions].sort((a, b) => b - a)).toEqual(contributions);

    const ties = assessRisk(inputWith({ contentsValue: 0, areaSqm: 0 }));

    expect(ties.ranked.map((factor) => factor.key)).toEqual([...FACTOR_ORDER]);
  });

  it("reports no top factor when nothing clears the floor", () => {
    const quiet = assessRisk(inputWith({ contentsValue: 0, areaSqm: 12 }));

    expect(RISK_FLOOR_ANNUAL).toBe(12);
    expect(quiet.expectedAnnualLoss).toBeCloseTo(9.6);
    expect(quiet.topFactor).toBeNull();
  });
});

describe("applyRisk (D12)", () => {
  it("subtracts the expected loss from the annual profit, and divides for the month", () => {
    const result = calculate(SCENARIO_A);

    if (!result) throw new Error("scenario must be computable");

    const adjusted = applyRisk(result.netAnnual, assessRisk(result.riskInput));

    expect(adjusted.annual).toBeCloseTo(EXPECTED.A.riskAdjustedAnnual);
    expect(adjusted.monthly).toBeCloseTo(EXPECTED.A.riskAdjustedMonthly, 6);
  });
});
