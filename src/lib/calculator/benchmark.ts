export const BAND_IDS = ["under40", "40to69", "70to99", "100to149", "150plus"] as const;
export type BandId = (typeof BAND_IDS)[number];

/** The percentile levels a band's breakpoints stand for, ascending. */
export const PERCENTILE_LEVELS = [10, 25, 50, 75, 90] as const;

export interface BaselineBand {
  readonly id: BandId;
  readonly minAreaSqm: number;
  readonly maxAreaSqm: number;
  /** p10, p25, p50, p75, p90 net margin, EUR per m² per MONTH. */
  readonly breakpoints: readonly [number, number, number, number, number];
  /** Entries behind the band. 0 until the store exists (D15, D16). */
  readonly sampleCount: number;
}

/**
 * D16. The bands are contiguous and cover the schema's whole area range (12–500) exactly, which
 * is how prep §4.1's "±30 % of area_sqm" is expressed here: they approximate a ±30 % window around
 * each midpoint, and they are the authority, because a band lookup that can miss would have to
 * invent a percentile for the miss.
 */
export const BASELINE_BANDS: readonly BaselineBand[] = [
  { id: "under40", minAreaSqm: 12, maxAreaSqm: 39, breakpoints: [4, 7, 11, 16, 22], sampleCount: 0 },
  { id: "40to69", minAreaSqm: 40, maxAreaSqm: 69, breakpoints: [3, 6, 9, 13, 18], sampleCount: 0 },
  { id: "70to99", minAreaSqm: 70, maxAreaSqm: 99, breakpoints: [3, 5, 8, 11, 15], sampleCount: 0 },
  { id: "100to149", minAreaSqm: 100, maxAreaSqm: 149, breakpoints: [2, 4, 7, 10, 14], sampleCount: 0 },
  { id: "150plus", minAreaSqm: 150, maxAreaSqm: 500, breakpoints: [2, 4, 6, 9, 12], sampleCount: 0 },
];

/** D16: below this many entries a band cannot support a percentile, only a reference range. */
export const MIN_PEER_SAMPLES = 20;

/** The band whose window contains `areaSqm`; a value outside every window clamps to the nearest. */
export function findBand(areaSqm: number): BaselineBand {
  const found = BASELINE_BANDS.find(
    (band) => areaSqm >= band.minAreaSqm && areaSqm <= band.maxAreaSqm,
  );

  if (found) return found;

  return areaSqm < BASELINE_BANDS[0].minAreaSqm
    ? BASELINE_BANDS[0]
    : BASELINE_BANDS[BASELINE_BANDS.length - 1];
}

/**
 * Piecewise-linear between the band's breakpoints, clamped to 0–100. Below p10 and above p90 the
 * two ends extrapolate at the same slope as their neighbouring segment, so a very high margin
 * approaches 100 without ever reaching it (a unit that beats p90 is not "better than everyone").
 */
export function percentileFor(
  value: number,
  breakpoints: readonly [number, number, number, number, number],
): number {
  const lowest = breakpoints[0];
  const highest = breakpoints[4];

  if (value <= lowest) {
    return Math.max(0, (PERCENTILE_LEVELS[0] * value) / lowest);
  }

  if (value >= highest) {
    return Math.min(100, PERCENTILE_LEVELS[4] + (10 * (value - highest)) / highest);
  }

  for (let index = 0; index < 4; index += 1) {
    const low = breakpoints[index];
    const high = breakpoints[index + 1];

    if (value >= low && value <= high) {
      return (
        PERCENTILE_LEVELS[index] +
        ((PERCENTILE_LEVELS[index + 1] - PERCENTILE_LEVELS[index]) * (value - low)) / (high - low)
      );
    }
  }

  return PERCENTILE_LEVELS[2];
}

export interface BenchmarkResult {
  readonly bandId: BandId;
  readonly sampleCount: number;
  /** `null` when the band is a reference only — the UI then shows a range, never a rank (D16). */
  readonly percentile: number | null;
}

export function evaluateBenchmark(areaSqm: number, netPerM2Monthly: number): BenchmarkResult {
  const band = findBand(areaSqm);
  const hasPeers = band.sampleCount >= MIN_PEER_SAMPLES;

  return {
    bandId: band.id,
    sampleCount: band.sampleCount,
    percentile: hasPeers ? percentileFor(netPerM2Monthly, band.breakpoints) : null,
  };
}
