import { describe, expect, it } from "vitest";
import {
  ALTERNATIVE_FAILURE_FIELD,
  earliestAlternativeTimeOfDay,
  endOfLocalDay,
  latestAlternativeCheckInTimeOfDay,
  latestAlternativeTimeOfDay,
  validateAlternativeTimes,
  fromDatetimeLocalValue,
  isAfterDatetime,
  latestAlternativeLocalValue,
  toDatetimeLocalValue,
} from "./reservationDates";

const FUTURE = "2099-01-01T10:00";
const FUTURE_LATER = "2099-01-05T10:00";

/** Booked time chosen so the pre-existing fixtures stay legal. */
const BOOKED_IN = "2099-01-01T04:00";

/**
 * A booked stay, written in LOCAL wall-clock time: in 30 Nov 2026 15:00, out 2 Dec 2026
 * 11:00. `toISOString()` fixes the instant, and every bound below is measured in local time
 * through `toDatetimeLocalValue`, so these expectations hold in any zone.
 */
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

  it("D1: accepts a check-in at the booked minute — the arrival already happened", () => {
    // The late-arrival case this feature exists for: booked 15:00, the guest walked in at
    // 15:00 and the host records exactly that. The floor is inclusive.
    expect(check({ alternativeCheckInTime: "15:00", alternativeCheckOutTime: "" })).toBeNull();
  });

  it("D1: no longer refuses a check-in that is already in the past", () => {
    // The rule this feature DELETES. 30 Nov 2026 is long past the machine's own clock, and
    // the value is still accepted, because the floor and not the clock is the rule.
    expect(check({ alternativeCheckInTime: "15:30", alternativeCheckOutTime: "" })).toBeNull();
  });

  it("D2: refuses a check-in before the booked check-in", () => {
    expect(check({ alternativeCheckInTime: "14:59", alternativeCheckOutTime: "" })).toBe(
      "altCheckInTooEarly",
    );
  });

  it("accepts a check-in at the last minute of the check-in day", () => {
    // Booked 15:00 on the 30th, so the arrival may move to 23:59 that same day — the
    // operator's own example, and the value the old 8-hour ceiling refused at 23:01.
    expect(check({ alternativeCheckInTime: "23:59", alternativeCheckOutTime: "" })).toBeNull();
  });

  it("refuses a check-in that has crossed into the next day", () => {
    // The ceiling is the arrival day's last millisecond, not a count of hours: an arrival
    // on the 1st is a different day's stay, whatever the gap from the booked instant.
    expect(
      check(
        { alternativeCheckInTime: "00:01", alternativeCheckOutTime: "" },
        { in: "2026-12-01", out: "2026-12-02" },
      ),
    ).toBe("altCheckInTooLate");
  });

  it("D2: refuses a check-out more than 2 hours after the booked check-out", () => {
    // Booked 11:00 on the 2nd, so the ceiling is 13:00 — and the old 8-hour bound would
    // have allowed 13:01, which is the whole point of the narrower one.
    expect(check({ alternativeCheckInTime: "", alternativeCheckOutTime: "13:01" })).toBe(
      "altCheckOutTooLate",
    );
  });

  it("D2: accepts a check-out exactly at the 2-hour ceiling", () => {
    expect(check({ alternativeCheckInTime: "", alternativeCheckOutTime: "13:00" })).toBeNull();
  });

  it("refuses a pair whose composed instants invert", () => {
    // Both instants sit inside their own ceiling, so the ordering rule is the first that can
    // fire: on the same booked day the check-in moves to 16:00 and the check-out to 15:30.
    expect(
      check(
        { alternativeCheckInTime: "16:00", alternativeCheckOutTime: "15:30" },
        { in: "2026-11-30", out: "2026-11-30" },
      ),
    ).toBe("altCheckOutAfterAltCheckIn");
  });

  it("treats an uncomposable time as a field failure, not a pass", () => {
    expect(
      validateAlternativeTimes(
        { alternativeCheckInTime: "16:00", alternativeCheckOutTime: "" },
        { alternativeCheckInDatetime: null, alternativeCheckOutDatetime: null },
        BOOKED,
      ),
    ).toBe("altCheckInInvalid");
  });
});

describe("ALTERNATIVE_FAILURE_FIELD", () => {
  it("routes every failure to the field the host can act on", () => {
    expect(ALTERNATIVE_FAILURE_FIELD.altCheckInInvalid).toBe("alternativeCheckInTime");
    expect(ALTERNATIVE_FAILURE_FIELD.altCheckInTooEarly).toBe("alternativeCheckInTime");
    expect(ALTERNATIVE_FAILURE_FIELD.altCheckInTooLate).toBe("alternativeCheckInTime");
    expect(ALTERNATIVE_FAILURE_FIELD.altCheckOutInvalid).toBe("alternativeCheckOutTime");
    expect(ALTERNATIVE_FAILURE_FIELD.altCheckOutTooLate).toBe("alternativeCheckOutTime");
    expect(ALTERNATIVE_FAILURE_FIELD.altCheckOutAfterAltCheckIn).toBe("alternativeCheckOutTime");
  });
});

describe("latestAlternativeTimeOfDay", () => {
  it("returns the HH:MM of the check-out's 2-hour ceiling", () => {
    const max = latestAlternativeTimeOfDay(BOOKED.checkOutDatetime, 2);

    expect(max).toMatch(/^\d{2}:\d{2}$/);
    // 11:00 booked + 2h = 13:00 local, whatever the machine's zone.
    expect(max).toBe("13:00");
  });

  it("returns null when there is no usable baseline", () => {
    expect(latestAlternativeTimeOfDay(null, 2)).toBeNull();
    expect(latestAlternativeTimeOfDay("not-a-date", 2)).toBeNull();
  });
});

describe("latestAlternativeCheckInTimeOfDay", () => {
  it("returns the last minute of the booked check-in's day", () => {
    // Booked 15:00 on the 30th, and the bound is the day's end rather than 15:00 + 8h.
    expect(latestAlternativeCheckInTimeOfDay(BOOKED.checkInDatetime)).toBe("23:59");
  });

  it("returns null when there is no usable baseline", () => {
    expect(latestAlternativeCheckInTimeOfDay(null)).toBeNull();
    expect(latestAlternativeCheckInTimeOfDay(undefined)).toBeNull();
    expect(latestAlternativeCheckInTimeOfDay("not-a-date")).toBeNull();
  });
});

describe("endOfLocalDay", () => {
  it("is the last millisecond of the local day, not the next day's midnight", () => {
    const end = endOfLocalDay(BOOKED.checkInDatetime);

    expect(end).not.toBeNull();
    expect(toDatetimeLocalValue(new Date(end as number).toISOString())).toBe(
      "2026-11-30T23:59",
    );
    // One millisecond later is the 1st: the bound includes 23:59:59.999 and stops there.
    expect(new Date((end as number) + 1).getDate()).toBe(1);
  });

  it("returns null when there is no usable baseline", () => {
    expect(endOfLocalDay(null)).toBeNull();
    expect(endOfLocalDay(undefined)).toBeNull();
    expect(endOfLocalDay("not-a-date")).toBeNull();
  });
});

describe("earliestAlternativeTimeOfDay", () => {
  it("returns the HH:MM of the booked instant, for the input's min attribute", () => {
    expect(earliestAlternativeTimeOfDay(BOOKED.checkInDatetime)).toBe("15:00");
  });

  it("returns null when there is no usable baseline", () => {
    expect(earliestAlternativeTimeOfDay(null)).toBeNull();
    expect(earliestAlternativeTimeOfDay(undefined)).toBeNull();
    expect(earliestAlternativeTimeOfDay("not-a-date")).toBeNull();
  });
});

describe("isAfterDatetime", () => {
  it("is strict, and false for anything unparseable", () => {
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
    const bound = latestAlternativeLocalValue(BOOKED_IN, 8);

    expect(bound).toHaveLength(16);
    expect(bound).not.toContain("Z");
    // 04:00 + 8h, expressed in local time the same way the input is.
    expect(bound).toBe("2099-01-01T12:00");
  });

  it("returns null rather than a fabricated bound when there is no baseline", () => {
    expect(latestAlternativeLocalValue(null, 8)).toBeNull();
    expect(latestAlternativeLocalValue(undefined, 8)).toBeNull();
    expect(latestAlternativeLocalValue("nonsense", 8)).toBeNull();
  });
});
