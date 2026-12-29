/**
 * Pure Core Logic Layer: Status Effects, Damage Calculation & Mitigation
 * Zero DOM/browser globals — deterministic functions on plain state objects.
 */

export const STATUS_DEFAULTS = Object.freeze({
  bleed: 4.0,
  slow: 2.8,
  stun: 1.0,
  disorient: 3.5,
  taunt: 4.0,
  defDown: 4.5,
  defUp: 5.0,
  bloodlust: 6.0,
  marked: 5.5,
  hex: 5.5,
  immunityBubble: 3.2,
  divineBlessing: 8.0,
});

export const CC_DR_CONFIG = Object.freeze({
  windowSec: 10.0,
  multipliers: Object.freeze([1.0, 0.5, 0.25, 0]),
  eliteResistMult: 0.75,
});

/**
 * Applies a stun with Crowd-Control Diminishing Returns:
 * - Normal mobs: full stun duration
 * - Tough/elite/multi-trait mobs: 10s DR window (1.0 -> 0.5 -> 0.25 -> immune) * eliteResistMult
 * - Bosses / ccImmune: immune
 * @param {object} entity
 * @param {number} baseDuration
 * @param {number} [nowSec=0]
 * @returns {{ applied: boolean, duration: number, drTier: string, reason: string|null }}
 */
export function applyStunWithDR(entity, baseDuration, nowSec = 0) {
  if (!entity || baseDuration <= 0) {
    return { applied: false, duration: 0, drTier: 'none', reason: null };
  }
  if (entity.isBoss || entity.ccImmune) {
    return { applied: false, duration: 0, drTier: 'immune', reason: 'IMMUNE' };
  }

  const isTough = Boolean(
    entity.isElite ||
      entity.tier >= 2 ||
      (entity.traits && entity.traits.length >= 2)
  );

  if (!isTough) {
    const finalDur = +baseDuration.toFixed(2);
    entity.stunTimer = Math.max(entity.stunTimer || 0, finalDur);
    return { applied: true, duration: finalDur, drTier: 'full', reason: 'STUN' };
  }

  if (nowSec >= (entity.stunDrResetAt || 0)) {
    entity.stunDrCount = 0;
  }

  const count = entity.stunDrCount || 0;
  const mult = CC_DR_CONFIG.multipliers[Math.min(count, 3)];
  if (mult <= 0) {
    return { applied: false, duration: 0, drTier: 'immune', reason: 'IMMUNE' };
  }

  const finalDur = +(baseDuration * mult * CC_DR_CONFIG.eliteResistMult).toFixed(2);
  entity.stunDrCount = count + 1;
  entity.stunDrResetAt = nowSec + CC_DR_CONFIG.windowSec;
  entity.stunTimer = Math.max(entity.stunTimer || 0, finalDur);

  return {
    applied: true,
    duration: finalDur,
    drTier: mult < 1 ? 'dr' : 'resist',
    reason: mult < 1 ? 'DR' : 'STUN',
  };
}

/**
 * Applies or refreshes a named status effect on an entity.
 * Normalizes legacy and canonical timer names.
 * @param {object} entity
 * @param {string} statusType
 * @param {number} [duration]
 */
export function applyStatus(entity, statusType, duration) {
  if (!entity || !statusType) return false;
  const imm = entity.immunities;
  if (imm && ((imm instanceof Set && imm.has(statusType)) || (Array.isArray(imm) && imm.includes(statusType)))) {
    return false;
  }
  const dur = duration ?? STATUS_DEFAULTS[statusType] ?? 2.0;

  switch (statusType) {
    case 'bleed':
      entity.bleedTimer = Math.max(entity.bleedTimer || 0, dur);
      break;
    case 'slow':
    case 'chill':
      entity.chillTimer = Math.max(entity.chillTimer || 0, dur);
      entity.slowTimer = Math.max(entity.slowTimer || 0, dur);
      break;
    case 'stun':
      entity.stunTimer = Math.max(entity.stunTimer || 0, dur);
      break;
    case 'disorient':
      entity.disorientTimer = Math.max(entity.disorientTimer || 0, dur);
      break;
    case 'taunt':
      entity.tauntTimer = Math.max(entity.tauntTimer || 0, dur);
      break;
    case 'defDown':
    case 'shred':
      entity.shredTimer = Math.max(entity.shredTimer || 0, dur);
      entity.defDownTimer = Math.max(entity.defDownTimer || 0, dur);
      break;
    case 'defUp':
    case 'ironWard':
      if (!entity.activeBuffs) entity.activeBuffs = {};
      entity.activeBuffs.ironWard = Math.max(entity.activeBuffs.ironWard || 0, dur);
      break;
    case 'divineBlessing':
      if (!entity.activeBuffs) entity.activeBuffs = {};
      entity.activeBuffs.divineBlessing = Math.max(entity.activeBuffs.divineBlessing || 0, dur);
      break;
    case 'bloodlust':
      if (!entity.activeBuffs) entity.activeBuffs = {};
      entity.activeBuffs.bloodlust = Math.max(entity.activeBuffs.bloodlust || 0, dur);
      break;
    case 'immunityBubble':
    case 'bubble':
      entity.bubbleTimer = Math.max(entity.bubbleTimer || 0, dur);
      break;
    case 'burn':
      entity.burnTimer = Math.max(entity.burnTimer || 0, dur);
      break;
    case 'poison':
      entity.poisonTimer = Math.max(entity.poisonTimer || 0, dur);
      break;
    case 'root':
      entity.rootTimer = Math.max(entity.rootTimer || 0, dur);
      break;
    case 'weaken':
      entity.weakenTimer = Math.max(entity.weakenTimer || 0, dur);
      break;
    case 'marked':
    case 'huntersMark':
      entity.markedTimer = Math.max(entity.markedTimer || 0, dur);
      break;
    case 'hex':
    case 'hexed':
      entity.hexedTimer = Math.max(entity.hexedTimer || 0, dur);
      break;
    default:
      break;
  }
  return true;
}

/**
 * Advances all status timers on an entity and emits DoT tick commands.
 * @param {object} entity
 * @param {number} dt
 * @param {number} [baseDotAtk=10]
 * @returns {{ dotTicks: Array<{ dmg: number, color: string }>, isStunned: boolean, isDisoriented: boolean, speedMult: number }}
 */
export function tickStatuses(entity, dt, baseDotAtk = 10) {
  const dotTicks = [];
  if (!entity) {
    return { dotTicks, isStunned: false, isDisoriented: false, speedMult: 1.0 };
  }

  entity.burnTimer = Math.max(0, (entity.burnTimer || 0) - dt);
  entity.poisonTimer = Math.max(0, (entity.poisonTimer || 0) - dt);
  entity.bleedTimer = Math.max(0, (entity.bleedTimer || 0) - dt);
  entity.chillTimer = Math.max(0, (entity.chillTimer || 0) - dt);
  entity.slowTimer = Math.max(0, (entity.slowTimer || 0) - dt);
  entity.rootTimer = Math.max(0, (entity.rootTimer || 0) - dt);
  entity.stunTimer = Math.max(0, (entity.stunTimer || 0) - dt);
  entity.disorientTimer = Math.max(0, (entity.disorientTimer || 0) - dt);
  entity.shredTimer = Math.max(0, (entity.shredTimer || 0) - dt);
  entity.defDownTimer = Math.max(0, (entity.defDownTimer || 0) - dt);
  entity.weakenTimer = Math.max(0, (entity.weakenTimer || 0) - dt);
  entity.tauntTimer = Math.max(0, (entity.tauntTimer || 0) - dt);
  entity.bubbleTimer = Math.max(0, (entity.bubbleTimer || 0) - dt);
  entity.markedTimer = Math.max(0, (entity.markedTimer || 0) - dt);
  entity.hexedTimer = Math.max(0, (entity.hexedTimer || 0) - dt);

  if (entity.activeBuffs && entity.activeBuffs.ironWard > 0) {
    entity.activeBuffs.ironWard = Math.max(0, entity.activeBuffs.ironWard - dt);
  }
  if (entity.activeBuffs && entity.activeBuffs.divineBlessing > 0) {
    entity.activeBuffs.divineBlessing = Math.max(0, entity.activeBuffs.divineBlessing - dt);
  }
  if (entity.activeBuffs && entity.activeBuffs.bloodlust > 0) {
    entity.activeBuffs.bloodlust = Math.max(0, entity.activeBuffs.bloodlust - dt);
  }

  if (entity.burnTimer > 0 || entity.poisonTimer > 0 || entity.bleedTimer > 0) {
    entity.dotTick = (entity.dotTick || 0) + dt;
    if (entity.dotTick >= 0.65) {
      entity.dotTick = 0;
      const dmg = Math.max(2, Math.round(baseDotAtk * 0.22));
      const color =
        entity.burnTimer > 0 ? '#ff7b29' : entity.poisonTimer > 0 ? '#4ade80' : '#f43f5e';
      dotTicks.push({ dmg, color });
    }
  }

  const isStunned = entity.stunTimer > 0;
  const isDisoriented = entity.disorientTimer > 0;
  const speedMult =
    entity.rootTimer > 0
      ? 0
      : entity.chillTimer > 0 || entity.slowTimer > 0
      ? 0.52
      : 1.0;

  return { dotTicks, isStunned, isDisoriented, speedMult };
}

export const BASE_DODGE_CAP = 0.45;
export const ABSOLUTE_DODGE_CAP = 0.75;
export const MIN_ATTACK_COOLDOWN_SEC = 0.10; // RO-style 195 ASPD ceiling = 10.0 attacks/sec
export const MAX_ASPD_DISPLAY = 195;

/**
 * Converts effective attacks-per-second into classic RO-style ASPD score (140..195).
 * At 195 ASPD -> 10.0 atk/s (0.10s); 190 ASPD -> 5.0 atk/s (0.20s); 175 ASPD -> 2.0 atk/s.
 * @param {number} attacksPerSec
 * @returns {number}
 */
export function attacksPerSecToAspd(attacksPerSec) {
  const aps = Math.max(0.5, Number(attacksPerSec) || 1.0);
  const raw = 200 - 50 / aps;
  return Math.max(130, Math.min(MAX_ASPD_DISPLAY, Math.round(raw)));
}

/**
 * Computes canonical 7-slot hero combat stats from level, equipped gear/relic stats,
 * and active buff timers.
 * @param {{ level?: number, itemStatsList?: Array<object>, activeBuffs?: object, classId?: string|null, inGroup?: boolean }} [params]
 */
export function computeHeroCombatStats({
  level = 1,
  itemStatsList = [],
  activeBuffs = {},
  classId = null,
  inGroup = false,
} = {}) {
  const lvl = Math.max(1, level || 1);
  // Modest class-flavored base stats so Lv1 feels distinct before gear
  const isCaster = classId === 'witch' || classId === 'necromancer' || classId === 'cleric';
  const isAgile = classId === 'assassin' || classId === 'ranger';
  const isTank = classId === 'warrior' || classId === 'paladin';

  let maxHp = Math.round((isTank ? 120 : isCaster ? 96 : 106) + (lvl - 1) * (isTank ? 20 : 16));
  let atk = Math.round((isCaster ? 11 : 14) + (lvl - 1) * (isCaster ? 1.8 : 2.6));
  let def = Math.round((isTank ? 6 : 4) + (lvl - 1) * (isTank ? 1.8 : 1.2));
  let int = Math.round((isCaster ? 14 : classId === 'paladin' ? 10 : 6) + (lvl - 1) * (isCaster ? 2.8 : classId === 'paladin' ? 1.8 : 1.0));
  let agi = Math.round((isAgile ? 12 : 8) + (lvl - 1) * (isAgile ? 1.3 : 1.0));

  let speedPct = 0;
  let critPct = isAgile ? 10 : 8;
  let critDmgPct = 0;
  let attackSpeedPct = 0;
  let resourceEffPct = 0;
  let dodgePct = 0;
  let dodgeCapBonusPct = 0;

  for (const st of itemStatsList || []) {
    if (!st) continue;
    maxHp += st.hpBonus || 0;
    atk += st.atkBonus || 0;
    def += st.defBonus || 0;
    int += st.intBonus || 0;
    agi += st.agiBonus || 0;
    speedPct += st.speedBonus || 0;
    critPct += st.critBonus || 0;
    critDmgPct += st.critDmgBonus || 0;
    attackSpeedPct += st.attackSpeedBonus || 0;
    // Universal resource efficiency (also gracefully reads legacy rageGainBonus/rageEfficiencyBonus from old saves)
    const itemResEff =
      st.resourceEffBonus != null
        ? st.resourceEffBonus
        : Math.round((st.rageEfficiencyBonus || 0) + (st.rageGainBonus || 0) * 0.4);
    resourceEffPct += itemResEff;
    dodgePct += st.dodgeBonus || 0;
    dodgeCapBonusPct += st.dodgeCapBonus || 0;
  }

  const rally = (activeBuffs?.rally || 0) > 0;
  const pace = (activeBuffs?.pace || 0) > 0;
  const ironWard = (activeBuffs?.ironWard || 0) > 0;
  const aegis = (activeBuffs?.aegis || 0) > 0;
  const bloodlust = (activeBuffs?.bloodlust || 0) > 0;
  const groupHpMult = classId === 'cleric' && inGroup ? 1.10 : 1.0;
  const allStatsPct = (activeBuffs?.divineBlessing || 0) > 0 ? 0.15 : 0;
  const allMult = 1 + allStatsPct;

  const finalMaxHp = Math.max(60, Math.round(maxHp * groupHpMult * allMult));
  const finalAtk = Math.max(6, Math.round(atk * (rally ? 1.25 : 1.0) * allMult));
  const finalDef = Math.max(
    0,
    Math.round(def * (rally ? 1.20 : 1.0) * (ironWard ? 1.35 : 1.0) * (aegis ? 1.35 : 1.0) * allMult)
  );
  const finalInt = Math.max(1, Math.round(int * allMult));
  const finalAgi = Math.max(1, Math.round(agi * allMult));

  const baseSpeed = Math.max(2.6, Math.min(6.4, 4.0 * (1 + speedPct / 100)));
  const finalSpeed = +(baseSpeed * (pace ? 1.28 : 1.0) * (bloodlust ? 1.18 : 1.0) * allMult).toFixed(2);

  // AGI fuels both Attack Speed (+1.15% per AGI above base 8, diminishing gently past 150) & Dodge (+0.28% per AGI)
  const effectiveAgiForAspd = finalAgi <= 150 ? finalAgi : 150 + (finalAgi - 150) * 0.45;
  const agiAspdPct = Math.max(0, (effectiveAgiForAspd - 8) * 1.15);
  const gearAspdMult = Math.min(3.8, Math.max(0.6, 1.0 + (attackSpeedPct + agiAspdPct) / 100));
  const finalAttackSpeed = +(
    Math.min(5.8, gearAspdMult * (pace ? 1.35 : 1.0) * (bloodlust ? 1.30 : 1.0) * allMult)
  ).toFixed(3);

  const finalCrit = +Math.max(0.05, Math.min(0.65, ((critPct / 100) + (bloodlust ? 0.15 : 0)) * allMult)).toFixed(4);
  const finalCritDmg = +Math.max(1.5, Math.min(3.25, 1.60 + critDmgPct / 100)).toFixed(3);

  // Universal Resource Efficiency: reduces skill costs (up to 40%), boosts resource gain (+0..60%), and grants up to 20% CDR
  const clampedResEff = Math.max(0, Math.min(0.40, resourceEffPct / 100));
  const finalRageGainMult = +(1.0 + clampedResEff * 1.5).toFixed(3);
  const finalRageEfficiency = +clampedResEff.toFixed(3);
  const finalRageCostMult = +Math.max(0.60, 1.0 - clampedResEff).toFixed(3);
  const finalGearCdr = +(clampedResEff * 0.5).toFixed(3);

  // Dodge: AGI (+0.28% per point) + flat dodge% gear, hard-capped at 45% + cap-breaking gear (max 75%)
  const finalDodgeCap = +Math.max(
    BASE_DODGE_CAP,
    Math.min(ABSOLUTE_DODGE_CAP, BASE_DODGE_CAP + dodgeCapBonusPct / 100)
  ).toFixed(4);
  const agiDodgePct = finalAgi * 0.28;
  const rawDodge = ((dodgePct + agiDodgePct) / 100) * allMult;
  const finalDodge = +Math.max(0, Math.min(finalDodgeCap, rawDodge)).toFixed(4);

  return {
    maxHp: finalMaxHp,
    atk: finalAtk,
    def: finalDef,
    int: finalInt,
    agi: finalAgi,
    spellPower: finalInt,
    speed: finalSpeed,
    attackSpeed: finalAttackSpeed,
    crit: finalCrit,
    critDmg: finalCritDmg,
    rageGainMult: finalRageGainMult,
    rageEfficiency: finalRageEfficiency,
    rageCostMult: finalRageCostMult,
    resourceEfficiency: finalRageEfficiency,
    gearCdrPct: finalGearCdr,
    dodge: finalDodge,
    dodgeCap: finalDodgeCap,
  };
}

/**
 * Computes INT-scaled direct heal amount with optional critical heal roll.
 * @param {{ baseHeal?: number, int?: number, healScale?: number, critChance?: number, critDmg?: number, isCritRoll?: number }} [params]
 * @returns {{ heal: number, isCrit: boolean }}
 */
export function computeDirectHeal({
  baseHeal = 32,
  int = 0,
  healScale = 2.0,
  critChance = 0,
  critDmg = 1.6,
  isCritRoll = 1,
} = {}) {
  const raw = baseHeal + int * healScale;
  const isCrit = isCritRoll < critChance;
  return {
    heal: Math.max(1, Math.round(raw * (isCrit ? critDmg : 1.0))),
    isCrit,
  };
}

/**
 * Level-aware armor mitigation curve: keeps DR in a healthy 20%..70% range from Ring 1 to Endless.
 * @param {number} effDef
 * @param {number} [attackerLevel=1]
 */
export function computeArmorMitigation(effDef, attackerLevel = 1) {
  const lvl = Math.max(1, Number(attackerLevel) || 1);
  const k = 65 + lvl * 14;
  return k / (k + Math.max(0, effDef) * 1.6);
}

/**
 * Computes post-defense, post-crit damage.
 * @param {{ rawDmg: number, critChance?: number, critDmg?: number, targetDef?: number, attackerLevel?: number, defDownActive?: boolean, defUpActive?: boolean, isCritRoll?: number }} params
 * @returns {{ dmg: number, isCrit: boolean }}
 */
export function computeDamage({
  rawDmg,
  critChance = 0,
  critDmg = 1.6,
  targetDef = 0,
  attackerLevel = 1,
  defDownActive = false,
  defUpActive = false,
  isCritRoll = 1,
}) {
  const isCrit = isCritRoll < critChance;
  const effDef = defDownActive
    ? targetDef * 0.25
    : defUpActive
    ? targetDef * 1.35
    : targetDef;
  const mit = computeArmorMitigation(effDef, attackerLevel);
  const dmg = Math.max(1, Math.round(rawDmg * (isCrit ? critDmg : 1.0) * mit));
  return { dmg, isCrit };
}

/**
 * Resolves player damage mitigation (Immunity Bubble, invuln, dodge/stealth dodge, shield).
 * @param {object} player
 * @param {number} rawDmg
 * @param {number} effDef
 * @param {number} [dodgeRoll=1]
 * @param {number} [attackerLevel=1]
 * @returns {{ blocked: boolean, tag?: string, hpLoss: number, shieldAbsorbed: number }}
 */
export function resolvePlayerMitigation(player, rawDmg, effDef, dodgeRoll = 1, attackerLevel = 1) {
  if (!player) return { blocked: false, hpLoss: Math.max(1, Math.round(rawDmg)), shieldAbsorbed: 0 };
  if (player.bubbleTimer > 0) {
    return { blocked: true, tag: 'IMMUNE', hpLoss: 0, shieldAbsorbed: 0 };
  }
  if (player.invulnTimer > 0) {
    return { blocked: true, hpLoss: 0, shieldAbsorbed: 0 };
  }
  const baseCap = player.dodgeCap || BASE_DODGE_CAP;
  const baseDodge = Math.min(baseCap, player.dodge || 0);
  const effectiveDodge =
    (player.stealthTimer || 0) > 0
      ? Math.min(0.85, baseDodge + 0.35)
      : baseDodge;
  if (effectiveDodge > 0 && dodgeRoll < effectiveDodge) {
    return { blocked: true, tag: 'DODGE', hpLoss: 0, shieldAbsorbed: 0 };
  }

  const mit = computeArmorMitigation(effDef, attackerLevel);
  let dmg = Math.max(1, Math.round(rawDmg * mit));
  let shieldAbsorbed = 0;
  if ((player.shield || 0) > 0) {
    shieldAbsorbed = Math.min(player.shield, dmg);
    dmg -= shieldAbsorbed;
  }
  return { blocked: false, hpLoss: dmg, shieldAbsorbed };
}

/**
 * Resolves an enemy variant's on-hit status trait so Mythic immunities actively matter.
 * @param {object} enemy
 * @returns {{ status: string, duration: number, chance: number, label: string, color: string } | null}
 */
export function resolveEnemyVariantTrait(enemy) {
  if (!enemy) return null;
  const key = [
    enemy.spriteKey || '',
    enemy.variant || '',
    enemy.tags || '',
    enemy.baseName || '',
    enemy.role || '',
  ].join(' ').toLowerCase();

  if (key.includes('_ice') || key.includes('ice') || key.includes('frost') || key.includes('cryo')) {
    return { status: 'chill', duration: 3.0, chance: 0.35, label: 'CHILLED!', color: '#38bdf8' };
  }
  if (key.includes('_blight') || key.includes('blight') || key.includes('plague') || key.includes('venom') || key.includes('poison')) {
    return { status: 'poison', duration: 4.0, chance: 0.35, label: 'POISONED!', color: '#4ade80' };
  }
  if (key.includes('corrupt2') || key.includes('corrupt3') || key.includes('ember') || key.includes('fire') || key.includes('pyro') || key.includes('flame') || key.includes('abyssal')) {
    return { status: 'burn', duration: 3.5, chance: 0.30, label: 'BURNING!', color: '#fb923c' };
  }
  if (key.includes('_corrupt') || key.includes('corrupt') || key.includes('bleed') || key.includes('rend') || key.includes('savage') || enemy.isCorrupted) {
    return { status: 'bleed', duration: 4.0, chance: 0.28, label: 'BLEEDING!', color: '#f43f5e' };
  }
  if (key.includes('brute') || key.includes('warlord') || key.includes('boss') || enemy.isBoss) {
    return { status: 'stun', duration: 0.85, chance: 0.15, label: 'STUNNED!', color: '#facc15' };
  }
  return null;
}
