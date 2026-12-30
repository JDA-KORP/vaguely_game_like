/**
 * 16-Bit Pixel Sprite Generator, Elemental Tint Engine, Hit-Flash Cache,
 * and SpriteForge PNG + JSON Importer.
 */

import { ENEMY_HEIGHT_TABLE_M, drawCompositeEnemyThumb } from './render/enemies.js';
import {
  HERO_RENDER_SCALE,
  HERO_SPRITE_BASE_PX,
  HERO_VISUAL_CONFIG,
  HERO_STRIP_FRAMES,
  HERO_STRIP_FRAME_INDEX,
  registerHeroStripSprite,
  computeHeroPose,
  drawHeroArticulated,
  drawHeroThumb,
} from './render/hero.js';
export {
  HERO_RENDER_SCALE,
  HERO_SPRITE_BASE_PX,
  HERO_VISUAL_CONFIG,
  HERO_STRIP_FRAMES,
  HERO_STRIP_FRAME_INDEX,
  registerHeroStripSprite,
  computeHeroPose,
  drawHeroArticulated,
  drawHeroThumb,
};

import falconStripUrl from '../assets/sprites/pets/falcon_strip4.webp';
import wolfStripUrl from '../assets/sprites/pets/wolf_strip4.webp';
import bearStripUrl from '../assets/sprites/pets/bear_strip4.webp';
import blackCatStripUrl from '../assets/sprites/pets/black_cat_strip4.webp';
import tomeStripUrl from '../assets/sprites/pets/tome_strip4.webp';
import skeletonVanguardStripUrl from '../assets/sprites/pets/skeleton_vanguard_strip4.webp';
import skeletonArcherStripUrl from '../assets/sprites/pets/skeleton_archer_strip4.webp';
import skeletonColossusStripUrl from '../assets/sprites/pets/skeleton_colossus_strip4.webp';

const OUTLINE_RGB = [27, 20, 26]; // #1b141a

const companionStripCache = new Map();

const COMPANION_SPRITE_CONFIG = {
  pet_falcon: { url: falconStripUrl, frames: 4, hoverStrip: true },
  pet_wolf: { url: wolfStripUrl, frames: 4, walkStrip: true, heightMult: 1.06, footOffsetPx: 3, shadowScale: 0.36 },
  pet_bear: { url: bearStripUrl, frames: 4, walkStrip: true, heightMult: 1.12, footOffsetPx: 4, shadowScale: 0.42 },
  pet_black_cat: { url: blackCatStripUrl, frames: 4, walkStrip: true, heightMult: 0.92, footOffsetPx: 3, shadowScale: 0.30 },
  pet_tome: { url: tomeStripUrl, frames: 4, hoverStrip: true, hoverSpeed: 4.4, hoverAmp: 4.0, hoverBase: 16, sizeMult: 0.80, cycleRate: 4.6 },
  holy_tome: { url: tomeStripUrl, frames: 4, hoverStrip: true, hoverSpeed: 4.4, hoverAmp: 4.0, hoverBase: 16, sizeMult: 0.80, cycleRate: 4.6 },
  skeleton: { url: skeletonVanguardStripUrl, frames: 4, walkStrip: true, heightMult: 1.06, footOffsetPx: 2, shadowScale: 0.28 },
  skeleton_archer: { url: skeletonArcherStripUrl, frames: 4, walkStrip: true, heightMult: 1.06, footOffsetPx: 2, shadowScale: 0.28 },
  skeleton_colossus: { url: skeletonColossusStripUrl, frames: 4, walkStrip: true, heightMult: 1.12, footOffsetPx: 3, shadowScale: 0.34 },
};

function buildCompanionFlashCanvas(img) {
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

function getLoadedCompanionStrip(id) {
  const cfg = COMPANION_SPRITE_CONFIG[id];
  if (!cfg || typeof Image === 'undefined') return null;
  let entry = companionStripCache.get(id);
  if (!entry) {
    const img = new Image();
    entry = { img, loaded: false, failed: false, frames: cfg.frames || 1, cfg, flashCanvas: null };
    companionStripCache.set(id, entry);
    img.onload = () => {
      entry.loaded = true;
      entry.flashCanvas = buildCompanionFlashCanvas(img);
      baseSpriteCache.delete(id);
      for (const k of Array.from(variantSpriteCache.keys())) {
        if (k.startsWith(`${id}:`)) variantSpriteCache.delete(k);
      }
    };
    img.onerror = () => {
      entry.failed = true;
    };
    img.src = cfg.url;
  }
  return entry.loaded && !entry.failed && entry.img.naturalWidth > 0 ? entry : null;
}

// Eagerly warm skeleton & falcon sprite textures so minions appear crisp on first summon
if (typeof Image !== 'undefined') {
  for (const key of Object.keys(COMPANION_SPRITE_CONFIG)) {
    getLoadedCompanionStrip(key);
  }
}

const HERO_CLASS_IDS = new Set([
  'hero',
  'warrior',
  'paladin',
  'ranger',
  'witch',
  'cleric',
  'assassin',
  'necromancer',
]);

const COMPANION_IDS = new Set([
  'skeleton',
  'skeleton_archer',
  'skeleton_colossus',
  'pet_falcon',
  'pet_wolf',
  'pet_bear',
  'pet_black_cat',
  'pet_tome',
  'holy_tome',
]);

const baseSpriteCache = new Map();
const variantSpriteCache = new Map();

/**
 * Generates crisp 16-bit procedural sprites with a 1px #1b141a outline.
 * Playable hero classes & companions use 52x52 (1.625x) articulated rigs.
 */
function buildProceduralSprite(id) {
  if (HERO_CLASS_IDS.has(id)) {
    const classId = id === 'hero' ? 'warrior' : id;
    const c = document.createElement('canvas');
    c.width = HERO_SPRITE_BASE_PX;
    c.height = HERO_SPRITE_BASE_PX;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.imageSmoothingEnabled = false;
    drawHeroArticulated(
      ctx,
      classId,
      { state: 'idle', time: 0 },
      null,
      { x: HERO_SPRITE_BASE_PX / 2, y: HERO_SPRITE_BASE_PX - 2, sizePx: HERO_SPRITE_BASE_PX, drawShadow: false }
    );
    return c;
  }
  if (COMPANION_IDS.has(id)) {
    const c = document.createElement('canvas');
    c.width = HERO_SPRITE_BASE_PX;
    c.height = HERO_SPRITE_BASE_PX;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.imageSmoothingEnabled = false;
    drawCompanionArticulated(
      ctx,
      id,
      { state: 'idle', time: 0 },
      { x: HERO_SPRITE_BASE_PX / 2, y: HERO_SPRITE_BASE_PX - 2, sizePx: HERO_SPRITE_BASE_PX, drawShadow: false }
    );
    return c;
  }

  const c = document.createElement('canvas');
  c.width = 32;
  c.height = 32;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingEnabled = false;

  const px = (x, y, w, h, color) => {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  };
  const dot = (x, y, color) => px(x, y, 1, 1, color);

  if (id === 'corpse') {
    // Persistent Fallen Enemy Corpse Marker (bones + skull on ground)
    px(8, 21, 14, 3, '#94a3b8');
    px(10, 19, 10, 4, '#cbd5e1');
    px(18, 17, 7, 7, '#e2e8f0');
    px(19, 20, 2, 2, '#1e293b');
    px(22, 20, 2, 2, '#1e293b');
    px(9, 24, 12, 2, '#64748b');
  } else if (id === 'goblin') {
    // Ears
    px(5, 9, 5, 3, '#5da346');
    px(22, 9, 5, 3, '#5da346');
    // Head
    px(10, 8, 12, 10, '#6bbf4e');
    px(12, 11, 3, 2, '#ffeb3b');
    px(17, 11, 3, 2, '#ffeb3b');
    px(13, 15, 6, 2, '#b82b39'); // fang grin
    px(14, 15, 1, 1, '#ffffff');
    px(17, 15, 1, 1, '#ffffff');
    // Body
    px(11, 18, 10, 8, '#7a4b2a');
    px(12, 19, 8, 6, '#9c6238');
    // Feet
    px(11, 26, 3, 3, '#4c8c38');
    px(18, 26, 3, 3, '#4c8c38');
    // Rusty dagger
    px(22, 16, 4, 2, '#cbd5e1');
  } else if (id === 'slime') {
    // Blob body
    px(7, 16, 18, 12, '#3d994c');
    px(9, 12, 14, 15, '#58c962');
    px(11, 9, 10, 6, '#7be67a');
    // Specular highlight
    px(11, 12, 4, 3, '#c4ffba');
    // Angry eyes
    px(11, 18, 3, 3, '#1f2937');
    px(18, 18, 3, 3, '#1f2937');
    px(12, 19, 1, 1, '#facc15');
    px(19, 19, 1, 1, '#facc15');
    // Toxic bubbles
    px(6, 24, 3, 3, '#7be67a');
    px(23, 22, 3, 3, '#7be67a');
  } else if (id === 'golem') {
    // Broad iron shoulders
    px(5, 10, 22, 12, '#64748b');
    px(7, 11, 18, 10, '#94a3b8');
    // Head
    px(11, 5, 10, 6, '#7c8ca3');
    px(13, 7, 6, 2, '#ff7b29'); // furnace visor
    // Chest core
    px(14, 14, 4, 4, '#ff9f43');
    // Heavy arms & legs
    px(4, 16, 5, 10, '#475569');
    px(23, 16, 5, 10, '#475569');
    px(9, 22, 5, 7, '#475569');
    px(18, 22, 5, 7, '#475569');
  } else if (id === 'wraith') {
    // Hooded cloak
    px(10, 6, 12, 10, '#4f46e5');
    px(12, 8, 8, 7, '#1e1b4b');
    px(13, 11, 2, 2, '#6ce3ff');
    px(17, 11, 2, 2, '#6ce3ff');
    // Floating tattered robe
    px(9, 16, 14, 9, '#6366f1');
    px(11, 17, 10, 7, '#818cf8');
    px(9, 25, 3, 4, '#4f46e5');
    px(14, 25, 4, 5, '#4f46e5');
    px(20, 25, 3, 4, '#4f46e5');
  } else if (id === 'wolf') {
    // D2-style Mercenary Hound-Knight
    // Ears
    px(9, 6, 4, 5, '#c96128');
    px(19, 6, 4, 5, '#c96128');
    // Head
    px(10, 9, 12, 9, '#e27b36');
    px(11, 14, 10, 4, '#f5ece0');
    px(12, 12, 2, 2, '#1b141a');
    px(18, 12, 2, 2, '#1b141a');
    // Gold mercenary scarf
    px(9, 18, 14, 3, '#f5c542');
    // Armored tunic
    px(10, 21, 12, 7, '#3b82f6');
    px(12, 21, 8, 6, '#60a5fa');
    // Paws
    px(10, 27, 4, 3, '#4b362d');
    px(18, 27, 4, 3, '#4b362d');
    // Spear
    px(24, 7, 2, 20, '#d6b37c');
    px(23, 5, 4, 4, '#e2e8f0');
  } else if (id === 'relic_blade') {
    // Runed Diablo-style broadsword: beveled steel, ember fuller, winged gold crossguard
    px(15, 2, 2, 2, '#f8fafc');
    px(14, 4, 4, 15, '#64748b');
    px(14, 4, 2, 15, '#cbd5e1'); // left bevel
    px(15, 4, 1, 14, '#f8fafc'); // specular edge
    px(15, 6, 2, 11, '#ea580c'); // ember fuller
    px(15, 7, 1, 8, '#fde047');
    px(9, 19, 14, 3, '#92400e'); // winged crossguard
    px(10, 19, 12, 2, '#d97706');
    px(11, 19, 10, 1, '#f5c542');
    px(14, 19, 4, 3, '#fbbf24');
    dot(15, 20, '#fef08a');
    px(14, 22, 4, 5, '#452715'); // grip
    px(15, 22, 2, 5, '#7c4a2d');
    px(13, 27, 6, 2, '#d97706'); // pommel
    px(15, 27, 2, 1, '#fef08a');
  } else if (id === 'relic_orb') {
    // Astral crystal focus orb in gilded filigree cradle
    px(9, 7, 14, 13, '#0284c7');
    px(10, 8, 12, 11, '#38bdf8');
    px(11, 9, 9, 8, '#7dd3fc');
    px(12, 10, 4, 4, '#e0f2fe');
    px(13, 11, 2, 2, '#ffffff');
    px(11, 20, 10, 3, '#92400e'); // gold cradle
    px(12, 20, 8, 2, '#f5c542');
    dot(15, 20, '#fef08a');
    px(9, 23, 14, 3, '#475569'); // base
    px(11, 23, 10, 2, '#94a3b8');
  } else if (id === 'relic_vial') {
    // Sanctum alchemical phial with silver collar & glowing emerald elixir
    px(13, 4, 6, 4, '#92400e'); // cork
    px(14, 4, 4, 3, '#d4a373');
    px(11, 8, 10, 3, '#64748b'); // silver collar
    px(12, 8, 8, 2, '#cbd5e1');
    px(8, 11, 16, 15, '#15803d'); // flask body
    px(9, 12, 14, 13, '#22c55e');
    px(11, 14, 10, 9, '#4ade80');
    px(11, 13, 4, 4, '#bbf7d0'); // specular glass
    px(12, 14, 2, 2, '#ffffff');
    px(10, 24, 12, 2, '#166534');
  } else if (id === 'gear_helmet') {
    // Visored knight's greathelm with gold trim & swept crest
    px(14, 3, 4, 4, '#b83244'); // crest
    px(15, 3, 2, 3, '#e64855');
    px(8, 7, 16, 16, '#334155');
    px(9, 8, 14, 14, '#64748b');
    px(10, 9, 12, 8, '#94a3b8');
    px(11, 9, 10, 3, '#cbd5e1');
    px(12, 10, 6, 1, '#f8fafc');
    px(10, 15, 12, 4, '#0f172a'); // dark visor slit
    px(12, 16, 2, 1, '#38bdf8');
    px(18, 16, 2, 1, '#38bdf8');
    px(15, 14, 2, 7, '#f5c542'); // gold nasal bar
    px(9, 21, 14, 2, '#d97706'); // collar rim
  } else if (id === 'gear_chest') {
    // Diablo-style layered plate cuirass with pauldrons & gold belt
    px(5, 8, 6, 6, '#475569'); // left pauldron
    px(6, 9, 4, 4, '#94a3b8');
    px(6, 9, 3, 1, '#e2e8f0');
    px(21, 8, 6, 6, '#475569'); // right pauldron
    px(22, 9, 4, 4, '#94a3b8');
    px(22, 9, 3, 1, '#e2e8f0');
    px(9, 8, 14, 16, '#334155');
    px(10, 9, 12, 13, '#64748b');
    px(11, 10, 10, 7, '#94a3b8');
    px(12, 11, 8, 3, '#cbd5e1');
    px(13, 11, 6, 1, '#f8fafc');
    px(15, 10, 2, 8, '#475569'); // sternum seam
    px(9, 19, 14, 3, '#92400e'); // belt
    px(10, 19, 12, 2, '#d97706');
    px(14, 19, 4, 3, '#f5c542');
    dot(15, 20, '#fef08a');
  } else if (id === 'gear_gloves') {
    // Articulated armored gauntlets with gilded cuffs
    px(6, 10, 8, 13, '#451a03');
    px(7, 11, 6, 10, '#78350f');
    px(8, 12, 4, 6, '#b45309');
    px(8, 12, 3, 2, '#d97706'); // knuckle highlight
    px(6, 19, 8, 3, '#d97706'); // cuff
    px(7, 19, 6, 2, '#f5c542');
    px(18, 10, 8, 13, '#451a03');
    px(19, 11, 6, 10, '#78350f');
    px(20, 12, 4, 6, '#b45309');
    px(20, 12, 3, 2, '#d97706');
    px(18, 19, 8, 3, '#d97706');
    px(19, 19, 6, 2, '#f5c542');
  } else if (id === 'gear_amulet') {
    // Linked gold chain & faceted gemstone pendant
    px(11, 5, 10, 2, '#d97706');
    px(10, 7, 2, 5, '#f5c542');
    px(20, 7, 2, 5, '#f5c542');
    px(12, 11, 8, 2, '#d97706');
    px(11, 13, 10, 11, '#92400e'); // gold bezel
    px(12, 14, 8, 9, '#f5c542');
    px(13, 15, 6, 7, '#0284c7'); // faceted gem
    px(14, 16, 4, 5, '#38bdf8');
    px(14, 16, 2, 2, '#e0f2fe');
    dot(14, 16, '#ffffff');
    px(15, 24, 2, 2, '#f5c542'); // filigree drop
  } else if (id === 'gear_shield') {
    // Heater/Tower shield with riveted rim & gold cross boss
    px(7, 6, 18, 17, '#334155');
    px(8, 7, 16, 15, '#64748b');
    px(10, 9, 12, 11, '#94a3b8');
    px(11, 10, 10, 4, '#cbd5e1');
    px(14, 10, 4, 10, '#d97706'); // gold cross
    px(15, 10, 2, 10, '#f5c542');
    px(11, 14, 10, 2, '#f5c542');
    dot(15, 14, '#fef08a');
    px(9, 22, 14, 3, '#475569');
    px(11, 24, 10, 2, '#334155');
    px(13, 25, 6, 2, '#1e293b');
  } else if (id === 'gear_quiver') {
    // Stitched leather quiver with 3 fletched arrows
    px(12, 4, 2, 6, '#15803d');
    px(12, 4, 1, 5, '#4ade80');
    px(15, 3, 2, 7, '#d97706');
    px(15, 3, 1, 6, '#f5c542');
    px(18, 4, 2, 6, '#15803d');
    px(18, 4, 1, 5, '#4ade80');
    px(10, 9, 12, 18, '#452715');
    px(11, 10, 10, 16, '#7c4a2d');
    px(13, 12, 6, 12, '#a47148');
    px(10, 13, 12, 2, '#d97706'); // brass band
    px(10, 22, 12, 2, '#d97706');
  } else if (id === 'gear_grimoire') {
    // Bound eldritch tome with metal clasps & glowing rune sigil
    px(7, 6, 18, 20, '#3b0764');
    px(8, 7, 16, 18, '#581c87');
    px(10, 9, 12, 14, '#7e22ce');
    px(12, 11, 8, 8, '#a855f7');
    px(14, 12, 4, 6, '#e9d5ff'); // rune sigil
    px(13, 14, 6, 2, '#e9d5ff');
    dot(15, 14, '#ffffff');
    px(22, 8, 3, 16, '#e2e8f0'); // page edges
    px(22, 11, 4, 3, '#f5c542'); // gold clasps
    px(22, 18, 4, 3, '#f5c542');
  } else if (id === 'gear_wand') {
    // Runed arcane wand with gold ferrule & starlight crystal
    px(14, 11, 4, 16, '#452715');
    px(15, 11, 2, 15, '#7c4a2d');
    px(13, 10, 6, 2, '#d97706'); // gold ferrule
    px(14, 10, 4, 1, '#f5c542');
    px(11, 4, 10, 7, '#7e22ce'); // crystal head
    px(12, 5, 8, 5, '#c084fc');
    px(14, 6, 4, 3, '#f3e8ff');
    dot(15, 7, '#ffffff');
  } else if (id === 'gear_mace') {
    // Flanged holy sunmace / morningstar
    px(14, 14, 4, 14, '#475569');
    px(15, 14, 2, 13, '#94a3b8');
    px(13, 25, 6, 2, '#d97706'); // pommel
    px(9, 4, 14, 11, '#92400e'); // flanged head
    px(10, 5, 12, 9, '#d97706');
    px(12, 6, 8, 7, '#f5c542');
    px(14, 8, 4, 3, '#fef08a');
    dot(15, 9, '#ffffff');
  } else if (id === 'gear_spear') {
    // Winged Templar partisan spear with diamond-bevel steel head
    px(15, 11, 2, 18, '#5c3a21');
    px(15, 12, 1, 16, '#a47148');
    px(12, 10, 8, 2, '#d97706'); // cross-lugs
    px(13, 10, 6, 1, '#f5c542');
    px(13, 4, 6, 6, '#64748b');
    px(14, 3, 4, 7, '#cbd5e1');
    px(15, 2, 2, 8, '#f8fafc');
    dot(15, 2, '#ffffff');
  } else if (id === 'gear_dagger') {
    // Curved assassin dirk with serrated fuller & crimson guard
    px(14, 4, 4, 14, '#64748b');
    px(14, 4, 2, 14, '#cbd5e1');
    px(15, 3, 1, 14, '#f8fafc');
    px(10, 18, 12, 2, '#881337');
    px(11, 18, 10, 1, '#be123c');
    px(14, 20, 4, 6, '#1e293b');
    px(15, 20, 2, 5, '#475569');
    px(13, 26, 6, 2, '#94a3b8');
  } else if (id === 'gear_bow') {
    // Recurve composite longbow with horn tips & taut string
    px(10, 4, 4, 24, '#5c3a21');
    px(11, 5, 3, 22, '#a47148');
    px(14, 5, 3, 4, '#7c4a2d');
    px(14, 23, 3, 4, '#7c4a2d');
    px(17, 6, 2, 3, '#d4a373'); // horn tips
    px(17, 23, 2, 3, '#d4a373');
    px(18, 8, 1, 16, '#e2e8f0'); // bowstring
    px(10, 14, 4, 4, '#d97706'); // grip wrap
  } else if (id === 'gear_axe') {
    // Bearded Viking battleaxe with double-bevel edge
    px(13, 6, 3, 22, '#5c3a21');
    px(14, 6, 2, 21, '#7c4a2d');
    px(13, 8, 4, 4, '#d97706'); // brass collar
    px(16, 6, 8, 10, '#475569');
    px(17, 7, 6, 8, '#94a3b8');
    px(21, 7, 3, 8, '#e2e8f0');
    px(23, 8, 1, 6, '#ffffff');
  } else if (id === 'gear_beret') {
    // Feathered ranger beret with gold clasp
    px(7, 12, 18, 9, '#1b4332');
    px(9, 10, 14, 9, '#2d6a4f');
    px(11, 11, 9, 5, '#40916c');
    px(13, 12, 5, 2, '#52b788');
    px(21, 6, 4, 6, '#cbd5e1'); // plume
    px(22, 5, 3, 4, '#f8fafc');
    px(20, 12, 3, 3, '#f5c542'); // gold clasp
  } else if (id === 'gear_crown') {
    // Royal arcane diadem with 3 spires & amethyst gem
    px(7, 15, 18, 6, '#92400e');
    px(8, 15, 16, 5, '#d97706');
    px(9, 10, 3, 6, '#f5c542');
    px(14, 7, 4, 9, '#fbbf24');
    px(20, 10, 3, 6, '#f5c542');
    px(15, 7, 2, 3, '#fef08a');
    px(14, 16, 4, 3, '#a855f7'); // central gem
    dot(15, 16, '#f3e8ff');
  } else if (id === 'gear_robe') {
    // Layered battle-mage vestments with gold stole & sleeve trim
    px(8, 7, 16, 18, '#2e054e');
    px(9, 8, 14, 16, '#4c1d95');
    px(11, 9, 10, 14, '#6d28d9');
    px(14, 9, 4, 13, '#d97706');
    px(15, 10, 2, 11, '#f5c542');
    px(6, 10, 4, 10, '#4c1d95');
    px(22, 10, 4, 10, '#4c1d95');
    px(6, 18, 4, 2, '#f5c542');
    px(22, 18, 4, 2, '#f5c542');
  } else if (id === 'gear_staff') {
    // Eldritch archmage staff with golden prongs & glowing amethyst orb
    px(15, 10, 2, 19, '#5c3a21');
    px(15, 10, 1, 18, '#7c4a2d');
    px(12, 8, 8, 3, '#d97706'); // golden prongs
    px(11, 3, 10, 7, '#7e22ce');
    px(12, 4, 8, 5, '#a855f7');
    px(14, 5, 4, 3, '#f3e8ff');
    dot(15, 6, '#ffffff');
  } else if (id === 'item_red_potion') {
    px(13, 5, 6, 4, '#d4a373');
    px(12, 9, 8, 3, '#cbd5e1');
    px(9, 12, 14, 14, '#b91c1c');
    px(11, 14, 10, 10, '#ef4444');
    px(12, 15, 4, 4, '#fecaca');
    px(13, 16, 2, 2, '#ffffff');
  } else if (id === 'item_blue_elixir') {
    px(13, 5, 6, 4, '#f5c542');
    px(12, 9, 8, 3, '#e2e8f0');
    px(9, 12, 14, 14, '#1d4ed8');
    px(11, 14, 10, 10, '#38bdf8');
    px(12, 15, 4, 4, '#e0f2fe');
    px(13, 16, 2, 2, '#ffffff');
  } else if (id === 'item_ember_shard') {
    px(14, 5, 4, 21, '#ea580c');
    px(11, 9, 10, 13, '#f97316');
    px(13, 11, 6, 9, '#fde047');
    px(14, 12, 3, 4, '#ffffff');
  } else if (id === 'item_soul_bone') {
    px(8, 12, 4, 4, '#cbd5e1');
    px(10, 14, 12, 4, '#f1f5f9');
    px(20, 16, 4, 4, '#cbd5e1');
    px(12, 15, 8, 2, '#2dd4bf');
  } else if (id === 'poring') {
    // Glossy pink Poring jelly dome
    px(7, 25, 18, 3, '#c04870');
    px(6, 17, 20, 9, '#f472a8');
    px(8, 12, 16, 12, '#ff8fc0');
    px(11, 9, 10, 5, '#ffa8cf');
    px(14, 7, 4, 3, '#ff8fc0'); // top droplet tip
    // Specular jelly highlight
    px(10, 12, 4, 3, '#ffd6ea');
    px(11, 13, 2, 1, '#ffffff');
    // Cute dot eyes & :3 mouth
    px(11, 18, 2, 2, '#1b141a');
    px(19, 18, 2, 2, '#1b141a');
    px(14, 20, 4, 1, '#9d174d');
    px(15, 21, 2, 1, '#f43f5e');
  } else if (id === 'poporing') {
    // Toxic green Poporing jelly dome
    px(7, 25, 18, 3, '#2f7a3e');
    px(6, 17, 20, 9, '#4ade80');
    px(8, 12, 16, 12, '#6ee787');
    px(11, 9, 10, 5, '#86efac');
    px(14, 7, 4, 3, '#6ee787');
    px(10, 12, 4, 3, '#dcfce7');
    px(11, 13, 2, 1, '#ffffff');
    px(11, 18, 2, 2, '#1b141a');
    px(19, 18, 2, 2, '#1b141a');
    px(14, 20, 4, 1, '#14532d');
    px(24, 13, 3, 3, '#86efac'); // toxic bubble
  } else if (id === 'angeling') {
    // Gold halo
    px(11, 3, 10, 2, '#fde047');
    px(13, 4, 6, 1, '#fef9c3');
    // Tiny angel wings
    px(3, 14, 4, 6, '#f8fafc');
    px(2, 16, 3, 4, '#e2e8f0');
    px(25, 14, 4, 6, '#f8fafc');
    px(27, 16, 3, 4, '#e2e8f0');
    // Pink poring body
    px(7, 25, 18, 3, '#c04870');
    px(6, 17, 20, 9, '#f472a8');
    px(8, 12, 16, 12, '#ff8fc0');
    px(11, 9, 10, 5, '#ffa8cf');
    px(10, 12, 4, 3, '#ffd6ea');
    px(11, 18, 2, 2, '#1b141a');
    px(19, 18, 2, 2, '#1b141a');
    px(14, 20, 4, 1, '#9d174d');
  } else if (id === 'fallen_shaman') {
    // Crimson impish shaman with horned skull mask & ember staff
    px(10, 15, 12, 11, '#7f1d1d');
    px(11, 16, 10, 9, '#b91c1c');
    px(11, 26, 3, 3, '#450a0a');
    px(18, 26, 3, 3, '#450a0a');
    // Horned skull mask
    px(10, 7, 12, 8, '#e2e8f0');
    px(8, 5, 3, 4, '#94a3b8');
    px(21, 5, 3, 4, '#94a3b8');
    px(12, 10, 2, 2, '#f97316'); // ember eyes
    px(18, 10, 2, 2, '#f97316');
    // Ember staff
    px(24, 6, 2, 22, '#5c3a21');
    px(22, 3, 6, 5, '#ea580c');
    px(24, 4, 2, 2, '#fde047');
  } else if (id === 'hell_imp') {
    // Compact horned crimson/ember imp
    px(9, 6, 3, 4, '#450a0a');
    px(20, 6, 3, 4, '#450a0a');
    px(10, 9, 12, 9, '#dc2626');
    px(12, 12, 2, 2, '#fde047');
    px(18, 12, 2, 2, '#fde047');
    px(13, 15, 6, 2, '#450a0a');
    px(10, 18, 12, 8, '#991b1b');
    px(7, 19, 3, 4, '#ef4444');
    px(22, 19, 3, 4, '#ef4444');
    px(11, 26, 3, 3, '#7f1d1d');
    px(18, 26, 3, 3, '#7f1d1d');
  } else if (id === 'hell_hound') {
    // Charred dark-red hound with ember eyes & spine spikes
    px(7, 13, 16, 9, '#450a0a');
    px(9, 14, 12, 7, '#7f1d1d');
    px(10, 10, 2, 3, '#f97316'); // spine spikes
    px(14, 10, 2, 3, '#f97316');
    px(4, 12, 4, 3, '#991b1b'); // tail
    px(18, 8, 8, 7, '#5c1010'); // head
    px(20, 5, 2, 3, '#991b1b'); // ear
    px(24, 5, 2, 3, '#991b1b');
    px(21, 10, 2, 2, '#fde047'); // ember eye
    px(22, 13, 5, 2, '#ef4444'); // jaw
    px(8, 22, 3, 6, '#3b0707');
    px(19, 22, 3, 6, '#3b0707');
  } else if (id === 'blood_fiend') {
    // Winged crimson gargoyle/demon with fangs
    px(3, 8, 7, 9, '#7f1d1d');
    px(22, 8, 7, 9, '#7f1d1d');
    px(5, 10, 5, 6, '#b91c1c');
    px(22, 10, 5, 6, '#b91c1c');
    px(10, 13, 12, 13, '#991b1b');
    px(12, 15, 8, 9, '#dc2626');
    px(11, 6, 10, 8, '#b91c1c'); // head
    px(10, 4, 2, 4, '#cbd5e1'); // horns
    px(20, 4, 2, 4, '#cbd5e1');
    px(13, 9, 2, 2, '#fde047');
    px(17, 9, 2, 2, '#fde047');
    px(13, 12, 1, 2, '#ffffff'); // fangs
    px(18, 12, 1, 2, '#ffffff');
    px(11, 26, 3, 3, '#450a0a');
    px(18, 26, 3, 3, '#450a0a');
  } else if (id === 'doom_knight') {
    // Obsidian horned plate armor, glowing red visor, notched greatsword
    px(10, 25, 4, 4, '#1e293b');
    px(18, 25, 4, 4, '#1e293b');
    px(8, 13, 16, 12, '#1f2430');
    px(10, 14, 12, 9, '#334155');
    px(14, 16, 4, 4, '#dc2626'); // blood sigil
    // Horned helm
    px(10, 5, 12, 9, '#1e293b');
    px(7, 3, 3, 5, '#94a3b8');
    px(22, 3, 3, 5, '#94a3b8');
    px(12, 9, 8, 3, '#090d14');
    px(13, 10, 2, 1, '#ef4444');
    px(17, 10, 2, 1, '#ef4444');
    // Notched greatsword
    px(24, 6, 3, 17, '#94a3b8');
    px(22, 19, 6, 2, '#dc2626');
    px(24, 21, 3, 4, '#450a0a');
  } else if (id === 'abyssal_fiend') {
    // Deep-violet/obsidian horned demon with glowing arcane chest rune
    px(8, 12, 16, 13, '#3b0764');
    px(10, 14, 12, 9, '#581c87');
    px(14, 16, 4, 4, '#e879f9'); // arcane core
    px(10, 5, 12, 8, '#4c1d95');
    px(7, 3, 3, 4, '#c084fc');
    px(22, 3, 3, 4, '#c084fc');
    px(12, 8, 2, 2, '#f0abfc');
    px(18, 8, 2, 2, '#f0abfc');
    px(5, 14, 4, 8, '#6b21a8');
    px(23, 14, 4, 8, '#6b21a8');
    px(10, 25, 4, 4, '#1e1b4b');
    px(18, 25, 4, 4, '#1e1b4b');
  } else if (id === 'bone_horror') {
    // Hulking skeletal horror with ribcage, horned skull, and bone cleaver
    px(10, 24, 4, 5, '#94a3b8');
    px(18, 24, 4, 5, '#94a3b8');
    px(8, 13, 16, 11, '#cbd5e1');
    px(10, 15, 12, 2, '#f1f5f9');
    px(11, 18, 10, 2, '#e2e8f0');
    px(12, 21, 8, 2, '#94a3b8');
    px(10, 5, 12, 8, '#f8fafc');
    px(7, 4, 3, 4, '#cbd5e1');
    px(22, 4, 3, 4, '#cbd5e1');
    px(12, 8, 2, 2, '#ef4444');
    px(18, 8, 2, 2, '#ef4444');
    px(24, 9, 4, 14, '#e2e8f0'); // bone cleaver
  } else if (id === 'prop_crate') {
    // Wooden crate with iron bands
    px(6, 8, 20, 18, '#7c4a2d');
    px(8, 10, 16, 14, '#a47148');
    px(6, 10, 20, 2, '#64748b'); // iron top band
    px(6, 22, 20, 2, '#64748b'); // iron bottom band
    px(10, 14, 12, 2, '#8b5a2b'); // plank seam
    px(10, 18, 12, 2, '#8b5a2b');
    px(8, 10, 2, 14, '#64748b');
    px(22, 10, 2, 14, '#64748b');
  } else if (id === 'prop_dummy') {
    // Straw/wood training dummy on cross post
    px(14, 19, 4, 9, '#7c4a2d'); // post
    px(10, 26, 12, 2, '#5c3a21'); // base
    px(7, 13, 18, 3, '#8b5a2b'); // crossbar
    px(11, 11, 10, 10, '#d97706'); // straw torso
    px(12, 12, 8, 8, '#f59e0b');
    px(12, 5, 8, 6, '#fbbf24'); // straw head
    px(14, 7, 1, 1, '#1b141a');
    px(17, 7, 1, 1, '#1b141a');
  } else if (id === 'prop_bush') {
    // Rounded leafy berry bush with bright berries
    px(6, 14, 20, 12, '#15803d');
    px(8, 10, 16, 13, '#22c55e');
    px(11, 8, 10, 6, '#4ade80');
    px(10, 14, 2, 2, '#f43f5e'); // berries
    px(18, 12, 2, 2, '#f43f5e');
    px(14, 19, 2, 2, '#fbbf24');
    px(21, 18, 2, 2, '#f43f5e');
  } else if (id === 'prop_urn') {
    // Cracked stone/blood urn
    px(11, 7, 10, 3, '#94a3b8'); // rim
    px(12, 10, 8, 2, '#64748b'); // neck
    px(8, 12, 16, 12, '#78716c'); // body
    px(10, 14, 12, 8, '#a8a29e');
    px(15, 14, 2, 6, '#44403c'); // crack
    px(11, 24, 10, 3, '#57534e'); // base
  } else if (id === 'prop_bone_cage') {
    // Ribcage / iron prison bars with skull
    px(6, 8, 20, 20, '#334155');
    px(8, 10, 16, 16, '#1e293b');
    px(9, 10, 2, 16, '#cbd5e1'); // bone bars
    px(15, 10, 2, 16, '#cbd5e1');
    px(21, 10, 2, 16, '#cbd5e1');
    px(12, 13, 8, 6, '#f1f5f9'); // trapped skull
    px(13, 15, 2, 2, '#ef4444');
    px(17, 15, 2, 2, '#ef4444');
  } else if (id === 'hopper') {
    // Bouncy emerald grasshopper/cricket (Ragnarok Fabre/Rocker vibe)
    px(18, 17, 6, 8, '#15803d'); // folded hind leg
    px(19, 18, 4, 6, '#22c55e');
    px(11, 15, 11, 8, '#16a34a'); // body
    px(12, 16, 9, 6, '#4ade80');
    px(13, 17, 6, 3, '#86efac');
    px(8, 13, 7, 7, '#15803d'); // head
    px(9, 14, 5, 5, '#4ade80');
    px(9, 15, 2, 2, '#1b141a'); // big eye
    dot(9, 15, '#ffffff');
    px(7, 9, 2, 4, '#22c55e'); // antennae
    px(11, 8, 2, 5, '#22c55e');
    px(11, 23, 2, 4, '#15803d'); // front legs
    px(16, 23, 2, 4, '#15803d');
    px(21, 24, 3, 3, '#166534');
  } else if (id === 'wisp') {
    // Luminous floating spirit orb / will-o'-the-wisp
    px(13, 4, 6, 4, '#38bdf8'); // rising flame tip
    px(14, 5, 4, 3, '#bae6fd');
    px(9, 8, 14, 14, '#0284c7'); // outer spirit aura
    px(10, 9, 12, 12, '#38bdf8');
    px(12, 11, 8, 8, '#e0f2fe'); // bright core
    px(13, 14, 2, 2, '#0f172a'); // eyes
    px(17, 14, 2, 2, '#0f172a');
    dot(13, 14, '#fef08a');
    dot(17, 14, '#fef08a');
    px(12, 22, 8, 4, '#0369a1'); // trailing wisps
    px(14, 25, 4, 3, '#38bdf8');
  } else if (id === 'boar') {
    // Stocky wild boar with bristled hide and curved ivory tusks
    px(7, 13, 17, 11, '#5c3a21'); // thick torso
    px(8, 14, 15, 8, '#7c4a2d');
    px(10, 11, 10, 3, '#3b2314'); // dorsal bristles
    px(11, 10, 6, 2, '#29170c');
    px(5, 16, 6, 7, '#7c4a2d'); // snout/head
    px(4, 18, 3, 4, '#d49a73'); // flat snout
    px(5, 20, 2, 3, '#fef3c7'); // ivory tusk
    px(8, 21, 2, 2, '#fef3c7');
    dot(8, 16, '#ef4444'); // fierce eye
    px(9, 24, 3, 4, '#29170c'); // hooves
    px(19, 24, 3, 4, '#29170c');
    px(24, 15, 2, 3, '#3b2314'); // tail
  } else if (id === 'bee') {
    // Plump striped killer hornet with translucent wings and stinger
    px(10, 7, 5, 6, '#e0f2fe'); // left wing
    px(17, 7, 5, 6, '#e0f2fe'); // right wing
    px(11, 8, 3, 4, '#bae6fd');
    px(18, 8, 3, 4, '#bae6fd');
    px(10, 13, 12, 10, '#f59e0b'); // striped abdomen
    px(11, 14, 10, 8, '#fbbf24');
    px(11, 16, 10, 2, '#1b141a'); // black stripes
    px(12, 20, 8, 2, '#1b141a');
    px(14, 23, 4, 4, '#334155'); // stinger
    px(15, 26, 2, 2, '#e2e8f0');
    px(11, 11, 10, 4, '#29170c'); // head
    px(12, 12, 2, 2, '#ef4444'); // compound eyes
    px(18, 12, 2, 2, '#ef4444');
  } else if (id === 'zombie') {
    // Shambling undead with tattered moss-gray rags and outstretched arms
    px(10, 6, 12, 8, '#6b7280'); // sunken head
    px(11, 7, 10, 6, '#9ca3af');
    px(12, 9, 2, 2, '#1b141a'); // hollow sockets
    px(18, 9, 2, 2, '#1b141a');
    dot(12, 9, '#a3e635');
    dot(18, 9, '#a3e635');
    px(10, 14, 12, 10, '#3f6212'); // tattered tunic
    px(11, 15, 10, 7, '#4d7c0f');
    px(13, 16, 6, 4, '#d1d5db'); // exposed ribs
    px(14, 17, 4, 1, '#4d7c0f');
    px(5, 15, 6, 3, '#9ca3af'); // outstretched arms
    px(21, 15, 6, 3, '#9ca3af');
    px(11, 24, 4, 5, '#4b5563'); // legs
    px(17, 24, 4, 5, '#4b5563');
  } else if (id === 'scavenger') {
    // Lean feral hyena/carcass-eater (D2 Fallen/Scavenger vibe)
    px(8, 15, 16, 8, '#7c2d12'); // lean hunched body
    px(9, 16, 13, 6, '#b45309');
    px(11, 13, 9, 3, '#451a03'); // spiked spine
    px(5, 12, 7, 7, '#9a3412'); // angular skull/jaw
    px(4, 16, 5, 3, '#ea580c'); // snout
    px(5, 18, 3, 1, '#fef3c7'); // fangs
    px(7, 13, 2, 2, '#fbbf24'); // glowing amber eye
    px(8, 9, 2, 4, '#7c2d12'); // pointed ears
    px(9, 23, 3, 6, '#451a03'); // legs
    px(19, 23, 3, 6, '#451a03');
    px(23, 16, 4, 2, '#7c2d12'); // tail
  } else if (id === 'armored_minion') {
    // Squat iron-plated hell-imp/footman with horned helm & spiked buckler
    px(9, 6, 14, 8, '#334155'); // horned helm
    px(10, 7, 12, 6, '#64748b');
    px(7, 4, 3, 4, '#cbd5e1'); // helm horns
    px(22, 4, 3, 4, '#cbd5e1');
    px(11, 10, 10, 2, '#0f172a'); // visor slit
    px(13, 10, 2, 1, '#ef4444');
    px(17, 10, 2, 1, '#ef4444');
    px(9, 14, 14, 10, '#475569'); // iron cuirass
    px(10, 15, 12, 7, '#94a3b8');
    px(5, 14, 5, 9, '#7f1d1d'); // spiked buckler
    px(6, 15, 3, 7, '#b91c1c');
    dot(7, 18, '#e2e8f0');
    px(22, 15, 4, 7, '#64748b'); // cleaver arm
    px(10, 24, 5, 5, '#1e293b'); // greaves
    px(17, 24, 5, 5, '#1e293b');
  } else if (id === 'pack_leader') {
    // Alpha horned chieftain with spiked mantle & crimson war-crest
    px(13, 2, 6, 4, '#dc2626'); // war crest
    px(8, 5, 16, 9, '#7f1d1d'); // horned head
    px(9, 6, 14, 7, '#b91c1c');
    px(6, 3, 3, 5, '#fef3c7'); // sweeping horns
    px(23, 3, 3, 5, '#fef3c7');
    px(11, 9, 3, 2, '#fbbf24'); // fierce eyes
    px(18, 9, 3, 2, '#fbbf24');
    px(7, 14, 18, 10, '#450a0a'); // spiked mantle & chest
    px(9, 15, 14, 8, '#991b1b');
    px(12, 16, 8, 5, '#f59e0b'); // gold chestplate
    px(5, 13, 4, 4, '#cbd5e1'); // shoulder spikes
    px(23, 13, 4, 4, '#cbd5e1');
    px(10, 24, 5, 5, '#1e293b');
    px(17, 24, 5, 5, '#1e293b');
  } else if (id === 'priest') {
    // Dark-robed cultist acolyte with hooded cowl & glowing violet rune staff
    px(10, 5, 12, 9, '#312e81'); // hooded cowl
    px(11, 6, 10, 7, '#4338ca');
    px(12, 8, 8, 5, '#0f172a'); // shadowed face
    px(13, 10, 2, 1, '#c084fc'); // glowing eyes
    px(17, 10, 2, 1, '#c084fc');
    px(8, 14, 16, 14, '#1e1b4b'); // flowing robes
    px(10, 15, 12, 12, '#312e81');
    px(14, 16, 4, 9, '#a855f7'); // stole / rune sash
    px(24, 7, 2, 20, '#78350f'); // rune staff
    px(22, 4, 6, 5, '#a855f7'); // staff orb
    px(23, 5, 4, 3, '#f3e8ff');
  } else if (id === 'brute') {
    // Hulking broad-shouldered ogre/mauler with massive fists & iron bracers
    px(10, 4, 12, 8, '#78350f'); // heavy brow head
    px(11, 5, 10, 6, '#a16207');
    px(12, 8, 2, 2, '#ef4444'); // eyes
    px(18, 8, 2, 2, '#ef4444');
    px(6, 12, 20, 12, '#713f12'); // massive torso
    px(8, 13, 16, 9, '#a16207');
    px(8, 21, 16, 3, '#334155'); // iron war belt
    px(14, 21, 4, 3, '#f59e0b');
    px(3, 14, 5, 10, '#854d0e'); // massive arms/fists
    px(24, 14, 5, 10, '#854d0e');
    px(3, 20, 5, 4, '#475569'); // iron bracers
    px(24, 20, 5, 4, '#475569');
    px(9, 24, 6, 5, '#422006'); // heavy legs
    px(17, 24, 6, 5, '#422006');
  } else if (id === 'demonic_slug') {
    // Stage-4 Slime metamorphosis: scab-covered, blistered crimson-obsidian demonic slug (instant aggro)
    px(10, 7, 3, 4, '#ef4444'); // dorsal spikes
    px(15, 6, 3, 5, '#dc2626');
    px(20, 8, 3, 4, '#ef4444');
    px(5, 12, 22, 13, '#450a0a'); // dark scabbed slug body
    px(6, 13, 20, 10, '#7f1d1d');
    px(8, 14, 15, 7, '#b91c1c');
    px(9, 16, 4, 3, '#1b141a'); // necrotic scabs
    px(17, 15, 5, 3, '#1b141a');
    px(7, 17, 3, 2, '#fef08a'); // blazing instant-aggro eyes
    px(12, 17, 3, 2, '#fef08a');
    dot(8, 17, '#ef4444');
    dot(13, 17, '#ef4444');
    px(6, 24, 19, 3, '#16a34a'); // toxic bile trail
  } else if (id === 'abyssal_mage') {
    // Floating horned abyssal warlock with void robes & crackling orb
    px(8, 3, 3, 5, '#f43f5e'); // horns
    px(21, 3, 3, 5, '#f43f5e');
    px(10, 6, 12, 8, '#3b0764'); // void hood
    px(12, 9, 8, 4, '#0f172a');
    px(13, 10, 2, 2, '#f43f5e'); // crimson eyes
    px(17, 10, 2, 2, '#f43f5e');
    px(8, 14, 16, 13, '#581c87'); // tattered void robes
    px(10, 15, 12, 10, '#7e22ce');
    px(13, 17, 6, 6, '#c084fc'); // arcane sigil
    px(3, 14, 5, 5, '#a855f7'); // crackling orb
    px(4, 15, 3, 3, '#fdf4ff');
  } else if (id === 'pit_brute') {
    // Massive horned Hellforge juggernaut with molten chest cracks
    px(6, 3, 4, 6, '#cbd5e1'); // massive horns
    px(22, 3, 4, 6, '#cbd5e1');
    px(10, 5, 12, 7, '#450a0a'); // head
    px(12, 8, 2, 2, '#fb923c'); // molten eyes
    px(18, 8, 2, 2, '#fb923c');
    px(5, 12, 22, 13, '#292524'); // obsidian torso
    px(7, 13, 18, 10, '#44403c');
    px(13, 14, 6, 7, '#ea580c'); // molten chest fissure
    px(14, 15, 4, 5, '#fde047');
    px(2, 14, 5, 10, '#7f1d1d'); // spiked gauntlets
    px(25, 14, 5, 10, '#7f1d1d');
    px(8, 25, 6, 4, '#1c1917');
    px(18, 25, 6, 4, '#1c1917');
  } else if (id === 'boss_monarch') {
    // Towering crowned Abyssal Monarch boss with twin horns, gilded plate & crimson cape
    px(4, 11, 24, 17, '#4c0519'); // sweeping crimson cape
    px(6, 12, 20, 14, '#881337');
    px(6, 2, 4, 7, '#f59e0b'); // sweeping gilded horns
    px(22, 2, 4, 7, '#f59e0b');
    px(10, 4, 12, 4, '#fbbf24'); // monarch crown
    px(10, 7, 12, 7, '#1e293b'); // obsidian helm
    px(12, 10, 3, 2, '#ef4444'); // blazing boss eyes
    px(17, 10, 3, 2, '#ef4444');
    px(8, 14, 16, 10, '#334155'); // gilded plate
    px(10, 15, 12, 8, '#475569');
    px(13, 16, 6, 5, '#f59e0b'); // gold crest
    px(9, 24, 6, 5, '#0f172a');
    px(17, 24, 6, 5, '#0f172a');
  } else if (id === 'den_nest') {
    // Corrupted monster den / twisted bone-and-bramble nest mound
    px(4, 16, 24, 10, '#3b2314'); // earthen mound
    px(6, 13, 20, 11, '#5c3a21');
    px(9, 10, 14, 7, '#7c4a2d');
    px(11, 15, 10, 8, '#1b141a'); // dark burrow opening
    px(13, 17, 6, 4, '#a855f7'); // glowing corruption fissure
    px(7, 12, 3, 5, '#e2e8f0'); // jutting bone spikes
    px(22, 12, 3, 5, '#e2e8f0');
  } else if (id === 'boss_altar_distinct') {
    // Distinct ritual boss altar / obsidian obelisk with crimson rune circle
    px(6, 22, 20, 6, '#334155'); // stone dais
    px(8, 20, 16, 4, '#475569');
    px(11, 6, 10, 15, '#1e293b'); // obsidian obelisk
    px(12, 7, 8, 13, '#334155');
    px(14, 9, 4, 8, '#ef4444'); // glowing crimson sigil
    px(15, 10, 2, 6, '#fef08a');
    px(13, 2, 6, 4, '#f43f5e'); // floating crown crystal
  } else {
    // relic_boots: winged greave boots with shin plates, gold cuffs & grounded soles
    px(9, 10, 6, 14, '#0369a1');
    px(10, 11, 4, 11, '#38bdf8');
    px(11, 12, 2, 7, '#7dd3fc');
    px(17, 10, 6, 14, '#0369a1');
    px(18, 11, 4, 11, '#38bdf8');
    px(19, 12, 2, 7, '#7dd3fc');
    // Gold cuff & wing trim
    px(9, 10, 6, 3, '#d97706');
    px(10, 10, 4, 2, '#f5c542');
    px(17, 10, 6, 3, '#d97706');
    px(18, 10, 4, 2, '#f5c542');
    px(7, 11, 2, 3, '#f8fafc'); // boot wings
    px(23, 11, 2, 3, '#f8fafc');
    // Grounded toes & dark soles
    px(7, 22, 8, 4, '#0284c7');
    px(8, 22, 5, 2, '#38bdf8');
    px(17, 22, 8, 4, '#0284c7');
    px(19, 22, 5, 2, '#38bdf8');
    px(7, 26, 8, 2, '#1e293b');
    px(17, 26, 8, 2, '#1e293b');
  }

  return addOutlineToCanvas(c);
}

function addOutlineToCanvas(srcCanvas) {
  const w = srcCanvas.width;
  const h = srcCanvas.height;
  const ctx = srcCanvas.getContext('2d', { willReadFrequently: true });
  const img = ctx.getImageData(0, 0, w, h);
  const src = img.data;
  const out = new Uint8ClampedArray(src);

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      if (src[idx + 3] > 0) continue;
      const neighbor =
        (x > 0 && src[idx - 4 + 3] > 0) ||
        (x < w - 1 && src[idx + 4 + 3] > 0) ||
        (y > 0 && src[idx - w * 4 + 3] > 0) ||
        (y < h - 1 && src[idx + w * 4 + 3] > 0);
      if (neighbor) {
        out[idx] = OUTLINE_RGB[0];
        out[idx + 1] = OUTLINE_RGB[1];
        out[idx + 2] = OUTLINE_RGB[2];
        out[idx + 3] = 255;
      }
    }
  }

  ctx.putImageData(new ImageData(out, w, h), 0, 0);
  return srcCanvas;
}

/**
 * Registers a user-imported PNG canvas under a unique sprite key.
 */
export function registerCustomSprite(key, imgElement) {
  const c = document.createElement('canvas');
  c.width = imgElement.naturalWidth || imgElement.width || 64;
  c.height = imgElement.naturalHeight || imgElement.height || 64;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(imgElement, 0, 0, c.width, c.height);
  baseSpriteCache.set(key, c);
  // Invalidate any cached tints for this key
  for (const k of Array.from(variantSpriteCache.keys())) {
    if (k.startsWith(`${key}::`)) variantSpriteCache.delete(k);
  }
  return c;
}

export function getBaseSprite(spriteKey) {
  if (!baseSpriteCache.has(spriteKey)) {
    baseSpriteCache.set(spriteKey, buildProceduralSprite(spriteKey));
  }
  return baseSpriteCache.get(spriteKey);
}

/**
 * Applies Ragnarok-style 16-bit elemental tint passes (preserving #1b141a outline).
 */
export function getTintedSprite(spriteKey, variant = 'base') {
  const cacheKey = `${spriteKey}::${variant}`;
  if (variantSpriteCache.has(cacheKey)) {
    return variantSpriteCache.get(cacheKey);
  }

  const base = getBaseSprite(spriteKey);
  if (!variant || variant === 'base') {
    variantSpriteCache.set(cacheKey, base);
    return base;
  }

  const c = document.createElement('canvas');
  c.width = base.width;
  c.height = base.height;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(base, 0, 0);

  const img = ctx.getImageData(0, 0, c.width, c.height);
  const d = img.data;

  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] === 0) continue;
    const r = d[i], g = d[i + 1], b = d[i + 2];
    // Keep #1b141a outline crisp
    if (r === 27 && g === 20 && b === 26) continue;

    const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    let nr = r, ng = g, nb = b;

    if (variant === 'cryo') {
      nr = r * 0.58 + lum * 42 + 12;
      ng = g * 0.86 + lum * 62 + 18;
      nb = b * 1.05 + lum * 78 + 38;
    } else if (variant === 'pyro') {
      nr = r * 1.12 + lum * 74 + 34;
      ng = g * 0.72 + lum * 54 + 6;
      nb = b * 0.42 + lum * 16;
    } else if (variant === 'arcane') {
      nr = r * 0.86 + lum * 66 + 26;
      ng = g * 0.54 + lum * 32 + 8;
      nb = b * 1.10 + lum * 84 + 36;
    } else if (variant === 'blight') {
      nr = r * 0.72 + lum * 28 + 10;
      ng = g * 1.06 + lum * 56 + 18;
      nb = b * 0.64 + lum * 32 + 16;
    } else if (variant === 'abyss') {
      nr = r * 1.10 + lum * 48 + 24;
      ng = g * 0.42 + lum * 16;
      nb = b * 0.78 + lum * 36 + 18;
    }

    d[i] = Math.max(0, Math.min(255, Math.round(nr)));
    d[i + 1] = Math.max(0, Math.min(255, Math.round(ng)));
    d[i + 2] = Math.max(0, Math.min(255, Math.round(nb)));
  }

  ctx.putImageData(img, 0, 0);
  variantSpriteCache.set(cacheKey, c);
  return c;
}



/**
 * Helper to draw a sprite centered & crisp inside a small UI thumbnail canvas.
 * Delegates enemy archetypes/bosses to the procedural composite enemy renderer.
 */
export function drawSpriteThumb(canvas, spriteKey, variant = 'base', stageIndex = 0, modifiers = []) {
  if (HERO_CLASS_IDS.has(spriteKey)) {
    drawHeroThumb(canvas, spriteKey);
    return;
  }
  if (
    spriteKey &&
    (Object.prototype.hasOwnProperty.call(ENEMY_HEIGHT_TABLE_M, spriteKey) ||
      String(spriteKey).startsWith('boss_'))
  ) {
    drawCompositeEnemyThumb(canvas, spriteKey, variant, stageIndex, modifiers);
    return;
  }
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (spriteKey === 'pet_falcon') {
    const fEntry = getLoadedCompanionStrip('pet_falcon');
    if (fEntry) {
      const fw = Math.floor(fEntry.img.naturalWidth / fEntry.frames);
      const fh = fEntry.img.naturalHeight;
      const pad = 4;
      const avail = Math.min(canvas.width, canvas.height) - pad * 2;
      const scale = Math.min(avail / fw, avail / fh);
      const dw = Math.max(1, Math.round(fw * scale));
      const dh = Math.max(1, Math.round(fh * scale));
      const dx = Math.floor((canvas.width - dw) / 2);
      const dy = Math.floor((canvas.height - dh) / 2);
      ctx.drawImage(fEntry.img, fw, 0, fw, fh, dx, dy, dw, dh);
      return;
    }
  }
  const spr = getTintedSprite(spriteKey, variant);
  const pad = 4;
  const avail = Math.min(canvas.width, canvas.height) - pad * 2;
  const scale = Math.min(avail / spr.width, avail / spr.height);
  const dw = Math.round(spr.width * scale);
  const dh = Math.round(spr.height * scale);
  const dx = Math.floor((canvas.width - dw) / 2);
  const dy = Math.floor((canvas.height - dh) / 2);
  ctx.drawImage(spr, dx, dy, dw, dh);
}

// --- Layered Multi-Part Rig Sprites (Body + Articulated Weapon + Off-Hand) ---

const paletteSampleCache = new Map();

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
  return addOutlineToCanvas(c);
}

/**
 * Samples representative non-outline pixel colors from a sprite for crisp
 * pixel-dissolve death bursts.
 */
export function sampleSpriteColors(spriteKey, variant = 'base', maxCount = 8) {
  const cacheKey = `${spriteKey}::${variant}`;
  if (paletteSampleCache.has(cacheKey)) return paletteSampleCache.get(cacheKey);

  const spr = getTintedSprite(spriteKey, variant);
  const ctx = spr.getContext('2d', { willReadFrequently: true });
  const d = ctx.getImageData(0, 0, spr.width, spr.height).data;
  const counts = new Map();

  for (let i = 0; i < d.length; i += 16) {
    if (d[i + 3] < 128) continue;
    const r = d[i], g = d[i + 1], b = d[i + 2];
    if (r === 27 && g === 20 && b === 26) continue;
    const hex = '#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
    counts.set(hex, (counts.get(hex) || 0) + 1);
  }

  const colors = Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, maxCount)
    .map(([hex]) => hex);

  if (colors.length === 0) colors.push('#ff7b29', '#e2e8f0');
  paletteSampleCache.set(cacheKey, colors);
  return colors;
}

// ============================================================================
// 1.625x (52x52) Ragnarok Online-Style Articulated Hero & Companion Rigs
// ============================================================================

const companionPartRigCache = new Map();
let flashScratchCanvas = null;

function getFlashScratchCanvas(w, h) {
  if (!flashScratchCanvas) {
    flashScratchCanvas = document.createElement('canvas');
  }
  if (flashScratchCanvas.width < w) flashScratchCanvas.width = w;
  if (flashScratchCanvas.height < h) flashScratchCanvas.height = h;
  return flashScratchCanvas;
}

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

// Hero articulated rig, gear overlays, pose solver, and renderer live in ./render/hero.js

/**
 * Returns a cached 52x52-scale (1.625x) articulated part rig for companions & minions:
 * pet_falcon, pet_wolf, pet_bear, pet_black_cat, pet_tome / holy_tome, skeleton.
 */
export function getCompanionPartRig(companionId) {
  const id = companionId === 'holy_tome' ? 'pet_tome' : (companionId || 'pet_wolf');
  if (companionPartRigCache.has(id)) return companionPartRigCache.get(id);

  let rig;
  if (id === 'pet_wolf') {
    rig = {
      tail: {
        canvas: makePartCanvas(10, 8, (px) => {
          px(2, 2, 6, 4, '#475569');
          px(3, 2, 4, 2, '#94a3b8');
        }),
        x: 11, y: 27, pivotX: 7, pivotY: 4,
      },
      legL: {
        canvas: makePartCanvas(8, 12, (px) => {
          px(2, 1, 4, 9, '#475569');
          px(2, 8, 5, 2, '#1e293b');
        }),
        x: 19, y: 39, pivotX: 4, pivotY: 2,
      },
      legR: {
        canvas: makePartCanvas(8, 12, (px) => {
          px(2, 1, 4, 9, '#475569');
          px(2, 8, 5, 2, '#1e293b');
        }),
        x: 32, y: 39, pivotX: 4, pivotY: 2,
      },
      body: {
        canvas: makePartCanvas(28, 18, (px) => {
          px(3, 4, 22, 11, '#64748b');
          px(5, 5, 17, 8, '#94a3b8');
          px(7, 6, 10, 4, '#cbd5e1');
        }),
        x: 24, y: 31, pivotX: 14, pivotY: 9,
      },
      head: {
        canvas: makePartCanvas(18, 18, (px) => {
          px(3, 1, 3, 5, '#475569');
          px(10, 1, 3, 5, '#475569');
          px(2, 5, 12, 10, '#64748b');
          px(4, 6, 9, 8, '#94a3b8');
          px(9, 10, 7, 4, '#cbd5e1');
          px(14, 10, 2, 2, '#1b141a');
          px(8, 8, 3, 2, '#f59e0b');
        }),
        x: 36, y: 23, pivotX: 6, pivotY: 11,
      },
    };
  } else if (id === 'pet_bear') {
    rig = {
      legL: {
        canvas: makePartCanvas(10, 11, (px) => {
          px(2, 1, 6, 8, '#4a2e1b');
          px(2, 7, 6, 2, '#29170c');
        }),
        x: 18, y: 40, pivotX: 5, pivotY: 2,
      },
      legR: {
        canvas: makePartCanvas(10, 11, (px) => {
          px(2, 1, 6, 8, '#4a2e1b');
          px(2, 7, 6, 2, '#29170c');
        }),
        x: 33, y: 40, pivotX: 5, pivotY: 2,
      },
      body: {
        canvas: makePartCanvas(30, 22, (px) => {
          px(3, 3, 24, 16, '#5c3a21');
          px(5, 5, 20, 12, '#7c4a2d');
          px(7, 6, 14, 7, '#9c6644');
        }),
        x: 25, y: 31, pivotX: 15, pivotY: 11,
      },
      head: {
        canvas: makePartCanvas(18, 18, (px) => {
          px(2, 2, 4, 4, '#4a2e1b');
          px(10, 2, 4, 4, '#4a2e1b');
          px(3, 4, 12, 11, '#6b4226');
          px(8, 9, 8, 5, '#d4a373');
          px(14, 9, 2, 2, '#1b141a');
          px(7, 7, 2, 2, '#f5c542');
        }),
        x: 36, y: 22, pivotX: 6, pivotY: 11,
      },
    };
  } else if (id === 'pet_black_cat') {
    rig = {
      tail: {
        canvas: makePartCanvas(10, 14, (px) => {
          px(3, 2, 4, 10, '#1e293b');
          px(5, 2, 3, 3, '#334155');
        }),
        x: 13, y: 26, pivotX: 5, pivotY: 11,
      },
      legL: {
        canvas: makePartCanvas(8, 10, (px) => {
          px(2, 1, 4, 7, '#0f172a');
          px(2, 6, 4, 2, '#334155');
        }),
        x: 20, y: 41, pivotX: 4, pivotY: 2,
      },
      legR: {
        canvas: makePartCanvas(8, 10, (px) => {
          px(2, 1, 4, 7, '#0f172a');
          px(2, 6, 4, 2, '#334155');
        }),
        x: 31, y: 41, pivotX: 4, pivotY: 2,
      },
      body: {
        canvas: makePartCanvas(22, 16, (px) => {
          px(3, 3, 16, 10, '#0f172a');
          px(5, 4, 12, 7, '#1e293b');
          px(12, 3, 7, 3, '#a855f7'); // witch collar
          px(15, 4, 2, 2, '#f5c542');
        }),
        x: 25, y: 34, pivotX: 11, pivotY: 8,
      },
      head: {
        canvas: makePartCanvas(18, 18, (px) => {
          px(3, 1, 4, 5, '#1e293b');
          px(11, 1, 4, 5, '#1e293b');
          px(3, 5, 12, 10, '#0f172a');
          px(4, 6, 10, 8, '#1e293b');
          px(6, 9, 2, 2, '#4ade80');
          px(10, 9, 2, 2, '#4ade80');
        }),
        x: 33, y: 22, pivotX: 9, pivotY: 12,
      },
    };
  } else if (id === 'pet_tome') {
    rig = {
      flying: true,
      body: {
        canvas: makePartCanvas(28, 24, (px) => {
          px(3, 3, 22, 18, '#b45309');
          px(4, 4, 20, 16, '#f5c542');
          px(6, 5, 7, 14, '#f8fafc');
          px(15, 5, 7, 14, '#f8fafc');
          px(13, 4, 2, 16, '#d97706');
          px(7, 8, 5, 2, '#38bdf8');
          px(16, 8, 5, 2, '#38bdf8');
          px(7, 13, 5, 2, '#f59e0b');
          px(16, 13, 5, 2, '#f59e0b');
        }),
        x: 26, y: 28, pivotX: 14, pivotY: 12,
      },
    };
  } else if (id === 'skeleton_archer') {
    // skeleton_archer: Hooded Ranged Skeletal Archer with spectral bone bow
    rig = {
      legL: {
        canvas: makePartCanvas(8, 14, (px) => {
          px(2, 1, 3, 9, '#cbd5e1');
          px(1, 9, 5, 3, '#64748b');
        }),
        x: 22, y: 38, pivotX: 4, pivotY: 2,
      },
      legR: {
        canvas: makePartCanvas(8, 14, (px) => {
          px(3, 1, 3, 9, '#cbd5e1');
          px(2, 9, 5, 3, '#64748b');
        }),
        x: 30, y: 38, pivotX: 4, pivotY: 2,
      },
      body: {
        canvas: makePartCanvas(18, 18, (px) => {
          // Tattered dark-teal ranger cloak over ribcage
          px(3, 2, 12, 14, '#0f3d3e');
          px(5, 3, 8, 11, '#134e4a');
          px(8, 3, 2, 12, '#e2e8f0');
          px(5, 5, 8, 2, '#cbd5e1');
          px(6, 9, 6, 2, '#94a3b8');
          px(12, 1, 3, 7, '#b45309'); // bone arrow quiver on back
          px(13, 0, 2, 2, '#5eead4');
        }),
        x: 26, y: 30, pivotX: 9, pivotY: 9,
      },
      head: {
        canvas: makePartCanvas(18, 18, (px) => {
          // Hooded skull with glowing cyan hunter eyes
          px(2, 1, 14, 13, '#0f3d3e');
          px(3, 2, 12, 5, '#115e59');
          px(4, 5, 10, 8, '#f1f5f9');
          px(5, 12, 8, 3, '#cbd5e1');
          px(5, 8, 3, 2, '#2dd4bf');
          px(10, 8, 3, 2, '#2dd4bf');
          px(6, 8, 1, 1, '#ffffff');
          px(11, 8, 1, 1, '#ffffff');
        }),
        x: 26, y: 15, pivotX: 9, pivotY: 14,
      },
      weapon: {
        canvas: makePartCanvas(14, 24, (px) => {
          // Curved ivory-bone recurve bow + spectral teal bowstring
          px(6, 2, 3, 4, '#e2e8f0');
          px(8, 5, 3, 5, '#cbd5e1');
          px(9, 9, 3, 6, '#f8fafc');
          px(8, 14, 3, 5, '#cbd5e1');
          px(6, 18, 3, 4, '#e2e8f0');
          px(5, 4, 1, 16, '#5eead4'); // glowing bowstring
          px(5, 11, 8, 2, '#99f6e4'); // nocked spectral bone arrow
          px(12, 11, 2, 2, '#ffffff');
        }),
        x: 38, y: 28, pivotX: 6, pivotY: 12,
      },
    };
  } else if (id === 'skeleton_colossus') {
    // skeleton_colossus: Towering armored Bone Colossus lieutenant with horned crown & greatsword
    rig = {
      legL: {
        canvas: makePartCanvas(10, 16, (px) => {
          px(2, 1, 6, 10, '#475569');
          px(3, 2, 4, 8, '#e2e8f0');
          px(1, 10, 8, 4, '#1e293b');
          px(2, 11, 6, 2, '#64748b');
        }),
        x: 20, y: 38, pivotX: 5, pivotY: 2,
      },
      legR: {
        canvas: makePartCanvas(10, 16, (px) => {
          px(2, 1, 6, 10, '#475569');
          px(3, 2, 4, 8, '#e2e8f0');
          px(1, 10, 8, 4, '#1e293b');
          px(2, 11, 6, 2, '#64748b');
        }),
        x: 32, y: 38, pivotX: 5, pivotY: 2,
      },
      body: {
        canvas: makePartCanvas(24, 22, (px) => {
          // Broad armored dread-iron pauldrons + ribcage housing glowing teal soul-furnace
          px(1, 2, 6, 7, '#1e293b');
          px(17, 2, 6, 7, '#1e293b');
          px(2, 1, 4, 5, '#475569');
          px(18, 1, 4, 5, '#475569');
          px(1, 0, 2, 3, '#cbd5e1'); // shoulder bone spikes
          px(21, 0, 2, 3, '#cbd5e1');
          px(6, 3, 12, 15, '#1e293b');
          px(8, 5, 8, 10, '#0f766e'); // soul-furnace glow
          px(10, 7, 4, 6, '#5eead4');
          px(11, 8, 2, 3, '#ffffff');
          // Heavy ivory rib bars across chest
          px(6, 5, 12, 2, '#f1f5f9');
          px(7, 9, 10, 2, '#e2e8f0');
          px(7, 13, 10, 2, '#cbd5e1');
          px(6, 16, 12, 3, '#334155');
        }),
        x: 26, y: 29, pivotX: 12, pivotY: 11,
      },
      head: {
        canvas: makePartCanvas(20, 20, (px) => {
          // Horned bone-iron crown + blazing cyan skull eyes
          px(2, 0, 3, 6, '#94a3b8');
          px(15, 0, 3, 6, '#94a3b8');
          px(4, 2, 12, 4, '#334155');
          px(6, 1, 8, 3, '#2dd4bf'); // crown jewel
          px(4, 5, 12, 10, '#f8fafc');
          px(5, 14, 10, 4, '#cbd5e1');
          px(6, 9, 3, 3, '#2dd4bf');
          px(11, 9, 3, 3, '#2dd4bf');
          px(7, 9, 1, 1, '#ffffff');
          px(12, 9, 1, 1, '#ffffff');
        }),
        x: 26, y: 14, pivotX: 10, pivotY: 16,
      },
      weapon: {
        canvas: makePartCanvas(14, 30, (px) => {
          // Massive jagged rune-etched bone greatsword
          px(5, 1, 4, 20, '#64748b');
          px(6, 0, 2, 20, '#f8fafc');
          px(4, 5, 2, 4, '#2dd4bf'); // glowing soul rune notches
          px(8, 10, 2, 4, '#5eead4');
          px(6, 3, 2, 12, '#99f6e4');
          px(2, 20, 10, 3, '#334155'); // broad crossguard
          px(5, 23, 4, 5, '#475569');
          px(4, 27, 6, 3, '#2dd4bf'); // glowing skull pommel
        }),
        x: 40, y: 27, pivotX: 7, pivotY: 22,
      },
    };
  } else {
    // skeleton: Autonomous 1.625x Bone Vanguard Skeleton Minion
    rig = {
      legL: {
        canvas: makePartCanvas(8, 14, (px) => {
          px(2, 1, 4, 9, '#cbd5e1');
          px(1, 9, 5, 3, '#94a3b8');
        }),
        x: 22, y: 38, pivotX: 4, pivotY: 2,
      },
      legR: {
        canvas: makePartCanvas(8, 14, (px) => {
          px(2, 1, 4, 9, '#cbd5e1');
          px(2, 9, 5, 3, '#94a3b8');
        }),
        x: 30, y: 38, pivotX: 4, pivotY: 2,
      },
      body: {
        canvas: makePartCanvas(18, 18, (px) => {
          px(8, 2, 2, 14, '#e2e8f0');
          px(4, 3, 10, 3, '#f8fafc');
          px(5, 7, 8, 2, '#cbd5e1');
          px(4, 11, 10, 3, '#94a3b8');
        }),
        x: 26, y: 30, pivotX: 9, pivotY: 9,
      },
      head: {
        canvas: makePartCanvas(18, 18, (px) => {
          px(3, 3, 12, 10, '#f1f5f9');
          px(4, 11, 10, 4, '#cbd5e1');
          px(5, 7, 3, 3, '#2dd4bf');
          px(10, 7, 3, 3, '#2dd4bf');
          px(6, 7, 1, 1, '#ffffff');
          px(11, 7, 1, 1, '#ffffff');
        }),
        x: 26, y: 15, pivotX: 9, pivotY: 14,
      },
      weapon: {
        canvas: makePartCanvas(10, 22, (px) => {
          px(4, 2, 2, 13, '#94a3b8');
          px(5, 2, 1, 12, '#99f6e4');
          px(2, 15, 6, 2, '#64748b');
          px(4, 17, 2, 3, '#475569');
        }),
        x: 38, y: 29, pivotX: 5, pivotY: 16,
      },
    };
  }

  companionPartRigCache.set(id, rig);
  return rig;
}

/**
 * Draws an articulated 1.625x (52x52 base) companion/minion rig with discrete
 * Ragnarok Online-style poses and grounded contact shadow.
 */
export function drawCompanionArticulated(ctx, companionId, poseInput = {}, options = {}) {
  const loadedCompanion = getLoadedCompanionStrip(companionId);
  if (loadedCompanion && (companionId === 'pet_falcon' || loadedCompanion.cfg?.hoverStrip)) {
    const strip = loadedCompanion;
    const cfg = strip.cfg || {};
    const isTome = companionId === 'pet_tome' || companionId === 'holy_tome';
    const pose = computeHeroPose(poseInput, options.time || 0, options);
    const sizePx = options.sizePx || Math.round(55 * HERO_RENDER_SCALE);
    const scale = sizePx / HERO_SPRITE_BASE_PX;
    const x = Math.round(options.x || 0);
    const y = Math.round(options.y || 0);
    const t = options.time || 0;
    const isStrike =
      pose.state === 'attack' ||
      pose.state === 'strike' ||
      pose.state === 'dash' ||
      (poseInput.lungeTimer || 0) > 0;
    const flapCycle = [0, 1, 2, 1];
    const cycleRate = cfg.cycleRate || 7.5;
    const frameIdx = isStrike ? 3 : flapCycle[Math.floor(t * cycleRate) % flapCycle.length];
    const fw = Math.floor(strip.img.naturalWidth / strip.frames);
    const fh = strip.img.naturalHeight;
    const hoverSpeed = cfg.hoverSpeed || 5.2;
    const hoverAmp = cfg.hoverAmp || 3.5;
    const hoverBase = cfg.hoverBase || 14;
    const hoverPx = Math.round((Math.sin(t * hoverSpeed) * hoverAmp + hoverBase) * scale * 0.65);
    const drawSize = Math.max(24, Math.round(sizePx * (cfg.sizeMult || 0.98)));

    ctx.save();
    ctx.imageSmoothingEnabled = false;
    if (options.drawShadow !== false) {
      const shadowScale = Math.max(0.55, 0.88 - (pose.zHeight || 0) * 0.02);
      ctx.fillStyle = isTome ? 'rgba(253, 224, 71, 0.22)' : 'rgba(0, 0, 0, 0.36)';
      ctx.beginPath();
      ctx.ellipse(
        x,
        y + 2,
        Math.round(sizePx * (isTome ? 0.25 : 0.27) * shadowScale),
        Math.round(sizePx * (isTome ? 0.11 : 0.12) * shadowScale),
        0,
        0,
        Math.PI * 2
      );
      ctx.fill();
      if (isTome) {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.30)';
        ctx.beginPath();
        ctx.ellipse(
          x,
          y + 2,
          Math.round(sizePx * 0.18 * shadowScale),
          Math.round(sizePx * 0.08 * shadowScale),
          0,
          0,
          Math.PI * 2
        );
        ctx.fill();
      }
    }

    const drawY = Math.round(y - (pose.hop + pose.zHeight) * scale - hoverPx);
    const srcImg = pose.hitFlash && strip.flashCanvas ? strip.flashCanvas : strip.img;
    ctx.translate(x, drawY);
    ctx.scale(pose.flip ? -1 : 1, 1);
    if (isStrike && !isTome) ctx.rotate(0.14);
    ctx.drawImage(
      srcImg,
      frameIdx * fw,
      0,
      fw,
      fh,
      Math.round(-drawSize * 0.5),
      Math.round(-drawSize * 0.72),
      drawSize,
      drawSize
    );
    ctx.restore();
    return;
  }

  if (loadedCompanion && (loadedCompanion.cfg?.walkStrip || loadedCompanion.frames === 1)) {
    const pose = computeHeroPose(poseInput, options.time || 0, options);
    const cfg = loadedCompanion.cfg || {};
    const sizePx = options.sizePx || Math.round(55 * HERO_RENDER_SCALE);
    const scale = sizePx / HERO_SPRITE_BASE_PX;
    const x = Math.round(options.x || 0);
    const y = Math.round(options.y || 0);
    const t = options.time || 0;
    const frames = loadedCompanion.frames || 1;
    const fw = Math.floor((loadedCompanion.img.naturalWidth || 168) / frames);
    const fh = loadedCompanion.img.naturalHeight || 168;
    const drawH = Math.max(24, Math.round(sizePx * (cfg.heightMult || 1.06)));
    const drawW = Math.max(20, Math.round(drawH * (fw / fh)));

    const isStrike = pose.state === 'attack' || pose.state === 'strike' || (poseInput.lungeTimer || 0) > 0;
    const isMoving =
      Boolean(poseInput.isMoving) ||
      (poseInput.walkPhase || 0) > 0 ||
      pose.state === 'walk' ||
      pose.state === 'run';
    let frameIdx = 0;
    if (frames >= 4 && cfg.walkStrip) {
      if (isStrike) {
        frameIdx = 3;
      } else if (isMoving) {
        const walkCycle = [0, 1, 0, 2];
        const phase = poseInput.walkPhase > 0 ? poseInput.walkPhase : t * 11;
        frameIdx = walkCycle[Math.floor(phase / 1.55) % walkCycle.length];
      } else {
        frameIdx = 0;
      }
    }

    // Subtle ground hop on mid-stride frames (1 & 2) + crisp breath when standing
    const stepHop = isMoving && (frameIdx === 1 || frameIdx === 2) ? 2.2 : 0;
    const breathSy = isStrike ? 0.97 : isMoving ? 1.0 : 1 + Math.sin(t * 3.6 + x * 0.05) * 0.015;
    const breathSx = isStrike ? 1.04 : isMoving ? 1.0 : 1 - Math.sin(t * 3.6 + x * 0.05) * 0.012;

    ctx.save();
    ctx.imageSmoothingEnabled = false;
    if (options.drawShadow !== false) {
      const shadowScale = Math.max(0.55, 1 - (pose.hop + pose.zHeight + stepHop) * 0.018);
      const sMult = cfg.shadowScale || 0.28;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
      ctx.beginPath();
      ctx.ellipse(
        x,
        y + 2,
        Math.round(sizePx * sMult * shadowScale),
        Math.round(sizePx * sMult * 0.44 * shadowScale),
        0,
        0,
        Math.PI * 2
      );
      ctx.fill();
      ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
      ctx.beginPath();
      ctx.ellipse(
        x,
        y + 2,
        Math.round(sizePx * sMult * 0.72 * shadowScale),
        Math.round(sizePx * sMult * 0.30 * shadowScale),
        0,
        0,
        Math.PI * 2
      );
      ctx.fill();
    }

    const footOffset = cfg.footOffsetPx || 2;
    const drawY = Math.round(y + footOffset - (pose.hop + pose.zHeight) * scale - stepHop);
    const srcImg = pose.hitFlash && loadedCompanion.flashCanvas ? loadedCompanion.flashCanvas : loadedCompanion.img;
    ctx.translate(x, drawY);
    ctx.scale((pose.flip ? -1 : 1) * pose.sx * breathSx, pose.sy * breathSy);
    ctx.drawImage(
      srcImg,
      frameIdx * fw,
      0,
      fw,
      fh,
      Math.round(-drawW * 0.5),
      -drawH,
      drawW,
      drawH
    );
    ctx.restore();
    return;
  }

  const rig = getCompanionPartRig(companionId);
  const pose = computeHeroPose(poseInput, options.time || 0, options);
  const sizePx = options.sizePx || Math.round(55 * HERO_RENDER_SCALE); // ~89px default
  const scale = sizePx / HERO_SPRITE_BASE_PX;
  const x = options.x || 0;
  const y = options.y || 0;
  const flyHover = rig.flying ? (Math.floor((options.time || 0) / 0.35) % 2 === 1 ? 3 : 1) : 0;

  ctx.save();
  ctx.imageSmoothingEnabled = false;

  if (options.drawShadow !== false) {
    const shadowScale = Math.max(0.55, 1 - (pose.hop + pose.zHeight + flyHover) * 0.02);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
    ctx.beginPath();
    ctx.ellipse(
      x,
      y + 2,
      sizePx * 0.30 * shadowScale,
      sizePx * 0.14 * shadowScale,
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();
  }

  const drawParts = (targetCtx, originX, originY) => {
    targetCtx.save();
    targetCtx.imageSmoothingEnabled = false;
    targetCtx.translate(Math.round(originX), Math.round(originY));
    targetCtx.rotate(pose.bodyRot);
    targetCtx.scale((pose.flip ? -1 : 1) * pose.sx, pose.sy);

    const drawPart = (part, ox = 0, oy = 0, rot = 0) => {
      if (!part) return;
      targetCtx.save();
      targetCtx.translate((part.x - 26 + ox) * scale, (part.y - 50 + oy) * scale);
      if (rot) targetCtx.rotate(rot);
      targetCtx.drawImage(
        part.canvas,
        -part.pivotX * scale,
        -part.pivotY * scale,
        part.canvas.width * scale,
        part.canvas.height * scale
      );
      targetCtx.restore();
    };

    const wingRot = rig.flying && rig.wingL ? (Math.floor((options.time || 0) / 0.25) % 2 === 0 ? -0.35 : 0.25) : 0;
    drawPart(rig.tail, pose.bodyOx, pose.bodyOy, pose.state === 'walk' ? (pose.strideStep % 2 === 0 ? 0.18 : -0.18) : 0);
    drawPart(rig.wingL, pose.bodyOx, pose.bodyOy, wingRot);
    drawPart(rig.legL, pose.legLOx, pose.legLOy);
    drawPart(rig.legR, pose.legROx, pose.legROy);
    drawPart(rig.body, pose.bodyOx, pose.bodyOy);
    drawPart(rig.head, pose.bodyOx, pose.bodyOy);
    drawPart(rig.wingR, pose.bodyOx, pose.bodyOy, -wingRot);
    drawPart(rig.weapon, pose.weaponOx + pose.bodyOx, pose.weaponOy + pose.bodyOy, pose.weaponRot);

    targetCtx.restore();
  };

  const drawY = Math.round(y - (pose.hop + pose.zHeight + flyHover) * scale);
  if (pose.hitFlash) {
    const pad = Math.ceil(sizePx * 1.6);
    const scratch = getFlashScratchCanvas(pad, pad);
    const sctx = scratch.getContext('2d', { willReadFrequently: true });
    sctx.clearRect(0, 0, pad, pad);
    drawParts(sctx, pad * 0.5, pad * 0.85);
    sctx.save();
    sctx.globalCompositeOperation = 'source-in';
    sctx.fillStyle = '#ffffff';
    sctx.fillRect(0, 0, pad, pad);
    sctx.restore();
    ctx.drawImage(scratch, 0, 0, pad, pad, Math.round(x - pad * 0.5), Math.round(drawY - pad * 0.85), pad, pad);
  } else {
    drawParts(ctx, x, drawY);
  }

  ctx.restore();
}
