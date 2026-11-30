import { absoluteUrl } from "./absoluteUrl";
import { appPaths, buildPath } from "@/lib/router";

/**
 * D5: the ONE builder for a special-access grant's link — the link a CLEANER or a photographer
 * opens, not the guest's.
 *
 * Every caller is a grant surface: the Access links list, its copy control, and the "Grant special
 * photo access" button's section. The guest's own link is a different thing with a different
 * builder (`inspectionGuestUrl`), because the two have different recipients and different pages.
 *
 * The shape is feature/54's D16: the `accessId` travels as a QUERY PARAMETER on the guide route,
 * whose `accessParam` admits a visitor who holds it. The guide is where a grant holder photographs
 * the apartment's state; it is NOT the page the guest is sent to.
 *
 * This module was called `guestInspectionUrl.ts` until the guest's link moved to the inspection
 * record, and its docstring claimed `/inspection/:id` was `canOpenHost` — "a page the router refuses
 * outright for a reader with no session". That was false: the route is `public` and
 * `InspectionPage` reads anonymously, which is exactly why it is the right page for the guest. The
 * false premise is what had the guest message pointing at the guide.
 *
 * `origin` is a parameter rather than a `window.location.origin` read, matching `absoluteUrl`: the
 * value is PASTED into a chat or an email, so it must be absolute, and keeping the read at the call
 * site keeps this function pure and testable.
 *
 * D9: no `?lang=`. The recipient has no account; `i18next-browser-languagedetector` picks their
 * language on load, and `withLang` exists for in-app `<Link>`s, not for a copied message.
 */
export interface AccessLinkUrlInput {
  apartmentId: string;
  reservationId: string;
  /** The minted grant's id. The link is useless without it. */
  accessId: string;
  /** `window.location.origin`, read once by the caller. */
  origin: string;
}

export function accessLinkUrl({
  apartmentId,
  reservationId,
  accessId,
  origin,
}: AccessLinkUrlInput): string {
  const path = buildPath(appPaths.inspectionGuide, { apartmentId, reservationId });

  return `${absoluteUrl(path, origin)}?accessId=${accessId}`;
}
