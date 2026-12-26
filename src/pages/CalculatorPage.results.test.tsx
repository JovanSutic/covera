import { describe, expect, it } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";

import CalculatorPage from "./CalculatorPage";
import {
  FIELDS,
  fieldLabelKey,
  fieldNamesOfStep,
  isNumericKind,
  type CalculatorValues,
  type FieldKey,
} from "@/lib/calculator/fields";
import { FORM_STEPS, type FormStepId } from "@/lib/calculator/types";
import { SCENARIO_A, SCENARIO_B } from "@/lib/calculator/scenarios.test-data";

/**
 * Fills one step. TWO passes, because prep §3's conditionals appear only after their trigger is
 * answered — and a single pass would reach one while it is still unmounted. A conditional that is
 * not mounted yet is skipped rather than dropped from `pending`, so the second pass picks it up.
 */
async function fillStep(
  user: ReturnType<typeof userEvent.setup>,
  step: FormStepId,
  values: CalculatorValues,
): Promise<void> {
  const pending: FieldKey[] = fieldNamesOfStep(step).filter((key) => values[key] !== "");

  for (let pass = 0; pass < 2 && pending.length > 0; pass += 1) {
    for (const key of [...pending]) {
      const spec = FIELDS[key];

      if (isNumericKind(spec.kind)) {
        const field = screen.queryByLabelText(fieldLabelKey(key));

        if (!field) continue;
        await user.clear(field);
        await user.type(field, values[key]);
      } else {
        const combobox = screen.queryByRole("combobox", { name: fieldLabelKey(key) });

        if (!combobox) continue;
        await user.click(combobox);
        const optionKey =
          spec.kind === "yesNo" ? `enum.yesNo.${values[key]}` : `enum.${key}.${values[key]}`;
        await user.click(await screen.findByRole("option", { name: optionKey }));
      }

      pending.splice(pending.indexOf(key), 1);
    }
  }
}

/** The heading that proves the step actually advanced — each one is rendered exactly once. */
const NEXT_HEADING: Record<FormStepId, string> = {
  profile: "section.revenue",
  revenue: "section.costs",
  costs: "section.risks",
  risks: "results.title",
};

/**
 * 20 s, against vitest's 5 s default. Each of these tests walks the whole three-step form once
 * (~30 typed values and ~10 pickers, each re-rendering a page with 35 controlled inputs), and the
 * gate runs every suite in parallel. The assertions are unchanged; only the ceiling moves.
 */
const DRIVING_THE_FORM_MS = 20_000;

/**
 * `delay: null` is not a style choice either: the per-keystroke delay userEvent defaults to is
 * what puts the three tests over even a raised ceiling on a busy machine. The events and their
 * order are identical; only the artificial pause between them goes.
 */
async function runScenario(values: CalculatorValues) {
  const user = userEvent.setup({ delay: null });

  // The router context, because the results view's documentation CTA is a `<Link>` (D32) — a bare
  // render throws "Cannot destructure property 'basename'". The page itself needs nothing else:
  // it renders no route element and reads no match.
  render(
    <MemoryRouter>
      <CalculatorPage />
    </MemoryRouter>,
  );

  for (const step of FORM_STEPS) {
    await fillStep(user, step, values);
    await user.click(
      screen.getByRole("button", { name: step === "risks" ? "nav.calculate" : "nav.next" }),
    );
    await waitFor(() => {
      expect(screen.getByText(NEXT_HEADING[step])).toBeInTheDocument();
    });
  }

  return user;
}

/** The digits in the rendered page, so a currency symbol, a separator or a nbsp cannot break it. */
const renderedDigits = (): string => (document.body.textContent ?? "").replace(/[^0-9]/g, "");

describe("the results view, driven through the real form", () => {
  it("renders scenario A's measured figures and its three boxes (T7)", async () => {
    await runScenario(SCENARIO_A);

    await waitFor(() => {
      expect(screen.getByText("results.title")).toBeInTheDocument();
    });

    // Net monthly 486.75 rounds to 487; net annual 5841; the risk-adjusted year 5663.72 → 5664;
    // gross monthly 1837.5 → 1838.
    expect(renderedDigits()).toContain("487");
    expect(renderedDigits()).toContain("5841");
    expect(renderedDigits()).toContain("5664");
    expect(renderedDigits()).toContain("1838");

    // All three boxes, always.
    expect(screen.getByText("callout.success.title")).toBeInTheDocument();
    expect(screen.getByText("callout.warning.title")).toBeInTheDocument();
    expect(screen.getByText("callout.alert.title")).toBeInTheDocument();

    // A's praise, both cost gaps, and the alert key with the damage history behind it.
    expect(screen.getByText("success.bothInsured")).toBeInTheDocument();
    expect(screen.getByText("warning.otaFeeShare")).toBeInTheDocument();
    expect(screen.getByText("warning.cleaningTurnoverGap")).toBeInTheDocument();
    expect(screen.getByText("risk.unclaimedDamage")).toBeInTheDocument();

    // A's photos are in a gallery, so the documentation note is inside the alert box (prep §4.3).
    expect(screen.getByText("cta.documentation.title")).toBeInTheDocument();

    // No peers exist yet, so the comparison is a reference range and never a percentile (D16).
    expect(screen.getByText("results.benchmark.reference")).toBeInTheDocument();
  }, DRIVING_THE_FORM_MS);

  it("renders scenario B's measured figures, quick total and all (T7, T8)", async () => {
    await runScenario(SCENARIO_B);

    await waitFor(() => {
      expect(screen.getByText("results.title")).toBeInTheDocument();
    });

    // Net monthly 1100.2, net annual 13202.4, risk-adjusted 12555.2448.
    expect(renderedDigits()).toContain("1100");
    expect(renderedDigits()).toContain("13202");
    expect(renderedDigits()).toContain("12555");

    expect(screen.getByText("success.netMarginStrong")).toBeInTheDocument();
    expect(screen.getByText("success.directBookingsStrong")).toBeInTheDocument();
    expect(screen.getByText("warning.cleaningTurnoverGap")).toBeInTheDocument();
    expect(screen.getByText("risk.infrastructureAge")).toBeInTheDocument();

    // The revenue quick total was used, so that section shows the notice instead of its rows.
    expect(screen.getByText("results.quickApplied")).toBeInTheDocument();
  }, DRIVING_THE_FORM_MS);

  it("lists the defaulted fields with a badge, and lets the visitor go back and edit", async () => {
    const user = await runScenario(SCENARIO_A);

    await waitFor(() => {
      expect(screen.getByText("results.title")).toBeInTheDocument();
    });

    expect(screen.getAllByText("results.defaultBadge").length).toBeGreaterThan(0);

    // T6: the mocked t() drops the interpolation, so all four edit affordances share a name.
    // They are in `FORM_STEPS` order, so index 1 is the revenue step — index 0 is the role step.
    const editButtons = screen.getAllByRole("button", { name: "results.editStep" });

    expect(editButtons).toHaveLength(4);
    await user.click(editButtons[1]);

    await waitFor(() => {
      expect(screen.getByLabelText(fieldLabelKey("area_sqm"))).toHaveValue(50);
    });
  }, DRIVING_THE_FORM_MS);
});
