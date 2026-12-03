import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslation } from "react-i18next";
import Input from "@/components/formItems/Input";
import Button from "@/components/formItems/Button";
import { AccessLink } from "@/components/router/AccessLink";
import { supabase } from "@/lib/supabase";
import { useSupabaseTask } from "@/hooks/supabase";
import { appPaths } from "@/lib/router";
import { withLang } from "@/lib/router/lang";
import { absoluteUrl } from "@/lib/helpers/absoluteUrl";
import {
  forgotPasswordSchema,
  RECOVERY_CALLBACK_PATH,
} from "@/lib/validations/recovery";
import type { ForgotPasswordValues } from "@/lib/validations/recovery";

export default function ForgotPasswordForm() {
  const { t, i18n } = useTranslation("general");
  const [isSent, setIsSent] = useState(false);
  const [hasError, setHasError] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordValues>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: {
      email: "",
    },
  });

  const { execute, isLoading } = useSupabaseTask();

  const onSubmit = async (formData: ForgotPasswordValues) => {
    setHasError(false);

    const absoluteCallback = absoluteUrl(
      withLang(RECOVERY_CALLBACK_PATH, i18n.language),
      window.location.origin,
    );

    const data = await execute(
      () =>
        supabase.auth.resetPasswordForEmail(formData.email, {
          redirectTo: absoluteCallback,
        }),
      { showToast: false },
    );

    // `execute` resolves to `null` on any error and to `{}` on success, so the
    // presence of a value is what tells the two apart — see useSupabaseTask.
    if (data) {
      setIsSent(true);
    } else {
      setHasError(true);
    }
  };

  if (isSent) {
    return (
      <div className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold tracking-tight text-gray-900">
          {t("forgotPasswordForm.sent.title")}
        </h2>
        <p className="text-sm text-gray-500">
          {t("forgotPasswordForm.sent.description")}
        </p>
        <AccessLink
          to={appPaths.login}
          className="text-sm font-medium text-blue-600 hover:text-blue-700 dark:text-blue-400"
        >
          {t("forgotPasswordForm.backToLogin")}
        </AccessLink>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-gray-500">
        {t("forgotPasswordForm.description")}
      </p>

      {hasError && (
        <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-sm text-rose-700">
          {t("forgotPasswordForm.error")}
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
        <div className="flex flex-col gap-3">
          <Input
            label={t("forgotPasswordForm.labels.email")}
            type="email"
            autoComplete="email"
            error={errors.email?.message ? t(errors.email.message) : undefined}
            {...register("email")}
          />
        </div>

        <Button
          type="submit"
          className="w-full py-3 mt-2"
          isLoading={isLoading}
          disabled={isSubmitting || isLoading}
        >
          {isSubmitting || isLoading
            ? t("forgotPasswordForm.button.submitting")
            : t("forgotPasswordForm.button.submit")}
        </Button>
      </form>

      <AccessLink
        to={appPaths.login}
        className="text-sm font-medium text-blue-600 hover:text-blue-700 dark:text-blue-400"
      >
        {t("forgotPasswordForm.backToLogin")}
      </AccessLink>
    </div>
  );
}