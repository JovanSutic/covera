import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Eye } from "lucide-react";
import type {
  InspectionFlag,
  ShotWithAssets,
} from "@/api/generated/requests/types.gen";
import { ActionButton } from "@/components/shared/ActionButton";
import { shotForFlag } from "@/lib/helpers/inspectionFlags";
import { GuestFlagDetailDialog } from "./GuestFlagDetailDialog";

interface GuestFlagListProps {
  /**
   * Every report on the inspection, in the order the API returned them.
   *
   * **A row is never dropped** — not for a reason, not for a `status`, not for the flag the API
   * accepts with a null `shotId` (D22). The list is the record of what the guest submitted, so
   * every flag it is given is rendered.
   */
  flags: InspectionFlag[];
  /** The inspection's shots, used only to name the shot a report points at. */
  shots: ShotWithAssets[];
}

/**
 * Every report the guest made on this inspection (D4).
 *
 * The host's half of the feature: the guest can flag a photo, and this is where they find out. It
 * reads nothing and writes nothing — the caller has already resolved the detailed read, so there
 * is no loading or error branch here, only "nothing was reported" and the rows.
 *
 * The reason names come from `flagContentForm.reasons.*` in the `guest` namespace (D12): the five
 * reasons are the form's own vocabulary, and a second copy in `host.json` is a translation that can
 * drift. The item chips resolve their labels the same way `RoomPhotoItem` does.
 *
 * The host is read-only (D4): no resolve, no dismiss, no delete. A report is a fact on this page,
 * not a task list.
 */
export function GuestFlagList({
  flags,
  shots,
}: GuestFlagListProps): React.JSX.Element {
  const { t } = useTranslation(["host", "guest", "assets"]);

  /** The report whose detail dialog is open, or `null` for none. */
  const [openFlag, setOpenFlag] = useState<InspectionFlag | null>(null);

  // The common case is a report naming no item (D21): the form's picker is optional, so the row is
  // omitted rather than rendered empty.
  if (flags.length === 0) {
    return (
      <p className="text-sm text-gray-500 dark:text-gray-400">
        {t("reservationPage.guestFlags.empty")}
      </p>
    );
  }

  return (
    <div className="space-y-2">
      {flags.map((flag) => {
        const shot = shotForFlag(shots, flag);
        const assets = flag.assets ?? [];

        return (
          <div
            key={flag.id}
            className="rounded-lg border border-gray-200 p-3 dark:border-gray-800"
          >
            {/* The record on one side, the trigger on the other: the row itself stays a record of
                the API's data, and the trigger is the only interactive element in it. */}
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="font-medium">
                  {/* A report that names no shot is a real report, not a defect (D22): the API
                      accepts a null `shotId` and allows one such flag per inspection, so it is
                      listed here under its own label rather than dropped. */}
                  {shot ? shot.title : t("reservationPage.guestFlags.noShot")}
                </p>

                <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                  {t(`guest:flagContentForm.reasons.${flag.reason}.label`)}
                </p>

                {assets.length > 0 && (
                  <div className="mt-2">
                    <p className="text-xs font-medium text-gray-500 dark:text-gray-400">
                      {t("reservationPage.guestFlags.itemsLabel")}
                    </p>

                    <div className="mt-1 flex flex-wrap gap-1.5">
                      {/* `asset_type` is required in the generated type, so this guard is
                          unreachable against a current backend — it only fires when the deployed
                          worker predates D26. An asset with no type drops its chip rather than
                          crashing the list. The chip's rose tone is the one `FlagNoticeCard` uses
                          for reported items. */}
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
              </div>

              {/* `ActionButton` takes an already-translated label, never a key. Opening the dialog
                  writes nothing: the report it shows is the one the list already holds. */}
              <ActionButton
                variant="neutral"
                size="sm"
                icon={<Eye className="h-4 w-4" />}
                label={t("reservationPage.guestFlags.viewDetails")}
                onClick={() => setOpenFlag(flag)}
              />
            </div>
          </div>
        );
      })}

      {/* Mounted once, after the rows: `flag` is `null` until a row's trigger is clicked, so
          nothing renders until then. */}
      <GuestFlagDetailDialog
        flag={openFlag}
        shots={shots}
        onClose={() => setOpenFlag(null)}
      />
    </div>
  );
}
