# Pre-homepage prep — decisions

Every row was closed before execution. Status `approved` = the operator's answer on 2026-12-04 or
the planner's recommendation, which the operator approved with the plan.

## Issue 1 — alternative times

| ID | Decision | Rationale | Status |
| --- | --- | --- | --- |
| D1 | The alternative check-in's floor is the **booked check-in, inclusive**. The "must be in the future" rule (`isFutureDatetime` on both fields) is **deleted**. | The operator's case is a guest who arrived late: a host recording 23:00 for a 15:00 booking cannot be refused for the time being past. `canEdit` (D7) is what bounds the editor in time, not a clock comparison inside the validator. | approved |
| D2 | Ceilings: alternative check-in ≤ booked check-in **+ 8 h** (unchanged); alternative check-out ≤ booked check-out **+ 2 h** (was + 8 h). | The operator's words: "shouldn't be before the check in for the alternative check in, and only 2 hours after checkout for the checkout". | approved |
| D3 | The alternative check-out's floor is the **alternative check-in** (the existing `altCheckOutAfterAltCheckIn` rule), not the booked check-out. | Only a complete pair can be ordered; a lone check-out is still legal, which is the behaviour that shipped. | approved |
| D4 | `validateAlternativeTimes` **loses its `now` parameter**, and `isFutureDatetime` is deleted from the module. | Nothing else calls it. Leaving an unused parameter would trip eslint's `no-unused-vars` (this repo's flat config has no `argsIgnorePattern`). | approved |
| D5 | The failure → field mapping moves **into the module** as `ALTERNATIVE_FAILURE_FIELD`, replacing the ternary inline in the component. | It is the rule for "which input shows this error", so it belongs beside `ALTERNATIVE_DATE_MESSAGE_KEYS`, and it is then unit-tested rather than transcribed. | approved |
| D6 | Message keys become `altCheckInInvalid`, `altCheckOutInvalid`, `altCheckInTooEarly`, `altCheckInTooLate`, `altCheckOutTooLate`, `altCheckOutAfterAltCheckIn`; the dead `checkInFuture` key is deleted. The `*Future` names go (their message, "must be in the future", is no longer the rule they describe — they now mean "unusable input"). | A key whose name contradicts its message is a trap for the next reader. All four locales are edited together, which is what `localeParity.test.ts` (`en ⊆ locale`) requires and does not check in reverse. | approved |
| D7 | `canEdit` becomes `!proofWindow.isPast` — "the stay has not ended". | Operator's pick ("Yes, until the stay ends"). `isPast` is already `proofWindow.ts`'s answer for the **effective** check-out, so the page adds no second derivation. Rejected: bounding on the booked check-out (narrower than asked) and on the proof window's grace (the window can be reopened by the very edit being made). | approved |
| D8 | The editor is a **`Modal`** (`src/components/Modal.tsx`), opened by a `SectionCard` action button. The inline form is **removed**, not kept alongside. | The operator asked for a dialog. Two editors for one value is the drift this repo removes elsewhere. `Modal` already brings the backdrop, Escape, the scroll lock and `role="dialog"`. | approved |
| D9 | Escaping or clicking the backdrop is a **cancel** — it must not save. | `Modal`'s `onClose` is the only close path; the form is not submitted by it. | approved |
| D10 | The two inputs keep `type="time"` and stay anchored to the **booked date** via `composeDateTime(localDateFrom(booked), time)`. | The operator: "user can only choose times. They will then align as date times when sent to the api." The composition is unchanged, so the stored value stays a full instant. | approved |
| D11 | `min` on the check-in input is the booked check-in's `HH:MM`; `max` is the booked + 8 h `HH:MM`. `max` on the check-out input is the booked check-out + 2 h `HH:MM`. A new exported `earliestAlternativeTimeOfDay` supplies the `min`. | The picker should not offer a value the rules reject. This is the existing `latestAlternativeTimeOfDay` idiom, plus its mirror. | approved |
| D12 | The dialog's Save reuses the **existing** mutation verbatim: `patchReservationsById` via `withAuth()`, body = the two composed fields, invalidating `RESERVATIONS_GET_BY_APARTMENT[apartmentId]` and `RESERVATIONS_GET_ID[reservationId]`, with the existing success/error toasts. | No new API surface, and the two invalidations are what make the page re-render with the new effective check-in — which is how "the alternative time of checkin should count" reaches the take-photos button. | approved |
| D13 | After a successful save the dialog closes; the form is re-seeded from the reservation on the next open. | The reservation query is the source of truth; the existing `useEffect` semantics are kept, scoped to "open the dialog". | approved |
| D14 | The 8-hour ceiling on the alternative **check-in** stays (D2), so a guest more than 8 h late cannot be recorded. | The operator chose this explicitly over removing the ceiling. Recorded as a known limit, not a defect. | accepted as-is |

## Issue 2 — the sign-in link

| ID | Decision | Rationale | Status |
| --- | --- | --- | --- |
| D15 | The condition is **"the visitor has no session"**, read with `useSession()` from `@/lib/router/AppContext`. `error.status === 401` is added to the existing 403 branch. | The frontend's denial is a session question — the router throws 403, and the operator's "401" is the API's word for the same fact. Adding 401 costs one condition and means a backend that starts answering 401 needs no second change. | approved |
| D16 | Signed out → the sign-in link; signed in with the wrong role → the existing "Back to Home" link. | Operator's pick. A signed-in wrong-role user has no reason to be sent to a login form. | approved |
| D17 | The sign-in link targets `appPaths.login` through `buildPath` + `withLang`, and its label is the existing key `errorPage.backToHome`'s sibling — `header.signIn` (already "Sign in" / "Anmelden" / … in all four locales). | No new locale key, so no parity or ratchet risk. Rejected alternative: a new `errorPage.signInToContinue` key, which buys copy the page does not need. | approved |
| D18 | **No return-to-destination parameter.** The link goes to `/login`. | Operator's preview shows a plain link. A redirect parameter would mean `LoginForm` reading and validating an untrusted path, which is real scope for a case the operator did not raise. Recorded as out of scope in the spec. | approved |
| D19 | Only `ErrorPage.tsx` changes. `RouteError.tsx`'s 403 branch is left untouched. | No route in the tree can reach it: a denied route throws in its **section group's** loader, and the group has no `errorElement`, so the error rises to the root route's `backstopElement` — `ErrorPage`. (`RouteError` is reachable for its **404** branch, from a rejected param, which is why it stays.) | approved |

## Issue 3 — the login-page language switcher

| ID | Decision | Rationale | Status |
| --- | --- | --- | --- |
| D20 | A new `src/components/shared/LanguageLinks.tsx` renders four `<button>`s (EN DE TR SR) from `LANGUAGE_OPTIONS`; the active one is emphasised and carries `aria-current="true"`. | The operator's preview: "Tiny text links … the active one is emphasised". `LANGUAGE_OPTIONS` is the single list (D33 of pre-launch prep); a fourth copy of the four codes is what that decision exists to prevent. Buttons, not a select: four visible options beat a menu for four items. | approved |
| D21 | Clicking writes `?lang=` with the Header's exact rule — `en` **removes** the parameter, everything else sets it — via `setSearchParams(next, { replace: true })`, and calls `i18n.changeLanguage(code)` **first**. | `replace: true` keeps the login page out of history. Changing the language before touching the URL is the ordering the Header's comment records as a bug fix: `en` deletes the param, and a stale `i18n.language` would resolve `currentLang` back to the old language. | approved |
| D22 | The control sits in the page's top-right corner, absolutely positioned inside the existing wrapper, and its `aria-label` is the existing `header.language` key. | "Very subtle". The key exists in all four locales ("Language", "Sprache", "Dil", "Jezik"), so this adds no locale work at all. | approved |
| D23 | The page's heading, subtitle, form and layout are otherwise untouched. | Issue 3 is one control, not a redesign. | approved |

## Test placement

| ID | Decision | Rationale | Status |
| --- | --- | --- | --- |
| D24 | **p1** rewrites `src/lib/validations/reservationDates.test.ts` in place — the rules are pure logic, so the test is the acceptance criterion. | The skill requires a test step for a phase whose `Do` is pure logic. | approved |
| D25 | **p2** adds no test. | Purely presentational: a `Modal` around two `type="time"` inputs whose saves, invalidations and validation are all owned by p1's tested module and the existing mutation. jsdom has no time picker, so a render test would assert markup, not behaviour. This is the explicit opt-out the skill requires. | approved |
| D26 | **p3** adds `src/pages/ErrorPage.test.tsx` (2 cases: signed out, signed in). | The observable fact — which link the page offers — is one assertion, and the page has no test today. | approved |
| D27 | **p4** adds `src/components/shared/LanguageLinks.test.tsx` (2 cases: the four options render; clicking writes the parameter). | The URL write is the only behaviour that is not the mocked `i18n`'s job. | approved |

## Cross-cutting

| ID | Decision | Rationale | Status |
| --- | --- | --- | --- |
| D28 | One commit per phase; plan docs in their own commit, before p1. | Repo convention; no hooks and no CI, so the gate is run by hand at each phase boundary. | approved |
| D29 | Baseline gate: **69 files / 698 tests** green on `feature/55_pre-homepage` (measured 2026-12-04). | Every phase's acceptance is measured against this. | verified |
| D30 | The plan directory is capped by `node scripts/plan-budget.mjs docs/pre-homepage-prep/*.md`. | The skill's stop condition. | approved |

## Amendment — 2026-12-05: the arrival ceiling and the editor's window

The operator reversed **D2** and **D14** after using the shipped feature, and **D7**'s
`canEdit` with them. The arrival bound is no longer a count of hours; it is the arrival day.

| ID | Decision | Rationale | Status |
| --- | --- | --- | --- |
| D31 | The alternative check-in's ceiling becomes the **end of the booked check-in's local calendar day** (23:59:59.999), replacing booked + 8 h. | A guest who walks in at 23:30 on a 15:00 booking is a real arrival; the 8-hour bound refused it, which is the thing the editor exists to record. For a 15:00 check-in the ceiling moves 23:00 → 23:59. | approved |
| D32 | `ALTERNATIVE_MAX_LATENESS_HOURS` is **deleted**; `latestAlternativeTime` and its two wrappers lose their default `maxHours`. A new `endOfLocalDay` carries the arrival bound, and `latestAlternativeCheckInTimeOfDay` renders it as the input's `max`. | A constant named for a rule that no longer exists is the trap D6 exists to prevent, and a defaulted `maxHours` would have silently become the *departure's* bound. | approved |
| D33 | `canEdit` becomes **`!proofWindow.hasSubmittedProofs && now <= endOfLocalDay(checkInDatetime)`** — the proof is still pending and the arrival day has not ended. `!proofWindow.isPast` goes. | The operator: "enabled only when there are no photo proofs yet … and until the end of the day of the checkin." The day is the **booked** check-in's, not the effective one's, because the alternative is composed against that date — anchoring on the effective value would let the bound move under the edit being made. | approved |
| D34 | The alternative check-out's ceiling stays booked + 2 h (D2, unchanged), and the pair rule is untouched. | The operator asked about the arrival only; a late arrival does not move the departure. | accepted as-is |

The spec's "Out of scope → the 8-hour ceiling on the alternative check-in" is superseded by D31,
and its `altCheckInTooLate` copy ("at most 8 hours after") by the day-based wording now in all
four locales.
