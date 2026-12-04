# what-was-missing-refinement — execution index

Three phases, one per refinement item. **Read this file once.** Then read only the phase file you
are about to execute.

- Operator's list: `docs/what-was-missing-refinement.md`
- Spec: `docs/what-was-missing-refinement.spec.md`
- Decisions: `docs/what-was-missing-refinement.decisions.md` — read once, before p1.

## Phase table

| Phase | Repo / branch | Files touched | Outcome | Prereqs |
| --- | --- | --- | --- | --- |
| **p1** | `covera` / `feature/48_additional-fixes` | `src/components/host/ReservationLinksSection.tsx`, `src/components/host/GuestInspectionSection.tsx` | The language caption renders only at `md` and up on the two reservation-page cards | — |
| **p2** | `covera` / `feature/48_additional-fixes` | `src/components/host/incident/IncidentItemEvidence.tsx` | The `optionalBadge` renders below the photo/placeholder instead of above it | — |
| **p3** | `covera-hono` / `feature/48_pre-launch-finishes` | `src/modules/incidents/incidents.service.ts`, `src/modules/incidents/incidents.service.test.ts` | The archive's `_pre` half carries only the claim's assets, numbered by the claim item | — |

## Dependency graph

**None.** The three phases share no file, no symbol, and no repo state. p1, p2, and p3 may be
executed in any order, or by three people at once.

The only reason they share a plan is that the operator filed them together. Do not invent a
sequencing constraint between them.

**Within a repo, do not interleave commits.** p1 and p2 are both in `covera`; land p1 (code commit +
docs commit) before starting p2, so each commit is one logical change (D17).

## Baselines measured 2026-12-04, both green

| Repo | Branch | HEAD | Gate |
| --- | --- | --- | --- |
| `covera` | `feature/48_additional-fixes` | `1f2f3ea` | `tsc -b` + `eslint . --quiet` + `vitest run` → **69 files / 698 tests** |
| `covera-hono` | `feature/48_pre-launch-finishes` | `024b185` | `node scripts/gate.mjs` → **GATE PASSED, 840 tests** |

Expected end state: `covera` **69 / 698** (unchanged — p1 and p2 add no test, D4/D7);
`covera-hono` **841** (p3 replaces 2 tests with 3, D19).

## Invariants to check after every phase

From `CLAUDE.md` (1–8: generated code untouched, no hardcoded user-facing strings, no `VITE_`
secrets, routes in the tables, query keys from `QUERY_ACTIONS`, network via `withAuth`/`publicApi`,
mutations invalidate, forms use zod) plus this feature's:

- **9.** `inspectionGuestUrl` / `accessLinkUrl` remain the only place a share URL is assembled.
- **10.** Each share surface still renders `guestInspectionMessage.messageTemplate` through exactly
  one `t()` call. p1 edits two of those surfaces.
- **11.** The archive re-encodes nothing — `append` passes the R2 body straight into the zip.
- **12.** Every `_pre` entry corresponds to an asset the claim names.

Run after each phase:

```bash
grep -rn "hidden md:inline" src/ ; \
git -C . status --short public/locales/ ; \
git -C ../covera-hono status --short src/api/ ; true
```

…expecting no output from the first two. (`src/api/` does not exist in `covera-hono`; the third is
belt-and-braces and is expected to be empty or trivially empty.)

## Execution protocol (verbatim — this is the contract)

```
You are executing a pre-written plan, one phase at a time. Do not design, redesign, or improve it.

SOURCES
- docs/what-was-missing-refinement/00-index.md — read ONCE at the start.
- docs/what-was-missing-refinement/p<N>.md — read ONLY the phase file you are about to execute.
- docs/what-was-missing-refinement.decisions.md — read ONCE. If a decision is missing, HALT; do not decide it.

SCOPE
- Execute phases 1–3 in order. Stop at the phase boundary.

PRECONDITION
- `npm run gate` must pass in the repo the phase belongs to. If not, STOP and report.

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

## Halt conditions (this plan specifically)

Stop and report — do not work around — if any of these is true:

1. `useIsMobile` no longer exists at `src/hooks/useIsMobile.ts`, or no longer exports `useIsMobile`.
2. The `optionalBadge` key is missing from any of the four `public/locales/*/host.json` files.
3. `beforePhotoRows` is no longer exported from `incidents.service.ts`.
4. The `items` rows returned by `getById` no longer carry `assetId`.
5. The gate's test counts are **lower** than the baselines above (a count that drops means a test was
   deleted rather than adapted).

## Execution mode decided before step 1 (anti-pattern: discovering it mid-run)

p1 and p2 are **presentational and tiny** — write them from the target text in the step, no
exploration. p3 is **verbatim logic**: reproduce the block exactly, then let the compiler and the
helper's test file be the judge. Nothing here needs a browser pass; every acceptance is a command.
