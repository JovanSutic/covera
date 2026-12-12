import { useState } from "react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";

import Typography from "@/components/Typography";
import type {
  Asset,
  ReferencePhoto,
} from "@/api/generated/requests/types.gen";
import { useGuideExitGuard } from "@/hooks/useGuideExitGuard";
import type { CapturedApartmentShot } from "@/lib/api/submitPhotoProofs";
import { canLeaveGuide } from "@/lib/helpers/guideExit";
import { shotRequiredAssets } from "@/lib/helpers/shotAssets";
import {
  advanceCursor,
  capturedCount,
  confirmationIndex,
  dirtyCount,
  hasPendingChanges,
  initialCursorIndex,
  inspectionGuideSteps,
  isCaptured,
  isViewingEarlierStep,
  selectStep,
} from "@/lib/helpers/guideFlow";
import { GuideReviewScreen } from "./GuideReviewScreen";
import { LeaveGuideDialog } from "./LeaveGuideDialog";
import { PhotoStrip } from "./PhotoStrip";
import { ShotStepPanel } from "./ShotStepPanel";
import { useCapturedShots } from "./useCapturedShots";

interface InspectionGuideFlowProps {
  initialShots: CapturedApartmentShot[];
  isSubmitting?: boolean;
  /** Resolves when the upload has landed. The flow reveals the way out, and clears the
      session's pending marker, only then (D25). */
  onSubmit: (shots: CapturedApartmentShot[]) => Promise<void>;
  onLeave: () => void;
  renderCamera?: (onCapture: (url: string, file: File) => void) => ReactNode;
  /** D37: the apartment's assets, joined per shot by `shotRequiredAssets`. */
  assets: Asset[];
  /** D23: last stay's photo per shot, keyed by `shotId` inside. */
  referencePhotos: ReferencePhoto[];
}

export function InspectionGuideFlow({
  initialShots,
  isSubmitting = false,
  onSubmit,
  onLeave,
  renderCamera,
  assets,
  referencePhotos,
}: InspectionGuideFlowProps) {
  const { t } = useTranslation("assets");
  const { shots, capture, markClean } = useCapturedShots(initialShots);

  const [cursorIndex, setCursorIndex] = useState(() => initialCursorIndex(initialShots));
  const [viewedIndex, setViewedIndex] = useState(() => initialCursorIndex(initialShots));
  const [hasSubmitted, setHasSubmitted] = useState(false);

  const canLeave = canLeaveGuide(shots, isSubmitting);
  const blocker = useGuideExitGuard(canLeave);

  if (shots.length === 0) {
    return (
      <div className="rounded-xl border border-gray-200 bg-gray-50/50 p-8 text-center dark:border-gray-800 dark:bg-gray-900/20">
        <Typography type="h4">{t("shotGuide.noShots")}</Typography>
      </div>
    );
  }

  const confirmation = confirmationIndex(shots);
  const isOnConfirmation = viewedIndex === confirmation;
  const shot = isOnConfirmation ? undefined : shots[viewedIndex];
  const isViewing = isViewingEarlierStep(cursorIndex, viewedIndex);
  const completed = capturedCount(shots);
  const referenceByShotId = new Map(referencePhotos.map((r) => [r.shotId, r]));

  const openStep = (index: number) => {
    setViewedIndex(selectStep(shots, index, cursorIndex));
  };

  const handleCapture = (previewUrl: string, file?: File) => {
    capture(viewedIndex, previewUrl, file);
  };

  const handleNext = () => {
    const next = advanceCursor(shots, cursorIndex);
    const target = next === cursorIndex ? cursorIndex + 1 : next;
    setCursorIndex(target);
    setViewedIndex(target);
  };

  const handleGoToCurrent = () => {
    setViewedIndex(cursorIndex);
  };

  /**
   * D25/D26 (feature/59): the flow learns that the upload landed from the promise, not from a
   * prop — no revision counter, no effect. On success it clears the session's pending marker,
   * which is what puts Submit back to disabled, and reveals the way out. On failure it does
   * neither, so the reader stays dirty and free to retry: the page's `onError` has already
   * toasted the reason, and letting the rejection escape here would be an unhandled rejection.
   */
  const handleSubmit = async () => {
    try {
      await onSubmit(shots);
      markClean();
      setHasSubmitted(true);
    } catch {
      // The page owns the failure toast — see above.
    }
  };

  return (
    <div className="mx-auto w-full max-w-2xl space-y-2">
      <PhotoStrip
        items={inspectionGuideSteps(shots, cursorIndex, viewedIndex)}
        photoCount={shots.length}
        onSelect={openStep}
      />

      {isOnConfirmation ? (
        <GuideReviewScreen
          totalCount={shots.length}
          dirtyCount={dirtyCount(shots)}
          canSubmit={hasPendingChanges(shots)}
          isSubmitting={isSubmitting}
          hasSubmitted={hasSubmitted}
          onSubmit={handleSubmit}
          onLeave={onLeave}
        />
      ) : (
        <ShotStepPanel
          shot={shot as CapturedApartmentShot}
          shotIndexInRoom={
            shots
              .filter((candidate) => candidate.roomLocation === (shot as CapturedApartmentShot).roomLocation)
              .findIndex((candidate) => candidate.id === (shot as CapturedApartmentShot).id) + 1
          }
          roomShotCount={
            shots.filter(
              (candidate) => candidate.roomLocation === (shot as CapturedApartmentShot).roomLocation,
            ).length
          }
          completedCount={completed}
          totalCount={shots.length}
          isCaptured={isCaptured(shot)}
          isViewingEarlierStep={isViewing}
          hasNextStep={cursorIndex < confirmation}
          disabled={isSubmitting}
          onCapture={handleCapture}
          onNext={handleNext}
          onGoToCurrent={handleGoToCurrent}
          renderCamera={renderCamera}
          requiredAssets={shotRequiredAssets(shot as CapturedApartmentShot, assets)}
          referencePhoto={referenceByShotId.get((shot as CapturedApartmentShot).id)}
        />
      )}

      <LeaveGuideDialog
        isOpen={blocker.state === "blocked"}
        onConfirm={() => blocker.proceed?.()}
        onCancel={() => blocker.reset?.()}
      />
    </div>
  );
}
