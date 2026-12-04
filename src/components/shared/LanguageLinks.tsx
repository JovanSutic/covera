import { useTranslation } from "react-i18next";
import { useSearchParams } from "react-router";

import { cn } from "@/lib/utils";
import { LANGUAGE_OPTIONS, SUPPORTED_LANGS } from "@/lib/router/lang";
import type { AppLang } from "@/lib/router/lang";

/**
 * D20/D21 (pre-homepage-prep): the language switcher for surfaces that render OUTSIDE the
 * app shell. `/login` is an outside route, so it has no Header and therefore no language
 * control; this is that control. The four codes and their labels come from the ONE list
 * (`LANGUAGE_OPTIONS`, D33 of pre-launch prep) rather than a second copy of it.
 *
 * Buttons, not a `<select>`: four visible options beat a menu for four items, and the
 * active one is emphasised in place.
 */
export function LanguageLinks({
  className,
}: {
  className?: string;
}): React.JSX.Element {
  const { t, i18n } = useTranslation("general");
  const [searchParams, setSearchParams] = useSearchParams();

  const urlLang = searchParams.get("lang");

  // The Header's rule, verbatim in behaviour (D21): the parameter wins, `i18n.language` is
  // the fallback and `"en"` is the floor — never `"en"` alone, which is the bug the
  // Header's own comment records.
  const fallbackLang = SUPPORTED_LANGS.includes(i18n.language as AppLang)
    ? (i18n.language as AppLang)
    : "en";
  const currentLang =
    urlLang && SUPPORTED_LANGS.includes(urlLang as AppLang)
      ? (urlLang as AppLang)
      : fallbackLang;

  const handleSelect = (code: AppLang) => {
    // Change the language FIRST. For `en` the branch below REMOVES the parameter, and
    // `currentLang`'s fallback is `i18n.language` — so switching to `en` while `i18n` still
    // held the old language made the selection appear to do nothing. This is the ordering the
    // Header's own comment records as a bug fix, not a preference.
    void i18n.changeLanguage(code);

    const next = new URLSearchParams(searchParams);

    if (code === "en") {
      next.delete("lang"); // Keep URL clean for default language
    } else {
      next.set("lang", code);
    }

    // `replace`: the language is not a place the user navigated to, so it must not stack
    // history entries on top of the login page.
    setSearchParams(next, { replace: true });
  };

  return (
    <nav
      aria-label={t("header.language")}
      className={cn("flex items-center gap-1", className)}
    >
      {LANGUAGE_OPTIONS.map((option) => {
        const isActive = option.code === currentLang;

        return (
          <button
            key={option.code}
            type="button"
            onClick={() => handleSelect(option.code)}
            aria-current={isActive ? "true" : undefined}
            className={cn(
              "cursor-pointer rounded px-1.5 py-0.5 text-xs font-medium transition-colors",
              isActive
                ? "text-gray-900 dark:text-gray-100"
                : "text-gray-400 hover:text-gray-600 dark:text-gray-500 dark:hover:text-gray-300",
            )}
          >
            {option.label}
          </button>
        );
      })}
    </nav>
  );
}
