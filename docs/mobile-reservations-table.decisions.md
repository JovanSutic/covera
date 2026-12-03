# Mobile reservations table — decisions

One row per choice the executor would otherwise make mid-flight. Approved in one pass.

## A — The `isMobile` signal

| ID | Decision | Rationale | Status |
| --- | --- | --- | --- |
| D1 | `isMobile` comes from a **new shared hook** `useIsMobile` in `src/hooks/useIsMobile.ts`, built on `window.matchMedia`. | Operator's choice. No media-query hook exists in the repo; other tables can reuse it. It is also the only way to make "3 columns on mobile" an assertable value rather than a CSS illusion. | APPROVED |
| D2 | The query is `(max-width: 767px)` — Tailwind's `md` is `min-width: 768px`, and the card list it replaces was `md:hidden`. The string is exported as `MOBILE_MEDIA_QUERY`. | The new table must break at exactly the width the old list did, or a host at 700px sees neither layout's intent. One exported constant keeps the query and any `md:` class from drifting. | APPROVED |
| D3 | Where `window.matchMedia` is absent (jsdom), the hook returns **`false`** — desktop. | Trial-checked: jsdom 26.1.0 has no `matchMedia` at all, so an unguarded hook throws in every test that renders the table. Desktop is the conservative default: the full table, not a truncated one. | APPROVED |

## B — What varies with the viewport

| ID | Decision | Rationale | Status |
| --- | --- | --- | --- |
| D4 | `columns` is **one `useMemo` that branches on `isMobile`**: the 3 base columns always, plus platform id / status / actions only when `!isMobile`. | Operator: "the only thing that needs to change because of the mobile desktop is the columns definition nothing else." | APPROVED |
| D5 | The date format is `formatShortDate` (`Nov 30`) when `isMobile`, `formatShortDateWithYear` (`Nov 30, 2026`) otherwise. **Both helpers already exist** in `src/lib/helpers/formatShortDate.ts`; neither is changed. | Operator: "dates should be in the smaller format" on mobile, desktop "remains as it is". D23's helpers already encode both, so this is selection, not new formatting code. | APPROVED |
| D6 | The status row tint (`STATUS_ROW_CLASSES`) is applied **only when `isMobile`**; desktop passes `""`. | Operator: "desktop rows shouldn't have the background color while the mobile ones should." Supersedes the phase-8 reading of D25, which tinted the mobile card. | APPROVED |
| D7 | The desktop table's content is otherwise **byte-for-byte today's**: same six headers, same badge, same kebab, same row click. | Operator: "!isMobile would just remain as it is on desktop." | APPROVED |
| D8 | One `DataTable` instance renders at both widths. The `<ul className="md:hidden">` card list, the `hasRows` split and the `hidden md:block` wrapper are **deleted**. | Operator: "right now this is not the table, and I need it to be the table." A single instance is also what makes pagination work at both widths (D9). | APPROVED |
| D9 | Pagination, `onRowClick`, `emptyMessage` and the error branch are **shared and untouched**. No separate mobile pager. | Operator: "the pagination should work both on mobile and desktop." | APPROVED |
| D10 | **No new i18n keys.** The mobile table reuses `columns.guest`, `columns.checkIn`, `columns.checkOut`, which already exist in `en`, `de`, `tr` and `sr-Latn`. | Verified by reading all four `host.json` files. No locale step is needed and none is planned. | APPROVED |

## C — Tests, commits, and what this supersedes

| ID | Decision | Rationale | Status |
| --- | --- | --- | --- |
| D11 | `p1` ends with a test for the hook (5 cases, including the absent-`matchMedia` guard). | The hook is pure logic and the guard is a real failure mode, not a hypothetical. | APPROVED |
| D12 | `p2` ends with a **render test asserting 3 column headers when `matchMedia` reports mobile and 6 when it does not**, plus the mobile-only row tint. | This is the operator's acceptance criterion stated as a command, which is the only way it is checkable without a browser. Layout (does it overflow at 375px?) is deliberately **not** asserted — jsdom has no layout. | APPROVED |
| D13 | The plan has **two phases**, not more. | The change is two files plus two test files; a longer plan would be the failure mode §"Budgets" exists to prevent. | APPROVED |
| D14 | Commits: one per phase; the docs commit is separate from the code commits. Nothing is pushed. | Repo convention (skill Stage 7). | APPROVED |
| D15 | **Rejected:** keep the card list and add a pager to it. | Operator asked for a table, not a paginated list. | REJECTED |
| D16 | **Rejected:** render every column always and hide the desktop-only ones with `hidden md:table-cell`. | `ColumnDef.className` reaches the `<th>`/`<td>` but the table would still size six columns; and it makes "3 columns" unassertable. The branch in `columns` is what the operator asked for. | REJECTED |
