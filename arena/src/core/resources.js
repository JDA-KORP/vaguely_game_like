/**
 * Pure Core Logic Layer: Class Resource State & Skill Affordability
 * Zero DOM/browser globals — deterministic functions on plain state objects.
 */

import { getClassResourceConfig } from '../data/resources.js';

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

/**
 * Creates initial mutable resource state for a class.
 * @param {string} classId
 */
export function createResourceState(classId) {
  const cfg = getClassResourceConfig(classId);
  return {
    type: cfg.type,
    label: cfg.label,
    current: cfg.start,
    max: cfg.max,
    regen: cfg.regen,
    gainOnHit: cfg.gainOnHit,
    color: cfg.color,
  };
}

/**
 * Applies passive regen or Rage decay over dt seconds.
 * @param {object} state
 * @param {number} dt
 * @returns {number} updated current resource value
 */
export function tickResource(state, dt) {
  if (!state || dt <= 0) return state ? state.current : 0;
  state.current = clamp(state.current + state.regen * dt, 0, state.max);
  return state.current;
}

/**
 * Adds hit-based resource gain for rage, mana, or focus.
 * @param {object} state
 * @param {number} [multiplier=0.35]
 * @param {number} [rageGainMult=1.0]
 * @returns {number} delta added
 */
export function applyHitResourceGain(state, multiplier = 0.52, rageGainMult = 1.0) {
  if (!state || state.type === 'momentum') return 0;
  const gain = (state.gainOnHit || 0) * multiplier * Math.max(0.5, rageGainMult);
  if (gain <= 0) return 0;
  const prev = state.current;
  state.current = clamp(prev + gain, 0, state.max);
  return state.current - prev;
}

/**
 * Checks whether a skill/action can be afforded with current resources.
 * Never hard-locks consumeMomentum skills when current === 0.
 * @param {object} state
 * @param {object|null} rule
 * @param {number} [rageCostMult=1.0]
 * @returns {{ ok: boolean, reason?: string }}
 */
export function canAffordSkill(state, rule, rageCostMult = 1.0) {
  if (!rule || !rule.cost) return { ok: true };
  if (!state) return { ok: false, reason: 'No resource state' };
  const effectiveCost =
    state.type !== 'momentum' && rule.cost
      ? Math.max(1, Math.round(rule.cost * Math.max(0.45, rageCostMult)))
      : rule.cost;
  if (state.current >= effectiveCost) return { ok: true };
  return { ok: false, reason: `Need ${effectiveCost} ${state.label}` };
}

/**
 * Applies resource cost, gains, and Momentum empowerment for a skill/action.
 * @param {object} state
 * @param {object|null} rule
 * @param {{ rageGainMult?: number, rageCostMult?: number }} [opts]
 * @returns {{ spent: number, gained: number, momentumSpent: number, atkMult: number, extraProjectiles: number, extraHits: number }}
 */
export function applySkillResource(
  state,
  rule,
  { rageGainMult = 1.0, rageCostMult = 1.0 } = {}
) {
  const result = {
    spent: 0,
    gained: 0,
    momentumSpent: 0,
    atkMult: 1,
    extraProjectiles: 0,
    extraHits: 0,
  };
  if (!state || !rule) return result;
  const gainMult = Math.max(0.5, rageGainMult);
  const costMult = Math.max(0.45, rageCostMult);

  if (rule.cost) {
    const effectiveCost =
      state.type !== 'momentum'
        ? Math.max(1, Math.round(rule.cost * costMult))
        : rule.cost;
    const prev = state.current;
    state.current = Math.max(0, prev - effectiveCost);
    result.spent = prev - state.current;
  }

  if (rule.rageGain) {
    const effectiveGain = +(rule.rageGain * gainMult).toFixed(2);
    const prev = state.current;
    state.current = Math.min(state.max, prev + effectiveGain);
    result.gained += state.current - prev;
  }

  if (rule.focusGain) {
    const effectiveGain = +(rule.focusGain * gainMult).toFixed(2);
    const prev = state.current;
    state.current = Math.min(state.max, prev + effectiveGain);
    result.gained += state.current - prev;
  }

  if (rule.manaGain) {
    const effectiveGain = +(rule.manaGain * gainMult).toFixed(2);
    const prev = state.current;
    state.current = Math.min(state.max, prev + effectiveGain);
    result.gained += state.current - prev;
  }

  if (rule.momentumGain) {
    const prev = state.current;
    state.current = Math.min(state.max, prev + rule.momentumGain);
    result.gained += state.current - prev;
  }

  if (rule.consumeMomentum && state.current > 0) {
    const momentumSpent = Math.min(5, Math.floor(state.current));
    state.current -= momentumSpent;
    result.momentumSpent = momentumSpent;
    const atkPerPoint = rule.empowerAtkPerPoint ?? 0.18;
    result.atkMult = 1 + momentumSpent * atkPerPoint;
    result.extraProjectiles = rule.empowerExtraProjectiles
      ? momentumSpent * rule.empowerExtraProjectiles
      : 0;
    result.extraHits = rule.empowerExtraHits
      ? Math.floor(momentumSpent * rule.empowerExtraHits)
      : 0;
  }

  return result;
}
