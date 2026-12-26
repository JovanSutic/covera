import { useEffect } from "react";

import { CalculatorField } from "./CalculatorField";
import type { CalculatorStepProps } from "./stepProps";
import { fieldNamesOfStep } from "@/lib/calculator/fields";

/**
 * Step 3's surface (prep §3): the twelve risk fields in table order, with the two conditionals —
 * the claim outcome, and how pre-stay photos are stored.
 *
 * It renders no label, helper or heading of its own: every string belongs to `CalculatorField`
 * (D34), and the two derived-default hints (turnovers above all) are that field's helper text.
 */
export function RisksStep(props: CalculatorStepProps): React.JSX.Element {
  // Exactly the predicates `calculatorSchema`'s `superRefine` applies (D29), read from the form's
  // own values rather than re-derived from anything else.
  const damageSeen =
    props.values.had_damage_last_12m !== "" && props.values.had_damage_last_12m !== "none";
  const documentsPreStay = props.values.uses_pre_stay_docs === "yes";

  /**
   * D29: a hidden conditional is CLEARED, not merely unmounted.
   *
   * React Hook Form keeps an unmounted field's value, so without this a previously answered
   * `damage_claim_outcome` would go on feeding `readRiskInput` after the visitor reports no
   * damage at all — the engine would score a recovery for an incident the unit says never
   * happened. Same for a storage mode left behind when pre-stay documentation is switched off.
   *
   * Each write is guarded by "is there anything to clear", so the effect settles in one pass
   * instead of re-running itself, and the guard is why `setValue`'s identity cannot loop it.
   */
  useEffect(() => {
    if (!damageSeen && props.values.damage_claim_outcome !== "") {
      props.setValue("damage_claim_outcome", "");
    }

    if (!documentsPreStay && props.values.pre_stay_record_storage !== "") {
      props.setValue("pre_stay_record_storage", "");
    }
  }, [
    damageSeen,
    documentsPreStay,
    props.values.damage_claim_outcome,
    props.values.pre_stay_record_storage,
    props.setValue,
  ]);

  return (
    <div className="flex flex-col gap-5">
      {fieldNamesOfStep("risks").map((key) => {
        // "Render or hide", never "render disabled": a hidden conditional with no value must
        // produce no error (D29), and the clear above is what keeps a stale answer out of the
        // engine once the visitor changes their mind.
        if (key === "damage_claim_outcome" && !damageSeen) return null;
        if (key === "pre_stay_record_storage" && !documentsPreStay) return null;

        return (
          <CalculatorField
            key={key}
            name={key}
            register={props.register}
            control={props.control}
            error={props.errors[key]?.message}
          />
        );
      })}
    </div>
  );
}
