import { getReservationsByIdReferencePhotos } from "@/api/generated/requests/sdk.gen";
import type { ReferencePhotos } from "@/api/generated/requests/types.gen";
import { withAuth } from "@/lib/api/api";
import { QUERY_ACTIONS } from "@/lib/api/queryKeys";
import { useQuery } from "@tanstack/react-query";
import { PREFETCH_STALE_TIME_MS } from "./shared";
import type { ResourceDefinition } from "./shared";

export interface ReferencePhotosParams {
  id: string;
}

export function referencePhotosQueryKey(id: string) {
  return [...QUERY_ACTIONS.RESERVATIONS_GET_REFERENCE_PHOTOS, id] as const;
}

/**
 * D23/D39: last stay's photo for each of this stay's shots, in one read.
 *
 * `downloadUrl` is a SIGNED absolute URL and is used as-is — never prefixed with
 * `VITE_R2_IMAGE_URL`, which is the pattern for a bare `storageKey`. The field page
 * documents that exact trap (`FieldBaselineReference.tsx`).
 */
export async function fetchReferencePhotos(id: string, signal?: AbortSignal) {
  const config = await withAuth(signal ? { signal } : {});
  const response = await getReservationsByIdReferencePhotos({
    ...config,
    path: { id },
  });

  return response.data ?? { photos: [] };
}

export function useReferencePhotos(id: string | undefined, enabled = true) {
  return useQuery({
    queryKey: referencePhotosQueryKey(id ?? ""),
    queryFn: ({ signal }) => {
      if (!id) throw new Error("reservationIdRequired");
      return fetchReferencePhotos(id, signal);
    },
    enabled: Boolean(id) && enabled,
    staleTime: PREFETCH_STALE_TIME_MS,
  });
}

export const referencePhotosResource: ResourceDefinition = {
  action: QUERY_ACTIONS.RESERVATIONS_GET_REFERENCE_PHOTOS,
  key: ({ id }: ReferencePhotosParams) => referencePhotosQueryKey(id),
  fetch: ({ id }: ReferencePhotosParams, { signal }) =>
    fetchReferencePhotos(id, signal),
};

export type { ReferencePhotos };
