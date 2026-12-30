/**
 * Map 4 (Sunken Ruins) Visual Asset Loader — thin wrapper around mapAssetLoader.js.
 */

import ruinsGroundUrl from '../../assets/sprites/map4/ruins_ground_tile.webp';
import ruinsCrackedPillarUrl from '../../assets/sprites/map4/ruins_cracked_pillar.webp';
import ruinsSunkenObeliskUrl from '../../assets/sprites/map4/ruins_sunken_obelisk.webp';
import ruinsExpeditionTentUrl from '../../assets/sprites/map4/ruins_expedition_tent.webp';
import ruinsRuinBushUrl from '../../assets/sprites/map4/ruins_ruin_bush.webp';
import ruinsStoneBrazierUrl from '../../assets/sprites/map4/ruins_stone_brazier.webp';
import { createMapAssetLoader } from './mapAssetLoader.js';

const loader = createMapAssetLoader({
  groundUrl: ruinsGroundUrl,
  sprites: Object.freeze({
    cracked_pillar: { url: ruinsCrackedPillarUrl, maxDim: 248, anchorY: 0.90 },
    sunken_obelisk: { url: ruinsSunkenObeliskUrl, maxDim: 268, anchorY: 0.90 },
    expedition_tent: { url: ruinsExpeditionTentUrl, maxDim: 264, anchorY: 0.88 },
    ruin_bush: { url: ruinsRuinBushUrl, maxDim: 164, anchorY: 0.89 },
    stone_brazier: { url: ruinsStoneBrazierUrl, maxDim: 164, anchorY: 0.89 },
  }),
});

export const onRuinsGroundReady = loader.onGroundReady;
export const getRuinsGroundBuffer = loader.getGroundBuffer;
export const getMap4Sprite = loader.getSprite;
export const preloadMap4Assets = loader.preload;
