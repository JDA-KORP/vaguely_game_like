/**
 * Pure Core Logic Layer: Action Intents & Intent Queue
 * Zero DOM/browser globals — safe for Node.js, workers, and shard servers.
 */

export const INTENT_TYPES = Object.freeze({
  MOVE_TO: 'moveTo',
  CAST_SKILL: 'castSkill',
  BASIC_ATTACK: 'basicAttack',
  SET_TARGET: 'setTarget',
  CLEAR_TARGET: 'clearTarget',
  CONTROL_MODE: 'controlMode',
  EQUIP_ITEM: 'equipItem',
  SALVAGE_ITEM: 'salvageItem',
  UPGRADE_ITEM: 'upgradeItem',
  REPAIR_ITEM: 'repairItem',
  BUY_ITEM: 'buyItem',
  SELL_ITEM: 'sellItem',
});

const VALID_INTENT_TYPES = new Set(Object.values(INTENT_TYPES));
const VALID_CAST_SLOTS = new Set(['primary', 'dash', 0, 1, 2, 3]);
const VALID_CONTROL_MODES = new Set([null, 'wasd', 'click_move']);
const VALID_EQUIP_ACTIONS = new Set(['equip', 'unequip']);

function isNonEmptyString(val) {
  return typeof val === 'string' && val.trim().length > 0;
}

/**
 * Validates that an intent object has a known type and well-formed payload.
 * @param {object} intent
 * @returns {boolean}
 */
export function isValidIntent(intent) {
  if (!intent || typeof intent !== 'object') return false;
  if (!VALID_INTENT_TYPES.has(intent.type)) return false;

  switch (intent.type) {
    case INTENT_TYPES.MOVE_TO:
      return Number.isFinite(intent.x) && Number.isFinite(intent.y);
    case INTENT_TYPES.CAST_SKILL:
      return VALID_CAST_SLOTS.has(intent.slot);
    case INTENT_TYPES.BASIC_ATTACK:
      return (
        (intent.x == null || Number.isFinite(intent.x)) &&
        (intent.y == null || Number.isFinite(intent.y)) &&
        (intent.targetId == null || typeof intent.targetId === 'string')
      );
    case INTENT_TYPES.SET_TARGET:
      return typeof intent.cycle === 'boolean';
    case INTENT_TYPES.CLEAR_TARGET:
      return true;
    case INTENT_TYPES.CONTROL_MODE:
      return VALID_CONTROL_MODES.has(intent.mode ?? null);
    case INTENT_TYPES.EQUIP_ITEM: {
      if (!VALID_EQUIP_ACTIONS.has(intent.action)) return false;
      if (intent.action === 'equip') return isNonEmptyString(intent.itemId);
      return isNonEmptyString(intent.slot);
    }
    case INTENT_TYPES.SALVAGE_ITEM:
      return isNonEmptyString(intent.itemId);
    case INTENT_TYPES.UPGRADE_ITEM:
      return isNonEmptyString(intent.itemId) || isNonEmptyString(intent.slot);
    case INTENT_TYPES.REPAIR_ITEM:
      return intent.slot === 'all' || isNonEmptyString(intent.slot);
    case INTENT_TYPES.BUY_ITEM:
      return (
        isNonEmptyString(intent.catalogId) &&
        (intent.qty === undefined || (Number.isInteger(intent.qty) && intent.qty >= 1))
      );
    case INTENT_TYPES.SELL_ITEM:
      return (
        isNonEmptyString(intent.itemId) &&
        (intent.qty === undefined || (Number.isInteger(intent.qty) && intent.qty >= 1))
      );
    default:
      return false;
  }
}

/**
 * @param {number} x
 * @param {number} y
 * @param {{ continuous?: boolean }} [opts]
 */
export function createMoveToIntent(x, y, opts = {}) {
  return {
    type: INTENT_TYPES.MOVE_TO,
    x: Number(x),
    y: Number(y),
    continuous: Boolean(opts.continuous),
  };
}

/**
 * @param {'primary'|'dash'|0|1|2|3} slot
 * @param {{ targetId?: string|null, x?: number|null, y?: number|null }|null} [aim]
 */
export function createCastSkillIntent(slot, aim = null) {
  return {
    type: INTENT_TYPES.CAST_SKILL,
    slot,
    targetId: aim?.targetId ?? null,
    x: aim?.x ?? null,
    y: aim?.y ?? null,
  };
}

/**
 * @param {{ x?: number|null, y?: number|null, targetId?: string|null }} [aim]
 */
export function createBasicAttackIntent({ x = null, y = null, targetId = null } = {}) {
  return {
    type: INTENT_TYPES.BASIC_ATTACK,
    x: x == null ? null : Number(x),
    y: y == null ? null : Number(y),
    targetId: targetId ?? null,
  };
}

/**
 * @param {string|null} [targetId=null]
 * @param {{ cycle?: boolean }} [opts]
 */
export function createSetTargetIntent(targetId = null, opts = {}) {
  return {
    type: INTENT_TYPES.SET_TARGET,
    targetId: targetId ?? null,
    cycle: Boolean(opts.cycle),
  };
}

export function createClearTargetIntent() {
  return {
    type: INTENT_TYPES.CLEAR_TARGET,
  };
}

/**
 * @param {'wasd'|'click_move'|null} [mode=null]
 */
export function createControlModeIntent(mode = null) {
  return {
    type: INTENT_TYPES.CONTROL_MODE,
    mode: mode ?? null,
  };
}

/**
 * @param {string|null} itemId
 * @param {{ slot?: string|null, action?: 'equip'|'unequip' }} [opts]
 */
export function createEquipItemIntent(itemId, opts = {}) {
  return {
    type: INTENT_TYPES.EQUIP_ITEM,
    itemId: itemId ?? null,
    slot: opts.slot ?? null,
    action: opts.action || 'equip',
  };
}

/**
 * @param {string} itemId
 */
export function createSalvageItemIntent(itemId) {
  return {
    type: INTENT_TYPES.SALVAGE_ITEM,
    itemId,
  };
}

/**
 * @param {{ itemId?: string|null, slot?: string|null }} [opts]
 */
export function createUpgradeItemIntent({ itemId = null, slot = null } = {}) {
  return {
    type: INTENT_TYPES.UPGRADE_ITEM,
    itemId: itemId ?? null,
    slot: slot ?? null,
  };
}

/**
 * @param {string} [slot='all']
 */
export function createRepairItemIntent(slot = 'all') {
  return {
    type: INTENT_TYPES.REPAIR_ITEM,
    slot: slot || 'all',
  };
}

/**
 * @param {string} catalogId
 * @param {number} [qty=1]
 */
export function createBuyItemIntent(catalogId, qty = 1) {
  return {
    type: INTENT_TYPES.BUY_ITEM,
    catalogId,
    qty: Math.max(1, Math.floor(Number(qty) || 1)),
  };
}

/**
 * @param {string} itemId
 * @param {number} [qty=1]
 */
export function createSellItemIntent(itemId, qty = 1) {
  return {
    type: INTENT_TYPES.SELL_ITEM,
    itemId,
    qty: Math.max(1, Math.floor(Number(qty) || 1)),
  };
}

/**
 * Deterministic FIFO buffer for action intents consumed during simulation steps.
 */
export class IntentQueue {
  constructor() {
    this._queue = [];
  }

  enqueue(intent) {
    if (!intent || !VALID_INTENT_TYPES.has(intent.type)) {
      throw new TypeError(`Invalid intent type: ${intent?.type}`);
    }
    if (!isValidIntent(intent)) {
      throw new TypeError(`Malformed intent payload for type: ${intent.type}`);
    }
    this._queue.push(intent);
    return intent;
  }

  drain() {
    if (this._queue.length === 0) return [];
    const drained = this._queue;
    this._queue = [];
    return drained;
  }

  peek() {
    return this._queue.slice();
  }

  clear() {
    this._queue.length = 0;
  }

  get size() {
    return this._queue.length;
  }
}

/**
 * Routes an intent to an IntentQueue, a handler function, or an engine with applyIntent().
 * @param {IntentQueue|Function|{ applyIntent: Function }} target
 * @param {object} intent
 */
export function dispatchIntent(target, intent) {
  if (!target || !intent) return null;
  if (typeof target.enqueue === 'function') {
    return target.enqueue(intent);
  }
  if (typeof target.applyIntent === 'function') {
    return target.applyIntent(intent);
  }
  if (typeof target === 'function') {
    return target(intent);
  }
  throw new TypeError('dispatchIntent target must be an IntentQueue, function, or { applyIntent }');
}
