import { useTranslation } from "react-i18next";
import PageLayout from "@/components/layout/PageLayout";
import LoginForm from "@/components/forms/LoginForm";
import { LanguageLinks } from "@/components/shared/LanguageLinks";

export default function LoginPage() {
  const { t } = useTranslation("general");

  return (
    <PageLayout>
      <div className="relative flex flex-col min-h-screen bg-white p-6 justify-center">
        {/* D22: the switcher sits in the corner, above the heading and out of the reading
            order of the form. `/login` renders outside the app shell, so this page has no
            Header to inherit one from. */}
        <LanguageLinks className="absolute top-4 right-4" />
        <div className="mb-6">
          <h1 className="text-2xl font-semibold tracking-tight text-gray-900">
            {t("login.welcome")}
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            {t("login.subtitle")}
          </p>
        </div>

        <LoginForm />
      </div>
    </PageLayout>
  );
}