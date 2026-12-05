import { useMatches } from "react-router";
import { useTranslation } from "react-i18next";

import { HOME_ROUTE_ID, NAV_SECTIONS } from "@/lib/helpers/homeSections";

/**
 * The home-only section anchors inside the app `Header` (D1, D3, D4).
 *
 * Rendered by the shared `Header` and gated on the current route being the index route, so
 * the app has ONE bar on `/`: brand left, these anchors centre, language switcher right.
 *
 * `hidden sm:flex` — at phone width the bar would otherwise wrap or crowd the avatar (D4).
 * The anchors are a shortcut, not the only path: every block is still reachable by scrolling.
 * Plain `<a href="#id">` fragments, not `Link`s — a `Link` would push a router navigation to
 * scroll to a section that is already on screen.
 */
export function HomeSectionLinks(): React.JSX.Element | null {
  const { t } = useTranslation("home");
  const matches = useMatches();

  if (matches.at(-1)?.id !== HOME_ROUTE_ID) return null;

  return (
    <div className="hidden items-center gap-6 sm:flex">
      {NAV_SECTIONS.map((section) => (
        <a
          key={section.id}
          href={`#${section.id}`}
          className="text-sm font-medium text-gray-600 transition-colors hover:text-gray-900 dark:text-gray-300 dark:hover:text-white"
        >
          {t(section.labelKey)}
        </a>
      ))}
    </div>
  );
}
