# Guest inspection record — decisions

Every choice the executor would otherwise make mid-flight. Approve the table in one pass, or edit it
in place. Spec: [guest-inspection-record.md](./guest-inspection-record.md).

**Status values:** `APPROVED` · `OPEN` (blocks execution) · `REJECTED` (kept for the record)

## Decisions

| ID | Decision | Rationale | Status |
| --- | --- | --- | --- |
| D1 | The guest's button calls `POST /inspections { reservationId }` through a new `createInspection` wrapper (`src/lib/api/inspections.ts`, `withAuth()`), and stops calling `POST /special-access`. | The section's flag IS the inspection, so the click must be what creates it. The two buttons stop sharing a write — the defect this feature exists to remove. | APPROVED |
| D2 | The flag and the message key on `reservation.inspection`, handed to the section as a prop. Both appear whenever an inspection exists, with no window test. | Operator's rule, and the host must still be able to re-copy the message after the grace period. | APPROVED |
| D3 | The flag's key is renamed `reservationPage.guestInspection.linkCreated` → `inspectionCreated`, value **"Inspection created"**. | Operator's words. The old value names the wrong resource. | APPROVED |
| D4 | New builder `inspectionGuestUrl({ inspectionId, origin })` in `src/lib/helpers/inspectionGuestUrl.ts` → `<origin>/inspection/<id>`, with no `accessId` and no `?lang=`. | `/inspection/:id` is `public` and the inspection id is its only credential; `origin` stays a parameter, as `absoluteUrl` requires. | APPROVED |
| D5 | The existing builder is renamed `guestInspectionLinkUrl` → `accessLinkUrl`, file `guestInspectionUrl.ts` → `accessLinkUrl.ts`, still building the guide path with `?accessId=`. Its docstring — which claims `/inspection/:id` is `canOpenHost` — is replaced. | Every caller left after this change is a grant surface, and the old name is what made the two links look like one. The claim is also false (`ACCESS_RULES.public = () => true`). | APPROVED |
| D6 | Button 2's rule gains `hasPhotoProof` (`actionWindows.tooltip.noPhotoProof`), tested **after** `notCovered` and **before** `hasInspection`. | `POST /inspections` refuses with `INSPECTION_NO_PHOTO_PROOF`, and COVERED does not imply it — `CreateReservation` accepts `status` and `hasPhotoProof` independently. | APPROVED |
| D7 | `actionWindows.tooltip.hasInspection` is reworded to "the inspection link has already been created for this stay". | It now explains the `409`, not a completed handover. | APPROVED |
| D8 | `reservationPage.guestInspection.intro` is reworded: the guest opens the link to see the photos and flag what is wrong. | The current copy promises a handover the page does not perform. | APPROVED |
| D9 | `guestInspectionMessage.messageTemplate` and `reservationPage.guestMessage.hint` are reworded to the same effect; the `{{guestInspectionUrl}}` variable keeps its name. | The message must describe the page it opens. | APPROVED |
| D10 | The create mutation invalidates `RESERVATIONS_GET_ID` for the stay and the `RESERVATIONS_GET_BY_APARTMENT` apartment prefix; on error it invalidates the same keys **before** toasting. | Invariant 7, plus: a `409` from another tab then self-heals instead of leaving the section stale. | APPROVED |
| D11 | `ReservationActionsMenu` reads `reservation.inspection` from its row and drops `useSpecialAccessList`; its loading branch and `reservationActionsMenu.noActiveLink` are replaced by a single `reservationActionsMenu.noInspection`. | Every row already carries the inspection, so the per-row fetch, the `enabled` gate and the three states all disappear. | APPROVED |
| D12 | `useSpecialAccessList`'s `enabled` parameter is removed, and the docstring paragraph that justifies it with it. | The popover was its only gated caller; a parameter whose stated reason is gone is drift. | APPROVED |
| D13 | `ReservationLinksSection` is untouched apart from its import of the renamed builder. | Operator: that section is the cleaner's, and its behaviour is correct. | APPROVED |
| D14 | The guest's link is **not revocable** — there is no `DELETE /inspections`. Recorded as a new entry in `docs/backend-blockers.md`. | Nothing in the API can kill an inspection. This is the price of the correct source, and it is a backend gap rather than a UI one. | APPROVED |
| D15 | The reservation page keeps its `useSpecialAccessList` read for button 4's `hasActiveLink`; it stops passing `activeGrant` to the guest section. | Invariant 9: one read, one clock. The rule table still needs the grant answer. | APPROVED |
| D16 | Tests: `inspectionGuestUrl.test.ts` (new) and `accessLinkUrl.test.ts` (renamed) cover the pure builders verbatim; `actionWindows.test.ts` gains the `hasPhotoProof` case; `GuestInspectionSection.test.tsx`, `ReservationPage.test.tsx` and `ReservationActionsMenu.test.tsx` are adapted to the new source, with no new component cases beyond the behaviour that changed. | The skill's test rule: pure logic verbatim, wiring exempt. This row is the exemption, stated rather than assumed. | APPROVED |
| D17 | New keys: `actionWindows.tooltip.noPhotoProof`, `reservationActionsMenu.noInspection`, `reservationPage.guestInspection.inspectionCreated`. Changed values: `reservationPage.guestInspection.intro`, `actionWindows.tooltip.hasInspection`, `guestInspectionMessage.messageTemplate`, `reservationPage.guestMessage.hint`. Deleted: `reservationPage.guestInspection.linkCreated`, `reservationActionsMenu.noActiveLink`. All four locales, `en` first. | Repo invariant 2. **Never run `npm run i18n:translate`** — it corrupts array-valued keys. | APPROVED |
| D18 | The uncommitted D18 amendment already in the working tree (the section split) is committed as its own commit **before** this feature's phases. | The reversal should read as a diff against a committed state, not as an edit to work in flight. | APPROVED |
| D19 | One commit per phase on the existing `feature/54_actions-access` branch; docs committed separately. Not pushed. | Matches how feature/54 and its follow-up landed. Push/PR is a separate operator decision. | APPROVED |
| D20 | `docs/guest-inspection-link.decisions.md` gains an amendment recording that its D10 and D18 are superseded, and its spec's behaviour row 5. | That file is the record of what was decided; left uncorrected, it is how the wrong source gets re-proposed. | APPROVED |
| D21 | `GET /inspections/reservation/{reservationId}` is **not** adopted. `reservation.inspection` is the source on every surface. | Both reads the UI already makes carry it; a second read would be a second source of truth for one fact. | APPROVED |
| D22 | The `linkCreated`/`inspectionCreated` chip stays on the section's heading row, and the button stays visible when the inspection exists (disabled, with D7's reason). | The section keeps its shape; only its source and its words change. | APPROVED |

## Rejected alternatives

| ID | Alternative | Why rejected |
| --- | --- | --- |
| R1 | Keep minting a grant alongside the inspection so the guest's link stays revocable. | Two links for one guest, and the ambiguity this feature removes comes back. The revoke gap is recorded instead (D14). |
| R2 | Key the flag on the grant list, but require an active grant **and** `COVERED`. | Still cannot tell a cleaner's grant from the guest's in the window where both buttons are open (COVERED before check-in). |
| R3 | Point the message at the guide with `?accessId=` (today's URL). | The guide is the cleaner's page; the guest's is `/inspection/:id`, where they see the photos and flag. |
| R4 | Read the inspection through `GET /inspections/reservation/{reservationId}`. | Nothing needs it — the detail read and every table row already carry `inspection` (D21). |
| R5 | Keep the guest's button on `POST /special-access`, on the theory that the backend creates the inspection as a side effect. | That endpoint documents no duplicate refusal, while `POST /inspections` documents `409 INSPECTION_ALREADY_EXISTS`; a side effect that created a unique record would surface as a 409 there. |
| R6 | Add a third `AccessScope` so the two grants differ. | A backend contract change for a distinction the inspection already makes for free. |

## Checklist

**Shape**
- Route paths: unchanged — `/host/apartments/:id/reservations/:reservationId`, `/host/apartments/:id`,
  `/inspection/:id`.
- Route tables: unchanged; no route is added or moved.
- Capabilities: `canOpenHost` for both host surfaces, `public` for the inspection page (unchanged).
- New path params: none.
- Component location: unchanged — `src/components/host/GuestInspectionSection.tsx`,
  `src/components/host/ReservationActionsMenu.tsx`.
- Server state vs local state: the inspection is server state, read from the reservation (prop, not a
  hook); the only local state is `createMutation.isPending`.
- `QUERY_ACTIONS`: reuse `RESERVATIONS_GET_ID` and `RESERVATIONS_GET_BY_APARTMENT`; no new entry.

**API**
- `postInspections` (new wrapper `createInspection`), `getReservationsById` (already used).
- Backend exposes both today; no contract change is needed, so no phase is blocked.
- `npm run api:generate` is NOT needed — no regenerated file changes.
- Auth: `withAuth()` for the create (a host mints it); nothing new is anonymous.
- Unverifiable phases if the backend is unreachable: none — every acceptance criterion is
  `npm run gate` or a grep. The create is exercised through a mocked wrapper.

**Auth and routing**
- Reaches the screen: a host session only (`canOpenHost`), unchanged. The guest reaches
  `/inspection/:id` through the public route, unchanged.

**States**
- Loading: n/a — the section and the popover read a prop, not a query.
- Empty: "no inspection" — the section's button only, the popover's `noInspection` line.
- Error: the create's toast (`reservationPage.links.createError`), plus D10's invalidation.
- Success: flag + message.
- Optimistic vs pessimistic: pessimistic. The flag appears on the refetch, exactly as the grant list
  did — nothing is remembered in component state (D10).

**Copy and i18n**
- Namespace: `host` for every changed key.
- Key names decided: D17. No copy is pending.
- All four locales carry every key; `en` first.

**Forms** — n/a, the feature has none.

**Evidence**
- Testable logic: both builders (pure) and button 2's rule → tests required, D16.
- Component phases: exempt, reason in D16.
- Tests live beside the module, `*.test.ts(x)`.

**Process**
- Commit granularity: one per phase (D19).
- Doc updates: `docs/guest-inspection-link.decisions.md` (D20), `docs/backend-blockers.md` (D14),
  and the two new files in this directory.
- Shared components changed: `useSpecialAccessList` (D12) and `ReservationActionsMenu` (D11) — both
  called out in the PR.

## Facts verified while writing this

Checked in the working tree on **2026-11-30**.

| Fact | Verified by | Result |
| --- | --- | --- |
| The generated client exports the create | `grep -n "export const postInspections" src/api/generated/requests/sdk.gen.ts` | line 141 |
| Its body and response | `grep -n "CreateInspection\|PostInspectionsResponses" -A 6 src/api/generated/requests/types.gen.ts` | `CreateInspection = { reservationId: string }`; `201: Inspection`; `409 INSPECTION_ALREADY_EXISTS` |
| Nothing in the app calls it today | `grep -rn "postInspections\b" src/ \| grep -v generated` | none |
| No wrapper module exists for it | `ls src/lib/api/` | no `inspections.ts` |
| `/inspection/:id` is public | `grep -n "inspection:" -A 4 src/lib/router/paths.ts`; `src/lib/router/access.ts` | `requires: ["public"]`; `public: () => true` |
| Both reads carry the inspection | `grep -n "inspection?:" src/api/generated/requests/types.gen.ts`; `PaginatedReservations` | `ReservationWithInspection.inspection?` (103); `data: Array<ReservationWithInspection>` (79) |
| The two buttons share one write | `grep -rn "createSpecialAccess(" src/` | `GuestInspectionSection.tsx:72` and `ReservationLinksSection.tsx:112`, identical arguments |
| The invalidation keys exist | `cat src/lib/api/queryKeys.ts` | `RESERVATIONS_GET_ID`, `RESERVATIONS_GET_BY_APARTMENT`; no inspections-by-reservation entry |
| The `enabled` param has one gated caller | `grep -rn "useSpecialAccessList(" src/` | `ReservationActionsMenu.tsx:55` (`copyOpen`); the rest eager |
| `hasPhotoProof` is already in the rule's subject | `src/lib/helpers/proofWindow.ts` (`ProofWindowSubject`) | `hasPhotoProof?: boolean \| null` — no new plumbing |
| Today's keys and values | `node -e` over `public/locales/en/host.json` | `linkCreated: "Link created"`, `noActiveLink` present, `hasInspection` still describes the handover |
| Baseline gate is green, including the uncommitted amendment | `npm run gate` | exit 0 — **56 files / 614 tests**, 2026-11-30 |

## Open questions

None.
