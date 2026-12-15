import { describe, expect, it } from "vitest";

import { CAL_LINKS, DEFAULT_CAL_LINK, calLinkFor } from "./calLinks";
import { SUPPORTED_LANGS } from "@/lib/router/lang";

describe("calLinkFor", () => {
  it("sends Serbian to the Serbian booking page", () => {
    expect(calLinkFor("sr-Latn")).toBe(
      "https://cal.com/jovan-sutic-vejtq8/intro-razgovor",
    );
  });

  it("sends every other supported language to the English page", () => {
    for (const lang of SUPPORTED_LANGS.filter((code) => code !== "sr-Latn")) {
      expect(calLinkFor(lang), lang).toBe("https://cal.com/jovan-sutic-vejtq8/15min");
    }
  });

  // The reason the guard exists: `i18n.language` is a plain string, and an unsupported code
  // must not reach an href as `undefined`.
  it("falls back to English for an unsupported code", () => {
    expect(calLinkFor("fr")).toBe(DEFAULT_CAL_LINK);
    expect(calLinkFor("")).toBe(DEFAULT_CAL_LINK);
  });

  it("has an absolute link for every supported language", () => {
    for (const lang of SUPPORTED_LANGS) {
      expect(CAL_LINKS[lang], lang).toMatch(/^https:\/\/cal\.com\//);
    }
  });
});
