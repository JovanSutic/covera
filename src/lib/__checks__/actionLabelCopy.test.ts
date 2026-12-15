// src/lib/__checks__/actionLabelCopy.test.ts
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

const LOCALES = ["en", "de", "tr", "sr-Latn"] as const;

/**
 * Every key that renders as a button LABEL, in the reservation action surfaces.
 *
 * Listed explicitly, and that is the point: this check's subject is "a button label is a label",
 * and a key that renders body text is a different thing that must be allowed to be a sentence.
 * `reservationActionsMenu.noInspection` is the counter-example already in this file.
 */
const LABEL_KEYS = [
  "reservationPage.actions.delete",
  "reservationPage.actions.createInspection",
  "reservationPage.actions.copyGuestMessage",
  "reservationPage.actions.confirmCancel",
  "reservationActionsCell.confirm.deleteLabel",
  "reservationActionsCell.confirm.createLabel",
  "reservationActionsMenu.delete",
  "reservationActionsMenu.copyGuestMessage",
  "reservationActionsMenu.triggerTitle",
] as const;

/** The longest legitimate label in any of the four locales is 4 words. 6 leaves margin. */
const MAX_LABEL_WORDS = 6;

const TERMINAL_PUNCTUATION = /[.!?:]$/;

/**
 * The check that would have caught the `sr-Latn` rotation (point 11).
 *
 * `reservationPage.actions.delete` held `tooltip.cannotDeletePast`'s whole sentence and
 * `reservationPage.actions.createInspection` held `tooltip.cannotDelete`'s, so a Serbian host read
 * a paragraph where the delete button's label belongs. It shipped green: `localeParity.test.ts`
 * asserts key PRESENCE, and `localeIntegrity.test.ts` asserts sentinel residue and English
 * leftovers. Neither can see a key holding its neighbour's text.
 *
 * The predicate is deliberately NOT "no two keys share a value". That was tried on 2026-12-15 and
 * rejected: a rotation is a permutation, so every value stays distinct — the broken file had zero
 * duplicates in all four locales, and that check would have passed on it.
 *
 * What is true of a label and false of the sentence that replaced it is shape: a label is a few
 * words and does not end in a full stop. That fails on exactly the two broken keys and on nothing
 * else in the file.
 */
function read(locale: string, key: string): string | undefined {
  const file = path.join(process.cwd(), "public", "locales", locale, "host.json");
  const parsed = JSON.parse(fs.readFileSync(file, "utf8")) as Record<string, unknown>;

  return key.split(".").reduce<unknown>(
    (node, part) =>
      node !== null && typeof node === "object"
        ? (node as Record<string, unknown>)[part]
        : undefined,
    parsed,
  ) as string | undefined;
}

describe("reservation action labels", () => {
  // The check is only worth anything if it can see the keys it claims to read.
  it("reads every label key from every locale", () => {
    for (const locale of LOCALES) {
      for (const key of LABEL_KEYS) {
        expect(read(locale, key), `${locale} ${key}`).toBeTruthy();
      }
    }
  });

  for (const locale of LOCALES) {
    it(`every label in ${locale} is a label, not a sentence`, () => {
      const offenders = LABEL_KEYS.flatMap((key) => {
        const value = (read(locale, key) ?? "").trim();
        const words = value.split(/\s+/).length;

        if (words <= MAX_LABEL_WORDS && !TERMINAL_PUNCTUATION.test(value)) return [];

        return [`${key} → "${value}" (${words} words)`];
      });

      expect(offenders).toEqual([]);
    });
  }
});
