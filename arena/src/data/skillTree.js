/**
 * Unified Skill Tree Definitions & Pure Allocation Logic for All 7 Classes
 *
 * Architecture:
 * - Diablo-inspired 2-branch vertical spine (T1 -> T2 -> T3 -> T4 active skills, 0/5 ranks each)
 * - Flanking Minor Passives (0/3 ranks each, 2 per branch)
 * - Center Hybrid Bridge Notable (0/1 rank, unlocks once >= 2 pts spent in BOTH branches)
 * - PoE-inspired Branch Capstone Keystones (0/1 rank, unlocks at T4 >= 1 & >= 6 pts in branch)
 *
 * All functions are pure and decoupled from DOM/canvas so they can be tested in Node.
 */

import {
  CLASS_DEFS,
  WARRIOR_LOADOUT_PRESETS,
  RANGER_BUILD_PRESETS,
  WITCH_BUILD_PRESETS,
  CLERIC_BUILD_PRESETS,
  ASSASSIN_BUILD_PRESETS,
  NECROMANCER_BUILD_PRESETS,
  PALADIN_BUILD_PRESETS,
} from '../skills.js';

export const SANDBOX_SKILL_POINTS = 24;
export const ACTIVE_MAX_RANK = 5;
export const PASSIVE_MAX_RANK = 3;
export const KEYSTONE_BRANCH_REQ = 6;
export const HYBRID_EACH_BRANCH_REQ = 2;

export const SKILL_RANK_POWER_PER_RANK = 0.10; // +10% skill power per rank above 1 (Rank 5 = +40%)
export const SKILL_RANK_CDR_PER_RANK = 0.04;   // -4% cooldown per rank above 1 (Rank 5 = -16%)

/**
 * Class-specific tree blueprint metadata (branches, minor passives, hybrid notable, keystones, presets).
 * Active skill nodes are hydrated directly from CLASS_DEFS[classId].skillPool so skill definitions stay single-source.
 */
export const CLASS_TREE_CONFIGS = {
  warrior: {
    classId: 'warrior',
    title: 'Warrior',
    subtitle: 'Vanguard Discipline & Berserker Fury',
    accent: '#e64855',
    accentSoft: 'rgba(230, 72, 85, 0.16)',
    branches: [
      {
        id: 'tank',
        name: 'Rage Tank',
        subtitle: 'Guard, Taunt & Tremors',
        accent: '#60a5fa',
      },
      {
        id: 'berserker',
        name: 'Berserker',
        subtitle: 'Bleed, Frenzy & Execute',
        accent: '#f87171',
      },
    ],
    presets: [
      { id: 'tank', label: 'Rage Tank', skills: WARRIOR_LOADOUT_PRESETS.tank, focusBranch: 'tank' },
      { id: 'berserker', label: 'Berserker', skills: WARRIOR_LOADOUT_PRESETS.berserker, focusBranch: 'berserker' },
      { id: 'hybrid', label: 'Hybrid', skills: WARRIOR_LOADOUT_PRESETS.hybrid, focusBranch: 'hybrid' },
    ],
    passives: {
      tank: [
        {
          id: 'war_p_a1',
          name: 'Ironhide Plating',
          icon: 'shield',
          tier: 1,
          maxRank: PASSIVE_MAX_RANK,
          perRank: { maxHpPct: 0.06, defPct: 0.05 },
          summary: '+6% Max HP and +5% DEF per rank.',
        },
        {
          id: 'war_p_a2',
          name: 'Stoic Momentum',
          icon: 'flame',
          tier: 3,
          maxRank: PASSIVE_MAX_RANK,
          perRank: { rageGainPct: 0.10, cdrPct: 0.03 },
          summary: '+10% Rage generation and -3% skill cooldowns per rank.',
        },
      ],
      berserker: [
        {
          id: 'war_p_b1',
          name: 'Honed Edge',
          icon: 'blade',
          tier: 1,
          maxRank: PASSIVE_MAX_RANK,
          perRank: { atkPct: 0.05, critAdd: 0.025 },
          summary: '+5% ATK and +2.5% Crit Chance per rank.',
        },
        {
          id: 'war_p_b2',
          name: 'Relentless Tempo',
          icon: 'bolt',
          tier: 3,
          maxRank: PASSIVE_MAX_RANK,
          perRank: { atkSpeedPct: 0.06, critDmgAdd: 0.08 },
          summary: '+6% Attack Speed and +8% Crit Damage per rank.',
        },
      ],
    },
    hybrid: {
      id: 'war_hybrid',
      name: "Warlord's Cadence",
      icon: 'crown',
      maxRank: 1,
      perRank: { maxHpPct: 0.08, atkPct: 0.08, rageGainPct: 0.15, cdrPct: 0.06 },
      summary: 'Bridges Iron Guard and Fury: +8% Max HP, +8% ATK, +15% Rage Gain, and -6% Skill Cooldowns.',
    },
    keystones: {
      tank: {
        id: 'war_key_a',
        name: 'Unbreakable Juggernaut',
        icon: 'bastion',
        maxRank: 1,
        perRank: { maxHpPct: 0.24, defPct: 0.26, rageGainPct: 0.20, cdrPct: 0.08 },
        summary: 'Become an immovable frontline bastion: +24% Max HP, +26% DEF, +20% Rage Gain, and -8% Skill Cooldowns.',
      },
      berserker: {
        id: 'war_key_b',
        name: 'Blood Frenzy',
        icon: 'skull',
        maxRank: 1,
        perRank: { atkPct: 0.22, critAdd: 0.10, critDmgAdd: 0.25, atkSpeedPct: 0.16, defPct: -0.10 },
        summary: 'Trade armor for overwhelming carnage: +22% ATK, +10% Crit, +25% Crit Damage, +16% Attack Speed, and -10% DEF.',
      },
    },
  },

  ranger: {
    classId: 'ranger',
    title: 'Ranger',
    subtitle: 'Wilderness Bond & Deadeye Marksman',
    accent: '#4ade80',
    accentSoft: 'rgba(74, 222, 128, 0.15)',
    branches: [
      {
        id: 'pet_support',
        name: 'Beast & Traps',
        subtitle: 'Companion & Field Control',
        accent: '#34d399',
      },
      {
        id: 'damage',
        name: 'Marksman',
        subtitle: 'Volleys, Snipes & Haste',
        accent: '#a3e635',
      },
    ],
    presets: [
      { id: 'pet_support', label: 'Pet & Traps', skills: RANGER_BUILD_PRESETS.pet_support, focusBranch: 'pet_support' },
      { id: 'damage', label: 'Marksman', skills: RANGER_BUILD_PRESETS.damage, focusBranch: 'damage' },
      { id: 'hybrid', label: 'Hybrid', skills: RANGER_BUILD_PRESETS.hybrid, focusBranch: 'hybrid' },
    ],
    passives: {
      pet_support: [
        {
          id: 'rng_p_a1',
          name: 'Wild Kinship',
          icon: 'paw',
          tier: 1,
          maxRank: PASSIVE_MAX_RANK,
          perRank: { companionPowerPct: 0.12, maxHpPct: 0.04 },
          summary: '+12% Companion HP & ATK and +4% Ranger Max HP per rank.',
        },
        {
          id: 'rng_p_a2',
          name: 'Trapper Craft',
          icon: 'gear',
          tier: 3,
          maxRank: PASSIVE_MAX_RANK,
          perRank: { cdrPct: 0.05, dodgeAdd: 0.025 },
          summary: '-5% Skill Cooldowns and +2.5% Dodge per rank.',
        },
      ],
      damage: [
        {
          id: 'rng_p_b1',
          name: 'Keen Sight',
          icon: 'eye',
          tier: 1,
          maxRank: PASSIVE_MAX_RANK,
          perRank: { critAdd: 0.03, critDmgAdd: 0.08 },
          summary: '+3% Crit Chance and +8% Crit Damage per rank.',
        },
        {
          id: 'rng_p_b2',
          name: 'Windstrider',
          icon: 'wind',
          tier: 3,
          maxRank: PASSIVE_MAX_RANK,
          perRank: { atkSpeedPct: 0.06, speedPct: 0.04 },
          summary: '+6% Attack Speed and +4% Move Speed per rank.',
        },
      ],
    },
    hybrid: {
      id: 'rng_hybrid',
      name: 'Apex Synergy',
      icon: 'crown',
      maxRank: 1,
      perRank: { companionPowerPct: 0.18, atkPct: 0.08, speedPct: 0.08, cdrPct: 0.06 },
      summary: 'Hunt as one: +18% Companion Power, +8% ATK, +8% Move Speed, and -6% Skill Cooldowns.',
    },
    keystones: {
      pet_support: {
        id: 'rng_key_a',
        name: 'Alpha Packmaster',
        icon: 'paw',
        maxRank: 1,
        perRank: { companionPowerPct: 0.38, atkSpeedPct: 0.14, cdrPct: 0.12, maxHpPct: 0.10 },
        summary: 'Empower your beast to lead the assault: +38% Companion Power, +14% Attack Speed, -12% Skill Cooldowns, +10% Max HP.',
      },
      damage: {
        id: 'rng_key_b',
        name: 'Deadeye Focus',
        icon: 'eye',
        maxRank: 1,
        perRank: { atkPct: 0.20, critAdd: 0.12, critDmgAdd: 0.34, resourceCostPct: -0.15 },
        summary: 'Lethal precision on every draw: +20% ATK, +12% Crit, +34% Crit Damage, and -15% Focus Cost.',
      },
    },
  },

  witch: {
    classId: 'witch',
    title: 'Witch',
    subtitle: 'Occult Hexcraft & Elemental Tempest',
    accent: '#c084fc',
    accentSoft: 'rgba(192, 132, 252, 0.16)',
    branches: [
      {
        id: 'hex',
        name: 'Hex & Occult',
        subtitle: 'Curses, Rupture & Pact',
        accent: '#d946ef',
      },
      {
        id: 'elemental',
        name: 'Elemental',
        subtitle: 'Frost, Lightning & Storm',
        accent: '#38bdf8',
      },
    ],
    presets: [
      { id: 'hex', label: 'Hex / Occult', skills: WITCH_BUILD_PRESETS.hex, focusBranch: 'hex' },
      { id: 'elemental', label: 'Elemental', skills: WITCH_BUILD_PRESETS.elemental, focusBranch: 'elemental' },
      { id: 'hybrid', label: 'Hybrid', skills: WITCH_BUILD_PRESETS.hybrid, focusBranch: 'hybrid' },
    ],
    passives: {
      hex: [
        {
          id: 'wtc_p_a1',
          name: 'Malefic Lore',
          icon: 'orb',
          tier: 1,
          maxRank: PASSIVE_MAX_RANK,
          perRank: { intPct: 0.07, resourceCostPct: -0.05 },
          summary: '+7% INT and -5% Mana Cost per rank.',
        },
        {
          id: 'wtc_p_a2',
          name: 'Soul Siphon',
          icon: 'flame',
          tier: 3,
          maxRank: PASSIVE_MAX_RANK,
          perRank: { cdrPct: 0.05, maxHpPct: 0.05 },
          summary: '-5% Skill Cooldowns and +5% Max HP per rank.',
        },
      ],
      elemental: [
        {
          id: 'wtc_p_b1',
          name: 'Storm Conduit',
          icon: 'bolt',
          tier: 1,
          maxRank: PASSIVE_MAX_RANK,
          perRank: { intPct: 0.06, critAdd: 0.025 },
          summary: '+6% INT and +2.5% Crit Chance per rank.',
        },
        {
          id: 'wtc_p_b2',
          name: 'Crackling Surge',
          icon: 'wind',
          tier: 3,
          maxRank: PASSIVE_MAX_RANK,
          perRank: { critDmgAdd: 0.10, atkSpeedPct: 0.05 },
          summary: '+10% Crit Damage and +5% Cast/Attack Speed per rank.',
        },
      ],
    },
    hybrid: {
      id: 'wtc_hybrid',
      name: 'Arcane Malice',
      icon: 'crown',
      maxRank: 1,
      perRank: { intPct: 0.12, critAdd: 0.05, cdrPct: 0.08, resourceCostPct: -0.10 },
      summary: 'Weave curses into storms: +12% INT, +5% Crit, -8% Skill Cooldowns, and -10% Mana Cost.',
    },
    keystones: {
      hex: {
        id: 'wtc_key_a',
        name: 'Coven Sovereign',
        icon: 'orb',
        maxRank: 1,
        perRank: { intPct: 0.25, cdrPct: 0.16, resourceCostPct: -0.18, maxHpPct: 0.12 },
        summary: 'Unending occult cadence: +25% INT, -16% Skill Cooldowns, -18% Mana Cost, and +12% Max HP.',
      },
      elemental: {
        id: 'wtc_key_b',
        name: 'Eye of the Tempest',
        icon: 'bolt',
        maxRank: 1,
        perRank: { intPct: 0.22, critAdd: 0.12, critDmgAdd: 0.32, speedPct: 0.12 },
        summary: 'Channel catastrophic storms: +22% INT, +12% Crit, +32% Crit Damage, and +12% Move Speed.',
      },
    },
  },

  cleric: {
    classId: 'cleric',
    title: 'Cleric',
    subtitle: 'Radiant Sanctum & Solar Wrath',
    accent: '#f5c542',
    accentSoft: 'rgba(245, 197, 66, 0.16)',
    branches: [
      {
        id: 'sanctum',
        name: 'Sanctum',
        subtitle: 'Wards, Blessing & Healing',
        accent: '#fde047',
      },
      {
        id: 'wrath',
        name: 'Solar Wrath',
        subtitle: 'Smite, Beams & Pillars',
        accent: '#fb923c',
      },
    ],
    presets: [
      { id: 'sanctum', label: 'Sanctum', skills: CLERIC_BUILD_PRESETS.sanctum, focusBranch: 'sanctum' },
      { id: 'wrath', label: 'Solar Wrath', skills: CLERIC_BUILD_PRESETS.wrath, focusBranch: 'wrath' },
      { id: 'hybrid', label: 'Hybrid', skills: CLERIC_BUILD_PRESETS.hybrid, focusBranch: 'hybrid' },
    ],
    passives: {
      sanctum: [
        {
          id: 'clr_p_a1',
          name: 'Devoted Vigor',
          icon: 'shield',
          tier: 1,
          maxRank: PASSIVE_MAX_RANK,
          perRank: { maxHpPct: 0.06, defPct: 0.05 },
          summary: '+6% Max HP and +5% DEF per rank.',
        },
        {
          id: 'clr_p_a2',
          name: 'Serene Clarity',
          icon: 'orb',
          tier: 3,
          maxRank: PASSIVE_MAX_RANK,
          perRank: { cdrPct: 0.05, resourceCostPct: -0.06 },
          summary: '-5% Skill Cooldowns and -6% Mana Cost per rank.',
        },
      ],
      wrath: [
        {
          id: 'clr_p_b1',
          name: 'Sunlit Zeal',
          icon: 'sun',
          tier: 1,
          maxRank: PASSIVE_MAX_RANK,
          perRank: { intPct: 0.07, atkPct: 0.04 },
          summary: '+7% INT and +4% ATK per rank.',
        },
        {
          id: 'clr_p_b2',
          name: 'Searing Conviction',
          icon: 'bolt',
          tier: 3,
          maxRank: PASSIVE_MAX_RANK,
          perRank: { critAdd: 0.03, critDmgAdd: 0.09 },
          summary: '+3% Crit Chance and +9% Crit Damage per rank.',
        },
      ],
    },
    hybrid: {
      id: 'clr_hybrid',
      name: 'Dawnbreaker Vow',
      icon: 'crown',
      maxRank: 1,
      perRank: { maxHpPct: 0.08, intPct: 0.10, defPct: 0.08, cdrPct: 0.07 },
      summary: 'Balance mercy and flame: +8% Max HP, +10% INT, +8% DEF, and -7% Skill Cooldowns.',
    },
    keystones: {
      sanctum: {
        id: 'clr_key_a',
        name: 'Living Sanctuary',
        icon: 'bastion',
        maxRank: 1,
        perRank: { maxHpPct: 0.22, defPct: 0.22, cdrPct: 0.15, resourceCostPct: -0.18 },
        summary: 'Become an unyielding beacon: +22% Max HP, +22% DEF, -15% Skill Cooldowns, and -18% Mana Cost.',
      },
      wrath: {
        id: 'clr_key_b',
        name: 'Solar Incarnate',
        icon: 'sun',
        maxRank: 1,
        perRank: { intPct: 0.26, critAdd: 0.12, critDmgAdd: 0.28, atkSpeedPct: 0.10 },
        summary: 'Ascend in radiant judgment: +26% INT, +12% Crit, +28% Crit Damage, and +10% Cast/Attack Speed.',
      },
    },
  },

  assassin: {
    classId: 'assassin',
    title: 'Assassin',
    subtitle: 'Shadow Blade & Venom Craft',
    accent: '#fb7185',
    accentSoft: 'rgba(251, 113, 133, 0.16)',
    branches: [
      {
        id: 'shadow',
        name: 'Shadow Blade',
        subtitle: 'Stealth, Ambush & Crit',
        accent: '#f43f5e',
      },
      {
        id: 'venom',
        name: 'Venom Craft',
        subtitle: 'Kunai, Traps & Rupture',
        accent: '#4ade80',
      },
    ],
    presets: [
      { id: 'shadow', label: 'Shadow Blade', skills: ASSASSIN_BUILD_PRESETS.shadow, focusBranch: 'shadow' },
      { id: 'venom', label: 'Venom Craft', skills: ASSASSIN_BUILD_PRESETS.venom, focusBranch: 'venom' },
      { id: 'hybrid', label: 'Hybrid', skills: ASSASSIN_BUILD_PRESETS.hybrid, focusBranch: 'hybrid' },
    ],
    passives: {
      shadow: [
        {
          id: 'asn_p_a1',
          name: 'Nightstalker Reflex',
          icon: 'wind',
          tier: 1,
          maxRank: PASSIVE_MAX_RANK,
          perRank: { dodgeAdd: 0.03, speedPct: 0.04 },
          summary: '+3% Dodge and +4% Move Speed per rank.',
        },
        {
          id: 'asn_p_a2',
          name: 'Lethal Precision',
          icon: 'blade',
          tier: 3,
          maxRank: PASSIVE_MAX_RANK,
          perRank: { critAdd: 0.035, critDmgAdd: 0.10 },
          summary: '+3.5% Crit Chance and +10% Crit Damage per rank.',
        },
      ],
      venom: [
        {
          id: 'asn_p_b1',
          name: 'Viper Coating',
          icon: 'flask',
          tier: 1,
          maxRank: PASSIVE_MAX_RANK,
          perRank: { atkPct: 0.06, atkSpeedPct: 0.05 },
          summary: '+6% ATK and +5% Attack Speed per rank.',
        },
        {
          id: 'asn_p_b2',
          name: 'Alchemical Tempo',
          icon: 'gear',
          tier: 3,
          maxRank: PASSIVE_MAX_RANK,
          perRank: { cdrPct: 0.05, atkPct: 0.04 },
          summary: '-5% Skill Cooldowns and +4% ATK per rank.',
        },
      ],
    },
    hybrid: {
      id: 'asn_hybrid',
      name: 'Phantom Venom',
      icon: 'crown',
      maxRank: 1,
      perRank: { atkPct: 0.10, critAdd: 0.06, dodgeAdd: 0.05, speedPct: 0.08 },
      summary: 'Strike unseen and leave poison behind: +10% ATK, +6% Crit, +5% Dodge, and +8% Move Speed.',
    },
    keystones: {
      shadow: {
        id: 'asn_key_a',
        name: 'Umbral Executioner',
        icon: 'blade',
        maxRank: 1,
        perRank: { critAdd: 0.14, critDmgAdd: 0.42, speedPct: 0.14, dodgeAdd: 0.08 },
        summary: 'Devastating shadow crits: +14% Crit, +42% Crit Damage, +14% Move Speed, and +8% Dodge.',
      },
      venom: {
        id: 'asn_key_b',
        name: 'Plague Alchemist',
        icon: 'flask',
        maxRank: 1,
        perRank: { atkPct: 0.24, atkSpeedPct: 0.20, cdrPct: 0.14, maxHpPct: 0.10 },
        summary: 'Overwhelm foes with relentless toxin volleys: +24% ATK, +20% Attack Speed, -14% Cooldowns, +10% Max HP.',
      },
    },
  },

  necromancer: {
    classId: 'necromancer',
    title: 'Necromancer',
    subtitle: 'Bone Legion & Deathcraft',
    accent: '#2dd4bf',
    accentSoft: 'rgba(45, 212, 191, 0.16)',
    branches: [
      {
        id: 'legion',
        name: 'Bone Legion',
        subtitle: 'Skeletons, Command & Colossus',
        accent: '#2dd4bf',
      },
      {
        id: 'deathcraft',
        name: 'Deathcraft',
        subtitle: 'Bone Spear, Runes & Detonation',
        accent: '#f87171',
      },
    ],
    presets: [
      { id: 'legion', label: 'Bone Legion', skills: NECROMANCER_BUILD_PRESETS.legion, focusBranch: 'legion' },
      { id: 'deathcraft', label: 'Deathcraft', skills: NECROMANCER_BUILD_PRESETS.deathcraft, focusBranch: 'deathcraft' },
      { id: 'hybrid', label: 'Hybrid', skills: NECROMANCER_BUILD_PRESETS.hybrid, focusBranch: 'hybrid' },
    ],
    passives: {
      legion: [
        {
          id: 'nec_p_a1',
          name: 'Calcified Marrow',
          icon: 'skull',
          tier: 1,
          maxRank: PASSIVE_MAX_RANK,
          perRank: { minionPowerPct: 0.14, maxHpPct: 0.04 },
          summary: '+14% Skeleton HP & ATK and +4% Necromancer Max HP per rank.',
        },
        {
          id: 'nec_p_a2',
          name: 'Grave Dominion',
          icon: 'orb',
          tier: 3,
          maxRank: PASSIVE_MAX_RANK,
          perRank: { minionPowerPct: 0.10, cdrPct: 0.05 },
          summary: '+10% Skeleton Power and -5% Skill Cooldowns per rank.',
        },
      ],
      deathcraft: [
        {
          id: 'nec_p_b1',
          name: 'Charnel Intellect',
          icon: 'flame',
          tier: 1,
          maxRank: PASSIVE_MAX_RANK,
          perRank: { intPct: 0.07, critAdd: 0.025 },
          summary: '+7% INT and +2.5% Crit Chance per rank.',
        },
        {
          id: 'nec_p_b2',
          name: 'Shattered Ossuary',
          icon: 'bolt',
          tier: 3,
          maxRank: PASSIVE_MAX_RANK,
          perRank: { critDmgAdd: 0.10, resourceCostPct: -0.06 },
          summary: '+10% Crit Damage and -6% Mana Cost per rank.',
        },
      ],
    },
    hybrid: {
      id: 'nec_hybrid',
      name: 'Lich Sovereign',
      icon: 'crown',
      maxRank: 1,
      perRank: { minionPowerPct: 0.18, intPct: 0.12, maxSkeletonsAdd: 1, cdrPct: 0.06 },
      summary: 'Master both bone and spell: +1 Max Skeleton, +18% Minion Power, +12% INT, and -6% Cooldowns.',
    },
    keystones: {
      legion: {
        id: 'nec_key_a',
        name: 'Lord of the Ossuary',
        icon: 'skull',
        maxRank: 1,
        perRank: { maxSkeletonsAdd: 2, minionPowerPct: 0.35, maxHpPct: 0.16, defPct: 0.12 },
        summary: 'Raise an unstoppable bone host: +2 Max Skeletons, +35% Minion Power, +16% Max HP, and +12% DEF.',
      },
      deathcraft: {
        id: 'nec_key_b',
        name: 'Grim Harvester',
        icon: 'flame',
        maxRank: 1,
        perRank: { intPct: 0.26, critAdd: 0.12, critDmgAdd: 0.26, cdrPct: 0.16, resourceCostPct: -0.15 },
        summary: 'Turn every corpse into devastation: +26% INT, +12% Crit, +26% Crit Damage, -16% Cooldowns, -15% Mana Cost.',
      },
    },
  },

  paladin: {
    classId: 'paladin',
    title: 'Paladin',
    subtitle: 'Holy Bulwark & Radiant Crusader',
    accent: '#fbbf24',
    accentSoft: 'rgba(251, 191, 36, 0.16)',
    branches: [
      {
        id: 'bulwark',
        name: 'Bulwark',
        subtitle: 'Shield, Oath & Bastion',
        accent: '#60a5fa',
      },
      {
        id: 'crusader',
        name: 'Crusader',
        subtitle: 'Lance, Hammers & Verdict',
        accent: '#fbbf24',
      },
    ],
    presets: [
      { id: 'bulwark', label: 'Bulwark', skills: PALADIN_BUILD_PRESETS.bulwark, focusBranch: 'bulwark' },
      { id: 'crusader', label: 'Crusader', skills: PALADIN_BUILD_PRESETS.crusader, focusBranch: 'crusader' },
      { id: 'hybrid', label: 'Hybrid', skills: PALADIN_BUILD_PRESETS.hybrid, focusBranch: 'hybrid' },
    ],
    passives: {
      bulwark: [
        {
          id: 'pal_p_a1',
          name: 'Tempered Plate',
          icon: 'shield',
          tier: 1,
          maxRank: PASSIVE_MAX_RANK,
          perRank: { defPct: 0.08, maxHpPct: 0.05 },
          summary: '+8% DEF and +5% Max HP per rank.',
        },
        {
          id: 'pal_p_a2',
          name: 'Sanctified Resolve',
          icon: 'sun',
          tier: 3,
          maxRank: PASSIVE_MAX_RANK,
          perRank: { cdrPct: 0.05, resourceCostPct: -0.05 },
          summary: '-5% Skill Cooldowns and -5% Mana Cost per rank.',
        },
      ],
      crusader: [
        {
          id: 'pal_p_b1',
          name: 'Righteous Might',
          icon: 'blade',
          tier: 1,
          maxRank: PASSIVE_MAX_RANK,
          perRank: { atkPct: 0.05, intPct: 0.05 },
          summary: '+5% ATK and +5% INT per rank.',
        },
        {
          id: 'pal_p_b2',
          name: 'Zealot Ferocity',
          icon: 'bolt',
          tier: 3,
          maxRank: PASSIVE_MAX_RANK,
          perRank: { critAdd: 0.03, atkSpeedPct: 0.05 },
          summary: '+3% Crit Chance and +5% Attack Speed per rank.',
        },
      ],
    },
    hybrid: {
      id: 'pal_hybrid',
      name: "Templar's Vow",
      icon: 'crown',
      maxRank: 1,
      perRank: { defPct: 0.12, atkPct: 0.08, intPct: 0.08, cdrPct: 0.07 },
      summary: 'Shield and judgment as one: +12% DEF, +8% ATK, +8% INT, and -7% Skill Cooldowns.',
    },
    keystones: {
      bulwark: {
        id: 'pal_key_a',
        name: 'Aegis Eternal',
        icon: 'bastion',
        maxRank: 1,
        perRank: { maxHpPct: 0.25, defPct: 0.30, cdrPct: 0.14, resourceCostPct: -0.15 },
        summary: 'Become a living fortress of light: +25% Max HP, +30% DEF, -14% Cooldowns, and -15% Mana Cost.',
      },
      crusader: {
        id: 'pal_key_b',
        name: "Zealot's Crusade",
        icon: 'sun',
        maxRank: 1,
        perRank: { atkPct: 0.22, intPct: 0.18, critAdd: 0.10, critDmgAdd: 0.22, atkSpeedPct: 0.14 },
        summary: 'Unleash divine wrath without pause: +22% ATK, +18% INT, +10% Crit, +22% Crit Damage, and +14% Attack Speed.',
      },
    },
  },
};

const _treeCache = new Map();

/**
 * Builds the full normalized node graph & SVG edge list for a given class.
 * Coordinates `x, y` are percentages (0..100) in the visual tree canvas.
 */
export function getClassSkillTree(classId) {
  if (_treeCache.has(classId)) return _treeCache.get(classId);
  const cfg = CLASS_TREE_CONFIGS[classId];
  const cls = CLASS_DEFS[classId];
  if (!cfg || !cls) return null;

  const [branchA, branchB] = cfg.branches;
  const pool = cls.skillPool || [];

  const getBranchSkills = (branchId) =>
    pool
      .filter((s) => s.archetype === branchId)
      .sort((a, b) => (a.treeTier || 1) - (b.treeTier || 1));

  const skillsA = getBranchSkills(branchA.id);
  const skillsB = getBranchSkills(branchB.id);

  const nodes = [];
  const edges = [];

  const tierY = [11, 33, 55, 76];
  const addBranch = (branch, branchIdx, skills) => {
    const spineX = branchIdx === 0 ? 28 : 72;
    const passiveX = branchIdx === 0 ? 10 : 90;
    const passives = cfg.passives[branch.id] || [];
    const keystone = cfg.keystones[branch.id];

    const activeIds = [];
    for (let i = 0; i < skills.length; i++) {
      const sk = skills[i];
      const tier = i + 1;
      const prevId = i > 0 ? activeIds[i - 1] : null;
      const nodeId = sk.id;
      activeIds.push(nodeId);
      nodes.push({
        id: nodeId,
        skillId: sk.id,
        kind: 'active',
        branchId: branch.id,
        branchName: branch.name,
        branchAccent: branch.accent,
        tier,
        name: sk.name,
        shortLabel: sk.name,
        description: sk.description || '',
        costLabel: sk.costLabel || '',
        cooldown: sk.cooldown || 0,
        synergyTags: sk.synergyTags || [],
        maxRank: ACTIVE_MAX_RANK,
        prereqIds: prevId ? [prevId] : [],
        x: spineX,
        y: tierY[i] ?? 76,
      });
      if (prevId) {
        edges.push({ from: prevId, to: nodeId, branchId: branch.id, kind: 'spine' });
      }
    }

    // Flanking minor passives (connected to T1 and T3 active skills)
    if (passives[0] && activeIds[0]) {
      const p1 = passives[0];
      nodes.push({
        id: p1.id,
        kind: 'passive',
        branchId: branch.id,
        branchName: branch.name,
        branchAccent: branch.accent,
        tier: 1,
        icon: p1.icon,
        name: p1.name,
        shortLabel: p1.name,
        description: p1.summary,
        perRank: p1.perRank,
        maxRank: p1.maxRank || PASSIVE_MAX_RANK,
        prereqIds: [activeIds[0]],
        x: passiveX,
        y: 23,
      });
      edges.push({ from: activeIds[0], to: p1.id, branchId: branch.id, kind: 'passive' });
    }

    if (passives[1] && activeIds[2]) {
      const p2 = passives[1];
      nodes.push({
        id: p2.id,
        kind: 'passive',
        branchId: branch.id,
        branchName: branch.name,
        branchAccent: branch.accent,
        tier: 3,
        icon: p2.icon,
        name: p2.name,
        shortLabel: p2.name,
        description: p2.summary,
        perRank: p2.perRank,
        maxRank: p2.maxRank || PASSIVE_MAX_RANK,
        prereqIds: [activeIds[2]],
        x: passiveX,
        y: 66,
      });
      edges.push({ from: activeIds[2], to: p2.id, branchId: branch.id, kind: 'passive' });
    }

    // Capstone Keystone at bottom of branch
    if (keystone && activeIds[3]) {
      nodes.push({
        id: keystone.id,
        kind: 'keystone',
        branchId: branch.id,
        branchName: branch.name,
        branchAccent: branch.accent,
        tier: 5,
        icon: keystone.icon,
        name: keystone.name,
        shortLabel: keystone.name,
        description: keystone.summary,
        perRank: keystone.perRank,
        maxRank: 1,
        prereqIds: [activeIds[3]],
        branchPointsReq: KEYSTONE_BRANCH_REQ,
        x: spineX,
        y: 91,
      });
      edges.push({ from: activeIds[3], to: keystone.id, branchId: branch.id, kind: 'keystone' });
    }

    return activeIds;
  };

  const activeIdsA = addBranch(branchA, 0, skillsA);
  const activeIdsB = addBranch(branchB, 1, skillsB);

  // Center Hybrid Bridge Notable
  if (cfg.hybrid) {
    nodes.push({
      id: cfg.hybrid.id,
      kind: 'hybrid',
      branchId: 'hybrid',
      branchName: 'Hybrid Bridge',
      branchAccent: cfg.accent,
      tier: 3,
      icon: cfg.hybrid.icon,
      name: cfg.hybrid.name,
      shortLabel: cfg.hybrid.name,
      description: cfg.hybrid.summary,
      perRank: cfg.hybrid.perRank,
      maxRank: 1,
      prereqIds: [],
      hybridBranchReq: HYBRID_EACH_BRANCH_REQ,
      x: 50,
      y: 44,
    });
    if (activeIdsA[1]) {
      edges.push({ from: activeIdsA[1], to: cfg.hybrid.id, branchId: 'hybrid', kind: 'hybrid' });
    }
    if (activeIdsB[1]) {
      edges.push({ from: activeIdsB[1], to: cfg.hybrid.id, branchId: 'hybrid', kind: 'hybrid' });
    }
  }

  const nodeMap = Object.fromEntries(nodes.map((n) => [n.id, n]));
  const tree = {
    classId,
    title: cfg.title,
    subtitle: cfg.subtitle,
    accent: cfg.accent,
    accentSoft: cfg.accentSoft,
    branches: cfg.branches,
    presets: cfg.presets,
    nodes,
    nodeMap,
    edges,
  };

  _treeCache.set(classId, tree);
  return tree;
}

/**
 * Total skill points earned based on level and mode.
 */
export function getTotalSkillPoints({ level = 1, progressionMode = false } = {}) {
  if (!progressionMode) return SANDBOX_SKILL_POINTS;
  const lvl = Math.max(1, Math.floor(level));
  // Level 1 starts with 2 points; +1 every level and +1 bonus milestone every 3rd level
  return lvl + 1 + Math.floor(lvl / 3);
}

/**
 * Counts total points spent in a rank map.
 */
export function getSpentSkillPoints(ranks = {}) {
  let total = 0;
  for (const val of Object.values(ranks)) {
    total += Math.max(0, Number(val) || 0);
  }
  return total;
}

/**
 * Counts points spent within a specific branch (active + passive + keystone).
 */
export function getBranchPoints(tree, ranks = {}, branchId) {
  if (!tree) return 0;
  let sum = 0;
  for (const node of tree.nodes) {
    if (node.branchId === branchId) {
      sum += Math.max(0, Number(ranks[node.id]) || 0);
    }
  }
  return sum;
}

/**
 * Returns whether all prerequisites for a node are met given current ranks.
 */
export function areNodePrereqsMet(tree, ranks = {}, nodeId) {
  const node = tree?.nodeMap?.[nodeId];
  if (!node) return { ok: false, reason: 'Unknown node' };

  for (const preId of node.prereqIds || []) {
    if ((ranks[preId] || 0) < 1) {
      const preNode = tree.nodeMap[preId];
      return {
        ok: false,
        reason: `Requires ${preNode?.name || preId} (Rank 1)`,
      };
    }
  }

  if (node.branchPointsReq) {
    // Count points in branch excluding this node itself
    const branchPts = getBranchPoints(tree, ranks, node.branchId) - (ranks[node.id] || 0);
    if (branchPts < node.branchPointsReq) {
      return {
        ok: false,
        reason: `Requires ${node.branchPointsReq} points in ${node.branchName} (${branchPts}/${node.branchPointsReq})`,
      };
    }
  }

  if (node.hybridBranchReq) {
    const [bA, bB] = tree.branches;
    const ptsA = getBranchPoints(tree, ranks, bA.id);
    const ptsB = getBranchPoints(tree, ranks, bB.id);
    if (ptsA < node.hybridBranchReq || ptsB < node.hybridBranchReq) {
      return {
        ok: false,
        reason: `Requires ${node.hybridBranchReq} pts in ${bA.name} (${ptsA}/${node.hybridBranchReq}) & ${bB.name} (${ptsB}/${node.hybridBranchReq})`,
      };
    }
  }

  return { ok: true, reason: '' };
}

/**
 * Checks whether 1 point can be invested into `nodeId`.
 */
export function canInvestNode(tree, ranks = {}, nodeId, availablePoints = 0) {
  const node = tree?.nodeMap?.[nodeId];
  if (!node) return { ok: false, reason: 'Invalid node' };
  const cur = ranks[nodeId] || 0;
  if (cur >= node.maxRank) return { ok: false, reason: 'Max rank reached' };
  if (availablePoints <= 0) return { ok: false, reason: 'No skill points available' };
  return areNodePrereqsMet(tree, ranks, nodeId);
}

/**
 * Checks whether 1 point can be safely refunded from `nodeId` without breaking any invested dependent node.
 */
export function canRefundNode(tree, ranks = {}, nodeId) {
  const node = tree?.nodeMap?.[nodeId];
  if (!node) return { ok: false, reason: 'Invalid node' };
  const cur = ranks[nodeId] || 0;
  if (cur <= 0) return { ok: false, reason: 'No ranks invested' };

  const simulated = { ...ranks, [nodeId]: cur - 1 };
  if (simulated[nodeId] <= 0) delete simulated[nodeId];

  // Ensure every other invested node still meets its prerequisites
  for (const other of tree.nodes) {
    if (other.id === nodeId) continue;
    if ((simulated[other.id] || 0) > 0) {
      const check = areNodePrereqsMet(tree, simulated, other.id);
      if (!check.ok) {
        return { ok: false, reason: `Required by ${other.name}` };
      }
    }
  }

  return { ok: true, reason: '' };
}

/**
 * Pure invest returning a new ranks object (or original if invalid).
 */
export function investNode(tree, ranks = {}, nodeId, availablePoints = 0) {
  const check = canInvestNode(tree, ranks, nodeId, availablePoints);
  if (!check.ok) return { ok: false, ranks, reason: check.reason };
  return {
    ok: true,
    ranks: { ...ranks, [nodeId]: (ranks[nodeId] || 0) + 1 },
    reason: '',
  };
}

/**
 * Pure refund returning a new ranks object (or original if invalid).
 */
export function refundNode(tree, ranks = {}, nodeId) {
  const check = canRefundNode(tree, ranks, nodeId);
  if (!check.ok) return { ok: false, ranks, reason: check.reason };
  const next = { ...ranks };
  const nextRank = (next[nodeId] || 0) - 1;
  if (nextRank <= 0) delete next[nodeId];
  else next[nodeId] = nextRank;
  return { ok: true, ranks: next, reason: '' };
}

/**
 * Auto-allocates a sensible starter tree for a given class + preset within a point budget.
 */
export function buildPresetRanks(classId, presetId = 'hybrid', budget = SANDBOX_SKILL_POINTS) {
  const tree = getClassSkillTree(classId);
  if (!tree) return {};
  const preset = tree.presets.find((p) => p.id === presetId) || tree.presets[tree.presets.length - 1];
  const ranks = {};
  let remaining = Math.max(0, Math.floor(budget));

  const trySpend = (nodeId, times = 1) => {
    for (let i = 0; i < times; i++) {
      if (remaining <= 0) return;
      const res = investNode(tree, ranks, nodeId, remaining);
      if (!res.ok) return;
      ranks[nodeId] = res.ranks[nodeId];
      remaining--;
    }
  };

  if (preset.focusBranch === 'hybrid') {
    const [bA, bB] = tree.branches;
    const activesA = tree.nodes.filter((n) => n.kind === 'active' && n.branchId === bA.id).sort((a, b) => a.tier - b.tier);
    const activesB = tree.nodes.filter((n) => n.kind === 'active' && n.branchId === bB.id).sort((a, b) => a.tier - b.tier);
    const passA = tree.nodes.filter((n) => n.kind === 'passive' && n.branchId === bA.id);
    const passB = tree.nodes.filter((n) => n.kind === 'passive' && n.branchId === bB.id);
    const hybridNode = tree.nodes.find((n) => n.kind === 'hybrid');

    // Unlock T1 & T2 in both branches first so all hybrid preset skills are active
    for (const skId of preset.skills) {
      const node = tree.nodeMap[skId];
      if (!node) continue;
      // Walk up prereq chain
      const chain = [];
      let cur = node;
      while (cur) {
        chain.unshift(cur.id);
        cur = cur.prereqIds?.[0] ? tree.nodeMap[cur.prereqIds[0]] : null;
      }
      for (const id of chain) {
        if ((ranks[id] || 0) < 1) trySpend(id, 1);
      }
    }

    // Grab T1/T2 in both branches if budget permits, then Hybrid Bridge Notable
    if (activesA[0]) trySpend(activesA[0].id, 1);
    if (activesB[0]) trySpend(activesB[0].id, 1);
    if (activesA[1]) trySpend(activesA[1].id, 1);
    if (activesB[1]) trySpend(activesB[1].id, 1);
    if (hybridNode) trySpend(hybridNode.id, 1);

    // Put a couple ranks in flanking passives and slotted skills (keep a few points free in sandbox!)
    const targetSpend = budget >= 20 ? 12 : budget;
    const spendCap = Math.min(budget, targetSpend);
    const capRemaining = () => Math.max(0, spendCap - getSpentSkillPoints(ranks));

    if (passA[0] && capRemaining() > 0) trySpend(passA[0].id, Math.min(2, capRemaining()));
    if (passB[0] && capRemaining() > 0) trySpend(passB[0].id, Math.min(2, capRemaining()));
    for (const skId of preset.skills) {
      if (capRemaining() <= 0) break;
      trySpend(skId, 1);
    }
  } else {
    // Pure branch focus: unlock T1 -> T2 -> T3 -> T4 + Minor Passives + Capstone Keystone
    const branchId = preset.focusBranch;
    const actives = tree.nodes.filter((n) => n.kind === 'active' && n.branchId === branchId).sort((a, b) => a.tier - b.tier);
    const passives = tree.nodes.filter((n) => n.kind === 'passive' && n.branchId === branchId);
    const keystone = tree.nodes.find((n) => n.kind === 'keystone' && n.branchId === branchId);

    for (const a of actives) trySpend(a.id, 1);
    if (passives[0]) trySpend(passives[0].id, 2);
    if (passives[1]) trySpend(passives[1].id, 1);
    if (keystone) trySpend(keystone.id, 1);
    // Boost T1 and T4 active skills a rank if sandbox budget allows (leave remaining points free to customize)
    const targetSpend = budget >= 20 ? 12 : budget;
    const left = () => Math.max(0, targetSpend - getSpentSkillPoints(ranks));
    if (actives[3] && left() > 0) trySpend(actives[3].id, Math.min(2, left()));
    if (actives[0] && left() > 0) trySpend(actives[0].id, Math.min(2, left()));
  }

  return ranks;
}

/**
 * Computes per-skill rank multipliers (power & cooldown) for an active skill.
 */
export function getSkillRankModifiers(rank = 1) {
  const effectiveRank = Math.max(1, Math.min(ACTIVE_MAX_RANK, Math.floor(rank || 1)));
  const extra = effectiveRank - 1;
  return {
    rank: effectiveRank,
    powerMult: +(1 + extra * SKILL_RANK_POWER_PER_RANK).toFixed(3),
    cooldownMult: +(1 - extra * SKILL_RANK_CDR_PER_RANK).toFixed(3),
  };
}

/**
 * Aggregates all passive, hybrid notable, and keystone stat bonuses for a class's current ranks.
 */
export function computeSkillTreeBonuses(classId, ranks = {}) {
  const tree = getClassSkillTree(classId);
  const out = {
    maxHpPct: 0,
    atkPct: 0,
    defPct: 0,
    intPct: 0,
    critAdd: 0,
    critDmgAdd: 0,
    speedPct: 0,
    atkSpeedPct: 0,
    cdrPct: 0,
    dodgeAdd: 0,
    rageGainPct: 0,
    resourceCostPct: 0,
    minionPowerPct: 0,
    companionPowerPct: 0,
    maxSkeletonsAdd: 0,
    activeKeystones: [],
    spentPoints: getSpentSkillPoints(ranks),
  };

  if (!tree) return out;

  for (const node of tree.nodes) {
    const r = Math.max(0, Math.min(node.maxRank, Number(ranks[node.id]) || 0));
    if (r <= 0 || !node.perRank) continue;
    for (const [key, val] of Object.entries(node.perRank)) {
      if (key in out && typeof out[key] === 'number') {
        out[key] = +(out[key] + val * r).toFixed(4);
      }
    }
    if (node.kind === 'keystone' || node.kind === 'hybrid') {
      out.activeKeystones.push(node.name);
    }
  }

  // Clamp CDR and resource cost reduction sensibly
  out.cdrPct = Math.max(0, Math.min(0.45, out.cdrPct));
  out.resourceCostPct = Math.max(-0.45, Math.min(0.30, out.resourceCostPct));

  return out;
}

/**
 * Formats a `perRank` stat map into clean human-readable lines for the Inspector Rail.
 */
export function formatModifierLines(perRank = {}, multiplier = 1) {
  const labels = {
    maxHpPct: ['Max HP', true],
    atkPct: ['ATK', true],
    defPct: ['DEF', true],
    intPct: ['INT', true],
    critAdd: ['Crit Chance', true],
    critDmgAdd: ['Crit Damage', true],
    speedPct: ['Move Speed', true],
    atkSpeedPct: ['Attack Speed', true],
    cdrPct: ['Cooldown Reduction', true],
    dodgeAdd: ['Dodge', true],
    rageGainPct: ['Rage Generation', true],
    resourceCostPct: ['Resource Cost', true],
    minionPowerPct: ['Minion Power', true],
    companionPowerPct: ['Companion Power', true],
    maxSkeletonsAdd: ['Max Skeletons', false],
  };

  const lines = [];
  for (const [key, rawVal] of Object.entries(perRank)) {
    const meta = labels[key];
    if (!meta) continue;
    const [label, isPct] = meta;
    const val = rawVal * multiplier;
    if (Math.abs(val) < 0.0001) continue;
    const sign = val > 0 ? '+' : '';
    if (isPct) {
      const pct = Math.round(val * 1000) / 10;
      const pctStr = Number.isInteger(pct) ? `${pct}%` : `${pct.toFixed(1)}%`;
      lines.push(`${sign}${pctStr} ${label}`);
    } else {
      lines.push(`${sign}${Math.round(val)} ${label}`);
    }
  }
  return lines;
}
