# Inspection guide finish — spec

Feature `59`, `feature/59_inspection-guide-finish`, **frontend only**.
Source: [`inspection-guide-finish.md`](./inspection-guide-finish.md) (the operator's file, left
untouched). Decisions: [`inspection-guide-finish.decisions.md`](./inspection-guide-finish.decisions.md).
Plan: [`inspection-guide-finish/00-index.md`](./inspection-guide-finish/00-index.md).

No `covera-hono` change. Every fact this feature needs already ships — see §Data.

---

## Intent

The pre-reservation photo flow's last frame is the weak link in an otherwise finished flow. It
tells the reader "All photos collected" when a reader who reopened the link only retook four of
twelve has collected nothing, it offers a Submit button pressed at a page load that has nothing to
send, and after a successful submit it offers nothing at all: the reader is left on a screen whose
only remaining action is a button that will fail.

The flow also has a hole at the other end. A link holder reaches the capture flow whatever the
reservation's state — the guest branch of the page renders **before** the proof-window gate — so a
photographer opening a link to an already-approved or already-checked-in stay gets a full camera
flow whose every submit is refused by the backend with `409`. Nothing on the page says why.

This feature closes both. The review frame becomes honest about what it is about to send, disables
Submit until the session has actually changed something and again after it lands, and offers the
reader a way out afterwards. The guide page gains one clear inactive state — "photos are no longer
needed" — that both branches render, with the reason (approved, or check-in has started) stated.

## Behaviour

| Route | Component | Guard | Data | States | i18n ns |
| --- | --- | --- | --- | --- | --- |
| `/inspection-guide/:apartmentId/:reservationId` | `InspectionGuidePage` → `InspectionGuideFlow` → `GuideReviewScreen` | `public` section; host session **or** `?accessId=` | unchanged (reservation, shots, apartment, assets, referencePhotos, reservationPhotos) | loading · notFound/invalidLink · **inactive** · notStarted · tooEarly · flow | `host`, `assets` |

No route, param, query key or generated-client change. The route entry in
`src/lib/router/routes/public.ts` is untouched.

### The four guide states

The page's state is `getProofWindowState(reservation, now)` — one computation, unchanged
(58/invariant 10). `isProofWindowInactive(state)` splits it into two refusals:

| Photos stored? | State | What renders |
| --- | --- | --- |
| either | `OPEN` | the flow (empty guide, or a prepopulated one) |
| either | `EXPIRED` or `APPROVED` | **inactive view**: "Photos are no longer needed" + the reason |
| either | `NOT_STARTED`, `TOO_EARLY` | host: the existing "cannot be taken right now" refusal, unchanged. link holder: **the flow**, unchanged |

The "already photos?" axis is **not observable in the inactive view**. The requirement is "we just
show a message", so one message covers both, and the two *reasons* (approved / check-in started)
are what the reader is told. This is the resolution of a contradiction inside the source document —
see the decisions file's §Contradiction.

The inactive view renders on **both** branches. The guest branch gains the gate it has never had;
the host branch keeps the gate it has and gets the new copy. The guest gate covers the two inactive
states **only**: the window's opening bound is frontend-only — the backend closes submissions at
check-in and at approval and nowhere else — so refusing an "early" link holder would block a submit
the server accepts (D35).

### The review frame

`GuideReviewScreen` is the flow's only submit surface (58/D16), rendered when
`viewedIndex === confirmationIndex(shots)`. It renders, in order:

1. Title — `assets:shotGuide.review.title`.
2. One instruction line — `assets:shotGuide.review.instructions` (quality + instructions per shot).
3. The **dirty indicator**, one of:
   - `review.unchanged` when `dirtyCount === 0` and the session has not submitted — "nothing has
     changed yet", which is *why* Submit is disabled;
   - `review.retakeOnly` with `{{count}}` and `{{total}}` when `0 < dirtyCount < totalCount`;
   - nothing when every shot is dirty (the whole set is new; the instruction line covers it).
4. `review.submitted` when the session has submitted successfully.
5. Submit — `review.submit`, labelled `assets:shotGuide.actions.uploading` while pending.
6. **Leave this page** — `review.leave`, rendered only after a successful submit.

### Submit enabled-ness

Submit is disabled while `isSubmitting || !hasPendingChanges(shots)`. It therefore starts disabled
on a prepopulated guide, enables on the first retake, and **disables again after a successful
submit** — `markClean()` clears every `rawFile`, the same session marker `isDirty` reads
(58/D43). `submitInspectionPhotos` already filters on `isDirty`, so "the same photos cannot be sent
twice" holds at three levels: the button, the filter, and the backend (a re-sent identical
`uploadedKey` is explicitly not superseded, `apartments.service.ts`).

### Leaving

The leave button navigates to `withLang(buildPath(appPaths.root), i18n.language)` — the public home
page, for both branches. The host branch keeps its "Back to reservation" link.

## Data

None. Every field is already on the wire:

| Fact | Already available as |
| --- | --- |
| the collection is locked | `ReservationWithInspection.photosApproved: boolean` (58/D6, 58/D8) |
| the effective check-in | `checkInDatetime` / `alternativeCheckInDatetime` via `getProofWindowState` |
| a shot's stored photo | `GET /reservations/{id}/photos` → `prepopulateShots` |
| the window is closed server-side | `409 PROOF_WINDOW_CLOSED` (check-in passed) and `409 PHOTOS_LOCKED` (approved) |

No migration, no regenerated client, no `src/api/generated/` edit.

## Invariants this feature must not break

The skill's nine, plus:

10. **`getProofWindowState` is still the only computation of "may this reader take shots."**
    `isProofWindowInactive` reads its *output*; it does not re-derive a date. (58/invariant 10.)
11. **A guest never reaches `withAuth()`.** The new guest gate reads `guestReservation.data`, which
    the guest branch already fetched through `publicApi()`. No new read on either branch.
12. **`photosApproved`, never `status`, decides "approved."** (58/invariant 12.)
13. **`en ⊆ <locale>` for every key, and every value genuinely translated.** The `localeIntegrity`
    ratchet (de 57 / tr 39 / sr-Latn 40, `src/lib/__checks__/localeIntegrity.test.ts:51–53`) may
    only fall, or rise by at most +1 per locale caused by a key this feature adds. All the new copy
    is ordinary vocabulary, so the expected raise is **0**.
14. **One empty list per read.** `NO_PHOTOS` in the page stays the only `?? []` for photos.
15. **No deletion lands before its reader is gone.** Copy is split by reader (D37): p1 adds, p3 and
    p4 stop rendering, p5 deletes. `review.retakeOnly` gains `{{total}}` in p5, which is where its
    call site — `GuideReviewScreen`'s indicator line, rewritten in p3 — is already supplying both
    values.

## Out of scope

- **No backend change.** No new endpoint, error code, contract, guard or migration. In particular
  no server-side "duplicate photo" refusal: the frontend guard plus
  `syncUploadedPhotos`'s existing replace-in-place semantics close the requirement.
- **No change to the capture steps, the strip, or `ShotStepPanel`** beyond the single
  `shotGuide.review.checklist` value correction (see decisions D7).
- **No change to `ShotStudioFlow`, `ShotStudioModal`, the incident field page, or the reservation
  page's proof section.**
- **No new guide route, no change to the route tables or `src/App.tsx`.**
- **No countdown, no approval state, and no check-in information on the review frame.** Under
  requirement 2's rule the frame is unreachable when either fact is true — see §Contradiction.
- **No "leave without submitting" button.** After a successful submit only; before it, the existing
  exit guard (`LeaveGuideDialog`) is the mechanism.
- **No un-approve, no per-shot approve.**

## Definition of done

- `npm run gate` green, with more test files and more tests than the 78 / 759 + 1 skipped baseline.
- Every new and changed key present and genuinely translated in all four locales; ratchet raise 0.
- `node scripts/plan-budget.mjs docs/inspection-guide-finish/*.md` exits 0.
- No `src/api/generated/` edit, no `VITE_` var added, no scratch files.
- Docs committed separately from code.

## Open questions

None. Every ambiguity found during planning is a row in the decisions file.
