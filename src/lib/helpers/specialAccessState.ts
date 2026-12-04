import type { SpecialAccess } from "@/api/generated/requests/types.gen";

/**
 * D6: what a listed grant's state is, and the i18n key that says it. One function, so the
 * list and any future surface cannot disagree — the same reason `claimStatus.ts` exists.
 *
 * The order of the checks IS the behaviour: a revoked link that has also expired is
 * "revoked" — that is the fact the host acted on, and the one they can act on again.
 */
export type GrantState = "active" | "used" | "revoked" | "expired";

const LABEL_KEYS: Record<GrantState, string> = {
  active: "reservationPage.links.state.active",
  used: "reservationPage.links.state.used",
  revoked: "reservationPage.links.state.revoked",
  expired: "reservationPage.links.state.expired",
};

export function grantState(grant: SpecialAccess, now: number): GrantState {
  if (grant.revokedAt !== null) return "revoked";
  if (grant.usedAt !== null) return "used";

  const expires = new Date(grant.expiresAt).getTime();

  // An unparseable expiry reads as expired, not as "valid forever" — the safe direction for a
  // credential. This is the one place in the feature where a corrupt date fails CLOSED.
  if (!Number.isFinite(expires) || expires <= now) return "expired";

  return "active";
}

export function grantStateLabelKey(state: GrantState): string {
  return LABEL_KEYS[state];
}

/** D6: only an active grant is worth revoking — the rest are already dead. */
export function isRevocable(state: GrantState): boolean {
  return state === "active";
}

/**
 * D14 (this plan): the most recently created grant, or `undefined` for none.
 *
 * The API's list arrives ordered `createdAt DESC` (`specialAccessService.listByReservation`),
 * but the order is the SERVICE's detail and the card's correctness must not hang
 * on it: one comparison is cheaper than a silent behaviour change the day the
 * ordering moves.
 *
 * An unparseable `createdAt` never wins — it compares as oldest rather than as
 * `NaN`, which would make every comparison false and the answer depend on the
 * array's order. Same direction as `grantState`'s expiry check: a corrupt
 * timestamp must not be able to promote a link.
 *
 * A TIE keeps the earlier array element, which for the API's own ordering is the
 * newer row.
 */
export function latestGrant(
  grants: readonly SpecialAccess[],
): SpecialAccess | undefined {
  return grants.reduce<SpecialAccess | undefined>((latest, grant) => {
    if (!latest) return grant;

    return createdAtMs(grant) > createdAtMs(latest) ? grant : latest;
  }, undefined);
}

function createdAtMs(grant: SpecialAccess): number {
  const parsed = Date.parse(grant.createdAt);

  return Number.isFinite(parsed) ? parsed : Number.NEGATIVE_INFINITY;
}
