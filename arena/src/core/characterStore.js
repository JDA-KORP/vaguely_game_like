/**
 * Character Roster & Persistent Save Retention Store (localStorage)
 * Supports up to 8 saved hero slots with full gear, bag, skills, level, gold,
 * zone progression, and auto-save retention.
 */

import { CLASS_DEFS } from '../skills.js';
import {
  EQUIP_SLOTS,
  createStarterEquipment,
  createStarterBag,
  createClassStarterHandItem,
  isItemCompatibleWithClass,
} from '../gear.js';
import { DEFAULT_ZONE_ID } from '../maps.js';
import { createProgressionState } from './progression.js';

export const ROSTER_STORAGE_KEY = 'siegeforge16_character_roster_v1';
export const MAX_CHARACTER_SLOTS = 8;

const CLASS_NAME_POOLS = {
  warrior: ['Vaelor', 'Krag', 'Thane', 'Brann', 'Torin', 'Garrick'],
  ranger: ['Lyra', 'Sylvan', 'Kaelen', 'Rowan', 'Fiora', 'Bram'],
  witch: ['Morwen', 'Nyx', 'Vespera', 'Selene', 'Circe', 'Orla'],
  cleric: ['Aurelia', 'Alden', 'Seraph', 'Cedric', 'Elara', 'Cassian'],
  assassin: ['Vex', 'Kestrel', 'Shade', 'Nira', 'Corvus', 'Sable'],
  necromancer: ['Malakor', 'Vayne', 'Oswin', 'Mirella', 'Dorian', 'Zarek'],
  paladin: ['Gideon', 'Valeria', 'Roland', 'Alistair', 'Beatrix', 'Lucian'],
};

function safeClone(val) {
  try {
    return JSON.parse(JSON.stringify(val));
  } catch {
    return null;
  }
}

function getStorage() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function sanitizeHeroName(rawName, classId = 'warrior') {
  const cleaned = String(rawName || '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 20);
  if (cleaned.length > 0) return cleaned;
  return suggestHeroName(classId);
}

export function suggestHeroName(classId = 'warrior', avoidName = '') {
  const pool = CLASS_NAME_POOLS[classId] || CLASS_NAME_POOLS.warrior;
  const filtered = pool.filter((n) => n !== avoidName);
  const src = filtered.length > 0 ? filtered : pool;
  return src[Math.floor(Math.random() * src.length)] || 'Adventurer';
}

export function buildInitialEquipmentForClass(classId = 'warrior') {
  const eq = createStarterEquipment();
  for (const slot of ['MainHand', 'OffHand']) {
    if (!eq[slot] || !isItemCompatibleWithClass(eq[slot], classId)) {
      eq[slot] = createClassStarterHandItem(classId, slot, 1);
    }
  }
  return eq;
}

export function loadRoster() {
  const fallback = { version: 1, lastCharacterId: null, characters: [] };
  const storage = getStorage();
  if (!storage) return fallback;
  try {
    const raw = storage.getItem(ROSTER_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.characters)) {
      return fallback;
    }
    const validChars = parsed.characters
      .filter((c) => c && typeof c === 'object' && c.id && CLASS_DEFS[c.classId])
      .slice(0, MAX_CHARACTER_SLOTS);
    const lastId = validChars.some((c) => c.id === parsed.lastCharacterId)
      ? parsed.lastCharacterId
      : validChars[0]?.id || null;
    return {
      version: 1,
      lastCharacterId: lastId,
      characters: validChars,
    };
  } catch {
    return fallback;
  }
}

export function saveRoster(roster) {
  const storage = getStorage();
  if (!storage || !roster) return false;
  try {
    const payload = {
      version: 1,
      lastCharacterId: roster.lastCharacterId || null,
      characters: Array.isArray(roster.characters)
        ? roster.characters.slice(0, MAX_CHARACTER_SLOTS)
        : [],
    };
    storage.setItem(ROSTER_STORAGE_KEY, JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}

export function listCharacters() {
  const roster = loadRoster();
  return [...roster.characters].sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
}

export function getCharacterById(id) {
  if (!id) return null;
  const roster = loadRoster();
  return roster.characters.find((c) => c.id === id) || null;
}

export function getLastCharacterId() {
  return loadRoster().lastCharacterId;
}

export function setLastCharacterId(id) {
  const roster = loadRoster();
  roster.lastCharacterId = id || null;
  saveRoster(roster);
}

export function createCharacterRecord({ name, classId = 'warrior', progressionMode = true } = {}) {
  const validClassId = CLASS_DEFS[classId] ? classId : 'warrior';
  const now = Date.now();
  const id = `hero_${now}_${Math.random().toString(36).slice(2, 7)}`;
  const isLive = Boolean(progressionMode);
  const record = {
    id,
    name: sanitizeHeroName(name, validClassId),
    classId: validClassId,
    createdAt: now,
    updatedAt: now,
    playTimeSec: 0,
    level: 1,
    xp: 0,
    xpNext: 160,
    hp: 120,
    maxHp: 120,
    gold: 250,
    kills: 0,
    wave: 1,
    progressionMode: isLive,
    progressionState: createProgressionState({ mode: isLive ? 'live' : 'sandbox' }),
    currentZoneId: DEFAULT_ZONE_ID,
    controlMode: 'wasd',
    rangerPetKey: 'falcon',
    equipment: safeClone(buildInitialEquipmentForClass(validClassId)) || {},
    bag: safeClone(createStarterBag()) || [],
    clearedDens: [],
    loadouts: null,
    skillTreeRanks: null,
  };

  const roster = loadRoster();
  if (roster.characters.length >= MAX_CHARACTER_SLOTS) {
    return { ok: false, reason: `Maximum ${MAX_CHARACTER_SLOTS} characters reached. Delete a slot first.` };
  }
  roster.characters.unshift(record);
  roster.lastCharacterId = record.id;
  saveRoster(roster);
  return { ok: true, character: record };
}

export function upsertCharacter(record) {
  if (!record || !record.id || !CLASS_DEFS[record.classId]) return null;
  const clean = safeClone(record);
  if (!clean) return null;
  clean.updatedAt = Date.now();

  const roster = loadRoster();
  const idx = roster.characters.findIndex((c) => c.id === clean.id);
  if (idx >= 0) {
    clean.createdAt = roster.characters[idx].createdAt || clean.createdAt || clean.updatedAt;
    roster.characters[idx] = clean;
  } else {
    if (roster.characters.length >= MAX_CHARACTER_SLOTS) return null;
    roster.characters.unshift(clean);
  }
  roster.lastCharacterId = clean.id;
  saveRoster(roster);
  return clean;
}

export function deleteCharacter(id) {
  if (!id) return false;
  const roster = loadRoster();
  const next = roster.characters.filter((c) => c.id !== id);
  if (next.length === roster.characters.length) return false;
  roster.characters = next;
  if (roster.lastCharacterId === id) {
    const sorted = [...next].sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
    roster.lastCharacterId = sorted[0]?.id || null;
  }
  saveRoster(roster);
  return true;
}

export function countEquippedSlots(equipment) {
  if (!equipment || typeof equipment !== 'object') return 0;
  return EQUIP_SLOTS.reduce((acc, s) => acc + (equipment[s] ? 1 : 0), 0);
}

export function formatRelativeTime(ts) {
  if (!ts || !Number.isFinite(ts)) return 'Just now';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 45) return 'Just now';
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(ts).toLocaleDateString();
}
