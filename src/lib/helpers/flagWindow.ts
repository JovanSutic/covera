/**
 * The flag window: how long after the stay's effective check-in a guest may still report a shot.
 *
 * The API owns this rule. `assertCanCreateFlag` in `covera-hono`
 * (`src/core/utils/db-validator.ts`) is called with `maxHoursWindow: 6` from
 * `src/modules/inspections/inspections.route.ts`, and refuses with
 * `400 FLAG_WINDOW_EXPIRED` past `effectiveCheckIn + 6h`. This module mirrors that so the guest is
 * not offered a form whose submit cannot succeed; the API stays the judge, and its `400` is the
 * backstop when the two disagree.
 *
 * It is deliberately NOT a member of `actionWindows.ts`. That module's four windows are the HOST's
 * and are bounded by neighbouring stays, and importing it would drag `claimDeadline` and
 * `proofWindow` into the public guest page's chunk for one comparison (R4).
 */
export const FLAG_WINDOW_HOURS = 6;

export const FLAG_WINDOW_MS = FLAG_WINDOW_HOURS * 60 * 60 * 1000;

/** The two dates the API reads to decide when the guest's stay began. */
export interface FlagWindowSubject {
  checkInDatetime: string | null;
  alternativeCheckInDatetime: string | null;
}

/**
 * The instant the window closes, or null when neither date can be read.
 *
 * The alternative check-in wins when it is usable — the API's own precedence
 * (`assertCanCreateFlag`), so the two cannot disagree about when the stay began.
 */
export function flagWindowDeadline(
  subject: FlagWindowSubject,
): number | null {
  const checkIn =
    toEpoch(subject.alternativeCheckInDatetime) ??
    toEpoch(subject.checkInDatetime);

  return checkIn === null ? null : checkIn + FLAG_WINDOW_MS;
}

/**
 * Closed when the deadline is unknown, which is also what the API does with a date it cannot read:
 * the window is treated as past rather than open-ended (D17). The frontend always requests
 * `detailed: true`, so this is a guard rather than a state a guest reaches.
 */
export function isFlagWindowOpen(
  subject: FlagWindowSubject | null | undefined,
  now: number,
): boolean {
  if (!subject) return false;

  const deadline = flagWindowDeadline(subject);

  return deadline !== null && now <= deadline;
}

function toEpoch(value: string | null | undefined): number | null {
  if (!value) return null;

  const parsed = new Date(value).getTime();

  return Number.isFinite(parsed) ? parsed : null;
}
