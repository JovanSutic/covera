# Guest inspection link — spec

Follow-up corrections to `feature/54_actions-access` (spec: [actions-access.md](./actions-access.md)).
That feature put both access-link buttons in `ReservationLinksSection` and made the guest able to
submit on the guide page. Three things it left wrong are fixed here.

## Intent

The "Access links" section serves two different people, and its copy does not say so. The first
button mints the link that goes to **the guest** — the person staying — so the guest can complete
their arrival handover and confirm the apartment's condition. Its label reads "Create inspection
link", and the paragraph above it describes the recipient as "a photographer or a cleaner". Both are
wrong: this is the guest's link. The second button is the one for someone without a stay — a cleaner
or a photographer — and it keeps that copy.

The second button also ignores the link that already exists. A minted link is valid for a window,
and during that window the host can press the button again and mint another one. Nothing on the
server refuses it: `POST /special-access` documents only `400` / `401` / `403` / `404` / `500`, with
no duplicate refusal, so this is a client-side rule. While an **active** link exists, the button is
disabled and explains why.

Third, the Airbnb message the host copies — the one that is pasted into a booking-platform thread —
points at the wrong page. It is built from `appPaths.inspection` = `/inspection/<inspectionId>`,
which is the older read-only walkthrough and carries no `accessId`. The page where the guest can
actually **submit** is `/inspection-guide/<apartmentId>/<reservationId>?accessId=…`. The message must
carry the minted access link, so the guest who receives it lands on the page that completes the
handover.

## Behaviour

| # | Surface | Before | After |
| --- | --- | --- | --- |
| 1 | `ReservationLinksSection` — button 2 label | "Create inspection link" | "Create guest inspection link" |
| 2 | `ReservationLinksSection` — button 2 paragraph | "…for someone without an account — a photographer or a cleaner…" | says the link goes to the guest, to complete their arrival handover |
| 3 | `ReservationLinksSection` — button 4 | enabled by its window alone | disabled while an active `inspection_proof` grant exists for the stay; tooltip says so |
| 4 | Button 2's `hasInspection` tooltip | "The guest inspection link has already been created…" (it is really the handover record) | describes the handover record it actually tests |
| 5 | Reservation page `/host/apartments/:id/reservations/:reservationId` — guest message | renders when `reservation.inspection?.id`; URL is `/inspection/<inspectionId>` | renders when an **active** grant exists; URL is the minted access link |
| 6 | Reservations table kebab → "Copy guest message" | URL is `/inspection/<inspectionId>` | popover reads the stay's grants and shows the active link, or says there is none |

Unchanged: the enable windows themselves, the grant scope (`inspection_proof` only), the list /
copy / revoke affordances, and the guest's guide page.

## Data

No backend change. Everything here is client-side:

- `GET /special-access?reservationId=…` → `SpecialAccessList` — already read by
  `useSpecialAccessList`; already the source of truth for a stay's grants (D6).
- `POST /special-access` — **no duplicate refusal exists** (its documented errors are
  `400`/`401`/`403`/`404`/`500`). The "an active link exists" rule is therefore enforced in the UI
  and is not a server guarantee.
- `SpecialAccess` carries `expiresAt` / `revokedAt` / `usedAt`, which `grantState()` already turns
  into `active | used | revoked | expired`.
- `Inspection` (`/inspections/{id}`) is a **different resource** from `SpecialAccess`. Button 2's
  existing `hasInspection` flag tests the former.

## Invariants this must not break

Repo invariants 1–8, plus the two this feature touches:

- **9 — one computation per rule.** Every enable rule and tooltip reason comes from
  `getActionWindows`. The new rule is added *there*, not in the component.
- **10 — one clock per page.** The new rule reads the `now` already passed into the section; no
  second `Date.now()`.
- **The URL has one builder.** Three call sites render the guest link today
  (`ReservationLinksSection`, the reservation page's message, the table popover). They share one
  exported function; none re-derives the path.

## Out of scope

- Removing the read-only `/inspection/:id` walkthrough. It stays mounted and reachable; this change
  only stops the *message* pointing at it.
- Any change to who may submit, the grant scope, or the enable windows themselves.
- Blocking **button 2** on an existing active link. Operator decision (D1).
- Any backend change. If `covera-hono` later refuses duplicates on `POST /special-access`, that is
  additive and the UI rule stays.
- `npm run i18n:translate`. Never run — it corrupts array-valued keys.

## Open questions

None.
