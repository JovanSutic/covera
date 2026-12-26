import {
  CANCELLATION_COUNTS,
  CHECKIN_MODES,
  CLAIM_OUTCOMES,
  DAMAGE_FREQUENCIES,
  PARTIES,
  PRE_STAY_STORAGE,
  RESPONSIBILITIES,
  type FormStepId,
} from "./types";

/** How a field is rendered, and which rule family the schema applies to it (D20). */
export type FieldKind = "number" | "percent" | "enum" | "yesNo";

export interface FieldSpec {
  readonly kind: FieldKind;
  readonly required: boolean;
  /** D7: a step's quick total, or a line item whose edit overrides it. */
  readonly quickTotal?: "total" | "lineItem";
  /** `kind: "enum"` only — the value list, labelled by `enum.<key>.<value>`. */
  readonly options?: readonly string[];
}

/**
 * Every field, in prep §3's order with the role step in front of it. This tuple is the key list
 * AND the source of `FieldKey`; `FIELDS` is a `Record` over it, so a key added in one place and
 * not the other is a compile error rather than a runtime `undefined`.
 */
export const FIELD_KEYS = [
  // Step 1 — who is answering, and who carries what
  "role",
  "cleaning_responsibility",
  "repairs_responsibility",
  "other_costs_responsibility",

  // Step 2 — revenue
  "area_sqm",
  "avg_nightly_rate",
  "highest_nightly_rate",
  "lowest_nightly_rate",
  "occupied_days_month",
  "avg_stay_nights",
  "guest_cleaning_fee",
  "direct_booking_share",
  "extra_guest_fee",
  "quick_monthly_revenue",

  // Step 3 — costs. Every running cost is a MONTHLY figure, without exception.
  "platform_fee_pct",
  "management_fee_pct",
  "cleaning_cost_monthly",
  "laundry_cost_monthly",
  "consumables_cost",
  "property_tax_monthly",
  "tourist_and_income_tax",
  "utilities_monthly",
  "replacements_repairs_monthly",
  "preventive_maintenance_monthly",
  "insurance_monthly",
  "software_tools_monthly",
  "payment_processing_pct",
  "quick_monthly_costs",

  // Step 4 — risks
  "building_age_years",
  "years_since_renovation",
  "monthly_turnovers",
  "checkin_mode",
  "contents_value",
  "had_damage_last_12m",
  "damage_claim_outcome",
  "unit_insured",
  "contents_insured",
  "deposit_collected",
  "pets_and_events",
  "smoking_allowed",
  "fire_extinguisher",
  "host_cancellations_12m",
  "uses_pre_stay_docs",
  "pre_stay_record_storage",
] as const;

export type FieldKey = (typeof FIELD_KEYS)[number];

/**
 * The whole model, flat (D5). `""` means "not entered" for every optional field — never
 * `undefined`, never `NaN` — so a controlled input can always render it and the
 * string→number boundary is exactly one place (`engine.ts`).
 */
export type CalculatorValues = Record<FieldKey, string>;

export const FIELDS: Record<FieldKey, FieldSpec> = {
  // Step 1 — role and responsibilities
  role: { kind: "enum", required: true, options: PARTIES },
  cleaning_responsibility: { kind: "enum", required: true, options: RESPONSIBILITIES },
  repairs_responsibility: { kind: "enum", required: true, options: RESPONSIBILITIES },
  other_costs_responsibility: { kind: "enum", required: true, options: RESPONSIBILITIES },

  // Step 2 — revenue
  area_sqm: { kind: "number", required: true },
  avg_nightly_rate: { kind: "number", required: true },
  highest_nightly_rate: { kind: "number", required: false, quickTotal: "lineItem" },
  lowest_nightly_rate: { kind: "number", required: false, quickTotal: "lineItem" },
  occupied_days_month: { kind: "number", required: true },
  avg_stay_nights: { kind: "number", required: true },
  guest_cleaning_fee: { kind: "number", required: false, quickTotal: "lineItem" },
  // T8: NOT a line item. A bookings share is not a component of the revenue total, and marking it
  // as one made a visitor's `direct_booking_share` entry silently discard the monthly revenue
  // total they had typed (measured: `npx tsx` trial, 2026-12-26).
  direct_booking_share: { kind: "percent", required: false },
  // ONE thing, not three: the fee a booking pays for guests above the base occupancy. It used to
  // bundle "extra guest" with "late check-in" and "late check-out", which is three separate fees
  // under one label and could not be answered honestly.
  extra_guest_fee: { kind: "number", required: false, quickTotal: "lineItem" },
  quick_monthly_revenue: { kind: "number", required: false, quickTotal: "total" },

  // Step 3 — costs
  platform_fee_pct: { kind: "percent", required: false, quickTotal: "lineItem" },
  management_fee_pct: { kind: "percent", required: false, quickTotal: "lineItem" },
  cleaning_cost_monthly: { kind: "number", required: false, quickTotal: "lineItem" },
  laundry_cost_monthly: { kind: "number", required: false, quickTotal: "lineItem" },
  consumables_cost: { kind: "number", required: false, quickTotal: "lineItem" },
  property_tax_monthly: { kind: "number", required: false, quickTotal: "lineItem" },
  tourist_and_income_tax: { kind: "number", required: false, quickTotal: "lineItem" },
  utilities_monthly: { kind: "number", required: false, quickTotal: "lineItem" },
  replacements_repairs_monthly: { kind: "number", required: false, quickTotal: "lineItem" },
  preventive_maintenance_monthly: { kind: "number", required: false, quickTotal: "lineItem" },
  insurance_monthly: { kind: "number", required: false, quickTotal: "lineItem" },
  software_tools_monthly: { kind: "number", required: false, quickTotal: "lineItem" },
  payment_processing_pct: { kind: "percent", required: false, quickTotal: "lineItem" },
  quick_monthly_costs: { kind: "number", required: false, quickTotal: "total" },

  // Step 4 — risks
  building_age_years: { kind: "number", required: true },
  years_since_renovation: { kind: "number", required: true },
  monthly_turnovers: { kind: "number", required: false },
  checkin_mode: { kind: "enum", required: true, options: CHECKIN_MODES },
  contents_value: { kind: "number", required: false },
  had_damage_last_12m: { kind: "enum", required: true, options: DAMAGE_FREQUENCIES },
  damage_claim_outcome: { kind: "enum", required: false, options: CLAIM_OUTCOMES },
  unit_insured: { kind: "yesNo", required: true },
  contents_insured: { kind: "yesNo", required: true },
  deposit_collected: { kind: "yesNo", required: true },
  // Pets and events only: smoking moved to its own field, because it is the one house rule with a
  // fire consequence and bundling it hid that.
  pets_and_events: { kind: "yesNo", required: false },
  smoking_allowed: { kind: "yesNo", required: true },
  fire_extinguisher: { kind: "yesNo", required: true },
  host_cancellations_12m: { kind: "enum", required: true, options: CANCELLATION_COUNTS },
  uses_pre_stay_docs: { kind: "yesNo", required: true },
  pre_stay_record_storage: { kind: "enum", required: false, options: PRE_STAY_STORAGE },
};

/** The field list per step, in render order (D19). */
export const STEP_FIELDS: Record<FormStepId, readonly FieldKey[]> = {
  profile: [
    "role",
    "cleaning_responsibility",
    "repairs_responsibility",
    "other_costs_responsibility",
  ],
  revenue: [
    "area_sqm",
    "avg_nightly_rate",
    "highest_nightly_rate",
    "lowest_nightly_rate",
    "occupied_days_month",
    "avg_stay_nights",
    "guest_cleaning_fee",
    "direct_booking_share",
    "extra_guest_fee",
    "quick_monthly_revenue",
  ],
  costs: [
    "quick_monthly_costs",
    "platform_fee_pct",
    "management_fee_pct",
    "cleaning_cost_monthly",
    "laundry_cost_monthly",
    "consumables_cost",
    "property_tax_monthly",
    "tourist_and_income_tax",
    "utilities_monthly",
    "replacements_repairs_monthly",
    "preventive_maintenance_monthly",
    "insurance_monthly",
    "software_tools_monthly",
    "payment_processing_pct",
  ],
  risks: [
    "building_age_years",
    "years_since_renovation",
    "monthly_turnovers",
    "checkin_mode",
    "contents_value",
    "had_damage_last_12m",
    "damage_claim_outcome",
    "unit_insured",
    "contents_insured",
    "deposit_collected",
    "pets_and_events",
    "smoking_allowed",
    "fire_extinguisher",
    "host_cancellations_12m",
    "uses_pre_stay_docs",
    "pre_stay_record_storage",
  ],
};

/** A field the schema validates as a number. */
export function isNumericKind(kind: FieldKind): boolean {
  return kind === "number" || kind === "percent";
}

/** The numeric fields, derived — `schema.ts`'s rule table must cover exactly these (p2). */
export const NUMERIC_KEYS: readonly FieldKey[] = FIELD_KEYS.filter((key) =>
  isNumericKind(FIELDS[key].kind),
);

/** The non-numeric fields the visitor must answer, derived the same way (p2). */
export const REQUIRED_ENUM_KEYS: readonly FieldKey[] = FIELD_KEYS.filter(
  (key) => !isNumericKind(FIELDS[key].kind) && FIELDS[key].required,
);

export function fieldNamesOfStep(step: FormStepId): readonly FieldKey[] {
  return STEP_FIELDS[step];
}

/** D7: the line items whose having a value switches the step out of quick-total mode. */
export function lineItemKeys(step: FormStepId): readonly FieldKey[] {
  return STEP_FIELDS[step].filter((key) => FIELDS[key].quickTotal === "lineItem");
}

/** The step's quick total, or `null` for a step that has none. */
export function quickTotalKey(step: FormStepId): FieldKey | null {
  return STEP_FIELDS[step].find((key) => FIELDS[key].quickTotal === "total") ?? null;
}

/** D19: the results breakdown order — the step's fields without the quick total. */
export function breakdownKeys(step: FormStepId): readonly FieldKey[] {
  return STEP_FIELDS[step].filter((key) => FIELDS[key].quickTotal !== "total");
}

/** D7, first half: has the visitor touched any line item in this step? */
export function hasLineItemValue(step: FormStepId, values: CalculatorValues): boolean {
  return lineItemKeys(step).some((key) => values[key].trim() !== "");
}

/** The blank form. Every field is `""`, which is what "not entered" means (D5). */
export const EMPTY_VALUES = Object.fromEntries(
  FIELD_KEYS.map((key) => [key, ""]),
) as CalculatorValues;

export const fieldLabelKey = (key: FieldKey): string => `field.${key}.label`;
export const fieldHelperKey = (key: FieldKey): string => `field.${key}.helper`;

/** D20: yes/no fields share one label pair; every other enum owns its own. */
export function fieldOptionKey(key: FieldKey, value: string): string {
  return FIELDS[key].kind === "yesNo" ? `enum.yesNo.${value}` : `enum.${key}.${value}`;
}
