# Pre-homepage prep — plan index

Source of truth for intent: `docs/pre-homepage-prep.md`. Decisions: `docs/pre-homepage-prep.decisions.md`.
Spec: `docs/pre-homepage-prep.spec.md`. Branch: `feature/55_pre-homepage`.

Read this file **once**, at the start. Then read only the phase file you are executing.

## Phase table

| Phase | Files touched | Outcome | Prerequisite |
| --- | --- | --- | --- |
| **p1** | `src/lib/validations/reservationDates.ts`, `src/lib/validations/reservationDates.test.ts`, `src/components/host/ReservationTimeSection.tsx` (one line) | The alternative-time rules become: check-in ∈ [booked check-in, +8 h]; check-out ≤ booked check-out + 2 h; ordered; and "must be in the future" is gone. The failure → field choice moves into the module. | — |
| **p2** | `src/components/host/ReservationTimeSection.tsx` (rewrite), `src/pages/host/ReservationPage.tsx`, `public/locales/{en,de,tr,sr-Latn}/host.json` | The editor is a dialog behind a button; it is reachable until the stay ends. | **p1** — the dialog calls p1's exports (`latestAlternativeTimeOfDay`'s new arity, `earliestAlternativeTimeOfDay`, `ALTERNATIVE_FAILURE_FIELD`) and its copy is p1's key names. |
| **p3** | `src/pages/ErrorPage.tsx`, `src/pages/ErrorPage.test.tsx` (new) | A denied URL offers "Sign in" when the visitor has no session, "Back to Home" otherwise. | — |
| **p4** | `src/components/shared/LanguageLinks.tsx` (new), `src/components/shared/LanguageLinks.test.tsx` (new), `src/pages/LoginPage.tsx` | `/login` carries four subtle language links, top-right. | — |

## Dependency graph

```
p1 ──► p2        (p2 consumes p1's exports and its key names)

p3               (independent)
p4               (independent)
```

p3 and p4 may be executed in any order, and either may be executed before p1. **p2 may not run
before p1**: it calls `latestAlternativeTimeOfDay(checkOutDatetime, 2)` and
`earliestAlternativeTimeOfDay(...)`, neither of which exists until p1 lands, so its own gate would
be red.

The phases share no file. p1 edits `ReservationTimeSection.tsx` for exactly one line (step 1.4) and
p2 then rewrites that file wholesale in contract mode, so p2 depends on p1's *module*, never on
p1's *bytes* for that component — the staleness trap the skill records.

## Invariants to check after every phase

The nine in the skill's §Invariants, plus these four:

10. `src/lib/helpers/proofWindow.ts` is still the only "can this host take shots" computation, still
    prefers `alternativeCheckInDatetime`, and is still called exactly once per render by
    `ReservationPage.tsx`.
11. Every `t()` key this plan adds exists in **all four** locales, and
    `public/locales/*/host.json` key sets stay identical. `localeParity.test.ts` only asserts
    `en ⊆ locale`, so it cannot see an extra or a missing-in-reverse key — dump all four and diff.
12. `src/lib/__checks__/localeIntegrity.test.ts`'s ratchet (`de: 54`, `tr: 38`, `sr-Latn: 40`) does
    not grow. Every new de/tr/sr-Latn value in p2 is a real translation, never the English text.
13. No new dialog primitive: `src/components/Modal.tsx` is the one p2 uses.

## Baseline

`npm run gate` is **green** on `feature/55_pre-homepage` at **69 files / 698 tests** (measured
2026-12-04, before any phase). Expected counts are written into each phase file; a count that
**drops** means a test was deleted rather than adapted.

## Execution protocol

```
You are executing a pre-written plan, one phase at a time. Do not design, redesign, or improve it.

SOURCES
- docs/pre-homepage-prep/00-index.md — read ONCE at the start (dependencies, invariants, halt conditions).
- docs/pre-homepage-prep/p<N>.md — read ONLY the phase file you are about to execute.
- docs/pre-homepage-prep.decisions.md — read ONCE. If a decision is missing, HALT; do not decide it.

SCOPE
- Execute phases 1–4 in order. Stop at the phase boundary.

PRECONDITION
- `npm run gate` must pass. If not, STOP and report.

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

## Halt conditions

Beyond the protocol's list, two are specific to this plan:

- **p1 step 1.1 (f) replaces a whole test file, and that step is atomic.** If any *other* file
  imports a symbol the old version exported and the new one does not (`isFutureDatetime`), stop —
  the plan's blast-radius list is wrong, and something else is consuming the module. Do not split
  step 1.1 into smaller steps to get a green gate sooner: `tsc -b` typechecks test files, so the
  source, its test and its caller are one compile unit, and any split leaves the gate red at the
  boundary.
- **p2's locale edits must land in all four files in one step.** A locale file left half-edited
  fails `localeParity.test.ts`, and the ratchet in `localeIntegrity.test.ts` fails on a copied
  English value. If either goes red, fix the value — never the assertion.

## Budget

`node scripts/plan-budget.mjs docs/pre-homepage-prep/*.md` exits **0**: 1,511 lines against the
4,000 limit, largest single block 217 against 250.

**One recorded `OVER`:** `p1.md` is 518 lines against the 400-line soft limit. It is over because it
carries two things the skill requires verbatim in a logic phase — the rules module and the test file
that proves it — and the test file alone is 250 lines. It cannot be split without leaving a red gate
at the boundary, which step 1.1's header explains. The hard number (total size) is clean, so this is
the judgement call the skill leaves open, not a defect.

## Reporting counts

| After | Files | Tests |
| --- | --- | --- |
| baseline | 69 | 698 |
| p1 | 69 | 706 |
| p2 | 69 | 706 |
| p3 | 70 | 708 |
| p4 | 71 | 710 |

These are signals, not targets. A different number is not automatically a failure — a *lower* one
is a deleted case and must be explained.
