/**
 * D3/D5 (pre-launch prep): the check-in and check-out times live on the APARTMENT, so a
 * reservation is two DATES plus two apartment times. This module is where the four become
 * the two instants the API stores.
 *
 * The API is unchanged (D2): `checkInDatetime` and `checkOutDatetime` are still full
 * timestamps. Nothing here talks to the network — it is pure, so the create form and the
 * reservation page's alternative editor share one definition of "15:00 on that date"
 * instead of each building a Date its own way.
 *
 * A `YYYY-MM-DD` plus `HH:MM` parsed WITHOUT a trailing `Z` is local time, which is the
 * intent: a check-in time is a house rule in the apartment's own wall clock, not an
 * instant in UTC.
 */
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

export const TIME_OF_DAY_PATTERN = TIME_PATTERN;

/** `YYYY-MM-DD` + `HH:MM` → the ISO instant, or `null` when either part is unusable. */
export function composeDateTime(
  localDate: string,
  timeOfDay: string,
): string | null {
  if (!DATE_PATTERN.test(localDate) || !TIME_PATTERN.test(timeOfDay)) return null;

  const parsed = new Date(`${localDate}T${timeOfDay}:00`);
  if (!Number.isFinite(parsed.getTime())) return null;

  return parsed.toISOString();
}

export interface StayDates {
  checkInDate: string;
  checkInTime: string;
  checkOutDate: string;
  checkOutTime: string;
}

/**
 * D5: the booked pair, with the same-day rollover.
 *
 * A host picking 30 Nov → 30 Nov with a 15:00 check-in and an 11:00 check-out has
 * described a stay that ends four hours before it begins. The API answers that with
 * `RESERVATION_INVALID_RANGE`, which the host cannot act on — so the check-out date is
 * advanced one day instead. A check-out time earlier than the check-in time is the
 * normal case for a same-day-return rental, not a mistake.
 *
 * Returns `null` only when a part is unusable, which the form surfaces as a field error.
 */
export function composeStayRange(
  stay: StayDates,
): { checkInDatetime: string; checkOutDatetime: string } | null {
  const checkInDatetime = composeDateTime(stay.checkInDate, stay.checkInTime);
  let checkOutDatetime = composeDateTime(stay.checkOutDate, stay.checkOutTime);

  if (!checkInDatetime || !checkOutDatetime) return null;

  if (new Date(checkOutDatetime) <= new Date(checkInDatetime)) {
    const rolled = new Date(stay.checkOutDate);
    rolled.setDate(rolled.getDate() + 1);
    const nextDate = new Date(
      rolled.getTime() - rolled.getTimezoneOffset() * 60_000,
    )
      .toISOString()
      .slice(0, 10);

    checkOutDatetime = composeDateTime(nextDate, stay.checkOutTime);
    if (!checkOutDatetime) return null;
  }

  return { checkInDatetime, checkOutDatetime };
}

/** The inverse for a `type="time"` input: the `HH:MM` of an ISO instant, in local time. */
export function timeOfDayFrom(iso: string | null | undefined): string {
  if (!iso) return "";

  const date = new Date(iso);
  if (!Number.isFinite(date.getTime())) return "";

  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");

  return `${hours}:${minutes}`;
}

/** The `YYYY-MM-DD` of an ISO instant, in local time, for a `type="date"` input. */
export function localDateFrom(iso: string | null | undefined): string {
  if (!iso) return "";

  const date = new Date(iso);
  if (!Number.isFinite(date.getTime())) return "";

  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 10);
}
