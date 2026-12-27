/**
 * Pure Data Layer: Paladin Rework Build Pool, Archetypes & Loadout Presets
 * Zero DOM/browser globals — safe for Node.js, workers, and shard servers.
 *
 * Structured into 2 clean 4-tier branches (Radiant Bulwark & Zealot Crusader)
 * with explicit `treeTier` and `synergyTags` metadata for future skill tree integration.
 */

import { SKILL_RESOURCE_RULES } from './resources.js';

export const PALADIN_ARCHETYPES = Object.freeze({
  BULWARK: 'bulwark',
  CRUSADER: 'crusader',
  HYBRID: 'hybrid',
});

export const PALADIN_SKILL_POOL = Object.freeze([
  // --- RADIANT BULWARK / SHIELD TANK BRANCH (Tiers 1–4) ---
  Object.freeze({
    id: 'shield_bash',
    name: 'Shield Bash',
    archetype: PALADIN_ARCHETYPES.BULWARK,
    archetypeLabel: 'Radiant Bulwark',
    treeTier: 1,
    synergyTags: Object.freeze(['stun', 'shield', 'def_scale', 'melee']),
    cooldown: 1.8,
    unlockLevel: 1,
    motion: 'shield_thrust',
    ...SKILL_RESOURCE_RULES.shield_bash,
    description: 'Slams a golden shield shockwave (ATK + DEF) that Stuns (1.4s), knocks foes back, and grants a +10% max-HP barrier on hit.',
    primitives: Object.freeze([
      Object.freeze({
        type: 'arc_sweep',
        radius: 2.85,
        angleSpan: 1.9,
        slashStyle: 'shield_bash',
        colorStart: '#fde047',
        colorEnd: '#d97706',
        dmgMult: 1.25,
        defScale: 0.9,
        kb: 7.4,
        stun: 1.4,
        shieldOnHitPct: 0.10,
        shake: 4,
      }),
    ]),
  }),
  Object.freeze({
    id: 'oath_of_light',
    name: 'Oath of Light',
    archetype: PALADIN_ARCHETYPES.BULWARK,
    archetypeLabel: 'Radiant Bulwark',
    treeTier: 2,
    synergyTags: Object.freeze(['generator', 'aegis', 'heal', 'def_buff']),
    cooldown: 5.0,
    unlockLevel: 2,
    motion: 'war_cry',
    ...SKILL_RESOURCE_RULES.oath_of_light,
    description: 'Channels a holy oath restoring +26 MP (+4 MP per nearby enemy), healing 12% HP, and activating Aegis (+35% DEF & orbiting golden crests for 6.5s).',
    primitives: Object.freeze([
      Object.freeze({
        type: 'aura_ring',
        radius: 4.0,
        vfxStyle: 'oath_of_light',
        color: '#fde047',
        buffType: 'aegis',
        duration: 6.5,
        healPct: 0.12,
        shieldPct: 0.14,
        bonusManaPerEnemy: 4,
        label: '+26 MP · AEGIS',
      }),
    ]),
  }),
  Object.freeze({
    id: 'avenging_shield',
    name: 'Avenging Shield',
    archetype: PALADIN_ARCHETYPES.BULWARK,
    archetypeLabel: 'Radiant Bulwark',
    treeTier: 3,
    synergyTags: Object.freeze(['bounce', 'taunt', 'shred', 'def_scale', 'shield']),
    cooldown: 2.8,
    unlockLevel: 4,
    motion: 'throw_cast',
    ...SKILL_RESOURCE_RULES.avenging_shield,
    description: 'Hurls a spinning golden kite shield (ATK + DEF) that ricochets up to 4 enemies, Taunting & Shredding armor (4.5s) while reinforcing your barrier.',
    primitives: Object.freeze([
      Object.freeze({
        type: 'projectile_volley',
        count: 1,
        spread: 0,
        speed: 14.2,
        icon: 'avenging_shield',
        color: '#fbbf24',
        trailColor: '#fef08a',
        dmgMult: 1.15,
        defScale: 0.95,
        chainBounce: 3,
        tauntDuration: 4.0,
        shredDuration: 4.5,
        shieldOnHitPct: 0.08,
        kb: 3.4,
        life: 1.0,
      }),
    ]),
  }),
  Object.freeze({
    id: 'bastion_of_justice',
    name: 'Bastion of Justice',
    archetype: PALADIN_ARCHETYPES.BULWARK,
    archetypeLabel: 'Radiant Bulwark',
    treeTier: 4,
    synergyTags: Object.freeze(['shield', 'retribution', 'burn', 'zone', 'def_scale']),
    cooldown: 5.2,
    unlockLevel: 6,
    motion: 'overhead_slam',
    ...SKILL_RESOURCE_RULES.bastion_of_justice,
    description: 'Raises a +30% max-HP Holy Barrier with reactive Holy Retribution blasts when struck (6.5s) and etches a Sanctuary Seal that slows and burns foes.',
    primitives: Object.freeze([
      Object.freeze({
        type: 'aura_ring',
        radius: 3.6,
        vfxStyle: 'bastion_of_justice',
        color: '#fbbf24',
        buffType: 'bastionRetribution',
        duration: 6.5,
        shieldPct: 0.30,
        dmgMult: 0.9,
        defScale: 0.85,
        kb: 4.6,
        shake: 5,
        label: 'BASTION OF JUSTICE',
      }),
      Object.freeze({
        type: 'ground_zone',
        zoneType: 'hallowed',
        targetAim: false,
        radius: 3.4,
        duration: 5.5,
        tickRate: 0.65,
        color: '#fbbf24',
        dmgMult: 0.45,
        defScale: 0.45,
        slow: true,
        burnDuration: 3.5,
        label: 'SANCTUARY SEAL',
      }),
    ]),
  }),

  // --- ZEALOT CRUSADER / HOLY FIRE & VERDICT BRANCH (Tiers 1–4) ---
  Object.freeze({
    id: 'radiant_lance',
    name: 'Radiant Lance',
    archetype: PALADIN_ARCHETYPES.CRUSADER,
    archetypeLabel: 'Zealot Crusader',
    treeTier: 1,
    synergyTags: Object.freeze(['pierce', 'burn', 'stun_payoff', 'shred_payoff']),
    cooldown: 1.8,
    unlockLevel: 1,
    motion: 'throw_cast',
    ...SKILL_RESOURCE_RULES.radiant_lance,
    description: 'Hurls a piercing spear of golden light (ATK + INT) that ignites Burn (4s) and deals +30% bonus damage to Stunned or Shredded foes.',
    primitives: Object.freeze([
      Object.freeze({
        type: 'projectile_volley',
        count: 1,
        spread: 0,
        speed: 15.6,
        icon: 'radiant_lance',
        color: '#fde047',
        trailColor: '#f59e0b',
        dmgMult: 1.35,
        intScale: 0.75,
        pierce: true,
        proc: Object.freeze({ type: 'burn', chance: 1.0, duration: 4.0, label: 'BURN' }),
        stunOrShredBonus: 0.30,
        kb: 2.8,
        life: 1.0,
      }),
    ]),
  }),
  Object.freeze({
    id: 'judgment_seal',
    name: 'Judgment Seal',
    archetype: PALADIN_ARCHETYPES.CRUSADER,
    archetypeLabel: 'Zealot Crusader',
    treeTier: 2,
    synergyTags: Object.freeze(['zone', 'burn', 'slow', 'mana_refund']),
    cooldown: 3.0,
    unlockLevel: 2,
    motion: 'ground_plant',
    ...SKILL_RESOURCE_RULES.judgment_seal,
    description: 'Etches a rotating solar Judgment Sigil at aim (4.8s) that Slows, Burns, and refunds +4 MP whenever you strike enemies inside.',
    primitives: Object.freeze([
      Object.freeze({
        type: 'ground_zone',
        zoneType: 'hallowed',
        targetAim: true,
        radius: 3.3,
        duration: 4.8,
        tickRate: 0.55,
        color: '#fbbf24',
        dmgMult: 0.65,
        intScale: 0.50,
        slow: true,
        burnDuration: 3.8,
        manaOnHitInside: 4,
        label: 'JUDGMENT SEAL',
      }),
    ]),
  }),
  Object.freeze({
    id: 'blessed_hammers',
    name: 'Blessed Hammers',
    archetype: PALADIN_ARCHETYPES.CRUSADER,
    archetypeLabel: 'Zealot Crusader',
    treeTier: 3,
    synergyTags: Object.freeze(['orbit', 'burn_payoff', 'def_scale', 'aoe']),
    cooldown: 4.4,
    unlockLevel: 4,
    motion: 'channel_hover',
    ...SKILL_RESOURCE_RULES.blessed_hammers,
    description: 'Summons 3 spiraling golden warhammers orbiting around you (5.5s, ATK + DEF) that knock foes back and flare for +35% bonus damage against Burning targets.',
    primitives: Object.freeze([
      Object.freeze({
        type: 'aura_ring',
        radius: 2.55,
        color: '#fde047',
        orbitType: 'blessed_hammers',
        orbitCount: 3,
        duration: 5.5,
        dmgMult: 0.88,
        defScale: 0.55,
        orbitBurnBonus: 0.35,
        kb: 4.4,
        label: 'BLESSED HAMMERS',
      }),
    ]),
  }),
  Object.freeze({
    id: 'heavenly_verdict',
    name: 'Heavenly Verdict',
    archetype: PALADIN_ARCHETYPES.CRUSADER,
    archetypeLabel: 'Zealot Crusader',
    treeTier: 4,
    synergyTags: Object.freeze(['sky_sword', 'stun', 'burn_payoff', 'execute']),
    cooldown: 3.8,
    unlockLevel: 6,
    motion: 'channel_hover',
    ...SKILL_RESOURCE_RULES.heavenly_verdict,
    description: 'Calls down a colossal Golden Greatsword at your aim (ATK + DEF + INT) that Stuns (1.6s), ignites Burn, and detonates existing Burn for +40% bonus Execution damage.',
    primitives: Object.freeze([
      Object.freeze({
        type: 'heavenly_verdict',
        targetAim: true,
        maxRange: 6.2,
        radius: 4.1,
        dmgMult: 2.25,
        defScale: 0.85,
        intScale: 0.85,
        stun: 1.6,
        burnDetonateBonus: 0.40,
        burnDuration: 4.0,
        kb: 7.4,
        shake: 8,
        color: '#fbbf24',
        label: 'HEAVENLY VERDICT!',
      }),
    ]),
  }),
]);

export const PALADIN_SKILL_MAP = Object.freeze(
  Object.fromEntries(PALADIN_SKILL_POOL.map((skill) => [skill.id, skill]))
);

export const PALADIN_BUILD_PRESETS = Object.freeze({
  bulwark: Object.freeze(['shield_bash', 'oath_of_light', 'avenging_shield', 'bastion_of_justice']),
  crusader: Object.freeze(['radiant_lance', 'judgment_seal', 'blessed_hammers', 'heavenly_verdict']),
  hybrid: Object.freeze(['shield_bash', 'oath_of_light', 'judgment_seal', 'heavenly_verdict']),
});

/**
 * Resolves a preset name or candidate skill ID list into a validated
 * 4-element array of unique Paladin skill IDs.
 * @param {string|string[]} [presetOrIds]
 * @returns {string[]}
 */
export function resolvePaladinLoadout(presetOrIds) {
  if (typeof presetOrIds === 'string') {
    const preset = PALADIN_BUILD_PRESETS[presetOrIds] || PALADIN_BUILD_PRESETS.hybrid;
    return [...preset];
  }

  const out = [];
  if (Array.isArray(presetOrIds)) {
    for (const id of presetOrIds) {
      if (typeof id === 'string' && PALADIN_SKILL_MAP[id] && !out.includes(id)) {
        out.push(id);
        if (out.length === 4) return out;
      }
    }
  }

  for (const fallbackId of PALADIN_BUILD_PRESETS.hybrid) {
    if (!out.includes(fallbackId)) {
      out.push(fallbackId);
      if (out.length === 4) return out;
    }
  }

  for (const skill of PALADIN_SKILL_POOL) {
    if (!out.includes(skill.id)) {
      out.push(skill.id);
      if (out.length === 4) return out;
    }
  }

  return out;
}
