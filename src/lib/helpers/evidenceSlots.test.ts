import { describe, expect, it } from "vitest";

import { OPTIONAL_SLOT_LABEL_KEY, evidenceSlots } from "./evidenceSlots";
import { evidenceLabelKey, requiredPhotoTypes } from "./incidentEvidence";
import type { EvidenceType } from "./incidentEvidence";
import type {
  IncidentEvidence,
  IncidentItem,
} from "@/api/generated/requests/types.gen";

let sequence = 0;

function photo(
  evidenceType: EvidenceType,
  overrides: Partial<IncidentEvidence> = {},
): IncidentEvidence {
  sequence += 1;

  return {
    id: `evidence-${sequence}`,
    incidentItemId: "item-1",
    evidenceType,
    storageKey: `key-${sequence}`,
    exifCapturedAt: null,
    exifLatitude: null,
    exifLongitude: null,
    status: "active",
    deletedAt: null,
    createdAt: "2026-12-04T12:00:00.000Z",
    kind: "photo",
    ...overrides,
  };
}

function item(overrides: Partial<IncidentItem> = {}): IncidentItem {
  return {
    id: "item-1",
    incidentId: "incident-1",
    assetId: "asset-1",
    type: "damage",
    status: "link_generated",
    tokenExpiresAt: "2026-12-04T20:00:00.000Z",
    estimatedPlaceholderValueCents: 0,
    descriptionByCleaner: null,
    createdAt: "2026-12-04T12:00:00.000Z",
    updatedAt: "2026-12-04T12:00:00.000Z",
    asset: {} as IncidentItem["asset"],
    evidence: [],
    photoAllowance: { max: 4, required: 2, attached: 0, remaining: 4 },
    ...overrides,
  };
}

describe("evidenceSlots", () => {
  it("damage: the two required views, then two optional slots", () => {
    const slots = evidenceSlots(item());

    expect(slots).toHaveLength(4);
    expect(slots.map((slot) => slot.labelKey)).toEqual([
      evidenceLabelKey("damage_photo_wide"),
      evidenceLabelKey("damage_photo_closeup"),
      OPTIONAL_SLOT_LABEL_KEY,
      OPTIONAL_SLOT_LABEL_KEY,
    ]);
    // D8b: the API states the COUNT and `requiredPhotoTypes` states the VIEWS.
    // A divergence between them is exactly what this assertion catches.
    expect(requiredPhotoTypes("damage")).toHaveLength(
      item().photoAllowance.required,
    );
  });

  it("theft: one required view, then three optional slots", () => {
    const slots = evidenceSlots(
      item({
        type: "theft",
        photoAllowance: { max: 4, required: 1, attached: 0, remaining: 4 },
      }),
    );

    expect(slots).toHaveLength(4);
    expect(slots[0].labelKey).toBe(evidenceLabelKey("theft_empty_space_photo"));
    expect(slots.slice(1).every((slot) => slot.labelKey === OPTIONAL_SLOT_LABEL_KEY)).toBe(true);
    // 1, 2, 3 — numbered within the optional group, not by absolute position.
    expect(slots.map((slot) => slot.optionalNumber)).toEqual([0, 1, 2, 3]);
  });

  it("gives a required slot the FIRST photo of its own view, and the extras what is left", () => {
    const wide = photo("damage_photo_wide");
    const closeupOne = photo("damage_photo_closeup");
    const closeupTwo = photo("damage_photo_closeup");

    const slots = evidenceSlots(
      item({ evidence: [wide, closeupOne, closeupTwo] }),
    );

    expect(slots[0].photo).toBe(wide);
    expect(slots[1].photo).toBe(closeupOne);
    // The second close-up is an EXTRA, not a second required slot.
    expect(slots[2].photo).toBe(closeupTwo);
    expect(slots[3].photo).toBeUndefined();
  });

  it("ignores soft-deleted photos and documents", () => {
    const wide = photo("damage_photo_wide");

    const slots = evidenceSlots(
      item({
        evidence: [
          wide,
          photo("damage_photo_wide", { status: "soft_deleted", deletedAt: "2026-12-04T13:00:00.000Z" }),
          photo("police_report", { kind: "document" }),
        ],
      }),
    );

    // Asserted by IDENTITY, not by storage key: the fixture's id counter is
    // module-level, so a literal key would make this test depend on the order the
    // tests above ran in.
    expect(slots[0].photo).toBe(wide);
    // The deleted one does not occupy a slot, and the receipt is not a slot at
    // all, so exactly one slot is filled.
    expect(slots.filter((slot) => slot.photo)).toHaveLength(1);
  });

  it("stops at the API's ceiling rather than at the number of photos", () => {
    const slots = evidenceSlots(
      item({
        evidence: Array.from({ length: 6 }, () => photo("damage_photo_wide")),
      }),
    );

    // Invariant 11: a fifth control would be a guaranteed 400.
    expect(slots).toHaveLength(item().photoAllowance.max);
  });

  it("uploads an empty optional slot as the item's last required view", () => {
    // D6: extras reuse an existing type, so this is the type a capture would file
    // under — close-up for damage, the empty space for theft.
    expect(evidenceSlots(item())[2].evidenceType).toBe("damage_photo_closeup");

    const theft = evidenceSlots(
      item({
        type: "theft",
        photoAllowance: { max: 4, required: 1, attached: 0, remaining: 4 },
      }),
    );

    expect(theft[1].evidenceType).toBe("theft_empty_space_photo");
  });
});
