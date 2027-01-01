/**
 * Pure Economy, Durability, Salvage, Upgrade & Merchant Simulation
 * Zero DOM/browser/Canvas globals — safe for Node.js, workers, and shard servers.
 */

import {
  DURABILITY_CONFIG,
  DURABILITY_STATES,
  SALVAGE_TRACKS,
  SALVAGE_YIELD_BY_RARITY,
  UPGRADE_CURVE,
  resolveItemTrack,
} from '../data/economy.js';
import { EQUIP_SLOTS, buildGearItem, generateRandomDrop } from '../gear.js';

const EQUIP_SLOT_SET = new Set(EQUIP_SLOTS);
const VALID_SLOTS = new Set([...EQUIP_SLOTS, 'Consumable', 'Material']);
const VALID_NPC_ROLES = new Set([
  'blacksmith',
  'equipment_merchant',
  'consumable_merchant',
  'gambler',
  'enchanter',
  'respec_trainer',
]);
const WEAPON_OFFHAND_EXCLUDE = new Set(['Shield', 'Aegis']);

let nextInstanceSeq = 1;

function nextId(prefix) {
  return `${prefix}-${Date.now().toString(36)}-${nextInstanceSeq++}`;
}

function isPlainObject(val) {
  return Boolean(val) && typeof val === 'object' && !Array.isArray(val);
}

/**
 * Strictly validates an inventory or equipment item entry.
 * Never guesses missing required fields or duplicates entries.
 * @param {unknown} item
 * @returns {{ valid: boolean, reason?: string, item?: object }}
 */
export function validateItemEntry(item) {
  if (!isPlainObject(item)) {
    return { valid: false, reason: 'Item must be a plain object.' };
  }
  if (typeof item.id !== 'string' || item.id.trim().length === 0) {
    return { valid: false, reason: 'Item missing valid id.' };
  }
  if (typeof item.name !== 'string' || item.name.trim().length === 0) {
    return { valid: false, reason: 'Item missing valid name.' };
  }
  if (!VALID_SLOTS.has(item.slot)) {
    return { valid: false, reason: `Invalid item slot: ${String(item.slot)}.` };
  }

  const isGear = EQUIP_SLOT_SET.has(item.slot);
  const isMaterial = item.slot === 'Material';

  if (isGear || isMaterial) {
    if (!Number.isInteger(item.tier) || item.tier < 1 || item.tier > 4) {
      return { valid: false, reason: `Invalid or missing tier (1..4): ${String(item.tier)}.` };
    }
  } else if (item.tier !== undefined) {
    if (!Number.isInteger(item.tier) || item.tier < 1 || item.tier > 4) {
      return { valid: false, reason: `Out-of-range consumable tier: ${String(item.tier)}.` };
    }
  }

  if (item.stats !== undefined) {
    if (!isPlainObject(item.stats)) {
      return { valid: false, reason: 'Item stats must be an object.' };
    }
    for (const [k, v] of Object.entries(item.stats)) {
      if (typeof v !== 'number' || !Number.isFinite(v)) {
        return { valid: false, reason: `Invalid stat "${k}": ${String(v)}.` };
      }
    }
  }

  if (item.stackable) {
    if (!Number.isInteger(item.count) || item.count <= 0) {
      return { valid: false, reason: `Stackable item has invalid count: ${String(item.count)}.` };
    }
  }

  if (isGear) {
    if (item.upgradeLevel !== undefined) {
      if (!Number.isInteger(item.upgradeLevel) || item.upgradeLevel < 0 || item.upgradeLevel > 10) {
        return { valid: false, reason: `Invalid upgradeLevel: ${String(item.upgradeLevel)}.` };
      }
    }
    if (item.maxDurability !== undefined) {
      if (typeof item.maxDurability !== 'number' || !Number.isFinite(item.maxDurability) || item.maxDurability <= 0) {
        return { valid: false, reason: `Invalid maxDurability: ${String(item.maxDurability)}.` };
      }
    }
    if (item.durability !== undefined) {
      if (typeof item.durability !== 'number' || !Number.isFinite(item.durability) || item.durability < 0) {
        return { valid: false, reason: `Invalid durability: ${String(item.durability)}.` };
      }
    }
  }

  return { valid: true, item };
}

/**
 * Filters a list of items, discarding malformed or corrupted entries.
 * @param {unknown[]} list
 * @returns {{ items: object[], discardedCount: number }}
 */
export function sanitizeItemList(list) {
  if (!Array.isArray(list)) {
    return { items: [], discardedCount: 0 };
  }
  const items = [];
  let discardedCount = 0;
  for (const entry of list) {
    const res = validateItemEntry(entry);
    if (res.valid) {
      items.push(res.item);
    } else {
      discardedCount += 1;
    }
  }
  return { items, discardedCount };
}

/**
 * Resolves the durability state for an item.
 * Consumables, Materials, and items without durability are always Intact.
 * @param {object} item
 * @returns {{ id: string, label: string, ratio: number, current: number, max: number, statMult: number, color: string, isBroken: boolean }}
 */
export function getDurabilityState(item) {
  if (!item || !EQUIP_SLOT_SET.has(item.slot) || !Number.isFinite(item.maxDurability) || item.maxDurability <= 0) {
    return {
      id: DURABILITY_STATES.intact.id,
      label: DURABILITY_STATES.intact.label,
      ratio: 1,
      current: 0,
      max: 0,
      statMult: 1,
      color: DURABILITY_STATES.intact.color,
      isBroken: false,
    };
  }

  const max = item.maxDurability;
  const current = Math.max(0, Math.min(max, Number(item.durability ?? max)));
  const ratio = current / max;

  let tierState = DURABILITY_STATES.intact;
  if (current <= 0 || ratio <= 0) {
    tierState = DURABILITY_STATES.broken;
  } else if (ratio < DURABILITY_STATES.worn.minRatio) {
    tierState = DURABILITY_STATES.damaged;
  } else if (ratio < DURABILITY_STATES.intact.minRatio) {
    tierState = DURABILITY_STATES.worn;
  }

  return {
    id: tierState.id,
    label: tierState.label,
    ratio,
    current,
    max,
    statMult: tierState.statMult,
    color: tierState.color,
    isBroken: tierState.id === 'broken',
  };
}

/**
 * Computes effective gear stats after upgrade level multiplier and durability state multiplier.
 * Broken items contribute 0 stats; Damaged items contribute 85%.
 * @param {object|null} item
 * @returns {{ hpBonus: number, atkBonus: number, defBonus: number, speedBonus: number, critBonus: number }}
 */
export function getEffectiveItemStats(item) {
  if (!item || !item.stats) {
    return {
      hpBonus: 0,
      atkBonus: 0,
      defBonus: 0,
      intBonus: 0,
      agiBonus: 0,
      speedBonus: 0,
      critBonus: 0,
      attackSpeedBonus: 0,
      critDmgBonus: 0,
      dodgeBonus: 0,
      dodgeCapBonus: 0,
      resourceEffBonus: 0,
    };
  }
  const upgradeLevel = Math.max(0, Math.min(10, Math.floor(item.upgradeLevel || 0)));
  const upgradeMult = upgradeLevel > 0 ? (UPGRADE_CURVE[upgradeLevel - 1]?.statMult ?? 1) : 1;
  // AGI scales more gently with upgrades (+4% per level) so ASPD/Dodge stay balanced
  const agiUpgMult = 1 + (upgradeMult - 1) * 0.45;
  const durMult = getDurabilityState(item).statMult;
  const linearMult = upgradeMult * durMult;

  const rawResEff =
    item.stats.resourceEffBonus != null
      ? item.stats.resourceEffBonus
      : Math.round((item.stats.rageEfficiencyBonus || 0) + (item.stats.rageGainBonus || 0) * 0.35);

  return {
    hpBonus: Math.round((item.stats.hpBonus || 0) * linearMult),
    atkBonus: Math.round((item.stats.atkBonus || 0) * linearMult),
    defBonus: Math.round((item.stats.defBonus || 0) * linearMult),
    intBonus: Math.round((item.stats.intBonus || 0) * linearMult),
    agiBonus: Math.round((item.stats.agiBonus || 0) * agiUpgMult * durMult),
    // Rate / percentage stats scale only with durability (never multiplied by upgrade level)
    speedBonus: Math.round((item.stats.speedBonus || 0) * durMult),
    critBonus: Math.round((item.stats.critBonus || 0) * durMult),
    attackSpeedBonus: Math.round((item.stats.attackSpeedBonus || 0) * durMult),
    critDmgBonus: Math.round((item.stats.critDmgBonus || 0) * durMult),
    dodgeBonus: Math.round((item.stats.dodgeBonus || 0) * durMult),
    dodgeCapBonus: Math.round((item.stats.dodgeCapBonus || 0) * durMult),
    resourceEffBonus: Math.round(rawResEff * durMult),
  };
}

/**
 * Applies combat durability wear to equipped slots only.
 * @param {Record<string, object|null>} equipment
 * @param {'hit'|'attack'|'skill'} [mode='hit']
 * @param {{ chance?: Function }|null} [rng=null]
 * @returns {{ changed: boolean, brokenSlots: string[], wornSlots: string[] }}
 */
export function applyCombatDurabilityWear(equipment, mode = 'hit', rng = null) {
  if (!equipment || typeof equipment !== 'object') {
    return { changed: false, brokenSlots: [], wornSlots: [] };
  }

  const targetSlots = [];
  let wearAmount = 0;

  if (mode === 'attack' || mode === 'skill') {
    wearAmount = mode === 'skill'
      ? DURABILITY_CONFIG.wearRates.onSkillCast
      : DURABILITY_CONFIG.wearRates.onPlayerHitWeapon;
    targetSlots.push('MainHand');
    const offHand = equipment.OffHand;
    if (offHand && !WEAPON_OFFHAND_EXCLUDE.has(offHand.subtype)) {
      targetSlots.push('OffHand');
    }
  } else {
    wearAmount = DURABILITY_CONFIG.wearRates.onPlayerDamagedArmor;
    targetSlots.push('Helmet', 'Chest', 'Gloves', 'Boots');
    const offHand = equipment.OffHand;
    if (offHand && WEAPON_OFFHAND_EXCLUDE.has(offHand.subtype)) {
      targetSlots.push('OffHand');
    }
  }

  let changed = false;
  const brokenSlots = [];
  const wornSlots = [];

  for (const slot of targetSlots) {
    if (!EQUIP_SLOT_SET.has(slot)) continue;
    const item = equipment[slot];
    if (!item || item.unbreakable || item.rarity === 'mythic') continue;
    if (!Number.isFinite(item.maxDurability) || item.maxDurability <= 0) continue;
    if ((item.durability ?? item.maxDurability) <= 0) continue;

    // Optional deterministic/stochastic micro-jitter if rng provided; otherwise exact wear
    const factor = rng && typeof rng.range === 'function' ? rng.range(0.85, 1.15) : 1.0;
    const prevState = getDurabilityState(item).id;
    const prevDur = Number(item.durability ?? item.maxDurability);
    const nextDur = Math.max(0, Math.round((prevDur - wearAmount * factor) * 1e6) / 1e6);

    if (nextDur !== prevDur) {
      item.durability = nextDur;
      changed = true;
      const nextState = getDurabilityState(item).id;
      if (nextState === 'broken' && prevState !== 'broken') {
        brokenSlots.push(slot);
      } else if (nextState !== prevState && (nextState === 'damaged' || nextState === 'worn')) {
        wornSlots.push(slot);
      }
    }
  }

  return { changed, brokenSlots, wornSlots };
}

/**
 * Validates that a camp service action is allowed (safe zone + matching NPC role + within range).
 * @param {object} context
 * @param {string[]|null} [expectedRoles=null]
 * @returns {{ ok: boolean, reason?: string }}
 */
export function isCampServiceAllowed(context, expectedRoles = null) {
  if (!context || typeof context !== 'object') {
    return { ok: false, reason: 'Missing service context.' };
  }
  if (context.inSafeZone !== true) {
    return { ok: false, reason: 'Camp service is only available in a safe zone.' };
  }
  if (!VALID_NPC_ROLES.has(context.npcRoleId)) {
    return { ok: false, reason: 'Invalid service NPC role.' };
  }
  if (Array.isArray(expectedRoles) && !expectedRoles.includes(context.npcRoleId)) {
    return { ok: false, reason: `Service not offered by ${context.npcRoleId}.` };
  }
  if (Number.isFinite(context.distance) && Number.isFinite(context.interactRadius)) {
    if (context.distance > context.interactRadius) {
      return { ok: false, reason: 'Move closer to the service NPC.' };
    }
  }
  return { ok: true };
}

/**
 * Computes repair gold cost for an item.
 * @param {object} item
 * @returns {number}
 */
export function getItemRepairCost(item) {
  if (!item || !EQUIP_SLOT_SET.has(item.slot)) return 0;
  const max = Number(item.maxDurability || 0);
  const cur = Number(item.durability ?? max);
  if (max <= 0 || cur >= max) return 0;
  const missingPoints = Math.ceil(max - cur);
  const tier = Math.max(1, Math.min(4, Math.floor(item.tier || 1)));
  const perPoint = DURABILITY_CONFIG.repairCostPerPointByTier[tier] || 1;
  return missingPoints * perPoint;
}

/**
 * Camp-only equipment repair (targetSlot or 'all').
 * @param {{ equipment: Record<string, object|null>, bag?: object[], gold: number, targetSlot?: string, context: object }} params
 */
export function repairEquipment({ equipment, bag = [], gold = 0, targetSlot = 'all', context }) {
  const gate = isCampServiceAllowed(context, ['blacksmith']);
  if (!gate.ok) {
    return { ok: false, reason: gate.reason, gold, repairedSlots: [], totalCost: 0 };
  }
  if (!equipment || typeof equipment !== 'object') {
    return { ok: false, reason: 'Invalid equipment state.', gold, repairedSlots: [], totalCost: 0 };
  }

  const slotsToCheck = targetSlot === 'all' ? EQUIP_SLOTS : [targetSlot];
  if (targetSlot !== 'all' && !EQUIP_SLOT_SET.has(targetSlot)) {
    return { ok: false, reason: `Invalid repair slot: ${String(targetSlot)}.`, gold, repairedSlots: [], totalCost: 0 };
  }

  let totalCost = 0;
  const toRepair = [];
  for (const slot of slotsToCheck) {
    const item = equipment[slot];
    if (!item) continue;
    const cost = getItemRepairCost(item);
    if (cost > 0) {
      totalCost += cost;
      toRepair.push(slot);
    }
  }

  if (toRepair.length === 0) {
    return { ok: false, reason: 'No damaged equipment needs repair.', gold, repairedSlots: [], totalCost: 0 };
  }
  if (gold < totalCost) {
    return { ok: false, reason: `Need ${totalCost}G to repair (have ${gold}G).`, gold, repairedSlots: [], totalCost };
  }

  for (const slot of toRepair) {
    const item = equipment[slot];
    item.durability = item.maxDurability;
  }

  return {
    ok: true,
    gold: gold - totalCost,
    repairedSlots: toRepair,
    totalCost,
    bag,
  };
}

function addMaterialToBag(bag, materialTemplate, qty) {
  const nextBag = bag.map((b) => ({ ...b }));
  const existing = nextBag.find((b) => b.stackable && b.catalogId === materialTemplate.catalogId);
  if (existing) {
    existing.count = (existing.count || 1) + qty;
    return { bag: nextBag, materialGranted: { ...materialTemplate, count: qty } };
  }
  const newEntry = {
    ...materialTemplate,
    id: nextId('mat'),
    count: qty,
    stats: { hpBonus: 0, atkBonus: 0, defBonus: 0, speedBonus: 0, critBonus: 0 },
    procs: [],
  };
  nextBag.unshift(newEntry);
  return { bag: nextBag, materialGranted: { ...newEntry } };
}

/**
 * Salvages a gear item from the bag into track+tier matched crafting materials + scrap gold.
 * @param {{ bag: object[], itemId: string, context: object, rng?: { int?: Function }|null }} params
 */
export function salvageGearItem({ bag, itemId, context, rng = null }) {
  const gate = isCampServiceAllowed(context, ['blacksmith']);
  if (!gate.ok) {
    return { ok: false, reason: gate.reason, bag, goldGained: 0, materialGranted: null };
  }
  if (!Array.isArray(bag)) {
    return { ok: false, reason: 'Invalid bag.', bag: [], goldGained: 0, materialGranted: null };
  }

  const idx = bag.findIndex((it) => it && it.id === itemId);
  if (idx === -1) {
    return { ok: false, reason: 'Item not found in bag.', bag, goldGained: 0, materialGranted: null };
  }

  const target = bag[idx];
  const check = validateItemEntry(target);
  if (!check.valid) {
    return { ok: false, reason: check.reason, bag, goldGained: 0, materialGranted: null };
  }
  if (!EQUIP_SLOT_SET.has(target.slot)) {
    return { ok: false, reason: 'Only equippable gear can be salvaged.', bag, goldGained: 0, materialGranted: null };
  }

  const track = target.track === 'physical' || target.track === 'arcane'
    ? target.track
    : resolveItemTrack(target);
  const tier = Math.max(1, Math.min(4, Math.floor(target.tier || 1)));
  const matTemplate = SALVAGE_TRACKS[track][tier - 1];

  const [minYield, maxYield] = SALVAGE_YIELD_BY_RARITY[target.rarity] || SALVAGE_YIELD_BY_RARITY.common;
  const baseQty = rng && typeof rng.int === 'function'
    ? rng.int(minYield, maxYield)
    : Math.floor((minYield + maxYield) / 2);
  const upgradeBonus = Math.floor((target.upgradeLevel || 0) / 2);
  const totalQty = Math.max(1, baseQty + upgradeBonus);
  const goldGained = tier * 3 + (target.upgradeLevel || 0) * 2;

  const trimmedBag = bag.filter((_, i) => i !== idx);
  const { bag: nextBag, materialGranted } = addMaterialToBag(trimmedBag, matTemplate, totalQty);

  return {
    ok: true,
    bag: nextBag,
    goldGained,
    materialGranted,
  };
}

/**
 * Upgrades an equipped or bagged gear item (+1..+10) using strict track + tier matched materials.
 * @param {{ equipment?: Record<string, object|null>, bag: object[], gold: number, itemId?: string|null, targetSlot?: string|null, context: object, rng?: { chance?: Function }|null }} params
 */
export function upgradeGearItem({
  equipment = null,
  bag,
  gold = 0,
  itemId = null,
  targetSlot = null,
  context,
  rng = null,
}) {
  const gate = isCampServiceAllowed(context, ['blacksmith']);
  if (!gate.ok) {
    return { ok: false, succeeded: false, reason: gate.reason, item: null, gold, bag, newLevel: 0 };
  }
  if (!Array.isArray(bag)) {
    return { ok: false, succeeded: false, reason: 'Invalid bag.', item: null, gold, bag: [], newLevel: 0 };
  }

  let target = null;
  let inEquipment = false;
  let bagIdx = -1;

  if (targetSlot && equipment && EQUIP_SLOT_SET.has(targetSlot)) {
    target = equipment[targetSlot] || null;
    inEquipment = Boolean(target);
  }
  if (!target && itemId) {
    bagIdx = bag.findIndex((it) => it && it.id === itemId);
    if (bagIdx !== -1) target = bag[bagIdx];
  }
  if (!target) {
    return { ok: false, succeeded: false, reason: 'Target gear item not found.', item: null, gold, bag, newLevel: 0 };
  }

  const check = validateItemEntry(target);
  if (!check.valid || !EQUIP_SLOT_SET.has(target.slot)) {
    return { ok: false, succeeded: false, reason: 'Only valid gear can be upgraded.', item: target, gold, bag, newLevel: target.upgradeLevel || 0 };
  }

  const currentLevel = Math.max(0, Math.floor(target.upgradeLevel || 0));
  if (currentLevel >= 10) {
    return { ok: false, succeeded: false, reason: 'Item is already at maximum +10 upgrade.', item: target, gold, bag, newLevel: 10 };
  }

  const curve = UPGRADE_CURVE[currentLevel];
  const reqTrack = target.track === 'physical' || target.track === 'arcane'
    ? target.track
    : resolveItemTrack(target);
  const reqTier = Math.max(1, Math.min(4, Math.floor(target.tier || 1)));

  // Strict track + tier matching
  const matchingIndices = [];
  let availableMats = 0;
  for (let i = 0; i < bag.length; i++) {
    const entry = bag[i];
    if (
      entry &&
      entry.slot === 'Material' &&
      entry.track === reqTrack &&
      entry.tier === reqTier &&
      Number.isInteger(entry.count) &&
      entry.count > 0
    ) {
      availableMats += entry.count;
      matchingIndices.push(i);
    }
  }

  if (availableMats < curve.matCost) {
    const matName = SALVAGE_TRACKS[reqTrack][reqTier - 1].name;
    return {
      ok: false,
      succeeded: false,
      reason: `Need ${curve.matCost}x ${matName} (T${reqTier} ${reqTrack}); have ${availableMats}.`,
      item: target,
      gold,
      bag,
      newLevel: currentLevel,
    };
  }
  if (gold < curve.goldCost) {
    return {
      ok: false,
      succeeded: false,
      reason: `Need ${curve.goldCost}G to upgrade (have ${gold}G).`,
      item: target,
      gold,
      bag,
      newLevel: currentLevel,
    };
  }

  // Consume gold and matching materials regardless of roll outcome
  const nextBag = bag.map((b) => ({ ...b }));
  let remainingToConsume = curve.matCost;
  for (const idx of matchingIndices) {
    if (remainingToConsume <= 0) break;
    const entry = nextBag[idx];
    const take = Math.min(entry.count, remainingToConsume);
    entry.count -= take;
    remainingToConsume -= take;
  }
  const cleanedBag = nextBag.filter((b) => !b.stackable || b.count > 0);
  const nextGold = gold - curve.goldCost;

  const succeeded = rng && typeof rng.chance === 'function'
    ? rng.chance(curve.successRate)
    : Math.random() < curve.successRate;

  if (succeeded) {
    target.upgradeLevel = currentLevel + 1;
    if (!inEquipment && bagIdx !== -1) {
      const updatedInBag = cleanedBag.find((b) => b.id === target.id);
      if (updatedInBag) updatedInBag.upgradeLevel = target.upgradeLevel;
    }
  }

  return {
    ok: true,
    succeeded,
    item: target,
    gold: nextGold,
    bag: cleanedBag,
    newLevel: target.upgradeLevel || currentLevel,
    goldCost: curve.goldCost,
    matCost: curve.matCost,
    successRate: curve.successRate,
  };
}

/**
 * Buys a gear or consumable catalog entry from a merchant in a safe camp.
 * @param {{ bag: object[], gold: number, catalogEntry: object, qty?: number, context: object }} params
 */
export function buyMerchantItem({ bag, gold = 0, catalogEntry, qty = 1, context }) {
  const gate = isCampServiceAllowed(context, ['equipment_merchant', 'consumable_merchant']);
  if (!gate.ok) {
    return { ok: false, reason: gate.reason, gold, bag, purchased: null };
  }
  if (!Array.isArray(bag)) {
    return { ok: false, reason: 'Invalid bag.', gold, bag: [], purchased: null };
  }
  if (!catalogEntry || !catalogEntry.template || !Number.isFinite(catalogEntry.price) || catalogEntry.price < 0) {
    return { ok: false, reason: 'Invalid merchant catalog entry.', gold, bag, purchased: null };
  }
  if (!Number.isInteger(qty) || qty < 1) {
    return { ok: false, reason: 'Quantity must be a positive integer.', gold, bag, purchased: null };
  }

  const totalCost = catalogEntry.price * qty;
  if (gold < totalCost) {
    return { ok: false, reason: `Need ${totalCost}G (have ${gold}G).`, gold, bag, purchased: null };
  }

  const nextBag = bag.map((b) => ({ ...b }));
  let purchased = null;

  if (catalogEntry.kind === 'consumable') {
    const tpl = catalogEntry.template;
    const existing = nextBag.find((b) => b.stackable && b.catalogId === tpl.catalogId);
    if (existing) {
      existing.count = (existing.count || 1) + qty;
      purchased = { ...existing };
    } else {
      purchased = {
        ...tpl,
        id: nextId('cons'),
        tier: catalogEntry.tier || 1,
        count: qty,
        stats: { hpBonus: 0, atkBonus: 0, defBonus: 0, speedBonus: 0, critBonus: 0 },
        procs: [],
      };
      nextBag.unshift(purchased);
    }
  } else {
    const tpl = catalogEntry.template;
    const itemsAdded = [];
    for (let i = 0; i < qty; i++) {
      const gear = buildGearItem({
        id: nextId('gear'),
        name: tpl.name,
        slot: tpl.slot,
        subtype: tpl.subtype,
        rarity: tpl.rarity || 'common',
        spriteKey: tpl.spriteKey,
        variant: tpl.variant || 'base',
        tags: tpl.tags || 'stone bastion',
        level: tpl.level || 1,
        tier: catalogEntry.tier || tpl.tier || 1,
        track: tpl.track,
        upgradeLevel: 0,
      });
      nextBag.unshift(gear);
      itemsAdded.push(gear);
    }
    purchased = qty === 1 ? itemsAdded[0] : itemsAdded;
  }

  return {
    ok: true,
    gold: gold - totalCost,
    bag: nextBag,
    purchased,
  };
}

const SELL_TIER_MULT = { 1: 1.0, 2: 2.1, 3: 4.0, 4: 7.2 };
const SELL_RARITY_MULT = { common: 1.0, magic: 1.5, rare: 2.3, scanned: 2.6, set: 3.5, unique: 4.0, mythic: 5.0 };

/**
 * Computes the gold sell value of a single unit of an item.
 * @param {object} item
 * @returns {number}
 */
export function getItemSellValue(item) {
  if (!item || typeof item !== 'object') return 0;
  if (item.slot === 'Material' || item.slot === 'Consumable') {
    return Math.max(1, Math.floor(item.value ?? 5));
  }
  const tier = Math.max(1, Math.min(4, Math.floor(item.tier || 1)));
  const slotBase = (item.slot === 'MainHand' || item.slot === 'Chest') ? 16 : 12;
  const tierMult = SELL_TIER_MULT[tier] || 1;
  const rarMult = SELL_RARITY_MULT[item.rarity] || 1;
  const upgMult = 1 + (item.upgradeLevel || 0) * 0.25;
  const durRatio = item.maxDurability > 0
    ? Math.max(0.25, Math.min(1, (item.durability ?? item.maxDurability) / item.maxDurability))
    : 1;
  return Math.max(4, Math.round(slotBase * tierMult * rarMult * upgMult * durRatio));
}

/**
 * Sells an item (or stack quantity) from the bag to a merchant in a safe camp.
 * @param {{ bag: object[], gold: number, itemId: string, qty?: number, context: object }} params
 */
export function sellBagItem({ bag, gold = 0, itemId, qty = 1, context }) {
  const gate = isCampServiceAllowed(context, ['equipment_merchant', 'consumable_merchant']);
  if (!gate.ok) {
    return { ok: false, reason: gate.reason, gold, bag, goldGained: 0 };
  }
  if (!Array.isArray(bag)) {
    return { ok: false, reason: 'Invalid bag.', gold, bag: [], goldGained: 0 };
  }
  if (!Number.isInteger(qty) || qty < 1) {
    return { ok: false, reason: 'Quantity must be a positive integer.', gold, bag, goldGained: 0 };
  }

  const idx = bag.findIndex((it) => it && it.id === itemId);
  if (idx === -1) {
    return { ok: false, reason: 'Item not found in bag.', gold, bag, goldGained: 0 };
  }

  const target = bag[idx];
  const check = validateItemEntry(target);
  if (!check.valid) {
    return { ok: false, reason: check.reason, gold, bag, goldGained: 0 };
  }

  const sellQty = target.stackable ? Math.min(qty, target.count) : 1;
  const unitValue = getItemSellValue(target);
  const goldGained = unitValue * sellQty;

  const nextBag = bag.map((b) => ({ ...b }));
  if (target.stackable) {
    nextBag[idx].count -= sellQty;
  } else {
    nextBag.splice(idx, 1);
  }
  const cleanedBag = nextBag.filter((b) => !b.stackable || b.count > 0);

  return {
    ok: true,
    gold: gold + goldGained,
    bag: cleanedBag,
    goldGained,
  };
}

/**
 * Pure validation & stack decrement for using a consumable item.
 * @param {{ bag: object[], player?: object, itemId: string, context?: object }} params
 */
export function useConsumableItem({ bag, player = null, itemId, context = {} }) {
  if (!Array.isArray(bag)) {
    return { ok: false, reason: 'Invalid bag.', bag: [], effect: null, amount: 0, item: null };
  }
  const idx = bag.findIndex((it) => it && it.id === itemId);
  if (idx === -1) {
    return { ok: false, reason: 'Consumable not found in bag.', bag, effect: null, amount: 0, item: null };
  }

  const target = bag[idx];
  const check = validateItemEntry(target);
  if (!check.valid || target.slot !== 'Consumable') {
    return { ok: false, reason: 'Item is not a valid consumable.', bag, effect: null, amount: 0, item: null };
  }

  const effect = target.effect || 'heal_hp';
  let amount = 0;

  if (effect === 'heal_hp' || effect === 'heal_hp_large') {
    const pct = effect === 'heal_hp_large' ? 0.75 : 0.45;
    const maxHp = Number(player?.maxHp || 100);
    amount = Math.round(maxHp * pct);
  } else if (effect === 'return_hub' && context?.inSafeZone && context?.isHub) {
    return { ok: false, reason: 'Already in the central hub.', bag, effect: null, amount: 0, item: target };
  }

  const nextBag = bag.map((b) => ({ ...b }));
  if (target.stackable) {
    nextBag[idx].count -= 1;
  } else {
    nextBag.splice(idx, 1);
  }
  const cleanedBag = nextBag.filter((b) => !b.stackable || b.count > 0);

  return {
    ok: true,
    bag: cleanedBag,
    effect,
    amount,
    item: target,
  };
}

export const GAMBLE_COST_BY_TIER = Object.freeze({ 1: 120, 2: 260, 3: 520, 4: 980 });

const REFORGE_TAG_POOL = Object.freeze([
  Object.freeze({ tags: 'fierce brutal crit', variant: 'corrupt' }),
  Object.freeze({ tags: 'swift wind haste dodge', variant: 'base' }),
  Object.freeze({ tags: 'fortified iron guard armor', variant: 'base' }),
  Object.freeze({ tags: 'arcane mystic focus spirit', variant: 'arcane' }),
  Object.freeze({ tags: 'pyro ember blazing burn', variant: 'corrupt' }),
  Object.freeze({ tags: 'cryo frost chill shard', variant: 'ice' }),
  Object.freeze({ tags: 'venom blight toxic fang', variant: 'blight' }),
]);

export function getGambleCost(tier = 1) {
  const t = Math.max(1, Math.min(4, Math.floor(Number(tier) || 1)));
  return GAMBLE_COST_BY_TIER[t] || 120;
}

export function gambleGearItem({
  bag = [],
  gold = 0,
  level = 1,
  classId = 'warrior',
  zoneTier = 1,
  zoneMapIndex = null,
  context = null,
  rng = null,
}) {
  if (context) {
    const gate = isCampServiceAllowed(context, ['gambler']);
    if (!gate.ok) return { ok: false, reason: gate.reason, gold, bag, item: null, cost: 0 };
  }
  const cost = getGambleCost(zoneTier);
  if (gold < cost) {
    return { ok: false, reason: `Need ${cost}G to roll (have ${gold}G).`, gold, bag, item: null, cost };
  }
  const roll = rng && typeof rng.next === 'function' ? rng.next() : Math.random();
  const rarity = roll < 0.42 ? 'magic' : roll < 0.72 ? 'rare' : roll < 0.86 ? 'unique' : roll < 0.95 ? 'set' : 'mythic';
  const item = generateRandomDrop(level, classId, rarity, [], zoneMapIndex ?? zoneTier * 2);
  const nextBag = [item, ...(Array.isArray(bag) ? bag : [])];
  return { ok: true, gold: gold - cost, bag: nextBag, item, cost };
}

export function getReforgeCost(item) {
  if (!item || typeof item !== 'object') return 0;
  const tier = Math.max(1, Math.min(4, Math.floor(item.tier || 1)));
  const tierMult = SELL_TIER_MULT[tier] || 1;
  const count = Math.max(0, Math.floor(item.reforgeCount || 0));
  return Math.round(45 * tierMult * Math.pow(1.45, count));
}

export function reforgeGearItem({
  equipment = null,
  bag = [],
  gold = 0,
  slot = null,
  itemId = null,
  classId = 'warrior',
  context = null,
  rng = null,
}) {
  if (context) {
    const gate = isCampServiceAllowed(context, ['enchanter', 'blacksmith']);
    if (!gate.ok) return { ok: false, reason: gate.reason, gold, equipment, bag, item: null, cost: 0 };
  }
  let target = null;
  let inEquip = false;
  let bagIdx = -1;
  if (slot && equipment && equipment[slot]) {
    target = equipment[slot];
    inEquip = true;
  } else if (itemId && Array.isArray(bag)) {
    bagIdx = bag.findIndex((it) => it && it.id === itemId);
    if (bagIdx !== -1) target = bag[bagIdx];
  }
  if (!target || !EQUIP_SLOT_SET.has(target.slot)) {
    return { ok: false, reason: 'Select a valid gear item to reforge.', gold, equipment, bag, item: null, cost: 0 };
  }
  const cost = getReforgeCost(target);
  if (gold < cost) {
    return { ok: false, reason: `Need ${cost}G to reforge (have ${gold}G).`, gold, equipment, bag, item: null, cost };
  }
  const candidates = REFORGE_TAG_POOL.filter((p) => p.tags !== target.tags);
  const pool = candidates.length > 0 ? candidates : REFORGE_TAG_POOL;
  const r = rng && typeof rng.next === 'function' ? rng.next() : Math.random();
  const pick = pool[Math.floor(r * pool.length)];

  const rebuilt = buildGearItem({
    id: target.id,
    name: target.name,
    slot: target.slot,
    subtype: target.subtype,
    rarity: target.rarity,
    spriteKey: target.spriteKey,
    variant: pick.variant,
    tags: pick.tags,
    level: target.level || 1,
    tier: target.tier || 1,
    track: target.track || null,
    upgradeLevel: target.upgradeLevel || 0,
    durability: target.durability ?? null,
    mythicEffect: target.mythicEffect || null,
    uniqueEffect: target.uniqueEffect || null,
    artKey: target.artKey || null,
    flavorText: target.flavorText || null,
    allowedClasses: target.allowedClasses || null,
    setId: target.setId || null,
    classId,
  });
  rebuilt.reforgeCount = (target.reforgeCount || 0) + 1;

  const nextEquipment = equipment ? { ...equipment } : null;
  const nextBag = Array.isArray(bag) ? [...bag] : [];
  if (inEquip && nextEquipment) nextEquipment[slot] = rebuilt;
  else if (bagIdx !== -1) nextBag[bagIdx] = rebuilt;

  return { ok: true, gold: gold - cost, equipment: nextEquipment, bag: nextBag, item: rebuilt, cost };
}

export function getRespecCost({ spentPoints = 0, level = 1 } = {}) {
  const spent = Math.max(0, Math.floor(Number(spentPoints) || 0));
  if (spent <= 0) return 0;
  const lvl = Math.max(1, Math.floor(Number(level) || 1));
  return Math.round(60 + spent * 25 + (lvl - 1) * 15);
}

export function respecSkillTree({ gold = 0, spentPoints = 0, level = 1, context = null }) {
  if (context) {
    const gate = isCampServiceAllowed(context, ['respec_trainer']);
    if (!gate.ok) return { ok: false, reason: gate.reason, gold, cost: 0, ranks: null };
  }
  const cost = getRespecCost({ spentPoints, level });
  if (cost <= 0) {
    return { ok: false, reason: 'No skill points allocated.', gold, cost: 0, ranks: null };
  }
  if (gold < cost) {
    return { ok: false, reason: `Need ${cost}G to respec (have ${gold}G).`, gold, cost, ranks: null };
  }
  return { ok: true, gold: gold - cost, cost, ranks: {} };
}
