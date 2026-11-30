import { absoluteUrl } from "./absoluteUrl";
import { appPaths, buildPath } from "@/lib/router";

/**
 * D8: the ONE builder for the guest's inspection link.
 *
 * Three surfaces render this URL — the Access links list, the reservation page's guest message,
 * and the reservations table's kebab popover — and before this they disagreed. Two built
 * `appPaths.inspection` (`/inspection/:id`, the older read-only walkthrough, no `accessId`), which
 * is a page the guest cannot submit from and, being `canOpenHost`, one the router refuses outright
 * for a reader with no session. The third built the guide path with the token. Only the third was
 * usable, so this is that one, made the only one.
 *
 * The shape is feature/54's D16: `accessId` travels as a QUERY PARAMETER, on the guide route, whose
 * `accessParam: "accessId"` admits a visitor who holds it (feature/54's D1).
 *
 * `origin` is a parameter rather than a `window.location.origin` read, matching `absoluteUrl`: the
 * value is PASTED into a chat or an email, so it must be absolute, and keeping the read at the call
 * site keeps this function pure and testable.
 *
 * D9: no `?lang=`. The recipient is an external guest; `i18next-browser-languagedetector` picks
 * their language on load, and `withLang` exists for in-app `<Link>`s, not for a copied message.
 */
export interface GuestInspectionUrlInput {
  apartmentId: string;
  reservationId: string;
  /** The minted grant's id. The link is useless without it. */
  accessId: string;
  /** `window.location.origin`, read once by the caller. */
  origin: string;
}

export function guestInspectionLinkUrl({
  apartmentId,
  reservationId,
  accessId,
  origin,
}: GuestInspectionUrlInput): string {
  const path = buildPath(appPaths.inspectionGuide, { apartmentId, reservationId });

  return `${absoluteUrl(path, origin)}?accessId=${accessId}`;
}
