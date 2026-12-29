/**
 * Pure Data Layer: Necromancer Rework Build Pool, Archetypes & Loadout Presets
 * Zero DOM/browser globals — safe for Node.js, workers, and shard servers.
 *
 * Structured into 2 clean 4-tier branches (Bone Legion & Deathcraft)
 * with explicit `treeTier` and `synergyTags` metadata for future skill tree integration.
 */

import { SKILL_RESOURCE_RULES } from './resources.js';

export const NECROMANCER_ARCHETYPES = Object.freeze({
  LEGION: 'legion',
  DEATHCRAFT: 'deathcraft',
  HYBRID: 'hybrid',
});

export const NECROMANCER_SKILL_POOL = Object.freeze([
  // --- BONE LEGION / SUMMONER BRANCH (Tiers 1–4) ---
  Object.freeze({
    id: 'wake_the_dead',
    name: 'Wake the Dead',
    archetype: NECROMANCER_ARCHETYPES.LEGION,
    archetypeLabel: 'Bone Legion',
    treeTier: 1,
    synergyTags: Object.freeze(['summon', 'vanguard', 'archer', 'corpse']),
    cooldown: 1.8,
    unlockLevel: 1,
    motion: 'ground_plant',
    ...SKILL_RESOURCE_RULES.wake_the_dead,
    description: 'Consumes a nearby corpse to raise 2 permanent skeletons (1 Bone Vanguard + 1 Skeletal Archer, cap 5, persist until slain). With no corpse nearby, rips 1 Bone Vanguard from the grave.',
    primitives: Object.freeze([
      Object.freeze({
        type: 'summon_or_detonate',
        mode: 'summon_skeleton',
        range: 7.5,
        maxMinions: 5,
        raiseCountWithCorpse: 2,
        allowGraveFallback: true,
        color: '#2dd4bf',
      }),
    ]),
  }),
  Object.freeze({
    id: 'soul_harvest',
    name: 'Soul Harvest',
    archetype: NECROMANCER_ARCHETYPES.LEGION,
    archetypeLabel: 'Bone Legion',
    treeTier: 2,
    synergyTags: Object.freeze(['generator', 'heal_army', 'scythe', 'corpse']),
    cooldown: 5.2,
    unlockLevel: 2,
    motion: 'channel_hover',
    ...SKILL_RESOURCE_RULES.soul_harvest,
    description: 'Sweeps a spectral scythe wave (+26 MP, +4 MP per skeleton/corpse, ATK + INT) that heals all active skeletons (+35% HP).',
    primitives: Object.freeze([
      Object.freeze({
        type: 'soul_harvest',
        radius: 3.5,
        dmgMult: 0.30,
        intScale: 1.25,
        bonusManaPerEntity: 4,
        minionHealPct: 0.35,
        kb: 3.6,
        color: '#2dd4bf',
        label: '+26 MP · HARVEST',
      }),
    ]),
  }),
  Object.freeze({
    id: 'death_command',
    name: 'Death Command',
    archetype: NECROMANCER_ARCHETYPES.LEGION,
    archetypeLabel: 'Bone Legion',
    treeTier: 3,
    synergyTags: Object.freeze(['command', 'frenzy', 'shred', 'summon']),
    cooldown: 4.0,
    unlockLevel: 4,
    motion: 'war_cry',
    ...SKILL_RESOURCE_RULES.death_command,
    description: 'Brands an aimed area (Shredding armor 5s), surges all skeletons onto the target, and empowers your army with Grave Frenzy (+45% ATK & Atk Spd, +30% Speed for 6s).',
    primitives: Object.freeze([
      Object.freeze({
        type: 'death_command',
        targetAim: true,
        maxRange: 6.2,
        radius: 3.0,
        dmgMult: 0.25,
        intScale: 1.05,
        shredDuration: 5.0,
        frenzyDuration: 6.0,
        color: '#5eead4',
        label: 'GRAVE FRENZY!',
      }),
    ]),
  }),
  Object.freeze({
    id: 'bone_colossus',
    name: 'Bone Colossus',
    archetype: NECROMANCER_ARCHETYPES.LEGION,
    archetypeLabel: 'Bone Legion',
    treeTier: 4,
    synergyTags: Object.freeze(['summon', 'colossus', 'taunt', 'shred']),
    cooldown: 6.5,
    unlockLevel: 6,
    motion: 'channel_hover',
    ...SKILL_RESOURCE_RULES.bone_colossus,
    description: 'Summons a towering permanent Bone Colossus champion (2.2x HP, Taunting AoE cleaves & Armor Shred, max 1 alongside your army until slain). Consumes a corpse if nearby for an empowered slam.',
    primitives: Object.freeze([
      Object.freeze({
        type: 'summon_or_detonate',
        mode: 'summon_colossus',
        range: 6.5,
        color: '#2dd4bf',
      }),
    ]),
  }),

  // --- DEATHCRAFT / BONE & WITHER BRANCH (Tiers 1–4) ---
  Object.freeze({
    id: 'bone_spear',
    name: 'Bone Spear',
    archetype: NECROMANCER_ARCHETYPES.DEATHCRAFT,
    archetypeLabel: 'Deathcraft',
    treeTier: 1,
    synergyTags: Object.freeze(['pierce', 'corpse_gen', 'shred_payoff', 'bone']),
    cooldown: 1.8,
    unlockLevel: 1,
    motion: 'throw_cast',
    ...SKILL_RESOURCE_RULES.bone_spear,
    description: 'Hurls a piercing jagged Bone Spear (ATK + INT) dealing +30% bonus dmg to Shredded foes and spawning a fresh Corpse on kill (or crit vs bosses).',
    primitives: Object.freeze([
      Object.freeze({
        type: 'projectile_volley',
        count: 1,
        spread: 0,
        speed: 15.0,
        icon: 'bone_spear',
        color: '#e2e8f0',
        trailColor: '#5eead4',
        dmgMult: 0.30,
        intScale: 1.65,
        pierce: true,
        shredBonus: 0.30,
        spawnCorpseOnKillOrBossCrit: true,
        kb: 3.2,
        life: 1.05,
      }),
    ]),
  }),
  Object.freeze({
    id: 'ossuary_ward',
    name: 'Ossuary Ward',
    archetype: NECROMANCER_ARCHETYPES.DEATHCRAFT,
    archetypeLabel: 'Deathcraft',
    treeTier: 2,
    synergyTags: Object.freeze(['orbit', 'shield', 'heal', 'bone']),
    cooldown: 4.2,
    unlockLevel: 2,
    motion: 'shield_thrust',
    ...SKILL_RESOURCE_RULES.ossuary_ward,
    description: 'Grants a 22% max-HP Bone Shield and summons 4 orbiting bone wards (6.5s, ATK + INT) that knock foes back and heal you 3% HP on hits vs Shredded enemies.',
    primitives: Object.freeze([
      Object.freeze({
        type: 'aura_ring',
        radius: 2.45,
        color: '#e2e8f0',
        orbitType: 'ossuary_ward',
        orbitCount: 4,
        duration: 6.5,
        dmgMult: 0.25,
        intScale: 0.95,
        shieldPct: 0.22,
        orbitHealVsShredPct: 0.03,
        kb: 4.2,
        label: 'OSSUARY WARD',
      }),
    ]),
  }),
  Object.freeze({
    id: 'wither_toll',
    name: 'Wither Toll',
    archetype: NECROMANCER_ARCHETYPES.DEATHCRAFT,
    archetypeLabel: 'Deathcraft',
    treeTier: 3,
    synergyTags: Object.freeze(['zone', 'shred', 'slow', 'weaken', 'summon']),
    cooldown: 3.4,
    unlockLevel: 4,
    motion: 'ground_plant',
    ...SKILL_RESOURCE_RULES.wither_toll,
    description: 'Etches a necromantic rune circle at aim (5.2s, ATK + INT) that Slows, Shreds & Weakens foes, heals skeletons inside, and boosts skeleton damage vs Withered foes (+25%).',
    primitives: Object.freeze([
      Object.freeze({
        type: 'ground_zone',
        zoneType: 'wither',
        targetAim: true,
        radius: 3.3,
        duration: 5.2,
        tickRate: 0.55,
        color: '#14b8a6',
        dmgMult: 0.20,
        intScale: 0.72,
        slow: true,
        armorShred: true,
        weaken: true,
        healMinionsPct: 0.06,
        label: 'WITHER TOLL',
      }),
    ]),
  }),
  Object.freeze({
    id: 'marrow_detonation',
    name: 'Marrow Detonation',
    archetype: NECROMANCER_ARCHETYPES.DEATHCRAFT,
    archetypeLabel: 'Deathcraft',
    treeTier: 4,
    synergyTags: Object.freeze(['corpse', 'detonate', 'chain', 'shred_payoff']),
    cooldown: 3.0,
    unlockLevel: 6,
    motion: 'ground_plant',
    requiresCorpseOrMinion: true,
    ...SKILL_RESOURCE_RULES.marrow_detonation,
    description: 'Detonates the corpse nearest your aim (or a skeleton) for massive crimson-bone shrapnel (ATK + INT, +35% vs Shredded), chain-blasting 1 extra corpse & raising a skeleton if low.',
    primitives: Object.freeze([
      Object.freeze({
        type: 'summon_or_detonate',
        mode: 'marrow_detonate',
        range: 8.8,
        radius: 3.85,
        color: '#dc2626',
        dmgMult: 0.40,
        intScale: 2.60,
        shredBonus: 0.35,
        chainCorpseCount: 1,
        raiseIfUnderMinions: 2,
        kb: 7.5,
        shake: 8,
      }),
    ]),
  }),
]);

export const NECROMANCER_SKILL_MAP = Object.freeze(
  Object.fromEntries(NECROMANCER_SKILL_POOL.map((skill) => [skill.id, skill]))
);

export const NECROMANCER_BUILD_PRESETS = Object.freeze({
  legion: Object.freeze(['wake_the_dead', 'soul_harvest', 'death_command', 'bone_colossus']),
  deathcraft: Object.freeze(['bone_spear', 'ossuary_ward', 'wither_toll', 'marrow_detonation']),
  hybrid: Object.freeze(['wake_the_dead', 'ossuary_ward', 'wither_toll', 'marrow_detonation']),
});

/**
 * Resolves a preset name or candidate skill ID list into a validated
 * 4-element array of unique Necromancer skill IDs.
 * @param {string|string[]} [presetOrIds]
 * @returns {string[]}
 */
export function resolveNecromancerLoadout(presetOrIds) {
  if (typeof presetOrIds === 'string') {
    const preset = NECROMANCER_BUILD_PRESETS[presetOrIds] || NECROMANCER_BUILD_PRESETS.hybrid;
    return [...preset];
  }

  const out = [];
  if (Array.isArray(presetOrIds)) {
    for (const id of presetOrIds) {
      if (typeof id === 'string' && NECROMANCER_SKILL_MAP[id] && !out.includes(id)) {
        out.push(id);
        if (out.length === 4) return out;
      }
    }
  }

  for (const fallbackId of NECROMANCER_BUILD_PRESETS.hybrid) {
    if (!out.includes(fallbackId)) {
      out.push(fallbackId);
      if (out.length === 4) return out;
    }
  }

  for (const skill of NECROMANCER_SKILL_POOL) {
    if (!out.includes(skill.id)) {
      out.push(skill.id);
      if (out.length === 4) return out;
    }
  }

  return out;
}
