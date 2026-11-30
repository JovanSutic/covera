import { describe, expect, it } from "vitest";

import { inspectionGuestUrl } from "./inspectionGuestUrl";

const INSPECTION_ID = "33333333-3333-3333-3333-333333333333";

function build(origin = "https://app.covera.test") {
  return inspectionGuestUrl({ inspectionId: INSPECTION_ID, origin });
}

describe("inspectionGuestUrl", () => {
  it("builds the public inspection route for the inspection", () => {
    expect(build()).toBe(`https://app.covera.test/inspection/${INSPECTION_ID}`);
  });

  it("carries no accessId — the inspection id is the whole credential", () => {
    // The route is `public` (`ACCESS_RULES.public`), so a sessionless guest reaches it with
    // nothing but the id. A token here would be a second credential for a page that needs none.
    expect(build()).not.toContain("accessId");
  });

  it("does not build the cleaner's guide route", () => {
    // `/inspection-guide/…?accessId=` is the grant holder's page — the one thing this
    // feature separates from the guest's. See `accessLinkUrl`.
    expect(build()).not.toContain("/inspection-guide/");
  });

  it("tolerates a trailing slash on the origin rather than doubling it", () => {
    expect(build("https://app.covera.test/")).toBe(
      `https://app.covera.test/inspection/${INSPECTION_ID}`,
    );
  });

  it("carries no lang parameter", () => {
    expect(build()).not.toContain("lang=");
  });
});
