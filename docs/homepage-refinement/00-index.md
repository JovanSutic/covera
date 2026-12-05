# Homepage refinement — plan index

Executes `docs/homepage-refinement.md` (spec) and `docs/homepage-refinement.decisions.md` (D1–D28).
Feature branch: `feature/56_home-page`, continuing from `4564777`.

**Baseline gate: green at 74 files / 728 tests** (measured 2026-12-05, before this plan). The gate
is `tsc -b && eslint . --quiet && vitest run`. Nothing runs it for you — no hooks, no CI.

**The baseline tree is dirty, deliberately.** `feature/56_home-page`'s own p1–p6 are **uncommitted**:
the nine `docs/homepage*` deletions, the four locale files, the two `__checks__` files,
`routes/public.ts`, the `FormPage.tsx` deletion, and the untracked `HomePage.tsx`, `HomePage.test.tsx`
and five `src/components/home/*.tsx` files. This plan builds on that state and does not change it.

**Consequence for the commit convention:** commit the prior feature's work **before** p1, or p1's
commit swallows it and the review diff for this feature becomes unreadable. The gate is green on
that dirty tree, so the baseline is sound — it is only the commit boundary that needs setting first.

**Backend: not involved.** The page is static; no phase may add a request, and no acceptance
criterion depends on the network. `npm run build` is forbidden (its `prebuild` calls
`api:generate`, which fetches over the network and rewrites `src/api/generated/`).

## Phases

| Phase | Files touched | Outcome | Needs |
| --- | --- | --- | --- |
| p1 | `src/lib/helpers/homeSections.ts` (+ its test), `src/components/router/Shell.tsx`, `src/components/Header.tsx` (+ new test), `src/components/home/HomeSectionLinks.tsx` (new), `HomeNav.tsx` (delete), `HomePage.tsx`, the eight block components, all four locale files | One navigable bar; anchors land below the bar; `claims` is a declared section; `nav.cta` gone | — |
| p2 | `HomeHeroVisual.tsx`, `HomeProofArtifact.tsx`, `HomeClaims.tsx` (new), `HomePage.tsx`, all four locale files | The visuals show the reservation record, not a capture screen; the `claims` block exists | p1 |
| p3 | the seven copy blocks, all four locale files | Every copy issue (2, 3, 5, 6, 8, 10, 11) resolved, in four languages | p2 |
| p4 | none (measurement + diff read) | The ratchet is measured and reported; the D9 vocabulary sweep passes in all four locales | p3 |

## Dependency graph

- **p2 needs p1** because `HomeClaims` mounts into a section `id` that p1 adds to the registry;
  building it against an unregistered id would fail `HomePage.test.tsx`.
- **p3 needs p2** because the keys p3 rewrites are the ones p2's new blocks render — p2 fixes the
  key *list*, p3 fixes the key *values*. Splitting the other way means p2 ships blocks whose keys
  p3 then renames.
- **p4 needs p3** because it measures the finished copy.

Phases are strictly sequential. There is no parallelism here.

### Why there is no "translations" phase — read this before restructuring

The obvious split is "p1 code, p2 blocks, p3 English, p4 the three translations". **It does not
work, and it would have turned the gate red at p2.** Two checks make a deferred translation phase
impossible:

- `localeParity.test.ts` asserts `en ⊆ <locale>`. A key added to `en/home.json` alone is a red gate
  the moment it is added.
- `localeIntegrity.test.ts`'s ratchet caps how many values in `de`/`tr`/`sr-Latn` may be identical
  to English (57 / 38 / 40 today, and all three sit at or near their ceiling). A dozen new English
  keys copied into `de` as placeholders breaks it just as hard.

So **every phase that changes `en/home.json` changes all four files and translates as it goes.**
p2 and p3 each end with a translation step for exactly the keys they touched, and p4 verifies the
counts rather than producing them. This costs a translation step per phase and buys a green gate at
every phase boundary, which is the whole point of the protocol.

## Invariants — check after every phase

The skill's list, plus this feature's:

1. `src/api/generated/` untouched.
2. No hardcoded user-facing string — every label through `t()` from the `home` namespace.
3. No secret in a `VITE_` var (nothing here adds env config).
4. Routes stay in the route tables; `src/App.tsx` untouched.
5. Query keys from `QUERY_ACTIONS` — **not applicable**, the page has no query.
6. Network via `withAuth()`/`publicApi()` — **not applicable**, no request.
7. Mutations invalidate — **not applicable**.
8. Forms use zod — **not applicable**.
9. **`NAV_SECTIONS ⊆ HOME_SECTION_IDS`**, no duplicates, `HOME_SECTION_IDS` order is the page order.
10. **`HomePage` renders with no router, no query client, no session.** If this ever throws, a block
    grew a dependency the shell is supposed to own.
11. **Every `HOME_SECTION_IDS` entry has a matching `<section id>` in the rendered page.**
12. **`en ⊆ <locale>` for every key, and no orphan key left in a target locale.**
13. **No locale value contains `live camera`, `captures live`, or video-sense `real-time`** (D9).
14. **`HomeNav.tsx` is gone and nothing imports it.**

## Execution protocol

```
You are executing a pre-written plan, one phase at a time. Do not design, redesign, or improve it.

SOURCES
- docs/homepage-refinement/00-index.md — read ONCE at the start (dependencies, invariants, halt conditions).
- docs/homepage-refinement/p<N>.md — read ONLY the phase file you are about to execute.
- docs/homepage-refinement.decisions.md — read ONCE. If a decision is missing, HALT; do not decide it.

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
- the generated client does not export the request function a step assumes;
- a locale-integrity count would need a ratchet raise **larger than D29 allows** (at most +1 per
  locale, must be caused by a key this feature adds, which the report must name). A raise of +1
  within D29 is pre-approved and is not a halt; anything more is.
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

One commit per phase, at the phase boundary, after the gate is green. Docs commits separate from
code commits. The plan directory and the spec/decisions land in the phase they describe.

## Definition of ready-to-execute

- [x] Spec exists, "Open questions" is empty
- [x] Every decision has an ID and an approved status; no "decide later"
- [x] Every phase with testable logic has a test step (D25)
- [x] This file has the phase table, dependency graph, invariants and the protocol
- [x] Every phase file is at or under 400 lines
- [x] `node scripts/plan-budget.mjs` exits 0
- [x] No step has a `Goal` field; every step has Touch / Do / Accept / Verify
- [x] Every Accept is a command or a grep with a stated expected result
- [x] `npm run gate` is green on the baseline
