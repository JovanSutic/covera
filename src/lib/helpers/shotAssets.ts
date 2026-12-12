import type { Asset, ApartmentShot } from "@/api/generated/requests/types.gen";

/**
 * D37/D38 (feature 58): the assets that must be legible in a shot, resolved from the
 * shot's own `assetIds` against the apartment's asset list.
 *
 * The shots read carries `assetIds` but no asset objects, and the assets read carries
 * objects but no shot links, so the join has to happen somewhere. It happens HERE, in
 * one function, because both the host branch and the link branch render the same card
 * and two copies of this filter is how one of them starts listing an archived asset.
 *
 * `isActive` is filtered because a retired asset is no longer something a photo has to
 * show — `validateAssetShotCoverage` filters on the same field for the same reason.
 *
 * Order follows the SHOT's own `assetIds`, not the asset list's, so the card reads the
 * same way the shot was configured.
 */
export function shotRequiredAssets(
  shot: Pick<ApartmentShot, "assetIds">,
  assets: Asset[],
): Asset[] {
  const byId = new Map(assets.map((asset) => [asset.id, asset]));

  return shot.assetIds
    .map((assetId) => byId.get(assetId))
    .filter((asset): asset is Asset => Boolean(asset) && asset!.isActive);
}
