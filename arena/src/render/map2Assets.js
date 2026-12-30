/**
 * Map 2 (Sunlit Meadows) Visual Asset Loader — thin wrapper around mapAssetLoader.js.
 */

import meadowGroundUrl from '../../assets/sprites/map2/meadow_ground_tile.webp';
import meadowOakTreeUrl from '../../assets/sprites/map2/meadow_oak_tree.webp';
import meadowBlossomTreeUrl from '../../assets/sprites/map2/meadow_blossom_tree.webp';
import meadowBerryBushUrl from '../../assets/sprites/map2/meadow_berry_bush.webp';
import meadowWildflowerUrl from '../../assets/sprites/map2/meadow_wildflower_clump.webp';
import meadowCampTentUrl from '../../assets/sprites/map2/meadow_camp_tent.webp';
import { createMapAssetLoader } from './mapAssetLoader.js';

const loader = createMapAssetLoader({
  groundUrl: meadowGroundUrl,
  sprites: Object.freeze({
    oak_tree: { url: meadowOakTreeUrl, maxDim: 260, anchorY: 0.94 },
    blossom_tree: { url: meadowBlossomTreeUrl, maxDim: 260, anchorY: 0.95 },
    berry_bush: { url: meadowBerryBushUrl, maxDim: 152, anchorY: 0.88 },
    wildflower_clump: { url: meadowWildflowerUrl, maxDim: 136, anchorY: 0.90 },
    camp_tent: { url: meadowCampTentUrl, maxDim: 256, anchorY: 0.90 },
  }),
  chroma: {
    pass1Mag: 58,
    pass1MinRB: 105,
    pass2ClearMag: 32,
    pass2ClearMinRB: 80,
    pass2DespillMag: 14,
    pass2DespillMinRB: 55,
    despillFloor: 27,
  },
});

export const onMeadowGroundReady = loader.onGroundReady;
export const getMeadowGroundBuffer = loader.getGroundBuffer;
export const getMap2Sprite = loader.getSprite;
export const preloadMap2Assets = loader.preload;
