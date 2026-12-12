import { useRef } from "react";
import type { ChangeEvent, ReactNode } from "react";
import { useTranslation } from "react-i18next";

import Typography from "@/components/Typography";
import type {
  Asset,
  ReferencePhoto,
} from "@/api/generated/requests/types.gen";
import type { CapturedApartmentShot } from "@/lib/api/submitPhotoProofs";
import { cn } from "@/lib/utils";
import { ShotStepActions } from "./ShotStepActions";

interface ShotStepPanelProps {
  shot: CapturedApartmentShot;
  /** Index within the room's own shots — the "3 of 5 in room" counter, as today. */
  shotIndexInRoom: number;
  roomShotCount: number;
  completedCount: number;
  totalCount: number;
  isCaptured: boolean;
  isViewingEarlierStep: boolean;
  /**
   * D5/§3: false when no pending step follows — which, since prep §3 made the confirmation
   * the step after the last photo, is now never true while this panel renders. The flow
   * passes `cursorIndex < confirmationIndex(shots)` truthfully rather than a literal.
   */
  hasNextStep: boolean;
  disabled: boolean;
  onCapture: (previewUrl: string, file: File) => void;
  onNext: () => void;
  onGoToCurrent: () => void;
  /**
   * D24b/D30: the camera is injected, and it is the *trigger*, not a view. Prep §2 puts the
   * native camera outside the app, so this control's job is to hand the OS a file input; the
   * default rendered below is that control, and a test replaces it with a stub. There is no
   * `onCancel`: a native picker is dismissed by the OS, so there is no in-app state to undo.
   */
  renderCamera?: (onCapture: (url: string, file: File) => void) => ReactNode;
  /** D37: the assets that must be legible in this shot, already resolved (step 6.1). */
  requiredAssets: Asset[];
  /** D23: last stay's photo for this shot, or undefined when there is none. */
  referencePhoto?: ReferencePhoto;
}

/**
 * One step of the flow (prep §2). The structure is the same for every step; only the
 * instruction changes — which is exactly why the step is a component and not a branch
 * inside a page.
 *
 * D30: this panel is the flow's ONLY step view. The preview area and the camera control
 * are always both on screen; the control is the native camera's trigger, exactly as
 * `InlineCamera`'s `openCameraButton` was, so the host never passes through an intermediate
 * in-app camera screen.
 */
export function ShotStepPanel({
  shot,
  shotIndexInRoom,
  roomShotCount,
  completedCount,
  totalCount,
  isCaptured,
  isViewingEarlierStep,
  hasNextStep,
  disabled,
  onCapture,
  onNext,
  onGoToCurrent,
  renderCamera,
  requiredAssets,
  referencePhoto,
}: ShotStepPanelProps) {
  const { t } = useTranslation("assets");
  const inputRef = useRef<HTMLInputElement>(null);

  const progressPercent = Math.round((completedCount / totalCount) * 100);

  /**
   * The same mechanism `InlineCamera` used: create the object URL at capture time (D19),
   * then clear the input so re-choosing the same file fires `change` again — which is what
   * makes a retake take a second photo rather than silently doing nothing.
   */
  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    onCapture(URL.createObjectURL(file), file);

    if (inputRef.current) {
      inputRef.current.value = "";
    }
  };

  return (
    <div className="space-y-2">
      {/* Header & progress bar — markup unchanged from ShotsGuide.tsx. */}
      <div className="space-y-2 rounded-xl bg-white p-3 pt-0 sm:p-2 dark:bg-gray-900">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <span className="block truncate text-[10px] font-semibold uppercase tracking-wider text-gray-400 sm:text-xs">
              {t("shotGuide.header.currentLocation")}
            </span>
            <h3 className="truncate text-sm font-semibold text-gray-900 sm:text-base dark:text-gray-100">
              {t(`roomLocations.${shot.roomLocation}`, { defaultValue: shot.roomLocation })}
            </h3>
          </div>
          <div className="shrink-0 text-right">
            <span className="block text-[10px] text-gray-500 sm:text-xs dark:text-gray-400">
              {t("shotGuide.header.shotProgress", {
                current: shotIndexInRoom,
                total: roomShotCount,
              })}
            </span>
            <div className="text-xs font-semibold text-gray-900 sm:text-sm dark:text-gray-100">
              {t("shotGuide.header.completedCount", {
                completed: completedCount,
                total: totalCount,
              })}
            </div>
          </div>
        </div>

        <div className="h-1.5 w-full overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800">
          <div
            className="h-full bg-emerald-500 transition-all duration-300 ease-out"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </div>

      {/* The step's own content. */}
      <div className="space-y-4 rounded-2xl bg-white lg:p-5 dark:bg-gray-900">
        <div>
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-1">
              <Typography
                type="h4"
                className="truncate text-base font-semibold text-gray-900 sm:text-lg dark:text-gray-100"
              >
                {shot.title}
              </Typography>
            </div>
            <span className="shrink-0 rounded-full border border-gray-200 bg-gray-100 px-2.5 py-0.5 text-xs font-medium text-gray-700 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300">
              {t(`shotGuide.shotTypes.${shot.shotType}`, { defaultValue: shot.shotType })}
            </span>
          </div>
        </div>

        <div className="space-y-3">
          <div className="relative flex aspect-16/12 w-full items-center justify-center overflow-hidden rounded-xl border border-gray-800 bg-gray-950 lg:aspect-16/9">
            {isCaptured ? (
              <img
                src={shot.capturedImageUrl}
                alt={shot.title}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="space-y-2 p-6 text-center">
                <div className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-gray-800 text-gray-400">
                  📷
                </div>
                <p className="text-xs text-gray-400">{t("shotGuide.camera.noPhoto")}</p>
              </div>
            )}
          </div>

          <fieldset disabled={disabled} className="contents">
            {renderCamera ? (
              renderCamera(onCapture)
            ) : (
              <label
                className={cn(
                  "flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-gray-900 px-4 py-2.5 text-sm font-medium text-white shadow-xs transition-colors hover:bg-gray-800 dark:bg-gray-100 dark:text-gray-900 dark:hover:bg-gray-200",
                  disabled && "cursor-not-allowed opacity-40",
                )}
              >
                <span>📷</span>
                <span>
                  {isCaptured
                    ? t("shotGuide.camera.retakePhoto")
                    : t("shotGuide.camera.openCamera")}
                </span>
                <input
                  ref={inputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>
            )}
          </fieldset>
        </div>

        <ShotStepActions
          isCaptured={isCaptured}
          isViewingEarlierStep={isViewingEarlierStep}
          hasNextStep={hasNextStep}
          disabled={disabled}
          onNext={onNext}
          onGoToCurrent={onGoToCurrent}
        />

        {/* D41/D42: the shooting instructions, as a section rather than a tooltip.
            The head of the section is now the instruction to follow it. The shot type is
            no longer a label of its own — the explanation sentence names it ("This is a
            close-up photo, which means…") — and the chip at the top of the card still
            carries the type, so nothing was lost by dropping that line. */}
        <div className="space-y-1 border-t border-gray-100 pt-4 dark:border-gray-800">
          <p className="text-xs font-semibold uppercase tracking-wider text-gray-400">
            {t("shotGuide.card.instructionsTitle")}
          </p>
          <p className="text-sm text-gray-600 dark:text-gray-300">
            {t(`shotGuide.typeExplanations.${shot.shotType}`)}
          </p>
          <p className="text-sm text-gray-600 dark:text-gray-300">
            {shot.instructions || t("shotGuide.instructions.empty")}
          </p>
        </div>

        {/* D37/D38: what has to be legible in this photo. The list is the asset's TYPE
            (`asset_types.<code>` in the `assets` namespace), translated exactly as
            `ShotStudioFlow` renders the same list — a photographer reads "Sofa & Couch",
            which means something, rather than "Ikea Kivik 3-seat grey", which does not. */}
        <div className="space-y-1 border-t border-gray-100 pt-4 dark:border-gray-800">
          <p className="text-xs font-semibold uppercase tracking-wider text-gray-400">
            {t("shotGuide.card.requiredTitle")}
          </p>
          {requiredAssets.length > 0 ? (
            <ul className="list-disc space-y-1 pl-5 text-sm text-gray-600 dark:text-gray-300">
              {requiredAssets.map((asset) => (
                <li key={asset.id}>{t(`asset_types.${asset.asset_type.code}`)}</li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-gray-500 dark:text-gray-400">
              {t("shotGuide.card.requiredEmpty")}
            </p>
          )}
        </div>

        {/* D23/D40: last stay's photo for this shot, its signed URL used as-is. */}
        <div className="space-y-1 border-t border-gray-100 pt-4 dark:border-gray-800">
          <p className="text-xs font-semibold uppercase tracking-wider text-gray-400">
            {t("shotGuide.card.referenceTitle")}
          </p>
          {referencePhoto ? (
            <img
              src={referencePhoto.downloadUrl}
              alt={t("shotGuide.card.referenceAlt", { title: shot.title })}
              className="w-full rounded-xl border border-gray-200 object-cover dark:border-gray-700"
            />
          ) : (
            <p className="text-sm text-gray-500 dark:text-gray-400">
              {t("shotGuide.card.referenceEmpty")}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}