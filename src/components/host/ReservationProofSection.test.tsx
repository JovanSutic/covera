import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { ReservationProofSection } from "./ReservationProofSection";
import { reservationPhotosQueryKey } from "@/lib/api/queries/reservationPhotos";
import { shotsQueryKey } from "@/lib/api/queries/shots";
import type { ProofWindowState } from "@/lib/helpers/proofWindow";
import type {
  ApartmentShot,
  ReservationWithInspection,
  ShotWithAssets,
} from "@/api/generated/requests/types.gen";

const { tMock, approveMock } = vi.hoisted(() => ({
  tMock: vi.fn((key: string) => key),
  approveMock: vi.fn(),
}));

// The global stub in `test-setup.ts` returns the key and DISCARDS `t`'s interpolation
// options. `approveIncomplete`'s whole content is its `count`, so this file substitutes a
// `t` that records them — the same reason `GuestInspectionSection.test.tsx` does.
vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: tMock,
    i18n: {
      changeLanguage: () => new Promise(() => {}),
      language: "de",
    },
    ready: true,
  }),
  Trans: ({ i18nKey }: { i18nKey: string }) => i18nKey,
  initReactI18next: { type: "3rdParty", init: () => {} },
}));

// The spread is mandatory, for the reason `GuestInspectionSection.test.tsx` gives: the
// generated module is shared with the reads in this component's own graph, and a wholesale
// replacement would hand them a different module. Only the one write is replaced.
vi.mock("@/api/generated/requests/sdk.gen", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("@/api/generated/requests/sdk.gen")
  >()),
  postReservationsByIdPhotosApprove: approveMock,
}));

const RESERVATION_ID = "11111111-1111-1111-1111-111111111111";
const APARTMENT_ID = "22222222-2222-2222-2222-222222222222";

function reservation(
  overrides: Partial<ReservationWithInspection> = {},
): ReservationWithInspection {
  return {
    id: RESERVATION_ID,
    apartmentId: APARTMENT_ID,
    platformReservationId: null,
    guestName: "Ada Lovelace",
    guestEmail: null,
    checkInDatetime: "2026-02-01T15:00:00.000Z",
    checkOutDatetime: "2026-02-05T10:00:00.000Z",
    alternativeCheckInDatetime: null,
    alternativeCheckOutDatetime: null,
    hasPhotoProof: false,
    photosApproved: false,
    status: "PENDING_PROOF",
    proofWindowHours: 4,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
}

/**
 * The window the page hands down (invariant 9). `canTakeShots` is set with the state, the
 * way `getProofWindowState` sets it — it is true for `OPEN` and nothing else.
 */
function proofWindow(overrides: Partial<ProofWindowState> = {}): ProofWindowState {
  return {
    state: "OPEN",
    effectiveCheckInDatetime: "2026-02-01T15:00:00.000Z",
    checkInTime: 1_769_950_800_000,
    windowStartTime: 1_769_936_400_000,
    windowEndTime: 1_769_950_800_000,
    windowHours: 4,
    hoursUntilWindow: 0,
    isApproved: false,
    isPast: false,
    isPastEnd: false,
    canTakeShots: true,
    ...overrides,
  };
}

function apartmentShot(id: string): ApartmentShot {
  return {
    id,
    apartmentId: APARTMENT_ID,
    roomLocation: "KITCHEN",
    shotType: "SWEEP_ONLY",
    title: `Shot ${id}`,
    instructions: "",
    assetIds: [],
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  };
}

/** A shot of the photo read: it is only here because it carries an active image. */
function photographed(id: string): ShotWithAssets {
  return {
    id,
    images: [
      {
        id: `image-${id}`,
        apartmentId: APARTMENT_ID,
        shotId: id,
        reservationId: RESERVATION_ID,
        type: "checkin_state",
        storageKey: `key-${id}`,
        uploadedAt: "2026-01-20T10:00:00.000Z",
        status: "active",
        deletedAt: null,
      },
    ],
  } as unknown as ShotWithAssets;
}

/**
 * Both reads the section makes are SEEDED rather than mocked: the hooks are the registered
 * ones, and seeding is how this repo's query tests hand a component its data without a
 * network. `staleTime` keeps them from refetching on mount.
 */
function renderSection({
  photos = [] as ShotWithAssets[],
  shots = [] as ApartmentShot[],
  window: windowOverrides,
  reservation: reservationOverrides,
}: {
  photos?: ShotWithAssets[];
  shots?: ApartmentShot[];
  window?: Partial<ProofWindowState>;
  reservation?: Partial<ReservationWithInspection>;
} = {}) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });

  const record = reservation(reservationOverrides);
  queryClient.setQueryData(reservationPhotosQueryKey(record.id), photos);
  queryClient.setQueryData(shotsQueryKey(record.apartmentId), shots);

  render(
    <QueryClientProvider client={queryClient}>
      <ReservationProofSection
        reservation={record}
        window={proofWindow(windowOverrides)}
        onTakeProofs={() => {}}
      />
    </QueryClientProvider>,
  );

  return { queryClient };
}

const approveButton = () =>
  screen.getByRole("button", { name: "reservationPage.proof.approve" });
const takeProofsButton = () =>
  screen.getByRole("button", { name: "reservationPage.proof.takeProofs" });
const viewProofsButton = () =>
  screen.getByRole("button", { name: "reservationPage.proof.viewProofs" });
const confirmButton = () =>
  screen.getByRole("button", { name: "reservationPage.proof.approveConfirm" });

beforeEach(() => {
  tMock.mockClear();
  approveMock.mockReset();
  approveMock.mockResolvedValue({ data: {} });
});

describe("the Approve photos control", () => {
  it("is disabled while shots are missing, and says how many", () => {
    renderSection({
      shots: [apartmentShot("a"), apartmentShot("b"), apartmentShot("c")],
      photos: [photographed("a"), photographed("b")],
    });

    expect(approveButton()).toBeDisabled();
    expect(
      screen.getByText("reservationPage.proof.approveIncomplete"),
    ).toBeInTheDocument();
    expect(tMock).toHaveBeenCalledWith(
      "reservationPage.proof.approveIncomplete",
      { count: 1 },
    );
  });

  it("is enabled when every shot has a photo and the window is open", () => {
    renderSection({
      shots: [apartmentShot("a"), apartmentShot("b")],
      photos: [photographed("a"), photographed("b")],
    });

    expect(approveButton()).toBeEnabled();
  });

  it("is disabled after check-in, even with every photo in", () => {
    renderSection({
      window: { state: "EXPIRED", canTakeShots: false },
      shots: [apartmentShot("a")],
      photos: [photographed("a")],
    });

    // D14/D29: the window's close IS the check-in, so the host's own deadline is the same
    // instant as the cleaner's. `canTakeShots` is that instant's answer.
    expect(approveButton()).toBeDisabled();
  });

  it("is disabled once approved, and says the photos can no longer change", () => {
    renderSection({
      window: { state: "APPROVED", isApproved: true, canTakeShots: false },
      reservation: { photosApproved: true, status: "COVERED" },
      shots: [apartmentShot("a")],
      photos: [photographed("a")],
    });

    expect(approveButton()).toBeDisabled();
    expect(
      screen.getByText("reservationPage.proof.approvedNotice"),
    ).toBeInTheDocument();
    // The two lines are alternatives, never stacked: an approved collection has nothing
    // missing to report.
    expect(
      screen.queryByText("reservationPage.proof.approveIncomplete"),
    ).not.toBeInTheDocument();
  });

  it("requires the confirmation before it locks anything", async () => {
    const user = userEvent.setup();
    renderSection({
      shots: [apartmentShot("a")],
      photos: [photographed("a")],
    });

    await user.click(approveButton());

    // The lock is one-way (D7), so one stray click must not be able to end a collection.
    expect(
      screen.getByText("reservationPage.proof.approveConfirmBody"),
    ).toBeInTheDocument();
    expect(approveMock).not.toHaveBeenCalled();

    await user.click(confirmButton());

    await waitFor(() => {
      expect(approveMock).toHaveBeenCalledTimes(1);
    });
    expect(approveMock).toHaveBeenCalledWith(
      expect.objectContaining({ path: { id: RESERVATION_ID } }),
    );

    // D49: the dialog closes through the hook's own `onSuccess` callback.
    await waitFor(() => {
      expect(
        screen.queryByText("reservationPage.proof.approveConfirmBody"),
      ).not.toBeInTheDocument();
    });
  });

  it("leaves the two controls that were already here on their own rules", () => {
    renderSection({
      window: { state: "EXPIRED", canTakeShots: false },
      shots: [apartmentShot("a")],
      photos: [photographed("a")],
    });

    // The section still HOLDS STILL (prep §4): all three controls render on every visit,
    // and the two older ones keep exactly the rules they had — `takeProofs` on the window,
    // `viewProofs` on the photos that exist.
    expect(takeProofsButton()).toBeDisabled();
    expect(viewProofsButton()).toBeEnabled();
    expect(approveButton()).toBeInTheDocument();
  });
});
