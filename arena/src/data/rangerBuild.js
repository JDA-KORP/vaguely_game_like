/**
 * Pure Data Layer: Ranger Rework Build Pool, Archetypes & Loadout Presets
 * Zero DOM/browser globals — safe for Node.js, workers, and shard servers.
 *
 * Structured into 2 clean 4-tier branches (Pet / Support & Marksman Damage)
 * with explicit `treeTier` and `synergyTags` metadata for future skill tree integration.
 */

import { SKILL_RESOURCE_RULES } from './resources.js';

export const RANGER_ARCHETYPES = Object.freeze({
  PET_SUPPORT: 'pet_support',
  DAMAGE: 'damage',
  HYBRID: 'hybrid',
});

export const RANGER_SKILL_POOL = Object.freeze([
  // --- PET / BEASTMASTER SUPPORT BRANCH (Tiers 1–4) ---
  Object.freeze({
    id: 'beast_command',
    name: 'Beast Command',
    archetype: RANGER_ARCHETYPES.PET_SUPPORT,
    archetypeLabel: 'Pet / Support',
    treeTier: 1,
    synergyTags: Object.freeze(['pet', 'buff', 'command']),
    cooldown: 5.2,
    unlockLevel: 1,
    motion: 'cast_raise',
    ...SKILL_RESOURCE_RULES.beast_command,
    description: 'Empowers you & your pet (+ATK, +ATK SPD, heal/shield) and commands your pet to immediately fire its Signature attack.',
    primitives: Object.freeze([
      Object.freeze({
        type: 'aura_ring',
        radius: 4.2,
        color: '#34d399',
        buffType: 'beastCommand',
        duration: 6.5,
        healPct: 0.14,
        shieldPct: 0.18,
        applyToPartner: true,
        commandPetSignature: true,
        vfxStyle: 'beast_command',
        label: 'BEAST COMMAND',
      }),
    ]),
  }),
  Object.freeze({
    id: 'bear_trap',
    name: 'Bear Trap',
    archetype: RANGER_ARCHETYPES.PET_SUPPORT,
    archetypeLabel: 'Pet / Support',
    treeTier: 2,
    synergyTags: Object.freeze(['trap', 'root', 'mark', 'bleed']),
    cooldown: 2.4,
    unlockLevel: 2,
    motion: 'cast_raise',
    ...SKILL_RESOURCE_RULES.bear_trap,
    description: 'Tosses a steel jaw trap toward aim (up to 4.5m) that roots (2.6s), bleeds, and applies Hunter\'s Mark (+25% dmg taken).',
    primitives: Object.freeze([
      Object.freeze({
        type: 'ground_zone',
        zoneType: 'trap',
        targetAim: true,
        maxRange: 4.5,
        radius: 1.75,
        duration: 12.0,
        tickRate: 0.2,
        color: '#f97316',
        dmgMult: 1.2,
        rootDuration: 2.6,
        bleed: true,
        markDuration: 5.5,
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
    treeTier: 3,
    synergyTags: Object.freeze(['snare', 'shred', 'focus_return']),
    cooldown: 3.4,
    unlockLevel: 4,
    motion: 'cast_raise',
    ...SKILL_RESOURCE_RULES.crippling_snare,
    description: 'Throws barbed briar snares that Slow, Weaken, and Shred armor; pet strikes inside restore +5 Focus.',
    primitives: Object.freeze([
      Object.freeze({
        type: 'ground_zone',
        zoneType: 'snare',
        targetAim: true,
        radius: 3.0,
        duration: 5.0,
        tickRate: 0.5,
        color: '#2dd4bf',
        dmgMult: 0.5,
        slow: true,
        weaken: true,
        armorShred: true,
        snareFocusOnPetHit: 5,
        label: 'BRIAR SNARE',
      }),
    ]),
  }),
  Object.freeze({
    id: 'pack_hunt',
    name: 'Pack Hunt',
    archetype: RANGER_ARCHETYPES.PET_SUPPORT,
    archetypeLabel: 'Pet / Support',
    treeTier: 4,
    synergyTags: Object.freeze(['pet', 'aoe', 'mark_payoff']),
    cooldown: 4.2,
    unlockLevel: 6,
    motion: 'cast_raise',
    ...SKILL_RESOURCE_RULES.pack_hunt,
    description: 'Calls a spectral ambush matching your active pet (Falcon storm / Wolf pack / Bear maul); +35% dmg vs Marked or Snared foes.',
    primitives: Object.freeze([
      Object.freeze({
        type: 'pack_hunt',
        targetAim: true,
        maxRange: 5.8,
        radius: 3.2,
        dmgMult: 2.05,
        markedOrSnaredBonus: 0.35,
        color: '#34d399',
        shake: 6,
        label: 'PACK HUNT',
      }),
    ]),
  }),

  // --- MARKSMAN / DAMAGE BRANCH (Tiers 1–4) ---
  Object.freeze({
    id: 'split_volley',
    name: 'Split Volley',
    archetype: RANGER_ARCHETYPES.DAMAGE,
    archetypeLabel: 'Damage',
    treeTier: 1,
    synergyTags: Object.freeze(['volley', 'mark', 'kite']),
    cooldown: 2.0,
    unlockLevel: 1,
    motion: 'backstep',
    ...SKILL_RESOURCE_RULES.split_volley,
    description: 'Vaults backward firing a 5-arrow emerald fan; center arrows apply Hunter\'s Mark (+25% dmg taken) for 5.5s.',
    primitives: Object.freeze([
      Object.freeze({
        type: 'projectile_volley',
        count: 5,
        spread: 0.72,
        speed: 13.0,
        icon: 'arrow',
        color: '#86efac',
        trailColor: '#4ade80',
        dmgMult: 0.96,
        markCenter: true,
        vfxStyle: 'bow_fan',
        life: 1.1,
      }),
    ]),
  }),
  Object.freeze({
    id: 'piercing_snipe',
    name: 'Piercing Snipe',
    archetype: RANGER_ARCHETYPES.DAMAGE,
    archetypeLabel: 'Damage',
    treeTier: 2,
    synergyTags: Object.freeze(['snipe', 'crit', 'mark_payoff', 'pierce']),
    cooldown: 2.6,
    unlockLevel: 2,
    motion: 'lunge_forward',
    ...SKILL_RESOURCE_RULES.piercing_snipe,
    description: 'Sonic piercing rail-arrow with +25% Crit, heavy knockback, and +35% bonus dmg vs Marked, Rooted, or Slowed targets.',
    primitives: Object.freeze([
      Object.freeze({
        type: 'projectile_volley',
        count: 1,
        spread: 0,
        speed: 17.8,
        icon: 'arrow',
        color: '#fde047',
        trailColor: '#4ade80',
        dmgMult: 2.25,
        critBonus: 0.25,
        snipeBonus: 0.35,
        isSnipe: true,
        pierce: true,
        kb: 5.5,
        life: 1.25,
      }),
    ]),
  }),
  Object.freeze({
    id: 'hunting_pace',
    name: 'Hunting Pace',
    archetype: RANGER_ARCHETYPES.DAMAGE,
    archetypeLabel: 'Damage',
    treeTier: 3,
    synergyTags: Object.freeze(['generator', 'haste', 'crit_focus']),
    cooldown: 6.2,
    unlockLevel: 4,
    motion: 'cast_raise',
    ...SKILL_RESOURCE_RULES.hunting_pace,
    description: 'Restores +25 Focus and enters Hunter\'s Stride (6s): +28% SPD, +35% ATK SPD, and Crits restore +6 Focus.',
    primitives: Object.freeze([
      Object.freeze({
        type: 'aura_ring',
        radius: 3.0,
        color: '#4ade80',
        buffType: 'pace',
        duration: 6.0,
        applyToPartner: true,
        vfxStyle: 'hunting_pace',
        label: '+25 FOC · HUNTING PACE',
      }),
    ]),
  }),
  Object.freeze({
    id: 'raining_volley',
    name: 'Raining Volley',
    archetype: RANGER_ARCHETYPES.DAMAGE,
    archetypeLabel: 'Damage',
    treeTier: 4,
    synergyTags: Object.freeze(['aoe', 'barrage', 'mark_payoff']),
    cooldown: 3.8,
    unlockLevel: 6,
    motion: 'cast_raise',
    ...SKILL_RESOURCE_RULES.raining_volley,
    description: 'Sustained arrow barrage pinning the target zone; deals +25% bonus damage to Marked, Rooted, or Slowed enemies.',
    primitives: Object.freeze([
      Object.freeze({
        type: 'ground_zone',
        zoneType: 'barrage',
        targetAim: true,
        radius: 3.3,
        duration: 2.8,
        tickRate: 0.28,
        color: '#4ade80',
        dmgMult: 0.78,
        markedBonus: 0.25,
        label: 'ARROW RAIN',
      }),
    ]),
  }),
]);

export const RANGER_SKILL_MAP = Object.freeze(
  Object.fromEntries(RANGER_SKILL_POOL.map((skill) => [skill.id, skill]))
);

export const RANGER_BUILD_PRESETS = Object.freeze({
  pet_support: Object.freeze(['beast_command', 'bear_trap', 'crippling_snare', 'pack_hunt']),
  damage: Object.freeze(['split_volley', 'piercing_snipe', 'hunting_pace', 'raining_volley']),
  hybrid: Object.freeze(['beast_command', 'crippling_snare', 'piercing_snipe', 'raining_volley']),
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
