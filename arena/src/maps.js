/**
 * SiegeForge 16 — Sandbox Zones, Obstacles, Spawners, Secrets & Edge Exits
 *
 * Backed by the 7-map progression arc (`data/worldArc.js`) and deterministic
 * procedural layout generator (`core/mapGen.js`).
 * All coordinates are in isometric world-space units centered around (0, 0)
 * within [-halfW, halfW] × [-halfH, halfH].
 */

import { hashSeed } from './core/prng.js';
import { generateZoneLayout } from './core/mapGen.js';
import {
  WORLD_ARC_ORDER,
  ZONE_ID_ALIASES,
  WORLD_ARC,
  getWorldArcDef,
  parseEndlessZoneId,
} from './data/worldArc.js';
import { PROP_WORLD_METRICS } from './data/worldScale.js';

export const DEFAULT_ZONE_ID = 'prontera_hub';

export const ZONE_ORDER = [...WORLD_ARC_ORDER];

export { ZONE_ID_ALIASES, WORLD_ARC };

const VALID_MOODS = new Set([
  'hub',
  'meadow',
  'wilds',
  'ruins',
  'cavern',
  'mire',
  'twilight',
  'hell',
  'endless',
]);

const VALID_OBSTACLE_KINDS = new Set([
  'pillar',
  'fountain',
  'statue',
  'wall',
  'crate',
  'barrel',
  'dummy',
  'training_dummy',
  'bush',
  'tree',
  'garden_tree',
  'urn',
  'bone_cage',
  'brazier',
  'shrine',
  'lava_pool',
  'campfire',
  'stall',
  'torch',
  'banner',
  'royal_banner',
  'flower_planter',
  'lantern',
  'cathedral_arch',
  'supply_display',
  'signpost',
  'weapon_rack',
  'anvil',
  'grindstone',
  'potion_table',
  'fence',
  'stone_wall',
  'gate_arch',
  'hedge',
  'bench',
  'grave',
  'corrupted_growth',
  'rock',
  'guild_hall',
  'armory_building',
  'apothecary_shop',
  'cathedral_hall',
  'camp_tent',
  'timber_barricade',
  'meadow_tree',
  'wildflower_patch',
  'thicket_tree',
  'mossy_log',
  'bee_hive',
  'ruin_arch',
  'cracked_pillar',
  'sunken_obelisk',
  'cavern_arch',
  'jagged_crag',
  'ash_pillar',
  'twisted_tree',
  'mire_totem',
  'infernal_pillar',
  'hell_altar',
  'obsidian_arch',
]);

const VALID_REWARD_KINDS = new Set([
  'loot_rare',
  'heal_full',
  'xp_burst',
  'shrine_buff',
]);

const VALID_TRIGGER_TYPES = new Set(['enter', 'destroy_linked']);
const VALID_DIRECTIONS = new Set(['N', 'E', 'S', 'W', 'NE', 'NW', 'SE', 'SW']);

/**
 * Resolves legacy zone IDs (e.g. poring_meadow -> sunlit_meadows) and endless IDs
 * (`'endless'` -> `'endless_8'`, `'endless_N'` for N >= 8) to canonical zone IDs.
 */
export function resolveZoneId(zoneId = DEFAULT_ZONE_ID) {
  if (!zoneId) return DEFAULT_ZONE_ID;
  const endless = parseEndlessZoneId(zoneId);
  if (endless) {
    return `endless_${endless.mapIndex}`;
  }
  const canonical = ZONE_ID_ALIASES[zoneId] || zoneId;
  return WORLD_ARC[canonical] ? canonical : DEFAULT_ZONE_ID;
}

/**
 * Creates a normalized Obstacle definition.
 */
export function createObstacle(opts = {}) {
  const destructibleHp = Math.max(0, Number(opts.destructibleHp ?? 0));
  const kind = VALID_OBSTACLE_KINDS.has(opts.kind) ? opts.kind : 'pillar';
  const metrics = PROP_WORLD_METRICS[kind];
  const mood = VALID_MOODS.has(opts.mood) ? opts.mood : 'hub';
  const coverHeight =
    opts.coverHeight !== undefined
      ? Math.max(0, Math.min(1, Number(opts.coverHeight)))
      : kind === 'lava_pool' || kind === 'wildflower_patch'
        ? 0
        : 1.0;

  return {
    id: String(opts.id || `obs-${Math.random().toString(36).slice(2, 8)}`),
    x: Number(opts.x ?? 0),
    y: Number(opts.y ?? 0),
    w: Math.max(0.2, Number(opts.w ?? metrics?.w ?? 1.2)),
    h: Math.max(0.2, Number(opts.h ?? metrics?.h ?? 1.2)),
    heightM: Math.max(0.1, Number(opts.heightM ?? metrics?.heightM ?? 1.8)),
    radius:
      opts.radius != null
        ? Math.max(0.1, Number(opts.radius))
        : metrics?.radius != null
          ? metrics.radius
          : null,
    kind,
    variant: opts.variant ?? null,
    label: String(opts.label ?? kind),
    blocksMovement: opts.blocksMovement !== undefined ? Boolean(opts.blocksMovement) : true,
    blocksProjectiles:
      opts.blocksProjectiles !== undefined
        ? Boolean(opts.blocksProjectiles)
        : coverHeight > 0,
    coverHeight,
    destructibleHp,
    maxHp: destructibleHp,
    destroyed: false,
    tint: opts.tint ? String(opts.tint) : null,
    mood,
    spriteKey: opts.spriteKey ? String(opts.spriteKey) : null,
  };
}

/**
 * Creates a normalized SpawnPoint definition.
 */
export function createSpawnPoint(opts = {}) {
  const respawnSec =
    opts.respawnSec == null || Number(opts.respawnSec) <= 0
      ? null
      : Number(opts.respawnSec);
  const mood = VALID_MOODS.has(opts.mood) ? opts.mood : 'meadow';

  return {
    id: String(opts.id || `sp-${Math.random().toString(36).slice(2, 8)}`),
    x: Number(opts.x ?? 0),
    y: Number(opts.y ?? 0),
    radius: Math.max(0.2, Number(opts.radius ?? 1.8)),
    enemyIds:
      Array.isArray(opts.enemyIds) && opts.enemyIds.length > 0
        ? opts.enemyIds.map(String)
        : ['slime'],
    count: Math.max(1, Math.round(Number(opts.count ?? 3))),
    respawnSec,
    label: String(opts.label ?? 'Spawn Point'),
    mood,
    isDen: Boolean(opts.isDen),
    denId: opts.denId ? String(opts.denId) : null,
    lineagePool: Array.isArray(opts.lineagePool) ? [...opts.lineagePool] : null,
    corruptedChance: opts.corruptedChance != null ? Number(opts.corruptedChance) : undefined,
    edgeOverlapPool: Array.isArray(opts.edgeOverlapPool) ? [...opts.edgeOverlapPool] : null,
    _timer: 0,
    _activeIds: new Set(),
  };
}

/**
 * Creates a normalized SecretZone definition.
 */
export function createSecretZone(opts = {}) {
  const rewardKind = VALID_REWARD_KINDS.has(opts.rewardKind)
    ? opts.rewardKind
    : 'loot_rare';
  const triggerType = VALID_TRIGGER_TYPES.has(opts.triggerType)
    ? opts.triggerType
    : 'enter';

  return {
    id: String(opts.id || `sec-${Math.random().toString(36).slice(2, 8)}`),
    x: Number(opts.x ?? 0),
    y: Number(opts.y ?? 0),
    w: Math.max(0.5, Number(opts.w ?? 2.2)),
    h: Math.max(0.5, Number(opts.h ?? 2.2)),
    label: String(opts.label ?? 'Hidden Alcove'),
    hint: String(opts.hint ?? 'A faint shimmer lingers nearby...'),
    rewardKind,
    discovered: false,
    triggerType,
    linkedObstacleId: opts.linkedObstacleId ? String(opts.linkedObstacleId) : null,
  };
}

/**
 * Creates a normalized EdgeExit portal definition.
 */
export function createEdgeExit(opts = {}) {
  const direction = VALID_DIRECTIONS.has(opts.direction) ? opts.direction : 'N';
  const mood = VALID_MOODS.has(opts.mood) ? opts.mood : 'hub';
  const targetSpawn = opts.targetSpawn || { x: 0, y: 0 };

  return {
    id: String(opts.id || `exit-${Math.random().toString(36).slice(2, 8)}`),
    x: Number(opts.x ?? 0),
    y: Number(opts.y ?? 0),
    w: Math.max(0.5, Number(opts.w ?? 2.2)),
    h: Math.max(0.5, Number(opts.h ?? 1.4)),
    targetZoneId: String(opts.targetZoneId || DEFAULT_ZONE_ID),
    targetSpawn: {
      x: Number(targetSpawn.x ?? 0),
      y: Number(targetSpawn.y ?? 0),
    },
    label: String(opts.label ?? `To ${opts.targetZoneId || 'Zone'}`),
    direction,
    mood,
    isWaystone: Boolean(opts.isWaystone),
    isReturn: Boolean(opts.isReturn),
  };
}

/**
 * Creates a normalized Service NPC definition.
 */
export function createNpc(opts = {}) {
  return {
    id: String(opts.id || `npc-${Math.random().toString(36).slice(2, 8)}`),
    roleId: String(opts.roleId || 'equipment_merchant'),
    name: String(opts.name || 'Service NPC'),
    title: String(opts.title || 'Merchant'),
    zoneId: String(opts.zoneId || DEFAULT_ZONE_ID),
    x: Number(opts.x ?? 0),
    y: Number(opts.y ?? 0),
    radius: Math.max(0.2, Number(opts.radius ?? 0.44)),
    interactRadius: Math.max(0.5, Number(opts.interactRadius ?? 2.8)),
    facing: String(opts.facing || 'south'),
    outfit: opts.outfit ? { ...opts.outfit } : {},
    garb: String(opts.garb || 'merchant_coat'),
    stationProps: Array.isArray(opts.stationProps) ? [...opts.stationProps] : [],
  };
}

/**
 * Validates an Obstacle object and returns an array of error strings (empty = valid).
 */
export function validateObstacle(obs) {
  const errors = [];
  if (!obs || typeof obs !== 'object') return ['Obstacle must be an object'];
  if (!obs.id) errors.push('Obstacle missing id');
  if (!Number.isFinite(obs.x) || !Number.isFinite(obs.y)) {
    errors.push(`Obstacle ${obs.id} has invalid coordinates`);
  }
  if (!(obs.w > 0) || !(obs.h > 0)) {
    errors.push(`Obstacle ${obs.id} must have positive w and h`);
  }
  if (obs.heightM != null && (!Number.isFinite(obs.heightM) || obs.heightM <= 0)) {
    errors.push(`Obstacle ${obs.id} heightM must be positive`);
  }
  if (typeof obs.blocksMovement !== 'boolean') {
    errors.push(`Obstacle ${obs.id} missing boolean blocksMovement`);
  }
  if (typeof obs.blocksProjectiles !== 'boolean') {
    errors.push(`Obstacle ${obs.id} missing boolean blocksProjectiles`);
  }
  if (!Number.isFinite(obs.coverHeight) || obs.coverHeight < 0 || obs.coverHeight > 1) {
    errors.push(`Obstacle ${obs.id} coverHeight must be in [0, 1]`);
  }
  if (!Number.isFinite(obs.destructibleHp) || obs.destructibleHp < 0) {
    errors.push(`Obstacle ${obs.id} destructibleHp must be >= 0`);
  }
  return errors;
}

/**
 * Validates a ZoneDef object and returns an array of error strings (empty = valid).
 */
export function validateZoneDef(zone) {
  const errors = [];
  if (!zone || typeof zone !== 'object') return ['ZoneDef must be an object'];
  if (!zone.id) errors.push('Zone missing id');
  if (!(zone.halfW > 0) || !(zone.halfH > 0)) {
    errors.push(`Zone ${zone.id} must have positive halfW and halfH`);
  }
  if (!zone.palette || !zone.palette.tileA || !zone.palette.bg) {
    errors.push(`Zone ${zone.id} missing palette colors`);
  }
  const obsIds = new Set();
  for (const obs of zone.obstacles || []) {
    errors.push(...validateObstacle(obs));
    if (obsIds.has(obs.id)) errors.push(`Zone ${zone.id} has duplicate obstacle id: ${obs.id}`);
    obsIds.add(obs.id);
  }
  for (const sec of zone.secretZones || []) {
    if (
      sec.triggerType === 'destroy_linked' &&
      sec.linkedObstacleId &&
      !obsIds.has(sec.linkedObstacleId)
    ) {
      errors.push(`SecretZone ${sec.id} references missing obstacle ${sec.linkedObstacleId}`);
    }
  }
  return errors;
}

// ---------------------------------------------------------------------------
// Zone Generation & Caching (7-Map Progression Arc)
// ---------------------------------------------------------------------------

function cloneZoneRuntime(src) {
  return {
    id: src.id,
    mapIndex: src.mapIndex,
    name: src.name,
    subtitle: src.subtitle,
    mood: src.mood,
    isEndless: Boolean(src.isEndless),
    primaryMood: src.primaryMood || null,
    secondaryMood: src.secondaryMood || null,
    archetypePool: Array.isArray(src.archetypePool) ? [...src.archetypePool] : undefined,
    corruptedPool: Array.isArray(src.corruptedPool) ? [...src.corruptedPool] : undefined,
    edgeOverlapPool: Array.isArray(src.edgeOverlapPool) ? [...src.edgeOverlapPool] : undefined,
    arenaSize: src.arenaSize ?? ((src.halfW ?? 18) * 2),
    halfW: src.halfW,
    halfH: src.halfH,
    defaultSpawn: { x: src.defaultSpawn.x, y: src.defaultSpawn.y },
    safeZone: src.safeZone ? { ...src.safeZone } : null,
    entryCamp: src.entryCamp ? { ...src.entryCamp } : null,
    palette: { ...src.palette },
    wavesEnabled: Boolean(src.wavesEnabled),
    powerBudget: src.powerBudget,
    tierMultiplier: src.tierMultiplier,
    safeCoreRadius: src.safeCoreRadius,
    denExclusionRadius: src.denExclusionRadius,
    seed: src.seed,
    baseObstacles: (src.baseObstacles || src.obstacles || []).map((obs) => ({
      ...obs,
      destroyed: false,
      destructibleHp: obs.maxHp,
    })),
    obstacles: (src.obstacles || []).map((obs) => ({
      ...obs,
      destroyed: false,
      destructibleHp: obs.maxHp,
    })),
    baseSpawnPoints: (src.baseSpawnPoints || src.spawnPoints || []).map((sp) => ({
      ...sp,
      enemyIds: [...(sp.enemyIds || [])],
      lineagePool: sp.lineagePool ? [...sp.lineagePool] : null,
      edgeOverlapPool: sp.edgeOverlapPool ? [...sp.edgeOverlapPool] : null,
      _timer: 0,
      _activeIds: new Set(),
    })),
    spawnPoints: (src.spawnPoints || []).map((sp) => ({
      ...sp,
      enemyIds: [...(sp.enemyIds || [])],
      lineagePool: sp.lineagePool ? [...sp.lineagePool] : null,
      edgeOverlapPool: sp.edgeOverlapPool ? [...sp.edgeOverlapPool] : null,
      _timer: 0,
      _activeIds: new Set(),
    })),
    secretZones: (src.secretZones || []).map((sec) => ({
      ...sec,
      discovered: false,
    })),
    edgeExits: (src.edgeExits || []).map((ex) => ({
      ...ex,
      targetSpawn: { ...ex.targetSpawn },
    })),
    windingPaths: (src.windingPaths || []).map((wp) => ({
      ...wp,
      points: (wp.points || []).map((pt) => ({ ...pt })),
    })),
    baseDens: (src.baseDens || src.dens || []).map((d) => ({ ...d })),
    dens: (src.dens || []).map((d) => ({ ...d })),
    candidateBossSpots: (src.candidateBossSpots || []).map((b) => ({ ...b })),
    bossAnchor: src.bossAnchor ? { ...src.bossAnchor } : null,
    npcs: (src.npcs || []).map((n) => ({
      ...n,
      outfit: { ...(n.outfit || {}) },
      stationProps: [...(n.stationProps || [])],
    })),
    keepClear: (src.keepClear || []).map((k) => ({ ...k })),
  };
}

/**
 * Deterministically generates a ZoneDef for any of the 7 maps or endless_8+ rifts.
 */
export function generateZone(zoneId = DEFAULT_ZONE_ID, seed) {
  const resolvedId = resolveZoneId(zoneId);
  const hasExplicitSeed = seed !== undefined && seed !== null && seed !== '';
  const preliminaryArc = getWorldArcDef(resolvedId, hasExplicitSeed ? seed : 1);
  const effectiveSeed = hasExplicitSeed
    ? seed
    : hashSeed(`default-${preliminaryArc.id}-${preliminaryArc.mapIndex}`);
  const arc = getWorldArcDef(resolvedId, effectiveSeed);
  const layout = generateZoneLayout(arc.id, effectiveSeed);
  const normalizedObstacles = layout.obstacles.map((obs) => createObstacle(obs));
  const normalizedSpawns = layout.spawnPoints.map((sp) => createSpawnPoint(sp));

  return cloneZoneRuntime({
    ...layout,
    baseObstacles: normalizedObstacles,
    obstacles: normalizedObstacles,
    baseSpawnPoints: normalizedSpawns,
    spawnPoints: normalizedSpawns,
    baseDens: layout.dens || [],
    secretZones: layout.secretZones.map((sec) => createSecretZone(sec)),
    edgeExits: layout.edgeExits.map((ex) => createEdgeExit(ex)),
    npcs: (layout.npcs || []).map((npc) => createNpc(npc)),
  });
}

export const ZONES = Object.fromEntries(
  ZONE_ORDER.map((id) => [id, generateZone(id)])
);

export const ZONE_MAP = ZONES;
export const ZONE_LIST = ZONE_ORDER.map((id) => ZONES[id]);

/**
 * Returns a fresh deep-cloned runtime copy of the requested ZoneDef.
 * If `seed` is provided, generates a layout for that seed without mutating `ZONES`.
 */
export function getZoneDef(zoneId = DEFAULT_ZONE_ID, seed) {
  const resolvedId = resolveZoneId(zoneId);
  if (seed !== undefined && seed !== null && seed !== '') {
    return generateZone(resolvedId, seed);
  }
  const src = ZONES[resolvedId];
  if (!src) {
    return generateZone(resolvedId);
  }
  return cloneZoneRuntime(src);
}

/**
 * Re-seeds a zone, updates its cached entry in `ZONES` / `ZONE_LIST` if static,
 * and returns a fresh runtime copy.
 */
export function reseedZone(zoneId = DEFAULT_ZONE_ID, seed) {
  const resolvedId = resolveZoneId(zoneId);
  const nextSeed =
    seed !== undefined && seed !== null && seed !== ''
      ? seed
      : (Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0;
  const fresh = generateZone(resolvedId, nextSeed);
  const idx = ZONE_ORDER.indexOf(resolvedId);
  if (idx >= 0) {
    ZONES[resolvedId] = fresh;
    ZONE_LIST[idx] = fresh;
  }
  return cloneZoneRuntime(fresh);
}

export const getZone = getZoneDef;

export function getZoneList() {
  return ZONE_ORDER.map((id) => ZONES[id]);
}
