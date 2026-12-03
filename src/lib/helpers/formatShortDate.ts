/**
 * D23 (pre-launch prep): `Nov 30`. The host's reservation list is read on a phone, where
 * the year and the time of day are not what the row is for — the row answers "who, and
 * when do they arrive", and the reservation page answers everything else.
 *
 * D24: the locale is a PARAMETER and every caller passes `i18n.language`. Leaving it
 * `undefined` resolves to the browser's locale, which is frequently not the language the
 * page is being read in — the same class of bug the Header's lang handling exists to fix.
 *
 * Returns the caller's fallback for an absent or unparseable value, so a row with no date
 * renders a dash rather than `Invalid Date`.
 */
export function formatShortDate(
  iso: string | null | undefined,
  locale: string,
  fallback = "-",
): string {
  if (!iso) return fallback;

  const date = new Date(iso);
  if (!Number.isFinite(date.getTime())) return fallback;

  return new Intl.DateTimeFormat(locale, {
    month: "short",
    day: "numeric",
  }).format(date);
}

/**
 * The same value with the year, for the desktop table — which DOES have the room, and
 * whose rows are scanned over a longer horizon than a phone's. Keeping both here means the
 * two breakpoints cannot drift into two different date formats.
 */
export function formatShortDateWithYear(
  iso: string | null | undefined,
  locale: string,
  fallback = "-",
): string {
  if (!iso) return fallback;

  const date = new Date(iso);
  if (!Number.isFinite(date.getTime())) return fallback;

  return new Intl.DateTimeFormat(locale, {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date);
}
