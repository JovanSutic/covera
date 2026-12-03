# Mobile reservations table — spec

**Feature id:** `mobile-reservations-table`
**Branch:** `feature/48_pre-launch-finishes`
**Supersedes:** D22 of `docs/pre-launch-prep.decisions.md` (the narrow-viewport card list) and the
mobile half of D23.

## Intent

The host's reservations list on `/host/apartments/:id` renders a compact card list below the `md`
breakpoint instead of a table (pre-launch prep phase 8, D22). The operator wants the table back at
that width: a real table with **three columns — guest, check-in, check-out** — carrying the short
date format. Nothing else about the page changes.

Desktop is already what it should be, so the only values that vary with the viewport are the column
set and the row tint:

- `isMobile` → 3 columns (guest, check-in, check-out), short dates (`Nov 30`), status-tinted rows.
- `!isMobile` → today's 6 columns (guest, check-in, check-out, platform id, status, actions), dates
  with the year (`Nov 30, 2026`), no row tint.

Pagination is one `DataTable` footer, so it works at both breakpoints.

## Behaviour

| Route | Component | Guard | Data | States | i18n |
| --- | --- | --- | --- | --- | --- |
| `/host/apartments/:id` (reservations tab) | `src/components/host/ReservationsTable.tsx` | `canOpenHost` (unchanged) | `useReservations({ apartmentId, page, limit })` (unchanged) | loading, empty, error, success — all through `DataTable` | `host` (no new keys) |

One `DataTable` instance at every width. `columns` and `rowClassName` are the only viewport-dependent
values; `data`, `pagination`, `onRowClick` and `emptyMessage` are identical at both.

## Data

None new. No endpoint, no query key, no generated-client change.

## Invariants this feature must not break

1. **No hardcoded user-facing strings.** No new copy, so no new key; the six
   `apartmentReservationsManager.columns.*` keys already exist in all four locales.
2. **Query keys come from `QUERY_ACTIONS`.** `useReservations` is untouched.
3. **The read stays the prefetched one** — the same `useReservations` call the route prefetches, so
   the table is a cache read and must not add a second request at either breakpoint.
4. **`DataTable` stays additive.** `rowClassName` is passed at both breakpoints (`""` on desktop),
   so no other caller's rendering changes.
5. **`isMobile` must not throw where `matchMedia` is absent** (jsdom 26.1.0): the hook returns
   `false`, i.e. desktop.

## Out of scope

- `DataTable`'s own layout, padding and markup — unchanged.
- The desktop column set, ordering, badges and kebab menu — unchanged.
- The `md` breakpoint value (Tailwind default, 768px) — unchanged.
- Every other table in the app.
- `docs/pre-launch-prep/*` — the superseded D22/D23 text is not rewritten; this spec is the record.

## Open questions

None.
