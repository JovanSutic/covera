import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { IncidentItemEvidence } from "./IncidentItemEvidence";
import { requiredPhotoTypes } from "@/lib/helpers/incidentEvidence";
import type { IncidentItem } from "@/api/generated/requests/types.gen";

const { uploadIncidentEvidence, removeIncidentEvidence } = vi.hoisted(() => ({
  uploadIncidentEvidence: vi.fn(),
  removeIncidentEvidence: vi.fn(),
}));

// The spread is deliberate: `incidentClaims.ts` is a module the page and the form also
// import, and a wholesale replacement would make this mock a DIFFERENT module from the
// one they get — a divergence that shows up as a puzzling failure in a later phase
// rather than here. `registry.ts`'s `xResource` dereference is the same hazard in the
// query modules; phase 3's test carries that comment.
vi.mock("@/lib/api/incidentClaims", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api/incidentClaims")>()),
  uploadIncidentEvidence,
  removeIncidentEvidence,
}));

/**
 * jsdom implements no `URL.createObjectURL` — the gap the injection seam exists for.
 * Nothing here calls it, but the component's preview path builds image URLs and the
 * stub keeps a stray call from throwing.
 */
beforeEach(() => {
  vi.stubGlobal("URL", {
    ...URL,
    createObjectURL: vi.fn(() => "blob:preview"),
  });
  uploadIncidentEvidence.mockReset();
  removeIncidentEvidence.mockReset();
  uploadIncidentEvidence.mockResolvedValue({ success: true });
  removeIncidentEvidence.mockResolvedValue({ success: true });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

const INCIDENT_ID = "44444444-4444-4444-4444-444444444444";

const ASSET = {
  id: "asset-1",
  name: "Bedroom Curtains",
  roomLocation: "BEDROOM_PRIMARY",
} as IncidentItem["asset"];

function item(overrides: Partial<IncidentItem> = {}): IncidentItem {
  return {
    id: "item-1",
    incidentId: INCIDENT_ID,
    assetId: "asset-1",
    type: "damage",
    status: "link_generated",
    tokenExpiresAt: "2026-11-08T20:00:00.000Z",
    estimatedPlaceholderValueCents: 5000,
    descriptionByCleaner: null,
    createdAt: "2026-11-08T10:00:00.000Z",
    updatedAt: "2026-11-08T10:00:00.000Z",
    asset: ASSET,
    evidence: [],
    photoAllowance: { max: 4, required: 2, attached: 0, remaining: 4 },
    ...overrides,
  };
}

function photo(
  evidenceType: IncidentItem["evidence"][number]["evidenceType"],
  overrides: Partial<IncidentItem["evidence"][number]> = {},
): IncidentItem["evidence"][number] {
  return {
    id: `e-${evidenceType}`,
    incidentItemId: "item-1",
    evidenceType,
    storageKey: "key-1",
    exifCapturedAt: null,
    exifLatitude: null,
    exifLongitude: null,
    status: "active",
    deletedAt: null,
    createdAt: "2026-11-08T11:00:00.000Z",
    kind: "photo",
    ...overrides,
  };
}

function renderPanel(
  subject: IncidentItem,
  renderCapture?: Parameters<typeof IncidentItemEvidence>[0]["renderCapture"],
  beforePhotos?: Parameters<typeof IncidentItemEvidence>[0]["beforePhotos"],
) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <IncidentItemEvidence
        incidentId={INCIDENT_ID}
        item={subject}
        {...(renderCapture === undefined ? {} : { renderCapture })}
        {...(beforePhotos === undefined ? {} : { beforePhotos })}
      />
    </QueryClientProvider>,
  );
}

describe("the slots", () => {
  it("offers four slots for a damage item — its two views and two extras", () => {
    renderPanel(item({ type: "damage" }));

    // Four, and the number is the API's: `photoAllowance.max`. A fifth control
    // would be a guaranteed `MAX_ITEM_PHOTOS_EXCEEDED`.
    expect(
      screen.getAllByRole("button", { name: "incidentPage.evidence.captureFor" }),
    ).toHaveLength(4);
    expect(
      screen.getAllByText("incidentPage.evidence.additionalSlot"),
    ).toHaveLength(2);
  });

  it("offers four slots for a theft item — its one view and three extras", () => {
    renderPanel(item({ type: "theft", photoAllowance: { max: 4, required: 1, attached: 0, remaining: 4 } }));

    expect(
      screen.getAllByRole("button", { name: "incidentPage.evidence.captureFor" }),
    ).toHaveLength(4);
    expect(
      screen.getAllByText("incidentPage.evidence.additionalSlot"),
    ).toHaveLength(3);
  });

  it("fills a slot instead of offering a control for it", () => {
    renderPanel(
      item({
        type: "theft",
        photoAllowance: { max: 4, required: 1, attached: 1, remaining: 3 },
        evidence: [photo("theft_empty_space_photo")],
      }),
    );

    // The required view's slot holds the photo, so three slots remain empty.
    expect(
      screen.getAllByRole("button", { name: "incidentPage.evidence.captureFor" }),
    ).toHaveLength(3);
    // And the required slot is no longer labelled as an extra.
    expect(
      screen.getAllByText("incidentPage.evidence.additionalSlot"),
    ).toHaveLength(3);
  });

  it("does not treat a soft-deleted photo as collected", () => {
    renderPanel(
      item({
        type: "theft",
        evidence: [
          photo("theft_empty_space_photo", {
            status: "soft_deleted",
            deletedAt: "2026-11-08T12:00:00.000Z",
          }),
        ],
      }),
    );

    expect(
      screen.getAllByRole("button", { name: "incidentPage.evidence.captureFor" }),
    ).toHaveLength(4);
    expect(
      screen.queryByRole("button", { name: "incidentPage.evidence.retakeFor" }),
    ).not.toBeInTheDocument();
  });

  it("asks a damage item for one view per required photo type, not for the theft view", () => {
    // The type→view mapping itself is phase 1's (`requiredPhotoTypes`), covered in
    // `incidentEvidence.test.ts`. What this pins is that the panel renders THAT list
    // rather than a hardcoded pair, which the button count alone cannot prove: a panel
    // that always rendered two buttons would pass the damage case.
    renderPanel(item({ type: "theft" }));

    expect(screen.getAllByRole("button", { name: /captureFor|retakeFor/ })).toHaveLength(
      item({ type: "theft" }).photoAllowance.max,
    );
    expect(requiredPhotoTypes("theft")).toEqual(["theft_empty_space_photo"]);
  });
});

describe("the captured photos", () => {
  it("shows an active photo, built from the R2 origin", () => {
    renderPanel(item({ evidence: [photo("damage_photo_wide")] }));

    const image = screen.getByRole("img", {
      name: "incidentPage.evidence.damagePhotoWide",
    });

    expect(image).toHaveAttribute(
      "src",
      `${import.meta.env.VITE_R2_IMAGE_URL}/key-1`,
    );
  });

  it("hides a soft-deleted photo from the strip", () => {
    renderPanel(
      item({
        evidence: [
          photo("damage_photo_wide", {
            status: "soft_deleted",
            deletedAt: "2026-11-08T12:00:00.000Z",
          }),
        ],
      }),
    );

    expect(screen.queryByRole("img")).not.toBeInTheDocument();
  });

  it("removes a photo through the delete write", async () => {
    renderPanel(item({ evidence: [photo("damage_photo_wide")] }));

    await userEvent.click(
      screen.getByRole("button", { name: "incidentPage.evidence.remove" }),
    );

    await waitFor(() => {
      expect(removeIncidentEvidence).toHaveBeenCalledWith(
        INCIDENT_ID,
        "item-1",
        "e-damage_photo_wide",
      );
    });
  });

  it("labels every slot, the extras numbered within their own group", () => {
    renderPanel(item({ evidence: [photo("damage_photo_wide")] }));

    // The required slots carry their view's own name; the extras carry the
    // numbered key. Under `test-setup.ts`'s one-argument `t`, both render as keys.
    expect(
      screen.getAllByText("incidentPage.evidence.damagePhotoWide"),
    ).toHaveLength(1);
    expect(
      screen.getAllByText("incidentPage.evidence.damagePhotoCloseup"),
    ).toHaveLength(1);
    expect(
      screen.getAllByText("incidentPage.evidence.optionalBadge"),
    ).toHaveLength(2);
  });
});

describe("the capture seam", () => {
  it("uploads through the injected control rather than the file input", async () => {
    // D20: the seam exists so a test can drive the real handler without jsdom's
    // missing camera. The injected control here stands in for `ShotStepPanel`'s.
    const renderCapture = vi.fn(
      (evidenceType: string, onCapture: (file: File) => void) => (
        <button
          type="button"
          onClick={() =>
            onCapture(new File(["bytes"], "shot.jpg", { type: "image/jpeg" }))
          }
        >
          capture-{evidenceType}
        </button>
      ),
    );

    renderPanel(item({ type: "theft" }), renderCapture);

    // D6: an extra is filed under an EXISTING type, so the optional slots offer the
    // same type as the required one. That is the decision, not an oversight.
    // Asserted on the RENDER, before the click's re-render calls the seam again.
    expect(renderCapture).toHaveBeenCalledTimes(4);

    await userEvent.click(
      screen.getAllByRole("button", { name: "capture-theft_empty_space_photo" })[0],
    );

    await waitFor(() => {
      expect(uploadIncidentEvidence).toHaveBeenCalledTimes(1);
    });

    const [, itemId, uploads] = uploadIncidentEvidence.mock.calls[0];

    expect(itemId).toBe("item-1");
    expect(uploads[0].evidenceType).toBe("theft_empty_space_photo");
    expect(uploads[0].file).toBeInstanceOf(File);
  });

  it("offers the native file input when no capture control is injected", () => {
    renderPanel(item({ type: "damage" }));

    // No camera in jsdom, but the trigger must exist in the real DOM — that is the
    // whole point of reusing `ShotStepPanel`'s `capture="environment"` pattern.
    expect(document.querySelector('input[type="file"]')).toBeInTheDocument();
  });
});

describe("the before photos", () => {
  const BEFORE = [{ id: "before-1", storageKey: "before-key-1" }];

  it("renders them above the damage strip", () => {
    renderPanel(
      item({ evidence: [photo("damage_photo_wide")] }),
      undefined,
      BEFORE,
    );

    expect(screen.getAllByRole("img")).toHaveLength(2);

    const heading = screen.getByText("incidentPage.evidence.before");
    const damageImage = screen.getByRole("img", {
      name: "incidentPage.evidence.damagePhotoWide",
    });

    expect(
      heading.compareDocumentPosition(damageImage) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("renders no strip when there are none", () => {
    renderPanel(item({ evidence: [photo("damage_photo_wide")] }));

    expect(screen.queryByText("incidentPage.evidence.before")).toBeNull();
  });

  it("has no delete control on a before photo", () => {
    renderPanel(item(), undefined, BEFORE);

    expect(
      screen.queryByRole("button", { name: "incidentPage.evidence.remove" }),
    ).toBeNull();
    expect(screen.getByRole("img")).toBeInTheDocument();
  });

  it("zooms a before photo too", async () => {
    renderPanel(item(), undefined, BEFORE);

    await userEvent.click(
      screen.getByRole("button", { name: "incidentPage.evidence.zoom" }),
    );

    expect(
      screen.getByRole("button", { name: "common.closeZoom" }),
    ).toBeInTheDocument();
  });
});

describe("zooming a photo", () => {
  it("opens the overlay with the clicked photo", async () => {
    renderPanel(item({ evidence: [photo("damage_photo_wide")] }));

    await userEvent.click(
      screen.getByRole("button", { name: "incidentPage.evidence.zoom" }),
    );

    expect(screen.getAllByRole("img")).toHaveLength(2);
    expect(
      screen.getByRole("button", { name: "common.closeZoom" }),
    ).toBeInTheDocument();
  });

  it("closes the overlay through its close control", async () => {
    renderPanel(item({ evidence: [photo("damage_photo_wide")] }));

    await userEvent.click(
      screen.getByRole("button", { name: "incidentPage.evidence.zoom" }),
    );
    await userEvent.click(
      screen.getByRole("button", { name: "common.closeZoom" }),
    );

    expect(screen.getAllByRole("img")).toHaveLength(1);
    expect(
      screen.queryByRole("button", { name: "common.closeZoom" }),
    ).not.toBeInTheDocument();
  });

  it("does not open the overlay from the delete control", async () => {
    renderPanel(item({ evidence: [photo("damage_photo_wide")] }));

    await userEvent.click(
      screen.getByRole("button", { name: "incidentPage.evidence.remove" }),
    );

    expect(
      screen.queryByRole("button", { name: "common.closeZoom" }),
    ).not.toBeInTheDocument();
  });

  it("renders no overlay until a thumbnail is asked for", () => {
    renderPanel(item());

    expect(
      screen.queryByRole("button", { name: "common.closeZoom" }),
    ).not.toBeInTheDocument();
  });
});
