import { useTranslation } from "react-i18next";

import { Card } from "@/components/shared/Card";

/**
 * The three chronological steps (wireframe §4). One shape mapped over, so the numeral comes
 * from the position in the array rather than being typed into three headings that can drift.
 */
const STEPS = ["step1", "step2", "step3"] as const;

/**
 * The mechanism: setup, capture, record.
 *
 * This block answers the operations manager's objection — "my staff will not adopt this" — so
 * the numerals carry the weight and the copy stays short. The cleaner installs nothing and
 * needs no account, which is the whole pitch for adoption.
 */
export function HomeMechanism(): React.JSX.Element {
  const { t } = useTranslation("home");

  return (
    <section id="mechanism" className="scroll-mt-12 px-4 py-16 sm:py-20">
      <div className="mx-auto max-w-7xl">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-2xl font-semibold tracking-tight text-gray-900 sm:text-3xl dark:text-white">
            {t("mechanism.title")}
          </h2>
          <p className="mt-3 text-base text-gray-600 dark:text-gray-300">
            {t("mechanism.subtitle")}
          </p>
        </div>

        <div className="mt-10 grid gap-6 lg:grid-cols-3">
          {STEPS.map((key, index) => (
            <Card
              key={key}
              variant="white"
              padding="md"
              radius="xl"
              className="border-gray-200 dark:border-gray-800"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-gray-900 text-sm font-semibold text-white dark:bg-gray-100 dark:text-gray-900">
                {index + 1}
              </span>
              <h3 className="mt-4 text-lg font-semibold text-gray-900 dark:text-white">
                {t(`mechanism.${key}.title`)}
              </h3>
              <p className="mt-3 text-sm text-gray-600 dark:text-gray-300">
                {t(`mechanism.${key}.body`)}
              </p>
            </Card>
          ))}
        </div>
      </div>
    </section>
  );
}
