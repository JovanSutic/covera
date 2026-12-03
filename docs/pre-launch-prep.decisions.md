# Pre-launch prep — decisions

Every choice the executor would otherwise make mid-flight. Approve the table in one pass, or edit it
in place; do not leave a row in `OPEN`.

Four rows were **answered by the operator in the kickoff** and are marked `APPROVED (kickoff)`.
The rest are recommendations awaiting the same single pass.

**Status values:** `APPROVED` · `OPEN` (blocks execution) · `REJECTED` (kept for the record)

---

## Decisions

### A — Check-in/check-out times (source item 1)

| ID | Decision | Rationale | Status |
| --- | --- | --- | --- |
| D1 | The apartment gains `checkInTime` / `checkOutTime`, both `text` `NOT NULL`, default `"15:00"` / `"11:00"`, shape `HH:MM`. | Operator's own words plus a default so existing rows backfill by `NOT NULL DEFAULT`. `HH:MM` is exactly what `<input type="time">` reads and writes. | APPROVED (kickoff) |
| D2 | The reservation table and its API contract are **unchanged**. `checkInDatetime`/`checkOutDatetime` stay required full `timestamptz`; the alternative pair stays optional `timestamptz`. | Operator: "nothing on the BE should change … on the BE it is the same the datetime." Avoids a destructive migration and keeps the 8-hour cap arithmetic intact. | APPROVED (kickoff) |
| D3 | The reservation **create form** asks for DATES only. The submitted `checkInDatetime` is the selected check-in date plus the apartment's `checkInTime`; `checkOutDatetime` likewise. The apartment is already loaded on this page (`useApartmentsHost`), so the times are read from cache, not requested. | Operator: "the times are there in the UI just to be quicker, but on the BE it is the same the datetime." The alternative-fields toggle is deleted from this form. | APPROVED (kickoff) |
| D4 | The reservation page's alternative editor takes **TIME only** (`<input type="time">`), and composes `date-of-booked-time + alternative time` before PATCHing the existing `alternativeCheckInDatetime`/`alternativeCheckOutDatetime`. | Operator's explicit instruction. The booked date is the anchor for both. | APPROVED (kickoff) |
| D5 | Composition is robust to a same-day check-out: if the composed check-out instant is not after the composed check-in instant, the check-out date advances one day. | A date+time composed pair can otherwise invert on a same-day stay, producing a `RESERVATION_INVALID_RANGE` 400 the host cannot explain. | OPEN |
| D6 | The 8-hour alternative cap (`ALTERNATIVE_MAX_LATENESS_HOURS`) keeps its meaning, now measured from the booked instant composed with the apartment time. | The cap's purpose — bound how far a "late" arrival may move — is unchanged; only the baseline's provenance changes. | OPEN |
| D7 | `PATCH /apartments/{id}` is added (admin-guarded), and the admin dashboard apartment row gets an edit affordance reusing the create form's fields plus the two times. | Operator selected this. Without it the times silently define every reservation and cannot be corrected from the UI. | APPROVED (kickoff) |
| D8 | `checkInTime`/`checkOutTime` are optional in `UpdateApartment`; omitting them leaves them unchanged. | Ordinary partial-update semantics; matches `UpdateReservation`'s shape. | OPEN |

### B — Password reset (source item 2)

| ID | Decision | Rationale | Status |
| --- | --- | --- | --- |
| D9 | Two new pages: `/forgot-password` (request the mail) and a **reuse of the existing `/update-password`** for the recovery landing. | `/update-password` already resolves a session, subscribes to `onAuthStateChange` for `PASSWORD_RECOVERY`, and renders `PassUpdateForm`. The recovery branch is anticipated in that code and never exercised. | OPEN |
| D10 | `/forgot-password` is an `outsideRoutes` entry with `requires: "isAnonymous"`, beside `/login` and `/update-password`. | Those three are the reached-before-a-session tree and share the no-shell layout. `isAnonymous` matches `/login`'s rule for the same reason. | OPEN |
| D11 | The request calls `supabase.auth.resetPasswordForEmail(email, { redirectTo })` directly from the FE — via `useSupabaseTask().execute`, as `LoginForm` already calls `signInWithPassword`. | Supabase owns the mail; no backend endpoint is needed. `useSupabaseTask` already wraps the call with loading and error handling. | OPEN |
| D12 | `redirectTo` preserves the current language: it is built through `withLang(buildPath(appPaths.updatePassword), i18n.language)`. | Invariant 2 and the D24 lang rule; the operator lands in the language they were reading. | OPEN |
| D13 | `<input type="password" autoComplete="new-password">` is set on the PassUpdateForm's fields, and the page shows **which account** is being recovered. | Source item 2's operator-visible complaint. Browser autofill on a recovery page is the usual cause. **Trial-check this against the real page during execution** — the diagnosis is plausible, not confirmed. | OPEN |
| D14 | No new BE endpoint. Refused: a bespoke "send reset mail" route in covera-hono. | Supabase Auth already owns the token lifecycle; a second path would duplicate it. | REJECTED |

### C — Claim evidence archive (source item 3)

| ID | Decision | Rationale | Status |
| --- | --- | --- | --- |
| D15 | The archive is built **server-side** in covera-hono: `GET /incidents/{id}/evidence/archive` streams a zip of the evidence objects straight from R2. | Operator selected this. The browser never fetches image bytes today, and the API's CORS allow-list covers only the API origin — not the R2 image host — so a client-side zip depends on an unverified CORS policy. | APPROVED (kickoff) |
| D16 | The zip is written with a hand-rolled streaming store-method (no compression) writer, using `zlib.crc32` and an explicit `DecompressionStream`-free path. **No zip dependency is added.** | covera-hono has no zip library, and a Worker cannot buffer a large archive in memory. Store-method keeps CRC-only correctness and is ~60 lines. | OPEN |
| D17 | Entries are **never re-encoded**: bytes are piped from R2 into the zip as-is, so original EXIF survives. | The operator's hard requirement ("they need to have the original exif as how they are saved"). Re-encoding is the only thing that would strip it. | OPEN |
| D18 | File names are `{NN}_{assetName}_{kind}.{ext}` — e.g. `01_sofa_pre.jpg`, `02_sofa_post.jpg`, `03_tv_receipt.pdf` — where `NN` is the item's 1-based ordinal in the claim, `assetName` is the item's asset name slugified, and `kind` is `pre`/`post`/`doc`. De-dup with a numeric suffix. | The operator's stated use is handing evidence to Aircover, and Aircover needs to tell a before from an after. A slug is required because the name reaches a filesystem. | OPEN |
| D19 | The catch-all "all images of the asset" is **narrowed to the claim's own evidence**. The pre-property photos live in `apartment_images` keyed by the *reservation*, not the claim's asset, so including them would need a new cross-module read. | The operator's scenario is "a damage or theft claim … the images that he has". One claim's evidence is a coherent, already-authorised bundle. Flagged so the narrowing is a decision, not an omission. | OPEN |
| D20 | The button is active once the claim has at least one item with at least one photo; it sits on the claim page and hides (disabled with a hint) otherwise. | Operator: "this should be active as soon as you have added your damage photos." | OPEN |
| D21 | Download uses an authenticated `fetch` → `blob` → object-URL + temporary `<a download>`, revoking the URL after. | The endpoint is `withAuth()`-guarded, so a plain `<a href>` cannot carry the token. | OPEN |

### D — Mobile reservation list (source item 4)

| # | Decision | Rationale | Status |
| --- | --- | --- | --- |
| D22 | The desktop table is **unchanged in content**; a `md` breakpoint renders a compact mobile row: guest name, short check-in date, short check-out date, and the row background tinted by status. | Operator: "table on this page should be simple, cols name and check in and check out with short dates and rows painted to indicate the status." | OPEN |
| D23 | "Short date" is a **new shared helper** `formatShortDate(iso, locale)` in `src/lib/helpers/`, using `Intl.DateTimeFormat` with `{ month: "short", day: "numeric" }` → `Nov 30`. Not a new `Intl` variant inline in the table. | Operator's example is exactly `Nov 30`. `ReservationsTable` currently formats with `hour`/`minute` and a `year` — the defect. | OPEN |
| D24 | The helper passes the **active locale** (`i18n.language`), not `undefined`. | `undefined` resolves to the browser locale, which disagrees with the page's language. | OPEN |
| D25 | The status→tint map is a **new module-level record** keyed by the five `Reservation.status` values, applied as a row class; the existing `STATUS_BADGE_CLASSES` badge is untouched. | Reuses the established status colour language rather than inventing a second palette. | OPEN |
| D26 | `DataTable` gains an optional `rowClassName?: (row: T) => string` prop, defaulting to today's behaviour. | The tint is per-row and the three existing callers pass nothing, so they are untouched — the same additive shape `onRowClick` already uses. | OPEN |

### E — ExpandableImage placeholder (source item 5)

| # | Decision | Rationale | Status |
| --- | --- | --- | --- |
| D27 | The loading state becomes a **centred visible label** (`t("common.loadingImage")`), not only the `sr-only` label current code carries. The grey box and the pulse skeleton stay. | Operator: "have default background saying something like loading image in the center." The key **already exists** in `general` — this is a render change, not new copy. | OPEN |
| D28 | The file keeps its path despite the misspelling (`src/components/shared/ExpendableImage.tsx`); only its contents change. | Renaming would touch every importer and git history for no behavioural gain. | OPEN |

### F — Language selection on shared links (source item 6)

| # | Decision | Rationale | Status |
| --- | --- | --- | --- |
| D29 | `accessLinkUrl` and `inspectionGuestUrl` each gain an optional `lang?: AppLang` parameter, appended as `?lang=`. **`en` is omitted** (clean URL), matching `withLang`. | The recipient must land in the language the host chose. Both builders currently document a D9 that deliberately omits `lang`; this **reverses that decision** and the docstrings must be rewritten, not silently contradicted. | OPEN |
| D30 | This works because both target pages render **inside the app shell**, whose `Shell` renders `Header` — the only reader of `?lang=` — and `Header` calls `i18n.changeLanguage`. Verified: `appRoutes` carries both routes and `Shell.tsx` renders `<Header />`. | Had these been `outsideRoutes`, `?lang=` would have been inert on exactly the pages it targets. | OPEN |
| D31 | **One independent dropdown per surface**: an `AccessLinkLanguageSelect` for the cleaner link, and a guest-language select beside the guest message. Two separate pieces of state — they are two different recipients. | Operator: "these are 2 different independent things, cause on one we are talking to the guest and other to a cleaner." | OPEN |
| D32 | Each dropdown's **default is the page's current language** (`i18n.language`, i.e. the Header's lang); on change it re-derives the copied URL and the copied message. | Operator: "the default for both would be the main lang from the header or better said from the lang param." | OPEN |
| D33 | The dropdown's option list comes from a **new exported `LANGUAGES`** in `src/lib/router/lang.ts`, and **`Header.tsx` is refactored to consume it**. | The list is currently duplicated in `Header.tsx` and `lang.ts`; adding a third copy is the drift this file exists to prevent. Header is a shared component, so this is called out in the PR. | OPEN |
| D34 | The guest message's language is changed by **rendering `t("guestInspectionMessage.messageTemplate", { lng })` with an explicit `lng`** at copy time. No new keys, no server round trip. | react-i18next resolves `lng` from options over the instance default. Needs a **trial check** that the option is honoured in this version before the phase is written. | OPEN |
| D35 | Any dropdown whose language is the recipient's is **display-only over the message text**, which stays in the host's own UI language. | The template is a string with one placeholder; nothing else needs re-rendering. | OPEN |

### G — Cross-cutting

| ID | Decision | Rationale | Status |
| --- | --- | --- | --- |
| D36 | One plan directory, BE (covera-hono) phases 1–2 first, FE phases 3–10 after. | Operator selected this. Phases 3–4 read contract fields that do not exist until phase 1 ships and is regenerated. | APPROVED (kickoff) |
| D37 | Phase 7 (the archive button) needs **no** new generated symbol — it calls the endpoint with `fetch` through `withAuth()`. | Keeps the FE verifiable on the gate even if `api:generate` has not been re-run. | OPEN |
| D38 | Every phase that adds an i18n key adds it to **all four locales** (`en`, `de`, `tr`, `sr-Latn`), and each such phase ends with a command that dumps all four. | `localeParity.test.ts` asserts only `en ⊆ <locale>` and flattens recursively, so an extra key or a differing value slips through the gate. | OPEN |
| D39 | Tests: every phase containing pure logic ends with a test step. The four presentational phases (2, 6, 9, 10) are exempt, each named here. | The skill's test rule; silence is not an opt-out. | OPEN |
| D40 | One commit per phase, per repo. Docs commit separate from code commits. | House convention; both repos are separate git repos under one working tree. | OPEN |
| D41 | The reservation-create form's alternative-dates toggle is **deleted**, with its now-unused i18n keys; the alternative edit lives only on the reservation page. | Operator: "on FE during the reservation creation we shouldn't ask about the alternative check in and out, this should be done on the reservation page later." | APPROVED (kickoff) |

---

## Checklist — close every one of these before approval

**Shape**
- [x] Route paths decided: `/forgot-password` new; `/update-password` reused
- [x] Route table per route: `/forgot-password` → `outsideRoutes`; no other new route
- [x] Capability per route: `isAnonymous` (`/forgot-password`), `public` (`/update-password`) — both existing rules
- [x] No new path param → **n/a** (no change to `params.ts` or `paths.ts`)
- [x] Component location: `src/pages/ForgotPasswordPage.tsx` (routable), `src/components/forms/ForgotPasswordForm.tsx` (form)
- [x] Server state vs local state: the selected link language is `useState`; everything else is react-query
- [x] `QUERY_ACTIONS`: **reuse** `APARTMENTS_GET_ALL`, `APARTMENTS_GET_ID`, `INCIDENTS_GET_ID`; add none

**API**
- [x] Generated request functions by name: `postApartments` (existing), `patchApartmentsById` (**new, needs regen**)
- [x] Does the backend already expose it? **No** — `PATCH /apartments/{id}` and the evidence archive are new. Both are phase 1.
- [x] Does `npm run api:generate` need re-running? **Yes, after phase 1**, and it needs the backend reachable
- [x] Auth: `withAuth()` for the apartment update and the archive; `publicApi()` untouched; the reset call is Supabase-direct
- [x] Unreachable-backend phases: **3 and 4** (new apartment fields) and **7** (new endpoint)

**Auth and routing**
- [x] Capabilities named: `isAnonymous`, `public`, `canOpenAdmin`, `canOpenHost`
- [x] Deliberate publicity: `/update-password` stays `public` and the reason is already commented in `public.ts`

**States** — one row per state
- [x] Loading / empty / error / success enumerated in the spec's Behaviour table
- [x] Mutations are pessimistic; the apartment update invalidates `APARTMENTS_GET_ALL` + `APARTMENTS_GET_ID`; the reservation update keeps its two existing invalidations

**Copy and i18n**
- [x] Namespaces: `general` (auth, ExpandableImage), `host` (apartments, reservations, claim). No new namespace.
- [x] Key names decided in each phase file; `common.loadingImage` already exists
- [x] `de`/`tr`/`sr-Latn`: `npm run i18n:translate` covers them; D38 makes it a per-phase check

**Forms**
- [x] Zod schemas colocated in the form files, matching `CreateApartmentForm`'s existing shape
- [x] Field-level errors use existing `createApartmentForm.validation.*` keys, extended with two new time keys
- [x] Validation duplicating a backend rule: the time shape `HH:MM` is also enforced by the backend schema; **the backend wins** at runtime, the FE schema is for the message

**Evidence**
- [x] Testable-logic phases and their test files listed in `00-index.md` §Test plan
- [x] Exempt phases: 2, 6, 9, 10 (presentational), with D39 as the opt-out
- [x] Tests live beside the module as `*.test.ts(x)`

**Process**
- [x] Commit granularity: one per phase (D40)
- [x] Doc updates: this spec, these decisions, the plan directory; `pre-launch-prep.md` is **left untouched** as the source of intent
- [x] Shared components changed: `DataTable` (additive prop), `Header` (language list extraction), `ExpandableImage` (render). **All three are called out in the PR.**

---

## Rejected alternatives

| ID | Alternative | Why rejected |
| --- | --- | --- |
| R1 | Keep the time on the reservation and sync it from the apartment at read time | Two sources for one fact; the drift is exactly the bug being fixed |
| R2 | Move the times to the LOCATION rather than the apartment | An apartment is what a reservation belongs to; a location is shared by many |
| R3 | Store the apartment times as an interval or two `time` columns instead of `text` | `text` `HH:MM` round-trips through JSON and `<input type="time">` identically; a `time` column arrives at the client as `15:00:00` and needs slicing anyway |
| R4 | Client-side zip for the claim images | Depends on an unverified CORS policy on the R2 image host; the API's allow-list does not include it |
| R5 | Recompress the archive to shrink it | Silently strips the EXIF the operator explicitly requires |
| R6 | Split the mobile table into its own route or page | Duplicates the read and the status logic for a viewport change |
| R7 | Rename `ExpendableImage.tsx` to fix the typo | Touches every importer and produces a large diff with no behavioural change |
| R8 | A single shared language dropdown for both share surfaces | The two links go to different recipients; one control would couple them |

---

## Facts verified while writing this (with the command that verified them)

| Fact | Verified by | Result |
| --- | --- | --- |
| Baseline gate is green | `npm run gate` | exit 0 — 58 files, 626 tests |
| zod 4.4.3 time validator accepts `HH:MM` | `node -e "z.iso.time({precision:-1}).safeParse('15:30')"` | `true`; `'15:30:00'` → `false` |
| zod date validator | same script | `z.iso.date().safeParse('2026-11-30')` → `true` |
| `?lang=` has a reader on the shared-link target pages | `cat src/components/layout/Shell.tsx` | `Shell` renders `<Header />`; both routes are in `appRoutes` |
| `common.loadingImage` already exists | `grep -rn "loadingImage" public/locales/` | present in `en`/`general.json` |
| `PATCH /apartments/{id}` does not exist | covera-hono `apartments.contract.ts` | create/list/get/tokens/confirm/host-me only |
| covera-hono has no zip library | `grep zip package.json` | no `jszip`/`fflate`/`archiver` |
| covera-hono gate exists and differs | `cat scripts/gate.mjs` | typecheck + lint + tests + 5 structural rules + contracts |
| R2 is presigned per object, 300s | `incidents.service.ts:1293,1546` | `getSignedUrl(..., { expiresIn: 300 })` |
| The API's CORS allow-list is API-only | `src/index.ts:39-45` | two origins, both the API/app host — not the R2 image host |
| `ReservationsTable` formats with time + year | `src/components/host/ReservationsTable.tsx:61-70` | `hour`, `minute`, `year` — the D23 defect |
| The language list is already duplicated | `Header.tsx:13-18` and `lang.ts:13` | two copies of `["en","de","tr","sr-Latn"]` |
| `/update-password` already handles recovery | `src/pages/PassUpdatePage.tsx:88` | listens for `PASSWORD_RECOVERY` |
| No forgot-password affordance exists | `grep -rn "forgot\|resetPasswordForEmail" src/` | no hits |
