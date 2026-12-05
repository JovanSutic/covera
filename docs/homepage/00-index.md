# Homepage — plan index

Feature: replace the placeholder at `/` with the eight-block marketing home page
(`docs/homepage.md`, `docs/homepage.decisions.md`).

## Phase table

| Phase | Files touched | Outcome | Needs |
| --- | --- | --- | --- |
| p1 | `src/lib/helpers/homeSections.ts` (new), `src/lib/helpers/homeSections.test.ts` (new), `public/locales/en/home.json` (new), `src/lib/__checks__/localeParity.test.ts`, `src/lib/__checks__/localeIntegrity.test.ts` | The section registry, the English copy, and the two parity checks aware of the `home` namespace | — |
| p2 | `src/components/home/HomeHeroVisual.tsx` (new), `src/components/home/HomeProofArtifact.tsx` (new), `src/components/home/HomeVisuals.test.tsx` (new) | The two code-built product visuals | p1 |
| p3 | `src/components/home/HomeNav.tsx`, `HomeHero.tsx`, `HomeBenefits.tsx`, `HomeContrast.tsx` (all new) | The top half: recognition | p1, p2 |
| p4 | `src/components/home/HomeMechanism.tsx`, `HomeProof.tsx`, `HomePricing.tsx`, `HomeFinalCta.tsx`, `HomeFooter.tsx` (all new) | The bottom half: conviction and conversion | p1, p2 |
| p5 | `src/pages/HomePage.tsx` (new), `src/pages/FormPage.tsx` (delete), `src/lib/router/routes/public.ts` | The page exists at `/` | p3, p4 |
| p6 | `public/locales/{de,tr,sr-Latn}/home.json` (validate; hand-correct), `src/lib/__checks__/localeParity.test.ts`, `src/lib/__checks__/localeIntegrity.test.ts` | The three translations validated and corrected; both parity checks aware of `home` | p1, p5 |
| p7 | — (review only) | Gate green, diff read | p6 |

## Dependency graph

- **p2 → p1**: both visuals render `t()` keys from the `home` namespace and are named in
  `HOME_SECTION_IDS`'s sibling constant set; they need p1's key names to exist.
- **p3, p4 → p1, p2**: every block renders p1's keys. `HomeHero` composes p2's `HomeHeroVisual`;
  `HomeProof` composes p2's `HomeProofArtifact`. Without p2 they have nothing to mount.
- **p3 ∥ p4**: independent of each other — different files, no shared new symbol.
- **p5 → p3, p4**: `HomePage.tsx` imports all nine blocks; it cannot compile before they exist.
- **p6 → p1, p5**: the operator runs `npm run i18n:translate` **after p1**, so the three files exist
  before p6; p6 validates and hand-corrects them, then wires both parity checks. The checks follow
  p5 because the keys must actually be rendered before parity is meaningful.
- **p7 → p6**: review reads the finished diff.

## Invariants — check after every phase

Repo-wide (from the feature-kickoff skill):

1. `src/api/generated/` is never hand-edited.
2. No hardcoded user-facing strings — every label goes through `t()`.
3. No secret in a `VITE_` env var.
4. Routes live in the route tables; `src/App.tsx` mounts the router only.
5. Query keys come from `QUERY_ACTIONS`.
6. Network calls go through `withAuth()` / `publicApi()`.
7. Mutations invalidate what they changed.
8. Forms validate with a zod schema.

Feature-specific (`docs/homepage.md` §Invariants):

9. `src/api/generated/` untouched — this feature makes no API calls.
10. Every user-facing string goes through `t()` with the `home` namespace, except `BRAND_NAME`
    and `CONTACT_EMAIL`.
11. `localeIntegrity`'s `ENGLISH_IDENTICAL_BASELINE` is never raised.
12. No `<` or `>` in any `home` value.
13. Every `NAV_SECTIONS[].id` is in `HOME_SECTION_IDS` and renders as an `id` attribute.
14. Every block is responsive (single column below `sm`) and dark-mode complete.

## Execution protocol

```
You are executing a pre-written plan, one phase at a time. Do not design, redesign, or improve it.

SOURCES
- docs/homepage/00-index.md — read ONCE at the start (dependencies, invariants, halt conditions).
- docs/homepage/p<N>.md — read ONLY the phase file you are about to execute.
- docs/homepage.decisions.md — read ONCE. If a decision is missing, HALT; do not decide it.

SCOPE
- Execute phases 1–7 in order. Stop at the phase boundary.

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

Beyond the protocol's list, this feature halts on:

- **A `home` key needed by a block is absent from `en/home.json`.** The key list in p1 is the
  contract; a block wanting a key that is not in it means the plan is wrong. Report the key and
  the block; do not invent a key.
- **`localeIntegrity` is red on `tr` or `sr-Latn`, or on `de` above 57.** D15 permits exactly one
  raise — `de` 54 → 57, for the three values named in p6 step 6.4. Anything else means a value
  should have been translated and was not; fix the value by hand.
- **`npm run i18n:translate` fails or rate-limits to a standstill** (p6 step 6.1, when a re-run is
  needed to fill a short file). Report which keys are missing in which locale and stop;
  hand-writing three locales is a different decision.

## Baseline

`npm run gate` green on `feature/56_home-page` at kickoff: **71 test files / 713 tests**.
The suite must end at **≥71 files / ≥713 tests**, with p1 and p2 each adding one file.
