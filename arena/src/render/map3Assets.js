/**
 * Map 3 (Whispering Wilds) Visual Asset Loader — thin wrapper around mapAssetLoader.js.
 */

import wildsGroundUrl from '../../assets/sprites/map3/wilds_ground_tile.webp';
import wildsAncientPineUrl from '../../assets/sprites/map3/wilds_ancient_pine.webp';
import wildsWeepingWillowUrl from '../../assets/sprites/map3/wilds_weeping_willow.webp';
import wildsFernBushUrl from '../../assets/sprites/map3/wilds_fern_bush.webp';
import wildsMossyLogUrl from '../../assets/sprites/map3/wilds_mossy_log.webp';
import wildsRangerTentUrl from '../../assets/sprites/map3/wilds_ranger_tent.webp';
import { createMapAssetLoader } from './mapAssetLoader.js';

const loader = createMapAssetLoader({
  groundUrl: wildsGroundUrl,
  sprites: Object.freeze({
    ancient_pine: { url: wildsAncientPineUrl, maxDim: 272, anchorY: 0.94 },
    weeping_willow: { url: wildsWeepingWillowUrl, maxDim: 272, anchorY: 0.94 },
    fern_bush: { url: wildsFernBushUrl, maxDim: 164, anchorY: 0.89 },
    mossy_log: { url: wildsMossyLogUrl, maxDim: 176, anchorY: 0.86 },
    ranger_tent: { url: wildsRangerTentUrl, maxDim: 264, anchorY: 0.88 },
  }),
});

export const onWildsGroundReady = loader.onGroundReady;
export const getWildsGroundBuffer = loader.getGroundBuffer;
export const getMap3Sprite = loader.getSprite;
export const preloadMap3Assets = loader.preload;
