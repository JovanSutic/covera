import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";

import HomePage from "./HomePage";
import { HOME_SECTION_IDS, NAV_SECTIONS } from "@/lib/helpers/homeSections";

describe("HomePage", () => {
  it("renders without a router, a query client or a session", () => {
    // The page is static by design (spec §Data). If this ever throws, a block grew a
    // dependency it must not have.
    expect(() => render(<HomePage />)).not.toThrow();
  });

  it("mounts every declared section", () => {
    const { container } = render(<HomePage />);

    for (const id of HOME_SECTION_IDS) {
      expect(container.querySelector(`#${id}`), `#${id}`).not.toBeNull();
    }
  });

  // Invariant 13, at runtime: the nav's hrefs resolve to sections that are actually here.
  it("has a section for every nav anchor", () => {
    const { container } = render(<HomePage />);

    for (const section of NAV_SECTIONS) {
      expect(
        container.querySelector(`#${section.id}`),
        `nav links to #${section.id}`,
      ).not.toBeNull();
    }
  });

  it("renders the hero headline through t()", () => {
    render(<HomePage />);

    // `test-setup.ts` returns the key, so the h1's text IS the key.
    expect(
      screen.getByRole("heading", { level: 1, name: "hero.headline" }),
    ).toBeInTheDocument();
  });

  it("renders no sticky nav bar of its own", () => {
    const { container } = render(<HomePage />);

    // D1: the anchors are the app Header's, not the page's. A page that renders its own
    // sticky bar would put two bars back on screen.
    //
    // NOT `querySelectorAll("a[href^='#']") === 0`: the page still has in-content anchors
    // (the hero's "See how it works" → #mechanism, the closing banner → #pricing). Those are
    // links INSIDE a section, not a second bar, and they are correct.
    expect(container.querySelector("nav")).toBeNull();
  });

  it("renders the claims block and both mockups on the page", () => {
    const { container } = render(<HomePage />);

    expect(container.querySelector("#claims")).not.toBeNull();
    // The two code-built visuals must not have grown a data dependency (spec §Data).
    expect(container.querySelector("#proof")).not.toBeNull();
    expect(container.querySelector("#hero")).not.toBeNull();
  });
});
