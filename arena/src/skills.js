/**
 * Modular Skill Animation & VFX Primitive Engine + 6 Playable Classes (4 Active Skills each)
 * - Snappy cooldowns & expanded AoE coverage
 * - Warcraft-style class resources: Rage (Warrior), Focus (Ranger), Mana (Witch/Cleric/Necro), Momentum (Assassin)
 * - Unlock Levels in Progression Mode: [1, 2, 4, 6]. All unlocked in Sandbox Mode.
 */

import { CLASS_RESOURCES, SKILL_RESOURCE_RULES } from './data/resources.js';
import {
  WARRIOR_SKILL_POOL,
  WARRIOR_SKILL_MAP,
  WARRIOR_LOADOUT_PRESETS,
  resolveWarriorLoadout,
} from './data/warriorBuild.js';
import {
  RANGER_SKILL_POOL,
  RANGER_SKILL_MAP,
  RANGER_BUILD_PRESETS,
  resolveRangerLoadout,
} from './data/rangerBuild.js';

export {
  WARRIOR_SKILL_POOL,
  WARRIOR_LOADOUT_PRESETS,
  resolveWarriorLoadout,
  RANGER_SKILL_POOL,
  RANGER_SKILL_MAP,
  RANGER_BUILD_PRESETS,
  resolveRangerLoadout,
};

export const SKILL_UNLOCK_LEVELS = [1, 2, 4, 6];

export const CLASS_ORDER = ['warrior', 'ranger', 'witch', 'cleric', 'assassin', 'necromancer', 'paladin'];

/**
 * Resolves a Warrior loadout preset or array of up to 4 skill IDs into
 * the active 4-skill definition list from WARRIOR_SKILL_POOL.
 * @param {string|string[]} [skillIds]
 * @returns {object[]}
 */
export function getWarriorSkillsForLoadout(skillIds) {
  const resolved = resolveWarriorLoadout(skillIds);
  return resolved.map((id, idx) => {
    const def = WARRIOR_SKILL_MAP[id] || WARRIOR_SKILL_POOL[idx];
    return { ...def };
  });
}

/**
 * Resolves a Ranger loadout preset or array of up to 4 skill IDs into
 * the active 4-skill definition list from RANGER_SKILL_POOL.
 * @param {string|string[]} [skillIds]
 * @returns {object[]}
 */
export function getRangerSkillsForLoadout(skillIds) {
  const resolved = resolveRangerLoadout(skillIds);
  return resolved.map((id, idx) => {
    const def = RANGER_SKILL_MAP[id] || RANGER_SKILL_POOL[idx];
    return { ...def };
  });
}

export const CLASS_DEFS = {
  warrior: {
    id: 'warrior',
    name: 'Warrior',
    spriteKey: 'warrior',
    color: '#e64855',
    resource: CLASS_RESOURCES.warrior,
    primary: {
      id: 'warrior_primary',
      name: 'Iron Cleave',
      cooldown: 0.24,
      motion: 'lunge_forward',
      singleTarget: true,
      angleSpan: 1.05,
      radius: 2.2,
      ...SKILL_RESOURCE_RULES.warrior_primary,
      primitives: [
        {
          type: 'arc_sweep',
          radius: 2.2,
          angleSpan: 1.05,
          singleTarget: true,
          colorStart: '#f8fafc',
          colorEnd: '#e64855',
          dmgMult: 1.0,
          kb: 4.2,
        },
      ],
    },
    dash: {
      id: 'warrior_dash',
      name: 'Rush + Bash',
      cooldown: 0.95,
      motion: 'lunge_forward',
      speed: 14.5,
      duration: 0.19,
      invuln: 0.30,
      color: '#e64855',
      autoTarget: true,
      snapRange: 6.5,
      bashRadius: 1.35,
      bashStun: 1.15,
      ramDmgMult: 0.75,
      ramKb: 6.0,
      ...SKILL_RESOURCE_RULES.warrior_dash,
    },
    skillPool: WARRIOR_SKILL_POOL,
    skills: getWarriorSkillsForLoadout(WARRIOR_LOADOUT_PRESETS.hybrid),
  },

  ranger: {
    id: 'ranger',
    name: 'Ranger',
    spriteKey: 'ranger',
    color: '#4ade80',
    resource: CLASS_RESOURCES.ranger,
    primary: {
      id: 'ranger_primary',
      name: 'Longbow Shot',
      cooldown: 0.24,
      motion: 'lunge_forward',
      ...SKILL_RESOURCE_RULES.ranger_primary,
      primitives: [
        { type: 'projectile_volley', count: 1, spread: 0, speed: 13.4, icon: 'arrow', color: '#4ade80', trailColor: '#bbf7d0', dmgMult: 1.0, life: 1.15 },
      ],
    },
    dash: {
      id: 'ranger_dash',
      name: 'Windstep Vault',
      cooldown: 0.9,
      motion: 'backstep',
      speed: 14.0,
      duration: 0.17,
      invuln: 0.30,
      color: '#4ade80',
      ...SKILL_RESOURCE_RULES.ranger_dash,
    },
    skillPool: RANGER_SKILL_POOL,
    skills: getRangerSkillsForLoadout(RANGER_BUILD_PRESETS.hybrid),
  },

  witch: {
    id: 'witch',
    name: 'Witch',
    spriteKey: 'witch',
    color: '#c084fc',
    resource: CLASS_RESOURCES.witch,
    primary: {
      name: 'Psychic Bolt',
      cooldown: 0.25,
      motion: 'cast_raise',
      primitives: [
        { type: 'projectile_volley', count: 1, spread: 0, speed: 12.0, icon: 'bolt', color: '#c084fc', trailColor: '#e9d5ff', dmgMult: 1.0, life: 1.1 },
      ],
    },
    dash: {
      name: 'Phase Step',
      cooldown: 1.0,
      motion: 'blink_teleport',
      blinkDist: 4.0,
      invuln: 0.28,
      color: '#c084fc',
    },
    skills: [
      {
        id: 'miasma',
        name: 'Miasma',
        cooldown: 3.2,
        unlockLevel: 1,
        motion: 'cast_raise',
        ...SKILL_RESOURCE_RULES.miasma,
        primitives: [
          { type: 'ground_zone', zoneType: 'miasma', targetAim: true, radius: 3.0, duration: 5.0, tickRate: 0.55, color: '#a855f7', dmgMult: 0.5, slow: true, weaken: true, label: 'MIASMA' },
        ],
      },
      {
        id: 'conductive_arc',
        name: 'Conductive Arc',
        cooldown: 2.2,
        unlockLevel: 2,
        motion: 'cast_raise',
        ...SKILL_RESOURCE_RULES.conductive_arc,
        primitives: [
          { type: 'projectile_volley', count: 1, spread: 0, speed: 13.5, icon: 'lightning', color: '#38bdf8', trailColor: '#bae6fd', dmgMult: 1.4, chainBounce: 4, life: 1.2 },
        ],
      },
      {
        id: 'ice_burst',
        name: 'Ice Burst',
        cooldown: 3.2,
        unlockLevel: 4,
        motion: 'cast_raise',
        ...SKILL_RESOURCE_RULES.ice_burst,
        primitives: [
          { type: 'aura_ring', radius: 3.7, color: '#6ce3ff', dmgMult: 1.5, proc: { type: 'chill', chance: 1.0, label: 'CHILL' }, kb: 5.5, shake: 4 },
        ],
      },
      {
        id: 'spiritual_rupture',
        name: 'Spiritual Rupture',
        cooldown: 4.0,
        unlockLevel: 6,
        motion: 'cast_raise',
        ...SKILL_RESOURCE_RULES.spiritual_rupture,
        primitives: [
          { type: 'ground_zone', zoneType: 'rupture', targetAim: true, radius: 3.4, duration: 1.0, tickRate: 2.0, color: '#e879f9', dmgMult: 2.8, kb: 7.5, detonateAtEnd: true, label: 'RUPTURE' },
        ],
      },
    ],
  },

  cleric: {
    id: 'cleric',
    name: 'Cleric',
    spriteKey: 'cleric',
    color: '#f5c542',
    resource: CLASS_RESOURCES.cleric,
    primary: {
      id: 'cleric_primary',
      name: 'Sunmace Swing',
      cooldown: 0.25,
      motion: 'lunge_forward',
      ...SKILL_RESOURCE_RULES.cleric_primary,
      primitives: [
        { type: 'arc_sweep', radius: 2.3, angleSpan: 1.65, colorStart: '#fef08a', colorEnd: '#f5c542', dmgMult: 1.0, kb: 3.8 },
      ],
    },
    dash: {
      name: 'Stride Dash',
      cooldown: 0.95,
      motion: 'lunge_forward',
      speed: 13.8,
      duration: 0.18,
      invuln: 0.28,
      color: '#f5c542',
    },
    skills: [
      {
        id: 'direct_heal',
        name: 'Direct Heal',
        cooldown: 2.4,
        unlockLevel: 1,
        motion: 'cast_raise',
        ...SKILL_RESOURCE_RULES.direct_heal,
        primitives: [
          { type: 'direct_heal', baseHeal: 28, intScale: 1.65, radius: 4.2, color: '#fde047', applyToPartner: true, label: 'DIRECT HEAL' },
        ],
      },
      {
        id: 'divine_blessing',
        name: 'Divine Blessing',
        cooldown: 5.0,
        unlockLevel: 2,
        motion: 'cast_raise',
        ...SKILL_RESOURCE_RULES.divine_blessing,
        primitives: [
          { type: 'single_target_buff', buffType: 'divineBlessing', allStatsPct: 0.10, duration: 8.0, radius: 4.5, color: '#f5c542', label: '+10% ALL STATS' },
        ],
      },
      {
        id: 'ranged_smite',
        name: 'Ranged Smite',
        cooldown: 2.2,
        unlockLevel: 4,
        motion: 'cast_raise',
        ...SKILL_RESOURCE_RULES.ranged_smite,
        primitives: [
          { type: 'projectile_volley', count: 1, spread: 0, speed: 13.8, icon: 'sunlance', color: '#fde047', trailColor: '#fef9c3', dmgMult: 1.65, intScale: 0.85, proc: { type: 'burn', chance: 1.0, label: 'BURN' }, life: 1.15 },
        ],
      },
      {
        id: 'holy_pillars',
        name: 'Holy Pillars',
        cooldown: 4.6,
        unlockLevel: 6,
        motion: 'cast_raise',
        ...SKILL_RESOURCE_RULES.holy_pillars,
        primitives: [
          { type: 'aura_ring', radius: 3.6, color: '#f59e0b', orbitType: 'holy_pillars', orbitCount: 4, duration: 5.8, dmgMult: 0.95, label: 'HOLY PILLARS' },
        ],
      },
    ],
  },

  assassin: {
    id: 'assassin',
    name: 'Assassin',
    spriteKey: 'assassin',
    color: '#fb7185',
    resource: CLASS_RESOURCES.assassin,
    primary: {
      name: 'Twin Fang',
      cooldown: 0.20,
      motion: 'lunge_forward',
      ...SKILL_RESOURCE_RULES.assassin_primary,
      primitives: [
        { type: 'arc_sweep', radius: 2.15, angleSpan: 2.1, colorStart: '#f8fafc', colorEnd: '#fb7185', dmgMult: 0.95, kb: 2.8 },
      ],
    },
    dash: {
      name: 'Veil Dash',
      cooldown: 0.85,
      motion: 'lunge_forward',
      speed: 15.2,
      duration: 0.16,
      invuln: 0.34,
      color: '#fb7185',
      ...SKILL_RESOURCE_RULES.assassin_dash,
    },
    skills: [
      {
        id: 'razor_spray',
        name: 'Razor Spray',
        cooldown: 2.0,
        unlockLevel: 1,
        motion: 'spin_360',
        ...SKILL_RESOURCE_RULES.razor_spray,
        primitives: [
          { type: 'projectile_volley', count: 8, spread: Math.PI * 2, speed: 11.4, icon: 'dagger', color: '#e2e8f0', trailColor: '#4ade80', dmgMult: 0.95, proc: { type: 'poison', chance: 1.0, label: 'POISON' }, life: 0.8 },
        ],
      },
      {
        id: 'blindside',
        name: 'Blindside',
        cooldown: 2.5,
        unlockLevel: 2,
        motion: 'blink_teleport',
        blinkBehindTarget: true,
        invuln: 0.35,
        color: '#fb7185',
        ...SKILL_RESOURCE_RULES.blindside,
        primitives: [
          { type: 'arc_sweep', radius: 2.4, angleSpan: 2.2, colorStart: '#f43f5e', colorEnd: '#f5c542', dmgMult: 1.9, forceCrit: true, kb: 3.0 },
        ],
      },
      {
        id: 'smoke_bomb',
        name: 'Smoke Bomb',
        cooldown: 4.2,
        unlockLevel: 4,
        motion: 'backstep',
        ...SKILL_RESOURCE_RULES.smoke_bomb,
        primitives: [
          { type: 'ground_zone', zoneType: 'smoke', radius: 3.0, duration: 4.8, tickRate: 0.5, color: '#64748b', stealthDodge: true, slow: true, label: 'SMOKE VEIL' },
        ],
      },
      {
        id: 'deadly_strikes',
        name: 'Deadly Strikes',
        cooldown: 3.8,
        unlockLevel: 6,
        motion: 'lunge_forward',
        ...SKILL_RESOURCE_RULES.deadly_strikes,
        primitives: [
          { type: 'multi_slash', hits: 4, radius: 2.9, dmgMult: 0.85, color: '#fb7185' },
        ],
      },
    ],
  },

  necromancer: {
    id: 'necromancer',
    name: 'Necromancer',
    spriteKey: 'necromancer',
    color: '#2dd4bf',
    resource: CLASS_RESOURCES.necromancer,
    primary: {
      name: 'Psychic Bolt',
      cooldown: 0.25,
      motion: 'cast_raise',
      primitives: [
        { type: 'projectile_volley', count: 1, spread: 0, speed: 12.0, icon: 'bolt', color: '#2dd4bf', trailColor: '#99f6e4', dmgMult: 1.0, life: 1.1 },
      ],
    },
    dash: {
      name: 'Wraith Slip',
      cooldown: 0.95,
      motion: 'lunge_forward',
      speed: 14.0,
      duration: 0.18,
      invuln: 0.32,
      color: '#2dd4bf',
    },
    skills: [
      {
        id: 'wake_the_dead',
        name: 'Wake the Dead',
        cooldown: 1.6,
        unlockLevel: 1,
        motion: 'cast_raise',
        requiresCorpse: true,
        ...SKILL_RESOURCE_RULES.wake_the_dead,
        primitives: [
          { type: 'summon_or_detonate', mode: 'summon_skeleton', range: 7.0, maxMinions: 4, color: '#2dd4bf' },
        ],
      },
      {
        id: 'ossuary_ward',
        name: 'Ossuary Ward',
        cooldown: 4.2,
        unlockLevel: 2,
        motion: 'cast_raise',
        ...SKILL_RESOURCE_RULES.ossuary_ward,
        primitives: [
          { type: 'aura_ring', radius: 2.35, color: '#e2e8f0', orbitType: 'ossuary_ward', orbitCount: 4, duration: 6.5, dmgMult: 0.75, kb: 4.2, label: 'BONE SHIELD' },
        ],
      },
      {
        id: 'wither_toll',
        name: 'Wither Toll',
        cooldown: 3.2,
        unlockLevel: 4,
        motion: 'cast_raise',
        ...SKILL_RESOURCE_RULES.wither_toll,
        primitives: [
          { type: 'ground_zone', zoneType: 'wither', targetAim: true, radius: 3.2, duration: 5.2, tickRate: 0.55, color: '#14b8a6', dmgMult: 0.5, slow: true, armorShred: true, label: 'WITHER' },
        ],
      },
      {
        id: 'marrow_detonation',
        name: 'Marrow Detonation',
        cooldown: 3.0,
        unlockLevel: 6,
        motion: 'cast_raise',
        requiresCorpseOrMinion: true,
        ...SKILL_RESOURCE_RULES.marrow_detonation,
        primitives: [
          { type: 'summon_or_detonate', mode: 'marrow_detonate', range: 8.0, radius: 3.8, color: '#dc2626', dmgMult: 2.9, kb: 7.8, shake: 8 },
        ],
      },
    ],
  },

  paladin: {
    id: 'paladin',
    name: 'Paladin',
    spriteKey: 'paladin',
    color: '#fbbf24',
    resource: CLASS_RESOURCES.paladin,
    primary: {
      name: 'Holy Cleave',
      cooldown: 0.25,
      motion: 'lunge_forward',
      primitives: [
        { type: 'arc_sweep', radius: 2.45, angleSpan: 2.1, colorStart: '#fef08a', colorEnd: '#fbbf24', dmgMult: 1.0, kb: 4.4 },
      ],
    },
    dash: {
      name: 'Shield Charge',
      cooldown: 0.9,
      motion: 'lunge_forward',
      speed: 14.2,
      duration: 0.19,
      invuln: 0.34,
      color: '#fbbf24',
      ramDmgMult: 0.75,
      ramKb: 6.4,
    },
    skills: [
      {
        id: 'shield_bash',
        name: 'Shield Bash',
        cooldown: 1.8,
        unlockLevel: 1,
        motion: 'lunge_forward',
        ...SKILL_RESOURCE_RULES.shield_bash,
        primitives: [
          { type: 'arc_sweep', radius: 2.8, angleSpan: 1.85, colorStart: '#fde047', colorEnd: '#d97706', dmgMult: 1.45, kb: 7.4, stun: 1.35, shake: 4 },
        ],
      },
      {
        id: 'judgment_strike',
        name: 'Judgment Strike',
        cooldown: 2.6,
        unlockLevel: 2,
        motion: 'cast_raise',
        ...SKILL_RESOURCE_RULES.judgment_strike,
        primitives: [
          { type: 'ground_zone', zoneType: 'hallowed', targetAim: true, radius: 3.1, duration: 3.6, tickRate: 0.55, color: '#fbbf24', dmgMult: 1.15, slow: true, proc: { type: 'burn', chance: 1.0, label: 'BURN' }, label: 'JUDGMENT' },
        ],
      },
      {
        id: 'sanctuary_aura',
        name: 'Sanctuary Aura',
        cooldown: 4.8,
        unlockLevel: 4,
        motion: 'cast_raise',
        ...SKILL_RESOURCE_RULES.sanctuary_aura,
        primitives: [
          { type: 'aura_ring', radius: 4.0, color: '#fde047', buffType: 'aegis', duration: 6.5, healPct: 0.15, applyToPartner: true, label: 'AEGIS + SHIELD' },
        ],
      },
      {
        id: 'heavenly_verdict',
        name: 'Heavenly Verdict',
        cooldown: 3.8,
        unlockLevel: 6,
        motion: 'cast_raise',
        ...SKILL_RESOURCE_RULES.heavenly_verdict,
        primitives: [
          { type: 'aura_ring', radius: 4.2, color: '#fbbf24', dmgMult: 2.35, kb: 7.8, stun: 1.6, shake: 7, proc: { type: 'burn', chance: 1.0, label: 'BURN' }, label: 'VERDICT' },
        ],
      },
    ],
  },
};
