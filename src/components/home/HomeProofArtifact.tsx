import { useTranslation } from "react-i18next";
import { Flag, FolderOpen, Images, Link2 } from "lucide-react";

import { Card } from "@/components/shared/Card";

/**
 * The output-proof centerpiece: a mockup of what a host sees for one reservation (D16).
 *
 * It is a code-built mockup, not a screenshot — themeable, translatable, and weightless. The
 * three actions at the foot are NON-INTERACTIVE affordances (D17): the artifact depicts a screen
 * behind a login, and a control that looks clickable and does nothing is worse than none. They
 * are plain `<div>`s, not links or buttons, so they are not focusable and do not read as pressed.
 * "See all photos" is inert for the same reason as the other two: there is no public photos
 * screen — the record lives behind a login — so a link would need a destination that does not
 * exist.
 *
 * The photos folder (D18) is what the host actually gets. The count used to sit inside the field
 * list, where it described a number rather than the thing; it is now a bordered folder block
 * between the fields and the actions, and the count renders there instead.
 *
 * Static: no props, no data source (spec §Data).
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
            {t("proof.artifact.guestLabel")}
          </dt>
          <dd className="text-sm font-medium text-gray-900 dark:text-gray-100">
            {t("proof.artifact.guestValue")}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-gray-500 dark:text-gray-400">
            {t("proof.artifact.stayLabel")}
          </dt>
          <dd className="text-sm font-medium text-gray-900 dark:text-gray-100">
            {t("proof.artifact.stayValue")}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-gray-500 dark:text-gray-400">
            {t("proof.artifact.assetsLabel")}
          </dt>
          <dd className="text-sm font-medium text-gray-900 dark:text-gray-100">
            {t("proof.artifact.assetsValue")}
          </dd>
        </div>
      </dl>

      <div className="px-4 pb-4">
        <div className="flex items-center gap-2 rounded-lg border border-gray-200 bg-gray-50/60 px-3 py-2 dark:border-gray-800 dark:bg-gray-800/40">
          <FolderOpen className="h-4 w-4 shrink-0 text-[#ff385c]" aria-hidden="true" />
          <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
            {t("proof.artifact.photosFolderLabel")}
          </span>
          <span className="ml-auto text-sm font-medium text-gray-900 dark:text-gray-100">
            {t("proof.artifact.photosValue")}
          </span>
        </div>
      </div>

      <div className="flex flex-col gap-2 border-t border-gray-200 px-4 py-3 dark:border-gray-800">
        <div className="flex items-center gap-2 rounded-lg border border-gray-100 bg-gray-50/60 px-3 py-2 text-sm font-medium text-gray-700 dark:border-gray-800 dark:bg-gray-800/40 dark:text-gray-300">
          <Images className="h-4 w-4 shrink-0 text-[#ff385c]" aria-hidden="true" />
          {t("proof.artifact.seeAllPhotos")}
        </div>
        <div className="flex items-center gap-2 rounded-lg border border-gray-100 bg-gray-50/60 px-3 py-2 text-sm font-medium text-gray-700 dark:border-gray-800 dark:bg-gray-800/40 dark:text-gray-300">
          <Flag className="h-4 w-4 shrink-0 text-[#ff385c]" aria-hidden="true" />
          {t("proof.artifact.claimAction")}
        </div>
        <div className="flex items-center gap-2 rounded-lg border border-gray-100 bg-gray-50/60 px-3 py-2 text-sm font-medium text-gray-700 dark:border-gray-800 dark:bg-gray-800/40 dark:text-gray-300">
          <Link2 className="h-4 w-4 shrink-0 text-[#ff385c]" aria-hidden="true" />
          {t("proof.artifact.inspectionAction")}
        </div>
      </div>
    </Card>
  );
}
