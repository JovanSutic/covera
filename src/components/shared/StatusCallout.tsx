import { CircleCheck, Info, ShieldAlert, TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

export type StatusCalloutVariant = "success" | "warning" | "alert" | "info";

interface StatusCalloutProps {
  readonly variant: StatusCalloutVariant;
  /** An already-translated string, exactly as `SectionCard`'s `title` is. */
  readonly title: string;
  readonly children: ReactNode;
  /** Overrides the variant's icon. Anything that is not a lucide glyph belongs here. */
  readonly icon?: ReactNode;
  readonly className?: string;
}

/**
 * D18: one box with a variant, the pattern `ExplorationBox` already establishes. It is NOT
 * `ExplorationBox` widened — that component's union is `info | neutral`, other pages import it,
 * and adding `success`/`warning`/`alert` to it would change their render (R9).
 *
 * The colours are read off the pairs this repo already uses — `emerald` / `amber` / `rose`
 * `-50` bg, `-200` border, `-800` text, with the `dark:` counterparts from `src/components/home/`
 * — rather than invented tokens, so a callout cannot become the fourth copy of the app's palette
 * (`StatusChip`'s `TONE_CLASSES` is the same idea for the claim surfaces).
 *
 * `role="status"`, deliberately NOT `role="alert"`: these boxes report a computed result, and an
 * assertive live region would have a screen reader interrupt the visitor mid-sentence for copy
 * that is only informational. The `alert` VARIANT is a stronger colour, not a live region.
 *
 * Invariant: no `t()` call in here. The component is presentational and receives translated text,
 * so it can be reused from any namespace — and its `title`/`children` are the caller's copy.
 */
export function StatusCallout({
  variant,
  title,
  children,
  icon,
  className,
}: StatusCalloutProps): React.JSX.Element {
  const styles = variantStyles[variant];

  return (
    <div
      role="status"
      className={cn(
        "flex items-start gap-3 rounded-xl border p-4 transition-colors",
        styles.container,
        className,
      )}
    >
      <span className={cn("mt-0.5 shrink-0", styles.title)}>
        {icon ?? DEFAULT_ICONS[variant]}
      </span>
      <div className="min-w-0 flex-1">
        <h2 className={cn("text-sm font-semibold", styles.title)}>{title}</h2>
        <div className="mt-1 text-sm text-gray-700 dark:text-gray-300">{children}</div>
      </div>
    </div>
  );
}

const variantStyles: Record<
  StatusCalloutVariant,
  {
    container: string;
    title: string;
  }
> = {
  success: {
    container:
      "border-emerald-200 bg-emerald-50/60 dark:border-emerald-900/40 dark:bg-emerald-950/40",
    title: "text-emerald-800 dark:text-emerald-300",
  },
  warning: {
    container: "border-amber-200 bg-amber-50/60 dark:border-amber-900/40 dark:bg-amber-950/40",
    title: "text-amber-800 dark:text-amber-300",
  },
  alert: {
    container: "border-rose-200 bg-rose-50/60 dark:border-rose-900/40 dark:bg-rose-950/40",
    title: "text-rose-800 dark:text-rose-300",
  },
  info: {
    container: "border-gray-200 bg-gray-100 dark:border-gray-800 dark:bg-gray-800/50",
    title: "text-gray-800 dark:text-gray-200",
  },
};

const DEFAULT_ICONS: Record<StatusCalloutVariant, ReactNode> = {
  success: <CircleCheck className="h-5 w-5" aria-hidden="true" />,
  warning: <TriangleAlert className="h-5 w-5" aria-hidden="true" />,
  alert: <ShieldAlert className="h-5 w-5" aria-hidden="true" />,
  info: <Info className="h-5 w-5" aria-hidden="true" />,
};
