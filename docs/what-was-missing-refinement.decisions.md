# what-was-missing-refinement — decisions

Every choice the executor would otherwise make mid-flight. Approved in one pass by the operator
(2026-12-04). **A row marked `approved` is closed — do not re-litigate it during execution.**

Status values: `approved` (operator said so), `trial-verified` (proved by running it, not by
reading — see the row's Evidence).

## Item 1 — mobile link-language label

| ID | Decision | Rationale | Status |
| --- | --- | --- | --- |
| **D1** | Hide the caption with `useIsMobile()` and a conditional render, **not** a Tailwind `hidden md:inline` class. | The operator's own words: "Use isMobile for this." A CSS class was the alternative and is rejected. | approved |
| **D2** | **Exactly two surfaces change:** the caption `<span>` in `ReservationLinksSection.tsx` (`reservationPage.links.languageLabel`) and the caption `<span>` in `GuestInspectionSection.tsx` (`guestInspectionMessage.languageLabel`). The reservations-table popover `GuestInspectionMessage.tsx` is **not** touched. | Operator chose "the two reservation-page cards". The popover's label is rendered *inside* the field as a floating label, so hiding it there would also change the field's height — a different change than the one asked for. | approved |
| **D3** | Only the caption `<span>` is hidden. `LanguageSelect` keeps its `labelKey` prop unchanged, so the control's accessible name survives — `CustomSelect` puts the label on the combobox button's `title`, not only in the visible text. | An a11y name is not a decoration. Dropping the prop would rename the control on mobile. | approved |
| **D4** | **No new test for item 1.** | Purely presentational (per the skill's rule, a presentational phase may skip its test only via a decision row). `useIsMobile()` returns `false` under jsdom — `window.matchMedia` is absent — so a jsdom test can only ever exercise the desktop branch, and stubbing `matchMedia` to assert a class-name conditional buys nothing. | approved |

## Item 2 — optional badge placement

| ID | Decision | Rationale | Status |
| --- | --- | --- | --- |
| **D5** | The badge moves to the end of the slot `<li>`: label, then photo **or** placeholder, then badge. It keeps rendering in **every** state — an empty optional slot and a filled one both show it below. | Operator chose "always below the photo". The alignment fix is the point: required slots have no badge, so the badge must not sit ahead of the photo. | approved |
| **D6** | The badge keeps its existing condition (`slot.optionalNumber > 0`) and its existing key (`incidentPage.evidence.optionalBadge`). Nothing about *when* it shows changes — only *where*. | Smallest diff that achieves the layout fix; no locale work. | approved |
| **D7** | **No new test for item 2**, and no existing test needs editing. | Purely presentational. The one test that touches the badge (`IncidentItemEvidence.test.tsx`, "labels every slot…") asserts `getAllByText("incidentPage.evidence.optionalBadge")` has length **2** — a count, not a position — so it stays green across the move. | approved |

## Item 3 — evidence archive carries undamaged assets' photos

| ID | Decision | Rationale | Status |
| --- | --- | --- | --- |
| **D8** | The `_pre` half is scoped to the **claim's** assets: a shot contributes a pre row only when at least one of its assets is an `assetId` named by a claim item. A shot matching nothing contributes nothing. | This is the reported bug. `getProofPhotos` returns the stay's proof shots, which cover the whole apartment; the claim names only the damaged assets. | approved |
| **D9** | The pre row's `ordinal` is the **claim item's** 1-based ordinal (items arrive `createdAt ASC` from `getById`), not the shot index. | The code's own doc comment already promises `NN_<asset>_pre` and `NN_<asset>_post` "sort next to each other" — today they cannot, because the pre half numbers by shot while the post half numbers by claim item. Operator chose the renumber. | approved |
| **D10** | The pre row's `assetName` is the **claimed asset's** catalogue name (from the claim item), not `shot.assets[0].name`. | Keeps the name identical to the one the post half minted for the same asset, so the pair reads as a pair. | approved |
| **D11** | `beforePhotoRows` gains a third parameter, `claimAssets: ReadonlyArray<{ assetId; assetName; ordinal }>`, built by the caller. The scoping rule lives **in the helper**, not in `evidenceArchive`. | Keeps the rule unit-testable — the helper already has a `describe` block, and filtering at the call site would leave the rule with no test able to see it. | approved |
| **D12** | One pre row **per matching shot**, not per claimed asset: a shot covering two claimed assets is named after the first claimed asset in its asset list. | Preserves today's "one row per image" shape; a shot genuinely has one image set and one asset name to give. Recorded in the helper's doc comment as a choice, not a fact. | approved |
| **D13** | `ArchiveKind`, `evidenceArchiveKind`, and the "`pre` is never derived from an evidence type" invariant are untouched. The post half (`rows`) is untouched. `archiveFileName` / `uniqueFileName` are untouched. | The bug is in row selection, not in naming or kinds. Keeping the diff to the selection rule is what makes it reviewable. | approved |
| **D14** | If the claim names no assets, `beforePhotoRows` returns `[]` **without reading the stay**. | Makes the helper total, and is cheap. Unreachable from `evidenceArchive` (an empty claim already throws `archiveEmpty` first) — it exists so the helper has no state where it silently reads R2 for nothing. | approved |
| **D15** | **No FE change for item 3.** `fetchEvidenceArchive` downloads whatever the zip holds. | The FE is already correct; the previous plan recorded "the FE downloads whatever the zip holds" as a decision. | approved |
| **D16** | In `covera-hono`, the intermediate typecheck is `npx tsc --noEmit`. **Never `npx tsc -b`.** | Carried from the same file's p1 defect: `tsc -b` emits into `dist/` (no `noEmit`), and the stray `dist/` then fails typecheck, lint *and* tests. In `covera` the reverse holds — `tsc -b` is safe there. | trial-verified (prior plan) |

## Cross-cutting

| ID | Decision | Rationale | Status |
| --- | --- | --- | --- |
| **D17** | **Three phases, one per item**: p1 and p2 in `covera`, p3 in `covera-hono`. One commit per phase, docs committed separately. | Items 1 and 2 are unrelated concerns in unrelated components — a shared commit would make either one harder to revert. Item 3 is a different repo, so it is a phase boundary by construction. | approved |
| **D18** | **Definition of done:** both gates green (`covera` 69 files / 698 tests, `covera-hono` 841 tests), no locale file touched, no generated file touched. Merged-ready, not deployed. | Matches the skill's default plus this feature's "no locale change" shape. | approved |
| **D19** | The FE acceptance counts **do not change** across p1 and p2 (698 at both ends); p3 moves `covera-hono` from **840 → 841**. | p1/p2 add no test (D4/D7); p3 replaces 2 tests with 3. A count that drifts from these numbers is a signal, not noise. | trial-verified (p3) |

## Trial-verified facts (p3, run 2026-12-04 against `covera-hono` @ `024b185`)

The step-3 code below was **applied, compiled, tested, and reverted** — not reasoned about:

- `npx tsc --noEmit` → exit 0.
- `npm run gate` → **GATE PASSED**, `841 tests passing` (baseline 840).
- The helper's own file: `67 passed (67)`.
- **A defect found this way and now designed out:** the first draft of the new test asserted
  `expect(getProofPhotos).not.toHaveBeenCalled()` on a spy created in the same test — and it FAILED
  with "Number of calls: 2", because `vi.spyOn` on this module returns a spy whose **call history
  survives across cases in the file**. The plan's test step calls `getProofPhotos.mockClear()` before
  that assertion. Without the trial this would have been handed over as a red test.
- The type-predicate form matters: `shot.assets.find((asset): asset is { id: string } => …)` narrows
  for the later `byAssetId.get(claimed.id)`. A bare `find(...)` leaves `claimed.id` as
  `string | undefined` and needs a non-null assertion.

## Rejected alternatives, recorded so they are not re-proposed

- **Item 1 via a Tailwind class** (`hidden md:inline`) — rejected by D1; the operator asked for
  `isMobile`.
- **Item 1 including the table popover** — rejected by D2; changing it also changes the field's
  height.
- **Item 3 by dropping the `_pre` half entirely** — rejected; the operator asked for those photos in
  an earlier plan and is not asking to remove them, only to scope them.
- **Item 3 by keeping shot-index numbering** — rejected by D9; it defeats the pairing the code
  comment already claims.
- **Item 3 by filtering inside `evidenceArchive`** — rejected by D11; leaves the rule untestable.
