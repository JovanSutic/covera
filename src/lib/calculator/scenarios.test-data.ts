import type { CalculatorValues } from "./fields";

/**
 * Two apartments chosen to land on the two `alert` examples prep §4.2 names: A's biggest risk is
 * its damage history, B's is an old, unrenovated building.
 *
 * The file is named `.test-data.ts`, not `.test.ts`, so vitest does not collect it as a suite and
 * no app module imports it — it adds nothing to the bundle.
 *
 * Both are HOSTS carrying every cost themselves, which is the arrangement the measured figures in
 * `EXPECTED` were taken under. B states its management fee rather than leaving it blank: a blank
 * fee resolves to 0 for a host (a self-managing owner pays nobody), so leaving it blank would
 * quietly drop 600 a month out of B's costs and out of the figures below.
 */
export const SCENARIO_A: CalculatorValues = {
  role: "owner",
  cleaning_responsibility: "owner",
  repairs_responsibility: "owner",
  other_costs_responsibility: "owner",

  area_sqm: "50",
  avg_nightly_rate: "80",
  highest_nightly_rate: "",
  lowest_nightly_rate: "",
  occupied_days_month: "20",
  avg_stay_nights: "4",
  guest_cleaning_fee: "",
  direct_booking_share: "",
  extra_guest_fee: "",
  quick_monthly_revenue: "",

  platform_fee_pct: "15",
  management_fee_pct: "20",
  cleaning_cost_monthly: "",
  laundry_cost_monthly: "",
  consumables_cost: "",
  property_tax_monthly: "",
  tourist_and_income_tax: "110",
  utilities_monthly: "127.5",
  replacements_repairs_monthly: "",
  preventive_maintenance_monthly: "",
  insurance_monthly: "",
  software_tools_monthly: "",
  payment_processing_pct: "2",
  quick_monthly_costs: "",

  building_age_years: "40",
  years_since_renovation: "5",
  monthly_turnovers: "",
  checkin_mode: "mixed",
  contents_value: "",
  had_damage_last_12m: "one_two",
  damage_claim_outcome: "paid_partial",
  unit_insured: "yes",
  contents_insured: "yes",
  deposit_collected: "no",
  pets_and_events: "no",
  smoking_allowed: "no",
  fire_extinguisher: "no",
  host_cancellations_12m: "none",
  uses_pre_stay_docs: "yes",
  pre_stay_record_storage: "chat_or_gallery",
};

export const SCENARIO_B: CalculatorValues = {
  role: "owner",
  cleaning_responsibility: "owner",
  repairs_responsibility: "owner",
  other_costs_responsibility: "owner",

  area_sqm: "120",
  avg_nightly_rate: "140",
  highest_nightly_rate: "",
  lowest_nightly_rate: "",
  occupied_days_month: "15",
  avg_stay_nights: "5",
  guest_cleaning_fee: "",
  direct_booking_share: "40",
  extra_guest_fee: "",
  quick_monthly_revenue: "3000",

  platform_fee_pct: "",
  management_fee_pct: "20",
  cleaning_cost_monthly: "",
  laundry_cost_monthly: "",
  consumables_cost: "",
  property_tax_monthly: "",
  tourist_and_income_tax: "",
  utilities_monthly: "",
  replacements_repairs_monthly: "",
  preventive_maintenance_monthly: "",
  insurance_monthly: "",
  software_tools_monthly: "",
  payment_processing_pct: "",
  quick_monthly_costs: "",

  building_age_years: "95",
  years_since_renovation: "60",
  monthly_turnovers: "",
  checkin_mode: "self_checkin",
  contents_value: "",
  had_damage_last_12m: "none",
  damage_claim_outcome: "",
  unit_insured: "no",
  contents_insured: "yes",
  deposit_collected: "no",
  pets_and_events: "no",
  smoking_allowed: "no",
  fire_extinguisher: "no",
  host_cancellations_12m: "none",
  uses_pre_stay_docs: "no",
  pre_stay_record_storage: "",
};

/** T7's measured figures, stored at full precision so a `toBeCloseTo` precision is not a trap. */
export const EXPECTED = {
  A: {
    turnovers: 5,
    nightlyRevenue: 1600,
    grossMonthly: 1837.5,
    totalCostsMonthly: 1350.75,
    netMonthly: 486.75,
    netAnnual: 5841,
    netPerM2: 9.735,
    netMarginPct: 0.2648979591836735,
    platformFee: 216,
    managementFee: 367.5,
    cleaningCost: 235,
    laundryCost: 85,
    touristIncomeTax: 110,
    paymentProcessing: 36.75,
    expectedAnnualLoss: 177.28,
    riskAdjustedAnnual: 5663.72,
    riskAdjustedMonthly: 471.9766666666667,
    bandId: "40to69",
    percentile: 54.59375,
  },
  B: {
    turnovers: 3,
    nightlyRevenue: 2100,
    grossMonthly: 3000,
    totalCostsMonthly: 1899.8,
    netMonthly: 1100.2,
    netAnnual: 13202.4,
    netPerM2: 9.168333333333333,
    netMarginPct: 0.3667333333333333,
    platformFee: 189,
    managementFee: 600,
    cleaningCost: 246,
    laundryCost: 88.8,
    touristIncomeTax: 180,
    paymentProcessing: 54,
    expectedAnnualLoss: 647.1552,
    riskAdjustedAnnual: 12555.2448,
    riskAdjustedMonthly: 1046.2704,
    bandId: "100to149",
    percentile: 68.06944444444444,
  },
} as const;
