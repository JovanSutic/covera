import { Check } from "lucide-react";
import { useTranslation } from "react-i18next";

import { cn } from "@/lib/utils";
import { FORM_STEPS, type StepId } from "@/lib/calculator/types";

interface StepIndicatorProps {
  /** The step the page is showing. */
  readonly current: StepId;
}

/**
 * The five-step indicator (D6), display-only — four form steps and the results view.
 *
 * There is deliberately no `onSelect`: the "edit any step" affordance prep §4 asks for lives
 * on the results view (D30), and a clickable indicator would be a second, untested way to
 * leave a half-filled step.
 *
 * `<ol>`, not a row of `<div>`s — the order is information, and a screen reader should hear
 * it. The labels are literal `t("steps.*")` calls rather than a computed `t(\`steps.${id}\`)`
 * so each key is greppable, which is what this phase's Accept checks.
 */
export function StepIndicator({ current }: StepIndicatorProps): React.JSX.Element {
  const { t } = useTranslation("calculator");

  const entries: readonly { readonly id: StepId; readonly label: string }[] = [
    { id: "profile", label: t("steps.profile") },
    { id: "revenue", label: t("steps.revenue") },
    { id: "costs", label: t("steps.costs") },
    { id: "risks", label: t("steps.risks") },
    { id: "results", label: t("steps.results") },
  ];

  const currentIndex = entries.findIndex((entry) => entry.id === current);

  // "Step {{current}} of {{total}}" counts the FORM steps: `results` is a view over what the
  // four collected (D6), so reaching it never reads as a step beyond the last one.
  const position = Math.min(currentIndex + 1, FORM_STEPS.length);

  return (
    <ol
      className="mb-6 flex flex-wrap items-center gap-x-2 gap-y-1"
      aria-label={t("steps.progress", { current: position, total: FORM_STEPS.length })}
    >
      {entries.map((entry, index) => {
        const isCurrent = entry.id === current;
        const isDone = index < currentIndex;

        return (
          <li
            key={entry.id}
            aria-current={isCurrent ? "step" : undefined}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium",
              isCurrent
                ? "border-gray-900 bg-gray-900 text-white dark:border-gray-100 dark:bg-gray-100 dark:text-gray-900"
                : isDone
                  ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"
                  : "border-gray-200 bg-gray-50 text-gray-400 dark:border-gray-800 dark:bg-gray-900 dark:text-gray-600",
            )}
          >
            {isDone ? (
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <span aria-hidden="true">{index + 1}</span>
            )}
            {entry.label}
          </li>
        );
      })}
    </ol>
  );
}
