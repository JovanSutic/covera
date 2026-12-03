import { describe, expect, it } from "vitest";
import {
  evidenceArchivePath,
  fileNameFromDisposition,
} from "./incidentEvidenceDownload";

const INCIDENT = "3f2504e0-4f89-11d3-9a0c-0305e82c3301";

describe("evidenceArchivePath", () => {
  it("is the documented endpoint, with the id path-encoded", () => {
    expect(evidenceArchivePath(INCIDENT)).toBe(`/incidents/${INCIDENT}/evidence/archive`);
  });

  it("encodes an id that would otherwise break out of the path", () => {
    expect(evidenceArchivePath("a/b")).toBe("/incidents/a%2Fb/evidence/archive");
  });
});

describe("fileNameFromDisposition", () => {
  it("reads the quoted form", () => {
    expect(fileNameFromDisposition('attachment; filename="claim.zip"')).toBe("claim.zip");
  });

  it("reads the unquoted form", () => {
    expect(fileNameFromDisposition("attachment; filename=claim.zip")).toBe("claim.zip");
  });

  it("prefers the RFC 5987 extended form and decodes it", () => {
    expect(
      fileNameFromDisposition("attachment; filename*=UTF-8''claim%20%C5%A1teta.zip"),
    ).toBe("claim šteta.zip");
  });

  it("returns null for an absent or nameless header", () => {
    expect(fileNameFromDisposition(null)).toBeNull();
    expect(fileNameFromDisposition("attachment")).toBeNull();
  });
});
