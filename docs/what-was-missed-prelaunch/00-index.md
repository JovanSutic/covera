# What was missed — pre-launch follow-up · execution index

Spec: [../what-was-missed-prelaunch.spec.md](../what-was-missed-prelaunch.spec.md) · Decisions:
[../what-was-missed-prelaunch.decisions.md](../what-was-missed-prelaunch.decisions.md)

Repos: `C:\Users\Jovan\Desktop\bets\covera` (phases 2–7) and
`C:\Users\Jovan\Desktop\bets\covera-hono` (phase 1).

**Plan budget:** ≤ 150K characters and ≤ 4,000 lines in total · ≤ 400 lines per phase file (hard stop
1,000) · ≤ 130 lines of verbatim code in a logic phase · ≤ 250 lines in any one block.

**Accepted as written, 2026-12-04.** The operator reviewed the plan and approved two things a future
reader might otherwise try to "fix":

1. **p1, p2, p5 and p7 exceed the 130-line verbatim-code guideline** (202 / 180 / 246 / 245) because
   each carries its test file verbatim, which the skill's test rule requires. Directory total and
   largest block are both inside their limits. **Do not split them to satisfy the guideline.**
2. **Phase 6 removes the "Retake" affordance** (D9) — a filled slot is replaced by removing it.
   Approved, including `incidentPage.evidence.retakeFor` becoming an unused key.

**Gate:** `npm run gate` (= `tsc -b && eslint . --quiet && vitest run`) in whichever repo a phase
touches. `covera-hono` runs its own `npm run gate`.

## Baseline

- covera, `feature/48_additional-fixes`: **66 files / 677 tests, green** (measured 2026-12-04 before
  planning). Only uncommitted change is `docs/what-was-missed-prelaunch.md`.
- covera-hono, `feature/48_pre-launch-finishes`: clean tree at `8bff12b`, 18 migrations with the
  latest `0017_violet_talos.sql`.

**No phase regenerates `src/api/generated/`.** No phase runs `npm run build` (its `prebuild` hook
fetches the API docs over the network). No phase runs `scripts/translate-locales.ts` (D20).

## Phases

| Phase | File | Touches | Outcome | Requires |
| --- | --- | --- | --- | --- |
| 1 | [p1.md](./p1.md) | `covera-hono`: `incidents.service.ts`, `incidents.test.ts` | The evidence archive carries the PRE photos as well as the post ones | — |
| 2 | [p2.md](./p2.md) | `src/hooks/useLoadedLanguage.ts` (new) + its test (new) | The rule that makes a requested language usable, and the hook that applies it | — |
| 3 | [p3.md](./p3.md) | `src/components/host/GuestInspectionSection.tsx`, `src/components/host/GuestInspectionMessage.tsx`, both tests | The guest message follows its own language control, on both surfaces | 2 |
| 4 | [p4.md](./p4.md) | `src/components/formItems/Select.tsx`, `src/components/shared/LanguageSelect.tsx`, `GuestInspectionSection.tsx`, `ReservationLinksSection.tsx` | The compact inline language control, label outside | — |
| 5 | [p5.md](./p5.md) | `src/lib/helpers/evidenceSlots.ts` (new) + its test (new) | The four-slot vocabulary | — |
| 6 | [p6.md](./p6.md) | `src/components/host/incident/IncidentItemEvidence.tsx` + its test, 4 locale files | Four labelled slots on the proofs page, extras optional | 5 |
| 7 | [p7.md](./p7.md) | `src/components/host/ReservationLinksSection.tsx` + its test, 4 locale files | One link, mobile-first, status only when expired | 4 |

Seven phases, and not because one flow is large: this is FIVE independent items bundled by their
source document. Phases 2–3 are one small mechanism, 4 is presentational, 5–6 are one rule plus its
surface, 7 is one card, and 1 is one backend method. No phase needs more than one file's worth of
context, and each is independently reviewable and revertable.

## Dependency graph

- **3 → 2.** Phase 3's components call the hook phase 2 creates. Phase 2 is the only phase whose
  outcome is a symbol other phases import.
- **6 → 5.** Phase 6 renders the slot list; the rule that decides slot contents is phase 5's.
- **7 → 4.** Phase 7's row is built from phase 4's compact control; step 7.2's class strings assume
  the `inline` branch exists.
- **4 → (nothing).** It also edits `GuestInspectionSection.tsx`, which phase 3 reworks. Phase 3
  changes that file's language state, phase 4 changes the control it renders — different regions,
  both must land, order between them does not matter as long as both are applied before review.
  **If phases 3 and 4 are executed in the same session, read the file once and apply both.**
- **1 → (nothing).** Backend-only, no shared symbol, can be executed first, last, or in parallel.

The only hard cross-repo edge is there is none: phase 1 changes a response body the FE reads opaquely
(a zip blob), so no codegen and no FE change depend on it.

**Both repos must be green at the end**, but phase 1 landing does not unblock any FE phase and vice
versa.

## Invariants to check after every phase

The repo's standing nine (`docs/pre-launch-prep/00-index.md`) plus, for this feature:

10. **Weakening the guest-message invariant.** After any phase touching a share surface,
    `t("guestInspectionMessage.messageTemplate", { …, lng })` must still be ONE call, with the same
    `lng` value that builds the URL. Two calls, or a hardcoded language, is a red flag even though
    the gate cannot see it.
11. **Slot count.** No item ever offers a fifth photo control. The backend refuses it
    (`MAX_ITEM_PHOTOS = 4`), so a fifth control is a guaranteed 400.
12. **Archive bytes.** Phase 1 must not change how the post bytes are stored in the zip — store
    method, no re-encode.

## Execution protocol

```
You are executing a pre-written plan, one phase at a time. Do not design, redesign, or improve it.

SOURCES
- docs/what-was-missed-prelaunch/00-index.md — read ONCE at the start (dependencies, invariants, halt conditions).
- docs/what-was-missed-prelaunch/p<N>.md — read ONLY the phase file you are about to execute.
- docs/what-was-missed-prelaunch.decisions.md — read ONCE. If a decision is missing, HALT; do not decide it.

SCOPE
- Execute phases <A>–<B> in order. Stop at the phase boundary.
- Phases 2–7 run in covera; phase 1 runs in covera-hono. cd accordingly; the gates are per repo.

PRECONDITION
- `npm run gate` must pass in the repo the next phase touches. If not, STOP and report.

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

## Halt conditions specific to this plan

1. **Do not regenerate the API client.** If a step seems to need a type that is not in
   `src/api/generated/`, the plan is wrong — halt, do not run `npm run api:generate`.
2. **Do not run `scripts/translate-locales.ts`** (D20). The new keys are hand-authored in all four
   locales. A step that discovers a missing key in one locale must add it by hand.
3. **A fifth photo control is a bug, not a preference** (invariant 11).
4. **Phase 3 must not change what the textarea contains until the target language's bundle has
   loaded.** Before load, the English (fallback) text is correct and expected; after load it must be
   the chosen language. A phase-3 change that renders nothing, or an empty string, until load
   completes is wrong.
