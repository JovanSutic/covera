import { describe, expect, it } from "vitest";

import { getReservationActionAvailability } from "./reservationActions";

const NOW = new Date("2026-06-01T10:00:00.000Z").getTime();
const HOUR = 60 * 60 * 1000;

/** A covered, photo-backed reservation checking in a day from `NOW`. */
function subject(overrides: Record<string, unknown> = {}) {
  return {
    checkInDatetime: new Date(NOW + 24 * HOUR).toISOString(),
    checkOutDatetime: new Date(NOW + 96 * HOUR).toISOString(),
    alternativeCheckInDatetime: null,
    alternativeCheckOutDatetime: null,
    status: "COVERED",
    hasPhotoProof: true,
    ...overrides,
  };
}

const rule = (overrides = {}) =>
  getReservationActionAvailability({ reservation: subject(overrides), now: NOW });

describe("copy guest message", () => {
  it("enables when the reservation is COVERED and before check-in", () => {
    expect(rule().copyMessage.enabled).toBe(true);
  });

  it("disables when the reservation is not COVERED", () => {
    const result = rule({ status: "PENDING_PROOF" });
    expect(result.copyMessage.enabled).toBe(false);
    expect(result.copyMessage.tooltipKey).toBe(
      "reservationPage.actions.tooltip.copyNotCovered",
    );
  });
});

describe("the effective check-in is the deadline, not the plain one", () => {
  it("keeps the actions alive when a LATER alternative check-in is still ahead", () => {
    // The plain check-in has passed; the alternative pushes it into the future, which is
    // the whole reason prep §7 says the alternative wins.
    const result = rule({
      checkInDatetime: new Date(NOW - HOUR).toISOString(),
      alternativeCheckInDatetime: new Date(NOW + 2 * HOUR).toISOString(),
    });

    expect(result.delete.enabled).toBe(true);
  });

  it("kills them once the alternative itself has passed", () => {
    const result = rule({
      checkInDatetime: new Date(NOW + 5 * HOUR).toISOString(),
      alternativeCheckInDatetime: new Date(NOW - HOUR).toISOString(),
    });

    expect(result.delete.enabled).toBe(false);
    expect(result.copyMessage.enabled).toBe(false);
  });

  it("disables everything when there is no usable check-in at all", () => {
    const result = rule({ checkInDatetime: null });
    expect(result.delete.enabled).toBe(false);
    expect(result.copyMessage.enabled).toBe(false);
  });
});

describe("delete", () => {
  it("carries no ENABLED tooltip — the bar owns the disabled reason (prep §2, point 11)", () => {
    // The helper's `tooltipKey` is the explanation of what a button DOES; deleting needs none.
    // The reason a disabled delete cannot be used is not the helper's business — it is rendered
    // by `ReservationActionsBar` from `tooltip.cannotDelete`, and `delete.enabled` is the only
    // thing this table owes that surface.
    expect(rule().delete.tooltipKey).toBeUndefined();
  });

  it("is enabled before the effective check-in regardless of status", () => {
    expect(rule({ status: "PENDING_PROOF" }).delete.enabled).toBe(true);
    expect(rule({ status: "RESOLVED" }).delete.enabled).toBe(true);
  });
});
