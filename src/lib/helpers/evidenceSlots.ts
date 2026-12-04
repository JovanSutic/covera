import type {
  IncidentEvidence,
  IncidentItem,
} from "@/api/generated/requests/types.gen";
import {
  activeEvidence,
  evidenceLabelKey,
  isPhotoEvidence,
  requiredPhotoTypes,
} from "./incidentEvidence";
import type { EvidenceType } from "./incidentEvidence";

/** The label of an optional slot. `{{index}}` counts from 1 within the optional group. */
export const OPTIONAL_SLOT_LABEL_KEY = "incidentPage.evidence.additionalSlot";

export interface EvidenceSlot {
  /** 0-based position on screen. */
  index: number;
  /**
   * The type an upload from this slot files itself under. An EMPTY optional slot
   * uses the item's last required type (D6: extras reuse an existing type); a
   * FILLED one uses the type its photo already has, so a retake replaces like
   * with like rather than re-typing the row.
   */
  evidenceType: EvidenceType;
  /** The slot's label: the view's own name, or `OPTIONAL_SLOT_LABEL_KEY`. */
  labelKey: string;
  /** Position within the optional group, 1-based. `0` on a required slot. */
  optionalNumber: number;
  /** The photo shown in this slot, or `undefined` for an empty one. */
  photo: IncidentEvidence | undefined;
}

/**
 * The item's photo slots: every required view first, then the optional extras,
 * to the API's own ceiling.
 *
 * The count is `photoAllowance.max` — the API's `MAX_ITEM_PHOTOS`, not a number
 * this module owns (D8). A fifth control would be a guaranteed
 * `400 MAX_ITEM_PHOTOS_EXCEEDED`, so the ceiling is the API's to state.
 *
 * Each required slot takes the FIRST active photo of its own view. Everything
 * left over fills the optional slots in the order the response lists it — that
 * order is the database's, not a fact about the photos, so which extra lands in
 * which optional slot is not meaningful and is not asserted anywhere (D7). What
 * IS guaranteed is the count: never more than `max`, never fewer than `max` when
 * the item could hold more.
 *
 * Documents are not slots: the four document types are real and the API accepts
 * them, but this surface photographs the asset (the existing out-of-scope note in
 * `IncidentItemEvidence`).
 */
export function evidenceSlots(item: IncidentItem): EvidenceSlot[] {
  const photos = activeEvidence(item).filter((row) =>
    isPhotoEvidence(row.evidenceType),
  );
  const required = requiredPhotoTypes(item.type);
  const claimed = new Set<string>();
  const slots: EvidenceSlot[] = [];

  for (const type of required) {
    const photo = photos.find(
      (row) => row.evidenceType === type && !claimed.has(row.id),
    );

    if (photo) claimed.add(photo.id);

    slots.push({
      index: slots.length,
      evidenceType: type,
      labelKey: evidenceLabelKey(type),
      optionalNumber: 0,
      photo,
    });
  }

  // A payload whose `max` is below its own required count is contradictory and
  // cannot arise from the API; the required views win, and the loop below then
  // adds nothing rather than trimming a required slot away.
  const leftovers = photos.filter((row) => !claimed.has(row.id));
  const fallbackType = required[required.length - 1];

  while (slots.length < item.photoAllowance.max) {
    const photo = leftovers.shift();

    slots.push({
      index: slots.length,
      evidenceType: photo?.evidenceType ?? fallbackType,
      labelKey: OPTIONAL_SLOT_LABEL_KEY,
      optionalNumber: slots.length - required.length + 1,
      photo,
    });
  }

  return slots;
}
