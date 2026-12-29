/**
 * Pure Core Logic Layer: Companion AI, Signature Skills & Retaliation
 * Zero DOM/browser globals — deterministic functions operating on plain state objects.
 */

import { applyStatus } from './combat.js';

/**
 * Computes scaled companion combat stats from hero 7-slot stats and active buffs.
 * @param {object} def
 * @param {object} [heroStats]
 * @param {object} [activeBuffs]
 */
export function computeCompanionStats(def, heroStats = {}, activeBuffs = {}) {
  const empowerActive = (activeBuffs.beastCommand || 0) > 0;
  const rallyActive = (activeBuffs.rally || 0) > 0;
  const paceActive = (activeBuffs.pace || 0) > 0;
  const blessingMult = (activeBuffs.divineBlessing || 0) > 0 ? 1.10 : 1.0;

  const maxHp = Math.max(
    25,
    Math.round((heroStats.maxHp || 100) * (def?.hpMult || 1.0) * blessingMult)
  );
  const heroPower = Math.max(heroStats.atk || 12, heroStats.int || 0);
  const atk = Math.max(
    4,
    Math.round(
      heroPower *
        (def?.atkMult || 1.0) *
        (rallyActive ? 1.30 : 1.0) *
        (empowerActive ? 1.28 : 1.0) *
        blessingMult
    )
  );
  const defStat = Math.max(
    1,
    Math.round(
      (heroStats.def || 4) *
        (def?.defMult || 1.0) *
        (empowerActive ? 1.20 : 1.0) *
        blessingMult
    )
  );
  const crit = +Math.min(
    0.85,
    Math.max(0.05, (heroStats.crit || 0.10) + (def?.critBonus || 0) + (empowerActive ? 0.10 : 0))
  ).toFixed(4);
  const critDmg = +Math.max(
    1.5,
    1.0 + ((heroStats.critDmg || 1.7) - 1.0) * (def?.critDmgShare || 0.7)
  ).toFixed(3);
  const attackSpeed = +Math.max(
    0.6,
    1.0 +
      ((heroStats.attackSpeed || 1.0) - 1.0) * (def?.atkSpeedShare || 0.6) +
      (paceActive ? 0.35 : 0) +
      (empowerActive ? 0.25 : 0)
  ).toFixed(3);
  const speed = +Math.max(
    2.4,
    ((def?.baseSpeed || def?.speed || 3.5) +
      Math.max(0, (heroStats.speed || 4.0) - 4.0) * (def?.speedShare || 0.25)) *
      (paceActive ? 1.28 : 1.0) *
      (empowerActive ? 1.15 : 1.0)
  ).toFixed(2);

  return {
    maxHp,
    atk,
    def: defStat,
    crit,
    critDmg,
    attackSpeed,
    speed,
    procChanceBonus: empowerActive ? 0.18 : 0,
    procPowerMult: empowerActive ? 1.25 : 1.0,
    sigCdScale: empowerActive ? 0.72 : 1.0,
  };
}

/**
 * Initializes mutable companion runtime state from a CompanionDef and base stats.
 * @param {object} def
 * @param {object} baseStats
 * @param {number} x
 * @param {number} y
 */
export function createCompanionState(def, baseStats = {}, x = 0, y = 0) {
  const maxHp = Math.max(25, Math.round((baseStats.maxHp || 100) * (def?.hpMult || 1)));
  return {
    x,
    y,
    vx: 0,
    vy: 0,
    flip: false,
    hp: maxHp,
    maxHp,
    shield: 0,
    atk: Math.max(4, Math.round((baseStats.atk || 12) * (def?.atkMult || 1))),
    def: baseStats.def || 4,
    speed: def?.speed || baseStats.speed || 3.5,
    crit: Math.min(0.85, (baseStats.crit || 0.1) + (def?.critBonus || 0)),
    critDmg: baseStats.critDmg || 1.7,
    attackSpeed: baseStats.attackSpeed || 1.0,
    procChanceBonus: baseStats.procChanceBonus || 0,
    procPowerMult: baseStats.procPowerMult || 1.0,
    scale: def?.scale || baseStats.scale || 1,
    procs: baseStats.procs || [],
    auras: baseStats.auras || [],
    attackCd: 0,
    hitFlash: 0,
    lungeTimer: 0,
    lungeX: 0,
    lungeY: 0,
    walkPhase: 0,
    reviveTimer: 0,
    auraTick: 0,
    zHeight: 0,
    shakeX: 0,
    swoopTimer: 0,
    multiHitQueue: null,
    signatureCd: 0,
    retaliateCd: 0,
    retaliateLeapTimer: 0,
    healCd: 0,
    bubbleCd: 0,
    wardCd: 0,
  };
}

/**
 * Advances companion state for one simulation tick and returns commands/events.
 * @param {object} state
 * @param {object} def
 * @param {object} player
 * @param {Array<object>} enemies
 * @param {number} dt
 * @param {number} time
 * @param {{ resolveObstacles?: Function, rng?: Function }} [helpers]
 */
export function stepCompanion(state, def, player, enemies, dt, time, helpers = {}) {
  const events = [];
  const damageCalls = [];
  const vfx = [];
  const floatTexts = [];

  if (!state || !def || !player) {
    return { events, damageCalls, vfx, floatTexts };
  }

  const resolveObstacles = helpers.resolveObstacles || ((x, y) => ({ x, y }));
  const rng = helpers.rng || Math.random;

  state.attackCd = Math.max(0, state.attackCd - dt);
  state.hitFlash = Math.max(0, state.hitFlash - dt);
  state.lungeTimer = Math.max(0, state.lungeTimer - dt);
  state.swoopTimer = Math.max(0, (state.swoopTimer || 0) - dt);
  state.signatureCd = Math.max(0, (state.signatureCd || 0) - dt);
  state.retaliateCd = Math.max(0, (state.retaliateCd || 0) - dt);
  state.retaliateLeapTimer = Math.max(0, (state.retaliateLeapTimer || 0) - dt);
  state.healCd = Math.max(0, (state.healCd || 0) - dt);
  state.bubbleCd = Math.max(0, (state.bubbleCd || 0) - dt);
  state.wardCd = Math.max(0, (state.wardCd || 0) - dt);

  if (state.reviveTimer > 0) {
    state.reviveTimer -= dt;
    if (state.reviveTimer <= 0) {
      state.hp = state.maxHp;
      const safe = resolveObstacles(player.x - 1, player.y + 1, 0.35);
      state.x = safe.x;
      state.y = safe.y;
      vfx.push({ type: 'ring', x: state.x, y: state.y, radius: 1.3, color: '#f5c542', duration: 0.4 });
      floatTexts.push({ x: state.x, y: state.y - 0.6, text: 'COMPANION REVIVED!', color: '#f5c542' });
      events.push({ type: 'companion_revived' });
    }
    return { events, damageCalls, vfx, floatTexts };
  }

  const isFalcon = def.petKey === 'falcon';
  const isWolf = def.petKey === 'wolf';
  const isBear = def.petKey === 'bear';
  const isTome = def.petKey === 'tome';
  const isCat = def.petKey === 'black_cat';

  // Active multi-hit queue (Falcon Divebomb / Wolf Tear)
  if (state.multiHitQueue) {
    const q = state.multiHitQueue;
    q.timer -= dt;
    if (q.kind === 'wolf_tear') {
      state.shakeX = Math.sin(time * 62) * 0.14;
    } else if (q.kind === 'falcon_divebomb') {
      state.zHeight = 18 + Math.abs(Math.sin(time * 28)) * 22;
    }
    if (q.timer <= 0) {
      const tgt = q.target;
      if (tgt && tgt.hp > 0 && enemies.includes(tgt)) {
        const ang = (q.angles && q.angles[q.hitsLeft - 1]) || 0;
        const ox = Math.cos(ang) * 0.75;
        const oy = Math.sin(ang) * 0.75;
        if (q.kind === 'falcon_divebomb') {
          const safe = resolveObstacles(tgt.x - ox, tgt.y - oy, 0.35);
          state.x = safe.x;
          state.y = safe.y;
          state.flip = ox < 0;
          applyStatus(tgt, 'stun', 0.9);
          damageCalls.push({
            target: tgt,
            dmg: Math.round(q.atk * 0.72),
            crit: Math.min(0.85, (q.crit ?? state.crit) + 0.18),
            critDmg: state.critDmg || 1.7,
            procs: state.procs,
            kbX: ox,
            kbY: oy,
            kbForce: 1.8,
          });
          vfx.push({
            type: 'slash',
            x: tgt.x,
            y: tgt.y,
            angle: ang,
            span: 1.9,
            radius: 1.45,
            color: '#38bdf8',
            life: 0.16,
            maxLife: 0.16,
          });
        } else if (q.kind === 'wolf_tear') {
          const dx = tgt.x - state.x;
          const dy = tgt.y - state.y;
          const d = Math.hypot(dx, dy) || 0.01;
          applyStatus(tgt, 'bleed', 3.2);
          applyStatus(tgt, 'slow', 2.2);
          damageCalls.push({
            target: tgt,
            dmg: Math.round(q.atk * 0.65),
            crit: q.crit ?? state.crit,
            critDmg: state.critDmg || 1.7,
            procs: state.procs,
            kbX: dx / d,
            kbY: dy / d,
            kbForce: 1.4,
          });
          vfx.push({ type: 'particles', x: tgt.x, y: tgt.y, color: '#ef4444', count: 5 });
        }
      }
      q.hitsLeft -= 1;
      if (q.hitsLeft <= 0) {
        state.multiHitQueue = null;
        state.zHeight = isFalcon ? 10 : 0;
        state.shakeX = 0;
      } else {
        q.timer = q.interval;
      }
    }
    return { events, damageCalls, vfx, floatTexts };
  }

  // Reposition if too far from player
  const distToPlayer = Math.hypot(player.x - state.x, player.y - state.y);
  if (distToPlayer > 9.5) {
    const safe = resolveObstacles(player.x - 1.1, player.y + 1.1, 0.35);
    state.x = safe.x;
    state.y = safe.y;
    if (isFalcon) {
      state.swoopTimer = 0.45;
      vfx.push({ type: 'ring', x: state.x, y: state.y, radius: 1.4, color: '#38bdf8', duration: 0.35 });
      vfx.push({ type: 'particles', x: state.x, y: state.y, color: '#e0f2fe', count: 10 });
    } else {
      vfx.push({ type: 'particles', x: state.x, y: state.y, color: '#f5c542', count: 8 });
    }
  }

  // Height & float animation
  if (isTome) {
    state.zHeight = 14 + Math.sin(time * 4.2) * 5;
  } else if (isFalcon) {
    state.zHeight = state.swoopTimer > 0
      ? 56 * (state.swoopTimer / 0.45)
      : 10 + Math.sin(time * 6.5) * 3;
  } else {
    state.zHeight = 0;
  }

  // Cleric Sanctum Tome emergency skills
  if (isTome) {
    const hpRatio = player.hp / Math.max(1, player.maxHp);
    if (hpRatio <= 0.65 && state.healCd <= 0) {
      state.healCd = 8.5;
      const healAmt = Math.max(8, Math.round(player.maxHp * 0.35));
      player.hp = Math.min(player.maxHp, player.hp + healAmt);
      vfx.push({ type: 'ring', x: player.x, y: player.y, radius: 2.0, color: '#4ade80', duration: 0.45 });
      vfx.push({ type: 'particles', x: player.x, y: player.y, color: '#bbf7d0', count: 12 });
      floatTexts.push({ x: player.x, y: player.y - 0.85, text: `TOME HEAL +${healAmt}`, color: '#4ade80' });
      events.push({ type: 'tome_heal', amount: healAmt });
    } else if ((hpRatio <= 0.42 || (player.hitFlash > 0.05 && hpRatio <= 0.78)) && state.bubbleCd <= 0 && !(player.bubbleTimer > 0)) {
      state.bubbleCd = 14.0;
      applyStatus(player, 'immunityBubble', 3.2);
      vfx.push({ type: 'ring', x: player.x, y: player.y, radius: 1.9, color: '#fde047', duration: 0.5 });
      vfx.push({ type: 'particles', x: player.x, y: player.y, color: '#fef08a', count: 14 });
      floatTexts.push({ x: player.x, y: player.y - 1.0, text: 'IMMUNITY BUBBLE!', color: '#fde047' });
      events.push({ type: 'tome_bubble', duration: 3.2 });
    } else if (hpRatio <= 0.88 && state.wardCd <= 0 && !(player.activeBuffs?.ironWard > 0)) {
      state.wardCd = 11.0;
      applyStatus(player, 'defUp', 5.0);
      vfx.push({ type: 'ring', x: player.x, y: player.y, radius: 1.7, color: '#93c5fd', duration: 0.45 });
      vfx.push({ type: 'particles', x: player.x, y: player.y, color: '#dbeafe', count: 10 });
      floatTexts.push({ x: player.x, y: player.y - 0.9, text: '+35% DEF (5s)', color: '#93c5fd' });
      events.push({ type: 'tome_ward', duration: 5.0 });
    }
  }

  const rally = (player.activeBuffs?.rally || 0) > 0;
  const pace = (player.activeBuffs?.pace || 0) > 0;
  const beastCommand = (player.activeBuffs?.beastCommand || 0) > 0;
  const divineBlessing = (player.activeBuffs?.divineBlessing || 0) > 0;
  const effAtk = Math.round(
    state.atk * (rally ? 1.3 : 1.0) * (beastCommand ? 1.28 : 1.0) * (divineBlessing ? 1.15 : 1.0)
  );
  const effSpd = state.speed * (pace ? 1.28 : 1.0) * (beastCommand ? 1.15 : 1.0) * (divineBlessing ? 1.15 : 1.0);
  const effCrit = Math.min(0.85, (state.crit || 0.1) + (beastCommand ? 0.10 : 0) + (divineBlessing ? 0.06 : 0));
  const effSigChance = Math.min(0.75, (def.sigChance || 0.34) + (beastCommand ? 0.18 : 0));
  const effProcPower = (state.procPowerMult || 1.0) * (beastCommand ? 1.25 : 1.0);
  const sigCdScale = beastCommand ? 0.72 : 1.0;

  const stance = def.stance || 'aggressive';
  const engageRange = state.forceSignature ? 11.5 : stance === 'guard' ? 4.8 : 8.0;

  let target = null;
  if (state.commandTarget && state.commandTarget.hp > 0 && enemies.includes(state.commandTarget)) {
    const dCmd = Math.hypot(state.commandTarget.x - player.x, state.commandTarget.y - player.y);
    if (dCmd <= 12.0) {
      target = state.commandTarget;
    } else {
      state.commandTarget = null;
    }
  }
  if (!target) {
    let bestScore = Infinity;
    for (const e of enemies) {
      const dPlayer = Math.hypot(e.x - player.x, e.y - player.y);
      if (dPlayer > engageRange) continue;
      const dSelf = Math.hypot(e.x - state.x, e.y - state.y);
      const markBonus = (e.markedTimer || 0) > 0 ? -4.5 : 0;
      const hexBonus = isCat && (e.hexedTimer || 0) > 0 ? -4.5 : 0;
      const burnBonus = isTome && (e.burnTimer || 0) > 0 ? -3.5 : 0;
      const score =
        (stance === 'guard' ? dPlayer : dSelf * 0.7 + (e.hp / Math.max(1, e.maxHp)) * 3) +
        markBonus +
        hexBonus +
        burnBonus;
      if (score < bestScore) {
        bestScore = score;
        target = e;
      }
    }
  }

  let nx = state.x;
  let ny = state.y;
  const getHitR = typeof helpers.getEnemyHitRadius === 'function' ? helpers.getEnemyHitRadius : () => 0.75;

  if (target) {
    const targetR = getHitR(target);
    const desiredDist = isTome ? 4.8 : Math.max(1.35, 0.72 + targetR * 0.75);
    const dx = target.x - state.x;
    const dy = target.y - state.y;
    const dist = Math.hypot(dx, dy) || 0.01;
    state.flip = (dx - dy) < 0;

    // Witch Familiar's Pact: Black Cat immediately shadow-leaps to target with an AoE Hex Slash
    if (isCat && state.forceSignature) {
      state.forceSignature = false;
      state.commandTarget = null;
      state.attackCd = 0.45;
      state.retaliateLeapTimer = 0.28;
      const leapPt = resolveObstacles(
        target.x - (dx / dist) * 0.75,
        target.y - (dy / dist) * 0.75,
        0.35
      );
      nx = leapPt.x;
      ny = leapPt.y;
      vfx.push({ type: 'particles', x: state.x, y: state.y, color: '#9333ea', count: 8 });
      vfx.push({ type: 'ring', x: target.x, y: target.y, radius: 2.6, color: '#c084fc', duration: 0.42 });
      vfx.push({ type: 'particles', x: target.x, y: target.y, color: '#e879f9', count: 14 });
      vfx.push({
        type: 'slash',
        x: target.x,
        y: target.y,
        angle: Math.atan2(dy, dx),
        span: 2.5,
        radius: 2.4,
        color: '#e879f9',
        life: 0.24,
        maxLife: 0.24,
      });
      floatTexts.push({ x: target.x, y: target.y - 0.9, text: 'HEX LEAP!', color: '#e879f9' });
      for (const e of enemies) {
        if (e.hp <= 0) continue;
        const edx = e.x - target.x;
        const edy = e.y - target.y;
        const ed = Math.hypot(edx, edy) || 0.01;
        if (ed <= 2.6 + getHitR(e) * 0.5) {
          const hexMult = (e.hexedTimer || 0) > 0 ? 1.18 : 1.0;
          applyStatus(e, 'hex', 5.5);
          applyStatus(e, 'slow', 2.8);
          applyStatus(e, 'disorient', 2.5);
          damageCalls.push({
            target: e,
            dmg: Math.round(effAtk * 1.45 * hexMult),
            crit: Math.min(0.85, effCrit + 0.15),
            critDmg: state.critDmg || 1.7,
            procs: state.procs,
            kbX: edx / ed,
            kbY: edy / ed,
            kbForce: 3.4,
          });
        }
      }
      events.push({ type: 'cat_hex_leap' });
    } else if (isTome && state.forceSignature) {
      // Cleric Sanctuary Aegis: Sanctum Tome immediately unleashes a 3-bolt radiant volley & trims emergency CDs
      state.forceSignature = false;
      state.commandTarget = null;
      state.attackCd = 0.45;
      state.healCd = Math.max(0, state.healCd * 0.5);
      state.wardCd = Math.max(0, state.wardCd * 0.5);
      const baseAng = Math.atan2(dy, dx);
      vfx.push({ type: 'ring', x: state.x, y: state.y, radius: 1.9, color: '#fde047', duration: 0.36 });
      vfx.push({ type: 'particles', x: state.x, y: state.y, color: '#fef9c3', count: 12 });
      floatTexts.push({ x: state.x, y: state.y - 0.85, text: 'TOME VOLLEY!', color: '#fde047' });
      for (let b = -1; b <= 1; b++) {
        const a = baseAng + b * 0.24;
        vfx.push({
          type: 'projectile',
          owner: 'player',
          x: state.x + Math.cos(a) * 0.4,
          y: state.y + Math.sin(a) * 0.4,
          vx: Math.cos(a) * 11.8,
          vy: Math.sin(a) * 11.8,
          dmg: Math.round(effAtk * 1.15),
          crit: Math.min(0.85, effCrit + 0.12),
          critDmg: state.critDmg || 1.7,
          procs: state.procs,
          proc: { type: 'burn', chance: 1.0, duration: 3.5, label: 'BURN' },
          isTomeBolt: true,
          icon: 'sunlance',
          color: '#fde047',
          trailColor: '#fef9c3',
          life: 1.05,
        });
      }
      events.push({ type: 'tome_volley' });
    } else if (dist > desiredDist) {
      nx += (dx / dist) * effSpd * dt;
      ny += (dy / dist) * effSpd * dt;
      state.walkPhase += dt * 12;
    } else if (state.attackCd <= 0) {
      const baseCd = isCat ? 0.62 : isTome ? 0.82 : 0.58;
      const effAtkSpd = Math.max(
        0.6,
        (state.attackSpeed || 1.0) + (pace ? 0.35 : 0) + (beastCommand ? 0.25 : 0) + (divineBlessing ? 0.30 : 0)
      );
      state.attackCd = baseCd / effAtkSpd;
      state.lungeTimer = 0.14;
      state.lungeX = (dx / dist) * 0.3;
      state.lungeY = (dy / dist) * 0.3;

      const forceSig = Boolean(state.forceSignature);
      const markMult = (target.markedTimer || 0) > 0 ? 1.25 : (isCat && (target.hexedTimer || 0) > 0 ? 1.18 : 1.0);
      if (isTome) {
        vfx.push({
          type: 'projectile',
          owner: 'player',
          x: state.x + (dx / dist) * 0.48,
          y: state.y + (dy / dist) * 0.48,
          originX: state.x,
          originY: state.y,
          zPx: 44,
          vx: (dx / dist) * 10.2,
          vy: (dy / dist) * 10.2,
          dmg: Math.round(effAtk * markMult),
          crit: effCrit,
          critDmg: state.critDmg || 1.7,
          procs: state.procs,
          isTomeBolt: true,
          icon: 'bolt',
          color: '#fde047',
          trailColor: '#fef08a',
          life: 1.0,
        });
      } else if (isFalcon && (forceSig || (state.signatureCd <= 0 && rng() < effSigChance))) {
        state.forceSignature = false;
        state.commandTarget = null;
        state.signatureCd = (def.sigCd || 4.2) * sigCdScale;
        floatTexts.push({ x: state.x, y: state.y - 0.75, text: 'DIVEBOMB!', color: '#38bdf8' });
        const baseAng = Math.atan2(dy, dx);
        state.multiHitQueue = {
          kind: 'falcon_divebomb',
          target,
          atk: Math.round(effAtk * effProcPower * markMult),
          crit: effCrit,
          hitsLeft: 3,
          interval: 0.09,
          timer: 0.01,
          angles: [baseAng, baseAng + 2.1, baseAng - 2.1],
        };
        events.push({ type: 'falcon_divebomb' });
      } else if (isWolf && (forceSig || (state.signatureCd <= 0 && rng() < effSigChance))) {
        state.forceSignature = false;
        state.commandTarget = null;
        state.signatureCd = (def.sigCd || 4.2) * sigCdScale;
        floatTexts.push({ x: state.x, y: state.y - 0.75, text: 'TEAR!', color: '#f43f5e' });
        state.multiHitQueue = {
          kind: 'wolf_tear',
          target,
          atk: Math.round(effAtk * effProcPower * markMult),
          crit: effCrit,
          hitsLeft: 3,
          interval: 0.08,
          timer: 0.01,
        };
        events.push({ type: 'wolf_tear' });
      } else if (isBear && (forceSig || (state.signatureCd <= 0 && rng() < effSigChance))) {
        state.forceSignature = false;
        state.commandTarget = null;
        state.signatureCd = (def.sigCd || 5.0) * sigCdScale;
        const dashPt = resolveObstacles(state.x + (dx / dist) * 0.7, state.y + (dy / dist) * 0.7, 0.35);
        nx = dashPt.x;
        ny = dashPt.y;
        damageCalls.push({
          target,
          dmg: Math.round(effAtk * 1.35 * effProcPower * markMult),
          crit: effCrit,
          critDmg: state.critDmg || 1.7,
          procs: state.procs,
          kbX: dx / dist,
          kbY: dy / dist,
          kbForce: 3.8,
        });
        vfx.push({ type: 'ring', x: nx, y: ny, radius: 3.8, color: '#fb923c', duration: 0.45 });
        floatTexts.push({ x: nx, y: ny - 0.85, text: 'BEAR ROAR!', color: '#fb923c' });
        for (const e of enemies) {
          if (Math.hypot(e.x - nx, e.y - ny) <= 3.8 + getHitR(e) * 0.5) {
            e.tauntTarget = 'partner';
            applyStatus(e, 'taunt', 4.0);
            applyStatus(e, 'defDown', 4.5);
            vfx.push({ type: 'particles', x: e.x, y: e.y, color: '#fdba74', count: 4 });
          }
        }
        events.push({ type: 'bear_roar' });
      } else {
        damageCalls.push({
          target,
          dmg: Math.round(effAtk * markMult),
          crit: effCrit,
          critDmg: state.critDmg || 1.7,
          procs: state.procs,
          kbX: dx / dist,
          kbY: dy / dist,
          kbForce: 3.0,
        });
        vfx.push({
          type: 'slash',
          x: state.x + (dx / dist) * 0.6,
          y: state.y + (dy / dist) * 0.6,
          angle: Math.atan2(dy, dx),
          span: 1.8,
          radius: 1.4,
          color: isCat ? '#c084fc' : isFalcon ? '#38bdf8' : isWolf ? '#e2e8f0' : isBear ? '#fb923c' : '#f5c542',
          life: 0.16,
          maxLife: 0.16,
        });
      }
    }
  } else if (distToPlayer > (isTome ? 1.5 : 1.8)) {
    if (isFalcon && distToPlayer > 3.6 && state.swoopTimer <= 0) {
      state.swoopTimer = 0.4;
    }
    const dx = player.x - state.x;
    const dy = player.y - state.y;
    nx += (dx / distToPlayer) * effSpd * dt;
    ny += (dy / distToPlayer) * effSpd * dt;
    state.flip = (dx - dy) < 0;
    state.walkPhase += dt * 11;
  } else {
    state.walkPhase = 0;
  }

  const safe = resolveObstacles(nx, ny, 0.35);
  state.x = safe.x;
  state.y = safe.y;

  return { events, damageCalls, vfx, floatTexts };
}

/**
 * Triggers Witch's Hex Black Cat retaliation leap when the player is hit.
 * @param {object} state
 * @param {object} def
 * @param {string} classId
 * @param {object} attacker
 * @param {{ resolveObstacles?: Function }} [helpers]
 */
export function triggerCatRetaliation(state, def, classId, attacker, helpers = {}) {
  if (classId !== 'witch' || !def || def.petKey !== 'black_cat') return null;
  if (!state || state.reviveTimer > 0 || state.retaliateCd > 0) return null;
  if (!attacker || attacker.hp <= 0) return null;

  const resolveObstacles = helpers.resolveObstacles || ((x, y) => ({ x, y }));

  state.retaliateCd = 3.8;
  const dx = attacker.x - state.x;
  const dy = attacker.y - state.y;
  const dist = Math.hypot(dx, dy) || 0.01;
  const leapPt = resolveObstacles(
    attacker.x - (dx / dist) * 0.85,
    attacker.y - (dy / dist) * 0.85,
    0.35
  );
  state.x = leapPt.x;
  state.y = leapPt.y;
  state.flip = (dx - dy) < 0;
  state.lungeTimer = 0.22;
  state.lungeX = (dx / dist) * 0.45;
  state.lungeY = (dy / dist) * 0.45;

  applyStatus(attacker, 'bleed', 3.2);
  applyStatus(attacker, 'slow', 2.5);
  applyStatus(attacker, 'disorient', 3.5);
  applyStatus(attacker, 'stun', 0.6);

  return {
    events: [{ type: 'cat_retaliate' }],
    damageCalls: [
      {
        target: attacker,
        dmg: Math.round(state.atk * 1.45),
        crit: Math.min(0.85, state.crit + 0.15),
        critDmg: state.critDmg || 1.7,
        procs: state.procs,
        kbX: dx / dist,
        kbY: dy / dist,
        kbForce: 2.6,
      },
    ],
    vfx: [
      {
        type: 'slash',
        x: attacker.x,
        y: attacker.y,
        angle: Math.atan2(dy, dx),
        span: 2.2,
        radius: 1.65,
        color: '#c084fc',
        life: 0.2,
        maxLife: 0.2,
      },
      { type: 'particles', x: attacker.x, y: attacker.y, color: '#a855f7', count: 10 },
    ],
    floatTexts: [
      { x: attacker.x, y: attacker.y - 0.85, text: 'CAT RETALIATE!', color: '#c084fc' },
    ],
  };
}
