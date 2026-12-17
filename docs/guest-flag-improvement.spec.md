# Guest flag improvement

Status: APPROVED

Source (operator, untouched): [guest-flag-improvement.md](./guest-flag-improvement.md)

## Intent

A guest opens the host's inspection link, sees a photo of the apartment as it was, and can report a
photo whose contents no longer match what is in front of them. Today that report is a single
irreversible write: the form POSTs, the shot's flag button greys out, and nothing on screen ever
says what was reported, what happens next, or that a mistake is permanent. The host, meanwhile,
never learns that anything was flagged at all.

This feature makes the report visible to both people and makes it undoable exactly once.

- **The guest** sees, under the flagged shot, what they reported and what to do about it — take a
  fresh photo and send it on the booking platform's own chat. The report is not written to the API
  when the form is submitted; it becomes a local, unconfirmed card with **Accept** and **Decline**,
  and only Accept sends it. A saved report shows the same card without the buttons, on every later
  load, for anyone opening the link.
- **The host** sees, in the reservation page's guest-inspection section, every shot the guest
  reported, with the reason and the named items, and can open one report for its photo and the
  guest's own words.

## Behaviour

| # | Route | Component | Guard | Data (query key) | States | i18n ns |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | `/inspection/:id` (shot, no report, window open) | `RoomPhotoItem` | `public` | `useInspection` → `INSPECTION_GET_BY_ID` | flag button offered | `guest` |
| 2 | `/inspection/:id` (shot, report submitted, not accepted) | `FlagNoticeCard` via `RoomPhotoItem` | `public` | local state only — **no request** | pending: boxes + "not saved yet" + Accept/Decline; accepting → buttons disabled | `guest` |
| 3 | `/inspection/:id` (shot, saved report) | `FlagNoticeCard` via `RoomPhotoItem` | `public` | `useInspection` → `INSPECTION_GET_BY_ID` | saved: boxes, no flag button, no buttons | `guest` |
| 4 | `/inspection/:id` (shot, window closed) | `RoomPhotoItem` | `public` | `useInspection` | no flag button, one explanation line | `guest` |
| 5 | `/inspection/:id` (flag form dialog) | `FlagContentForm` in `Modal` | `public` | none (presentational) | validation errors; submit → state 2, never a request | `guest` |
| 6 | `host/apartments/:id/reservations/:reservationId` (guest-inspection section, flags present) | `GuestFlagList` | `canOpenHost` | `useInspection` → `INSPECTION_GET_BY_ID` | one row per flag: shot, items, reason | `host` |
| 7 | same (inspection exists, nothing flagged) | `GuestFlagList` | `canOpenHost` | same | empty state | `host` |
| 8 | same (no inspection yet) | — | `canOpenHost` | — | list absent, section unchanged | `host` |
| 9 | same (one flag opened) | `GuestFlagDetailDialog` | `canOpenHost` | same (already loaded) | photo, reason, details, items, date; no photo when the flag names no shot | `host` |

States 6–9 all sit inside the existing `GuestInspectionSection`, below the guest message.

### What is deliberately NOT a state

The guest's card does **not** read the flag's `status`. The API's `flag_status` enum
(`pending`/`under_review`/`resolved`/`dismissed`) has no writer and no reader on either side, and
this feature adds none — a saved report looks the same whatever the column says (D4).

## Data

Everything this feature needs is already in the committed generated client. **No `covera-hono`
change, no migration, no `npm run api:generate`** (D2).

| Need | Generated symbol | File |
| --- | --- | --- |
| Write a report (on Accept only) | `postInspectionsByIdFlags` | `src/api/generated/requests/sdk.gen.ts` |
| Read a report back | `getInspectionsById` with `query: { detailed: true }` | same |
| Report shape | `InspectionFlag` (`reason`, `details`, `shotId`, `assets?`) | `src/api/generated/requests/types.gen.ts` |
| Write body | `CreateInspectionFlag` | same |
| Flag-bearing read | `DetailedInspection` (`flags?`, `shots`, `reservation`) | same |
| The stay's window | `DetailedInspection.reservation` (`checkInDatetime`, `alternativeCheckInDatetime`) | same |

`QUERY_ACTIONS`: **no new entry.** The reads reuse `INSPECTION_GET_BY_ID`, which
`inspectionQueryKey(id)` already builds and which the existing flag mutation already invalidates.

Two facts the implementation depends on, both verified in `covera-hono`:

- The API accepts a **null `shotId`**, and its uniqueness check keys that case as `""`, so at most
  one shotless flag per inspection can exist. The host list must render it; the guest's per-shot
  lookup must never match it.
- The flag window is `effectiveCheckIn + 6h`, where `effectiveCheckIn` is
  `alternativeCheckInDatetime` when it parses and `checkInDatetime` otherwise
  (`assertCanCreateFlag`, called with `maxHoursWindow: 6`).

## Invariants this must not break

The nine in the skill's §Invariants, plus:

1. **A saved report is never removed.** No phase calls a delete endpoint — none exists — and no
   phase removes the boxes for a flag the API returned.
2. **No write before Accept.** The only call to `postInspectionsByIdFlags` is the Accept path. The
   form itself performs no request.
3. **`src/api/generated/` is not hand-edited**, and no phase runs `api:generate` or `build` (its
   `prebuild` regenerates the client over the network).
4. **Every new key exists in `en`, `de`, `tr`, and `sr-Latn`**, with a genuinely translated value.
   `localeParity.test.ts` only sees a key missing from a translation; it cannot see a wrong one.
5. **`ReservationPhotoGallery` is untouched.** It renders `RoomPhotoItem` in `mode="host"` and must
   keep rendering no flag affordance and no report boxes.
6. **The guest page stays anonymous.** It makes no `withAuth()` call; the host's flag read reuses
   the same anonymous hook rather than adding an authenticated one.

## Out of scope

The executor must not infer any of these.

- **The ping / traffic tracker.** `InspectionPage`'s `useEffect` reads a `pings` field that the
  generated type calls `visited`, so its client-side dedup never fires. Harmless — the API's
  `recordVisit` is idempotent per user-agent — and **not touched**.
- **The form's never-sent `status` field**, `FLAG_STATUSES`, and the `flagContentForm.validation.invalidStatus`
  key. Dead before this feature and dead after it.
- **`RoomFlowItem`'s unused `flags` prop**, and `RoomFlowList`.
- **Any host action on a flag** — resolve, dismiss, approve, delete. Read-only (D4).
- **Any notification or email** when a flag is created.
- **Any change to `covera-hono`**, its OpenAPI document, or the generated client.
- **The guest link's creation** (`POST /inspections`) and the guest message template.
- **The rooms step** (`RoomFlowList` / `RoomFlowItem`) gaining a flagged indicator.

## Open questions

None.
