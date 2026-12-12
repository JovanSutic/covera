/** D9: the window arithmetic, defined once. See `getProofWindowState` below. */
export const PROOF_WINDOW_FALLBACK_HOURS = 4;

export type ProofWindowStateName =
  | "NOT_STARTED"
  | "TOO_EARLY"
  | "OPEN"
  | "EXPIRED"
  | "APPROVED";

/**
 * Everything the three surfaces need in order to agree about "can this host take
 * shots": the answer, why not, and the numbers the copy needs.
 */
export interface ProofWindowState {
  state: ProofWindowStateName;
  /** `checkInDatetime`, or `alternativeCheckInDatetime` when one is set (D9). */
  effectiveCheckInDatetime: string | null;
  /** Epoch ms of the effective check-in, or `null` when there is no usable date. */
  checkInTime: number | null;
  /** The window's opening instant, in epoch ms, or `null` when there is no check-in. */
  windowStartTime: number | null;
  /**
   * The closing instant — the effective check-in itself (D29), or `null`.
   *
   * It used to be check-in plus one hour. Feature 58 removed the grace: photos are
   * taken and retaken only BEFORE the stay starts, and the host's own approval
   * deadline is the same instant (backend D14), so a grace here would let a retake
   * land after the collection could still be signed off.
   */
  windowEndTime: number | null;
  windowHours: number;
  /** Whole hours until the window opens; `0` unless the state is `TOO_EARLY`. */
  hoursUntilWindow: number;
  /**
   * Whether the host has approved the collection (D28). This is the lock, and it is
   * read from `photosApproved` ALONE — never from `status`, which has four other
   * values and is host-editable (invariant 12).
   */
  isApproved: boolean;
  /** True once the effective check-out — the alternative when one is set — has passed (D3). */
  isPast: boolean;
  /** True once the plain check-out has passed. The alternative, if any, is ignored (D3). */
  isPastEnd: boolean;
  /** True only for `OPEN`. The single answer to "may I take shots". */
  canTakeShots: boolean;
}

/**
 * A reservation as far as this helper is concerned. Structural, not nominal: the
 * page passes a `ReservationWithInspection`, the table passes a `ReservationRow`,
 * and both satisfy this — so neither has to be widened to call it.
 */
export interface ProofWindowSubject {
  checkInDatetime: string | null;
  alternativeCheckInDatetime?: string | null;
  proofWindowHours?: number | null;
  photosApproved?: boolean | null;
  status?: string | null;
  alternativeCheckOutDatetime?: string | null;
  /** The plain check-out. Optional so the type stays satisfiable without it (D2a). */
  checkOutDatetime?: string | null;
}

/**
 * D9: the ONLY computation of "can this host take shots". The table's menu, the
 * reservation page's proof section and the guide page's own precondition all call
 * this.
 *
 * `now` is a parameter, not `Date.now()`, so the caller owns the clock and the
 * behaviour is testable without faking timers. Callers render once with `Date.now()`
 * captured at render — the same thing the old inline version did.
 *
 * ORDER OF THE CHECKS IS THE BEHAVIOUR. `APPROVED` is tested before the window
 * bounds: a host who has approved the collection must see "approved" even if the
 * clock has since run past the close, because that is the truer statement about what
 * happened. This replaces the old `ALREADY_SUBMITTED` check, which had the same
 * precedence and asked about `hasPhotoProof` instead (D28).
 */
export function getProofWindowState(
  reservation: ProofWindowSubject,
  now: number,
): ProofWindowState {
  const effectiveCheckInDatetime =
    reservation.alternativeCheckInDatetime || reservation.checkInDatetime || null;

  const parsed = effectiveCheckInDatetime
    ? new Date(effectiveCheckInDatetime).getTime()
    : Number.NaN;

  // Number.isFinite, not a truthiness check: `new Date("garbage").getTime()` is
  // NaN, and an unparseable date must read as "no window", not as epoch 0 —
  // which would make every bound comparison silently false and report OPEN.
  const checkInTime = Number.isFinite(parsed) ? parsed : null;

  const windowHours = reservation.proofWindowHours ?? PROOF_WINDOW_FALLBACK_HOURS;

  const windowStartTime =
    checkInTime === null
      ? null
      : checkInTime - windowHours * 60 * 60 * 1000;

  // D29: the window CLOSES at check-in. No grace.
  const windowEndTime = checkInTime;

  const isApproved = Boolean(reservation.photosApproved);

  // D3: the same precedence the check-in already uses — the alternative wins when one is set.
  // A missing or unparseable value reads as "not past": a reservation with no usable check-out
  // cannot be a finished stay, and reporting it as one would disable every action on it.
  // `||` and not `??`: an empty-string alternative must fall through to the plain check-out,
  // exactly as `effectiveCheckInDatetime` does with the same operator.
  const effectiveCheckOutDatetime =
    reservation.alternativeCheckOutDatetime || reservation.checkOutDatetime || null;

  const isPast = isAfterNow(effectiveCheckOutDatetime, now);
  const isPastEnd = isAfterNow(reservation.checkOutDatetime, now);

  const state = resolveState({
    checkInTime,
    windowStartTime,
    windowEndTime,
    isApproved,
    now,
  });

  const isTooEarly = state === "TOO_EARLY";

  return {
    state,
    effectiveCheckInDatetime,
    checkInTime,
    windowStartTime,
    windowEndTime,
    windowHours,
    hoursUntilWindow:
      isTooEarly && windowStartTime !== null
        ? Math.ceil((windowStartTime - now) / (1000 * 60 * 60))
        : 0,
    isApproved,
    isPast,
    isPastEnd,
    canTakeShots: state === "OPEN",
  };
}

/**
 * D7/D20 (feature/59): the guide's INACTIVE predicate — the window can no longer take a
 * photo because the collection is locked, or because the stay has started.
 *
 * It is deliberately NOT `state !== "OPEN"`. `TOO_EARLY` and `NOT_STARTED` are the
 * window's "not yet", and the guide answers those with their own copy ("come back closer
 * to check-in"). Reporting them as "photos are no longer needed" would be a false
 * statement about a reservation that is simply early.
 *
 * It reads this module's own state name and re-derives no date, so invariant 10 still
 * holds: `getProofWindowState` remains the only computation of "may this reader take
 * shots". This function only classifies its answer.
 */
export function isProofWindowInactive(state: ProofWindowStateName): boolean {
  return state === "EXPIRED" || state === "APPROVED";
}

function resolveState({
  checkInTime,
  windowStartTime,
  windowEndTime,
  isApproved,
  now,
}: {
  checkInTime: number | null;
  windowStartTime: number | null;
  windowEndTime: number | null;
  isApproved: boolean;
  now: number;
}): ProofWindowStateName {
  if (isApproved) return "APPROVED";

  // No usable check-in: nothing to open a window around.
  if (
    checkInTime === null ||
    windowStartTime === null ||
    windowEndTime === null
  ) {
    return "NOT_STARTED";
  }

  if (now < windowStartTime) return "TOO_EARLY";

  // `>=`, not `>`: the window closes AT check-in (D29). The old bound was check-in
  // plus an hour and used `>`, so the exact instant was open; at the new bound the
  // exact instant is closed, and a test asserts it.
  if (now >= windowEndTime) return "EXPIRED";

  return "OPEN";
}

/**
 * D2/D3: "has this instant already passed", for a value that may be missing or corrupt.
 * `Number.isFinite` for the same reason `getProofWindowState` uses it on the check-in: an
 * unparseable date must read as "no such instant", which here means "not past" — never as
 * epoch 0, which would read as "past" and disable everything.
 */
function isAfterNow(value: string | null | undefined, now: number): boolean {
  if (!value) return false;

  const parsed = new Date(value).getTime();

  return Number.isFinite(parsed) && parsed < now;
}
