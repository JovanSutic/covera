import { useTranslation } from "react-i18next";

import { BRAND_NAME } from "@/lib/helpers/homeSections";

/**
 * The minimal footer (wireframe §7).
 *
 * Brand, one row — deliberately no legal links (D10): no such pages exist to point at, and a
 * dead link on a launch page is worse than an absent one.
 *
 * The email address is an identifier (D4) and is no longer rendered on the page (point 12): the
 * visitor's only path is the CTA. The address constant and its mailto href stay exported from
 * `homeSections`, with their test, for when the address returns (D20).
 */
export function HomeFooter(): React.JSX.Element {
  const { t } = useTranslation("home");

  return (
    <footer className="mt-16 border-t border-gray-100 py-8 dark:border-gray-800">
      <div className="mx-auto max-w-7xl px-4">
        <div className="flex flex-col items-center gap-4 sm:flex-row sm:justify-between">
          <div className="flex flex-col items-center gap-1 sm:items-start">
            <span className="text-sm font-semibold text-gray-900 dark:text-white">
              {BRAND_NAME}
            </span>
            <span className="text-xs text-gray-500 dark:text-gray-400">
              {t("footer.tagline")}
            </span>
          </div>
        </div>

        <p className="mt-6 text-center text-xs text-gray-500 dark:text-gray-400">
          {new Date().getFullYear()} {BRAND_NAME} — {t("footer.rights")}
        </p>
      </div>
    </footer>
  );
}
