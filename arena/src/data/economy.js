/**
 * Economy, Durability, Salvage & Upgrade Pure Data Catalog
 * Zero DOM/browser/Canvas globals — safe for Node.js, workers, and shard servers.
 */

export const DURABILITY_STATES = Object.freeze({
  intact: Object.freeze({
    id: 'intact',
    label: 'Intact',
    minRatio: 0.70,
    maxRatio: 1.00,
    statMult: 1.0,
    color: '#4ade80',
  }),
  worn: Object.freeze({
    id: 'worn',
    label: 'Worn',
    minRatio: 0.35,
    maxRatio: 0.6999,
    statMult: 1.0,
    color: '#facc15',
  }),
  damaged: Object.freeze({
    id: 'damaged',
    label: 'Damaged',
    minRatio: 0.01,
    maxRatio: 0.3499,
    statMult: 0.85,
    color: '#fb923c',
  }),
  broken: Object.freeze({
    id: 'broken',
    label: 'Broken',
    minRatio: 0.00,
    maxRatio: 0.00,
    statMult: 0.0,
    color: '#ef4444',
  }),
});

export const DURABILITY_CONFIG = Object.freeze({
  baseMaxDurabilityByRarity: Object.freeze({
    common: 60,
    magic: 80,
    rare: 100,
    scanned: 110,
    set: 120,
    unique: 130,
    mythic: 150,
  }),
  tierDurabilityBonus: 10,
  wearRates: Object.freeze({
    onPlayerHitWeapon: 0.000065,
    onPlayerDamagedArmor: 0.000085,
    onSkillCast: 0.000035,
  }),
  repairCostPerPointByTier: Object.freeze({
    1: 1,
    2: 2,
    3: 4,
    4: 7,
  }),
});

export const SALVAGE_TRACKS = Object.freeze({
  physical: Object.freeze([
    Object.freeze({
      id: 'mat_phys_t1',
      catalogId: 'mat_phys_t1',
      track: 'physical',
      tier: 1,
      name: 'Iron Scrap',
      iconKey: 'mat_phys_t1',
      spriteKey: 'mat_phys_t1',
      value: 6,
      slot: 'Material',
      subtype: 'Crafting',
      rarity: 'common',
      stackable: true,
      durability: 0,
      maxDurability: 0,
    }),
    Object.freeze({
      id: 'mat_phys_t2',
      catalogId: 'mat_phys_t2',
      track: 'physical',
      tier: 2,
      name: 'Tempered Ingot',
      iconKey: 'mat_phys_t2',
      spriteKey: 'mat_phys_t2',
      value: 14,
      slot: 'Material',
      subtype: 'Crafting',
      rarity: 'magic',
      stackable: true,
      durability: 0,
      maxDurability: 0,
    }),
    Object.freeze({
      id: 'mat_phys_t3',
      catalogId: 'mat_phys_t3',
      track: 'physical',
      tier: 3,
      name: 'Mithril Billet',
      iconKey: 'mat_phys_t3',
      spriteKey: 'mat_phys_t3',
      value: 30,
      slot: 'Material',
      subtype: 'Crafting',
      rarity: 'rare',
      stackable: true,
      durability: 0,
      maxDurability: 0,
    }),
    Object.freeze({
      id: 'mat_phys_t4',
      catalogId: 'mat_phys_t4',
      track: 'physical',
      tier: 4,
      name: 'Adamantite Core',
      iconKey: 'mat_phys_t4',
      spriteKey: 'mat_phys_t4',
      value: 65,
      slot: 'Material',
      subtype: 'Crafting',
      rarity: 'scanned',
      stackable: true,
      durability: 0,
      maxDurability: 0,
    }),
  ]),
  arcane: Object.freeze([
    Object.freeze({
      id: 'mat_arc_t1',
      catalogId: 'mat_arc_t1',
      track: 'arcane',
      tier: 1,
      name: 'Ashwood Splinter',
      iconKey: 'mat_arc_t1',
      spriteKey: 'mat_arc_t1',
      value: 6,
      slot: 'Material',
      subtype: 'Crafting',
      rarity: 'common',
      stackable: true,
      durability: 0,
      maxDurability: 0,
    }),
    Object.freeze({
      id: 'mat_arc_t2',
      catalogId: 'mat_arc_t2',
      track: 'arcane',
      tier: 2,
      name: 'Runic Reagent',
      iconKey: 'mat_arc_t2',
      spriteKey: 'mat_arc_t2',
      value: 14,
      slot: 'Material',
      subtype: 'Crafting',
      rarity: 'magic',
      stackable: true,
      durability: 0,
      maxDurability: 0,
    }),
    Object.freeze({
      id: 'mat_arc_t3',
      catalogId: 'mat_arc_t3',
      track: 'arcane',
      tier: 3,
      name: 'Astral Essence',
      iconKey: 'mat_arc_t3',
      spriteKey: 'mat_arc_t3',
      value: 30,
      slot: 'Material',
      subtype: 'Crafting',
      rarity: 'rare',
      stackable: true,
      durability: 0,
      maxDurability: 0,
    }),
    Object.freeze({
      id: 'mat_arc_t4',
      catalogId: 'mat_arc_t4',
      track: 'arcane',
      tier: 4,
      name: 'Voidheart Crystal',
      iconKey: 'mat_arc_t4',
      spriteKey: 'mat_arc_t4',
      value: 65,
      slot: 'Material',
      subtype: 'Crafting',
      rarity: 'scanned',
      stackable: true,
      durability: 0,
      maxDurability: 0,
    }),
  ]),
});

export const SALVAGE_YIELD_BY_RARITY = Object.freeze({
  common: Object.freeze([1, 1]),
  magic: Object.freeze([1, 2]),
  rare: Object.freeze([2, 3]),
  scanned: Object.freeze([2, 4]),
  set: Object.freeze([3, 5]),
  unique: Object.freeze([3, 5]),
  mythic: Object.freeze([4, 6]),
});

const ARCANE_SUBTYPES = new Set([
  'Wand',
  'Staff',
  'Focus',
  'Grimoire',
  'Scepter',
  'Relic',
]);

const PHYSICAL_SUBTYPES = new Set([
  '1H Sword',
  '1H Axe',
  'Bow',
  'Quiver',
  'Mace',
  'Spear',
  'Dagger',
  'Shield',
  'Aegis',
]);

const ARCANE_VARIANTS = new Set(['arcane', 'cryo', 'pyro']);
const ARCANE_SPRITES = new Set(['gear_robe', 'gear_crown']);
const ARCANE_TAG_RE = /\b(arcane|nova|frost|mana|spell|witch|necromancer|cleric)\b/i;

/**
 * Resolves an item's crafting/salvage track ('physical' | 'arcane').
 * @param {object} item
 * @returns {'physical'|'arcane'}
 */
export function resolveItemTrack(item) {
  if (!item || typeof item !== 'object') return 'physical';

  const subtype = item.subtype;
  if (ARCANE_SUBTYPES.has(subtype)) return 'arcane';
  if (PHYSICAL_SUBTYPES.has(subtype)) return 'physical';

  if (ARCANE_VARIANTS.has(item.variant)) return 'arcane';
  if (ARCANE_SPRITES.has(item.spriteKey)) return 'arcane';

  const tagStr = [item.tags, item.classTags]
    .flat()
    .filter(Boolean)
    .join(' ');
  if (tagStr && ARCANE_TAG_RE.test(tagStr)) return 'arcane';

  return 'physical';
}

/**
 * Derives item tier (1..4) from zoneMapIndex or player/drop level and rarity.
 * @param {{ zoneMapIndex?: number|null, level?: number|null, rarity?: string|null }} [opts]
 * @returns {1|2|3|4}
 */
export function resolveItemTier({ zoneMapIndex = null, level = 1, rarity = null } = {}) {
  let tier = 1;
  let inTransition = false;

  if (Number.isFinite(zoneMapIndex)) {
    const idx = Math.floor(zoneMapIndex);
    if (idx <= 2) {
      tier = 1;
      inTransition = idx === 2;
    } else if (idx <= 4) {
      tier = 2;
      inTransition = idx === 4;
    } else if (idx <= 6) {
      tier = 3;
      inTransition = idx === 6;
    } else {
      tier = 4;
    }
  } else {
    const lvl = Math.max(1, Math.floor(Number(level) || 1));
    if (lvl <= 3) {
      tier = 1;
      inTransition = lvl === 3;
    } else if (lvl <= 6) {
      tier = 2;
      inTransition = lvl === 6;
    } else if (lvl <= 10) {
      tier = 3;
      inTransition = lvl === 10;
    } else {
      tier = 4;
    }
  }

  if (inTransition && (rarity === 'rare' || rarity === 'scanned' || rarity === 'unique')) {
    tier += 1;
  }

  return Math.max(1, Math.min(4, tier));
}

export const UPGRADE_CURVE = Object.freeze([
  Object.freeze({ level: 1,  successRate: 1.00, goldCost: 25,  matCost: 1, statMult: 1.08 }),
  Object.freeze({ level: 2,  successRate: 0.95, goldCost: 45,  matCost: 1, statMult: 1.16 }),
  Object.freeze({ level: 3,  successRate: 0.85, goldCost: 75,  matCost: 2, statMult: 1.25 }),
  Object.freeze({ level: 4,  successRate: 0.72, goldCost: 115, matCost: 2, statMult: 1.35 }),
  Object.freeze({ level: 5,  successRate: 0.58, goldCost: 170, matCost: 3, statMult: 1.46 }),
  Object.freeze({ level: 6,  successRate: 0.45, goldCost: 240, matCost: 3, statMult: 1.58 }),
  Object.freeze({ level: 7,  successRate: 0.33, goldCost: 330, matCost: 4, statMult: 1.72 }),
  Object.freeze({ level: 8,  successRate: 0.22, goldCost: 450, matCost: 5, statMult: 1.88 }),
  Object.freeze({ level: 9,  successRate: 0.14, goldCost: 600, matCost: 6, statMult: 2.06 }),
  Object.freeze({ level: 10, successRate: 0.08, goldCost: 800, matCost: 8, statMult: 2.28 }),
]);

export const CONSUMABLE_CATALOG = Object.freeze([
  Object.freeze({
    catalogId: 'cons-red-pot',
    name: 'Red Potion',
    slot: 'Consumable',
    subtype: 'Potion',
    spriteKey: 'item_red_potion',
    rarity: 'common',
    variant: 'base',
    tags: 'heal 45% hp',
    effect: 'heal_hp',
    price: 25,
    value: 10,
    minTier: 1,
    stackable: true,
    durability: 0,
    maxDurability: 0,
  }),
  Object.freeze({
    catalogId: 'cons-greater-pot',
    name: 'Crimson Draught',
    slot: 'Consumable',
    subtype: 'Potion',
    spriteKey: 'item_red_potion',
    rarity: 'magic',
    variant: 'pyro',
    tags: 'heal 75% hp',
    effect: 'heal_hp_large',
    price: 65,
    value: 26,
    minTier: 2,
    stackable: true,
    durability: 0,
    maxDurability: 0,
  }),
  Object.freeze({
    catalogId: 'cons-blue-elixir',
    name: 'Blue Elixir',
    slot: 'Consumable',
    subtype: 'Elixir',
    spriteKey: 'item_blue_elixir',
    rarity: 'magic',
    variant: 'base',
    tags: 'reset cooldowns + haste',
    effect: 'refresh_cds',
    price: 55,
    value: 22,
    minTier: 1,
    stackable: true,
    durability: 0,
    maxDurability: 0,
  }),
  Object.freeze({
    catalogId: 'cons-town-scroll',
    name: 'Waystone Scroll',
    slot: 'Consumable',
    subtype: 'Scroll',
    spriteKey: 'item_scroll',
    rarity: 'common',
    variant: 'arcane',
    tags: 'return to camp hub',
    effect: 'return_hub',
    price: 40,
    value: 16,
    minTier: 1,
    stackable: true,
    durability: 0,
    maxDurability: 0,
  }),
]);

const MERCHANT_GEAR_STOCK_TEMPLATES = Object.freeze([
  Object.freeze({ catalogId: 'merch-helm-iron',     name: 'Iron Guard Helm',      slot: 'Helmet',   subtype: 'Helmet',   spriteKey: 'gear_helmet',   tags: 'stone bastion',    variant: 'base',   rarity: 'common' }),
  Object.freeze({ catalogId: 'merch-helm-crown',    name: 'Wizardry Crown',       slot: 'Helmet',   subtype: 'Helmet',   spriteKey: 'gear_crown',    tags: 'arcane nova',      variant: 'arcane', rarity: 'magic' }),
  Object.freeze({ catalogId: 'merch-chest-brig',    name: 'Sanctum Brigandine',   slot: 'Chest',    subtype: 'Chest',    spriteKey: 'gear_chest',    tags: 'vitality guard',   variant: 'base',   rarity: 'common' }),
  Object.freeze({ catalogId: 'merch-chest-robe',    name: 'Arcane Silk Robe',     slot: 'Chest',    subtype: 'Chest',    spriteKey: 'gear_robe',     tags: 'arcane nova',      variant: 'arcane', rarity: 'magic' }),
  Object.freeze({ catalogId: 'merch-gloves-steel',  name: 'Steel Gauntlets',      slot: 'Gloves',   subtype: 'Gloves',   spriteKey: 'gear_gloves',   tags: 'heavy iron bonk',  variant: 'base',   rarity: 'common' }),
  Object.freeze({ catalogId: 'merch-boots-zephyr',  name: 'Zephyr Striders',      slot: 'Boots',    subtype: 'Boots',    spriteKey: 'relic_boots',   tags: 'swift wind',       variant: 'arcane', rarity: 'magic' }),
  Object.freeze({ catalogId: 'merch-amulet-ruby',   name: 'Crimson Ruby Pendant', slot: 'Amulet',   subtype: 'Amulet',   spriteKey: 'gear_amulet',   tags: 'vampiric fang',    variant: 'pyro',   rarity: 'magic' }),
  Object.freeze({ catalogId: 'merch-mh-sword',      name: 'Tempered Broadsword',  slot: 'MainHand', subtype: '1H Sword', spriteKey: 'relic_blade',   tags: 'flame cleave',     variant: 'pyro',   rarity: 'magic',   classes: Object.freeze(['warrior', 'paladin']) }),
  Object.freeze({ catalogId: 'merch-mh-bow',        name: 'Hunter Longbow',       slot: 'MainHand', subtype: 'Bow',      spriteKey: 'gear_bow',      tags: 'swift crit',       variant: 'base',   rarity: 'magic',   classes: Object.freeze(['ranger']) }),
  Object.freeze({ catalogId: 'merch-mh-wand',       name: 'Runed Oak Wand',       slot: 'MainHand', subtype: 'Wand',     spriteKey: 'gear_wand',     tags: 'chain lightning',  variant: 'cryo',   rarity: 'magic',   classes: Object.freeze(['witch', 'necromancer']) }),
  Object.freeze({ catalogId: 'merch-mh-mace',       name: 'Dawn Sunmace',         slot: 'MainHand', subtype: 'Mace',     spriteKey: 'gear_mace',     tags: 'holy shield',      variant: 'pyro',   rarity: 'magic',   classes: Object.freeze(['cleric', 'paladin']) }),
  Object.freeze({ catalogId: 'merch-mh-dagger',     name: 'Venom Katar',          slot: 'MainHand', subtype: 'Dagger',   spriteKey: 'gear_dagger',   tags: 'poison aura',      variant: 'base',   rarity: 'magic',   classes: Object.freeze(['assassin']) }),
  Object.freeze({ catalogId: 'merch-oh-buckler',    name: 'Oakwood Buckler',      slot: 'OffHand',  subtype: 'Shield',   spriteKey: 'gear_shield',   tags: 'shield guard',     variant: 'base',   rarity: 'common',  classes: Object.freeze(['warrior', 'cleric', 'paladin']) }),
  Object.freeze({ catalogId: 'merch-oh-quiver',     name: 'Emerald Quiver',       slot: 'OffHand',  subtype: 'Quiver',   spriteKey: 'gear_quiver',   tags: 'swift wind',       variant: 'base',   rarity: 'common',  classes: Object.freeze(['ranger']) }),
  Object.freeze({ catalogId: 'merch-oh-focus',      name: 'Astral Focus',         slot: 'OffHand',  subtype: 'Focus',    spriteKey: 'relic_orb',     tags: 'frost shard',      variant: 'cryo',   rarity: 'magic',   classes: Object.freeze(['witch', 'necromancer']) }),
  Object.freeze({ catalogId: 'merch-oh-fang',       name: 'Nightshade Fang',      slot: 'OffHand',  subtype: 'Dagger',   spriteKey: 'gear_dagger',   tags: 'fierce rabid bite',variant: 'arcane', rarity: 'magic',   classes: Object.freeze(['assassin']) }),
]);

const TIER_PRICE_MULT = Object.freeze({ 1: 1, 2: 2.1, 3: 4.0, 4: 7.2 });
const RARITY_PRICE_MULT = Object.freeze({ common: 1.0, magic: 1.45, rare: 2.2, scanned: 2.5, set: 3.2, unique: 3.6, mythic: 4.5 });
const TIER_BASE_LEVEL = Object.freeze({ 1: 1, 2: 4, 3: 7, 4: 11 });

/**
 * Returns deterministic zone-tier-aware merchant stock for equipment or consumable merchants.
 * @param {string} roleId
 * @param {number} [zoneTier=1]
 * @param {string} [classId='warrior']
 * @returns {Array<{ catalogId: string, kind: 'gear'|'consumable', price: number, tier: number, template: object }>}
 */
export function getMerchantStock(roleId, zoneTier = 1, classId = 'warrior') {
  const tier = Math.max(1, Math.min(4, Math.floor(Number(zoneTier) || 1)));

  if (roleId === 'consumable_merchant') {
    return CONSUMABLE_CATALOG
      .filter((entry) => entry.minTier <= tier)
      .map((entry) => ({
        catalogId: entry.catalogId,
        kind: 'consumable',
        price: entry.price,
        tier,
        template: entry,
      }));
  }

  if (roleId === 'equipment_merchant') {
    const level = TIER_BASE_LEVEL[tier] || 1;
    const tierMult = TIER_PRICE_MULT[tier] || 1;

    return MERCHANT_GEAR_STOCK_TEMPLATES
      .filter((tpl) => !tpl.classes || tpl.classes.includes(classId))
      .map((tpl) => {
        const rarity = tier >= 3 && tpl.rarity === 'common' ? 'magic' : tpl.rarity;
        const rarMult = RARITY_PRICE_MULT[rarity] || 1;
        const basePrice = tpl.slot === 'MainHand' || tpl.slot === 'Chest' ? 55 : 40;
        const price = Math.round(basePrice * tierMult * rarMult);
        return {
          catalogId: `${tpl.catalogId}-t${tier}`,
          kind: 'gear',
          price,
          tier,
          template: {
            ...tpl,
            rarity,
            tier,
            level,
            track: resolveItemTrack(tpl),
          },
        };
      });
  }

  return [];
}
