import { describe, expect, it } from "vitest";
import {
  latestAlternativeTimeOfDay,
  validateAlternativeTimes,
  fromDatetimeLocalValue,
  isAfterDatetime,
  isFutureDatetime,
  latestAlternativeLocalValue,
  toDatetimeLocalValue,
} from "./reservationDates";

const FUTURE = "2099-01-01T10:00";
const FUTURE_LATER = "2099-01-05T10:00";

/** Booked time chosen so the pre-existing fixtures stay legal. */
const BOOKED_IN = "2099-01-01T04:00";

// A fixed "now" so the future rule is deterministic. The booked stay is 30 Nov 2026.
const NOW = new Date("2026-11-29T10:00:00").getTime();
const BOOKED = {
  checkInDatetime: new Date("2026-11-30T15:00:00").toISOString(),
  checkOutDatetime: new Date("2026-12-02T11:00:00").toISOString(),
};

const compose = (date: string, time: string) =>
  time ? new Date(`${date}T${time}:00`).toISOString() : null;

const check = (
  times: { alternativeCheckInTime: string; alternativeCheckOutTime: string },
  dates = { in: "2026-11-30", out: "2026-12-02" },
) =>
  validateAlternativeTimes(
    times,
    {
      alternativeCheckInDatetime: compose(dates.in, times.alternativeCheckInTime),
      alternativeCheckOutDatetime: compose(dates.out, times.alternativeCheckOutTime),
    },
    BOOKED,
    NOW,
  );

describe("validateAlternativeTimes", () => {
  it("accepts both fields empty — recording no alternative is legal", () => {
    expect(check({ alternativeCheckInTime: "", alternativeCheckOutTime: "" })).toBeNull();
  });

  it("accepts a lone check-in and a lone check-out", () => {
    expect(check({ alternativeCheckInTime: "16:00", alternativeCheckOutTime: "" })).toBeNull();
    expect(check({ alternativeCheckInTime: "", alternativeCheckOutTime: "12:00" })).toBeNull();
  });

  it("accepts a complete, ordered, in-window pair", () => {
    expect(check({ alternativeCheckInTime: "16:00", alternativeCheckOutTime: "12:00" })).toBeNull();
  });

  it("D6: refuses a check-in more than 8 hours after the booked check-in", () => {
    // Booked 15:00 on the 30th, so the cap is 23:00 the same day. Composing with the
    // 30th keeps the instant inside the day — 23:59 is past the cap.
    expect(check({ alternativeCheckInTime: "23:59", alternativeCheckOutTime: "" })).toBe(
      "altCheckInTooLate",
    );
  });

  it("D6: refuses a check-out more than 8 hours after the booked check-out", () => {
    // Booked 11:00 on the 2nd, so the cap is 19:00. 20:00 is past it.
    expect(check({ alternativeCheckInTime: "", alternativeCheckOutTime: "20:00" })).toBe(
      "altCheckOutTooLate",
    );
  });

  it("refuses a pair whose composed instants invert", () => {
    // Both instants sit inside their own 8h cap, so the ordering rule is the first one
    // that can fire: the check-in moves to 14:00 and the check-out to 12:00 on the SAME
    // booked day, which is backwards.
    expect(
      check({ alternativeCheckInTime: "14:00", alternativeCheckOutTime: "12:00" }, { in: "2026-11-30", out: "2026-11-30" }),
    ).toBe("altCheckOutAfterAltCheckIn");
  });

  it("treats an uncomposable time as a field failure, not a pass", () => {
    // An unparseable date is not "future": it must fail, the same rule isFutureDatetime
    // enforces for the helpers this module already had.
    expect(
      validateAlternativeTimes(
        { alternativeCheckInTime: "16:00", alternativeCheckOutTime: "" },
        { alternativeCheckInDatetime: null, alternativeCheckOutDatetime: null },
        BOOKED,
        NOW,
      ),
    ).toBe("altCheckInFuture");
  });
});

describe("latestAlternativeTimeOfDay", () => {
  it("returns the HH:MM of the cap, for the input's max attribute", () => {
    const max = latestAlternativeTimeOfDay(BOOKED.checkInDatetime);

    expect(max).toMatch(/^\d{2}:\d{2}$/);
    // 15:00 booked + 8h = 23:00 local, whatever the machine's zone.
    expect(max).toBe("23:00");
  });

  it("returns null when there is no usable baseline", () => {
    expect(latestAlternativeTimeOfDay(null)).toBeNull();
    expect(latestAlternativeTimeOfDay("not-a-date")).toBeNull();
  });
});

describe("the two datetime predicates", () => {
  it("isFutureDatetime rejects an unparseable value rather than passing it", () => {
    const now = Date.now();

    expect(isFutureDatetime("2099-01-01T10:00", now)).toBe(true);
    expect(isFutureDatetime("2020-01-01T10:00", now)).toBe(false);
    expect(isFutureDatetime("not-a-date", now)).toBe(false);
    expect(isFutureDatetime("", now)).toBe(false);
  });

  it("isAfterDatetime is strict, and false for anything unparseable", () => {
    expect(isAfterDatetime(FUTURE_LATER, FUTURE)).toBe(true);
    expect(isAfterDatetime(FUTURE, FUTURE)).toBe(false);
    expect(isAfterDatetime(FUTURE, FUTURE_LATER)).toBe(false);
    expect(isAfterDatetime("nonsense", FUTURE)).toBe(false);
    expect(isAfterDatetime(FUTURE, "nonsense")).toBe(false);
  });
});

describe("the datetime-local conversion round-trips the instant", () => {
  it("converts an ISO instant to a local datetime-local value and back", () => {
    const iso = "2026-09-01T14:00:00.000Z";

    const local = toDatetimeLocalValue(iso);

    // 16 characters, zone-less: exactly what the input element accepts.
    expect(local).toHaveLength(16);
    expect(local).not.toContain("Z");

    // The round trip returns the SAME instant, which is the property that matters;
    // the intermediate string is deliberately local and will differ by timezone.
    expect(fromDatetimeLocalValue(local)).toBe(iso);
  });

  it("maps a missing or corrupt instant to the empty value, never a crash", () => {
    expect(toDatetimeLocalValue(null)).toBe("");
    expect(toDatetimeLocalValue(undefined)).toBe("");
    expect(toDatetimeLocalValue("")).toBe("");
    expect(toDatetimeLocalValue("not-a-date")).toBe("");

    expect(fromDatetimeLocalValue("")).toBeNull();
    expect(fromDatetimeLocalValue(undefined)).toBeNull();
    expect(fromDatetimeLocalValue("not-a-date")).toBeNull();
  });
});

describe("latestAlternativeLocalValue", () => {
  it("returns the bound as a datetime-local value", () => {
    const bound = latestAlternativeLocalValue(BOOKED_IN);

    expect(bound).toHaveLength(16);
    expect(bound).not.toContain("Z");
    // 04:00 + 8h, expressed in local time the same way the input is.
    expect(bound).toBe("2099-01-01T12:00");
  });

  it("returns null rather than a fabricated bound when there is no baseline", () => {
    expect(latestAlternativeLocalValue(null)).toBeNull();
    expect(latestAlternativeLocalValue(undefined)).toBeNull();
    expect(latestAlternativeLocalValue("nonsense")).toBeNull();
  });
});
