# Guest inspection link — execution index

Spec: [../guest-inspection-link.md](../guest-inspection-link.md) · Decisions: [../guest-inspection-link.decisions.md](../guest-inspection-link.decisions.md)

Follow-up to `feature/54_actions-access` ([../actions-access/00-index.md](../actions-access/00-index.md)).
Baseline verified green **2026-11-30**: `npm run gate` → exit 0, **54 files / 600 tests**.

**The backend is deployed and no phase here needs a change to it.** Every acceptance criterion is
`npm run gate`, a grep, or a `node -e` locale dump. No step depends on a live request.

**`npm run gate` is `tsc -b && eslint . --quiet && vitest run`** — verified in `package.json`, not
assumed.

## Phases

| Phase | File | Touches | Outcome (observable gain) | Requires |
| --- | --- | --- | --- | --- |
| 1 | [p1.md](./p1.md) | `src/lib/helpers/actionWindows.ts`, `actionWindows.test.ts` | An outstanding active link is a rule the table can express, pinned by three tests | — |
| 2 | [p2.md](./p2.md) | `src/lib/helpers/guestInspectionUrl.ts` (new) + test (new) | One builder for the guest link, tested against the wrong page it must never produce | — |
| 3 | [p3.md](./p3.md) | `src/lib/api/queries/specialAccess.ts`, `src/components/host/ReservationLinksSection.tsx`, `public/locales/*/host.json` | The section names the guest, disables button 4 while a link is live, and uses the one builder | 1, 2 |
| 4 | [p4.md](./p4.md) | `src/pages/host/ReservationPage.tsx`, `src/hooks/useReservationActions.ts`, `src/lib/helpers/reservationActions.ts`, `src/components/host/ReservationActionsBar.tsx`, `ReservationActionsMenu.tsx`, `reservationActions.test.ts`, `ReservationActionsMenu.test.tsx`, `public/locales/*/host.json` | Both Airbnb-message surfaces carry the minted access link; the second builder is gone | 2, 3 |
| 5 | [p5.md](./p5.md) | `public/locales/{en,de,tr,sr-Latn}/host.json` | The reported copy is fixed in four languages | 3, 4 |

## Dependency graph

```
P1 ──┐
     ├── P3 ── P4 ── P5
P2 ──┘
```

- **P3 needs P1** — the section feeds `hasActiveLink`, which P1 adds.
- **P3 needs P2** — the section calls `guestInspectionLinkUrl`.
- **P4 needs P2** — both message surfaces call `guestInspectionLinkUrl`.
- **P4 needs P3** — it adds the `enabled` flag the table popover passes (P3.1).
- **P5 needs P3 and P4** — it finalises strings whose keys those phases introduce.

**P1 and P2 are independent** and may run in either order or in parallel: one touches the rule
table, the other creates a new file. Neither imports the other.

**P3, P4 and P5 all touch `public/locales/*/host.json`.** If two executors run at once, serialize
those four files. P3 adds a key, P4 adds a key, P5 changes values — no phase deletes one.

## Invariants — check at every phase boundary

The eight repo invariants, plus these three:

9. **One computation per rule** — every enable rule comes from `getActionWindows`.
10. **One clock per page** — `now` is captured once at render. (`ReservationActionsMenu` is a leaf
    popover, not a page, and reads its own clock; see P4.3.)
11. **One URL builder** — every rendering of the guest link calls `guestInspectionLinkUrl`. No call
    site re-derives the path, and none builds `appPaths.inspection`.

Plus: **never run `npm run i18n:translate`** — it corrupts array-valued keys. **Never hand-edit
`src/api/generated/`** — this feature does not need to.

## Execution protocol

```
You are executing a pre-written plan, one phase at a time. Do not design, redesign, or improve it.

SOURCES
- docs/guest-inspection-link/00-index.md — read ONCE at the start (dependencies, invariants, halt conditions).
- docs/guest-inspection-link/p<N>.md — read ONLY the phase file you are about to execute.
- docs/guest-inspection-link.decisions.md — read ONCE. If a decision is missing, HALT; do not decide it.

SCOPE
- Execute phases <A>–<B> in order. Stop at the phase boundary.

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

- `npm run gate` red and one honest fix attempt does not clear it
- The plan contradicts the code in a way that changes observable behaviour
- A step needs a file outside its Touch list
- A decision the plan does not cover changes observable behaviour
- A step needs a translation key that exists in no locale file
- The generated client does not export a request function a step assumes
- Any step that makes `npm run dev` render a blank page at `/` is a regression, not a cosmetic issue
- A step that changes `src/api/generated/` by hand — halt
- An Edit is refused by the permission classifier — report the raw denial; do not reword to evade

## Known plan hazards (read before executing)

These are the failure classes the `feature/54` plan hit, re-checked against this one:

1. **`grep -c` counts matching LINES, not occurrences, and it matches comments.** Every baseline in
   this plan was measured on 2026-11-30 and the non-zero ones are stated inline. Two traps this plan
   already hit: `ReservationLinksSection.tsx` carries a `Date.now()` mention in the `now` prop's
   JSDoc (raw 1, code 0 — use the code-only filter), and `ReservationPage.tsx`'s
   `appPaths.inspection` is **1** line, not 2, because the call spans one line. Where a count is
   load-bearing the bullet says so; **count the call, not the mention**.
2. **A predicted test count may be wrong.** P1 predicts 26 in `actionWindows.test.ts` (23 baseline +
   3), P4 predicts 7 in `reservationActions.test.ts` (8 − 1 deletion). If the real number differs,
   the *assertion* is what matters — report the actual count and the diff.
3. **P4.2/P4.3 remove a parameter that cascades.** `inspectionId` is threaded through four files;
   p4.md's §"Why `inspectionId` is deleted" lists all of them, and its steps touch all of them. If
   `tsc -b` names a fifth, STOP — the halt rule for a file outside Touch applies.
4. **No step should need a second read of a source file.** If one does, the plan is wrong; report.
5. **The rule change is not optional cosmetics.** `copyMessage.enabled` currently tests the
   inspection record, which is *wrong* for this feature: a freshly minted, unredeemed link has no
   inspection behind it, so the old rule disables the copy row for exactly the reservation the host
   just made a link for. p4.md explains this; do not "simplify" it back.

## Definition of done

- [ ] `npm run gate` green, with the test count **above** the 54 files / 600 tests baseline
- [ ] Every touched i18n key present in all four locales (`node -e` dump per phase, not just the gate)
- [ ] Button 2 reads "Create guest inspection link" with guest-facing copy above it
- [ ] Button 4 is disabled and explains itself while an active link exists
- [ ] Both Airbnb-message surfaces build `/inspection-guide/...?accessId=…`
- [ ] `grep -rn "appPaths.inspection\b" src/` → only `src/pages/InspectionPage.tsx` and the route
      table (the read-only walkthrough stays mounted, by D-rejected-alternative)
- [ ] Docs committed separately from code; one commit per phase, on `feature/54_actions-access`
