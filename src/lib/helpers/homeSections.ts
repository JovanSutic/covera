/**
 * The home page's sections, as data.
 *
 * `HOME_SECTION_IDS` is the ONE list of section ids. The nav links to them, the page renders
 * them as `id` attributes, and the test beside this file asserts the two agree — which is
 * spec invariant 13, the only property of the home page that a compiler cannot see.
 *
 * Order matters: the array is the page's block order, top to bottom.
 */
export const HOME_SECTION_IDS = [
  "hero",
  "benefits",
  "contrast",
  "mechanism",
  "proof",
  "claims",
  "pricing",
  "start",
] as const;

export type HomeSectionId = (typeof HOME_SECTION_IDS)[number];

/**
 * The three anchor links in the nav bar, in order.
 *
 * `labelKey` is a `home`-namespace key, NOT a translated string — the nav translates it. Kept
 * as a key so this file stays pure data with no i18n import.
 *
 * A subset of `HOME_SECTION_IDS` by construction: `id` is typed as `HomeSectionId`, so a typo
 * is a compile error rather than a link to nowhere.
 */
export const NAV_SECTIONS: readonly { id: HomeSectionId; labelKey: string }[] = [
  { id: "benefits", labelKey: "nav.benefits" },
  { id: "mechanism", labelKey: "nav.howItWorks" },
  { id: "pricing", labelKey: "nav.pricing" },
];

/**
 * The brand name and the contact address (D4).
 *
 * NOT locale keys, deliberately. A brand name is a proper noun and an email is an identifier —
 * translating either is wrong. Both would also read as "untranslated English" to
 * `localeIntegrity.test.ts`'s ratchet, which is a check worth keeping honest (D15).
 */
export const BRAND_NAME = "Covera";
export const CONTACT_EMAIL = "office@coveralog.com";

/** The `mailto:` href the CTAs and the footer share. */
export const CONTACT_MAILTO = `mailto:${CONTACT_EMAIL}`;

/**
 * D2: the router id of the index route, as `defineRoutes` builds it.
 *
 * The id is derived from the route's PATTERN (`defineRoutes.tsx`'s `routeId`), not from the
 * `index: true` flag — so the home page's id is `"/#page"`, not `"/#index"`. Nothing in the
 * router exports this constant, and `Header` needs it to render the section anchors on the
 * home route only. Verified against the real tree on 2026-12-05:
 * `useMatches()` on `/` returns `["root", "root#hydrate", "/#page"]`.
 *
 * If `defineRoutes` ever changes its id scheme, this constant is the one place that must
 * follow — and the `Header` test in `Header.test.tsx` is what will fail if it does not.
 */
export const HOME_ROUTE_ID = "/#page";
