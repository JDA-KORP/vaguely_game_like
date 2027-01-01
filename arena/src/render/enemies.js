/**
 * Procedural Multi-Part Pixel-Art Enemy Renderer
 *
 * Browser/Canvas-only module. Renders every enemy lineage, 3–4 stage
 * metamorphosis form, corrupted variant, modifier/aura roll, and zone boss
 * with crisp 4-tone pixel shading, articulated limbs/weapons, and real-world
 * proportions calibrated against HERO_HEIGHT_M (1.78m) from worldScale.js.
 */

import { HERO_HEIGHT_M, RENDER_PX_PER_METER } from './renderScale.js';
import { bumpAssetVersion } from './assetVersion.js';
import roseGelUrl from '../../assets/sprites/map1/rose_gel.webp';
import roseGelStrip4Url from '../../assets/sprites/map1/rose_gel_strip4.webp';
import roseGelBackStrip4Url from '../../assets/sprites/map1/rose_gel_back_strip4.webp';
import mintGelUrl from '../../assets/sprites/map1/mint_gel.webp';
import mintGelStrip4Url from '../../assets/sprites/map1/mint_gel_strip4.webp';
import mintGelBackStrip4Url from '../../assets/sprites/map1/mint_gel_back_strip4.webp';
import meadowCritterUrl from '../../assets/sprites/map1/meadow_critter.webp';
import meadowCritterStrip4Url from '../../assets/sprites/map1/meadow_critter_strip4.webp';
import meadowCritterBackStrip4Url from '../../assets/sprites/map1/meadow_critter_back_strip4.webp';
import taintedGelUrl from '../../assets/sprites/map1/tainted_gel.webp';
import taintedGelStrip4Url from '../../assets/sprites/map1/tainted_gel_strip4.webp';
import taintedGelBackStrip4Url from '../../assets/sprites/map1/tainted_gel_back_strip4.webp';
import possessedBlightedGelUrl from '../../assets/sprites/map1/possessed_blighted_gel.webp';
import possessedBlightedGelStrip4Url from '../../assets/sprites/map1/possessed_blighted_gel_strip4.webp';
import possessedBlightedGelBackStrip4Url from '../../assets/sprites/map1/possessed_blighted_gel_back_strip4.webp';
import earlyEdgeHellScabUrl from '../../assets/sprites/map1/early_edge_hell_scab.webp';
import earlyEdgeHellScabStrip4Url from '../../assets/sprites/map1/early_edge_hell_scab_strip4.webp';
import earlyEdgeHellScabBackStrip4Url from '../../assets/sprites/map1/early_edge_hell_scab_back_strip4.webp';
import clericFrontUrl from '../../assets/sprites/enemies/cleric_front.webp';
import clericStrip4Url from '../../assets/sprites/enemies/cleric_strip4.webp';
import clericBackStrip4Url from '../../assets/sprites/enemies/cleric_back_strip4.webp';
import bruteFrontUrl from '../../assets/sprites/enemies/brute_front.webp';
import tsBruteStrip4Url from '../../assets/sprites/enemies/ts_brute_strip4.webp';
import tsBruteBackStrip4Url from '../../assets/sprites/enemies/ts_brute_back_strip4.webp';
import warlordFrontUrl from '../../assets/sprites/enemies/warlord_front.webp';
import warlordStrip4Url from '../../assets/sprites/enemies/warlord_strip4.webp';
import warlordBackStrip4Url from '../../assets/sprites/enemies/warlord_back_strip4.webp';
import tsMageUrl from '../../assets/sprites/enemies/mage.webp';
import tsMageStrip4Url from '../../assets/sprites/enemies/mage_strip4.webp';
import tsMageBackStrip4Url from '../../assets/sprites/enemies/mage_back_strip4.webp';
import tsWolfUrl from '../../assets/sprites/enemies/wolf.webp';
import tsWolfStrip4Url from '../../assets/sprites/enemies/wolf_strip4.webp';
import tsWolfBackStrip4Url from '../../assets/sprites/enemies/wolf_back_strip4.webp';
import boarUrl from '../../assets/sprites/enemies/boar.webp';
import boarStrip4Url from '../../assets/sprites/enemies/boar_strip4.webp';
import boarBackStrip4Url from '../../assets/sprites/enemies/boar_back_strip4.webp';
import beeUrl from '../../assets/sprites/enemies/bee.webp';
import beeStrip4Url from '../../assets/sprites/enemies/bee_strip4.webp';
import beeBackStrip4Url from '../../assets/sprites/enemies/bee_back_strip4.webp';
import scavengerUrl from '../../assets/sprites/enemies/scavenger.webp';
import scavengerStrip4Url from '../../assets/sprites/enemies/scavenger_strip4.webp';
import scavengerBackStrip4Url from '../../assets/sprites/enemies/scavenger_back_strip4.webp';
import hellHoundUrl from '../../assets/sprites/enemies/hell_hound.webp';
import hellHoundStrip4Url from '../../assets/sprites/enemies/hell_hound_strip4.webp';
import hellHoundBackStrip4Url from '../../assets/sprites/enemies/hell_hound_back_strip4.webp';
import demonicSlugUrl from '../../assets/sprites/enemies/demonic_slug.webp';
import demonicSlugStrip4Url from '../../assets/sprites/enemies/demonic_slug_strip4.webp';
import demonicSlugBackStrip4Url from '../../assets/sprites/enemies/demonic_slug_back_strip4.webp';
import hopperCorruptUrl from '../../assets/sprites/enemies/hopper_corrupt.webp';
import hopperCorruptStrip4Url from '../../assets/sprites/enemies/hopper_corrupt_strip4.webp';
import hopperCorruptBackStrip4Url from '../../assets/sprites/enemies/hopper_corrupt_back_strip4.webp';
import zombieUrl from '../../assets/sprites/enemies/zombie.webp';
import zombieStrip4Url from '../../assets/sprites/enemies/zombie_strip4.webp';
import zombieBackStrip4Url from '../../assets/sprites/enemies/zombie_back_strip4.webp';
import armoredMinionUrl from '../../assets/sprites/enemies/armored_minion.webp';
import armoredMinionStrip4Url from '../../assets/sprites/enemies/armored_minion_strip4.webp';
import armoredMinionBackStrip4Url from '../../assets/sprites/enemies/armored_minion_back_strip4.webp';
import goblinUrl from '../../assets/sprites/enemies/goblin.webp';
import goblinStrip4Url from '../../assets/sprites/enemies/goblin_strip4.webp';
import goblinBackStrip4Url from '../../assets/sprites/enemies/goblin_back_strip4.webp';
import packLeaderUrl from '../../assets/sprites/enemies/pack_leader.webp';
import packLeaderStrip4Url from '../../assets/sprites/enemies/pack_leader_strip4.webp';
import packLeaderBackStrip4Url from '../../assets/sprites/enemies/pack_leader_back_strip4.webp';
import priestUrl from '../../assets/sprites/enemies/priest.webp';
import priestStrip4Url from '../../assets/sprites/enemies/priest_strip4.webp';
import priestBackStrip4Url from '../../assets/sprites/enemies/priest_back_strip4.webp';
import bruteUrl from '../../assets/sprites/enemies/brute.webp';
import bruteStrip4Url from '../../assets/sprites/enemies/brute_strip4.webp';
import bruteBackStrip4Url from '../../assets/sprites/enemies/brute_back_strip4.webp';
import doomKnightUrl from '../../assets/sprites/enemies/doom_knight.webp';
import doomKnightStrip4Url from '../../assets/sprites/enemies/doom_knight_strip4.webp';
import doomKnightBackStrip4Url from '../../assets/sprites/enemies/doom_knight_back_strip4.webp';
import abyssalMageUrl from '../../assets/sprites/enemies/abyssal_mage.webp';
import abyssalMageStrip4Url from '../../assets/sprites/enemies/abyssal_mage_strip4.webp';
import abyssalMageBackStrip4Url from '../../assets/sprites/enemies/abyssal_mage_back_strip4.webp';
import pitBruteUrl from '../../assets/sprites/enemies/pit_brute.webp';
import pitBruteStrip4Url from '../../assets/sprites/enemies/pit_brute_strip4.webp';
import pitBruteBackStrip4Url from '../../assets/sprites/enemies/pit_brute_back_strip4.webp';
import bossMonarchUrl from '../../assets/sprites/enemies/boss_monarch.webp';
import bossMonarchStrip4Url from '../../assets/sprites/enemies/boss_monarch_strip4.webp';
import bossMonarchBackStrip4Url from '../../assets/sprites/enemies/boss_monarch_back_strip4.webp';
import golemUrl from '../../assets/sprites/enemies/golem.webp';
import golemStrip4Url from '../../assets/sprites/enemies/golem_strip4.webp';
import golemBackStrip4Url from '../../assets/sprites/enemies/golem_back_strip4.webp';
import wraithUrl from '../../assets/sprites/enemies/wraith.webp';
import wraithStrip4Url from '../../assets/sprites/enemies/wraith_strip4.webp';
import wraithBackStrip4Url from '../../assets/sprites/enemies/wraith_back_strip4.webp';
import beeCorruptUrl from '../../assets/sprites/enemies/bee_corrupt.webp';
import beeCorruptStrip4Url from '../../assets/sprites/enemies/bee_corrupt_strip4.webp';
import beeCorruptBackStrip4Url from '../../assets/sprites/enemies/bee_corrupt_back_strip4.webp';
import beeCorrupt2Url from '../../assets/sprites/enemies/bee_corrupt2.webp';
import beeCorrupt2Strip4Url from '../../assets/sprites/enemies/bee_corrupt2_strip4.webp';
import beeCorrupt2BackStrip4Url from '../../assets/sprites/enemies/bee_corrupt2_back_strip4.webp';
import beeMorphUrl from '../../assets/sprites/enemies/bee_morph.webp';
import beeMorphStrip4Url from '../../assets/sprites/enemies/bee_morph_strip4.webp';
import beeMorphBackStrip4Url from '../../assets/sprites/enemies/bee_morph_back_strip4.webp';
import boarCorruptUrl from '../../assets/sprites/enemies/boar_corrupt.webp';
import boarCorruptStrip4Url from '../../assets/sprites/enemies/boar_corrupt_strip4.webp';
import boarCorruptBackStrip4Url from '../../assets/sprites/enemies/boar_corrupt_back_strip4.webp';
import boarMorphUrl from '../../assets/sprites/enemies/boar_morph.webp';
import boarMorphStrip4Url from '../../assets/sprites/enemies/boar_morph_strip4.webp';
import boarMorphBackStrip4Url from '../../assets/sprites/enemies/boar_morph_back_strip4.webp';
import bruteCorruptUrl from '../../assets/sprites/enemies/brute_corrupt.webp';
import bruteCorruptStrip4Url from '../../assets/sprites/enemies/brute_corrupt_strip4.webp';
import bruteCorruptBackStrip4Url from '../../assets/sprites/enemies/brute_corrupt_back_strip4.webp';
import bruteBlightUrl from '../../assets/sprites/enemies/brute_blight.webp';
import bruteBlightStrip4Url from '../../assets/sprites/enemies/brute_blight_strip4.webp';
import bruteBlightBackStrip4Url from '../../assets/sprites/enemies/brute_blight_back_strip4.webp';
import bruteIceUrl from '../../assets/sprites/enemies/brute_ice.webp';
import bruteIceStrip4Url from '../../assets/sprites/enemies/brute_ice_strip4.webp';
import bruteIceBackStrip4Url from '../../assets/sprites/enemies/brute_ice_back_strip4.webp';
import monarchCorruptUrl from '../../assets/sprites/enemies/monarch_corrupt.webp';
import monarchCorruptStrip4Url from '../../assets/sprites/enemies/monarch_corrupt_strip4.webp';
import monarchCorruptBackStrip4Url from '../../assets/sprites/enemies/monarch_corrupt_back_strip4.webp';
import monarchBlightUrl from '../../assets/sprites/enemies/monarch_blight.webp';
import monarchBlightStrip4Url from '../../assets/sprites/enemies/monarch_blight_strip4.webp';
import monarchBlightBackStrip4Url from '../../assets/sprites/enemies/monarch_blight_back_strip4.webp';
import monarchIceUrl from '../../assets/sprites/enemies/monarch_ice.webp';
import monarchIceStrip4Url from '../../assets/sprites/enemies/monarch_ice_strip4.webp';
import monarchIceBackStrip4Url from '../../assets/sprites/enemies/monarch_ice_back_strip4.webp';
import doomKnightCorruptUrl from '../../assets/sprites/enemies/doom_knight_corrupt.webp';
import doomKnightCorruptStrip4Url from '../../assets/sprites/enemies/doom_knight_corrupt_strip4.webp';
import doomKnightCorruptBackStrip4Url from '../../assets/sprites/enemies/doom_knight_corrupt_back_strip4.webp';
import hellHoundCorruptUrl from '../../assets/sprites/enemies/hell_hound_corrupt.webp';
import hellHoundCorruptStrip4Url from '../../assets/sprites/enemies/hell_hound_corrupt_strip4.webp';
import hellHoundCorruptBackStrip4Url from '../../assets/sprites/enemies/hell_hound_corrupt_back_strip4.webp';
import hellHoundCorrupt2Url from '../../assets/sprites/enemies/hell_hound_corrupt2.webp';
import hellHoundCorrupt2Strip4Url from '../../assets/sprites/enemies/hell_hound_corrupt2_strip4.webp';
import hellHoundCorrupt2BackStrip4Url from '../../assets/sprites/enemies/hell_hound_corrupt2_back_strip4.webp';
import hellHoundMorphUrl from '../../assets/sprites/enemies/hell_hound_morph.webp';
import hellHoundMorphStrip4Url from '../../assets/sprites/enemies/hell_hound_morph_strip4.webp';
import hellHoundMorphBackStrip4Url from '../../assets/sprites/enemies/hell_hound_morph_back_strip4.webp';
import packLeaderCorruptUrl from '../../assets/sprites/enemies/pack_leader_corrupt.webp';
import packLeaderCorruptStrip4Url from '../../assets/sprites/enemies/pack_leader_corrupt_strip4.webp';
import packLeaderCorruptBackStrip4Url from '../../assets/sprites/enemies/pack_leader_corrupt_back_strip4.webp';
import priestCorruptUrl from '../../assets/sprites/enemies/priest_corrupt.webp';
import priestCorruptStrip4Url from '../../assets/sprites/enemies/priest_corrupt_strip4.webp';
import priestCorruptBackStrip4Url from '../../assets/sprites/enemies/priest_corrupt_back_strip4.webp';
import priestCorrupt2Url from '../../assets/sprites/enemies/priest_corrupt2.webp';
import priestCorrupt2Strip4Url from '../../assets/sprites/enemies/priest_corrupt2_strip4.webp';
import priestCorrupt2BackStrip4Url from '../../assets/sprites/enemies/priest_corrupt2_back_strip4.webp';
import priestCorrupt3Url from '../../assets/sprites/enemies/priest_corrupt3.webp';
import priestCorrupt3Strip4Url from '../../assets/sprites/enemies/priest_corrupt3_strip4.webp';
import priestCorrupt3BackStrip4Url from '../../assets/sprites/enemies/priest_corrupt3_back_strip4.webp';
import priestMorphUrl from '../../assets/sprites/enemies/priest_morph.webp';
import priestMorphStrip4Url from '../../assets/sprites/enemies/priest_morph_strip4.webp';
import priestMorphBackStrip4Url from '../../assets/sprites/enemies/priest_morph_back_strip4.webp';
import wolfCorruptUrl from '../../assets/sprites/enemies/wolf_corrupt.webp';
import wolfCorruptStrip4Url from '../../assets/sprites/enemies/wolf_corrupt_strip4.webp';
import wolfCorruptBackStrip4Url from '../../assets/sprites/enemies/wolf_corrupt_back_strip4.webp';
import wolfCorrupt2Url from '../../assets/sprites/enemies/wolf_corrupt2.webp';
import wolfCorrupt2Strip4Url from '../../assets/sprites/enemies/wolf_corrupt2_strip4.webp';
import wolfCorrupt2BackStrip4Url from '../../assets/sprites/enemies/wolf_corrupt2_back_strip4.webp';
import wolfMorphUrl from '../../assets/sprites/enemies/wolf_morph.webp';
import wolfMorphStrip4Url from '../../assets/sprites/enemies/wolf_morph_strip4.webp';
import wolfMorphBackStrip4Url from '../../assets/sprites/enemies/wolf_morph_back_strip4.webp';
import zombieCorruptUrl from '../../assets/sprites/enemies/zombie_corrupt.webp';
import zombieCorruptStrip4Url from '../../assets/sprites/enemies/zombie_corrupt_strip4.webp';
import zombieCorruptBackStrip4Url from '../../assets/sprites/enemies/zombie_corrupt_back_strip4.webp';
import zombieBlightUrl from '../../assets/sprites/enemies/zombie_blight.webp';
import zombieBlightStrip4Url from '../../assets/sprites/enemies/zombie_blight_strip4.webp';
import zombieBlightBackStrip4Url from '../../assets/sprites/enemies/zombie_blight_back_strip4.webp';
import zombieIceUrl from '../../assets/sprites/enemies/zombie_ice.webp';
import zombieIceStrip4Url from '../../assets/sprites/enemies/zombie_ice_strip4.webp';
import zombieIceBackStrip4Url from '../../assets/sprites/enemies/zombie_ice_back_strip4.webp';
import zombieCorrupt2Url from '../../assets/sprites/enemies/zombie_corrupt2.webp';
import zombieCorrupt2Strip4Url from '../../assets/sprites/enemies/zombie_corrupt2_strip4.webp';
import zombieCorrupt2BackStrip4Url from '../../assets/sprites/enemies/zombie_corrupt2_back_strip4.webp';
import pigBeltedUrl from '../../assets/sprites/enemies/pig_belted.webp';
import pigBeltedStrip4Url from '../../assets/sprites/enemies/pig_belted_strip4.webp';
import pigBeltedBackStrip4Url from '../../assets/sprites/enemies/pig_belted_back_strip4.webp';
import pigBeltedBruisedUrl from '../../assets/sprites/enemies/pig_belted_bruised.webp';
import pigBeltedBruisedStrip4Url from '../../assets/sprites/enemies/pig_belted_bruised_strip4.webp';
import pigBeltedBruisedBackStrip4Url from '../../assets/sprites/enemies/pig_belted_bruised_back_strip4.webp';
import pigBeltedCorruptUrl from '../../assets/sprites/enemies/pig_belted_corrupt.webp';
import pigBeltedCorruptStrip4Url from '../../assets/sprites/enemies/pig_belted_corrupt_strip4.webp';
import pigBeltedCorruptBackStrip4Url from '../../assets/sprites/enemies/pig_belted_corrupt_back_strip4.webp';
import pigBeltedCorrupt2Url from '../../assets/sprites/enemies/pig_belted_corrupt2.webp';
import pigBeltedCorrupt2Strip4Url from '../../assets/sprites/enemies/pig_belted_corrupt2_strip4.webp';
import pigBeltedCorrupt2BackStrip4Url from '../../assets/sprites/enemies/pig_belted_corrupt2_back_strip4.webp';
import pigSpottedUrl from '../../assets/sprites/enemies/pig_spotted.webp';
import pigSpottedStrip4Url from '../../assets/sprites/enemies/pig_spotted_strip4.webp';
import pigSpottedBackStrip4Url from '../../assets/sprites/enemies/pig_spotted_back_strip4.webp';
import pigSpottedBruisedUrl from '../../assets/sprites/enemies/pig_spotted_bruised.webp';
import pigSpottedBruisedStrip4Url from '../../assets/sprites/enemies/pig_spotted_bruised_strip4.webp';
import pigSpottedBruisedBackStrip4Url from '../../assets/sprites/enemies/pig_spotted_bruised_back_strip4.webp';
import pigSpottedCorruptUrl from '../../assets/sprites/enemies/pig_spotted_corrupt.webp';
import pigSpottedCorruptStrip4Url from '../../assets/sprites/enemies/pig_spotted_corrupt_strip4.webp';
import pigSpottedCorruptBackStrip4Url from '../../assets/sprites/enemies/pig_spotted_corrupt_back_strip4.webp';
import pigSpottedCorrupt2Url from '../../assets/sprites/enemies/pig_spotted_corrupt2.webp';
import pigSpottedCorrupt2Strip4Url from '../../assets/sprites/enemies/pig_spotted_corrupt2_strip4.webp';
import pigSpottedCorrupt2BackStrip4Url from '../../assets/sprites/enemies/pig_spotted_corrupt2_back_strip4.webp';
import pigSproutUrl from '../../assets/sprites/enemies/pig_sprout.webp';
import pigSproutStrip4Url from '../../assets/sprites/enemies/pig_sprout_strip4.webp';
import pigSproutBackStrip4Url from '../../assets/sprites/enemies/pig_sprout_back_strip4.webp';
import pigSproutBruisedUrl from '../../assets/sprites/enemies/pig_sprout_bruised.webp';
import pigSproutBruisedStrip4Url from '../../assets/sprites/enemies/pig_sprout_bruised_strip4.webp';
import pigSproutBruisedBackStrip4Url from '../../assets/sprites/enemies/pig_sprout_bruised_back_strip4.webp';
import pigSproutCorruptUrl from '../../assets/sprites/enemies/pig_sprout_corrupt.webp';
import pigSproutCorruptStrip4Url from '../../assets/sprites/enemies/pig_sprout_corrupt_strip4.webp';
import pigSproutCorruptBackStrip4Url from '../../assets/sprites/enemies/pig_sprout_corrupt_back_strip4.webp';
import pigSproutCorrupt2Url from '../../assets/sprites/enemies/pig_sprout_corrupt2.webp';
import pigSproutCorrupt2Strip4Url from '../../assets/sprites/enemies/pig_sprout_corrupt2_strip4.webp';
import pigSproutCorrupt2BackStrip4Url from '../../assets/sprites/enemies/pig_sprout_corrupt2_back_strip4.webp';
import pigTeacupUrl from '../../assets/sprites/enemies/pig_teacup.webp';
import pigTeacupStrip4Url from '../../assets/sprites/enemies/pig_teacup_strip4.webp';
import pigTeacupBackStrip4Url from '../../assets/sprites/enemies/pig_teacup_back_strip4.webp';
import pigTeacupBruisedUrl from '../../assets/sprites/enemies/pig_teacup_bruised.webp';
import pigTeacupBruisedStrip4Url from '../../assets/sprites/enemies/pig_teacup_bruised_strip4.webp';
import pigTeacupBruisedBackStrip4Url from '../../assets/sprites/enemies/pig_teacup_bruised_back_strip4.webp';
import pigTeacupCorruptUrl from '../../assets/sprites/enemies/pig_teacup_corrupt.webp';
import pigTeacupCorruptStrip4Url from '../../assets/sprites/enemies/pig_teacup_corrupt_strip4.webp';
import pigTeacupCorruptBackStrip4Url from '../../assets/sprites/enemies/pig_teacup_corrupt_back_strip4.webp';
import pigTeacupCorrupt2Url from '../../assets/sprites/enemies/pig_teacup_corrupt2.webp';
import pigTeacupCorrupt2Strip4Url from '../../assets/sprites/enemies/pig_teacup_corrupt2_strip4.webp';
import pigTeacupCorrupt2BackStrip4Url from '../../assets/sprites/enemies/pig_teacup_corrupt2_back_strip4.webp';

const OUTLINE = '#1b141a';

/**
 * Frozen base world heights (in meters) calibrated against HERO_HEIGHT_M (1.78m).
 */
export const ENEMY_HEIGHT_TABLE_M = Object.freeze({
  // Compact Critters (0.75m – 1.05m)
  poring: 0.86,
  rose_gel: 0.86,
  mint_gel: 0.84,
  slime: 0.86,
  poporing: 1.04,
  tainted_gel: 1.04,
  hopper: 0.84,
  meadow_critter: 0.88,
  bee: 0.88,

  // Early Beasts (1.15m – 1.45m)
  boar: 1.22,
  pig_belted: 1.48,
  pig_belted_bruised: 1.48,
  pig_belted_corrupt: 1.54,
  pig_belted_corrupt2: 1.62,
  pig_spotted: 1.18,
  pig_spotted_bruised: 1.18,
  pig_spotted_corrupt: 1.24,
  pig_spotted_corrupt2: 1.30,
  pig_sprout: 0.94,
  pig_sprout_bruised: 0.94,
  pig_sprout_corrupt: 1.00,
  pig_sprout_corrupt2: 1.06,
  pig_teacup: 0.82,
  pig_teacup_bruised: 0.82,
  pig_teacup_corrupt: 0.88,
  pig_teacup_corrupt2: 0.94,
  possessed_blighted_gel: 1.28,
  ts_wolf: 1.22,

  // Early Edge / Humanoid / Undead / Hounds (1.35m – 1.90m)
  early_edge_hell_scab: 1.48,
  hell_scab: 1.48,
  scavenger: 1.64,
  zombie: 1.70,
  ts_cleric: 1.74,
  armored_minion: 1.76,
  goblin: 1.62,
  wolf: 1.65,
  wraith: 1.78,

  // Elite / Caster / Slug (1.95m – 2.35m)
  pack_leader: 1.98,
  priest: 1.96,
  ts_mage: 1.98,
  doom_knight: 2.12,
  abyssal_mage: 2.04,
  hell_hound: 2.02,
  demonic_slug: 1.95,
  golem: 2.25,
  ts_brute: 2.28,

  // Heavy Brutes (2.65m – 2.95m)
  brute: 2.68,
  ts_warlord: 2.72,
  pit_brute: 2.76,

  // Zone Bosses (3.20m – 3.65m)
  boss_monarch: 3.30,
});

const TIER_BOUNDS_M = Object.freeze({
  critter: Object.freeze([0.75, 1.05]),
  beast: Object.freeze([1.15, 1.45]),
  scab: Object.freeze([1.35, 1.75]),
  humanoid: Object.freeze([1.60, 1.90]),
  elite: Object.freeze([1.95, 2.35]),
  brute: Object.freeze([2.65, 2.95]),
  boss: Object.freeze([3.20, 3.65]),
});

const VARIANT_PALETTES = Object.freeze({
  base: Object.freeze({
    shadow: '#4a4152',
    mid: '#7a6c82',
    rim: '#b5a6bd',
    accent: '#eab308',
    eye: '#fef08a',
  }),
  blight: Object.freeze({
    shadow: '#1e3a1e',
    mid: '#4d7c2b',
    rim: '#84cc16',
    accent: '#bef264',
    eye: '#fde047',
  }),
  pyro: Object.freeze({
    shadow: '#451215',
    mid: '#991b1b',
    rim: '#ef4444',
    accent: '#fb923c',
    eye: '#fde047',
  }),
  abyss: Object.freeze({
    shadow: '#1e1035',
    mid: '#4c1d95',
    rim: '#9333ea',
    accent: '#e879f9',
    eye: '#f43f5e',
  }),
  cryo: Object.freeze({
    shadow: '#0c3547',
    mid: '#0284c7',
    rim: '#67e8f9',
    accent: '#e0f2fe',
    eye: '#ffffff',
  }),
  arcane: Object.freeze({
    shadow: '#1e1b4b',
    mid: '#4338ca',
    rim: '#818cf8',
    accent: '#38bdf8',
    eye: '#f0abfc',
  }),
});

const ARCHETYPE_BASE_PALETTES = Object.freeze({
  poring: Object.freeze({ outline: '#2b1322', shadow: '#9d174d', mid: '#f472b6', rim: '#fbcfe8', accent: '#ffffff', eye: '#1b141a' }), // Rose Gel
  rose_gel: Object.freeze({ outline: '#2b1322', shadow: '#9d174d', mid: '#f472b6', rim: '#fbcfe8', accent: '#ffffff', eye: '#1b141a' }),
  mint_gel: Object.freeze({ outline: '#11291b', shadow: '#166534', mid: '#34d399', rim: '#a7f3d0', accent: '#ecfdf5', eye: '#1b141a' }),
  slime: Object.freeze({ outline: '#11291b', shadow: '#166534', mid: '#22c55e', rim: '#86efac', accent: '#dcfce7', eye: '#1b141a' }), // Mint Gel
  tainted_gel: Object.freeze({ outline: '#19142b', shadow: '#312e81', mid: '#4f46e5', rim: '#a5b4fc', accent: '#bef264', eye: '#bef264' }),
  poporing: Object.freeze({ outline: '#1e0b2e', shadow: '#3b0764', mid: '#7e22ce', rim: '#c084fc', accent: '#a3e635', eye: '#f43f5e' }), // Toxic Goo
  possessed_blighted_gel: Object.freeze({ outline: '#160726', shadow: '#3b0764', mid: '#6b21a8', rim: '#d946ef', accent: '#f0abfc', eye: '#f43f5e' }),
  demonic_slug: Object.freeze({ outline: '#1a080c', shadow: '#3f0d12', mid: '#7f1d1d', rim: '#dc2626', accent: '#f97316', eye: '#fde047' }), // Chitin Horror
  early_edge_hell_scab: Object.freeze({ outline: '#1c0c0a', shadow: '#442018', mid: '#6b3b2c', rim: '#a85538', accent: '#fb923c', eye: '#fde047' }),
  hell_scab: Object.freeze({ outline: '#1c0c0a', shadow: '#442018', mid: '#6b3b2c', rim: '#a85538', accent: '#fb923c', eye: '#fde047' }),
  hopper: Object.freeze({ outline: '#132612', shadow: '#166534', mid: '#22c55e', rim: '#86efac', accent: '#bef264', eye: '#1b141a' }), // Emerald Hopper
  meadow_critter: Object.freeze({ outline: '#1b2611', shadow: '#3f6212', mid: '#4d7c0f', rim: '#84cc16', accent: '#a16207', eye: '#f59e0b' }),
  bee: Object.freeze({ outline: '#1b141a', shadow: '#78350f', mid: '#eab308', rim: '#fef08a', accent: '#e0f2fe', eye: '#1b141a' }), // Amber Bee
  boar: Object.freeze({ outline: '#1e120a', shadow: '#451a03', mid: '#78350f', rim: '#b45309', accent: '#fef3c7', eye: '#f59e0b' }), // Chestnut Boar
  scavenger: Object.freeze({ outline: '#21160e', shadow: '#4a2c16', mid: '#8c5a32', rim: '#c68b59', accent: '#e7d3b8', eye: '#fde047' }), // Tawny Scavenger
  hell_hound: Object.freeze({ outline: '#1f080e', shadow: '#3b0712', mid: '#7f1d1d', rim: '#e11d48', accent: '#fb923c', eye: '#fef08a' }), // Hell-Hound
  zombie: Object.freeze({ shadow: '#29382b', mid: '#4b634e', rim: '#7c967f', accent: '#a3b18a', eye: '#bef264' }),
  armored_minion: Object.freeze({ shadow: '#334155', mid: '#64748b', rim: '#cbd5e1', accent: '#94a3b8', eye: '#ef4444' }),
  pack_leader: Object.freeze({ shadow: '#422006', mid: '#854d0e', rim: '#ca8a04', accent: '#dc2626', eye: '#fde047' }),
  priest: Object.freeze({ shadow: '#2e1065', mid: '#5b21b6', rim: '#8b5cf6', accent: '#fcd34d', eye: '#f43f5e' }),
  brute: Object.freeze({ shadow: '#3b2f2f', mid: '#5c4b4b', rim: '#8a7373', accent: '#d6d3d1', eye: '#f97316' }),
  pit_brute: Object.freeze({ shadow: '#450a0a', mid: '#7f1d1d', rim: '#b91c1c', accent: '#fb923c', eye: '#fef08a' }),
  doom_knight: Object.freeze({ shadow: '#18181b', mid: '#3f3f46', rim: '#71717a', accent: '#dc2626', eye: '#ef4444' }),
  abyssal_mage: Object.freeze({ shadow: '#1e1b4b', mid: '#312e81', rim: '#6366f1', accent: '#e879f9', eye: '#f43f5e' }),
  boss_monarch: Object.freeze({ shadow: '#1f1024', mid: '#4a1942', rim: '#9333ea', accent: '#fbbf24', eye: '#f43f5e' }),
  goblin: Object.freeze({ shadow: '#1e3a1e', mid: '#3f6212', rim: '#84cc16', accent: '#a16207', eye: '#fde047' }),
  wolf: Object.freeze({ shadow: '#334155', mid: '#475569', rim: '#94a3b8', accent: '#e2e8f0', eye: '#fde047' }),
  wraith: Object.freeze({ shadow: '#1e1b4b', mid: '#3730a3', rim: '#818cf8', accent: '#c7d2fe', eye: '#67e8f9' }),
  golem: Object.freeze({ shadow: '#292524', mid: '#57534e', rim: '#a8a29e', accent: '#38bdf8', eye: '#38bdf8' }),
  ts_wolf: Object.freeze({ outline: '#1b141a', shadow: '#1c242b', mid: '#33414e', rim: '#64748b', accent: '#22c55e', eye: '#4ade80' }),
  ts_cleric: Object.freeze({ outline: '#1b141a', shadow: '#451215', mid: '#7f1d1d', rim: '#b91c1c', accent: '#fb923c', eye: '#fde047' }),
  ts_brute: Object.freeze({ outline: '#1b141a', shadow: '#29381d', mid: '#4b6633', rim: '#7ca34b', accent: '#991b1b', eye: '#ef4444' }),
  ts_warlord: Object.freeze({ outline: '#1b141a', shadow: '#27272a', mid: '#52525b', rim: '#9ca3af', accent: '#dc2626', eye: '#ef4444' }),
  ts_mage: Object.freeze({ outline: '#1b141a', shadow: '#1e1035', mid: '#4c1d95', rim: '#9333ea', accent: '#e879f9', eye: '#c084fc' }),
});

const TAINT_PALETTES = Object.freeze({
  base: Object.freeze({ taint: '#65a30d', vein: '#365314', glow: '#fef08a' }),
  blight: Object.freeze({ taint: '#84cc16', vein: '#365314', glow: '#bef264' }),
  abyss: Object.freeze({ taint: '#a855f7', vein: '#3b0764', glow: '#f43f5e' }),
  pyro: Object.freeze({ taint: '#f97316', vein: '#7f1d1d', glow: '#fde047' }),
  cryo: Object.freeze({ taint: '#22d3ee', vein: '#0c4a6e', glow: '#e0f2fe' }),
  arcane: Object.freeze({ taint: '#818cf8', vein: '#312e81', glow: '#f0abfc' }),
});

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

function normalizeEnemy(enemy = {}) {
  const rawArchetype = String(enemy.lineageKey ?? enemy.archetypeId ?? enemy.spriteKey ?? 'slime').toLowerCase();
  const spriteKey = String(enemy.spriteKey ?? rawArchetype).toLowerCase();
  const stageIdx = clamp(Math.floor(Number(enemy.stageIndex ?? enemy.stage ?? 0) || 0), 0, 3);
  const maxStages = clamp(Math.floor(Number(enemy.maxStages ?? enemy.maxStage ?? 4) || 4), 1, 4);
  const isCorrupted = Boolean(enemy.isCorrupted ?? enemy.corrupted ?? stageIdx > 0);
  const modifiers = Array.isArray(enemy.modifiers) ? enemy.modifiers : [];
  const auras = Array.isArray(enemy.auras)
    ? enemy.auras
    : enemy.aura
      ? [enemy.aura]
      : [];
  const isExtremeOutlier = Boolean(enemy.isExtremeOutlier || modifiers.length >= 2);
  const isBoss = Boolean(enemy.isBoss || enemy.role === 'boss' || rawArchetype.startsWith('boss_') || spriteKey.startsWith('boss_'));
  const instantAggro = Boolean(enemy.instantAggro || isExtremeOutlier || (rawArchetype === 'slime' && stageIdx >= 3));
  const variant = String(enemy.variant || (stageIdx === 0 ? 'base' : stageIdx === 1 ? 'blight' : stageIdx === 2 ? 'abyss' : 'pyro')).toLowerCase();

  return {
    archetype: rawArchetype,
    spriteKey,
    stageIdx,
    maxStages,
    isCorrupted,
    modifiers,
    auras,
    isExtremeOutlier,
    isBoss,
    instantAggro,
    variant,
  };
}

function getTierBounds(norm) {
  if (norm.isBoss) return TIER_BOUNDS_M.boss;
  const k = norm.spriteKey;
  const a = norm.archetype;

  if (k === 'possessed_blighted_gel') return TIER_BOUNDS_M.beast;
  if (k === 'early_edge_hell_scab' || k === 'hell_scab' || a === 'hell_scab') return TIER_BOUNDS_M.scab;
  if (a === 'slime' || a === 'mint_gel') {
    if (norm.stageIdx >= 3 || k === 'demonic_slug') return TIER_BOUNDS_M.elite;
    if (norm.stageIdx === 2) return TIER_BOUNDS_M.beast;
    return TIER_BOUNDS_M.critter;
  }
  if (a === 'scavenger' && (norm.stageIdx >= 3 || k === 'hell_hound')) {
    return TIER_BOUNDS_M.elite;
  }
  if (
    k === 'poring' || k === 'rose_gel' || k === 'mint_gel' || k === 'slime' ||
    k === 'tainted_gel' || k === 'poporing' || k === 'hopper' ||
    k === 'meadow_critter' || k === 'bee'
  ) {
    return TIER_BOUNDS_M.critter;
  }
  if (k === 'boar' || k === 'ts_wolf') return TIER_BOUNDS_M.beast;
  if (k === 'scavenger' || k === 'zombie' || k === 'armored_minion' || k === 'goblin' || k === 'wolf' || k === 'wraith' || k === 'ts_cleric') {
    return TIER_BOUNDS_M.humanoid;
  }
  if (k === 'pack_leader' || k === 'priest' || k === 'doom_knight' || k === 'abyssal_mage' || k === 'hell_hound' || k === 'demonic_slug' || k === 'golem' || k === 'ts_mage' || k === 'ts_brute') {
    return TIER_BOUNDS_M.elite;
  }
  if (k === 'brute' || k === 'pit_brute' || k === 'ts_warlord') return TIER_BOUNDS_M.brute;
  return TIER_BOUNDS_M.humanoid;
}

/**
 * Computes real-world height in meters for an enemy, calibrated to HERO_HEIGHT_M (1.78m).
 * Clamps stage growth cleanly inside the archetype's tier band.
 * @param {object} enemy
 * @returns {number}
 */
export function getEnemyWorldHeightM(enemy = {}) {
  const norm = normalizeEnemy(enemy);
  const [minM, maxM] = getTierBounds(norm);

  // Special-case slime/mint_gel metamorphosis: 0.84-0.86m -> 1.04m -> 1.28m -> 1.95m (Demonic Slug)
  if (norm.archetype === 'slime' || norm.archetype === 'mint_gel') {
    if (norm.stageIdx >= 3 || norm.spriteKey === 'demonic_slug') {
      return clamp(1.95 * (norm.isExtremeOutlier ? 1.04 : 1), minM, maxM);
    }
    const baseS0 = norm.archetype === 'mint_gel' || norm.spriteKey === 'mint_gel' ? 0.84 : 0.86;
    const slimeHeights = [baseS0, 1.04, 1.28];
    const h = slimeHeights[norm.stageIdx] ?? baseS0;
    return clamp(h * (norm.isExtremeOutlier ? 1.03 : 1), minM, maxM);
  }

  // Special-case scavenger -> Hell-Hound at Stage 4
  if (norm.archetype === 'scavenger' && (norm.stageIdx >= 3 || norm.spriteKey === 'hell_hound')) {
    return clamp(ENEMY_HEIGHT_TABLE_M.hell_hound * (norm.isExtremeOutlier ? 1.05 : 1), minM, maxM);
  }

  const baseM = norm.isBoss
    ? (ENEMY_HEIGHT_TABLE_M[norm.spriteKey] ?? ENEMY_HEIGHT_TABLE_M[norm.archetype] ?? ENEMY_HEIGHT_TABLE_M.boss_monarch)
    : (ENEMY_HEIGHT_TABLE_M[norm.spriteKey] ?? ENEMY_HEIGHT_TABLE_M[norm.archetype] ?? (HERO_HEIGHT_M * 0.95));

  const stageGrowth = norm.isBoss ? 1 + norm.stageIdx * 0.045 : 1 + norm.stageIdx * 0.055;
  const outlierBoost = norm.isExtremeOutlier ? 1.04 : 1.0;
  return clamp(baseM * stageGrowth * outlierBoost, minM, maxM);
}

const WIDE_ENEMY_KEYS = new Set([
  'demonic_slug',
  'golem',
  'brute',
  'pit_brute',
  'ts_brute',
  'ts_warlord',
  'boss_monarch',
  'boar',
  'ts_wolf',
  'wolf',
  'hell_hound',
]);

const COMPACT_ENEMY_KEYS = new Set([
  'poring',
  'rose_gel',
  'mint_gel',
  'slime',
  'poporing',
  'tainted_gel',
  'possessed_blighted_gel',
  'hopper',
  'meadow_critter',
  'bee',
  'early_edge_hell_scab',
  'hell_scab',
]);

function getEnemyWidthFactor(norm) {
  const k = norm.spriteKey;
  const a = norm.archetype;
  if (k === 'demonic_slug' || a === 'demonic_slug') return 0.58;
  if (norm.isBoss || WIDE_ENEMY_KEYS.has(k) || WIDE_ENEMY_KEYS.has(a)) return 0.56;
  if (COMPACT_ENEMY_KEYS.has(k) || COMPACT_ENEMY_KEYS.has(a)) return 0.64;
  return 0.50;
}

/**
 * Deterministic world-space horizontal hit radius (in meters) scaled to the
 * enemy's real-world height and body silhouette. Used consistently across
 * projectiles, melee arcs, AoEs, ground zones, and minion/enemy spacing.
 * @param {object} enemy
 * @returns {number}
 */
export function getEnemyHitRadius(enemy = {}) {
  const explicit = Number(enemy?.hitRadius);
  if (Number.isFinite(explicit) && explicit > 0.2) {
    return clamp(explicit, 0.45, 2.4);
  }
  const norm = normalizeEnemy(enemy);
  const worldHeightM = getEnemyWorldHeightM(enemy);
  const factor = getEnemyWidthFactor(norm);
  return clamp(worldHeightM * factor, 0.60, 2.05);
}

function resolvePalette(norm, hitFlash, activeTelegraph, time) {
  if (hitFlash > 0) {
    return {
      outline: '#ffffff',
      shadow: '#ffffff',
      mid: '#ffffff',
      rim: '#ffffff',
      accent: '#ffffff',
      eye: '#ffffff',
      taint: '#ffffff',
      vein: '#ffffff',
      glow: '#ffffff',
      isFlash: true,
    };
  }

  const basePal = ARCHETYPE_BASE_PALETTES[norm.spriteKey]
    || ARCHETYPE_BASE_PALETTES[norm.archetype]
    || VARIANT_PALETTES.base;
  const varPal = VARIANT_PALETTES[norm.variant] || VARIANT_PALETTES.base;
  const taintPal = TAINT_PALETTES[norm.variant] || TAINT_PALETTES.blight;

  // Preserve anatomical base ramp for Map 1-2 & signature lineages;
  // apply corruption through taint/vein/glow channels rather than flat red fill.
  const keepBaseRamp = norm.stageIdx === 0
    || [
      'poring', 'rose_gel', 'mint_gel', 'slime', 'tainted_gel', 'poporing',
      'possessed_blighted_gel', 'demonic_slug', 'early_edge_hell_scab', 'hell_scab',
      'hopper', 'meadow_critter', 'bee', 'boar', 'scavenger', 'hell_hound',
    ].includes(norm.spriteKey);

  let pal;
  if (keepBaseRamp) {
    pal = {
      ...basePal,
      eye: norm.isCorrupted && norm.stageIdx >= 1 ? taintPal.glow : basePal.eye,
      taint: taintPal.taint,
      vein: taintPal.vein,
      glow: taintPal.glow,
    };
  } else if (norm.stageIdx === 1) {
    pal = {
      outline: OUTLINE,
      shadow: varPal.shadow,
      mid: basePal.mid,
      rim: varPal.rim,
      accent: varPal.accent,
      eye: varPal.eye,
      ...taintPal,
    };
  } else {
    pal = { outline: OUTLINE, ...varPal, ...taintPal };
  }

  // Boss telegraph windup rim-flash
  if (activeTelegraph && Math.sin(time * 28) > 0) {
    pal.rim = '#fef08a';
    pal.accent = '#ef4444';
  }

  return {
    outline: OUTLINE,
    ...pal,
    isFlash: false,
  };
}

/**
 * Draws an integer-snapped pixel rectangle in local logical coordinates.
 */
function px(ctx, u, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x * u), Math.round(y * u), Math.max(1, Math.round(w * u)), Math.max(1, Math.round(h * u)));
}

/**
 * Renders an ASCII pixel-art matrix with seam-free integer snapping and
 * horizontal run-length batching. '.' and ' ' are transparent.
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} u - Logical-to-screen pixel scale
 * @param {string[]} grid - Array of equal-length row strings
 * @param {number} ox - Logical X origin (left edge relative to ground anchor)
 * @param {number} oy - Logical Y origin (top edge relative to ground anchor)
 * @param {Record<string, string>} colorMap - Char -> hex color
 * @param {boolean} [isFlash=false] - Solid white hit-flash silhouette
 */
function drawPixelArtGrid(ctx, u, grid, ox, oy, colorMap, isFlash = false) {
  ctx.imageSmoothingEnabled = false;
  for (let row = 0; row < grid.length; row++) {
    const line = grid[row];
    const y0 = Math.round((oy + row) * u);
    const y1 = Math.round((oy + row + 1) * u);
    const h = Math.max(1, y1 - y0);

    let col = 0;
    while (col < line.length) {
      const ch = line[col];
      if (ch === '.' || ch === ' ') {
        col++;
        continue;
      }
      let end = col + 1;
      while (end < line.length && line[end] === ch) end++;

      const fill = isFlash ? '#ffffff' : colorMap[ch];
      if (fill) {
        const x0 = Math.round((ox + col) * u);
        const x1 = Math.round((ox + end) * u);
        ctx.fillStyle = fill;
        ctx.fillRect(x0, y0, Math.max(1, x1 - x0), h);
      }
      col = end;
    }
  }
}

function makeGridColors(pal) {
  return {
    O: pal.outline,
    S: pal.shadow,
    M: pal.mid,
    R: pal.rim,
    H: '#ffffff',
    A: pal.accent,
    E: pal.eye,
    T: pal.taint || pal.accent,
    V: pal.vein || pal.shadow,
    G: pal.glow || pal.eye,
    B: '#fb7185', // cute cheek blush
    W: '#fef3c7', // ivory tusk / fang
  };
}

/**
 * Draws an outlined pixel block (1px dark border + 4-tone shaded interior).
 */
function pxBox(ctx, u, x, y, w, h, pal, shade = 'mid') {
  px(ctx, u, x - 1, y - 1, w + 2, h + 2, pal.outline);
  const fill = shade === 'shadow' ? pal.shadow : shade === 'rim' ? pal.rim : shade === 'accent' ? pal.accent : pal.mid;
  px(ctx, u, x, y, w, h, fill);
  if (!pal.isFlash && w >= 3 && h >= 3) {
    // Top-left rim highlight, bottom-right shadow
    px(ctx, u, x, y, w - 1, 1, pal.rim);
    px(ctx, u, x, y + h - 1, w, 1, pal.shadow);
  }
}

// ============================================================================
// External Extracted Pixel-Art PNG Sprite Loader & Hit-Flash Silhouette Cache
// ============================================================================

const MAP1_SPRITE_URLS = Object.freeze({
  rose_gel: roseGelUrl,
  poring: roseGelUrl,
  mint_gel: mintGelUrl,
  meadow_critter: meadowCritterUrl,
  tainted_gel: taintedGelUrl,
  poporing: taintedGelUrl,
  possessed_blighted_gel: possessedBlightedGelUrl,
  early_edge_hell_scab: earlyEdgeHellScabUrl,
  hell_scab: earlyEdgeHellScabUrl,
});

const ENEMY_SPRITE_URLS = Object.freeze({
  boar: boarUrl,
  bee: beeUrl,
  scavenger: scavengerUrl,
  hell_hound: hellHoundUrl,
  demonic_slug: demonicSlugUrl,
  hopper: hopperCorruptUrl,
  hopper_corrupt: hopperCorruptUrl,
  zombie: zombieUrl,
  armored_minion: armoredMinionUrl,
  goblin: goblinUrl,
  pack_leader: packLeaderUrl,
  priest: priestUrl,
  brute: bruteUrl,
  doom_knight: doomKnightUrl,
  abyssal_mage: abyssalMageUrl,
  pit_brute: pitBruteUrl,
  boss_monarch: bossMonarchUrl,
  golem: golemUrl,
  wraith: wraithUrl,
  wolf: tsWolfUrl,
  bee_corrupt: beeCorruptUrl,
  bee_corrupt2: beeCorrupt2Url,
  bee_morph: beeMorphUrl,
  boar_corrupt: boarCorruptUrl,
  boar_morph: boarMorphUrl,
  brute_corrupt: bruteCorruptUrl,
  brute_blight: bruteBlightUrl,
  brute_ice: bruteIceUrl,
  monarch_corrupt: monarchCorruptUrl,
  monarch_blight: monarchBlightUrl,
  monarch_ice: monarchIceUrl,
  doom_knight_corrupt: doomKnightCorruptUrl,
  hell_hound_corrupt: hellHoundCorruptUrl,
  hell_hound_corrupt2: hellHoundCorrupt2Url,
  hell_hound_morph: hellHoundMorphUrl,
  pack_leader_corrupt: packLeaderCorruptUrl,
  priest_corrupt: priestCorruptUrl,
  priest_corrupt2: priestCorrupt2Url,
  priest_corrupt3: priestCorrupt3Url,
  priest_morph: priestMorphUrl,
  wolf_corrupt: wolfCorruptUrl,
  wolf_corrupt2: wolfCorrupt2Url,
  wolf_morph: wolfMorphUrl,
  zombie_corrupt: zombieCorruptUrl,
  zombie_blight: zombieBlightUrl,
  zombie_ice: zombieIceUrl,
  zombie_corrupt2: zombieCorrupt2Url,
  pig_belted: pigBeltedUrl,
  pig_belted_bruised: pigBeltedBruisedUrl,
  pig_belted_corrupt: pigBeltedCorruptUrl,
  pig_belted_corrupt2: pigBeltedCorrupt2Url,
  pig_spotted: pigSpottedUrl,
  pig_spotted_bruised: pigSpottedBruisedUrl,
  pig_spotted_corrupt: pigSpottedCorruptUrl,
  pig_spotted_corrupt2: pigSpottedCorrupt2Url,
  pig_sprout: pigSproutUrl,
  pig_sprout_bruised: pigSproutBruisedUrl,
  pig_sprout_corrupt: pigSproutCorruptUrl,
  pig_sprout_corrupt2: pigSproutCorrupt2Url,
  pig_teacup: pigTeacupUrl,
  pig_teacup_bruised: pigTeacupBruisedUrl,
  pig_teacup_corrupt: pigTeacupCorruptUrl,
  pig_teacup_corrupt2: pigTeacupCorrupt2Url,
});

const BESPOKE_STAGE_KEYS = new Set([
  'rose_gel',
  'poring',
  'mint_gel',
  'meadow_critter',
  'tainted_gel',
  'poporing',
  'possessed_blighted_gel',
  'demonic_slug',
  'hell_hound',
  'bee_corrupt',
  'bee_corrupt2',
  'bee_morph',
  'boar_corrupt',
  'boar_morph',
  'brute_corrupt',
  'brute_blight',
  'brute_ice',
  'monarch_corrupt',
  'monarch_blight',
  'monarch_ice',
  'doom_knight_corrupt',
  'hell_hound_corrupt',
  'hell_hound_corrupt2',
  'hell_hound_morph',
  'pack_leader_corrupt',
  'priest_corrupt',
  'priest_corrupt2',
  'priest_corrupt3',
  'priest_morph',
  'wolf_corrupt',
  'wolf_corrupt2',
  'wolf_morph',
  'zombie_corrupt',
  'zombie_blight',
  'zombie_ice',
  'zombie_corrupt2',
  'pig_belted',
  'pig_belted_bruised',
  'pig_belted_corrupt',
  'pig_belted_corrupt2',
  'pig_spotted',
  'pig_spotted_bruised',
  'pig_spotted_corrupt',
  'pig_spotted_corrupt2',
  'pig_sprout',
  'pig_sprout_bruised',
  'pig_sprout_corrupt',
  'pig_sprout_corrupt2',
  'pig_teacup',
  'pig_teacup_bruised',
  'pig_teacup_corrupt',
  'pig_teacup_corrupt2',
]);

const FLOATING_ENEMY_KEYS = new Set([
  'bee',
  'bee_corrupt',
  'bee_morph',
  'bee_corrupt2',
  'wraith',
  'abyssal_mage',
]);

const TOWERSHIT_SPRITE_URLS = Object.freeze({
  ts_cleric: Object.freeze({ directional: false, url: clericFrontUrl }),
  ts_brute: Object.freeze({ directional: false, url: bruteFrontUrl }),
  ts_warlord: Object.freeze({ directional: false, url: warlordFrontUrl }),
  ts_mage: Object.freeze({ directional: false, url: tsMageUrl }),
  ts_wolf: Object.freeze({ directional: false, url: tsWolfUrl }),
});

/**
 * 4-frame horizontal animation strips (`[0: idle, 1: strideA, 2: strideB, 3: attack]`).
 * Registering any enemy spriteKey here automatically enables 4-frame walk/strike playback,
 * single-frame hitbox sizing, white hit-flash slicing, elemental tint slicing, and frame-0 thumbnails.
 */
const ENEMY_STRIP4_URLS = Object.freeze({
  scavenger: scavengerStrip4Url,
  hopper: hopperCorruptStrip4Url,
  hopper_corrupt: hopperCorruptStrip4Url,
  boar: boarStrip4Url,
  zombie: zombieStrip4Url,
  wolf: tsWolfStrip4Url,
  ts_wolf: tsWolfStrip4Url,
  armored_minion: armoredMinionStrip4Url,
  priest: priestStrip4Url,
  pack_leader: packLeaderStrip4Url,
  hell_hound: hellHoundStrip4Url,
  brute: bruteStrip4Url,
  doom_knight: doomKnightStrip4Url,
  pit_brute: pitBruteStrip4Url,
  boss_monarch: bossMonarchStrip4Url,
  abyssal_mage: abyssalMageStrip4Url,
  ts_mage: tsMageStrip4Url,
  goblin: goblinStrip4Url,
  golem: golemStrip4Url,
  boar_corrupt: boarCorruptStrip4Url,
  boar_morph: boarMorphStrip4Url,
  wolf_corrupt: wolfCorruptStrip4Url,
  wolf_corrupt2: wolfCorrupt2Strip4Url,
  zombie_corrupt: zombieCorruptStrip4Url,
  zombie_blight: zombieBlightStrip4Url,
  zombie_ice: zombieIceStrip4Url,
  zombie_corrupt2: zombieCorrupt2Strip4Url,
  hell_hound_corrupt: hellHoundCorruptStrip4Url,
  hell_hound_morph: hellHoundMorphStrip4Url,
  hell_hound_corrupt2: hellHoundCorrupt2Strip4Url,
  wolf_morph: wolfMorphStrip4Url,
  pack_leader_corrupt: packLeaderCorruptStrip4Url,
  brute_corrupt: bruteCorruptStrip4Url,
  brute_blight: bruteBlightStrip4Url,
  brute_ice: bruteIceStrip4Url,
  doom_knight_corrupt: doomKnightCorruptStrip4Url,
  priest_corrupt: priestCorruptStrip4Url,
  priest_morph: priestMorphStrip4Url,
  priest_corrupt2: priestCorrupt2Strip4Url,
  priest_corrupt3: priestCorrupt3Strip4Url,
  monarch_corrupt: monarchCorruptStrip4Url,
  monarch_blight: monarchBlightStrip4Url,
  monarch_ice: monarchIceStrip4Url,
  pig_belted: pigBeltedStrip4Url,
  pig_belted_bruised: pigBeltedBruisedStrip4Url,
  pig_belted_corrupt: pigBeltedCorruptStrip4Url,
  pig_belted_corrupt2: pigBeltedCorrupt2Strip4Url,
  pig_spotted: pigSpottedStrip4Url,
  pig_spotted_bruised: pigSpottedBruisedStrip4Url,
  pig_spotted_corrupt: pigSpottedCorruptStrip4Url,
  pig_spotted_corrupt2: pigSpottedCorrupt2Strip4Url,
  pig_sprout: pigSproutStrip4Url,
  pig_sprout_bruised: pigSproutBruisedStrip4Url,
  pig_sprout_corrupt: pigSproutCorruptStrip4Url,
  pig_sprout_corrupt2: pigSproutCorrupt2Strip4Url,
  pig_teacup: pigTeacupStrip4Url,
  pig_teacup_bruised: pigTeacupBruisedStrip4Url,
  pig_teacup_corrupt: pigTeacupCorruptStrip4Url,
  pig_teacup_corrupt2: pigTeacupCorrupt2Strip4Url,
  // Newly animated Map 1 gels/critters, bees, slug, wraith & directional humanoids/brutes
  rose_gel: roseGelStrip4Url,
  poring: roseGelStrip4Url,
  mint_gel: mintGelStrip4Url,
  tainted_gel: taintedGelStrip4Url,
  poporing: taintedGelStrip4Url,
  possessed_blighted_gel: possessedBlightedGelStrip4Url,
  meadow_critter: meadowCritterStrip4Url,
  early_edge_hell_scab: earlyEdgeHellScabStrip4Url,
  hell_scab: earlyEdgeHellScabStrip4Url,
  bee: beeStrip4Url,
  bee_corrupt: beeCorruptStrip4Url,
  bee_morph: beeMorphStrip4Url,
  bee_corrupt2: beeCorrupt2Strip4Url,
  demonic_slug: demonicSlugStrip4Url,
  wraith: wraithStrip4Url,
  ts_cleric: clericStrip4Url,
  ts_brute: tsBruteStrip4Url,
  ts_warlord: warlordStrip4Url,
});

/**
 * 4-frame back-right 3/4 rear-view horizontal animation strips (`[0: idle, 1: strideA, 2: strideB, 3: attack]`).
 * Automatically selected when an enemy faces up/away from the isometric camera (`screenDy < -0.15`),
 * and horizontally mirrored via `enemy.flip` for up-left facing.
 */
const ENEMY_BACK_STRIP4_URLS = Object.freeze({
  scavenger: scavengerBackStrip4Url,
  hopper: hopperCorruptBackStrip4Url,
  hopper_corrupt: hopperCorruptBackStrip4Url,
  boar: boarBackStrip4Url,
  zombie: zombieBackStrip4Url,
  wolf: tsWolfBackStrip4Url,
  ts_wolf: tsWolfBackStrip4Url,
  armored_minion: armoredMinionBackStrip4Url,
  priest: priestBackStrip4Url,
  pack_leader: packLeaderBackStrip4Url,
  hell_hound: hellHoundBackStrip4Url,
  brute: bruteBackStrip4Url,
  doom_knight: doomKnightBackStrip4Url,
  pit_brute: pitBruteBackStrip4Url,
  boss_monarch: bossMonarchBackStrip4Url,
  abyssal_mage: abyssalMageBackStrip4Url,
  ts_mage: tsMageBackStrip4Url,
  goblin: goblinBackStrip4Url,
  golem: golemBackStrip4Url,
  boar_corrupt: boarCorruptBackStrip4Url,
  boar_morph: boarMorphBackStrip4Url,
  wolf_corrupt: wolfCorruptBackStrip4Url,
  wolf_corrupt2: wolfCorrupt2BackStrip4Url,
  wolf_morph: wolfMorphBackStrip4Url,
  zombie_corrupt: zombieCorruptBackStrip4Url,
  zombie_blight: zombieBlightBackStrip4Url,
  zombie_ice: zombieIceBackStrip4Url,
  zombie_corrupt2: zombieCorrupt2BackStrip4Url,
  hell_hound_corrupt: hellHoundCorruptBackStrip4Url,
  hell_hound_morph: hellHoundMorphBackStrip4Url,
  hell_hound_corrupt2: hellHoundCorrupt2BackStrip4Url,
  brute_corrupt: bruteCorruptBackStrip4Url,
  brute_blight: bruteBlightBackStrip4Url,
  brute_ice: bruteIceBackStrip4Url,
  monarch_corrupt: monarchCorruptBackStrip4Url,
  monarch_blight: monarchBlightBackStrip4Url,
  monarch_ice: monarchIceBackStrip4Url,
  priest_corrupt: priestCorruptBackStrip4Url,
  priest_morph: priestMorphBackStrip4Url,
  priest_corrupt2: priestCorrupt2BackStrip4Url,
  priest_corrupt3: priestCorrupt3BackStrip4Url,
  pig_belted: pigBeltedBackStrip4Url,
  pig_belted_bruised: pigBeltedBruisedBackStrip4Url,
  pig_belted_corrupt: pigBeltedCorruptBackStrip4Url,
  pig_belted_corrupt2: pigBeltedCorrupt2BackStrip4Url,
  pig_spotted: pigSpottedBackStrip4Url,
  pig_spotted_bruised: pigSpottedBruisedBackStrip4Url,
  pig_spotted_corrupt: pigSpottedCorruptBackStrip4Url,
  pig_spotted_corrupt2: pigSpottedCorrupt2BackStrip4Url,
  pig_sprout: pigSproutBackStrip4Url,
  pig_sprout_bruised: pigSproutBruisedBackStrip4Url,
  pig_sprout_corrupt: pigSproutCorruptBackStrip4Url,
  pig_sprout_corrupt2: pigSproutCorrupt2BackStrip4Url,
  pig_teacup: pigTeacupBackStrip4Url,
  pig_teacup_bruised: pigTeacupBruisedBackStrip4Url,
  pig_teacup_corrupt: pigTeacupCorruptBackStrip4Url,
  pig_teacup_corrupt2: pigTeacupCorrupt2BackStrip4Url,
  doom_knight_corrupt: doomKnightCorruptBackStrip4Url,
  pack_leader_corrupt: packLeaderCorruptBackStrip4Url,
  // Newly animated Map 1 gels/critters, bees, slug, wraith & directional humanoids/brutes (back view)
  rose_gel: roseGelBackStrip4Url,
  poring: roseGelBackStrip4Url,
  mint_gel: mintGelBackStrip4Url,
  tainted_gel: taintedGelBackStrip4Url,
  poporing: taintedGelBackStrip4Url,
  possessed_blighted_gel: possessedBlightedGelBackStrip4Url,
  meadow_critter: meadowCritterBackStrip4Url,
  early_edge_hell_scab: earlyEdgeHellScabBackStrip4Url,
  hell_scab: earlyEdgeHellScabBackStrip4Url,
  bee: beeBackStrip4Url,
  bee_corrupt: beeCorruptBackStrip4Url,
  bee_morph: beeMorphBackStrip4Url,
  bee_corrupt2: beeCorrupt2BackStrip4Url,
  demonic_slug: demonicSlugBackStrip4Url,
  wraith: wraithBackStrip4Url,
  ts_cleric: clericBackStrip4Url,
  ts_brute: tsBruteBackStrip4Url,
  ts_warlord: warlordBackStrip4Url,
});

const STRIP4_WALK_CYCLE = Object.freeze([0, 1, 0, 2]);

function isEnemyFacingBack(enemy) {
  const fx = Number(enemy?.facingX);
  const fy = Number(enemy?.facingY);
  if (!Number.isFinite(fx) || !Number.isFinite(fy)) return false;
  const len = Math.hypot(fx, fy);
  if (len < 0.001) return false;
  // Isometric screen Y = fx + fy; negative points up/away from camera
  return (fx + fy) / len < -0.15;
}

function attachStripMeta(spec, enemy = null) {
  if (!spec) return null;
  if (isEnemyFacingBack(enemy)) {
    const backStripUrl = ENEMY_BACK_STRIP4_URLS[spec.spriteKey];
    if (backStripUrl) {
      const frontStripUrl = ENEMY_STRIP4_URLS[spec.spriteKey] || null;
      return {
        ...spec,
        cacheKey: `${spec.cacheKey}:back_strip4`,
        url: backStripUrl,
        frames: 4,
        isBackView: true,
        frontCacheKey: frontStripUrl ? `${spec.cacheKey}:strip4` : null,
        frontUrl: frontStripUrl,
      };
    }
  }
  const stripUrl = ENEMY_STRIP4_URLS[spec.spriteKey];
  if (stripUrl) {
    return {
      ...spec,
      cacheKey: `${spec.cacheKey}:strip4`,
      url: stripUrl,
      frames: 4,
      isBackView: false,
    };
  }
  return { ...spec, frames: 1, isBackView: false };
}

function resolveEnemyStrip4Frame(pose, enemy, spriteKey = '', time = 0) {
  if (pose.state === 'strike' || pose.state === 'cast' || (enemy?.lungeTimer || 0) > 0) {
    return 3;
  }
  if (pose.state === 'windup') {
    return 2;
  }
  if (pose.state === 'walk' || pose.state === 'dash') {
    if (spriteKey.startsWith('bee')) {
      return ((pose.strideStep || 0) & 1) === 0 ? 1 : 2;
    }
    return STRIP4_WALK_CYCLE[(pose.strideStep || 0) & 3];
  }
  // Keep airborne bees flapping wings and wraiths undulating gently even while idling
  if (spriteKey.startsWith('bee')) {
    return Math.floor(time * 8) % 2 === 0 ? 1 : 2;
  }
  if (spriteKey === 'wraith') {
    return Math.floor(time * 3) % 2 === 0 ? 0 : 1;
  }
  return 0;
}

const externalSpriteCache = new Map();
const pendingThumbDraws = new Map();

function buildWhiteFlashCanvas(img) {
  if (typeof document === 'undefined') return null;
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  if (!w || !h) return null;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const fctx = c.getContext('2d');
  if (!fctx) return null;
  fctx.imageSmoothingEnabled = false;
  fctx.drawImage(img, 0, 0);
  fctx.globalCompositeOperation = 'source-in';
  fctx.fillStyle = '#ffffff';
  fctx.fillRect(0, 0, w, h);
  return c;
}

/**
 * Lazily builds a crisp elemental/corruption-tinted variant of an external pixel-art PNG,
 * preserving dark black pixel outlines while shifting midtones & highlights to distinguish
 * evolved stages (blight, pyro, abyss, cryo, arcane).
 */
function getTintedExternalCanvas(entry, variant) {
  if (!entry || !entry.img || !variant || variant === 'base') return entry?.img || null;
  if (typeof document === 'undefined') return entry.img;
  if (!entry.variantCanvases) entry.variantCanvases = new Map();
  if (entry.variantCanvases.has(variant)) return entry.variantCanvases.get(variant);

  const img = entry.img;
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  if (!w || !h) return img;

  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const tctx = c.getContext('2d', { willReadFrequently: true });
  if (!tctx) return img;
  tctx.imageSmoothingEnabled = false;
  tctx.drawImage(img, 0, 0);

  let imgData;
  try {
    imgData = tctx.getImageData(0, 0, w, h);
  } catch (_) {
    return img;
  }

  const d = imgData.data;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 20) continue;
    const r = d[i];
    const g = d[i + 1];
    const b = d[i + 2];
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    // Preserve crisp dark pixel outlines
    if (lum < 36) continue;

    let nr = r;
    let ng = g;
    let nb = b;
    const l = lum / 255;

    if (variant === 'blight') {
      nr = r * 0.72 + l * 34;
      ng = g * 1.08 + l * 46 + 10;
      nb = b * 0.66 + l * 22;
    } else if (variant === 'pyro') {
      nr = r * 1.14 + l * 58 + 20;
      ng = g * 0.76 + l * 34;
      nb = b * 0.48 + l * 10;
    } else if (variant === 'abyss') {
      nr = r * 0.96 + l * 38 + 16;
      ng = g * 0.52 + l * 14;
      nb = b * 1.12 + l * 56 + 24;
    } else if (variant === 'cryo') {
      nr = r * 0.62 + l * 28 + 8;
      ng = g * 0.92 + l * 44 + 14;
      nb = b * 1.12 + l * 58 + 26;
    } else if (variant === 'arcane') {
      nr = r * 0.88 + l * 42 + 16;
      ng = g * 0.64 + l * 24 + 6;
      nb = b * 1.12 + l * 58 + 26;
    }

    d[i] = clamp(Math.round(nr), 0, 255);
    d[i + 1] = clamp(Math.round(ng), 0, 255);
    d[i + 2] = clamp(Math.round(nb), 0, 255);
  }

  tctx.putImageData(imgData, 0, 0);
  entry.variantCanvases.set(variant, c);
  return c;
}

function measureOpaqueSpriteMetrics(img, frames = 1) {
  if (typeof document === 'undefined' || !img) return null;
  const fullW = img.naturalWidth || img.width;
  const fullH = img.naturalHeight || img.height;
  if (!fullW || !fullH) return null;
  const fCount = Math.max(1, frames || 1);
  const frameW = Math.max(1, Math.floor(fullW / fCount));
  const frameH = fullH;
  const c = document.createElement('canvas');
  c.width = frameW;
  c.height = frameH;
  const mctx = c.getContext('2d', { willReadFrequently: true });
  if (!mctx) return null;
  mctx.imageSmoothingEnabled = false;
  mctx.drawImage(img, 0, 0, frameW, frameH, 0, 0, frameW, frameH);
  let data;
  try {
    data = mctx.getImageData(0, 0, frameW, frameH).data;
  } catch (_) {
    return null;
  }
  let opaqueCount = 0;
  let maxY = 0;
  let minY = frameH;
  let minX = frameW;
  let maxX = 0;
  for (let y = 0; y < frameH; y++) {
    const rowOff = y * frameW * 4;
    for (let x = 0; x < frameW; x++) {
      if (data[rowOff + x * 4 + 3] >= 24) {
        opaqueCount++;
        if (y > maxY) maxY = y;
        if (y < minY) minY = y;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
      }
    }
  }
  if (opaqueCount <= 0) return null;
  const opaqueW = Math.max(1, maxX - minX + 1);
  const opaqueH = Math.max(1, maxY - minY + 1);
  return {
    // Normalize mass by frame height so scaling stays comparable across different raw pixel resolutions
    bodyMassNorm: Math.sqrt(opaqueCount) / frameH,
    opaqueWidthFrac: opaqueW / frameH,
    opaqueHeightFrac: opaqueH / frameH,
    bottomGapFrac: Math.max(0, (frameH - 1 - maxY) / frameH),
  };
}

function getLoadedExternalSprite(cacheKey, url, frames = 1) {
  if (!cacheKey || !url || typeof Image === 'undefined') return null;

  let entry = externalSpriteCache.get(cacheKey);
  if (!entry) {
    const img = new Image();
    entry = {
      img,
      loaded: false,
      failed: false,
      flashCanvas: null,
      variantCanvases: null,
      metrics: null,
      frames: Math.max(1, frames || 1),
    };
    externalSpriteCache.set(cacheKey, entry);
    img.onload = () => {
      entry.loaded = true;
      entry.flashCanvas = buildWhiteFlashCanvas(img);
      entry.metrics = measureOpaqueSpriteMetrics(img, entry.frames);
      bumpAssetVersion('enemy');
      const callbacks = pendingThumbDraws.get(cacheKey);
      if (callbacks) {
        pendingThumbDraws.delete(cacheKey);
        for (const fn of callbacks) {
          try { fn(); } catch (_) { /* ignore */ }
        }
      }
    };
    img.onerror = () => {
      entry.failed = true;
      pendingThumbDraws.delete(cacheKey);
    };
    img.src = url;
  }

  return entry.loaded && !entry.failed && entry.img.naturalWidth > 0 ? entry : null;
}

function resolveBackViewNormalization(extSpec, extEntry) {
  if (!extSpec?.isBackView || !extEntry) {
    return { scale: 1, bottomDeltaFrac: 0 };
  }
  const frontEntry =
    extSpec.frontCacheKey && extSpec.frontUrl
      ? getLoadedExternalSprite(extSpec.frontCacheKey, extSpec.frontUrl, extSpec.frames || 4)
      : null;

  const frontM = frontEntry?.metrics;
  const backM = extEntry?.metrics;
  if (frontM?.bodyMassNorm > 0 && backM?.bodyMassNorm > 0) {
    const ratio = clamp(frontM.bodyMassNorm / backM.bodyMassNorm, 0.88, 1.52);
    const bottomDeltaFrac = (backM.bottomGapFrac || 0) - (frontM.bottomGapFrac || 0);
    return { scale: ratio, bottomDeltaFrac };
  }

  const key = extSpec.spriteKey || '';
  if (key.startsWith('pig_sprout')) return { scale: 1.32, bottomDeltaFrac: 0 };
  if (key.startsWith('pig_')) return { scale: 1.24, bottomDeltaFrac: 0 };
  return { scale: 1, bottomDeltaFrac: 0 };
}

function queueExternalThumbCallback(cacheKey, url, fn) {
  if (!cacheKey || !url) return;
  const entry = externalSpriteCache.get(cacheKey);
  if (entry && (entry.loaded || entry.failed)) return;
  let list = pendingThumbDraws.get(cacheKey);
  if (!list) {
    list = [];
    pendingThumbDraws.set(cacheKey, list);
  }
  list.push(fn);
}

function resolveMap1SpriteKey(norm) {
  if (norm.archetype === 'slime' || norm.archetype === 'mint_gel') {
    if (norm.stageIdx === 0) {
      return norm.archetype === 'mint_gel' || norm.spriteKey === 'mint_gel' ? 'mint_gel' : 'rose_gel';
    }
    if (norm.stageIdx === 1) return 'tainted_gel';
    if (norm.stageIdx === 2) return 'possessed_blighted_gel';
    return null; // stageIdx >= 3 resolves to demonic_slug in ENEMY_SPRITE_URLS
  }
  if (norm.archetype === 'hopper' && norm.stageIdx === 0 && !norm.isCorrupted) {
    return 'meadow_critter';
  }
  if (norm.archetype === 'hell_scab' || norm.spriteKey === 'early_edge_hell_scab' || norm.spriteKey === 'hell_scab') {
    return 'early_edge_hell_scab';
  }
  if (MAP1_SPRITE_URLS[norm.spriteKey]) {
    return norm.spriteKey;
  }
  return null;
}

function resolveTintVariant(spriteKey, norm) {
  const v = norm.variant || 'base';
  if (v === 'base') return 'base';
  if (BESPOKE_STAGE_KEYS.has(spriteKey)) return 'base';
  // Native molten hell-scab is already pyro; only tint when evolved into abyss
  if ((spriteKey === 'early_edge_hell_scab' || spriteKey === 'hell_scab') && v === 'pyro') return 'base';
  // Thorn Hopper native art is already blight emerald-purple; tint only on abyss/pyro/etc.
  if ((spriteKey === 'hopper' || spriteKey === 'hopper_corrupt') && v === 'blight') return 'base';
  // Frost Wraith native art is already icy cryo
  if (spriteKey === 'wraith' && v === 'cryo') return 'base';
  // Iron Furnace Golem native art already has molten pyro furnace glow
  if (spriteKey === 'golem' && v === 'pyro') return 'base';
  return v;
}

function resolveExternalSprite(norm, enemy) {
  const hasBespokeEnemyKey = Boolean(ENEMY_SPRITE_URLS[norm.spriteKey] && !TOWERSHIT_SPRITE_URLS[norm.spriteKey]);
  const tsKey = TOWERSHIT_SPRITE_URLS[norm.spriteKey]
    ? norm.spriteKey
    : (!hasBespokeEnemyKey && TOWERSHIT_SPRITE_URLS[norm.archetype])
      ? norm.archetype
      : null;

  if (tsKey) {
    const spec = TOWERSHIT_SPRITE_URLS[tsKey];
    const tintVariant = resolveTintVariant(tsKey, norm);
    if (spec.directional) {
      const fx = Number(enemy?.facingX);
      const fy = Number(enemy?.facingY);
      let view = 'front';
      if (Number.isFinite(fx) && Number.isFinite(fy) && (Math.abs(fx) > 0.001 || Math.abs(fy) > 0.001)) {
        const screenDx = fx - fy;
        const screenDy = fx + fy;
        if (Math.abs(screenDx) > Math.abs(screenDy) * 1.08) {
          view = screenDx >= 0 ? 'right' : 'left';
        } else {
          view = screenDy >= 0 ? 'front' : 'back';
        }
      }
      return attachStripMeta({
        cacheKey: `${tsKey}:${view}`,
        url: spec.views[view],
        useFlip: false,
        spriteKey: tsKey,
        tintVariant,
      }, enemy);
    }
    return attachStripMeta({
      cacheKey: tsKey,
      url: spec.url,
      useFlip: true,
      spriteKey: tsKey,
      tintVariant,
    }, enemy);
  }

  // Stage-evolved bespoke overrides
  if ((norm.archetype === 'slime' || norm.archetype === 'mint_gel') && (norm.stageIdx >= 3 || norm.spriteKey === 'demonic_slug')) {
    return attachStripMeta({
      cacheKey: 'demonic_slug',
      url: ENEMY_SPRITE_URLS.demonic_slug,
      useFlip: true,
      spriteKey: 'demonic_slug',
      tintVariant: 'base',
    }, enemy);
  }
  if (norm.archetype === 'scavenger' && (norm.stageIdx >= 3 || norm.spriteKey === 'hell_hound')) {
    return attachStripMeta({
      cacheKey: 'hell_hound',
      url: ENEMY_SPRITE_URLS.hell_hound,
      useFlip: true,
      spriteKey: 'hell_hound',
      tintVariant: 'base',
    }, enemy);
  }

  const map1Key = resolveMap1SpriteKey(norm);
  if (map1Key && MAP1_SPRITE_URLS[map1Key]) {
    return attachStripMeta({
      cacheKey: map1Key,
      url: MAP1_SPRITE_URLS[map1Key],
      useFlip: true,
      spriteKey: map1Key,
      tintVariant: resolveTintVariant(map1Key, norm),
    }, enemy);
  }

  const enemyKey = ENEMY_SPRITE_URLS[norm.spriteKey]
    ? norm.spriteKey
    : ENEMY_SPRITE_URLS[norm.archetype]
      ? norm.archetype
      : norm.isBoss
        ? 'boss_monarch'
        : null;

  if (enemyKey && ENEMY_SPRITE_URLS[enemyKey]) {
    return attachStripMeta({
      cacheKey: enemyKey,
      url: ENEMY_SPRITE_URLS[enemyKey],
      useFlip: true,
      spriteKey: enemyKey,
      tintVariant: resolveTintVariant(enemyKey, norm),
    }, enemy);
  }

  return null;
}

function getEnemyHoverPx(spriteKey, renderHeightPx, time) {
  if (!FLOATING_ENEMY_KEYS.has(spriteKey)) return 0;
  if (spriteKey.startsWith('bee')) {
    return Math.round(renderHeightPx * 0.24) + (Math.floor(time / 0.14) % 2 === 1 ? 2 : 0);
  }
  if (spriteKey === 'wraith') {
    return Math.round(renderHeightPx * 0.14) + Math.round(Math.sin(time * 3.2) * 2);
  }
  // abyssal_mage subtle levitation
  return Math.round(renderHeightPx * 0.10) + Math.round(Math.sin(time * 2.8) * 1.5);
}

function drawGroundShadow(ctx, sx, sy, widthPx, shadowScale, spriteKey = '') {
  const isWide = spriteKey === 'early_edge_hell_scab'
    || spriteKey === 'hell_scab'
    || spriteKey === 'possessed_blighted_gel'
    || spriteKey === 'meadow_critter'
    || spriteKey === 'hopper'
    || spriteKey === 'hopper_corrupt'
    || spriteKey === 'boar'
    || spriteKey === 'scavenger'
    || spriteKey === 'hell_hound'
    || spriteKey === 'demonic_slug'
    || spriteKey === 'brute'
    || spriteKey === 'pit_brute'
    || spriteKey === 'golem'
    || spriteKey === 'boss_monarch'
    || spriteKey === 'ts_wolf'
    || spriteKey === 'ts_brute';
  const isFloating = FLOATING_ENEMY_KEYS.has(spriteKey);
  const rxFactor = isWide ? 0.48 : isFloating ? 0.32 : 0.38;
  const ryFactor = isWide ? 0.18 : isFloating ? 0.13 : 0.15;
  const alpha = isFloating ? 0.32 : 0.48;

  ctx.save();
  ctx.fillStyle = `rgba(8, 6, 12, ${alpha})`;
  ctx.beginPath();
  ctx.ellipse(
    Math.round(sx),
    Math.round(sy + 1),
    Math.max(4, Math.round(widthPx * rxFactor * shadowScale)),
    Math.max(2, Math.round(widthPx * ryFactor * shadowScale)),
    0,
    0,
    Math.PI * 2
  );
  ctx.fill();
  ctx.restore();
}

function drawAuraUnderlay(ctx, sx, sy, widthPx, norm, time) {
  const hasAtkAura = norm.modifiers.includes('atk_aura') || norm.auras.some((a) => a?.type === 'atk');
  const hasHpAura = norm.modifiers.includes('hp_aura') || norm.auras.some((a) => a?.type === 'hp');
  const outlier = norm.isExtremeOutlier;

  if (!hasAtkAura && !hasHpAura && !outlier && !norm.isBoss) return;

  ctx.save();
  const pulse = 0.78 + Math.sin(time * 5.5) * 0.22;
  const rx = Math.max(10, Math.round(widthPx * 0.56));
  const ry = Math.max(4, Math.round(widthPx * 0.23));

  if (hasAtkAura) {
    ctx.strokeStyle = `rgba(239, 68, 68, ${0.7 * pulse})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(Math.round(sx), Math.round(sy + 1), rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (hasHpAura) {
    ctx.strokeStyle = `rgba(34, 197, 94, ${0.7 * pulse})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(Math.round(sx), Math.round(sy + 1), rx + 3, ry + 1, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (outlier) {
    // Stacked multi-mod halo for extreme-distance outliers
    ctx.strokeStyle = `rgba(249, 115, 22, ${0.75 * pulse})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(Math.round(sx), Math.round(sy + 1), rx + 6, ry + 2, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = `rgba(250, 204, 21, ${0.55 * pulse})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(Math.round(sx), Math.round(sy + 1), rx + 9, ry + 3, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (norm.isBoss) {
    ctx.strokeStyle = `rgba(168, 85, 247, ${0.55 * pulse})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(Math.round(sx), Math.round(sy + 1), rx + 4, ry + 2, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawCorruptionDetails(ctx, u, norm, pal, time, bodyW, bodyH) {
  if (pal.isFlash) return;
  if (norm.stageIdx >= 1 || norm.isCorrupted) {
    // Asymmetric blight spots / cracks
    px(ctx, u, -bodyW * 0.25, -bodyH * 0.55, 2, 2, norm.stageIdx >= 2 ? '#dc2626' : '#84cc16');
    px(ctx, u, bodyW * 0.15, -bodyH * 0.35, 2, 1, pal.shadow);
  }
  if (norm.stageIdx >= 2) {
    // Dorsal corruption spines
    pxBox(ctx, u, -2, -bodyH - 3, 2, 3, pal, 'accent');
    pxBox(ctx, u, 2, -bodyH - 2, 2, 2, pal, 'accent');
  }
  if (norm.stageIdx >= 3) {
    // Scab plates & ember flecks
    const flicker = Math.sin(time * 9) > 0 ? '#fb923c' : '#ef4444';
    px(ctx, u, -bodyW * 0.3, -bodyH * 0.72, 3, 2, '#7f1d1d');
    px(ctx, u, bodyW * 0.2, -bodyH * 0.65, 2, 2, flicker);
  }
}

function drawWeapon(ctx, u, kind, pal, x, y, rot, ox, oy) {
  ctx.save();
  ctx.translate(Math.round(x * u + ox), Math.round(y * u + oy));
  ctx.rotate(rot);
  if (kind === 'staff') {
    pxBox(ctx, u, -1, -14, 2, 18, pal, 'shadow');
    pxBox(ctx, u, -3, -17, 6, 4, pal, 'accent');
    if (!pal.isFlash) px(ctx, u, -1, -16, 2, 2, pal.eye);
  } else if (kind === 'cleaver' || kind === 'greatsword') {
    pxBox(ctx, u, -1, -15, 3, 14, pal, 'rim');
    pxBox(ctx, u, -2, -2, 5, 2, pal, 'accent');
    pxBox(ctx, u, -1, 0, 2, 4, pal, 'shadow');
  } else if (kind === 'club') {
    pxBox(ctx, u, -2, -13, 4, 10, pal, 'shadow');
    pxBox(ctx, u, -1, -3, 2, 6, pal, 'mid');
  } else if (kind === 'halberd') {
    pxBox(ctx, u, -1, -18, 2, 22, pal, 'shadow');
    pxBox(ctx, u, 1, -17, 4, 6, pal, 'rim');
    pxBox(ctx, u, -2, -18, 3, 3, pal, 'accent');
  } else {
    // Jagged blade / dagger
    pxBox(ctx, u, -1, -10, 2, 10, pal, 'rim');
    pxBox(ctx, u, -2, 0, 4, 2, pal, 'accent');
  }
  ctx.restore();
}

function drawShield(ctx, u, pal, x, y, rot, ox, oy) {
  ctx.save();
  ctx.translate(Math.round(x * u + ox), Math.round(y * u + oy));
  ctx.rotate(rot);
  pxBox(ctx, u, -4, -6, 7, 10, pal, 'mid');
  if (!pal.isFlash) {
    px(ctx, u, -2, -3, 3, 4, pal.accent);
  }
  ctx.restore();
}

// ============================================================================
// Archetype Multi-Part Rigs
// ============================================================================

/**
 * Computes a discrete Ragnarok-Online-style pose for an enemy.
 * Locks sx = 1, sy = 1, shearX = 0 (no rubbery squash/stretch or sine wobble)
 * and drives limb/body articulation from discrete strideStep (0..3) and state.
 */
function computeEnemyPose(enemy, rawPose, time) {
  const walkPhase = Number(enemy?.walkPhase || 0);
  const hasExplicitState = Boolean(rawPose && typeof rawPose.state === 'string');

  let state = hasExplicitState ? rawPose.state : 'idle';
  let strideStep = Number.isFinite(rawPose?.strideStep)
    ? ((rawPose.strideStep % 4) + 4) % 4
    : (walkPhase > 0 ? Math.floor((((walkPhase % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) / (Math.PI * 2) * 4) % 4 : 0);

  let hop = 0;
  let bodyOx = Number(rawPose?.bodyOx || 0);
  let bodyOy = Number(rawPose?.bodyOy || 0);
  let bodyRot = Number(rawPose?.bodyRot || 0);
  let weaponRot = Number(rawPose?.weaponRot ?? 0.12);
  let weaponOx = Number(rawPose?.weaponOx || 0);
  let weaponOy = Number(rawPose?.weaponOy || 0);
  let offhandRot = Number(rawPose?.offhandRot ?? -0.1);
  let offhandOx = Number(rawPose?.offhandOx || 0);
  let offhandOy = Number(rawPose?.offhandOy || 0);

  if (!hasExplicitState) {
    if ((enemy?.hitFlash || 0) > 0) {
      state = 'hit';
      bodyRot = -0.12;
      bodyOx = -2;
      weaponRot = 0.5;
    } else if (enemy?.activeTelegraph || enemy?.motionType === 'windup') {
      state = 'windup';
      bodyOx = -1;
      bodyOy = 1;
      weaponRot = -1.05;
    } else if ((enemy?.castRaiseTimer || 0) > 0) {
      state = 'cast';
      hop = 3;
      weaponOy = -4;
      offhandOy = -4;
    } else if ((enemy?.motionTimer || 0) > 0) {
      const dur = Number(enemy.motionDur || 0.28);
      const t = dur > 0 ? Math.max(0, Math.min(1, 1 - enemy.motionTimer / dur)) : 0.5;
      if (t < 0.25) {
        state = 'windup';
        bodyOx = -1;
        bodyOy = 1;
        weaponRot = -1.05;
      } else if (t < 0.72) {
        state = 'strike';
        bodyOx = 2;
        weaponRot = rawPose?.weaponRot ?? 1.25;
      } else {
        state = 'recover';
        bodyOx = 1;
        weaponRot = 0.65;
      }
    } else if (walkPhase > 0) {
      state = 'walk';
      hop = strideStep === 1 || strideStep === 3 ? 2 : 0;
    } else {
      state = 'idle';
      const idleFrame = Math.floor(time / 0.45) % 2;
      bodyOy = idleFrame === 1 ? 1 : 0;
    }
  } else {
    hop = state === 'walk' && (strideStep === 1 || strideStep === 3)
      ? Math.max(Number(rawPose?.hop || 0), 2)
      : Number(rawPose?.hop || 0);
  }

  return {
    state,
    strideStep,
    sx: 1,
    sy: 1,
    shearX: 0,
    hop,
    bodyOx,
    bodyOy,
    bodyRot,
    weaponRot,
    weaponOx,
    weaponOy,
    offhandRot,
    offhandOx,
    offhandOy,
  };
}

const SLIME_STAGE1_GRID = [
  '......OO......',
  '.....ORRO.....',
  '....ORMMRO....',
  '...ORHHMMMO...',
  '..ORHMMMMMMO..',
  '.ORMMEEMMMMSO.',
  '.ORMMBMMEEMSO.',
  '.OMMMMMMMMMSSO',
  '.OMMMMMMMMSSSO',
  '..OSSMMMMSSSO.',
  '...OOOOOOOOO..',
];

const SLIME_STAGE2_GRID = [
  '......OO.......',
  '.....ORTO......',
  '....ORMVRO.....',
  '...ORHMTMMO....',
  '..ORMMVMMMMO...',
  '.ORMMGGMMGMSO..',
  '.OMTMVMMMMTSSO.',
  '.OMMMMMVMMSSSO.',
  '.OSSSSMMMTSSSO.',
  '..OSSSOOOSSSO..',
  '...OOO...OOO...',
];

const SLIME_STAGE3_GRID = [
  '...OO....OO....',
  '..OTRO..ORTO...',
  '..OMVROORVMO...',
  '.ORHMTMMTMVRO..',
  '.OMMVMMMMVMMO..',
  'ORMGGMMMMGGMSO.',
  'OMTMVMVVMMTSSO.',
  'OMMMVMMMMMSSSO.',
  'OSSSSMTMMSSSSO.',
  '.OOOOSSSSOOOO..',
];

const SLIME_STAGE4_SLUG_GRID = [
  '............OO..OO....',
  '...........OAO..OAO...',
  '..........OARO..OARO..',
  '......OOO.ORMMOORMMO..',
  '.....ORMMOOMMMMMMMMO..',
  '....ORMMMORRMGGMMGMSO.',
  '..OOOMMMMRMMMVMMMMSSO.',
  '.OSSOMMMMMMVOWOWOWO...',
  'OSSSOSSMMMMMOOOOOOO...',
  '.OOOSSSMMMSSSO........',
  '...OOOOOOOOOO.........',
];

function drawSlimeRig(ctx, u, norm, pal, pose, time) {
  const c = makeGridColors(pal);
  const idleSettle = pose.state === 'idle' && (Math.floor(time / 0.45) % 2 === 1) ? 1 : 0;
  const poseY = pose.state === 'windup' ? 1 : pose.state === 'strike' ? -1 : idleSettle;

  if (norm.stageIdx >= 3 || norm.spriteKey === 'demonic_slug') {
    const crawlOff = pose.state === 'walk' && (pose.strideStep === 1 || pose.strideStep === 3) ? -1 : 0;
    drawPixelArtGrid(ctx, u, SLIME_STAGE4_SLUG_GRID, -11, -11 + poseY + crawlOff, c, pal.isFlash);
    return;
  }
  const grid = norm.stageIdx === 0 ? SLIME_STAGE1_GRID : norm.stageIdx === 1 ? SLIME_STAGE2_GRID : SLIME_STAGE3_GRID;
  const ox = -Math.floor(grid[0].length / 2);
  drawPixelArtGrid(ctx, u, grid, ox, -grid.length + poseY, c, pal.isFlash);
}

const HOPPER_BODY_S1 = [
  '..........O..O.',
  '.........OA.OA.',
  '........OORRO..',
  '....OOOOORMEO..',
  '..OORMMMORMRO..',
  '.ORMMMMMMMRMO..',
  '.OMMMMMMMSSSO..',
  '..OSSSSSSOO.O..',
  '...........O...',
];

const HOPPER_BODY_CORRUPT = [
  '.......O..O..O.',
  '......OT.OA.OA.',
  '.....OORROORRO.',
  '....OORVTORGEO.',
  '..OORMMVTORMRO.',
  '.ORMTMMVMMMRMO.',
  '.OMMMMMMVSSSO..',
  '..OSSSSSSOO.O..',
  '...........O...',
];

const HOPPER_HIND_LEG = [
  '..OO..',
  '.ORMO.',
  '.OMSO.',
  'OSSO..',
  'O.O...',
];

function drawHopperRig(ctx, u, norm, pal, pose, time) {
  const c = makeGridColors(pal);
  const idleSettle = pose.state === 'idle' && (Math.floor(time / 0.45) % 2 === 1) ? 1 : 0;
  let legKick = 0;
  if (pose.state === 'windup') legKick = 1;
  else if (pose.state === 'strike') legKick = -2;
  else if (pose.state === 'walk' && (pose.strideStep === 1 || pose.strideStep === 3)) legKick = -2;

  const bodyGrid = norm.stageIdx >= 1 || norm.isCorrupted ? HOPPER_BODY_CORRUPT : HOPPER_BODY_S1;
  drawPixelArtGrid(ctx, u, bodyGrid, -7, -11 + idleSettle, c, pal.isFlash);
  drawPixelArtGrid(ctx, u, HOPPER_HIND_LEG, -6, -5 + legKick, c, pal.isFlash);
}

const WISP_FRAME_0 = [
  '.....OO.....',
  '....ORRO....',
  '...ORMMRO...',
  '..ORMAAMRO..',
  '.ORMAEEMARO.',
  '.ORMAEEAMRO.',
  '.OMMMAAMMMSO',
  '..OMMMMMSSO.',
  '...OSSMSSO..',
  '....OSSSO...',
  '.....OSO....',
  '......O.....',
];

const WISP_FRAME_1 = [
  '......OO....',
  '.....ORRO...',
  '...OORMMRO..',
  '..ORMAAMRO..',
  '.ORMAEEMARO.',
  '.ORMAEEAMRO.',
  '.OMMMAAMMMSO',
  '..OMMMMMSSO.',
  '...OSSMSSO..',
  '....OSSO....',
  '.....OO.....',
  '....O.......',
];

const WISP_CORRUPT_FRAME_0 = [
  '...O..OO..O.',
  '...O.OTRO.O.',
  '...OORMVRO..',
  '..ORTMAAMTO.',
  '.ORMVGGMVRO.',
  '.ORMTGGAMRO.',
  '.OMMMVAMMSO.',
  '..OMTMMMSSO.',
  '...OSSVSSO..',
  '....OSSSO...',
  '.....OSO....',
  '......O.....',
];

function drawWispRig(ctx, u, norm, pal, pose, time) {
  const c = makeGridColors(pal);
  const hoverFrame = Math.floor(time / 0.35) % 2;
  const floatY = (hoverFrame === 1 ? -5 : -4) + (pose.state === 'windup' ? 1 : pose.state === 'strike' ? -2 : 0);
  const corrupt = norm.stageIdx >= 1 || norm.isCorrupted;
  const grid = corrupt ? WISP_CORRUPT_FRAME_0 : (hoverFrame === 0 ? WISP_FRAME_0 : WISP_FRAME_1);

  drawPixelArtGrid(ctx, u, grid, -6, -12 + floatY, c, pal.isFlash);
}

const BEE_WING_UP = [
  '...OOO..OOO...',
  '..OAAAO.OAAO..',
  '..OAAAO.OAAO..',
  '...OOO...OO...',
];

const BEE_WING_DN = [
  '..OOO....OOO..',
  '..OAAO..OAAO..',
  '...OO....OO...',
];

const BEE_BODY_S1 = [
  '........OOOO..',
  '..OOOOOORMEO..',
  '.OOMOMOMMMRO..',
  'OOOMOMOMSSSO..',
  '..OOOOOSSSSO..',
];

const BEE_BODY_CORRUPT = [
  '........OOOO..',
  '..OOOOOORMGO..',
  '.OOMTMVMMMRO..',
  'OOOMOMTMSSSO..',
  '..OOOOOSSSSO..',
];

function drawBeeRig(ctx, u, norm, pal, pose, time) {
  const c = makeGridColors(pal);
  const hover = (Math.floor(time / 0.3) % 2) === 0 ? -5 : -4;
  const wingUp = (Math.floor(time / 0.08) % 2) === 0;
  const bodyGrid = norm.stageIdx >= 1 || norm.isCorrupted ? BEE_BODY_CORRUPT : BEE_BODY_S1;

  drawPixelArtGrid(ctx, u, wingUp ? BEE_WING_UP : BEE_WING_DN, -6, -12 + hover, c, pal.isFlash);
  drawPixelArtGrid(ctx, u, bodyGrid, -7, -9 + hover, c, pal.isFlash);
}

const BOAR_BODY_S1 = [
  '.....OOOOOOO......',
  '...OOSSSSSSSOO....',
  '..ORMMMMMMMMMRO...',
  '.ORMMMMMMMMMMMEO..',
  'OORMMMMMMMMMMMRRO.',
  'O.OMMMMMMMMMMMWWO.',
  '..OMMMMMMMMMSSWW..',
  '..OSSSSSSSSSOOO...',
];

const BOAR_BODY_CORRUPT = [
  '....OOTOTOTOO.....',
  '...OOSSVSVSSOO....',
  '..ORMTMMMMVMMRO...',
  '.ORMVMMMMMTMMMGO..',
  'OORMMMMMMMMMMMRRO.',
  'O.OMMMVMMMMMMMWWO.',
  '..OMMMMMMMMTSSWW..',
  '..OSSSSSSSSSOOO...',
];

const BOAR_LEGS = [
  '..OO......OO..',
  '.OSMO....OSMO.',
  '..OO......OO..',
];

function drawBoarRig(ctx, u, norm, pal, pose, time) {
  const c = makeGridColors(pal);
  let legOx = 0;
  if (pose.state === 'walk') {
    legOx = pose.strideStep === 0 ? -1 : pose.strideStep === 2 ? 1 : 0;
  } else if (pose.state === 'windup') legOx = 1;
  else if (pose.state === 'strike') legOx = -1;

  const bodyGrid = norm.stageIdx >= 1 || norm.isCorrupted ? BOAR_BODY_CORRUPT : BOAR_BODY_S1;
  drawPixelArtGrid(ctx, u, BOAR_LEGS, -7 + legOx, -3, c, pal.isFlash);
  drawPixelArtGrid(ctx, u, bodyGrid, -9, -10, c, pal.isFlash);
}

const HOUND_BODY_S1 = [
  '.............OO...',
  '............OASO..',
  '...........ORMROO.',
  'OO........ORMEEMRO',
  'OSSO..OOOOORMMMMWO',
  '.OSSORMMMMMMMRROO.',
  '..OORMMMMMMMMMSO..',
  '...OMMMMMMMMMSSO..',
  '...OSSSSSSSSSOO...',
];

const HOUND_BODY_CORRUPT = [
  '..........OO.OO...',
  '.........OATOASO..',
  '........OATORMROO.',
  'OA.....OATORMGEMRO',
  'OATO..OOOTORMMMMWO',
  '.OATORMMVMMVMRROO.',
  '..OORMMMVMMMMMSO..',
  '...OMMMMMMMMVSSO..',
  '...OSSSSSSSSSOO...',
];

const HOUND_LEGS_A = [
  '..OO......OO..',
  '.OSMO....OSMO.',
  '.OSSO....OSSO.',
  '..OO......OO..',
];

const HOUND_LEGS_B = [
  '.OO........OO.',
  '.OMO......OMO.',
  '..OO......OO..',
];

function drawHoundRig(ctx, u, norm, pal, pose, time) {
  const c = makeGridColors(pal);
  const isHellHound = norm.spriteKey === 'hell_hound' || norm.stageIdx >= 3;
  const corrupt = isHellHound || norm.stageIdx >= 1 || norm.isCorrupted;

  let legOx = 0;
  if (pose.state === 'walk') {
    if (pose.strideStep === 0) legOx = -1;
    else if (pose.strideStep === 2) legOx = 1;
  } else if (pose.state === 'windup') legOx = 1;
  else if (pose.state === 'strike') legOx = -1;

  const bodyGrid = corrupt ? HOUND_BODY_CORRUPT : HOUND_BODY_S1;
  const legGrid = (pose.strideStep === 1 || pose.strideStep === 3) ? HOUND_LEGS_B : HOUND_LEGS_A;

  drawPixelArtGrid(ctx, u, legGrid, -7 + legOx, -4, c, pal.isFlash);
  drawPixelArtGrid(ctx, u, bodyGrid, -9, -12, c, pal.isFlash);
}

function drawHumanoidRig(ctx, u, norm, pal, pose, time, cfg) {
  const {
    bodyW = 10,
    bodyH = 12,
    headW = 8,
    headH = 8,
    shoulderW = 0,
    weapon = null,
    shield = false,
    robe = false,
    horns = false,
    crown = false,
    hood = false,
  } = cfg;

  let legLOff = 0;
  let legROff = 0;
  if (pose.state === 'walk') {
    if (pose.strideStep === 0) { legLOff = 2; legROff = -2; }
    else if (pose.strideStep === 2) { legLOff = -2; legROff = 2; }
  } else if (pose.state === 'windup') {
    legLOff = -2; legROff = 2;
  } else if (pose.state === 'strike') {
    legLOff = 3; legROff = -1;
  }

  const legY = -8;
  const torsoY = legY - bodyH;
  const headY = torsoY - headH;

  // Back cape for bosses / leaders (sweeps back on strike/walk passing frames)
  if (crown || cfg.cape) {
    const capeSweep = pose.state === 'strike' || (pose.state === 'walk' && (pose.strideStep === 1 || pose.strideStep === 3)) ? -2 : 0;
    pxBox(ctx, u, -bodyW / 2 - 3 + capeSweep, torsoY + 1, bodyW + 4, bodyH + 6, pal, 'shadow');
  }

  // Offhand / Shield behind body
  if (shield) {
    drawShield(ctx, u, pal, -bodyW / 2 - 2, torsoY + 5, pose.offhandRot || 0, pose.offhandOx || 0, pose.offhandOy || 0);
  }

  // Legs or Robe hem
  if (robe) {
    pxBox(ctx, u, -bodyW / 2 - 1, legY - 2, bodyW + 2, 10, pal, 'shadow');
  } else {
    pxBox(ctx, u, -bodyW / 2 + 1 + legLOff * 0.5, legY, 4, 8, pal, 'shadow');
    pxBox(ctx, u, bodyW / 2 - 5 + legROff * 0.5, legY, 4, 8, pal, 'mid');
  }

  // Torso
  pxBox(ctx, u, -bodyW / 2, torsoY, bodyW, bodyH, pal, 'mid');
  if (shoulderW > 0) {
    pxBox(ctx, u, -bodyW / 2 - shoulderW, torsoY, shoulderW + 2, 5, pal, 'rim');
    pxBox(ctx, u, bodyW / 2 - 2, torsoY, shoulderW + 2, 5, pal, 'rim');
  }

  // Head
  pxBox(ctx, u, -headW / 2, headY, headW, headH, pal, hood ? 'shadow' : 'rim');
  if (crown) {
    pxBox(ctx, u, -headW / 2, headY - 4, headW, 4, pal, 'accent');
    pxBox(ctx, u, -headW / 2 - 2, headY - 7, 2, 4, pal, 'accent');
    pxBox(ctx, u, headW / 2, headY - 7, 2, 4, pal, 'accent');
  } else if (horns || norm.stageIdx >= 2) {
    pxBox(ctx, u, -headW / 2 - 2, headY - 3, 2, 4, pal, 'accent');
    pxBox(ctx, u, headW / 2, headY - 3, 2, 4, pal, 'accent');
  }

  if (!pal.isFlash) {
    px(ctx, u, -2, headY + 3, 2, 2, pal.eye);
    px(ctx, u, 2, headY + 3, 2, 2, pal.eye);
  }

  // Front Weapon Arm
  if (weapon) {
    drawWeapon(ctx, u, weapon, pal, bodyW / 2 + 2, torsoY + 5, pose.weaponRot || 0, pose.weaponOx || 0, pose.weaponOy || 0);
  } else {
    // Clawed arm
    pxBox(ctx, u, bodyW / 2, torsoY + 2, 3, 8, pal, 'rim');
  }

  drawCorruptionDetails(ctx, u, norm, pal, time, bodyW, Math.abs(headY));
}

function drawArchetypeGeometry(ctx, u, norm, pal, pose, time) {
  const k = norm.spriteKey;
  const a = norm.archetype;

  if (
    a === 'slime' || a === 'mint_gel' ||
    k === 'poring' || k === 'rose_gel' || k === 'mint_gel' || k === 'slime' ||
    k === 'tainted_gel' || k === 'poporing' || k === 'possessed_blighted_gel' || k === 'demonic_slug'
  ) {
    drawSlimeRig(ctx, u, norm, pal, pose, time);
    return 18;
  }
  if (k === 'hopper' || k === 'meadow_critter') {
    drawHopperRig(ctx, u, norm, pal, pose, time);
    return 18;
  }
  if (k === 'bee') {
    drawBeeRig(ctx, u, norm, pal, pose, time);
    return 18;
  }
  if (k === 'boar' || k === 'early_edge_hell_scab' || k === 'hell_scab' || a === 'hell_scab') {
    drawBoarRig(ctx, u, norm, pal, pose, time);
    return 19;
  }
  if (k === 'scavenger' || k === 'hell_hound' || k === 'wolf') {
    drawHoundRig(ctx, u, norm, pal, pose, time);
    return 20;
  }
  if (k === 'zombie') {
    drawHumanoidRig(ctx, u, norm, pal, pose, time, { bodyW: 10, bodyH: 12, headW: 8, headH: 8 });
    return 28;
  }
  if (k === 'goblin') {
    drawHumanoidRig(ctx, u, norm, pal, pose, time, { bodyW: 9, bodyH: 10, headW: 8, headH: 7, weapon: 'dagger' });
    return 25;
  }
  if (k === 'armored_minion') {
    drawHumanoidRig(ctx, u, norm, pal, pose, time, { bodyW: 11, bodyH: 12, headW: 8, headH: 8, shoulderW: 2, weapon: 'dagger', shield: true });
    return 28;
  }
  if (k === 'pack_leader') {
    drawHumanoidRig(ctx, u, norm, pal, pose, time, { bodyW: 12, bodyH: 13, headW: 8, headH: 8, shoulderW: 3, weapon: 'cleaver', cape: true, horns: true });
    return 30;
  }
  if (k === 'priest') {
    drawHumanoidRig(ctx, u, norm, pal, pose, time, { bodyW: 10, bodyH: 13, headW: 8, headH: 8, robe: true, hood: true, weapon: 'staff' });
    return 29;
  }
  if (k === 'abyssal_mage' || k === 'wraith') {
    drawHumanoidRig(ctx, u, norm, pal, pose, time, { bodyW: 11, bodyH: 14, headW: 8, headH: 8, shoulderW: 2, robe: true, hood: true, horns: true, weapon: 'staff' });
    return 31;
  }
  if (k === 'doom_knight') {
    drawHumanoidRig(ctx, u, norm, pal, pose, time, { bodyW: 13, bodyH: 14, headW: 9, headH: 8, shoulderW: 3, horns: true, weapon: 'greatsword', shield: true, cape: true });
    return 32;
  }
  if (k === 'brute' || k === 'pit_brute' || k === 'golem') {
    drawHumanoidRig(ctx, u, norm, pal, pose, time, {
      bodyW: 16,
      bodyH: 15,
      headW: 9,
      headH: 7,
      shoulderW: 4,
      horns: k === 'pit_brute',
      weapon: 'club',
    });
    return 32;
  }
  if (norm.isBoss || k === 'boss_monarch') {
    drawHumanoidRig(ctx, u, norm, pal, pose, time, {
      bodyW: 16,
      bodyH: 16,
      headW: 10,
      headH: 9,
      shoulderW: 5,
      crown: true,
      cape: true,
      weapon: 'halberd',
      shield: true,
    });
    return 36;
  }

  // Fallback for any custom/legacy sprite
  drawHumanoidRig(ctx, u, norm, pal, pose, time, { bodyW: 10, bodyH: 12, headW: 8, headH: 8, weapon: 'dagger' });
  return 28;
}

function drawStatusEffects(ctx, u, enemy, renderHeightPx, time) {
  if (enemy.chillTimer > 0) {
    ctx.fillStyle = 'rgba(103, 232, 249, 0.75)';
    ctx.fillRect(-Math.round(8 * u), -Math.round(renderHeightPx * 0.65), Math.max(2, Math.round(2 * u)), Math.max(2, Math.round(2 * u)));
    ctx.fillRect(Math.round(6 * u), -Math.round(renderHeightPx * 0.45), Math.max(2, Math.round(2 * u)), Math.max(2, Math.round(2 * u)));
  }
  if (enemy.burnTimer > 0) {
    const f = Math.sin(time * 16) * 2;
    ctx.fillStyle = '#fb923c';
    ctx.fillRect(Math.round((-4 + f) * u), -Math.round(renderHeightPx * 0.8), Math.max(2, Math.round(2 * u)), Math.max(2, Math.round(2 * u)));
    ctx.fillStyle = '#fde047';
    ctx.fillRect(Math.round((4 - f) * u), -Math.round(renderHeightPx * 0.5), Math.max(2, Math.round(2 * u)), Math.max(2, Math.round(2 * u)));
  }
  if (enemy.poisonTimer > 0) {
    const d = (time * 6) % 4;
    ctx.fillStyle = '#84cc16';
    ctx.fillRect(Math.round(-3 * u), -Math.round(renderHeightPx * 0.4 + d * u), Math.max(2, Math.round(2 * u)), Math.max(2, Math.round(2 * u)));
  }
}

function drawAggroAndModPips(ctx, sx, sy, renderHeightPx, norm) {
  const topY = Math.round(sy - renderHeightPx - 6);

  // Instant aggro crimson chevron
  if (norm.instantAggro) {
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(Math.round(sx - 3), topY - 8, 6, 5);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(Math.round(sx - 2), topY - 7, 4, 3);
  }

  // Modifier rune pips
  if (norm.modifiers.length > 0) {
    const pipW = 4;
    const gap = 2;
    const totalW = norm.modifiers.length * pipW + (norm.modifiers.length - 1) * gap;
    let pxStart = Math.round(sx - totalW / 2);
    const pipY = topY - (norm.instantAggro ? 14 : 7);

    for (let i = 0; i < norm.modifiers.length; i++) {
      const m = norm.modifiers[i];
      const color = m === 'plus_hp' || m === 'hp_aura'
        ? '#22c55e'
        : m === 'plus_atk' || m === 'atk_aura'
          ? '#ef4444'
          : m === 'plus_spd'
            ? '#38bdf8'
            : '#f59e0b';
      ctx.fillStyle = OUTLINE;
      ctx.fillRect(pxStart - 1, pipY - 1, pipW + 2, pipW + 2);
      ctx.fillStyle = color;
      ctx.fillRect(pxStart, pipY, pipW, pipW);
      pxStart += pipW + gap;
    }
  }
}

function drawHpBar(ctx, sx, sy, renderHeightPx, enemy, norm, barColor, isTarget) {
  const maxHp = Number(enemy.maxHp ?? 1);
  const hp = Number(enemy.hp ?? maxHp);
  if (!norm.isBoss && !isTarget && hp >= maxHp) return;

  const barW = norm.isBoss ? 56 : Math.max(26, Math.min(44, Math.round(renderHeightPx * 0.55)));
  const barH = norm.isBoss ? 5 : 4;
  const x = Math.round(sx - barW / 2);
  const y = Math.round(sy - renderHeightPx - 6);
  const frac = maxHp > 0 ? clamp(hp / maxHp, 0, 1) : 0;

  ctx.fillStyle = OUTLINE;
  ctx.fillRect(x - 1, y - 1, barW + 2, barH + 2);
  ctx.fillStyle = '#271c24';
  ctx.fillRect(x, y, barW, barH);
  ctx.fillStyle = barColor || (norm.isBoss ? '#c084fc' : '#e64855');
  ctx.fillRect(x, y, Math.round(barW * frac), barH);

  if (isTarget) {
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 1;
    ctx.strokeRect(x - 2, y - 2, barW + 4, barH + 4);
  }
}

/**
 * Computes the on-screen visual bounding box of an enemy sprite anchored at
 * (groundX, groundY) for accurate cursor hover/aim hit-testing across all
 * enemy heights (eliminating isometric ground-plane parallax misses).
 * @param {object} enemy
 * @param {number} groundX
 * @param {number} groundY
 * @param {number} [time=0]
 * @returns {{ left: number, right: number, top: number, bottom: number, width: number, height: number, centerX: number, centerY: number }}
 */
export function getEnemyScreenHitbox(enemy, groundX, groundY, time = 0) {
  const norm = normalizeEnemy(enemy);
  const worldHeightM = getEnemyWorldHeightM(enemy);
  const renderHeightPx = Math.max(16, Math.round(worldHeightM * RENDER_PX_PER_METER));
  const zHeight = Number(enemy?.zHeight ?? 0);

  const extSpec = resolveExternalSprite(norm, enemy);
  const extEntry = extSpec ? getLoadedExternalSprite(extSpec.cacheKey, extSpec.url, extSpec.frames || 1) : null;
  const hoverPx = getEnemyHoverPx(extSpec?.spriteKey || norm.spriteKey, renderHeightPx, time);
  const backNorm = resolveBackViewNormalization(extSpec, extEntry);

  let drawW;
  let drawH = renderHeightPx;
  if (extEntry?.img?.naturalWidth && extEntry?.img?.naturalHeight) {
    const frames = Math.max(1, extSpec?.frames || 1);
    const frameW = extEntry.img.naturalWidth / frames;
    const aspect = frameW / Math.max(1, extEntry.img.naturalHeight);
    drawH = Math.max(16, Math.round(renderHeightPx * backNorm.scale));
    drawW = Math.max(20, Math.round(drawH * aspect));
  } else {
    const fallbackAspect = norm.isBoss || WIDE_ENEMY_KEYS.has(norm.spriteKey) || COMPACT_ENEMY_KEYS.has(norm.spriteKey)
      ? 1.05
      : 0.88;
    drawW = Math.max(22, Math.round(renderHeightPx * fallbackAspect));
  }

  const padX = 6;
  const padTop = 5;
  const padBottom = 8;
  const baseBottom = groundY - zHeight - hoverPx;
  const halfW = drawW * 0.5 + padX;
  const left = groundX - halfW;
  const right = groundX + halfW;
  const top = baseBottom - drawH - padTop;
  const bottom = baseBottom + padBottom;

  return {
    left,
    right,
    top,
    bottom,
    width: right - left,
    height: bottom - top,
    centerX: groundX,
    centerY: (top + bottom) * 0.5,
  };
}

/**
 * Draws a crisp, pixel-art multi-part enemy anchored at ground contact (Math.round(sx), Math.round(sy)).
 * @param {CanvasRenderingContext2D} ctx
 * @param {object} enemy
 * @param {number} sx
 * @param {number} sy
 * @param {number} [time=0]
 * @param {object} [options={}]
 */
export function drawCompositeEnemy(ctx, enemy, sx, sy, time = 0, options = {}) {
  if (!ctx || !enemy) return;

  const norm = normalizeEnemy(enemy);
  const worldHeightM = getEnemyWorldHeightM(enemy);
  const renderHeightPx = Math.max(16, Math.round(worldHeightM * RENDER_PX_PER_METER));

  const pose = computeEnemyPose(enemy, options.pose, time);
  const zHeight = Number(options.zHeight ?? enemy.zHeight ?? 0);
  const showHpBar = options.showHpBar !== false;
  const isTarget = Boolean(options.isTarget);

  const groundX = Math.round(sx);
  const groundY = Math.round(sy);
  const shadowScale = Math.max(0.55, 1 - (pose.hop + zHeight) * 0.02);

  const extSpec = resolveExternalSprite(norm, enemy);
  const extEntry = extSpec ? getLoadedExternalSprite(extSpec.cacheKey, extSpec.url, extSpec.frames || 1) : null;
  const resolvedKey = extSpec?.spriteKey || norm.spriteKey;
  const hoverPx = getEnemyHoverPx(resolvedKey, renderHeightPx, time);
  const isFloating = hoverPx > 0;

  ctx.save();
  ctx.imageSmoothingEnabled = false;

  // 1. Ground Contact Shadow
  drawGroundShadow(ctx, groundX, groundY, renderHeightPx, shadowScale, resolvedKey);

  // 2. Aura / Halo Underlay
  drawAuraUnderlay(ctx, groundX, groundY, renderHeightPx, norm, time);

  // 3-7. Articulated Body & Status Cues (sx = 1, sy = 1, shearX = 0)
  const pal = resolvePalette(norm, enemy.hitFlash || 0, enemy.activeTelegraph, time);
  const canonicalH = norm.isBoss ? 36 : norm.archetype === 'slime' && norm.stageIdx < 3 ? 18 : 28;
  const u = renderHeightPx / canonicalH;

  ctx.save();
  if (extEntry) {
    const { img, flashCanvas } = extEntry;
    const frames = Math.max(1, extSpec?.frames || 1);
    const frameW = frames > 1 ? img.naturalWidth / frames : img.naturalWidth;
    const frameH = Math.max(1, img.naturalHeight);
    const aspect = frameW / frameH;
    const backNorm = resolveBackViewNormalization(extSpec, extEntry);
    const drawH = Math.max(12, Math.round(renderHeightPx * backNorm.scale));
    const drawW = Math.max(12, Math.round(drawH * aspect));
    const bottomAdjustPx = Math.round((backNorm.bottomDeltaFrac || 0) * drawH);

    let spriteOx = 0;
    let spriteOy = 0;
    if (pose.state === 'idle') {
      spriteOy = isFloating ? 0 : (Math.floor(time / 0.55) % 2 === 1 ? 1 : 0);
    } else if (pose.state === 'walk') {
      spriteOy = pose.strideStep === 1 || pose.strideStep === 3 ? -1 : 0;
    } else if (pose.state === 'windup') {
      spriteOx = -1;
      spriteOy = 1;
    } else if (pose.state === 'strike') {
      spriteOx = 2;
      spriteOy = -1;
    } else if (pose.state === 'hit') {
      spriteOx = -2;
    }

    // Plant standing sprites firmly into their ground shadow rather than hovering above it
    const groundSinkPx = isFloating ? 0 : 2;
    ctx.translate(
      Math.round(groundX + spriteOx),
      Math.round(groundY + groundSinkPx + bottomAdjustPx - zHeight - hoverPx + spriteOy)
    );
    ctx.scale(extSpec.useFlip && enemy.flip ? -1 : 1, 1);
    ctx.imageSmoothingEnabled = false;

    const tinted = extSpec.tintVariant && extSpec.tintVariant !== 'base'
      ? getTintedExternalCanvas(extEntry, extSpec.tintVariant)
      : img;
    const srcImg = pal.isFlash && flashCanvas ? flashCanvas : (tinted || img);
    if (frames > 1) {
      const frameIdx = resolveEnemyStrip4Frame(pose, enemy, resolvedKey, time);
      const sx = Math.round(frameIdx * frameW);
      ctx.drawImage(
        srcImg,
        sx,
        0,
        Math.round(frameW),
        frameH,
        Math.round(-drawW / 2),
        Math.round(-drawH),
        drawW,
        drawH
      );
    } else {
      ctx.drawImage(srcImg, Math.round(-drawW / 2), Math.round(-drawH), drawW, drawH);
    }
    drawStatusEffects(ctx, u, enemy, renderHeightPx, time);
  } else {
    ctx.translate(groundX, Math.round(groundY - pose.hop - zHeight + pose.bodyOy));
    ctx.rotate(pose.bodyRot);
    ctx.scale(enemy.flip ? -1 : 1, 1);
    if (pose.bodyOx) ctx.translate(Math.round(pose.bodyOx * u * 0.5), 0);

    drawArchetypeGeometry(ctx, u, norm, pal, pose, time);
    drawStatusEffects(ctx, u, enemy, renderHeightPx, time);
  }
  ctx.restore();

  // 7b. Active Skill Windup Glint & Pulsing Rim Halo (works on all strip4 & procedural enemies)
  if (enemy.activeTelegraph) {
    const tel = enemy.activeTelegraph;
    const progress = Math.max(0, Math.min(1, 1 - tel.timer / Math.max(0.01, tel.maxTimer)));
    const themeCol = tel.theme === 'cryo' ? '#38bdf8'
      : tel.theme === 'blight' ? '#84cc16'
      : tel.theme === 'occult' ? '#c084fc'
      : tel.theme === 'rally' ? '#fbbf24'
      : tel.theme === 'pyro' ? '#f97316'
      : '#ef4444';
    const flash = Math.sin(time * 24) > 0;
    const topY = Math.round(groundY - hoverPx - pose.hop - zHeight - renderHeightPx * 0.62);
    const starR = Math.round(5 + progress * 6);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.28 + progress * 0.32 + (flash ? 0.16 : 0);
    ctx.strokeStyle = flash ? '#ffffff' : themeCol;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.ellipse(groundX, topY, Math.round(renderHeightPx * 0.34), Math.round(renderHeightPx * 0.34), 0, time * 5, time * 5 + Math.PI * 1.4);
    ctx.stroke();
    // Crisp 4-point telegraph warning star above caster's silhouette
    const starY = Math.round(groundY - hoverPx - pose.hop - zHeight - renderHeightPx - 6);
    ctx.globalAlpha = 0.78 + progress * 0.22;
    ctx.fillStyle = themeCol;
    ctx.fillRect(groundX - starR, starY - 1, starR * 2 + 1, 2);
    ctx.fillRect(groundX - 1, starY - starR, 2, starR * 2 + 1);
    ctx.fillStyle = '#ffffff';
    const core = Math.max(1, Math.floor(starR * 0.45));
    ctx.fillRect(groundX - core, starY, core * 2 + 1, 1);
    ctx.fillRect(groundX, starY - core, 1, core * 2 + 1);
    ctx.restore();
  }

  // 8. Modifier Rune Pips, Aggro Chevron & HP Bar
  const topOffset = hoverPx + pose.hop + zHeight;
  drawAggroAndModPips(ctx, groundX, groundY - topOffset, renderHeightPx, norm);
  if (showHpBar) {
    drawHpBar(ctx, groundX, groundY - topOffset, renderHeightPx, enemy, norm, options.barColor, isTarget);
  }

  ctx.restore();
}

/**
 * Renders a centered thumbnail of an enemy archetype/stage/variant into a UI canvas.
 * @param {HTMLCanvasElement} canvas
 * @param {string} spriteKey
 * @param {string} [variant='base']
 * @param {number} [stageIndex=0]
 * @param {string[]} [modifiers=[]]
 */
export function drawCompositeEnemyThumb(canvas, spriteKey, variant = 'base', stageIndex = 0, modifiers = []) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingEnabled = false;

  const syntheticEnemy = {
    lineageKey: spriteKey,
    spriteKey,
    variant,
    stageIndex,
    modifiers: Array.isArray(modifiers) ? modifiers : [],
    hp: 100,
    maxHp: 100,
    walkPhase: 0,
  };

  const norm = normalizeEnemy(syntheticEnemy);
  const extSpec = resolveExternalSprite(norm, syntheticEnemy);
  if (extSpec && !getLoadedExternalSprite(extSpec.cacheKey, extSpec.url)) {
    queueExternalThumbCallback(extSpec.cacheKey, extSpec.url, () => {
      drawCompositeEnemyThumb(canvas, spriteKey, variant, stageIndex, modifiers);
    });
  }

  const worldH = getEnemyWorldHeightM(syntheticEnemy);
  const rawPx = worldH * RENDER_PX_PER_METER;
  const maxThumbH = Math.max(16, canvas.height * 0.72);
  const fitScale = rawPx > maxThumbH ? maxThumbH / rawPx : 1;

  ctx.save();
  ctx.translate(Math.round(canvas.width / 2), Math.round(canvas.height * 0.85));
  ctx.scale(fitScale, fitScale);
  drawCompositeEnemy(ctx, syntheticEnemy, 0, 0, 0, { showHpBar: false });
  ctx.restore();
}
