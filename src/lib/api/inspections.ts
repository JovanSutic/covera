import { postInspections } from "@/api/generated/requests/sdk.gen";
import type { Inspection } from "@/api/generated/requests/types.gen";
import { withAuth } from "@/lib/api/api";

/**
 * D1: the guest's inspection — one per reservation, created by the host.
 *
 * The "Create guest inspection link" button calls THIS, not `POST /special-access`. Both buttons
 * used to mint the same `inspection_proof` grant with the same `reservationId`, so a link minted for
 * a cleaner was indistinguishable from the guest's and the guest's section reported it as its own.
 * The guest's link is the reservation's inspection record; the cleaner's is a grant, and
 * `specialAccess.ts` still mints those.
 *
 * The endpoint's own refusals are the button's window: `RESERVATION_NOT_COVERED`,
 * `INSPECTION_NO_PHOTO_PROOF` and `INSPECTION_WINDOW_EXPIRED` are the three rules
 * `getActionWindows` already applies, and `409 INSPECTION_ALREADY_EXISTS` is its `hasInspection`
 * term. The UI rule exists to explain a disabled button, not to replace the server's answer.
 *
 * `withAuth()`: only a signed-in host creates one. The guest's side is a READ of the inspection,
 * which `InspectionPage` already makes anonymously through `fetchInspection`.
 */
export interface CreateInspectionInput {
  reservationId: string;
}

export async function createInspection(
  input: CreateInspectionInput,
  signal?: AbortSignal,
): Promise<Inspection | undefined> {
  const config = await withAuth(signal ? { signal } : {});
  const response = await postInspections({
    ...config,
    body: { reservationId: input.reservationId },
  });

  return response.data;
}
