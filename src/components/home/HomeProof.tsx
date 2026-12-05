import { useTranslation } from "react-i18next";

import { HomeProofArtifact } from "./HomeProofArtifact";

/**
 * The tangible output proof (wireframe §5).
 *
 * This block is the page's credibility anchor: with no public case studies yet, the exact
 * artifact the product hands back is what proves the software is real. It sits **above** the
 * pricing block by design — the wireframe's order, not a preference (spec invariant).
 */
export function HomeProof(): React.JSX.Element {
  const { t } = useTranslation("home");

  return (
    <section id="proof" className="scroll-mt-12 px-4 py-16 sm:py-20">
      <div className="mx-auto max-w-7xl">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-2xl font-semibold tracking-tight text-gray-900 sm:text-3xl dark:text-white">
            {t("proof.title")}
          </h2>
          <p className="mt-3 text-base text-gray-600 dark:text-gray-300">
            {t("proof.subtitle")}
          </p>
        </div>

        <div className="mx-auto mt-10 w-full max-w-3xl">
          <HomeProofArtifact />
        </div>

        <p className="mt-4 text-center text-xs text-gray-500 dark:text-gray-400">
          {t("proof.caption")}
        </p>
      </div>
    </section>
  );
}
