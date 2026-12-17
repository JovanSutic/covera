import type {
  InspectionFlag,
  ShotWithAssets,
} from "@/api/generated/requests/types.gen";

export type FlagReason = InspectionFlag["reason"];

/**
 * A report the guest has filled in and NOT yet accepted.
 *
 * It exists only in the page's own state: the API is called on Accept, never on submit (D1), so
 * nothing here has a server counterpart to keep in step with.
 */
export interface PendingFlag {
  shotId: string;
  reason: FlagReason;
  details: string;
  assetIds: string[];
}

/**
 * What a shot's flag area shows. `none` is the only state that offers the flag button.
 *
 * `saved` outranks `pending`: a saved flag can only exist once its own pending report has been
 * cleared, so the two are never both present for one shot — the precedence is stated here so that a
 * stale pending (an accept that failed and was not cleared) cannot hide the saved flag.
 */
export type FlagCardState = "none" | "pending" | "saved";

/**
 * The saved flag for a shot, or null.
 *
 * A flag whose `shotId` is null matches NO shot. The API accepts a null shot and keys it as `""` in
 * its own uniqueness check, so at most one such flag per inspection can exist; it belongs to the
 * host's list, not under any photo (D22).
 */
export function flagForShot(
  flags: readonly InspectionFlag[] | undefined,
  shotId: string,
): InspectionFlag | null {
  return flags?.find((flag) => flag.shotId === shotId) ?? null;
}

/** The unconfirmed report for a shot, or null. */
export function pendingFlagForShot(
  pending: readonly PendingFlag[] | undefined,
  shotId: string,
): PendingFlag | null {
  return pending?.find((report) => report.shotId === shotId) ?? null;
}

/** The state of one shot's flag area. Takes the resolved pair, not the lists: the caller has
 * already asked `flagForShot` / `pendingFlagForShot` for this shot. */
export function flagCardState(
  flag: InspectionFlag | null | undefined,
  pending: PendingFlag | null | undefined,
): FlagCardState {
  if (flag) return "saved";
  if (pending) return "pending";
  return "none";
}

/** The shot a flag points at, or null for a flag that names no shot. */
export function shotForFlag(
  shots: readonly ShotWithAssets[] | undefined,
  flag: InspectionFlag,
): ShotWithAssets | null {
  if (!flag.shotId) return null;

  return shots?.find((shot) => shot.id === flag.shotId) ?? null;
}
