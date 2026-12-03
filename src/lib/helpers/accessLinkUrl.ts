import { absoluteUrl } from "./absoluteUrl";
import { appPaths, buildPath } from "@/lib/router";
import { withLang, type AppLang } from "@/lib/router/lang";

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
 */
export interface AccessLinkUrlInput {
  apartmentId: string;
  reservationId: string;
  /** The minted grant's id. The link is useless without it. */
  accessId: string;
  /** `window.location.origin`, read once by the caller. */
  origin: string;
  /**
   * D29 (pre-launch prep): the language the RECIPIENT should land in.
   *
   * This REVERSES the D9 note that used to sit here. That note argued the recipient has
   * no account so `i18next-browser-languagedetector` could pick for them — which is true
   * only when the host does not know better, and the host is the one who knows what
   * language the cleaner reads. The parameter is optional, so the browser still decides
   * when the host does not choose.
   *
   * It works because the guide route renders inside the app shell, and `Header` — the only
   * reader of `?lang=` — is rendered by `Shell`. Had this pointed at an `outsideRoutes`
   * page, the parameter would have been inert on precisely the page it targets.
   *
   * `en` is omitted by `withLang`, so the default URL stays clean and an unsupported code
   * cannot be written into a link.
   */
  lang?: AppLang;
}

export function accessLinkUrl({
  apartmentId,
  reservationId,
  accessId,
  origin,
  lang,
}: AccessLinkUrlInput): string {
  const path = buildPath(appPaths.inspectionGuide, { apartmentId, reservationId });
  const url = `${absoluteUrl(path, origin)}?accessId=${accessId}`;

  return lang ? withLang(url, lang) : url;
}
