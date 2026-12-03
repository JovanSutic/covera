# Locale integrity — spec

**What is true after this lands:** `scripts/translate-locales.ts` segments a translation batch by a
method that survives the translator, repairs values it previously could not see, and a check in the
suite fails if a value is ever again left mangled or untranslated.

Source of intent: phase 9 of `docs/pre-launch-prep/p9.md`, whose step 9.1 Accept C printed a
corrupted `sr-Latn` value on 2026-12-03. That value is one of 42.

## Intent

A Serbian (`sr-Latn`) user is shown markup instead of a sentence, and English instead of Serbian.
The corruption was introduced by the translation script and is invisible to the gate:

- 9 values carry visible sentinel/placeholder residue, e.g. `common.loadingImage` =
  `"Učitavanje slike... Tap zo/ split>"`, `host::incidentPage.evidence.handymanInvoice` =
  `"Dodaj __VAR_0__"`.
- 13 values carry a stray `<` or `>` that English does not have, e.g.
  `asset_types.HOT_TUB` = `"Het BB>"`, `asset_types.KITCHEN_COUNTERTOP` = `"Ogledalo> Kabina"`.
- 25 values are still English although both other locales translated them, e.g.
  `asset_types.COFFEE_MACHINE` = `"Coffee Machine"`, `reservationPage.time.save` = `"Save"`.
- 2 values are in the wrong language entirely and land on a control the user reads:
  `common.tapToZoom` = `"Kreiraj stan"` ("Create apartment") and `common.closeZoom` =
  `"Kreiraj novi stan"`. `tapToZoom` is rendered by `ExpendableImage.tsx` on **every** image hover.

**Root cause, reproduced.** `SPLIT_TAG = "<split/>"` is joined between strings and recovered with
`/\s*<split\s*\/?>\s*/i`. The translator *transliterates* the tag — `<split/>` comes back as
`<сплит/>` — so the regex does not match and a whole batch returns as one segment. The script then
either falls back to the English source or, when it does recover a boundary elsewhere, writes a
neighbour's text. The same mechanism mangles the interpolation mask `__VAR_0__` (`__ВАР_0__`), which
is why `__VAR_0__` survives into shipped locale files. The old script (`a378873`, pre-`674fc28`)
segmented on `"\n"`, which is why this class of defect dates from `674fc28`.

**A second defect, in the same file.** The repair filter (lines 121–126) re-translates a key only
when it is **absent** or contains `___SPLIT_DELIMITER___`. A key that is *present and wrong* is
therefore never revisited. Right now that filter selects **0 keys in every locale**, so re-running
the script unchanged would repair nothing at all. The script can add, but can never correct.

**Third:** `NAMESPACES` lists `common`, which is not a namespace in this repo (the files are
`assets`, `general`, `guest`, `host`). The loop guards it with `existsSync`, so it is inert — but it
made the `common.loadingImage` corruption read as if it lived outside the audited set.

## Behaviour

No route, component, guard, or runtime behaviour changes. This is a script, four data files, and one
suite check.

| Surface | Change |
| --- | --- |
| `scripts/translate-locales.ts` | segmentation no longer depends on a tag the translator can rewrite; the key filter detects corruption so a wrong value is repaired |
| `scripts/localeIntegrity.ts` (new) | the detection rules, exported as pure functions so the suite and the script share one definition |
| `public/locales/sr-Latn/*.json` | 42 values corrected (40 by the repaired script, 2 hand-written) |
| `src/lib/__checks__/localeIntegrity.test.ts` (new) | fails on residue, stray angle brackets, or a value left in English |

## Data

None. No query, no network call, no API surface. The generated client is untouched.

## Invariants this feature must not break

1. `src/api/generated/` is not hand-edited.
2. No hardcoded user-facing strings; every key exists in all four locales.
3. `localeParity.test.ts` stays green and is **not** edited — it asserts `en ⊆ <locale>`, which this
   change does not weaken.
4. The `en` source strings are the authority and are byte-for-byte unchanged. Only `sr-Latn` values
   change; `de` and `tr` are untouched (both audited clean: 0 residue, 0 stray angles).
5. No value in any locale contains sentinel residue, an unmasked `__VAR_n__`, or a stray angle
   bracket the English does not have.
6. The flatten/unflatten round-trip is lossless (verified: identical keys, values, and key order;
   the only delta is one trailing newline) — running the script must not reformat or reorder a file
   beyond the values it changes.

## Out of scope

- The 24 `guest::fieldIncident.*` keys, left in English in **all four** locales — a missing
  translation run for a whole block, not `sr-Latn` corruption. Correctly outside this fix.
- `booking`-style synonyms that are legitimately identical across languages (`"Status"`,
  `"Standard"`, `"Bidet"`, `"ID: {{id}}"`, `"—"`).
- Re-translating `de` or `tr`. Both are clean.
- Any UI change. Phase 9 already made the label visible; this only makes its text correct.
- Adding a translation-provider API key or changing provider.

## Open questions

None. Every choice is closed in `locale-integrity.decisions.md`.
