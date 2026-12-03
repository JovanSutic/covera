/* eslint-disable @typescript-eslint/no-explicit-any */
import { useCallback, useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { useTranslation } from "react-i18next";

import Typography from "@/components/Typography";
import { DataTable } from "@/components/DataTable";
import { AccessLink } from "@/components/router/AccessLink";
import { useReservations } from "@/lib/api/queries/reservations";
import { useIsMobile } from "@/hooks/useIsMobile";
import {
  formatShortDate,
  formatShortDateWithYear,
} from "@/lib/helpers/formatShortDate";
import { appPaths, buildPath } from "@/lib/router";
import { withLang } from "@/lib/router/lang";
import type { ColumnDef, ReservationRow } from "@/types/component.types";
import { ReservationActionsMenu } from "./ReservationActionsMenu";

interface ReservationsTableProps {
  apartmentId: string;
}

const STATUS_BADGE_CLASSES: Record<string, string> = {
  PENDING_PROOF:
    "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300 border-amber-200 dark:border-amber-800",
  COVERED:
    "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800",
  DISPUTED:
    "bg-rose-100 text-rose-800 dark:bg-rose-900/30 dark:text-rose-300 border-rose-200 dark:border-rose-800",
  RESOLVED:
    "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300 border-blue-200 dark:border-blue-800",
  CLOSED:
    "bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-300 border-gray-200 dark:border-gray-700",
};

/**
 * D25: the per-row tint, keyed by the same five statuses the badge above uses and built
 * from the same colour family, so one status reads as one colour. Light and dark both
 * get a tinted surface — the row is a large area, so the opacity is low.
 */
const STATUS_ROW_CLASSES: Record<string, string> = {
  PENDING_PROOF: "bg-amber-50/60 dark:bg-amber-950/20",
  COVERED: "bg-emerald-50/60 dark:bg-emerald-950/20",
  DISPUTED: "bg-rose-50/60 dark:bg-rose-950/20",
  RESOLVED: "bg-blue-50/60 dark:bg-blue-950/20",
  CLOSED: "bg-gray-50/60 dark:bg-gray-950/20",
};

/**
 * D7/D8: the reusable part only — the read, the columns, the rows, the paging, and the
 * loading / empty / error states. The heading, the description and the create button are
 * the composing page's (D8), which is what lets this table be dropped anywhere that wants
 * a reservations list without also wanting that chrome.
 *
 * D15: the read is the same `useReservations` call the route prefetches, so this is a cache
 * read, not a second request.
 */
export function ReservationsTable({ apartmentId }: ReservationsTableProps) {
  const { t, i18n } = useTranslation("host");
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);

  // D1: the viewport, as a value rather than a class, because the column set is what varies
  // (D4) — not only the styling.
  const isMobile = useIsMobile();

  const {
    data: reservationsResponse,
    isLoading,
    isError,
    error,
  } = useReservations({ apartmentId, page, limit });

  const reservations = useMemo<ReservationRow[]>(() => {
    if (!reservationsResponse) return [];
    return Array.isArray(reservationsResponse)
      ? reservationsResponse
      : (reservationsResponse as any)?.data || [];
  }, [reservationsResponse]);

  // D24: the locale is passed explicitly. It used to be `undefined`, which resolves to the
  // browser's locale rather than the page's — a host reading the German UI on an en-US
  // machine got `Nov 30, 2026` in a German table.
  // D5: the same two helpers D23 introduced, selected by viewport. Mobile is `Nov 30`; desktop
  // keeps the year, because its rows are scanned over a longer horizon and it has the room.
  const formatDate = useCallback(
    (isoString: string) =>
      isMobile
        ? formatShortDate(isoString, i18n.language)
        : formatShortDateWithYear(isoString, i18n.language),
    [i18n.language, isMobile],
  );

  // D14: the row click. `AccessLink` in the guest cell is what gives the row a real
  // <a> — keyboard, middle-click and the 100 ms hover preload — while this handler
  // covers the rest of the row's width.
  const openReservation = useCallback(
    (reservation: ReservationRow) => {
      navigate(
        withLang(
          buildPath(appPaths.hostReservation, {
            id: apartmentId,
            reservationId: reservation.id,
          }),
          i18n.language,
        ),
      );
    },
    [apartmentId, i18n.language, navigate],
  );

  // D4: the mobile set is the first three columns and nothing else — guest, check-in,
  // check-out. The desktop set is today's six, unchanged (D7).
  const columns = useMemo<ColumnDef<ReservationRow>[]>(() => {
    const base: ColumnDef<ReservationRow>[] = [
      {
        header: t("apartmentReservationsManager.columns.guest"),
        accessorKey: (row) => (
          <div>
            <AccessLink
              to={appPaths.hostReservation}
              params={{ id: apartmentId, reservationId: row.id }}
              className="font-medium text-gray-900 dark:text-gray-100 hover:underline"
            >
              {row.guestName}
            </AccessLink>
            {row.guestEmail && (
              <div className="text-gray-500 dark:text-gray-400">
                {row.guestEmail}
              </div>
            )}
          </div>
        ),
      },
      {
        header: t("apartmentReservationsManager.columns.checkIn"),
        accessorKey: (row) => formatDate(row.checkInDatetime),
      },
      {
        header: t("apartmentReservationsManager.columns.checkOut"),
        accessorKey: (row) => formatDate(row.checkOutDatetime),
      },
    ];

    if (isMobile) return base;

    return [
      ...base,
      {
        header: t("apartmentReservationsManager.columns.platformId"),
        accessorKey: (row) => row.platformReservationId || "-",
      },
      {
        header: t("apartmentReservationsManager.columns.status"),
        accessorKey: (row) => {
          const statusLabel = t(
            `apartmentReservationsManager.status.${row.status}`,
            { defaultValue: row.status?.replace(/_/g, " ") },
          );

          return (
            <span
              className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${
                STATUS_BADGE_CLASSES[row.status] ||
                "bg-gray-100 text-gray-800 border-gray-200"
              }`}
            >
              {statusLabel}
            </span>
          );
        },
      },
      {
        header: t("apartmentReservationsManager.columns.actions"),
        className: "text-right w-20",
        accessorKey: (row) => (
          <ReservationActionsMenu reservation={row} apartmentId={apartmentId} />
        ),
      },
    ];
  }, [t, formatDate, apartmentId, isMobile]);

  return (
    <div className="space-y-6">
      {isError && !isLoading && (
        <div className="border border-rose-200 dark:border-rose-900/50 rounded-xl p-6 text-center bg-rose-50/50 dark:bg-rose-950/20">
          <Typography
            type="h4"
            className="text-rose-700 dark:text-rose-400 mb-1"
          >
            {t("apartmentReservationsManager.error.title")}
          </Typography>
          <p className="text-sm text-rose-500 dark:text-rose-400">
            {(error as any)?.message ||
              t("apartmentReservationsManager.error.defaultMessage")}
          </p>
        </div>
      )}

      {!isError && (
        <DataTable
          data={reservations}
          columns={columns}
          isLoading={isLoading}
          onRowClick={openReservation}
          // D6: the status tint is a mobile affordance. Desktop rows stay untinted, as they
          // were before phase 8.
          rowClassName={(row) =>
            isMobile ? (STATUS_ROW_CLASSES[row.status] ?? "") : ""
          }
          pagination={{
            page,
            limit,
            total: reservationsResponse?.pagination.totalItems || 0,
            onPageChange: setPage,
            onLimitChange: (newLimit: number) => {
              setLimit(newLimit);
              setPage(1);
            },
          }}
          emptyMessage={
            <div className="flex flex-col items-center justify-center py-4">
              <Typography
                type="h4"
                className="text-gray-700 dark:text-gray-300 mb-2"
              >
                {t("apartmentReservationsManager.empty.title")}
              </Typography>
              <p className="text-sm text-gray-500 dark:text-gray-400 max-w-md mx-auto">
                {t("apartmentReservationsManager.empty.description")}
              </p>
            </div>
          }
        />
      )}
    </div>
  );
}
