import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { GuideReviewScreen } from "./GuideReviewScreen";

type Props = Parameters<typeof GuideReviewScreen>[0];

/**
 * The source's requirement 3, as seven props: the frame must be dead on arrival, live only
 * after a change, dead again after the upload lands, and must then offer a way out.
 */
function renderScreen(overrides: Partial<Props> = {}) {
  const props: Props = {
    totalCount: 12,
    dirtyCount: 0,
    canSubmit: false,
    isSubmitting: false,
    hasSubmitted: false,
    onSubmit: vi.fn(),
    onLeave: vi.fn(),
    ...overrides,
  };

  render(<GuideReviewScreen {...props} />);

  return props;
}

const submit = () =>
  screen.getByRole("button", { name: "shotGuide.review.submit" });
const leave = () =>
  screen.queryByRole("button", { name: "shotGuide.review.leave" });

describe("GuideReviewScreen — live only when there is something to send", () => {
  it("is disabled on a freshly opened prefilled guide, and says why", () => {
    renderScreen({ dirtyCount: 0, canSubmit: false });

    expect(submit()).toBeDisabled();
    expect(screen.getByText("shotGuide.review.unchanged")).toBeInTheDocument();
  });

  it("is disabled too when the guide is empty and nothing was taken", () => {
    renderScreen({ totalCount: 3, dirtyCount: 0, canSubmit: false });

    expect(submit()).toBeDisabled();
  });

  it("enables on a retake and reports how many photos are new", () => {
    renderScreen({ dirtyCount: 4, canSubmit: true });

    expect(submit()).toBeEnabled();
    expect(screen.getByText("shotGuide.review.retakeOnly")).toBeInTheDocument();
    expect(screen.queryByText("shotGuide.review.unchanged")).not.toBeInTheDocument();
  });

  it("says nothing about counts when every photo is new", () => {
    renderScreen({ totalCount: 2, dirtyCount: 2, canSubmit: true });

    expect(submit()).toBeEnabled();
    expect(screen.queryByText("shotGuide.review.unchanged")).not.toBeInTheDocument();
    expect(screen.queryByText("shotGuide.review.retakeOnly")).not.toBeInTheDocument();
  });

  it("is disabled while the upload is in flight", () => {
    renderScreen({ dirtyCount: 4, canSubmit: true, isSubmitting: true });

    expect(
      screen.getByRole("button", { name: "shotGuide.actions.uploading" }),
    ).toBeDisabled();
  });

  it("is disabled AGAIN after a submit lands, and says so instead of counting", () => {
    renderScreen({ canSubmit: false, hasSubmitted: true });

    expect(submit()).toBeDisabled();
    expect(screen.getByText("shotGuide.review.submitted")).toBeInTheDocument();
    expect(screen.queryByText("shotGuide.review.unchanged")).not.toBeInTheDocument();
  });

  it("hides the way out until the submit has landed", () => {
    renderScreen({ dirtyCount: 4, canSubmit: true });

    expect(leave()).not.toBeInTheDocument();
  });

  it("calls onSubmit while dirty, and onLeave only once the way out exists", async () => {
    const user = userEvent.setup();
    const dirty = renderScreen({ dirtyCount: 4, canSubmit: true });

    await user.click(submit());
    expect(dirty.onSubmit).toHaveBeenCalledTimes(1);
    expect(dirty.onLeave).not.toHaveBeenCalled();

    // A fresh render, in the landed state: the button exists only after a success.
    const landed = renderScreen({ canSubmit: false, hasSubmitted: true });

    await user.click(leave()!);

    expect(landed.onLeave).toHaveBeenCalledTimes(1);
  });
});
