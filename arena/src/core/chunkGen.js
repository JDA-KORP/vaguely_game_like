/**
 * Deterministic 16x16m Chunk Generator & ChunkManager
 * Zero DOM/browser globals.
 */

import { createRng, hashSeed } from './prng.js';
import { getDistanceToPath } from './mapGen.js';
import { sampleTerrainSignedDist } from './worldTerrainLayout.js';
import { getWorldArcDef } from '../data/worldArc.js';
import { PROP_WORLD_METRICS, HERO_RADIUS_M } from '../data/worldScale.js';

export const CHUNK_SIZE = 16;
export const DEFAULT_ACTIVE_CHUNK_RADIUS = 2;

function distSq(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

export function getChunkCoords(x, y) {
  return {
    cx: Math.floor(Number(x || 0) / CHUNK_SIZE),
    cy: Math.floor(Number(y || 0) / CHUNK_SIZE),
  };
}

export function getChunkKey(cx, cy) {
  return `${cx},${cy}`;
}

function mergeUnique(a, b) {
  const out = [];
  const seen = new Set();
  for (const list of [a, b]) {
    if (!Array.isArray(list)) continue;
    for (let i = 0; i < list.length; i++) {
      if (!seen.has(list[i])) {
        seen.add(list[i]);
        out.push(list[i]);
      }
    }
  }
  return out;
}

function getBiomePropTable(mood, secondaryMood = null, primaryMood = null) {
  if (mood === 'endless') {
    const pTable = getBiomePropTable(primaryMood || 'hell');
    const sTable = getBiomePropTable(secondaryMood || 'mire');
    return {
      solid: mergeUnique(pTable.solid, sTable.solid),
      destructible: mergeUnique(pTable.destructible, sTable.destructible),
    };
  }
  if (secondaryMood && secondaryMood !== mood) {
    const pTable = getBiomePropTable(mood);
    const sTable = getBiomePropTable(secondaryMood);
    return {
      solid: mergeUnique(pTable.solid, sTable.solid),
      destructible: mergeUnique(pTable.destructible, sTable.destructible),
    };
  }
  switch (mood) {
    case 'hub':
      return {
        solid: ['pillar', 'statue', 'garden_tree'],
        destructible: ['crate', 'barrel'],
      };
    case 'meadow':
      return {
        solid: ['meadow_tree', 'meadow_tree', 'bush'],
        destructible: ['bush', 'wildflower_patch', 'crate'],
      };
    case 'wilds':
      return {
        solid: ['thicket_tree', 'thicket_tree', 'mossy_log', 'bush', 'timber_barricade'],
        destructible: ['bush', 'bee_hive', 'urn'],
      };
    case 'ruins':
      return {
        solid: ['cracked_pillar', 'sunken_obelisk', 'brazier', 'bush'],
        destructible: ['urn', 'crate', 'bush'],
      };
    case 'cavern':
      return {
        solid: ['jagged_crag', 'ash_pillar', 'brazier', 'bush'],
        destructible: ['urn', 'bone_cage', 'bush'],
      };
    case 'mire':
      return {
        solid: ['twisted_tree', 'mire_totem', 'corrupted_growth'],
        destructible: ['bone_cage', 'urn', 'timber_barricade'],
      };
    case 'hell':
    default:
      return {
        solid: ['infernal_pillar', 'brazier', 'lava_pool'],
        destructible: ['bone_cage', 'urn'],
      };
  }
}

function isOnCardinalCorridor(x, y, corridorHalfWidth) {
  return Math.abs(x) < corridorHalfWidth || Math.abs(y) < corridorHalfWidth;
}

function isClearOfAnchors(x, y, radius, anchors, minMargin = 0.6) {
  for (let i = 0; i < anchors.length; i++) {
    const a = anchors[i];
    const req = radius + (a.r || 1.2) + minMargin;
    if (distSq(x, y, a.x, a.y) < req * req) {
      return false;
    }
  }
  return true;
}

function makeChunkObstacle(opts) {
  const kind = String(opts.kind || 'pillar');
  const metrics = PROP_WORLD_METRICS[kind];
  const destructibleHp = Math.max(0, Number(opts.destructibleHp ?? 0));
  const isWalkableFoliage = kind === 'wildflower_patch' || kind === 'bush';
  const coverHeight =
    opts.coverHeight !== undefined
      ? Math.max(0, Math.min(1, Number(opts.coverHeight)))
      : kind === 'lava_pool' || isWalkableFoliage
        ? 0
        : 1.0;

  return {
    id: String(opts.id),
    x: Number(opts.x.toFixed(2)),
    y: Number(opts.y.toFixed(2)),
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
    label: String(opts.label || opts.kind || 'Obstacle'),
    blocksMovement:
      opts.blocksMovement !== undefined ? Boolean(opts.blocksMovement) : !isWalkableFoliage,
    blocksProjectiles:
      opts.blocksProjectiles !== undefined ? Boolean(opts.blocksProjectiles) : coverHeight > 0,
    coverHeight,
    destructibleHp,
    maxHp: destructibleHp,
    destroyed: false,
    tint: opts.tint ? String(opts.tint) : null,
    mood: String(opts.mood || 'hub'),
    spriteKey: opts.spriteKey ? String(opts.spriteKey) : null,
    variant: opts.variant ? String(opts.variant) : null,
    depthOffset: opts.depthOffset !== undefined ? Number(opts.depthOffset) : 0,
  };
}

function pickChunkPoint(rng, spanMinX, spanMaxX, spanMinY, spanMaxY, radius, anchors, opts = {}) {
  if (spanMinX >= spanMaxX || spanMinY >= spanMaxY) return null;
  const safeZone = opts.safeZone || null;
  const minSafeDist = opts.minSafeDist || 0;
  const corridorHalfWidth = opts.corridorHalfWidth || 2.0;
  const avoidCorridors = opts.avoidCorridors !== false;
  const minMargin = opts.minMargin ?? 0.7;
  const attempts = opts.attempts || 24;
  const isHub = opts.isHub === true;
  const windingPaths = Array.isArray(opts.windingPaths) && opts.windingPaths.length > 0
    ? opts.windingPaths
    : null;
  const minPathOffset = opts.minPathOffset ?? null;
  const maxPathOffset = opts.maxPathOffset ?? null;
  const terrainLayout = opts.terrainLayout || null;
  const minTerrainClearance = opts.minTerrainClearance ?? (radius + 1.5);

  for (let i = 0; i < attempts; i++) {
    const x = rng.range(spanMinX, spanMaxX);
    const y = rng.range(spanMinY, spanMaxY);

    if (terrainLayout && sampleTerrainSignedDist(terrainLayout, x, y) > -minTerrainClearance) {
      continue;
    }
    if (isHub && Math.abs(x) <= 16.5 && Math.abs(y) <= 16.5) {
      continue;
    }
    if (!isHub && windingPaths) {
      const pathInfo = getDistanceToPath(windingPaths, x, y);
      if (minPathOffset != null) {
        if (pathInfo.dist < pathInfo.halfWidth + minPathOffset) {
          continue;
        }
      } else if (avoidCorridors && pathInfo.dist < pathInfo.clearanceRadius + radius * 0.5) {
        continue;
      }
      if (maxPathOffset != null && pathInfo.dist > pathInfo.halfWidth + maxPathOffset) {
        continue;
      }
    } else if (avoidCorridors && isOnCardinalCorridor(x, y, corridorHalfWidth)) {
      continue;
    }
    if (safeZone && minSafeDist > 0 && distSq(x, y, safeZone.x, safeZone.y) < minSafeDist * minSafeDist) {
      continue;
    }
    if (isClearOfAnchors(x, y, radius, anchors, minMargin)) {
      return { x: Number(x.toFixed(2)), y: Number(y.toFixed(2)) };
    }
  }
  return null;
}

/**
 * Deterministically generates props, dens, and spawnPoints for a single 16x16m chunk.
 * @param {object} zone
 * @param {number} cx
 * @param {number} cy
 * @returns {{
 *   key: string,
 *   cx: number,
 *   cy: number,
 *   minX: number,
 *   maxX: number,
 *   minY: number,
 *   maxY: number,
 *   obstacles: object[],
 *   dens: object[],
 *   spawnPoints: object[]
 * }}
 */
export function generateChunkContent(zone, cx, cy) {
  const key = getChunkKey(cx, cy);
  const halfW = Number(zone?.halfW ?? 48);
  const halfH = Number(zone?.halfH ?? 48);

  const rawMinX = cx * CHUNK_SIZE;
  const rawMaxX = (cx + 1) * CHUNK_SIZE;
  const rawMinY = cy * CHUNK_SIZE;
  const rawMaxY = (cy + 1) * CHUNK_SIZE;

  const minX = Math.max(-halfW, rawMinX);
  const maxX = Math.min(halfW, rawMaxX);
  const minY = Math.max(-halfH, rawMinY);
  const maxY = Math.min(halfH, rawMaxY);

  if (minX >= maxX || minY >= maxY) {
    return { key, cx, cy, minX, maxX, minY, maxY, obstacles: [], dens: [], spawnPoints: [] };
  }

  const terrainLayout = zone?.terrainLayout || null;
  if (terrainLayout) {
    const midX = (minX + maxX) * 0.5;
    const midY = (minY + maxY) * 0.5;
    if (
      sampleTerrainSignedDist(terrainLayout, midX, midY) > 12 &&
      sampleTerrainSignedDist(terrainLayout, minX, minY) > 12 &&
      sampleTerrainSignedDist(terrainLayout, maxX, minY) > 12 &&
      sampleTerrainSignedDist(terrainLayout, minX, maxY) > 12 &&
      sampleTerrainSignedDist(terrainLayout, maxX, maxY) > 12
    ) {
      return { key, cx, cy, minX, maxX, minY, maxY, obstacles: [], dens: [], spawnPoints: [] };
    }
  }

  const arc = getWorldArcDef(zone?.id, zone?.seed);
  const mood = zone?.mood || arc.mood || 'meadow';
  const powerBudget = Number(zone?.powerBudget ?? arc.powerBudget ?? 1.0);
  const isHub = (zone?.id || arc.id) === 'prontera_hub';
  const corridorHalfWidth = isHub ? 2.4 : 2.0;
  const safeZone = zone?.safeZone || arc.safeZone || null;
  const windingPaths = !isHub && Array.isArray(zone?.windingPaths) && zone.windingPaths.length > 0
    ? zone.windingPaths
    : null;

  const edgePad = 1.6;
  const spanMinX = Math.max(-halfW + edgePad, minX + 0.6);
  const spanMaxX = Math.min(halfW - edgePad, maxX - 0.6);
  const spanMinY = Math.max(-halfH + edgePad, minY + 0.6);
  const spanMaxY = Math.min(halfH - edgePad, maxY - 0.6);

  const rng = createRng(hashSeed(`${zone?.seed ?? 1}:chunk:${cx},${cy}`));

  const anchors = [];
  if (Array.isArray(zone?.keepClear)) {
    for (let i = 0; i < zone.keepClear.length; i++) {
      const k = zone.keepClear[i];
      anchors.push({ x: k.x, y: k.y, r: k.r ?? 1.4 });
    }
  }
  if (safeZone) {
    anchors.push({ x: safeZone.x, y: safeZone.y, r: safeZone.radius });
  }
  if (zone?.defaultSpawn) {
    anchors.push({ x: zone.defaultSpawn.x, y: zone.defaultSpawn.y, r: 2.4 });
  }
  if (Array.isArray(zone?.edgeExits)) {
    for (let i = 0; i < zone.edgeExits.length; i++) {
      const ex = zone.edgeExits[i];
      anchors.push({ x: ex.x, y: ex.y, r: 2.6 });
    }
  }

  const obstacles = [];
  const dens = [];
  const spawnPoints = [];

  // 1. Chunk-level Den & SpawnPoint (strictly outside safeZone / denExclusionRadius)
  const minDenSafeDist = isHub
    ? (zone?.denExclusionRadius ?? arc.denExclusionRadius ?? 17.5)
    : Math.max(
        (safeZone?.radius ?? 7.0) + 2.5,
        zone?.denExclusionRadius ?? 0
      );
  const denChance = isHub ? 0.25 : 0.45;
  const pool = (zone?.archetypePool || arc.archetypePool || ['slime']).slice();

  if (rng.chance(denChance)) {
    const denPt = windingPaths
      ? pickChunkPoint(rng, spanMinX, spanMaxX, spanMinY, spanMaxY, 1.9, anchors, {
          safeZone,
          minSafeDist: minDenSafeDist,
          corridorHalfWidth,
          avoidCorridors: true,
          windingPaths,
          minPathOffset: 1.6,
          maxPathOffset: 9.5,
          minMargin: 0.9,
          terrainLayout,
          minTerrainClearance: 3.4,
          attempts: 20,
          isHub,
        }) ||
        pickChunkPoint(rng, spanMinX, spanMaxX, spanMinY, spanMaxY, 1.9, anchors, {
          safeZone,
          minSafeDist: minDenSafeDist,
          corridorHalfWidth,
          avoidCorridors: true,
          windingPaths,
          minPathOffset: 1.6,
          minMargin: 0.9,
          terrainLayout,
          minTerrainClearance: 3.4,
          attempts: 16,
          isHub,
        })
      : pickChunkPoint(rng, spanMinX, spanMaxX, spanMinY, spanMaxY, 1.9, anchors, {
          safeZone,
          minSafeDist: minDenSafeDist,
          corridorHalfWidth,
          avoidCorridors: true,
          minMargin: 0.9,
          terrainLayout,
          minTerrainClearance: 3.4,
          attempts: 24,
          isHub,
        });

    if (denPt) {
      anchors.push({ x: denPt.x, y: denPt.y, r: 2.2 });
      const packCount = isHub ? rng.int(2, 3) : rng.int(3, 5);
      const denId = `den-${arc.id}-${cx}_${cy}`;
      const spId = `sp-${arc.id}-${cx}_${cy}`;

      dens.push({
        id: denId,
        x: denPt.x,
        y: denPt.y,
        radius: 1.9,
        label: `${arc.name} Den`,
        lineagePool: pool,
        count: packCount,
      });

      obstacles.push(
        makeChunkObstacle({
          id: `obs-${denId}`,
          x: denPt.x,
          y: denPt.y,
          kind: 'brazier',
          label: 'Monster Den',
          blocksMovement: false,
          blocksProjectiles: false,
          coverHeight: 0,
          mood,
          spriteKey: 'den_nest',
        })
      );

      spawnPoints.push({
        id: spId,
        x: denPt.x,
        y: denPt.y,
        radius: 1.9,
        enemyIds: pool,
        lineagePool: pool,
        count: packCount,
        respawnSec: isHub ? 18 : 14,
        label: `Den Pack (${cx},${cy})`,
        mood,
        isDen: true,
        denId,
        _timer: 0,
        _activeIds: new Set(),
      });
    }
  }

  // 2. Biome Props & Destructibles
  const propTable = getBiomePropTable(
    mood,
    zone?.secondaryMood || arc.secondaryMood,
    zone?.primaryMood || arc.primaryMood
  );
  const centerPathInfo = windingPaths
    ? getDistanceToPath(windingPaths, (minX + maxX) * 0.5, (minY + maxY) * 0.5)
    : null;
  const isOffPathChunk = Boolean(
    centerPathInfo && centerPathInfo.dist > centerPathInfo.halfWidth + 4.0
  );
  const solidTarget = isHub ? rng.int(1, 2) : isOffPathChunk ? rng.int(3, 5) : rng.int(2, 4);
  const destructibleTarget = isHub ? rng.int(0, 2) : rng.int(1, 3);
  const minPropSafeDist = safeZone ? safeZone.radius + 0.8 : 0;

  for (let i = 0; i < solidTarget; i++) {
    let kind = rng.pick(propTable.solid) || 'pillar';
    const metrics = PROP_WORLD_METRICS[kind] || { w: 1.2, h: 1.2 };
    const blightMetrics = PROP_WORLD_METRICS.corrupted_growth || { w: 1.5, h: 1.5 };
    const clearR = Math.max(
      Math.max(metrics.w, metrics.h) * 0.5 + HERO_RADIUS_M * 1.4,
      isHub ? Math.max(blightMetrics.w, blightMetrics.h) * 0.5 + HERO_RADIUS_M * 1.4 : 0
    );
    const pt = pickChunkPoint(rng, spanMinX, spanMaxX, spanMinY, spanMaxY, clearR, anchors, {
      safeZone,
      minSafeDist: minPropSafeDist,
      corridorHalfWidth,
      avoidCorridors: true,
      windingPaths,
      minMargin: 1.2,
      terrainLayout,
      minTerrainClearance: clearR + 1.4,
      attempts: 20,
      isHub,
    });
    if (!pt) continue;

    const inHubOuterRing = isHub && Math.max(Math.abs(pt.x) / halfW, Math.abs(pt.y) / halfH) > 0.72;
    if (inHubOuterRing && rng.chance(0.35)) {
      kind = 'corrupted_growth';
    }

    const isNonBlocking = kind === 'lava_pool' || kind === 'bush';
    const finalMetrics = PROP_WORLD_METRICS[kind] || metrics;
    const finalClearR = Math.max(finalMetrics.w, finalMetrics.h) * 0.5 + HERO_RADIUS_M * 1.4;
    obstacles.push(
      makeChunkObstacle({
        id: `chunk-${cx}_${cy}-solid-${i}`,
        x: pt.x,
        y: pt.y,
        kind,
        label: kind === 'corrupted_growth' ? 'Blighted Growth' : kind.replace(/_/g, ' '),
        blocksMovement: !isNonBlocking,
        blocksProjectiles: !isNonBlocking,
        coverHeight: isNonBlocking ? 0 : 1.0,
        tint: inHubOuterRing && kind !== 'corrupted_growth' && rng.chance(0.25) ? 'blight' : null,
        mood,
      })
    );
    anchors.push({ x: pt.x, y: pt.y, r: finalClearR });
  }

  for (let i = 0; i < destructibleTarget; i++) {
    const kind = rng.pick(propTable.destructible) || 'crate';
    const metrics = PROP_WORLD_METRICS[kind] || { w: 0.9, h: 0.9 };
    const clearR = Math.max(metrics.w, metrics.h) * 0.5 + HERO_RADIUS_M;
    const pt = pickChunkPoint(rng, spanMinX, spanMaxX, spanMinY, spanMaxY, clearR, anchors, {
      safeZone,
      minSafeDist: minPropSafeDist,
      corridorHalfWidth,
      avoidCorridors: true,
      windingPaths,
      minMargin: 0.8,
      terrainLayout,
      minTerrainClearance: clearR + 1.3,
      attempts: 18,
      isHub,
    });
    if (!pt) continue;

    const isWalkablePatch = kind === 'wildflower_patch' || kind === 'bush';
    obstacles.push(
      makeChunkObstacle({
        id: `chunk-${cx}_${cy}-dest-${i}`,
        x: pt.x,
        y: pt.y,
        kind,
        label: kind.replace(/_/g, ' '),
        blocksMovement: !isWalkablePatch,
        blocksProjectiles: !isWalkablePatch,
        destructibleHp: Math.round(35 * powerBudget),
        coverHeight: isWalkablePatch ? 0 : 0.6,
        mood,
      })
    );
    anchors.push({ x: pt.x, y: pt.y, r: clearR });
  }

  return {
    key,
    cx,
    cy,
    minX,
    maxX,
    minY,
    maxY,
    obstacles,
    dens,
    spawnPoints,
  };
}

/**
 * Manages active 16x16m chunks around the player, persisting destroyed destructibles
 * and spawner cooldown/active-ID state across chunk unload/reload cycles.
 */
export class ChunkManager {
  constructor(zone, { activeChunkRadius = DEFAULT_ACTIVE_CHUNK_RADIUS } = {}) {
    this.zone = zone;
    this.activeChunkRadius = Math.max(0, Math.floor(activeChunkRadius));
    this.activeChunks = new Map();
    this.destroyedObstacleIds = new Set();
    this.spawnerStateById = new Map();
  }

  markObstacleDestroyed(obsId) {
    if (obsId) {
      this.destroyedObstacleIds.add(String(obsId));
    }
  }

  update(playerX, playerY) {
    const { cx: pcx, cy: pcy } = getChunkCoords(playerX, playerY);
    const halfW = Number(this.zone?.halfW ?? 48);
    const halfH = Number(this.zone?.halfH ?? 48);
    const minChunkX = Math.floor(-halfW / CHUNK_SIZE);
    const maxChunkX = Math.floor((halfW - 1e-6) / CHUNK_SIZE);
    const minChunkY = Math.floor(-halfH / CHUNK_SIZE);
    const maxChunkY = Math.floor((halfH - 1e-6) / CHUNK_SIZE);

    const desiredKeys = new Set();
    const desiredCoords = [];
    for (let dy = -this.activeChunkRadius; dy <= this.activeChunkRadius; dy++) {
      const cy = pcy + dy;
      if (cy < minChunkY || cy > maxChunkY) continue;
      for (let dx = -this.activeChunkRadius; dx <= this.activeChunkRadius; dx++) {
        const cx = pcx + dx;
        if (cx < minChunkX || cx > maxChunkX) continue;
        const key = getChunkKey(cx, cy);
        desiredKeys.add(key);
        desiredCoords.push({ cx, cy, key });
      }
    }

    const unloaded = [];
    for (const [key, chunk] of this.activeChunks.entries()) {
      if (!desiredKeys.has(key)) {
        for (let i = 0; i < chunk.spawnPoints.length; i++) {
          const sp = chunk.spawnPoints[i];
          this.spawnerStateById.set(sp.id, {
            _timer: sp._timer ?? 0,
            _activeIds: sp._activeIds instanceof Set ? new Set(sp._activeIds) : new Set(),
          });
        }
        this.activeChunks.delete(key);
        unloaded.push(key);
      }
    }

    const loaded = [];
    for (let i = 0; i < desiredCoords.length; i++) {
      const { cx, cy, key } = desiredCoords[i];
      if (!this.activeChunks.has(key)) {
        const chunk = generateChunkContent(this.zone, cx, cy);
        for (let j = 0; j < chunk.spawnPoints.length; j++) {
          const sp = chunk.spawnPoints[j];
          const saved = this.spawnerStateById.get(sp.id);
          if (saved) {
            sp._timer = saved._timer;
            sp._activeIds = new Set(saved._activeIds);
          } else {
            this.spawnerStateById.set(sp.id, {
              _timer: sp._timer ?? 0,
              _activeIds: sp._activeIds instanceof Set ? sp._activeIds : new Set(),
            });
          }
        }
        this.activeChunks.set(key, chunk);
        loaded.push(key);
      }
    }

    const baseObstacles = this.zone?.baseObstacles || [];
    const baseDens = this.zone?.baseDens || [];
    const baseSpawnPoints = this.zone?.baseSpawnPoints || [];

    const obstacles = [];
    for (let i = 0; i < baseObstacles.length; i++) {
      const obs = baseObstacles[i];
      if (!this.destroyedObstacleIds.has(obs.id)) {
        obstacles.push(obs);
      }
    }

    const dens = baseDens.slice();
    const spawnPoints = baseSpawnPoints.slice();

    for (const chunk of this.activeChunks.values()) {
      for (let i = 0; i < chunk.obstacles.length; i++) {
        const obs = chunk.obstacles[i];
        if (!this.destroyedObstacleIds.has(obs.id)) {
          obstacles.push(obs);
        }
      }
      for (let i = 0; i < chunk.dens.length; i++) {
        dens.push(chunk.dens[i]);
      }
      for (let i = 0; i < chunk.spawnPoints.length; i++) {
        spawnPoints.push(chunk.spawnPoints[i]);
      }
    }

    return {
      loaded,
      unloaded,
      obstacles,
      dens,
      spawnPoints,
    };
  }
}

/**
 * Convenience wrapper delegating to `zone._chunkManager` and updating
 * `zone.obstacles`, `zone.dens`, and `zone.spawnPoints`.
 */
export function updateActiveChunks(
  zone,
  playerX,
  playerY,
  activeChunkRadius = DEFAULT_ACTIVE_CHUNK_RADIUS
) {
  if (!zone) {
    return { loaded: [], unloaded: [], obstacles: [], dens: [], spawnPoints: [] };
  }
  if (!zone._chunkManager || zone._chunkManager.activeChunkRadius !== activeChunkRadius) {
    zone._chunkManager = new ChunkManager(zone, { activeChunkRadius });
  }
  const result = zone._chunkManager.update(playerX, playerY);
  zone.obstacles = result.obstacles;
  zone.dens = result.dens;
  zone.spawnPoints = result.spawnPoints;
  return result;
}
