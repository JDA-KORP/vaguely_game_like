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
  helm_iron: { gx: 0.48, gy: 0.50, dy: 1.0, scale: 0.94, isHelm: true, useTrimBounds: true, headMask: 'crown', facing: 'left', backFacing: 'left' },
  helm_beret: { gx: 0.44, gy: 0.88, dy: -2.0, backGx: 0.48, scale: 0.88, isHelm: true, useTrimBounds: true, headMask: 'brow', facing: 'right', backFacing: 'left' },
  helm_crown: { gx: 0.50, gy: 0.92, dy: -1.5, scale: 0.72, isHelm: true, useTrimBounds: true, headMask: 'brow', facing: 'right' },
  helm_bone: { gx: 0.50, gy: 0.56, dy: 1.0, scale: 0.92, isHelm: true, useTrimBounds: true, headMask: 'crown', facing: 'right' },
  chest_plate: { gx: 0.50, gy: 0.46, scale: 0.88, isChest: true, facing: 'right', chestRig: { mode: 'pauldron', splitL: 0.24, splitR: 0.76, sleeveBot: 0.52 } },
  chest_mantle: { gx: 0.50, gy: 0.46, scale: 0.88, isChest: true, facing: 'right', chestRig: { mode: 'draped', splitL: 0.25, splitR: 0.76, sleeveBot: 0.58 } },
  chest_robe: { gx: 0.50, gy: 0.46, scale: 0.88, isChest: true, facing: 'right', chestRig: { mode: 'draped', splitL: 0.27, splitR: 0.78, sleeveBot: 0.62 } },
  chest_shadow: { gx: 0.50, gy: 0.46, scale: 0.88, isChest: true, facing: 'right', chestRig: { mode: 'pauldron', splitL: 0.26, splitR: 0.76, sleeveBot: 0.52 } },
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
  // Bespoke 64x64 Helmets (calibrated per silhouette: crowns/circlets seated on forehead, open helms framing eyes, full helms sealed to collar)
  mythic_crown_frostward: { gx: 0.50, gy: 0.92, dy: -1.5, scale: 0.46, isHelm: true, useTrimBounds: true, headMask: 'brow', facing: 'right', noTint: true },
  mythic_stormcaller_crest: { gx: 0.53, gy: 0.58, dy: 1.5, backGx: 0.50, scale: 0.66, isHelm: true, useTrimBounds: true, headMask: 'crown', facing: 'right', noTint: true },
  set_astral_helm: { gx: 0.50, gy: 0.76, dy: -1.0, scale: 0.45, isHelm: true, useTrimBounds: true, headMask: 'brow', facing: 'right', noTint: true },
  set_ossuary_helm: { gx: 0.50, gy: 0.92, dy: -1.5, scale: 0.46, isHelm: true, useTrimBounds: true, headMask: 'brow', facing: 'right', noTint: true },
  set_marrow_helm: { gx: 0.50, gy: 0.52, dy: 4.0, scale: 0.64, isHelm: true, useTrimBounds: true, headMask: 'full', facing: 'right', noTint: true },
  set_titan_helm: { gx: 0.50, gy: 0.52, dy: 2.5, scale: 0.58, isHelm: true, useTrimBounds: true, headMask: 'full', facing: 'left', backFacing: 'left', noTint: true },
  set_bloodreaver_helm: { gx: 0.50, gy: 0.62, dy: 2.0, scale: 0.68, isHelm: true, useTrimBounds: true, headMask: 'crown', facing: 'right', noTint: true },
  set_alphas_helm: { gx: 0.50, gy: 0.59, dy: 2.2, scale: 0.68, isHelm: true, useTrimBounds: true, headMask: 'crown', facing: 'right', noTint: true },
  set_tempest_helm: { gx: 0.45, gy: 0.56, dy: 2.2, backGx: 0.55, scale: 0.70, isHelm: true, useTrimBounds: true, headMask: 'crown', facing: 'right', noTint: true },
  set_coven_helm: { gx: 0.50, gy: 0.84, dy: -2.0, scale: 0.64, isHelm: true, useTrimBounds: true, headMask: 'brow', facing: 'left', backFacing: 'left', noTint: true },
  set_stormweaver_helm: { gx: 0.50, gy: 0.92, dy: -1.5, scale: 0.46, isHelm: true, useTrimBounds: true, headMask: 'brow', facing: 'right', noTint: true },
  // Bespoke 64x64 Chests (articulated torso core + shoulder-pivoted sleeves/pauldrons)
  mythic_aegis_undying: { gx: 0.50, gy: 0.47, scale: 0.74, isChest: true, facing: 'right', noTint: true, chestRig: { mode: 'pauldron', splitL: 0.28, splitR: 0.72, sleeveBot: 0.52 } },
  mythic_cinderheart_cuirass: { gx: 0.50, gy: 0.47, scale: 0.74, isChest: true, facing: 'right', noTint: true, chestRig: { mode: 'pauldron', splitL: 0.26, splitR: 0.74, sleeveBot: 0.52 } },
  set_astral_chest: { gx: 0.50, gy: 0.47, scale: 0.74, isChest: true, facing: 'right', noTint: true, chestRig: { mode: 'fullRobe', splitL: 0.27, splitR: 0.73, sleeveBot: 0.75 } },
  set_ossuary_chest: { gx: 0.50, gy: 0.47, scale: 0.76, isChest: true, facing: 'right', noTint: true, chestRig: { mode: 'none' } },
  set_marrow_chest: { gx: 0.50, gy: 0.47, scale: 0.74, isChest: true, facing: 'right', noTint: true, chestRig: { mode: 'full', splitL: 0.25, splitR: 0.75, sleeveBot: 0.84 } },
  set_titan_chest: { gx: 0.50, gy: 0.47, scale: 0.74, isChest: true, facing: 'right', noTint: true, chestRig: { mode: 'pauldron', splitL: 0.24, splitR: 0.76, sleeveBot: 0.54 } },
  set_bloodreaver_chest: { gx: 0.50, gy: 0.47, scale: 0.74, isChest: true, facing: 'right', noTint: true, chestRig: { mode: 'pauldron', splitL: 0.26, splitR: 0.74, sleeveBot: 0.56 } },
  set_alphas_chest: { gx: 0.50, gy: 0.47, scale: 0.74, isChest: true, facing: 'right', noTint: true, chestRig: { mode: 'draped', splitL: 0.25, splitR: 0.75, sleeveBot: 0.56 } },
  set_tempest_chest: { gx: 0.50, gy: 0.47, scale: 0.74, isChest: true, facing: 'right', noTint: true, chestRig: { mode: 'pauldron', splitL: 0.26, splitR: 0.74, sleeveBot: 0.60 } },
  set_coven_chest: { gx: 0.50, gy: 0.47, scale: 0.74, isChest: true, hasOpenNeck: true, facing: 'right', noTint: true, chestRig: { mode: 'full', splitL: 0.25, splitR: 0.75, sleeveBot: 0.84 } },
  set_stormweaver_chest: { gx: 0.50, gy: 0.47, scale: 0.74, isChest: true, facing: 'right', noTint: true, chestRig: { mode: 'fullRobe', splitL: 0.27, splitR: 0.73, sleeveBot: 0.75 } },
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

/**
 * @deprecated Legacy per-class static front/back pin arrays (`handAnchors`, `headAnchors`,
 * `torsoAnchors`, `amuletAnchors`, `backHeadAnchors`, `backTorsoAnchors`, `backHandAnchors`)
 * are retained strictly for transitional migration (`migrateLegacyHeroSpecsToManifest`) and
 * the Canvas 2D / portrait / rollback stamp fallback path (`drawHeroArticulated`).
 *
 * Single source of truth for WebGL/PixiJS character & equipment rendering is now
 * `UnifiedSocketManifest` in `arena/src/rig/types.ts` & `arena/src/rig/manifest.ts`.
 * Do NOT add new static front/back pin arrays here; author unified `(buildId, animName, frameIndex)`
 * socket frames and pre-split armor slot packs (`arena/src/rig/README.md`) instead.
 */
const HERO_REF_SPECS = {
  warrior: {
    footFracX: 0.5,
    baseFlip: true,
    frames: 6,
    bodyHeightFrac: 0.875,
    shadowWidthFrac: 0.35,
    chestScale: 0.96,
    headMaskBox: { frontRx: 13, backRx: 15, topY: -17, botY: 8, crownCutY: -4 },
    bodyClip: { neckOff: -25, waistOff: 26, shoulderW: 41, torsoW: 34, clipRx: 15, headCutOff: 13 },
    forearmCapsules: {
      2: [0.33, 0.43, 0.55, 0.39, 7.5],
    },
    archetype: 'melee',
    vfx: { outline: '#090a10', deep: '#c2410c', mid: '#f97316', bright: '#fde047' },
    /** @deprecated Use `UnifiedSocketManifest.animations[buildId][animName][frameIndex].slots` (`arena/src/rig/types.ts`). */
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
      { main: { fx: 0.14, fy: 0.57, rot: -2.25 }, off: { fx: 0.82, fy: 0.325, rot: 0, behind: false } },
      // 5: hit
      { main: { fx: 0.26, fy: 0.35, rot: -1.15 }, off: { fx: 0.55, fy: 0.45, rot: 0, behind: false } },
    ],
    headAnchors: [
      { fx: 0.480, fy: 0.156, rot: 0 },
      { fx: 0.482, fy: 0.160, rot: -0.02 },
      { fx: 0.458, fy: 0.156, rot: 0.02 },
      { fx: 0.474, fy: 0.162, rot: 0.04 },
      { fx: 0.368, fy: 0.175, rot: -0.14 },
      { fx: 0.608, fy: 0.176, rot: 0.12 },
    ],
    torsoAnchors: [
      { fx: 0.485, fy: 0.385, rot: 0 },
      { fx: 0.496, fy: 0.392, rot: -0.03 },
      { fx: 0.476, fy: 0.392, rot: 0.03 },
      { fx: 0.486, fy: 0.390, rot: 0.04 },
      { fx: 0.515, fy: 0.405, rot: -0.22 },
      { fx: 0.555, fy: 0.390, rot: 0.14 },
    ],
    amuletAnchors: [
      { fx: 0.478, fy: 0.258, rot: 0 },
      { fx: 0.486, fy: 0.264, rot: -0.02 },
      { fx: 0.464, fy: 0.262, rot: 0.02 },
      { fx: 0.478, fy: 0.264, rot: 0.04 },
      { fx: 0.415, fy: 0.278, rot: -0.18 },
      { fx: 0.578, fy: 0.272, rot: 0.12 },
    ],
    backHeadAnchors: [
      { fx: 0.480, fy: 0.160, rot: 0 },
      { fx: 0.498, fy: 0.160, rot: -0.02 },
      { fx: 0.498, fy: 0.160, rot: 0.02 },
      { fx: 0.518, fy: 0.195, rot: 0.06 },
      { fx: 0.475, fy: 0.162, rot: -0.10 },
      { fx: 0.625, fy: 0.188, rot: 0.22 },
    ],
    backTorsoAnchors: [
      { fx: 0.490, fy: 0.390, rot: 0 },
      { fx: 0.518, fy: 0.382, rot: -0.03 },
      { fx: 0.514, fy: 0.384, rot: 0.03 },
      { fx: 0.502, fy: 0.405, rot: 0.06 },
      { fx: 0.565, fy: 0.402, rot: -0.14 },
      { fx: 0.485, fy: 0.398, rot: 0.24 },
    ],
    backHandAnchors: [
      // 0: idle (matching original warrior_back_strip6.webp swinging arm on screen-left)
      { main: { fx: 0.29, fy: 0.56, rot: -1.35 }, off: { fx: 0.68, fy: 0.55, rot: 0, behind: false } },
      // 1: walk_a
      { main: { fx: 0.32, fy: 0.53, rot: -1.25 }, off: { fx: 0.68, fy: 0.55, rot: 0, behind: false } },
      // 2: walk_b
      { main: { fx: 0.30, fy: 0.50, rot: -1.10 }, off: { fx: 0.67, fy: 0.51, rot: 0, behind: false } },
      // 3: windup
      { main: { fx: 0.34, fy: 0.18, rot: -0.35 }, off: { fx: 0.70, fy: 0.41, rot: 0, behind: false } },
      // 4: action
      { main: { fx: 0.145, fy: 0.242, rot: -2.05 }, off: { fx: 0.71, fy: 0.42, rot: 0, behind: false } },
      // 5: hit
      { main: { fx: 0.16, fy: 0.52, rot: -1.15 }, off: { fx: 0.84, fy: 0.33, rot: 0, behind: false } },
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
    bodyClip: { neckOff: -26, waistOff: 27, shoulderW: 46, torsoW: 34, clipRx: 15, headCutOff: 14 },
    archetype: 'melee',
    vfx: { outline: '#090a10', deep: '#b45309', mid: '#facc15', bright: '#fef9c3' },
    handAnchors: [
      // 0: idle
      { main: { fx: 0.692, fy: 0.508, rot: 0.10 }, off: { fx: 0.362, fy: 0.551, rot: 0, behind: false } },
      // 1: walk_a
      { main: { fx: 0.712, fy: 0.511, rot: 0.12 }, off: { fx: 0.345, fy: 0.535, rot: 0, behind: false } },
      // 2: walk_b
      { main: { fx: 0.676, fy: 0.485, rot: 0.12 }, off: { fx: 0.360, fy: 0.520, rot: 0, behind: false } },
      // 3: windup
      { main: { fx: 0.667, fy: 0.137, rot: -1.15 }, off: { fx: 0.410, fy: 0.395, rot: 0, behind: false } },
      // 4: action
      { main: { fx: 0.945, fy: 0.513, rot: 0.65 }, off: { fx: 0.420, fy: 0.395, rot: 0, behind: false } },
      // 5: hit
      { main: { fx: 0.812, fy: 0.356, rot: -0.25 }, off: { fx: 0.580, fy: 0.390, rot: 0, behind: false } },
    ],
    headAnchors: [
      { fx: 0.520, fy: 0.168, rot: 0 },
      { fx: 0.526, fy: 0.168, rot: 0.02 },
      { fx: 0.526, fy: 0.172, rot: -0.02 },
      { fx: 0.534, fy: 0.188, rot: -0.03 },
      { fx: 0.702, fy: 0.214, rot: 0.16 },
      { fx: 0.630, fy: 0.186, rot: -0.08 },
    ],
    torsoAnchors: [
      { fx: 0.505, fy: 0.405, rot: 0 },
      { fx: 0.498, fy: 0.405, rot: 0.03 },
      { fx: 0.494, fy: 0.405, rot: -0.02 },
      { fx: 0.515, fy: 0.412, rot: -0.04 },
      { fx: 0.580, fy: 0.422, rot: 0.24 },
      { fx: 0.562, fy: 0.406, rot: -0.08 },
    ],
    amuletAnchors: [
      { fx: 0.514, fy: 0.280, rot: 0 },
      { fx: 0.512, fy: 0.280, rot: 0.02 },
      { fx: 0.510, fy: 0.282, rot: -0.02 },
      { fx: 0.526, fy: 0.292, rot: -0.03 },
      { fx: 0.648, fy: 0.312, rot: 0.18 },
      { fx: 0.594, fy: 0.288, rot: -0.08 },
    ],
    backHeadAnchors: [
      { fx: 0.505, fy: 0.168, rot: 0 },
      { fx: 0.528, fy: 0.168, rot: 0.02 },
      { fx: 0.512, fy: 0.168, rot: -0.02 },
      { fx: 0.508, fy: 0.194, rot: -0.04 },
      { fx: 0.618, fy: 0.210, rot: 0.12 },
      { fx: 0.408, fy: 0.194, rot: -0.20 },
    ],
    backTorsoAnchors: [
      { fx: 0.495, fy: 0.405, rot: 0 },
      { fx: 0.512, fy: 0.408, rot: 0.02 },
      { fx: 0.490, fy: 0.402, rot: -0.02 },
      { fx: 0.520, fy: 0.414, rot: -0.05 },
      { fx: 0.534, fy: 0.408, rot: 0.16 },
      { fx: 0.575, fy: 0.398, rot: -0.22 },
    ],
    backHandAnchors: [
      // 0: idle
      { main: { fx: 0.672, fy: 0.542, rot: 0.10 }, off: { fx: 0.374, fy: 0.540, rot: 0, behind: true } },
      // 1: walk_a
      { main: { fx: 0.693, fy: 0.569, rot: 0.12 }, off: { fx: 0.351, fy: 0.453, rot: 0, behind: true } },
      // 2: walk_b
      { main: { fx: 0.678, fy: 0.511, rot: 0.12 }, off: { fx: 0.298, fy: 0.464, rot: 0, behind: true } },
      // 3: windup (raised fist high overhead)
      { main: { fx: 0.669, fy: 0.135, rot: -1.15 }, off: { fx: 0.339, fy: 0.389, rot: 0, behind: true } },
      // 4: action (fist punched up-right in paladin_back_strip6.webp)
      { main: { fx: 0.953, fy: 0.229, rot: 0.55 }, off: { fx: 0.422, fy: 0.478, rot: 0, behind: true } },
      // 5: hit
      { main: { fx: 0.813, fy: 0.501, rot: 0.35 }, off: { fx: 0.580, fy: 0.254, rot: 0, behind: true } },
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
    bodyClip: { neckOff: -25, waistOff: 27, shoulderW: 44, torsoW: 28, clipRx: 14, headCutOff: 14 },
    archetype: 'caster',
    vfx: { outline: '#090a10', deep: '#d97706', mid: '#fde047', bright: '#ffffff' },
    handAnchors: [
      // 0: idle
      { main: { fx: 0.650, fy: 0.414, rot: 0.22 }, off: { fx: 0.380, fy: 0.415, rot: 0, behind: false } },
      // 1: walk_a
      { main: { fx: 0.675, fy: 0.503, rot: 0.26 }, off: { fx: 0.320, fy: 0.577, rot: 0, behind: false } },
      // 2: walk_b
      { main: { fx: 0.676, fy: 0.520, rot: 0.26 }, off: { fx: 0.332, fy: 0.562, rot: 0, behind: false } },
      // 3: windup
      { main: { fx: 0.620, fy: 0.132, rot: -0.45 }, off: { fx: 0.314, fy: 0.364, rot: 0, behind: false } },
      // 4: action
      { main: { fx: 0.873, fy: 0.336, rot: 0.40 }, off: { fx: 0.380, fy: 0.460, rot: 0, behind: false } },
      // 5: hit
      { main: { fx: 0.607, fy: 0.227, rot: -0.30 }, off: { fx: 0.535, fy: 0.322, rot: 0, behind: false } },
    ],
    headAnchors: [
      { fx: 0.485, fy: 0.190, rot: 0 },
      { fx: 0.510, fy: 0.172, rot: 0.02 },
      { fx: 0.510, fy: 0.166, rot: -0.02 },
      { fx: 0.488, fy: 0.206, rot: -0.03 },
      { fx: 0.560, fy: 0.186, rot: 0.12 },
      { fx: 0.392, fy: 0.182, rot: -0.16 },
    ],
    torsoAnchors: [
      { fx: 0.485, fy: 0.420, rot: 0 },
      { fx: 0.498, fy: 0.416, rot: 0.03 },
      { fx: 0.504, fy: 0.410, rot: -0.02 },
      { fx: 0.490, fy: 0.428, rot: -0.03 },
      { fx: 0.480, fy: 0.422, rot: 0.15 },
      { fx: 0.464, fy: 0.414, rot: -0.16 },
    ],
    amuletAnchors: [
      { fx: 0.488, fy: 0.305, rot: 0 },
      { fx: 0.504, fy: 0.294, rot: 0.02 },
      { fx: 0.508, fy: 0.288, rot: -0.02 },
      { fx: 0.490, fy: 0.316, rot: -0.03 },
      { fx: 0.536, fy: 0.304, rot: 0.12 },
      { fx: 0.432, fy: 0.298, rot: -0.14 },
    ],
    backHeadAnchors: [
      { fx: 0.480, fy: 0.190, rot: 0 },
      { fx: 0.516, fy: 0.168, rot: 0.02 },
      { fx: 0.522, fy: 0.158, rot: -0.02 },
      { fx: 0.494, fy: 0.206, rot: -0.03 },
      { fx: 0.542, fy: 0.186, rot: 0.10 },
      { fx: 0.408, fy: 0.194, rot: -0.16 },
    ],
    backTorsoAnchors: [
      { fx: 0.480, fy: 0.420, rot: 0 },
      { fx: 0.512, fy: 0.402, rot: 0.02 },
      { fx: 0.518, fy: 0.398, rot: -0.02 },
      { fx: 0.504, fy: 0.422, rot: -0.03 },
      { fx: 0.475, fy: 0.420, rot: 0.10 },
      { fx: 0.505, fy: 0.404, rot: -0.18 },
    ],
    backHandAnchors: [
      // 0: idle (arms hanging down at sides in cleric_back_strip6.webp)
      { main: { fx: 0.609, fy: 0.611, rot: 0.22 }, off: { fx: 0.346, fy: 0.571, rot: 0, behind: true } },
      // 1: walk_a
      { main: { fx: 0.667, fy: 0.511, rot: 0.26 }, off: { fx: 0.338, fy: 0.581, rot: 0, behind: true } },
      // 2: walk_b
      { main: { fx: 0.665, fy: 0.519, rot: 0.26 }, off: { fx: 0.346, fy: 0.563, rot: 0, behind: true } },
      // 3: windup (right hand raised high overhead)
      { main: { fx: 0.619, fy: 0.140, rot: -0.45 }, off: { fx: 0.326, fy: 0.360, rot: 0, behind: true } },
      // 4: action (right arm punched forward-right)
      { main: { fx: 0.844, fy: 0.328, rot: 0.40 }, off: { fx: 0.420, fy: 0.460, rot: 0, behind: true } },
      // 5: hit
      { main: { fx: 0.606, fy: 0.235, rot: -0.30 }, off: { fx: 0.538, fy: 0.325, rot: 0, behind: true } },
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
    bodyClip: { neckOff: -24, waistOff: 28, shoulderW: 44, torsoW: 25, clipRx: 14, headCutOff: 15 },
    archetype: 'caster',
    vfx: { outline: '#090a10', deep: '#6b21a8', mid: '#c084fc', bright: '#f5d0fe' },
    handAnchors: [
      // 0: idle
      { main: { fx: 0.700, fy: 0.395, rot: 0.16 }, off: { fx: 0.442, fy: 0.392, rot: 0, behind: false } },
      // 1: walk_a
      { main: { fx: 0.680, fy: 0.525, rot: 0.24 }, off: { fx: 0.331, fy: 0.560, rot: 0, behind: false } },
      // 2: walk_b
      { main: { fx: 0.700, fy: 0.505, rot: 0.24 }, off: { fx: 0.328, fy: 0.535, rot: 0, behind: false } },
      // 3: windup
      { main: { fx: 0.715, fy: 0.372, rot: -0.25 }, off: { fx: 0.438, fy: 0.371, rot: 0, behind: false } },
      // 4: action
      { main: { fx: 0.895, fy: 0.390, rot: 0.58 }, off: { fx: 0.467, fy: 0.441, rot: 0, behind: false } },
      // 5: hit
      { main: { fx: 0.595, fy: 0.386, rot: 0.10 }, off: { fx: 0.463, fy: 0.352, rot: 0, behind: false } },
    ],
    headAnchors: [
      { fx: 0.530, fy: 0.195, rot: 0 },
      { fx: 0.506, fy: 0.195, rot: 0.02 },
      { fx: 0.528, fy: 0.196, rot: -0.02 },
      { fx: 0.524, fy: 0.174, rot: -0.03 },
      { fx: 0.596, fy: 0.252, rot: 0.12 },
      { fx: 0.335, fy: 0.198, rot: -0.18 },
    ],
    torsoAnchors: [
      { fx: 0.530, fy: 0.425, rot: 0 },
      { fx: 0.510, fy: 0.426, rot: 0.03 },
      { fx: 0.522, fy: 0.428, rot: -0.02 },
      { fx: 0.524, fy: 0.412, rot: -0.03 },
      { fx: 0.530, fy: 0.472, rot: 0.15 },
      { fx: 0.410, fy: 0.440, rot: -0.20 },
    ],
    amuletAnchors: [
      { fx: 0.530, fy: 0.310, rot: 0 },
      { fx: 0.508, fy: 0.310, rot: 0.02 },
      { fx: 0.525, fy: 0.312, rot: -0.02 },
      { fx: 0.524, fy: 0.294, rot: -0.03 },
      { fx: 0.578, fy: 0.360, rot: 0.12 },
      { fx: 0.390, fy: 0.318, rot: -0.18 },
    ],
    backHeadAnchors: [
      { fx: 0.540, fy: 0.195, rot: 0 },
      { fx: 0.498, fy: 0.195, rot: 0.02 },
      { fx: 0.506, fy: 0.200, rot: -0.02 },
      { fx: 0.530, fy: 0.178, rot: -0.03 },
      { fx: 0.580, fy: 0.248, rot: 0.12 },
      { fx: 0.332, fy: 0.202, rot: -0.18 },
    ],
    backTorsoAnchors: [
      { fx: 0.535, fy: 0.425, rot: 0 },
      { fx: 0.494, fy: 0.425, rot: 0.02 },
      { fx: 0.504, fy: 0.430, rot: -0.02 },
      { fx: 0.534, fy: 0.416, rot: -0.03 },
      { fx: 0.566, fy: 0.466, rot: 0.14 },
      { fx: 0.425, fy: 0.442, rot: -0.20 },
    ],
    backHandAnchors: [
      // 0: idle (arms hanging down in witch_back_strip6.webp)
      { main: { fx: 0.663, fy: 0.580, rot: 0.16 }, off: { fx: 0.431, fy: 0.540, rot: 0, behind: true } },
      // 1: walk_a
      { main: { fx: 0.670, fy: 0.555, rot: 0.24 }, off: { fx: 0.363, fy: 0.545, rot: 0, behind: true } },
      // 2: walk_b
      { main: { fx: 0.680, fy: 0.550, rot: 0.24 }, off: { fx: 0.342, fy: 0.535, rot: 0, behind: true } },
      // 3: windup (both hands raised forward-right)
      { main: { fx: 0.710, fy: 0.340, rot: -0.25 }, off: { fx: 0.652, fy: 0.308, rot: 0, behind: true } },
      // 4: action (both hands thrust high-forward-right)
      { main: { fx: 0.830, fy: 0.315, rot: 0.58 }, off: { fx: 0.687, fy: 0.303, rot: 0, behind: true } },
      // 5: hit
      { main: { fx: 0.585, fy: 0.379, rot: 0.10 }, off: { fx: 0.448, fy: 0.342, rot: 0, behind: true } },
    ],
  },
  ranger: {
    footFracX: 0.5,
    baseFlip: false,
    frames: 6,
    bodyHeightFrac: 0.875,
    shadowWidthFrac: 0.35,
    chestScale: 0.88,
    headMaskBox: { frontRx: 16, backRx: 22, topY: -19, botY: 10, crownCutY: -4 },
    bodyClip: { neckOff: -26, waistOff: 26, shoulderW: 43, torsoW: 27, clipRx: 14, headCutOff: 15 },
    archetype: 'ranged',
    vfx: { outline: '#090a10', deep: '#15803d', mid: '#4ade80', bright: '#bef264' },
    handAnchors: [
      // 0: idle (bow held upright in lead hand)
      { main: { fx: 0.730, fy: 0.540, rot: -0.74 }, off: { fx: 0.380, fy: 0.530, rot: 0, behind: true } },
      // 1: walk_a (tracks sprite frame's left-shifted stride)
      { main: { fx: 0.684, fy: 0.526, rot: -0.72 }, off: { fx: 0.310, fy: 0.546, rot: 0, behind: true } },
      // 2: walk_b
      { main: { fx: 0.706, fy: 0.528, rot: -0.76 }, off: { fx: 0.330, fy: 0.540, rot: 0, behind: true } },
      // 3: windup (bow drawn forward!)
      { main: { fx: 0.877, fy: 0.320, rot: -0.78 }, off: { fx: 0.420, fy: 0.280, rot: 0, behind: true } },
      // 4: action (bow release!)
      { main: { fx: 0.938, fy: 0.312, rot: -0.76 }, off: { fx: 0.375, fy: 0.310, rot: 0, behind: true } },
      // 5: hit
      { main: { fx: 0.840, fy: 0.370, rot: -0.55 }, off: { fx: 0.640, fy: 0.430, rot: 0, behind: true } },
    ],
    headAnchors: [
      { fx: 0.576, fy: 0.198, rot: 0 },
      { fx: 0.526, fy: 0.174, rot: 0.02 },
      { fx: 0.550, fy: 0.178, rot: -0.02 },
      { fx: 0.552, fy: 0.180, rot: -0.04 },
      { fx: 0.574, fy: 0.180, rot: 0.04 },
      { fx: 0.466, fy: 0.176, rot: -0.14 },
    ],
    backHeadAnchors: [
      { fx: 0.550, fy: 0.198, rot: 0 },
      { fx: 0.502, fy: 0.174, rot: 0.02 },
      { fx: 0.530, fy: 0.174, rot: -0.02 },
      { fx: 0.586, fy: 0.174, rot: -0.04 },
      { fx: 0.570, fy: 0.178, rot: 0.04 },
      { fx: 0.430, fy: 0.192, rot: -0.18 },
    ],
    torsoAnchors: [
      { fx: 0.530, fy: 0.440, rot: 0 },
      { fx: 0.486, fy: 0.426, rot: 0.04 },
      { fx: 0.504, fy: 0.428, rot: -0.03 },
      { fx: 0.524, fy: 0.432, rot: -0.05 },
      { fx: 0.522, fy: 0.424, rot: 0.05 },
      { fx: 0.506, fy: 0.436, rot: -0.14 },
    ],
    backTorsoAnchors: [
      { fx: 0.525, fy: 0.440, rot: 0 },
      { fx: 0.474, fy: 0.418, rot: 0.03 },
      { fx: 0.500, fy: 0.424, rot: -0.02 },
      { fx: 0.578, fy: 0.422, rot: -0.05 },
      { fx: 0.566, fy: 0.426, rot: 0.05 },
      { fx: 0.532, fy: 0.436, rot: -0.18 },
    ],
    amuletAnchors: [
      { fx: 0.535, fy: 0.315, rot: 0 },
      { fx: 0.494, fy: 0.300, rot: 0.03 },
      { fx: 0.514, fy: 0.303, rot: -0.02 },
      { fx: 0.532, fy: 0.306, rot: -0.04 },
      { fx: 0.540, fy: 0.302, rot: 0.04 },
      { fx: 0.490, fy: 0.306, rot: -0.14 },
    ],
    backAnchors: [
      { fx: 0.405, fy: 0.370, rot: -0.15 },
      { fx: 0.362, fy: 0.356, rot: -0.11 },
      { fx: 0.380, fy: 0.358, rot: -0.18 },
      { fx: 0.402, fy: 0.364, rot: -0.20 },
      { fx: 0.400, fy: 0.358, rot: -0.10 },
      { fx: 0.385, fy: 0.374, rot: -0.26 },
    ],
    backHandAnchors: [
      // 0: idle
      { main: { fx: 0.730, fy: 0.540, rot: -0.74 }, off: { fx: 0.380, fy: 0.530, rot: 0, behind: true } },
      // 1: walk_a
      { main: { fx: 0.680, fy: 0.520, rot: -0.72 }, off: { fx: 0.305, fy: 0.540, rot: 0, behind: true } },
      // 2: walk_b
      { main: { fx: 0.704, fy: 0.524, rot: -0.76 }, off: { fx: 0.326, fy: 0.536, rot: 0, behind: true } },
      // 3: windup (lead hand raised high in ranger_back_strip6.webp)
      { main: { fx: 0.820, fy: 0.270, rot: -0.78 }, off: { fx: 0.360, fy: 0.300, rot: 0, behind: true } },
      // 4: action (lead hand extended high-forward on release)
      { main: { fx: 0.860, fy: 0.260, rot: -0.76 }, off: { fx: 0.280, fy: 0.310, rot: 0, behind: true } },
      // 5: hit
      { main: { fx: 0.840, fy: 0.370, rot: -0.55 }, off: { fx: 0.640, fy: 0.430, rot: 0, behind: true } },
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
    bodyClip: { neckOff: -23, waistOff: 28, shoulderW: 46, torsoW: 30, clipRx: 14, headCutOff: 14 },
    archetype: 'melee',
    vfx: { outline: '#090a10', deep: '#9d174d', mid: '#e879f9', bright: '#84cc16' },
    handAnchors: [
      // 0: idle
      { main: { fx: 0.277, fy: 0.458, rot: -1.45 }, off: { fx: 0.663, fy: 0.538, rot: 1.75 } },
      // 1: walk_a
      { main: { fx: 0.296, fy: 0.501, rot: -1.35 }, off: { fx: 0.660, fy: 0.554, rot: 1.75 } },
      // 2: walk_b
      { main: { fx: 0.296, fy: 0.502, rot: -1.35 }, off: { fx: 0.660, fy: 0.554, rot: 1.75 } },
      // 3: windup
      { main: { fx: 0.250, fy: 0.261, rot: -0.50 }, off: { fx: 0.700, fy: 0.538, rot: 1.80 } },
      // 4: action
      { main: { fx: 0.269, fy: 0.282, rot: -1.55 }, off: { fx: 0.619, fy: 0.455, rot: 1.90, behind: true } },
      // 5: hit
      { main: { fx: 0.386, fy: 0.253, rot: -1.10 }, off: { fx: 0.330, fy: 0.410, rot: -1.90 } },
    ],
    headAnchors: [
      { fx: 0.475, fy: 0.166, rot: 0 },
      { fx: 0.475, fy: 0.171, rot: -0.02 },
      { fx: 0.475, fy: 0.171, rot: 0.02 },
      { fx: 0.506, fy: 0.166, rot: 0.05 },
      { fx: 0.472, fy: 0.166, rot: -0.08 },
      { fx: 0.565, fy: 0.172, rot: 0.14 },
    ],
    torsoAnchors: [
      { fx: 0.495, fy: 0.382, rot: 0 },
      { fx: 0.495, fy: 0.390, rot: -0.03 },
      { fx: 0.495, fy: 0.390, rot: 0.03 },
      { fx: 0.526, fy: 0.384, rot: 0.06 },
      { fx: 0.498, fy: 0.388, rot: -0.10 },
      { fx: 0.538, fy: 0.384, rot: 0.14 },
    ],
    amuletAnchors: [
      { fx: 0.485, fy: 0.262, rot: 0 },
      { fx: 0.485, fy: 0.268, rot: -0.02 },
      { fx: 0.485, fy: 0.268, rot: 0.02 },
      { fx: 0.515, fy: 0.264, rot: 0.05 },
      { fx: 0.485, fy: 0.266, rot: -0.08 },
      { fx: 0.552, fy: 0.268, rot: 0.14 },
    ],
    backHeadAnchors: [
      { fx: 0.490, fy: 0.166, rot: 0 },
      { fx: 0.496, fy: 0.166, rot: -0.02 },
      { fx: 0.508, fy: 0.168, rot: 0.02 },
      { fx: 0.460, fy: 0.170, rot: 0.04 },
      { fx: 0.440, fy: 0.170, rot: -0.12 },
      { fx: 0.612, fy: 0.176, rot: 0.18 },
    ],
    backTorsoAnchors: [
      { fx: 0.505, fy: 0.382, rot: 0 },
      { fx: 0.496, fy: 0.382, rot: -0.02 },
      { fx: 0.514, fy: 0.376, rot: 0.02 },
      { fx: 0.508, fy: 0.372, rot: 0.04 },
      { fx: 0.542, fy: 0.370, rot: -0.14 },
      { fx: 0.556, fy: 0.380, rot: 0.18 },
    ],
    backHandAnchors: [
      // 0: idle (arms hanging down in assassin_back_strip6.webp)
      { main: { fx: 0.299, fy: 0.601, rot: -1.45 }, off: { fx: 0.698, fy: 0.560, rot: 1.75, behind: true } },
      // 1: walk_a
      { main: { fx: 0.304, fy: 0.538, rot: -1.35 }, off: { fx: 0.672, fy: 0.540, rot: 1.75, behind: true } },
      // 2: walk_b
      { main: { fx: 0.333, fy: 0.535, rot: -1.35 }, off: { fx: 0.667, fy: 0.530, rot: 1.75, behind: true } },
      // 3: windup
      { main: { fx: 0.305, fy: 0.237, rot: -0.50 }, off: { fx: 0.664, fy: 0.383, rot: 1.80, behind: true } },
      // 4: action (lead fist punched high up-left)
      { main: { fx: 0.191, fy: 0.192, rot: -1.55 }, off: { fx: 0.692, fy: 0.403, rot: 1.90, behind: true } },
      // 5: hit
      { main: { fx: 0.305, fy: 0.483, rot: -1.10 }, off: { fx: 0.717, fy: 0.401, rot: 1.90, behind: true } },
    ],
  },
  necromancer: {
    footFracX: 0.5,
    baseFlip: false,
    frames: 6,
    bodyHeightFrac: 0.875,
    shadowWidthFrac: 0.33,
    chestScale: 0.86,
    headMaskBox: { frontRx: 14, backRx: 18, topY: -18, botY: 11, crownCutY: -4 },
    bodyClip: { neckOff: -27, waistOff: 26, shoulderW: 44, torsoW: 26, clipRx: 14, headCutOff: 16 },
    archetype: 'caster',
    vfx: { outline: '#090a10', deep: '#0f766e', mid: '#2dd4bf', bright: '#ccfbf1' },
    handAnchors: [
      // 0: idle
      { main: { fx: 0.690, fy: 0.497, rot: 0.22 }, off: { fx: 0.399, fy: 0.564, rot: 0, behind: false } },
      // 1: walk_a
      { main: { fx: 0.663, fy: 0.515, rot: 0.24 }, off: { fx: 0.351, fy: 0.559, rot: 0, behind: false } },
      // 2: walk_b
      { main: { fx: 0.697, fy: 0.478, rot: 0.24 }, off: { fx: 0.371, fy: 0.548, rot: 0, behind: false } },
      // 3: windup
      { main: { fx: 0.753, fy: 0.236, rot: -0.35 }, off: { fx: 0.322, fy: 0.229, rot: 0, behind: false } },
      // 4: action
      { main: { fx: 0.900, fy: 0.384, rot: 0.85 }, off: { fx: 0.440, fy: 0.445, rot: 0, behind: true } },
      // 5: hit
      { main: { fx: 0.662, fy: 0.266, rot: -0.15 }, off: { fx: 0.475, fy: 0.377, rot: 0, behind: false } },
    ],
    headAnchors: [
      { fx: 0.530, fy: 0.184, rot: 0 },
      { fx: 0.512, fy: 0.166, rot: 0.02 },
      { fx: 0.528, fy: 0.166, rot: -0.02 },
      { fx: 0.526, fy: 0.162, rot: -0.03 },
      { fx: 0.598, fy: 0.240, rot: 0.15 },
      { fx: 0.422, fy: 0.186, rot: -0.14 },
    ],
    backHeadAnchors: [
      { fx: 0.542, fy: 0.184, rot: 0 },
      { fx: 0.518, fy: 0.166, rot: 0.02 },
      { fx: 0.536, fy: 0.166, rot: -0.02 },
      { fx: 0.536, fy: 0.162, rot: -0.03 },
      { fx: 0.624, fy: 0.234, rot: 0.16 },
      { fx: 0.402, fy: 0.178, rot: -0.16 },
    ],
    torsoAnchors: [
      { fx: 0.515, fy: 0.440, rot: 0 },
      { fx: 0.496, fy: 0.428, rot: 0.03 },
      { fx: 0.512, fy: 0.432, rot: -0.02 },
      { fx: 0.516, fy: 0.430, rot: -0.04 },
      { fx: 0.500, fy: 0.468, rot: 0.20 },
      { fx: 0.478, fy: 0.436, rot: -0.15 },
    ],
    backTorsoAnchors: [
      { fx: 0.525, fy: 0.440, rot: 0 },
      { fx: 0.504, fy: 0.418, rot: 0.02 },
      { fx: 0.518, fy: 0.412, rot: -0.02 },
      { fx: 0.514, fy: 0.416, rot: -0.03 },
      { fx: 0.512, fy: 0.458, rot: 0.20 },
      { fx: 0.480, fy: 0.418, rot: -0.18 },
    ],
    amuletAnchors: [
      { fx: 0.522, fy: 0.315, rot: 0 },
      { fx: 0.504, fy: 0.298, rot: 0.02 },
      { fx: 0.520, fy: 0.300, rot: -0.02 },
      { fx: 0.521, fy: 0.298, rot: -0.03 },
      { fx: 0.562, fy: 0.354, rot: 0.16 },
      { fx: 0.454, fy: 0.312, rot: -0.14 },
    ],
    backHandAnchors: [
      // 0: idle (arms hanging down at sides in necromancer_back_strip6.webp)
      { main: { fx: 0.675, fy: 0.609, rot: 0.22 }, off: { fx: 0.412, fy: 0.573, rot: 0, behind: true } },
      // 1: walk_a
      { main: { fx: 0.655, fy: 0.508, rot: 0.24 }, off: { fx: 0.355, fy: 0.553, rot: 0, behind: true } },
      // 2: walk_b
      { main: { fx: 0.686, fy: 0.467, rot: 0.24 }, off: { fx: 0.374, fy: 0.543, rot: 0, behind: true } },
      // 3: windup (both hands raised high)
      { main: { fx: 0.747, fy: 0.240, rot: -0.35 }, off: { fx: 0.335, fy: 0.233, rot: 0, behind: true } },
      // 4: action (lead arm lunged forward-right)
      { main: { fx: 0.889, fy: 0.368, rot: 0.85 }, off: { fx: 0.440, fy: 0.445, rot: 0, behind: true } },
      // 5: hit
      { main: { fx: 0.662, fy: 0.257, rot: -0.15 }, off: { fx: 0.483, fy: 0.373, rot: 0, behind: true } },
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

function buildHelmMaskedHeroCanvas(img, spec, mode, isBackView = false) {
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
  const anchors = isBackView && spec.backHeadAnchors?.length ? spec.backHeadAnchors : spec.headAnchors;

  mctx.save();
  mctx.globalCompositeOperation = 'destination-out';
  mctx.fillStyle = '#000000';

  for (let fi = 0; fi < frameCount; fi++) {
    const anchor = anchors[fi] || spec.headAnchors[fi];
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
      // Crowns, circlets & hats: trim ONLY tall stray hair spikes above the top hairline
      // while leaving the scalp, face, eyes, ears, and lower back hair intact.
      const browCutY = ((box.crownCutY ?? -4) - 3.5) * scaleY;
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

function getHelmMaskedHeroCanvas(entry, spec, mode, useFlash, isBackView = false) {
  if (!entry || !mode || mode === 'none') {
    return useFlash && entry?.flashCanvas ? entry.flashCanvas : entry?.img || null;
  }
  if (!entry.helmMaskedCanvases) entry.helmMaskedCanvases = new Map();
  const baseKey = isBackView ? `${mode}:back` : mode;
  const cacheKey = useFlash ? `${baseKey}:flash` : baseKey;
  let cached = entry.helmMaskedCanvases.get(cacheKey);
  if (cached) return cached;

  let baseMasked = entry.helmMaskedCanvases.get(baseKey);
  if (!baseMasked) {
    baseMasked = buildHelmMaskedHeroCanvas(entry.img, spec, mode, isBackView);
    if (baseMasked) entry.helmMaskedCanvases.set(baseKey, baseMasked);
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
function buildPaperdollParts(sourceImg, spec, hasOpenNeck, isBackView = false) {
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
  const torsoAnchors = isBackView && spec.backTorsoAnchors?.length ? spec.backTorsoAnchors : spec.torsoAnchors;
  const headAnchors = isBackView && spec.backHeadAnchors?.length ? spec.backHeadAnchors : spec.headAnchors;
  const handAnchors = isBackView && spec.backHandAnchors?.length ? spec.backHandAnchors : spec.handAnchors;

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

  const neutralHead = headAnchors?.[0] || spec.headAnchors?.[0] || null;
  const neutralTorso = torsoAnchors?.[0] || spec.torsoAnchors?.[0] || null;
  const neutralOffset =
    neutralHead && neutralTorso ? (neutralHead.fx - neutralTorso.fx) * 0.55 : 0;

  for (let fi = 0; fi < frameCount; fi++) {
    const torso = torsoAnchors[fi] || spec.torsoAnchors[fi];
    const head = headAnchors?.[fi] || spec.headAnchors?.[fi];
    const hands = handAnchors?.[fi] || spec.handAnchors?.[fi];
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
      // Snug neck-to-waist sheared inner torso cutout matching drawFittedChestSprite
      const rx = clip.clipRx * scaleX;
      const waistX = tx;
      const waistY = ty + (clip.waistOff - 1) * scaleY;
      const rawCollarX = (head.fx - neutralOffset) * frameW;
      const collarX = rawCollarX * 0.72 + waistX * 0.28;
      const collarY = headCutY - 3 * scaleY;
      const cutH = Math.max(12, waistY - collarY);
      const shearX = Math.max(-0.68, Math.min(0.68, (waistX - collarX) / cutH));
      const tiltB = Math.max(-0.22, Math.min(0.22, -shearX * 0.34));
      mctx.save();
      mctx.transform(1, tiltB, shearX, 1, waistX, waistY);
      mctx.beginPath();
      if (typeof mctx.roundRect === 'function') {
        mctx.roundRect(-rx, -cutH, rx * 2, cutH, 5 * scaleX);
      } else {
        mctx.rect(-rx, -cutH, rx * 2, cutH);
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

    // Extract clean Head + Chin + Neck onto headCanvas using a combined mask
    // (multiple fills under 'destination-in' intersect instead of unioning)
    mctx.clearRect(0, 0, frameW, frameH);
    mctx.globalCompositeOperation = 'source-over';
    mctx.fillStyle = '#ffffff';
    mctx.fillRect(0, 0, frameW, Math.max(0, headCutY));
    mctx.beginPath();
    mctx.ellipse(hx, headCutY, 10 * scaleX, 4 * scaleY, 0, 0, Math.PI * 2);
    mctx.fill();

    htctx.clearRect(0, 0, frameW, frameH);
    htctx.globalCompositeOperation = 'source-over';
    htctx.drawImage(sourceImg, fx0, 0, frameW, frameH, 0, 0, frameW, frameH);
    htctx.globalCompositeOperation = 'destination-in';
    htctx.drawImage(maskCanvas, 0, 0);
    hctx.drawImage(hTmp, fx0, 0);

    // Extract foreground hands/wrists (plus any front-swinging forearm capsule) on top of chest armor
    const forearmCap = !isBackView ? spec.forearmCapsules?.[fi] : null;
    if (hands?.main || hands?.off || forearmCap) {
      mctx.clearRect(0, 0, frameW, frameH);
      mctx.globalCompositeOperation = 'source-over';
      mctx.fillStyle = '#ffffff';
      const fgHandR = 9 * scaleX;
      if (hands?.main) {
        mctx.beginPath();
        mctx.arc(hands.main.fx * frameW, hands.main.fy * frameH, fgHandR, 0, Math.PI * 2);
        mctx.fill();
      }
      if (hands?.off) {
        mctx.beginPath();
        mctx.arc(hands.off.fx * frameW, hands.off.fy * frameH, fgHandR, 0, Math.PI * 2);
        mctx.fill();
      }
      if (forearmCap) {
        mctx.save();
        mctx.strokeStyle = '#ffffff';
        mctx.lineCap = 'round';
        mctx.lineWidth = forearmCap[4] * 2 * scaleX;
        mctx.beginPath();
        mctx.moveTo(forearmCap[0] * frameW, forearmCap[1] * frameH);
        mctx.lineTo(forearmCap[2] * frameW, forearmCap[3] * frameH);
        mctx.stroke();
        mctx.restore();
      }

      htctx.clearRect(0, 0, frameW, frameH);
      htctx.globalCompositeOperation = 'source-over';
      htctx.drawImage(sourceImg, fx0, 0, frameW, frameH, 0, 0, frameW, frameH);
      htctx.globalCompositeOperation = 'destination-in';
      htctx.drawImage(maskCanvas, 0, 0);
      haCtx.drawImage(hTmp, fx0, 0);
    }
  }

  return { bodyCanvas, headCanvas, handsCanvas };
}

function getPaperdollHeroParts(entry, baseImg, spec, helmMask, hasOpenNeck, useFlash, isBackView = false) {
  if (!entry || !baseImg || !spec) return null;
  if (!entry.paperdollCache) entry.paperdollCache = new Map();
  const viewKey = isBackView ? 'back' : 'front';
  const key = `${helmMask || 'none'}:${hasOpenNeck ? 'open' : 'clip'}:${viewKey}:${useFlash ? 'flash' : 'base'}`;
  let cached = entry.paperdollCache.get(key);
  if (cached) return cached;

  const baseKey = `${helmMask || 'none'}:${hasOpenNeck ? 'open' : 'clip'}:${viewKey}:base`;
  let baseParts = entry.paperdollCache.get(baseKey);
  if (!baseParts) {
    // Always derive from non-flash helm-masked source so flash variant shares identical silhouette
    const nonFlashSrc =
      helmMask && helmMask !== 'none'
        ? getHelmMaskedHeroCanvas(entry, spec, helmMask, false, isBackView) || entry.img
        : entry.img;
    baseParts = buildPaperdollParts(nonFlashSrc, spec, hasOpenNeck, isBackView);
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
    const cx = Math.round((pose.facingBack ? 32 : 34) * scaleRatio);
    const cy = Math.round((pose.facingBack ? -66 : -62) * scaleRatio);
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


function drawGloveCuffs(ctx, handAnchor, drawX, drawTopY, drawW, drawH, useFlash, gloveItem, opts = null) {
  if (!handAnchor || !gloveItem) return;
  const pal = resolveGlovePalette(gloveItem);
  const unit = Math.max(1, Math.round((drawH / 160) * 1.4));
  const w = Math.max(4, Math.round(unit * 4.2));
  const h = Math.max(3, Math.round(unit * 3.0));
  const entries = [
    [handAnchor.main, opts?.mainDx || 0, opts?.mainDy || 0],
    [handAnchor.off, opts?.offDx || 0, opts?.offDy || 0],
  ];
  for (const [hPos, dx, dy] of entries) {
    if (!hPos) continue;
    const cx = drawX + Math.round(hPos.fx * drawW) + Math.round(dx);
    const cy = drawTopY + Math.round(hPos.fy * drawH) + Math.round(dy);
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
  const baseFlip = Boolean(opts?.baseFlip);
  const useBack = Boolean(opts?.useBackSprite);
  const uX = drawW / 160;
  const uY = drawH / 160;
  const metaDx = useBack && meta.backDx !== undefined ? meta.backDx : (meta.dx || 0);
  const metaDy = useBack && meta.backDy !== undefined ? meta.backDy : (meta.dy || 0);
  const metaGx = useBack && meta.backGx !== undefined ? meta.backGx : meta.gx;
  const metaGy = useBack && meta.backGy !== undefined ? meta.backGy : meta.gy;
  const hx =
    drawX +
    Math.round(anchor.fx * drawW) +
    Math.round((baseFlip ? -metaDx : metaDx) * uX) +
    Math.round(opts?.dxPx || 0);
  const hy =
    drawTopY +
    Math.round(anchor.fy * drawH) +
    Math.round(metaDy * uY) +
    Math.round(opts?.dyPx || 0);

  let flipX = Boolean(opts?.forceFlipX);
  const activeFacing =
    useBack && meta.backFacing !== undefined ? meta.backFacing : meta.facing;
  if (activeFacing === 'right' && baseFlip) flipX = !flipX;
  else if (activeFacing === 'left' && !baseFlip) flipX = !flipX;

  let rot = opts?.overrideRot !== undefined ? opts.overrideRot : (anchor.rot || 0) + (opts?.rotOffset || 0);
  if (meta.mirrorBladeWhenBaseFlip && baseFlip && !opts?.isOffHand && opts?.overrideRot === undefined) {
    flipX = !flipX;
    rot += Math.PI * 0.5;
  }

  const sxScale = (flipX ? -1 : 1) * (opts?.scaleX ?? 1);

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(hx, hy);
  if (rot) ctx.rotate(rot);
  if (sxScale !== 1) ctx.scale(sxScale, 1);
  if (trim) {
    ctx.drawImage(wImg, sx, sy, sw, sh, Math.round(-ww * metaGx), Math.round(-wh * metaGy), ww, wh);
  } else {
    ctx.drawImage(wImg, Math.round(-ww * metaGx), Math.round(-wh * metaGy), ww, wh);
  }
  if (opts?.muzzleFlash && !useFlash) {
    // Crisp pixel starburst muzzle blast right at the barrel tip!
    const tipX = Math.round(ww * (1 - metaGx));
    const tipY = Math.round(wh * (0.44 - metaGy));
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

const CHEST_RIG_DEFAULTS = Object.freeze({
  none: { mode: 'none' },
  pauldron: { mode: 'pauldron', splitL: 0.25, splitR: 0.75, sleeveBot: 0.55, overlap: 0.07, elbowCov: 0.98, maxRotDelta: 1.55, minLenScale: 0.84, maxLenScale: 1.26, twoBone: false },
  draped:   { mode: 'draped',   splitL: 0.26, splitR: 0.77, sleeveBot: 0.60, overlap: 0.07, elbowCov: 1.08, maxRotDelta: 1.95, minLenScale: 0.82, maxLenScale: 1.32, twoBone: false },
  full:     { mode: 'full',     splitL: 0.25, splitR: 0.75, sleeveBot: 0.84, overlap: 0.07, elbowCov: 1.14, maxRotDelta: 2.35, minLenScale: 0.66, maxLenScale: 1.44, twoBone: true },
  fullRobe: { mode: 'fullRobe', splitL: 0.27, splitR: 0.73, sleeveBot: 0.75, overlap: 0.07, elbowCov: 1.12, maxRotDelta: 2.25, minLenScale: 0.68, maxLenScale: 1.40, twoBone: true },
});

const articulatedChestCache = typeof WeakMap !== 'undefined' ? new WeakMap() : null;

function resolveChestRigSpec(meta) {
  const raw = meta?.chestRig;
  const base = CHEST_RIG_DEFAULTS[raw?.mode || 'pauldron'] || CHEST_RIG_DEFAULTS.pauldron;
  if (!raw) return base;
  return { ...base, ...raw };
}

/**
 * 2-bone analytical elbow IK solver so sleeves & pauldrons follow the real
 * anatomical upper-arm (shoulder -> elbow) and forearm (elbow -> wrist) bones
 * instead of cutting chords across bent elbows.
 */
function solveArmElbowIK(sx, sy, hx, hy, isLeft, L1, L2) {
  const dx = hx - sx;
  const dy = hy - sy;
  const d = Math.max(1, Math.hypot(dx, dy));
  const effD = Math.max(Math.abs(L1 - L2) + 1, Math.min(d, (L1 + L2) * 0.995));
  const cosA = Math.max(-1, Math.min(1, (L1 * L1 + effD * effD - L2 * L2) / (2 * L1 * effD)));
  const a = L1 * cosA;
  const h = Math.min(Math.sqrt(Math.max(0, L1 * L1 - a * a)), L1 * 0.56);
  const ux = dx / d;
  const uy = dy / d;
  // Elbows bend outward away from the torso, and below-outside when a hand raises overhead
  let nx;
  let ny;
  if (isLeft) {
    if (dy < -2) {
      nx = uy;
      ny = -ux;
    } else {
      nx = -uy;
      ny = ux;
    }
  } else if (dy < -2) {
    nx = -uy;
    ny = ux;
  } else {
    nx = uy;
    ny = -ux;
  }
  return { x: sx + ux * a + nx * h, y: sy + uy * a + ny * h };
}

/**
 * Splits a trimmed chest armor/robe image into articulated pixel-art segments:
 * 1) torsoCanvas (collar, cuirass/tabard, belt, skirt/cloak hem — zero empty hanging sleeves)
 * 2) leftSleeve & rightSleeve ({ upper, lower }): short pauldrons/draped sleeves use `upper`,
 *    while long-sleeved coats/robes split at the elbow into `upper` + `lower` forearm tubes.
 * Each segment centers its pivot perpendicularly onto its sleeve barrel axis and caches once.
 */
function getArticulatedChestParts(wImg, sx, sy, sw, sh, rig, flipX) {
  if (typeof document === 'undefined' || !wImg || rig.mode === 'none' || sw < 12 || sh < 12) {
    return null;
  }
  const cacheKey = `${sx},${sy},${sw},${sh},${flipX ? 1 : 0},${rig.splitL},${rig.splitR},${rig.sleeveBot},${rig.twoBone ? 2 : 1}`;
  let imgMap = articulatedChestCache?.get(wImg);
  if (imgMap && imgMap.has(cacheKey)) {
    return imgMap.get(cacheKey);
  }

  const normCanvas = document.createElement('canvas');
  normCanvas.width = sw;
  normCanvas.height = sh;
  const nctx = normCanvas.getContext('2d');
  if (!nctx) return null;
  nctx.imageSmoothingEnabled = false;
  nctx.save();
  if (flipX) {
    nctx.translate(sw, 0);
    nctx.scale(-1, 1);
  }
  nctx.drawImage(wImg, sx, sy, sw, sh, 0, 0, sw, sh);
  nctx.restore();

  const sL = flipX ? 1 - rig.splitR : rig.splitL;
  const sR = flipX ? 1 - rig.splitL : rig.splitR;
  const cutL = Math.max(3, Math.min(Math.floor(sw * 0.42), Math.round(sw * sL)));
  const cutR = Math.min(sw - 3, Math.max(Math.ceil(sw * 0.58), Math.round(sw * sR)));
  const botY = Math.max(8, Math.min(sh, Math.round(sh * rig.sleeveBot)));
  const ovPx = Math.max(2, Math.round(sw * (rig.overlap ?? 0.07)));

  // 1. Torso Core canvas (keeps collar, chest, belt, tassets & robe hem; removes hanging sleeve wings)
  const torsoCanvas = document.createElement('canvas');
  torsoCanvas.width = sw;
  torsoCanvas.height = sh;
  const tctx = torsoCanvas.getContext('2d');
  if (!tctx) return null;
  tctx.imageSmoothingEnabled = false;
  tctx.drawImage(normCanvas, 0, 0);
  tctx.clearRect(0, 0, cutL, botY);
  tctx.clearRect(cutR, 0, sw - cutR, botY);

  const measureSegment = (segCanvas, segW, segH, rawPx, rawPy, isLeft) => {
    const sctx = segCanvas.getContext('2d');
    if (!sctx) return null;
    const data = sctx.getImageData(0, 0, segW, segH).data;
    const fallbackAngle = Math.PI * 0.5 + (isLeft ? 0.30 : -0.30);
    let sumDx = 0;
    let sumDy = 0;
    let wSum = 0;
    const dists = [];
    const pts = [];
    let maxY = -1;
    for (let y = 0; y < segH; y++) {
      for (let x = 0; x < segW; x++) {
        if (data[(y * segW + x) * 4 + 3] > 24) {
          if (y > maxY) maxY = y;
          if (y < rawPy - 2) continue;
          pts.push(x, y);
          const dx = x - rawPx;
          const dy = y - rawPy;
          const dist = Math.hypot(dx, dy);
          if (dist >= 2.0) {
            const wt = dist * dist;
            sumDx += dx * wt;
            sumDy += dy * wt;
            wSum += wt;
            dists.push(dist);
          }
        }
      }
    }
    if (pts.length < 12) return null;

    let restAngle = fallbackAngle;
    if (wSum > 0) {
      const measured = Math.atan2(sumDy, sumDx);
      let delta = measured - fallbackAngle;
      while (delta > Math.PI) delta -= Math.PI * 2;
      while (delta < -Math.PI) delta += Math.PI * 2;
      restAngle = fallbackAngle + Math.max(-0.55, Math.min(0.55, delta));
    }

    // Center pivot perpendicularly onto the sleeve tube axis so rotated sleeves wrap symmetrically around the arm bone
    let pivotX = rawPx;
    let pivotY = rawPy;
    const sa = Math.sin(restAngle);
    const ca = Math.cos(restAngle);
    let perpSum = 0;
    const ptCount = pts.length / 2;
    for (let i = 0; i < pts.length; i += 2) {
      perpSum += -(pts[i] - rawPx) * sa + (pts[i + 1] - rawPy) * ca;
    }
    const meanPerp = Math.max(-5, Math.min(5, perpSum / ptCount));
    pivotX += -sa * meanPerp;
    pivotY += ca * meanPerp;

    dists.sort((a, b) => a - b);
    const p90 = dists.length ? dists[Math.min(dists.length - 1, Math.floor(dists.length * 0.90))] : Math.max(6, maxY - rawPy);
    return {
      canvas: segCanvas,
      w: segW,
      h: segH,
      pivotX,
      pivotY,
      restAngle,
      restLen: Math.max(6, p90),
    };
  };

  const buildSleeveRig = (isLeft) => {
    const cropX = isLeft ? 0 : Math.max(0, cutR - ovPx);
    const cropW = isLeft ? Math.min(sw, cutL + ovPx) : sw - cropX;
    const cropH = botY;
    if (cropW < 3 || cropH < 6) return null;

    const sc = document.createElement('canvas');
    sc.width = cropW;
    sc.height = cropH;
    const sctx = sc.getContext('2d');
    if (!sctx) return null;
    sctx.imageSmoothingEnabled = false;
    sctx.drawImage(normCanvas, cropX, 0, cropW, cropH, 0, 0, cropW, cropH);

    // Carve clean anatomical armhole curve on lower-inner edge so lifted arms don't jut under armpit
    const armholeY = Math.round(cropH * 0.50);
    if (isLeft) {
      const clearX = Math.max(0, cutL - 1);
      sctx.clearRect(clearX, armholeY, cropW - clearX, cropH - armholeY);
    } else {
      const clearW = Math.min(cropW, cutR - cropX + 1);
      if (clearW > 0) sctx.clearRect(0, armholeY, clearW, cropH - armholeY);
    }

    const imgData = sctx.getImageData(0, 0, cropW, cropH).data;
    const seamX = isLeft ? Math.min(cropW - 1, cutL) : Math.max(0, cutR - cropX);

    // Measure shoulder socket pivot along inner torso seam (immune to tall decorative wings/horns)
    let seamMinY = cropH;
    let seamMaxY = -1;
    let minY = cropH;
    let maxY = -1;
    let opaqueCount = 0;
    for (let y = 0; y < cropH; y++) {
      for (let x = 0; x < cropW; x++) {
        if (imgData[(y * cropW + x) * 4 + 3] > 24) {
          opaqueCount++;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
          if (Math.abs(x - seamX) <= 2) {
            if (y < seamMinY) seamMinY = y;
            if (y > seamMaxY) seamMaxY = y;
          }
        }
      }
    }
    if (opaqueCount < 8 || maxY <= minY) return null;

    const refTop = seamMaxY > seamMinY ? seamMinY : minY;
    const refBot = seamMaxY > seamMinY ? seamMaxY : maxY;
    const pivotX = seamX;
    const pivotY = refTop + (refBot - refTop) * 0.34;

    if (!rig.twoBone) {
      const upper = measureSegment(sc, cropW, cropH, pivotX, pivotY, isLeft);
      return upper ? { upper, lower: null } : null;
    }

    // 2-bone full sleeve: split at elbow (~52% down sleeve) with 3px elbow joint overlap
    const elbowY = Math.round(pivotY + (maxY - pivotY) * 0.52);
    const upH = Math.min(cropH, elbowY + 2);
    const upCanvas = document.createElement('canvas');
    upCanvas.width = cropW;
    upCanvas.height = upH;
    const upCtx = upCanvas.getContext('2d');
    if (!upCtx) return null;
    upCtx.imageSmoothingEnabled = false;
    upCtx.drawImage(sc, 0, 0, cropW, upH, 0, 0, cropW, upH);

    const loStart = Math.max(0, elbowY - 3);
    const loH = cropH - loStart;
    if (loH < 4) {
      const upper = measureSegment(sc, cropW, cropH, pivotX, pivotY, isLeft);
      return upper ? { upper, lower: null } : null;
    }
    const loCanvas = document.createElement('canvas');
    loCanvas.width = cropW;
    loCanvas.height = loH;
    const loCtx = loCanvas.getContext('2d');
    if (!loCtx) return null;
    loCtx.imageSmoothingEnabled = false;
    loCtx.drawImage(sc, 0, loStart, cropW, loH, 0, 0, cropW, loH);
    // Clean any stray inner coat-hem pixels from the lower forearm cuff
    if (isLeft) {
      const cleanX = Math.max(0, cutL - 2);
      loCtx.clearRect(cleanX, 0, cropW - cleanX, loH);
    } else {
      const cleanW = Math.min(cropW, cutR - cropX + 2);
      if (cleanW > 0) loCtx.clearRect(0, 0, cleanW, loH);
    }

    let elbowMinX = cropW;
    let elbowMaxX = -1;
    const eRow = Math.max(0, Math.min(cropH - 1, elbowY));
    for (let x = 0; x < cropW; x++) {
      if (imgData[(eRow * cropW + x) * 4 + 3] > 24) {
        if (x < elbowMinX) elbowMinX = x;
        if (x > elbowMaxX) elbowMaxX = x;
      }
    }
    const elbowX = elbowMaxX >= elbowMinX ? (elbowMinX + elbowMaxX) * 0.5 : pivotX * 0.5;
    const upper = measureSegment(upCanvas, cropW, upH, pivotX, pivotY, isLeft);
    const lower = measureSegment(loCanvas, cropW, loH, elbowX, elbowY - loStart, isLeft);
    if (!upper) return null;
    return { upper, lower };
  };

  const result = {
    torsoCanvas,
    sw,
    sh,
    torsoCenterX: (cutL + cutR) * 0.5,
    torsoCoreSrcW: Math.max(8, cutR - cutL),
    leftSleeve: buildSleeveRig(true),
    rightSleeve: buildSleeveRig(false),
  };

  if (articulatedChestCache) {
    if (!imgMap) {
      imgMap = new Map();
      articulatedChestCache.set(wImg, imgMap);
    }
    imgMap.set(cacheKey, result);
  }
  return result;
}

/**
 * Tailor-fits a trimmed chest armor/robe model onto the hero with an articulated
 * skeletal rig: a neck-to-waist sheared torso core plus left & right 2-bone IK
 * sleeves/pauldrons aligned dynamically to the hero's shoulder -> elbow -> wrist.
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
  const clip = spec.bodyClip || { neckOff: -25, waistOff: 26, shoulderW: 44, torsoW: 30, headCutOff: 14 };
  const targetH = Math.max(12, Math.round((clip.waistOff - clip.neckOff + 3) * uY));
  const aspect = sw / Math.max(1, sh);
  const minW = clip.shoulderW * 0.90 * uX;
  const maxW = clip.shoulderW * 1.08 * uX;
  const targetW = Math.max(12, Math.round(Math.max(minW, Math.min(maxW, targetH * aspect))));

  let flipX = Boolean(opts?.forceFlipX);
  const baseFlip = Boolean(opts?.baseFlip);
  const activeFacing = opts?.useBackSprite
    ? meta.backFacing !== undefined
      ? meta.backFacing
      : meta.facing === 'left'
        ? 'right'
        : 'left'
    : meta.facing;
  if (activeFacing === 'right' && baseFlip) flipX = !flipX;
  else if (activeFacing === 'left' && !baseFlip) flipX = !flipX;

  const headAnchor = opts?.headAnchor || null;
  const handAnchor = opts?.handAnchor || null;
  const rig = resolveChestRigSpec(meta);

  ctx.save();
  ctx.imageSmoothingEnabled = false;

  if (headAnchor) {
    // Neck-to-Waist affine spine matrix: sternum collar blends 72% head / 28% waist so rear clavicle stays covered on deep lunges
    const neutralHead = opts?.neutralHeadAnchor || null;
    const neutralTorso = opts?.neutralTorsoAnchor || null;
    const neutralOffset =
      neutralHead && neutralTorso ? (neutralHead.fx - neutralTorso.fx) * 0.55 : 0;
    const waistX = drawX + Math.round(torsoAnchor.fx * drawW) + Math.round(opts?.waistDxPx || 0);
    const waistY =
      drawTopY +
      Math.round(torsoAnchor.fy * drawH) +
      Math.round((clip.waistOff + 1) * uY) +
      Math.round(opts?.waistDyPx || 0);
    const rawCollarX =
      drawX +
      (headAnchor.fx - neutralOffset) * drawW +
      (opts?.collarDxPx || 0);
    const collarX = Math.round(rawCollarX * 0.72 + waistX * 0.28);
    const collarY =
      drawTopY +
      Math.round(headAnchor.fy * drawH) +
      Math.round(((clip.headCutOff ?? 14) - 4) * uY) +
      Math.round(opts?.collarDyPx || 0);

    const dy = Math.max(12, waistY - collarY);
    const rawShear = (waistX - collarX) / targetH + (opts?.shearOffset || 0);
    const shearX = Math.max(-0.68, Math.min(0.68, rawShear));
    const scaleY = Math.max(0.72, Math.min(1.25, dy / targetH));
    const tiltB = Math.max(-0.22, Math.min(0.22, -shearX * 0.34));

    const parts = handAnchor ? getArticulatedChestParts(wImg, sx, sy, sw, sh, rig, flipX) : null;

    if (parts) {
      const lungeBroaden = 1 + Math.min(0.18, Math.abs(shearX) * 0.42);
      const torsoTargetW = (clip.torsoW || Math.round(clip.shoulderW * 0.74)) * lungeBroaden * uX;
      const torsoScaleX = (torsoTargetW / parts.torsoCoreSrcW) * (opts?.scaleX ?? 1);
      const torsoScaleY = (targetH * scaleY) / parts.sh;

      // 1. Draw Neck-to-Waist sheared Torso Core (already pre-flipped if flipX)
      ctx.save();
      ctx.transform(1, tiltB, shearX, scaleY, waistX, waistY);
      const drawTorsoW = Math.max(12, Math.round(parts.sw * torsoScaleX));
      const drawTorsoLeft = -Math.round(parts.torsoCenterX * torsoScaleX);
      ctx.drawImage(parts.torsoCanvas, 0, 0, parts.sw, parts.sh, drawTorsoLeft, -targetH, drawTorsoW, targetH);
      ctx.restore();

      // 2. Compute anatomical shoulder sockets + natural shrug lift when arms reach high/horizontal
      const shoulderHalfW = torsoTargetW * 0.48 * (opts?.scaleX ?? 1);
      const shoulderYLocal = -targetH * 0.88;
      let shoulderLX = waistX - shoulderHalfW + shearX * shoulderYLocal;
      let shoulderLY = waistY + tiltB * -shoulderHalfW + scaleY * shoulderYLocal;
      let shoulderRX = waistX + shoulderHalfW + shearX * shoulderYLocal;
      let shoulderRY = waistY + tiltB * shoulderHalfW + scaleY * shoulderYLocal;

      const leftHandAnchor = baseFlip ? handAnchor.main : handAnchor.off;
      const rightHandAnchor = baseFlip ? handAnchor.off : handAnchor.main;
      const leftHx = leftHandAnchor ? drawX + leftHandAnchor.fx * drawW : shoulderLX - 12 * uX;
      const leftHy = leftHandAnchor ? drawTopY + leftHandAnchor.fy * drawH : shoulderLY + 32 * uY;
      const rightHx = rightHandAnchor ? drawX + rightHandAnchor.fx * drawW : shoulderRX + 12 * uX;
      const rightHy = rightHandAnchor ? drawTopY + rightHandAnchor.fy * drawH : shoulderRY + 32 * uY;

      if (leftHy < shoulderLY + 14 * uY) {
        shoulderLY -= Math.min(5.5 * uY, (shoulderLY + 14 * uY - leftHy) * 0.30);
      }
      if (rightHy < shoulderRY + 14 * uY) {
        shoulderRY -= Math.min(5.5 * uY, (shoulderRY + 14 * uY - rightHy) * 0.30);
      }

      const sU = Math.min(torsoScaleX * 1.08, Math.max(torsoScaleY, (torsoScaleX + torsoScaleY) * 0.54));
      const upperArmL = 22 * uX;
      const forearmL = 21 * uX;

      const drawSleeveSegment = (seg, x0, y0, x1, y1, cov, minLS, maxLS, maxRot, extraSwingRot) => {
        if (!seg) return;
        const adx = x1 - x0;
        const ady = y1 - y0;
        const alen = Math.hypot(adx, ady);
        const aang = Math.atan2(ady, adx);
        let dAng = aang - seg.restAngle;
        while (dAng > Math.PI) dAng -= Math.PI * 2;
        while (dAng < -Math.PI) dAng += Math.PI * 2;
        const clampedAng = Math.max(-maxRot, Math.min(maxRot, dAng));
        const lenBlend = Math.min(1, Math.max(0, (alen - 3 * uX) / (8 * uX)));
        const rot = clampedAng * lenBlend + (extraSwingRot || 0);

        const naturalLen = Math.max(5, seg.restLen * sU);
        const desiredLen = Math.max(7 * uY, alen * cov);
        const lenScale = Math.max(minLS, Math.min(maxLS, desiredLen / naturalLen));

        ctx.save();
        ctx.imageSmoothingEnabled = false;
        ctx.translate(Math.round(x0), Math.round(y0));
        ctx.rotate(seg.restAngle + rot);
        if (Math.abs(lenScale - 1) > 0.02) ctx.scale(lenScale, 1);
        ctx.rotate(-seg.restAngle);
        ctx.drawImage(
          seg.canvas,
          0,
          0,
          seg.w,
          seg.h,
          -Math.round(seg.pivotX * sU),
          -Math.round(seg.pivotY * sU),
          Math.round(seg.w * sU),
          Math.round(seg.h * sU)
        );
        ctx.restore();
      };

      const drawArmRig = (sleeveRig, isLeft, sxPos, syPos, hx, hy, swingRot) => {
        if (!sleeveRig?.upper) return;
        const elbow = solveArmElbowIK(sxPos, syPos, hx, hy, isLeft, upperArmL, forearmL);
        if (sleeveRig.lower) {
          // 2-bone full sleeve: forearm tube (elbow -> wrist) beneath upper sleeve (shoulder -> elbow)
          drawSleeveSegment(sleeveRig.lower, elbow.x, elbow.y, hx, hy, 0.94, 0.65, 1.45, 2.5, swingRot * 0.5);
          drawSleeveSegment(sleeveRig.upper, sxPos, syPos, elbow.x, elbow.y, 1.14, 0.72, 1.40, rig.maxRotDelta, swingRot);
        } else {
          drawSleeveSegment(
            sleeveRig.upper,
            sxPos,
            syPos,
            elbow.x,
            elbow.y,
            rig.elbowCov,
            rig.minLenScale,
            rig.maxLenScale,
            rig.maxRotDelta,
            swingRot
          );
        }
      };

      drawArmRig(parts.leftSleeve, true, shoulderLX, shoulderLY, leftHx, leftHy, opts?.sleeveSwingL || 0);
      drawArmRig(parts.rightSleeve, false, shoulderRX, shoulderRY, rightHx, rightHy, opts?.sleeveSwingR || 0);
    } else {
      const flipScaleX = (flipX ? -1 : 1) * (opts?.scaleX ?? 1);
      ctx.transform(1, tiltB, shearX, scaleY, waistX, waistY);
      if (flipScaleX !== 1) ctx.scale(flipScaleX, 1);
      ctx.drawImage(wImg, sx, sy, sw, sh, -Math.round(targetW * 0.5), -targetH, targetW, targetH);
    }
  } else {
    const flipScaleX = (flipX ? -1 : 1) * (opts?.scaleX ?? 1);
    const tx = drawX + Math.round(torsoAnchor.fx * drawW) + Math.round(opts?.dxPx || 0);
    const ty = drawTopY + Math.round(torsoAnchor.fy * drawH) + Math.round(opts?.dyPx || 0);
    const topOffset = Math.round((clip.neckOff - 2) * uY);
    const rot = (torsoAnchor.rot || 0) + (opts?.rotOffset || 0);
    const scaleY = opts?.scaleY ?? 1;
    ctx.translate(tx, ty);
    if (rot) ctx.rotate(rot);
    if (flipScaleX !== 1 || scaleY !== 1) ctx.scale(flipScaleX, scaleY);
    ctx.drawImage(wImg, sx, sy, sw, sh, -Math.round(targetW * 0.5), topOffset, targetW, targetH);
  }
  ctx.restore();
}

/**
 * Computes coupled per-slot kinematics across walk, idle, windup, attack/strike,
 * cast, recover, dash, and hit states so equipped armor, helmets, amulets,
 * quivers, gloves, and weapons move cohesively with the body instead of sitting
 * rigidly frozen on top of animated sprite frames.
 *
 * All forward-directed dx and rot values use canonical screen-forward sign
 * (+dx = forward, +rot = lean/swing forward); callers inside `baseFlip` flip
 * those signs with `fwdSign = spec.baseFlip ? -1 : 1`.
 */
function computeGearKinematics(pose, poseInput, tClock, scaleRatio, opts = {}) {
  const s = scaleRatio || 1;
  const state = pose.state || 'idle';
  const p = clamp01(pose.t || 0);
  const activeStance = opts.activeStance || 'none';
  const hasCustomStance = Boolean(opts.hasCustomStance);
  const isHoldingBow = Boolean(opts.isHoldingBow);
  const isHoldingRifle = Boolean(opts.isHoldingRifle);
  const isSpinning = Boolean(poseInput?.spinTimer > 0);
  const isCastAction =
    state === 'cast' ||
    poseInput?.motionAction === 'cast' ||
    activeStance === 'war_cry' ||
    activeStance === 'channel_hover' ||
    activeStance === 'ground_plant';

  const k = {
    bodyOx: 0,
    bodyOy: 0,
    bodyLeanRot: 0,
    headDx: 0,
    headDy: 0,
    chestDx: 0,
    chestDy: 0,
    chestRot: 0,
    chestScaleX: 1,
    helmDx: 0,
    helmDy: 0,
    helmRot: 0,
    amuletDx: 0,
    amuletDy: 0,
    amuletRot: 0,
    quiverDx: 0,
    quiverDy: 0,
    quiverRot: 0,
    mainDx: 0,
    mainDy: 0,
    mainRot: 0,
    offDx: 0,
    offDy: 0,
    offRot: 0,
    dustAlpha: 0,
    dustProgress: 0,
  };

  if (state === 'idle') {
    const breath = Math.sin(tClock * 2.4);
    const lagBreath = Math.sin(tClock * 2.4 - 0.45);
    k.chestDy = Math.round(breath * 0.5 * s);
    k.headDy = Math.round(lagBreath * 0.4 * s);
    k.helmDy = k.headDy;
    k.amuletDy = Math.round(breath * 0.5 * s);
    k.amuletRot = lagBreath * 0.025;
    k.quiverDy = Math.round(breath * 0.45 * s);
    k.mainRot = breath * 0.02;
    k.offRot = -breath * 0.014;
    return k;
  }

  if (state === 'walk') {
    const hasWp = typeof poseInput?.walkPhase === 'number' && poseInput.walkPhase > 0;
    const wAngle = hasWp
      ? poseInput.walkPhase
      : ((pose.strideStep || 0) % 4) * (Math.PI * 0.5) + Math.PI * 0.25;
    // Stride oscillation: +1 on beat 0 (walk_a), 0 on beat 1 (passing), -1 on beat 2 (walk_b), 0 on beat 3
    const strideSwing = Math.sin(wAngle + Math.PI * 0.25);
    // Double-frequency step bounce: +1 on foot-plant (beats 0 & 2), -1 on passing apex (beats 1 & 3)
    const bounceWave = Math.sin(2 * wAngle);
    // Quarter-beat secondary lag for worn gear inertia
    const lagBounce = Math.sin(2 * wAngle - 0.62);
    const lagSwing = Math.sin(wAngle + Math.PI * 0.25 - 0.42);

    k.bodyOx = Math.round(strideSwing * 1.0);
    k.bodyOy = Math.round(bounceWave * 1.5);
    k.bodyLeanRot = 0.03 + strideSwing * 0.014;

    k.chestDx = Math.round(strideSwing * 0.7 * s);
    k.chestDy = Math.round(bounceWave * 0.5 * s);
    k.chestRot = strideSwing * 0.032;
    k.chestScaleX = 1 - Math.abs(strideSwing) * 0.03 + strideSwing * 0.016;

    k.headDx = Math.round(lagSwing * 0.4 * s);
    k.headDy = Math.round(lagBounce * 0.55 * s);
    k.helmDx = k.headDx;
    k.helmDy = k.headDy;
    k.helmRot = lagSwing * 0.025;

    k.amuletDx = Math.round(lagSwing * 0.75 * s);
    k.amuletDy = Math.round(lagBounce * 0.75 * s);
    k.amuletRot = -lagSwing * 0.09;

    k.quiverDx = Math.round(-lagSwing * 0.65 * s);
    k.quiverDy = Math.round(lagBounce * 0.85 * s);
    k.quiverRot = -lagSwing * 0.07;

    // Keep weapons strictly welded to the baked fist anchor (mainDx/Dy = 0); swing via wrist pivot
    const mainSwingAmp = isHoldingBow ? 0.075 : 0.16;
    k.mainRot = strideSwing * mainSwingAmp;
    k.offRot = -strideSwing * 0.095;

    if (bounceWave > 0.35) {
      k.dustProgress = clamp01((bounceWave - 0.35) / 0.65);
      k.dustAlpha = (1 - k.dustProgress * 0.65) * 0.48;
    }
    return k;
  }

  if (state === 'windup') {
    const coil = Math.sin(p * Math.PI * 0.5);
    const leanMag =
      activeStance === 'overhead_slam'
        ? -0.09
        : activeStance === 'bat_swing'
          ? -0.10
          : activeStance === 'bow_draw' || isHoldingBow
            ? -0.042
            : activeStance === 'ground_plant'
              ? 0.03
              : isCastAction
                ? -0.05
                : -0.07;

    k.bodyLeanRot = isSpinning ? 0 : leanMag * coil;
    k.chestDx = Math.round(-0.8 * coil * s);
    k.chestDy = Math.round((activeStance === 'war_cry' ? 1.0 : 0.7) * coil * s);
    k.chestRot = (activeStance === 'bat_swing' ? -0.085 : -0.05) * coil;
    k.chestScaleX = 1 - (activeStance === 'bat_swing' ? 0.07 : 0.045) * coil;

    k.headDx = Math.round(-0.5 * coil * s);
    k.headDy = Math.round(0.45 * coil * s);
    k.helmDx = k.headDx;
    k.helmDy = k.headDy;
    k.helmRot = -0.04 * coil;

    k.amuletDx = Math.round(-0.9 * coil * s);
    k.amuletDy = Math.round(0.6 * coil * s);
    k.amuletRot = 0.12 * coil;

    k.quiverDx = Math.round(-0.75 * coil * s);
    k.quiverDy = Math.round(0.6 * coil * s);
    k.quiverRot = -0.085 * coil;

    if (!hasCustomStance && !isHoldingRifle) {
      if (isHoldingBow) {
        k.mainRot = -0.09 * coil;
      } else if (isCastAction) {
        k.mainRot = -0.28 * coil;
        k.offRot = 0.14 * coil;
      } else {
        k.mainRot = -0.38 * coil;
        k.offRot = 0.12 * coil;
      }
    }
    return k;
  }

  if (state === 'attack' || state === 'strike' || state === 'cast') {
    const snap = clamp01(p * 1.85);
    const easeSnap = 1 - (1 - snap) * (1 - snap);
    const impact = Math.sin(clamp01(p * 1.4) * Math.PI);

    if (activeStance === 'rifle_auto' || isHoldingRifle) {
      const kick = Math.max(0, 1 - p * 1.65);
      k.bodyLeanRot = -0.042 * kick;
      k.chestDx = Math.round(-0.8 * kick * s);
      k.chestRot = -0.035 * kick;
      k.headDx = Math.round(-0.5 * kick * s);
      k.helmDx = k.headDx;
      k.helmRot = -0.035 * kick;
      k.quiverDx = Math.round(-0.75 * kick * s);
      k.quiverRot = -0.08 * kick;
      return k;
    }

    if (isCastAction) {
      k.bodyLeanRot = isSpinning ? 0 : (activeStance === 'ground_plant' ? 0.08 : 0.045) * easeSnap;
      k.chestDy = Math.round((activeStance === 'ground_plant' ? 1.0 : -0.8) * impact * s);
      k.chestRot = 0.045 * easeSnap;
      k.chestScaleX = 1 + 0.03 * impact;

      k.headDy = Math.round((activeStance === 'ground_plant' ? 0.55 : -0.5) * impact * s);
      k.helmDy = k.headDy;
      k.helmRot = 0.038 * easeSnap;

      k.amuletDy = Math.round(-0.9 * impact * s);
      k.amuletRot = -0.14 * impact;
      k.quiverDy = Math.round(-0.7 * impact * s);
      k.quiverRot = 0.08 * impact;

      if (!hasCustomStance) {
        k.mainRot = 0.26 * easeSnap;
        k.offRot = -0.12 * easeSnap;
      }
      return k;
    }

    if (isHoldingBow || activeStance === 'bow_draw') {
      const kick = Math.max(0, 1 - p * 1.65);
      k.bodyLeanRot = 0.04 * easeSnap - 0.025 * kick;
      k.chestDx = Math.round((0.8 * easeSnap - 0.7 * kick) * s);
      k.chestRot = 0.04 * easeSnap;
      k.chestScaleX = 1 - 0.038 * easeSnap;
      k.headDx = Math.round(0.45 * easeSnap * s);
      k.helmDx = k.headDx;
      k.helmRot = 0.028 * easeSnap;
      k.amuletRot = -0.10 * kick;
      k.quiverDx = Math.round(-0.8 * kick * s);
      k.quiverRot = 0.11 * kick;

      if (!hasCustomStance) {
        k.mainRot = 0.10 * easeSnap;
      }
      return k;
    }

    // Melee strike / custom melee stances: wrist-pivot weapon snap with zero grip detachment
    const strikeLean =
      activeStance === 'overhead_slam'
        ? 0.11
        : activeStance === 'bat_swing'
          ? 0.095
          : activeStance === 'shield_thrust'
            ? 0.085
            : 0.08;
    k.bodyLeanRot = isSpinning ? 0 : strikeLean * easeSnap;
    k.chestDx = Math.round(1.0 * easeSnap * s);
    k.chestDy = Math.round(0.45 * easeSnap * s);
    k.chestRot = (activeStance === 'bat_swing' ? 0.095 : 0.07) * easeSnap;
    k.chestScaleX = 1 + 0.04 * Math.sin(easeSnap * Math.PI) - 0.028 * easeSnap;

    k.headDx = Math.round(0.55 * easeSnap * s);
    k.headDy = Math.round(0.35 * easeSnap * s);
    k.helmDx = k.headDx;
    k.helmDy = k.headDy;
    k.helmRot = 0.045 * easeSnap;

    k.amuletDx = Math.round(1.1 * easeSnap * s);
    k.amuletRot = -0.17 * impact;
    k.quiverDx = Math.round(0.75 * easeSnap * s);
    k.quiverRot = 0.12 * impact;

    if (!hasCustomStance) {
      k.mainRot = -0.28 + 0.78 * easeSnap;
      k.offRot = -0.14 * easeSnap;
    }
    return k;
  }

  if (state === 'recover') {
    if (activeStance === 'rifle_auto' || isHoldingRifle) {
      const hold = p < 0.82 ? 1 : Math.max(0, 1 - (p - 0.82) / 0.18);
      k.bodyLeanRot = 0.015 * hold;
      return k;
    }
    const back = (1 - p) * (1 - p);
    const settleWave = Math.sin(p * Math.PI);
    k.bodyLeanRot = 0.05 * back;
    k.chestDx = Math.round(0.65 * back * s);
    k.chestRot = 0.042 * back;
    k.chestScaleX = 1 - 0.02 * back;
    k.headDx = Math.round(0.4 * back * s);
    k.helmDx = k.headDx;
    k.helmRot = 0.028 * back;
    k.amuletRot = 0.08 * settleWave;
    k.quiverRot = -0.055 * settleWave;

    if (!hasCustomStance) {
      k.mainRot = (isHoldingBow ? 0.07 : 0.28) * back;
      k.offRot = -0.07 * back;
    }
    return k;
  }

  if (state === 'dash') {
    k.bodyLeanRot = 0.095;
    k.chestRot = 0.05;
    k.chestScaleX = 0.95;
    k.helmRot = 0.04;
    k.amuletRot = 0.15;
    k.quiverRot = -0.13;
    k.mainRot = -0.20;
    k.offRot = 0.12;
    return k;
  }

  if (state === 'hit' || state === 'stun') {
    const recoil = state === 'hit' ? 1 : 0.55;
    k.bodyLeanRot = -0.08 * recoil;
    k.chestDx = Math.round(-0.85 * recoil * s);
    k.chestRot = -0.065 * recoil;
    k.headDx = Math.round(-0.6 * recoil * s);
    k.headDy = Math.round(-0.3 * recoil * s);
    k.helmDx = k.headDx;
    k.helmDy = k.headDy;
    k.helmRot = -0.08 * recoil;
    k.amuletDx = Math.round(-1.0 * recoil * s);
    k.amuletRot = 0.16 * recoil;
    k.quiverDx = Math.round(-0.8 * recoil * s);
    k.quiverRot = -0.12 * recoil;
    k.mainRot = 0.22 * recoil;
    k.offRot = -0.16 * recoil;
    return k;
  }

  return k;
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

  const hasEqObj = Boolean(eq && typeof eq === 'object');
  const mainItemPre = hasEqObj ? eq.MainHand || null : null;
  const mainKeyPre = resolveEquippedGearSpriteKey(mainItemPre, 'MainHand', classId);
  const mainMetaPre = mainKeyPre ? GEAR_SPRITE_META[mainKeyPre] : null;
  const gearKin = computeGearKinematics(pose, poseInput, tClock, scaleRatio, {
    activeStance,
    hasCustomStance,
    isHoldingBow: Boolean(mainMetaPre?.isBow),
    isHoldingRifle: Boolean(mainMetaPre?.isRifle),
  });

  // Crisp discrete integer anchor offsets kept firmly grounded on the floor
  let ox = 0;
  let oy = 0;
  if (hasCustomStance && (pose.state === 'windup' || pose.state === 'strike' || pose.state === 'cast' || pose.state === 'recover')) {
    ox = stanceTf.ox;
    oy = stanceTf.oy;
  } else if (pose.state === 'idle') {
    oy = 0;
  } else if (pose.state === 'walk') {
    ox = gearKin.bodyOx;
    oy = gearKin.bodyOy;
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

    // Subtle grounded pixel dust specks behind the planted heel during walk contact beats
    if (pose.state === 'walk' && gearKin.dustAlpha > 0.04) {
      const fDir = pose.flip ? -1 : 1;
      const dProg = gearKin.dustProgress;
      const dustU = Math.max(2, Math.round(2 * scaleRatio));
      const d1x = Math.round(x - fDir * (9 + dProg * 7) * scaleRatio);
      const d1y = Math.round(y - (1 + dProg * 3) * scaleRatio);
      const d2x = Math.round(x - fDir * (5 + dProg * 5) * scaleRatio);
      const d2y = Math.round(y + Math.round(1 * scaleRatio) - dProg * 2 * scaleRatio);
      ctx.save();
      ctx.globalAlpha = gearKin.dustAlpha * (pose.stealth ? 0.45 : 1);
      ctx.fillStyle = '#c8bca6';
      ctx.fillRect(d1x, d1y, dustU, dustU);
      ctx.fillStyle = '#9c907b';
      ctx.fillRect(d2x, d2y, Math.max(1, dustU - 1), Math.max(1, dustU - 1));
      ctx.restore();
    }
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
    if (gearKin.bodyLeanRot) ctx.rotate(gearKin.bodyLeanRot);
    if (spinScaleX !== 1) ctx.scale(spinScaleX, 1);

    ctx.save();
    if (spec.baseFlip) ctx.scale(-1, 1);
    const fwdSign = spec.baseFlip ? -1 : 1;
    const drawX = -Math.round(drawW * spec.footFracX);
    // Sink the 3/4 stance slightly so both front and rear soles press directly into the contact shadow
    const groundSinkPx = options.drawShadow !== false ? Math.round(drawH * 0.07) : 2;
    const drawTopY = -drawH + groundSinkPx;
    const isBackView = Boolean(pose.facingBack);
    const dedicatedBackEntry = isBackView ? getLoadedHeroBackRefSprite(classId) : null;
    const activeBaseEntry = dedicatedBackEntry || entry;
    const srcImg = useFlash && activeBaseEntry.flashCanvas ? activeBaseEntry.flashCanvas : activeBaseEntry.img;
    const hasDedicatedBackHands = Boolean(isBackView && spec.backHandAnchors?.[frameIndex]);
    const handAnchor = hasDedicatedBackHands
      ? spec.backHandAnchors[frameIndex]
      : (spec.handAnchors?.[frameIndex] || null);
    const headAnchor =
      (isBackView && spec.backHeadAnchors?.[frameIndex]) || spec.headAnchors?.[frameIndex] || null;
    const neutralHeadAnchor =
      (isBackView && spec.backHeadAnchors?.[0]) || spec.headAnchors?.[0] || null;
    const torsoAnchor =
      (isBackView && spec.backTorsoAnchors?.[frameIndex]) || spec.torsoAnchors?.[frameIndex] || null;
    const neutralTorsoAnchor =
      (isBackView && spec.backTorsoAnchors?.[0]) || spec.torsoAnchors?.[0] || null;
    const amuletAnchor = spec.amuletAnchors?.[frameIndex] || null;
    const backAnchor = spec.backAnchors?.[frameIndex] || null;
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
    const heroBaseImg = helmHeadMask !== 'none'
      ? getHelmMaskedHeroCanvas(activeBaseEntry, spec, helmHeadMask, useFlash, isBackView) || srcImg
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
          useFlash,
          isBackView
        )
      : null;

    // Coupled head & helmet offsets: when headCanvas is separate we shift head + helm together;
    // when head is baked into heroBaseImg, damp helm translational offset so it stays seated on scalp.
    const headShiftX = paperdollParts ? Math.round(gearKin.headDx * fwdSign) : 0;
    const headShiftY = paperdollParts ? Math.round(gearKin.headDy) : 0;
    const helmDxPx = paperdollParts
      ? Math.round(gearKin.helmDx * fwdSign)
      : Math.round(gearKin.helmDx * 0.45 * fwdSign);
    const helmDyPx = paperdollParts
      ? Math.round(gearKin.helmDy)
      : Math.round(gearKin.helmDy * 0.45);
    const helmRotOffset = gearKin.helmRot * fwdSign;

    const chestDxPx = Math.round(gearKin.chestDx * fwdSign);
    const chestDyPx = Math.round(gearKin.chestDy);
    const chestRotOffset = gearKin.chestRot * fwdSign;
    const chestScaleX = gearKin.chestScaleX;

    const amuletDxPx = Math.round(gearKin.amuletDx * fwdSign);
    const amuletDyPx = Math.round(gearKin.amuletDy);
    const amuletRotOffset = gearKin.amuletRot * fwdSign;

    const quiverDxPx = Math.round(gearKin.quiverDx * fwdSign);
    const quiverDyPx = Math.round(gearKin.quiverDy);
    const quiverRotOffset = gearKin.quiverRot * fwdSign;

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

    const combinedMainDx = (stanceTf.mainDx + gearKin.mainDx) * fwdSign;
    const combinedMainDy = stanceTf.mainDy + gearKin.mainDy;
    const combinedMainRot = stanceTf.mainRot + gearKin.mainRot;
    const combinedOffDx = (stanceTf.offDx + gearKin.offDx) * fwdSign;
    const combinedOffDy = stanceTf.offDy + gearKin.offDy;
    const combinedOffRot = stanceTf.offRot + gearKin.offRot;

    const gloveOpts = {
      mainDx: Math.round(combinedMainDx * 0.6),
      mainDy: Math.round(combinedMainDy * 0.6),
      offDx: Math.round(combinedOffDx * 0.6),
      offDy: Math.round(combinedOffDy * 0.6),
    };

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
          const walkBob = Math.round(gearKin.mainDy);
          rifleRot = (isBackView ? 0.18 : 0.34) + gearKin.mainRot * 0.4;
          rifleDx = -Math.round(drawW * 0.08) + Math.round(gearKin.mainDx * 0.5);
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
        const bowScreenRot = bowBase + frameTilt + combinedMainRot + (isBackView ? -0.14 : 0);
        drawAnchoredGearSprite(ctx, mainKey, handAnchor.main, drawX, drawTopY, drawW, drawH, useFlash, mainItem, {
          baseFlip: spec.baseFlip,
          overrideRot: spec.baseFlip ? -bowScreenRot : bowScreenRot,
          dxPx: combinedMainDx,
          dyPx: combinedMainDy + (isBackView ? -Math.round(2 * scaleRatio) : 0),
        });
      } else {
        drawAnchoredGearSprite(ctx, mainKey, handAnchor.main, drawX, drawTopY, drawW, drawH, useFlash, mainItem, {
          baseFlip: spec.baseFlip,
          rotOffset: combinedMainRot * fwdSign + (isBackView ? (spec.baseFlip ? 0.14 : -0.14) : 0),
          dxPx: combinedMainDx,
          dyPx: combinedMainDy + (isBackView ? -Math.round(2 * scaleRatio) : 0),
        });
      }
    };

    const drawOffHandLayer = () => {
      if (!showOffWeapon || !handAnchor?.off || isBackOffhand) return;
      drawAnchoredGearSprite(ctx, offKey, handAnchor.off, drawX, drawTopY, drawW, drawH, useFlash, offItem, {
        baseFlip: spec.baseFlip,
        isOffHand: true,
        useBackSprite: isBackView,
        rotOffset: offRotOffset + combinedOffRot * fwdSign,
        dxPx: combinedOffDx,
        dyPx: offFloatDy + combinedOffDy + (isBackView ? -Math.round(2 * scaleRatio) : 0),
      });
    };

    if (isBackView) {
      // === 3/4 BACK VIEW DEPTH ORDER (Paper-doll part-clipped compositing) ===
      // 1. Weapons, shields (interior rear view), & hands reach forward-away BEHIND the hero's back silhouette
      drawOffHandLayer();
      drawMainWeaponLayer();
      if (gloveItem) {
        drawGloveCuffs(ctx, handAnchor, drawX, drawTopY, drawW, drawH, useFlash, gloveItem, gloveOpts);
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

      // 3. Articulated neck-to-waist rear chest armor + shoulder-rigged sleeves/pauldrons
      if (showChest && chestKey) {
        drawFittedChestSprite(ctx, chestKey, torsoAnchor, spec, drawX, drawTopY, drawW, drawH, useFlash, chestItem, {
          baseFlip: spec.baseFlip,
          useBackSprite: true,
          headAnchor,
          handAnchor,
          neutralHeadAnchor,
          neutralTorsoAnchor,
          collarDxPx: headShiftX,
          collarDyPx: headShiftY,
          waistDxPx: Math.round(chestDxPx * 0.35),
          waistDyPx: chestDyPx,
          shearOffset: -chestRotOffset * 0.5,
          scaleX: chestScaleX,
          sleeveSwingL: (spec.baseFlip ? gearKin.mainRot : gearKin.offRot) * 0.2 * fwdSign,
          sleeveSwingR: (spec.baseFlip ? gearKin.offRot : gearKin.mainRot) * 0.2 * fwdSign,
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
          drawX + headShiftX,
          drawTopY + headShiftY,
          drawW,
          drawH
        );
      }

      // 5. Back-mounted quiver (rear-view seam & strap) ON TOP OF THE BACK/CLOAK in back view!
      if (showOffWeapon && isBackOffhand && backAnchor) {
        const quiverBackAnchor = {
          fx: torsoAnchor ? torsoAnchor.fx + (spec.baseFlip ? 0.03 : -0.03) : backAnchor.fx,
          fy: torsoAnchor ? torsoAnchor.fy - 0.04 : backAnchor.fy,
          rot: (torsoAnchor?.rot || 0) + (spec.baseFlip ? 0.28 : -0.28),
        };
        drawAnchoredGearSprite(ctx, offKey, quiverBackAnchor, drawX, drawTopY, drawW, drawH, useFlash, offItem, {
          baseFlip: spec.baseFlip,
          useBackSprite: true,
          forceFlipX: false,
          dxPx: quiverDxPx,
          dyPx: quiverDyPx,
          rotOffset: quiverRotOffset,
        });
      }

      // 6. Dedicated rear-view helmet (per-model calibrated offset & trim bounds)
      if (showHelmet && helmKey) {
        drawAnchoredGearSprite(ctx, helmKey, headAnchor, drawX, drawTopY, drawW, drawH, useFlash, helmItem, {
          baseFlip: spec.baseFlip,
          useBackSprite: true,
          dxPx: helmDxPx,
          dyPx: helmDyPx,
          rotOffset: helmRotOffset,
        });
      }
    } else {
      // === 3/4 FRONT VIEW DEPTH ORDER (Paper-doll part-clipped compositing) ===
      // 1. Back-mounted quiver or behind-body offhand
      if (showOffWeapon && isBackOffhand && backAnchor) {
        drawAnchoredGearSprite(ctx, offKey, backAnchor, drawX, drawTopY, drawW, drawH, useFlash, offItem, {
          baseFlip: spec.baseFlip,
          forceFlipX: true,
          dxPx: quiverDxPx,
          dyPx: quiverDyPx,
          rotOffset: quiverRotOffset,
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

      // 3. Articulated neck-to-waist front chest armor + shoulder-rigged sleeves/pauldrons
      if (showChest && chestKey) {
        drawFittedChestSprite(ctx, chestKey, torsoAnchor, spec, drawX, drawTopY, drawW, drawH, useFlash, chestItem, {
          baseFlip: spec.baseFlip,
          headAnchor,
          handAnchor,
          neutralHeadAnchor,
          neutralTorsoAnchor,
          collarDxPx: headShiftX,
          collarDyPx: headShiftY,
          waistDxPx: Math.round(chestDxPx * 0.35),
          waistDyPx: chestDyPx,
          shearOffset: -chestRotOffset * 0.5,
          scaleX: chestScaleX,
          sleeveSwingL: (spec.baseFlip ? gearKin.mainRot : gearKin.offRot) * 0.2 * fwdSign,
          sleeveSwingR: (spec.baseFlip ? gearKin.offRot : gearKin.mainRot) * 0.2 * fwdSign,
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
          drawX + headShiftX,
          drawTopY + headShiftY,
          drawW,
          drawH
        );
      }

      // 4. Amulet pendant at neckline
      if (showAmulet && amuletKey) {
        drawAnchoredGearSprite(ctx, amuletKey, amuletAnchor, drawX, drawTopY, drawW, drawH, useFlash, amuletItem, {
          baseFlip: spec.baseFlip,
          dxPx: amuletDxPx,
          dyPx: amuletDyPx,
          rotOffset: amuletRotOffset,
        });
      }

      // 5. Helmet / Beret / Crown / Bone Diadem (per-model calibrated offset & trim bounds)
      if (showHelmet && helmKey) {
        drawAnchoredGearSprite(ctx, helmKey, headAnchor, drawX, drawTopY, drawW, drawH, useFlash, helmItem, {
          baseFlip: spec.baseFlip,
          dxPx: helmDxPx,
          dyPx: helmDyPx,
          rotOffset: helmRotOffset,
        });
      }

      // 6. Gloves wrist cuffs
      if (gloveItem) {
        drawGloveCuffs(ctx, handAnchor, drawX, drawTopY, drawW, drawH, useFlash, gloveItem, gloveOpts);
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

export {
  HERO_REF_SPECS,
  GEAR_SPRITE_META,
  resolveEquippedGearSpriteKey,
  getLoadedWeaponSprite,
  getLoadedBackGearSprite,
};

