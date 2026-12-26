import type { CalculatorResult } from "./result";
import type { RiskAssessment } from "./risk";

export interface Decision {
  readonly key: string;
  readonly params: Readonly<Record<string, number>>;
}

export interface Verdicts {
  readonly success: readonly Decision[];
  readonly warning: readonly Decision[];
  /** Always present: `risk.default` when no single factor clears the floor (D14). */
  readonly alert: Decision;
  readonly showDocumentationCta: boolean;
}

/**
 * D14: the success factors in display priority, most actionable first. The order of
 * `successCandidates` below IS this order — the p5 test asserts the pair together.
 */
export const SUCCESS_ORDER = [
  "cleaningFeeCoversTurnover",
  "documentationInPlace",
  "netMarginStrong",
  "directBookingsStrong",
  "bothInsured",
] as const;

export const MAX_SUCCESS = 4;
export const MAX_WARNING = 2;
/** D14: below this a cost gap is real but not worth the visitor's attention. */
export const COST_GAP_FLOOR_MONTHLY = 12;
export const NET_MARGIN_STRONG = 0.3;
export const DIRECT_BOOKINGS_STRONG_PCT = 25;
export const OTA_SHARE_WATCH_DIRECT_PCT = 20;
export const MANAGEMENT_FEE_WATCH_PCT = 25;
export const CONSUMABLES_PER_M2_CEILING = 0.8;
export const UTILITIES_PER_M2_CEILING = 2.5;

export function buildVerdicts(result: CalculatorResult, assessment: RiskAssessment): Verdicts {
  const { costs, revenue, riskInput } = result;
  const areaSqm = revenue.areaSqm;

  // prep §4.2's first example, as one number: what the guest pays for a changeover, minus what the
  // changeover actually costs.
  const cleaningSurplus = revenue.cleaningFeeRevenue - (costs.cleaningCost + costs.laundryCost);
  const documentationInPlace =
    riskInput.documentsBeforeCheckin && riskInput.preStayStorage === "live_timestamped";

  const successCandidates: readonly (Decision & { readonly on: boolean })[] = [
    {
      key: "cleaningFeeCoversTurnover",
      params: { surplus: Math.max(0, cleaningSurplus) },
      on: cleaningSurplus >= 0,
    },
    { key: "documentationInPlace", params: {}, on: documentationInPlace },
    {
      key: "netMarginStrong",
      params: { percent: result.netMarginPct },
      on: result.netMarginPct >= NET_MARGIN_STRONG,
    },
    {
      key: "directBookingsStrong",
      params: { percent: costs.directBookingSharePct },
      on: costs.directBookingSharePct >= DIRECT_BOOKINGS_STRONG_PCT,
    },
    {
      key: "bothInsured",
      params: {},
      on: riskInput.unitInsured === "yes" && riskInput.contentsInsured === "yes",
    },
  ];

  const success = successCandidates
    .filter((candidate) => candidate.on)
    .slice(0, MAX_SUCCESS)
    .map(({ key, params }) => ({ key: `success.${key}`, params }));

  const consumablesExcess =
    Math.max(0, costs.consumables / areaSqm - CONSUMABLES_PER_M2_CEILING) * areaSqm;
  const utilitiesExcess =
    Math.max(0, costs.utilities / areaSqm - UTILITIES_PER_M2_CEILING) * areaSqm;

  const warning = [
    { key: "cleaningTurnoverGap", amount: Math.max(0, -cleaningSurplus) },
    {
      key: "otaFeeShare",
      amount:
        costs.directBookingSharePct < OTA_SHARE_WATCH_DIRECT_PCT ? costs.platformFee : 0,
    },
    { key: "consumablesPerM2", amount: consumablesExcess },
    { key: "utilitiesPerM2", amount: utilitiesExcess },
    {
      key: "managementFeeShare",
      amount: costs.managementFeePct > MANAGEMENT_FEE_WATCH_PCT ? costs.managementFee : 0,
    },
  ]
    .filter((gap) => gap.amount >= COST_GAP_FLOOR_MONTHLY)
    .sort((a, b) => b.amount - a.amount)
    .slice(0, MAX_WARNING)
    .map((gap) => ({ key: `warning.${gap.key}`, params: { amount: gap.amount } }));

  const top = assessment.topFactor;

  return {
    success,
    warning,
    alert: top
      ? { key: `risk.${top.key}`, params: { amount: top.contribution } }
      : { key: "risk.default", params: {} },
    showDocumentationCta:
      !riskInput.documentsBeforeCheckin || riskInput.preStayStorage === "chat_or_gallery",
  };
}
