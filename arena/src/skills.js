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
import {
  WITCH_SKILL_POOL,
  WITCH_SKILL_MAP,
  WITCH_BUILD_PRESETS,
  resolveWitchLoadout,
} from './data/witchBuild.js';
import {
  CLERIC_SKILL_POOL,
  CLERIC_SKILL_MAP,
  CLERIC_BUILD_PRESETS,
  resolveClericLoadout,
} from './data/clericBuild.js';
import {
  ASSASSIN_SKILL_POOL,
  ASSASSIN_SKILL_MAP,
  ASSASSIN_BUILD_PRESETS,
  resolveAssassinLoadout,
} from './data/assassinBuild.js';
import {
  NECROMANCER_SKILL_POOL,
  NECROMANCER_SKILL_MAP,
  NECROMANCER_BUILD_PRESETS,
  resolveNecromancerLoadout,
} from './data/necromancerBuild.js';
import {
  PALADIN_SKILL_POOL,
  PALADIN_SKILL_MAP,
  PALADIN_BUILD_PRESETS,
  resolvePaladinLoadout,
} from './data/paladinBuild.js';

export {
  WARRIOR_SKILL_POOL,
  WARRIOR_LOADOUT_PRESETS,
  resolveWarriorLoadout,
  RANGER_SKILL_POOL,
  RANGER_SKILL_MAP,
  RANGER_BUILD_PRESETS,
  resolveRangerLoadout,
  WITCH_SKILL_POOL,
  WITCH_SKILL_MAP,
  WITCH_BUILD_PRESETS,
  resolveWitchLoadout,
  CLERIC_SKILL_POOL,
  CLERIC_SKILL_MAP,
  CLERIC_BUILD_PRESETS,
  resolveClericLoadout,
  ASSASSIN_SKILL_POOL,
  ASSASSIN_SKILL_MAP,
  ASSASSIN_BUILD_PRESETS,
  resolveAssassinLoadout,
  NECROMANCER_SKILL_POOL,
  NECROMANCER_SKILL_MAP,
  NECROMANCER_BUILD_PRESETS,
  resolveNecromancerLoadout,
  PALADIN_SKILL_POOL,
  PALADIN_SKILL_MAP,
  PALADIN_BUILD_PRESETS,
  resolvePaladinLoadout,
};

export const SKILL_UNLOCK_LEVELS = [1, 2, 4, 6];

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

/**
 * Resolves a Witch loadout preset or array of up to 4 skill IDs into
 * the active 4-skill definition list from WITCH_SKILL_POOL.
 * @param {string|string[]} [skillIds]
 * @returns {object[]}
 */
export function getWitchSkillsForLoadout(skillIds) {
  const resolved = resolveWitchLoadout(skillIds);
  return resolved.map((id, idx) => {
    const def = WITCH_SKILL_MAP[id] || WITCH_SKILL_POOL[idx];
    return { ...def };
  });
}

/**
 * Resolves a Cleric loadout preset or array of up to 4 skill IDs into
 * the active 4-skill definition list from CLERIC_SKILL_POOL.
 * @param {string|string[]} [skillIds]
 * @returns {object[]}
 */
export function getClericSkillsForLoadout(skillIds) {
  const resolved = resolveClericLoadout(skillIds);
  return resolved.map((id, idx) => {
    const def = CLERIC_SKILL_MAP[id] || CLERIC_SKILL_POOL[idx];
    return { ...def };
  });
}

/**
 * Resolves an Assassin loadout preset or array of up to 4 skill IDs into
 * the active 4-skill definition list from ASSASSIN_SKILL_POOL.
 * @param {string|string[]} [skillIds]
 * @returns {object[]}
 */
export function getAssassinSkillsForLoadout(skillIds) {
  const resolved = resolveAssassinLoadout(skillIds);
  return resolved.map((id, idx) => {
    const def = ASSASSIN_SKILL_MAP[id] || ASSASSIN_SKILL_POOL[idx];
    return { ...def };
  });
}

/**
 * Resolves a Necromancer loadout preset or array of up to 4 skill IDs into
 * the active 4-skill definition list from NECROMANCER_SKILL_POOL.
 * @param {string|string[]} [skillIds]
 * @returns {object[]}
 */
export function getNecromancerSkillsForLoadout(skillIds) {
  const resolved = resolveNecromancerLoadout(skillIds);
  return resolved.map((id, idx) => {
    const def = NECROMANCER_SKILL_MAP[id] || NECROMANCER_SKILL_POOL[idx];
    return { ...def };
  });
}

/**
 * Resolves a Paladin loadout preset or array of up to 4 skill IDs into
 * the active 4-skill definition list from PALADIN_SKILL_POOL.
 * @param {string|string[]} [skillIds]
 * @returns {object[]}
 */
export function getPaladinSkillsForLoadout(skillIds) {
  const resolved = resolvePaladinLoadout(skillIds);
  return resolved.map((id, idx) => {
    const def = PALADIN_SKILL_MAP[id] || PALADIN_SKILL_POOL[idx];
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
      angleSpan: 1.15,
      radius: 2.25,
      ...SKILL_RESOURCE_RULES.warrior_primary,
      primitives: [
        {
          type: 'arc_sweep',
          radius: 2.25,
          angleSpan: 1.15,
          singleTarget: true,
          slashStyle: 'steel_cleave',
          colorStart: '#f8fafc',
          colorEnd: '#94a3b8',
          dmgMult: 1.0,
          kb: 1.8,
        },
      ],
    },
    dash: {
      id: 'warrior_dash',
      name: 'Rush + Bash',
      cooldown: 0.95,
      motion: 'lunge_forward',
      speed: 14.8,
      duration: 0.19,
      invuln: 0.30,
      color: '#e64855',
      autoTarget: true,
      snapRange: 6.5,
      bashRadius: 1.45,
      bashStun: 0.75,
      bashShred: 3.5,
      ramDmgMult: 0.85,
      ramKb: 2.4,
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
        { type: 'projectile_volley', count: 1, spread: 0, speed: 12.6, icon: 'bolt', color: '#c084fc', trailColor: '#e9d5ff', dmgMult: 0.92, intScale: 0.35, life: 1.1 },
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
    skillPool: WITCH_SKILL_POOL,
    skills: getWitchSkillsForLoadout(WITCH_BUILD_PRESETS.hybrid),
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
        { type: 'arc_sweep', radius: 2.35, angleSpan: 1.75, slashStyle: 'solar_mace', colorStart: '#fef08a', colorEnd: '#f5c542', dmgMult: 0.94, intScale: 0.30, kb: 3.8 },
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
    skillPool: CLERIC_SKILL_POOL,
    skills: getClericSkillsForLoadout(CLERIC_BUILD_PRESETS.hybrid),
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
        {
          type: 'arc_sweep',
          radius: 2.2,
          angleSpan: 2.1,
          slashStyle: 'twin_fang',
          colorStart: '#f8fafc',
          colorEnd: '#fb7185',
          dmgMult: 0.95,
          stealthBonus: 0.35,
          stealthForceCrit: true,
          kb: 2.6,
        },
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
    skillPool: ASSASSIN_SKILL_POOL,
    skills: getAssassinSkillsForLoadout(ASSASSIN_BUILD_PRESETS.hybrid),
  },

  necromancer: {
    id: 'necromancer',
    name: 'Necromancer',
    spriteKey: 'necromancer',
    color: '#2dd4bf',
    resource: CLASS_RESOURCES.necromancer,
    primary: {
      name: 'Soul Bolt',
      cooldown: 0.25,
      motion: 'cast_raise',
      primitives: [
        {
          type: 'projectile_volley',
          count: 1,
          spread: 0,
          speed: 13.0,
          icon: 'soul_bolt',
          color: '#2dd4bf',
          trailColor: '#99f6e4',
          dmgMult: 0.95,
          intScale: 0.35,
          soulMark: 5.0,
          life: 1.15,
        },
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
    skillPool: NECROMANCER_SKILL_POOL,
    skills: getNecromancerSkillsForLoadout(NECROMANCER_BUILD_PRESETS.hybrid),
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
        {
          type: 'arc_sweep',
          radius: 2.5,
          angleSpan: 2.05,
          slashStyle: 'holy_cleave',
          colorStart: '#fef08a',
          colorEnd: '#fbbf24',
          dmgMult: 1.0,
          defScale: 0.28,
          kb: 4.2,
        },
      ],
    },
    dash: {
      name: 'Shield Charge',
      cooldown: 0.9,
      motion: 'lunge_forward',
      speed: 14.4,
      duration: 0.19,
      invuln: 0.34,
      color: '#fbbf24',
      bashRadius: 1.35,
      bashStun: 0.55,
      bashShred: 3.0,
      ramDmgMult: 0.85,
      ramKb: 6.0,
    },
    skillPool: PALADIN_SKILL_POOL,
    skills: getPaladinSkillsForLoadout(PALADIN_BUILD_PRESETS.hybrid),
  },
};
