/**
 * Procedural Pixel-Art Terrain & Prop Renderer
 *
 * Browser/Canvas-only module. Renders cached offscreen isometric terrain
 * canvases and crisp, dark-outlined pixel-art props, dens, and boss shrines.
 */

import { createRng } from './core/prng.js';
import { CHUNK_SIZE } from './core/chunkGen.js';
import { getDistanceToPath } from './core/mapGen.js';
import { sampleCaveSignedDist } from './core/caveLayout.js';
import {
  sampleTerrainSignedDist,
  filterTerrainLayoutForBounds,
} from './core/worldTerrainLayout.js';
import { PROP_WORLD_METRICS } from './data/worldScale.js';
import {
  RENDER_PX_PER_METER,
  RENDER_SCALE,
  TILE_H,
  TILE_HALF_W,
  TILE_W,
} from './render/renderScale.js';
import {
  STRUCTURE_KINDS,
  isStructureKind,
  drawCompositeStructure,
} from './render/structures.js';
import {
  getMeadowGroundBuffer,
  onMeadowGroundReady,
  getMap2Sprite,
} from './render/map2Assets.js';
import {
  getWildsGroundBuffer,
  onWildsGroundReady,
  getMap3Sprite,
} from './render/map3Assets.js';
import {
  getRuinsGroundBuffer,
  onRuinsGroundReady,
  getMap4Sprite,
} from './render/map4Assets.js';
import {
  getCavernGroundBuffer,
  onCavernGroundReady,
  getMap5Sprite,
} from './render/map5Assets.js';

export { CHUNK_SIZE, STRUCTURE_KINDS, isStructureKind, drawCompositeStructure };

export const MAX_CHUNK_GROUND_CACHE = 96;
const groundCache = new Map();

function invalidateMeadowGroundCache() {
  for (const key of Array.from(groundCache.keys())) {
    if (key.includes('sunlit_meadows') || key.includes(':meadow') || key.includes('endless_')) {
      groundCache.delete(key);
    }
  }
}

function invalidateWildsGroundCache() {
  for (const key of Array.from(groundCache.keys())) {
    if (key.includes('whispering_wilds') || key.includes(':wilds') || key.includes('endless_')) {
      groundCache.delete(key);
    }
  }
}

function invalidateRuinsGroundCache() {
  for (const key of Array.from(groundCache.keys())) {
    if (key.includes('sunken_ruins') || key.includes(':ruins') || key.includes('endless_')) {
      groundCache.delete(key);
    }
  }
}

function invalidateCavernGroundCache() {
  for (const key of Array.from(groundCache.keys())) {
    if (key.includes('hollow_caverns') || key.includes(':cavern') || key.includes('endless_') || key.includes('den_instance:')) {
      groundCache.delete(key);
    }
  }
}

onMeadowGroundReady(invalidateMeadowGroundCache);
onWildsGroundReady(invalidateWildsGroundCache);
onRuinsGroundReady(invalidateRuinsGroundCache);
onCavernGroundReady(invalidateCavernGroundCache);

// 4x4 Bayer ordered dither matrix normalized to [-0.5, 0.5]
const BAYER_4X4 = [
  -0.46875, 0.03125, -0.34375, 0.15625,
  0.28125, -0.21875, 0.40625, -0.09375,
  -0.28125, 0.21875, -0.40625, 0.09375,
  0.46875, -0.03125, 0.34375, -0.15625,
];

function hexToAbgr(hex) {
  const clean = hex.charCodeAt(0) === 35 ? hex.slice(1) : hex;
  const r = parseInt(clean.slice(0, 2), 16) & 0xff;
  const g = parseInt(clean.slice(2, 4), 16) & 0xff;
  const b = parseInt(clean.slice(4, 6), 16) & 0xff;
  return (0xff << 24) | (b << 16) | (g << 8) | r;
}

function hash2i(ix, iy, seed) {
  let h = (Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) | 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function valueNoise2D(x, y, seed) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2i(ix, iy, seed);
  const b = hash2i(ix + 1, iy, seed);
  const c = hash2i(ix, iy + 1, seed);
  const d = hash2i(ix + 1, iy + 1, seed);
  const ab = a + (b - a) * ux;
  const cd = c + (d - c) * ux;
  return ab + (cd - ab) * uy;
}

function fbm2D(x, y, seed) {
  let v = 0;
  let amp = 0.55;
  let freq = 1;
  for (let i = 0; i < 3; i++) {
    v += amp * valueNoise2D(x * freq, y * freq, seed + i * 97);
    freq *= 2.07;
    amp *= 0.45;
  }
  return v;
}

function darkenAbgr(abgr, factor = 0.78) {
  const r = Math.max(0, Math.min(255, Math.round((abgr & 0xff) * factor)));
  const g = Math.max(0, Math.min(255, Math.round(((abgr >>> 8) & 0xff) * factor)));
  const b = Math.max(0, Math.min(255, Math.round(((abgr >>> 16) & 0xff) * factor)));
  return (0xff << 24) | (b << 16) | (g << 8) | r;
}

function tintAbgr(abgr, rMul, gMul, bMul) {
  const r = Math.max(0, Math.min(255, Math.round((abgr & 0xff) * rMul)));
  const g = Math.max(0, Math.min(255, Math.round(((abgr >>> 8) & 0xff) * gMul)));
  const b = Math.max(0, Math.min(255, Math.round(((abgr >>> 16) & 0xff) * bMul)));
  return (0xff << 24) | (b << 16) | (g << 8) | r;
}

function blendAbgr(a, b, t) {
  const inv = 1 - t;
  const r = Math.round((a & 0xff) * inv + (b & 0xff) * t);
  const g = Math.round(((a >>> 8) & 0xff) * inv + ((b >>> 8) & 0xff) * t);
  const bl = Math.round(((a >>> 16) & 0xff) * inv + ((b >>> 16) & 0xff) * t);
  return (0xff << 24) | (bl << 16) | (g << 8) | r;
}

function sampleMeadowGroundTexel(wx, wy, n1, n2, dither, seed, pal) {
  const buf = getMeadowGroundBuffer();
  if (buf && buf.pixels) {
    const size = buf.size;
    // Domain-warp slightly at macro scale so the 7.5m seamless tile never reveals a visible grid
    const warpX = (n1 - 0.5) * 0.42;
    const warpY = (n2 - 0.5) * 0.42;
    const tileMeters = 7.6;
    const u = ((wx + warpX) / tileMeters) * size;
    const v = ((wy + warpY) / tileMeters) * size;
    const tx = ((Math.floor(u) % size) + size) % size;
    const ty = ((Math.floor(v) % size) + size) % size;
    let col = buf.pixels[ty * size + tx];

    // Macro dappled sunlight pools & soft woodland shade pockets
    const sunMask = fbm2D(wx * 0.16 + 4.3, wy * 0.16 - 8.7, seed + 823) + dither * 0.08;
    if (sunMask > 0.68) {
      col = tintAbgr(col, 1.12, 1.09, 0.94);
    } else if (sunMask < 0.28) {
      col = tintAbgr(col, 0.84, 0.88, 0.92);
    }
    return col;
  }

  const gVal = n1 * 0.58 + n2 * 0.42 + dither * 0.24;
  if (gVal > 0.7) return pal.grassBright;
  if (gVal > 0.52) return pal.grassLight;
  if (gVal > 0.35) return pal.grassMid;
  if (gVal > 0.19) return pal.grassDark;
  return pal.grassDeep;
}

function sampleWildsGroundTexel(wx, wy, n1, n2, dither, seed, pal) {
  const buf = getWildsGroundBuffer();
  if (buf && buf.pixels) {
    const size = buf.size;
    const warpX = (n1 - 0.5) * 0.46;
    const warpY = (n2 - 0.5) * 0.46;
    const tileMeters = 7.8;
    const u = ((wx + warpX) / tileMeters) * size;
    const v = ((wy + warpY) / tileMeters) * size;
    const tx = ((Math.floor(u) % size) + size) % size;
    const ty = ((Math.floor(v) % size) + size) % size;
    let col = buf.pixels[ty * size + tx];

    // Deep woodland canopy shadow pockets + rare golden-jade forest glade sunbeams
    const canopyMask = fbm2D(wx * 0.15 - 6.1, wy * 0.15 + 11.4, seed + 941) + dither * 0.08;
    if (canopyMask > 0.70) {
      col = tintAbgr(col, 1.14, 1.14, 1.02);
    } else if (canopyMask < 0.32) {
      col = tintAbgr(col, 0.80, 0.86, 0.90);
    }
    return col;
  }

  const gVal = n1 * 0.55 + n2 * 0.45 + dither * 0.24;
  if (gVal > 0.7) return pal.grassBright;
  if (gVal > 0.52) return pal.grassLight;
  if (gVal > 0.35) return pal.grassMid;
  if (gVal > 0.18) return pal.grassDark;
  return pal.grassDeep;
}

function sampleRuinsGroundTexel(wx, wy, n1, n2, dither, seed, pal) {
  const buf = getRuinsGroundBuffer();
  if (buf && buf.pixels) {
    const size = buf.size;
    // Keep masonry lines crisp without wavy distortion; tile at 7.2m world span
    const tileMeters = 7.2;
    const u = (wx / tileMeters) * size;
    const v = (wy / tileMeters) * size;
    const tx = ((Math.floor(u) % size) + size) % size;
    const ty = ((Math.floor(v) % size) + size) % size;
    let col = buf.pixels[ty * size + tx];

    // Macro twilight light shafts & shadowed sunken masonry pockets
    const lightMask = fbm2D(wx * 0.14 + 9.2, wy * 0.14 - 5.8, seed + 617) + dither * 0.08;
    if (lightMask > 0.68) {
      col = tintAbgr(col, 1.11, 1.12, 1.14);
    } else if (lightMask < 0.30) {
      col = tintAbgr(col, 0.80, 0.82, 0.88);
    }
    return col;
  }

  return sampleOrganicFlagstone(wx, wy, 1.1, 1.1, seed + 24, n2, dither, pal, {
    seamWidth: 0.075,
    mossColor: pal.mossLight,
    mossDark: pal.mossDark,
  });
}

function sampleCavernGroundTexel(wx, wy, n1, n2, dither, seed, pal) {
  const buf = getCavernGroundBuffer();
  if (buf && buf.pixels) {
    const size = buf.size;
    // Slight macro domain warp breaks up tiling across wide cavern chambers while keeping fractures sharp
    const warpX = (n1 - 0.5) * 0.36;
    const warpY = (n2 - 0.5) * 0.36;
    const tileMeters = 7.4;
    const u = ((wx + warpX) / tileMeters) * size;
    const v = ((wy + warpY) / tileMeters) * size;
    const tx = ((Math.floor(u) % size) + size) % size;
    const ty = ((Math.floor(v) % size) + size) % size;
    let col = buf.pixels[ty * size + tx];

    // Macro subterranean depth variation: cool crystal-lit shelves vs deep chasm shadows
    const depthMask = fbm2D(wx * 0.14 - 7.4, wy * 0.14 + 6.9, seed + 709) + dither * 0.08;
    if (depthMask > 0.69) {
      col = tintAbgr(col, 1.10, 1.12, 1.18);
    } else if (depthMask < 0.30) {
      col = tintAbgr(col, 0.78, 0.80, 0.86);
    }
    return col;
  }

  const val = n1 * 0.55 + n2 * 0.45 + dither * 0.24;
  if (val > 0.74) return pal.ash;
  if (val > 0.56) return pal.slateLight;
  if (val > 0.38) return pal.slateA;
  if (val > 0.2) return pal.slateB;
  return pal.slateDark;
}

const BIOME_COLORS = {
  hub: {
    stoneLight: hexToAbgr('#b8aa92'),
    stoneA: hexToAbgr('#9c8e76'),
    stoneB: hexToAbgr('#7d705b'),
    stoneDark: hexToAbgr('#5c5142'),
    mortar: hexToAbgr('#3b3329'),
    terraceTile: hexToAbgr('#aba08c'),
    terraceTileB: hexToAbgr('#8f8470'),
    runnerCrimson: hexToAbgr('#7a2229'),
    runnerCrimsonHi: hexToAbgr('#942b33'),
    runnerGold: hexToAbgr('#b38936'),
    sandLight: hexToAbgr('#ab946c'),
    sandMid: hexToAbgr('#8f7954'),
    sandDark: hexToAbgr('#705d3e'),
    soilMid: hexToAbgr('#523e2a'),
    soilDark: hexToAbgr('#3b2c1d'),
    trimWood: hexToAbgr('#61442a'),
    trimWoodHi: hexToAbgr('#825e3c'),
    grassLight: hexToAbgr('#5a733b'),
    grassMid: hexToAbgr('#43572b'),
    grassDark: hexToAbgr('#2c3b1b'),
    flowerGold: hexToAbgr('#c99c38'),
    flowerWhite: hexToAbgr('#bfc7b6'),
    dirt: hexToAbgr('#7a6448'),
    dirtDark: hexToAbgr('#5c4a34'),
    blight: hexToAbgr('#4a2e59'),
    blightDark: hexToAbgr('#2e1b38'),
    rimTop: '#594a36',
    rimLeft: '#382d20',
    rimRight: '#211a12',
  },
  meadow: {
    grassBright: hexToAbgr('#789c46'),
    grassLight: hexToAbgr('#5b7f34'),
    grassMid: hexToAbgr('#436326'),
    grassDark: hexToAbgr('#2e471b'),
    grassDeep: hexToAbgr('#1d3011'),
    dirtBright: hexToAbgr('#b89a6a'),
    dirtLight: hexToAbgr('#9c7f54'),
    dirt: hexToAbgr('#7c6340'),
    dirtDark: hexToAbgr('#5a462c'),
    stepStoneHi: hexToAbgr('#c4baa4'),
    stepStone: hexToAbgr('#9e9580'),
    stepStoneDark: hexToAbgr('#6b6354'),
    streamSparkle: hexToAbgr('#bae6fd'),
    streamHi: hexToAbgr('#5bc0de'),
    streamMid: hexToAbgr('#2b7ea1'),
    streamDeep: hexToAbgr('#1b4f72'),
    lilyPad: hexToAbgr('#4d8a2f'),
    lilyPadHi: hexToAbgr('#7bb846'),
    reedGold: hexToAbgr('#b8a44c'),
    flower1: hexToAbgr('#facc15'),
    flower2: hexToAbgr('#f8fafc'),
    flower3: hexToAbgr('#f472b6'),
    flower4: hexToAbgr('#60a5fa'),
    blight: hexToAbgr('#544632'),
    blightDark: hexToAbgr('#362c3d'),
    rimTop: '#4c662e',
    rimLeft: '#2d3f1c',
    rimRight: '#182410',
  },
  wilds: {
    grassBright: hexToAbgr('#4e6e3a'),
    grassLight: hexToAbgr('#3b562c'),
    grassMid: hexToAbgr('#2b4220'),
    grassDark: hexToAbgr('#1d2e16'),
    grassDeep: hexToAbgr('#121f0e'),
    dirtBright: hexToAbgr('#786144'),
    dirtLight: hexToAbgr('#635037'),
    dirt: hexToAbgr('#4a3b28'),
    dirtDark: hexToAbgr('#32271a'),
    stepStoneHi: hexToAbgr('#8b9082'),
    stepStone: hexToAbgr('#656b5e'),
    stepStoneDark: hexToAbgr('#41473d'),
    moss: hexToAbgr('#587d35'),
    mossBright: hexToAbgr('#739e44'),
    amberFleck: hexToAbgr('#d97706'),
    leaf: hexToAbgr('#8c5327'),
    leafBright: hexToAbgr('#b4692c'),
    puddleDeep: hexToAbgr('#162c33'),
    puddle: hexToAbgr('#213f47'),
    puddleHi: hexToAbgr('#3c6875'),
    puddleGlint: hexToAbgr('#7aa7b5'),
    blight: hexToAbgr('#4c2666'),
    blightDark: hexToAbgr('#2c143d'),
    rimTop: '#2a3d20',
    rimLeft: '#182412',
    rimRight: '#0d140a',
  },
  ruins: {
    stoneLight: hexToAbgr('#868d9c'),
    stoneA: hexToAbgr('#666d7c'),
    stoneB: hexToAbgr('#505664'),
    stoneDark: hexToAbgr('#393e4a'),
    mortar: hexToAbgr('#20232b'),
    mossLight: hexToAbgr('#4e6e3d'),
    mossDark: hexToAbgr('#2e4224'),
    puddleDeep: hexToAbgr('#1a2c38'),
    puddle: hexToAbgr('#274152'),
    puddleHi: hexToAbgr('#42667d'),
    puddleGlint: hexToAbgr('#8ab6d4'),
    runeFleck: hexToAbgr('#38bdf8'),
    blight: hexToAbgr('#6b388c'),
    blightDark: hexToAbgr('#3b224d'),
    rimTop: '#4a505c',
    rimLeft: '#2d313a',
    rimRight: '#1a1c22',
  },
  cavern: {
    slateLight: hexToAbgr('#4f5463'),
    slateA: hexToAbgr('#3b3f4d'),
    slateB: hexToAbgr('#2d303b'),
    slateDark: hexToAbgr('#20222b'),
    crack: hexToAbgr('#13141a'),
    ash: hexToAbgr('#666d7d'),
    emberHot: hexToAbgr('#f97316'),
    emberMid: hexToAbgr('#9a3412'),
    crystal: hexToAbgr('#38bdf8'),
    crystalDark: hexToAbgr('#0284c7'),
    blight: hexToAbgr('#5b3b75'),
    rimTop: '#414654',
    rimLeft: '#262933',
    rimRight: '#15171d',
  },
  mire: {
    mudLight: hexToAbgr('#4a4d37'),
    mudA: hexToAbgr('#3a3d2b'),
    mudB: hexToAbgr('#2c2e20'),
    mudDark: hexToAbgr('#1e2015'),
    scab: hexToAbgr('#5e5438'),
    fungus: hexToAbgr('#7c9438'),
    poolDeep: hexToAbgr('#2b3814'),
    poolMid: hexToAbgr('#43571f'),
    poolHi: hexToAbgr('#5d732d'),
    spore: hexToAbgr('#94b043'),
    blight: hexToAbgr('#422847'),
    rimTop: '#3e402d',
    rimLeft: '#26281c',
    rimRight: '#15170f',
  },
  hell: {
    basaltLight: hexToAbgr('#422c30'),
    basaltA: hexToAbgr('#2e1e21'),
    basaltB: hexToAbgr('#211518'),
    basaltDark: hexToAbgr('#140c0e'),
    crack: hexToAbgr('#0a0607'),
    lavaDeep: hexToAbgr('#991b1b'),
    lavaMid: hexToAbgr('#ea580c'),
    lavaHot: hexToAbgr('#fbbf24'),
    runeGlow: hexToAbgr('#dc2626'),
    ruinTile: hexToAbgr('#4f363a'),
    rimTop: '#4f2828',
    rimLeft: '#2e1515',
    rimRight: '#1a0b0b',
  },
  endless: {
    rimTop: '#5c3d6e',
    rimLeft: '#352242',
    rimRight: '#1a1024',
  },
};

function sampleOrganicFlagstone(wx, wy, scaleX, scaleY, seed, n2, dither, pal, opts = {}) {
  const stoneLight = opts.stoneLight ?? pal.stoneLight;
  const stoneA = opts.stoneA ?? pal.stoneA;
  const stoneB = opts.stoneB ?? pal.stoneB;
  const stoneDark = opts.stoneDark ?? pal.stoneDark;
  const mortar = opts.mortar ?? pal.mortar;

  // Domain-warp coordinates so neither horizontal nor vertical seams form straight grid lines
  const warpX = (fbm2D(wx * 0.72 + 3.1, wy * 0.72 - 2.7, seed + 5) - 0.5) * 0.36;
  const warpY = (fbm2D(wx * 0.72 - 5.3, wy * 0.72 + 4.9, seed + 11) - 0.5) * 0.36;
  const u = (wx + warpX) * scaleX;
  const v = (wy + warpY) * scaleY;

  // Per-column vertical offset + variable course height to break horizontal diamond lines
  const baseCol = Math.floor(u);
  const colJitter = (hash2i(baseCol, 7, seed + 19) - 0.5) * 0.44;
  const syRaw = v + colJitter;
  const baseRow = Math.floor(syRaw);
  const courseStretch = hash2i(baseCol, baseRow, seed + 23) > 0.64 ? 1.32 : 0.86;
  const row = Math.floor(syRaw / courseStretch);
  const fy = (syRaw / courseStretch) - row;

  // Per-row stagger and variable slab width
  const rowJitter = (hash2i(row, 13, seed + 17) - 0.5) * 0.44;
  const sxRaw = u + (row & 1) * 0.5 + rowJitter;
  const slabStretch = hash2i(Math.floor(sxRaw), row, seed + 29) > 0.64 ? 1.48 : 0.82;
  const col = Math.floor(sxRaw / slabStretch);
  const fx = (sxRaw / slabStretch) - col;

  const seamW = opts.seamWidth ?? 0.068;
  const seamJitter = (n2 - 0.5) * 0.052;
  const mortarBreak = hash2i(col, row, seed + 61);

  // Broken/chipped corner crevices and weathered mortar seams
  const onHSeam = fy < (seamW / courseStretch) + seamJitter;
  const onVSeam = fx < (seamW / slabStretch) + seamJitter * 0.85;
  const chippedCorner = fx < 0.14 && fy < 0.14 && mortarBreak > 0.6;
  const hairlineCrack = mortarBreak > 0.8 && Math.abs((fx - 0.5) - (fy - 0.5) * 0.7) < 0.032;

  if (onHSeam || onVSeam || chippedCorner || hairlineCrack) {
    if (opts.emberColor && mortarBreak > 0.72 && n2 + dither * 0.15 > 0.54) {
      return opts.emberColor;
    }
    if (opts.dirtColor && n2 + dither * 0.12 > 0.62) {
      return opts.dirtColor;
    }
    return (n2 + dither * 0.15 < 0.36) ? (stoneDark ?? mortar) : mortar;
  }

  // Per-slab moss / lichen patches
  if (opts.mossColor) {
    const mossMask = fbm2D(wx * 1.85 + 7.2, wy * 1.85 - 4.1, seed + 101);
    if (mossMask + dither * 0.12 > 0.72 && (fx < 0.28 || fy < 0.28 || mortarBreak > 0.55)) {
      return (mossMask + dither * 0.1 > 0.8) ? opts.mossColor : (opts.mossDark ?? opts.mossColor);
    }
  }

  // Sunlit top-left bevel vs shadowed bottom-right edge (RO x D3 contrast)
  if (fx < 0.14 || fy < 0.14) {
    if (hash2i(col, row, seed + 83) + dither * 0.2 > 0.44) {
      return stoneLight;
    }
  }
  if (fx > 0.88 || fy > 0.88) {
    if (n2 + dither * 0.18 < 0.5) {
      return stoneDark;
    }
  }

  const tileTone = hash2i(col, row, seed + 17);
  const grain = tileTone * 0.7 + (n2 - 0.5) * 0.28 + dither * 0.2;
  if (grain > 0.68) return stoneLight;
  if (grain > 0.42) return stoneA;
  if (grain > 0.2) return stoneB;
  return stoneDark;
}

const MEADOW_FLOWER_CENTER = hexToAbgr('#fef08a');

function sampleMeadowTuft(wx, wy, seed, pal) {
  const cell = 0.45;
  const cx = Math.floor(wx / cell);
  const cy = Math.floor(wy / cell);
  if (hash2i(cx, cy, seed + 401) <= 0.58) return 0;

  const fx = wx / cell - (cx + 0.5);
  const fy = wy / cell - (cy + 0.5);
  const lx = Math.round((fx - fy) * 7);
  const ly = Math.round((fx + fy) * 5);

  if (ly === 0 && lx >= -1 && lx <= 1) return pal.grassDark;
  if ((ly === -1 || ly === -2) && (lx === 0 || lx === -2 || lx === 2)) return pal.grassLight;
  if (ly === -3 && (lx === -2 || lx === 0 || lx === 2)) return pal.grassBright;
  return 0;
}

function sampleMeadowFlowerCluster(wx, wy, seed, n2, pal) {
  if (n2 <= 0.54) return 0;
  const cell = 0.65;
  const cx = Math.floor(wx / cell);
  const cy = Math.floor(wy / cell);
  const h = hash2i(cx, cy, seed + 99);
  if (h <= 0.76) return 0;

  const fx = wx / cell - (cx + 0.5);
  const fy = wy / cell - (cy + 0.5);
  const lx = Math.round((fx - fy) * 8);
  const ly = Math.round((fx + fy) * 6);

  const fPick = hash2i(cx, cy, seed + 199);
  const petalCol = fPick < 0.35 ? pal.flower1
    : fPick < 0.65 ? pal.flower2
    : fPick < 0.85 ? pal.flower3
    : pal.flower4;
  const centerCol = fPick < 0.35 ? pal.flower2 : MEADOW_FLOWER_CENTER;

  // Primary blossom at (0, 0) + offset secondary blossom
  const offSign = hash2i(cx, cy, seed + 257) > 0.5 ? 1 : -1;
  const blossoms = [
    [0, 0],
    [offSign * 3, 1],
  ];
  if (h > 0.89) blossoms.push([-offSign * 2, -2]);

  for (const [bx, by] of blossoms) {
    const dx = lx - bx;
    const dy = ly - by;
    if (dx === 0 && dy === 0) return centerCol;
    if (Math.abs(dx) + Math.abs(dy) === 1) return petalCol;
    if (dy === 2 && (dx === 0 || dx === 1)) return pal.grassDark;
  }
  return 0;
}

function sampleBiomePixel(mood, wx, wy, halfW, halfH, safeRadius, seed, dither, safeZone = null, primaryMood = null, secondaryMood = null, windingPaths = null) {
  if (mood === 'endless') {
    const pMood = primaryMood && primaryMood !== 'endless' ? primaryMood : 'hell';
    const sMood = secondaryMood && secondaryMood !== 'endless' ? secondaryMood : 'mire';
    if (safeZone && safeZone.radius > 0) {
      const campBox = Math.max(Math.abs(wx - (safeZone.x ?? 0)), Math.abs(wy - (safeZone.y ?? 0)));
      if (campBox <= Math.max(13.2, safeZone.radius * 1.18)) {
        return sampleBiomePixel('hell', wx, wy, halfW, halfH, safeRadius, seed, dither, safeZone, null, null, windingPaths);
      }
    }
    const mixN = fbm2D(wx * 0.14 + 31.7, wy * 0.14 - 19.3, seed + 907) + dither * 0.22;
    const chosenMood = mixN > 0.54 ? sMood : pMood;
    return sampleBiomePixel(chosenMood, wx, wy, halfW, halfH, safeRadius, seed, dither, safeZone, null, null, windingPaths);
  }

  const edgeRatio = Math.max(Math.abs(wx) / halfW, Math.abs(wy) / halfH);
  const dist = Math.hypot(wx, wy);
  const safeRatio = dist / Math.max(1, safeRadius);
  const n1 = fbm2D(wx * 0.42 + 11.3, wy * 0.42 - 7.1, seed);
  const n2 = fbm2D(wx * 1.15 - 3.7, wy * 1.15 + 19.4, seed + 313);
  const fine = hash2i(Math.floor(wx * 8), Math.floor(wy * 8), seed + 701);

  if (mood === 'hub') {
    const pal = BIOME_COLORS.hub;
    const ax = Math.abs(wx);
    const ay = Math.abs(wy);
    const inWalls = ax <= 14.6 && ay <= 14.6;
    const onAvenue = (ax < 2.15 || ay < 2.15) && edgeRatio < 0.985;

    // 1. Outer meadow grass fringes strictly outside ±14.6 walls (except cardinal avenues)
    if (!inWalls && !onAvenue) {
      if (edgeRatio > 0.85 && n1 + (edgeRatio - 0.85) * 2.2 + dither * 0.2 > 0.82) {
        return fine > 0.4 ? pal.blight : pal.blightDark;
      }
      if (edgeRatio < 0.84 && fine > 0.986) {
        return hash2i(Math.floor(wx * 5), Math.floor(wy * 5), seed + 91) > 0.5
          ? pal.flowerGold
          : pal.flowerWhite;
      }
      const gVal = n1 * 0.6 + n2 * 0.4 + dither * 0.22;
      if (gVal > 0.64) return pal.grassLight;
      if (gVal > 0.38) return pal.grassMid;
      return pal.grassDark;
    }

    // 2. Northern Cathedral / Citadel Terrace (|wx| <= 5.4, wy in [-14.6, -8.4])
    if (ax <= 5.4 && wy >= -14.6 && wy <= -8.4) {
      // Stepped risers at wy in [-8.7, -8.4] and [-9.2, -8.9]
      const onStep1 = wy >= -8.7 && wy <= -8.4;
      const onStep2 = wy >= -9.2 && wy <= -8.9;
      if (onStep1 || onStep2) {
        const riserTop = onStep1 ? wy < -8.56 : wy < -9.06;
        if (ax <= 1.05) {
          return riserTop ? pal.runnerCrimsonHi : pal.runnerCrimson;
        }
        return riserTop ? pal.terraceTile : pal.mortar;
      }

      // Central royal crimson & gold runner (|wx| <= 1.05, wy in [-14.2, -8.6])
      if (ax <= 1.05 && wy >= -14.2 && wy <= -8.6) {
        const onGoldTrim = ax > 0.87 || wy < -14.04 || wy > -8.76;
        if (onGoldTrim) {
          return dither > 0.15 ? pal.runnerGold : pal.sandMid;
        }
        const weave = ((Math.floor(wx * 6) + Math.floor(wy * 6)) & 1) === 0;
        return (weave && dither > -0.1) ? pal.runnerCrimsonHi : pal.runnerCrimson;
      }

      // Weathered marble/limestone terrace slabs with organic mortar breaks, crevices & AO
      const terraceCol = sampleOrganicFlagstone(wx, wy, 1.05, 1.08, seed + 41, n2, dither, pal, {
        stoneLight: pal.terraceTile,
        stoneA: pal.stoneLight,
        stoneB: pal.terraceTileB,
        stoneDark: pal.stoneB,
        mortar: pal.mortar,
        seamWidth: 0.055,
      });
      // Subtle AO darkening near northern cathedral base and terrace borders
      if (wy < -14.15 || ax > 5.15) {
        return dither > 0.1 ? darkenAbgr(terraceCol, 0.8) : terraceCol;
      }
      return terraceCol;
    }

    // 3. Training / Sparring Yard (wx in [3.6, 12.8], wy in [2.4, 8.2])
    if (wx >= 3.6 && wx <= 12.8 && wy >= 2.4 && wy <= 8.2) {
      const onCurb = wx < 3.92 || wx > 12.48 || wy < 2.72 || wy > 7.88;
      if (onCurb) {
        const curbPos = (wx < 3.92 || wx > 12.48) ? wy : wx;
        const jCoord = curbPos * 1.15 + (n2 - 0.5) * 0.35;
        const blockIdx = Math.floor(jCoord);
        const jFrac = jCoord - blockIdx;
        if (jFrac < 0.09) return pal.mortar;
        const blockTone = hash2i(blockIdx, Math.floor(wx + wy), seed + 131) + dither * 0.18;
        if (blockTone > 0.65) return pal.stoneB;
        return pal.stoneDark;
      }
      const sandVal = n1 * 0.45 + n2 * 0.35 + dither * 0.24;
      const nearCurbAO = wx < 4.12 || wx > 12.28 || wy < 2.92 || wy > 7.68;
      if (nearCurbAO && dither > 0.05) return pal.sandDark;
      if (sandVal > 0.66) return pal.sandLight;
      if (sandVal > 0.34) return pal.sandMid;
      return pal.sandDark;
    }

    // 4. Garden Beds (NE courtyard garden & 4 inner corner tree beds)
    const inNeGardenBed = wx >= 6.4 && wx <= 12.4 && wy >= -8.0 && wy <= -2.6;
    const cornerTreeDist = Math.hypot(ax - 12.6, ay - 12.6);
    if (inNeGardenBed || cornerTreeDist < 1.25) {
      const onNeCurb = inNeGardenBed && (wx < 6.65 || wx > 12.15 || wy < -7.75 || wy > -2.85);
      const onCornerCurb = !inNeGardenBed && cornerTreeDist > 1.04;
      if (onNeCurb || onCornerCurb) {
        return dither > 0 ? pal.stoneDark : pal.mortar;
      }
      const nearAnchor =
        Math.hypot(wx - 8.0, wy + 6.2) < 1.1 ||
        Math.hypot(wx - 9.6, wy + 3.6) < 1.1 ||
        Math.hypot(wx - 11.4, wy + 6.6) < 1.1 ||
        cornerTreeDist < 0.78;
      if (nearAnchor) {
        return (n2 + dither * 0.2 > 0.5) ? pal.soilMid : pal.soilDark;
      }
      const turfVal = n1 * 0.55 + n2 * 0.45 + dither * 0.2;
      if (turfVal > 0.62) return pal.grassLight;
      if (turfVal > 0.35) return pal.grassMid;
      return pal.grassDark;
    }

    // 5. Market Row & Service Quarter (wx in [-12.8, -3.0], wy in [-5.6, 9.2])
    if (wx >= -12.8 && wx <= -3.0 && wy >= -5.6 && wy <= 9.2 && !onAvenue) {
      const cartWear = (wx > -6.6 && wx < -5.2) || (wy > -0.95 && wy < 0.95);
      if (cartWear && n2 + dither * 0.22 > 0.5) {
        return n1 + dither * 0.15 < 0.42 ? pal.dirtDark : pal.dirt;
      }
      return sampleOrganicFlagstone(wx, wy, 1.85, 1.9, seed + 120, n2, dither, pal, {
        seamWidth: cartWear ? 0.1 : 0.078,
        dirtColor: pal.dirtDark,
        mossColor: pal.grassDark,
        mossDark: pal.mortar,
      });
    }

    // 6. Grand Plaza, Diamond/Radial Trim, Avenue Curbs & Cardinal Avenues
    const onAvenueCurb =
      ((ax >= 2.05 && ax <= 2.30 && ay >= 2.8) || (ay >= 2.05 && ay <= 2.30 && ax >= 2.8)) &&
      (inWalls || edgeRatio < 0.985);
    if (onAvenueCurb) {
      const along = ax >= 2.05 && ax <= 2.30 ? wy : wx;
      const curbCoord = along * 1.25 + (n2 - 0.5) * 0.32;
      const curbIdx = Math.floor(curbCoord);
      if (curbCoord - curbIdx < 0.09) return pal.mortar;
      const curbTone = hash2i(curbIdx, Math.floor(ax + ay), seed + 149) + dither * 0.18;
      return curbTone > 0.62 ? pal.stoneB : pal.stoneDark;
    }

    // Radial ring around central fountain (dist in [2.0, 2.45]) & diamond trim (|wx| + |wy| in [6.8, 7.25])
    const manhattan = ax + ay;
    const onRadialTrim = dist >= 2.0 && dist <= 2.45;
    const onDiamondTrim = manhattan >= 6.8 && manhattan <= 7.25;
    if (onRadialTrim || onDiamondTrim) {
      const trimCoord = (onRadialTrim ? Math.atan2(wy, wx) * 4.5 : (wx - wy) * 1.35) + (n2 - 0.5) * 0.25;
      const trimIdx = Math.floor(trimCoord);
      if (trimCoord - trimIdx < 0.08) {
        return pal.mortar;
      }
      const isGoldEdge =
        (onRadialTrim && (dist < 2.1 || dist > 2.35)) ||
        (onDiamondTrim && (manhattan < 6.9 || manhattan > 7.15));
      const wear = n2 + dither * 0.22;
      if (isGoldEdge) {
        if (wear < 0.34) return pal.stoneB;
        return wear > 0.62 ? pal.runnerGold : pal.sandDark;
      }
      if (wear < 0.28) return pal.stoneB;
      return wear > 0.58 ? pal.stoneLight : pal.stoneA;
    }

    // Organic weathered flagstones with staggered slab lengths, moss & perimeter AO
    const plazaCol = sampleOrganicFlagstone(wx, wy, 1.32, 1.35, seed, n2, dither, pal, {
      seamWidth: 0.065,
      dirtColor: pal.dirtDark,
      mossColor: pal.grassDark,
      mossDark: pal.mortar,
    });
    if (inWalls && (ax > 13.95 || ay > 13.95)) {
      return dither > -0.1 ? darkenAbgr(plazaCol, 0.78) : plazaCol;
    }
    return plazaCol;
  }

  // Biome-Specific Forward Base Courtyards on Maps 2-7 & Endless (suppresses fissures, pools, lava, blight)
  if (safeZone && safeZone.radius > 0) {
    const campX = safeZone.x ?? 0;
    const campY = safeZone.y ?? 0;
    const campR = safeZone.radius;
    const rdx = wx - campX;
    const rdy = wy - campY;
    const campDist = Math.hypot(rdx, rdy);
    const campBox = Math.max(Math.abs(rdx), Math.abs(rdy));
    const hubPal = BIOME_COLORS.hub;
    const meadowPal = BIOME_COLORS.meadow;
    const wildsPal = BIOME_COLORS.wilds;
    const ruinsPal = BIOME_COLORS.ruins;
    const cavPal = BIOME_COLORS.cavern;
    const mirePal = BIOME_COLORS.mire;
    const hellPal = BIOME_COLORS.hell;

    // 1. Fortified Walled Courtyards (wilds stockade, ruins stone keep, cavern ironhold, mire boardwalk redoubt, hell war-citadel)
    const isFortressBase =
      mood === 'wilds' || mood === 'ruins' || mood === 'cavern' || mood === 'mire' || mood === 'hell';
    const fortHalf =
      mood === 'hell' ? 9.4 :
      mood === 'ruins' || mood === 'cavern' ? 9.0 :
      mood === 'mire' ? 8.6 :
      8.4; // wilds stockade

    // Paved gate causeway aprons extending cleanly out each fortress's primary gateway(s)
    const isSouthEntry = campY > 35 && Math.abs(campX) < 12;
    const isWestEntry = campX < -35 && Math.abs(campY) < 12;
    const isSwEntry = campX < -18 && campY > 18;
    const isSeEntry = campX > 18 && campY > 18;
    const inGateApron =
      (isSouthEntry && (
        (rdy < -fortHalf + 0.5 && rdy > -fortHalf - 3.6 && Math.abs(rdx) < 2.55) ||
        (mood === 'hell' && Math.abs(rdy) < 2.2 && Math.abs(rdx) > fortHalf - 0.5 && Math.abs(rdx) < fortHalf + 2.6)
      )) ||
      (isWestEntry && (
        (rdx > fortHalf - 0.5 && rdx < fortHalf + 3.6 && Math.abs(rdy) < 2.55) ||
        (rdy < -fortHalf + 0.5 && rdy > -fortHalf - 2.6 && Math.abs(rdx) < 2.2)
      )) ||
      (isSwEntry && (
        (rdy < -fortHalf + 0.5 && rdy > -fortHalf - 3.2 && Math.abs(rdx) < 2.45) ||
        (rdx > fortHalf - 0.5 && rdx < fortHalf + 3.2 && Math.abs(rdy) < 2.45)
      )) ||
      (isSeEntry && (
        (rdy < -fortHalf + 0.5 && rdy > -fortHalf - 3.2 && Math.abs(rdx) < 2.45) ||
        (rdx < -fortHalf + 0.5 && rdx > -fortHalf - 3.2 && Math.abs(rdy) < 2.45)
      ));

    if (isFortressBase && (campBox <= fortHalf + 0.35 || inGateApron)) {
      const gx = Math.floor(wx * 1.15);
      const gy = Math.floor(wy * 1.15);
      const fx = ((wx * 1.15) % 1 + 1) % 1;
      const fy = ((wy * 1.15) % 1 + 1) % 1;
      const isBorderBand = !inGateApron && campBox >= fortHalf - 0.72;
      const dVal = n1 * 0.42 + n2 * 0.58 + dither * 0.22;

      if (mood === 'ruins') {
        // Vanguard Stone Keep: mortared ashlar flagstones + octagonal central war-court mosaic
        if (isBorderBand) {
          return (fx < 0.1 || fy < 0.1) ? ruinsPal.mortar : (dVal > 0.5 ? ruinsPal.stoneDark : ruinsPal.stoneB);
        }
        if (campDist < 2.45 && campDist > 2.05) {
          return (Math.abs(rdx) < 0.35 || Math.abs(rdy) < 0.35) ? hubPal.trimGold : ruinsPal.stoneA;
        }
        if (campDist <= 2.05) {
          const checker = (Math.floor(rdx * 1.4) + Math.floor(rdy * 1.4)) & 1;
          return checker ? tintAbgr(ruinsPal.stoneA, 1.12, 1.10, 1.04) : tintAbgr(ruinsPal.stoneB, 1.04, 1.03, 1.01);
        }
        if (fx < 0.08 || fy < 0.08) return ruinsPal.mortar;
        const tileTone = hash2i(gx, gy, seed + 19) + dither * 0.18;
        if (Math.abs(rdy) < 1.9 && rdx > 0) {
          return tileTone > 0.5 ? tintAbgr(ruinsPal.stoneA, 1.14, 1.12, 1.08) : tintAbgr(ruinsPal.stoneB, 1.08, 1.06, 1.04);
        }
        return tileTone > 0.62 ? ruinsPal.stoneA : tileTone > 0.28 ? ruinsPal.stoneB : ruinsPal.stoneDark;
      }

      if (mood === 'cavern') {
        // Delver's Ironhold: dark fitted dwarven slate blocks + glowing ember/azure grout seams
        if (isBorderBand) {
          if ((fx < 0.09 || fy < 0.09) && hash2i(gx, gy, seed + 31) > 0.55) return cavPal.emberMid;
          return dVal > 0.5 ? cavPal.slateDark : cavPal.slateB;
        }
        if (campDist < 2.35 && campDist > 2.0) {
          return dVal > 0.45 ? cavPal.emberMid : cavPal.slateLight;
        }
        if (fx < 0.08 || fy < 0.08) {
          if ((Math.abs(rdx) < 1.9 && rdy < 0) || (Math.abs(rdy) < 1.9 && rdx < 0)) {
            return cavPal.slateLight;
          }
          return cavPal.slateDark;
        }
        const tileTone = hash2i(gx, gy, seed + 47) + dither * 0.16;
        return tileTone > 0.64
          ? tintAbgr(cavPal.slateLight, 1.08, 1.10, 1.15)
          : tileTone > 0.26
            ? tintAbgr(cavPal.slateB, 1.08, 1.08, 1.12)
            : cavPal.slateDark;
      }

      if (mood === 'mire') {
        // Plagueward Redoubt: raised dry timber-plank boardwalk deck + ward-stone curbing keeping muck out
        if (isBorderBand) {
          const wardTick = (Math.floor((wx + wy) * 1.4) & 3) === 0;
          if (wardTick && dVal > 0.55) return mirePal.scab;
          return dVal > 0.5 ? hubPal.trimWood : mirePal.mudDark;
        }
        // Horizontal wooden planks with crisp nail-seams & staggered end joints
        const plankRow = Math.floor(wy * 2.4);
        const plankFy = ((wy * 2.4) % 1 + 1) % 1;
        const plankShift = (plankRow & 1) * 1.25;
        const plankFx = (((wx + plankShift) * 0.42) % 1 + 1) % 1;
        if (plankFy < 0.11 || plankFx < 0.03) return mirePal.mudDark;
        const woodGrain = hash2i(Math.floor(wx * 0.42 + plankShift), plankRow, seed + 71) + dither * 0.18;
        if (campDist < 2.2) {
          // Central ward stone hearth ring on the boardwalk
          if (campDist > 1.85) return ruinsPal.stoneB;
          return woodGrain > 0.5 ? ruinsPal.stoneA : ruinsPal.stoneDark;
        }
        if (woodGrain > 0.65) return tintAbgr(hubPal.trimWoodHi, 0.88, 0.86, 0.78);
        if (woodGrain > 0.30) return tintAbgr(hubPal.trimWood, 0.85, 0.84, 0.76);
        return darkenAbgr(hubPal.trimWood, 0.74);
      }

      if (mood === 'hell') {
        // Obsidian War-Citadel: carved dark basalt flagstones + glowing molten-gold ward lines
        if (isBorderBand) {
          if (fx < 0.09 || fy < 0.09) return hellPal.runeGlow;
          return dVal > 0.5 ? hellPal.basaltLight : hellPal.basaltDark;
        }
        if (campDist < 2.6 && campDist > 2.25) {
          return hellPal.runeGlow;
        }
        if (campDist <= 2.25) {
          const checker = (Math.floor(rdx * 1.4) + Math.floor(rdy * 1.4)) & 1;
          return checker ? hellPal.ruinTile : hellPal.basaltLight;
        }
        // Ceremonial North war-avenue runner
        if (Math.abs(rdx) < 1.85 && rdy < 0) {
          if (Math.abs(Math.abs(rdx) - 1.72) < 0.14) return hellPal.runeGlow;
          if (fx < 0.08 || fy < 0.08) return hellPal.basaltDark;
          return dVal > 0.48 ? hellPal.ruinTile : hellPal.basaltA;
        }
        if (fx < 0.08 || fy < 0.08) return hellPal.basaltDark;
        const bVal = hash2i(gx, gy, seed + 93) + dither * 0.18;
        return bVal > 0.62 ? hellPal.ruinTile : bVal > 0.28 ? hellPal.basaltA : hellPal.basaltB;
      }

      // wilds (Thicket Stockade): packed ranger courtyard earth + timber boardwalk cross-lanes & hearth ring
      if (isBorderBand) {
        return dVal > 0.52 ? hubPal.trimWoodHi : hubPal.trimWood;
      }
      const onCrossWalk = (Math.abs(rdx) < 1.45 && rdy < 0.6) || (Math.abs(rdy) < 1.45 && rdx > -0.6);
      if (onCrossWalk && campDist > 1.7) {
        const pRow = Math.abs(rdx) < 1.45 ? ((wy * 2.5) % 1 + 1) % 1 : ((wx * 2.5) % 1 + 1) % 1;
        if (pRow < 0.14) return wildsPal.dirtDark;
        return dVal > 0.5 ? hubPal.trimWoodHi : hubPal.trimWood;
      }
      if (campDist < 1.85) {
        return dVal > 0.55 ? hubPal.stoneB : hubPal.stoneDark;
      }
      if (fine > 0.955) return wildsPal.stepStone;
      if (dVal > 0.72) return wildsPal.dirtBright;
      if (dVal > 0.46) return wildsPal.dirtLight;
      if (dVal > 0.24) return wildsPal.dirt;
      return wildsPal.dirtDark;
    }

    // 2. Meadow Waystation (Map 2): inviting sunlit cobblestone & packed-earth trade courtyard
    const campRatio = campDist / Math.max(1, campR);
    if (campRatio <= 1.0 + (n2 - 0.5) * 0.04) {
      // Cobblestone hearth square + north gate apron
      const onNorthLane = Math.abs(rdx) < 2.1 && rdy < 1.2 && rdy > -campR;
      const inHearthPad = Math.hypot(rdx, rdy - 0.4) < 2.25;
      const dVal = n1 * 0.42 + n2 * 0.58 + dither * 0.22;

      if (campRatio >= 0.90 + (n2 - 0.5) * 0.04 && !onNorthLane) {
        const stoneVal = n2 + dither * 0.18;
        return stoneVal > 0.54 ? hubPal.stoneB : hubPal.trimWood;
      }
      if (inHearthPad || onNorthLane) {
        const gx = Math.floor(wx * 1.4);
        const gy = Math.floor(wy * 1.4);
        const fx = ((wx * 1.4) % 1 + 1) % 1;
        const fy = ((wy * 1.4) % 1 + 1) % 1;
        if (fx < 0.11 || fy < 0.11) return hubPal.mortar;
        const cVal = hash2i(gx, gy, seed + 61) + dither * 0.18;
        return cVal > 0.58 ? hubPal.stoneA : cVal > 0.26 ? hubPal.stoneB : hubPal.stoneDark;
      }
      if (campRatio > 0.78 && n2 + dither * 0.22 > 0.68) {
        return n1 > 0.5 ? meadowPal.grassLight : meadowPal.grassMid;
      }
      if (fine > 0.96) return meadowPal.stepStone;
      if (dVal > 0.72) return meadowPal.dirtBright;
      if (dVal > 0.48) return meadowPal.dirtLight;
      if (dVal > 0.26) return meadowPal.dirt;
      return meadowPal.dirtDark;
    }
  }

  if (mood === 'meadow') {
    const pal = BIOME_COLORS.meadow;

    // 1. Sparkling Meadow Brook along the eastern flank with ripples, lily pads, pebble shore & golden reeds
    const streamCenter = 13.8 + Math.sin(wy * 0.24 + seed * 0.03) * 2.1 + Math.cos(wy * 0.11) * 0.7;
    const dStream = Math.abs(wx - streamCenter) + (n2 - 0.5) * 0.42;
    if (dStream < 1.62 && edgeRatio < 0.92) {
      if (dStream < 0.92) {
        // Occasional floating emerald lily pads near the calmer edges
        if (dStream > 0.34 && dStream < 0.84) {
          const lxCell = Math.floor(wx * 2.4);
          const lyCell = Math.floor(wy * 2.4);
          const lHash = hash2i(lxCell, lyCell, seed + 733);
          if (lHash > 0.86) {
            const lfx = wx * 2.4 - (lxCell + 0.5);
            const lfy = wy * 2.4 - (lyCell + 0.5);
            const lDist = lfx * lfx + lfy * lfy;
            if (lDist < 0.095 && !(lfx > 0.05 && Math.abs(lfy) < 0.06)) {
              if (lDist < 0.014 && lHash > 0.93) return pal.flower3;
              return lfx + lfy < 0 ? pal.lilyPadHi : pal.lilyPad;
            }
          }
        }
        // Shimmering current ripples
        const ripple = Math.sin(wy * 5.2 + wx * 2.8 + n2 * 4.5);
        if (dStream < 0.42) {
          if (ripple > 0.91 && fine > 0.55) return pal.streamHi;
          return pal.streamDeep;
        }
        if (ripple > 0.86 && fine > 0.65) return pal.streamSparkle;
        if (dStream > 0.74 && ripple > 0.4) return pal.streamHi;
        return pal.streamMid;
      }
      if (dStream < 1.24) {
        // Damp river-pebble & sandy gravel bank
        const pxCell = Math.floor(wx * 5.2);
        const pyCell = Math.floor(wy * 5.2);
        const peb = hash2i(pxCell, pyCell, seed + 512);
        if (peb > 0.68) {
          const pfx = wx * 5.2 - (pxCell + 0.5);
          const pfy = wy * 5.2 - (pyCell + 0.5);
          if (pfx * pfx + pfy * pfy < 0.16) {
            if (peb > 0.9) return pal.stepStoneHi;
            return peb > 0.78 ? pal.stepStone : pal.stepStoneDark;
          }
        }
        return n2 + dither * 0.2 > 0.44 ? pal.dirt : pal.dirtDark;
      }
      // Lush sedge & golden reed bank blending into meadow grass
      const rxCell = Math.floor(wx * 6.2);
      const ryCell = Math.floor(wy * 6.2);
      const reed = hash2i(rxCell, ryCell, seed + 613);
      if (reed > 0.66) {
        const rfx = Math.abs(wx * 6.2 - (rxCell + 0.5));
        if (rfx < 0.19) return reed > 0.84 ? pal.reedGold : pal.grassBright;
      }
      const bankBase = sampleMeadowGroundTexel(wx, wy, n1, n2, dither, seed, pal);
      return darkenAbgr(bankBase, 0.9);
    }

    // 2. Winding Sunlit Country Trails with worn cart tracks, stepping stones & feathered grass edges
    const pathHit = windingPaths && windingPaths.length > 0
      ? getDistanceToPath(windingPaths, wx, wy)
      : null;
    if (pathHit && pathHit.dist < pathHit.halfWidth + 0.75) {
      const trailMask = pathHit.normalizedDist + (n2 - 0.5) * 0.34;
      if (trailMask < 0.80) {
        // Occasional embedded flat weathered stepping stones near trail center
        if (trailMask < 0.42) {
          const sxCell = Math.floor(wx * 1.45);
          const syCell = Math.floor(wy * 1.45);
          const stH = hash2i(sxCell, syCell, seed + 449);
          if (stH > 0.74) {
            const sfx = (wx * 1.45 - (sxCell + 0.5)) * 1.15;
            const sfy = (wy * 1.45 - (syCell + 0.5)) * 1.35;
            const sd = sfx * sfx + sfy * sfy;
            if (sd < 0.15) {
              if (sd > 0.11) return pal.dirtDark;
              return sfx + sfy < -0.05 ? pal.stepStoneHi : stH > 0.86 ? pal.stepStone : pal.stepStoneDark;
            }
          }
        }
        // Subtle twin cart-wheel ruts flanking center line
        const rutDist = Math.abs(trailMask - 0.36);
        if (rutDist < 0.12 && n2 + dither * 0.2 < 0.56) {
          return pal.dirtDark;
        }
        // Small warm gravel pebbles near trail shoulders
        if (fine > 0.945 && trailMask > 0.42) {
          return fine > 0.975 ? pal.stepStone : pal.dirtDark;
        }
        const dVal = n1 * 0.35 + n2 * 0.65 + dither * 0.22;
        if (dVal > 0.74) return pal.dirtBright;
        if (dVal > 0.50) return pal.dirtLight;
        if (dVal > 0.28) return pal.dirt;
        return pal.dirtDark;
      }
      if (trailMask < 1.10) {
        const grassCol = sampleMeadowGroundTexel(wx, wy, n1, n2, dither, seed, pal);
        const edgeBlend = Math.max(0, Math.min(1, (1.10 - trailMask) / 0.30));
        if (edgeBlend + dither * 0.25 > 0.52) {
          return blendAbgr(grassCol, n2 > 0.48 ? pal.dirt : pal.dirtDark, 0.72);
        }
        return blendAbgr(grassCol, pal.dirtDark, 0.22);
      }
    }

    // 3. Outer creeping blight near zone perimeter
    if (edgeRatio > 0.84 && n1 + (edgeRatio - 0.84) * 2.1 + dither * 0.2 > 0.86) {
      return fine > 0.5 ? pal.blight : pal.blightDark;
    }

    // 4. Base Remodeled Pixel-Art Meadow Ground + Subtle Wildflower Accents
    const baseGrass = sampleMeadowGroundTexel(wx, wy, n1, n2, dither, seed, pal);
    const flowerPx = sampleMeadowFlowerCluster(wx, wy, seed, n2, pal);
    if (flowerPx) return flowerPx;

    // Only draw procedural 3-blade tufts when the pixel-art tile hasn't loaded yet
    if (!getMeadowGroundBuffer()) {
      const tuftPx = sampleMeadowTuft(wx, wy, seed, pal);
      if (tuftPx) return tuftPx;
    }
    return baseGrass;
  }

  if (mood === 'wilds') {
    const pal = BIOME_COLORS.wilds;

    // 1. Winding Overgrown Woodland Trails with mossy stepping stones, fallen leaves & feathered earth edges
    const pathHit = windingPaths && windingPaths.length > 0
      ? getDistanceToPath(windingPaths, wx, wy)
      : null;
    if (pathHit && pathHit.dist < pathHit.halfWidth + 0.78) {
      const trailMask = pathHit.normalizedDist + (n2 - 0.5) * 0.36;
      if (trailMask < 0.78) {
        // Scattered mossy woodland stepping stones near center of trail
        if (trailMask < 0.44) {
          const sxCell = Math.floor(wx * 1.35);
          const syCell = Math.floor(wy * 1.35);
          const stH = hash2i(sxCell, syCell, seed + 523);
          if (stH > 0.76) {
            const sfx = (wx * 1.35 - (sxCell + 0.5)) * 1.2;
            const sfy = (wy * 1.35 - (syCell + 0.5)) * 1.3;
            const sd = sfx * sfx + sfy * sfy;
            if (sd < 0.14) {
              if (sd > 0.10) return stH > 0.88 ? pal.moss : pal.dirtDark;
              return sfx + sfy < -0.04 ? pal.stepStoneHi : stH > 0.86 ? pal.stepStone : pal.stepStoneDark;
            }
          }
        }
        // Fallen autumn leaves & forest pebbles along worn footpath shoulders
        if (fine > 0.955 && trailMask > 0.35) {
          return fine > 0.98 ? pal.leafBright : pal.leaf;
        }
        if (fine > 0.925 && trailMask > 0.48) {
          return pal.dirtDark;
        }
        const dVal = n1 * 0.35 + n2 * 0.65 + dither * 0.22;
        if (dVal > 0.74) return pal.dirtBright;
        if (dVal > 0.50) return pal.dirtLight;
        if (dVal > 0.28) return pal.dirt;
        return pal.dirtDark;
      }
      if (trailMask < 1.08) {
        const floorCol = sampleWildsGroundTexel(wx, wy, n1, n2, dither, seed, pal);
        const edgeBlend = Math.max(0, Math.min(1, (1.08 - trailMask) / 0.30));
        if (edgeBlend + dither * 0.24 > 0.52) {
          return blendAbgr(floorCol, n2 > 0.48 ? pal.dirt : pal.dirtDark, 0.74);
        }
        return blendAbgr(floorCol, pal.dirtDark, 0.24);
      }
    }

    // 2. Outer-edge creeping twilight blight hints
    if (edgeRatio > 0.78 && n1 + (edgeRatio - 0.78) * 1.9 + dither * 0.2 > 0.82) {
      return fine > 0.55 ? pal.blight : pal.blightDark;
    }

    // 3. Shallow woodland rainwater pools with damp mossy rims & sky-glint ripples
    if (n1 < 0.23 && n2 < 0.42 && edgeRatio < 0.88) {
      const poolDepth = (0.23 - n1) * 4.5 + (0.42 - n2) * 1.2;
      if (poolDepth < 0.16) {
        const base = sampleWildsGroundTexel(wx, wy, n1, n2, dither, seed, pal);
        return blendAbgr(base, pal.dirtDark, 0.58);
      }
      const ripple = Math.sin(wy * 4.8 + wx * 3.1 + n2 * 4.0);
      if (poolDepth > 0.52) {
        if (ripple > 0.90 && fine > 0.6) return pal.puddleHi;
        return pal.puddleDeep;
      }
      if (ripple > 0.88 && fine > 0.68) return pal.puddleGlint;
      return (n2 + dither * 0.16 > 0.28) ? pal.puddleHi : pal.puddle;
    }

    // 4. Base Remodeled Pixel-Art Woodland Floor + Subtle Amber Sap & Moss Accents
    const baseFloor = sampleWildsGroundTexel(wx, wy, n1, n2, dither, seed, pal);
    if (fine > 0.990 && n2 > 0.60) {
      return pal.amberFleck;
    }
    if (!getWildsGroundBuffer()) {
      if (n1 > 0.68 && n2 > 0.54) return pal.moss;
      if (fine > 0.962 && n2 < 0.48) return pal.leaf;
    }
    return baseFloor;
  }

  if (mood === 'ruins') {
    const pal = BIOME_COLORS.ruins;
    // 1. Creeping violet corruption veins near edges
    if (edgeRatio > 0.74 && n1 + (edgeRatio - 0.74) * 1.8 + dither * 0.2 > 0.84) {
      return n2 > 0.52 ? pal.blight : pal.blightDark;
    }

    // 2. Broken stone causeway along windingPaths
    const pathHit = windingPaths && windingPaths.length > 0
      ? getDistanceToPath(windingPaths, wx, wy)
      : null;
    const trailMask = pathHit ? (pathHit.normalizedDist + (n2 - 0.5) * 0.30) : 99;
    const onCauseway = pathHit && pathHit.dist < pathHit.halfWidth + 0.65 && trailMask < 0.98;

    const baseStone = sampleRuinsGroundTexel(wx, wy, n1, n2, dither, seed, pal);

    if (onCauseway) {
      // Slightly raised, brighter weathered temple causeway with curb border
      if (trailMask > 0.82) {
        return darkenAbgr(baseStone, 0.78);
      }
      return tintAbgr(baseStone, 1.13, 1.11, 1.07);
    }

    // 3. Sunken courtyard reflective rainwater pools with damp darkened rims & sky ripples
    if (n1 < 0.25 && n2 < 0.41 && edgeRatio < 0.86) {
      const poolDepth = (0.25 - n1) * 4.2 + (0.41 - n2) * 1.2;
      if (poolDepth < 0.16) {
        return darkenAbgr(baseStone, 0.72);
      }
      const ripple = Math.sin(wy * 4.6 + wx * 2.9 + n2 * 3.8);
      if (poolDepth > 0.52) {
        if (ripple > 0.88 && fine > 0.62) return pal.puddleHi;
        return pal.puddleDeep;
      }
      if (ripple > 0.86 && fine > 0.66) return pal.puddleGlint;
      return (n2 + dither * 0.14 > 0.28) ? pal.puddleHi : pal.puddle;
    }

    // 4. Subtle mossy ruin pockets & rare arcane rune dust specks
    if (n1 > 0.70 && n2 > 0.56) {
      return blendAbgr(baseStone, (n2 + dither * 0.2 > 0.68) ? pal.mossLight : pal.mossDark, 0.55);
    }
    if (fine > 0.993 && n2 > 0.62) {
      return pal.runeFleck;
    }

    return baseStone;
  }

  if (mood === 'cavern') {
    const pal = BIOME_COLORS.cavern;
    const baseSlate = sampleCavernGroundTexel(wx, wy, n1, n2, dither, seed, pal);

    // 1. Worn delver ash & packed-gravel trails along windingPaths
    const pathHit = windingPaths && windingPaths.length > 0
      ? getDistanceToPath(windingPaths, wx, wy)
      : null;
    if (pathHit && pathHit.dist < pathHit.halfWidth + 0.72) {
      const trailMask = pathHit.normalizedDist + (n2 - 0.5) * 0.34;
      if (trailMask < 0.80) {
        if (fine > 0.955 && trailMask > 0.34) {
          return fine > 0.98 ? pal.ash : pal.slateLight;
        }
        const ashCol = tintAbgr(baseSlate, 1.18, 1.17, 1.14);
        return blendAbgr(ashCol, n2 + dither * 0.2 > 0.52 ? pal.ash : pal.slateLight, 0.32);
      }
      if (trailMask < 1.08) {
        const edgeBlend = Math.max(0, Math.min(1, (1.08 - trailMask) / 0.28));
        if (edgeBlend + dither * 0.22 > 0.52) {
          return blendAbgr(baseSlate, pal.slateLight, 0.36);
        }
        return darkenAbgr(baseSlate, 0.88);
      }
    }

    // 2. Jagged cavern floor fissures with glowing ember seams & faint scorched stone rim
    const ridge = Math.abs(n1 - 0.5) * 2 + (n2 - 0.5) * 0.18;
    if (ridge < 0.036 && safeRatio > 0.65) {
      return pal.emberHot;
    }
    if (ridge < 0.066 && safeRatio > 0.65) {
      return pal.emberMid;
    }
    if (ridge < 0.092) {
      return pal.crack;
    }
    if (ridge < 0.128 && safeRatio > 0.65) {
      return blendAbgr(baseSlate, pal.emberMid, 0.22);
    }

    // 3. Rare subterranean crystal mineral flecks & outer twilight blight hints
    if (fine > 0.989 && n2 > 0.62) {
      return n1 > 0.52 ? pal.crystal : pal.crystalDark;
    }
    if (edgeRatio > 0.78 && n1 + (edgeRatio - 0.78) * 1.7 + dither * 0.2 > 0.88) {
      return pal.blight;
    }

    return baseSlate;
  }

  if (mood === 'mire') {
    const pal = BIOME_COLORS.mire;
    const pathHit = windingPaths && windingPaths.length > 0
      ? getDistanceToPath(windingPaths, wx, wy)
      : null;
    if (pathHit && pathHit.dist < pathHit.halfWidth + 0.65) {
      const trailMask = pathHit.normalizedDist + (n2 - 0.5) * 0.38;
      if (trailMask < 0.82 || (trailMask < 1.05 && dither + (1.05 - trailMask) * 2.2 > 0.34)) {
        const tVal = n1 * 0.4 + n2 * 0.6 + dither * 0.22;
        if (tVal > 0.62) return pal.scab;
        if (tVal > 0.30) return pal.mudLight;
        return pal.mudA;
      }
    }
    // Bubbling toxic mire/bog pools
    const poolMask = n1 * 0.72 + n2 * 0.28 + dither * 0.16;
    if (poolMask < 0.36 && safeRatio > 0.75) {
      if (fine > 0.972) return pal.spore;
      if (poolMask < 0.19) return pal.poolDeep;
      if (poolMask < 0.28) return pal.poolMid;
      return pal.poolHi;
    }
    // Scabbed earth & fungal veins
    if (fine > 0.978 && n2 > 0.52) {
      return pal.fungus;
    }
    if (edgeRatio > 0.78 && n2 + (edgeRatio - 0.78) * 1.6 > 0.9) {
      return pal.blight;
    }
    const val = n1 * 0.5 + n2 * 0.5 + dither * 0.24;
    if (val > 0.78) return pal.scab;
    if (val > 0.62) return pal.mudLight;
    if (val > 0.44) return pal.mudA;
    if (val > 0.24) return pal.mudB;
    return pal.mudDark;
  }

  // 'hell' (hellforge_depths)
  const pal = BIOME_COLORS.hell;
  const pathHit = windingPaths && windingPaths.length > 0
    ? getDistanceToPath(windingPaths, wx, wy)
    : null;
  if (pathHit && pathHit.dist < pathHit.halfWidth + 0.65) {
    const trailMask = pathHit.normalizedDist + (n2 - 0.5) * 0.38;
    if (trailMask < 0.82 || (trailMask < 1.05 && dither + (1.05 - trailMask) * 2.2 > 0.34)) {
      const tVal = n1 * 0.4 + n2 * 0.6 + dither * 0.22;
      if (tVal > 0.66) return pal.ruinTile;
      if (tVal > 0.34) return pal.basaltLight;
      return pal.basaltA;
    }
  }
  const fissure = Math.abs(n1 - 0.5) * 2 + (n2 - 0.5) * 0.16;
  if (fissure < 0.062 && safeRatio > 0.6) {
    return pal.lavaHot;
  }
  if (fissure < 0.12 && safeRatio > 0.6) {
    return (n2 + dither * 0.2 > 0.48) ? pal.lavaMid : pal.lavaDeep;
  }
  if (fissure < 0.15) {
    return pal.crack;
  }
  // Etched crimson floor runes near center
  const centerR = Math.hypot(wx, wy);
  if (centerR > 3.2 && centerR < 3.65 && Math.abs(Math.sin(Math.atan2(wy, wx) * 6)) > 0.78) {
    return pal.runeGlow;
  }
  // Cracked obsidian/basalt flagstones near center with glowing ember seams
  if (safeRatio < 1.25) {
    return sampleOrganicFlagstone(wx, wy, 1.15, 1.18, seed + 77, n2, dither, pal, {
      stoneLight: pal.ruinTile,
      stoneA: pal.basaltLight,
      stoneB: pal.basaltA,
      stoneDark: pal.basaltDark,
      mortar: pal.crack,
      seamWidth: 0.068,
      emberColor: pal.lavaDeep,
    });
  }
  const val = n1 * 0.55 + n2 * 0.45 + dither * 0.24;
  if (val > 0.68) return pal.basaltLight;
  if (val > 0.45) return pal.basaltA;
  if (val > 0.22) return pal.basaltB;
  return pal.basaltDark;
}

// --- Biome-Relative Subterranean Cave Den Palettes & 3D Isometric Rock Renderer ---

const CAVE_DEN_PALETTES = Object.freeze({
  meadow: Object.freeze({
    floorLight: hexToAbgr('#585046'),
    floorA: hexToAbgr('#474038'),
    floorB: hexToAbgr('#39332d'),
    floorDark: hexToAbgr('#2b2622'),
    trail: hexToAbgr('#5e5243'),
    accentA: hexToAbgr('#2f5738'),
    accentB: hexToAbgr('#44754b'),
    wallRidge: hexToAbgr('#786f62'),
    wallLight: hexToAbgr('#5c5449'),
    wallMid: hexToAbgr('#423c34'),
    wallDark: hexToAbgr('#28241f'),
    wallCrevice: hexToAbgr('#151310'),
    wallVein: hexToAbgr('#3e7346'),
    wallRoot: hexToAbgr('#66482f'),
    cutawayRim: hexToAbgr('#4c453c'),
    bedrockNear: hexToAbgr('#131412'),
    bedrockVoid: hexToAbgr('#05060a'),
  }),
  wilds: Object.freeze({
    floorLight: hexToAbgr('#454c41'),
    floorA: hexToAbgr('#363d33'),
    floorB: hexToAbgr('#2a3028'),
    floorDark: hexToAbgr('#1f241d'),
    trail: hexToAbgr('#473f33'),
    accentA: hexToAbgr('#24543c'),
    accentB: hexToAbgr('#2dd4bf'),
    wallRidge: hexToAbgr('#5e6858'),
    wallLight: hexToAbgr('#454d40'),
    wallMid: hexToAbgr('#2f362c'),
    wallDark: hexToAbgr('#1c211a'),
    wallCrevice: hexToAbgr('#0f130f'),
    wallVein: hexToAbgr('#317852'),
    wallRoot: hexToAbgr('#634329'),
    cutawayRim: hexToAbgr('#3d4739'),
    bedrockNear: hexToAbgr('#0e1410'),
    bedrockVoid: hexToAbgr('#05060a'),
  }),
  ruins: Object.freeze({
    floorLight: hexToAbgr('#5c554e'),
    floorA: hexToAbgr('#49433e'),
    floorB: hexToAbgr('#3a3533'),
    floorDark: hexToAbgr('#292526'),
    trail: hexToAbgr('#574f45'),
    accentA: hexToAbgr('#6e558c'),
    accentB: hexToAbgr('#a78bfa'),
    wallRidge: hexToAbgr('#807568'),
    wallLight: hexToAbgr('#61584f'),
    wallMid: hexToAbgr('#443e3a'),
    wallDark: hexToAbgr('#292526'),
    wallCrevice: hexToAbgr('#141216'),
    wallVein: hexToAbgr('#8b6bb8'),
    wallRoot: hexToAbgr('#947448'),
    cutawayRim: hexToAbgr('#544c44'),
    bedrockNear: hexToAbgr('#121017'),
    bedrockVoid: hexToAbgr('#05060a'),
  }),
  cavern: Object.freeze({
    floorLight: hexToAbgr('#4c576b'),
    floorA: hexToAbgr('#3b4456'),
    floorB: hexToAbgr('#2d3545'),
    floorDark: hexToAbgr('#1f2533'),
    trail: hexToAbgr('#455166'),
    accentA: hexToAbgr('#1d6fa3'),
    accentB: hexToAbgr('#7dd3fc'),
    wallRidge: hexToAbgr('#697c99'),
    wallLight: hexToAbgr('#4b5c78'),
    wallMid: hexToAbgr('#323f57'),
    wallDark: hexToAbgr('#1e2638'),
    wallCrevice: hexToAbgr('#0f1420'),
    wallVein: hexToAbgr('#38bdf8'),
    wallRoot: hexToAbgr('#93c5fd'),
    cutawayRim: hexToAbgr('#415069'),
    bedrockNear: hexToAbgr('#0d121f'),
    bedrockVoid: hexToAbgr('#05060a'),
  }),
  mire: Object.freeze({
    floorLight: hexToAbgr('#444e39'),
    floorA: hexToAbgr('#343d2c'),
    floorB: hexToAbgr('#272e21'),
    floorDark: hexToAbgr('#1b2117'),
    trail: hexToAbgr('#3d4230'),
    accentA: hexToAbgr('#4d7c0f'),
    accentB: hexToAbgr('#a3e635'),
    wallRidge: hexToAbgr('#5f6d4d'),
    wallLight: hexToAbgr('#455237'),
    wallMid: hexToAbgr('#2f3825'),
    wallDark: hexToAbgr('#1c2216'),
    wallCrevice: hexToAbgr('#0e120b'),
    wallVein: hexToAbgr('#84cc16'),
    wallRoot: hexToAbgr('#4c5c2a'),
    cutawayRim: hexToAbgr('#3c4730'),
    bedrockNear: hexToAbgr('#0e140b'),
    bedrockVoid: hexToAbgr('#05060a'),
  }),
  hell: Object.freeze({
    floorLight: hexToAbgr('#4a3736'),
    floorA: hexToAbgr('#382829'),
    floorB: hexToAbgr('#291d1f'),
    floorDark: hexToAbgr('#1c1315'),
    trail: hexToAbgr('#422e2b'),
    accentA: hexToAbgr('#dc2626'),
    accentB: hexToAbgr('#fb923c'),
    wallRidge: hexToAbgr('#6e4a44'),
    wallLight: hexToAbgr('#523532'),
    wallMid: hexToAbgr('#382322'),
    wallDark: hexToAbgr('#211415'),
    wallCrevice: hexToAbgr('#11090a'),
    wallVein: hexToAbgr('#f97316'),
    wallRoot: hexToAbgr('#ef4444'),
    cutawayRim: hexToAbgr('#472c2a'),
    bedrockNear: hexToAbgr('#170b0c'),
    bedrockVoid: hexToAbgr('#05060a'),
  }),
});

function sampleCaveDenPixel(caveLayout, caveTheme, wx, wy, seed, dither) {
  const theme = CAVE_DEN_PALETTES[caveTheme] ? caveTheme : 'meadow';
  const cp = CAVE_DEN_PALETTES[theme];
  const sd = sampleCaveSignedDist(caveLayout, wx, wy);

  // Fast skip for deep subterranean void far outside any carved cavern
  if (sd > 4.2) {
    return cp.bedrockVoid;
  }

  const n1 = fbm2D(wx * 0.24, wy * 0.24, seed + 19);
  const n2 = valueNoise2D(wx * 0.78, wy * 0.78, seed + 131);

  // --- WALKABLE SUBTERRANEAN CAVE FLOOR (sd <= 0) ---
  if (sd <= 0) {
    let col;
    if (theme === 'cavern') {
      const cavPal = BIOME_COLORS.cavern;
      col = darkenAbgr(sampleCavernGroundTexel(wx, wy, n1, n2, dither, seed, cavPal), 0.88);
      if (n2 > 0.84 && n1 > 0.52) {
        col = blendAbgr(col, cp.accentB, 0.55);
      }
    } else if (theme === 'ruins') {
      // Subterranean catacomb flagstones with hairline cracks and faint arcane veins
      col = sampleOrganicFlagstone(wx, wy, 1.08, 1.12, seed + 41, n2, dither, cp, {
        stoneLight: cp.floorLight,
        stoneA: cp.floorA,
        stoneB: cp.floorB,
        stoneDark: cp.floorDark,
        mortar: cp.wallCrevice,
        seamWidth: 0.068,
        emberColor: n1 > 0.64 ? cp.accentA : null,
      });
    } else if (theme === 'hell') {
      // Scorched volcanic cave floor with hairline molten fissures
      const crackN = Math.abs(fbm2D(wx * 0.52, wy * 0.52, seed + 211) - 0.5);
      if (crackN < 0.022 && sd < -0.55) {
        col = crackN < 0.009 ? cp.accentB : cp.accentA;
      } else {
        const v = n1 * 0.58 + n2 * 0.42 + dither * 0.22;
        col = v > 0.68 ? cp.floorLight : v > 0.46 ? cp.floorA : v > 0.24 ? cp.floorB : cp.floorDark;
      }
    } else {
      // Organic underground stone/earth floor (meadow grotto, wilds burrow, mire sinkhole)
      const v = n1 * 0.56 + n2 * 0.44 + dither * 0.22;
      col = v > 0.68 ? cp.floorLight : v > 0.45 ? cp.floorA : v > 0.23 ? cp.floorB : cp.floorDark;

      // Worn trodden tunnel centerline path deep inside the cavern
      if (sd < -2.35 && n1 + dither * 0.16 > 0.46) {
        col = blendAbgr(col, cp.trail, 0.42);
      }

      // Biome subterranean floor patches (damp moss / spore beds / mire puddles)
      const patchN = fbm2D(wx * 0.34, wy * 0.34, seed + 317);
      if (patchN + dither * 0.14 > 0.64) {
        col = blendAbgr(col, cp.accentA, theme === 'mire' ? 0.62 : 0.48);
        if ((theme === 'wilds' || theme === 'mire') && n2 > 0.82) {
          col = blendAbgr(col, cp.accentB, 0.55);
        }
      }
    }

    // Crisp wall-base contact ambient occlusion & shadow crevice
    if (sd > -1.45) {
      if (sd > -0.18) {
        return cp.wallCrevice;
      }
      const aoT = (sd + 1.45) / 1.27; // 0 at -1.45m, 1 at -0.18m
      const aoFactor = 1 - aoT * aoT * 0.46;
      col = darkenAbgr(col, aoFactor);
    }
    return col;
  }

  // --- SOLID SUBTERRANEAN ROCK WALLS & 3D ISOMETRIC CLIFF FACES (sd > 0) ---
  // In isometric projection, (+1, +1) in world space moves straight DOWN on screen.
  // If walkable floor lies below us on screen, we are looking at a tall 3D north-facing cavern cliff wall!
  const sdBelowFar = sampleCaveSignedDist(caveLayout, wx + 1.75, wy + 1.75);
  const sdBelowMid = sampleCaveSignedDist(caveLayout, wx + 0.88, wy + 0.88);
  const isNorthCliffFace = sd <= 2.35 && (sdBelowFar <= 0.05 || sdBelowMid <= 0.05);

  if (isNorthCliffFace) {
    // Normalized height up the cliff wall (0 = base meeting floor, 1 = rocky top crest)
    const wallSpan = Math.max(0.65, sd - Math.min(sdBelowFar, 0));
    const elevRaw = Math.max(0, Math.min(1, sd / Math.min(2.2, wallSpan * 1.15)));
    // Vertical cliff striations aligned along isometric screen-X (wx - wy)
    const scrU = wx - wy;
    const scrV = wx + wy;
    const vertCrack = valueNoise2D(scrU * 1.85, scrV * 0.45, seed + 409);
    const strata = Math.sin(elevRaw * 11.5 + n1 * 4.2) * 0.5 + 0.5;

    // Dark floor-contact seam at base of cliff
    if (elevRaw < 0.10) {
      if (theme === 'hell' && vertCrack > 0.62) return cp.wallVein;
      return cp.wallCrevice;
    }

    // Crisp chiseled top cliff rim / cutaway crest
    if (elevRaw > 0.82 + (n2 - 0.5) * 0.10) {
      if (elevRaw > 0.94) return cp.wallCrevice;
      return dither + n2 * 0.5 > 0.25 ? cp.wallRidge : cp.wallLight;
    }

    // Stratified rocky cliff body
    let wallCol;
    if (theme === 'ruins') {
      // Ancient hewn stone courses along the catacomb cliff face
      const brickRow = Math.floor(elevRaw * 5.0);
      const brickCol = Math.floor(scrU * 0.95 + (brickRow & 1) * 0.5);
      const rowFrac = (elevRaw * 5.0) - brickRow;
      const colFrac = (scrU * 0.95 + (brickRow & 1) * 0.5) - brickCol;
      if (rowFrac < 0.12 || colFrac < 0.08) {
        wallCol = cp.wallCrevice;
      } else {
        const bh = hash2i(brickCol, brickRow, seed + 521);
        wallCol = bh > 0.66 ? cp.wallLight : bh > 0.30 ? cp.wallMid : cp.wallDark;
      }
      if (vertCrack > 0.82 && elevRaw > 0.28 && elevRaw < 0.72) {
        wallCol = blendAbgr(wallCol, cp.wallVein, 0.52);
      }
    } else {
      const shade = strata * 0.45 + vertCrack * 0.38 + elevRaw * 0.32 + dither * 0.18;
      if (vertCrack < 0.16) wallCol = cp.wallCrevice;
      else if (shade > 0.78) wallCol = cp.wallLight;
      else if (shade > 0.48) wallCol = cp.wallMid;
      else wallCol = cp.wallDark;

      // Biome cliff veins / hanging moss / roots / glacial crystal / molten lava
      const veinN = valueNoise2D(scrU * 1.15, scrV * 0.95, seed + 613);
      if ((theme === 'meadow' || theme === 'wilds') && elevRaw > 0.42 && veinN > 0.62) {
        wallCol = blendAbgr(wallCol, veinN > 0.77 ? cp.wallRoot : cp.wallVein, 0.72);
      } else if (theme === 'cavern' && veinN > 0.74) {
        wallCol = blendAbgr(wallCol, veinN > 0.86 ? cp.wallRoot : cp.wallVein, 0.78);
      } else if (theme === 'mire' && veinN > 0.68) {
        wallCol = blendAbgr(wallCol, cp.wallVein, 0.65);
      } else if (theme === 'hell' && elevRaw < 0.52 && veinN > 0.72) {
        wallCol = blendAbgr(wallCol, veinN > 0.84 ? cp.wallVein : cp.wallRoot, 0.82);
      }
    }
    return wallCol;
  }

  // --- FOREGROUND / SOUTH CUTAWAY RIM (sd <= 0.95) ---
  if (sd <= 0.95) {
    if (sd <= 0.16) return cp.wallCrevice;
    if (sd <= 0.58) {
      const v = n2 + dither * 0.25;
      return v > 0.52 ? cp.cutawayRim : cp.wallDark;
    }
    const fade = (sd - 0.58) / 0.37;
    return blendAbgr(cp.wallDark, cp.bedrockNear, fade);
  }

  // --- DEEP SOLID SUBTERRANEAN BEDROCK CUTAWAY (sd > 0.95) ---
  const tVoid = Math.max(0, Math.min(1, (sd - 0.95) / 2.6));
  const subtleStrata = n1 * 0.5 + n2 * 0.5 + dither * 0.2;
  const nearCol = subtleStrata > 0.58 ? cp.bedrockNear : cp.wallCrevice;
  return blendAbgr(nearCol, cp.bedrockVoid, tVoid);
}

// ---------------------------------------------------------------------------
// Organic Overworld Terrain Boundary Palettes & 3D Isometric Cliff/Chasm Art
// ---------------------------------------------------------------------------

const OVERWORLD_EDGE_PALETTES = Object.freeze({
  hub: Object.freeze({
    curbLight: hexToAbgr('#ede3cc'),
    curbMid: hexToAbgr('#cfc0a3'),
    wallLight: hexToAbgr('#b8a88e'),
    wallMid: hexToAbgr('#918068'),
    wallDark: hexToAbgr('#685a47'),
    crevice: hexToAbgr('#3b3227'),
    accentA: hexToAbgr('#4e7d42'),
    accentB: hexToAbgr('#385e32'),
    abyssNear: hexToAbgr('#223828'),
    abyssMid: hexToAbgr('#172622'),
    abyssDeep: hexToAbgr('#101920'),
  }),
  meadow: Object.freeze({
    crestLight: hexToAbgr('#6da34e'),
    crestMid: hexToAbgr('#4e823c'),
    wallLight: hexToAbgr('#9e8e75'),
    wallMid: hexToAbgr('#7d6e58'),
    wallDark: hexToAbgr('#594d3d'),
    crevice: hexToAbgr('#2d271e'),
    vein: hexToAbgr('#4b7d39'),
    root: hexToAbgr('#6b5239'),
    cutawayRim: hexToAbgr('#3c5c2f'),
    canopyLight: hexToAbgr('#2d5229'),
    canopyMid: hexToAbgr('#1e3b1e'),
    canopyDeep: hexToAbgr('#122015'),
  }),
  wilds: Object.freeze({
    crestLight: hexToAbgr('#3c6e3b'),
    crestMid: hexToAbgr('#294f2b'),
    wallLight: hexToAbgr('#6e624e'),
    wallMid: hexToAbgr('#504738'),
    wallDark: hexToAbgr('#352f25'),
    crevice: hexToAbgr('#171410'),
    vein: hexToAbgr('#3b7340'),
    root: hexToAbgr('#63442a'),
    cutawayRim: hexToAbgr('#263f26'),
    canopyLight: hexToAbgr('#214024'),
    canopyMid: hexToAbgr('#162c19'),
    canopyDeep: hexToAbgr('#0d1711'),
  }),
  ruins: Object.freeze({
    curbLight: hexToAbgr('#9a92ab'),
    curbMid: hexToAbgr('#777087'),
    wallLight: hexToAbgr('#7f7891'),
    wallMid: hexToAbgr('#5c566b'),
    wallDark: hexToAbgr('#3d384a'),
    crevice: hexToAbgr('#1f1c29'),
    accentA: hexToAbgr('#48735d'),
    accentB: hexToAbgr('#7c5cd6'),
    abyssNear: hexToAbgr('#1c1e2e'),
    abyssMid: hexToAbgr('#131524'),
    abyssDeep: hexToAbgr('#0c0e18'),
  }),
  cavern: Object.freeze({
    crestLight: hexToAbgr('#767b94'),
    crestMid: hexToAbgr('#585c73'),
    wallLight: hexToAbgr('#616680'),
    wallMid: hexToAbgr('#42465c'),
    wallDark: hexToAbgr('#282b3b'),
    crevice: hexToAbgr('#11131d'),
    vein: hexToAbgr('#38bdf8'),
    root: hexToAbgr('#7dd3fc'),
    cutawayRim: hexToAbgr('#35384a'),
    canopyLight: hexToAbgr('#1d202e'),
    canopyMid: hexToAbgr('#131521'),
    canopyDeep: hexToAbgr('#0b0d14'),
  }),
  mire: Object.freeze({
    curbLight: hexToAbgr('#543f39'),
    curbMid: hexToAbgr('#3d2c28'),
    wallLight: hexToAbgr('#4a3731'),
    wallMid: hexToAbgr('#342622'),
    wallDark: hexToAbgr('#221816'),
    crevice: hexToAbgr('#120c0c'),
    accentA: hexToAbgr('#65a30d'),
    accentB: hexToAbgr('#a3e635'),
    abyssNear: hexToAbgr('#27471d'),
    abyssMid: hexToAbgr('#1a3016'),
    abyssDeep: hexToAbgr('#101d0e'),
  }),
  hell: Object.freeze({
    curbLight: hexToAbgr('#7a3732'),
    curbMid: hexToAbgr('#522224'),
    wallLight: hexToAbgr('#592929'),
    wallMid: hexToAbgr('#3b191c'),
    wallDark: hexToAbgr('#230e11'),
    crevice: hexToAbgr('#120608'),
    accentA: hexToAbgr('#f97316'),
    accentB: hexToAbgr('#facc15'),
    abyssNear: hexToAbgr('#dc2626'),
    abyssMid: hexToAbgr('#991b1b'),
    abyssDeep: hexToAbgr('#450a0a'),
  }),
});

/**
 * Renders the impassable chasm/liquid/canopy/bedrock expanse far outside walkable overworld land.
 */
function sampleOverworldExpansePixel(theme, ep, wx, wy, sd, n1, n2, seed, dither) {
  if (theme === 'hell') {
    // Glowing molten volcanic lava lake with swirling convection magma veins & cooled basalt crust
    const flow = fbm2D(wx * 0.16, wy * 0.16, seed + 701);
    const vein = Math.abs(fbm2D(wx * 0.34, wy * 0.34, seed + 733) - 0.5);
    const shoreHeat = sd < 3.6 ? (1 - sd / 3.6) * 0.22 : 0;
    if (vein < 0.036 + shoreHeat * 0.04) {
      return vein < 0.014 ? ep.accentB : ep.accentA;
    }
    const v = flow * 0.62 + n2 * 0.38 + shoreHeat + dither * 0.20;
    if (v > 0.78) return ep.accentA;
    if (v > 0.56) return ep.abyssNear;
    if (v > 0.34) return ep.abyssMid;
    return ep.abyssDeep;
  }

  if (theme === 'mire') {
    // Deep bubbling toxic bog sludge pools with sickly lime spore ripples
    const swirl = fbm2D(wx * 0.22, wy * 0.22, seed + 809);
    const ripple = Math.abs(fbm2D(wx * 0.48, wy * 0.48, seed + 827) - 0.5);
    if (ripple < 0.024 && swirl > 0.46) {
      return ripple < 0.009 && n2 > 0.68 ? ep.accentB : ep.accentA;
    }
    const v = swirl * 0.65 + n2 * 0.35 + dither * 0.18;
    if (v > 0.72) return ep.abyssNear;
    if (v > 0.42) return ep.abyssMid;
    return ep.abyssDeep;
  }

  if (theme === 'ruins') {
    // Deep sunken flooded temple chasm with subtle water sheen and submerged stones
    const waterN = fbm2D(wx * 0.24, wy * 0.24, seed + 863);
    const ripple = Math.sin((wx - wy) * 1.4 + waterN * 5.0);
    const v = waterN * 0.65 + n2 * 0.35 + dither * 0.18;
    if (ripple > 0.86 && waterN > 0.52) return blendAbgr(ep.abyssNear, ep.wallDark, 0.35);
    if (v > 0.64) return ep.abyssNear;
    if (v > 0.35) return ep.abyssMid;
    return ep.abyssDeep;
  }

  if (theme === 'hub') {
    // Shadowed grassy valley moat & ravine forest below Prontera Citadel
    const canopy = fbm2D(wx * 0.26, wy * 0.26, seed + 907);
    const crown = valueNoise2D(wx * 0.62, wy * 0.62, seed + 919);
    const v = canopy * 0.55 + crown * 0.45 + dither * 0.20;
    if (sd < 5.5 && v > 0.62) return ep.accentB;
    if (v > 0.60) return ep.abyssNear;
    if (v > 0.35) return ep.abyssMid;
    return ep.abyssDeep;
  }

  if (theme === 'meadow' || theme === 'wilds') {
    // Dense impenetrable pine/woodland ridge canopy above the valley/ravine cliffs
    const crownA = fbm2D(wx * 0.28, wy * 0.28, seed + 941);
    const crownB = valueNoise2D(wx * 0.72, wy * 0.72, seed + 953);
    const v = crownA * 0.58 + crownB * 0.42 + dither * 0.22;
    const tDepth = Math.min(1, Math.max(0, (sd - 1.2) / 5.5));
    const base = v > 0.64 ? ep.canopyLight : v > 0.38 ? ep.canopyMid : ep.canopyDeep;
    return blendAbgr(base, ep.canopyDeep, tDepth * 0.45);
  }

  // Cavern deep subterranean bedrock
  const tDepth = Math.min(1, Math.max(0, (sd - 1.0) / 3.8));
  const v = n1 * 0.5 + n2 * 0.5 + dither * 0.2;
  const base = v > 0.58 ? ep.canopyLight : ep.canopyMid;
  return blendAbgr(base, ep.canopyDeep, tDepth);
}

/**
 * Samples a single pixel of an organic overworld map, combining full biome ground
 * rendering inside walkable space (sd <= 0) with biome-specific 3D isometric cliffs,
 * fortress ramparts, ravine walls, sunken temple drop-offs, toxic bogs, and lava lakes.
 */
function sampleOverworldTerrainPixel(
  chunkTerrain,
  theme,
  mood,
  wx,
  wy,
  halfW,
  halfH,
  safeRadius,
  seed,
  dither,
  safeZone,
  primaryMood,
  secondaryMood,
  windingPaths
) {
  const ep = OVERWORLD_EDGE_PALETTES[theme] || OVERWORLD_EDGE_PALETTES.meadow;
  const sd = sampleTerrainSignedDist(chunkTerrain, wx, wy);

  // Fast path: deep outside any walkable landmass (skip cliff ray-checks)
  if (sd > 5.0) {
    const n1 = fbm2D(wx * 0.20, wy * 0.20, seed + 19);
    const n2 = valueNoise2D(wx * 0.68, wy * 0.68, seed + 131);
    return sampleOverworldExpansePixel(theme, ep, wx, wy, sd, n1, n2, seed, dither);
  }

  // --- WALKABLE OVERWORLD GROUND (sd <= 0) ---
  if (sd <= 0) {
    let col = sampleBiomePixel(
      mood,
      wx,
      wy,
      halfW,
      halfH,
      safeRadius,
      seed,
      dither,
      safeZone,
      primaryMood,
      secondaryMood,
      windingPaths
    );

    if (sd > -1.85) {
      if (chunkTerrain.edgeStyle === 'cliff') {
        // Raised cliff wall contact shadow & dark rock seam
        if (sd > -0.20) return ep.crevice;
        const aoT = (sd + 1.85) / 1.65;
        col = darkenAbgr(col, 1 - aoT * aoT * 0.42);
      } else if (theme === 'hub' || theme === 'ruins') {
        // Chiseled stone citadel / temple parapet curb right along the drop-off edge
        if (sd > -0.18) return ep.crevice;
        if (sd > -0.68) {
          const nEdge = valueNoise2D(wx * 1.1, wy * 1.1, seed + 223);
          return nEdge + dither * 0.25 > 0.48 ? ep.curbLight : ep.curbMid;
        }
        const bevelT = (sd + 1.35) / 0.67;
        if (bevelT > 0) col = blendAbgr(col, ep.curbMid, bevelT * 0.35);
      } else if (theme === 'mire') {
        // Wet darkened peat shoreline dipping into the toxic bog
        if (sd > -0.22) return ep.crevice;
        const wetT = (sd + 1.65) / 1.43;
        if (wetT > 0) col = blendAbgr(col, ep.curbMid, wetT * 0.58);
      } else if (theme === 'hell') {
        // Scorched obsidian caldera rim catching warm lava underglow
        if (sd > -0.22) return ep.crevice;
        if (sd > -0.78) {
          const heatN = valueNoise2D(wx * 1.2, wy * 1.2, seed + 257);
          return heatN + dither * 0.24 > 0.62 ? ep.curbLight : ep.curbMid;
        }
      }
    }
    return col;
  }

  // --- IMPASSABLE BOUNDARY WALLS & 3D ISOMETRIC CLIFF / DROP-OFF FACES (sd > 0) ---
  const n1 = fbm2D(wx * 0.22, wy * 0.22, seed + 19);
  const n2 = valueNoise2D(wx * 0.72, wy * 0.72, seed + 131);
  const scrU = wx - wy;
  const scrV = wx + wy;

  if (chunkTerrain.edgeStyle === 'cliff') {
    // Raised cliffs/walls rising UP around walkable basins (meadow, wilds, cavern)
    const sdBelowFar = sampleTerrainSignedDist(chunkTerrain, wx + 2.0, wy + 2.0);
    const sdBelowMid = sampleTerrainSignedDist(chunkTerrain, wx + 1.0, wy + 1.0);
    const isNorthCliffFace = sd <= 2.65 && (sdBelowFar <= 0.08 || sdBelowMid <= 0.08);

    if (isNorthCliffFace) {
      const wallSpan = Math.max(0.75, sd - Math.min(sdBelowFar, 0));
      const elevRaw = Math.max(0, Math.min(1, sd / Math.min(2.5, wallSpan * 1.15)));
      const vertCrack = valueNoise2D(scrU * 1.55, scrV * 0.42, seed + 409);
      const strata = Math.sin(elevRaw * 10.5 + n1 * 4.0) * 0.5 + 0.5;

      if (elevRaw < 0.09) return ep.crevice;

      // Lush grassy / canopy / chiseled upper ridge crest
      if (elevRaw > 0.76 + (n2 - 0.5) * 0.12) {
        if (elevRaw > 0.94) return ep.crevice;
        return dither + n2 * 0.5 > 0.35 ? ep.crestLight : ep.crestMid;
      }

      const shade = strata * 0.44 + vertCrack * 0.38 + elevRaw * 0.30 + dither * 0.18;
      let wallCol;
      if (vertCrack < 0.15) wallCol = ep.crevice;
      else if (shade > 0.78) wallCol = ep.wallLight;
      else if (shade > 0.47) wallCol = ep.wallMid;
      else wallCol = ep.wallDark;

      const veinN = valueNoise2D(scrU * 1.05, scrV * 0.85, seed + 613);
      if ((theme === 'meadow' || theme === 'wilds') && elevRaw > 0.38 && veinN > 0.60) {
        wallCol = blendAbgr(wallCol, veinN > 0.76 ? ep.root : ep.vein, 0.74);
      } else if (theme === 'cavern' && veinN > 0.73) {
        wallCol = blendAbgr(wallCol, veinN > 0.86 ? ep.root : ep.vein, 0.80);
      }
      return wallCol;
    }

    // Foreground cutaway cliff lip (south side of walkable basin)
    if (sd <= 1.05) {
      if (sd <= 0.18) return ep.crevice;
      if (sd <= 0.62) return n2 + dither * 0.25 > 0.48 ? ep.cutawayRim : ep.wallDark;
      const fade = (sd - 0.62) / 0.43;
      return blendAbgr(ep.wallDark, ep.canopyMid, fade);
    }

    return sampleOverworldExpansePixel(theme, ep, wx, wy, sd, n1, n2, seed, dither);
  }

  // --- DROP-OFF PLATEAU SKIRTS (hub, ruins, mire, hell) ---
  // Walkable land sits ABOVE us on screen -> render 3D south-facing masonry/cliff drop-off skirt!
  const sdAboveFar = sampleTerrainSignedDist(chunkTerrain, wx - 1.9, wy - 1.9);
  const sdAboveMid = sampleTerrainSignedDist(chunkTerrain, wx - 0.95, wy - 0.95);
  const isSouthDropoff = sd <= 2.55 && (sdAboveFar <= 0.08 || sdAboveMid <= 0.08);

  if (isSouthDropoff) {
    const skirtSpan = Math.max(0.7, sd - Math.min(sdAboveFar, 0));
    // dropT = 0 right at the walkable top lip, 1 at the bottom meeting chasm/lava/bog
    const dropT = Math.max(0, Math.min(1, sd / Math.min(2.4, skirtSpan * 1.15)));
    const vertCrack = valueNoise2D(scrU * 1.5, scrV * 0.45, seed + 433);

    if (dropT < 0.09) return ep.crevice;

    if (theme === 'hub' || theme === 'ruins') {
      // Hewn ashlar fortress battlements / ancient temple retaining wall blocks
      const brickRow = Math.floor(dropT * 4.5);
      const brickCol = Math.floor(scrU * 0.72 + (brickRow & 1) * 0.5);
      const rowFrac = dropT * 4.5 - brickRow;
      const colFrac = scrU * 0.72 + (brickRow & 1) * 0.5 - brickCol;
      if (rowFrac < 0.13 || colFrac < 0.08) {
        return ep.crevice;
      }
      const bh = hash2i(brickCol, brickRow, seed + 547);
      let wallCol = bh > 0.66 ? ep.wallLight : bh > 0.30 ? ep.wallMid : ep.wallDark;
      if (dropT > 0.75) wallCol = darkenAbgr(wallCol, 0.78);
      if (theme === 'ruins' && vertCrack > 0.76) {
        wallCol = blendAbgr(wallCol, ep.accentA, 0.55);
      } else if (theme === 'hub' && dropT > 0.72 && n2 > 0.55) {
        wallCol = blendAbgr(wallCol, ep.accentA, 0.48);
      }
      return wallCol;
    }

    if (theme === 'hell') {
      // Jagged basalt cliff face illuminated from below by molten lava reflection
      const strata = Math.sin(dropT * 9.5 + n1 * 4.0) * 0.5 + 0.5;
      const shade = strata * 0.45 + vertCrack * 0.40 + (1 - dropT) * 0.25 + dither * 0.18;
      let wallCol = vertCrack < 0.16 ? ep.crevice : shade > 0.72 ? ep.wallLight : shade > 0.42 ? ep.wallMid : ep.wallDark;
      if (dropT > 0.68) {
        const glowT = (dropT - 0.68) / 0.32;
        wallCol = blendAbgr(wallCol, ep.abyssNear, glowT * 0.52);
      }
      return wallCol;
    }

    // Mire steep wet peat & root embankment plunging into toxic bog
    const shade = n1 * 0.45 + vertCrack * 0.38 + (1 - dropT) * 0.25 + dither * 0.18;
    let bankCol = vertCrack < 0.16 ? ep.crevice : shade > 0.68 ? ep.wallLight : shade > 0.40 ? ep.wallMid : ep.wallDark;
    if (dropT > 0.72) {
      bankCol = blendAbgr(bankCol, ep.abyssNear, ((dropT - 0.72) / 0.28) * 0.55);
    }
    return bankCol;
  }

  // Crisp shadowed rim along north/side edges of elevated plateaus
  if (sd <= 0.62) {
    if (sd <= 0.18) return ep.crevice;
    const baseExpanse = sampleOverworldExpansePixel(theme, ep, wx, wy, sd, n1, n2, seed, dither);
    return blendAbgr(ep.wallDark, baseExpanse, (sd - 0.18) / 0.44);
  }

  return sampleOverworldExpansePixel(theme, ep, wx, wy, sd, n1, n2, seed, dither);
}



/**
 * Generates or retrieves a cached 16x16m offscreen pixel-art terrain chunk canvas.
 * Attaches `_originX`, `_originY`, `_centerWx`, and `_centerWy` on the returned HTMLCanvasElement.
 *
 * @param {object} zone
 * @param {number} cx
 * @param {number} cy
 * @param {number} tileW
 * @param {number} tileH
 * @returns {HTMLCanvasElement}
 */
function filterChunkWindingPaths(windingPaths, minX, maxX, minY, maxY) {
  if (!Array.isArray(windingPaths) || windingPaths.length === 0) return null;
  const filtered = [];
  for (let p = 0; p < windingPaths.length; p++) {
    const path = windingPaths[p];
    const pts = path?.points;
    if (!Array.isArray(pts) || pts.length === 0) continue;
    const pad = Number(path.halfWidth ?? 2.0) + 0.8;
    const x0 = minX - pad;
    const x1 = maxX + pad;
    const y0 = minY - pad;
    const y1 = maxY + pad;
    if (pts.length === 1) {
      const pt = pts[0];
      if (pt.x >= x0 && pt.x <= x1 && pt.y >= y0 && pt.y <= y1) {
        filtered.push(path);
      }
      continue;
    }
    let overlaps = false;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      if (
        Math.max(a.x, b.x) >= x0 &&
        Math.min(a.x, b.x) <= x1 &&
        Math.max(a.y, b.y) >= y0 &&
        Math.min(a.y, b.y) <= y1
      ) {
        overlaps = true;
        break;
      }
    }
    if (overlaps) filtered.push(path);
  }
  return filtered.length > 0 ? filtered : null;
}

export function getBakedChunkGround(zone, cx, cy, tileW = TILE_W, tileH = TILE_H, opts = null) {
  const halfW = zone?.halfW ?? (zone?.arenaSize ? zone.arenaSize / 2 : 48);
  const halfH = zone?.halfH ?? (zone?.arenaSize ? zone.arenaSize / 2 : 48);
  const zoneId = zone?.id || 'prontera_hub';
  const seedNum = zone?.seed ?? 1;
  const safeZone = zone?.safeZone || null;
  const szKey = safeZone ? `${safeZone.type || ''}:${safeZone.x ?? 0}:${safeZone.y ?? 0}:${safeZone.radius ?? 0}` : '';
  const pMood = zone?.primaryMood || '';
  const sMood = zone?.secondaryMood || '';
  const wpCount = zone?.windingPaths?.length ?? 0;
  const step = opts?.step === 4 ? 4 : 2;
  const caveTag = zone?.caveLayout ? `:cave:${zone?.caveTheme || zone?.mood || 'meadow'}` : '';
  const terrainTag = !zone?.caveLayout && zone?.terrainLayout
    ? `:terr:${zone.terrainLayout.archetype || ''}:${zone.terrainTheme || zone.terrainLayout.theme || zone?.mood || ''}`
    : '';
  const cacheKey = `${zoneId}:${seedNum}:${cx},${cy}:${halfW}:${halfH}:${tileW}:${tileH}:${szKey}:${pMood}:${sMood}:wp:${wpCount}${caveTag}${terrainTag}:s${step}`;

  if (groundCache.has(cacheKey)) {
    const cached = groundCache.get(cacheKey);
    groundCache.delete(cacheKey);
    groundCache.set(cacheKey, cached);
    return cached;
  }
  if (opts?.cacheOnly) {
    return null;
  }

  const pad = 8;
  const halfTW = tileW / 2;
  const halfTH = tileH / 2;
  const chunkPxW = (CHUNK_SIZE + CHUNK_SIZE) * halfTW;
  const chunkPxH = (CHUNK_SIZE + CHUNK_SIZE) * halfTH;
  const width = Math.ceil(chunkPxW + pad * 2);
  const height = Math.ceil(chunkPxH + pad * 2);
  const originX = chunkPxW / 2 + pad;
  const originY = chunkPxH / 2 + pad;
  const centerWx = (cx + 0.5) * CHUNK_SIZE;
  const centerWy = (cy + 0.5) * CHUNK_SIZE;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  canvas._originX = originX;
  canvas._originY = originY;
  canvas._centerWx = centerWx;
  canvas._centerWy = centerWy;

  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  const chunkMinX = cx * CHUNK_SIZE;
  const chunkMaxX = (cx + 1) * CHUNK_SIZE;
  const chunkMinY = cy * CHUNK_SIZE;
  const chunkMaxY = (cy + 1) * CHUNK_SIZE;

  const clampedMinX = Math.max(chunkMinX, -halfW);
  const clampedMaxX = Math.min(chunkMaxX, halfW);
  const clampedMinY = Math.max(chunkMinY, -halfH);
  const clampedMaxY = Math.min(chunkMaxY, halfH);

  if (clampedMinX < clampedMaxX && clampedMinY < clampedMaxY) {
    const rng = createRng(seedNum);
    const noiseSeed = (rng.seed ^ 0x517cc1b7) >>> 0;
    const mood = zone?.mood || 'hub';
    const safeRadius = safeZone?.radius ?? zone?.safeCoreRadius ?? (mood === 'hub' ? 13.5 : 6.0);
    const pal = mood === 'endless'
      ? (BIOME_COLORS[zone?.primaryMood] || BIOME_COLORS.endless)
      : (BIOME_COLORS[mood] || BIOME_COLORS.hub);
    const chunkWindingPaths = filterChunkWindingPaths(
      zone?.windingPaths,
      clampedMinX,
      clampedMaxX,
      clampedMinY,
      clampedMaxY
    );
    const chunkTerrain = !zone?.caveLayout && zone?.terrainLayout
      ? filterTerrainLayoutForBounds(
          zone.terrainLayout,
          clampedMinX,
          clampedMaxX,
          clampedMinY,
          clampedMaxY,
          14
        )
      : null;
    const terrainTheme = zone?.terrainTheme || chunkTerrain?.theme || (mood === 'endless' ? (zone?.primaryMood || 'hell') : mood);

    const imgData = ctx.createImageData(width, height);
    const buf32 = new Uint32Array(imgData.data.buffer);
    const STEP = step; // 2x2 crisp pixel-art texels (4x4 in Performance Mode)
    const invHalfTW = 1 / halfTW;
    const invHalfTH = 1 / halfTH;

    for (let py = 0; py < height - 1; py += STEP) {
      const dy = py + 0.5 - originY;
      // Analytical isometric diamond clipping: skip ~50% empty corner pixels
      const remH = CHUNK_SIZE - Math.abs(dy) * invHalfTH;
      if (remH < -0.15) continue;
      const maxAbsDx = Math.max(0, remH * halfTW + STEP + 2);
      let pxStart = Math.max(0, Math.floor((originX - maxAbsDx) / STEP) * STEP);
      const pxEnd = Math.min(width - 1, Math.ceil(originX + maxAbsDx));
      const by = (py >> 1) & 3;
      const dyTerm = dy * invHalfTH;

      for (let px = pxStart; px < pxEnd; px += STEP) {
        const dx = px + 0.5 - originX;
        const dxTerm = dx * invHalfTW;
        const wx = centerWx + (dxTerm + dyTerm) * 0.5;
        const wy = centerWy + (dyTerm - dxTerm) * 0.5;

        if (
          wx < chunkMinX || wx >= chunkMaxX ||
          wy < chunkMinY || wy >= chunkMaxY ||
          Math.abs(wx) > halfW || Math.abs(wy) > halfH
        ) {
          continue;
        }

        const bx = (px >> 1) & 3;
        const dither = BAYER_4X4[(by << 2) | bx];
        const abgr = zone?.caveLayout
          ? sampleCaveDenPixel(
              zone.caveLayout,
              zone.caveTheme || mood,
              wx,
              wy,
              noiseSeed,
              dither
            )
          : chunkTerrain
            ? sampleOverworldTerrainPixel(
                chunkTerrain,
                terrainTheme,
                mood,
                wx,
                wy,
                halfW,
                halfH,
                safeRadius,
                noiseSeed,
                dither,
                safeZone,
                zone?.primaryMood || null,
                zone?.secondaryMood || null,
                chunkWindingPaths
              )
            : sampleBiomePixel(
                mood,
                wx,
                wy,
                halfW,
                halfH,
                safeRadius,
                noiseSeed,
                dither,
                safeZone,
                zone?.primaryMood || null,
                zone?.secondaryMood || null,
                chunkWindingPaths
              );

        if (STEP === 2) {
          const row0 = py * width + px;
          const row1 = row0 + width;
          buf32[row0] = abgr;
          buf32[row0 + 1] = abgr;
          buf32[row1] = abgr;
          buf32[row1 + 1] = abgr;
        } else {
          const maxDy = Math.min(STEP, height - py);
          const maxDx = Math.min(STEP, width - px);
          for (let sy = 0; sy < maxDy; sy++) {
            const rowBase = (py + sy) * width + px;
            for (let sx = 0; sx < maxDx; sx++) {
              buf32[rowBase + sx] = abgr;
            }
          }
        }
      }
    }

    ctx.putImageData(imgData, 0, 0);

    const toScr = (wx, wy) => ({
      x: Math.round(originX + ((wx - centerWx) - (wy - centerWy)) * halfTW),
      y: Math.round(originY + ((wx - centerWx) + (wy - centerWy)) * halfTH),
    });

    // Skip rectangular arena outer cliff bevels for organic cave dens & organic overworld terrains
    if (!zone?.caveLayout && !zone?.terrainLayout) {
    // Left-front cliff bevel (wy === halfH)
    if (chunkMinY <= halfH && chunkMaxY >= halfH) {
      const p0 = toScr(clampedMinX, halfH);
      const p1 = toScr(clampedMaxX, halfH);
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.lineTo(p1.x, p1.y + 8);
      ctx.lineTo(p0.x, p0.y + 8);
      ctx.closePath();
      ctx.clip();
      ctx.fillStyle = pal.rimLeft;
      ctx.fillRect(p0.x, p0.y, p1.x - p0.x + 2, p1.y - p0.y + 10);
      ctx.strokeStyle = pal.rimTop;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y + 2);
      ctx.lineTo(p1.x, p1.y + 2);
      ctx.stroke();
      ctx.strokeStyle = pal.rimRight;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y + 6);
      ctx.lineTo(p1.x, p1.y + 6);
      ctx.stroke();
      ctx.fillStyle = '#0c0e14';
      const fissureCount = Math.max(16, Math.round((halfW * 2) / 3));
      for (let i = 1; i < fissureCount; i++) {
        const t = (i + hash2i(i, 3, noiseSeed) * 0.45) / fissureCount;
        const fwx = -halfW + t * (halfW * 2);
        if (fwx < clampedMinX || fwx > clampedMaxX) continue;
        const fScr = toScr(fwx, halfH);
        ctx.fillRect(fScr.x, fScr.y + 1, 2, 7);
      }
      ctx.restore();
    }

    // Right-front cliff bevel (wx === halfW)
    if (chunkMinX <= halfW && chunkMaxX >= halfW) {
      const p0 = toScr(halfW, clampedMaxY);
      const p1 = toScr(halfW, clampedMinY);
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.lineTo(p1.x, p1.y + 8);
      ctx.lineTo(p0.x, p0.y + 8);
      ctx.closePath();
      ctx.clip();
      ctx.fillStyle = pal.rimRight;
      ctx.fillRect(p0.x, p1.y, p1.x - p0.x + 2, p0.y - p1.y + 10);
      ctx.strokeStyle = pal.rimLeft;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y + 2);
      ctx.lineTo(p1.x, p1.y + 2);
      ctx.stroke();
      ctx.strokeStyle = '#080a0f';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y + 6);
      ctx.lineTo(p1.x, p1.y + 6);
      ctx.stroke();
      ctx.fillStyle = '#080a0f';
      const fissureCount = Math.max(16, Math.round((halfH * 2) / 3));
      for (let i = 1; i < fissureCount; i++) {
        const t = (i + hash2i(i, 9, noiseSeed) * 0.45) / fissureCount;
        const fwy = halfH - t * (halfH * 2);
        if (fwy < clampedMinY || fwy > clampedMaxY) continue;
        const fScr = toScr(halfW, fwy);
        ctx.fillRect(fScr.x, fScr.y + 1, 2, 7);
      }
      ctx.restore();
    }

    // Crisp top rim highlight + dark outer outline on touched perimeter edges
    const rimSegments = [];
    if (chunkMinY <= -halfH && chunkMaxY >= -halfH) {
      rimSegments.push([toScr(clampedMinX, -halfH), toScr(clampedMaxX, -halfH)]);
    }
    if (chunkMinX <= halfW && chunkMaxX >= halfW) {
      rimSegments.push([toScr(halfW, clampedMinY), toScr(halfW, clampedMaxY)]);
    }
    if (chunkMinY <= halfH && chunkMaxY >= halfH) {
      rimSegments.push([toScr(clampedMinX, halfH), toScr(clampedMaxX, halfH)]);
    }
    if (chunkMinX <= -halfW && chunkMaxX >= -halfW) {
      rimSegments.push([toScr(-halfW, clampedMinY), toScr(-halfW, clampedMaxY)]);
    }
    if (rimSegments.length > 0) {
      ctx.beginPath();
      for (const [a, b] of rimSegments) {
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
      }
      ctx.strokeStyle = pal.rimTop;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.strokeStyle = '#080a0f';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    } // end !zone?.caveLayout outer cliff bevels
  }

  if (groundCache.size >= MAX_CHUNK_GROUND_CACHE) {
    const oldestKey = groundCache.keys().next().value;
    groundCache.delete(oldestKey);
  }
  groundCache.set(cacheKey, canvas);

  return canvas;
}

// --- Prop / Obstacle Helpers ---

const OUTLINE = '#0b0d12';

function getMoodPropPalette(mood) {
  switch (mood) {
    case 'hub':
      return {
        stoneHi: '#bfb199',
        stoneMid: '#968870',
        stoneDark: '#6b5f4c',
        stoneDeep: '#423a2d',
        foliageHi: '#6b8544',
        foliageMid: '#485e2c',
        foliageDark: '#293819',
        accent: '#5c8fa8',
      };
    case 'meadow':
    case 'wilds':
      return {
        stoneHi: '#9c8f7a',
        stoneMid: '#756957',
        stoneDark: '#4f4638',
        stoneDeep: '#302a21',
        foliageHi: mood === 'wilds' ? '#566e3a' : '#6b8544',
        foliageMid: mood === 'wilds' ? '#3a4d25' : '#485e2c',
        foliageDark: mood === 'wilds' ? '#212e14' : '#293819',
        accent: '#c99e3c',
      };
    case 'ruins':
      return {
        stoneHi: '#8a919e',
        stoneMid: '#606673',
        stoneDark: '#424752',
        stoneDeep: '#262a33',
        foliageHi: '#587046',
        foliageMid: '#3b4f2f',
        foliageDark: '#222e1b',
        accent: '#8b55b8',
      };
    case 'cavern':
      return {
        stoneHi: '#6b7280',
        stoneMid: '#474c59',
        stoneDark: '#2e323d',
        stoneDeep: '#1a1c24',
        foliageHi: '#7c6596',
        foliageMid: '#55416b',
        foliageDark: '#352645',
        accent: '#38bdf8',
      };
    case 'mire':
      return {
        stoneHi: '#6e7054',
        stoneMid: '#4d4f3a',
        stoneDark: '#333425',
        stoneDeep: '#1e1f15',
        foliageHi: '#6e8534',
        foliageMid: '#4c5e22',
        foliageDark: '#2e3b14',
        accent: '#7c9438',
      };
    case 'endless':
      return {
        stoneHi: '#78628c',
        stoneMid: '#524163',
        stoneDark: '#362942',
        stoneDeep: '#1f1629',
        foliageHi: '#c084fc',
        foliageMid: '#7e22ce',
        foliageDark: '#4c1d95',
        accent: '#f43f5e',
      };
    case 'hell':
    default:
      return {
        stoneHi: '#6b4448',
        stoneMid: '#472a2e',
        stoneDark: '#2e191c',
        stoneDeep: '#1a0c0e',
        foliageHi: '#dc2626',
        foliageMid: '#991b1b',
        foliageDark: '#570d0d',
        accent: '#f97316',
      };
  }
}

function pxRect(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function drawOutlinedRect(ctx, x, y, w, h, fill, outline = OUTLINE) {
  pxRect(ctx, x - 1, y - 1, w + 2, h + 2, outline);
  pxRect(ctx, x, y, w, h, fill);
}

function drawDamageCracks(ctx, x, y, w, h, damageRatio) {
  if (damageRatio <= 0.02) return;
  ctx.fillStyle = '#111318';
  const count = Math.ceil(damageRatio * 5);
  for (let i = 0; i < count; i++) {
    const cx = Math.round(x + w * (0.2 + ((i * 37) % 60) / 100));
    const cy = Math.round(y + h * (0.2 + ((i * 53) % 60) / 100));
    ctx.fillRect(cx, cy, 2, 4);
    ctx.fillRect(cx + 1, cy + 3, 3, 2);
  }
}

/**
 * Renders a crisp pixel-art obstacle/destructible prop with contact shadow,
 * multi-tone shading, dark outline, hit-flash, and damage cracks.
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {object} obs
 * @param {number} sx
 * @param {number} sy
 * @param {number} [time=0]
 * @param {object} [options={}]
 */
/**
 * Draws a stepped organic pixel-art foliage cluster with dithered leaf shading
 * and dark outline (no rectangular slab edges or pastel highlights).
 */
function drawFoliageCluster(ctx, cx, cy, rx, ry, pal, hiFn, midFn, darkFn, seed = 1) {
  const step = 2;
  const x0 = Math.floor((cx - rx) / step) * step;
  const x1 = Math.ceil((cx + rx) / step) * step;
  const y0 = Math.floor((cy - ry) / step) * step;
  const y1 = Math.ceil((cy + ry) / step) * step;

  // First pass: 1px dark silhouette outline around organic lobe
  for (let py = y0; py <= y1; py += step) {
    for (let px = x0; px <= x1; px += step) {
      const nx = (px - cx) / Math.max(1, rx);
      const ny = (py - cy) / Math.max(1, ry);
      const jitter = (hash2i(px >> 1, py >> 1, seed) - 0.5) * 0.28;
      if (nx * nx + ny * ny + jitter <= 1.0) {
        pxRect(ctx, px - 1, py - 1, step + 2, step + 2, OUTLINE);
      }
    }
  }

  // Second pass: dithered 3-tone deep-olive leaf clusters (top-left lit, bottom-right shadowed)
  for (let py = y0; py <= y1; py += step) {
    const by = (py >> 1) & 3;
    for (let px = x0; px <= x1; px += step) {
      const nx = (px - cx) / Math.max(1, rx);
      const ny = (py - cy) / Math.max(1, ry);
      const jitter = (hash2i(px >> 1, py >> 1, seed) - 0.5) * 0.28;
      if (nx * nx + ny * ny + jitter > 1.0) continue;

      const bx = (px >> 1) & 3;
      const dither = BAYER_4X4[(by << 2) | bx];
      const light = (-nx * 0.42 - ny * 0.58) * 0.5 + 0.5 + dither * 0.28;
      let col = darkFn(pal.foliageDark);
      if (light > 0.64) col = hiFn(pal.foliageHi);
      else if (light > 0.36) col = midFn(pal.foliageMid);
      pxRect(ctx, px, py, step, step, col);
    }
  }
}

/**
 * Draws a gnarled tree trunk with flared roots and vertical bark grain.
 */
function drawGnarledTrunk(ctx, x, y, tw, th, hiFn, midFn, darkFn) {
  // Flared root buttresses
  drawOutlinedRect(ctx, x - tw / 2 - 4, y - 4, tw + 8, 5, darkFn('#3d2514'));
  drawOutlinedRect(ctx, x - tw / 2 - 2, y - 7, tw + 4, 4, darkFn('#4d3018'));
  // Main trunk
  drawOutlinedRect(ctx, x - tw / 2, y - th, tw, th, darkFn('#4d3018'));
  pxRect(ctx, x - tw / 2 + 1, y - th + 1, Math.max(2, Math.round(tw * 0.42)), th - 2, midFn('#734a2b'));
  pxRect(ctx, x - tw / 2 + 1, y - th + 3, 1, Math.max(4, th - 6), hiFn('#8f5f3b'));
  // Bark knots & vertical crevices
  pxRect(ctx, x, y - th + 4, 1, Math.max(3, Math.round(th * 0.45)), darkFn('#331f10'));
  pxRect(ctx, x - tw / 2 + 2, y - Math.round(th * 0.4), 2, 3, darkFn('#331f10'));
  pxRect(ctx, x + tw / 2 - 2, y - th + 2, 1, th - 4, darkFn('#331f10'));
}

export function drawPixelProp(ctx, obs, sx, sy, time = 0, options = {}) {
  if (!obs) return;

  if (obs.spriteKey === 'den_nest') {
    drawDenVisual(ctx, obs, sx, sy, time);
    return;
  }
  if (obs.spriteKey === 'boss_altar_distinct') {
    drawBossShrineVisual(ctx, { ...obs, isAnchor: true }, sx, sy, time);
    return;
  }
  if (isStructureKind(obs.kind)) {
    drawCompositeStructure(ctx, obs, sx, sy, time, options);
    return;
  }

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  if (options.alpha != null && options.alpha < 1) {
    ctx.globalAlpha *= Math.max(0, options.alpha);
  }

  const rawKind = String(obs.kind || 'pillar').toLowerCase();
  const kind = rawKind === 'shrub' ? 'bush'
    : rawKind === 'training_dummy' ? 'dummy'
    : rawKind === 'ruin_pillar' ? 'pillar'
    : rawKind;

  const metrics = PROP_WORLD_METRICS[kind] || { w: 1.2, h: 1.2, heightM: 1.5 };
  const targetH = Math.round((obs.heightM ?? metrics.heightM) * RENDER_PX_PER_METER);
  const footprintM = ((obs.w ?? metrics.w) + (obs.h ?? metrics.h)) * 0.5;
  const bw = Math.round(footprintM * TILE_HALF_W);
  const bh = targetH;
  const scale = targetH / 32;
  const sc = (v) => Math.round(v * scale);
  const mood = obs.mood || 'hub';
  const pal = getMoodPropPalette(mood);
  const flash = obs.hitFlash > 0;
  const dmgRatio = obs.maxHp > 0 ? Math.max(0, 1 - (obs.destructibleHp ?? obs.maxHp) / obs.maxHp) : 0;

  const x = Math.round(sx);
  const y = Math.round(sy);

  // Two-layer grounded contact AO + directional SE cast shadow (skip for ground hazards & wildflowers)
  if (kind !== 'lava_pool' && kind !== 'wildflower_patch') {
    const shadowRx = Math.max(7, Math.round(bw * (kind === 'bush' ? 0.56 : 0.52)));
    const shadowRy = Math.max(3, Math.round(bw * (kind === 'bush' ? 0.25 : 0.24)));
    if (kind === 'bush') {
      const bushAlpha = obs._overlapAlpha != null ? obs._overlapAlpha : 1;
      ctx.fillStyle = `rgba(8, 22, 10, ${(0.24 * bushAlpha).toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(x + 2, y + 2, Math.round(shadowRx * 1.18), Math.round(shadowRy * 1.18), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgba(5, 16, 8, ${(0.36 * bushAlpha).toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(x, y + 1, shadowRx, shadowRy, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(6, 8, 12, 0.34)';
      ctx.beginPath();
      ctx.ellipse(x + Math.max(2, Math.round(bw * 0.08)), y + 2, Math.round(shadowRx * 1.22), Math.round(shadowRy * 1.22), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(4, 6, 10, 0.62)';
      ctx.beginPath();
      ctx.ellipse(x, y + 1, shadowRx, shadowRy, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const hi = (c) => (flash ? '#ffffff' : c);
  const mid = (c) => (flash ? '#e2e8f0' : c);
  const dark = (c) => (flash ? '#cbd5e1' : c);

  switch (kind) {
    case 'lava_pool': {
      const pulse = 0.8 + 0.2 * Math.sin(time * 4.5 + (obs.x || 0));
      const rx = Math.max(18, Math.round(bw * 0.56));
      const ry = Math.max(9, Math.round(bw * 0.28));
      ctx.fillStyle = '#1f0c0c';
      ctx.beginPath();
      ctx.ellipse(x, y, rx + 2, ry + 2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#991b1b';
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgba(249, 115, 22, ${0.85 * pulse})`;
      ctx.beginPath();
      ctx.ellipse(x, y, Math.round(rx * 0.72), Math.round(ry * 0.68), 0, 0, Math.PI * 2);
      ctx.fill();
      // Hot pixel bubbles
      const b1 = Math.round(Math.sin(time * 5 + 1) * 4);
      const b2 = Math.round(Math.cos(time * 4 + 2) * 4);
      pxRect(ctx, x - Math.round(rx * 0.28) + b1, y - 3, 5, 3, '#fde047');
      pxRect(ctx, x + Math.round(rx * 0.18), y + 2 + b2 * 0.4, 4, 2, '#fef08a');
      break;
    }

    case 'pillar': {
      const pw = Math.max(18, Math.round(bw * 0.72));
      const ph = targetH;
      // Stepped base plinth
      drawOutlinedRect(ctx, x - pw / 2 - 4, y - 8, pw + 8, 10, dark(pal.stoneDeep));
      pxRect(ctx, x - pw / 2 - 3, y - 10, pw + 6, 4, dark(pal.stoneDark));
      pxRect(ctx, x - pw / 2 - 2, y - 10, pw + 4, 2, hi(pal.stoneHi));
      // Fluted shaft with weathered ashlar seams
      drawOutlinedRect(ctx, x - pw / 2, y - ph, pw, ph - 8, mid(pal.stoneMid));
      pxRect(ctx, x - pw / 2 + 1, y - ph + 1, Math.max(4, Math.round(pw * 0.35)), ph - 10, hi(pal.stoneHi));
      pxRect(ctx, x + pw / 2 - 5, y - ph + 1, 4, ph - 10, dark(pal.stoneDeep));
      // Fluting grooves & course joints
      pxRect(ctx, x - 3, y - ph + 6, 1, ph - 18, dark(pal.stoneDark));
      pxRect(ctx, x + 3, y - ph + 6, 1, ph - 18, dark(pal.stoneDeep));
      pxRect(ctx, x - pw / 2 + 1, y - Math.round(ph * 0.55), pw - 2, 1, dark(pal.stoneDark));
      pxRect(ctx, x - pw / 2 + 1, y - Math.round(ph * 0.28), pw - 2, 1, dark(pal.stoneDark));
      // Ornate capital with weathered stone rim
      drawOutlinedRect(ctx, x - pw / 2 - 4, y - ph - 6, pw + 8, 8, mid(pal.stoneMid));
      pxRect(ctx, x - pw / 2 - 3, y - ph - 6, pw + 6, 3, hi(pal.stoneHi));
      pxRect(ctx, x - pw / 2 - 2, y - ph - 6, pw + 4, 1, hi('#d6cbb5'));
      if (rawKind === 'ruin_pillar' || mood === 'ruins') {
        pxRect(ctx, x - 4, y - ph + 6, 7, 4, pal.foliageMid);
        pxRect(ctx, x - 3, y - 14, 6, 4, pal.foliageDark);
      }
      drawDamageCracks(ctx, x - pw / 2, y - ph, pw, ph, dmgRatio);
      break;
    }

    case 'statue': {
      const pw = Math.max(20, Math.round(bw * 0.56));
      const bodyW = Math.max(16, Math.round(pw * 0.78));
      const pedH = Math.round(targetH * 0.30);
      const bodyH = Math.round(targetH * 0.48);
      const headS = Math.max(10, Math.round(targetH * 0.16));
      // Stepped stone pedestal
      drawOutlinedRect(ctx, x - pw / 2 - 3, y - pedH, pw + 6, pedH + 2, dark(pal.stoneDark));
      pxRect(ctx, x - pw / 2, y - pedH, pw, 4, hi(pal.stoneHi));
      pxRect(ctx, x - pw / 2 + 1, y - pedH, pw - 2, 1, hi('#d6cbb5'));
      pxRect(ctx, x + pw / 2 - 4, y - pedH + 2, 4, pedH - 1, dark(pal.stoneDeep));
      // Cloaked figure torso with fold shading
      drawOutlinedRect(ctx, x - bodyW / 2, y - pedH - bodyH, bodyW, bodyH, mid(pal.stoneMid));
      pxRect(ctx, x - bodyW / 2 + 1, y - pedH - bodyH + 1, Math.max(4, Math.round(bodyW * 0.36)), bodyH - 2, hi(pal.stoneHi));
      pxRect(ctx, x + bodyW / 2 - 4, y - pedH - bodyH + 1, 3, bodyH - 2, dark(pal.stoneDeep));
      // Hood/head
      drawOutlinedRect(ctx, x - headS / 2, y - pedH - bodyH - headS, headS, headS, hi(pal.stoneHi));
      pxRect(ctx, x - headS / 2 + 2, y - pedH - bodyH - headS + 3, headS - 5, 3, mid(pal.stoneMid));
      // Blade / staff
      const staffH = Math.round(bodyH * 1.22);
      pxRect(ctx, x + bodyW / 2 - 1, y - pedH - staffH, 3, staffH + 8, dark(pal.stoneDeep));
      pxRect(ctx, x + bodyW / 2 - 3, y - pedH - staffH - 2, 7, 3, hi(pal.stoneHi));
      drawDamageCracks(ctx, x - bodyW / 2, y - pedH - bodyH, bodyW, bodyH + 8, dmgRatio);
      break;
    }

    case 'crate': {
      const cw = sc(20);
      const ch = sc(20);
      drawOutlinedRect(ctx, x - cw / 2, y - ch, cw, ch, mid('#7d522f'));
      pxRect(ctx, x - cw / 2 + 1, y - ch + 1, cw - 2, 4, hi('#a37143'));
      pxRect(ctx, x - cw / 2 + 1, y - ch + 1, cw - 2, 1, hi('#bfa074'));
      // Inner recessed planks, shadow side & grain
      pxRect(ctx, x - cw / 2 + 3, y - ch + 5, cw - 6, ch - 8, dark('#57371d'));
      pxRect(ctx, x + cw / 2 - 4, y - ch + 5, 3, ch - 6, dark('#3b2310'));
      pxRect(ctx, x - cw / 2 + 3, y - ch + Math.round(ch * 0.5), cw - 6, 1, dark('#3b2310'));
      // Diagonal brace
      for (let i = 0; i < cw - 6; i += 2) {
        pxRect(ctx, x - cw / 2 + 3 + i, y - ch + 5 + Math.round((i / (cw - 6)) * (ch - 9)), 2, 2, hi('#a37143'));
      }
      // Iron corner studs
      pxRect(ctx, x - cw / 2 + 1, y - ch + 1, 2, 2, '#64748b');
      pxRect(ctx, x + cw / 2 - 3, y - ch + 1, 2, 2, '#64748b');
      pxRect(ctx, x - cw / 2 + 1, y - 3, 2, 2, '#475569');
      pxRect(ctx, x + cw / 2 - 3, y - 3, 2, 2, '#475569');
      drawDamageCracks(ctx, x - cw / 2, y - ch, cw, ch, dmgRatio);
      break;
    }

    case 'barrel': {
      const bw2 = sc(16);
      const bh2 = sc(22);
      drawOutlinedRect(ctx, x - bw2 / 2, y - bh2, bw2, bh2, mid('#704625'));
      pxRect(ctx, x - bw2 / 2 + 2, y - bh2 + 1, Math.max(3, Math.round(bw2 * 0.28)), bh2 - 2, hi('#966138'));
      pxRect(ctx, x + bw2 / 2 - 4, y - bh2 + 1, 3, bh2 - 2, dark('#3d2410'));
      // Vertical stave seams
      pxRect(ctx, x - 1, y - bh2 + 4, 1, bh2 - 6, dark('#4d2e16'));
      // Iron hoops with weathered rivets
      pxRect(ctx, x - bw2 / 2, y - bh2 + 4, bw2, 2, '#475569');
      pxRect(ctx, x - bw2 / 2 + 2, y - bh2 + 4, 2, 1, '#94a3b8');
      pxRect(ctx, x - bw2 / 2, y - 6, bw2, 2, '#475569');
      pxRect(ctx, x - bw2 / 2 + 2, y - 6, 2, 1, '#94a3b8');
      // Top lid
      pxRect(ctx, x - bw2 / 2 + 2, y - bh2 + 1, bw2 - 4, 3, hi('#ab7649'));
      drawDamageCracks(ctx, x - bw2 / 2, y - bh2, bw2, bh2, dmgRatio);
      break;
    }

    case 'dummy':
    case 'training_dummy': {
      // Reinforced wooden post + base + crossbar
      drawOutlinedRect(ctx, x - sc(5), y - 3, sc(10), 4, dark('#3b2310'));
      drawOutlinedRect(ctx, x - 2, y - sc(29), 4, sc(27), dark('#57371d'));
      pxRect(ctx, x - 1, y - sc(28), 1, sc(25), mid('#7d522f'));
      drawOutlinedRect(ctx, x - sc(12), y - sc(21), sc(24), 4, mid('#784d2a'));
      pxRect(ctx, x - sc(11), y - sc(21), sc(22), 1, hi('#a37143'));
      // Straw-stuffed torso & shoulder pauldrons
      drawOutlinedRect(ctx, x - sc(6), y - sc(23), sc(12), sc(13), mid('#b5975c'));
      pxRect(ctx, x - sc(5), y - sc(22), sc(4), sc(11), hi('#ccb17a'));
      pxRect(ctx, x + sc(2), y - sc(22), sc(3), sc(11), dark('#826839'));
      drawOutlinedRect(ctx, x - sc(9), y - sc(23), sc(4), sc(5), mid('#475569'));
      drawOutlinedRect(ctx, x + sc(5), y - sc(23), sc(4), sc(5), dark('#334155'));
      // Helm cap / head
      drawOutlinedRect(ctx, x - sc(4), y - sc(33), sc(8), sc(9), mid('#b5975c'));
      pxRect(ctx, x - sc(3), y - sc(32), sc(3), sc(7), hi('#ccb17a'));
      drawOutlinedRect(ctx, x - sc(5), y - sc(34), sc(10), 4, mid('#475569'));
      pxRect(ctx, x - sc(4), y - sc(34), sc(8), 1, hi('#94a3b8'));
      // Target bullseye (aged linen & crimson)
      pxRect(ctx, x - 3, y - sc(19), 6, 6, '#991b1b');
      pxRect(ctx, x - 2, y - sc(19) + 1, 4, 4, '#d6cbb5');
      pxRect(ctx, x - 1, y - sc(19) + 2, 2, 2, '#991b1b');
      drawDamageCracks(ctx, x - sc(6), y - sc(23), sc(12), sc(15), dmgRatio);
      break;
    }

    case 'bush': {
      const bSeed = Math.round((obs.x || 0) * 13 + (obs.y || 0) * 7);
      const bushSpr = mood === 'cavern'
        ? (getMap5Sprite('glow_fungus') || getMap4Sprite('ruin_bush'))
        : mood === 'wilds'
          ? (getMap3Sprite('fern_bush') || getMap2Sprite('berry_bush'))
          : mood === 'ruins'
            ? (getMap4Sprite('ruin_bush') || getMap3Sprite('fern_bush') || getMap2Sprite('berry_bush'))
            : getMap2Sprite('berry_bush');
      if (bushSpr) {
        const flipX = hash2i(Math.round((obs.x || 0) * 3), Math.round((obs.y || 0) * 3), 211) > 0.5 ? -1 : 1;
        const sizeVar = 0.90 + hash2i(Math.round((obs.x || 0) * 5), Math.round((obs.y || 0) * 5), 227) * 0.22;
        const rustle = Number(obs._rustle || 0);
        const rustlePhase = Number(obs._rustlePhase || 0);
        const wind = Math.sin(time * 2.1 + bSeed * 0.4) * 0.018;
        const sway = wind + Math.sin(rustlePhase) * rustle * 0.16;
        const squash = 1 - Math.abs(Math.sin(rustlePhase)) * rustle * 0.08;
        const overlapAlpha = obs._overlapAlpha != null ? obs._overlapAlpha : 1;

        const drawH = Math.round(targetH * (mood === 'wilds' || mood === 'ruins' || mood === 'cavern' ? 1.24 : 1.18) * sizeVar);
        const drawW = Math.round(drawH * bushSpr.aspect);
        const imgSrc = flash ? bushSpr.flashCanvas : bushSpr.canvas;

        // Soft bioluminescent cyan ground pool beneath Map 5 cave fungus clusters
        if (mood === 'cavern' && !flash) {
          const glowPulse = 0.62 + 0.38 * Math.sin(time * 2.7 + bSeed * 0.35);
          const prevA = ctx.globalAlpha;
          ctx.globalAlpha = prevA * overlapAlpha * 0.16 * glowPulse;
          ctx.fillStyle = '#22d3ee';
          ctx.beginPath();
          ctx.ellipse(x, y - Math.round(drawH * 0.16), Math.round(drawW * 0.52), Math.round(drawH * 0.28), 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = prevA;
        }

        ctx.save();
        ctx.globalAlpha *= overlapAlpha;
        ctx.translate(x, y + 3);
        ctx.transform(flipX, 0, sway * flipX, squash, 0, 0);
        ctx.drawImage(
          imgSrc,
          Math.round(-drawW * 0.5),
          Math.round(-drawH * bushSpr.anchorY),
          drawW,
          drawH
        );
        ctx.restore();
        break;
      }

      const r = sc(13);
      drawFoliageCluster(ctx, x - sc(4), y - sc(7), Math.round(r * 0.72), Math.round(r * 0.58), pal, hi, mid, dark, bSeed + 1);
      drawFoliageCluster(ctx, x + sc(4), y - sc(6), Math.round(r * 0.68), Math.round(r * 0.54), pal, hi, mid, dark, bSeed + 2);
      drawFoliageCluster(ctx, x, y - sc(11), Math.round(r * 0.76), Math.round(r * 0.62), pal, hi, mid, dark, bSeed + 3);
      // Muted accent berries / blossoms
      pxRect(ctx, x - sc(4), y - r + 1, 2, 2, pal.accent);
      pxRect(ctx, x + sc(3), y - r + 4, 2, 2, pal.accent);
      drawDamageCracks(ctx, x - r, y - r - 4, r * 2, r + 4, dmgRatio);
      break;
    }

    case 'tree': {
      const tw = Math.max(10, Math.round(bw * 0.24));
      const th = Math.round(targetH * 0.44);
      drawGnarledTrunk(ctx, x, y, tw, th, hi, mid, dark);
      // Stepped organic pixel-cluster canopy with dithered deep-olive shading
      const cr = Math.max(24, Math.round(bw * 0.68));
      const tSeed = Math.round((obs.x || 0) * 17 + (obs.y || 0) * 11);
      drawFoliageCluster(ctx, x - Math.round(cr * 0.42), y - th - Math.round(cr * 0.28), Math.round(cr * 0.68), Math.round(cr * 0.56), pal, hi, mid, dark, tSeed + 1);
      drawFoliageCluster(ctx, x + Math.round(cr * 0.42), y - th - Math.round(cr * 0.24), Math.round(cr * 0.66), Math.round(cr * 0.54), pal, hi, mid, dark, tSeed + 2);
      drawFoliageCluster(ctx, x, y - th - Math.round(cr * 0.66), Math.round(cr * 0.80), Math.round(cr * 0.66), pal, hi, mid, dark, tSeed + 3);
      break;
    }

    case 'urn': {
      const uw = sc(13);
      const uh = sc(16);
      if (mood === 'ruins') {
        // Ancient fluted temple amphora with oxidized teal-bronze band & twin handles
        drawOutlinedRect(ctx, x - Math.round(uw * 0.36), y - 4, Math.round(uw * 0.72), 4, dark('#3e4352'));
        drawOutlinedRect(ctx, x - uw / 2, y - uh - 2, uw, uh - 1, mid('#5a6375'));
        pxRect(ctx, x - uw / 2 + 1, y - uh - 1, Math.max(3, Math.round(uw * 0.34)), uh - 4, hi('#8892a6'));
        pxRect(ctx, x - uw / 2 + 1, y - Math.round(uh * 0.62), uw - 2, 3, hi('#38a3a5'));
        pxRect(ctx, x - uw / 2 + 1, y - Math.round(uh * 0.46), uw - 2, 1, dark('#2b303d'));
        // Twin amphora handles
        pxRect(ctx, x - uw / 2 - 3, y - uh, 3, Math.max(5, Math.round(uh * 0.42)), OUTLINE);
        pxRect(ctx, x - uw / 2 - 2, y - uh + 1, 2, Math.max(3, Math.round(uh * 0.30)), hi('#7a8499'));
        pxRect(ctx, x + uw / 2, y - uh, 3, Math.max(5, Math.round(uh * 0.42)), OUTLINE);
        pxRect(ctx, x + uw / 2, y - uh + 1, 2, Math.max(3, Math.round(uh * 0.30)), dark('#3e4352'));
        drawOutlinedRect(ctx, x - sc(4), y - uh - 6, sc(8), 4, hi('#8892a6'));
        drawDamageCracks(ctx, x - uw / 2, y - uh - 2, uw, uh, dmgRatio);
        break;
      }
      if (mood === 'cavern') {
        // Dark basalt-glazed cavern urn with iron rim & icy-cyan mineral band
        drawOutlinedRect(ctx, x - Math.round(uw * 0.36), y - 4, Math.round(uw * 0.72), 4, dark('#1e222e'));
        drawOutlinedRect(ctx, x - uw / 2, y - uh - 2, uw, uh - 1, mid('#383e4f'));
        pxRect(ctx, x - uw / 2 + 1, y - uh - 1, Math.max(3, Math.round(uw * 0.34)), uh - 4, hi('#5b647a'));
        pxRect(ctx, x - uw / 2 + 1, y - Math.round(uh * 0.60), uw - 2, 3, hi('#22d3ee'));
        pxRect(ctx, x - uw / 2 + 1, y - Math.round(uh * 0.44), uw - 2, 2, dark('#1b1f2b'));
        drawOutlinedRect(ctx, x - sc(4), y - uh - 6, sc(8), 4, hi('#64748b'));
        drawDamageCracks(ctx, x - uw / 2, y - uh - 2, uw, uh, dmgRatio);
        break;
      }
      drawOutlinedRect(ctx, x - uw / 2, y - uh - 1, uw, uh, mid('#a16244'));
      pxRect(ctx, x - uw / 2 + 1, y - uh, Math.max(3, Math.round(uw * 0.35)), uh - 3, hi('#c98361'));
      drawOutlinedRect(ctx, x - sc(4), y - uh - 5, sc(8), 4, hi('#c98361'));
      pxRect(ctx, x - uw / 2, y - Math.round(uh * 0.65), uw, 2, dark('#6e3f29'));
      drawDamageCracks(ctx, x - uw / 2, y - uh - 1, uw, uh, dmgRatio);
      break;
    }

    case 'bone_cage': {
      const bw2 = sc(24);
      drawOutlinedRect(ctx, x - bw2 / 2, y - 4, bw2, 5, dark('#3b2f26'));
      // Curved bone ribs
      drawOutlinedRect(ctx, x - sc(10), y - sc(22), 3, sc(19), hi('#e2dcc8'));
      drawOutlinedRect(ctx, x + sc(7), y - sc(22), 3, sc(19), mid('#bfb7a1'));
      drawOutlinedRect(ctx, x - sc(6), y - sc(26), 3, sc(22), hi('#e2dcc8'));
      drawOutlinedRect(ctx, x + sc(3), y - sc(26), 3, sc(22), mid('#bfb7a1'));
      // Central skull crest
      drawOutlinedRect(ctx, x - sc(4), y - sc(28), sc(8), sc(7), hi('#f1ede0'));
      pxRect(ctx, x - 2, y - sc(25), 2, 2, OUTLINE);
      pxRect(ctx, x + 1, y - sc(25), 2, 2, OUTLINE);
      break;
    }

    case 'brazier': {
      if (mood === 'ruins' || mood === 'cavern') {
        const brazSpr = mood === 'cavern'
          ? getMap5Sprite('iron_brazier')
          : getMap4Sprite('stone_brazier');
        if (brazSpr) {
          const drawH = Math.round(Math.max(54, targetH * (mood === 'cavern' ? 1.28 : 1.24)));
          const drawW = Math.round(drawH * brazSpr.aspect);
          const imgSrc = flash ? brazSpr.flashCanvas : brazSpr.canvas;
          const flicker = 0.78 + 0.22 * Math.sin(time * 9.5 + (obs.x || 0) * 2.1);

          ctx.drawImage(
            imgSrc,
            Math.round(x - drawW * 0.5),
            Math.round(y + 5 - drawH * brazSpr.anchorY),
            drawW,
            drawH
          );

          if (!flash) {
            // Warm flickering firelight halo + rising ember spark
            const fx = x;
            const fy = Math.round(y + 5 - drawH * (mood === 'cavern' ? 0.70 : 0.74));
            const prevA = ctx.globalAlpha;
            ctx.globalAlpha = prevA * (mood === 'cavern' ? 0.24 : 0.20) * flicker;
            ctx.fillStyle = '#f97316';
            ctx.beginPath();
            ctx.arc(fx, fy, Math.round(drawW * 0.44), 0, Math.PI * 2);
            ctx.fill();
            ctx.globalAlpha = prevA * 0.36 * flicker;
            ctx.fillStyle = '#fde047';
            ctx.beginPath();
            ctx.arc(fx, fy, Math.round(drawW * 0.19), 0, Math.PI * 2);
            ctx.fill();
            ctx.globalAlpha = prevA;

            const sparkPhase = (((time * 2.4 + (obs.x || 0) * 0.7) % 1) + 1) % 1;
            const sx2 = Math.round(fx + Math.sin(time * 7 + (obs.y || 0)) * 5);
            const sy2 = Math.round(fy - 4 - sparkPhase * 16);
            pxRect(ctx, sx2, sy2, 2, 2, sparkPhase < 0.5 ? '#fef08a' : '#f97316');
          }
          break;
        }
      }

      // Iron bowl & legs
      const bw2 = sc(20);
      drawOutlinedRect(ctx, x - sc(8), y - sc(12), sc(16), 4, dark('#334155'));
      drawOutlinedRect(ctx, x - bw2 / 2, y - sc(20), bw2, sc(9), mid('#475569'));
      pxRect(ctx, x - bw2 / 2 + 2, y - sc(19), bw2 - 4, 3, hi('#94a3b8'));
      pxRect(ctx, x - sc(7), y - sc(10), 3, sc(10), dark('#1e293b'));
      pxRect(ctx, x + sc(4), y - sc(10), 3, sc(10), dark('#1e293b'));
      // Animated flame
      const f = Math.round(Math.sin(time * 12 + (obs.x || 0)) * 2);
      pxRect(ctx, x - sc(6), y - sc(26) + f, sc(12), sc(7), '#ea580c');
      pxRect(ctx, x - sc(4), y - sc(30) + f, sc(8), sc(8), '#f97316');
      pxRect(ctx, x - 2, y - sc(32) - f * 0.5, 4, sc(7), '#fde047');
      break;
    }

    case 'campfire': {
      // 4-tone stone ring & glowing ember bed
      const cScale = Math.max(0.95, bw / 38);
      const cs = (v) => Math.round(v * cScale);
      const ringStones = [
        [-11, -3, 5, 4],
        [6, -3, 5, 4],
        [-7, -6, 5, 4],
        [2, -6, 5, 4],
        [-5, 0, 5, 4],
        [1, 0, 5, 4],
      ];
      // Ash & glowing ember bed under stones
      pxRect(ctx, x - cs(7), y - cs(5), cs(14), cs(5), '#1c1917');
      pxRect(ctx, x - cs(5), y - cs(4), cs(10), cs(3), '#7c2d12');
      pxRect(ctx, x - cs(3), y - cs(3), cs(6), cs(2), '#ea580c');
      pxRect(ctx, x - cs(1), y - cs(3), cs(2), 1, '#fbbf24');
      for (const [ox, oy, sw, sh] of ringStones) {
        drawOutlinedRect(ctx, x + cs(ox), y + cs(oy), cs(sw), cs(sh), dark('#334155'));
        pxRect(ctx, x + cs(ox) + 1, y + cs(oy) + 1, Math.max(2, cs(sw - 2)), Math.max(1, cs(sh - 2)), mid('#64748b'));
        pxRect(ctx, x + cs(ox) + 1, y + cs(oy), Math.max(2, cs(sw - 2)), 1, hi('#94a3b8'));
        pxRect(ctx, x + cs(ox) + 1, y + cs(oy), 1, 1, hi('#cbd5e1'));
      }
      // 4-tone charred firewood logs
      drawOutlinedRect(ctx, x - cs(9), y - cs(6), cs(18), cs(3), dark('#3d2312'));
      pxRect(ctx, x - cs(8), y - cs(6), cs(14), 2, mid('#5c3a21'));
      pxRect(ctx, x - cs(7), y - cs(6), cs(11), 1, hi('#855533'));
      drawOutlinedRect(ctx, x - cs(6), y - cs(8), cs(12), cs(3), dark('#2b180c'));
      pxRect(ctx, x - cs(5), y - cs(8), cs(8), 1, mid('#6b4322'));
      // Animated multi-tone flame & rising sparks
      const f1 = Math.round(Math.sin(time * 11 + (obs.x || 0)) * 2);
      const f2 = Math.round(Math.cos(time * 9 + (obs.y || 0)) * 1.5);
      pxRect(ctx, x - cs(5), y - cs(14) + f1 * 0.5, cs(10), cs(7), '#ea580c');
      pxRect(ctx, x - cs(3), y - cs(19) + f1, cs(6), cs(8), '#f97316');
      pxRect(ctx, x - cs(2), y - cs(21) - f2 * 0.5, cs(4), cs(6), '#fde047');
      pxRect(ctx, x - 1, y - cs(23) + f2, 2, cs(3), '#fef08a');
      const sparkY = Math.round((time * 14 + (obs.x || 0) * 3) % 10);
      pxRect(ctx, x - cs(3) + f2, y - cs(20) - sparkY, 2, 2, '#fde047');
      break;
    }

    case 'torch': {
      // Grounded iron-banded post
      const postH = Math.max(28, Math.round(targetH * 0.74));
      drawOutlinedRect(ctx, x - 2, y - postH, 4, postH, dark('#5c3a21'));
      pxRect(ctx, x - 1, y - postH + 1, 2, postH - 2, mid('#855533'));
      // Iron cup / sconce
      drawOutlinedRect(ctx, x - 5, y - postH - 3, 10, 5, mid('#475569'));
      pxRect(ctx, x - 4, y - postH - 3, 8, 2, hi('#94a3b8'));
      // Animated torch flame
      const tf = Math.round(Math.sin(time * 13 + (obs.x || 0)) * 2);
      const flameH = Math.max(10, targetH - postH);
      pxRect(ctx, x - 4, y - postH - Math.round(flameH * 0.65) + tf * 0.5, 8, Math.round(flameH * 0.6), '#ea580c');
      pxRect(ctx, x - 3, y - postH - Math.round(flameH * 0.9) + tf, 6, Math.round(flameH * 0.6), '#f97316');
      pxRect(ctx, x - 1, y - postH - flameH - tf * 0.5, 3, Math.round(flameH * 0.45), '#fde047');
      break;
    }

    case 'banner': {
      const poleH = targetH;
      const clothW = Math.max(14, Math.round(bw * 0.65));
      const clothH = Math.round(poleH * 0.46);
      const clothTop = y - poleH + 6;
      drawOutlinedRect(ctx, x - 2, y - poleH, 4, poleH, dark('#5c3a21'));
      pxRect(ctx, x - Math.round(clothW * 0.65), clothTop - 3, Math.round(clothW * 1.3), 3, '#94a3b8');
      const wave = Math.round(Math.sin(time * 5 + (obs.x || 0)) * 2);
      drawOutlinedRect(ctx, x - Math.round(clothW * 0.5), clothTop, clothW, clothH, mid('#b91c1c'));
      pxRect(ctx, x - Math.round(clothW * 0.35), clothTop + 3, Math.round(clothW * 0.7), Math.round(clothH * 0.72), '#ef4444');
      pxRect(ctx, x - 3 + wave, clothTop + Math.round(clothH * 0.25), 6, Math.round(clothH * 0.35), '#fbbf24');
      break;
    }

    case 'flower_planter': {
      // Weathered stone planter box with soil & muted blossoms
      const pw = Math.max(26, bw);
      const boxH = Math.max(12, Math.round(targetH * 0.56));
      const hp = Math.round(pw * 0.5);
      drawOutlinedRect(ctx, x - hp, y - boxH, pw, boxH, mid(pal.stoneMid));
      pxRect(ctx, x - hp - 1, y - boxH - 3, pw + 2, 4, hi(pal.stoneHi));
      pxRect(ctx, x - hp, y - boxH - 3, pw, 1, hi('#d6cbb5'));
      pxRect(ctx, x - hp + 2, y - 5, pw - 4, 4, dark(pal.stoneDeep));
      // Dark soil bed
      pxRect(ctx, x - hp + 2, y - boxH - 1, pw - 4, 4, dark('#3b281a'));
      // Stepped organic foliage & muted blossoms
      const pSeed = Math.round((obs.x || 0) * 19 + (obs.y || 0) * 7);
      const fr = Math.max(7, Math.round(pw * 0.24));
      drawFoliageCluster(ctx, x - Math.round(hp * 0.42), y - boxH - 5, fr, Math.round(fr * 0.7), pal, hi, mid, dark, pSeed + 1);
      drawFoliageCluster(ctx, x + Math.round(hp * 0.42), y - boxH - 5, fr, Math.round(fr * 0.7), pal, hi, mid, dark, pSeed + 2);
      drawFoliageCluster(ctx, x, y - boxH - 8, Math.round(fr * 1.15), Math.round(fr * 0.75), pal, hi, mid, dark, pSeed + 3);
      pxRect(ctx, x - Math.round(hp * 0.6), y - boxH - 8, 3, 3, '#a85560');
      pxRect(ctx, x - Math.round(hp * 0.55), y - boxH - 8, 1, 1, '#d69ca3');
      pxRect(ctx, x - 2, y - boxH - 11, 3, 3, '#c99e3c');
      pxRect(ctx, x - 1, y - boxH - 11, 1, 1, '#e3c778');
      pxRect(ctx, x + Math.round(hp * 0.35), y - boxH - 8, 3, 3, '#58789c');
      pxRect(ctx, x + Math.round(hp * 0.4), y - boxH - 8, 1, 1, '#9bb3cc');
      pxRect(ctx, x + Math.round(hp * 0.62), y - boxH - 5, 2, 2, '#bfc7b6');
      break;
    }

    case 'lantern': {
      // Iron post + bracket + warm glowing amber glass lantern
      const flicker = 0.85 + 0.15 * Math.sin(time * 9 + (obs.x || 0) * 2.1);
      const postH = targetH;
      drawOutlinedRect(ctx, x - 4, y - 6, 8, 6, dark('#1e293b'));
      drawOutlinedRect(ctx, x - 2, y - postH, 4, postH - 2, mid('#334155'));
      pxRect(ctx, x - 1, y - postH + 2, 1, postH - 6, hi('#64748b'));
      pxRect(ctx, x - 6, y - postH + 2, 13, 3, mid('#334155'));
      // Lantern housing
      const lTop = y - postH + 5;
      drawOutlinedRect(ctx, x - 5, lTop, 11, 13, dark('#0f172a'));
      pxRect(ctx, x - 7, lTop - 2, 15, 3, hi('#475569'));
      // Warm amber glow core
      ctx.fillStyle = `rgba(217, 119, 6, ${0.26 * flicker})`;
      ctx.beginPath();
      ctx.arc(x, lTop + 6, 18, 0, Math.PI * 2);
      ctx.fill();
      pxRect(ctx, x - 3, lTop + 2, 7, 9, '#d97706');
      pxRect(ctx, x - 2, lTop + 3, 5, 7, '#f59e0b');
      pxRect(ctx, x - 1, lTop + 4, 3, 4, '#fde68a');
      break;
    }

    case 'royal_banner': {
      // Gilded pole + crimson/blue swallowtail cloth with gold emblem
      const isBlue = (Math.abs(obs.x || 0) + Math.abs(obs.y || 0)) % 3 > 1.5;
      const cDark = isBlue ? '#1e3a8a' : '#7f1d1d';
      const cMid = isBlue ? '#1d4ed8' : '#9c2b33';
      const cHi = isBlue ? '#3b82f6' : '#dc2626';
      const poleH = targetH;
      const clothW = Math.max(18, Math.round(bw * 0.72));
      const clothH = Math.round(poleH * 0.48);
      const clothTop = y - poleH + 14;
      drawOutlinedRect(ctx, x - 4, y - 6, 8, 6, dark('#475569'));
      drawOutlinedRect(ctx, x - 2, y - poleH + 6, 4, poleH - 8, dark('#5c3a21'));
      pxRect(ctx, x - 1, y - poleH + 7, 2, poleH - 10, hi('#a3784e'));
      // Gilded finial & crossbar
      drawOutlinedRect(ctx, x - 3, y - poleH, 7, 6, '#fbbf24');
      pxRect(ctx, x - 2, y - poleH + 1, 3, 3, '#fef9c3');
      pxRect(ctx, x - Math.round(clothW * 0.65), clothTop - 3, Math.round(clothW * 1.3), 3, '#d4a644');
      // Swallowtail cloth with gentle wind wave
      const wave = Math.round(Math.sin(time * 4.5 + (obs.x || 0)) * 2);
      const hcw = Math.round(clothW * 0.5);
      drawOutlinedRect(ctx, x - hcw, clothTop, clothW, clothH, mid(cMid));
      pxRect(ctx, x - hcw + 2, clothTop + 2, Math.round(clothW * 0.36), clothH - 6, hi(cHi));
      pxRect(ctx, x + Math.round(clothW * 0.18), clothTop + 2, Math.round(clothW * 0.25), clothH - 6, dark(cDark));
      // Swallowtail notch
      pxRect(ctx, x - hcw, clothTop + clothH, Math.round(clothW * 0.36), 6, mid(cMid));
      pxRect(ctx, x + hcw - Math.round(clothW * 0.36), clothTop + clothH, Math.round(clothW * 0.36), 6, dark(cDark));
      // Gold royal emblem
      pxRect(ctx, x - 3 + wave, clothTop + Math.round(clothH * 0.24), 6, Math.round(clothH * 0.42), '#d4a644');
      pxRect(ctx, x - 6 + wave, clothTop + Math.round(clothH * 0.38), 12, 3, '#fbbf24');
      pxRect(ctx, x - 1 + wave, clothTop + Math.round(clothH * 0.3), 3, Math.round(clothH * 0.22), '#fef9c3');
      break;
    }

    case 'supply_display': {
      // 4-tone wooden display table/crates with potion vials, bread/fruit baskets, rolled cloth
      const tw = Math.max(36, bw);
      const th = Math.round(targetH * 0.62);
      const htw = Math.round(tw * 0.5);
      drawOutlinedRect(ctx, x - htw, y - th, tw, th, dark('#4d3018'));
      pxRect(ctx, x - htw + 2, y - th + 3, tw - 4, th - 5, mid('#6b4322'));
      // Wood-grain slats
      for (let syOff = 5; syOff < th - 4; syOff += 5) {
        pxRect(ctx, x - htw + 3, y - th + syOff, tw - 6, 1, dark('#3d2312'));
        pxRect(ctx, x - htw + 3, y - th + syOff + 1, tw - 8, 2, mid('#855533'));
      }
      // Beveled tabletop rim
      pxRect(ctx, x - htw - 2, y - th - 3, tw + 4, 4, hi('#b8824f'));
      pxRect(ctx, x - htw - 1, y - th - 3, tw + 2, 1, hi('#deb07c'));
      pxRect(ctx, x - htw - 1, y - th - 3, Math.round(tw * 0.45), 1, hi('#f0d5b0'));
      // Potion vials with corks & 1px glass glints
      drawOutlinedRect(ctx, x - htw + 4, y - th - 12, 6, 9, '#0284c7');
      pxRect(ctx, x - htw + 5, y - th - 14, 4, 3, '#bae6fd');
      pxRect(ctx, x - htw + 6, y - th - 15, 2, 1, '#b8824f');
      pxRect(ctx, x - htw + 5, y - th - 11, 1, 5, '#f8fafc');
      drawOutlinedRect(ctx, x - htw + 12, y - th - 10, 6, 7, '#dc2626');
      pxRect(ctx, x - htw + 13, y - th - 12, 4, 3, '#fca5a5');
      pxRect(ctx, x - htw + 13, y - th - 9, 1, 4, '#f8fafc');
      // Woven basket of bread/fruit
      drawOutlinedRect(ctx, x - 4, y - th - 11, 14, 8, dark('#784d2a'));
      pxRect(ctx, x - 3, y - th - 10, 12, 2, hi('#b8824f'));
      pxRect(ctx, x - 2, y - th - 14, 5, 4, '#f59e0b');
      pxRect(ctx, x - 1, y - th - 14, 2, 1, '#fef08a');
      pxRect(ctx, x + 3, y - th - 13, 6, 3, '#fbbf24');
      // Rolled cloth bolt with fold highlights
      drawOutlinedRect(ctx, x + htw - 12, y - th - 10, 8, 7, '#1e3a8a');
      pxRect(ctx, x + htw - 11, y - th - 9, 6, 5, '#1d4ed8');
      pxRect(ctx, x + htw - 10, y - th - 9, 4, 2, '#93c5fd');
      pxRect(ctx, x + htw - 10, y - th - 9, 2, 1, '#f8fafc');
      break;
    }

    case 'signpost': {
      // Timber post + dual directional boards + notice parchment with wax seal
      const postH = targetH;
      drawOutlinedRect(ctx, x - 2, y - postH, 5, postH, dark('#5c3a21'));
      pxRect(ctx, x - 1, y - postH + 1, 2, postH - 2, mid('#855533'));
      // Upper directional board
      drawOutlinedRect(ctx, x - 18, y - postH + 4, 30, 9, mid('#926239'));
      pxRect(ctx, x - 17, y - postH + 4, 28, 2, hi('#deb07c'));
      pxRect(ctx, x - 14, y - postH + 8, 20, 2, dark('#4d3018'));
      // Lower directional board
      drawOutlinedRect(ctx, x - 10, y - postH + 17, 28, 9, mid('#855533'));
      pxRect(ctx, x - 9, y - postH + 17, 26, 2, hi('#b8824f'));
      // Notice parchment with red wax seal
      drawOutlinedRect(ctx, x - 5, y - Math.round(postH * 0.45), 11, 13, '#fef3c7');
      pxRect(ctx, x - 4, y - Math.round(postH * 0.45) + 3, 9, 1, '#94a3b8');
      pxRect(ctx, x - 4, y - Math.round(postH * 0.45) + 6, 7, 1, '#94a3b8');
      pxRect(ctx, x - 1, y - Math.round(postH * 0.45) - 1, 3, 3, '#dc2626');
      break;
    }

    case 'weapon_rack': {
      // A-frame timber rack holding swords, spears & round buckler
      const rw = Math.max(32, bw);
      const rh = targetH;
      const hrw = Math.round(rw * 0.5);
      drawOutlinedRect(ctx, x - hrw, y - 5, rw, 5, dark('#4d3018'));
      drawOutlinedRect(ctx, x - hrw + 2, y - Math.round(rh * 0.72), 4, Math.round(rh * 0.70), dark('#5c3a21'));
      drawOutlinedRect(ctx, x + hrw - 6, y - Math.round(rh * 0.72), 4, Math.round(rh * 0.70), dark('#5c3a21'));
      drawOutlinedRect(ctx, x - hrw, y - Math.round(rh * 0.66), rw, 4, mid('#855533'));
      pxRect(ctx, x - hrw + 1, y - Math.round(rh * 0.66), rw - 2, 1, hi('#b8824f'));
      // Swords
      const bladeH = Math.round(rh * 0.44);
      const hiltY = y - Math.round(rh * 0.84);
      for (const sxOff of [-Math.round(hrw * 0.55), -Math.round(hrw * 0.22)]) {
        pxRect(ctx, x + sxOff, hiltY, 3, 6, '#d4a644');
        pxRect(ctx, x + sxOff - 2, hiltY + 6, 7, 2, '#94a3b8');
        pxRect(ctx, x + sxOff, hiltY + 8, 3, bladeH, '#cbd5e1');
        pxRect(ctx, x + sxOff, hiltY + 8, 1, bladeH, '#f8fafc');
      }
      // Spear
      pxRect(ctx, x + 3, y - Math.round(rh * 0.90), 2, Math.round(rh * 0.82), mid('#926239'));
      pxRect(ctx, x + 2, y - rh, 5, 8, '#e2e8f0');
      // Round buckler shield
      drawOutlinedRect(ctx, x + Math.round(hrw * 0.3), y - Math.round(rh * 0.56), 12, 14, mid('#b45309'));
      pxRect(ctx, x + Math.round(hrw * 0.3) + 2, y - Math.round(rh * 0.56) + 2, 8, 10, '#64748b');
      pxRect(ctx, x + Math.round(hrw * 0.3) + 4, y - Math.round(rh * 0.56) + 5, 4, 4, '#fbbf24');
      break;
    }

    case 'anvil': {
      // 4-tone forged iron horn + waisted body on iron-banded timber stump
      const aw = Math.max(30, bw);
      const ah = Math.max(34, targetH);
      const stumpH = Math.round(ah * 0.44);
      const stumpW = Math.round(aw * 0.58);
      const hsw = Math.round(stumpW * 0.5);
      // Timber stump base with bark crevices
      drawOutlinedRect(ctx, x - hsw, y - stumpH, stumpW, stumpH, dark('#3d2312'));
      pxRect(ctx, x - hsw + 2, y - stumpH + 2, Math.round(stumpW * 0.55), stumpH - 4, mid('#6b4322'));
      pxRect(ctx, x - hsw + 2, y - stumpH + 3, 3, stumpH - 6, hi('#926239'));
      pxRect(ctx, x - hsw + 2, y - stumpH + 3, 1, stumpH - 8, hi('#b8824f'));
      pxRect(ctx, x + 1, y - stumpH + 4, 1, stumpH - 6, dark('#2b180c'));
      // Iron binding hoop with 1px specular
      pxRect(ctx, x - hsw - 1, y - Math.round(stumpH * 0.65), stumpW + 2, 3, '#1e293b');
      pxRect(ctx, x - hsw, y - Math.round(stumpH * 0.65), Math.round(stumpW * 0.6), 1, '#94a3b8');
      pxRect(ctx, x - hsw + 1, y - Math.round(stumpH * 0.65), 2, 1, '#f8fafc');

      // Anvil foot & waisted pedestal
      const anvilBaseY = y - stumpH;
      drawOutlinedRect(ctx, x - Math.round(aw * 0.34), anvilBaseY - 5, Math.round(aw * 0.68), 5, dark('#1e293b'));
      drawOutlinedRect(ctx, x - Math.round(aw * 0.2), anvilBaseY - 12, Math.round(aw * 0.4), 7, mid('#334155'));
      pxRect(ctx, x - Math.round(aw * 0.16), anvilBaseY - 11, Math.round(aw * 0.16), 5, hi('#64748b'));

      // Heavy anvil face + tapered horn with crisp #f8fafc speculars
      const faceW = Math.round(aw * 0.56);
      const faceY = anvilBaseY - 21;
      drawOutlinedRect(ctx, x - Math.round(faceW * 0.36), faceY, faceW, 9, mid('#475569'));
      pxRect(ctx, x - Math.round(faceW * 0.36) + 1, faceY + 5, faceW - 2, 3, dark('#334155'));
      pxRect(ctx, x - Math.round(faceW * 0.36) + 1, faceY + 1, faceW - 2, 2, hi('#cbd5e1'));
      pxRect(ctx, x - Math.round(faceW * 0.36) + 2, faceY + 1, Math.round(faceW * 0.45), 1, '#f8fafc');
      // Pointed horn (left)
      drawOutlinedRect(ctx, x - Math.round(aw * 0.52), faceY + 1, Math.round(aw * 0.24), 6, mid('#475569'));
      drawOutlinedRect(ctx, x - Math.round(aw * 0.62), faceY + 2, Math.round(aw * 0.14), 4, hi('#94a3b8'));
      pxRect(ctx, x - Math.round(aw * 0.60), faceY + 2, 3, 1, '#f8fafc');
      // Hardy hole + glowing hot iron bar on anvil face
      pxRect(ctx, x + Math.round(faceW * 0.36), faceY + 2, 3, 2, '#0f172a');
      const ember = Math.sin(time * 5 + (obs.x || 0)) > 0 ? '#fbbf24' : '#f97316';
      pxRect(ctx, x - 3, faceY - 2, 9, 2, '#dc2626');
      pxRect(ctx, x - 1, faceY - 2, 5, 2, ember);
      drawDamageCracks(ctx, x - hsw, y - ah, stumpW, ah, dmgRatio);
      break;
    }

    case 'grindstone': {
      // 4-tone wooden A-frame trestle + water trough + rotating stone wheel
      const gw = Math.max(32, bw);
      const gh = Math.max(38, targetH);
      const hgw = Math.round(gw * 0.44);
      // Trestle legs & crossbar
      drawOutlinedRect(ctx, x - hgw, y - Math.round(gh * 0.56), 5, Math.round(gh * 0.56), dark('#3d2312'));
      pxRect(ctx, x - hgw + 1, y - Math.round(gh * 0.56) + 1, 2, Math.round(gh * 0.56) - 2, mid('#734a2b'));
      drawOutlinedRect(ctx, x + hgw - 5, y - Math.round(gh * 0.56), 5, Math.round(gh * 0.56), dark('#3d2312'));
      pxRect(ctx, x + hgw - 4, y - Math.round(gh * 0.56) + 1, 2, Math.round(gh * 0.56) - 2, mid('#734a2b'));
      drawOutlinedRect(ctx, x - hgw - 2, y - Math.round(gh * 0.32), gw - 2, 4, mid('#734a2b'));
      pxRect(ctx, x - hgw - 1, y - Math.round(gh * 0.32), gw - 4, 1, hi('#b8824f'));
      // Water trough underneath wheel
      drawOutlinedRect(ctx, x - Math.round(gw * 0.28), y - Math.round(gh * 0.42), Math.round(gw * 0.56), 7, dark('#334155'));
      pxRect(ctx, x - Math.round(gw * 0.24), y - Math.round(gh * 0.40), Math.round(gw * 0.48), 3, '#0284c7');
      pxRect(ctx, x - Math.round(gw * 0.18), y - Math.round(gh * 0.40), 6, 1, '#bae6fd');

      // 4-tone stone grinding wheel (octagonal pixel disc)
      const wheelR = Math.max(12, Math.round(gh * 0.27));
      const wheelCy = y - Math.round(gh * 0.64);
      drawOutlinedRect(ctx, x - wheelR, wheelCy - wheelR + 3, wheelR * 2, wheelR * 2 - 6, dark('#475569'));
      drawOutlinedRect(ctx, x - wheelR + 3, wheelCy - wheelR, wheelR * 2 - 6, wheelR * 2, dark('#475569'));
      pxRect(ctx, x - wheelR + 2, wheelCy - wheelR + 2, wheelR * 2 - 4, wheelR * 2 - 4, mid('#64748b'));
      pxRect(ctx, x - wheelR + 3, wheelCy - wheelR + 2, wheelR * 2 - 7, wheelR * 2 - 7, hi('#94a3b8'));
      pxRect(ctx, x - wheelR + 4, wheelCy - wheelR + 3, wheelR - 3, wheelR - 3, hi('#cbd5e1'));
      pxRect(ctx, x - wheelR + 5, wheelCy - wheelR + 3, 4, 2, '#f8fafc');
      // Animated wheel grain tick + iron axle & crank
      const tick = Math.floor(time * 6 + (obs.x || 0)) % 4;
      const tickOx = tick === 0 ? -5 : tick === 1 ? 5 : tick === 2 ? 4 : -4;
      const tickOy = tick === 0 ? -5 : tick === 1 ? -4 : tick === 2 ? 5 : 4;
      pxRect(ctx, x + tickOx, wheelCy + tickOy, 3, 3, dark('#334155'));
      drawOutlinedRect(ctx, x - 3, wheelCy - 3, 6, 6, '#334155');
      pxRect(ctx, x - 1, wheelCy - 1, 2, 2, '#cbd5e1');
      // Crank handle
      pxRect(ctx, x + wheelR - 1, wheelCy - 1, 6, 3, '#475569');
      pxRect(ctx, x + wheelR + 3, wheelCy - 5, 3, 6, mid('#855533'));
      drawDamageCracks(ctx, x - hgw, y - gh, gw, gh, dmgRatio);
      break;
    }

    case 'potion_table': {
      // 4-tone oak apothecary table with glowing crimson/azure/emerald flasks & recipe parchment
      const tw = Math.max(44, bw);
      const th = Math.max(30, Math.round(targetH * 0.56));
      const htw = Math.round(tw * 0.5);
      // Table legs & apron
      drawOutlinedRect(ctx, x - htw + 3, y - th + 4, 5, th - 4, dark('#3d2312'));
      pxRect(ctx, x - htw + 4, y - th + 5, 2, th - 6, mid('#6b4322'));
      drawOutlinedRect(ctx, x + htw - 8, y - th + 4, 5, th - 4, dark('#3d2312'));
      pxRect(ctx, x + htw - 7, y - th + 5, 2, th - 6, mid('#6b4322'));
      drawOutlinedRect(ctx, x - htw + 2, y - Math.round(th * 0.45), tw - 4, 4, dark('#4d3018'));
      drawOutlinedRect(ctx, x - htw, y - th, tw, 8, mid('#734a2b'));
      // Beveled tabletop (4-tone)
      drawOutlinedRect(ctx, x - htw - 2, y - th - 4, tw + 4, 6, mid('#926239'));
      pxRect(ctx, x - htw - 1, y - th - 4, tw + 2, 2, hi('#deb07c'));
      pxRect(ctx, x - htw - 1, y - th - 4, Math.round(tw * 0.5), 1, hi('#f0d5b0'));
      // Herbalist cloth runner with fold shading
      pxRect(ctx, x - 7, y - th - 3, 14, 10, '#1e3a5f');
      pxRect(ctx, x - 5, y - th - 2, 4, 8, '#254a78');
      pxRect(ctx, x - 6, y - th + 5, 12, 2, '#d4a644');

      const topY = y - th - 4;
      const shimmer = Math.sin(time * 4.2 + (obs.x || 0)) > 0;
      // Crimson health flask (left)
      drawOutlinedRect(ctx, x - htw + 5, topY - 10, 9, 10, '#991b1b');
      pxRect(ctx, x - htw + 6, topY - 9, 7, 8, '#b91c1c');
      pxRect(ctx, x - htw + 7, topY - 13, 5, 3, '#94a3b8');
      pxRect(ctx, x - htw + 8, topY - 15, 3, 2, '#b8824f');
      pxRect(ctx, x - htw + 7, topY - 8, 3, 4, shimmer ? '#fca5a5' : '#ef4444');
      pxRect(ctx, x - htw + 7, topY - 8, 1, 2, '#f8fafc');

      // Azure mana phial (left-center)
      drawOutlinedRect(ctx, x - htw + 17, topY - 13, 6, 13, '#0369a1');
      pxRect(ctx, x - htw + 18, topY - 12, 4, 11, '#0284c7');
      pxRect(ctx, x - htw + 18, topY - 15, 4, 2, '#b8824f');
      pxRect(ctx, x - htw + 18, topY - 10, 2, 6, shimmer ? '#bae6fd' : '#38bdf8');
      pxRect(ctx, x - htw + 18, topY - 10, 1, 2, '#f8fafc');

      // Emerald alchemy flask (center-right)
      drawOutlinedRect(ctx, x + 4, topY - 11, 8, 11, '#065f46');
      pxRect(ctx, x + 5, topY - 10, 6, 9, '#047857');
      pxRect(ctx, x + 6, topY - 14, 4, 3, '#cbd5e1');
      pxRect(ctx, x + 6, topY - 8, 3, 4, shimmer ? '#6ee7b7' : '#34d399');
      pxRect(ctx, x + 6, topY - 8, 1, 2, '#f8fafc');

      // Open recipe parchment with red wax seal (right)
      drawOutlinedRect(ctx, x + htw - 16, topY - 6, 12, 6, '#fef3c7');
      pxRect(ctx, x + htw - 14, topY - 4, 8, 1, '#94a3b8');
      pxRect(ctx, x + htw - 8, topY - 3, 3, 3, '#dc2626');
      drawDamageCracks(ctx, x - htw, y - th - 12, tw, th + 12, dmgRatio);
      break;
    }

    case 'hedge': {
      // Organic boxwood topiary with dithered deep-olive leaf shading & muted blossoms
      const hSeed = Math.round((obs.x || 0) * 23 + (obs.y || 0) * 13);
      const hr = Math.max(12, Math.round(bw * 0.32));
      const hh = Math.max(11, Math.round(targetH * 0.45));
      drawFoliageCluster(ctx, x - Math.round(bw * 0.24), y - hh, hr, hh, pal, hi, mid, dark, hSeed + 1);
      drawFoliageCluster(ctx, x + Math.round(bw * 0.24), y - hh, hr, hh, pal, hi, mid, dark, hSeed + 2);
      drawFoliageCluster(ctx, x, y - Math.round(hh * 1.25), Math.round(hr * 1.15), Math.round(hh * 1.1), pal, hi, mid, dark, hSeed + 3);
      // Muted accent blossoms
      pxRect(ctx, x - Math.round(bw * 0.22), y - Math.round(targetH * 0.65), 3, 3, '#a85560');
      pxRect(ctx, x + 3, y - Math.round(targetH * 0.78), 3, 3, '#c99e3c');
      pxRect(ctx, x + Math.round(bw * 0.24), y - Math.round(targetH * 0.58), 3, 3, '#bfc7b6');
      break;
    }

    case 'bench': {
      // Dark-iron legs + weathered oak slats with stronger underside shadow
      const bWidth = Math.max(32, bw);
      const bHeight = Math.max(22, targetH);
      const hbw = Math.round(bWidth * 0.5);
      const legH = Math.round(bHeight * 0.42);
      drawOutlinedRect(ctx, x - hbw + 3, y - legH, 4, legH, dark('#1e293b'));
      drawOutlinedRect(ctx, x + hbw - 7, y - legH, 4, legH, dark('#1e293b'));
      // Seat slats
      drawOutlinedRect(ctx, x - hbw, y - legH - 4, bWidth, 5, mid('#784d2a'));
      pxRect(ctx, x - hbw + 1, y - legH - 4, bWidth - 2, 1, hi('#b08354'));
      pxRect(ctx, x - hbw + 1, y - legH, bWidth - 2, 1, dark('#452915'));
      // Backrest posts & slats
      drawOutlinedRect(ctx, x - hbw + 3, y - bHeight, 3, bHeight - legH - 3, dark('#1e293b'));
      drawOutlinedRect(ctx, x + hbw - 6, y - bHeight, 3, bHeight - legH - 3, dark('#1e293b'));
      drawOutlinedRect(ctx, x - hbw, y - bHeight, bWidth, 6, mid('#6b4424'));
      pxRect(ctx, x - hbw + 1, y - bHeight, bWidth - 2, 1, hi('#9e7246'));
      pxRect(ctx, x - hbw + 1, y - bHeight + 4, bWidth - 2, 1, dark('#452915'));
      break;
    }

    case 'garden_tree': {
      // Gnarled barked trunk with flared roots + stepped organic pixel-cluster canopy
      const tw = Math.max(11, Math.round(bw * 0.26));
      const th = Math.round(targetH * 0.42);
      drawGnarledTrunk(ctx, x, y, tw, th, hi, mid, dark);
      const cr = Math.max(26, Math.round(bw * 0.70));
      const gSeed = Math.round((obs.x || 0) * 29 + (obs.y || 0) * 17);
      drawFoliageCluster(ctx, x - Math.round(cr * 0.44), y - th - Math.round(cr * 0.26), Math.round(cr * 0.68), Math.round(cr * 0.56), pal, hi, mid, dark, gSeed + 1);
      drawFoliageCluster(ctx, x + Math.round(cr * 0.44), y - th - Math.round(cr * 0.22), Math.round(cr * 0.66), Math.round(cr * 0.54), pal, hi, mid, dark, gSeed + 2);
      drawFoliageCluster(ctx, x, y - th - Math.round(cr * 0.64), Math.round(cr * 0.80), Math.round(cr * 0.66), pal, hi, mid, dark, gSeed + 3);
      break;
    }

    case 'grave': {
      const gw = Math.max(18, Math.round(bw * 0.62));
      const gh = Math.max(28, targetH);
      const hgw = Math.round(gw * 0.5);
      drawOutlinedRect(ctx, x - hgw - 3, y - 6, gw + 6, 7, dark('#3b3328'));
      drawOutlinedRect(ctx, x - hgw, y - gh + 4, gw, gh - 8, mid(pal.stoneMid));
      pxRect(ctx, x - hgw + 2, y - gh, gw - 4, 5, hi(pal.stoneHi));
      pxRect(ctx, x - 1, y - gh + 9, 3, Math.round(gh * 0.42), dark(pal.stoneDeep));
      pxRect(ctx, x - Math.round(gw * 0.28), y - gh + Math.round(gh * 0.26), Math.round(gw * 0.56), 3, dark(pal.stoneDeep));
      break;
    }

    case 'corrupted_growth': {
      const pulse = Math.round(Math.sin(time * 6 + (obs.x || 0)) * 2);
      const cw = Math.max(10, Math.round(bw * 0.22));
      const ch = targetH;
      drawOutlinedRect(ctx, x - Math.round(bw * 0.28), y - Math.round(ch * 0.54), cw, Math.round(ch * 0.54), '#581c87');
      drawOutlinedRect(ctx, x + Math.round(bw * 0.12), y - Math.round(ch * 0.62), cw, Math.round(ch * 0.62), '#6b21a8');
      drawOutlinedRect(ctx, x - Math.round(cw * 0.65), y - ch + pulse, Math.round(cw * 1.3), ch - pulse, '#9333ea');
      pxRect(ctx, x - Math.round(cw * 0.35), y - ch + 4 + pulse, Math.max(3, Math.round(cw * 0.5)), Math.round(ch * 0.68), '#e879f9');
      // Pulsing spore/vein highlights
      const sporeA = 0.6 + 0.4 * Math.sin(time * 4.5 + (obs.y || 0));
      const prevA = ctx.globalAlpha;
      ctx.globalAlpha = prevA * sporeA;
      pxRect(ctx, x - Math.round(bw * 0.22), y - Math.round(ch * 0.46), 3, 3, '#f0abfc');
      pxRect(ctx, x + Math.round(bw * 0.16), y - Math.round(ch * 0.52), 3, 3, '#c084fc');
      pxRect(ctx, x - 2, y - ch - 4 + pulse, 4, 3, '#fae8ff');
      ctx.globalAlpha = prevA;
      break;
    }

    case 'wildflower_patch': {
      const pSeed = Math.round((obs.x || 0) * 19 + (obs.y || 0) * 31);
      const flowerSpr = getMap2Sprite('wildflower_clump');
      if (flowerSpr) {
        const flipX = hash2i(Math.round((obs.x || 0) * 4), Math.round((obs.y || 0) * 4), 307) > 0.5 ? -1 : 1;
        const sizeVar = 0.88 + hash2i(Math.round((obs.x || 0) * 6), Math.round((obs.y || 0) * 6), 313) * 0.24;
        const rustle = Number(obs._rustle || 0);
        const rustlePhase = Number(obs._rustlePhase || 0);
        const breeze = Math.sin(time * 2.4 + pSeed * 0.35) * 0.025 + Math.sin(rustlePhase) * rustle * 0.14;

        const drawH = Math.round(Math.max(44, targetH * 2.15) * sizeVar);
        const drawW = Math.round(drawH * flowerSpr.aspect);
        const imgSrc = flash ? flowerSpr.flashCanvas : flowerSpr.canvas;

        ctx.save();
        ctx.translate(x, y + 6);
        ctx.transform(flipX, 0, breeze * flipX, 1, 0, 0);
        ctx.drawImage(
          imgSrc,
          Math.round(-drawW * 0.5),
          Math.round(-drawH * flowerSpr.anchorY),
          drawW,
          drawH
        );
        ctx.restore();
        break;
      }

      const rx = Math.max(16, Math.round(bw * 0.48));
      const ry = Math.max(8, Math.round(bw * 0.24));
      // Clover & grass tuft base (no cast shadow)
      pxRect(ctx, x - Math.round(rx * 0.6), y - 4, Math.round(rx * 1.2), 6, mid(pal.foliageDark));
      pxRect(ctx, x - Math.round(rx * 0.4), y - 7, Math.round(rx * 0.8), 5, hi(pal.foliageMid));
      // Crisp pixel blossoms
      const petals = ['#fbbf24', '#f8fafc', '#f472b6', '#60a5fa'];
      for (let i = 0; i < 6; i++) {
        const fx = x + Math.round((hash2i(i, 1, pSeed) - 0.5) * rx * 1.3);
        const fy = y - 3 + Math.round((hash2i(i, 2, pSeed) - 0.5) * ry * 1.2);
        const col = flash ? '#ffffff' : petals[i % petals.length];
        pxRect(ctx, fx - 1, fy - 4, 2, 4, hi(pal.foliageHi));
        pxRect(ctx, fx - 2, fy - 6, 4, 3, OUTLINE);
        pxRect(ctx, fx - 1, fy - 5, 2, 2, col);
      }
      break;
    }

    case 'mossy_log': {
      const logSpr = getMap3Sprite('mossy_log');
      if (logSpr) {
        const flipX = hash2i(Math.round((obs.x || 0) * 5), Math.round((obs.y || 0) * 7), 431) > 0.5 ? -1 : 1;
        const sizeVar = 0.94 + hash2i(Math.round((obs.x || 0) * 9), Math.round((obs.y || 0) * 3), 439) * 0.16;
        const drawW = Math.round(Math.max(66, bw * 1.38) * sizeVar);
        const drawH = Math.round(drawW / Math.max(0.25, logSpr.aspect));
        const imgSrc = flash ? logSpr.flashCanvas : logSpr.canvas;

        ctx.save();
        ctx.translate(x, y + 6);
        ctx.scale(flipX, 1);
        ctx.drawImage(
          imgSrc,
          Math.round(-drawW * 0.5),
          Math.round(-drawH * logSpr.anchorY),
          drawW,
          drawH
        );
        ctx.restore();
        break;
      }

      const lw = Math.max(38, bw);
      const lh = Math.max(16, Math.round(targetH * 0.72));
      const hlw = Math.round(lw * 0.5);
      // Horizontal barked timber
      drawOutlinedRect(ctx, x - hlw, y - lh, lw, lh, dark('#4a2e16'));
      pxRect(ctx, x - hlw + 2, y - lh + 2, lw - 6, Math.round(lh * 0.45), mid('#704826'));
      pxRect(ctx, x - hlw + 3, y - lh + 2, lw - 8, 2, hi('#8f5f38'));
      // Cut timber ring end on right
      drawOutlinedRect(ctx, x + hlw - 7, y - lh + 1, 7, lh - 2, hi('#c49a6c'));
      pxRect(ctx, x + hlw - 5, y - lh + 4, 3, lh - 8, mid('#8f5f38'));
      // Moss caps
      pxRect(ctx, x - hlw + 4, y - lh - 2, Math.round(lw * 0.34), 5, hi(pal.foliageHi));
      pxRect(ctx, x + 2, y - lh - 1, Math.round(lw * 0.28), 4, mid(pal.foliageMid));
      drawDamageCracks(ctx, x - hlw + 2, y - lh + 2, lw - 6, lh - 4, dmgRatio);
      break;
    }

    case 'bee_hive': {
      const hw = Math.max(24, Math.round(bw * 0.78));
      const hh = Math.max(34, Math.round(targetH * 1.05));
      const hSeed = Math.round((obs.x || 0) * 17 + (obs.y || 0) * 23);
      // Gnarled mossy hollow stump base with flared roots
      drawOutlinedRect(ctx, x - Math.round(hw * 0.42), y - Math.round(hh * 0.34), Math.round(hw * 0.84), Math.round(hh * 0.36), dark('#3b2514'));
      pxRect(ctx, x - Math.round(hw * 0.36), y - Math.round(hh * 0.32), Math.round(hw * 0.34), Math.round(hh * 0.30), mid('#5c3b20'));
      pxRect(ctx, x - Math.round(hw * 0.50), y - 6, Math.round(hw * 0.22), 6, dark('#2b1b0e'));
      pxRect(ctx, x + Math.round(hw * 0.28), y - 6, Math.round(hw * 0.22), 6, dark('#2b1b0e'));
      // Moss tufts at stump rim
      pxRect(ctx, x - Math.round(hw * 0.44), y - Math.round(hh * 0.36), Math.round(hw * 0.34), 4, hi('#5ca338'));
      pxRect(ctx, x + Math.round(hw * 0.14), y - Math.round(hh * 0.34), Math.round(hw * 0.28), 3, mid('#366927'));
      // Layered golden-amber tiered woodland beehive
      drawOutlinedRect(ctx, x - Math.round(hw * 0.46), y - Math.round(hh * 0.68), Math.round(hw * 0.92), Math.round(hh * 0.38), dark('#9a4408'));
      drawOutlinedRect(ctx, x - Math.round(hw * 0.54), y - Math.round(hh * 0.78), Math.round(hw * 1.08), Math.round(hh * 0.26), mid('#d97706'));
      drawOutlinedRect(ctx, x - Math.round(hw * 0.42), y - Math.round(hh * 0.92), Math.round(hw * 0.84), Math.round(hh * 0.22), hi('#f59e0b'));
      drawOutlinedRect(ctx, x - Math.round(hw * 0.24), y - hh, Math.round(hw * 0.48), Math.round(hh * 0.14), hi('#fbbf24'));
      // Sunlit honeycomb cell highlights & mossy crown fleck
      pxRect(ctx, x - Math.round(hw * 0.36), y - Math.round(hh * 0.89), Math.round(hw * 0.32), 3, hi('#fef08a'));
      pxRect(ctx, x - Math.round(hw * 0.44), y - Math.round(hh * 0.75), Math.round(hw * 0.28), 3, hi('#fde047'));
      pxRect(ctx, x + Math.round(hw * 0.06), y - hh - 2, Math.round(hw * 0.24), 4, hi('#4d8a2f'));
      // Dark hive entrance with glistening dripping honey
      pxRect(ctx, x - 4, y - Math.round(hh * 0.62), 8, 7, OUTLINE);
      pxRect(ctx, x - 2, y - Math.round(hh * 0.60), 4, 4, '#291507');
      pxRect(ctx, x - 1, y - Math.round(hh * 0.55), 3, 7, hi('#fbbf24'));
      pxRect(ctx, x, y - Math.round(hh * 0.47), 2, 3, hi('#fef08a'));
      // Two tiny animated buzzing woodland bees orbiting the hive
      if (!flash) {
        const b1a = time * 4.2 + hSeed * 0.3;
        const b2a = -time * 3.5 + hSeed * 0.7 + 2.1;
        const b1x = Math.round(x + Math.cos(b1a) * (hw * 0.62));
        const b1y = Math.round(y - hh * 0.78 + Math.sin(b1a * 2) * 5);
        const b2x = Math.round(x + Math.cos(b2a) * (hw * 0.52));
        const b2y = Math.round(y - hh * 0.56 + Math.sin(b2a * 2) * 4);
        pxRect(ctx, b1x - 1, b1y - 1, 4, 3, OUTLINE);
        pxRect(ctx, b1x, b1y, 2, 1, '#facc15');
        pxRect(ctx, b2x - 1, b2y - 1, 4, 3, OUTLINE);
        pxRect(ctx, b2x, b2y, 2, 1, '#fde047');
      }
      drawDamageCracks(ctx, x - Math.round(hw * 0.42), y - hh + 4, Math.round(hw * 0.84), Math.round(hh * 0.56), dmgRatio);
      break;
    }

    case 'mire_totem': {
      const tw = Math.max(14, Math.round(bw * 0.38));
      const th = targetH;
      const htw = Math.round(tw * 0.5);
      // Carved bog-wood post
      drawOutlinedRect(ctx, x - htw - 3, y - 8, tw + 6, 8, dark('#2b2619'));
      drawOutlinedRect(ctx, x - htw, y - th, tw, th - 6, mid('#5c4f33'));
      pxRect(ctx, x - htw + 1, y - th + 2, Math.max(3, Math.round(tw * 0.36)), th - 10, hi('#7a6a46'));
      // Crossbar with hanging fungal fetishes
      drawOutlinedRect(ctx, x - Math.round(bw * 0.45), y - Math.round(th * 0.72), Math.round(bw * 0.9), 5, dark('#3d3522'));
      pxRect(ctx, x - Math.round(bw * 0.38), y - Math.round(th * 0.66), 4, 7, '#84cc16');
      pxRect(ctx, x + Math.round(bw * 0.28), y - Math.round(th * 0.66), 4, 7, '#84cc16');
      // Skull fetish at crown
      drawOutlinedRect(ctx, x - 6, y - th - 6, 12, 11, '#d6d3c9');
      pxRect(ctx, x - 4, y - th - 2, 3, 3, OUTLINE);
      pxRect(ctx, x + 1, y - th - 2, 3, 3, OUTLINE);
      // Glowing mire-spore eye flecks
      const pulse = 0.65 + 0.35 * Math.sin(time * 3.6 + (obs.x || 0));
      const prevA = ctx.globalAlpha;
      ctx.globalAlpha = prevA * pulse;
      pxRect(ctx, x - 3, y - th - 1, 2, 2, '#a3e635');
      pxRect(ctx, x + 2, y - th - 1, 2, 2, '#a3e635');
      ctx.globalAlpha = prevA;
      drawDamageCracks(ctx, x - htw, y - th, tw, th - 8, dmgRatio);
      break;
    }

    case 'rock': {
      // Stepped irregular boulder with underside shadow & moss/lichen specks
      const rw = Math.max(26, bw);
      const rh = Math.max(24, targetH);
      const hrw = Math.round(rw * 0.5);
      drawOutlinedRect(ctx, x - hrw, y - Math.round(rh * 0.65), rw, Math.round(rh * 0.65), dark(pal.stoneDark));
      pxRect(ctx, x - hrw + 3, y - Math.round(rh * 0.90), rw - 6, Math.round(rh * 0.65), mid(pal.stoneMid));
      pxRect(ctx, x - hrw + 6, y - rh, Math.round(rw * 0.55), Math.round(rh * 0.42), hi(pal.stoneHi));
      pxRect(ctx, x + Math.round(hrw * 0.35), y - Math.round(rh * 0.55), Math.round(rw * 0.25), Math.round(rh * 0.44), dark(pal.stoneDeep));
      pxRect(ctx, x - Math.round(hrw * 0.5), y - Math.round(rh * 0.78), 6, 3, pal.foliageDark);
      pxRect(ctx, x + Math.round(hrw * 0.2), y - Math.round(rh * 0.66), 5, 3, pal.foliageMid);
      drawDamageCracks(ctx, x - hrw + 3, y - Math.round(rh * 0.85), rw - 6, Math.round(rh * 0.7), dmgRatio);
      break;
    }

    default: {
      // Generic outlined stone block fallback
      drawOutlinedRect(ctx, x - bw / 2, y - bh, bw, bh, mid(pal.stoneMid));
      pxRect(ctx, x - bw / 2 + 1, y - bh + 1, bw - 2, 5, hi(pal.stoneHi));
      pxRect(ctx, x + bw / 2 - 4, y - bh + 6, 3, bh - 7, dark(pal.stoneDark));
      drawDamageCracks(ctx, x - bw / 2, y - bh, bw, bh, dmgRatio);
      break;
    }
  }

  ctx.restore();
}

/**
 * Renders a corrupted monster den mound with bone spikes and pulsing abyssal fissures.
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {object} den
 * @param {number} sx
 * @param {number} sy
 * @param {number} time
 */
export function drawDenVisual(ctx, den, sx, sy, time = 0) {
  ctx.save();
  ctx.imageSmoothingEnabled = false;

  const x = Math.round(sx);
  const y = Math.round(sy);
  const s = (v) => Math.round(v * RENDER_SCALE);
  const pulse = 0.7 + 0.3 * Math.sin(time * 3.8 + (den?.x || 0));

  // Ground blight ring
  ctx.fillStyle = `rgba(88, 28, 135, ${0.32 * pulse})`;
  ctx.beginPath();
  ctx.ellipse(x, y + s(2), s(24), s(12), 0, 0, Math.PI * 2);
  ctx.fill();

  // Earthen mound base
  drawOutlinedRect(ctx, x - s(16), y - s(10), s(32), s(12), '#3b2c38');
  pxRect(ctx, x - s(13), y - s(14), s(26), s(8), '#4f3b4b');
  pxRect(ctx, x - s(9), y - s(16), s(18), s(4), '#664d61');

  // Dark burrow mouth
  pxRect(ctx, x - s(7), y - s(9), s(14), s(8), '#0b0812');
  pxRect(ctx, x - s(5), y - s(7), s(10), s(4), '#241038');

  // Pulsing corruption fissures
  ctx.fillStyle = `rgba(192, 132, 252, ${0.85 * pulse})`;
  ctx.fillRect(x - s(11), y - s(5), s(4), s(2));
  ctx.fillRect(x + s(7), y - s(6), s(4), s(2));
  ctx.fillRect(x - s(2), y - s(13), s(4), s(3));

  // Bone spikes framing the burrow
  drawOutlinedRect(ctx, x - s(13), y - s(19), s(3), s(9), '#d6cfc2');
  drawOutlinedRect(ctx, x + s(10), y - s(19), s(3), s(9), '#bfb7a6');
  drawOutlinedRect(ctx, x - s(8), y - s(22), s(3), s(8), '#ebe5d8');
  drawOutlinedRect(ctx, x + s(5), y - s(22), s(3), s(8), '#d6cfc2');

  ctx.restore();
}

/**
 * Renders either the active Boss Altar (tall obsidian obelisk + floating crimson crystal)
 * or a subtle weathered rune-stone ring marker for inactive candidate boss spots.
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {object} spot
 * @param {number} sx
 * @param {number} sy
 * @param {number} time
 */
export function drawBossShrineVisual(ctx, spot, sx, sy, time = 0) {
  ctx.save();
  ctx.imageSmoothingEnabled = false;

  const x = Math.round(sx);
  const y = Math.round(sy);
  const s = (v) => Math.round(v * RENDER_SCALE);
  const isAnchor = Boolean(spot?.isAnchor || spot?.spriteKey === 'boss_altar_distinct');

  if (!isAnchor) {
    // Subtle weathered rune-stone ring marker (environmental detail, not a debug circle)
    ctx.fillStyle = 'rgba(15, 18, 24, 0.35)';
    ctx.beginPath();
    ctx.ellipse(x, y + 1, s(18), s(9), 0, 0, Math.PI * 2);
    ctx.fill();

    const stones = [
      [-14, 0],
      [12, 0],
      [-7, -6],
      [6, -6],
      [-6, 5],
      [5, 5],
    ];
    for (const [ox, oy] of stones) {
      drawOutlinedRect(ctx, x + s(ox), y + s(oy), s(4), s(3), '#6b7280');
      pxRect(ctx, x + s(ox), y + s(oy), s(2), Math.max(1, s(1)), '#9ca3af');
    }
    ctx.restore();
    return;
  }

  const pulse = 0.72 + 0.28 * Math.sin(time * 4.2 + (spot?.x || 0));

  // Ritual rune ring on ground
  ctx.strokeStyle = `rgba(239, 68, 68, ${0.45 * pulse})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(x, y + s(2), s(28), s(14), 0, 0, Math.PI * 2);
  ctx.stroke();

  // Stepped obsidian dais
  drawOutlinedRect(ctx, x - s(20), y - s(6), s(40), s(8), '#1e1b24');
  pxRect(ctx, x - s(18), y - s(7), s(36), s(3), '#383242');
  drawOutlinedRect(ctx, x - s(14), y - s(12), s(28), s(6), '#2a2533');
  pxRect(ctx, x - s(12), y - s(12), s(24), s(2), '#4a4259');

  // Tall obsidian obelisk
  drawOutlinedRect(ctx, x - s(8), y - s(44), s(16), s(32), '#1c1924');
  pxRect(ctx, x - s(7), y - s(43), s(5), s(30), '#363045');
  pxRect(ctx, x + s(4), y - s(43), s(3), s(30), '#120f17');
  // Pointed apex
  drawOutlinedRect(ctx, x - s(5), y - s(50), s(10), s(6), '#2a2533');
  pxRect(ctx, x - s(2), y - s(53), s(4), s(3), '#4a4259');

  // Glowing crimson rune sigil
  ctx.fillStyle = `rgba(239, 68, 68, ${0.9 * pulse})`;
  ctx.fillRect(x - s(3), y - s(34), s(6), s(14));
  pxRect(ctx, x - s(1), y - s(31), s(2), s(8), '#fca5a5');

  // Floating pulsing crown crystal
  const hover = Math.round(Math.sin(time * 3.5) * s(3));
  drawOutlinedRect(ctx, x - s(4), y - s(64) + hover, s(8), s(9), '#dc2626');
  pxRect(ctx, x - s(2), y - s(63) + hover, s(3), s(6), '#f87171');
  pxRect(ctx, x - s(1), y - s(62) + hover, s(2), s(3), '#fef2f2');

  ctx.restore();
}

const PORTAL_MOOD_THEMES = {
  hub: { outer: '#fbbf24', ring: '#38bdf8', core: '#fef08a', glowRgb: '56, 189, 248' },
  meadow: { outer: '#4ade80', ring: '#22d3ee', core: '#ecfccb', glowRgb: '74, 222, 128' },
  wilds: { outer: '#34d399', ring: '#2dd4bf', core: '#d1fae5', glowRgb: '52, 211, 153' },
  ruins: { outer: '#a78bfa', ring: '#38bdf8', core: '#ede9fe', glowRgb: '167, 139, 250' },
  cavern: { outer: '#60a5fa', ring: '#22d3ee', core: '#dbeafe', glowRgb: '96, 165, 250' },
  mire: { outer: '#a3e635', ring: '#4ade80', core: '#ecfccb', glowRgb: '163, 230, 53' },
  twilight: { outer: '#c084fc', ring: '#f472b6', core: '#fae8ff', glowRgb: '192, 132, 252' },
  hell: { outer: '#f87171', ring: '#fb923c', core: '#fef2f2', glowRgb: '248, 113, 113' },
  endless: { outer: '#e879f9', ring: '#fb7185', core: '#fdf4ff', glowRgb: '232, 121, 249' },
};

const TARGET_ZONE_GEM_ACCENT = {
  sunlit_meadows: '#4ade80',
  whispering_wilds: '#34d399',
  sunken_ruins: '#a78bfa',
  hellforge_depths: '#f87171',
  prontera_hub: '#fbbf24',
};

/**
 * Renders an RO/D2-style pixel-art warp portal landmark at an EdgeExit.
 * Supports layered rendering ('pad' | 'pillars' | 'full') for Y-sorting.
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {object} ex
 * @param {number} sx
 * @param {number} sy
 * @param {number} time
 * @param {'full'|'pad'|'pillars'} layer
 */
export function drawEdgePortalVisual(ctx, ex, sx, sy, time = 0, layer = 'full') {
  ctx.save();
  ctx.imageSmoothingEnabled = false;

  const x = Math.round(sx);
  const y = Math.round(sy);
  const s = (v) => Math.round(v * RENDER_SCALE);
  const theme = PORTAL_MOOD_THEMES[ex?.mood] || PORTAL_MOOD_THEMES.hub;
  const gemColor = TARGET_ZONE_GEM_ACCENT[ex?.targetZoneId]
    || (String(ex?.targetZoneId || '').startsWith('endless') ? '#e879f9' : theme.outer);
  const pulse = 0.72 + 0.28 * Math.sin(time * 4.4 + (ex?.x || 0) * 0.2 + (ex?.y || 0) * 0.2);

  if (layer === 'full' || layer === 'pad') {
    // Ground ambient shadow & aura
    ctx.fillStyle = `rgba(${theme.glowRgb}, ${0.22 * pulse})`;
    ctx.beginPath();
    ctx.ellipse(x, y + s(2), s(28), s(14), 0, 0, Math.PI * 2);
    ctx.fill();

    // Stepped stone rune plinth (2-tier pixel pad)
    drawOutlinedRect(ctx, x - s(22), y - s(6), s(44), s(12), '#334155');
    pxRect(ctx, x - s(20), y - s(6), s(40), s(3), '#64748b');
    pxRect(ctx, x - s(20), y + s(3), s(40), s(2), '#1e293b');

    drawOutlinedRect(ctx, x - s(16), y - s(8), s(32), s(9), '#475569');
    pxRect(ctx, x - s(14), y - s(8), s(28), s(3), '#94a3b8');

    // Corner rune notches on pad
    pxRect(ctx, x - s(19), y - s(4), s(2), s(2), gemColor);
    pxRect(ctx, x + s(17), y - s(4), s(2), s(2), gemColor);
    pxRect(ctx, x - s(19), y + s(1), s(2), s(2), theme.outer);
    pxRect(ctx, x + s(17), y + s(1), s(2), s(2), theme.outer);

    // Swirling RO-style mana ring on plinth
    ctx.strokeStyle = theme.ring;
    ctx.lineWidth = Math.max(1, s(1.5));
    ctx.beginPath();
    ctx.ellipse(x, y - s(3), s(13), s(6), 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = theme.outer;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(x, y - s(3), s(9), s(4), 0, 0, Math.PI * 2);
    ctx.stroke();

    // Orbiting pixel runes around the warp ring
    for (let i = 0; i < 6; i++) {
      const a = time * 2.6 + (i / 6) * Math.PI * 2;
      const rx = Math.round(x + Math.cos(a) * s(12));
      const ry = Math.round(y - s(3) + Math.sin(a) * s(5));
      pxRect(ctx, rx - 1, ry - 1, s(2), s(2), i % 2 === 0 ? theme.core : gemColor);
    }
  }

  if (layer === 'full' || layer === 'pillars') {
    const dir = String(ex?.direction || 'N').toUpperCase();
    const isEastWest = dir === 'E' || dir === 'W';
    const leftX = isEastWest ? x - s(15) : x - s(18);
    const leftY = isEastWest ? y - s(3) : y;
    const rightX = isEastWest ? x + s(15) : x + s(18);
    const rightY = isEastWest ? y + s(3) : y;

    // Swirling vertical RO warp column rising from center
    ctx.fillStyle = `rgba(${theme.glowRgb}, ${0.24 * pulse})`;
    ctx.fillRect(x - s(8), y - s(36), s(16), s(33));
    ctx.fillStyle = `rgba(${theme.glowRgb}, ${0.42 * pulse})`;
    ctx.fillRect(x - s(4), y - s(34), s(8), s(31));
    pxRect(ctx, x - s(1), y - s(31), s(2), s(27), theme.core);

    // Rising pixel warp motes
    for (let i = 0; i < 5; i++) {
      const rise = ((time * 26 + i * 7.5) % 30);
      const sway = Math.sin(time * 4.5 + i * 1.7) * s(5);
      const mx = Math.round(x + sway);
      const my = Math.round(y - s(4) - s(rise));
      pxRect(ctx, mx - 1, my, s(2), s(2), i % 2 === 0 ? theme.core : theme.ring);
    }

    // Flanking stone warp pillars with glowing runes & brazier/crystal caps
    const drawWarpPillar = (px, py) => {
      drawOutlinedRect(ctx, px - s(4), py - s(30), s(8), s(28), '#475569');
      pxRect(ctx, px - s(3), py - s(29), s(3), s(26), '#94a3b8');
      pxRect(ctx, px + s(1), py - s(29), s(2), s(26), '#1e293b');
      // Base plinth
      drawOutlinedRect(ctx, px - s(5), py - s(5), s(10), s(5), '#334155');
      // Carved glowing rune strip
      pxRect(ctx, px - s(1), py - s(23), s(2), s(11), theme.ring);
      pxRect(ctx, px - s(1), py - s(20), s(2), s(3), theme.core);
      // Pillar cap + glowing destination gem
      drawOutlinedRect(ctx, px - s(5), py - s(33), s(10), s(4), '#64748b');
      const flameBob = Math.round(Math.sin(time * 6 + px) * s(1));
      drawOutlinedRect(ctx, px - s(2), py - s(39) + flameBob, s(4), s(5), gemColor);
      pxRect(ctx, px - s(1), py - s(38) + flameBob, s(2), s(2), '#ffffff');
    };

    drawWarpPillar(leftX, leftY);
    drawWarpPillar(rightX, rightY);
  }

  ctx.restore();
}
