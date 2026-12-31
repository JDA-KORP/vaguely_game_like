/**
 * Unified Skill Tree Definitions & Pure Allocation Logic for All 7 Classes
 *
 * Architecture (31 nodes per class = 8 Active Skills + 23 Passive / Notable / Keystone nodes):
 * - 2-Branch vertical active skill spine (T1 -> T2 -> T3 -> T4 active skills, 0/5 ranks each)
 * - 8 Minor Passives per branch (4 Outer Wing + 4 Inner Wing, 0/3 ranks each = 16 minor passives)
 * - 1 Outer Branch Notable per branch (0/1 rank, unlocks off outer T2 passive)
 * - 3 Center Hybrid Bridge Notables (Early 1/1, Core 2/2, Paragon 5/5 pts in both branches)
 * - 2 Branch Capstone Keystones (0/1 rank, unlocks at T4 >= 1 & >= 6 pts in branch)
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

export const SANDBOX_SKILL_POINTS = 36;
export const ACTIVE_MAX_RANK = 5;
export const PASSIVE_MAX_RANK = 3;
export const KEYSTONE_BRANCH_REQ = 6;
export const HYBRID_EACH_BRANCH_REQ = 2;

export const SKILL_RANK_POWER_PER_RANK = 0.10; // +10% skill power per rank above 1 (Rank 5 = +40%)
export const SKILL_RANK_CDR_PER_RANK = 0.04;   // -4% cooldown per rank above 1 (Rank 5 = -16%)

/**
 * Class-specific tree blueprint metadata (branches, outer/inner passives, outer notables,
 * 3 hybrid bridges, branch keystones, and presets).
 * Active skill nodes are hydrated directly from CLASS_DEFS[classId].skillPool.
 */
export const CLASS_TREE_CONFIGS = {
  warrior: {
    classId: 'warrior',
    title: 'Warrior',
    subtitle: 'Vanguard Discipline & Berserker Fury',
    accent: '#e64855',
    accentSoft: 'rgba(230, 72, 85, 0.16)',
    branches: [
      { id: 'tank', name: 'Rage Tank', subtitle: 'Guard, Taunt & Tremors', accent: '#60a5fa' },
      { id: 'berserker', name: 'Berserker', subtitle: 'Bleed, Frenzy & Execute', accent: '#f87171' },
    ],
    presets: [
      { id: 'tank', label: 'Rage Tank', skills: WARRIOR_LOADOUT_PRESETS.tank, focusBranch: 'tank' },
      { id: 'berserker', label: 'Berserker', skills: WARRIOR_LOADOUT_PRESETS.berserker, focusBranch: 'berserker' },
      { id: 'hybrid', label: 'Hybrid', skills: WARRIOR_LOADOUT_PRESETS.hybrid, focusBranch: 'hybrid' },
    ],
    passives: {
      tank: {
        outer: [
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
            id: 'war_p_a_o2',
            name: 'Bulwark Stance',
            icon: 'bastion',
            tier: 2,
            maxRank: PASSIVE_MAX_RANK,
            perRank: { dmgReductionPct: 0.025, defPct: 0.05 },
            summary: '-2.5% Damage Taken and +5% DEF per rank.',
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
          {
            id: 'war_p_a_o4',
            name: 'Titan Resolve',
            icon: 'shield',
            tier: 4,
            maxRank: PASSIVE_MAX_RANK,
            perRank: { maxHpPct: 0.08, hpRegenPct: 0.008 },
            summary: '+8% Max HP and +0.8% Max HP/sec regeneration per rank.',
          },
        ],
        outerNotable: {
          id: 'war_not_a',
          name: 'Fortress Heart',
          icon: 'bastion',
          maxRank: 1,
          perRank: { maxHpPct: 0.12, dmgReductionPct: 0.05, hpRegenPct: 0.012 },
          summary: 'Stand unbroken in the breach: +12% Max HP, -5% Damage Taken, and +1.2% Max HP/sec regen.',
        },
        inner: [
          {
            id: 'war_p_a_i1',
            name: 'Battle Conditioning',
            icon: 'flame',
            tier: 1,
            maxRank: PASSIVE_MAX_RANK,
            perRank: { maxHpPct: 0.04, lifeOnHitAdd: 4 },
            summary: '+4% Max HP and +4 Life on Hit per rank.',
          },
          {
            id: 'war_p_a_i2',
            name: 'Steel Discipline',
            icon: 'gear',
            tier: 2,
            maxRank: PASSIVE_MAX_RANK,
            perRank: { defPct: 0.06, resourceCostPct: -0.04 },
            summary: '+6% DEF and -4% Rage Cost per rank.',
          },
          {
            id: 'war_p_a_i3',
            name: 'Siege Footwork',
            icon: 'wind',
            tier: 3,
            maxRank: PASSIVE_MAX_RANK,
            perRank: { speedPct: 0.035, allDmgPct: 0.035 },
            summary: '+3.5% Move Speed and +3.5% All Damage per rank.',
          },
          {
            id: 'war_p_a_i4',
            name: 'Colossus Might',
            icon: 'blade',
            tier: 4,
            maxRank: PASSIVE_MAX_RANK,
            perRank: { atkPct: 0.05, defPct: 0.06, maxHpPct: 0.04 },
            summary: '+5% ATK, +6% DEF, and +4% Max HP per rank.',
          },
        ],
      },
      berserker: {
        outer: [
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
            id: 'war_p_b_o2',
            name: 'Savage Blows',
            icon: 'skull',
            tier: 2,
            maxRank: PASSIVE_MAX_RANK,
            perRank: { allDmgPct: 0.045, critDmgAdd: 0.07 },
            summary: '+4.5% All Damage and +7% Crit Damage per rank.',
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
          {
            id: 'war_p_b_o4',
            name: 'Executioner Mastery',
            icon: 'blade',
            tier: 4,
            maxRank: PASSIVE_MAX_RANK,
            perRank: { atkPct: 0.07, critAdd: 0.03, allDmgPct: 0.04 },
            summary: '+7% ATK, +3% Crit Chance, and +4% All Damage per rank.',
          },
        ],
        outerNotable: {
          id: 'war_not_b',
          name: 'Carnage Engine',
          icon: 'skull',
          maxRank: 1,
          perRank: { atkPct: 0.10, atkSpeedPct: 0.10, lifeOnHitAdd: 10 },
          summary: 'Feed on every swing: +10% ATK, +10% Attack Speed, and +10 Life on Hit.',
        },
        inner: [
          {
            id: 'war_p_b_i1',
            name: 'Bloodthirst',
            icon: 'flame',
            tier: 1,
            maxRank: PASSIVE_MAX_RANK,
            perRank: { lifeOnHitAdd: 5, atkSpeedPct: 0.035 },
            summary: '+5 Life on Hit and +3.5% Attack Speed per rank.',
          },
          {
            id: 'war_p_b_i2',
            name: 'Furious Rush',
            icon: 'wind',
            tier: 2,
            maxRank: PASSIVE_MAX_RANK,
            perRank: { speedPct: 0.04, rageGainPct: 0.09 },
            summary: '+4% Move Speed and +9% Rage Generation per rank.',
          },
          {
            id: 'war_p_b_i3',
            name: 'Rending Force',
            icon: 'bolt',
            tier: 3,
            maxRank: PASSIVE_MAX_RANK,
            perRank: { critAdd: 0.025, allDmgPct: 0.045 },
            summary: '+2.5% Crit Chance and +4.5% All Damage per rank.',
          },
          {
            id: 'war_p_b_i4',
            name: 'Unbridled Wrath',
            icon: 'flame',
            tier: 4,
            maxRank: PASSIVE_MAX_RANK,
            perRank: { resourceCostPct: -0.05, cdrPct: 0.04, critDmgAdd: 0.08 },
            summary: '-5% Rage Cost, -4% Skill Cooldowns, and +8% Crit Damage per rank.',
          },
        ],
      },
    },
    hybrids: [
      {
        id: 'war_hybrid_early',
        name: 'Vanguard Grit',
        icon: 'shield',
        tier: 1,
        branchReq: 1,
        maxRank: 1,
        perRank: { maxHpPct: 0.06, atkPct: 0.06, lifeOnHitAdd: 6 },
        summary: 'Early cross-discipline foundation: +6% Max HP, +6% ATK, and +6 Life on Hit.',
      },
      {
        id: 'war_hybrid',
        name: "Warlord's Cadence",
        icon: 'crown',
        tier: 3,
        branchReq: HYBRID_EACH_BRANCH_REQ,
        maxRank: 1,
        perRank: { maxHpPct: 0.08, atkPct: 0.08, rageGainPct: 0.15, cdrPct: 0.06 },
        summary: 'Bridges Iron Guard and Fury: +8% Max HP, +8% ATK, +15% Rage Gain, and -6% Skill Cooldowns.',
      },
      {
        id: 'war_hybrid_apex',
        name: 'Sovereign of Battle',
        icon: 'crown',
        tier: 4,
        branchReq: 5,
        maxRank: 1,
        perRank: { allDmgPct: 0.12, dmgReductionPct: 0.06, critAdd: 0.06, maxHpPct: 0.10 },
        summary: 'Master of war and iron: +12% All Damage, -6% Damage Taken, +6% Crit, and +10% Max HP.',
      },
    ],
    keystones: {
      tank: {
        id: 'war_key_a',
        name: 'Unbreakable Juggernaut',
        icon: 'bastion',
        maxRank: 1,
        perRank: { maxHpPct: 0.24, defPct: 0.26, dmgReductionPct: 0.07, rageGainPct: 0.20, cdrPct: 0.08 },
        summary: 'Become an immovable frontline bastion: +24% Max HP, +26% DEF, -7% Damage Taken, +20% Rage Gain, and -8% Cooldowns.',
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
      { id: 'pet_support', name: 'Beast & Traps', subtitle: 'Companion & Field Control', accent: '#34d399' },
      { id: 'damage', name: 'Marksman', subtitle: 'Volleys, Snipes & Haste', accent: '#a3e635' },
    ],
    presets: [
      { id: 'pet_support', label: 'Pet & Traps', skills: RANGER_BUILD_PRESETS.pet_support, focusBranch: 'pet_support' },
      { id: 'damage', label: 'Marksman', skills: RANGER_BUILD_PRESETS.damage, focusBranch: 'damage' },
      { id: 'hybrid', label: 'Hybrid', skills: RANGER_BUILD_PRESETS.hybrid, focusBranch: 'hybrid' },
    ],
    passives: {
      pet_support: {
        outer: [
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
            id: 'rng_p_a_o2',
            name: 'Trailblazer Instinct',
            icon: 'wind',
            tier: 2,
            maxRank: PASSIVE_MAX_RANK,
            perRank: { dodgeAdd: 0.025, speedPct: 0.04 },
            summary: '+2.5% Dodge and +4% Move Speed per rank.',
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
          {
            id: 'rng_p_a_o4',
            name: 'Primal Ferocity',
            icon: 'paw',
            tier: 4,
            maxRank: PASSIVE_MAX_RANK,
            perRank: { companionPowerPct: 0.15, allDmgPct: 0.04 },
            summary: '+15% Companion Power and +4% All Damage per rank.',
          },
        ],
        outerNotable: {
          id: 'rng_not_a',
          name: 'Den Mother Bond',
          icon: 'paw',
          maxRank: 1,
          perRank: { companionPowerPct: 0.24, maxHpPct: 0.10, hpRegenPct: 0.01 },
          summary: 'Unbreakable wilderness pact: +24% Companion Power, +10% Max HP, and +1% Max HP/sec regen.',
        },
        inner: [
          {
            id: 'rng_p_a_i1',
            name: 'Forager Sustenance',
            icon: 'flask',
            tier: 1,
            maxRank: PASSIVE_MAX_RANK,
            perRank: { hpRegenPct: 0.007, maxHpPct: 0.04 },
            summary: '+0.7% Max HP/sec regen and +4% Max HP per rank.',
          },
          {
            id: 'rng_p_a_i2',
            name: 'Snare Efficiency',
            icon: 'gear',
            tier: 2,
            maxRank: PASSIVE_MAX_RANK,
            perRank: { resourceCostPct: -0.05, cdrPct: 0.035 },
            summary: '-5% Focus Cost and -3.5% Skill Cooldowns per rank.',
          },
          {
            id: 'rng_p_a_i3',
            name: 'Pack Flanking',
            icon: 'blade',
            tier: 3,
            maxRank: PASSIVE_MAX_RANK,
            perRank: { companionPowerPct: 0.09, critAdd: 0.025 },
            summary: '+9% Companion Power and +2.5% Crit Chance per rank.',
          },
          {
            id: 'rng_p_a_i4',
            name: 'Stalker Hide',
            icon: 'shield',
            tier: 4,
            maxRank: PASSIVE_MAX_RANK,
            perRank: { defPct: 0.06, dmgReductionPct: 0.025, agiPct: 0.05 },
            summary: '+6% DEF, -2.5% Damage Taken, and +5% AGI per rank.',
          },
        ],
      },
      damage: {
        outer: [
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
            id: 'rng_p_b_o2',
            name: 'Bodkin Broadheads',
            icon: 'blade',
            tier: 2,
            maxRank: PASSIVE_MAX_RANK,
            perRank: { atkPct: 0.06, allDmgPct: 0.035 },
            summary: '+6% ATK and +3.5% All Damage per rank.',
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
          {
            id: 'rng_p_b_o4',
            name: 'Heartseeker Draw',
            icon: 'eye',
            tier: 4,
            maxRank: PASSIVE_MAX_RANK,
            perRank: { critDmgAdd: 0.12, allDmgPct: 0.045 },
            summary: '+12% Crit Damage and +4.5% All Damage per rank.',
          },
        ],
        outerNotable: {
          id: 'rng_not_b',
          name: 'Gale Quiver',
          icon: 'wind',
          maxRank: 1,
          perRank: { atkSpeedPct: 0.14, speedPct: 0.08, resourceCostPct: -0.10 },
          summary: 'Loose arrows like stormwind: +14% Attack Speed, +8% Move Speed, and -10% Focus Cost.',
        },
        inner: [
          {
            id: 'rng_p_b_i1',
            name: 'Nimble Fingers',
            icon: 'bolt',
            tier: 1,
            maxRank: PASSIVE_MAX_RANK,
            perRank: { agiPct: 0.06, atkSpeedPct: 0.04 },
            summary: '+6% AGI and +4% Attack Speed per rank.',
          },
          {
            id: 'rng_p_b_i2',
            name: 'Steady Breath',
            icon: 'orb',
            tier: 2,
            maxRank: PASSIVE_MAX_RANK,
            perRank: { resourceCostPct: -0.05, critAdd: 0.02 },
            summary: '-5% Focus Cost and +2% Crit Chance per rank.',
          },
          {
            id: 'rng_p_b_i3',
            name: 'Siphoning Shafts',
            icon: 'blade',
            tier: 3,
            maxRank: PASSIVE_MAX_RANK,
            perRank: { lifeOnHitAdd: 5, atkPct: 0.045 },
            summary: '+5 Life on Hit and +4.5% ATK per rank.',
          },
          {
            id: 'rng_p_b_i4',
            name: 'Eagle Precision',
            icon: 'eye',
            tier: 4,
            maxRank: PASSIVE_MAX_RANK,
            perRank: { agiPct: 0.07, critAdd: 0.03, dodgeAdd: 0.02 },
            summary: '+7% AGI, +3% Crit Chance, and +2% Dodge per rank.',
          },
        ],
      },
    },
    hybrids: [
      {
        id: 'rng_hybrid_early',
        name: 'Outrider Stride',
        icon: 'wind',
        tier: 1,
        branchReq: 1,
        maxRank: 1,
        perRank: { agiPct: 0.08, speedPct: 0.06, companionPowerPct: 0.10 },
        summary: 'Swift scout synergy: +8% AGI, +6% Move Speed, and +10% Companion Power.',
      },
      {
        id: 'rng_hybrid',
        name: 'Apex Synergy',
        icon: 'crown',
        tier: 3,
        branchReq: HYBRID_EACH_BRANCH_REQ,
        maxRank: 1,
        perRank: { companionPowerPct: 0.18, atkPct: 0.08, speedPct: 0.08, cdrPct: 0.06 },
        summary: 'Hunt as one: +18% Companion Power, +8% ATK, +8% Move Speed, and -6% Skill Cooldowns.',
      },
      {
        id: 'rng_hybrid_apex',
        name: 'Wildwood Sovereign',
        icon: 'crown',
        tier: 4,
        branchReq: 5,
        maxRank: 1,
        perRank: { allDmgPct: 0.12, companionPowerPct: 0.25, critAdd: 0.07, dodgeAdd: 0.05 },
        summary: 'Lord of beast and bow: +12% All Damage, +25% Companion Power, +7% Crit, and +5% Dodge.',
      },
    ],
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
      { id: 'hex', name: 'Hex & Occult', subtitle: 'Curses, Rupture & Pact', accent: '#d946ef' },
      { id: 'elemental', name: 'Elemental', subtitle: 'Frost, Lightning & Storm', accent: '#38bdf8' },
    ],
    presets: [
      { id: 'hex', label: 'Hex / Occult', skills: WITCH_BUILD_PRESETS.hex, focusBranch: 'hex' },
      { id: 'elemental', label: 'Elemental', skills: WITCH_BUILD_PRESETS.elemental, focusBranch: 'elemental' },
      { id: 'hybrid', label: 'Hybrid', skills: WITCH_BUILD_PRESETS.hybrid, focusBranch: 'hybrid' },
    ],
    passives: {
      hex: {
        outer: [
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
            id: 'wtc_p_a_o2',
            name: 'Withering Sigils',
            icon: 'skull',
            tier: 2,
            maxRank: PASSIVE_MAX_RANK,
            perRank: { allDmgPct: 0.045, intPct: 0.05 },
            summary: '+4.5% All Damage and +5% INT per rank.',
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
          {
            id: 'wtc_p_a_o4',
            name: 'Coven Mastery',
            icon: 'orb',
            tier: 4,
            maxRank: PASSIVE_MAX_RANK,
            perRank: { intPct: 0.08, cdrPct: 0.04, allDmgPct: 0.035 },
            summary: '+8% INT, -4% Skill Cooldowns, and +3.5% All Damage per rank.',
          },
        ],
        outerNotable: {
          id: 'wtc_not_a',
          name: 'Blood Pact Siphon',
          icon: 'flame',
          maxRank: 1,
          perRank: { intPct: 0.12, maxHpPct: 0.10, lifeOnHitAdd: 8 },
          summary: 'Draw vitality from every curse: +12% INT, +10% Max HP, and +8 Life on Hit.',
        },
        inner: [
          {
            id: 'wtc_p_a_i1',
            name: 'Dark Ward',
            icon: 'shield',
            tier: 1,
            maxRank: PASSIVE_MAX_RANK,
            perRank: { maxHpPct: 0.05, defPct: 0.05 },
            summary: '+5% Max HP and +5% DEF per rank.',
          },
          {
            id: 'wtc_p_a_i2',
            name: 'Essence Leech',
            icon: 'flask',
            tier: 2,
            maxRank: PASSIVE_MAX_RANK,
            perRank: { lifeOnHitAdd: 4, hpRegenPct: 0.007 },
            summary: '+4 Life on Hit and +0.7% Max HP/sec regen per rank.',
          },
          {
            id: 'wtc_p_a_i3',
            name: 'Hexed Precision',
            icon: 'eye',
            tier: 3,
            maxRank: PASSIVE_MAX_RANK,
            perRank: { critAdd: 0.025, critDmgAdd: 0.08 },
            summary: '+2.5% Crit Chance and +8% Crit Damage per rank.',
          },
          {
            id: 'wtc_p_a_i4',
            name: 'Void Shroud',
            icon: 'wind',
            tier: 4,
            maxRank: PASSIVE_MAX_RANK,
            perRank: { dmgReductionPct: 0.03, dodgeAdd: 0.025 },
            summary: '-3% Damage Taken and +2.5% Dodge per rank.',
          },
        ],
      },
      elemental: {
        outer: [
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
            id: 'wtc_p_b_o2',
            name: 'Elemental Resonance',
            icon: 'orb',
            tier: 2,
            maxRank: PASSIVE_MAX_RANK,
            perRank: { allDmgPct: 0.05, resourceCostPct: -0.04 },
            summary: '+5% All Damage and -4% Mana Cost per rank.',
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
          {
            id: 'wtc_p_b_o4',
            name: 'Cataclysm Focus',
            icon: 'bolt',
            tier: 4,
            maxRank: PASSIVE_MAX_RANK,
            perRank: { intPct: 0.08, critAdd: 0.03, critDmgAdd: 0.10 },
            summary: '+8% INT, +3% Crit Chance, and +10% Crit Damage per rank.',
          },
        ],
        outerNotable: {
          id: 'wtc_not_b',
          name: 'Tempest Overcharge',
          icon: 'bolt',
          maxRank: 1,
          perRank: { allDmgPct: 0.10, atkSpeedPct: 0.12, cdrPct: 0.06 },
          summary: 'Supercharge every elemental cast: +10% All Damage, +12% Cast Speed, and -6% Cooldowns.',
        },
        inner: [
          {
            id: 'wtc_p_b_i1',
            name: 'Frost Step',
            icon: 'wind',
            tier: 1,
            maxRank: PASSIVE_MAX_RANK,
            perRank: { speedPct: 0.04, dodgeAdd: 0.02 },
            summary: '+4% Move Speed and +2% Dodge per rank.',
          },
          {
            id: 'wtc_p_b_i2',
            name: 'Aether Well',
            icon: 'orb',
            tier: 2,
            maxRank: PASSIVE_MAX_RANK,
            perRank: { resourceCostPct: -0.06, intPct: 0.04 },
            summary: '-6% Mana Cost and +4% INT per rank.',
          },
          {
            id: 'wtc_p_b_i3',
            name: 'Arcane Alacrity',
            icon: 'bolt',
            tier: 3,
            maxRank: PASSIVE_MAX_RANK,
            perRank: { cdrPct: 0.045, atkSpeedPct: 0.045 },
            summary: '-4.5% Skill Cooldowns and +4.5% Cast Speed per rank.',
          },
          {
            id: 'wtc_p_b_i4',
            name: 'Prismatic Barrier',
            icon: 'shield',
            tier: 4,
            maxRank: PASSIVE_MAX_RANK,
            perRank: { maxHpPct: 0.06, defPct: 0.06 },
            summary: '+6% Max HP and +6% DEF per rank.',
          },
        ],
      },
    },
    hybrids: [
      {
        id: 'wtc_hybrid_early',
        name: 'Eldritch Spark',
        icon: 'orb',
        tier: 1,
        branchReq: 1,
        maxRank: 1,
        perRank: { intPct: 0.09, resourceCostPct: -0.08, speedPct: 0.05 },
        summary: 'Early weave of hex and storm: +9% INT, -8% Mana Cost, and +5% Move Speed.',
      },
      {
        id: 'wtc_hybrid',
        name: 'Arcane Malice',
        icon: 'crown',
        tier: 3,
        branchReq: HYBRID_EACH_BRANCH_REQ,
        maxRank: 1,
        perRank: { intPct: 0.12, critAdd: 0.05, cdrPct: 0.08, resourceCostPct: -0.10 },
        summary: 'Weave curses into storms: +12% INT, +5% Crit, -8% Skill Cooldowns, and -10% Mana Cost.',
      },
      {
        id: 'wtc_hybrid_apex',
        name: 'Archmage of the Eclipse',
        icon: 'crown',
        tier: 4,
        branchReq: 5,
        maxRank: 1,
        perRank: { allDmgPct: 0.14, intPct: 0.16, critDmgAdd: 0.20, cdrPct: 0.08 },
        summary: 'Unite forbidden curses and raw elements: +14% All Damage, +16% INT, +20% Crit Damage, and -8% Cooldowns.',
      },
    ],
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
      { id: 'sanctum', name: 'Sanctum', subtitle: 'Wards, Blessing & Healing', accent: '#fde047' },
      { id: 'wrath', name: 'Solar Wrath', subtitle: 'Smite, Beams & Pillars', accent: '#fb923c' },
    ],
    presets: [
      { id: 'sanctum', label: 'Sanctum', skills: CLERIC_BUILD_PRESETS.sanctum, focusBranch: 'sanctum' },
      { id: 'wrath', label: 'Solar Wrath', skills: CLERIC_BUILD_PRESETS.wrath, focusBranch: 'wrath' },
      { id: 'hybrid', label: 'Hybrid', skills: CLERIC_BUILD_PRESETS.hybrid, focusBranch: 'hybrid' },
    ],
    passives: {
      sanctum: {
        outer: [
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
            id: 'clr_p_a_o2',
            name: 'Blessed Vitality',
            icon: 'sun',
            tier: 2,
            maxRank: PASSIVE_MAX_RANK,
            perRank: { hpRegenPct: 0.01, maxHpPct: 0.05 },
            summary: '+1% Max HP/sec regen and +5% Max HP per rank.',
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
          {
            id: 'clr_p_a_o4',
            name: 'Martyr Aegis',
            icon: 'bastion',
            tier: 4,
            maxRank: PASSIVE_MAX_RANK,
            perRank: { dmgReductionPct: 0.03, defPct: 0.07, maxHpPct: 0.05 },
            summary: '-3% Damage Taken, +7% DEF, and +5% Max HP per rank.',
          },
        ],
        outerNotable: {
          id: 'clr_not_a',
          name: 'Fountain of Grace',
          icon: 'sun',
          maxRank: 1,
          perRank: { maxHpPct: 0.14, hpRegenPct: 0.016, resourceCostPct: -0.10 },
          summary: 'Radiant endurance: +14% Max HP, +1.6% Max HP/sec regen, and -10% Mana Cost.',
        },
        inner: [
          {
            id: 'clr_p_a_i1',
            name: 'Sacred Ward',
            icon: 'shield',
            tier: 1,
            maxRank: PASSIVE_MAX_RANK,
            perRank: { dmgReductionPct: 0.02, intPct: 0.04 },
            summary: '-2% Damage Taken and +4% INT per rank.',
          },
          {
            id: 'clr_p_a_i2',
            name: 'Pilgrim Stride',
            icon: 'wind',
            tier: 2,
            maxRank: PASSIVE_MAX_RANK,
            perRank: { speedPct: 0.04, cdrPct: 0.035 },
            summary: '+4% Move Speed and -3.5% Skill Cooldowns per rank.',
          },
          {
            id: 'clr_p_a_i3',
            name: 'Mending Light',
            icon: 'flask',
            tier: 3,
            maxRank: PASSIVE_MAX_RANK,
            perRank: { lifeOnHitAdd: 5, intPct: 0.05 },
            summary: '+5 Life on Hit and +5% INT per rank.',
          },
          {
            id: 'clr_p_a_i4',
            name: 'Hallowed Mantle',
            icon: 'bastion',
            tier: 4,
            maxRank: PASSIVE_MAX_RANK,
            perRank: { defPct: 0.08, cdrPct: 0.04 },
            summary: '+8% DEF and -4% Skill Cooldowns per rank.',
          },
        ],
      },
      wrath: {
        outer: [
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
            id: 'clr_p_b_o2',
            name: 'Blazing Judgment',
            icon: 'flame',
            tier: 2,
            maxRank: PASSIVE_MAX_RANK,
            perRank: { allDmgPct: 0.05, intPct: 0.04 },
            summary: '+5% All Damage and +4% INT per rank.',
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
          {
            id: 'clr_p_b_o4',
            name: 'Solstice Fury',
            icon: 'sun',
            tier: 4,
            maxRank: PASSIVE_MAX_RANK,
            perRank: { intPct: 0.08, allDmgPct: 0.045, critDmgAdd: 0.09 },
            summary: '+8% INT, +4.5% All Damage, and +9% Crit Damage per rank.',
          },
        ],
        outerNotable: {
          id: 'clr_not_b',
          name: 'Corona Flare',
          icon: 'flame',
          maxRank: 1,
          perRank: { allDmgPct: 0.10, critAdd: 0.06, atkSpeedPct: 0.10 },
          summary: 'Call down scorching radiance: +10% All Damage, +6% Crit, and +10% Cast/Attack Speed.',
        },
        inner: [
          {
            id: 'clr_p_b_i1',
            name: 'Dawn Cadence',
            icon: 'bolt',
            tier: 1,
            maxRank: PASSIVE_MAX_RANK,
            perRank: { atkSpeedPct: 0.05, resourceCostPct: -0.04 },
            summary: '+5% Cast/Attack Speed and -4% Mana Cost per rank.',
          },
          {
            id: 'clr_p_b_i2',
            name: 'Purging Flame',
            icon: 'flame',
            tier: 2,
            maxRank: PASSIVE_MAX_RANK,
            perRank: { atkPct: 0.05, critAdd: 0.025 },
            summary: '+5% ATK and +2.5% Crit Chance per rank.',
          },
          {
            id: 'clr_p_b_i3',
            name: 'Radiant Tempo',
            icon: 'wind',
            tier: 3,
            maxRank: PASSIVE_MAX_RANK,
            perRank: { cdrPct: 0.04, speedPct: 0.04 },
            summary: '-4% Skill Cooldowns and +4% Move Speed per rank.',
          },
          {
            id: 'clr_p_b_i4',
            name: 'Inquisitor Seal',
            icon: 'blade',
            tier: 4,
            maxRank: PASSIVE_MAX_RANK,
            perRank: { atkPct: 0.06, intPct: 0.06, lifeOnHitAdd: 5 },
            summary: '+6% ATK, +6% INT, and +5 Life on Hit per rank.',
          },
        ],
      },
    },
    hybrids: [
      {
        id: 'clr_hybrid_early',
        name: 'Templar Devotion',
        icon: 'sun',
        tier: 1,
        branchReq: 1,
        maxRank: 1,
        perRank: { maxHpPct: 0.06, intPct: 0.08, hpRegenPct: 0.008 },
        summary: 'Early vow of light: +6% Max HP, +8% INT, and +0.8% Max HP/sec regen.',
      },
      {
        id: 'clr_hybrid',
        name: 'Dawnbreaker Vow',
        icon: 'crown',
        tier: 3,
        branchReq: HYBRID_EACH_BRANCH_REQ,
        maxRank: 1,
        perRank: { maxHpPct: 0.08, intPct: 0.10, defPct: 0.08, cdrPct: 0.07 },
        summary: 'Balance mercy and flame: +8% Max HP, +10% INT, +8% DEF, and -7% Skill Cooldowns.',
      },
      {
        id: 'clr_hybrid_apex',
        name: 'Seraphic Arbiter',
        icon: 'crown',
        tier: 4,
        branchReq: 5,
        maxRank: 1,
        perRank: { allDmgPct: 0.12, dmgReductionPct: 0.06, intPct: 0.14, cdrPct: 0.08 },
        summary: 'Ascended herald of dawn: +12% All Damage, -6% Damage Taken, +14% INT, and -8% Cooldowns.',
      },
    ],
    keystones: {
      sanctum: {
        id: 'clr_key_a',
        name: 'Living Sanctuary',
        icon: 'bastion',
        maxRank: 1,
        perRank: { maxHpPct: 0.22, defPct: 0.22, dmgReductionPct: 0.06, cdrPct: 0.15, resourceCostPct: -0.18 },
        summary: 'Become an unyielding beacon: +22% Max HP, +22% DEF, -6% Damage Taken, -15% Cooldowns, and -18% Mana Cost.',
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
      { id: 'shadow', name: 'Shadow Blade', subtitle: 'Stealth, Ambush & Crit', accent: '#f43f5e' },
      { id: 'venom', name: 'Venom Craft', subtitle: 'Kunai, Traps & Rupture', accent: '#4ade80' },
    ],
    presets: [
      { id: 'shadow', label: 'Shadow Blade', skills: ASSASSIN_BUILD_PRESETS.shadow, focusBranch: 'shadow' },
      { id: 'venom', label: 'Venom Craft', skills: ASSASSIN_BUILD_PRESETS.venom, focusBranch: 'venom' },
      { id: 'hybrid', label: 'Hybrid', skills: ASSASSIN_BUILD_PRESETS.hybrid, focusBranch: 'hybrid' },
    ],
    passives: {
      shadow: {
        outer: [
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
            id: 'asn_p_a_o2',
            name: 'Phantom Footwork',
            icon: 'wind',
            tier: 2,
            maxRank: PASSIVE_MAX_RANK,
            perRank: { agiPct: 0.07, dodgeAdd: 0.025 },
            summary: '+7% AGI and +2.5% Dodge per rank.',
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
          {
            id: 'asn_p_a_o4',
            name: 'Coup de Grace',
            icon: 'skull',
            tier: 4,
            maxRank: PASSIVE_MAX_RANK,
            perRank: { critDmgAdd: 0.14, allDmgPct: 0.045 },
            summary: '+14% Crit Damage and +4.5% All Damage per rank.',
          },
        ],
        outerNotable: {
          id: 'asn_not_a',
          name: 'Veil of Night',
          icon: 'eye',
          maxRank: 1,
          perRank: { dodgeAdd: 0.07, critAdd: 0.07, speedPct: 0.09 },
          summary: 'Untouchable shadow predator: +7% Dodge, +7% Crit Chance, and +9% Move Speed.',
        },
        inner: [
          {
            id: 'asn_p_a_i1',
            name: 'Cutthroat Edge',
            icon: 'blade',
            tier: 1,
            maxRank: PASSIVE_MAX_RANK,
            perRank: { atkPct: 0.05, critAdd: 0.02 },
            summary: '+5% ATK and +2% Crit Chance per rank.',
          },
          {
            id: 'asn_p_a_i2',
            name: 'Shadow Drain',
            icon: 'flame',
            tier: 2,
            maxRank: PASSIVE_MAX_RANK,
            perRank: { lifeOnHitAdd: 5, maxHpPct: 0.04 },
            summary: '+5 Life on Hit and +4% Max HP per rank.',
          },
          {
            id: 'asn_p_a_i3',
            name: 'Silent Flurry',
            icon: 'bolt',
            tier: 3,
            maxRank: PASSIVE_MAX_RANK,
            perRank: { atkSpeedPct: 0.06, cdrPct: 0.03 },
            summary: '+6% Attack Speed and -3% Skill Cooldowns per rank.',
          },
          {
            id: 'asn_p_a_i4',
            name: 'Dusk Cloak',
            icon: 'shield',
            tier: 4,
            maxRank: PASSIVE_MAX_RANK,
            perRank: { dmgReductionPct: 0.03, maxHpPct: 0.05, dodgeAdd: 0.02 },
            summary: '-3% Damage Taken, +5% Max HP, and +2% Dodge per rank.',
          },
        ],
      },
      venom: {
        outer: [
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
            id: 'asn_p_b_o2',
            name: 'Corrosive Formula',
            icon: 'flask',
            tier: 2,
            maxRank: PASSIVE_MAX_RANK,
            perRank: { allDmgPct: 0.05, resourceCostPct: -0.05 },
            summary: '+5% All Damage and -5% Energy Cost per rank.',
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
          {
            id: 'asn_p_b_o4',
            name: 'Virulent Rupture',
            icon: 'skull',
            tier: 4,
            maxRank: PASSIVE_MAX_RANK,
            perRank: { allDmgPct: 0.055, atkSpeedPct: 0.06 },
            summary: '+5.5% All Damage and +6% Attack Speed per rank.',
          },
        ],
        outerNotable: {
          id: 'asn_not_b',
          name: 'Blight Distiller',
          icon: 'flask',
          maxRank: 1,
          perRank: { atkPct: 0.12, allDmgPct: 0.09, cdrPct: 0.08 },
          summary: 'Master of lethal concoctions: +12% ATK, +9% All Damage, and -8% Skill Cooldowns.',
        },
        inner: [
          {
            id: 'asn_p_b_i1',
            name: 'Mithridatism',
            icon: 'shield',
            tier: 1,
            maxRank: PASSIVE_MAX_RANK,
            perRank: { maxHpPct: 0.05, hpRegenPct: 0.007 },
            summary: '+5% Max HP and +0.7% Max HP/sec regen per rank.',
          },
          {
            id: 'asn_p_b_i2',
            name: 'Leeching Toxin',
            icon: 'flask',
            tier: 2,
            maxRank: PASSIVE_MAX_RANK,
            perRank: { lifeOnHitAdd: 6, agiPct: 0.04 },
            summary: '+6 Life on Hit and +4% AGI per rank.',
          },
          {
            id: 'asn_p_b_i3',
            name: 'Serrated Kunai',
            icon: 'blade',
            tier: 3,
            maxRank: PASSIVE_MAX_RANK,
            perRank: { critAdd: 0.025, critDmgAdd: 0.09 },
            summary: '+2.5% Crit Chance and +9% Crit Damage per rank.',
          },
          {
            id: 'asn_p_b_i4',
            name: 'Quick-Draw Satchel',
            icon: 'gear',
            tier: 4,
            maxRank: PASSIVE_MAX_RANK,
            perRank: { resourceCostPct: -0.06, speedPct: 0.04, cdrPct: 0.035 },
            summary: '-6% Energy Cost, +4% Move Speed, and -3.5% Cooldowns per rank.',
          },
        ],
      },
    },
    hybrids: [
      {
        id: 'asn_hybrid_early',
        name: 'Silent Stride',
        icon: 'wind',
        tier: 1,
        branchReq: 1,
        maxRank: 1,
        perRank: { agiPct: 0.08, atkSpeedPct: 0.07, dodgeAdd: 0.03 },
        summary: 'Lethal agility: +8% AGI, +7% Attack Speed, and +3% Dodge.',
      },
      {
        id: 'asn_hybrid',
        name: 'Phantom Venom',
        icon: 'crown',
        tier: 3,
        branchReq: HYBRID_EACH_BRANCH_REQ,
        maxRank: 1,
        perRank: { atkPct: 0.10, critAdd: 0.06, dodgeAdd: 0.05, speedPct: 0.08 },
        summary: 'Strike unseen and leave poison behind: +10% ATK, +6% Crit, +5% Dodge, and +8% Move Speed.',
      },
      {
        id: 'asn_hybrid_apex',
        name: 'Grandmaster of Blades',
        icon: 'crown',
        tier: 4,
        branchReq: 5,
        maxRank: 1,
        perRank: { allDmgPct: 0.13, critAdd: 0.08, critDmgAdd: 0.25, lifeOnHitAdd: 10 },
        summary: 'Unrivaled shadow executioner: +13% All Damage, +8% Crit, +25% Crit Damage, and +10 Life on Hit.',
      },
    ],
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
      { id: 'legion', name: 'Bone Legion', subtitle: 'Skeletons, Command & Colossus', accent: '#2dd4bf' },
      { id: 'deathcraft', name: 'Deathcraft', subtitle: 'Bone Spear, Runes & Detonation', accent: '#f87171' },
    ],
    presets: [
      { id: 'legion', label: 'Bone Legion', skills: NECROMANCER_BUILD_PRESETS.legion, focusBranch: 'legion' },
      { id: 'deathcraft', label: 'Deathcraft', skills: NECROMANCER_BUILD_PRESETS.deathcraft, focusBranch: 'deathcraft' },
      { id: 'hybrid', label: 'Hybrid', skills: NECROMANCER_BUILD_PRESETS.hybrid, focusBranch: 'hybrid' },
    ],
    passives: {
      legion: {
        outer: [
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
            id: 'nec_p_a_o2',
            name: 'Risen Phalanx',
            icon: 'shield',
            tier: 2,
            maxRank: PASSIVE_MAX_RANK,
            perRank: { minionPowerPct: 0.12, defPct: 0.06 },
            summary: '+12% Skeleton Power and +6% DEF per rank.',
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
          {
            id: 'nec_p_a_o4',
            name: 'Ossuary Overlord',
            icon: 'skull',
            tier: 4,
            maxRank: PASSIVE_MAX_RANK,
            perRank: { minionPowerPct: 0.16, maxHpPct: 0.06 },
            summary: '+16% Skeleton Power and +6% Max HP per rank.',
          },
        ],
        outerNotable: {
          id: 'nec_not_a',
          name: 'Undying Battalion',
          icon: 'skull',
          maxRank: 1,
          perRank: { maxSkeletonsAdd: 1, minionPowerPct: 0.22, dmgReductionPct: 0.05 },
          summary: 'Expand the bone host: +1 Max Skeleton, +22% Minion Power, and -5% Damage Taken.',
        },
        inner: [
          {
            id: 'nec_p_a_i1',
            name: 'Bone Carapace',
            icon: 'bastion',
            tier: 1,
            maxRank: PASSIVE_MAX_RANK,
            perRank: { maxHpPct: 0.05, dmgReductionPct: 0.02 },
            summary: '+5% Max HP and -2% Damage Taken per rank.',
          },
          {
            id: 'nec_p_a_i2',
            name: 'Soul Tether',
            icon: 'flame',
            tier: 2,
            maxRank: PASSIVE_MAX_RANK,
            perRank: { hpRegenPct: 0.008, resourceCostPct: -0.05 },
            summary: '+0.8% Max HP/sec regen and -5% Mana Cost per rank.',
          },
          {
            id: 'nec_p_a_i3',
            name: 'Crypt March',
            icon: 'wind',
            tier: 3,
            maxRank: PASSIVE_MAX_RANK,
            perRank: { speedPct: 0.04, minionPowerPct: 0.09 },
            summary: '+4% Move Speed and +9% Skeleton Power per rank.',
          },
          {
            id: 'nec_p_a_i4',
            name: 'Necrotic Conduit',
            icon: 'orb',
            tier: 4,
            maxRank: PASSIVE_MAX_RANK,
            perRank: { intPct: 0.06, minionPowerPct: 0.10, cdrPct: 0.03 },
            summary: '+6% INT, +10% Skeleton Power, and -3% Cooldowns per rank.',
          },
        ],
      },
      deathcraft: {
        outer: [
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
            id: 'nec_p_b_o2',
            name: 'Splintering Spikes',
            icon: 'blade',
            tier: 2,
            maxRank: PASSIVE_MAX_RANK,
            perRank: { allDmgPct: 0.05, intPct: 0.04 },
            summary: '+5% All Damage and +4% INT per rank.',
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
          {
            id: 'nec_p_b_o4',
            name: 'Reaper Incantation',
            icon: 'skull',
            tier: 4,
            maxRank: PASSIVE_MAX_RANK,
            perRank: { intPct: 0.08, allDmgPct: 0.045, critAdd: 0.03 },
            summary: '+8% INT, +4.5% All Damage, and +3% Crit Chance per rank.',
          },
        ],
        outerNotable: {
          id: 'nec_not_b',
          name: 'Death Nova Catalyst',
          icon: 'flame',
          maxRank: 1,
          perRank: { allDmgPct: 0.11, critDmgAdd: 0.22, cdrPct: 0.06 },
          summary: 'Detonate bone and soul with ruinous force: +11% All Damage, +22% Crit Damage, -6% Cooldowns.',
        },
        inner: [
          {
            id: 'nec_p_b_i1',
            name: 'Grim Harvest',
            icon: 'flask',
            tier: 1,
            maxRank: PASSIVE_MAX_RANK,
            perRank: { lifeOnHitAdd: 5, intPct: 0.04 },
            summary: '+5 Life on Hit and +4% INT per rank.',
          },
          {
            id: 'nec_p_b_i2',
            name: 'Sepulcher Haste',
            icon: 'bolt',
            tier: 2,
            maxRank: PASSIVE_MAX_RANK,
            perRank: { atkSpeedPct: 0.05, cdrPct: 0.04 },
            summary: '+5% Cast/Attack Speed and -4% Skill Cooldowns per rank.',
          },
          {
            id: 'nec_p_b_i3',
            name: 'Pale Shroud',
            icon: 'shield',
            tier: 3,
            maxRank: PASSIVE_MAX_RANK,
            perRank: { maxHpPct: 0.05, defPct: 0.05, dodgeAdd: 0.02 },
            summary: '+5% Max HP, +5% DEF, and +2% Dodge per rank.',
          },
          {
            id: 'nec_p_b_i4',
            name: 'Soulfire Surge',
            icon: 'orb',
            tier: 4,
            maxRank: PASSIVE_MAX_RANK,
            perRank: { critAdd: 0.03, resourceCostPct: -0.06, speedPct: 0.035 },
            summary: '+3% Crit Chance, -6% Mana Cost, and +3.5% Move Speed per rank.',
          },
        ],
      },
    },
    hybrids: [
      {
        id: 'nec_hybrid_early',
        name: 'Bone Weaver',
        icon: 'skull',
        tier: 1,
        branchReq: 1,
        maxRank: 1,
        perRank: { minionPowerPct: 0.12, intPct: 0.08, resourceCostPct: -0.07 },
        summary: 'Early communion with death: +12% Minion Power, +8% INT, and -7% Mana Cost.',
      },
      {
        id: 'nec_hybrid',
        name: 'Lich Sovereign',
        icon: 'crown',
        tier: 3,
        branchReq: HYBRID_EACH_BRANCH_REQ,
        maxRank: 1,
        perRank: { minionPowerPct: 0.18, intPct: 0.12, maxSkeletonsAdd: 1, cdrPct: 0.06 },
        summary: 'Master both bone and spell: +1 Max Skeleton, +18% Minion Power, +12% INT, and -6% Cooldowns.',
      },
      {
        id: 'nec_hybrid_apex',
        name: 'Eternal Necrolord',
        icon: 'crown',
        tier: 4,
        branchReq: 5,
        maxRank: 1,
        perRank: { maxSkeletonsAdd: 1, minionPowerPct: 0.24, allDmgPct: 0.12, maxHpPct: 0.12 },
        summary: 'Command an endless legion: +1 Max Skeleton, +24% Minion Power, +12% All Damage, +12% Max HP.',
      },
    ],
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
      { id: 'bulwark', name: 'Bulwark', subtitle: 'Shield, Oath & Bastion', accent: '#60a5fa' },
      { id: 'crusader', name: 'Crusader', subtitle: 'Lance, Hammers & Verdict', accent: '#fbbf24' },
    ],
    presets: [
      { id: 'bulwark', label: 'Bulwark', skills: PALADIN_BUILD_PRESETS.bulwark, focusBranch: 'bulwark' },
      { id: 'crusader', label: 'Crusader', skills: PALADIN_BUILD_PRESETS.crusader, focusBranch: 'crusader' },
      { id: 'hybrid', label: 'Hybrid', skills: PALADIN_BUILD_PRESETS.hybrid, focusBranch: 'hybrid' },
    ],
    passives: {
      bulwark: {
        outer: [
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
            id: 'pal_p_a_o2',
            name: 'Oath of Iron',
            icon: 'bastion',
            tier: 2,
            maxRank: PASSIVE_MAX_RANK,
            perRank: { dmgReductionPct: 0.03, defPct: 0.05 },
            summary: '-3% Damage Taken and +5% DEF per rank.',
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
          {
            id: 'pal_p_a_o4',
            name: 'Citadel Sentinel',
            icon: 'shield',
            tier: 4,
            maxRank: PASSIVE_MAX_RANK,
            perRank: { maxHpPct: 0.08, defPct: 0.08, hpRegenPct: 0.008 },
            summary: '+8% Max HP, +8% DEF, and +0.8% Max HP/sec regen per rank.',
          },
        ],
        outerNotable: {
          id: 'pal_not_a',
          name: 'Bastion of Faith',
          icon: 'bastion',
          maxRank: 1,
          perRank: { defPct: 0.16, dmgReductionPct: 0.06, hpRegenPct: 0.012 },
          summary: 'Shield the righteous: +16% DEF, -6% Damage Taken, and +1.2% Max HP/sec regen.',
        },
        inner: [
          {
            id: 'pal_p_a_i1',
            name: 'Blessed Armor',
            icon: 'sun',
            tier: 1,
            maxRank: PASSIVE_MAX_RANK,
            perRank: { maxHpPct: 0.05, hpRegenPct: 0.007 },
            summary: '+5% Max HP and +0.7% Max HP/sec regen per rank.',
          },
          {
            id: 'pal_p_a_i2',
            name: 'Vigilant Guard',
            icon: 'shield',
            tier: 2,
            maxRank: PASSIVE_MAX_RANK,
            perRank: { lifeOnHitAdd: 5, defPct: 0.05 },
            summary: '+5 Life on Hit and +5% DEF per rank.',
          },
          {
            id: 'pal_p_a_i3',
            name: 'March of Justice',
            icon: 'wind',
            tier: 3,
            maxRank: PASSIVE_MAX_RANK,
            perRank: { speedPct: 0.04, atkPct: 0.04 },
            summary: '+4% Move Speed and +4% ATK per rank.',
          },
          {
            id: 'pal_p_a_i4',
            name: 'Divine Retribution',
            icon: 'blade',
            tier: 4,
            maxRank: PASSIVE_MAX_RANK,
            perRank: { allDmgPct: 0.045, defPct: 0.06 },
            summary: '+4.5% All Damage and +6% DEF per rank.',
          },
        ],
      },
      crusader: {
        outer: [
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
            id: 'pal_p_b_o2',
            name: 'Hammer Mastery',
            icon: 'sun',
            tier: 2,
            maxRank: PASSIVE_MAX_RANK,
            perRank: { allDmgPct: 0.05, atkPct: 0.04 },
            summary: '+5% All Damage and +4% ATK per rank.',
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
          {
            id: 'pal_p_b_o4',
            name: 'Celestial Verdict',
            icon: 'sun',
            tier: 4,
            maxRank: PASSIVE_MAX_RANK,
            perRank: { atkPct: 0.06, intPct: 0.06, critDmgAdd: 0.10 },
            summary: '+6% ATK, +6% INT, and +10% Crit Damage per rank.',
          },
        ],
        outerNotable: {
          id: 'pal_not_b',
          name: 'Wrathful Charge',
          icon: 'bolt',
          maxRank: 1,
          perRank: { allDmgPct: 0.10, atkSpeedPct: 0.12, speedPct: 0.08 },
          summary: 'Break enemy lines in golden flame: +10% All Damage, +12% Attack Speed, +8% Move Speed.',
        },
        inner: [
          {
            id: 'pal_p_b_i1',
            name: 'Consecrated Strikes',
            icon: 'flame',
            tier: 1,
            maxRank: PASSIVE_MAX_RANK,
            perRank: { lifeOnHitAdd: 5, intPct: 0.045 },
            summary: '+5 Life on Hit and +4.5% INT per rank.',
          },
          {
            id: 'pal_p_b_i2',
            name: 'Sacred Zeal',
            icon: 'orb',
            tier: 2,
            maxRank: PASSIVE_MAX_RANK,
            perRank: { resourceCostPct: -0.05, cdrPct: 0.035 },
            summary: '-5% Mana Cost and -3.5% Skill Cooldowns per rank.',
          },
          {
            id: 'pal_p_b_i3',
            name: 'Radiant Edge',
            icon: 'blade',
            tier: 3,
            maxRank: PASSIVE_MAX_RANK,
            perRank: { critDmgAdd: 0.09, allDmgPct: 0.04 },
            summary: '+9% Crit Damage and +4% All Damage per rank.',
          },
          {
            id: 'pal_p_b_i4',
            name: 'Champion Poise',
            icon: 'shield',
            tier: 4,
            maxRank: PASSIVE_MAX_RANK,
            perRank: { maxHpPct: 0.06, critAdd: 0.025, defPct: 0.05 },
            summary: '+6% Max HP, +2.5% Crit Chance, and +5% DEF per rank.',
          },
        ],
      },
    },
    hybrids: [
      {
        id: 'pal_hybrid_early',
        name: 'Squire Oath',
        icon: 'shield',
        tier: 1,
        branchReq: 1,
        maxRank: 1,
        perRank: { defPct: 0.08, atkPct: 0.06, intPct: 0.06 },
        summary: 'Balanced knightly vow: +8% DEF, +6% ATK, and +6% INT.',
      },
      {
        id: 'pal_hybrid',
        name: "Templar's Vow",
        icon: 'crown',
        tier: 3,
        branchReq: HYBRID_EACH_BRANCH_REQ,
        maxRank: 1,
        perRank: { defPct: 0.12, atkPct: 0.08, intPct: 0.08, cdrPct: 0.07 },
        summary: 'Shield and judgment as one: +12% DEF, +8% ATK, +8% INT, and -7% Skill Cooldowns.',
      },
      {
        id: 'pal_hybrid_apex',
        name: 'Paragon of the Dawn',
        icon: 'crown',
        tier: 4,
        branchReq: 5,
        maxRank: 1,
        perRank: { allDmgPct: 0.12, dmgReductionPct: 0.06, maxHpPct: 0.12, critAdd: 0.06 },
        summary: 'Unbreakable champion of light: +12% All Damage, -6% Damage Taken, +12% Max HP, and +6% Crit.',
      },
    ],
    keystones: {
      bulwark: {
        id: 'pal_key_a',
        name: 'Aegis Eternal',
        icon: 'bastion',
        maxRank: 1,
        perRank: { maxHpPct: 0.25, defPct: 0.30, dmgReductionPct: 0.07, cdrPct: 0.14, resourceCostPct: -0.15 },
        summary: 'Become a living fortress of light: +25% Max HP, +30% DEF, -7% Damage Taken, -14% Cooldowns, and -15% Mana Cost.',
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
 * Builds the full normalized 31-node graph & SVG edge list for a given class.
 * Coordinates `x, y` are percentages (0..100) across a spacious 7-column tree stage.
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

  const tierY = [10, 30, 50, 70];
  const outerY = [15, 34, 66, 84];
  const innerY = [18, 38, 58, 78];

  const addBranch = (branch, branchIdx, skills) => {
    const outerX = branchIdx === 0 ? 8.5 : 91.5;
    const spineX = branchIdx === 0 ? 22.5 : 77.5;
    const innerX = branchIdx === 0 ? 36.5 : 63.5;
    const branchPassives = cfg.passives[branch.id] || {};
    const outerList = branchPassives.outer || [];
    const innerList = branchPassives.inner || [];
    const outerNotable = branchPassives.outerNotable || null;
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
        y: tierY[i] ?? 70,
      });
      if (prevId) {
        edges.push({ from: prevId, to: nodeId, branchId: branch.id, kind: 'spine' });
      }
    }

    // 4 Outer Wing Minor Passives (connected to T1, T2, T3, T4)
    const outerIds = [];
    for (let i = 0; i < Math.min(4, outerList.length); i++) {
      const p = outerList[i];
      const parentActiveId = activeIds[i];
      if (!p || !parentActiveId) continue;
      outerIds[i] = p.id;
      nodes.push({
        id: p.id,
        kind: 'passive',
        branchId: branch.id,
        branchName: branch.name,
        branchAccent: branch.accent,
        tier: p.tier || (i + 1),
        icon: p.icon,
        name: p.name,
        shortLabel: p.name,
        description: p.summary,
        perRank: p.perRank,
        maxRank: p.maxRank || PASSIVE_MAX_RANK,
        prereqIds: [parentActiveId],
        x: outerX,
        y: outerY[i],
      });
      edges.push({ from: parentActiveId, to: p.id, branchId: branch.id, kind: 'passive' });
    }

    // Outer Wing Branch Notable (at y=50, unlocked once outer[1] is Rank 1+)
    if (outerNotable && outerIds[1]) {
      nodes.push({
        id: outerNotable.id,
        kind: 'notable',
        branchId: branch.id,
        branchName: branch.name,
        branchAccent: branch.accent,
        tier: 3,
        icon: outerNotable.icon,
        name: outerNotable.name,
        shortLabel: outerNotable.name,
        description: outerNotable.summary,
        perRank: outerNotable.perRank,
        maxRank: outerNotable.maxRank || 1,
        prereqIds: [outerIds[1]],
        x: outerX,
        y: 50,
      });
      edges.push({ from: outerIds[1], to: outerNotable.id, branchId: branch.id, kind: 'spine' });
      if (outerIds[2]) {
        edges.push({ from: outerNotable.id, to: outerIds[2], branchId: branch.id, kind: 'hybrid' });
      }
    }

    // 4 Inner Wing Minor Passives (connected to T1, T2, T3, T4)
    const innerIds = [];
    for (let i = 0; i < Math.min(4, innerList.length); i++) {
      const p = innerList[i];
      const parentActiveId = activeIds[i];
      if (!p || !parentActiveId) continue;
      innerIds[i] = p.id;
      nodes.push({
        id: p.id,
        kind: 'passive',
        branchId: branch.id,
        branchName: branch.name,
        branchAccent: branch.accent,
        tier: p.tier || (i + 1),
        icon: p.icon,
        name: p.name,
        shortLabel: p.name,
        description: p.summary,
        perRank: p.perRank,
        maxRank: p.maxRank || PASSIVE_MAX_RANK,
        prereqIds: [parentActiveId],
        x: innerX,
        y: innerY[i],
      });
      edges.push({ from: parentActiveId, to: p.id, branchId: branch.id, kind: 'passive' });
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
        y: 90,
      });
      edges.push({ from: activeIds[3], to: keystone.id, branchId: branch.id, kind: 'keystone' });
    }

    return { activeIds, innerIds, outerIds };
  };

  const resA = addBranch(branchA, 0, skillsA);
  const resB = addBranch(branchB, 1, skillsB);

  // 3 Center Hybrid Bridge Notables (Early 1/1, Core 2/2, Paragon 5/5)
  const hybridList = Array.isArray(cfg.hybrids) ? cfg.hybrids : (cfg.hybrid ? [cfg.hybrid] : []);
  const hybridY = [22, 48, 76];
  const hybridAnchors = [0, 1, 3];

  for (let i = 0; i < hybridList.length; i++) {
    const h = hybridList[i];
    if (!h) continue;
    const anchorIdx = hybridAnchors[i] ?? 1;
    nodes.push({
      id: h.id,
      kind: 'hybrid',
      branchId: 'hybrid',
      branchName: 'Hybrid Bridge',
      branchAccent: cfg.accent,
      tier: h.tier || (i + 2),
      icon: h.icon,
      name: h.name,
      shortLabel: h.name,
      description: h.summary,
      perRank: h.perRank,
      maxRank: h.maxRank || 1,
      prereqIds: [],
      hybridBranchReq: h.branchReq ?? HYBRID_EACH_BRANCH_REQ,
      x: 50,
      y: hybridY[i] ?? 48,
    });
    const fromA = resA.innerIds[anchorIdx] || resA.activeIds[anchorIdx];
    const fromB = resB.innerIds[anchorIdx] || resB.activeIds[anchorIdx];
    if (fromA) edges.push({ from: fromA, to: h.id, branchId: 'hybrid', kind: 'hybrid' });
    if (fromB) edges.push({ from: fromB, to: h.id, branchId: 'hybrid', kind: 'hybrid' });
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
  // Level 1 starts with 3 points; +1 every level and +1 bonus passive point every 2nd level
  return lvl + 2 + Math.floor(lvl / 2);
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
 * Counts points spent within a specific branch (active + passive + notable + keystone).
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
    const passA = tree.nodes.filter((n) => n.kind === 'passive' && n.branchId === bA.id).sort((a, b) => a.tier - b.tier);
    const passB = tree.nodes.filter((n) => n.kind === 'passive' && n.branchId === bB.id).sort((a, b) => a.tier - b.tier);
    const hybridNodes = tree.nodes.filter((n) => n.kind === 'hybrid').sort((a, b) => (a.hybridBranchReq || 0) - (b.hybridBranchReq || 0));

    for (const skId of preset.skills) {
      const node = tree.nodeMap[skId];
      if (!node) continue;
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

    if (activesA[0]) trySpend(activesA[0].id, 1);
    if (activesB[0]) trySpend(activesB[0].id, 1);
    if (activesA[1]) trySpend(activesA[1].id, 1);
    if (activesB[1]) trySpend(activesB[1].id, 1);

    const targetSpend = budget >= 24 ? 18 : budget;
    const spendCap = Math.min(budget, targetSpend);
    const capRemaining = () => Math.max(0, spendCap - getSpentSkillPoints(ranks));

    if (hybridNodes[0] && capRemaining() > 0) trySpend(hybridNodes[0].id, 1);
    if (hybridNodes[1] && capRemaining() > 0) trySpend(hybridNodes[1].id, 1);
    if (passA[0] && capRemaining() > 0) trySpend(passA[0].id, Math.min(2, capRemaining()));
    if (passB[0] && capRemaining() > 0) trySpend(passB[0].id, Math.min(2, capRemaining()));
    if (passA[1] && capRemaining() > 0) trySpend(passA[1].id, Math.min(2, capRemaining()));
    if (passB[1] && capRemaining() > 0) trySpend(passB[1].id, Math.min(2, capRemaining()));
    if (hybridNodes[2] && capRemaining() > 0) trySpend(hybridNodes[2].id, 1);
    for (const skId of preset.skills) {
      if (capRemaining() <= 0) break;
      trySpend(skId, 1);
    }
  } else {
    const branchId = preset.focusBranch;
    const actives = tree.nodes.filter((n) => n.kind === 'active' && n.branchId === branchId).sort((a, b) => a.tier - b.tier);
    const passives = tree.nodes.filter((n) => n.kind === 'passive' && n.branchId === branchId).sort((a, b) => a.tier - b.tier);
    const notable = tree.nodes.find((n) => n.kind === 'notable' && n.branchId === branchId);
    const keystone = tree.nodes.find((n) => n.kind === 'keystone' && n.branchId === branchId);

    for (const a of actives) trySpend(a.id, 1);
    // Unlock outer T2 passive + Branch Notable + early passives + Capstone Keystone
    if (passives[0]) trySpend(passives[0].id, 2);
    if (passives[2]) trySpend(passives[2].id, 1);
    if (notable) trySpend(notable.id, 1);
    if (passives[1]) trySpend(passives[1].id, 1);
    if (keystone) trySpend(keystone.id, 1);

    const targetSpend = budget >= 24 ? 18 : budget;
    const left = () => Math.max(0, targetSpend - getSpentSkillPoints(ranks));
    for (const p of passives) {
      if (left() <= 0) break;
      trySpend(p.id, Math.min(2, left()));
    }
    if (actives[3] && left() > 0) trySpend(actives[3].id, Math.min(2, left()));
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
 * Aggregates all passive, notable, hybrid, and keystone stat bonuses for a class's current ranks.
 */
export function computeSkillTreeBonuses(classId, ranks = {}) {
  const tree = getClassSkillTree(classId);
  const out = {
    maxHpPct: 0,
    atkPct: 0,
    defPct: 0,
    intPct: 0,
    agiPct: 0,
    allDmgPct: 0,
    dmgReductionPct: 0,
    hpRegenPct: 0,
    lifeOnHitAdd: 0,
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
    if (node.kind === 'keystone' || node.kind === 'hybrid' || node.kind === 'notable') {
      out.activeKeystones.push(node.name);
    }
  }

  // Clamp defensive and cooldown/cost stats sensibly
  out.cdrPct = Math.max(0, Math.min(0.45, out.cdrPct));
  out.resourceCostPct = Math.max(-0.45, Math.min(0.30, out.resourceCostPct));
  out.dmgReductionPct = Math.max(0, Math.min(0.30, out.dmgReductionPct));
  out.hpRegenPct = Math.max(0, Math.min(0.08, out.hpRegenPct));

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
    agiPct: ['AGI', true],
    allDmgPct: ['All Damage', true],
    dmgReductionPct: ['Damage Reduction', true],
    hpRegenPct: ['Max HP/sec Regen', true],
    lifeOnHitAdd: ['Life on Hit', false],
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
