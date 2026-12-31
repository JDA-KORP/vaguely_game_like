/**
 * Reference-Guided Ragnarok Online × Diablo III 3/4 Isometric Hero Rig Renderer
 *
 * Pure render-layer module (browser/Canvas only). Keeps core/ and data/ free
 * of browser/Canvas globals while preserving all 7-slot equipment attachments,
 * crisp integer pixel scaling (imageSmoothingEnabled = false), multi-tone
 * shading ramps, grounded contact shadows, and non-wobbly state animations.
 */

import { RENDER_SCALE } from './renderScale.js';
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

const GEAR_SPRITE_META = Object.freeze({
  dagger_crimson: { gx: 0.20, gy: 0.80, scale: 0.92 },
  dagger_venom: { gx: 0.20, gy: 0.80, scale: 0.92 },
  sword_broadsword: { gx: 0.22, gy: 0.78, scale: 1.00 },
  axe_handaxe: { gx: 0.24, gy: 0.78, scale: 0.98, mirrorBladeWhenBaseFlip: true },
  bow_longbow: { gx: 0.56, gy: 0.56, scale: 1.00, isBow: true },
  wand_oakwood: { gx: 0.20, gy: 0.80, scale: 0.88 },
  staff_eldritch: { gx: 0.35, gy: 0.65, scale: 1.08 },
  mace_sunmace: { gx: 0.20, gy: 0.80, scale: 0.96 },
  spear_templar: { gx: 0.34, gy: 0.66, scale: 1.12 },
  shield_buckler: { gx: 0.50, gy: 0.50, scale: 0.92, isShield: true, isUpright: true },
  shield_aegis: { gx: 0.50, gy: 0.50, scale: 0.96, isShield: true, isUpright: true, facing: 'right' },
  quiver_emerald: { gx: 0.52, gy: 0.48, scale: 0.84, isBack: true, isUpright: true, facing: 'right' },
  focus_orb: { gx: 0.50, gy: 0.50, scale: 0.74, isFloating: true, isUpright: true },
  grimoire_tome: { gx: 0.50, gy: 0.52, scale: 0.76, isUpright: true, facing: 'right' },
  relic_holy: { gx: 0.50, gy: 0.62, scale: 0.76, isUpright: true },
  helm_iron: { gx: 0.48, gy: 0.52, scale: 1.05, isHelm: true, headMask: 'crown', facing: 'left' },
  helm_beret: { gx: 0.45, gy: 0.90, scale: 0.92, isHelm: true, headMask: 'crown', facing: 'right' },
  helm_crown: { gx: 0.50, gy: 0.98, scale: 0.80, isHelm: true, headMask: 'none', facing: 'right' },
  helm_bone: { gx: 0.50, gy: 0.62, scale: 0.98, isHelm: true, headMask: 'crown', facing: 'right' },
  chest_plate: { gx: 0.50, gy: 0.46, scale: 0.88, isChest: true, facing: 'right' },
  chest_mantle: { gx: 0.50, gy: 0.46, scale: 0.88, isChest: true, facing: 'right' },
  chest_robe: { gx: 0.50, gy: 0.46, scale: 0.88, isChest: true, facing: 'right' },
  chest_shadow: { gx: 0.50, gy: 0.46, scale: 0.88, isChest: true, facing: 'right' },
  amulet_pendant: { gx: 0.50, gy: 0.30, scale: 0.62, isAmulet: true },
  // Bespoke 64x64 Weapons (calibrated to match 55x56 / 54x53 reference weapons)
  wpn_holy_scepter: { gx: 0.20, gy: 0.80, scale: 0.88, noTint: true },
  wpn_tempered_broadsword: { gx: 0.22, gy: 0.78, scale: 0.90, noTint: true },
  // Bespoke 64x64 Amulets (calibrated to match 22x28 @ 0.62 reference pendant)
  amulet_sapphire: { gx: 0.50, gy: 0.30, scale: 0.31, isAmulet: true, noTint: true },
  amulet_soulstone: { gx: 0.50, gy: 0.30, scale: 0.31, isAmulet: true, noTint: true },
  mythic_signet_plagueward: { gx: 0.50, gy: 0.30, scale: 0.31, isAmulet: true, noTint: true },
  mythic_reaper_executioner: { gx: 0.50, gy: 0.30, scale: 0.31, isAmulet: true, noTint: true },
  mythic_chronoweave_pendant: { gx: 0.50, gy: 0.30, scale: 0.31, isAmulet: true, noTint: true },
  set_astral_amulet: { gx: 0.50, gy: 0.30, scale: 0.31, isAmulet: true, noTint: true },
  // Bespoke 64x64 Helmets (crowns/circlets perched at brow; full helms/hoods centered)
  mythic_crown_frostward: { gx: 0.50, gy: 0.82, scale: 0.54, isHelm: true, headMask: 'none', noTint: true },
  mythic_stormcaller_crest: { gx: 0.50, gy: 0.55, scale: 0.62, isHelm: true, headMask: 'crown', noTint: true },
  set_astral_helm: { gx: 0.50, gy: 0.82, scale: 0.54, isHelm: true, headMask: 'none', noTint: true },
  set_ossuary_helm: { gx: 0.50, gy: 0.84, scale: 0.56, isHelm: true, headMask: 'none', noTint: true },
  set_marrow_helm: { gx: 0.50, gy: 0.54, scale: 0.62, isHelm: true, headMask: 'full', facing: 'right', noTint: true },
  set_titan_helm: { gx: 0.50, gy: 0.52, scale: 0.64, isHelm: true, headMask: 'crown', noTint: true },
  set_bloodreaver_helm: { gx: 0.50, gy: 0.55, scale: 0.62, isHelm: true, headMask: 'crown', noTint: true },
  set_alphas_helm: { gx: 0.50, gy: 0.54, scale: 0.62, isHelm: true, headMask: 'crown', facing: 'right', noTint: true },
  set_tempest_helm: { gx: 0.50, gy: 0.54, scale: 0.62, isHelm: true, headMask: 'crown', facing: 'right', noTint: true },
  set_coven_helm: { gx: 0.50, gy: 0.80, scale: 0.64, isHelm: true, headMask: 'crown', noTint: true },
  set_stormweaver_helm: { gx: 0.50, gy: 0.82, scale: 0.54, isHelm: true, headMask: 'none', noTint: true },
  // Bespoke 64x64 Chests (calibrated to match 46x50 @ 0.88 reference torso overlay)
  mythic_aegis_undying: { gx: 0.50, gy: 0.47, scale: 0.74, isChest: true, noTint: true },
  mythic_cinderheart_cuirass: { gx: 0.50, gy: 0.47, scale: 0.74, isChest: true, noTint: true },
  set_astral_chest: { gx: 0.50, gy: 0.47, scale: 0.74, isChest: true, noTint: true },
  set_ossuary_chest: { gx: 0.50, gy: 0.47, scale: 0.76, isChest: true, noTint: true },
  set_marrow_chest: { gx: 0.50, gy: 0.47, scale: 0.74, isChest: true, noTint: true },
  set_titan_chest: { gx: 0.50, gy: 0.47, scale: 0.74, isChest: true, noTint: true },
  set_bloodreaver_chest: { gx: 0.50, gy: 0.47, scale: 0.74, isChest: true, noTint: true },
  set_alphas_chest: { gx: 0.50, gy: 0.47, scale: 0.74, isChest: true, noTint: true },
  set_tempest_chest: { gx: 0.50, gy: 0.47, scale: 0.74, isChest: true, noTint: true },
  set_coven_chest: { gx: 0.50, gy: 0.47, scale: 0.74, isChest: true, noTint: true },
  set_stormweaver_chest: { gx: 0.50, gy: 0.47, scale: 0.74, isChest: true, noTint: true },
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
  if (!key || typeof Image === 'undefined') return null;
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
    };
    img.onerror = () => {
      entry.failed = true;
    };
    img.src = url;
  }
  return entry.loaded && !entry.failed && entry.img.naturalWidth > 0 ? entry : null;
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
      // Asymmetric head-clearing ellipse: generous on the back/top hair side, snug on the front arm side
      // Back half-ellipse
      mctx.beginPath();
      mctx.ellipse(
        ax,
        ay + midY,
        backRx,
        halfH,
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
        ay + midY,
        frontRx,
        halfH,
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

function getLoadedHeroRefSprite(classId) {
  const id = classId === 'hero' ? 'warrior' : classId;
  if (!id || typeof Image === 'undefined') return null;
  const url = HERO_REF_SPRITE_URLS[id];
  if (!url) return null;

  let entry = heroRefSpriteCache.get(id);
  if (!entry) {
    const img = new Image();
    entry = { img, loaded: false, failed: false, flashCanvas: null, helmMaskedCanvases: new Map() };
    heroRefSpriteCache.set(id, entry);
    img.onload = () => {
      entry.loaded = true;
      entry.flashCanvas = buildWhiteFlashCanvas(img);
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
  }
  for (const key of Object.keys(WEAPON_SPRITE_URLS)) {
    getLoadedWeaponSprite(key);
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
  const wEntry = getLoadedWeaponSprite(spriteKey);
  if (!wEntry) return;
  const meta = GEAR_SPRITE_META[spriteKey] || { gx: 0.20, gy: 0.80, scale: 0.92 };
  const tinted = !useFlash && !meta.noTint ? getTintedGearCanvas(wEntry, item) : null;
  const wImg = useFlash && wEntry.flashCanvas ? wEntry.flashCanvas : tinted || wEntry.img;
  const scaleMult = opts?.scaleMult ?? 1;
  const scale = (drawH / 160) * (meta.scale || 0.92) * scaleMult;
  const ww = Math.max(8, Math.round(wEntry.img.naturalWidth * scale));
  const wh = Math.max(8, Math.round(wEntry.img.naturalHeight * scale));
  const hx = drawX + Math.round(anchor.fx * drawW) + Math.round(opts?.dxPx || 0);
  const hy = drawTopY + Math.round(anchor.fy * drawH) + Math.round(opts?.dyPx || 0);

  let flipX = Boolean(opts?.forceFlipX);
  const baseFlip = Boolean(opts?.baseFlip);
  if (meta.facing === 'right' && baseFlip) flipX = !flipX;
  else if (meta.facing === 'left' && !baseFlip) flipX = !flipX;

  let rot = (anchor.rot || 0) + (opts?.rotOffset || 0);
  if (meta.mirrorBladeWhenBaseFlip && baseFlip && !opts?.isOffHand) {
    flipX = !flipX;
    rot += Math.PI * 0.5;
  }

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(hx, hy);
  if (rot) ctx.rotate(rot);
  if (flipX) ctx.scale(-1, 1);
  ctx.drawImage(wImg, Math.round(-ww * meta.gx), Math.round(-wh * meta.gy), ww, wh);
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

  const frameKey =
    poseInput?.animFrame ||
    resolveStripFrameFromState(pose.state, pose.strideStep, pose.t);
  const rawIdx = HERO_STRIP_FRAME_INDEX[frameKey] ?? 0;
  const frameIndex = frameCount > 1 ? rawIdx % frameCount : 0;
  const sxSlice = frameIndex * frameW;

  const activeStance = poseInput?.motionStance || poseInput?.motionAction || 'none';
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
    const srcImg = useFlash && entry.flashCanvas ? entry.flashCanvas : img;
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
    const showAmulet = Boolean(amuletAnchor && amuletItem);

    const mainKey = showMainWeapon ? resolveEquippedGearSpriteKey(mainItem, 'MainHand', classId) : null;
    const offKey = showOffWeapon ? resolveEquippedGearSpriteKey(offItem, 'OffHand', classId) : null;
    const helmKey = showHelmet ? resolveEquippedGearSpriteKey(helmItem, 'Helmet', classId) : null;
    const chestKey = showChest ? resolveEquippedGearSpriteKey(chestItem, 'Chest', classId) : null;
    const amuletKey = showAmulet ? resolveEquippedGearSpriteKey(amuletItem, 'Amulet', classId) : null;
    const helmHeadMask = helmKey ? GEAR_SPRITE_META[helmKey]?.headMask || 'none' : 'none';
    const heroBaseImg =
      helmHeadMask !== 'none'
        ? getHelmMaskedHeroCanvas(entry, spec, helmHeadMask, useFlash) || srcImg
        : srcImg;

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

    // 1. Back-mounted quiver or behind-body offhand
    if (showOffWeapon && isBackOffhand && backAnchor) {
      drawAnchoredGearSprite(ctx, offKey, backAnchor, drawX, drawTopY, drawW, drawH, useFlash, offItem, {
        baseFlip: spec.baseFlip,
        forceFlipX: true,
      });
    } else if (showOffWeapon && !offInFront && handAnchor?.off) {
      drawAnchoredGearSprite(ctx, offKey, handAnchor.off, drawX, drawTopY, drawW, drawH, useFlash, offItem, {
        baseFlip: spec.baseFlip,
        isOffHand: true,
        rotOffset: offRotOffset + (spec.baseFlip ? -stanceTf.offRot : stanceTf.offRot),
        dxPx: spec.baseFlip ? -stanceTf.offDx : stanceTf.offDx,
        dyPx: offFloatDy + stanceTf.offDy,
      });
    }

    // 2. Hero base sprite frame (with head/hair trimmed behind equipped helms/hats)
    ctx.drawImage(
      heroBaseImg,
      sxSlice,
      0,
      frameW,
      frameH,
      drawX,
      drawTopY,
      drawW,
      drawH
    );

    // 3. Chest armor overlay
    if (showChest && chestKey) {
      drawAnchoredGearSprite(ctx, chestKey, torsoAnchor, drawX, drawTopY, drawW, drawH, useFlash, chestItem, {
        baseFlip: spec.baseFlip,
        scaleMult: spec.chestScale || 1,
      });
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
    if (showMainWeapon && mainKey) {
      drawAnchoredGearSprite(ctx, mainKey, handAnchor.main, drawX, drawTopY, drawW, drawH, useFlash, mainItem, {
        baseFlip: spec.baseFlip,
        rotOffset: spec.baseFlip ? -stanceTf.mainRot : stanceTf.mainRot,
        dxPx: spec.baseFlip ? -stanceTf.mainDx : stanceTf.mainDx,
        dyPx: stanceTf.mainDy,
      });
    }

    // 8. Foreground OffHand (Shield / Aegis / Focus / Grimoire / Relic / Dual-wield)
    if (showOffWeapon && offInFront && handAnchor?.off) {
      drawAnchoredGearSprite(ctx, offKey, handAnchor.off, drawX, drawTopY, drawW, drawH, useFlash, offItem, {
        baseFlip: spec.baseFlip,
        isOffHand: true,
        rotOffset: offRotOffset + (spec.baseFlip ? -stanceTf.offRot : stanceTf.offRot),
        dxPx: spec.baseFlip ? -stanceTf.offDx : stanceTf.offDx,
        dyPx: offFloatDy + stanceTf.offDy,
      });
    }
    ctx.restore();

    // Procedural windup anticipation, release slash/cast bursts, and hit impact sparks
    if (!useFlash && alphaMult >= 0.99) {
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
