/**
 * Enemy Stat Scaling, Cross-Map Outlier Modifiers & Stage Resolution
 * Zero DOM/browser globals.
 */

import { getRingDistance } from '../data/worldArc.js';
import {
  MAX_LINEAGE_STAGES,
  MODIFIER_DB,
  MODIFIER_KEYS,
} from '../data/enemyLineages.js';

const CROSS_MAP_MOD_CHANCE = 0.05;
const EXTREME_OUTLIER_CHANCE = 0.002;

/**
 * Computes the continuous endless tier multiplier anchored to Ring 7 (13.5x).
 * @param {number} ringIndex
 * @returns {number}
 */
export function computeEndlessTierMultiplier(ringIndex) {
  const depth = Math.max(0, (Number(ringIndex) || 7) - 7);
  return 13.5 * Math.pow(1.32, depth);
}

/**
 * Computes the continuous endless power budget anchored to Ring 7 (24.0).
 * @param {number} ringIndex
 * @returns {number}
 */
export function computeEndlessPowerBudget(ringIndex) {
  const depth = Math.max(0, (Number(ringIndex) || 7) - 7);
  return 24.0 * Math.pow(1.42, depth);
}

/**
 * Resolves the target metamorphosis stage index for an enemy lineage.
 * Strictly capped at Math.min(lineage.stages.length - 1, MAX_LINEAGE_STAGES - 1).
 * @param {{
 *   lineage: { stages: readonly object[], originRingIndex?: number, originMapIndex?: number },
 *   originRingIndex?: number,
 *   originMapIndex?: number,
 *   currentRingIndex?: number,
 *   currentMapIndex?: number,
 *   isCorrupted?: boolean,
 *   isExtremeOutlier?: boolean
 * }} params
 * @returns {number}
 */
export function resolveTargetStage({
  lineage,
  originRingIndex,
  originMapIndex,
  currentRingIndex,
  currentMapIndex,
  isCorrupted = false,
  isExtremeOutlier = false,
}) {
  if (!lineage || !Array.isArray(lineage.stages) || lineage.stages.length === 0) {
    return 0;
  }
  const hardCap = Math.min(lineage.stages.length - 1, MAX_LINEAGE_STAGES - 1);
  const origin = Number(originRingIndex ?? originMapIndex ?? lineage.originRingIndex ?? lineage.originMapIndex ?? 1);
  const current = Number(currentRingIndex ?? currentMapIndex ?? 1);
  const forwardDelta = Math.max(0, current - origin);

  let stage = 0;
  if (forwardDelta >= 5) {
    stage = 3;
  } else if (forwardDelta >= 3) {
    stage = 2;
  } else if (forwardDelta >= 1) {
    stage = 1;
  }

  if (isCorrupted) {
    stage = Math.max(stage, 1);
    if (current >= 6) stage += 1;
  }

  if (isExtremeOutlier) {
    stage = hardCap;
  }

  return Math.max(0, Math.min(hardCap, stage));
}

/**
 * Rolls weighted cross-ring modifiers based on ring distance from the enemy's origin ring.
 * - At ringDistance >= 2: ~5% (0.05) chance for a weighted modifier roll.
 * - At extreme ringDistance (>= 4, e.g. Ring 1 in Ring 6/7+): ~0.2% (0.002) chance for
 *   an extreme outlier with 2-3+ stacked/multiplied modifiers.
 * @param {{
 *   originRingIndex?: number,
 *   originMapIndex?: number,
 *   currentRingIndex?: number,
 *   currentMapIndex?: number,
 *   rng: { chance: (p: number) => boolean, weightedPick: (items: any[]) => any, int: (min: number, max: number) => number }
 * }} params
 * @returns {{ modifiers: object[], isExtremeOutlier: boolean, modifierStackCount: number, ringDistance: number }}
 */
export function rollCrossMapModifiers({
  originRingIndex,
  originMapIndex,
  currentRingIndex,
  currentMapIndex,
  rng,
}) {
  const ringDistance = getRingDistance(
    originRingIndex ?? originMapIndex,
    currentRingIndex ?? currentMapIndex
  );
  const modifiers = [];

  if (!rng || ringDistance < 2) {
    return { modifiers, isExtremeOutlier: false, modifierStackCount: 0, ringDistance };
  }

  const modPool = MODIFIER_KEYS.map((k) => MODIFIER_DB[k]);

  if (ringDistance >= 4 && rng.chance(EXTREME_OUTLIER_CHANCE)) {
    const stackCount = rng.int(2, 3);
    for (let i = 0; i < stackCount; i++) {
      const picked = rng.weightedPick(modPool);
      if (picked) modifiers.push(picked);
    }
    return {
      modifiers,
      isExtremeOutlier: true,
      modifierStackCount: modifiers.length,
      ringDistance,
    };
  }

  if (rng.chance(CROSS_MAP_MOD_CHANCE)) {
    const picked = rng.weightedPick(modPool);
    if (picked) modifiers.push(picked);
  }

  return {
    modifiers,
    isExtremeOutlier: false,
    modifierStackCount: modifiers.length,
    ringDistance,
  };
}

/**
 * Picks `count` distinct weighted modifiers from MODIFIER_DB for guaranteed elite/den packs.
 * @param {{
 *   count?: number,
 *   allowAura?: boolean,
 *   rng: { weightedPick: (items: any[]) => any }
 * }} params
 * @returns {object[]}
 */
export function rollGuaranteedModifiers({ count = 1, allowAura = true, rng }) {
  const target = Math.max(1, Math.min(MODIFIER_KEYS.length, Math.floor(Number(count) || 1)));
  const pool = MODIFIER_KEYS
    .map((k) => MODIFIER_DB[k])
    .filter((m) => m && (allowAura || !m.isAura));
  if (!pool.length) return [];

  const picked = [];
  const used = new Set();

  for (let i = 0; i < target * 4 && picked.length < target; i++) {
    const candidate = rng && typeof rng.weightedPick === 'function'
      ? rng.weightedPick(pool)
      : pool[i % pool.length];
    if (candidate && !used.has(candidate.key)) {
      used.add(candidate.key);
      picked.push(candidate);
    }
  }

  for (let i = 0; i < pool.length && picked.length < target; i++) {
    if (!used.has(pool[i].key)) {
      used.add(pool[i].key);
      picked.push(pool[i]);
    }
  }

  return picked;
}

/**
 * Computes deterministic scaled stats for an enemy instance.
 * @param {{
 *   baseStats: { maxHp: number, atk: number, def: number, speed: number, crit: number, scale: number, xpValue: number },
 *   originRingIndex?: number,
 *   originMapIndex?: number,
 *   currentRingIndex?: number,
 *   currentMapIndex?: number,
 *   stageIndex?: number,
 *   stageDef?: { hpMult?: number, atkMult?: number, defMult?: number, spdMult?: number, scaleMult?: number },
 *   modifiers?: object[],
 *   playerLevel?: number,
 *   zonePowerBudget?: number
 * }} params
 * @returns {{
 *   maxHp: number,
 *   atk: number,
 *   def: number,
 *   speed: number,
 *   crit: number,
 *   scale: number,
 *   xpValue: number,
 *   ringDistance: number,
 *   mapDistance: number,
 *   effectivePower: number
 * }}
 */
export function computeScaledStats({
  baseStats,
  originRingIndex,
  originMapIndex = 1,
  currentRingIndex,
  currentMapIndex = 1,
  stageIndex = 0,
  stageDef = null,
  modifiers = [],
  playerLevel = 1,
  zonePowerBudget = 1.0,
}) {
  const base = baseStats || {
    maxHp: 45,
    atk: 10,
    def: 2,
    speed: 2.0,
    crit: 0.05,
    scale: 1.0,
    xpValue: 15,
  };

  const ringDistance = getRingDistance(
    originRingIndex ?? originMapIndex,
    currentRingIndex ?? currentMapIndex
  );
  const currentRing = Math.max(1, Number(currentRingIndex ?? currentMapIndex ?? 1));
  const lvl = Math.max(1, Number(playerLevel) || 1);
  const budget = Math.max(0.5, Number(zonePowerBudget) || 1.0);

  const stageHpMult = stageDef?.hpMult ?? (1 + stageIndex * 0.34);
  const stageAtkMult = stageDef?.atkMult ?? (1 + stageIndex * 0.28);
  const stageDefMult = stageDef?.defMult ?? (1 + stageIndex * 0.16);
  const stageSpdMult = stageDef?.spdMult ?? (1 + stageIndex * 0.06);
  const stageScaleMult = stageDef?.scaleMult ?? (1 + stageIndex * 0.08);

  const levelMult = 1 + Math.max(0, lvl - 1) * 0.04;
  const distanceMult = 1 + ringDistance * 0.12;

  let modHpMult = 1;
  let modAtkMult = 1;
  let modSpdMult = 1;
  let modScaleBonus = 0;

  if (Array.isArray(modifiers)) {
    for (let i = 0; i < modifiers.length; i++) {
      const m = typeof modifiers[i] === 'string' ? MODIFIER_DB[modifiers[i]] : modifiers[i];
      if (!m || !m.statMults) continue;
      if (m.statMults.maxHp) modHpMult *= m.statMults.maxHp;
      if (m.statMults.atk) modAtkMult *= m.statMults.atk;
      if (m.statMults.speed) modSpdMult *= m.statMults.speed;
      modScaleBonus += 0.04;
    }
  }

  // Matched Ring 1..7+ curve: avoids double-exponential spikes while keeping Ring 1 engaging and Endless challenging
  const hpBudgetCurve = Math.pow(budget, 0.80) * 3.45;
  const atkBudgetCurve = Math.pow(budget, 0.80) * 2.15;
  const effectivePower = hpBudgetCurve * levelMult * distanceMult;

  const maxHp = Math.max(20, Math.round(base.maxHp * stageHpMult * effectivePower * modHpMult));
  const atk = Math.max(
    4,
    Math.round(base.atk * stageAtkMult * atkBudgetCurve * Math.pow(levelMult * distanceMult, 0.65) * modAtkMult)
  );
  const def = Math.max(
    0,
    Math.round(base.def * stageDefMult * (1 + (Math.pow(budget, 0.65) - 1) * 0.85) + Math.max(0, currentRing - 1) * 3.5)
  );
  const speed = Number((base.speed * stageSpdMult * modSpdMult).toFixed(2));
  const crit = Math.min(0.45, Number((base.crit + stageIndex * 0.015).toFixed(3)));
  const scale = Number((base.scale * stageScaleMult + modScaleBonus).toFixed(2));
  const xpValue = Math.max(
    5,
    Math.round(base.xpValue * (1 + stageIndex * 0.35) * Math.pow(budget, 0.85) * (1 + modifiers.length * 0.35))
  );

  return {
    maxHp,
    atk,
    def,
    speed,
    crit,
    scale,
    xpValue,
    ringDistance,
    mapDistance: ringDistance,
    effectivePower: Number(effectivePower.toFixed(3)),
  };
}
