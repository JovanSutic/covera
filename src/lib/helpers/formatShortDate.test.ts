import { describe, expect, it } from "vitest";
import { formatShortDate, formatShortDateWithYear } from "./formatShortDate";

// 2026-11-30T17:33:00Z. The assertions are on the SHAPE and on the absence of the parts
// the operator complained about, not on an exact string: the local rendering of an instant
// depends on the machine's zone, and a test that pins it would fail in another zone for a
// reason that has nothing to do with this module.
const ISO = "2026-11-30T17:33:00Z";

describe("formatShortDate", () => {
  it("carries the month and the day", () => {
    const formatted = formatShortDate(ISO, "en");

    expect(formatted).toMatch(/Nov/);
    expect(formatted).toMatch(/\d{1,2}/);
  });

  it("omits the year and the time of day, which is the whole point", () => {
    const formatted = formatShortDate(ISO, "en");

    expect(formatted).not.toMatch(/2026/);
    expect(formatted).not.toMatch(/:/);
    expect(formatted).not.toMatch(/AM|PM/i);
    expect(formatted).not.toMatch(/5:33|17:33/);
  });

  it("honours the locale it is given", () => {
    // A different locale must not produce the English render. This is the assertion that
    // catches an `undefined` locale leaking back in.
    //
    // The assertion is on the SHAPE and not on the month word, because German's own CLDR
    // abbreviation for November is "Nov" — an assertion against /Nov/ would fail on
    // correct code. German renders day-first with a trailing period ("30. Nov."), which
    // English never does ("Nov 30"), so that is the difference worth pinning.
    expect(formatShortDate(ISO, "de")).toMatch(/^\d{1,2}\./);
    expect(formatShortDate(ISO, "de")).not.toBe(formatShortDate(ISO, "en"));
  });

  it("returns the fallback for missing or unparseable input", () => {
    expect(formatShortDate(null, "en")).toBe("-");
    expect(formatShortDate(undefined, "en")).toBe("-");
    expect(formatShortDate("", "en")).toBe("-");
    expect(formatShortDate("not-a-date", "en")).toBe("-");
    expect(formatShortDate(ISO, "en", "—")).not.toBe("—");
  });
});

describe("formatShortDateWithYear", () => {
  it("adds the year for the desktop table", () => {
    const formatted = formatShortDateWithYear(ISO, "en");

    expect(formatted).toMatch(/2026/);
    expect(formatted).not.toMatch(/:/);
  });

  it("returns the fallback for unparseable input", () => {
    expect(formatShortDateWithYear("nope", "en")).toBe("-");
  });
});
