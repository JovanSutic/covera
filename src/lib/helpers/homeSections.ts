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
