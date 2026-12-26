import type { RiskInput } from "./engine";

/**
 * D10: every constant the model uses. A magic number inside the function below would be
 * unreviewable, and the tests assert against these names rather than against literals.
 */
export const RISK_MODEL = {
  /** Annual probability of at least one guest-caused incident, by last-12-months history. */
  incidentProbability: { none: 0.1, one_two: 0.3, three_plus: 0.55 },
  /** Share of one incident's cost the outcome recovered. */
  outcomeRecovery: { paid_full: 1, paid_partial: 0.5, denied_or_unclaimed: 0 },
  /** What a deposit that is actually held recovers on top of the claim, by being withheld. */
  depositRecoveryShare: 0.35,
  /** Multiplier on `outcomeRecovery`: an insurer only stands behind covered contents. */
  contentsInsuranceRecovery: { yes: 1, no: 0.35 },
  /** Share of the contents value lost in one incident, before any exposure multiplier. */
  severityShare: 0.04,
  /** Turnover exposure: 1.0 at four turnovers a month, ± 0.15 each, clamped. */
  turnoverBase: 4,
  turnoverStep: 0.15,
  turnoverFloor: 0.6,
  turnoverCap: 1.75,
  petEventMultiplier: 1.3,
  checkinMultiplier: { self_checkin: 1.15, mixed: 1, in_person: 0.9 },
  /** `none` is the case where no documentation is kept at all. */
  documentationMultiplier: { live_timestamped: 0.75, chat_or_gallery: 1.15, none: 1.3 },
  infraRatePerM2Year: 3.2,
  ageFactorBase: 1,
  ageFactorPerDecade: 0.12,
  ageFactorCap: 2.2,
  renovationReliefPerYear: 0.03,
  renovationReliefCap: 0.45,
  /** What still lands on the host when the STRUCTURE is insured. */
  unitInsuranceGap: { yes: 0.25, no: 1 },
  /**
   * Fire, per year, as a share of the contents value, when smoking indoors is allowed. It is the
   * one house rule whose cost is not wear and tear, so it is modelled on its own rather than as
   * another multiplier on the damage chain.
   */
  smokingFireShare: 0.012,
  /** A serviced extinguisher does not remove the exposure, it halves it. */
  fireExtinguisherRelief: 0.5,
  /** Fire reaches past the item that started it, and worse so in a building nobody insures. */
  fireUninsuredMultiplier: 1.6,
} as const;

/** D11/D14: the tie-break order when two contributions are equal. */
export const FACTOR_ORDER = [
  "unclaimedDamage",
  "insuranceGap",
  "depositProtection",
  "turnoverExposure",
  "checkinMethod",
  "documentationGap",
  "fireHazard",
  "petsAndEvents",
  "infrastructureAge",
] as const;

export type RiskFactorKey = (typeof FACTOR_ORDER)[number];

export interface RiskFactor {
  readonly key: RiskFactorKey;
  /** EUR per year. May be NEGATIVE — a low turnover count reduces expected loss. */
  readonly contribution: number;
}

export interface RiskAssessment {
  readonly factors: readonly RiskFactor[];
  /** Descending by contribution; ties broken by `FACTOR_ORDER`. */
  readonly ranked: readonly RiskFactor[];
  readonly expectedAnnualLoss: number;
  /** The single biggest risk, or `null` when every factor is under the floor (D14). */
  readonly topFactor: RiskFactor | null;
}

/** D14: a factor below this is noise, not a risk worth an `alert` box. */
export const RISK_FLOOR_ANNUAL = 12;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * D11's disjoint decomposition. The damage side is split so the factors SUM EXACTLY to
 * `expectedAnnualLoss`, which is what makes "the single highest-weighted risk factor" an honest
 * claim rather than a ranking over overlapping terms. `fireHazard` and `infrastructureAge` are
 * each their own chain and are added whole, so the sum stays exact at eight factors:
 *
 * - `grossDamage` is the raw exposure, before any multiplier.
 * - `(1 - recovery)` is algebraically `(1 - outcome) + outcome * (1 - contentsInsurance) - deposit`,
 *   so `unclaimedDamage`, `insuranceGap` and `depositProtection` partition it with no overlap —
 *   and `depositProtection` is NEGATIVE, because a deposit held is money the loss does not take.
 * - each exposure multiplier is then applied one at a time and its DELTA is one factor, so
 *   `base + turnoverExposure + petsAndEvents + checkinMethod + documentationGap == damageLoss`.
 *
 * A multiplier below 1 makes its factor NEGATIVE, which is correct: three turnovers a month is
 * less exposure than four. D14's floor is what keeps such a term out of the `alert` ranking.
 */
export function assessRisk(input: RiskInput): RiskAssessment {
  const probability = RISK_MODEL.incidentProbability[input.damageFrequency];
  const outcome = RISK_MODEL.outcomeRecovery[input.claimOutcome];
  const contentsInsurance = RISK_MODEL.contentsInsuranceRecovery[input.contentsInsured];
  const depositRecovery = input.depositCollected ? RISK_MODEL.depositRecoveryShare : 0;
  // Capped at 1: three sources of recovery cannot together give back more than the loss.
  const recovery = Math.min(1, outcome * contentsInsurance + depositRecovery);

  const grossDamage = probability * input.contentsValue * RISK_MODEL.severityShare;
  const unclaimedDamage = grossDamage * (1 - outcome);
  const insuranceGap = grossDamage * outcome * (1 - contentsInsurance);
  const base = grossDamage * (1 - recovery);
  // Taken as the residual rather than as `-grossDamage * depositRecovery`, so it absorbs the cap
  // above: when a claim and a deposit together would recover more than the loss, the excess lands
  // here and the three factors still sum to `base` exactly. D11's whole claim is that sum.
  const depositProtection = base - unclaimedDamage - insuranceGap;

  const turnoverMultiplier = clamp(
    1 + RISK_MODEL.turnoverStep * (input.turnovers - RISK_MODEL.turnoverBase),
    RISK_MODEL.turnoverFloor,
    RISK_MODEL.turnoverCap,
  );
  const petMultiplier = input.petsAndEvents ? RISK_MODEL.petEventMultiplier : 1;
  const checkinMultiplier = RISK_MODEL.checkinMultiplier[input.checkinMode];
  const documentationMultiplier =
    input.documentsBeforeCheckin && input.preStayStorage !== null
      ? RISK_MODEL.documentationMultiplier[input.preStayStorage]
      : RISK_MODEL.documentationMultiplier.none;

  const afterTurnover = base * turnoverMultiplier;
  const afterPets = afterTurnover * petMultiplier;
  const afterCheckin = afterPets * checkinMultiplier;
  const damageLoss = afterCheckin * documentationMultiplier;

  const ageFactor = Math.min(
    RISK_MODEL.ageFactorCap,
    RISK_MODEL.ageFactorBase + RISK_MODEL.ageFactorPerDecade * (input.buildingAgeYears / 10),
  );
  const renovationFactor =
    1 -
    Math.min(
      RISK_MODEL.renovationReliefCap,
      RISK_MODEL.renovationReliefPerYear * input.yearsSinceRenovation,
    );
  const infrastructureAge =
    input.areaSqm *
    RISK_MODEL.infraRatePerM2Year *
    ageFactor *
    renovationFactor *
    RISK_MODEL.unitInsuranceGap[input.unitInsured];

  // Fire is a separate chain from the damage one above, because it does not depend on how the
  // claim was settled — a fire is not a claim, it is a loss. Smoking indoors is the trigger; an
  // extinguisher halves it; an uninsured structure makes the aftermath half again as bad.
  const fireExposure = input.smokingAllowed
    ? input.contentsValue *
      RISK_MODEL.smokingFireShare *
      (input.fireExtinguisher ? RISK_MODEL.fireExtinguisherRelief : 1) *
      (input.unitInsured === "no" ? RISK_MODEL.fireUninsuredMultiplier : 1)
    : 0;

  const factors: RiskFactor[] = [
    { key: "unclaimedDamage", contribution: unclaimedDamage },
    { key: "insuranceGap", contribution: insuranceGap },
    { key: "depositProtection", contribution: depositProtection },
    { key: "turnoverExposure", contribution: afterTurnover - base },
    { key: "checkinMethod", contribution: afterCheckin - afterPets },
    { key: "documentationGap", contribution: damageLoss - afterCheckin },
    { key: "fireHazard", contribution: fireExposure },
    { key: "petsAndEvents", contribution: afterPets - afterTurnover },
    { key: "infrastructureAge", contribution: infrastructureAge },
  ];

  const ranked = [...factors].sort(
    (a, b) =>
      b.contribution - a.contribution || FACTOR_ORDER.indexOf(a.key) - FACTOR_ORDER.indexOf(b.key),
  );

  return {
    factors,
    ranked,
    expectedAnnualLoss: damageLoss + infrastructureAge + fireExposure,
    topFactor: ranked[0].contribution >= RISK_FLOOR_ANNUAL ? ranked[0] : null,
  };
}

/** D12: the risk-adjusted profit. One subtraction over an itemised loss, so the alert can name it. */
export function applyRisk(
  annualNetProfit: number,
  assessment: RiskAssessment,
): { readonly annual: number; readonly monthly: number } {
  const annual = annualNetProfit - assessment.expectedAnnualLoss;

  return { annual, monthly: annual / 12 };
}
