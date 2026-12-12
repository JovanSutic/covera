import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { RouterProvider, createMemoryRouter } from "react-router";

import type {
  ApartmentShot,
  ApartmentWithLocation,
  ReservationWithInspection,
} from "@/api/generated/requests/types.gen";
import * as specialAccess from "@/lib/api/specialAccess";
import InspectionGuidePage from "./InspectionGuidePage";

vi.mock("@/lib/api/specialAccess", async (importOriginal) => {
  const actual = await importOriginal<typeof specialAccess>();

  return {
    ...actual,
    fetchReservationWithAccess: vi.fn(),
    fetchApartmentWithAccess: vi.fn(),
    fetchShotsWithAccess: vi.fn(),
    fetchReservationPhotosWithAccess: vi.fn(),
    fetchAssetsWithAccess: vi.fn(),
    fetchReferencePhotosWithAccess: vi.fn(),
  };
});

/** `useRouteParams(appPaths.inspectionGuide)` THROWS on a malformed param, so these must be
    real uuids — a fixture id like "apartment-1" makes every case fail for the wrong reason. */
const APARTMENT_ID = "11111111-1111-4111-8111-111111111111";
const RESERVATION_ID = "22222222-2222-4222-8222-222222222222";
const ACCESS_ID = "access-token-1";

/** Far enough out that the window has not opened; `proofWindowHours` is 4. */
const FUTURE_CHECK_IN = "2027-06-01T14:00:00.000Z";

/** The apartment the guest's subtitle and the empty-array reads hang off. Every field is
    required, and `externalId` is nullable rather than optional. */
const APARTMENT: ApartmentWithLocation = {
  id: APARTMENT_ID,
  owner: "33333333-3333-4333-8333-333333333333",
  location: {
    id: "44444444-4444-4444-8444-444444444444",
    name: "Belgrade",
    country: "RS",
    type: "city",
    createdAt: "2026-01-01T00:00:00.000Z",
  },
  name: "Test Apartment",
  address: "Test Street 1",
  currency: "EUR",
  externalId: null,
  checkInTime: "15:00",
  checkOutTime: "10:00",
  createdAt: "2026-01-01T00:00:00.000Z",
};

/** ONE shot is enough to make the flow render its strip (`shots.length > 0`). `createdAt`
    and `updatedAt` are required — `addClientId` and `prepopulateShots` receive this object. */
const SHOT: ApartmentShot = {
  id: "55555555-5555-4555-8555-555555555555",
  apartmentId: APARTMENT_ID,
  roomLocation: "KITCHEN",
  shotType: "SWEEP_ONLY",
  title: "Kitchen sweep",
  instructions: "Sweep the kitchen slowly.",
  assetIds: [],
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

function reservation(
  overrides: Partial<ReservationWithInspection> = {},
): ReservationWithInspection {
  return {
    id: RESERVATION_ID,
    apartmentId: APARTMENT_ID,
    platformReservationId: null,
    guestName: "Guest",
    guestEmail: null,
    checkInDatetime: FUTURE_CHECK_IN,
    checkOutDatetime: "2027-06-08T10:00:00.000Z",
    alternativeCheckInDatetime: null,
    alternativeCheckOutDatetime: null,
    hasPhotoProof: false,
    photosApproved: false,
    status: "PENDING_PROOF",
    proofWindowHours: 4,
    createdAt: FUTURE_CHECK_IN,
    updatedAt: FUTURE_CHECK_IN,
    ...overrides,
  };
}

/** The guest branch's six reads. Empty arrays satisfy the array-typed ones, which is why
    only the apartment, the reservation and the one shot need real fields. */
function renderGuest(reservationFixture: ReservationWithInspection) {
  vi.mocked(specialAccess.fetchReservationWithAccess).mockResolvedValue(reservationFixture);
  vi.mocked(specialAccess.fetchApartmentWithAccess).mockResolvedValue(APARTMENT);
  vi.mocked(specialAccess.fetchShotsWithAccess).mockResolvedValue([SHOT]);
  vi.mocked(specialAccess.fetchReservationPhotosWithAccess).mockResolvedValue([]);
  vi.mocked(specialAccess.fetchAssetsWithAccess).mockResolvedValue([]);
  vi.mocked(specialAccess.fetchReferencePhotosWithAccess).mockResolvedValue({ photos: [] });

  const router = createMemoryRouter(
    [
      {
        path: "/inspection-guide/:apartmentId/:reservationId",
        element: <InspectionGuidePage />,
      },
    ],
    {
      initialEntries: [
        `/inspection-guide/${APARTMENT_ID}/${RESERVATION_ID}?accessId=${ACCESS_ID}`,
      ],
    },
  );

  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

describe("the link holder's gate (feature/59, D9)", () => {
  it("shows 'no longer needed' — approved — instead of the flow", async () => {
    renderGuest(reservation({ photosApproved: true }));

    expect(
      await screen.findByText("inspectionGuidePage.inactive.title"),
    ).toBeInTheDocument();
    expect(screen.getByText("inspectionGuidePage.inactive.approved")).toBeInTheDocument();
    // Before this feature a link holder reached the capture flow here; the strip is its proof.
    expect(screen.queryByTestId("guide-photo-strip")).not.toBeInTheDocument();
  });

  it("shows 'no longer needed' — check-in started — instead of the flow", async () => {
    renderGuest(reservation({ checkInDatetime: "2026-01-01T14:00:00.000Z" }));

    expect(
      await screen.findByText("inspectionGuidePage.inactive.title"),
    ).toBeInTheDocument();
    expect(screen.getByText("inspectionGuidePage.inactive.expired")).toBeInTheDocument();
    expect(screen.queryByTestId("guide-photo-strip")).not.toBeInTheDocument();
  });

  it("still renders the flow while the window is open", async () => {
    renderGuest(reservation());

    expect(await screen.findByTestId("guide-photo-strip")).toBeInTheDocument();
    expect(
      screen.queryByText("inspectionGuidePage.inactive.title"),
    ).not.toBeInTheDocument();
  });
});
