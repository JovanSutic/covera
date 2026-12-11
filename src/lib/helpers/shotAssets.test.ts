import { describe, expect, it } from "vitest";
import { shotRequiredAssets } from "./shotAssets";
import type { Asset } from "@/api/generated/requests/types.gen";

const asset = (id: string, isActive = true) => ({ id, isActive, name: id }) as Asset;

describe("shotRequiredAssets", () => {
  it("resolves the shot's asset ids against the apartment's assets", () => {
    const result = shotRequiredAssets(
      { assetIds: ["a", "b"] },
      [asset("a"), asset("b"), asset("c")],
    );

    expect(result.map((a) => a.id)).toEqual(["a", "b"]);
  });

  it("keeps the SHOT's order, not the asset list's", () => {
    const result = shotRequiredAssets(
      { assetIds: ["b", "a"] },
      [asset("a"), asset("b")],
    );

    expect(result.map((a) => a.id)).toEqual(["b", "a"]);
  });

  it("drops an id with no matching asset rather than yielding undefined", () => {
    const result = shotRequiredAssets({ assetIds: ["a", "gone"] }, [asset("a")]);

    expect(result.map((a) => a.id)).toEqual(["a"]);
  });

  it("drops an inactive asset", () => {
    const result = shotRequiredAssets(
      { assetIds: ["a", "b"] },
      [asset("a"), asset("b", false)],
    );

    expect(result.map((a) => a.id)).toEqual(["a"]);
  });

  it("returns [] for a shot with no assets", () => {
    expect(shotRequiredAssets({ assetIds: [] }, [asset("a")])).toEqual([]);
  });
});
