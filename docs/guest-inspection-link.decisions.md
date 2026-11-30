# Guest inspection link — decisions

Every choice the executor would otherwise make mid-flight. Approve the table in one pass, or edit
it. Spec: [guest-inspection-link.md](./guest-inspection-link.md).

**Status values:** `APPROVED` · `OPEN` (blocks execution) · `REJECTED` (kept for the record)

## Verified facts these decisions rest on

Checked in the working tree on **2026-11-30**, `npm run gate` → exit 0, **54 files / 600 tests**.

- `ReservationLinksSection` calls `getActionWindows({ reservation, siblings, now })` and reads the
  grant list itself via `useSpecialAccessList(reservationId)` (`src/lib/api/queries/specialAccess.ts`).
- **Both buttons mint `inspection_proof` with the same `reservationId`.** A listed grant therefore
  carries no trace of which button made it — the two are indistinguishable objects.
- `POST /special-access`'s documented errors are `400` / `401` / `403` / `404` / `500`
  (`PostSpecialAccessErrors` in `types.gen.ts`). **There is no duplicate refusal**, so "one active
  link at a time" is a UI rule and not a server guarantee.
- `grantState(grant, now)` already answers `active | used | revoked | expired`, and `isRevocable`
  already means "active".
- Button 2's existing `hasInspection` flag is fed by `Boolean(reservation.inspection?.id)` — the
  `Inspection` **record**, a different resource from `SpecialAccess`.
- Three call sites render the guest link today: `ReservationLinksSection`'s `linkUrl`,
  `ReservationPage`'s message, and `useReservationActions`' `guestInspectionUrl`. The last two build
  `appPaths.inspection` (`/inspection/:id`), the first builds `appPaths.inspectionGuide` + `?accessId=`.
- `ReservationPage` and `ReservationLinksSection` read `useSpecialAccessList` under the **same** key,
  so a second caller is a cache read, not a request.
- `useInspection(id, enabled)` is the repo's existing precedent for an `enabled` gate on a query hook
  (`src/lib/api/queries/inspection.ts`), including why: without it a caller passing `undefined` sits
  in `isLoading` forever.

## Decisions

| ID | Decision | Rationale | Status |
| --- | --- | --- | --- |
| D1 | The new "an active link exists" rule disables **button 4 only** ("Grant special photo access"). Button 2 keeps its current rule unchanged. | Operator decision (2026-11-30). D19 makes the two buttons the same object, so a rule reading "the reservation has an active grant" cannot tell them apart; scoping it to button 4 is what was asked for, and button 2 keeps its own `hasInspection` guard. | APPROVED |
| D2 | Only `grantState(...) === "active"` blocks. A **used**, revoked or expired grant does not. | Operator decision. A used link means the handover already happened, and an expired one is not a link the host can send. This is exactly `isRevocable`'s existing predicate — reused, not re-derived. | APPROVED |
| D3 | The rule is a **new field on `getActionWindows`**, not component arithmetic. It reads a new optional `hasActiveLink?: boolean` on `ActionWindowSubject`; the section derives it from the list it already fetches. | Invariant 9. The section already owns the list, and the page already spreads derived facts into this subject (`hasInspection`). Same shape, no new input plumbing. | APPROVED |
| D4 | New tooltip key `actionWindows.tooltip.activeLinkExists`; `specialPhotoAccess`'s chain gains it as the **first** test, ahead of `noPrecedingCheckout`. | An existing link is a stronger statement than "you are too early" — and it is the only reason that is about the reservation's own state rather than the calendar. | APPROVED |
| D5 | Button 2's label is **"Create guest inspection link"** (key `reservationPage.links.create`), and its paragraph (`reservationPage.links.intro`) is rewritten to name the guest and the arrival handover. | Operator decision, and the spec's whole point: the old copy named a photographer or a cleaner, who is button 4's recipient. | APPROVED |
| D6 | The section keeps **one card** ("Access links") with per-button paragraphs. No second section. | Operator decision. Preserves D17/D18's "one section, two windows" and keeps the diff to copy. | APPROVED |
| D7 | Button 2's `hasInspection` tooltip is **reworded** to describe the handover record it actually tests (key stays `actionWindows.tooltip.hasInspection`). | Operator decision. The current text claims an access link exists, which is not what the flag reads. | APPROVED |
| D8 | One exported builder, `guestInspectionLinkUrl({ apartmentId, reservationId, accessId, origin })` in **`src/lib/helpers/guestInspectionUrl.ts`** (new), replaces all three call sites. | Three renderings of one URL is how they drift — and they already have. It keeps `absoluteUrl`'s purity convention: `origin` is a parameter, not a `window.location` read. | APPROVED |
| D9 | No `?lang=` on the shared URL. | The recipient is an external guest; `i18next-browser-languagedetector` already picks their language on load, and `withLang` exists for in-app `<Link>`s. Matching today's minted URL keeps the copied link byte-identical to the one the list shows. | APPROVED |
| D10 | The reservation page's guest message renders **only when an active grant exists**, and its URL is that grant's link. | Without a grant there is no URL to put in the message, so the section is absent rather than showing an empty one — the intent its existing comment already states. Simpler than a "no link yet" panel, and the Access links card directly above is where the host mints one. | APPROVED |
| D11 | `useSpecialAccessList` gains an optional **`enabled`** parameter (default `true`), following `useInspection`. The table popover passes the popover's open state. | The table renders one row per reservation; an ungated list read there would fire a request per row on mount. The popover is the only surface that needs them, and only when open. | APPROVED |
| D12 | `ReservationActionsMenu`'s copy row stays **enabled on the window rules** (`!isPast && isCovered`) and the popover resolves the link: loading → the message, or "no active link". `hasInspection` is dropped from `copyMessage.enabled`'s rule, and `reservationPage.actions.tooltip.noInspection` stops being reachable. | The row cannot know whether a link exists without fetching per row (D11), so gating on it would either lie or fetch N times. The message no longer depends on the inspection record, so keeping that test would be wrong. The key is left in place, matching the p9.4 precedent for unused keys. | APPROVED |
| D13 | The popover shows three states: `isLoading` → a spinner; no active grant → `reservationActionsMenu.noActiveLink`; otherwise the message. | Repo invariant: a data-fetching surface needs loading / empty / success branches. An error collapses into the "no active link" branch — the actionable fact is the same. | APPROVED |
| D14 | `useReservationActions`' `guestInspectionUrl` and the `inspectionId` param it reads are **removed**; the table popover builds its URL from the grant it fetched. | After D8/D10 nothing consumes it — the popover now has the real `accessId`, and `inspectionId` was only ever the source of the wrong URL. Leaving a second, unused builder is the drift D8 exists to prevent. | APPROVED |
| D15 | New i18n keys: `reservationActionsMenu.noActiveLink`, `actionWindows.tooltip.activeLinkExists`. Changed: `reservationPage.links.create`, `reservationPage.links.intro`, `actionWindows.tooltip.hasInspection`. All four locales, `en` first. | Repo invariant 2. **Never run `npm run i18n:translate`** — it corrupts array-valued keys. | APPROVED |
| D16 | Test steps: `actionWindows.test.ts` gains the new rule's cases (pure logic → mandatory); `guestInspectionUrl.test.ts` is new (pure logic → mandatory); `reservationActions.test.ts` is adapted for D12. The component and locale phases carry no new tests. | The skill's test rule. The three touched components are copy and wiring against existing patterns, which the rule exempts — this row is that exemption, stated rather than assumed. | APPROVED |
| D17 | One commit per phase, docs committed separately, on the **existing** `feature/54_actions-access` branch. Not pushed. | Matches how feature/54 was landed, and this is a follow-up to it. Push/PR is a separate operator decision. | APPROVED |

## Rejected alternatives

- **Gate both buttons on an active link** (D1's alternative). Rejected: not what was asked, and it
  would silently change button 2's behaviour beyond the reported copy problem.
- **Give `AccessScope` a third value so the two buttons differ** (e.g. `guest_inspection`). Rejected:
  a backend contract change for a UI distinction, and the API's `superRefine` ties scope to the
  subject — `inspection_proof` is the only scope whose flow exists (D2 of feature/54).
- **Have the table read every row's grants up front** (D11's alternative). Rejected: N requests on
  mount for one popover.
- **Point the message at the guide page without `accessId`.** Rejected: the guide route is
  `canOpenHost`, so a guest with no session would be refused by the router before the page renders —
  the exact reason feature/54 added `accessParam` (its D1).
- **Rename `appPaths.inspection` or delete `InspectionPage`.** Rejected: out of scope; the read-only
  walkthrough stays reachable, only the message stops pointing at it.

## Amendment — 2026-11-30 (after phase 5, executed directly)

**D18. The guest inspection link and the guest message are ONE section, not two.**
`GuestInspectionSection` (new, titled "Guest inspection") owns button 2 *and* the message: the
subtitle, the button, and — once an active grant exists — a `linkCreated` flag on the section's
heading row plus the message and its copy control. The message is **absent** until then, not
disabled or empty: with no grant there is no URL to put in it. `ReservationLinksSection` keeps
button 4 and the list of every grant; it no longer renders button 2.

**Supersedes D6** ("one card, no second section"), which the operator reversed for button 2.
D10 is unchanged in substance — the message still renders only for an ACTIVE grant — but it now
lives inside that grant's own section rather than in a section of its own, so it is the section
that is always present and the message that comes and goes.

**Key moves.** `reservationPage.links.intro` → `reservationPage.guestInspection.intro`,
`reservationPage.links.create` → `reservationPage.guestInspection.create`; new
`reservationPage.guestInspection.{title,linkCreated}`, in all four locales. `links.created`,
`links.creating` and `links.createError` stay shared — both buttons mint the same grant and raise
the same toast.

**Invariant 9, sharpened.** The page now makes the ONE `getActionWindows` call and hands each
section its own window (`ReservationLinksSection` takes `specialAccessWindow`,
`GuestInspectionSection` takes `createWindow`). It can, because it already holds every input,
including the grant list that answers `hasActiveLink`. This replaces D3's arrangement, in which
the section derived `hasActiveLink` itself — same rule table, one call per render instead of two.

## Open questions

None.
