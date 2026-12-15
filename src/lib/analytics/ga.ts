// src/lib/analytics/ga.ts
/**
 * D10/D12: Google Analytics, in one module, with two guarantees.
 *
 *  - With no `VITE_GA_MEASUREMENT_ID` it is a NO-OP: no script tag, no `window.gtag`, no
 *    dataLayer entry. The operator has no GA4 ID yet, and a feature that cannot ship until an
 *    external value exists is a feature that blocks the branch.
 *  - It never sends a page view nobody asked for. `send_page_view: false` suppresses GA4's
 *    automatic one, because this app is a client-side router: the automatic event fires once per
 *    session, and the router's own events are the only ones describing what a visitor saw (D11).
 *
 * The script is injected into the document head from here rather than written as an inline
 * snippet in `index.html` (D10). Vite's `%VITE_…%` HTML substitution was rejected: an unset
 * variable there is a build-time warning or a literal placeholder in the page, and it cannot be
 * exercised in jsdom.
 */

type GtagFn = (...args: unknown[]) => void;

/** The globals GA4 reads. Passed in, so a test never mutates the real `window`. */
export interface GtagHost {
  dataLayer?: unknown[];
  gtag?: GtagFn;
}

export interface Analytics {
  /** False when no measurement ID was configured. Every method is then a no-op. */
  readonly enabled: boolean;
  /** Injects the gtag.js script and configures the property. Idempotent. */
  init(): void;
  /** One `page_view`, for one route. */
  pageView(path: string, title: string): void;
  /** Any other event. */
  event(name: string, params?: Record<string, unknown>): void;
}

const SCRIPT_MARKER = "data-covera-ga";

/**
 * D13: a factory, so a test injects a document and a host object instead of stubbing
 * `import.meta.env` and resetting the module graph.
 *
 * `doc` is nullable because this module is imported at the app's entry point, where a non-DOM
 * environment would otherwise throw on import rather than degrade.
 */
export function createAnalytics(
  measurementId: string | undefined,
  doc: Document | null,
  host: GtagHost,
): Analytics {
  const id = (measurementId ?? "").trim();
  const enabled = id.length > 0;

  return {
    enabled,

    init(): void {
      if (!enabled || doc === null) return;

      // Idempotent: a second call — a remount, a hot reload — must not add a second script or a
      // second `config`, which would double every page view.
      if (doc.querySelector(`script[${SCRIPT_MARKER}]`) !== null) return;

      host.dataLayer = host.dataLayer ?? [];
      host.gtag = (...args: unknown[]) => {
        host.dataLayer?.push(args);
      };

      host.gtag("js", new Date());
      host.gtag("config", id, { send_page_view: false });

      const script = doc.createElement("script");
      script.async = true;
      script.src = `https://www.googletagmanager.com/gtag/js?id=${id}`;
      script.setAttribute(SCRIPT_MARKER, "true");
      doc.head.appendChild(script);
    },

    pageView(path: string, title: string): void {
      if (!enabled) return;
      host.gtag?.("event", "page_view", { page_path: path, page_title: title });
    },

    event(name: string, params: Record<string, unknown> = {}): void {
      if (!enabled) return;
      host.gtag?.("event", name, params);
    },
  };
}

/**
 * The app's analytics (D26). `VITE_GA_MEASUREMENT_ID` is optional in `vite-env.d.ts`, which is
 * what makes this expression type-check while the value may be absent.
 */
export const analytics = createAnalytics(
  import.meta.env.VITE_GA_MEASUREMENT_ID,
  typeof document === "undefined" ? null : document,
  typeof window === "undefined" ? {} : (window as GtagHost),
);
