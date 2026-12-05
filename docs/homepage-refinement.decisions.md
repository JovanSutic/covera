# Homepage refinement — decisions

Every choice the executor would otherwise make mid-flight. Approved by the operator 2026-12-05
except where a row records the operator's own answer to the four interview questions.

| ID | Decision | Rationale | Status |
| --- | --- | --- | --- |
| D1 | The section anchors render **inside `Shell.tsx`'s `Header`**, gated on the current route being the index route. `src/components/home/HomeNav.tsx` is **deleted**. | Operator's answer to interview Q1. One bar, brand left, anchors centre, language switcher right — the app's own header, which is the bar the operator called "the old one". | Approved |
| D2 | The home gate is `useMatches().at(-1)?.id === "/#page"`. The id lives in **one exported constant**, `HOME_ROUTE_ID`, in `src/lib/helpers/homeSections.ts`; `Header` imports it. | Trial-compiled 2026-12-05: on `/` the real tree matches `["root","root#hydrate","/#page"]`; off home the leaf is e.g. `/login#page`. The literal is a bare string in `defineRoutes.tsx:162` and no constant exports it — renaming it would silently stop the anchors rendering with the gate still green. One constant makes the coupling visible. | Approved |
| D3 | The anchor links sit in a new `src/components/home/HomeSectionLinks.tsx`, rendered by `Header`. `Header` keeps its own brand, `ProfileDropdown` and language switcher untouched. | Keeps `Header.tsx` (already 252 lines) from carrying the nav markup; the new file is the only home-aware piece of shared chrome. | Approved |
| D4 | The anchors are `hidden sm:flex`, matching the deleted `HomeNav`'s rule. | At phone width the bar would otherwise wrap or crowd the avatar. The three anchors are a shortcut, not the only path — every block is still reachable by scrolling. | Approved |
| D5 | Each `<section>` in `HomePage`'s eight blocks gains `scroll-mt-12`. | The bar is `h-12` (48 px) and sticky. Without this, every anchor click lands with the section's heading hidden behind the bar. `scroll-mt-12` is exactly the bar height. | Approved |
| D6 | **Hero visual**: `HomeHeroVisual.tsx` becomes a mock of the **mobile reservations list** — apartment name header, three reservation rows (guest + check-in → check-out) with the status tint `ReservationsTable.tsx` uses on mobile. | Operator's answer to interview Q2. It is the layout the operator pointed at ("more alike with our reservations page"), and it removes every capture/camera word and picture in one change (issue 2 + issue 4 together). | Approved |
| D7 | The hero visual keeps `aria-hidden="true"` and stays `hidden sm:block`. | Invariant 14 of the prior spec. A screen reader narrating a fake table is worse than silence; the copy beside it already states the claim. | Approved |
| D8 | The hero visual's strings are **the same keys the proof artifact uses** (`proof.artifact.apartmentValue`, ...) or new `hero.visual.*` keys — never a shared mutable literal. | The prior visual reused `proof.artifact.apartmentValue` deliberately, so the two mockups depict the same apartment. Keep that: the hero list and the proof record must name the same place or the page contradicts itself. | Approved |
| D9 | **Vocabulary rule**: no locale value may contain `live camera`, `live-camera`, `captures live`, or `real-time` used to mean video. The replacement vocabulary is *photo*, *record*, *proof*, *timestamped*, *the state of the apartment and its assets*. | Issue 2. "Live camera" implies CCTV, which the product is not and which the agency cannot lawfully run in a guest's apartment. | Approved |
| D10 | **Framing rule**: the apartment's condition across stays leads. Turnover is one event inside a per-apartment log — the log is the product, the turnover is the entry. | Issue 3. The buyer's asset is the apartment, not the turnover; and the log is what makes the record cumulative rather than a one-off. | Approved |
| D11 | The **leverage benefit card** keeps its slot but its copy drops "Undeniable" and states the mechanism: you hold every photo that shows the apartment's state before each guest, so a dispute is settled on evidence rather than on recollection. | Issue 5. The card's tag ("Protection") and icon (`Scale`) stay; only the claim is softened to what the product delivers. | Approved |
| D12 | The **credibility benefit card** is rewritten around **professionalisation** — "run a more professional operation" — and becomes the home of issue 8. | Operator's answer to interview Q4. The deleted identity doc already frames this card as "Hotel-Grade Professional Credibility", so this is a copy rewrite, not a new concept. | Approved |
| D13 | The **contrast block** (`two hours before check-in`) is rewritten to name the concrete mechanism per row: photo proofs per asset, per reservation, timestamped; the guest-inspection delivery; filtering; downloadable proofs. Its five-row shape is unchanged. | Issue 6. "The two hours are your blind spot" is kept as the emotional hook (it is the page's best line); the right column stops being abstract and lists what exists. | Approved |
| D14 | A **new section `claims`** is inserted after `proof` and before `pricing`. It is the home of issue 7 (guided damage-claim assistance) and issue 11 (Airbnb Resolution Center / AirCover alignment). | Operator's answer to interview Q4. Issue 7 calls the claim flow the main feature, so it gets its own block, and issue 11 is its reason-to-believe: the evidence is shaped to the criteria the platform adjudicates on. | Approved |
| D15 | The `claims` section states **alignment**, never a guarantee: "built to match the criteria Airbnb's Resolution Center and AirCover ask for", never "we win your claim". | `homepage-fix.md`'s explicit rule — no promises we cannot fulfil. The deleted identity doc's Principle 1 says the same thing ("Never promise 'win 100% of AirCover claims'"). | Approved |
| D16 | The **proof artifact** shows a **reservation's** record, not a turnover's: guest, stay dates, apartment, photos captured, assets on record, plus two actions — a damage-claim action and the shareable guest-inspection link. | Issue 9, which names `reservations/:id` as the reference. The block's title changes from "This is the artifact you hold afterwards" to language about the record per reservation. | Approved |
| D17 | The two actions in the proof artifact are **rendered as non-interactive affordances** (a styled row/label), not `<a>` or `<button>`. | The page is a mockup of a screen behind a login. A control that looks clickable and does nothing is the worst option; a labelled action inside an `aria-hidden` mockup that the caption explains is honest. The caption must say the values come from the capture, not from a person. | Approved |
| D18 | `HOME_SECTION_IDS` gains `"claims"` **between `"proof"` and `"pricing"`**; `NAV_SECTIONS` is **unchanged** (still `benefits`, `mechanism`, `pricing`). | The array is the page's block order (its own docstring). Keeping the three nav anchors means the nav stays a 3-item shortcut and `homeSections.test.ts` needs no new nav entry. | Approved |
| D19 | **Contact CTA copy** becomes introduction-call language: nav has no CTA at all (it is deleted with `HomeNav`); hero primary, pricing CTA and the closing block read "Book an introduction call" / "Let's get in touch". `CONTACT_MAILTO` is untouched. | Issue 10. The target stays `mailto:` because no scheduler exists yet; only the label changes, so no link breaks. | Approved |
| D20 | `nav.cta` ("Book a pilot") is **deleted from all four locales** with `HomeNav`. | The key would otherwise be dead in four files, and dead keys are what the parity ratchet cannot see. Removing it is part of deleting the component. | Approved |
| D21 | Nav key names `nav.benefits` / `nav.howItWorks` / `nav.pricing` and the new `nav.home` are **kept as bare keys** (no `home.` prefix) — the prior feature's recurring defect. | `src/i18n.tsx` sets no `nsSeparator` (i18next default `:`); the repo calls bare keys after `useTranslation("home")` in ~40 components. A prefixed key renders the literal key to a user. | Approved |
| D22 | Translations for `de`, `tr`, `sr-Latn` are **hand-written** in this run, not produced by `npm run i18n:translate`. | Operator's answer to interview Q3, and the prior feature's p6 result: the translate API was hard IP-banned (429 on every request including a one-word probe) and the plan's script path was dead. | Approved |
| D23 | `pricing.currency` keeps `"EUR"` in `de` and uses the native spelling in `tr`/`sr-Latn`; the three keys already named in `ENGLISH_IDENTICAL_BASELINE`'s comment stay the only values that were raised by the prior feature. A raise needed by *this* feature is governed by D29. | The prior feature's `tr` sat at its ceiling (38) and one untranslated value broke it. `localeIntegrity.test.ts` is a ratchet, and D29 bounds how far it may move. | Approved |
| D24 | Every changed/new English key is **removed-then-readded in its final form**, and the phase's Accept dumps all four locale files flat and diffs the key sets. | `localeParity.test.ts` only asserts `en ⊆ <locale>` and flattens recursively: an extra or stale key in a target locale is invisible to it, and a removed `nav.cta` left behind in `de` would pass the gate. | Approved |
| D25 | The **test step exists** for this feature, and its shape is: one `HomePage.test.tsx` rewrite (section presence by `HOME_SECTION_IDS`, anchor resolution, no-provider render) plus **one new `Header`-gate test** that mounts the real tree and asserts the anchors are present on `/` and absent elsewhere. | The skill's test rule: a phase with presentational/wiring changes may skip tests only by a decision saying so. This feature changes the *shared* `Header`, so a test that proves non-home routes are unaffected is not optional. | Approved |
| D26 | The `Header`-gate test must supply `QueryClientProvider`, `SessionProvider` and `AccessProvider` around `RouterProvider`, and replace the index page's lazy import with an eager probe. | Trial-compiled 2026-12-05: without the query client `Header` throws `No QueryClient set`; without the session store it throws `useSession was called outside <SessionProvider>`; and `React.lazy`'s Suspense fallback leaves the rendered shell empty in jsdom, so the assertion must probe the tree directly. | Approved |
| D27 | The plan lives in `docs/homepage-refinement/`, and `docs/homepage-fix.md` is **not modified**. | It is the operator's input document; the plan cites it and the spec supersedes only the *copy*, not the file. | Approved |
| D28 | **Commit granularity**: one commit per phase, code and docs separated, as `feature/56` did. | The skill's Stage 7 convention; no hooks enforce it here. | Approved |

## D29 — the pre-approved ratchet raise

The operator approved a raise to `localeIntegrity.test.ts`'s `ENGLISH_IDENTICAL_BASELINE` on
2026-12-05, before execution. **It is bounded deliberately**, because a ratchet pre-approved to move
is not a ratchet:

- **One raise per locale, at most.** `de` 57 → **58**, `tr` 38 → **39**, `sr-Latn` 40 → **41**.
- **A raise must be caused by a key this feature adds**, and the phase must name that key in the
  report and add it to the constant's docstring comment — exactly as the prior feature named the
  three `home.*` values that took `de` from 54 to 57.
- **A raise of 2 or more in any locale is still a HALT**, not covered by this approval.
- The measurement was taken before planning, so the headroom is known rather than hoped for:

| locale | ceiling | measured now | headroom | keys this feature can add to it |
| --- | --- | --- | --- | --- |
| `de` | 57 | **57** | **0** | `Apartment` (kept), `Reservation` (kept), `EUR` (kept) — all three already counted |
| `tr` | 38 | **38** | **0** | `Daire`, `Rezervasyon`, `Euro`, `Misafir` all translate, so p2 adds **none** |
| `sr-Latn` | 40 | **39** | **1** | one spare, and p2 adds **none** |

**The expected outcome is that no raise is needed at all.** Every key p2 introduces translates in
all three locales except the genuinely-identical labels (`Apartment`, `Reservation`, `EUR`) which
are already counted in the baselines. The approval exists because the copy phase rewrites a lot of
prose and a single missed value would otherwise stop the run on a one-line edit — not because a
raise is anticipated.

## Rejected alternatives

- **Anchors as a second sticky strip under `Header`** (interview Q1 option C). Rejected: it leaves
  two stacked bars, which is the double navigation issue 1 exists to remove. It was the only option
  that touched no shared file, which is exactly why it was tempting and exactly why it is wrong.
- **Keeping `HomeNav` and hiding `Header` on `/`.** Rejected: `HomeNav` would have to rebuild the
  language switcher and profile dropdown, and a four-locale marketing page that loses its language
  switcher is a worse bug than the one being fixed.
- **`matches.at(-1)?.pathname === "/"` as the gate** (D2's alternative). Rejected: verified in the
  same trial that it would work, but it string-matches a URL rather than the route identity, and
  `basename` is a live parameter of `createAppRouter`. The id is what the router matches.
- **`useRouteLoaderData`/`route.handle` to carry an `isHome` flag.** Rejected: `handle` is already
  `{ guard, crumb }` and the crumb for home is a *translation key string* (`home.nav.home`), which
  is a string comparison dressed as a type. The id is the router's own identity for the route.
- **A `<Link to="/#benefits">` instead of `<a href="#benefits">`.** Rejected: the prior spec already
  decided this — a `Link` pushes a router navigation to scroll somewhere already on screen.
