import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { Asset } from "@/api/generated/requests/types.gen";
import { FlagNoticeCard } from "./FlagNoticeCard";

const asset = {
  id: "asset-1",
  asset_type: { code: "sofa", category: "living_room" },
} as unknown as Asset;

function renderCard(overrides: Partial<Parameters<typeof FlagNoticeCard>[0]> = {}) {
  const onAccept = vi.fn();
  const onDecline = vi.fn();

  render(
    <FlagNoticeCard
      state="pending"
      reason="damaged"
      details="The lamp is broken"
      assets={[asset]}
      onAccept={onAccept}
      onDecline={onDecline}
      {...overrides}
    />,
  );

  return { onAccept, onDecline };
}

describe("FlagNoticeCard", () => {
  it("shows the unconfirmed heading and the not-saved-yet notice", () => {
    renderCard();

    expect(screen.getByText("flagNotice.pendingTitle")).toBeInTheDocument();
    expect(screen.getByText("flagNotice.pendingNotice")).toBeInTheDocument();
    expect(screen.queryByText("flagNotice.savedTitle")).not.toBeInTheDocument();
  });

  it("shows the saved heading and no buttons when the report is saved", () => {
    renderCard({ state: "saved" });

    expect(screen.getByText("flagNotice.savedTitle")).toBeInTheDocument();
    expect(screen.queryByText("flagNotice.accept")).not.toBeInTheDocument();
    expect(screen.queryByText("flagNotice.decline")).not.toBeInTheDocument();
  });

  it("renders the reason and the details it was given", () => {
    renderCard();

    expect(screen.getByText("flagContentForm.reasons.damaged.label")).toBeInTheDocument();
    expect(screen.getByText("The lamp is broken")).toBeInTheDocument();
  });

  it("renders no items row when the report names no item", () => {
    renderCard({ assets: [] });

    expect(screen.queryByText("flagNotice.itemsLabel")).not.toBeInTheDocument();
  });

  it("calls onAccept when Accept is clicked", async () => {
    const { onAccept, onDecline } = renderCard();

    await userEvent.click(screen.getByText("flagNotice.accept"));

    expect(onAccept).toHaveBeenCalledTimes(1);
    expect(onDecline).not.toHaveBeenCalled();
  });

  it("calls onDecline when Decline is clicked", async () => {
    const { onAccept, onDecline } = renderCard();

    await userEvent.click(screen.getByText("flagNotice.decline"));

    expect(onDecline).toHaveBeenCalledTimes(1);
    expect(onAccept).not.toHaveBeenCalled();
  });

  it("disables both buttons and says it is sending while accepting", async () => {
    renderCard({ isAccepting: true });

    expect(screen.getByText("flagNotice.accepting")).toBeInTheDocument();
    expect(screen.getByText("flagNotice.accepting").closest("button")).toBeDisabled();
    expect(screen.getByText("flagNotice.decline").closest("button")).toBeDisabled();

    await userEvent.click(screen.getByText("flagNotice.decline")).catch(() => undefined);
  });
});
