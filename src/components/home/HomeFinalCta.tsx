import { useTranslation } from "react-i18next";

import { Card } from "@/components/shared/Card";

import { HomeCta } from "./HomeCta";

/**
 * The closing banner (wireframe §7).
 *
 * The inversion is the point: the container's own background and foreground are set here, not
 * inherited from `Card`'s `variant`, and every child colour is explicit — `Card`'s children
 * inherit no foreground, so a `<p>` left unstyled would render dark-on-dark in light mode.
 *
 * The primary action books an intro call on cal.com, in a new tab. The contact address is gone
 * from the page (point 12).
 */
export function HomeFinalCta(): React.JSX.Element {
  const { t } = useTranslation("home");

  return (
    <section id="start" className="scroll-mt-12 px-4 py-16 sm:py-20">
      <div className="mx-auto max-w-7xl">
        <Card
          radius="xxl"
          padding="lg"
          className="border-transparent bg-gray-900 text-white dark:bg-gray-100 dark:text-gray-900"
        >
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl dark:text-gray-900">
              {t("start.title")}
            </h2>
            <p className="mt-3 text-base text-gray-300 dark:text-gray-600">{t("start.body")}</p>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <HomeCta section="start" label={t("start.cta")} variant="onDark" />
              <a
                href="#pricing"
                className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-white/30 px-3 py-2 text-sm font-medium text-white transition-colors hover:border-white/60 dark:border-gray-300 dark:text-gray-900 dark:hover:border-gray-400"
              >
                {t("start.ctaSecondary")}
              </a>
            </div>

            <p className="mt-4 text-xs text-gray-400 dark:text-gray-600">
              {t("start.noInstall")}
            </p>
          </div>
        </Card>
      </div>
    </section>
  );
}
