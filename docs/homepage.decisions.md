# Homepage — decisions

Every choice the executor would otherwise make mid-flight. Statuses: `approved` (operator
answered in the Stage-1 interview, 2026-12-05) or `proposed` (Claude's recommendation, approved
as a block under "all recommended").

Operator's answers: **all recommended**, contact email **`office@coveralog.com`**.

---

## Content & structure

| ID | Decision | Rationale | Status |
| --- | --- | --- | --- |
| D1 | The page has **eight blocks**: nav, hero, four benefits, status-quo contrast, 3-step mechanism, output proof, pricing, final CTA + footer. The four benefits are their **own block, second**, per `homepage-identity.md` §6 ("Lead with the 4 Core Benefits"). | The identity doc is explicit that the benefits lead; `homepage-strucutre.md` has no slot for them. A 2-column contrast cannot carry four benefit claims legibly. Benefits are the "why", contrast is the "why not the status quo" — benefits first. | approved |
| D2 | Copy is **verbatim from `homepage-identity.md` §5** where the doc supplies a soundbite: the website headline, the website subheadline, the elevator pitch, the cold-email hook, and the ROI anchor. Other copy is written in the same voice. | §5 says "Repeat these exact phrases … until the market associates your brand with them." Paraphrasing the headline defeats the document's purpose. | approved |
| D3 | The page **omits** the identity doc's "What You Do NOT Market To Directly" and all internal-only content (price anchor reasoning, decision-maker persona, the diagnostic question). | Those are sales-team instructions, not page copy. `homepage-strucutre.md` gives each block one functional job; persona notes have none. | approved |
| D4 | `BRAND_NAME = "Covera"` and `CONTACT_EMAIL = "office@coveralog.com"` are **code constants** in `src/lib/helpers/homeSections.ts`, not locale keys. | A brand name and an email are proper nouns/identifiers — translating them is wrong, and an email-identical value would trip `localeIntegrity`'s English-identical ratchet. | approved |

## Routing & shell

| ID | Decision | Rationale | Status |
| --- | --- | --- | --- |
| D5 | `/` stays in `appRoutes` with `requires: "public"`, rendering inside `Shell`. The marketing nav is a **sticky bar the page renders itself**, below the app `Header`. | Moving it to `outsideRoutes` would strip the app `Header` (and the language switcher + sign-out) from a signed-in host who lands on `/`, and would break `tree.test.ts`'s assertion that `/login` and `/update-password` are the outside tree's contents. `Shell.tsx` gains no per-route opt-out. | approved |
| D6 | The route's `handle.crumb` changes from `"header.signIn"` to `"home.nav.home"`. | `"header.signIn"` was a placeholder on a page that is not a sign-in screen. `home.nav.home` is the page's own title and exists in all four locales (p4). | proposed |
| D7 | `src/pages/FormPage.tsx` is **deleted**; its single importer (`routes/public.ts`) points at `@/pages/HomePage`. | A 12-line placeholder with one importer. Leaving it orphaned means two files claiming to be the home page. | approved |
| D8 | No new path entry in `appPaths` — `root` already exists with `pattern: "/"`, `requires: ["public"]`. | The route and the path definition already agree; `tree.test.ts` checks that agreement and would go red if either moved. | proposed |

## Visuals & assets

| ID | Decision | Rationale | Status |
| --- | --- | --- | --- |
| D9 | The hero visual and the output-proof artifact are **code-built CSS/JSX mockups**, not image files. | `public/` holds only `locales/` and `vite.svg`; `src/assets/` holds only `react.svg`. Nothing exists to reference, and shipping real screenshots is out of scope. Code mockups are themeable, translate cleanly, cost no binary bytes, and cannot break jsdom. | approved |
| D10 | The footer **omits legal links** entirely (brand, contact email, and a copyright line only). | The wireframe asks for "legal links" but no privacy/terms pages exist. A dead link on a launch page is worse than no link. | approved |
| D11 | The primary and secondary CTAs, and the footer contact, are `mailto:office@coveralog.com` links. | No lead/contact/demo endpoint exists anywhere in `src/api/`. The identity doc wants "a direct human email fallback"; a `mailto:` ships today with no backend change. | approved |

## i18n

| ID | Decision | Rationale | Status |
| --- | --- | --- | --- |
| D12 | A **fifth namespace, `home`**, in `public/locales/<lng>/home.json`, lazy-loaded on `/` only. | Keeps ~90 marketing keys out of `general` (which every page loads) and out of `host`/`guest`/`assets`. `i18next-http-backend`'s `loadPath` template already resolves any namespace, so no config change. | approved |
| D13 | `localeParity.test.ts`'s `NAMESPACES` and `localeIntegrity.test.ts`'s `NAMESPACES` each gain `"home"`. | Both are exhaustive lists that already name all four namespaces; a new namespace is invisible to them until added. These are the checks that catch a missing key, so they must see the new files. | proposed |
| D14 | `de`/`tr`/`sr-Latn` are generated by `npm run i18n:translate`, then the **hero headline, subheadline and the four benefit titles are hand-checked** and corrected if machine translation degraded them. | The repo's established pipeline (`en` is source). A machine-translated hero line is the weakest link on a page whose whole job is precise communication. | approved |
| D15 | `localeIntegrity.test.ts`'s `ENGLISH_IDENTICAL_BASELINE` is **never raised to absorb a key this feature failed to translate**. A value that should have been translated and came back identical to English is fixed by hand. **One exception, measured, and the only permitted edit:** the three `home` values that are legitimately identical in German — `proof.artifact.apartmentLabel` (`"Apartment"`), `proof.artifact.reservationLabel` (`"Reservation"`) and `pricing.currency` (`"EUR"`) — raise `de`'s ceiling from 54 to 57, with a comment naming them. | Measured 2026-12-05: `de` sits at **54/54**, `tr` at **38/38** — zero headroom, `sr-Latn` at 38/40. German's ceiling cannot absorb even one legitimate loanword, so the alternatives are a raised ceiling or copy contorted to avoid real German words. The ratchet exists to catch a *missing translation*, not to forbid `Reservation` in German; the same three values are also ordinary nouns in Turkish and Serbian, which have room. | approved |

## Verification

| ID | Decision | Rationale | Status |
| --- | --- | --- | --- |
| D16 | Phases p1 and p2 (the section registry and the artifact/mockup components) **carry a test step**; phases p3, p4, p5, p6 (page composition, locale JSON, route wiring, review) **do not**. | p1's `HOME_SECTION_IDS` ↔ `NAV_SECTIONS` invariant is pure data and testable, and invariant 13 is otherwise unverifiable by the gate. p2 is presentation. p3–p6 are composition, data files and wiring — a jsdom render of static marketing markup proves little and rots fast. | approved |
| D17 | Acceptance for the responsive/dark-mode claims (spec invariants 14) is a **grep**, not a browser pass: every `className` in `src/components/home/` containing `bg-`/`text-`/`border-` is paired with a `dark:` counterpart, and the multi-column grids carry a `sm:`/`lg:` breakpoint. | "Looks right at 375px" is prose acceptance, which this process forbids. A grep over the new directory is a command with a stated expected result. The final visual judgement stays a human's, recorded as a noticed item. | proposed |

---

## Rejected alternatives

Recorded only where someone would otherwise re-propose it.

- **Move `/` to `outsideRoutes`** (so the page owns all its chrome) — rejected: a signed-in host
  loses the app `Header`, its language switcher and its sign-out, and `tree.test.ts` asserts the
  outside tree's membership.
- **Put the marketing copy in the `general` namespace** — rejected: `general` is loaded by every
  route; ~90 keys of single-page marketing copy would be downloaded app-wide.
- **Build a lead-capture form** — rejected: no endpoint exists in `src/api/`, and adding one is a
  `covera-hono` change, which is out of scope.
- **Ship placeholder image frames for the two visuals** — rejected in favour of code mockups: a
  placeholder frame on a launch page reads as an unfinished page, and it would need a follow-up
  feature to become real.
- **A separate `LandingPageLayout` component** — rejected: `PageLayout` is the wrapper every page
  uses, and `size="full"` plus a `className` already covers what the marketing page needs without
  a second layout primitive.
