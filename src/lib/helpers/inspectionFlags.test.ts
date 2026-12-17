import { describe, expect, it } from "vitest";
import type {
  InspectionFlag,
  ShotWithAssets,
} from "@/api/generated/requests/types.gen";
import {
  flagCardState,
  flagForShot,
  pendingFlagForShot,
  shotForFlag,
  type PendingFlag,
} from "./inspectionFlags";

function flag(overrides: Partial<InspectionFlag> = {}): InspectionFlag {
  return {
    id: "flag-1",
    inspectionId: "insp-1",
    shotId: "shot-1",
    reason: "damaged",
    details: "The lamp is broken",
    reportedByUserId: null,
    status: "pending",
    resolutionNotes: null,
    resolvedAt: null,
    resolvedByUserId: null,
    createdAt: "2026-12-01T10:00:00.000Z",
    updatedAt: "2026-12-01T10:00:00.000Z",
    ...overrides,
  };
}

const report: PendingFlag = {
  shotId: "shot-1",
  reason: "poor_photo",
  details: "Too blurry to check",
  assetIds: ["asset-1"],
};

describe("flagForShot", () => {
  it("returns the flag saved for that shot", () => {
    expect(flagForShot([flag()], "shot-1")?.id).toBe("flag-1");
  });

  it("never matches a flag whose shotId is null", () => {
    expect(flagForShot([flag({ shotId: null })], "shot-1")).toBeNull();
  });

  it("returns null when the shot is not flagged, or nothing is", () => {
    expect(flagForShot(undefined, "shot-1")).toBeNull();
    expect(flagForShot([flag({ shotId: "shot-2" })], "shot-1")).toBeNull();
  });
});

describe("pendingFlagForShot", () => {
  it("returns the unconfirmed report for that shot", () => {
    expect(pendingFlagForShot([report], "shot-1")).toBe(report);
  });

  it("returns null for a different shot", () => {
    expect(pendingFlagForShot([report], "shot-2")).toBeNull();
    expect(pendingFlagForShot(undefined, "shot-1")).toBeNull();
  });
});

describe("flagCardState", () => {
  it("is 'none' with neither a saved nor an unconfirmed report", () => {
    expect(flagCardState(null, null)).toBe("none");
    expect(flagCardState(undefined, undefined)).toBe("none");
  });

  it("is 'pending' with only an unconfirmed report", () => {
    expect(flagCardState(null, report)).toBe("pending");
  });

  it("is 'saved' with a saved report", () => {
    expect(flagCardState(flag(), null)).toBe("saved");
  });

  it("lets a saved report outrank a stale unconfirmed one", () => {
    expect(flagCardState(flag(), report)).toBe("saved");
  });
});

describe("shotForFlag", () => {
  it("finds the shot a flag points at", () => {
    const shots = [{ id: "shot-1" }] as ShotWithAssets[];

    expect(shotForFlag(shots, flag())?.id).toBe("shot-1");
  });

  it("is null for a flag that names no shot", () => {
    const shots = [{ id: "shot-1" }] as ShotWithAssets[];

    expect(shotForFlag(shots, flag({ shotId: null }))).toBeNull();
  });

  it("is null when the shot is no longer in the inspection", () => {
    expect(shotForFlag([], flag())).toBeNull();
    expect(shotForFlag(undefined, flag())).toBeNull();
  });
});
