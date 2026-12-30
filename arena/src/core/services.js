/**
 * Service NPC Interaction & Live Economy/Crafting Integration
 * Pure simulation module — zero DOM/browser/Canvas globals.
 */

import { getMerchantStock, resolveItemTier } from '../data/economy.js';
import {
  buyMerchantItem,
  gambleGearItem,
  reforgeGearItem,
  repairEquipment,
  respecSkillTree,
  salvageGearItem,
  sellBagItem,
  upgradeGearItem,
} from './economy.js';

export const SERVICE_ACTIONS = Object.freeze({
  equipment_merchant: Object.freeze({
    buy_gear: Object.freeze({
      id: 'buy_gear',
      label: 'Buy Zone Gear',
      status: 'active',
      description: 'Browse biome-tier weapons, armor, and amulets.',
    }),
    sell_item: Object.freeze({
      id: 'sell_item',
      label: 'Sell Bag Items',
      status: 'active',
      description: 'Liquidate unwanted gear or materials for gold.',
    }),
  }),
  blacksmith: Object.freeze({
    repair_item: Object.freeze({
      id: 'repair_item',
      label: 'Repair Slot',
      status: 'active',
      description: 'Restore durability on a single equipped slot.',
    }),
    repair_all: Object.freeze({
      id: 'repair_all',
      label: 'Repair All',
      status: 'active',
      description: 'Restore full durability across all damaged equipment.',
    }),
    salvage_item: Object.freeze({
      id: 'salvage_item',
      label: 'Salvage Gear',
      status: 'active',
      description: 'Dismantle bag gear into track- and tier-matched materials.',
    }),
    upgrade_item: Object.freeze({
      id: 'upgrade_item',
      label: 'Upgrade (+1..+10)',
      status: 'active',
      description: 'Temper gear using gold and matching track/tier materials.',
    }),
  }),
  consumable_merchant: Object.freeze({
    buy_consumable: Object.freeze({
      id: 'buy_consumable',
      label: 'Buy Potions & Scrolls',
      status: 'active',
      description: 'Restock healing draughts, elixirs, and waystone scrolls.',
    }),
    sell_item: Object.freeze({
      id: 'sell_item',
      label: 'Sell Bag Items',
      status: 'active',
      description: 'Sell spare items or materials for gold.',
    }),
  }),
  gambler: Object.freeze({
    gamble_gear: Object.freeze({
      id: 'gamble_gear',
      label: 'Mystery Roll',
      status: 'active',
      description: 'Spend gold for a chance at Rare, Set, or Mythic gear.',
    }),
  }),
  enchanter: Object.freeze({
    reforge_item: Object.freeze({
      id: 'reforge_item',
      label: 'Reforge Gear',
      status: 'active',
      description: 'Reroll item tags and stat profile for escalating gold.',
    }),
  }),
  respec_trainer: Object.freeze({
    respec_skills: Object.freeze({
      id: 'respec_skills',
      label: 'Respec Skill Tree',
      status: 'active',
      description: 'Refund all allocated skill tree points for gold.',
    }),
  }),
});

let nextSessionSeq = 1;

/**
 * Creates a service session for an NPC interaction with zone-tier stock & safe-zone state.
 * @param {object} npc
 * @param {object} [playerState={}]
 * @param {object} [zoneState={}]
 */
export function createServiceSession(npc, playerState = {}, zoneState = {}) {
  const roleId = npc?.roleId || 'equipment_merchant';
  const roleActions = SERVICE_ACTIONS[roleId] || {};
  const actions = Object.values(roleActions).map((a) => ({ ...a }));
  const classId = playerState?.classId || 'warrior';
  const playerLevel = Number(playerState?.level ?? 1);
  const zoneMapIndex = zoneState?.mapIndex ?? zoneState?.zoneMapIndex ?? npc?.zoneMapIndex ?? null;
  const zoneTier = resolveItemTier({ zoneMapIndex, level: playerLevel });
  const inSafeZone = zoneState?.inSafeZone !== undefined
    ? Boolean(zoneState.inSafeZone)
    : (zoneState?.isHub !== undefined ? Boolean(zoneState.isHub) : npc?.inSafeZone !== false);
  const stock = getMerchantStock(roleId, zoneTier, classId);

  return {
    sessionId: `svc-${nextSessionSeq++}`,
    npcId: npc?.id || null,
    roleId,
    npcName: npc?.name || 'Service NPC',
    npcTitle: npc?.title || '',
    zoneId: npc?.zoneId || zoneState?.id || null,
    zoneTier,
    inSafeZone,
    playerLevel,
    classId,
    stock,
    actions,
    notice: inSafeZone
      ? `Camp service ready (Tier ${zoneTier}).`
      : 'Camp services are unavailable outside safe zones.',
  };
}

/**
 * Executes a live economy/crafting service action against an active session.
 * @param {object} session
 * @param {string|{ id: string, [key: string]: any }} action
 * @param {object} [state={}]
 */
export function executeServiceAction(session, action, state = {}) {
  if (!session || typeof session !== 'object') {
    return { ok: false, actionId: null, reason: 'Invalid service session.', session: null };
  }

  const actionObj = typeof action === 'string' ? { id: action } : (action || {});
  const actionId = actionObj.id || actionObj.actionId || null;
  const catalog = SERVICE_ACTIONS[session.roleId];
  if (!catalog || !actionId || !catalog[actionId]) {
    return {
      ok: false,
      actionId,
      reason: `Action "${String(actionId)}" is not available for role "${String(session.roleId)}".`,
      session,
    };
  }

  const context = {
    inSafeZone: session.inSafeZone,
    npcRoleId: session.roleId,
    distance: state.distance,
    interactRadius: state.interactRadius,
  };

  if (session.roleId === 'blacksmith') {
    if (actionId === 'repair_all' || actionId === 'repair_item') {
      const targetSlot = actionId === 'repair_all' ? 'all' : (actionObj.slot || state.slot || 'all');
      const res = repairEquipment({
        equipment: state.equipment,
        bag: state.bag || [],
        gold: state.gold ?? 0,
        targetSlot,
        context,
      });
      return { ...res, actionId, session };
    }
    if (actionId === 'salvage_item') {
      const res = salvageGearItem({
        bag: state.bag || [],
        itemId: actionObj.itemId ?? state.itemId,
        context,
        rng: state.rng || null,
      });
      return { ...res, actionId, session };
    }
    if (actionId === 'upgrade_item') {
      const res = upgradeGearItem({
        equipment: state.equipment || null,
        bag: state.bag || [],
        gold: state.gold ?? 0,
        itemId: actionObj.itemId ?? state.itemId ?? null,
        targetSlot: actionObj.slot ?? state.slot ?? null,
        context,
        rng: state.rng || null,
      });
      return { ...res, actionId, session };
    }
  }

  if (session.roleId === 'equipment_merchant' || session.roleId === 'consumable_merchant') {
    if (actionId === 'buy_gear' || actionId === 'buy_consumable') {
      const catalogId = actionObj.catalogId ?? state.catalogId;
      const catalogEntry = actionObj.catalogEntry ||
        session.stock?.find((entry) => entry.catalogId === catalogId) ||
        null;
      const res = buyMerchantItem({
        bag: state.bag || [],
        gold: state.gold ?? 0,
        catalogEntry,
        qty: actionObj.qty ?? state.qty ?? 1,
        context,
      });
      return { ...res, actionId, session };
    }
    if (actionId === 'sell_item') {
      const res = sellBagItem({
        bag: state.bag || [],
        gold: state.gold ?? 0,
        itemId: actionObj.itemId ?? state.itemId,
        qty: actionObj.qty ?? state.qty ?? 1,
        context,
      });
      return { ...res, actionId, session };
    }
  }

  if (session.roleId === 'gambler' && actionId === 'gamble_gear') {
    const res = gambleGearItem({
      bag: state.bag || [],
      gold: state.gold ?? 0,
      level: state.level ?? session.playerLevel ?? 1,
      classId: state.classId ?? session.classId ?? 'warrior',
      zoneTier: session.zoneTier ?? 1,
      zoneMapIndex: state.zoneMapIndex ?? null,
      context,
      rng: state.rng || null,
    });
    return { ...res, actionId, session };
  }

  if (session.roleId === 'enchanter' && actionId === 'reforge_item') {
    const res = reforgeGearItem({
      equipment: state.equipment || null,
      bag: state.bag || [],
      gold: state.gold ?? 0,
      slot: actionObj.slot ?? state.slot ?? null,
      itemId: actionObj.itemId ?? state.itemId ?? null,
      classId: state.classId ?? session.classId ?? 'warrior',
      context,
      rng: state.rng || null,
    });
    return { ...res, actionId, session };
  }

  if (session.roleId === 'respec_trainer' && actionId === 'respec_skills') {
    const res = respecSkillTree({
      gold: state.gold ?? 0,
      spentPoints: actionObj.spentPoints ?? state.spentPoints ?? 0,
      level: state.level ?? session.playerLevel ?? 1,
      context,
    });
    return { ...res, actionId, session };
  }

  return {
    ok: false,
    actionId,
    reason: `Unhandled service action "${String(actionId)}".`,
    session,
  };
}

/**
 * Legacy compatibility helper for UI callers not yet migrated to executeServiceAction.
 */
export function executeServiceStubAction(session, actionId) {
  if (!session || typeof session !== 'object') {
    return { ok: false, pending: false, actionId: actionId ?? null, message: 'Invalid service session.', session: null };
  }
  const catalog = SERVICE_ACTIONS[session.roleId];
  const action = catalog && actionId ? catalog[actionId] : null;
  if (!action) {
    return {
      ok: false,
      pending: false,
      actionId: actionId ?? null,
      message: `Action "${String(actionId)}" is not available for role "${String(session.roleId)}".`,
      session,
    };
  }
  return {
    ok: true,
    pending: false,
    actionId: action.id,
    label: action.label,
    message: `${action.label}: ${action.description}`,
    session,
  };
}
