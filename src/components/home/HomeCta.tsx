import { useTranslation } from "react-i18next";

import { analytics } from "@/lib/analytics/ga";
import { calLinkFor } from "@/lib/helpers/calLinks";
import { cn } from "@/lib/utils";

interface HomeCtaProps {
  /** Which CTA this is. The analytics event in p6 reads it (D14). */
  section: "hero" | "pricing" | "start";
  /** An already-translated string — never a key name. */
  label: string;
  /** `primary` = dark on light (hero, pricing). `onDark` = light on the inverted banner. */
  variant: "primary" | "onDark";
  className?: string;
}

/**
 * D3: ONE component renders all three cal.com links — the hero, the pricing card and the closing
 * banner. Three inline `<a>`s would be three places to keep `target`, `rel` and the analytics
 * event in step.
 *
 * D4: the link leaves the app, so it opens in a new tab and carries `noopener` — without it the
 * opened page gets a `window.opener` handle on the app.
 *
 * The destination comes from `calLinkFor(i18n.language)`, so the booking page is in the reader's
 * language (D1). D14: the click event is sent from here, with `section` naming which CTA and the
 * current language — without the two the three CTAs are one line in the report.
 */
export function HomeCta(props: HomeCtaProps): React.JSX.Element {
  const { i18n } = useTranslation("home");

  const variantClasses =
    props.variant === "primary"
      ? "inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-transparent bg-gray-900 px-3 py-2 text-sm font-medium text-white transition-colors hover:bg-gray-800 dark:bg-gray-100 dark:text-gray-900 dark:hover:bg-gray-200"
      : "inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-transparent bg-white px-3 py-2 text-sm font-medium text-gray-900 transition-colors hover:bg-gray-100 dark:bg-gray-950 dark:text-white dark:hover:bg-gray-800";

  return (
    <a
      href={calLinkFor(i18n.language)}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(variantClasses, props.className)}
      onClick={() =>
        analytics.event("cta_click", {
          cta_section: props.section,
          cta_target: "cal.com",
          language: i18n.language,
        })
      }
    >
      {props.label}
    </a>
  );
}
