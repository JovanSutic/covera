import type { RiskInput } from "./engine";
import type { Profile } from "./profile";
import { assessRisk, type RiskAssessment } from "./risk";
import { PARTIES, type Party } from "./types";

/**
 * What each remedy is taken to cost a year. Every one of them is an estimate and every one of
 * them is named here so it can be argued with — and so the advice never quotes a premium the
 * model invented inside a template string.
 */
export const ADVICE_MODEL = {
  /** Contents cover, as a share of the contents value per year. */
  contentsPremiumShare: 0.006,
  /** Structure cover, EUR per m² per year. */
  unitPremiumPerM2: 1.2,
  /** A serviced extinguisher: purchase spread over its life plus the annual check. */
  fireExtinguisherAnnual: 25,
} as const;

/** The remedies only the owner can carry out, because they are the owner's to buy or hold. */
const OWNER_ONLY: readonly Party[] = ["owner"];

export interface Advice {
  /** Also the i18n segment: `advice.<key>`. */
  readonly key: string;
  /** `cost` and `benefit` are money, `percent` a 0–1 ratio. Formatted by the view (D13). */
  readonly params: Readonly<Record<string, number>>;
  /**
   * Which party the remedy belongs to. It is not a filter on what the visitor may SEE — the
   * exposure flags are shown to both — but on who can act: an operator does not buy the owner's
   * cover, so telling them to is advice they cannot take.
   */
  readonly roles: readonly Party[];
}

export interface AdviceInputs {
  readonly profile: Profile;
  readonly riskInput: RiskInput;
  readonly risk: RiskAssessment;
}

/**
 * What it would cost to close each gap, and what closing it is worth.
 *
 * The benefit is NOT a table of opinions: every remedy is scored by re-running the same risk
 * model with one input changed and subtracting. That is what makes the advice answerable — "this
 * costs 96 a year and takes 320 off your modelled exposure" is a claim the visitor can check
 * against the figures already on the screen, and it cannot drift from them, because it is the
 * same function that produced them.
 *
 * Only remedies whose benefit is real survive: a fix that would not move the model is not advice,
 * it is a suggestion to spend money for nothing.
 */
export function buildAdvice({ profile, riskInput, risk }: AdviceInputs): readonly Advice[] {
  const benefit = (overrides: Partial<RiskInput>): number =>
    risk.expectedAnnualLoss - assessRisk({ ...riskInput, ...overrides }).expectedAnnualLoss;

  const candidates: readonly (Advice & { readonly on: boolean })[] = [
    {
      key: "contentsInsurance",
      params: {
        cost: riskInput.contentsValue * ADVICE_MODEL.contentsPremiumShare,
        benefit: benefit({ contentsInsured: "yes" }),
      },
      // The owner buys the cover; the operator can raise it, but it is not theirs to take out.
      roles: OWNER_ONLY,
      on: riskInput.contentsInsured === "no",
    },
    {
      key: "unitInsurance",
      params: {
        cost: riskInput.areaSqm * ADVICE_MODEL.unitPremiumPerM2,
        benefit: benefit({ unitInsured: "yes" }),
      },
      roles: OWNER_ONLY,
      on: riskInput.unitInsured === "no",
    },
    {
      key: "fireExtinguisher",
      params: {
        cost: ADVICE_MODEL.fireExtinguisherAnnual,
        benefit: benefit({ fireExtinguisher: true }),
      },
      roles: PARTIES,
      on: riskInput.smokingAllowed && !riskInput.fireExtinguisher,
    },
    {
      key: "noSmokingIndoors",
      params: { cost: 0, benefit: benefit({ smokingAllowed: false }) },
      roles: PARTIES,
      on: riskInput.smokingAllowed,
    },
    {
      key: "liveDocumentation",
      params: {
        cost: 0,
        benefit: benefit({
          documentsBeforeCheckin: true,
          preStayStorage: "live_timestamped",
        }),
      },
      roles: PARTIES,
      on: !riskInput.documentsBeforeCheckin || riskInput.preStayStorage !== "live_timestamped",
    },
    {
      key: "collectDeposit",
      params: { cost: 0, benefit: benefit({ depositCollected: true }) },
      roles: PARTIES,
      on: !riskInput.depositCollected,
    },
  ];

  return candidates
    .filter((candidate) => candidate.on && candidate.roles.includes(profile.role))
    // Biggest win first: the list is a plan, and a plan reads best in order of what it buys.
    .sort((a, b) => (b.params.benefit ?? 0) - (a.params.benefit ?? 0))
    .map(({ key, params, roles }) => ({ key, params, roles }));
}
