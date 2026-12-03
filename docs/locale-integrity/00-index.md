# Locale integrity — execution index

Spec: [../locale-integrity.spec.md](../locale-integrity.spec.md) · Decisions:
[../locale-integrity.decisions.md](../locale-integrity.decisions.md)

Repo: `C:\Users\Jovan\Desktop\bets\covera` (frontend). All phases land here.

**Plan budget:** ≤ 150K characters and ≤ 4,000 lines in total · ≤ 400 lines per phase file (hard stop
1,000) · ≤ 130 lines of verbatim code in a logic phase · ≤ 250 lines in any one block.

**Gate:** `npm run gate` (= `tsc -b && eslint . --quiet && vitest run`).

## What this fixes

42 damaged `sr-Latn` values, the script that wrote them, and the missing check that let a green gate
sit over them. Source: phase 9 step 9.1's Accept C printed a corrupted value on 2026-12-03.

## Phases

| Phase | File | Touches | Outcome | Requires |
| --- | --- | --- | --- | --- |
| 1 | [p1.md](./p1.md) | `scripts/localeIntegrity.ts` (new), `scripts/translate-locales.ts`, `src/lib/__checks__/localeIntegrity.test.ts` (new) | The rules, the repaired script, and the guard — no locale data changes yet | — |
| 2 | [p2.md](./p2.md) | `public/locales/sr-Latn/*.json` | The 42 values are correct; the guard is green | 1 |

Two phases, and the second is one step plus a verification. This is a small, well-understood repair:
one script, four data files, one check.

> **Phase 1 is already written** (see *Execution state* below). Its files exist on disk uncommitted
> because planning them required trial-compiling them — the skill's §"Trial-compile rather than
> speculate". The phase file records what was measured so the executor verifies rather than
> re-derives.

## Dependency rules

- **2 depends on 1** — the repair script must be correct *before* it is allowed to write Serbian
  data. Running a repaired script over 866 keys to fix 40 is only safe once the guard (phase 1)
  exists to prove nothing else moved.
- Nothing else. There is no backend, no route, no component, and no cross-repo edge.

## Execution state — read this before phase 1

The trial-compile for phase 1 is **done**. These files exist on disk, uncommitted:

- `scripts/localeIntegrity.ts` (new) — compiles (`tsc -b` exit 0) and lints clean.
- `scripts/translate-locales.ts` (modified) — compiles and lints clean.
- `src/lib/__checks__/localeIntegrity.test.ts` (new) — **fails by design on the current tree**:
  `sr-Latn` reports 15 structural violations and 64 English-identical values against a baseline of
  40. `en`, `de`, `tr` all pass. This is the phase-1 acceptance signal.

So phase 1's executor confirms and commits rather than writes. Do not re-derive the rules; the
measurements in `p1.md` are recorded facts.

## The translator is rate-limited — read this before phase 2

The free Google endpoint behind `@vitalets/google-translate-api` returned
`Too Many Requests IP: 24.135.14.186` for **every** attempt made during planning on 2026-12-03. It
is the only translation backend the script has.

**This does not block phase 1** (no network) and it does not block the structural half of phase 2
(D7). It does block the 25 untranslated values until the endpoint recovers. Phase 2 is written to
halt and report rather than improvise (D22, D23) — see its *Halt* section.

## A defect class this plan deliberately does NOT fix

Discovered during the phase-1 trial-compile, and it is larger than the 42:

**The `sr-Latn` `asset_types` block has values shifted onto neighbouring keys.** `MICROWAVE` holds
`"Robot Vacuum"`, `WINE_COOLER` holds `"Mašina za kafu"` ("Coffee machine"), `BATHTUB` holds
`"Zavese i žaluzine"` ("Curtains & blinds"), `SHOWER_CABIN` holds `"Bide"`. German is aligned at
every one of those keys, so this is Serbian-specific misalignment, not a source-data problem.

It is **not fixable by any rule in this plan**, because every one of those values is a *well-formed
Serbian string*. There is no residue, no stray angle, and it does not equal English — so no
detector can see it, and re-translating by detection would leave all of it in place. Only a
key-by-key human read of the block against a Serbian glossary finds it.

The honest options, for the operator:

1. **Ship the 42 and file the `asset_types` block separately.** Recommended: the two are different
   defects with different evidence, and this plan's guard is blind to the second by construction.
2. Widen phase 2 to re-translate the whole `asset_types` block (58 keys) unconditionally.
   Mechanical and API-bound, but it also overwrites the 38 correct values — including ones where
   the Serbian is better than a machine translation would be.
3. Hand-correct the block against a glossary. Most accurate, needs a Serbian speaker.

This plan implements **option 1** and records the finding. Extending it is a decision row, not a
silent scope increase.

## Invariants — check at every phase boundary

1. `src/api/generated/` is not hand-edited.
2. No key is added to or removed from any locale. `en` is the untouched authority.
3. `de` and `tr` values are unchanged (both audited clean: 0 residue, 0 stray angles).
4. `localeParity.test.ts` is not edited.
5. No `VITE_` secret is added or read.
6. The flatten/unflatten round-trip stays lossless — running the script must not reorder or reformat
   a locale file beyond the values it changes.

## Execution protocol

```
You are executing a pre-written plan, one phase at a time. Do not design, redesign, or improve it.

SOURCES
- docs/locale-integrity/00-index.md — read ONCE at the start (dependencies, invariants, halt conditions).
- docs/locale-integrity/p<N>.md — read ONLY the phase file you are about to execute.
- docs/locale-integrity.decisions.md — read ONCE. If a decision is missing, HALT; do not decide it.

SCOPE
- Execute phases 1–2 in order. Stop at the phase boundary.

PRECONDITION
- `npm run gate` must pass in the repo the phase touches. If not, STOP and report.
  NOTE: phase 1's own test fails on the pre-repair tree BY DESIGN. That is the expected state; the
  precondition is that `tsc -b` and `eslint` are clean and every OTHER test passes.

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

HALT AND ASK — do not guess — when:
- the gate is red and one honest fix attempt does not clear it;
- the plan contradicts the actual code in a way that changes observable behaviour;
- completing a step needs a file outside Touch;
- a decision the plan does not cover changes observable behaviour;
- the translator stays rate-limited and a step needs it (phase 2, D22/D23);
- a repaired value is not recognisable Serbian (phase 2, D15 check).

OUT OF SCOPE
- Anything no step asks for, including the `asset_types` shift class above.
  Collect it in one `Noticed, untouched:` line. Do not fix it.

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

## Halt conditions

- Gate red and one honest fix attempt does not clear it.
- The plan contradicts the code in a way that changes observable behaviour.
- A step needs a file outside its Touch list.
- A decision the plan does not cover changes observable behaviour.
- The translator is unreachable (phase 2's machine half) — report, do not hand-write Serbian.
- A "repaired" value is not recognisable Serbian, which would mean the pipeline is still broken.

Report raw output, the file and symbol, the options, and a recommendation. Do not proceed past it.

## Definition of done

- [ ] `npm run gate` green, with `localeIntegrity.test.ts` passing on all four locales
- [ ] The 42 values corrected; `en`, `de`, `tr` byte-for-byte unchanged
- [ ] No key added to or removed from any locale
- [ ] `scripts/translate-locales.ts` no longer references a translatable sentinel as its delimiter
- [ ] The `asset_types` shift class is recorded as a known, unfixed defect with its options
- [ ] Docs committed separately from code
- [ ] No scratch files left in the repo or under `scripts/`
