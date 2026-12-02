# Pre-launch prep — execution index

Spec: [../pre-launch-prep.spec.md](../pre-launch-prep.spec.md) · Decisions:
[../pre-launch-prep.decisions.md](../pre-launch-prep.decisions.md) · Source of intent:
[../pre-launch-prep.md](../pre-launch-prep.md) (untouched)

**Plan budget:** ≤ 150K characters and ≤ 4,000 lines in total · ≤ 400 lines per phase file (hard stop
1,000) · ≤ 130 lines verbatim code in a logic phase, ≤ 40 specified surface in a surface phase ·
≤ 250 lines in any one block.
The plan is done when `node scripts/plan-budget.mjs docs/pre-launch-prep/*.md` runs clean and the
decisions are closed. An over-budget plan is **cut**, never carried into execution.

**Two repositories.** Phases 1–2 land in `C:\Users\Jovan\Desktop\bets\covera-hono`; phases 3–10 land
in `C:\Users\Jovan\Desktop\bets\covera`. They are separate git repos under one working directory.
The gate is `npm run gate` in whichever repo the phase touches — and the two gates are **not the
same command**: covera-hono's also runs five structural rules and a contract lint.

## Phases

| Phase | Repo | File | Touches | Outcome | Requires |
| --- | --- | --- | --- | --- | --- |
| 1 | hono | [p1.md](./p1.md) | `db/schema/apartments.ts`, `drizzle/*`, `apartments.{schema,contract,route,service}.ts` | Apartment carries `checkInTime`/`checkOutTime`; `PATCH /apartments/{id}` exists | — |
| 2 | hono | [p2.md](./p2.md) | `incidents/zip.ts` (new), `incidents.{schema,contract,route,service}.ts` | `GET /incidents/{id}/evidence/archive` streams a zip of the claim's evidence | — |
| 3 | covera | [p3.md](./p3.md) | `src/api/generated/**`, `CreateReservationForm.tsx`, locales | The reservation create form asks for **dates**; times come from the apartment | 1 |
| 4 | covera | [p4.md](./p4.md) | `CreateApartmentForm.tsx`, `EditApartmentForm.tsx` (new), `ApartmentsSection.tsx`, locales | Admin sets and edits an apartment's times | 3 |
| 5 | covera | [p5.md](./p5.md) | `reservationDates.ts`, `ReservationTimeSection.tsx`, locales | The alternative check-in/out editor takes a **time** | 3 |
| 6 | covera | [p6.md](./p6.md) | `ForgotPasswordPage.tsx` (new), `ForgotPasswordForm.tsx` (new), `LoginForm.tsx`, `public.ts`, locales | A host who forgot their password can recover it | — |
| 7 | covera | [p7.md](./p7.md) | `incidentEvidenceDownload.ts` (new), `ClaimEvidenceExport.tsx` (new), `IncidentPage.tsx`, locales | The claim's photos download as one named bundle | 2, 4 |
| 8 | covera | [p8.md](./p8.md) | `formatShortDate.ts` (new), `ReservationsTable.tsx`, `DataTable.tsx`, `component.types.ts`, locales | The reservation list is readable on a phone | — |
| 9 | covera | [p9.md](./p9.md) | `ExpendableImage.tsx` | The image placeholder says it is loading | — |
| 10 | covera | [p10.md](./p10.md) | `accessLinkUrl.ts`, `inspectionGuestUrl.ts`, `lang.ts`, `Header.tsx`, 3 components, locales | Each shared link can be sent in a chosen language | — |

## Dependency rules

- **3, 4, 5 depend on 1 — and specifically on 1 having been regenerated.** `checkInTime`,
  `checkOutTime` and `patchApartmentsById` do not exist in `src/api/generated/` until phase 3 runs
  `npm run api:generate`. Phase 1 must be **merged and reachable at `VITE_API_DOCS_URL`** first, or
  phases 3–5 cannot start at all. This is the plan's one hard cross-repo edge.
- **7 depends on 2** (the endpoint it calls) and on **4** (it reads `item.asset.name` for the
  filenames — the items already carry `asset`, so this is a data dependency, not a code one: 7 can
  be written without 4, but it can only be *verified* against a claim that has assets attached).
- 6, 8, 9, 10 depend on nothing. They are contract-independent and can land first if the backend is
  not ready — run 6, 8, 9, 10 before 3 in that case.
- A legal landing order: 1 → 2 → 3 → 4 → 5 → 7, with 6, 8, 9, 10 anywhere.

**If the backend is not ready:** phases 3, 4, 5 and 7 are blocked. Do not hand-edit
`src/api/generated/` to work around it (invariant 1) — it is excluded from the compiler and the next
`api:generate` destroys the edit. Start at 6, 8, 9, 10 and report.

## Invariants — check at every phase boundary

1. `src/api/generated/` is not hand-edited; regenerate with `npm run api:generate` instead.
2. No hardcoded user-facing strings — every key exists in `en`, `de`, `tr`, and `sr-Latn`.
3. No secret in a `VITE_` env var; everything so prefixed ships to the browser.
4. Routes live in the route tables (`src/lib/router/routes/{host,admin,public}.ts`) as
   `page: () => import(...)` entries with a `requires` capability; `src/App.tsx` only mounts the router.
5. Query keys come from `QUERY_ACTIONS`; no string literals at call sites.
6. Network calls go through `withAuth()` / `publicApi()`.
7. Mutations invalidate the keys they changed.
8. Forms validate with a zod schema resolved through `@hookform/resolvers`.
9. **Feature-specific:** the reservation table and its API contract are unchanged. `checkInDatetime`,
   `checkOutDatetime`, `alternativeCheckInDatetime`, `alternativeCheckOutDatetime` remain full
   `timestamptz` and the FE composes them. No step may alter the reservation schema.
10. **Feature-specific:** a guest holding only an `accessId` never reaches `withAuth()`
    (feature/54 invariant 11). Phase 7's download button is behind `canOpenHost`, so it is
    unaffected — but do not add it to the access-link page.
11. **Feature-specific:** no image is ever re-encoded. The archive copies stored bytes exactly, or
    the EXIF is lost and source item 3 is not satisfied.

## Execution protocol

```
You are executing a pre-written plan, one phase at a time. Do not design, redesign, or improve it.

SOURCES
- docs/pre-launch-prep/00-index.md — read ONCE at the start (dependencies, invariants, halt conditions).
- docs/pre-launch-prep/p<N>.md — read ONLY the phase file you are about to execute.
- docs/pre-launch-prep.decisions.md — read ONCE. If a decision is missing, HALT; do not decide it.

SCOPE
- Execute phases <A>–<B> in order. Stop at the phase boundary.
- Phases 1–2 run in the covera-hono repo; phases 3–10 in the covera repo.

PRECONDITION
- `npm run gate` must pass in the repo the phase touches. If not, STOP and report.

PER STEP
1. Read the step's Touch / Do / Accept / Verify.
2. Make exactly the change in Do. Files outside Touch are off-limits.
3. Run Verify (`npm run gate` unless the step says otherwise).
4. Walk Accept bullets against real command output, not intent.
5. Report in the fixed format. Then the next step.

FIDELITY
- Do blocks are exact. Reproduce verbatim. If one does not compile or does not match its target
  file, STOP and report the mismatch — do not improvise a substitute.
- Do not rename, reformat, reorder, or "clean up" given code.
- Line numbers in the plan are hints measured on a past date. Locate by symbol.

BATCHING
- Group steps that touch the same file into one read + one write, unless a step's Accept must be
  observed before the next step runs. Say which steps you grouped.

HALT AND ASK — do not guess — when:
- the gate is red and one honest fix attempt does not clear it;
- the plan contradicts the actual code in a way that changes observable behaviour;
- completing a step needs a file outside Touch;
- a decision the plan does not cover changes observable behaviour;
- a step needs a translation key that does not exist in any locale file;
- the generated client does not export the request function a step assumes.
Report: raw output, file and symbol, the options you see, your recommendation.

OUT OF SCOPE
- Anything no step asks for. Collect it in one `Noticed, untouched:` line. Do not fix it.

REPORT — one block per step, nothing longer
Step <N.M> — done | blocked
Touch:   <files>
Verify:  <command> → <result>
Accept:  <bullet> ✓ <evidence>   (one line each)
Noticed: <unrelated issues, untouched>

Do not summarize the plan back, restate code you wrote, or ask whether to continue between steps.
```

### Division of labour

- **Executor:** edits, runs `npm run gate` per step, never commits.
- **Operator:** runs `npm run gate` at each phase boundary and makes one commit per phase (D40), per
  repo. Docs commits separate. Note that covera-hono **has** husky and lint-staged while covera has
  no hooks and no CI, so nothing runs a check on covera unless it is typed.
- Clear context at phase boundaries, not mid-phase.
- Tier the model per step: cheap for the verbatim logic steps (1.1, 1.4, 2.1, 2.2, 5.1, 8.1), strong
  for the route/service work in 1 and 2, the time-composition in 5, and review.

## Test plan for this feature

| Phase | Test file | What it proves |
| --- | --- | --- |
| 1 | `src/modules/apartments/apartments.test.ts` (extend) | times persist on create; `PATCH` updates them and 404s an unknown id |
| 2 | `src/modules/incidents/zip.test.ts` (new) | CRC-32 matches the standard vector; the stream emits valid zip structure; names are safe and unique |
| 5 | `src/lib/validations/reservationDates.test.ts` (extend) | `HH:MM` → instant composition, including the same-day rollover (D5) |
| 6 | `src/lib/validations/passwords.test.ts` (new) | the recovery schemas accept and reject as specified |
| 7 | `src/lib/helpers/incidentEvidenceDownload.test.ts` (new) | filename slugs, de-duplication, and the empty-claim guard |
| 8 | `src/lib/helpers/formatShortDate.test.ts` (new) | `Nov 30` shape, locale passthrough, invalid input |

Phases **2, 6, 9, 10** carry testable logic and therefore carry a test step. Phases **3, 4, 7, 8**
also do; **9 and 10 are the only exempt phases** — 9 is a render change inside an existing
component and 10 is dropdown wiring over two already-tested builders. D39 records the opt-out; there
is no silent exemption.

## Halt conditions

- Gate red and one honest fix attempt does not clear it
- The plan contradicts the code in a way that changes observable behaviour
- The step needs a file outside its Touch list
- A decision the plan does not cover changes observable behaviour
- A step needs a translation key that exists in no locale file
- The generated client does not export the request function a step assumes
- `npm run api:generate` cannot reach the backend, so phases 3–5 cannot see the new fields

Report raw output, file and symbol, the options, and a recommendation. Do not proceed past it.

## Definition of done

- [ ] `npm run gate` green in **both** repos
- [ ] Every phase with testable logic landed its test; no test work deferred to review
- [ ] Every decision in `../pre-launch-prep.decisions.md` is `APPROVED` and reflected in the code
- [ ] Every new i18n key is present in `en`, `de`, `tr`, and `sr-Latn`
- [ ] No hand-edits under `src/api/generated/`
- [ ] The reservation schema and its API contract are byte-for-byte unchanged (invariant 9)
- [ ] The archive copies bytes without re-encoding (invariant 11)
- [ ] Docs commit separate from code commits, in both repos
- [ ] No phase file exceeded its budget; no scratch files left in either repo
