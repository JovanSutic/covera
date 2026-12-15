import { useEffect } from "react";
import { useLocation } from "react-router";

import { analytics } from "@/lib/analytics/ga";

/**
 * D11: the router's own page views.
 *
 * `init()` configures GA4 with `send_page_view: false`, so the automatic event is off and these
 * are the only page views the property records. One per route, carrying the path and the title.
 *
 * The effect runs on the FIRST render, which is the opposite of `RouteAnnouncer` — that one skips
 * the first render because announcing the page you just loaded is noise. Here the first render is
 * the session's landing page, and with GA4's own page view suppressed, skipping it would mean the
 * entry page is never counted at all.
 *
 * Renders nothing: this is behaviour, not UI.
 */
export function RouteAnalytics(): null {
  const location = useLocation();

  useEffect(() => {
    analytics.pageView(location.pathname + location.search, document.title);
  }, [location.pathname, location.search]);

  return null;
}
