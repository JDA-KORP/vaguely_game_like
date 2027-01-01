/**
 * Reference-Guided Ragnarok Online × Diablo III 3/4 Isometric Hero Rig Renderer
 *
 * Pure render-layer module (browser/Canvas only). Keeps core/ and data/ free
 * of browser/Canvas globals while preserving all 7-slot equipment attachments,
 * crisp integer pixel scaling (imageSmoothingEnabled = false), multi-tone
 * shading ramps, grounded contact shadows, and non-wobbly state animations.
 */

import { RENDER_SCALE } from './renderScale.js';
import { bumpAssetVersion } from './assetVersion.js';
import {
  CUSTOM_WEAPON_META,
  getCustomWeaponCanvas,
  hasCustomWeaponArt,
} from './weaponArt.js';
import {
  HERO_STRIP_FRAMES,
  HERO_STRIP_FRAME_INDEX,
  resolveStripFrameFromState,
} from '../core/heroAnim.js';
import warriorStripUrl from '../../assets/sprites/heroes/warrior_strip6.webp';
import paladinStripUrl from '../../assets/sprites/heroes/paladin_strip6.webp';
import clericStripUrl from '../../assets/sprites/heroes/cleric_strip6.webp';
import witchStripUrl from '../../assets/sprites/heroes/witch_strip6.webp';
import rangerStripUrl from '../../assets/sprites/heroes/ranger_strip6.webp';
import assassinStripUrl from '../../assets/sprites/heroes/assassin_strip6.webp';
import necromancerStripUrl from '../../assets/sprites/heroes/necromancer_strip6.webp';
import warriorBackStripUrl from '../../assets/sprites/heroes/warrior_back_strip6.webp';
import paladinBackStripUrl from '../../assets/sprites/heroes/paladin_back_strip6.webp';
import clericBackStripUrl from '../../assets/sprites/heroes/cleric_back_strip6.webp';
import witchBackStripUrl from '../../assets/sprites/heroes/witch_back_strip6.webp';
import rangerBackStripUrl from '../../assets/sprites/heroes/ranger_back_strip6.webp';
import assassinBackStripUrl from '../../assets/sprites/heroes/assassin_back_strip6.webp';
import necromancerBackStripUrl from '../../assets/sprites/heroes/necromancer_back_strip6.webp';
import daggerCrimsonUrl from '../../assets/sprites/weapons/dagger_crimson.webp';
import daggerVenomUrl from '../../assets/sprites/weapons/dagger_venom.webp';
import swordBroadswordUrl from '../../assets/sprites/weapons/sword_broadsword.webp';
import axeHandaxeUrl from '../../assets/sprites/weapons/axe_handaxe.webp';
import shieldBucklerUrl from '../../assets/sprites/weapons/shield_buckler.webp';
import shieldAegisUrl from '../../assets/sprites/weapons/shield_aegis.webp';
import bowLongbowUrl from '../../assets/sprites/weapons/bow_longbow.webp';
import wandOakwoodUrl from '../../assets/sprites/weapons/wand_oakwood.webp';
import staffEldritchUrl from '../../assets/sprites/weapons/staff_eldritch.webp';
import maceSunmaceUrl from '../../assets/sprites/weapons/mace_sunmace.webp';
import spearTemplarUrl from '../../assets/sprites/weapons/spear_templar.webp';
import quiverEmeraldUrl from '../../assets/sprites/weapons/quiver_emerald.webp';
import focusOrbUrl from '../../assets/sprites/weapons/focus_orb.webp';
import grimoireTomeUrl from '../../assets/sprites/weapons/grimoire_tome.webp';
import relicHolyUrl from '../../assets/sprites/weapons/relic_holy.webp';
import helmIronUrl from '../../assets/sprites/weapons/helm_iron.webp';
import helmBeretUrl from '../../assets/sprites/weapons/helm_beret.webp';
import helmCrownUrl from '../../assets/sprites/weapons/helm_crown.webp';
import helmBoneUrl from '../../assets/sprites/weapons/helm_bone.webp';
import chestPlateUrl from '../../assets/sprites/weapons/chest_plate.webp';
import chestMantleUrl from '../../assets/sprites/weapons/chest_mantle.webp';
import chestRobeUrl from '../../assets/sprites/weapons/chest_robe.webp';
import chestShadowUrl from '../../assets/sprites/weapons/chest_shadow.webp';
import amuletPendantUrl from '../../assets/sprites/weapons/amulet_pendant.webp';
// Bespoke hero-wearable gear sprites (Weapons, Amulets, Mythics, Sets)
import wpnHolyScepterUrl from '../../assets/sprites/items/wpn_holy_scepter.webp';
import wpnTemperedBroadswordUrl from '../../assets/sprites/items/wpn_tempered_broadsword.webp';
import amuletSapphireUrl from '../../assets/sprites/items/amulet_sapphire.webp';
import amuletSoulstoneUrl from '../../assets/sprites/items/amulet_soulstone.webp';
import mythicAegisUndyingUrl from '../../assets/sprites/items/mythic_aegis_undying.webp';
import mythicCrownFrostwardUrl from '../../assets/sprites/items/mythic_crown_frostward.webp';
import mythicSignetPlaguewardUrl from '../../assets/sprites/items/mythic_signet_plagueward.webp';
import mythicCinderheartCuirassUrl from '../../assets/sprites/items/mythic_cinderheart_cuirass.webp';
import mythicStormcallerCrestUrl from '../../assets/sprites/items/mythic_stormcaller_crest.webp';
import mythicReaperExecutionerUrl from '../../assets/sprites/items/mythic_reaper_executioner.webp';
import mythicChronoweavePendantUrl from '../../assets/sprites/items/mythic_chronoweave_pendant.webp';
import setAstralHelmUrl from '../../assets/sprites/items/set_astral_helm.webp';
import setAstralChestUrl from '../../assets/sprites/items/set_astral_chest.webp';
import setAstralAmuletUrl from '../../assets/sprites/items/set_astral_amulet.webp';
import setOssuaryHelmUrl from '../../assets/sprites/items/set_ossuary_helm.webp';
import setOssuaryChestUrl from '../../assets/sprites/items/set_ossuary_chest.webp';
import setMarrowHelmUrl from '../../assets/sprites/items/set_marrow_helm.webp';
import setMarrowChestUrl from '../../assets/sprites/items/set_marrow_chest.webp';
import setTitanHelmUrl from '../../assets/sprites/items/set_titan_helm.webp';
import setTitanChestUrl from '../../assets/sprites/items/set_titan_chest.webp';
import setBloodreaverHelmUrl from '../../assets/sprites/items/set_bloodreaver_helm.webp';
import setBloodreaverChestUrl from '../../assets/sprites/items/set_bloodreaver_chest.webp';
import setAlphasHelmUrl from '../../assets/sprites/items/set_alphas_helm.webp';
import setAlphasChestUrl from '../../assets/sprites/items/set_alphas_chest.webp';
import setTempestHelmUrl from '../../assets/sprites/items/set_tempest_helm.webp';
import setTempestChestUrl from '../../assets/sprites/items/set_tempest_chest.webp';
import setCovenHelmUrl from '../../assets/sprites/items/set_coven_helm.webp';
import setCovenChestUrl from '../../assets/sprites/items/set_coven_chest.webp';
import setStormweaverHelmUrl from '../../assets/sprites/items/set_stormweaver_helm.webp';
import setStormweaverChestUrl from '../../assets/sprites/items/set_stormweaver_chest.webp';
// Dedicated rear-view wearable gear sprites (dimensionally matched to front sprites)
import shieldBucklerBackUrl from '../../assets/sprites/weapons/shield_buckler_back.webp';
import shieldAegisBackUrl from '../../assets/sprites/weapons/shield_aegis_back.webp';
import quiverEmeraldBackUrl from '../../assets/sprites/weapons/quiver_emerald_back.webp';
import grimoireTomeBackUrl from '../../assets/sprites/weapons/grimoire_tome_back.webp';
import relicHolyBackUrl from '../../assets/sprites/weapons/relic_holy_back.webp';
import helmIronBackUrl from '../../assets/sprites/weapons/helm_iron_back.webp';
import helmBeretBackUrl from '../../assets/sprites/weapons/helm_beret_back.webp';
import helmCrownBackUrl from '../../assets/sprites/weapons/helm_crown_back.webp';
import helmBoneBackUrl from '../../assets/sprites/weapons/helm_bone_back.webp';
import chestPlateBackUrl from '../../assets/sprites/weapons/chest_plate_back.webp';
import chestMantleBackUrl from '../../assets/sprites/weapons/chest_mantle_back.webp';
import chestRobeBackUrl from '../../assets/sprites/weapons/chest_robe_back.webp';
import chestShadowBackUrl from '../../assets/sprites/weapons/chest_shadow_back.webp';
import mythicAegisUndyingBackUrl from '../../assets/sprites/items/mythic_aegis_undying_back.webp';
import mythicCrownFrostwardBackUrl from '../../assets/sprites/items/mythic_crown_frostward_back.webp';
import mythicCinderheartCuirassBackUrl from '../../assets/sprites/items/mythic_cinderheart_cuirass_back.webp';
import mythicStormcallerCrestBackUrl from '../../assets/sprites/items/mythic_stormcaller_crest_back.webp';
import setAstralHelmBackUrl from '../../assets/sprites/items/set_astral_helm_back.webp';
import setAstralChestBackUrl from '../../assets/sprites/items/set_astral_chest_back.webp';
import setOssuaryHelmBackUrl from '../../assets/sprites/items/set_ossuary_helm_back.webp';
import setOssuaryChestBackUrl from '../../assets/sprites/items/set_ossuary_chest_back.webp';
import setMarrowHelmBackUrl from '../../assets/sprites/items/set_marrow_helm_back.webp';
import setMarrowChestBackUrl from '../../assets/sprites/items/set_marrow_chest_back.webp';
import setTitanHelmBackUrl from '../../assets/sprites/items/set_titan_helm_back.webp';
import setTitanChestBackUrl from '../../assets/sprites/items/set_titan_chest_back.webp';
import setBloodreaverHelmBackUrl from '../../assets/sprites/items/set_bloodreaver_helm_back.webp';
import setBloodreaverChestBackUrl from '../../assets/sprites/items/set_bloodreaver_chest_back.webp';
import setAlphasHelmBackUrl from '../../assets/sprites/items/set_alphas_helm_back.webp';
import setAlphasChestBackUrl from '../../assets/sprites/items/set_alphas_chest_back.webp';
import setTempestHelmBackUrl from '../../assets/sprites/items/set_tempest_helm_back.webp';
import setTempestChestBackUrl from '../../assets/sprites/items/set_tempest_chest_back.webp';
import setCovenHelmBackUrl from '../../assets/sprites/items/set_coven_helm_back.webp';
import setCovenChestBackUrl from '../../assets/sprites/items/set_coven_chest_back.webp';
import setStormweaverHelmBackUrl from '../../assets/sprites/items/set_stormweaver_helm_back.webp';
import setStormweaverChestBackUrl from '../../assets/sprites/items/set_stormweaver_chest_back.webp';

export const HERO_RENDER_SCALE = RENDER_SCALE; // 1.625
export const HERO_SPRITE_BASE_PX = Math.round(32 * HERO_RENDER_SCALE); // 52px
export {
  HERO_STRIP_FRAMES,
  HERO_STRIP_FRAME_INDEX,
};

/**
 * Visual feature switches for selectable hero rendering.
 */
export const HERO_VISUAL_CONFIG = Object.seal({
  useReferenceSprites: true,
});

const HERO_REF_SPRITE_URLS = Object.seal({
  warrior: warriorStripUrl,
  paladin: paladinStripUrl,
  cleric: clericStripUrl,
  witch: witchStripUrl,
  ranger: rangerStripUrl,
  assassin: assassinStripUrl,
  necromancer: necromancerStripUrl,
});

// Dedicated 6-frame 3/4 Back strips (960x160, dimensionally matched per-frame to front strips).
const HERO_BACK_REF_SPRITE_URLS = Object.seal({
  warrior: warriorBackStripUrl,
  paladin: paladinBackStripUrl,
  cleric: clericBackStripUrl,
  witch: witchBackStripUrl,
  ranger: rangerBackStripUrl,
  assassin: assassinBackStripUrl,
  necromancer: necromancerBackStripUrl,
});

const HERO_BACK_PALETTES = Object.freeze({
  warrior: {
    hair: { out: '#0b0c12', deep: '#171a22', mid: '#262c3a', hi: '#3f485e', style: 'crop', nape: '#b47b55' },
    tunic: { deep: '#564a38', mid: '#786952', hi: '#968468', belt: '#463120' },
    cape: { out: '#090a10', deep: '#5c1d1d', mid: '#8b2929', hi: '#b83c3c', trim: '#d4a259', style: 'mantle' },
  },
  paladin: {
    hair: { out: '#0d0f15', deep: '#1f232c', mid: '#343a47', hi: '#525b6e', style: 'crop', nape: '#b9815d' },
    tunic: { deep: '#8a8578', mid: '#b8b1a0', hi: '#dad4c5', belt: '#665e52' },
    cape: { out: '#090a10', deep: '#1e3a5f', mid: '#2d5488', hi: '#4674b0', trim: '#f2c96b', style: 'cape' },
  },
  cleric: {
    hair: { out: '#261d13', deep: '#634f34', mid: '#927852', hi: '#bca276', style: 'crop', nape: '#c99874' },
    tunic: { deep: '#978d7d', mid: '#c6bcaa', hi: '#e3dccb', belt: '#584634' },
    cape: { out: '#090a10', deep: '#9a8f7a', mid: '#cfc5b0', hi: '#eee7d6', trim: '#eab308', style: 'cape' },
  },
  witch: {
    hair: { out: '#09080c', deep: '#1a1519', mid: '#30272d', hi: '#4f4148', style: 'long_wild', bead: '#d4b886', nape: '#b88b70' },
    tunic: { deep: '#18171e', mid: '#2a2832', hi: '#3f3c4a', belt: '#3c2e25' },
    cape: { out: '#090a10', deep: '#2b1442', mid: '#47216b', hi: '#6a3599', trim: '#c084fc', style: 'tattered' },
  },
  ranger: {
    hair: { out: '#0a0b10', deep: '#171a22', mid: '#2a2e3a', hi: '#474f61', style: 'shaggy', nape: '#b98664' },
    tunic: { deep: '#383120', mid: '#52482f', hi: '#6e6142', belt: '#382a1a' },
    cape: { out: '#090a10', deep: '#193824', mid: '#265436', hi: '#39784e', trim: '#927246', style: 'scarf' },
  },
  assassin: {
    hair: { out: '#08090e', deep: '#171922', mid: '#282c3a', hi: '#40475c', style: 'hood', nape: '#171922' },
    tunic: { deep: '#1a171e', mid: '#2c2731', hi: '#423b49', belt: '#18151b' },
    cape: { out: '#08090e', deep: '#261424', mid: '#43203d', hi: '#66315c', trim: '#a855f7', style: 'scarf' },
  },
  necromancer: {
    hair: { out: '#0f1516', deep: '#324243', mid: '#4e6466', hi: '#738e90', style: 'shaggy', nape: '#9b988b' },
    tunic: { deep: '#221c24', mid: '#382f3a', hi: '#504352', belt: '#36322b' },
    cape: { out: '#090a10', deep: '#122c2c', mid: '#1d4545', hi: '#2c6666', trim: '#5eead4', style: 'tattered' },
  },
});

const BACK_VISOR_GUARD_HELMS = new Set([
  'helm_iron',
  'helm_bone',
  'set_titan_helm',
  'set_marrow_helm',
  'set_bloodreaver_helm',
  'set_alphas_helm',
  'set_tempest_helm',
  'mythic_stormcaller_crest',
]);

const WEAPON_SPRITE_URLS = Object.freeze({
  dagger_crimson: daggerCrimsonUrl,
  dagger_venom: daggerVenomUrl,
  sword_broadsword: swordBroadswordUrl,
  axe_handaxe: axeHandaxeUrl,
  bow_longbow: bowLongbowUrl,
  wand_oakwood: wandOakwoodUrl,
  staff_eldritch: staffEldritchUrl,
  mace_sunmace: maceSunmaceUrl,
  spear_templar: spearTemplarUrl,
  shield_buckler: shieldBucklerUrl,
  shield_aegis: shieldAegisUrl,
  quiver_emerald: quiverEmeraldUrl,
  focus_orb: focusOrbUrl,
  grimoire_tome: grimoireTomeUrl,
  relic_holy: relicHolyUrl,
  helm_iron: helmIronUrl,
  helm_beret: helmBeretUrl,
  helm_crown: helmCrownUrl,
  helm_bone: helmBoneUrl,
  chest_plate: chestPlateUrl,
  chest_mantle: chestMantleUrl,
  chest_robe: chestRobeUrl,
  chest_shadow: chestShadowUrl,
  amulet_pendant: amuletPendantUrl,
  // Bespoke 64x64 hero-wearable sprites
  wpn_holy_scepter: wpnHolyScepterUrl,
  wpn_tempered_broadsword: wpnTemperedBroadswordUrl,
  amulet_sapphire: amuletSapphireUrl,
  amulet_soulstone: amuletSoulstoneUrl,
  mythic_aegis_undying: mythicAegisUndyingUrl,
  mythic_crown_frostward: mythicCrownFrostwardUrl,
  mythic_signet_plagueward: mythicSignetPlaguewardUrl,
  mythic_cinderheart_cuirass: mythicCinderheartCuirassUrl,
  mythic_stormcaller_crest: mythicStormcallerCrestUrl,
  mythic_reaper_executioner: mythicReaperExecutionerUrl,
  mythic_chronoweave_pendant: mythicChronoweavePendantUrl,
  set_astral_helm: setAstralHelmUrl,
  set_astral_chest: setAstralChestUrl,
  set_astral_amulet: setAstralAmuletUrl,
  set_ossuary_helm: setOssuaryHelmUrl,
  set_ossuary_chest: setOssuaryChestUrl,
  set_marrow_helm: setMarrowHelmUrl,
  set_marrow_chest: setMarrowChestUrl,
  set_titan_helm: setTitanHelmUrl,
  set_titan_chest: setTitanChestUrl,
  set_bloodreaver_helm: setBloodreaverHelmUrl,
  set_bloodreaver_chest: setBloodreaverChestUrl,
  set_alphas_helm: setAlphasHelmUrl,
  set_alphas_chest: setAlphasChestUrl,
  set_tempest_helm: setTempestHelmUrl,
  set_tempest_chest: setTempestChestUrl,
  set_coven_helm: setCovenHelmUrl,
  set_coven_chest: setCovenChestUrl,
  set_stormweaver_helm: setStormweaverHelmUrl,
  set_stormweaver_chest: setStormweaverChestUrl,
});

// Dedicated rear-view wearable gear URLs (exact 1:1 dimensional match to front gear sprites)
const BACK_GEAR_SPRITE_URLS = Object.freeze({
  shield_buckler: shieldBucklerBackUrl,
  shield_aegis: shieldAegisBackUrl,
  quiver_emerald: quiverEmeraldBackUrl,
  grimoire_tome: grimoireTomeBackUrl,
  relic_holy: relicHolyBackUrl,
  helm_iron: helmIronBackUrl,
  helm_beret: helmBeretBackUrl,
  helm_crown: helmCrownBackUrl,
  helm_bone: helmBoneBackUrl,
  chest_plate: chestPlateBackUrl,
  chest_mantle: chestMantleBackUrl,
  chest_robe: chestRobeBackUrl,
  chest_shadow: chestShadowBackUrl,
  mythic_aegis_undying: mythicAegisUndyingBackUrl,
  mythic_crown_frostward: mythicCrownFrostwardBackUrl,
  mythic_cinderheart_cuirass: mythicCinderheartCuirassBackUrl,
  mythic_stormcaller_crest: mythicStormcallerCrestBackUrl,
  set_astral_helm: setAstralHelmBackUrl,
  set_astral_chest: setAstralChestBackUrl,
  set_ossuary_helm: setOssuaryHelmBackUrl,
  set_ossuary_chest: setOssuaryChestBackUrl,
  set_marrow_helm: setMarrowHelmBackUrl,
  set_marrow_chest: setMarrowChestBackUrl,
  set_titan_helm: setTitanHelmBackUrl,
  set_titan_chest: setTitanChestBackUrl,
  set_bloodreaver_helm: setBloodreaverHelmBackUrl,
  set_bloodreaver_chest: setBloodreaverChestBackUrl,
  set_alphas_helm: setAlphasHelmBackUrl,
  set_alphas_chest: setAlphasChestBackUrl,
  set_tempest_helm: setTempestHelmBackUrl,
  set_tempest_chest: setTempestChestBackUrl,
  set_coven_helm: setCovenHelmBackUrl,
  set_coven_chest: setCovenChestBackUrl,
  set_stormweaver_helm: setStormweaverHelmBackUrl,
  set_stormweaver_chest: setStormweaverChestBackUrl,
});

const GEAR_SPRITE_META = Object.freeze({
  dagger_crimson: { gx: 0.20, gy: 0.80, scale: 0.92, mirrorBladeWhenBaseFlip: true },
  dagger_venom: { gx: 0.20, gy: 0.80, scale: 0.92, mirrorBladeWhenBaseFlip: true },
  sword_broadsword: { gx: 0.22, gy: 0.78, scale: 1.00, mirrorBladeWhenBaseFlip: true },
  axe_handaxe: { gx: 0.24, gy: 0.78, scale: 0.98, mirrorBladeWhenBaseFlip: true },
  bow_longbow: { gx: 0.56, gy: 0.56, scale: 1.00, isBow: true, bowBaseRot: -0.74, facing: 'right' },
  wand_oakwood: { gx: 0.20, gy: 0.80, scale: 0.88, mirrorBladeWhenBaseFlip: true },
  staff_eldritch: { gx: 0.35, gy: 0.65, scale: 1.08, mirrorBladeWhenBaseFlip: true },
  mace_sunmace: { gx: 0.20, gy: 0.80, scale: 0.96, mirrorBladeWhenBaseFlip: true },
  spear_templar: { gx: 0.34, gy: 0.66, scale: 1.12, mirrorBladeWhenBaseFlip: true },
  shield_buckler: { gx: 0.50, gy: 0.50, scale: 0.92, isShield: true, isUpright: true, facing: 'left', backFacing: 'right' },
  shield_aegis: { gx: 0.50, gy: 0.50, scale: 0.96, isShield: true, isUpright: true, facing: 'left', backFacing: 'left' },
  quiver_emerald: { gx: 0.52, gy: 0.48, scale: 0.84, isBack: true, isUpright: true, facing: 'right' },
  focus_orb: { gx: 0.50, gy: 0.50, scale: 0.74, isFloating: true, isUpright: true },
  grimoire_tome: { gx: 0.50, gy: 0.52, scale: 0.76, isUpright: true, facing: 'right' },
  relic_holy: { gx: 0.50, gy: 0.62, scale: 0.76, isUpright: true },
  helm_iron: { gx: 0.48, gy: 0.54, scale: 1.02, isHelm: true, useTrimBounds: true, headMask: 'crown', facing: 'left', backFacing: 'left' },
  helm_beret: { gx: 0.45, gy: 0.90, scale: 0.92, isHelm: true, useTrimBounds: true, headMask: 'crown', facing: 'right', backFacing: 'left' },
  helm_crown: { gx: 0.50, gy: 0.94, scale: 0.78, isHelm: true, useTrimBounds: true, headMask: 'brow', facing: 'right' },
  helm_bone: { gx: 0.50, gy: 0.60, scale: 0.96, isHelm: true, useTrimBounds: true, headMask: 'crown', facing: 'right', backFacing: 'left' },
  chest_plate: { gx: 0.50, gy: 0.46, scale: 0.88, isChest: true, facing: 'right' },
  chest_mantle: { gx: 0.50, gy: 0.46, scale: 0.88, isChest: true, facing: 'right' },
  chest_robe: { gx: 0.50, gy: 0.46, scale: 0.88, isChest: true, facing: 'right' },
  chest_shadow: { gx: 0.50, gy: 0.46, scale: 0.88, isChest: true, facing: 'right' },
  amulet_pendant: { gx: 0.50, gy: 0.30, scale: 0.62, isAmulet: true },
  // Bespoke 64x64 Weapons (calibrated to match 55x56 / 54x53 reference weapons)
  wpn_holy_scepter: { gx: 0.20, gy: 0.80, scale: 0.88, mirrorBladeWhenBaseFlip: true, noTint: true },
  wpn_tempered_broadsword: { gx: 0.22, gy: 0.78, scale: 0.90, mirrorBladeWhenBaseFlip: true, noTint: true },
  // Bespoke 64x64 Amulets (calibrated to match 22x28 @ 0.62 reference pendant)
  amulet_sapphire: { gx: 0.50, gy: 0.30, scale: 0.31, isAmulet: true, noTint: true },
  amulet_soulstone: { gx: 0.50, gy: 0.30, scale: 0.31, isAmulet: true, noTint: true },
  mythic_signet_plagueward: { gx: 0.50, gy: 0.30, scale: 0.31, isAmulet: true, noTint: true },
  mythic_reaper_executioner: { gx: 0.50, gy: 0.30, scale: 0.31, isAmulet: true, noTint: true },
  mythic_chronoweave_pendant: { gx: 0.50, gy: 0.30, scale: 0.31, isAmulet: true, noTint: true },
  set_astral_amulet: { gx: 0.50, gy: 0.30, scale: 0.31, isAmulet: true, noTint: true },
  // Bespoke 64x64 Helmets (crowns/circlets seated flush at brow; full helms/hoods centered)
  mythic_crown_frostward: { gx: 0.50, gy: 0.94, scale: 0.54, isHelm: true, useTrimBounds: true, headMask: 'brow', facing: 'right', noTint: true },
  mythic_stormcaller_crest: { gx: 0.50, gy: 0.58, scale: 0.62, isHelm: true, useTrimBounds: true, headMask: 'crown', facing: 'right', noTint: true },
  set_astral_helm: { gx: 0.50, gy: 0.94, scale: 0.54, isHelm: true, useTrimBounds: true, headMask: 'brow', facing: 'right', noTint: true },
  set_ossuary_helm: { gx: 0.50, gy: 0.92, scale: 0.54, isHelm: true, useTrimBounds: true, headMask: 'brow', facing: 'right', noTint: true },
  set_marrow_helm: { gx: 0.50, gy: 0.52, scale: 0.64, isHelm: true, useTrimBounds: true, headMask: 'full', facing: 'right', noTint: true },
  set_titan_helm: { gx: 0.50, gy: 0.54, scale: 0.64, isHelm: true, useTrimBounds: true, headMask: 'full', facing: 'left', backFacing: 'left', noTint: true },
  set_bloodreaver_helm: { gx: 0.50, gy: 0.56, scale: 0.62, isHelm: true, useTrimBounds: true, headMask: 'crown', facing: 'right', noTint: true },
  set_alphas_helm: { gx: 0.50, gy: 0.54, scale: 0.62, isHelm: true, useTrimBounds: true, headMask: 'crown', facing: 'right', noTint: true },
  set_tempest_helm: { gx: 0.50, gy: 0.54, scale: 0.62, isHelm: true, useTrimBounds: true, headMask: 'crown', facing: 'right', noTint: true },
  set_coven_helm: { gx: 0.50, gy: 0.86, scale: 0.68, isHelm: true, useTrimBounds: true, headMask: 'crown', facing: 'left', backFacing: 'left', noTint: true },
  set_stormweaver_helm: { gx: 0.50, gy: 0.94, scale: 0.54, isHelm: true, useTrimBounds: true, headMask: 'brow', facing: 'right', noTint: true },
  // Bespoke 64x64 Chests (tailor-fitted to each hero's collar-to-waist paper-doll box)
  mythic_aegis_undying: { gx: 0.50, gy: 0.47, scale: 0.74, isChest: true, facing: 'right', noTint: true },
  mythic_cinderheart_cuirass: { gx: 0.50, gy: 0.47, scale: 0.74, isChest: true, facing: 'right', noTint: true },
  set_astral_chest: { gx: 0.50, gy: 0.47, scale: 0.74, isChest: true, facing: 'right', noTint: true },
  set_ossuary_chest: { gx: 0.50, gy: 0.47, scale: 0.76, isChest: true, facing: 'right', noTint: true },
  set_marrow_chest: { gx: 0.50, gy: 0.47, scale: 0.74, isChest: true, facing: 'right', noTint: true },
  set_titan_chest: { gx: 0.50, gy: 0.47, scale: 0.74, isChest: true, facing: 'right', noTint: true },
  set_bloodreaver_chest: { gx: 0.50, gy: 0.47, scale: 0.74, isChest: true, facing: 'right', noTint: true },
  set_alphas_chest: { gx: 0.50, gy: 0.47, scale: 0.74, isChest: true, facing: 'right', noTint: true },
  set_tempest_chest: { gx: 0.50, gy: 0.47, scale: 0.74, isChest: true, facing: 'right', noTint: true },
  set_coven_chest: { gx: 0.50, gy: 0.47, scale: 0.74, isChest: true, hasOpenNeck: true, facing: 'right', noTint: true },
  set_stormweaver_chest: { gx: 0.50, gy: 0.47, scale: 0.74, isChest: true, facing: 'right', noTint: true },
  // 35 Bespoke 64x64 Unique, Mythic & Class Set Weapons
  ...CUSTOM_WEAPON_META,
});

const HERO_MYTHIC_SPRITE_MAP = Object.freeze({
  'aegis_bubble:Chest': 'mythic_aegis_undying',
  'frostward:Helmet': 'mythic_crown_frostward',
  'plagueward:Amulet': 'mythic_signet_plagueward',
  'emberward:Chest': 'mythic_cinderheart_cuirass',
  'storm_crit_arc:Helmet': 'mythic_stormcaller_crest',
  'culling_strike:Amulet': 'mythic_reaper_executioner',
  'kill_cd_shave:Amulet': 'mythic_chronoweave_pendant',
});

const HERO_SET_SPRITE_MAP = Object.freeze({
  'astral_conduit:Helmet': 'set_astral_helm',
  'astral_conduit:Chest': 'set_astral_chest',
  'astral_conduit:Amulet': 'set_astral_amulet',
  'ossuary_sovereign:Helmet': 'set_ossuary_helm',
  'ossuary_sovereign:Chest': 'set_ossuary_chest',
  'marrow_harvester:Helmet': 'set_marrow_helm',
  'marrow_harvester:Chest': 'set_marrow_chest',
  'bulwark_of_the_titan:Helmet': 'set_titan_helm',
  'bulwark_of_the_titan:Chest': 'set_titan_chest',
  'bloodreavers_fury:Helmet': 'set_bloodreaver_helm',
  'bloodreavers_fury:Chest': 'set_bloodreaver_chest',
  'alphas_kin:Helmet': 'set_alphas_helm',
  'alphas_kin:Chest': 'set_alphas_chest',
  'tempest_quiver:Helmet': 'set_tempest_helm',
  'tempest_quiver:Chest': 'set_tempest_chest',
  'coven_of_ruin:Helmet': 'set_coven_helm',
  'coven_of_ruin:Chest': 'set_coven_chest',
  'stormweavers_regalia:Helmet': 'set_stormweaver_helm',
  'stormweavers_regalia:Chest': 'set_stormweaver_chest',
});

const GEAR_VARIANT_TINTS = Object.freeze({
  pyro: 'rgba(249, 115, 22, 0.28)',
  cryo: 'rgba(56, 189, 248, 0.28)',
  venom: 'rgba(34, 197, 94, 0.26)',
  arcane: 'rgba(168, 85, 247, 0.28)',
  holy: 'rgba(250, 204, 21, 0.26)',
  rare: 'rgba(245, 197, 66, 0.16)',
  magic: 'rgba(76, 194, 255, 0.14)',
  scanned: 'rgba(192, 132, 252, 0.20)',
});

function resolveEquippedGearSpriteKey(item, slot, classId) {
  // 0. Bespoke Unique, Mythic, and Class Set weapon art keys
  if (item?.artKey && hasCustomWeaponArt(item.artKey)) {
    return item.artKey;
  }

  const subtype = item?.subtype || '';
  const spriteKey = item?.spriteKey || '';
  const catId = item?.catalogId || item?.id || '';
  const name = (item?.name || '').toLowerCase();

  // 1. Bespoke Mythic hero-body art
  const mythicId = item?.mythicEffect?.id;
  if (mythicId) {
    const mKey = HERO_MYTHIC_SPRITE_MAP[`${mythicId}:${slot}`];
    if (mKey) return mKey;
  }

  // 2. Bespoke Class Set hero-body art
  if (item?.setId) {
    const sKey = HERO_SET_SPRITE_MAP[`${item.setId}:${slot}`];
    if (sKey) return sKey;
  }

  if (slot === 'Helmet') {
    if (spriteKey === 'gear_beret' || name.includes('beret') || name.includes('feather')) return 'helm_beret';
    if (spriteKey === 'gear_crown' || name.includes('crown') || name.includes('wizard') || name.includes('circlet')) return 'helm_crown';
    if (name.includes('bone') || name.includes('diadem') || name.includes('skull') || name.includes('necro')) return 'helm_bone';
    return 'helm_iron';
  }
  if (slot === 'Chest') {
    if (name.includes('mantle') || name.includes('forest') || name.includes('leather') || name.includes('ranger')) return 'chest_mantle';
    if (spriteKey === 'gear_robe' || name.includes('robe') || name.includes('silk') || name.includes('arcane') || name.includes('vestment')) return 'chest_robe';
    if (name.includes('shadow') || name.includes('night') || name.includes('assassin') || name.includes('stalker')) return 'chest_shadow';
    return 'chest_plate';
  }
  if (slot === 'Amulet') {
    if (catId === 'cat-amulet-sapphire' || name.includes('sapphire')) return 'amulet_sapphire';
    if (catId === 'cat-amulet-soul' || name.includes('soulstone')) return 'amulet_soulstone';
    return 'amulet_pendant';
  }
  if (slot === 'MainHand') {
    if (subtype === 'Bow' || spriteKey === 'gear_bow' || name.includes('bow')) return 'bow_longbow';
    if (subtype === 'Staff' || spriteKey === 'gear_staff' || name.includes('staff')) return 'staff_eldritch';
    if (subtype === 'Wand' || spriteKey === 'gear_wand' || name.includes('wand')) return 'wand_oakwood';
    if (subtype === 'Scepter' || name.includes('scepter')) return 'wpn_holy_scepter';
    if (subtype === 'Mace' || spriteKey === 'gear_mace' || name.includes('mace')) return 'mace_sunmace';
    if (subtype === 'Spear' || spriteKey === 'gear_spear' || name.includes('spear') || name.includes('lance')) return 'spear_templar';
    if (subtype === '1H Axe' || spriteKey === 'gear_axe' || name.includes('axe') || name.includes('hatchet')) return 'axe_handaxe';
    if (subtype === 'Dagger' || spriteKey === 'gear_dagger' || name.includes('dagger') || name.includes('katar') || name.includes('fang')) return 'dagger_crimson';
    if (subtype === '1H Sword' || spriteKey === 'relic_blade' || name.includes('sword') || name.includes('blade')) {
      if (catId.startsWith('merch-mh-sword') || name.includes('tempered broadsword')) return 'wpn_tempered_broadsword';
      return 'sword_broadsword';
    }
    if (classId === 'ranger') return 'bow_longbow';
    if (classId === 'witch') return 'staff_eldritch';
    if (classId === 'necromancer') return 'wand_oakwood';
    if (classId === 'cleric') return 'mace_sunmace';
    if (classId === 'paladin') return 'spear_templar';
    if (classId === 'assassin') return 'dagger_crimson';
    return 'sword_broadsword';
  }
  if (slot === 'OffHand') {
    if (subtype === 'Quiver' || spriteKey === 'gear_quiver' || name.includes('quiver')) return 'quiver_emerald';
    if (subtype === 'Focus' || spriteKey === 'relic_orb' || name.includes('focus') || name.includes('orb')) return 'focus_orb';
    if (subtype === 'Grimoire' || spriteKey === 'gear_grimoire' || name.includes('grimoire') || name.includes('tome')) return 'grimoire_tome';
    if (subtype === 'Relic' || spriteKey === 'relic_vial' || name.includes('relic') || name.includes('chalice')) return 'relic_holy';
    if (subtype === 'Aegis' || name.includes('aegis') || name.includes('kite') || name.includes('valkyrie')) return 'shield_aegis';
    if (subtype === 'Shield' || spriteKey === 'gear_shield' || name.includes('shield') || name.includes('buckler')) return 'shield_buckler';
    if (subtype === 'Scepter' || name.includes('scepter')) return 'wpn_holy_scepter';
    if (subtype === '1H Axe' || spriteKey === 'gear_axe') return 'axe_handaxe';
    if (subtype === '1H Sword' || spriteKey === 'relic_blade') {
      if (catId.startsWith('merch-mh-sword') || name.includes('tempered broadsword')) return 'wpn_tempered_broadsword';
      return 'sword_broadsword';
    }
    if (subtype === 'Dagger' || spriteKey === 'gear_dagger') return 'dagger_venom';
    if (classId === 'ranger') return 'quiver_emerald';
    if (classId === 'witch') return 'focus_orb';
    if (classId === 'necromancer') return 'grimoire_tome';
    if (classId === 'cleric') return 'relic_holy';
    if (classId === 'paladin') return 'shield_aegis';
    if (classId === 'assassin') return 'dagger_venom';
    return 'shield_buckler';
  }
  return null;
}

function getTintedGearCanvas(entry, item) {
  if (!entry || !item || typeof document === 'undefined') return null;
  let tintKey =
    item.variant && item.variant !== 'base' && GEAR_VARIANT_TINTS[item.variant]
      ? item.variant
      : null;
  if (!tintKey && item.tags) {
    const tagStr = String(item.tags).toLowerCase();
    if (tagStr.includes('poison') || tagStr.includes('venom')) tintKey = 'venom';
    else if (tagStr.includes('holy')) tintKey = 'holy';
  }
  if (!tintKey && item.rarity && GEAR_VARIANT_TINTS[item.rarity]) {
    tintKey = item.rarity;
  }
  if (!tintKey) return null;
  if (!entry.tintedCanvases) entry.tintedCanvases = new Map();
  let cached = entry.tintedCanvases.get(tintKey);
  if (cached) return cached;

  const img = entry.img;
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  if (!w || !h) return null;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const tctx = c.getContext('2d');
  if (!tctx) return null;
  tctx.imageSmoothingEnabled = false;
  tctx.drawImage(img, 0, 0);
  tctx.globalCompositeOperation = 'source-atop';
  tctx.fillStyle = GEAR_VARIANT_TINTS[tintKey];
  tctx.fillRect(0, 0, w, h);
  entry.tintedCanvases.set(tintKey, c);
  return c;
}

const weaponSpriteCache = new Map();

function getLoadedWeaponSprite(key) {
  if (!key) return null;
  if (hasCustomWeaponArt(key)) {
    let entry = weaponSpriteCache.get(key);
    if (!entry) {
      const canvas = getCustomWeaponCanvas(key);
      if (!canvas) return null;
      entry = {
        img: canvas,
        loaded: true,
        failed: false,
        flashCanvas: buildWhiteFlashCanvas(canvas),
        tintedCanvases: new Map(),
      };
      weaponSpriteCache.set(key, entry);
    }
    return entry.loaded && !entry.failed ? entry : null;
  }
  if (typeof Image === 'undefined') return null;
  const url = WEAPON_SPRITE_URLS[key];
  if (!url) return null;
  let entry = weaponSpriteCache.get(key);
  if (!entry) {
    const img = new Image();
    entry = { img, loaded: false, failed: false, flashCanvas: null, tintedCanvases: new Map() };
    weaponSpriteCache.set(key, entry);
    img.onload = () => {
      entry.loaded = true;
      entry.flashCanvas = buildWhiteFlashCanvas(img);
      bumpAssetVersion('hero');
    };
    img.onerror = () => {
      entry.failed = true;
    };
    img.src = url;
  }
  return entry.loaded && !entry.failed && (entry.img.naturalWidth || entry.img.width) > 0 ? entry : null;
}

const backGearSpriteCache = new Map();

function getLoadedBackGearSprite(key) {
  if (!key || typeof Image === 'undefined') return null;
  const url = BACK_GEAR_SPRITE_URLS[key];
  if (!url) return null;
  let entry = backGearSpriteCache.get(key);
  if (!entry) {
    const img = new Image();
    entry = { img, loaded: false, failed: false, flashCanvas: null, tintedCanvases: new Map() };
    backGearSpriteCache.set(key, entry);
    img.onload = () => {
      entry.loaded = true;
      entry.flashCanvas = buildWhiteFlashCanvas(img);
      bumpAssetVersion('hero');
    };
    img.onerror = () => {
      entry.failed = true;
    };
    img.src = url;
  }
  return entry.loaded && !entry.failed && (entry.img.naturalWidth || entry.img.width) > 0 ? entry : null;
}

const HERO_REF_SPECS = {
  warrior: {
    footFracX: 0.5,
    baseFlip: true,
    frames: 6,
    bodyHeightFrac: 0.875,
    shadowWidthFrac: 0.35,
    chestScale: 0.96,
    headMaskBox: { frontRx: 13, backRx: 15, topY: -16, botY: 9, crownCutY: -3 },
    bodyClip: { neckOff: -25, waistOff: 26, shoulderW: 48, clipRx: 15, headCutOff: 14 },
    archetype: 'melee',
    vfx: { outline: '#090a10', deep: '#c2410c', mid: '#f97316', bright: '#fde047' },
    handAnchors: [
      // 0: idle
      { main: { fx: 0.29, fy: 0.49, rot: -1.35 }, off: { fx: 0.68, fy: 0.56, rot: 0, behind: false } },
      // 1: walk_a
      { main: { fx: 0.27, fy: 0.49, rot: -1.25 }, off: { fx: 0.71, fy: 0.54, rot: 0, behind: false } },
      // 2: walk_b
      { main: { fx: 0.31, fy: 0.45, rot: -1.10 }, off: { fx: 0.66, fy: 0.49, rot: 0, behind: false } },
      // 3: windup
      { main: { fx: 0.29, fy: 0.23, rot: -0.35 }, off: { fx: 0.65, fy: 0.45, rot: 0, behind: false } },
      // 4: action
      { main: { fx: 0.14, fy: 0.57, rot: -2.25 }, off: { fx: 0.77, fy: 0.37, rot: 0, behind: false } },
      // 5: hit
      { main: { fx: 0.26, fy: 0.35, rot: -1.15 }, off: { fx: 0.55, fy: 0.45, rot: 0, behind: false } },
    ],
    headAnchors: [
      { fx: 0.480, fy: 0.148, rot: 0 },
      { fx: 0.485, fy: 0.148, rot: 0 },
      { fx: 0.465, fy: 0.148, rot: 0 },
      { fx: 0.485, fy: 0.155, rot: 0 },
      { fx: 0.355, fy: 0.175, rot: -0.10 },
      { fx: 0.595, fy: 0.150, rot: 0.08 },
    ],
    torsoAnchors: [
      { fx: 0.485, fy: 0.385, rot: 0 },
      { fx: 0.485, fy: 0.385, rot: 0 },
      { fx: 0.470, fy: 0.385, rot: 0 },
      { fx: 0.490, fy: 0.390, rot: 0 },
      { fx: 0.465, fy: 0.395, rot: -0.25 },
      { fx: 0.540, fy: 0.390, rot: 0.10 },
    ],
    amuletAnchors: [
      { fx: 0.475, fy: 0.255, rot: 0 },
      { fx: 0.475, fy: 0.255, rot: 0 },
      { fx: 0.462, fy: 0.255, rot: 0 },
      { fx: 0.485, fy: 0.260, rot: 0 },
      { fx: 0.410, fy: 0.280, rot: -0.16 },
      { fx: 0.560, fy: 0.260, rot: 0.08 },
    ],
  },
  paladin: {
    footFracX: 0.5,
    baseFlip: false,
    frames: 6,
    bodyHeightFrac: 0.875,
    shadowWidthFrac: 0.35,
    chestScale: 1.02,
    headMaskBox: { frontRx: 11, backRx: 14, topY: -16, botY: 9, crownCutY: -3 },
    bodyClip: { neckOff: -26, waistOff: 27, shoulderW: 50, clipRx: 15, headCutOff: 14 },
    archetype: 'melee',
    vfx: { outline: '#090a10', deep: '#b45309', mid: '#facc15', bright: '#fef9c3' },
    handAnchors: [
      // 0: idle
      { main: { fx: 0.725, fy: 0.540, rot: 0.10 }, off: { fx: 0.375, fy: 0.545, rot: 0, behind: false } },
      // 1: walk_a
      { main: { fx: 0.720, fy: 0.500, rot: 0.12 }, off: { fx: 0.345, fy: 0.535, rot: 0, behind: false } },
      // 2: walk_b
      { main: { fx: 0.720, fy: 0.490, rot: 0.12 }, off: { fx: 0.360, fy: 0.520, rot: 0, behind: false } },
      // 3: windup
      { main: { fx: 0.680, fy: 0.215, rot: -0.55 }, off: { fx: 0.410, fy: 0.395, rot: 0, behind: false } },
      // 4: action
      { main: { fx: 0.870, fy: 0.500, rot: 0.76 }, off: { fx: 0.420, fy: 0.395, rot: 0, behind: false } },
      // 5: hit
      { main: { fx: 0.790, fy: 0.360, rot: -0.25 }, off: { fx: 0.580, fy: 0.390, rot: 0, behind: false } },
    ],
    headAnchors: [
      { fx: 0.520, fy: 0.168, rot: 0 },
      { fx: 0.520, fy: 0.168, rot: 0 },
      { fx: 0.520, fy: 0.168, rot: 0 },
      { fx: 0.540, fy: 0.180, rot: 0 },
      { fx: 0.715, fy: 0.205, rot: 0.12 },
      { fx: 0.620, fy: 0.170, rot: -0.05 },
    ],
    torsoAnchors: [
      { fx: 0.505, fy: 0.405, rot: 0 },
      { fx: 0.505, fy: 0.405, rot: 0 },
      { fx: 0.505, fy: 0.405, rot: 0 },
      { fx: 0.525, fy: 0.415, rot: 0 },
      { fx: 0.615, fy: 0.430, rot: 0.22 },
      { fx: 0.570, fy: 0.410, rot: -0.06 },
    ],
    amuletAnchors: [
      { fx: 0.515, fy: 0.280, rot: 0 },
      { fx: 0.515, fy: 0.280, rot: 0 },
      { fx: 0.515, fy: 0.280, rot: 0 },
      { fx: 0.535, fy: 0.285, rot: 0 },
      { fx: 0.655, fy: 0.305, rot: 0.16 },
      { fx: 0.595, fy: 0.280, rot: -0.05 },
    ],
  },
  cleric: {
    footFracX: 0.5,
    baseFlip: false,
    frames: 6,
    bodyHeightFrac: 0.875,
    shadowWidthFrac: 0.33,
    chestScale: 0.86,
    headMaskBox: { frontRx: 10, backRx: 17, topY: -20, botY: 9, crownCutY: -4 },
    bodyClip: { neckOff: -25, waistOff: 27, shoulderW: 44, clipRx: 14, headCutOff: 14 },
    archetype: 'caster',
    vfx: { outline: '#090a10', deep: '#d97706', mid: '#fde047', bright: '#ffffff' },
    handAnchors: [
      // 0: idle
      { main: { fx: 0.670, fy: 0.540, rot: 0.22 }, off: { fx: 0.365, fy: 0.480, rot: 0, behind: false } },
      // 1: walk_a
      { main: { fx: 0.690, fy: 0.560, rot: 0.26 }, off: { fx: 0.335, fy: 0.555, rot: 0, behind: false } },
      // 2: walk_b
      { main: { fx: 0.690, fy: 0.550, rot: 0.26 }, off: { fx: 0.340, fy: 0.550, rot: 0, behind: false } },
      // 3: windup
      { main: { fx: 0.640, fy: 0.210, rot: -0.45 }, off: { fx: 0.365, fy: 0.460, rot: 0, behind: false } },
      // 4: action
      { main: { fx: 0.835, fy: 0.400, rot: 0.40 }, off: { fx: 0.425, fy: 0.460, rot: 0, behind: false } },
      // 5: hit
      { main: { fx: 0.660, fy: 0.310, rot: -0.30 }, off: { fx: 0.570, fy: 0.440, rot: 0, behind: false } },
    ],
    headAnchors: [
      { fx: 0.485, fy: 0.190, rot: 0 },
      { fx: 0.510, fy: 0.190, rot: 0 },
      { fx: 0.510, fy: 0.190, rot: 0 },
      { fx: 0.500, fy: 0.205, rot: 0 },
      { fx: 0.555, fy: 0.205, rot: 0.08 },
      { fx: 0.390, fy: 0.210, rot: -0.14 },
    ],
    torsoAnchors: [
      { fx: 0.485, fy: 0.420, rot: 0 },
      { fx: 0.490, fy: 0.425, rot: 0 },
      { fx: 0.490, fy: 0.425, rot: 0 },
      { fx: 0.490, fy: 0.435, rot: 0 },
      { fx: 0.515, fy: 0.435, rot: 0.10 },
      { fx: 0.480, fy: 0.440, rot: -0.12 },
    ],
    amuletAnchors: [
      { fx: 0.490, fy: 0.305, rot: 0 },
      { fx: 0.500, fy: 0.308, rot: 0 },
      { fx: 0.500, fy: 0.308, rot: 0 },
      { fx: 0.495, fy: 0.318, rot: 0 },
      { fx: 0.535, fy: 0.318, rot: 0.08 },
      { fx: 0.445, fy: 0.320, rot: -0.10 },
    ],
  },
  witch: {
    footFracX: 0.5,
    baseFlip: false,
    frames: 6,
    bodyHeightFrac: 0.875,
    shadowWidthFrac: 0.34,
    chestScale: 0.86,
    headMaskBox: { frontRx: 18, backRx: 27, topY: -21, botY: 11, crownCutY: -4 },
    bodyClip: { neckOff: -24, waistOff: 28, shoulderW: 44, clipRx: 14, headCutOff: 15 },
    archetype: 'caster',
    vfx: { outline: '#090a10', deep: '#6b21a8', mid: '#c084fc', bright: '#f5d0fe' },
    handAnchors: [
      // 0: idle
      { main: { fx: 0.720, fy: 0.450, rot: 0.16 }, off: { fx: 0.370, fy: 0.440, rot: 0, behind: false } },
      // 1: walk_a
      { main: { fx: 0.700, fy: 0.545, rot: 0.24 }, off: { fx: 0.335, fy: 0.505, rot: 0, behind: false } },
      // 2: walk_b
      { main: { fx: 0.710, fy: 0.530, rot: 0.24 }, off: { fx: 0.340, fy: 0.500, rot: 0, behind: false } },
      // 3: windup
      { main: { fx: 0.710, fy: 0.430, rot: -0.25 }, off: { fx: 0.370, fy: 0.425, rot: 0, behind: false } },
      // 4: action
      { main: { fx: 0.850, fy: 0.420, rot: 0.58 }, off: { fx: 0.415, fy: 0.485, rot: 0, behind: false } },
      // 5: hit
      { main: { fx: 0.760, fy: 0.450, rot: 0.10 }, off: { fx: 0.600, fy: 0.400, rot: 0, behind: false } },
    ],
    headAnchors: [
      { fx: 0.530, fy: 0.195, rot: 0 },
      { fx: 0.520, fy: 0.195, rot: 0 },
      { fx: 0.520, fy: 0.195, rot: 0 },
      { fx: 0.530, fy: 0.195, rot: 0 },
      { fx: 0.575, fy: 0.262, rot: 0.10 },
      { fx: 0.385, fy: 0.205, rot: -0.14 },
    ],
    torsoAnchors: [
      { fx: 0.530, fy: 0.425, rot: 0 },
      { fx: 0.515, fy: 0.430, rot: 0 },
      { fx: 0.515, fy: 0.430, rot: 0 },
      { fx: 0.530, fy: 0.435, rot: 0 },
      { fx: 0.550, fy: 0.465, rot: 0.12 },
      { fx: 0.460, fy: 0.430, rot: -0.14 },
    ],
    amuletAnchors: [
      { fx: 0.530, fy: 0.310, rot: 0 },
      { fx: 0.520, fy: 0.310, rot: 0 },
      { fx: 0.520, fy: 0.310, rot: 0 },
      { fx: 0.530, fy: 0.310, rot: 0 },
      { fx: 0.560, fy: 0.345, rot: 0.10 },
      { fx: 0.430, fy: 0.310, rot: -0.12 },
    ],
  },
  ranger: {
    footFracX: 0.5,
    baseFlip: false,
    frames: 6,
    bodyHeightFrac: 0.875,
    shadowWidthFrac: 0.35,
    chestScale: 0.88,
    headMaskBox: { frontRx: 16, backRx: 22, topY: -21, botY: 8, crownCutY: -4 },
    bodyClip: { neckOff: -26, waistOff: 26, shoulderW: 46, clipRx: 14, headCutOff: 13 },
    archetype: 'ranged',
    vfx: { outline: '#090a10', deep: '#15803d', mid: '#4ade80', bright: '#bef264' },
    handAnchors: [
      // 0: idle (bow held upright in lead hand)
      { main: { fx: 0.730, fy: 0.540, rot: -0.74 }, off: { fx: 0.380, fy: 0.530, rot: 0, behind: true } },
      // 1: walk_a
      { main: { fx: 0.720, fy: 0.540, rot: -0.74 }, off: { fx: 0.340, fy: 0.560, rot: 0, behind: true } },
      // 2: walk_b
      { main: { fx: 0.720, fy: 0.540, rot: -0.74 }, off: { fx: 0.340, fy: 0.550, rot: 0, behind: true } },
      // 3: windup (bow drawn forward!)
      { main: { fx: 0.845, fy: 0.410, rot: -0.78 }, off: { fx: 0.420, fy: 0.390, rot: 0, behind: true } },
      // 4: action (bow release!)
      { main: { fx: 0.875, fy: 0.410, rot: -0.76 }, off: { fx: 0.375, fy: 0.390, rot: 0, behind: true } },
      // 5: hit
      { main: { fx: 0.840, fy: 0.370, rot: -0.55 }, off: { fx: 0.640, fy: 0.430, rot: 0, behind: true } },
    ],
    headAnchors: [
      { fx: 0.580, fy: 0.212, rot: 0 },
      { fx: 0.562, fy: 0.212, rot: 0 },
      { fx: 0.562, fy: 0.212, rot: 0 },
      { fx: 0.576, fy: 0.215, rot: 0 },
      { fx: 0.576, fy: 0.215, rot: 0 },
      { fx: 0.495, fy: 0.215, rot: -0.08 },
    ],
    torsoAnchors: [
      { fx: 0.530, fy: 0.440, rot: 0 },
      { fx: 0.515, fy: 0.440, rot: 0 },
      { fx: 0.515, fy: 0.440, rot: 0 },
      { fx: 0.540, fy: 0.440, rot: 0 },
      { fx: 0.540, fy: 0.440, rot: 0 },
      { fx: 0.495, fy: 0.440, rot: -0.08 },
    ],
    amuletAnchors: [
      { fx: 0.535, fy: 0.315, rot: 0 },
      { fx: 0.525, fy: 0.315, rot: 0 },
      { fx: 0.525, fy: 0.315, rot: 0 },
      { fx: 0.545, fy: 0.320, rot: 0 },
      { fx: 0.545, fy: 0.320, rot: 0 },
      { fx: 0.550, fy: 0.320, rot: -0.08 },
    ],
    backAnchors: [
      { fx: 0.405, fy: 0.370, rot: -0.15 },
      { fx: 0.395, fy: 0.370, rot: -0.15 },
      { fx: 0.395, fy: 0.370, rot: -0.15 },
      { fx: 0.425, fy: 0.380, rot: -0.15 },
      { fx: 0.425, fy: 0.380, rot: -0.15 },
      { fx: 0.430, fy: 0.390, rot: -0.20 },
    ],
  },
  assassin: {
    footFracX: 0.5,
    baseFlip: true,
    frames: 6,
    bodyHeightFrac: 0.875,
    shadowWidthFrac: 0.35,
    chestScale: 0.88,
    headMaskBox: { frontRx: 13, backRx: 20, topY: -16, botY: 9, crownCutY: -3 },
    bodyClip: { neckOff: -23, waistOff: 28, shoulderW: 46, clipRx: 14, headCutOff: 14 },
    archetype: 'melee',
    vfx: { outline: '#090a10', deep: '#9d174d', mid: '#e879f9', bright: '#84cc16' },
    handAnchors: [
      // 0: idle
      { main: { fx: 0.278, fy: 0.457, rot: -1.45 }, off: { fx: 0.664, fy: 0.536, rot: 1.75 } },
      // 1: walk_a
      { main: { fx: 0.297, fy: 0.503, rot: -1.35 }, off: { fx: 0.660, fy: 0.554, rot: 1.75 } },
      // 2: walk_b
      { main: { fx: 0.297, fy: 0.503, rot: -1.35 }, off: { fx: 0.660, fy: 0.554, rot: 1.75 } },
      // 3: windup
      { main: { fx: 0.230, fy: 0.300, rot: -0.50 }, off: { fx: 0.702, fy: 0.536, rot: 1.80 } },
      // 4: action
      { main: { fx: 0.267, fy: 0.296, rot: -2.20 }, off: { fx: 0.650, fy: 0.430, rot: 1.90 } },
      // 5: hit
      { main: { fx: 0.370, fy: 0.280, rot: -1.10 }, off: { fx: 0.330, fy: 0.410, rot: -1.90 } },
    ],
    headAnchors: [
      { fx: 0.475, fy: 0.166, rot: 0 },
      { fx: 0.475, fy: 0.166, rot: 0 },
      { fx: 0.475, fy: 0.166, rot: 0 },
      { fx: 0.465, fy: 0.166, rot: 0 },
      { fx: 0.475, fy: 0.166, rot: 0 },
      { fx: 0.565, fy: 0.166, rot: 0.08 },
    ],
    torsoAnchors: [
      { fx: 0.495, fy: 0.382, rot: 0 },
      { fx: 0.495, fy: 0.382, rot: 0 },
      { fx: 0.495, fy: 0.382, rot: 0 },
      { fx: 0.490, fy: 0.382, rot: 0 },
      { fx: 0.495, fy: 0.388, rot: -0.08 },
      { fx: 0.545, fy: 0.385, rot: 0.10 },
    ],
    amuletAnchors: [
      { fx: 0.485, fy: 0.262, rot: 0 },
      { fx: 0.485, fy: 0.262, rot: 0 },
      { fx: 0.485, fy: 0.262, rot: 0 },
      { fx: 0.480, fy: 0.262, rot: 0 },
      { fx: 0.485, fy: 0.265, rot: -0.06 },
      { fx: 0.555, fy: 0.262, rot: 0.08 },
    ],
  },
  necromancer: {
    footFracX: 0.5,
    baseFlip: false,
    frames: 6,
    bodyHeightFrac: 0.875,
    shadowWidthFrac: 0.33,
    chestScale: 0.86,
    headMaskBox: { frontRx: 14, backRx: 18, topY: -20, botY: 9, crownCutY: -4 },
    bodyClip: { neckOff: -27, waistOff: 26, shoulderW: 44, clipRx: 14, headCutOff: 14 },
    archetype: 'caster',
    vfx: { outline: '#090a10', deep: '#0f766e', mid: '#2dd4bf', bright: '#ccfbf1' },
    handAnchors: [
      // 0: idle
      { main: { fx: 0.700, fy: 0.560, rot: 0.22 }, off: { fx: 0.395, fy: 0.550, rot: 0, behind: false } },
      // 1: walk_a
      { main: { fx: 0.710, fy: 0.560, rot: 0.24 }, off: { fx: 0.390, fy: 0.550, rot: 0, behind: false } },
      // 2: walk_b
      { main: { fx: 0.720, fy: 0.550, rot: 0.24 }, off: { fx: 0.390, fy: 0.550, rot: 0, behind: false } },
      // 3: windup
      { main: { fx: 0.750, fy: 0.280, rot: -0.35 }, off: { fx: 0.365, fy: 0.295, rot: 0, behind: false } },
      // 4: action
      { main: { fx: 0.840, fy: 0.420, rot: 0.50 }, off: { fx: 0.440, fy: 0.445, rot: 0, behind: false } },
      // 5: hit
      { main: { fx: 0.780, fy: 0.330, rot: -0.15 }, off: { fx: 0.610, fy: 0.420, rot: 0, behind: false } },
    ],
    headAnchors: [
      { fx: 0.530, fy: 0.195, rot: 0 },
      { fx: 0.530, fy: 0.195, rot: 0 },
      { fx: 0.530, fy: 0.195, rot: 0 },
      { fx: 0.540, fy: 0.195, rot: 0 },
      { fx: 0.585, fy: 0.245, rot: 0.10 },
      { fx: 0.395, fy: 0.202, rot: -0.12 },
    ],
    torsoAnchors: [
      { fx: 0.515, fy: 0.440, rot: 0 },
      { fx: 0.515, fy: 0.440, rot: 0 },
      { fx: 0.515, fy: 0.440, rot: 0 },
      { fx: 0.530, fy: 0.438, rot: 0 },
      { fx: 0.545, fy: 0.460, rot: 0.14 },
      { fx: 0.465, fy: 0.440, rot: -0.12 },
    ],
    amuletAnchors: [
      { fx: 0.520, fy: 0.320, rot: 0 },
      { fx: 0.520, fy: 0.320, rot: 0 },
      { fx: 0.520, fy: 0.320, rot: 0 },
      { fx: 0.535, fy: 0.318, rot: 0 },
      { fx: 0.565, fy: 0.340, rot: 0.10 },
      { fx: 0.475, fy: 0.320, rot: -0.10 },
    ],
  },
};

const heroRefSpriteCache = new Map();
const heroBackRefSpriteCache = new Map();
const pendingHeroThumbDraws = new Map();
let heroRefWarmed = false;

/**
 * Registers or overrides a 1-frame base or 6-frame horizontal strip asset for a class.
 * Strip frame order follows HERO_STRIP_FRAMES: idle, walk_a, walk_b, windup, action, hit.
 */
export function registerHeroStripSprite(classId, url, specOverrides = {}) {
  const id = classId === 'hero' ? 'warrior' : classId;
  if (!id || !url) return;
  HERO_REF_SPRITE_URLS[id] = url;
  HERO_REF_SPECS[id] = {
    ...(HERO_REF_SPECS[id] || HERO_REF_SPECS.warrior),
    frames: 6,
    ...specOverrides,
  };
  heroRefSpriteCache.delete(id);
}

/**
 * Registers an optional dedicated 6-frame 3/4 Back strip asset for a class.
 */
export function registerHeroBackStripSprite(classId, url) {
  const id = classId === 'hero' ? 'warrior' : classId;
  if (!id || !url) return;
  HERO_BACK_REF_SPRITE_URLS[id] = url;
  heroBackRefSpriteCache.delete(id);
}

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

function buildHelmMaskedHeroCanvas(img, spec, mode) {
  if (typeof document === 'undefined' || !spec?.headAnchors?.length) return null;
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  if (!w || !h) return null;
  const frameCount = spec.frames && spec.frames > 1 ? spec.frames : 1;
  const frameW = Math.max(1, Math.floor(w / frameCount));
  const frameH = h;

  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const mctx = c.getContext('2d');
  if (!mctx) return null;
  mctx.imageSmoothingEnabled = false;
  mctx.drawImage(img, 0, 0);

  const box = spec.headMaskBox || { frontRx: 13, backRx: 18, topY: -18, botY: 9, crownCutY: -4 };
  // In raw sprite space, baseFlip=true classes face LEFT (back is +x), baseFlip=false face RIGHT (back is -x)
  const backDir = spec.baseFlip ? 1 : -1;
  const scaleY = frameH / 160;
  const scaleX = frameW / 160;

  mctx.save();
  mctx.globalCompositeOperation = 'destination-out';
  mctx.fillStyle = '#000000';

  for (let fi = 0; fi < frameCount; fi++) {
    const anchor = spec.headAnchors[fi];
    if (!anchor) continue;
    const ax = fi * frameW + anchor.fx * frameW;
    const ay = anchor.fy * frameH;
    const frontRx = box.frontRx * scaleX;
    const backRx = box.backRx * scaleX;
    const topY = box.topY * scaleY;
    const botY = box.botY * scaleY;
    const midY = (topY + botY) * 0.5;
    const halfH = Math.max(4, (botY - topY) * 0.5);

    if (mode === 'full') {
      // Asymmetric head-clearing ellipse stopping just above the collar neck base so full helms
      // never leave a transparent gap between chin/hood and chest armor collar.
      const fullBotY = (box.botY - 3) * scaleY;
      const fullMidY = (topY + fullBotY) * 0.5;
      const fullHalfH = Math.max(4, (fullBotY - topY) * 0.5);
      // Back half-ellipse
      mctx.beginPath();
      mctx.ellipse(
        ax,
        ay + fullMidY,
        backRx,
        fullHalfH,
        0,
        backDir > 0 ? -Math.PI * 0.5 : Math.PI * 0.5,
        backDir > 0 ? Math.PI * 0.5 : Math.PI * 1.5
      );
      mctx.closePath();
      mctx.fill();
      // Front half-ellipse
      mctx.beginPath();
      mctx.ellipse(
        ax,
        ay + fullMidY,
        frontRx,
        fullHalfH,
        0,
        backDir > 0 ? Math.PI * 0.5 : -Math.PI * 0.5,
        backDir > 0 ? Math.PI * 1.5 : Math.PI * 0.5
      );
      mctx.closePath();
      mctx.fill();
    } else if (mode === 'brow') {
      // Crowns & circlets: trim ONLY stray top hair spikes poking above the brow rim
      // while leaving face, eyes, ears, and lower back hair 100% intact.
      const browCutY = ((box.crownCutY ?? -4) - 2) * scaleY;
      const upperMidY = (topY + browCutY) * 0.5;
      const upperHalfH = Math.max(3, (browCutY - topY) * 0.5 + 1);
      mctx.beginPath();
      mctx.ellipse(
        ax,
        ay + upperMidY,
        backRx * 0.96,
        upperHalfH,
        0,
        backDir > 0 ? -Math.PI * 0.5 : Math.PI * 0.5,
        backDir > 0 ? Math.PI * 0.5 : Math.PI * 1.5
      );
      mctx.closePath();
      mctx.fill();
      mctx.beginPath();
      mctx.ellipse(
        ax,
        ay + upperMidY,
        frontRx * 0.92,
        upperHalfH,
        0,
        backDir > 0 ? Math.PI * 0.5 : -Math.PI * 0.5,
        backDir > 0 ? Math.PI * 1.5 : Math.PI * 0.5
      );
      mctx.closePath();
      mctx.fill();
    } else if (mode === 'crown') {
      // Open-chin helms & hats/berets: trim top hair spikes above brow AND back hair sticking out behind helm,
      // while keeping the face, eyes, and chin completely untouched.
      const crownCutY = (box.crownCutY ?? -4) * scaleY;
      // 1. Upper scalp / top hair above brow line
      const upperMidY = (topY + crownCutY) * 0.5;
      const upperHalfH = Math.max(3, (crownCutY - topY) * 0.5 + 1);
      mctx.beginPath();
      mctx.ellipse(
        ax,
        ay + upperMidY,
        backRx,
        upperHalfH,
        0,
        backDir > 0 ? -Math.PI * 0.5 : Math.PI * 0.5,
        backDir > 0 ? Math.PI * 0.5 : Math.PI * 1.5
      );
      mctx.closePath();
      mctx.fill();
      mctx.beginPath();
      mctx.ellipse(
        ax,
        ay + upperMidY,
        frontRx * 0.92,
        upperHalfH,
        0,
        backDir > 0 ? Math.PI * 0.5 : -Math.PI * 0.5,
        backDir > 0 ? Math.PI * 1.5 : Math.PI * 0.5
      );
      mctx.closePath();
      mctx.fill();

      // 2. Back hair flare behind the ear (leaves front face/chin intact)
      const backStartX = ax + backDir * (3.5 * scaleX);
      const backW = Math.max(4, (backRx - 2.5 * scaleX));
      mctx.beginPath();
      mctx.ellipse(
        backStartX + backDir * (backW * 0.42),
        ay + midY,
        backW * 0.65,
        halfH * 0.95,
        0,
        0,
        Math.PI * 2
      );
      mctx.fill();
    }
  }

  mctx.restore();
  return c;
}

function getHelmMaskedHeroCanvas(entry, spec, mode, useFlash) {
  if (!entry || !mode || mode === 'none') {
    return useFlash && entry?.flashCanvas ? entry.flashCanvas : entry?.img || null;
  }
  if (!entry.helmMaskedCanvases) entry.helmMaskedCanvases = new Map();
  const cacheKey = useFlash ? `${mode}:flash` : mode;
  let cached = entry.helmMaskedCanvases.get(cacheKey);
  if (cached) return cached;

  let baseMasked = entry.helmMaskedCanvases.get(mode);
  if (!baseMasked) {
    baseMasked = buildHelmMaskedHeroCanvas(entry.img, spec, mode);
    if (baseMasked) entry.helmMaskedCanvases.set(mode, baseMasked);
  }
  if (!baseMasked) {
    return useFlash && entry.flashCanvas ? entry.flashCanvas : entry.img;
  }
  if (useFlash) {
    cached = buildWhiteFlashCanvas(baseMasked) || baseMasked;
    entry.helmMaskedCanvases.set(cacheKey, cached);
    return cached;
  }
  return baseMasked;
}

/**
 * Computes and caches the tight opaque pixel bounding box of a gear sprite
 * so chests and helmets auto-trim transparent margins for seamless paper-doll fit.
 */
function getGearTrimBox(entry) {
  if (!entry?.img) return null;
  if (entry.trimBox) return entry.trimBox;
  const img = entry.img;
  const srcW = img.naturalWidth || img.width || 0;
  const srcH = img.naturalHeight || img.height || 0;
  if (!srcW || !srcH || typeof document === 'undefined') return null;

  const fallback = { x: 0, y: 0, w: srcW, h: srcH, srcW, srcH };
  try {
    const c = document.createElement('canvas');
    c.width = srcW;
    c.height = srcH;
    const gctx = c.getContext('2d', { willReadFrequently: true });
    if (!gctx) {
      entry.trimBox = fallback;
      return fallback;
    }
    gctx.drawImage(img, 0, 0);
    const data = gctx.getImageData(0, 0, srcW, srcH).data;
    let minX = srcW;
    let minY = srcH;
    let maxX = -1;
    let maxY = -1;
    for (let y = 0; y < srcH; y++) {
      const rowOff = y * srcW * 4;
      for (let x = 0; x < srcW; x++) {
        if (data[rowOff + x * 4 + 3] > 20) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    entry.trimBox =
      maxX >= minX && maxY >= minY
        ? { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1, srcW, srcH }
        : fallback;
  } catch {
    entry.trimBox = fallback;
  }
  return entry.trimBox;
}

/**
 * Paper-doll body clipper: builds a cached 6-frame strip containing the hero's
 * legs, boots, and arms/hands with the head (to be layered over the armor collar)
 * and snug inner torso cleanly clipped out so equipped chest models replace
 * the default shirt instead of floating as small patches over it.
 */
function buildPaperdollParts(sourceImg, spec, hasOpenNeck) {
  if (typeof document === 'undefined' || !sourceImg || !spec?.torsoAnchors?.length) return null;
  const w = sourceImg.naturalWidth || sourceImg.width;
  const h = sourceImg.naturalHeight || sourceImg.height;
  if (!w || !h) return null;
  const frameCount = spec.frames && spec.frames > 1 ? spec.frames : 1;
  const frameW = Math.max(1, Math.floor(w / frameCount));
  const frameH = h;
  const scaleX = frameW / 160;
  const scaleY = frameH / 160;
  const clip = spec.bodyClip || { neckOff: -25, waistOff: 26, shoulderW: 46, clipRx: 14, headCutOff: 14 };

  // 1. Clipped body strip (legs + boots + arms/hands, torso core & head clipped out)
  const bodyCanvas = document.createElement('canvas');
  bodyCanvas.width = w;
  bodyCanvas.height = h;
  const bctx = bodyCanvas.getContext('2d');
  if (!bctx) return null;
  bctx.imageSmoothingEnabled = false;
  bctx.drawImage(sourceImg, 0, 0);

  // 2. Head + Neck strip (stamped cleanly ON TOP of the chest armor's collar opening)
  const headCanvas = document.createElement('canvas');
  headCanvas.width = w;
  headCanvas.height = h;
  const hctx = headCanvas.getContext('2d');
  if (!hctx) return null;
  hctx.imageSmoothingEnabled = false;

  // 3. Foreground hands/wrists strip (keeps hands cleanly in front of wide cloaks/coats in front view)
  const handsCanvas = document.createElement('canvas');
  handsCanvas.width = w;
  handsCanvas.height = h;
  const haCtx = handsCanvas.getContext('2d');
  if (!haCtx) return null;
  haCtx.imageSmoothingEnabled = false;

  const maskCanvas = document.createElement('canvas');
  maskCanvas.width = frameW;
  maskCanvas.height = frameH;
  const mctx = maskCanvas.getContext('2d');
  if (!mctx) return null;

  const hTmp = document.createElement('canvas');
  hTmp.width = frameW;
  hTmp.height = frameH;
  const htctx = hTmp.getContext('2d');
  if (!htctx) return null;

  for (let fi = 0; fi < frameCount; fi++) {
    const torso = spec.torsoAnchors[fi];
    const head = spec.headAnchors?.[fi];
    const hands = spec.handAnchors?.[fi];
    if (!torso || !head) continue;

    const fx0 = fi * frameW;
    const tx = torso.fx * frameW;
    const ty = torso.fy * frameH;
    const hx = head.fx * frameW;
    const hy = head.fy * frameH;
    const headCutY = hy + clip.headCutOff * scaleY;

    // Build per-frame cutout mask for bodyCanvas (white = erase, keeping hands untouched)
    mctx.clearRect(0, 0, frameW, frameH);
    mctx.globalCompositeOperation = 'source-over';
    mctx.fillStyle = '#ffffff';
    // Always clip head above headCutY from bodyCanvas so headCanvas cleanly composites over armor collar
    mctx.fillRect(0, 0, frameW, Math.max(0, headCutY - 1 * scaleY));

    if (!hasOpenNeck) {
      // Snug inner torso cutout (removes default shirt/shoulder/waist protrusions without touching arms)
      const rx = clip.clipRx * scaleX;
      const topY = clip.neckOff * scaleY;
      const botY = (clip.waistOff - 2) * scaleY;
      const midY = (topY + botY) * 0.5;
      const hh = Math.max(8, (botY - topY) * 0.5);
      mctx.save();
      mctx.translate(tx, ty);
      if (torso.rot) mctx.rotate(torso.rot);
      mctx.beginPath();
      if (typeof mctx.roundRect === 'function') {
        mctx.roundRect(-rx, midY - hh, rx * 2, hh * 2, 5 * scaleX);
      } else {
        mctx.rect(-rx, midY - hh, rx * 2, hh * 2);
      }
      mctx.fill();
      mctx.restore();
    }

    // Protect both hands & wrists from ever being clipped during active swings/windups
    mctx.globalCompositeOperation = 'destination-out';
    const handKeepR = 12 * scaleX;
    if (hands?.main) {
      mctx.beginPath();
      mctx.arc(hands.main.fx * frameW, hands.main.fy * frameH, handKeepR, 0, Math.PI * 2);
      mctx.fill();
    }
    if (hands?.off) {
      mctx.beginPath();
      mctx.arc(hands.off.fx * frameW, hands.off.fy * frameH, handKeepR, 0, Math.PI * 2);
      mctx.fill();
    }

    bctx.save();
    bctx.globalCompositeOperation = 'destination-out';
    bctx.drawImage(maskCanvas, fx0, 0);
    bctx.restore();

    // Extract clean Head + Chin + Neck onto headCanvas
    htctx.clearRect(0, 0, frameW, frameH);
    htctx.globalCompositeOperation = 'source-over';
    htctx.drawImage(sourceImg, fx0, 0, frameW, frameH, 0, 0, frameW, frameH);
    htctx.globalCompositeOperation = 'destination-in';
    htctx.fillStyle = '#ffffff';
    htctx.fillRect(0, 0, frameW, Math.max(0, headCutY));
    htctx.beginPath();
    htctx.ellipse(hx, headCutY, 10 * scaleX, 4 * scaleY, 0, 0, Math.PI * 2);
    htctx.fill();
    hctx.drawImage(hTmp, fx0, 0);

    // Extract foreground hands/wrists strictly outside the head/collar zone
    if (hands?.main || hands?.off) {
      htctx.clearRect(0, 0, frameW, frameH);
      htctx.globalCompositeOperation = 'source-over';
      htctx.drawImage(sourceImg, fx0, 0, frameW, frameH, 0, 0, frameW, frameH);
      htctx.globalCompositeOperation = 'destination-in';
      htctx.fillStyle = '#ffffff';
      const fgHandR = 9 * scaleX;
      if (hands.main) {
        htctx.beginPath();
        htctx.arc(hands.main.fx * frameW, hands.main.fy * frameH, fgHandR, 0, Math.PI * 2);
        htctx.fill();
      }
      if (hands.off) {
        htctx.beginPath();
        htctx.arc(hands.off.fx * frameW, hands.off.fy * frameH, fgHandR, 0, Math.PI * 2);
        htctx.fill();
      }
      haCtx.drawImage(hTmp, fx0, 0);
    }
  }

  return { bodyCanvas, headCanvas, handsCanvas };
}

function getPaperdollHeroParts(entry, baseImg, spec, helmMask, hasOpenNeck, useFlash) {
  if (!entry || !baseImg || !spec) return null;
  if (!entry.paperdollCache) entry.paperdollCache = new Map();
  const key = `${helmMask || 'none'}:${hasOpenNeck ? 'open' : 'clip'}:${useFlash ? 'flash' : 'base'}`;
  let cached = entry.paperdollCache.get(key);
  if (cached) return cached;

  const baseKey = `${helmMask || 'none'}:${hasOpenNeck ? 'open' : 'clip'}:base`;
  let baseParts = entry.paperdollCache.get(baseKey);
  if (!baseParts) {
    // Always derive from non-flash helm-masked source so flash variant shares identical silhouette
    const nonFlashSrc =
      helmMask && helmMask !== 'none'
        ? getHelmMaskedHeroCanvas(entry, spec, helmMask, false) || entry.img
        : entry.img;
    baseParts = buildPaperdollParts(nonFlashSrc, spec, hasOpenNeck);
    if (baseParts) entry.paperdollCache.set(baseKey, baseParts);
  }
  if (!baseParts) return null;

  if (useFlash) {
    cached = {
      bodyCanvas: buildWhiteFlashCanvas(baseParts.bodyCanvas) || baseParts.bodyCanvas,
      headCanvas: buildWhiteFlashCanvas(baseParts.headCanvas) || baseParts.headCanvas,
      handsCanvas: buildWhiteFlashCanvas(baseParts.handsCanvas) || baseParts.handsCanvas,
    };
    entry.paperdollCache.set(key, cached);
    return cached;
  }
  return baseParts;
}

function pxSnap(v, grid = 2) {
  return Math.round(v / grid) * grid;
}

/**
 * Synthesizes a pixel-locked 6-frame 3/4 Back strip canvas from the class's
 * 6-frame Front strip so body height, limb poses, and anchor coordinates match
 * 1:1 with zero size pop when turning between Front and Back views.
 */
function buildBackViewHeroCanvas(img, spec, classId) {
  if (typeof document === 'undefined' || !img || !spec) return null;
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  if (!w || !h) return null;

  const frameCount = spec.frames && spec.frames > 1 ? spec.frames : 1;
  const frameW = Math.max(1, Math.floor(w / frameCount));
  const frameH = h;
  const scaleX = frameW / 160;
  const scaleY = frameH / 160;
  const px = Math.max(1, Math.round(2 * scaleX));
  const pal = HERO_BACK_PALETTES[classId] || HERO_BACK_PALETTES.warrior;
  // In raw sprite space, baseFlip=true classes face LEFT (front is -x, back is +x).
  const frontDir = spec.baseFlip ? -1 : 1;
  const backDir = -frontDir;

  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const octx = out.getContext('2d');
  if (!octx) return null;
  octx.imageSmoothingEnabled = false;

  const fc = document.createElement('canvas');
  fc.width = frameW;
  fc.height = frameH;
  const fctx = fc.getContext('2d');
  if (!fctx) return null;
  fctx.imageSmoothingEnabled = false;

  for (let fi = 0; fi < frameCount; fi++) {
    fctx.clearRect(0, 0, frameW, frameH);
    fctx.globalCompositeOperation = 'source-over';
    fctx.drawImage(img, fi * frameW, 0, frameW, frameH, 0, 0, frameW, frameH);

    const torso = spec.torsoAnchors?.[fi];
    const head = spec.headAnchors?.[fi];
    const box = spec.headMaskBox || { frontRx: 13, backRx: 16, topY: -16, botY: 9 };

    // 1. Convert open chest / neckline into closed back-of-tunic (clipped strictly inside sprite silhouette!)
    if (torso) {
      const tx = pxSnap(torso.fx * frameW, px);
      const ty = pxSnap(torso.fy * frameH, px);
      const halfW = pxSnap(15 * scaleX, px);
      const topOff = pxSnap(-22 * scaleY, px);
      const torsoH = pxSnap(34 * scaleY, px);

      fctx.save();
      fctx.globalCompositeOperation = 'source-atop';
      // Main back fabric block (closes V-neck & chest muscles into solid back)
      fctx.fillStyle = pal.tunic.mid;
      fctx.fillRect(tx - halfW, ty + topOff, halfW * 2, torsoH);

      // Shoulder-top rim highlight along upper traps
      fctx.fillStyle = pal.tunic.hi;
      fctx.fillRect(tx - halfW + px, ty + topOff, halfW * 2 - px * 2, px * 2);

      // Vertical spine / shoulder-blade shadow crease down center-back
      const spineX = pxSnap(tx + backDir * 2 * scaleX, px);
      fctx.fillStyle = pal.tunic.deep;
      fctx.fillRect(spineX - px, ty + topOff + px * 3, px * 2, torsoH - px * 6);
      // Far shoulder shadow edge
      fctx.fillRect(
        frontDir > 0 ? tx + halfW - px * 3 : tx - halfW,
        ty + topOff + px * 2,
        px * 3,
        torsoH - px * 4
      );
      // Back belt strap (no front buckle)
      const beltY = pxSnap(ty + 9 * scaleY, px);
      fctx.fillStyle = pal.tunic.belt;
      fctx.fillRect(tx - halfW, beltY, halfW * 2, px * 2);

      // Subtle cool back-lighting shadow glaze over torso so character reads turned away
      fctx.fillStyle = 'rgba(8, 10, 20, 0.14)';
      fctx.fillRect(tx - halfW - px * 2, ty + topOff - px * 2, halfW * 2 + px * 4, torsoH + px * 6);
      fctx.restore();
    }

    // 2. Paint crisp 16-bit Back-of-Head (hair / hood) over face & brow at headAnchors[fi]
    if (head) {
      const hx = pxSnap(head.fx * frameW, px);
      const hy = pxSnap(head.fy * frameH, px);
      const fRx = Math.max(px * 4, pxSnap((box.frontRx || 13) * 0.92 * scaleX, px));
      const bRx = Math.max(px * 5, pxSnap(Math.min(18, box.backRx || 15) * 0.90 * scaleX, px));
      const topY = pxSnap(Math.max(-18, box.topY || -16) * 0.92 * scaleY, px);
      const botY = pxSnap((box.botY || 9) * 1.02 * scaleY, px);
      const leftX = frontDir > 0 ? hx - bRx : hx - fRx;
      const rightX = frontDir > 0 ? hx + fRx : hx + bRx;
      const headW = Math.max(px * 8, rightX - leftX);
      const headH = Math.max(px * 8, botY - topY);

      // Step 2a: Inside existing head silhouette, erase all facial pixels with back-hair/hood tone
      fctx.save();
      fctx.globalCompositeOperation = 'source-atop';
      fctx.fillStyle = pal.hair.mid;
      fctx.fillRect(leftX - px * 2, hy + topY - px, headW + px * 4, headH + px * 3);

      // Step 2b: Draw stepped pixel nape of neck right below the hairline (for non-hooded classes)
      if (pal.hair.style !== 'hood' && pal.hair.style !== 'long_wild') {
        const napeW = pxSnap(headW * 0.48, px);
        const napeX = pxSnap(hx - napeW * 0.5, px);
        const napeY = pxSnap(hy + botY - px * 2, px);
        fctx.fillStyle = pal.hair.nape;
        fctx.fillRect(napeX, napeY, napeW, px * 3);
        fctx.fillStyle = 'rgba(18, 10, 8, 0.28)';
        fctx.fillRect(napeX, napeY, napeW, px);
      }

      // Step 2c: Deep lower hairline / cranium under-shadow
      const hairBot = pal.hair.style === 'hood' || pal.hair.style === 'long_wild'
        ? hy + botY + px * 2
        : hy + botY - px * 2;
      fctx.fillStyle = pal.hair.deep;
      fctx.fillRect(leftX - px, hairBot - px * 3, headW + px * 2, px * 4);

      // Step 2d: Top crown highlight cluster (3/4 top-back rim light)
      const hiW = pxSnap(headW * 0.56, px);
      const hiX = pxSnap(hx + backDir * px - hiW * 0.5, px);
      fctx.fillStyle = pal.hair.hi;
      fctx.fillRect(hiX, hy + topY + px * 2, hiW, px * 2);
      fctx.fillRect(hiX + px, hy + topY + px * 4, Math.max(px * 2, hiW - px * 2), px);

      // Step 2e: Class-specific back-head pixel texture
      if (pal.hair.style === 'hood') {
        // Pointed assassin cowl fold + central back seam
        fctx.fillStyle = pal.hair.out;
        fctx.fillRect(pxSnap(hx + backDir * px, px), hy + topY + px * 3, px, headH - px * 3);
        fctx.fillStyle = pal.hair.hi;
        fctx.fillRect(pxSnap(hx - px * 2, px), hy + topY + px * 2, px * 4, px * 2);
        fctx.fillStyle = pal.hair.deep;
        fctx.fillRect(leftX, hy + botY - px * 2, headW, px * 4);
      } else if (pal.hair.style === 'long_wild') {
        // Witch wild dreadlocked locks draping down across nape & upper back
        for (let s = 0; s < 5; s++) {
          const sx = pxSnap(leftX + px + s * ((headW - px * 2) / 4.4), px);
          const len = px * (4 + (s % 2) * 2);
          fctx.fillStyle = s % 2 === 0 ? pal.hair.deep : pal.hair.mid;
          fctx.fillRect(sx, hairBot - px * 2, px * 2, len);
          if (pal.hair.bead && (s === 1 || s === 3)) {
            fctx.fillStyle = pal.hair.bead;
            fctx.fillRect(sx, hairBot + px, px, px);
          }
        }
      } else if (pal.hair.style === 'shaggy') {
        // Ranger / Necromancer notched shaggy hair tufts at nape
        for (let s = 0; s < 4; s++) {
          const sx = pxSnap(leftX + px + s * ((headW - px * 2) / 3.5), px);
          fctx.fillStyle = s % 2 === 0 ? pal.hair.deep : pal.hair.out;
          fctx.fillRect(sx, hairBot - px, px * 2, px * 2);
        }
      } else {
        // Crisp short back-hair taper & shadow band
        fctx.fillStyle = pal.hair.out;
        fctx.fillRect(leftX + px, hairBot, headW - px * 2, px);
      }

      // Subtle dark contour rim along the far cheek edge so no front eye/nose edge bleeds through
      const cheekRimX = frontDir > 0 ? rightX - px * 2 : leftX;
      fctx.fillStyle = pal.hair.out;
      fctx.fillRect(cheekRimX, hy + topY + px * 2, px * 2, headH - px * 4);
      fctx.restore();
    }

    octx.drawImage(fc, fi * frameW, 0);
  }

  return out;
}

function getBackViewHeroCanvas(entry, spec, classId, mode, useFlash) {
  if (!entry) return null;
  if (!entry.backBaseCanvas) {
    entry.backBaseCanvas = buildBackViewHeroCanvas(entry.img, spec, classId);
    entry.backFlashCanvas = entry.backBaseCanvas ? buildWhiteFlashCanvas(entry.backBaseCanvas) : null;
  }
  const baseBack = entry.backBaseCanvas || entry.img;
  if (!mode || mode === 'none') {
    return useFlash && entry.backFlashCanvas ? entry.backFlashCanvas : baseBack;
  }
  if (!entry.backHelmMaskedCanvases) entry.backHelmMaskedCanvases = new Map();
  const cacheKey = useFlash ? `${mode}:flash` : mode;
  let cached = entry.backHelmMaskedCanvases.get(cacheKey);
  if (cached) return cached;

  let masked = entry.backHelmMaskedCanvases.get(mode);
  if (!masked) {
    masked = buildHelmMaskedHeroCanvas(baseBack, spec, mode);
    if (masked) entry.backHelmMaskedCanvases.set(mode, masked);
  }
  if (!masked) {
    return useFlash && entry.backFlashCanvas ? entry.backFlashCanvas : baseBack;
  }
  if (useFlash) {
    cached = buildWhiteFlashCanvas(masked) || masked;
    entry.backHelmMaskedCanvases.set(cacheKey, cached);
    return cached;
  }
  return masked;
}

function getLoadedHeroBackRefSprite(classId) {
  const id = classId === 'hero' ? 'warrior' : classId;
  if (!id || typeof Image === 'undefined') return null;
  const url = HERO_BACK_REF_SPRITE_URLS[id];
  if (!url) return null;

  let entry = heroBackRefSpriteCache.get(id);
  if (!entry) {
    const img = new Image();
    entry = { img, loaded: false, failed: false, flashCanvas: null, helmMaskedCanvases: new Map() };
    heroBackRefSpriteCache.set(id, entry);
    img.onload = () => {
      entry.loaded = true;
      entry.flashCanvas = buildWhiteFlashCanvas(img);
      bumpAssetVersion('hero');
    };
    img.onerror = () => {
      entry.failed = true;
    };
    img.src = url;
  }
  return entry.loaded && !entry.failed && entry.img.naturalWidth > 0 ? entry : null;
}

function getLoadedHeroRefSprite(classId) {
  const id = classId === 'hero' ? 'warrior' : classId;
  if (!id || typeof Image === 'undefined') return null;
  const url = HERO_REF_SPRITE_URLS[id];
  if (!url) return null;

  let entry = heroRefSpriteCache.get(id);
  if (!entry) {
    const img = new Image();
    entry = {
      img,
      loaded: false,
      failed: false,
      flashCanvas: null,
      helmMaskedCanvases: new Map(),
      backBaseCanvas: null,
      backFlashCanvas: null,
      backHelmMaskedCanvases: null,
    };
    heroRefSpriteCache.set(id, entry);
    img.onload = () => {
      entry.loaded = true;
      entry.flashCanvas = buildWhiteFlashCanvas(img);
      bumpAssetVersion('hero');
      const callbacks = pendingHeroThumbDraws.get(id);
      if (callbacks) {
        pendingHeroThumbDraws.delete(id);
        for (const fn of callbacks) {
          try {
            fn();
          } catch (_) {
            /* ignore thumbnail redraw failure */
          }
        }
      }
    };
    img.onerror = () => {
      entry.failed = true;
      pendingHeroThumbDraws.delete(id);
    };
    img.src = url;
  }

  return entry.loaded && !entry.failed && entry.img.naturalWidth > 0 ? entry : null;
}

function resolveSpriteFrameLayout(entry, spec) {
  const img = entry.img;
  const specFrames = spec?.frames && spec.frames > 1 ? spec.frames : 1;
  const inferredFrames =
    specFrames > 1
      ? specFrames
      : img.naturalWidth >= img.naturalHeight * 4
        ? HERO_STRIP_FRAMES.length
        : 1;
  const frameW = Math.max(1, Math.floor(img.naturalWidth / inferredFrames));
  const frameH = Math.max(1, img.naturalHeight);
  return { frameCount: inferredFrames, frameW, frameH };
}

function warmHeroRefSprites() {
  if (heroRefWarmed || typeof Image === 'undefined') return;
  heroRefWarmed = true;
  for (const key of Object.keys(HERO_REF_SPRITE_URLS)) {
    getLoadedHeroRefSprite(key);
    if (HERO_BACK_REF_SPRITE_URLS[key]) {
      getLoadedHeroBackRefSprite(key);
    }
  }
  for (const key of Object.keys(WEAPON_SPRITE_URLS)) {
    getLoadedWeaponSprite(key);
  }
  for (const key of Object.keys(BACK_GEAR_SPRITE_URLS)) {
    getLoadedBackGearSprite(key);
  }
}

function queueHeroThumbCallback(classId, fn) {
  const id = classId === 'hero' ? 'warrior' : classId;
  if (!id || !HERO_REF_SPRITE_URLS[id]) return;
  const entry = heroRefSpriteCache.get(id);
  if (entry && (entry.loaded || entry.failed)) return;
  let list = pendingHeroThumbDraws.get(id);
  if (!list) {
    list = [];
    pendingHeroThumbDraws.set(id, list);
  }
  list.push(fn);
}

const OUTLINE = '#090a10';

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

/**
 * Computes discrete Ragnarok Online-style keyframed pose parameters.
 * Zero rubbery squash/stretch (sx=1, sy=1, shearX=0 always except horizontal spin).
 */
export function computeHeroPose(actorOrPose = {}, time = 0, options = {}) {
  const src = actorOrPose || {};
  const tClock = src.time != null ? src.time : time;
  const rawState =
    src.state ||
    src.motionState ||
    (src.hitFlash > 0
      ? 'hit'
      : (src.stunTimer || 0) > 0
        ? 'stun'
        : src.dashTimer > 0
          ? 'dash'
          : src.walkPhase > 0
            ? 'walk'
            : 'idle');
  const state = rawState === 'move' ? 'walk' : rawState === 'hitstun' ? 'hit' : rawState;
  const t =
    src.t != null
      ? clamp01(src.t)
      : src.motionPhaseT != null
        ? clamp01(src.motionPhaseT)
        : src.motionDur > 0
          ? clamp01(1 - src.motionTimer / src.motionDur)
          : 0;

  let strideStep = src.strideStep != null ? (src.strideStep % 4) : 0;
  if (state === 'walk' && src.strideStep == null) {
    const wp = src.walkPhase || 0;
    strideStep = Math.floor((((wp % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) / (Math.PI * 2) * 4) % 4;
  }

  let sx = 1;
  let sy = 1;
  const shearX = 0;
  let hop = 0;
  let bodyRot = 0;
  let bodyOx = 0;
  let bodyOy = 0;
  let cloakOx = 0;
  let legLOx = 0;
  let legLOy = 0;
  let legROx = 0;
  let legROy = 0;
  let mainArmRot = 0.04;
  let offArmRot = -0.04;
  let weaponRot = 0.04;
  let weaponOx = 0;
  let weaponOy = 0;
  let offhandRot = -0.04;
  let offhandOx = 0;
  let offhandOy = 0;
  let hitFlash = Boolean(src.hitFlash > 0 || options.hitFlash);

  if (state === 'idle') {
    const frame = Math.floor(tClock / 0.48) % 2;
    if (frame === 1) {
      bodyOy = 1;
      weaponOy = 1;
      offhandOy = 1;
    }
  } else if (state === 'walk') {
    if (strideStep === 0) {
      legLOx = 2;
      legROx = -2;
      legROy = -1;
      mainArmRot = -0.22;
      offArmRot = 0.16;
      weaponRot = -0.18;
      offhandRot = 0.12;
      cloakOx = -1;
    } else if (strideStep === 1) {
      hop = 1;
      bodyOy = -1;
      legLOy = -1;
      cloakOx = -2;
    } else if (strideStep === 2) {
      legROx = 2;
      legLOx = -2;
      legLOy = -1;
      mainArmRot = 0.22;
      offArmRot = -0.16;
      weaponRot = 0.18;
      offhandRot = -0.12;
      cloakOx = -1;
    } else {
      hop = 1;
      bodyOy = -1;
      legROy = -1;
      cloakOx = -2;
    }
  } else if (state === 'windup') {
    bodyOx = -1;
    bodyOy = 1;
    legLOx = -2;
    legROx = 1;
    mainArmRot = -0.75;
    weaponRot = -1.15;
    weaponOx = -2;
    weaponOy = -3;
    offArmRot = 0.18;
    offhandOx = 1;
  } else if (state === 'cast') {
    hop = 2;
    bodyOy = -1;
    mainArmRot = -0.85;
    offArmRot = 0.55;
    weaponRot = -0.95;
    offhandRot = 0.35;
    weaponOy = -4;
    offhandOy = -3;
  } else if (state === 'attack' || state === 'strike') {
    if (src.castRaiseTimer > 0) {
      hop = 2;
      weaponOy = -4;
      offhandOy = -3;
      weaponRot = -0.95;
      offhandRot = 0.35;
    } else {
      const snap = clamp01(t * 1.25);
      bodyOx = 2;
      legLOx = 2;
      legROx = -1;
      cloakOx = -3;
      if (src.slashFlip) {
        offhandRot = 0.85 - 1.9 * snap;
        offArmRot = -0.45;
        offhandOx = 2;
        weaponRot = 0.18;
      } else {
        weaponRot = -1.15 + 1.85 * snap;
        mainArmRot = 0.5;
        weaponOx = 3;
        offhandRot = -0.18;
      }
    }
  } else if (state === 'recover') {
    const back = 1 - t;
    bodyOx = 1;
    legLOx = 1;
    weaponRot = 0.5 * back;
    mainArmRot = 0.2 * back;
  } else if (state === 'dash') {
    bodyRot = 0.12;
    hop = 2;
    cloakOx = -4;
    legLOx = 3;
    legROx = -3;
    weaponRot = -0.45;
    mainArmRot = -0.35;
    offhandOx = 2;
  } else if (state === 'hit') {
    bodyRot = -0.09;
    bodyOx = -2;
    weaponRot = 0.4;
    mainArmRot = 0.3;
    hitFlash = true;
  } else if (state === 'stun') {
    bodyRot = -0.05;
    bodyOy = 1;
    weaponRot = 0.35;
    offhandOy = 1;
  }

  if (src.castRaiseTimer > 0 && state !== 'cast') {
    hop = Math.max(hop, 2);
    weaponOy -= 4;
    offhandOy -= 3;
  }

  // Upright horizontal 360 spin (Twisted Strike): no cartwheel or vertical flip
  if (src.spinTimer > 0 && src.spinType === 'horizontal') {
    const spinDur = src.spinDur || 0.34;
    const spinFrac = clamp01(1 - src.spinTimer / spinDur);
    const spinAngle = spinFrac * Math.PI * 2;
    const cosSpin = Math.cos(spinAngle);
    sx = (cosSpin >= 0 ? 1 : -1) * Math.max(0.32, Math.abs(cosSpin));
    sy = 1;
    bodyRot = 0;
    weaponOx = Math.cos(spinAngle) * 7;
    weaponOy = Math.sin(spinAngle) * 3 - 2;
    weaponRot = 0.9;
    offhandOx = -Math.cos(spinAngle) * 4;
    offhandOy = -Math.sin(spinAngle) * 2;
  }

  return {
    state,
    strideStep,
    t,
    sx,
    sy,
    shearX,
    hop,
    bodyRot,
    bodyOx,
    bodyOy,
    cloakOx,
    legLOx,
    legLOy,
    legROx,
    legROy,
    mainArmRot,
    offArmRot,
    weaponRot,
    weaponOx,
    weaponOy,
    offhandRot,
    offhandOx,
    offhandOy,
    hitFlash,
    flip: Boolean(src.flip || options.flip),
    facingBack: Boolean(src.facingBack || options.facingBack),
    stealth: Boolean(src.stealthTimer > 0 || options.stealth),
    zHeight: src.zHeight || options.zHeight || 0,
  };
}



function drawPixelDot(ctx, px, py, size, col, outline = '#090a10') {
  const x = Math.round(px);
  const y = Math.round(py);
  const s = Math.max(1, Math.round(size));
  const half = Math.floor(s / 2);
  ctx.fillStyle = outline;
  ctx.fillRect(x - half - 1, y - half - 1, s + 2, s + 2);
  ctx.fillStyle = col;
  ctx.fillRect(x - half, y - half, s, s);
}

/**
 * Computes discrete body, air-lift, weapon, and offhand offsets for each shared skill stance.
 * Keeps integer pixel alignment and zero rubbery squash/stretch.
 */
function resolveStanceTransform(stance, state, t, tClock, scaleRatio) {
  const out = {
    ox: 0,
    oy: 0,
    liftPx: 0,
    mainDx: 0,
    mainDy: 0,
    mainRot: 0,
    offDx: 0,
    offDy: 0,
    offRot: 0,
    afterimageDx: 0,
  };
  if (!stance || stance === 'none') return out;
  const p = clamp01(t || 0);
  const s = scaleRatio || 1;

  if (stance === 'overhead_slam') {
    if (state === 'windup') {
      const arc = Math.sin(p * Math.PI * 0.5);
      out.ox = -2;
      out.liftPx = Math.round(9 * arc);
      out.mainDx = Math.round(-4 * s);
      out.mainDy = Math.round((-8 - 4 * arc) * s);
      out.mainRot = -1.25;
      out.offDy = Math.round(-3 * s);
      out.offRot = -0.35;
    } else if (state === 'strike' || state === 'attack') {
      const drop = Math.max(0, 1 - p * 2.2);
      out.ox = 5;
      out.oy = drop > 0 ? 0 : 2;
      out.liftPx = Math.round(9 * drop);
      out.mainDx = Math.round(6 * s);
      out.mainDy = Math.round((4 - 9 * drop) * s);
      out.mainRot = 1.05 - 1.5 * drop;
      out.offDx = Math.round(-2 * s);
      out.offRot = 0.25;
    } else if (state === 'recover') {
      const back = 1 - p;
      out.ox = Math.round(3 * back);
      out.oy = Math.round(2 * back);
      out.mainDx = Math.round(4 * back * s);
      out.mainDy = Math.round(3 * back * s);
      out.mainRot = 0.7 * back;
    }
  } else if (stance === 'shield_thrust') {
    if (state === 'windup') {
      out.ox = -3;
      out.oy = 1;
      out.offDx = Math.round(-2 * s);
      out.offRot = -0.25;
      out.mainDx = Math.round(-4 * s);
      out.mainRot = -0.45;
    } else if (state === 'strike' || state === 'attack') {
      out.ox = 6;
      out.oy = 0;
      out.offDx = Math.round(8 * s);
      out.offDy = Math.round(-1 * s);
      out.offRot = 0.22;
      out.mainDx = Math.round(2 * s);
      out.mainRot = -0.25;
      out.afterimageDx = -7;
    } else if (state === 'recover') {
      const back = 1 - p;
      out.ox = Math.round(4 * back);
      out.offDx = Math.round(5 * back * s);
      out.offRot = 0.16 * back;
    }
  } else if (stance === 'bow_draw') {
    if (state === 'windup') {
      out.ox = -3;
      out.oy = 1;
      out.mainDx = Math.round(3 * s);
      out.mainDy = Math.round(-2 * s);
      out.mainRot = -0.18;
      out.offDx = Math.round(-3 * s);
      out.offDy = Math.round(-2 * s);
    } else if (state === 'strike' || state === 'attack') {
      out.ox = 2;
      out.oy = 0;
      out.mainDx = Math.round(5 * s);
      out.mainDy = Math.round(-2 * s);
      out.mainRot = 0.12;
      out.offDx = Math.round(-2 * s);
    } else if (state === 'recover') {
      const back = 1 - p;
      out.ox = Math.round(-1 * back);
      out.mainDx = Math.round(2 * back * s);
    }
  } else if (stance === 'war_cry') {
    if (state === 'windup') {
      out.ox = -1;
      out.oy = 2;
      out.mainDy = Math.round(2 * s);
      out.offDy = Math.round(2 * s);
    } else if (state === 'cast' || state === 'strike') {
      const pulse = Math.sin(p * Math.PI);
      out.ox = 0;
      out.oy = -2;
      out.liftPx = Math.round(2 * pulse);
      out.mainDx = Math.round(3 * s);
      out.mainDy = Math.round(-7 * s);
      out.mainRot = -0.85;
      out.offDx = Math.round(-3 * s);
      out.offDy = Math.round(-5 * s);
      out.offRot = 0.35;
    } else if (state === 'recover') {
      const back = 1 - p;
      out.mainDy = Math.round(-4 * back * s);
      out.mainRot = -0.45 * back;
      out.offDy = Math.round(-3 * back * s);
    }
  } else if (stance === 'channel_hover') {
    const hoverBob = Math.round(Math.sin(tClock * 11) * 1.5);
    if (state === 'windup') {
      out.liftPx = Math.round(4 * p);
      out.mainDy = Math.round(-4 * p * s);
      out.offDy = Math.round(-4 * p * s);
      out.mainRot = -0.5 * p;
    } else if (state === 'cast' || state === 'strike') {
      out.liftPx = 7 + hoverBob;
      out.mainDx = Math.round(2 * s);
      out.mainDy = Math.round(-7 * s);
      out.mainRot = -0.95;
      out.offDx = Math.round(-2 * s);
      out.offDy = Math.round(-6 * s);
      out.offRot = 0.45;
    } else if (state === 'recover') {
      const back = 1 - p;
      out.liftPx = Math.round(6 * back);
      out.mainDy = Math.round(-5 * back * s);
      out.mainRot = -0.6 * back;
      out.offDy = Math.round(-4 * back * s);
    }
  } else if (stance === 'ground_plant') {
    if (state === 'windup') {
      out.ox = 1;
      out.oy = -1;
      out.mainDy = Math.round(-5 * s);
      out.mainRot = -0.65;
    } else if (state === 'cast' || state === 'strike') {
      out.ox = 3;
      out.oy = 3;
      out.mainDx = Math.round(4 * s);
      out.mainDy = Math.round(6 * s);
      out.mainRot = 0.95;
      out.offDy = Math.round(3 * s);
    } else if (state === 'recover') {
      const back = 1 - p;
      out.ox = Math.round(2 * back);
      out.oy = Math.round(2 * back);
      out.mainDy = Math.round(4 * back * s);
      out.mainRot = 0.55 * back;
    }
  } else if (stance === 'flurry_cross') {
    if (state === 'windup') {
      out.ox = -3;
      out.oy = 1;
      out.mainDx = Math.round(-4 * s);
      out.mainRot = -0.95;
      out.offDx = Math.round(3 * s);
      out.offRot = 0.65;
    } else if (state === 'strike' || state === 'attack') {
      const secondBeat = p >= 0.5;
      out.ox = secondBeat ? 6 : 4;
      out.oy = secondBeat ? -1 : 1;
      out.mainDx = Math.round((secondBeat ? 2 : 6) * s);
      out.mainRot = secondBeat ? -0.55 : 1.05;
      out.offDx = Math.round((secondBeat ? 6 : -1) * s);
      out.offRot = secondBeat ? -0.95 : 0.45;
      out.afterimageDx = secondBeat ? -9 : -6;
    } else if (state === 'recover') {
      const back = 1 - p;
      out.ox = Math.round(3 * back);
      out.mainRot = 0.4 * back;
    }
  } else if (stance === 'throw_cast') {
    if (state === 'windup') {
      out.ox = -4;
      out.oy = 0;
      out.mainDx = Math.round(-5 * s);
      out.mainDy = Math.round(-5 * s);
      out.mainRot = -1.15;
    } else if (state === 'strike' || state === 'attack') {
      out.ox = 4;
      out.oy = 0;
      out.mainDx = Math.round(6 * s);
      out.mainDy = Math.round(1 * s);
      out.mainRot = 0.85;
      out.offDx = Math.round(-3 * s);
    } else if (state === 'recover') {
      const back = 1 - p;
      out.ox = Math.round(2 * back);
      out.mainDx = Math.round(3 * back * s);
      out.mainRot = 0.5 * back;
    }
  } else if (stance === 'rifle_auto') {
    if (state === 'strike' || state === 'attack') {
      // Tight shouldered brace with crisp per-shot rearward recoil pulse
      const kick = Math.max(0, 1 - p * 1.55);
      out.ox = -Math.round(3 * kick);
      out.oy = 0;
    } else if (state === 'recover') {
      // Hold steady braced aim stance until lowering smoothly at the tail of recover
      const hold = p < 0.82 ? 1 : Math.max(0, 1 - (p - 0.82) / 0.18);
      out.ox = Math.round(1 * hold);
      out.oy = 0;
    }
  } else if (stance === 'bat_swing') {
    if (state === 'windup') {
      // Batter's stance: coil weapon high and far behind the rear shoulder
      out.ox = -4;
      out.oy = 1;
      out.mainDx = Math.round(-7 * s);
      out.mainDy = Math.round(-6 * s);
      out.mainRot = -1.35;
      out.offDx = Math.round(-3 * s);
      out.offDy = Math.round(-3 * s);
    } else if (state === 'strike' || state === 'attack') {
      // Full horizontal home-run follow-through
      out.ox = 6;
      out.oy = -1;
      out.mainDx = Math.round(8 * s);
      out.mainDy = Math.round(1 * s);
      out.mainRot = 1.45;
      out.offDx = Math.round(2 * s);
      out.afterimageDx = -8;
    } else if (state === 'recover') {
      const back = 1 - p;
      out.ox = Math.round(4 * back);
      out.mainDx = Math.round(5 * back * s);
      out.mainRot = 0.9 * back;
    }
  }

  return out;
}

function drawPixelWindupCue(ctx, spec, scaleRatio, isCast, phaseT, stance = 'none') {
  const { vfx } = spec;
  const u = Math.max(1, Math.round(scaleRatio));
  const p = clamp01(phaseT);

  if (stance === 'overhead_slam') {
    // High overhead rising impact spark above lifted weapon
    const cx = Math.round(2 * scaleRatio);
    const cy = Math.round((-82 - 6 * p) * scaleRatio);
    const arm = Math.round((4 + 3 * p) * scaleRatio);
    ctx.fillStyle = vfx.outline;
    ctx.fillRect(cx - arm - 1, cy - 1, arm * 2 + 2, 3);
    ctx.fillRect(cx - 1, cy - arm - 1, 3, arm * 2 + 2);
    ctx.fillStyle = vfx.bright;
    ctx.fillRect(cx - arm, cy, arm * 2, 1);
    ctx.fillRect(cx, cy - arm, 1, arm * 2);
    drawPixelDot(ctx, cx, cy, u * 2, '#ffffff', vfx.outline);
    return;
  }

  if (stance === 'shield_thrust') {
    // Tight guard glint right in front of shield rim
    const cx = Math.round(16 * scaleRatio);
    const cy = Math.round(-48 * scaleRatio);
    const span = Math.round((5 + 3 * p) * scaleRatio);
    ctx.fillStyle = vfx.outline;
    ctx.fillRect(cx - 2, cy - span - 1, 4, span * 2 + 2);
    ctx.fillStyle = vfx.bright;
    ctx.fillRect(cx - 1, cy - span, 2, span * 2);
    drawPixelDot(ctx, cx + Math.round(3 * scaleRatio), cy, u * 2, '#ffffff', vfx.outline);
    return;
  }

  if (stance === 'bow_draw') {
    // Converging nock-tension starburst at the draw string
    const cx = Math.round(22 * scaleRatio);
    const cy = Math.round(-56 * scaleRatio);
    const pull = Math.round((11 - 7 * p) * scaleRatio);
    drawPixelDot(ctx, cx - pull, cy, u * 2, vfx.mid, vfx.outline);
    drawPixelDot(ctx, cx, cy - Math.round(pull * 0.7), u * 2, vfx.bright, vfx.outline);
    drawPixelDot(ctx, cx, cy + Math.round(pull * 0.7), u * 2, vfx.bright, vfx.outline);
    drawPixelDot(ctx, cx, cy, u * 2, '#ffffff', vfx.outline);
    return;
  }

  if (stance === 'war_cry') {
    // Gathering inward battle sparks around chest
    const cx = Math.round(2 * scaleRatio);
    const cy = Math.round(-54 * scaleRatio);
    const r = Math.round((18 - 10 * p) * scaleRatio);
    for (let i = 0; i < 4; i++) {
      const ang = i * (Math.PI * 0.5) + 0.4;
      drawPixelDot(ctx, cx + Math.cos(ang) * r, cy + Math.sin(ang) * r * 0.65, u * 2, vfx.bright, vfx.outline);
    }
    return;
  }

  if (stance === 'channel_hover') {
    // Orbiting hover runes rising around torso
    const cx = Math.round(0);
    const cy = Math.round(-52 * scaleRatio);
    const rx = Math.round(18 * scaleRatio);
    const ry = Math.round(7 * scaleRatio);
    for (let i = 0; i < 4; i++) {
      const ang = i * (Math.PI * 0.5) + p * 2.6;
      drawPixelDot(
        ctx,
        cx + Math.cos(ang) * rx,
        cy + Math.sin(ang) * ry,
        u * 2,
        i % 2 === 0 ? vfx.bright : vfx.mid,
        vfx.outline
      );
    }
    return;
  }

  if (stance === 'ground_plant') {
    // Downward targeting sigil glint near the floor
    const cx = Math.round(14 * scaleRatio);
    const cy = Math.round((-14 + 6 * p) * scaleRatio);
    drawPixelDot(ctx, cx, cy, u * 2, vfx.bright, vfx.outline);
    drawPixelDot(ctx, cx - Math.round(5 * scaleRatio), cy + Math.round(2 * scaleRatio), u, vfx.mid, vfx.outline);
    drawPixelDot(ctx, cx + Math.round(5 * scaleRatio), cy + Math.round(2 * scaleRatio), u, vfx.mid, vfx.outline);
    return;
  }

  if (isCast) {
    // 4 converging pixel runes pulling toward lead casting hands
    const cx = Math.round(20 * scaleRatio);
    const cy = Math.round(-56 * scaleRatio);
    const radius = Math.round((15 - 10 * p) * scaleRatio);
    for (let i = 0; i < 4; i++) {
      const ang = i * (Math.PI * 0.5) + p * 1.6;
      const mx = cx + Math.cos(ang) * radius;
      const my = cy + Math.sin(ang) * (radius * 0.62);
      drawPixelDot(ctx, mx, my, u * 2, i % 2 === 0 ? vfx.mid : vfx.bright, vfx.outline);
    }
    drawPixelDot(ctx, cx, cy, u * 2, vfx.bright, vfx.outline);
  } else {
    // Tight coiled strike glint behind shoulder/fist
    const cx = Math.round(-10 * scaleRatio);
    const cy = Math.round(-58 * scaleRatio);
    const arm = Math.round((3 + 2 * p) * scaleRatio);
    ctx.fillStyle = vfx.outline;
    ctx.fillRect(cx - arm - 1, cy - 1, arm * 2 + 2, 3);
    ctx.fillRect(cx - 1, cy - arm - 1, 3, arm * 2 + 2);
    ctx.fillStyle = vfx.mid;
    ctx.fillRect(cx - arm, cy, arm * 2, 1);
    ctx.fillRect(cx, cy - arm, 1, arm * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(cx, cy, 2, 2);
  }
}

function drawPixelCombatActionCue(ctx, spec, scaleRatio, pose, poseInput) {
  const { vfx, archetype } = spec;
  const phaseT = clamp01(pose.t || 0);
  const stance = poseInput?.motionStance || poseInput?.motionAction || 'none';
  const u = Math.max(1, Math.round(scaleRatio));

  if (stance === 'overhead_slam') {
    // Vertical downward shock streak + floor-level impact sparks
    const cx = Math.round(18 * scaleRatio);
    const topY = Math.round(-76 * scaleRatio);
    const botY = Math.round(-6 * scaleRatio);
    const curY = Math.round(topY + (botY - topY) * clamp01(phaseT * 1.9));
    const h = Math.max(6, Math.round(28 * scaleRatio * (1 - phaseT * 0.55)));
    ctx.fillStyle = vfx.outline;
    ctx.fillRect(cx - u - 1, curY - h - 1, u * 2 + 2, h + 2);
    ctx.fillStyle = vfx.mid;
    ctx.fillRect(cx - u, curY - h, u * 2, h);
    ctx.fillStyle = vfx.bright;
    ctx.fillRect(cx, curY - Math.round(h * 0.7), Math.max(1, u), Math.round(h * 0.7));
    if (phaseT > 0.25) {
      const spread = Math.round((8 + 18 * phaseT) * scaleRatio);
      drawPixelDot(ctx, cx - spread, botY, u * 2, vfx.bright, vfx.outline);
      drawPixelDot(ctx, cx + spread, botY, u * 2, vfx.bright, vfx.outline);
      drawPixelDot(ctx, cx - Math.round(spread * 0.5), botY - Math.round(5 * scaleRatio), u * 2, '#ffffff', vfx.outline);
      drawPixelDot(ctx, cx + Math.round(spread * 0.5), botY - Math.round(5 * scaleRatio), u * 2, '#ffffff', vfx.outline);
    }
    return;
  }

  if (stance === 'shield_thrust') {
    // Forward kinetic chevron barrier in front of the thrusting shield
    const cx = Math.round((24 + 8 * phaseT) * scaleRatio);
    const cy = Math.round(-48 * scaleRatio);
    const span = Math.round(16 * scaleRatio);
    for (let i = -3; i <= 3; i++) {
      const dy = Math.round((i / 3) * span);
      const dx = -Math.abs(i) * Math.round(2.5 * scaleRatio);
      drawPixelDot(
        ctx,
        cx + dx,
        cy + dy,
        Math.abs(i) <= 1 ? u * 3 : u * 2,
        Math.abs(i) <= 1 ? vfx.bright : vfx.mid,
        vfx.outline
      );
    }
    return;
  }

  if (stance === 'bow_draw') {
    // High-velocity arrow release flare + horizontal launch streak
    const ox = Math.round(26 * scaleRatio);
    const oy = Math.round(-56 * scaleRatio);
    const len = Math.round((16 + 22 * phaseT) * scaleRatio);
    ctx.fillStyle = vfx.outline;
    ctx.fillRect(ox - 1, oy - 2, len + 4, 4);
    ctx.fillStyle = vfx.mid;
    ctx.fillRect(ox, oy - 1, len, 2);
    ctx.fillStyle = vfx.bright;
    ctx.fillRect(ox + Math.round(len * 0.4), oy - 1, Math.round(len * 0.6), 2);
    drawPixelDot(ctx, ox + len + 2, oy, u * 2, '#ffffff', vfx.outline);
    // Small release cross-flare at bow limb
    const f = Math.max(2, Math.round((7 - 4 * phaseT) * scaleRatio));
    ctx.fillStyle = vfx.bright;
    ctx.fillRect(ox - 1, oy - f, 2, f * 2);
    return;
  }

  if (stance === 'war_cry') {
    // Expanding twin pixel shout-wave arcs + rising battle sparks
    const cx = Math.round(2 * scaleRatio);
    const cy = Math.round(-58 * scaleRatio);
    const rx = Math.round((14 + 22 * phaseT) * scaleRatio);
    const ry = Math.round((7 + 10 * phaseT) * scaleRatio);
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      drawPixelDot(
        ctx,
        cx + Math.cos(ang) * rx,
        cy + Math.sin(ang) * ry - phaseT * 5 * scaleRatio,
        i % 2 === 0 ? u * 2 : u,
        i % 2 === 0 ? vfx.bright : vfx.mid,
        vfx.outline
      );
    }
    return;
  }

  if (stance === 'channel_hover') {
    // Orbiting pixel rune ring + vertical ascending diamond sparks while hovering
    const cx = Math.round(0);
    const cy = Math.round(-48 * scaleRatio);
    const rx = Math.round(22 * scaleRatio);
    const ry = Math.round(8 * scaleRatio);
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2 + phaseT * 4.2;
      drawPixelDot(
        ctx,
        cx + Math.cos(ang) * rx,
        cy + Math.sin(ang) * ry,
        i % 2 === 0 ? u * 2 : u,
        i % 2 === 0 ? vfx.bright : vfx.mid,
        vfx.outline
      );
    }
    drawPixelDot(ctx, Math.round(-12 * scaleRatio), Math.round((-68 - 10 * phaseT) * scaleRatio), u * 2, '#ffffff', vfx.outline);
    drawPixelDot(ctx, Math.round(12 * scaleRatio), Math.round((-64 - 12 * phaseT) * scaleRatio), u * 2, vfx.bright, vfx.outline);
    return;
  }

  if (stance === 'ground_plant') {
    // Ground-level isometric pixel sigil burst beneath the front foot
    const cx = Math.round(16 * scaleRatio);
    const cy = Math.round(-6 * scaleRatio);
    const rx = Math.round((8 + 18 * phaseT) * scaleRatio);
    const ry = Math.round((4 + 7 * phaseT) * scaleRatio);
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2 + 0.3;
      drawPixelDot(
        ctx,
        cx + Math.cos(ang) * rx,
        cy + Math.sin(ang) * ry,
        u * 2,
        i % 2 === 0 ? vfx.bright : vfx.mid,
        vfx.outline
      );
    }
    drawPixelDot(ctx, cx, cy, u * 2, '#ffffff', vfx.outline);
    return;
  }

  if (stance === 'flurry_cross') {
    // Rapid twin diagonal X-slash pixel strokes
    const cx = Math.round(18 * scaleRatio);
    const cy = Math.round(-52 * scaleRatio);
    const span = Math.round(18 * scaleRatio);
    const strokeA = clamp01(phaseT * 2.2);
    const strokeB = clamp01((phaseT - 0.38) * 2.2);
    for (let i = 0; i <= 7; i++) {
      const f = i / 7;
      if (f <= strokeA) {
        const sx = cx - span + f * span * 2;
        const sy = cy - span * 0.8 + f * span * 1.6;
        drawPixelDot(ctx, sx, sy, f > strokeA - 0.2 ? u * 3 : u * 2, f > strokeA - 0.2 ? '#ffffff' : vfx.bright, vfx.outline);
      }
      if (strokeB > 0 && f <= strokeB) {
        const sx = cx - span + f * span * 2;
        const sy = cy + span * 0.8 - f * span * 1.6;
        drawPixelDot(ctx, sx, sy, f > strokeB - 0.2 ? u * 3 : u * 2, f > strokeB - 0.2 ? '#ffffff' : vfx.mid, vfx.outline);
      }
    }
    return;
  }

  if (stance === 'bat_swing') {
    // Wide horizontal home-run impact arc across mid-chest height
    const cx = Math.round(12 * scaleRatio);
    const cy = Math.round(-50 * scaleRatio);
    const rx = Math.round(24 * scaleRatio);
    const ry = Math.round(9 * scaleRatio);
    const sweep = clamp01(phaseT * 1.9);
    for (let i = 0; i <= 8; i++) {
      const f = i / 8;
      if (f > sweep) break;
      const ang = -2.25 + f * 3.1;
      const sx = cx + Math.cos(ang) * rx;
      const sy = cy + Math.sin(ang) * ry;
      const lead = f > sweep - 0.18;
      drawPixelDot(ctx, sx, sy, lead ? u * 3 : u * 2, lead ? '#ffffff' : vfx.bright, vfx.outline);
    }
    return;
  }

  if (stance === 'throw_cast') {
    // Crisp overhand launch arc + leading speed star
    const cx = Math.round(16 * scaleRatio);
    const cy = Math.round(-56 * scaleRatio);
    const r = Math.round(19 * scaleRatio);
    const prog = clamp01(phaseT * 1.5 + 0.2);
    for (let i = 0; i <= 6; i++) {
      const f = i / 6;
      if (f > prog) break;
      const ang = -1.6 + f * 1.75;
      drawPixelDot(
        ctx,
        cx + Math.cos(ang) * r,
        cy + Math.sin(ang) * r * 0.72,
        f > prog - 0.2 ? u * 3 : u * 2,
        f > prog - 0.2 ? '#ffffff' : vfx.bright,
        vfx.outline
      );
    }
    return;
  }

  const isCast =
    pose.state === 'cast' ||
    poseInput?.motionAction === 'cast' ||
    (pose.state === 'recover' && poseInput?.motionAction === 'cast');

  if (isCast) {
    // Crisp expanding pixel spell burst & rising diamond motes
    const cx = Math.round(18 * scaleRatio);
    const cy = Math.round(-58 * scaleRatio);
    const burstR = Math.round((9 + 16 * phaseT) * scaleRatio);
    const starSpan = Math.max(4, Math.round((9 - 3 * phaseT) * scaleRatio));
    ctx.fillStyle = vfx.outline;
    ctx.fillRect(cx - starSpan - 1, cy - 1, starSpan * 2 + 2, 3);
    ctx.fillRect(cx - 1, cy - starSpan - 1, 3, starSpan * 2 + 2);
    ctx.fillStyle = vfx.mid;
    ctx.fillRect(cx - starSpan, cy, starSpan * 2, 1);
    ctx.fillRect(cx, cy - starSpan, 1, starSpan * 2);
    ctx.fillStyle = vfx.bright;
    ctx.fillRect(cx - 2, cy - 2, 4, 4);

    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2 + 0.35;
      const mx = cx + Math.cos(ang) * burstR;
      const my = cy + Math.sin(ang) * (burstR * 0.65) - phaseT * 6 * scaleRatio;
      drawPixelDot(
        ctx,
        mx,
        my,
        i % 2 === 0 ? Math.max(2, Math.round(3 * scaleRatio)) : Math.max(1, Math.round(2 * scaleRatio)),
        i % 2 === 0 ? vfx.bright : vfx.mid,
        vfx.outline
      );
    }
    return;
  }

  if (archetype === 'ranged') {
    // Crisp bow loose star + horizontal pixel arrow streak in front
    const ox = Math.round(28 * scaleRatio);
    const oy = Math.round(-54 * scaleRatio);
    const len = Math.round((14 + 18 * phaseT) * scaleRatio);
    ctx.fillStyle = vfx.outline;
    ctx.fillRect(ox - 1, oy - 2, len + 4, 4);
    ctx.fillStyle = vfx.mid;
    ctx.fillRect(ox, oy - 1, len, 2);
    ctx.fillStyle = vfx.bright;
    ctx.fillRect(ox + Math.round(len * 0.45), oy - 1, Math.round(len * 0.55) + 1, 2);
    drawPixelDot(ctx, ox + len + 2, oy, Math.max(2, Math.round(2 * scaleRatio)), '#ffffff', vfx.outline);
    return;
  }

  // Stepped crisp pixel crescent slash arc in front of melee / close strike
  const cx = Math.round(12 * scaleRatio);
  const cy = Math.round(-54 * scaleRatio);
  const radius = Math.round((archetype === 'caster' ? 21 : 25) * scaleRatio);
  const steps = 11;
  const reverse = (poseInput?.comboStep || 0) % 2 === 1;
  const startAng = reverse ? 0.92 : -1.05;
  const endAng = reverse ? -1.05 : 0.92;
  const sweepProg = clamp01(phaseT * 1.35 + 0.25);

  for (let i = 0; i <= steps; i++) {
    const frac = i / steps;
    if (frac > sweepProg) break;
    const ang = startAng + (endAng - startAng) * frac;
    const sx = Math.round(cx + Math.cos(ang) * radius);
    const sy = Math.round(cy + Math.sin(ang) * (radius * 0.78));
    const headDist = sweepProg - frac;
    const size =
      headDist < 0.18
        ? Math.max(3, Math.round(4 * scaleRatio))
        : headDist < 0.45
          ? Math.max(2, Math.round(3 * scaleRatio))
          : Math.max(1, Math.round(2 * scaleRatio));
    const col =
      headDist < 0.14
        ? vfx.bright
        : headDist < 0.48
          ? vfx.mid
          : vfx.deep;
    drawPixelDot(ctx, sx, sy, size, col, vfx.outline);
  }
}

function drawPixelHitSparks(ctx, spec, scaleRatio) {
  const { vfx } = spec;
  const pts = [
    [-16, -64, 3],
    [-22, -52, 2],
    [-13, -44, 2],
  ];
  for (const [px, py, s] of pts) {
    drawPixelDot(ctx, px * scaleRatio, py * scaleRatio, s * scaleRatio, vfx.bright, vfx.outline);
  }
}

function resolveGlovePalette(item) {
  const name = (item?.name || '').toLowerCase();
  const variant = item?.variant || 'base';
  if (variant === 'pyro') return { main: '#f97316', hi: '#fde047', rim: '#7c2d12' };
  if (variant === 'cryo') return { main: '#38bdf8', hi: '#e0f2fe', rim: '#0c4a6e' };
  if (variant === 'arcane') return { main: '#a855f7', hi: '#f3e8ff', rim: '#4c1d95' };
  if (variant === 'venom') return { main: '#22c55e', hi: '#dcfce7', rim: '#14532d' };
  if (name.includes('silk') || name.includes('spell') || name.includes('wrap')) {
    return { main: '#9333ea', hi: '#f5d0fe', rim: '#3b0764' };
  }
  if (name.includes('bracer') || name.includes('marksman') || name.includes('leather')) {
    return { main: '#92400e', hi: '#fbbf24', rim: '#451a03' };
  }
  return { main: '#94a3b8', hi: '#f1f5f9', rim: '#334155' };
}

function resolveBackMantlePalette(classId, chestItem) {
  const base = (HERO_BACK_PALETTES[classId] || HERO_BACK_PALETTES.warrior).cape;
  if (!chestItem) return base;
  const variant = chestItem.variant || 'base';
  const setId = chestItem.setId || '';
  const mythicId = chestItem.mythicEffect?.id || '';
  if (variant === 'pyro' || mythicId === 'emberward' || setId === 'bloodreavers_fury') {
    return { ...base, deep: '#5c1814', mid: '#9a2a1e', hi: '#dc4a2e', trim: '#fbbf24' };
  }
  if (variant === 'cryo' || setId === 'astral_conduit') {
    return { ...base, deep: '#13314d', mid: '#1e507c', hi: '#3882b8', trim: '#bae6fd' };
  }
  if (variant === 'venom' || setId === 'tempest_quiver' || setId === 'alphas_kin') {
    return { ...base, deep: '#143822', mid: '#1f5a35', hi: '#2f824e', trim: '#a3e635' };
  }
  if (variant === 'arcane' || setId === 'coven_of_ruin' || setId === 'stormweavers_regalia') {
    return { ...base, deep: '#2a1548', mid: '#48247a', hi: '#6d39b0', trim: '#e879f9' };
  }
  if (variant === 'holy' || mythicId === 'aegis_bubble' || setId === 'bulwark_of_the_titan') {
    return { ...base, deep: '#5c4716', mid: '#8f6f23', hi: '#c79f38', trim: '#fef08a' };
  }
  if (setId === 'ossuary_sovereign' || setId === 'marrow_harvester') {
    return { ...base, deep: '#1c2b2c', mid: '#2f494a', hi: '#4c7374', trim: '#d6d3d1' };
  }
  return base;
}

/**
 * Draws a crisp 16-bit pixel-art flowing back mantle / shoulder cape / scarf when facing north.
 * Gives the classic Ragnarok Online back-view silhouette while keeping boots and stride readable.
 */
function drawHeroBackMantle(
  ctx,
  classId,
  torsoAnchor,
  drawX,
  drawTopY,
  drawW,
  drawH,
  pose,
  useFlash,
  chestItem,
  baseFlip
) {
  if (!torsoAnchor) return;
  const pal = resolveBackMantlePalette(classId, chestItem);
  const u = Math.max(1, Math.round((drawH / 160) * 1.8));
  const cx = drawX + Math.round(torsoAnchor.fx * drawW);
  const cy = drawTopY + Math.round(torsoAnchor.fy * drawH);
  // In raw sprite space, rear direction is opposite of facing
  const backSign = baseFlip ? 1 : -1;
  const swayDir =
    pose.state === 'dash'
      ? 2.2
      : pose.state === 'walk'
        ? (pose.strideStep === 1 || pose.strideStep === 3 ? 1.4 : 0.6)
        : pose.state === 'attack' || pose.state === 'strike'
          ? 1.8
          : 0;
  const sway = Math.round(swayDir * u) * backSign;

  const isShort = pal.style === 'scarf' || pal.style === 'mantle';
  const topW = Math.round((isShort ? 10 : 11) * u);
  const botW = Math.round((isShort ? 12 : 14) * u);
  const topY = cy - Math.round(9.5 * u);
  const lenH = Math.round((isShort ? 14 : 21) * u);
  const rows = isShort ? 5 : 7;
  const rowH = Math.max(2, Math.round(lenH / rows));

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  if (torsoAnchor.rot) {
    ctx.translate(cx, cy);
    ctx.rotate(torsoAnchor.rot * 0.75);
    ctx.translate(-cx, -cy);
  }

  for (let r = 0; r < rows; r++) {
    const f = r / Math.max(1, rows - 1);
    const rw = Math.round(topW + (botW - topW) * f);
    const rx = Math.round(cx - rw * 0.5 + sway * f * f);
    const ry = topY + r * rowH;

    // Outer pixel outline
    ctx.fillStyle = useFlash ? '#ffffff' : pal.out;
    ctx.fillRect(rx - u, ry - (r === 0 ? u : 0), rw + u * 2, rowH + (r === rows - 1 ? u : 1));

    // Main cloth band
    ctx.fillStyle = useFlash ? '#ffffff' : pal.mid;
    ctx.fillRect(rx, ry, rw, rowH);

    // Side shadow folds for 3D cloth volume
    if (!useFlash) {
      ctx.fillStyle = pal.deep;
      ctx.fillRect(rx, ry, Math.max(u, Math.round(rw * 0.24)), rowH);
      ctx.fillRect(rx + rw - Math.max(u, Math.round(rw * 0.18)), ry, Math.max(u, Math.round(rw * 0.18)), rowH);
      // Center-back vertical crease
      ctx.fillRect(Math.round(rx + rw * 0.48), ry + (r === 0 ? u : 0), u, rowH);

      // Shoulder highlight on upper cape
      if (r <= 1) {
        ctx.fillStyle = pal.hi;
        ctx.fillRect(rx + u * 2, ry, Math.max(u * 2, rw - u * 4), Math.max(1, Math.round(rowH * 0.55)));
      }
      // Trim hem or tattered bottom edge
      if (r === rows - 1) {
        ctx.fillStyle = pal.trim;
        if (pal.style === 'tattered') {
          ctx.fillRect(rx + u, ry + rowH - u, Math.max(u, Math.round(rw * 0.28)), u);
          ctx.fillRect(rx + Math.round(rw * 0.56), ry + rowH - u, Math.max(u, Math.round(rw * 0.28)), u);
        } else {
          ctx.fillRect(rx + u, ry + rowH - u, Math.max(u * 2, rw - u * 2), u);
        }
      }
    }
  }
  ctx.restore();
}

/**
 * Stamps a crisp armored back-of-helmet nape/dome guard over visored helms in Back view
 * so eye slits / faceplates don't appear on the back of the hero's head.
 */
function drawBackHelmGuard(ctx, helmKey, headAnchor, drawX, drawTopY, drawW, drawH, useFlash, helmItem) {
  if (!headAnchor || !BACK_VISOR_GUARD_HELMS.has(helmKey)) return;
  const u = Math.max(1, Math.round((drawH / 160) * 1.8));
  const hx = drawX + Math.round(headAnchor.fx * drawW);
  const hy = drawTopY + Math.round(headAnchor.fy * drawH);
  const variant = helmItem?.variant || 'base';
  const main =
    useFlash
      ? '#ffffff'
      : variant === 'pyro'
        ? '#9a3412'
        : variant === 'cryo'
          ? '#0369a1'
          : variant === 'arcane'
            ? '#6b21a8'
            : variant === 'venom'
              ? '#166534'
              : helmKey === 'helm_bone' || helmKey === 'set_marrow_helm'
                ? '#a8a29e'
                : '#64748b';
  const deep = useFlash ? '#ffffff' : '#1e293b';
  const hi = useFlash ? '#ffffff' : '#cbd5e1';
  const w = Math.round(8.5 * u);
  const h = Math.round(5.5 * u);

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = useFlash ? '#ffffff' : OUTLINE;
  ctx.fillRect(hx - Math.floor(w / 2) - u, hy - Math.floor(h * 0.3) - u, w + u * 2, h + u * 2);
  ctx.fillStyle = main;
  ctx.fillRect(hx - Math.floor(w / 2), hy - Math.floor(h * 0.3), w, h);
  if (!useFlash) {
    ctx.fillStyle = hi;
    ctx.fillRect(hx - Math.floor(w / 2) + u, hy - Math.floor(h * 0.3), Math.max(u, w - u * 2), u);
    ctx.fillStyle = deep;
    ctx.fillRect(hx - Math.floor(w / 2), hy - Math.floor(h * 0.3) + h - u, w, u);
  }
  ctx.restore();
}

function drawGloveCuffs(ctx, handAnchor, drawX, drawTopY, drawW, drawH, useFlash, gloveItem) {
  if (!handAnchor || !gloveItem) return;
  const pal = resolveGlovePalette(gloveItem);
  const unit = Math.max(1, Math.round((drawH / 160) * 1.4));
  const w = Math.max(4, Math.round(unit * 4.2));
  const h = Math.max(3, Math.round(unit * 3.0));
  for (const hPos of [handAnchor.main, handAnchor.off]) {
    if (!hPos) continue;
    const cx = drawX + Math.round(hPos.fx * drawW);
    const cy = drawTopY + Math.round(hPos.fy * drawH);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = useFlash ? '#ffffff' : OUTLINE;
    ctx.fillRect(-Math.floor(w / 2) - 1, -Math.floor(h / 2) - 1, w + 2, h + 2);
    ctx.fillStyle = useFlash ? '#ffffff' : pal.rim;
    ctx.fillRect(-Math.floor(w / 2), -Math.floor(h / 2), w, h);
    ctx.fillStyle = useFlash ? '#ffffff' : pal.main;
    ctx.fillRect(-Math.floor(w / 2), -Math.floor(h / 2), w, Math.max(1, h - 1));
    ctx.fillStyle = useFlash ? '#ffffff' : pal.hi;
    ctx.fillRect(-Math.floor(w / 2) + 1, -Math.floor(h / 2), Math.max(1, w - 2), 1);
    ctx.restore();
  }
}

function drawAnchoredGearSprite(
  ctx,
  spriteKey,
  anchor,
  drawX,
  drawTopY,
  drawW,
  drawH,
  useFlash,
  item = null,
  opts = null
) {
  if (!anchor || !spriteKey) return;
  const wEntry = (opts?.useBackSprite ? getLoadedBackGearSprite(spriteKey) : null) || getLoadedWeaponSprite(spriteKey);
  if (!wEntry) return;
  const meta = GEAR_SPRITE_META[spriteKey] || { gx: 0.20, gy: 0.80, scale: 0.92 };
  const tinted = !useFlash && !meta.noTint ? getTintedGearCanvas(wEntry, item) : null;
  const wImg = useFlash && wEntry.flashCanvas ? wEntry.flashCanvas : tinted || wEntry.img;
  const scaleMult = opts?.scaleMult ?? 1;
  const scale = (drawH / 160) * (meta.scale || 0.92) * scaleMult;
  const srcW = wEntry.img.naturalWidth || wEntry.img.width || 64;
  const srcH = wEntry.img.naturalHeight || wEntry.img.height || 64;
  const trim = meta.useTrimBounds ? getGearTrimBox(wEntry) : null;
  const sx = trim ? trim.x : 0;
  const sy = trim ? trim.y : 0;
  const sw = trim ? trim.w : srcW;
  const sh = trim ? trim.h : srcH;
  const ww = Math.max(8, Math.round(sw * scale));
  const wh = Math.max(8, Math.round(sh * scale));
  const hx = drawX + Math.round(anchor.fx * drawW) + Math.round(opts?.dxPx || 0);
  const hy = drawTopY + Math.round(anchor.fy * drawH) + Math.round(opts?.dyPx || 0);

  let flipX = Boolean(opts?.forceFlipX);
  const baseFlip = Boolean(opts?.baseFlip);
  const activeFacing =
    opts?.useBackSprite && meta.backFacing !== undefined ? meta.backFacing : meta.facing;
  if (activeFacing === 'right' && baseFlip) flipX = !flipX;
  else if (activeFacing === 'left' && !baseFlip) flipX = !flipX;

  let rot = opts?.overrideRot !== undefined ? opts.overrideRot : (anchor.rot || 0) + (opts?.rotOffset || 0);
  if (meta.mirrorBladeWhenBaseFlip && baseFlip && !opts?.isOffHand && opts?.overrideRot === undefined) {
    flipX = !flipX;
    rot += Math.PI * 0.5;
  }

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(hx, hy);
  if (rot) ctx.rotate(rot);
  if (flipX) ctx.scale(-1, 1);
  if (trim) {
    ctx.drawImage(wImg, sx, sy, sw, sh, Math.round(-ww * meta.gx), Math.round(-wh * meta.gy), ww, wh);
  } else {
    ctx.drawImage(wImg, Math.round(-ww * meta.gx), Math.round(-wh * meta.gy), ww, wh);
  }
  if (opts?.muzzleFlash && !useFlash) {
    // Crisp pixel starburst muzzle blast right at the barrel tip!
    const tipX = Math.round(ww * (1 - meta.gx));
    const tipY = Math.round(wh * (0.44 - meta.gy));
    const u = Math.max(2, Math.round(scale * 2.2));
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(tipX - 1, tipY - u * 2, u * 2, u * 4);
    ctx.fillRect(tipX, tipY - u, u * 5, u * 2);
    ctx.fillStyle = '#fde047';
    ctx.fillRect(tipX, tipY - Math.round(u * 1.4), u * 2, Math.round(u * 2.8));
    ctx.fillRect(tipX, tipY - Math.round(u * 0.7), u * 4, Math.round(u * 1.4));
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(tipX, tipY - Math.max(1, Math.round(u * 0.5)), u * 2, Math.max(2, u));
  }
  ctx.restore();
}

/**
 * Tailor-fits a trimmed chest armor/robe model directly across the hero's exact
 * collarbone-to-waist & shoulder-to-shoulder paper-doll anatomy box so equipped
 * armor replaces the torso cleanly instead of floating as a small chest patch.
 */
function drawFittedChestSprite(
  ctx,
  spriteKey,
  torsoAnchor,
  spec,
  drawX,
  drawTopY,
  drawW,
  drawH,
  useFlash,
  item = null,
  opts = null
) {
  if (!torsoAnchor || !spriteKey) return;
  const wEntry = (opts?.useBackSprite ? getLoadedBackGearSprite(spriteKey) : null) || getLoadedWeaponSprite(spriteKey);
  if (!wEntry) return;
  const meta = GEAR_SPRITE_META[spriteKey] || { facing: 'right' };
  const tinted = !useFlash && !meta.noTint ? getTintedGearCanvas(wEntry, item) : null;
  const wImg = useFlash && wEntry.flashCanvas ? wEntry.flashCanvas : tinted || wEntry.img;

  const srcW = wEntry.img.naturalWidth || wEntry.img.width || 64;
  const srcH = wEntry.img.naturalHeight || wEntry.img.height || 64;
  const trim = getGearTrimBox(wEntry);
  const sx = trim ? trim.x : 0;
  const sy = trim ? trim.y : 0;
  const sw = trim ? trim.w : srcW;
  const sh = trim ? trim.h : srcH;

  const uX = drawW / 160;
  const uY = drawH / 160;
  const clip = spec.bodyClip || { neckOff: -25, waistOff: 26, shoulderW: 46 };
  const targetH = Math.max(12, Math.round((clip.waistOff - clip.neckOff + 3) * uY));
  const aspect = sw / Math.max(1, sh);
  const minW = clip.shoulderW * uX;
  const maxW = clip.shoulderW * 1.22 * uX;
  const targetW = Math.max(12, Math.round(Math.max(minW, Math.min(maxW, targetH * aspect))));

  const tx = drawX + Math.round(torsoAnchor.fx * drawW);
  const ty = drawTopY + Math.round(torsoAnchor.fy * drawH);
  const topOffset = Math.round((clip.neckOff - 2) * uY);

  let flipX = Boolean(opts?.forceFlipX);
  const baseFlip = Boolean(opts?.baseFlip);
  const activeFacing =
    opts?.useBackSprite && meta.backFacing !== undefined ? meta.backFacing : meta.facing;
  if (activeFacing === 'right' && baseFlip) flipX = !flipX;
  else if (activeFacing === 'left' && !baseFlip) flipX = !flipX;

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(tx, ty);
  if (torsoAnchor.rot) ctx.rotate(torsoAnchor.rot);
  if (flipX) ctx.scale(-1, 1);
  ctx.drawImage(wImg, sx, sy, sw, sh, -Math.round(targetW * 0.5), topOffset, targetW, targetH);
  ctx.restore();
}

function drawHeroReferenceSprite(ctx, classId, pose, poseInput, options, entry, eq = null) {
  const spec = HERO_REF_SPECS[classId] || HERO_REF_SPECS.warrior;
  const img = entry.img;
  const { frameCount, frameW, frameH } = resolveSpriteFrameLayout(entry, spec);

  const sizePx = options.sizePx || Math.round(62 * HERO_RENDER_SCALE); // 101px default
  const rawRatio = sizePx / 101;
  const scaleRatio =
    rawRatio >= 1 && Math.abs(rawRatio - Math.round(rawRatio)) < 0.08
      ? Math.round(rawRatio)
      : rawRatio;

  const bodyFrac = spec.bodyHeightFrac || 1;
  const drawH = frameCount > 1
    ? Math.max(12, Math.round(sizePx / bodyFrac))
    : Math.max(12, Math.round(frameH * scaleRatio));
  const drawW = frameCount > 1
    ? Math.max(12, Math.round(drawH * (frameW / Math.max(1, frameH))))
    : Math.max(12, Math.round(frameW * scaleRatio));
  const x = Math.round(options.x || 0);
  const y = Math.round(options.y || 0);
  const tClock = poseInput?.time != null ? poseInput.time : options.time || 0;

  const activeStance = poseInput?.motionStance || poseInput?.motionAction || 'none';
  const frameKey =
    poseInput?.animFrame ||
    resolveStripFrameFromState(pose.state, pose.strideStep, pose.t, activeStance);
  const rawIdx = HERO_STRIP_FRAME_INDEX[frameKey] ?? 0;
  const frameIndex = frameCount > 1 ? rawIdx % frameCount : 0;
  const sxSlice = frameIndex * frameW;

  const stanceTf = resolveStanceTransform(activeStance, pose.state, pose.t, tClock, scaleRatio);
  const hasCustomStance =
    activeStance !== 'none' &&
    activeStance !== 'attack' &&
    activeStance !== 'cast' &&
    activeStance !== 'spin' &&
    activeStance !== 'backstep' &&
    activeStance !== 'lunge_forward' &&
    activeStance !== 'cast_raise' &&
    activeStance !== 'spin_360';

  // Crisp discrete integer anchor offsets kept firmly grounded on the floor
  let ox = 0;
  let oy = 0;
  if (hasCustomStance && (pose.state === 'windup' || pose.state === 'strike' || pose.state === 'cast' || pose.state === 'recover')) {
    ox = stanceTf.ox;
    oy = stanceTf.oy;
  } else if (pose.state === 'idle') {
    oy = 0;
  } else if (pose.state === 'walk') {
    if (pose.strideStep === 0) ox = -1;
    else if (pose.strideStep === 1) oy = -1;
    else if (pose.strideStep === 2) ox = 1;
    else oy = -1;
  } else if (pose.state === 'windup') {
    ox = poseInput?.motionAction === 'cast' ? -2 : -3;
    oy = 1;
  } else if (pose.state === 'cast') {
    ox = 2;
    oy = -1;
  } else if (pose.state === 'attack' || pose.state === 'strike') {
    ox = 4;
    oy = 0;
  } else if (pose.state === 'recover') {
    ox = pose.t < 0.55 ? 2 : 0;
  } else if (pose.state === 'dash') {
    ox = 3;
    oy = -1;
  } else if (pose.state === 'hit') {
    ox = -4;
    oy = 0;
  } else if (pose.state === 'stun') {
    ox = Math.floor(tClock / 0.14) % 2 === 0 ? -1 : 1;
    oy = 0;
  }

  const scaledOx = Math.round(ox * scaleRatio);
  const scaledOy = Math.round(oy * scaleRatio);
  const effectiveLift = (pose.zHeight || 0) + (stanceTf.liftPx || 0);

  ctx.save();
  ctx.imageSmoothingEnabled = false;

  // Grounded two-layer floor contact shadow directly beneath the hero's boots
  if (options.drawShadow !== false) {
    const shadowScale = Math.max(0.62, 1 - Math.max(0, effectiveLift + Math.max(0, -oy)) * 0.018);
    const outerRx = Math.max(12, Math.round(sizePx * 0.27 * shadowScale));
    const outerRy = Math.max(5, Math.round(sizePx * 0.105 * shadowScale));
    const innerRx = Math.max(9, Math.round(sizePx * 0.20 * shadowScale));
    const innerRy = Math.max(4, Math.round(sizePx * 0.072 * shadowScale));

    ctx.fillStyle = 'rgba(6, 5, 10, 0.28)';
    ctx.beginPath();
    ctx.ellipse(x + 1, y + 1, outerRx, outerRy, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(4, 3, 8, 0.58)';
    ctx.beginPath();
    ctx.ellipse(x, y, innerRx, innerRy, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const baseAlpha = pose.stealth ? 0.52 : 1;
  const baseY = Math.round(y - effectiveLift * scaleRatio);
  const facingDir = pose.flip ? -1 : 1;
  const rollRot =
    poseInput?.spinTimer > 0 && poseInput?.spinType === 'roll' ? pose.bodyRot || 0 : 0;
  const spinScaleX =
    poseInput?.spinTimer > 0 && poseInput?.spinType === 'horizontal' ? pose.sx : 1;

  const drawBodyAt = (posX, posY, alphaMult, useFlash) => {
    ctx.save();
    ctx.globalAlpha = baseAlpha * alphaMult;
    ctx.imageSmoothingEnabled = false;
    ctx.translate(Math.round(posX), Math.round(posY));
    ctx.scale(facingDir, 1);
    ctx.translate(scaledOx, scaledOy);
    if (rollRot) ctx.rotate(rollRot);
    if (spinScaleX !== 1) ctx.scale(spinScaleX, 1);

    ctx.save();
    if (spec.baseFlip) ctx.scale(-1, 1);
    const drawX = -Math.round(drawW * spec.footFracX);
    // Sink the 3/4 stance slightly so both front and rear soles press directly into the contact shadow
    const groundSinkPx = options.drawShadow !== false ? Math.round(drawH * 0.07) : 2;
    const drawTopY = -drawH + groundSinkPx;
    const isBackView = Boolean(pose.facingBack);
    const dedicatedBackEntry = isBackView ? getLoadedHeroBackRefSprite(classId) : null;
    const activeBaseEntry = dedicatedBackEntry || entry;
    const srcImg = useFlash && activeBaseEntry.flashCanvas ? activeBaseEntry.flashCanvas : activeBaseEntry.img;
    const handAnchor = spec.handAnchors?.[frameIndex] || null;
    const headAnchor = spec.headAnchors?.[frameIndex] || null;
    const torsoAnchor = spec.torsoAnchors?.[frameIndex] || null;
    const amuletAnchor = spec.amuletAnchors?.[frameIndex] || null;
    const backAnchor = spec.backAnchors?.[frameIndex] || null;
    const hasEqObj = Boolean(eq && typeof eq === 'object');
    const mainItem = hasEqObj ? eq.MainHand || null : null;
    const offItem = hasEqObj ? eq.OffHand || null : null;
    const helmItem = hasEqObj ? eq.Helmet || null : null;
    const chestItem = hasEqObj ? eq.Chest || null : null;
    const amuletItem = hasEqObj ? eq.Amulet || null : null;
    const gloveItem = hasEqObj ? eq.Gloves || null : null;

    const showMainWeapon = Boolean(handAnchor?.main && (hasEqObj ? mainItem : true));
    const showOffWeapon = Boolean((handAnchor?.off || backAnchor) && (hasEqObj ? offItem : true));
    const showHelmet = Boolean(headAnchor && helmItem);
    const showChest = Boolean(torsoAnchor && chestItem);
    // Amulets rest on the chest and are naturally occluded when facing away from the camera
    const showAmulet = Boolean(!isBackView && amuletAnchor && amuletItem);

    const mainKey = showMainWeapon ? resolveEquippedGearSpriteKey(mainItem, 'MainHand', classId) : null;
    const offKey = showOffWeapon ? resolveEquippedGearSpriteKey(offItem, 'OffHand', classId) : null;
    const helmKey = showHelmet ? resolveEquippedGearSpriteKey(helmItem, 'Helmet', classId) : null;
    const chestKey = showChest ? resolveEquippedGearSpriteKey(chestItem, 'Chest', classId) : null;
    const amuletKey = showAmulet ? resolveEquippedGearSpriteKey(amuletItem, 'Amulet', classId) : null;
    const helmHeadMask = helmKey ? GEAR_SPRITE_META[helmKey]?.headMask || 'none' : 'none';
    const chestMeta = chestKey ? GEAR_SPRITE_META[chestKey] : null;
    const chestSpriteReady = Boolean(
      showChest &&
        chestKey &&
        ((isBackView && getLoadedBackGearSprite(chestKey)) || getLoadedWeaponSprite(chestKey))
    );
    const heroBaseImg = isBackView
      ? dedicatedBackEntry
        ? helmHeadMask !== 'none'
          ? getHelmMaskedHeroCanvas(dedicatedBackEntry, spec, helmHeadMask, useFlash) || srcImg
          : srcImg
        : getBackViewHeroCanvas(entry, spec, classId, helmHeadMask, useFlash) || srcImg
      : helmHeadMask !== 'none'
        ? getHelmMaskedHeroCanvas(entry, spec, helmHeadMask, useFlash) || srcImg
        : srcImg;
    // Paper-doll part-clipping: clip out default shirt torso & isolate Head+Neck so equipped
    // chest armor slots seamlessly between legs/arms and head/collar!
    const usePaperdollChest = Boolean(chestSpriteReady && (!isBackView || dedicatedBackEntry));
    const paperdollParts = usePaperdollChest
      ? getPaperdollHeroParts(
          activeBaseEntry,
          heroBaseImg,
          spec,
          helmHeadMask,
          Boolean(chestMeta?.hasOpenNeck),
          useFlash
        )
      : null;

    const offMeta = offKey ? GEAR_SPRITE_META[offKey] : null;
    const isBackOffhand = Boolean(offMeta?.isBack);
    const offInFront = Boolean(!isBackOffhand && (offMeta?.isShield || offMeta?.isUpright || handAnchor?.off?.behind === false));
    // If Warrior (or another shield-default class) dual-wields a 1H sword/axe in OffHand, angle it outward like a held weapon
    const offRotOffset =
      offKey && !offMeta?.isUpright && !offMeta?.isBack && (handAnchor?.off?.rot || 0) === 0
        ? spec.baseFlip
          ? 1.65
          : -1.45
        : 0;
    const offFloatDy = offMeta?.isFloating ? Math.round(Math.sin(tClock * 3.6) * 2 * scaleRatio) : 0;

    const mainMeta = mainKey ? GEAR_SPRITE_META[mainKey] : null;
    const isHoldingRifle = Boolean(mainMeta?.isRifle);
    const isHoldingBow = Boolean(mainMeta?.isBow);

    const drawMainWeaponLayer = () => {
      if (!showMainWeapon || !mainKey) return;
      if (isHoldingRifle) {
        const isRifleStance = activeStance === 'rifle_auto';
        const isFiring = isRifleStance && (pose.state === 'attack' || pose.state === 'strike');
        const isHoldAim = isRifleStance && pose.state === 'recover' && pose.t < 0.80;
        const isLowering = isRifleStance && pose.state === 'recover' && pose.t >= 0.80 && pose.t < 0.90;
        // Aim slightly upward into the screen when facing north-back
        const backAimPitch = isBackView ? -0.16 : 0;
        const backAimLift = isBackView ? -Math.round(drawH * 0.03) : 0;
        let rifleRot;
        let rifleDx;
        let rifleDy;
        if (isFiring) {
          const kick = Math.max(0, 1 - pose.t * 1.65);
          rifleRot = backAimPitch - 0.095 * kick;
          rifleDx = -Math.round(drawW * 0.07) - Math.round(4 * kick * scaleRatio);
          rifleDy = -Math.round(drawH * 0.01) + backAimLift;
        } else if (isHoldAim) {
          rifleRot = backAimPitch;
          rifleDx = -Math.round(drawW * 0.07);
          rifleDy = -Math.round(drawH * 0.01) + backAimLift;
        } else if (isLowering) {
          const lowerT = clamp01((pose.t - 0.80) / 0.10);
          rifleRot = backAimPitch + 0.22 * lowerT;
          rifleDx = -Math.round(drawW * (0.07 + 0.01 * lowerT));
          rifleDy = Math.round(drawH * (-0.01 + 0.03 * lowerT)) + backAimLift;
        } else {
          const walkBob =
            pose.state === 'walk' && (pose.strideStep === 1 || pose.strideStep === 3)
              ? Math.round(1.5 * scaleRatio)
              : 0;
          rifleRot = isBackView ? 0.18 : 0.34;
          rifleDx = -Math.round(drawW * 0.08);
          rifleDy = Math.round(drawH * (isBackView ? 0.01 : 0.04)) + walkBob;
        }
        drawAnchoredGearSprite(ctx, mainKey, handAnchor.main, drawX, drawTopY, drawW, drawH, useFlash, mainItem, {
          baseFlip: spec.baseFlip,
          overrideRot: spec.baseFlip ? -rifleRot : rifleRot,
          dxPx: spec.baseFlip ? -rifleDx : rifleDx,
          dyPx: rifleDy,
          muzzleFlash: isFiring && pose.t < 0.58,
        });
      } else if (isHoldingBow) {
        const bowBase = mainMeta.isUprightBow ? 0 : (mainMeta.bowBaseRot ?? -0.74);
        const frameTilt =
          frameIndex === 3 ? -0.04 : frameIndex === 4 ? -0.02 : frameIndex === 5 ? 0.19 : 0;
        const bowScreenRot = bowBase + frameTilt + stanceTf.mainRot + (isBackView ? -0.14 : 0);
        drawAnchoredGearSprite(ctx, mainKey, handAnchor.main, drawX, drawTopY, drawW, drawH, useFlash, mainItem, {
          baseFlip: spec.baseFlip,
          overrideRot: spec.baseFlip ? -bowScreenRot : bowScreenRot,
          dxPx: spec.baseFlip ? -stanceTf.mainDx : stanceTf.mainDx,
          dyPx: stanceTf.mainDy + (isBackView ? -Math.round(2 * scaleRatio) : 0),
        });
      } else {
        drawAnchoredGearSprite(ctx, mainKey, handAnchor.main, drawX, drawTopY, drawW, drawH, useFlash, mainItem, {
          baseFlip: spec.baseFlip,
          rotOffset: (spec.baseFlip ? -stanceTf.mainRot : stanceTf.mainRot) + (isBackView ? (spec.baseFlip ? 0.14 : -0.14) : 0),
          dxPx: spec.baseFlip ? -stanceTf.mainDx : stanceTf.mainDx,
          dyPx: stanceTf.mainDy + (isBackView ? -Math.round(2 * scaleRatio) : 0),
        });
      }
    };

    const drawOffHandLayer = () => {
      if (!showOffWeapon || !handAnchor?.off || isBackOffhand) return;
      drawAnchoredGearSprite(ctx, offKey, handAnchor.off, drawX, drawTopY, drawW, drawH, useFlash, offItem, {
        baseFlip: spec.baseFlip,
        isOffHand: true,
        useBackSprite: isBackView,
        rotOffset: offRotOffset + (spec.baseFlip ? -stanceTf.offRot : stanceTf.offRot),
        dxPx: spec.baseFlip ? -stanceTf.offDx : stanceTf.offDx,
        dyPx: offFloatDy + stanceTf.offDy + (isBackView ? -Math.round(2 * scaleRatio) : 0),
      });
    };

    if (isBackView) {
      // === 3/4 BACK VIEW DEPTH ORDER (Paper-doll part-clipped compositing) ===
      // 1. Weapons, shields (interior rear view), & hands reach forward-away BEHIND the hero's back silhouette
      drawOffHandLayer();
      drawMainWeaponLayer();
      if (gloveItem) {
        drawGloveCuffs(ctx, handAnchor, drawX, drawTopY, drawW, drawH, useFlash, gloveItem);
      }

      // 2. Hero Back body (clipped to legs + arms when chest armor is equipped)
      ctx.drawImage(
        paperdollParts ? paperdollParts.bodyCanvas : heroBaseImg,
        sxSlice,
        0,
        frameW,
        frameH,
        drawX,
        drawTopY,
        drawW,
        drawH
      );

      // 3. Tailor-fitted collar-to-waist rear chest armor / cape / backplate
      if (showChest && chestKey) {
        drawFittedChestSprite(ctx, chestKey, torsoAnchor, spec, drawX, drawTopY, drawW, drawH, useFlash, chestItem, {
          baseFlip: spec.baseFlip,
          useBackSprite: true,
        });
      }

      // 3b. Clipped Back-of-Head & Nape stamped cleanly ON TOP of the armor collar
      if (paperdollParts) {
        ctx.drawImage(
          paperdollParts.headCanvas,
          sxSlice,
          0,
          frameW,
          frameH,
          drawX,
          drawTopY,
          drawW,
          drawH
        );
      }

      // 4. Procedural back mantle fallback only while a dedicated rear strip is still loading
      if (!dedicatedBackEntry) {
        drawHeroBackMantle(ctx, classId, torsoAnchor, drawX, drawTopY, drawW, drawH, pose, useFlash, chestItem, spec.baseFlip);
      }

      // 5. Back-mounted quiver (rear-view seam & strap) ON TOP OF THE BACK/CLOAK in back view!
      if (showOffWeapon && isBackOffhand && backAnchor) {
        const quiverBackAnchor = {
          fx: torsoAnchor ? torsoAnchor.fx + (spec.baseFlip ? 0.03 : -0.03) : backAnchor.fx,
          fy: torsoAnchor ? torsoAnchor.fy - 0.04 : backAnchor.fy,
          rot: spec.baseFlip ? 0.28 : -0.28,
        };
        drawAnchoredGearSprite(ctx, offKey, quiverBackAnchor, drawX, drawTopY, drawW, drawH, useFlash, offItem, {
          baseFlip: spec.baseFlip,
          useBackSprite: true,
          forceFlipX: false,
        });
      }

      // 6. Dedicated rear-view helmet (procedural nape-guard fallback only while loading)
      if (showHelmet && helmKey) {
        drawAnchoredGearSprite(ctx, helmKey, headAnchor, drawX, drawTopY, drawW, drawH, useFlash, helmItem, {
          baseFlip: spec.baseFlip,
          useBackSprite: true,
        });
        if (!getLoadedBackGearSprite(helmKey)) {
          drawBackHelmGuard(ctx, helmKey, headAnchor, drawX, drawTopY, drawW, drawH, useFlash, helmItem);
        }
      }
    } else {
      // === 3/4 FRONT VIEW DEPTH ORDER (Paper-doll part-clipped compositing) ===
      // 1. Back-mounted quiver or behind-body offhand
      if (showOffWeapon && isBackOffhand && backAnchor) {
        drawAnchoredGearSprite(ctx, offKey, backAnchor, drawX, drawTopY, drawW, drawH, useFlash, offItem, {
          baseFlip: spec.baseFlip,
          forceFlipX: true,
        });
      } else if (showOffWeapon && !offInFront && handAnchor?.off) {
        drawOffHandLayer();
      }

      // 2. Hero Front body (clipped to legs + arms when chest armor is equipped)
      ctx.drawImage(
        paperdollParts ? paperdollParts.bodyCanvas : heroBaseImg,
        sxSlice,
        0,
        frameW,
        frameH,
        drawX,
        drawTopY,
        drawW,
        drawH
      );

      // 3. Tailor-fitted collar-to-waist front chest armor
      if (showChest && chestKey) {
        drawFittedChestSprite(ctx, chestKey, torsoAnchor, spec, drawX, drawTopY, drawW, drawH, useFlash, chestItem, {
          baseFlip: spec.baseFlip,
        });
      }

      // 3b. Clipped Foreground Hands & Head/Neck stamped cleanly ON TOP of the armor edges/collar
      if (paperdollParts) {
        if (paperdollParts.handsCanvas) {
          ctx.drawImage(
            paperdollParts.handsCanvas,
            sxSlice,
            0,
            frameW,
            frameH,
            drawX,
            drawTopY,
            drawW,
            drawH
          );
        }
        ctx.drawImage(
          paperdollParts.headCanvas,
          sxSlice,
          0,
          frameW,
          frameH,
          drawX,
          drawTopY,
          drawW,
          drawH
        );
      }

      // 4. Amulet pendant at neckline
      if (showAmulet && amuletKey) {
        drawAnchoredGearSprite(ctx, amuletKey, amuletAnchor, drawX, drawTopY, drawW, drawH, useFlash, amuletItem, {
          baseFlip: spec.baseFlip,
        });
      }

      // 5. Helmet / Beret / Crown / Bone Diadem
      if (showHelmet && helmKey) {
        drawAnchoredGearSprite(ctx, helmKey, headAnchor, drawX, drawTopY, drawW, drawH, useFlash, helmItem, {
          baseFlip: spec.baseFlip,
        });
      }

      // 6. Gloves wrist cuffs
      if (gloveItem) {
        drawGloveCuffs(ctx, handAnchor, drawX, drawTopY, drawW, drawH, useFlash, gloveItem);
      }

      // 7. MainHand weapon
      drawMainWeaponLayer();

      // 8. Foreground OffHand (Shield / Aegis / Focus / Grimoire / Relic / Dual-wield)
      if (showOffWeapon && offInFront && handAnchor?.off) {
        drawOffHandLayer();
      }
    }
    ctx.restore();

    // Procedural windup anticipation, release slash/cast bursts, and hit impact sparks
    if (!useFlash && alphaMult >= 0.99 && !isHoldingRifle) {
      ctx.save();
      if (isBackView) ctx.translate(0, -Math.round(5 * scaleRatio));
      if (pose.state === 'windup') {
        drawPixelWindupCue(ctx, spec, scaleRatio, poseInput?.motionAction === 'cast', pose.t, activeStance);
      } else if (
        pose.state === 'attack' ||
        pose.state === 'strike' ||
        pose.state === 'cast' ||
        (pose.state === 'recover' && pose.t < 0.35 && poseInput?.motionAction !== 'backstep')
      ) {
        drawPixelCombatActionCue(ctx, spec, scaleRatio, pose, poseInput);
      }
      ctx.restore();
    } else if (useFlash && (pose.state === 'hit' || pose.hitFlash)) {
      drawPixelHitSparks(ctx, spec, scaleRatio);
    }

    ctx.restore();
  };

  // Dash or high-velocity stance ghost afterimage behind travel direction
  if (pose.state === 'dash') {
    drawBodyAt(x - facingDir * Math.round(9 * scaleRatio), baseY, 0.28, false);
  } else if (stanceTf.afterimageDx) {
    drawBodyAt(x + facingDir * Math.round(stanceTf.afterimageDx * scaleRatio), baseY, 0.26, false);
  }

  drawBodyAt(x, baseY, 1, Boolean(pose.hitFlash || pose.state === 'hit'));

  // Orbiting pixel stun stars when stunned
  if (pose.state === 'stun') {
    const starY = baseY - drawH + Math.round(6 * scaleRatio);
    for (let i = 0; i < 2; i++) {
      const a = tClock * 5.2 + i * Math.PI;
      const sx = Math.round(x + Math.cos(a) * Math.round(15 * scaleRatio));
      const sy = Math.round(starY + Math.sin(a) * Math.round(4 * scaleRatio));
      drawPixelDot(ctx, sx, sy, 3, i === 0 ? '#fde047' : '#ffffff', OUTLINE);
    }
  }

  ctx.restore();
}

/**
 * Draws the 3/4 isometric pixel-art hero sprite strip with integer-snapped
 * scaling (imageSmoothingEnabled = false), 7-slot visual equipment overlays,
 * grounded contact shadow, and combat VFX cues.
 */
export function drawHeroArticulated(ctx, classId, poseInput = {}, eq = null, options = {}) {
  const id = classId === 'hero' ? 'warrior' : (classId || 'warrior');
  const pose = computeHeroPose(poseInput, options.time || 0, options);

  warmHeroRefSprites();
  const refEntry = getLoadedHeroRefSprite(id);
  if (refEntry) {
    drawHeroReferenceSprite(ctx, id, pose, poseInput, options, refEntry, eq);
    return;
  }

  // Brief grounded shadow placeholder while the PNG strip finishes loading
  if (options.drawShadow !== false) {
    const sizePx = options.sizePx || Math.round(62 * HERO_RENDER_SCALE);
    const x = Math.round(options.x || 0);
    const y = Math.round(options.y || 0);
    ctx.save();
    ctx.fillStyle = 'rgba(8, 6, 12, 0.42)';
    ctx.beginPath();
    ctx.ellipse(x, y + 2, Math.round(sizePx * 0.3), Math.round(sizePx * 0.14), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

/**
 * Renders a crisp centered UI thumbnail for any selectable hero class.
 */
export function drawHeroThumb(canvas, classId) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const id = classId === 'hero' ? 'warrior' : (classId || 'warrior');
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingEnabled = false;

  warmHeroRefSprites();
  const refEntry = getLoadedHeroRefSprite(id);
  if (refEntry) {
    const img = refEntry.img;
    const spec = HERO_REF_SPECS[id];
    const { frameW, frameH } = resolveSpriteFrameLayout(refEntry, spec);
    const pad = 4;
    const availW = Math.max(12, canvas.width - pad * 2);
    const availH = Math.max(12, canvas.height - pad * 2);
    const fit = Math.min(availW / frameW, availH / frameH);
    const dw = Math.max(1, Math.round(frameW * fit));
    const dh = Math.max(1, Math.round(frameH * fit));
    const dx = Math.floor((canvas.width - dw) / 2);
    const dy = Math.floor((canvas.height - dh) / 2);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    if (spec?.baseFlip) {
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(img, 0, 0, frameW, frameH, dx, dy, dw, dh);
    ctx.restore();
    return;
  }

  queueHeroThumbCallback(id, () => {
    drawHeroThumb(canvas, classId);
  });
}
