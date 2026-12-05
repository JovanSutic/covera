import { describe, expect, it } from "vitest";

import { HOME_SECTION_IDS, NAV_SECTIONS, CONTACT_EMAIL, CONTACT_MAILTO } from "./homeSections";

describe("home section registry", () => {
  // Invariant 13: the nav cannot link to a section the page does not render. This is the
  // only check that catches a renamed id, because both sides are individually well-typed.
  it("every nav target is a declared section id", () => {
    for (const section of NAV_SECTIONS) {
      expect(HOME_SECTION_IDS).toContain(section.id);
    }
  });

  it("declares no duplicate section id", () => {
    expect(new Set(HOME_SECTION_IDS).size).toBe(HOME_SECTION_IDS.length);
  });

  it("has no duplicate nav target", () => {
    const ids = NAV_SECTIONS.map((section) => section.id);

    expect(new Set(ids).size).toBe(ids.length);
  });

  // D4: these are code constants precisely so they never reach a locale file. If one is ever
  // moved into `home.json`, this test is what should be deleted deliberately, not broken.
  it("keeps the brand and contact out of the locale files", () => {
    expect(CONTACT_EMAIL).toBe("office@coveralog.com");
    expect(CONTACT_MAILTO).toBe("mailto:office@coveralog.com");
  });
});
