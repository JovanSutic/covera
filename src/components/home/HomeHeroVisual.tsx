import { useTranslation } from "react-i18next";

/**
 * The hero's product visual: a phone-shaped mockup of the guided-capture screen (D9).
 *
 * Purely decorative, and hidden from assistive tech — a screen reader narrating a fake camera
 * interface is worse than silence, since the copy beside it already states what the product does.
 * The only string is the apartment name, because this mockup depicts the same apartment the
 * output-proof artifact names.
 *
 * Static and self-contained: no props, no query hook, no fetch (spec §Data).
 */
export function HomeHeroVisual(): React.JSX.Element {
  const { t } = useTranslation("home");

  return (
    <div aria-hidden="true">
      <div className="mx-auto flex aspect-[9/19] w-full max-w-[280px] flex-col gap-3 rounded-[2rem] border border-gray-200 bg-white p-3 shadow-sm dark:border-gray-700 dark:bg-gray-900">
        {/* The header strip: the one text string in the mockup. */}
        <div className="flex items-center justify-between gap-2 rounded-2xl border border-gray-100 bg-gray-50 px-3 py-2 dark:border-gray-800 dark:bg-gray-800/60">
          <span className="truncate text-xs font-medium text-gray-700 dark:text-gray-200">
            {t("proof.artifact.apartmentValue")}
          </span>
          <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-500 dark:bg-emerald-400" />
        </div>

        {/* Three shot rows: a thumbnail placeholder and a bar standing in for a label. */}
        <div className="flex flex-1 flex-col gap-2">
          {[0, 1, 2].map((row) => (
            <div
              key={row}
              className="flex items-center gap-2 rounded-2xl border border-gray-100 bg-gray-50/60 p-2 dark:border-gray-800 dark:bg-gray-800/40"
            >
              <div className="h-10 w-10 shrink-0 rounded-lg bg-gray-200 dark:bg-gray-700" />
              <div className="h-2.5 w-2/3 rounded-full bg-gray-200 dark:bg-gray-700" />
            </div>
          ))}
        </div>

        {/* The capture progress: four fifths of the way through the shot list. */}
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-gray-200 dark:bg-gray-800">
          <div className="h-full w-4/5 rounded-full bg-[#ff385c]" />
        </div>
      </div>
    </div>
  );
}
