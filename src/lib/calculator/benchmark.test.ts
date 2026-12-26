import { describe, expect, it } from "vitest";
import {
  BASELINE_BANDS,
  BAND_IDS,
  MIN_PEER_SAMPLES,
  PERCENTILE_LEVELS,
  evaluateBenchmark,
  findBand,
  percentileFor,
} from "./benchmark";
import { EXPECTED, SCENARIO_A, SCENARIO_B } from "./scenarios.test-data";
import { calculate } from "./result";

const BAND_40_TO_69 = findBand(50).breakpoints;
const BAND_100_TO_149 = findBand(120).breakpoints;

describe("the baseline band table (D16)", () => {
  it("covers the schema's whole area range, contiguously and without overlap", () => {
    expect(BASELINE_BANDS[0].minAreaSqm).toBe(12);
    expect(BASELINE_BANDS[BASELINE_BANDS.length - 1].maxAreaSqm).toBe(500);
    expect(BASELINE_BANDS.map((band) => band.id)).toEqual([...BAND_IDS]);

    for (let index = 1; index < BASELINE_BANDS.length; index += 1) {
      expect(BASELINE_BANDS[index].minAreaSqm).toBe(BASELINE_BANDS[index - 1].maxAreaSqm + 1);
    }
  });

  it("keeps every band's breakpoints ascending, one per percentile level", () => {
    expect(PERCENTILE_LEVELS).toHaveLength(5);

    for (const band of BASELINE_BANDS) {
      expect(band.breakpoints, band.id).toHaveLength(PERCENTILE_LEVELS.length);

      for (let index = 1; index < band.breakpoints.length; index += 1) {
        expect(band.breakpoints[index], `${band.id}[${index}]`).toBeGreaterThan(
          band.breakpoints[index - 1],
        );
      }
    }
  });

  it("ships no peers yet, which is what makes every comparison a reference range (D15)", () => {
    expect(MIN_PEER_SAMPLES).toBe(20);
    expect(BASELINE_BANDS.every((band) => band.sampleCount === 0)).toBe(true);
  });
});

describe("findBand", () => {
  it("picks the band whose window contains the area, at every boundary", () => {
    expect(findBand(12).id).toBe("under40");
    expect(findBand(39).id).toBe("under40");
    expect(findBand(40).id).toBe("40to69");
    expect(findBand(69).id).toBe("40to69");
    expect(findBand(70).id).toBe("70to99");
    expect(findBand(99).id).toBe("70to99");
    expect(findBand(100).id).toBe("100to149");
    expect(findBand(149).id).toBe("100to149");
    expect(findBand(150).id).toBe("150plus");
    expect(findBand(500).id).toBe("150plus");
  });

  it("clamps an out-of-range area to the nearest band rather than returning nothing", () => {
    expect(findBand(0).id).toBe("under40");
    expect(findBand(11.9).id).toBe("under40");
    expect(findBand(500.1).id).toBe("150plus");
    expect(findBand(10_000).id).toBe("150plus");
  });
});

describe("percentileFor", () => {
  it("returns each level exactly at its own breakpoint", () => {
    expect(percentileFor(3, BAND_40_TO_69)).toBeCloseTo(10);
    expect(percentileFor(6, BAND_40_TO_69)).toBeCloseTo(25);
    expect(percentileFor(9, BAND_40_TO_69)).toBeCloseTo(50);
    expect(percentileFor(13, BAND_40_TO_69)).toBeCloseTo(75);
    expect(percentileFor(18, BAND_40_TO_69)).toBeCloseTo(90);
  });

  it("interpolates between two breakpoints", () => {
    // Halfway between p50 (9) and p75 (13) is 62.5.
    expect(percentileFor(11, BAND_40_TO_69)).toBeCloseTo(62.5);
    // The measured figures for the two scenarios (T7).
    expect(percentileFor(EXPECTED.A.netPerM2, BAND_40_TO_69)).toBeCloseTo(EXPECTED.A.percentile, 6);
    expect(percentileFor(EXPECTED.B.netPerM2, BAND_100_TO_149)).toBeCloseTo(
      EXPECTED.B.percentile,
      6,
    );
  });

  it("clamps below p10 and above p90 without leaving the 0–100 range", () => {
    expect(percentileFor(0, BAND_40_TO_69)).toBeCloseTo(0);
    expect(percentileFor(1.5, BAND_40_TO_69)).toBeCloseTo(5);
    // Above p90 the slope continues, so a very good unit approaches 100 without reaching it.
    expect(percentileFor(22, BAND_40_TO_69)).toBeGreaterThan(90);
    expect(percentileFor(44, BAND_40_TO_69)).toBeCloseTo(100);
    expect(percentileFor(1000, BAND_40_TO_69)).toBeCloseTo(100);
    expect(percentileFor(-50, BAND_40_TO_69)).toBeGreaterThanOrEqual(0);
  });
});

describe("evaluateBenchmark", () => {
  it("returns no percentile while the bands have no peers behind them (D16)", () => {
    const result = calculate(SCENARIO_A);

    if (!result) throw new Error("scenario must be computable");

    const benchmark = evaluateBenchmark(result.revenue.areaSqm, result.netPerM2Monthly);

    expect(benchmark.bandId).toBe("40to69");
    expect(benchmark.sampleCount).toBe(0);
    expect(benchmark.percentile).toBeNull();
  });

  it("picks the band from the unit's area, not from its profit", () => {
    const small = calculate(SCENARIO_A);
    const large = calculate(SCENARIO_B);

    if (!small || !large) throw new Error("scenarios must be computable");

    expect(evaluateBenchmark(small.revenue.areaSqm, small.netPerM2Monthly).bandId).toBe(
      EXPECTED.A.bandId,
    );
    expect(evaluateBenchmark(large.revenue.areaSqm, large.netPerM2Monthly).bandId).toBe(
      EXPECTED.B.bandId,
    );
  });
});
