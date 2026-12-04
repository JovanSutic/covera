import i18next from "i18next";
import { useEffect, useState } from "react";

import type { AppLang } from "@/lib/router/lang";

/**
 * D1/D2: the language to hand `t()`, or `undefined` until its bundle is there.
 *
 * `i18next` honours a per-call `lng`, but only if it HOLDS that language: the
 * share surfaces pass `lng` into `getFixedT(null, "host")`, whose `null`
 * language means `react-i18next`'s readiness check asks about the current UI
 * language, never the requested one. So a guest message set to German on an
 * English page renders the English fallback while its link gets `?lang=de` —
 * the text and the URL disagree (invariant 9).
 *
 * This returns `lng` once its bundle is loaded and `undefined` until then, which
 * is what the caller wants: `lng: undefined` falls back to the instance's
 * language — today's behaviour, and the correct text while nothing better is
 * available — and the state change from `undefined` to `lng` is the re-render
 * that repaints the message in the chosen language.
 *
 * It reads the singleton directly rather than `useTranslation()`, deliberately:
 * `useTranslation()` registers a namespace, and a bare call would register
 * `translation`, a namespace this app does not have — one 404 per render in
 * production, for an instance handle.
 *
 * D3: shared by every guest-message surface, so the reservation page's section
 * and the reservations table's popover cannot disagree about the same message.
 */
export function useLoadedLanguage(lng: AppLang): AppLang | undefined {
  const [loadedLng, setLoadedLng] = useState<string | null>(() =>
    isLanguageLoaded(lng) ? lng : null,
  );

  useEffect(() => {
    if (loadedLng === lng) return;

    // A suite that never imported `src/i18n.tsx` (every component test) has an
    // UNINITIALIZED instance, and `loadLanguages` on one of those is a request
    // to nowhere. Assuming the bundle is there keeps the message rendered,
    // which is strictly better than blanking it — and it keeps the tests
    // offline and deterministic.
    if (typeof i18next.loadLanguages !== "function" || !i18next.isInitialized) {
      setLoadedLng(lng);
      return;
    }

    let cancelled = false;

    const settle = () => {
      if (!cancelled) setLoadedLng(lng);
    };

    // A FAILED load settles too: the fallback text is the correct thing to show
    // when the chosen language cannot be fetched, and leaving the message in a
    // permanently-unloaded state would be worse than an untranslated one.
    void Promise.resolve(i18next.loadLanguages(lng)).then(settle, settle);

    return () => {
      cancelled = true;
    };
  }, [lng, loadedLng]);

  return loadedLng === lng ? lng : undefined;
}

/**
 * Whether i18next already holds ANY bundle for this language.
 *
 * `store.data` is the instance's own resource map, keyed by language then
 * namespace. Reading it is how the FIRST render can answer without registering
 * a namespace to ask `hasLoadedNamespace` about — the app has four namespaces
 * and this needs none of them by name (D2: this hook takes a language, not a
 * namespace).
 */
function isLanguageLoaded(lng: string): boolean {
  const bundles = (i18next as { store?: { data?: Record<string, unknown> } }).store
    ?.data;

  return Boolean(bundles?.[lng]);
}