import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";

import { SectionCard } from "@/components/shared/SectionCard";
import { StatusCallout } from "@/components/shared/StatusCallout";
import { evaluateBenchmark } from "@/lib/calculator/benchmark";
import { fieldLabelKey } from "@/lib/calculator/fields";
import {
  formatCount,
  formatMoney,
  formatMoneyPerM2,
  formatPercent,
} from "@/lib/calculator/format";
import { monthsOfNet } from "@/lib/calculator/exposure";
import type { CalculatorResult } from "@/lib/calculator/result";
import { FORM_STEPS, type FormStepId, type Party } from "@/lib/calculator/types";
import { buildVerdicts } from "@/lib/calculator/verdicts";
import { withLang } from "@/lib/router/lang";
import { buildPath, appPaths } from "@/lib/router/paths";

interface ResultsViewProps {
  readonly result: CalculatorResult;
  /** `i18n.language`, threaded through to `Intl` (D3) — `format.ts` never guesses. */
  readonly locale: string;
  readonly onEditStep: (step: FormStepId) => void;
}

/**
 * D13: a decision's params are NUMBERS the engine computed. The copy owns the sentence and
 * `format.ts` owns the number, so every param name is mapped to the formatter its name implies —
 * `amount`, `surplus`, `cost`, `benefit`, `income`, `net` and `value` are money, `percent` is a
 * 0–1 ratio, and anything unrecognised falls back to a plain count. A new decision then needs no
 * new code here, and no raw `451.968` can reach a visitor's screen.
 */
const PARAM_FORMATTERS: Record<string, (locale: string, value: number) => string> = {
  amount: formatMoney,
  surplus: formatMoney,
  cost: formatMoney,
  benefit: formatMoney,
  income: formatMoney,
  costs: formatMoney,
  net: formatMoney,
  value: formatMoney,
  percent: formatPercent,
};

function formatParams(
  locale: string,
  params: Readonly<Record<string, number>>,
): Record<string, string> {
  return Object.fromEntries(
    Object.entries(params).map(([name, value]) => [
      name,
      (PARAM_FORMATTERS[name] ?? formatCount)(locale, value),
    ]),
  );
}

/** The edit affordances, one per form step, in `FORM_STEPS` order (D30, prep §4). */
const EDIT_STEPS: readonly { readonly id: FormStepId; readonly labelKey: string }[] =
  FORM_STEPS.map((id) => ({ id, labelKey: `steps.${id}` }));

/** The party who is NOT filling the form in, whose month the results also report. */
function otherRole(role: Party): Party {
  return role === "owner" ? "operator" : "owner";
}

/**
 * Step 5: the results (prep §4).
 *
 * **Every figure comes from `result`, `verdicts` or `benchmark`** — there is no `+` and no `*` in
 * this file, because a second place the model exists is a second place it can disagree with the
 * engine (invariant: no arithmetic in a surface). The risk assessment, the per-role P&Ls, the
 * hidden-time estimate and the exposure flags are all computed in `computeResult`; the two
 * derivations that are presentation-only — the verdict copy and the peer band — happen once, in
 * one `useMemo`.
 *
 * The results answer a different question for each role, which is why the role card leads. A host
 * is shown what the unit makes and what it costs them, plus the hours nobody pays for. An operator
 * is shown what the fee is worth and which lines eat into it — and the exposure section, which for
 * an operator is about empty nights rather than broken televisions.
 *
 * The three callouts always render, all three — the two empty ones say so in words (`success.none`,
 * `warning.none`) rather than disappearing, and `benchmark.percentile === null` is a third branch
 * rather than an edge case (D14, D16).
 */
export function ResultsView({
  result,
  locale,
  onEditStep,
}: ResultsViewProps): React.JSX.Element {
  const { t } = useTranslation("calculator");

  const { verdicts, benchmark } = useMemo(
    () => ({
      verdicts: buildVerdicts(result, result.risk),
      benchmark: evaluateBenchmark(result.revenue.areaSqm, result.netPerM2Monthly),
    }),
    [result],
  );

  const role = result.profile.role;
  const other = otherRole(role);
  const otherPnl = result.pnl[other];

  // D16: the engine's percentile is a level on 0–100, and `formatPercent` takes a RATIO — the
  // `/100` is that unit conversion and nothing else. With no peers there is no rank to show, so the
  // metric names the peer GROUP instead, which is the honest reading of an empty comparison.
  const peerValue =
    benchmark.percentile === null
      ? t(`results.benchmark.band.${benchmark.bandId}`)
      : formatPercent(locale, benchmark.percentile / 100);

  const metrics: readonly { readonly labelKey: string; readonly value: string }[] = [
    {
      labelKey: "results.metrics.grossMonthly",
      value: formatMoney(locale, result.revenue.grossMonthly),
    },
    {
      labelKey: "results.metrics.totalCostsMonthly",
      value: formatMoney(locale, result.costs.totalMonthly),
    },
    { labelKey: "results.metrics.netMonthly", value: formatMoney(locale, result.netMonthly) },
    { labelKey: "results.metrics.netAnnual", value: formatMoney(locale, result.netAnnual) },
    { labelKey: "results.metrics.marginPct", value: formatPercent(locale, result.netMarginPct) },
    {
      labelKey: "results.metrics.riskAdjustedAnnual",
      value: formatMoney(locale, result.adjusted.annual),
    },
    {
      labelKey: "results.metrics.netPerM2",
      value: formatMoneyPerM2(locale, result.netPerM2Monthly),
    },
    { labelKey: "results.metrics.turnovers", value: formatCount(locale, result.turnovers.value) },
    { labelKey: "results.metrics.peerPercentile", value: peerValue },
  ];

  // The visitor's own month: income, the costs they actually carry, and what is left.
  const roleRows: readonly { readonly labelKey: string; readonly value: string }[] = [
    {
      labelKey: "results.role.income",
      value: formatMoney(locale, result.yourPnl.incomeMonthly),
    },
    {
      labelKey: "results.role.costs",
      value: formatMoney(locale, result.yourPnl.costsMonthly),
    },
    { labelKey: "results.role.net", value: formatMoney(locale, result.yourPnl.netMonthly) },
    { labelKey: "results.role.margin", value: formatPercent(locale, result.yourPnl.marginPct) },
  ];

  // D19: `computeRevenue`/`computeCosts` emit their lines in `breakdownKeys` order, so the
  // breakdown and the form read identically. Only a key with a computed AMOUNT has a line — the
  // raw inputs (`area_sqm`, the rate bounds, the occupancy) are not money and are not rows.
  const sections: readonly {
    readonly id: "revenue" | "costs";
    readonly labelKey: string;
    readonly quickTotalApplied: boolean;
    readonly lines: CalculatorResult["revenue"]["lines"];
  }[] = [
    {
      id: "revenue",
      labelKey: "section.revenue",
      quickTotalApplied: result.revenue.quickTotalApplied,
      lines: result.revenue.lines,
    },
    {
      id: "costs",
      labelKey: "section.costs",
      quickTotalApplied: result.costs.quickTotalApplied,
      lines: result.costs.lines,
    },
  ];

  // One event, not a year's worth of small ones: the month it happens, it takes this much at once.
  const worstCaseMonths = monthsOfNet(result.exposure.worstCaseIncident, result.yourPnl.netMonthly);

  return (
    <div className="flex flex-col gap-5">
      <SectionCard title={t("results.title")}>
        <dl className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-4">
          {metrics.map((metric) => (
            <div key={metric.labelKey}>
              <dt className="text-xs text-gray-500 dark:text-gray-400">{t(metric.labelKey)}</dt>
              <dd className="mt-0.5 text-sm font-semibold text-gray-900 tabular-nums dark:text-white">
                {metric.value}
              </dd>
            </div>
          ))}
        </dl>

        <div className="mt-6 border-t border-gray-100 pt-4 dark:border-gray-800">
          <h3 className="text-sm font-semibold text-gray-900 dark:text-white">
            {t("results.breakdown.title")}
          </h3>

          {/* D8: the badge is explained once, above the rows that carry it. */}
          {result.usedDefaults.length > 0 && (
            <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
              {t("results.defaultsUsed")}
            </p>
          )}

          {sections.map((section) => (
            <div key={section.id} className="mt-4">
              <h4 className="text-xs font-semibold tracking-wide text-gray-500 uppercase dark:text-gray-400">
                {t(section.labelKey)}
              </h4>

              {/* D7: a quick total was used, so the rows below are the defaults it replaced —
                  say which, rather than showing figures that disagree with the total. */}
              {section.quickTotalApplied ? (
                <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">
                  {t("results.quickApplied")}
                </p>
              ) : (
                <ul className="mt-1 divide-y divide-gray-100 dark:divide-gray-800">
                  {section.lines.map((line) => (
                    <li
                      key={line.key}
                      className="flex items-center justify-between gap-4 py-1.5"
                    >
                      <span className="text-sm text-gray-700 dark:text-gray-300">
                        {t(fieldLabelKey(line.key))}
                        {line.origin === "defaulted" && (
                          <span className="ml-2 inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800 dark:border-amber-900/40 dark:bg-amber-950/40 dark:text-amber-300">
                            {t("results.defaultBadge")}
                          </span>
                        )}
                      </span>
                      <span className="text-sm font-medium text-gray-900 tabular-nums dark:text-white">
                        {formatMoney(locale, line.amount)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </div>
      </SectionCard>

      {/* The role card: the same apartment read as the visitor's own business, then as the other
          party's — because a fee that looks thin to an operator is a cost the host would like
          lowered, and both are looking at one set of numbers. */}
      <SectionCard title={t("results.role.title")}>
        <p className="text-sm text-gray-700 dark:text-gray-300">
          {t(`results.role.note.${role}`)}
        </p>

        <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-4">
          {roleRows.map((row) => (
            <div key={row.labelKey}>
              <dt className="text-xs text-gray-500 dark:text-gray-400">{t(row.labelKey)}</dt>
              <dd className="mt-0.5 text-sm font-semibold text-gray-900 tabular-nums dark:text-white">
                {row.value}
              </dd>
            </div>
          ))}
        </dl>

        <div className="mt-4 border-t border-gray-100 pt-3 dark:border-gray-800">
          <h3 className="text-xs font-semibold tracking-wide text-gray-500 uppercase dark:text-gray-400">
            {t(`results.role.otherTitle.${other}`)}
          </h3>
          <p className="mt-1 text-sm text-gray-700 dark:text-gray-300">
            {t("results.role.otherBody", {
              income: formatMoney(locale, otherPnl.incomeMonthly),
              costs: formatMoney(locale, otherPnl.costsMonthly),
              net: formatMoney(locale, otherPnl.netMonthly),
            })}
          </p>
        </div>
      </SectionCard>

      {/* Hidden costs are a HOST's, and only a host's: an operator's hours are what the management
          fee pays for, so counting them here would charge the same work twice. */}
      {result.hidden.applies && (
        <SectionCard title={t("results.hidden.title")}>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
            <div>
              <dt className="text-xs text-gray-500 dark:text-gray-400">
                {t("results.hidden.hours")}
              </dt>
              <dd className="mt-0.5 text-sm font-semibold text-gray-900 tabular-nums dark:text-white">
                {formatCount(locale, result.hidden.hoursMonthly)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-gray-500 dark:text-gray-400">
                {t("results.hidden.value")}
              </dt>
              <dd className="mt-0.5 text-sm font-semibold text-gray-900 tabular-nums dark:text-white">
                {formatMoney(locale, result.hidden.valueMonthly)}
              </dd>
            </div>
          </dl>
          <p className="mt-3 text-sm text-gray-700 dark:text-gray-300">
            {t("results.hidden.body", {
              hours: formatCount(locale, result.hidden.hoursMonthly),
              value: formatMoney(locale, result.hidden.valueAnnual),
            })}
          </p>
        </SectionCard>
      )}

      <SectionCard title={t("results.exposure.title")}>
        <p className="text-sm text-gray-700 dark:text-gray-300">
          {t("results.exposure.worstCase", {
            amount: formatMoney(locale, result.exposure.worstCaseIncident),
          })}
        </p>
        {result.yourPnl.netMonthly > 0 && (
          <p className="mt-1 text-sm text-gray-700 dark:text-gray-300">
            {t("results.exposure.worstCaseMonths", {
              months: formatCount(locale, worstCaseMonths),
            })}
          </p>
        )}

        {result.exposure.flags.length > 0 ? (
          <ul className="mt-4 flex flex-col gap-3">
            {result.exposure.flags.map((flag) => (
              <li
                key={flag.key}
                className={
                  flag.severity === "high"
                    ? "rounded-lg border border-rose-200 bg-rose-50/60 p-3 dark:border-rose-900/40 dark:bg-rose-950/20"
                    : "rounded-lg border border-amber-200 bg-amber-50/60 p-3 dark:border-amber-900/40 dark:bg-amber-950/20"
                }
              >
                <h3 className="text-sm font-semibold text-gray-900 dark:text-white">
                  {t(`exposure.${flag.key}.title`)}
                </h3>
                <p className="mt-1 text-sm text-gray-700 dark:text-gray-300">
                  {t(
                    `exposure.${flag.key}.body`,
                    formatParams(locale, { amount: flag.amount }),
                  )}
                </p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-sm text-gray-700 dark:text-gray-300">
            {t("results.exposure.none")}
          </p>
        )}
      </SectionCard>

      {/* The trade the visitor is being offered: what each gap costs to close, and what closing it
          is worth. Both figures come from the same model that produced the exposure above. */}
      {result.advice.length > 0 && (
        <SectionCard title={t("results.advice.title")}>
          <p className="text-sm text-gray-700 dark:text-gray-300">{t("results.advice.intro")}</p>
          <ul className="mt-3 list-disc space-y-2 pl-5">
            {result.advice.map((item) => (
              <li key={item.key} className="text-sm text-gray-700 dark:text-gray-300">
                {t(`advice.${item.key}`, formatParams(locale, item.params))}
              </li>
            ))}
          </ul>
        </SectionCard>
      )}

      <SectionCard title={t("results.benchmark.title")}>
        {benchmark.percentile === null ? (
          // D16: with no peers a rank is not available, so the visitor gets the reference range and
          // never a percentile. This is the ONLY branch v1 can reach — see `manual-pass.md`.
          <p className="text-sm text-gray-700 dark:text-gray-300">
            {t("results.benchmark.reference")}
          </p>
        ) : (
          <p className="text-sm text-gray-700 dark:text-gray-300">
            {/* The same 0–100 → ratio conversion as the metric row above, for the same reason. */}
            {t("results.benchmark.body", {
              percentile: formatPercent(locale, benchmark.percentile / 100),
            })}
          </p>
        )}
      </SectionCard>

      <StatusCallout variant="success" title={t("callout.success.title")}>
        <p>{t("callout.success.subtitle")}</p>
        {verdicts.success.length > 0 ? (
          <ul className="mt-2 list-disc space-y-1 pl-5">
            {verdicts.success.map((decision) => (
              <li key={decision.key}>
                {t(decision.key, formatParams(locale, decision.params))}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2">{t("success.none")}</p>
        )}
      </StatusCallout>

      <StatusCallout variant="warning" title={t("callout.warning.title")}>
        <p>{t("callout.warning.subtitle")}</p>
        {verdicts.warning.length > 0 ? (
          <ul className="mt-2 list-disc space-y-1 pl-5">
            {verdicts.warning.map((decision) => (
              <li key={decision.key}>
                {t(decision.key, formatParams(locale, decision.params))}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2">{t("warning.none")}</p>
        )}
      </StatusCallout>

      {/* D32: the transition is INSIDE the alert box — one block, no form and no email field — and
          it appears only when the documentation gap is real (D14's `showDocumentationCta`). */}
      <StatusCallout variant="alert" title={t("callout.alert.title")}>
        <p>{t("callout.alert.subtitle")}</p>
        <p className="mt-2 font-medium">
          {t(verdicts.alert.key, formatParams(locale, verdicts.alert.params))}
        </p>

        {verdicts.showDocumentationCta && (
          <div className="mt-3 rounded-lg border border-rose-200/70 bg-white/70 p-3 dark:border-rose-900/40 dark:bg-gray-900/40">
            <h3 className="text-sm font-semibold">{t("cta.documentation.title")}</h3>
            <p className="mt-1 text-xs leading-relaxed">{t("cta.documentation.body")}</p>
            <Link
              to={withLang(`${buildPath(appPaths.root)}#start`, locale)}
              className="mt-2 inline-block text-xs font-medium underline underline-offset-2"
            >
              {t("cta.documentation.link")}
            </Link>
          </div>
        )}
      </StatusCallout>

      <div className="flex flex-wrap items-center gap-3">
        {EDIT_STEPS.map((entry) => (
          <button
            key={entry.id}
            type="button"
            onClick={() => onEditStep(entry.id)}
            className="cursor-pointer rounded-lg border border-gray-200 px-3 py-1.5 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50 dark:border-gray-800 dark:text-gray-300 dark:hover:bg-gray-800/60"
          >
            {t("results.editStep", { step: t(entry.labelKey) })}
          </button>
        ))}
      </div>
    </div>
  );
}
