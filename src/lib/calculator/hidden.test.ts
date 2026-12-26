import { describe, expect, it } from "vitest";
import { resolveDefaults } from "./defaults";
import { readRiskInput } from "./engine";
import { EMPTY_VALUES, type CalculatorValues } from "./fields";
import { HIDDEN_MODEL, computeHiddenCosts } from "./hidden";
import { resolveProfile } from "./profile";

const DEFAULTS = resolveDefaults(50);

/** Five turnovers a month, which is scenario A's shape. */
function hiddenFor(values: CalculatorValues, turnovers = 5) {
  return computeHiddenCosts(resolveProfile(values), readRiskInput(values, DEFAULTS), turnovers);
}

describe("computeHiddenCosts", () => {
  it("does not apply to an operator, whose time is what the fee already pays for", () => {
    const hidden = hiddenFor({
      ...EMPTY_VALUES,
      role: "operator",
      checkin_mode: "in_person",
      repairs_responsibility: "owner",
    });

    expect(hidden.applies).toBe(false);
    expect(hidden.hoursMonthly).toBe(0);
    expect(hidden.valueMonthly).toBe(0);
    expect(hidden.valueAnnual).toBe(0);
  });

  it("prices the owner's month from the check-in method, admin and repairs", () => {
    const hidden = hiddenFor({
      ...EMPTY_VALUES,
      role: "owner",
      checkin_mode: "in_person",
      repairs_responsibility: "owner",
    });

    // 1.2 hours a turnover for a greeting, times five, plus the flat admin and repair hours.
    expect(hidden.turnoverHours).toBeCloseTo(6);
    expect(hidden.adminHours).toBe(HIDDEN_MODEL.adminHoursMonthly);
    expect(hidden.repairsHours).toBe(HIDDEN_MODEL.repairsHoursMonthly);
    expect(hidden.hoursMonthly).toBeCloseTo(11);
    expect(hidden.hourlyValue).toBe(HIDDEN_MODEL.hourlyValue);
    expect(hidden.valueMonthly).toBeCloseTo(11 * HIDDEN_MODEL.hourlyValue);
    expect(hidden.valueAnnual).toBeCloseTo(11 * HIDDEN_MODEL.hourlyValue * 12);
  });

  it("charges a lockbox less of the owner's time than a greeting", () => {
    const self = hiddenFor({ ...EMPTY_VALUES, role: "owner", checkin_mode: "self_checkin" });
    const mixed = hiddenFor({ ...EMPTY_VALUES, role: "owner", checkin_mode: "mixed" });
    const inPerson = hiddenFor({ ...EMPTY_VALUES, role: "owner", checkin_mode: "in_person" });

    expect(self.turnoverHours).toBeLessThan(mixed.turnoverHours);
    expect(mixed.turnoverHours).toBeLessThan(inPerson.turnoverHours);
    expect(HIDDEN_MODEL.checkinHoursPerTurnover.self_checkin).toBeLessThan(
      HIDDEN_MODEL.checkinHoursPerTurnover.in_person,
    );
  });

  it("drops the repair hours when the operator carries repairs", () => {
    const owner = hiddenFor({
      ...EMPTY_VALUES,
      role: "owner",
      checkin_mode: "mixed",
      repairs_responsibility: "owner",
    });
    const operator = hiddenFor({
      ...EMPTY_VALUES,
      role: "owner",
      checkin_mode: "mixed",
      repairs_responsibility: "operator",
    });

    expect(owner.repairsHours).toBe(HIDDEN_MODEL.repairsHoursMonthly);
    expect(operator.repairsHours).toBe(0);
    expect(operator.hoursMonthly).toBeCloseTo(owner.hoursMonthly - HIDDEN_MODEL.repairsHoursMonthly);
  });

  it("counts repair hours only when the owner carries repairs whole", () => {
    // A shared repair line is not the owner's hours: half the arranging is somebody else's, and
    // the model does not split an hour in two. Only "the owner does this" adds the time.
    const shared = hiddenFor({
      ...EMPTY_VALUES,
      role: "owner",
      checkin_mode: "mixed",
      repairs_responsibility: "shared",
    });

    expect(shared.repairsHours).toBe(0);
  });

  it("scales with the turnover count, which is what a busier month costs in hours", () => {
    const quiet = hiddenFor({ ...EMPTY_VALUES, role: "owner", checkin_mode: "mixed" }, 2);
    const busy = hiddenFor({ ...EMPTY_VALUES, role: "owner", checkin_mode: "mixed" }, 10);

    expect(busy.turnoverHours).toBeGreaterThan(quiet.turnoverHours);
    expect(busy.valueMonthly).toBeGreaterThan(quiet.valueMonthly);
  });

  it("never reports a negative or non-finite month", () => {
    for (const turnovers of [0, 0.5, 31]) {
      const hidden = hiddenFor({ ...EMPTY_VALUES, role: "owner", checkin_mode: "mixed" }, turnovers);

      expect(hidden.hoursMonthly).toBeGreaterThanOrEqual(0);
      expect(Number.isFinite(hidden.valueAnnual)).toBe(true);
    }
  });
});
