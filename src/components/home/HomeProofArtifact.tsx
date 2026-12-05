import { useTranslation } from "react-i18next";
import { Check } from "lucide-react";

import { Card } from "@/components/shared/Card";

/**
 * The output-proof centerpiece: a high-fidelity mockup of the record the product hands back
 * (`homepage-strucutre.md` §5, D9).
 *
 * It is a code-built mockup, not a screenshot — themeable, translatable, and weightless. Every
 * value shown is the translation of a key that describes a capture, which is the point the
 * caption beside it makes. Static: no props, no data source (spec §Data).
 */
export function HomeProofArtifact(): React.JSX.Element {
  const { t } = useTranslation("home");

  return (
    <Card
      variant="white"
      padding="none"
      radius="xxl"
      className="overflow-hidden border-gray-200 dark:border-gray-800"
    >
      <div className="flex items-center justify-between gap-3 border-b border-gray-200 bg-gray-50 px-4 py-3 dark:border-gray-800 dark:bg-gray-800/60">
        <span className="text-xs font-semibold tracking-wide text-gray-700 uppercase dark:text-gray-300">
          {t("proof.artifact.headerLabel")}
        </span>
        <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400">
          {t("proof.artifact.statusLabel")}
        </span>
      </div>

      <dl className="grid gap-3 px-4 py-4 sm:grid-cols-2">
        <div>
          <dt className="text-xs text-gray-500 dark:text-gray-400">
            {t("proof.artifact.apartmentLabel")}
          </dt>
          <dd className="text-sm font-medium text-gray-900 dark:text-gray-100">
            {t("proof.artifact.apartmentValue")}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-gray-500 dark:text-gray-400">
            {t("proof.artifact.dateLabel")}
          </dt>
          <dd className="text-sm font-medium text-gray-900 dark:text-gray-100">
            {t("proof.artifact.dateValue")}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-gray-500 dark:text-gray-400">
            {t("proof.artifact.reservationLabel")}
          </dt>
          <dd className="text-sm font-medium text-gray-900 dark:text-gray-100">
            {t("proof.artifact.reservationValue")}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-gray-500 dark:text-gray-400">
            {t("proof.artifact.capturedLabel")}
          </dt>
          <dd className="text-sm font-medium text-gray-900 dark:text-gray-100">
            {t("proof.artifact.capturedValue")}
          </dd>
        </div>
      </dl>

      <div className="px-4 pb-4">
        <h3 className="text-xs font-semibold tracking-wide text-gray-500 uppercase dark:text-gray-400">
          {t("proof.artifact.itemsLabel")}
        </h3>
        <ul className="mt-2 space-y-1.5">
          <li className="flex items-start gap-2">
            <Check
              className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
              aria-hidden="true"
            />
            <span className="text-sm text-gray-700 dark:text-gray-300">
              {t("proof.artifact.item1")}
            </span>
          </li>
          <li className="flex items-start gap-2">
            <Check
              className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
              aria-hidden="true"
            />
            <span className="text-sm text-gray-700 dark:text-gray-300">
              {t("proof.artifact.item2")}
            </span>
          </li>
          <li className="flex items-start gap-2">
            <Check
              className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
              aria-hidden="true"
            />
            <span className="text-sm text-gray-700 dark:text-gray-300">
              {t("proof.artifact.item3")}
            </span>
          </li>
          <li className="flex items-start gap-2">
            <Check
              className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
              aria-hidden="true"
            />
            <span className="text-sm text-gray-700 dark:text-gray-300">
              {t("proof.artifact.item4")}
            </span>
          </li>
        </ul>
      </div>

      <div className="border-t border-gray-200 bg-gray-50 px-4 py-3 text-xs text-gray-500 dark:border-gray-800 dark:bg-gray-800/40 dark:text-gray-400">
        {t("proof.artifact.footerLabel")}
      </div>
    </Card>
  );
}
