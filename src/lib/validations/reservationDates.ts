/**
 * D12: the rules for the two alternative date fields, extracted from
 * `CreateReservationForm`'s schema so the reservation page's inline editor and the
 * create form cannot disagree. The strings are i18n KEYS, resolved by the caller's
 * `t()` — the same convention `CreateReservationForm` already uses (its messages
 * are `"createReservationForm.validation.*"` literals).
 *
 * Keys live under `reservationPage.validation.*` because the reservation page is
 * the surface that renders them.
 */
export const ALTERNATIVE_DATE_MESSAGE_KEYS = {
  altCheckInFuture: "reservationPage.validation.altCheckInFuture",
  altCheckOutFuture: "reservationPage.validation.altCheckOutFuture",
  altCheckOutAfterAltCheckIn:
    "reservationPage.validation.altCheckOutAfterAltCheckIn",
  checkInFuture: "reservationPage.validation.checkInFuture",
  altCheckInTooLate: "reservationPage.validation.altCheckInTooLate",
  altCheckOutTooLate: "reservationPage.validation.altCheckOutTooLate",
} as const;

export function isFutureDatetime(value: string, now = Date.now()): boolean {
  const parsed = new Date(value).getTime();
  // An unparseable date is NOT "future": it must fail, not pass silently.
  return Number.isFinite(parsed) && parsed > now;
}

export function isAfterDatetime(later: string, earlier: string): boolean {
  const laterMs = new Date(later).getTime();
  const earlierMs = new Date(earlier).getTime();

  if (!Number.isFinite(laterMs) || !Number.isFinite(earlierMs)) return false;

  return laterMs > earlierMs;
}

/** D14: how far past the booked time an alternative may move a stay. */
export const ALTERNATIVE_MAX_LATENESS_HOURS = 8;

/**
 * D14: the cap, as an epoch-ms instant. Returns `null` when the booked value is missing or
 * unparseable — an unknown baseline cannot produce a bound, and inventing one would either
 * block every alternative or permit every one.
 */
export function latestAlternativeTime(
  bookedDatetime: string | null | undefined,
): number | null {
  if (!bookedDatetime) return null;

  const booked = new Date(bookedDatetime).getTime();
  if (!Number.isFinite(booked)) return null;

  return booked + ALTERNATIVE_MAX_LATENESS_HOURS * 60 * 60 * 1000;
}

/**
 * The same bound as a `datetime-local` value for the input's `max` attribute (prep §8:
 * "the values in the date input should also permit this as well"). `null` when there is no
 * baseline, which the caller renders as "no `max`".
 */
export function latestAlternativeLocalValue(
  bookedDatetime: string | null | undefined,
): string | null {
  const latest = latestAlternativeTime(bookedDatetime);
  if (latest === null) return null;

  return toDatetimeLocalValue(new Date(latest).toISOString());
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
 * D6: the 8-hour cap keeps its meaning and is still measured from the BOOKED instant,
 * because `latestAlternativeTime` bounds the composed instant exactly as it bounded the
 * `datetime-local` value before. The `max` attribute the input renders still comes from
 * `latestAlternativeLocalValue` — now reduced to its `HH:MM` part by the caller, which is
 * why `latestAlternativeTime` is exported rather than only its local-value wrapper.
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
  | "altCheckInFuture"
  | "altCheckOutFuture"
  | "altCheckInTooLate"
  | "altCheckOutTooLate"
  | "altCheckOutAfterAltCheckIn";

/**
 * Pure: no zod, because the rules cross-reference the booked instants and a zod schema
 * built per-render re-runs the whole form on every keystroke (the reason the previous
 * version memoised its resolver). Returns the FIRST failure, or `null` when valid.
 *
 * Only a COMPLETE pair can be ordered. One field alone is legal — a host may record a new
 * check-in now and the check-out later — which is the behaviour the previous schema had.
 */
export function validateAlternativeTimes(
  values: AlternativeTimeValues,
  composed: {
    alternativeCheckInDatetime: string | null;
    alternativeCheckOutDatetime: string | null;
  },
  context: AlternativeTimeContext,
  now = Date.now(),
): AlternativeValidationFailure | null {
  const { alternativeCheckInDatetime, alternativeCheckOutDatetime } = composed;

  if (values.alternativeCheckInTime) {
    if (alternativeCheckInDatetime === null) return "altCheckInFuture";
    if (!isFutureDatetime(alternativeCheckInDatetime, now)) return "altCheckInFuture";

    const cap = latestAlternativeTime(context.checkInDatetime);
    if (cap !== null && new Date(alternativeCheckInDatetime).getTime() > cap) {
      return "altCheckInTooLate";
    }
  }

  if (values.alternativeCheckOutTime) {
    if (alternativeCheckOutDatetime === null) return "altCheckOutFuture";
    if (!isFutureDatetime(alternativeCheckOutDatetime, now)) return "altCheckOutFuture";

    const cap = latestAlternativeTime(context.checkOutDatetime);
    if (cap !== null && new Date(alternativeCheckOutDatetime).getTime() > cap) {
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

/** `HH:MM` of the latest permitted instant, for the input's `max` attribute. */
export function latestAlternativeTimeOfDay(
  bookedDatetime: string | null | undefined,
): string | null {
  const local = latestAlternativeLocalValue(bookedDatetime);
  return local ? local.slice(11, 16) : null;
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
