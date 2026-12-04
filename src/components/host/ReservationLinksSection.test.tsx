import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router";

import { ReservationLinksSection } from "./ReservationLinksSection";
import type { SpecialAccess } from "@/api/generated/requests/types.gen";

const { useSpecialAccessList } = vi.hoisted(() => ({ useSpecialAccessList: vi.fn() }));

// The spread is deliberate (`IncidentItemEvidence.test.tsx` carries the same note):
// a wholesale replacement would hand other modules a DIFFERENT module.
vi.mock("@/lib/api/queries/specialAccess", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api/queries/specialAccess")>()),
  useSpecialAccessList,
}));

const NOW = Date.parse("2026-06-15T12:00:00.000Z");

function grant(overrides: Partial<SpecialAccess> = {}): SpecialAccess {
  return {
    id: "g1",
    accessId: "abc123",
    scope: "inspection_proof",
    apartmentId: "a1",
    reservationId: "r1",
    incidentItemId: null,
    expiresAt: new Date(NOW + 60 * 60 * 1000).toISOString(),
    revokedAt: null,
    usedAt: null,
    createdAt: new Date(NOW - 60 * 60 * 1000).toISOString(),
    ...overrides,
  };
}

function renderSection(grants: SpecialAccess[]) {
  useSpecialAccessList.mockReturnValue({
    data: grants,
    isLoading: false,
    isError: false,
  });

  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <ReservationLinksSection
          reservationId="r1"
          apartmentId="a1"
          now={NOW}
          specialAccessWindow={{
            enabled: true,
            tooltipKey: "actionWindows.tooltip.specialPhotoAccess",
          }}
        />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("the access links card", () => {
  it("shows only the newest link", () => {
    renderSection([
      grant({ id: "newer", accessId: "newer-id", createdAt: "2026-06-15T11:00:00.000Z" }),
      grant({ id: "older", accessId: "older-id", createdAt: "2026-06-15T09:00:00.000Z" }),
    ]);

    // `accessLinkUrl` puts the accessId in the query string, so the link input's
    // value identifies the grant.
    //
    // TWO inputs are in the DOM, not one: the older grant's row is inside the
    // disclosure, and a CLOSED `<details>` keeps its nodes in the DOM. What makes
    // "display only the last link" true is that the disclosure is closed and the
    // newest row comes first.
    const links = screen.getAllByLabelText("reservationPage.links.label");

    expect(links).toHaveLength(2);
    expect((links[0] as HTMLInputElement).value).toContain("newer-id");
    expect(document.querySelector("details")?.open).toBe(false);
  });

  it("keeps the older links reachable, so a live one can still be revoked", () => {
    renderSection([
      grant({ id: "newer", accessId: "newer-id", createdAt: "2026-06-15T11:00:00.000Z" }),
      grant({ id: "older", accessId: "older-id", createdAt: "2026-06-15T09:00:00.000Z" }),
    ]);

    expect(
      screen.getByText("reservationPage.links.olderLinks"),
    ).toBeInTheDocument();
  });

  it("states no status while the link is active", () => {
    renderSection([grant({ accessId: "active-id" })]);

    // D17: an active link's chip is noise. `grantStateLabelKey("active")` is the
    // string that would appear if it were rendered.
    expect(
      screen.queryByText("reservationPage.links.state.active"),
    ).not.toBeInTheDocument();
  });

  it("states the status once the link has expired", () => {
    renderSection([
      grant({
        accessId: "expired-id",
        expiresAt: new Date(NOW - 1000).toISOString(),
      }),
    ]);

    expect(
      screen.getByText("reservationPage.links.state.expired"),
    ).toBeInTheDocument();
  });

  it("renders no links and no disclosure without a grant", () => {
    renderSection([]);

    expect(
      screen.queryByLabelText("reservationPage.links.label"),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText("reservationPage.links.olderLinks"),
    ).not.toBeInTheDocument();
  });
});
