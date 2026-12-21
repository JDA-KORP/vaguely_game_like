/**
 * 7-Map World Progression Arc & Endless Rift (Map 8+) Biome Definitions
 * Zero DOM/browser globals.
 */

import { createRng, hashSeed } from '../core/prng.js';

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
    archetypePool: Object.freeze(['slime', 'mint_gel', 'hopper', 'wisp']),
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
    arenaSize: 152,
    halfW: 76,
    halfH: 76,
    defaultSpawn: Object.freeze({ x: 0, y: 71.5 }),
    safeZone: Object.freeze({
      type: 'forward_camp',
      kind: 'forward_camp',
      x: 0,
      y: 71.5,
      radius: 6.8,
      label: 'Forward Camp',
    }),
    entryCamp: Object.freeze({ x: 0, y: 71.5, radius: 6.8 }),
    wavesEnabled: false,
    recommendedLevel: 3,
    powerBudget: 1.65,
    tierMultiplier: 1.5,
    safeCoreRadius: 6.8,
    archetypePool: Object.freeze(['slime', 'hopper', 'wisp', 'scavenger']),
    corruptedPool: Object.freeze(['slime', 'hopper', 'wisp']),
    edgeOverlapPool: Object.freeze(['boar', 'bee', 'ts_crawler']),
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
      bg: '#16241b',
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
    arenaSize: 156,
    halfW: 78,
    halfH: 78,
    defaultSpawn: Object.freeze({ x: -51.97, y: 51.97 }),
    safeZone: Object.freeze({
      type: 'forward_camp',
      kind: 'forward_camp',
      x: -51.97,
      y: 51.97,
      radius: 6.8,
      label: 'Forward Camp',
    }),
    entryCamp: Object.freeze({ x: -51.97, y: 51.97, radius: 6.8 }),
    wavesEnabled: false,
    recommendedLevel: 6,
    powerBudget: 2.8,
    tierMultiplier: 2.3,
    safeCoreRadius: 6.8,
    archetypePool: Object.freeze(['boar', 'bee', 'scavenger', 'slime', 'hopper', 'zombie', 'ts_crawler', 'ts_wolf']),
    corruptedPool: Object.freeze(['boar', 'bee', 'scavenger', 'slime', 'ts_crawler']),
    edgeOverlapPool: Object.freeze(['slime', 'hopper', 'armored_minion', 'ts_stalker']),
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
      bg: '#121e19',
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
    arenaSize: 160,
    halfW: 80,
    halfH: 80,
    defaultSpawn: Object.freeze({ x: -75.5, y: 0 }),
    safeZone: Object.freeze({
      type: 'forward_camp',
      kind: 'forward_camp',
      x: -75.5,
      y: 0,
      radius: 7.0,
      label: 'Forward Camp',
    }),
    entryCamp: Object.freeze({ x: -75.5, y: 0, radius: 7.0 }),
    wavesEnabled: false,
    recommendedLevel: 10,
    powerBudget: 4.8,
    tierMultiplier: 3.6,
    safeCoreRadius: 7.0,
    archetypePool: Object.freeze(['scavenger', 'armored_minion', 'pack_leader', 'priest', 'zombie', 'ts_stalker', 'ts_cleric']),
    corruptedPool: Object.freeze(['scavenger', 'armored_minion', 'pack_leader', 'zombie', 'ts_stalker']),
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
      bg: '#171521',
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
    arenaSize: 164,
    halfW: 82,
    halfH: 82,
    defaultSpawn: Object.freeze({ x: 54.8, y: 54.8 }),
    safeZone: Object.freeze({
      type: 'forward_camp',
      kind: 'forward_camp',
      x: 54.8,
      y: 54.8,
      radius: 7.0,
      label: 'Forward Camp',
    }),
    entryCamp: Object.freeze({ x: 54.8, y: 54.8, radius: 7.0 }),
    wavesEnabled: false,
    recommendedLevel: 15,
    powerBudget: 8.2,
    tierMultiplier: 5.6,
    safeCoreRadius: 7.0,
    archetypePool: Object.freeze(['scavenger', 'armored_minion', 'pack_leader', 'priest', 'brute', 'zombie', 'ts_brute', 'ts_wolf', 'ts_cleric']),
    corruptedPool: Object.freeze(['armored_minion', 'pack_leader', 'priest', 'brute', 'zombie', 'ts_brute']),
    edgeOverlapPool: Object.freeze(['slime', 'wisp', 'ts_warlord']),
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
      bg: '#0e0f17',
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
    arenaSize: 168,
    halfW: 84,
    halfH: 84,
    defaultSpawn: Object.freeze({ x: -79.5, y: 0 }),
    safeZone: Object.freeze({
      type: 'forward_camp',
      kind: 'forward_camp',
      x: -79.5,
      y: 0,
      radius: 7.0,
      label: 'Forward Camp',
    }),
    entryCamp: Object.freeze({ x: -79.5, y: 0, radius: 7.0 }),
    wavesEnabled: false,
    recommendedLevel: 20,
    powerBudget: 14.0,
    tierMultiplier: 8.8,
    safeCoreRadius: 7.0,
    archetypePool: Object.freeze(['scavenger', 'armored_minion', 'pack_leader', 'priest', 'brute', 'zombie', 'ts_brute', 'ts_warlord', 'ts_catapult']),
    corruptedPool: Object.freeze(['slime', 'scavenger', 'armored_minion', 'brute', 'zombie', 'ts_warlord']),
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
    arenaSize: 172,
    halfW: 86,
    halfH: 86,
    defaultSpawn: Object.freeze({ x: 0, y: 81.5 }),
    safeZone: Object.freeze({
      type: 'forward_camp',
      kind: 'forward_camp',
      x: 0,
      y: 81.5,
      radius: 7.2,
      label: 'Forward Camp',
    }),
    entryCamp: Object.freeze({ x: 0, y: 81.5, radius: 7.2 }),
    wavesEnabled: false,
    recommendedLevel: 26,
    powerBudget: 24.0,
    tierMultiplier: 13.5,
    safeCoreRadius: 7.2,
    archetypePool: Object.freeze(['scavenger', 'doom_knight', 'abyssal_mage', 'priest', 'pit_brute', 'ts_warlord', 'ts_catapult', 'ts_mage']),
    corruptedPool: Object.freeze(['scavenger', 'doom_knight', 'abyssal_mage', 'pit_brute', 'slime', 'ts_mage', 'ts_warlord']),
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
 * Returns true if `zoneId` is a valid endless zone identifier (`'endless'` or `'endless_8'+`).
 * @param {string} zoneId
 * @returns {boolean}
 */
export function isEndlessZoneId(zoneId) {
  return parseEndlessZoneId(zoneId) !== null;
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
 * Builds a deterministic mixed-biome Outer Ring (Endless Rift) zone definition for `ringIndex >= 8`.
 * @param {number} ringIndex
 * @param {number|string} [seed=1]
 * @returns {Readonly<object>}
 */
export function buildEndlessZoneDef(ringIndex, seed = 1) {
  const idx = Math.max(8, Math.floor(Number(ringIndex) || 8));
  const rng = createRng(hashSeed(`endless:${idx}:${seed}`));

  const primaryMood = rng.pick(ENDLESS_BIOMES) || 'hell';
  const secondaryCandidates = ENDLESS_BIOMES.filter((m) => m !== primaryMood);
  const secondaryMood = rng.pick(secondaryCandidates) || 'mire';

  const primaryDef = WORLD_ARC[BIOME_TO_ZONE_ID[primaryMood]] || WORLD_ARC.hellforge_depths;
  const secondaryDef = WORLD_ARC[BIOME_TO_ZONE_ID[secondaryMood]] || WORLD_ARC.festering_mire;

  const depth = Math.max(0, idx - 7);
  const recommendedLevel = 26 + depth * 5;
  const tierMultiplier = Number((13.5 * Math.pow(1.32, depth)).toFixed(3));
  const powerBudget = Number((24.0 * Math.pow(1.42, depth)).toFixed(3));

  const hellishElites = ['doom_knight', 'abyssal_mage', 'pit_brute'];
  const archetypePool = dedupePool(
    primaryDef.archetypePool,
    secondaryDef.archetypePool,
    hellishElites
  );
  const corruptedPool = dedupePool(
    primaryDef.corruptedPool,
    secondaryDef.corruptedPool,
    hellishElites
  );
  const edgeOverlapPool = dedupePool(
    primaryDef.edgeOverlapPool,
    secondaryDef.edgeOverlapPool,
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

  return Object.freeze({
    id: `endless_${idx}`,
    ringIndex: idx,
    mapIndex: idx,
    name: `Outer Ring · Depth ${idx}`,
    subtitle: `Converged ${primaryMood} & ${secondaryMood} Anomaly`,
    mood: 'endless',
    isEndless: true,
    primaryMood,
    secondaryMood,
    arenaSize: 176,
    halfW: 88,
    halfH: 88,
    defaultSpawn: Object.freeze({ x: 0, y: 83.5 }),
    safeZone: Object.freeze({
      type: 'forward_camp',
      kind: 'forward_camp',
      x: 0,
      y: 83.5,
      radius: 7.2,
      label: 'Forward Camp',
    }),
    entryCamp: Object.freeze({ x: 0, y: 83.5, radius: 7.2 }),
    wavesEnabled: false,
    recommendedLevel,
    powerBudget,
    tierMultiplier,
    safeCoreRadius: 7.2,
    archetypePool,
    corruptedPool,
    edgeOverlapPool,
    corruptedVariantCount: Object.freeze([4, 5]),
    denCount: Object.freeze([4, 5]),
    candidateBossSpots: 4,
    bossArchetypeId: 'boss_monarch',
    exits: Object.freeze([
      Object.freeze({
        direction: 'N',
        targetZoneId: `endless_${idx + 1}`,
        label: `North Rift: Outer Ring ${idx + 1}`,
        targetSpawn: Object.freeze({ x: 0, y: 83.5 }),
      }),
    ]),
    palette: Object.freeze(palette),
  });
}

/**
 * Resolves a zone ID (including legacy aliases and endless_8+) to its WorldArcDef.
 * @param {string} zoneId
 * @param {number|string} [seed=1]
 * @returns {Readonly<object>}
 */
export function getWorldArcDef(zoneId, seed = 1) {
  const endless = parseEndlessZoneId(zoneId);
  if (endless) {
    return buildEndlessZoneDef(endless.ringIndex, seed);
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

/**
 * Backwards-compatible alias of `getRingDistance`.
 * @param {number} originMapIndex
 * @param {number} currentMapIndex
 * @returns {number}
 */
export function getMapDistance(originMapIndex, currentMapIndex) {
  return getRingDistance(originMapIndex, currentMapIndex);
}
