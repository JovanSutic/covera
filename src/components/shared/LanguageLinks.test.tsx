import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, useLocation } from "react-router";

import { LanguageLinks } from "./LanguageLinks";

/** The URL is the observable: the i18n instance is global-mocked in `test-setup.ts`. */
function LocationProbe() {
  const location = useLocation();

  return <span data-testid="search">{location.search}</span>;
}

function renderLinks(initialEntry: string) {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <LanguageLinks />
      <LocationProbe />
    </MemoryRouter>,
  );
}

describe("LanguageLinks", () => {
  it("renders the four languages and marks the active one", () => {
    renderLinks("/login?lang=tr");

    for (const label of ["EN", "DE", "TR", "SR"]) {
      expect(screen.getByRole("button", { name: label })).toBeInTheDocument();
    }

    expect(screen.getByRole("button", { name: "TR" })).toHaveAttribute(
      "aria-current",
      "true",
    );
    expect(screen.getByRole("button", { name: "EN" })).not.toHaveAttribute(
      "aria-current",
    );
  });

  it("writes the chosen language into the query string", async () => {
    const user = userEvent.setup();
    renderLinks("/login?lang=en");

    await user.click(screen.getByRole("button", { name: "DE" }));

    expect(screen.getByTestId("search")).toHaveTextContent("lang=de");
  });
});
