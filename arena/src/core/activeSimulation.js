/**
 * Active-Radius Enemy Spawning & Simulation Lifecycle Manager
 * Zero DOM/browser globals.
 */

import { createRng, hashSeed } from './prng.js';
import { instantiateEnemyPack } from './enemyGen.js';

export const ACTIVE_SIM_RADIUS = 26;
export const SLEEP_SIM_RADIUS = 36;

export function isWithinRadius(ax, ay, bx, by, radius) {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy <= radius * radius;
}

export function getActiveSpawners(
  spawnPoints,
  playerX,
  playerY,
  activeRadius = ACTIVE_SIM_RADIUS
) {
  if (!Array.isArray(spawnPoints) || spawnPoints.length === 0) return [];
  const active = [];
  for (let i = 0; i < spawnPoints.length; i++) {
    const sp = spawnPoints[i];
    if (!sp) continue;
    if (isWithinRadius(sp.x, sp.y, playerX, playerY, activeRadius)) {
      active.push(sp);
    }
  }
  return active;
}

/**
 * Removes non-boss enemies beyond `sleepRadius` from `enemies`, clears their IDs
 * from their originating `sp._activeIds`, and resets `sp._timer = 0` so the
 * spawner immediately re-populates when the player returns.
 */
export function sleepDistantEnemies({
  enemies,
  spawnPoints = [],
  playerX,
  playerY,
  sleepRadius = SLEEP_SIM_RADIUS,
} = {}) {
  if (!Array.isArray(enemies) || enemies.length === 0) {
    return { sleptCount: 0, sleptIds: [] };
  }

  const spById = new Map();
  if (Array.isArray(spawnPoints)) {
    for (let i = 0; i < spawnPoints.length; i++) {
      const sp = spawnPoints[i];
      if (sp && sp.id) spById.set(sp.id, sp);
    }
  }

  const sleptIds = [];
  for (let i = enemies.length - 1; i >= 0; i--) {
    const e = enemies[i];
    if (!e || e.isBoss || e.isSecretPig) continue;
    if (isWithinRadius(e.x, e.y, playerX, playerY, sleepRadius)) continue;

    sleptIds.push(e.id);
    enemies.splice(i, 1);

    let cleared = false;
    if (e.spawnerId && spById.has(e.spawnerId)) {
      const sp = spById.get(e.spawnerId);
      if (sp._activeIds instanceof Set && sp._activeIds.delete(e.id)) {
        sp._timer = 0;
        cleared = true;
      }
    }
    if (!cleared && Array.isArray(spawnPoints)) {
      for (let j = 0; j < spawnPoints.length; j++) {
        const sp = spawnPoints[j];
        if (sp?._activeIds instanceof Set && sp._activeIds.delete(e.id)) {
          sp._timer = 0;
        }
      }
    }
  }

  return {
    sleptCount: sleptIds.length,
    sleptIds,
  };
}

function clampOutsideSafeZone(enemy, safeZone, halfW, halfH) {
  if (!safeZone || !Number.isFinite(safeZone.radius)) return;
  const minR = safeZone.radius + 0.75;
  const dx = enemy.x - safeZone.x;
  const dy = enemy.y - safeZone.y;
  const d = Math.hypot(dx, dy);
  if (d >= minR) return;

  const angle = d > 1e-6 ? Math.atan2(dy, dx) : Math.atan2(-safeZone.y, -safeZone.x);
  const maxX = Math.max(1, (halfW || 48) - 1);
  const maxY = Math.max(1, (halfH || 48) - 1);
  let nx = Math.max(-maxX, Math.min(maxX, safeZone.x + Math.cos(angle) * minR));
  let ny = Math.max(-maxY, Math.min(maxY, safeZone.y + Math.sin(angle) * minR));
  if (Math.hypot(nx - safeZone.x, ny - safeZone.y) < minR) {
    const fallbackAngle = Math.atan2(-safeZone.y, -safeZone.x);
    nx = Math.max(-maxX, Math.min(maxX, safeZone.x + Math.cos(fallbackAngle) * minR));
    ny = Math.max(-maxY, Math.min(maxY, safeZone.y + Math.sin(fallbackAngle) * minR));
  }
  enemy.x = Number(nx.toFixed(2));
  enemy.y = Number(ny.toFixed(2));
}

/**
 * Runs one active-radius simulation tick:
 * 1. Sleeps distant non-boss enemies beyond `sleepRadius`.
 * 2. Prunes dead IDs from active spawners within `activeRadius`.
 * 3. Ticks spawner timers and instantiates missing enemies via `instantiateEnemyPack`.
 */
export function updateActiveSimulation({
  zoneArc,
  zoneSeed = 1,
  spawnPoints = [],
  enemies = [],
  playerX = 0,
  playerY = 0,
  playerLevel = 1,
  dt = 0,
  time = 0,
  activeRadius = ACTIVE_SIM_RADIUS,
  sleepRadius = SLEEP_SIM_RADIUS,
  resolvePosition = null,
} = {}) {
  const { sleptCount, sleptIds } = sleepDistantEnemies({
    enemies,
    spawnPoints,
    playerX,
    playerY,
    sleepRadius,
  });

  const aliveIds = new Set();
  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    if (e && (e.hp == null || e.hp > 0)) {
      aliveIds.add(e.id);
    }
  }

  const activeSpawners = getActiveSpawners(spawnPoints, playerX, playerY, activeRadius);
  const safeZone = zoneArc?.safeZone || null;
  const halfW = zoneArc?.halfW ?? 48;
  const halfH = zoneArc?.halfH ?? 48;
  let spawnedCount = 0;

  for (let i = 0; i < activeSpawners.length; i++) {
    const sp = activeSpawners[i];
    if (!(sp._activeIds instanceof Set)) {
      sp._activeIds = new Set();
    }

    for (const id of sp._activeIds) {
      if (!aliveIds.has(id)) {
        sp._activeIds.delete(id);
      }
    }

    const targetCount = Math.max(1, Math.round(Number(sp.count ?? 3)));
    if (sp._activeIds.size >= targetCount) continue;

    sp._timer = (Number(sp._timer) || 0) - Math.max(0, Number(dt) || 0);
    if (sp._timer > 0) continue;

    const missing = targetCount - sp._activeIds.size;
    sp._spawnSeq = (sp._spawnSeq || 0) + 1;
    const rng = createRng(
      hashSeed(`${zoneSeed}:${zoneArc?.id || 'zone'}:${sp.id}:${sp._spawnSeq}:${Math.floor((time || 0) * 10)}`)
    );

    const pack = instantiateEnemyPack({
      zoneArc,
      spawner: { ...sp, count: missing },
      playerLevel,
      safeZone,
      rng,
    });

    for (let j = 0; j < pack.length; j++) {
      const enemy = pack[j];
      if (typeof resolvePosition === 'function') {
        const resolved = resolvePosition(enemy.x, enemy.y, enemy);
        if (resolved && Number.isFinite(resolved.x) && Number.isFinite(resolved.y)) {
          enemy.x = resolved.x;
          enemy.y = resolved.y;
        }
      }
      clampOutsideSafeZone(enemy, safeZone, halfW, halfH);
      enemy.spawnerId = sp.id;
      sp._activeIds.add(enemy.id);
      aliveIds.add(enemy.id);
      enemies.push(enemy);
      spawnedCount += 1;
    }

    sp._timer = sp.respawnSec != null && sp.respawnSec > 0 ? Number(sp.respawnSec) : 14;
  }

  return {
    sleptCount,
    sleptIds,
    spawnedCount,
    activeSpawnerCount: activeSpawners.length,
  };
}
