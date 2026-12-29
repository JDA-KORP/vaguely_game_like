/**
 * Pure Data Layer: Cleric Rework Build Pool, Archetypes & Loadout Presets
 * Zero DOM/browser globals — safe for Node.js, workers, and shard servers.
 *
 * Structured into 2 clean 4-tier branches (Sanctum Support & Solar Wrath)
 * with explicit `treeTier` and `synergyTags` metadata for future skill tree integration.
 */

import { SKILL_RESOURCE_RULES } from './resources.js';

export const CLERIC_ARCHETYPES = Object.freeze({
  SANCTUM: 'sanctum',
  WRATH: 'wrath',
  HYBRID: 'hybrid',
});

export const CLERIC_SKILL_POOL = Object.freeze([
  // --- SANCTUM / SUPPORT BRANCH (Tiers 1–4) ---
  Object.freeze({
    id: 'radiant_mend',
    name: 'Radiant Mend',
    archetype: CLERIC_ARCHETYPES.SANCTUM,
    archetypeLabel: 'Sanctum',
    treeTier: 1,
    synergyTags: Object.freeze(['heal', 'shield', 'pulse', 'tome']),
    cooldown: 2.4,
    unlockLevel: 1,
    motion: 'cast_raise',
    ...SKILL_RESOURCE_RULES.radiant_mend,
    description: 'INT-scaled heal for you & Sanctum Tome; overheal converts to a radiant Shield and releases a purifying pulse that damages & knocks back foes.',
    primitives: Object.freeze([
      Object.freeze({
        type: 'direct_heal',
        baseHeal: 45,
        intScale: 0.75,
        overhealToShield: true,
        pulseRadius: 3.4,
        pulseDmgMult: 0.25,
        pulseIntScale: 0.95,
        pulseKb: 4.5,
        radius: 3.4,
        color: '#fde047',
        applyToPartner: true,
        label: 'RADIANT MEND',
      }),
    ]),
  }),
  Object.freeze({
    id: 'divine_blessing',
    name: 'Divine Blessing',
    archetype: CLERIC_ARCHETYPES.SANCTUM,
    archetypeLabel: 'Sanctum',
    treeTier: 2,
    synergyTags: Object.freeze(['generator', 'buff', 'tome']),
    cooldown: 5.5,
    unlockLevel: 2,
    motion: 'war_cry',
    ...SKILL_RESOURCE_RULES.divine_blessing,
    description: 'Restores +22 Mana and calls down heaven\'s light, empowering both you and Sanctum Tome (+15% all stats for 8s).',
    primitives: Object.freeze([
      Object.freeze({
        type: 'aura_ring',
        radius: 3.6,
        color: '#f5c542',
        buffType: 'divineBlessing',
        duration: 8.0,
        applyToPartner: true,
        vfxStyle: 'divine_blessing',
        label: '+22 MP · BLESSED',
      }),
    ]),
  }),
  Object.freeze({
    id: 'consecrated_ground',
    name: 'Consecrated Ground',
    archetype: CLERIC_ARCHETYPES.SANCTUM,
    archetypeLabel: 'Sanctum',
    treeTier: 3,
    synergyTags: Object.freeze(['zone', 'heal', 'burn', 'mana_return']),
    cooldown: 4.0,
    unlockLevel: 4,
    motion: 'ground_plant',
    ...SKILL_RESOURCE_RULES.consecrated_ground,
    description: 'Consecrates sacred runes at aim (5s) that heal you & Tome, Slow and Burn enemies inside, and refund +4 Mana on hits inside.',
    primitives: Object.freeze([
      Object.freeze({
        type: 'ground_zone',
        zoneType: 'consecrated',
        targetAim: true,
        radius: 3.2,
        duration: 5.0,
        tickRate: 0.55,
        color: '#fbbf24',
        dmgMult: 0.20,
        intScale: 0.72,
        healPerTickPct: 0.04,
        slow: true,
        burnDuration: 3.5,
        manaOnHitInside: 4,
        label: 'CONSECRATED',
      }),
    ]),
  }),
  Object.freeze({
    id: 'sanctuary_aegis',
    name: 'Sanctuary Aegis',
    archetype: CLERIC_ARCHETYPES.SANCTUM,
    archetypeLabel: 'Sanctum',
    treeTier: 4,
    synergyTags: Object.freeze(['immunity', 'tome', 'aoe', 'command']),
    cooldown: 6.2,
    unlockLevel: 6,
    motion: 'shield_thrust',
    ...SKILL_RESOURCE_RULES.sanctuary_aegis,
    description: 'Wraps you in an Immunity Bubble (2.6s), blasts foes back with holy light (ATK + INT), and commands Sanctum Tome to fire a 3-bolt radiant volley.',
    primitives: Object.freeze([
      Object.freeze({
        type: 'aura_ring',
        radius: 3.8,
        color: '#fef08a',
        bubbleDuration: 2.6,
        dmgMult: 0.30,
        intScale: 1.55,
        kb: 6.8,
        shake: 5,
        applyToPartner: true,
        commandPetSignature: true,
        vfxStyle: 'sanctuary_aegis',
        label: 'SANCTUARY AEGIS',
      }),
    ]),
  }),

  // --- SOLAR WRATH / SMITE BRANCH (Tiers 1–4) ---
  Object.freeze({
    id: 'ranged_smite',
    name: 'Ranged Smite',
    archetype: CLERIC_ARCHETYPES.WRATH,
    archetypeLabel: 'Solar Wrath',
    treeTier: 1,
    synergyTags: Object.freeze(['smite', 'burn', 'burn_payoff']),
    cooldown: 2.0,
    unlockLevel: 1,
    motion: 'throw_cast',
    ...SKILL_RESOURCE_RULES.ranged_smite,
    description: 'Hurls a blazing Sunlance (ATK + INT) that Burns foes (4s) and deals +25% bonus Smite damage against already-Burning targets.',
    primitives: Object.freeze([
      Object.freeze({
        type: 'projectile_volley',
        count: 1,
        spread: 0,
        speed: 14.8,
        icon: 'sunlance',
        color: '#fde047',
        trailColor: '#fef9c3',
        dmgMult: 0.30,
        intScale: 1.75,
        burnBonus: 0.25,
        proc: Object.freeze({ type: 'burn', chance: 1.0, duration: 4.0, label: 'BURN' }),
        kb: 3.8,
        life: 1.15,
      }),
    ]),
  }),
  Object.freeze({
    id: 'solar_hammer',
    name: 'Solar Hammer',
    archetype: CLERIC_ARCHETYPES.WRATH,
    archetypeLabel: 'Solar Wrath',
    treeTier: 2,
    synergyTags: Object.freeze(['melee', 'shred', 'stun', 'burn_payoff']),
    cooldown: 2.6,
    unlockLevel: 2,
    motion: 'overhead_slam',
    ...SKILL_RESOURCE_RULES.solar_hammer,
    description: 'Crushes enemies in a wide radiant mace arc (ATK + INT) that Shreds armor (4.5s) and Stuns (1.0s) enemies that are already Burning.',
    primitives: Object.freeze([
      Object.freeze({
        type: 'arc_sweep',
        radius: 2.95,
        angleSpan: 2.15,
        slashStyle: 'solar_hammer',
        colorStart: '#fef9c3',
        colorEnd: '#f59e0b',
        dmgMult: 1.15,
        intScale: 0.95,
        shred: 4.5,
        stunIfBurning: 1.0,
        kb: 6.2,
        shake: 4,
      }),
    ]),
  }),
  Object.freeze({
    id: 'celestial_beam',
    name: 'Celestial Beam',
    archetype: CLERIC_ARCHETYPES.WRATH,
    archetypeLabel: 'Solar Wrath',
    treeTier: 3,
    synergyTags: Object.freeze(['smite', 'aoe', 'burn_payoff', 'heal']),
    cooldown: 3.2,
    unlockLevel: 4,
    motion: 'channel_hover',
    ...SKILL_RESOURCE_RULES.celestial_beam,
    description: 'Calls down a towering sky-to-ground pillar of solar light at aim (ATK + INT); +30% dmg vs Burning foes and heals you for 15% of damage dealt.',
    primitives: Object.freeze([
      Object.freeze({
        type: 'celestial_beam',
        targetAim: true,
        maxRange: 6.0,
        radius: 2.85,
        dmgMult: 0.40,
        intScale: 2.35,
        burnBonus: 0.30,
        burnDuration: 4.0,
        healPctOfDmg: 0.15,
        color: '#fde047',
        kb: 4.2,
        shake: 6,
        label: 'CELESTIAL BEAM',
      }),
    ]),
  }),
  Object.freeze({
    id: 'holy_pillars',
    name: 'Holy Pillars',
    archetype: CLERIC_ARCHETYPES.WRATH,
    archetypeLabel: 'Solar Wrath',
    treeTier: 4,
    synergyTags: Object.freeze(['orbit', 'burn', 'aoe', 'wrath']),
    cooldown: 4.6,
    unlockLevel: 6,
    motion: 'channel_hover',
    ...SKILL_RESOURCE_RULES.holy_pillars,
    description: 'Summons 4 orbiting cruciform light pillars (ATK + INT, 6.0s) that sear and Burn nearby enemies with radiant sparks.',
    primitives: Object.freeze([
      Object.freeze({
        type: 'aura_ring',
        radius: 3.6,
        color: '#f59e0b',
        orbitType: 'holy_pillars',
        orbitCount: 4,
        duration: 6.0,
        dmgMult: 0.25,
        intScale: 1.05,
        orbitBurn: 3.5,
        label: 'HOLY PILLARS',
      }),
    ]),
  }),
]);

export const CLERIC_SKILL_MAP = Object.freeze(
  Object.fromEntries(CLERIC_SKILL_POOL.map((skill) => [skill.id, skill]))
);

export const CLERIC_BUILD_PRESETS = Object.freeze({
  sanctum: Object.freeze(['radiant_mend', 'divine_blessing', 'consecrated_ground', 'sanctuary_aegis']),
  wrath: Object.freeze(['ranged_smite', 'solar_hammer', 'celestial_beam', 'holy_pillars']),
  hybrid: Object.freeze(['radiant_mend', 'divine_blessing', 'ranged_smite', 'holy_pillars']),
});

/**
 * Resolves a preset name or candidate skill ID list into a validated
 * 4-element array of unique Cleric skill IDs.
 * @param {string|string[]} [presetOrIds]
 * @returns {string[]}
 */
export function resolveClericLoadout(presetOrIds) {
  if (typeof presetOrIds === 'string') {
    const preset = CLERIC_BUILD_PRESETS[presetOrIds] || CLERIC_BUILD_PRESETS.hybrid;
    return [...preset];
  }

  const out = [];
  if (Array.isArray(presetOrIds)) {
    for (const id of presetOrIds) {
      if (typeof id === 'string' && CLERIC_SKILL_MAP[id] && !out.includes(id)) {
        out.push(id);
        if (out.length === 4) return out;
      }
    }
  }

  for (const fallbackId of CLERIC_BUILD_PRESETS.hybrid) {
    if (!out.includes(fallbackId)) {
      out.push(fallbackId);
      if (out.length === 4) return out;
    }
  }

  for (const skill of CLERIC_SKILL_POOL) {
    if (!out.includes(skill.id)) {
      out.push(skill.id);
      if (out.length === 4) return out;
    }
  }

  return out;
}
