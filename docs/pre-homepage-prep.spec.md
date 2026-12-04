# Pre-homepage prep — spec

Source: `docs/pre-homepage-prep.md` (the operator's three-item file). Branch: `feature/55_pre-homepage`.

## Intent

Three unrelated gaps found by using the app, all of them "the app knows the answer and does not
offer it".

1. **Alternative check-in/check-out times.** The reservation page's Time section already *shows*
   the two alternative instants, and `proofWindow.ts` already prefers them — but the editor is an
   inline form hidden by a rule (`canEdit`) that goes false the moment the effective check-in
   passes. So the host who needs it most — the guest who arrived late, whose photo proofs still
   have to be collected — is exactly the host who cannot reach it. The editor becomes a dialog
   behind an explicit button, the bounds become the two the operator named (alternative check-in
   never before the booked check-in; alternative check-out at most two hours after the booked
   check-out), and the editor stays reachable until the stay ends.
2. **A sign-in link instead of "Back to Home" on a denial.** A host or admin URL opened without a
   session renders the "Not Allowed" page with a "Back to Home" button — a dead end for a user who
   is simply signed out and would be admitted by signing in.
3. **A language switcher on the login page.** `/login` renders outside the app shell, so it has no
   Header and therefore no language control. The operator asked for "something very subtle": four
   small text links in the corner.

## Behaviour after this lands

| Surface | Component | Change | States | i18n |
| --- | --- | --- | --- | --- |
| `/host/apartments/:id/reservations/:reservationId` — Time section | `src/components/host/ReservationTimeSection.tsx` | Action becomes a button ("Add different times" / "Edit different times") opening a `Modal` with two `type="time"` inputs | read-only rows unchanged; dialog open/closed; save pending; save error toast; field errors | `host::reservationPage.time.*`, `host::reservationPage.validation.*` |
| the same page | `src/pages/host/ReservationPage.tsx` | `canEdit` becomes "the stay has not ended" | — | none |
| any denied URL | `src/pages/ErrorPage.tsx` | the 401/403 branch renders a sign-in link when there is no session, the home link otherwise | signed-out vs signed-in | reuses `general::header.signIn`, `general::errorPage.backToHome` |
| `/login` | `src/pages/LoginPage.tsx` + new `src/components/shared/LanguageLinks.tsx` | four text links, top-right | active vs inactive | reuses `general::header.language` |

## Data

No API change. `patchReservationsById` already carries both alternative fields and is already the
call the section makes; `alternativeCheckInDatetime` / `alternativeCheckOutDatetime` already arrive
on `ReservationWithInspection` and are already read by `proofWindow.ts` and `actionWindows.ts`.

The alternative check-out's **`2h` ceiling** and the alternative check-in's **floor at the booked
check-in** are the only rule changes, and both live in `src/lib/validations/reservationDates.ts`.

## Invariants this feature must not break

- `src/lib/helpers/proofWindow.ts` remains the **only** computation of "can this host take shots",
  and it keeps preferring `alternativeCheckInDatetime`. The page must not re-derive the window.
- `src/lib/helpers/actionWindows.ts` keeps its single call in `ReservationPage.tsx`.
- Query keys come from `QUERY_ACTIONS`; the mutation keeps invalidating both
  `RESERVATIONS_GET_BY_APARTMENT[apartmentId]` and `RESERVATIONS_GET_ID[reservationId]`.
- No hardcoded user-facing string: every new one is a `t()` key present in all four locales.
- `src/lib/__checks__/localeIntegrity.test.ts`'s English-identical ratchet (`de: 54`, `tr: 38`,
  `sr-Latn: 40`) must not grow — the new German/Turkish/Serbian values are translated, not copied.
- `modal` is the repo's dialog primitive (`src/components/Modal.tsx`); no second one is introduced.

## Out of scope

- Any change to the create-reservation form. It does not import `reservationDates.ts`'s alternative
  rules and is untouched.
- A return-to-destination parameter on `/login`. The sign-in link goes to `/login`; after signing in
  the host lands on their role dashboard, as every sign-in does today.
- The 8-hour ceiling on the alternative **check-in**, which the operator kept.
- `RouteError.tsx`'s 403 branch, which no route in the current tree can reach (a denied route throws
  in the section group's loader, whose nearest `errorElement` is `ErrorPage`).
- Any backend work. `covera-hono` is not touched by this plan.

## Open questions

None.
