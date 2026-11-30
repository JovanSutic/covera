import { describe, expect, it } from "vitest";

import { guestInspectionLinkUrl } from "./guestInspectionUrl";

const APARTMENT_ID = "22222222-2222-2222-2222-222222222222";
const RESERVATION_ID = "11111111-1111-1111-1111-111111111111";
const ACCESS_ID = "0123456789abcdef0123456789abcdef";

function build(origin = "https://app.covera.test") {
  return guestInspectionLinkUrl({
    apartmentId: APARTMENT_ID,
    reservationId: RESERVATION_ID,
    accessId: ACCESS_ID,
    origin,
  });
}

describe("guestInspectionLinkUrl", () => {
  it("builds the guide route with the token as a query parameter", () => {
    expect(build()).toBe(
      `https://app.covera.test/inspection-guide/${APARTMENT_ID}/${RESERVATION_ID}?accessId=${ACCESS_ID}`,
    );
  });

  it("does NOT build the read-only walkthrough", () => {
    // The regression this module exists for: `/inspection/<id>` is host-gated and cannot
    // submit, so a message carrying it is a dead end for the guest who receives it.
    expect(build()).not.toContain("/inspection/");
  });

  it("tolerates a trailing slash on the origin rather than doubling it", () => {
    expect(build("https://app.covera.test/")).toBe(
      `https://app.covera.test/inspection-guide/${APARTMENT_ID}/${RESERVATION_ID}?accessId=${ACCESS_ID}`,
    );
  });

  it("carries no lang parameter", () => {
    expect(build()).not.toContain("lang=");
  });

  it("keeps the two ids in their declared positions", () => {
    // apartmentId is the FIRST path segment and reservationId the second — the order the
    // route's own pattern declares, and the reason the two reads can start in parallel.
    const url = build();
    const [apartment, reservation] = url.split("/inspection-guide/")[1].split("?")[0].split("/");

    expect(apartment).toBe(APARTMENT_ID);
    expect(reservation).toBe(RESERVATION_ID);
  });
});
