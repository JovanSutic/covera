import type {
  Control,
  FieldErrors,
  UseFormRegister,
  UseFormSetValue,
} from "react-hook-form";
import type { CalculatorValues } from "@/lib/calculator/fields";

/**
 * What every step surface receives. Fixed here, in p7, so the three components p8 writes cannot
 * each invent their own shape for the same form.
 *
 * `values` is `watch()`'s output: the conditional fields (prep §3's two) and the quick-total state
 * need to re-render as the visitor types, and neither is expressible from `errors` alone.
 */
export interface CalculatorStepProps {
  readonly register: UseFormRegister<CalculatorValues>;
  readonly control: Control<CalculatorValues>;
  readonly errors: FieldErrors<CalculatorValues>;
  readonly values: CalculatorValues;
  /**
   * D29 (p8.4): a hidden conditional has to be CLEARED, not merely unmounted — React Hook Form
   * keeps an unmounted field's value, and a stale one would keep feeding the risk engine. This
   * member was missing from the interface p7 fixed; `RisksStep` is its only reader.
   */
  readonly setValue: UseFormSetValue<CalculatorValues>;
  /** D7: the step's quick total is filled AND a line item overrides it — the UI says so. */
  readonly quickTotalIgnored: boolean;
}
