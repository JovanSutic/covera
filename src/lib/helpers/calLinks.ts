import { SUPPORTED_LANGS } from "@/lib/router/lang";
import type { AppLang } from "@/lib/router/lang";

/**
 * D1: the two cal.com intro-call pages, by language.
 *
 * `sr-Latn` gets the Serbian page. `en`, `de` and `tr` get the English one — there is no German
 * or Turkish booking page, and a `de` visitor reads English more reliably than Serbian.
 *
 * Absolute `https://` values, never relative: these links leave the app, so `VITE_BASE_URL` must
 * not be able to touch them.
 */
export const CAL_LINKS: Record<AppLang, string> = {
  en: "https://cal.com/jovan-sutic-vejtq8/15min",
  de: "https://cal.com/jovan-sutic-vejtq8/15min",
  tr: "https://cal.com/jovan-sutic-vejtq8/15min",
  "sr-Latn": "https://cal.com/jovan-sutic-vejtq8/intro-razgovor",
};

/** The English page is the floor, the same way `withLang` floors at `en` (D1). */
export const DEFAULT_CAL_LINK = CAL_LINKS.en;

/**
 * The booking page for a language, from the ONE map above.
 *
 * `lang` is a plain string because it arrives from `i18n.language`, which is not typed as
 * `AppLang`. An unsupported code falls back to English rather than rendering `undefined` into an
 * `href` — the failure this guard exists to prevent.
 */
export function calLinkFor(lang: string): string {
  return SUPPORTED_LANGS.includes(lang as AppLang)
    ? CAL_LINKS[lang as AppLang]
    : DEFAULT_CAL_LINK;
}
