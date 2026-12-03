import { absoluteUrl } from "./absoluteUrl";
import { appPaths, buildPath } from "@/lib/router";
import { withLang, type AppLang } from "@/lib/router/lang";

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
 */
export interface InspectionGuestUrlInput {
  /** The reservation's inspection — `Inspection.id`. */
  inspectionId: string;
  /** `window.location.origin`, read once by the caller. */
  origin: string;
  /**
   * D29 (pre-launch prep): the language the RECIPIENT should land in.
   *
   * This REVERSES the "no `?lang=`" note that used to sit here. That note argued the guest
   * is external so `i18next-browser-languagedetector` could pick for them — which is true
   * only when the host does not know better, and the host knows what language their guest
   * reads. The parameter is optional, so the browser still decides when the host does not
   * choose.
   *
   * It works because `/inspection/:id` renders inside the app shell, and `Header` — the only
   * reader of `?lang=` — is rendered by `Shell`. Had this pointed at an `outsideRoutes` page,
   * the parameter would have been inert on precisely the page it targets.
   *
   * `en` is omitted by `withLang`, so the default URL stays clean and an unsupported code
   * cannot be written into a link.
   */
  lang?: AppLang;
}

export function inspectionGuestUrl({
  inspectionId,
  origin,
  lang,
}: InspectionGuestUrlInput): string {
  const path = buildPath(appPaths.inspection, { id: inspectionId });
  const url = absoluteUrl(path, origin);

  return lang ? withLang(url, lang) : url;
}
