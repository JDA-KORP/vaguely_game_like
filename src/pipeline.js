/**
 * Deterministic Photo-to-16-Bit-Sprite processing pipeline:
 * - Nearest-neighbor downscale (64x64 / 128x128)
 * - Median-cut palette quantization (16 / 32 / Full)
 * - 1px #1b141a dark outline pass
 * - Ragnarok-style elemental tint passes (Base, Cryo, Pyro, Arcane)
 * - Sprite metadata extraction
 */

export const OUTLINE_HEX = '#1b141a';
const OUTLINE_RGB = [27, 20, 26];

export function cloneImageData(imgData) {
  return new ImageData(new Uint8ClampedArray(imgData.data), imgData.width, imgData.height);
}

/**
 * Nearest-neighbor downscale from a square crop region of a source image.
 */
export function pixelizeCrop(sourceImage, cropRect, resolution) {
  const canvas = document.createElement('canvas');
  canvas.width = resolution;
  canvas.height = resolution;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, resolution, resolution);

  ctx.drawImage(
    sourceImage,
    cropRect.x,
    cropRect.y,
    cropRect.size,
    cropRect.size,
    0,
    0,
    resolution,
    resolution
  );

  const imgData = ctx.getImageData(0, 0, resolution, resolution);
  const d = imgData.data;
  // Snap alpha to binary opaque/transparent for crisp 16-bit pixel edges
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 128) {
      d[i] = 0;
      d[i + 1] = 0;
      d[i + 2] = 0;
      d[i + 3] = 0;
    } else {
      d[i + 3] = 255;
    }
  }
  return imgData;
}

/**
 * Deterministic Median-Cut color quantization for 16-color, 32-color, or full-color mode.
 */
export function quantizeImageData(imageData, paletteMode) {
  const out = cloneImageData(imageData);
  if (paletteMode === 'full') {
    return out;
  }

  const maxColors = Number(paletteMode);
  if (!Number.isFinite(maxColors) || maxColors < 2) {
    return out;
  }

  const d = out.data;
  const pixels = [];
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] > 0) {
      pixels.push([d[i], d[i + 1], d[i + 2]]);
    }
  }

  if (pixels.length === 0) {
    return out;
  }

  const palette = medianCut(pixels, maxColors);
  const cache = new Map();

  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] === 0) continue;
    const r = d[i];
    const g = d[i + 1];
    const b = d[i + 2];
    const key = (r << 16) | (g << 8) | b;
    let nearest = cache.get(key);
    if (!nearest) {
      nearest = findNearestColor(r, g, b, palette);
      cache.set(key, nearest);
    }
    d[i] = nearest[0];
    d[i + 1] = nearest[1];
    d[i + 2] = nearest[2];
  }

  return out;
}

function getBucketRange(bucket) {
  let minR = 255, maxR = 0;
  let minG = 255, maxG = 0;
  let minB = 255, maxB = 0;

  for (let i = 0; i < bucket.length; i++) {
    const p = bucket[i];
    if (p[0] < minR) minR = p[0];
    if (p[0] > maxR) maxR = p[0];
    if (p[1] < minG) minG = p[1];
    if (p[1] > maxG) maxG = p[1];
    if (p[2] < minB) minB = p[2];
    if (p[2] > maxB) maxB = p[2];
  }

  const rRange = maxR - minR;
  const gRange = maxG - minG;
  const bRange = maxB - minB;

  let channel = 0;
  let maxRange = rRange;
  if (gRange > maxRange) {
    channel = 1;
    maxRange = gRange;
  }
  if (bRange > maxRange) {
    channel = 2;
    maxRange = bRange;
  }

  return { channel, maxRange };
}

function medianCut(pixels, maxColors) {
  const buckets = [pixels.slice()];

  while (buckets.length < maxColors) {
    let bestIdx = -1;
    let bestScore = -1;
    let bestChannel = 0;

    for (let i = 0; i < buckets.length; i++) {
      const b = buckets[i];
      if (b.length < 2) continue;
      const { channel, maxRange } = getBucketRange(b);
      if (maxRange === 0) continue;
      // Weight range slightly by log(count) for balanced representation of highlights & shadows
      const score = maxRange * Math.log2(b.length + 1);
      if (score > bestScore) {
        bestScore = score;
        bestIdx = i;
        bestChannel = channel;
      }
    }

    if (bestIdx === -1) break;

    const bucket = buckets.splice(bestIdx, 1)[0];
    bucket.sort((a, b) => a[bestChannel] - b[bestChannel]);
    const mid = bucket.length >> 1;
    buckets.push(bucket.slice(0, mid), bucket.slice(mid));
  }

  return buckets.map((bucket) => {
    let rSum = 0, gSum = 0, bSum = 0;
    for (let i = 0; i < bucket.length; i++) {
      rSum += bucket[i][0];
      gSum += bucket[i][1];
      bSum += bucket[i][2];
    }
    const len = bucket.length || 1;
    return [
      Math.round(rSum / len),
      Math.round(gSum / len),
      Math.round(bSum / len),
    ];
  });
}

function findNearestColor(r, g, b, palette) {
  let best = palette[0];
  let bestDist = Infinity;
  for (let i = 0; i < palette.length; i++) {
    const c = palette[i];
    const dr = r - c[0];
    const dg = g - c[1];
    const db = b - c[2];
    const dist = dr * dr + dg * dg + db * db;
    if (dist < bestDist) {
      bestDist = dist;
      best = c;
    }
  }
  return best;
}

/**
 * Ragnarok-style elemental tint / shader modifier pass on opaque sprite pixels.
 */
export function applyElementalTint(imageData, variant) {
  const out = cloneImageData(imageData);
  if (!variant || variant === 'base') {
    return out;
  }

  const d = out.data;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] === 0) continue;
    const r = d[i];
    const g = d[i + 1];
    const b = d[i + 2];
    const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;

    let nr = r, ng = g, nb = b;

    if (variant === 'cryo') {
      // Cryo Frost: icy cyan-blue shift, frosted specular highlights, deep glacial shadows
      nr = r * 0.58 + lum * 42 + 12;
      ng = g * 0.86 + lum * 62 + 18;
      nb = b * 1.05 + lum * 78 + 38;
    } else if (variant === 'pyro') {
      // Pyro Ember: warm crimson-orange shift, incandescent gold highlights
      nr = r * 1.12 + lum * 74 + 34;
      ng = g * 0.72 + lum * 54 + 6;
      nb = b * 0.42 + lum * 16;
    } else if (variant === 'arcane') {
      // Arcane Violet: mystic violet-magenta shift, lavender highlights, deep indigo shadows
      nr = r * 0.86 + lum * 66 + 26;
      ng = g * 0.54 + lum * 32 + 8;
      nb = b * 1.10 + lum * 84 + 36;
    }

    d[i] = clampByte(nr);
    d[i + 1] = clampByte(ng);
    d[i + 2] = clampByte(nb);
  }

  return out;
}

/**
 * 1px 4-connected dark outline (#1b141a) around non-transparent pixels.
 */
export function applyOutline(imageData) {
  const { width, height, data } = imageData;
  const out = cloneImageData(imageData);
  const outData = out.data;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      if (data[idx + 3] > 0) continue;

      const hasOpaqueNeighbor =
        (x > 0 && data[idx - 4 + 3] > 0) ||
        (x < width - 1 && data[idx + 4 + 3] > 0) ||
        (y > 0 && data[idx - width * 4 + 3] > 0) ||
        (y < height - 1 && data[idx + width * 4 + 3] > 0);

      if (hasOpaqueNeighbor) {
        outData[idx] = OUTLINE_RGB[0];
        outData[idx + 1] = OUTLINE_RGB[1];
        outData[idx + 2] = OUTLINE_RGB[2];
        outData[idx + 3] = 255;
      }
    }
  }

  return out;
}

/**
 * Composes non-destructive post-passes (elemental tint + 1px dark outline)
 * over the user's trimmed working pixels.
 */
export function composeSprite(workingPixels, { outlineEnabled, variant }) {
  let result = applyElementalTint(workingPixels, variant);
  if (outlineEnabled) {
    result = applyOutline(result);
  }
  return result;
}

/**
 * Computes opaque pixel count, tight bounding box, and frequency-sorted palette hex array.
 */
export function computeMetadata(imageData) {
  const { width, height, data } = imageData;
  let opaquePixelCount = 0;
  let minX = width, minY = height, maxX = -1, maxY = -1;
  const colorCounts = new Map();

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      if (data[idx + 3] === 0) continue;

      opaquePixelCount++;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;

      const hex = rgbToHex(data[idx], data[idx + 1], data[idx + 2]);
      colorCounts.set(hex, (colorCounts.get(hex) || 0) + 1);
    }
  }

  const boundingBox = opaquePixelCount > 0
    ? { x: minX, y: minY, width: maxX - minX + 1, height: maxY - minY + 1 }
    : null;

  const palette = Array.from(colorCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([hex]) => hex);

  return {
    resolution: { width, height },
    opaquePixelCount,
    boundingBox,
    palette,
  };
}

/**
 * Deterministic 8-way Connected-Component Analysis on opaque pixels (alpha > 0).
 * Returns islands sorted descending by pixel count (largest main subject first),
 * each containing its pixel count and list of { x, y } pixel coordinates.
 */
export function findConnectedComponents(imageData) {
  const { width, height, data } = imageData;
  const total = width * height;
  const visited = new Uint8Array(total);
  const queue = new Int32Array(total);
  const islands = [];

  for (let start = 0; start < total; start++) {
    if (visited[start] || data[start * 4 + 3] === 0) continue;

    let head = 0;
    let tail = 0;
    visited[start] = 1;
    queue[tail++] = start;

    const coords = [];

    while (head < tail) {
      const offset = queue[head++];
      const x = offset % width;
      const y = (offset - x) / width;
      coords.push({ x, y });

      // 8-way neighbors (N, NE, E, SE, S, SW, W, NW)
      for (let dy = -1; dy <= 1; dy++) {
        const ny = y + dy;
        if (ny < 0 || ny >= height) continue;
        const rowOff = ny * width;
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dy === 0) continue;
          const nx = x + dx;
          if (nx < 0 || nx >= width) continue;
          const nOff = rowOff + nx;
          if (visited[nOff] || data[nOff * 4 + 3] === 0) continue;
          visited[nOff] = 1;
          queue[tail++] = nOff;
        }
      }
    }

    islands.push({
      count: coords.length,
      firstOffset: start,
      coords,
    });
  }

  islands.sort((a, b) => b.count - a.count || a.firstOffset - b.firstOffset);
  return islands;
}

export function rgbToHex(r, g, b) {
  return (
    '#' +
    ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)
  );
}

function clampByte(v) {
  return v < 0 ? 0 : v > 255 ? 255 : Math.round(v);
}
