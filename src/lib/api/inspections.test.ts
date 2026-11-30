import { describe, expect, it, vi, beforeEach } from "vitest";

const postInspections = vi.fn();

vi.mock("@/api/generated/requests/sdk.gen", () => ({
  postInspections: (...args: unknown[]) => postInspections(...args),
}));

vi.mock("@/lib/api/api", () => ({
  withAuth: async (extra: Record<string, unknown> = {}) => ({
    baseUrl: "test",
    headers: { Authorization: "Bearer token" },
    ...extra,
  }),
}));

import { createInspection } from "./inspections";

const INSPECTION = {
  id: "33333333-3333-3333-3333-333333333333",
  reservationId: "11111111-1111-1111-1111-111111111111",
  createdAt: "2026-01-02T00:00:00.000Z",
};

describe("createInspection", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("creates the stay's inspection with the bearer session", async () => {
    postInspections.mockResolvedValue({ data: INSPECTION });

    await createInspection({ reservationId: INSPECTION.reservationId });

    const [options] = postInspections.mock.calls[0];
    expect(options.body).toEqual({ reservationId: INSPECTION.reservationId });
    expect(options.headers?.Authorization).toBe("Bearer token");
  });

  it("returns the created inspection", async () => {
    postInspections.mockResolvedValue({ data: INSPECTION });

    await expect(
      createInspection({ reservationId: INSPECTION.reservationId }),
    ).resolves.toEqual(INSPECTION);
  });

  it("passes the abort signal through, so an unmounted section cancels", async () => {
    postInspections.mockResolvedValue({ data: INSPECTION });
    const controller = new AbortController();

    await createInspection({ reservationId: INSPECTION.reservationId }, controller.signal);

    const [options] = postInspections.mock.calls[0];
    expect(options.signal).toBe(controller.signal);
  });
});
