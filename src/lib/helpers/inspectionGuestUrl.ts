import { absoluteUrl } from "./absoluteUrl";
import { appPaths, buildPath } from "@/lib/router";

/**
 * D4: the ONE builder for the guest's inspection link.
 *
 * The guest's link IS the reservation's inspection: `/inspection/<inspectionId>` is the page where
 * the guest sees the photos and flags what is wrong. That route is `public` (`ACCESS_RULES.public`
 * is `() => true`), so the inspection id is the whole credential — no `accessId`, no session, which
 * is why this builder needs nothing but the id.
 *
 * It replaces the guest message's previous target, `/inspection-guide/…?accessId=…`. That page is
 * the CLEANER's — a grant holder who photographs the pre-state — and `accessLinkUrl` still builds it
 * for the Access links surfaces. Two links, two builders, one per recipient: collapsing them into
 * one is what let a cleaner's grant show up as the guest's link.
 *
 * `origin` is a parameter rather than a `window.location.origin` read, matching `absoluteUrl`: the
 * value is PASTED into a chat or an email, so it must be absolute, and keeping the read at the call
 * site keeps this function pure and testable.
 *
 * No `?lang=`: the recipient is an external guest, and `i18next-browser-languagedetector` picks
 * their language on load. `withLang` exists for in-app `<Link>`s, not for a copied message.
 */
export interface InspectionGuestUrlInput {
  /** The reservation's inspection — `Inspection.id`. */
  inspectionId: string;
  /** `window.location.origin`, read once by the caller. */
  origin: string;
}

export function inspectionGuestUrl({
  inspectionId,
  origin,
}: InspectionGuestUrlInput): string {
  const path = buildPath(appPaths.inspection, { id: inspectionId });

  return absoluteUrl(path, origin);
}
