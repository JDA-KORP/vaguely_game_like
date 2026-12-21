/**
 * Procedural Multi-Part Pixel-Art Enemy Renderer
 *
 * Browser/Canvas-only module. Renders every enemy lineage, 3–4 stage
 * metamorphosis form, corrupted variant, modifier/aura roll, and zone boss
 * with crisp 4-tone pixel shading, articulated limbs/weapons, and real-world
 * proportions calibrated against HERO_HEIGHT_M (1.78m) from worldScale.js.
 */

import { HERO_HEIGHT_M, RENDER_PX_PER_METER } from './renderScale.js';

const OUTLINE = '#1b141a';

/**
 * Frozen base world heights (in meters) calibrated against HERO_HEIGHT_M (1.78m).
 */
export const ENEMY_HEIGHT_TABLE_M = Object.freeze({
  // Compact Critters (0.75m – 1.05m)
  poring: 0.86,
  rose_gel: 0.86,
  mint_gel: 0.84,
  slime: 0.86,
  poporing: 1.04,
  tainted_gel: 1.04,
  hopper: 0.84,
  meadow_critter: 0.88,
  wisp: 0.86,
  sun_wisp: 0.96,
  bee: 0.88,

  // Early Beasts (1.15m – 1.45m)
  boar: 1.22,
  possessed_blighted_gel: 1.28,
  ts_wolf: 1.22,
  ts_crawler: 1.28,

  // Early Edge / Humanoid / Undead / Hounds (1.35m – 1.90m)
  early_edge_hell_scab: 1.48,
  hell_scab: 1.48,
  ts_stalker: 1.48,
  scavenger: 1.64,
  zombie: 1.70,
  ts_cleric: 1.74,
  armored_minion: 1.76,
  goblin: 1.62,
  wolf: 1.65,
  wraith: 1.78,

  // Elite / Caster / Slug (1.95m – 2.35m)
  pack_leader: 1.98,
  priest: 1.96,
  ts_mage: 1.98,
  doom_knight: 2.12,
  abyssal_mage: 2.04,
  hell_hound: 2.02,
  demonic_slug: 1.95,
  golem: 2.25,
  ts_brute: 2.28,

  // Heavy Brutes (2.65m – 2.95m)
  brute: 2.68,
  ts_catapult: 2.68,
  ts_warlord: 2.72,
  pit_brute: 2.76,

  // Zone Bosses (3.20m – 3.65m)
  boss_monarch: 3.30,
});

const TIER_BOUNDS_M = Object.freeze({
  critter: Object.freeze([0.75, 1.05]),
  beast: Object.freeze([1.15, 1.45]),
  scab: Object.freeze([1.35, 1.75]),
  humanoid: Object.freeze([1.60, 1.90]),
  elite: Object.freeze([1.95, 2.35]),
  brute: Object.freeze([2.65, 2.95]),
  boss: Object.freeze([3.20, 3.65]),
});

const VARIANT_PALETTES = Object.freeze({
  base: Object.freeze({
    shadow: '#4a4152',
    mid: '#7a6c82',
    rim: '#b5a6bd',
    accent: '#eab308',
    eye: '#fef08a',
  }),
  blight: Object.freeze({
    shadow: '#1e3a1e',
    mid: '#4d7c2b',
    rim: '#84cc16',
    accent: '#bef264',
    eye: '#fde047',
  }),
  pyro: Object.freeze({
    shadow: '#451215',
    mid: '#991b1b',
    rim: '#ef4444',
    accent: '#fb923c',
    eye: '#fde047',
  }),
  abyss: Object.freeze({
    shadow: '#1e1035',
    mid: '#4c1d95',
    rim: '#9333ea',
    accent: '#e879f9',
    eye: '#f43f5e',
  }),
  cryo: Object.freeze({
    shadow: '#0c3547',
    mid: '#0284c7',
    rim: '#67e8f9',
    accent: '#e0f2fe',
    eye: '#ffffff',
  }),
  arcane: Object.freeze({
    shadow: '#1e1b4b',
    mid: '#4338ca',
    rim: '#818cf8',
    accent: '#38bdf8',
    eye: '#f0abfc',
  }),
});

const ARCHETYPE_BASE_PALETTES = Object.freeze({
  poring: Object.freeze({ outline: '#2b1322', shadow: '#9d174d', mid: '#f472b6', rim: '#fbcfe8', accent: '#ffffff', eye: '#1b141a' }), // Rose Gel
  rose_gel: Object.freeze({ outline: '#2b1322', shadow: '#9d174d', mid: '#f472b6', rim: '#fbcfe8', accent: '#ffffff', eye: '#1b141a' }),
  mint_gel: Object.freeze({ outline: '#11291b', shadow: '#166534', mid: '#34d399', rim: '#a7f3d0', accent: '#ecfdf5', eye: '#1b141a' }),
  slime: Object.freeze({ outline: '#11291b', shadow: '#166534', mid: '#22c55e', rim: '#86efac', accent: '#dcfce7', eye: '#1b141a' }), // Mint Gel
  tainted_gel: Object.freeze({ outline: '#19142b', shadow: '#312e81', mid: '#4f46e5', rim: '#a5b4fc', accent: '#bef264', eye: '#bef264' }),
  poporing: Object.freeze({ outline: '#1e0b2e', shadow: '#3b0764', mid: '#7e22ce', rim: '#c084fc', accent: '#a3e635', eye: '#f43f5e' }), // Toxic Goo
  possessed_blighted_gel: Object.freeze({ outline: '#160726', shadow: '#3b0764', mid: '#6b21a8', rim: '#d946ef', accent: '#f0abfc', eye: '#f43f5e' }),
  demonic_slug: Object.freeze({ outline: '#1a080c', shadow: '#3f0d12', mid: '#7f1d1d', rim: '#dc2626', accent: '#f97316', eye: '#fde047' }), // Chitin Horror
  early_edge_hell_scab: Object.freeze({ outline: '#1c0c0a', shadow: '#442018', mid: '#6b3b2c', rim: '#a85538', accent: '#fb923c', eye: '#fde047' }),
  hell_scab: Object.freeze({ outline: '#1c0c0a', shadow: '#442018', mid: '#6b3b2c', rim: '#a85538', accent: '#fb923c', eye: '#fde047' }),
  hopper: Object.freeze({ outline: '#132612', shadow: '#166534', mid: '#22c55e', rim: '#86efac', accent: '#bef264', eye: '#1b141a' }), // Emerald Hopper
  meadow_critter: Object.freeze({ outline: '#1b2611', shadow: '#3f6212', mid: '#4d7c0f', rim: '#84cc16', accent: '#a16207', eye: '#f59e0b' }),
  wisp: Object.freeze({ outline: '#331b04', shadow: '#b45309', mid: '#f59e0b', rim: '#fde047', accent: '#fef9c3', eye: '#ffffff' }), // Golden Sun-Wisp
  sun_wisp: Object.freeze({ outline: '#331b04', shadow: '#b45309', mid: '#f59e0b', rim: '#fde047', accent: '#fef9c3', eye: '#ffffff' }),
  bee: Object.freeze({ outline: '#1b141a', shadow: '#78350f', mid: '#eab308', rim: '#fef08a', accent: '#e0f2fe', eye: '#1b141a' }), // Amber Bee
  boar: Object.freeze({ outline: '#1e120a', shadow: '#451a03', mid: '#78350f', rim: '#b45309', accent: '#fef3c7', eye: '#f59e0b' }), // Chestnut Boar
  scavenger: Object.freeze({ outline: '#21160e', shadow: '#4a2c16', mid: '#8c5a32', rim: '#c68b59', accent: '#e7d3b8', eye: '#fde047' }), // Tawny Scavenger
  hell_hound: Object.freeze({ outline: '#1f080e', shadow: '#3b0712', mid: '#7f1d1d', rim: '#e11d48', accent: '#fb923c', eye: '#fef08a' }), // Hell-Hound
  zombie: Object.freeze({ shadow: '#29382b', mid: '#4b634e', rim: '#7c967f', accent: '#a3b18a', eye: '#bef264' }),
  armored_minion: Object.freeze({ shadow: '#334155', mid: '#64748b', rim: '#cbd5e1', accent: '#94a3b8', eye: '#ef4444' }),
  pack_leader: Object.freeze({ shadow: '#422006', mid: '#854d0e', rim: '#ca8a04', accent: '#dc2626', eye: '#fde047' }),
  priest: Object.freeze({ shadow: '#2e1065', mid: '#5b21b6', rim: '#8b5cf6', accent: '#fcd34d', eye: '#f43f5e' }),
  brute: Object.freeze({ shadow: '#3b2f2f', mid: '#5c4b4b', rim: '#8a7373', accent: '#d6d3d1', eye: '#f97316' }),
  pit_brute: Object.freeze({ shadow: '#450a0a', mid: '#7f1d1d', rim: '#b91c1c', accent: '#fb923c', eye: '#fef08a' }),
  doom_knight: Object.freeze({ shadow: '#18181b', mid: '#3f3f46', rim: '#71717a', accent: '#dc2626', eye: '#ef4444' }),
  abyssal_mage: Object.freeze({ shadow: '#1e1b4b', mid: '#312e81', rim: '#6366f1', accent: '#e879f9', eye: '#f43f5e' }),
  boss_monarch: Object.freeze({ shadow: '#1f1024', mid: '#4a1942', rim: '#9333ea', accent: '#fbbf24', eye: '#f43f5e' }),
  goblin: Object.freeze({ shadow: '#1e3a1e', mid: '#3f6212', rim: '#84cc16', accent: '#a16207', eye: '#fde047' }),
  wolf: Object.freeze({ shadow: '#334155', mid: '#475569', rim: '#94a3b8', accent: '#e2e8f0', eye: '#fde047' }),
  wraith: Object.freeze({ shadow: '#1e1b4b', mid: '#3730a3', rim: '#818cf8', accent: '#c7d2fe', eye: '#67e8f9' }),
  golem: Object.freeze({ shadow: '#292524', mid: '#57534e', rim: '#a8a29e', accent: '#38bdf8', eye: '#38bdf8' }),
  ts_crawler: Object.freeze({ outline: '#1b141a', shadow: '#2f4522', mid: '#5e8537', rim: '#99c255', accent: '#991b1b', eye: '#fde047' }),
  ts_wolf: Object.freeze({ outline: '#1b141a', shadow: '#1c242b', mid: '#33414e', rim: '#64748b', accent: '#22c55e', eye: '#4ade80' }),
  ts_stalker: Object.freeze({ outline: '#1b141a', shadow: '#2c3d22', mid: '#557538', rim: '#8ab05c', accent: '#b91c1c', eye: '#fbbf24' }),
  ts_cleric: Object.freeze({ outline: '#1b141a', shadow: '#451215', mid: '#7f1d1d', rim: '#b91c1c', accent: '#fb923c', eye: '#fde047' }),
  ts_brute: Object.freeze({ outline: '#1b141a', shadow: '#29381d', mid: '#4b6633', rim: '#7ca34b', accent: '#991b1b', eye: '#ef4444' }),
  ts_warlord: Object.freeze({ outline: '#1b141a', shadow: '#27272a', mid: '#52525b', rim: '#9ca3af', accent: '#dc2626', eye: '#ef4444' }),
  ts_catapult: Object.freeze({ outline: '#1b141a', shadow: '#3b2416', mid: '#6b4228', rim: '#9c6644', accent: '#b91c1c', eye: '#fde047' }),
  ts_mage: Object.freeze({ outline: '#1b141a', shadow: '#1e1035', mid: '#4c1d95', rim: '#9333ea', accent: '#e879f9', eye: '#c084fc' }),
});

const TAINT_PALETTES = Object.freeze({
  base: Object.freeze({ taint: '#65a30d', vein: '#365314', glow: '#fef08a' }),
  blight: Object.freeze({ taint: '#84cc16', vein: '#365314', glow: '#bef264' }),
  abyss: Object.freeze({ taint: '#a855f7', vein: '#3b0764', glow: '#f43f5e' }),
  pyro: Object.freeze({ taint: '#f97316', vein: '#7f1d1d', glow: '#fde047' }),
  cryo: Object.freeze({ taint: '#22d3ee', vein: '#0c4a6e', glow: '#e0f2fe' }),
  arcane: Object.freeze({ taint: '#818cf8', vein: '#312e81', glow: '#f0abfc' }),
});

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

function normalizeEnemy(enemy = {}) {
  const rawArchetype = String(enemy.lineageKey ?? enemy.archetypeId ?? enemy.spriteKey ?? 'slime').toLowerCase();
  const spriteKey = String(enemy.spriteKey ?? rawArchetype).toLowerCase();
  const stageIdx = clamp(Math.floor(Number(enemy.stageIndex ?? enemy.stage ?? 0) || 0), 0, 3);
  const maxStages = clamp(Math.floor(Number(enemy.maxStages ?? enemy.maxStage ?? 4) || 4), 1, 4);
  const isCorrupted = Boolean(enemy.isCorrupted ?? enemy.corrupted ?? stageIdx > 0);
  const modifiers = Array.isArray(enemy.modifiers) ? enemy.modifiers : [];
  const auras = Array.isArray(enemy.auras)
    ? enemy.auras
    : enemy.aura
      ? [enemy.aura]
      : [];
  const isExtremeOutlier = Boolean(enemy.isExtremeOutlier || modifiers.length >= 2);
  const isBoss = Boolean(enemy.isBoss || enemy.role === 'boss' || rawArchetype.startsWith('boss_') || spriteKey.startsWith('boss_'));
  const instantAggro = Boolean(enemy.instantAggro || isExtremeOutlier || (rawArchetype === 'slime' && stageIdx >= 3));
  const variant = String(enemy.variant || (stageIdx === 0 ? 'base' : stageIdx === 1 ? 'blight' : stageIdx === 2 ? 'abyss' : 'pyro')).toLowerCase();

  return {
    archetype: rawArchetype,
    spriteKey,
    stageIdx,
    maxStages,
    isCorrupted,
    modifiers,
    auras,
    isExtremeOutlier,
    isBoss,
    instantAggro,
    variant,
  };
}

function getTierBounds(norm) {
  if (norm.isBoss) return TIER_BOUNDS_M.boss;
  const k = norm.spriteKey;
  const a = norm.archetype;

  if (k === 'possessed_blighted_gel') return TIER_BOUNDS_M.beast;
  if (k === 'early_edge_hell_scab' || k === 'hell_scab' || a === 'hell_scab') return TIER_BOUNDS_M.scab;
  if (a === 'slime' || a === 'mint_gel') {
    if (norm.stageIdx >= 3 || k === 'demonic_slug') return TIER_BOUNDS_M.elite;
    if (norm.stageIdx === 2) return TIER_BOUNDS_M.beast;
    return TIER_BOUNDS_M.critter;
  }
  if (a === 'scavenger' && (norm.stageIdx >= 3 || k === 'hell_hound')) {
    return TIER_BOUNDS_M.elite;
  }
  if (
    k === 'poring' || k === 'rose_gel' || k === 'mint_gel' || k === 'slime' ||
    k === 'tainted_gel' || k === 'poporing' || k === 'hopper' ||
    k === 'meadow_critter' || k === 'wisp' || k === 'sun_wisp' || k === 'bee'
  ) {
    return TIER_BOUNDS_M.critter;
  }
  if (k === 'boar' || k === 'ts_wolf' || k === 'ts_crawler') return TIER_BOUNDS_M.beast;
  if (k === 'ts_stalker') return TIER_BOUNDS_M.scab;
  if (k === 'scavenger' || k === 'zombie' || k === 'armored_minion' || k === 'goblin' || k === 'wolf' || k === 'wraith' || k === 'ts_cleric') {
    return TIER_BOUNDS_M.humanoid;
  }
  if (k === 'pack_leader' || k === 'priest' || k === 'doom_knight' || k === 'abyssal_mage' || k === 'hell_hound' || k === 'demonic_slug' || k === 'golem' || k === 'ts_mage' || k === 'ts_brute') {
    return TIER_BOUNDS_M.elite;
  }
  if (k === 'brute' || k === 'pit_brute' || k === 'ts_catapult' || k === 'ts_warlord') return TIER_BOUNDS_M.brute;
  return TIER_BOUNDS_M.humanoid;
}

/**
 * Computes real-world height in meters for an enemy, calibrated to HERO_HEIGHT_M (1.78m).
 * Clamps stage growth cleanly inside the archetype's tier band.
 * @param {object} enemy
 * @returns {number}
 */
export function getEnemyWorldHeightM(enemy = {}) {
  const norm = normalizeEnemy(enemy);
  const [minM, maxM] = getTierBounds(norm);

  // Special-case slime/mint_gel metamorphosis: 0.84-0.86m -> 1.04m -> 1.28m -> 1.95m (Demonic Slug)
  if (norm.archetype === 'slime' || norm.archetype === 'mint_gel') {
    if (norm.stageIdx >= 3 || norm.spriteKey === 'demonic_slug') {
      return clamp(1.95 * (norm.isExtremeOutlier ? 1.04 : 1), minM, maxM);
    }
    const baseS0 = norm.archetype === 'mint_gel' || norm.spriteKey === 'mint_gel' ? 0.84 : 0.86;
    const slimeHeights = [baseS0, 1.04, 1.28];
    const h = slimeHeights[norm.stageIdx] ?? baseS0;
    return clamp(h * (norm.isExtremeOutlier ? 1.03 : 1), minM, maxM);
  }

  // Special-case scavenger -> Hell-Hound at Stage 4
  if (norm.archetype === 'scavenger' && (norm.stageIdx >= 3 || norm.spriteKey === 'hell_hound')) {
    return clamp(ENEMY_HEIGHT_TABLE_M.hell_hound * (norm.isExtremeOutlier ? 1.05 : 1), minM, maxM);
  }

  const baseM = norm.isBoss
    ? (ENEMY_HEIGHT_TABLE_M[norm.spriteKey] ?? ENEMY_HEIGHT_TABLE_M[norm.archetype] ?? ENEMY_HEIGHT_TABLE_M.boss_monarch)
    : (ENEMY_HEIGHT_TABLE_M[norm.spriteKey] ?? ENEMY_HEIGHT_TABLE_M[norm.archetype] ?? (HERO_HEIGHT_M * 0.95));

  const stageGrowth = norm.isBoss ? 1 + norm.stageIdx * 0.045 : 1 + norm.stageIdx * 0.055;
  const outlierBoost = norm.isExtremeOutlier ? 1.04 : 1.0;
  return clamp(baseM * stageGrowth * outlierBoost, minM, maxM);
}

function resolvePalette(norm, hitFlash, activeTelegraph, time) {
  if (hitFlash > 0) {
    return {
      outline: '#ffffff',
      shadow: '#ffffff',
      mid: '#ffffff',
      rim: '#ffffff',
      accent: '#ffffff',
      eye: '#ffffff',
      taint: '#ffffff',
      vein: '#ffffff',
      glow: '#ffffff',
      isFlash: true,
    };
  }

  const basePal = ARCHETYPE_BASE_PALETTES[norm.spriteKey]
    || ARCHETYPE_BASE_PALETTES[norm.archetype]
    || VARIANT_PALETTES.base;
  const varPal = VARIANT_PALETTES[norm.variant] || VARIANT_PALETTES.base;
  const taintPal = TAINT_PALETTES[norm.variant] || TAINT_PALETTES.blight;

  // Preserve anatomical base ramp for Map 1-2 & signature lineages;
  // apply corruption through taint/vein/glow channels rather than flat red fill.
  const keepBaseRamp = norm.stageIdx === 0
    || [
      'poring', 'rose_gel', 'mint_gel', 'slime', 'tainted_gel', 'poporing',
      'possessed_blighted_gel', 'demonic_slug', 'early_edge_hell_scab', 'hell_scab',
      'hopper', 'meadow_critter', 'wisp', 'sun_wisp', 'bee', 'boar', 'scavenger', 'hell_hound',
    ].includes(norm.spriteKey);

  let pal;
  if (keepBaseRamp) {
    pal = {
      ...basePal,
      eye: norm.isCorrupted && norm.stageIdx >= 1 ? taintPal.glow : basePal.eye,
      taint: taintPal.taint,
      vein: taintPal.vein,
      glow: taintPal.glow,
    };
  } else if (norm.stageIdx === 1) {
    pal = {
      outline: OUTLINE,
      shadow: varPal.shadow,
      mid: basePal.mid,
      rim: varPal.rim,
      accent: varPal.accent,
      eye: varPal.eye,
      ...taintPal,
    };
  } else {
    pal = { outline: OUTLINE, ...varPal, ...taintPal };
  }

  // Boss telegraph windup rim-flash
  if (activeTelegraph && Math.sin(time * 28) > 0) {
    pal.rim = '#fef08a';
    pal.accent = '#ef4444';
  }

  return {
    outline: OUTLINE,
    ...pal,
    isFlash: false,
  };
}

/**
 * Draws an integer-snapped pixel rectangle in local logical coordinates.
 */
function px(ctx, u, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x * u), Math.round(y * u), Math.max(1, Math.round(w * u)), Math.max(1, Math.round(h * u)));
}

/**
 * Renders an ASCII pixel-art matrix with seam-free integer snapping and
 * horizontal run-length batching. '.' and ' ' are transparent.
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} u - Logical-to-screen pixel scale
 * @param {string[]} grid - Array of equal-length row strings
 * @param {number} ox - Logical X origin (left edge relative to ground anchor)
 * @param {number} oy - Logical Y origin (top edge relative to ground anchor)
 * @param {Record<string, string>} colorMap - Char -> hex color
 * @param {boolean} [isFlash=false] - Solid white hit-flash silhouette
 */
function drawPixelArtGrid(ctx, u, grid, ox, oy, colorMap, isFlash = false) {
  ctx.imageSmoothingEnabled = false;
  for (let row = 0; row < grid.length; row++) {
    const line = grid[row];
    const y0 = Math.round((oy + row) * u);
    const y1 = Math.round((oy + row + 1) * u);
    const h = Math.max(1, y1 - y0);

    let col = 0;
    while (col < line.length) {
      const ch = line[col];
      if (ch === '.' || ch === ' ') {
        col++;
        continue;
      }
      let end = col + 1;
      while (end < line.length && line[end] === ch) end++;

      const fill = isFlash ? '#ffffff' : colorMap[ch];
      if (fill) {
        const x0 = Math.round((ox + col) * u);
        const x1 = Math.round((ox + end) * u);
        ctx.fillStyle = fill;
        ctx.fillRect(x0, y0, Math.max(1, x1 - x0), h);
      }
      col = end;
    }
  }
}

function makeGridColors(pal) {
  return {
    O: pal.outline,
    S: pal.shadow,
    M: pal.mid,
    R: pal.rim,
    H: '#ffffff',
    A: pal.accent,
    E: pal.eye,
    T: pal.taint || pal.accent,
    V: pal.vein || pal.shadow,
    G: pal.glow || pal.eye,
    B: '#fb7185', // cute cheek blush
    W: '#fef3c7', // ivory tusk / fang
  };
}

/**
 * Draws an outlined pixel block (1px dark border + 4-tone shaded interior).
 */
function pxBox(ctx, u, x, y, w, h, pal, shade = 'mid') {
  px(ctx, u, x - 1, y - 1, w + 2, h + 2, pal.outline);
  const fill = shade === 'shadow' ? pal.shadow : shade === 'rim' ? pal.rim : shade === 'accent' ? pal.accent : pal.mid;
  px(ctx, u, x, y, w, h, fill);
  if (!pal.isFlash && w >= 3 && h >= 3) {
    // Top-left rim highlight, bottom-right shadow
    px(ctx, u, x, y, w - 1, 1, pal.rim);
    px(ctx, u, x, y + h - 1, w, 1, pal.shadow);
  }
}

// ============================================================================
// External Extracted Pixel-Art PNG Sprite Loader & Hit-Flash Silhouette Cache
// ============================================================================

const MAP1_SPRITE_URLS = Object.freeze({
  rose_gel: new URL('../../assets/sprites/map1/rose_gel.png', import.meta.url).href,
  poring: new URL('../../assets/sprites/map1/rose_gel.png', import.meta.url).href,
  mint_gel: new URL('../../assets/sprites/map1/mint_gel.png', import.meta.url).href,
  meadow_critter: new URL('../../assets/sprites/map1/meadow_critter.png', import.meta.url).href,
  sun_wisp: new URL('../../assets/sprites/map1/sun_wisp.png', import.meta.url).href,
  tainted_gel: new URL('../../assets/sprites/map1/tainted_gel.png', import.meta.url).href,
  possessed_blighted_gel: new URL('../../assets/sprites/map1/possessed_blighted_gel.png', import.meta.url).href,
  early_edge_hell_scab: new URL('../../assets/sprites/map1/early_edge_hell_scab.png', import.meta.url).href,
  hell_scab: new URL('../../assets/sprites/map1/early_edge_hell_scab.png', import.meta.url).href,
});

function makeDirectionalUrls(prefix) {
  return Object.freeze({
    directional: true,
    views: Object.freeze({
      front: new URL(`../../assets/sprites/towershit/${prefix}_front.png`, import.meta.url).href,
      back: new URL(`../../assets/sprites/towershit/${prefix}_back.png`, import.meta.url).href,
      left: new URL(`../../assets/sprites/towershit/${prefix}_left.png`, import.meta.url).href,
      right: new URL(`../../assets/sprites/towershit/${prefix}_right.png`, import.meta.url).href,
    }),
  });
}

const TOWERSHIT_SPRITE_URLS = Object.freeze({
  ts_crawler: makeDirectionalUrls('crawler'),
  ts_stalker: makeDirectionalUrls('stalker'),
  ts_cleric: makeDirectionalUrls('cleric'),
  ts_brute: makeDirectionalUrls('brute'),
  ts_warlord: makeDirectionalUrls('warlord'),
  ts_catapult: makeDirectionalUrls('catapult'),
  ts_mage: Object.freeze({
    directional: false,
    url: new URL('../../assets/sprites/towershit/mage.png', import.meta.url).href,
  }),
  ts_wolf: Object.freeze({
    directional: false,
    url: new URL('../../assets/sprites/towershit/wolf.png', import.meta.url).href,
  }),
});

const externalSpriteCache = new Map();
const pendingThumbDraws = new Map();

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

function getLoadedExternalSprite(cacheKey, url) {
  if (!cacheKey || !url || typeof Image === 'undefined') return null;

  let entry = externalSpriteCache.get(cacheKey);
  if (!entry) {
    const img = new Image();
    entry = { img, loaded: false, failed: false, flashCanvas: null };
    externalSpriteCache.set(cacheKey, entry);
    img.onload = () => {
      entry.loaded = true;
      entry.flashCanvas = buildWhiteFlashCanvas(img);
      const callbacks = pendingThumbDraws.get(cacheKey);
      if (callbacks) {
        pendingThumbDraws.delete(cacheKey);
        for (const fn of callbacks) {
          try { fn(); } catch (_) { /* ignore */ }
        }
      }
    };
    img.onerror = () => {
      entry.failed = true;
      pendingThumbDraws.delete(cacheKey);
    };
    img.src = url;
  }

  return entry.loaded && !entry.failed && entry.img.naturalWidth > 0 ? entry : null;
}

function queueExternalThumbCallback(cacheKey, url, fn) {
  if (!cacheKey || !url) return;
  const entry = externalSpriteCache.get(cacheKey);
  if (entry && (entry.loaded || entry.failed)) return;
  let list = pendingThumbDraws.get(cacheKey);
  if (!list) {
    list = [];
    pendingThumbDraws.set(cacheKey, list);
  }
  list.push(fn);
}

function resolveMap1SpriteKey(norm) {
  if (MAP1_SPRITE_URLS[norm.spriteKey]) {
    return norm.spriteKey;
  }
  if (norm.archetype === 'slime' || norm.archetype === 'mint_gel') {
    if (norm.stageIdx === 0) {
      return norm.archetype === 'mint_gel' ? 'mint_gel' : 'rose_gel';
    }
    if (norm.stageIdx === 1) return 'tainted_gel';
    if (norm.stageIdx === 2) return 'possessed_blighted_gel';
    return null; // stageIdx >= 3 uses procedural demonic_slug
  }
  if (norm.archetype === 'hopper' && norm.stageIdx === 0 && !norm.isCorrupted) {
    return 'meadow_critter';
  }
  if (norm.archetype === 'wisp' && norm.stageIdx === 0 && !norm.isCorrupted) {
    return 'sun_wisp';
  }
  if (norm.archetype === 'hell_scab') {
    return 'early_edge_hell_scab';
  }
  return null;
}

function resolveExternalSprite(norm, enemy) {
  const tsKey = TOWERSHIT_SPRITE_URLS[norm.spriteKey]
    ? norm.spriteKey
    : TOWERSHIT_SPRITE_URLS[norm.archetype]
      ? norm.archetype
      : null;

  if (tsKey) {
    const spec = TOWERSHIT_SPRITE_URLS[tsKey];
    if (spec.directional) {
      const fx = Number(enemy?.facingX);
      const fy = Number(enemy?.facingY);
      let view = 'front';
      if (Number.isFinite(fx) && Number.isFinite(fy) && (Math.abs(fx) > 0.001 || Math.abs(fy) > 0.001)) {
        const screenDx = fx - fy;
        const screenDy = fx + fy;
        if (Math.abs(screenDx) > Math.abs(screenDy) * 1.08) {
          view = screenDx >= 0 ? 'right' : 'left';
        } else {
          view = screenDy >= 0 ? 'front' : 'back';
        }
      }
      return {
        cacheKey: `${tsKey}:${view}`,
        url: spec.views[view],
        useFlip: false,
        spriteKey: tsKey,
      };
    }
    return {
      cacheKey: tsKey,
      url: spec.url,
      useFlip: true,
      spriteKey: tsKey,
    };
  }

  const map1Key = resolveMap1SpriteKey(norm);
  if (map1Key && MAP1_SPRITE_URLS[map1Key]) {
    return {
      cacheKey: map1Key,
      url: MAP1_SPRITE_URLS[map1Key],
      useFlip: true,
      spriteKey: map1Key,
    };
  }
  return null;
}

function drawGroundShadow(ctx, sx, sy, widthPx, shadowScale, spriteKey = '') {
  const isWide = spriteKey === 'early_edge_hell_scab'
    || spriteKey === 'hell_scab'
    || spriteKey === 'possessed_blighted_gel'
    || spriteKey === 'meadow_critter'
    || spriteKey === 'ts_wolf'
    || spriteKey === 'ts_brute'
    || spriteKey === 'ts_catapult';
  const isWisp = spriteKey === 'sun_wisp' || spriteKey === 'wisp';
  const rxFactor = isWide ? 0.50 : isWisp ? 0.34 : 0.42;
  const ryFactor = isWide ? 0.20 : isWisp ? 0.14 : 0.17;
  const alpha = isWisp ? 0.34 : 0.46;

  ctx.save();
  ctx.fillStyle = `rgba(8, 6, 12, ${alpha})`;
  ctx.beginPath();
  ctx.ellipse(
    Math.round(sx),
    Math.round(sy + 2),
    Math.max(4, Math.round(widthPx * rxFactor * shadowScale)),
    Math.max(2, Math.round(widthPx * ryFactor * shadowScale)),
    0,
    0,
    Math.PI * 2
  );
  ctx.fill();
  ctx.restore();
}

function drawAuraUnderlay(ctx, sx, sy, widthPx, norm, time) {
  const hasAtkAura = norm.modifiers.includes('atk_aura') || norm.auras.some((a) => a?.type === 'atk');
  const hasHpAura = norm.modifiers.includes('hp_aura') || norm.auras.some((a) => a?.type === 'hp');
  const outlier = norm.isExtremeOutlier;

  if (!hasAtkAura && !hasHpAura && !outlier && !norm.isBoss) return;

  ctx.save();
  const pulse = 0.78 + Math.sin(time * 5.5) * 0.22;
  const rx = Math.max(10, Math.round(widthPx * 0.56));
  const ry = Math.max(4, Math.round(widthPx * 0.23));

  if (hasAtkAura) {
    ctx.strokeStyle = `rgba(239, 68, 68, ${0.7 * pulse})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(Math.round(sx), Math.round(sy + 1), rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (hasHpAura) {
    ctx.strokeStyle = `rgba(34, 197, 94, ${0.7 * pulse})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(Math.round(sx), Math.round(sy + 1), rx + 3, ry + 1, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (outlier) {
    // Stacked multi-mod halo for extreme-distance outliers
    ctx.strokeStyle = `rgba(249, 115, 22, ${0.75 * pulse})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(Math.round(sx), Math.round(sy + 1), rx + 6, ry + 2, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = `rgba(250, 204, 21, ${0.55 * pulse})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(Math.round(sx), Math.round(sy + 1), rx + 9, ry + 3, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (norm.isBoss) {
    ctx.strokeStyle = `rgba(168, 85, 247, ${0.55 * pulse})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(Math.round(sx), Math.round(sy + 1), rx + 4, ry + 2, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawCorruptionDetails(ctx, u, norm, pal, time, bodyW, bodyH) {
  if (pal.isFlash) return;
  if (norm.stageIdx >= 1 || norm.isCorrupted) {
    // Asymmetric blight spots / cracks
    px(ctx, u, -bodyW * 0.25, -bodyH * 0.55, 2, 2, norm.stageIdx >= 2 ? '#dc2626' : '#84cc16');
    px(ctx, u, bodyW * 0.15, -bodyH * 0.35, 2, 1, pal.shadow);
  }
  if (norm.stageIdx >= 2) {
    // Dorsal corruption spines
    pxBox(ctx, u, -2, -bodyH - 3, 2, 3, pal, 'accent');
    pxBox(ctx, u, 2, -bodyH - 2, 2, 2, pal, 'accent');
  }
  if (norm.stageIdx >= 3) {
    // Scab plates & ember flecks
    const flicker = Math.sin(time * 9) > 0 ? '#fb923c' : '#ef4444';
    px(ctx, u, -bodyW * 0.3, -bodyH * 0.72, 3, 2, '#7f1d1d');
    px(ctx, u, bodyW * 0.2, -bodyH * 0.65, 2, 2, flicker);
  }
}

function drawWeapon(ctx, u, kind, pal, x, y, rot, ox, oy) {
  ctx.save();
  ctx.translate(Math.round(x * u + ox), Math.round(y * u + oy));
  ctx.rotate(rot);
  if (kind === 'staff') {
    pxBox(ctx, u, -1, -14, 2, 18, pal, 'shadow');
    pxBox(ctx, u, -3, -17, 6, 4, pal, 'accent');
    if (!pal.isFlash) px(ctx, u, -1, -16, 2, 2, pal.eye);
  } else if (kind === 'cleaver' || kind === 'greatsword') {
    pxBox(ctx, u, -1, -15, 3, 14, pal, 'rim');
    pxBox(ctx, u, -2, -2, 5, 2, pal, 'accent');
    pxBox(ctx, u, -1, 0, 2, 4, pal, 'shadow');
  } else if (kind === 'club') {
    pxBox(ctx, u, -2, -13, 4, 10, pal, 'shadow');
    pxBox(ctx, u, -1, -3, 2, 6, pal, 'mid');
  } else if (kind === 'halberd') {
    pxBox(ctx, u, -1, -18, 2, 22, pal, 'shadow');
    pxBox(ctx, u, 1, -17, 4, 6, pal, 'rim');
    pxBox(ctx, u, -2, -18, 3, 3, pal, 'accent');
  } else {
    // Jagged blade / dagger
    pxBox(ctx, u, -1, -10, 2, 10, pal, 'rim');
    pxBox(ctx, u, -2, 0, 4, 2, pal, 'accent');
  }
  ctx.restore();
}

function drawShield(ctx, u, pal, x, y, rot, ox, oy) {
  ctx.save();
  ctx.translate(Math.round(x * u + ox), Math.round(y * u + oy));
  ctx.rotate(rot);
  pxBox(ctx, u, -4, -6, 7, 10, pal, 'mid');
  if (!pal.isFlash) {
    px(ctx, u, -2, -3, 3, 4, pal.accent);
  }
  ctx.restore();
}

// ============================================================================
// Archetype Multi-Part Rigs
// ============================================================================

/**
 * Computes a discrete Ragnarok-Online-style pose for an enemy.
 * Locks sx = 1, sy = 1, shearX = 0 (no rubbery squash/stretch or sine wobble)
 * and drives limb/body articulation from discrete strideStep (0..3) and state.
 */
function computeEnemyPose(enemy, rawPose, time) {
  const walkPhase = Number(enemy?.walkPhase || 0);
  const hasExplicitState = Boolean(rawPose && typeof rawPose.state === 'string');

  let state = hasExplicitState ? rawPose.state : 'idle';
  let strideStep = Number.isFinite(rawPose?.strideStep)
    ? ((rawPose.strideStep % 4) + 4) % 4
    : (walkPhase > 0 ? Math.floor((((walkPhase % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) / (Math.PI * 2) * 4) % 4 : 0);

  let hop = 0;
  let bodyOx = Number(rawPose?.bodyOx || 0);
  let bodyOy = Number(rawPose?.bodyOy || 0);
  let bodyRot = Number(rawPose?.bodyRot || 0);
  let weaponRot = Number(rawPose?.weaponRot ?? 0.12);
  let weaponOx = Number(rawPose?.weaponOx || 0);
  let weaponOy = Number(rawPose?.weaponOy || 0);
  let offhandRot = Number(rawPose?.offhandRot ?? -0.1);
  let offhandOx = Number(rawPose?.offhandOx || 0);
  let offhandOy = Number(rawPose?.offhandOy || 0);

  if (!hasExplicitState) {
    if ((enemy?.hitFlash || 0) > 0) {
      state = 'hit';
      bodyRot = -0.12;
      bodyOx = -2;
      weaponRot = 0.5;
    } else if (enemy?.activeTelegraph || enemy?.motionType === 'windup') {
      state = 'windup';
      bodyOx = -1;
      bodyOy = 1;
      weaponRot = -1.05;
    } else if ((enemy?.castRaiseTimer || 0) > 0) {
      state = 'cast';
      hop = 3;
      weaponOy = -4;
      offhandOy = -4;
    } else if ((enemy?.motionTimer || 0) > 0) {
      const dur = Number(enemy.motionDur || 0.28);
      const t = dur > 0 ? Math.max(0, Math.min(1, 1 - enemy.motionTimer / dur)) : 0.5;
      if (t < 0.25) {
        state = 'windup';
        bodyOx = -1;
        bodyOy = 1;
        weaponRot = -1.05;
      } else if (t < 0.72) {
        state = 'strike';
        bodyOx = 2;
        weaponRot = rawPose?.weaponRot ?? 1.25;
      } else {
        state = 'recover';
        bodyOx = 1;
        weaponRot = 0.65;
      }
    } else if (walkPhase > 0) {
      state = 'walk';
      hop = strideStep === 1 || strideStep === 3 ? 2 : 0;
    } else {
      state = 'idle';
      const idleFrame = Math.floor(time / 0.45) % 2;
      bodyOy = idleFrame === 1 ? 1 : 0;
    }
  } else {
    hop = state === 'walk' && (strideStep === 1 || strideStep === 3)
      ? Math.max(Number(rawPose?.hop || 0), 2)
      : Number(rawPose?.hop || 0);
  }

  return {
    state,
    strideStep,
    sx: 1,
    sy: 1,
    shearX: 0,
    hop,
    bodyOx,
    bodyOy,
    bodyRot,
    weaponRot,
    weaponOx,
    weaponOy,
    offhandRot,
    offhandOx,
    offhandOy,
  };
}

const SLIME_STAGE1_GRID = [
  '......OO......',
  '.....ORRO.....',
  '....ORMMRO....',
  '...ORHHMMMO...',
  '..ORHMMMMMMO..',
  '.ORMMEEMMMMSO.',
  '.ORMMBMMEEMSO.',
  '.OMMMMMMMMMSSO',
  '.OMMMMMMMMSSSO',
  '..OSSMMMMSSSO.',
  '...OOOOOOOOO..',
];

const SLIME_STAGE2_GRID = [
  '......OO.......',
  '.....ORTO......',
  '....ORMVRO.....',
  '...ORHMTMMO....',
  '..ORMMVMMMMO...',
  '.ORMMGGMMGMSO..',
  '.OMTMVMMMMTSSO.',
  '.OMMMMMVMMSSSO.',
  '.OSSSSMMMTSSSO.',
  '..OSSSOOOSSSO..',
  '...OOO...OOO...',
];

const SLIME_STAGE3_GRID = [
  '...OO....OO....',
  '..OTRO..ORTO...',
  '..OMVROORVMO...',
  '.ORHMTMMTMVRO..',
  '.OMMVMMMMVMMO..',
  'ORMGGMMMMGGMSO.',
  'OMTMVMVVMMTSSO.',
  'OMMMVMMMMMSSSO.',
  'OSSSSMTMMSSSSO.',
  '.OOOOSSSSOOOO..',
];

const SLIME_STAGE4_SLUG_GRID = [
  '............OO..OO....',
  '...........OAO..OAO...',
  '..........OARO..OARO..',
  '......OOO.ORMMOORMMO..',
  '.....ORMMOOMMMMMMMMO..',
  '....ORMMMORRMGGMMGMSO.',
  '..OOOMMMMRMMMVMMMMSSO.',
  '.OSSOMMMMMMVOWOWOWO...',
  'OSSSOSSMMMMMOOOOOOO...',
  '.OOOSSSMMMSSSO........',
  '...OOOOOOOOOO.........',
];

function drawSlimeRig(ctx, u, norm, pal, pose, time) {
  const c = makeGridColors(pal);
  const idleSettle = pose.state === 'idle' && (Math.floor(time / 0.45) % 2 === 1) ? 1 : 0;
  const poseY = pose.state === 'windup' ? 1 : pose.state === 'strike' ? -1 : idleSettle;

  if (norm.stageIdx >= 3 || norm.spriteKey === 'demonic_slug') {
    const crawlOff = pose.state === 'walk' && (pose.strideStep === 1 || pose.strideStep === 3) ? -1 : 0;
    drawPixelArtGrid(ctx, u, SLIME_STAGE4_SLUG_GRID, -11, -11 + poseY + crawlOff, c, pal.isFlash);
    return;
  }
  const grid = norm.stageIdx === 0 ? SLIME_STAGE1_GRID : norm.stageIdx === 1 ? SLIME_STAGE2_GRID : SLIME_STAGE3_GRID;
  const ox = -Math.floor(grid[0].length / 2);
  drawPixelArtGrid(ctx, u, grid, ox, -grid.length + poseY, c, pal.isFlash);
}

const HOPPER_BODY_S1 = [
  '..........O..O.',
  '.........OA.OA.',
  '........OORRO..',
  '....OOOOORMEO..',
  '..OORMMMORMRO..',
  '.ORMMMMMMMRMO..',
  '.OMMMMMMMSSSO..',
  '..OSSSSSSOO.O..',
  '...........O...',
];

const HOPPER_BODY_CORRUPT = [
  '.......O..O..O.',
  '......OT.OA.OA.',
  '.....OORROORRO.',
  '....OORVTORGEO.',
  '..OORMMVTORMRO.',
  '.ORMTMMVMMMRMO.',
  '.OMMMMMMVSSSO..',
  '..OSSSSSSOO.O..',
  '...........O...',
];

const HOPPER_HIND_LEG = [
  '..OO..',
  '.ORMO.',
  '.OMSO.',
  'OSSO..',
  'O.O...',
];

function drawHopperRig(ctx, u, norm, pal, pose, time) {
  const c = makeGridColors(pal);
  const idleSettle = pose.state === 'idle' && (Math.floor(time / 0.45) % 2 === 1) ? 1 : 0;
  let legKick = 0;
  if (pose.state === 'windup') legKick = 1;
  else if (pose.state === 'strike') legKick = -2;
  else if (pose.state === 'walk' && (pose.strideStep === 1 || pose.strideStep === 3)) legKick = -2;

  const bodyGrid = norm.stageIdx >= 1 || norm.isCorrupted ? HOPPER_BODY_CORRUPT : HOPPER_BODY_S1;
  drawPixelArtGrid(ctx, u, bodyGrid, -7, -11 + idleSettle, c, pal.isFlash);
  drawPixelArtGrid(ctx, u, HOPPER_HIND_LEG, -6, -5 + legKick, c, pal.isFlash);
}

const WISP_FRAME_0 = [
  '.....OO.....',
  '....ORRO....',
  '...ORMMRO...',
  '..ORMAAMRO..',
  '.ORMAEEMARO.',
  '.ORMAEEAMRO.',
  '.OMMMAAMMMSO',
  '..OMMMMMSSO.',
  '...OSSMSSO..',
  '....OSSSO...',
  '.....OSO....',
  '......O.....',
];

const WISP_FRAME_1 = [
  '......OO....',
  '.....ORRO...',
  '...OORMMRO..',
  '..ORMAAMRO..',
  '.ORMAEEMARO.',
  '.ORMAEEAMRO.',
  '.OMMMAAMMMSO',
  '..OMMMMMSSO.',
  '...OSSMSSO..',
  '....OSSO....',
  '.....OO.....',
  '....O.......',
];

const WISP_CORRUPT_FRAME_0 = [
  '...O..OO..O.',
  '...O.OTRO.O.',
  '...OORMVRO..',
  '..ORTMAAMTO.',
  '.ORMVGGMVRO.',
  '.ORMTGGAMRO.',
  '.OMMMVAMMSO.',
  '..OMTMMMSSO.',
  '...OSSVSSO..',
  '....OSSSO...',
  '.....OSO....',
  '......O.....',
];

function drawWispRig(ctx, u, norm, pal, pose, time) {
  const c = makeGridColors(pal);
  const hoverFrame = Math.floor(time / 0.35) % 2;
  const floatY = (hoverFrame === 1 ? -5 : -4) + (pose.state === 'windup' ? 1 : pose.state === 'strike' ? -2 : 0);
  const corrupt = norm.stageIdx >= 1 || norm.isCorrupted;
  const grid = corrupt ? WISP_CORRUPT_FRAME_0 : (hoverFrame === 0 ? WISP_FRAME_0 : WISP_FRAME_1);

  drawPixelArtGrid(ctx, u, grid, -6, -12 + floatY, c, pal.isFlash);
}

const BEE_WING_UP = [
  '...OOO..OOO...',
  '..OAAAO.OAAO..',
  '..OAAAO.OAAO..',
  '...OOO...OO...',
];

const BEE_WING_DN = [
  '..OOO....OOO..',
  '..OAAO..OAAO..',
  '...OO....OO...',
];

const BEE_BODY_S1 = [
  '........OOOO..',
  '..OOOOOORMEO..',
  '.OOMOMOMMMRO..',
  'OOOMOMOMSSSO..',
  '..OOOOOSSSSO..',
];

const BEE_BODY_CORRUPT = [
  '........OOOO..',
  '..OOOOOORMGO..',
  '.OOMTMVMMMRO..',
  'OOOMOMTMSSSO..',
  '..OOOOOSSSSO..',
];

function drawBeeRig(ctx, u, norm, pal, pose, time) {
  const c = makeGridColors(pal);
  const hover = (Math.floor(time / 0.3) % 2) === 0 ? -5 : -4;
  const wingUp = (Math.floor(time / 0.08) % 2) === 0;
  const bodyGrid = norm.stageIdx >= 1 || norm.isCorrupted ? BEE_BODY_CORRUPT : BEE_BODY_S1;

  drawPixelArtGrid(ctx, u, wingUp ? BEE_WING_UP : BEE_WING_DN, -6, -12 + hover, c, pal.isFlash);
  drawPixelArtGrid(ctx, u, bodyGrid, -7, -9 + hover, c, pal.isFlash);
}

const BOAR_BODY_S1 = [
  '.....OOOOOOO......',
  '...OOSSSSSSSOO....',
  '..ORMMMMMMMMMRO...',
  '.ORMMMMMMMMMMMEO..',
  'OORMMMMMMMMMMMRRO.',
  'O.OMMMMMMMMMMMWWO.',
  '..OMMMMMMMMMSSWW..',
  '..OSSSSSSSSSOOO...',
];

const BOAR_BODY_CORRUPT = [
  '....OOTOTOTOO.....',
  '...OOSSVSVSSOO....',
  '..ORMTMMMMVMMRO...',
  '.ORMVMMMMMTMMMGO..',
  'OORMMMMMMMMMMMRRO.',
  'O.OMMMVMMMMMMMWWO.',
  '..OMMMMMMMMTSSWW..',
  '..OSSSSSSSSSOOO...',
];

const BOAR_LEGS = [
  '..OO......OO..',
  '.OSMO....OSMO.',
  '..OO......OO..',
];

function drawBoarRig(ctx, u, norm, pal, pose, time) {
  const c = makeGridColors(pal);
  let legOx = 0;
  if (pose.state === 'walk') {
    legOx = pose.strideStep === 0 ? -1 : pose.strideStep === 2 ? 1 : 0;
  } else if (pose.state === 'windup') legOx = 1;
  else if (pose.state === 'strike') legOx = -1;

  const bodyGrid = norm.stageIdx >= 1 || norm.isCorrupted ? BOAR_BODY_CORRUPT : BOAR_BODY_S1;
  drawPixelArtGrid(ctx, u, BOAR_LEGS, -7 + legOx, -3, c, pal.isFlash);
  drawPixelArtGrid(ctx, u, bodyGrid, -9, -10, c, pal.isFlash);
}

const HOUND_BODY_S1 = [
  '.............OO...',
  '............OASO..',
  '...........ORMROO.',
  'OO........ORMEEMRO',
  'OSSO..OOOOORMMMMWO',
  '.OSSORMMMMMMMRROO.',
  '..OORMMMMMMMMMSO..',
  '...OMMMMMMMMMSSO..',
  '...OSSSSSSSSSOO...',
];

const HOUND_BODY_CORRUPT = [
  '..........OO.OO...',
  '.........OATOASO..',
  '........OATORMROO.',
  'OA.....OATORMGEMRO',
  'OATO..OOOTORMMMMWO',
  '.OATORMMVMMVMRROO.',
  '..OORMMMVMMMMMSO..',
  '...OMMMMMMMMVSSO..',
  '...OSSSSSSSSSOO...',
];

const HOUND_LEGS_A = [
  '..OO......OO..',
  '.OSMO....OSMO.',
  '.OSSO....OSSO.',
  '..OO......OO..',
];

const HOUND_LEGS_B = [
  '.OO........OO.',
  '.OMO......OMO.',
  '..OO......OO..',
];

function drawHoundRig(ctx, u, norm, pal, pose, time) {
  const c = makeGridColors(pal);
  const isHellHound = norm.spriteKey === 'hell_hound' || norm.stageIdx >= 3;
  const corrupt = isHellHound || norm.stageIdx >= 1 || norm.isCorrupted;

  let legOx = 0;
  if (pose.state === 'walk') {
    if (pose.strideStep === 0) legOx = -1;
    else if (pose.strideStep === 2) legOx = 1;
  } else if (pose.state === 'windup') legOx = 1;
  else if (pose.state === 'strike') legOx = -1;

  const bodyGrid = corrupt ? HOUND_BODY_CORRUPT : HOUND_BODY_S1;
  const legGrid = (pose.strideStep === 1 || pose.strideStep === 3) ? HOUND_LEGS_B : HOUND_LEGS_A;

  drawPixelArtGrid(ctx, u, legGrid, -7 + legOx, -4, c, pal.isFlash);
  drawPixelArtGrid(ctx, u, bodyGrid, -9, -12, c, pal.isFlash);
}

function drawHumanoidRig(ctx, u, norm, pal, pose, time, cfg) {
  const {
    bodyW = 10,
    bodyH = 12,
    headW = 8,
    headH = 8,
    shoulderW = 0,
    weapon = null,
    shield = false,
    robe = false,
    horns = false,
    crown = false,
    hood = false,
  } = cfg;

  let legLOff = 0;
  let legROff = 0;
  if (pose.state === 'walk') {
    if (pose.strideStep === 0) { legLOff = 2; legROff = -2; }
    else if (pose.strideStep === 2) { legLOff = -2; legROff = 2; }
  } else if (pose.state === 'windup') {
    legLOff = -2; legROff = 2;
  } else if (pose.state === 'strike') {
    legLOff = 3; legROff = -1;
  }

  const legY = -8;
  const torsoY = legY - bodyH;
  const headY = torsoY - headH;

  // Back cape for bosses / leaders (sweeps back on strike/walk passing frames)
  if (crown || cfg.cape) {
    const capeSweep = pose.state === 'strike' || (pose.state === 'walk' && (pose.strideStep === 1 || pose.strideStep === 3)) ? -2 : 0;
    pxBox(ctx, u, -bodyW / 2 - 3 + capeSweep, torsoY + 1, bodyW + 4, bodyH + 6, pal, 'shadow');
  }

  // Offhand / Shield behind body
  if (shield) {
    drawShield(ctx, u, pal, -bodyW / 2 - 2, torsoY + 5, pose.offhandRot || 0, pose.offhandOx || 0, pose.offhandOy || 0);
  }

  // Legs or Robe hem
  if (robe) {
    pxBox(ctx, u, -bodyW / 2 - 1, legY - 2, bodyW + 2, 10, pal, 'shadow');
  } else {
    pxBox(ctx, u, -bodyW / 2 + 1 + legLOff * 0.5, legY, 4, 8, pal, 'shadow');
    pxBox(ctx, u, bodyW / 2 - 5 + legROff * 0.5, legY, 4, 8, pal, 'mid');
  }

  // Torso
  pxBox(ctx, u, -bodyW / 2, torsoY, bodyW, bodyH, pal, 'mid');
  if (shoulderW > 0) {
    pxBox(ctx, u, -bodyW / 2 - shoulderW, torsoY, shoulderW + 2, 5, pal, 'rim');
    pxBox(ctx, u, bodyW / 2 - 2, torsoY, shoulderW + 2, 5, pal, 'rim');
  }

  // Head
  pxBox(ctx, u, -headW / 2, headY, headW, headH, pal, hood ? 'shadow' : 'rim');
  if (crown) {
    pxBox(ctx, u, -headW / 2, headY - 4, headW, 4, pal, 'accent');
    pxBox(ctx, u, -headW / 2 - 2, headY - 7, 2, 4, pal, 'accent');
    pxBox(ctx, u, headW / 2, headY - 7, 2, 4, pal, 'accent');
  } else if (horns || norm.stageIdx >= 2) {
    pxBox(ctx, u, -headW / 2 - 2, headY - 3, 2, 4, pal, 'accent');
    pxBox(ctx, u, headW / 2, headY - 3, 2, 4, pal, 'accent');
  }

  if (!pal.isFlash) {
    px(ctx, u, -2, headY + 3, 2, 2, pal.eye);
    px(ctx, u, 2, headY + 3, 2, 2, pal.eye);
  }

  // Front Weapon Arm
  if (weapon) {
    drawWeapon(ctx, u, weapon, pal, bodyW / 2 + 2, torsoY + 5, pose.weaponRot || 0, pose.weaponOx || 0, pose.weaponOy || 0);
  } else {
    // Clawed arm
    pxBox(ctx, u, bodyW / 2, torsoY + 2, 3, 8, pal, 'rim');
  }

  drawCorruptionDetails(ctx, u, norm, pal, time, bodyW, Math.abs(headY));
}

function drawArchetypeGeometry(ctx, u, norm, pal, pose, time) {
  const k = norm.spriteKey;
  const a = norm.archetype;

  if (
    a === 'slime' || a === 'mint_gel' ||
    k === 'poring' || k === 'rose_gel' || k === 'mint_gel' || k === 'slime' ||
    k === 'tainted_gel' || k === 'poporing' || k === 'possessed_blighted_gel' || k === 'demonic_slug'
  ) {
    drawSlimeRig(ctx, u, norm, pal, pose, time);
    return 18;
  }
  if (k === 'hopper' || k === 'meadow_critter') {
    drawHopperRig(ctx, u, norm, pal, pose, time);
    return 18;
  }
  if (k === 'wisp' || k === 'sun_wisp') {
    drawWispRig(ctx, u, norm, pal, pose, time);
    return 18;
  }
  if (k === 'bee') {
    drawBeeRig(ctx, u, norm, pal, pose, time);
    return 18;
  }
  if (k === 'boar' || k === 'early_edge_hell_scab' || k === 'hell_scab' || a === 'hell_scab') {
    drawBoarRig(ctx, u, norm, pal, pose, time);
    return 19;
  }
  if (k === 'scavenger' || k === 'hell_hound' || k === 'wolf') {
    drawHoundRig(ctx, u, norm, pal, pose, time);
    return 20;
  }
  if (k === 'zombie') {
    drawHumanoidRig(ctx, u, norm, pal, pose, time, { bodyW: 10, bodyH: 12, headW: 8, headH: 8 });
    return 28;
  }
  if (k === 'goblin') {
    drawHumanoidRig(ctx, u, norm, pal, pose, time, { bodyW: 9, bodyH: 10, headW: 8, headH: 7, weapon: 'dagger' });
    return 25;
  }
  if (k === 'armored_minion') {
    drawHumanoidRig(ctx, u, norm, pal, pose, time, { bodyW: 11, bodyH: 12, headW: 8, headH: 8, shoulderW: 2, weapon: 'dagger', shield: true });
    return 28;
  }
  if (k === 'pack_leader') {
    drawHumanoidRig(ctx, u, norm, pal, pose, time, { bodyW: 12, bodyH: 13, headW: 8, headH: 8, shoulderW: 3, weapon: 'cleaver', cape: true, horns: true });
    return 30;
  }
  if (k === 'priest') {
    drawHumanoidRig(ctx, u, norm, pal, pose, time, { bodyW: 10, bodyH: 13, headW: 8, headH: 8, robe: true, hood: true, weapon: 'staff' });
    return 29;
  }
  if (k === 'abyssal_mage' || k === 'wraith') {
    drawHumanoidRig(ctx, u, norm, pal, pose, time, { bodyW: 11, bodyH: 14, headW: 8, headH: 8, shoulderW: 2, robe: true, hood: true, horns: true, weapon: 'staff' });
    return 31;
  }
  if (k === 'doom_knight') {
    drawHumanoidRig(ctx, u, norm, pal, pose, time, { bodyW: 13, bodyH: 14, headW: 9, headH: 8, shoulderW: 3, horns: true, weapon: 'greatsword', shield: true, cape: true });
    return 32;
  }
  if (k === 'brute' || k === 'pit_brute' || k === 'golem') {
    drawHumanoidRig(ctx, u, norm, pal, pose, time, {
      bodyW: 16,
      bodyH: 15,
      headW: 9,
      headH: 7,
      shoulderW: 4,
      horns: k === 'pit_brute',
      weapon: 'club',
    });
    return 32;
  }
  if (norm.isBoss || k === 'boss_monarch') {
    drawHumanoidRig(ctx, u, norm, pal, pose, time, {
      bodyW: 16,
      bodyH: 16,
      headW: 10,
      headH: 9,
      shoulderW: 5,
      crown: true,
      cape: true,
      weapon: 'halberd',
      shield: true,
    });
    return 36;
  }

  // Fallback for any custom/legacy sprite
  drawHumanoidRig(ctx, u, norm, pal, pose, time, { bodyW: 10, bodyH: 12, headW: 8, headH: 8, weapon: 'dagger' });
  return 28;
}

function drawStatusEffects(ctx, u, enemy, renderHeightPx, time) {
  if (enemy.chillTimer > 0) {
    ctx.fillStyle = 'rgba(103, 232, 249, 0.75)';
    ctx.fillRect(-Math.round(8 * u), -Math.round(renderHeightPx * 0.65), Math.max(2, Math.round(2 * u)), Math.max(2, Math.round(2 * u)));
    ctx.fillRect(Math.round(6 * u), -Math.round(renderHeightPx * 0.45), Math.max(2, Math.round(2 * u)), Math.max(2, Math.round(2 * u)));
  }
  if (enemy.burnTimer > 0) {
    const f = Math.sin(time * 16) * 2;
    ctx.fillStyle = '#fb923c';
    ctx.fillRect(Math.round((-4 + f) * u), -Math.round(renderHeightPx * 0.8), Math.max(2, Math.round(2 * u)), Math.max(2, Math.round(2 * u)));
    ctx.fillStyle = '#fde047';
    ctx.fillRect(Math.round((4 - f) * u), -Math.round(renderHeightPx * 0.5), Math.max(2, Math.round(2 * u)), Math.max(2, Math.round(2 * u)));
  }
  if (enemy.poisonTimer > 0) {
    const d = (time * 6) % 4;
    ctx.fillStyle = '#84cc16';
    ctx.fillRect(Math.round(-3 * u), -Math.round(renderHeightPx * 0.4 + d * u), Math.max(2, Math.round(2 * u)), Math.max(2, Math.round(2 * u)));
  }
}

function drawAggroAndModPips(ctx, sx, sy, renderHeightPx, norm) {
  const topY = Math.round(sy - renderHeightPx - 6);

  // Instant aggro crimson chevron
  if (norm.instantAggro) {
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(Math.round(sx - 3), topY - 8, 6, 5);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(Math.round(sx - 2), topY - 7, 4, 3);
  }

  // Modifier rune pips
  if (norm.modifiers.length > 0) {
    const pipW = 4;
    const gap = 2;
    const totalW = norm.modifiers.length * pipW + (norm.modifiers.length - 1) * gap;
    let pxStart = Math.round(sx - totalW / 2);
    const pipY = topY - (norm.instantAggro ? 14 : 7);

    for (let i = 0; i < norm.modifiers.length; i++) {
      const m = norm.modifiers[i];
      const color = m === 'plus_hp' || m === 'hp_aura'
        ? '#22c55e'
        : m === 'plus_atk' || m === 'atk_aura'
          ? '#ef4444'
          : m === 'plus_spd'
            ? '#38bdf8'
            : '#f59e0b';
      ctx.fillStyle = OUTLINE;
      ctx.fillRect(pxStart - 1, pipY - 1, pipW + 2, pipW + 2);
      ctx.fillStyle = color;
      ctx.fillRect(pxStart, pipY, pipW, pipW);
      pxStart += pipW + gap;
    }
  }
}

function drawHpBar(ctx, sx, sy, renderHeightPx, enemy, norm, barColor, isTarget) {
  const maxHp = Number(enemy.maxHp ?? 1);
  const hp = Number(enemy.hp ?? maxHp);
  if (!norm.isBoss && !isTarget && hp >= maxHp) return;

  const barW = norm.isBoss ? 56 : Math.max(26, Math.min(44, Math.round(renderHeightPx * 0.55)));
  const barH = norm.isBoss ? 5 : 4;
  const x = Math.round(sx - barW / 2);
  const y = Math.round(sy - renderHeightPx - 6);
  const frac = maxHp > 0 ? clamp(hp / maxHp, 0, 1) : 0;

  ctx.fillStyle = OUTLINE;
  ctx.fillRect(x - 1, y - 1, barW + 2, barH + 2);
  ctx.fillStyle = '#271c24';
  ctx.fillRect(x, y, barW, barH);
  ctx.fillStyle = barColor || (norm.isBoss ? '#c084fc' : '#e64855');
  ctx.fillRect(x, y, Math.round(barW * frac), barH);

  if (isTarget) {
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 1;
    ctx.strokeRect(x - 2, y - 2, barW + 4, barH + 4);
  }
}

/**
 * Draws a crisp, pixel-art multi-part enemy anchored at ground contact (Math.round(sx), Math.round(sy)).
 * @param {CanvasRenderingContext2D} ctx
 * @param {object} enemy
 * @param {number} sx
 * @param {number} sy
 * @param {number} [time=0]
 * @param {object} [options={}]
 */
export function drawCompositeEnemy(ctx, enemy, sx, sy, time = 0, options = {}) {
  if (!ctx || !enemy) return;

  const norm = normalizeEnemy(enemy);
  const worldHeightM = getEnemyWorldHeightM(enemy);
  const renderHeightPx = Math.max(16, Math.round(worldHeightM * RENDER_PX_PER_METER));

  const pose = computeEnemyPose(enemy, options.pose, time);
  const zHeight = Number(options.zHeight ?? enemy.zHeight ?? 0);
  const showHpBar = options.showHpBar !== false;
  const isTarget = Boolean(options.isTarget);

  const groundX = Math.round(sx);
  const groundY = Math.round(sy);
  const shadowScale = Math.max(0.55, 1 - (pose.hop + zHeight) * 0.02);

  const extSpec = resolveExternalSprite(norm, enemy);
  const extEntry = extSpec ? getLoadedExternalSprite(extSpec.cacheKey, extSpec.url) : null;
  const isSunWisp = extSpec?.spriteKey === 'sun_wisp';
  const wispHoverPx = isSunWisp
    ? Math.round(renderHeightPx * 0.22) + (Math.floor(time / 0.35) % 2 === 1 ? 1 : 0)
    : 0;

  ctx.save();
  ctx.imageSmoothingEnabled = false;

  // 1. Ground Contact Shadow
  drawGroundShadow(ctx, groundX, groundY, renderHeightPx, shadowScale, extSpec?.spriteKey || norm.spriteKey);

  // 2. Aura / Halo Underlay
  drawAuraUnderlay(ctx, groundX, groundY, renderHeightPx, norm, time);

  // 3-7. Articulated Body & Status Cues (sx = 1, sy = 1, shearX = 0)
  const pal = resolvePalette(norm, enemy.hitFlash || 0, enemy.activeTelegraph, time);
  const canonicalH = norm.isBoss ? 36 : norm.archetype === 'slime' && norm.stageIdx < 3 ? 18 : 28;
  const u = renderHeightPx / canonicalH;

  ctx.save();
  if (extEntry) {
    const { img, flashCanvas } = extEntry;
    const aspect = img.naturalWidth / Math.max(1, img.naturalHeight);
    const drawH = renderHeightPx;
    const drawW = Math.max(12, Math.round(drawH * aspect));

    let spriteOx = 0;
    let spriteOy = 0;
    if (pose.state === 'idle') {
      spriteOy = Math.floor(time / 0.45) % 2 === 1 ? 1 : 0;
    } else if (pose.state === 'walk') {
      spriteOy = pose.strideStep === 1 || pose.strideStep === 3 ? -2 : 0;
    } else if (pose.state === 'windup') {
      spriteOx = -1;
      spriteOy = 1;
    } else if (pose.state === 'strike') {
      spriteOx = 2;
      spriteOy = -1;
    } else if (pose.state === 'hit') {
      spriteOx = -2;
    }

    ctx.translate(
      Math.round(groundX + spriteOx),
      Math.round(groundY - zHeight - wispHoverPx + spriteOy)
    );
    ctx.scale(extSpec.useFlip && enemy.flip ? -1 : 1, 1);
    ctx.imageSmoothingEnabled = false;
    const srcImg = pal.isFlash && flashCanvas ? flashCanvas : img;
    ctx.drawImage(srcImg, Math.round(-drawW / 2), Math.round(-drawH), drawW, drawH);
    drawStatusEffects(ctx, u, enemy, renderHeightPx, time);
  } else {
    ctx.translate(groundX, Math.round(groundY - pose.hop - zHeight + pose.bodyOy));
    ctx.rotate(pose.bodyRot);
    ctx.scale(enemy.flip ? -1 : 1, 1);
    if (pose.bodyOx) ctx.translate(Math.round(pose.bodyOx * u * 0.5), 0);

    drawArchetypeGeometry(ctx, u, norm, pal, pose, time);
    drawStatusEffects(ctx, u, enemy, renderHeightPx, time);
  }
  ctx.restore();

  // 8. Modifier Rune Pips, Aggro Chevron & HP Bar
  const topOffset = wispHoverPx + pose.hop + zHeight;
  drawAggroAndModPips(ctx, groundX, groundY - topOffset, renderHeightPx, norm);
  if (showHpBar) {
    drawHpBar(ctx, groundX, groundY - topOffset, renderHeightPx, enemy, norm, options.barColor, isTarget);
  }

  ctx.restore();
}

/**
 * Renders a centered thumbnail of an enemy archetype/stage/variant into a UI canvas.
 * @param {HTMLCanvasElement} canvas
 * @param {string} spriteKey
 * @param {string} [variant='base']
 * @param {number} [stageIndex=0]
 * @param {string[]} [modifiers=[]]
 */
export function drawCompositeEnemyThumb(canvas, spriteKey, variant = 'base', stageIndex = 0, modifiers = []) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingEnabled = false;

  const syntheticEnemy = {
    lineageKey: spriteKey,
    spriteKey,
    variant,
    stageIndex,
    modifiers: Array.isArray(modifiers) ? modifiers : [],
    hp: 100,
    maxHp: 100,
    walkPhase: 0,
  };

  const norm = normalizeEnemy(syntheticEnemy);
  const extSpec = resolveExternalSprite(norm, syntheticEnemy);
  if (extSpec && !getLoadedExternalSprite(extSpec.cacheKey, extSpec.url)) {
    queueExternalThumbCallback(extSpec.cacheKey, extSpec.url, () => {
      drawCompositeEnemyThumb(canvas, spriteKey, variant, stageIndex, modifiers);
    });
  }

  const worldH = getEnemyWorldHeightM(syntheticEnemy);
  const rawPx = worldH * RENDER_PX_PER_METER;
  const maxThumbH = Math.max(16, canvas.height * 0.72);
  const fitScale = rawPx > maxThumbH ? maxThumbH / rawPx : 1;

  ctx.save();
  ctx.translate(Math.round(canvas.width / 2), Math.round(canvas.height * 0.85));
  ctx.scale(fitScale, fitScale);
  drawCompositeEnemy(ctx, syntheticEnemy, 0, 0, 0, { showHpBar: false });
  ctx.restore();
}
