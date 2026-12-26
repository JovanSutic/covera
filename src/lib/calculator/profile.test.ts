import { describe, expect, it } from "vitest";
import { EMPTY_VALUES } from "./fields";
import {
  COST_LINE_RESPONSIBILITY,
  SHARED_SPLIT,
  computeRolePnl,
  costLineResponsibility,
  pnlFor,
  resolveProfile,
  shareBorneBy,
} from "./profile";

describe("resolveProfile", () => {
  it("reads the role and the three responsibilities through", () => {
    const profile = resolveProfile({
      ...EMPTY_VALUES,
      role: "operator",
      cleaning_responsibility: "operator",
      repairs_responsibility: "shared",
      other_costs_responsibility: "owner",
    });

    expect(profile).toEqual({
      role: "operator",
      responsibilities: { cleaning: "operator", repairs: "shared", other: "owner" },
    });
  });

  it("falls back to the owner carrying everything", () => {
    expect(resolveProfile(EMPTY_VALUES)).toEqual({
      role: "owner",
      responsibilities: { cleaning: "owner", repairs: "owner", other: "owner" },
    });
  });

  it("falls back rather than trusting a value outside its list", () => {
    expect(resolveProfile({ ...EMPTY_VALUES, role: "landlord" }).role).toBe("owner");
    expect(
      resolveProfile({ ...EMPTY_VALUES, cleaning_responsibility: "nobody" }).responsibilities
        .cleaning,
    ).toBe("owner");
  });

  it("never resolves the role to the auth vocabulary's `host`", () => {
    // The two words are one string apart and mean different things; see `types.ts`.
    expect(resolveProfile({ ...EMPTY_VALUES, role: "host" }).role).toBe("owner");
  });
});

describe("shareBorneBy", () => {
  it("gives a named line whole to the party named, and a shared line half to each", () => {
    expect(shareBorneBy("owner", "owner")).toBe(1);
    expect(shareBorneBy("owner", "operator")).toBe(0);
    expect(shareBorneBy("operator", "operator")).toBe(1);
    expect(shareBorneBy("operator", "owner")).toBe(0);
    expect(shareBorneBy("owner", "shared")).toBe(SHARED_SPLIT);
    expect(shareBorneBy("operator", "shared")).toBe(SHARED_SPLIT);
    expect(SHARED_SPLIT).toBe(0.5);
  });
});

describe("costLineResponsibility", () => {
  it("puts the changeover lines with cleaning and the upkeep lines with repairs", () => {
    expect(costLineResponsibility("cleaning_cost_monthly")).toBe("cleaning");
    expect(costLineResponsibility("laundry_cost_monthly")).toBe("cleaning");
    expect(costLineResponsibility("consumables_cost")).toBe("cleaning");
    expect(costLineResponsibility("replacements_repairs_monthly")).toBe("repairs");
    expect(costLineResponsibility("preventive_maintenance_monthly")).toBe("repairs");
  });

  it("sweeps every other cost line into `other`", () => {
    for (const key of [
      "platform_fee_pct",
      "management_fee_pct",
      "tourist_and_income_tax",
      "utilities_monthly",
      "insurance_monthly",
      "software_tools_monthly",
      "payment_processing_pct",
    ] as const) {
      expect(costLineResponsibility(key), key).toBe("other");
    }
  });

  it("maps exactly the five lines it names, so nothing is categorised twice", () => {
    expect(Object.keys(COST_LINE_RESPONSIBILITY)).toHaveLength(5);
  });
});

/** A month whose lines cover one of each category plus the fee itself. */
const LINES = [
  { key: "management_fee_pct", amount: 600 },
  { key: "cleaning_cost_monthly", amount: 200 },
  { key: "replacements_repairs_monthly", amount: 100 },
  { key: "utilities_monthly", amount: 100 },
] as const;

const INPUTS = { grossMonthly: 3000, totalMonthly: 1000, managementFee: 600, lines: LINES };

describe("computeRolePnl", () => {
  it("gives the owner the gross and every cost, the management fee included", () => {
    const { owner } = computeRolePnl(resolveProfile(EMPTY_VALUES), INPUTS);

    expect(owner.role).toBe("owner");
    expect(owner.incomeMonthly).toBe(3000);
    expect(owner.costsMonthly).toBe(1000);
    expect(owner.netMonthly).toBe(2000);
    expect(owner.netAnnual).toBe(24000);
    expect(owner.marginPct).toBeCloseTo(2000 / 3000);
  });

  it("gives the operator the fee, and only the lines the answers put on them", () => {
    const { operator } = computeRolePnl(
      resolveProfile({
        ...EMPTY_VALUES,
        role: "operator",
        cleaning_responsibility: "operator",
        repairs_responsibility: "shared",
        other_costs_responsibility: "owner",
      }),
      INPUTS,
    );

    // Income is the fee alone. Costs: 200 of cleaning, half of 100 of repairs, and none of the
    // 100 of utilities or of the fee itself — those are the owner's.
    expect(operator.incomeMonthly).toBe(600);
    expect(operator.costsMonthly).toBeCloseTo(250);
    expect(operator.netMonthly).toBeCloseTo(350);
    expect(operator.marginPct).toBeCloseTo(350 / 600);
  });

  it("leaves an operator who carries nothing the whole fee", () => {
    const { operator } = computeRolePnl(
      resolveProfile({ ...EMPTY_VALUES, role: "operator" }),
      INPUTS,
    );

    expect(operator.costsMonthly).toBe(0);
    expect(operator.netMonthly).toBe(600);
    expect(operator.marginPct).toBe(1);
  });

  it("lets an operator lose money when the lines they carry exceed the fee", () => {
    const { operator } = computeRolePnl(
      resolveProfile({
        ...EMPTY_VALUES,
        role: "operator",
        cleaning_responsibility: "operator",
        repairs_responsibility: "operator",
        other_costs_responsibility: "operator",
      }),
      { ...INPUTS, managementFee: 100 },
    );

    expect(operator.costsMonthly).toBe(1000);
    expect(operator.netMonthly).toBe(-900);
    expect(operator.marginPct).toBeCloseTo(-9);
  });

  it("stays total when there is no income to divide by", () => {
    const { operator } = computeRolePnl(resolveProfile(EMPTY_VALUES), {
      grossMonthly: 0,
      totalMonthly: 0,
      managementFee: 0,
      lines: [],
    });

    expect(operator.marginPct).toBe(0);
    expect(Number.isFinite(operator.marginPct)).toBe(true);
  });
});

describe("pnlFor", () => {
  it("returns the side the visitor is", () => {
    const pnl = computeRolePnl(resolveProfile(EMPTY_VALUES), INPUTS);

    expect(pnlFor("owner", pnl)).toBe(pnl.owner);
    expect(pnlFor("operator", pnl)).toBe(pnl.operator);
  });
});
