import type { RouteNode } from "../defineRoutes";
import { dashboardPathForRole } from "../access";

// Rendered OUTSIDE the app shell: reached before a session exists, so there is no
// header to show and no section to frame (§3). They share the root backstop.
export const outsideRoutes: readonly RouteNode[] = [
  {
    path: "login",
    // Login-only: a signed-in visitor is sent to their role's dashboard rather than
    // being offered a form that would sign them in on top of a live session
    // (login-redirect D1). Identity, not permission — the 403-in-place rule for a
    // role mismatch is untouched (D2).
    requires: "isAnonymous",
    page: () => import("@/pages/LoginPage"),
    denyRedirect: (sources) => dashboardPathForRole(sources.role ?? "guest"),
    handle: { crumb: "login.welcome" },
  },
  {
    // D10: reached before a session exists, so it renders outside the app shell beside
    // /login and /update-password. `isAnonymous` matches /login's rule for the same reason.
    path: "forgot-password",
    requires: "isAnonymous",
    page: () => import("@/pages/ForgotPasswordPage"),
    denyRedirect: (sources) => dashboardPathForRole(sources.role ?? "guest"),
    handle: { crumb: "login.forgot.title" },
  },
  {
    // Deliberately still public: reached from an emailed invite link BEFORE a
    // session exists, so a login guard would lock out the flow it serves (D6).
    path: "update-password",
    requires: "public",
    page: () => import("@/pages/PassUpdatePage"),
    handle: { crumb: "login.passUpdate.welcomeGeneric" },
  },
  {
    // D4: the zero-auth field portal, rendered OUTSIDE the app shell — the same
    // tree as /login and /update-password, and for the same reason: it is reached
    // before any session exists. Blueprint View B requires "completely isolated
    // views lacking navigation panels"; in `appRoutes` this page would carry the
    // Header, its nav links and its language switcher.
    //
    // `requires: "public"` rather than a bespoke rule: the 32-hex token in the path
    // is the only credential, and the API authenticates it (`404 FIELD_TOKEN_INVALID`
    // for unknown, expired and already-used alike). A malformed token never reaches
    // the API — `hex32` (D6) rejects it in the loader, so the router's own 404
    // renders instead of the portal's "link unusable" screen. Those are different
    // states and the user must be able to tell them apart.
    path: "field/incident/:token",
    requires: "public",
    params: { token: "hex32" },
    page: () => import("@/pages/FieldIncidentPage"),
    // D12: the read is anonymous and every parameter it needs is in the URL, so it
    // starts on the cold load rather than after the chunk. This is the ONLY
    // declaration the portal needs — the two writes it makes are mutations, and a
    // prefetch of a write is meaningless (D13).
    data: [{ resource: "fieldIngest", params: (params) => ({ token: String(params.token) }) }],
    handle: { crumb: "fieldIncidentPage.title" },
  },
];

// Rendered INSIDE the app shell. The `*` route lives here on purpose: an unknown
// URL then renders a 404 with the header and frame intact (F6, D20).
export const appRoutes: readonly RouteNode[] = [
  {
    index: true,
    requires: "public",
    page: () => import("@/pages/HomePage"),
    handle: { crumb: "home.nav.home" },
  },
  {
    // D1 (calculator): a public page INSIDE the shell, deliberately declared beside the homepage
    // rather than in `outsideRoutes` — prep §2 asks for the existing layout shell, and inside it the
    // Header and its language switcher come for free, which a page in four locales needs.
    //
    // `public` and no `accessParam`: nothing about this page is session-dependent. `data` is absent
    // ON PURPOSE and is not an omission — the page reads nothing (no query key, no request, D15),
    // so there is nothing for `prefetchCoverage.test.ts` to find and nothing to prefetch.
    path: "calculator",
    requires: "public",
    page: () => import("@/pages/CalculatorPage"),
    // Inert today (nothing renders `handle.crumb`), written with the namespace prefix the way
    // `guest:inspectionIntroduction.title` is so it would still resolve if a header started reading it.
    handle: { crumb: "calculator:meta.title" },
  },
  {
    path: "inspection/:id",
    requires: "public",
    params: { id: "uuid" },
    page: () => import("@/pages/InspectionPage"),
    // Hole 3: this route had no prefetch at all while the structurally identical
    // apartment route did. D7: the query stays ANONYMOUS — this URL is shared to a
    // guest with no session.
    data: [{ resource: "inspection", params: (params) => ({ id: String(params.id) }) }],
    handle: { crumb: "guest:inspectionIntroduction.title" },
  },
  {
    // D2/D8: TOP LEVEL, not under the `host` section. The section carries
    // `requires: "canOpenHost"` as a rule every child inherits, so a guide page
    // nested there could only ever be host-only without restructuring the section.
    //
    // D1 (this feature): `accessParam` is the capability guard this comment used to
    // anticipate as `?openFor=`. It is `?accessId=` — the parameter the backend actually
    // reads — and it admits a visitor holding a link without a session.
    path: "inspection-guide/:apartmentId/:reservationId",
    requires: "canOpenHost",
    accessParam: "accessId",
    params: { apartmentId: "uuid", reservationId: "uuid" },
    page: () => import("@/pages/InspectionGuidePage"),
    // Both reads are declared from URL params alone — which is the whole reason
    // D2 keeps `apartmentId` in the pattern. Without it the shots request could not
    // start until the reservation resolved, serialising the cold load.
    data: [
      { resource: "reservation", params: (params) => ({ id: String(params.reservationId) }) },
      { resource: "shots", params: (params) => ({ apartmentId: String(params.apartmentId) }) },
      // Declared for coverage, NOT prefetched: `params: () => null` is how this
      // registry says "this page reads it, but not on this navigation" (the same
      // shape the reservation page uses for its photo reads). Prefetching it would
      // run `useApartment`'s `withAuth()` fetch on a route that admits anonymous
      // link holders, which is a 401 the page would then have to render around.
      { resource: "apartment", params: () => null },
      // Declared for coverage, NOT prefetched — the same `params: () => null` shape
      // step 5.2 used for `apartment`, for the same reason: this route admits
      // anonymous link holders and the resource's fetch is `withAuth()`.
      { resource: "referencePhotos", params: () => null },
      { resource: "assets", params: () => null },
      // Declared for coverage, NOT prefetched — the same shape again. `useReservationPhotos`
      // is the registered hook prepopulation reads (D44), and its fetch is `withAuth()`.
      { resource: "reservationPhotos", params: () => null },
    ],
    handle: { crumb: "inspectionGuidePage.title" },
  },
  {
    // D25 (feature/54): the claim's proof page. `public` because a guest access link must
    // be able to open it — the same reason `inspectionGuide` above is top-level. The page
    // enforces "host session OR accessId" itself (D26); a rule name cannot express a query
    // parameter.
    //
    // All four reads are declared even though the page gates them behind a claim existing:
    // `prefetchCoverage.test.ts` requires a page's route chain to declare every hook the
    // page reads. Three resolve to null (their ids come from the claim, not the URL), which
    // is how this registry says "declared for coverage, not prefetched".
    path: "incident/:incidentId/proofs",
    requires: "public",
    params: { incidentId: "uuid" },
    page: () => import("@/pages/host/IncidentProofsPage"),
    data: [
      { resource: "incident", params: (params) => ({ id: String(params.incidentId) }) },
      { resource: "reservation", params: () => null },
      { resource: "assets", params: () => null },
      { resource: "reservationPhotos", params: () => null },
    ],
    handle: { crumb: "incidentProofsPage.title" },
  },
  {
    path: "*",
    requires: "public",
    page: () => import("@/components/router/NotFoundPage"),
    handle: { crumb: "errorPage.notFoundTitle" },
  },
];
