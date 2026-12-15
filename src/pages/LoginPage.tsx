import { useTranslation } from "react-i18next";
import PageLayout from "@/components/layout/PageLayout";
import LoginForm from "@/components/forms/LoginForm";
import { BackLink } from "@/components/shared/BackLink";
import { LanguageLinks } from "@/components/shared/LanguageLinks";
import { appPaths } from "@/lib/router";

export default function LoginPage() {
  const { t } = useTranslation("general");

  return (
    <PageLayout>
      <div className="relative flex flex-col min-h-screen bg-white p-6 justify-center">
        {/* D22: the switcher sits in the corner, above the heading and out of the reading
            order of the form. `/login` renders outside the app shell, so this page has no
            Header to inherit one from. */}
        <LanguageLinks className="absolute top-4 right-4" />
        {/* Point 13: `/login` is an `outsideRoutes` entry, so it renders outside the shell
            and has no Header to inherit a brand link from — the same reason LanguageLinks
            is here (D20/D21 of pre-homepage-prep). A visitor who arrives by bookmark or
            shared URL would otherwise have no way back to `/`. */}
        <BackLink to={appPaths.root} label={t("login.backToHome")} />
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