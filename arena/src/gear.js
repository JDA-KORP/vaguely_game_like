/**
 * 7-Slot Character Equipment Architecture, Class Hand Constraints,
 * PoE-Style Rarity Tiers, Tag-Crafted Gear Rolling & Stat Comparison Deltas.
 */

import { resolveTagProfile } from './lexicon.js';
import {
  DURABILITY_CONFIG,
  SALVAGE_TRACKS,
  resolveItemTier,
  resolveItemTrack,
} from './data/economy.js';

export const EQUIP_SLOTS = [
  'Helmet',
  'Chest',
  'Gloves',
  'Boots',
  'Amulet',
  'MainHand',
  'OffHand',
];

export const RARITIES = {
  common: { id: 'common', label: 'Common', color: '#cbd5e1', glow: 'rgba(203, 213, 225, 0.32)', mult: 0.9 },
  magic: { id: 'magic', label: 'Magic', color: '#4cc2ff', glow: 'rgba(76, 194, 255, 0.42)', mult: 1.15 },
  rare: { id: 'rare', label: 'Rare', color: '#f5c542', glow: 'rgba(245, 197, 66, 0.48)', mult: 1.45 },
  scanned: { id: 'scanned', label: 'Scanned', color: '#c084fc', glow: 'rgba(192, 132, 252, 0.52)', mult: 1.5 },
};

/**
 * Class-appropriate weapon & off-hand pairings.
 */
export const CLASS_HAND_RULES = {
  warrior: {
    MainHand: ['1H Sword', '1H Axe'],
    OffHand: ['Shield', '1H Sword', '1H Axe'],
    desc: '1H + Shield / 1H',
  },
  ranger: {
    MainHand: ['Bow'],
    OffHand: ['Quiver'],
    desc: 'Bow + Quiver',
  },
  witch: {
    MainHand: ['Wand', 'Staff'],
    OffHand: ['Focus', 'Grimoire'],
    desc: 'Wand/Staff + Focus/Grimoire',
  },
  necromancer: {
    MainHand: ['Wand', 'Staff'],
    OffHand: ['Focus', 'Grimoire'],
    desc: 'Wand/Staff + Focus/Grimoire',
  },
  cleric: {
    MainHand: ['Mace', 'Scepter'],
    OffHand: ['Shield', 'Relic'],
    desc: 'Mace/Scepter + Shield/Relic',
  },
  assassin: {
    MainHand: ['Dagger'],
    OffHand: ['Dagger'],
    desc: 'Dual Daggers',
  },
  paladin: {
    MainHand: ['1H Sword', 'Mace', 'Spear'],
    OffHand: ['Shield', 'Aegis'],
    desc: 'Sword/Mace/Spear + Shield/Aegis',
  },
};

const SLOT_BASE_STATS = {
  Helmet: { hpBonus: 20, defBonus: 3, atkBonus: 1, intBonus: 3, speedBonus: 0, critBonus: 0, attackSpeedBonus: 0, critDmgBonus: 4, dodgeBonus: 1, rageGainBonus: 0, rageEfficiencyBonus: 3 },
  Chest: { hpBonus: 34, defBonus: 5, atkBonus: 1, intBonus: 2, speedBonus: 0, critBonus: 0, attackSpeedBonus: 0, critDmgBonus: 0, dodgeBonus: 2, rageGainBonus: 2, rageEfficiencyBonus: 2 },
  Gloves: { hpBonus: 10, defBonus: 2, atkBonus: 4, intBonus: 2, speedBonus: 4, critBonus: 3, attackSpeedBonus: 6, critDmgBonus: 8, dodgeBonus: 1, rageGainBonus: 2, rageEfficiencyBonus: 0 },
  Boots: { hpBonus: 12, defBonus: 2, atkBonus: 1, intBonus: 1, speedBonus: 12, critBonus: 1, attackSpeedBonus: 2, critDmgBonus: 0, dodgeBonus: 5, rageGainBonus: 0, rageEfficiencyBonus: 2 },
  Amulet: { hpBonus: 14, defBonus: 1, atkBonus: 4, intBonus: 6, speedBonus: 3, critBonus: 5, attackSpeedBonus: 4, critDmgBonus: 10, dodgeBonus: 2, rageGainBonus: 4, rageEfficiencyBonus: 4 },
  MainHand: { hpBonus: 6, defBonus: 0, atkBonus: 10, intBonus: 7, speedBonus: 2, critBonus: 4, attackSpeedBonus: 6, critDmgBonus: 8, dodgeBonus: 0, rageGainBonus: 5, rageEfficiencyBonus: 0 },
  OffHand: { hpBonus: 16, defBonus: 4, atkBonus: 5, intBonus: 6, speedBonus: 2, critBonus: 3, attackSpeedBonus: 3, critDmgBonus: 4, dodgeBonus: 3, rageGainBonus: 3, rageEfficiencyBonus: 4 },
};

const SUBTYPE_SPRITES = {
  Helmet: 'gear_helmet',
  Chest: 'gear_chest',
  Gloves: 'gear_gloves',
  Boots: 'relic_boots',
  Amulet: 'gear_amulet',
  '1H Sword': 'relic_blade',
  '1H Axe': 'gear_axe',
  Bow: 'gear_bow',
  Quiver: 'gear_quiver',
  Wand: 'gear_wand',
  Staff: 'gear_wand',
  Focus: 'relic_orb',
  Grimoire: 'gear_grimoire',
  Mace: 'gear_mace',
  Scepter: 'gear_mace',
  Spear: 'gear_spear',
  Shield: 'gear_shield',
  Aegis: 'gear_shield',
  Relic: 'relic_vial',
  Dagger: 'gear_dagger',
};

export function getDefaultSubtypeForSlot(slot, classId = 'warrior') {
  if (slot === 'MainHand') return CLASS_HAND_RULES[classId]?.MainHand[0] || '1H Sword';
  if (slot === 'OffHand') return CLASS_HAND_RULES[classId]?.OffHand[0] || 'Shield';
  return slot;
}

export function isItemCompatibleWithClass(item, classId) {
  if (!item) return true;
  if (item.slot !== 'MainHand' && item.slot !== 'OffHand') return true;
  const rules = CLASS_HAND_RULES[classId];
  if (!rules) return true;
  const allowed = rules[item.slot] || [];
  return allowed.includes(item.subtype);
}

/**
 * Builds a complete 7-slot gear item powered by the offline Tag-to-Profile lexicon.
 */
export function buildGearItem({
  id,
  name,
  slot = 'MainHand',
  subtype = null,
  rarity = 'magic',
  spriteKey = null,
  variant = 'base',
  tags = 'fierce rabid bite',
  level = 1,
  tier = null,
  track = null,
  upgradeLevel = 0,
  durability = null,
}) {
  const resolvedSubtype = subtype || getDefaultSubtypeForSlot(slot, 'warrior');
  const resolvedSprite = spriteKey || SUBTYPE_SPRITES[resolvedSubtype] || SUBTYPE_SPRITES[slot] || 'relic_blade';
  const rarityDef = RARITIES[rarity] || RARITIES.common;
  const prof = resolveTagProfile(tags, 'equippable', level, variant);
  const base = SLOT_BASE_STATS[slot] || SLOT_BASE_STATS.MainHand;
  const lvlScale = 1 + (Math.max(1, level) - 1) * 0.22;
  const m = rarityDef.mult;

  const resolvedTier = Number.isInteger(tier)
    ? Math.max(1, Math.min(4, tier))
    : resolveItemTier({ level, rarity });
  const resolvedTrack = track === 'physical' || track === 'arcane'
    ? track
    : resolveItemTrack({
        slot,
        subtype: resolvedSubtype,
        variant,
        spriteKey: resolvedSprite,
        tags,
      });
  const resolvedUpgradeLevel = Math.max(0, Math.min(10, Math.floor(upgradeLevel || 0)));
  const baseDurability =
    DURABILITY_CONFIG.baseMaxDurabilityByRarity[rarity] ??
    DURABILITY_CONFIG.baseMaxDurabilityByRarity.common;
  const maxDurability = baseDurability + DURABILITY_CONFIG.tierDurabilityBonus * (resolvedTier - 1);
  const resolvedDurability = Number.isFinite(durability)
    ? Math.max(0, Math.min(maxDurability, durability))
    : maxDurability;

  const stats = {
    hpBonus: Math.round((base.hpBonus * lvlScale + prof.stats.hpBonus * 0.65) * m),
    atkBonus: Math.round((base.atkBonus * lvlScale + prof.stats.atkBonus * 0.7) * m),
    defBonus: Math.round((base.defBonus * lvlScale + prof.stats.defBonus * 0.7) * m),
    intBonus: Math.round(((base.intBonus || 0) * lvlScale + (prof.stats.intBonus || prof.stats.atkBonus * 0.45)) * m * (resolvedTrack === 'arcane' ? 1.25 : 0.85)),
    speedBonus: Math.round((base.speedBonus + prof.stats.speedBonus * 0.5) * m),
    critBonus: Math.round((base.critBonus + prof.stats.critBonus * 0.6) * m),
    attackSpeedBonus: Math.max(0, Math.round(((base.attackSpeedBonus || 0) + prof.stats.speedBonus * 0.45 + prof.stats.critBonus * 0.25) * m)),
    critDmgBonus: Math.max(0, Math.round(((base.critDmgBonus || 0) + prof.stats.critBonus * 1.1 + prof.stats.atkBonus * 0.35) * m)),
    dodgeBonus: Math.max(0, Math.round(((base.dodgeBonus || 0) + prof.stats.speedBonus * 0.35) * m)),
    rageGainBonus: Math.max(0, Math.round(((base.rageGainBonus || 0) + prof.stats.atkBonus * 0.3) * m)),
    rageEfficiencyBonus: Math.max(0, Math.round(((base.rageEfficiencyBonus || 0) + prof.stats.defBonus * 0.4) * m)),
  };

  return {
    id: id || `gear-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    name,
    slot,
    subtype: resolvedSubtype,
    rarity,
    spriteKey: resolvedSprite,
    variant,
    tags,
    level,
    tier: resolvedTier,
    track: resolvedTrack,
    upgradeLevel: resolvedUpgradeLevel,
    durability: resolvedDurability,
    maxDurability,
    stats,
    traits: prof.traits,
    procs: prof.procs,
    auras: prof.auras,
  };
}

export function createStarterEquipment() {
  return {
    Helmet: buildGearItem({
      id: 'start-helm',
      name: 'Iron Guard Helm',
      slot: 'Helmet',
      subtype: 'Helmet',
      rarity: 'common',
      variant: 'base',
      tags: 'stone bastion',
      level: 1,
    }),
    Chest: buildGearItem({
      id: 'start-chest',
      name: 'Sanctum Brigandine',
      slot: 'Chest',
      subtype: 'Chest',
      rarity: 'magic',
      variant: 'base',
      tags: 'vitality guard',
      level: 1,
    }),
    Gloves: null,
    Boots: buildGearItem({
      id: 'start-boots',
      name: 'Zephyr Striders',
      slot: 'Boots',
      subtype: 'Boots',
      rarity: 'magic',
      variant: 'arcane',
      tags: 'swift wind',
      level: 1,
    }),
    Amulet: null,
    MainHand: buildGearItem({
      id: 'start-sword',
      name: 'Ember Broadsword',
      slot: 'MainHand',
      subtype: '1H Sword',
      rarity: 'rare',
      variant: 'pyro',
      tags: 'flame cleave',
      level: 1,
    }),
    OffHand: buildGearItem({
      id: 'start-shield',
      name: 'Oakwood Buckler',
      slot: 'OffHand',
      subtype: 'Shield',
      rarity: 'common',
      variant: 'base',
      tags: 'shield guard',
      level: 1,
    }),
  };
}

const DROP_TAG_POOL = [
  ['flame cleave', 'pyro', 'Blazing'],
  ['frost shard', 'cryo', 'Glacial'],
  ['poison aura', 'base', 'Venomous'],
  ['fast glass cannon', 'arcane', 'Razor'],
  ['heavy iron bonk', 'base', 'Crushing'],
  ['vampiric fang', 'pyro', 'Sanguine'],
  ['chain lightning', 'cryo', 'Stormforged'],
  ['holy shield', 'base', 'Hallowed'],
];

export const STARTER_CATALOG = [
  // Helmets (4)
  { catalogId: 'cat-helm-iron', name: 'Iron Guard Helm', slot: 'Helmet', subtype: 'Helmet', spriteKey: 'gear_helmet', tags: 'stone bastion', variant: 'base' },
  { catalogId: 'cat-helm-beret', name: 'Feather Beret', slot: 'Helmet', subtype: 'Helmet', spriteKey: 'gear_beret', tags: 'swift wind', variant: 'base' },
  { catalogId: 'cat-helm-crown', name: 'Wizardry Crown', slot: 'Helmet', subtype: 'Helmet', spriteKey: 'gear_crown', tags: 'arcane nova', variant: 'arcane' },
  { catalogId: 'cat-helm-bone', name: 'Bone Diadem', slot: 'Helmet', subtype: 'Helmet', spriteKey: 'gear_helmet', tags: 'frost shard', variant: 'cryo' },
  // Chests (4)
  { catalogId: 'cat-chest-brig', name: 'Sanctum Brigandine', slot: 'Chest', subtype: 'Chest', spriteKey: 'gear_chest', tags: 'vitality guard', variant: 'base' },
  { catalogId: 'cat-chest-mantle', name: 'Forest Mantle', slot: 'Chest', subtype: 'Chest', spriteKey: 'gear_robe', tags: 'swift nature', variant: 'base' },
  { catalogId: 'cat-chest-robe', name: 'Arcane Silk Robe', slot: 'Chest', subtype: 'Chest', spriteKey: 'gear_robe', tags: 'arcane nova', variant: 'arcane' },
  { catalogId: 'cat-chest-shadow', name: 'Shadow Brigandine', slot: 'Chest', subtype: 'Chest', spriteKey: 'gear_chest', tags: 'fast glass cannon', variant: 'base' },
  // Gloves (3)
  { catalogId: 'cat-gloves-steel', name: 'Steel Gauntlets', slot: 'Gloves', subtype: 'Gloves', spriteKey: 'gear_gloves', tags: 'heavy iron bonk', variant: 'base' },
  { catalogId: 'cat-gloves-bracer', name: 'Marksman Bracers', slot: 'Gloves', subtype: 'Gloves', spriteKey: 'gear_gloves', tags: 'swift crit', variant: 'base' },
  { catalogId: 'cat-gloves-wrap', name: 'Silk Spellwraps', slot: 'Gloves', subtype: 'Gloves', spriteKey: 'gear_gloves', tags: 'flame cleave', variant: 'pyro' },
  // Boots (3)
  { catalogId: 'cat-boots-zephyr', name: 'Zephyr Striders', slot: 'Boots', subtype: 'Boots', spriteKey: 'relic_boots', tags: 'swift wind', variant: 'arcane' },
  { catalogId: 'cat-boots-iron', name: 'Iron Greaves', slot: 'Boots', subtype: 'Boots', spriteKey: 'relic_boots', tags: 'stone bastion', variant: 'base' },
  { catalogId: 'cat-boots-shadow', name: 'Shadow Treads', slot: 'Boots', subtype: 'Boots', spriteKey: 'relic_boots', tags: 'shadow step', variant: 'arcane' },
  // Amulets (3)
  { catalogId: 'cat-amulet-ruby', name: 'Crimson Ruby Pendant', slot: 'Amulet', subtype: 'Amulet', spriteKey: 'gear_amulet', tags: 'vampiric fang', variant: 'pyro' },
  { catalogId: 'cat-amulet-sapphire', name: 'Sapphire Tear', slot: 'Amulet', subtype: 'Amulet', spriteKey: 'gear_amulet', tags: 'frost shard', variant: 'cryo' },
  { catalogId: 'cat-amulet-soul', name: 'Soulstone Amulet', slot: 'Amulet', subtype: 'Amulet', spriteKey: 'gear_amulet', tags: 'arcane nova', variant: 'arcane' },
  // MainHand (8)
  { catalogId: 'cat-mh-sword', name: 'Ember Broadsword', slot: 'MainHand', subtype: '1H Sword', spriteKey: 'relic_blade', tags: 'flame cleave', variant: 'pyro' },
  { catalogId: 'cat-mh-axe', name: 'Viking Handaxe', slot: 'MainHand', subtype: '1H Axe', spriteKey: 'gear_axe', tags: 'heavy iron bonk', variant: 'base' },
  { catalogId: 'cat-mh-bow', name: 'Hunter Longbow', slot: 'MainHand', subtype: 'Bow', spriteKey: 'gear_bow', tags: 'swift crit', variant: 'base' },
  { catalogId: 'cat-mh-wand', name: 'Oakwood Wand', slot: 'MainHand', subtype: 'Wand', spriteKey: 'gear_wand', tags: 'chain lightning', variant: 'cryo' },
  { catalogId: 'cat-mh-staff', name: 'Eldritch Staff', slot: 'MainHand', subtype: 'Staff', spriteKey: 'gear_staff', tags: 'arcane nova', variant: 'arcane' },
  { catalogId: 'cat-mh-mace', name: 'Dawn Sunmace', slot: 'MainHand', subtype: 'Mace', spriteKey: 'gear_mace', tags: 'holy shield', variant: 'pyro' },
  { catalogId: 'cat-mh-scepter', name: 'Holy Scepter', slot: 'MainHand', subtype: 'Scepter', spriteKey: 'gear_mace', tags: 'holy shield', variant: 'base' },
  { catalogId: 'cat-mh-spear', name: 'Templar Spear', slot: 'MainHand', subtype: 'Spear', spriteKey: 'gear_spear', tags: 'holy shield', variant: 'base' },
  { catalogId: 'cat-mh-katar', name: 'Venom Katar', slot: 'MainHand', subtype: 'Dagger', spriteKey: 'gear_dagger', tags: 'poison aura', variant: 'base' },
  // OffHand (8)
  { catalogId: 'cat-oh-buckler', name: 'Oakwood Buckler', slot: 'OffHand', subtype: 'Shield', spriteKey: 'gear_shield', tags: 'shield guard', variant: 'base' },
  { catalogId: 'cat-oh-aegis', name: 'Valkyrie Aegis', slot: 'OffHand', subtype: 'Aegis', spriteKey: 'gear_shield', tags: 'holy shield', variant: 'cryo' },
  { catalogId: 'cat-oh-quiver', name: 'Emerald Quiver', slot: 'OffHand', subtype: 'Quiver', spriteKey: 'gear_quiver', tags: 'swift wind', variant: 'base' },
  { catalogId: 'cat-oh-quiver-pyro', name: 'Emberflame Quiver', slot: 'OffHand', subtype: 'Quiver', spriteKey: 'gear_quiver', tags: 'flame cleave', variant: 'pyro' },
  { catalogId: 'cat-oh-quiver-cryo', name: 'Frostbite Quiver', slot: 'OffHand', subtype: 'Quiver', spriteKey: 'gear_quiver', tags: 'frost shard', variant: 'cryo' },
  { catalogId: 'cat-oh-quiver-venom', name: 'Viperfang Quiver', slot: 'OffHand', subtype: 'Quiver', spriteKey: 'gear_quiver', tags: 'poison aura', variant: 'venom' },
  { catalogId: 'cat-oh-quiver-arcane', name: 'Astral Quiver', slot: 'OffHand', subtype: 'Quiver', spriteKey: 'gear_quiver', tags: 'arcane nova', variant: 'arcane' },
  { catalogId: 'cat-oh-quiver-holy', name: 'Sunfeather Quiver', slot: 'OffHand', subtype: 'Quiver', spriteKey: 'gear_quiver', tags: 'holy shield', variant: 'holy' },
  { catalogId: 'cat-oh-focus', name: 'Astral Focus', slot: 'OffHand', subtype: 'Focus', spriteKey: 'relic_orb', tags: 'frost shard', variant: 'cryo' },
  { catalogId: 'cat-oh-grimoire', name: 'Necro Grimoire', slot: 'OffHand', subtype: 'Grimoire', spriteKey: 'gear_grimoire', tags: 'poison aura', variant: 'arcane' },
  { catalogId: 'cat-oh-relic', name: 'Sanctum Relic', slot: 'OffHand', subtype: 'Relic', spriteKey: 'relic_vial', tags: 'vitality bloom', variant: 'base' },
  { catalogId: 'cat-oh-fang', name: 'Nightshade Fang', slot: 'OffHand', subtype: 'Dagger', spriteKey: 'gear_dagger', tags: 'fierce rabid bite', variant: 'arcane' },
];

export const STACKABLE_ITEMS = [
  { catalogId: 'cons-red-pot', name: 'Red Potion', slot: 'Consumable', subtype: 'Potion', spriteKey: 'item_red_potion', rarity: 'common', variant: 'base', tags: 'heal 45% hp', stackable: true, count: 1, effect: 'heal_hp', tier: 1, value: 10, durability: 0, maxDurability: 0 },
  { catalogId: 'cons-blue-elixir', name: 'Blue Elixir', slot: 'Consumable', subtype: 'Elixir', spriteKey: 'item_blue_elixir', rarity: 'magic', variant: 'base', tags: 'reset cooldowns + haste', stackable: true, count: 1, effect: 'refresh_cds', tier: 1, value: 22, durability: 0, maxDurability: 0 },
  { ...SALVAGE_TRACKS.physical[0], count: 1, variant: 'base', tags: 'physical forge material' },
  { ...SALVAGE_TRACKS.arcane[0], count: 1, variant: 'arcane', tags: 'arcane forge material' },
];

const CLASS_STARTER_HAND_CATALOG = {
  warrior: { MainHand: 'cat-mh-sword', OffHand: 'cat-oh-buckler' },
  paladin: { MainHand: 'cat-mh-spear', OffHand: 'cat-oh-aegis' },
  cleric: { MainHand: 'cat-mh-mace', OffHand: 'cat-oh-relic' },
  witch: { MainHand: 'cat-mh-staff', OffHand: 'cat-oh-focus' },
  ranger: { MainHand: 'cat-mh-bow', OffHand: 'cat-oh-quiver' },
  assassin: { MainHand: 'cat-mh-katar', OffHand: 'cat-oh-fang' },
  necromancer: { MainHand: 'cat-mh-wand', OffHand: 'cat-oh-grimoire' },
};

export function createClassStarterHandItem(classId, slot, level = 1) {
  const catId = CLASS_STARTER_HAND_CATALOG[classId]?.[slot];
  const tpl = STARTER_CATALOG.find((it) => it.catalogId === catId) ||
    STARTER_CATALOG.find((it) => it.slot === slot && isItemCompatibleWithClass(it, classId));
  if (!tpl) return null;
  return buildGearItem({
    ...tpl,
    id: `starter-${classId}-${slot.toLowerCase()}`,
    rarity: slot === 'MainHand' ? 'magic' : 'common',
    level: Math.max(1, level),
  });
}

export function createStarterBag() {
  const byCat = (cid) => STARTER_CATALOG.find((it) => it.catalogId === cid);
  return [
    { ...STACKABLE_ITEMS[0], id: 'bag-red-pot', count: 3, stats: { hpBonus: 0, atkBonus: 0, defBonus: 0, speedBonus: 0, critBonus: 0 }, procs: [] },
    { ...STACKABLE_ITEMS[1], id: 'bag-blue-elix', count: 2, stats: { hpBonus: 0, atkBonus: 0, defBonus: 0, speedBonus: 0, critBonus: 0 }, procs: [] },
    { ...SALVAGE_TRACKS.physical[0], id: 'bag-phys-t1', count: 3, stats: { hpBonus: 0, atkBonus: 0, defBonus: 0, speedBonus: 0, critBonus: 0 }, procs: [] },
    { ...SALVAGE_TRACKS.arcane[0], id: 'bag-arc-t1', count: 2, stats: { hpBonus: 0, atkBonus: 0, defBonus: 0, speedBonus: 0, critBonus: 0 }, procs: [] },
    buildGearItem({ ...byCat('cat-helm-beret'), rarity: 'magic', level: 1, tier: 1 }),
    buildGearItem({ ...byCat('cat-helm-crown'), rarity: 'magic', level: 1, tier: 1 }),
    buildGearItem({ ...byCat('cat-helm-bone'), rarity: 'magic', level: 1, tier: 1 }),
    buildGearItem({ ...byCat('cat-chest-mantle'), rarity: 'magic', level: 1, tier: 1 }),
    buildGearItem({ ...byCat('cat-chest-robe'), rarity: 'magic', level: 1, tier: 1 }),
    buildGearItem({ ...byCat('cat-chest-shadow'), rarity: 'magic', level: 1, tier: 1 }),
    buildGearItem({ ...byCat('cat-gloves-steel'), rarity: 'magic', level: 1, tier: 1 }),
    buildGearItem({ ...byCat('cat-amulet-ruby'), rarity: 'magic', level: 1, tier: 1 }),
    buildGearItem({ ...byCat('cat-mh-axe'), rarity: 'magic', level: 1, tier: 1 }),
    buildGearItem({ ...byCat('cat-oh-quiver-pyro'), rarity: 'magic', level: 1, tier: 1 }),
    buildGearItem({ ...byCat('cat-oh-quiver-cryo'), rarity: 'magic', level: 1, tier: 1 }),
  ];
}

export function mergeOrAddBagItem(bag, item) {
  if (item.stackable) {
    const existing = bag.find((b) => b.stackable && b.catalogId === item.catalogId);
    if (existing) {
      existing.count = (existing.count || 1) + (item.count || 1);
      return existing;
    }
  }
  bag.unshift(item);
  return item;
}

export function generateRandomDrop(level = 1, classId = 'warrior', forceRarity = null, scannedTemplates = [], zoneMapIndex = null) {
  // 22% chance on normal enemy kills to drop a stackable consumable/material
  if (!forceRarity && Math.random() < 0.22) {
    const dropTier = resolveItemTier({ zoneMapIndex, level });
    const stackPool = [
      STACKABLE_ITEMS[0],
      STACKABLE_ITEMS[1],
      { ...SALVAGE_TRACKS.physical[dropTier - 1], count: 1, variant: 'base', tags: 'physical forge material' },
      { ...SALVAGE_TRACKS.arcane[dropTier - 1], count: 1, variant: 'arcane', tags: 'arcane forge material' },
    ];
    const pick = stackPool[Math.floor(Math.random() * stackPool.length)];
    return {
      ...pick,
      id: `drop-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      count: 1,
      level,
      tier: pick.slot === 'Material' ? dropTier : (pick.tier || 1),
      durability: 0,
      maxDurability: 0,
      stats: { hpBonus: 0, atkBonus: 0, defBonus: 0, speedBonus: 0, critBonus: 0 },
      procs: [],
    };
  }

  const roll = Math.random();
  let rarity = forceRarity;
  if (!rarity) {
    if (scannedTemplates.length > 0 && roll < 0.18) rarity = 'scanned';
    else if (roll < 0.45) rarity = 'common';
    else if (roll < 0.82) rarity = 'magic';
    else rarity = 'rare';
  }

  const tier = resolveItemTier({ zoneMapIndex, level, rarity });

  if (rarity === 'scanned' && scannedTemplates.length > 0) {
    const tpl = scannedTemplates[Math.floor(Math.random() * scannedTemplates.length)];
    return buildGearItem({
      name: tpl.name,
      slot: tpl.slot,
      subtype: tpl.subtype,
      rarity: 'scanned',
      spriteKey: tpl.spriteKey,
      variant: tpl.variant,
      tags: tpl.tags,
      level,
      tier,
    });
  }

  // Pick from concrete 32-item starter catalog, biasing hand items 65% toward current class
  let pool = STARTER_CATALOG;
  if (Math.random() < 0.65 && CLASS_HAND_RULES[classId]) {
    pool = STARTER_CATALOG.filter((it) => isItemCompatibleWithClass(it, classId));
  }
  const tpl = pool[Math.floor(Math.random() * pool.length)];
  const [extraTags, extraVar, prefix] = DROP_TAG_POOL[Math.floor(Math.random() * DROP_TAG_POOL.length)];
  const itemName = rarity === 'common' ? tpl.name : `${prefix} ${tpl.name}`;
  return buildGearItem({
    name: itemName,
    slot: tpl.slot,
    subtype: tpl.subtype,
    rarity,
    spriteKey: tpl.spriteKey,
    variant: rarity === 'common' ? tpl.variant : extraVar,
    tags: rarity === 'common' ? tpl.tags : `${tpl.tags} ${extraTags}`,
    level,
    tier,
  });
}

/**
 * Computes green/red stat deltas comparing a candidate item against the
 * currently equipped item in the same slot.
 */
export function computeStatDeltas(candidate, equipped) {
  const cur = equipped?.stats || {};
  const cand = candidate.stats || {};
  return [
    { key: 'ATK', val: cand.atkBonus || 0, delta: (cand.atkBonus || 0) - (cur.atkBonus || 0), suffix: '' },
    { key: 'INT', val: cand.intBonus || 0, delta: (cand.intBonus || 0) - (cur.intBonus || 0), suffix: '' },
    { key: 'HP', val: cand.hpBonus || 0, delta: (cand.hpBonus || 0) - (cur.hpBonus || 0), suffix: '' },
    { key: 'DEF', val: cand.defBonus || 0, delta: (cand.defBonus || 0) - (cur.defBonus || 0), suffix: '' },
    { key: 'SPD', val: cand.speedBonus || 0, delta: (cand.speedBonus || 0) - (cur.speedBonus || 0), suffix: '%' },
    { key: 'ATK SPD', val: cand.attackSpeedBonus || 0, delta: (cand.attackSpeedBonus || 0) - (cur.attackSpeedBonus || 0), suffix: '%' },
    { key: 'CRIT', val: cand.critBonus || 0, delta: (cand.critBonus || 0) - (cur.critBonus || 0), suffix: '%' },
    { key: 'CRIT DMG', val: cand.critDmgBonus || 0, delta: (cand.critDmgBonus || 0) - (cur.critDmgBonus || 0), suffix: '%' },
    { key: 'DODGE', val: cand.dodgeBonus || 0, delta: (cand.dodgeBonus || 0) - (cur.dodgeBonus || 0), suffix: '%' },
    { key: 'RAGE+', val: cand.rageGainBonus || 0, delta: (cand.rageGainBonus || 0) - (cur.rageGainBonus || 0), suffix: '%' },
    { key: 'RAGE EFF', val: cand.rageEfficiencyBonus || 0, delta: (cand.rageEfficiencyBonus || 0) - (cur.rageEfficiencyBonus || 0), suffix: '%' },
  ].filter((d) => d.val !== 0 || d.delta !== 0);
}
