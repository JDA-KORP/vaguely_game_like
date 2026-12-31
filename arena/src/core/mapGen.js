/**
 * Procedural Zone Layout Generator
 * Pure deterministic layout generation — zero DOM/browser globals.
 */

import { createRng, hashSeed } from './prng.js';
import { getDirectionVector } from './transitions.js';
import { getWorldArcDef } from '../data/worldArc.js';
import { PROP_WORLD_METRICS, HERO_RADIUS_M } from '../data/worldScale.js';
import { getZoneNpcTheme } from '../data/npcs.js';
import {
  buildWindingCaveLayout,
  getBiomeCaveMeta,
  sampleCaveSignedDist,
} from './caveLayout.js';
import {
  buildOverworldTerrainLayout,
  sampleTerrainSignedDist,
  resolveTerrainWallCollision,
} from './worldTerrainLayout.js';

function distSq(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

function makeObstacle(opts) {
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

export function makeExit(exitSpec, halfW, halfH, mood, idx) {
  const pad = 1.1;
  const dir = String(exitSpec.direction || 'N').trim().toUpperCase();
  let x = 0;
  let y = 0;
  let w = 2.4;
  let h = 1.4;

  switch (dir) {
    case 'N':
      x = 0;
      y = -(halfH - pad);
      w = 2.6;
      h = 1.3;
      break;
    case 'S':
      x = 0;
      y = halfH - pad;
      w = 2.6;
      h = 1.3;
      break;
    case 'E':
      x = halfW - pad;
      y = 0;
      w = 1.3;
      h = 2.6;
      break;
    case 'W':
      x = -(halfW - pad);
      y = 0;
      w = 1.3;
      h = 2.6;
      break;
    case 'NE':
    case 'NW':
    case 'SE':
    case 'SW': {
      const vec = getDirectionVector(dir);
      x = vec.x * (halfW - pad);
      y = vec.y * (halfH - pad);
      w = 2.0;
      h = 2.0;
      break;
    }
    default:
      break;
  }

  return {
    id: `exit-${dir.toLowerCase()}-${idx}`,
    x: Number(x.toFixed(2)),
    y: Number(y.toFixed(2)),
    w,
    h,
    targetZoneId: exitSpec.targetZoneId,
    targetSpawn: exitSpec.targetSpawn
      ? { x: exitSpec.targetSpawn.x, y: exitSpec.targetSpawn.y }
      : { x: 0, y: 0 },
    isWaystone: Boolean(exitSpec.isWaystone),
    label: exitSpec.label || `To ${exitSpec.targetZoneId}`,
    direction: dir,
    mood,
  };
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

function isOnCardinalCorridor(x, y, corridorHalfWidth = 1.35) {
  return Math.abs(x) < corridorHalfWidth || Math.abs(y) < corridorHalfWidth;
}

function pickClearPoint(rng, halfW, halfH, margin, radius, anchors, opts = {}) {
  const minCenterDist = opts.minCenterDist || 0;
  const minSafeDist = opts.minSafeDist || 0;
  const safeZone = opts.safeZone || null;
  const avoidCorridors = Boolean(opts.avoidCorridors);
  const corridorHalfWidth = opts.corridorHalfWidth ?? 1.4;
  const terrainLayout = opts.terrainLayout || null;
  const minTerrainClearance = opts.minTerrainClearance ?? (radius + 2.6);
  const attempts = opts.attempts || 48;

  for (let i = 0; i < attempts; i++) {
    const x = rng.range(-(halfW - margin), halfW - margin);
    const y = rng.range(-(halfH - margin), halfH - margin);
    if (terrainLayout && sampleTerrainSignedDist(terrainLayout, x, y) > -minTerrainClearance) {
      continue;
    }
    if (minCenterDist > 0 && distSq(x, y, 0, 0) < minCenterDist * minCenterDist) {
      continue;
    }
    if (safeZone && minSafeDist > 0 && distSq(x, y, safeZone.x, safeZone.y) < minSafeDist * minSafeDist) {
      continue;
    }
    if (avoidCorridors && isOnCardinalCorridor(x, y, corridorHalfWidth)) {
      continue;
    }
    if (isClearOfAnchors(x, y, radius, anchors, opts.minMargin ?? 0.7)) {
      return { x: Number(x.toFixed(2)), y: Number(y.toFixed(2)) };
    }
  }
  return null;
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
        solid: ['pillar', 'statue'],
        destructible: ['crate', 'dummy'],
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

function resolvePathStyle(mood, primaryMood = null) {
  const effective = mood === 'endless' ? (primaryMood || 'hell') : mood;
  switch (effective) {
    case 'ruins':
      return 'flagstone';
    case 'cavern':
      return 'ash';
    case 'mire':
      return 'mire_plank';
    case 'hell':
      return 'basalt';
    case 'meadow':
    case 'wilds':
    default:
      return 'dirt';
  }
}

function clampBound(v, limit) {
  return Math.max(-limit, Math.min(limit, v));
}

function buildCurvedPolyline(waypoints, halfW, halfH, rng, ampRange = [4.0, 9.0], terrainLayout = null) {
  if (!Array.isArray(waypoints) || waypoints.length < 2) return [];
  const boundX = Math.max(8, halfW - 6);
  const boundY = Math.max(8, halfH - 6);
  const snapWalkable = (x, y) => {
    if (!terrainLayout) return { x, y };
    if (sampleTerrainSignedDist(terrainLayout, x, y) <= -3.2) return { x, y };
    const res = resolveTerrainWallCollision(terrainLayout, x, y, 3.6);
    return { x: clampBound(res.x, boundX), y: clampBound(res.y, boundY) };
  };
  const points = [{ x: Number(waypoints[0].x.toFixed(2)), y: Number(waypoints[0].y.toFixed(2)) }];

  for (let i = 0; i < waypoints.length - 1; i++) {
    const a = waypoints[i];
    const b = waypoints[i + 1];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const segLen = Math.hypot(dx, dy);
    if (segLen < 0.5) continue;

    const nx = -dy / segLen;
    const ny = dx / segLen;
    const sign = rng.chance(0.5) ? 1 : -1;
    const maxAmp = Math.min(ampRange[1], segLen * 0.24);
    const minAmp = Math.min(ampRange[0], maxAmp);
    const amp = sign * rng.range(minAmp, maxAmp);
    const steps = Math.max(3, Math.min(8, Math.round(segLen / 11)));

    for (let s = 1; s < steps; s++) {
      const t = s / steps;
      const wave = Math.sin(t * Math.PI) * amp + Math.sin(t * Math.PI * 2) * (amp * 0.28);
      const rawX = clampBound(a.x + dx * t + nx * wave, boundX);
      const rawY = clampBound(a.y + dy * t + ny * wave, boundY);
      const safePt = snapWalkable(rawX, rawY);
      points.push({ x: Number(safePt.x.toFixed(2)), y: Number(safePt.y.toFixed(2)) });
    }
    points.push({ x: Number(b.x.toFixed(2)), y: Number(b.y.toFixed(2)) });
  }

  return points;
}

function pointToSegmentDistSq(px, py, ax, ay, bx, by) {
  const abx = bx - ax;
  const aby = by - ay;
  const lenSq = abx * abx + aby * aby;
  if (lenSq <= 1e-9) {
    const dx = px - ax;
    const dy = py - ay;
    return dx * dx + dy * dy;
  }
  let t = ((px - ax) * abx + (py - ay) * aby) / lenSq;
  if (t < 0) t = 0;
  else if (t > 1) t = 1;
  const cx = ax + t * abx;
  const cy = ay + t * aby;
  const dx = px - cx;
  const dy = py - cy;
  return dx * dx + dy * dy;
}

/**
 * Generates deterministic curving main route and branching side-lanes for outer zones.
 * Skips `prontera_hub` (returns `[]`), preserving hub cardinal avenues.
 * @param {object} zoneSpec
 * @param {object} [anchors]
 * @param {object} [rng]
 * @returns {Array<object>}
 */
export function generateWindingPaths(zoneSpec, anchors = {}, rng = null) {
  if (!zoneSpec || zoneSpec.id === 'prontera_hub' || zoneSpec.mood === 'hub') {
    return [];
  }

  const rand = rng || createRng(hashSeed(`${zoneSpec.id || 'zone'}:paths`));
  const halfW = Number(anchors.halfW ?? zoneSpec.halfW ?? (zoneSpec.arenaSize ? zoneSpec.arenaSize / 2 : 76));
  const halfH = Number(anchors.halfH ?? zoneSpec.halfH ?? (zoneSpec.arenaSize ? zoneSpec.arenaSize / 2 : 76));
  const boundX = Math.max(8, halfW - 6);
  const boundY = Math.max(8, halfH - 6);
  const style = resolvePathStyle(zoneSpec.mood, zoneSpec.primaryMood);

  const safeZone = anchors.safeZone || zoneSpec.safeZone || zoneSpec.entryCamp || { x: 0, y: halfH - 4.5 };
  const startPt = { x: Number(safeZone.x ?? 0), y: Number(safeZone.y ?? 0) };
  const edgeExits = Array.isArray(anchors.edgeExits) ? anchors.edgeExits : [];
  const bossAnchor = anchors.bossAnchor || null;
  const secretZones = Array.isArray(anchors.secretZones) ? anchors.secretZones : [];
  const terrainLayout = anchors.terrainLayout || null;

  // Choose primary outward exit (farthest from Forward Camp)
  let outwardExit = null;
  let bestExitDistSq = -1;
  for (let i = 0; i < edgeExits.length; i++) {
    const ex = edgeExits[i];
    const dSq = distSq(startPt.x, startPt.y, ex.x, ex.y);
    if (dSq > bestExitDistSq) {
      bestExitDistSq = dSq;
      outwardExit = ex;
    }
  }

  const endPt = outwardExit
    ? { x: outwardExit.x, y: outwardExit.y }
    : {
        x: clampBound(-startPt.x, boundX),
        y: clampBound(-startPt.y, boundY),
      };

  // Build main route waypoints: start -> mid1 -> (bossAnchor) -> mid2 -> end
  const mainWaypoints = [startPt];
  const midCount = rand.int(2, 3);
  const safeMid = (mx, my) => {
    const cx = clampBound(mx, boundX);
    const cy = clampBound(my, boundY);
    if (!terrainLayout || sampleTerrainSignedDist(terrainLayout, cx, cy) <= -3.5) {
      return { x: cx, y: cy };
    }
    const res = resolveTerrainWallCollision(terrainLayout, cx, cy, 4.0);
    return { x: clampBound(res.x, boundX), y: clampBound(res.y, boundY) };
  };
  if (bossAnchor) {
    mainWaypoints.push(
      safeMid(
        (startPt.x + bossAnchor.x) * 0.5 + rand.range(-12, 12),
        (startPt.y + bossAnchor.y) * 0.5 + rand.range(-12, 12)
      )
    );
    mainWaypoints.push({ x: bossAnchor.x, y: bossAnchor.y });
    if (midCount >= 3) {
      mainWaypoints.push(
        safeMid(
          (bossAnchor.x + endPt.x) * 0.5 + rand.range(-10, 10),
          (bossAnchor.y + endPt.y) * 0.5 + rand.range(-10, 10)
        )
      );
    }
  } else {
    for (let m = 1; m <= midCount; m++) {
      const t = m / (midCount + 1);
      mainWaypoints.push(
        safeMid(
          startPt.x + (endPt.x - startPt.x) * t + rand.range(-14, 14),
          startPt.y + (endPt.y - startPt.y) * t + rand.range(-14, 14)
        )
      );
    }
  }
  mainWaypoints.push(endPt);

  const mainPoints = buildCurvedPolyline(mainWaypoints, halfW, halfH, rand, [5.0, 11.0], terrainLayout);
  const mainHalfWidth = Number(rand.range(2.1, 2.4).toFixed(2));
  const clearanceMargin = 0.9;

  const mainPath = {
    id: 'route-main',
    kind: 'main',
    style,
    halfWidth: mainHalfWidth,
    clearanceMargin,
    points: mainPoints,
    parentId: null,
    targetKind: outwardExit ? 'exit' : bossAnchor ? 'boss' : null,
    targetId: outwardExit?.id || bossAnchor?.id || null,
  };

  const paths = [mainPath];
  const branchCount = rand.int(2, 3);
  const usedTargets = [];

  for (let b = 0; b < branchCount; b++) {
    const minIdx = Math.max(1, Math.floor(mainPoints.length * 0.2));
    const maxIdx = Math.max(minIdx, Math.floor(mainPoints.length * 0.8));
    const forkIdx = Math.min(
      mainPoints.length - 2,
      Math.max(1, Math.round(minIdx + ((maxIdx - minIdx) * (b + 0.5)) / branchCount))
    );
    const forkPt = mainPoints[forkIdx] || startPt;

    let targetPt = null;
    let targetKind = b % 2 === 0 ? 'clearing' : 'den';
    let targetId = null;

    if (b < secretZones.length && secretZones[b]) {
      const sec = secretZones[b];
      if (distSq(forkPt.x, forkPt.y, sec.x, sec.y) > 36) {
        targetPt = { x: sec.x, y: sec.y };
        targetKind = 'secret';
        targetId = sec.id;
      }
    }

    if (!targetPt) {
      const angle = rand.range(0, Math.PI * 2);
      const reach = rand.range(18, Math.min(34, Math.min(halfW, halfH) * 0.42));
      let tx = clampBound(forkPt.x + Math.cos(angle) * reach, boundX);
      let ty = clampBound(forkPt.y + Math.sin(angle) * reach, boundY);
      // Keep branch endpoint away from safeZone, terrain walls, and previously chosen endpoints
      for (let attempt = 0; attempt < 8; attempt++) {
        const tooCloseToSafe = distSq(tx, ty, startPt.x, startPt.y) < Math.pow((safeZone.radius || 7) + 8, 2);
        const tooCloseToOther = usedTargets.some((u) => distSq(tx, ty, u.x, u.y) < 144);
        const hitsWall = terrainLayout && sampleTerrainSignedDist(terrainLayout, tx, ty) > -4.0;
        if (!tooCloseToSafe && !tooCloseToOther && !hitsWall) break;
        const altAngle = angle + (attempt + 1) * 0.78;
        tx = clampBound(forkPt.x + Math.cos(altAngle) * reach, boundX);
        ty = clampBound(forkPt.y + Math.sin(altAngle) * reach, boundY);
      }
      if (terrainLayout && sampleTerrainSignedDist(terrainLayout, tx, ty) > -3.5) {
        const safeT = resolveTerrainWallCollision(terrainLayout, tx, ty, 4.0);
        tx = clampBound(safeT.x, boundX);
        ty = clampBound(safeT.y, boundY);
      }
      targetPt = { x: Number(tx.toFixed(2)), y: Number(ty.toFixed(2)) };
    }

    usedTargets.push(targetPt);
    const branchPoints = buildCurvedPolyline([forkPt, targetPt], halfW, halfH, rand, [3.0, 6.5], terrainLayout);
    paths.push({
      id: `route-branch-${b}`,
      kind: 'branch',
      style,
      halfWidth: Number(rand.range(1.4, 1.7).toFixed(2)),
      clearanceMargin,
      points: branchPoints,
      parentId: 'route-main',
      targetKind,
      targetId,
    });
  }

  return paths;
}

/**
 * Computes exact minimum Euclidean distance from `(x, y)` to any WindingPath polyline.
 * @param {object|Array<object>} zoneOrPaths
 * @param {number} x
 * @param {number} y
 * @returns {{
 *   dist: number,
 *   normalizedDist: number,
 *   path: object|null,
 *   halfWidth: number,
 *   clearanceRadius: number
 * }}
 */
export function getDistanceToPath(zoneOrPaths, x, y) {
  const paths = Array.isArray(zoneOrPaths)
    ? zoneOrPaths
    : Array.isArray(zoneOrPaths?.windingPaths)
      ? zoneOrPaths.windingPaths
      : [];

  let bestDistSq = Infinity;
  let bestPath = null;

  for (let p = 0; p < paths.length; p++) {
    const path = paths[p];
    const pts = path?.points;
    if (!Array.isArray(pts) || pts.length === 0) continue;
    if (pts.length === 1) {
      const dSq = distSq(x, y, pts[0].x, pts[0].y);
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestPath = path;
      }
      continue;
    }
    for (let i = 0; i < pts.length - 1; i++) {
      const dSq = pointToSegmentDistSq(x, y, pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y);
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestPath = path;
      }
    }
  }

  if (!bestPath || !Number.isFinite(bestDistSq)) {
    return {
      dist: Infinity,
      normalizedDist: Infinity,
      path: null,
      halfWidth: 0,
      clearanceRadius: 0,
    };
  }

  const dist = Math.sqrt(bestDistSq);
  const halfWidth = Number(bestPath.halfWidth ?? 2.0);
  const clearanceMargin = Number(bestPath.clearanceMargin ?? 0.9);
  return {
    dist,
    normalizedDist: halfWidth > 0 ? dist / halfWidth : Infinity,
    path: bestPath,
    halfWidth,
    clearanceRadius: halfWidth + clearanceMargin,
  };
}

/**
 * Generates a complete deterministic zone layout from a zoneId and seed.
 * @param {string} zoneId
 * @param {number|string} [seed=1]
 * @returns {object}
 */
export function generateZoneLayout(zoneId, seed = 1) {
  const arc = getWorldArcDef(zoneId, seed);
  const numericSeed = hashSeed(`${arc.id}:${seed}`);
  const rng = createRng(numericSeed);

  const arenaSize = arc.arenaSize ?? (arc.halfW * 2) ?? 36;
  const halfW = arc.halfW ?? arenaSize / 2;
  const halfH = arc.halfH ?? arenaSize / 2;
  const mood = arc.mood;
  const campMood = mood === 'endless' ? (arc.primaryMood || 'hell') : mood;
  const defaultSpawn =
    arc.id === 'prontera_hub'
      ? { x: 0, y: 3.4 }
      : { x: arc.defaultSpawn.x, y: arc.defaultSpawn.y };
  const safeZone = arc.safeZone
    ? { ...arc.safeZone }
    : {
        type: arc.id === 'prontera_hub' ? 'sanctuary' : 'forward_camp',
        kind: arc.id === 'prontera_hub' ? 'sanctuary' : 'forward_camp',
        x: arc.id === 'prontera_hub' ? 0 : defaultSpawn.x,
        y: arc.id === 'prontera_hub' ? 0 : defaultSpawn.y,
        radius: arc.safeCoreRadius ?? (arc.id === 'prontera_hub' ? 13.5 : 6.0),
        label: arc.id === 'prontera_hub' ? 'Prontera Sanctuary' : 'Forward Camp',
      };
  const entryCamp = arc.entryCamp ? { ...arc.entryCamp } : null;

  const obstacles = [];
  const spawnPoints = [];
  const secretZones = [];
  const dens = [];
  const npcs = [];
  const keepClear = [
    { x: defaultSpawn.x, y: defaultSpawn.y, r: 2.2 },
    { x: safeZone.x, y: safeZone.y, r: safeZone.radius },
  ];

  const addServiceNpc = (roleId, x, y, facing = 'south') => {
    const theme = getZoneNpcTheme(arc.id, roleId);
    if (!theme) return null;
    const nx = Number(x.toFixed(2));
    const ny = Number(y.toFixed(2));
    const npc = {
      id: `${arc.id}-npc-${roleId}`,
      roleId,
      name: theme.name,
      title: theme.title,
      zoneId: arc.id,
      x: nx,
      y: ny,
      radius: theme.radius,
      interactRadius: theme.interactRadius,
      facing,
      outfit: { ...theme.outfit },
      garb: theme.garb,
      stationProps: [...theme.stationProps],
    };
    npcs.push(npc);
    keepClear.push({ x: nx, y: ny, r: 1.1 });
    return npc;
  };

  // 1. Edge Exits
  const edgeExits = (arc.exits || []).map((ex, idx) => {
    const built = makeExit(ex, halfW, halfH, mood, idx);
    keepClear.push({ x: built.x, y: built.y, r: 2.5 });
    return built;
  });

  // 1b. Organic Overworld Terrain Layout (non-square biome geography)
  const terrainLayout = buildOverworldTerrainLayout({
    arc,
    seed: numericSeed,
    halfW,
    halfH,
    defaultSpawn,
    safeZone,
    edgeExits,
  });

  // 2. Intentional Landmarks
  if (arc.id === 'prontera_hub') {
    // Cardinal avenue strip clearance across expanded map bounds
    const maxAvX = halfW - 2;
    const maxAvY = halfH - 2;
    for (let t = -maxAvY; t <= maxAvY; t += 1.5) {
      keepClear.push({ x: 0, y: Number(t.toFixed(2)), r: 2.4 });
    }
    for (let t = -maxAvX; t <= maxAvX; t += 1.5) {
      keepClear.push({ x: Number(t.toFixed(2)), y: 0, r: 2.4 });
    }

    const addHubProp = (opts) => {
      const obs = makeObstacle({ ...opts, mood });
      obstacles.push(obs);
      keepClear.push({
        x: obs.x,
        y: obs.y,
        r: Math.max(obs.w, obs.h) * 0.5 + 0.45,
      });
      return obs;
    };

    // A. Grand Fountain Plaza (Center (0, 0))
    addHubProp({
      id: 'hub-fountain',
      x: 0,
      y: 0,
      kind: 'fountain',
      label: 'Prontera Fountain',
      blocksMovement: true,
      blocksProjectiles: true,
      coverHeight: 0.9,
    });

    [
      [-4.8, -4.8],
      [4.8, -4.8],
      [-4.8, 4.8],
      [4.8, 4.8],
    ].forEach(([px, py], i) => {
      addHubProp({
        id: `hub-planter-${i}`,
        x: px,
        y: py,
        kind: 'flower_planter',
        label: 'Flower Planter',
        blocksMovement: true,
        blocksProjectiles: false,
        coverHeight: 0.4,
      });
    });

    [
      [-2.6, -5.6],
      [2.6, -5.6],
      [-2.6, 5.6],
      [2.6, 5.6],
    ].forEach(([lx, ly], i) => {
      addHubProp({
        id: `hub-lantern-${i}`,
        x: lx,
        y: ly,
        kind: 'lantern',
        label: 'Plaza Lantern',
        blocksMovement: true,
        blocksProjectiles: false,
        coverHeight: 0.5,
      });
    });

    // B. Northern Cathedral / Citadel Terrace (y in -9.0 to -12.6)
    addHubProp({
      id: 'hub-cathedral-arch',
      x: 0,
      y: -12.6,
      kind: 'cathedral_arch',
      label: 'Cathedral Arch',
      blocksMovement: false,
      blocksProjectiles: false,
      coverHeight: 0,
      depthOffset: 0.65,
    });

    [
      [-3.2, -12.6],
      [3.2, -12.6],
      [-3.6, -10.8],
      [3.6, -10.8],
      [-3.6, -9.0],
      [3.6, -9.0],
    ].forEach(([px, py], i) => {
      addHubProp({
        id: `hub-terrace-pillar-${i}`,
        x: px,
        y: py,
        kind: 'pillar',
        label: i < 2 ? 'Terrace Pillar' : 'Terrace Colonnade',
        blocksMovement: true,
        blocksProjectiles: true,
        coverHeight: 1.0,
      });
    });

    [
      [-2.4, -9.0],
      [2.4, -9.0],
      [-2.4, -10.9],
      [2.4, -10.9],
    ].forEach(([bx, by], i) => {
      addHubProp({
        id: `hub-royal-banner-${i}`,
        x: bx,
        y: by,
        kind: 'royal_banner',
        label: 'Royal Banner',
        blocksMovement: true,
        blocksProjectiles: false,
        coverHeight: 0.5,
      });
    });

    // C. Market Row & Service Quarter (West / SW Quarter)
    [
      { id: 'hub-stall-0', x: -8.8, y: -3.8, variant: 'red', label: 'Crimson Market Stall' },
      { id: 'hub-stall-1', x: -8.8, y: 3.8, variant: 'blue', label: 'Azure Market Stall' },
      { id: 'hub-stall-2', x: -4.2, y: 8.2, variant: 'gold', label: 'Gilded Market Stall' },
    ].forEach((stall) => {
      addHubProp({
        id: stall.id,
        x: stall.x,
        y: stall.y,
        kind: 'stall',
        variant: stall.variant,
        label: stall.label,
        blocksMovement: true,
        blocksProjectiles: true,
        coverHeight: 0.85,
        depthOffset: 0.2,
      });
    });

    [
      [-8.6, -5.8],
      [-5.4, 3.2],
    ].forEach(([sx, sy], i) => {
      addHubProp({
        id: `hub-supply-${i}`,
        x: sx,
        y: sy,
        kind: 'supply_display',
        label: 'Supply Display',
        blocksMovement: true,
        blocksProjectiles: true,
        coverHeight: 0.6,
      });
    });

    addHubProp({
      id: 'hub-signpost-0',
      x: -3.2,
      y: 3.2,
      kind: 'signpost',
      label: 'Market Signpost',
      blocksMovement: true,
      blocksProjectiles: false,
      coverHeight: 0.5,
    });

    [
      [-11.8, -3.4],
      [-11.8, 3.6],
      [-5.6, 10.6],
    ].forEach(([cx, cy], i) => {
      addHubProp({
        id: `hub-crate-${i}`,
        x: cx,
        y: cy,
        kind: 'crate',
        label: 'Market Crate',
        destructibleHp: 45,
        coverHeight: 0.6,
      });
    });

    [
      [-12.8, -3.4],
      [-6.0, 5.6],
    ].forEach(([bx, by], i) => {
      addHubProp({
        id: `hub-barrel-${i}`,
        x: bx,
        y: by,
        kind: 'barrel',
        label: 'Market Barrel',
        destructibleHp: 45,
        coverHeight: 0.6,
      });
    });

    // D. Dedicated Training / Sparring Yard (East / SE Quarter)
    [
      [6.8, 3.4],
      [9.2, 3.4],
      [8.0, 5.6],
    ].forEach(([dx, dy], i) => {
      addHubProp({
        id: `hub-dummy-${i}`,
        x: dx,
        y: dy,
        kind: 'training_dummy',
        label: 'Training Dummy',
        destructibleHp: 120,
        coverHeight: 0.7,
      });
    });

    [
      [6.6, 7.2],
      [10.4, 6.8],
    ].forEach(([wx, wy], i) => {
      addHubProp({
        id: `hub-weapon-rack-${i}`,
        x: wx,
        y: wy,
        kind: 'weapon_rack',
        label: 'Weapon Rack',
        blocksMovement: true,
        blocksProjectiles: true,
        coverHeight: 0.75,
      });
    });

    [
      [4.4, 2.8],
      [11.6, 3.0],
      [11.6, 4.4],
      [4.4, 5.8],
      [4.4, 7.2],
    ].forEach(([fx, fy], i) => {
      addHubProp({
        id: `hub-fence-${i}`,
        x: fx,
        y: fy,
        kind: 'fence',
        label: 'Training Yard Fence',
        blocksMovement: true,
        blocksProjectiles: false,
        coverHeight: 0.4,
      });
    });

    addHubProp({
      id: 'hub-yard-barrel-0',
      x: 12.4,
      y: 6.8,
      kind: 'barrel',
      label: 'Yard Barrel',
      destructibleHp: 45,
      coverHeight: 0.6,
    });

    // E. NE Courtyard & City Walls / Gateways / Garden Perimeter
    [
      [8.0, -6.2],
      [9.6, -3.6],
    ].forEach(([tx, ty], i) => {
      addHubProp({
        id: `hub-ne-tree-${i}`,
        x: tx,
        y: ty,
        kind: 'garden_tree',
        label: 'Courtyard Tree',
        blocksMovement: true,
        blocksProjectiles: true,
        coverHeight: 1.0,
      });
    });

    [
      [5.4, -3.0],
      [5.4, -5.8],
    ].forEach(([bx, by], i) => {
      addHubProp({
        id: `hub-ne-bench-${i}`,
        x: bx,
        y: by,
        kind: 'bench',
        label: 'Courtyard Bench',
        blocksMovement: true,
        blocksProjectiles: false,
        coverHeight: 0.35,
      });
    });

    addHubProp({
      id: 'hub-ne-hedge-0',
      x: 11.4,
      y: -6.6,
      kind: 'hedge',
      label: 'Courtyard Hedge',
      blocksMovement: true,
      blocksProjectiles: true,
      coverHeight: 0.7,
    });

    // 4 Cardinal Gateways
    const gateW = PROP_WORLD_METRICS.gate_arch.w;
    const gateH = PROP_WORLD_METRICS.gate_arch.h;
    const gates = [
      { id: 'n', x: 0, y: -14.8, w: gateW, h: gateH, variant: 'ns', pillars: [[-2.6, -14.8], [2.6, -14.8]], label: 'North Gate' },
      { id: 's', x: 0, y: 14.8, w: gateW, h: gateH, variant: 'ns', pillars: [[-2.6, 14.8], [2.6, 14.8]], label: 'South Gate' },
      { id: 'e', x: 14.8, y: 0, w: gateH, h: gateW, variant: 'ew', pillars: [[14.8, -2.6], [14.8, 2.6]], label: 'East Gate' },
      { id: 'w', x: -14.8, y: 0, w: gateH, h: gateW, variant: 'ew', pillars: [[-14.8, -2.6], [-14.8, 2.6]], label: 'West Gate' },
    ];
    gates.forEach((g) => {
      addHubProp({
        id: `hub-gate-${g.id}`,
        x: g.x,
        y: g.y,
        w: g.w,
        h: g.h,
        kind: 'gate_arch',
        variant: g.variant,
        label: g.label,
        blocksMovement: false,
        blocksProjectiles: false,
        coverHeight: 0,
        depthOffset: 0.65,
      });
      g.pillars.forEach(([px, py], i) => {
        addHubProp({
          id: `hub-gate-${g.id}-pillar-${i}`,
          x: px,
          y: py,
          kind: 'pillar',
          label: `${g.label} Pillar`,
          blocksMovement: true,
          blocksProjectiles: true,
          coverHeight: 1.0,
        });
      });
    });

    // Modular stone_wall segments
    const wallW = PROP_WORLD_METRICS.stone_wall.w;
    const wallH = PROP_WORLD_METRICS.stone_wall.h;
    const wallCoords = [-13.6, -11.4, -9.2, -7.0, -4.8, 4.8, 7.0, 9.2, 11.4, 13.6];
    wallCoords.forEach((wx, i) => {
      addHubProp({
        id: `hub-wall-n-${i}`,
        x: wx,
        y: -14.8,
        w: wallW,
        h: wallH,
        kind: 'stone_wall',
        label: 'City Wall',
        blocksMovement: true,
        blocksProjectiles: true,
        coverHeight: 1.0,
      });
      addHubProp({
        id: `hub-wall-s-${i}`,
        x: wx,
        y: 14.8,
        w: wallW,
        h: wallH,
        kind: 'stone_wall',
        label: 'City Wall',
        blocksMovement: true,
        blocksProjectiles: true,
        coverHeight: 1.0,
      });
    });

    wallCoords.forEach((wy, i) => {
      addHubProp({
        id: `hub-wall-w-${i}`,
        x: -14.8,
        y: wy,
        w: wallH,
        h: wallW,
        kind: 'stone_wall',
        label: 'City Wall',
        blocksMovement: true,
        blocksProjectiles: true,
        coverHeight: 1.0,
      });
      addHubProp({
        id: `hub-wall-e-${i}`,
        x: 14.8,
        y: wy,
        w: wallH,
        h: wallW,
        kind: 'stone_wall',
        label: 'City Wall',
        blocksMovement: true,
        blocksProjectiles: true,
        coverHeight: 1.0,
      });
    });

    // Perimeter Garden Framing
    [
      [-17.2, -13.0],
      [17.2, -13.0],
      [-17.2, 13.0],
      [17.2, 13.0],
      [-17.2, -6.2],
      [-17.2, 6.2],
      [17.2, -6.2],
      [17.2, 6.2],
    ].forEach(([tx, ty], i) => {
      addHubProp({
        id: `hub-perimeter-tree-${i}`,
        x: tx,
        y: ty,
        kind: 'garden_tree',
        label: 'Garden Tree',
        blocksMovement: true,
        blocksProjectiles: true,
        coverHeight: 1.0,
      });
    });

    [
      [-5.2, 12.8],
      [4.2, 12.8],
      [-12.6, -6.2],
      [-12.6, 5.4],
      [12.6, -4.6],
      [12.6, 5.2],
    ].forEach(([hx, hy], i) => {
      addHubProp({
        id: `hub-perimeter-hedge-${i}`,
        x: hx,
        y: hy,
        kind: 'hedge',
        label: 'Garden Hedge',
        blocksMovement: true,
        blocksProjectiles: true,
        coverHeight: 0.7,
      });
    });

    [
      [-3.4, 10.6],
      [3.4, 10.6],
    ].forEach(([bx, by], i) => {
      addHubProp({
        id: `hub-perimeter-bench-${i}`,
        x: bx,
        y: by,
        kind: 'bench',
        label: 'Plaza Bench',
        blocksMovement: true,
        blocksProjectiles: false,
        coverHeight: 0.35,
      });
    });

    // F. Solid Non-Enterable Hub Buildings
    [
      {
        id: 'hub-building-cathedral',
        kind: 'cathedral_hall',
        label: 'Prontera Cathedral Hall',
        x: -9.4,
        y: -10.2,
      },
      {
        id: 'hub-building-guild',
        kind: 'guild_hall',
        label: 'Adventurers Guild Hall',
        x: 9.4,
        y: -10.4,
      },
      {
        id: 'hub-building-apothecary',
        kind: 'apothecary_shop',
        label: 'Prontera Apothecary',
        x: -9.8,
        y: 9.8,
      },
      {
        id: 'hub-building-armory',
        kind: 'armory_building',
        label: 'Prontera Armory',
        x: 9.6,
        y: 10.2,
      },
    ].forEach((b) => {
      addHubProp({
        ...b,
        blocksMovement: true,
        blocksProjectiles: true,
        coverHeight: 1.0,
      });
    });

    // G. Service NPCs & Station Props inside Prontera Sanctuary
    addServiceNpc('equipment_merchant', -6.8, -3.4, 'east');
    addHubProp({
      id: 'hub-npc-supply-display',
      x: -6.8,
      y: -5.0,
      kind: 'supply_display',
      label: 'Quartermaster Supply Display',
      blocksMovement: true,
      blocksProjectiles: false,
      coverHeight: 0.7,
    });

    addServiceNpc('blacksmith', 5.8, 8.4, 'west');
    addHubProp({
      id: 'hub-npc-anvil',
      x: 5.6,
      y: 9.8,
      kind: 'anvil',
      label: 'Master Smith Anvil',
      blocksMovement: true,
      blocksProjectiles: false,
      coverHeight: 0.5,
    });
    addHubProp({
      id: 'hub-npc-grindstone',
      x: 5.6,
      y: 11.2,
      kind: 'grindstone',
      label: 'Master Smith Grindstone',
      blocksMovement: true,
      blocksProjectiles: false,
      coverHeight: 0.55,
    });

    addServiceNpc('consumable_merchant', -6.8, 7.4, 'east');
    addHubProp({
      id: 'hub-npc-potion-table',
      x: -7.8,
      y: 6.4,
      kind: 'potion_table',
      label: 'Apothecary Potion Table',
      blocksMovement: true,
      blocksProjectiles: false,
      coverHeight: 0.6,
    });
  } else {
    // Biome-Authentic Forward Base Camps & Fortified Strongholds (world-axis aligned)
    const camp = entryCamp || { x: defaultSpawn.x, y: defaultSpawn.y, radius: safeZone.radius };
    const cx = camp.x;
    const cy = camp.y;
    const baseMood = mood === 'endless' ? 'endless' : campMood;

    const addBaseProp = (idSuffix, dx, dy, kind, label, opts = {}) => {
      const obs = makeObstacle({
        id: `${arc.id}-camp-${idSuffix}`,
        x: cx + dx,
        y: cy + dy,
        kind,
        label,
        w: opts.w,
        h: opts.h,
        variant: opts.variant,
        blocksMovement: opts.blocksMovement ?? true,
        blocksProjectiles: opts.blocksProjectiles ?? (opts.blocksMovement ?? true),
        coverHeight: opts.coverHeight ?? 0.6,
        depthOffset: opts.depthOffset ?? 0,
        mood: opts.mood ?? baseMood,
      });
      obstacles.push(obs);
      if (obs.blocksMovement) {
        keepClear.push({
          x: obs.x,
          y: obs.y,
          r: Math.max(obs.w, obs.h) * 0.5 + 0.35,
        });
      }
      return obs;
    };

    const addBaseNpc = (roleId, dx, dy, facing = 'south') =>
      addServiceNpc(roleId, cx + dx, cy + dy, facing);

    const addWallRun = (prefix, axis, fixedCoord, coords, wallKind, label) => {
      const isHorizontal = axis === 'ew';
      const thickness = wallKind === 'palisade_wall' ? 1.0 : wallKind === 'fence' ? 0.45 : 1.1;
      const segLen = wallKind === 'fence' ? 2.0 : 2.2;
      const coverH = wallKind === 'fence' ? 0.55 : 1.0;
      const blockProj = wallKind !== 'fence';
      for (let i = 0; i < coords.length; i++) {
        const c = coords[i];
        addBaseProp(
          `${prefix}-${i}`,
          isHorizontal ? c : fixedCoord,
          isHorizontal ? fixedCoord : c,
          wallKind,
          label,
          {
            w: isHorizontal ? segLen : thickness,
            h: isHorizontal ? thickness : segLen,
            variant: isHorizontal ? 'ew' : 'ns',
            blocksMovement: true,
            blocksProjectiles: blockProj,
            coverHeight: coverH,
          },
        );
      }
    };

    const addGatehouse = (idSuffix, dx, dy, variant, label) => {
      const isEwPassage = variant === 'ew';
      addBaseProp(idSuffix, dx, dy, 'bastion_gate', label, {
        w: isEwPassage ? 2.2 : 4.4,
        h: isEwPassage ? 4.4 : 2.2,
        variant,
        blocksMovement: false,
        blocksProjectiles: false,
        coverHeight: 0,
        depthOffset: 0.65,
      });
    };

    if (baseMood === 'meadow') {
      // MAP 2 — Meadow Waystation: warm sunlit frontier trade post with lodge, covered forge, stall & rustic fences
      addBaseProp('lodge', -4.8, -4.6, 'outpost_hall', 'Meadow Waystation Lodge', { coverHeight: 1.0 });
      addBaseProp('tent', 4.8, -4.8, 'camp_tent', 'Scout Pavilion', { coverHeight: 1.0 });
      addBaseProp('smithy', 5.6, 0.2, 'smithy_shelter', 'Waystation Forge', { coverHeight: 1.0 });
      addBaseProp('stall', -5.6, 0.4, 'stall', 'Quartermaster Stall', { coverHeight: 0.85 });

      // North timber palisade framing wide 4.2m sunlit road entrance + rustic East/West flank fences
      addWallRun('n-pal-w', 'ew', -7.6, [-7.6, -5.4, -3.2], 'palisade_wall', 'Waystation Palisade');
      addWallRun('n-pal-e', 'ew', -7.6, [3.2, 5.4, 7.6], 'palisade_wall', 'Waystation Palisade');
      addWallRun('w-fence', 'ns', -8.6, [-6.2, -4.2, -2.2, 2.2, 4.2, 6.2], 'fence', 'Waystation Fence');
      addWallRun('e-fence', 'ns', 8.6, [-6.2, -4.2, -2.2, 2.2, 4.2, 6.2], 'fence', 'Waystation Fence');

      // Welcoming hearth, benches & road signage (keeping (0,0) and straight North lane clear)
      addBaseProp('fire', -0.4, 2.4, 'campfire', 'Waystation Hearth', { coverHeight: 0.4, blocksProjectiles: false });
      addBaseProp('bench-w', -2.4, 2.6, 'bench', 'Traveler Bench', { coverHeight: 0.35, blocksProjectiles: false });
      addBaseProp('bench-e', 1.4, 2.6, 'bench', 'Traveler Bench', { coverHeight: 0.35, blocksProjectiles: false });
      addBaseProp('banner-w', -1.8, -8.7, 'banner', 'Waystation Banner', { coverHeight: 0.4, blocksProjectiles: false });
      addBaseProp('banner-e', 1.8, -8.7, 'banner', 'Waystation Banner', { coverHeight: 0.4, blocksProjectiles: false });
      addBaseProp('lantern-w', -1.6, -6.5, 'lantern', 'Road Lantern', { coverHeight: 0.4, blocksProjectiles: false });
      addBaseProp('lantern-e', 1.6, -6.5, 'lantern', 'Road Lantern', { coverHeight: 0.4, blocksProjectiles: false });
      addBaseProp('signpost', 2.4, -3.6, 'signpost', 'Meadow Milepost', { coverHeight: 0.4, blocksProjectiles: false });
      addBaseProp('rack', -5.6, -1.6, 'weapon_rack', 'Militia Weapon Rack', { coverHeight: 0.6, blocksProjectiles: false });
      addBaseProp('dummy', 5.8, -2.6, 'training_dummy', 'Sparring Dummy', { coverHeight: 0.6, blocksProjectiles: false });
      addBaseProp('crates', 5.6, 4.4, 'crate_stack', 'Trade Crates', { coverHeight: 0.6, blocksProjectiles: false });
      addBaseProp('barrels', -4.8, 4.6, 'barrel_cluster', 'Cider Barrels', { coverHeight: 0.55, blocksProjectiles: false });

      // Walkable wildflower & berry bush border accents
      addBaseProp('flower-0', -9.4, -2.0, 'wildflower_patch', 'Meadow Wildflowers', { blocksMovement: false, blocksProjectiles: false, coverHeight: 0 });
      addBaseProp('flower-1', 9.4, -2.0, 'wildflower_patch', 'Meadow Wildflowers', { blocksMovement: false, blocksProjectiles: false, coverHeight: 0 });
      addBaseProp('bush-0', -9.6, -7.8, 'bush', 'Meadow Berry Bush', { blocksMovement: false, blocksProjectiles: false, coverHeight: 0 });
      addBaseProp('bush-1', 9.6, -7.8, 'bush', 'Meadow Berry Bush', { blocksMovement: false, blocksProjectiles: false, coverHeight: 0 });

      // Service NPCs & Station Props
      addBaseNpc('equipment_merchant', -3.2, 0.6, 'east');
      addBaseProp('supply-display', -5.6, 2.4, 'supply_display', 'Supply Display', { coverHeight: 0.7, blocksProjectiles: false });

      addBaseNpc('blacksmith', 2.8, 0.4, 'west');
      addBaseProp('anvil', 3.2, -1.5, 'anvil', 'Waystation Anvil', { coverHeight: 0.5, blocksProjectiles: false });
      addBaseProp('grindstone', 3.2, 2.2, 'grindstone', 'Waystation Grindstone', { coverHeight: 0.55, blocksProjectiles: false });

      addBaseNpc('consumable_merchant', 2.6, 4.4, 'west');
      addBaseProp('potion-table', 4.2, 4.8, 'potion_table', 'Apothecary Table', { coverHeight: 0.6, blocksProjectiles: false });
    } else if (baseMood === 'wilds') {
      // MAP 3 — Thicket Stockade: walled log ranger fort opening North & East toward the Whispering Wilds
      const R = 8.3;
      addGatehouse('gate-n', 0, -R, 'ns', 'North Stockade Gate');
      addGatehouse('gate-e', R, 0, 'ew', 'East Stockade Gate');

      addWallRun('wall-n-w', 'ew', -R, [-7.2, -5.5, -3.3], 'palisade_wall', 'Stockade Palisade');
      addWallRun('wall-n-e', 'ew', -R, [3.3, 5.5, 7.2], 'palisade_wall', 'Stockade Palisade');
      addWallRun('wall-e-n', 'ns', R, [-7.2, -5.5, -3.3], 'palisade_wall', 'Stockade Palisade');
      addWallRun('wall-e-s', 'ns', R, [3.3, 5.5, 7.2], 'palisade_wall', 'Stockade Palisade');
      addWallRun('wall-w', 'ns', -R, [-7.2, -5.5, -3.3, -1.1, 1.1, 3.3, 5.5, 7.2], 'palisade_wall', 'Stockade Palisade');
      addWallRun('wall-s', 'ew', R, [-7.2, -5.5, -3.3, -1.1, 1.1, 3.3, 5.5, 7.2], 'palisade_wall', 'Stockade Palisade');

      // Timber corner watchtowers guarding the perimeter
      addBaseProp('tower-nw', -8.5, -8.5, 'watchtower', 'Ranger Watchtower', { coverHeight: 1.0 });
      addBaseProp('tower-se', 8.5, 8.5, 'watchtower', 'Ranger Watchtower', { coverHeight: 1.0 });

      // Interior buildings
      addBaseProp('longhouse', -4.4, 4.4, 'outpost_hall', 'Ranger Longhouse', { coverHeight: 1.0 });
      addBaseProp('tent', -4.6, -4.6, 'camp_tent', 'Scout Tent', { coverHeight: 1.0 });
      addBaseProp('smithy', 4.4, 4.8, 'smithy_shelter', 'Stockade Field Forge', { coverHeight: 1.0 });

      // Courtyard hearth, lanterns, training & supplies
      addBaseProp('fire', -1.8, -0.6, 'campfire', 'Stockade Hearth', { coverHeight: 0.4, blocksProjectiles: false });
      addBaseProp('lantern-nw', -2.2, -6.2, 'lantern', 'Gate Lantern', { coverHeight: 0.4, blocksProjectiles: false });
      addBaseProp('lantern-ne', 2.2, -6.2, 'lantern', 'Gate Lantern', { coverHeight: 0.4, blocksProjectiles: false });
      addBaseProp('lantern-en', 6.2, -2.2, 'lantern', 'Gate Lantern', { coverHeight: 0.4, blocksProjectiles: false });
      addBaseProp('lantern-es', 6.2, 2.2, 'lantern', 'Gate Lantern', { coverHeight: 0.4, blocksProjectiles: false });
      addBaseProp('rack', -5.8, -1.2, 'weapon_rack', 'Ranger Weapon Rack', { coverHeight: 0.6, blocksProjectiles: false });
      addBaseProp('dummy', -1.2, 4.8, 'training_dummy', 'Archery Target', { coverHeight: 0.6, blocksProjectiles: false });
      addBaseProp('crates', -6.2, -2.6, 'crate_stack', 'Timber Supplies', { coverHeight: 0.6, blocksProjectiles: false });
      addBaseProp('barrels', 6.4, -5.8, 'barrel_cluster', 'Provision Casks', { coverHeight: 0.55, blocksProjectiles: false });
      addBaseProp('bush-0', -9.8, 9.6, 'bush', 'Wilds Fern Bush', { blocksMovement: false, blocksProjectiles: false, coverHeight: 0 });
      addBaseProp('bush-1', 9.8, -9.6, 'bush', 'Wilds Fern Bush', { blocksMovement: false, blocksProjectiles: false, coverHeight: 0 });

      // Service NPCs & Station Props
      addBaseNpc('equipment_merchant', -3.6, 1.2, 'east');
      addBaseProp('supply-display', -5.6, 0.8, 'supply_display', 'Quartermaster Table', { coverHeight: 0.7, blocksProjectiles: false });

      addBaseNpc('blacksmith', 3.2, 2.2, 'north');
      addBaseProp('anvil', 1.4, 4.2, 'anvil', 'Stockade Anvil', { coverHeight: 0.5, blocksProjectiles: false });
      addBaseProp('grindstone', 1.4, 5.6, 'grindstone', 'Stockade Grindstone', { coverHeight: 0.55, blocksProjectiles: false });

      addBaseNpc('consumable_merchant', 3.4, -3.6, 'west');
      addBaseProp('potion-table', 5.0, -4.4, 'potion_table', 'Herbalist Table', { coverHeight: 0.6, blocksProjectiles: false });
    } else if (baseMood === 'ruins') {
      // MAP 4 — Vanguard Stone Keep: full stone curtain walls, 3 watchtowers, walk-under East gatehouse & North sally-port
      const R = 8.8;
      addGatehouse('gate-e', R, 0, 'ew', 'Vanguard Keep Gatehouse');

      addWallRun('wall-e-n', 'ns', R, [-7.7, -5.5, -3.3], 'stone_wall', 'Keep Curtain Wall');
      addWallRun('wall-e-s', 'ns', R, [3.3, 5.5, 7.7], 'stone_wall', 'Keep Curtain Wall');
      addWallRun('wall-n-w', 'ew', -R, [-7.7, -5.5, -3.3], 'stone_wall', 'Keep Curtain Wall');
      addWallRun('wall-n-e', 'ew', -R, [3.3, 5.5, 7.7], 'stone_wall', 'Keep Curtain Wall');
      addWallRun('wall-w', 'ns', -R, [-7.7, -5.5, -3.3, -1.1, 1.1, 3.3, 5.5, 7.7], 'stone_wall', 'Keep Curtain Wall');
      addWallRun('wall-s', 'ew', R, [-7.7, -5.5, -3.3, -1.1, 1.1, 3.3, 5.5, 7.7], 'stone_wall', 'Keep Curtain Wall');

      // Three corner watchtowers (SE uses auto-corner stone bastion)
      addBaseProp('tower-nw', -9.0, -9.0, 'watchtower', 'Keep Watchtower', { coverHeight: 1.0 });
      addBaseProp('tower-sw', -9.0, 9.0, 'watchtower', 'Keep Watchtower', { coverHeight: 1.0 });
      addBaseProp('tower-ne', 9.0, -9.0, 'watchtower', 'Keep Watchtower', { coverHeight: 1.0 });

      // Interior keep structures
      addBaseProp('keep-hall', -4.8, -0.4, 'outpost_hall', 'Vanguard Command Hall', { coverHeight: 1.0 });
      addBaseProp('smithy', 4.8, -4.8, 'smithy_shelter', 'Garrison Forge', { coverHeight: 1.0 });
      addBaseProp('tent', -4.8, -5.2, 'camp_tent', 'Expedition Quarters', { coverHeight: 1.0 });
      addBaseProp('stall', 4.8, 5.4, 'stall', 'Quartermaster Bay', { coverHeight: 0.85 });

      // Braziers, royal banners & outer gate ruin markers
      addBaseProp('brazier-en', 6.4, -2.2, 'brazier', 'Keep Brazier', { coverHeight: 0.45, blocksProjectiles: false });
      addBaseProp('brazier-es', 6.4, 2.2, 'brazier', 'Keep Brazier', { coverHeight: 0.45, blocksProjectiles: false });
      addBaseProp('brazier-nw', -2.2, -6.6, 'brazier', 'Sally-Port Brazier', { coverHeight: 0.45, blocksProjectiles: false });
      addBaseProp('brazier-ne', 2.2, -6.6, 'brazier', 'Sally-Port Brazier', { coverHeight: 0.45, blocksProjectiles: false });
      addBaseProp('banner-n', -1.6, -2.2, 'royal_banner', 'Vanguard Banner', { coverHeight: 0.4, blocksProjectiles: false });
      addBaseProp('banner-s', -1.6, 2.0, 'royal_banner', 'Vanguard Banner', { coverHeight: 0.4, blocksProjectiles: false });
      addBaseProp('rack', 6.4, 3.4, 'weapon_rack', 'Garrison Armory Rack', { coverHeight: 0.6, blocksProjectiles: false });
      addBaseProp('crates', -6.2, 5.2, 'crate_stack', 'Expedition Crates', { coverHeight: 0.6, blocksProjectiles: false });
      addBaseProp('barrels', -6.2, 3.4, 'barrel_cluster', 'Water Casks', { coverHeight: 0.55, blocksProjectiles: false });
      addBaseProp('pillar-n', 11.4, -3.4, 'cracked_pillar', 'Ruined Waymarker', { coverHeight: 1.0 });
      addBaseProp('pillar-s', 11.4, 3.4, 'cracked_pillar', 'Ruined Waymarker', { coverHeight: 1.0 });

      // Service NPCs & Station Props
      addBaseNpc('blacksmith', 3.6, -2.4, 'south');
      addBaseProp('anvil', 2.0, -4.6, 'anvil', 'Garrison Anvil', { coverHeight: 0.5, blocksProjectiles: false });
      addBaseProp('grindstone', 2.0, -3.3, 'grindstone', 'Garrison Grindstone', { coverHeight: 0.55, blocksProjectiles: false });

      addBaseNpc('equipment_merchant', 3.2, 3.4, 'north');
      addBaseProp('supply-display', 2.2, 5.6, 'supply_display', 'Armory Counter', { coverHeight: 0.7, blocksProjectiles: false });

      addBaseNpc('consumable_merchant', -2.6, 4.2, 'east');
      addBaseProp('potion-table', -4.6, 5.4, 'potion_table', 'Expedition Apothecary', { coverHeight: 0.6, blocksProjectiles: false });
    } else if (baseMood === 'cavern') {
      // MAP 5 — Delver's Ironhold: subterranean slate-and-iron fortress opening North & West into the Hollow Caverns
      const R = 8.8;
      addGatehouse('gate-n', 0, -R, 'ns', 'Ironhold North Gate');
      addGatehouse('gate-w', -R, 0, 'ew', 'Ironhold West Gate');

      addWallRun('wall-n-w', 'ew', -R, [-7.7, -5.5, -3.3], 'stone_wall', 'Ironhold Rampart');
      addWallRun('wall-n-e', 'ew', -R, [3.3, 5.5, 7.7], 'stone_wall', 'Ironhold Rampart');
      addWallRun('wall-w-n', 'ns', -R, [-7.7, -5.5, -3.3], 'stone_wall', 'Ironhold Rampart');
      addWallRun('wall-w-s', 'ns', -R, [3.3, 5.5, 7.7], 'stone_wall', 'Ironhold Rampart');
      addWallRun('wall-e', 'ns', R, [-7.7, -5.5, -3.3, -1.1, 1.1, 3.3, 5.5, 7.7], 'stone_wall', 'Ironhold Rampart');
      addWallRun('wall-s', 'ew', R, [-7.7, -5.5, -3.3, -1.1, 1.1, 3.3, 5.5, 7.7], 'stone_wall', 'Ironhold Rampart');

      // Three iron-beacon corner watchtowers
      addBaseProp('tower-se', 9.0, 9.0, 'watchtower', 'Ironhold Beacon Tower', { coverHeight: 1.0 });
      addBaseProp('tower-sw', -9.0, 9.0, 'watchtower', 'Ironhold Beacon Tower', { coverHeight: 1.0 });
      addBaseProp('tower-ne', 9.0, -9.0, 'watchtower', 'Ironhold Beacon Tower', { coverHeight: 1.0 });

      // Interior stronghold structures
      addBaseProp('forgehouse', 4.4, 4.6, 'outpost_hall', 'Delver Forgehouse', { coverHeight: 1.0 });
      addBaseProp('smithy', 4.8, -4.6, 'smithy_shelter', 'Deep-Forge Pavilion', { coverHeight: 1.0 });
      addBaseProp('tent', -4.8, 5.0, 'camp_tent', 'Delver Supply Tent', { coverHeight: 1.0 });

      // Braziers, gear & cavern beacons
      addBaseProp('brazier-nw', -2.2, -6.4, 'brazier', 'Deep-Forge Brazier', { coverHeight: 0.45, blocksProjectiles: false });
      addBaseProp('brazier-ne', 2.2, -6.4, 'brazier', 'Deep-Forge Brazier', { coverHeight: 0.45, blocksProjectiles: false });
      addBaseProp('brazier-wn', -6.4, -2.2, 'brazier', 'Deep-Forge Brazier', { coverHeight: 0.45, blocksProjectiles: false });
      addBaseProp('brazier-ws', -6.4, 2.2, 'brazier', 'Deep-Forge Brazier', { coverHeight: 0.45, blocksProjectiles: false });
      addBaseProp('rack', 0.4, 5.8, 'weapon_rack', 'Delver Pick & Blade Rack', { coverHeight: 0.6, blocksProjectiles: false });
      addBaseProp('crates', -6.2, -3.4, 'crate_stack', 'Ore Crates', { coverHeight: 0.6, blocksProjectiles: false });
      addBaseProp('barrels', 6.2, 1.4, 'barrel_cluster', 'Oil Barrels', { coverHeight: 0.55, blocksProjectiles: false });
      addBaseProp('pillar-w', -3.4, -11.4, 'ash_pillar', 'Cavern Beacon Pillar', { coverHeight: 1.0 });
      addBaseProp('pillar-e', 3.4, -11.4, 'ash_pillar', 'Cavern Beacon Pillar', { coverHeight: 1.0 });
      addBaseProp('bush-0', -10.2, -9.8, 'bush', 'Glowing Cave Fungus', { blocksMovement: false, blocksProjectiles: false, coverHeight: 0 });
      addBaseProp('bush-1', 10.6, -5.0, 'bush', 'Glowing Cave Fungus', { blocksMovement: false, blocksProjectiles: false, coverHeight: 0 });

      // Service NPCs & Station Props
      addBaseNpc('blacksmith', 3.6, -2.0, 'west');
      addBaseProp('anvil', 5.4, -1.6, 'anvil', 'Ironhold Anvil', { coverHeight: 0.5, blocksProjectiles: false });
      addBaseProp('grindstone', 5.4, 0.0, 'grindstone', 'Ironhold Grindstone', { coverHeight: 0.55, blocksProjectiles: false });

      addBaseNpc('equipment_merchant', -2.8, 3.2, 'north');
      addBaseProp('supply-display', -2.2, 5.6, 'supply_display', 'Delver Gear Counter', { coverHeight: 0.7, blocksProjectiles: false });

      addBaseNpc('consumable_merchant', -4.0, -4.0, 'east');
      addBaseProp('potion-table', -5.6, -5.2, 'potion_table', 'Alchemical Bench', { coverHeight: 0.6, blocksProjectiles: false });
    } else if (baseMood === 'mire') {
      // MAP 6 — Plagueward Redoubt: raised timber-plank quarantine fort with ward totems, stilt wardhouse & East gate
      const R = 8.5;
      addGatehouse('gate-e', R, 0, 'ew', 'Plagueward Gate');

      addWallRun('wall-e-n', 'ns', R, [-7.4, -5.5, -3.3], 'palisade_wall', 'Quarantine Palisade');
      addWallRun('wall-e-s', 'ns', R, [3.3, 5.5, 7.4], 'palisade_wall', 'Quarantine Palisade');
      addWallRun('wall-n-w', 'ew', -R, [-7.4, -5.5, -3.3], 'palisade_wall', 'Quarantine Palisade');
      addWallRun('wall-n-e', 'ew', -R, [3.3, 5.5, 7.4], 'palisade_wall', 'Quarantine Palisade');
      addWallRun('wall-w', 'ns', -R, [-7.4, -5.5, -3.3, -1.1, 1.1, 3.3, 5.5, 7.4], 'palisade_wall', 'Quarantine Palisade');
      addWallRun('wall-s', 'ew', R, [-7.4, -5.5, -3.3, -1.1, 1.1, 3.3, 5.5, 7.4], 'palisade_wall', 'Quarantine Palisade');

      // Two mire watchtowers on the rear flank
      addBaseProp('tower-nw', -8.7, -8.7, 'watchtower', 'Plagueward Watchtower', { coverHeight: 1.0 });
      addBaseProp('tower-sw', -8.7, 8.7, 'watchtower', 'Plagueward Watchtower', { coverHeight: 1.0 });

      // Interior stilt-raised structures
      addBaseProp('wardhouse', -4.6, -4.4, 'outpost_hall', 'Alchemist Wardhouse', { coverHeight: 1.0 });
      addBaseProp('smithy', -4.6, 4.6, 'smithy_shelter', 'Redoubt Field Forge', { coverHeight: 1.0 });
      addBaseProp('tent', 4.6, -4.8, 'camp_tent', 'Plague-Scout Tent', { coverHeight: 1.0 });

      // Purifying braziers, ward totems & quarantine supplies
      addBaseProp('brazier-en', 6.2, -2.2, 'brazier', 'Purifying Brazier', { coverHeight: 0.45, blocksProjectiles: false });
      addBaseProp('brazier-es', 6.2, 2.2, 'brazier', 'Purifying Brazier', { coverHeight: 0.45, blocksProjectiles: false });
      addBaseProp('brazier-nw', -1.5, -6.8, 'brazier', 'Purifying Brazier', { coverHeight: 0.45, blocksProjectiles: false });
      addBaseProp('brazier-ne', 1.5, -6.8, 'brazier', 'Purifying Brazier', { coverHeight: 0.45, blocksProjectiles: false });
      addBaseProp('totem-n', 10.8, -3.4, 'mire_totem', 'Mire Ward Totem', { coverHeight: 0.85 });
      addBaseProp('totem-s', 10.8, 3.4, 'mire_totem', 'Mire Ward Totem', { coverHeight: 0.85 });
      addBaseProp('totem-se', 6.6, 6.4, 'mire_totem', 'Mire Ward Totem', { coverHeight: 0.85 });
      addBaseProp('urn-0', -6.2, -1.4, 'urn', 'Antidote Urn', { coverHeight: 0.45, blocksProjectiles: false });
      addBaseProp('urn-1', -6.2, 0.2, 'urn', 'Antidote Urn', { coverHeight: 0.45, blocksProjectiles: false });
      addBaseProp('crates', -6.2, 1.8, 'crate_stack', 'Quarantine Crates', { coverHeight: 0.6, blocksProjectiles: false });
      addBaseProp('rack', 2.2, 5.8, 'weapon_rack', 'Warden Weapon Rack', { coverHeight: 0.6, blocksProjectiles: false });
      addBaseProp('barrels', 6.5, 3.5, 'barrel_cluster', 'Tar Barrels', { coverHeight: 0.55, blocksProjectiles: false });

      // Service NPCs & Station Props
      addBaseNpc('consumable_merchant', -2.8, -1.2, 'east');
      addBaseProp('potion-table', -4.8, -0.8, 'potion_table', 'Plague-Cure Bench', { coverHeight: 0.6, blocksProjectiles: false });

      addBaseNpc('blacksmith', -2.4, 2.2, 'east');
      addBaseProp('anvil', -1.2, 4.4, 'anvil', 'Redoubt Anvil', { coverHeight: 0.5, blocksProjectiles: false });
      addBaseProp('grindstone', -1.2, 5.8, 'grindstone', 'Redoubt Grindstone', { coverHeight: 0.55, blocksProjectiles: false });

      addBaseNpc('equipment_merchant', 3.4, 3.6, 'north');
      addBaseProp('supply-display', 4.1, 5.5, 'supply_display', 'Warden Supply Counter', { coverHeight: 0.7, blocksProjectiles: false });
    } else {
      // MAP 7 — Obsidian War-Citadel ('hell') & Endless Rifts — Rift Vanguard Bastion ('endless')
      // Monumental 4-corner walled war-citadel facing North with East & West sally-ports
      const R = 9.2;
      const isEndless = baseMood === 'endless';
      const wallLabel = isEndless ? 'Rift Bastion Wall' : 'Obsidian Citadel Wall';
      const towerLabel = isEndless ? 'Rift Beacon Tower' : 'War-Citadel Beacon Tower';

      addGatehouse('gate-n', 0, -R, 'ns', isEndless ? 'Rift Vanguard Gate' : 'Obsidian War-Gate');

      addWallRun('wall-n-w', 'ew', -R, [-7.7, -5.5, -3.3], 'stone_wall', wallLabel);
      addWallRun('wall-n-e', 'ew', -R, [3.3, 5.5, 7.7], 'stone_wall', wallLabel);
      addWallRun('wall-s', 'ew', R, [-7.7, -5.5, -3.3, -1.1, 1.1, 3.3, 5.5, 7.7], 'stone_wall', wallLabel);
      addWallRun('wall-e-n', 'ns', R, [-7.7, -5.5, -3.3], 'stone_wall', wallLabel);
      addWallRun('wall-e-s', 'ns', R, [3.3, 5.5, 7.7], 'stone_wall', wallLabel);
      addWallRun('wall-w-n', 'ns', -R, [-7.7, -5.5, -3.3], 'stone_wall', wallLabel);
      addWallRun('wall-w-s', 'ns', -R, [3.3, 5.5, 7.7], 'stone_wall', wallLabel);

      // Four corner beacon watchtowers
      addBaseProp('tower-nw', -9.2, -9.2, 'watchtower', towerLabel, { coverHeight: 1.0 });
      addBaseProp('tower-ne', 9.2, -9.2, 'watchtower', towerLabel, { coverHeight: 1.0 });
      addBaseProp('tower-sw', -9.2, 9.2, 'watchtower', towerLabel, { coverHeight: 1.0 });
      addBaseProp('tower-se', 9.2, 9.2, 'watchtower', towerLabel, { coverHeight: 1.0 });

      // Monumental interior structures
      addBaseProp('citadel-keep', 0.0, 5.2, 'outpost_hall', isEndless ? 'Vanguard Rift Keep' : 'War-Citadel Keep', { coverHeight: 1.0 });
      addBaseProp('smithy', 5.2, -4.8, 'smithy_shelter', isEndless ? 'Riftforge Pavilion' : 'Hellforge Pavilion', { coverHeight: 1.0 });
      addBaseProp('armory-stall', -5.2, -5.0, 'stall', 'War-Armory Bay', { coverHeight: 0.85 });

      // War-avenue braziers, outer infernal threshold pillars & garrison props
      addBaseProp('brazier-nw', -2.2, -6.6, 'brazier', 'War-Gate Brazier', { coverHeight: 0.45, blocksProjectiles: false });
      addBaseProp('brazier-ne', 2.2, -6.6, 'brazier', 'War-Gate Brazier', { coverHeight: 0.45, blocksProjectiles: false });
      addBaseProp('brazier-sw', -3.2, 2.8, 'brazier', 'Keep Brazier', { coverHeight: 0.45, blocksProjectiles: false });
      addBaseProp('brazier-se', 3.2, 2.8, 'brazier', 'Keep Brazier', { coverHeight: 0.45, blocksProjectiles: false });
      addBaseProp('rack', -6.8, -3.6, 'weapon_rack', 'Siege Weapon Rack', { coverHeight: 0.6, blocksProjectiles: false });
      addBaseProp('crates', 6.6, 3.6, 'crate_stack', 'Siege Munitions', { coverHeight: 0.6, blocksProjectiles: false });
      addBaseProp('barrels', -5.6, 5.2, 'barrel_cluster', 'Alchemical Casks', { coverHeight: 0.55, blocksProjectiles: false });
      addBaseProp('pillar-w', -3.4, -11.6, 'infernal_pillar', isEndless ? 'Rift Threshold Pillar' : 'Infernal Threshold', { coverHeight: 1.0 });
      addBaseProp('pillar-e', 3.4, -11.6, 'infernal_pillar', isEndless ? 'Rift Threshold Pillar' : 'Infernal Threshold', { coverHeight: 1.0 });
      if (isEndless) {
        addBaseProp('banner-sw', -5.2, 6.8, 'royal_banner', 'Vanguard Rift Banner', { coverHeight: 0.4, blocksProjectiles: false });
        addBaseProp('banner-se', -6.8, 6.8, 'royal_banner', 'Vanguard Rift Banner', { coverHeight: 0.4, blocksProjectiles: false });
      } else {
        addBaseProp('cage-w', -5.2, 6.8, 'bone_cage', 'Trophy Cage', { coverHeight: 0.7, blocksProjectiles: false });
        addBaseProp('cage-e', -6.8, 6.8, 'bone_cage', 'Trophy Cage', { coverHeight: 0.7, blocksProjectiles: false });
      }

      // Service NPCs & Station Props
      addBaseNpc('equipment_merchant', -3.0, -2.6, 'east');
      addBaseProp('supply-display', -4.6, -3.2, 'supply_display', 'War-Armory Counter', { coverHeight: 0.7, blocksProjectiles: false });

      addBaseNpc('blacksmith', 3.8, -2.4, 'west');
      addBaseProp('anvil', 5.6, -2.2, 'anvil', 'War-Citadel Anvil', { coverHeight: 0.5, blocksProjectiles: false });
      addBaseProp('grindstone', 6.8, -2.2, 'grindstone', 'War-Citadel Grindstone', { coverHeight: 0.55, blocksProjectiles: false });

      addBaseNpc('consumable_merchant', 4.4, 3.6, 'west');
      addBaseProp('potion-table', 5.8, 5.2, 'potion_table', 'Elixir Station', { coverHeight: 0.6, blocksProjectiles: false });
    }

    // Unique Biome Landmark Arrangements (2-3 intentional, non-blocking-lane landmarks)
    let landmarkIdx = 0;
    const addLandmarkProp = (x, y, kind, label, opts = {}) => {
      const metrics = PROP_WORLD_METRICS[kind] || { w: 1.6, h: 1.6 };
      const clearR = Math.max(metrics.w, metrics.h) * 0.5 + HERO_RADIUS_M;
      const isWalkUnder = opts.isWalkUnder === true;
      const isWalkable = opts.blocksMovement === false;

      if (!isWalkUnder && !isClearOfAnchors(x, y, clearR, keepClear, 0.8)) {
        return false;
      }
      if (isWalkUnder && !isClearOfAnchors(x, y, 1.0, [{ x: safeZone.x, y: safeZone.y, r: safeZone.radius }], 0.4)) {
        return false;
      }

      const obs = makeObstacle({
        id: `${arc.id}-landmark-${landmarkIdx++}`,
        x,
        y,
        kind,
        label,
        blocksMovement: opts.blocksMovement ?? true,
        blocksProjectiles: opts.blocksProjectiles ?? !isWalkable,
        coverHeight: opts.coverHeight ?? (isWalkable ? 0 : 1.0),
        depthOffset: opts.depthOffset ?? 0,
        mood,
      });
      obstacles.push(obs);
      if (!isWalkable) {
        keepClear.push({ x: obs.x, y: obs.y, r: clearR });
      }
      return true;
    };

    if (campMood === 'meadow') {
      // 1. Sunlit glade ring
      addLandmarkProp(-5.5, -4.5, 'shrine', 'Sunlit Glade Shrine');
      addLandmarkProp(-7.8, -6.2, 'meadow_tree', 'Meadow Oak');
      addLandmarkProp(-3.5, -6.8, 'meadow_tree', 'Meadow Blossom Tree');
      addLandmarkProp(-5.5, -2.5, 'wildflower_patch', 'Glade Wildflowers', {
        blocksMovement: false,
        blocksProjectiles: false,
        coverHeight: 0,
      });
      addLandmarkProp(-7.2, -3.4, 'bush', 'Glade Berry Bush', {
        blocksMovement: false,
        blocksProjectiles: false,
        coverHeight: 0,
      });
      // 2. Eastern grove
      addLandmarkProp(6.2, -5.0, 'meadow_tree', 'Sunlit Grove Tree');
      addLandmarkProp(4.4, -4.2, 'wildflower_patch', 'Grove Wildflowers', {
        blocksMovement: false,
        blocksProjectiles: false,
        coverHeight: 0,
      });
      addLandmarkProp(7.2, -3.3, 'bush', 'Grove Berry Bush', {
        blocksMovement: false,
        blocksProjectiles: false,
        coverHeight: 0,
      });
      // 3. Southern-flank glade
      addLandmarkProp(6.5, 4.5, 'meadow_tree', 'Pastoral Tree');
      addLandmarkProp(4.8, 5.2, 'wildflower_patch', 'Pastoral Wildflowers', {
        blocksMovement: false,
        blocksProjectiles: false,
        coverHeight: 0,
      });
      addLandmarkProp(5.6, 3.0, 'bush', 'Pastoral Berry Bush', {
        blocksMovement: false,
        blocksProjectiles: false,
        coverHeight: 0,
      });
    } else if (campMood === 'wilds') {
      // 1. Overgrown thicket grove
      addLandmarkProp(-5.8, -5.2, 'thicket_tree', 'Ancient Thicket');
      addLandmarkProp(-8.0, -3.5, 'thicket_tree', 'Ancient Thicket');
      addLandmarkProp(-5.6, -3.2, 'bee_hive', 'Wild Bee Hive', { coverHeight: 0.7 });
      addLandmarkProp(-3.8, -5.8, 'mossy_log', 'Mossy Log', { coverHeight: 0.5 });
      addLandmarkProp(-6.8, -2.4, 'bush', 'Thicket Fern Bush', {
        blocksMovement: false,
        blocksProjectiles: false,
        coverHeight: 0,
      });
      // 2. Eastern hollow
      addLandmarkProp(6.2, -5.4, 'thicket_tree', 'Thicket Canopy');
      addLandmarkProp(4.4, -4.5, 'bee_hive', 'Hollow Hive', { coverHeight: 0.7 });
      addLandmarkProp(6.8, -3.2, 'bush', 'Hollow Fern Bush', {
        blocksMovement: false,
        blocksProjectiles: false,
        coverHeight: 0,
      });
      // 3. Fallen timber landmark
      addLandmarkProp(6.0, 5.0, 'mossy_log', 'Fallen Timber', { coverHeight: 0.5 });
      addLandmarkProp(7.8, 3.6, 'thicket_tree', 'Overgrown Tree');
      addLandmarkProp(5.2, 3.2, 'bush', 'Bramble Fern Bush', {
        blocksMovement: false,
        blocksProjectiles: false,
        coverHeight: 0,
      });
    } else if (campMood === 'ruins') {
      // 1. Walk-under ruin arch framing central causeway + flanking pillars
      addLandmarkProp(0, -3.5, 'ruin_arch', 'Sunken Causeway Arch', {
        isWalkUnder: true,
        blocksMovement: false,
        blocksProjectiles: false,
        coverHeight: 0,
        depthOffset: 0.65,
      });
      addLandmarkProp(-2.8, -3.5, 'cracked_pillar', 'Causeway Pillar');
      addLandmarkProp(2.8, -3.5, 'cracked_pillar', 'Causeway Pillar');
      addLandmarkProp(-4.2, -2.6, 'bush', 'Causeway Ivy Bush', {
        blocksMovement: false,
        blocksProjectiles: false,
        coverHeight: 0,
      });
      // 2. Northeastern obelisk plaza
      addLandmarkProp(5.8, -5.5, 'sunken_obelisk', 'Sunken Obelisk');
      addLandmarkProp(4.0, -7.2, 'cracked_pillar', 'Ruined Pillar');
      addLandmarkProp(7.5, -3.8, 'cracked_pillar', 'Ruined Pillar');
      addLandmarkProp(5.0, -3.8, 'bush', 'Plaza Ivy Bush', {
        blocksMovement: false,
        blocksProjectiles: false,
        coverHeight: 0,
      });
      // 3. Southeastern ruin landmark
      addLandmarkProp(5.5, 5.8, 'sunken_obelisk', 'Weathered Obelisk');
      addLandmarkProp(3.8, 4.4, 'cracked_pillar', 'Weathered Pillar');
      addLandmarkProp(6.8, 4.2, 'bush', 'Ruin Undergrowth', {
        blocksMovement: false,
        blocksProjectiles: false,
        coverHeight: 0,
      });
    } else if (campMood === 'cavern') {
      // 1. Walk-under cavern arch + ash pillar choke framing + glowing fungus pockets
      addLandmarkProp(0, -3.5, 'cavern_arch', 'Hollow Cavern Arch', {
        isWalkUnder: true,
        blocksMovement: false,
        blocksProjectiles: false,
        coverHeight: 0,
        depthOffset: 0.65,
      });
      addLandmarkProp(-3.2, -3.5, 'ash_pillar', 'Choke Ash Pillar');
      addLandmarkProp(3.2, -3.5, 'ash_pillar', 'Choke Ash Pillar');
      addLandmarkProp(-4.6, -2.5, 'bush', 'Glowing Cave Fungus', {
        blocksMovement: false,
        blocksProjectiles: false,
        coverHeight: 0,
      });
      // 2. Western cavern formation
      addLandmarkProp(-6.2, -5.0, 'jagged_crag', 'Jagged Crag');
      addLandmarkProp(-4.2, -6.5, 'ash_pillar', 'Ash Pillar');
      addLandmarkProp(-5.6, -3.6, 'bush', 'Bioluminescent Fungus', {
        blocksMovement: false,
        blocksProjectiles: false,
        coverHeight: 0,
      });
      // 3. Eastern cavern formation
      addLandmarkProp(6.2, -5.2, 'jagged_crag', 'Jagged Crag');
      addLandmarkProp(4.5, -6.8, 'ash_pillar', 'Ash Pillar');
      addLandmarkProp(5.6, -3.8, 'bush', 'Bioluminescent Fungus', {
        blocksMovement: false,
        blocksProjectiles: false,
        coverHeight: 0,
      });
    } else if (campMood === 'mire') {
      // 1. Mire totem ritual ring
      addLandmarkProp(-5.5, -4.2, 'mire_totem', 'Ritual Mire Totem');
      addLandmarkProp(-7.5, -6.2, 'mire_totem', 'Ritual Mire Totem');
      addLandmarkProp(-3.5, -6.2, 'mire_totem', 'Ritual Mire Totem');
      addLandmarkProp(-5.5, -6.0, 'corrupted_growth', 'Blighted Growth');
      // 2. Twisted grove
      addLandmarkProp(6.0, -5.2, 'twisted_tree', 'Twisted Bog Tree');
      addLandmarkProp(7.8, -3.4, 'twisted_tree', 'Twisted Bog Tree');
      addLandmarkProp(4.6, -4.6, 'corrupted_growth', 'Festering Growth');
      // 3. Southern bog ward
      addLandmarkProp(5.8, 5.5, 'mire_totem', 'Bog Ward Totem');
      addLandmarkProp(7.6, 4.2, 'twisted_tree', 'Twisted Bog Tree');
    } else {
      // hell: Walk-under obsidian arch + infernal pillar & brazier colonnade + hell_altar
      addLandmarkProp(0, -4.2, 'obsidian_arch', 'Obsidian Sanctum Arch', {
        isWalkUnder: true,
        blocksMovement: false,
        blocksProjectiles: false,
        coverHeight: 0,
        depthOffset: 0.65,
      });
      addLandmarkProp(-3.4, -4.2, 'infernal_pillar', 'Colonnade Pillar');
      addLandmarkProp(3.4, -4.2, 'infernal_pillar', 'Colonnade Pillar');
      addLandmarkProp(-3.4, -1.6, 'brazier', 'Colonnade Brazier', { coverHeight: 0.4 });
      addLandmarkProp(3.4, -1.6, 'brazier', 'Colonnade Brazier', { coverHeight: 0.4 });
      // 2. Hell Altar sanctuary
      addLandmarkProp(6.8, -6.8, 'hell_altar', 'Hellforge Altar');
      addLandmarkProp(10.5, -6.8, 'brazier', 'Altar Brazier', { coverHeight: 0.4 });
      addLandmarkProp(6.8, -10.5, 'brazier', 'Altar Brazier', { coverHeight: 0.4 });
      // 3. Western infernal shrine
      addLandmarkProp(-6.8, -6.8, 'infernal_pillar', 'Infernal Obelisk');
      addLandmarkProp(-9.4, -5.4, 'brazier', 'Sanctum Brazier', { coverHeight: 0.4 });
    }
  }

  // 3. Candidate Boss Spots & 1 Distinct Boss Anchor (skipped in sanctuary / Map 1)
  const candidateBossSpots = [];
  let bossAnchor = null;
  const hasBoss =
    arc.id !== 'prontera_hub' &&
    safeZone.type !== 'sanctuary' &&
    Boolean(arc.bossArchetypeId) &&
    Number(arc.candidateBossSpots ?? 0) > 0;

  if (hasBoss) {
    const spotCount = Math.max(2, Number(arc.candidateBossSpots ?? 3));
    const minBossSafeDist = Math.max(safeZone.radius + 16, Math.min(halfW, halfH) * 0.65);

    for (let i = 0; i < spotCount; i++) {
      const pt =
        pickClearPoint(rng, halfW, halfH, 2.4, 1.6, keepClear, {
          safeZone,
          minSafeDist: minBossSafeDist,
          avoidCorridors: true,
          minMargin: 1.0,
          terrainLayout,
          minTerrainClearance: 6.5,
          attempts: 96,
        }) ||
        pickClearPoint(rng, halfW, halfH, 2.0, 1.3, keepClear, {
          safeZone,
          minSafeDist: Math.max(safeZone.radius + 14, minBossSafeDist * 0.72),
          minMargin: 0.6,
          terrainLayout,
          minTerrainClearance: 5.0,
          attempts: 96,
        });

      if (pt) {
        candidateBossSpots.push({
          id: `boss-spot-${i}`,
          x: pt.x,
          y: pt.y,
          radius: 1.8,
          label: `Boss Spot ${i + 1}`,
          isAnchor: false,
        });
        keepClear.push({ x: pt.x, y: pt.y, r: 1.9 });
      }
    }

    if (candidateBossSpots.length === 0) {
      // Pick the walkable terrain region farthest from safeZone
      let bestR = null;
      let bestD = -1;
      for (const r of terrainLayout.regions || []) {
        if (r.tag === 'camp' || r.tag === 'exit') continue;
        const d = Math.hypot(r.x - safeZone.x, r.y - safeZone.y);
        if (d > bestD) {
          bestD = d;
          bestR = r;
        }
      }
      const fallbackRawX = bestR ? bestR.x : (safeZone.x > 0 ? -(halfW - 3.2) : halfW - 3.2);
      const fallbackRawY = bestR ? bestR.y : (safeZone.y > 0 ? -(halfH - 3.2) : halfH - 3.2);
      const resolved = resolveTerrainWallCollision(terrainLayout, fallbackRawX, fallbackRawY, 5.0);
      candidateBossSpots.push({
        id: 'boss-spot-0',
        x: Number(resolved.x.toFixed(2)),
        y: Number(resolved.y.toFixed(2)),
        radius: 1.8,
        label: 'Boss Spot 1',
        isAnchor: false,
      });
    }

    const anchorIdx = rng.int(0, candidateBossSpots.length - 1);
    candidateBossSpots[anchorIdx].isAnchor = true;
    const chosenSpot = candidateBossSpots[anchorIdx];

    bossAnchor = {
      id: `boss-anchor-${arc.id}`,
      x: chosenSpot.x,
      y: chosenSpot.y,
      radius: chosenSpot.radius,
      label: `${arc.name} Boss Altar`,
      bossArchetypeId: arc.bossArchetypeId || 'boss_monarch',
      spriteKey: 'boss_altar_distinct',
    };

    obstacles.push(
      makeObstacle({
        id: `obs-${bossAnchor.id}`,
        x: bossAnchor.x,
        y: bossAnchor.y,
        kind: 'shrine',
        label: bossAnchor.label,
        blocksMovement: false,
        blocksProjectiles: false,
        coverHeight: 0,
        mood,
        spriteKey: 'boss_altar_distinct',
      })
    );
  }

  // 4 & 5. Outer-world dens/spawnPoints and dense procedural props/destructibles
  // are deferred to chunkGen.js (16x16m deterministic chunk streaming).
  const denExclusionRadius =
    arc.id === 'prontera_hub'
      ? (arc.denExclusionRadius ?? 17.5)
      : (arc.denExclusionRadius ?? safeZone.radius + 2.5);

  // 6. SecretZone Pockets (distributed across the expanded map)
  const propTable = getBiomePropTable(mood, arc.secondaryMood, arc.primaryMood);
  const secretCount = rng.int(2, 4);
  const rewardKinds = ['loot_rare', 'heal_full', 'xp_burst', 'shrine_buff'];

  for (let i = 0; i < secretCount; i++) {
    const useLinked = i % 2 === 1;
    const pt = pickClearPoint(rng, halfW, halfH, 2.5, 1.4, keepClear, {
      safeZone,
      minSafeDist: safeZone.radius + 4.0,
      avoidCorridors: true,
      corridorHalfWidth: arc.id === 'prontera_hub' ? 2.4 : 2.0,
      minMargin: 0.8,
      terrainLayout,
      minTerrainClearance: 4.2,
      attempts: 96,
    });
    if (!pt) continue;

    if (useLinked) {
      const kind = rng.pick(propTable.destructible) || 'crate';
      const obsId = `secret-cache-${arc.id}-${i}`;
      const isWalkablePatch = kind === 'wildflower_patch' || kind === 'bush';
      const cacheKind = isWalkablePatch ? 'crate' : kind;
      obstacles.push(
        makeObstacle({
          id: obsId,
          x: pt.x,
          y: pt.y,
          kind: cacheKind,
          label: 'Sealed Cache Container',
          blocksMovement: true,
          blocksProjectiles: true,
          destructibleHp: Math.round(35 * arc.powerBudget),
          coverHeight: 0.6,
          mood,
        })
      );
      keepClear.push({ x: pt.x, y: pt.y, r: 1.5 });
      secretZones.push({
        id: `secret-${arc.id}-${i}`,
        x: pt.x,
        y: pt.y,
        w: 2.1,
        h: 2.1,
        label: 'Sealed Cache',
        hint: 'Break the nearby container to unseal a hidden cache.',
        rewardKind: rng.pick(rewardKinds) || 'loot_rare',
        discovered: false,
        triggerType: 'destroy_linked',
        linkedObstacleId: obsId,
      });
    } else {
      keepClear.push({ x: pt.x, y: pt.y, r: 1.5 });
      secretZones.push({
        id: `secret-${arc.id}-${i}`,
        x: pt.x,
        y: pt.y,
        w: 2.2,
        h: 2.2,
        label: 'Hidden Alcove',
        hint: 'A faint shimmer lingers near the outer stones...',
        rewardKind: rng.pick(rewardKinds) || 'shrine_buff',
        discovered: false,
        triggerType: 'enter',
        linkedObstacleId: null,
      });
    }
  }

  const windingPaths = generateWindingPaths(
    arc,
    { safeZone, bossAnchor, edgeExits, secretZones, terrainLayout, halfW, halfH },
    rng
  );

  for (let p = 0; p < windingPaths.length; p++) {
    const path = windingPaths[p];
    const pts = path.points || [];
    for (let i = 0; i < pts.length; i++) {
      keepClear.push({
        x: pts[i].x,
        y: pts[i].y,
        r: Number((path.halfWidth + path.clearanceMargin).toFixed(2)),
      });
    }
  }

  return {
    id: arc.id,
    ringIndex: arc.ringIndex ?? arc.mapIndex,
    mapIndex: arc.mapIndex,
    name: arc.name,
    subtitle: arc.subtitle,
    mood: arc.mood,
    isEndless: Boolean(arc.isEndless),
    primaryMood: arc.primaryMood || null,
    secondaryMood: arc.secondaryMood || null,
    archetypePool: arc.archetypePool ? [...arc.archetypePool] : undefined,
    corruptedPool: arc.corruptedPool ? [...arc.corruptedPool] : undefined,
    edgeOverlapPool: arc.edgeOverlapPool ? [...arc.edgeOverlapPool] : undefined,
    arenaSize,
    halfW,
    halfH,
    defaultSpawn,
    safeZone,
    entryCamp,
    wavesEnabled: arc.wavesEnabled,
    powerBudget: arc.powerBudget,
    tierMultiplier: arc.tierMultiplier,
    safeCoreRadius: arc.safeCoreRadius,
    denExclusionRadius,
    seed: numericSeed,
    palette: { ...arc.palette },
    baseObstacles: obstacles.slice(),
    obstacles,
    spawnPoints,
    secretZones,
    edgeExits,
    windingPaths,
    terrainLayout,
    terrainTheme: terrainLayout.theme,
    dens,
    candidateBossSpots,
    bossAnchor,
    npcs,
    keepClear,
  };
}

/**
 * Generates a 34x34m instanced Elite Den chamber for an overworld den.
 * Pure deterministic layout — zero DOM/browser globals.
 */
export function buildDenInstanceZone({ den, parentZone, seed = 1 } = {}) {
  const numericSeed = hashSeed(`den:${den?.id || 'den'}:${parentZone?.id || 'zone'}:${seed}`);
  const rng = createRng(numericSeed);

  const isSecretPigDen = Boolean(den?.isSecretPigDen) || rng.next() < 0.14;
  const rawParentMood = parentZone?.mood === 'endless'
    ? (parentZone?.primaryMood || 'meadow')
    : (parentZone?.mood || 'meadow');
  const normalizedParentMood = rawParentMood === 'caverns' ? 'cavern' : rawParentMood;
  const mood = isSecretPigDen ? 'meadow' : normalizedParentMood;
  const primaryMood = isSecretPigDen ? null : (parentZone?.primaryMood || null);
  const secondaryMood = isSecretPigDen ? null : (parentZone?.secondaryMood || null);

  const pool = isSecretPigDen
    ? ['pig_belted', 'pig_spotted', 'pig_sprout', 'pig_teacup']
    : Array.isArray(den?.lineagePool) && den.lineagePool.length > 0
      ? [...den.lineagePool]
      : Array.isArray(parentZone?.archetypePool) && parentZone.archetypePool.length > 0
        ? [...parentZone.archetypePool]
        : ['slime', 'hopper'];

  // Secret Pig Pasture keeps its wide open 144x144m meadow pasture for 50 pig herds
  if (isSecretPigDen) {
    const halfW = 72;
    const halfH = 72;
    const arenaSize = halfW * 2;
    const obstacles = [];
    let obsIdx = 0;
    const wallBound = halfW - 1.6;
    const step = 4.6;
    for (let x = -wallBound; x <= wallBound + 0.01; x += step) {
      obstacles.push(makeObstacle({ id: `den-wall-n-${obsIdx++}`, x, y: -wallBound, kind: 'rock', label: 'Pasture Wall', mood }));
      if (Math.abs(x) > 3.6) {
        obstacles.push(makeObstacle({ id: `den-wall-s-${obsIdx++}`, x, y: wallBound, kind: 'rock', label: 'Pasture Wall', mood }));
      }
    }
    for (let y = -(wallBound - step); y <= wallBound - step + 0.01; y += step) {
      obstacles.push(makeObstacle({ id: `den-wall-w-${obsIdx++}`, x: -wallBound, y, kind: 'rock', label: 'Pasture Wall', mood }));
      obstacles.push(makeObstacle({ id: `den-wall-e-${obsIdx++}`, x: wallBound, y, kind: 'rock', label: 'Pasture Wall', mood }));
    }
    const defaultSpawn = { x: 0, y: Number((halfH - 4.5).toFixed(2)) };
    const propSpan = wallBound - 4.2;
    const interiorKinds = ['crate', 'barrel', 'urn', 'rock'];
    const interiorCount = rng.int(26, 36);
    for (let i = 0; i < interiorCount; i++) {
      for (let attempt = 0; attempt < 12; attempt++) {
        const ix = Number(rng.range(-propSpan, propSpan).toFixed(2));
        const iy = Number(rng.range(-propSpan, propSpan - 4.0).toFixed(2));
        if (Math.hypot(ix - defaultSpawn.x, iy - defaultSpawn.y) < 6.0) continue;
        if (Math.hypot(ix, iy) < 3.0) continue;
        const kind = rng.pick(interiorKinds) || 'crate';
        const isDestructible = kind === 'crate' || kind === 'barrel' || kind === 'urn';
        obstacles.push(
          makeObstacle({
            id: `den-prop-${i}`,
            x: ix,
            y: iy,
            kind,
            label: kind.replace(/_/g, ' '),
            mood,
            destructibleHp: isDestructible ? Math.round(24 * (parentZone?.powerBudget || 1)) : 0,
          })
        );
        break;
      }
    }
    const edgeExits = [
      {
        id: 'exit-den-return',
        x: 0,
        y: Number((halfH - 1.4).toFixed(2)),
        w: 3.6,
        h: 1.8,
        direction: 'S',
        isDenReturn: true,
        targetZoneId: parentZone?.id || 'prontera_hub',
        targetSpawn: { x: den?.x ?? 0, y: (den?.y ?? 0) + 2.2 },
        label: `Exit Den: ${parentZone?.name || 'Overworld'}`,
        mood,
      },
    ];
    return {
      id: `den_instance:${den?.id || 'den'}`,
      ringIndex: parentZone?.ringIndex ?? parentZone?.mapIndex ?? 1,
      mapIndex: parentZone?.mapIndex ?? 1,
      name: 'Secret Pig Pasture',
      subtitle: 'Hidden Level · Transforming Swine & Pentagram Packs',
      mood,
      primaryMood,
      secondaryMood,
      isEndless: Boolean(parentZone?.isEndless),
      isDenInstance: true,
      isSecretPigDen: true,
      denId: den?.id || 'den',
      parentZoneId: parentZone?.id || 'prontera_hub',
      parentZoneSeed: parentZone?.seed ?? seed,
      archetypePool: pool,
      corruptedPool: [...pool],
      edgeOverlapPool: [],
      corruptedVariantCount: [2, 4],
      arenaSize,
      halfW,
      halfH,
      defaultSpawn,
      safeZone: null,
      entryCamp: null,
      wavesEnabled: false,
      powerBudget: Number((((parentZone?.powerBudget || 1) * 1.35)).toFixed(3)),
      tierMultiplier: parentZone?.tierMultiplier ?? 1,
      safeCoreRadius: 0,
      denExclusionRadius: 0,
      seed: numericSeed,
      palette: parentZone?.palette ? { ...parentZone.palette } : {},
      baseObstacles: obstacles.slice(),
      obstacles,
      spawnPoints: [],
      secretZones: [],
      edgeExits,
      windingPaths: [],
      dens: [],
      baseDens: [],
      candidateBossSpots: [],
      bossAnchor: null,
      npcs: [],
      keepClear: [{ x: 0, y: 12.8, r: 3.4 }, { x: 0, y: 15.6, r: 3.4 }],
    };
  }

  // --- Regular Monster Dens: Winding Subterranean Biome-Relative Underground Caves ---
  const caveMeta = getBiomeCaveMeta(mood);
  const caveLayout = buildWindingCaveLayout(numericSeed, mood);
  const halfW = caveLayout.halfW;
  const halfH = caveLayout.halfH;
  const arenaSize = halfW * 2;
  const entry = caveLayout.entryChamber;
  const apex = caveLayout.apexChamber;

  // Player spawns near the south end of the entry chamber; return portal sits behind them
  const exitX = Number(entry.x.toFixed(2));
  const exitY = Number((entry.y + Math.max(3.2, entry.r - 3.0)).toFixed(2));
  const defaultSpawn = {
    x: Number(entry.x.toFixed(2)),
    y: Number((entry.y + Math.max(0.6, entry.r - 5.6)).toFixed(2)),
  };

  const obstacles = [];
  let obsIdx = 0;

  const isSpotClearOfProps = (x, y, minGap = 2.4) => {
    if (Math.hypot(x - defaultSpawn.x, y - defaultSpawn.y) < 3.6) return false;
    if (Math.hypot(x - exitX, y - exitY) < 3.2) return false;
    for (let i = 0; i < obstacles.length; i++) {
      const o = obstacles[i];
      if (Math.hypot(x - o.x, y - o.y) < minGap) return false;
    }
    return true;
  };

  // Biome-relative cave prop tables
  const biomeWallProps = {
    meadow: ['jagged_crag', 'rock', 'rock'],
    wilds: ['jagged_crag', 'mossy_log', 'corrupted_growth'],
    ruins: ['cracked_pillar', 'sunken_obelisk', 'jagged_crag'],
    cavern: ['jagged_crag', 'ash_pillar', 'jagged_crag'],
    mire: ['mire_totem', 'corrupted_growth', 'jagged_crag'],
    hell: ['infernal_pillar', 'jagged_crag', 'infernal_pillar'],
  };
  const biomeDestructibles = {
    meadow: ['crate', 'barrel', 'urn'],
    wilds: ['crate', 'barrel', 'urn'],
    ruins: ['urn', 'urn', 'crate'],
    cavern: ['urn', 'crate', 'barrel'],
    mire: ['barrel', 'urn', 'crate'],
    hell: ['urn', 'crate'],
  };
  const wallKinds = biomeWallProps[mood] || biomeWallProps.meadow;
  const destructKinds = biomeDestructibles[mood] || biomeDestructibles.meadow;
  const brazierMood = mood === 'ruins' ? 'ruins' : 'cavern';

  // 1. Place flickering subterranean braziers flanking the entry portal & lighting every chamber
  const entryBrazierOffsets = [
    { x: exitX - 2.6, y: exitY - 1.1 },
    { x: exitX + 2.6, y: exitY - 1.1 },
  ];
  for (const bp of entryBrazierOffsets) {
    if (sampleCaveSignedDist(caveLayout, bp.x, bp.y) <= -1.0) {
      obstacles.push(
        makeObstacle({
          id: `cave-brazier-${obsIdx++}`,
          x: bp.x,
          y: bp.y,
          kind: 'brazier',
          label: 'Cave Brazier',
          mood: brazierMood,
        })
      );
    }
  }

  // Light each non-entry chamber with 1-2 braziers tucked toward the rock wall rim
  for (let ci = 0; ci < caveLayout.chambers.length; ci++) {
    const ch = caveLayout.chambers[ci];
    if (ch.isEntry) continue;
    const brazCount = ch.isApex ? 3 : 1;
    for (let b = 0; b < brazCount; b++) {
      const ang = (b / brazCount) * Math.PI * 2 + rng.range(0.2, 1.4);
      const dist = ch.r - rng.range(2.2, 3.1);
      const bx = ch.x + Math.cos(ang) * dist;
      const by = ch.y + Math.sin(ang) * dist;
      if (sampleCaveSignedDist(caveLayout, bx, by) <= -1.1 && isSpotClearOfProps(bx, by, 2.5)) {
        obstacles.push(
          makeObstacle({
            id: `cave-brazier-${obsIdx++}`,
            x: bx,
            y: by,
            kind: 'brazier',
            label: 'Cave Brazier',
            mood: brazierMood,
          })
        );
      }
    }
  }

  // 2. Scatter walkable bioluminescent cave fungi along wall rims (meadow, wilds, cavern, mire)
  if (mood !== 'hell') {
    const fungusTarget = mood === 'wilds' || mood === 'cavern' || mood === 'mire' ? 28 : 16;
    for (let f = 0; f < fungusTarget; f++) {
      for (let attempt = 0; attempt < 16; attempt++) {
        const ch = rng.pick(caveLayout.chambers);
        const ang = rng.range(0, Math.PI * 2);
        const dist = ch.r - rng.range(0.8, 2.6);
        const fx = ch.x + Math.cos(ang) * dist;
        const fy = ch.y + Math.sin(ang) * dist;
        const sd = sampleCaveSignedDist(caveLayout, fx, fy);
        if (sd > -0.55 || sd < -2.6) continue;
        if (!isSpotClearOfProps(fx, fy, 1.9)) continue;
        obstacles.push(
          makeObstacle({
            id: `cave-fungus-${obsIdx++}`,
            x: fx,
            y: fy,
            kind: 'bush',
            label: 'Glowing Cave Fungus',
            mood: 'cavern',
            blocksMovement: false,
            blocksProjectiles: false,
            coverHeight: 0,
          })
        );
        break;
      }
    }
  }

  // 3. Place biome-themed subterranean rock formations / pillars tucked near wall edges (never blocking passages!)
  const wallFormationCount = rng.int(16, 22);
  for (let i = 0; i < wallFormationCount; i++) {
    for (let attempt = 0; attempt < 18; attempt++) {
      const ch = rng.pick(caveLayout.chambers);
      const ang = rng.range(0, Math.PI * 2);
      const dist = ch.r - rng.range(1.4, 2.8);
      const rx = ch.x + Math.cos(ang) * dist;
      const ry = ch.y + Math.sin(ang) * dist;
      const sd = sampleCaveSignedDist(caveLayout, rx, ry);
      if (sd > -1.1 || sd < -2.9) continue;
      if (!isSpotClearOfProps(rx, ry, 3.4)) continue;
      const kind = rng.pick(wallKinds) || 'jagged_crag';
      obstacles.push(
        makeObstacle({
          id: `cave-rock-${obsIdx++}`,
          x: rx,
          y: ry,
          kind,
          label: kind.replace(/_/g, ' '),
          mood: kind === 'jagged_crag' || kind === 'ash_pillar' ? 'cavern' : mood,
        })
      );
      break;
    }
  }

  // 4. Scatter destructible supply caches (crates, barrels, urns) in alcoves & along tunnel bends
  const destructCount = rng.int(16, 24);
  for (let i = 0; i < destructCount; i++) {
    for (let attempt = 0; attempt < 16; attempt++) {
      const useTunnel = rng.chance(0.45) && caveLayout.tunnels.length > 0;
      let dx;
      let dy;
      if (useTunnel) {
        const seg = rng.pick(caveLayout.tunnels);
        const t = rng.range(0.2, 0.8);
        const sdx = seg.bx - seg.ax;
        const sdy = seg.by - seg.ay;
        const len = Math.max(1, Math.hypot(sdx, sdy));
        const nx = -sdy / len;
        const ny = sdx / len;
        const side = rng.chance(0.5) ? 1 : -1;
        dx = seg.ax + sdx * t + nx * side * rng.range(2.0, seg.r - 1.5);
        dy = seg.ay + sdy * t + ny * side * rng.range(2.0, seg.r - 1.5);
      } else {
        const ch = rng.pick(caveLayout.chambers);
        const ang = rng.range(0, Math.PI * 2);
        const rad = rng.range(2.0, Math.max(2.4, ch.r - 1.8));
        dx = ch.x + Math.cos(ang) * rad;
        dy = ch.y + Math.sin(ang) * rad;
      }
      const sd = sampleCaveSignedDist(caveLayout, dx, dy);
      if (sd > -1.35) continue;
      if (!isSpotClearOfProps(dx, dy, 2.2)) continue;
      const kind = rng.pick(destructKinds) || 'urn';
      obstacles.push(
        makeObstacle({
          id: `cave-cache-${obsIdx++}`,
          x: dx,
          y: dy,
          kind,
          label: kind.replace(/_/g, ' '),
          mood,
          destructibleHp: Math.round(24 * (parentZone?.powerBudget || 1)),
        })
      );
      break;
    }
  }

  // 5. Return portal back to overworld at the south end of Entry Cavern
  const edgeExits = [
    {
      id: 'exit-den-return',
      x: exitX,
      y: exitY,
      w: 3.4,
      h: 1.8,
      direction: 'S',
      isDenReturn: true,
      targetZoneId: parentZone?.id || 'prontera_hub',
      targetSpawn: { x: den?.x ?? 0, y: (den?.y ?? 0) + 2.2 },
      label: `Ascend to ${parentZone?.name || 'Overworld'}`,
      mood,
    },
  ];

  // 6. Populate chambers & winding tunnels with dense Elite Den packs (~11-13 packs, ~60-75 mobs)
  const packSpecs = [];
  for (let ci = 0; ci < caveLayout.chambers.length; ci++) {
    const ch = caveLayout.chambers[ci];
    if (ch.isEntry) continue;
    if (ch.isApex) {
      packSpecs.push({
        x: Number(ch.x.toFixed(1)),
        y: Number(ch.y.toFixed(1)),
        count: 7,
        isApexPack: true,
        guaranteeSpecialCount: 2,
        label: ch.label || 'Apex Den Pack',
      });
      // Flanking guard pack inside the big apex chamber
      const gx = ch.x + rng.range(-3.2, 3.2);
      const gy = ch.y + rng.range(2.6, 4.2);
      if (sampleCaveSignedDist(caveLayout, gx, gy) <= -2.2) {
        packSpecs.push({
          x: Number(gx.toFixed(1)),
          y: Number(gy.toFixed(1)),
          count: 5,
          isApexPack: false,
          guaranteeSpecialCount: 2,
          label: 'Apex Guard Pack',
        });
      }
    } else {
      packSpecs.push({
        x: Number(ch.x.toFixed(1)),
        y: Number(ch.y.toFixed(1)),
        count: ch.isAlcove ? 6 : 5,
        isApexPack: false,
        guaranteeSpecialCount: ch.isAlcove ? 2 : 1,
        label: ch.label || 'Cavern Pack',
      });
    }
  }

  // Add ambush packs along winding tunnel midpoints (well separated from existing packs and entry spawn)
  const tunnelIndices = [];
  for (let ti = 0; ti < caveLayout.tunnels.length; ti++) tunnelIndices.push(ti);
  for (let i = tunnelIndices.length - 1; i > 0; i--) {
    const j = rng.int(0, i);
    const tmp = tunnelIndices[i];
    tunnelIndices[i] = tunnelIndices[j];
    tunnelIndices[j] = tmp;
  }
  const targetPackCount = (parentZone?.ringIndex ?? parentZone?.mapIndex ?? 1) >= 3 ? 12 : 10;
  for (let k = 0; k < tunnelIndices.length && packSpecs.length < targetPackCount; k++) {
    const seg = caveLayout.tunnels[tunnelIndices[k]];
    const mx = (seg.ax + seg.bx) * 0.5;
    const my = (seg.ay + seg.by) * 0.5;
    if (Math.hypot(mx - defaultSpawn.x, my - defaultSpawn.y) < 12.5) continue;
    if (sampleCaveSignedDist(caveLayout, mx, my) > -2.3) continue;
    let tooClose = false;
    for (let p = 0; p < packSpecs.length; p++) {
      if (Math.hypot(mx - packSpecs[p].x, my - packSpecs[p].y) < 9.5) {
        tooClose = true;
        break;
      }
    }
    if (tooClose) continue;
    packSpecs.push({
      x: Number(mx.toFixed(1)),
      y: Number(my.toFixed(1)),
      count: 5,
      isApexPack: false,
      guaranteeSpecialCount: 1,
      label: 'Tunnel Ambush Pack',
    });
  }

  const spawnPoints = packSpecs.map((spec, idx) => ({
    id: `den-sp-${den?.id || 'den'}-${idx}`,
    x: spec.x,
    y: spec.y,
    radius: 2.0,
    enemyIds: pool,
    lineagePool: pool,
    count: spec.count,
    respawnSec: 999999,
    label: spec.label,
    mood,
    isDen: true,
    isDenPack: true,
    isApexPack: spec.isApexPack,
    guaranteeSpecialCount: spec.guaranteeSpecialCount,
    denId: den?.id || 'den',
    _timer: 0,
    _activeIds: new Set(),
  }));

  const denDisplayName = den?.label
    ? `${den.label} · ${caveMeta.suffix}`
    : `${parentZone?.name || 'Biome'} ${caveMeta.suffix}`;

  return {
    id: `den_instance:${den?.id || 'den'}`,
    ringIndex: parentZone?.ringIndex ?? parentZone?.mapIndex ?? 1,
    mapIndex: parentZone?.mapIndex ?? 1,
    name: denDisplayName,
    subtitle: caveMeta.subtitle,
    mood,
    primaryMood,
    secondaryMood,
    isEndless: Boolean(parentZone?.isEndless),
    isDenInstance: true,
    isSecretPigDen: false,
    caveTheme: caveMeta.caveTheme,
    caveLayout,
    denId: den?.id || 'den',
    parentZoneId: parentZone?.id || 'prontera_hub',
    parentZoneSeed: parentZone?.seed ?? seed,
    archetypePool: pool,
    corruptedPool: parentZone?.corruptedPool ? [...parentZone.corruptedPool] : [...pool],
    edgeOverlapPool: parentZone?.edgeOverlapPool ? [...parentZone.edgeOverlapPool] : [],
    corruptedVariantCount: [2, 4],
    arenaSize,
    halfW,
    halfH,
    defaultSpawn,
    safeZone: null,
    entryCamp: null,
    wavesEnabled: false,
    powerBudget: Number((((parentZone?.powerBudget || 1) * 1.35)).toFixed(3)),
    tierMultiplier: parentZone?.tierMultiplier ?? 1,
    safeCoreRadius: 0,
    denExclusionRadius: 0,
    seed: numericSeed,
    palette: {
      ...(parentZone?.palette || {}),
      bg: '#05060a',
    },
    baseObstacles: obstacles.slice(),
    obstacles,
    spawnPoints,
    secretZones: [],
    edgeExits,
    windingPaths: [],
    dens: [],
    baseDens: [],
    candidateBossSpots: [],
    bossAnchor: null,
    npcs: [],
    keepClear: [
      { x: defaultSpawn.x, y: defaultSpawn.y, r: 3.8 },
      { x: exitX, y: exitY, r: 3.4 },
    ],
  };
}
