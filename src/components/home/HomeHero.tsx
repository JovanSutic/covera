import { useTranslation } from "react-i18next";

import { CONTACT_MAILTO } from "@/lib/helpers/homeSections";

import { HomeHeroVisual } from "./HomeHeroVisual";

/**
 * The hero: the page's first claim, and the only block with an `h1` (wireframe §2).
 *
 * Copy left, product mockup right, split at `lg` and stacked below it. The visual is
 * `hidden sm:block` — on a phone the copy and both CTAs have to be above the fold, and a
 * phone-shaped mockup of a phone screen is the first thing to drop.
 *
 * `hero.headline`/`hero.subheadline` are the §5 website headline and subheadline, and
 * `hero.pitch` is the §5 elevator pitch — three distinct assets, so all three appear (D2).
 */
export function HomeHero(): React.JSX.Element {
  const { t } = useTranslation("home");

  return (
    <section id="hero" className="scroll-mt-12 px-4 py-16 sm:py-20">
      <div className="mx-auto grid max-w-7xl gap-10 lg:grid-cols-2 lg:items-center">
        <div>
          <span className="inline-flex items-center rounded-full bg-gray-100 px-3 py-1 text-xs font-medium text-gray-700 dark:bg-gray-800 dark:text-gray-300">
            {t("hero.audience")}
          </span>

          <h1 className="mt-4 text-3xl font-semibold tracking-tight text-gray-900 sm:text-4xl lg:text-5xl dark:text-white">
            {t("hero.headline")}
          </h1>

          <p className="mt-4 text-base text-gray-600 sm:text-lg dark:text-gray-300">
            {t("hero.subheadline")}
          </p>

          <p className="mt-4 text-sm text-gray-500 dark:text-gray-400">{t("hero.pitch")}</p>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <a
              href={CONTACT_MAILTO}
              className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-transparent bg-gray-900 px-3 py-2 text-sm font-medium text-white transition-colors hover:bg-gray-800 dark:bg-gray-100 dark:text-gray-900 dark:hover:bg-gray-200"
            >
              {t("hero.primaryCta")}
            </a>
            <a
              href="#mechanism"
              className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-gray-300 px-3 py-2 text-sm font-medium text-gray-700 transition-colors hover:border-gray-400 dark:border-gray-700 dark:text-gray-300 dark:hover:border-gray-600"
            >
              {t("hero.secondaryCta")}
            </a>
          </div>

          <p className="mt-4 text-xs text-gray-500 dark:text-gray-400">{t("hero.noInstall")}</p>
        </div>

        <div className="hidden sm:block">
          <HomeHeroVisual />
        </div>
      </div>
    </section>
  );
}
