import { BASE_CLASS_PROFILES, cloneClassProfile } from '../data/rig_profiles.js';
import { createRigAnimState, stepRigAnimState, triggerRigAttack, triggerRigHit } from '../core/rig_anim.js';
import { renderEntityRig, invalidateEntityRigCache } from '../render/character_rig.js';

export function attachProceduralRig(entity, classId = 'warrior') {
  entity.rigProfile = cloneClassProfile(classId);
  entity.rigAnim = createRigAnimState();
}

export function syncEquipmentToRig(rigProfile, equippedSlots, tierId = 'tier1_iron') {
  rigProfile.equipment.enabled = true;
  rigProfile.equipment.tier = tierId;

  const mapSlot = (slotName, itemKey) => {
    rigProfile.equipment.slots[slotName].active = Boolean(itemKey);
    if (itemKey) {
      rigProfile.equipment.slots[slotName].item = itemKey;
    }
  };

  mapSlot('head', equippedSlots.head);       // 'horned_helm' | 'crown_helm' | 'hood_mask' | 'witch_hat' | 'circlet'
  mapSlot('chest', equippedSlots.chest);     // 'heavy_plate' | 'templar_plate' | 'leather_vest' | 'acolyte_vestment' | 'arcane_robe'
  mapSlot('limbs', equippedSlots.boots);     // 'plate_guards' | 'leather_guards' | 'cloth_wraps'
  mapSlot('weapon', equippedSlots.mainHand); // 'broadsword' | 'mace' | 'arcane_staff' | 'recurve_bow' | 'daggers' | 'bone_scythe'
  mapSlot('offhand', equippedSlots.offHand); // 'kite_shield' | 'holy_tome' | 'offhand_dagger'
  rigProfile.equipment.slots.cloak.active = Boolean(equippedSlots.cloak);
}

const SUBTYPE_TO_WEAPON = Object.freeze({
  '1H Sword': 'broadsword',
  '1H Axe': 'broadsword',
  Spear: 'broadsword',
  Mace: 'mace',
  Scepter: 'mace',
  Bow: 'recurve_bow',
  Wand: 'arcane_staff',
  Staff: 'arcane_staff',
  Dagger: 'daggers',
});

const SUBTYPE_TO_OFFHAND = Object.freeze({
  Shield: 'kite_shield',
  Aegis: 'kite_shield',
  Grimoire: 'holy_tome',
  Relic: 'holy_tome',
  Focus: 'holy_tome',
  Quiver: null,
  Dagger: 'offhand_dagger',
  '1H Sword': 'offhand_dagger',
  '1H Axe': 'offhand_dagger',
});

function resolveMaterialTier(equipment, classId) {
  const defaultTier = BASE_CLASS_PROFILES[classId]?.equipment?.tier || 'tier1_iron';
  const armorAndMain = [equipment?.Helmet, equipment?.Chest, equipment?.Boots].filter(Boolean);
  let maxTier = 1;
  for (const it of armorAndMain) {
    if (it.tier >= 4 || it.rarity === 'scanned') maxTier = Math.max(maxTier, 4);
    else if (it.tier >= 3) maxTier = Math.max(maxTier, 3);
    else if (it.tier >= 2) maxTier = Math.max(maxTier, 2);
  }
  if (maxTier >= 4) return 'tier4_obsidian';
  if (maxTier === 3) return 'tier2_gold';
  if (maxTier === 2) return 'tier3_mythril';
  return defaultTier;
}

function resolveHelmetKey(item, classId) {
  if (!item) return null;
  const name = String(item.name || '').toLowerCase();
  if (/witch|hat/.test(name)) return 'witch_hat';
  if (/hood|cowl|mask/.test(name)) return 'hood_mask';
  if (/circlet|halo|tiara|beret/.test(name)) return 'circlet';
  if (/crown/.test(name)) return 'crown_helm';
  if (classId === 'paladin') return 'crown_helm';
  if (classId === 'witch') return 'witch_hat';
  if (classId === 'cleric') return 'circlet';
  if (classId === 'assassin' || classId === 'necromancer' || classId === 'ranger') return 'hood_mask';
  return 'horned_helm';
}

function resolveChestKey(item, classId) {
  if (!item) return null;
  const name = String(item.name || '').toLowerCase();
  if (/robe|shroud|silk|vestment/.test(name)) {
    return classId === 'cleric' ? 'acolyte_vestment' : 'arcane_robe';
  }
  if (/leather|tunic|jerkin|hide/.test(name)) return 'leather_vest';
  if (classId === 'paladin') return 'templar_plate';
  if (classId === 'cleric') return 'acolyte_vestment';
  if (classId === 'witch' || classId === 'necromancer') return 'arcane_robe';
  if (classId === 'ranger' || classId === 'assassin') return 'leather_vest';
  return 'heavy_plate';
}

function resolveLimbKey(bootsItem, glovesItem, classId) {
  const src = bootsItem || glovesItem;
  if (!src) return null;
  const name = String(src.name || '').toLowerCase();
  if (/plate|greave|gauntlet|steel|iron/.test(name)) return 'plate_guards';
  if (/cloth|wrap|silk|linen/.test(name)) return 'cloth_wraps';
  if (/leather|strider|hide|scout/.test(name)) return 'leather_guards';
  if (classId === 'warrior' || classId === 'paladin') return 'plate_guards';
  if (classId === 'cleric' || classId === 'witch' || classId === 'necromancer') return 'cloth_wraps';
  return 'leather_guards';
}

export function resolveArenaGearVisualMap(arenaEquipment, classId = 'warrior') {
  const eq = arenaEquipment || {};
  const mh = eq.MainHand || null;
  const oh = eq.OffHand || null;

  let weaponKey = mh ? (SUBTYPE_TO_WEAPON[mh.subtype] || 'broadsword') : null;
  if (classId === 'necromancer' && weaponKey === 'arcane_staff') {
    weaponKey = 'bone_scythe';
  }

  let offhandKey = oh ? (SUBTYPE_TO_OFFHAND[oh.subtype] ?? null) : null;
  if (classId === 'cleric' && oh?.subtype === 'Shield') {
    offhandKey = 'holy_tome';
  }

  return {
    head: resolveHelmetKey(eq.Helmet, classId),
    chest: resolveChestKey(eq.Chest, classId),
    boots: resolveLimbKey(eq.Boots, eq.Gloves, classId),
    mainHand: weaponKey,
    offHand: offhandKey,
    cloak: Boolean(eq.Chest || eq.Amulet),
  };
}

export function syncArenaEquipmentToRig(entity, arenaEquipment, classId = 'warrior') {
  if (!entity?.rigProfile) return;
  const tierId = resolveMaterialTier(arenaEquipment, classId);
  const mapped = resolveArenaGearVisualMap(arenaEquipment, classId);
  const hasAny = Boolean(
    mapped.head || mapped.chest || mapped.boots || mapped.mainHand || mapped.offHand || mapped.cloak
  );
  syncEquipmentToRig(entity.rigProfile, mapped, tierId);
  entity.rigProfile.equipment.enabled = hasAny;
  invalidateEntityRigCache(entity);
}

export { stepRigAnimState, triggerRigAttack, triggerRigHit, renderEntityRig };
