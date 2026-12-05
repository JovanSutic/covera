import { useTranslation } from "react-i18next";
import { Check, X } from "lucide-react";

import { Card } from "@/components/shared/Card";

/**
 * The five rows of the comparison (wireframe §3). ONE array drives both columns, in the same
 * order — a row present on one side and missing on the other would read as an argument rather
 * than a comparison.
 */
const CONTRAST_ROWS = ["photos", "proof", "records", "cost", "owners"] as const;

/**
 * Status quo versus the new way.
 *
 * This block's job is to make the current workaround feel broken *before* the mechanism explains
 * the fix, so the left column is deliberately muted and the right carries a brand-tinted ring.
 */
export function HomeContrast(): React.JSX.Element {
  const { t } = useTranslation("home");

  return (
    <section id="contrast" className="scroll-mt-12 px-4 py-16 sm:py-20">
      <div className="mx-auto max-w-7xl">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-2xl font-semibold tracking-tight text-gray-900 sm:text-3xl dark:text-white">
            {t("contrast.title")}
          </h2>
          <p className="mt-3 text-base text-gray-600 dark:text-gray-300">
            {t("contrast.subtitle")}
          </p>
        </div>

        <div className="mt-10 grid gap-6 lg:grid-cols-2">
          <Card
            variant="white"
            padding="lg"
            radius="xl"
            className="border-gray-200 bg-gray-50/60 dark:border-gray-800 dark:bg-gray-900/60"
          >
            <h3 className="text-base font-semibold text-gray-700 dark:text-gray-300">
              {t("contrast.statusQuoLabel")}
            </h3>
            <ul className="mt-4 space-y-3">
              {CONTRAST_ROWS.map((key) => (
                <li key={key} className="flex items-start gap-2">
                  <X
                    className="mt-0.5 h-4 w-4 shrink-0 text-rose-500 dark:text-rose-400"
                    aria-hidden="true"
                  />
                  <span className="text-sm text-gray-600 dark:text-gray-400">
                    {t(`contrast.statusQuo.${key}`)}
                  </span>
                </li>
              ))}
            </ul>
          </Card>

          <Card
            variant="white"
            padding="lg"
            radius="xl"
            className="border-gray-200 bg-white ring-1 ring-[#ff385c]/20 dark:border-gray-800 dark:bg-gray-900"
          >
            <h3 className="text-base font-semibold text-gray-900 dark:text-white">
              {t("contrast.newWayLabel")}
            </h3>
            <ul className="mt-4 space-y-3">
              {CONTRAST_ROWS.map((key) => (
                <li key={key} className="flex items-start gap-2">
                  <Check
                    className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
                    aria-hidden="true"
                  />
                  <span className="text-sm text-gray-700 dark:text-gray-300">
                    {t(`contrast.newWay.${key}`)}
                  </span>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
    </section>
  );
}
