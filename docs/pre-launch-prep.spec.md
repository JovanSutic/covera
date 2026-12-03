# Pre-launch prep — spec

Status: DRAFT

Source of intent: [pre-launch-prep.md](./pre-launch-prep.md) (the operator's own six-item list, left
untouched). This spec is what is true after the six items land.

## Intent

Six unrelated pre-launch finishes across two repos. Three are hostapartment correctness/utility
(where check-in times live, a claim's photos leaving the app in one bundle, a host reading their
reservation list on a phone). One is an account-recovery gap: there is no way to recover a
forgotten password. One is a display defect (an image that shows a bare grey box while it loads).
One is a sharing gap: the links the host sends to a guest and to a cleaner always open in whatever
language the *recipient's* browser reports, and the host cannot choose.

The load-bearing change is the first: **check-in and check-out times move to the apartment.** Today
every reservation carries a full check-in and check-out timestamp, so the same 15:00 is retyped on
every reservation in the same apartment and is silently free to be wrong. After this, the time
belongs to the apartment and the reservation carries only the dates; the host types a time only
when they are recording a *late* or *early* arrival.

## Behaviour

`Route` is the URL as the user sees it. `Guard` names the capability from
`src/lib/router/access.ts`, or `public`.

| # | Route | Component | Guard | Data (query key) | States | i18n ns |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | `/admin/dashboard?tab=apartments` | `ApartmentsSection` → `CreateApartmentForm` | `canOpenAdmin` | `QUERY_ACTIONS.APARTMENTS_GET_ALL` | loading / empty / error / success | `host` |
| 2 | `/admin/dashboard?tab=apartments` | `ApartmentsSection` → `EditApartmentForm` | `canOpenAdmin` | `QUERY_ACTIONS.APARTMENTS_GET_ALL` | loading / empty / error / success | `host` |
| 3 | `/host/apartments/:id` | `IndividualApartment` → `CreateReservationForm` | `canOpenHost` | `QUERY_ACTIONS.RESERVATIONS_GET_BY_APARTMENT` + `APARTMENTS_GET_ID` | loading / empty / error / success | `host` |
| 4 | `/host/apartments/:id/reservations/:reservationId` | `ReservationTimeSection` | `canOpenHost` | `RESERVATIONS_GET_ID` + `RESERVATIONS_GET_BY_APARTMENT` | loading / empty / error / success / editing | `host` |
| 5 | `/login` | `LoginForm` + `Forgot your password?` link | `isAnonymous` | none | idle / submitting / error | `general` |
| 6 | `/forgot-password` | `ForgotPasswordPage` (new) | `isAnonymous` | none | idle / submitting / sent / error | `general` |
| 7 | `/update-password` | `PassUpdatePage` (existing, reused) | `public` | none | verifying / ready / invalid-link | `general` |
| 8 | `/host/apartments/:id/reservations/:reservationId/incident` | `IncidentPage` → `ClaimEvidenceExport` (new) | `canOpenHost` | `INCIDENTS_GET_ID` | idle / preparing / error | `host` |
| 9 | `/host/apartments/:id` | `ReservationsTable` | `canOpenHost` | `RESERVATIONS_GET_BY_APARTMENT` | loading / empty / error / success | `host` |
| 10 | `/host/apartments/:id/reservations/:reservationId` | `ReservationLinksSection`, `GuestInspectionSection`, `ReservationActionsMenu` | `canOpenHost` | `SPECIAL_ACCESS_LIST` | loading / empty / error / success | `host` |
| 11 | `/inspection/:id`, `/inspection-guide/:apartmentId/:reservationId` | `ExpandableImage` (shared presentational) | `public` / `canOpenHost`+`accessId` | none | loading / loaded / empty / error | `general` |

## Data

The generated API surface, per repo. **`covera-hono` must land and be reachable before the FE phases
that read a new field can be verified** — see §"Backend readiness".

### covera-hono (contract changes)

| Change | Endpoint | Request / response type |
| --- | --- | --- |
| `checkInTime` / `checkOutTime` on the apartment | `POST /apartments` (body), `GET /apartments/{id}`, `GET /apartments`, `GET /apartments/host/me` (response) | `CreateApartment`, `ApartmentWithLocation` |
| apartment update | `PATCH /apartments/{id}` (new) | `UpdateApartment` (new) → `ApartmentWithLocation` |
| claim evidence archive | `GET /incidents/{id}/evidence/archive` (new) | `application/zip` byte stream; no JSON body |

### covera (consumed)

| Symbol | From | Used by |
| --- | --- | --- |
| `ApartmentWithLocation.checkInTime` / `.checkOutTime` | `src/api/generated/requests/types.gen.ts` | `CreateReservationForm`, `ReservationTimeSection` |
| `patchApartmentsById` | `src/api/generated/requests/services.gen.ts` | the admin edit form |
| `CreateApartment.checkInTime` / `.checkOutTime` | same | the admin create form |

No new `QUERY_ACTIONS` entry is needed: the apartment update invalidates
`APARTMENTS_GET_ALL` and `APARTMENTS_GET_ID`, both of which already exist. The archive is a
download, not a query, so it has no key.

### Backend readiness

`npm run api:generate` fetches `VITE_API_DOCS_URL` over the network and rewrites
`src/api/generated/`. The FE phases 3 and 4 read fields that only exist once the covera-hono
apartment-times change is merged **and reachable at that URL**.

- If the new contract is deployed and reachable → regenerate, and phases 3–4 are verifiable.
- If not → **phases 3 and 4 are blocked at their first step.** Do not hand-edit
  `src/api/generated/` (invariant 1); it is excluded from the compiler and destroyed by the next
  generate. Run phases 5–9 (which touch no new contract) or stop and report.

The archive phase (7) needs the same: `GET /incidents/{id}/evidence/archive` is not in the client
today, but the FE calls it with a plain `fetch` through `withAuth()`, so it needs no generated
symbol — only the endpoint to exist at runtime.

## Invariants this must not break

- `src/api/generated/` is not hand-edited; regenerate with `npm run api:generate` instead.
- No hardcoded user-facing strings — every key exists in `en`, `de`, `tr`, and `sr-Latn`.
- No secret in a `VITE_` env var.
- Routes live in the route tables (`src/lib/router/routes/{host,admin,public}.ts`) as
  `page: () => import(...)` entries with a `requires` capability; `src/App.tsx` only mounts the
  router.
- Query keys come from `QUERY_ACTIONS`; no string literals at call sites.
- Network calls go through `withAuth()` / `publicApi()`.
- Mutations invalidate the keys they changed.
- A guest holding only an `accessId` never reaches `withAuth()` (feature/54 invariant 11).
- **Feature-specific:** the reservation's stored check-in/check-out remains a full `timestamptz`.
  Nothing in this feature changes the reservation table or its API contract.

## Out of scope

- **Any change to the reservation schema or its API contract.** The alternative and booked times
  stay full timestamps in the database; only the *inputs* become time-only.
- Timezones. Apartment times are wall-clock local time with no zone attached.
- An apartment DELETE endpoint, and any apartment edit field beyond what `CreateApartment` already
  accepts plus the two times.
- Editing the claim's evidence from the archive surface — the archive is read-only.
- Recompressing, resizing or re-encoding any image. The archive copies stored bytes exactly.
- A generic "mail me a receipt" / email-template change for password reset. Supabase sends the mail.
- Translating the guest message into a language the app does not already carry.
- Reworking `ExpandableImage`'s zoom overlay, or any loader beyond the visible placeholder text.
- Anything on the home page (the source document says so explicitly).

## Open questions

Empty.
