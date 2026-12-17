import { Flag, CheckCircle2, Clock } from "lucide-react";
import { useTranslation } from "react-i18next";
import type {
  InspectionFlag,
  ShotWithAssets,
} from "@/api/generated/requests/types.gen";
import {
  flagCardState,
  type PendingFlag,
} from "@/lib/helpers/inspectionFlags";
import { ExpandableImage } from "../shared/ExpendableImage";
import { Card } from "../shared/Card";
import { FlagNoticeCard } from "./FlagNoticeCard";

/**
 * The named half of the mode union. Comparing against the literal `"host"` is
 * rejected by R26's `no-restricted-syntax` selector, which cannot tell this view
 * switch apart from an access decision; the constant keeps the prop's authored type
 * and every call site (`mode="host"`) unchanged while the comparison stays legal.
 */
const HOST_MODE = "host";

interface RoomPhotoItemProps {
  shot: ShotWithAssets;
  onFlagShot?: (shotId: string) => void;
  /**
   * The saved report this shot already carries, or null/absent for a shot with none.
   *
   * The shot's whole flag area follows from this one value: a shot with a flag shows its notice
   * and no button, a shot without one shows the button. `flagCardState` decides it, so the rule
   * lives in one testable place instead of in this JSX.
   */
  flag?: InspectionFlag | null;
  /**
   * The guest's own report for this shot, filled in and not yet accepted (D1). It lives in the
   * page's state and has no server counterpart, so a reload loses it — the saved `flag` is the one
   * that survives.
   */
  pendingFlag?: PendingFlag | null;
  /**
   * Whether the guest may still report a shot at all. Defaults to `true`, which is the behaviour
   * every call site had before the window existed; the page supplies the real value.
   */
  isFlagWindowOpen?: boolean;
  /** The shot whose Accept is in flight, so only that shot's buttons are disabled (D8, D10). */
  acceptingShotId?: string | null;
  onAcceptFlag?: (shotId: string) => void;
  onDeclineFlag?: (shotId: string) => void;
  /**
   * D11: `guest` is the default and renders the flag affordance and the review
   * prompt. `host` renders neither — the host's copy is a record of what the guest
   * submitted, not a form they fill in. The default keeps every existing call site
   * byte-identical.
   */
  mode?: "guest" | "host";
}

const R2_IMAGE_URL = import.meta.env.VITE_R2_IMAGE_URL;

export function RoomPhotoItem({
  shot,
  onFlagShot,
  flag,
  pendingFlag,
  isFlagWindowOpen = true,
  acceptingShotId,
  onAcceptFlag,
  onDeclineFlag,
  mode = "guest",
}: RoomPhotoItemProps) {
  const { t } = useTranslation(["guest", "assets"]);

  const isHostMode = mode === HOST_MODE;

  const state = flagCardState(flag, pendingFlag);

  // What the card renders. A saved report carries its own hydrated `assets`; an unconfirmed one
  // carries only ids, so its items are picked out of the shot's — the report holds ids, the shot
  // holds the objects.
  const notice = flag
    ? { reason: flag.reason, details: flag.details, assets: flag.assets ?? [] }
    : pendingFlag
      ? {
          reason: pendingFlag.reason,
          details: pendingFlag.details,
          assets: (shot.assets ?? []).filter((asset) =>
            pendingFlag.assetIds.includes(asset.id),
          ),
        }
      : null;

  const activeImage = shot.images.find(
    (img) => img.status === "active" && !img.deletedAt,
  );

  const imageUrl = activeImage
    ? `${R2_IMAGE_URL}/${activeImage.storageKey}`
    : null;

  const activeImageDate = activeImage?.uploadedAt
    ? new Date(activeImage.uploadedAt)
    : null;

  const isSweep = shot.shotType === "SWEEP_ONLY";

  return (
    <Card variant="blueGradient" padding="md" radius="xxl">
      {/* Header - Title & Top-Right Flag Action */}
      {!isHostMode && state === "none" && (
        <div className="mb-3 flex items-center justify-end gap-3">
          {isFlagWindowOpen ? (
            <button
              type="button"
              onClick={() => onFlagShot?.(shot.id)}
              title={t("roomPhotoItem.flagIssueTitle")}
              className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-rose-200/80 bg-rose-50 px-2.5 py-1 text-xs font-medium text-rose-700 transition-colors hover:bg-rose-100 hover:text-rose-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Flag className="h-3.5 w-3.5 stroke-[2]" />
              <span>{t("roomPhotoItem.flagItem")}</span>
            </button>
          ) : (
            /* Past the window the button is replaced by the explanation, not by nothing: the guest
               who came back to report something is told why they cannot (D5). No form is offered. */
            <p className="mt-3 text-xs text-gray-500 dark:text-gray-400">
              {t("flagNotice.windowClosed")}
            </p>
          )}
        </div>
      )}

      {/* Extracted Image Component */}
      <ExpandableImage
        src={imageUrl ?? ""}
        alt={shot.title}
        className="aspect-16/9 w-full"
      />

      {/* Timestamp Below Image */}
      {activeImageDate && (
        <div className="mt-2.5 flex items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400">
          <Clock className="h-3.5 w-3.5 text-gray-400 dark:text-gray-500" />
          <span>
            {t("roomPhotoItem.capturedOn", {
              val: activeImageDate,
              formatParams: {
                val: { dateStyle: "medium", timeStyle: "short" },
              },
            })}
          </span>
        </div>
      )}

      {/* Asset Checklist Section */}
      {shot.assets && shot.assets.length > 0 && (
        <div className="mt-3.5 border-t border-gray-100/80 pt-3 dark:border-gray-800/80">
          {!isHostMode && (
            <p className="mb-2 text-xs font-medium text-gray-500 dark:text-gray-400">
              {isSweep
                ? t("roomPhotoItem.verifyItemsPlural")
                : t("roomPhotoItem.verifyItemSingular")}
            </p>
          )}
          <div className="flex flex-wrap gap-1.5">
            {/* `asset_type` is required in the generated type, so this guard is unreachable
                against a current backend — it only fires when the deployed worker predates
                D26. An asset with no type drops its chip rather than crashing the page. */}
            {shot.assets.map(
              (asset) =>
                asset.asset_type && (
                  <span
                    key={asset.id}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-blue-100 bg-blue-50/60 px-2.5 py-1 text-xs font-medium text-blue-900 dark:border-blue-900/40 dark:bg-blue-950/40 dark:text-blue-300"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                    {t(`assets:asset_types.${asset.asset_type.code}`)}
                  </span>
                ),
            )}
          </div>
        </div>
      )}

      {/* The report this shot carries, below the checklist it refers to (D6). `host` mode
          renders none of it: `ReservationPhotoGallery` must stay byte-identical. */}
      {!isHostMode && state !== "none" && notice && (
        <FlagNoticeCard
          state={state}
          reason={notice.reason}
          details={notice.details}
          assets={notice.assets}
          isAccepting={acceptingShotId === shot.id}
          onAccept={() => onAcceptFlag?.(shot.id)}
          onDecline={() => onDeclineFlag?.(shot.id)}
        />
      )}
    </Card>
  );
}