/**
 * Pure Data Layer: Ranger Rework Build Pool, Archetypes & Loadout Presets
 * Zero DOM/browser globals — safe for Node.js, workers, and shard servers.
 */

import { SKILL_RESOURCE_RULES } from './resources.js';

export const RANGER_ARCHETYPES = Object.freeze({
  PET_SUPPORT: 'pet_support',
  DAMAGE: 'damage',
  HYBRID: 'hybrid',
});

export const RANGER_SKILL_POOL = Object.freeze([
  Object.freeze({
    id: 'beast_command',
    name: 'Beast Command',
    archetype: RANGER_ARCHETYPES.PET_SUPPORT,
    archetypeLabel: 'Pet / Support',
    cooldown: 5.2,
    unlockLevel: 1,
    motion: 'cast_raise',
    ...SKILL_RESOURCE_RULES.beast_command,
    description: 'Empowers you and your companion (+ATK, +ATK SPD, +Proc Chance) and heals/shields your pet.',
    primitives: Object.freeze([
      Object.freeze({
        type: 'aura_ring',
        radius: 4.0,
        color: '#34d399',
        buffType: 'beastCommand',
        duration: 6.5,
        healPct: 0.12,
        shieldPct: 0.16,
        applyToPartner: true,
        label: 'BEAST COMMAND',
      }),
    ]),
  }),
  Object.freeze({
    id: 'bear_trap',
    name: 'Bear Trap',
    archetype: RANGER_ARCHETYPES.PET_SUPPORT,
    archetypeLabel: 'Pet / Support',
    cooldown: 2.4,
    unlockLevel: 2,
    motion: 'cast_raise',
    ...SKILL_RESOURCE_RULES.bear_trap,
    description: 'Places a steel snare that roots and bleeds melee threats while your pet engages.',
    primitives: Object.freeze([
      Object.freeze({
        type: 'ground_zone',
        zoneType: 'trap',
        radius: 1.65,
        duration: 10.0,
        tickRate: 0.25,
        color: '#f97316',
        dmgMult: 0.95,
        rootDuration: 2.2,
        bleed: true,
        singleTrigger: true,
        label: 'BEAR TRAP',
      }),
    ]),
  }),
  Object.freeze({
    id: 'crippling_snare',
    name: 'Crippling Snare',
    archetype: RANGER_ARCHETYPES.PET_SUPPORT,
    archetypeLabel: 'Pet / Support',
    cooldown: 3.4,
    unlockLevel: 4,
    motion: 'cast_raise',
    ...SKILL_RESOURCE_RULES.crippling_snare,
    description: 'Deploys a targeted control zone applying Slow, Weaken, and Armor Shred to amplify Ranger and Pet damage.',
    primitives: Object.freeze([
      Object.freeze({
        type: 'ground_zone',
        zoneType: 'snare',
        targetAim: true,
        radius: 2.8,
        duration: 4.8,
        tickRate: 0.5,
        color: '#2dd4bf',
        dmgMult: 0.45,
        slow: true,
        weaken: true,
        armorShred: true,
        label: 'CRIPPLING SNARE',
      }),
    ]),
  }),
  Object.freeze({
    id: 'split_volley',
    name: 'Split Volley',
    archetype: RANGER_ARCHETYPES.DAMAGE,
    archetypeLabel: 'Damage',
    cooldown: 2.0,
    unlockLevel: 1,
    motion: 'backstep',
    ...SKILL_RESOURCE_RULES.split_volley,
    description: 'Leaps back while firing a 5-arrow fan volley.',
    primitives: Object.freeze([
      Object.freeze({
        type: 'projectile_volley',
        count: 5,
        spread: 0.72,
        speed: 12.6,
        icon: 'arrow',
        color: '#86efac',
        trailColor: '#4ade80',
        dmgMult: 0.92,
        life: 1.1,
      }),
    ]),
  }),
  Object.freeze({
    id: 'piercing_snipe',
    name: 'Piercing Snipe',
    archetype: RANGER_ARCHETYPES.DAMAGE,
    archetypeLabel: 'Damage',
    cooldown: 2.8,
    unlockLevel: 2,
    motion: 'lunge_forward',
    ...SKILL_RESOURCE_RULES.piercing_snipe,
    description: 'High-velocity piercing arrow with +25% bonus crit chance and heavy knockback.',
    primitives: Object.freeze([
      Object.freeze({
        type: 'projectile_volley',
        count: 1,
        spread: 0,
        speed: 16.5,
        icon: 'arrow',
        color: '#fde047',
        trailColor: '#4ade80',
        dmgMult: 2.15,
        critBonus: 0.25,
        pierce: true,
        kb: 5.5,
        life: 1.25,
      }),
    ]),
  }),
  Object.freeze({
    id: 'raining_volley',
    name: 'Raining Volley',
    archetype: RANGER_ARCHETYPES.DAMAGE,
    archetypeLabel: 'Damage',
    cooldown: 3.8,
    unlockLevel: 6,
    motion: 'cast_raise',
    ...SKILL_RESOURCE_RULES.raining_volley,
    description: 'Calls down a sustained barrage of arrows over the target area.',
    primitives: Object.freeze([
      Object.freeze({
        type: 'ground_zone',
        zoneType: 'barrage',
        targetAim: true,
        radius: 3.2,
        duration: 2.6,
        tickRate: 0.30,
        color: '#4ade80',
        dmgMult: 0.75,
        label: 'ARROW RAIN',
      }),
    ]),
  }),
]);

export const RANGER_SKILL_MAP = Object.freeze(
  Object.fromEntries(RANGER_SKILL_POOL.map((skill) => [skill.id, skill]))
);

export const RANGER_BUILD_PRESETS = Object.freeze({
  pet_support: Object.freeze(['beast_command', 'bear_trap', 'crippling_snare', 'split_volley']),
  damage: Object.freeze(['split_volley', 'piercing_snipe', 'raining_volley', 'bear_trap']),
  hybrid: Object.freeze(['beast_command', 'bear_trap', 'split_volley', 'raining_volley']),
});

/**
 * Resolves a preset name or candidate skill ID list into a validated
 * 4-element array of unique Ranger skill IDs.
 * @param {string|string[]} [presetOrIds]
 * @returns {string[]}
 */
export function resolveRangerLoadout(presetOrIds) {
  if (typeof presetOrIds === 'string') {
    const preset = RANGER_BUILD_PRESETS[presetOrIds] || RANGER_BUILD_PRESETS.hybrid;
    return [...preset];
  }

  const out = [];
  if (Array.isArray(presetOrIds)) {
    for (const id of presetOrIds) {
      if (typeof id === 'string' && RANGER_SKILL_MAP[id] && !out.includes(id)) {
        out.push(id);
        if (out.length === 4) return out;
      }
    }
  }

  for (const fallbackId of RANGER_BUILD_PRESETS.hybrid) {
    if (!out.includes(fallbackId)) {
      out.push(fallbackId);
      if (out.length === 4) return out;
    }
  }

  for (const skill of RANGER_SKILL_POOL) {
    if (!out.includes(skill.id)) {
      out.push(skill.id);
      if (out.length === 4) return out;
    }
  }

  return out;
}
