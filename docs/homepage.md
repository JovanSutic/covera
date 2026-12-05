# Homepage — spec

The single public marketing page at `/`, replacing the title-only placeholder.

## Intent

`/` is the product's first touch point and currently renders a 12-line placeholder
(`FormPage.tsx`: `<PageTitle title="Home Page" subtitle="This is home page" />`). It becomes an
eight-block marketing page whose job is to make a short-term-rental agency recognise its own
problem and understand the offer within five seconds, then convert.

Sources of truth for content:

- `docs/homepage-identity.md` — product identity, the four benefits, the soundbites, the
  marketing principles. Its §5 soundbites are used **verbatim** where they exist.
- `docs/homepage-strucutre.md` — the block sequence and each block's functional job.

The page must be clean in design and precise in communication, and must carry all four locales
the app already ships: `en`, `de`, `tr`, `sr-Latn`.

## Behaviour

| Route | Component | Guard | Data | States | i18n namespace |
| --- | --- | --- | --- | --- | --- |
| `/` (index, `appRoutes[0]`) | `src/pages/HomePage.tsx` | `public` | none | none — static content, no requests | `home` |

Blocks, in order, per `homepage-strucutre.md`, with the §6 amendment that the four benefits are
their own block:

| # | Block | Section id | Component |
| --- | --- | --- | --- |
| 1 | Top navigation bar | — (`<nav>`, not a section) | `components/home/HomeNav.tsx` |
| 2 | Hero (split 50/50) | `hero` | `components/home/HomeHero.tsx` + `HomeHeroVisual.tsx` |
| 3 | The four core benefits | `benefits` | `components/home/HomeBenefits.tsx` |
| 4 | Status quo vs new way | `contrast` | `components/home/HomeContrast.tsx` |
| 5 | Mechanism (3-step) | `mechanism` | `components/home/HomeMechanism.tsx` |
| 6 | Tangible output proof | `proof` | `components/home/HomeProof.tsx` + `HomeProofArtifact.tsx` |
| 7 | Pricing & ROI | `pricing` | `components/home/HomePricing.tsx` |
| 8 | Final CTA + footer | `start` / `<footer>` | `components/home/HomeFinalCta.tsx` + `HomeFooter.tsx` |

The page renders inside `Shell` (app `Header` above, then the marketing nav, then the blocks).

**Translation ownership:** the operator runs `npm run i18n:translate` **after p1** to generate
`de`/`tr`/`sr-Latn`; p6 validates the output and hand-corrects it. The script never re-reads a
value it already wrote, so it validates nothing — that is p6's job, not the script's.

## Data

None. The page issues no requests and declares no `data` on its route. `prefetchCoverage.test.ts`
therefore has nothing to check against it — and must stay that way, so no block may import a
query hook from `@/lib/api/queries`.

## Language

A **fifth namespace, `home`**, lazy-loaded on `/` only. `useTranslation("home")` in every block.

Two values are deliberately **not** locale keys and live as code constants in
`src/lib/helpers/homeSections.ts`:

- `BRAND_NAME = "Covera"` — a proper noun; translating it is wrong.
- `CONTACT_EMAIL = "office@coveralog.com"` — an identifier, not copy.

Both would otherwise trip `localeIntegrity.test.ts`'s English-identical ratchet (see Invariants).

## Invariants this feature must not break

Repo-wide invariants 1–8 (see `00-index.md`), plus:

9. **`src/api/generated/` is untouched** — this feature makes no API calls.
10. **Every user-facing string goes through `t()`** with the `home` namespace, except
    `BRAND_NAME` and `CONTACT_EMAIL` (D4).
11. **`localeIntegrity`'s `ENGLISH_IDENTICAL_BASELINE` is raised only by D15's measured exception**
    — `de` 54 → 57 for the three legitimately German-identical `home` values, named in a comment.
    No other raise is permitted, and never to absorb a key this feature failed to translate.
12. **No angle brackets in any `home` value.** `hasStrayAngle` counts `<`/`>` against the English
    source; marketing copy is plain text, so the count is 0 on both sides by construction.
13. **The nav's anchors resolve to mounted sections.** Every `NAV_SECTIONS[].id` is a member of
    `HOME_SECTION_IDS` and appears as an `id` attribute in the rendered page.
14. **Every block is responsive and dark-mode complete** — single column below `sm`, and every
    colour utility paired with a `dark:` counterpart.

## Out of scope

- No new routes, no sub-pages. One page, in-page anchors only.
- No contact/lead/demo form and no lead endpoint (none exists in `src/api/`). The conversion
  action is a `mailto:` link.
- No analytics, no SEO/`<head>`/meta-tag/Open Graph work, no `index.html` changes.
- No legal pages. The footer omits legal links rather than shipping dead ones (D9).
- No binary image assets. Both visuals are code-built CSS mockups (D7).
- No changes to `Shell.tsx`, `Header.tsx`, `PageLayout.tsx` or `Card.tsx`.
- No `covera-hono` change of any kind.

## Open questions

None. Every open point was resolved in `docs/homepage.decisions.md` (D1–D16).
