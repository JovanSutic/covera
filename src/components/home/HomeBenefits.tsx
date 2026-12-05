import { useTranslation } from "react-i18next";
import { Archive, BadgeCheck, Eye, Scale, type LucideIcon } from "lucide-react";

import { Card } from "@/components/shared/Card";

/** The four core benefits (identity §3). One shape mapped over, not four copies. */
const BENEFITS = ["visibility", "organization", "credibility", "leverage"] as const;

const BENEFIT_ICONS: Record<(typeof BENEFITS)[number], LucideIcon> = {
  visibility: Eye,
  organization: Archive,
  credibility: BadgeCheck,
  leverage: Scale,
};

/**
 * The four core benefits — the block the identity doc says leads, so it sits directly under the
 * hero (D1).
 *
 * Each card's meaning is carried by its own `<h3>` and body, so the icon is decorative and
 * `aria-hidden`: a screen reader gains nothing from "Eye" before the benefit it illustrates.
 */
export function HomeBenefits(): React.JSX.Element {
  const { t } = useTranslation("home");

  return (
    <section id="benefits" className="scroll-mt-12 px-4 py-16 sm:py-20">
      <div className="mx-auto max-w-7xl">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-2xl font-semibold tracking-tight text-gray-900 sm:text-3xl dark:text-white">
            {t("benefits.title")}
          </h2>
          <p className="mt-3 text-base text-gray-600 dark:text-gray-300">
            {t("benefits.subtitle")}
          </p>
        </div>

        <div className="mt-10 grid gap-6 sm:grid-cols-2">
          {BENEFITS.map((key) => {
            const Icon = BENEFIT_ICONS[key];

            return (
              <Card
                key={key}
                variant="white"
                padding="md"
                radius="xl"
                className="border-gray-200 dark:border-gray-800"
              >
                <Icon className="h-5 w-5 text-[#ff385c]" aria-hidden="true" />
                <h3 className="mt-4 text-lg font-semibold text-gray-900 dark:text-white">
                  {t(`benefits.${key}.title`)}
                </h3>
                <p className="mt-1 text-xs font-medium tracking-wide text-gray-500 uppercase dark:text-gray-400">
                  {t(`benefits.${key}.tag`)}
                </p>
                <p className="mt-3 text-sm text-gray-600 dark:text-gray-300">
                  {t(`benefits.${key}.body`)}
                </p>
              </Card>
            );
          })}
        </div>
      </div>
    </section>
  );
}
