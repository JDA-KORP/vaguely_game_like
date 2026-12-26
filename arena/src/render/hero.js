/**
 * Reference-Guided Ragnarok Online × Diablo III 3/4 Isometric Hero Rig Renderer
 *
 * Pure render-layer module (browser/Canvas only). Keeps core/ and data/ free
 * of browser/Canvas globals while preserving all 7-slot equipment attachments,
 * crisp integer pixel scaling (imageSmoothingEnabled = false), multi-tone
 * shading ramps, grounded contact shadows, and non-wobbly state animations.
 */

import { RENDER_SCALE } from './renderScale.js';
import { RARITIES } from '../gear.js';
import { ITEM_ICON_PALETTES, resolveItemIconKey } from './items.js';
import {
  HERO_STRIP_FRAMES,
  HERO_STRIP_FRAME_INDEX,
  resolveStripFrameFromState,
} from '../core/heroAnim.js';
import {
  renderEntityRig,
  drawProceduralCharacter,
  drawProceduralHeroThumb,
  invalidateEntityRigCache,
} from './character_rig.js';

export const HERO_RENDER_SCALE = RENDER_SCALE; // 1.625
export const HERO_SPRITE_BASE_PX = Math.round(32 * HERO_RENDER_SCALE); // 52px
export {
  HERO_STRIP_FRAMES,
  HERO_STRIP_FRAME_INDEX,
  renderEntityRig,
  drawProceduralCharacter,
  invalidateEntityRigCache,
};

/**
 * Modular visual feature switches for selectable hero rendering.
 * `useProceduralRig128` enables the 128x160 Uint32Array procedural rig + live
 * paperdoll gear sync while preserving the sprite toggle cleanly.
 */
export const HERO_VISUAL_CONFIG = Object.seal({
  useProceduralRig128: true,
  useReferenceSprites: true,
  dynamicGearLayering: false,
});

const HERO_REF_SPRITE_URLS = Object.seal({
  warrior: new URL('../../assets/sprites/heroes/warrior_strip6.png', import.meta.url).href,
  paladin: new URL('../../assets/sprites/heroes/paladin_strip6.png', import.meta.url).href,
  cleric: new URL('../../assets/sprites/heroes/cleric_strip6.png', import.meta.url).href,
  witch: new URL('../../assets/sprites/heroes/witch_strip6.png', import.meta.url).href,
  ranger: new URL('../../assets/sprites/heroes/ranger_strip6.png', import.meta.url).href,
  assassin: new URL('../../assets/sprites/heroes/assassin_strip6.png', import.meta.url).href,
  necromancer: new URL('../../assets/sprites/heroes/necromancer_strip6.png', import.meta.url).href,
});

const WEAPON_SPRITE_URLS = Object.freeze({
  dagger_crimson: new URL('../../assets/sprites/weapons/dagger_crimson.png', import.meta.url).href,
  dagger_venom: new URL('../../assets/sprites/weapons/dagger_venom.png', import.meta.url).href,
  sword_broadsword: new URL('../../assets/sprites/weapons/sword_broadsword.png', import.meta.url).href,
  axe_handaxe: new URL('../../assets/sprites/weapons/axe_handaxe.png', import.meta.url).href,
  shield_buckler: new URL('../../assets/sprites/weapons/shield_buckler.png', import.meta.url).href,
  helm_iron: new URL('../../assets/sprites/weapons/helm_iron.png', import.meta.url).href,
});

const GEAR_SPRITE_META = Object.freeze({
  dagger_crimson: { gx: 0.20, gy: 0.80, scale: 0.92 },
  dagger_venom: { gx: 0.20, gy: 0.80, scale: 0.92 },
  sword_broadsword: { gx: 0.22, gy: 0.78, scale: 1.0 },
  axe_handaxe: { gx: 0.24, gy: 0.78, scale: 0.98 },
  shield_buckler: { gx: 0.50, gy: 0.50, scale: 0.92, isShield: true },
  helm_iron: { gx: 0.50, gy: 0.55, scale: 0.88, isHelm: true },
});

const GEAR_VARIANT_TINTS = Object.freeze({
  pyro: 'rgba(249, 115, 22, 0.28)',
  cryo: 'rgba(56, 189, 248, 0.28)',
  venom: 'rgba(34, 197, 94, 0.26)',
  arcane: 'rgba(168, 85, 247, 0.28)',
  holy: 'rgba(250, 204, 21, 0.26)',
  rare: 'rgba(245, 197, 66, 0.16)',
  magic: 'rgba(76, 194, 255, 0.14)',
  scanned: 'rgba(192, 132, 252, 0.20)',
});

function resolveEquippedGearSpriteKey(item, slot, classId) {
  const subtype = item?.subtype || '';
  const spriteKey = item?.spriteKey || '';
  if (slot === 'Helmet') return 'helm_iron';
  if (slot === 'MainHand') {
    if (subtype === '1H Axe' || spriteKey === 'gear_axe') return 'axe_handaxe';
    if (subtype === 'Dagger' || spriteKey === 'gear_dagger') return 'dagger_crimson';
    return 'sword_broadsword';
  }
  if (slot === 'OffHand') {
    if (subtype === 'Shield' || subtype === 'Aegis' || spriteKey === 'gear_shield') return 'shield_buckler';
    if (subtype === '1H Axe' || spriteKey === 'gear_axe') return 'axe_handaxe';
    if (subtype === '1H Sword' || spriteKey === 'relic_blade') return 'sword_broadsword';
    if (subtype === 'Dagger' || spriteKey === 'gear_dagger') return 'dagger_venom';
    return classId === 'assassin' ? 'dagger_venom' : 'shield_buckler';
  }
  return null;
}

function getTintedGearCanvas(entry, item) {
  if (!entry || !item || typeof document === 'undefined') return null;
  const tintKey =
    item.variant && item.variant !== 'base' && GEAR_VARIANT_TINTS[item.variant]
      ? item.variant
      : item.rarity && GEAR_VARIANT_TINTS[item.rarity]
        ? item.rarity
        : null;
  if (!tintKey) return null;
  if (!entry.tintedCanvases) entry.tintedCanvases = new Map();
  let cached = entry.tintedCanvases.get(tintKey);
  if (cached) return cached;

  const img = entry.img;
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  if (!w || !h) return null;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const tctx = c.getContext('2d');
  if (!tctx) return null;
  tctx.imageSmoothingEnabled = false;
  tctx.drawImage(img, 0, 0);
  tctx.globalCompositeOperation = 'source-atop';
  tctx.fillStyle = GEAR_VARIANT_TINTS[tintKey];
  tctx.fillRect(0, 0, w, h);
  entry.tintedCanvases.set(tintKey, c);
  return c;
}

const weaponSpriteCache = new Map();

function getLoadedWeaponSprite(key) {
  if (!key || typeof Image === 'undefined') return null;
  const url = WEAPON_SPRITE_URLS[key];
  if (!url) return null;
  let entry = weaponSpriteCache.get(key);
  if (!entry) {
    const img = new Image();
    entry = { img, loaded: false, failed: false, flashCanvas: null, tintedCanvases: new Map() };
    weaponSpriteCache.set(key, entry);
    img.onload = () => {
      entry.loaded = true;
      entry.flashCanvas = buildWhiteFlashCanvas(img);
    };
    img.onerror = () => {
      entry.failed = true;
    };
    img.src = url;
  }
  return entry.loaded && !entry.failed && entry.img.naturalWidth > 0 ? entry : null;
}

const HERO_REF_SPECS = {
  warrior: {
    footFracX: 0.5,
    baseFlip: true,
    frames: 6,
    bodyHeightFrac: 0.875,
    shadowWidthFrac: 0.35,
    archetype: 'melee',
    vfx: { outline: '#090a10', deep: '#c2410c', mid: '#f97316', bright: '#fde047' },
    handAnchors: [
      // 0: idle
      { main: { fx: 0.29, fy: 0.49, rot: -1.35 }, off: { fx: 0.68, fy: 0.56, rot: 0, behind: false } },
      // 1: walk_a
      { main: { fx: 0.27, fy: 0.49, rot: -1.25 }, off: { fx: 0.71, fy: 0.54, rot: 0, behind: false } },
      // 2: walk_b
      { main: { fx: 0.31, fy: 0.45, rot: -1.10 }, off: { fx: 0.66, fy: 0.49, rot: 0, behind: false } },
      // 3: windup
      { main: { fx: 0.29, fy: 0.23, rot: -0.35 }, off: { fx: 0.65, fy: 0.45, rot: 0, behind: false } },
      // 4: action
      { main: { fx: 0.14, fy: 0.57, rot: -2.25 }, off: { fx: 0.77, fy: 0.37, rot: 0, behind: false } },
      // 5: hit
      { main: { fx: 0.26, fy: 0.35, rot: -1.15 }, off: { fx: 0.55, fy: 0.45, rot: 0, behind: false } },
    ],
    headAnchors: [
      { fx: 0.480, fy: 0.148, rot: 0 },
      { fx: 0.485, fy: 0.148, rot: 0 },
      { fx: 0.465, fy: 0.148, rot: 0 },
      { fx: 0.485, fy: 0.155, rot: 0 },
      { fx: 0.355, fy: 0.175, rot: -0.10 },
      { fx: 0.595, fy: 0.150, rot: 0.08 },
    ],
  },
  paladin: {
    footFracX: 0.5,
    baseFlip: false,
    frames: 6,
    bodyHeightFrac: 0.875,
    shadowWidthFrac: 0.35,
    archetype: 'melee',
    vfx: { outline: '#090a10', deep: '#b45309', mid: '#facc15', bright: '#fef9c3' },
  },
  cleric: {
    footFracX: 0.5,
    baseFlip: false,
    frames: 6,
    bodyHeightFrac: 0.875,
    shadowWidthFrac: 0.33,
    archetype: 'caster',
    vfx: { outline: '#090a10', deep: '#d97706', mid: '#fde047', bright: '#ffffff' },
  },
  witch: {
    footFracX: 0.5,
    baseFlip: false,
    frames: 6,
    bodyHeightFrac: 0.875,
    shadowWidthFrac: 0.34,
    archetype: 'caster',
    vfx: { outline: '#090a10', deep: '#6b21a8', mid: '#c084fc', bright: '#f5d0fe' },
  },
  ranger: {
    footFracX: 0.5,
    baseFlip: false,
    frames: 6,
    bodyHeightFrac: 0.875,
    shadowWidthFrac: 0.35,
    archetype: 'ranged',
    vfx: { outline: '#090a10', deep: '#15803d', mid: '#4ade80', bright: '#bef264' },
  },
  assassin: {
    footFracX: 0.5,
    baseFlip: true,
    frames: 6,
    bodyHeightFrac: 0.875,
    shadowWidthFrac: 0.35,
    archetype: 'melee',
    vfx: { outline: '#090a10', deep: '#9d174d', mid: '#e879f9', bright: '#84cc16' },
    handAnchors: [
      // 0: idle
      { main: { fx: 0.278, fy: 0.457, rot: -1.45 }, off: { fx: 0.664, fy: 0.536, rot: 1.75 } },
      // 1: walk_a
      { main: { fx: 0.297, fy: 0.503, rot: -1.35 }, off: { fx: 0.660, fy: 0.554, rot: 1.75 } },
      // 2: walk_b
      { main: { fx: 0.297, fy: 0.503, rot: -1.35 }, off: { fx: 0.660, fy: 0.554, rot: 1.75 } },
      // 3: windup
      { main: { fx: 0.230, fy: 0.300, rot: -0.50 }, off: { fx: 0.702, fy: 0.536, rot: 1.80 } },
      // 4: action
      { main: { fx: 0.267, fy: 0.296, rot: -2.20 }, off: { fx: 0.650, fy: 0.430, rot: 1.90 } },
      // 5: hit
      { main: { fx: 0.370, fy: 0.280, rot: -1.10 }, off: { fx: 0.330, fy: 0.410, rot: -1.90 } },
    ],
    headAnchors: [
      { fx: 0.475, fy: 0.155, rot: 0 },
      { fx: 0.475, fy: 0.155, rot: 0 },
      { fx: 0.475, fy: 0.155, rot: 0 },
      { fx: 0.465, fy: 0.155, rot: 0 },
      { fx: 0.475, fy: 0.155, rot: 0 },
      { fx: 0.565, fy: 0.155, rot: 0.08 },
    ],
  },
  necromancer: {
    footFracX: 0.5,
    baseFlip: false,
    frames: 6,
    bodyHeightFrac: 0.875,
    shadowWidthFrac: 0.33,
    archetype: 'caster',
    vfx: { outline: '#090a10', deep: '#0f766e', mid: '#2dd4bf', bright: '#ccfbf1' },
  },
};

const heroRefSpriteCache = new Map();
const pendingHeroThumbDraws = new Map();
let heroRefWarmed = false;

/**
 * Registers or overrides a 1-frame base or 6-frame horizontal strip asset for a class.
 * Strip frame order follows HERO_STRIP_FRAMES: idle, walk_a, walk_b, windup, action, hit.
 */
export function registerHeroStripSprite(classId, url, specOverrides = {}) {
  const id = classId === 'hero' ? 'warrior' : classId;
  if (!id || !url) return;
  HERO_REF_SPRITE_URLS[id] = url;
  HERO_REF_SPECS[id] = {
    ...(HERO_REF_SPECS[id] || HERO_REF_SPECS.warrior),
    frames: 6,
    ...specOverrides,
  };
  heroRefSpriteCache.delete(id);
}

function buildWhiteFlashCanvas(img) {
  if (typeof document === 'undefined') return null;
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  if (!w || !h) return null;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const fctx = c.getContext('2d');
  if (!fctx) return null;
  fctx.imageSmoothingEnabled = false;
  fctx.drawImage(img, 0, 0);
  fctx.globalCompositeOperation = 'source-in';
  fctx.fillStyle = '#ffffff';
  fctx.fillRect(0, 0, w, h);
  return c;
}

function getLoadedHeroRefSprite(classId) {
  const id = classId === 'hero' ? 'warrior' : classId;
  if (!id || typeof Image === 'undefined') return null;
  const url = HERO_REF_SPRITE_URLS[id];
  if (!url) return null;

  let entry = heroRefSpriteCache.get(id);
  if (!entry) {
    const img = new Image();
    entry = { img, loaded: false, failed: false, flashCanvas: null };
    heroRefSpriteCache.set(id, entry);
    img.onload = () => {
      entry.loaded = true;
      entry.flashCanvas = buildWhiteFlashCanvas(img);
      const callbacks = pendingHeroThumbDraws.get(id);
      if (callbacks) {
        pendingHeroThumbDraws.delete(id);
        for (const fn of callbacks) {
          try {
            fn();
          } catch (_) {
            /* ignore thumbnail redraw failure */
          }
        }
      }
    };
    img.onerror = () => {
      entry.failed = true;
      pendingHeroThumbDraws.delete(id);
    };
    img.src = url;
  }

  return entry.loaded && !entry.failed && entry.img.naturalWidth > 0 ? entry : null;
}

function resolveSpriteFrameLayout(entry, spec) {
  const img = entry.img;
  const specFrames = spec?.frames && spec.frames > 1 ? spec.frames : 1;
  const inferredFrames =
    specFrames > 1
      ? specFrames
      : img.naturalWidth >= img.naturalHeight * 4
        ? HERO_STRIP_FRAMES.length
        : 1;
  const frameW = Math.max(1, Math.floor(img.naturalWidth / inferredFrames));
  const frameH = Math.max(1, img.naturalHeight);
  return { frameCount: inferredFrames, frameW, frameH };
}

function warmHeroRefSprites() {
  if (heroRefWarmed || typeof Image === 'undefined') return;
  heroRefWarmed = true;
  for (const key of Object.keys(HERO_REF_SPRITE_URLS)) {
    getLoadedHeroRefSprite(key);
  }
}

function queueHeroThumbCallback(classId, fn) {
  const id = classId === 'hero' ? 'warrior' : classId;
  if (!id || !HERO_REF_SPRITE_URLS[id]) return;
  const entry = heroRefSpriteCache.get(id);
  if (entry && (entry.loaded || entry.failed)) return;
  let list = pendingHeroThumbDraws.get(id);
  if (!list) {
    list = [];
    pendingHeroThumbDraws.set(id, list);
  }
  list.push(fn);
}

const OUTLINE = '#090a10';

const STEEL_RAMP = Object.freeze({
  outline: OUTLINE,
  deep: '#2c3547',
  shadow: '#4c5b75',
  mid: '#7d8fa8',
  highlight: '#b9c9de',
  gleam: '#eef6ff',
});

const EMBER_RAMP = Object.freeze({
  outline: '#240905',
  deep: '#7c2d12',
  shadow: '#c2410c',
  mid: '#f97316',
  highlight: '#fde047',
  gleam: '#ffffff',
});

const PURPLE_GREAVE_RAMP = Object.freeze({
  outline: '#160828',
  deep: '#3b0764',
  shadow: '#6b21a8',
  mid: '#9333ea',
  highlight: '#c084fc',
  gleam: '#f3e8ff',
});

const GOLD_RAMP = Object.freeze({
  outline: '#291808',
  deep: '#78350f',
  shadow: '#b45309',
  mid: '#eab308',
  highlight: '#fde047',
  gleam: '#fef9c3',
});

const heroPartRigCache = new Map();
const equippedGearPartCache = new Map();
let flashScratchCanvas = null;

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function getFlashScratchCanvas(w, h) {
  if (!flashScratchCanvas) {
    flashScratchCanvas = document.createElement('canvas');
  }
  if (flashScratchCanvas.width < w) flashScratchCanvas.width = w;
  if (flashScratchCanvas.height < h) flashScratchCanvas.height = h;
  return flashScratchCanvas;
}

function addCrispOutline(canvas) {
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingEnabled = false;
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  const copy = new Uint8ClampedArray(d);

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      if (copy[idx + 3] > 0) continue;

      let nearOpaque = false;
      for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx >= 0 && nx < w && ny >= 0 && ny < h) {
          if (copy[(ny * w + nx) * 4 + 3] > 0) {
            nearOpaque = true;
            break;
          }
        }
      }
      if (nearOpaque) {
        d[idx] = 9;
        d[idx + 1] = 10;
        d[idx + 2] = 16;
        d[idx + 3] = 255;
      }
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

function makePartCanvas(w, h, drawFn) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingEnabled = false;
  const px = (x, y, pw, ph, col) => {
    ctx.fillStyle = col;
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(pw), Math.round(ph));
  };
  drawFn(px);
  return addCrispOutline(c);
}

const CLASS_STYLES = Object.freeze({
  warrior: {
    cloak: { deep: '#450a16', shadow: '#7f1d2f', mid: '#b92b45', highlight: '#e11d48' },
    tabard: { deep: '#5e1120', mid: '#9f1d35', highlight: '#dc2626' },
    armor: STEEL_RAMP,
    beltBuckle: '#38bdf8',
    eye: '#38bdf8',
    skin: '#f1c29b',
    skinShadow: '#c78d64',
    hair: '#3f2e21',
  },
  paladin: {
    cloak: { deep: '#172554', shadow: '#1e3a8a', mid: '#2563eb', highlight: '#60a5fa' },
    tabard: { deep: '#1e3a8a', mid: '#2563eb', highlight: '#fbbf24' },
    armor: { outline: OUTLINE, deep: '#334155', shadow: '#64748b', mid: '#cbd5e1', highlight: '#f8fafc', gleam: '#ffffff' },
    beltBuckle: '#fbbf24',
    eye: '#fde047',
    skin: '#f1c29b',
    skinShadow: '#c78d64',
    hair: '#d97706',
  },
  ranger: {
    cloak: { deep: '#0f291a', shadow: '#14532d', mid: '#15803d', highlight: '#4ade80' },
    tabard: { deep: '#3b2010', mid: '#6e472b', highlight: '#a16207' },
    armor: { outline: OUTLINE, deep: '#29170c', shadow: '#5c3419', mid: '#8b5228', highlight: '#c98a55', gleam: '#fde68a' },
    beltBuckle: '#f5c542',
    eye: '#18181b',
    skin: '#f1c29b',
    skinShadow: '#c78d64',
    hair: '#78350f',
  },
  witch: {
    cloak: { deep: '#1e0836', shadow: '#4c1d95', mid: '#7e22ce', highlight: '#c084fc' },
    tabard: { deep: '#2e1065', mid: '#6d28d9', highlight: '#e879f9' },
    armor: { outline: OUTLINE, deep: '#240c42', shadow: '#4c1d95', mid: '#6d28d9', highlight: '#a855f7', gleam: '#f3e8ff' },
    beltBuckle: '#c084fc',
    eye: '#a855f7',
    skin: '#f4d2c3',
    skinShadow: '#cda08d',
    hair: '#cbd5e1',
  },
  cleric: {
    cloak: { deep: '#64543c', shadow: '#9a8464', mid: '#e2d9c8', highlight: '#faf5eb' },
    tabard: { deep: '#92400e', mid: '#d97706', highlight: '#fde047' },
    armor: { outline: OUTLINE, deep: '#475569', shadow: '#94a3b8', mid: '#e2e8f0', highlight: '#ffffff', gleam: '#fef9c3' },
    beltBuckle: '#fbbf24',
    eye: '#1e293b',
    skin: '#f1c29b',
    skinShadow: '#c78d64',
    hair: '#78350f',
  },
  assassin: {
    cloak: { deep: '#090a10', shadow: '#1e293b', mid: '#334155', highlight: '#991b1b' },
    tabard: { deep: '#450a0a', mid: '#991b1b', highlight: '#ef4444' },
    armor: { outline: OUTLINE, deep: '#0f172a', shadow: '#1e293b', mid: '#334155', highlight: '#64748b', gleam: '#cbd5e1' },
    beltBuckle: '#ef4444',
    eye: '#22c55e',
    skin: '#e5b794',
    skinShadow: '#b3815e',
    hair: '#0f172a',
  },
  necromancer: {
    cloak: { deep: '#09090b', shadow: '#18181b', mid: '#27272a', highlight: '#14b8a6' },
    tabard: { deep: '#134e4a', mid: '#0f766e', highlight: '#2dd4bf' },
    armor: { outline: OUTLINE, deep: '#18181b', shadow: '#27272a', mid: '#3f3f46', highlight: '#71717a', gleam: '#99f6e4' },
    beltBuckle: '#2dd4bf',
    eye: '#2dd4bf',
    skin: '#cbd5e1',
    skinShadow: '#94a3b8',
    hair: '#e2e8f0',
  },
});

function buildCloakPart(style) {
  const c = style.cloak;
  return {
    canvas: makePartCanvas(34, 32, (px) => {
      // Wide billowing 3/4 cloak falling behind shield/left hip and peaking behind far leg
      px(6, 2, 22, 6, c.deep);
      px(4, 6, 25, 10, c.shadow);
      px(3, 12, 27, 11, c.shadow);
      // Left billowing fold (brightest side)
      px(3, 11, 6, 15, c.mid);
      px(4, 13, 3, 11, c.highlight);
      px(2, 21, 5, 8, c.deep);
      px(3, 21, 3, 7, c.mid);
      // Center-left vertical cloth fold
      px(9, 9, 5, 16, c.mid);
      px(10, 12, 2, 11, c.highlight);
      // Center deep shadow behind legs
      px(14, 12, 8, 13, c.deep);
      // Far-right cape tail peeking behind rear leg
      px(23, 14, 6, 12, c.deep);
      px(24, 16, 4, 9, c.mid);
      px(25, 17, 2, 6, c.highlight);
      // Jagged hem tips
      px(5, 26, 4, 3, c.shadow);
      px(10, 24, 4, 3, c.deep);
      px(24, 25, 4, 3, c.shadow);
    }),
    x: 25,
    y: 23,
    pivotX: 17,
    pivotY: 3,
  };
}

function buildLegPart(ramp, isRight, cuffColor = null) {
  return {
    canvas: makePartCanvas(13, 18, (px) => {
      const fx = isRight ? 2 : 1;
      // Upper thigh
      px(fx + 1, 1, 7, 5, ramp.deep);
      px(fx + 2, 1, 5, 4, ramp.shadow);
      // Rounded specular knee guard
      px(fx + 1, 4, 7, 4, ramp.outline);
      px(fx + 2, 4, 5, 3, ramp.mid);
      px(fx + 2, 4, 3, 2, ramp.highlight);
      if (ramp.gleam) px(fx + 3, 4, 1, 1, ramp.gleam);
      // Shin greave
      px(fx + 1, 8, 7, 5, ramp.deep);
      px(fx + 2, 8, 5, 4, ramp.mid);
      px(fx + 2, 8, 2, 4, ramp.highlight);
      // Contrasting ankle cuff band
      if (cuffColor) {
        px(fx + 1, 12, 7, 2, cuffColor);
        px(fx + 2, 12, 3, 1, '#e0f2fe');
      }
      // 3/4 angled grounded boot pointing down-right
      px(fx, 13, 9, 4, ramp.deep);
      px(fx + 1, 13, 7, 3, ramp.mid);
      px(fx + 2, 13, 4, 1, ramp.highlight);
      px(fx + 6, 14, 3, 2, ramp.mid);
      px(fx + 1, 15, 8, 1, ramp.shadow);
    }),
    x: isRight ? 31 : 21,
    y: isRight ? 35 : 36,
    pivotX: 6,
    pivotY: 2,
  };
}

function buildTorsoPart(style, armorRamp, isRobe = false, trimColor = null) {
  const buckle = trimColor || style.beltBuckle;
  const tab = style.tabard;
  return {
    canvas: makePartCanvas(30, 24, (px) => {
      // Integrated gorget / collar at top (overlaps head cleanly: zero neck gap!)
      px(9, 1, 12, 4, armorRamp.outline);
      px(10, 2, 10, 2, armorRamp.shadow);
      px(11, 2, 6, 1, armorRamp.highlight);

      // Sculpted 3/4 Chest / Cuirass or Robe
      px(6, 4, 17, 11, armorRamp.outline);
      px(7, 5, 15, 9, armorRamp.shadow);
      px(8, 5, 12, 7, armorRamp.mid);
      // Top-left beveled specular plate highlight
      px(8, 5, 7, 4, armorRamp.highlight);
      if (armorRamp.gleam) px(9, 6, 3, 2, armorRamp.gleam);
      // Right-side core shadow & sternum ridge
      px(17, 6, 4, 7, armorRamp.deep);
      px(14, 5, 1, 8, armorRamp.deep);
      if (isRobe && trimColor) {
        px(13, 5, 3, 10, trimColor);
      }

      // Near (Left) Overlapping Rounded Pauldron — prominent top-left highlight + dark rim seam
      px(1, 2, 9, 9, armorRamp.outline);
      px(2, 3, 7, 7, armorRamp.shadow);
      px(2, 3, 6, 5, armorRamp.mid);
      px(3, 3, 4, 3, armorRamp.highlight);
      if (armorRamp.gleam) px(3, 4, 2, 1, armorRamp.gleam);
      px(2, 8, 7, 2, armorRamp.deep);
      if (trimColor) px(3, 8, 5, 1, trimColor);

      // Far (Right) Tucked 3/4 Pauldron
      px(20, 2, 8, 8, armorRamp.outline);
      px(21, 3, 6, 6, armorRamp.shadow);
      px(21, 3, 5, 4, armorRamp.mid);
      px(22, 3, 3, 2, armorRamp.highlight);
      px(21, 7, 6, 1, armorRamp.deep);

      // War Belt + Faceted Square Center Buckle
      px(6, 14, 17, 3, '#451a03');
      px(7, 14, 15, 2, '#92400e');
      px(8, 14, 8, 1, '#b45309');
      px(12, 13, 5, 4, armorRamp.outline);
      px(13, 14, 3, 2, buckle);
      px(13, 14, 1, 1, '#ffffff');

      // Sculpted Hanging Tabard between upper thighs
      px(10, 17, 9, 4, armorRamp.outline);
      px(11, 17, 7, 3, tab.deep);
      px(12, 17, 5, 2, tab.mid);
      px(13, 17, 2, 2, tab.highlight);
      px(12, 20, 5, 2, tab.deep);
    }),
    x: 26,
    y: 28,
    pivotX: 15,
    pivotY: 9,
  };
}

function buildCrestedGreathelm(ramp, eyeColor, trimColor = null) {
  return makePartCanvas(22, 24, (px) => {
    // Raised curved steel crest fin
    px(7, 1, 8, 4, ramp.shadow);
    px(8, 1, 6, 3, ramp.highlight);
    if (ramp.gleam) px(9, 1, 4, 2, ramp.gleam);
    if (trimColor) px(10, 2, 2, 2, trimColor);

    // Tall cylindrical domed greathelm
    px(4, 4, 14, 15, ramp.deep);
    px(4, 4, 12, 14, ramp.shadow);
    px(5, 5, 9, 12, ramp.mid);
    // Vertical top-left specular dome highlight
    px(6, 5, 4, 5, ramp.highlight);
    if (ramp.gleam) px(7, 5, 2, 3, ramp.gleam);
    // Brow rim
    px(4, 10, 14, 1, ramp.deep);
    px(5, 9, 10, 1, ramp.highlight);

    // Dark T-shaped visor opening + glowing pixel eyes
    px(5, 11, 11, 4, OUTLINE);
    px(9, 14, 3, 4, OUTLINE);
    // Glowing eyes
    px(6, 12, 3, 2, eyeColor);
    px(12, 12, 3, 2, eyeColor);
    px(7, 12, 1, 1, '#ffffff');
    px(13, 12, 1, 1, '#ffffff');

    // Cheek plates & gorget chin integration
    px(5, 15, 4, 3, ramp.mid);
    px(6, 15, 2, 2, ramp.highlight);
    px(12, 15, 4, 3, ramp.shadow);
    px(6, 18, 10, 2, ramp.deep);
  });
}

function buildOpenFaceHead(style, crownOrHatFn = null) {
  return makePartCanvas(22, 24, (px) => {
    // Base 3/4 head & neck integration
    px(5, 6, 12, 12, style.skinShadow);
    px(6, 7, 10, 10, style.skin);
    px(7, 17, 8, 3, style.skinShadow); // chin/neck anchor
    // Hair back & bangs
    px(4, 5, 14, 6, style.hair);
    px(5, 7, 3, 7, style.hair);
    // Expressive 3/4 RO eyes
    px(9, 12, 2, 3, style.eye);
    px(14, 12, 2, 3, style.eye);
    px(9, 12, 1, 1, '#ffffff');
    px(14, 12, 1, 1, '#ffffff');
    // Rosy cheek / subtle brow
    px(8, 15, 2, 1, '#fb7185');
    if (crownOrHatFn) crownOrHatFn(px);
  });
}

function buildShieldPart(ramp, crestColor = null) {
  return makePartCanvas(18, 24, (px) => {
    // True 3/4 angled beveled isometric heater shield
    px(2, 2, 13, 14, ramp.deep);
    px(3, 3, 11, 12, ramp.shadow);
    // Thick sunlit left bevel face
    px(2, 2, 4, 13, ramp.highlight);
    if (ramp.gleam) px(2, 3, 2, 10, ramp.gleam);
    // Left half lit face
    px(5, 4, 4, 11, ramp.mid);
    // Vertical center ridge
    px(8, 3, 2, 15, ramp.highlight);
    // Right half shaded face
    px(10, 4, 4, 11, ramp.shadow);
    // Bottom kite taper
    px(4, 15, 9, 4, ramp.shadow);
    px(5, 16, 4, 3, ramp.mid);
    px(6, 18, 5, 3, ramp.deep);
    px(8, 19, 2, 2, ramp.highlight);
    // Subtle crest boss if provided
    if (crestColor) {
      px(7, 8, 3, 4, crestColor);
      px(8, 9, 1, 2, '#ffffff');
    }
    // Corner rim rivets
    px(4, 4, 1, 1, ramp.gleam || '#ffffff');
    px(12, 4, 1, 1, ramp.highlight);
  });
}

function buildDiagonalSwordPart(ramp, guardRamp = GOLD_RAMP) {
  // Drawn pointing diagonally down-right from grip pivot (5, 5)
  // Matches the reference ready-stance Ember Broadsword!
  return {
    canvas: makePartCanvas(26, 26, (px) => {
      // Pommel & leather grip at top-left
      px(2, 2, 3, 3, guardRamp.mid);
      px(4, 4, 3, 3, '#78350f');
      // Gold crossguard perpendicular to diagonal blade
      px(3, 8, 3, 3, guardRamp.mid);
      px(5, 6, 3, 3, guardRamp.highlight);
      px(8, 3, 3, 3, guardRamp.mid);
      // Broad bevelled diagonal blade extending down-right
      for (let i = 0; i < 13; i++) {
        const bx = 7 + i;
        const by = 7 + i;
        px(bx, by, 3, 3, ramp.shadow);
        px(bx, by, 2, 2, ramp.mid);
        if (i < 11) {
          px(bx, by, 1, 1, ramp.highlight);
          if (i % 2 === 0 && ramp.gleam) px(bx + 1, by, 1, 1, ramp.gleam);
        }
      }
      // Crisp bright tip
      px(20, 20, 2, 2, ramp.highlight);
      if (ramp.gleam) px(21, 21, 1, 1, ramp.gleam);
    }),
    pivotX: 6,
    pivotY: 6,
  };
}

function buildPaladinGreathelm(ramp, eyeColor) {
  return makePartCanvas(22, 26, (px) => {
    // Tall royal ivory-gold plume crest
    px(8, 0, 6, 3, '#b45309');
    px(9, 0, 5, 2, '#fde047');
    px(6, 2, 4, 2, '#fef9c3');
    px(8, 3, 7, 3, '#eab308');

    // Winged silver-white templated greathelm with golden crown trim
    px(4, 5, 14, 15, ramp.deep);
    px(4, 5, 12, 14, ramp.shadow);
    px(5, 6, 9, 12, ramp.mid);
    px(6, 6, 4, 5, ramp.highlight);
    if (ramp.gleam) px(7, 6, 2, 3, ramp.gleam);

    // Gilded side helm wings
    px(2, 7, 2, 5, '#eab308');
    px(1, 5, 2, 4, '#fde047');
    px(18, 7, 2, 4, '#b45309');
    px(19, 5, 2, 3, '#eab308');

    // Gold brow circlet & nasal cross bridge
    px(4, 10, 14, 2, '#b45309');
    px(5, 10, 11, 1, '#fde047');
    px(10, 10, 2, 8, '#eab308');
    px(10, 10, 1, 7, '#fef9c3');

    // Dark recessed visor & warm golden-amber glowing eyes
    px(5, 12, 11, 3, OUTLINE);
    px(9, 15, 3, 4, OUTLINE);
    px(6, 13, 3, 2, eyeColor);
    px(12, 13, 3, 2, eyeColor);
    px(7, 13, 1, 1, '#ffffff');
    px(13, 13, 1, 1, '#ffffff');

    // Gilded cheek & gorget plates
    px(5, 16, 4, 3, ramp.mid);
    px(12, 16, 4, 3, ramp.shadow);
    px(6, 19, 10, 2, '#b45309');
  });
}

function buildClericHead(style) {
  return makePartCanvas(22, 24, (px) => {
    // Ivory-gold veiled priestly cowl frame
    px(3, 4, 16, 14, '#9a8464');
    px(4, 4, 14, 13, '#e2d9c8');
    px(5, 5, 10, 5, '#faf5eb');
    // Golden Halo-Circlet above brow
    px(4, 6, 14, 2, '#b45309');
    px(5, 6, 12, 1, '#fde047');
    px(10, 3, 2, 4, '#eab308');
    px(9, 4, 4, 1, '#fef9c3');
    // Warm expressive face + chestnut bangs inside cowl
    px(6, 8, 10, 10, style.skinShadow);
    px(7, 8, 8, 9, style.skin);
    px(7, 8, 8, 3, style.hair);
    px(6, 9, 2, 5, style.hair);
    // Warm amber-brown RO eyes
    px(9, 12, 2, 3, '#78350f');
    px(14, 12, 2, 3, '#78350f');
    px(9, 12, 1, 1, '#ffffff');
    px(14, 12, 1, 1, '#ffffff');
    px(8, 15, 2, 1, '#fb7185');
    // Veiled neck-wimple anchor
    px(6, 17, 10, 3, '#faf5eb');
  });
}

function buildClericVestmentsTorso(style) {
  const arm = style.armor;
  return {
    canvas: makePartCanvas(30, 25, (px) => {
      // Gold-edged priestly collar (zero neck gap)
      px(9, 1, 12, 4, '#92400e');
      px(10, 2, 10, 2, '#eab308');
      px(11, 2, 6, 1, '#fef9c3');

      // Ivory vestments torso (sleeker caster shoulders instead of bulky warrior plate)
      px(7, 4, 15, 12, arm.outline);
      px(8, 5, 13, 10, '#9a8464');
      px(8, 5, 10, 9, '#e2d9c8');
      px(9, 5, 6, 5, '#faf5eb');

      // Gold embroidered vertical stole down center + cross motif
      px(12, 5, 4, 11, '#b45309');
      px(13, 5, 2, 11, '#fde047');
      px(11, 8, 6, 2, '#eab308');
      px(13, 8, 2, 2, '#ffffff');

      // Sleek ivory-gold shoulder mantle (graceful sloped profile)
      px(3, 3, 7, 7, arm.outline);
      px(4, 4, 5, 5, '#e2d9c8');
      px(4, 4, 4, 3, '#faf5eb');
      px(4, 8, 5, 1, '#eab308');
      px(19, 3, 7, 7, arm.outline);
      px(20, 4, 5, 5, '#9a8464');
      px(20, 4, 4, 3, '#e2d9c8');
      px(20, 8, 5, 1, '#b45309');

      // Gilded priestly belt & Sun-buckler
      px(7, 15, 15, 3, '#78350f');
      px(8, 15, 13, 2, '#d97706');
      px(12, 14, 5, 4, arm.outline);
      px(13, 15, 3, 2, '#fde047');
      px(13, 15, 1, 1, '#ffffff');

      // Long split priestly cassock / tabard front panels
      px(9, 18, 11, 5, arm.outline);
      px(10, 18, 9, 4, '#e2d9c8');
      px(12, 18, 4, 4, '#d97706');
      px(13, 18, 2, 4, '#fde047');
    }),
    x: 26,
    y: 28,
    pivotX: 15,
    pivotY: 9,
  };
}

function buildSunMacePart() {
  // Diagonal radiant flanged Sun-Mace held upright-forward
  return {
    canvas: makePartCanvas(24, 24, (px) => {
      // Leather grip & gold pommel at pivot
      px(2, 17, 3, 3, '#eab308');
      px(4, 15, 3, 3, '#78350f');
      // Diagonal haft
      for (let i = 0; i < 8; i++) {
        px(6 + i, 13 - i, 2, 2, i % 2 === 0 ? '#b45309' : '#78350f');
      }
      // Flanged golden Sun-Mace head with bright specular gleam
      px(13, 2, 8, 8, '#78350f');
      px(14, 3, 6, 6, '#eab308');
      px(15, 2, 4, 8, '#fde047');
      px(13, 4, 8, 4, '#fde047');
      px(16, 4, 2, 3, '#ffffff');
    }),
    x: 37,
    y: 29,
    pivotX: 5,
    pivotY: 17,
  };
}

function buildHolyGrimoirePart() {
  return {
    canvas: makePartCanvas(16, 18, (px) => {
      px(2, 2, 12, 14, '#78350f');
      px(3, 3, 10, 12, '#fef9c3');
      px(3, 3, 2, 12, '#b45309'); // gold spine
      px(7, 5, 3, 8, '#eab308'); // golden cross
      px(5, 8, 7, 2, '#eab308');
      px(8, 8, 1, 2, '#ffffff');
    }),
    x: 14,
    y: 31,
    pivotX: 8,
    pivotY: 9,
  };
}

function buildArmPart(ramp, isMain = false) {
  return {
    canvas: makePartCanvas(11, 15, (px) => {
      px(2, 2, 7, 8, ramp.deep);
      px(3, 2, 5, 7, ramp.shadow);
      px(3, 3, 4, 4, ramp.mid);
      px(3, 3, 2, 2, ramp.highlight);
      // Forearm cuff & gauntlet
      px(2, 9, 7, 4, ramp.outline);
      px(3, 9, 5, 3, ramp.mid);
      px(3, 9, 2, 2, ramp.highlight);
    }),
    x: isMain ? 37 : 15,
    y: 24,
    pivotX: 5,
    pivotY: 3,
  };
}

/**
 * Returns a cached 52x54 articulated part rig for each of the 7 playable classes.
 * Character ground center is (x=26, y=50).
 */
export function getHeroPartRig(classId) {
  const id = classId === 'hero' ? 'warrior' : (classId || 'warrior');
  if (heroPartRigCache.has(id)) return heroPartRigCache.get(id);

  const style = CLASS_STYLES[id] || CLASS_STYLES.warrior;
  const armor = style.armor;

  let headCanvas;
  if (id === 'warrior') {
    headCanvas = buildCrestedGreathelm(armor, style.eye);
  } else if (id === 'paladin') {
    headCanvas = buildPaladinGreathelm(armor, style.eye);
  } else if (id === 'ranger') {
    headCanvas = buildOpenFaceHead(style, (px) => {
      // Forest beret / feathered hood
      px(3, 3, 15, 6, '#14532d');
      px(4, 3, 12, 4, '#15803d');
      px(5, 4, 8, 2, '#4ade80');
      px(4, 8, 14, 1, '#f5c542');
      px(16, 1, 2, 6, '#dc2626');
      px(17, 1, 2, 3, '#fde047');
    });
  } else if (id === 'witch') {
    headCanvas = buildOpenFaceHead(style, (px) => {
      // Pointed Witch Hat
      px(2, 7, 18, 3, '#2e054e');
      px(4, 6, 14, 2, '#4c1d95');
      px(6, 3, 10, 4, '#6d28d9');
      px(9, 1, 5, 3, '#7e22ce');
      px(13, 0, 3, 2, '#a855f7');
      px(6, 6, 10, 1, '#fbbf24');
      px(10, 5, 2, 2, '#e879f9');
    });
  } else if (id === 'cleric') {
    headCanvas = buildClericHead(style);
  } else if (id === 'assassin') {
    headCanvas = buildOpenFaceHead(style, (px) => {
      // Shadow Cowl + Crimson Scarf
      px(4, 3, 14, 8, '#0f172a');
      px(5, 4, 12, 6, '#1e293b');
      px(5, 14, 12, 4, '#7f1d1d');
      px(6, 15, 10, 2, '#dc2626');
    });
  } else {
    // Necromancer: horned dark hood
    headCanvas = buildOpenFaceHead(style, (px) => {
      px(4, 4, 14, 6, '#18181b');
      px(5, 5, 12, 4, '#27272a');
      px(3, 1, 2, 5, '#cbd5e1');
      px(17, 1, 2, 5, '#cbd5e1');
      px(10, 4, 2, 2, '#2dd4bf');
    });
  }

  let mainHand;
  let offHand;
  if (id === 'warrior') {
    mainHand = { ...buildDiagonalSwordPart(EMBER_RAMP, GOLD_RAMP), x: 37, y: 29 };
    offHand = { canvas: buildShieldPart(armor), x: 13, y: 31, pivotX: 9, pivotY: 11 };
  } else if (id === 'paladin') {
    mainHand = { ...buildDiagonalSwordPart(GOLD_RAMP, GOLD_RAMP), x: 37, y: 29 };
    offHand = {
      canvas: makePartCanvas(18, 26, (px) => {
        // Large winged Templar Tower Shield with crisp Gold Cross
        px(2, 2, 14, 16, armor.deep);
        px(3, 3, 12, 14, armor.mid);
        px(2, 2, 4, 14, armor.highlight);
        if (armor.gleam) px(2, 3, 2, 10, armor.gleam);
        px(7, 4, 3, 14, '#eab308');
        px(8, 4, 1, 13, '#fef9c3');
        px(4, 8, 9, 3, '#eab308');
        px(5, 9, 7, 1, '#fef9c3');
        px(4, 17, 9, 4, armor.shadow);
        px(6, 20, 5, 3, '#b45309');
        px(8, 20, 2, 3, '#fde047');
      }),
      x: 13,
      y: 31,
      pivotX: 9,
      pivotY: 12,
    };
  } else if (id === 'ranger') {
    mainHand = {
      canvas: makePartCanvas(16, 34, (px) => {
        px(4, 2, 1, 30, '#e2e8f0');
        px(5, 2, 4, 3, '#78350f');
        px(8, 4, 4, 6, '#b45309');
        px(11, 9, 3, 16, '#92400e');
        px(11, 14, 3, 6, '#fde047');
        px(8, 24, 4, 6, '#b45309');
        px(5, 29, 4, 3, '#78350f');
      }),
      x: 38, y: 27, pivotX: 11, pivotY: 17,
    };
    offHand = {
      canvas: makePartCanvas(14, 22, (px) => {
        px(4, 5, 6, 14, '#78350f');
        px(5, 6, 4, 12, '#b45309');
        px(3, 2, 2, 4, '#22c55e');
        px(6, 1, 2, 5, '#4ade80');
        px(9, 2, 2, 4, '#fde047');
      }),
      x: 13, y: 30, pivotX: 7, pivotY: 11,
    };
  } else if (id === 'witch' || id === 'necromancer') {
    const orbCol = id === 'witch' ? '#e879f9' : '#2dd4bf';
    mainHand = {
      canvas: makePartCanvas(16, 38, (px) => {
        px(4, 2, 8, 8, '#3b0764');
        px(5, 3, 6, 6, orbCol);
        px(6, 4, 2, 2, '#ffffff');
        px(7, 10, 2, 25, '#4a2b13');
        px(7, 10, 1, 24, '#7c4a2d');
      }),
      x: 38, y: 28, pivotX: 8, pivotY: 26,
    };
    offHand = {
      canvas: makePartCanvas(14, 16, (px) => {
        px(3, 3, 8, 10, '#1e1b4b');
        px(4, 4, 6, 8, orbCol);
        px(5, 5, 2, 2, '#ffffff');
      }),
      x: 13, y: 30, pivotX: 7, pivotY: 8,
    };
  } else if (id === 'cleric') {
    mainHand = buildSunMacePart();
    offHand = buildHolyGrimoirePart();
  } else {
    // Assassin dual blades
    mainHand = { ...buildDiagonalSwordPart(STEEL_RAMP, GOLD_RAMP), x: 37, y: 29 };
    offHand = {
      canvas: makePartCanvas(18, 18, (px) => {
        px(12, 3, 3, 3, '#ef4444');
        for (let i = 0; i < 9; i++) {
          px(10 - i, 5 + i, 3, 2, STEEL_RAMP.mid);
          px(10 - i, 5 + i, 1, 1, STEEL_RAMP.gleam);
        }
      }),
      x: 13, y: 31, pivotX: 12, pivotY: 5,
    };
  }

  const torsoPart =
    id === 'cleric'
      ? buildClericVestmentsTorso(style)
      : buildTorsoPart(
          style,
          armor,
          id === 'witch' || id === 'necromancer',
          id === 'paladin' ? '#fbbf24' : null
        );

  const rig = {
    dualWield: id === 'assassin',
    style,
    cloak: buildCloakPart(style),
    legL: buildLegPart(
      id === 'warrior' ? PURPLE_GREAVE_RAMP : armor,
      false,
      id === 'warrior' ? '#38bdf8' : id === 'paladin' ? '#fbbf24' : null
    ),
    legR: buildLegPart(
      id === 'warrior' ? PURPLE_GREAVE_RAMP : armor,
      true,
      id === 'warrior' ? '#38bdf8' : id === 'paladin' ? '#fbbf24' : null
    ),
    mainArm: buildArmPart(armor, true),
    mainHand,
    torso: torsoPart,
    head: {
      canvas: headCanvas,
      x: 26,
      y: 20,
      pivotX: 11,
      pivotY: 18,
    },
    offHandArm: buildArmPart(armor, false),
    offHand,
  };

  heroPartRigCache.set(id, rig);
  return rig;
}

/**
 * Computes discrete Ragnarok Online-style keyframed pose parameters.
 * Zero rubbery squash/stretch (sx=1, sy=1, shearX=0 always except horizontal spin).
 */
export function computeHeroPose(actorOrPose = {}, time = 0, options = {}) {
  const src = actorOrPose || {};
  const tClock = src.time != null ? src.time : time;
  const rawState =
    src.state ||
    src.motionState ||
    (src.hitFlash > 0
      ? 'hit'
      : (src.stunTimer || 0) > 0
        ? 'stun'
        : src.dashTimer > 0
          ? 'dash'
          : src.walkPhase > 0
            ? 'walk'
            : 'idle');
  const state = rawState === 'move' ? 'walk' : rawState === 'hitstun' ? 'hit' : rawState;
  const t =
    src.t != null
      ? clamp01(src.t)
      : src.motionPhaseT != null
        ? clamp01(src.motionPhaseT)
        : src.motionDur > 0
          ? clamp01(1 - src.motionTimer / src.motionDur)
          : 0;

  let strideStep = src.strideStep != null ? (src.strideStep % 4) : 0;
  if (state === 'walk' && src.strideStep == null) {
    const wp = src.walkPhase || 0;
    strideStep = Math.floor((((wp % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) / (Math.PI * 2) * 4) % 4;
  }

  let sx = 1;
  let sy = 1;
  const shearX = 0;
  let hop = 0;
  let bodyRot = 0;
  let bodyOx = 0;
  let bodyOy = 0;
  let cloakOx = 0;
  let legLOx = 0;
  let legLOy = 0;
  let legROx = 0;
  let legROy = 0;
  let mainArmRot = 0.04;
  let offArmRot = -0.04;
  let weaponRot = 0.04;
  let weaponOx = 0;
  let weaponOy = 0;
  let offhandRot = -0.04;
  let offhandOx = 0;
  let offhandOy = 0;
  let hitFlash = Boolean(src.hitFlash > 0 || options.hitFlash);

  if (state === 'idle') {
    const frame = Math.floor(tClock / 0.48) % 2;
    if (frame === 1) {
      bodyOy = 1;
      weaponOy = 1;
      offhandOy = 1;
    }
  } else if (state === 'walk') {
    if (strideStep === 0) {
      legLOx = 2;
      legROx = -2;
      legROy = -1;
      mainArmRot = -0.22;
      offArmRot = 0.16;
      weaponRot = -0.18;
      offhandRot = 0.12;
      cloakOx = -1;
    } else if (strideStep === 1) {
      hop = 1;
      bodyOy = -1;
      legLOy = -1;
      cloakOx = -2;
    } else if (strideStep === 2) {
      legROx = 2;
      legLOx = -2;
      legLOy = -1;
      mainArmRot = 0.22;
      offArmRot = -0.16;
      weaponRot = 0.18;
      offhandRot = -0.12;
      cloakOx = -1;
    } else {
      hop = 1;
      bodyOy = -1;
      legROy = -1;
      cloakOx = -2;
    }
  } else if (state === 'windup') {
    bodyOx = -1;
    bodyOy = 1;
    legLOx = -2;
    legROx = 1;
    mainArmRot = -0.75;
    weaponRot = -1.15;
    weaponOx = -2;
    weaponOy = -3;
    offArmRot = 0.18;
    offhandOx = 1;
  } else if (state === 'cast') {
    hop = 2;
    bodyOy = -1;
    mainArmRot = -0.85;
    offArmRot = 0.55;
    weaponRot = -0.95;
    offhandRot = 0.35;
    weaponOy = -4;
    offhandOy = -3;
  } else if (state === 'attack' || state === 'strike') {
    if (src.castRaiseTimer > 0) {
      hop = 2;
      weaponOy = -4;
      offhandOy = -3;
      weaponRot = -0.95;
      offhandRot = 0.35;
    } else {
      const snap = clamp01(t * 1.25);
      bodyOx = 2;
      legLOx = 2;
      legROx = -1;
      cloakOx = -3;
      if (src.slashFlip) {
        offhandRot = 0.85 - 1.9 * snap;
        offArmRot = -0.45;
        offhandOx = 2;
        weaponRot = 0.18;
      } else {
        weaponRot = -1.15 + 1.85 * snap;
        mainArmRot = 0.5;
        weaponOx = 3;
        offhandRot = -0.18;
      }
    }
  } else if (state === 'recover') {
    const back = 1 - t;
    bodyOx = 1;
    legLOx = 1;
    weaponRot = 0.5 * back;
    mainArmRot = 0.2 * back;
  } else if (state === 'dash') {
    bodyRot = 0.12;
    hop = 2;
    cloakOx = -4;
    legLOx = 3;
    legROx = -3;
    weaponRot = -0.45;
    mainArmRot = -0.35;
    offhandOx = 2;
  } else if (state === 'hit') {
    bodyRot = -0.09;
    bodyOx = -2;
    weaponRot = 0.4;
    mainArmRot = 0.3;
    hitFlash = true;
  } else if (state === 'stun') {
    bodyRot = -0.05;
    bodyOy = 1;
    weaponRot = 0.35;
    offhandOy = 1;
  }

  if (src.castRaiseTimer > 0 && state !== 'cast') {
    hop = Math.max(hop, 2);
    weaponOy -= 4;
    offhandOy -= 3;
  }

  // Upright horizontal 360 spin (Twisted Strike): no cartwheel or vertical flip
  if (src.spinTimer > 0 && src.spinType === 'horizontal') {
    const spinDur = src.spinDur || 0.34;
    const spinFrac = clamp01(1 - src.spinTimer / spinDur);
    const spinAngle = spinFrac * Math.PI * 2;
    const cosSpin = Math.cos(spinAngle);
    sx = (cosSpin >= 0 ? 1 : -1) * Math.max(0.32, Math.abs(cosSpin));
    sy = 1;
    bodyRot = 0;
    weaponOx = Math.cos(spinAngle) * 7;
    weaponOy = Math.sin(spinAngle) * 3 - 2;
    weaponRot = 0.9;
    offhandOx = -Math.cos(spinAngle) * 4;
    offhandOy = -Math.sin(spinAngle) * 2;
  }

  return {
    state,
    strideStep,
    t,
    sx,
    sy,
    shearX,
    hop,
    bodyRot,
    bodyOx,
    bodyOy,
    cloakOx,
    legLOx,
    legLOy,
    legROx,
    legROy,
    mainArmRot,
    offArmRot,
    weaponRot,
    weaponOx,
    weaponOy,
    offhandRot,
    offhandOx,
    offhandOy,
    hitFlash,
    flip: Boolean(src.flip || options.flip),
    stealth: Boolean(src.stealthTimer > 0 || options.stealth),
    zHeight: src.zHeight || options.zHeight || 0,
  };
}

function resolveGearVisualStyle(item) {
  const info = resolveItemIconKey(item);
  const nameLower = String(item?.name || '').toLowerCase();
  const varLower = String(item?.variant || '').toLowerCase();
  let pal = ITEM_ICON_PALETTES[info.paletteKey] || ITEM_ICON_PALETTES.steel;
  if (varLower === 'pyro' || /ember|fire|flame|inferno|sun|solar/.test(nameLower)) {
    pal = ITEM_ICON_PALETTES.pyro;
  }
  const rar = RARITIES[info.rarity] || RARITIES.common;
  const trim = info.rarity !== 'common' ? rar.color : pal.highlight;
  return { info, pal, rar, trim };
}

function toGearRamp(pal, item = null) {
  const nameLower = String(item?.name || '').toLowerCase();
  const varLower = String(item?.variant || '').toLowerCase();
  if (varLower === 'pyro' || /ember|fire|flame|inferno/.test(nameLower)) {
    return EMBER_RAMP;
  }
  if (/zephyr|arcane|void|shadow/.test(nameLower) && item?.slot === 'Boots') {
    return PURPLE_GREAVE_RAMP;
  }
  if (pal === ITEM_ICON_PALETTES.steel) {
    return STEEL_RAMP;
  }
  return {
    outline: pal.outline || OUTLINE,
    deep: pal.shadow || '#2c3547',
    shadow: pal.shadow || '#4c5b75',
    mid: pal.mid || '#7d8fa8',
    highlight: pal.highlight || '#b9c9de',
    gleam: '#ffffff',
  };
}

function getEquippedBootPart(item, isRight) {
  const { info, pal, trim } = resolveGearVisualStyle(item);
  const key = `ro_boot:${info.shape}:${info.paletteKey}:${item?.name || ''}:${info.rarity}:${isRight ? 'R' : 'L'}`;
  if (equippedGearPartCache.has(key)) return equippedGearPartCache.get(key);

  const ramp = toGearRamp(pal, item);
  const cuff = /zephyr/.test(String(item?.name || '').toLowerCase()) ? '#38bdf8' : trim;
  const part = {
    canvas: buildLegPart(ramp, isRight, cuff).canvas,
    pivotX: 6,
    pivotY: 2,
  };
  equippedGearPartCache.set(key, part);
  return part;
}

function getEquippedChestPart(item, classId) {
  const { info, pal, trim } = resolveGearVisualStyle(item);
  const key = `ro_chest:${classId}:${info.shape}:${info.paletteKey}:${info.rarity}`;
  if (equippedGearPartCache.has(key)) return equippedGearPartCache.get(key);

  const style = CLASS_STYLES[classId] || CLASS_STYLES.warrior;
  const ramp = toGearRamp(pal, item);
  const isRobe = info.shape === 'chest_robe';
  const part = {
    canvas: buildTorsoPart(style, ramp, isRobe, trim).canvas,
    pivotX: 15,
    pivotY: 9,
  };
  equippedGearPartCache.set(key, part);
  return part;
}

function getEquippedHelmetPart(item, classId) {
  const { info, pal, trim } = resolveGearVisualStyle(item);
  const key = `ro_helm:${classId}:${info.shape}:${info.paletteKey}:${info.rarity}`;
  if (equippedGearPartCache.has(key)) return equippedGearPartCache.get(key);

  const style = CLASS_STYLES[classId] || CLASS_STYLES.warrior;
  const ramp = toGearRamp(pal, item);
  let canvas;
  if (info.shape === 'helm_beret') {
    canvas = makePartCanvas(22, 24, (px) => {
      px(3, 3, 15, 7, ramp.deep);
      px(4, 4, 13, 5, ramp.mid);
      px(5, 4, 8, 2, ramp.highlight);
      px(4, 8, 14, 2, ramp.deep);
      px(5, 8, 12, 1, trim);
      px(16, 1, 2, 6, trim);
      px(17, 1, 2, 2, '#ffffff');
    });
  } else if (info.shape === 'helm_crown') {
    canvas = makePartCanvas(22, 24, (px) => {
      px(4, 6, 14, 4, ramp.deep);
      px(5, 7, 12, 2, ramp.mid);
      px(6, 7, 10, 1, ramp.highlight);
      px(5, 3, 2, 4, ramp.highlight);
      px(10, 2, 2, 5, ramp.highlight);
      px(15, 3, 2, 4, ramp.highlight);
      px(10, 6, 2, 3, trim);
      px(10, 6, 1, 1, '#ffffff');
    });
  } else {
    canvas = buildCrestedGreathelm(ramp, style.eye, info.rarity !== 'common' ? trim : null);
  }

  const part = {
    canvas,
    pivotX: 11,
    pivotY: 18,
    replacesHead: info.shape === 'helm_visored',
  };
  equippedGearPartCache.set(key, part);
  return part;
}

function getEquippedGlovePart(item) {
  const { info, pal, trim } = resolveGearVisualStyle(item);
  const key = `ro_glove:${info.shape}:${info.paletteKey}:${info.rarity}`;
  if (equippedGearPartCache.has(key)) return equippedGearPartCache.get(key);

  const ramp = toGearRamp(pal, item);
  const part = {
    canvas: makePartCanvas(11, 15, (px) => {
      px(2, 7, 7, 3, ramp.deep);
      px(3, 7, 5, 1, trim);
      px(2, 9, 7, 4, ramp.shadow);
      px(3, 9, 5, 3, ramp.mid);
      px(3, 9, 2, 2, ramp.highlight);
    }),
    pivotX: 5,
    pivotY: 3,
  };
  equippedGearPartCache.set(key, part);
  return part;
}

function getEquippedWeaponPart(item) {
  const { info, pal, trim } = resolveGearVisualStyle(item);
  const key = `ro_wpn:${info.shape}:${info.paletteKey}:${item?.name || ''}:${info.rarity}`;
  if (equippedGearPartCache.has(key)) return equippedGearPartCache.get(key);

  const ramp = toGearRamp(pal, item);
  let part;
  if (info.shape === 'wpn_bow') {
    part = {
      canvas: makePartCanvas(18, 36, (px) => {
        px(4, 3, 1, 30, '#e2e8f0');
        px(5, 2, 4, 3, ramp.deep);
        px(8, 4, 4, 6, ramp.mid);
        px(11, 8, 4, 18, ramp.mid);
        px(12, 9, 2, 10, ramp.highlight);
        px(12, 15, 4, 6, trim);
        px(8, 25, 4, 6, ramp.shadow);
        px(5, 30, 4, 3, ramp.deep);
      }),
      pivotX: 13,
      pivotY: 18,
    };
  } else if (info.shape === 'wpn_spear') {
    part = {
      canvas: makePartCanvas(14, 40, (px) => {
        px(5, 2, 4, 9, ramp.mid);
        px(6, 2, 2, 8, ramp.highlight);
        px(4, 11, 6, 2, trim);
        px(6, 13, 2, 24, '#7c4a2d');
        px(5, 37, 4, 2, trim);
      }),
      pivotX: 7,
      pivotY: 27,
    };
  } else if (info.shape === 'wpn_staff') {
    part = {
      canvas: makePartCanvas(16, 40, (px) => {
        px(4, 2, 8, 8, ramp.deep);
        px(5, 3, 6, 6, ramp.mid);
        px(6, 4, 4, 4, trim);
        px(6, 4, 2, 2, '#ffffff');
        px(7, 10, 2, 27, '#4a2b13');
        px(6, 14, 4, 2, trim);
      }),
      pivotX: 8,
      pivotY: 27,
    };
  } else if (info.shape === 'wpn_axe') {
    part = {
      canvas: makePartCanvas(24, 24, (px) => {
        px(4, 4, 3, 3, '#78350f');
        for (let i = 0; i < 12; i++) {
          px(6 + i, 6 + i, 2, 2, '#7c4a2d');
        }
        px(12, 11, 8, 9, ramp.mid);
        px(15, 13, 4, 6, ramp.highlight);
        px(17, 14, 2, 4, trim);
      }),
      pivotX: 6,
      pivotY: 6,
    };
  } else if (info.shape === 'wpn_mace' || info.shape === 'wpn_scepter') {
    part = {
      canvas: makePartCanvas(24, 24, (px) => {
        for (let i = 0; i < 10; i++) {
          px(5 + i, 5 + i, 2, 2, '#7c4a2d');
        }
        px(12, 12, 8, 8, ramp.shadow);
        px(13, 13, 6, 6, ramp.mid);
        px(14, 14, 4, 3, ramp.highlight);
        px(15, 15, 2, 2, trim);
      }),
      pivotX: 6,
      pivotY: 6,
    };
  } else if (info.shape === 'wpn_dagger' || info.shape === 'wpn_wand') {
    part = {
      canvas: makePartCanvas(20, 20, (px) => {
        px(4, 4, 2, 2, '#78350f');
        px(5, 5, 3, 3, trim);
        for (let i = 0; i < 8; i++) {
          px(7 + i, 7 + i, 2, 2, ramp.mid);
          px(7 + i, 7 + i, 1, 1, ramp.highlight);
        }
      }),
      pivotX: 5,
      pivotY: 5,
    };
  } else {
    part = buildDiagonalSwordPart(ramp, GOLD_RAMP);
  }

  equippedGearPartCache.set(key, part);
  return part;
}

function getEquippedOffHandPart(item) {
  const { info, pal, trim } = resolveGearVisualStyle(item);
  const key = `ro_oh:${info.shape}:${info.paletteKey}:${info.rarity}`;
  if (equippedGearPartCache.has(key)) return equippedGearPartCache.get(key);

  const ramp = toGearRamp(pal, item);
  let part;
  if (info.shape === 'oh_quiver') {
    part = {
      canvas: makePartCanvas(14, 22, (px) => {
        px(4, 5, 6, 14, ramp.shadow);
        px(5, 6, 4, 12, ramp.mid);
        px(3, 2, 2, 4, trim);
        px(6, 1, 2, 5, ramp.highlight);
        px(9, 2, 2, 4, trim);
      }),
      pivotX: 7,
      pivotY: 11,
    };
  } else if (info.shape === 'oh_tome') {
    part = {
      canvas: makePartCanvas(16, 20, (px) => {
        px(3, 3, 10, 14, ramp.shadow);
        px(4, 4, 8, 12, ramp.mid);
        px(6, 7, 4, 6, trim);
        px(11, 5, 2, 10, '#f8fafc');
      }),
      pivotX: 8,
      pivotY: 10,
    };
  } else if (info.shape === 'oh_orb' || info.shape === 'oh_focus') {
    part = {
      canvas: makePartCanvas(14, 16, (px) => {
        px(3, 3, 8, 10, ramp.shadow);
        px(4, 4, 6, 8, ramp.mid);
        px(5, 5, 3, 3, ramp.highlight);
        px(5, 5, 1, 1, '#ffffff');
      }),
      pivotX: 7,
      pivotY: 8,
    };
  } else {
    part = {
      canvas: buildShieldPart(ramp, info.rarity !== 'common' ? trim : null),
      pivotX: 9,
      pivotY: 11,
    };
  }

  equippedGearPartCache.set(key, part);
  return part;
}

function drawPixelDot(ctx, px, py, size, col, outline = '#090a10') {
  const x = Math.round(px);
  const y = Math.round(py);
  const s = Math.max(1, Math.round(size));
  const half = Math.floor(s / 2);
  ctx.fillStyle = outline;
  ctx.fillRect(x - half - 1, y - half - 1, s + 2, s + 2);
  ctx.fillStyle = col;
  ctx.fillRect(x - half, y - half, s, s);
}

function drawPixelWindupCue(ctx, spec, scaleRatio, isCast, phaseT) {
  const { vfx } = spec;
  const u = Math.max(1, Math.round(scaleRatio));
  if (isCast) {
    // 4 converging pixel runes pulling toward lead casting hands
    const cx = Math.round(20 * scaleRatio);
    const cy = Math.round(-56 * scaleRatio);
    const radius = Math.round((15 - 10 * clamp01(phaseT)) * scaleRatio);
    for (let i = 0; i < 4; i++) {
      const ang = i * (Math.PI * 0.5) + phaseT * 1.6;
      const mx = cx + Math.cos(ang) * radius;
      const my = cy + Math.sin(ang) * (radius * 0.62);
      drawPixelDot(ctx, mx, my, u * 2, i % 2 === 0 ? vfx.mid : vfx.bright, vfx.outline);
    }
    drawPixelDot(ctx, cx, cy, u * 2, vfx.bright, vfx.outline);
  } else {
    // Tight coiled strike glint behind shoulder/fist
    const cx = Math.round(-10 * scaleRatio);
    const cy = Math.round(-58 * scaleRatio);
    const arm = Math.round((3 + 2 * clamp01(phaseT)) * scaleRatio);
    ctx.fillStyle = vfx.outline;
    ctx.fillRect(cx - arm - 1, cy - 1, arm * 2 + 2, 3);
    ctx.fillRect(cx - 1, cy - arm - 1, 3, arm * 2 + 2);
    ctx.fillStyle = vfx.mid;
    ctx.fillRect(cx - arm, cy, arm * 2, 1);
    ctx.fillRect(cx, cy - arm, 1, arm * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(cx, cy, 2, 2);
  }
}

function drawPixelCombatActionCue(ctx, spec, scaleRatio, pose, poseInput) {
  const { vfx, archetype } = spec;
  const phaseT = clamp01(pose.t || 0);
  const isCast =
    pose.state === 'cast' ||
    poseInput?.motionAction === 'cast' ||
    (pose.state === 'recover' && poseInput?.motionAction === 'cast');

  if (isCast) {
    // Crisp expanding pixel spell burst & rising diamond motes
    const cx = Math.round(18 * scaleRatio);
    const cy = Math.round(-58 * scaleRatio);
    const burstR = Math.round((9 + 16 * phaseT) * scaleRatio);
    const starSpan = Math.max(4, Math.round((9 - 3 * phaseT) * scaleRatio));
    ctx.fillStyle = vfx.outline;
    ctx.fillRect(cx - starSpan - 1, cy - 1, starSpan * 2 + 2, 3);
    ctx.fillRect(cx - 1, cy - starSpan - 1, 3, starSpan * 2 + 2);
    ctx.fillStyle = vfx.mid;
    ctx.fillRect(cx - starSpan, cy, starSpan * 2, 1);
    ctx.fillRect(cx, cy - starSpan, 1, starSpan * 2);
    ctx.fillStyle = vfx.bright;
    ctx.fillRect(cx - 2, cy - 2, 4, 4);

    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2 + 0.35;
      const mx = cx + Math.cos(ang) * burstR;
      const my = cy + Math.sin(ang) * (burstR * 0.65) - phaseT * 6 * scaleRatio;
      drawPixelDot(
        ctx,
        mx,
        my,
        i % 2 === 0 ? Math.max(2, Math.round(3 * scaleRatio)) : Math.max(1, Math.round(2 * scaleRatio)),
        i % 2 === 0 ? vfx.bright : vfx.mid,
        vfx.outline
      );
    }
    return;
  }

  if (archetype === 'ranged') {
    // Crisp bow loose star + horizontal pixel arrow streak in front
    const ox = Math.round(28 * scaleRatio);
    const oy = Math.round(-54 * scaleRatio);
    const len = Math.round((14 + 18 * phaseT) * scaleRatio);
    ctx.fillStyle = vfx.outline;
    ctx.fillRect(ox - 1, oy - 2, len + 4, 4);
    ctx.fillStyle = vfx.mid;
    ctx.fillRect(ox, oy - 1, len, 2);
    ctx.fillStyle = vfx.bright;
    ctx.fillRect(ox + Math.round(len * 0.45), oy - 1, Math.round(len * 0.55) + 1, 2);
    drawPixelDot(ctx, ox + len + 2, oy, Math.max(2, Math.round(2 * scaleRatio)), '#ffffff', vfx.outline);
    return;
  }

  // Stepped crisp pixel crescent slash arc in front of melee / close strike
  const cx = Math.round(12 * scaleRatio);
  const cy = Math.round(-54 * scaleRatio);
  const radius = Math.round((archetype === 'caster' ? 21 : 25) * scaleRatio);
  const steps = 11;
  const reverse = (poseInput?.comboStep || 0) % 2 === 1;
  const startAng = reverse ? 0.92 : -1.05;
  const endAng = reverse ? -1.05 : 0.92;
  const sweepProg = clamp01(phaseT * 1.35 + 0.25);

  for (let i = 0; i <= steps; i++) {
    const frac = i / steps;
    if (frac > sweepProg) break;
    const ang = startAng + (endAng - startAng) * frac;
    const sx = Math.round(cx + Math.cos(ang) * radius);
    const sy = Math.round(cy + Math.sin(ang) * (radius * 0.78));
    const headDist = sweepProg - frac;
    const size =
      headDist < 0.18
        ? Math.max(3, Math.round(4 * scaleRatio))
        : headDist < 0.45
          ? Math.max(2, Math.round(3 * scaleRatio))
          : Math.max(1, Math.round(2 * scaleRatio));
    const col =
      headDist < 0.14
        ? vfx.bright
        : headDist < 0.48
          ? vfx.mid
          : vfx.deep;
    drawPixelDot(ctx, sx, sy, size, col, vfx.outline);
  }
}

function drawPixelHitSparks(ctx, spec, scaleRatio) {
  const { vfx } = spec;
  const pts = [
    [-16, -64, 3],
    [-22, -52, 2],
    [-13, -44, 2],
  ];
  for (const [px, py, s] of pts) {
    drawPixelDot(ctx, px * scaleRatio, py * scaleRatio, s * scaleRatio, vfx.bright, vfx.outline);
  }
}

function drawAnchoredGearSprite(ctx, spriteKey, anchor, drawX, drawTopY, drawW, drawH, useFlash, item = null) {
  if (!anchor || !spriteKey) return;
  const wEntry = getLoadedWeaponSprite(spriteKey);
  if (!wEntry) return;
  const meta = GEAR_SPRITE_META[spriteKey] || { gx: 0.20, gy: 0.80, scale: 0.92 };
  const tinted = !useFlash ? getTintedGearCanvas(wEntry, item) : null;
  const wImg = useFlash && wEntry.flashCanvas ? wEntry.flashCanvas : tinted || wEntry.img;
  const scale = (drawH / 160) * (meta.scale || 0.92);
  const ww = Math.max(8, Math.round(wEntry.img.naturalWidth * scale));
  const wh = Math.max(8, Math.round(wEntry.img.naturalHeight * scale));
  const hx = drawX + Math.round(anchor.fx * drawW);
  const hy = drawTopY + Math.round(anchor.fy * drawH);

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(hx, hy);
  if (anchor.rot) ctx.rotate(anchor.rot);
  ctx.drawImage(wImg, Math.round(-ww * meta.gx), Math.round(-wh * meta.gy), ww, wh);
  ctx.restore();
}

function drawHeroReferenceSprite(ctx, classId, pose, poseInput, options, entry, eq = null) {
  const spec = HERO_REF_SPECS[classId] || HERO_REF_SPECS.warrior;
  const img = entry.img;
  const { frameCount, frameW, frameH } = resolveSpriteFrameLayout(entry, spec);

  const sizePx = options.sizePx || Math.round(62 * HERO_RENDER_SCALE); // 101px default
  const rawRatio = sizePx / 101;
  const scaleRatio =
    rawRatio >= 1 && Math.abs(rawRatio - Math.round(rawRatio)) < 0.08
      ? Math.round(rawRatio)
      : rawRatio;

  const bodyFrac = spec.bodyHeightFrac || 1;
  const drawH = frameCount > 1
    ? Math.max(12, Math.round(sizePx / bodyFrac))
    : Math.max(12, Math.round(frameH * scaleRatio));
  const drawW = frameCount > 1
    ? Math.max(12, Math.round(drawH * (frameW / Math.max(1, frameH))))
    : Math.max(12, Math.round(frameW * scaleRatio));
  const x = Math.round(options.x || 0);
  const y = Math.round(options.y || 0);
  const tClock = poseInput?.time != null ? poseInput.time : options.time || 0;

  const frameKey =
    poseInput?.animFrame ||
    resolveStripFrameFromState(pose.state, pose.strideStep, pose.t);
  const rawIdx = HERO_STRIP_FRAME_INDEX[frameKey] ?? 0;
  const frameIndex = frameCount > 1 ? rawIdx % frameCount : 0;
  const sxSlice = frameIndex * frameW;

  // Crisp discrete integer anchor offsets only (zero jelly squash/stretch or rubber tilt)
  let ox = 0;
  let oy = 0;
  if (pose.state === 'idle') {
    oy = Math.floor(tClock / 0.52) % 2 === 1 ? 1 : 0;
  } else if (pose.state === 'walk') {
    if (pose.strideStep === 0) ox = -1;
    else if (pose.strideStep === 1) oy = -2;
    else if (pose.strideStep === 2) ox = 1;
    else oy = -2;
  } else if (pose.state === 'windup') {
    ox = poseInput?.motionAction === 'cast' ? -2 : -3;
    oy = 1;
  } else if (pose.state === 'cast') {
    ox = 2;
    oy = -2;
  } else if (pose.state === 'attack' || pose.state === 'strike') {
    ox = 4;
    oy = 0;
  } else if (pose.state === 'recover') {
    ox = pose.t < 0.55 ? 2 : 0;
  } else if (pose.state === 'dash') {
    ox = 3;
    oy = -2;
  } else if (pose.state === 'hit') {
    ox = -4;
    oy = 0;
  } else if (pose.state === 'stun') {
    ox = Math.floor(tClock / 0.14) % 2 === 0 ? -1 : 1;
    oy = 1;
  }

  const scaledOx = Math.round(ox * scaleRatio);
  const scaledOy = Math.round(oy * scaleRatio);
  const liftPx = Math.max(0, -oy) + (pose.zHeight || 0);

  ctx.save();
  ctx.imageSmoothingEnabled = false;

  // Stationary grounded floor contact shadow directly beneath stance
  if (options.drawShadow !== false) {
    const shadowScale = Math.max(0.65, 1 - Math.max(0, (pose.zHeight || 0) + Math.max(0, -oy - 1)) * 0.015);
    ctx.fillStyle = 'rgba(8, 6, 12, 0.46)';
    ctx.beginPath();
    ctx.ellipse(
      x,
      y + 2,
      Math.round(sizePx * spec.shadowWidthFrac * shadowScale),
      Math.round(sizePx * 0.15 * shadowScale),
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();
  }

  const baseAlpha = pose.stealth ? 0.52 : 1;
  const baseY = Math.round(y - (pose.zHeight || 0) * scaleRatio);
  const facingDir = pose.flip ? -1 : 1;
  const rollRot =
    poseInput?.spinTimer > 0 && poseInput?.spinType === 'roll' ? pose.bodyRot || 0 : 0;
  const spinScaleX =
    poseInput?.spinTimer > 0 && poseInput?.spinType === 'horizontal' ? pose.sx : 1;

  const drawBodyAt = (posX, posY, alphaMult, useFlash) => {
    ctx.save();
    ctx.globalAlpha = baseAlpha * alphaMult;
    ctx.imageSmoothingEnabled = false;
    ctx.translate(Math.round(posX), Math.round(posY));
    ctx.scale(facingDir, 1);
    ctx.translate(scaledOx, scaledOy);
    if (rollRot) ctx.rotate(rollRot);
    if (spinScaleX !== 1) ctx.scale(spinScaleX, 1);

    ctx.save();
    if (spec.baseFlip) ctx.scale(-1, 1);
    const drawX = -Math.round(drawW * spec.footFracX);
    const drawTopY = -drawH + 2;
    const srcImg = useFlash && entry.flashCanvas ? entry.flashCanvas : img;
    const handAnchor = spec.handAnchors?.[frameIndex] || null;
    const headAnchor = spec.headAnchors?.[frameIndex] || null;
    const hasEqObj = Boolean(eq && typeof eq === 'object');
    const mainItem = hasEqObj ? eq.MainHand || null : null;
    const offItem = hasEqObj ? eq.OffHand || null : null;
    const helmItem = hasEqObj ? eq.Helmet || null : null;

    const showMainWeapon = Boolean(handAnchor?.main && (hasEqObj ? mainItem : true));
    const showOffWeapon = Boolean(handAnchor?.off && (hasEqObj ? offItem : true));
    const showHelmet = Boolean(headAnchor && helmItem);

    const mainKey = showMainWeapon ? resolveEquippedGearSpriteKey(mainItem, 'MainHand', classId) : null;
    const offKey = showOffWeapon ? resolveEquippedGearSpriteKey(offItem, 'OffHand', classId) : null;
    const offMeta = offKey ? GEAR_SPRITE_META[offKey] : null;
    const offInFront = Boolean(offMeta?.isShield || handAnchor?.off?.behind === false);

    if (showOffWeapon && !offInFront) {
      drawAnchoredGearSprite(ctx, offKey, handAnchor.off, drawX, drawTopY, drawW, drawH, useFlash, offItem);
    }
    ctx.drawImage(
      srcImg,
      sxSlice,
      0,
      frameW,
      frameH,
      drawX,
      drawTopY,
      drawW,
      drawH
    );
    if (showHelmet) {
      drawAnchoredGearSprite(ctx, 'helm_iron', headAnchor, drawX, drawTopY, drawW, drawH, useFlash, helmItem);
    }
    if (showMainWeapon) {
      drawAnchoredGearSprite(ctx, mainKey, handAnchor.main, drawX, drawTopY, drawW, drawH, useFlash, mainItem);
    }
    if (showOffWeapon && offInFront) {
      drawAnchoredGearSprite(ctx, offKey, handAnchor.off, drawX, drawTopY, drawW, drawH, useFlash, offItem);
    }
    ctx.restore();

    // Procedural windup anticipation, release slash/cast bursts, and hit impact sparks
    if (!useFlash && alphaMult >= 0.99) {
      if (pose.state === 'windup') {
        drawPixelWindupCue(ctx, spec, scaleRatio, poseInput?.motionAction === 'cast', pose.t);
      } else if (
        pose.state === 'attack' ||
        pose.state === 'strike' ||
        pose.state === 'cast' ||
        (pose.state === 'recover' && pose.t < 0.35 && poseInput?.motionAction !== 'backstep')
      ) {
        drawPixelCombatActionCue(ctx, spec, scaleRatio, pose, poseInput);
      } else if (pose.state === 'idle' && Math.floor(tClock * 2.0) % 4 === 0) {
        drawPixelDot(ctx, 18 * scaleRatio, -58 * scaleRatio, 1, spec.vfx.bright, spec.vfx.outline);
      }
    } else if (useFlash && (pose.state === 'hit' || pose.hitFlash)) {
      drawPixelHitSparks(ctx, spec, scaleRatio);
    }

    ctx.restore();
  };

  // Dash ghost afterimage behind travel direction
  if (pose.state === 'dash') {
    drawBodyAt(x - facingDir * Math.round(9 * scaleRatio), baseY, 0.28, false);
  }

  drawBodyAt(x, baseY, 1, Boolean(pose.hitFlash || pose.state === 'hit'));

  // Orbiting pixel stun stars when stunned
  if (pose.state === 'stun') {
    const starY = baseY - drawH + Math.round(6 * scaleRatio);
    for (let i = 0; i < 2; i++) {
      const a = tClock * 5.2 + i * Math.PI;
      const sx = Math.round(x + Math.cos(a) * Math.round(15 * scaleRatio));
      const sy = Math.round(starY + Math.sin(a) * Math.round(4 * scaleRatio));
      drawPixelDot(ctx, sx, sy, 3, i === 0 ? '#fde047' : '#ffffff', OUTLINE);
    }
  }

  ctx.restore();
}

/**
 * Draws the reference-guided 3/4 isometric Ragnarok Online × Diablo III hero rig
 * with integer-snapped pixel scaling (imageSmoothingEnabled = false), modular 7-slot
 * equipment attachments, grounded contact shadow, and clean non-wobbly poses.
 */
export function drawHeroArticulated(ctx, classId, poseInput = {}, eq = null, options = {}) {
  const id = classId === 'hero' ? 'warrior' : (classId || 'warrior');
  const pose = computeHeroPose(poseInput, options.time || 0, options);

  warmHeroRefSprites();
  const hasMultiFrameStrip = Boolean(HERO_REF_SPECS[id]?.frames > 1 && HERO_REF_SPRITE_URLS[id]);

  if (hasMultiFrameStrip && HERO_VISUAL_CONFIG.useReferenceSprites) {
    const refEntry = getLoadedHeroRefSprite(id);
    if (refEntry) {
      drawHeroReferenceSprite(ctx, id, pose, poseInput, options, refEntry, eq);
      return;
    }
  }

  if (HERO_VISUAL_CONFIG.useProceduralRig128 && options.entity?.rigProfile && options.entity?.rigAnim) {
    const sizePx = options.sizePx || Math.round(62 * HERO_RENDER_SCALE); // 101px default
    const zoom = sizePx / 101;
    renderEntityRig(ctx, options.entity, options.x || 0, options.y || 0, zoom, 2, {
      drawShadow: options.drawShadow,
      stealth: pose.stealth,
      stun: pose.state === 'stun',
      dash: pose.state === 'dash',
      time: options.time || 0,
    });
    return;
  }

  const enableGearLayers = Boolean(options.dynamicGearLayering ?? HERO_VISUAL_CONFIG.dynamicGearLayering);

  if (!enableGearLayers && HERO_VISUAL_CONFIG.useReferenceSprites && HERO_REF_SPRITE_URLS[id]) {
    const refEntry = getLoadedHeroRefSprite(id);
    if (refEntry) {
      drawHeroReferenceSprite(ctx, id, pose, poseInput, options, refEntry, eq);
      return;
    }
  }

  const rig = getHeroPartRig(id);
  const activeEq = enableGearLayers ? eq : null;
  const sizePx = options.sizePx || Math.round(62 * HERO_RENDER_SCALE); // 101px default
  const scale = sizePx >= 76 ? Math.max(1, Math.round(sizePx / 50)) : sizePx / 50;
  const x = Math.round(options.x || 0);
  const y = Math.round(options.y || 0);

  ctx.save();
  ctx.imageSmoothingEnabled = false;

  // Grounded contact shadow directly under boots (independent of body tilt/stretch)
  if (options.drawShadow !== false) {
    const shadowScale = Math.max(0.55, 1 - (pose.hop + pose.zHeight) * 0.02);
    ctx.fillStyle = 'rgba(8, 6, 12, 0.46)';
    ctx.beginPath();
    ctx.ellipse(
      x,
      y + 2,
      Math.round(sizePx * 0.34 * shadowScale),
      Math.round(sizePx * 0.16 * shadowScale),
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();
  }

  const drawRigLayers = (targetCtx, originX, originY) => {
    targetCtx.save();
    targetCtx.imageSmoothingEnabled = false;
    targetCtx.translate(Math.round(originX), Math.round(originY));
    if (pose.bodyRot) targetCtx.rotate(pose.bodyRot);
    targetCtx.scale((pose.flip ? -1 : 1) * pose.sx, pose.sy);

    const drawPart = (part, ox = 0, oy = 0, rot = 0) => {
      if (!part) return;
      targetCtx.save();
      targetCtx.translate(
        Math.round((part.x - 26 + ox) * scale),
        Math.round((part.y - 50 + oy) * scale)
      );
      if (rot) targetCtx.rotate(rot);
      targetCtx.drawImage(
        part.canvas,
        Math.round(-part.pivotX * scale),
        Math.round(-part.pivotY * scale),
        Math.round(part.canvas.width * scale),
        Math.round(part.canvas.height * scale)
      );
      targetCtx.restore();
    };

    const drawGearOverlay = (anchorPart, gearPart, ox = 0, oy = 0, rot = 0) => {
      if (!anchorPart || !gearPart) return;
      targetCtx.save();
      targetCtx.translate(
        Math.round((anchorPart.x - 26 + ox) * scale),
        Math.round((anchorPart.y - 50 + oy) * scale)
      );
      if (rot) targetCtx.rotate(rot);
      targetCtx.drawImage(
        gearPart.canvas,
        Math.round(-gearPart.pivotX * scale),
        Math.round(-gearPart.pivotY * scale),
        Math.round(gearPart.canvas.width * scale),
        Math.round(gearPart.canvas.height * scale)
      );
      targetCtx.restore();
    };

    const ohItem = activeEq?.OffHand;
    const mhItem = activeEq?.MainHand;
    const quiverOnBack = ohItem && ohItem.subtype === 'Quiver' && mhItem?.subtype === 'Bow';

    // 1. Billowing Split Cloak (plus back-mounted Quiver when Bow is equipped)
    drawPart(rig.cloak, pose.cloakOx + pose.bodyOx, pose.bodyOy);
    if (quiverOnBack) {
      drawGearOverlay(
        rig.torso,
        getEquippedOffHandPart(ohItem),
        -4 + pose.cloakOx + pose.bodyOx,
        -2 + pose.bodyOy,
        -0.3
      );
    }

    // 2. Far-side Main Arm & Angled Main-Hand Weapon (behind torso/pauldron in 3/4 stance)
    drawPart(rig.mainArm, pose.bodyOx, pose.bodyOy, pose.mainArmRot);
    if (activeEq?.Gloves) {
      drawGearOverlay(rig.mainArm, getEquippedGlovePart(activeEq.Gloves), pose.bodyOx, pose.bodyOy, pose.mainArmRot);
    }
    if (mhItem) {
      drawGearOverlay(
        rig.mainHand,
        getEquippedWeaponPart(mhItem),
        pose.weaponOx + pose.bodyOx,
        pose.weaponOy + pose.bodyOy,
        pose.weaponRot
      );
    } else {
      drawPart(rig.mainHand, pose.weaponOx + pose.bodyOx, pose.weaponOy + pose.bodyOy, pose.weaponRot);
    }

    // 3. Staggered 3/4 Legs & Boots (rear right leg first, then front left leg)
    if (activeEq?.Boots) {
      drawGearOverlay(rig.legR, getEquippedBootPart(activeEq.Boots, true), pose.legROx, pose.legROy);
      drawGearOverlay(rig.legL, getEquippedBootPart(activeEq.Boots, false), pose.legLOx, pose.legLOy);
    } else {
      drawPart(rig.legR, pose.legROx, pose.legROy);
      drawPart(rig.legL, pose.legLOx, pose.legLOy);
    }

    // 4. Sculpted 3/4 Torso, Integrated Gorget, Overlapping Pauldrons, Belt & Tabard
    if (activeEq?.Chest) {
      drawGearOverlay(rig.torso, getEquippedChestPart(activeEq.Chest, id), pose.bodyOx, pose.bodyOy);
    } else {
      drawPart(rig.torso, pose.bodyOx, pose.bodyOy);
    }
    if (activeEq?.Amulet) {
      const { pal, rar } = resolveGearVisualStyle(activeEq.Amulet);
      const ax = rig.torso.x - 26 + pose.bodyOx;
      const ay = rig.torso.y - 50 + pose.bodyOy;
      targetCtx.fillStyle = '#fde047';
      targetCtx.fillRect(Math.round((ax - 4) * scale), Math.round((ay - 6) * scale), Math.round(2 * scale), Math.round(1 * scale));
      targetCtx.fillRect(Math.round((ax + 2) * scale), Math.round((ay - 6) * scale), Math.round(2 * scale), Math.round(1 * scale));
      targetCtx.fillRect(Math.round((ax - 3) * scale), Math.round((ay - 5) * scale), Math.round(6 * scale), Math.round(1 * scale));
      targetCtx.fillStyle = OUTLINE;
      targetCtx.fillRect(Math.round((ax - 2) * scale), Math.round((ay - 4) * scale), Math.round(4 * scale), Math.round(4 * scale));
      targetCtx.fillStyle = activeEq.Amulet.variant && activeEq.Amulet.variant !== 'base' ? pal.mid : rar.color;
      targetCtx.fillRect(Math.round((ax - 1) * scale), Math.round((ay - 3) * scale), Math.round(2 * scale), Math.round(2 * scale));
      if (Math.sin((options.time || 0) * 4.2) > 0.15) {
        targetCtx.fillStyle = '#ffffff';
        targetCtx.fillRect(Math.round((ax - 1) * scale), Math.round((ay - 3) * scale), Math.round(1 * scale), Math.round(1 * scale));
      }
    }

    // 5. Tall Sculpted 3/4 Head / Greathelm (anchored solidly into gorget: zero neck gap)
    if (activeEq?.Helmet) {
      const helmPart = getEquippedHelmetPart(activeEq.Helmet, id);
      if (helmPart.replacesHead) {
        drawGearOverlay(rig.head, helmPart, pose.bodyOx, pose.bodyOy);
      } else {
        drawPart(rig.head, pose.bodyOx, pose.bodyOy);
        drawGearOverlay(rig.head, helmPart, pose.bodyOx, pose.bodyOy);
      }
    } else {
      drawPart(rig.head, pose.bodyOx, pose.bodyOy);
    }

    // 6. Foreground Off-Hand Arm & Beveled 3/4 Shield / Off-Hand
    drawPart(rig.offHandArm, pose.bodyOx, pose.bodyOy, pose.offArmRot);
    if (activeEq?.Gloves) {
      drawGearOverlay(rig.offHandArm, getEquippedGlovePart(activeEq.Gloves), pose.bodyOx, pose.bodyOy, pose.offArmRot);
    }
    if (ohItem && !quiverOnBack) {
      drawGearOverlay(
        rig.offHand,
        getEquippedOffHandPart(ohItem),
        pose.offhandOx + pose.bodyOx,
        pose.offhandOy + pose.bodyOy,
        pose.offhandRot
      );
    } else {
      drawPart(rig.offHand, pose.offhandOx + pose.bodyOx, pose.offhandOy + pose.bodyOy, pose.offhandRot);
    }

    targetCtx.restore();
  };

  if (pose.stealth) ctx.globalAlpha = 0.55;
  const drawY = Math.round(y - (pose.hop + pose.zHeight) * scale);

  if (pose.hitFlash) {
    const pad = Math.ceil(sizePx * 1.7);
    const scratch = getFlashScratchCanvas(pad, pad);
    const sctx = scratch.getContext('2d', { willReadFrequently: true });
    sctx.imageSmoothingEnabled = false;
    sctx.clearRect(0, 0, pad, pad);
    drawRigLayers(sctx, pad * 0.5, pad * 0.85);
    sctx.save();
    sctx.globalCompositeOperation = 'source-in';
    sctx.fillStyle = '#ffffff';
    sctx.fillRect(0, 0, pad, pad);
    sctx.restore();
    ctx.drawImage(scratch, 0, 0, pad, pad, Math.round(x - pad * 0.5), Math.round(drawY - pad * 0.85), pad, pad);
  } else {
    drawRigLayers(ctx, x, drawY);
  }

  // Orbiting pixel stun stars when stunned
  if (pose.state === 'stun') {
    const t = options.time || 0;
    for (let i = 0; i < 2; i++) {
      const a = t * 5.2 + i * Math.PI;
      const sx = Math.round(x + Math.cos(a) * 11 * scale);
      const sy = Math.round(drawY - 46 * scale + Math.sin(a) * 3 * scale);
      ctx.fillStyle = OUTLINE;
      ctx.fillRect(sx - 2, sy - 2, 5, 5);
      ctx.fillStyle = i === 0 ? '#fde047' : '#ffffff';
      ctx.fillRect(sx - 1, sy - 1, 3, 3);
    }
  }

  ctx.restore();
}

/**
 * Renders a crisp centered UI thumbnail for any selectable hero class.
 */
export function drawHeroThumb(canvas, classId) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const id = classId === 'hero' ? 'warrior' : (classId || 'warrior');
  const hasMultiFrameStrip = Boolean(HERO_REF_SPECS[id]?.frames > 1 && HERO_REF_SPRITE_URLS[id]);
  if (HERO_VISUAL_CONFIG.useProceduralRig128 && !hasMultiFrameStrip) {
    drawProceduralHeroThumb(canvas, id);
    return;
  }

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingEnabled = false;

  if (HERO_VISUAL_CONFIG.useReferenceSprites && HERO_REF_SPRITE_URLS[id]) {
    const refEntry = getLoadedHeroRefSprite(id);
    if (refEntry) {
      const img = refEntry.img;
      const spec = HERO_REF_SPECS[id];
      const { frameW, frameH } = resolveSpriteFrameLayout(refEntry, spec);
      const pad = 4;
      const availW = Math.max(12, canvas.width - pad * 2);
      const availH = Math.max(12, canvas.height - pad * 2);
      const fit = Math.min(availW / frameW, availH / frameH);
      const dw = Math.max(1, Math.round(frameW * fit));
      const dh = Math.max(1, Math.round(frameH * fit));
      const dx = Math.floor((canvas.width - dw) / 2);
      const dy = Math.floor((canvas.height - dh) / 2);
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      if (spec?.baseFlip) {
        ctx.translate(canvas.width, 0);
        ctx.scale(-1, 1);
      }
      ctx.drawImage(img, 0, 0, frameW, frameH, dx, dy, dw, dh);
      ctx.restore();
      return;
    }
    queueHeroThumbCallback(id, () => {
      drawHeroThumb(canvas, classId);
    });
  }

  drawHeroArticulated(
    ctx,
    id,
    { state: 'idle', time: 0 },
    null,
    {
      x: Math.round(canvas.width / 2),
      y: Math.round(canvas.height * 0.88),
      sizePx: Math.max(18, Math.round(canvas.height * 0.72)),
      drawShadow: false,
    }
  );
}
