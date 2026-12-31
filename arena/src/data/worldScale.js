/**
 * Player-Relative Real-World Proportions (1 world unit ≈ 1 meter)
 * Pure data module — zero DOM/browser globals.
 */

export const HERO_HEIGHT_M = 1.78;
export const HERO_RADIUS_M = 0.42;
export const HERO_RENDER_PX = 62;
export const PX_PER_METER = HERO_RENDER_PX / HERO_HEIGHT_M;

export const PROP_WORLD_METRICS = Object.freeze({
  // Buildings & Gates
  cathedral_hall: Object.freeze({ w: 6.4, h: 4.6, heightM: 8.5 }),
  guild_hall: Object.freeze({ w: 5.4, h: 3.8, heightM: 6.4 }),
  armory_building: Object.freeze({ w: 5.0, h: 3.6, heightM: 5.8 }),
  apothecary_shop: Object.freeze({ w: 4.6, h: 3.6, heightM: 5.4 }),
  gate_arch: Object.freeze({ w: 4.4, h: 2.2, heightM: 5.8, archClearanceM: 3.2 }),
  bastion_gate: Object.freeze({ w: 4.4, h: 2.2, heightM: 5.6, archClearanceM: 3.3 }),
  cathedral_arch: Object.freeze({ w: 4.0, h: 1.8, heightM: 5.2, archClearanceM: 3.2 }),
  stone_wall: Object.freeze({ w: 2.2, h: 1.1, heightM: 3.8 }),
  palisade_wall: Object.freeze({ w: 2.2, h: 1.0, heightM: 2.9 }),
  watchtower: Object.freeze({ w: 2.6, h: 2.6, heightM: 7.4 }),
  outpost_hall: Object.freeze({ w: 5.0, h: 3.6, heightM: 5.6 }),
  smithy_shelter: Object.freeze({ w: 3.8, h: 2.6, heightM: 3.6 }),
  wall: Object.freeze({ w: 1.8, h: 1.0, heightM: 3.0 }),

  // Landmarks, Stalls & Foliage
  fountain: Object.freeze({ w: 4.2, h: 4.2, heightM: 3.4, radius: 2.1 }),
  shrine: Object.freeze({ w: 2.0, h: 2.0, heightM: 3.2 }),
  statue: Object.freeze({ w: 1.6, h: 1.6, heightM: 3.4 }),
  pillar: Object.freeze({ w: 1.1, h: 1.1, heightM: 3.8 }),
  stall: Object.freeze({ w: 3.2, h: 2.0, heightM: 3.0 }),
  garden_tree: Object.freeze({ w: 2.2, h: 2.2, heightM: 5.2, radius: 0.75 }),
  tree: Object.freeze({ w: 2.2, h: 2.2, heightM: 5.2, radius: 0.75 }),
  bush: Object.freeze({ w: 1.3, h: 1.3, heightM: 1.15 }),
  hedge: Object.freeze({ w: 2.0, h: 1.0, heightM: 1.35 }),
  flower_planter: Object.freeze({ w: 1.2, h: 1.2, heightM: 0.85, radius: 0.6 }),

  // Props & Destructibles
  training_dummy: Object.freeze({ w: 0.9, h: 0.9, heightM: 1.75 }),
  dummy: Object.freeze({ w: 0.9, h: 0.9, heightM: 1.75 }),
  barrel: Object.freeze({ w: 0.85, h: 0.85, heightM: 0.95 }),
  crate: Object.freeze({ w: 0.9, h: 0.9, heightM: 0.9 }),
  bench: Object.freeze({ w: 1.8, h: 0.85, heightM: 0.9 }),
  lantern: Object.freeze({ w: 0.7, h: 0.7, heightM: 2.9 }),
  torch: Object.freeze({ w: 0.8, h: 0.8, heightM: 1.8 }),
  brazier: Object.freeze({ w: 0.8, h: 0.8, heightM: 1.35 }),
  banner: Object.freeze({ w: 0.8, h: 0.8, heightM: 3.4 }),
  royal_banner: Object.freeze({ w: 0.8, h: 0.8, heightM: 3.4 }),
  supply_display: Object.freeze({ w: 1.8, h: 1.1, heightM: 1.45 }),
  weapon_rack: Object.freeze({ w: 1.6, h: 0.85, heightM: 1.85 }),
  anvil: Object.freeze({ w: 1.0, h: 0.85, heightM: 0.95 }),
  grindstone: Object.freeze({ w: 1.0, h: 0.85, heightM: 1.05 }),
  potion_table: Object.freeze({ w: 1.6, h: 1.0, heightM: 1.15 }),
  signpost: Object.freeze({ w: 0.75, h: 0.75, heightM: 2.1 }),
  fence: Object.freeze({ w: 1.8, h: 0.6, heightM: 1.1 }),
  urn: Object.freeze({ w: 0.75, h: 0.75, heightM: 1.05 }),
  bone_cage: Object.freeze({ w: 1.4, h: 1.4, heightM: 1.9 }),
  campfire: Object.freeze({ w: 1.3, h: 1.3, heightM: 0.65 }),
  grave: Object.freeze({ w: 1.0, h: 1.2, heightM: 1.25 }),
  corrupted_growth: Object.freeze({ w: 1.5, h: 1.5, heightM: 2.1 }),
  rock: Object.freeze({ w: 1.4, h: 1.4, heightM: 1.2 }),
  lava_pool: Object.freeze({ w: 2.6, h: 2.6, heightM: 0.1 }),

  // Map 2 (Sunlit Meadows)
  camp_tent: Object.freeze({ w: 3.4, h: 2.6, heightM: 3.1 }),
  timber_barricade: Object.freeze({ w: 2.0, h: 0.85, heightM: 1.25 }),
  meadow_tree: Object.freeze({ w: 2.2, h: 2.2, heightM: 5.4, radius: 0.78 }),
  wildflower_patch: Object.freeze({ w: 1.4, h: 1.4, heightM: 0.45 }),

  // Map 3 (Whispering Wilds)
  thicket_tree: Object.freeze({ w: 2.4, h: 2.4, heightM: 6.0, radius: 0.85 }),
  mossy_log: Object.freeze({ w: 2.2, h: 0.9, heightM: 0.85 }),
  bee_hive: Object.freeze({ w: 1.1, h: 1.1, heightM: 1.55 }),

  // Map 4 (Sunken Ruins)
  ruin_arch: Object.freeze({ w: 4.0, h: 1.8, heightM: 5.0, archClearanceM: 3.1 }),
  cracked_pillar: Object.freeze({ w: 1.2, h: 1.2, heightM: 3.6 }),
  sunken_obelisk: Object.freeze({ w: 1.5, h: 1.5, heightM: 4.6 }),

  // Map 5 (Hollow Caverns)
  cavern_arch: Object.freeze({ w: 4.2, h: 1.9, heightM: 5.2, archClearanceM: 3.2 }),
  jagged_crag: Object.freeze({ w: 2.1, h: 1.8, heightM: 3.8 }),
  ash_pillar: Object.freeze({ w: 1.25, h: 1.25, heightM: 4.0 }),

  // Map 6 (Festering Mire)
  twisted_tree: Object.freeze({ w: 2.1, h: 2.1, heightM: 5.0, radius: 0.72 }),
  mire_totem: Object.freeze({ w: 1.15, h: 1.15, heightM: 2.9 }),

  // Map 7 (Hellforge Depths)
  infernal_pillar: Object.freeze({ w: 1.3, h: 1.3, heightM: 4.4 }),
  hell_altar: Object.freeze({ w: 2.8, h: 2.2, heightM: 3.4 }),
  obsidian_arch: Object.freeze({ w: 4.4, h: 2.0, heightM: 5.6, archClearanceM: 3.3 }),
});
