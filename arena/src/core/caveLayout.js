/**
 * Winding Subterranean Cave Den Layout Generator & SDF Physics Helpers
 *
 * Pure deterministic layout & signed-distance math — zero DOM/browser globals.
 * Carves organic, non-rectangular winding tunnel & chamber networks out of solid
 * subterranean rock, themed relative to each parent overworld biome.
 */

import { createRng } from './prng.js';

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

/**
 * Polynomial smooth-minimum (Inigo Quilez smin) for organic curved junctions
 * where cave tunnels open into chambers without harsh pinched corners.
 */
function smoothMin(a, b, k = 1.8) {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}

/**
 * Distance from point (px, py) to line segment (ax, ay) -> (bx, by).
 */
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
 * Smooth organic wall-roughness perturbation (bounded within [-1.25, +1.25]m).
 */
function sampleCaveWallNoise(x, y, seedPhase) {
  return (
    Math.sin(x * 0.39 + y * 0.29 + seedPhase) * 0.56 +
    Math.cos(x * 0.26 - y * 0.47 + seedPhase * 1.63) * 0.45 +
    Math.sin(x * 0.84 + y * 0.73 + seedPhase * 2.41) * 0.22
  );
}

/**
 * Evaluates the continuous Signed Distance Field (SDF) of a subterranean cave.
 *   sd < 0  => walkable cave floor (-sd meters away from the rock wall)
 *   sd == 0 => exact cave wall boundary
 *   sd > 0  => solid subterranean bedrock
 */
export function sampleCaveSignedDist(caveLayout, x, y) {
  if (!caveLayout) return -999;

  const chambers = caveLayout.chambers;
  const tunnels = caveLayout.tunnels;
  let d = 9999;

  for (let i = 0; i < chambers.length; i++) {
    const c = chambers[i];
    const cd = Math.hypot(x - c.x, y - c.y) - c.r;
    d = i === 0 ? cd : smoothMin(d, cd, 1.9);
  }

  for (let i = 0; i < tunnels.length; i++) {
    const t = tunnels[i];
    const td = distToSegment(x, y, t.ax, t.ay, t.bx, t.by) - t.r;
    d = smoothMin(d, td, 1.7);
  }

  const noise = sampleCaveWallNoise(x, y, caveLayout.noisePhase || 0);
  const rawSd = d + noise;

  // Never allow carved floor to touch the outer chunk bounding border
  const maxX = (caveLayout.halfW || 48) - 2.6;
  const maxY = (caveLayout.halfH || 48) - 2.6;
  const boundSd = Math.max(Math.abs(x) - maxX, Math.abs(y) - maxY);
  return Math.max(rawSd, boundSd);
}

/**
 * Returns true if a circle of `radius` at (x, y) penetrates solid cave rock.
 */
export function pointHitsCaveWall(caveLayout, x, y, radius = 0.25) {
  if (!caveLayout) return false;
  return sampleCaveSignedDist(caveLayout, x, y) > -radius;
}

/**
 * Finds the nearest guaranteed-walkable centerline point inside the cave network.
 */
export function findNearestCaveInteriorPoint(caveLayout, x, y) {
  if (!caveLayout) return { x, y };
  let bestX = caveLayout.entryChamber?.x ?? 0;
  let bestY = caveLayout.entryChamber?.y ?? 0;
  let bestDistSq = Infinity;

  for (let i = 0; i < caveLayout.chambers.length; i++) {
    const c = caveLayout.chambers[i];
    const dx = x - c.x;
    const dy = y - c.y;
    const dSq = dx * dx + dy * dy;
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      bestX = c.x;
      bestY = c.y;
    }
  }
  for (let i = 0; i < caveLayout.tunnels.length; i++) {
    const t = caveLayout.tunnels[i];
    const dx = t.bx - t.ax;
    const dy = t.by - t.ay;
    const lenSq = dx * dx + dy * dy;
    const u = lenSq > 1e-6 ? clamp(((x - t.ax) * dx + (y - t.ay) * dy) / lenSq, 0, 1) : 0;
    const cx = t.ax + dx * u;
    const cy = t.ay + dy * u;
    const dSq = (x - cx) * (x - cx) + (y - cy) * (y - cy);
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      bestX = cx;
      bestY = cy;
    }
  }
  return { x: bestX, y: bestY };
}

/**
 * Smoothly projects (x, y) back inside the walkable cave floor along the SDF gradient,
 * allowing silky wall-sliding around curved cavern rock faces.
 */
export function resolveCaveWallCollision(caveLayout, x, y, radius = 0.42) {
  if (!caveLayout) return { x, y, hit: false };
  let rx = x;
  let ry = y;
  let sd = sampleCaveSignedDist(caveLayout, rx, ry);
  if (sd <= -radius) return { x: rx, y: ry, hit: false };

  const eps = 0.22;
  for (let iter = 0; iter < 4; iter++) {
    if (sd <= -radius) break;
    const gx = (sampleCaveSignedDist(caveLayout, rx + eps, ry) - sampleCaveSignedDist(caveLayout, rx - eps, ry)) / (2 * eps);
    const gy = (sampleCaveSignedDist(caveLayout, rx, ry + eps) - sampleCaveSignedDist(caveLayout, rx, ry - eps)) / (2 * eps);
    const gLen = Math.hypot(gx, gy);
    if (gLen > 0.001) {
      const push = sd + radius + 0.03;
      rx -= (gx / gLen) * push;
      ry -= (gy / gLen) * push;
    } else {
      const fallback = findNearestCaveInteriorPoint(caveLayout, rx, ry);
      rx = fallback.x;
      ry = fallback.y;
      break;
    }
    sd = sampleCaveSignedDist(caveLayout, rx, ry);
  }

  // Hard safety net if a dash/teleport somehow landed deep in solid bedrock
  if (sd > -radius * 0.5) {
    const inner = findNearestCaveInteriorPoint(caveLayout, rx, ry);
    const dx = rx - inner.x;
    const dy = ry - inner.y;
    const d = Math.hypot(dx, dy);
    if (d > 0.05) {
      // Binary search along segment from guaranteed-safe centerline to (rx, ry)
      let lo = 0;
      let hi = 1;
      for (let s = 0; s < 6; s++) {
        const mid = (lo + hi) * 0.5;
        const mx = inner.x + dx * mid;
        const my = inner.y + dy * mid;
        if (sampleCaveSignedDist(caveLayout, mx, my) <= -radius) lo = mid;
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
 * Generates a curved polyline of capsule tunnel segments between two nodes,
 * bowing sideways with organic curvature so passages feel naturally carved.
 */
function addCurvedTunnel(tunnels, ax, ay, bx, by, radius, bendAmt, steps = 4) {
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
    tunnels.push({
      ax: Number(prevX.toFixed(2)),
      ay: Number(prevY.toFixed(2)),
      bx: Number(px.toFixed(2)),
      by: Number(py.toFixed(2)),
      r: Number(radius.toFixed(2)),
    });
    prevX = px;
    prevY = py;
  }
}

/**
 * Biome-relative subterranean cave names & flavor subtitles.
 */
export function getBiomeCaveMeta(mood) {
  const m = mood === 'caverns' ? 'cavern' : mood;
  switch (m) {
    case 'meadow':
      return {
        suffix: 'Limestone Grotto',
        subtitle: 'Subterranean Mossy Grotto · Winding Tunnels & Elite Packs',
        caveTheme: 'meadow',
      };
    case 'wilds':
      return {
        suffix: 'Rootbound Burrow',
        subtitle: 'Subterranean Fungal Burrow · Tangled Roots & Feral Packs',
        caveTheme: 'wilds',
      };
    case 'ruins':
      return {
        suffix: 'Sunken Catacomb',
        subtitle: 'Subterranean Crypt Tunnels · Crumbling Vaults & Wardens',
        caveTheme: 'ruins',
      };
    case 'cavern':
      return {
        suffix: 'Crystal Chasm',
        subtitle: 'Deep Glacial Vein · Jagged Basalt Tunnels & Apex Packs',
        caveTheme: 'cavern',
      };
    case 'mire':
      return {
        suffix: 'Blighted Sinkhole',
        subtitle: 'Subterranean Bog Cavern · Dripping Shale & Plagued Packs',
        caveTheme: 'mire',
      };
    case 'hell':
      return {
        suffix: 'Magma Fissure',
        subtitle: 'Volcanic Obsidian Tunnels · Molten Cracks & Dread Packs',
        caveTheme: 'hell',
      };
    default:
      return {
        suffix: 'Underground Den',
        subtitle: 'Subterranean Cavern · Winding Tunnels & Elite Packs',
        caveTheme: 'meadow',
      };
  }
}

/**
 * Builds a deterministic, organic winding subterranean cave network inside a
 * 96x96m bounding box (`halfW = 48, halfH = 48`).
 *
 * Returns `{ halfW, halfH, seed, noisePhase, biomeMood, archetype, chambers, tunnels, entryChamber, apexChamber }`.
 */
export function buildWindingCaveLayout(seed = 1, biomeMood = 'meadow') {
  const rng = createRng(seed ^ 0x4a7f2c13);
  const halfW = 48;
  const halfH = 48;
  const mirrorX = rng.chance(0.5) ? 1 : -1;
  const archIdx = rng.int(0, 3);
  const archetypes = ['serpentine', 'forked', 'spiral', 'vaults'];
  const archetype = archetypes[archIdx];

  const chambers = [];
  const tunnels = [];

  const jitter = (x, y, jx = 2.4, jy = 2.4) => ({
    x: Number(clamp(x * mirrorX + rng.range(-jx, jx), -halfW + 13, halfW - 13).toFixed(2)),
    y: Number(clamp(y + rng.range(-jy, jy), -halfH + 13, halfH - 13).toFixed(2)),
  });

  if (archetype === 'serpentine') {
    // Classic S-winding cavern: Entry (S-SW) -> W Bend -> E Bend -> NW Vault -> Apex (N-NE), plus a side alcove
    const c0 = { ...jitter(-14, 31, 2.5, 1.5), r: 8.6, isEntry: true, label: 'Entry Cavern' };
    const c1 = { ...jitter(-26, 12, 2.2, 2.2), r: 8.2, label: 'Lower Winding Chamber' };
    const c2 = { ...jitter(6, 5, 2.6, 2.4), r: 8.8, label: 'Central Grotto' };
    const c3 = { ...jitter(27, -11, 2.2, 2.2), r: 8.4, label: 'Eastern Hollow' };
    const c4 = { ...jitter(-2, -21, 2.5, 2.2), r: 8.6, label: 'Upper Passage Vault' };
    const c5 = { ...jitter(-22, -31, 2.2, 1.8), r: 10.6, isApex: true, label: 'Apex Den Chamber' };
    const alcove = { ...jitter(24, 24, 2.2, 2.2), r: 7.4, isAlcove: true, label: 'Hidden Side Alcove' };

    chambers.push(c0, c1, c2, c3, c4, c5, alcove);
    addCurvedTunnel(tunnels, c0.x, c0.y, c1.x, c1.y, 4.9, rng.range(3.5, 6.0) * mirrorX, 4);
    addCurvedTunnel(tunnels, c1.x, c1.y, c2.x, c2.y, 5.0, rng.range(-5.5, -2.8) * mirrorX, 4);
    addCurvedTunnel(tunnels, c2.x, c2.y, c3.x, c3.y, 4.9, rng.range(3.2, 5.8) * mirrorX, 4);
    addCurvedTunnel(tunnels, c3.x, c3.y, c4.x, c4.y, 5.0, rng.range(-5.5, -2.5) * mirrorX, 4);
    addCurvedTunnel(tunnels, c4.x, c4.y, c5.x, c5.y, 5.2, rng.range(2.8, 5.0) * mirrorX, 4);
    addCurvedTunnel(tunnels, c2.x, c2.y, alcove.x, alcove.y, 4.6, rng.range(-3.5, 3.5), 3);
  } else if (archetype === 'forked') {
    // Diablo-style twin-passage cavern: Entry (S) splits into West & East winding tunnels meeting at North Apex
    const c0 = { ...jitter(0, 32, 2.4, 1.4), r: 8.8, isEntry: true, label: 'Entry Cavern' };
    const cW1 = { ...jitter(-25, 14, 2.2, 2.4), r: 8.2, label: 'Southwest Gallery' };
    const cW2 = { ...jitter(-26, -13, 2.2, 2.4), r: 8.4, label: 'Northwest Crypt' };
    const cE1 = { ...jitter(24, 12, 2.2, 2.4), r: 8.2, label: 'Southeast Gallery' };
    const cE2 = { ...jitter(25, -14, 2.2, 2.4), r: 8.4, label: 'Northeast Hollow' };
    const cMid = { ...jitter(0, 1, 2.5, 2.5), r: 7.8, label: 'Crossroads Sinkhole' };
    const cApex = { ...jitter(0, -31, 2.4, 1.8), r: 10.8, isApex: true, label: 'Apex Den Chamber' };

    chambers.push(c0, cW1, cW2, cE1, cE2, cMid, cApex);
    addCurvedTunnel(tunnels, c0.x, c0.y, cW1.x, cW1.y, 4.9, rng.range(3.0, 5.5) * mirrorX, 4);
    addCurvedTunnel(tunnels, cW1.x, cW1.y, cW2.x, cW2.y, 4.8, rng.range(-5.5, -2.5) * mirrorX, 4);
    addCurvedTunnel(tunnels, cW2.x, cW2.y, cApex.x, cApex.y, 5.0, rng.range(2.8, 5.2) * mirrorX, 4);
    addCurvedTunnel(tunnels, c0.x, c0.y, cE1.x, cE1.y, 4.9, rng.range(-5.5, -3.0) * mirrorX, 4);
    addCurvedTunnel(tunnels, cE1.x, cE1.y, cE2.x, cE2.y, 4.8, rng.range(2.5, 5.5) * mirrorX, 4);
    addCurvedTunnel(tunnels, cE2.x, cE2.y, cApex.x, cApex.y, 5.0, rng.range(-5.2, -2.8) * mirrorX, 4);
    // Winding cross-tunnel connecting west and east wings through the center
    addCurvedTunnel(tunnels, cW1.x, cW1.y, cMid.x, cMid.y, 4.5, rng.range(-3.0, 3.0), 3);
    addCurvedTunnel(tunnels, cMid.x, cMid.y, cE2.x, cE2.y, 4.5, rng.range(-3.0, 3.0), 3);
  } else if (archetype === 'spiral') {
    // Sweeping horseshoe/spiral descent curling around a deep rock core into an inner-north sanctuary
    const c0 = { ...jitter(-24, 30, 2.0, 1.5), r: 8.6, isEntry: true, label: 'Entry Cavern' };
    const c1 = { ...jitter(6, 29, 2.5, 2.0), r: 8.2, label: 'Southern Ridge Tunnel' };
    const c2 = { ...jitter(28, 10, 2.0, 2.4), r: 8.6, label: 'East Rim Cavern' };
    const c3 = { ...jitter(24, -22, 2.2, 2.2), r: 8.5, label: 'North Rim Overlook' };
    const c4 = { ...jitter(-8, -28, 2.4, 2.0), r: 8.6, label: 'Northern Vault' };
    const c5 = { ...jitter(-24, -4, 2.2, 2.2), r: 10.6, isApex: true, label: 'Deep Inner Sanctum' };
    const alcove = { ...jitter(3, 1, 2.0, 2.0), r: 7.4, isAlcove: true, label: 'Heart Pocket' };

    chambers.push(c0, c1, c2, c3, c4, c5, alcove);
    addCurvedTunnel(tunnels, c0.x, c0.y, c1.x, c1.y, 4.9, rng.range(3.0, 5.2), 4);
    addCurvedTunnel(tunnels, c1.x, c1.y, c2.x, c2.y, 4.9, rng.range(3.2, 5.5) * mirrorX, 4);
    addCurvedTunnel(tunnels, c2.x, c2.y, c3.x, c3.y, 4.9, rng.range(3.0, 5.2) * mirrorX, 4);
    addCurvedTunnel(tunnels, c3.x, c3.y, c4.x, c4.y, 5.0, rng.range(-4.8, -2.2), 4);
    addCurvedTunnel(tunnels, c4.x, c4.y, c5.x, c5.y, 5.2, rng.range(-5.2, -2.6) * mirrorX, 4);
    addCurvedTunnel(tunnels, c2.x, c2.y, alcove.x, alcove.y, 4.6, rng.range(-3.0, 3.0), 3);
  } else {
    // Catacomb Spine with Side Vaults: winding central passage with 3 spacious side chambers
    const c0 = { ...jitter(0, 32, 2.4, 1.4), r: 8.6, isEntry: true, label: 'Entry Cavern' };
    const c1 = { ...jitter(-8, 12, 2.4, 2.2), r: 8.0, label: 'Lower Spine' };
    const c2 = { ...jitter(8, -8, 2.4, 2.2), r: 8.2, label: 'Upper Spine' };
    const cApex = { ...jitter(-2, -31, 2.4, 1.8), r: 10.8, isApex: true, label: 'Apex Den Vault' };
    const vW1 = { ...jitter(-29, 16, 2.0, 2.4), r: 7.8, isAlcove: true, label: 'West Lower Vault' };
    const vE1 = { ...jitter(29, 10, 2.0, 2.4), r: 7.8, isAlcove: true, label: 'East Mid Vault' };
    const vW2 = { ...jitter(-28, -14, 2.0, 2.4), r: 8.0, isAlcove: true, label: 'West Upper Vault' };

    chambers.push(c0, c1, c2, cApex, vW1, vE1, vW2);
    addCurvedTunnel(tunnels, c0.x, c0.y, c1.x, c1.y, 5.0, rng.range(3.2, 5.8) * mirrorX, 4);
    addCurvedTunnel(tunnels, c1.x, c1.y, c2.x, c2.y, 5.0, rng.range(-5.8, -3.2) * mirrorX, 4);
    addCurvedTunnel(tunnels, c2.x, c2.y, cApex.x, cApex.y, 5.2, rng.range(3.0, 5.2) * mirrorX, 4);
    addCurvedTunnel(tunnels, c1.x, c1.y, vW1.x, vW1.y, 4.6, rng.range(-3.2, 3.2), 3);
    addCurvedTunnel(tunnels, c2.x, c2.y, vE1.x, vE1.y, 4.6, rng.range(-3.2, 3.2), 3);
    addCurvedTunnel(tunnels, c2.x, c2.y, vW2.x, vW2.y, 4.6, rng.range(-3.2, 3.2), 3);
  }

  const entryChamber = chambers.find((c) => c.isEntry) || chambers[0];
  const apexChamber = chambers.find((c) => c.isApex) || chambers[chambers.length - 1];
  const noisePhase = Number(((seed % 9973) * 0.0317).toFixed(4));

  return {
    halfW,
    halfH,
    seed,
    noisePhase,
    biomeMood: biomeMood === 'caverns' ? 'cavern' : biomeMood || 'meadow',
    archetype,
    chambers,
    tunnels,
    entryChamber,
    apexChamber,
  };
}
