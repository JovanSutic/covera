import type { RiskInput } from "./engine";
import type { Profile } from "./profile";
import type { CheckinMode } from "./types";

/**
 * Every constant the hidden-time model uses, named so the tests assert against these rather than
 * against literals inside the function.
 */
export const HIDDEN_MODEL = {
  /**
   * Hours of the owner's own time per guest changeover, by how guests get in. This is the one
   * place the check-in method costs money rather than risk: a lockbox is minutes, a greeting is
   * an appointment.
   */
  checkinHoursPerTurnover: { self_checkin: 0.25, mixed: 0.6, in_person: 1.2 },
  /** Answering enquiries, pricing, bookkeeping, the platform inbox — every month, whatever else. */
  adminHoursMonthly: 3,
  /** Inspecting and arranging repairs, on top of the repair bill itself. */
  repairsHoursMonthly: 2,
  /** What an hour of the owner's time is taken to be worth. */
  hourlyValue: 15,
} as const;

export interface HiddenCosts {
  /** False for an operator: their time is what the management fee pays for, so it is not hidden. */
  readonly applies: boolean;
  readonly turnoverHours: number;
  readonly adminHours: number;
  readonly repairsHours: number;
  readonly hoursMonthly: number;
  readonly hourlyValue: number;
  readonly valueMonthly: number;
  readonly valueAnnual: number;
}

const NONE: HiddenCosts = {
  applies: false,
  turnoverHours: 0,
  adminHours: 0,
  repairsHours: 0,
  hoursMonthly: 0,
  hourlyValue: HIDDEN_MODEL.hourlyValue,
  valueMonthly: 0,
  valueAnnual: 0,
};

/**
 * The work nobody invoices the owner for.
 *
 * It applies to a HOST only, and that is the point rather than an omission. An operator's hours
 * are the business they are paid a fee to run — they are already inside the management fee, and
 * counting them again would double-charge. For a host the same hours are unpaid, which is why
 * the same apartment can look profitable on paper and feel like a second job.
 *
 * Every input is one the form already collects: the check-in method, the turnover count, and
 * whether repairs are the owner's problem. Nothing here asks the visitor to estimate their own
 * hours, which is the figure people are worst at.
 */
export function computeHiddenCosts(
  profile: Profile,
  riskInput: RiskInput,
  turnovers: number,
): HiddenCosts {
  if (profile.role !== "owner") return NONE;

  const mode: CheckinMode = riskInput.checkinMode;
  const turnoverHours = HIDDEN_MODEL.checkinHoursPerTurnover[mode] * turnovers;
  const repairsHours =
    profile.responsibilities.repairs === "owner" ? HIDDEN_MODEL.repairsHoursMonthly : 0;
  const adminHours = HIDDEN_MODEL.adminHoursMonthly;
  const hoursMonthly = turnoverHours + adminHours + repairsHours;
  const valueMonthly = hoursMonthly * HIDDEN_MODEL.hourlyValue;

  return {
    applies: true,
    turnoverHours,
    adminHours,
    repairsHours,
    hoursMonthly,
    hourlyValue: HIDDEN_MODEL.hourlyValue,
    valueMonthly,
    valueAnnual: valueMonthly * 12,
  };
}
