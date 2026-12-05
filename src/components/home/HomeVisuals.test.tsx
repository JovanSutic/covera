import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";

import { HomeHeroVisual } from "./HomeHeroVisual";
import { HomeProofArtifact } from "./HomeProofArtifact";

describe("home visuals", () => {
  // Invariant 14's accessible half: the hero mockup is decoration. If it ever stops being
  // aria-hidden, a screen reader starts reading a fake interface aloud.
  it("hides the decorative hero mockup from assistive tech", () => {
    const { container } = render(<HomeHeroVisual />);
    const hidden = container.querySelectorAll('[aria-hidden="true"]');

    expect(hidden.length).toBeGreaterThan(0);
  });

  // Every string the artifact renders is a key. A raw English literal here would mean a
  // hardcoded user-facing string (invariant 2 / spec invariant 10).
  it("renders the proof artifact's labels through t()", () => {
    render(<HomeProofArtifact />);

    expect(screen.getByText("proof.artifact.headerLabel")).toBeInTheDocument();
    expect(screen.getByText("proof.artifact.statusLabel")).toBeInTheDocument();
    expect(screen.getByText("proof.artifact.capturedValue")).toBeInTheDocument();
  });

  it("lists all four verified items", () => {
    render(<HomeProofArtifact />);

    for (const key of ["item1", "item2", "item3", "item4"]) {
      expect(screen.getByText(`proof.artifact.${key}`)).toBeInTheDocument();
    }
  });

  it("renders the hero mockup without a data source", () => {
    // No QueryClientProvider and no Router: the visual must mount on its own, which is what
    // keeps `prefetchCoverage.test.ts` green (spec §Data).
    expect(() => render(<HomeHeroVisual />)).not.toThrow();
  });
});
