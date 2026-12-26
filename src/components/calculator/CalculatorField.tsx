import { Controller } from "react-hook-form";
import type { Control, UseFormRegister } from "react-hook-form";
import { useTranslation } from "react-i18next";

import Input from "@/components/formItems/Input";
import Select from "@/components/formItems/Select";
import {
  FIELDS,
  fieldHelperKey,
  fieldLabelKey,
  fieldOptionKey,
  type CalculatorValues,
  type FieldKey,
} from "@/lib/calculator/fields";
import { NUMERIC_RULES } from "@/lib/calculator/schema";
import { YES_NO } from "@/lib/calculator/types";
import type { SelectOption } from "@/types/component.types";

interface CalculatorFieldProps {
  readonly name: FieldKey;
  readonly register: UseFormRegister<CalculatorValues>;
  readonly control: Control<CalculatorValues>;
  /** An i18n KEY, straight from `errors[name]?.message`. */
  readonly error?: string;
}

/**
 * D34: the ONE place a field's label, helper and error are rendered. The three step components
 * never render a raw label or reach for a `t()` path of their own, so prep §3's "helper text
 * shown under input" is got right once instead of three times that drift apart.
 *
 * The shape is `CreateAssetForm.tsx`'s, unchanged: `Input` for numbers, `Select` through
 * `Controller` for enums, and the error handed to the control that owns its own styling rather
 * than rendered a second time here — one message per field, or `getByText` would find two.
 *
 * No user-facing string is written here: the label, the helper, every option and the error are
 * all `t()` of a key. The `%` in the affix is punctuation, not copy.
 */
export function CalculatorField({
  name,
  register,
  control,
  error,
}: CalculatorFieldProps): React.JSX.Element {
  const { t } = useTranslation("calculator");
  const spec = FIELDS[name];
  const numeric = spec.kind === "number" || spec.kind === "percent";
  const label = t(fieldLabelKey(name));
  const errorText = error ? t(error) : undefined;

  // D31: the bounds reach the browser so it can help, but they are copied from the schema's own
  // table — nothing here is the authority, and nothing reads a bound back out of the DOM.
  const rule = NUMERIC_RULES.find((entry) => entry.key === name);

  const options: SelectOption[] = [
    { value: "", label: t("enum.unset") },
    ...(spec.kind === "yesNo" ? YES_NO : (spec.options ?? [])).map((value) => ({
      value,
      label: t(fieldOptionKey(name, value)),
    })),
  ];

  return (
    <div className="w-full">
      {numeric ? (
        <div className={spec.kind === "percent" ? "relative" : undefined}>
          <Input
            label={label}
            type="number"
            inputMode="decimal"
            step="any"
            min={rule?.min}
            max={rule?.max}
            error={errorText}
            className={spec.kind === "percent" ? "pr-10" : undefined}
            {...register(name)}
          />
          {spec.kind === "percent" && (
            <span className="pointer-events-none absolute right-3 top-7 -translate-y-1/2 text-sm text-gray-500">
              %
            </span>
          )}
        </div>
      ) : (
        <Controller
          name={name}
          control={control}
          render={({ field }) => (
            <Select
              label={label}
              options={options}
              error={errorText}
              value={field.value}
              onChange={field.onChange}
              ref={field.ref}
            />
          )}
        />
      )}

      {/* prep §3 puts the helper "under input": always visible, never a tooltip. */}
      <p className="mt-1 text-xs text-gray-500">{t(fieldHelperKey(name))}</p>
    </div>
  );
}
