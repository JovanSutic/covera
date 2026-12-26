import { describe, expect, it } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import CalculatorPage from "./CalculatorPage";

/** Opens a picker by its label and clicks one of its options (the `Select` is not a real select). */
async function pick(label: string, option: string): Promise<void> {
  await userEvent.click(screen.getByRole("combobox", { name: label }));
  await userEvent.click(await screen.findByRole("option", { name: option }));
}

/** The four answers step 1 requires before Next advances: a role and three responsibilities. */
async function fillProfileStep(): Promise<void> {
  await pick("field.role.label", "enum.role.owner");
  await pick("field.cleaning_responsibility.label", "enum.cleaning_responsibility.owner");
  await pick("field.repairs_responsibility.label", "enum.repairs_responsibility.owner");
  await pick("field.other_costs_responsibility.label", "enum.other_costs_responsibility.owner");
}

/** The four fields step 2 requires before Next advances. */
const REVENUE_REQUIRED = [
  ["area_sqm", "50"],
  ["avg_nightly_rate", "80"],
  ["occupied_days_month", "20"],
  ["avg_stay_nights", "4"],
] as const;

async function fillRevenueStep(user: ReturnType<typeof userEvent.setup>): Promise<void> {
  // test-setup.ts mocks t() to the key, so every label IS its key.
  for (const [field, value] of REVENUE_REQUIRED) {
    const input = screen.getByLabelText(`field.${field}.label`);

    await user.clear(input);
    await user.type(input, value);
  }
}

/** Walks steps 1 and 2 and lands on the risks step, which every conditional test starts from. */
async function advanceToRisksStep(user: ReturnType<typeof userEvent.setup>): Promise<void> {
  await fillProfileStep();
  await user.click(screen.getByRole("button", { name: "nav.next" }));
  await waitFor(() => {
    expect(screen.getByLabelText("field.area_sqm.label")).toBeInTheDocument();
  });

  await fillRevenueStep(user);
  await user.click(screen.getByRole("button", { name: "nav.next" }));
  await waitFor(() => {
    expect(screen.getByLabelText("field.platform_fee_pct.label")).toBeInTheDocument();
  });

  // Every costs field is optional, so an untouched step advances.
  await user.click(screen.getByRole("button", { name: "nav.next" }));
  await waitFor(() => {
    expect(screen.getByRole("combobox", { name: "field.checkin_mode.label" })).toBeInTheDocument();
  });
}

describe("CalculatorPage", () => {
  it("opens on the role step, with the indicator and only that step's fields", () => {
    render(<CalculatorPage />);

    // The indicator names all five steps; the section heading is its own key, so neither lookup
    // is ambiguous.
    expect(screen.getByText("steps.profile")).toBeInTheDocument();
    expect(screen.getByText("steps.revenue")).toBeInTheDocument();
    expect(screen.getByText("steps.costs")).toBeInTheDocument();
    expect(screen.getByText("steps.risks")).toBeInTheDocument();
    expect(screen.getByText("steps.results")).toBeInTheDocument();
    expect(screen.getByText("section.profile")).toBeInTheDocument();

    expect(screen.getByRole("combobox", { name: "field.role.label" })).toBeInTheDocument();
    expect(screen.queryByLabelText("field.area_sqm.label")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("field.platform_fee_pct.label")).not.toBeInTheDocument();
  });

  it("refuses to advance while a required field is missing, and says so once", async () => {
    const user = userEvent.setup();

    render(<CalculatorPage />);
    await user.click(screen.getByRole("button", { name: "nav.next" }));

    // `getAllByText`, not `getByText`: FOUR required pickers are blank at once, so the same key is
    // on screen four times and a single-element query would throw.
    await waitFor(() => {
      expect(screen.getAllByText("validation.required").length).toBeGreaterThan(0);
    });
    // The page's own message is the one that appears exactly once.
    expect(screen.getByText("errors.fixFields")).toBeInTheDocument();
    // Still on step 1: the revenue fields are not rendered.
    expect(screen.queryByLabelText("field.area_sqm.label")).not.toBeInTheDocument();
  });

  it("advances once the step's required fields are answered (T5)", async () => {
    const user = userEvent.setup();

    render(<CalculatorPage />);
    await fillProfileStep();
    await user.click(screen.getByRole("button", { name: "nav.next" }));

    await waitFor(() => {
      expect(screen.getByLabelText("field.area_sqm.label")).toBeInTheDocument();
    });
    // A later step being incomplete did not block this one.
    expect(screen.queryByText("validation.required")).not.toBeInTheDocument();
  });

  it("keeps every value when the visitor steps back and forward", async () => {
    const user = userEvent.setup();

    render(<CalculatorPage />);
    await fillProfileStep();
    await user.click(screen.getByRole("button", { name: "nav.next" }));
    await waitFor(() => {
      expect(screen.getByLabelText("field.area_sqm.label")).toBeInTheDocument();
    });

    await user.type(screen.getByLabelText("field.area_sqm.label"), "50");
    await user.click(screen.getByRole("button", { name: "nav.back" }));

    // Back on step 1 the role picker still shows the answer it held, rather than resetting to
    // the "not answered" option.
    await waitFor(() => {
      expect(screen.getByRole("combobox", { name: "field.role.label" })).toHaveTextContent(
        "enum.role.owner",
      );
    });

    await user.click(screen.getByRole("button", { name: "nav.next" }));
    await waitFor(() => {
      expect(screen.getByLabelText("field.area_sqm.label")).toHaveValue(50);
    });
  });

  it("reveals step 4's two conditional fields only when their trigger is answered", async () => {
    const user = userEvent.setup();

    render(<CalculatorPage />);
    await advanceToRisksStep(user);

    expect(
      screen.queryByRole("combobox", { name: "field.damage_claim_outcome.label" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("combobox", { name: "field.pre_stay_record_storage.label" }),
    ).not.toBeInTheDocument();

    await pick("field.had_damage_last_12m.label", "enum.had_damage_last_12m.one_two");
    await pick("field.uses_pre_stay_docs.label", "enum.yesNo.yes");

    await waitFor(() => {
      expect(
        screen.getByRole("combobox", { name: "field.damage_claim_outcome.label" }),
      ).toBeInTheDocument();
    });
    expect(
      screen.getByRole("combobox", { name: "field.pre_stay_record_storage.label" }),
    ).toBeInTheDocument();
  });

  it("hides a conditional again and clears the answer it had", async () => {
    const user = userEvent.setup();

    render(<CalculatorPage />);
    await advanceToRisksStep(user);

    await pick("field.uses_pre_stay_docs.label", "enum.yesNo.yes");
    await waitFor(() => {
      expect(
        screen.getByRole("combobox", { name: "field.pre_stay_record_storage.label" }),
      ).toBeInTheDocument();
    });

    await pick(
      "field.pre_stay_record_storage.label",
      "enum.pre_stay_record_storage.live_timestamped",
    );
    await pick("field.uses_pre_stay_docs.label", "enum.yesNo.no");

    await waitFor(() => {
      expect(
        screen.queryByRole("combobox", { name: "field.pre_stay_record_storage.label" }),
      ).not.toBeInTheDocument();
    });

    // Back to "yes": the storage answer is BLANK, not the live value it held before. The picker
    // shows its unset option — `CalculatorField` labels the `""` entry with `enum.unset` — so
    // "cleared" reads as that label rather than as the timestamped value it held a moment ago.
    await pick("field.uses_pre_stay_docs.label", "enum.yesNo.yes");
    await waitFor(() => {
      expect(
        screen.getByRole("combobox", { name: "field.pre_stay_record_storage.label" }),
      ).toHaveTextContent("enum.unset");
    });
  });
});
