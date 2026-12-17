import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import type {
  InspectionFlag,
  ShotWithAssets,
} from "@/api/generated/requests/types.gen";
import { GuestFlagList } from "./GuestFlagList";

function flag(overrides: Partial<InspectionFlag> = {}): InspectionFlag {
  return {
    id: "flag-1",
    inspectionId: "insp-1",
    shotId: "shot-1",
    reason: "damaged",
    details: "The lamp is broken",
    reportedByUserId: null,
    status: "pending",
    resolutionNotes: null,
    resolvedAt: null,
    resolvedByUserId: null,
    createdAt: "2026-12-01T10:00:00.000Z",
    updatedAt: "2026-12-01T10:00:00.000Z",
    ...overrides,
  };
}

const shots = [{ id: "shot-1", title: "Living room sweep" }] as ShotWithAssets[];

describe("GuestFlagList", () => {
  it("says nothing was flagged when the list is empty", () => {
    render(<GuestFlagList flags={[]} shots={shots} />);

    expect(screen.getByText("reservationPage.guestFlags.empty")).toBeInTheDocument();
  });

  it("renders one row per flag, naming the shot and the reason", () => {
    render(
      <GuestFlagList
        flags={[flag(), flag({ id: "flag-2", shotId: "shot-9" })]}
        shots={shots}
      />,
    );

    expect(screen.getByText("Living room sweep")).toBeInTheDocument();
    expect(
      screen.getAllByText("guest:flagContentForm.reasons.damaged.label"),
    ).toHaveLength(2);
    expect(screen.queryByText("reservationPage.guestFlags.empty")).not.toBeInTheDocument();
  });

  it("names the reported items, and omits the row when there are none", () => {
    const { rerender } = render(
      <GuestFlagList
        flags={[
          flag({
            assets: [
              { id: "a1", asset_type: { code: "sofa", category: "living_room" } },
            ],
          } as unknown as InspectionFlag),
        ]}
        shots={shots}
      />,
    );

    expect(screen.getByText("reservationPage.guestFlags.itemsLabel")).toBeInTheDocument();
    expect(screen.getByText("assets:asset_types.sofa")).toBeInTheDocument();

    rerender(<GuestFlagList flags={[flag()]} shots={shots} />);

    expect(screen.queryByText("reservationPage.guestFlags.itemsLabel")).not.toBeInTheDocument();
  });

  it("still lists a flag that names no shot, under its own label", () => {
    render(<GuestFlagList flags={[flag({ shotId: null })]} shots={shots} />);

    expect(screen.getByText("reservationPage.guestFlags.noShot")).toBeInTheDocument();
    expect(screen.queryByText("reservationPage.guestFlags.empty")).not.toBeInTheDocument();
  });
});
