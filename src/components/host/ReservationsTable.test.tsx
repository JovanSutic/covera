import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen } from "@testing-library/react";

import {
  formatShortDate,
  formatShortDateWithYear,
} from "@/lib/helpers/formatShortDate";
import { MOBILE_MEDIA_QUERY } from "@/hooks/useIsMobile";
import type { ReservationRow } from "@/types/component.types";
import { ReservationsTable } from "./ReservationsTable";

const APARTMENT_ID = "22222222-2222-2222-2222-222222222222";

/**
 * `test-setup.ts` pins the mocked i18n language to "de", and the component formats
 * with `i18n.language`, so the expected date strings are computed with the real
 * helpers rather than hardcoded — the test must not re-encode the format it checks.
 */
const LOCALE = "de";

const CHECK_IN = "2026-11-30T15:00:00.000Z";
const CHECK_OUT = "2026-12-04T10:00:00.000Z";

function row(overrides: Partial<ReservationRow> = {}): ReservationRow {
  return {
    id: "11111111-1111-1111-1111-111111111111",
    guestName: "Ada Lovelace",
    guestEmail: "ada@example.com",
    checkInDatetime: CHECK_IN,
    checkOutDatetime: CHECK_OUT,
    platformReservationId: "AIR-1",
    status: "COVERED",
    ...overrides,
  };
}

const mockUseReservations = vi.fn();

/**
 * Partial mock: `reservationsResource` and the query-key builders stay real, because
 * `src/lib/api/queries/registry.ts` imports them and a full module mock breaks that chain.
 */
vi.mock("@/lib/api/queries/reservations", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api/queries/reservations")>()),
  useReservations: (...args: unknown[]) => mockUseReservations(...args),
}));

vi.mock("react-router", () => ({
  useNavigate: () => vi.fn(),
}));

vi.mock("@/components/router/AccessLink", () => ({
  AccessLink: ({ children }: { children: React.ReactNode }) => (
    <span>{children}</span>
  ),
}));

vi.mock("./ReservationActionsMenu", () => ({
  ReservationActionsMenu: () => <span>kebab</span>,
}));

/**
 * jsdom 26.1.0 has no `matchMedia` at all, so the desktop case must stub `false`
 * rather than rely on the real thing — and the hook's absent-`matchMedia` guard is
 * covered in `src/hooks/useIsMobile.test.ts`.
 */
function stubMatchMedia(matches: boolean) {
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({ matches, media: MOBILE_MEDIA_QUERY, addEventListener: vi.fn(), removeEventListener: vi.fn() })),
  );
}

function renderTable() {
  return render(<ReservationsTable apartmentId={APARTMENT_ID} />);
}

function headerTexts(): string[] {
  return screen
    .getAllByRole("columnheader")
    .map((th) => th.textContent ?? "");
}

beforeEach(() => {
  mockUseReservations.mockReturnValue({
    data: { data: [row()], pagination: { totalItems: 1 } },
    isLoading: false,
    isError: false,
    error: null,
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("ReservationsTable — mobile column set", () => {
  it("renders exactly guest, check-in and check-out below md", () => {
    stubMatchMedia(true);
    renderTable();

    expect(headerTexts()).toEqual([
      "apartmentReservationsManager.columns.guest",
      "apartmentReservationsManager.columns.checkIn",
      "apartmentReservationsManager.columns.checkOut",
    ]);
  });

  it("omits the desktop-only headers below md", () => {
    stubMatchMedia(true);
    renderTable();

    const headers = headerTexts().join("|");
    expect(headers).not.toContain("platformId");
    expect(headers).not.toContain("columns.status");
    expect(headers).not.toContain("columns.actions");
  });

  it("uses the short date format below md", () => {
    stubMatchMedia(true);
    renderTable();

    expect(screen.getByText(formatShortDate(CHECK_IN, LOCALE))).toBeInTheDocument();
    expect(
      screen.queryByText(formatShortDateWithYear(CHECK_IN, LOCALE)),
    ).not.toBeInTheDocument();
  });
});

describe("ReservationsTable — desktop column set", () => {
  it("renders all six headers at md and above, in order", () => {
    stubMatchMedia(false);
    renderTable();

    expect(headerTexts()).toEqual([
      "apartmentReservationsManager.columns.guest",
      "apartmentReservationsManager.columns.checkIn",
      "apartmentReservationsManager.columns.checkOut",
      "apartmentReservationsManager.columns.platformId",
      "apartmentReservationsManager.columns.status",
      "apartmentReservationsManager.columns.actions",
    ]);
  });

  it("keeps the year in dates at md and above", () => {
    stubMatchMedia(false);
    renderTable();

    expect(
      screen.getByText(formatShortDateWithYear(CHECK_IN, LOCALE)),
    ).toBeInTheDocument();
  });
});

describe("ReservationsTable — status row tint", () => {
  it("tints the row by status below md", () => {
    stubMatchMedia(true);
    renderTable();

    const tr = screen.getByText("Ada Lovelace").closest("tr");
    expect(tr).not.toBeNull();
    expect(tr?.className).toContain("bg-emerald-50/60");
  });

  it("leaves the row untinted at md and above", () => {
    stubMatchMedia(false);
    renderTable();

    const tr = screen.getByText("Ada Lovelace").closest("tr");
    expect(tr?.className).not.toContain("bg-emerald-50/60");
  });
});

describe("ReservationsTable — pagination", () => {
  it("renders the pager below md", () => {
    stubMatchMedia(true);
    renderTable();

    expect(
      screen.getByText("dataTable.pagination.pageIndicator"),
    ).toBeInTheDocument();
    expect(screen.getByText("dataTable.pagination.next")).toBeInTheDocument();
  });

  it("renders the pager at md and above", () => {
    stubMatchMedia(false);
    renderTable();

    expect(
      screen.getByText("dataTable.pagination.pageIndicator"),
    ).toBeInTheDocument();
    expect(screen.getByText("dataTable.pagination.next")).toBeInTheDocument();
  });

  it("swaps the column set when the viewport crosses md", () => {
    const listeners = new Set<(e: MediaQueryListEvent) => void>();
    let matches = false;
    vi.stubGlobal(
      "matchMedia",
      vi.fn(() => ({
        get matches() {
          return matches;
        },
        media: MOBILE_MEDIA_QUERY,
        addEventListener: (_: string, l: (e: MediaQueryListEvent) => void) =>
          listeners.add(l),
        removeEventListener: (_: string, l: (e: MediaQueryListEvent) => void) =>
          listeners.delete(l),
      })),
    );

    renderTable();
    expect(screen.getAllByRole("columnheader")).toHaveLength(6);

    act(() => {
      matches = true;
      listeners.forEach((l) => l({ matches: true } as MediaQueryListEvent));
    });

    expect(screen.getAllByRole("columnheader")).toHaveLength(3);
  });
});
