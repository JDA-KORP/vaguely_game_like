/**
 * 7-Slot Character Equipment Architecture, Class Hand Constraints,
 * PoE-Style Rarity Tiers, Tag-Crafted Gear Rolling & Stat Comparison Deltas.
 */

import { resolveTagProfile } from './lexicon.js';
import {
  DURABILITY_CONFIG,
  SALVAGE_TRACKS,
  resolveItemTier,
  resolveItemTrack,
} from './data/economy.js';

export const EQUIP_SLOTS = [
  'Helmet',
  'Chest',
  'Gloves',
  'Boots',
  'Amulet',
  'MainHand',
  'OffHand',
];

export const RARITIES = {
  common: { id: 'common', label: 'Common', color: '#cbd5e1', glow: 'rgba(203, 213, 225, 0.32)', mult: 1.05 },
  magic: { id: 'magic', label: 'Magic', color: '#4cc2ff', glow: 'rgba(76, 194, 255, 0.42)', mult: 1.28 },
  rare: { id: 'rare', label: 'Rare', color: '#f5c542', glow: 'rgba(245, 197, 66, 0.48)', mult: 1.52 },
  scanned: { id: 'scanned', label: 'Scanned', color: '#c084fc', glow: 'rgba(192, 132, 252, 0.52)', mult: 1.58 },
  set: { id: 'set', label: 'Set', color: '#34d399', glow: 'rgba(52, 211, 153, 0.52)', mult: 1.65 },
  unique: { id: 'unique', label: 'Unique', color: '#ff9f2e', glow: 'rgba(255, 159, 46, 0.56)', mult: 1.74 },
  mythic: { id: 'mythic', label: 'Mythic', color: '#ff5e3a', glow: 'rgba(255, 94, 58, 0.58)', mult: 1.85, unbreakable: true },
};

/**
 * Class-appropriate weapon & off-hand pairings.
 */
export const CLASS_HAND_RULES = {
  warrior: {
    MainHand: ['1H Sword', '1H Axe'],
    OffHand: ['Shield', '1H Sword', '1H Axe'],
    desc: '1H + Shield / 1H',
  },
  ranger: {
    MainHand: ['Bow'],
    OffHand: ['Quiver'],
    desc: 'Bow + Quiver',
  },
  witch: {
    MainHand: ['Wand', 'Staff'],
    OffHand: ['Focus', 'Grimoire'],
    desc: 'Wand/Staff + Focus/Grimoire',
  },
  necromancer: {
    MainHand: ['Wand', 'Staff'],
    OffHand: ['Focus', 'Grimoire'],
    desc: 'Wand/Staff + Focus/Grimoire',
  },
  cleric: {
    MainHand: ['Mace', 'Scepter'],
    OffHand: ['Shield', 'Relic'],
    desc: 'Mace/Scepter + Shield/Relic',
  },
  assassin: {
    MainHand: ['Dagger'],
    OffHand: ['Dagger'],
    desc: 'Dual Daggers',
  },
  paladin: {
    MainHand: ['1H Sword', 'Mace', 'Spear'],
    OffHand: ['Shield', 'Aegis'],
    desc: 'Sword/Mace/Spear + Shield/Aegis',
  },
};

/**
 * Focused slot/subtype base stat profiles (2-4 purposeful stats per item, never all stats).
 * Linear stats (hp, def, atk, int) scale with level/tier/rarity/upgrade;
 * agi scales gently for RO-style ASPD + Dodge; rate stats scale gently with rarity/tier only.
 */
const MAINHAND_PROFILES = {
  '1H Sword': { atk: 14, agi: 2, crit: 2 },
  '1H Axe': { atk: 16, critDmg: 12 },
  Dagger: { atk: 11, agi: 4, crit: 4 },
  Bow: { atk: 13, agi: 3, crit: 4 },
  Spear: { atk: 13, def: 4, int: 4 },
  Mace: { atk: 13, int: 7 },       // Melee-holy hybrid (Cleric basic melee + Paladin)
  Scepter: { int: 10, atk: 11 },   // Spell-leaning melee weapon for Cleric
  Wand: { int: 11, agi: 4 },       // Fast arcane casting + AGI for Dodge/ASPD
  Staff: { int: 14, resEff: 6 },
};

const OFFHAND_PROFILES = {
  Shield: { def: 8, hp: 28 },
  Aegis: { def: 9, hp: 24, int: 4 },
  Quiver: { atk: 6, agi: 4, atkSpd: 6 },
  Focus: { int: 7, agi: 3, crit: 4, hp: 12 },
  Grimoire: { int: 8, resEff: 7, hp: 14 },
  Relic: { int: 8, hp: 18, resEff: 6 },
  Dagger: { atk: 7, agi: 3, crit: 3 },
  '1H Sword': { atk: 9, agi: 2 },
  '1H Axe': { atk: 10, critDmg: 8 },
};

function resolveSlotArchetypeProfile({ slot, subtype, track, name, spriteKey, tags, mythicEffect }) {
  const n = `${name || ''} ${tags || ''}`.toLowerCase();
  if (slot === 'MainHand') {
    return { ...(MAINHAND_PROFILES[subtype] || MAINHAND_PROFILES['1H Sword']) };
  }
  if (slot === 'OffHand') {
    return { ...(OFFHAND_PROFILES[subtype] || OFFHAND_PROFILES.Shield) };
  }

  const isShadowOrEvasion =
    n.includes('shadow') ||
    n.includes('zephyr') ||
    n.includes('galewing') ||
    n.includes('silent') ||
    n.includes('veil') ||
    n.includes('tempest') ||
    n.includes('stalker') ||
    n.includes('viper') ||
    n.includes('mire') ||
    n.includes('phantom') ||
    n.includes('wolf') ||
    n.includes('forest') ||
    n.includes('mantle') ||
    n.includes('beret') ||
    n.includes('feather');

  const isArcaneStyle =
    track === 'arcane' ||
    spriteKey === 'gear_robe' ||
    spriteKey === 'gear_crown' ||
    n.includes('robe') ||
    n.includes('vestment') ||
    n.includes('raiment') ||
    n.includes('shroud') ||
    n.includes('regalia') ||
    n.includes('crown') ||
    n.includes('circlet') ||
    n.includes('diadem') ||
    n.includes('mitre') ||
    n.includes('halo') ||
    n.includes('spellwrap');

  if (slot === 'Chest') {
    if (isShadowOrEvasion && track !== 'arcane') {
      const capBonus = (n.includes('shadow') || n.includes('veil') || n.includes('tempest')) ? 5 : 0;
      return { hp: 30, def: 5, agi: 4, dodge: 4, ...(capBonus ? { dodgeCap: capBonus } : {}) };
    }
    if (isArcaneStyle) {
      return { hp: 28, def: 4, int: 5, agi: 3 }; // INT spec armor includes AGI for Dodge + ASPD
    }
    return { hp: 42, def: 9 }; // Heavy Plate / Bastion / Cinderheart
  }

  if (slot === 'Helmet') {
    if (isArcaneStyle) {
      return { hp: 20, int: 4, resEff: 5, agi: 2 };
    }
    if (isShadowOrEvasion || n.includes('hood') || n.includes('cowl') || n.includes('mask') || n.includes('visage')) {
      return { hp: 20, agi: 3, crit: 4 };
    }
    return { hp: 24, def: 6 };
  }

  if (slot === 'Gloves') {
    if (isArcaneStyle) {
      return { int: 4, agi: 3, crit: 4 };
    }
    if (isShadowOrEvasion || n.includes('bracer') || n.includes('claw') || n.includes('grip') || n.includes('windstring') || n.includes('venom')) {
      return { agi: 4, atkSpd: 6, crit: 4 };
    }
    return { atk: 7, critDmg: 10, def: 3 };
  }

  if (slot === 'Boots') {
    const isMythicGalewing = mythicEffect?.id === 'dodge_haste_surge';
    if (isMythicGalewing) {
      return { speed: 14, agi: 6, dodge: 7, dodgeCap: 15 };
    }
    if (isShadowOrEvasion) {
      const capBonus = (n.includes('shadow') || n.includes('zephyr') || n.includes('silent') || n.includes('mire')) ? 5 : 0;
      return { speed: 12, agi: 4, dodge: 5, hp: 12, ...(capBonus ? { dodgeCap: capBonus } : {}) };
    }
    if (isArcaneStyle) {
      return { speed: 11, agi: 3, int: 3, hp: 14 };
    }
    return { speed: 10, def: 5, hp: 18 };
  }

  if (slot === 'Amulet') {
    if (isArcaneStyle) {
      return { int: 5, crit: 4, resEff: 6, agi: 2 };
    }
    return { atk: 7, crit: 4, critDmg: 10, agi: 2 };
  }

  return { hp: 16, def: 3, atk: 5 };
}

const SUBTYPE_SPRITES = {
  Helmet: 'gear_helmet',
  Chest: 'gear_chest',
  Gloves: 'gear_gloves',
  Boots: 'relic_boots',
  Amulet: 'gear_amulet',
  '1H Sword': 'relic_blade',
  '1H Axe': 'gear_axe',
  Bow: 'gear_bow',
  Quiver: 'gear_quiver',
  Wand: 'gear_wand',
  Staff: 'gear_wand',
  Focus: 'relic_orb',
  Grimoire: 'gear_grimoire',
  Mace: 'gear_mace',
  Scepter: 'gear_mace',
  Spear: 'gear_spear',
  Shield: 'gear_shield',
  Aegis: 'gear_shield',
  Relic: 'relic_vial',
  Dagger: 'gear_dagger',
};

export function getDefaultSubtypeForSlot(slot, classId = 'warrior') {
  if (slot === 'MainHand') return CLASS_HAND_RULES[classId]?.MainHand[0] || '1H Sword';
  if (slot === 'OffHand') return CLASS_HAND_RULES[classId]?.OffHand[0] || 'Shield';
  return slot;
}

export function isItemCompatibleWithClass(item, classId) {
  if (!item) return true;
  if (item.slot !== 'MainHand' && item.slot !== 'OffHand') return true;
  if (Array.isArray(item.allowedClasses) && item.allowedClasses.length > 0) {
    return item.allowedClasses.includes(classId);
  }
  const rules = CLASS_HAND_RULES[classId];
  if (!rules) return true;
  const allowed = rules[item.slot] || [];
  return allowed.includes(item.subtype);
}

/**
 * Builds a complete 7-slot gear item powered by the offline Tag-to-Profile lexicon.
 */
export const MYTHIC_EFFECT_POOL = Object.freeze([
  Object.freeze({
    id: 'aegis_bubble',
    label: 'Aegis of the Undying',
    desc: '14% chance when hit to block all damage for 5s (18s CD)',
    onDamagedProc: Object.freeze({
      chance: 0.14,
      cooldown: 18,
      status: 'immunityBubble',
      duration: 5.0,
      banner: 'MYTHIC AEGIS!',
    }),
  }),
  Object.freeze({
    id: 'frostward',
    label: 'Frostward',
    desc: 'Immune to Chill & Slow',
    immunities: Object.freeze(['chill', 'slow']),
  }),
  Object.freeze({
    id: 'plagueward',
    label: 'Plagueward',
    desc: 'Immune to Poison & Bleed',
    immunities: Object.freeze(['poison', 'bleed']),
  }),
  Object.freeze({
    id: 'emberward',
    label: 'Emberward',
    desc: 'Immune to Burn & Stun',
    immunities: Object.freeze(['burn', 'stun']),
  }),
  Object.freeze({
    id: 'bloodlust_surge',
    label: 'Bloodlust Surge',
    desc: '15% chance when hit to gain Bloodlust for 6s (16s CD)',
    onDamagedProc: Object.freeze({
      chance: 0.15,
      cooldown: 16,
      status: 'bloodlust',
      duration: 6.0,
      banner: 'BLOODLUST!',
    }),
  }),
  Object.freeze({
    id: 'storm_crit_arc',
    label: 'Stormcaller Arc',
    desc: 'Crits have 35% chance to chain lightning for 65% dmg',
    onCritArc: Object.freeze({ chance: 0.35, mult: 0.65, radius: 4.5 }),
  }),
  Object.freeze({
    id: 'culling_strike',
    label: 'Culling Strike',
    desc: 'Executes non-boss enemies hit below 15% HP',
    executeBelowPct: 0.15,
  }),
  Object.freeze({
    id: 'kill_blood_nova',
    label: 'Crimson Harvest',
    desc: 'Kills trigger a Blood Nova (55% ATK) & heal 6% max HP',
    onKillNova: Object.freeze({ radius: 2.4, atkMult: 0.55, healPct: 0.06 }),
  }),
  Object.freeze({
    id: 'dodge_haste_surge',
    label: 'Galewing Reflex',
    desc: 'Max Dodge Cap +15%; dodging grants 3s of Pace (+28% SPD, +35% Atk Spd)',
    onDodgePace: 3.0,
  }),
  Object.freeze({
    id: 'kill_cd_shave',
    label: 'Chronoweave',
    desc: 'Kills shave 0.6s off all active skill cooldowns',
    onKillCdShave: 0.6,
  }),
  // Mythic Weapon Effects
  Object.freeze({
    id: 'solar_cataclysm',
    label: 'Solar Cataclysm',
    desc: 'Every 4th hit calls a falling solar pillar (3.2m, 210% ATK + Burn)',
    everyNthHit: Object.freeze({ n: 4, kind: 'solar_pillar', radius: 3.2, powerMult: 2.10, scaleStat: 'atk', status: 'burn', callout: 'SOLAR CATACLYSM!', color: '#fbbf24' }),
  }),
  Object.freeze({
    id: 'reapers_winter',
    label: "Reaper's Winter",
    desc: 'Hits Chill foes; kills erupt a Frost-Soul Nova (3.2m, 145% INT) & restore 10% resource',
    onHit: Object.freeze({ kind: 'chill', chance: 1.0, slowDur: 2.8 }),
    onKill: Object.freeze({ kind: 'frost_nova', radius: 3.2, powerMult: 1.45, scaleStat: 'int', restoreResPct: 0.10, callout: 'SOUL FROST!', color: '#38bdf8' }),
  }),
  Object.freeze({
    id: 'meteor_volley',
    label: 'Meteor Volley',
    desc: 'Crits call a falling star (2.8m, 165% ATK) & grant 3.5s Pace',
    onCrit: Object.freeze({ kind: 'starfall', chance: 1.0, radius: 2.8, powerMult: 1.65, scaleStat: 'atk', paceDur: 3.5, callout: 'STARFALL!', color: '#fde047' }),
  }),
  Object.freeze({
    id: 'phantom_echo',
    label: 'Phantom Echo',
    desc: '30% chance on hit for a shadow clone strike (125% ATK crit + Bleed)',
    onHit: Object.freeze({ kind: 'shadow_echo', chance: 0.30, powerMult: 1.25, scaleStat: 'atk', status: 'bleed', callout: 'PHANTOM ECHO!', color: '#c084fc' }),
  }),
  Object.freeze({
    id: 'judgment_beam',
    label: 'Judgment Beam',
    desc: 'Every 4th hit fires a 5.5m golden lance (185% hybrid dmg) & grants 10% HP barrier',
    everyNthHit: Object.freeze({ n: 4, kind: 'pierce_wave', length: 5.5, width: 1.35, powerMult: 1.85, scaleStat: 'hybrid', barrierPct: 0.10, callout: 'JUDGMENT!', color: '#fde047' }),
  }),
  Object.freeze({
    id: 'divine_choir',
    label: 'Divine Choir',
    desc: 'Crits & kills pulse 4.0m radiant light (130% INT) & heal 7% max HP',
    onCrit: Object.freeze({ kind: 'holy_pulse', chance: 0.55, radius: 4.0, powerMult: 1.30, scaleStat: 'int', healPct: 0.07, callout: 'DIVINE CHOIR!', color: '#fef08a' }),
    onKill: Object.freeze({ kind: 'holy_pulse', radius: 4.0, powerMult: 1.30, scaleStat: 'int', healPct: 0.07, callout: 'DIVINE CHOIR!', color: '#fef08a' }),
  }),
  Object.freeze({
    id: 'tectonic_rend',
    label: 'Tectonic Rend',
    desc: 'Every 3rd hit cracks the earth (3.5m lava fissure, 195% ATK + Burn)',
    everyNthHit: Object.freeze({ n: 3, kind: 'lava_fissure', radius: 3.5, powerMult: 1.95, scaleStat: 'atk', status: 'burn', shake: 0.24, callout: 'TECTONIC REND!', color: '#f97316' }),
  }),
]);

export const UNIQUE_WEAPON_EFFECTS = Object.freeze([
  Object.freeze({
    id: 'home_run_derby',
    label: 'Home Run Derby',
    desc: 'Crits launch foes 5.2m backward ("HOME RUN!") & smash nearby mobs for 135% ATK',
    onCrit: Object.freeze({ kind: 'home_run', chance: 1.0, knockback: 5.2, splashRadius: 2.4, powerMult: 1.35, scaleStat: 'atk', shake: 0.22, callout: 'HOME RUN!', color: '#fbbf24' }),
  }),
  Object.freeze({
    id: 'by_gawd_chair',
    label: 'BY GAWD!',
    desc: 'Every 4th hit slams the steel chair down (2.8m AoE, 185% ATK, 1.4s Stun)',
    everyNthHit: Object.freeze({ n: 4, kind: 'chair_slam', radius: 2.8, powerMult: 1.85, scaleStat: 'atk', stunDur: 1.4, shake: 0.30, callout: 'BY GAWD!', color: '#e2e8f0' }),
  }),
  Object.freeze({
    id: 'slap_of_the_deep',
    label: 'Slap of the Deep',
    desc: 'Hits Chill foes (40% slow); 25% chance to burst a 2.6m frost wave (95% ATK)',
    onHit: Object.freeze({ kind: 'fish_splash', chance: 0.25, radius: 2.6, powerMult: 0.95, scaleStat: 'atk', alwaysChill: true, slowDur: 3.0, callout: 'FRESH CATCH!', color: '#38bdf8' }),
  }),
  Object.freeze({
    id: 'searing_pan_bong',
    label: 'Searing Pan-Bong',
    desc: 'Hits Burn; 22% chance to ring "BONG!" (1.0s Stun + heal 5% max HP)',
    onHit: Object.freeze({ kind: 'pan_bong', chance: 0.22, alwaysBurn: true, stunDur: 1.0, healPct: 0.05, shake: 0.14, callout: 'BONG!', color: '#fb923c' }),
  }),
  Object.freeze({
    id: 'iaijutsu_draw',
    label: 'Iaijutsu Draw',
    desc: 'Every 5th hit unleashes a 4.8m crimson crescent slash (190% ATK + Bleed)',
    everyNthHit: Object.freeze({ n: 5, kind: 'pierce_wave', length: 4.8, width: 1.45, powerMult: 1.90, scaleStat: 'atk', status: 'bleed', callout: 'IAIJUTSU!', color: '#f43f5e' }),
  }),
  Object.freeze({
    id: 'hemorrhage_rip',
    label: 'Hemorrhage Rip',
    desc: 'Hits apply Bleed; killing bleeding foes triggers a 2.6m gore burst (115% ATK) & 2.5s Bloodlust',
    onHit: Object.freeze({ kind: 'always_bleed', chance: 1.0 }),
    onKill: Object.freeze({ kind: 'gore_burst', radius: 2.6, powerMult: 1.15, scaleStat: 'atk', bloodlustDur: 2.5, callout: 'RIP & TEAR!', color: '#ef4444' }),
  }),
  Object.freeze({
    id: 'ricochet_pebble',
    label: 'Ricochet Pebble',
    desc: '35% chance on hit to bounce a rock to 2 nearby foes (110% ATK + 0.5s Stun)',
    onHit: Object.freeze({ kind: 'pebble_bounce', chance: 0.35, bounces: 2, radius: 4.8, powerMult: 1.10, scaleStat: 'atk', stunDur: 0.5, callout: 'BONK!', color: '#d6d3d1' }),
  }),
  Object.freeze({
    id: 'overwound_drum',
    label: 'Overwound Drum',
    desc: '+20% Attack Speed; every 6th hit fires a 3-bolt rapid fan (75% ATK each)',
    statBonus: Object.freeze({ attackSpeedBonus: 20 }),
    everyNthHit: Object.freeze({ n: 6, kind: 'bolt_barrage', bolts: 3, radius: 5.8, powerMult: 0.75, scaleStat: 'atk', callout: 'RAPID FIRE!', color: '#f59e0b' }),
  }),
  Object.freeze({
    id: 'hard_stop',
    label: 'HARD STOP',
    desc: 'Hits slow foes; every 5th hit slams the sign (3.0m, 165% ATK, 1.5s Stun)',
    onHit: Object.freeze({ kind: 'chill', chance: 1.0, slowDur: 2.2 }),
    everyNthHit: Object.freeze({ n: 5, kind: 'chair_slam', radius: 3.0, powerMult: 1.65, scaleStat: 'atk', stunDur: 1.5, shake: 0.24, callout: 'STOP!', color: '#ef4444' }),
  }),
  Object.freeze({
    id: 'clean_sweep',
    label: 'Clean Sweep',
    desc: '+14% Move Speed; kills sweep foes in a 2.8m arcane dust-devil (115% INT)',
    statBonus: Object.freeze({ speedBonus: 14 }),
    onKill: Object.freeze({ kind: 'arcane_sweep', radius: 2.8, powerMult: 1.15, scaleStat: 'int', knockback: 2.6, callout: 'SWEEP!', color: '#a855f7' }),
  }),
  Object.freeze({
    id: 'quack_of_doom',
    label: 'QUACK OF DOOM',
    desc: '25% chance on hit for a sonic lightning "QUACK!" chaining to 2 foes (125% INT)',
    onHit: Object.freeze({ kind: 'quack_chain', chance: 0.25, bounces: 2, radius: 4.5, powerMult: 1.25, scaleStat: 'int', callout: 'QUACK!', color: '#fde047' }),
  }),
  Object.freeze({
    id: 'snip_snip',
    label: 'Snip-Snip',
    desc: '+35% Crit Dmg; crits have 30% chance to execute foes <20% HP or bleed bosses (160% ATK)',
    statBonus: Object.freeze({ critDmgBonus: 35 }),
    onCrit: Object.freeze({ kind: 'snip_cull', chance: 0.30, cullPct: 0.20, powerMult: 1.60, scaleStat: 'atk', callout: 'SNIP!', color: '#f472b6' }),
  }),
  Object.freeze({
    id: 'toll_of_judgment',
    label: 'Toll of Judgment',
    desc: 'Crits ring "DONG!" — blasting a 3.6m holy shockwave (140% INT) & healing 6% HP',
    onCrit: Object.freeze({ kind: 'holy_pulse', chance: 1.0, radius: 3.6, powerMult: 1.40, scaleStat: 'int', healPct: 0.06, shake: 0.16, callout: 'DONG!', color: '#facc15' }),
  }),
  Object.freeze({
    id: 'full_auto_gold',
    label: 'Full-Auto Mag Dump',
    desc: 'Fires rapid full-auto 24K rounds (+35% Atk Spd); every 10th hit sprays a 5-round shredding burst',
    statBonus: Object.freeze({ attackSpeedBonus: 35 }),
    everyNthHit: Object.freeze({ n: 10, kind: 'bolt_barrage', bolts: 5, radius: 6.8, powerMult: 0.72, scaleStat: 'atk', status: 'shred', muzzleFlash: true, shake: 0.20, callout: 'BRRRRT!', color: '#fde047' }),
  }),
]);

export const UNIQUE_WEAPON_CATALOG = Object.freeze([
  Object.freeze({
    name: 'Grand Slam Slugger',
    slot: 'MainHand',
    subtype: '1H Axe',
    artKey: 'wpn_u_bat',
    allowedClasses: Object.freeze(['warrior', 'paladin', 'cleric']),
    track: 'physical',
    variant: 'base',
    tags: 'unique bat heavy crit knockback',
    effectId: 'home_run_derby',
    flavorText: '"Signed by the 3rd Prontera Municipal League. Nails sold separately."',
  }),
  Object.freeze({
    name: 'Unsanctioned Steel Chair',
    slot: 'MainHand',
    subtype: 'Mace',
    artKey: 'wpn_u_chair',
    allowedClasses: Object.freeze(['warrior', 'paladin', 'cleric']),
    track: 'physical',
    variant: 'base',
    tags: 'unique chair heavy iron slam',
    effectId: 'by_gawd_chair',
    flavorText: '"Banned from the Prontera Colosseum since the incident of \'04."',
  }),
  Object.freeze({
    name: 'Frozen King Marlin',
    slot: 'MainHand',
    subtype: '1H Sword',
    artKey: 'wpn_u_marlin',
    allowedClasses: Object.freeze(['warrior', 'paladin']),
    track: 'physical',
    variant: 'cryo',
    tags: 'unique fish frost cleave chill',
    effectId: 'slap_of_the_deep',
    flavorText: '"Still oddly stiff. Smells faintly of victory and low tide."',
  }),
  Object.freeze({
    name: "Grandma's Cast-Iron Skillet",
    slot: 'MainHand',
    subtype: 'Mace',
    artKey: 'wpn_u_skillet',
    allowedClasses: Object.freeze(['cleric', 'paladin', 'warrior']),
    track: 'physical',
    variant: 'pyro',
    tags: 'unique pan flame iron bonk',
    effectId: 'searing_pan_bong',
    flavorText: '"Seasoned over forty winters. Never wash with soap."',
  }),
  Object.freeze({
    name: 'Muramasa, Whisper of Ash',
    slot: 'MainHand',
    subtype: '1H Sword',
    artKey: 'wpn_u_katana',
    allowedClasses: Object.freeze(['warrior', 'paladin', 'assassin']),
    track: 'physical',
    variant: 'pyro',
    tags: 'unique katana swift crit cleave',
    effectId: 'iaijutsu_draw',
    flavorText: '"A razor-curved eastern blade that hums before blood is drawn."',
  }),
  Object.freeze({
    name: "Butcher's Saw-Cleaver",
    slot: 'MainHand',
    subtype: '1H Axe',
    artKey: 'wpn_u_cleaver',
    allowedClasses: Object.freeze(['warrior', 'paladin']),
    track: 'physical',
    variant: 'pyro',
    tags: 'unique cleaver savage rabid bleed',
    effectId: 'hemorrhage_rip',
    flavorText: '"Notched along the spine for stubborn bones and louder screams."',
  }),
  Object.freeze({
    name: 'Goblin Y-Slingshot',
    slot: 'MainHand',
    subtype: 'Bow',
    artKey: 'wpn_u_slingshot',
    allowedClasses: Object.freeze(['ranger']),
    track: 'physical',
    variant: 'base',
    tags: 'unique slingshot swift crit bonk',
    effectId: 'ricochet_pebble',
    flavorText: '"Who needs mithril arrows when you have a really smooth river rock?"',
  }),
  Object.freeze({
    name: 'Clockwork Repeating Crossbow',
    slot: 'MainHand',
    subtype: 'Bow',
    artKey: 'wpn_u_crossbow',
    allowedClasses: Object.freeze(['ranger']),
    track: 'physical',
    variant: 'base',
    tags: 'unique crossbow swift wind crit',
    effectId: 'overwound_drum',
    flavorText: '"Over-engineered in Einbroch. Keep fingers clear of the drum."',
  }),
  Object.freeze({
    name: 'Guild Hall Stop-Sign',
    slot: 'MainHand',
    subtype: 'Spear',
    artKey: 'wpn_u_stopsign',
    allowedClasses: Object.freeze(['paladin', 'warrior']),
    track: 'physical',
    variant: 'base',
    tags: 'unique sign heavy bastion iron',
    effectId: 'hard_stop',
    flavorText: '"Ripped cleanly from the South Gate crossroads during a guild war."',
  }),
  Object.freeze({
    name: "Witch's Turbo Broomstick",
    slot: 'MainHand',
    subtype: 'Staff',
    artKey: 'wpn_u_broom',
    allowedClasses: Object.freeze(['witch', 'necromancer']),
    track: 'arcane',
    variant: 'arcane',
    tags: 'unique broom arcane swift nova',
    effectId: 'clean_sweep',
    flavorText: '"Strapped with three illegal Geffen thruster runes."',
  }),
  Object.freeze({
    name: 'Archmage Duck-Scepter',
    slot: 'MainHand',
    subtype: 'Wand',
    artKey: 'wpn_u_duckwand',
    allowedClasses: Object.freeze(['witch', 'necromancer']),
    track: 'arcane',
    variant: 'holy',
    tags: 'unique duck chain lightning arcane',
    effectId: 'quack_of_doom',
    flavorText: '"The High Council swears it is an ancient thunder-totem. It squeaks."',
  }),
  Object.freeze({
    name: "Tailor's Giant Shears",
    slot: 'MainHand',
    subtype: 'Dagger',
    artKey: 'wpn_u_shears',
    allowedClasses: Object.freeze(['assassin']),
    track: 'physical',
    variant: 'base',
    tags: 'unique shears swift crit sharp',
    effectId: 'snip_snip',
    flavorText: '"Measures twice. Cuts straight through plate mail."',
  }),
  Object.freeze({
    name: 'Cathedral Brass Bell-Mace',
    slot: 'MainHand',
    subtype: 'Scepter',
    artKey: 'wpn_u_bell',
    allowedClasses: Object.freeze(['cleric', 'paladin']),
    track: 'arcane',
    variant: 'holy',
    tags: 'unique bell holy radiant nova',
    effectId: 'toll_of_judgment',
    flavorText: '"Forged from the cracked bell of the old Sanctuary belfry."',
  }),
  Object.freeze({
    name: '24K Gilded Assault Rifle',
    slot: 'MainHand',
    subtype: 'Bow',
    artKey: 'wpn_u_goldrifle',
    allowedClasses: Object.freeze(['ranger']),
    track: 'physical',
    variant: 'holy',
    tags: 'unique rifle gold swift crit shred',
    effectId: 'full_auto_gold',
    flavorText: '"Unlocked after 10,000 headshots in a completely different game. Ranger-certified."',
  }),
]);

export const MYTHIC_CATALOG = Object.freeze([
  Object.freeze({ name: 'Aegis of the Undying', slot: 'Chest', track: 'physical', variant: 'base', tags: 'mythic aegis barrier iron', effectId: 'aegis_bubble' }),
  Object.freeze({ name: 'Crown of the Frostward', slot: 'Helmet', track: 'arcane', variant: 'ice', tags: 'mythic frostward ice crown', effectId: 'frostward' }),
  Object.freeze({ name: 'Signet of the Plagueward', slot: 'Amulet', track: 'arcane', variant: 'blight', tags: 'mythic plagueward blight ward', effectId: 'plagueward' }),
  Object.freeze({ name: 'Cinderheart Cuirass', slot: 'Chest', track: 'physical', variant: 'corrupt', tags: 'mythic emberward fire armor', effectId: 'emberward' }),
  Object.freeze({ name: 'Gauntlets of Bloodlust', slot: 'Gloves', track: 'physical', variant: 'corrupt', tags: 'mythic bloodlust fury grip', effectId: 'bloodlust_surge' }),
  Object.freeze({ name: "Stormcaller's Crest", slot: 'Helmet', track: 'arcane', variant: 'ice', tags: 'mythic lightning crit storm', effectId: 'storm_crit_arc' }),
  Object.freeze({ name: "Reaper's Executioner", slot: 'Amulet', track: 'physical', variant: 'corrupt', tags: 'mythic execute cull reaper', effectId: 'culling_strike' }),
  Object.freeze({ name: "Soulreaver's Grasp", slot: 'Gloves', track: 'arcane', variant: 'corrupt', tags: 'mythic blood nova harvest', effectId: 'kill_blood_nova' }),
  Object.freeze({ name: 'Galewing Striders', slot: 'Boots', track: 'physical', variant: 'base', tags: 'mythic dodge swift pace', effectId: 'dodge_haste_surge' }),
  Object.freeze({ name: 'Chronoweave Pendant', slot: 'Amulet', track: 'arcane', variant: 'arcane', tags: 'mythic chrono haste cooldown', effectId: 'kill_cd_shave' }),
  // 7 Endgame Mythic Weapons
  Object.freeze({
    name: 'Ragnarok, Twin-Sun Greatsword',
    slot: 'MainHand',
    subtype: '1H Sword',
    artKey: 'wpn_m_ragnarok',
    allowedClasses: Object.freeze(['warrior', 'paladin']),
    track: 'physical',
    variant: 'pyro',
    tags: 'mythic solar flame cleave crit',
    effectId: 'solar_cataclysm',
    flavorText: '"A relic of the shattered heavens that burns brighter with every clash."',
  }),
  Object.freeze({
    name: 'Boreal Soul-Scythe',
    slot: 'MainHand',
    subtype: 'Staff',
    artKey: 'wpn_m_scythe',
    allowedClasses: Object.freeze(['necromancer', 'witch']),
    track: 'arcane',
    variant: 'cryo',
    tags: 'mythic scythe frost arcane soul',
    effectId: 'reapers_winter',
    flavorText: '"Reaps breath and marrow alike in a single frozen arc."',
  }),
  Object.freeze({
    name: 'Starfall Greatbow',
    slot: 'MainHand',
    subtype: 'Bow',
    artKey: 'wpn_m_starfall',
    allowedClasses: Object.freeze(['ranger']),
    track: 'physical',
    variant: 'arcane',
    tags: 'mythic starfall swift crit cosmic',
    effectId: 'meteor_volley',
    flavorText: '"Strung with comet-silk; every true shot pulls down a falling star."',
  }),
  Object.freeze({
    name: 'Voidfang Twin-Katar',
    slot: 'MainHand',
    subtype: 'Dagger',
    artKey: 'wpn_m_voidfang',
    allowedClasses: Object.freeze(['assassin']),
    track: 'physical',
    variant: 'arcane',
    tags: 'mythic void swift crit shadow',
    effectId: 'phantom_echo',
    flavorText: '"Even after the blade passes, its shadow finishes the cut."',
  }),
  Object.freeze({
    name: 'Aurelia, Dawnbreaker Halberd',
    slot: 'MainHand',
    subtype: 'Spear',
    artKey: 'wpn_m_halberd',
    allowedClasses: Object.freeze(['paladin']),
    track: 'physical',
    variant: 'holy',
    tags: 'mythic halberd holy bastion radiant',
    effectId: 'judgment_beam',
    flavorText: '"Borne by the First High Templar at the Siege of Glast Heim."',
  }),
  Object.freeze({
    name: "Seraphim's Astral Scepter",
    slot: 'MainHand',
    subtype: 'Scepter',
    artKey: 'wpn_m_seraphim',
    allowedClasses: Object.freeze(['cleric']),
    track: 'arcane',
    variant: 'holy',
    tags: 'mythic seraphim holy radiant arcane',
    effectId: 'divine_choir',
    flavorText: '"Winged gold that sings in chorus whenever darkness yields."',
  }),
  Object.freeze({
    name: 'World-Ender Obsidian Cleaver',
    slot: 'MainHand',
    subtype: '1H Axe',
    artKey: 'wpn_m_worldender',
    allowedClasses: Object.freeze(['warrior']),
    track: 'physical',
    variant: 'pyro',
    tags: 'mythic obsidian heavy flame cleave',
    effectId: 'tectonic_rend',
    flavorText: '"Quenched in Hellforge magma. The ground remembers every swing."',
  }),
]);

export function collectEquipmentMythicHooks(equipment) {
  const immunities = new Set();
  const onDamagedProcs = [];
  const onCritArcs = [];
  const onKillNovas = [];
  const onHitEffects = [];
  const onCritEffects = [];
  const onKillEffects = [];
  const everyNthHitEffects = [];
  let executeBelowPct = 0;
  let onDodgePace = 0;
  let onKillCdShave = 0;
  if (!equipment || typeof equipment !== 'object') {
    return {
      immunities,
      onDamagedProcs,
      onCritArcs,
      onKillNovas,
      onHitEffects,
      onCritEffects,
      onKillEffects,
      everyNthHitEffects,
      executeBelowPct,
      onDodgePace,
      onKillCdShave,
    };
  }
  for (const item of Object.values(equipment)) {
    const effects = [item?.mythicEffect, item?.uniqueEffect].filter(Boolean);
    for (const eff of effects) {
      if (Array.isArray(eff.immunities)) {
        for (const s of eff.immunities) immunities.add(s);
      }
      if (eff.onDamagedProc) onDamagedProcs.push(eff);
      if (eff.onCritArc) onCritArcs.push(eff.onCritArc);
      if (eff.onKillNova) onKillNovas.push(eff.onKillNova);
      if (eff.onHit) onHitEffects.push({ ...eff.onHit, effectId: eff.id, label: eff.label });
      if (eff.onCrit) onCritEffects.push({ ...eff.onCrit, effectId: eff.id, label: eff.label });
      if (eff.onKill) onKillEffects.push({ ...eff.onKill, effectId: eff.id, label: eff.label });
      if (eff.everyNthHit) everyNthHitEffects.push({ ...eff.everyNthHit, effectId: eff.id, label: eff.label });
      if (eff.executeBelowPct) executeBelowPct = Math.max(executeBelowPct, eff.executeBelowPct);
      if (eff.onDodgePace) onDodgePace = Math.max(onDodgePace, eff.onDodgePace);
      if (eff.onKillCdShave) onKillCdShave += eff.onKillCdShave;
    }
  }
  return {
    immunities,
    onDamagedProcs,
    onCritArcs,
    onKillNovas,
    onHitEffects,
    onCritEffects,
    onKillEffects,
    everyNthHitEffects,
    executeBelowPct,
    onDodgePace,
    onKillCdShave,
  };
}

export const SET_DEFS = Object.freeze({
  astral_conduit: Object.freeze({
    id: 'astral_conduit',
    name: 'Astral Conduit',
    classId: null, // Generic set usable by all classes
    pieces: Object.freeze([
      Object.freeze({ slot: 'Helmet', name: 'Astral Circlet', track: 'arcane', variant: 'arcane', tags: 'astral arcane focus crit' }),
      Object.freeze({ slot: 'Chest', name: 'Astral Vestments', track: 'arcane', variant: 'arcane', tags: 'astral arcane ward spirit' }),
      Object.freeze({ slot: 'Gloves', name: 'Astral Grips', track: 'arcane', variant: 'arcane', tags: 'astral arcane haste precision' }),
      Object.freeze({ slot: 'Amulet', name: 'Astral Conduit Pendant', track: 'arcane', variant: 'arcane', tags: 'astral arcane surge power' }),
      Object.freeze({ slot: 'MainHand', subtype: '1H Sword', artKey: 'wpn_set_astral', allowedClasses: Object.freeze(['warrior', 'paladin', 'witch', 'necromancer', 'cleric', 'assassin', 'ranger']), name: 'Astral Starblade', track: 'arcane', variant: 'arcane', tags: 'astral arcane blade surge crit' }),
    ]),
    bonuses: Object.freeze({
      2: Object.freeze({
        label: '+12% ATK & INT, +12% Atk Speed',
        atkMult: 1.12,
        intMult: 1.12,
        atkSpeedMult: 1.12,
      }),
      4: Object.freeze({
        label: '+25% Crit Dmg, +12% Res Eff, +10% Move Spd',
        critDmgAdd: 0.25,
        resourceEffAdd: 0.12,
        speedMult: 1.10,
      }),
    }),
  }),
  ossuary_sovereign: Object.freeze({
    id: 'ossuary_sovereign',
    name: 'Ossuary Sovereign',
    classId: 'necromancer',
    pieces: Object.freeze([
      Object.freeze({ slot: 'Helmet', name: 'Crown of the Ossuary', track: 'arcane', variant: 'corrupt', tags: 'necromancer bone sovereign crown' }),
      Object.freeze({ slot: 'Chest', name: 'Ribcage of the Sovereign', track: 'arcane', variant: 'corrupt', tags: 'necromancer bone ward plate' }),
      Object.freeze({ slot: 'Gloves', name: 'Grasp of the Ossuary', track: 'arcane', variant: 'corrupt', tags: 'necromancer bone command grasp' }),
      Object.freeze({ slot: 'Boots', name: 'Treads of the Sovereign', track: 'arcane', variant: 'corrupt', tags: 'necromancer bone march swift' }),
      Object.freeze({ slot: 'MainHand', subtype: 'Staff', artKey: 'wpn_set_ossuary', name: "Sovereign's Marrow Staff", track: 'arcane', variant: 'corrupt', tags: 'necromancer bone staff sovereign arcane' }),
    ]),
    bonuses: Object.freeze({
      2: Object.freeze({
        label: '+1 Max Skeleton, +20% Minion HP & ATK',
        maxSkeletonsAdd: 1,
        minionHpMult: 1.20,
        minionAtkMult: 1.20,
      }),
      4: Object.freeze({
        label: 'Skeletons cycle Fire/Ice/Poison at 150% dmg',
        skeletonElementalCycle: true,
        skeletonElementalMult: 1.50,
      }),
    }),
  }),
  marrow_harvester: Object.freeze({
    id: 'marrow_harvester',
    name: 'Marrow Harvester',
    classId: 'necromancer',
    pieces: Object.freeze([
      Object.freeze({ slot: 'Helmet', name: 'Marrow Harvester Hood', track: 'arcane', variant: 'corrupt', tags: 'necromancer marrow pierce spirit' }),
      Object.freeze({ slot: 'Chest', name: 'Marrow-Stitched Coat', track: 'arcane', variant: 'corrupt', tags: 'necromancer marrow death ward' }),
      Object.freeze({ slot: 'Gloves', name: 'Bonecarver Gloves', track: 'arcane', variant: 'corrupt', tags: 'necromancer bone crit sharp' }),
      Object.freeze({ slot: 'Boots', name: 'Sepulcher Boots', track: 'arcane', variant: 'corrupt', tags: 'necromancer grave swift dread' }),
      Object.freeze({ slot: 'MainHand', subtype: 'Wand', artKey: 'wpn_set_marrow', name: 'Bonecarver Spine-Wand', track: 'arcane', variant: 'corrupt', tags: 'necromancer marrow bone wand crit' }),
    ]),
    bonuses: Object.freeze({
      2: Object.freeze({
        label: '+2 Bone Spear Pierce, +25% Bone Spear Dmg',
        boneSpearPierceAdd: 2,
        boneSpearDmgMult: 1.25,
      }),
      4: Object.freeze({
        label: 'Bone Spear kills trigger Marrow Detonation',
        boneSpearAutoDetonate: true,
      }),
    }),
  }),
  bulwark_of_the_titan: Object.freeze({
    id: 'bulwark_of_the_titan',
    name: 'Bulwark of the Titan',
    classId: 'warrior',
    pieces: Object.freeze([
      Object.freeze({ slot: 'Helmet', name: "Titan's Greathelm", track: 'physical', variant: 'base', tags: 'warrior titan armor bastion' }),
      Object.freeze({ slot: 'Chest', name: "Titan's Fortress Plate", track: 'physical', variant: 'base', tags: 'warrior titan heavy iron' }),
      Object.freeze({ slot: 'Gloves', name: "Titan's Crushers", track: 'physical', variant: 'base', tags: 'warrior titan strength slam' }),
      Object.freeze({ slot: 'Boots', name: "Titan's Sabatons", track: 'physical', variant: 'base', tags: 'warrior titan sturdy iron' }),
      Object.freeze({ slot: 'MainHand', subtype: '1H Sword', artKey: 'wpn_set_titan', name: "Titan's Siegeblade", track: 'physical', variant: 'base', tags: 'warrior titan heavy iron bastion' }),
    ]),
    bonuses: Object.freeze({
      2: Object.freeze({
        label: '+20% DEF, +50% Iron Bastion Thorns Dmg',
        defMult: 1.20,
        thornsDmgMult: 1.50,
      }),
      4: Object.freeze({
        label: 'Earthshatter leaves a 3s seismic tremor',
        earthshatterTremor: true,
      }),
    }),
  }),
  bloodreavers_fury: Object.freeze({
    id: 'bloodreavers_fury',
    name: "Bloodreaver's Fury",
    classId: 'warrior',
    pieces: Object.freeze([
      Object.freeze({ slot: 'Helmet', name: "Bloodreaver's Horned Helm", track: 'physical', variant: 'corrupt', tags: 'warrior berserker fury crit' }),
      Object.freeze({ slot: 'Chest', name: "Bloodreaver's Harness", track: 'physical', variant: 'corrupt', tags: 'warrior berserker blood rage' }),
      Object.freeze({ slot: 'Gloves', name: "Bloodreaver's Claws", track: 'physical', variant: 'corrupt', tags: 'warrior berserker savage haste' }),
      Object.freeze({ slot: 'Boots', name: "Bloodreaver's Striders", track: 'physical', variant: 'corrupt', tags: 'warrior berserker relentless swift' }),
      Object.freeze({ slot: 'MainHand', subtype: '1H Axe', artKey: 'wpn_set_bloodreaver', name: "Bloodreaver's Waraxe", track: 'physical', variant: 'pyro', tags: 'warrior berserker blood cleave crit' }),
    ]),
    bonuses: Object.freeze({
      2: Object.freeze({
        label: '+25% Crit Dmg & +20% Atk Speed during Bloodlust',
        bloodlustCritDmgAdd: 0.25,
        bloodlustAtkSpdMult: 1.20,
      }),
      4: Object.freeze({
        label: 'Savage Execute resets CD on kill & cleaves (125%)',
        executeResetOnKill: true,
        executeCleaveMult: 1.25,
      }),
    }),
  }),
  alphas_kin: Object.freeze({
    id: 'alphas_kin',
    name: "Alpha's Kin",
    classId: 'ranger',
    pieces: Object.freeze([
      Object.freeze({ slot: 'Helmet', name: 'Wolfskull Cowl', track: 'physical', variant: 'base', tags: 'ranger wolf pack hunter' }),
      Object.freeze({ slot: 'Chest', name: "Alpha's Pelt Jerkin", track: 'physical', variant: 'base', tags: 'ranger wolf wild sturdy' }),
      Object.freeze({ slot: 'Gloves', name: 'Packrunner Bracers', track: 'physical', variant: 'base', tags: 'ranger wolf haste keen' }),
      Object.freeze({ slot: 'Boots', name: "Stalker's Treads", track: 'physical', variant: 'base', tags: 'ranger wolf swift chase' }),
      Object.freeze({ slot: 'MainHand', subtype: 'Bow', artKey: 'wpn_set_alphas', name: 'Fangwood Greatbow', track: 'physical', variant: 'base', tags: 'ranger wolf bow crit hunt' }),
    ]),
    bonuses: Object.freeze({
      2: Object.freeze({
        label: 'Companion +30% ATK & +25% Atk Speed',
        companionAtkMult: 1.30,
        companionSpeedMult: 1.25,
      }),
      4: Object.freeze({
        label: 'Pack Hunt summons 2 bleeding spectral wolves',
        packHuntSpectralWolves: true,
      }),
    }),
  }),
  tempest_quiver: Object.freeze({
    id: 'tempest_quiver',
    name: 'Tempest Quiver',
    classId: 'ranger',
    pieces: Object.freeze([
      Object.freeze({ slot: 'Helmet', name: 'Gale-Eye Hood', track: 'physical', variant: 'ice', tags: 'ranger wind volley crit' }),
      Object.freeze({ slot: 'Chest', name: 'Tempest Brigandine', track: 'physical', variant: 'ice', tags: 'ranger wind agile dodge' }),
      Object.freeze({ slot: 'Gloves', name: 'Windstring Gloves', track: 'physical', variant: 'ice', tags: 'ranger wind haste draw' }),
      Object.freeze({ slot: 'Boots', name: 'Zephyr Boots', track: 'physical', variant: 'ice', tags: 'ranger wind swift glide' }),
      Object.freeze({ slot: 'MainHand', subtype: 'Bow', artKey: 'wpn_set_tempest', name: 'Gale-Striker Recurve', track: 'physical', variant: 'cryo', tags: 'ranger wind bow swift crit' }),
    ]),
    bonuses: Object.freeze({
      2: Object.freeze({
        label: '+8% Max Dodge Cap, Split Volley +2 arrows',
        dodgeCapAdd: 0.08,
        splitVolleyExtraArrows: 2,
      }),
      4: Object.freeze({
        label: 'Every 3rd Split Volley triggers mini Raining Volley',
        splitVolleyMiniRain: true,
      }),
    }),
  }),
  coven_of_ruin: Object.freeze({
    id: 'coven_of_ruin',
    name: 'Coven of Ruin',
    classId: 'witch',
    pieces: Object.freeze([
      Object.freeze({ slot: 'Helmet', name: 'Ruin-Coven Mitre', track: 'arcane', variant: 'blight', tags: 'witch hex ruin spirit' }),
      Object.freeze({ slot: 'Chest', name: 'Shroud of the Coven', track: 'arcane', variant: 'blight', tags: 'witch hex blight ward' }),
      Object.freeze({ slot: 'Gloves', name: 'Hexweaver Mitts', track: 'arcane', variant: 'blight', tags: 'witch hex venom weave' }),
      Object.freeze({ slot: 'Boots', name: 'Blightstep Slippers', track: 'arcane', variant: 'blight', tags: 'witch hex blight swift' }),
      Object.freeze({ slot: 'MainHand', subtype: 'Staff', artKey: 'wpn_set_coven', name: 'Blightbloom Hex-Staff', track: 'arcane', variant: 'venom', tags: 'witch hex blight staff venom' }),
    ]),
    bonuses: Object.freeze({
      2: Object.freeze({
        label: '+40% Miasma/Hex Duration, +25% DoT Dmg',
        dotDurationMult: 1.40,
        dotDmgMult: 1.25,
      }),
      4: Object.freeze({
        label: 'Spiritual Rupture spreads DoTs at 140% potency',
        ruptureSpreadMult: 1.40,
      }),
    }),
  }),
  stormweavers_regalia: Object.freeze({
    id: 'stormweavers_regalia',
    name: "Stormweaver's Regalia",
    classId: 'witch',
    pieces: Object.freeze([
      Object.freeze({ slot: 'Helmet', name: "Stormweaver's Diadem", track: 'arcane', variant: 'ice', tags: 'witch frost storm focus' }),
      Object.freeze({ slot: 'Chest', name: 'Regalia of the Tempest', track: 'arcane', variant: 'ice', tags: 'witch frost arcane ward' }),
      Object.freeze({ slot: 'Gloves', name: 'Conductive Wraps', track: 'arcane', variant: 'ice', tags: 'witch lightning haste spark' }),
      Object.freeze({ slot: 'Boots', name: 'Froststride Boots', track: 'arcane', variant: 'ice', tags: 'witch frost swift glide' }),
      Object.freeze({ slot: 'MainHand', subtype: 'Wand', artKey: 'wpn_set_stormweaver', name: 'Tempest-Coil Wand', track: 'arcane', variant: 'cryo', tags: 'witch frost lightning wand focus' }),
    ]),
    bonuses: Object.freeze({
      2: Object.freeze({
        label: '+20% INT, Frost Lance chills harder',
        intMult: 1.20,
        frostChillExtra: true,
      }),
      4: Object.freeze({
        label: 'Conductive Arc on Chilled triggers Shatter Nova',
        conductiveShatterNova: true,
      }),
    }),
  }),
  veil_of_nightmares: Object.freeze({
    id: 'veil_of_nightmares',
    name: 'Veil of Nightmares',
    classId: 'assassin',
    pieces: Object.freeze([
      Object.freeze({ slot: 'Helmet', name: 'Nightmare Visage', track: 'physical', variant: 'corrupt', tags: 'assassin shadow crit ambush' }),
      Object.freeze({ slot: 'Chest', name: 'Shadowveil Cuirass', track: 'physical', variant: 'corrupt', tags: 'assassin shadow dodge veil' }),
      Object.freeze({ slot: 'Gloves', name: 'Phantom Grips', track: 'physical', variant: 'corrupt', tags: 'assassin shadow haste lethal' }),
      Object.freeze({ slot: 'Boots', name: 'Silentstep Boots', track: 'physical', variant: 'corrupt', tags: 'assassin shadow swift stealth' }),
      Object.freeze({ slot: 'MainHand', subtype: 'Dagger', artKey: 'wpn_set_nightmare', name: 'Nightmare Kris', track: 'physical', variant: 'arcane', tags: 'assassin shadow dagger crit lethal' }),
    ]),
    bonuses: Object.freeze({
      2: Object.freeze({
        label: '+10% Max Dodge Cap, +25% Crit Dmg vs Stealth/Bleed',
        dodgeCapAdd: 0.10,
        stealthBleedCritDmgAdd: 0.25,
      }),
      4: Object.freeze({
        label: 'Deadly Strikes +2 targets & 2s Stealth on kill',
        deadlyStrikesExtraTargets: 2,
        deadlyStrikesStealthOnKill: 2.0,
      }),
    }),
  }),
  vipers_embrace: Object.freeze({
    id: 'vipers_embrace',
    name: "Viper's Embrace",
    classId: 'assassin',
    pieces: Object.freeze([
      Object.freeze({ slot: 'Helmet', name: 'Viperfang Mask', track: 'physical', variant: 'blight', tags: 'assassin venom fang crit' }),
      Object.freeze({ slot: 'Chest', name: 'Scalehide Vest', track: 'physical', variant: 'blight', tags: 'assassin venom agile dodge' }),
      Object.freeze({ slot: 'Gloves', name: 'Venom-Dipped Gloves', track: 'physical', variant: 'blight', tags: 'assassin venom poison bleed' }),
      Object.freeze({ slot: 'Boots', name: 'Mirewalker Boots', track: 'physical', variant: 'blight', tags: 'assassin venom mire swift' }),
      Object.freeze({ slot: 'MainHand', subtype: 'Dagger', artKey: 'wpn_set_viper', name: 'Viperfang Kukri', track: 'physical', variant: 'venom', tags: 'assassin venom dagger poison bleed' }),
    ]),
    bonuses: Object.freeze({
      2: Object.freeze({
        label: 'Razor Spray applies Poison & Bleed',
        razorSprayDualAilment: true,
      }),
      4: Object.freeze({
        label: 'Venom Rupture 160% dmg & drops Caltrop Mire',
        venomRuptureDmgMult: 1.60,
        venomRuptureMire: true,
      }),
    }),
  }),
  aegis_of_dawn: Object.freeze({
    id: 'aegis_of_dawn',
    name: 'Aegis of Dawn',
    classId: 'cleric',
    pieces: Object.freeze([
      Object.freeze({ slot: 'Helmet', name: 'Dawnbreaker Halo', track: 'arcane', variant: 'base', tags: 'cleric radiant heal spirit' }),
      Object.freeze({ slot: 'Chest', name: 'Sanctum Raiment', track: 'arcane', variant: 'base', tags: 'cleric radiant ward shelter' }),
      Object.freeze({ slot: 'Gloves', name: 'Hands of Dawn', track: 'arcane', variant: 'base', tags: 'cleric radiant mend grace' }),
      Object.freeze({ slot: 'Boots', name: "Pilgrim's Greaves", track: 'arcane', variant: 'base', tags: 'cleric radiant steady swift' }),
      Object.freeze({ slot: 'MainHand', subtype: 'Scepter', artKey: 'wpn_set_dawn', name: 'Dawnbreaker Scepter', track: 'arcane', variant: 'holy', tags: 'cleric radiant scepter heal holy' }),
    ]),
    bonuses: Object.freeze({
      2: Object.freeze({
        label: '+25% Healing, Overheal converts to Shield',
        healMult: 1.25,
        overhealShieldCapPct: 0.25,
      }),
      4: Object.freeze({
        label: 'Consecrated Ground pulses Holy Dmg & buffs allies',
        consecrateHolyPulse: true,
      }),
    }),
  }),
  solar_inquisitor: Object.freeze({
    id: 'solar_inquisitor',
    name: 'Solar Inquisitor',
    classId: 'cleric',
    pieces: Object.freeze([
      Object.freeze({ slot: 'Helmet', name: "Inquisitor's Sunhelm", track: 'arcane', variant: 'base', tags: 'cleric solar burn wrath' }),
      Object.freeze({ slot: 'Chest', name: 'Solar Vestments', track: 'arcane', variant: 'base', tags: 'cleric solar radiant zeal' }),
      Object.freeze({ slot: 'Gloves', name: 'Cinder-Blessed Gauntlets', track: 'arcane', variant: 'base', tags: 'cleric solar fire smite' }),
      Object.freeze({ slot: 'Boots', name: 'Sunstride Greaves', track: 'arcane', variant: 'base', tags: 'cleric solar march swift' }),
      Object.freeze({ slot: 'MainHand', subtype: 'Mace', artKey: 'wpn_set_solar', name: "Inquisitor's Sun-Flail", track: 'arcane', variant: 'pyro', tags: 'cleric solar flame mace smite' }),
    ]),
    bonuses: Object.freeze({
      2: Object.freeze({
        label: '+20% INT, Ranged Smite applies Burn',
        intMult: 1.20,
        smiteAppliesBurn: true,
      }),
      4: Object.freeze({
        label: 'Holy Pillars +2 pillars & 150% dmg vs Burning',
        holyPillarsExtra: 2,
        holyPillarsBurnMult: 1.50,
      }),
    }),
  }),
  bastion_of_the_oath: Object.freeze({
    id: 'bastion_of_the_oath',
    name: 'Bastion of the Oath',
    classId: 'paladin',
    pieces: Object.freeze([
      Object.freeze({ slot: 'Helmet', name: "Oathkeeper's Barbute", track: 'physical', variant: 'base', tags: 'paladin bastion oath armor' }),
      Object.freeze({ slot: 'Chest', name: 'Bastion Plate', track: 'physical', variant: 'base', tags: 'paladin bastion shield plate' }),
      Object.freeze({ slot: 'Gloves', name: 'Gauntlets of the Oath', track: 'physical', variant: 'base', tags: 'paladin bastion guard steel' }),
      Object.freeze({ slot: 'Boots', name: 'Bulwark Greaves', track: 'physical', variant: 'base', tags: 'paladin bastion sturdy steel' }),
      Object.freeze({ slot: 'MainHand', subtype: 'Spear', artKey: 'wpn_set_oath', name: "Oathkeeper's Lance", track: 'physical', variant: 'holy', tags: 'paladin bastion lance shield holy' }),
    ]),
    bonuses: Object.freeze({
      2: Object.freeze({
        label: '+20% DEF, Avenging Shield +2 bounces',
        defMult: 1.20,
        avengingShieldBouncesAdd: 2,
      }),
      4: Object.freeze({
        label: 'Avenging Shield bounces trigger Retribution Nova',
        avengingShieldRetributionNova: true,
      }),
    }),
  }),
  crusaders_verdict: Object.freeze({
    id: 'crusaders_verdict',
    name: "Crusader's Verdict",
    classId: 'paladin',
    pieces: Object.freeze([
      Object.freeze({ slot: 'Helmet', name: "Crusader's Crown", track: 'physical', variant: 'base', tags: 'paladin crusade verdict zeal' }),
      Object.freeze({ slot: 'Chest', name: 'Verdict Breastplate', track: 'physical', variant: 'base', tags: 'paladin crusade radiant steel' }),
      Object.freeze({ slot: 'Gloves', name: 'Hammer-Bearer Gauntlets', track: 'physical', variant: 'base', tags: 'paladin crusade hammer strike' }),
      Object.freeze({ slot: 'Boots', name: 'March of the Verdict', track: 'physical', variant: 'base', tags: 'paladin crusade swift zeal' }),
      Object.freeze({ slot: 'MainHand', subtype: 'Mace', artKey: 'wpn_set_verdict', name: 'Verdict Warhammer', track: 'physical', variant: 'holy', tags: 'paladin crusade hammer verdict holy' }),
    ]),
    bonuses: Object.freeze({
      2: Object.freeze({
        label: 'Blessed Hammers +35% speed & +25% dmg',
        hammersSpeedMult: 1.35,
        hammersDmgMult: 1.25,
      }),
      4: Object.freeze({
        label: 'Hammers reduce Verdict CD (-0.5s); Verdict hits twice',
        hammersVerdictCdReduce: 0.5,
        verdictDoubleStrike: true,
      }),
    }),
  }),
});

const SET_BASE_STAT_KEYS = new Set([
  'label',
  'atkMult',
  'intMult',
  'defMult',
  'speedMult',
  'atkSpeedMult',
  'critAdd',
  'critDmgAdd',
  'dodgeCapAdd',
  'resourceEffAdd',
]);

export function collectEquipmentSetBonuses(equipment, classId = null) {
  const counts = {};
  const activeSets = [];
  const mods = {};
  let atkMult = 1.0;
  let intMult = 1.0;
  let defMult = 1.0;
  let speedMult = 1.0;
  let atkSpeedMult = 1.0;
  let critAdd = 0;
  let critDmgAdd = 0;
  let dodgeCapAdd = 0;
  let resourceEffAdd = 0;
  let maxSkeletonsAdd = 0;
  let minionHpMult = 1.0;
  let minionAtkMult = 1.0;
  let skeletonElementalCycle = false;
  let skeletonElementalMult = 1.0;

  if (equipment && typeof equipment === 'object') {
    for (const item of Object.values(equipment)) {
      if (!item?.setId) continue;
      counts[item.setId] = (counts[item.setId] || 0) + 1;
    }
  }

  for (const [setId, count] of Object.entries(counts)) {
    const def = SET_DEFS[setId];
    if (!def?.bonuses) continue;
    if (def.classId && classId && def.classId !== classId) continue;
    const unlocked = [];
    for (const threshold of Object.keys(def.bonuses).map(Number).sort((a, b) => a - b)) {
      if (count < threshold) continue;
      const b = def.bonuses[threshold];
      if (!b) continue;
      if (b.atkMult) atkMult *= b.atkMult;
      if (b.intMult) intMult *= b.intMult;
      if (b.defMult) defMult *= b.defMult;
      if (b.speedMult) speedMult *= b.speedMult;
      if (b.atkSpeedMult) atkSpeedMult *= b.atkSpeedMult;
      if (b.critAdd) critAdd += b.critAdd;
      if (b.critDmgAdd) critDmgAdd += b.critDmgAdd;
      if (b.dodgeCapAdd) dodgeCapAdd += b.dodgeCapAdd;
      if (b.resourceEffAdd) resourceEffAdd += b.resourceEffAdd;
      if (b.maxSkeletonsAdd) maxSkeletonsAdd += b.maxSkeletonsAdd;
      if (b.minionHpMult) minionHpMult *= b.minionHpMult;
      if (b.minionAtkMult) minionAtkMult *= b.minionAtkMult;
      if (b.skeletonElementalCycle) skeletonElementalCycle = true;
      if (b.skeletonElementalMult) skeletonElementalMult *= b.skeletonElementalMult;
      for (const [k, v] of Object.entries(b)) {
        if (SET_BASE_STAT_KEYS.has(k)) continue;
        if (typeof v === 'boolean') {
          mods[k] = Boolean(mods[k] || v);
        } else if (typeof v === 'number') {
          if (k.endsWith('Mult')) {
            mods[k] = (mods[k] ?? 1) * v;
          } else {
            mods[k] = (mods[k] ?? 0) + v;
          }
        }
      }
      unlocked.push({ pieces: threshold, label: b.label });
    }
    if (unlocked.length > 0) {
      activeSets.push({ id: setId, name: def.name, count, unlocked });
    }
  }

  return {
    counts,
    activeSets,
    mods,
    atkMult,
    intMult,
    defMult,
    speedMult,
    atkSpeedMult,
    critAdd,
    critDmgAdd,
    dodgeCapAdd,
    resourceEffAdd,
    maxSkeletonsAdd,
    minionHpMult,
    minionAtkMult,
    skeletonElementalCycle,
    skeletonElementalMult,
  };
}

export function buildGearItem({
  id,
  name,
  slot = 'MainHand',
  subtype = null,
  rarity = 'magic',
  spriteKey = null,
  variant = 'base',
  tags = 'fierce rabid bite',
  level = 1,
  tier = null,
  track = null,
  upgradeLevel = 0,
  durability = null,
  mythicEffect = null,
  uniqueEffect = null,
  artKey = null,
  flavorText = null,
  allowedClasses = null,
  setId = null,
  classId = null,
}) {
  const resolvedSubtype = subtype || getDefaultSubtypeForSlot(slot, 'warrior');
  const resolvedSprite = spriteKey || SUBTYPE_SPRITES[resolvedSubtype] || SUBTYPE_SPRITES[slot] || 'relic_blade';
  const rarityDef = RARITIES[rarity] || RARITIES.common;
  const prof = resolveTagProfile(tags, 'equippable', level, variant);
  const lvl = Math.max(1, level || 1);
  const m = rarityDef.mult;

  const resolvedTier = Number.isInteger(tier)
    ? Math.max(1, Math.min(4, tier))
    : resolveItemTier({ level: lvl, rarity });
  const resolvedTrack = track === 'physical' || track === 'arcane'
    ? track
    : resolveItemTrack({
        slot,
        subtype: resolvedSubtype,
        variant,
        spriteKey: resolvedSprite,
        tags,
      });
  const resolvedUpgradeLevel = Math.max(0, Math.min(10, Math.floor(upgradeLevel || 0)));
  const baseDurability =
    DURABILITY_CONFIG.baseMaxDurabilityByRarity[rarity] ??
    DURABILITY_CONFIG.baseMaxDurabilityByRarity.common;
  const maxDurability = baseDurability + DURABILITY_CONFIG.tierDurabilityBonus * (resolvedTier - 1);
  const resolvedDurability = Number.isFinite(durability)
    ? Math.max(0, Math.min(maxDurability, durability))
    : maxDurability;

  const resolvedMythicEffect =
    rarity === 'mythic'
      ? (mythicEffect || MYTHIC_EFFECT_POOL[Math.floor(Math.random() * MYTHIC_EFFECT_POOL.length)])
      : null;
  const resolvedUniqueEffect =
    rarity === 'unique'
      ? (uniqueEffect || UNIQUE_WEAPON_EFFECTS[Math.floor(Math.random() * UNIQUE_WEAPON_EFFECTS.length)])
      : null;

  const arch = resolveSlotArchetypeProfile({
    slot,
    subtype: resolvedSubtype,
    track: resolvedTrack,
    name,
    spriteKey: resolvedSprite,
    tags,
    mythicEffect: resolvedMythicEffect,
  });

  // Apply 1-2 focused tag affixes from the primary traits (armor rolls bonus HP regardless of caster/physical track)
  const traitIds = (prof.traits || []).slice(0, 2).map((t) => t.id);
  const isArcaneSlot = (arch.int || 0) >= (arch.atk || 0) && (arch.int || 0) > 0;
  const isArmorSlot = slot === 'Chest' || slot === 'Helmet' || slot === 'Gloves' || slot === 'Boots';
  for (const tid of traitIds) {
    if (tid === 'swift') {
      arch.agi = (arch.agi || 0) + 2;
      if (slot === 'Boots' || slot === 'Gloves' || slot === 'Amulet') arch.speed = (arch.speed || 0) + 3;
      if (slot === 'MainHand' || slot === 'OffHand' || slot === 'Gloves') arch.atkSpd = (arch.atkSpd || 0) + 4;
    } else if (tid === 'glass_cannon') {
      arch.crit = (arch.crit || 0) + 3;
      arch.critDmg = (arch.critDmg || 0) + 8;
    } else if (tid === 'berserk' || tid === 'rabid') {
      if (isArcaneSlot) arch.int = (arch.int || 0) + 2;
      else arch.atk = (arch.atk || 0) + 2;
      if (slot === 'MainHand' || slot === 'Gloves' || slot === 'OffHand') arch.atkSpd = (arch.atkSpd || 0) + 4;
    } else if (tid === 'colossus' || tid === 'bastion') {
      if (
        isArmorSlot ||
        resolvedSubtype === 'Shield' ||
        resolvedSubtype === 'Aegis' ||
        resolvedSubtype === 'Grimoire' ||
        resolvedSubtype === 'Relic' ||
        resolvedSubtype === 'Focus'
      ) {
        arch.hp = (arch.hp || 0) + 8;
        arch.def = (arch.def || 0) + 2;
      } else if (slot === 'MainHand') {
        arch.atk = (arch.atk || 0) + 2;
      }
    } else if (tid === 'arcane' || tid === 'cryo') {
      if (slot !== 'MainHand' || isArcaneSlot) arch.int = (arch.int || 0) + 2;
      if (slot === 'Helmet' || slot === 'Amulet' || slot === 'OffHand' || resolvedSubtype === 'Staff') {
        arch.resEff = (arch.resEff || 0) + 3;
      }
      if (isArmorSlot) arch.hp = (arch.hp || 0) + 5;
    } else if (tid === 'regen') {
      arch.hp = (arch.hp || 0) + 8;
      if (slot === 'Helmet' || slot === 'Amulet' || slot === 'OffHand') arch.resEff = (arch.resEff || 0) + 3;
    } else if (tid === 'pyro' || tid === 'cleave' || tid === 'shock' || tid === 'vampiric' || tid === 'noxious') {
      if (isArmorSlot) {
        arch.hp = (arch.hp || 0) + 6;
        if (slot === 'Gloves') {
          if (isArcaneSlot) arch.int = (arch.int || 0) + 2;
          else arch.atk = (arch.atk || 0) + 2;
        }
      } else if (isArcaneSlot) {
        arch.int = (arch.int || 0) + 2;
      } else {
        arch.atk = (arch.atk || 0) + 2;
      }
    }
  }

  // Linear stats start punchy in the opening maps and scale cleanly with level, tier, and rarity
  const lvlScale = 1.28 + (lvl - 1) * 0.135;
  const tierScale = Math.pow(1.24, resolvedTier - 1);
  const linearScale = lvlScale * tierScale * m;

  // AGI starts noticeable on early gear and scales cleanly to ~210-250 total on T7 endgame AGI builds (RO-style climb to 195 ASPD)
  const agiScale = (1.18 + (lvl - 1) * 0.08) * (1 + (resolvedTier - 1) * 0.22) * (0.76 + m * 0.30);

  // Percentage / rate stats scale gently with rarity & tier ONLY (never level-multiplied!)
  const rateScale = (0.78 + m * 0.28) * (1 + (resolvedTier - 1) * 0.10);

  const stats = {
    hpBonus: arch.hp ? Math.round(arch.hp * linearScale) : 0,
    atkBonus: arch.atk ? Math.round(arch.atk * linearScale) : 0,
    defBonus: arch.def ? Math.round(arch.def * linearScale) : 0,
    intBonus: arch.int ? Math.round(arch.int * linearScale) : 0,
    agiBonus: arch.agi ? Math.round(arch.agi * agiScale) : 0,
    speedBonus: arch.speed ? Math.min(24, Math.round(arch.speed * rateScale)) : 0,
    critBonus: arch.crit ? Math.min(14, Math.round(arch.crit * rateScale)) : 0,
    attackSpeedBonus: arch.atkSpd ? Math.min(18, Math.round(arch.atkSpd * rateScale)) : 0,
    critDmgBonus: arch.critDmg ? Math.min(28, Math.round(arch.critDmg * rateScale)) : 0,
    dodgeBonus: arch.dodge ? Math.min(14, Math.round(arch.dodge * rateScale)) : 0,
    dodgeCapBonus: arch.dodgeCap || 0,
    resourceEffBonus: arch.resEff ? Math.min(14, Math.round(arch.resEff * rateScale)) : 0,
  };
  const extraStatBonus = resolvedUniqueEffect?.statBonus || resolvedMythicEffect?.statBonus || null;
  if (extraStatBonus) {
    for (const [k, v] of Object.entries(extraStatBonus)) {
      stats[k] = (stats[k] || 0) + v;
    }
  }
  let resolvedSetId = null;
  if (rarity === 'set') {
    if (setId) {
      resolvedSetId = setId;
    } else {
      const eligible = Object.values(SET_DEFS).filter((s) => !s.classId || (classId && s.classId === classId));
      const classSets = classId ? eligible.filter((s) => s.classId === classId) : [];
      if (classSets.length > 0 && Math.random() < 0.65) {
        resolvedSetId = classSets[Math.floor(Math.random() * classSets.length)].id;
      } else if (eligible.length > 0) {
        resolvedSetId = eligible[Math.floor(Math.random() * eligible.length)].id;
      } else {
        resolvedSetId = 'astral_conduit';
      }
    }
  }

  return {
    id: id || `gear-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    name,
    slot,
    subtype: resolvedSubtype,
    rarity,
    spriteKey: resolvedSprite,
    artKey: artKey || null,
    flavorText: flavorText || null,
    allowedClasses: Array.isArray(allowedClasses) ? [...allowedClasses] : null,
    variant,
    tags,
    level,
    tier: resolvedTier,
    track: resolvedTrack,
    upgradeLevel: resolvedUpgradeLevel,
    durability: resolvedDurability,
    maxDurability,
    unbreakable: Boolean(rarityDef.unbreakable),
    mythicEffect: resolvedMythicEffect,
    uniqueEffect: resolvedUniqueEffect,
    setId: resolvedSetId,
    setName: resolvedSetId ? (SET_DEFS[resolvedSetId]?.name || resolvedSetId) : null,
    stats,
    traits: prof.traits,
    procs: prof.procs,
    auras: prof.auras,
  };
}

export function createStarterEquipment() {
  return {
    Helmet: buildGearItem({
      id: 'start-helm',
      name: 'Iron Guard Helm',
      slot: 'Helmet',
      subtype: 'Helmet',
      rarity: 'common',
      variant: 'base',
      tags: 'stone bastion',
      level: 1,
    }),
    Chest: buildGearItem({
      id: 'start-chest',
      name: 'Sanctum Brigandine',
      slot: 'Chest',
      subtype: 'Chest',
      rarity: 'magic',
      variant: 'base',
      tags: 'vitality guard',
      level: 1,
    }),
    Gloves: null,
    Boots: buildGearItem({
      id: 'start-boots',
      name: 'Zephyr Striders',
      slot: 'Boots',
      subtype: 'Boots',
      rarity: 'magic',
      variant: 'arcane',
      tags: 'swift wind',
      level: 1,
    }),
    Amulet: null,
    MainHand: buildGearItem({
      id: 'start-sword',
      name: 'Ember Broadsword',
      slot: 'MainHand',
      subtype: '1H Sword',
      rarity: 'rare',
      variant: 'pyro',
      tags: 'flame cleave',
      level: 1,
    }),
    OffHand: buildGearItem({
      id: 'start-shield',
      name: 'Oakwood Buckler',
      slot: 'OffHand',
      subtype: 'Shield',
      rarity: 'common',
      variant: 'base',
      tags: 'shield guard',
      level: 1,
    }),
  };
}

const DROP_TAG_POOL = [
  ['flame cleave', 'pyro', 'Blazing'],
  ['frost shard', 'cryo', 'Glacial'],
  ['poison aura', 'base', 'Venomous'],
  ['fast glass cannon', 'arcane', 'Razor'],
  ['heavy iron bonk', 'base', 'Crushing'],
  ['vampiric fang', 'pyro', 'Sanguine'],
  ['chain lightning', 'cryo', 'Stormforged'],
  ['holy shield', 'base', 'Hallowed'],
  ['vitality regen', 'base', 'Hearty'],
];

export const STARTER_CATALOG = [
  // Helmets (4)
  { catalogId: 'cat-helm-iron', name: 'Iron Guard Helm', slot: 'Helmet', subtype: 'Helmet', spriteKey: 'gear_helmet', tags: 'stone bastion', variant: 'base' },
  { catalogId: 'cat-helm-beret', name: 'Feather Beret', slot: 'Helmet', subtype: 'Helmet', spriteKey: 'gear_beret', tags: 'swift wind', variant: 'base' },
  { catalogId: 'cat-helm-crown', name: 'Wizardry Crown', slot: 'Helmet', subtype: 'Helmet', spriteKey: 'gear_crown', tags: 'arcane nova', variant: 'arcane' },
  { catalogId: 'cat-helm-bone', name: 'Bone Diadem', slot: 'Helmet', subtype: 'Helmet', spriteKey: 'gear_helmet', tags: 'frost shard', variant: 'cryo' },
  // Chests (4)
  { catalogId: 'cat-chest-brig', name: 'Sanctum Brigandine', slot: 'Chest', subtype: 'Chest', spriteKey: 'gear_chest', tags: 'vitality guard', variant: 'base' },
  { catalogId: 'cat-chest-mantle', name: 'Forest Mantle', slot: 'Chest', subtype: 'Chest', spriteKey: 'gear_robe', tags: 'swift nature', variant: 'base' },
  { catalogId: 'cat-chest-robe', name: 'Arcane Silk Robe', slot: 'Chest', subtype: 'Chest', spriteKey: 'gear_robe', tags: 'arcane nova', variant: 'arcane' },
  { catalogId: 'cat-chest-shadow', name: 'Shadow Brigandine', slot: 'Chest', subtype: 'Chest', spriteKey: 'gear_chest', tags: 'fast glass cannon', variant: 'base' },
  // Gloves (3)
  { catalogId: 'cat-gloves-steel', name: 'Steel Gauntlets', slot: 'Gloves', subtype: 'Gloves', spriteKey: 'gear_gloves', tags: 'heavy iron bonk', variant: 'base' },
  { catalogId: 'cat-gloves-bracer', name: 'Marksman Bracers', slot: 'Gloves', subtype: 'Gloves', spriteKey: 'gear_gloves', tags: 'swift crit', variant: 'base' },
  { catalogId: 'cat-gloves-wrap', name: 'Silk Spellwraps', slot: 'Gloves', subtype: 'Gloves', spriteKey: 'gear_gloves', tags: 'flame cleave', variant: 'pyro' },
  // Boots (3)
  { catalogId: 'cat-boots-zephyr', name: 'Zephyr Striders', slot: 'Boots', subtype: 'Boots', spriteKey: 'relic_boots', tags: 'swift wind', variant: 'arcane' },
  { catalogId: 'cat-boots-iron', name: 'Iron Greaves', slot: 'Boots', subtype: 'Boots', spriteKey: 'relic_boots', tags: 'stone bastion', variant: 'base' },
  { catalogId: 'cat-boots-shadow', name: 'Shadow Treads', slot: 'Boots', subtype: 'Boots', spriteKey: 'relic_boots', tags: 'shadow step', variant: 'arcane' },
  // Amulets (3)
  { catalogId: 'cat-amulet-ruby', name: 'Crimson Ruby Pendant', slot: 'Amulet', subtype: 'Amulet', spriteKey: 'gear_amulet', tags: 'vampiric fang', variant: 'pyro' },
  { catalogId: 'cat-amulet-sapphire', name: 'Sapphire Tear', slot: 'Amulet', subtype: 'Amulet', spriteKey: 'gear_amulet', tags: 'frost shard', variant: 'cryo' },
  { catalogId: 'cat-amulet-soul', name: 'Soulstone Amulet', slot: 'Amulet', subtype: 'Amulet', spriteKey: 'gear_amulet', tags: 'arcane nova', variant: 'arcane' },
  // MainHand (8)
  { catalogId: 'cat-mh-sword', name: 'Ember Broadsword', slot: 'MainHand', subtype: '1H Sword', spriteKey: 'relic_blade', tags: 'flame cleave', variant: 'pyro' },
  { catalogId: 'cat-mh-axe', name: 'Viking Handaxe', slot: 'MainHand', subtype: '1H Axe', spriteKey: 'gear_axe', tags: 'heavy iron bonk', variant: 'base' },
  { catalogId: 'cat-mh-bow', name: 'Hunter Longbow', slot: 'MainHand', subtype: 'Bow', spriteKey: 'gear_bow', tags: 'swift crit', variant: 'base' },
  { catalogId: 'cat-mh-wand', name: 'Oakwood Wand', slot: 'MainHand', subtype: 'Wand', spriteKey: 'gear_wand', tags: 'chain lightning', variant: 'cryo' },
  { catalogId: 'cat-mh-staff', name: 'Eldritch Staff', slot: 'MainHand', subtype: 'Staff', spriteKey: 'gear_staff', tags: 'arcane nova', variant: 'arcane' },
  { catalogId: 'cat-mh-mace', name: 'Dawn Sunmace', slot: 'MainHand', subtype: 'Mace', spriteKey: 'gear_mace', tags: 'holy shield', variant: 'pyro' },
  { catalogId: 'cat-mh-scepter', name: 'Holy Scepter', slot: 'MainHand', subtype: 'Scepter', spriteKey: 'gear_mace', tags: 'holy shield', variant: 'base' },
  { catalogId: 'cat-mh-spear', name: 'Templar Spear', slot: 'MainHand', subtype: 'Spear', spriteKey: 'gear_spear', tags: 'holy shield', variant: 'base' },
  { catalogId: 'cat-mh-katar', name: 'Venom Katar', slot: 'MainHand', subtype: 'Dagger', spriteKey: 'gear_dagger', tags: 'poison aura', variant: 'base' },
  // OffHand (8)
  { catalogId: 'cat-oh-buckler', name: 'Oakwood Buckler', slot: 'OffHand', subtype: 'Shield', spriteKey: 'gear_shield', tags: 'shield guard', variant: 'base' },
  { catalogId: 'cat-oh-aegis', name: 'Valkyrie Aegis', slot: 'OffHand', subtype: 'Aegis', spriteKey: 'gear_shield', tags: 'holy shield', variant: 'cryo' },
  { catalogId: 'cat-oh-quiver', name: 'Emerald Quiver', slot: 'OffHand', subtype: 'Quiver', spriteKey: 'gear_quiver', tags: 'swift wind', variant: 'base' },
  { catalogId: 'cat-oh-quiver-pyro', name: 'Emberflame Quiver', slot: 'OffHand', subtype: 'Quiver', spriteKey: 'gear_quiver', tags: 'flame cleave', variant: 'pyro' },
  { catalogId: 'cat-oh-quiver-cryo', name: 'Frostbite Quiver', slot: 'OffHand', subtype: 'Quiver', spriteKey: 'gear_quiver', tags: 'frost shard', variant: 'cryo' },
  { catalogId: 'cat-oh-quiver-venom', name: 'Viperfang Quiver', slot: 'OffHand', subtype: 'Quiver', spriteKey: 'gear_quiver', tags: 'poison aura', variant: 'venom' },
  { catalogId: 'cat-oh-quiver-arcane', name: 'Astral Quiver', slot: 'OffHand', subtype: 'Quiver', spriteKey: 'gear_quiver', tags: 'arcane nova', variant: 'arcane' },
  { catalogId: 'cat-oh-quiver-holy', name: 'Sunfeather Quiver', slot: 'OffHand', subtype: 'Quiver', spriteKey: 'gear_quiver', tags: 'holy shield', variant: 'holy' },
  { catalogId: 'cat-oh-focus', name: 'Astral Focus', slot: 'OffHand', subtype: 'Focus', spriteKey: 'relic_orb', tags: 'frost shard', variant: 'cryo' },
  { catalogId: 'cat-oh-grimoire', name: 'Necro Grimoire', slot: 'OffHand', subtype: 'Grimoire', spriteKey: 'gear_grimoire', tags: 'poison aura', variant: 'arcane' },
  { catalogId: 'cat-oh-relic', name: 'Sanctum Relic', slot: 'OffHand', subtype: 'Relic', spriteKey: 'relic_vial', tags: 'vitality bloom', variant: 'base' },
  { catalogId: 'cat-oh-fang', name: 'Nightshade Fang', slot: 'OffHand', subtype: 'Dagger', spriteKey: 'gear_dagger', tags: 'fierce rabid bite', variant: 'arcane' },
];

export const STACKABLE_ITEMS = [
  { catalogId: 'cons-red-pot', name: 'Red Potion', slot: 'Consumable', subtype: 'Potion', spriteKey: 'item_red_potion', rarity: 'common', variant: 'base', tags: 'heal 45% hp', stackable: true, count: 1, effect: 'heal_hp', tier: 1, value: 10, durability: 0, maxDurability: 0 },
  { catalogId: 'cons-blue-elixir', name: 'Blue Elixir', slot: 'Consumable', subtype: 'Elixir', spriteKey: 'item_blue_elixir', rarity: 'magic', variant: 'base', tags: 'reset cooldowns + haste', stackable: true, count: 1, effect: 'refresh_cds', tier: 1, value: 22, durability: 0, maxDurability: 0 },
  { ...SALVAGE_TRACKS.physical[0], count: 1, variant: 'base', tags: 'physical forge material' },
  { ...SALVAGE_TRACKS.arcane[0], count: 1, variant: 'arcane', tags: 'arcane forge material' },
];

const CLASS_STARTER_HAND_CATALOG = {
  warrior: { MainHand: 'cat-mh-sword', OffHand: 'cat-oh-buckler' },
  paladin: { MainHand: 'cat-mh-spear', OffHand: 'cat-oh-aegis' },
  cleric: { MainHand: 'cat-mh-mace', OffHand: 'cat-oh-relic' },
  witch: { MainHand: 'cat-mh-staff', OffHand: 'cat-oh-focus' },
  ranger: { MainHand: 'cat-mh-bow', OffHand: 'cat-oh-quiver' },
  assassin: { MainHand: 'cat-mh-katar', OffHand: 'cat-oh-fang' },
  necromancer: { MainHand: 'cat-mh-wand', OffHand: 'cat-oh-grimoire' },
};

export function createClassStarterHandItem(classId, slot, level = 1) {
  const catId = CLASS_STARTER_HAND_CATALOG[classId]?.[slot];
  const tpl = STARTER_CATALOG.find((it) => it.catalogId === catId) ||
    STARTER_CATALOG.find((it) => it.slot === slot && isItemCompatibleWithClass(it, classId));
  if (!tpl) return null;
  return buildGearItem({
    ...tpl,
    id: `starter-${classId}-${slot.toLowerCase()}`,
    rarity: slot === 'MainHand' ? 'magic' : 'common',
    level: Math.max(1, level),
  });
}

export function createStarterBag() {
  const byCat = (cid) => STARTER_CATALOG.find((it) => it.catalogId === cid);
  return [
    { ...STACKABLE_ITEMS[0], id: 'bag-red-pot', count: 3, stats: { hpBonus: 0, atkBonus: 0, defBonus: 0, speedBonus: 0, critBonus: 0 }, procs: [] },
    { ...STACKABLE_ITEMS[1], id: 'bag-blue-elix', count: 2, stats: { hpBonus: 0, atkBonus: 0, defBonus: 0, speedBonus: 0, critBonus: 0 }, procs: [] },
    { ...SALVAGE_TRACKS.physical[0], id: 'bag-phys-t1', count: 3, stats: { hpBonus: 0, atkBonus: 0, defBonus: 0, speedBonus: 0, critBonus: 0 }, procs: [] },
    { ...SALVAGE_TRACKS.arcane[0], id: 'bag-arc-t1', count: 2, stats: { hpBonus: 0, atkBonus: 0, defBonus: 0, speedBonus: 0, critBonus: 0 }, procs: [] },
    buildGearItem({ ...byCat('cat-helm-beret'), rarity: 'magic', level: 1, tier: 1 }),
    buildGearItem({ ...byCat('cat-helm-crown'), rarity: 'magic', level: 1, tier: 1 }),
    buildGearItem({ ...byCat('cat-helm-bone'), rarity: 'magic', level: 1, tier: 1 }),
    buildGearItem({ ...byCat('cat-chest-mantle'), rarity: 'magic', level: 1, tier: 1 }),
    buildGearItem({ ...byCat('cat-chest-robe'), rarity: 'magic', level: 1, tier: 1 }),
    buildGearItem({ ...byCat('cat-chest-shadow'), rarity: 'magic', level: 1, tier: 1 }),
    buildGearItem({ ...byCat('cat-gloves-steel'), rarity: 'magic', level: 1, tier: 1 }),
    buildGearItem({ ...byCat('cat-amulet-ruby'), rarity: 'magic', level: 1, tier: 1 }),
    buildGearItem({ ...byCat('cat-mh-axe'), rarity: 'magic', level: 1, tier: 1 }),
    buildGearItem({ ...byCat('cat-oh-quiver-pyro'), rarity: 'magic', level: 1, tier: 1 }),
    buildGearItem({ ...byCat('cat-oh-quiver-cryo'), rarity: 'magic', level: 1, tier: 1 }),
  ];
}

export function mergeOrAddBagItem(bag, item) {
  if (item.stackable) {
    const existing = bag.find((b) => b.stackable && b.catalogId === item.catalogId);
    if (existing) {
      existing.count = (existing.count || 1) + (item.count || 1);
      return existing;
    }
  }
  bag.unshift(item);
  return item;
}

export function generateRandomDrop(level = 1, classId = 'warrior', forceRarity = null, scannedTemplates = [], zoneMapIndex = null) {
  // 30% chance on normal enemy drops to be a stackable consumable/material instead of gear
  if (!forceRarity && Math.random() < 0.30) {
    const dropTier = resolveItemTier({ zoneMapIndex, level });
    const stackPool = [
      STACKABLE_ITEMS[0],
      STACKABLE_ITEMS[1],
      { ...SALVAGE_TRACKS.physical[dropTier - 1], count: 1, variant: 'base', tags: 'physical forge material' },
      { ...SALVAGE_TRACKS.arcane[dropTier - 1], count: 1, variant: 'arcane', tags: 'arcane forge material' },
    ];
    const pick = stackPool[Math.floor(Math.random() * stackPool.length)];
    return {
      ...pick,
      id: `drop-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      count: 1,
      level,
      tier: pick.slot === 'Material' ? dropTier : (pick.tier || 1),
      durability: 0,
      maxDurability: 0,
      stats: { hpBonus: 0, atkBonus: 0, defBonus: 0, speedBonus: 0, critBonus: 0 },
      procs: [],
    };
  }

  const mapIdx = Math.max(1, Number(zoneMapIndex) || 1);
  const roll = Math.random();
  let rarity = forceRarity;
  if (!rarity) {
    const scannedChance = scannedTemplates.length > 0 ? (mapIdx >= 3 ? 0.08 : 0.04) : 0;
    if (roll < scannedChance) {
      rarity = 'scanned';
    } else {
      const r = (roll - scannedChance) / Math.max(0.0001, 1 - scannedChance);
      if (mapIdx <= 2) {
        rarity = r < 0.855 ? 'common' : r < 0.965 ? 'magic' : r < 0.985 ? 'rare' : 'unique';
      } else if (mapIdx <= 4) {
        rarity = r < 0.62 ? 'common' : r < 0.89 ? 'magic' : r < 0.95 ? 'rare' : r < 0.985 ? 'unique' : 'set';
      } else if (mapIdx <= 6) {
        rarity = r < 0.38 ? 'common' : r < 0.72 ? 'magic' : r < 0.88 ? 'rare' : r < 0.94 ? 'unique' : r < 0.985 ? 'set' : 'mythic';
      } else {
        rarity = r < 0.20 ? 'common' : r < 0.54 ? 'magic' : r < 0.78 ? 'rare' : r < 0.87 ? 'unique' : r < 0.95 ? 'set' : 'mythic';
      }
    }
  }

  const tier = resolveItemTier({ zoneMapIndex, level, rarity });

  if (rarity === 'scanned' && scannedTemplates.length > 0) {
    const tpl = scannedTemplates[Math.floor(Math.random() * scannedTemplates.length)];
    return buildGearItem({
      name: tpl.name,
      slot: tpl.slot,
      subtype: tpl.subtype,
      rarity: 'scanned',
      spriteKey: tpl.spriteKey,
      variant: tpl.variant,
      tags: tpl.tags,
      level,
      tier,
    });
  }

  if (rarity === 'unique') {
    const compatUniques = UNIQUE_WEAPON_CATALOG.filter((u) => isItemCompatibleWithClass(u, classId));
    const pool = (compatUniques.length > 0 && Math.random() < 0.72) ? compatUniques : UNIQUE_WEAPON_CATALOG;
    const uniq = pool[Math.floor(Math.random() * pool.length)];
    const uniqueEffect = UNIQUE_WEAPON_EFFECTS.find((e) => e.id === uniq.effectId) || UNIQUE_WEAPON_EFFECTS[0];
    return buildGearItem({
      name: uniq.name,
      slot: uniq.slot,
      subtype: uniq.subtype,
      artKey: uniq.artKey,
      flavorText: uniq.flavorText,
      allowedClasses: uniq.allowedClasses,
      rarity: 'unique',
      variant: uniq.variant,
      tags: uniq.tags,
      track: uniq.track,
      uniqueEffect,
      level,
      tier,
      classId,
    });
  }

  if (rarity === 'mythic') {
    const compatMythics = MYTHIC_CATALOG.filter((mIt) => isItemCompatibleWithClass(mIt, classId));
    const pool = (compatMythics.length > 0 && Math.random() < 0.75) ? compatMythics : MYTHIC_CATALOG;
    const uniq = pool[Math.floor(Math.random() * pool.length)];
    const mythicEffect = MYTHIC_EFFECT_POOL.find((e) => e.id === uniq.effectId) || MYTHIC_EFFECT_POOL[0];
    return buildGearItem({
      name: uniq.name,
      slot: uniq.slot,
      subtype: uniq.subtype || uniq.slot,
      artKey: uniq.artKey || null,
      flavorText: uniq.flavorText || null,
      allowedClasses: uniq.allowedClasses || null,
      rarity: 'mythic',
      variant: uniq.variant,
      tags: uniq.tags,
      track: uniq.track,
      mythicEffect,
      level,
      tier,
      classId,
    });
  }

  if (rarity === 'set') {
    const eligible = Object.values(SET_DEFS).filter((s) => !s.classId || (classId && s.classId === classId));
    const classSets = classId ? eligible.filter((s) => s.classId === classId) : [];
    const setDef = (classSets.length > 0 && Math.random() < 0.65)
      ? classSets[Math.floor(Math.random() * classSets.length)]
      : (eligible[Math.floor(Math.random() * eligible.length)] || SET_DEFS.astral_conduit);
    const piece = setDef.pieces[Math.floor(Math.random() * setDef.pieces.length)];
    return buildGearItem({
      name: piece.name,
      slot: piece.slot,
      subtype: piece.subtype || piece.slot,
      artKey: piece.artKey || null,
      allowedClasses: piece.allowedClasses || null,
      rarity: 'set',
      variant: piece.variant,
      tags: piece.tags,
      track: piece.track,
      setId: setDef.id,
      level,
      tier,
      classId,
    });
  }

  // Pick from concrete 32-item starter catalog, biasing hand items 65% toward current class
  let pool = STARTER_CATALOG;
  if (Math.random() < 0.65 && CLASS_HAND_RULES[classId]) {
    pool = STARTER_CATALOG.filter((it) => isItemCompatibleWithClass(it, classId));
  }
  const tpl = pool[Math.floor(Math.random() * pool.length)];
  const [extraTags, extraVar, prefix] = DROP_TAG_POOL[Math.floor(Math.random() * DROP_TAG_POOL.length)];
  const itemName = rarity === 'common' ? tpl.name : `${prefix} ${tpl.name}`;
  return buildGearItem({
    name: itemName,
    slot: tpl.slot,
    subtype: tpl.subtype,
    rarity,
    spriteKey: tpl.spriteKey,
    variant: rarity === 'common' ? tpl.variant : extraVar,
    tags: rarity === 'common' ? tpl.tags : `${tpl.tags} ${extraTags}`,
    level,
    tier,
    classId,
  });
}

/**
 * Computes green/red stat deltas comparing a candidate item against the
 * currently equipped item in the same slot.
 */
export function computeStatDeltas(candidate, equipped) {
  const cur = equipped?.stats || {};
  const cand = candidate.stats || {};
  const curRes = cur.resourceEffBonus ?? cur.rageEfficiencyBonus ?? 0;
  const candRes = cand.resourceEffBonus ?? cand.rageEfficiencyBonus ?? 0;
  return [
    { key: 'ATK', val: cand.atkBonus || 0, delta: (cand.atkBonus || 0) - (cur.atkBonus || 0), suffix: '' },
    { key: 'INT', val: cand.intBonus || 0, delta: (cand.intBonus || 0) - (cur.intBonus || 0), suffix: '' },
    { key: 'AGI', val: cand.agiBonus || 0, delta: (cand.agiBonus || 0) - (cur.agiBonus || 0), suffix: '' },
    { key: 'HP', val: cand.hpBonus || 0, delta: (cand.hpBonus || 0) - (cur.hpBonus || 0), suffix: '' },
    { key: 'DEF', val: cand.defBonus || 0, delta: (cand.defBonus || 0) - (cur.defBonus || 0), suffix: '' },
    { key: 'SPD', val: cand.speedBonus || 0, delta: (cand.speedBonus || 0) - (cur.speedBonus || 0), suffix: '%' },
    { key: 'ATK SPD', val: cand.attackSpeedBonus || 0, delta: (cand.attackSpeedBonus || 0) - (cur.attackSpeedBonus || 0), suffix: '%' },
    { key: 'CRIT', val: cand.critBonus || 0, delta: (cand.critBonus || 0) - (cur.critBonus || 0), suffix: '%' },
    { key: 'CRIT DMG', val: cand.critDmgBonus || 0, delta: (cand.critDmgBonus || 0) - (cur.critDmgBonus || 0), suffix: '%' },
    { key: 'DODGE', val: cand.dodgeBonus || 0, delta: (cand.dodgeBonus || 0) - (cur.dodgeBonus || 0), suffix: '%' },
    { key: 'MAX DODGE', val: cand.dodgeCapBonus || 0, delta: (cand.dodgeCapBonus || 0) - (cur.dodgeCapBonus || 0), suffix: '%' },
    { key: 'RES EFF', val: candRes, delta: candRes - curRes, suffix: '%' },
  ].filter((d) => d.val !== 0 || d.delta !== 0);
}
