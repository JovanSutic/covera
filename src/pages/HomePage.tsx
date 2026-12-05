import PageLayout from "@/components/layout/PageLayout";

import { HomeBenefits } from "@/components/home/HomeBenefits";
import { HomeClaims } from "@/components/home/HomeClaims";
import { HomeContrast } from "@/components/home/HomeContrast";
import { HomeFinalCta } from "@/components/home/HomeFinalCta";
import { HomeFooter } from "@/components/home/HomeFooter";
import { HomeHero } from "@/components/home/HomeHero";
import { HomeMechanism } from "@/components/home/HomeMechanism";
import { HomePricing } from "@/components/home/HomePricing";
import { HomeProof } from "@/components/home/HomeProof";

/**
 * The marketing home page at `/` (spec §Structure), composing the nine blocks p3 and p4 built.
 *
 * Two deliberate choices on the layout:
 * - `size="full"` because the marketing page owns its own horizontal rhythm; `PageLayout`'s
 *   `max-w-*` caps are tuned for content pages.
 * - `className="px-0 pt-0"` because `cn` is `twMerge`-backed (`src/lib/utils.ts`), so it
 *   genuinely overrides the layout's default `px-4 lg:px-8` and top padding.
 *
 * The inner `div`'s gutter is written on each block, not once here — the nav's border and the
 * footer's rule must span the full viewport, which a single capped wrapper would prevent.
 *
 * Static by design (spec §Data): no query, no params, no data hook at this level — each block
 * translates its own copy. Block spacing is settled once here rather than as a margin on every
 * section.
 */
export default function HomePage(): React.JSX.Element {
  return (
    <PageLayout size="full" className="px-0 pt-0">
      <div className="space-y-20 sm:space-y-28">
        <HomeHero />
        <HomeBenefits />
        <HomeContrast />
        <HomeMechanism />
        <HomeProof />
        <HomeClaims />
        <HomePricing />
        <HomeFinalCta />
        <HomeFooter />
      </div>
    </PageLayout>
  );
}
