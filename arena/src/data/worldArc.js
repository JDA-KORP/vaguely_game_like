/**
 * 7-Map World Progression Arc & Endless Rift (Map 8+) Biome Definitions
 * Zero DOM/browser globals.
 */

import { createRng, hashSeed } from '../core/prng.js';
import {
  BASE_TEMPLATES,
  getBaseTemplate,
  registerBaseTemplate,
  listBaseTemplates,
} from './baseTemplates.js';
import {
  BIOME_DEFS,
  BIOME_ORDER,
  getBiomeDef,
} from './biomeDefs.js';

export {
  BASE_TEMPLATES,
  getBaseTemplate,
  registerBaseTemplate,
  listBaseTemplates,
  BIOME_DEFS,
  BIOME_ORDER,
  getBiomeDef,
};

export const ENDLESS_BIOMES = Object.freeze([
  'meadow',
  'wilds',
  'ruins',
  'cavern',
  'mire',
  'hell',
]);

const BIOME_TO_ZONE_ID = Object.freeze({
  meadow: 'sunlit_meadows',
  wilds: 'whispering_wilds',
  ruins: 'sunken_ruins',
  cavern: 'hollow_caverns',
  mire: 'festering_mire',
  hell: 'hellforge_depths',
});

export const WORLD_ARC_ORDER = Object.freeze([
  'prontera_hub',
  'sunlit_meadows',
  'whispering_wilds',
  'sunken_ruins',
  'hollow_caverns',
  'festering_mire',
  'hellforge_depths',
]);

export const ZONE_ID_ALIASES = Object.freeze({
  poring_meadow: 'sunlit_meadows',
  ashen_outskirts: 'sunken_ruins',
  twilight_ruins: 'sunken_ruins',
  hellfire_catacombs: 'hellforge_depths',
});

export const WORLD_ARC = Object.freeze({
  prontera_hub: Object.freeze({
    id: 'prontera_hub',
    ringIndex: 1,
    mapIndex: 1,
    name: 'Prontera Plaza',
    subtitle: 'Sunlit Sanctuary & Outer-Edge Taint',
    mood: 'hub',
    baseTemplateId: 'prontera_plaza',
    arenaSize: 152,
    halfW: 76,
    halfH: 76,
    defaultSpawn: Object.freeze({ x: 0, y: 3.4 }),
    safeZone: Object.freeze({
      type: 'sanctuary',
      kind: 'sanctuary',
      x: 0,
      y: 0,
      radius: 13.5,
      label: 'Prontera Sanctuary',
    }),
    wavesEnabled: false,
    recommendedLevel: 1,
    powerBudget: 1.0,
    tierMultiplier: 1.0,
    safeCoreRadius: 13.5,
    denExclusionRadius: 17.5,
    archetypePool: Object.freeze(['slime', 'mint_gel', 'hopper']),
    corruptedPool: Object.freeze(['slime', 'mint_gel']),
    edgeOverlapPool: Object.freeze(['hell_scab']),
    corruptedVariantCount: Object.freeze([1, 2]),
    denCount: Object.freeze([1, 2]),
    candidateBossSpots: 0,
    bossArchetypeId: null,
    exits: Object.freeze([
      Object.freeze({
        direction: 'N',
        targetZoneId: 'sunlit_meadows',
        label: 'North Gate: Sunlit Meadows',
        targetSpawn: Object.freeze({ x: 0, y: 71.5 }),
      }),
      Object.freeze({
        direction: 'E',
        targetZoneId: 'sunlit_meadows',
        label: 'East Gate: Sunlit Meadows',
        targetSpawn: Object.freeze({ x: 0, y: 71.5 }),
      }),
      Object.freeze({
        direction: 'S',
        targetZoneId: 'sunlit_meadows',
        label: 'South Gate: Sunlit Meadows',
        targetSpawn: Object.freeze({ x: 0, y: 71.5 }),
      }),
      Object.freeze({
        direction: 'W',
        targetZoneId: 'sunlit_meadows',
        label: 'West Gate: Sunlit Meadows',
        targetSpawn: Object.freeze({ x: 0, y: 71.5 }),
      }),
    ]),
    palette: Object.freeze({
      bg: '#1c2430',
      tileA: '#d9ccb4',
      tileB: '#cbbba0',
      tileStroke: '#b5a284',
      borderA: '#a69274',
      borderB: '#8f7b5e',
      borderStroke: '#736046',
      centerAccent: '#e8dcbe',
      pillarLeft: '#b8a88e',
      pillarRight: '#8c7d65',
      pillarTop: '#e8dcc5',
      pillarStroke: '#594d3c',
      terraceTile: '#e9e2d2',
      runnerCrimson: '#9c2b33',
      runnerGold: '#d4a644',
      sandMid: '#c7aa79',
      sandDark: '#a68857',
    }),
  }),

  sunlit_meadows: Object.freeze({
    id: 'sunlit_meadows',
    ringIndex: 2,
    mapIndex: 2,
    name: 'Sunlit Meadows',
    subtitle: 'Pastoral Glades & Early Scavenger Packs',
    mood: 'meadow',
    arenaSize: 224,
    halfW: 112,
    halfH: 112,
    defaultSpawn: Object.freeze({ x: 0, y: 71.5 }),
    safeZone: Object.freeze({
      type: 'forward_camp',
      kind: 'forward_camp',
      x: 0,
      y: 71.5,
      radius: 9.8,
      label: 'Meadow Waystation',
    }),
    entryCamp: Object.freeze({ x: 0, y: 71.5, radius: 9.8 }),
    wavesEnabled: false,
    recommendedLevel: 3,
    powerBudget: 1.65,
    tierMultiplier: 1.5,
    safeCoreRadius: 9.8,
    archetypePool: Object.freeze(['slime', 'hopper', 'scavenger']),
    corruptedPool: Object.freeze(['slime', 'hopper']),
    edgeOverlapPool: Object.freeze(['boar', 'bee']),
    corruptedVariantCount: Object.freeze([2, 3]),
    denCount: Object.freeze([2, 3]),
    candidateBossSpots: 3,
    bossArchetypeId: 'boss_monarch',
    exits: Object.freeze([
      Object.freeze({
        direction: 'NE',
        targetZoneId: 'whispering_wilds',
        label: 'Northeast Trail: Whispering Wilds',
        targetSpawn: Object.freeze({ x: -51.97, y: 51.97 }),
      }),
    ]),
    palette: Object.freeze({
      bg: '#122015',
      tileA: '#6c9c56',
      tileB: '#5e8c49',
      tileStroke: '#4c733a',
      borderA: '#466936',
      borderB: '#38542a',
      borderStroke: '#293e1e',
      centerAccent: '#7fb066',
      pillarLeft: '#8f7d65',
      pillarRight: '#695b48',
      pillarTop: '#b09d82',
      pillarStroke: '#3d3428',
    }),
  }),

  whispering_wilds: Object.freeze({
    id: 'whispering_wilds',
    ringIndex: 3,
    mapIndex: 3,
    name: 'Whispering Wilds',
    subtitle: 'Overgrown Thickets & Scattered Fringe Undead',
    mood: 'wilds',
    arenaSize: 248,
    halfW: 124,
    halfH: 124,
    defaultSpawn: Object.freeze({ x: -51.97, y: 51.97 }),
    safeZone: Object.freeze({
      type: 'forward_camp',
      kind: 'forward_camp',
      x: -51.97,
      y: 51.97,
      radius: 10.6,
      label: 'Thicket Stockade',
    }),
    entryCamp: Object.freeze({ x: -51.97, y: 51.97, radius: 10.6 }),
    wavesEnabled: false,
    recommendedLevel: 6,
    powerBudget: 2.8,
    tierMultiplier: 2.3,
    safeCoreRadius: 10.6,
    archetypePool: Object.freeze(['boar', 'bee', 'scavenger', 'slime', 'hopper', 'zombie', 'ts_wolf']),
    corruptedPool: Object.freeze(['boar', 'bee', 'scavenger', 'slime']),
    edgeOverlapPool: Object.freeze(['slime', 'hopper', 'armored_minion']),
    corruptedVariantCount: Object.freeze([2, 3]),
    denCount: Object.freeze([2, 3]),
    candidateBossSpots: 3,
    bossArchetypeId: 'boss_monarch',
    exits: Object.freeze([
      Object.freeze({
        direction: 'E',
        targetZoneId: 'sunken_ruins',
        label: 'East Causeway: Sunken Ruins',
        targetSpawn: Object.freeze({ x: -75.5, y: 0 }),
      }),
    ]),
    palette: Object.freeze({
      bg: '#0e1712',
      tileA: '#4d734b',
      tileB: '#416340',
      tileStroke: '#324f32',
      borderA: '#314a30',
      borderB: '#263b25',
      borderStroke: '#1a2919',
      centerAccent: '#5f875c',
      pillarLeft: '#6e6556',
      pillarRight: '#4f483d',
      pillarTop: '#8f8472',
      pillarStroke: '#2e2922',
    }),
  }),

  sunken_ruins: Object.freeze({
    id: 'sunken_ruins',
    ringIndex: 4,
    mapIndex: 4,
    name: 'Sunken Ruins',
    subtitle: 'Weathered Stone & Organized Warbands',
    mood: 'ruins',
    arenaSize: 272,
    halfW: 136,
    halfH: 136,
    defaultSpawn: Object.freeze({ x: -75.5, y: 0 }),
    safeZone: Object.freeze({
      type: 'forward_camp',
      kind: 'forward_camp',
      x: -75.5,
      y: 0,
      radius: 11.4,
      label: 'Vanguard Stone Keep',
    }),
    entryCamp: Object.freeze({ x: -75.5, y: 0, radius: 11.4 }),
    wavesEnabled: false,
    recommendedLevel: 10,
    powerBudget: 4.8,
    tierMultiplier: 3.6,
    safeCoreRadius: 11.4,
    archetypePool: Object.freeze(['scavenger', 'armored_minion', 'pack_leader', 'priest', 'zombie', 'ts_cleric']),
    corruptedPool: Object.freeze(['scavenger', 'armored_minion', 'pack_leader', 'zombie']),
    edgeOverlapPool: Object.freeze(['boar', 'brute', 'ts_brute']),
    corruptedVariantCount: Object.freeze([2, 3]),
    denCount: Object.freeze([3, 4]),
    candidateBossSpots: 4,
    bossArchetypeId: 'boss_monarch',
    exits: Object.freeze([
      Object.freeze({
        direction: 'NW',
        targetZoneId: 'hollow_caverns',
        label: 'Northwest Descent: Hollow Caverns',
        targetSpawn: Object.freeze({ x: 54.8, y: 54.8 }),
      }),
    ]),
    palette: Object.freeze({
      bg: '#11121b',
      tileA: '#5f5a6e',
      tileB: '#514c5e',
      tileStroke: '#3f3b4a',
      borderA: '#423d4d',
      borderB: '#332f3d',
      borderStroke: '#23202b',
      centerAccent: '#726b82',
      pillarLeft: '#6b6578',
      pillarRight: '#4b4757',
      pillarTop: '#8d859c',
      pillarStroke: '#2a2733',
    }),
  }),

  hollow_caverns: Object.freeze({
    id: 'hollow_caverns',
    ringIndex: 5,
    mapIndex: 5,
    name: 'Hollow Caverns',
    subtitle: 'Shadowed Chasms & Hulking Brutes',
    mood: 'cavern',
    baseTemplateId: 'frontier_outpost',
    arenaSize: 288,
    halfW: 144,
    halfH: 144,
    defaultSpawn: Object.freeze({ x: 54.8, y: 54.8 }),
    safeZone: Object.freeze({
      type: 'forward_camp',
      kind: 'forward_camp',
      x: 54.8,
      y: 54.8,
      radius: 11.4,
      label: "Delver's Ironhold",
    }),
    entryCamp: Object.freeze({ x: 54.8, y: 54.8, radius: 11.4 }),
    wavesEnabled: false,
    recommendedLevel: 15,
    powerBudget: 8.2,
    tierMultiplier: 5.6,
    safeCoreRadius: 11.4,
    archetypePool: Object.freeze(['scavenger', 'armored_minion', 'pack_leader', 'priest', 'brute', 'zombie', 'boar', 'bee', 'ts_brute', 'ts_wolf', 'ts_cleric']),
    corruptedPool: Object.freeze(['armored_minion', 'pack_leader', 'priest', 'brute', 'zombie', 'boar', 'bee', 'ts_brute', 'ts_wolf']),
    edgeOverlapPool: Object.freeze(['slime', 'ts_warlord']),
    corruptedVariantCount: Object.freeze([2, 3]),
    denCount: Object.freeze([3, 4]),
    candidateBossSpots: 4,
    bossArchetypeId: 'boss_monarch',
    exits: Object.freeze([
      Object.freeze({
        direction: 'E',
        targetZoneId: 'festering_mire',
        label: 'East Rift: Festering Mire',
        targetSpawn: Object.freeze({ x: -79.5, y: 0 }),
      }),
    ]),
    palette: Object.freeze({
      bg: '#0b0d14',
      tileA: '#3d3f4d',
      tileB: '#333542',
      tileStroke: '#262833',
      borderA: '#2a2c38',
      borderB: '#1f202b',
      borderStroke: '#14151d',
      centerAccent: '#4b4e5e',
      pillarLeft: '#4e5061',
      pillarRight: '#343642',
      pillarTop: '#696c80',
      pillarStroke: '#1a1b24',
    }),
  }),

  festering_mire: Object.freeze({
    id: 'festering_mire',
    ringIndex: 6,
    mapIndex: 6,
    name: 'Festering Mire',
    subtitle: 'Blighted Scablands & Demonic Slugs',
    mood: 'mire',
    arenaSize: 304,
    halfW: 152,
    halfH: 152,
    defaultSpawn: Object.freeze({ x: -79.5, y: 0 }),
    safeZone: Object.freeze({
      type: 'forward_camp',
      kind: 'forward_camp',
      x: -79.5,
      y: 0,
      radius: 10.8,
      label: 'Plagueward Redoubt',
    }),
    entryCamp: Object.freeze({ x: -79.5, y: 0, radius: 10.8 }),
    wavesEnabled: false,
    recommendedLevel: 20,
    powerBudget: 14.0,
    tierMultiplier: 8.8,
    safeCoreRadius: 10.8,
    archetypePool: Object.freeze(['scavenger', 'armored_minion', 'pack_leader', 'priest', 'brute', 'zombie', 'boar', 'bee', 'ts_brute', 'ts_warlord', 'ts_wolf']),
    corruptedPool: Object.freeze(['slime', 'scavenger', 'armored_minion', 'pack_leader', 'priest', 'brute', 'zombie', 'boar', 'bee', 'ts_warlord', 'ts_wolf']),
    edgeOverlapPool: Object.freeze(['doom_knight', 'abyssal_mage', 'ts_mage']),
    corruptedVariantCount: Object.freeze([3, 4]),
    denCount: Object.freeze([3, 5]),
    candidateBossSpots: 4,
    bossArchetypeId: 'boss_monarch',
    exits: Object.freeze([
      Object.freeze({
        direction: 'N',
        targetZoneId: 'hellforge_depths',
        label: 'North Maw: Hellforge Depths',
        targetSpawn: Object.freeze({ x: 0, y: 81.5 }),
      }),
    ]),
    palette: Object.freeze({
      bg: '#171112',
      tileA: '#4f3a36',
      tileB: '#42302d',
      tileStroke: '#302220',
      borderA: '#3b2826',
      borderB: '#2b1c1b',
      borderStroke: '#1c1111',
      centerAccent: '#634740',
      pillarLeft: '#5c413c',
      pillarRight: '#3d2a27',
      pillarTop: '#7a5850',
      pillarStroke: '#241715',
    }),
  }),

  hellforge_depths: Object.freeze({
    id: 'hellforge_depths',
    ringIndex: 7,
    mapIndex: 7,
    name: 'Hellforge Depths',
    subtitle: 'Abyssal Sanctum & Monarch Citadel',
    mood: 'hell',
    arenaSize: 320,
    halfW: 160,
    halfH: 160,
    defaultSpawn: Object.freeze({ x: 0, y: 81.5 }),
    safeZone: Object.freeze({
      type: 'forward_camp',
      kind: 'forward_camp',
      x: 0,
      y: 81.5,
      radius: 12.0,
      label: 'Obsidian War-Citadel',
    }),
    entryCamp: Object.freeze({ x: 0, y: 81.5, radius: 12.0 }),
    wavesEnabled: false,
    recommendedLevel: 26,
    powerBudget: 24.0,
    tierMultiplier: 13.5,
    safeCoreRadius: 12.0,
    archetypePool: Object.freeze(['scavenger', 'doom_knight', 'abyssal_mage', 'priest', 'pit_brute', 'brute', 'zombie', 'bee', 'boar', 'ts_warlord', 'ts_mage', 'ts_wolf']),
    corruptedPool: Object.freeze(['scavenger', 'doom_knight', 'abyssal_mage', 'priest', 'pit_brute', 'brute', 'zombie', 'bee', 'boar', 'slime', 'ts_mage', 'ts_warlord', 'ts_wolf']),
    edgeOverlapPool: Object.freeze(['brute', 'zombie', 'hopper']),
    corruptedVariantCount: Object.freeze([4, 5]),
    denCount: Object.freeze([4, 5]),
    candidateBossSpots: 4,
    bossArchetypeId: 'boss_monarch',
    exits: Object.freeze([
      Object.freeze({
        direction: 'N',
        targetZoneId: 'endless_8',
        label: 'North Rift: Outer Ring 8',
        targetSpawn: Object.freeze({ x: 0, y: 83.5 }),
      }),
    ]),
    palette: Object.freeze({
      bg: '#1a0b0d',
      tileA: '#452024',
      tileB: '#38191d',
      tileStroke: '#291114',
      borderA: '#331417',
      borderB: '#240d10',
      borderStroke: '#170709',
      centerAccent: '#5c282c',
      pillarLeft: '#592528',
      pillarRight: '#3b1619',
      pillarTop: '#783438',
      pillarStroke: '#1f090b',
    }),
  }),
});

/**
 * Parses `'endless'` or `'endless_<N>'` (N >= 8) into `{ isEndless: true, mapIndex }`, or null.
 * @param {string} zoneId
 * @returns {{ isEndless: true, mapIndex: number }|null}
 */
export function parseEndlessZoneId(zoneId) {
  if (!zoneId || typeof zoneId !== 'string') return null;
  if (zoneId === 'endless') {
    return { isEndless: true, ringIndex: 8, mapIndex: 8 };
  }
  const match = /^endless_(\d+)$/.exec(zoneId);
  if (!match) return null;
  const ringIndex = Number(match[1]);
  if (!Number.isFinite(ringIndex) || ringIndex < 8) return null;
  return { isEndless: true, ringIndex, mapIndex: ringIndex };
}

/**
 * Parses procedural zone IDs: `'endless'`, `'endless_<N>'` (N >= 8), or `'zone_<N>'` (N >= 1).
 */
export function parseProceduralZoneId(zoneId) {
  if (!zoneId || typeof zoneId !== 'string') return null;
  const endless = parseEndlessZoneId(zoneId);
  if (endless) {
    return { kind: 'endless', isEndless: true, ringIndex: endless.ringIndex, mapIndex: endless.mapIndex };
  }
  const match = /^zone_(\d+)$/.exec(zoneId);
  if (!match) return null;
  const ringIndex = Number(match[1]);
  if (!Number.isFinite(ringIndex) || ringIndex < 1) return null;
  return { kind: 'zone', isEndless: ringIndex >= 8, ringIndex, mapIndex: ringIndex };
}

/**
 * Resolves the default pluggable base template ID for a given map depth.
 * Depth 1 uses `prontera_plaza`; every 5 depths uses an outpost / waystation.
 */
export function resolveDefaultBaseTemplateId(mapIndex) {
  const idx = Math.max(1, Math.floor(Number(mapIndex) || 1));
  if (idx === 1) return 'prontera_plaza';
  if (idx >= 15 && idx % 5 === 0) return 'abyssal_waystation';
  if (idx >= 5 && idx % 5 === 0) return 'frontier_outpost';
  return null;
}



function dedupePool(...pools) {
  const out = [];
  const seen = new Set();
  for (let i = 0; i < pools.length; i++) {
    const pool = pools[i];
    if (!Array.isArray(pool)) continue;
    for (let j = 0; j < pool.length; j++) {
      const item = pool[j];
      if (!seen.has(item)) {
        seen.add(item);
        out.push(item);
      }
    }
  }
  return Object.freeze(out);
}

function blendHex(hexA, hexB, t = 0.4) {
  if (!hexA || !hexB || hexA[0] !== '#' || hexB[0] !== '#') {
    return hexA || hexB || '#222222';
  }
  const a = parseInt(hexA.slice(1), 16);
  const b = parseInt(hexB.slice(1), 16);
  const ar = (a >> 16) & 255;
  const ag = (a >> 8) & 255;
  const ab = a & 255;
  const br = (b >> 16) & 255;
  const bg = (b >> 8) & 255;
  const bb = b & 255;
  const r = Math.round(ar + (br - ar) * t);
  const g = Math.round(ag + (bg - ag) * t);
  const bl = Math.round(ab + (bb - ab) * t);
  return `#${((1 << 24) | (r << 16) | (g << 8) | bl).toString(16).slice(1)}`;
}

/**
 * Unified procedural zone definition builder driven by `BIOME_DEFS` and
 * optional pluggable `BASE_TEMPLATES`.
 */
export function buildZoneDef({
  id,
  mapIndex = 8,
  biomeId,
  secondaryBiomeId,
  seed = 1,
  baseTemplateId,
  prevZoneId = null,
  nextZoneId = null,
  isEndless,
  moodOverride,
  nameOverride,
  subtitleOverride,
} = {}) {
  const idx = Math.max(1, Math.floor(Number(mapIndex) || 1));
  const endlessFlag = typeof isEndless === 'boolean' ? isEndless : idx >= 8;
  const rng = createRng(hashSeed(`zone:${id || idx}:${idx}:${seed}`));

  const normalizedPrimaryBiome = biomeId === 'cavern' ? 'caverns' : biomeId;
  const primaryBiome = normalizedPrimaryBiome && BIOME_DEFS[normalizedPrimaryBiome]
    ? BIOME_DEFS[normalizedPrimaryBiome]
    : getBiomeDef(rng.pick(BIOME_ORDER) || 'hell');

  const normalizedSecondaryBiome = secondaryBiomeId === 'cavern' ? 'caverns' : secondaryBiomeId;
  let secondaryBiome = null;
  if (normalizedSecondaryBiome && BIOME_DEFS[normalizedSecondaryBiome] && normalizedSecondaryBiome !== primaryBiome.id) {
    secondaryBiome = BIOME_DEFS[normalizedSecondaryBiome];
  } else {
    const candidates = BIOME_ORDER.filter((m) => m !== primaryBiome.id);
    secondaryBiome = getBiomeDef(rng.pick(candidates) || 'mire');
  }

  const primaryMood = primaryBiome.id === 'caverns' ? 'cavern' : primaryBiome.mood;
  const secondaryMood = secondaryBiome.id === 'caverns' ? 'cavern' : secondaryBiome.mood;

  const primaryDef = WORLD_ARC[BIOME_TO_ZONE_ID[primaryMood]] || WORLD_ARC.hellforge_depths;
  const secondaryDef = WORLD_ARC[BIOME_TO_ZONE_ID[secondaryMood]] || WORLD_ARC.festering_mire;

  const depth = Math.max(0, idx - 7);
  const recommendedLevel = idx >= 8 ? 26 + depth * 5 : Math.max(1, (idx - 1) * 4 + 1);
  const tierMultiplier = idx >= 8
    ? Number((13.5 * Math.pow(1.32, depth)).toFixed(3))
    : Number(Math.pow(1.52, idx - 1).toFixed(3));
  const powerBudget = idx >= 8
    ? Number((24.0 * Math.pow(1.42, depth)).toFixed(3))
    : Number(Math.pow(1.7, idx - 1).toFixed(3));

  const hellishElites = idx >= 6 ? ['doom_knight', 'abyssal_mage', 'pit_brute'] : [];
  const archetypePool = dedupePool(
    primaryBiome.archetypePool,
    secondaryBiome.archetypePool,
    hellishElites
  );
  const corruptedPool = dedupePool(
    primaryBiome.corruptedPool,
    secondaryBiome.corruptedPool,
    hellishElites
  );
  const edgeOverlapPool = dedupePool(
    primaryBiome.edgeOverlapPool,
    secondaryBiome.edgeOverlapPool,
    hellishElites
  );

  const blendT = rng.range(0.32, 0.48);
  const palette = {};
  const keys = new Set([
    ...Object.keys(primaryDef.palette || {}),
    ...Object.keys(secondaryDef.palette || {}),
  ]);
  for (const k of keys) {
    const cA = primaryDef.palette?.[k] || secondaryDef.palette?.[k];
    const cB = secondaryDef.palette?.[k] || primaryDef.palette?.[k];
    palette[k] = blendHex(cA, cB, blendT);
  }

  const resolvedBaseId = baseTemplateId === undefined
    ? resolveDefaultBaseTemplateId(idx)
    : baseTemplateId;
  const baseTemplate = getBaseTemplate(resolvedBaseId);
  const safeRadius = Math.max(11.2, baseTemplate ? baseTemplate.safeRadius : 11.2);
  const zoneId = id || (endlessFlag ? `endless_${idx}` : `zone_${idx}`);
  const targetNextId = nextZoneId || (endlessFlag ? `endless_${idx + 1}` : `zone_${idx + 1}`);

  const exits = [];
  if (prevZoneId) {
    exits.push(Object.freeze({
      direction: 'S',
      targetZoneId: prevZoneId,
      label: `South Rift: Return`,
      targetSpawn: Object.freeze({ x: 0, y: -83.5 }),
    }));
  }
  exits.push(Object.freeze({
    direction: 'N',
    targetZoneId: targetNextId,
    label: `North Rift: ${endlessFlag ? `Outer Ring ${idx + 1}` : `Depth ${idx + 1}`}`,
    targetSpawn: Object.freeze({ x: 0, y: 83.5 }),
  }));

  return Object.freeze({
    id: zoneId,
    ringIndex: idx,
    mapIndex: idx,
    name: nameOverride || (endlessFlag ? `Outer Ring · Depth ${idx}` : `${primaryBiome.label} · Depth ${idx}`),
    subtitle: subtitleOverride || `Converged ${primaryMood} & ${secondaryMood} Anomaly`,
    mood: moodOverride || 'endless',
    isEndless: endlessFlag,
    primaryMood,
    secondaryMood,
    biomeId: primaryBiome.id,
    secondaryBiomeId: secondaryBiome.id,
    baseTemplateId: baseTemplate ? baseTemplate.id : null,
    baseTemplate,
    isWaypoint: Boolean(baseTemplate?.isWaypoint),
    arenaSize: 320,
    halfW: 160,
    halfH: 160,
    defaultSpawn: Object.freeze({ x: 0, y: 83.5 }),
    safeZone: Object.freeze({
      type: baseTemplate ? (baseTemplate.combatEnabled ? 'forward_camp' : 'sanctuary') : 'forward_camp',
      kind: baseTemplate ? (baseTemplate.combatEnabled ? 'forward_camp' : 'sanctuary') : 'forward_camp',
      x: 0,
      y: 83.5,
      radius: safeRadius,
      label: baseTemplate ? baseTemplate.label : 'Rift Vanguard Bastion',
    }),
    entryCamp: Object.freeze({ x: 0, y: 83.5, radius: safeRadius }),
    wavesEnabled: false,
    recommendedLevel,
    powerBudget,
    tierMultiplier,
    safeCoreRadius: safeRadius,
    archetypePool,
    corruptedPool,
    edgeOverlapPool,
    corruptedVariantCount: Object.freeze([4, 5]),
    denCount: Object.freeze([4, 5]),
    candidateBossSpots: 4,
    bossArchetypeId: primaryBiome.bossArchetypeId || 'boss_monarch',
    preferredVariants: primaryBiome.preferredVariants,
    exits: Object.freeze(exits),
    palette: Object.freeze(palette),
  });
}

/**
 * Builds a deterministic mixed-biome Outer Ring (Endless Rift) zone definition for `ringIndex >= 8`.
 * @param {number} ringIndex
 * @param {number|string} [seed=1]
 * @returns {Readonly<object>}
 */
export function buildEndlessZoneDef(ringIndex, seed = 1) {
  const idx = Math.max(8, Math.floor(Number(ringIndex) || 8));
  return buildZoneDef({
    id: `endless_${idx}`,
    mapIndex: idx,
    seed,
    isEndless: true,
    moodOverride: 'endless',
    nextZoneId: `endless_${idx + 1}`,
  });
}

/**
 * Resolves a zone ID (including legacy aliases, endless_8+, and zone_1+) to its WorldArcDef.
 * @param {string} zoneId
 * @param {number|string} [seed=1]
 * @returns {Readonly<object>}
 */
export function getWorldArcDef(zoneId, seed = 1) {
  const parsed = parseProceduralZoneId(zoneId);
  if (parsed?.kind === 'endless') {
    return buildEndlessZoneDef(parsed.ringIndex, seed);
  }
  if (parsed?.kind === 'zone') {
    return buildZoneDef({
      id: `zone_${parsed.ringIndex}`,
      mapIndex: parsed.ringIndex,
      seed,
    });
  }
  const canonical = ZONE_ID_ALIASES[zoneId] || zoneId;
  return WORLD_ARC[canonical] || WORLD_ARC[WORLD_ARC_ORDER[0]];
}

/**
 * Returns the absolute ring distance between an enemy's origin ring and current ring.
 * @param {number} originRingIndex
 * @param {number} currentRingIndex
 * @returns {number}
 */
export function getRingDistance(originRingIndex, currentRingIndex) {
  return Math.abs((Number(currentRingIndex) || 1) - (Number(originRingIndex) || 1));
}
