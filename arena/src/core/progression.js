/**
 * Live Progression Mode & Endless Rift Depth Tracking
 * Zero DOM/browser/Canvas globals.
 */

import {
  WORLD_ARC,
  WORLD_ARC_ORDER,
  getWorldArcDef,
  parseEndlessZoneId,
} from '../data/worldArc.js';

/**
 * Parses an endless zone ID (`'endless'` or `'endless_8'`, `'endless_9'`, ...)
 * and returns its integer mapIndex (>= 8), or null if not an endless zone.
 * @param {string} zoneId
 * @returns {number|null}
 */
export function parseEndlessMapIndex(zoneId) {
  const parsed = parseEndlessZoneId(zoneId);
  return parsed ? (parsed.ringIndex ?? parsed.mapIndex) : null;
}

/**
 * Creates a normalized progression state object.
 * @param {object} [opts]
 * @returns {{
 *   mode: 'sandbox'|'live',
 *   maxUnlockedMap: number,
 *   unlockedCamps: string[],
 *   endlessDepth: number,
 *   defeatedBossMaps: number[]
 * }}
 */
export function createProgressionState(opts = {}) {
  return {
    mode: opts.mode === 'live' ? 'live' : 'sandbox',
    maxUnlockedMap: Number.isFinite(opts.maxUnlockedMap) ? opts.maxUnlockedMap : 2,
    unlockedCamps: Array.isArray(opts.unlockedCamps)
      ? [...opts.unlockedCamps]
      : ['prontera_hub', 'sunlit_meadows'],
    endlessDepth: Number.isFinite(opts.endlessDepth) ? Math.max(8, opts.endlessDepth) : 8,
    defeatedBossMaps: Array.isArray(opts.defeatedBossMaps) ? [...opts.defeatedBossMaps] : [],
  };
}

/**
 * Checks whether a player can enter `targetZoneId` (at `targetRingIndex`)
 * under the current progression state.
 * @param {object} progState
 * @param {string} targetZoneId
 * @param {number} [targetRingIndex]
 * @returns {{ allowed: boolean, reason?: string }}
 */
export function canEnterZone(progState, targetZoneId, targetRingIndex) {
  if (progState?.mode !== 'live') {
    return { allowed: true };
  }

  const parsedEndless = parseEndlessMapIndex(targetZoneId);
  const ringIndex = Number.isFinite(targetRingIndex)
    ? Number(targetRingIndex)
    : parsedEndless ?? getWorldArcDef(targetZoneId).ringIndex ?? getWorldArcDef(targetZoneId).mapIndex;

  if (Array.isArray(progState.unlockedCamps) && progState.unlockedCamps.includes(targetZoneId)) {
    return { allowed: true };
  }

  if (ringIndex <= 7 && ringIndex <= progState.maxUnlockedMap) {
    return { allowed: true };
  }

  if (ringIndex === 8 && progState.maxUnlockedMap >= 8) {
    return { allowed: true };
  }

  if (ringIndex > 8 && progState.maxUnlockedMap >= 8 && ringIndex <= progState.endlessDepth) {
    return { allowed: true };
  }

  return {
    allowed: false,
    reason: `Locked in Live Mode — defeat Ring ${Math.max(1, ringIndex - 1)} boss to unlock.`,
  };
}

/**
 * Records a boss defeat for `zoneId` / `ringIndex` and unlocks the next ring or endless depth.
 * Mutates `progState` in place and returns an unlock summary.
 * @param {object} progState
 * @param {string} zoneId
 * @param {number} ringIndex
 * @returns {{
 *   progState: object,
 *   unlockedMapIndex: number,
 *   unlockedRingIndex: number,
 *   unlockedZoneId: string|null,
 *   endlessAdvanced: boolean
 * }}
 */
export function recordBossDefeated(progState, zoneId, ringIndex) {
  const idx = Math.max(1, Math.floor(Number(ringIndex) || 1));

  if (!Array.isArray(progState.defeatedBossMaps)) {
    progState.defeatedBossMaps = [];
  }
  if (!progState.defeatedBossMaps.includes(idx)) {
    progState.defeatedBossMaps.push(idx);
  }

  if (!Array.isArray(progState.unlockedCamps)) {
    progState.unlockedCamps = ['prontera_hub', 'sunlit_meadows'];
  }

  progState.maxUnlockedMap = Math.max(progState.maxUnlockedMap ?? 2, idx + 1);

  let unlockedZoneId = null;
  const unlockedRingIndex = idx + 1;

  if (idx < 7) {
    unlockedZoneId = WORLD_ARC_ORDER[idx] || null;
  } else if (idx === 7) {
    unlockedZoneId = 'endless_8';
  } else {
    progState.endlessDepth = Math.max(progState.endlessDepth ?? 8, idx + 1);
    unlockedZoneId = `endless_${idx + 1}`;
  }

  if (unlockedZoneId && !progState.unlockedCamps.includes(unlockedZoneId)) {
    progState.unlockedCamps.push(unlockedZoneId);
  }

  return {
    progState,
    unlockedMapIndex: unlockedRingIndex,
    unlockedRingIndex,
    unlockedZoneId,
    endlessAdvanced: idx >= 8,
  };
}

/**
 * Maps `progState.unlockedCamps` to ordered waypoint descriptors.
 * @param {object} progState
 * @returns {Array<{ zoneId: string, ringIndex: number, mapIndex: number, label: string, isEndless: boolean }>}
 */
export function getForwardCampWaypoints(progState) {
  const camps = Array.isArray(progState?.unlockedCamps) ? progState.unlockedCamps : [];
  const seen = new Set();
  const waypoints = [];

  for (let i = 0; i < camps.length; i++) {
    const rawId = camps[i];
    if (!rawId || seen.has(rawId)) continue;
    seen.add(rawId);

    const endlessIdx = parseEndlessMapIndex(rawId);
    if (endlessIdx !== null) {
      const zoneId = `endless_${endlessIdx}`;
      waypoints.push({
        zoneId,
        ringIndex: endlessIdx,
        mapIndex: endlessIdx,
        label: `Outer Ring ${endlessIdx}`,
        isEndless: true,
      });
    } else if (WORLD_ARC[rawId]) {
      const arc = WORLD_ARC[rawId];
      const rIdx = arc.ringIndex ?? arc.mapIndex;
      waypoints.push({
        zoneId: arc.id,
        ringIndex: rIdx,
        mapIndex: arc.mapIndex,
        label: arc.name,
        isEndless: false,
      });
    }
  }

  waypoints.sort((a, b) => a.ringIndex - b.ringIndex);
  return waypoints;
}
