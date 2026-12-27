/**
 * Pluggable Save Spot / Home Base Templates
 *
 * Decouples "what a safe base is" from "which map it lives on".
 * Any procedural zone can attach a `baseTemplateId` to stamp a safe core /
 * waypoint without coupling camp logic to `prontera_hub`.
 */

export const BASE_TEMPLATES = Object.freeze({
  prontera_plaza: Object.freeze({
    id: 'prontera_plaza',
    label: 'Prontera Sanctuary',
    safeRadius: 8.4,
    isWaypoint: true,
    combatEnabled: false,
    campMood: 'hub',
    services: Object.freeze(['blacksmith', 'merchant', 'healer', 'stash']),
  }),
  frontier_outpost: Object.freeze({
    id: 'frontier_outpost',
    label: 'Frontier Outpost',
    safeRadius: 7.2,
    isWaypoint: true,
    combatEnabled: true,
    campMood: 'ruins',
    services: Object.freeze(['blacksmith', 'merchant', 'stash']),
  }),
  abyssal_waystation: Object.freeze({
    id: 'abyssal_waystation',
    label: 'Abyssal Waystation',
    safeRadius: 7.0,
    isWaypoint: true,
    combatEnabled: true,
    campMood: 'hell',
    services: Object.freeze(['blacksmith', 'merchant', 'stash']),
  }),
});

const CUSTOM_BASE_TEMPLATES = new Map();

/**
 * Registers or overrides a custom save-spot / home-base template at runtime.
 */
export function registerBaseTemplate(id, def) {
  const key = String(id || '').trim();
  if (!key) {
    throw new Error('registerBaseTemplate requires a non-empty id');
  }
  const normalized = Object.freeze({
    id: key,
    label: String(def?.label || key),
    safeRadius: Number.isFinite(def?.safeRadius) ? def.safeRadius : 7.0,
    isWaypoint: def?.isWaypoint !== false,
    combatEnabled: def?.combatEnabled !== false,
    campMood: String(def?.campMood || 'hub'),
    services: Object.freeze(Array.isArray(def?.services) ? [...def.services] : ['blacksmith', 'merchant', 'stash']),
  });
  CUSTOM_BASE_TEMPLATES.set(key, normalized);
  return normalized;
}

/**
 * Looks up a base template by ID (custom registrations take precedence).
 */
export function getBaseTemplate(id) {
  if (!id) return null;
  const key = String(id);
  return CUSTOM_BASE_TEMPLATES.get(key) || BASE_TEMPLATES[key] || null;
}

/**
 * Lists all built-in and custom-registered base templates.
 */
export function listBaseTemplates() {
  const merged = new Map();
  for (const [k, v] of Object.entries(BASE_TEMPLATES)) {
    merged.set(k, v);
  }
  for (const [k, v] of CUSTOM_BASE_TEMPLATES.entries()) {
    merged.set(k, v);
  }
  return Array.from(merged.values());
}
