import { describe, expect, it } from "vitest";

import { createAnalytics } from "./ga";
import type { GtagHost } from "./ga";

const ID = "G-TEST123";

/** A detached document. `init()` only needs `createElement`, `querySelector` and `head`. */
function fakeDoc(): Document {
  return document.implementation.createHTMLDocument("analytics-test");
}

/** The calls GA4 recorded, in order — the shape `dataLayer` has in the real page. */
function layerOf(host: GtagHost): unknown[][] {
  return (host.dataLayer ?? []) as unknown[][];
}

describe("createAnalytics", () => {
  // D12: the whole reason the feature ships before the operator has an ID.
  it("is disabled and inert with no measurement ID", () => {
    const doc = fakeDoc();
    const host: GtagHost = {};
    const ga = createAnalytics(undefined, doc, host);

    expect(ga.enabled).toBe(false);

    ga.init();
    ga.pageView("/", "Home");
    ga.event("cta_click");

    expect(doc.head.querySelector("script")).toBeNull();
    expect(host.dataLayer).toBeUndefined();
    expect(host.gtag).toBeUndefined();
  });

  // D11: left on, every SPA session is ONE page view and the router's own events are the only
  // real ones.
  it("configures with the automatic page view suppressed", () => {
    const doc = fakeDoc();
    const host: GtagHost = {};
    const ga = createAnalytics(ID, doc, host);

    ga.init();

    expect(layerOf(host)[0]).toEqual(["js", expect.any(Date)]);
    expect(layerOf(host)[1]).toEqual(["config", ID, { send_page_view: false }]);
  });

  it("is disabled for an empty or whitespace ID", () => {
    const doc = fakeDoc();

    expect(createAnalytics("", doc, {}).enabled).toBe(false);
    expect(createAnalytics("   ", doc, {}).enabled).toBe(false);
  });

  it("injects one async gtag.js script for the property", () => {
    const doc = fakeDoc();
    const ga = createAnalytics(ID, doc, {});

    ga.init();

    const scripts = doc.head.querySelectorAll("script");
    expect(scripts).toHaveLength(1);
    expect(scripts[0]?.src).toContain(`id=${ID}`);
    expect(scripts[0]?.async).toBe(true);
  });

  it("sends a page_view carrying the path and the title", () => {
    const doc = fakeDoc();
    const host: GtagHost = {};
    const ga = createAnalytics(ID, doc, host);

    ga.init();
    ga.pageView("/pricing", "Pricing");

    expect(layerOf(host).at(-1)).toEqual([
      "event",
      "page_view",
      { page_path: "/pricing", page_title: "Pricing" },
    ]);
  });

  it("sends a named event with its params", () => {
    const doc = fakeDoc();
    const host: GtagHost = {};
    const ga = createAnalytics(ID, doc, host);

    ga.init();
    ga.event("cta_click", { cta_section: "hero" });

    expect(layerOf(host).at(-1)).toEqual(["event", "cta_click", { cta_section: "hero" }]);
  });

  it("is idempotent", () => {
    const doc = fakeDoc();
    const host: GtagHost = {};
    const ga = createAnalytics(ID, doc, host);

    ga.init();
    ga.init();

    expect(doc.head.querySelectorAll("script")).toHaveLength(1);
    expect(layerOf(host).filter((call) => call[0] === "config")).toHaveLength(1);
  });

  it("survives a null document", () => {
    const ga = createAnalytics(ID, null, {});

    expect(ga.enabled).toBe(true);
    expect(() => ga.init()).not.toThrow();
  });
});
