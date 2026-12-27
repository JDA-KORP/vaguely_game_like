/**
 * Pure Data Layer: Class & Skill Resource Definitions
 * Zero DOM/browser globals — safe for Node.js, workers, and shard servers.
 */

export const RESOURCE_TYPES = Object.freeze({
  MANA: 'mana',
  RAGE: 'rage',
  MOMENTUM: 'momentum',
  FOCUS: 'focus',
});

export const CLASS_RESOURCES = Object.freeze({
  warrior: Object.freeze({
    type: RESOURCE_TYPES.RAGE,
    label: 'RAGE',
    max: 100,
    start: 25,
    regen: -1.2,
    gainOnHit: 10,
    color: '#ef4444',
  }),
  ranger: Object.freeze({
    type: RESOURCE_TYPES.FOCUS,
    label: 'FOCUS',
    max: 100,
    start: 100,
    regen: 16,
    gainOnHit: 6,
    color: '#22c55e',
  }),
  witch: Object.freeze({
    type: RESOURCE_TYPES.MANA,
    label: 'MANA',
    max: 100,
    start: 100,
    regen: 12,
    gainOnHit: 4,
    color: '#3b82f6',
  }),
  cleric: Object.freeze({
    type: RESOURCE_TYPES.MANA,
    label: 'MANA',
    max: 100,
    start: 100,
    regen: 12,
    gainOnHit: 4,
    color: '#3b82f6',
  }),
  assassin: Object.freeze({
    type: RESOURCE_TYPES.MOMENTUM,
    label: 'MOMENTUM',
    max: 5,
    start: 2,
    regen: 0,
    gainOnHit: 1,
    color: '#f59e0b',
  }),
  necromancer: Object.freeze({
    type: RESOURCE_TYPES.MANA,
    label: 'MANA',
    max: 100,
    start: 100,
    regen: 12,
    gainOnHit: 4,
    color: '#3b82f6',
  }),
  paladin: Object.freeze({
    type: RESOURCE_TYPES.MANA,
    label: 'MANA',
    max: 100,
    start: 100,
    regen: 12,
    gainOnHit: 5,
    color: '#3b82f6',
  }),
});

export const SKILL_RESOURCE_RULES = Object.freeze({
  // Zero-cost Basic Attacks
  warrior_basic: Object.freeze({ cost: 0, costLabel: 'FREE' }),
  paladin_basic: Object.freeze({ cost: 0, costLabel: 'FREE' }),
  assassin_basic: Object.freeze({ cost: 0, costLabel: 'FREE' }),
  cleric_basic: Object.freeze({ cost: 0, costLabel: 'FREE' }),
  ranger_basic: Object.freeze({ cost: 0, costLabel: 'FREE' }),
  witch_basic: Object.freeze({ cost: 0, costLabel: 'FREE' }),
  necromancer_basic: Object.freeze({ cost: 0, costLabel: 'FREE' }),

  // Warrior
  warrior_primary: Object.freeze({ rageGain: 14, costLabel: '+14 RAGE' }),
  warrior_dash: Object.freeze({ cost: 0, rageGainOnHit: 12, costLabel: '+12 RAGE/HIT' }),
  rallying_roar: Object.freeze({ cost: 0, rageGain: 28, costLabel: '+28 RAGE' }),
  iron_bastion: Object.freeze({ cost: 20, costLabel: '20 RAGE' }),
  titans_grasp: Object.freeze({ cost: 18, costLabel: '18 RAGE' }),
  earthshatter: Object.freeze({ cost: 28, costLabel: '28 RAGE' }),
  hatchet_toss: Object.freeze({ cost: 12, costLabel: '12 RAGE' }),
  twisted_strike: Object.freeze({ cost: 20, costLabel: '20 RAGE' }),
  bloodlust: Object.freeze({ cost: 0, rageGain: 20, costLabel: '+20 RAGE' }),
  savage_execute: Object.freeze({ cost: 26, costLabel: '26 RAGE' }),

  // Ranger
  ranger_primary: Object.freeze({ cost: 0, costLabel: 'FREE' }),
  ranger_dash: Object.freeze({ cost: 0 }),
  beast_command: Object.freeze({ cost: 18, costLabel: '18 FOC' }),
  bear_trap: Object.freeze({ cost: 14, costLabel: '14 FOC' }),
  crippling_snare: Object.freeze({ cost: 18, costLabel: '18 FOC' }),
  pack_hunt: Object.freeze({ cost: 26, costLabel: '26 FOC' }),
  split_volley: Object.freeze({ cost: 18, costLabel: '18 FOC' }),
  piercing_snipe: Object.freeze({ cost: 22, costLabel: '22 FOC' }),
  hunting_pace: Object.freeze({ cost: 0, focusGain: 25, costLabel: '+25 FOC' }),
  raining_volley: Object.freeze({ cost: 28, costLabel: '28 FOC' }),

  // Witch
  miasma: Object.freeze({ cost: 16, costLabel: '16 MP' }),
  hex_bolt: Object.freeze({ cost: 14, costLabel: '14 MP' }),
  familiars_pact: Object.freeze({ cost: 0, manaGain: 25, costLabel: '+25 MP' }),
  spiritual_rupture: Object.freeze({ cost: 30, costLabel: '30 MP' }),
  frost_lance: Object.freeze({ cost: 14, costLabel: '14 MP' }),
  conductive_arc: Object.freeze({ cost: 20, costLabel: '20 MP' }),
  ice_burst: Object.freeze({ cost: 22, costLabel: '22 MP' }),
  tempest_surge: Object.freeze({ cost: 28, costLabel: '28 MP' }),

  // Cleric
  cleric_primary: Object.freeze({ cost: 0, costLabel: 'FREE' }),
  radiant_mend: Object.freeze({ cost: 16, costLabel: '16 MP' }),
  divine_blessing: Object.freeze({ cost: 0, manaGain: 22, costLabel: '+22 MP' }),
  consecrated_ground: Object.freeze({ cost: 20, costLabel: '20 MP' }),
  sanctuary_aegis: Object.freeze({ cost: 26, costLabel: '26 MP' }),
  ranged_smite: Object.freeze({ cost: 16, costLabel: '16 MP' }),
  solar_hammer: Object.freeze({ cost: 18, costLabel: '18 MP' }),
  celestial_beam: Object.freeze({ cost: 22, costLabel: '22 MP' }),
  holy_pillars: Object.freeze({ cost: 28, costLabel: '28 MP' }),

  // Assassin
  assassin_primary: Object.freeze({ momentumGain: 1 }),
  assassin_dash: Object.freeze({ momentumGain: 1 }),
  shadow_fang: Object.freeze({ momentumGain: 2, costLabel: '+2 MOM' }),
  smoke_bomb: Object.freeze({ momentumGain: 1, costLabel: '+1 MOM' }),
  blindside: Object.freeze({ momentumGain: 2, costLabel: '+2 MOM' }),
  deadly_strikes: Object.freeze({
    consumeMomentum: true,
    costLabel: 'EMPOWERS',
    empowerAtkPerPoint: 0.20,
    empowerExtraHits: 0.5,
  }),
  viper_kunai: Object.freeze({ momentumGain: 1, costLabel: '+1 MOM' }),
  razor_spray: Object.freeze({
    consumeMomentum: true,
    costLabel: 'EMPOWERS',
    empowerAtkPerPoint: 0.18,
    empowerExtraProjectiles: 1,
  }),
  caltrop_mire: Object.freeze({ momentumGain: 2, costLabel: '+2 MOM' }),
  venom_rupture: Object.freeze({
    consumeMomentum: true,
    costLabel: 'EMPOWERS',
    empowerAtkPerPoint: 0.20,
  }),

  // Necromancer
  wake_the_dead: Object.freeze({ cost: 16, costLabel: '16 MP' }),
  soul_harvest: Object.freeze({ cost: 0, manaGain: 26, costLabel: '+26 MP' }),
  death_command: Object.freeze({ cost: 18, costLabel: '18 MP' }),
  bone_colossus: Object.freeze({ cost: 28, costLabel: '28 MP' }),
  bone_spear: Object.freeze({ cost: 14, costLabel: '14 MP' }),
  ossuary_ward: Object.freeze({ cost: 20, costLabel: '20 MP' }),
  wither_toll: Object.freeze({ cost: 20, costLabel: '20 MP' }),
  marrow_detonation: Object.freeze({ cost: 26, costLabel: '26 MP' }),

  // Paladin
  shield_bash: Object.freeze({ cost: 14, costLabel: '14 MP' }),
  oath_of_light: Object.freeze({ cost: 0, manaGain: 26, costLabel: '+26 MP' }),
  avenging_shield: Object.freeze({ cost: 18, costLabel: '18 MP' }),
  bastion_of_justice: Object.freeze({ cost: 26, costLabel: '26 MP' }),
  radiant_lance: Object.freeze({ cost: 14, costLabel: '14 MP' }),
  judgment_seal: Object.freeze({ cost: 18, costLabel: '18 MP' }),
  blessed_hammers: Object.freeze({ cost: 20, costLabel: '20 MP' }),
  heavenly_verdict: Object.freeze({ cost: 28, costLabel: '28 MP' }),
});

/**
 * Returns the resource configuration for a playable class.
 * @param {string} classId
 */
export function getClassResourceConfig(classId) {
  return CLASS_RESOURCES[classId] || CLASS_RESOURCES.warrior;
}

/**
 * Returns the resource rule for a skill or action ID, or null if none.
 * @param {string} skillId
 */
export function getSkillResourceRule(skillId) {
  return SKILL_RESOURCE_RULES[skillId] || null;
}
