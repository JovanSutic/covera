import { useTranslation } from "react-i18next";

import { Card } from "@/components/shared/Card";

/**
 * The guided damage-claim flow (D14). One shape mapped over, so the three steps cannot drift
 * from their keys — the same three-card layout `HomeMechanism` uses, so the page does not
 * carry two different three-step shapes.
 */
const CLAIMS_STEPS = ["detect", "collect", "file"] as const;

/**
 * The claims block — issue 7 and issue 11 (D14, D15).
 *
 * This block says the main feature out loud: what a host does when damage turns up, and why the
 * evidence is shaped to what the platform adjudicates on. It states ALIGNMENT, never a promise of
 * an outcome (D15): the product prepares and structures the evidence, the platform still decides.
 * `alignmentNote` is the sentence that keeps the block honest and is not optional.
 */
export function HomeClaims(): React.JSX.Element {
  const { t } = useTranslation("home");

  return (
    <section id="claims" className="scroll-mt-12 px-4 py-16 sm:py-20">
      <div className="mx-auto max-w-7xl">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-2xl font-semibold tracking-tight text-gray-900 sm:text-3xl dark:text-white">
            {t("claims.title")}
          </h2>
          <p className="mt-3 text-base text-gray-600 dark:text-gray-300">
            {t("claims.subtitle")}
          </p>
        </div>

        <div className="mt-10 grid gap-6 lg:grid-cols-3">
          {CLAIMS_STEPS.map((key, index) => (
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
                {t(`claims.steps.${key}.title`)}
              </h3>
              <p className="mt-3 text-sm text-gray-600 dark:text-gray-300">
                {t(`claims.steps.${key}.body`)}
              </p>
            </Card>
          ))}
        </div>

        <Card
          variant="white"
          padding="lg"
          radius="xl"
          className="mx-auto mt-6 w-full max-w-3xl border-gray-200 dark:border-gray-800"
        >
          <h3 className="text-base font-semibold text-gray-900 dark:text-white">
            {t("claims.alignmentTitle")}
          </h3>
          <p className="mt-2 text-sm text-gray-600 dark:text-gray-300">
            {t("claims.alignmentBody")}
          </p>
          <p className="mt-3 text-xs text-gray-500 dark:text-gray-400">
            {t("claims.alignmentNote")}
          </p>
        </Card>
      </div>
    </section>
  );
}
