import { useTranslation } from "react-i18next";

/**
 * The hero's product visual: a phone-shaped mockup of the mobile reservations list (D6).
 *
 * Purely decorative, and hidden from assistive tech (D7) — a screen reader narrating a fake
 * table is worse than silence, since the copy beside it already states the claim. The
 * apartment name is the SAME key the proof artifact uses (D8), so the hero list and the proof
 * record name the same place and the page does not contradict itself.
 *
 * Static and self-contained: no props, no query hook, no fetch (spec §Data).
 */

/** One row each, so all three status tints appear (D6). Copied strings, not an import. */
const STATUS_CLASSES: Record<string, string> = {
  pending:
    "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300 border-amber-200 dark:border-amber-800",
  covered:
    "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800",
  disputed:
    "bg-rose-100 text-rose-800 dark:bg-rose-900/30 dark:text-rose-300 border-rose-200 dark:border-rose-800",
};

/**
 * Sample rows inside a decorative mockup — the D17 licence, and NOT a precedent for any
 * other block. Guest names are identical in all four locales (a personal name is not
 * vocabulary); the stay dates ARE localized, because a German viewer reads `12. Sep` and a
 * Turkish one `12 Eyl` — the date is evidence, and the artifact's own date is localized too.
 */
const GUESTS = ["M. Petrović", "A. Novak", "L. Horváth"] as const;

const STAYS: Record<string, readonly string[]> = {
  en: ["12 Sep → 18 Sep", "19 Sep → 24 Sep", "25 Sep → 30 Sep"],
  de: ["12. Sep. → 18. Sep.", "19. Sep. → 24. Sep.", "25. Sep. → 30. Sep."],
  tr: ["12 Eyl → 18 Eyl", "19 Eyl → 24 Eyl", "25 Eyl → 30 Eyl"],
  "sr-Latn": ["12. sep → 18. sep", "19. sep → 24. sep", "25. sep → 30. sep"],
};

const ROWS = ["pending", "covered", "disputed"] as const;
const STATUS_KEYS = ["statusPending", "statusCovered", "statusDisputed"] as const;

export function HomeHeroVisual(): React.JSX.Element {
  const { t, i18n } = useTranslation("home");
  const stays = STAYS[i18n.language] ?? STAYS.en;

  return (
    <div aria-hidden="true">
      <div className="mx-auto flex aspect-[9/19] w-full max-w-[280px] flex-col gap-3 rounded-[2rem] border border-gray-200 bg-white p-3 shadow-sm dark:border-gray-700 dark:bg-gray-900">
        {/* The header row: the apartment name, the same value the proof artifact shows. */}
        <div className="flex items-center justify-between gap-2 rounded-2xl border border-gray-100 bg-gray-50 px-3 py-2 dark:border-gray-800 dark:bg-gray-800/60">
          <span className="truncate text-xs font-medium text-gray-700 dark:text-gray-200">
            {t("proof.artifact.apartmentValue")}
          </span>
          <span className="text-[10px] font-medium text-gray-400 dark:text-gray-500">
            {t("hero.visual.reservationsLabel")}
          </span>
        </div>

        {/* Three reservation rows: guest, the stay range, and a status pill. */}
        <div className="flex flex-1 flex-col gap-2">
          {ROWS.map((row, index) => (
            <div
              key={row}
              className="flex flex-col gap-2 rounded-2xl border border-gray-100 bg-gray-50/60 p-2.5 dark:border-gray-800 dark:bg-gray-800/40"
            >
              <span className="text-xs font-medium text-gray-700 dark:text-gray-200">
                {GUESTS[index]}
              </span>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] text-gray-500 dark:text-gray-400">
                  {stays[index]}
                </span>
                <span
                  className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-medium ${STATUS_CLASSES[row]}`}
                >
                  {t(`hero.visual.${STATUS_KEYS[index]}`)}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
