import type { ShotWithAssets } from "@/api/generated/requests/types.gen";
import type { CapturedApartmentShot } from "@/lib/api/submitPhotoProofs";

/**
 * D44 (feature 58): the shots a reader opens a half-collected stay with.
 *
 * A shot that already has a stored photo comes back with `capturedImageUrl` set and
 * **no `rawFile`** — which is exactly what makes it non-dirty (step 7.1) and therefore
 * absent from the next upload. The URL is `${imageBaseUrl}/${storageKey}`, the pattern
 * `RoomPhotoItem` and `IncidentItemEvidence` both use for a stored photo.
 *
 * The read (`GET /reservations/{id}/photos`) returns only shots that HAVE an active
 * image, so a shot absent from `photos` is simply one never taken, and is returned
 * untouched.
 *
 * The NEWEST active `checkin_state` image wins, by the same lexicographic comparison
 * `summarizeShotProofs` uses: `uploadedAt` is ISO-8601, so string order is
 * chronological order and cannot be derailed by a corrupt value.
 *
 * `imageBaseUrl` is a parameter rather than a module constant so this stays pure and
 * testable; the page reads `import.meta.env.VITE_R2_IMAGE_URL` once.
 */
export function prepopulateShots(
  shots: CapturedApartmentShot[],
  photos: ShotWithAssets[],
  imageBaseUrl: string,
): CapturedApartmentShot[] {
  const byShotId = new Map<string, string>();

  for (const shot of photos) {
    const newest = (shot.images ?? [])
      .filter(
        (image) =>
          image.type === "checkin_state" &&
          image.status === "active" &&
          image.deletedAt === null,
      )
      .sort((a, b) => (a.uploadedAt < b.uploadedAt ? 1 : -1))[0];

    if (newest) byShotId.set(shot.id, newest.storageKey);
  }

  if (byShotId.size === 0) return shots;

  return shots.map((shot) => {
    const storageKey = byShotId.get(shot.id);

    if (!storageKey || shot.capturedImageUrl) return shot;

    return {
      ...shot,
      capturedImageUrl: `${imageBaseUrl}/${storageKey}`,
    };
  });
}
