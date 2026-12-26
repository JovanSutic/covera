import { CalculatorField } from "./CalculatorField";
import type { CalculatorStepProps } from "./stepProps";
import { fieldNamesOfStep } from "@/lib/calculator/fields";

/**
 * Step 1's surface: who is answering, and who carries cleaning, repairs and everything else.
 *
 * It renders no label, helper or heading of its own — every string belongs to `CalculatorField`
 * (D34) — and it derives its field list from the table rather than writing it out, so the order
 * here and the order the schema validates cannot drift.
 *
 * Four pickers, and the two P&Ls behind them are the reason the step exists: the same apartment
 * is a different business depending on which of the two answers is picked.
 */
export function ProfileStep(props: CalculatorStepProps): React.JSX.Element {
  return (
    <div className="flex flex-col gap-5">
      {fieldNamesOfStep("profile").map((key) => (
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
