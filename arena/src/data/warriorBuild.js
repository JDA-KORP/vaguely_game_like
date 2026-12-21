/**
 * Pure Data Layer: Warrior Rework Build Pool, Archetypes & Loadout Presets
 * Zero DOM/browser globals — safe for Node.js, workers, and shard servers.
 */

import { SKILL_RESOURCE_RULES } from './resources.js';

export const WARRIOR_ARCHETYPES = Object.freeze({
  TANK: 'tank',
  BERSERKER: 'berserker',
  HYBRID: 'hybrid',
});

export const WARRIOR_SKILL_POOL = Object.freeze([
  Object.freeze({
    id: 'rallying_roar',
    name: 'Rallying Roar',
    archetype: WARRIOR_ARCHETYPES.TANK,
    archetypeLabel: 'Rage Tank',
    cooldown: 5.0,
    unlockLevel: 1,
    motion: 'cast_raise',
    ...SKILL_RESOURCE_RULES.rallying_roar,
    description: 'War cry aura granting +ATK / +DEF to you and your companion.',
    primitives: Object.freeze([
      Object.freeze({
        type: 'aura_ring',
        radius: 3.8,
        color: '#f5c542',
        buffType: 'rally',
        duration: 6.5,
        applyToPartner: true,
        label: '+ATK / +DEF',
      }),
    ]),
  }),
  Object.freeze({
    id: 'iron_bastion',
    name: 'Iron Bastion',
    archetype: WARRIOR_ARCHETYPES.TANK,
    archetypeLabel: 'Rage Tank',
    cooldown: 5.5,
    unlockLevel: 2,
    motion: 'cast_raise',
    ...SKILL_RESOURCE_RULES.iron_bastion,
    description: 'Raises an iron ward (+DEF), barrier shield, and thorns aura.',
    primitives: Object.freeze([
      Object.freeze({
        type: 'aura_ring',
        radius: 3.4,
        color: '#60a5fa',
        buffType: 'ironWard',
        duration: 5.5,
        shieldPct: 0.22,
        thorns: true,
        applyToPartner: true,
        label: '+DEF / SHIELD',
      }),
    ]),
  }),
  Object.freeze({
    id: 'earthshatter',
    name: 'Earthshatter',
    archetype: WARRIOR_ARCHETYPES.TANK,
    archetypeLabel: 'Rage Tank',
    cooldown: 3.6,
    unlockLevel: 4,
    motion: 'lunge_forward',
    ...SKILL_RESOURCE_RULES.earthshatter,
    description: 'Frontal fissure slam that stuns foes and detonates the ground.',
    primitives: Object.freeze([
      Object.freeze({
        type: 'arc_sweep',
        radius: 4.0,
        angleSpan: 1.45,
        colorStart: '#f5c542',
        colorEnd: '#b45309',
        dmgMult: 2.2,
        kb: 8.5,
        stun: 1.6,
        shake: 7,
      }),
      Object.freeze({
        type: 'summon_or_detonate',
        mode: 'detonate',
        offsetForward: 1.6,
        radius: 2.6,
        color: '#d97706',
        dmgMult: 0.5,
        particles: 16,
      }),
    ]),
  }),
  Object.freeze({
    id: 'hatchet_toss',
    name: 'Hatchet Toss',
    archetype: WARRIOR_ARCHETYPES.BERSERKER,
    archetypeLabel: 'Berserker',
    cooldown: 1.5,
    unlockLevel: 1,
    motion: 'lunge_forward',
    ...SKILL_RESOURCE_RULES.hatchet_toss,
    description: 'Hurls a heavy axe that chills and slows struck enemies.',
    primitives: Object.freeze([
      Object.freeze({
        type: 'projectile_volley',
        count: 1,
        spread: 0,
        speed: 11.2,
        icon: 'axe',
        color: '#cbd5e1',
        trailColor: '#94a3b8',
        dmgMult: 1.25,
        proc: Object.freeze({ type: 'chill', chance: 1.0, label: 'SLOW' }),
        life: 1.1,
      }),
    ]),
  }),
  Object.freeze({
    id: 'twisted_strike',
    name: 'Twisted Strike',
    archetype: WARRIOR_ARCHETYPES.BERSERKER,
    archetypeLabel: 'Berserker',
    cooldown: 2.3,
    unlockLevel: 2,
    motion: 'spin_360',
    spinStyle: 'upright_horizontal',
    targetCountScaling: Object.freeze({
      bonusPerExtraTarget: 0.18,
      maxBonus: 0.90,
    }),
    ...SKILL_RESOURCE_RULES.twisted_strike,
    description: 'Upright 360° whirlwind sweep; gains +18% damage per extra target (up to +90%).',
    primitives: Object.freeze([
      Object.freeze({
        type: 'arc_sweep',
        radius: 3.1,
        angleSpan: Math.PI * 2,
        colorStart: '#ff9f43',
        colorEnd: '#e64855',
        dmgMult: 1.55,
        kb: 5.8,
        spinBurst: true,
        targetCountScaling: Object.freeze({
          bonusPerExtraTarget: 0.18,
          maxBonus: 0.90,
        }),
      }),
    ]),
  }),
  Object.freeze({
    id: 'savage_execute',
    name: 'Savage Execute',
    archetype: WARRIOR_ARCHETYPES.BERSERKER,
    archetypeLabel: 'Berserker',
    cooldown: 3.2,
    unlockLevel: 6,
    motion: 'lunge_forward',
    ...SKILL_RESOURCE_RULES.savage_execute,
    description: 'Brutal finisher dealing bonus damage to low-HP or bleeding enemies.',
    primitives: Object.freeze([
      Object.freeze({
        type: 'arc_sweep',
        radius: 2.8,
        angleSpan: 1.25,
        colorStart: '#fda4af',
        colorEnd: '#be123c',
        dmgMult: 2.35,
        kb: 6.5,
        executeBonus: 0.5,
        bleedBonus: 0.35,
        proc: Object.freeze({ type: 'bleed', chance: 0.65, label: 'BLEED' }),
        shake: 5,
      }),
    ]),
  }),
]);

export const WARRIOR_SKILL_MAP = Object.freeze(
  Object.fromEntries(WARRIOR_SKILL_POOL.map((skill) => [skill.id, skill]))
);

export const WARRIOR_LOADOUT_PRESETS = Object.freeze({
  tank: Object.freeze(['rallying_roar', 'iron_bastion', 'earthshatter', 'twisted_strike']),
  berserker: Object.freeze(['hatchet_toss', 'twisted_strike', 'savage_execute', 'rallying_roar']),
  hybrid: Object.freeze(['hatchet_toss', 'twisted_strike', 'rallying_roar', 'earthshatter']),
});

/**
 * Resolves a preset name or candidate skill ID list into a validated
 * 4-element array of unique Warrior skill IDs.
 * @param {string|string[]} [presetOrIds]
 * @returns {string[]}
 */
export function resolveWarriorLoadout(presetOrIds) {
  if (typeof presetOrIds === 'string') {
    const preset = WARRIOR_LOADOUT_PRESETS[presetOrIds] || WARRIOR_LOADOUT_PRESETS.hybrid;
    return [...preset];
  }

  const out = [];
  if (Array.isArray(presetOrIds)) {
    for (const id of presetOrIds) {
      if (typeof id === 'string' && WARRIOR_SKILL_MAP[id] && !out.includes(id)) {
        out.push(id);
        if (out.length === 4) return out;
      }
    }
  }

  for (const fallbackId of WARRIOR_LOADOUT_PRESETS.hybrid) {
    if (!out.includes(fallbackId)) {
      out.push(fallbackId);
      if (out.length === 4) return out;
    }
  }

  for (const skill of WARRIOR_SKILL_POOL) {
    if (!out.includes(skill.id)) {
      out.push(skill.id);
      if (out.length === 4) return out;
    }
  }

  return out;
}
