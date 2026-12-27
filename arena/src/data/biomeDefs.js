/**
 * Unified Predefined Biome Definitions
 *
 * Single source of truth for biome moods, palettes/labels, default dimensions,
 * spawn pools, and preferred elemental/corruption variants used by `buildZoneDef`.
 */

export const BIOME_ORDER = Object.freeze([
  'meadow',
  'wilds',
  'ruins',
  'caverns',
  'mire',
  'hell',
]);

export const BIOME_DEFS = Object.freeze({
  meadow: Object.freeze({
    id: 'meadow',
    mood: 'meadow',
    label: 'Sunlit Meadows',
    subtitle: 'Open Grasslands & Early Corruption',
    defaultWidth: 52,
    defaultHeight: 52,
    archetypePool: Object.freeze(['slime', 'hopper', 'scavenger']),
    corruptedPool: Object.freeze(['slime', 'hopper']),
    edgeOverlapPool: Object.freeze(['boar', 'bee']),
    bossArchetypeId: 'boss_monarch',
    preferredVariants: Object.freeze(['base', 'blight']),
  }),
  wilds: Object.freeze({
    id: 'wilds',
    mood: 'wilds',
    label: 'Whispering Wilds',
    subtitle: 'Dense Thicket & Feral Packs',
    defaultWidth: 56,
    defaultHeight: 56,
    archetypePool: Object.freeze(['boar', 'bee', 'scavenger', 'slime', 'hopper', 'zombie', 'ts_wolf']),
    corruptedPool: Object.freeze(['boar', 'bee', 'scavenger', 'slime']),
    edgeOverlapPool: Object.freeze(['slime', 'hopper', 'armored_minion']),
    bossArchetypeId: 'boss_monarch',
    preferredVariants: Object.freeze(['base', 'blight']),
  }),
  ruins: Object.freeze({
    id: 'ruins',
    mood: 'ruins',
    label: 'Sunken Ruins',
    subtitle: 'Crumbling Stone & Risen Wardens',
    defaultWidth: 58,
    defaultHeight: 58,
    archetypePool: Object.freeze(['scavenger', 'armored_minion', 'pack_leader', 'priest', 'zombie', 'ts_cleric']),
    corruptedPool: Object.freeze(['scavenger', 'armored_minion', 'pack_leader', 'zombie']),
    edgeOverlapPool: Object.freeze(['boar', 'brute', 'ts_brute']),
    bossArchetypeId: 'boss_monarch',
    preferredVariants: Object.freeze(['base', 'blight', 'abyss']),
  }),
  caverns: Object.freeze({
    id: 'caverns',
    mood: 'caverns',
    label: 'Hollow Caverns',
    subtitle: 'Deep Stone, Frost & Brutal Packs',
    defaultWidth: 60,
    defaultHeight: 60,
    archetypePool: Object.freeze(['scavenger', 'armored_minion', 'pack_leader', 'priest', 'brute', 'zombie', 'boar', 'bee', 'ts_brute', 'ts_wolf', 'ts_cleric']),
    corruptedPool: Object.freeze(['armored_minion', 'pack_leader', 'priest', 'brute', 'zombie', 'boar', 'bee', 'ts_brute', 'ts_wolf']),
    edgeOverlapPool: Object.freeze(['slime', 'ts_warlord']),
    bossArchetypeId: 'boss_monarch',
    preferredVariants: Object.freeze(['cryo', 'blight', 'abyss']),
  }),
  mire: Object.freeze({
    id: 'mire',
    mood: 'mire',
    label: 'Festering Mire',
    subtitle: 'Blighted Swamps & Plagued Swarms',
    defaultWidth: 62,
    defaultHeight: 62,
    archetypePool: Object.freeze(['scavenger', 'armored_minion', 'pack_leader', 'priest', 'brute', 'zombie', 'boar', 'bee', 'ts_brute', 'ts_warlord', 'ts_wolf']),
    corruptedPool: Object.freeze(['slime', 'scavenger', 'armored_minion', 'pack_leader', 'priest', 'brute', 'zombie', 'boar', 'bee', 'ts_warlord', 'ts_wolf']),
    edgeOverlapPool: Object.freeze(['doom_knight', 'abyssal_mage', 'ts_mage']),
    bossArchetypeId: 'boss_monarch',
    preferredVariants: Object.freeze(['blight', 'abyss', 'cryo']),
  }),
  hell: Object.freeze({
    id: 'hell',
    mood: 'hell',
    label: 'Hellforge Depths',
    subtitle: 'Molten Abyss & Dread Legions',
    defaultWidth: 64,
    defaultHeight: 64,
    archetypePool: Object.freeze(['scavenger', 'doom_knight', 'abyssal_mage', 'priest', 'pit_brute', 'brute', 'zombie', 'bee', 'boar', 'ts_warlord', 'ts_mage', 'ts_wolf']),
    corruptedPool: Object.freeze(['scavenger', 'doom_knight', 'abyssal_mage', 'priest', 'pit_brute', 'brute', 'zombie', 'bee', 'boar', 'slime', 'ts_mage', 'ts_warlord', 'ts_wolf']),
    edgeOverlapPool: Object.freeze(['brute', 'zombie', 'hopper']),
    bossArchetypeId: 'boss_monarch',
    preferredVariants: Object.freeze(['pyro', 'abyss', 'cryo']),
  }),
});

/**
 * Resolves a biome definition by ID, defaulting safely to `BIOME_DEFS.meadow`.
 */
export function getBiomeDef(biomeId) {
  if (!biomeId) return BIOME_DEFS.meadow;
  return BIOME_DEFS[biomeId] || BIOME_DEFS.meadow;
}
