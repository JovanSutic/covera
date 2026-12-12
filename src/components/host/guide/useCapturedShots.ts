import { useCallback, useState } from "react";

import type { CapturedApartmentShot } from "@/lib/api/submitPhotoProofs";

/**
 * The captured photos, and the three things the flow does to them.
 *
 * D8/phase 3: this is the state the old `ApartmentShotGuide` kept inline as `shots` plus
 * `setShots`, lifted so the panel, the actions and the orchestrator do not each hold a
 * copy of the same accumulator. It is a hook rather than four `useState` calls in the
 * flow because the update rules (replace one step, never append; seed from the server
 * only once) are the part worth naming.
 *
 * `capture` replaces the step at `index`, it never appends or reorders: the API's shots
 * are the steps, and their order is the sequence (prep §1). A retake is therefore the
 * same call as a first capture, which is why there is one function and not two.
 */
export function useCapturedShots(initialShots: CapturedApartmentShot[]) {
  const [shots, setShots] = useState<CapturedApartmentShot[]>(initialShots);

  const capture = useCallback(
    (index: number, previewUrl: string, file?: File): void => {
      setShots((previous) =>
        previous.map((shot, shotIndex) =>
          shotIndex === index
            ? { ...shot, capturedImageUrl: previewUrl, rawFile: file }
            : shot,
        ),
      );
    },
    [],
  );

  /**
   * D23 (feature/59): clears the session marker on every shot, which is what puts the
   * review frame's Submit back to disabled after a successful upload.
   *
   * `isDirty` reads `rawFile` alone, so clearing that one field IS "nothing is pending". A
   * second flag beside the file is exactly the desync the named predicate exists to
   * prevent. `capturedImageUrl` survives untouched: the photo the reader just sent stays
   * on screen rather than blinking back to the empty camera placeholder.
   */
  const markClean = useCallback((): void => {
    setShots((previous) =>
      previous.map((shot) => ({ ...shot, rawFile: undefined })),
    );
  }, []);

  return { shots, capture, markClean };
}
