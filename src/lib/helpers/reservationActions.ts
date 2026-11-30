import { getProofWindowState } from "@/lib/helpers/proofWindow";
import type { ProofWindowSubject } from "@/lib/helpers/proofWindow";

/**
 * D10: the ONE rule table for the three reservation actions, shared by the page's
 * `ReservationActionsBar` and the table's `ReservationActionsMenu`. Before this the two
 * surfaces each spelled the rules out inline, which is how the table's menu ended up
 * hiding rows the bar disabled, and how the create-inspection button ended up offering
 * an action the backend refuses.
 *
 * The tooltips are i18n KEYS, resolved by the caller's `t()` — the same convention
 * `reservationDates.ts` uses.
 *
 * Every key is returned even when the action is enabled: the tooltip is also the
 * explanation of what the button does. Only `delete` has none (prep §2: deleting is
 * self-explanatory, and a tooltip that only ever says "delete" is noise).
 */
export interface ActionAvailability {
  enabled: boolean;
  /** One of the `reservationPage.actions.tooltip.*` keys. Absent for `delete`. */
  tooltipKey?: string;
}

export interface ReservationActionAvailability {
  copyMessage: ActionAvailability;
  delete: ActionAvailability;
}

export interface ReservationActionParams {
  reservation: ProofWindowSubject;
  /** Captured once by the caller at render (invariant 10). */
  now: number;
}

const TOOLTIP = {
  copyGuestMessage: "reservationPage.actions.tooltip.copyGuestMessage",
  copyNotCovered: "reservationPage.actions.tooltip.copyNotCovered",
  past: "reservationPage.actions.tooltip.actionPast",
} as const;

export function getReservationActionAvailability({
  reservation,
  now,
}: ReservationActionParams): ReservationActionAvailability {
  const window = getProofWindowState(reservation, now);

  const isCovered = reservation.status === "COVERED";

  // D8 / prep §7: every action dies at the EFFECTIVE check-in. `getProofWindowState` has
  // already resolved the alternative-over-plain precedence, so this is not a second
  // derivation and cannot disagree with the proof window's own answer.
  const isPast = window.checkInTime === null || window.checkInTime <= now;

  // D12: the window rules only. The no-link reason is gone with `inspectionId` — whether a usable
  // grant exists is the POPOVER's answer, because it is the only surface that reads the list (and
  // gating a table row on it would mean one request per row).
  const canCopyMessage = !isPast && isCovered;

  // Unchanged rule: deleting is allowed strictly before the effective check-in.
  const canDelete = !isPast;

  return {
    copyMessage: {
      enabled: canCopyMessage,
      tooltipKey: isPast
        ? TOOLTIP.past
        : !isCovered
          ? TOOLTIP.copyNotCovered
          : TOOLTIP.copyGuestMessage,
    },
    // No `tooltipKey` — prep §2.
    delete: { enabled: canDelete },
  };
}
