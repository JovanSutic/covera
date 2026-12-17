# Guest flag improvement — execution index

Spec: [../guest-flag-improvement.spec.md](../guest-flag-improvement.spec.md) · Decisions:
[../guest-flag-improvement.decisions.md](../guest-flag-improvement.decisions.md) · Source (operator,
untouched): [../guest-flag-improvement.md](../guest-flag-improvement.md)

Repo: `C:\Users\Jovan\Desktop\bets\covera` (frontend). **All six phases land here.** There is no
`covera-hono` phase, no migration, and no `api:generate` run — see decisions D2.

Branch: `feature/59_guest-flag-improvement`, cut from HEAD `f98466a`.

**Plan budget:** ≤ 150K characters and ≤ 4,000 lines in total · ≤ 400 lines per phase file (hard stop
1,000) · ≤ 130 lines of verbatim code in a logic phase · ≤ 250 lines in any one block.
The plan is done when `node scripts/plan-budget.mjs docs/guest-flag-improvement/*.md` runs clean.

**Measured on 2026-12-16:** 7 files, **1,519 lines** (limit 4,000), **largest block 101** (limit 250),
39% code — the script exits 0, and both of its deciding numbers are clean. One judgement call is
recorded rather than hidden: **p1 (172 verbatim lines) and p2 (138) are over the 130-line logic-phase
guide, and p4 (109) is over the 40-line surface guide.** In all three the overage is the **verbatim
test code and locale JSON the skill requires the plan to carry** — the tests are the acceptance
criteria, and p4's code lines are its two `node -e` locale dumps plus step 4.4's test. The modules
themselves are 62, 48 and 0 lines. Cutting to fit would mean fewer test cases for a 6-function pure
module, or thinning the comments that carry D5, D15 and D17 — the skill's own instruction is to fix an
overage by cutting, never by reformatting, so this is the one place a cut would cost more than it
buys. The hard limits are what the script decides on, and they pass.

**Gate:** `npm run gate` (= `tsc -b && eslint . --quiet && vitest run`). Baseline on 2026-12-16:
green, **83 files / 799 passed + 1 skipped**. An *increase* in both counts is an acceptance signal; a
**drop** in file count means a test file was deleted rather than adapted.

## What this fixes

A guest's report of a mismatched photo is written on submit, is invisible afterwards, and cannot be
taken back; and the host is never told a report exists. This adds the report's own card on both
surfaces, and moves the write to an explicit Accept so that a mistake is undoable exactly once.

## Phases

| Phase | File | Touches | Outcome | Requires |
| --- | --- | --- | --- | --- |
| 1 | [p1.md](./p1.md) | `src/lib/helpers/inspectionFlags.ts` + its test | The per-shot report rules, tested | — |
| 2 | [p2.md](./p2.md) | `src/lib/helpers/flagWindow.ts` + its test | The flag window predicate and its constant, tested | — |
| 3 | [p3.md](./p3.md) | `src/components/shared/StatusChip.tsx`, `src/components/guest/FlagNoticeCard.tsx` (new), `RoomPhotoItem.tsx`, `RoomDetails.tsx`, `public/locales/*/guest.json` | A **saved** report shows its boxes under the shot, on every load; its flag button is gone; `sr-Latn` reason values re-slotted | 1 |
| 4 | [p4.md](./p4.md) | `src/components/forms/FlagContentForm.tsx`, `src/pages/InspectionPage.tsx`, `FlagNoticeCard.tsx`, `RoomPhotoItem.tsx`, `RoomDetails.tsx`, `public/locales/*/guest.json` | Submit → an unconfirmed card; **Accept writes, Decline discards**; the window gate | 2, 3 |
| 5 | [p5.md](./p5.md) | `src/components/host/GuestFlagList.tsx` (new) + its test, `src/components/host/GuestInspectionSection.tsx`, `public/locales/*/host.json` | The host sees every report on the reservation page | 1 |
| 6 | [p6.md](./p6.md) | `src/components/host/GuestFlagDetailDialog.tsx` (new), `GuestFlagList.tsx`, `public/locales/*/host.json` | The host opens one report for its photo and the guest's words | 5 |

Six phases. p1 and p2 are independent pure-logic phases and both come first; p3 is the card **and its
only call sites**; p4 activates the write; p5 and p6 are the host's surface.

## Dependency rules

- **3 depends on 1** — the card and `RoomDetails` resolve a shot's report through `flagForShot` and
  `flagCardState`. Written first, the rules are tested before anything renders them.
- **4 depends on 2 and 3** — the page computes the window with `isFlagWindowOpen` (2) and threads it
  into props the card and `RoomPhotoItem` only have after 3.
- **5 depends on 1** — the list resolves each flag's shot through `shotForFlag`.
- **6 depends on 5** — the dialog is opened from a row that 5 creates; the trigger and the dialog are
  one change to one file plus one new file, which is why they are two phases and not one.
- **A legal landing order: 1 → 2 → 3 → 4 → 5 → 6.** 5 and 6 share nothing with 3 and 4 but p1, so they
  may be developed alongside them; the guest phases edit `guest.json` and the host phases `host.json`,
  so the four never touch the same file. Sequential is still the simplest order and the one the
  protocol below assumes.
- **No phase depends on a backend.** The endpoint, the read and the two refusals the UI mirrors are
  all already live and committed. Every acceptance criterion in this plan is `npm run gate`, a
  `grep`, or a `node -e` dump. A browser pass is a *noticed item*, never a checkbox — and the
  temptation to "just check it in the app" is real here, because the guest page needs a real
  inspection id.

## The one thing the executor must not do

**Never write the flag on submit.** `postInspectionsByIdFlags` has exactly one call site after p4:
the Accept path in `InspectionPage`. If a step seems to need the form to POST, the step is being
misread — see D1 and D9. A write on submit makes the feature's whole undo model impossible and is
invisible to the gate.

## Invariants — check at every phase boundary

The skill's nine, plus the spec's §Invariants 1–6. The ones this plan is most likely to break:

1. `src/api/generated/` is not touched in any phase, and no phase runs `npm run api:generate` or
   `npm run build` (its `prebuild` regenerates the client over the network).
2. Every new key exists in **all four** locales with a genuinely translated value — `grep` the four
   files, do not trust `localeParity` alone, which cannot see a wrong-but-present value.
3. `ReservationPhotoGallery` still renders `RoomPhotoItem` with `mode="host"` and no flag affordance.
   p3 removes the `isFlagDisabled` prop; that component never passed it.
4. No `VITE_` env var is added, and no secret is read.
5. A saved report is never removed: no phase calls a delete endpoint, and no phase hides a flag the
   API returned.
6. The guest page makes no `withAuth()` call.

## Execution protocol

```
You are executing a pre-written plan, one phase at a time. Do not design, redesign, or improve it.

SOURCES
- docs/guest-flag-improvement/00-index.md — read ONCE at the start (dependencies, invariants, halt conditions).
- docs/guest-flag-improvement/p<N>.md — read ONLY the phase file you are about to execute.
- docs/guest-flag-improvement.decisions.md — read ONCE. If a decision is missing, HALT; do not decide it.

SCOPE
- Execute phases 1–6 in order. Stop at the phase boundary.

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
- In particular: do NOT touch the ping/`pings` effect in `InspectionPage`, the form's unused
  `status` field or `FLAG_STATUSES`, `RoomFlowItem`'s unused `flags` prop, `RoomFlowList`, the guest
  link's creation, `ReservationPhotoGallery`, or anything in `covera-hono`. All are excluded in the
  spec's §Out of scope.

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

**Model tiering.** p1, p2, p3 and p6 are transcription against a signature, gated by a compile and a
test run — a cheap model handles them. p4 is the decision-heavy one (the state machine, three accept
error paths, the window, and the page's first mutation that is not a plain write) and gets the strong
tier. p5 is surface work with a test, so it needs a model that can write the repo's style.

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

## Test plan for this feature

- p1 — `src/lib/helpers/inspectionFlags.test.ts`: the three card states, their precedence, the
  null-shot flag, and the shot lookup.
- p2 — `src/lib/helpers/flagWindow.test.ts`: the 6h deadline, the alternative-first precedence, the
  fallback, and both boundary sides.
- p4 — `src/components/guest/FlagNoticeCard.test.tsx`: the pending card's Accept and Decline fire
  their callbacks, and both are disabled while accepting.
- p5 — `src/components/host/GuestFlagList.test.tsx`: the empty state, one row per flag, and the
  shotless flag's own label.
- **p3 and p6 are exempt** (D20): p3 renders a card from p1's already-tested rules and threads an
  existing value, and p6 is a dialog over data the list already holds. Both are presentational.

## Definition of done

- [ ] `npm run gate` green, above the 83 files / 799 tests baseline
- [ ] A guest can submit the form, decline it, and see the flag button return
- [ ] Accept is the **only** call to `postInspectionsByIdFlags` (grep proves it)
- [ ] A saved report survives a reload: its boxes render and its button is gone
- [ ] Outside the window the button is replaced by one line, and no form is offered
- [ ] The host's guest-inspection section lists every flag, with an empty state, and opens one
      report's photo and details
- [ ] A flag with no `shotId` is listed under its own label and opens without a photo
- [ ] `sr-Latn` reason values re-slotted; `localeIntegrity` ratchet: de 57 / tr 39 / sr-Latn 40, raise 0
- [ ] Every new key present and genuinely translated in `en`, `de`, `tr`, `sr-Latn`
- [ ] `flagContentForm.toast.flaggedSuccess` and `flaggedDescription` deleted from all four locales
- [ ] `node scripts/plan-budget.mjs docs/guest-flag-improvement/*.md` exits 0
- [ ] No `src/api/generated/` edit, no `VITE_` var added, no scratch files
- [ ] Docs committed separately from code
