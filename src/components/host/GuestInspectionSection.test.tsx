import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { GuestInspectionSection } from "./GuestInspectionSection";
import { reservationQueryKey } from "@/lib/api/queries/reservation";
import { QUERY_ACTIONS } from "@/lib/api/queryKeys";
import type { ActionWindow } from "@/lib/helpers/actionWindows";
import { inspectionGuestUrl } from "@/lib/helpers/inspectionGuestUrl";
import type { Inspection } from "@/api/generated/requests/types.gen";

const { tMock, createInspectionMock, writeText } = vi.hoisted(() => ({
  tMock: vi.fn((key: string) => key),
  createInspectionMock: vi.fn(),
  writeText: vi.fn(),
}));

// The global stub in `test-setup.ts` returns the key and DISCARDS `t`'s interpolation
// options. That is fine for a test that only reads keys, but the guest message IS its
// options: the URL is built here, and this is the only place a rendering test can see it.
// So this file substitutes a `t` that records them. Everything else in the mock is the
// global one, kept so any module in the graph that wants `Trans` still finds it.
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

// The spread is mandatory here, for the reason `IncidentFieldLink.test.tsx` gives: other
// modules import `inspections.ts` and a wholesale replacement would hand them a DIFFERENT
// module. Only the one write this section makes is replaced.
vi.mock("@/lib/api/inspections", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api/inspections")>()),
  createInspection: createInspectionMock,
}));

const RESERVATION_ID = "11111111-1111-1111-1111-111111111111";
const APARTMENT_ID = "22222222-2222-2222-2222-222222222222";
const INSPECTION_ID = "33333333-3333-3333-3333-333333333333";
const GUEST_NAME = "Ada Lovelace";

/** The window the page hands down, which for this section is button 2's. */
const OPEN_WINDOW: ActionWindow = {
  enabled: true,
  tooltipKey: "actionWindows.tooltip.guestInspectionLink",
};

/** The record the guest's link IS: `POST /inspections` answers with exactly this shape. */
function inspection(overrides: Partial<NonNullable<Inspection>> = {}): Inspection {
  return {
    id: INSPECTION_ID,
    reservationId: RESERVATION_ID,
    createdAt: "2026-01-02T00:00:00.000Z",
    ...overrides,
  };
}

function renderSection({
  inspection: record,
  createWindow = OPEN_WINDOW,
}: {
  inspection?: Inspection;
  createWindow?: ActionWindow;
} = {}) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });

  render(
    <QueryClientProvider client={queryClient}>
      <GuestInspectionSection
        reservationId={RESERVATION_ID}
        apartmentId={APARTMENT_ID}
        guestName={GUEST_NAME}
        inspection={record}
        createWindow={createWindow}
      />
    </QueryClientProvider>,
  );

  return { queryClient };
}

const CREATE_LABEL = "reservationPage.guestInspection.create";

/**
 * The create control, reached through its own label rather than by role and name.
 * `ActionButton` gives its tooltip trigger the SAME accessible name it gives the button
 * (`tooltipLabel ?? label`), so `getByRole("button", { name })` matches two elements —
 * and the tooltip trigger is not the control under test.
 */
function createButton(): HTMLButtonElement {
  return screen.getByText(CREATE_LABEL).closest("button") as HTMLButtonElement;
}

beforeEach(() => {
  // Cleared, so the URL assertion below cannot be satisfied by an earlier test's render.
  tMock.mockClear();
  createInspectionMock.mockReset();
  writeText.mockReset();
  createInspectionMock.mockResolvedValue(inspection());
  writeText.mockResolvedValue(undefined);

  // jsdom implements no clipboard at all, so it is defined rather than spied on.
  Object.assign(navigator, { clipboard: { writeText } });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("with no inspection", () => {
  it("offers the link's purpose and its button, and no message", () => {
    renderSection();

    expect(
      screen.getByText("reservationPage.guestInspection.title"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("reservationPage.guestInspection.intro"),
    ).toBeInTheDocument();
    expect(createButton()).toBeInTheDocument();

    // Absent, not empty: with no inspection there is no URL to put in the message, so there
    // is nothing to show — and the section does not claim otherwise.
    expect(
      screen.queryByText("reservationPage.guestMessage.title"),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "guestInspectionMessage.copyButton" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText("reservationPage.guestInspection.inspectionCreated"),
    ).not.toBeInTheDocument();
  });
});

describe("with an inspection", () => {
  it("flags the section and shows the message that carries the link", () => {
    renderSection({ inspection: inspection() });

    // The flag is the section's own statement that the message below exists — the two
    // appear together or not at all.
    expect(
      screen.getByText("reservationPage.guestInspection.inspectionCreated"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("reservationPage.guestMessage.title"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("reservationPage.guestMessage.hint"),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "guestInspectionMessage.copyButton" }),
    ).toBeInTheDocument();
  });

  it("puts the ONE builder's inspection link in the message", () => {
    renderSection({ inspection: inspection() });

    // D4: the message carries `/inspection/<inspectionId>` — the page where the guest sees the
    // photos and flags — built by `inspectionGuestUrl` and not assembled here. It is NOT the
    // grant's guide URL: a grant belongs to a cleaner.
    // D29/D32: the URL now carries the guest's chosen language, which defaults to the page's
    // (`i18n.language`, the "de" this suite's mock reports).
    expect(tMock).toHaveBeenCalledWith(
      "guestInspectionMessage.messageTemplate",
      expect.objectContaining({
        guestName: GUEST_NAME,
        guestInspectionUrl: inspectionGuestUrl({
          inspectionId: INSPECTION_ID,
          origin: window.location.origin,
          lang: "de",
        }),
      }),
    );
  });

  it("D34: renders the message template in the guest's language, not the UI's", () => {
    renderSection({ inspection: inspection() });

    // The same call above, asserted on the option that makes the COPIED text readable to the
    // guest (D35): `lng` overrides the instance default, so the select changes the message.
    expect(tMock).toHaveBeenCalledWith(
      "guestInspectionMessage.messageTemplate",
      expect.objectContaining({ lng: "de" }),
    );
  });

  it("keeps the create button — the flag marks the inspection, it does not replace it", () => {
    renderSection({ inspection: inspection() });

    // The section keeps its shape: the button stays, and the window's rule is what disables it.
    expect(createButton()).toBeInTheDocument();
  });

  it("copies exactly the message it shows", async () => {
    renderSection({ inspection: inspection() });

    const textarea = screen.getByLabelText(
      "reservationPage.guestMessage.title",
    ) as HTMLTextAreaElement;

    await userEvent.click(
      screen.getByRole("button", { name: "guestInspectionMessage.copyButton" }),
    );

    await waitFor(() => {
      expect(writeText).toHaveBeenCalledWith(textarea.value);
    });
  });
});

describe("creating the inspection", () => {
  it("posts the stay's id and refetches the reservation and the apartment's list", async () => {
    const { queryClient } = renderSection();
    queryClient.setQueryData(reservationQueryKey(RESERVATION_ID), {});
    queryClient.setQueryData(
      [...QUERY_ACTIONS.RESERVATIONS_GET_BY_APARTMENT, APARTMENT_ID],
      {},
    );

    await userEvent.click(createButton());

    // D1: the guest's button creates the INSPECTION — not a grant. `POST /special-access` is
    // the cleaner's button's write, and sharing it is what this feature undoes.
    await waitFor(() => {
      expect(createInspectionMock).toHaveBeenCalledWith({
        reservationId: RESERVATION_ID,
      });
    });

    // D10: nothing is remembered here. The flag appears because the reservation the page
    // reads is refetched, so an invalidation that never fires leaves the section stuck.
    await waitFor(() => {
      expect(
        queryClient.getQueryState(reservationQueryKey(RESERVATION_ID))?.isInvalidated,
      ).toBe(true);
      expect(
        queryClient.getQueryState([
          ...QUERY_ACTIONS.RESERVATIONS_GET_BY_APARTMENT,
          APARTMENT_ID,
        ])?.isInvalidated,
      ).toBe(true);
    });
  });

  it("refetches on failure too, so a 409 from another tab self-heals", async () => {
    const { queryClient } = renderSection();
    queryClient.setQueryData(reservationQueryKey(RESERVATION_ID), {});
    createInspectionMock.mockRejectedValue({
      error: { message: "INSPECTION_ALREADY_EXISTS" },
    });

    await userEvent.click(createButton());

    await waitFor(() => {
      expect(
        queryClient.getQueryState(reservationQueryKey(RESERVATION_ID))?.isInvalidated,
      ).toBe(true);
    });
  });

  it("disables the button on the page's window, and states that window's reason", () => {
    renderSection({
      createWindow: {
        enabled: false,
        tooltipKey: "actionWindows.tooltip.notCovered",
      },
    });

    expect(createButton()).toBeDisabled();
    // Invariant 9: the reason is the rule table's, not this component's.
    expect(
      screen.getByText("actionWindows.tooltip.notCovered"),
    ).toBeInTheDocument();
  });
});
