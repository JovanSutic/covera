import { useTranslation } from "react-i18next";

import CustomSelect from "@/components/formItems/Select";
import { LANGUAGE_OPTIONS, type AppLang } from "@/lib/router/lang";

interface LanguageSelectProps {
  /** The currently chosen language. */
  value: AppLang;
  /** The caller re-derives the link/message it owns. */
  onChange: (lang: AppLang) => void;
  /**
   * The `t()` key that NAMES the control. With `inline` it is the control's title
   * and accessible name; without, it is the floating label rendered in the field.
   */
  labelKey: string;
  /**
   * D4 (this plan): drop the in-field label so the control is 38px like the
   * buttons beside it, and render the label outside instead. The share cards on
   * the reservation page use this; form fields do not.
   */
  inline?: boolean;
  className?: string;
}

/**
 * D33 (pre-launch prep): the language control for the share surfaces, so the option list
 * is `LANGUAGE_OPTIONS` — the same one the Header renders — rather than a third copy.
 *
 * It is controlled and does no work of its own: the caller owns the state and re-derives the
 * URL or message from it. That is deliberate (D31): the cleaner's link and the guest's link
 * are two different recipients, so one component is used twice, with two independent pieces
 * of state, instead of one shared selection.
 *
 * The label goes through `t()` — no user-facing string is hardcoded here.
 */
export function LanguageSelect({
  value,
  onChange,
  labelKey,
  inline = false,
  className,
}: LanguageSelectProps) {
  const { t } = useTranslation("host");

  return (
    <CustomSelect
      label={t(labelKey)}
      inline={inline}
      value={value}
      onChange={(event) => onChange(event.target.value as AppLang)}
      options={LANGUAGE_OPTIONS.map((lang) => ({
        value: lang.code,
        label: lang.label,
      }))}
      containerClassName={className}
    />
  );
}
