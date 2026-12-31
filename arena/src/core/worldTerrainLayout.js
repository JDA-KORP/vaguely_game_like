/**
 * Organic Overworld Terrain Layout Generator & SDF Physics Helpers
 *
 * Pure deterministic layout & signed-distance math — zero DOM/browser globals.
 * Replaces plain square overworld arenas with biome-authentic organic geographies:
 *   - hub     (Prontera Plaza):   Fortified octagonal/cruciform citadel plateau
 *   - meadow  (Sunlit Meadows):   Winding pastoral valley & highland bluffs
 *   - wilds   (Whispering Wilds): Ancient forest ravine & bifurcating canopy trails
 *   - ruins   (Sunken Ruins):     Terraced temple courtyards & sunken aqueduct causeways
 *   - cavern  (Hollow Caverns):   Grand subterranean multi-chamber crystal-basalt cavern
 *   - mire    (Festering Mire):   Sunken bog archipelago & raised mud-bank causeways
 *   - hell    (Hellforge Depths): Obsidian volcanic caldera & bridged lava chasms
 *   - endless (Outer Ring 8+):    Procedural biome-matched organic rift realms
 */

import { createRng, hashSeed } from './prng.js';

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function smoothMin(a, b, k = 5.0) {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}

function smoothMax(a, b, k = 3.2) {
  return -smoothMin(-a, -b, k);
}

function distToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-6) return Math.hypot(px - ax, py - ay);
  const t = clamp(((px - ax) * dx + (py - ay) * dy) / lenSq, 0, 1);
  const cx = ax + dx * t;
  const cy = ay + dy * t;
  return Math.hypot(px - cx, py - cy);
}

/**
 * Signed distance to a rotated ellipse (approximated in meters).
 */
function distToEllipse(px, py, e) {
  const dx = px - e.x;
  const dy = py - e.y;
  const lx = dx * e.cos + dy * e.sin;
  const ly = -dx * e.sin + dy * e.cos;
  const nx = lx / e.rx;
  const ny = ly / e.ry;
  const norm = Math.hypot(nx, ny);
  // Scale by average radius for stable meter-unit SDF gradient
  return (norm - 1) * e.avgR;
}

/**
 * Smooth organic shoreline / cliff-face perturbation bounded within [-amp, +amp]m.
 */
function sampleTerrainEdgeNoise(x, y, phase, amp = 2.4) {
  if (amp <= 0.01) return 0;
  const raw =
    Math.sin(x * 0.115 + y * 0.085 + phase) * 0.52 +
    Math.cos(x * 0.075 - y * 0.135 + phase * 1.61) * 0.34 +
    Math.sin(x * 0.24 + y * 0.21 + phase * 2.37) * 0.14;
  return raw * amp;
}

/**
 * Adds a curved polyline of capsule corridors bowing organically between two points.
 */
function addOrganicCorridor(corridors, ax, ay, bx, by, radius, bendAmt, steps = 4) {
  const dx = bx - ax;
  const dy = by - ay;
  const len = Math.max(1, Math.hypot(dx, dy));
  const nx = -dy / len;
  const ny = dx / len;
  const mx = (ax + bx) * 0.5 + nx * bendAmt;
  const my = (ay + by) * 0.5 + ny * bendAmt;

  let prevX = ax;
  let prevY = ay;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const inv = 1 - t;
    const px = inv * inv * ax + 2 * inv * t * mx + t * t * bx;
    const py = inv * inv * ay + 2 * inv * t * my + t * t * by;
    const r = Number(radius.toFixed(2));
    corridors.push({
      ax: Number(prevX.toFixed(2)),
      ay: Number(prevY.toFixed(2)),
      bx: Number(px.toFixed(2)),
      by: Number(py.toFixed(2)),
      r,
      minX: Math.min(prevX, px) - r,
      maxX: Math.max(prevX, px) + r,
      minY: Math.min(prevY, py) - r,
      maxY: Math.max(prevY, py) + r,
    });
    prevX = px;
    prevY = py;
  }
}

function makeRegion(x, y, r, tag = 'glade') {
  const rx = Number(x.toFixed(2));
  const ry = Number(y.toFixed(2));
  const rr = Number(r.toFixed(2));
  return {
    x: rx,
    y: ry,
    r: rr,
    tag,
    minX: rx - rr,
    maxX: rx + rr,
    minY: ry - rr,
    maxY: ry + rr,
  };
}

function makeVoid(x, y, rx, ry, rot = 0) {
  const cos = Math.cos(rot);
  const sin = Math.sin(rot);
  const maxR = Math.max(rx, ry);
  return {
    x: Number(x.toFixed(2)),
    y: Number(y.toFixed(2)),
    rx: Number(rx.toFixed(2)),
    ry: Number(ry.toFixed(2)),
    avgR: Number(((rx + ry) * 0.5).toFixed(2)),
    cos: Number(cos.toFixed(4)),
    sin: Number(sin.toFixed(4)),
    maxR: Number(maxR.toFixed(2)),
    minX: x - maxR,
    maxX: x + maxR,
    minY: y - maxR,
    maxY: y + maxR,
  };
}

/**
 * Checks whether an interior impassable feature (bluff / lava lake / bog pit)
 * safely clears all protected points (camp, exits, region centers, corridor midpoints).
 */
function isVoidSafe(vx, vy, vMaxR, protectedPts, corridors) {
  for (let i = 0; i < protectedPts.length; i++) {
    const p = protectedPts[i];
    const req = vMaxR + (p.r || 12) + 5.0;
    if (Math.hypot(vx - p.x, vy - p.y) < req) return false;
  }
  for (let i = 0; i < corridors.length; i++) {
    const c = corridors[i];
    const d = distToSegment(vx, vy, c.ax, c.ay, c.bx, c.by);
    if (d < vMaxR + c.r + 3.5) return false;
  }
  return true;
}

/**
 * Pre-filters a terrainLayout to only primitives overlapping [minX-pad, maxX+pad] x [minY-pad, maxY+pad].
 * Accelerates chunk ground baking while preserving the exact SDF within the chunk.
 */
export function filterTerrainLayoutForBounds(layout, minX, maxX, minY, maxY, pad = 12) {
  if (!layout) return null;
  const x0 = minX - pad;
  const x1 = maxX + pad;
  const y0 = minY - pad;
  const y1 = maxY + pad;

  const regions = [];
  for (let i = 0; i < layout.regions.length; i++) {
    const r = layout.regions[i];
    if (r.maxX >= x0 && r.minX <= x1 && r.maxY >= y0 && r.minY <= y1) {
      regions.push(r);
    }
  }

  const corridors = [];
  for (let i = 0; i < layout.corridors.length; i++) {
    const c = layout.corridors[i];
    if (c.maxX >= x0 && c.minX <= x1 && c.maxY >= y0 && c.minY <= y1) {
      corridors.push(c);
    }
  }

  const voids = [];
  for (let i = 0; i < layout.voids.length; i++) {
    const v = layout.voids[i];
    if (v.maxX >= x0 && v.minX <= x1 && v.maxY >= y0 && v.minY <= y1) {
      voids.push(v);
    }
  }

  return {
    ...layout,
    regions,
    corridors,
    voids,
    _isEmpty: regions.length === 0 && corridors.length === 0,
  };
}

/**
 * Evaluates the continuous Signed Distance Field (SDF) of an overworld map.
 *   sd < 0  => walkable terrain (-sd meters inward from cliff/shoreline)
 *   sd == 0 => exact cliff edge / shoreline / wall boundary
 *   sd > 0  => impassable cliff / cavern wall / toxic bog / molten lava / moat ravine
 */
export function sampleTerrainSignedDist(layout, x, y) {
  if (!layout) return -999;
  if (layout._isEmpty) return 999;

  const regions = layout.regions;
  const corridors = layout.corridors;
  const voids = layout.voids;
  const kUnion = layout.smoothK ?? 5.5;
  let d = 9999;

  for (let i = 0; i < regions.length; i++) {
    const r = regions[i];
    const rd = Math.hypot(x - r.x, y - r.y) - r.r;
    d = i === 0 ? rd : smoothMin(d, rd, kUnion);
  }

  for (let i = 0; i < corridors.length; i++) {
    const c = corridors[i];
    const cd = distToSegment(x, y, c.ax, c.ay, c.bx, c.by) - c.r;
    d = d === 9999 ? cd : smoothMin(d, cd, kUnion * 0.85);
  }

  for (let i = 0; i < voids.length; i++) {
    const v = voids[i];
    const vd = distToEllipse(x, y, v);
    d = smoothMax(d, -vd, 3.4);
  }

  const noise = sampleTerrainEdgeNoise(x, y, layout.noisePhase || 0, layout.noiseAmp ?? 2.2);
  const rawSd = d + noise;

  // Keep terrain cleanly inside the outer chunk bounds while allowing edge exits (halfW - 1.1)
  const maxX = (layout.halfW || 112) - 0.5;
  const maxY = (layout.halfH || 112) - 0.5;
  const boundSd = Math.max(Math.abs(x) - maxX, Math.abs(y) - maxY);
  return Math.max(rawSd, boundSd);
}

/**
 * Returns true if a circle of `radius` at (x, y) penetrates an impassable terrain boundary.
 */
export function pointHitsTerrainWall(layout, x, y, radius = 0.25) {
  if (!layout) return false;
  return sampleTerrainSignedDist(layout, x, y) > -radius;
}

/**
 * Finds the nearest guaranteed-walkable interior point on the region/corridor skeleton.
 */
export function findNearestTerrainInteriorPoint(layout, x, y) {
  if (!layout) return { x, y };
  let bestX = layout.safeAnchor?.x ?? 0;
  let bestY = layout.safeAnchor?.y ?? 0;
  let bestDistSq = Infinity;

  const regions = layout.regions || [];
  for (let i = 0; i < regions.length; i++) {
    const r = regions[i];
    const dx = x - r.x;
    const dy = y - r.y;
    const dSq = dx * dx + dy * dy;
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      bestX = r.x;
      bestY = r.y;
    }
  }

  const corridors = layout.corridors || [];
  for (let i = 0; i < corridors.length; i++) {
    const c = corridors[i];
    const abx = c.bx - c.ax;
    const aby = c.by - c.ay;
    const lenSq = abx * abx + aby * aby;
    const t = lenSq > 1e-6 ? clamp(((x - c.ax) * abx + (y - c.ay) * aby) / lenSq, 0, 1) : 0;
    const cx = c.ax + abx * t;
    const cy = c.ay + aby * t;
    const dx = x - cx;
    const dy = y - cy;
    const dSq = dx * dx + dy * dy;
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      bestX = cx;
      bestY = cy;
    }
  }

  return { x: bestX, y: bestY };
}

/**
 * Smoothly slides an entity circle of `radius` out of impassable cliffs, walls, or chasms
 * along the analytical SDF gradient, with a binary-search safety net for teleports/dashes.
 */
export function resolveTerrainWallCollision(layout, x, y, radius = 0.4) {
  if (!layout) return { x, y, hit: false };
  let rx = x;
  let ry = y;
  let sd = sampleTerrainSignedDist(layout, rx, ry);
  if (sd <= -radius) {
    return { x: rx, y: ry, hit: false };
  }

  const eps = 0.22;
  for (let iter = 0; iter < 4; iter++) {
    if (sd <= -radius) break;
    const gx =
      sampleTerrainSignedDist(layout, rx + eps, ry) -
      sampleTerrainSignedDist(layout, rx - eps, ry);
    const gy =
      sampleTerrainSignedDist(layout, rx, ry + eps) -
      sampleTerrainSignedDist(layout, rx, ry - eps);
    const gLen = Math.hypot(gx, gy);
    if (gLen > 1e-5) {
      const push = sd + radius + 0.04;
      rx -= (gx / gLen) * push;
      ry -= (gy / gLen) * push;
    } else {
      break;
    }
    sd = sampleTerrainSignedDist(layout, rx, ry);
  }

  if (sd > -radius * 0.5) {
    const inner = findNearestTerrainInteriorPoint(layout, rx, ry);
    const dx = rx - inner.x;
    const dy = ry - inner.y;
    const d = Math.hypot(dx, dy);
    if (d > 0.05) {
      let lo = 0;
      let hi = 1;
      for (let s = 0; s < 6; s++) {
        const mid = (lo + hi) * 0.5;
        const mx = inner.x + dx * mid;
        const my = inner.y + dy * mid;
        if (sampleTerrainSignedDist(layout, mx, my) <= -radius) lo = mid;
        else hi = mid;
      }
      rx = inner.x + dx * lo;
      ry = inner.y + dy * lo;
    } else {
      rx = inner.x;
      ry = inner.y;
    }
  }

  return { x: rx, y: ry, hit: true };
}

/**
 * Resolves the effective visual biome theme for an overworld zone's cliffs & borders.
 */
export function resolveOverworldTerrainTheme(mood, primaryMood = null) {
  const raw = mood === 'endless' ? (primaryMood || 'hell') : mood;
  if (raw === 'caverns') return 'cavern';
  if (['hub', 'meadow', 'wilds', 'ruins', 'cavern', 'mire', 'hell'].includes(raw)) {
    return raw;
  }
  return 'meadow';
}

/**
 * Connects a node to the closest existing region center with a curved organic corridor.
 */
function connectToNearestRegion(regions, corridors, tx, ty, radius, rng, bendScale = 12) {
  let best = regions[0];
  let bestD = Infinity;
  for (let i = 0; i < regions.length; i++) {
    const r = regions[i];
    const d = Math.hypot(tx - r.x, ty - r.y);
    if (d > 1.5 && d < bestD) {
      bestD = d;
      best = r;
    }
  }
  if (!best) return;
  const bend = (rng.chance(0.5) ? 1 : -1) * Math.min(bendScale, bestD * 0.22);
  addOrganicCorridor(corridors, best.x, best.y, tx, ty, radius, bend, bestD > 55 ? 5 : 4);
}

/**
 * Builds a deterministic, biome-authentic organic overworld terrain SDF for any non-den map.
 */
export function buildOverworldTerrainLayout({
  arc,
  seed = 1,
  halfW = 112,
  halfH = 112,
  defaultSpawn = { x: 0, y: 0 },
  safeZone = null,
  edgeExits = [],
} = {}) {
  const zoneId = arc?.id || 'sunlit_meadows';
  const mood = arc?.mood || 'meadow';
  const primaryMood = arc?.primaryMood || null;
  const theme = resolveOverworldTerrainTheme(mood, primaryMood);
  const rng = createRng(hashSeed(`overworld-terrain:${zoneId}:${theme}:${seed}`));
  const noisePhase = Number(rng.range(0, Math.PI * 2).toFixed(4));

  const regions = [];
  const corridors = [];
  const voids = [];
  const protectedPts = [];

  const safeAnchor = {
    x: Number((safeZone?.x ?? defaultSpawn?.x ?? 0).toFixed(2)),
    y: Number((safeZone?.y ?? defaultSpawn?.y ?? 0).toFixed(2)),
  };
  protectedPts.push({ x: safeAnchor.x, y: safeAnchor.y, r: Math.max(14, (safeZone?.radius || 7) + 8) });
  if (defaultSpawn) {
    protectedPts.push({ x: defaultSpawn.x, y: defaultSpawn.y, r: 12 });
  }
  for (let i = 0; i < edgeExits.length; i++) {
    const ex = edgeExits[i];
    protectedPts.push({ x: ex.x, y: ex.y, r: 15 });
  }

  // Edge style: 'cliff' (raised surrounding rock/forest walls) vs 'dropoff' (elevated plateau/islands over chasm/moat/bog/lava)
  const edgeStyle =
    theme === 'hub' || theme === 'ruins' || theme === 'mire' || theme === 'hell'
      ? 'dropoff'
      : 'cliff';

  let archetype = 'highland_valley';
  let smoothK = 6.0;
  let noiseAmp = 2.4;

  // --- MAP 1: PRONTERA PLAZA (Fortified Cruciform / Octagonal Citadel Bastion) ---
  if (zoneId === 'prontera_hub' || theme === 'hub') {
    archetype = 'citadel_bastion';
    smoothK = 4.2;
    noiseAmp = 1.05;

    // Grand octagonal citadel core preserving 100% of plaza, cathedral, market & training yard
    regions.push(makeRegion(0, 0, Math.min(halfW, halfH) * 0.62, 'sanctuary'));

    // Four terraced inner bastion quarters (creates recessed castle-town silhouette at outer diagonals)
    const qOff = Math.min(halfW, halfH) * 0.42;
    const qRad = Math.min(halfW, halfH) * 0.28;
    regions.push(makeRegion(-qOff, -qOff, qRad, 'bastion'));
    regions.push(makeRegion(qOff, -qOff, qRad, 'bastion'));
    regions.push(makeRegion(-qOff, qOff, qRad, 'bastion'));
    regions.push(makeRegion(qOff, qOff, qRad, 'bastion'));

    // Wide royal cardinal boulevard wings extending cleanly to N/E/S/W gates
    const wingR = Math.max(15, Math.min(halfW, halfH) * 0.22);
    addOrganicCorridor(corridors, 0, -(halfH - 2), 0, halfH - 2, wingR, 0, 2);
    addOrganicCorridor(corridors, -(halfW - 2), 0, halfW - 2, 0, wingR, 0, 2);

    // Gatehouse courtyards at each exit
    for (let i = 0; i < edgeExits.length; i++) {
      const ex = edgeExits[i];
      regions.push(makeRegion(ex.x, ex.y, 16, 'exit'));
    }

    return {
      archetype,
      theme,
      edgeStyle,
      seed,
      halfW,
      halfH,
      smoothK,
      noisePhase,
      noiseAmp,
      safeAnchor,
      regions,
      corridors,
      voids,
    };
  }

  // --- OUTER MAPS (Maps 2-7 & Endless 8+) ---
  const mapRadius = Math.min(halfW, halfH);
  const clampX = (v, pad = 18) => clamp(v, -(halfW - pad), halfW - pad);
  const clampY = (v, pad = 18) => clamp(v, -(halfH - pad), halfH - pad);

  // Determine macro-geography archetype by biome (Endless chooses varied shapes per seed)
  if (mood === 'endless') {
    if (theme === 'cavern') {
      archetype = 'grand_cavern';
    } else {
      archetype = rng.pick([
        'highland_valley',
        'forest_ravine',
        'sunken_citadel',
        'bog_archipelago',
        'volcanic_caldera',
      ]);
    }
  } else if (theme === 'meadow') {
    archetype = 'highland_valley';
  } else if (theme === 'wilds') {
    archetype = 'forest_ravine';
  } else if (theme === 'ruins') {
    archetype = 'sunken_citadel';
  } else if (theme === 'cavern') {
    archetype = 'grand_cavern';
  } else if (theme === 'mire') {
    archetype = 'bog_archipelago';
  } else {
    archetype = 'volcanic_caldera';
  }

  const primaryExit = edgeExits[0] || { x: -safeAnchor.x * 0.85, y: -safeAnchor.y * 0.85 };
  const dirX = primaryExit.x - safeAnchor.x;
  const dirY = primaryExit.y - safeAnchor.y;
  const spanLen = Math.max(40, Math.hypot(dirX, dirY));
  const fwdX = dirX / spanLen;
  const fwdY = dirY / spanLen;
  const perpX = -fwdY;
  const perpY = fwdX;
  const flip = rng.chance(0.5) ? 1 : -1;

  if (archetype === 'highland_valley') {
    // Sweeping pastoral S-valley with wide sunlit glades, side hollows & hillside rock bluffs
    smoothK = 7.2;
    noiseAmp = 2.6;
    const baseR = mapRadius * 0.25;

    const rStart = makeRegion(safeAnchor.x, safeAnchor.y, Math.max(26, baseR * 1.05), 'camp');
    const rEnd = makeRegion(primaryExit.x, primaryExit.y, Math.max(22, baseR * 0.9), 'exit');

    const p1 = {
      x: clampX(safeAnchor.x + fwdX * spanLen * 0.28 + perpX * mapRadius * 0.30 * flip + rng.range(-6, 6), 24),
      y: clampY(safeAnchor.y + fwdY * spanLen * 0.28 + perpY * mapRadius * 0.30 * flip + rng.range(-6, 6), 24),
    };
    const p2 = {
      x: clampX(safeAnchor.x + fwdX * spanLen * 0.52 - perpX * mapRadius * 0.14 * flip + rng.range(-6, 6), 24),
      y: clampY(safeAnchor.y + fwdY * spanLen * 0.52 - perpY * mapRadius * 0.14 * flip + rng.range(-6, 6), 24),
    };
    const p3 = {
      x: clampX(safeAnchor.x + fwdX * spanLen * 0.76 - perpX * mapRadius * 0.28 * flip + rng.range(-6, 6), 24),
      y: clampY(safeAnchor.y + fwdY * spanLen * 0.76 - perpY * mapRadius * 0.28 * flip + rng.range(-6, 6), 24),
    };
    // Opposite flank pastoral meadows (creates broad explorable valley loop)
    const pFlankA = {
      x: clampX(safeAnchor.x + fwdX * spanLen * 0.30 - perpX * mapRadius * 0.42 * flip + rng.range(-6, 6), 24),
      y: clampY(safeAnchor.y + fwdY * spanLen * 0.30 - perpY * mapRadius * 0.42 * flip + rng.range(-6, 6), 24),
    };
    const pFlankB = {
      x: clampX(safeAnchor.x + fwdX * spanLen * 0.72 + perpX * mapRadius * 0.36 * flip + rng.range(-6, 6), 24),
      y: clampY(safeAnchor.y + fwdY * spanLen * 0.72 + perpY * mapRadius * 0.36 * flip + rng.range(-6, 6), 24),
    };

    const r1 = makeRegion(p1.x, p1.y, baseR * 1.08, 'glade');
    const r2 = makeRegion(p2.x, p2.y, baseR * 1.15, 'heart');
    const r3 = makeRegion(p3.x, p3.y, baseR * 1.02, 'glade');
    const rFA = makeRegion(pFlankA.x, pFlankA.y, baseR * 0.96, 'hollow');
    const rFB = makeRegion(pFlankB.x, pFlankB.y, baseR * 0.96, 'hollow');

    regions.push(rStart, r1, r2, r3, rFA, rFB, rEnd);

    const corR = Math.max(13, mapRadius * 0.135);
    addOrganicCorridor(corridors, rStart.x, rStart.y, r1.x, r1.y, corR, 9 * flip, 4);
    addOrganicCorridor(corridors, r1.x, r1.y, r2.x, r2.y, corR * 1.06, -8 * flip, 4);
    addOrganicCorridor(corridors, r2.x, r2.y, r3.x, r3.y, corR, 8 * flip, 4);
    addOrganicCorridor(corridors, r3.x, r3.y, rEnd.x, rEnd.y, corR * 0.95, -7 * flip, 4);
    addOrganicCorridor(corridors, rStart.x, rStart.y, rFA.x, rFA.y, corR * 0.9, -10 * flip, 4);
    addOrganicCorridor(corridors, rFA.x, rFA.y, r2.x, r2.y, corR * 0.92, 7 * flip, 4);
    addOrganicCorridor(corridors, r2.x, r2.y, rFB.x, rFB.y, corR * 0.92, 9 * flip, 4);
    addOrganicCorridor(corridors, rFB.x, rFB.y, rEnd.x, rEnd.y, corR * 0.88, 6 * flip, 4);
  } else if (archetype === 'forest_ravine') {
    // Bifurcating ancient woodland ravine wrapping around dense interior briar/cliff outcrops
    smoothK = 5.8;
    noiseAmp = 2.7;
    const baseR = mapRadius * 0.215;

    const rStart = makeRegion(safeAnchor.x, safeAnchor.y, Math.max(25, baseR * 1.05), 'camp');
    const rEnd = makeRegion(primaryExit.x, primaryExit.y, Math.max(22, baseR * 0.92), 'exit');

    // Upper canopy arc (3 clearings)
    const u1 = makeRegion(
      clampX(safeAnchor.x + fwdX * spanLen * 0.26 + perpX * mapRadius * 0.44, 22),
      clampY(safeAnchor.y + fwdY * spanLen * 0.26 + perpY * mapRadius * 0.44, 22),
      baseR * 1.04,
      'clearing'
    );
    const u2 = makeRegion(
      clampX(safeAnchor.x + fwdX * spanLen * 0.56 + perpX * mapRadius * 0.48, 22),
      clampY(safeAnchor.y + fwdY * spanLen * 0.56 + perpY * mapRadius * 0.48, 22),
      baseR * 1.12,
      'grove'
    );
    const u3 = makeRegion(
      clampX(safeAnchor.x + fwdX * spanLen * 0.82 + perpX * mapRadius * 0.28, 22),
      clampY(safeAnchor.y + fwdY * spanLen * 0.82 + perpY * mapRadius * 0.28, 22),
      baseR * 0.95,
      'clearing'
    );

    // Lower mossy ravine arc (3 clearings)
    const l1 = makeRegion(
      clampX(safeAnchor.x + fwdX * spanLen * 0.30 - perpX * mapRadius * 0.38, 22),
      clampY(safeAnchor.y + fwdY * spanLen * 0.30 - perpY * mapRadius * 0.38, 22),
      baseR * 1.02,
      'ravine'
    );
    const l2 = makeRegion(
      clampX(safeAnchor.x + fwdX * spanLen * 0.60 - perpX * mapRadius * 0.44, 22),
      clampY(safeAnchor.y + fwdY * spanLen * 0.60 - perpY * mapRadius * 0.44, 22),
      baseR * 1.10,
      'hollow'
    );
    const l3 = makeRegion(
      clampX(safeAnchor.x + fwdX * spanLen * 0.84 - perpX * mapRadius * 0.24, 22),
      clampY(safeAnchor.y + fwdY * spanLen * 0.84 - perpY * mapRadius * 0.24, 22),
      baseR * 0.96,
      'ravine'
    );

    // Central moss bridge clearing linking the two forest trails
    const midBridge = makeRegion(
      clampX((u2.x + l2.x) * 0.5 + rng.range(-8, 8), 26),
      clampY((u2.y + l2.y) * 0.5 + rng.range(-8, 8), 26),
      baseR * 0.88,
      'crossing'
    );

    regions.push(rStart, u1, u2, u3, l1, l2, l3, midBridge, rEnd);

    const corR = Math.max(11.5, mapRadius * 0.105);
    addOrganicCorridor(corridors, rStart.x, rStart.y, u1.x, u1.y, corR, 10, 4);
    addOrganicCorridor(corridors, u1.x, u1.y, u2.x, u2.y, corR * 1.04, 11, 4);
    addOrganicCorridor(corridors, u2.x, u2.y, u3.x, u3.y, corR, -8, 4);
    addOrganicCorridor(corridors, u3.x, u3.y, rEnd.x, rEnd.y, corR, 7, 4);

    addOrganicCorridor(corridors, rStart.x, rStart.y, l1.x, l1.y, corR, -10, 4);
    addOrganicCorridor(corridors, l1.x, l1.y, l2.x, l2.y, corR * 1.04, -11, 4);
    addOrganicCorridor(corridors, l2.x, l2.y, l3.x, l3.y, corR, 8, 4);
    addOrganicCorridor(corridors, l3.x, l3.y, rEnd.x, rEnd.y, corR, -7, 4);

    // Cross-ravine forest trail
    addOrganicCorridor(corridors, u2.x, u2.y, midBridge.x, midBridge.y, corR * 0.88, 6 * flip, 3);
    addOrganicCorridor(corridors, midBridge.x, midBridge.y, l2.x, l2.y, corR * 0.88, -6 * flip, 3);
  } else if (archetype === 'sunken_citadel') {
    // Terraced ruined temple courtyards & stone aqueduct causeways over dark sunken chasms
    smoothK = 4.6;
    noiseAmp = 1.65;
    const baseR = mapRadius * 0.22;

    const rStart = makeRegion(safeAnchor.x, safeAnchor.y, Math.max(26, baseR * 1.02), 'camp');
    const rEnd = makeRegion(primaryExit.x, primaryExit.y, Math.max(23, baseR * 0.92), 'exit');

    // Grand central amphitheater + 4 terraced temple wings (broken asymmetric cross)
    const rCenter = makeRegion(rng.range(-10, 10), rng.range(-10, 10), baseR * 1.24, 'amphitheater');
    const rNorth = makeRegion(clampX(rng.range(-14, 24), 26), clampY(-mapRadius * 0.58 + rng.range(-8, 8), 26), baseR * 1.02, 'courtyard');
    const rSouth = makeRegion(clampX(rng.range(-22, 18), 26), clampY(mapRadius * 0.56 + rng.range(-8, 8), 26), baseR * 1.04, 'cloister');
    const rEast = makeRegion(clampX(mapRadius * 0.56 + rng.range(-8, 8), 26), clampY(rng.range(-18, 22), 26), baseR * 1.06, 'sanctum');
    const rSE = makeRegion(clampX(mapRadius * 0.48, 26), clampY(mapRadius * 0.48, 26), baseR * 0.88, 'terrace');
    const rNE = makeRegion(clampX(mapRadius * 0.48, 26), clampY(-mapRadius * 0.48, 26), baseR * 0.88, 'terrace');

    regions.push(rStart, rCenter, rNorth, rSouth, rEast, rSE, rNE, rEnd);

    // Broad straight/gently arched stone viaducts connecting the courtyards
    const viaR = Math.max(11.5, mapRadius * 0.098);
    addOrganicCorridor(corridors, rStart.x, rStart.y, rCenter.x, rCenter.y, viaR * 1.12, 4 * flip, 3);
    addOrganicCorridor(corridors, rStart.x, rStart.y, rSouth.x, rSouth.y, viaR, -5, 3);
    addOrganicCorridor(corridors, rCenter.x, rCenter.y, rNorth.x, rNorth.y, viaR * 1.05, 3, 3);
    addOrganicCorridor(corridors, rCenter.x, rCenter.y, rSouth.x, rSouth.y, viaR, -3, 3);
    addOrganicCorridor(corridors, rCenter.x, rCenter.y, rEast.x, rEast.y, viaR * 1.08, 4, 3);
    addOrganicCorridor(corridors, rSouth.x, rSouth.y, rSE.x, rSE.y, viaR * 0.92, -4, 3);
    addOrganicCorridor(corridors, rSE.x, rSE.y, rEast.x, rEast.y, viaR * 0.92, 4, 3);
    addOrganicCorridor(corridors, rEast.x, rEast.y, rNE.x, rNE.y, viaR * 0.92, 4, 3);
    addOrganicCorridor(corridors, rNE.x, rNE.y, rNorth.x, rNorth.y, viaR * 0.92, -4, 3);
    addOrganicCorridor(corridors, rNorth.x, rNorth.y, rEnd.x, rEnd.y, viaR * 1.05, -4, 3);
    addOrganicCorridor(corridors, rStart.x, rStart.y, rEnd.x, rEnd.y, viaR * 0.92, -12, 4);
  } else if (archetype === 'grand_cavern') {
    // Epic multi-chamber subterranean cavern labyrinth with winding carved passages & rock pillars
    smoothK = 5.4;
    noiseAmp = 2.85;
    const baseR = mapRadius * 0.19;

    const rStart = makeRegion(safeAnchor.x, safeAnchor.y, Math.max(24, baseR * 1.08), 'camp');
    const rEnd = makeRegion(primaryExit.x, primaryExit.y, Math.max(22, baseR * 0.96), 'exit');

    // 7 distinct vaulted subterranean chambers arranged in a dramatic winding cavern loop
    const chambers = [
      makeRegion(clampX(-mapRadius * 0.12 + rng.range(-10, 10), 26), clampY(mapRadius * 0.52 + rng.range(-8, 8), 26), baseR * 1.04, 'vault'),
      makeRegion(clampX(-mapRadius * 0.58 + rng.range(-8, 8), 26), clampY(mapRadius * 0.28 + rng.range(-10, 10), 26), baseR * 1.12, 'vault'),
      makeRegion(clampX(-mapRadius * 0.52 + rng.range(-8, 8), 26), clampY(-mapRadius * 0.36 + rng.range(-10, 10), 26), baseR * 1.08, 'vault'),
      makeRegion(clampX(rng.range(-12, 12), 26), clampY(-mapRadius * 0.58 + rng.range(-8, 8), 26), baseR * 1.16, 'gallery'),
      makeRegion(clampX(mapRadius * 0.50 + rng.range(-8, 8), 26), clampY(-mapRadius * 0.44 + rng.range(-10, 10), 26), baseR * 1.04, 'vault'),
      makeRegion(clampX(rng.range(-10, 10), 26), clampY(rng.range(-10, 10), 26), baseR * 1.18, 'rotunda'),
      makeRegion(clampX(mapRadius * 0.46 + rng.range(-8, 8), 26), clampY(mapRadius * 0.08 + rng.range(-10, 10), 26), baseR * 0.96, 'vault'),
    ];

    regions.push(rStart, ...chambers, rEnd);

    const tunR = Math.max(10.5, mapRadius * 0.088);
    // Outer ring winding cavern loop
    addOrganicCorridor(corridors, rStart.x, rStart.y, chambers[0].x, chambers[0].y, tunR, 11 * flip, 4);
    addOrganicCorridor(corridors, chambers[0].x, chambers[0].y, chambers[1].x, chambers[1].y, tunR, -12, 4);
    addOrganicCorridor(corridors, chambers[1].x, chambers[1].y, chambers[2].x, chambers[2].y, tunR, 13, 4);
    addOrganicCorridor(corridors, chambers[2].x, chambers[2].y, chambers[3].x, chambers[3].y, tunR, -11, 4);
    addOrganicCorridor(corridors, chambers[3].x, chambers[3].y, chambers[4].x, chambers[4].y, tunR, 12, 4);
    addOrganicCorridor(corridors, chambers[4].x, chambers[4].y, rEnd.x, rEnd.y, tunR, -10, 4);
    addOrganicCorridor(corridors, rStart.x, rStart.y, chambers[6].x, chambers[6].y, tunR * 0.96, -9, 4);
    addOrganicCorridor(corridors, chambers[6].x, chambers[6].y, rEnd.x, rEnd.y, tunR * 0.96, 8, 4);

    // Spokes into the central Abyssal Rotunda (gives multiple tactical cavern routes!)
    addOrganicCorridor(corridors, chambers[0].x, chambers[0].y, chambers[5].x, chambers[5].y, tunR * 0.92, 9, 4);
    addOrganicCorridor(corridors, chambers[2].x, chambers[2].y, chambers[5].x, chambers[5].y, tunR * 0.92, -9, 4);
    addOrganicCorridor(corridors, chambers[3].x, chambers[3].y, chambers[5].x, chambers[5].y, tunR * 0.92, 8, 4);
    addOrganicCorridor(corridors, chambers[5].x, chambers[5].y, chambers[6].x, chambers[6].y, tunR * 0.95, -9, 4);
  } else if (archetype === 'bog_archipelago') {
    // Organic cluster of soggy peat islands & winding mud-bank causeways over toxic sludge pools
    smoothK = 6.4;
    noiseAmp = 2.95;
    const baseR = mapRadius * 0.20;

    const rStart = makeRegion(safeAnchor.x, safeAnchor.y, Math.max(25, baseR * 1.05), 'camp');
    const rEnd = makeRegion(primaryExit.x, primaryExit.y, Math.max(23, baseR * 0.96), 'exit');

    const islands = [
      makeRegion(clampX(-mapRadius * 0.42 + rng.range(-10, 10), 26), clampY(-mapRadius * 0.44 + rng.range(-10, 10), 26), baseR * 1.04, 'island'),
      makeRegion(clampX(-mapRadius * 0.36 + rng.range(-10, 10), 26), clampY(mapRadius * 0.46 + rng.range(-10, 10), 26), baseR * 1.08, 'island'),
      makeRegion(clampX(rng.range(-14, 14), 26), clampY(mapRadius * 0.04 + rng.range(-14, 14), 26), baseR * 1.18, 'island'),
      makeRegion(clampX(mapRadius * 0.46 + rng.range(-10, 10), 26), clampY(mapRadius * 0.40 + rng.range(-10, 10), 26), baseR * 1.05, 'island'),
      makeRegion(clampX(mapRadius * 0.50 + rng.range(-10, 10), 26), clampY(-mapRadius * 0.28 + rng.range(-10, 10), 26), baseR * 1.12, 'island'),
      makeRegion(clampX(mapRadius * 0.14 + rng.range(-10, 10), 26), clampY(-mapRadius * 0.56 + rng.range(-10, 10), 26), baseR * 1.02, 'island'),
    ];

    regions.push(rStart, ...islands, rEnd);

    const causeR = Math.max(10.5, mapRadius * 0.088);
    addOrganicCorridor(corridors, rStart.x, rStart.y, islands[0].x, islands[0].y, causeR, 11, 4);
    addOrganicCorridor(corridors, rStart.x, rStart.y, islands[1].x, islands[1].y, causeR, -11, 4);
    addOrganicCorridor(corridors, rStart.x, rStart.y, islands[2].x, islands[2].y, causeR * 1.06, 8 * flip, 4);
    addOrganicCorridor(corridors, islands[1].x, islands[1].y, islands[3].x, islands[3].y, causeR, 12, 4);
    addOrganicCorridor(corridors, islands[2].x, islands[2].y, islands[3].x, islands[3].y, causeR * 0.96, -9, 4);
    addOrganicCorridor(corridors, islands[3].x, islands[3].y, islands[4].x, islands[4].y, causeR, 11, 4);
    addOrganicCorridor(corridors, islands[2].x, islands[2].y, islands[4].x, islands[4].y, causeR * 0.96, 8, 4);
    addOrganicCorridor(corridors, islands[0].x, islands[0].y, islands[5].x, islands[5].y, causeR, -10, 4);
    addOrganicCorridor(corridors, islands[2].x, islands[2].y, islands[5].x, islands[5].y, causeR, 9, 4);
    addOrganicCorridor(corridors, islands[4].x, islands[4].y, islands[5].x, islands[5].y, causeR, -10, 4);
    addOrganicCorridor(corridors, islands[5].x, islands[5].y, rEnd.x, rEnd.y, causeR * 1.08, 7 * flip, 4);
    addOrganicCorridor(corridors, islands[0].x, islands[0].y, rEnd.x, rEnd.y, causeR * 0.95, -9, 4);
  } else {
    // volcanic_caldera (Hellforge Depths & Endless): Bridged obsidian caldera islands over molten lava lakes
    smoothK = 5.4;
    noiseAmp = 2.65;
    const baseR = mapRadius * 0.205;

    const rStart = makeRegion(safeAnchor.x, safeAnchor.y, Math.max(26, baseR * 1.08), 'camp');
    const rEnd = makeRegion(primaryExit.x, primaryExit.y, Math.max(24, baseR * 0.96), 'exit');

    // Dual volcanic caldera rim arcs wrapping around glowing central magma chasms + central citadel island
    const w1 = makeRegion(clampX(-mapRadius * 0.52 + rng.range(-8, 8), 26), clampY(mapRadius * 0.34 + rng.range(-8, 8), 26), baseR * 1.05, 'caldera');
    const w2 = makeRegion(clampX(-mapRadius * 0.54 + rng.range(-8, 8), 26), clampY(-mapRadius * 0.32 + rng.range(-8, 8), 26), baseR * 1.12, 'caldera');
    const e1 = makeRegion(clampX(mapRadius * 0.52 + rng.range(-8, 8), 26), clampY(mapRadius * 0.34 + rng.range(-8, 8), 26), baseR * 1.05, 'caldera');
    const e2 = makeRegion(clampX(mapRadius * 0.54 + rng.range(-8, 8), 26), clampY(-mapRadius * 0.32 + rng.range(-8, 8), 26), baseR * 1.12, 'caldera');
    const centerCitadel = makeRegion(clampX(rng.range(-10, 10), 28), clampY(-mapRadius * 0.04 + rng.range(-10, 10), 28), baseR * 1.16, 'citadel');
    const northSanctum = makeRegion(clampX(rng.range(-12, 12), 28), clampY(-mapRadius * 0.62 + rng.range(-8, 8), 28), baseR * 1.08, 'sanctum');

    regions.push(rStart, w1, w2, e1, e2, centerCitadel, northSanctum, rEnd);

    const bridgeR = Math.max(10.8, mapRadius * 0.09);
    // West obsidian rim
    addOrganicCorridor(corridors, rStart.x, rStart.y, w1.x, w1.y, bridgeR, -11, 4);
    addOrganicCorridor(corridors, w1.x, w1.y, w2.x, w2.y, bridgeR * 1.05, -12, 4);
    addOrganicCorridor(corridors, w2.x, w2.y, northSanctum.x, northSanctum.y, bridgeR, -9, 4);
    // East obsidian rim
    addOrganicCorridor(corridors, rStart.x, rStart.y, e1.x, e1.y, bridgeR, 11, 4);
    addOrganicCorridor(corridors, e1.x, e1.y, e2.x, e2.y, bridgeR * 1.05, 12, 4);
    addOrganicCorridor(corridors, e2.x, e2.y, northSanctum.x, northSanctum.y, bridgeR, 9, 4);
    // Obsidian magma-bridge spokes into the Central Citadel
    addOrganicCorridor(corridors, rStart.x, rStart.y, centerCitadel.x, centerCitadel.y, bridgeR * 0.96, 7 * flip, 4);
    addOrganicCorridor(corridors, w2.x, w2.y, centerCitadel.x, centerCitadel.y, bridgeR * 0.92, 6, 3);
    addOrganicCorridor(corridors, e2.x, e2.y, centerCitadel.x, centerCitadel.y, bridgeR * 0.92, -6, 3);
    addOrganicCorridor(corridors, centerCitadel.x, centerCitadel.y, northSanctum.x, northSanctum.y, bridgeR * 1.0, -7 * flip, 4);
    addOrganicCorridor(corridors, northSanctum.x, northSanctum.y, rEnd.x, rEnd.y, bridgeR * 1.06, 5 * flip, 3);
  }

  // Ensure EVERY additional edgeExit (e.g., South Rift return in Endless or extra gates) has a guaranteed landing & corridor
  for (let i = 0; i < edgeExits.length; i++) {
    const ex = edgeExits[i];
    if (i === 0 && edgeExits.length === 1) continue;
    const alreadyCovered = regions.some((r) => Math.hypot(r.x - ex.x, r.y - ex.y) < r.r * 0.55);
    if (!alreadyCovered) {
      connectToNearestRegion(regions, corridors, ex.x, ex.y, Math.max(11, mapRadius * 0.095), rng, 10);
      regions.push(makeRegion(ex.x, ex.y, Math.max(18, mapRadius * 0.14), 'exit'));
    }
  }

  // Protect all region centers so interior bluffs/pits never eat into main glades
  for (let i = 0; i < regions.length; i++) {
    protectedPts.push({ x: regions[i].x, y: regions[i].y, r: Math.max(12, regions[i].r * 0.55) });
  }

  // Sculpt 2-4 interior impassable landforms (rock bluffs / sunken pits / toxic bog pools / magma vents)
  // placed strictly inside open pockets away from camps, exits, and corridors
  const voidTarget = archetype === 'highland_valley' ? 3 : 2;
  for (let v = 0; v < voidTarget; v++) {
    for (let attempt = 0; attempt < 28; attempt++) {
      const vx = rng.range(-(halfW - 34), halfW - 34);
      const vy = rng.range(-(halfH - 34), halfH - 34);
      const rx = rng.range(9.5, 15.5);
      const ry = rng.range(8.0, 14.0);
      const maxR = Math.max(rx, ry);
      if (!isVoidSafe(vx, vy, maxR, protectedPts, corridors)) continue;
      // Only place where it actually carves an interesting landmark inside/bordering walkable land
      const prelimSd = sampleTerrainSignedDist(
        { regions, corridors, voids, halfW, halfH, smoothK, noisePhase, noiseAmp },
        vx,
        vy
      );
      if (prelimSd > -6.0) continue;
      voids.push(makeVoid(vx, vy, rx, ry, rng.range(0, Math.PI)));
      protectedPts.push({ x: vx, y: vy, r: maxR + 10 });
      break;
    }
  }

  return {
    archetype,
    theme,
    edgeStyle,
    seed,
    halfW,
    halfH,
    smoothK,
    noisePhase,
    noiseAmp,
    safeAnchor,
    regions,
    corridors,
    voids,
  };
}
