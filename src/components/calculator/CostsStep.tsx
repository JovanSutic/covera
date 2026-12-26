import { useTranslation } from "react-i18next";

import { CalculatorField } from "./CalculatorField";
import type { CalculatorStepProps } from "./stepProps";
import { FIELDS, breakdownKeys, quickTotalKey } from "@/lib/calculator/fields";

/**
 * Step 2's surface (prep §3): the quick monthly total first, then the thirteen line items under
 * two headings — the three revenue-linked percentages, then the ten running costs.
 *
 * The split is DERIVED from the field table (`kind: "percent"` is exactly prep §3's fee set:
 * platform, management and payment processing) rather than written out, so a fee added to the
 * table lands in the right group. Each group keeps `breakdownKeys` order, so the form and the
 * results breakdown read the same way down the page.
 *
 * Nothing is conditionally rendered and nothing is ever disabled, for the reason `RevenueStep`
 * gives: D7's override must stay possible, and an unmounted input loses its value. Every field
 * here is optional (prep §3), so an untouched step renders no error text at all and the results
 * view is where a default is disclosed (D8).
 */
export function CostsStep(props: CalculatorStepProps): React.JSX.Element {
  const { t } = useTranslation("calculator");

  const quickKey = quickTotalKey("costs");
  const lineItems = breakdownKeys("costs");
  const feeKeys = lineItems.filter((key) => FIELDS[key].kind === "percent");
  const operatingKeys = lineItems.filter((key) => FIELDS[key].kind !== "percent");

  const field = (key: (typeof lineItems)[number]) => (
    <CalculatorField
      key={key}
      name={key}
      register={props.register}
      control={props.control}
      error={props.errors[key]?.message}
    />
  );

  return (
    <div className="flex flex-col gap-5">
      {quickKey && (
        <div className="flex flex-col gap-1">
          <CalculatorField
            key={quickKey}
            name={quickKey}
            register={props.register}
            control={props.control}
            error={props.errors[quickKey]?.message}
          />
          <p className="text-xs text-gray-500">{t("quick.costs.helper")}</p>
          {/* D7, exactly as step 1 does it. */}
          {props.quickTotalIgnored && (
            <p className="text-xs font-medium text-amber-600 dark:text-amber-400">
              {t("quick.ignored")}
            </p>
          )}
        </div>
      )}

      <section className="flex flex-col gap-5">
        <h3 className="text-sm font-semibold text-gray-800 dark:text-gray-200">
          {t("section.costsFees")}
        </h3>
        {feeKeys.map(field)}
      </section>

      <section className="flex flex-col gap-5">
        <h3 className="text-sm font-semibold text-gray-800 dark:text-gray-200">
          {t("section.costsOperating")}
        </h3>
        {operatingKeys.map(field)}
      </section>
    </div>
  );
}
