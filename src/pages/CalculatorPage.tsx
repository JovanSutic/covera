import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import Button from "@/components/formItems/Button";
import PageLayout from "@/components/layout/PageLayout";
import PageTitle from "@/components/PageTitle";
import { SectionCard } from "@/components/shared/SectionCard";
import { StepIndicator } from "@/components/calculator/StepIndicator";
import { ProfileStep } from "@/components/calculator/ProfileStep";
import { RevenueStep } from "@/components/calculator/RevenueStep";
import { CostsStep } from "@/components/calculator/CostsStep";
import { RisksStep } from "@/components/calculator/RisksStep";
import { ResultsView } from "@/components/calculator/ResultsView";
import {
  EMPTY_VALUES,
  fieldNamesOfStep,
  hasLineItemValue,
  quickTotalKey,
  type CalculatorValues,
} from "@/lib/calculator/fields";
import { calculate } from "@/lib/calculator/result";
import { calculatorSchema } from "@/lib/calculator/schema";
import { FORM_STEPS, type StepId } from "@/lib/calculator/types";

/**
 * D7's state, computed ONCE for the page (D4).
 *
 * The four surfaces receive the answer rather than each deriving it: the rule is the field
 * table's (`hasLineItemValue`, `quickTotalKey`), and three copies is how the step components
 * would drift apart. A step with no quick total — `risks` — is always `false`, which
 * `quickTotalKey(step) === null` already encodes.
 */
function quickTotalIgnoredFor(step: StepId, values: CalculatorValues): boolean {
  if (step === "results") return false;

  const quickKey = quickTotalKey(step);

  return quickKey !== null && hasLineItemValue(step, values) && values[quickKey].trim() !== "";
}

/**
 * D1: the public unit calculator, a route component with no params and no data. It reads nothing
 * and posts nothing (D15), so it has no loading, empty or error state (D21) — the only non-success
 * state is a step whose fields do not yet validate.
 *
 * D4: ONE form for the whole page. Back never validates and Next validates only the current step's
 * fields, so values survive a round trip structurally instead of by copying between per-step forms
 * (R3). The step arrays come from `FORM_STEPS`, never from a locally written list, so the page and
 * the indicator cannot disagree about what follows what (D6).
 */
export default function CalculatorPage(): React.JSX.Element {
  const { t, i18n } = useTranslation("calculator");
  const [step, setStep] = useState<StepId>(FORM_STEPS[0]);
  // D21: the page renders no error text of its own — per-field messages belong to the fields. This
  // one flag is the only page-level copy, and it says "something needs a look".
  const [showFixMessage, setShowFixMessage] = useState(false);

  const {
    register,
    control,
    trigger,
    setValue,
    getValues,
    reset,
    watch,
    formState: { errors },
  } = useForm<CalculatorValues>({
    resolver: zodResolver(calculatorSchema),
    defaultValues: EMPTY_VALUES,
    mode: "onTouched",
  });

  // D7 and D29 both read the live values: the quick total's ignored state, and the two risk
  // conditionals, have to follow what the visitor is typing. Results are a different story — D30
  // computes those once, on entering the step, and p9 owns that.
  const values = watch();
  const quickTotalIgnored = quickTotalIgnoredFor(step, values);

  // D30: the engine runs ONCE, on entering the results step — not on every keystroke, which
  // `watch()` above re-renders for. The memo is therefore keyed on `step`, and `calculate` is
  // reached only from the results branch; the values themselves are read at that moment, which is
  // what makes Back → edit → Next recompute from the same single form (D4).
  const result = useMemo(
    () => (step === "results" ? calculate(getValues()) : null),
    [step, getValues],
  );

  // `calculate` returns null in exactly one situation — `area_sqm` is blank or unusable — and step
  // 1 cannot be passed without a valid area, so this branch is defensive rather than reachable. It
  // is handled explicitly all the same: the revenue step renders instead of a result built from
  // zeros, and the step moves back so the indicator agrees with what is on screen.
  const resultsWithoutArea = step === "results" && result === null;

  useEffect(() => {
    if (resultsWithoutArea) setStep(FORM_STEPS[1]);
  }, [resultsWithoutArea]);

  const goNext = async (): Promise<void> => {
    if (step === "results") return;

    // T3: the spread is required — a `readonly FieldKey[]` is not what `trigger` accepts.
    const valid = await trigger([...fieldNamesOfStep(step)]);
    setShowFixMessage(!valid);

    if (!valid) return;

    // Past the guard above, `step` is a form step, so the next entry is either FORM_STEPS'
    // neighbour or the results view that follows the last one.
    setStep(FORM_STEPS[FORM_STEPS.indexOf(step) + 1] ?? "results");
  };

  // prep §4: "without losing values" — Back moves the step and touches nothing else.
  const goBack = (): void => {
    if (step === FORM_STEPS[0]) return;

    setShowFixMessage(false);

    if (step === "results") {
      setStep(FORM_STEPS[FORM_STEPS.length - 1]);
      return;
    }

    setStep(FORM_STEPS[FORM_STEPS.indexOf(step) - 1]);
  };

  // A public calculator holds a single run, so the only way back to a clean one is to drop both
  // the step and the values.
  const restart = (): void => {
    reset(EMPTY_VALUES);
    setStep(FORM_STEPS[0]);
    setShowFixMessage(false);
  };

  const primaryLabel =
    step === "results"
      ? t("nav.restart")
      : step === "risks"
        ? t("nav.calculate")
        : t("nav.next");

  return (
    <PageLayout size="sm">
      <PageTitle title={t("meta.title")} subtitle={t("meta.subtitle")} />

      <StepIndicator current={step} />

      {/*
        The step's own heading comes from `section.*`, never `steps.*`: the indicator already
        renders `steps.*`, and two elements showing the same key would make `getByText` ambiguous.
      */}
      {step === "profile" && (
        <SectionCard title={t("section.profile")}>
          <ProfileStep
            register={register}
            control={control}
            errors={errors}
            values={values}
            setValue={setValue}
            quickTotalIgnored={false}
          />
        </SectionCard>
      )}

      {(step === "revenue" || resultsWithoutArea) && (
        <SectionCard title={t("section.revenue")}>
          <RevenueStep
            register={register}
            control={control}
            errors={errors}
            values={values}
            setValue={setValue}
            quickTotalIgnored={quickTotalIgnored}
          />
        </SectionCard>
      )}

      {step === "costs" && (
        <SectionCard title={t("section.costs")}>
          <CostsStep
            register={register}
            control={control}
            errors={errors}
            values={values}
            setValue={setValue}
            quickTotalIgnored={quickTotalIgnored}
          />
        </SectionCard>
      )}

      {step === "risks" && (
        <SectionCard title={t("section.risks")}>
          <RisksStep
            register={register}
            control={control}
            errors={errors}
            values={values}
            setValue={setValue}
            quickTotalIgnored={false}
          />
        </SectionCard>
      )}

      {/* p9's results view owns its own `SectionCard`s, so it replaces this block whole rather
          than nesting inside one — and `results.title` is then rendered exactly once. */}
      {step === "results" && result !== null && (
        <ResultsView result={result} locale={i18n.language} onEditStep={setStep} />
      )}

      {showFixMessage && (
        <p className="mt-4 text-sm text-rose-600 dark:text-rose-400">
          {t("errors.fixFields")}
        </p>
      )}

      <div className="mt-6 flex items-center gap-3">
        {/* Derived from `FORM_STEPS`, like `goBack`'s own guard: the first form step has nowhere
            to go back to, and a hardcoded step id here is how the button and the handler start
            disagreeing about which step that is. */}
        {step !== FORM_STEPS[0] && (
          <Button type="button" variant="secondary" onClick={goBack}>
            {t("nav.back")}
          </Button>
        )}
        <Button
          type="button"
          className="ml-auto"
          onClick={step === "results" ? restart : () => void goNext()}
        >
          {primaryLabel}
        </Button>
      </div>
    </PageLayout>
  );
}
