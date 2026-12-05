/**
 * D12: the rules for the two alternative date fields, extracted from
 * `CreateReservationForm`'s schema so the reservation page's editor and the
 * create form cannot disagree. The strings are i18n KEYS, resolved by the
 * caller's `t()` — the same convention `CreateReservationForm` already uses (its
 * messages are `"createReservationForm.validation.*"` literals).
 *
 * Keys live under `reservationPage.validation.*` because the reservation page is
 * the surface that renders them.
 *
 * D1 (pre-homepage-prep): the bounds ARE the rule, and there are exactly three — the
 * check-in sits between the booked check-in and the END OF THAT LOCAL DAY, the check-out ends
 * no more than two hours after the booked check-out, and a complete pair must be ordered. The
 * "both alternatives must be in the future" rule this module used to carry is GONE: it made
 * the case the feature exists for unrepresentable, because the host who needs to record a
 * late arrival is by definition past the booked check-in. The eight-hour arrival ceiling went
 * the same way, one step later: a guest who walks in at 23:30 on a 15:00 booking is a real
 * arrival, and a bound that refused it was refusing the thing the editor is for. What keeps
 * the value meaningful is the floor and the ceilings; what keeps the editor timely is
 * `canEdit` in the page.
 */
export const ALTERNATIVE_DATE_MESSAGE_KEYS = {
  altCheckInInvalid: "reservationPage.validation.altCheckInInvalid",
  altCheckOutInvalid: "reservationPage.validation.altCheckOutInvalid",
  altCheckInTooEarly: "reservationPage.validation.altCheckInTooEarly",
  altCheckInTooLate: "reservationPage.validation.altCheckInTooLate",
  altCheckOutTooLate: "reservationPage.validation.altCheckOutTooLate",
  altCheckOutAfterAltCheckIn:
    "reservationPage.validation.altCheckOutAfterAltCheckIn",
} as const;

/** D2: how far past the booked check-out an alternative check-out may move the departure. */
export const ALTERNATIVE_MAX_OVERRUN_HOURS = 2;

const HOUR_MS = 60 * 60 * 1000;

export function isAfterDatetime(later: string, earlier: string): boolean {
  const laterMs = new Date(later).getTime();
  const earlierMs = new Date(earlier).getTime();

  if (!Number.isFinite(laterMs) || !Number.isFinite(earlierMs)) return false;

  return laterMs > earlierMs;
}

/**
 * The ceiling as "booked + N hours", as an epoch-ms instant. Returns `null` when the booked
 * value is missing or unparseable — an unknown baseline cannot produce a bound, and inventing
 * one would either block every alternative or permit every one.
 *
 * `maxHours` is required, not defaulted: the arrival no longer has an hours-based ceiling at
 * all (it ends with its day — see `endOfLocalDay`), so the only caller is the departure's.
 */
export function latestAlternativeTime(
  bookedDatetime: string | null | undefined,
  maxHours: number,
): number | null {
  if (!bookedDatetime) return null;

  const booked = new Date(bookedDatetime).getTime();
  if (!Number.isFinite(booked)) return null;

  return booked + maxHours * HOUR_MS;
}

/**
 * The same bound as a `datetime-local` value for the input's `max` attribute (prep §8:
 * "the values in the date input should also permit this as well"). `null` when there is no
 * baseline, which the caller renders as "no `max`".
 */
export function latestAlternativeLocalValue(
  bookedDatetime: string | null | undefined,
  maxHours: number,
): string | null {
  const latest = latestAlternativeTime(bookedDatetime, maxHours);
  if (latest === null) return null;

  return toDatetimeLocalValue(new Date(latest).toISOString());
}

/** `HH:MM` of the latest permitted instant, for the input's `max` attribute. */
export function latestAlternativeTimeOfDay(
  bookedDatetime: string | null | undefined,
  maxHours: number,
): string | null {
  const local = latestAlternativeLocalValue(bookedDatetime, maxHours);
  return local ? local.slice(11, 16) : null;
}

/**
 * The last millisecond of the LOCAL calendar day `value` falls on, or `null` when it is
 * missing or unparseable. Built from local date parts, so it is the day the host's own clock
 * shows — which is the day the alternative check-in is composed against — and it lands on
 * 23:59:59.999 even across a DST change.
 */
export function endOfLocalDay(
  value: string | null | undefined,
): number | null {
  if (!value) return null;

  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return null;

  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
    23,
    59,
    59,
    999,
  ).getTime();
}

/**
 * `HH:MM` of the end of the booked check-in's day, for the check-in input's `max`
 * attribute. The rule is "the arrival happens on the arrival day", so the bound is the
 * day's last minute and not a number of hours — a 15:00 booking admits up to 23:59.
 */
export function latestAlternativeCheckInTimeOfDay(
  bookedDatetime: string | null | undefined,
): string | null {
  const end = endOfLocalDay(bookedDatetime);
  if (end === null) return null;

  const local = toDatetimeLocalValue(new Date(end).toISOString());
  return local ? local.slice(11, 16) : null;
}

/** `HH:MM` of the booked instant, for the input's `min` attribute (D11). */
export function earliestAlternativeTimeOfDay(
  bookedDatetime: string | null | undefined,
): string | null {
  const local = toDatetimeLocalValue(bookedDatetime);
  return local ? local.slice(11, 16) : null;
}

/**
 * D4 (pre-launch prep): the alternative check-in and check-out are entered as TIMES.
 *
 * The stored value is unchanged — a full `timestamptz` (D2) — so this schema takes the
 * two times plus the reservation's two BOOKED instants, and the caller composes the
 * instants with `composeDateTime`. Validation therefore has to happen here rather than in
 * a `refine` over a form value, because the values the rules are about do not exist until
 * the composition runs.
 *
 * The two ceilings are different in KIND, which is why they are two helpers rather than one
 * parameterised one: the arrival is bounded by the end of its own local day
 * (`endOfLocalDay`), the departure by `ALTERNATIVE_MAX_OVERRUN_HOURS` past the booked
 * check-out. Both are measured from the BOOKED instants, never from the alternative being
 * entered — an alternative cannot bound itself.
 *
 * A `null` return means the composition failed — an unusable date or time — which is the
 * caller's field error, not a validation message.
 */
export interface AlternativeTimeValues {
  alternativeCheckInTime: string;
  alternativeCheckOutTime: string;
}

export interface AlternativeTimeContext {
  checkInDatetime: string | null | undefined;
  checkOutDatetime: string | null | undefined;
}

export type AlternativeValidationFailure =
  | "altCheckInInvalid"
  | "altCheckOutInvalid"
  | "altCheckInTooEarly"
  | "altCheckInTooLate"
  | "altCheckOutTooLate"
  | "altCheckOutAfterAltCheckIn";

/**
 * D5: which input a failure belongs to. It lives here rather than as a ternary in the
 * component because it is part of the rule — the check-in's failures are reported on the
 * check-in field, and the pair rule is reported on the check-out, the field the host can act
 * on once the arrival is fixed.
 */
export const ALTERNATIVE_FAILURE_FIELD: Record<
  AlternativeValidationFailure,
  "alternativeCheckInTime" | "alternativeCheckOutTime"
> = {
  altCheckInInvalid: "alternativeCheckInTime",
  altCheckInTooEarly: "alternativeCheckInTime",
  altCheckInTooLate: "alternativeCheckInTime",
  altCheckOutInvalid: "alternativeCheckOutTime",
  altCheckOutTooLate: "alternativeCheckOutTime",
  altCheckOutAfterAltCheckIn: "alternativeCheckOutTime",
};

/**
 * Pure: no zod, because the rules cross-reference the booked instants and a zod schema
 * built per-render re-runs the whole form on every keystroke (the reason the previous
 * version memoised its resolver). Returns the FIRST failure, or `null` when valid.
 *
 * Only a COMPLETE pair can be ordered. One field alone is legal — a host may record a new
 * check-in now and the check-out later — which is the behaviour the previous version had.
 *
 * D4: there is no `now` parameter. The clock is not part of any rule here any more; the
 * caller decides when the editor is available at all (`canEdit`).
 */
export function validateAlternativeTimes(
  values: AlternativeTimeValues,
  composed: {
    alternativeCheckInDatetime: string | null;
    alternativeCheckOutDatetime: string | null;
  },
  context: AlternativeTimeContext,
): AlternativeValidationFailure | null {
  const { alternativeCheckInDatetime, alternativeCheckOutDatetime } = composed;

  if (values.alternativeCheckInTime) {
    if (alternativeCheckInDatetime === null) return "altCheckInInvalid";

    const booked = epochOrNull(context.checkInDatetime);
    // An unparseable BOOKED instant cannot produce a bound, and a composed instant with no
    // bound to check is not evidence of anything — report it rather than pass it.
    if (booked === null) return "altCheckInInvalid";

    const composedMs = new Date(alternativeCheckInDatetime).getTime();

    if (composedMs < booked) return "altCheckInTooEarly";

    // The arrival may move within its own day and no further. `booked` is finite here, so
    // the ceiling cannot be null; the guard reports rather than passing an unbounded value.
    const ceiling = endOfLocalDay(context.checkInDatetime);
    if (ceiling === null) return "altCheckInInvalid";
    if (composedMs > ceiling) return "altCheckInTooLate";
  }

  if (values.alternativeCheckOutTime) {
    if (alternativeCheckOutDatetime === null) return "altCheckOutInvalid";

    const booked = epochOrNull(context.checkOutDatetime);
    if (booked === null) return "altCheckOutInvalid";

    const composedMs = new Date(alternativeCheckOutDatetime).getTime();

    if (composedMs > booked + ALTERNATIVE_MAX_OVERRUN_HOURS * HOUR_MS) {
      return "altCheckOutTooLate";
    }
  }

  if (alternativeCheckInDatetime && alternativeCheckOutDatetime) {
    if (
      !isAfterDatetime(alternativeCheckOutDatetime, alternativeCheckInDatetime)
    ) {
      return "altCheckOutAfterAltCheckIn";
    }
  }

  return null;
}

/** The epoch ms of a possibly-missing, possibly-corrupt instant; `null` when unusable. */
function epochOrNull(value: string | null | undefined): number | null {
  if (!value) return null;

  const parsed = new Date(value).getTime();

  return Number.isFinite(parsed) ? parsed : null;
}

/** `datetime-local` needs `YYYY-MM-DDTHH:mm` in LOCAL time, not an ISO instant. */
export function toDatetimeLocalValue(iso: string | null | undefined): string {
  if (!iso) return "";

  const date = new Date(iso);
  if (!Number.isFinite(date.getTime())) return "";

  const offsetMs = date.getTimezoneOffset() * 60 * 1000;
  return new Date(date.getTime() - offsetMs).toISOString().slice(0, 16);
}

/** The inverse: a local `datetime-local` value back to the ISO instant the API takes. */
export function fromDatetimeLocalValue(value: string | undefined): string | null {
  if (!value) return null;

  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return null;

  return date.toISOString();
}
