import { useRouteError, isRouteErrorResponse, Link } from "react-router";
import { useTranslation } from "react-i18next";
import PageLayout from "@/components/layout/PageLayout";
import Header from "@/components/Header";
import PageTitle from "@/components/PageTitle";
import { buildPath, appPaths } from "@/lib/router";
import { useSession } from "@/lib/router/AppContext";
import { withLang } from "@/lib/router/lang";

export function ErrorPage() {
  const { t, i18n } = useTranslation("general");
  const error = useRouteError();
  const { user } = useSession();

  let title = t("errorPage.unexpectedTitle");
  let subtitle = t("errorPage.unexpectedSubtitle");
  // D15: the page's rule is a SESSION question, not a status one. The router denies with
  // 403 because the guard is session-derived; 401 is the API's word for the same fact, and
  // naming both here means a backend that starts answering 401 needs no second change.
  let denied = false;

  if (isRouteErrorResponse(error)) {
    if (error.status === 404) {
      title = t("errorPage.notFoundTitle");
      subtitle = t("errorPage.notFoundSubtitle");
    } else if (error.status === 401 || error.status === 403) {
      denied = true;
      title = t("errorPage.forbiddenTitle");
      subtitle = t("errorPage.forbiddenSubtitle");
    } else if (error.status === 500) {
      title = t("errorPage.serverErrorTitle");
      subtitle = t("errorPage.serverErrorSubtitle");
    }
  } else if (error instanceof Error) {
    subtitle = error.message;
  }

  return (
    <PageLayout size="lg">
      <Header />
      <div className="py-12 text-center">
        <PageTitle title={title} subtitle={subtitle} />
        <div className="mt-6">
          {denied && user === null ? (
            <Link
              to={withLang(buildPath(appPaths.login), i18n.language)}
              className="inline-flex items-center justify-center rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-slate-800 dark:bg-slate-50 dark:text-slate-900 dark:hover:bg-slate-200"
            >
              {t("header.signIn")}
            </Link>
          ) : (
            <Link
              to={withLang(buildPath(appPaths.root), i18n.language)}
              className="inline-flex items-center justify-center rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-slate-800 dark:bg-slate-50 dark:text-slate-900 dark:hover:bg-slate-200"
            >
              {t("errorPage.backToHome")}
            </Link>
          )}
        </div>
      </div>
    </PageLayout>
  );
}