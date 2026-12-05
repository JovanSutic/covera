import { useTranslation } from "react-i18next";

import { BRAND_NAME, CONTACT_MAILTO, NAV_SECTIONS } from "@/lib/helpers/homeSections";

/**
 * The marketing nav bar (wireframe §1).
 *
 * `z-30`, deliberately below the app `Header`'s `z-40` (D5): the page renders its own nav, but
 * the app header keeps the language switcher and the sign-out above it.
 *
 * The centre anchors are plain `<a href="#id">` fragments, not react-router `Link`s — a `Link`
 * would push a router navigation to scroll to a section that is already on screen. They are
 * `hidden sm:flex`: at phone width the bar keeps only the brand and the CTA rather than wrapping.
 */
export function HomeNav(): React.JSX.Element {
  const { t } = useTranslation("home");

  return (
    <nav className="sticky top-0 z-30 border-b border-gray-100 bg-white/80 backdrop-blur-md dark:border-gray-800 dark:bg-gray-900/80">
      <div className="mx-auto flex h-12 max-w-7xl items-center justify-between gap-4 px-4">
        <span className="text-xl font-semibold tracking-tight text-gray-900 dark:text-white">
          {BRAND_NAME}
        </span>

        <div className="hidden items-center gap-6 sm:flex">
          {NAV_SECTIONS.map((section) => (
            <a
              key={section.id}
              href={`#${section.id}`}
              className="text-sm font-medium text-gray-600 transition-colors hover:text-gray-900 dark:text-gray-300 dark:hover:text-white"
            >
              {t(section.labelKey)}
            </a>
          ))}
        </div>

        <a
          href={CONTACT_MAILTO}
          className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-transparent bg-gray-900 px-3 py-2 text-sm font-medium text-white transition-colors hover:bg-gray-800 dark:bg-gray-100 dark:text-gray-900 dark:hover:bg-gray-200"
        >
          {t("nav.cta")}
        </a>
      </div>
    </nav>
  );
}
