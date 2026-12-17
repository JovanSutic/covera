import { describe, expect, it } from "vitest";
import {
  FLAG_WINDOW_MS,
  flagWindowDeadline,
  isFlagWindowOpen,
} from "./flagWindow";

const CHECK_IN = "2026-12-01T15:00:00.000Z";
const checkIn = new Date(CHECK_IN).getTime();

const booked = { checkInDatetime: CHECK_IN, alternativeCheckInDatetime: null };

describe("flagWindowDeadline", () => {
  it("is six hours after the effective check-in", () => {
    expect(FLAG_WINDOW_MS).toBe(6 * 60 * 60 * 1000);
    expect(flagWindowDeadline(booked)).toBe(checkIn + FLAG_WINDOW_MS);
  });

  it("prefers a usable alternative check-in", () => {
    const alternative = "2026-12-02T15:00:00.000Z";

    expect(
      flagWindowDeadline({
        checkInDatetime: CHECK_IN,
        alternativeCheckInDatetime: alternative,
      }),
    ).toBe(new Date(alternative).getTime() + FLAG_WINDOW_MS);
  });

  it("falls back to the booked check-in when the alternative is unusable", () => {
    expect(
      flagWindowDeadline({
        checkInDatetime: CHECK_IN,
        alternativeCheckInDatetime: "not a date",
      }),
    ).toBe(checkIn + FLAG_WINDOW_MS);
  });

  it("is null when neither date can be read", () => {
    expect(
      flagWindowDeadline({
        checkInDatetime: null,
        alternativeCheckInDatetime: null,
      }),
    ).toBeNull();
    expect(
      flagWindowDeadline({
        checkInDatetime: "nope",
        alternativeCheckInDatetime: "",
      }),
    ).toBeNull();
  });
});

describe("isFlagWindowOpen", () => {
  it("is open from check-in up to and including the deadline", () => {
    expect(isFlagWindowOpen(booked, checkIn)).toBe(true);
    expect(isFlagWindowOpen(booked, checkIn + FLAG_WINDOW_MS)).toBe(true);
  });

  it("is closed one millisecond past the deadline", () => {
    expect(isFlagWindowOpen(booked, checkIn + FLAG_WINDOW_MS + 1)).toBe(false);
  });

  it("is closed when the stay's dates cannot be read, or there is no stay", () => {
    expect(
      isFlagWindowOpen(
        { checkInDatetime: null, alternativeCheckInDatetime: null },
        checkIn,
      ),
    ).toBe(false);
    expect(isFlagWindowOpen(null, checkIn)).toBe(false);
    expect(isFlagWindowOpen(undefined, checkIn)).toBe(false);
  });
});
