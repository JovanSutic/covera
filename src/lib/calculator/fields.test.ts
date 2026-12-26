import { describe, expect, it } from "vitest";
import {
  EMPTY_VALUES,
  FIELDS,
  FIELD_KEYS,
  NUMERIC_KEYS,
  REQUIRED_ENUM_KEYS,
  STEP_FIELDS,
  breakdownKeys,
  fieldNamesOfStep,
  fieldOptionKey,
  hasLineItemValue,
  lineItemKeys,
  quickTotalKey,
  type CalculatorValues,
  type FieldKey,
} from "./fields";
import { FORM_STEPS } from "./types";

const ALL: FieldKey[] = [...FIELD_KEYS];

describe("the calculator field table", () => {
  it("holds 44 fields and lists each of them once", () => {
    expect(ALL).toHaveLength(44);
    expect(new Set(ALL).size).toBe(44);
  });

  it("gives every field exactly one step, and every step's fields a spec", () => {
    const declared = FORM_STEPS.flatMap((step): FieldKey[] => [...STEP_FIELDS[step]]);

    expect([...declared].sort()).toEqual([...ALL].sort());
    expect(new Set(declared).size).toBe(declared.length);
  });

  it("keeps prep §3's step sizes and order, with the role step in front", () => {
    expect(fieldNamesOfStep("profile")).toHaveLength(4);
    expect(fieldNamesOfStep("revenue")).toHaveLength(10);
    expect(fieldNamesOfStep("costs")).toHaveLength(14);
    expect(fieldNamesOfStep("risks")).toHaveLength(16);
    expect(fieldNamesOfStep("profile")[0]).toBe("role");
    expect(fieldNamesOfStep("revenue")[0]).toBe("area_sqm");
    expect(fieldNamesOfStep("revenue")[9]).toBe("quick_monthly_revenue");
  });

  it("asks for a role and all three responsibilities before anything else", () => {
    expect(fieldNamesOfStep("profile")).toEqual([
      "role",
      "cleaning_responsibility",
      "repairs_responsibility",
      "other_costs_responsibility",
    ]);
    expect(FIELDS.role.options).toEqual(["owner", "operator"]);
    expect(FIELDS.cleaning_responsibility.options).toEqual(["owner", "operator", "shared"]);
  });

  it("keeps the fire questions separate from the pets-and-events one", () => {
    // Smoking used to hide inside `pets_smoking_events`, which is how a fire hazard could be
    // reported as a house rule with no consequence.
    expect(FIELDS.smoking_allowed.kind).toBe("yesNo");
    expect(FIELDS.fire_extinguisher.kind).toBe("yesNo");
    expect(FIELDS.pets_and_events.kind).toBe("yesNo");
    expect(FIELDS.host_cancellations_12m.options).toEqual(["none", "one_two", "three_plus"]);
  });

  it("gives revenue and costs one quick total each, and the other two steps none", () => {
    expect(quickTotalKey("revenue")).toBe("quick_monthly_revenue");
    expect(quickTotalKey("costs")).toBe("quick_monthly_costs");
    expect(quickTotalKey("risks")).toBeNull();
    // The role step is four answers about who is who: nothing there is a total.
    expect(quickTotalKey("profile")).toBeNull();
  });

  it("marks line items only where a quick total exists", () => {
    expect(lineItemKeys("risks")).toEqual([]);
    expect(lineItemKeys("revenue")).toContain("guest_cleaning_fee");
    expect(lineItemKeys("costs")).toContain("cleaning_cost_monthly");
    expect(lineItemKeys("revenue")).not.toContain("area_sqm");
  });

  it("keeps a bookings share out of the revenue line items (T8)", () => {
    // Entering a share must not discard a monthly revenue total the visitor typed.
    expect(lineItemKeys("revenue")).toEqual([
      "highest_nightly_rate",
      "lowest_nightly_rate",
      "guest_cleaning_fee",
      "extra_guest_fee",
    ]);
    expect(lineItemKeys("costs")).toHaveLength(13);
    expect(lineItemKeys("profile")).toEqual([]);
  });

  it("excludes the quick total from the results breakdown", () => {
    expect(breakdownKeys("costs")).not.toContain("quick_monthly_costs");
    expect(breakdownKeys("revenue")).not.toContain("quick_monthly_revenue");
    expect(breakdownKeys("costs")).toHaveLength(13);
  });

  it("switches a step to itemized mode as soon as one line item has a value (D7)", () => {
    const untouched: CalculatorValues = { ...EMPTY_VALUES, quick_monthly_costs: "900" };

    expect(hasLineItemValue("costs", untouched)).toBe(false);
    expect(hasLineItemValue("costs", { ...untouched, utilities_monthly: "180" })).toBe(true);
    expect(
      hasLineItemValue("costs", { ...untouched, utilities_monthly: "   " }),
    ).toBe(false);
  });

  it("splits the keys into numeric and non-numeric without overlap", () => {
    expect(NUMERIC_KEYS).toHaveLength(28);
    // FIELD_KEYS order, which is also the order the form asks them in.
    expect(REQUIRED_ENUM_KEYS).toEqual([
      "role",
      "cleaning_responsibility",
      "repairs_responsibility",
      "other_costs_responsibility",
      "checkin_mode",
      "had_damage_last_12m",
      "unit_insured",
      "contents_insured",
      "deposit_collected",
      "smoking_allowed",
      "fire_extinguisher",
      "host_cancellations_12m",
      "uses_pre_stay_docs",
    ]);
    expect(NUMERIC_KEYS.filter((key) => REQUIRED_ENUM_KEYS.includes(key))).toEqual([]);
  });

  it("names an option key per kind, with yes/no sharing one pair (D20)", () => {
    expect(fieldOptionKey("checkin_mode", "mixed")).toBe("enum.checkin_mode.mixed");
    expect(fieldOptionKey("unit_insured", "yes")).toBe("enum.yesNo.yes");
    expect(fieldOptionKey("damage_claim_outcome", "paid_partial")).toBe(
      "enum.damage_claim_outcome.paid_partial",
    );
    // The role values are the same two strings as the responsibility values, and they read
    // differently in each place — which is exactly why the key carries the field name.
    expect(fieldOptionKey("role", "owner")).toBe("enum.role.owner");
    expect(fieldOptionKey("cleaning_responsibility", "owner")).toBe(
      "enum.cleaning_responsibility.owner",
    );
  });

  it("gives every enum field its options and every other field none", () => {
    for (const key of ALL) {
      const spec = FIELDS[key];

      if (spec.kind === "enum") {
        expect(spec.options, key).toBeDefined();
        expect(spec.options?.length, key).toBeGreaterThan(1);
      } else {
        expect(spec.options, key).toBeUndefined();
      }
    }
  });

  it("starts blank, which is what 'not entered' means (D5)", () => {
    expect(Object.values(EMPTY_VALUES).every((value) => value === "")).toBe(true);
    expect(Object.keys(EMPTY_VALUES)).toHaveLength(44);
  });
});
