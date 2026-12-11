import { useState } from "react";
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import type {
  Asset,
  ReferencePhoto,
} from "@/api/generated/requests/types.gen";
import type { CapturedApartmentShot } from "@/lib/api/submitPhotoProofs";
import {
  advanceCursor,
  capturedCount,
  confirmationIndex,
  isCaptured,
  isViewingEarlierStep,
  selectStep,
} from "@/lib/helpers/guideFlow";
import { useCapturedShots } from "./useCapturedShots";
import { ShotStepPanel } from "./ShotStepPanel";

function threePending(): CapturedApartmentShot[] {
  return [0, 1, 2].map((index) => ({
    id: `shot-${index}`,
    apartmentId: "apartment-1",
    roomLocation: "KITCHEN",
    shotType: "SWEEP_ONLY",
    title: `Shot ${index}`,
    instructions: `Instructions ${index}`,
    assetIds: [],
    createdAt: "2026-09-01T14:00:00.000Z",
    updatedAt: "2026-09-01T14:00:00.000Z",
  }));
}

/**
 * The phase-5 orchestrator's state, in miniature: the same helper calls in the same
 * order, so this test fails if the flow's rules change even though the orchestrator does
 * not exist yet.
 *
 * D30: there is no camera flag. The panel is the flow's only step view and its camera
 * control is the native camera's trigger, so the injected stub below replaces that control
 * rather than standing in for a screen the flow switches to.
 */
function Harness({
  initial,
  requiredAssets = [],
  referencePhoto,
}: {
  initial: CapturedApartmentShot[];
  requiredAssets?: Asset[];
  referencePhoto?: ReferencePhoto;
}) {
  const { shots, capture } = useCapturedShots(initial);
  const [cursorIndex, setCursorIndex] = useState(0);
  const [viewedIndex, setViewedIndex] = useState(0);

  // Invariant 9, mirrored from the flow: `cursorIndex === shots.length` is the only index
  // for which `shots[viewedIndex]` is undefined, so the branch has to come first.
  const confirmation = confirmationIndex(shots);
  const isOnConfirmation = viewedIndex === confirmation;
  const shot = isOnConfirmation ? undefined : shots[viewedIndex];

  /** What phase 5's `PhotoStrip` calls when a captured item is tapped. */
  const openStep = (index: number) => {
    setViewedIndex(selectStep(shots, index, cursorIndex));
  };

  return (
    <div>
      {/* The strip's two jobs, as two buttons: jump to step 0 or to step 1. */}
      <button type="button" onClick={() => openStep(0)}>
        stub-jump-0
      </button>
      <button type="button" onClick={() => openStep(1)}>
        stub-jump-1
      </button>

      {isOnConfirmation ? null : (
        <ShotStepPanel
          shot={shot as CapturedApartmentShot}
          shotIndexInRoom={viewedIndex + 1}
          roomShotCount={shots.length}
          completedCount={capturedCount(shots)}
          totalCount={shots.length}
          isCaptured={isCaptured(shot)}
          isViewingEarlierStep={isViewingEarlierStep(cursorIndex, viewedIndex)}
          hasNextStep={cursorIndex < confirmation}
          disabled={false}
          onCapture={(url, file) => {
            capture(viewedIndex, url, file);
          }}
          onNext={() => {
            const next = advanceCursor(shots, cursorIndex);
            const target = next === cursorIndex ? cursorIndex + 1 : next;
            setCursorIndex(target);
            setViewedIndex(target);
          }}
          onGoToCurrent={() => {
            setViewedIndex(cursorIndex);
          }}
          renderCamera={(onCapture) => (
            <button
              type="button"
              onClick={() => onCapture("blob:preview", new File([], "a.jpg"))}
            >
              stub-shutter
            </button>
          )}
          requiredAssets={requiredAssets}
          referencePhoto={referencePhoto}
        />
      )}
    </div>
  );
}

const shutter = () => screen.getByRole("button", { name: "stub-shutter" });
const next = () => screen.getByRole("button", { name: "shotGuide.actions.next" });
// No `retake`/`openCamera` helpers: the injected stub REPLACES the panel's camera control,
// label included, so `shotGuide.camera.*` is never in this test's DOM. The control's own
// presence is asserted through `shutter()`, and its label is pinned by phase 2/3 markup.
const goToCurrent = () =>
  screen.getByRole("button", { name: "shotGuide.actions.goToCurrent" });
const jumpTo = (index: number) =>
  screen.getByRole("button", { name: `stub-jump-${index}` });

/**
 * The progress counter. `test-setup.ts` global-mocks `react-i18next` with a
 * single-argument `t`, so the interpolation options are dropped and the counter's own
 * value never reaches the DOM — it is asserted by its key. The value it is fed
 * (`capturedCount`) is pinned by `guideFlow.test.ts` instead (invariant 9).
 */
const progress = () => screen.getByText("shotGuide.header.completedCount");

describe("the step's capture state", () => {
  it("shows the step panel, with Next disabled until the photo exists", async () => {
    const user = userEvent.setup();
    render(<Harness initial={threePending()} />);

    expect(screen.getByText("Shot 0")).toBeInTheDocument();
    expect(next()).toBeDisabled();

    await user.click(shutter());

    expect(next()).toBeEnabled();
  });

  it("shows the captured photo large in the panel, with the camera control still on screen", async () => {
    const user = userEvent.setup();
    render(<Harness initial={threePending()} />);

    await user.click(shutter());

    expect(screen.getByRole("img", { name: "Shot 0" })).toHaveAttribute(
      "src",
      "blob:preview",
    );
    // D30: the control is the native camera's trigger and is always mounted — the capture
    // does not swap the panel for a different view, which was the defect this phase fixes.
    expect(shutter()).toBeInTheDocument();
  });

  it("does NOT move the cursor on capture — the host stays on the captured step (D2)", async () => {
    const user = userEvent.setup();
    render(<Harness initial={threePending()} />);

    await user.click(shutter());

    expect(screen.getByText("Shot 0")).toBeInTheDocument();
    expect(progress()).toBeInTheDocument();
  });

  it("advances to the next pending step on Next", async () => {
    const user = userEvent.setup();
    render(<Harness initial={threePending()} />);

    await user.click(shutter());
    await user.click(next());

    expect(screen.getByText("Shot 1")).toBeInTheDocument();
    expect(shutter()).toBeInTheDocument();
  });

  it("retaking replaces the step's photo rather than adding one", async () => {
    const user = userEvent.setup();
    render(<Harness initial={threePending()} />);

    await user.click(shutter());
    await user.click(shutter());

    // Two captures on the same step: the heading is unchanged and Next is enabled, which
    // can only be the one step carrying a photo. That the counter still reads 1 of 3 is
    // `capturedCount`'s guarantee, pinned in `guideFlow.test.ts`.
    expect(screen.getByText("Shot 0")).toBeInTheDocument();
    expect(next()).toBeEnabled();
    expect(progress()).toBeInTheDocument();
  });

  it("offers Go to current step, and no Next, while viewing an earlier captured step (D4)", async () => {
    const user = userEvent.setup();
    render(<Harness initial={threePending()} />);

    // Capture 0, advance to 1. The cursor is now on 1; 0 is behind it and captured.
    await user.click(shutter());
    await user.click(next());

    await user.click(jumpTo(0));

    expect(screen.getByText("Shot 0")).toBeInTheDocument();
    expect(goToCurrent()).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "shotGuide.actions.next" })).not.toBeInTheDocument();
  });

  it("returns to the cursor on Go to current step, and Next comes back", async () => {
    const user = userEvent.setup();
    render(<Harness initial={threePending()} />);

    await user.click(shutter());
    await user.click(next());
    await user.click(jumpTo(0));
    await user.click(goToCurrent());

    expect(screen.getByText("Shot 1")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "shotGuide.actions.goToCurrent" })).not.toBeInTheDocument();
    expect(next()).toBeInTheDocument();
  });

  it("opens a pending step read-only — its camera control, and a disabled Next", async () => {
    const user = userEvent.setup();
    render(<Harness initial={threePending()} />);

    // Step 1 is pending, so `openStep(1)` is a no-op for selection... but the jump button
    // exercises the same helper. Capture 0 first so the cursor is behind it, then jump.
    await user.click(shutter());
    await user.click(next());
    await user.click(jumpTo(1));

    // 1 is the cursor and is pending: the control is there to take the photo, and nothing
    // offers to move on until it is taken.
    expect(screen.getByText("Shot 1")).toBeInTheDocument();
    expect(shutter()).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "shotGuide.actions.goToCurrent" })).not.toBeInTheDocument();
    expect(next()).toBeDisabled();
  });

  it("offers Next on the last pending step — prep §3's change (was: no Next, and a hint)", async () => {
    const user = userEvent.setup();
    render(<Harness initial={threePending()} />);

    await user.click(shutter());
    await user.click(next());
    await user.click(shutter());
    await user.click(next());

    expect(screen.getByText("Shot 2")).toBeInTheDocument();
    // Next is on screen now, and — because step 2 has no photo yet — still disabled (D5).
    expect(next()).toBeDisabled();
    expect(
      screen.queryByText("shotGuide.actions.takePhotoFirst"),
    ).not.toBeInTheDocument();

    await user.click(shutter());

    expect(next()).toBeEnabled();
  });

  it("never lands the cursor past the confirmation", async () => {
    const user = userEvent.setup();
    render(<Harness initial={threePending()} />);

    await user.click(shutter());
    await user.click(next());
    await user.click(shutter());
    await user.click(next());
    await user.click(shutter());
    await user.click(next());

    // Every photo is captured, so the harness's cursor has stepped onto the confirmation
    // (index 3). This is the last step the harness can reach — `advanceCursor` never moves
    // past it, and `cursorIndex + 1` is guarded by `next === cursorIndex`.
    expect(screen.queryByText("Shot 3")).not.toBeInTheDocument();
  });
});

const asset = (name: string, code: string) =>
  ({ id: name, name, isActive: true, asset_type: { code } }) as Asset;

describe("the unified shot card (D37–D42)", () => {
  it("renders the shot's instructions as text, not behind a trigger", () => {
    const shots = threePending();
    shots[0] = { ...shots[0], instructions: "Stand at the door" };

    const { unmount } = render(<Harness initial={shots} />);

    // The text is a section of the card now. The `DescriptionTooltip` that used to hold
    // it — and the trigger it rendered — are gone, which is what this case pins.
    expect(screen.getByText("Stand at the door")).toBeInTheDocument();
    expect(screen.queryByLabelText(/instructions/i)).not.toBeInTheDocument();

    // The head of the section is the instruction to follow it, and the shot type's own
    // sentence sits between that head and the shot's text. The old label/subtitle pair is
    // gone: `instructionsSubtitle` must not be rendered, and its key no longer exists in
    // any locale, so the lookup below would fail on the component, not on the mock.
    expect(screen.getByText("shotGuide.card.instructionsTitle")).toBeInTheDocument();
    expect(
      screen.queryByText("shotGuide.card.instructionsSubtitle"),
    ).not.toBeInTheDocument();
    expect(
      screen.getByText("shotGuide.typeExplanations.SWEEP_ONLY"),
    ).toBeInTheDocument();

    // The empty state moved here with the text: the key stays, its home is the section.
    unmount();
    const blank = threePending();
    blank[0] = { ...blank[0], instructions: "" };
    render(<Harness initial={blank} />);

    expect(screen.getByText("shotGuide.instructions.empty")).toBeInTheDocument();
  });

  it("lists the required assets by their translated TYPE, not by name, and says so when none are linked", () => {
    const { unmount } = render(
      <Harness
        initial={threePending()}
        requiredAssets={[
          asset("Ikea Kivik 3-seat grey", "SOFA_COUCH"),
          asset("Persian runner", "CARPET_RUG"),
        ]}
      />,
    );

    // The key is asserted, not the English: `test-setup.ts` mocks `t` to return its key, so
    // these two lines are what pins the lookup to `asset_types.<asset_type.code>` — the same
    // lookup `ShotStudioFlow` makes. The asset's own name must not appear: a photographer
    // reads "Sofa & Couch", which means something, not a product name that does not.
    expect(screen.getByText("asset_types.SOFA_COUCH")).toBeInTheDocument();
    expect(screen.getByText("asset_types.CARPET_RUG")).toBeInTheDocument();
    expect(screen.queryByText("Ikea Kivik 3-seat grey")).not.toBeInTheDocument();
    expect(screen.queryByText("Persian runner")).not.toBeInTheDocument();

    // An empty list is a statement about the shot, not a failure to load — the page owns
    // the loading and error branches, and this component must not grow one.
    unmount();
    render(<Harness initial={threePending()} requiredAssets={[]} />);

    expect(screen.getByText("shotGuide.card.requiredEmpty")).toBeInTheDocument();
  });

  it("renders the reference photo's signed URL verbatim, and says so when there is none", () => {
    const referencePhoto: ReferencePhoto = {
      shotId: "shot-0",
      storageKey: "proofs/last-stay.jpg",
      downloadUrl: "https://r2.example.com/proofs/last-stay.jpg?sig=abc",
    };

    const { unmount } = render(
      <Harness initial={threePending()} referencePhoto={referencePhoto} />,
    );

    const img = screen.getByRole("img", { name: "shotGuide.card.referenceAlt" });

    // D40: `downloadUrl` is a signed absolute URL and is used AS-IS. Prefixing it with
    // the bucket base — the pattern for a bare `storageKey` — would break the signature.
    expect(img).toHaveAttribute("src", referencePhoto.downloadUrl);
    expect(img.getAttribute("src")).not.toBe(
      `${import.meta.env.VITE_R2_IMAGE_URL}/${referencePhoto.storageKey}`,
    );

    unmount();
    render(<Harness initial={threePending()} />);

    expect(screen.getByText("shotGuide.card.referenceEmpty")).toBeInTheDocument();
  });
});