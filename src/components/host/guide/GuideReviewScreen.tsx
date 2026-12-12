import { useTranslation } from "react-i18next";

interface GuideReviewScreenProps {
  /** Every step of the guide, captured or not. The `{{total}}` of the indicator. */
  totalCount: number;
  /** Shots this session actually took — `dirtyCount(shots)` (58/D48). */
  dirtyCount: number;
  /** `hasPendingChanges(shots)` (p2). False on load for a prepopulated guide, and again
      after a successful submit has run `markClean` (step 3.2). */
  canSubmit: boolean;
  isSubmitting: boolean;
  /** True once a submit has landed this session. Drives the line and the way out. */
  hasSubmitted: boolean;
  onSubmit: () => void;
  onLeave: () => void;
}

/**
 * The last screen before the submit (prep §3). Text only: one instruction line, one
 * indicator line saying what is about to be sent, and the submit button. The strip stays
 * visible above it — the copy tells the reader to look at the list, so hiding the list on
 * this screen would contradict the sentence.
 *
 * Feature/59 (D24): the screen receives `canSubmit` rather than `shots`, so the rule that
 * decides it stays in `guideFlow.ts` (`hasPendingChanges`) and this component is provable
 * from props alone.
 *
 * It is the flow's ONLY submit surface (58/D16): there is no Finish & Save on the last
 * step any more, and no other component calls `onSubmit`.
 */
export function GuideReviewScreen({
  totalCount,
  dirtyCount,
  canSubmit,
  isSubmitting,
  hasSubmitted,
  onSubmit,
  onLeave,
}: GuideReviewScreenProps) {
  const { t } = useTranslation("assets");

  /**
   * Feature/59: exactly one line, and the branches are checked in this order so they are
   * mutually exclusive — the first match wins. "Every photo is new" renders nothing: the
   * instruction above already covers it, and a count there would be noise (D15).
   */
  const indicator = hasSubmitted ? (
    <p className="text-sm text-gray-600 dark:text-gray-300">
      {t("shotGuide.review.submitted")}
    </p>
  ) : dirtyCount === 0 ? (
    <p className="text-sm text-gray-600 dark:text-gray-300">
      {t("shotGuide.review.unchanged")}
    </p>
  ) : dirtyCount < totalCount ? (
    <p className="text-sm text-gray-600 dark:text-gray-300">
      {t("shotGuide.review.retakeOnly", {
        count: dirtyCount,
        total: totalCount,
      })}
    </p>
  ) : null;

  return (
    <div className="space-y-4 rounded-2xl border border-emerald-200 bg-emerald-50/50 p-5 dark:border-emerald-900/40 dark:bg-emerald-950/20">
      <div className="space-y-2 text-center">
        <div className="text-3xl" aria-hidden="true">
          ✅
        </div>
        <h3 className="text-base font-semibold text-gray-900 sm:text-lg dark:text-gray-100">
          {t("shotGuide.review.title")}
        </h3>
        <p className="text-sm text-gray-600 dark:text-gray-300">
          {t("shotGuide.review.instructions")}
        </p>
        {indicator}
      </div>

      <button
        type="button"
        onClick={onSubmit}
        disabled={isSubmitting || !canSubmit}
        className="w-full rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-emerald-500 disabled:cursor-not-allowed disabled:bg-gray-400 dark:disabled:bg-gray-800"
      >
        {isSubmitting
          ? t("shotGuide.actions.uploading")
          : t("shotGuide.review.submit")}
      </button>

      {/* Feature/59 (D27): only once the upload has landed — the reader who has just
          submitted has nothing left to do here but leave, and until then a second button
          would invite abandoning a session that still has unsent photos. Secondary style
          on purpose: two emerald buttons read as two submits. */}
      {hasSubmitted && (
        <button
          type="button"
          onClick={onLeave}
          className="w-full rounded-xl border border-gray-300 px-5 py-2.5 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
        >
          {t("shotGuide.review.leave")}
        </button>
      )}
    </div>
  );
}
