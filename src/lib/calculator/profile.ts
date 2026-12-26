import type { CalculatorValues, FieldKey } from "./fields";
import { resolveEnum } from "./engine";
import { PARTIES, RESPONSIBILITIES, type Party, type Responsibility } from "./types";

/** The three cost categories a responsibility answer governs. */
export interface Responsibilities {
  readonly cleaning: Responsibility;
  readonly repairs: Responsibility;
  readonly other: Responsibility;
}

export interface Profile {
  readonly role: Party;
  readonly responsibilities: Responsibilities;
}

export type ResponsibilityCategory = keyof Responsibilities;

/**
 * Which responsibility governs each cost line. Everything not named here — platform fees, taxes,
 * utilities, insurance, software, the management fee itself — falls under `other`, which is the
 * catch-all the operator answers for "who pays for the rest".
 *
 * Consumables sit with cleaning rather than with `other`: they are restocked at a changeover, so
 * the party who turns the unit over is the party who buys them.
 */
export const COST_LINE_RESPONSIBILITY: Partial<Record<FieldKey, ResponsibilityCategory>> = {
  cleaning_cost_monthly: "cleaning",
  laundry_cost_monthly: "cleaning",
  consumables_cost: "cleaning",
  replacements_repairs_monthly: "repairs",
  preventive_maintenance_monthly: "repairs",
};

/** The category a line belongs to, defaulting to `other`. */
export function costLineResponsibility(key: FieldKey): ResponsibilityCategory {
  return COST_LINE_RESPONSIBILITY[key] ?? "other";
}

/** A "shared" line splits evenly; a named line lands whole on the party named. */
export const SHARED_SPLIT = 0.5;

export function shareBorneBy(party: Party, responsibility: Responsibility): number {
  if (responsibility === "shared") return SHARED_SPLIT;

  return responsibility === party ? 1 : 0;
}

/**
 * The role step, resolved. Every field here is required, so the fallbacks are a guard rather than
 * a code path — and they lean the way the risk model does, towards the party who owns the asset,
 * because that is who carries a cost nobody claimed.
 */
export function resolveProfile(values: CalculatorValues): Profile {
  return {
    role: resolveEnum(values, "role", "owner", PARTIES),
    responsibilities: {
      cleaning: resolveEnum(values, "cleaning_responsibility", "owner", RESPONSIBILITIES),
      repairs: resolveEnum(values, "repairs_responsibility", "owner", RESPONSIBILITIES),
      other: resolveEnum(values, "other_costs_responsibility", "owner", RESPONSIBILITIES),
    },
  };
}

/** One party's month: what comes in, what that party pays out, and what is left. */
export interface RolePnl {
  readonly role: Party;
  readonly incomeMonthly: number;
  readonly costsMonthly: number;
  readonly netMonthly: number;
  readonly netAnnual: number;
  /** Net over income. `0` when there is no income to divide by, never `NaN`. */
  readonly marginPct: number;
}

/** The only shape `computeRolePnl` needs from `result.ts`, so the two modules do not import. */
export interface RolePnlInputs {
  readonly grossMonthly: number;
  readonly totalMonthly: number;
  readonly managementFee: number;
  readonly lines: readonly { readonly key: FieldKey; readonly amount: number }[];
}

function ratio(part: number, whole: number): number {
  return whole > 0 ? part / whole : 0;
}

function pnl(role: Party, incomeMonthly: number, costsMonthly: number): RolePnl {
  const netMonthly = incomeMonthly - costsMonthly;

  return {
    role,
    incomeMonthly,
    costsMonthly,
    netMonthly,
    netAnnual: netMonthly * 12,
    marginPct: ratio(netMonthly, incomeMonthly),
  };
}

/** Both sides of one month, keyed by the party that earns it. */
export type PnlByParty = Record<Party, RolePnl>;

/**
 * The same apartment read as two businesses, which is the whole reason the role step exists.
 *
 * **Owner** — the host. Income is the gross the unit takes, and EVERY cost line is a cost to the
 * owner, including the management fee, which is money leaving their pocket whether or not they do
 * the work. `totalMonthly` already carries the quick total's D7 substitution, so the two views
 * cannot disagree about what a month costs.
 *
 * **Operator** — the manager. Income is the management fee alone: an operator does not keep the
 * rent. Costs are only the lines the responsibility answers put on the operator, so an operator
 * who does nothing but turn the unit over nets nearly the whole fee, and one who also carries
 * repairs nets much less. `shared` lines land half on each side.
 */
export function computeRolePnl(profile: Profile, inputs: RolePnlInputs): PnlByParty {
  const operatorCosts = inputs.lines.reduce(
    (total, line) =>
      total +
      line.amount *
        shareBorneBy("operator", profile.responsibilities[costLineResponsibility(line.key)]),
    0,
  );

  return {
    owner: pnl("owner", inputs.grossMonthly, inputs.totalMonthly),
    operator: pnl("operator", inputs.managementFee, operatorCosts),
  };
}

/** The party the visitor is, and therefore the P&L the results lead with. */
export function pnlFor(role: Party, pnlByRole: PnlByParty): RolePnl {
  return pnlByRole[role];
}
