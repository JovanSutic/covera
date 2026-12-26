import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import {
  isStructurallyInvalid,
  isUntranslated,
} from "../../../scripts/localeIntegrity";

/**
 * Guards the property `localeParity.test.ts` cannot see: that a PRESENT value is not
 * corrupt. A key can exist in all four locales and still show a Serbian user
 * `"Učitavanje slike... Tap zo/ split>"` — which is exactly what shipped, with a green
 * gate, until 2026-12-03.
 *
 * Two strengths, because the two failure modes are not equally provable:
 *
 *  1. STRUCTURAL damage (sentinel residue, a stray angle bracket) is a defect in every
 *     locale, with no exceptions. Asserted hard.
 *  2. A value left in ENGLISH is only *sometimes* a defect — "Status", "Budget", "Sofa &
 *     Couch" and "Check-in" are legitimately identical in German. Asserted as a ratchet
 *     against a recorded baseline, so it can only improve.
 */

const LOCALES = ["en", "de", "tr", "sr-Latn"] as const;
const TARGET_LOCALES = ["de", "tr", "sr-Latn"] as const;
// D2: one of THREE hardcoded namespace lists — the others are localeParity.test.ts and
// scripts/translate-locales.ts. A namespace missing from this one is silently unchecked by
// the ratchet, which is how a half-supported namespace reaches a user.
const NAMESPACES = ["assets", "guest", "general", "home", "host", "calculator"] as const;

/**
 * Per-locale ceiling on values identical to English (≥3 letters once placeholders are
 * stripped). `sr-Latn` was 64 before the 2026-12-03 repair and is 40 after the 24
 * untranslated values this predicate can see were re-translated; `de`'s 54 and `tr`'s 38
 * are legitimate loanwords and proper nouns, recorded so they cannot grow.
 *
 * 40, not 39: 64 − 24. The 25th value repaired by hand, `dataTable.pagination.of`
 * (`"of"` → `"od"`), is invisible to this predicate — `"of"` has two letters, below the
 * three-letter floor that keeps `"—"` and `"ID: {{id}}"` out of the count. It is fixed in
 * the data and does not move this number.
 *
 * `de` is 57, not 54: the homepage added three values that are legitimately identical in German
 * — `home.proof.artifact.apartmentLabel` ("Apartment"), `home.proof.artifact.reservationLabel`
 * ("Reservation") and `home.pricing.currency` ("EUR"). Named here so a future raise cannot hide
 * behind them.
 *
 * `tr` is 39, not 38: the homepage-refinement phase 2 rebuilt the proof artifact around one
 * reservation and added `home.proof.artifact.guestValue` ("M. Petrović"). A personal name is not
 * vocabulary, so it stays identical in all four locales — and it clears the three-letter floor
 * (the `ć` is stripped, but `M` + `Petrovi` is eight), so it counts. This is the +1 the operator
 * pre-approved as D29, caused by a key this feature added.
 */
const ENGLISH_IDENTICAL_BASELINE: Record<string, number> = {
  de: 57,
  tr: 39,
  "sr-Latn": 40,
};

function flatten(value: unknown, prefix = ""): [string, string][] {
  if (value === null || typeof value !== "object") return [[prefix, String(value)]];

  return Object.entries(value as Record<string, unknown>).flatMap(([key, child]) =>
    flatten(child, prefix ? `${prefix}.${key}` : key),
  );
}

function valuesOf(locale: string, namespace: string): Record<string, string> {
  const file = path.join(process.cwd(), "public", "locales", locale, `${namespace}.json`);

  return Object.fromEntries(flatten(JSON.parse(fs.readFileSync(file, "utf8"))));
}

/** Every (locale, namespace, key) triple, loaded once. */
const TABLES: Record<string, Record<string, string>> = {};
for (const locale of LOCALES) {
  TABLES[locale] = {};
  for (const namespace of NAMESPACES) {
    Object.assign(
      TABLES[locale],
      Object.fromEntries(
        Object.entries(valuesOf(locale, namespace)).map(([key, value]) => [
          `${namespace}::${key}`,
          value,
        ]),
      ),
    );
  }
}

const englishKeys = Object.keys(TABLES.en).filter((key) => TABLES.en[key]);

describe("locale integrity", () => {
  it("reads every locale file it claims to check", () => {
    for (const locale of LOCALES) {
      expect(Object.keys(TABLES[locale]).length, locale).toBeGreaterThan(0);
    }
  });

  describe("no structural damage in any locale", () => {
    // A regression here means the translation pipeline wrote a sentinel, an interpolation
    // mask, or a half-eaten tag into a file a user reads.
    for (const locale of LOCALES) {
      const damaged = englishKeys.filter(
        (key) =>
          TABLES[locale][key] !== undefined &&
          isStructurallyInvalid(TABLES[locale][key], TABLES.en[key]),
      );

      it(`${locale} carries no sentinel residue or stray angle bracket`, () => {
        expect(damaged).toEqual([]);
      });
    }
  });

  describe("no locale silently falls further behind English", () => {
    for (const locale of TARGET_LOCALES) {
      it(`${locale} has no more English-only values than its baseline`, () => {
        const untranslated = englishKeys.filter((key) =>
          isUntranslated(TABLES[locale][key], TABLES.en[key], true),
        );

        // The ratchet: a locale may translate MORE than its baseline, never fewer.
        expect(untranslated.length).toBeLessThanOrEqual(
          ENGLISH_IDENTICAL_BASELINE[locale],
        );
      });
    }
  });
});
