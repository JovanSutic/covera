import { useTranslation } from "react-i18next";

import { CalculatorField } from "./CalculatorField";
import type { CalculatorStepProps } from "./stepProps";
import {
  FIELDS,
  breakdownKeys,
  fieldNamesOfStep,
  quickTotalKey,
} from "@/lib/calculator/fields";

/**
 * Step 1's surface (prep §3), in the table's order: the four fields prep §3 marks Required, then
 * the quick monthly total, then the five optional lines the four required fields do not account
 * for. Both lists are DERIVED from the field table rather than written out, so this component
 * cannot disagree with the schema or with `ResultsView` about what step 1 contains.
 *
 * **Nothing here is conditionally rendered, and that is the point.** D7 makes a filled line item
 * override the quick total, so the two halves are alternatives — but if opening the lines
 * unmounted the quick total's input, `register` would drop it and a typed total would silently
 * vanish. Both halves therefore stay in the tree, and neither is ever disabled: disabling the
 * lines while the total has a value would make D7's override impossible to perform.
 */
export function RevenueStep(props: CalculatorStepProps): React.JSX.Element {
  const { t } = useTranslation("calculator");

  const quickKey = quickTotalKey("revenue");
  const required = fieldNamesOfStep("revenue").filter((key) => FIELDS[key].required);
  const optional = breakdownKeys("revenue").filter((key) => !FIELDS[key].required);

  return (
    <div className="flex flex-col gap-5">
      {required.map((key) => (
        <CalculatorField
          key={key}
          name={key}
          register={props.register}
          control={props.control}
          error={props.errors[key]?.message}
        />
      ))}

      {quickKey && (
        <div className="flex flex-col gap-1">
          <CalculatorField
            key={quickKey}
            name={quickKey}
            register={props.register}
            control={props.control}
            error={props.errors[quickKey]?.message}
          />
          <p className="text-xs text-gray-500">{t("quick.revenue.helper")}</p>
          {/* D7: the total is set AND a line item overrides it — say so, rather than silently
              ignore what the visitor typed. */}
          {props.quickTotalIgnored && (
            <p className="text-xs font-medium text-amber-600 dark:text-amber-400">
              {t("quick.ignored")}
            </p>
          )}
        </div>
      )}

      {optional.map((key) => (
        <CalculatorField
          key={key}
          name={key}
          register={props.register}
          control={props.control}
          error={props.errors[key]?.message}
        />
      ))}
    </div>
  );
}
