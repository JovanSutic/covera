import { describe, expect, it } from "vitest";

import type { ShotWithAssets } from "@/api/generated/requests/types.gen";
import type { CapturedApartmentShot } from "@/lib/api/submitPhotoProofs";
import { prepopulateShots } from "./prepopulateShots";

const BASE = "https://images.example";

type ShotImage = ShotWithAssets["images"][number];

function image(overrides: Partial<ShotImage> = {}): ShotImage {
  return {
    id: "image-1",
    apartmentId: "apartment-1",
    shotId: "shot-1",
    reservationId: "reservation-1",
    type: "checkin_state",
    storageKey: "key-1",
    uploadedAt: "2026-09-01T10:00:00.000Z",
    status: "active",
    deletedAt: null,
    ...overrides,
  };
}

function shotWith(images: ShotImage[], id = "shot-1"): ShotWithAssets {
  return {
    id,
    apartmentId: "apartment-1",
    roomLocation: "KITCHEN",
    shotType: "SWEEP_ONLY",
    title: `Shot ${id}`,
    instructions: "",
    createdAt: "2026-09-01T09:00:00.000Z",
    updatedAt: "2026-09-01T09:00:00.000Z",
    assets: [],
    images,
  };
}

function pendingShot(id = "shot-1"): CapturedApartmentShot {
  return {
    id,
    apartmentId: "apartment-1",
    roomLocation: "KITCHEN",
    shotType: "SWEEP_ONLY",
    title: `Shot ${id}`,
    instructions: "",
    assetIds: [],
    createdAt: "2026-09-01T09:00:00.000Z",
    updatedAt: "2026-09-01T09:00:00.000Z",
  };
}

describe("prepopulateShots", () => {
  it("sets capturedImageUrl from the stored photo's storageKey", () => {
    const [result] = prepopulateShots(
      [pendingShot()],
      [shotWith([image({ storageKey: "key-9" })])],
      BASE,
    );

    expect(result.capturedImageUrl).toBe(`${BASE}/key-9`);
    expect(result.rawFile).toBeUndefined();
  });

  it("returns a shot with no stored photo as the SAME object", () => {
    const shot = pendingShot("shot-2");

    const result = prepopulateShots([shot], [shotWith([image()], "shot-1")], BASE);

    expect(result[0]).toBe(shot);
  });

  it("takes the NEWEST active checkin_state image", () => {
    const [result] = prepopulateShots(
      [pendingShot()],
      [
        shotWith([
          image({ id: "older", storageKey: "key-old", uploadedAt: "2026-09-01T10:00:00.000Z" }),
          image({ id: "newer", storageKey: "key-new", uploadedAt: "2026-09-02T10:00:00.000Z" }),
        ]),
      ],
      BASE,
    );

    expect(result.capturedImageUrl).toBe(`${BASE}/key-new`);
  });

  it("ignores a damage image and a soft-deleted one — the shot stays untouched", () => {
    const shot = pendingShot();

    const result = prepopulateShots(
      [shot],
      [
        shotWith([
          image({ id: "damage", type: "damage", storageKey: "key-damage" }),
          image({ id: "deleted", status: "soft_deleted", deletedAt: "2026-09-02T10:00:00.000Z" }),
        ]),
      ],
      BASE,
    );

    expect(result[0]).toBe(shot);
  });

  it("never overwrites a capture already in progress", () => {
    const shot: CapturedApartmentShot = {
      ...pendingShot(),
      capturedImageUrl: "blob:preview-1",
    };

    const result = prepopulateShots([shot], [shotWith([image()])], BASE);

    expect(result[0]).toBe(shot);
    expect(result[0].capturedImageUrl).toBe("blob:preview-1");
  });
});
