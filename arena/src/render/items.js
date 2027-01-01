/**
 * Ragnarok Online-Style Pixel Item Icons & Isometric Floor Loot Rendering.
 *
 * Pure render-layer module: no imports from or mutations to core/ or data/.
 */

import { RARITIES } from '../gear.js';
import { bumpAssetVersion } from './assetVersion.js';
import { RENDER_SCALE } from './renderScale.js';
import { getCustomWeaponCanvas, hasCustomWeaponArt } from './weaponArt.js';

// Existing 24 pixel-art weapon/gear PNGs (reused from hero equipment layer)
import amuletPendantPng from '../../assets/sprites/weapons/amulet_pendant.webp';
import axeHandaxePng from '../../assets/sprites/weapons/axe_handaxe.webp';
import bowLongbowPng from '../../assets/sprites/weapons/bow_longbow.webp';
import chestMantlePng from '../../assets/sprites/weapons/chest_mantle.webp';
import chestPlatePng from '../../assets/sprites/weapons/chest_plate.webp';
import chestRobePng from '../../assets/sprites/weapons/chest_robe.webp';
import chestShadowPng from '../../assets/sprites/weapons/chest_shadow.webp';
import daggerCrimsonPng from '../../assets/sprites/weapons/dagger_crimson.webp';
import daggerVenomPng from '../../assets/sprites/weapons/dagger_venom.webp';
import focusOrbPng from '../../assets/sprites/weapons/focus_orb.webp';
import grimoireTomePng from '../../assets/sprites/weapons/grimoire_tome.webp';
import helmBeretPng from '../../assets/sprites/weapons/helm_beret.webp';
import helmBonePng from '../../assets/sprites/weapons/helm_bone.webp';
import helmCrownPng from '../../assets/sprites/weapons/helm_crown.webp';
import helmIronPng from '../../assets/sprites/weapons/helm_iron.webp';
import maceSunmacePng from '../../assets/sprites/weapons/mace_sunmace.webp';
import quiverEmeraldPng from '../../assets/sprites/weapons/quiver_emerald.webp';
import relicHolyPng from '../../assets/sprites/weapons/relic_holy.webp';
import shieldAegisPng from '../../assets/sprites/weapons/shield_aegis.webp';
import shieldBucklerPng from '../../assets/sprites/weapons/shield_buckler.webp';
import spearTemplarPng from '../../assets/sprites/weapons/spear_templar.webp';
import staffEldritchPng from '../../assets/sprites/weapons/staff_eldritch.webp';
import swordBroadswordPng from '../../assets/sprites/weapons/sword_broadsword.webp';
import wandOakwoodPng from '../../assets/sprites/weapons/wand_oakwood.webp';

// 24 bespoke pixel-art item PNGs (consumables, salvage materials, gloves, boots, scepter, sapphire tear, mythic pack 1)
import consRedPotionPng from '../../assets/sprites/items/cons_red_potion.webp';
import consCrimsonDraughtPng from '../../assets/sprites/items/cons_crimson_draught.webp';
import consBlueElixirPng from '../../assets/sprites/items/cons_blue_elixir.webp';
import consWaystoneScrollPng from '../../assets/sprites/items/cons_waystone_scroll.webp';
import matIronScrapPng from '../../assets/sprites/items/mat_iron_scrap.webp';
import matTemperedIngotPng from '../../assets/sprites/items/mat_tempered_ingot.webp';
import matMithrilBilletPng from '../../assets/sprites/items/mat_mithril_billet.webp';
import matAdamantiteCorePng from '../../assets/sprites/items/mat_adamantite_core.webp';
import matAshwoodSplinterPng from '../../assets/sprites/items/mat_ashwood_splinter.webp';
import matRunicReagentPng from '../../assets/sprites/items/mat_runic_reagent.webp';
import matAstralEssencePng from '../../assets/sprites/items/mat_astral_essence.webp';
import matVoidheartCrystalPng from '../../assets/sprites/items/mat_voidheart_crystal.webp';
import glovesSteelPng from '../../assets/sprites/items/gloves_steel.webp';
import glovesBracersPng from '../../assets/sprites/items/gloves_bracers.webp';
import glovesSpellwrapsPng from '../../assets/sprites/items/gloves_spellwraps.webp';
import wpnHolyScepterPng from '../../assets/sprites/items/wpn_holy_scepter.webp';
import bootsIronPng from '../../assets/sprites/items/boots_iron.webp';
import bootsZephyrPng from '../../assets/sprites/items/boots_zephyr.webp';
import bootsShadowPng from '../../assets/sprites/items/boots_shadow.webp';
import amuletSapphirePng from '../../assets/sprites/items/amulet_sapphire.webp';
import mythicAegisUndyingPng from '../../assets/sprites/items/mythic_aegis_undying.webp';
import mythicCrownFrostwardPng from '../../assets/sprites/items/mythic_crown_frostward.webp';
import mythicSignetPlaguewardPng from '../../assets/sprites/items/mythic_signet_plagueward.webp';
import mythicCinderheartCuirassPng from '../../assets/sprites/items/mythic_cinderheart_cuirass.webp';

// 24 bespoke pixel-art item PNGs (Batch 2: remaining 6 Mythics, Soulstone Amulet, Tempered Broadsword, 4 Sets)
import mythicGauntletsBloodlustPng from '../../assets/sprites/items/mythic_gauntlets_bloodlust.webp';
import mythicStormcallerCrestPng from '../../assets/sprites/items/mythic_stormcaller_crest.webp';
import mythicReaperExecutionerPng from '../../assets/sprites/items/mythic_reaper_executioner.webp';
import mythicSoulreaverGraspPng from '../../assets/sprites/items/mythic_soulreaver_grasp.webp';
import mythicZephyrStridersPng from '../../assets/sprites/items/mythic_zephyr_striders.webp';
import mythicChronoweavePendantPng from '../../assets/sprites/items/mythic_chronoweave_pendant.webp';
import amuletSoulstonePng from '../../assets/sprites/items/amulet_soulstone.webp';
import wpnTemperedBroadswordPng from '../../assets/sprites/items/wpn_tempered_broadsword.webp';
import setAstralHelmPng from '../../assets/sprites/items/set_astral_helm.webp';
import setAstralChestPng from '../../assets/sprites/items/set_astral_chest.webp';
import setAstralGlovesPng from '../../assets/sprites/items/set_astral_gloves.webp';
import setAstralAmuletPng from '../../assets/sprites/items/set_astral_amulet.webp';
import setOssuaryHelmPng from '../../assets/sprites/items/set_ossuary_helm.webp';
import setOssuaryChestPng from '../../assets/sprites/items/set_ossuary_chest.webp';
import setOssuaryGlovesPng from '../../assets/sprites/items/set_ossuary_gloves.webp';
import setOssuaryBootsPng from '../../assets/sprites/items/set_ossuary_boots.webp';
import setMarrowHelmPng from '../../assets/sprites/items/set_marrow_helm.webp';
import setMarrowChestPng from '../../assets/sprites/items/set_marrow_chest.webp';
import setMarrowGlovesPng from '../../assets/sprites/items/set_marrow_gloves.webp';
import setMarrowBootsPng from '../../assets/sprites/items/set_marrow_boots.webp';
import setTitanHelmPng from '../../assets/sprites/items/set_titan_helm.webp';
import setTitanChestPng from '../../assets/sprites/items/set_titan_chest.webp';
import setTitanGlovesPng from '../../assets/sprites/items/set_titan_gloves.webp';
import setTitanBootsPng from '../../assets/sprites/items/set_titan_boots.webp';

// 20 bespoke pixel-art item PNGs (Batch 3: 5 complete Class Sets)
import setBloodreaverHelmPng from '../../assets/sprites/items/set_bloodreaver_helm.webp';
import setBloodreaverChestPng from '../../assets/sprites/items/set_bloodreaver_chest.webp';
import setBloodreaverGlovesPng from '../../assets/sprites/items/set_bloodreaver_gloves.webp';
import setBloodreaverBootsPng from '../../assets/sprites/items/set_bloodreaver_boots.webp';
import setAlphasHelmPng from '../../assets/sprites/items/set_alphas_helm.webp';
import setAlphasChestPng from '../../assets/sprites/items/set_alphas_chest.webp';
import setAlphasGlovesPng from '../../assets/sprites/items/set_alphas_gloves.webp';
import setAlphasBootsPng from '../../assets/sprites/items/set_alphas_boots.webp';
import setTempestHelmPng from '../../assets/sprites/items/set_tempest_helm.webp';
import setTempestChestPng from '../../assets/sprites/items/set_tempest_chest.webp';
import setTempestGlovesPng from '../../assets/sprites/items/set_tempest_gloves.webp';
import setTempestBootsPng from '../../assets/sprites/items/set_tempest_boots.webp';
import setCovenHelmPng from '../../assets/sprites/items/set_coven_helm.webp';
import setCovenChestPng from '../../assets/sprites/items/set_coven_chest.webp';
import setCovenGlovesPng from '../../assets/sprites/items/set_coven_gloves.webp';
import setCovenBootsPng from '../../assets/sprites/items/set_coven_boots.webp';
import setStormweaverHelmPng from '../../assets/sprites/items/set_stormweaver_helm.webp';
import setStormweaverChestPng from '../../assets/sprites/items/set_stormweaver_chest.webp';
import setStormweaverGlovesPng from '../../assets/sprites/items/set_stormweaver_gloves.webp';
import setStormweaverBootsPng from '../../assets/sprites/items/set_stormweaver_boots.webp';

const OUTLINE_DARK = '#141018';

const ITEM_PNG_URLS = Object.freeze({
  // Existing 24 weapon/gear sprites
  amulet_pendant: amuletPendantPng,
  axe_handaxe: axeHandaxePng,
  bow_longbow: bowLongbowPng,
  chest_mantle: chestMantlePng,
  chest_plate: chestPlatePng,
  chest_robe: chestRobePng,
  chest_shadow: chestShadowPng,
  dagger_crimson: daggerCrimsonPng,
  dagger_venom: daggerVenomPng,
  focus_orb: focusOrbPng,
  grimoire_tome: grimoireTomePng,
  helm_beret: helmBeretPng,
  helm_bone: helmBonePng,
  helm_crown: helmCrownPng,
  helm_iron: helmIronPng,
  mace_sunmace: maceSunmacePng,
  quiver_emerald: quiverEmeraldPng,
  relic_holy: relicHolyPng,
  shield_aegis: shieldAegisPng,
  shield_buckler: shieldBucklerPng,
  spear_templar: spearTemplarPng,
  staff_eldritch: staffEldritchPng,
  sword_broadsword: swordBroadswordPng,
  wand_oakwood: wandOakwoodPng,

  // Bespoke 24 item sprites (Batch 1)
  cons_red_potion: consRedPotionPng,
  cons_crimson_draught: consCrimsonDraughtPng,
  cons_blue_elixir: consBlueElixirPng,
  cons_waystone_scroll: consWaystoneScrollPng,
  mat_iron_scrap: matIronScrapPng,
  mat_tempered_ingot: matTemperedIngotPng,
  mat_mithril_billet: matMithrilBilletPng,
  mat_adamantite_core: matAdamantiteCorePng,
  mat_ashwood_splinter: matAshwoodSplinterPng,
  mat_runic_reagent: matRunicReagentPng,
  mat_astral_essence: matAstralEssencePng,
  mat_voidheart_crystal: matVoidheartCrystalPng,
  gloves_steel: glovesSteelPng,
  gloves_bracers: glovesBracersPng,
  gloves_spellwraps: glovesSpellwrapsPng,
  wpn_holy_scepter: wpnHolyScepterPng,
  boots_iron: bootsIronPng,
  boots_zephyr: bootsZephyrPng,
  boots_shadow: bootsShadowPng,
  amulet_sapphire: amuletSapphirePng,
  mythic_aegis_undying: mythicAegisUndyingPng,
  mythic_crown_frostward: mythicCrownFrostwardPng,
  mythic_signet_plagueward: mythicSignetPlaguewardPng,
  mythic_cinderheart_cuirass: mythicCinderheartCuirassPng,

  // Bespoke 24 item sprites (Batch 2)
  mythic_gauntlets_bloodlust: mythicGauntletsBloodlustPng,
  mythic_stormcaller_crest: mythicStormcallerCrestPng,
  mythic_reaper_executioner: mythicReaperExecutionerPng,
  mythic_soulreaver_grasp: mythicSoulreaverGraspPng,
  mythic_zephyr_striders: mythicZephyrStridersPng,
  mythic_chronoweave_pendant: mythicChronoweavePendantPng,
  amulet_soulstone: amuletSoulstonePng,
  wpn_tempered_broadsword: wpnTemperedBroadswordPng,
  set_astral_helm: setAstralHelmPng,
  set_astral_chest: setAstralChestPng,
  set_astral_gloves: setAstralGlovesPng,
  set_astral_amulet: setAstralAmuletPng,
  set_ossuary_helm: setOssuaryHelmPng,
  set_ossuary_chest: setOssuaryChestPng,
  set_ossuary_gloves: setOssuaryGlovesPng,
  set_ossuary_boots: setOssuaryBootsPng,
  set_marrow_helm: setMarrowHelmPng,
  set_marrow_chest: setMarrowChestPng,
  set_marrow_gloves: setMarrowGlovesPng,
  set_marrow_boots: setMarrowBootsPng,
  set_titan_helm: setTitanHelmPng,
  set_titan_chest: setTitanChestPng,
  set_titan_gloves: setTitanGlovesPng,
  set_titan_boots: setTitanBootsPng,

  // Bespoke 20 item sprites (Batch 3)
  set_bloodreaver_helm: setBloodreaverHelmPng,
  set_bloodreaver_chest: setBloodreaverChestPng,
  set_bloodreaver_gloves: setBloodreaverGlovesPng,
  set_bloodreaver_boots: setBloodreaverBootsPng,
  set_alphas_helm: setAlphasHelmPng,
  set_alphas_chest: setAlphasChestPng,
  set_alphas_gloves: setAlphasGlovesPng,
  set_alphas_boots: setAlphasBootsPng,
  set_tempest_helm: setTempestHelmPng,
  set_tempest_chest: setTempestChestPng,
  set_tempest_gloves: setTempestGlovesPng,
  set_tempest_boots: setTempestBootsPng,
  set_coven_helm: setCovenHelmPng,
  set_coven_chest: setCovenChestPng,
  set_coven_gloves: setCovenGlovesPng,
  set_coven_boots: setCovenBootsPng,
  set_stormweaver_helm: setStormweaverHelmPng,
  set_stormweaver_chest: setStormweaverChestPng,
  set_stormweaver_gloves: setStormweaverGlovesPng,
  set_stormweaver_boots: setStormweaverBootsPng,
});

const MYTHIC_EFFECT_TO_PNG = Object.freeze({
  aegis_bubble: 'mythic_aegis_undying',
  frostward: 'mythic_crown_frostward',
  plagueward: 'mythic_signet_plagueward',
  emberward: 'mythic_cinderheart_cuirass',
  bloodlust_surge: 'mythic_gauntlets_bloodlust',
  storm_crit_arc: 'mythic_stormcaller_crest',
  culling_strike: 'mythic_reaper_executioner',
  kill_blood_nova: 'mythic_soulreaver_grasp',
  dodge_haste_surge: 'mythic_zephyr_striders',
  kill_cd_shave: 'mythic_chronoweave_pendant',
});

const SET_SLOT_TO_PNG = Object.freeze({
  'astral_conduit:Helmet': 'set_astral_helm',
  'astral_conduit:Chest': 'set_astral_chest',
  'astral_conduit:Gloves': 'set_astral_gloves',
  'astral_conduit:Amulet': 'set_astral_amulet',
  'ossuary_sovereign:Helmet': 'set_ossuary_helm',
  'ossuary_sovereign:Chest': 'set_ossuary_chest',
  'ossuary_sovereign:Gloves': 'set_ossuary_gloves',
  'ossuary_sovereign:Boots': 'set_ossuary_boots',
  'marrow_harvester:Helmet': 'set_marrow_helm',
  'marrow_harvester:Chest': 'set_marrow_chest',
  'marrow_harvester:Gloves': 'set_marrow_gloves',
  'marrow_harvester:Boots': 'set_marrow_boots',
  'bulwark_of_the_titan:Helmet': 'set_titan_helm',
  'bulwark_of_the_titan:Chest': 'set_titan_chest',
  'bulwark_of_the_titan:Gloves': 'set_titan_gloves',
  'bulwark_of_the_titan:Boots': 'set_titan_boots',
  'bloodreavers_fury:Helmet': 'set_bloodreaver_helm',
  'bloodreavers_fury:Chest': 'set_bloodreaver_chest',
  'bloodreavers_fury:Gloves': 'set_bloodreaver_gloves',
  'bloodreavers_fury:Boots': 'set_bloodreaver_boots',
  'alphas_kin:Helmet': 'set_alphas_helm',
  'alphas_kin:Chest': 'set_alphas_chest',
  'alphas_kin:Gloves': 'set_alphas_gloves',
  'alphas_kin:Boots': 'set_alphas_boots',
  'tempest_quiver:Helmet': 'set_tempest_helm',
  'tempest_quiver:Chest': 'set_tempest_chest',
  'tempest_quiver:Gloves': 'set_tempest_gloves',
  'tempest_quiver:Boots': 'set_tempest_boots',
  'coven_of_ruin:Helmet': 'set_coven_helm',
  'coven_of_ruin:Chest': 'set_coven_chest',
  'coven_of_ruin:Gloves': 'set_coven_gloves',
  'coven_of_ruin:Boots': 'set_coven_boots',
  'stormweavers_regalia:Helmet': 'set_stormweaver_helm',
  'stormweavers_regalia:Chest': 'set_stormweaver_chest',
  'stormweavers_regalia:Gloves': 'set_stormweaver_gloves',
  'stormweavers_regalia:Boots': 'set_stormweaver_boots',
});

const _pngCache = new Map();
const _pngIconCache = new Map();

function loadItemPng(artKey) {
  if (!artKey) return null;
  if (hasCustomWeaponArt(artKey)) {
    let entry = _pngCache.get(artKey);
    if (!entry) {
      const canvas = getCustomWeaponCanvas(artKey);
      if (!canvas) return null;
      entry = { img: canvas, loaded: true, failed: false, waiters: [] };
      _pngCache.set(artKey, entry);
    }
    return entry;
  }
  if (!ITEM_PNG_URLS[artKey] || typeof Image === 'undefined') return null;
  let entry = _pngCache.get(artKey);
  if (entry) return entry;
  const img = new Image();
  entry = { img, loaded: false, failed: false, waiters: [] };
  img.onload = () => {
    entry.loaded = true;
    bumpAssetVersion('item');
    const list = entry.waiters.splice(0, entry.waiters.length);
    for (const fn of list) {
      try { fn(); } catch { /* ignore detached canvas errors */ }
    }
  };
  img.onerror = () => {
    entry.failed = true;
    entry.waiters.length = 0;
  };
  img.src = ITEM_PNG_URLS[artKey];
  _pngCache.set(artKey, entry);
  return entry;
}

// Preload all item PNGs immediately in browser environments
if (typeof Image !== 'undefined') {
  for (const key of Object.keys(ITEM_PNG_URLS)) {
    loadItemPng(key);
  }
}

function hexToRgb(hex) {
  if (!hex || typeof hex !== 'string' || hex[0] !== '#') return [148, 163, 184];
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function resolveItemArtSpec(item, resolved) {
  if (!item) return null;
  // 0. Bespoke Unique, Mythic, and Class Set weapon canvases (zero tint, crisp 64x64 pixel art)
  if (item.artKey && hasCustomWeaponArt(item.artKey)) {
    return { artKey: item.artKey, tintKey: null, recolor: null };
  }
  const slot = item.slot || 'MainHand';
  const subtype = item.subtype || '';
  const spriteKey = item.spriteKey || item.iconKey || '';
  const catId = item.catalogId || item.id || '';
  const name = String(item.name || '').toLowerCase();

  // 1. Bespoke Mythic PNGs (all 10/10 — zero tint, native legendary art)
  const mythicEffId = item.mythicEffect?.id;
  if (mythicEffId && MYTHIC_EFFECT_TO_PNG[mythicEffId]) {
    return { artKey: MYTHIC_EFFECT_TO_PNG[mythicEffId], tintKey: null, recolor: null };
  }

  // 1b. Bespoke Set Gear PNGs (zero tint — unified custom set art)
  if (item.setId) {
    const setKey = `${item.setId}:${slot}`;
    if (SET_SLOT_TO_PNG[setKey]) {
      return { artKey: SET_SLOT_TO_PNG[setKey], tintKey: null, recolor: null };
    }
  }

  // 2. Consumables (4/4 bespoke)
  if (catId === 'cons-greater-pot' || name.includes('crimson draught')) {
    return { artKey: 'cons_crimson_draught', tintKey: null, recolor: null };
  }
  if (catId === 'cons-red-pot' || spriteKey === 'item_red_potion' || subtype === 'Potion') {
    return { artKey: 'cons_red_potion', tintKey: null, recolor: null };
  }
  if (catId === 'cons-blue-elixir' || spriteKey === 'item_blue_elixir' || subtype === 'Elixir') {
    return { artKey: 'cons_blue_elixir', tintKey: null, recolor: null };
  }
  if (catId === 'cons-town-scroll' || spriteKey === 'item_scroll' || subtype === 'Scroll') {
    return { artKey: 'cons_waystone_scroll', tintKey: null, recolor: null };
  }

  // 3. Salvage Materials (8/8 bespoke)
  if (catId === 'mat_phys_t1' || spriteKey === 'mat_phys_t1') return { artKey: 'mat_iron_scrap', tintKey: null, recolor: null };
  if (catId === 'mat_phys_t2' || spriteKey === 'mat_phys_t2') return { artKey: 'mat_tempered_ingot', tintKey: null, recolor: null };
  if (catId === 'mat_phys_t3' || spriteKey === 'mat_phys_t3') return { artKey: 'mat_mithril_billet', tintKey: null, recolor: null };
  if (catId === 'mat_phys_t4' || spriteKey === 'mat_phys_t4') return { artKey: 'mat_adamantite_core', tintKey: null, recolor: null };
  if (catId === 'mat_arc_t1' || spriteKey === 'mat_arc_t1') return { artKey: 'mat_ashwood_splinter', tintKey: null, recolor: null };
  if (catId === 'mat_arc_t2' || spriteKey === 'mat_arc_t2') return { artKey: 'mat_runic_reagent', tintKey: null, recolor: null };
  if (catId === 'mat_arc_t3' || spriteKey === 'mat_arc_t3') return { artKey: 'mat_astral_essence', tintKey: null, recolor: null };
  if (catId === 'mat_arc_t4' || spriteKey === 'mat_arc_t4') return { artKey: 'mat_voidheart_crystal', tintKey: null, recolor: null };

  // Helper: should a shared/prefixed gear PNG receive a subtle elemental/set tint?
  const palKey = resolved?.paletteKey || 'steel';
  const hasExplicitTint = Boolean(
    item.setId ||
    item.mythicEffect ||
    (item.variant && item.variant !== 'base' && ITEM_ICON_PALETTES[item.variant])
  );
  const tintFor = (nativePalettes = []) => {
    if (nativePalettes.includes(palKey)) return null;
    if (hasExplicitTint) return palKey;
    return null;
  };

  // 4. Quivers: pixel-smart fletching recolor so all 6 named quivers look crisp & distinct
  if (subtype === 'Quiver' || spriteKey === 'gear_quiver' || name.includes('quiver')) {
    const isEmerald = palKey === 'wood' && name.includes('emerald');
    return {
      artKey: 'quiver_emerald',
      tintKey: null,
      recolor: isEmerald ? null : { mode: 'quiver', palKey: palKey === 'wood' ? 'venom' : palKey },
    };
  }

  // 5. Helmets
  if (slot === 'Helmet') {
    if (spriteKey === 'gear_beret' || name.includes('beret') || name.includes('feather')) {
      return { artKey: 'helm_beret', tintKey: tintFor(['venom', 'steel']), recolor: null };
    }
    if (spriteKey === 'gear_crown' || name.includes('crown') || name.includes('circlet') || name.includes('halo') || name.includes('diadem') && !name.includes('bone')) {
      return { artKey: 'helm_crown', tintKey: tintFor(['gold', 'arcane']), recolor: null };
    }
    if (name.includes('bone') || name.includes('skull') || name.includes('ossuary') || name.includes('marrow')) {
      return { artKey: 'helm_bone', tintKey: tintFor(['cryo', 'steel']), recolor: null };
    }
    return { artKey: 'helm_iron', tintKey: tintFor(['steel']), recolor: null };
  }

  // 6. Chests
  if (slot === 'Chest') {
    if (name.includes('mantle') || name.includes('forest') || name.includes('pelt') || name.includes('jerkin') || name.includes('scalehide')) {
      return { artKey: 'chest_mantle', tintKey: tintFor(['cloth', 'leather', 'steel']), recolor: null };
    }
    if (spriteKey === 'gear_robe' || name.includes('robe') || name.includes('vestment') || name.includes('raiment') || name.includes('shroud') || name.includes('regalia') || name.includes('coat')) {
      return { artKey: 'chest_robe', tintKey: tintFor(['arcane', 'cloth']), recolor: null };
    }
    if (name.includes('shadow') || name.includes('veil') || name.includes('harness')) {
      return { artKey: 'chest_shadow', tintKey: tintFor(['steel', 'arcane']), recolor: null };
    }
    return { artKey: 'chest_plate', tintKey: tintFor(['steel']), recolor: null };
  }

  // 7. Gloves
  if (slot === 'Gloves') {
    if (name.includes('spellwrap') || name.includes('wrap') || name.includes('mitt') || name.includes('silk')) {
      return { artKey: 'gloves_spellwraps', tintKey: tintFor(['pyro']), recolor: null };
    }
    if (name.includes('bracer') || name.includes('glove') || name.includes('claw') || name.includes('grip') || name.includes('grasp')) {
      return { artKey: 'gloves_bracers', tintKey: tintFor(['leather', 'steel']), recolor: null };
    }
    return { artKey: 'gloves_steel', tintKey: tintFor(['steel']), recolor: null };
  }

  // 8. Boots
  if (slot === 'Boots') {
    if (name.includes('zephyr') || name.includes('strider') || name.includes('froststride')) {
      return { artKey: 'boots_zephyr', tintKey: tintFor(['arcane', 'cryo']), recolor: null };
    }
    if (name.includes('shadow') || name.includes('silent') || name.includes('stalker') || name.includes('mire') || name.includes('slipper') || name.includes('sepulcher')) {
      return { artKey: 'boots_shadow', tintKey: tintFor(['arcane', 'steel']), recolor: null };
    }
    return { artKey: 'boots_iron', tintKey: tintFor(['steel']), recolor: null };
  }

  // 9. Amulets
  if (slot === 'Amulet') {
    if (catId === 'cat-amulet-sapphire' || name.includes('sapphire')) {
      return { artKey: 'amulet_sapphire', tintKey: null, recolor: null };
    }
    if (catId === 'cat-amulet-soul' || name.includes('soulstone')) {
      return { artKey: 'amulet_soulstone', tintKey: null, recolor: null };
    }
    const isRuby = catId === 'cat-amulet-ruby' || name.includes('ruby') || palKey === 'pyro' || palKey === 'ruby';
    return {
      artKey: 'amulet_pendant',
      tintKey: null,
      recolor: isRuby ? null : { mode: 'gem', palKey },
    };
  }

  // 10. MainHand & OffHand weapons/shields/focuses
  if (subtype === 'Scepter' || name.includes('scepter')) {
    return { artKey: 'wpn_holy_scepter', tintKey: tintFor(['gold', 'holy']), recolor: null };
  }
  if (subtype === '1H Sword' || spriteKey === 'relic_blade') {
    if (catId.startsWith('merch-mh-sword') || name.includes('tempered broadsword')) {
      return { artKey: 'wpn_tempered_broadsword', tintKey: tintFor(['steel', 'pyro']), recolor: null };
    }
    return { artKey: 'sword_broadsword', tintKey: tintFor(['steel']), recolor: null };
  }
  if (subtype === '1H Axe' || spriteKey === 'gear_axe') {
    return { artKey: 'axe_handaxe', tintKey: tintFor(['steel']), recolor: null };
  }
  if (subtype === 'Bow' || spriteKey === 'gear_bow') {
    return { artKey: 'bow_longbow', tintKey: tintFor(['wood']), recolor: null };
  }
  if (subtype === 'Wand' || spriteKey === 'gear_wand') {
    return { artKey: 'wand_oakwood', tintKey: tintFor(['wood', 'cryo']), recolor: null };
  }
  if (subtype === 'Staff' || spriteKey === 'gear_staff') {
    return { artKey: 'staff_eldritch', tintKey: tintFor(['arcane', 'wood']), recolor: null };
  }
  if (subtype === 'Mace' || spriteKey === 'gear_mace') {
    return { artKey: 'mace_sunmace', tintKey: tintFor(['pyro', 'holy', 'gold']), recolor: null };
  }
  if (subtype === 'Spear' || spriteKey === 'gear_spear') {
    return { artKey: 'spear_templar', tintKey: tintFor(['steel', 'holy']), recolor: null };
  }
  if (subtype === 'Dagger' || spriteKey === 'gear_dagger') {
    if (name.includes('venom') || name.includes('katar') || palKey === 'venom') {
      return { artKey: 'dagger_venom', tintKey: tintFor(['venom', 'steel']), recolor: null };
    }
    return { artKey: 'dagger_crimson', tintKey: tintFor(['arcane', 'ruby', 'pyro']), recolor: null };
  }
  if (subtype === 'Aegis' || name.includes('aegis')) {
    return { artKey: 'shield_aegis', tintKey: tintFor(['cryo', 'holy', 'gold', 'steel']), recolor: null };
  }
  if (subtype === 'Shield' || spriteKey === 'gear_shield') {
    return { artKey: 'shield_buckler', tintKey: tintFor(['steel', 'wood']), recolor: null };
  }
  if (subtype === 'Focus' || spriteKey === 'relic_orb') {
    return { artKey: 'focus_orb', tintKey: tintFor(['cryo']), recolor: null };
  }
  if (subtype === 'Grimoire' || spriteKey === 'gear_grimoire') {
    return { artKey: 'grimoire_tome', tintKey: tintFor(['arcane', 'leather']), recolor: null };
  }
  if (subtype === 'Relic' || spriteKey === 'relic_vial') {
    return { artKey: 'relic_holy', tintKey: tintFor(['gold', 'holy']), recolor: null };
  }

  return null;
}

/**
 * 4-tone shading ramps keyed by material/variant, plus rarity trim colors
 * derived from RARITIES.
 */
export const ITEM_ICON_PALETTES = {
  steel: { outline: OUTLINE_DARK, shadow: '#475569', mid: '#94a3b8', highlight: '#f1f5f9' },
  gold: { outline: '#291808', shadow: '#92400e', mid: '#d97706', highlight: '#fde047' },
  leather: { outline: '#1e120a', shadow: '#5c3419', mid: '#8b5228', highlight: '#c98a55' },
  cloth: { outline: '#161b2e', shadow: '#2d3b5e', mid: '#4d648d', highlight: '#93afd4' },
  wood: { outline: '#1e1208', shadow: '#4a2b13', mid: '#7c4a2d', highlight: '#b87d4b' },
  arcane: { outline: '#1a0c2e', shadow: '#581c87', mid: '#9333ea', highlight: '#e9d5ff' },
  pyro: { outline: '#2a0c08', shadow: '#9a3412', mid: '#ea580c', highlight: '#fed7aa' },
  cryo: { outline: '#0c1e2e', shadow: '#0369a1', mid: '#38bdf8', highlight: '#e0f2fe' },
  venom: { outline: '#0b2214', shadow: '#166534', mid: '#22c55e', highlight: '#bbf7d0' },
  holy: { outline: '#2b1e08', shadow: '#b45309', mid: '#fbbf24', highlight: '#fef9c3' },
  ruby: { outline: '#2a0810', shadow: '#9f1239', mid: '#e11d48', highlight: '#fecdd3' },
  sapphire: { outline: '#0c1836', shadow: '#1d4ed8', mid: '#3b82f6', highlight: '#dbeafe' },
  parchment: { outline: '#261b10', shadow: '#9a7b56', mid: '#d6bc96', highlight: '#f7ebd7' },

  // Physical / Martial salvage material ramps
  iron: { outline: '#121318', shadow: '#3f4554', mid: '#6e778a', highlight: '#b8c2d4' },
  mythril: { outline: '#0e1d2b', shadow: '#3b7a9e', mid: '#7dd3fc', highlight: '#f0f9ff' },
  obsidian: { outline: '#0d0814', shadow: '#261a38', mid: '#4c366b', highlight: '#c084fc' },
  ash_timber: { outline: '#1f1812', shadow: '#6b5b4b', mid: '#9c8974', highlight: '#d6c7b2' },
  ironwood: { outline: '#1a110a', shadow: '#4f331d', mid: '#7c5333', highlight: '#c28b59' },
  heartwood: { outline: '#260e0b', shadow: '#7f2419', mid: '#b9412c', highlight: '#f59e7a' },
  hellbark: { outline: '#1c0907', shadow: '#4a1510', mid: '#8a2318', highlight: '#fb7145' },

  // Caster / Arcane salvage material ramps
  faint_essence: { outline: '#121c29', shadow: '#476885', mid: '#7aa6cc', highlight: '#dbeafe' },
  arcane_dust: { outline: '#1b0d2e', shadow: '#6b21a8', mid: '#a855f7', highlight: '#f3e8ff' },
  astral_essence: { outline: '#0f1338', shadow: '#3730a3', mid: '#6366f1', highlight: '#c7d2fe' },
  nether_essence: { outline: '#21071e', shadow: '#701a75', mid: '#d946ef', highlight: '#fae8ff' },
  elder_ash: { outline: '#181a24', shadow: '#4e546b', mid: '#828aa8', highlight: '#cbd5e1' },
  runed_yew: { outline: '#0c1f17', shadow: '#1c543c', mid: '#2f855a', highlight: '#6ee7b7' },
  astral_cedar: { outline: '#0c1733', shadow: '#1e3a8a', mid: '#3b82f6', highlight: '#bfdbfe' },
  abyssal_ebony: { outline: '#12081c', shadow: '#2e1042', mid: '#581c87', highlight: '#c084fc' },

  // Rarity trim ramps derived from RARITIES
  common: {
    outline: OUTLINE_DARK,
    shadow: '#64748b',
    mid: RARITIES.common.color,
    highlight: '#f8fafc',
    color: RARITIES.common.color,
    glow: RARITIES.common.glow,
  },
  magic: {
    outline: '#0c1e2e',
    shadow: '#0284c7',
    mid: RARITIES.magic.color,
    highlight: '#e0f2fe',
    color: RARITIES.magic.color,
    glow: RARITIES.magic.glow,
  },
  rare: {
    outline: '#291808',
    shadow: '#b45309',
    mid: RARITIES.rare.color,
    highlight: '#fef08a',
    color: RARITIES.rare.color,
    glow: RARITIES.rare.glow,
  },
  scanned: {
    outline: '#1e0b36',
    shadow: '#7e22ce',
    mid: RARITIES.scanned.color,
    highlight: '#f3e8ff',
    color: RARITIES.scanned.color,
    glow: RARITIES.scanned.glow,
  },
  set: {
    outline: '#06261a',
    shadow: '#059669',
    mid: RARITIES.set.color,
    highlight: '#a7f3d0',
    color: RARITIES.set.color,
    glow: RARITIES.set.glow,
  },
  mythic: {
    outline: '#2b0b06',
    shadow: '#c2410c',
    mid: RARITIES.mythic.color,
    highlight: '#fed7aa',
    color: RARITIES.mythic.color,
    glow: RARITIES.mythic.glow,
  },
};

const SET_ID_TO_PALETTE = {
  astral_conduit: 'astral_essence',
  ossuary_sovereign: 'runed_yew',
  marrow_harvester: 'obsidian',
  bulwark_of_the_titan: 'steel',
  bloodreavers_fury: 'ruby',
  alphas_kin: 'leather',
  tempest_quiver: 'cryo',
  coven_of_ruin: 'venom',
  stormweavers_regalia: 'mythril',
  veil_of_nightmares: 'abyssal_ebony',
  vipers_embrace: 'venom',
  aegis_of_dawn: 'holy',
  solar_inquisitor: 'pyro',
  bastion_of_the_oath: 'gold',
  crusaders_verdict: 'holy',
};

const MYTHIC_EFFECT_TO_PALETTE = {
  aegis_bubble: 'gold',
  frostward: 'cryo',
  plagueward: 'venom',
  emberward: 'pyro',
  bloodlust_surge: 'ruby',
  storm_crit_arc: 'sapphire',
  culling_strike: 'obsidian',
  kill_blood_nova: 'ruby',
  dodge_haste_surge: 'mythril',
  kill_cd_shave: 'nether_essence',
};

const SUBTYPE_TO_SHAPE = {
  // Helmet
  Helmet: 'helm_visored',
  // Chest
  Chest: 'chest_cuirass',
  // Gloves
  Gloves: 'gloves_gauntlet',
  // Boots
  Boots: 'boots_greaves',
  // Amulet
  Amulet: 'amulet_pendant',
  // MainHand
  '1H Sword': 'wpn_sword',
  '1H Axe': 'wpn_axe',
  Mace: 'wpn_mace',
  Scepter: 'wpn_scepter',
  Spear: 'wpn_spear',
  Dagger: 'wpn_dagger',
  Bow: 'wpn_bow',
  Staff: 'wpn_staff',
  Wand: 'wpn_wand',
  // OffHand
  Shield: 'oh_shield',
  Aegis: 'oh_aegis',
  Grimoire: 'oh_tome',
  Quiver: 'oh_quiver',
  Focus: 'oh_orb',
  Relic: 'oh_focus',
  // Consumable / Material
  Potion: 'cons_potion',
  Elixir: 'cons_elixir',
  Scroll: 'cons_scroll',
  Crafting: 'mat_shard',
};

const SPRITE_KEY_TO_SHAPE = {
  gear_helmet: 'helm_visored',
  gear_beret: 'helm_beret',
  gear_crown: 'helm_crown',
  gear_chest: 'chest_cuirass',
  gear_robe: 'chest_robe',
  gear_gloves: 'gloves_gauntlet',
  relic_boots: 'boots_greaves',
  gear_amulet: 'amulet_pendant',
  relic_blade: 'wpn_sword',
  gear_axe: 'wpn_axe',
  gear_mace: 'wpn_mace',
  gear_spear: 'wpn_spear',
  gear_dagger: 'wpn_dagger',
  gear_bow: 'wpn_bow',
  gear_staff: 'wpn_staff',
  gear_wand: 'wpn_wand',
  gear_shield: 'oh_shield',
  gear_grimoire: 'oh_tome',
  gear_quiver: 'oh_quiver',
  relic_orb: 'oh_orb',
  relic_vial: 'oh_focus',
  item_red_potion: 'cons_potion',
  'cons-greater-pot': 'cons_greater_potion',
  item_blue_elixir: 'cons_elixir',
  item_scroll: 'cons_scroll',
  item_ember_shard: 'mat_shard',
  item_soul_bone: 'mat_bone',

  // Two-track SALVAGE_TRACKS keys (data/economy.js)
  mat_phys_t1: 'mat_scrap',
  mat_phys_t2: 'mat_ingot',
  mat_phys_t3: 'mat_billet',
  mat_phys_t4: 'mat_core',
  mat_arc_t1: 'mat_splinter',
  mat_arc_t2: 'mat_reagent',
  mat_arc_t3: 'mat_essence',
  mat_arc_t4: 'mat_crystal',

  // Named Physical/Martial salvage material keys
  iron: 'mat_scrap',
  steel: 'mat_ingot',
  mythril: 'mat_billet',
  obsidian: 'mat_core',
  ash_timber: 'mat_timber',
  ironwood: 'mat_timber',
  heartwood: 'mat_timber',
  hellbark: 'mat_timber',

  // Named Caster/Arcane salvage material keys
  faint_essence: 'mat_essence',
  arcane_dust: 'mat_reagent',
  astral_essence: 'mat_essence',
  nether_essence: 'mat_essence',
  elder_ash: 'mat_rune_wood',
  runed_yew: 'mat_rune_wood',
  astral_cedar: 'mat_rune_wood',
  abyssal_ebony: 'mat_rune_wood',
};

const SLOT_DEFAULT_SHAPE = {
  Helmet: 'helm_visored',
  Chest: 'chest_cuirass',
  Gloves: 'gloves_gauntlet',
  Boots: 'boots_greaves',
  Amulet: 'amulet_pendant',
  MainHand: 'wpn_sword',
  OffHand: 'oh_shield',
  Consumable: 'cons_potion',
  Material: 'mat_shard',
};

const MATERIAL_KEY_TO_PALETTE = {
  mat_phys_t1: 'iron',
  mat_phys_t2: 'steel',
  mat_phys_t3: 'mythril',
  mat_phys_t4: 'obsidian',
  mat_arc_t1: 'ash_timber',
  mat_arc_t2: 'arcane_dust',
  mat_arc_t3: 'astral_essence',
  mat_arc_t4: 'nether_essence',
};

function resolveItemLookupKey(item) {
  if (!item) return null;
  const candidates = [item.catalogId, item.spriteKey, item.iconKey, item.id];
  for (const key of candidates) {
    if (key && SPRITE_KEY_TO_SHAPE[key]) return key;
  }
  return item.spriteKey || item.iconKey || null;
}

function resolvePaletteKey(item, shape) {
  if (!item) return 'steel';

  // Material keys take precedence over generic variant ('base'/'arcane')
  const matCandidates = [item.spriteKey, item.iconKey, item.catalogId, item.id];
  for (const key of matCandidates) {
    if (!key) continue;
    if (MATERIAL_KEY_TO_PALETTE[key]) return MATERIAL_KEY_TO_PALETTE[key];
    if (ITEM_ICON_PALETTES[key] && SPRITE_KEY_TO_SHAPE[key]) return key;
  }

  if (item.setId && SET_ID_TO_PALETTE[item.setId]) return SET_ID_TO_PALETTE[item.setId];
  if (item.mythicEffect?.id && MYTHIC_EFFECT_TO_PALETTE[item.mythicEffect.id]) {
    return MYTHIC_EFFECT_TO_PALETTE[item.mythicEffect.id];
  }

  if (shape === 'cons_greater_potion') return 'ruby';
  if (shape === 'cons_potion') return 'ruby';
  if (shape === 'cons_elixir') return 'sapphire';
  if (shape === 'cons_scroll') return item.variant === 'arcane' ? 'arcane' : 'parchment';

  const variant = item.variant;
  if (variant && variant !== 'base' && ITEM_ICON_PALETTES[variant]) {
    return variant;
  }

  const tags = String(item.tags || '').toLowerCase();
  const name = String(item.name || '').toLowerCase();

  if (shape === 'mat_shard') return 'pyro';
  if (shape === 'mat_bone') return 'parchment';
  if (shape === 'mat_scrap') return 'iron';
  if (shape === 'mat_ingot') return 'steel';
  if (shape === 'mat_billet') return 'mythril';
  if (shape === 'mat_core') return 'obsidian';
  if (shape === 'mat_splinter') return 'ash_timber';
  if (shape === 'mat_reagent') return 'arcane_dust';
  if (shape === 'mat_essence') return 'astral_essence';
  if (shape === 'mat_crystal') return 'nether_essence';
  if (shape === 'mat_timber') return 'ironwood';
  if (shape === 'mat_rune_wood') return 'runed_yew';

  if (tags.includes('poison') || tags.includes('venom') || name.includes('venom')) return 'venom';
  if (tags.includes('holy') || tags.includes('hallowed') || name.includes('holy') || name.includes('dawn')) return 'holy';
  if (tags.includes('flame') || tags.includes('pyro') || name.includes('ember') || name.includes('ruby')) return 'pyro';
  if (tags.includes('frost') || tags.includes('cryo') || name.includes('sapphire')) return 'cryo';
  if (tags.includes('arcane') || name.includes('eldritch') || name.includes('soul')) return 'arcane';

  if (shape === 'helm_beret') return 'venom';
  if (shape === 'helm_crown' || shape === 'wpn_scepter' || shape === 'oh_aegis') return 'gold';
  if (shape === 'chest_robe') return 'cloth';
  if (shape === 'wpn_bow' || shape === 'oh_quiver' || shape === 'wpn_staff' || shape === 'wpn_wand') return 'wood';
  if (shape === 'amulet_pendant') return 'gold';
  if (shape === 'oh_tome') return 'leather';
  if (shape === 'oh_orb') return 'cryo';
  if (shape === 'oh_focus') return 'gold';
  if (shape === 'gloves_gauntlet' && (name.includes('bracer') || name.includes('wrap'))) return 'leather';
  if (shape === 'boots_greaves' && name.includes('shadow')) return 'leather';

  return 'steel';
}

/**
 * Deterministic resolver returning { category, shape, paletteKey, spriteKey, rarity }.
 */
export function resolveItemIconKey(item) {
  if (!item) {
    return {
      category: 'empty',
      shape: 'empty_slot',
      paletteKey: 'steel',
      spriteKey: null,
      rarity: 'common',
    };
  }

  const slot = item.slot || 'MainHand';
  const subtype = item.subtype || '';
  const spriteKey = resolveItemLookupKey(item);
  const rarity = RARITIES[item.rarity] ? item.rarity : 'common';

  let category = 'gear';
  if (slot === 'MainHand') category = 'weapon';
  else if (slot === 'OffHand') category = 'offhand';
  else if (slot === 'Consumable') category = 'consumable';
  else if (slot === 'Material') category = 'material';

  // Specific spriteKey overrides (beret, crown, robe, staff, scroll, bone, etc.)
  // while subtype overrides shared spriteKeys (Scepter vs Mace, Aegis vs Shield).
  let shape = null;
  if (item.catalogId === 'cons-greater-pot') {
    shape = 'cons_greater_potion';
  }
  if (!shape && (subtype === 'Scepter' || subtype === 'Aegis' || subtype === 'Staff')) {
    shape = SUBTYPE_TO_SHAPE[subtype];
  }
  if (!shape && spriteKey && SPRITE_KEY_TO_SHAPE[spriteKey]) {
    shape = SPRITE_KEY_TO_SHAPE[spriteKey];
  }
  if (!shape && subtype && SUBTYPE_TO_SHAPE[subtype]) {
    shape = SUBTYPE_TO_SHAPE[subtype];
  }
  if (!shape) {
    shape = SLOT_DEFAULT_SHAPE[slot] || 'wpn_sword';
  }

  const paletteKey = resolvePaletteKey(item, shape);

  return {
    category,
    shape,
    paletteKey,
    spriteKey,
    rarity,
  };
}

// ---------------------------------------------------------------------------
// 24x24 Pixel-Art Buffer & Automatic 1px Outline Builder
// ---------------------------------------------------------------------------

const GRID_SIZE = 24;
const _iconCache = new Map();

function createCanvas(w, h) {
  if (typeof document !== 'undefined') {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }
  if (typeof OffscreenCanvas !== 'undefined') {
    return new OffscreenCanvas(w, h);
  }
  return null;
}

class PixelGrid {
  constructor(pal) {
    this.pal = pal;
    this.cells = new Array(GRID_SIZE * GRID_SIZE).fill(null);
  }

  set(x, y, color) {
    const ix = Math.round(x);
    const iy = Math.round(y);
    if (ix < 1 || ix >= GRID_SIZE - 1 || iy < 1 || iy >= GRID_SIZE - 1) return;
    this.cells[iy * GRID_SIZE + ix] = color;
  }

  rect(x, y, w, h, color) {
    for (let dy = 0; dy < h; dy++) {
      for (let dx = 0; dx < w; dx++) {
        this.set(x + dx, y + dy, color);
      }
    }
  }

  line(x0, y0, x1, y1, color) {
    let ix0 = Math.round(x0);
    let iy0 = Math.round(y0);
    const ix1 = Math.round(x1);
    const iy1 = Math.round(y1);
    const dx = Math.abs(ix1 - ix0);
    const dy = Math.abs(iy1 - iy0);
    const sx = ix0 < ix1 ? 1 : -1;
    const sy = iy0 < iy1 ? 1 : -1;
    let err = dx - dy;
    while (true) {
      this.set(ix0, iy0, color);
      if (ix0 === ix1 && iy0 === iy1) break;
      const e2 = 2 * err;
      if (e2 > -dy) { err -= dy; ix0 += sx; }
      if (e2 < dx) { err += dx; iy0 += sy; }
    }
  }

  disc(cx, cy, r, color) {
    const r2 = r * r;
    for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) {
      for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
        const dx = x - cx;
        const dy = y - cy;
        if (dx * dx + dy * dy <= r2) this.set(x, y, color);
      }
    }
  }

  /**
   * Stamps a 1px dark outline around all non-empty pixels using 4-neighbor adjacency.
   */
  applyOutline(outlineColor) {
    const out = this.cells.slice();
    for (let y = 0; y < GRID_SIZE; y++) {
      for (let x = 0; x < GRID_SIZE; x++) {
        const idx = y * GRID_SIZE + x;
        if (this.cells[idx] !== null) continue;
        const hasNeighbor =
          (x > 0 && this.cells[idx - 1] !== null) ||
          (x < GRID_SIZE - 1 && this.cells[idx + 1] !== null) ||
          (y > 0 && this.cells[idx - GRID_SIZE] !== null) ||
          (y < GRID_SIZE - 1 && this.cells[idx + GRID_SIZE] !== null);
        if (hasNeighbor) {
          out[idx] = outlineColor;
        }
      }
    }
    this.cells = out;
  }

  renderToCanvas(ctx, outlineColor) {
    this.applyOutline(outlineColor);
    for (let y = 0; y < GRID_SIZE; y++) {
      for (let x = 0; x < GRID_SIZE; x++) {
        const c = this.cells[y * GRID_SIZE + x];
        if (!c) continue;
        ctx.fillStyle = c;
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }
}

// ---------------------------------------------------------------------------
// Shape Painters (4-Tone RO-Style Silhouettes on 24x24 Grid)
// ---------------------------------------------------------------------------

function paintShape(g, shape, pal) {
  const gold = ITEM_ICON_PALETTES.gold;
  const wood = ITEM_ICON_PALETTES.wood;
  const leather = ITEM_ICON_PALETTES.leather;
  const steel = ITEM_ICON_PALETTES.steel;
  const ruby = ITEM_ICON_PALETTES.ruby;
  const parchment = ITEM_ICON_PALETTES.parchment;

  switch (shape) {
    case 'helm_visored': {
      // Plume / crest
      g.rect(10, 3, 4, 2, gold.mid);
      g.set(10, 3, gold.highlight);
      // Dome
      g.rect(7, 5, 10, 12, pal.mid);
      g.rect(6, 8, 12, 9, pal.mid);
      // Top-left highlight rim
      g.rect(8, 5, 6, 2, pal.highlight);
      g.rect(7, 7, 2, 4, pal.highlight);
      // Bottom-right shadow
      g.rect(14, 7, 3, 10, pal.shadow);
      g.rect(7, 15, 10, 2, pal.shadow);
      // Cheek & visor trim
      g.rect(6, 11, 12, 2, gold.mid);
      g.rect(7, 11, 4, 1, gold.highlight);
      // Dark T-visor slit
      g.rect(8, 12, 8, 2, pal.outline);
      g.rect(11, 13, 2, 4, pal.outline);
      // Chin guard
      g.rect(7, 17, 10, 2, pal.shadow);
      g.rect(8, 17, 3, 1, pal.mid);
      break;
    }

    case 'helm_beret': {
      // Soft slanted beret crown
      g.rect(6, 8, 11, 7, pal.mid);
      g.rect(5, 10, 13, 5, pal.mid);
      g.rect(8, 7, 7, 2, pal.highlight);
      g.rect(6, 9, 4, 2, pal.highlight);
      g.rect(13, 10, 5, 5, pal.shadow);
      // Brim band
      g.rect(6, 15, 11, 2, leather.shadow);
      g.rect(7, 15, 5, 1, leather.mid);
      // Gold clasp & sweeping feather plume
      g.rect(15, 11, 2, 2, gold.highlight);
      g.line(16, 10, 19, 4, '#f8fafc');
      g.line(17, 10, 20, 5, '#cbd5e1');
      g.set(19, 4, '#ffffff');
      break;
    }

    case 'helm_crown': {
      // 3 spires
      g.rect(6, 7, 2, 6, pal.mid);
      g.rect(11, 5, 2, 8, pal.mid);
      g.rect(16, 7, 2, 6, pal.mid);
      g.set(6, 7, pal.highlight);
      g.set(11, 5, pal.highlight);
      g.set(16, 7, pal.highlight);
      // Circlet band
      g.rect(5, 12, 14, 5, pal.mid);
      g.rect(6, 12, 8, 2, pal.highlight);
      g.rect(14, 13, 5, 4, pal.shadow);
      g.rect(6, 16, 12, 1, pal.shadow);
      // Center faceted gem
      const gem = pal === ITEM_ICON_PALETTES.arcane ? ITEM_ICON_PALETTES.arcane : ruby;
      g.rect(10, 13, 4, 3, gem.mid);
      g.set(11, 13, gem.highlight);
      g.set(13, 15, gem.shadow);
      break;
    }

    case 'chest_cuirass': {
      // Pauldrons
      g.rect(4, 6, 5, 5, pal.mid);
      g.rect(15, 6, 5, 5, pal.shadow);
      g.rect(5, 6, 3, 2, pal.highlight);
      g.rect(16, 6, 2, 1, pal.mid);
      // Torso cuirass
      g.rect(7, 5, 10, 13, pal.mid);
      g.rect(8, 6, 4, 6, pal.highlight);
      g.rect(13, 7, 4, 11, pal.shadow);
      // Neckline cutout
      g.rect(10, 5, 4, 2, pal.outline);
      // Belt & gold buckle
      g.rect(7, 14, 10, 2, leather.shadow);
      g.rect(10, 14, 4, 2, gold.mid);
      g.set(11, 14, gold.highlight);
      // Tassets
      g.rect(7, 16, 4, 3, pal.shadow);
      g.rect(13, 16, 4, 3, pal.shadow);
      break;
    }

    case 'chest_robe': {
      // Sleeves
      g.rect(4, 7, 4, 8, pal.mid);
      g.rect(16, 7, 4, 8, pal.shadow);
      g.rect(5, 7, 2, 4, pal.highlight);
      g.rect(4, 14, 4, 1, gold.mid);
      g.rect(16, 14, 4, 1, gold.shadow);
      // Main vestments
      g.rect(7, 5, 10, 14, pal.mid);
      g.rect(8, 6, 3, 9, pal.highlight);
      g.rect(13, 6, 4, 13, pal.shadow);
      // Collar
      g.rect(9, 4, 6, 2, gold.mid);
      // Center stole
      g.rect(11, 6, 2, 12, gold.mid);
      g.rect(11, 6, 1, 6, gold.highlight);
      break;
    }

    case 'gloves_gauntlet': {
      // Left gauntlet
      g.rect(5, 6, 5, 7, pal.mid);
      g.rect(4, 12, 6, 5, pal.shadow);
      g.rect(6, 7, 2, 4, pal.highlight);
      g.rect(4, 12, 6, 2, gold.mid);
      // Right gauntlet (offset lower-right)
      g.rect(13, 7, 5, 7, pal.mid);
      g.rect(13, 13, 6, 5, pal.shadow);
      g.rect(14, 8, 2, 4, pal.highlight);
      g.rect(13, 13, 6, 2, gold.mid);
      // Knuckle speculars
      g.set(6, 6, '#ffffff');
      g.set(14, 7, '#ffffff');
      break;
    }

    case 'boots_greaves': {
      // Left boot
      g.rect(5, 6, 5, 9, pal.mid);
      g.rect(6, 7, 2, 6, pal.highlight);
      g.rect(5, 14, 6, 3, pal.shadow);
      g.rect(4, 16, 7, 2, leather.outline);
      g.rect(5, 6, 5, 2, gold.mid);
      // Right boot
      g.rect(13, 8, 5, 9, pal.mid);
      g.rect(14, 9, 2, 6, pal.highlight);
      g.rect(13, 16, 7, 2, pal.shadow);
      g.rect(13, 18, 7, 1, leather.outline);
      g.rect(13, 8, 5, 2, gold.mid);
      break;
    }

    case 'amulet_pendant': {
      // Gold chain V-loop
      g.line(6, 5, 11, 11, gold.mid);
      g.line(17, 5, 12, 11, gold.shadow);
      g.set(6, 5, gold.highlight);
      g.set(8, 7, gold.highlight);
      g.set(17, 5, gold.mid);
      // Ornate bezel
      g.rect(9, 11, 6, 7, gold.mid);
      g.rect(10, 11, 4, 2, gold.highlight);
      g.rect(13, 12, 2, 6, gold.shadow);
      // Faceted gem
      const gem = pal === ITEM_ICON_PALETTES.gold ? ruby : pal;
      g.rect(10, 13, 4, 4, gem.mid);
      g.set(11, 13, gem.highlight);
      g.set(11, 14, '#ffffff');
      g.set(13, 16, gem.shadow);
      break;
    }

    case 'wpn_sword': {
      // Diagonal blade from bottom-left (6,17) to top-right (18,5)
      g.line(8, 15, 18, 5, pal.mid);
      g.line(8, 14, 17, 5, pal.highlight);
      g.line(9, 15, 18, 6, pal.shadow);
      g.set(18, 5, '#ffffff');
      // Crossguard
      g.line(6, 13, 11, 18, gold.mid);
      g.set(6, 13, gold.highlight);
      g.set(11, 18, gold.shadow);
      // Grip & pommel
      g.line(5, 18, 8, 15, leather.shadow);
      g.rect(4, 18, 2, 2, gold.mid);
      g.set(4, 18, gold.highlight);
      break;
    }

    case 'wpn_axe': {
      // Wooden haft
      g.line(6, 18, 16, 8, wood.mid);
      g.line(6, 17, 15, 8, wood.highlight);
      // Brass collar
      g.rect(14, 7, 3, 3, gold.mid);
      // Bearded axe head
      g.rect(13, 5, 5, 6, pal.mid);
      g.rect(14, 4, 5, 4, pal.mid);
      g.line(18, 4, 19, 9, pal.highlight);
      g.set(19, 5, '#ffffff');
      g.rect(13, 9, 4, 2, pal.shadow);
      break;
    }

    case 'wpn_mace': {
      // Shaft
      g.line(6, 18, 13, 11, steel.shadow);
      g.line(6, 17, 12, 11, steel.mid);
      g.rect(4, 18, 2, 2, gold.mid);
      // Flanged sunmace head
      g.disc(15, 8, 3.6, pal.mid);
      g.rect(14, 4, 2, 8, pal.highlight);
      g.rect(11, 7, 8, 2, pal.mid);
      g.set(13, 6, '#ffffff');
      g.rect(15, 9, 3, 2, pal.shadow);
      break;
    }

    case 'wpn_scepter': {
      // Slender gold/metal shaft
      g.line(6, 18, 14, 10, gold.mid);
      g.line(6, 17, 13, 10, gold.highlight);
      g.rect(4, 18, 2, 2, gold.shadow);
      // Winged/gemmed finial
      g.rect(13, 5, 5, 5, gold.mid);
      g.rect(14, 4, 3, 2, gold.highlight);
      const gem = pal === ITEM_ICON_PALETTES.steel ? ITEM_ICON_PALETTES.cryo : pal;
      g.rect(14, 6, 3, 3, gem.mid);
      g.set(15, 6, '#ffffff');
      break;
    }

    case 'wpn_spear': {
      // Long diagonal shaft
      g.line(4, 19, 14, 9, wood.mid);
      g.line(4, 18, 13, 9, wood.highlight);
      // Tassel / cross-lugs
      g.line(12, 8, 15, 11, gold.mid);
      g.set(12, 11, ruby.mid);
      g.set(11, 12, ruby.shadow);
      // Leaf-bladed spearhead
      g.line(14, 9, 19, 4, pal.mid);
      g.line(14, 8, 18, 4, pal.highlight);
      g.line(15, 9, 19, 5, pal.shadow);
      g.set(19, 4, '#ffffff');
      break;
    }

    case 'wpn_dagger': {
      // Curved dagger blade
      g.line(9, 14, 16, 6, pal.mid);
      g.line(9, 13, 15, 5, pal.highlight);
      g.line(10, 14, 17, 7, pal.shadow);
      g.set(16, 5, '#ffffff');
      // Dual guard
      g.line(7, 12, 12, 17, ruby.mid);
      g.set(7, 12, ruby.highlight);
      // Grip
      g.line(5, 18, 8, 15, steel.shadow);
      g.set(5, 18, steel.mid);
      break;
    }

    case 'wpn_bow': {
      const limbPal = pal === wood ? wood : pal;
      // Recurve limbs
      g.line(13, 4, 8, 8, limbPal.mid);
      g.line(8, 8, 8, 15, limbPal.mid);
      g.line(8, 15, 13, 19, limbPal.shadow);
      g.line(12, 4, 7, 8, limbPal.highlight);
      g.line(7, 8, 7, 15, limbPal.highlight);
      // Horn / elemental tips
      g.set(14, 4, pal === wood ? parchment.highlight : pal.highlight);
      g.set(14, 19, pal === wood ? parchment.mid : pal.mid);
      // Center grip
      g.rect(7, 10, 2, 4, gold.mid);
      // Taut bowstring
      g.line(14, 5, 14, 18, pal === wood ? '#e2e8f0' : pal.highlight);
      break;
    }

    case 'wpn_staff': {
      // Tall staff shaft
      g.line(5, 19, 14, 10, wood.mid);
      g.line(5, 18, 13, 10, wood.highlight);
      // Gold cradle prongs
      g.line(12, 9, 15, 6, gold.mid);
      g.line(14, 11, 17, 8, gold.shadow);
      // Glowing arcane orb finial
      g.disc(16, 6, 2.5, pal.mid);
      g.set(15, 5, pal.highlight);
      g.set(15, 5, '#ffffff');
      g.set(17, 7, pal.shadow);
      break;
    }

    case 'wpn_wand': {
      // Tapered wand shaft
      g.line(5, 18, 13, 10, wood.mid);
      g.line(5, 17, 12, 10, wood.highlight);
      // Gold ferrule
      g.rect(12, 9, 2, 2, gold.highlight);
      // Crystalline tip
      g.rect(14, 5, 4, 4, pal.mid);
      g.set(15, 5, pal.highlight);
      g.set(15, 6, '#ffffff');
      g.set(17, 8, pal.shadow);
      break;
    }

    case 'oh_shield': {
      // Heater shield body
      g.rect(6, 5, 12, 9, pal.mid);
      g.rect(7, 14, 10, 3, pal.mid);
      g.rect(9, 17, 6, 2, pal.shadow);
      // Rim & highlight
      g.rect(6, 5, 12, 2, gold.mid);
      g.rect(6, 5, 6, 2, gold.highlight);
      g.rect(6, 7, 2, 7, pal.highlight);
      g.rect(15, 7, 3, 8, pal.shadow);
      // Center boss
      g.rect(10, 9, 4, 4, gold.mid);
      g.set(11, 10, '#ffffff');
      break;
    }

    case 'oh_aegis': {
      // Kite/tower aegis with winged crest
      g.rect(6, 5, 12, 10, pal.mid);
      g.rect(7, 15, 10, 3, pal.shadow);
      g.rect(9, 18, 6, 2, pal.shadow);
      // Winged gold trim
      g.rect(4, 6, 2, 5, gold.highlight);
      g.rect(18, 6, 2, 5, gold.mid);
      // Gold cross emblem
      g.rect(11, 6, 2, 11, gold.mid);
      g.rect(7, 10, 10, 2, gold.mid);
      g.rect(11, 6, 1, 5, gold.highlight);
      g.set(11, 10, '#ffffff');
      break;
    }

    case 'oh_tome': {
      // Bound grimoire cover
      g.rect(6, 5, 12, 14, pal.mid);
      g.rect(7, 5, 2, 14, pal.shadow); // spine
      g.rect(8, 6, 9, 2, pal.highlight);
      // Visible pages on right/bottom
      g.rect(16, 6, 2, 12, parchment.mid);
      g.rect(8, 17, 9, 2, parchment.shadow);
      // Gold corner clasps & glowing rune
      g.rect(15, 5, 2, 2, gold.highlight);
      g.rect(15, 16, 2, 2, gold.mid);
      const rune = ITEM_ICON_PALETTES.arcane;
      g.rect(10, 9, 4, 5, rune.mid);
      g.set(11, 10, rune.highlight);
      g.set(11, 11, '#ffffff');
      break;
    }

    case 'oh_quiver': {
      // Elemental / variant fletchings & quiver wrap
      const isBaseWood = pal === wood;
      const bodyPal = isBaseWood ? leather : pal;
      const fletchHi = isBaseWood ? '#6ee7b7' : pal.highlight;
      const fletchMid = isBaseWood ? '#10b981' : pal.mid;
      // 3 fletched arrows protruding
      g.line(11, 4, 10, 9, parchment.highlight);
      g.line(14, 4, 12, 9, fletchHi);
      g.line(17, 5, 14, 9, fletchMid);
      g.set(10, 4, fletchHi);
      g.set(14, 4, '#ffffff');
      g.set(17, 5, fletchHi);
      // Stitched quiver body tinted by variant
      g.line(9, 9, 6, 18, bodyPal.highlight);
      g.line(10, 9, 7, 18, bodyPal.mid);
      g.line(11, 9, 8, 18, bodyPal.mid);
      g.line(12, 9, 9, 18, bodyPal.shadow);
      g.line(13, 9, 10, 18, bodyPal.shadow);
      // Ornate collar & diagonal strap accent
      g.rect(9, 9, 5, 2, gold.mid);
      g.set(10, 9, gold.highlight);
      g.line(8, 13, 11, 14, isBaseWood ? '#10b981' : gold.highlight);
      break;
    }

    case 'oh_orb': {
      // Faceted crystal orb
      g.disc(12, 11, 5.5, pal.mid);
      g.disc(10, 9, 2.2, pal.highlight);
      g.set(10, 9, '#ffffff');
      g.rect(12, 13, 4, 3, pal.shadow);
      // Arcane base ring
      g.rect(9, 17, 6, 2, gold.mid);
      g.set(10, 17, gold.highlight);
      break;
    }

    case 'oh_focus':
    case 'oh_relic': {
      // Sanctum chalice / relic focus
      g.rect(8, 5, 8, 6, pal.mid);
      g.rect(9, 6, 3, 4, pal.highlight);
      g.rect(13, 6, 3, 5, pal.shadow);
      // Winged handles
      g.rect(6, 6, 2, 4, gold.highlight);
      g.rect(16, 6, 2, 4, gold.shadow);
      // Stem & base
      g.rect(11, 11, 2, 5, pal.mid);
      g.rect(8, 16, 8, 2, pal.shadow);
      g.set(11, 7, '#ffffff');
      break;
    }

    case 'cons_potion': {
      // Cork & glass neck
      g.rect(10, 4, 4, 3, wood.highlight);
      g.rect(9, 7, 6, 2, steel.highlight);
      // Round-bellied flask
      g.disc(12, 14, 5.2, pal.mid);
      g.rect(8, 14, 8, 4, pal.shadow);
      // Meniscus & specular glint
      g.rect(9, 11, 6, 1, pal.highlight);
      g.rect(9, 12, 2, 3, pal.highlight);
      g.set(9, 12, '#ffffff');
      break;
    }

    case 'cons_greater_potion': {
      // Gold-stoppered ornate crimson draught flask
      g.rect(10, 3, 4, 3, gold.highlight);
      g.rect(9, 6, 6, 2, gold.mid);
      g.rect(7, 8, 10, 2, steel.highlight);
      // Broad heart-bellied flask
      g.disc(12, 14, 5.8, pal.mid);
      g.rect(7, 14, 10, 5, pal.shadow);
      g.rect(8, 10, 8, 2, pal.highlight);
      g.rect(8, 11, 3, 5, pal.highlight);
      g.set(9, 11, '#ffffff');
      // Gold filigree collar
      g.rect(9, 17, 6, 2, gold.mid);
      g.set(11, 17, gold.highlight);
      break;
    }

    case 'cons_elixir': {
      // Gold stopper & neck
      g.rect(10, 4, 4, 3, gold.highlight);
      g.rect(9, 7, 6, 2, steel.highlight);
      // Faceted apothecary bottle
      g.rect(8, 9, 8, 10, pal.mid);
      g.rect(7, 11, 10, 7, pal.mid);
      g.rect(8, 10, 3, 5, pal.highlight);
      g.rect(13, 11, 4, 7, pal.shadow);
      g.set(9, 11, '#ffffff');
      break;
    }

    case 'cons_scroll': {
      // Rolled parchment body
      g.rect(6, 7, 12, 10, pal.mid);
      g.rect(7, 6, 10, 2, pal.highlight);
      g.rect(7, 16, 10, 2, pal.shadow);
      // Crimson ribbon & wax seal
      g.rect(11, 7, 2, 10, ruby.mid);
      g.rect(10, 11, 4, 3, ruby.shadow);
      g.set(11, 11, ruby.highlight);
      break;
    }

    case 'mat_shard': {
      // Faceted glowing crystal shard
      g.rect(10, 4, 4, 15, pal.mid);
      g.rect(8, 8, 8, 8, pal.mid);
      g.rect(9, 7, 3, 7, pal.highlight);
      g.rect(13, 8, 3, 9, pal.shadow);
      g.set(11, 6, '#ffffff');
      break;
    }

    case 'mat_bone': {
      // Angled ossuary soul bone
      g.line(6, 16, 17, 7, pal.mid);
      g.line(6, 15, 16, 7, pal.highlight);
      g.disc(6, 15, 1.8, pal.mid);
      g.disc(7, 17, 1.5, pal.shadow);
      g.disc(17, 6, 1.8, pal.highlight);
      g.disc(18, 8, 1.5, pal.shadow);
      // Glowing marrow rune
      g.set(11, 11, '#2dd4bf');
      g.set(12, 11, '#99f6e4');
      break;
    }

    case 'mat_scrap': {
      // Jagged forged iron scrap plate + rivets
      g.rect(5, 8, 13, 8, pal.mid);
      g.rect(7, 6, 9, 11, pal.mid);
      g.rect(6, 8, 8, 2, pal.highlight);
      g.rect(7, 6, 4, 2, pal.highlight);
      g.rect(14, 9, 4, 7, pal.shadow);
      g.rect(8, 15, 8, 2, pal.shadow);
      // Notch & rivets
      g.set(12, 6, null);
      g.set(7, 10, '#ffffff');
      g.set(15, 14, pal.outline);
      g.set(8, 14, pal.outline);
      break;
    }

    case 'mat_ingot': {
      // Classic RO/D3 beveled metal ingot bar
      g.rect(5, 10, 14, 7, pal.mid);
      g.rect(7, 7, 10, 4, pal.highlight);
      g.rect(6, 9, 12, 2, pal.mid);
      g.rect(15, 10, 4, 7, pal.shadow);
      g.rect(5, 15, 14, 2, pal.shadow);
      // Top bevel glint & forge stamp
      g.rect(8, 8, 6, 1, '#ffffff');
      g.rect(10, 12, 4, 2, pal.shadow);
      break;
    }

    case 'mat_billet': {
      // Twin stacked refined mithril billets
      // Back billet
      g.rect(7, 5, 12, 6, pal.mid);
      g.rect(8, 5, 8, 2, pal.highlight);
      g.rect(15, 6, 4, 5, pal.shadow);
      // Front billet
      g.rect(4, 11, 13, 7, pal.mid);
      g.rect(5, 11, 8, 2, pal.highlight);
      g.rect(13, 12, 4, 6, pal.shadow);
      g.rect(5, 16, 11, 2, pal.shadow);
      g.set(6, 11, '#ffffff');
      g.set(9, 5, '#ffffff');
      break;
    }

    case 'mat_core': {
      // Armored adamantite/obsidian core with glowing heart
      g.rect(8, 4, 8, 15, pal.mid);
      g.rect(4, 8, 15, 8, pal.mid);
      g.rect(6, 6, 12, 12, pal.mid);
      g.rect(7, 6, 4, 4, pal.highlight);
      g.rect(13, 8, 5, 10, pal.shadow);
      g.rect(7, 15, 10, 3, pal.shadow);
      // Glowing faceted inner core
      g.rect(10, 10, 4, 4, pal.highlight);
      g.set(11, 11, '#ffffff');
      g.set(10, 10, '#ffffff');
      break;
    }

    case 'mat_timber': {
      // Bound bundle of cut martial timber logs with end-grain rings
      g.line(4, 15, 14, 6, pal.mid);
      g.line(4, 14, 13, 6, pal.highlight);
      g.line(5, 16, 15, 7, pal.shadow);
      g.line(8, 18, 18, 9, pal.mid);
      g.line(8, 17, 17, 9, pal.highlight);
      g.line(9, 19, 19, 10, pal.shadow);
      // Cut-end rings
      g.rect(14, 5, 4, 4, parchment.mid);
      g.set(15, 6, pal.shadow);
      g.rect(16, 9, 4, 4, parchment.mid);
      g.set(17, 10, pal.shadow);
      // Iron binding strap
      g.line(9, 11, 13, 15, steel.mid);
      g.set(10, 12, steel.highlight);
      break;
    }

    case 'mat_splinter': {
      // Tapered arcane ashwood splinter with glowing rune tip
      g.line(5, 18, 16, 7, pal.mid);
      g.line(5, 17, 15, 7, pal.highlight);
      g.line(6, 19, 17, 8, pal.shadow);
      g.rect(5, 16, 3, 3, pal.shadow);
      // Arcane tip spark
      g.rect(15, 5, 3, 3, ITEM_ICON_PALETTES.arcane.mid);
      g.set(16, 6, '#ffffff');
      break;
    }

    case 'mat_reagent': {
      // Apothecary dust vial / pouch with shimmering motes
      g.rect(9, 4, 6, 2, gold.mid);
      g.rect(10, 6, 4, 2, steel.highlight);
      g.rect(7, 8, 10, 10, pal.mid);
      g.rect(6, 11, 12, 6, pal.mid);
      g.rect(8, 9, 4, 5, pal.highlight);
      g.rect(13, 10, 4, 7, pal.shadow);
      // Floating dust motes
      g.set(6, 6, pal.highlight);
      g.set(17, 7, '#ffffff');
      g.set(9, 11, '#ffffff');
      break;
    }

    case 'mat_essence': {
      // Swirling celestial/nether essence wisp orb + orbiting sparks
      g.disc(12, 12, 4.4, pal.mid);
      g.disc(11, 10, 2.2, pal.highlight);
      g.set(10, 10, '#ffffff');
      g.rect(12, 13, 4, 3, pal.shadow);
      // Orbiting wisp tail & sparks
      g.line(7, 15, 10, 17, pal.highlight);
      g.line(15, 7, 18, 10, pal.highlight);
      g.set(6, 8, pal.highlight);
      g.set(18, 16, pal.mid);
      g.set(12, 5, '#ffffff');
      break;
    }

    case 'mat_crystal': {
      // Multi-spire Voidheart crystal cluster
      // Center tall spire
      g.rect(10, 4, 4, 14, pal.mid);
      g.rect(11, 4, 2, 7, pal.highlight);
      g.set(11, 5, '#ffffff');
      // Left spire
      g.rect(6, 9, 4, 9, pal.mid);
      g.rect(7, 9, 2, 4, pal.highlight);
      // Right spire
      g.rect(14, 10, 4, 8, pal.shadow);
      g.rect(14, 10, 2, 4, pal.mid);
      // Dark base
      g.rect(7, 17, 10, 2, pal.shadow);
      break;
    }

    case 'mat_rune_wood': {
      // Knotted arcane bough with etched glowing rune glyphs
      g.line(5, 18, 18, 5, pal.mid);
      g.line(5, 17, 17, 5, pal.highlight);
      g.line(6, 19, 19, 6, pal.shadow);
      g.line(11, 12, 11, 7, pal.mid);
      // Glowing etched rune dots along the bark
      g.set(8, 15, '#ffffff');
      g.set(11, 12, '#e9d5ff');
      g.set(14, 9, '#ffffff');
      g.set(11, 7, '#a855f7');
      break;
    }

    default: {
      g.rect(7, 7, 10, 10, pal.mid);
      g.rect(8, 8, 4, 4, pal.highlight);
      g.rect(12, 12, 4, 4, pal.shadow);
      break;
    }
  }
}

function getCachedIconCanvas(shape, paletteKey, rarity, targetSize, showFrame, emptySlot) {
  const key = `${shape}:${paletteKey}:${rarity}:${targetSize}:${showFrame ? 1 : 0}:${emptySlot ? 1 : 0}`;
  if (_iconCache.has(key)) return _iconCache.get(key);

  const raw = createCanvas(GRID_SIZE, GRID_SIZE);
  const out = createCanvas(targetSize, targetSize);
  if (!raw || !out) return null;

  const rCtx = raw.getContext('2d');
  rCtx.imageSmoothingEnabled = false;

  const pal = emptySlot
    ? { outline: '#181e2c', shadow: '#263044', mid: '#334155', highlight: '#475569' }
    : (ITEM_ICON_PALETTES[paletteKey] || ITEM_ICON_PALETTES.steel);

  const grid = new PixelGrid(pal);
  paintShape(grid, shape, pal);
  grid.renderToCanvas(rCtx, pal.outline);

  const oCtx = out.getContext('2d');
  oCtx.imageSmoothingEnabled = false;

  if (emptySlot) {
    oCtx.globalAlpha = 0.42;
    oCtx.drawImage(raw, 0, 0, targetSize, targetSize);
    oCtx.globalAlpha = 1;
    _iconCache.set(key, out);
    return out;
  }

  // Subtle rarity radial/diagonal sheen behind icon when framed
  const rar = RARITIES[rarity] || RARITIES.common;
  if (showFrame && rarity !== 'common') {
    const grad = oCtx.createLinearGradient(0, 0, targetSize, targetSize);
    grad.addColorStop(0, rar.glow);
    grad.addColorStop(0.55, 'rgba(0,0,0,0)');
    grad.addColorStop(1, rar.glow);
    oCtx.fillStyle = grad;
    oCtx.fillRect(1, 1, targetSize - 2, targetSize - 2);
  }

  oCtx.drawImage(raw, 0, 0, targetSize, targetSize);

  // 1px inner corner/rim rarity accent
  if (showFrame) {
    oCtx.fillStyle = rar.color;
    // Crisp 1px corner L-ticks
    oCtx.fillRect(1, 1, 3, 1);
    oCtx.fillRect(1, 1, 1, 3);
    oCtx.fillRect(targetSize - 4, 1, 3, 1);
    oCtx.fillRect(targetSize - 2, 1, 1, 3);
    oCtx.fillRect(1, targetSize - 2, 3, 1);
    oCtx.fillRect(1, targetSize - 4, 1, 3);
    oCtx.fillRect(targetSize - 4, targetSize - 2, 3, 1);
    oCtx.fillRect(targetSize - 2, targetSize - 4, 1, 3);
  }

  _iconCache.set(key, out);
  return out;
}

function applyPixelRecolor(srcCtx, w, h, recolor) {
  if (!recolor || !recolor.palKey) return;
  const pal = ITEM_ICON_PALETTES[recolor.palKey];
  if (!pal) return;
  const [sr, sg, sb] = hexToRgb(pal.shadow);
  const [mr, mg, mb] = hexToRgb(pal.mid);
  const [hr, hg, hb] = hexToRgb(pal.highlight);
  const imgData = srcCtx.getImageData(0, 0, w, h);
  const d = imgData.data;

  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 20) continue;
    const r = d[i];
    const g = d[i + 1];
    const b = d[i + 2];
    let match = false;
    if (recolor.mode === 'quiver') {
      // Target the green fletching feathers on quiver_emerald.png while leaving leather & gold untouched
      match = g > r + 14 && g > b + 8 && g > 55;
    } else if (recolor.mode === 'gem') {
      // Target the crimson ruby gem pixels on amulet_pendant.png while leaving the gold chain untouched
      match = r > g + 35 && r > 90 && (r - b > 15 || b > g + 20);
    }
    if (!match) continue;
    const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    if (lum < 0.36) {
      const t = lum / 0.36;
      d[i] = Math.round(sr * (0.65 + 0.35 * t));
      d[i + 1] = Math.round(sg * (0.65 + 0.35 * t));
      d[i + 2] = Math.round(sb * (0.65 + 0.35 * t));
    } else if (lum < 0.72) {
      const t = (lum - 0.36) / 0.36;
      d[i] = Math.round(sr + (mr - sr) * t);
      d[i + 1] = Math.round(sg + (mg - sg) * t);
      d[i + 2] = Math.round(sb + (mb - sb) * t);
    } else {
      const t = (lum - 0.72) / 0.28;
      d[i] = Math.round(mr + (hr - mr) * t);
      d[i + 1] = Math.round(mg + (hg - mg) * t);
      d[i + 2] = Math.round(mb + (hb - mb) * t);
    }
  }
  srcCtx.putImageData(imgData, 0, 0);
}

function getCachedPngIconCanvas(artSpec, rarity, targetSize, showFrame) {
  const entry = loadItemPng(artSpec?.artKey);
  if (!entry) return { canvas: null, pending: null };
  if (entry.failed) return { canvas: null, pending: null };
  if (!entry.loaded) return { canvas: null, pending: entry };

  const recolorSig = artSpec.recolor ? `${artSpec.recolor.mode}:${artSpec.recolor.palKey}` : '';
  const key = `${artSpec.artKey}:${artSpec.tintKey || ''}:${recolorSig}:${rarity}:${targetSize}:${showFrame ? 1 : 0}`;
  if (_pngIconCache.has(key)) return { canvas: _pngIconCache.get(key), pending: null };

  const out = createCanvas(targetSize, targetSize);
  if (!out) return { canvas: null, pending: null };
  const oCtx = out.getContext('2d');
  oCtx.imageSmoothingEnabled = false;

  // 1. Subtle rarity sheen behind framed icons
  const rar = RARITIES[rarity] || RARITIES.common;
  if (showFrame && rarity !== 'common') {
    const grad = oCtx.createLinearGradient(0, 0, targetSize, targetSize);
    grad.addColorStop(0, rar.glow);
    grad.addColorStop(0.55, 'rgba(0,0,0,0)');
    grad.addColorStop(1, rar.glow);
    oCtx.fillStyle = grad;
    oCtx.fillRect(1, 1, targetSize - 2, targetSize - 2);
  }

  // 2. Prepare native or recolored/tinted sprite buffer preserving aspect ratio
  const img = entry.img;
  const nw = img.naturalWidth || img.width || 32;
  const nh = img.naturalHeight || img.height || 32;
  const pad = showFrame ? Math.max(2, Math.round(targetSize * 0.08)) : 1;
  const inner = Math.max(8, targetSize - pad * 2);
  const scale = Math.min(inner / nw, inner / nh);
  const dw = Math.max(1, Math.round(nw * scale));
  const dh = Math.max(1, Math.round(nh * scale));
  const ox = Math.floor((targetSize - dw) / 2);
  const oy = Math.floor((targetSize - dh) / 2);

  let spriteSource = img;
  if (artSpec.recolor || artSpec.tintKey) {
    const work = createCanvas(nw, nh);
    if (work) {
      const wCtx = work.getContext('2d');
      wCtx.imageSmoothingEnabled = false;
      wCtx.drawImage(img, 0, 0, nw, nh);
      if (artSpec.recolor) {
        applyPixelRecolor(wCtx, nw, nh, artSpec.recolor);
      }
      if (artSpec.tintKey && ITEM_ICON_PALETTES[artSpec.tintKey]) {
        const pal = ITEM_ICON_PALETTES[artSpec.tintKey];
        wCtx.save();
        wCtx.globalCompositeOperation = 'source-atop';
        wCtx.globalAlpha = 0.34;
        wCtx.fillStyle = pal.mid;
        wCtx.fillRect(0, 0, nw, nh);
        wCtx.restore();
      }
      spriteSource = work;
    }
  }

  oCtx.drawImage(spriteSource, ox, oy, dw, dh);

  // 3. 1px inner corner L-ticks for rarity frame
  if (showFrame) {
    oCtx.fillStyle = rar.color;
    oCtx.fillRect(1, 1, 3, 1);
    oCtx.fillRect(1, 1, 1, 3);
    oCtx.fillRect(targetSize - 4, 1, 3, 1);
    oCtx.fillRect(targetSize - 2, 1, 1, 3);
    oCtx.fillRect(1, targetSize - 2, 3, 1);
    oCtx.fillRect(1, targetSize - 4, 1, 3);
    oCtx.fillRect(targetSize - 4, targetSize - 2, 3, 1);
    oCtx.fillRect(targetSize - 2, targetSize - 4, 1, 3);
  }

  _pngIconCache.set(key, out);
  return { canvas: out, pending: null };
}

/**
 * Draws a crisp 16-bit/32-bit pixel item icon onto ctx (PNG sprite when available,
 * with automatic async redraw for standalone DOM icon canvases and procedural fallback).
 */
export function drawItemIcon(ctx, item, size = 32, options = {}) {
  if (!ctx) return;
  ctx.imageSmoothingEnabled = false;

  const targetSize = Math.max(16, Math.round(size || 32));
  const dx = Math.round(options.x ?? 0);
  const dy = Math.round(options.y ?? 0);
  const showFrame = options.showFrame !== false;
  const showBadges = options.showBadges !== false;
  const emptySlot = Boolean(options.emptySlot || !item);

  let shape;
  let paletteKey;
  let rarity;
  let resolved = null;

  if (!item) {
    const slotKey = options.slot || 'MainHand';
    shape = SLOT_DEFAULT_SHAPE[slotKey] || 'wpn_sword';
    paletteKey = 'steel';
    rarity = 'common';
  } else {
    resolved = resolveItemIconKey(item);
    shape = resolved.shape;
    paletteKey = resolved.paletteKey;
    rarity = resolved.rarity;
  }

  let cached = null;
  if (!emptySlot && item) {
    const artSpec = resolveItemArtSpec(item, resolved);
    if (artSpec) {
      const pngRes = getCachedPngIconCanvas(artSpec, rarity, targetSize, showFrame);
      if (pngRes.canvas) {
        cached = pngRes.canvas;
      } else if (
        pngRes.pending &&
        !options._retryingPng &&
        ctx.canvas &&
        ctx.canvas.width <= 128 &&
        ctx.canvas.height <= 128
      ) {
        pngRes.pending.waiters.push(() => {
          ctx.clearRect(dx, dy, targetSize, targetSize);
          drawItemIcon(ctx, item, targetSize, { ...options, _retryingPng: true });
        });
      }
    }
  }

  if (!cached) {
    cached = getCachedIconCanvas(shape, paletteKey, rarity, targetSize, showFrame, emptySlot);
  }
  if (!cached) return;

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(cached, dx, dy, targetSize, targetSize);

  if (showBadges && !emptySlot && item) {
    drawItemBadges(ctx, item, dx, dy, targetSize);
  }

  ctx.restore();
}

function drawItemBadges(ctx, item, dx, dy, targetSize) {
  const hasDurability = typeof item.maxDurability === 'number' && item.maxDurability > 0 && typeof item.durability === 'number';
  const ratio = hasDurability ? Math.max(0, Math.min(1, item.durability / item.maxDurability)) : 1;
  const isBroken = hasDurability && (item.durability <= 0 || ratio <= 0);
  const isDamaged = hasDurability && !isBroken && ratio < 0.35;
  const isWorn = hasDurability && !isBroken && !isDamaged && ratio < 0.70;
  const hasDurBar = isBroken || isDamaged || isWorn;

  // 1. Durability state tint, border & bottom bar
  if (isBroken) {
    ctx.fillStyle = 'rgba(239, 68, 68, 0.28)';
    ctx.fillRect(dx + 1, dy + 1, targetSize - 2, targetSize - 2);
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 1;
    ctx.strokeRect(dx + 0.5, dy + 0.5, targetSize - 1, targetSize - 1);
  } else if (isDamaged) {
    ctx.fillStyle = 'rgba(251, 146, 60, 0.14)';
    ctx.fillRect(dx + 1, dy + 1, targetSize - 2, targetSize - 2);
  }

  if (hasDurBar && targetSize >= 20) {
    const barW = targetSize - 4;
    const barH = 2;
    const bx = dx + 2;
    const by = dy + targetSize - barH - 1;
    ctx.fillStyle = 'rgba(9, 11, 16, 0.88)';
    ctx.fillRect(bx - 1, by - 1, barW + 2, barH + 2);
    if (isBroken) {
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(bx, by, barW, 1);
    } else {
      const fillW = Math.max(2, Math.round(barW * ratio));
      ctx.fillStyle = isDamaged ? '#fb923c' : '#facc15';
      ctx.fillRect(bx, by, fillW, barH);
    }
  }

  if (targetSize < 22) return;

  const fontSize = Math.max(8, Math.min(11, Math.round(targetSize * 0.28)));
  ctx.font = `bold ${fontSize}px ui-monospace, Consolas, monospace`;
  ctx.textBaseline = 'middle';

  // 2. Top-left +N upgrade badge
  const upgradeLevel = Math.floor(Number(item.upgradeLevel) || 0);
  if (upgradeLevel > 0) {
    const upgLabel = `+${upgradeLevel}`;
    const tw = Math.ceil(ctx.measureText(upgLabel).width);
    const pw = tw + 4;
    const ph = fontSize + 2;
    const px = dx + 1;
    const py = dy + 1;
    ctx.fillStyle = 'rgba(9, 11, 16, 0.86)';
    ctx.fillRect(px, py, pw, ph);
    ctx.fillStyle = '#fde047';
    ctx.textAlign = 'left';
    ctx.fillText(upgLabel, px + 2, py + ph / 2 + 0.5);
  }

  // 3. Bottom-left T1-T4 + track dot on gear & salvage materials
  const isTrackItem = item.slot !== 'Consumable' && (
    (Number.isInteger(item.tier) && item.tier >= 1 && item.tier <= 4) ||
    item.track === 'physical' ||
    item.track === 'arcane'
  );
  if (isTrackItem) {
    const hasTrack = item.track === 'physical' || item.track === 'arcane';
    const trackColor = item.track === 'arcane' ? '#a855f7' : '#f59e0b';
    const tierText = Number.isInteger(item.tier) && item.tier >= 1 && item.tier <= 4 ? `T${item.tier}` : '';
    const dotSize = Math.max(3, Math.round(fontSize * 0.42));
    const tw = tierText ? Math.ceil(ctx.measureText(tierText).width) : 0;
    const pw = (hasTrack ? dotSize + 2 : 0) + tw + 4;
    const ph = fontSize + 2;
    const px = dx + 1;
    const py = dy + targetSize - ph - (hasDurBar ? 4 : 1);

    ctx.fillStyle = 'rgba(9, 11, 16, 0.84)';
    ctx.fillRect(px, py, pw, ph);

    let cx = px + 2;
    if (hasTrack) {
      ctx.fillStyle = trackColor;
      ctx.fillRect(cx, Math.round(py + (ph - dotSize) / 2), dotSize, dotSize);
      cx += dotSize + 2;
    }
    if (tierText) {
      ctx.fillStyle = '#e2e8f0';
      ctx.textAlign = 'left';
      ctx.fillText(tierText, cx, py + ph / 2 + 0.5);
    }
  }
}

/**
 * Draws an isometric grounded floor loot drop with contact shadow, rarity glow,
 * vertical rarity beam, crisp pixel item sprite, and optional PoE/RO nameplate.
 */
export function drawFloorLootDrop(ctx, drop, sx, sy, time = 0, hovered = false, options = {}) {
  if (!ctx || !drop || !drop.item) return;
  ctx.imageSmoothingEnabled = false;

  const rar = RARITIES[drop.item.rarity] || RARITIES.common;
  const z = drop.z || 0;
  const idleBob = z <= 0.02
    ? Math.round(Math.sin(time * 3.2 + (drop.x || 0) * 1.7 + (drop.y || 0) * 2.3) * 1.2)
    : 0;
  const bounceY = Math.round(z * 14 * RENDER_SCALE) + idleBob;

  // 1. Grounded Contact Shadow
  const shadowScale = Math.max(0.55, 1 - z * 0.25);
  const rx = Math.max(5, Math.round(12 * RENDER_SCALE * shadowScale));
  const ry = Math.max(3, Math.round(6 * RENDER_SCALE * shadowScale));

  ctx.save();
  ctx.beginPath();
  ctx.ellipse(sx, sy + 2, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(7, 9, 14, 0.58)';
  ctx.fill();

  // 2. Ground Rarity Ring / Glow
  ctx.beginPath();
  ctx.ellipse(sx, sy + 1, Math.round(rx * 1.18), Math.round(ry * 1.18), 0, 0, Math.PI * 2);
  ctx.fillStyle = rar.glow;
  ctx.fill();
  if (hovered) {
    const pulse = 0.72 + 0.28 * Math.sin(time * 7);
    ctx.strokeStyle = rar.color;
    ctx.globalAlpha = pulse;
    ctx.lineWidth = 1.75;
    ctx.stroke();
  }
  ctx.restore();

  // 3. Vertical Rarity Beam (magic, rare, scanned, unique, set, mythic)
  const rKey = drop.item.rarity;
  if (
    rKey === 'magic' ||
    rKey === 'rare' ||
    rKey === 'scanned' ||
    rKey === 'unique' ||
    rKey === 'set' ||
    rKey === 'mythic'
  ) {
    const isHighTier = rKey === 'unique' || rKey === 'set' || rKey === 'mythic';
    const baseBeamH = rKey === 'mythic' ? 66 : rKey === 'unique' || rKey === 'set' ? 54 : 38;
    const beamH = Math.round(baseBeamH * RENDER_SCALE);
    const haloW = Math.max(5, Math.round((isHighTier ? 8.5 : 5.5) * RENDER_SCALE));
    const coreW = Math.max(2, Math.round((isHighTier ? 2.8 : 2) * RENDER_SCALE));

    ctx.save();
    const haloGrad = ctx.createLinearGradient(sx, sy, sx, sy - beamH);
    haloGrad.addColorStop(0, rar.glow);
    haloGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = haloGrad;
    ctx.fillRect(Math.round(sx - haloW / 2), sy - beamH, haloW, beamH);

    const coreGrad = ctx.createLinearGradient(sx, sy, sx, sy - beamH * 0.88);
    coreGrad.addColorStop(0, rar.color);
    coreGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.globalAlpha = hovered ? 0.82 : isHighTier ? 0.65 : 0.42;
    ctx.fillStyle = coreGrad;
    ctx.fillRect(Math.round(sx - coreW / 2), sy - Math.round(beamH * 0.88), coreW, Math.round(beamH * 0.88));
    ctx.restore();
  }

  // 4. Crisp Pixel Item Sprite
  const iconSize = Math.round(25 * RENDER_SCALE);
  drawItemIcon(ctx, drop.item, iconSize, {
    x: Math.round(sx - iconSize / 2),
    y: Math.round(sy - iconSize - 2 - bounceY),
    showFrame: false,
    showBadges: false,
  });

  // Update hit-test anchor
  drop.screenPos = { x: sx, y: sy - Math.round(14 * RENDER_SCALE) - bounceY };

  // 5. Legible Rarity/Name Readout
  const showLabel = hovered || Boolean(options.showLabel);
  if (showLabel) {
    ctx.save();
    ctx.font = 'bold 11.5px ui-monospace, Consolas, monospace';
    const label = drop.item.name;
    const tw = Math.ceil(ctx.measureText(label).width);
    const bw = tw + 14;
    const bh = 19;
    const bx = Math.round(sx - bw / 2);
    const by = Math.round(sy - iconSize - 24 - bounceY);

    drop.labelRect = { x: bx, y: by, w: bw, h: bh };

    ctx.fillStyle = hovered ? 'rgba(20, 26, 38, 0.96)' : 'rgba(9, 11, 16, 0.88)';
    ctx.fillRect(bx, by, bw, bh);
    ctx.strokeStyle = hovered ? '#ffffff' : rar.color;
    ctx.lineWidth = hovered ? 1.5 : 1;
    ctx.strokeRect(bx + 0.5, by + 0.5, bw - 1, bh - 1);
    ctx.fillStyle = rar.color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, sx, by + bh / 2 + 0.5);
    ctx.restore();
  } else {
    drop.labelRect = null;
  }
}
