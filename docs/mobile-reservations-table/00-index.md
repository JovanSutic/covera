# Mobile reservations table — plan index

Read this file once at the start. Then read **only** the phase file you are about to execute.

## Phase table

| Phase | Files touched | Outcome | Prerequisite |
| --- | --- | --- | --- |
| `p1.md` | `src/hooks/useIsMobile.ts` (create), `src/hooks/useIsMobile.test.ts` (create) | `isMobile` is available as a boolean, and is `false` where `matchMedia` is absent | — |
| `p2.md` | `src/components/host/ReservationsTable.tsx` (edit), `src/components/host/ReservationsTable.test.tsx` (create) | One `DataTable` at every width; 3 columns + short dates + tinted rows on mobile, today's 6 columns on desktop | p1 |

## Dependency graph

`p2` consumes `useIsMobile` and `MOBILE_MEDIA_QUERY` from `p1`. Nothing else links them; `p1` is a
standalone hook and could ship alone.

## Invariants to check after every phase

From the skill's §Invariants, plus this feature's:

1. `src/api/generated/` is untouched (no phase edits it).
2. No hardcoded user-facing strings — this feature adds none, and adds no locale keys (D10).
3. Query keys come from `QUERY_ACTIONS` — `useReservations` is untouched.
4. `DataTable` stays additive — `rowClassName` is passed at both breakpoints.
5. The table must not issue a second reservations request at either breakpoint.
6. `isMobile` must not throw when `window.matchMedia` is undefined.

## Execution protocol

```
You are executing a pre-written plan, one phase at a time. Do not design, redesign, or improve it.

SOURCES
- docs/mobile-reservations-table/00-index.md — read ONCE at the start.
- docs/mobile-reservations-table/p<N>.md — read ONLY the phase file you are about to execute.
- docs/mobile-reservations-table.decisions.md — read ONCE. If a decision is missing, HALT; do not decide it.

SCOPE
- Execute phases 1–2 in order. Stop at the phase boundary.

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

Same list as the protocol's HALT AND ASK. In addition, for this feature: if `DataTable`'s prop
surface has gained or lost `rowClassName` since this plan was written, HALT — `p2` step 2.2 depends
on it existing.

## Environment note

The backend is not needed. Every acceptance criterion is `npm run gate`, a `vitest` run, or a grep.
No step depends on a live request, and no step needs a browser.
