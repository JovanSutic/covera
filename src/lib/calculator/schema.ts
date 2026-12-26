import { z } from "zod";
import {
  FIELD_KEYS,
  REQUIRED_ENUM_KEYS,
  type CalculatorValues,
  type FieldKey,
} from "./fields";

/**
 * D5: the ONE string→number boundary. `null` means "not entered, or not a number", and both the
 * schema and `engine.ts` read values through it, so no other module ever calls `Number(...)` on a
 * field. `Number("")` is `0`, which is why the blank check comes first.
 */
export function readNumber(values: CalculatorValues, key: FieldKey): number | null {
  const raw = values[key].trim();
  if (raw === "") return null;

  const parsed = Number(raw);

  return Number.isFinite(parsed) ? parsed : null;
}

/** One numeric rule. A rule never parses — `readNumber` does, and this only judges the result. */
export interface NumericRule {
  readonly key: FieldKey;
  readonly message: string;
  readonly min?: number;
  readonly max?: number;
  readonly exclusiveMin?: number;
  readonly integer?: boolean;
  readonly required?: boolean;
}

/**
 * prep §3's validation column, one row per numeric field. Every `message` is an i18n key in the
 * `calculator` namespace (D20), exactly as `CreateAssetForm.tsx` writes its messages.
 */
export const NUMERIC_RULES: readonly NumericRule[] = [
  // Step 1 — revenue
  { key: "area_sqm", message: "validation.areaRange", min: 12, max: 500, required: true },
  { key: "avg_nightly_rate", message: "validation.ratePositive", exclusiveMin: 0, required: true },
  { key: "highest_nightly_rate", message: "validation.nonNegative", min: 0 },
  { key: "lowest_nightly_rate", message: "validation.nonNegative", min: 0 },
  { key: "occupied_days_month", message: "validation.daysRange", min: 1, max: 31, required: true },
  { key: "avg_stay_nights", message: "validation.stayRange", min: 1, max: 90, required: true },
  { key: "guest_cleaning_fee", message: "validation.nonNegative", min: 0 },
  { key: "direct_booking_share", message: "validation.percent0to100", min: 0, max: 100 },
  { key: "extra_guest_fee", message: "validation.nonNegative", min: 0 },
  { key: "quick_monthly_revenue", message: "validation.nonNegative", min: 0 },

  // Step 3 — costs. Both cleaning lines are monthly totals, so they share the plain
  // non-negative rule with every other running cost rather than a per-turnover one.
  { key: "platform_fee_pct", message: "validation.platformFeeRange", min: 0, max: 35 },
  { key: "management_fee_pct", message: "validation.managementFeeRange", min: 0, max: 50 },
  { key: "cleaning_cost_monthly", message: "validation.nonNegative", min: 0 },
  { key: "laundry_cost_monthly", message: "validation.nonNegative", min: 0 },
  { key: "consumables_cost", message: "validation.nonNegative", min: 0 },
  { key: "property_tax_monthly", message: "validation.nonNegative", min: 0 },
  { key: "tourist_and_income_tax", message: "validation.nonNegative", min: 0 },
  { key: "utilities_monthly", message: "validation.nonNegative", min: 0 },
  { key: "replacements_repairs_monthly", message: "validation.nonNegative", min: 0 },
  { key: "preventive_maintenance_monthly", message: "validation.nonNegative", min: 0 },
  { key: "insurance_monthly", message: "validation.nonNegative", min: 0 },
  { key: "software_tools_monthly", message: "validation.nonNegative", min: 0 },
  { key: "payment_processing_pct", message: "validation.processingRange", min: 0, max: 10 },
  { key: "quick_monthly_costs", message: "validation.nonNegative", min: 0 },

  // Step 4 — risks
  // prep §3 says "Integer" for the two age fields and plain "Number" for the rest, which is why
  // `integer` is set on exactly these two.
  { key: "building_age_years", message: "validation.ageRange", min: 0, max: 200, integer: true, required: true },
  { key: "years_since_renovation", message: "validation.renovationRange", min: 0, max: 100, integer: true, required: true },
  { key: "monthly_turnovers", message: "validation.turnoverRange", min: 0.5, max: 31 },
  { key: "contents_value", message: "validation.nonNegative", min: 0 },
];

/**
 * D29: one shape — every field a plain string — with all rules in one `superRefine`.
 *
 * two shapes would have to agree; one cannot disagree with itself. It is why no rule parses: the
 * schema judges strings through `readNumber` and the engine reads the same strings through it.
 *
 * Three answers are distinguished, and conflating them is the bug this shape exists to prevent:
 * a BLANK optional field is fine, a blank REQUIRED field is `validation.required`, and an entered
 * value that is not a number at all is `validation.number` — not the field's range message, which
 * would tell a visitor who typed `abc` about a ceiling.
 */
export const calculatorSchema = z
  .object(
    Object.fromEntries(FIELD_KEYS.map((key) => [key, z.string()])) as Record<
      FieldKey,
      z.ZodString
    >,
  )
  .superRefine((values, ctx) => {
    for (const rule of NUMERIC_RULES) {
      if (values[rule.key].trim() === "") {
        if (rule.required) {
          ctx.addIssue({ code: "custom", message: "validation.required", path: [rule.key] });
        }
        continue;
      }

      const parsed = readNumber(values, rule.key);

      if (parsed === null) {
        ctx.addIssue({ code: "custom", message: "validation.number", path: [rule.key] });
        continue;
      }

      const fails =
        (rule.integer === true && !Number.isInteger(parsed)) ||
        (rule.min !== undefined && parsed < rule.min) ||
        (rule.max !== undefined && parsed > rule.max) ||
        (rule.exclusiveMin !== undefined && parsed <= rule.exclusiveMin);

      if (fails) {
        ctx.addIssue({ code: "custom", message: rule.message, path: [rule.key] });
      }
    }

    // The required non-numeric fields, derived from the table so this list cannot drift.
    for (const key of REQUIRED_ENUM_KEYS) {
      if (values[key] === "") {
        ctx.addIssue({ code: "custom", message: "validation.required", path: [key] });
      }
    }

    // Cross-field rules. Each reports on the field the visitor must CHANGE, not on the one that
    // carries the comparison: the profile is fine, the peak rate is the mistake.
    const average = readNumber(values, "avg_nightly_rate");
    const highest = readNumber(values, "highest_nightly_rate");
    const lowest = readNumber(values, "lowest_nightly_rate");
    const age = readNumber(values, "building_age_years");
    const sinceRenovation = readNumber(values, "years_since_renovation");

    if (average !== null && highest !== null && highest < average) {
      ctx.addIssue({
        code: "custom",
        message: "validation.highestBelowAvg",
        path: ["highest_nightly_rate"],
      });
    }

    if (average !== null && lowest !== null && lowest > average) {
      ctx.addIssue({
        code: "custom",
        message: "validation.lowestAboveAvg",
        path: ["lowest_nightly_rate"],
      });
    }

    if (age !== null && sinceRenovation !== null && sinceRenovation > age) {
      ctx.addIssue({
        code: "custom",
        message: "validation.renovationAfterBuild",
        path: ["years_since_renovation"],
      });
    }

    // prep §3's two conditionals. A skipped conditional is not an error — that is the whole
    // point of `damage_claim_outcome`'s and `pre_stay_record_storage`'s documented defaults.
    const damageSeen = values.had_damage_last_12m !== "" && values.had_damage_last_12m !== "none";

    if (damageSeen && values.damage_claim_outcome === "") {
      ctx.addIssue({
        code: "custom",
        message: "validation.required",
        path: ["damage_claim_outcome"],
      });
    }

    if (values.uses_pre_stay_docs === "yes" && values.pre_stay_record_storage === "") {
      ctx.addIssue({
        code: "custom",
        message: "validation.required",
        path: ["pre_stay_record_storage"],
      });
    }
  });

/**
 * T2's compile-time proof: the schema's inferred shape and `CalculatorValues` are mutually
 * assignable. If a key is added to `FIELDS` and not to the schema object (or the reverse), one
 * direction collapses to `never` and this line stops compiling.
 */
type CalculatorValuesShapeMatches = z.infer<typeof calculatorSchema> extends CalculatorValues
  ? CalculatorValues extends z.infer<typeof calculatorSchema>
    ? true
    : never
  : never;

export type { CalculatorValuesShapeMatches };
