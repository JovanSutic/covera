# Inspection guide refinement — plan index

Executes [`docs/inspection-guide-refinement.md`](../inspection-guide-refinement.md) (spec) and
[`docs/inspection-guide-refinement.decisions.md`](../inspection-guide-refinement.decisions.md)
(D1–D56).

**Two repositories.** `p1`–`p3` run in `covera-hono`; `p4`–`p8` run in `covera`. Every step names
its repo. The plan directory itself lives in `covera` (`docs/inspection-guide-refinement/`).

**Baselines, measured 2026-12-10, both green:**

| Repo | Branch | Gate | Baseline |
| --- | --- | --- | --- |
| `covera-hono` | new `feature/58_inspection-guide-refinement` off `origin/develop` (`7b21388`) | `npm run gate` | **845 tests passing** |
| `covera` | `feature/58_inspection-guide-refinement` (exists) | `npm run gate` | **75 files / 733 passed + 1 skipped** |

The `+1 skipped` is `bundleBudget.test.ts`, which skips when `dist/` is absent. **A stale `dist/`
was present at kickoff and made the gate red** (entry chunk 94,862 gzip > 94,208). It was an
untracked Dec 9 build and was removed; if the gate goes red on that test again, the cause is a
stale `dist/`, not this feature. Do not "fix" it by raising the budget.

**Do not run `npm run build` in `covera`.** Its `prebuild` hook runs `npm run api:generate`, which
fetches over the network and rewrites `src/api/generated/`. `p4` regenerates the client
deliberately, once, against a local server; nothing else may.

**`covera-hono`'s tree is dirty at kickoff** — five uncommitted `src/docs/dev-environments*` edits
from feature 57. They belong to another feature. Commit or stash them before `p1`, or `p1`'s commit
swallows them.

## Phases

| Phase | Repo | Files touched | Outcome | Needs |
| --- | --- | --- | --- | --- |
| p1 | covera-hono | `db/schema/reservations.ts`, `drizzle/` (generated), `core/utils/stay-window.ts` (+test), `modules/reservations/{errors,service,contract,route}.ts` (+2 tests) | `photos_approved` exists; `POST /reservations/{id}/photos/approve` locks **and** covers, or refuses with a reason | — |
| p2 | covera-hono | `modules/apartments/{service,route}.ts` (+test), `modules/reservations/reservations.schema.ts` (+test) | Submit stops covering; confirm refuses when locked or past check-in; a retake replaces the row in place and deletes the old R2 object | p1 |
| p3 | covera-hono | `core/utils/stay-window.ts`, `modules/incidents/incidents.service.ts`, `modules/reservations/{service,contract,route}.ts` (+test) | `GET /reservations/{id}/reference-photos` answers the whole stay in one call | p1 |
| p4 | covera | `src/api/generated/**`, `lib/helpers/proofWindow.ts` (+test), `lib/helpers/proofSummary.ts` (+test), `hooks/useReservationActions.ts`, `pages/host/ReservationPage.tsx`, every test fixture `tsc` names, all four locales | Client regenerated; the window has `APPROVED`, ends at check-in, and no longer closes on `hasPhotoProof` | p1–p3, local API running |
| p5 | covera | `pages/InspectionGuidePage.tsx`, `lib/api/specialAccess.ts`, `lib/router/routes/public.ts`, all four locales | Title/subtitle, the apartment name, and the two old sections gone | p4 |
| p6 | covera | `components/host/guide/ShotStepPanel.tsx` (+test), `lib/helpers/shotAssets.ts` (new +test), `lib/api/queries/referencePhotos.ts` (new), `lib/api/queryKeys.ts`, `lib/api/queries/{registry,manifest}.ts`, `lib/api/specialAccess.ts`, `lib/router/routes/public.ts`, all four locales | The unified card: instructions, required content, previous photo | p4, p5 |
| p7 | covera | `pages/InspectionGuidePage.tsx`, `lib/helpers/guideFlow.ts` (+test), `lib/helpers/prepopulateShots.ts` (new +test), `lib/api/submitPhotoProofs.ts`, `components/host/guide/{GuideReviewScreen,InspectionGuideFlow}.tsx`, `lib/router/routes/public.ts`, all four locales | Existing photos prepopulate; only retaken shots are uploaded | p6 |
| p8 | covera | `components/host/ReservationProofSection.tsx` (+test), `lib/helpers/proofSummary.ts` (+test), `lib/router/routes/host.ts`, all four locales | The host's Approve Photos control | p4 |

## Dependency graph

- **p2 needs p1** — the confirm guard reads `reservations.photosApproved`, which p1 adds.
- **p3 needs p1** — the reference read shares p1's `effectiveCheckIn` helper, which is what defines
  "an earlier stay" relative to *this* reservation.
- **p4 needs p1–p3** — `npm run api:generate` writes one document. Regenerating after only part of
  the contract has landed means regenerating again, and a second regeneration is a second chance to
  hand-edit the output.
- **p4 needs the API running locally.** `npm run dev` in `covera-hono` serves
  `http://localhost:3000/openapi.json`. `covera`'s `.env` must point `VITE_API_DOCS_URL` at it.
  **This is an operator step, not a step in any phase** — see Halt conditions.
- **p5 needs p4** — the page renders the window state, which p4 renames.
- **p6 needs p4 and p5** — the card renders the window state (p4) inside the page shell (p5), and
  reads the reference-photos client function p4 generates.
- **p7 needs p6** — prepopulation and the dirty-shot predicate are what the card's captured state
  means; building them before the card exists means writing them twice.
- **p8 needs p4** only. It is independent of p5–p7 and may be executed at any point after p4.

p1 → p2 → p3 → p4 → p5 → p6 → p7 is strictly sequential. p8 is the one phase that can move.

## Invariants — check after every phase

The skill's nine, plus:

10. **`getProofWindowState` is still the only computation of "may this host take shots."** No
    surface may gain a second one.
11. **A guest never reaches `withAuth()`.** Every read on the `?accessId=` branch goes through
    `publicApi()`. p5, p6 and p7 each add one; each must follow `specialAccess.ts`'s pattern.
12. **`photosApproved` is read from the reservation, never inferred from `status`.** They are
    written together, but `status` has four other values and is host-editable.
13. **`en ⊆ <locale>` for every new key, in all four locales, in the phase that adds it.** The
    `localeIntegrity` ratchet (de 57 / tr 39 / sr-Latn 40) may rise by at most +1 per locale, only
    from a key this feature adds, which the report must name (D55). Expected raise: **0**.
14. **`apartment_images` has at most one active row per `(reservationId, shotId)`** after any
    confirm call (p2).
15. **`src/api/generated/` is written by `npm run api:generate` and by nothing else.** p4 is the
    only phase allowed to touch it, and only by running that command.

## Execution protocol

```
You are executing a pre-written plan, one phase at a time. Do not design, redesign, or improve it.

SOURCES
- docs/inspection-guide-refinement/00-index.md — read ONCE at the start (dependencies, invariants, halt conditions).
- docs/inspection-guide-refinement/p<N>.md — read ONLY the phase file you are about to execute.
- docs/inspection-guide-refinement.decisions.md — read ONCE. If a decision is missing, HALT; do not decide it.

SCOPE
- Execute phases 1–8 in order. Stop at the phase boundary. p8 may run any time after p4.

PRECONDITION
- In the phase's repo: `npm run gate` must pass. If not, STOP and report.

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
- the generated client does not export the request function a step assumes;
- `npm run api:generate` cannot reach `VITE_API_DOCS_URL` (p4 step 4.1) — do NOT hand-write the
  generated files, and do NOT point the generator at deployed dev instead;
- a locale-integrity count would need a ratchet raise larger than D55 allows.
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

## Commit convention

One commit per phase, in that phase's repo, at the phase boundary, after that repo's gate is green.
Docs commits separate from code commits. `docs/inspection-guide-refinement.md`, its `.decisions.md`
and this directory are `covera` docs and land in their own commit before p1.

## Operator preconditions — not phase steps

1. `covera-hono`: commit or stash the five `src/docs/dev-environments*` edits, then
   `git checkout -b feature/58_inspection-guide-refinement origin/develop`.
2. `covera`: commit the three plan docs (spec, decisions, this directory) on their own.
3. Before p4: `npm run dev` in `covera-hono`, and `covera`'s `.env` carrying
   `VITE_API_DOCS_URL=http://localhost:3000/openapi.json`.
4. Before p1 lands on `develop`: apply the p1 migration to the dev database.

## Definition of ready-to-execute

- [x] Spec exists, "Open questions" is empty
- [x] Every decision has an ID and an approved status; no "decide later"
- [x] Every phase has a test step (D53)
- [x] This file has the phase table, dependency graph, invariants and the protocol
- [x] Every phase file is at or under 400 lines — **p6 is 404**, four lines over the soft limit.
      Recorded rather than restructured: p6 carries two verbatim helpers plus their two test files
      (step 6.1) and the ten-row locale table (step 6.3), and splitting it would put the card's
      props in one phase and its render in the next, which is the split that makes an executor
      guess. The hard stop is 1,000; 404 is a judgement call, and this is the reason.
- [x] `node scripts/plan-budget.mjs` exits 0
- [x] No step has a `Goal` field; every step has Touch / Do / Accept / Verify
- [x] Every Accept is a command or a grep with a stated expected result
- [x] `npm run gate` is green on both baselines
