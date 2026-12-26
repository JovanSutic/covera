/**
 * D9: prep §3's fallback table, verbatim. Every entry is either a pure function of `area_sqm`
 * or a flat rate, so this module is total and dependency-free. The two defaults that also
 * depend on *revenue* — the 6 % tourist-and-income tax and the platform fee applied to the
 * platform's share of bookings — are applied in `engine.ts`, which is the only module that
 * knows the revenue figure.
 */
export const DEFAULT_MODEL = {
  // Area-scaled, in EUR. The two cleaning entries are PER-TURNOVER BASES, not monthly figures:
  // every cost the visitor types is monthly, so `computeCosts` multiplies these by the turnover
  // count to produce the monthly default that stands in for a blank field.
  guestCleaningFeePerStay: (m2: number) => 25 + 0.45 * m2,
  cleaningCostPerTurnover: (m2: number) => 22 + 0.5 * m2,
  laundryCostPerTurnover: (m2: number) => 8 + 0.18 * m2,
  consumablesMonthly: (m2: number) => 15 + 0.35 * m2,
  propertyTaxMonthly: (m2: number) => 0.45 * m2,
  utilitiesMonthly: (m2: number) => 55 + 1.45 * m2,
  replacementsMonthly: (m2: number) => 18 + 0.55 * m2,
  preventiveMonthly: (m2: number) => 12 + 0.4 * m2,
  insuranceMonthly: (m2: number) => 10 + 0.25 * m2,
  contentsValue: (m2: number) => 320 * m2,

  // Flat.
  softwareMonthly: 18,
  platformFeePct: 15,
  /**
   * The OPERATOR's default fee, and only the operator's: it is what an operator earns and what a
   * host pays for one. A host who fills the form in and leaves the field blank is self-managing,
   * so the default that stands in for the blank is 0 — see `computeCosts`. Charging a
   * self-managing host a 20 % management fee they never mentioned would understate their profit
   * by a fifth of revenue and invent a cost they do not have.
   */
  managementFeePctOperator: 20,
  paymentProcessingPct: 1.8,
  directBookingSharePct: 10,
  touristIncomeTaxRate: 0.06,
  highestRateMultiplier: 1.45,
  lowestRateMultiplier: 0.7,
} as const;

/**
 * Every default the engine can need, resolved once per render from `area_sqm`. Flat rates are
 * copied through so `engine.ts` contains no numeric literal at all.
 */
export interface ResolvedDefaults {
  readonly guestCleaningFeePerStay: number;
  readonly cleaningCostPerTurnover: number;
  readonly laundryCostPerTurnover: number;
  readonly consumablesMonthly: number;
  readonly propertyTaxMonthly: number;
  readonly utilitiesMonthly: number;
  readonly replacementsMonthly: number;
  readonly preventiveMonthly: number;
  readonly insuranceMonthly: number;
  readonly contentsValue: number;
  readonly softwareMonthly: number;
  readonly platformFeePct: number;
  /** The operator's fee. A host's blank `management_fee_pct` resolves to 0 instead. */
  readonly managementFeePctOperator: number;
  readonly paymentProcessingPct: number;
  readonly directBookingSharePct: number;
  readonly touristIncomeTaxRate: number;
  readonly highestRateMultiplier: number;
  readonly lowestRateMultiplier: number;
}

export function resolveDefaults(areaSqm: number): ResolvedDefaults {
  return {
    guestCleaningFeePerStay: DEFAULT_MODEL.guestCleaningFeePerStay(areaSqm),
    cleaningCostPerTurnover: DEFAULT_MODEL.cleaningCostPerTurnover(areaSqm),
    laundryCostPerTurnover: DEFAULT_MODEL.laundryCostPerTurnover(areaSqm),
    consumablesMonthly: DEFAULT_MODEL.consumablesMonthly(areaSqm),
    propertyTaxMonthly: DEFAULT_MODEL.propertyTaxMonthly(areaSqm),
    utilitiesMonthly: DEFAULT_MODEL.utilitiesMonthly(areaSqm),
    replacementsMonthly: DEFAULT_MODEL.replacementsMonthly(areaSqm),
    preventiveMonthly: DEFAULT_MODEL.preventiveMonthly(areaSqm),
    insuranceMonthly: DEFAULT_MODEL.insuranceMonthly(areaSqm),
    contentsValue: DEFAULT_MODEL.contentsValue(areaSqm),
    softwareMonthly: DEFAULT_MODEL.softwareMonthly,
    platformFeePct: DEFAULT_MODEL.platformFeePct,
    managementFeePctOperator: DEFAULT_MODEL.managementFeePctOperator,
    paymentProcessingPct: DEFAULT_MODEL.paymentProcessingPct,
    directBookingSharePct: DEFAULT_MODEL.directBookingSharePct,
    touristIncomeTaxRate: DEFAULT_MODEL.touristIncomeTaxRate,
    highestRateMultiplier: DEFAULT_MODEL.highestRateMultiplier,
    lowestRateMultiplier: DEFAULT_MODEL.lowestRateMultiplier,
  };
}
