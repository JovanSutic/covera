# Inspection guide finish — execution index

Spec: [../inspection-guide-finish.spec.md](../inspection-guide-finish.spec.md) · Decisions:
[../inspection-guide-finish.decisions.md](../inspection-guide-finish.decisions.md) · Source
(operator, untouched): [../inspection-guide-finish.md](../inspection-guide-finish.md)

Repo: `C:\Users\Jovan\Desktop\bets\covera` (frontend). **All five phases land here.** There is no
`covera-hono` phase, no migration, and no `api:generate` run — see decisions D3.

Branch: `feature/59_inspection-guide-finish`, cut from the current HEAD (`e3e75d2`), per D4.

**Plan budget:** ≤ 150K characters and ≤ 4,000 lines in total · ≤ 400 lines per phase file (hard
stop 1,000) · ≤ 130 lines of verbatim code in a logic phase · ≤ 250 lines in any one block.

**Gate:** `npm run gate` (= `tsc -b && eslint . --quiet && vitest run`). Baseline on 2026-12-12:
green, **78 files / 759 passed + 1 skipped**. An *increase* in both counts is an acceptance signal;
a **drop** in file count means a test file was deleted rather than adapted.

## What this fixes

The flow's last frame (dishonest about what it will send, submits nothing, offers no exit after
success), and the guest branch's missing window gate (a link holder on an approved or
past-check-in stay gets a camera flow whose every submit is a `409`).

## Phases

| Phase | File | Touches | Outcome | Requires |
| --- | --- | --- | --- | --- |
| 1 | [p1.md](./p1.md) | `public/locales/{en,de,tr,sr-Latn}/{assets,host}.json` | Seven **new** keys in all four locales. Adds only — deletes nothing, rewrites no value | — |
| 2 | [p2.md](./p2.md) | `src/lib/helpers/proofWindow.ts` + its test, `src/lib/helpers/guideFlow.ts` + its test, `src/components/host/guide/useCapturedShots.ts` | `isProofWindowInactive`, `hasPendingChanges`, `markClean` — the three rules, tested | — |
| 3 | [p3.md](./p3.md) | `src/components/host/guide/GuideReviewScreen.tsx`, `InspectionGuideFlow.tsx`, and its `GuideReviewScreen.test.tsx`, `InspectionGuideFlow.test.tsx` | The review frame **and its only call site**: instruction, dirty indicator, disabled-until-dirty submit, leave button, `markClean` on success | 1, 2 |
| 4 | [p4.md](./p4.md) | `src/pages/InspectionGuidePage.tsx`, `InspectionGuidePage.test.tsx` (new) | The inactive view on both branches; the page's promise submit and leave navigation | 1, 2, 3 |
| 5 | [p5.md](./p5.md) | `public/locales/{en,de,tr,sr-Latn}/{assets,host}.json` | The three orphaned keys deleted, the three corrected values rewritten, and the feature's cross-cutting checks | 3, 4 |

Five phases. p1 and p2 are independent and both come first; p3 is the component **and its only call
site**; p4 is the page; p5 is the destructive half of the copy, which can only run once p3 and p4
have removed the readers.

## Dependency rules

- **3 depends on 1 and 2** — the frame renders p1's keys through p2's `hasPendingChanges` and calls
  p2's `markClean`. A frame written before its copy exists shows raw keys at runtime, and
  `localeParity.test.ts` catches only the other order (a key in `en` with no reader is invisible to
  it), so "the copy first" is the safe order.
- **3 carries its own call site.** `GuideReviewScreen`'s props go from four to seven and
  `InspectionGuideFlow.tsx:102` is its only caller. Two phases here would mean one commit with a red
  gate; the skill's protocol has no room for that. The two files and their two test files are one
  logical change.
- **4 depends on 3, 2 and 1** — the page passes `submitGuide` and `leaveGuide` (3), gates on
  `isProofWindowInactive` (2), and renders `inactive.*` (1).
- **5 depends on 3 and 4, and on nothing else.** It is the only destructive phase in the plan, and
  it is destructive safely *only* because 3 removed `review.description`'s and `review.checklist`'s
  readers and 4 removed `unavailable.alreadySubmitted`'s and `unavailable.expired`'s. Run its
  precondition grep first; a surviving reader is a halt, not a grep to relax.
- **No phase depends on a backend.** Every acceptance criterion in this plan is `npm run gate`, a
  `node -e` dump, or a `grep`. Nothing needs a running server, and no browser pass is a checkbox.
  This is stated because the source is a flow whose backend is already live: the temptation to "just
  check it in the app" is real, and a noticed item is not an acceptance criterion.

## The copy is split across three phases on purpose

p1 adds, p3 and p4 stop rendering, p5 deletes. A single copy phase looks tidier and is wrong here:
deleting a key in p1 while `GuideReviewScreen.tsx:42` or `InspectionGuidePage.tsx:471–479` still
renders it makes the page print a **raw key string** until p3 or p4 lands, and rewriting
`retakeOnly` to carry `{{total}}` in p1 renders a literal `{{total}}` until p3's call site passes it
— `GuideReviewScreen.tsx:48` passes only `{ count }` today. With the split, every key is
live-but-unreferenced for exactly one phase and no commit in this plan ever renders a key that does
not exist or a placeholder nobody supplies.

## Invariants — check at every phase boundary

The skill's nine, plus the five in the spec (§Invariants 10–15). The ones this plan is most likely
to break, restated because they are cheap to check and expensive to miss:

1. `src/api/generated/` is not touched in any phase. No phase runs `npm run api:generate` or
   `npm run build` (its `prebuild` regenerates the client).
2. Every new or changed key exists in **all four** locales with a genuinely translated value —
   `grep` the four files, do not trust `localeParity` alone.
3. `getProofWindowState` is not edited. p2 adds a sibling predicate; it does not change the window.
4. The guest branch still makes no `withAuth()` call. p5 adds a *branch*, not a read.
5. No `VITE_` env var is added, and no secret is read.

## Execution protocol

```
You are executing a pre-written plan, one phase at a time. Do not design, redesign, or improve it.

SOURCES
- docs/inspection-guide-finish/00-index.md — read ONCE at the start (dependencies, invariants, halt conditions).
- docs/inspection-guide-finish/p<N>.md — read ONLY the phase file you are about to execute.
- docs/inspection-guide-finish.decisions.md — read ONCE. If a decision is missing, HALT; do not decide it.

SCOPE
- Execute phases 1–5 in order. Stop at the phase boundary.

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
- In particular: do NOT add a "leave without submitting" button, do NOT put approval or check-in
  status lines on the review frame, and do NOT touch the capture steps, the strip, or the route
  tables. All three are excluded in the spec's §Out of scope and the decisions' §Contradiction.

REPORT — one block per step, nothing longer
Step <N.M> — done | blocked
Touch:   <files>
Verify:  <command> → <result>
Accept:  <bullet> ✓ <evidence>   (one line each)
Noticed: <unrelated issues, untouched>

Do not summarize the plan back, restate code you wrote, or ask whether to continue between steps.
```

**Division of labour.** The executor edits and runs `npm run gate` per step, and does not commit.
The operator gates at the phase boundary and makes **one commit per phase**. Docs commit separately
from code. This repo has no hooks and no CI, so nothing checks unless it is typed.

**Model tiering.** p1 and p5 are literal transcription gated by a compile and a test run — a cheap
model handles them. p2 is the same. p3 is surface work: write the repo's style from a signature, so
it needs a model that can. p4 is the decision-heavy one (two branches, one gate, one navigation, a
hook-order constraint, and the page's first test) and gets the strong tier.

## Halt conditions

- Gate red and one honest fix attempt does not clear it.
- The plan contradicts the code in a way that changes observable behaviour.
- A step needs a file outside its Touch list.
- A decision the plan does not cover changes observable behaviour.
- A step needs a translation key that exists in no locale file.
- `localeParity.test.ts`, `localeIntegrity.test.ts`, `prefetchCoverage.test.ts` or `routes.test.ts`
  goes red. These are assertion files: a red one means the **declaration** is wrong, never the
  assertion. Do not edit them to make a step pass.

Report raw output, the file and symbol, the options, and a recommendation. Do not proceed past it.

## Definition of done

- [ ] `npm run gate` green, above the 78 files / 759 tests baseline
- [ ] `review.description` and `unavailable.alreadySubmitted` / `unavailable.expired` deleted from
      all four locales, and nothing references them
- [ ] The nine new/changed values present and genuinely translated in all four locales
- [ ] `localeIntegrity` ratchet: de 57 / tr 39 / sr-Latn 40, raise 0
- [ ] The review frame's submit is disabled on load, enabled only on a change, disabled again after
      success, and the leave button appears only after success
- [ ] A link holder on an `APPROVED` or `EXPIRED` stay sees the inactive message, not the flow
- [ ] `node scripts/plan-budget.mjs docs/inspection-guide-finish/*.md` exits 0
- [ ] No `src/api/generated/` edit, no `VITE_` var added, no scratch files
- [ ] Docs committed separately from code
