import { useEffect, useState } from "react";

/**
 * D2: Tailwind's `md` is `min-width: 768px`, so "mobile" is everything below it. This is
 * the same breakpoint the card list this table replaces used (`md:hidden`), and the string
 * is exported so a caller can keep a `md:` class and this query from drifting apart.
 */
export const MOBILE_MEDIA_QUERY = "(max-width: 767px)";

/**
 * D1: whether the viewport is below `md`. Returns a boolean, not a CSS class, because the
 * caller branches on it (column set, date format, row tint) rather than only styling with it.
 *
 * D3: `window.matchMedia` is absent in jsdom (verified against jsdom 26.1.0), so it is
 * guarded and the answer is `false` — desktop — rather than a throw. Desktop is the safe
 * default: the full table, not a truncated one.
 */
export function useIsMobile(): boolean {
  const [isMobile, setIsMobile] = useState<boolean>(() => {
    if (typeof window === "undefined" || !window.matchMedia) return false;
    return window.matchMedia(MOBILE_MEDIA_QUERY).matches;
  });

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;

    const mql = window.matchMedia(MOBILE_MEDIA_QUERY);
    const onChange = (event: MediaQueryListEvent) => setIsMobile(event.matches);

    // Re-sync on mount: the viewport may have crossed the breakpoint between the initial
    // state read and this effect.
    setIsMobile(mql.matches);
    mql.addEventListener("change", onChange);
    return () => mql.removeEventListener("change", onChange);
  }, []);

  return isMobile;
}
