import { useTranslation } from "react-i18next";
import { Check } from "lucide-react";

import { Card } from "@/components/shared/Card";

import { HomeCta } from "./HomeCta";

/** The five "Included" rows, one shape mapped over so the list cannot drift from the keys. */
const INCLUDES = ["apartments", "users", "storage", "reports", "support"] as const;

/**
 * Pricing and ROI (wireframe §6).
 *
 * One card, one price, no ambiguity: B2B buyers dislike hidden enterprise pricing, so the
 * anchor sits on the page and the ROI block frames the plan as a fraction of one prevented
 * loss. The amount and the currency are separate keys (spec invariant) so a locale can
 * reorder or rename them — never a hardcoded `€50` glyph in JSX.
 *
 * The money-back guarantee (D19, point 9) sits between the ROI argument and the ask, which is
 * where a risk-reducer does its work.
 */
export function HomePricing(): React.JSX.Element {
  const { t } = useTranslation("home");

  return (
    <section id="pricing" className="scroll-mt-12 px-4 py-16 sm:py-20">
      <div className="mx-auto max-w-7xl">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-2xl font-semibold tracking-tight text-gray-900 sm:text-3xl dark:text-white">
            {t("pricing.title")}
          </h2>
        </div>

        <Card
          variant="white"
          padding="lg"
          radius="xxl"
          className="mx-auto mt-10 w-full max-w-xl border-gray-200 dark:border-gray-800"
        >
          <div className="text-center">
            <span className="text-4xl font-semibold tracking-tight text-gray-900 dark:text-white">
              {t("pricing.amount")}
            </span>{" "}
            <span className="text-lg font-medium text-gray-500 dark:text-gray-400">
              {t("pricing.currency")}
            </span>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
              {t("pricing.period")}
            </p>
          </div>

          <p className="mt-2 text-center text-xs text-gray-500 dark:text-gray-400">
            {t("pricing.perMonth")}
          </p>

          <div className="mt-6 border-t border-gray-100 dark:border-gray-800" />

          <h3 className="mt-6 text-sm font-semibold tracking-wide text-gray-900 uppercase dark:text-white">
            {t("pricing.includesTitle")}
          </h3>
          <ul className="mt-3 space-y-2">
            {INCLUDES.map((key) => (
              <li key={key} className="flex items-start gap-2">
                <Check
                  className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
                  aria-hidden="true"
                />
                <span className="text-sm text-gray-700 dark:text-gray-300">
                  {t(`pricing.includes.${key}`)}
                </span>
              </li>
            ))}
          </ul>

          <div className="mt-6 rounded-xl bg-gray-50 p-4 dark:bg-gray-800/40">
            <h4 className="text-sm font-semibold text-gray-900 dark:text-white">
              {t("pricing.roiTitle")}
            </h4>
            <p className="mt-1 text-sm text-gray-600 dark:text-gray-300">
              {t("pricing.roiBody")}
            </p>
          </div>

          <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 dark:border-emerald-900/40 dark:bg-emerald-950/40">
            <h4 className="text-sm font-semibold text-gray-900 dark:text-white">
              {t("pricing.guaranteeTitle")}
            </h4>
            <p className="mt-1 text-sm text-gray-600 dark:text-gray-300">
              {t("pricing.guaranteeBody")}
            </p>
          </div>

          <HomeCta
            section="pricing"
            label={t("pricing.cta")}
            variant="primary"
            className="mt-6 w-full"
          />

          <p className="mt-3 text-center text-xs text-gray-500 dark:text-gray-400">
            {t("pricing.pilotNote")}
          </p>
        </Card>
      </div>
    </section>
  );
}
