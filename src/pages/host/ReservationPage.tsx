import { useNavigate } from "react-router";
import { useTranslation } from "react-i18next";

import PageLayout from "@/components/layout/PageLayout";
import PageTitle from "@/components/PageTitle";
import { ReservationHeader } from "@/components/host/ReservationHeader";
import { ReservationActionsBar } from "@/components/host/ReservationActionsBar";
import { ReservationTimeSection } from "@/components/host/ReservationTimeSection";
import { ReservationProofSection } from "@/components/host/ReservationProofSection";
import { ReservationIncidentSection } from "@/components/host/incident/ReservationIncidentSection";
import { ReservationLinksSection } from "@/components/host/ReservationLinksSection";
import { GuestInspectionSection } from "@/components/host/GuestInspectionSection";
import { SectionCard } from "@/components/shared/SectionCard";
import { useApartmentsHost } from "@/lib/api/queries/apartment";
import { useReservation } from "@/lib/api/queries/reservation";
import { useReservations } from "@/lib/api/queries/reservations";
import { useSpecialAccessList } from "@/lib/api/queries/specialAccess";
import { getActionWindows, SIBLING_LIMIT } from "@/lib/helpers/actionWindows";
import { getProofWindowState } from "@/lib/helpers/proofWindow";
import { grantState } from "@/lib/helpers/specialAccessState";
import { endOfLocalDay } from "@/lib/validations/reservationDates";
import { appPaths, buildPath, useRouteParams } from "@/lib/router";
import { withLang } from "@/lib/router/lang";

export default function ReservationPage() {
  const { t, i18n } = useTranslation("host");
  const navigate = useNavigate();

  const { id, reservationId } = useRouteParams(appPaths.hostReservation) as {
    id: string;
    reservationId: string;
  };

  const { data: reservation, isLoading, isError } = useReservation(reservationId);

  // D15: matched from the section's already-prefetched list. No new request — the
  // `host` route group declares `apartmentsHost`, and prefetchCoverage credits the
  // chain, so this adds no gap.
  const { data: apartments } = useApartmentsHost();
  const apartment = apartments?.find((entry) => entry.id === reservation?.apartmentId);

  // D14: the stay's neighbours in this apartment, which bound the four action windows.
  // Declared on this route (step 8.1), so on an in-app navigation this is a cache read.
  // `SIBLING_LIMIT` is the API's own maximum page size (D26).
  const { data: siblingPage } = useReservations({
    apartmentId: id,
    limit: SIBLING_LIMIT,
  });

  // D2: the same hook and key `ReservationLinksSection` uses, so this is a cache read rather
  // than a second request — the page and the section cannot disagree about whether button 4
  // is blocked by a live grant.
  const { data: grants = [] } = useSpecialAccessList(reservationId);

  const apartmentPath = withLang(
    buildPath(appPaths.hostApartment, { id }),
    i18n.language,
  );

  if (isLoading) {
    return (
      <PageLayout size="lg">
        <PageTitle title={t("reservationPage.title")} />
        <div className="flex items-center gap-2 text-sm text-gray-500 dark:text-gray-400">
          <div className="h-5 w-5 animate-spin rounded-full border-2 border-gray-900 dark:border-gray-100 border-t-transparent" />
          {t("reservationPage.loading")}
        </div>
      </PageLayout>
    );
  }

  // One branch for "no reservation": an unknown id and a reservation the caller
  // cannot read are the same thing to a host — a link that does not work.
  if (isError || !reservation) {
    return (
      <PageLayout size="lg">
        <PageTitle
          title={t("reservationPage.notFound.title")}
          subtitle={t("reservationPage.notFound.subtitle")}
        />
      </PageLayout>
    );
  }

  // Invariant 9: the ONE computation of the window. `now` is captured once per
  // render, exactly as the inline table cell did, and both consumers read this
  // same value — the time section's editability and the proof section's action.
  const now = Date.now();
  const proofWindow = getProofWindowState(reservation, now);

  // D2: the first ACTIVE grant — a used, revoked or expired one is not a link the host can
  // still send. `now` is the page's single clock (invariant 10), not a second one.
  //
  // This answers button 4's rule and nothing else: the guest's section reads
  // `reservation.inspection`, because a grant is a cleaner's credential and the two are
  // indistinguishable objects (both mint `inspection_proof` with this `reservationId`).
  const activeGrant = grants.find((grant) => grantState(grant, now) === "active");

  // The last millisecond of the arrival day, from the BOOKED check-in. `null` when that
  // instant is unusable, which reads as "not editable" rather than "editable forever".
  const checkInDayEnd = endOfLocalDay(reservation.checkInDatetime);

  // Invariant 9: the page's ONE call to the rule table, feeding both link sections — the
  // guest link's button and button 4's. Two calls would be two answers to the same question,
  // and the two buttons' rules share inputs (`status`, the neighbour stays, `now`).
  const windows = getActionWindows({
    reservation: {
      ...reservation,
      // `hasInspection` is derived here because the API's reservation carries the inspection
      // object, not the helper's flag.
      hasInspection: Boolean(reservation.inspection?.id),
      // D2: button 4 is blocked while a live link exists, and this list already answers
      // whether one does.
      hasActiveLink: Boolean(activeGrant),
    },
    siblings: siblingPage?.data ?? [],
    now,
  });

  return (
    <PageLayout size="lg">
      {/* Prep §3. The back link, the guest's name and email, the check-in and the
          apartment's name and address are all in here, which is why there is no
          `PageTitle` and no Guest section any more (D16) — `PageTitle` would render
          the guest name a second time, and a guest opening a shared link has no
          other way to know which apartment the reservation is for. */}
      <div className="space-y-6">
        <ReservationHeader reservation={reservation} apartment={apartment} />

        {/* D17: a toolbar above the sections, not a SectionCard. Prep §3 puts the
            general actions before every section, and a heading on a row of buttons
            would make the first thing on the page read as content. */}
        <ReservationActionsBar
          reservation={reservation}
          apartmentId={id}
          // D17: the page this action is standing on is gone once the reservation
          // is, so the apartment is the only destination that still exists.
          onDeleted={() => navigate(apartmentPath)}
        />

        {/* D17/D18: the access links — button 4 and the list of every link this reservation
            has. Button 2 lives in the Guest inspection section below, beside the message that
            carries its link. Each button reads its own window from the ONE helper. */}
        <ReservationLinksSection
          reservationId={reservationId}
          apartmentId={id}
          now={now}
          specialAccessWindow={windows.specialPhotoAccess}
        />

        <ReservationProofSection
          reservation={reservation}
          window={proofWindow}
          onTakeProofs={() =>
            navigate(
              withLang(
                buildPath(appPaths.inspectionGuide, {
                  apartmentId: id,
                  reservationId,
                }),
                i18n.language,
              ),
            )
          }
        />

        {/* The guest's inspection and the message that carries it, in one section: the message
            IS the link, so the text is absent until the inspection exists — the section itself
            is always here, with its button. The source is the reservation's own `inspection`,
            not the grant list: a grant belongs to a cleaner, and reading one here is what made
            a cleaner's link show up as the guest's. The text is the same
            `guestInspectionMessage.messageTemplate` the table's kebab popover copies. */}
        <GuestInspectionSection
          reservationId={reservationId}
          apartmentId={id}
          guestName={reservation.guestName}
          inspection={reservation.inspection}
          createWindow={windows.guestInspectionLink}
        />

        {/* D2: a compact status report that links to the claim page — the guidance
            copy lives there. `now` is the page's own single clock (D46), and the two
            ids come from the URL, which is also where the section's list read is
            keyed from. */}
        <ReservationIncidentSection
          apartmentId={id}
          reservationId={reservationId}
          now={now}
          siblings={siblingPage?.data ?? []}
          checkOutDatetime={reservation.checkOutDatetime}
          alternativeCheckOutDatetime={reservation.alternativeCheckOutDatetime}
          onOpenClaim={() =>
            navigate(
              withLang(
                buildPath(appPaths.incidentClaim, { id, reservationId }),
                i18n.language,
              ),
            )
          }
        />

        <ReservationTimeSection
          reservationId={reservation.id}
          apartmentId={reservation.apartmentId}
          checkInDatetime={reservation.checkInDatetime}
          checkOutDatetime={reservation.checkOutDatetime}
          alternativeCheckInDatetime={reservation.alternativeCheckInDatetime}
          alternativeCheckOutDatetime={reservation.alternativeCheckOutDatetime}
          // The editor is for recording a late arrival, so it is offered exactly while that
          // is still the host's job: the collection is not yet approved (`isApproved` is the
          // window helper's own answer, not a second derivation — feature 58's D28 moved it
          // from `hasPhotoProof` to `photosApproved`), and the arrival day has not ended.
          // Past midnight the reservation belongs to the next day's stay, and once the host
          // has approved the photos there is nothing left for these two fields to change.
          //
          // The day is the BOOKED check-in's, not the effective one's: the alternative is
          // composed against that date (`localDateFrom(checkInDatetime)`), so anchoring here
          // keeps the bound from moving under the very edit being made.
          canEdit={!proofWindow.isApproved && checkInDayEnd !== null && now <= checkInDayEnd}
        />

        <SectionCard title={t("reservationPage.other.title")}>
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <dt className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide">
                {t("reservationPage.other.platformId")}
              </dt>
              <dd className="text-sm font-mono text-gray-900 dark:text-gray-100 mt-1">
                {reservation.platformReservationId ||
                  t("reservationPage.notAvailable")}
              </dd>
            </div>

            <div>
              <dt className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide">
                {t("reservationPage.other.createdAt")}
              </dt>
              <dd className="text-sm text-gray-900 dark:text-gray-100 mt-1">
                {new Date(reservation.createdAt).toLocaleString()}
              </dd>
            </div>

            <div>
              <dt className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide">
                {t("reservationPage.other.proofWindow")}
              </dt>
              <dd className="text-sm text-gray-900 dark:text-gray-100 mt-1">
                {t("reservationPage.other.proofWindowValue", {
                  hours: proofWindow.windowHours,
                })}
              </dd>
            </div>
          </dl>
        </SectionCard>
      </div>
    </PageLayout>
  );
}
