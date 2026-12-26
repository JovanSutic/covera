import { hasLineItemValue, type CalculatorValues, type FieldKey } from "./fields";
import { resolveDefaults, type ResolvedDefaults } from "./defaults";
import { readNumber } from "./schema";
import {
  computeRevenue,
  computeTurnovers,
  defaultedKeys,
  readRiskInput,
  resolveNumber,
  type BreakdownLine,
  type RevenueBreakdown,
  type ResolvedNumber,
  type RiskInput,
} from "./engine";
import { buildAdvice, type Advice } from "./advice";
import { assessExposure, type ExposureAssessment } from "./exposure";
import { computeHiddenCosts, type HiddenCosts } from "./hidden";
import {
  computeRolePnl,
  pnlFor,
  resolveProfile,
  type PnlByParty,
  type Profile,
  type RolePnl,
} from "./profile";
import { applyRisk, assessRisk, type RiskAssessment } from "./risk";

export interface CostsBreakdown {
  readonly totalMonthly: number;
  readonly quickMonthlyCosts: number | null;
  readonly quickTotalApplied: boolean;
  readonly lines: readonly BreakdownLine[];
  readonly usedDefaults: readonly FieldKey[];
  /** The lines the verdict rules read by name (p5), so they never re-derive one. */
  readonly platformFee: number;
  readonly managementFee: number;
  readonly paymentProcessing: number;
  readonly cleaningCost: number;
  readonly laundryCost: number;
  readonly consumables: number;
  readonly utilities: number;
  readonly touristIncomeTax: number;
  /** The resolved insurance line, which `exposure.ts` reads to see whether anything is spent. */
  readonly insurance: number;
  readonly managementFeePct: number;
  readonly directBookingSharePct: number;
}

export interface CalculatorResult {
  readonly revenue: RevenueBreakdown;
  readonly costs: CostsBreakdown;
  /** Step 4's values, resolved — the risk model takes this, not the raw strings. */
  readonly riskInput: RiskInput;
  /** Step 1's values, resolved — the two P&Ls and the hidden-time model take this. */
  readonly profile: Profile;
  readonly turnovers: ResolvedNumber;
  readonly netMonthly: number;
  readonly netAnnual: number;
  readonly netPerM2Monthly: number;
  readonly netMarginPct: number;
  /** The same month read as two businesses. `yourPnl` is the one the visitor is. */
  readonly pnl: PnlByParty;
  readonly yourPnl: RolePnl;
  readonly hidden: HiddenCosts;
  readonly risk: RiskAssessment;
  readonly adjusted: { readonly annual: number; readonly monthly: number };
  readonly exposure: ExposureAssessment;
  readonly advice: readonly Advice[];
  /** Every field that came from a default instead of the visitor, for the badge (D8). */
  readonly usedDefaults: readonly FieldKey[];
}

/**
 * prep §3's cost table. Three decisions are visible here and nowhere else:
 *
 * 1. The platform commission applies to the PLATFORM's share of the accommodation revenue —
 *    `1 - direct_booking_share / 100` — which is what prep §3's parenthetical says, and it is why
 *    a high direct-booking share lowers the fee even though gross revenue is unchanged.
 * 2. `nightlyRevenue`, not `grossMonthly`, is the base for that fee: cleaning fees and extras are
 *    not commissionable accommodation revenue.
 * 3. Every line is a MONTHLY figure. The two cleaning lines are the ones where that was not
 *    always true: they used to be asked per turnover, which put a nightly-shaped number in a
 *    monthly column and made the total depend on a turnover count the visitor never saw. Their
 *    default is still built from a per-turnover rate — that is a modelling detail, and it is
 *    multiplied by the turnover count here so the field the visitor reads is monthly like the rest.
 */
export function computeCosts(
  values: CalculatorValues,
  defaults: ResolvedDefaults,
  revenue: RevenueBreakdown,
  profile: Profile,
  riskInput: RiskInput,
): CostsBreakdown {
  const turnovers = revenue.turnovers;
  const grossMonthly = revenue.grossMonthly;

  const directBookingShare = resolveNumber(
    values,
    "direct_booking_share",
    defaults.directBookingSharePct,
  );
  const platformFeePct = resolveNumber(values, "platform_fee_pct", defaults.platformFeePct);
  // A host who leaves this blank is self-managing, so nothing stands in for the blank. An
  // operator who leaves it blank is charging the usual fee, which is also their income.
  const managementFeePct = resolveNumber(
    values,
    "management_fee_pct",
    profile.role === "operator" ? defaults.managementFeePctOperator : 0,
  );
  const paymentProcessingPct = resolveNumber(
    values,
    "payment_processing_pct",
    defaults.paymentProcessingPct,
  );
  const cleaningCostMonthly = resolveNumber(
    values,
    "cleaning_cost_monthly",
    defaults.cleaningCostPerTurnover * turnovers,
  );
  const laundryCostMonthly = resolveNumber(
    values,
    "laundry_cost_monthly",
    defaults.laundryCostPerTurnover * turnovers,
  );
  const consumables = resolveNumber(values, "consumables_cost", defaults.consumablesMonthly);
  const propertyTax = resolveNumber(values, "property_tax_monthly", defaults.propertyTaxMonthly);
  const utilities = resolveNumber(values, "utilities_monthly", defaults.utilitiesMonthly);
  const replacements = resolveNumber(
    values,
    "replacements_repairs_monthly",
    defaults.replacementsMonthly,
  );
  const preventive = resolveNumber(
    values,
    "preventive_maintenance_monthly",
    defaults.preventiveMonthly,
  );
  // A unit the visitor says nobody insures does not quietly pay a premium anyway: charging one
  // would understate the profit of exactly the unit that most needs to see its true position, and
  // it is the cross-reference `exposure.ts` reads ("not insured, and nothing spent on it").
  const nobodyInsured = riskInput.unitInsured === "no" && riskInput.contentsInsured === "no";
  const insurance = resolveNumber(
    values,
    "insurance_monthly",
    nobodyInsured ? 0 : defaults.insuranceMonthly,
  );
  const software = resolveNumber(values, "software_tools_monthly", defaults.softwareMonthly);

  // The one default that depends on revenue rather than area (prep §3: "6% of gross monthly
  // revenue"), which is why it is resolved here and not in `defaults.ts`.
  const touristIncomeTax = resolveNumber(
    values,
    "tourist_and_income_tax",
    grossMonthly * defaults.touristIncomeTaxRate,
  );

  const platformShare = 1 - directBookingShare.value / 100;
  const platformFee = (platformFeePct.value / 100) * revenue.nightlyRevenue * platformShare;
  const managementFee = (managementFeePct.value / 100) * grossMonthly;
  const paymentProcessing = (paymentProcessingPct.value / 100) * grossMonthly;
  const cleaningCost = cleaningCostMonthly.value;
  const laundryCost = laundryCostMonthly.value;

  const lines: BreakdownLine[] = [
    { key: "platform_fee_pct", amount: platformFee, origin: platformFeePct.origin },
    { key: "management_fee_pct", amount: managementFee, origin: managementFeePct.origin },
    { key: "cleaning_cost_monthly", amount: cleaningCost, origin: cleaningCostMonthly.origin },
    { key: "laundry_cost_monthly", amount: laundryCost, origin: laundryCostMonthly.origin },
    { key: "consumables_cost", amount: consumables.value, origin: consumables.origin },
    { key: "property_tax_monthly", amount: propertyTax.value, origin: propertyTax.origin },
    {
      key: "tourist_and_income_tax",
      amount: touristIncomeTax.value,
      origin: touristIncomeTax.origin,
    },
    { key: "utilities_monthly", amount: utilities.value, origin: utilities.origin },
    {
      key: "replacements_repairs_monthly",
      amount: replacements.value,
      origin: replacements.origin,
    },
    {
      key: "preventive_maintenance_monthly",
      amount: preventive.value,
      origin: preventive.origin,
    },
    { key: "insurance_monthly", amount: insurance.value, origin: insurance.origin },
    { key: "software_tools_monthly", amount: software.value, origin: software.origin },
    { key: "payment_processing_pct", amount: paymentProcessing, origin: paymentProcessingPct.origin },
  ];

  const itemizedTotal = lines.reduce((sum, line) => sum + line.amount, 0);
  const quickMonthlyCosts = readNumber(values, "quick_monthly_costs");
  const quickTotalApplied = quickMonthlyCosts !== null && !hasLineItemValue("costs", values);

  return {
    totalMonthly: quickTotalApplied ? quickMonthlyCosts : itemizedTotal,
    quickMonthlyCosts,
    quickTotalApplied,
    lines,
    usedDefaults: defaultedKeys([
      ["platform_fee_pct", platformFeePct],
      ["management_fee_pct", managementFeePct],
      ["cleaning_cost_monthly", cleaningCostMonthly],
      ["laundry_cost_monthly", laundryCostMonthly],
      ["consumables_cost", consumables],
      ["property_tax_monthly", propertyTax],
      ["tourist_and_income_tax", touristIncomeTax],
      ["utilities_monthly", utilities],
      ["replacements_repairs_monthly", replacements],
      ["preventive_maintenance_monthly", preventive],
      ["insurance_monthly", insurance],
      ["software_tools_monthly", software],
      ["payment_processing_pct", paymentProcessingPct],
      // A revenue-step field, listed here because it is the platform fee's other input.
      ["direct_booking_share", directBookingShare],
    ]),
    platformFee,
    managementFee,
    paymentProcessing,
    cleaningCost,
    laundryCost,
    consumables: consumables.value,
    utilities: utilities.value,
    touristIncomeTax: touristIncomeTax.value,
    insurance: insurance.value,
    managementFeePct: managementFeePct.value,
    directBookingSharePct: directBookingShare.value,
  };
}

/**
 * The whole answer, composed once. Everything downstream — the view, the tests — reads this
 * object rather than re-deriving a part of it, which is what keeps one figure from being computed
 * two ways and disagreeing with itself on screen.
 */
export function computeResult(
  values: CalculatorValues,
  defaults: ResolvedDefaults,
): CalculatorResult {
  const profile = resolveProfile(values);
  const revenue = computeRevenue(values, defaults);
  const riskInput = readRiskInput(values, defaults);
  const costs = computeCosts(values, defaults, revenue, profile, riskInput);
  const turnovers = computeTurnovers(values);
  const netMonthly = revenue.grossMonthly - costs.totalMonthly;

  const pnl = computeRolePnl(profile, {
    grossMonthly: revenue.grossMonthly,
    totalMonthly: costs.totalMonthly,
    managementFee: costs.managementFee,
    lines: costs.lines,
  });

  const hidden = computeHiddenCosts(profile, riskInput, turnovers.value);
  const risk = assessRisk(riskInput);
  const exposure = assessExposure({
    profile,
    riskInput,
    insuranceSpendMonthly: costs.insurance,
    avgNightlyRate: revenue.avgNightlyRate,
    avgStayNights: revenue.avgStayNights,
    occupancyRate: revenue.occupancyRate,
    infrastructureAnnual:
      risk.factors.find((factor) => factor.key === "infrastructureAge")?.contribution ?? 0,
  });

  return {
    revenue,
    costs,
    riskInput,
    profile,
    turnovers,
    netMonthly,
    netAnnual: netMonthly * 12,
    netPerM2Monthly: revenue.areaSqm > 0 ? netMonthly / revenue.areaSqm : 0,
    netMarginPct: revenue.grossMonthly > 0 ? netMonthly / revenue.grossMonthly : 0,
    pnl,
    yourPnl: pnlFor(profile.role, pnl),
    hidden,
    risk,
    adjusted: applyRisk(netMonthly * 12, risk),
    exposure,
    advice: buildAdvice({ profile, riskInput, risk }),
    usedDefaults: [
      ...new Set([
        ...revenue.usedDefaults,
        ...costs.usedDefaults,
        ...riskInput.usedDefaults,
      ]),
    ],
  };
}

/**
 * D30's guard: the page's only entry point. `null` means `area_sqm` is blank or unusable, in which
 * case there is no area to scale anything by and the page renders the form instead of a result
 * built from zeros. Every other missing value has a documented default; this one has none.
 */
export function calculate(values: CalculatorValues): CalculatorResult | null {
  const areaSqm = readNumber(values, "area_sqm");

  if (areaSqm === null || areaSqm <= 0) return null;

  return computeResult(values, resolveDefaults(areaSqm));
}
