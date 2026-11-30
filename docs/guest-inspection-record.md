# Guest inspection record

Status: DRAFT

Follow-up corrections to [`guest-inspection-link.md`](./guest-inspection-link.md) (decisions:
[`guest-inspection-record.decisions.md`](./guest-inspection-record.decisions.md)).

## Intent

The guest's link and the cleaner's link are two different things that today share one write.
"Create guest inspection link" and "Grant special photo access" both call `POST /special-access` with
`scope: "inspection_proof"` and the same `reservationId`, so a grant minted for a cleaner cannot be
told apart from the guest's. That is why a `PENDING_PROOF` reservation whose only link came from the
cleaner's button showed "Link created" plus the whole guest message.

After this lands, the guest's link **is the reservation's inspection**. The guest's button creates
the `Inspection` record (`POST /inspections`); the section says "Inspection created" and shows the
guest message whenever the stay has one; the message carries `/inspection/<inspectionId>` — the page
where the guest sees the photos and flags what is wrong. The section reads the inspection and never
the grant list. The cleaner's button keeps minting the grant, and the Access links card keeps listing
and revoking those.

## Behaviour

| # | Route | Component | Guard | Data (query key) | States | i18n ns |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | `/host/apartments/:id/reservations/:reservationId` | `GuestInspectionSection` | `canOpenHost` | `reservation.inspection` (`RESERVATIONS_GET_ID`) | no inspection (intro + button) / creating / inspection exists (flag + message) / error toast | `host` |
| 2 | same route | button 2's window | — | `getActionWindows.guestInspectionLink` | enabled / disabled, each with its own reason | `host` |
| 3 | `/host/apartments/:id` (the table) | `ReservationActionsMenu` popover | `canOpenHost` | `reservation.inspection` from the row (`RESERVATIONS_GET_BY_APARTMENT`) | no inspection / the message | `host` |
| 4 | `/inspection/:id` | `InspectionPage` | `public` | `INSPECTION_GET_BY_ID` | unchanged — the guest's landing page | `guest`, `assets` |

The flag and the message are ONE state: they appear together when the inspection exists and are
absent together when it does not.

## Data

- `postInspections` — `POST /inspections { reservationId }` → `201: Inspection`; `409
  INSPECTION_ALREADY_EXISTS`; refused with `RESERVATION_NOT_COVERED`, `INSPECTION_NO_PHOTO_PROOF`,
  `INSPECTION_WINDOW_EXPIRED`. New wrapper `createInspection` in `src/lib/api/inspections.ts`,
  authenticated with `withAuth()`.
- `Inspection` = `{ id, reservationId, visited?, createdAt } | null`.
- `ReservationWithInspection.inspection` — carried by the reservation detail read **and** by every
  row of `PaginatedReservations.data`. **No new read is needed**, so
  `GET /inspections/reservation/{reservationId}` stays unused (D21).
- `QUERY_ACTIONS`: no new entry. The create invalidates `RESERVATIONS_GET_ID` for the stay and the
  `RESERVATIONS_GET_BY_APARTMENT` apartment prefix for the table row.
- No backend change. The missing revoke is recorded in [`backend-blockers.md`](./backend-blockers.md),
  not fixed here (D14).

## Invariants this must not break

The skill's list applies in full (no hardcoded strings; `src/api/generated/` untouched; query keys
from `QUERY_ACTIONS`; `withAuth()`/`publicApi()`; mutations invalidate what they changed; no secret in
a `VITE_` var). Feature-specific:

- **One builder per link kind.** `inspectionGuestUrl` builds the guest's inspection link;
  `accessLinkUrl` builds a grant's guide link. No call site assembles either path itself.
- **The guest section reads no grant state.** Every grant surface — mint, list, copy, revoke — stays
  in `ReservationLinksSection`.

## Out of scope

- Button 4 ("Grant special photo access"), the Access links list, revoke, and the grant machinery.
- The guide page (`/inspection-guide/:apartmentId/:reservationId`) and its `?accessId=` flow, and the
  inspection page itself.
- Any backend change: the missing `DELETE /inspections` is logged, not worked around.
- `npm run i18n:translate` — never run; it corrupts array-valued keys.

## Open questions

None.
