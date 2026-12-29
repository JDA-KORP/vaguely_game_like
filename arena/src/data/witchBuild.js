/**
 * Pure Data Layer: Witch Rework Build Pool, Archetypes & Loadout Presets
 * Zero DOM/browser globals — safe for Node.js, workers, and shard servers.
 *
 * Structured into 2 clean 4-tier branches (Hex / Occult & Elemental Storm)
 * with explicit `treeTier` and `synergyTags` metadata for future skill tree integration.
 */

import { SKILL_RESOURCE_RULES } from './resources.js';

export const WITCH_ARCHETYPES = Object.freeze({
  HEX: 'hex',
  ELEMENTAL: 'elemental',
  HYBRID: 'hybrid',
});

export const WITCH_SKILL_POOL = Object.freeze([
  // --- HEX / OCCULT BRANCH (Tiers 1–4) ---
  Object.freeze({
    id: 'miasma',
    name: 'Miasma',
    archetype: WITCH_ARCHETYPES.HEX,
    archetypeLabel: 'Hex / Occult',
    treeTier: 1,
    synergyTags: Object.freeze(['hex', 'zone', 'slow', 'weaken']),
    cooldown: 3.0,
    unlockLevel: 1,
    motion: 'ground_plant',
    ...SKILL_RESOURCE_RULES.miasma,
    description: 'Cursed violet mist (ATK + INT) that Slows, Weakens, and applies Hex (+18% spell dmg taken; Black Cat prioritizes Hexed foes).',
    primitives: Object.freeze([
      Object.freeze({
        type: 'ground_zone',
        zoneType: 'miasma',
        targetAim: true,
        radius: 3.1,
        duration: 5.0,
        tickRate: 0.55,
        color: '#a855f7',
        dmgMult: 0.20,
        intScale: 0.72,
        slow: true,
        weaken: true,
        hexDuration: 5.5,
        label: 'MIASMA',
      }),
    ]),
  }),
  Object.freeze({
    id: 'hex_bolt',
    name: 'Hex Bolt',
    archetype: WITCH_ARCHETYPES.HEX,
    archetypeLabel: 'Hex / Occult',
    treeTier: 2,
    synergyTags: Object.freeze(['hex', 'mana_return', 'pierce']),
    cooldown: 1.8,
    unlockLevel: 2,
    motion: 'throw_cast',
    ...SKILL_RESOURCE_RULES.hex_bolt,
    description: 'Fires 3 shadow-hex orbs (ATK + INT) that pierce once and apply Hex; hitting already-Hexed foes restores +8 Mana.',
    primitives: Object.freeze([
      Object.freeze({
        type: 'projectile_volley',
        count: 3,
        spread: 0.44,
        speed: 12.8,
        icon: 'hex_orb',
        color: '#c084fc',
        trailColor: '#a855f7',
        dmgMult: 0.25,
        intScale: 1.05,
        pierceCount: 1,
        proc: Object.freeze({ type: 'hex', chance: 1.0, duration: 5.5, label: 'HEXED' }),
        hexManaRefund: 8,
        life: 1.15,
      }),
    ]),
  }),
  Object.freeze({
    id: 'familiars_pact',
    name: "Familiar's Pact",
    archetype: WITCH_ARCHETYPES.HEX,
    archetypeLabel: 'Hex / Occult',
    treeTier: 3,
    synergyTags: Object.freeze(['generator', 'shield', 'familiar', 'hex']),
    cooldown: 5.8,
    unlockLevel: 4,
    motion: 'channel_hover',
    ...SKILL_RESOURCE_RULES.familiars_pact,
    description: 'Restores +25 Mana, wraps you in an Arcane Ward shield, and commands your Black Cat to shadow-leap with an AoE Hex Slash.',
    primitives: Object.freeze([
      Object.freeze({
        type: 'aura_ring',
        radius: 3.2,
        color: '#c084fc',
        buffType: 'arcaneWard',
        duration: 6.0,
        shieldPct: 0.22,
        applyToPartner: true,
        commandPetSignature: true,
        vfxStyle: 'familiars_pact',
        label: '+25 MP · FAMILIAR PACT',
      }),
    ]),
  }),
  Object.freeze({
    id: 'spiritual_rupture',
    name: 'Spiritual Rupture',
    archetype: WITCH_ARCHETYPES.HEX,
    archetypeLabel: 'Hex / Occult',
    treeTier: 4,
    synergyTags: Object.freeze(['aoe', 'hex_payoff', 'detonate']),
    cooldown: 3.8,
    unlockLevel: 6,
    motion: 'channel_hover',
    ...SKILL_RESOURCE_RULES.spiritual_rupture,
    description: 'Implodes an arcane rune sigil (ATK + INT); deals +35% bonus damage and spreads Hex to survivors if foes are Hexed or Chilled.',
    primitives: Object.freeze([
      Object.freeze({
        type: 'ground_zone',
        zoneType: 'rupture',
        targetAim: true,
        radius: 3.5,
        duration: 0.95,
        tickRate: 2.0,
        color: '#e879f9',
        dmgMult: 0.40,
        intScale: 2.55,
        hexOrChillBonus: 0.35,
        spreadHex: 5.5,
        kb: 7.2,
        detonateAtEnd: true,
        label: 'RUPTURE',
      }),
    ]),
  }),

  // --- ELEMENTAL STORM BRANCH (Tiers 1–4) ---
  Object.freeze({
    id: 'frost_lance',
    name: 'Frost Lance',
    archetype: WITCH_ARCHETYPES.ELEMENTAL,
    archetypeLabel: 'Elemental',
    treeTier: 1,
    synergyTags: Object.freeze(['frost', 'chill', 'crit', 'pierce']),
    cooldown: 1.6,
    unlockLevel: 1,
    motion: 'throw_cast',
    ...SKILL_RESOURCE_RULES.frost_lance,
    description: 'Launches a razor crystalline icicle (ATK + INT, +18% Crit) that Chills (3.5s) and pierces through already-Chilled enemies.',
    primitives: Object.freeze([
      Object.freeze({
        type: 'projectile_volley',
        count: 1,
        spread: 0,
        speed: 15.8,
        icon: 'icicle',
        color: '#67e8f9',
        trailColor: '#bae6fd',
        dmgMult: 0.30,
        intScale: 1.65,
        critBonus: 0.18,
        pierceChilled: true,
        proc: Object.freeze({ type: 'chill', chance: 1.0, duration: 3.5, label: 'CHILL' }),
        kb: 3.2,
        life: 1.15,
      }),
    ]),
  }),
  Object.freeze({
    id: 'conductive_arc',
    name: 'Conductive Arc',
    archetype: WITCH_ARCHETYPES.ELEMENTAL,
    archetypeLabel: 'Elemental',
    treeTier: 2,
    synergyTags: Object.freeze(['lightning', 'chain', 'combo_payoff']),
    cooldown: 2.2,
    unlockLevel: 2,
    motion: 'throw_cast',
    ...SKILL_RESOURCE_RULES.conductive_arc,
    description: 'Fires a crackling storm orb (ATK + INT) chaining up to 4 foes; +30% Conduct dmg & +1 chain bounce vs Chilled or Hexed targets.',
    primitives: Object.freeze([
      Object.freeze({
        type: 'projectile_volley',
        count: 1,
        spread: 0,
        speed: 14.2,
        icon: 'lightning',
        color: '#38bdf8',
        trailColor: '#7dd3fc',
        dmgMult: 0.30,
        intScale: 1.55,
        chainBounce: 4,
        conductBonus: 0.30,
        conductExtraBounce: 1,
        life: 1.2,
      }),
    ]),
  }),
  Object.freeze({
    id: 'ice_burst',
    name: 'Ice Burst',
    archetype: WITCH_ARCHETYPES.ELEMENTAL,
    archetypeLabel: 'Elemental',
    treeTier: 3,
    synergyTags: Object.freeze(['frost', 'nova', 'freeze', 'combo_payoff']),
    cooldown: 3.2,
    unlockLevel: 4,
    motion: 'spin_360',
    ...SKILL_RESOURCE_RULES.ice_burst,
    description: 'Erupts a ring of jagged ice spikes (ATK + INT) that knocks back, Chills, and Freezes (1.1s stun) already-Chilled or Hexed foes.',
    primitives: Object.freeze([
      Object.freeze({
        type: 'aura_ring',
        radius: 3.8,
        color: '#6ce3ff',
        dmgMult: 0.30,
        intScale: 1.65,
        proc: Object.freeze({ type: 'chill', chance: 1.0, duration: 3.5, label: 'CHILL' }),
        freezeIfChilledOrHexed: 1.1,
        vfxStyle: 'ice_burst',
        kb: 5.5,
        shake: 4,
        label: 'ICE BURST',
      }),
    ]),
  }),
  Object.freeze({
    id: 'tempest_surge',
    name: 'Tempest Surge',
    archetype: WITCH_ARCHETYPES.ELEMENTAL,
    archetypeLabel: 'Elemental',
    treeTier: 4,
    synergyTags: Object.freeze(['lightning', 'aoe', 'combo_payoff']),
    cooldown: 3.8,
    unlockLevel: 6,
    motion: 'channel_hover',
    ...SKILL_RESOURCE_RULES.tempest_surge,
    description: 'Calls down jagged sky-to-ground lightning across an arcane storm zone (ATK + INT); +30% bonus dmg vs Chilled or Hexed targets.',
    primitives: Object.freeze([
      Object.freeze({
        type: 'ground_zone',
        zoneType: 'tempest',
        targetAim: true,
        radius: 3.4,
        duration: 3.0,
        tickRate: 0.42,
        color: '#38bdf8',
        dmgMult: 0.25,
        intScale: 0.95,
        hexOrChillBonus: 0.30,
        label: 'TEMPEST SURGE',
      }),
    ]),
  }),
]);

export const WITCH_SKILL_MAP = Object.freeze(
  Object.fromEntries(WITCH_SKILL_POOL.map((skill) => [skill.id, skill]))
);

export const WITCH_BUILD_PRESETS = Object.freeze({
  hex: Object.freeze(['miasma', 'hex_bolt', 'familiars_pact', 'spiritual_rupture']),
  elemental: Object.freeze(['frost_lance', 'conductive_arc', 'ice_burst', 'tempest_surge']),
  hybrid: Object.freeze(['miasma', 'conductive_arc', 'ice_burst', 'spiritual_rupture']),
});

/**
 * Resolves a preset name or candidate skill ID list into a validated
 * 4-element array of unique Witch skill IDs.
 * @param {string|string[]} [presetOrIds]
 * @returns {string[]}
 */
export function resolveWitchLoadout(presetOrIds) {
  if (typeof presetOrIds === 'string') {
    const preset = WITCH_BUILD_PRESETS[presetOrIds] || WITCH_BUILD_PRESETS.hybrid;
    return [...preset];
  }

  const out = [];
  if (Array.isArray(presetOrIds)) {
    for (const id of presetOrIds) {
      if (typeof id === 'string' && WITCH_SKILL_MAP[id] && !out.includes(id)) {
        out.push(id);
        if (out.length === 4) return out;
      }
    }
  }

  for (const fallbackId of WITCH_BUILD_PRESETS.hybrid) {
    if (!out.includes(fallbackId)) {
      out.push(fallbackId);
      if (out.length === 4) return out;
    }
  }

  for (const skill of WITCH_SKILL_POOL) {
    if (!out.includes(skill.id)) {
      out.push(skill.id);
      if (out.length === 4) return out;
    }
  }

  return out;
}
