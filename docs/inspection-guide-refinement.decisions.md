# Inspection guide refinement — decisions

Feature `feature/58_inspection-guide-refinement`, both repos. Every row is **closed**: the executor
makes no choice the plan does not already make. Spec:
[`inspection-guide-refinement.md`](./inspection-guide-refinement.md).

Statuses: `approved` (operator answered in the kickoff interview) · `locked` (planner's
recommendation, approved with the table). Nothing here says "decide later".

---

## Process and scope

| ID | Decision | Rationale | Status |
| --- | --- | --- | --- |
| D1 | Feature id `58`. Spec `docs/inspection-guide-refinement.md`, decisions `docs/inspection-guide-refinement.decisions.md`, plan `docs/inspection-guide-refinement/p<N>.md`. | Matches the operator's own filename and the homepage-refinement layout. Rejected: a `-spec` suffix, which no other feature here uses. | approved |
| D2 | Two branches, both `feature/58_inspection-guide-refinement`. In `covera` the branch already exists. In `covera-hono` it is cut from `origin/develop` (`7b21388`), **not** from the local `feature/57_dev-environment-setup`, which carries uncommitted doc edits. | `origin/develop` is where 57 actually landed (PR #63); the local branch is a stale pre-merge copy with a dirty tree. Branching from it would drag unrelated doc edits into this feature's diff. | approved |
| D3 | Backend phases execute first. The frontend client is regenerated with `npm run api:generate` pointed at a **locally running** `covera-hono` (`npm run dev`, `http://localhost:3000/openapi.json`), not at deployed dev. | Operator's answer. Avoids a merge-and-deploy round trip per contract change; the local server serves the same document. | approved |
| D4 | One commit per phase per repo, at the phase boundary, after that repo's gate is green. Docs commits separate from code commits. | The skill's protocol; neither repo has hooks or CI, so this is convention, not enforcement. | locked |
| D5 | `docs/inspection-guide-refinement.md` keeps the operator's five requirements verbatim as an appendix, below the spec body. | The operator wrote that file; rewriting it must not destroy their input. | locked |

## Backend — the approval column

| ID | Decision | Rationale | Status |
| --- | --- | --- | --- |
| D6 | `reservations.photos_approved boolean not null default false` → `photosApproved`. Migration generated with `npm run db:generate` (expect `0018_*.sql`); never hand-written. | The operator's own suggested name. A boolean is enough — the lock is one-way (D7). | approved |
| D7 | The lock is **one-way**. No un-approve endpoint, no `photos_approved_at` column, no approval actor column. | Operator's answer. Every one of those is a state the retake window and the guide page would then have to handle. | approved |
| D8 | `photosApproved` reaches the generated `Reservation` / `ReservationWithInspection` automatically, through `createSelectSchema(reservations)`. No contract edit for the field itself. | `ReservationSchema` is derived from the table, so the column is the whole change. Adding it by hand to the contract would let the two drift. | locked |
| D9 | The `ReservationWithInspection` TS type gains `photosApproved: boolean`; `ProofWindowSubject` in `proofWindow.ts` gains `photosApproved?: boolean \| null`. | The helper is structurally typed and is passed both a `ReservationWithInspection` and a `ReservationRow`; optional keeps both satisfiable. | locked |

## Backend — approve endpoint

| ID | Decision | Rationale | Status |
| --- | --- | --- | --- |
| D10 | `POST /reservations/{id}/photos/approve`. No request body. Returns the updated `Reservation`. | A verb on the resource that changes; a body would carry nothing. | locked |
| D11 | Guard: `authGuard` + `rolesGuard(["admin", "host"])`, then `resolveOwnedReservation` (which already allows admin). **Not** token-enabled — no `?accessId=`. | The lock is the host's act. A photographer holding a link must not be able to approve their own work, and the guard's either-or rule makes "additive" impossible by construction. | locked |
| D12 | Approve sets `photos_approved = true`, `status = 'COVERED'` **and** `hasPhotoProof = true` in one write. | Operator's answer, plus the third field: `POST /inspections` refuses with `INSPECTION_NO_PHOTO_PROOF` unless `hasPhotoProof` is set, and `CreateReservation` takes the two fields independently — so a `COVERED` row without it is a state the code already calls out as reachable-but-inconsistent. Setting it here closes that hole at the one place all the photos are known to exist. | approved |
| D13 | Refused unless **every** shot of the apartment has an active `checkin_state` image for this reservation → `409 PHOTOS_INCOMPLETE`, `details` naming the shot ids that are missing. | The operator's "host can lock only if there are all needed photos submitted". Naming the shots makes the refusal actionable. | approved |
| D14 | Refused when `now >= effective check-in` → `409 APPROVAL_WINDOW_CLOSED`. | Operator's answer ("approve only before check-in"). Accepted consequence, stated in the spec: a stay whose check-in passed unapproved stays `PENDING_PROOF` forever. | approved |
| D15 | Already approved → **`200` with the current reservation**, not a `409`. | A double-tap or a retried request must not read as a failure. The write is idempotent, so the response says so. | locked |
| D16 | Two new error codes in `reservations.errors.ts`, both added to the route's `errorResponses(...)`. | The repo's one-envelope rule; the gate greps for hand-built failures. | locked |

## Backend — the submit path

| ID | Decision | Rationale | Status |
| --- | --- | --- | --- |
| D17 | `ProofCompletionSchema` **drops** `status`, keeping `hasPhotoProof` alone. Its message is updated to match. | Requirement 5: "do not automatically set the status on photo submits". Today a link holder can write `COVERED` through this schema, which would bypass the lock entirely. | approved |
| D18 | `syncUploadedPhotos` refuses when `photosApproved` → `409 PHOTOS_LOCKED`, and when `now >= effective check-in` → `409 PROOF_WINDOW_CLOSED`. Both checked **before any write**. | The frontend hiding the camera is not enforcement. The check-in bound is the same instant `proofWindow` uses (D22), so the two surfaces cannot disagree. | locked |
| D19 | A retake **updates the existing `(reservationId, shotId)` row in place** — `storageKey`, `uploadedAt = now`, `status = 'active'`, `deletedAt = null` — and inserts only when no row exists. No soft-deleted rows accumulate. | Operator's answer. Leaves exactly one row per shot (spec invariant 14) and matches "update the storage_key in the apartment_images table" literally. Rejected: keep soft-delete + insert, which accumulates rows pointing at objects that no longer exist. | approved |
| D20 | The keys being replaced are read **inside** the transaction, and their R2 objects are deleted with `DeleteObjectCommand` **after** the transaction commits. | R2 has no transaction. Deleting before commit loses the photo if the DB rolls back; deleting after means a crash leaves an orphan object, which is the cheaper failure. | locked |
| D21 | An R2 delete failure is caught and logged, never thrown. | The DB row is the source of truth and has already been updated. Failing the request would tell the cleaner their retake did not save when it did. | locked |
| D22 | A confirm batch may name any subset of the apartment's shots; unnamed shots are untouched. `MAX_PHOTOS_PER_RESERVATION` continues to cap the batch size. | This is what makes "send only the four retaken ones" work, and it is already the shape of the existing query (`inArray(shotId, targetShotIds)`). | locked |
| D57 | `syncUploadedPhotos` now asserts that every named `shotId` belongs to the apartment in the path, refusing with `400 APARTMENT_SHOT_NOT_FOUND` otherwise. | The route's ownership check proves the caller owns the apartment **in the URL**, not that the shot ids in the body belong to it. Before this the query filtered on `shotId` alone, so a caller could write a row whose `apartmentId` and `shotId` disagree. This is a hole in the method being rewritten anyway, and leaving a known one inside a rewrite is worse than adding four lines. | locked |

## Backend — reference photos

| ID | Decision | Rationale | Status |
| --- | --- | --- | --- |
| D23 | `GET /reservations/{id}/reference-photos` returns **all** shots in one call: `{ photos: [{ shotId, storageKey, downloadUrl }] }`. | One request per page instead of one per shot — twelve shots would otherwise be twelve round trips on a phone on site. | locked |
| D24 | "Previous stay" = the most recent reservation at the same apartment whose **effective check-out precedes this reservation's effective check-in**, and which has at least one active `checkin_state` image. | Exactly the predicate `incidents.service.getBaselinePhotos` already uses for the field page's baseline overlay. It is lifted into a shared helper rather than copied — the repo has been burned by two copies of a photo mapper. | locked |
| D25 | The photo for a shot = the **newest** active `checkin_state` image of the shot with the same `shotId` in that previous stay. A shot with no match is simply **absent** from the array. | `shotId` is stable across stays (the apartment's shots are configuration, not per-reservation rows), so matching on it is the honest join. Absent-rather-than-null keeps the client's empty branch trivial. | locked |
| D26 | URLs are signed `GetObjectCommand` URLs, `expiresIn: 300`. | Same as `getBaselinePhotos`. A signed URL is what lets the anonymous link holder render the image without bucket credentials. | locked |
| D27 | Guard: `specialAccessGuard({ scope: "inspection_proof", bind: { kind: "reservationParam", param: "id" }, roles: ["admin", "host"] })`. | `reservationParam` narrows the grant to this stay; `apartmentParam` would let a link for one stay read another's reference photos in the same apartment — the exact hole `targetMatches` exists to close. | locked |

## Frontend — the window helper

| ID | Decision | Rationale | Status |
| --- | --- | --- | --- |
| D28 | `ProofWindowStateName` gains `"APPROVED"` and **loses** `"ALREADY_SUBMITTED"`. The `hasSubmittedProofs` field becomes `isApproved`, computed from `photosApproved` alone — **never** from `status`. | "Submitted" and "approved" stop being the same event. Reading `status === "COVERED"` would be a second source of truth for a fact the column owns (spec invariant 12). | approved |
| D29 | `windowEndTime` becomes the effective check-in. `PROOF_WINDOW_GRACE_MS` is deleted, and `canTakeShots` stays `state === "OPEN"`. | Operator's answer: retakes run "until the start (checkin time)". Keeping a 1h grace would contradict the doc and would also let a retake land after the host's own approval deadline (D14). | approved |
| D30 | `proofWindow.test.ts` is **rewritten**, not patched: the `ALREADY_SUBMITTED` cases become `APPROVED` cases and the `+1h` boundary cases move to the check-in instant. | The helper is the feature's core arithmetic; a test that still asserts the old boundary is worse than no test. | locked |
| D31 | `proofStatusCopy` gains an `APPROVED` branch (success tone) and loses its `ALREADY_SUBMITTED` branch. `reservationPage.proof.status.submitted` is **renamed** to `...approved` in all four locales. | One branch per state; leaving the old key would be an orphan the locale checks do not catch. | locked |
| D32 | `actionWindows`'s `pastCheckInGrace` and `reservationActions`' `isCovered` logic are **untouched**. Only their `getProofWindowState` input changes. | Those govern the *inspection* action, a different window with its own rule. Editing them is out of scope and would change a shipped behaviour nobody asked about. | locked |

## Frontend — the guide page

| ID | Decision | Rationale | Status |
| --- | --- | --- | --- |
| D33 | The title key `inspectionGuidePage.title` is kept with a new value (`"Photos"`). The subtitle keeps `inspectionGuidePage.subtitle` but interpolates `{{apartmentName}}` instead of `{{guestName}}`. | Requirement 3. Reusing the keys keeps the loading/error branches — which also render the title — consistent for free. | locked |
| D34 | The guest branch's two `SectionCard`s (the shot list titled `assets:shotGuide.strip.ariaLabel`, and the before-photos gallery) are **deleted**. The host branch never had them. | Requirement 1 and 2: "remove the existing sections below the controls"; the unified card replaces them. | approved |
| D35 | The `PhotoStrip` stays, as navigation. Only its aria-label copy is revisited if it collides with the new card's headings. | Requirement 1 asks to remove what is *below* the controls; the strip is above them and is the only way to move between shots. Removing it would make a 12-shot stay unnavigable. | locked |
| D36 | Apartment name: host branch `useApartment(apartmentId)`; guest branch a **new** `fetchApartmentWithAccess` in `src/lib/api/specialAccess.ts`. | `GET /apartments/{id}` already mounts `specialAccessGuard` with no roles, so it accepts `?accessId=` today — only the fetcher is missing. | locked |
| D58 | The subtitle is **omitted** (the prop is `undefined`), not blanked, when the apartment name is not available; and the guest branch's loading gate covers the apartment read. | A missing name must not cost the reader the page, and an empty subtitle renders as a gap under the title. The guest branch waits for it because on that branch the name is the only thing identifying whose photos these are; the host branch already knows, so it renders and the subtitle fills in. | locked |
| D37 | "Required content" assets come from the **shots** read (`ApartmentShot.assetIds`) joined against the apartment's asset list — host `useAssets(apartmentId)`, guest the existing `fetchAssetsWithAccess`. | The reservation-photos read returns only *photographed* shots (`getProofPhotos` filters), so it cannot answer "what must be in this photo" for a shot not yet taken. | locked |
| D38 | The join is a new pure helper `shotRequiredAssets(shot, assets)` in `src/lib/helpers/shotAssets.ts`, returning the active assets in the shot's `assetIds`, in the shot's own order. | Pure logic gets a test (the skill's test rule); two call sites (host and guest) must not each write their own filter. | locked |
| D39 | "Previous reference photo" is read by a new query module `src/lib/api/queries/referencePhotos.ts` (`useReferencePhotos(reservationId)`), registered as `QUERY_ACTIONS.RESERVATIONS_GET_REFERENCE_PHOTOS`, plus `fetchReferencePhotosWithAccess` for the guest branch. | Invariant 5: query keys come from the registry. The guest branch cannot use the authed hook (invariant 11). | locked |
| D40 | The reference photo is rendered with the returned `downloadUrl` **as-is**, never prefixed with `VITE_R2_IMAGE_URL`. | It is already a signed absolute URL. The field page documents this exact trap (`FieldBaselineReference.tsx`). | locked |
| D41 | The shot-type explanation is new copy under `assets:shotGuide.typeExplanations.<SHOT_TYPE>` — one line each for `SWEEP_ONLY`, `CLOSEUP`, `FUNCTIONAL_ACTION`. | Requirement 1: "we have closeup and wide shot label and then we should have instructional explanation of this label". Keyed by the enum value, so a new shot type is a compile-visible gap. | approved |
| D42 | The card's section headings and the "How to approach this photo" sub-heading are new keys under `assets:shotGuide.card.*`. | Namespaced to the component that renders them; the guide already uses the `assets` namespace for `shotGuide.*`. | locked |

## Frontend — the retake loop

| ID | Decision | Rationale | Status |
| --- | --- | --- | --- |
| D43 | A shot is **dirty** exactly when it carries a `rawFile`. Named once as `isDirty(shot)` in `guideFlow.ts`; `submitInspectionPhotos` filters on it. | Prepulated shots carry a `capturedImageUrl` and no `rawFile`, so "send only the retaken ones" falls out of one named predicate instead of a second flag that can desync from the file. | approved |
| D44 | Prepopulation maps the reservation-photos read onto the shots by `shotId`, setting `capturedImageUrl = ${VITE_R2_IMAGE_URL}/${storageKey}` from the shot's newest active `checkin_state` image. | The read is already on the page (it fed the deleted gallery), so this costs no new request. The URL pattern is `RoomPhotoItem`'s, which is how every other stored photo is rendered. | locked |
| D45 | `useCapturedShots` is unchanged in shape; seeding happens in the page via `initialShots`. | The hook already takes `initialShots` and `capture` already replaces in place — prepopulation is a change to what the page passes, not to the hook. | locked |
| D46 | `submitInspectionPhotos` stops sending `status`; its `patchReservationsById` call sends `hasPhotoProof: true` alone. | D17. Sending `COVERED` would now be a `400` from the access-link path and a silent lock bypass on the session path. | approved |
| D47 | After a successful submit the guide page **stays** and re-reads (the existing guest behaviour), for the host too. | The host used to navigate to the reservation page. Staying is what makes "submit, then spot a bad photo, then retake it" possible without losing the URL. | locked |
| D48 | The review screen reports how many photos **will be uploaded** when some are already stored. | A cleaner who retook four of twelve must not read "You have taken all 12 photos" and wonder what the Submit button is about to do. | locked |

## Frontend — the approve control

| ID | Decision | Rationale | Status |
| --- | --- | --- | --- |
| D49 | The button lives in `ReservationProofSection`, as an `ActionButton` beside the existing two, and opens a confirmation `Modal` before mutating. | Requirement 5. The lock is irreversible (D7), so one confirming click is the least a one-way action deserves. | locked |
| D50 | The button is disabled unless every shot has an active photo, and after check-in. The section states which condition failed, reusing the existing body line rather than adding a second one. | The section's existing contract is that it *holds still* and explains why a control is disabled; a second explanation would contradict the first. | locked |
| D51 | The mutation invalidates `RESERVATIONS_GET_ID` and `RESERVATIONS_GET_BY_APARTMENT` for this reservation. | The status chip in the table and the section's own chip both read those. Invariant 7. | locked |
| D52 | New copy: `reservationPage.proof.approve`, `...approveConfirmTitle`, `...approveConfirmBody`, `...approveConfirm`, `...approveCancel`, `...approveIncomplete`, `...approvedNotice` in the `host` namespace. | Every user-facing string goes through `t()` in all four locales (invariant 13). | locked |

## Tests

| ID | Decision | Rationale | Status |
| --- | --- | --- | --- |
| D53 | **Every phase has a test step.** No phase opts out. | Six of the eight phases carry pure logic (a window, a join, a predicate, a service rule); the two that are mostly surface (the page shell, the approve button) still change what an existing test asserts, so they must update it. | locked |
| D54 | Frontend tests live beside the module (`*.test.ts(x)`); backend route tests follow `reservations.test.ts`'s `createTestApp` + `vi.mock(service)` pattern, and service tests follow `reservations.service.test.ts`. | The repo's conventions; naming the analogue in each step is what stops the executor inventing a harness. | locked |
| D55 | The `localeIntegrity` ratchet (de 57 / tr 39 / sr-Latn 40) may rise by at most **+1 per locale**, only from a key this feature adds, which the phase report must name. Anything larger is a halt. | Carried forward from homepage-refinement's D29. The new copy is all real vocabulary, so the expected raise is **0**. | locked |
| D56 | Every phase that touches `en/<ns>.json` touches **all four** locales in the same phase, translating as it goes. | `localeParity.test.ts` asserts `en ⊆ <locale>`, so a deferred translation phase turns the gate red the moment the English key lands. This is not a style choice — it is what keeps the gate green at every phase boundary. | locked |

## Rejected alternatives worth recording

- **Storing approval as a `status` value** (e.g. a new `APPROVED` status) rather than a column: rejected
  because `status` already means "where is this stay in its resolution lifecycle" and has five values
  the table, the chip and `proofStatusCopy` all branch on. A sixth would collide with `COVERED`,
  which the lock is supposed to *produce*.
- **Per-shot approve/reject** so a host could accept 8 and reject 4: rejected as out of scope — the
  operator asked for one lock, and per-shot decisions need a reason, a notification and an un-lock.
- **Letting the access link approve**, so the photographer could finish the job alone: rejected — it
  makes the lock self-certifying, which is the one thing it exists to prevent.
- **A `reference-photos` route on the apartment** (`/apartments/{id}/reference-photos?reservationId=`)
  instead of on the reservation: rejected — the "previous stay" is defined relative to *this*
  reservation's check-in, so the reservation is the honest subject, and `reservationParam` binding
  gives the guard a tighter match for free (D27).
