/**
 * D3: EUR only, and the ONLY module in the calculator that turns a number into a display string
 * (D13). Everything upstream returns numbers or i18n keys, which is what lets a translator move a
 * figure without touching arithmetic.
 *
 * The locale is always passed IN, never read from i18next here: this module stays pure, its tests
 * pin one locale at a time, and the caller (`ResultsView`) is the only place that knows which
 * language the visitor is reading.
 */
export const CURRENCY = "EUR";

function money(locale: string, value: number, maximumFractionDigits: number): string {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: CURRENCY,
    maximumFractionDigits,
  }).format(value);
}

/** Whole euros. `1837.5` renders as `€1,838` in `en` and `1.838 €` in `de`. */
export function formatMoney(locale: string, value: number): string {
  return money(locale, value, 0);
}

/** Euros per square metre, where the decimals are the point. */
export function formatMoneyPerM2(locale: string, value: number): string {
  return money(locale, value, 2);
}

/** A ratio as a percentage: `0.2649` renders as `26.5%`. */
export function formatPercent(locale: string, ratio: number): string {
  return new Intl.NumberFormat(locale, {
    style: "percent",
    maximumFractionDigits: 1,
  }).format(ratio);
}

/** A plain number, one decimal at most: the turnover count, mainly. */
export function formatCount(locale: string, value: number): string {
  return new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(value);
}
