/**
 * Locale-integrity rules, shared by `scripts/translate-locales.ts` (which repairs) and
 * `src/lib/__checks__/localeIntegrity.test.ts` (which guards).
 *
 * These exist because the translation script corrupted 42 `sr-Latn` values and nothing
 * failed: `localeParity.test.ts` asserts key PRESENCE, so a present-but-wrong value is
 * invisible to it. Both callers import this module so the repair and the guard cannot
 * drift apart.
 *
 * No React, no i18n import, no network — pure string predicates over a (target, source)
 * pair. `target` may be `undefined` for a key that is absent from a locale.
 */

/** A Private Use Area pair the translator passes through unchanged. */
export const DELIMITER = "";

/** Residue the sentinel/mask pipeline can leave in a shipped value. */
const RESIDUE =
  /<split|<сплит|\bsplit\s*\/?>|__\s*(?:VAR|SPLIT|ВАР|СПЛИТ)_?\d*__/i;

const UNMASKED_VAR = /__\s*(?:VAR|ВАР)_?\d*\s*__/i;

const angleCount = (value: string): number =>
  (value.match(/[<>]/g) ?? []).length;

/**
 * A value carrying sentinel or interpolation-mask residue. Both forms are checked: the
 * ASCII tag the script writes, and its Cyrillic transliteration, which is what the
 * translator actually returns for `sr`.
 */
export function hasSentinelResidue(value: string): boolean {
  return RESIDUE.test(value) || UNMASKED_VAR.test(value);
}

/**
 * A value whose angle-bracket count disagrees with the English it translates. The English
 * is the authority: `<bold>…</bold>` in `en` means the same two brackets belong in the
 * target, and a lone `>` is the signature of a tag the translator rewrote.
 */
export function hasStrayAngle(
  value: string,
  english: string | undefined,
): boolean {
  if (english === undefined) return false;
  return angleCount(value) !== angleCount(english);
}

/** Letters left once placeholders are removed — the signal for "is this a real word". */
const letterCount = (value: string): number =>
  value.replace(/\{\{[^}]*\}\}/g, "").replace(/[^A-Za-z]/g, "").length;

/**
 * A value left in English. Requires the caller to opt in, because this is the one rule
 * that cannot tell a missing translation from a word that is the same in both languages.
 *
 * `siblingsTranslated` is the caller's evidence that a translation was available and this
 * locale simply did not get one — pass `true` only when at least one other locale has a
 * differing value for the same key. A value with fewer than three letters after
 * placeholders are stripped is never reported, which is what exempts `"of"`, `"—"`,
 * `"ID: {{id}}"` and `"{{evidence}}"`.
 */
export function isUntranslated(
  value: string,
  english: string | undefined,
  siblingsTranslated: boolean,
): boolean {
  if (english === undefined || !english) return false;
  if (value !== english) return false;
  if (!siblingsTranslated) return false;
  return letterCount(value) >= 3;
}

/**
 * The repair predicate: should this key be re-translated?
 *
 * Deliberately excludes `isUntranslated` — the script's caller decides that separately,
 * because repairing an English value needs the sibling evidence this function does not
 * receive. Structural damage needs no such evidence.
 */
export function isCorruptedValue(
  value: string | undefined,
  english: string | undefined,
): boolean {
  if (value === undefined) return true;
  if (hasSentinelResidue(value)) return true;
  return hasStrayAngle(value, english);
}

/**
 * The structural guard's predicate: a value that is definitely wrong, for any locale.
 *
 * Stricter than `isCorruptedValue` in one direction — an absent value is not "corrupt"
 * here, it is the parity test's job.
 */
export function isStructurallyInvalid(
  value: string,
  english: string | undefined,
): boolean {
  if (hasSentinelResidue(value)) return true;
  return hasStrayAngle(value, english);
}
