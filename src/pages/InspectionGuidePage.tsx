import { useMemo } from "react";
import type { ReactNode } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { useTranslation } from "react-i18next";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import type { ShotWithAssets } from "@/api/generated/requests/types.gen";
import PageLayout from "@/components/layout/PageLayout";
import PageTitle from "@/components/PageTitle";
import { InspectionGuideFlow } from "@/components/host/guide/InspectionGuideFlow";
import { BackLink } from "@/components/shared/BackLink";
import { useApartment } from "@/lib/api/queries/apartment";
import { useAssets } from "@/lib/api/queries/assets";
import {
  referencePhotosQueryKey,
  useReferencePhotos,
} from "@/lib/api/queries/referencePhotos";
import { useReservation } from "@/lib/api/queries/reservation";
import {
  reservationPhotosQueryKey,
  useReservationPhotos,
} from "@/lib/api/queries/reservationPhotos";
import { shotsQueryKey, useShots } from "@/lib/api/queries/shots";
import { PREFETCH_STALE_TIME_MS } from "@/lib/api/queries/shared";
import { QUERY_ACTIONS } from "@/lib/api/queryKeys";
import {
  fetchApartmentWithAccess,
  fetchAssetsWithAccess,
  fetchReferencePhotosWithAccess,
  fetchReservationPhotosWithAccess,
  fetchReservationWithAccess,
  fetchShotsWithAccess,
} from "@/lib/api/specialAccess";
import { prepopulateShots } from "@/lib/helpers/prepopulateShots";
import {
  getProofWindowState,
  isProofWindowInactive,
} from "@/lib/helpers/proofWindow";
import { addClientId } from "@/lib/helpers/uuid";
import {
  submitInspectionPhotos,
  type CapturedApartmentShot,
} from "@/lib/api/submitPhotoProofs";
import { appPaths, buildPath, useRouteParams } from "@/lib/router";
import { withLang } from "@/lib/router/lang";

/**
 * D2/D8: the capture flow as a page rather than a dialog.
 *
 * It is NOT under the `host` section: the section carries `canOpenHost` as a rule
 * every child inherits, so a guide nested there could only ever be host-only.
 *
 * D38 (feature/54): the route is `public`, because a host-appointed photographer
 * holding an access link has no account. The page decides between its two readers
 * itself — a host session reads through the authed hooks, an `?accessId=` link reads
 * through the access-aware fetchers (D26; a rule name cannot see a query parameter).
 *
 * The two host reads come from URL params alone — `reservationId` for the reservation,
 * `apartmentId` for the shots — which is the whole reason D2 keeps `apartmentId` in the
 * pattern: declared that way, both requests start alongside the chunk instead of the
 * shots waiting on the reservation to resolve.
 */

/**
 * D36/D37: the guest's three reads, defined HERE rather than in a query module, for a
 * structural reason. `queries/manifest.ts` throws at load if a `use…` export does not
 * resolve to a resource registered in `QUERY_RESOURCES`, and these cannot be registered:
 * a `ResourceDefinition`'s key is computed from route params and cannot see a query
 * parameter. A page is not a query module, so nothing inspects its hook names, and
 * `prefetchCoverage.test.ts` only compares a page's imports *from registered modules* —
 * a locally-defined hook is invisible to it.
 */
/**
 * D3/D11: the guest's keys, each built in ONE place so the hook that reads it and the
 * mutation that invalidates it cannot drift apart. The `accessId` is IN every key: two
 * different links must not read each other's cache, and neither may share an entry with
 * the authed key of the same resource.
 */
const guestReservationKey = (
  accessId: string | null,
  reservationId: string | undefined,
) => [
  ...QUERY_ACTIONS.RESERVATIONS_GET_ID,
  "access",
  accessId ?? "",
  reservationId ?? "",
];

const guestShotsKey = (
  accessId: string | null,
  apartmentId: string | undefined,
) => [
  ...QUERY_ACTIONS.APARTMENT_SHOTS_GET_BY_APARTMENT,
  "access",
  accessId ?? "",
  apartmentId ?? "",
];

const guestPhotosKey = (
  accessId: string | null,
  reservationId: string | undefined,
) => [
  ...QUERY_ACTIONS.RESERVATIONS_GET_PHOTOS,
  "access",
  accessId ?? "",
  reservationId ?? "",
];

/**
 * Step 7.4: the guest's reference-photos key. It is named for the same reason the three
 * above are (see the comment on the group): the hook that reads it and the submit
 * mutation that invalidates it must not each build their own copy.
 */
const guestReferencePhotosKey = (
  accessId: string | null,
  reservationId: string | undefined,
) => [
  ...QUERY_ACTIONS.RESERVATIONS_GET_REFERENCE_PHOTOS,
  "access",
  accessId ?? "",
  reservationId ?? "",
];

/**
 * Step 7.2: the ONE empty photo list. `reservationPhotos ?? []` would mint a new array
 * on every render while the read is empty, and the prepopulation memo's dependency on it
 * would recompute a new shot list every render — which remounts every step of the flow.
 */
const NO_PHOTOS: ShotWithAssets[] = [];

/**
 * D9/D11/D22 (feature/59): the ONE refusal view. The host and the link holder render the
 * same screen; the only difference is the back link, which a link holder has nowhere to go
 * back to, and which is therefore omitted rather than blanked (58/D58).
 *
 * The title is a parameter because the two families of refusal say different things:
 * "Photos are no longer needed" for the inactive states, and "Proofs cannot be taken right
 * now" for the two that are merely early. The subtitle always comes from the caller, which
 * is the only place that knows the state.
 */
function GuideRefusalView({
  titleKey,
  subtitleKey,
  backLink,
}: {
  titleKey: string;
  subtitleKey: string;
  backLink?: ReactNode;
}) {
  const { t } = useTranslation("host");

  return (
    <PageLayout size="lg">
      <PageTitle title={t(titleKey)} subtitle={t(subtitleKey)} />
      {backLink}
    </PageLayout>
  );
}

function useReservationWithAccess(
  reservationId: string | undefined,
  accessId: string | null,
) {
  return useQuery({
    queryKey: guestReservationKey(accessId, reservationId),
    queryFn: ({ signal }) =>
      fetchReservationWithAccess(reservationId!, accessId!, signal),
    enabled: Boolean(reservationId) && Boolean(accessId),
    staleTime: PREFETCH_STALE_TIME_MS,
  });
}

function useApartmentWithAccess(apartmentId: string | undefined, accessId: string | null) {
  return useQuery({
    queryKey: [...QUERY_ACTIONS.APARTMENTS_GET_ID, "access", accessId ?? "", apartmentId ?? ""],
    queryFn: ({ signal }) => fetchApartmentWithAccess(apartmentId!, accessId!, signal),
    enabled: Boolean(apartmentId) && Boolean(accessId),
    staleTime: PREFETCH_STALE_TIME_MS,
  });
}

function useShotsWithAccess(
  apartmentId: string | undefined,
  accessId: string | null,
) {
  return useQuery({
    queryKey: guestShotsKey(accessId, apartmentId),
    queryFn: ({ signal }) => fetchShotsWithAccess(apartmentId!, accessId!, signal),
    enabled: Boolean(apartmentId) && Boolean(accessId),
    staleTime: PREFETCH_STALE_TIME_MS,
  });
}

function useReservationPhotosWithAccess(
  reservationId: string | undefined,
  accessId: string | null,
) {
  return useQuery({
    queryKey: guestPhotosKey(accessId, reservationId),
    queryFn: ({ signal }) =>
      fetchReservationPhotosWithAccess(reservationId!, accessId!, signal),
    enabled: Boolean(reservationId) && Boolean(accessId),
    staleTime: PREFETCH_STALE_TIME_MS,
  });
}

function useAssetsWithAccess(
  apartmentId: string | undefined,
  accessId: string | null,
) {
  return useQuery({
    queryKey: [...QUERY_ACTIONS.ASSETS_GET_BY_APARTMENT, "access", accessId ?? "", apartmentId ?? ""],
    queryFn: ({ signal }) => fetchAssetsWithAccess(apartmentId!, accessId!, signal),
    enabled: Boolean(apartmentId) && Boolean(accessId),
    staleTime: PREFETCH_STALE_TIME_MS,
  });
}

function useReferencePhotosWithAccess(
  reservationId: string | undefined,
  accessId: string | null,
) {
  return useQuery({
    queryKey: guestReferencePhotosKey(accessId, reservationId),
    queryFn: ({ signal }) =>
      fetchReferencePhotosWithAccess(reservationId!, accessId!, signal),
    enabled: Boolean(reservationId) && Boolean(accessId),
    staleTime: PREFETCH_STALE_TIME_MS,
  });
}

export default function InspectionGuidePage() {
  const { t, i18n } = useTranslation("host");
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const { apartmentId, reservationId } = useRouteParams(
    appPaths.inspectionGuide,
  ) as { apartmentId: string; reservationId: string };

  const [searchParams] = useSearchParams();
  const accessId = searchParams.get("accessId");

  /**
   * D38: the accessId is the guest's ONLY credential, and it decides which set of reads
   * this page is allowed to make. A guest must never reach `withAuth()` — it sends
   * `Bearer undefined` for a caller with no account and turns a working anonymous read
   * into a 401 (invariant 8). The host hooks are therefore disabled while a link is
   * present, rather than merely unused.
   */
  const isGuest = accessId !== null;

  const {
    data: reservation,
    isLoading: reservationLoading,
    isError: reservationError,
  } = useReservation(isGuest ? undefined : reservationId);

  const { data: shots = [], isLoading: shotsLoading } = useShots(
    isGuest ? undefined : apartmentId,
  );

  const { data: apartment } = useApartment(isGuest ? undefined : apartmentId);

  // D37/D39: the two reads the card needs — the apartment's assets (for "required
  // content") and last stay's photo per shot. Both are disabled on the guest branch,
  // which reads them through its own access-aware hooks below.
  const { data: assets = [] } = useAssets(isGuest ? undefined : apartmentId);
  const { data: referencePhotos } = useReferencePhotos(
    isGuest ? undefined : reservationId,
  );

  // D44: the photos already stored for this stay, which prepopulation maps onto the
  // shots. Disabled on the guest branch for the reason every host hook here is — the
  // guest reads it through `useReservationPhotosWithAccess` (invariant 11).
  const { data: reservationPhotos } = useReservationPhotos(
    isGuest ? undefined : reservationId,
  );

  const guestReservation = useReservationWithAccess(
    isGuest ? reservationId : undefined,
    accessId,
  );
  const guestShots = useShotsWithAccess(isGuest ? apartmentId : undefined, accessId);
  const guestApartment = useApartmentWithAccess(
    isGuest ? apartmentId : undefined,
    accessId,
  );
  const guestAssets = useAssetsWithAccess(isGuest ? apartmentId : undefined, accessId);
  const guestReferencePhotos = useReferencePhotosWithAccess(
    isGuest ? reservationId : undefined,
    accessId,
  );
  const guestPhotos = useReservationPhotosWithAccess(
    isGuest ? reservationId : undefined,
    accessId,
  );

  const imageBaseUrl = import.meta.env.VITE_R2_IMAGE_URL as string;

  const reservationPhotoList = reservationPhotos ?? NO_PHOTOS;
  const preparedShots = useMemo(
    () => prepopulateShots(addClientId(shots), reservationPhotoList, imageBaseUrl),
    [shots, reservationPhotoList, imageBaseUrl],
  );

  /**
   * D3/D4: the guest's own step list. Memoized on the READ's data rather than on a
   * `?? []` fallback, which would be a new array on every render — for the same reason
   * the host's is memoized: `addClientId` mints a fresh id per call, and a new id every
   * render would remount every step of the flow.
   */
  const guestShotsData = guestShots.data;
  const guestPhotoList = guestPhotos.data ?? NO_PHOTOS;
  const preparedGuestShots = useMemo(
    () =>
      prepopulateShots(
        addClientId(guestShotsData ?? []),
        guestPhotoList,
        imageBaseUrl,
      ),
    [guestShotsData, guestPhotoList, imageBaseUrl],
  );

  const apartmentName = apartment?.name;
  const guestApartmentName = guestApartment.data?.name;

  const submitMutation = useMutation({
    mutationFn: (completedShots: CapturedApartmentShot[]) =>
      submitInspectionPhotos({
        apartmentId,
        reservationId,
        shots: completedShots,
        // D11: present only on the guest branch, and it decides the credential for all
        // three calls — with it `submitInspectionPhotos` uses `publicApi()` and never
        // touches the session.
        accessId: accessId ?? undefined,
      }),
    onSuccess: () => {
      // D47: BOTH branches now invalidate and STAY. The host used to be sent to the
      // reservation page; staying is what makes "submit, then spot a bad photo, then
      // retake it" possible without losing the URL.
      //
      // Invariant 7: every read this page makes is re-read, on the branch that made it.
      // The pair the reservation page's own actions invalidate — the detail entry and
      // the list that shows its status chip — plus the photos just uploaded, the shots
      // they were taken against, and last stay's reference photos, which the upload has
      // just made stale.
      queryClient.invalidateQueries({
        queryKey: [...QUERY_ACTIONS.RESERVATIONS_GET_ID, reservationId],
      });
      queryClient.invalidateQueries({
        queryKey: [...QUERY_ACTIONS.RESERVATIONS_GET_BY_APARTMENT, apartmentId],
      });
      queryClient.invalidateQueries({
        queryKey: isGuest
          ? guestPhotosKey(accessId, reservationId)
          : reservationPhotosQueryKey(reservationId),
      });
      queryClient.invalidateQueries({
        queryKey: isGuest
          ? guestShotsKey(accessId, apartmentId)
          : shotsQueryKey(apartmentId),
      });
      queryClient.invalidateQueries({
        queryKey: isGuest
          ? guestReferencePhotosKey(accessId, reservationId)
          : referencePhotosQueryKey(reservationId),
      });

      // D3: a guest STAYS here for a second reason — the reservation route is host-gated
      // and a guest holds no session, so navigating to it would land on a refusal. What
      // must re-run is this page's own reads, under the guest's access-scoped keys.
      if (isGuest) {
        queryClient.invalidateQueries({
          queryKey: guestReservationKey(accessId, reservationId),
        });
      }

      toast.success(t("inspectionGuidePage.toast.submitSuccess"));
    },
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    onError: (error: any) => {
      toast.error(
        error?.error?.message || t("inspectionGuidePage.toast.submitError"),
      );
    },
  });

  /**
   * D25 (feature/59): `mutateAsync`, not `mutate` — the flow learns that the upload landed
   * from this promise, and clears its pending marker only then. The wrapper keeps the return
   * type `Promise<void>`: `mutateAsync` resolves with the confirm response, and nothing here
   * has any use for it. `onError` still owns the failure toast, so a rejection is expected
   * here and is caught by the flow (D26).
   */
  const submitGuide = async (completedShots: CapturedApartmentShot[]) => {
    await submitMutation.mutateAsync(completedShots);
  };

  /**
   * D27/D28 (feature/59): the way out after a successful submit — the public home page, for
   * both readers. `?accessId=` is deliberately dropped: the reader is leaving the credential
   * behind, and a link holder navigating to "/" with a stale token still says nothing.
   */
  const leaveGuide = () => {
    navigate(withLang(buildPath(appPaths.root), i18n.language));
  };

  /**
   * D38/D39 + D3: the guest branch. It returns BEFORE the host path's loading, error and
   * proof-window branches.
   *
   * - Submit IS available. The link is a credential on the whole submit chain (D11 —
   *   `photos/upload-tokens`, `photos/confirm`, `PATCH /reservations` all take it), so the
   *   flow that owns `submitMutation` is rendered here, fed by the guest's own reads.
   * - No proof-window gate. The window asks "may proofs be taken", which is the host's
   *   question; a guest reading an already-submitted stay must still be able to look.
   */
  if (isGuest) {
    if (guestReservation.isLoading || guestApartment.isLoading) {
      return (
        <PageLayout size="lg">
          <PageTitle title={t("inspectionGuidePage.title")} />
          <div className="flex items-center gap-2 text-sm text-gray-500 dark:text-gray-400">
            <div className="h-5 w-5 animate-spin rounded-full border-2 border-gray-900 border-t-transparent dark:border-gray-100" />
            {t("inspectionGuidePage.loading")}
          </div>
        </PageLayout>
      );
    }

    // D5: an unusable accessId answers `403 SPECIAL_ACCESS_INVALID` (fixed by feature/53),
    // so the page can say the link is invalid instead of hedging. The copy is
    // link-specific — a link holder has no reservation to "not find".
    if (guestReservation.isError || !guestReservation.data) {
      return (
        <PageLayout size="lg">
          <PageTitle
            title={t("inspectionGuidePage.invalidLink.title")}
            subtitle={t("inspectionGuidePage.invalidLink.subtitle")}
          />
        </PageLayout>
      );
    }

    /**
     * D9/D10 (feature/59): the link's own gate. It sits here — after loading and after the
     * invalid-link check — because it reads the read this branch already made: no new
     * request, and the same `publicApi()` credential (invariant 11).
     *
     * Only the INACTIVE states are refused. `TOO_EARLY` and `NOT_STARTED` are not: the
     * window's opening bound is a frontend notion the backend does not enforce (it closes
     * submissions at check-in and at approval, and nowhere else), and this branch's
     * deliberate absence of a window gate is preserved for every state where a submit would
     * actually succeed.
     */
    const guestWindow = getProofWindowState(guestReservation.data, Date.now());

    if (isProofWindowInactive(guestWindow.state)) {
      return (
        <GuideRefusalView
          titleKey="inspectionGuidePage.inactive.title"
          subtitleKey={
            guestWindow.state === "APPROVED"
              ? "inspectionGuidePage.inactive.approved"
              : "inspectionGuidePage.inactive.expired"
          }
        />
      );
    }

    return (
      <PageLayout size="lg">
        <PageTitle
          title={t("inspectionGuidePage.title")}
          subtitle={
            (isGuest ? guestApartmentName : apartmentName)
              ? t("inspectionGuidePage.subtitle", {
                  apartmentName: isGuest ? guestApartmentName : apartmentName,
                })
              : undefined
          }
        />

        {/* D3/D39: the honest statement of what this reader may do. The guest collects
            the proofs AND submits them, so they are told that rather than left hunting
            for a button. */}
        <p className="mb-6 rounded-xl bg-blue-50 p-3.5 text-sm leading-relaxed text-blue-800 dark:bg-blue-950/30 dark:text-blue-300">
          {t("inspectionGuidePage.guest.canSubmit")}
        </p>

        {/* D3: the same flow the host runs, fed by the guest's own reads. The shots are
            the link's answer to "what does this stay's proof set consist of", never the
            authed hook's — a guest holds no session for it to read with. */}
        <InspectionGuideFlow
          initialShots={preparedGuestShots}
          isSubmitting={submitMutation.isPending}
          onSubmit={submitGuide}
          onLeave={leaveGuide}
          assets={isGuest ? (guestAssets.data ?? []) : assets}
          referencePhotos={
            (isGuest ? guestReferencePhotos.data?.photos : referencePhotos?.photos) ?? []
          }
        />
      </PageLayout>
    );
  }

  const backToReservation = (
    <BackLink
      to={appPaths.hostReservation}
      params={{ id: apartmentId, reservationId }}
      label={t("inspectionGuidePage.backToReservation")}
    />
  );

  if (reservationLoading || shotsLoading) {
    return (
      <PageLayout size="lg">
        <PageTitle title={t("inspectionGuidePage.title")} />
        <div className="flex items-center gap-2 text-sm text-gray-500 dark:text-gray-400">
          <div className="h-5 w-5 animate-spin rounded-full border-2 border-gray-900 dark:border-gray-100 border-t-transparent" />
          {t("inspectionGuidePage.loading")}
        </div>
      </PageLayout>
    );
  }

  if (reservationError || !reservation) {
    return (
      <PageLayout size="lg">
        <PageTitle
          title={t("inspectionGuidePage.notFound.title")}
          subtitle={t("inspectionGuidePage.notFound.subtitle")}
        />
        {backToReservation}
      </PageLayout>
    );
  }

  // The refusal is explicit, not a silent redirect (the decisions file's "States"
  // section asks for exactly this). Invariant 9: the answer is the helper's, so the
  // page that refuses and the button that offered can never disagree.
  const window = getProofWindowState(reservation, Date.now());

  if (!window.canTakeShots) {
    // D7/D22: the four states split in two. `isProofWindowInactive` answers whether the
    // photos are "no longer needed" (over, or locked) or merely "not yet"; the state picks
    // the subtitle within each family. Nothing here re-derives a date — invariant 10.
    const isInactive = isProofWindowInactive(window.state);

    return (
      <GuideRefusalView
        titleKey={
          isInactive
            ? "inspectionGuidePage.inactive.title"
            : "inspectionGuidePage.unavailable.title"
        }
        subtitleKey={
          isInactive
            ? window.state === "APPROVED"
              ? "inspectionGuidePage.inactive.approved"
              : "inspectionGuidePage.inactive.expired"
            : window.state === "NOT_STARTED"
              ? "inspectionGuidePage.unavailable.notStarted"
              : "inspectionGuidePage.unavailable.tooEarly"
        }
        backLink={backToReservation}
      />
    );
  }

  return (
    <PageLayout size="lg">
      <PageTitle
        title={t("inspectionGuidePage.title")}
        subtitle={
          (isGuest ? guestApartmentName : apartmentName)
            ? t("inspectionGuidePage.subtitle", {
                apartmentName: isGuest ? guestApartmentName : apartmentName,
              })
            : undefined
        }
      />

      <div className="mb-6">{backToReservation}</div>

      {/* Phase 5: the flow is now composed from src/components/host/guide/. The page's
          own responsibilities — the two reads, the window gate, the mutation, the
          toasts, the three invalidations, the back link — are unchanged, and so is the
          prop boundary: the flow takes the shots, the pending flag and the submit
          callback, and nothing else. */}
      <InspectionGuideFlow
        initialShots={preparedShots}
        isSubmitting={submitMutation.isPending}
        onSubmit={submitGuide}
        onLeave={leaveGuide}
        assets={isGuest ? (guestAssets.data ?? []) : assets}
        referencePhotos={
          (isGuest ? guestReferencePhotos.data?.photos : referencePhotos?.photos) ?? []
        }
      />
    </PageLayout>
  );
}
