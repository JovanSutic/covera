import {
  hasLineItemValue,
  type CalculatorValues,
  type FieldKey,
} from "./fields";
import type { ResolvedDefaults } from "./defaults";
import { readNumber } from "./schema";
import {
  CANCELLATION_COUNTS,
  CHECKIN_MODES,
  CLAIM_OUTCOMES,
  DAMAGE_FREQUENCIES,
  PRE_STAY_STORAGE,
  YES_NO,
  type CancellationCount,
  type CheckinMode,
  type ClaimOutcome,
  type DamageFrequency,
  type PreStayStorage,
  type ValueOrigin,
  type YesNo,
} from "./types";

/** A number the visitor entered, or the default that stood in for it (D8). */
export interface ResolvedNumber {
  readonly value: number;
  readonly origin: ValueOrigin;
}

/** One line of the results breakdown (D19). `key` is also the field segment of its i18n key. */
export interface BreakdownLine {
  readonly key: FieldKey;
  readonly amount: number;
  readonly origin: ValueOrigin;
}

/** The days a month is taken to have when occupancy is expressed as a share of it. */
export const DAYS_PER_MONTH = 30;

export interface RevenueBreakdown {
  readonly areaSqm: number;
  readonly avgNightlyRate: number;
  readonly occupiedDaysMonth: number;
  readonly avgStayNights: number;
  readonly turnovers: number;
  /** Occupied nights as a share of `DAYS_PER_MONTH`, clamped to 1. */
  readonly occupancyRate: number;
  readonly highestNightlyRate: number;
  readonly lowestNightlyRate: number;
  readonly nightlyRevenue: number;
  readonly cleaningFeeRevenue: number;
  readonly extraRevenue: number;
  readonly quickMonthlyRevenue: number | null;
  readonly quickTotalApplied: boolean;
  readonly grossMonthly: number;
  readonly lines: readonly BreakdownLine[];
  readonly usedDefaults: readonly FieldKey[];
}

/**
 * Step 4's values as the risk model needs them (p5), resolved once. Every conditional default
 * prep §3 documents is applied HERE, so `risk.ts` contains no `??` and no branch on a raw string.
 */
export interface RiskInput {
  readonly areaSqm: number;
  readonly turnovers: number;
  readonly buildingAgeYears: number;
  readonly yearsSinceRenovation: number;
  readonly contentsValue: number;
  readonly damageFrequency: DamageFrequency;
  readonly claimOutcome: ClaimOutcome;
  readonly unitInsured: YesNo;
  readonly contentsInsured: YesNo;
  /** Whether a security deposit is actually taken, which is what makes one real protection. */
  readonly depositCollected: boolean;
  readonly petsAndEvents: boolean;
  readonly smokingAllowed: boolean;
  readonly fireExtinguisher: boolean;
  readonly hostCancellations: CancellationCount;
  readonly checkinMode: CheckinMode;
  readonly documentsBeforeCheckin: boolean;
  /** `null` when documentation is not kept at all — prep §3's storage field is meaningless then. */
  readonly preStayStorage: PreStayStorage | null;
  readonly usedDefaults: readonly FieldKey[];
}

/** The keys whose value came from a default, for the results badge (D8). Exported for p4. */
export function defaultedKeys(
  entries: readonly (readonly [FieldKey, ResolvedNumber])[],
): FieldKey[] {
  return entries.filter(([, entry]) => entry.origin === "defaulted").map(([key]) => key);
}

/**
 * An optional number, or the computed default that stands in for it. Exported because p4's cost
 * engine resolves its thirteen lines the same way, and a second copy of the `origin` rule is how
 * the defaults badge starts disagreeing with the default that was actually used.
 */
export function resolveNumber(
  values: CalculatorValues,
  key: FieldKey,
  fallback: number,
): ResolvedNumber {
  const entered = readNumber(values, key);

  return entered === null
    ? { value: fallback, origin: "defaulted" }
    : { value: entered, origin: "entered" };
}

/**
 * An enum field, or its documented default when the visitor skipped it. Membership is checked
 * against the list, so a corrupted value degrades to the default rather than reaching the risk
 * model as a `CheckinMode` it is not.
 *
 * Exported because `profile.ts` resolves the role and the three responsibility fields the same
 * way, and a second membership check is a second place a corrupted value can get through.
 */
export function resolveEnum<T extends string>(
  values: CalculatorValues,
  key: FieldKey,
  fallback: T,
  allowed: readonly T[],
): T {
  const raw = values[key];

  return (allowed as readonly string[]).includes(raw) ? (raw as T) : fallback;
}

/** A yes/no field, or `false` when it is blank or unrecognised. */
export function resolveYesNo(values: CalculatorValues, key: FieldKey, fallback: YesNo): boolean {
  return resolveEnum(values, key, fallback, YES_NO) === "yes";
}

/** prep §3: turnovers per month — entered, or derived from occupied days and stay length. */
export function computeTurnovers(values: CalculatorValues): ResolvedNumber {
  const entered = readNumber(values, "monthly_turnovers");

  if (entered !== null) return { value: entered, origin: "entered" };

  // `?? 0` keeps this total for a blank required field; the results view only renders after steps
  // 1 and 3 validate, so it is a guard rather than a code path. `avg_stay_nights` is >= 1 on any
  // validated form, which is why the divisor guard is belt-and-braces.
  const days = readNumber(values, "occupied_days_month") ?? 0;
  const stay = readNumber(values, "avg_stay_nights") ?? 0;

  return { value: stay > 0 ? days / stay : 0, origin: "defaulted" };
}

export function computeRevenue(
  values: CalculatorValues,
  defaults: ResolvedDefaults,
): RevenueBreakdown {
  const areaSqm = readNumber(values, "area_sqm") ?? 0;
  const avgNightlyRate = readNumber(values, "avg_nightly_rate") ?? 0;
  const occupiedDaysMonth = readNumber(values, "occupied_days_month") ?? 0;
  const avgStayNights = readNumber(values, "avg_stay_nights") ?? 0;
  const turnovers = computeTurnovers(values).value;

  const highestNightlyRate = resolveNumber(
    values,
    "highest_nightly_rate",
    avgNightlyRate * defaults.highestRateMultiplier,
  );
  const lowestNightlyRate = resolveNumber(
    values,
    "lowest_nightly_rate",
    avgNightlyRate * defaults.lowestRateMultiplier,
  );
  const guestCleaningFeePerStay = resolveNumber(
    values,
    "guest_cleaning_fee",
    defaults.guestCleaningFeePerStay,
  );
  const extraGuestFeeMonthly = resolveNumber(values, "extra_guest_fee", 0);
  const quickMonthlyRevenue = readNumber(values, "quick_monthly_revenue");

  const nightlyRevenue = avgNightlyRate * occupiedDaysMonth;
  const cleaningFeeRevenue = guestCleaningFeePerStay.value * turnovers;
  const extraRevenue = extraGuestFeeMonthly.value;

  // D7: the quick total stands only while NO line item in this step has been touched. Editing one
  // is the visitor saying "itemize it", and the total they typed is then shown as ignored.
  const quickTotalApplied = quickMonthlyRevenue !== null && !hasLineItemValue("revenue", values);
  const grossMonthly = quickTotalApplied
    ? quickMonthlyRevenue
    : nightlyRevenue + cleaningFeeRevenue + extraRevenue;

  const lines: BreakdownLine[] = [
    { key: "avg_nightly_rate", amount: nightlyRevenue, origin: "entered" },
    {
      key: "guest_cleaning_fee",
      amount: cleaningFeeRevenue,
      origin: guestCleaningFeePerStay.origin,
    },
    { key: "extra_guest_fee", amount: extraRevenue, origin: extraGuestFeeMonthly.origin },
  ];

  return {
    areaSqm,
    avgNightlyRate,
    occupiedDaysMonth,
    avgStayNights,
    turnovers,
    occupancyRate: Math.min(1, occupiedDaysMonth / DAYS_PER_MONTH),
    highestNightlyRate: highestNightlyRate.value,
    lowestNightlyRate: lowestNightlyRate.value,
    nightlyRevenue,
    cleaningFeeRevenue,
    extraRevenue,
    quickMonthlyRevenue,
    quickTotalApplied,
    grossMonthly,
    lines,
    usedDefaults: defaultedKeys([
      ["highest_nightly_rate", highestNightlyRate],
      ["lowest_nightly_rate", lowestNightlyRate],
      ["guest_cleaning_fee", guestCleaningFeePerStay],
      ["extra_guest_fee", extraGuestFeeMonthly],
    ]),
  };
}

export function readRiskInput(values: CalculatorValues, defaults: ResolvedDefaults): RiskInput {
  const contentsValue = resolveNumber(values, "contents_value", defaults.contentsValue);
  const documentsBeforeCheckin = resolveYesNo(values, "uses_pre_stay_docs", "no");
  const storage = resolveEnum(values, "pre_stay_record_storage", "chat_or_gallery", PRE_STAY_STORAGE);

  return {
    areaSqm: readNumber(values, "area_sqm") ?? 0,
    turnovers: computeTurnovers(values).value,
    buildingAgeYears: readNumber(values, "building_age_years") ?? 0,
    yearsSinceRenovation: readNumber(values, "years_since_renovation") ?? 0,
    contentsValue: contentsValue.value,
    damageFrequency: resolveEnum(values, "had_damage_last_12m", "none", DAMAGE_FREQUENCIES),
    // prep §3: "denied_or_unclaimed if skipped" — the visitor who saw damage but skipped the
    // question is scored as having recovered nothing, which is the conservative reading.
    claimOutcome: resolveEnum(
      values,
      "damage_claim_outcome",
      "denied_or_unclaimed",
      CLAIM_OUTCOMES,
    ),
    unitInsured: resolveEnum(values, "unit_insured", "no", YES_NO),
    contentsInsured: resolveEnum(values, "contents_insured", "no", YES_NO),
    // A skipped answer scores as "no deposit": assuming protection nobody claimed is the
    // expensive direction to be wrong in.
    depositCollected: resolveYesNo(values, "deposit_collected", "no"),
    petsAndEvents: resolveYesNo(values, "pets_and_events", "no"),
    smokingAllowed: resolveYesNo(values, "smoking_allowed", "no"),
    // Same direction as the deposit: a skipped answer scores as "no extinguisher", because
    // assuming protection nobody claimed is the direction that hides a hazard.
    fireExtinguisher: resolveYesNo(values, "fire_extinguisher", "no"),
    hostCancellations: resolveEnum(values, "host_cancellations_12m", "none", CANCELLATION_COUNTS),
    checkinMode: resolveEnum(values, "checkin_mode", "mixed", CHECKIN_MODES),
    documentsBeforeCheckin,
    preStayStorage: documentsBeforeCheckin ? storage : null,
    usedDefaults: defaultedKeys([["contents_value", contentsValue]]),
  };
}
