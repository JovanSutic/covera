# Locale integrity — decisions

Every choice the executor would otherwise make mid-flight. D1–D3 were answered by the operator in
the kickoff on 2026-12-03 and are marked `APPROVED (kickoff)`.

**Status values:** `APPROVED` · `OPEN` (blocks execution) · `REJECTED` (kept for the record)

---

## Decisions

### A — Scope and mechanism

| ID | Decision | Rationale | Status |
| --- | --- | --- | --- |
| D1 | Fix all 42 damaged `sr-Latn` values: 9 residue, 13 stray-angle, 25 untranslated, 2 semantic (the overlap is counted once). | Operator chose "All ~41 (recommended)". Every one is the same defect class — a Serbian user sees markup or English. | APPROVED (kickoff) |
| D2 | Repair by **fixing the script and re-running it**, not by hand-authoring values. | Operator chose this. Authentic machine translation and self-healing for the next namespace. | APPROVED (kickoff) |
| D3 | Add a **suite check** that fails on the same corruption. | Operator chose this. The gate was fully green while 42 Serbian values were wrong; the parity test asserts presence only (D38 of `pre-launch-prep` already records that gap). | APPROVED (kickoff) |
| D4 | The detection rules live in a new `scripts/localeIntegrity.ts`, imported by **both** the script and the test. | One definition, so the guard cannot drift from the repair. Verified both directions compile: `scripts/` → `src/` and `src/` → `scripts/` both pass `tsc -b`, and a test under `src/lib/__checks__/` can import from `scripts/`. | OPEN |
| D5 | The `guest::fieldIncident.*` block (24 keys, English in **all four** locales) is **out of scope**. | It is a missing translation run, not `sr-Latn` corruption — `de` and `tr` are equally untranslated there, so a `sr-Latn`-only rule cannot see it and fixing it is a different feature. | OPEN |

### B — Segmentation (the root cause)

| ID | Decision | Rationale | Status |
| --- | --- | --- | --- |
| D6 | Replace the in-band `<split/>` tag with a **Private Use Area delimiter** `U+E000 U+E001`, and segment on that exact pair. | Reproduced: the translator returns `<split/>` as `<сплит/>`, so the ASCII regex never matches and a 15-string batch collapses to 1. `U+E000`/`U+E001` survive translation with their codepoints intact (verified). | OPEN |
| D7 | **Verify the segment count before writing anything.** If `segments.length !== chunk.length`, discard the whole chunk and retry it one string per request. | A mis-sized batch is what wrote a neighbour's text onto a key. Never write a value from a batch that did not split cleanly. | OPEN |
| D8 | Never silently fall back to the English source for a segment. A segment that is empty after splitting is a **failure of that chunk**, and the chunk is retried per-string; if the retry also fails, the key is left exactly as it is. | The current code's `flatSource[key]` fallback is how English was written into a Serbian file. Leaving a wrong value in place is recoverable; overwriting it with English loses the fact that it was ever wrong. | OPEN |
| D9 | The interpolation mask becomes `U+E000 <n> U+E001` instead of `__VAR_<n>__`. | `__VAR_0__` is transliterated to `__ВАР_0__`, so the unmask regex silently fails — that is why `__VAR_0__` appears in shipped files. The PUA form survives. | OPEN |
| D10 | The delimiter is a single joined token (`U+E000U+E001`), not a spaced one; strings are joined and split on the bare pair. | The `" <split/> "` spacing is what let a mangled tag absorb surrounding whitespace into a value (`"Ostava <split/ Kotlarnica"`). A bare pair removes the whitespace ambiguity; each segment is `.trim()`ed. | OPEN |

### C — The repair filter

| ID | Decision | Rationale | Status |
| --- | --- | --- | --- |
| D11 | A key is re-translated when it is **absent** *or* when `isCorruptedValue(target, source)` is true. | This is the defect that makes the script unable to heal: today it selects **0 keys in every locale**, so re-running it repairs nothing. | OPEN |
| D12 | `isCorruptedValue` returns true for: sentinel/mask residue, a stray `<`/`>` count that differs from the English, an unmasked `__VAR_n__`, and (opt-in per call) a value identical to English. | Validated against the real data: flags exactly the 16 artifact-bearing values with **0 false positives** in `en`/`de`/`tr`. | OPEN |
| D13 | The **English-identical** rule is applied only when repairing, never as a blanket rule, and never for a value with fewer than 3 letters after placeholders are stripped. | `"Status"`, `"Standard"`, `"Bidet"`, `"ID: {{id}}"`, `"—"` are legitimately identical across languages. Without the guard the rule would rewrite correct Serbian for ~30 good keys. | OPEN |
| D14 | `NAMESPACES` drops `common`, which does not exist as a file. | Inert today (`existsSync` guards it) but misleading — it is why `common.loadingImage` read as if it were outside the audited set. The **key prefix** `common.` inside `general` is unrelated and stays. | OPEN |

### D — The two hand-written values

| ID | Decision | Rationale | Status |
| --- | --- | --- | --- |
| D15 | `common.tapToZoom` → `"Dodirnite da uvećate"` and `common.closeZoom` → `"Zatvorite uvećanje"`, written by hand in the plan, **not** by the script. | Both are visible control labels (image hover pill, modal aria-label). The script's `sr===en` rule cannot detect them — they are wrong *and* non-English, so no rule sees them. The plan supplies the bytes. | OPEN |
| D16 | Manual values are applied as a plain edit to `public/locales/sr-Latn/general.json`, in the same phase as the script run. | No reason to invent a mechanism for two strings; an executor-applied edit is reviewable in the diff. | OPEN |

### E — Verification and gate

| ID | Decision | Rationale | Status |
| --- | --- | --- | --- |
| D17 | The suite check lives at `src/lib/__checks__/localeIntegrity.test.ts`, beside `localeParity.test.ts`. | Matches the repo's convention for structural checks. Verified vitest discovers and runs a test in this location, and that it can import `scripts/localeIntegrity.ts`. | OPEN |
| D18 | **Two different strengths, deliberately.** The **structural** rules (residue, stray angle) are a **hard assertion over all four locales** — measured at 0 hits in `en`/`de`/`tr` and exactly 15 in `sr-Latn`, before the fix. The **English-identical** rule is a **ratchet against a recorded per-locale baseline**, never a hard assertion. | Measured: a hard English-identical assertion fails on the tree as it stands — 10 legitimate German values (`"Budget"`, `"Name"`, `"Check-in"`, `"Check-out"`, `"Sofa & Couch"`, …) and 39 legitimate `sr-Latn` ones equal their English by coincidence or loanword. A gate that is red on arrival gets deleted, so the ambiguous rule is recorded, not asserted. | OPEN |
| D19 | The ratchet baseline is `{ de: 54, tr: 38, "sr-Latn": 39 }` — the count of values identical to English with ≥3 letters after placeholders are stripped. The check fails when a locale **exceeds** its baseline. | `sr-Latn` is 64 today and 39 once the 25 untranslated values are repaired; `de` 54 and `tr` 38 are all legitimate and stay. A ratchet catches a future regression without pretending the pre-existing cases are defects. | OPEN |
| D19b | The plan records the post-fix `sr-Latn` count as the new baseline only after the script run confirms it; if the run is blocked (D22/D23) the baseline stays at 64 and the ratchet is a no-op. | The value is a measurement, not an estimate. Writing 39 before the run would leave a red gate if fewer keys were repaired. | OPEN |
| D20 | `localeParity.test.ts` is not edited. | It tests a different property (key presence) and its comment already documents that it does not check values. | OPEN |
| D21 | No new npm script and no change to `gate`. The check rides the existing `vitest run`. | `gate` is `tsc -b && eslint . --quiet && vitest run`; a test file is automatically in it. | OPEN |

### F — Execution risk

| ID | Decision | Rationale | Status |
| --- | --- | --- | --- |
| D22 | The script gains a retry-with-backoff on HTTP 429, and the phase **halts and reports** if the translator stays rate-limited. | The free endpoint returned `Too Many Requests` for this IP throughout planning. The executor must not sit in a retry loop, and must not hand-write 40 Serbian sentences as a silent substitute. | OPEN |
| D23 | If the run is blocked, the **script, the test, and the 2 hand-written values still land**; only the 40 machine-translated values wait. | The plan's value is mostly in D6–D14 and D17; those are verifiable without the API. Inventing Serbian for 40 longer strings is exactly the kind of guess this process exists to prevent. | OPEN |

---

## Rejected alternatives

| Rejected | Why |
| --- | --- |
| Keep `<split/>` and rely on `cyrillicToLatin` to restore it before splitting | It happens to work today — verified. But it makes correctness depend on a transliteration round-trip in a separate helper, over a tag the translator may render differently for another target language. `de`/`tr` never exercise `cyrillicToLatin` at all, so the path is untested for them; a future language would silently corrupt. |
| Segment by `"\n"` (what the pre-`674fc28` script did) | Works (verified 15/15) and is simpler, but one English value already contains newlines: `host::guestInspectionMessage.messageTemplate`. A value with a blank line would split into extra segments. |
| Numbered markers (`[[0]]`, `1. …`) | Verified unreliable: only 12 of 15 markers survived, and digits inside values produced false matches. |
| Translate one string per request, always | Correct and unambiguous, but 866 keys × 3 locales is far beyond the free endpoint's rate limit; it is kept only as the per-chunk fallback (D7). |
| Hand-author all 42 Serbian values | Operator chose the script. It would also mean inventing 40 sentences of Serbian, which is the guess this process exists to avoid. |
| Extend `localeParity.test.ts` in place | It is an existing assertion file with a documented, narrower contract. Adding value checks there would break it for the two locales that legitimately need to differ. A sibling file is cheaper to reason about. |
| Re-translate the whole `sr-Latn` namespace set (866 keys) | Operator selected the ~42-key scope. A full re-translation multiplies rate-limit exposure for no gain on the 824 values already correct. |

---

## Checklist

**Shape** — n/a: no route, no page, no component, no param.
**Data** — n/a: no query, no mutation, no generated client change.
**i18n** — the only keys touched are existing ones in `sr-Latn`; no key is added to or removed from
any locale. `en` is the untouched authority (invariant 4).
**Tests** — D3, D17–D19. A test step exists (the detection rules are pure logic), so the feature is
not relying on an exemption.
**Secrets** — none. No `VITE_` variable is added or read. The translator uses its public free
endpoint with no key.
