/**
 * Starter Roster, 7-Map Lineage Archetype Catalog, Class Companions,
 * and Starter Equippable Relics/Gear.
 */

import {
  LINEAGE_DB,
  MODIFIER_DB,
  MAX_LINEAGE_STAGES,
  getLineageDef,
  getStageDef,
} from './data/enemyLineages.js';

export { LINEAGE_DB, MODIFIER_DB, MAX_LINEAGE_STAGES, getLineageDef, getStageDef };

export function createStarterEnemies() {
  return [
    {
      id: 'enemy-rabid-imp',
      name: 'Rabid Imp',
      role: 'enemy',
      spriteKey: 'goblin',
      variant: 'base',
      tags: 'fierce rabid bite',
    },
    {
      id: 'enemy-noxious-ooze',
      name: 'Noxious Ooze',
      role: 'enemy',
      spriteKey: 'slime',
      variant: 'base',
      tags: 'big smelly mean poison aura',
    },
    {
      id: 'enemy-iron-bonker',
      name: 'Iron Bonker',
      role: 'enemy',
      spriteKey: 'golem',
      variant: 'pyro',
      tags: 'heavy iron bonk',
    },
    {
      id: 'enemy-frost-wraith',
      name: 'Frost Wraith',
      role: 'enemy',
      spriteKey: 'wraith',
      variant: 'cryo',
      tags: 'fast glass cannon frost shard',
    },
    {
      id: 'enemy-ts-crawler',
      name: 'Goblin Crawler',
      role: 'enemy',
      lineageKey: 'ts_crawler',
      behavior: 'melee',
      spriteKey: 'ts_crawler',
      variant: 'base',
      tags: 'fast rabid goblin crawler',
    },
    {
      id: 'enemy-ts-wolf',
      name: 'Shadow Wolf',
      role: 'enemy',
      lineageKey: 'ts_wolf',
      behavior: 'melee',
      spriteKey: 'ts_wolf',
      variant: 'base',
      tags: 'swift fierce rabid bite',
    },
    {
      id: 'enemy-ts-stalker',
      name: 'Goblin Stalker',
      role: 'enemy',
      lineageKey: 'ts_stalker',
      behavior: 'melee',
      spriteKey: 'ts_stalker',
      variant: 'base',
      tags: 'swift shadow dagger',
    },
    {
      id: 'enemy-ts-cleric',
      name: 'Blight Cleric',
      role: 'enemy',
      lineageKey: 'ts_cleric',
      behavior: 'caster',
      spriteKey: 'ts_cleric',
      variant: 'base',
      tags: 'caster fire bolt cultist',
    },
    {
      id: 'enemy-ts-brute',
      name: 'Ork Brute',
      role: 'enemy',
      lineageKey: 'ts_brute',
      behavior: 'melee',
      spriteKey: 'ts_brute',
      variant: 'base',
      tags: 'heavy cleave iron bonk',
    },
    {
      id: 'enemy-ts-warlord',
      name: 'Ork Warlord',
      role: 'enemy',
      lineageKey: 'ts_warlord',
      behavior: 'melee',
      spriteKey: 'ts_warlord',
      variant: 'base',
      tags: 'heavy armored cleave warlord',
    },
    {
      id: 'enemy-ts-catapult',
      name: 'Goblin Catapult',
      role: 'enemy',
      lineageKey: 'ts_catapult',
      behavior: 'caster',
      spriteKey: 'ts_catapult',
      variant: 'base',
      tags: 'heavy siege stone boulder',
    },
    {
      id: 'enemy-ts-mage',
      name: 'Dark Tower Mage',
      role: 'enemy',
      lineageKey: 'ts_mage',
      behavior: 'caster',
      spriteKey: 'ts_mage',
      variant: 'base',
      tags: 'caster arcane void bolt',
    },
  ];
}

function buildLineageStageDef(lineage, stage) {
  const isBaseStage = stage.stageIndex === 0;
  return {
    id: isBaseStage ? `enemy-${lineage.key}` : `enemy-${lineage.key}-s${stage.stageIndex}`,
    lineageKey: lineage.key,
    stageIndex: stage.stageIndex,
    originMapIndex: lineage.originMapIndex,
    name: stage.name,
    role: lineage.role || 'enemy',
    behavior: lineage.behavior || 'melee',
    spriteKey: stage.spriteKey,
    variant: stage.variant || 'base',
    tags: stage.tags || '',
    baseStats: { ...lineage.baseStats },
    hpMult: stage.hpMult ?? 1,
    atkMult: stage.atkMult ?? 1,
    defMult: stage.defMult ?? 1,
    spdMult: stage.spdMult ?? 1,
    scaleMult: stage.scaleMult ?? 1,
    instantAggro: Boolean(stage.instantAggro),
    isCorrupted: Boolean(stage.isCorrupted),
  };
}

/**
 * Generates zone enemy definitions wired directly to LINEAGE_DB stages
 * (including all 7-map creatures and boss variants, capped at MAX_LINEAGE_STAGES).
 */
export function createZoneEnemies() {
  const list = [];
  for (const lineage of Object.values(LINEAGE_DB)) {
    const stages = lineage.stages.slice(0, MAX_LINEAGE_STAGES);
    for (const stage of stages) {
      list.push(buildLineageStageDef(lineage, stage));
    }
  }
  return list;
}

export function createAllEnemies() {
  return [...createStarterEnemies(), ...createZoneEnemies()];
}

const LEGACY_ENEMY_ALIASES = {
  'enemy-poring': 'enemy-slime',
  'enemy-drops': 'enemy-mint_gel',
  'enemy-marin': 'enemy-slime',
  'enemy-poporing': 'enemy-slime-s2',
  'enemy-angeling': 'enemy-wisp',
  'enemy-hell-scab': 'enemy-hell_scab',
  'enemy-fallen-shaman': 'enemy-priest',
  'enemy-hell-imp': 'enemy-armored_minion',
  'enemy-hell-hound': 'enemy-scavenger-s3',
  'enemy-blood-fiend': 'enemy-scavenger',
  'enemy-doom-knight': 'enemy-doom_knight',
  'enemy-abyssal-fiend': 'enemy-abyssal_mage',
  'enemy-bone-horror': 'enemy-pit_brute',
};

export const ENEMY_CATALOG = Object.fromEntries(
  createAllEnemies().map((def) => [def.id, def])
);

export function getEnemyDefById(id) {
  if (!id) return null;
  if (ENEMY_CATALOG[id]) return ENEMY_CATALOG[id];
  const aliased = LEGACY_ENEMY_ALIASES[id];
  if (aliased && ENEMY_CATALOG[aliased]) return ENEMY_CATALOG[aliased];
  if (LINEAGE_DB[id]) return ENEMY_CATALOG[`enemy-${id}`] || null;
  return null;
}

export const RANGER_PETS = {
  falcon: {
    id: 'pet-falcon',
    petKey: 'falcon',
    name: 'Skycrest Falcon',
    role: 'partner',
    spriteKey: 'pet_falcon',
    variant: 'base',
    tags: 'swift glass cannon',
    hpMult: 0.72,
    atkMult: 1.05,
    critBonus: 0.25,
    speed: 4.8,
    scale: 0.92,
    signatureName: 'Divebomb (Multi-Hit + Stun)',
    stance: 'aggressive',
  },
  wolf: {
    id: 'pet-wolf',
    petKey: 'wolf',
    name: 'Timber Wolf',
    role: 'partner',
    spriteKey: 'pet_wolf',
    variant: 'base',
    tags: 'fierce rabid bite',
    hpMult: 1.0,
    atkMult: 1.32,
    critBonus: 0.12,
    speed: 4.1,
    scale: 1.0,
    signatureName: 'Tear (Shake + Bleed/Slow)',
    stance: 'aggressive',
  },
  bear: {
    id: 'pet-bear',
    petKey: 'bear',
    name: 'Ironpaw Bear',
    role: 'partner',
    spriteKey: 'pet_bear',
    variant: 'base',
    tags: 'stone bastion',
    hpMult: 1.65,
    atkMult: 0.78,
    critBonus: 0.05,
    speed: 3.1,
    scale: 1.18,
    signatureName: 'Roar (Dash + Taunt/DEF Shred)',
    stance: 'guard',
  },
};

export const WITCH_CAT = {
  id: 'pet-black-cat',
  petKey: 'black_cat',
  name: 'Hex Black Cat',
  role: 'partner',
  spriteKey: 'pet_black_cat',
  variant: 'base',
  tags: 'swift shadow step',
  hpMult: 0.9,
  atkMult: 0.95,
  critBonus: 0.15,
  speed: 4.2,
  scale: 0.92,
  signatureName: 'Retaliate Leap (Bleed/Slow/Disorient)',
  stance: 'guard',
};

export const CLERIC_TOME = {
  id: 'pet-tome',
  petKey: 'tome',
  name: 'Sanctum Tome',
  role: 'partner',
  spriteKey: 'pet_tome',
  variant: 'base',
  tags: 'holy shield vitality',
  hpMult: 1.25,
  atkMult: 0.88,
  critBonus: 0.08,
  speed: 3.8,
  scale: 0.95,
  signatureName: 'Emergency: 35% Heal / Bubble / +35% DEF',
  stance: 'guard',
};

export function getCompanionDefForClass(classId, rangerPetKey = 'falcon') {
  if (classId === 'ranger') return RANGER_PETS[rangerPetKey] || RANGER_PETS.falcon;
  if (classId === 'witch') return WITCH_CAT;
  if (classId === 'cleric') return CLERIC_TOME;
  return null;
}

export function createStarterPartner() {
  return RANGER_PETS.falcon;
}

export function createStarterItems() {
  return [
    {
      id: 'item-ember-cleaver',
      name: 'Ember Cleaver',
      role: 'equippable',
      spriteKey: 'relic_blade',
      variant: 'pyro',
      tags: 'flame cleave heavy iron bonk',
      equipped: true,
    },
    {
      id: 'item-frost-focus',
      name: 'Frost Shard Focus',
      role: 'equippable',
      spriteKey: 'relic_orb',
      variant: 'cryo',
      tags: 'frost shard arcane nova',
      equipped: true,
    },
    {
      id: 'item-plague-censer',
      name: 'Plague Censer',
      role: 'equippable',
      spriteKey: 'relic_vial',
      variant: 'base',
      tags: 'poison aura vampiric fang',
      equipped: false,
    },
    {
      id: 'item-zephyr-greaves',
      name: 'Zephyr Greaves',
      role: 'equippable',
      spriteKey: 'relic_boots',
      variant: 'arcane',
      tags: 'fast glass cannon shadow step',
      equipped: false,
    },
  ];
}
