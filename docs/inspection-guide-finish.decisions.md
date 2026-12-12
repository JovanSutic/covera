# Inspection guide finish — decisions

Feature `59`, `feature/59_inspection-guide-finish`, frontend only. Every row is **closed**: the
executor makes no choice this file does not already make. Spec:
[`inspection-guide-finish.spec.md`](./inspection-guide-finish.spec.md). Source (operator, untouched):
[`inspection-guide-finish.md`](./inspection-guide-finish.md).

Statuses: `approved` (operator answered in the kickoff interview) · `locked` (planner's
recommendation, approved with the table). Nothing says "decide later". Cross-references to the
previous feature are written `58/D43`.

---

## Contradiction in the source document — read this first

The source's requirement 1 asks the **review frame** to state "if this photos are approved and if
this reservation checkin has started". Requirement 2 makes the guide **inactive** — rendering a
message instead of the flow — exactly when the photos are approved or the check-in has passed.

So the two facts can never be true while the review frame is reachable: approved ⇒ `APPROVED` ⇒
inactive view; check-in passed ⇒ `EXPIRED` ⇒ inactive view. Requirements 1 and 2 are mutually
unsatisfiable as literally written.

**Resolution (D8):** those two facts are the *reason copy* of the inactive view, not lines on the
review frame. This keeps requirement 2's "we just show a message" literal, keeps one state
computation, and means the reader always learns why. If the operator wants the facts on the review
frame anyway, the alternative is D8-X below — it is additive and can be a follow-up phase.

---

## Process and scope

| ID | Decision | Rationale | Status |
| --- | --- | --- | --- |
| D1 | Feature id `59`. Spec `docs/inspection-guide-finish.spec.md`, decisions `docs/inspection-guide-finish.decisions.md`, plan `docs/inspection-guide-finish/p<N>.md`. | The operator's own filename, plus the `-spec` suffix the most recent feature used (`locale-integrity`). | locked |
| D2 | The operator's `docs/inspection-guide-finish.md` is **not edited**. The spec is a new file beside it. | 58/D5's rule: the operator wrote that file, and rewriting it destroys their input. | locked |
| D3 | **`covera` only.** No `covera-hono` phase, no migration, no `api:generate`, no `.env` change. | The backend inventory found every needed fact already shipped (spec §Data). The operator's answer to the duplicate-guard question was explicitly "frontend guard only". | approved |
| D4 | Branch `feature/59_inspection-guide-finish`, cut from the current `feature/58_inspection-guide-refinement` HEAD (`e3e75d2`), **not** from `origin/develop`. | `origin/develop` is `cc0130c`; the branch carries two commits `origin/develop` does not (`e3e75d2`, `c166f2e`) and `e3e75d2` is not pushed anywhere. Cutting from develop would silently drop them. **Operator action:** `e3e75d2` is unpushed — push it before or after, not never. | locked |
| D5 | One commit per phase, at the phase boundary, after `npm run gate` is green. Docs commits separate from code commits. | The skill's protocol. No hooks, no CI — convention, not enforcement. | locked |
| D6 | No new route, param, query key, or `QUERY_ACTIONS` entry. | Nothing in this feature adds a read. Invariant 5 is satisfied by not participating in it. | locked |

## The inactive state

| ID | Decision | Rationale | Status |
| --- | --- | --- | --- |
| D7 | The inactive predicate is `isProofWindowInactive(state)` = `state === "EXPIRED" \|\| state === "APPROVED"`. `NOT_STARTED` and `TOO_EARLY` are **not** inactive. | The operator's approved answer was "inactive = approved OR check-in passed" — the two conditions named in the source. The shorthand `state !== "OPEN"` also swallows `TOO_EARLY`/`NOT_STARTED`, which are *"not yet"*, not *"no longer needed"*; folding them in would replace a correct "come back closer to check-in" with a false "no longer needed". | approved |
| D8 | `isProofWindowInactive` and the approved/check-in-passed facts live in the **inactive view's copy**, not on the review frame. | §Contradiction above. | approved |
| D8-X | *Rejected for now, recorded:* put the two facts on the review frame as a status line as well as in the inactive copy. Additive, and it needs its own copy keys and frame test — a follow-up phase, not this plan. | Someone will re-propose it after reading requirement 1. | locked |
| D9 | The inactive view renders on **both** the host and the guest branch. | The source says "when the **link** is inactive". The guest branch currently returns before the window gate, so a link holder on an approved or past-check-in stay sees a full camera flow whose every submit is a `409`. | approved |
| D10 | On the guest branch the gate sits after the loading check and after the invalid-link check, reading `guestReservation.data` — the read that branch already made. | Invariant 11: no new read, and `publicApi()` is already the credential that produced it. | locked |
| D11 | The inactive view renders **no** back link on the guest branch and keeps `backToReservation` on the host branch. | A link holder has no reservation page to go back to. 58/D3 already established this asymmetry. | locked |
| D12 | The inactive view omits the `inspectionGuidePage.guest.canSubmit` banner. | The banner states what the reader may do ("collect these photos, then submit"); in the inactive view they may do neither. | locked |
| D35 | The **guest** gate refuses `isProofWindowInactive(state)` only. It does **not** refuse `TOO_EARLY` or `NOT_STARTED`, which the host gate does refuse. | The source asks for one thing on the link: the inactive message. The window's *opening* bound (`check-in − proofWindowHours`) is a frontend notion the backend does not enforce — `syncUploadedPhotos` closes at check-in and at approval and nowhere else — so refusing an "early" link holder would block a submit the server would accept. The guest branch's deliberate absence of a window gate is preserved for exactly the states where a submit actually succeeds. | locked |
| D36 | The page renders **one** module-local `GuideRefusalView({ titleKey, subtitleKey, backLink? })` at three call sites: the host's inactive state, the guest's inactive state, and the host's two "not yet" states. | `titleKey` is a parameter rather than a constant because the two families say different things ("no longer needed" vs "cannot be taken right now"), and `subtitleKey` comes from the caller because only it knows the state (D22 keeps the mapping out of a helper). Without it the page would carry the same four-element `<PageLayout><PageTitle/>` block three times. | locked |

## Copy — the key set

| ID | Decision | Rationale | Status |
| --- | --- | --- | --- |
| D13 | `inspectionGuidePage.inactive.title` (new), `inspectionGuidePage.inactive.approved` (new), `inspectionGuidePage.inactive.expired` (new). | The new state is a different statement from "Proofs cannot be taken right now", which must stay for the two "not yet" states. | approved |
| D14 | `inspectionGuidePage.unavailable.alreadySubmitted` and `inspectionGuidePage.unavailable.expired` are **deleted** from all four locales — in **p5**, after p4 removes their reader. `unavailable.title`, `.notStarted`, `.tooEarly` stay. | Their two states now render under `inactive.*`. Leaving them is an orphan the locale checks do not catch (58/D31's precedent). The name `alreadySubmitted` was already false — 58/D28 split "submitted" from "approved" and the rename never happened. | locked |
| D15 | `assets:shotGuide.review.description` is **deleted** — in **p5**, after p3 removes its reader. `review.title` gets a new value; `review.instructions`, `review.unchanged`, `review.submitted`, `review.leave` are new; `review.submit` is unchanged; `review.retakeOnly` keeps its key and gains `{{total}}`; `review.checklist` keeps its key and gets a corrected value. | `description` interpolates `{{total}}` and reads "You have taken all 12 photos" — wrong for a retake-only session, and the source asks for one simple instruction line instead. Every one of the six has exactly the readers the spec's §The review frame lists. | approved |
| D37 | **Copy is split by reader, not by file: p1 adds new keys, p3 and p4 stop rendering, p5 deletes the orphans and rewrites the values.** No phase edits a key whose call site in `src/` it does not itself own. | A single copy phase is tidier and wrong. Deleting `review.description` in p1 while `GuideReviewScreen.tsx:42` still renders it makes the page print a raw key string until p3 lands; rewriting `retakeOnly` to `{{count}} of the {{total}}` in p1 renders a literal `{{total}}` until p3's call site passes it, because `GuideReviewScreen.tsx:48` passes only `{ count }` today. The split costs one small extra phase and buys a plan in which no commit renders a key that does not exist or a placeholder nobody supplies. Rejected: one copy phase, on the grounds that a transient raw key in a committed intermediate state is a defect, not a style preference. | locked |
| D16 | The `review.checklist` **value** is corrected: it currently promises "Once submitted, the proofs are recorded against this reservation and cannot be changed", which 58's retake loop made false. | It has a second reader — `ShotStepActions` renders it as the last captured step's hint — so deleting the key would widen scope; the value is simply a lie now, and the feature is already rewriting this flow's copy. This is the one string edited outside the review frame. | locked |
| D17 | Every phase that touches `en/<ns>.json` touches **all four** locales in the same step, translating as it goes. | `localeParity.test.ts` asserts `en ⊆ <locale>`, so deferring turns the gate red at the phase boundary. 58/D56. | locked |
| D18 | English copy is the planner's draft and sits verbatim in `p1.md`, four locales, one table. | The operator chose "I draft it" at kickoff. The table is the review surface — no key is invented during execution. | approved |
| D19 | Expected `localeIntegrity` ratchet raise: **0** (de 57 / tr 39 / sr-Latn 40). A raise of ≥1 per locale must be reported with the key that caused it. | All the new copy is ordinary vocabulary in every target language. 58/D55. | locked |

## Logic and components

| ID | Decision | Rationale | Status |
| --- | --- | --- | --- |
| D20 | `isProofWindowInactive(state: ProofWindowStateName): boolean` is **exported from `src/lib/helpers/proofWindow.ts`**, beside `getProofWindowState`. | The window module owns the state names; the predicate is a statement about them, and two call sites (host gate, guest gate) must not each write `state === "EXPIRED" \|\| ...`. Invariant 10: it reads the helper's output and re-derives no date. | locked |
| D21 | `hasPendingChanges(shots: CapturedApartmentShot[]): boolean` is **exported from `src/lib/helpers/guideFlow.ts`**, defined as `dirtyCount(shots) > 0`. | The source's "same photos can't be sent multiple times" is a named rule with two readers (the flow that owns the button, the test that proves the sequence), and `guideFlow.ts` is already the one home for "where is the reader in the flow" (58/D1). | locked |
| D22 | **No** state→copy-key mapping helper. The page keeps its existing inline ternary, extended to two branches off `isProofWindowInactive`. | A `Record<ProofWindowStateName, string>` would have to give `OPEN` a key, and `OPEN` has no refusal copy — the type would encode a lie to save three lines. The page's `!canTakeShots` guard already makes the branch unreachable. | locked |
| D23 | `useCapturedShots` gains `markClean(): void`, which maps every shot to `{ ...shot, rawFile: undefined }`. The hook returns `{ shots, capture, markClean }`. | `isDirty` reads `rawFile` (58/D43), so clearing that one field *is* "this session has nothing pending". A second `isDirty` flag beside the file is the desync 58/D43 exists to prevent. `capturedImageUrl` survives, so the just-uploaded photo stays on screen. | locked |
| D24 | `GuideReviewScreen`'s props become `{ totalCount, dirtyCount, canSubmit, isSubmitting, hasSubmitted, onSubmit, onLeave }`. The screen receives `canSubmit`, not `shots`. | The screen stays presentational; the rule stays in `guideFlow.ts` (D21). This is what makes the screen unit-testable from props alone. | locked |
| D25 | `InspectionGuideFlow`'s `onSubmit` becomes `(shots: CapturedApartmentShot[]) => Promise<void>`, and the flow owns `hasSubmitted`. | Returns the success signal to the state that must react to it (clear dirty, show leave) without a revision counter or a `useEffect`. The page passes `(shots) => submitMutation.mutateAsync(shots)`, so `onError` still owns the failure toast. Existing test call sites pass a sync fn, which does not satisfy the new signature — they are updated in p4. | locked |
| D26 | On success the flow calls `markClean()` **then** sets `hasSubmitted`. On failure it does neither; the rejection is caught with a comment explaining the page toasted it. | A failed submit must leave the reader dirty and free to retry. Letting the rejection escape would be an unhandled rejection. | locked |
| D27 | The leave button navigates to `withLang(buildPath(appPaths.root), i18n.language)`. | `appPaths.root` is `/` with `requires: ["public"]`; `ErrorPage.tsx:53` is the existing precedent for this exact expression. `?accessId=` is deliberately dropped — the reader is leaving the credential behind. | approved |
| D28 | Both branches' leave button uses the same destination. No role-dependent navigation. | The operator's approved answer. One destination is one test. | approved |

## Tests

| ID | Decision | Rationale | Status |
| --- | --- | --- | --- |
| D29 | Every phase has a test step. None opts out. | p2 is pure logic; p3 and p5 change what an existing test asserts or add the first test for a file that had none; p1 and p4 are copy and wiring but both break a test if they are wrong (`p1` via `localeParity`, `p4` via the flow test's `onSubmit` signature). | locked |
| D30 | `isProofWindowInactive` and `hasPendingChanges` are tested verbatim, as `it` blocks appended to `src/lib/helpers/proofWindow.test.ts` and `src/lib/helpers/guideFlow.test.ts`. | These are the two rules the feature turns on, and a test written in the plan is the acceptance criterion. | locked |
| D31 | A new `src/components/host/guide/GuideReviewScreen.test.tsx` proves the enable/disable sequence from props alone: load-clean disabled, dirty enabled, submitting disabled, submitted disabled + leave visible. | This is the source's requirement 3 stated as five props and nothing else — the cheapest possible proof of the feature's central claim. The screen has no test file today. | locked |
| D32 | A new `src/pages/InspectionGuidePage.test.tsx`, scoped to the **guest gate only**: mocked `@/lib/api/specialAccess` fetchers, `APPROVED` → inactive title renders and `guide-photo-strip` does not; `EXPIRED` → same; `OPEN` → strip renders. | D9 is the riskiest change in the feature — a gate on a branch that has never had one, where getting it wrong either strands link holders or leaves the hole open. `test-setup.ts` already global-mocks `react-i18next`, so assertions are on keys. Host-branch and mutation coverage stay out of scope: 58 shipped the page with no test and this phase should not become a page rewrite. | locked |
| D33 | `markClean` is covered through p4's flow test (submit → `await` → button disabled) rather than by a hook-level test. | `useCapturedShots` has no test file, and rendering a hook to prove one `map` is more harness than the claim is worth. The flow test asserts the observable outcome the source asks for. | locked |
| D34 | Frontend tests live beside the module as `*.test.ts(x)`, and the flow test's `createMemoryRouter` pattern is the analogue for anything needing `useBlocker`. | 58/D54. | locked |

## Rejected alternatives worth recording

- **A backend refusal for an unchanged photo.** Rejected (D3): the frontend already sends only
  dirty shots, `syncUploadedPhotos` treats a re-sent identical key as a no-op rather than
  superseding its own object, and a 409 would add an error path the review frame would then have to
  explain. The source's "same photos can't be sent multiple times" is satisfied by the disabled
  button plus two layers that already exist.
- **`status !== "COVERED"` as the "approved" test.** Rejected (invariant 12): `status` has four
  other values and is set by the same write; `photosApproved` is the column, 58/D28.
- **Resetting the flow by remounting it (`key={submitCount}`).** Rejected: it would drop the reader
  off the review frame they are standing on and re-seed every shot from the server, losing the
  session's object URLs. `markClean` keeps the frame and only clears the pending marker.
- **A `useEffect` on a `submitRevision` prop inside the flow.** Rejected (D25): the promise return
  is the same information with no effect, no extra prop, and no lint suppression.
- **Showing `{{total}}` in `review.unchanged`.** Rejected as noise: the sentence's job is to say why
  the button is dead, and the strip above already shows how many photos there are.
