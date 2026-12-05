import { useTranslation } from "react-i18next";

import { BRAND_NAME, CONTACT_EMAIL, CONTACT_MAILTO } from "@/lib/helpers/homeSections";

/**
 * The minimal footer (wireframe §7).
 *
 * Brand, direct contact, one row — deliberately no legal links (D10): no such pages exist
 * to point at, and a dead link on a launch page is worse than an absent one.
 *
 * The email address is an identifier (D4), rendered as a code constant rather than a locale
 * key; only the surrounding copy is translated.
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

          <div className="flex items-center gap-2">
            <span className="text-xs text-gray-500 dark:text-gray-400">
              {t("footer.contactLabel")}
            </span>
            <a
              href={CONTACT_MAILTO}
              className="text-sm font-medium text-gray-700 transition-colors hover:text-gray-900 dark:text-gray-300 dark:hover:text-white"
            >
              {CONTACT_EMAIL}
            </a>
          </div>
        </div>

        <p className="mt-6 text-center text-xs text-gray-500 dark:text-gray-400">
          {new Date().getFullYear()} {BRAND_NAME} — {t("footer.rights")}
        </p>
      </div>
    </footer>
  );
}
