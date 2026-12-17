import { useTranslation } from "react-i18next";
import type {
  InspectionFlag,
  ShotWithAssets,
} from "@/api/generated/requests/types.gen";
import { Modal } from "@/components/Modal";
import { RoomPhotoItem } from "@/components/guest/RoomPhotoItem";
import { shotForFlag } from "@/lib/helpers/inspectionFlags";

interface GuestFlagDetailDialogProps {
  /**
   * The report to show, or `null` for none.
   *
   * The dialog is mounted always and opened by state, which is how `InspectionPage`'s flag modal
   * works: `null` makes `Modal`'s `isOpen` false, so nothing renders and no branch is needed at the
   * call site.
   */
  flag: InspectionFlag | null;
  /** The inspection's shots, used only to resolve the report's photo. */
  shots: ShotWithAssets[];
  /** Called by the backdrop and by Escape — the dialog has no close button of its own. */
  onClose: () => void;
}

/**
 * One report, in full: the photo the guest was looking at, and their own words.
 *
 * The list says what was flagged; this says everything about one report. It reads nothing and
 * writes nothing — every field here came from the detailed read the list already made, so there is
 * no request, no mutation and no loading or error state.
 *
 * The photo is `RoomPhotoItem` in `mode="host"`, which is what keeps the flag affordance and the
 * report card out of it and keeps the R2 URL and active-image rules in one place rather than
 * duplicating them here. A report that names no shot renders no photo at all (D22).
 */
export function GuestFlagDetailDialog({
  flag,
  shots,
  onClose,
}: GuestFlagDetailDialogProps): React.JSX.Element {
  const { t } = useTranslation(["host", "guest", "assets"]);

  const shot = flag ? shotForFlag(shots, flag) : null;
  const assets = flag?.assets ?? [];

  return (
    <Modal
      isOpen={Boolean(flag)}
      onClose={onClose}
      title={t("reservationPage.guestFlagDialog.title")}
      size="md"
      bodyClassName="p-6"
    >
      {flag && (
        <>
          {/* A report that names no shot is a real report, not a defect (D22): the API accepts a
              null `shotId`, so the photo is omitted rather than substituted. */}
          {shot && <RoomPhotoItem shot={shot} mode="host" />}

          <div className="mt-4 space-y-3">
            <div>
              <p className="text-xs font-medium text-gray-500 dark:text-gray-400">
                {t("reservationPage.guestFlagDialog.reasonLabel")}
              </p>
              <p className="mt-0.5 text-sm">
                {t(`guest:flagContentForm.reasons.${flag.reason}.label`)}
              </p>
            </div>

            <div>
              <p className="text-xs font-medium text-gray-500 dark:text-gray-400">
                {t("reservationPage.guestFlagDialog.detailsLabel")}
              </p>
              {/* The guest's own words, verbatim: the line breaks they typed are part of what they
                  wrote, so the block is `whitespace-pre-wrap` and the value is not trimmed. */}
              <p className="mt-0.5 text-sm whitespace-pre-wrap">
                {flag.details}
              </p>
            </div>

            {/* The common case is a report naming no item (D21): the form's picker is optional, so
                the row is omitted rather than rendered empty. */}
            {assets.length > 0 && (
              <div>
                <p className="text-xs font-medium text-gray-500 dark:text-gray-400">
                  {t("reservationPage.guestFlags.itemsLabel")}
                </p>

                <div className="mt-1 flex flex-wrap gap-1.5">
                  {/* `asset_type` is required in the generated type, so this guard is unreachable
                      against a current backend — it only fires when the deployed worker predates
                      D26. An asset with no type drops its chip rather than crashing the dialog. The
                      chip's rose tone is the one `GuestFlagList` and `FlagNoticeCard` use for
                      reported items. */}
                  {assets.map(
                    (asset) =>
                      asset.asset_type && (
                        <span
                          key={asset.id}
                          className="inline-flex items-center rounded-md border border-rose-200/80 bg-rose-50/70 px-2 py-0.5 text-xs font-medium text-rose-900 dark:border-rose-800/60 dark:bg-rose-950/50 dark:text-rose-200"
                        >
                          {t(`assets:asset_types.${asset.asset_type.code}`)}
                        </span>
                      ),
                  )}
                </div>
              </div>
            )}

            {/* A `Date` plus `formatParams`, the shape `roomPhotoItem.capturedOn` uses: passing the
                raw `createdAt` string would print an ISO timestamp. */}
            <p className="text-xs text-gray-500 dark:text-gray-400">
              {t("reservationPage.guestFlagDialog.reportedOn", {
                val: new Date(flag.createdAt),
                formatParams: { val: { dateStyle: "medium" } },
              })}
            </p>
          </div>
        </>
      )}
    </Modal>
  );
}
