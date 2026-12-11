# Inspection guide refinement — spec

Feature: `feature/58_inspection-guide-refinement` (both repos). Spec owner: operator.
Decisions: [`inspection-guide-refinement.decisions.md`](./inspection-guide-refinement.decisions.md).
Plan: [`inspection-guide-refinement/00-index.md`](./inspection-guide-refinement/00-index.md).

The operator's original request is reproduced verbatim in §Appendix. Where this spec and that
list disagree, this spec is the resolution and the decisions file names the decision.

---

## Intent

The pre-reservation photo flow works but teaches nothing at the moment of capture. A cleaner
standing in a room has to remember what a "Close-up" is, which assets must be legible in the
frame, and what the shot looked like last stay — none of which the page tells them. This feature
puts all three **inside the shot card**, in the place the photo is actually taken, and applies
that same card to the host and to the person holding an access link.

It also fixes the flow's two dead ends. Today a photo can only be taken once: the guide refuses to
reopen once `hasPhotoProof` is set, so a bad photo means a permanently bad proof set. And
"submitted" and "correct" are the same event, so nothing records that a human looked at the photos
and accepted them. This feature separates the two: photos stay retakeable until the reservation's
check-in, and the host ends the collection explicitly with **Approve Photos**, which is the only
thing that can move a reservation to `COVERED`.

## Behaviour

| Route | Component | Guard | Data | States | i18n ns |
| --- | --- | --- | --- | --- | --- |
| `/inspection-guide/:apartmentId/:reservationId` | `InspectionGuidePage` → `InspectionGuideFlow` → `ShotStepPanel` | `public` section; host session **or** `?accessId=` (D38) | `useReservation`/`useShots`/`useApartment` (host) or the three access-aware fetchers (guest); new `reference-photos` read | loading · notFound · invalidLink · locked · expired · notStarted · tooEarly · flow | `host`, `assets` |
| `/host/apartments/:apartmentId/reservations/:reservationId` | `ReservationPage` → `ReservationProofSection` | `host` section, `canOpenHost` | `useReservationPhotos`; new approve mutation | loading · error · empty · photos present · approved | `host` |

Both guide readers render **the same card**. The only difference between the two branches is the
introductory line already present (`inspectionGuidePage.guest.canSubmit`).

### The shot card

Top to bottom, inside one card per shot (D-layout, operator-approved):

1. **Header** — room, shot type chip, progress bar. Unchanged.
2. **Preview** — the captured image, or the empty-camera placeholder. Unchanged.
3. **Camera control + Next** — unchanged, and still adjacent, so the action stays where the thumb is.
4. **Shooting instructions** — headed "Follow these instructions", then one sentence naming the
   shot type and its meaning (`This is a close-up photo, which means…`), then the shot's own
   `instructions`. The shot type is not a label of its own here; the chip in the header carries it.
5. **Required content** — "Assets that must be clearly visible", then the **type** of each of the
   shot's linked assets, translated through `asset_types.<code>` exactly as `ShotStudioFlow`
   renders the same list. Asset *names* are not shown.
6. **Previous reference photo** — "Here is how this photo was taken previously", with the signed
   image from the most recent earlier stay at this apartment that has a photo for this shot.

### The retake loop

- Entering the page after a submit **prepopulates** every already-captured shot with its stored
  photo, so the reader sees the real proof set rather than twelve blanks.
- A shot the reader re-shoots is **dirty**. Submit sends **only the dirty shots** (D-retake-payload).
- The backend accepts a partial batch and replaces exactly the shots it names, in place: the
  `apartment_images` row for `(reservationId, shotId)` takes the new `storage_key`, and the object
  it used to point at is **deleted from R2** (D-retake-cleanup).
- Photos may be taken and retaken while `now ∈ [windowStart, checkIn)` **and** the reservation is
  not approved. `hasPhotoProof` no longer closes the window (D-window).
- Submitting **no longer sets `COVERED`**. It records `hasPhotoProof: true` and nothing else.

### The approval lock

- `reservations.photos_approved boolean not null default false`.
- `POST /reservations/{id}/photos/approve` sets `photos_approved = true` **and**
  `status = 'COVERED'` in one write. It is refused unless every one of the apartment's shots has
  an active photo for this reservation, and refused after the effective check-in (D-approve-timing).
- The lock is **one-way**. There is no un-approve.
- The host surface is a button in the reservation page's Proof section; it is disabled while the
  collection is incomplete and reports why.

## Data

Generated client (`src/api/generated/`, regenerated — never hand-edited):

| Change | Shape |
| --- | --- |
| `Reservation` / `ReservationWithInspection` | `+ photosApproved: boolean` |
| `POST /reservations/{id}/photos/approve` (new) | no body → `Reservation` |
| `GET /reservations/{id}/reference-photos` (new) | → `{ photos: [{ shotId, storageKey, downloadUrl }] }` |
| `PATCH /reservations/{id}` via `?accessId=` | `ProofCompletionSchema` **loses** `status`; keeps `hasPhotoProof` |

`reference-photos` is guarded by `specialAccessGuard({ scope: "inspection_proof", bind: { kind:
"reservationParam", param: "id" }, roles: ["admin", "host"] })`, so the link holder reads it with
the same `accessId` they already hold (D-reference-scope).

## Invariants this feature must not break

The skill's nine, plus:

10. **`getProofWindowState` is still the only computation of "may this host take shots."** The
    table menu, the proof section and the guide page must not gain a second one.
11. **A guest never reaches `withAuth()`.** Every read the guide page makes on the `?accessId=`
    branch goes through `publicApi()` (existing invariant, restated because this feature adds reads).
12. **`photosApproved` is read from the reservation, never inferred from `status`.** They are
    written together but `status` has four other values.
13. **`en ⊆ <locale>` for every new key, in all four locales**, and the `localeIntegrity` ratchet
    (de 57 / tr 39 / sr-Latn 40) may only fall, or rise by at most +1 per locale caused by a key
    this feature adds (D29's pre-approval, carried from homepage-refinement).
14. **`apartment_images` has exactly one active row per `(reservationId, shotId)`** after any
    confirm call.

## Out of scope

- **No un-approve, no reject-with-reason, no approval notification.** The lock is one-way.
- **No admin override** of the approval lock, and no change to any `DISPUTED`/`RESOLVED`/`CLOSED`
  transition.
- **No `damage_evidence` work.** That scope exists in the enum and still opens nothing.
- **No change to the inspection action** (`POST /inspections`). It already requires `COVERED` +
  `hasPhotoProof`, which this feature now produces later rather than sooner — that is intended.
- **No change to `POST /apartments/{id}/photos/upload-tokens`.** Only the confirm call changes.
- **No new guide route, and no change to `src/App.tsx` or the route tables.**
- **No redesign of the PhotoStrip navigation** beyond the copy the new card requires.

## Definition of done

Both repos merged with `npm run gate` green, the covera-hono migration generated and applied to
dev, and every new key present and genuinely translated in all four locales.

## Open questions

None. Every ambiguity found during planning is a row in the decisions file.

---

## Appendix — source requirements (operator, verbatim)

> # Purpose
> Use the list of changes below to create an efficient execution plan for making the taking of photos before the reservation starts even more user friendly and better. If you see that plan needs BE changes make sure to look into covera-hono project to see what needs to be done on that side. So treat this plan as full stack plan that will be split in changes on covera and covera-hono side.
>
> # List of changes
>
> 1. Restructure the Pre-Reservation Photo Upload Page Layout - route path: "inspection-guide/:apartmentId/:reservationId"
> 	• Remove the existing sections below the controls that currently explain what each photo is and display the existing gallery/list of photos.
> 	• For each photo slot, organize the UI in the following top-to-bottom order directly below the camera/upload controls, where the open camera and next photo buttons are:
> 		1. Shooting Instructions: Display the specific instructions on how to take the photo from the object delivered to the api. but before this we have closeup and wide shot label and then we should have instructional explanation of this label. Also the sub title of this part should basically say that this is how you need to approach to capturing this photo, small text about this.
> 		2. Required Content: Display what needs to be captured in the photo as far as assets are concerned, so we need to state here, Assets that needs to be clearly visible on this photo and then the list of assets.
> 		3. Previous Reference Photo: Display a helper section showing how this exact shot was taken last time (e.g., "Here is how this photo was taken previously").
> 2. Redesign Individual Shot Cards / Sections - route path: "inspection-guide/:apartmentId/:reservationId"
> 	• Remove the old "Photos to take" and "Previous photos" layout. Replace that area with a unified card/section for each shot containing what is mentioned above, so instructions, required content and previous photo.
> 	• Access Parity: Apply this exact layout and functionality to both the Host view and the Special/Guest Access view without exception. The only difference between the two views should be the introductory message stating that these photos are being taken on behalf of the host.
> 3. Update Page Title and Subtitle - route path: "inspection-guide/:apartmentId/:reservationId"
> 	• Replace the current "Inspection Guide" title.
> 	• Change the main title to "Photos" (or similar) and add a subtitle underneath such as "Collecting pre-reservation photos for [Apartment Name]".
> 4. Enable Retaking and Editing Existing Photos - route path: "inspection-guide/:apartmentId/:reservationId"
> 	• Allow host and cleaners to retake photos on this page until the photo retake is locked or until the start (checkin time) of the reservation.
> 	• Host can lock the retake of the photos with the host photo approval described below in point 5.
> 	• When you access this page after some initial photo upload for that particular reservation, you should see these photos already populated and you could retake the photos.
> 	• We need a mechanism that will track only the photos that were retaken, and then do a little clean up on the BE side. Let me explain. I have a reservation and I need 12 photos to make the reservation covered. Using inspection guide my cleaner takes all 12, and submits them. They are all on the R2 and as well the records in our database but 4 are not good. Then I tell her to go back and retake those 4. She opens the same url and sees all 12 photos, goes on to retake those bad 4. So I wan FE to see which ones are retaken and only send those. But I also want BE to allow only those 4 to be submitted, and do a clean up, remove the replaced resources from R2 and update the storage_key in the apartment_images table.
> 5. Implement Host Photo Approval Flow (UI & Database) - route path: /host/apartments/:apartmentId/reservations/:reservationId
> 	• Database: Add a mechanism connected to the database to track whether the pre-reservation photos for a specific reservation have been approved by the host (e.g., photos_approved boolean or status field).
> 	• UI: In the "Proof" section of the reservation details, add an "Approve Photos" button for the host.
> 	• Locking Logic: So photos can be retaken until this lock is true or until the checkin time of the reservation. Also only, before the reservation check in time only reservations with this lock on can be status covered, so do not automatically set the status on photo submits, but wait for this lock to be clicked and changed from default false to true. So host can lock the photo collection only if there are all needed photos submitted, and reservation can change the status to covered only if host has clicked this lock.
