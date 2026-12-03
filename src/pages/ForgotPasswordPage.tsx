import { useTranslation } from "react-i18next";
import PageLayout from "@/components/layout/PageLayout";
import ForgotPasswordForm from "@/components/forms/ForgotPasswordForm";

export default function ForgotPasswordPage() {
  const { t } = useTranslation("general");

  return (
    <PageLayout>
      <div className="flex flex-col min-h-screen bg-white p-6 justify-center">
        <div className="mb-6">
          <h1 className="text-2xl font-semibold tracking-tight text-gray-900">
            {t("login.forgot.title")}
          </h1>
        </div>

        <ForgotPasswordForm />
      </div>
    </PageLayout>
  );
}