/**
 * Pure Data Layer: Assassin Rework Build Pool, Archetypes & Loadout Presets
 * Zero DOM/browser globals — safe for Node.js, workers, and shard servers.
 *
 * Structured into 2 clean 4-tier branches (Shadow Blade & Venom Craft)
 * with explicit `treeTier` and `synergyTags` metadata for future skill tree integration.
 */

import { SKILL_RESOURCE_RULES } from './resources.js';

export const ASSASSIN_ARCHETYPES = Object.freeze({
  SHADOW: 'shadow',
  VENOM: 'venom',
  HYBRID: 'hybrid',
});

export const ASSASSIN_SKILL_POOL = Object.freeze([
  // --- SHADOW BLADE BRANCH (Tiers 1–4) ---
  Object.freeze({
    id: 'shadow_fang',
    name: 'Shadow Fang',
    archetype: ASSASSIN_ARCHETYPES.SHADOW,
    archetypeLabel: 'Shadow Blade',
    treeTier: 1,
    synergyTags: Object.freeze(['generator', 'bleed', 'stealth', 'ambush']),
    cooldown: 1.8,
    unlockLevel: 1,
    motion: 'flurry_cross',
    ...SKILL_RESOURCE_RULES.shadow_fang,
    description: 'Lunges with a crimson shadow slash (+2 MOM) that inflicts Bleed (4.5s). Deals +30% AMBUSH damage & +1 bonus MOM from Stealth or vs Bleeding foes.',
    primitives: Object.freeze([
      Object.freeze({
        type: 'arc_sweep',
        radius: 2.55,
        angleSpan: 2.0,
        slashStyle: 'shadow_cross',
        colorStart: '#f43f5e',
        colorEnd: '#a855f7',
        dmgMult: 1.35,
        bleedBonus: 0.30,
        stealthBonus: 0.30,
        stealthBonusMom: 1,
        proc: Object.freeze({ type: 'bleed', chance: 1.0, duration: 4.5, label: 'BLEED' }),
        kb: 2.6,
      }),
    ]),
  }),
  Object.freeze({
    id: 'smoke_bomb',
    name: 'Smoke Bomb',
    archetype: ASSASSIN_ARCHETYPES.SHADOW,
    archetypeLabel: 'Shadow Blade',
    treeTier: 2,
    synergyTags: Object.freeze(['stealth', 'dodge', 'control', 'generator']),
    cooldown: 4.0,
    unlockLevel: 2,
    motion: 'backstep',
    ...SKILL_RESOURCE_RULES.smoke_bomb,
    description: 'Backsteps & drops a shadow-smoke veil (+1 MOM, 4.5s) that Slows & Weakens enemies and grants Stealth (+60% Dodge) that lingers 1.5s after leaving.',
    primitives: Object.freeze([
      Object.freeze({
        type: 'ground_zone',
        zoneType: 'smoke',
        radius: 3.1,
        duration: 4.5,
        tickRate: 0.5,
        color: '#94a3b8',
        stealthDodge: true,
        stealthLinger: 1.5,
        slow: true,
        weaken: true,
        label: 'SMOKE VEIL',
      }),
    ]),
  }),
  Object.freeze({
    id: 'blindside',
    name: 'Blindside',
    archetype: ASSASSIN_ARCHETYPES.SHADOW,
    archetypeLabel: 'Shadow Blade',
    treeTier: 3,
    synergyTags: Object.freeze(['teleport', 'crit', 'stealth', 'shred']),
    cooldown: 2.6,
    unlockLevel: 4,
    motion: 'blink_teleport',
    blinkBehindTarget: true,
    invuln: 0.38,
    color: '#fb7185',
    ...SKILL_RESOURCE_RULES.blindside,
    description: 'Teleports behind your aimed/locked target (+2 MOM) for a guaranteed-crit Shadow Cross, grants 1.8s Stealth, and Shreds armor (4s) vs Bleeding/Poisoned foes.',
    primitives: Object.freeze([
      Object.freeze({
        type: 'arc_sweep',
        radius: 2.55,
        angleSpan: 2.3,
        slashStyle: 'shadow_cross',
        colorStart: '#f43f5e',
        colorEnd: '#fde047',
        dmgMult: 1.95,
        forceCrit: true,
        grantStealth: 1.8,
        shredIfAilment: 4.0,
        kb: 3.0,
        shake: 4,
      }),
    ]),
  }),
  Object.freeze({
    id: 'deadly_strikes',
    name: 'Deadly Strikes',
    archetype: ASSASSIN_ARCHETYPES.SHADOW,
    archetypeLabel: 'Shadow Blade',
    treeTier: 4,
    synergyTags: Object.freeze(['spender', 'flurry', 'bleed', 'stealth']),
    cooldown: 3.6,
    unlockLevel: 6,
    motion: 'flurry_cross',
    ...SKILL_RESOURCE_RULES.deadly_strikes,
    description: 'Consumes Momentum (+20% ATK/pt + extra hits) to unleash a shadow-flicker criss-cross flurry (+25% dmg vs Bleeding or from Stealth; kills refund +2 MOM).',
    primitives: Object.freeze([
      Object.freeze({
        type: 'multi_slash',
        hits: 4,
        radius: 3.0,
        dmgMult: 0.90,
        bleedOrStealthBonus: 0.25,
        applyBleed: 4.0,
        killMomentumRefund: 2,
        slashStyle: 'shadow_cross',
        color: '#fb7185',
      }),
    ]),
  }),

  // --- VENOM CRAFT BRANCH (Tiers 1–4) ---
  Object.freeze({
    id: 'viper_kunai',
    name: 'Viper Kunai',
    archetype: ASSASSIN_ARCHETYPES.VENOM,
    archetypeLabel: 'Venom Craft',
    treeTier: 1,
    synergyTags: Object.freeze(['generator', 'poison', 'ranged', 'pierce']),
    cooldown: 1.6,
    unlockLevel: 1,
    motion: 'throw_cast',
    ...SKILL_RESOURCE_RULES.viper_kunai,
    description: 'Throws a tight 3-kunai emerald venom fan (+1 MOM) that Poisons foes (5s) and pierces already-Poisoned enemies (+1 bonus MOM on pierce).',
    primitives: Object.freeze([
      Object.freeze({
        type: 'projectile_volley',
        count: 3,
        spread: 0.42,
        speed: 14.2,
        icon: 'dagger_venom',
        color: '#4ade80',
        trailColor: '#86efac',
        dmgMult: 0.88,
        piercePoisoned: true,
        poisonPierceMom: 1,
        proc: Object.freeze({ type: 'poison', chance: 1.0, duration: 5.0, label: 'POISON' }),
        kb: 1.8,
        life: 0.9,
      }),
    ]),
  }),
  Object.freeze({
    id: 'razor_spray',
    name: 'Razor Spray',
    archetype: ASSASSIN_ARCHETYPES.VENOM,
    archetypeLabel: 'Venom Craft',
    treeTier: 2,
    synergyTags: Object.freeze(['spender', 'poison', 'aoe', 'slow']),
    cooldown: 2.2,
    unlockLevel: 2,
    motion: 'spin_360',
    ...SKILL_RESOURCE_RULES.razor_spray,
    description: 'Consumes Momentum (+18% ATK/pt + extra blades) to hurl a 360° ring of venom daggers that Poison (5s), Slow (2s), and deal +25% VENOM dmg vs Poisoned foes.',
    primitives: Object.freeze([
      Object.freeze({
        type: 'projectile_volley',
        count: 8,
        spread: Math.PI * 2,
        speed: 12.0,
        icon: 'dagger_venom',
        color: '#e2e8f0',
        trailColor: '#4ade80',
        dmgMult: 0.96,
        poisonBonus: 0.25,
        slowOnHit: 2.0,
        proc: Object.freeze({ type: 'poison', chance: 1.0, duration: 5.0, label: 'POISON' }),
        kb: 2.0,
        life: 0.85,
      }),
    ]),
  }),
  Object.freeze({
    id: 'caltrop_mire',
    name: 'Caltrop Mire',
    archetype: ASSASSIN_ARCHETYPES.VENOM,
    archetypeLabel: 'Venom Craft',
    treeTier: 3,
    synergyTags: Object.freeze(['generator', 'zone', 'poison', 'bleed']),
    cooldown: 3.6,
    unlockLevel: 4,
    motion: 'backstep',
    ...SKILL_RESOURCE_RULES.caltrop_mire,
    description: 'Scatters poisoned iron caltrops at aim (+2 MOM, 5.0s) that Slow, Poison (4.5s), and Bleed (4.0s) enemies crossing the spikes.',
    primitives: Object.freeze([
      Object.freeze({
        type: 'ground_zone',
        zoneType: 'caltrops',
        targetAim: true,
        maxRange: 5.2,
        radius: 3.0,
        duration: 5.0,
        tickRate: 0.55,
        color: '#4ade80',
        dmgMult: 0.52,
        slow: true,
        poisonDuration: 4.5,
        bleed: true,
        label: 'CALTROPS',
      }),
    ]),
  }),
  Object.freeze({
    id: 'venom_rupture',
    name: 'Venom Rupture',
    archetype: ASSASSIN_ARCHETYPES.VENOM,
    archetypeLabel: 'Venom Craft',
    treeTier: 4,
    synergyTags: Object.freeze(['spender', 'detonate', 'poison', 'bleed', 'heal']),
    cooldown: 4.2,
    unlockLevel: 6,
    motion: 'flurry_cross',
    ...SKILL_RESOURCE_RULES.venom_rupture,
    description: 'Consumes Momentum (+20% ATK/pt) to erupt toxic blades at aim: +40% dmg vs Poisoned (+25% extra if Bleeding), spreads Poison, and heals you for 12% of dmg dealt.',
    primitives: Object.freeze([
      Object.freeze({
        type: 'venom_rupture',
        targetAim: true,
        maxRange: 5.6,
        radius: 3.3,
        dmgMult: 1.75,
        poisonBonus: 0.40,
        bleedBonus: 0.25,
        spreadPoison: 5.0,
        healPctOfDmg: 0.12,
        color: '#4ade80',
        kb: 3.6,
        shake: 6,
        label: 'VENOM RUPTURE',
      }),
    ]),
  }),
]);

export const ASSASSIN_SKILL_MAP = Object.freeze(
  Object.fromEntries(ASSASSIN_SKILL_POOL.map((skill) => [skill.id, skill]))
);

export const ASSASSIN_BUILD_PRESETS = Object.freeze({
  shadow: Object.freeze(['shadow_fang', 'smoke_bomb', 'blindside', 'deadly_strikes']),
  venom: Object.freeze(['viper_kunai', 'razor_spray', 'caltrop_mire', 'venom_rupture']),
  hybrid: Object.freeze(['razor_spray', 'blindside', 'smoke_bomb', 'deadly_strikes']),
});

/**
 * Resolves a preset name or candidate skill ID list into a validated
 * 4-element array of unique Assassin skill IDs.
 * @param {string|string[]} [presetOrIds]
 * @returns {string[]}
 */
export function resolveAssassinLoadout(presetOrIds) {
  if (typeof presetOrIds === 'string') {
    const preset = ASSASSIN_BUILD_PRESETS[presetOrIds] || ASSASSIN_BUILD_PRESETS.hybrid;
    return [...preset];
  }

  const out = [];
  if (Array.isArray(presetOrIds)) {
    for (const id of presetOrIds) {
      if (typeof id === 'string' && ASSASSIN_SKILL_MAP[id] && !out.includes(id)) {
        out.push(id);
        if (out.length === 4) return out;
      }
    }
  }

  for (const fallbackId of ASSASSIN_BUILD_PRESETS.hybrid) {
    if (!out.includes(fallbackId)) {
      out.push(fallbackId);
      if (out.length === 4) return out;
    }
  }

  for (const skill of ASSASSIN_SKILL_POOL) {
    if (!out.includes(skill.id)) {
      out.push(skill.id);
      if (out.length === 4) return out;
    }
  }

  return out;
}
