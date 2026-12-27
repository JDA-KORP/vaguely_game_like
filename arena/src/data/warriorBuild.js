/**
 * Pure Data Layer: Warrior Rework Build Pool, Archetypes & Loadout Presets
 * Zero DOM/browser globals — safe for Node.js, workers, and shard servers.
 *
 * Structured into 2 clean 4-tier branches (Rage Tank & Berserker) with explicit
 * `treeTier` and `synergyTags` metadata so a future progression skill tree can
 * attach directly onto each skill node.
 */

import { SKILL_RESOURCE_RULES } from './resources.js';

export const WARRIOR_ARCHETYPES = Object.freeze({
  TANK: 'tank',
  BERSERKER: 'berserker',
  HYBRID: 'hybrid',
});

export const WARRIOR_SKILL_POOL = Object.freeze([
  // --- RAGE TANK / JUGGERNAUT BRANCH (Tiers 1–4) ---
  Object.freeze({
    id: 'rallying_roar',
    name: 'Rallying Roar',
    archetype: WARRIOR_ARCHETYPES.TANK,
    archetypeLabel: 'Rage Tank',
    treeTier: 1,
    synergyTags: Object.freeze(['generator', 'buff', 'taunt']),
    cooldown: 5.5,
    unlockLevel: 1,
    motion: 'cast_raise',
    ...SKILL_RESOURCE_RULES.rallying_roar,
    description: 'Bellows a war cry generating +28 Rage, taunting nearby foes, and granting +25% ATK / +20% DEF.',
    primitives: Object.freeze([
      Object.freeze({
        type: 'aura_ring',
        radius: 4.8,
        color: '#f5c542',
        buffType: 'rally',
        duration: 6.5,
        tauntRadius: 4.8,
        tauntDuration: 4.0,
        applyToPartner: true,
        vfxStyle: 'warcry',
        label: '+28 RAGE · WAR CRY',
      }),
    ]),
  }),
  Object.freeze({
    id: 'iron_bastion',
    name: 'Iron Bastion',
    archetype: WARRIOR_ARCHETYPES.TANK,
    archetypeLabel: 'Rage Tank',
    treeTier: 2,
    synergyTags: Object.freeze(['shield', 'thorns', 'def_scaling']),
    cooldown: 5.5,
    unlockLevel: 2,
    motion: 'cast_raise',
    ...SKILL_RESOURCE_RULES.iron_bastion,
    description: 'Raises orbiting spiked bulwarks (+35% DEF, 26% max HP shield) and reflects Thorns damage + +6 Rage when struck.',
    primitives: Object.freeze([
      Object.freeze({
        type: 'aura_ring',
        radius: 3.4,
        color: '#60a5fa',
        buffType: 'ironWard',
        duration: 6.0,
        shieldPct: 0.26,
        thorns: true,
        applyToPartner: true,
        vfxStyle: 'iron_bastion',
        label: 'IRON BASTION · THORNS',
      }),
    ]),
  }),
  Object.freeze({
    id: 'titans_grasp',
    name: "Titan's Grasp",
    archetype: WARRIOR_ARCHETYPES.TANK,
    archetypeLabel: 'Rage Tank',
    treeTier: 3,
    synergyTags: Object.freeze(['pull', 'shred', 'setup']),
    cooldown: 3.4,
    unlockLevel: 4,
    motion: 'cast_raise',
    ...SKILL_RESOURCE_RULES.titans_grasp,
    description: 'Seismic shockwave stomp that yanks surrounding foes inward and shreds their armor for 4.5s.',
    primitives: Object.freeze([
      Object.freeze({
        type: 'aura_ring',
        radius: 3.9,
        color: '#f59e0b',
        dmgMult: 1.25,
        pullStrength: 2.35,
        kb: 0,
        shake: 5,
        vfxStyle: 'titan_grasp',
        proc: Object.freeze({ type: 'shred', chance: 1.0, duration: 4.5, label: 'SHRED' }),
        label: "TITAN'S GRASP",
      }),
    ]),
  }),
  Object.freeze({
    id: 'earthshatter',
    name: 'Earthshatter',
    archetype: WARRIOR_ARCHETYPES.TANK,
    archetypeLabel: 'Rage Tank',
    treeTier: 4,
    synergyTags: Object.freeze(['stun', 'def_payoff', 'shield_payoff']),
    cooldown: 3.8,
    unlockLevel: 6,
    motion: 'lunge_forward',
    ...SKILL_RESOURCE_RULES.earthshatter,
    description: 'Fissure slam scaling with +120% DEF and +35% Shield, stunning foes before erupting stone spikes.',
    primitives: Object.freeze([
      Object.freeze({
        type: 'arc_sweep',
        radius: 4.2,
        angleSpan: 1.5,
        colorStart: '#fde047',
        colorEnd: '#b45309',
        slashStyle: 'earthshatter',
        dmgMult: 2.1,
        defScale: 1.2,
        shieldScale: 0.35,
        kb: 1.5,
        stun: 1.6,
        shake: 7,
      }),
      Object.freeze({
        type: 'summon_or_detonate',
        mode: 'detonate',
        offsetForward: 1.8,
        radius: 2.7,
        color: '#f59e0b',
        dmgMult: 0.65,
        defScale: 0.5,
        kb: 1.2,
        vfxStyle: 'earth_eruption',
        particles: 16,
      }),
    ]),
  }),

  // --- BERSERKER BRANCH (Tiers 1–4) ---
  Object.freeze({
    id: 'hatchet_toss',
    name: 'Rending Hatchet',
    archetype: WARRIOR_ARCHETYPES.BERSERKER,
    archetypeLabel: 'Berserker',
    treeTier: 1,
    synergyTags: Object.freeze(['bleed', 'pull', 'opener']),
    cooldown: 1.4,
    unlockLevel: 1,
    motion: 'lunge_forward',
    ...SKILL_RESOURCE_RULES.hatchet_toss,
    description: 'Hurls a barbed war-axe that inflicts Bleed (4.5s) and yanks struck enemies toward melee range.',
    primitives: Object.freeze([
      Object.freeze({
        type: 'projectile_volley',
        count: 1,
        spread: 0,
        speed: 12.6,
        icon: 'axe_rending',
        color: '#f43f5e',
        trailColor: '#fb7185',
        dmgMult: 1.35,
        pullToCaster: 1.55,
        proc: Object.freeze({ type: 'bleed', chance: 1.0, duration: 4.5, label: 'BLEED' }),
        life: 1.05,
      }),
    ]),
  }),
  Object.freeze({
    id: 'twisted_strike',
    name: 'Twisted Strike',
    archetype: WARRIOR_ARCHETYPES.BERSERKER,
    archetypeLabel: 'Berserker',
    treeTier: 2,
    synergyTags: Object.freeze(['bleed', 'aoe', 'pull']),
    cooldown: 2.2,
    unlockLevel: 2,
    motion: 'spin_360',
    spinStyle: 'upright_horizontal',
    targetCountScaling: Object.freeze({
      bonusPerExtraTarget: 0.18,
      maxBonus: 0.90,
    }),
    ...SKILL_RESOURCE_RULES.twisted_strike,
    description: '360° whirlwind drawing foes inward, inflicting Bleed (4.5s), and gaining +18% dmg per extra target (max +90%).',
    primitives: Object.freeze([
      Object.freeze({
        type: 'arc_sweep',
        radius: 3.25,
        angleSpan: Math.PI * 2,
        colorStart: '#ff9f43',
        colorEnd: '#e11d48',
        slashStyle: 'whirlwind',
        dmgMult: 1.55,
        kb: 0,
        pullStrength: 0.75,
        spinBurst: true,
        proc: Object.freeze({ type: 'bleed', chance: 1.0, duration: 4.5, label: 'BLEED' }),
        targetCountScaling: Object.freeze({
          bonusPerExtraTarget: 0.18,
          maxBonus: 0.90,
        }),
      }),
    ]),
  }),
  Object.freeze({
    id: 'bloodlust',
    name: 'Bloodlust',
    archetype: WARRIOR_ARCHETYPES.BERSERKER,
    archetypeLabel: 'Berserker',
    treeTier: 3,
    synergyTags: Object.freeze(['generator', 'frenzy', 'bleed_payoff']),
    cooldown: 6.0,
    unlockLevel: 4,
    motion: 'cast_raise',
    ...SKILL_RESOURCE_RULES.bloodlust,
    description: 'Ignites crimson frenzy generating +20 Rage: +30% ATK SPD, +20% CRIT, +18% SPD, and heals 4% HP on bleeding hits.',
    primitives: Object.freeze([
      Object.freeze({
        type: 'aura_ring',
        radius: 3.2,
        color: '#f43f5e',
        buffType: 'bloodlust',
        duration: 6.0,
        vfxStyle: 'bloodlust',
        label: '+20 RAGE · BLOODLUST',
      }),
    ]),
  }),
  Object.freeze({
    id: 'savage_execute',
    name: 'Savage Execute',
    archetype: WARRIOR_ARCHETYPES.BERSERKER,
    archetypeLabel: 'Berserker',
    treeTier: 4,
    synergyTags: Object.freeze(['execute', 'bleed_payoff', 'reset']),
    cooldown: 3.0,
    unlockLevel: 6,
    motion: 'lunge_forward',
    ...SKILL_RESOURCE_RULES.savage_execute,
    description: 'Guillotine cleave dealing +50% vs <=35% HP and +40% vs Bleeding foes; kills refund 14 Rage & 40% cooldown.',
    primitives: Object.freeze([
      Object.freeze({
        type: 'arc_sweep',
        radius: 3.1,
        angleSpan: 1.35,
        colorStart: '#fda4af',
        colorEnd: '#be123c',
        slashStyle: 'savage_execute',
        dmgMult: 2.45,
        kb: 2.0,
        executeBonus: 0.50,
        bleedBonus: 0.40,
        killRageRefund: 14,
        killCdRefundPct: 0.40,
        proc: Object.freeze({ type: 'bleed', chance: 1.0, duration: 4.5, label: 'BLEED' }),
        shake: 7,
      }),
    ]),
  }),
]);

export const WARRIOR_SKILL_MAP = Object.freeze(
  Object.fromEntries(WARRIOR_SKILL_POOL.map((skill) => [skill.id, skill]))
);

export const WARRIOR_LOADOUT_PRESETS = Object.freeze({
  tank: Object.freeze(['rallying_roar', 'iron_bastion', 'titans_grasp', 'earthshatter']),
  berserker: Object.freeze(['hatchet_toss', 'twisted_strike', 'bloodlust', 'savage_execute']),
  hybrid: Object.freeze(['rallying_roar', 'twisted_strike', 'earthshatter', 'savage_execute']),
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
