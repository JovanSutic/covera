import { describe, expect, it } from "vitest";
import {
  composeDateTime,
  composeStayRange,
  localDateFrom,
  timeOfDayFrom,
} from "./stayTimes";

describe("composeDateTime", () => {
  it("reads the pair as LOCAL time, not UTC", () => {
    const iso = composeDateTime("2026-11-30", "15:00");

    // The assertion is on the round trip rather than on the string, because the string
    // depends on the machine's zone — the property that must hold everywhere is that the
    // composed instant reads back as 15:00 local.
    expect(iso).not.toBeNull();
    expect(timeOfDayFrom(iso)).toBe("15:00");
    expect(localDateFrom(iso)).toBe("2026-11-30");
  });

  it("returns null for a malformed date or time", () => {
    expect(composeDateTime("30/11/2026", "15:00")).toBeNull();
    expect(composeDateTime("2026-11-30", "3:00 PM")).toBeNull();
    expect(composeDateTime("2026-11-30", "25:00")).toBeNull();
    expect(composeDateTime("", "")).toBeNull();
  });
});

describe("composeStayRange (D5)", () => {
  it("keeps a same-day check-out that is genuinely later", () => {
    const range = composeStayRange({
      checkInDate: "2026-11-30",
      checkInTime: "09:00",
      checkOutDate: "2026-11-30",
      checkOutTime: "11:00",
    });

    expect(range).not.toBeNull();
    expect(localDateFrom(range!.checkOutDatetime)).toBe("2026-11-30");
  });

  it("rolls the check-out date forward when the composed pair would invert", () => {
    const range = composeStayRange({
      checkInDate: "2026-11-30",
      checkInTime: "15:00",
      checkOutDate: "2026-11-30",
      checkOutTime: "11:00",
    });

    expect(range).not.toBeNull();
    // 11:00 on the 30th precedes 15:00 on the 30th, so the stay ends on the 1st.
    expect(localDateFrom(range!.checkOutDatetime)).toBe("2026-12-01");
    expect(timeOfDayFrom(range!.checkOutDatetime)).toBe("11:00");
  });

  it("rolls across a month boundary", () => {
    const range = composeStayRange({
      checkInDate: "2026-11-30",
      checkInTime: "15:00",
      checkOutDate: "2026-11-30",
      checkOutTime: "10:00",
    });

    expect(localDateFrom(range!.checkOutDatetime)).toBe("2026-12-01");
  });

  it("returns null when a time is missing", () => {
    expect(
      composeStayRange({
        checkInDate: "2026-11-30",
        checkInTime: "",
        checkOutDate: "2026-12-02",
        checkOutTime: "11:00",
      }),
    ).toBeNull();
  });
});
