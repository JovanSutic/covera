# Guest flag improvement — decisions

Every choice the executor would otherwise make mid-flight. Approve the table in one pass, or edit it
in place; do not leave a row in `OPEN`.

**Status values:** `APPROVED` · `OPEN` (blocks execution) · `REJECTED` (kept for the record)

---

## Decisions

| ID | Decision | Rationale | Status |
| --- | --- | --- | --- |
| D1 | **Client-side accept.** Submitting the form does NOT call the API. The report becomes a local `PendingFlag` rendered as a card under the shot with **Accept** and **Decline**; only Accept calls `postInspectionsByIdFlags`. | Nothing exists server-side until the guest confirms, so there is nothing to delete and no public write to undo — which is the only way to satisfy "undoable once, never removable after" without new endpoints. This is the operator's own point 6. | APPROVED |
| D2 | **Frontend-only.** No `covera-hono` change, no migration, no `npm run api:generate`. | The only flag read that exists (`GET /inspections/{id}?detailed=true`) already returns `flags[]` with hydrated assets, and it is public. The API's `409 FLAG_ALREADY_EXISTS` + `400 FLAG_WINDOW_EXPIRED` already enforce the two rules the UI mirrors. | APPROVED |
| D3 | The host's flags come from `useInspection(inspection.id)` — the existing anonymous hook — called inside `GuestInspectionSection` only when `inspection` exists. **No route-table edit.** | The reservation's own `inspection` is the bare `Inspection` type, which carries no flags; the detailed read is the only source. The reservation route already declares `{ resource: "inspection", params: () => null }`, which is exactly "declared for coverage, not prefetched" — the shape a conditional read needs. | APPROVED |
| D4 | The host is **read-only**: no resolve, dismiss, approve or delete, and the guest's card ignores `InspectionFlag.status`. | Matches the doc, which asks only to see what was flagged. Every write would need a new endpoint (none exists) and the status columns have no writer today. | APPROVED |
| D5 | Outside the flag window the button is replaced by one explanation line. `FLAG_WINDOW_HOURS = 6` in `src/lib/helpers/flagWindow.ts`, with `effectiveCheckIn = alternative ?? original`. | The operator's choice over "let the 400 explain". The constant and the precedence are the API's own (`maxHoursWindow: 6`; `assertCanCreateFlag`), copied with a comment naming the source, so a drift is a one-line fix and degrades to a toast, not a crash. | APPROVED |
| D6 | The notice renders at the **bottom of the shot card** in `RoomPhotoItem`, after the asset checklist, and only in `mode="guest"`. | The checklist names the items the report refers to, so it reads before the report. `mode="host"` is `ReservationPhotoGallery`, which must stay byte-identical (invariant 5). | APPROVED |
| D7 | The per-shot rules live in one pure module, `src/lib/helpers/inspectionFlags.ts` (`flagForShot`, `pendingFlagForShot`, `flagCardState`, `shotForFlag`), and the window in `src/lib/helpers/flagWindow.ts`. The components stay wiring. | The three states and their precedence are the feature's only real logic; in a pure module they are tested, and the card/list/dialog phases become presentational and cheap. | APPROVED |
| D8 | The pending state lives in `InspectionPage` as `pendingFlags: PendingFlag[]`, not a single value. | Point 8 hides only the *flagged* shot's button, so a guest may legitimately leave one report unconfirmed, walk to another room and report there. A single slot would silently discard the first. | APPROVED |
| D9 | `FlagContentForm` becomes presentational: it loses its `useMutation` and `toast`, and gains `onSubmit(data: FlagFormData)`. The POST moves to `InspectionPage`. | D1 forbids a write at submit time, and the form is the thing that would make one. Keeping the mutation there and merely not firing it would leave the only call site of the write inside a component that must not write. | APPROVED |
| D10 | Accept error paths: `409` → clear the pending **and** invalidate (the saved flag then renders); `400 FLAG_WINDOW_EXPIRED` → clear the pending, **force the window closed in local state**, and invalidate; anything else → keep the pending and toast the failure. | The three are different facts: someone else already flagged it, the window closed while the guest was typing, or the request failed and the report is still theirs to retry. Clearing on the first two stops a stale card from masking a saved flag or offering a button that can only fail again. The window case needs the local override because the window is memoised at render (D16) and would otherwise read as open, putting the button straight back. | APPROVED |
| D11 | Colours come from `StatusChip`'s existing tone map, which this feature **exports** as `TONE_CLASSES`: `danger` for the report box, `warning` for the info box. | The doc asks for red-on-lighter-red and a yellow warning; the app already has both, and `StatusChip`'s own comment fixes the rule that a tone is one colour everywhere. Exporting the map avoids a fourth copy of it. Shared-component export → call out in the PR. | APPROVED |
| D12 | The host components resolve reason names by reusing `flagContentForm.reasons.<reason>.label` from the `guest` namespace, via `useTranslation(["host", "guest"])`. | One source of truth for the five reason names; a second copy in `host.json` is a translation that can drift. The precedent is `FlagContentForm`'s own `useTranslation(["guest", "assets"])`. | APPROVED |
| D13 | `flagContentForm.toast.flaggedSuccess` and `flaggedDescription` are **deleted** from all four locales and replaced by `flagNotice.toast.readyTitle` / `readyDescription`. `targetAssets`, `targetThisItem` and `buttons.gotIt` are kept and reused. | Their copy claims the report was saved, which D1 makes false at the moment they are shown. The other three still describe what happens accurately. | APPROVED |
| D14 | The `de`, `tr` and `sr-Latn` values are **hand-written**. `npm run i18n:translate` is not relied on. | The translate API was IP-banned during feature/56 and the last two features hand-translated; a phase that depends on it is a phase that blocks. | APPROVED |
| D15 | The `sr-Latn` `flagContentForm` values are **repaired** in the phase that first renders them: the seven `reasons.*` values are re-slotted (p2), and `buttons.gotIt` plus `toast.failedTitle`/`failedDefaultMessage` are rewritten (p3). | Verified: the `sr-Latn` reason values are **shifted one slot** from `damaged.label` onward — each holds the *next* key's meaning, and `other.label` is duplicated at the end — so this is a re-slotting of strings that are already good Serbian, not a re-translation. `buttons.gotIt` holds a whole sentence where `en` says "Got it". The card renders the reason label, so the shift becomes visible through this feature, and `localeIntegrity` cannot see a wrong-but-present value. | APPROVED |
| D16 | The flag window is captured once per render: `useMemo(() => isFlagWindowOpen(reservation, Date.now()), [reservation])`. | Matches `actionWindows`' "captured once by the caller at render" rule. A page open across the boundary keeps offering the button until the next load, where the API's `400` is the backstop — cheaper than a timer for a 6-hour window. | APPROVED |
| D17 | A missing or unreadable check-in **closes** the window (`isFlagWindowOpen` → `false`). | It is what the API does with a date it cannot read, so the two agree in the degenerate case rather than showing a form the API will refuse. The frontend always requests `detailed: true`, so this is a guard, not a state users reach. | APPROVED |
| D18 | Keys: guest under `flagNotice.*` in `guest.json`; host under `reservationPage.guestFlags.*` and `reservationPage.guestFlagDialog.*` in `host.json`. No new namespace. | A new namespace means new files in four locales for two surfaces that each already have a home. | APPROVED |
| D19 | One commit per phase; docs committed separately from code. | The skill's division of labour; this repo has no hooks, so nothing else enforces it. | APPROVED |
| D20 | Phases 2 and 5 take **no test step**; phases 1, 3 and 4 do. | p1 holds all the pure rules; p3 adds the card's only interaction (accept/decline); p4 adds the host list's empty and populated states. p2 renders a card from already-tested rules, and p5 is a dialog over already-loaded data — both presentational, per the skill's test rule. | APPROVED |
| D21 | A report naming **no item** is legal and renders no item chips — not an empty chip row and not a placeholder. | `assetIds` defaults to `[]` and the form's picker is optional, so this is the common case, not an edge case. | APPROVED |
| D22 | A flag whose `shotId` is null renders in the host list under `reservationPage.guestFlags.noShot`, and its dialog shows no photo. | The API accepts a null shot and allows one such flag per inspection. Dropping it would lose a report the guest can see nowhere else. | APPROVED |

---

## Rejected alternatives

| ID | Alternative | Why rejected |
| --- | --- | --- |
| R1 | POST the report as a draft (`status: 'pending'`) and confirm it with a second call. | Needs a new endpoint in `covera-hono` to confirm, and the create endpoint is public and unauthenticated, so anyone holding the link could still write drafts — the draft state buys no safety over a local one. |
| R2 | Add `flags` to the reservation payload so the host page needs no second read. | A `covera-hono` change plus an `api:generate` run, to save one request that the route already declares. D2. |
| R3 | Gate the flag button on the API's `400` instead of a client-side window. | The operator chose the explanation. A guest who fills in a form and is then refused has lost the work. |
| R4 | Put the flag window in `actionWindows.ts` as a fifth window. | That module's four windows are the host's and are bounded by neighbouring stays; it imports `claimDeadline` and `proofWindow`, which would be pulled into the public guest page's chunk for one comparison. |
| R5 | Give the notice card the whole `flags` array and let it find its own flag. | Then every shot's card re-scans the array and the "one flag per shot" rule is expressed in JSX instead of in `flagForShot`, where it is tested. The caller (`RoomDetails`) already iterates shots. |
| R6 | Keep the mutation inside `FlagContentForm` and have it write only when a flag says "accepted". | Leaves the only call site of the write inside the component that must not perform it, and puts a mode flag on a form for no gain. |

---

## Checklist — closed

**Shape**
- Route path: unchanged. Both surfaces are existing routes (`/inspection/:id`, and the host reservation page).
- Route table: **not edited** (D3). The reservation route already declares the `inspection` resource.
- Capability: `public` (guest page, unchanged) and `canOpenHost` (reservation page, unchanged).
- New path params: none. `params.ts` / `paths.ts` untouched.
- Component location: `src/components/guest/` (card), `src/components/host/` (list, dialog), `src/components/forms/` (existing form), `src/lib/helpers/` (pure rules).
- Server state vs local: the API holds saved flags (`useInspection`); `pendingFlags` is `useState` in `InspectionPage` and deliberately survives no reload.
- `QUERY_ACTIONS`: reuse `INSPECTION_GET_BY_ID`. No new entry.

**API**
- `postInspectionsByIdFlags` (Accept only) and `getInspectionsById` (`detailed: true`).
- The backend already exposes both. **No phase is blocked.**
- `npm run api:generate` is **not** needed and must not run (it needs a reachable backend and would rewrite committed output).
- Auth: anonymous for both — the guest page has no session, and the host's read reuses the same hook rather than adding a `withAuth()` variant.
- Unverifiable phases: none. Every acceptance criterion is `npm run gate`, a `grep`, or a `node -e` dump.

**Auth and routing**
- Reached by: any visitor with the inspection UUID (`/inspection/:id`), and a signed-in host (`canOpenHost`).
- Deliberately public: `/inspection/:id` already is, and the comment in `routes/public.ts` says why.

**States**
- Loading: the guest page's existing gate; the host list renders nothing until the detailed read resolves.
- Empty: the host list with an inspection but no flags (row 7); the guest's "no report" state is the flag button itself (row 1).
- Error: the detailed read's rejection leaves the host section as it is today (message, no list); accept failures follow D10.
- Success: the saved card (row 3).
- Optimistic vs pessimistic: **pessimistic** on Accept. No optimistic flag is written into the query cache — the invalidated read is the source of truth, which is what makes `409` correct without special handling.

**Copy and i18n**
- Namespaces: `guest` (existing) and `host` (existing).
- Key names: decided, in D18 and in each phase's `Do`.
- Translations: hand-written in all four locales (D14); `localeIntegrity`'s English-identical ratchet must not rise.

**Forms**
- Schema stays in `FlagContentForm.tsx` (colocated, unchanged location), still resolved through `@hookform/resolvers`.
- Field messages: the existing `flagContentForm.validation.*` keys.
- The form duplicates no backend rule; the window is a UI affordance and the API remains the judge.

**Evidence**
- Testable logic: p1's two helpers. Tests required and written verbatim.
- Exempt: p2, p5 (D20). p3 and p4 take interaction/state tests.
- Location: `*.test.ts(x)` beside the module.

**Process**
- Commit granularity: one per phase (D19).
- Doc update: this file, the spec, and the plan directory only. `docs/guest-flag-improvement.md` is the operator's source and is not edited.
- Shared components changed: `StatusChip` gains an export (D11); `RoomPhotoItem` and `RoomDetails` change props. All three are called out in the PR.

---

## Facts verified while writing this (with the command that verified them)

| Fact | Verified by | Result |
| --- | --- | --- |
| Baseline gate is green | `npm run gate` | exit 0 · **83 files / 799 passed + 1 skipped** |
| Only one flag endpoint is generated | `grep -n "Flag" src/api/generated/requests/sdk.gen.ts` | `postInspectionsByIdFlags` only — no get/patch/delete |
| Flags are readable on the detailed read | `sed -n '355,365p' src/api/generated/requests/types.gen.ts` | `DetailedInspection.flags?: Array<InspectionFlag>` |
| The reservation's own inspection carries no flags | `sed -n '2045,2075p' src/api/generated/requests/types.gen.ts` | `GetInspectionsReservationByReservationIdResponses = { 200: Inspection }` |
| The frontend already asks for `detailed` | `grep -rn "detailed" src/ \| grep -v generated` | one hit: `src/lib/api/queries/inspection.ts:24` |
| `useInspection` has exactly one caller today | `grep -rn "useInspection" src/` | `src/pages/InspectionPage.tsx:42` (host read is new, D3) |
| The reservation route already declares the inspection resource | `grep -n "resource: \"inspection\"" src/lib/router/routes/host.ts` | present, `params: () => null` |
| The flag window is 6h and its precedence is alternative-first | `sed -n '290,360p' covera-hono/src/core/utils/db-validator.ts` + `sed -n '29,45p' .../inspections.route.ts` | `maxHoursWindow: 6`; `effectiveCheckIn = alternative (if real) ?? checkInDatetime` |
| The API allows a null `shotId`, keyed as `""` | same route handler | `shotId: body.shotId \|\| ""` |
| `StatusChip` does not export its tone map | `grep -n "TONE_CLASSES" src/components/shared/StatusChip.tsx` | declared `const`, not exported (D11 adds the export) |
| `RoomPhotoItem` has two call sites | `grep -rn "RoomPhotoItem" src/` | `RoomDetails.tsx` (guest) and `ReservationPhotoGallery.tsx` (`mode="host"`) |
| The rooms-step `flags` prop is unused | `grep -n "flags" src/components/guest/RoomFlowItem.tsx` | declared, never read → out of scope |
| No flag keys exist for the host surface | `grep -rn "flag" public/locales/en/host.json` | only `messageTemplate` / `guestMessage.hint` prose |
| `sr-Latn/guest.json` reason + toast values are misaligned | `sed -n '10,55p' public/locales/sr-Latn/guest.json` beside the same range of `en/guest.json` | confirmed: the seven `reasons.*` values from `damaged.label` are shifted one slot; `other.label` duplicated; `buttons.gotIt` = a full sentence; `toast.flaggedSuccess` holds `en`'s `failedTitle` text (D15) |
