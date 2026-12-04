# What was missed — pre-launch follow-up · spec

**What is true after this lands:** the five items in `docs/what-was-missed-prelaunch.md` are
implemented, the claim's evidence archive contains the BEFORE photos as well as the AFTER ones, each
damage item offers four labelled photo slots, and the share surfaces use one working language
control instead of three broken copies of it.

Source of intent: `docs/what-was-missed-prelaunch.md` (the operator's own five-item list, left
untouched). This is a follow-up to `docs/pre-launch-prep/` (feature/48); it repairs and completes
surfaces that plan introduced.

Repos: `covera` (frontend, phases 2–7) and `covera-hono` (backend, phase 1).

## Intent

1. **The guest message does not follow its own language control.** On
   `/host/apartments/:id/reservations/:id`, changing the message language adds `?lang=` to the link
   but leaves the text in the host's language. Root cause verified, not guessed — see §Data.
2. **The language control is the wrong shape for these two places.** Inside the Guest inspection and
   Access links cards it carries a floating in-field label and a 56px field height, next to buttons
   that are 30px. It should read as one more control in the row, with its label outside it.
3. **The claim proofs page has no room for extra photos.** One capture control per required view and
   nothing else, so a host with more than one angle of the same damage has nowhere to put it.
4. **The evidence archive is missing every BEFORE photo.** It downloads the AFTER (damage) photos
   only. A host handing AirCover a pre/post record gets half of it.
5. **The Access links card is a list where the reservation page needs one link** — and on mobile the
   row it builds wraps badly: a flexible-width input with a chip and buttons beside it.

## Behaviour after this lands

| Surface | Component | Guard | Data | States | i18n |
| --- | --- | --- | --- | --- | --- |
| `/host/apartments/:id/reservations/:id` — Guest inspection | `GuestInspectionSection` | route `canOpenHost` | `reservation.inspection` (read on the page) | button / message absent until `inspection` | `host` |
| same — Access links | `ReservationLinksSection` | route `canOpenHost` | `useSpecialAccessList(reservationId)` | loading / error / no grant / one grant | `host` |
| `/host/apartments/:id/reservations/:id` popover | `ReservationActionsMenu` → `GuestInspectionMessage` | row rule `copyMessage` | `reservation.inspection` (on every row) | message / `noInspection` | `host` |
| `/host/incidents/:incidentId/proofs` | `IncidentProofsPage` → `IncidentItemEvidence` | host session, or `?accessId=` | `useIncident` / `useIncidentWithAccess`, `useReservationPhotos(WithAccess)` | claim loading / invalid link / not found / no items / per-item slots | `host` |
| `/host/incidents/:incidentId` | `IncidentPage` → `ClaimEvidenceExport` | route `canOpenHost` | the claim the page already holds | enabled once the claim is ready to file | `host` |
| `GET /incidents/{id}/evidence/archive` | `incidentsService.evidenceArchive` | `authGuard`, `rolesGuard(["host"])` | `claim_evidence` **+ `apartment_images`** | zip of pre and post entries | — |

## Data

**Verified facts this plan depends on. Two of them were checked by running code, not by reading it.**

1. **Item 1's root cause.** `GuestInspectionSection` renders
   `t("guestInspectionMessage.messageTemplate", { …, lng: guestLang })`, and `lng` *is* honoured —
   trial-checked against the installed i18next 25.10.10. The defect is that **the target language's
   `host` namespace is not loaded**: `i18n.tsx` has no `react: { useSuspense: false }`, and every
   component's `lng` option is passed as `getFixedT(null, "host")` (language `null`), so
   `react-i18next`'s `useTranslation` asks `hasLoadedNamespace("host")` about the *current UI*
   language only. With `en` loaded and `de` selected the template resolves through `fallbackLng` and
   the checked-in English text is returned. Trial output, verbatim: `lng:'de'` → `"Hi Ana! We want
   your stay to be…"`; after `addResourceBundle("de", …)` → `"Hallo Ana! …"`.
2. **covera-hono needs no schema change for item 3.** `MAX_ITEM_PHOTOS = 4`
   (`incidents.service.ts:89`) is enforced across all photo types per item, there is no cap per
   `evidenceType` and no unique index on `(incident_item_id, evidence_type)`, so two photos of one
   type are already legal. `PHOTO_EVIDENCE_FOR_TYPE` is `damage: [wide, closeup]`,
   `theft: [empty_space]`, and the required count is **advisory** — the API enforces no floor.
   There is no generic "additional" evidence type; extras must reuse an existing one.
3. **Item 4 is backend-only on the read side.** `evidenceArchive`
   (`incidents.service.ts:1640-1708`) is built exclusively from `claim_evidence` rows via
   `getById`; it never reads `apartment_images`. The FE already downloads whatever the zip contains
   (`incidentEvidenceDownload.ts`), so it needs no change for the pre photos themselves.
4. **`archiveFileName` already has an unreachable `_pre` branch** (`incidents.service.ts:143-168`).
   Every one of the seven enum values maps to `post` or `doc`, so no `claim_evidence` row can
   produce `_pre` today. The naming shape and `uniqueFileName` de-dup are already there.
5. **The before photos already have a service read.** `reservationsService.getProofPhotos(db, id)`
   (`reservations.service.ts:119-153`) returns the stay's images with `storageKey` and `type`,
   filtered `status === "active" && !deletedAt`; `checkin_state` is the before photo's type
   (`apartment-images.ts:9`). R2 bytes are read with `GetObjectCommand` +
   `Body.transformToByteArray()` (`incidents.service.ts:1673-1694`).
6. **The grant list arrives newest-first.** `listByReservation` ends `.orderBy(desc(createdAt))`
   (`special_access.service.ts:220`). The FE will still select the newest explicitly rather than
   depend on it (D14).
7. **`LanguageSelect` is a thin wrapper** over `formItems/Select` (3 call sites) and the floated
   label + `min-h-[56px]` is `Select`'s own behaviour whenever a `label` is passed.

No new generated-client surface is required. `src/api/generated/` is not touched by any phase.

## Invariants this feature must not break

Beyond the repo's standing invariants (`docs/pre-launch-prep/00-index.md`):

9. **The guest message's text and its URL are one language.** The `?lang=` in the copied link and
   the language of the copied text are derived from the same value, and both change when the control
   changes. This is what item 1 reports as broken; it must hold on both surfaces.
10. **The copied message is the rendered message.** Whatever the textarea shows is what the copy
    control writes — no second translation call at copy time.
11. **Four slots per item, never five.** The slot list is bounded by the backend's
    `MAX_ITEM_PHOTOS = 4`. A fifth photo is refused by the API; the UI must not offer the control.
12. **The archive's bytes are untouched.** No decode, resize or re-encode; store method only, so
    EXIF survives. Adding the pre photos must not change how the post bytes are written.
13. **No hand-edited `src/api/generated/`; no hardcoded user-facing string; every new key present in
    all four locales** (`en`, `de`, `tr`, `sr-Latn`), hand-authored — see D20.

## Out of scope

- Any change to the `Reservation`, `Incident` or `Apartment` API contract beyond the one additive
  field in D11.
- The field/cleaner surface (`FieldIncidentPage`, `POST /field/ingest/{token}/submit`), which keeps
  its one-required-photo rule. Only the host's proofs page gains slots.
- Documents (receipts, invoices, the police report). The slots are for photos.
- Adding an `additional_photo` evidence type. Decided against — extras reuse the required type (D6).
- Reassignment of which stored photo is "the required one" after a delete (see D7's caveat).
- The `sr-Latn` locale corruption recorded in `docs/locale-integrity/` — already fixed and committed
  in `7fbbd28`; verified clean on 2026-12-04.

## Open questions

None. Every choice this spec leaves implicit is closed in `what-was-missed-prelaunch.decisions.md`.
