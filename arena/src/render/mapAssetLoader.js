/**
 * Shared Map Visual Asset Loader & Magenta Chroma-Key Sprite Processor.
 *
 * Powers map2Assets.js, map3Assets.js, map4Assets.js (and future maps) without
 * duplicating the chroma-keying, edge defringe, hit-flash silhouette baking, and
 * 256x256 ABGR ground-texture sampling logic.
 */

import { bumpAssetVersion } from './assetVersion.js';

const DEFAULT_CHROMA = Object.freeze({
  pass1Mag: 54,
  pass1MinRB: 100,
  pass2ClearMag: 28,
  pass2ClearMinRB: 75,
  pass2DespillMag: 12,
  pass2DespillMinRB: 50,
  despillFloor: 24,
});

function processChromaKeySprite(img, maxDim, anchorY, chroma) {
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

  // Pass 1: Clear neon magenta (#FF00FF) exterior & interior canopy/branch gaps
  for (let i = 0; i < total; i++) {
    const off = i * 4;
    const r = data[off];
    const g = data[off + 1];
    const b = data[off + 2];
    const magScore = Math.min(r, b) - g;
    if (magScore > chroma.pass1Mag && r > chroma.pass1MinRB && b > chroma.pass1MinRB) {
      data[off + 3] = 0;
      mask[i] = 1;
    }
  }

  // Pass 2: 2-iteration edge defringe for pixels touching transparent background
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

        if (magScore > chroma.pass2ClearMag && r > chroma.pass2ClearMinRB && b > chroma.pass2ClearMinRB) {
          toClear.push(idx);
        } else if (magScore > chroma.pass2DespillMag && r > chroma.pass2DespillMinRB && b > chroma.pass2DespillMinRB) {
          // Despill subtle purple rim on dark outline pixels to crisp charcoal (#1b141a)
          data[off] = Math.min(r, Math.max(chroma.despillFloor, g + 8));
          data[off + 1] = Math.min(g, 24);
          data[off + 2] = Math.min(b, Math.max(chroma.despillFloor, g + 8));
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

/**
 * Creates a self-contained asset loader for one biome/map.
 * @param {{ groundUrl: string, sprites: Record<string, { url: string, maxDim: number, anchorY: number }>, chroma?: Partial<typeof DEFAULT_CHROMA>, groundSize?: number }} config
 */
export function createMapAssetLoader({ groundUrl, sprites, chroma = {}, groundSize = 256 }) {
  const resolvedChroma = { ...DEFAULT_CHROMA, ...chroma };
  const spriteCache = new Map();
  const groundReadyListeners = new Set();

  const groundState = {
    started: false,
    loaded: false,
    size: groundSize,
    pixels: null, // Uint32Array of ABGR texels
  };

  function loadGround() {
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
      const src32 = new Uint32Array(imgData.data.buffer);
      const copy = new Uint32Array(src32.length);
      copy.set(src32);
      groundState.pixels = copy;
      groundState.loaded = true;
      bumpAssetVersion('ground');
      for (const cb of groundReadyListeners) {
        try {
          cb();
        } catch (_) {
          // Ignore listener errors
        }
      }
    };
    img.src = groundUrl;
  }

  function onGroundReady(callback) {
    if (typeof callback !== 'function') return;
    if (groundState.loaded) {
      callback();
      return;
    }
    groundReadyListeners.add(callback);
    loadGround();
  }

  function getGroundBuffer() {
    if (!groundState.started) {
      loadGround();
    }
    if (!groundState.loaded || !groundState.pixels) return null;
    return groundState;
  }

  function getSprite(key) {
    if (typeof Image === 'undefined') return null;
    const spec = sprites[key];
    if (!spec) return null;

    let entry = spriteCache.get(key);
    if (!entry) {
      entry = { loaded: false, processed: null };
      const img = new Image();
      img.onload = () => {
        const processed = processChromaKeySprite(img, spec.maxDim, spec.anchorY, resolvedChroma);
        if (processed) {
          entry.processed = processed;
          entry.loaded = true;
          bumpAssetVersion('prop');
        }
      };
      img.src = spec.url;
      spriteCache.set(key, entry);
    }

    return entry.loaded ? entry.processed : null;
  }

  function preload() {
    loadGround();
    for (const key of Object.keys(sprites)) {
      getSprite(key);
    }
  }

  return { onGroundReady, getGroundBuffer, getSprite, preload };
}
