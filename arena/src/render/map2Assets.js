/**
 * Map 2 (Sunlit Meadows) Visual Asset Loader & Pixel-Art Sprite Processor
 *
 * Loads the remodeled Sunlit Meadows ground tile and isolated pixel-art props
 * (oak tree, blossom birch tree, berry bush, wildflower clump, camp tent).
 * Performs clean magenta chroma-keying, 1px outline despilling, tight bounding-box
 * cropping, hit-flash silhouette baking, and seamless 256x256 ABGR ground sampling.
 */

import meadowGroundUrl from '../../assets/sprites/map2/meadow_ground_tile.jpg';
import meadowOakTreeUrl from '../../assets/sprites/map2/meadow_oak_tree.jpg';
import meadowBlossomTreeUrl from '../../assets/sprites/map2/meadow_blossom_tree.jpg';
import meadowBerryBushUrl from '../../assets/sprites/map2/meadow_berry_bush.jpg';
import meadowWildflowerUrl from '../../assets/sprites/map2/meadow_wildflower_clump.jpg';
import meadowCampTentUrl from '../../assets/sprites/map2/meadow_camp_tent.jpg';

const SPRITE_SPECS = Object.freeze({
  oak_tree: { url: meadowOakTreeUrl, maxDim: 260, anchorY: 0.94 },
  blossom_tree: { url: meadowBlossomTreeUrl, maxDim: 260, anchorY: 0.95 },
  berry_bush: { url: meadowBerryBushUrl, maxDim: 152, anchorY: 0.88 },
  wildflower_clump: { url: meadowWildflowerUrl, maxDim: 136, anchorY: 0.90 },
  camp_tent: { url: meadowCampTentUrl, maxDim: 256, anchorY: 0.90 },
});

const spriteCache = new Map();
const groundReadyListeners = new Set();

let groundState = {
  started: false,
  loaded: false,
  size: 256,
  pixels: null, // Uint32Array of ABGR texels
};

function processChromaKeySprite(img, maxDim, anchorY) {
  if (typeof document === 'undefined' || !img.naturalWidth || !img.naturalHeight) {
    return null;
  }

  const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
  const w = Math.max(16, Math.round(img.naturalWidth * scale));
  const h = Math.max(16, Math.round(img.naturalHeight * scale));

  const work = document.createElement('canvas');
  work.width = w;
  work.height = h;
  const wctx = work.getContext('2d', { willReadFrequently: true });
  if (!wctx) return null;

  // Crisp downscale before chroma-keying so JPEG block noise is averaged out slightly
  wctx.imageSmoothingEnabled = true;
  wctx.imageSmoothingQuality = 'high';
  wctx.drawImage(img, 0, 0, w, h);

  const imgData = wctx.getImageData(0, 0, w, h);
  const data = imgData.data;
  const total = w * h;
  const mask = new Uint8Array(total); // 1 = transparent background

  // Pass 1: Clear bright neon magenta (#FF00FF) exterior & interior canopy holes.
  // Pink petals have high green (~150-190), while magenta chroma has very low green.
  for (let i = 0; i < total; i++) {
    const off = i * 4;
    const r = data[off];
    const g = data[off + 1];
    const b = data[off + 2];
    const magScore = Math.min(r, b) - g;
    if (magScore > 58 && r > 105 && b > 105) {
      data[off + 3] = 0;
      mask[i] = 1;
    }
  }

  // Pass 2: 2-iteration edge defringe for pixels touching transparent background.
  // Eliminates JPEG magenta halo against dark charcoal outlines without harming petals/berries.
  for (let iter = 0; iter < 2; iter++) {
    const toClear = [];
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const idx = y * w + x;
        if (mask[idx]) continue;

        let touchesBg = false;
        if (x > 0 && mask[idx - 1]) touchesBg = true;
        else if (x < w - 1 && mask[idx + 1]) touchesBg = true;
        else if (y > 0 && mask[idx - w]) touchesBg = true;
        else if (y < h - 1 && mask[idx + w]) touchesBg = true;
        if (!touchesBg) continue;

        const off = idx * 4;
        const r = data[off];
        const g = data[off + 1];
        const b = data[off + 2];
        const magScore = Math.min(r, b) - g;

        if (magScore > 32 && r > 80 && b > 80) {
          toClear.push(idx);
        } else if (magScore > 14 && r > 55 && b > 55) {
          // Despill subtle purple rim on dark outline pixels to crisp charcoal (#1b141a)
          data[off] = Math.min(r, Math.max(27, g + 8));
          data[off + 1] = Math.min(g, 24);
          data[off + 2] = Math.min(b, Math.max(26, g + 8));
        }
      }
    }
    for (let k = 0; k < toClear.length; k++) {
      const idx = toClear[k];
      mask[idx] = 1;
      data[idx * 4 + 3] = 0;
    }
  }

  // Pass 3: Tight bounding box crop of remaining opaque pixels
  let minX = w;
  let minY = h;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = y * w + x;
      if (data[idx * 4 + 3] > 20) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX || maxY < minY) {
    return null;
  }

  wctx.putImageData(imgData, 0, 0);

  const pad = 1;
  const cropW = maxX - minX + 1 + pad * 2;
  const cropH = maxY - minY + 1 + pad * 2;

  const canvas = document.createElement('canvas');
  canvas.width = cropW;
  canvas.height = cropH;
  const cctx = canvas.getContext('2d');
  if (!cctx) return null;
  cctx.imageSmoothingEnabled = false;
  cctx.drawImage(
    work,
    minX,
    minY,
    maxX - minX + 1,
    maxY - minY + 1,
    pad,
    pad,
    maxX - minX + 1,
    maxY - minY + 1
  );

  // Build crisp white hit-flash canvas for destructible props
  const flashCanvas = document.createElement('canvas');
  flashCanvas.width = cropW;
  flashCanvas.height = cropH;
  const fctx = flashCanvas.getContext('2d');
  if (fctx) {
    fctx.imageSmoothingEnabled = false;
    fctx.drawImage(canvas, 0, 0);
    fctx.globalCompositeOperation = 'source-in';
    fctx.fillStyle = '#ffffff';
    fctx.fillRect(0, 0, cropW, cropH);
  }

  return {
    canvas,
    flashCanvas,
    width: cropW,
    height: cropH,
    aspect: cropW / Math.max(1, cropH),
    anchorY,
  };
}

function loadMeadowGround() {
  if (groundState.started || typeof Image === 'undefined' || typeof document === 'undefined') {
    return;
  }
  groundState.started = true;
  const img = new Image();
  img.onload = () => {
    if (!img.naturalWidth || !img.naturalHeight) return;
    const size = groundState.size;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const cctx = c.getContext('2d', { willReadFrequently: true });
    if (!cctx) return;
    cctx.imageSmoothingEnabled = true;
    cctx.imageSmoothingQuality = 'high';
    cctx.drawImage(img, 0, 0, size, size);
    const imgData = cctx.getImageData(0, 0, size, size);
    // Copy into standalone Uint32Array (packed ABGR on little-endian systems, same as terrainArt.js)
    const src32 = new Uint32Array(imgData.data.buffer);
    const copy = new Uint32Array(src32.length);
    copy.set(src32);
    groundState.pixels = copy;
    groundState.loaded = true;
    for (const cb of groundReadyListeners) {
      try {
        cb();
      } catch (_) {
        // Ignore listener errors
      }
    }
  };
  img.src = meadowGroundUrl;
}

/**
 * Registers a callback invoked once the Map 2 ground texture buffer finishes loading.
 */
export function onMeadowGroundReady(callback) {
  if (typeof callback !== 'function') return;
  if (groundState.loaded) {
    callback();
    return;
  }
  groundReadyListeners.add(callback);
  loadMeadowGround();
}

/**
 * Returns the loaded 256x256 packed-ABGR ground texture buffer for Map 2, or null while loading.
 */
export function getMeadowGroundBuffer() {
  if (!groundState.started) {
    loadMeadowGround();
  }
  if (!groundState.loaded || !groundState.pixels) return null;
  return groundState;
}

/**
 * Returns a processed transparent pixel-art sprite entry for Map 2, or null while loading.
 * @param {'oak_tree'|'blossom_tree'|'berry_bush'|'wildflower_clump'|'camp_tent'} key
 */
export function getMap2Sprite(key) {
  if (typeof Image === 'undefined') return null;
  const spec = SPRITE_SPECS[key];
  if (!spec) return null;

  let entry = spriteCache.get(key);
  if (!entry) {
    entry = { loaded: false, processed: null };
    const img = new Image();
    img.onload = () => {
      const processed = processChromaKeySprite(img, spec.maxDim, spec.anchorY);
      if (processed) {
        entry.processed = processed;
        entry.loaded = true;
      }
    };
    img.src = spec.url;
    spriteCache.set(key, entry);
  }

  return entry.loaded ? entry.processed : null;
}

/**
 * Warms up all Map 2 visual assets so they are ready immediately upon entering Sunlit Meadows.
 */
export function preloadMap2Assets() {
  loadMeadowGround();
  for (const key of Object.keys(SPRITE_SPECS)) {
    getMap2Sprite(key);
  }
}
