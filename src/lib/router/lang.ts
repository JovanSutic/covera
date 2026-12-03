/**
 * D24: the language travels with the link.
 *
 * The Header keeps the language in `<lang>` on the query string and `i18n` keeps it in
 * localStorage, but neither follows a `<Link>`: a link replaces the whole search string,
 * so the next page starts without it. Every href this app builds for its own navigation
 * goes through here.
 *
 * `en` is omitted, matching the Header's rule for the default language: a clean URL is
 * the default, and `?lang=en` would be a second way of saying nothing. An unsupported
 * code is ignored rather than written into the URL.
 */
export const SUPPORTED_LANGS = ["en", "de", "tr", "sr-Latn"] as const;

export type AppLang = (typeof SUPPORTED_LANGS)[number];

/**
 * D33 (pre-launch prep): the switcher's options, in ONE place.
 *
 * The list of codes already lived here as `SUPPORTED_LANGS`; the LABELS lived in
 * `Header.tsx`, which is how a third copy was about to appear when the share surfaces
 * needed the same control. Labels are part of the language list, not part of the header.
 *
 * `AppLang` and `SUPPORTED_LANGS` are unchanged, so nothing that already imports them moves.
 */
export const LANGUAGE_OPTIONS: readonly { code: AppLang; label: string }[] = [
  { code: "en", label: "EN" },
  { code: "de", label: "DE" },
  { code: "tr", label: "TR" },
  { code: "sr-Latn", label: "SR" },
];

export function withLang(path: string, lang: string): string {
  if (lang === "en" || !SUPPORTED_LANGS.includes(lang as AppLang)) return path;

  const hashIndex = path.indexOf("#");
  const hash = hashIndex === -1 ? "" : path.slice(hashIndex);
  const withoutHash = hashIndex === -1 ? path : path.slice(0, hashIndex);

  const queryIndex = withoutHash.indexOf("?");
  const base = queryIndex === -1 ? withoutHash : withoutHash.slice(0, queryIndex);
  const search = queryIndex === -1 ? "" : withoutHash.slice(queryIndex + 1);

  const params = new URLSearchParams(search);
  params.set("lang", lang);

  return `${base}?${params.toString()}${hash}`;
}
