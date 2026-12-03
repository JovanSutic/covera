/* eslint-disable @typescript-eslint/no-explicit-any */
import { useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Camera, FileWarning, Plus } from "lucide-react";
import { toast } from "sonner";
import { useNavigate } from "react-router";

import PageLayout from "@/components/layout/PageLayout";
import PageTitle from "@/components/PageTitle";
import { ActionButton } from "@/components/shared/ActionButton";
import { BackLink } from "@/components/shared/BackLink";
import { SectionCard } from "@/components/shared/SectionCard";
import { StatusChip } from "@/components/shared/StatusChip";
import { AddIncidentItemForm } from "@/components/host/incident/AddIncidentItemForm";
import { ClaimEvidenceExport } from "@/components/host/incident/ClaimEvidenceExport";
import { ClaimFilingPanel } from "@/components/host/incident/ClaimFilingPanel";
import { ClaimGuideLink } from "@/components/host/incident/ClaimGuideLink";
import { IncidentFieldLink } from "@/components/host/incident/IncidentFieldLink";
import { IncidentItemEvidence } from "@/components/host/incident/IncidentItemEvidence";
import { IncidentItemList } from "@/components/host/incident/IncidentItemList";
import { useClaimClock } from "@/hooks/useClaimClock";
import { createIncident } from "@/lib/api/incidentClaims";
import { useApartmentsHost } from "@/lib/api/queries/apartment";
import { useIncident, incidentQueryKey } from "@/lib/api/queries/incident";
import { useIncidents, incidentsQueryKey } from "@/lib/api/queries/incidents";
import { useReservation } from "@/lib/api/queries/reservation";
import { useReservationPhotos } from "@/lib/api/queries/reservationPhotos";
import { useReservations } from "@/lib/api/queries/reservations";
import { getActionWindows, SIBLING_LIMIT } from "@/lib/helpers/actionWindows";
import { assetBeforePhotos } from "@/lib/helpers/assetBeforePhotos";
import {
  claimStatusCopy,
  findIncidentForReservation,
  isIncidentEditable,
} from "@/lib/helpers/claimStatus";
import { appPaths, buildPath, useRouteParams } from "@/lib/router";
import { withLang } from "@/lib/router/lang";
import type {
  IncidentItemWithToken,
  IncidentWithItems,
} from "@/api/generated/requests/types.gen";

/**
 * The claim page. The spec's rows 2 and 3 are this page; phase 8 adds the filing panel
 * that is row 4.
 *
 * The read order is forced by the API:
 *
 *   1. `useIncidents({ apartmentId })` — the apartment's claim list. There is NO
 *      incident-by-reservation endpoint (D11), so this is the only way to learn whether
 *      this reservation has a claim.
 *   2. `findIncidentForReservation` — phase 1's helper picks it out. Both host surfaces
 *      call it, so they cannot match differently.
 *   3. `useIncident(listed?.id)` — the detail, which is what carries `items`. It stays
 *      disabled until step 1 resolves, because the id is not in the URL.
 *
 * `claim = detail ?? listed`: the list's `IncidentWithItems` already has items, so the
 * page paints from the list immediately and refines once the detail lands. The detail is
 * still worth reading — it is the key the item writes invalidate (invariant 7).
 */
export default function IncidentPage() {
  const { t, i18n } = useTranslation("host");
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const { id, reservationId } = useRouteParams(appPaths.incidentClaim) as {
    id: string;
    reservationId: string;
  };

  // D50: `cleanerToken` is returned by the item create and by reissue, and by nothing
  // else — `GET /incidents/{id}` has no token field. So the tokens this session has
  // been handed live here, keyed by item, and are gone on reload. That is the
  // deliberate limit D50 records.
  const [tokens, setTokens] = useState<Record<string, string>>({});

  // D32/D46: ONE clock per page, and it now TICKS. `useClaimClock` owns the only
  // interval in this feature and the only `Date.now()` on this screen — phase 7's
  // render-time read was enough for the link state, but the guest countdown has to
  // move. Every component below still takes `now` as a prop.
  const now = useClaimClock();

  // `reservation` MUST be declared before the `apartmentName` lookup below. The
  // dependency sits inside an arrow function, so it is a *deferred* read — `tsc`
  // cannot see the temporal-dead-zone violation and the gate stays green while the
  // route throws "Cannot access 'reservation' before initialization" at render.
  // Keep this block above the apartment read. `IncidentPage.test.tsx` guards it.
  const {
    data: reservation,
    isLoading: isReservationLoading,
    isError: isReservationError,
  } = useReservation(reservationId);

  // D6/D8: the before photos the reservation already holds. The incident route declares
  // this resource (step 2.3) because `prefetchCoverage.test.ts` compares the hooks a page
  // reads against its route chain — the declaration is a coverage entry, not a prefetch.
  const { data: reservationPhotos } = useReservationPhotos(reservationId);

  // Phase 8's message needs the apartment's NAME, and nothing on the reservation or the
  // incident carries it. The section route already prefetches this list for every host
  // page, so this is the cheap source and `ReservationPage.tsx` uses it for the same
  // lookup.
  const { data: apartments } = useApartmentsHost();
  const apartmentName =
    apartments?.find((entry) => entry.id === reservation?.apartmentId)?.name ?? "";

  // D14: page 1, limit 100, `createdAt desc`. An apartment with more than 100 claims
  // could hide an older one — recorded as a PR deviation.
  const {
    data: incidentsPage,
    isLoading: isListLoading,
    isError: isListError,
  } = useIncidents({ apartmentId: id });

  const listed = findIncidentForReservation<IncidentWithItems>(
    incidentsPage?.data ?? [],
    reservationId,
  );

  // D14: the apartment's other stays, which bound button 1's window in time. Declared on
  // this route (step 9.1), so on an in-app navigation this is a cache read and starts no
  // request. `SIBLING_LIMIT` is the API's own maximum page size (D26).
  const { data: siblingPage } = useReservations({
    apartmentId: id,
    limit: SIBLING_LIMIT,
  });

  const { data: detail } = useIncident(listed?.id);

  const claim = detail ?? listed ?? null;

  // D20 (pre-launch prep): the claim's export is offered once ANY item carries an ACTIVE
  // photo. Derived from the claim the page already holds — this adds no read of its own,
  // and `soft_deleted` evidence is deliberately not evidence the host can still hand over.
  // It must sit ABOVE the loading/not-found early returns: a hook below them is a
  // conditional call and the lint rule fails the gate.
  const hasEvidence = useMemo(
    () =>
      (claim?.items ?? []).some((item) =>
        item.evidence.some(
          (evidence) =>
            evidence.kind === "photo" && evidence.status === "active",
        ),
      ),
    [claim],
  );

  const createMutation = useMutation({
    mutationFn: () => createIncident(reservationId),
    onSuccess: (created) => {
      if (created) {
        // Seed the detail key so the page does not flash its "no claim" state on the
        // way back from the create call.
        queryClient.setQueryData(incidentQueryKey(created.id), created);
      }

      queryClient.invalidateQueries({
        queryKey: incidentsQueryKey({ apartmentId: id }),
      });

      toast.success(t("incidentPage.toasts.created"));
    },
    // D33: the backend's own sentence, not a `code` switch.
    onError: (error: any) => {
      toast.error(error?.error?.message || t("incidentPage.toasts.createError"));
    },
  });

  if (isReservationLoading || isListLoading) {
    return (
      <PageLayout size="lg">
        <PageTitle title={t("incidentPage.title")} />
        <div className="flex items-center gap-2 text-sm text-gray-500 dark:text-gray-400">
          <div className="h-5 w-5 animate-spin rounded-full border-2 border-gray-900 border-t-transparent dark:border-gray-100" />
          {t("incidentPage.loading")}
        </div>
      </PageLayout>
    );
  }

  // One branch for "no reservation": an unknown id and one this host cannot read are the
  // same thing to a host — a link that does not work.
  if (isReservationError || !reservation) {
    return (
      <PageLayout size="lg">
        <PageTitle
          title={t("incidentPage.notFound.title")}
          subtitle={t("incidentPage.notFound.subtitle")}
        />
      </PageLayout>
    );
  }

  const editable = claim !== null && isIncidentEditable(claim);

  // Invariant 9: the ONE computation of both windows this page gates. `now` is the page's
  // own single clock (`useClaimClock`, invariant 10) — this is not a second capture.
  const windows = getActionWindows({
    reservation: {
      ...reservation,
      id: reservationId,
      hasInspection: Boolean(reservation.inspection?.id),
      // D16: "filed" is `guestResponseDeadlineAt !== null` — the deadline existing IS the
      // fact, so no status string is compared.
      claimFiled: claim !== null && claim.guestResponseDeadlineAt !== null,
    },
    siblings: siblingPage?.data ?? [],
    now,
  });
  const claimedAssetIds = claim?.items.map((item) => item.assetId) ?? [];

  return (
    <PageLayout size="lg">
      <div className="space-y-6">
        <BackLink
          to={appPaths.hostReservation}
          params={{ id, reservationId }}
          label={t("incidentPage.backToReservation")}
        />

        <PageTitle
          title={t("incidentPage.title")}
          subtitle={reservation.guestName}
        />

        {isListError && !claim && (
          <SectionCard title={t("incidentPage.title")}>
            <p className="text-sm text-rose-500 dark:text-rose-400">
              {t("incidentPage.listError")}
            </p>
          </SectionCard>
        )}

        {!isListError && !claim && (
          <SectionCard title={t("incidentPage.empty.title")}>
            <div className="flex items-start gap-3">
              <FileWarning className="mt-0.5 h-5 w-5 shrink-0 text-gray-400" />
              <p className="text-sm text-gray-500 dark:text-gray-400">
                {t("incidentPage.empty.body")}
              </p>
            </div>

            {/* The backend enforces one incident per reservation, so this state means
                CREATE, not choose. A second attempt is refused with
                INCIDENT_ALREADY_EXISTS, and the toast carries that sentence. */}
            <div className="mt-4">
              <ActionButton
                variant="primary"
                size="md"
                icon={<Plus className="h-4 w-4 shrink-0" />}
                label={t("incidentPage.empty.create")}
                loading={createMutation.isPending}
                disabled={!windows.startClaim.enabled}
                onClick={() => createMutation.mutate()}
              />
              {!windows.startClaim.enabled && (
                <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
                  {t(windows.startClaim.tooltipKey)}
                </p>
              )}
            </div>
          </SectionCard>
        )}

        {claim && (
          <>
            <SectionCard
              title={t("incidentPage.items.title")}
              action={
                <StatusChip
                  tone={claimStatusCopy(claim.status).tone}
                  label={t(claimStatusCopy(claim.status).labelKey)}
                />
              }
            >
              <IncidentItemList
                items={claim.items}
                renderItemExtra={(item) => (
                  <>
                    <IncidentItemEvidence
                      incidentId={claim.id}
                      item={item}
                      beforePhotos={assetBeforePhotos(reservationPhotos, item.assetId)}
                      readOnly
                    />
                    <IncidentFieldLink
                      incidentId={claim.id}
                      item={item}
                      token={tokens[item.id] ?? null}
                      now={now}
                      onTokenIssued={(token) =>
                        setTokens((previous) => ({
                          ...previous,
                          [item.id]: token,
                        }))
                      }
                    />
                  </>
                )}
              />

              <div className="mt-4 flex flex-wrap items-start gap-3">
                <ActionButton
                  variant="neutral"
                  size="md"
                  icon={<Camera className="h-4 w-4 shrink-0" />}
                  label={t("incidentPage.managePhotos")}
                  disabled={!windows.manageClaimPhotos.enabled}
                  tooltip={t(windows.manageClaimPhotos.tooltipKey)}
                  tooltipLabel={t("incidentPage.managePhotos")}
                  onClick={() =>
                    navigate(
                      withLang(
                        buildPath(appPaths.incidentProofs, {
                          incidentId: claim.id,
                        }),
                        i18n.language,
                      ),
                    )
                  }
                />

                <ClaimEvidenceExport
                  incidentId={claim.id}
                  hasEvidence={hasEvidence}
                />
              </div>
            </SectionCard>

            {/* The add form is offered only while the claim is editable (phase 1's
                `isIncidentEditable`) — past filing the backend refuses an item write, so
                showing the form would be showing an action that cannot succeed. */}
            {editable && (
              <SectionCard title={t("incidentPage.addItem.title")}>
                <AddIncidentItemForm
                  apartmentId={id}
                  incidentId={claim.id}
                  claimedAssetIds={claimedAssetIds}
                  onItemAdded={(created: IncidentItemWithToken) => {
                    if (!created.cleanerToken) return;

                    setTokens((previous) => ({
                      ...previous,
                      [created.id]: created.cleanerToken,
                    }));
                  }}
                />
              </SectionCard>
            )}

            <ClaimFilingPanel
              incident={claim}
              apartmentId={id}
              guestName={reservation.guestName}
              apartmentName={apartmentName}
              checkInDatetime={reservation.checkInDatetime}
              checkOutDatetime={reservation.checkOutDatetime}
              now={now}
            />
            <ClaimGuideLink />
          </>
        )}
      </div>
    </PageLayout>
  );
}