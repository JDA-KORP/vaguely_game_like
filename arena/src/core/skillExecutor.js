/**
 * Skill Primitive Executor — extracted from ArenaEngine._executePrimitive.
 * Invoked with `executeSkillPrimitive.call(this, prim, dir, eff, slotIndex)`.
 */

import { getEnemyHitRadius } from '../render/enemies.js';
import { resolveArrowStyleForEquipment } from '../vfxSprites.js';
import { applySkillResource } from './resources.js';
import { applyStatus, applyStunWithDR, computeDirectHeal } from './combat.js';

export function executeSkillPrimitive(prim, dir, eff, slotIndex = -1) {
  const p = this.player;
  const baseAtk = eff.atk;

  if (prim.type === 'arc_sweep') {
    const aimAngle = Math.atan2(dir.y, dir.x);
    p.slashFlip = !p.slashFlip;
    const slashStyle = prim.slashStyle || null;
    const slashLife =
      slashStyle === 'whirlwind'
        ? 0.30
        : slashStyle === 'savage_execute'
        ? 0.28
        : slashStyle === 'earthshatter' || slashStyle === 'solar_hammer'
        ? 0.26
        : 0.21;
    this.slashes.push({
      x: p.x + (prim.angleSpan >= Math.PI * 1.9 ? 0 : dir.x * 0.55),
      y: p.y + (prim.angleSpan >= Math.PI * 1.9 ? 0 : dir.y * 0.55),
      angle: aimAngle,
      span: prim.angleSpan,
      radius: prim.radius,
      spinBurst: Boolean(prim.spinBurst),
      slashStyle,
      flip: p.slashFlip,
      color: this.classId === 'assassin' && p.slashFlip ? prim.colorEnd : prim.colorStart,
      colorEnd: this.classId === 'assassin' && p.slashFlip ? prim.colorStart : prim.colorEnd,
      life: slashLife,
      maxLife: slashLife,
    });

    // Style-specific cast sparks for Warrior melee weight & Cleric radiant arcs
    if (slashStyle === 'steel_cleave') {
      for (let k = 0; k < 5; k++) {
        const a = aimAngle + (Math.random() - 0.5) * prim.angleSpan;
        const dist = 0.8 + Math.random() * 1.1;
        this.particles.push({
          x: p.x + Math.cos(a) * dist,
          y: p.y + Math.sin(a) * dist,
          z: 0.35 + Math.random() * 0.25,
          vx: Math.cos(a) * 2.4,
          vy: Math.sin(a) * 2.4,
          vz: 1.8 + Math.random() * 1.8,
          color: k % 2 === 0 ? '#f8fafc' : '#fbbf24',
          life: 0.22 + Math.random() * 0.12,
        });
      }
    } else if (slashStyle === 'twin_fang' || slashStyle === 'shadow_cross') {
      const sparkCount = slashStyle === 'shadow_cross' ? 16 : 6;
      if (slashStyle === 'shadow_cross') {
        this._spawnRing(p.x + dir.x * 0.65, p.y + dir.y * 0.65, prim.radius * 0.68, '#f43f5e', 0.24);
        this._spawnRing(p.x + dir.x * 0.65, p.y + dir.y * 0.65, prim.radius * 0.38, '#a855f7', 0.16);
      }
      for (let k = 0; k < sparkCount; k++) {
        const a = aimAngle + (Math.random() - 0.5) * prim.angleSpan;
        const dist = 0.65 + Math.random() * 1.25;
        this.particles.push({
          x: p.x + Math.cos(a) * dist,
          y: p.y + Math.sin(a) * dist,
          z: 0.35 + Math.random() * 0.28,
          vx: Math.cos(a) * 3.4,
          vy: Math.sin(a) * 3.4,
          vz: 2.0 + Math.random() * 1.6,
          color: k % 4 === 0 ? '#ffffff' : k % 3 === 0 ? '#f43f5e' : k % 2 === 0 ? '#fb7185' : '#a855f7',
          life: 0.24 + Math.random() * 0.14,
        });
      }
    } else if (slashStyle === 'solar_mace' || slashStyle === 'solar_hammer') {
      const sparkCount = slashStyle === 'solar_hammer' ? 16 : 6;
      if (slashStyle === 'solar_hammer') {
        const apexX = p.x + dir.x * 0.95;
        const apexY = p.y + dir.y * 0.95;
        this._spawnRing(apexX, apexY, prim.radius * 0.78, '#fde047', 0.28);
        this._spawnRing(apexX, apexY, prim.radius * 0.44, '#ffffff', 0.18);
        this.earthSpikes.push({
          x: apexX,
          y: apexY,
          scale: 0.72,
          life: 0.28,
          maxLife: 0.28,
          spriteKey: 'celestial_flare_pillar',
        });
      }
      for (let k = 0; k < sparkCount; k++) {
        const a = aimAngle + (Math.random() - 0.5) * prim.angleSpan;
        const dist = 0.75 + Math.random() * (slashStyle === 'solar_hammer' ? 1.65 : 0.95);
        this.particles.push({
          x: p.x + Math.cos(a) * dist,
          y: p.y + Math.sin(a) * dist,
          z: 0.35 + Math.random() * 0.32,
          vx: Math.cos(a) * (slashStyle === 'solar_hammer' ? 3.5 : 2.1),
          vy: Math.sin(a) * (slashStyle === 'solar_hammer' ? 3.5 : 2.1),
          vz: 2.2 + Math.random() * 1.9,
          color: k % 4 === 0 ? '#ffffff' : k % 3 === 0 ? '#bae6fd' : k % 2 === 0 ? '#fef08a' : '#f59e0b',
          life: 0.24 + Math.random() * 0.16,
        });
      }
    } else if (slashStyle === 'savage_execute') {
      const apexX = p.x + dir.x * 1.05;
      const apexY = p.y + dir.y * 1.05;
      this._spawnRing(apexX, apexY, prim.radius * 0.64, '#e11d48', 0.24);
      this._spawnRing(apexX, apexY, prim.radius * 0.34, '#fff1f2', 0.16);
      for (let k = 0; k < 18; k++) {
        const a = aimAngle + (Math.random() - 0.5) * prim.angleSpan * 1.15;
        const spd = 2.8 + Math.random() * 4.4;
        this.particles.push({
          x: p.x + Math.cos(a) * 0.9,
          y: p.y + Math.sin(a) * 0.9,
          z: 0.35 + Math.random() * 0.35,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          vz: 2.8 + Math.random() * 3.0,
          color: k % 4 === 0 ? '#ffffff' : k % 3 === 0 ? '#fda4af' : k % 2 === 0 ? '#f43f5e' : '#9f1239',
          life: 0.34 + Math.random() * 0.2,
        });
      }
    } else if (slashStyle === 'whirlwind') {
      this._spawnRing(p.x, p.y, prim.radius * 0.98, '#ff9f43', 0.28);
      this._spawnRing(p.x, p.y, prim.radius * 0.68, '#f43f5e', 0.22);
      this._spawnRing(p.x, p.y, prim.radius * 0.40, '#fff7ed', 0.16);
      for (let k = 0; k < 18; k++) {
        const a = (k / 18) * Math.PI * 2;
        this.particles.push({
          x: p.x + Math.cos(a) * (prim.radius * 0.68),
          y: p.y + Math.sin(a) * (prim.radius * 0.68),
          z: 0.35,
          vx: -Math.sin(a) * 4.8,
          vy: Math.cos(a) * 4.8,
          vz: 1.8 + Math.random() * 1.8,
          color: k % 3 === 0 ? '#ffffff' : k % 2 === 0 ? '#ff9f43' : '#f43f5e',
          life: 0.30 + Math.random() * 0.16,
        });
      }
    }

    if (prim.shake) this.cam.shake = Math.max(this.cam.shake, prim.shake);
    if (prim.stun) {
      // Earthshatter: generate squiggly/scraggly branching ground cracks across the frontal wedge
      const fissures = [];
      const rayCount = 5;
      for (let r = 0; r < rayCount; r++) {
        const baseAng = aimAngle + ((r / (rayCount - 1)) - 0.5) * prim.angleSpan * 1.05;
        const segs = 7;
        const pts = [{ x: p.x + Math.cos(baseAng) * 0.4, y: p.y + Math.sin(baseAng) * 0.4 }];
        let curAng = baseAng;
        for (let s = 1; s <= segs; s++) {
          const stepLen = (prim.radius - 0.3) / segs;
          curAng += (Math.random() - 0.5) * 0.78;
          const prev = pts[pts.length - 1];
          const nx = prev.x + Math.cos(curAng) * stepLen;
          const ny = prev.y + Math.sin(curAng) * stepLen;
          pts.push({ x: nx, y: ny });

          // Pop debris/dust along the splits
          if (s % 2 === 0) {
            this.particles.push({
              x: nx,
              y: ny,
              z: 0.15,
              vx: (Math.random() - 0.5) * 2.4,
              vy: (Math.random() - 0.5) * 2.4,
              vz: 2.8 + Math.random() * 2.4,
              color: s % 4 === 0 ? '#f5c542' : '#78716c',
              life: 0.42 + Math.random() * 0.2,
            });
          }

          // Fork scraggly sub-branches mid-way
          if (s === 2 || s === 4) {
            const subAng = curAng + (s === 2 ? 0.65 : -0.68) + (Math.random() - 0.5) * 0.25;
            const subPts = [{ x: nx, y: ny }];
            let sa = subAng;
            for (let k = 1; k <= 3; k++) {
              sa += (Math.random() - 0.5) * 0.6;
              const sp = subPts[subPts.length - 1];
              subPts.push({ x: sp.x + Math.cos(sa) * 0.42, y: sp.y + Math.sin(sa) * 0.42 });
            }
            fissures.push({ pts: subPts, isSub: true });
          }
        }
        fissures.push({ pts, isSub: false });
      }

      this.groundWedges.push({
        fissures,
        life: 1.65,
        maxLife: 1.65,
      });
    }

    const halfAngle = prim.angleSpan * 0.5;
    const hits = [];
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (!e || e.hp <= 0) continue;
      const enemyR = getEnemyHitRadius(e);
      const dx = e.x - p.x;
      const dy = e.y - p.y;
      const dist = Math.hypot(dx, dy);
      if (dist > prim.radius + enemyR) continue;

      const dot = dist > 0.001 ? (dx * dir.x + dy * dir.y) / dist : 1;
      const angularSlack = dist > enemyR ? Math.asin(Math.min(1, enemyR / dist)) : Math.PI;
      const cosAllow = Math.cos(Math.min(Math.PI, halfAngle + angularSlack));
      if (prim.angleSpan >= Math.PI * 1.9 || dot >= cosAllow || dist < enemyR + 0.55) {
        hits.push({ e, dist, dx, dy });
      }
    }

    let resolvedHits = hits;
    if (prim.singleTarget && hits.length > 1) {
      hits.sort((a, b) => {
        const aLocked = a.e.id === this.lockedTargetId ? 0 : 1;
        const bLocked = b.e.id === this.lockedTargetId ? 0 : 1;
        if (aLocked !== bLocked) return aLocked - bLocked;
        return a.dist - b.dist;
      });
      resolvedHits = [hits[0]];
    }

    let scaleMult = 1.0;
    if (prim.targetCountScaling && resolvedHits.length > 1) {
      const bonusPerExtra = prim.targetCountScaling.bonusPerExtraTarget ?? 0.18;
      const maxBonus = prim.targetCountScaling.maxBonus ?? 0.90;
      scaleMult = 1 + Math.min(maxBonus, Math.max(0, resolvedHits.length - 1) * bonusPerExtra);
    }

    const rawBase =
      baseAtk * prim.dmgMult +
      (eff.int || 0) * (prim.intScale || 0) +
      (eff.def || 0) * (prim.defScale || 0) +
      (p.shield || 0) * (prim.shieldScale || 0);
    const procs = prim.proc ? [...p.procs, prim.proc] : p.procs;
    const wasStealthed = (p.stealthTimer || 0) > 0;
    let killedCount = 0;
    let ambushMomGranted = false;

    for (const { e, dist, dx, dy } of resolvedHits) {
      const kbDirX = dist > 0.001 ? dx / dist : dir.x;
      const kbDirY = dist > 0.001 ? dy / dist : dir.y;
      let hitMult = scaleMult;
      let triggeredExecute = false;
      let triggeredBleed = false;
      let triggeredAmbush = false;
      const wasBurning = (e.burnTimer || 0) > 0;
      const hadAilment = (e.bleedTimer || 0) > 0 || (e.poisonTimer || 0) > 0;
      if (prim.executeBonus && e.maxHp > 0 && e.hp / e.maxHp <= 0.35) {
        hitMult *= 1 + prim.executeBonus;
        triggeredExecute = true;
      }
      if (prim.stealthBonus && wasStealthed) {
        hitMult *= 1 + prim.stealthBonus;
        triggeredAmbush = true;
      } else if (prim.bleedBonus && (e.bleedTimer || 0) > 0) {
        hitMult *= 1 + prim.bleedBonus;
        triggeredBleed = true;
      }
      if ((triggeredAmbush || triggeredBleed) && prim.stealthBonusMom && !ambushMomGranted && p.resourceState) {
        ambushMomGranted = true;
        const gained = applySkillResource(p.resourceState, { momentumGain: prim.stealthBonusMom }).gained;
        if (gained > 0) {
          this._syncPlayerResourceFields();
          this._addFloatText(p.x, p.y - 1.05, `+${Math.round(gained)} MOM`, '#f59e0b');
        }
      }
      const wasAlive = e.hp > 0;
      const isForceCrit = Boolean(prim.forceCrit || (prim.stealthForceCrit && wasStealthed));
      const smArc = eff.setMods || {};
      const execMult = (prim.slashStyle === 'savage_execute' && smArc.executeCleaveMult) ? smArc.executeCleaveMult : 1.0;
      this._dealDamageToEnemy(
        e,
        Math.round(rawBase * hitMult * execMult),
        isForceCrit ? 1.0 : eff.crit,
        procs,
        kbDirX,
        kbDirY,
        prim.kb || 0,
        true
      );
      if (triggeredExecute) {
        this._addFloatText(e.x, e.y - 1.15, 'EXECUTE!', '#f43f5e');
        this._spawnRing(e.x, e.y, 1.35, '#e11d48', 0.26);
        this._spawnRing(e.x, e.y, 0.72, '#fff1f2', 0.18);
        this._spawnParticles(e.x, e.y, '#f43f5e', 10);
      } else if (triggeredAmbush) {
        this._addFloatText(e.x, e.y - 1.15, 'AMBUSH!', '#fde047');
        this._spawnRing(e.x, e.y, 1.25, '#f43f5e', 0.24);
        this.earthSpikes.push({
          x: e.x,
          y: e.y,
          scale: 0.92,
          life: 0.34,
          maxLife: 0.34,
          spriteKey: 'shadow_veil_crest',
          floatCrest: true,
          glowColor: 'rgba(244, 63, 94, 0.42)',
        });
        this._spawnParticles(e.x, e.y, '#fb7185', 8);
      } else if (triggeredBleed) {
        this._addFloatText(e.x, e.y - 1.15, 'REND!', '#fb7185');
        this._spawnRing(e.x, e.y, 1.05, '#fb7185', 0.22);
        this._spawnParticles(e.x, e.y, '#fb7185', 7);
      }
      if (wasAlive && e.hp <= 0) {
        killedCount++;
      }
      if (prim.shred && e.hp > 0) {
        applyStatus(e, 'shred', prim.shred);
        this._addFloatText(e.x, e.y - 0.95, 'SHRED', '#f59e0b');
      } else if (prim.shredIfAilment && hadAilment && e.hp > 0) {
        applyStatus(e, 'shred', prim.shredIfAilment);
        this._addFloatText(e.x, e.y - 0.95, 'SHRED', '#f59e0b');
      }
      if (prim.stunIfBurning && wasBurning && e.hp > 0) {
        const stunRes = applyStunWithDR(e, prim.stunIfBurning, this.time);
        if (stunRes.applied) {
          this._addFloatText(e.x, e.y - 1.2, 'STUNNED!', '#fde047');
          this._spawnRing(e.x, e.y, 1.15, '#fef08a', 0.26);
          this.earthSpikes.push({
            x: e.x,
            y: e.y,
            scale: 0.92,
            life: 0.30,
            maxLife: 0.30,
            spriteKey: 'retribution_burst_cross',
            floatCrest: true,
            glowColor: 'rgba(254, 240, 138, 0.45)',
          });
          this._spawnParticles(e.x, e.y, '#fef08a', 9);
        }
      }
      if (prim.pullStrength && e.hp > 0 && dist > 1.05) {
        const pullStep = Math.min(prim.pullStrength, Math.max(0, dist - 1.05));
        const pulled = this._resolveObstacles(
          e.x - kbDirX * pullStep,
          e.y - kbDirY * pullStep,
          0.35
        );
        e.x = pulled.x;
        e.y = pulled.y;
      }
      if (prim.stun && e.hp > 0) {
        const stunRes = applyStunWithDR(e, prim.stun, this.time);
        if (stunRes.reason === 'STUN') {
          this._addFloatText(e.x, e.y - 0.9, 'STUN', '#f5c542');
        } else if (stunRes.reason === 'DR') {
          this._addFloatText(e.x, e.y - 0.9, 'DR', '#fbbf24');
        } else if (stunRes.reason === 'IMMUNE') {
          this._addFloatText(e.x, e.y - 0.9, 'IMMUNE', '#94a3b8');
        }
      }
    }

    if (prim.shieldOnHitPct > 0 && resolvedHits.length > 0) {
      const shieldGain = Math.max(4, Math.round(p.maxHp * prim.shieldOnHitPct));
      const shieldCap = Math.round(p.maxHp * 0.65);
      p.shield = Math.min(shieldCap, (p.shield || 0) + shieldGain);
      this._spawnParticles(p.x, p.y, '#fde047', 6);
      this._addFloatText(p.x, p.y - 0.95, `+${shieldGain} SHD`, '#fde047');
    }

    if (prim.grantStealth > 0) {
      p.stealthTimer = Math.max(p.stealthTimer || 0, prim.grantStealth);
      this._spawnRing(p.x, p.y, 1.65, '#a855f7', 0.28);
      this.earthSpikes.push({
        x: p.x,
        y: p.y,
        scale: 1.0,
        life: 0.46,
        maxLife: 0.46,
        spriteKey: 'shadow_veil_crest',
        floatCrest: true,
        glowColor: 'rgba(168, 85, 247, 0.42)',
      });
      this._spawnParticles(p.x, p.y, '#a855f7', 12);
      this._addFloatText(p.x, p.y - 0.95, 'STEALTH', '#c084fc');
    }

    // Savage Execute kill refund (Rage + Cooldown reduction)
    if (killedCount > 0 && (prim.killRageRefund || prim.killCdRefundPct || eff.setMods?.executeResetOnKill)) {
      if (prim.killRageRefund && p.resourceState) {
        applySkillResource(
          p.resourceState,
          { rageGain: prim.killRageRefund },
          { rageGainMult: eff.rageGainMult, rageCostMult: eff.rageCostMult }
        );
        this._syncPlayerResourceFields();
      }
      if (slotIndex >= 0 && slotIndex < p.skillCds.length) {
        if (eff.setMods?.executeResetOnKill && prim.slashStyle === 'savage_execute') {
          p.skillCds[slotIndex] = 0;
          this._addFloatText(p.x, p.y - 1.35, 'EXECUTE RESET!', '#f43f5e');
        } else if (prim.killCdRefundPct) {
          p.skillCds[slotIndex] = +(p.skillCds[slotIndex] * (1 - prim.killCdRefundPct)).toFixed(2);
        }
      }
      this._addFloatText(p.x, p.y - 1.05, `REAP! +${prim.killRageRefund || 0} RAGE`, '#f43f5e');
      this._spawnRing(p.x, p.y, 2.1, '#f43f5e', 0.32);
      this._spawnRing(p.x, p.y, 1.15, '#fff1f2', 0.20);
      this.earthSpikes.push({
        x: p.x,
        y: p.y,
        scale: 1.05,
        life: 0.46,
        maxLife: 0.46,
        spriteKey: 'bloodlust_fang_crest',
        floatCrest: true,
        glowColor: 'rgba(244, 63, 94, 0.44)',
      });
    }

    if (prim.slashStyle === 'earthshatter' && eff.setMods?.earthshatterTremor) {
      const tx = p.x + dir.x * 1.8;
      const ty = p.y + dir.y * 1.8;
      this.groundZones.push({
        x: tx, y: ty, zoneType: 'tremor', radius: 2.6, duration: 3.0, maxDuration: 3.0,
        tickRate: 0.6, tickTimer: 0.1, color: '#f59e0b', dmg: Math.max(4, Math.round(baseAtk * 0.6)),
        armorShred: true, kb: 0.5,
      });
    }
    this._damageObstaclesInRadius(p.x, p.y, prim.radius + 0.55, Math.round(rawBase), dir, prim.angleSpan);
  } else if (prim.type === 'projectile_volley') {
    const smVol = eff.setMods || {};
    const baseAngle = Math.atan2(dir.y, dir.x);
    const isSplitVolley = prim.vfxStyle === 'bow_fan';
    const count = (prim.count || 1) + (isSplitVolley ? (smVol.splitVolleyExtraArrows || 0) : 0);
    if (isSplitVolley && smVol.splitVolleyMiniRain) {
      this._splitVolleyCount = (this._splitVolleyCount || 0) + 1;
      if (this._splitVolleyCount % 3 === 0) {
        const aimPt = this._getAimWorldPoint(3.6, dir);
        this.groundZones.push({
          x: aimPt.x, y: aimPt.y, zoneType: 'barrage', radius: 2.4, duration: 2.0, maxDuration: 2.0,
          tickRate: 0.4, tickTimer: 0.05, color: '#34d399', dmg: Math.max(4, Math.round(baseAtk * 0.65)),
        });
        this._addFloatText(aimPt.x, aimPt.y - 0.9, 'MINI RAIN!', '#34d399');
      }
    }
    const spread = prim.spread || 0;
    const isArrow = prim.icon === 'arrow';
    const isGoldRifle = isArrow && this.equipment?.MainHand?.artKey === 'wpn_u_goldrifle';
    const arrowStyle = isArrow && !isGoldRifle ? resolveArrowStyleForEquipment(this.equipment) : null;
    if (isGoldRifle) {
      // Blazing muzzle flash at barrel tip + ejected spinning brass shell casing!
      const mzX = p.x + Math.cos(baseAngle) * 0.78;
      const mzY = p.y + Math.sin(baseAngle) * 0.78;
      const sparkCount = prim.isSnipe ? 10 : prim.vfxStyle === 'bow_fan' ? 8 : 4;
      for (let k = 0; k < sparkCount; k++) {
        const sa = baseAngle + (Math.random() - 0.5) * 0.52;
        this.particles.push({
          x: mzX,
          y: mzY,
          z: 2.5 + (Math.random() - 0.5) * 0.25,
          vx: Math.cos(sa) * (4.0 + Math.random() * 4.2),
          vy: Math.sin(sa) * (4.0 + Math.random() * 4.2),
          vz: (Math.random() - 0.5) * 0.9,
          color: k === 0 ? '#ffffff' : k % 2 === 0 ? '#fde047' : '#f97316',
          life: 0.11 + Math.random() * 0.06,
        });
      }
      // Eject brass shell casing up and sideways from the breech!
      const ejectA = baseAngle - Math.PI * 0.62 + (Math.random() - 0.5) * 0.35;
      this.particles.push({
        x: p.x + Math.cos(baseAngle) * 0.22,
        y: p.y + Math.sin(baseAngle) * 0.22,
        z: 2.45,
        vx: Math.cos(ejectA) * (1.8 + Math.random() * 1.1),
        vy: Math.sin(ejectA) * (1.8 + Math.random() * 1.1),
        vz: 2.8 + Math.random() * 1.0,
        color: '#facc15',
        life: 0.34,
      });
    } else if (prim.vfxStyle === 'bow_fan') {
      this._spawnRing(p.x + Math.cos(baseAngle) * 0.55, p.y + Math.sin(baseAngle) * 0.55, 1.35, '#4ade80', 0.22);
      this.slashes.push({
        x: p.x + Math.cos(baseAngle) * 0.55,
        y: p.y + Math.sin(baseAngle) * 0.55,
        angle: baseAngle,
        span: 1.05,
        radius: 1.95,
        color: '#86efac',
        slashStyle: 'bow_fan',
        life: 0.24,
        maxLife: 0.24,
      });
      for (let k = 0; k < 10; k++) {
        const a = baseAngle + Math.PI + (Math.random() - 0.5) * 1.15;
        this.particles.push({
          x: p.x,
          y: p.y,
          z: 0.35 + (k % 3) * 0.65,
          vx: Math.cos(a) * (1.8 + Math.random() * 2.0),
          vy: Math.sin(a) * (1.8 + Math.random() * 2.0),
          vz: 1.1 + Math.random() * 0.9,
          color: k % 3 === 0 ? '#fde047' : k % 2 === 0 ? '#86efac' : '#d6d3d1',
          life: 0.30,
        });
      }
    } else if (prim.isSnipe) {
      const mzX = p.x + Math.cos(baseAngle) * 0.72;
      const mzY = p.y + Math.sin(baseAngle) * 0.72;
      this._spawnRing(mzX, mzY, 1.35, '#fde047', 0.24);
      this._spawnRing(mzX, mzY, 0.75, '#ffffff', 0.16);
      for (let k = 0; k < 12; k++) {
        const spreadA = baseAngle + (Math.random() - 0.5) * 0.65;
        this.particles.push({
          x: mzX,
          y: mzY,
          z: 2.75 + (Math.random() - 0.5) * 0.35,
          vx: Math.cos(spreadA) * (3.2 + Math.random() * 3.5),
          vy: Math.sin(spreadA) * (3.2 + Math.random() * 3.5),
          vz: (Math.random() - 0.5) * 1.0,
          color: k % 3 === 0 ? '#ffffff' : k % 2 === 0 ? '#fde047' : '#4ade80',
          life: 0.24 + Math.random() * 0.10,
        });
      }
      this.cam.shake = Math.max(this.cam.shake, 4.5);
    } else if (prim.icon === 'dagger_venom' && spread >= Math.PI * 1.9) {
      // Razor Spray 360-degree emerald blade spin burst
      this._spawnRing(p.x, p.y, 2.35, '#4ade80', 0.28);
      this._spawnRing(p.x, p.y, 1.35, '#dcfce7', 0.20);
      for (let k = 0; k < 14; k++) {
        const a = (k / 14) * Math.PI * 2;
        this.particles.push({
          x: p.x + Math.cos(a) * 0.55,
          y: p.y + Math.sin(a) * 0.55,
          z: 2.55,
          vx: Math.cos(a) * 3.8,
          vy: Math.sin(a) * 3.8,
          vz: 1.6 + Math.random() * 1.2,
          color: k % 3 === 0 ? '#ffffff' : k % 2 === 0 ? '#4ade80' : '#16a34a',
          life: 0.26 + Math.random() * 0.12,
        });
      }
    }
    const iconName = isGoldRifle ? 'bullet_gold' : (prim.icon || 'bolt');
    const launchLead = isGoldRifle
      ? 0.78
      : isArrow
        ? 0.64
        : (iconName === 'axe' || iconName === 'axe_rending' || iconName === 'dagger' || iconName === 'dagger_venom' || iconName === 'avenging_shield')
          ? 0.54
          : 0.58;
    const launchZPx = isGoldRifle
      ? 48
      : isArrow
        ? 50
        : (iconName === 'axe' || iconName === 'axe_rending' || iconName === 'dagger' || iconName === 'dagger_venom' || iconName === 'avenging_shield')
          ? 48
          : 50;
    const projSpeed = isGoldRifle
      ? Math.max(25.0, (prim.speed || 13.4) * 1.75)
      : prim.speed;
    for (let i = 0; i < count; i++) {
      const frac = count === 1 ? 0 : i / (count - 1) - 0.5;
      const a = spread >= Math.PI * 1.9 ? (i / count) * Math.PI * 2 : baseAngle + frac * spread;
      const vx = Math.cos(a) * projSpeed;
      const vy = Math.sin(a) * projSpeed;
      const markProc =
        prim.markCenter && Math.abs(frac) <= 0.26
          ? { type: 'marked', chance: 1.0, duration: 5.5, label: 'MARKED' }
          : null;
      const isBoneSpear = iconName === 'bone_spear' || iconName === 'spear_bone' || prim.spawnCorpseOnKillOrBossCrit;
      const isRazorSpray = iconName === 'dagger_venom' && spread >= Math.PI * 1.9;
      const isSmiteBolt = iconName === 'smite' || iconName === 'holy_bolt';
      const isAvengingShield = iconName === 'avenging_shield';
      const isFrostLance = Boolean(prim.pierceChilled);
      const setOnHitStatus = (isRazorSpray && smVol.razorSprayDualAilment)
        ? 'bleed'
        : (isSmiteBolt && smVol.smiteAppliesBurn)
          ? 'burn'
          : null;
      this._spawnProjectile({
        owner: 'player',
        x: p.x + Math.cos(a) * launchLead,
        y: p.y + Math.sin(a) * launchLead,
        originX: p.x,
        originY: p.y,
        zPx: launchZPx,
        vx,
        vy,
        dmg: Math.round(
          (baseAtk * prim.dmgMult +
          (eff.int || 0) * (prim.intScale || 0) +
          (eff.def || 0) * (prim.defScale || 0)) * (isBoneSpear ? (smVol.boneSpearDmgMult || 1) : 1)
        ),
        icon: iconName,
        arrowSpriteKey: arrowStyle ? arrowStyle.key : null,
        color: isGoldRifle ? '#fde047' : prim.isSnipe ? '#fde047' : (arrowStyle ? arrowStyle.color : (prim.color || '#4cc2ff')),
        trailColor: isGoldRifle ? '#f59e0b' : prim.isSnipe ? '#4ade80' : (arrowStyle ? arrowStyle.trailColor : (prim.trailColor || prim.color)),
        proc: markProc || prim.proc || null,
        pullToCaster: prim.pullToCaster || 0,
        pierce: Boolean(prim.pierce) || (isBoneSpear && (smVol.boneSpearPierceAdd || 0) > 0),
        pierceCount: (prim.pierceCount || 0) + (isBoneSpear ? (smVol.boneSpearPierceAdd || 0) : 0),
        autoDetonateOnKill: Boolean(isBoneSpear && smVol.boneSpearAutoDetonate),
        pierceChilled: Boolean(prim.pierceChilled),
        critBonus: prim.critBonus || 0,
        snipeBonus: prim.snipeBonus || 0,
        hexManaRefund: prim.hexManaRefund || 0,
        conductBonus: prim.conductBonus || 0,
        conductExtraBounce: prim.conductExtraBounce || 0,
        burnBonus: prim.burnBonus || 0,
        poisonBonus: prim.poisonBonus || 0,
        slowOnHit: (prim.slowOnHit || 0) * (isFrostLance && smVol.frostChillExtra ? 1.5 : 1),
        onHitStatus: setOnHitStatus,
        onHitStatusDuration: setOnHitStatus === 'bleed' ? 4.0 : 3.5,
        piercePoisoned: Boolean(prim.piercePoisoned),
        poisonPierceMom: prim.poisonPierceMom || 0,
        soulMark: prim.soulMark || 0,
        shredBonus: prim.shredBonus || 0,
        spawnCorpseOnKillOrBossCrit: Boolean(prim.spawnCorpseOnKillOrBossCrit),
        tauntDuration: prim.tauntDuration || 0,
        shredDuration: prim.shredDuration || 0,
        shieldOnHitPct: prim.shieldOnHitPct || 0,
        stunOrShredBonus: prim.stunOrShredBonus || 0,
        isSnipe: Boolean(prim.isSnipe),
        kb: prim.kb ?? 2.2,
        chainBounce: (prim.chainBounce || 0) + (isAvengingShield ? (smVol.avengingShieldBouncesAdd || 0) : 0),
        hitIds: new Set(),
        life: prim.life || 1.0,
      });
    }
  } else if (prim.type === 'ground_zone') {
    let zx = p.x;
    let zy = p.y;
    if (prim.targetAim) {
      const aimWorld = this._getAimWorldPoint(3.2, dir);
      const dx = aimWorld.x - p.x;
      const dy = aimWorld.y - p.y;
      const d = Math.hypot(dx, dy);
      const maxRange = prim.maxRange || 5.5;
      const tx = d > maxRange ? p.x + (dx / d) * maxRange : aimWorld.x;
      const ty = d > maxRange ? p.y + (dy / d) * maxRange : aimWorld.y;
      const safe = this._resolveObstacles(tx, ty, 0.4);
      zx = safe.x;
      zy = safe.y;
    }

    const smGz = eff.setMods || {};
    const isDotZone = Boolean(prim.poisonDuration || prim.hexDuration);
    const gzDur = prim.duration * (isDotZone ? (smGz.dotDurationMult || 1) : 1);
    const gzBaseDmg = Math.round(
      (baseAtk * (prim.dmgMult || 0.5) +
      (eff.int || 0) * (prim.intScale || 0) +
      (eff.def || 0) * (prim.defScale || 0)) * (isDotZone ? (smGz.dotDmgMult || 1) : 1)
    );
    const gzDmg = (prim.zoneType === 'consecrate' && smGz.consecrateHolyPulse)
      ? Math.max(gzBaseDmg, Math.round((eff.int || 10) * 1.2))
      : gzBaseDmg;
    this.groundZones.push({
      x: zx,
      y: zy,
      zoneType: prim.zoneType,
      radius: prim.radius,
      duration: gzDur,
      maxDuration: gzDur,
      tickRate: prim.tickRate || 0.5,
      tickTimer: 0.05,
      color: prim.color,
      dmg: gzDmg,
      kb: prim.kb || 0,
      slow: Boolean(prim.slow),
      weaken: Boolean(prim.weaken),
      armorShred: Boolean(prim.armorShred),
      rootDuration: prim.rootDuration || 0,
      bleed: Boolean(prim.bleed),
      markDuration: prim.markDuration || 0,
      markedBonus: prim.markedBonus || 0,
      hexDuration: prim.hexDuration || 0,
      hexOrChillBonus: prim.hexOrChillBonus || 0,
      spreadHex: prim.spreadHex || 0,
      snareFocusOnPetHit: prim.snareFocusOnPetHit || 0,
      singleTrigger: Boolean(prim.singleTrigger),
      detonateAtEnd: Boolean(prim.detonateAtEnd),
      healPerTickPct: prim.healPerTickPct || 0,
      healMinionsPct: prim.healMinionsPct || 0,
      burnDuration: prim.burnDuration || 0,
      poisonDuration: prim.poisonDuration || 0,
      manaOnHitInside: prim.manaOnHitInside || 0,
      stealthDodge: Boolean(prim.stealthDodge),
      stealthLinger: prim.stealthLinger || 0,
    });
    if (prim.zoneType === 'snare') {
      this._spawnRing(zx, zy, prim.radius, '#2dd4bf', 0.34);
      this._spawnRing(zx, zy, prim.radius * 0.55, '#4ade80', 0.24);
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * Math.PI * 2 + 0.45;
        this.earthSpikes.push({
          x: zx + Math.cos(a) * (prim.radius * 0.62),
          y: zy + Math.sin(a) * (prim.radius * 0.62),
          scale: 0.92,
          life: 0.68,
          maxLife: 0.68,
          spriteKey: 'briar_thorn_spire',
        });
      }
      this._spawnParticles(zx, zy, '#5eead4', 10);
    } else if (prim.zoneType === 'trap') {
      this._spawnRing(zx, zy, prim.radius, '#f97316', 0.26);
      this._spawnParticles(zx, zy, '#fbbf24', 6);
    } else if (prim.zoneType === 'barrage') {
      this._spawnRing(zx, zy, prim.radius, '#4ade80', 0.34);
      this._spawnRing(zx, zy, prim.radius * 0.42, '#fde047', 0.26);
      this.earthSpikes.push({
        x: zx,
        y: zy,
        scale: 1.05,
        life: 0.46,
        maxLife: 0.46,
        spriteKey: 'hunters_mark_sigil',
        floatCrest: true,
        glowColor: 'rgba(74, 222, 128, 0.38)',
      });
    }
    this._addFloatText(zx, zy - 0.6, prim.label || 'ZONE', prim.color);
  } else if (prim.type === 'aura_ring') {
    if (prim.vfxStyle === 'warcry') {
      this._spawnRing(p.x, p.y, prim.radius, '#f59e0b', 0.44);
      this._spawnRing(p.x, p.y, prim.radius * 0.68, '#fde047', 0.32);
      this._spawnRing(p.x, p.y, prim.radius * 0.38, '#ffffff', 0.20);
      this.earthSpikes.push({
        x: p.x,
        y: p.y,
        scale: 1.15,
        life: 0.62,
        maxLife: 0.62,
        spriteKey: 'warcry_horn_crest',
        floatCrest: true,
        glowColor: 'rgba(245, 197, 66, 0.40)',
      });
      for (let k = 0; k < 18; k++) {
        const a = (k / 18) * Math.PI * 2;
        this.particles.push({
          x: p.x + Math.cos(a) * 0.72,
          y: p.y + Math.sin(a) * 0.72,
          z: 0.25,
          vx: Math.cos(a) * 3.8,
          vy: Math.sin(a) * 3.8,
          vz: 3.4 + Math.random() * 2.2,
          color: k % 3 === 0 ? '#ffffff' : k % 2 === 0 ? '#fef08a' : '#f59e0b',
          life: 0.42 + Math.random() * 0.16,
        });
      }
      if (this.partnerUnlocked && this.partner && this.partner.reviveTimer <= 0) {
        this.earthSpikes.push({
          x: this.partner.x,
          y: this.partner.y,
          scale: 0.86,
          life: 0.50,
          maxLife: 0.50,
          spriteKey: 'warcry_horn_crest',
          floatCrest: true,
          glowColor: 'rgba(245, 197, 66, 0.34)',
        });
        this._spawnRing(this.partner.x, this.partner.y, 1.45, '#fde047', 0.30);
      }
    } else if (prim.vfxStyle === 'iron_bastion') {
      this._spawnRing(p.x, p.y, 2.7, '#3b82f6', 0.38);
      this._spawnRing(p.x, p.y, 1.75, '#93c5fd', 0.28);
      this._spawnRing(p.x, p.y, 1.1, '#ffffff', 0.20);
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * Math.PI * 2;
        this.particles.push({
          x: p.x + Math.cos(a) * 0.9,
          y: p.y + Math.sin(a) * 0.9,
          z: 0.4,
          vx: Math.cos(a) * 2.0,
          vy: Math.sin(a) * 2.0,
          vz: 2.4 + Math.random() * 1.5,
          color: k % 3 === 0 ? '#ffffff' : k % 2 === 0 ? '#93c5fd' : '#64748b',
          life: 0.38 + Math.random() * 0.14,
        });
      }
    } else if (prim.vfxStyle === 'titan_grasp') {
      this._spawnRing(p.x, p.y, prim.radius, '#f59e0b', 0.42, true);
      this._spawnRing(p.x, p.y, prim.radius * 0.65, '#fde047', 0.30, true);
      this._spawnRing(p.x, p.y, prim.radius * 0.36, '#ffffff', 0.20);
      this.earthSpikes.push({
        x: p.x,
        y: p.y,
        scale: 1.25,
        life: 0.48,
        maxLife: 0.48,
        spriteKey: 'seismic_anvil_ring',
      });
      for (let k = 0; k < 6; k++) {
        const ang = (k / 6) * Math.PI * 2 + 0.3;
        const dist = prim.radius * 0.68;
        this.earthSpikes.push({
          x: p.x + Math.cos(ang) * dist,
          y: p.y + Math.sin(ang) * dist,
          scale: 0.85,
          life: 0.46,
          maxLife: 0.46,
        });
      }
      this._spawnParticles(p.x, p.y, '#f59e0b', 18);
    } else if (prim.vfxStyle === 'bloodlust') {
      this._spawnRing(p.x, p.y, 2.8, '#e11d48', 0.40);
      this._spawnRing(p.x, p.y, 1.7, '#fb7185', 0.28);
      this._spawnRing(p.x, p.y, 1.0, '#fff1f2', 0.18);
      this.earthSpikes.push({
        x: p.x,
        y: p.y,
        scale: 1.15,
        life: 0.62,
        maxLife: 0.62,
        spriteKey: 'bloodlust_fang_crest',
        floatCrest: true,
        glowColor: 'rgba(244, 63, 94, 0.46)',
      });
      for (let k = 0; k < 20; k++) {
        const a = (k / 20) * Math.PI * 2;
        this.particles.push({
          x: p.x + Math.cos(a) * 0.65,
          y: p.y + Math.sin(a) * 0.65,
          z: 0.2,
          vx: Math.cos(a) * 2.5,
          vy: Math.sin(a) * 2.5,
          vz: 3.6 + Math.random() * 2.4,
          color: k % 4 === 0 ? '#ffffff' : k % 3 === 0 ? '#fda4af' : '#e11d48',
          life: 0.44 + Math.random() * 0.18,
        });
      }
    } else if (prim.vfxStyle === 'beast_command') {
      this._spawnRing(p.x, p.y, 3.0, '#34d399', 0.42);
      this._spawnRing(p.x, p.y, 2.0, '#fde047', 0.30);
      this._spawnRing(p.x, p.y, 1.15, '#ffffff', 0.20);
      this.earthSpikes.push({
        x: p.x,
        y: p.y,
        scale: 1.12,
        life: 0.62,
        maxLife: 0.62,
        spriteKey: 'wild_hunt_crest',
        floatCrest: true,
        glowColor: 'rgba(52, 211, 153, 0.42)',
      });
      for (let k = 0; k < 18; k++) {
        const a = (k / 18) * Math.PI * 2;
        this.particles.push({
          x: p.x + Math.cos(a) * 0.68,
          y: p.y + Math.sin(a) * 0.68,
          z: 0.35,
          vx: Math.cos(a) * 2.3,
          vy: Math.sin(a) * 2.3,
          vz: 2.9 + Math.random() * 1.7,
          color: k % 3 === 0 ? '#ffffff' : k % 2 === 0 ? '#34d399' : '#fef08a',
          life: 0.44 + Math.random() * 0.14,
        });
      }
      if (this.partnerUnlocked && this.partner && this.partner.reviveTimer <= 0) {
        this.earthSpikes.push({
          x: this.partner.x,
          y: this.partner.y,
          scale: 1.02,
          life: 0.56,
          maxLife: 0.56,
          spriteKey: 'wild_hunt_crest',
          floatCrest: true,
          glowColor: 'rgba(253, 224, 71, 0.44)',
        });
        this.tethers.push({
          x1: p.x,
          y1: p.y,
          x2: this.partner.x,
          y2: this.partner.y,
          color: '#34d399',
          tetherStyle: 'soul_siphon',
          life: 0.46,
          maxLife: 0.46,
        });
      }
    } else if (prim.vfxStyle === 'hunting_pace') {
      this._spawnRing(p.x, p.y, 2.55, '#4ade80', 0.36);
      this._spawnRing(p.x, p.y, 1.55, '#fde047', 0.26);
      this._spawnRing(p.x, p.y, 0.95, '#ffffff', 0.18);
      this.earthSpikes.push({
        x: p.x,
        y: p.y,
        scale: 1.04,
        life: 0.54,
        maxLife: 0.54,
        spriteKey: 'wild_hunt_crest',
        floatCrest: true,
        glowColor: 'rgba(74, 222, 128, 0.40)',
      });
      for (let k = 0; k < 18; k++) {
        const a = (k / 18) * Math.PI * 2;
        this.particles.push({
          x: p.x + Math.cos(a) * 0.72,
          y: p.y + Math.sin(a) * 0.72,
          z: 0.4 + Math.random() * 0.4,
          vx: Math.cos(a) * 3.4,
          vy: Math.sin(a) * 3.4,
          vz: 1.8 + Math.random() * 1.2,
          color: k % 4 === 0 ? '#ffffff' : k % 3 === 0 ? '#fef08a' : '#4ade80',
          life: 0.36 + Math.random() * 0.14,
        });
      }
    } else if (prim.vfxStyle === 'familiars_pact') {
      this._spawnRing(p.x, p.y, 2.8, '#c084fc', 0.42);
      this._spawnRing(p.x, p.y, 1.85, '#e879f9', 0.30);
      this._spawnRing(p.x, p.y, 1.15, '#ffffff', 0.20);
      this.earthSpikes.push({
        x: p.x,
        y: p.y,
        scale: 1.12,
        life: 0.62,
        maxLife: 0.62,
        spriteKey: 'occult_cat_crest',
        floatCrest: true,
        glowColor: 'rgba(192, 132, 252, 0.42)',
      });
      for (let k = 0; k < 18; k++) {
        const a = (k / 18) * Math.PI * 2;
        this.particles.push({
          x: p.x + Math.cos(a) * 0.72,
          y: p.y + Math.sin(a) * 0.72,
          z: 0.35,
          vx: Math.cos(a) * 2.4,
          vy: Math.sin(a) * 2.4,
          vz: 2.8 + Math.random() * 1.6,
          color: k % 3 === 0 ? '#ffffff' : k % 2 === 0 ? '#e879f9' : '#a855f7',
          life: 0.42 + Math.random() * 0.16,
        });
      }
      if (this.partnerUnlocked && this.partner && this.partner.reviveTimer <= 0) {
        this.tethers.push({
          x1: p.x,
          y1: p.y,
          x2: this.partner.x,
          y2: this.partner.y,
          color: '#e879f9',
          style: 'arcane_pact',
          life: 0.48,
          maxLife: 0.48,
        });
        this.earthSpikes.push({
          x: this.partner.x,
          y: this.partner.y,
          scale: 0.94,
          life: 0.54,
          maxLife: 0.54,
          spriteKey: 'occult_cat_crest',
          floatCrest: true,
          glowColor: 'rgba(232, 121, 249, 0.40)',
        });
        this._spawnRing(this.partner.x, this.partner.y, 1.5, '#e879f9', 0.32);
      }
    } else if (prim.vfxStyle === 'ice_burst') {
      this._spawnRing(p.x, p.y, prim.radius, '#38bdf8', 0.44);
      this._spawnRing(p.x, p.y, prim.radius * 0.68, '#67e8f9', 0.34);
      this._spawnRing(p.x, p.y, prim.radius * 0.42, '#ffffff', 0.24);
      for (let k = 0; k < 8; k++) {
        const ang = (k / 8) * Math.PI * 2 + 0.2;
        const dist = prim.radius * (0.58 + (k % 2) * 0.26);
        this.earthSpikes.push({
          x: p.x + Math.cos(ang) * dist,
          y: p.y + Math.sin(ang) * dist,
          scale: k % 2 === 0 ? 1.18 : 0.88,
          life: 0.60,
          maxLife: 0.60,
          spriteKey: 'ice_spike',
        });
      }
      for (let k = 0; k < 20; k++) {
        const a = (k / 20) * Math.PI * 2;
        const spd = 2.6 + Math.random() * 3.4;
        this.particles.push({
          x: p.x + Math.cos(a) * 0.6,
          y: p.y + Math.sin(a) * 0.6,
          z: 0.3 + Math.random() * 0.35,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          vz: 2.2 + Math.random() * 1.8,
          color: k % 3 === 0 ? '#ffffff' : k % 2 === 0 ? '#a5f3fc' : '#38bdf8',
          life: 0.34 + Math.random() * 0.16,
        });
      }
    } else if (prim.vfxStyle === 'divine_blessing') {
      this.lightnings.push({
        x1: p.x,
        y1: p.y,
        x2: p.x,
        y2: p.y,
        skyBeam: true,
        color: '#fef08a',
        width: 18,
        life: 0.38,
        maxLife: 0.38,
      });
      this.earthSpikes.push({
        x: p.x,
        y: p.y,
        scale: 1.18,
        life: 0.62,
        maxLife: 0.62,
        spriteKey: 'sanctum_halo_crest',
        floatCrest: true,
        glowColor: 'rgba(186, 230, 253, 0.38)',
      });
      this._spawnRing(p.x, p.y, 2.7, '#fef08a', 0.40);
      this._spawnRing(p.x, p.y, 1.55, '#bae6fd', 0.28);
      for (let k = 0; k < 18; k++) {
        const a = (k / 18) * Math.PI * 2;
        this.particles.push({
          x: p.x + Math.cos(a) * 0.65,
          y: p.y + Math.sin(a) * 0.65,
          z: 0.35,
          vx: Math.cos(a) * 1.9,
          vy: Math.sin(a) * 1.9,
          vz: 3.0 + Math.random() * 1.8,
          color: k % 4 === 0 ? '#ffffff' : k % 3 === 0 ? '#bae6fd' : k % 2 === 0 ? '#fef08a' : '#f59e0b',
          life: 0.44 + Math.random() * 0.16,
        });
      }
      if (this.partnerUnlocked && this.partner && this.partner.reviveTimer <= 0) {
        this.tethers.push({
          x1: p.x,
          y1: p.y,
          x2: this.partner.x,
          y2: this.partner.y,
          color: '#fef08a',
          style: 'holy_ricochet',
          life: 0.48,
          maxLife: 0.48,
        });
        this.earthSpikes.push({
          x: this.partner.x,
          y: this.partner.y,
          scale: 0.92,
          life: 0.54,
          maxLife: 0.54,
          spriteKey: 'sanctum_halo_crest',
          floatCrest: true,
          glowColor: 'rgba(254, 240, 138, 0.36)',
        });
        this._spawnRing(this.partner.x, this.partner.y, 1.45, '#fef08a', 0.32);
      }
    } else if (prim.vfxStyle === 'sanctuary_aegis') {
      this._spawnRing(p.x, p.y, prim.radius, '#fef08a', 0.44);
      this._spawnRing(p.x, p.y, prim.radius * 0.68, '#bae6fd', 0.34);
      this._spawnRing(p.x, p.y, prim.radius * 0.42, '#ffffff', 0.24);
      // 4 cardinal cathedral flare pillars erupting around the Sanctuary Aegis blast
      for (let k = 0; k < 4; k++) {
        const ang = (k / 4) * Math.PI * 2 + Math.PI * 0.25;
        const dist = Math.min(2.05, prim.radius * 0.56);
        this.earthSpikes.push({
          x: p.x + Math.cos(ang) * dist,
          y: p.y + Math.sin(ang) * dist,
          scale: 0.88,
          life: 0.44,
          maxLife: 0.44,
          spriteKey: 'celestial_flare_pillar',
        });
      }
      for (let k = 0; k < 22; k++) {
        const a = (k / 22) * Math.PI * 2;
        this.particles.push({
          x: p.x + Math.cos(a) * 0.75,
          y: p.y + Math.sin(a) * 0.75,
          z: 0.4,
          vx: Math.cos(a) * 4.1,
          vy: Math.sin(a) * 4.1,
          vz: 2.4 + Math.random() * 1.5,
          color: k % 4 === 0 ? '#ffffff' : k % 3 === 0 ? '#bae6fd' : k % 2 === 0 ? '#fef08a' : '#f59e0b',
          life: 0.38 + Math.random() * 0.16,
        });
      }
      if (this.partnerUnlocked && this.partner && this.partner.reviveTimer <= 0) {
        this.tethers.push({
          x1: p.x,
          y1: p.y,
          x2: this.partner.x,
          y2: this.partner.y,
          color: '#fef08a',
          style: 'holy_ricochet',
          life: 0.44,
          maxLife: 0.44,
        });
        this._spawnRing(this.partner.x, this.partner.y, 1.35, '#bae6fd', 0.28);
      }
    } else if (prim.vfxStyle === 'oath_of_light') {
      this.lightnings.push({
        x1: p.x,
        y1: p.y,
        x2: p.x,
        y2: p.y,
        skyBeam: true,
        color: '#fde047',
        width: 18,
        life: 0.38,
        maxLife: 0.38,
      });
      this.earthSpikes.push({
        x: p.x,
        y: p.y,
        scale: 1.45,
        spriteKey: 'radiant_wing_crest',
        floatCrest: true,
        glowColor: 'rgba(253, 224, 71, 0.28)',
        life: 0.72,
        maxLife: 0.72,
      });
      this._spawnRing(p.x, p.y, prim.radius, '#fbbf24', 0.42);
      this._spawnRing(p.x, p.y, 1.85, '#fef9c3', 0.28);
      for (let k = 0; k < 18; k++) {
        const a = (k / 18) * Math.PI * 2;
        this.particles.push({
          x: p.x + Math.cos(a) * 0.7,
          y: p.y + Math.sin(a) * 0.7,
          z: 0.35,
          vx: Math.cos(a) * 2.5,
          vy: Math.sin(a) * 2.5,
          vz: 2.6 + Math.random() * 1.4,
          color: k % 3 === 0 ? '#ffffff' : k % 2 === 0 ? '#fde047' : '#f59e0b',
          life: 0.42 + Math.random() * 0.14,
        });
      }
    } else if (prim.vfxStyle === 'bastion_of_justice') {
      this._spawnRing(p.x, p.y, prim.radius, '#fbbf24', 0.48);
      this._spawnRing(p.x, p.y, prim.radius * 0.58, '#ffffff', 0.32);
      this.earthSpikes.push({
        x: p.x,
        y: p.y,
        scale: 1.55,
        spriteKey: 'radiant_wing_crest',
        floatCrest: true,
        glowColor: 'rgba(251, 191, 36, 0.30)',
        life: 0.78,
        maxLife: 0.78,
      });
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
        this.earthSpikes.push({
          x: p.x + Math.cos(a) * 1.55,
          y: p.y + Math.sin(a) * 1.55,
          scale: 1.05,
          spriteKey: 'bastion_pillar_ward',
          life: 0.62,
          maxLife: 0.62,
        });
      }
      for (let k = 0; k < 22; k++) {
        const a = (k / 22) * Math.PI * 2;
        this.particles.push({
          x: p.x + Math.cos(a) * 0.85,
          y: p.y + Math.sin(a) * 0.85,
          z: 0.4,
          vx: Math.cos(a) * 3.8,
          vy: Math.sin(a) * 3.8,
          vz: 2.4 + Math.random() * 1.4,
          color: k % 3 === 0 ? '#ffffff' : k % 2 === 0 ? '#fde047' : '#d97706',
          life: 0.42 + Math.random() * 0.16,
        });
      }
    } else {
      this._spawnRing(p.x, p.y, prim.radius, prim.color, 0.45);
    }
    if (prim.shake) this.cam.shake = Math.max(this.cam.shake, prim.shake);

    if (prim.bonusManaPerEnemy > 0 && p.resourceState) {
      let nearbyCount = 0;
      for (const e of this.enemies) {
        if (Math.hypot(e.x - p.x, e.y - p.y) <= (prim.radius || 4.0) + 1.5) {
          nearbyCount++;
        }
      }
      const bonusMp = Math.min(6, nearbyCount) * prim.bonusManaPerEnemy;
      if (bonusMp > 0) {
        const gained = applySkillResource(p.resourceState, { manaGain: bonusMp }).gained;
        if (gained > 0) {
          this._syncPlayerResourceFields();
          this._addFloatText(p.x, p.y - 1.15, `+${Math.round(gained)} BONUS MP`, '#fde047');
        }
      }
    }

    // Taunt nearby enemies onto the Warrior (e.g. Rallying Roar)
    if (prim.tauntRadius) {
      const tauntDur = prim.tauntDuration || 4.0;
      for (const e of this.enemies) {
        const dist = Math.hypot(e.x - p.x, e.y - p.y);
        if (dist <= prim.tauntRadius + getEnemyHitRadius(e)) {
          e.tauntTarget = 'player';
          applyStatus(e, 'taunt', tauntDur);
          this._addFloatText(e.x, e.y - 0.9, 'TAUNTED', '#f5c542');
        }
      }
    }

    if (prim.bubbleDuration) {
      applyStatus(p, 'immunityBubble', prim.bubbleDuration);
      this._addFloatText(p.x, p.y - 1.0, prim.label || 'IMMUNITY!', '#fef08a');
    }

    let commandedPartner = false;
    if (prim.buffType) {
      p.activeBuffs[prim.buffType] = prim.duration;
      if (prim.healPct) {
        const heal = Math.round(p.maxHp * prim.healPct);
        p.hp = Math.min(p.maxHp, p.hp + heal);
        p.shield = Math.max(p.shield, Math.round(p.maxHp * (prim.shieldPct || 0.25)));
        this._addFloatText(p.x, p.y - 0.85, `+${heal} HP + SHIELD`, prim.color);
      } else if (prim.shieldPct) {
        const shieldAmt = Math.round(p.maxHp * prim.shieldPct);
        p.shield = Math.max(p.shield, shieldAmt);
        this._addFloatText(p.x, p.y - 0.85, prim.label || `+${shieldAmt} SHIELD`, prim.color);
      } else {
        this._addFloatText(p.x, p.y - 0.85, prim.label, prim.color);
      }

      if (prim.applyToPartner && this.partnerUnlocked && this.partner && this.partner.reviveTimer <= 0) {
        if (
          prim.buffType === 'beastCommand' ||
          prim.buffType === 'rally' ||
          prim.buffType === 'pace' ||
          prim.buffType === 'divineBlessing'
        ) {
          this._syncPartnerStats(false);
        }
        this._spawnRing(this.partner.x, this.partner.y, 1.5, prim.color, 0.4);
        if (prim.commandPetSignature) {
          commandedPartner = true;
          const aimWorld = this._getAimWorldPoint(3.5, dir);
          const cmdTarget =
            this.getLockedTarget() ||
            this._findNearestEnemy(aimWorld.x, aimWorld.y, 4.8) ||
            this._findNearestEnemy(p.x, p.y, 10.5);
          this.partner.forceSignature = true;
          this.partner.signatureCd = 0;
          if (cmdTarget) {
            this.partner.commandTarget = cmdTarget;
          }
        }
        if (prim.healPct) {
          const pHeal = Math.round(this.partner.maxHp * prim.healPct);
          this.partner.hp = Math.min(this.partner.maxHp, this.partner.hp + pHeal);
          this.partner.shield = Math.max(
            this.partner.shield,
            Math.round(this.partner.maxHp * (prim.shieldPct || 0.16))
          );
          this._addFloatText(
            this.partner.x,
            this.partner.y - 0.7,
            prim.commandPetSignature ? 'ATTACK!' : (prim.buffType === 'beastCommand' ? `+${pHeal} HP / EMPOWER` : prim.label),
            prim.commandPetSignature ? '#fef08a' : prim.color
          );
        } else if (prim.shieldPct) {
          const pShield = Math.round(this.partner.maxHp * (prim.shieldPct * 0.7));
          this.partner.shield = Math.max(this.partner.shield || 0, pShield);
          this._addFloatText(this.partner.x, this.partner.y - 0.7, `+${pShield} SHIELD`, prim.color);
        } else {
          this._addFloatText(this.partner.x, this.partner.y - 0.7, prim.label, prim.color);
        }
      }
    }

    if (prim.commandPetSignature && !commandedPartner && this.partnerUnlocked && this.partner && this.partner.reviveTimer <= 0) {
      const aimWorld = this._getAimWorldPoint(3.5, dir);
      const cmdTarget =
        this.getLockedTarget() ||
        this._findNearestEnemy(aimWorld.x, aimWorld.y, 5.2) ||
        this._findNearestEnemy(p.x, p.y, 10.5);
      this.partner.forceSignature = true;
      this.partner.signatureCd = 0;
      if (cmdTarget) {
        this.partner.commandTarget = cmdTarget;
      }
      this._spawnRing(this.partner.x, this.partner.y, 1.5, prim.color || '#fef08a', 0.36);
    }

    if (prim.orbitType) {
      if (prim.shieldPct && !prim.buffType) {
        const shieldAmt = Math.round(p.maxHp * prim.shieldPct);
        p.shield = Math.max(p.shield || 0, shieldAmt);
        this._spawnParticles(p.x, p.y, '#5eead4', 10);
      }
      const smOrb = eff.setMods || {};
      const isPillars = prim.orbitType === 'holy_pillars';
      const isHammers = prim.orbitType === 'blessed_hammers';
      p.orbitBuff = {
        type: prim.orbitType,
        count: (prim.orbitCount || 3) + (isPillars ? (smOrb.holyPillarsExtra || 0) : 0),
        radius: prim.radius,
        duration: prim.duration,
        maxDuration: prim.duration,
        dmg: Math.round(
          (baseAtk * (prim.dmgMult || 0.75) +
          (eff.int || 0) * (prim.intScale || 0) +
          (eff.def || 0) * (prim.defScale || 0)) * (isHammers ? (smOrb.hammersDmgMult || 1) : 1)
        ),
        speedMult: isHammers ? (smOrb.hammersSpeedMult || 1) : 1,
        burnDuration: prim.orbitBurn || 0,
        burnBonus: prim.orbitBurnBonus || 0,
        healVsShredPct: prim.orbitHealVsShredPct || 0,
        kb: prim.kb || 2.5,
        color: prim.color,
        hitTick: 0,
      };
      const orbitLabel = prim.shieldPct && !prim.buffType
        ? `${prim.label} (+${Math.round(p.maxHp * prim.shieldPct)} SHD)`
        : prim.label;
      this._addFloatText(p.x, p.y - 0.85, orbitLabel, prim.color);
    }

    if (prim.dmgMult && !prim.orbitType) {
      this._spawnParticles(p.x, p.y, prim.color, 14);
      const ringDmg = Math.round(
        baseAtk * prim.dmgMult +
        (eff.int || 0) * (prim.intScale || 0) +
        (eff.def || 0) * (prim.defScale || 0)
      );
      if (prim.proc?.type === 'chill') {
        // Ice Burst: radial jagged cyan icicle shard sprites
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * Math.PI * 2;
          this._spawnProjectile({
            owner: 'player',
            x: p.x + Math.cos(a) * 0.50,
            y: p.y + Math.sin(a) * 0.50,
            originX: p.x,
            originY: p.y,
            zPx: 46,
            vx: Math.cos(a) * 9.6,
            vy: Math.sin(a) * 9.6,
            dmg: Math.round(baseAtk * 0.45 + (eff.int || 0) * (prim.intScale || 0) * 0.3),
            icon: 'icicle',
            color: '#6ce3ff',
            trailColor: '#cffafe',
            proc: prim.proc,
            life: 0.40,
          });
        }
      }
      for (let i = this.enemies.length - 1; i >= 0; i--) {
        const e = this.enemies[i];
        if (!e || e.hp <= 0) continue;
        const dx = e.x - p.x;
        const dy = e.y - p.y;
        const dist = Math.hypot(dx, dy) || 0.01;
        if (dist <= prim.radius + getEnemyHitRadius(e)) {
          const wasPreppedForFreeze =
            prim.freezeIfChilledOrHexed > 0 &&
            ((e.chillTimer || 0) > 0 || (e.hexedTimer || 0) > 0);
          this._dealDamageToEnemy(
            e,
            ringDmg,
            eff.crit,
            prim.proc ? [prim.proc] : p.procs,
            dx / dist,
            dy / dist,
            prim.kb ?? 4.0,
            true
          );
          if (wasPreppedForFreeze && e.hp > 0) {
            const stunRes = applyStunWithDR(e, prim.freezeIfChilledOrHexed, this.time);
            if (stunRes.applied) {
              this._addFloatText(e.x, e.y - 1.15, 'FROZEN!', '#cffafe');
              this._spawnRing(e.x, e.y, 1.15, '#a5f3fc', 0.30);
              this.earthSpikes.push({
                x: e.x,
                y: e.y,
                scale: 0.96,
                life: 0.38,
                maxLife: 0.38,
                spriteKey: 'frost_crystal_crown',
                floatCrest: true,
                glowColor: 'rgba(103, 232, 249, 0.46)',
              });
              this._spawnParticles(e.x, e.y, '#a5f3fc', 10);
            }
          }
          if (prim.pullStrength && e.hp > 0 && dist > 1.05) {
            const pullStep = Math.min(prim.pullStrength, Math.max(0, dist - 1.05));
            const pulled = this._resolveObstacles(
              e.x - (dx / dist) * pullStep,
              e.y - (dy / dist) * pullStep,
              0.35
            );
            this.tethers.push({
              x1: p.x,
              y1: p.y,
              x2: e.x,
              y2: e.y,
              color: prim.color || '#f59e0b',
              life: 0.22,
              maxLife: 0.22,
            });
            e.x = pulled.x;
            e.y = pulled.y;
          }
        }
      }
      this._damageObstaclesInRadius(p.x, p.y, prim.radius + 0.45, Math.round(baseAtk * prim.dmgMult));
    }
  } else if (prim.type === 'direct_heal') {
    const smHeal = eff.setMods || {};
    const { heal: rawHeal, isCrit } = computeDirectHeal({
      baseHeal: prim.baseHeal ?? 24,
      int: eff.int ?? 0,
      healScale: prim.intScale ?? 1.6,
      critChance: eff.crit ?? p.crit ?? 0,
      critDmg: eff.critDmg ?? p.critDmg ?? 1.7,
      isCritRoll: Math.random(),
    });
    const heal = Math.round(rawHeal * (smHeal.healMult || 1));
    const canOverheal = Boolean(prim.overhealToShield || (smHeal.overhealShieldCapPct || 0) > 0);
    const overheal = canOverheal ? Math.max(0, p.hp + heal - p.maxHp) : 0;
    p.hp = Math.min(p.maxHp, p.hp + heal);
    if (overheal > 0) {
      const capPct = Math.max(0.45 * (prim.overhealToShield ? 1 : 0), smHeal.overhealShieldCapPct || 0);
      const shieldCap = Math.round(p.maxHp * capPct);
      p.shield = Math.min(shieldCap, (p.shield || 0) + overheal);
    }
    this.lightnings.push({
      x1: p.x,
      y1: p.y,
      x2: p.x,
      y2: p.y,
      skyBeam: true,
      color: '#fef08a',
      width: 12,
      life: 0.28,
      maxLife: 0.28,
    });
    this.earthSpikes.push({
      x: p.x,
      y: p.y,
      scale: 1.05,
      life: 0.54,
      maxLife: 0.54,
      spriteKey: 'mend_cross_mote',
      floatCrest: true,
      glowColor: overheal > 0 ? 'rgba(134, 239, 172, 0.44)' : 'rgba(254, 240, 138, 0.38)',
    });
    this._spawnRing(p.x, p.y, prim.pulseRadius || prim.radius || 3.2, prim.color || '#fde047', 0.42);
    this._spawnRing(p.x, p.y, (prim.pulseRadius || prim.radius || 3.2) * 0.52, overheal > 0 ? '#86efac' : '#ffffff', 0.28);
    const mendParticles = overheal > 0 ? 16 : 12;
    for (let k = 0; k < mendParticles; k++) {
      const a = (k / mendParticles) * Math.PI * 2;
      this.particles.push({
        x: p.x + Math.cos(a) * 0.58,
        y: p.y + Math.sin(a) * 0.58,
        z: 0.3,
        vx: Math.cos(a) * 1.55,
        vy: Math.sin(a) * 1.55,
        vz: 2.8 + Math.random() * 1.6,
        color: k % 3 === 0 ? '#ffffff' : k % 2 === 0 ? '#86efac' : '#fde047',
        life: 0.38 + Math.random() * 0.16,
      });
    }
    const healLabel =
      overheal > 0
        ? `+${heal} HP (+${overheal} SHD)${isCrit ? '!' : ''}`
        : `+${heal} HP${isCrit ? '!' : ''}`;
    this._addFloatText(p.x, p.y - 0.85, healLabel, prim.color || '#fde047');

    if (prim.applyToPartner && this.partnerUnlocked && this.partner && this.partner.reviveTimer <= 0) {
      const pOver = prim.overhealToShield ? Math.max(0, this.partner.hp + heal - this.partner.maxHp) : 0;
      this.partner.hp = Math.min(this.partner.maxHp, this.partner.hp + heal);
      if (pOver > 0) {
        this.partner.shield = Math.min(Math.round(this.partner.maxHp * 0.4), (this.partner.shield || 0) + pOver);
      }
      this.tethers.push({
        x1: p.x,
        y1: p.y,
        x2: this.partner.x,
        y2: this.partner.y,
        color: '#fef08a',
        style: 'holy_ricochet',
        life: 0.42,
        maxLife: 0.42,
      });
      this.earthSpikes.push({
        x: this.partner.x,
        y: this.partner.y,
        scale: 0.85,
        life: 0.48,
        maxLife: 0.48,
        spriteKey: 'mend_cross_mote',
        floatCrest: true,
        glowColor: 'rgba(134, 239, 172, 0.38)',
      });
      this._spawnRing(this.partner.x, this.partner.y, 1.55, prim.color || '#fde047', 0.4);
      this._addFloatText(this.partner.x, this.partner.y - 0.7, `+${heal} HP${isCrit ? '!' : ''}`, prim.color || '#fde047');
    }

    if (prim.pulseRadius && prim.pulseDmgMult) {
      const pulseDmg = Math.round(baseAtk * prim.pulseDmgMult + (eff.int || 0) * (prim.pulseIntScale || 0));
      for (let i = this.enemies.length - 1; i >= 0; i--) {
        const e = this.enemies[i];
        if (!e || e.hp <= 0) continue;
        const dx = e.x - p.x;
        const dy = e.y - p.y;
        const dist = Math.hypot(dx, dy) || 0.01;
        if (dist <= prim.pulseRadius + getEnemyHitRadius(e)) {
          this._dealDamageToEnemy(e, pulseDmg, eff.crit, p.procs, dx / dist, dy / dist, prim.pulseKb ?? 4.2, true);
        }
      }
      this._damageObstaclesInRadius(p.x, p.y, prim.pulseRadius + 0.3, pulseDmg);
    }
  } else if (prim.type === 'single_target_buff') {
    let target = p;
    if (this.partnerUnlocked && this.partner && this.partner.reviveTimer <= 0) {
      const aimWorld = this._getAimWorldPoint(3.2, dir);
      const distToPartner = Math.hypot(aimWorld.x - this.partner.x, aimWorld.y - this.partner.y);
      const distToPlayer = Math.hypot(aimWorld.x - p.x, aimWorld.y - p.y);
      if (distToPartner <= 1.8 && distToPartner < distToPlayer) {
        target = this.partner;
      }
    }
    applyStatus(target, prim.buffType || 'divineBlessing', prim.duration ?? 8.0);
    this._spawnRing(target.x, target.y, prim.radius || 2.2, prim.color || '#f5c542', 0.45);
    this._addFloatText(target.x, target.y - 0.85, prim.label || '+10% ALL STATS', prim.color || '#f5c542');
  } else if (prim.type === 'summon_or_detonate') {
    if (prim.mode === 'summon_skeleton') {
      const aimWorld = this._getAimWorldPoint(2.6, dir);
      const corpse =
        this._findNearestCorpse(aimWorld.x, aimWorld.y, Math.min(prim.range || 7.5, 4.5)) ||
        this._findNearestCorpse(p.x, p.y, prim.range || 7.5);
      const maxRegular = prim.maxMinions || 5;

      if (corpse) {
        const cx = corpse.x;
        const cy = corpse.y;
        this.corpses.splice(this.corpses.indexOf(corpse), 1);

        const count = prim.raiseCountWithCorpse || 2;
        const roles = count >= 2 ? ['vanguard', 'archer'] : ['vanguard'];
        for (let rIdx = 0; rIdx < roles.length; rIdx++) {
          const ang = rIdx === 0 ? 0 : Math.PI;
          const ox = count >= 2 ? Math.cos(ang) * 0.55 : 0;
          const oy = count >= 2 ? Math.sin(ang) * 0.55 : 0;
          const sk = this._spawnSkeletonMinion(cx + ox, cy + oy, roles[rIdx], eff, { maxMinions: maxRegular });
          this._spawnRing(sk.x, sk.y, 1.35, prim.color || '#2dd4bf', 0.36);
          this._spawnRing(sk.x, sk.y, 0.72, '#e2e8f0', 0.24);
          this._spawnParticles(sk.x, sk.y, rIdx === 0 ? '#e2e8f0' : '#5eead4', 10);
          this.earthSpikes.push({
            x: sk.x + (rIdx === 0 ? -0.22 : 0.22),
            y: sk.y + 0.14,
            scale: 0.92,
            spriteKey: 'bone_grave_spike',
            life: 0.44,
            maxLife: 0.44,
          });
          this.tethers.push({ x1: p.x, y1: p.y, x2: sk.x, y2: sk.y, color: '#2dd4bf', style: 'soul_siphon', life: 0.38, maxLife: 0.38 });
        }
        this._addFloatText(cx, cy - 0.8, count >= 2 ? 'LEGION RAISED!' : 'SKELETON RAISED', '#5eead4');
      } else if (prim.allowGraveFallback) {
        const tx = p.x + dir.x * 2.2;
        const ty = p.y + dir.y * 2.2;
        const sk = this._spawnSkeletonMinion(tx, ty, 'vanguard', eff, { maxMinions: maxRegular });
        this._spawnRing(sk.x, sk.y, 1.4, '#2dd4bf', 0.38);
        this._spawnRing(sk.x, sk.y, 0.75, '#e2e8f0', 0.24);
        this._spawnParticles(sk.x, sk.y, '#94a3b8', 12);
        this._spawnParticles(sk.x, sk.y, '#2dd4bf', 8);
        this.earthSpikes.push({
          x: sk.x,
          y: sk.y + 0.16,
          scale: 1.0,
          spriteKey: 'bone_grave_spike',
          life: 0.46,
          maxLife: 0.46,
        });
        this.tethers.push({ x1: p.x, y1: p.y, x2: sk.x, y2: sk.y, color: '#2dd4bf', style: 'soul_siphon', life: 0.38, maxLife: 0.38 });
        this._addFloatText(sk.x, sk.y - 0.8, 'GRAVE RISEN!', '#2dd4bf');
      } else {
        return;
      }
    } else if (prim.mode === 'summon_colossus') {
      const aimWorld = this._getAimWorldPoint(3.0, dir);
      const corpse =
        this._findNearestCorpse(aimWorld.x, aimWorld.y, Math.min(prim.range || 6.5, 4.5)) ||
        this._findNearestCorpse(p.x, p.y, prim.range || 6.5);
      let sx = p.x + dir.x * 2.4;
      let sy = p.y + dir.y * 2.4;
      let empowered = false;
      if (corpse) {
        sx = corpse.x;
        sy = corpse.y;
        this.corpses.splice(this.corpses.indexOf(corpse), 1);
        empowered = true;
      } else {
        const dx = aimWorld.x - p.x;
        const dy = aimWorld.y - p.y;
        const dist = Math.hypot(dx, dy);
        const cap = Math.min(dist, prim.range || 6.5);
        if (dist > 0.2) {
          sx = p.x + (dx / dist) * cap;
          sy = p.y + (dy / dist) * cap;
        }
      }
      const col = this._spawnSkeletonMinion(sx, sy, 'colossus', eff, {
        duration: prim.duration || 22,
        empowered,
      });
      this._spawnRing(col.x, col.y, empowered ? 3.2 : 2.4, '#2dd4bf', 0.48);
      this._spawnRing(col.x, col.y, 1.5, '#e2e8f0', 0.30);
      this._spawnParticles(col.x, col.y, '#5eead4', 20);
      this._spawnParticles(col.x, col.y, '#e2e8f0', 14);
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
        const rSp = empowered ? 1.15 : 0.9;
        this.earthSpikes.push({
          x: col.x + Math.cos(a) * rSp,
          y: col.y + Math.sin(a) * rSp,
          scale: empowered ? 1.25 : 1.05,
          spriteKey: 'bone_grave_spike',
          life: 0.62,
          maxLife: 0.62,
        });
      }
      this.tethers.push({ x1: p.x, y1: p.y, x2: col.x, y2: col.y, color: '#5eead4', style: 'soul_siphon', life: 0.48, maxLife: 0.48 });
      this.cam.shake = Math.max(this.cam.shake, empowered ? 6.5 : 4.5);

      // Landing shockwave taunts & damages nearby foes (stronger if corpse-empowered)
      const slamR = empowered ? 3.2 : 2.3;
      const slamDmg = Math.round((baseAtk * (empowered ? 1.35 : 0.75)) + (eff.int || 0) * (empowered ? 0.85 : 0.45));
      for (let i = this.enemies.length - 1; i >= 0; i--) {
        const e = this.enemies[i];
        if (!e || e.hp <= 0) continue;
        const dx = e.x - col.x;
        const dy = e.y - col.y;
        const d = Math.hypot(dx, dy) || 0.01;
        if (d <= slamR + getEnemyHitRadius(e)) {
          this._dealDamageToEnemy(e, slamDmg, eff.crit, [], dx / d, dy / d, 3.2, true);
          if (e.hp > 0) {
            e.tauntTarget = 'minion';
            applyStatus(e, 'taunt', 4.0);
            applyStatus(e, 'shred', 4.5);
          }
        }
      }
      this._addFloatText(col.x, col.y - 1.15, empowered ? 'EMPOWERED COLOSSUS!' : 'BONE COLOSSUS!', '#5eead4');
    } else if (prim.mode === 'marrow_detonate') {
      const aimWorld = this._getAimWorldPoint(3.8, dir);
      const maxRange = prim.range || 8.8;
      let corpse = null;
      let bestAimD = Infinity;
      for (const c of this.corpses) {
        if (Math.hypot(c.x - p.x, c.y - p.y) > maxRange) continue;
        const ad = Math.hypot(c.x - aimWorld.x, c.y - aimWorld.y);
        if (ad < bestAimD) {
          bestAimD = ad;
          corpse = c;
        }
      }
      if (!corpse) corpse = this._findNearestCorpse(p.x, p.y, maxRange);

      let minion = null;
      if (!corpse) {
        // Prefer sacrificing a regular skeleton before the Bone Colossus
        let bestM = Infinity;
        for (const m of this.minions) {
          if (Math.hypot(m.x - p.x, m.y - p.y) > maxRange) continue;
          const score = Math.hypot(m.x - aimWorld.x, m.y - aimWorld.y) + (m.isColossus ? 100 : 0);
          if (score < bestM) {
            bestM = score;
            minion = m;
          }
        }
      }
      const target = corpse || minion;
      if (!target) return;

      const tx = target.x;
      const ty = target.y;
      if (corpse) this.corpses.splice(this.corpses.indexOf(corpse), 1);
      else if (minion) this.minions.splice(this.minions.indexOf(minion), 1);

      const blastDmg = Math.round(baseAtk * (prim.dmgMult || 2.65) + (eff.int || 0) * (prim.intScale || 1.45));
      this.tethers.push({ x1: p.x, y1: p.y, x2: tx, y2: ty, color: '#ef4444', style: 'blood_chain', life: 0.32, maxLife: 0.32 });
      this._triggerExplosion(tx, ty, prim.radius, blastDmg, prim.kb, '#dc2626', prim.shake, {
        shredBonus: prim.shredBonus || 0,
      });
      this._spawnParticles(tx, ty, '#e2e8f0', 12);
      for (let k = 0; k < 3; k++) {
        const a = (k / 3) * Math.PI * 2 + 0.35;
        this.earthSpikes.push({
          x: tx + Math.cos(a) * 0.72,
          y: ty + Math.sin(a) * 0.72,
          scale: k === 0 ? 1.15 : 0.92,
          spriteKey: 'marrow_spike',
          life: 0.52,
          maxLife: 0.52,
        });
      }
      this._addFloatText(tx, ty - 0.95, 'MARROW DETONATION!', '#f87171');

      // Chain-detonate 1 nearby corpse for 75% blast damage
      let chainsLeft = prim.chainCorpseCount || 0;
      let lastX = tx;
      let lastY = ty;
      while (chainsLeft > 0) {
        const chainCorpse = this._findNearestCorpse(lastX, lastY, 4.6);
        if (!chainCorpse) break;
        const cx = chainCorpse.x;
        const cy = chainCorpse.y;
        this.corpses.splice(this.corpses.indexOf(chainCorpse), 1);
        this.tethers.push({ x1: lastX, y1: lastY, x2: cx, y2: cy, color: '#f87171', style: 'blood_chain', life: 0.34, maxLife: 0.34 });
        this._triggerExplosion(cx, cy, prim.radius * 0.85, Math.round(blastDmg * 0.75), prim.kb * 0.8, '#dc2626', 6, {
          shredBonus: prim.shredBonus || 0,
        });
        this._spawnParticles(cx, cy, '#f1f5f9', 8);
        for (let k = 0; k < 2; k++) {
          const a = k * Math.PI + 0.5;
          this.earthSpikes.push({
            x: cx + Math.cos(a) * 0.58,
            y: cy + Math.sin(a) * 0.58,
            scale: 0.95,
            spriteKey: 'marrow_spike',
            life: 0.46,
            maxLife: 0.46,
          });
        }
        this._addFloatText(cx, cy - 0.95, 'CHAIN MARROW!', '#fca5a5');
        lastX = cx;
        lastY = cy;
        chainsLeft--;
      }

      // Raise a Bone Vanguard from the detonation if running low on skeletons
      if (prim.raiseIfUnderMinions > 0 && this.minions.filter((m) => !m.isColossus).length < prim.raiseIfUnderMinions) {
        const sk = this._spawnSkeletonMinion(tx, ty, 'vanguard', eff, { maxMinions: 5 });
        this._spawnRing(sk.x, sk.y, 1.25, '#2dd4bf', 0.34);
        this.earthSpikes.push({
          x: sk.x,
          y: sk.y + 0.14,
          scale: 0.9,
          spriteKey: 'bone_grave_spike',
          life: 0.42,
          maxLife: 0.42,
        });
        this._addFloatText(sk.x, sk.y - 0.65, 'RISEN!', '#5eead4');
      }
    } else if (prim.mode === 'detonate') {
      const cx = p.x + dir.x * (prim.offsetForward || 1.2);
      const cy = p.y + dir.y * (prim.offsetForward || 1.2);
      this._spawnRing(cx, cy, prim.radius, prim.color, 0.36);
      this._spawnParticles(cx, cy, prim.color, prim.particles || 12);
      if (prim.vfxStyle === 'earth_eruption') {
        this._spawnRing(cx, cy, prim.radius * 0.64, '#fef08a', 0.30);
        this._spawnRing(cx, cy, prim.radius * 0.36, '#ffffff', 0.20);
        this.earthSpikes.push({
          x: cx,
          y: cy,
          scale: 1.32,
          life: 0.64,
          maxLife: 0.64,
          spriteKey: 'seismic_anvil_ring',
        });
        const aimAng = Math.atan2(dir.y, dir.x);
        for (let k = 0; k < 6; k++) {
          const ang = aimAng + ((k / 5) - 0.5) * 1.65;
          const dist = k === 2 || k === 3 ? 0.65 : 1.15 + (k % 2) * 0.65;
          this.earthSpikes.push({
            x: cx + Math.cos(ang) * dist,
            y: cy + Math.sin(ang) * dist,
            scale: k === 2 || k === 3 ? 1.22 : 0.88 + Math.random() * 0.25,
            life: 0.64,
            maxLife: 0.64,
          });
        }
        for (let k = 0; k < 14; k++) {
          const a = Math.random() * Math.PI * 2;
          const spd = 2.0 + Math.random() * 3.4;
          this.particles.push({
            x: cx,
            y: cy,
            z: 0.25,
            vx: Math.cos(a) * spd,
            vy: Math.sin(a) * spd,
            vz: 3.4 + Math.random() * 2.6,
            color: k % 3 === 0 ? '#fde047' : k % 2 === 0 ? '#f59e0b' : '#78716c',
            life: 0.44 + Math.random() * 0.2,
          });
        }
      }
      if (prim.dmgMult) {
        const detDmg = Math.round(baseAtk * prim.dmgMult + (eff.def || 0) * (prim.defScale || 0));
        for (let i = this.enemies.length - 1; i >= 0; i--) {
          const e = this.enemies[i];
          if (!e || e.hp <= 0) continue;
          const dx = e.x - cx;
          const dy = e.y - cy;
          const dist = Math.hypot(dx, dy) || 0.01;
          if (dist <= prim.radius + getEnemyHitRadius(e)) {
            this._dealDamageToEnemy(e, detDmg, eff.crit, p.procs, dx / dist, dy / dist, prim.kb || 1.2, true);
          }
        }
        this._damageObstaclesInRadius(cx, cy, prim.radius + 0.35, detDmg);
      }
    }
  } else if (prim.type === 'multi_slash') {
    p.multiSlashQueue = {
      remaining: (prim.hits || 4) + (eff.setMods?.deadlyStrikesExtraTargets || 0),
      timer: 0,
      radius: prim.radius,
      dmg: Math.round(baseAtk * prim.dmgMult),
      crit: eff.crit,
      bleedOrStealthBonus: prim.bleedOrStealthBonus || 0,
      applyBleed: prim.applyBleed || 0,
      killMomentumRefund: prim.killMomentumRefund || 0,
      slashStyle: prim.slashStyle || 'shadow_cross',
      wasStealthed: (p.stealthTimer || 0) > 0,
      color: prim.color,
    };
  } else if (prim.type === 'pack_hunt') {
    const aimWorld = this._getAimWorldPoint(3.6, dir);
    const dxA = aimWorld.x - p.x;
    const dyA = aimWorld.y - p.y;
    const dA = Math.hypot(dxA, dyA);
    const maxRange = prim.maxRange || 5.8;
    const rawTx = dA > maxRange ? p.x + (dxA / dA) * maxRange : aimWorld.x;
    const rawTy = dA > maxRange ? p.y + (dyA / dA) * maxRange : aimWorld.y;
    const safe = this._resolveObstacles(rawTx, rawTy, 0.45);
    const tx = safe.x;
    const ty = safe.y;
    const petKey = this.partnerDef?.petKey || 'wolf';
    const radius = prim.radius || 3.2;

    if (eff.setMods?.packHuntSpectralWolves) {
      for (let w = 0; w < 2; w++) {
        const ang = w * Math.PI;
        const sk = this._spawnSkeletonMinion(tx + Math.cos(ang) * 0.9, ty + Math.sin(ang) * 0.9, 'vanguard', eff, { maxMinions: 8 });
        if (sk) {
          sk.life = Math.min(sk.life || 6.0, 6.0);
          sk.atk = Math.max(4, Math.round(Math.max(eff.atk || 10, eff.int || 0) * 0.75));
        }
      }
      this._addFloatText(tx, ty - 1.1, 'SPECTRAL WOLVES!', '#34d399');
    }

    if (this.partnerUnlocked && this.partner && this.partner.reviveTimer <= 0) {
      this.tethers.push({
        x1: this.partner.x,
        y1: this.partner.y,
        x2: tx,
        y2: ty,
        color: petKey === 'falcon' ? '#38bdf8' : petKey === 'bear' ? '#f59e0b' : '#34d399',
        tetherStyle: 'soul_siphon',
        life: 0.36,
        maxLife: 0.36,
      });
    }

    if (petKey === 'falcon') {
      this._spawnRing(tx, ty, radius, '#38bdf8', 0.46);
      this._spawnRing(tx, ty, radius * 0.65, '#34d399', 0.32);
      this._spawnRing(tx, ty, radius * 0.32, '#ffffff', 0.20);
      this.earthSpikes.push({
        x: tx,
        y: ty,
        scale: 1.15,
        life: 0.50,
        maxLife: 0.50,
        spriteKey: 'primal_fang_crest',
        floatCrest: true,
        glowColor: 'rgba(56, 189, 248, 0.46)',
      });
      for (let k = 0; k < 4; k++) {
        const ang = (k / 4) * Math.PI * 2 + 0.35;
        this.slashes.push({
          x: tx + Math.cos(ang) * 0.6,
          y: ty + Math.sin(ang) * 0.6,
          angle: ang,
          span: 1.55,
          radius: radius * 0.88,
          color: '#38bdf8',
          slashStyle: 'pack_claw',
          life: 0.32 + k * 0.04,
          maxLife: 0.32 + k * 0.04,
        });
      }
      this._spawnParticles(tx, ty, '#7dd3fc', 20);
      this._addFloatText(tx, ty - 0.9, 'TALON STORM!', '#38bdf8');
    } else if (petKey === 'bear') {
      this._spawnRing(tx, ty, radius, '#f59e0b', 0.48);
      this._spawnRing(tx, ty, radius * 0.62, '#34d399', 0.32);
      this._spawnRing(tx, ty, radius * 0.32, '#fef08a', 0.22);
      this.earthSpikes.push({
        x: tx,
        y: ty,
        scale: 1.18,
        life: 0.52,
        maxLife: 0.52,
        spriteKey: 'primal_fang_crest',
        floatCrest: true,
        glowColor: 'rgba(245, 158, 11, 0.48)',
      });
      for (let k = 0; k < 5; k++) {
        const ang = (k / 5) * Math.PI * 2 + 0.4;
        this.earthSpikes.push({
          x: tx + Math.cos(ang) * (0.85 + (k % 2) * 0.65),
          y: ty + Math.sin(ang) * (0.85 + (k % 2) * 0.65),
          scale: k === 0 ? 1.28 : 1.0,
          life: 0.66,
          maxLife: 0.66,
          spriteKey: k % 2 === 0 ? 'earth_spike' : 'briar_thorn_spire',
        });
      }
      this._spawnParticles(tx, ty, '#fbbf24', 20);
      this._addFloatText(tx, ty - 0.9, 'PRIMAL MAUL!', '#fbbf24');
    } else {
      this._spawnRing(tx, ty, radius, '#34d399', 0.46);
      this._spawnRing(tx, ty, radius * 0.65, '#fb7185', 0.32);
      this._spawnRing(tx, ty, radius * 0.34, '#ffffff', 0.20);
      this.earthSpikes.push({
        x: tx,
        y: ty,
        scale: 1.16,
        life: 0.52,
        maxLife: 0.52,
        spriteKey: 'primal_fang_crest',
        floatCrest: true,
        glowColor: 'rgba(52, 211, 153, 0.48)',
      });
      for (let k = 0; k < 4; k++) {
        const ang = (k / 4) * Math.PI * 2 + 0.25;
        this.slashes.push({
          x: tx + Math.cos(ang) * 0.62,
          y: ty + Math.sin(ang) * 0.62,
          angle: ang,
          span: 1.5,
          radius: radius * 0.92,
          color: k % 2 === 0 ? '#34d399' : '#fb7185',
          slashStyle: 'pack_claw',
          life: 0.30 + k * 0.04,
          maxLife: 0.30 + k * 0.04,
        });
      }
      this._spawnParticles(tx, ty, '#34d399', 20);
      this._addFloatText(tx, ty - 0.9, 'PACK LUNGE!', '#34d399');
    }

    if (prim.shake) this.cam.shake = Math.max(this.cam.shake, prim.shake);

    const basePackDmg = Math.round(baseAtk * (prim.dmgMult || 2.05));
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (!e || e.hp <= 0) continue;
      const edx = e.x - tx;
      const edy = e.y - ty;
      const dist = Math.hypot(edx, edy) || 0.01;
      if (dist <= radius + getEnemyHitRadius(e)) {
        const isPrepped = (e.markedTimer || 0) > 0 || (e.rootTimer || 0) > 0 || (e.chillTimer || 0) > 0;
        const bonusMult = isPrepped ? 1 + (prim.markedOrSnaredBonus || 0) : 1;
        const hitDmg = Math.round(basePackDmg * bonusMult);
        this._dealDamageToEnemy(e, hitDmg, eff.crit, p.procs, edx / dist, edy / dist, petKey === 'bear' ? 4.4 : 2.6, true);
        if (e.hp > 0) {
          if (petKey === 'falcon') {
            const stunRes = applyStunWithDR(e, 0.9);
            if (stunRes.applied) this._addFloatText(e.x, e.y - 1.0, 'STUNNED', '#38bdf8');
          } else if (petKey === 'bear') {
            applyStatus(e, 'shred', 4.5);
            this._addFloatText(e.x, e.y - 1.0, 'SHRED', '#f59e0b');
          } else {
            applyStatus(e, 'bleed', 4.5);
            this._addFloatText(e.x, e.y - 1.0, 'BLEED', '#fb7185');
          }
        }
      }
    }
    this._damageObstaclesInRadius(tx, ty, radius + 0.35, basePackDmg);
  } else if (prim.type === 'celestial_beam') {
    const aimWorld = this._getAimWorldPoint(3.6, dir);
    const dxA = aimWorld.x - p.x;
    const dyA = aimWorld.y - p.y;
    const dA = Math.hypot(dxA, dyA);
    const maxRange = prim.maxRange || 6.0;
    const rawTx = dA > maxRange ? p.x + (dxA / dA) * maxRange : aimWorld.x;
    const rawTy = dA > maxRange ? p.y + (dyA / dA) * maxRange : aimWorld.y;
    const safe = this._resolveObstacles(rawTx, rawTy, 0.35);
    const tx = safe.x;
    const ty = safe.y;
    const radius = prim.radius || 2.85;

    this.lightnings.push({
      x1: tx,
      y1: ty,
      x2: tx,
      y2: ty,
      skyBeam: true,
      color: prim.color || '#fde047',
      width: 34,
      life: 0.48,
      maxLife: 0.48,
    });
    this.lightnings.push({
      x1: tx,
      y1: ty,
      x2: tx,
      y2: ty,
      skyBeam: true,
      color: '#ffffff',
      width: 14,
      life: 0.34,
      maxLife: 0.34,
    });
    this._spawnRing(tx, ty, radius, '#fde047', 0.46);
    this._spawnRing(tx, ty, radius * 0.68, '#bae6fd', 0.34);
    this._spawnRing(tx, ty, radius * 0.42, '#ffffff', 0.24);
    // 4 cathedral flare pillars erupting in a solar cross around the Celestial Beam
    for (let k = 0; k < 4; k++) {
      const ang = (k / 4) * Math.PI * 2;
      const dist = radius * 0.52;
      this.earthSpikes.push({
        x: tx + Math.cos(ang) * dist,
        y: ty + Math.sin(ang) * dist,
        scale: 0.96,
        life: 0.48,
        maxLife: 0.48,
        spriteKey: 'celestial_flare_pillar',
      });
    }
    for (let k = 0; k < 26; k++) {
      const a = (k / 26) * Math.PI * 2;
      const spd = 2.6 + Math.random() * 4.2;
      this.particles.push({
        x: tx + Math.cos(a) * 0.45,
        y: ty + Math.sin(a) * 0.45,
        z: 0.25 + Math.random() * 0.65,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        vz: 3.5 + Math.random() * 3.0,
        color: k % 4 === 0 ? '#ffffff' : k % 3 === 0 ? '#bae6fd' : k % 2 === 0 ? '#fef08a' : '#f59e0b',
        life: 0.38 + Math.random() * 0.20,
      });
    }
    if (prim.shake) this.cam.shake = Math.max(this.cam.shake, prim.shake);

    const baseBeamDmg = Math.round(baseAtk * (prim.dmgMult || 2.15) + (eff.int || 0) * (prim.intScale || 1.25));
    let totalDealt = 0;
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (!e || e.hp <= 0) continue;
      const edx = e.x - tx;
      const edy = e.y - ty;
      const dist = Math.hypot(edx, edy) || 0.01;
      if (dist <= radius + getEnemyHitRadius(e)) {
        const wasBurning = (e.burnTimer || 0) > 0;
        const hitDmg = wasBurning && prim.burnBonus ? Math.round(baseBeamDmg * (1 + prim.burnBonus)) : baseBeamDmg;
        const hpBefore = Math.max(0, e.hp);
        this._dealDamageToEnemy(e, hitDmg, eff.crit, p.procs, edx / dist, edy / dist, prim.kb ?? 4.2, true);
        totalDealt += Math.max(0, hpBefore - Math.max(0, e.hp));
        if (wasBurning && prim.burnBonus) {
          this._addFloatText(e.x, e.y - 1.2, 'SMITE!', '#fde047');
          this.earthSpikes.push({
            x: e.x,
            y: e.y,
            scale: 0.95,
            life: 0.32,
            maxLife: 0.32,
            spriteKey: 'retribution_burst_cross',
            floatCrest: true,
            glowColor: 'rgba(254, 240, 138, 0.5)',
          });
        }
        if (prim.burnDuration && e.hp > 0) {
          applyStatus(e, 'burn', prim.burnDuration);
        }
      }
    }
    if (totalDealt > 0 && prim.healPctOfDmg > 0) {
      const selfHeal = Math.max(4, Math.round(totalDealt * prim.healPctOfDmg));
      p.hp = Math.min(p.maxHp, p.hp + selfHeal);
      this._addFloatText(p.x, p.y - 0.95, `+${selfHeal} HP`, '#fde047');
      this.tethers.push({
        x1: tx,
        y1: ty,
        x2: p.x,
        y2: p.y,
        color: '#fef08a',
        style: 'holy_ricochet',
        life: 0.42,
        maxLife: 0.42,
      });
      this.earthSpikes.push({
        x: p.x,
        y: p.y,
        scale: 0.85,
        life: 0.44,
        maxLife: 0.44,
        spriteKey: 'mend_cross_mote',
        floatCrest: true,
        glowColor: 'rgba(134, 239, 172, 0.38)',
      });
      if (this.partnerUnlocked && this.partner && this.partner.reviveTimer <= 0) {
        const pHeal = Math.max(2, Math.round(selfHeal * 0.75));
        this.partner.hp = Math.min(this.partner.maxHp, this.partner.hp + pHeal);
        this.tethers.push({
          x1: tx,
          y1: ty,
          x2: this.partner.x,
          y2: this.partner.y,
          color: '#fef08a',
          style: 'holy_ricochet',
          life: 0.38,
          maxLife: 0.38,
        });
      }
    }
    this._damageObstaclesInRadius(tx, ty, radius + 0.35, baseBeamDmg);
  } else if (prim.type === 'venom_rupture') {
    const aimWorld = this._getAimWorldPoint(3.5, dir);
    const dxA = aimWorld.x - p.x;
    const dyA = aimWorld.y - p.y;
    const dA = Math.hypot(dxA, dyA);
    const maxRange = prim.maxRange || 5.6;
    const rawTx = dA > maxRange ? p.x + (dxA / dA) * maxRange : aimWorld.x;
    const rawTy = dA > maxRange ? p.y + (dyA / dA) * maxRange : aimWorld.y;
    const safe = this._resolveObstacles(rawTx, rawTy, 0.35);
    const tx = safe.x;
    const ty = safe.y;
    const radius = prim.radius || 3.3;

    this._spawnRing(tx, ty, radius, '#4ade80', 0.46);
    this._spawnRing(tx, ty, radius * 0.66, '#86efac', 0.34);
    this._spawnRing(tx, ty, radius * 0.38, '#ffffff', 0.22);
    // 4 cardinal blackened-steel Venom Fang Spires erupting around Venom Rupture
    for (let k = 0; k < 4; k++) {
      const ang = (k / 4) * Math.PI * 2 + Math.PI * 0.25;
      const dist = radius * 0.48;
      this.earthSpikes.push({
        x: tx + Math.cos(ang) * dist,
        y: ty + Math.sin(ang) * dist,
        scale: 0.96,
        life: 0.50,
        maxLife: 0.50,
        spriteKey: 'venom_fang_spire',
      });
    }
    for (let k = 0; k < 28; k++) {
      const a = (k / 28) * Math.PI * 2;
      const spd = 2.6 + Math.random() * 4.5;
      this.particles.push({
        x: tx + Math.cos(a) * 0.4,
        y: ty + Math.sin(a) * 0.4,
        z: 0.25 + Math.random() * 0.55,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        vz: 2.8 + Math.random() * 2.6,
        color: k % 4 === 0 ? '#ffffff' : k % 3 === 0 ? '#dcfce7' : k % 2 === 0 ? '#4ade80' : '#15803d',
        life: 0.38 + Math.random() * 0.20,
      });
    }
    if (prim.shake) this.cam.shake = Math.max(this.cam.shake, prim.shake);

    const baseRuptureDmg = Math.round(baseAtk * (prim.dmgMult || 1.75));
    let totalDealt = 0;
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (!e || e.hp <= 0) continue;
      const edx = e.x - tx;
      const edy = e.y - ty;
      const dist = Math.hypot(edx, edy) || 0.01;
      if (dist <= radius + getEnemyHitRadius(e)) {
        const wasPoisoned = (e.poisonTimer || 0) > 0;
        const wasBleeding = (e.bleedTimer || 0) > 0;
        const bonusMult =
          1 +
          (wasPoisoned ? prim.poisonBonus || 0 : 0) +
          (wasBleeding ? prim.bleedBonus || 0 : 0);
        const hitDmg = Math.round(baseRuptureDmg * bonusMult * (eff.setMods?.venomRuptureDmgMult || 1));
        const hpBefore = Math.max(0, e.hp);
        this._dealDamageToEnemy(e, hitDmg, eff.crit, p.procs, edx / dist, edy / dist, prim.kb ?? 3.6, true);
        totalDealt += Math.max(0, hpBefore - Math.max(0, e.hp));
        if (wasPoisoned || wasBleeding) {
          this._addFloatText(e.x, e.y - 1.2, 'RUPTURE!', '#4ade80');
          this.earthSpikes.push({
            x: e.x,
            y: e.y,
            scale: 0.94,
            life: 0.34,
            maxLife: 0.34,
            spriteKey: 'venom_burst_sigil',
            floatCrest: true,
            glowColor: 'rgba(74, 222, 128, 0.46)',
          });
        }
        if (prim.spreadPoison > 0 && e.hp > 0) {
          applyStatus(e, 'poison', prim.spreadPoison);
        }
      } else if (prim.spreadPoison > 0 && dist <= radius * 1.45 + getEnemyHitRadius(e) && e.hp > 0) {
        applyStatus(e, 'poison', prim.spreadPoison);
        this._spawnParticles(e.x, e.y, '#4ade80', 4);
      }
    }
    if (totalDealt > 0 && prim.healPctOfDmg > 0) {
      const selfHeal = Math.max(4, Math.round(totalDealt * prim.healPctOfDmg));
      p.hp = Math.min(p.maxHp, p.hp + selfHeal);
      this._addFloatText(p.x, p.y - 0.95, `+${selfHeal} HP`, '#4ade80');
      this.tethers.push({
        x1: tx,
        y1: ty,
        x2: p.x,
        y2: p.y,
        color: '#4ade80',
        style: 'soul_siphon',
        life: 0.38,
        maxLife: 0.38,
      });
      this._spawnParticles(p.x, p.y, '#86efac', 7);
    }
    if (eff.setMods?.venomRuptureMire) {
      this.groundZones.push({
        x: tx, y: ty, zoneType: 'caltrop', radius: 2.6, duration: 3.5, maxDuration: 3.5,
        tickRate: 0.5, tickTimer: 0.1, color: '#4ade80', dmg: Math.max(3, Math.round(baseAtk * 0.45)),
        slow: true,
      });
    }
    this._damageObstaclesInRadius(tx, ty, radius + 0.35, baseRuptureDmg);
  } else if (prim.type === 'soul_harvest') {
    const radius = prim.radius || 3.5;
    const harvestDmg = Math.round(baseAtk * (prim.dmgMult || 1.05) + (eff.int || 0) * (prim.intScale || 0.75));
    const baseAng = Math.atan2(dir.y, dir.x);
    // Twin opposing spectral scythe arcs for full 360-degree reap feel
    for (let pass = 0; pass < 2; pass++) {
      this.slashes.push({
        x: p.x,
        y: p.y,
        angle: baseAng + pass * Math.PI,
        span: 2.8,
        radius: radius * 0.92,
        slashStyle: 'soul_scythe',
        flip: pass === 1,
        color: '#2dd4bf',
        colorEnd: '#e2e8f0',
        life: 0.28,
        maxLife: 0.28,
      });
    }
    this._spawnRing(p.x, p.y, radius, '#2dd4bf', 0.40);
    this._spawnRing(p.x, p.y, radius * 0.56, '#ccfbf1', 0.24);
    this._spawnParticles(p.x, p.y, '#5eead4', 16);

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (!e || e.hp <= 0) continue;
      const dx = e.x - p.x;
      const dy = e.y - p.y;
      const dist = Math.hypot(dx, dy) || 0.01;
      if (dist <= radius + getEnemyHitRadius(e)) {
        this._dealDamageToEnemy(e, harvestDmg, eff.crit, p.procs, dx / dist, dy / dist, prim.kb ?? 3.6, true);
      }
    }
    this._damageObstaclesInRadius(p.x, p.y, radius + 0.3, harvestDmg);

    // Heal & refresh all active skeletons + siphon soul tethers for bonus Mana
    let bonusEntities = 0;
    for (const sk of this.minions) {
      const healAmt = Math.max(4, Math.round(sk.maxHp * (prim.minionHealPct || 0.35)));
      sk.hp = Math.min(sk.maxHp, sk.hp + healAmt);
      this._spawnRing(sk.x, sk.y, sk.isColossus ? 1.45 : 1.0, '#5eead4', 0.36);
      this._spawnParticles(sk.x, sk.y, '#ccfbf1', 6);
      this._addFloatText(sk.x, sk.y - 0.75, `+${healAmt} HP`, '#5eead4');
      this.tethers.push({ x1: sk.x, y1: sk.y, x2: p.x, y2: p.y, color: '#2dd4bf', style: 'soul_siphon', life: 0.42, maxLife: 0.42 });
      bonusEntities++;
    }
    for (const c of this.corpses) {
      if (Math.hypot(c.x - p.x, c.y - p.y) <= 7.5) {
        this.tethers.push({ x1: c.x, y1: c.y, x2: p.x, y2: p.y, color: '#5eead4', style: 'soul_siphon', life: 0.38, maxLife: 0.38 });
        bonusEntities++;
      }
    }
    const cappedStacks = Math.min(6, bonusEntities);
    const extraMana = cappedStacks * (prim.bonusManaPerEntity || 4);
    if (extraMana > 0 && p.resourceState) {
      const gained = applySkillResource(p.resourceState, { manaGain: extraMana }).gained;
      this._syncPlayerResourceFields();
      this._addFloatText(p.x, p.y - 1.05, `+${Math.round(26 + gained)} MP HARVEST`, '#5eead4');
    } else {
      this._addFloatText(p.x, p.y - 1.0, prim.label || '+26 MP · HARVEST', '#5eead4');
    }
  } else if (prim.type === 'death_command') {
    const aimWorld = this._getAimWorldPoint(3.6, dir);
    const dxA = aimWorld.x - p.x;
    const dyA = aimWorld.y - p.y;
    const distA = Math.hypot(dxA, dyA);
    const maxRange = prim.maxRange || 6.2;
    const rawX = distA > maxRange ? p.x + (dxA / distA) * maxRange : aimWorld.x;
    const rawY = distA > maxRange ? p.y + (dyA / distA) * maxRange : aimWorld.y;
    const safeTarget = this._resolveObstacles(rawX, rawY, 0.35);
    const tx = safeTarget.x;
    const ty = safeTarget.y;
    const radius = prim.radius || 3.0;

    this._spawnRing(tx, ty, radius, '#2dd4bf', 0.46);
    this._spawnRing(tx, ty, radius * 0.55, '#ccfbf1', 0.30);
    this._spawnParticles(tx, ty, '#5eead4', 20);
    this.earthSpikes.push({
      x: tx,
      y: ty,
      scale: 1.35,
      spriteKey: 'death_brand_mark',
      floatCrest: true,
      life: 0.85,
      maxLife: 0.85,
    });
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI * 2 + 0.25;
      this.earthSpikes.push({
        x: tx + Math.cos(a) * 0.95,
        y: ty + Math.sin(a) * 0.95,
        scale: 0.82,
        spriteKey: 'bone_grave_spike',
        life: 0.45,
        maxLife: 0.45,
      });
    }
    this.tethers.push({ x1: p.x, y1: p.y, x2: tx, y2: ty, color: '#5eead4', style: 'soul_siphon', life: 0.38, maxLife: 0.38 });

    const cmdDmg = Math.round(baseAtk * (prim.dmgMult || 0.85) + (eff.int || 0) * (prim.intScale || 0.65));
    let focusEnemy = null;
    let bestFocusD = Infinity;
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (!e || e.hp <= 0) continue;
      const edx = e.x - tx;
      const edy = e.y - ty;
      const ed = Math.hypot(edx, edy) || 0.01;
      if (ed <= radius + getEnemyHitRadius(e)) {
        this._dealDamageToEnemy(e, cmdDmg, eff.crit, p.procs, edx / ed, edy / ed, 1.8, true);
        if (e.hp > 0) {
          applyStatus(e, 'shred', prim.shredDuration || 5.0);
          e.soulMarkedTimer = Math.max(e.soulMarkedTimer || 0, prim.frenzyDuration || 6.0);
          if (ed < bestFocusD) {
            bestFocusD = ed;
            focusEnemy = e;
          }
        }
      }
    }
    if (!focusEnemy) {
      focusEnemy = this._findNearestEnemy(tx, ty, 5.5);
    }
    this._damageObstaclesInRadius(tx, ty, radius + 0.25, cmdDmg);

    const frenzyDur = prim.frenzyDuration || 6.0;
    for (let mIdx = 0; mIdx < this.minions.length; mIdx++) {
      const sk = this.minions[mIdx];
      sk.frenzyTimer = Math.max(sk.frenzyTimer || 0, frenzyDur);
      if (focusEnemy) sk.commandTarget = focusEnemy;

      // Surge melee skeletons right onto the branded area (archers reposition to crisp firing range)
      const dToBrand = Math.hypot(sk.x - tx, sk.y - ty);
      if (!sk.isRanged && dToBrand > 1.8) {
        this.ghosts.push({
          x: sk.x,
          y: sk.y,
          flip: sk.flip,
          life: 0.24,
          maxLife: 0.24,
          spriteKey: sk.spriteKey || 'skeleton',
        });
        const ang = (mIdx / Math.max(1, this.minions.length)) * Math.PI * 2;
        const surgeSpot = this._resolveObstacles(
          tx + Math.cos(ang) * (sk.isColossus ? 0.65 : 1.05),
          ty + Math.sin(ang) * (sk.isColossus ? 0.65 : 1.05),
          0.34
        );
        this.tethers.push({ x1: sk.x, y1: sk.y, x2: surgeSpot.x, y2: surgeSpot.y, color: '#2dd4bf', style: 'soul_siphon', life: 0.34, maxLife: 0.34 });
        sk.x = surgeSpot.x;
        sk.y = surgeSpot.y;
      }
      this._spawnRing(sk.x, sk.y, sk.isColossus ? 1.45 : 1.0, '#5eead4', 0.36);
      this._spawnParticles(sk.x, sk.y, '#ccfbf1', 5);
    }
    this._addFloatText(tx, ty - 1.0, prim.label || 'GRAVE FRENZY!', '#5eead4');
  } else if (prim.type === 'heavenly_verdict') {
    const aimWorld = this._getAimWorldPoint(3.4, dir);
    const dxA = aimWorld.x - p.x;
    const dyA = aimWorld.y - p.y;
    const distA = Math.hypot(dxA, dyA);
    const maxRange = prim.maxRange || 6.2;
    const rawX = distA > maxRange ? p.x + (dxA / distA) * maxRange : aimWorld.x;
    const rawY = distA > maxRange ? p.y + (dyA / distA) * maxRange : aimWorld.y;
    const safe = this._resolveObstacles(rawX, rawY, 0.4);
    const tx = safe.x;
    const ty = safe.y;
    const radius = prim.radius || 4.1;

    // Colossal descending Golden Greatsword + celestial sky-beam + 4 cardinal Bastion spires + shockwave
    this.lightnings.push({
      x1: tx,
      y1: ty,
      x2: tx,
      y2: ty,
      skyBeam: true,
      color: '#fde047',
      width: 28,
      life: 0.48,
      maxLife: 0.48,
    });
    this.earthSpikes.push({
      x: tx,
      y: ty,
      scale: 1.62,
      life: 1.02,
      maxLife: 1.02,
      spriteKey: 'verdict_sword',
      dropFromSky: true,
    });
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
      this.earthSpikes.push({
        x: tx + Math.cos(a) * 1.75,
        y: ty + Math.sin(a) * 1.75,
        scale: 1.0,
        spriteKey: 'bastion_pillar_ward',
        life: 0.68,
        maxLife: 0.68,
      });
    }
    this._spawnRing(tx, ty, radius, '#fbbf24', 0.50);
    this._spawnRing(tx, ty, radius * 0.58, '#ffffff', 0.32);
    for (let k = 0; k < 26; k++) {
      const a = (k / 26) * Math.PI * 2;
      const spd = 2.6 + Math.random() * 4.4;
      this.particles.push({
        x: tx,
        y: ty,
        z: 0.4,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        vz: 3.0 + Math.random() * 2.8,
        color: k % 3 === 0 ? '#ffffff' : k % 2 === 0 ? '#fde047' : '#f59e0b',
        life: 0.48 + Math.random() * 0.22,
      });
    }
    this.cam.shake = Math.max(this.cam.shake, prim.shake || 8);

    const baseVerdictDmg = Math.round(
      baseAtk * (prim.dmgMult || 2.25) +
      (eff.def || 0) * (prim.defScale || 0.85) +
      (eff.int || 0) * (prim.intScale || 0.85)
    );
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (!e || e.hp <= 0) continue;
      const edx = e.x - tx;
      const edy = e.y - ty;
      const dist = Math.hypot(edx, edy) || 0.01;
      if (dist <= radius + getEnemyHitRadius(e)) {
        const wasBurning = (e.burnTimer || 0) > 0;
        const hitDmg = wasBurning && prim.burnDetonateBonus > 0
          ? Math.round(baseVerdictDmg * (1 + prim.burnDetonateBonus))
          : baseVerdictDmg;
        this._dealDamageToEnemy(e, hitDmg, eff.crit + 0.15, p.procs, edx / dist, edy / dist, prim.kb ?? 7.4, true);
        if (eff.setMods?.verdictDoubleStrike && e.hp > 0) {
          this._dealDamageToEnemy(e, Math.round(hitDmg * 0.85), eff.crit + 0.15, p.procs, edx / dist, edy / dist, 2.0, true);
          this._addFloatText(e.x, e.y - 1.55, 'DOUBLE VERDICT!', '#fef08a');
        }
        if (wasBurning && prim.burnDetonateBonus > 0) {
          this._addFloatText(e.x, e.y - 1.25, 'VERDICT!', '#fef08a');
          this._spawnParticles(e.x, e.y, '#ff7b29', 10);
          this.earthSpikes.push({
            x: e.x,
            y: e.y,
            scale: 1.05,
            spriteKey: 'retribution_burst_cross',
            floatCrest: true,
            glowColor: 'rgba(251, 146, 60, 0.34)',
            life: 0.46,
            maxLife: 0.46,
          });
        }
        if (e.hp > 0) {
          if (prim.burnDuration > 0) applyStatus(e, 'burn', prim.burnDuration);
          if (prim.stun > 0) {
            const stunRes = applyStunWithDR(e, prim.stun, this.time);
            if (stunRes.reason === 'STUN') {
              this._addFloatText(e.x, e.y - 0.95, 'STUN', '#fde047');
            } else if (stunRes.reason === 'DR') {
              this._addFloatText(e.x, e.y - 0.95, 'DR', '#fbbf24');
            }
          }
        }
      }
    }
    this._damageObstaclesInRadius(tx, ty, radius + 0.45, baseVerdictDmg);
    this._addFloatText(tx, ty - 1.1, prim.label || 'HEAVENLY VERDICT!', '#fde047');
  }
}
