import { describe, expect, it } from "vitest";

import { accessLinkUrl, type AccessLinkUrlInput } from "./accessLinkUrl";

const APARTMENT_ID = "22222222-2222-2222-2222-222222222222";
const RESERVATION_ID = "11111111-1111-1111-1111-111111111111";
const ACCESS_ID = "0123456789abcdef0123456789abcdef";
const DEFAULT_ORIGIN = "https://app.covera.test";

function build(overrides: Partial<AccessLinkUrlInput> = {}) {
  return accessLinkUrl({
    apartmentId: APARTMENT_ID,
    reservationId: RESERVATION_ID,
    accessId: ACCESS_ID,
    origin: DEFAULT_ORIGIN,
    ...overrides,
  });
}

describe("accessLinkUrl", () => {
  it("builds the guide route with the token as a query parameter", () => {
    expect(build()).toBe(
      `https://app.covera.test/inspection-guide/${APARTMENT_ID}/${RESERVATION_ID}?accessId=${ACCESS_ID}`,
    );
  });

  it("does NOT build the guest's inspection route", () => {
    // The two links have two recipients: this one is for a grant holder (a cleaner or a
    // photographer) photographing the pre-state, and the guest's is `/inspection/<id>`
    // (`inspectionGuestUrl`). A grant's URL in a guest's message is the defect this
    // separation exists to prevent.
    expect(build()).not.toContain("/inspection/");
  });

  it("tolerates a trailing slash on the origin rather than doubling it", () => {
    expect(build({ origin: "https://app.covera.test/" })).toBe(
      `https://app.covera.test/inspection-guide/${APARTMENT_ID}/${RESERVATION_ID}?accessId=${ACCESS_ID}`,
    );
  });

  it("carries no lang parameter", () => {
    expect(build()).not.toContain("lang=");
  });

  it("D29: writes ?lang= when the host chose a language", () => {
    expect(build({ lang: "de" })).toContain("lang=de");
  });

  it("D29: omits ?lang= for English, keeping the default URL clean", () => {
    expect(build({ lang: "en" })).not.toContain("lang=");
  });

  it("keeps the two ids in their declared positions", () => {
    // apartmentId is the FIRST path segment and reservationId the second — the order the
    // route's own pattern declares, and the reason the two reads can start in parallel.
    const url = build();
    const [apartment, reservation] = url
      .split("/inspection-guide/")[1]
      .split("?")[0]
      .split("/");

    expect(apartment).toBe(APARTMENT_ID);
    expect(reservation).toBe(RESERVATION_ID);
  });
});