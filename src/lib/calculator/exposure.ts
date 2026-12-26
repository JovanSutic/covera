import type { RiskInput } from "./engine";
import type { Profile } from "./profile";
import { RISK_MODEL } from "./risk";
import type { CancellationCount } from "./types";

/**
 * Every threshold the cross-referenced flags use. They are here rather than inline because a
 * reader has to be able to argue with a number, and because the tests assert against these names
 * instead of against literals.
 */
export const EXPOSURE_MODEL = {
  /** Above this contents value, an uninsured unit is a high-value exposure rather than a small one. */
  highValueThreshold: 12_000,
  /** A building at least this old, last renovated at least `renovationStaleYears` ago, is "old". */
  oldBuildingYears: 40,
  renovationStaleYears: 15,
  /** Occupancy below this share of the month is low, whatever the rate. */
  lowOccupancyShare: 0.5,
  /** Occupancy below this share is low FOR THE PRICE when the rate is at or above `premiumRate`. */
  premiumOccupancyShare: 0.55,
  /** An average nightly rate at or above this is premium. */
  premiumRate: 120,
  /** A deposit below this share of the contents value does not really stand behind them. */
  depositCoverageShare: 0.1,
  /** Cancellations per year behind each answer, for the lost-revenue estimate. */
  cancellationsPerYear: { none: 0, one_two: 1.5, three_plus: 3.5 },
  /** Fire escalation, matching `worstCaseIncident`. */
  fireEscalation: 1.6,
  /** An uninsured structural failure arrives as several years of the reserve at once. */
  structuralEventYears: 4,
} as const;

export type ExposureSeverity = "high" | "medium";

export interface ExposureFlag {
  /** Also the i18n segment: `exposure.<key>.title` and `exposure.<key>.body`. */
  readonly key: string;
  readonly severity: ExposureSeverity;
  /** EUR a year the flag stands for, or `0` when it is a condition rather than a figure. */
  readonly amount: number;
}

export interface ExposureAssessment {
  /** Descending: `high` before `medium`, and the larger amount first inside each. */
  readonly flags: readonly ExposureFlag[];
  /**
   * What ONE bad event costs, which is a different question from the annual expected loss — the
   * year it happens, it is not a tenth of a year's exposure, it is the whole thing at once.
   */
  readonly worstCaseIncident: number;
  /** Cancellation exposure, EUR a year, kept separate because it is lost income, not a loss. */
  readonly cancellationExposure: number;
}

export interface ExposureInputs {
  readonly profile: Profile;
  readonly riskInput: RiskInput;
  /** The resolved monthly insurance line, which is 0 for a unit nobody insures. */
  readonly insuranceSpendMonthly: number;
  readonly avgNightlyRate: number;
  readonly avgStayNights: number;
  readonly occupancyRate: number;
  /** The `infrastructureAge` contribution, so the flag can carry the model's own figure. */
  readonly infrastructureAnnual: number;
}

/** Occupied nights a month implied by the answer, so a cancellation's cost is its whole stay. */
function cancellationCount(count: CancellationCount): number {
  return EXPOSURE_MODEL.cancellationsPerYear[count];
}

/**
 * The cross-referenced risks: each flag is a fact that only becomes a risk when two or three
 * separate answers are read together. That is the whole point — "no insurance" is a choice, and
 * "no insurance on a 90-year-old unrenovated building you spend nothing on" is a different thing.
 *
 * Nothing here re-derives the risk model. `infrastructureAnnual` is handed in so the flag and the
 * `alert` box cannot quote two different numbers for the same building.
 */
export function assessExposure(inputs: ExposureInputs): ExposureAssessment {
  const { profile, riskInput: risk } = inputs;
  const flags: ExposureFlag[] = [];

  const oldBuilding =
    risk.buildingAgeYears >= EXPOSURE_MODEL.oldBuildingYears &&
    risk.yearsSinceRenovation >= EXPOSURE_MODEL.renovationStaleYears;
  const unitUninsured = risk.unitInsured === "no";
  const contentsUninsured = risk.contentsInsured === "no";
  const highValue = risk.contentsValue >= EXPOSURE_MODEL.highValueThreshold;
  const fireHazard = risk.smokingAllowed && !risk.fireExtinguisher;
  const noInsuranceSpend = inputs.insuranceSpendMonthly <= 0;
  const lowOccupancy = inputs.occupancyRate < EXPOSURE_MODEL.lowOccupancyShare;
  const premiumRate = inputs.avgNightlyRate >= EXPOSURE_MODEL.premiumRate;
  const cancellations = cancellationCount(risk.hostCancellations);

  // Fire first: it is the only flag where the two answers that create it are both house rules the
  // visitor can change this afternoon.
  if (fireHazard) {
    flags.push({ key: "fireHazard", severity: "high", amount: 0 });
  }

  if (fireHazard && unitUninsured) {
    flags.push({ key: "fireUninsured", severity: "high", amount: 0 });
  }

  // "An old building nobody has touched, and no cover on the structure" — two facts the visitor
  // gave in different steps, read together.
  if (unitUninsured && oldBuilding) {
    flags.push({
      key: "uninsuredOldBuilding",
      severity: "high",
      amount: inputs.infrastructureAnnual,
    });
  }

  // The stronger form of the same finding: nothing covered at all, and nothing paid for cover.
  if (unitUninsured && contentsUninsured && noInsuranceSpend) {
    flags.push({ key: "noInsuranceSpend", severity: "high", amount: 0 });
  }

  if (contentsUninsured && highValue) {
    flags.push({ key: "uninsuredHighValue", severity: "high", amount: risk.contentsValue });
  }

  if (contentsUninsured && highValue && !risk.depositCollected) {
    flags.push({ key: "uninsuredNoDeposit", severity: "high", amount: risk.contentsValue });
  }

  // A price nobody pays is not a price. The pair is the finding; either half alone is not.
  if (premiumRate && inputs.occupancyRate < EXPOSURE_MODEL.premiumOccupancyShare) {
    flags.push({ key: "premiumRateLowOccupancy", severity: "medium", amount: 0 });
  } else if (lowOccupancy) {
    flags.push({ key: "lowOccupancy", severity: "medium", amount: 0 });
  }

  const cancellationExposure =
    cancellations * inputs.avgStayNights * inputs.avgNightlyRate;

  if (cancellations > 0) {
    flags.push({
      key: "hostCancellations",
      severity: "high",
      amount: cancellationExposure,
    });
  }

  // The operator's exposure is not damage, it is empty nights: income is a share of what the unit
  // takes, so a stopped unit costs the operator everything and the owner only the margin.
  if (profile.role === "operator" && (lowOccupancy || cancellations > 0)) {
    flags.push({ key: "operatorUptime", severity: "high", amount: 0 });
  }

  const worstCaseIncident =
    risk.contentsValue * (fireHazard ? EXPOSURE_MODEL.fireEscalation : 1) +
    (unitUninsured
      ? risk.areaSqm * RISK_MODEL.infraRatePerM2Year * EXPOSURE_MODEL.structuralEventYears
      : 0);

  const ranked = [...flags].sort(
    (a, b) =>
      (a.severity === b.severity ? 0 : a.severity === "high" ? -1 : 1) || b.amount - a.amount,
  );

  return { flags: ranked, worstCaseIncident, cancellationExposure };
}

/** How many months of a given monthly net one event would swallow. `0` when there is no net. */
export function monthsOfNet(amount: number, netMonthly: number): number {
  return netMonthly > 0 ? amount / netMonthly : 0;
}
