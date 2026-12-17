import { AlertTriangle, Check, Flag, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { Asset } from "@/api/generated/requests/types.gen";
import { TONE_CLASSES } from "@/components/shared/StatusChip";
import type {
  FlagCardState,
  FlagReason,
} from "@/lib/helpers/inspectionFlags";
import { cn } from "@/lib/utils";

interface FlagNoticeCardProps {
  /**
   * Whether this report is saved on the API or still waiting for the guest's Accept (D1). The
   * `pending` state is the only one that shows the buttons, and the heading follows it.
   */
  state: FlagCardState;
  /** The report's reason, as the API stores it. Rendered through the form's own reason copy. */
  reason: FlagReason;
  /** The guest's own words, as typed — never re-worded, never truncated. */
  details: string;
  /**
   * The items the report names. **May be empty, and that is the common case** (D21): the form's
   * picker is optional, so a report naming no item renders no item row at all — not an empty one.
   */
  assets: Asset[];
  /** True while the Accept request is in flight: both buttons are disabled and Accept says so. */
  isAccepting?: boolean;
  /** Sends the report. The card never calls the API itself — the page owns that write (D1). */
  onAccept?: () => void;
  /** Throws the unconfirmed report away; the shot's flag button comes back. */
  onDecline?: () => void;
}

/**
 * A report of a mismatched photo, as the guest sees it under the shot (D11).
 *
 * Two boxes, because they answer two different questions: the danger box repeats what was reported,
 * and the warning box says what to do about it. The second is the point of the feature — the guest
 * has to send a fresh photo through the booking platform's chat, or the report reaches nobody.
 *
 * The tones come from `StatusChip`'s one map so this box cannot become a fourth copy of the app's
 * colours. It owns no state and no request; its only outward effect is the two callbacks it is
 * handed, because the write happens on Accept and the page owns it (D1).
 */
export function FlagNoticeCard({
  state,
  reason,
  details,
  assets,
  isAccepting,
  onAccept,
  onDecline,
}: FlagNoticeCardProps) {
  const { t } = useTranslation(["guest", "assets"]);

  return (
    <div className="mt-3.5 space-y-2">
      {/* What the guest reported */}
      <div className={cn("rounded-lg border p-3", TONE_CLASSES.danger)}>
        <p className="flex items-center gap-1.5 text-xs font-semibold">
          <Flag className="h-3.5 w-3.5 stroke-[2]" />
          {state === "pending"
            ? t("flagNotice.pendingTitle")
            : t("flagNotice.savedTitle")}
        </p>

        <dl className="mt-2 space-y-1.5 text-xs">
          <div className="flex gap-1.5">
            <dt className="shrink-0 font-medium">
              {t("flagNotice.reasonLabel")}
            </dt>
            <dd>{t(`flagContentForm.reasons.${reason}.label`)}</dd>
          </div>

          <div className="flex gap-1.5">
            <dt className="shrink-0 font-medium">
              {t("flagNotice.detailsLabel")}
            </dt>
            <dd className="break-words">{details}</dd>
          </div>

          {assets.length > 0 && (
            <div className="flex gap-1.5">
              <dt className="shrink-0 font-medium">
                {t("flagNotice.itemsLabel")}
              </dt>
              <dd className="flex flex-wrap gap-1.5">
                {/* `asset_type` is required in the generated type, so this guard is unreachable
                    against a current backend — the same guard `RoomPhotoItem` uses for its own
                    chips. An asset with no type drops its chip rather than crashing the card. */}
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
              </dd>
            </div>
          )}
        </dl>

        {/* The promise point 9 requires the guest to understand: nothing is saved until Accept, and
            Decline is the way back. It sits with the buttons, in the same danger tone, so the two
            messages and the two actions are one element rather than three that can drift apart. */}
        {state === "pending" && (
          <>
            <p className="mt-2 text-xs">{t("flagNotice.pendingNotice")}</p>

            <div className="mt-2 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={onAccept}
                disabled={isAccepting}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-black px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-gray-800 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-white dark:text-black dark:hover:bg-gray-200"
              >
                <Check className="h-3.5 w-3.5 stroke-[2]" />
                {isAccepting
                  ? t("flagNotice.accepting")
                  : t("flagNotice.accept")}
              </button>
              <button
                type="button"
                onClick={onDecline}
                disabled={isAccepting}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-4 py-2.5 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-100 disabled:opacity-50 dark:text-gray-300 dark:hover:bg-gray-800"
              >
                <X className="h-3.5 w-3.5 stroke-[2]" />
                {t("flagNotice.decline")}
              </button>
            </div>
          </>
        )}
      </div>

      {/* What to do about it — the one piece of copy that tells the guest the next step */}
      <div className={cn("rounded-lg border p-3", TONE_CLASSES.warning)}>
        <p className="flex items-center gap-1.5 text-xs font-semibold">
          <AlertTriangle className="h-3.5 w-3.5" />
          {t("flagNotice.warningTitle")}
        </p>

        <p className="mt-2 text-xs">{t("flagNotice.warningBody")}</p>
      </div>
    </div>
  );
}
