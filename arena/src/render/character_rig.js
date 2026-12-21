import { MATERIAL_TIERS, cloneClassProfile } from '../data/rig_profiles.js';
import { createRigAnimState } from '../core/rig_anim.js';

export class PixelGridRO {
  constructor(w = 128, h = 160) {
    this.w = w;
    this.h = h;
    this.canvas = document.createElement('canvas');
    this.canvas.width = w;
    this.canvas.height = h;
    this.ctx = this.canvas.getContext('2d');
    this.img = this.ctx.createImageData(w, h);
    this.u32 = new Uint32Array(this.img.data.buffer);
    this.mask = new Uint8Array(w * h);
  }

  resize(w, h) {
    if (this.w === w && this.h === h) return;
    this.w = w;
    this.h = h;
    this.canvas.width = w;
    this.canvas.height = h;
    this.img = this.ctx.createImageData(w, h);
    this.u32 = new Uint32Array(this.img.data.buffer);
    this.mask = new Uint8Array(w * h);
  }

  clear() {
    this.u32.fill(0);
    this.mask.fill(0);
  }

  packColor(hex, alpha = 255) {
    const clean = hex.replace('#', '');
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return ((alpha & 255) << 24) | ((b & 255) << 16) | ((g & 255) << 8) | (r & 255);
  }

  pset(x, y, colU32, tag = 1) {
    const ix = Math.round(x);
    const iy = Math.round(y);
    if (ix < 1 || ix >= this.w - 1 || iy < 1 || iy >= this.h - 1) return;
    const idx = iy * this.w + ix;
    this.u32[idx] = colU32;
    this.mask[idx] = tag;
  }

  fillRect(x, y, w, h, hex, tag = 1) {
    const col = this.packColor(hex);
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const x1 = Math.ceil(x + w);
    const y1 = Math.ceil(y + h);
    for (let py = y0; py < y1; py++) {
      for (let px = x0; px < x1; px++) {
        this.pset(px, py, col, tag);
      }
    }
  }

  fillEllipse(cx, cy, rx, ry, shadowHex, midHex, hiHex, tag = 1) {
    const cS = this.packColor(shadowHex);
    const cM = this.packColor(midHex);
    const cH = this.packColor(hiHex);
    const minX = Math.floor(cx - rx - 1);
    const maxX = Math.ceil(cx + rx + 1);
    const minY = Math.floor(cy - ry - 1);
    const maxY = Math.ceil(cy + ry + 1);
    for (let py = minY; py <= maxY; py++) {
      for (let px = minX; px <= maxX; px++) {
        const nx = (px - cx) / Math.max(0.5, rx);
        const ny = (py - cy) / Math.max(0.5, ry);
        const d = nx * nx + ny * ny;
        if (d <= 1.0) {
          const shade = nx * -0.55 + ny * -0.75;
          const col = shade > 0.42 ? cH : shade < -0.25 ? cS : cM;
          this.pset(px, py, col, tag);
        }
      }
    }
  }

  drawTaperedLimb(x0, y0, x1, y1, r0, r1, shadowHex, midHex, hiHex, tag = 1) {
    const cS = this.packColor(shadowHex);
    const cM = this.packColor(midHex);
    const cH = this.packColor(hiHex);
    const dx = x1 - x0;
    const dy = y1 - y0;
    const len2 = dx * dx + dy * dy || 1;
    const maxR = Math.max(r0, r1) + 1;
    const minX = Math.floor(Math.min(x0, x1) - maxR);
    const maxX = Math.ceil(Math.max(x0, x1) + maxR);
    const minY = Math.floor(Math.min(y0, y1) - maxR);
    const maxY = Math.ceil(Math.max(y0, y1) + maxR);

    for (let py = minY; py <= maxY; py++) {
      for (let px = minX; px <= maxX; px++) {
        let t = ((px - x0) * dx + (py - y0) * dy) / len2;
        t = Math.max(0, Math.min(1, t));
        const projX = x0 + t * dx;
        const projY = y0 + t * dy;
        const r = r0 + (r1 - r0) * t;
        const ox = px - projX;
        const oy = py - projY;
        const dist2 = ox * ox + oy * oy;
        if (dist2 <= r * r) {
          const norm = Math.max(0.5, r);
          const light = (-ox / norm) * 0.65 + (-oy / norm) * 0.65;
          const col = light > 0.35 ? cH : light < -0.22 ? cS : cM;
          this.pset(px, py, col, tag);
        }
      }
    }
  }

  applyOutline(outlineHex = '#231b24') {
    const cOut = this.packColor(outlineHex);
    const copy = new Uint8Array(this.mask);
    for (let y = 1; y < this.h - 1; y++) {
      for (let x = 1; x < this.w - 1; x++) {
        const idx = y * this.w + x;
        if (copy[idx] === 0) {
          if (
            copy[idx - 1] > 0 ||
            copy[idx + 1] > 0 ||
            copy[idx - this.w] > 0 ||
            copy[idx + this.w] > 0
          ) {
            this.u32[idx] = cOut;
          }
        }
      }
    }
  }

  commit() {
    this.ctx.imageSmoothingEnabled = false;
    this.ctx.putImageData(this.img, 0, 0);
    return this.canvas;
  }
}

let _roBuffer = null;
let _flipCanvas = null;
let _flipCtx = null;

function getRoBuffer() {
  if (!_roBuffer) {
    _roBuffer = new PixelGridRO(128, 160);
  }
  return _roBuffer;
}

function getFlipCanvas(w, h) {
  if (!_flipCanvas) {
    _flipCanvas = document.createElement('canvas');
    _flipCtx = _flipCanvas.getContext('2d');
  }
  if (_flipCanvas.width !== w || _flipCanvas.height !== h) {
    _flipCanvas.width = w;
    _flipCanvas.height = h;
  }
  return { canvas: _flipCanvas, ctx: _flipCtx };
}

export function bakeROCharacter(profile, anim, density = 2) {
  const roBuffer = getRoBuffer();
  const bufW = Math.round(64 * density);
  const bufH = Math.round(80 * density);
  roBuffer.resize(bufW, bufH);

  const b = profile.baseHuman;
  const eq = profile.equipment;
  const tier = MATERIAL_TIERS[eq.tier] || MATERIAL_TIERS.tier1_iron;
  const useGear = Boolean(eq.enabled);
  const isBack = anim.facingY < 0;
  const isHit = anim.hitTimer > 0;
  const d = density;

  roBuffer.clear();

  const cx = 32 * d;
  const footY = 72 * d;

  // Kinematics
  const stride = anim.state === 'walk' ? Math.sin(anim.walkPhase) : 0;
  const bob =
    anim.state === 'walk'
      ? -Math.abs(Math.cos(anim.walkPhase)) * 1.6 * d
      : Math.sin(anim.idlePhase) * 0.45 * d;

  let mainArmSwing = -stride * 3.2 * d;
  let offArmSwing = stride * 2.8 * d;
  let shoulderPitch = 0;
  let offShoulderPitch = 0;
  let shoulderCoilX = 0;
  let torsoLean = 0;
  let lungeX = 0;
  let frontLegStep = stride * 3.2 * d;
  let backLegStep = -stride * 3.2 * d;
  let weaponRot = 0.25;
  let offWeaponRot = 0.25;
  let elbowLift = 0;
  let offElbowLift = 0;
  let slashArc = 0;

  const isBowEquipped = useGear && eq.slots.weapon.active && eq.slots.weapon.item === 'recurve_bow';
  const isDualStrike =
    profile.id === 'assassin' ||
    (useGear && ((eq.slots.offhand.active && eq.slots.offhand.item === 'offhand_dagger') || eq.slots.weapon.item === 'daggers'));
  const activeHand = isDualStrike ? (anim.comboHand || 0) : 0;
  let bowDrawPull = isBowEquipped ? 0.06 : 0;
  let bowPitch = isBowEquipped ? 0.68 : 0;
  let torsoOpen = 0;

  if (anim.state === 'windup' || anim.state === 'action') {
    const prog = Math.min(1, anim.actionTimer / Math.max(0.001, anim.actionDuration));
    const split = anim.windupSplit || 0.36;

    if (isBowEquipped && anim.actionKind === 'melee') {
      if (prog < split) {
        const k = prog / split;
        const raisePhase = Math.min(1, k / 0.45);
        const drawPhase = Math.max(0, (k - 0.25) / 0.75);
        const easeRaise = Math.sin(raisePhase * Math.PI * 0.5);
        const easeDraw = Math.sin(drawPhase * Math.PI * 0.5);
        lungeX = 1.2 * d * easeRaise;
        frontLegStep = 2.6 * d * easeRaise;
        backLegStep = -2.0 * d * easeRaise;
        torsoOpen = 1.6 * d * easeDraw;
        torsoLean = -0.6 * d * easeDraw;
        shoulderCoilX = 2.4 * d * easeDraw;
        bowPitch = 0.68 * (1 - easeRaise);
        bowDrawPull = 0.06 + 0.94 * easeDraw;
      } else {
        const k = (prog - split) / (1 - split);
        const releaseSnap = Math.min(1, k * 6.0);
        const holdSight = 1 - Math.pow(k, 2.5);
        const settle = 1 - Math.pow(k, 1.8);
        lungeX = 1.2 * d * settle;
        frontLegStep = 2.6 * d * settle;
        backLegStep = -2.0 * d * settle;
        torsoOpen = 1.6 * d * settle;
        torsoLean = -0.6 * d * settle;
        shoulderCoilX = 2.4 * d * settle;
        bowPitch = 0.68 * (1 - holdSight);
        bowDrawPull = 0.06 + 0.94 * (1 - releaseSnap) - Math.sin(Math.min(1, k * 3.5) * Math.PI) * 0.12;
        slashArc = Math.max(0, 1 - k * 1.5);
      }
    } else if (prog < split) {
      const k = prog / split;
      const easeWindup = Math.sin(k * Math.PI * 0.5);
      lungeX = 2.6 * d * easeWindup;
      frontLegStep = 3.8 * d * easeWindup;
      backLegStep = -2.2 * d * easeWindup;
      torsoLean = -1.6 * d * easeWindup;
      shoulderCoilX = -2.2 * d * easeWindup;

      if (activeHand === 1 && anim.actionKind === 'melee') {
        torsoOpen = 1.3 * d * easeWindup;
        offArmSwing = 2.4 * d * easeWindup;
        mainArmSwing = 1.6 * d * easeWindup;
        offShoulderPitch = -3.8 * d * easeWindup;
        offElbowLift = -4.2 * d * easeWindup;
        offWeaponRot = -1.45 * easeWindup;
        weaponRot = 0.45 * easeWindup;
      } else {
        mainArmSwing = -2.2 * d * easeWindup;
        offArmSwing = -1.5 * d * easeWindup;
        shoulderPitch = -3.8 * d * easeWindup;
        elbowLift = -4.2 * d * easeWindup;
        weaponRot = anim.actionKind === 'spell' ? -0.55 * easeWindup : -1.45 * easeWindup;
      }
    } else {
      const k = (prog - split) / (1 - split);
      const swingEase = 1 - Math.pow(1 - k, 3);
      const settle = 1 - Math.pow(k, 1.8);
      lungeX = (2.6 - 4.0 * swingEase) * d * settle;
      frontLegStep = (3.8 - 5.8 * swingEase) * d * settle;
      backLegStep = (-2.2 + 3.4 * swingEase) * d * settle;
      torsoLean = (-1.6 + 3.4 * swingEase) * d * settle;
      shoulderCoilX = (-2.2 + 4.4 * swingEase) * d * settle;

      if (activeHand === 1 && anim.actionKind === 'melee') {
        torsoOpen = 1.3 * d * settle;
        offArmSwing = (2.4 - 6.2 * swingEase) * d * settle;
        mainArmSwing = (1.6 - 3.4 * swingEase) * d * settle;
        offShoulderPitch = (-3.8 + 4.8 * swingEase) * d * settle;
        offElbowLift = (-4.2 + 5.2 * swingEase) * d * settle;
        offWeaponRot = -1.45 + swingEase * 3.1;
        weaponRot = 0.45 - swingEase * 0.6;
      } else {
        mainArmSwing = (-2.2 + 5.6 * swingEase) * d * settle;
        offArmSwing = (-1.5 + 3.2 * swingEase) * d * settle;
        shoulderPitch = (-3.8 + 4.8 * swingEase) * d * settle;
        elbowLift = (-4.2 + 5.2 * swingEase) * d * settle;
        weaponRot = anim.actionKind === 'spell' ? -0.55 + swingEase * 0.9 : -1.45 + swingEase * 3.1;
      }
      slashArc = Math.max(0, 1 - k * 1.45);
    }
  } else if (isHit) {
    torsoLean = -2.8 * d;
    lungeX = -1.8 * d;
    mainArmSwing = -2.5 * d;
    offArmSwing = -2.5 * d;
  }

  // Frame proportions
  let torsoHalfTop = 4.6 * d;
  let torsoHalfHip = 4.0 * d;
  if (b.build === 'knight_frame') {
    torsoHalfTop = 5.4 * d;
    torsoHalfHip = 4.3 * d;
  } else if (b.build === 'caster_frame') {
    torsoHalfTop = 4.1 * d;
    torsoHalfHip = 3.9 * d;
  }
  const bootFlare = b.bootFlare || 1.08;
  const hipXBase = cx + lungeX;
  const hipY = footY - b.legLen * d + bob;
  const shoulderY = hipY - b.torsoLen * d;
  const headRadius = 9.0 * d * b.headScale;
  const headRx = headRadius * 0.80;
  const headRy = headRadius * 1.15;
  const headY = shoulderY - headRy * 0.94 + torsoLean * 0.12;
  const openTorsoTop = torsoHalfTop + torsoOpen * 0.65;
  const openTorsoHip = torsoHalfHip + torsoOpen * 0.35;

  // 1. Back Cloak / Manteau
  if (useGear && eq.slots.cloak.active) {
    const lag = anim.plumeLag * 2.5 * d;
    roBuffer.fillEllipse(hipXBase - 2.5 * d + lag, shoulderY + 10 * d, 6.2 * d, 11.5 * d, tier.trimShadow, tier.trimMid, tier.trimHi);
  }

  // 2. Back Long Hair
  if (b.hair === 'ro_wiz_locks' || b.hair === 'ro_necro_drape') {
    roBuffer.fillEllipse(hipXBase + torsoLean * 0.4, shoulderY + 4.5 * d, headRx * 1.05, 8.5 * d, b.hairShadow, b.hairMid, b.hairHi);
  } else if (b.hair === 'ro_hunter_sweep') {
    const lag = anim.plumeLag * 2.0 * d;
    roBuffer.drawTaperedLimb(
      hipXBase - 2.2 * d,
      shoulderY - 1.5 * d,
      hipXBase - 4.4 * d + lag,
      shoulderY + 9.5 * d,
      2.1 * d,
      1.2 * d,
      b.hairShadow,
      b.hairMid,
      b.hairHi
    );
  }

  const drawOffArm = () => {
    const sx = hipXBase + openTorsoTop - 1 * d + torsoLean - shoulderCoilX * 0.65 - mainArmSwing * 0.15;
    const sy = shoulderY + 2 * d + offShoulderPitch * 0.45 - shoulderPitch * 0.25;
    const ex = sx + 1.6 * d - offArmSwing * 0.45 - shoulderCoilX * 0.4;
    const ey = sy + 5.5 * d + offShoulderPitch * 0.5 + offElbowLift * 0.65 - shoulderPitch * 0.2;
    const hx = ex + 0.8 * d - offArmSwing * 0.65;
    const hy = ey + 4.5 * d + offShoulderPitch * 0.3 + offElbowLift * 0.85;

    if (isBowEquipped) {
      const rearSx = hipXBase - openTorsoTop + 1.0 * d + torsoLean - torsoOpen * 0.5;
      const rearSy = shoulderY + 2.0 * d;
      const aimFactor = 1 - bowPitch / 0.68;
      const pullBack = bowDrawPull * 4.2 * d;
      const rearEx = rearSx - (1.4 + pullBack * 0.75) * d;
      const rearEy = rearSy + (3.2 - aimFactor * 2.4) * d;
      const rearHx = rearSx + (0.8 - pullBack) * d;
      const rearHy = rearSy + (2.6 - aimFactor * 3.0) * d;

      const sleeveS = useGear && eq.slots.chest.active ? tier.gearShadow : b.tunicShadow;
      const sleeveM = useGear && eq.slots.chest.active ? tier.gearMid : b.tunicMid;
      const sleeveH = useGear && eq.slots.chest.active ? tier.gearHi : b.tunicHi;

      roBuffer.drawTaperedLimb(rearSx, rearSy, rearEx, rearEy, 2.2 * d, 1.9 * d, sleeveS, sleeveM, sleeveH);
      roBuffer.drawTaperedLimb(rearEx, rearEy, rearHx, rearHy, 1.7 * d, 1.5 * d, b.skinShadow, b.skinMid, b.skinHi);

      anim._bowStringHandX = rearHx;
      anim._bowStringHandY = rearHy;
      return;
    }

    const sleeveS = useGear && eq.slots.chest.active ? tier.gearShadow : b.tunicShadow;
    const sleeveM = useGear && eq.slots.chest.active ? tier.gearMid : b.tunicMid;
    const sleeveH = useGear && eq.slots.chest.active ? tier.gearHi : b.tunicHi;

    roBuffer.drawTaperedLimb(sx, sy, ex, ey, 2.2 * d, 1.9 * d, sleeveS, sleeveM, sleeveH);
    roBuffer.drawTaperedLimb(ex, ey, hx, hy, 1.7 * d, 1.5 * d, b.skinShadow, b.skinMid, b.skinHi);

    if (useGear && eq.slots.offhand.active && !isBowEquipped) {
      const item = eq.slots.offhand.item;
      if (item === 'kite_shield') {
        roBuffer.fillEllipse(hx + 1.5 * d, hy - 1 * d, 4.4 * d, 6.2 * d, tier.gearShadow, tier.gearMid, tier.gearHi);
        roBuffer.fillEllipse(hx + 1.5 * d, hy - 1 * d, 2.5 * d, 3.8 * d, tier.trimShadow, tier.trimMid, tier.trimHi);
      } else if (item === 'holy_tome') {
        roBuffer.fillRect(hx - 1.5 * d, hy - 2.5 * d, 4.5 * d, 5.5 * d, tier.trimMid);
        roBuffer.fillRect(hx - 0.5 * d, hy - 1.5 * d, 2.5 * d, 3.5 * d, '#fef3c7');
      } else if (item === 'offhand_dagger') {
        const dirX = Math.sin(offWeaponRot);
        const dirY = -Math.cos(offWeaponRot);
        roBuffer.drawTaperedLimb(hx, hy, hx + dirX * 9 * d, hy + dirY * 9 * d, 1.3 * d, 0.35 * d, tier.weaponShadow, tier.weaponMid, tier.weaponHi);
      }
    }
  };

  const drawLeg = (hipX, stepX, isFront) => {
    const kneeX = hipX + stepX * 0.55 + (isFront ? 0.6 * d : -0.6 * d);
    const kneeY = hipY + b.legLen * 0.52 * d;
    const ankleX = hipX + stepX;
    const ankleY = footY - 2.2 * d;

    roBuffer.drawTaperedLimb(hipX, hipY, kneeX, kneeY, 2.7 * d, 2.3 * d, b.trouserShadow, b.trouserMid, b.trouserHi);

    const bootS = useGear && eq.slots.limbs.active ? tier.gearShadow : b.bootShadow;
    const bootM = useGear && eq.slots.limbs.active ? tier.gearMid : b.bootMid;
    const bootH = useGear && eq.slots.limbs.active ? tier.gearHi : b.bootHi;
    const cuffR = 2.6 * d * bootFlare;

    roBuffer.drawTaperedLimb(kneeX, kneeY, ankleX, ankleY, cuffR, 2.2 * d, bootS, bootM, bootH);
    roBuffer.fillEllipse(ankleX + 1.2 * d, ankleY + 1.2 * d, 3.1 * d, 1.7 * d, bootS, bootM, bootH);

    if (useGear && eq.slots.limbs.active && d >= 1.5) {
      roBuffer.fillRect(kneeX - cuffR * 0.7, kneeY, cuffR * 1.4, 1.4 * d, tier.trimHi);
    }
  };

  if (!isBack && !isBowEquipped && !(activeHand === 1 && (anim.state === 'windup' || anim.state === 'action'))) drawOffArm();
  drawLeg(hipXBase + 1.9 * d, backLegStep, false);

  // 3. Torso / Tunic / Class Armor
  const torsoTopX = hipXBase + torsoLean;
  roBuffer.drawTaperedLimb(hipXBase, hipY, torsoTopX, shoulderY, openTorsoHip, openTorsoTop, b.tunicShadow, b.tunicMid, b.tunicHi);
  roBuffer.fillEllipse(hipXBase, hipY + 2.2 * d, openTorsoHip * 1.12, 3.8 * d, b.tunicShadow, b.tunicMid, b.tunicHi);
  roBuffer.fillRect(hipXBase - openTorsoHip * 1.05, hipY - 1.2 * d, openTorsoHip * 2.1, 2.1 * d, b.bootShadow);
  roBuffer.fillRect(hipXBase - 1.2 * d, hipY - 1.2 * d, 2.4 * d, 2.1 * d, '#e11d48');

  if (useGear && eq.slots.chest.active) {
    const chestItem = eq.slots.chest.item;
    roBuffer.drawTaperedLimb(hipXBase, hipY - 0.5 * d, torsoTopX, shoulderY, openTorsoHip * 1.06, openTorsoTop * 1.08, tier.gearShadow, tier.gearMid, tier.gearHi);
    if (chestItem === 'heavy_plate' || chestItem === 'templar_plate' || chestItem === 'arcane_robe' || chestItem === 'acolyte_vestment') {
      roBuffer.fillEllipse(hipXBase, hipY + 3.2 * d, openTorsoHip * 1.24, 4.8 * d, tier.gearShadow, tier.gearMid, tier.gearHi);
      roBuffer.fillRect(hipXBase - 1.3 * d, hipY - 0.5 * d, 2.6 * d, 7.2 * d, tier.trimMid);
    }
    roBuffer.fillEllipse(torsoTopX + torsoOpen * 0.4, shoulderY + 2.5 * d, openTorsoTop * 0.72, 2.2 * d, tier.trimShadow, tier.trimMid, tier.trimHi);
  }

  drawLeg(hipXBase - 1.9 * d, frontLegStep, true);

  // 4. Head & Facial Proportions
  const headX = torsoTopX + torsoLean * 0.25;
  roBuffer.fillRect(headX - 2.0 * d, shoulderY - 2.2 * d, 4.0 * d, 3.2 * d, b.skinShadow);
  roBuffer.fillEllipse(headX, headY + headRy * 0.14, headRx * 0.96, headRy * 0.74, b.skinShadow, b.skinMid, b.skinHi);
  roBuffer.fillEllipse(headX - 0.35 * d, headY + headRy * 0.34, headRx * 0.88, headRy * 0.48, b.skinShadow, b.skinMid, b.skinHi);
  roBuffer.fillEllipse(headX + 0.35 * d, headY + headRy * 0.44, headRx * 0.72, headRy * 0.42, b.skinShadow, b.skinMid, b.skinHi);

  if (d >= 1.5) {
    roBuffer.drawTaperedLimb(
      headX - headRx * 0.74, headY + headRy * 0.08,
      headX - headRx * 0.52, headY + headRy * 0.68,
      0.95 * d, 0.7 * d, b.skinShadow, b.skinShadow, b.skinShadow
    );
    roBuffer.drawTaperedLimb(
      headX + headRx * 0.72, headY + headRy * 0.14,
      headX + headRx * 0.50, headY + headRy * 0.68,
      0.7 * d, 0.55 * d, b.skinShadow, b.skinShadow, b.skinShadow
    );
  }

  if (!isBack) {
    const eyeY = headY + headRy * 0.15;
    const leftEyeX = headX - headRx * 0.36;
    const rightEyeX = headX + headRx * 0.44;
    const ewL = 1.9 * d;
    const ewR = 1.7 * d;
    const eh = 1.9 * d;

    roBuffer.fillRect(leftEyeX - ewL * 0.55, eyeY - 0.8 * d, ewL * 1.15, 0.9 * d, '#231b24');
    roBuffer.fillRect(rightEyeX - ewR * 0.5, eyeY - 0.8 * d, ewR * 1.15, 0.9 * d, '#231b24');

    roBuffer.fillRect(leftEyeX - ewL * 0.45, eyeY, ewL * 0.9, eh, b.eyeColor);
    roBuffer.fillRect(rightEyeX - ewR * 0.45, eyeY, ewR * 0.9, eh, b.eyeColor);

    if (d >= 1.5) {
      roBuffer.fillRect(leftEyeX - ewL * 0.45, eyeY + eh * 0.62, ewL * 0.9, eh * 0.38, '#7dd3fc');
      roBuffer.fillRect(rightEyeX - ewR * 0.45, eyeY + eh * 0.62, ewR * 0.9, eh * 0.38, '#7dd3fc');
    }
    roBuffer.fillRect(leftEyeX - ewL * 0.42, eyeY + 0.1 * d, 0.85 * d, 0.85 * d, '#ffffff');
    roBuffer.fillRect(rightEyeX - ewR * 0.42, eyeY + 0.1 * d, 0.85 * d, 0.85 * d, '#ffffff');

    roBuffer.fillRect(headX + 0.35 * d, eyeY + 2.4 * d, 0.95 * d, 0.95 * d, b.skinShadow);
    if (anim.state === 'action' || isHit) {
      roBuffer.fillRect(headX - 0.4 * d, eyeY + 4.0 * d, 1.5 * d, 1.3 * d, '#883939');
    } else {
      roBuffer.fillRect(headX - 0.4 * d, eyeY + 4.2 * d, 1.7 * d, 0.75 * d, '#a3584f');
    }
  }

  // 5. Class-Specific Hairstyles
  const hairTopY = headY - headRy * 0.36;
  roBuffer.fillEllipse(headX, hairTopY + 1.2 * d, headRx * 1.06, headRy * 0.44, b.hairShadow, b.hairMid, b.hairHi);
  roBuffer.fillEllipse(headX, hairTopY + 3.4 * d, headRx * 0.94, headRy * 0.24, b.hairShadow, b.hairMid, b.hairHi);

  roBuffer.drawTaperedLimb(headX - headRx * 0.92, hairTopY + 1.8 * d, headX - headRx * 0.96, headY + headRy * 0.56, 1.5 * d, 1.1 * d, b.hairShadow, b.hairMid, b.hairHi);
  roBuffer.drawTaperedLimb(headX + headRx * 0.92, hairTopY + 1.8 * d, headX + headRx * 0.96, headY + headRy * 0.52, 1.4 * d, 1.0 * d, b.hairShadow, b.hairMid, b.hairHi);

  if (b.hair === 'ro_knight_spikes') {
    roBuffer.drawTaperedLimb(headX - 1.8 * d, hairTopY, headX - 2.6 * d, hairTopY - 2.8 * d, 1.5 * d, 0.4 * d, b.hairShadow, b.hairMid, b.hairHi);
    roBuffer.drawTaperedLimb(headX + 1.4 * d, hairTopY, headX + 2.4 * d, hairTopY - 2.6 * d, 1.5 * d, 0.4 * d, b.hairShadow, b.hairMid, b.hairHi);
  } else if (b.hair === 'ro_crusader_part') {
    roBuffer.drawTaperedLimb(headX - 0.5 * d, hairTopY - 0.5 * d, headX + 2.2 * d, hairTopY - 2.7 * d, 1.3 * d, 0.35 * d, b.hairShadow, b.hairMid, b.hairHi);
  } else if (b.hair === 'ro_sin_fringe') {
    roBuffer.drawTaperedLimb(headX - 2.8 * d, hairTopY + 1.5 * d, headX - 3.6 * d, hairTopY - 1.8 * d, 1.4 * d, 0.4 * d, b.hairShadow, b.hairMid, b.hairHi);
    roBuffer.drawTaperedLimb(headX + 2.6 * d, hairTopY + 1.5 * d, headX + 3.5 * d, hairTopY - 1.6 * d, 1.4 * d, 0.4 * d, b.hairShadow, b.hairMid, b.hairHi);
    roBuffer.drawTaperedLimb(headX, hairTopY + 2.5 * d, headX + 0.5 * d, hairTopY + 5.2 * d, 1.1 * d, 0.3 * d, b.hairShadow, b.hairMid, b.hairHi);
  } else if (b.hair === 'ro_wiz_locks') {
    roBuffer.drawTaperedLimb(headX - headRx * 0.94, headY + headRy * 0.45, headX - headRx * 0.92, shoulderY + 5.5 * d, 1.5 * d, 1.0 * d, b.hairShadow, b.hairMid, b.hairHi);
    roBuffer.drawTaperedLimb(headX + headRx * 0.94, headY + headRy * 0.45, headX + headRx * 0.92, shoulderY + 5.5 * d, 1.5 * d, 1.0 * d, b.hairShadow, b.hairMid, b.hairHi);
  } else if (b.hair === 'ro_priest_bob') {
    roBuffer.fillEllipse(headX - headRx * 0.88, headY + headRy * 0.38, 1.9 * d, 3.2 * d, b.hairShadow, b.hairMid, b.hairHi);
    roBuffer.fillEllipse(headX + headRx * 0.88, headY + headRy * 0.38, 1.9 * d, 3.2 * d, b.hairShadow, b.hairMid, b.hairHi);
  } else if (b.hair === 'ro_hunter_sweep') {
    roBuffer.drawTaperedLimb(headX - 1.0 * d, hairTopY, headX - 3.2 * d, hairTopY - 2.0 * d, 1.4 * d, 0.4 * d, b.hairShadow, b.hairMid, b.hairHi);
  } else if (b.hair === 'ro_necro_drape') {
    roBuffer.drawTaperedLimb(headX - headRx * 0.95, headY + headRy * 0.4, headX - headRx * 1.02, shoulderY + 6.5 * d, 1.6 * d, 0.8 * d, b.hairShadow, b.hairMid, b.hairHi);
    roBuffer.drawTaperedLimb(headX + headRx * 0.95, headY + headRy * 0.4, headX + headRx * 1.02, shoulderY + 6.5 * d, 1.6 * d, 0.8 * d, b.hairShadow, b.hairMid, b.hairHi);
  }

  // 6. Headgear Overlay
  if (useGear && eq.slots.head.active) {
    const hg = eq.slots.head.item;
    if (hg === 'horned_helm') {
      roBuffer.fillEllipse(headX, hairTopY + 0.8 * d, headRx * 1.12, headRy * 0.42, tier.gearShadow, tier.gearMid, tier.gearHi);
      roBuffer.drawTaperedLimb(headX - headRx * 0.95, hairTopY + 0.5 * d, headX - headRx * 1.45, hairTopY - 4.2 * d, 1.5 * d, 0.35 * d, tier.trimShadow, tier.trimMid, tier.trimHi);
      roBuffer.drawTaperedLimb(headX + headRx * 0.95, hairTopY + 0.5 * d, headX + headRx * 1.45, hairTopY - 4.2 * d, 1.5 * d, 0.35 * d, tier.trimShadow, tier.trimMid, tier.trimHi);
    } else if (hg === 'crown_helm') {
      roBuffer.fillRect(headX - headRx * 0.95, hairTopY + 0.2 * d, headRx * 1.9, 2.2 * d, tier.trimMid);
      roBuffer.fillRect(headX - 1.0 * d, hairTopY - 0.2 * d, 2.0 * d, 2.6 * d, '#38bdf8');
    } else if (hg === 'hood_mask') {
      roBuffer.fillEllipse(headX, hairTopY + 0.6 * d, headRx * 1.14, headRy * 0.46, tier.gearShadow, tier.gearMid, tier.gearHi);
      if (!isBack) {
        roBuffer.fillEllipse(headX, headY + headRy * 0.58, headRx * 0.88, headRy * 0.32, tier.trimShadow, tier.trimMid, tier.trimHi);
      }
    } else if (hg === 'witch_hat') {
      roBuffer.fillEllipse(headX, hairTopY + 1.2 * d, headRx * 1.55, 2.1 * d, tier.gearShadow, tier.gearMid, tier.gearHi);
      roBuffer.drawTaperedLimb(headX, hairTopY + 0.5 * d, headX - 2.2 * d, hairTopY - 7.5 * d, headRx * 0.9, 0.5 * d, tier.gearShadow, tier.gearMid, tier.gearHi);
      roBuffer.fillRect(headX - headRx * 0.85, hairTopY - 0.5 * d, headRx * 1.7, 1.4 * d, tier.trimHi);
    } else if (hg === 'circlet') {
      roBuffer.fillRect(headX - headRx * 0.92, hairTopY + 1.4 * d, headRx * 1.84, 1.3 * d, tier.trimHi);
      roBuffer.fillRect(headX - 0.8 * d, hairTopY + 1.1 * d, 1.6 * d, 1.8 * d, '#34d399');
    }
  }

  // Helper: Draw Main Arm & Weapon
  const drawMainArm = () => {
    const sx = hipXBase - openTorsoTop + 1 * d + torsoLean + shoulderCoilX * 0.6 + mainArmSwing * 0.15;
    const sy = shoulderY + 2 * d + shoulderPitch * 0.45;
    let ex = sx - 0.8 * d + shoulderCoilX * 0.35 + mainArmSwing * 0.45;
    let ey = sy + 5.0 * d + shoulderPitch * 0.5 + elbowLift * 0.65;
    let hx = ex + 0.4 * d + mainArmSwing * 0.65;
    let hy = ey + 4.2 * d + shoulderPitch * 0.3 + elbowLift * 0.85;

    let armSx = sx;
    let armSy = sy;
    if (isBowEquipped) {
      armSx = hipXBase + openTorsoTop - 1.0 * d + torsoLean + torsoOpen * 0.4;
      armSy = shoulderY + 2.0 * d;
      const aimFactor = 1 - bowPitch / 0.68;
      const reachX = (2.8 + aimFactor * 5.8) * d;
      const dropY = (8.0 - aimFactor * 9.0) * d;
      ex = armSx + reachX * 0.52;
      ey = armSy + dropY * 0.55;
      hx = armSx + reachX;
      hy = armSy + dropY;
    }

    const sleeveS = useGear && eq.slots.chest.active ? tier.gearShadow : b.tunicShadow;
    const sleeveM = useGear && eq.slots.chest.active ? tier.gearMid : b.tunicMid;
    const sleeveH = useGear && eq.slots.chest.active ? tier.gearHi : b.tunicHi;

    roBuffer.drawTaperedLimb(armSx, armSy, ex, ey, 2.4 * d, 2.0 * d, sleeveS, sleeveM, sleeveH);
    roBuffer.drawTaperedLimb(ex, ey, hx, hy, 1.8 * d, 1.6 * d, b.skinShadow, b.skinMid, b.skinHi);

    if (useGear && eq.slots.chest.active && eq.slots.chest.pauldrons) {
      roBuffer.fillEllipse(armSx - 0.5 * d, armSy - 0.5 * d, 3.6 * d, 3.0 * d, tier.gearShadow, tier.gearMid, tier.gearHi);
      if (d >= 1.5) {
        roBuffer.fillEllipse(armSx - 0.5 * d, armSy - 0.2 * d, 2.2 * d, 1.4 * d, tier.trimShadow, tier.trimMid, tier.trimHi);
      }
    }

    if (useGear && eq.slots.weapon.active) {
      const wpn = eq.slots.weapon.item;
      const dirX = Math.sin(weaponRot);
      const dirY = -Math.cos(weaponRot);

      if (wpn === 'broadsword') {
        const tipX = hx + dirX * 15 * d;
        const tipY = hy + dirY * 15 * d;
        roBuffer.drawTaperedLimb(hx, hy, tipX, tipY, 1.7 * d, 0.7 * d, tier.weaponShadow, tier.weaponMid, tier.weaponHi);
        roBuffer.drawTaperedLimb(hx - dirY * 2.6 * d, hy + dirX * 2.6 * d, hx + dirY * 2.6 * d, hy - dirX * 2.6 * d, 1.1 * d, 1.1 * d, tier.trimShadow, tier.trimHi, tier.trimHi);
      } else if (wpn === 'mace') {
        const tipX = hx + dirX * 12 * d;
        const tipY = hy + dirY * 12 * d;
        roBuffer.drawTaperedLimb(hx, hy, tipX, tipY, 1.1 * d, 1.1 * d, b.bootShadow, b.bootMid, b.bootHi);
        roBuffer.fillEllipse(tipX, tipY, 2.8 * d, 2.8 * d, tier.weaponShadow, tier.weaponMid, tier.weaponHi);
      } else if (wpn === 'arcane_staff' || wpn === 'bone_scythe') {
        const botX = hx - dirX * 6 * d;
        const botY = hy - dirY * 6 * d;
        const topX = hx + dirX * 14 * d;
        const topY = hy + dirY * 14 * d;
        roBuffer.drawTaperedLimb(botX, botY, topX, topY, 1.1 * d, 1.1 * d, b.bootShadow, b.bootMid, b.bootHi);
        if (wpn === 'bone_scythe') {
          roBuffer.drawTaperedLimb(topX, topY, topX + 7 * d, topY + 3 * d, 1.6 * d, 0.5 * d, tier.weaponShadow, tier.weaponMid, tier.weaponHi);
        } else {
          roBuffer.fillEllipse(topX, topY, 2.6 * d, 2.6 * d, tier.trimShadow, tier.trimMid, tier.trimHi);
        }
      } else if (wpn === 'recurve_bow') {
        const flex = Math.max(0, bowDrawPull) * 1.9 * d;
        const cosP = Math.cos(bowPitch);
        const sinP = Math.sin(bowPitch);
        const ux = cosP;
        const uy = sinP;
        const px = sinP;
        const py = -cosP;

        const limbCurveBack = (2.6 + flex * 0.55) * d;
        const limbHalfSpan = (8.6 - flex * 0.45) * d;

        const gripX = hx + ux * 0.8 * d;
        const gripY = hy + uy * 0.8 * d;

        const topTipX = gripX + px * limbHalfSpan - ux * limbCurveBack;
        const topTipY = gripY + py * limbHalfSpan - uy * limbCurveBack;
        const botTipX = gripX - px * limbHalfSpan - ux * limbCurveBack;
        const botTipY = gripY - py * limbHalfSpan - uy * limbCurveBack;
        const bowArcX = gripX + ux * (1.8 + flex * 0.25) * d;
        const bowArcY = gripY + uy * (1.8 + flex * 0.25) * d;

        roBuffer.drawTaperedLimb(bowArcX + px * 1.8 * d, bowArcY + py * 1.8 * d, topTipX, topTipY, 1.3 * d, 0.65 * d, tier.weaponShadow, tier.weaponMid, tier.weaponHi);
        roBuffer.drawTaperedLimb(bowArcX - px * 1.8 * d, bowArcY - py * 1.8 * d, botTipX, botTipY, 1.3 * d, 0.65 * d, tier.weaponShadow, tier.weaponMid, tier.weaponHi);
        roBuffer.drawTaperedLimb(bowArcX + px * 2.0 * d, bowArcY + py * 2.0 * d, bowArcX - px * 2.0 * d, bowArcY - py * 2.0 * d, 1.45 * d, 1.45 * d, tier.trimShadow, tier.trimMid, tier.trimHi);

        const strX = anim._bowStringHandX !== undefined ? anim._bowStringHandX : (topTipX + botTipX) * 0.5;
        const strY = anim._bowStringHandY !== undefined ? anim._bowStringHandY : (topTipY + botTipY) * 0.5;
        roBuffer.drawTaperedLimb(topTipX, topTipY, strX, strY, 0.45 * d, 0.45 * d, '#cbd5e1', '#f8fafc', '#ffffff');
        roBuffer.drawTaperedLimb(strX, strY, botTipX, botTipY, 0.45 * d, 0.45 * d, '#cbd5e1', '#f8fafc', '#ffffff');
      } else if (wpn === 'daggers') {
        const tipX = hx + dirX * 9.5 * d;
        const tipY = hy + dirY * 9.5 * d;
        roBuffer.drawTaperedLimb(hx, hy, tipX, tipY, 1.3 * d, 0.35 * d, tier.weaponShadow, tier.weaponMid, tier.weaponHi);
      }
    }
  };

  if (isBack) {
    drawMainArm();
    drawOffArm();
  } else if (isBowEquipped) {
    drawOffArm();
    drawMainArm();
  } else if (activeHand === 1 && (anim.state === 'windup' || anim.state === 'action')) {
    drawMainArm();
    drawOffArm();
  } else {
    drawMainArm();
  }

  // 7. Arrow / Spell Effect (Melee relies purely on arm & weapon kinematics)
  if (slashArc > 0.05) {
    const arcHex = anim.actionKind === 'spell' ? tier.trimHi : tier.weaponHi;
    if (isBowEquipped && anim.actionKind === 'melee') {
      const releaseProg = 1 - slashArc;
      const tailX = hipXBase + (15 + releaseProg * 14) * d;
      const tipX = tailX + 7.5 * d;
      const arrowY = shoulderY - 1 * d;

      roBuffer.drawTaperedLimb(tailX, arrowY, tipX, arrowY, 0.55 * d, 0.55 * d, b.bootShadow, b.bootHi, '#fde68a');
      roBuffer.drawTaperedLimb(tailX - 1.2 * d, arrowY - 1.1 * d, tailX + 0.8 * d, arrowY, 0.55 * d, 0.45 * d, tier.trimShadow, tier.trimHi, '#ffffff');
      roBuffer.drawTaperedLimb(tailX - 1.2 * d, arrowY + 1.1 * d, tailX + 0.8 * d, arrowY, 0.55 * d, 0.45 * d, tier.trimShadow, tier.trimHi, '#ffffff');
      roBuffer.drawTaperedLimb(tipX - 1.4 * d, arrowY - 1.0 * d, tipX + 1.6 * d, arrowY, 0.8 * d, 0.25 * d, tier.weaponShadow, arcHex, '#ffffff');
      roBuffer.drawTaperedLimb(tipX - 1.4 * d, arrowY + 1.0 * d, tipX + 1.6 * d, arrowY, 0.8 * d, 0.25 * d, tier.weaponShadow, arcHex, '#ffffff');
    } else if (anim.actionKind === 'spell') {
      roBuffer.fillEllipse(hipXBase + 11 * d, shoulderY + 1 * d, 4.5 * slashArc * d, 6.5 * slashArc * d, tier.trimMid, arcHex, '#ffffff');
    }
  }

  // 8. 1px Warm Sepia Pixel Outline & Horizontal Flip for West-Facing
  roBuffer.applyOutline('#231b24');
  const baked = roBuffer.commit();

  if (anim.facingX < 0) {
    const { canvas: flipCanvas, ctx: fctx } = getFlipCanvas(bufW, bufH);
    fctx.imageSmoothingEnabled = false;
    fctx.clearRect(0, 0, bufW, bufH);
    fctx.translate(bufW, 0);
    fctx.scale(-1, 1);
    fctx.drawImage(baked, 0, 0);
    fctx.setTransform(1, 0, 0, 1, 0, 0);
    return flipCanvas;
  }
  return baked;
}

export function invalidateEntityRigCache(entity) {
  if (!entity) return;
  entity._rigCacheKey = '';
}

/**
 * Multi-entity safe draw call for Antigravity's main isometric render loop.
 * Copies the shared scratch buffer into entity._rigCanvas so multiple units never clobber each other.
 */
export function renderEntityRig(ctx, entity, screenX, screenY, zoom = 2, density = 2, options = {}) {
  if (!ctx || !entity?.rigProfile || !entity?.rigAnim) return;
  const scratch = bakeROCharacter(entity.rigProfile, entity.rigAnim, density);

  if (!entity._rigCanvas) {
    entity._rigCanvas = document.createElement('canvas');
    entity._rigCtx = entity._rigCanvas.getContext('2d');
  }
  if (entity._rigCanvas.width !== scratch.width || entity._rigCanvas.height !== scratch.height) {
    entity._rigCanvas.width = scratch.width;
    entity._rigCanvas.height = scratch.height;
  }

  entity._rigCtx.imageSmoothingEnabled = false;
  entity._rigCtx.clearRect(0, 0, scratch.width, scratch.height);
  entity._rigCtx.drawImage(scratch, 0, 0);

  const scale = zoom * (2 / density);
  const dw = Math.round(entity._rigCanvas.width * scale);
  const dh = Math.round(entity._rigCanvas.height * scale);
  const sx = Math.round(screenX);
  const sy = Math.round(screenY);

  ctx.save();
  ctx.imageSmoothingEnabled = false;

  if (options.drawShadow !== false) {
    const shScale = Math.max(0.65, 1 - (entity.zHeight || 0) * 0.015);
    ctx.fillStyle = 'rgba(8, 6, 12, 0.44)';
    ctx.beginPath();
    ctx.ellipse(
      sx,
      sy + 2,
      Math.round(dw * 0.22 * shScale),
      Math.round(dh * 0.075 * shScale),
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();
  }

  const drawX = Math.round(sx - dw * 0.5);
  const drawY = Math.round(sy - dh * 0.88 - (entity.zHeight || 0));

  if (entity.rigAnim.stealth || options.stealth) {
    ctx.globalAlpha = 0.52;
  }

  if (options.dash || (entity.rigAnim.dashTimer || 0) > 0) {
    ctx.save();
    ctx.globalAlpha *= 0.28;
    ctx.drawImage(entity._rigCanvas, drawX - Math.round((entity.rigAnim.facingX || 1) * 10 * zoom), drawY, dw, dh);
    ctx.restore();
  }

  if (entity.rigAnim.spinTimer > 0 && entity.rigAnim.spinType === 'horizontal') {
    const spinFrac = Math.min(1, Math.max(0, 1 - entity.rigAnim.spinTimer / Math.max(0.05, entity.rigAnim.spinDur || 0.26)));
    const cosSpin = Math.cos(spinFrac * Math.PI * 2);
    const sxSpin = (cosSpin >= 0 ? 1 : -1) * Math.max(0.32, Math.abs(cosSpin));
    ctx.save();
    ctx.translate(sx, sy);
    ctx.scale(sxSpin, 1);
    ctx.drawImage(entity._rigCanvas, Math.round(-dw * 0.5), Math.round(-dh * 0.88 - (entity.zHeight || 0)), dw, dh);
    ctx.restore();
  } else {
    ctx.drawImage(entity._rigCanvas, drawX, drawY, dw, dh);
  }

  if (options.stun || (entity.rigAnim.stunTimer || 0) > 0) {
    const tClock = options.time || 0;
    const starY = drawY + Math.round(dh * 0.14);
    for (let i = 0; i < 2; i++) {
      const ang = tClock * 5.2 + i * Math.PI;
      const stx = Math.round(sx + Math.cos(ang) * Math.round(14 * zoom));
      const sty = Math.round(starY + Math.sin(ang) * Math.round(4 * zoom));
      ctx.fillStyle = '#231b24';
      ctx.fillRect(stx - 2, sty - 2, 5, 5);
      ctx.fillStyle = i === 0 ? '#fde047' : '#ffffff';
      ctx.fillRect(stx - 1, sty - 1, 3, 3);
    }
  }

  ctx.restore();
}

export const drawProceduralCharacter = renderEntityRig;

export function drawProceduralHeroThumb(canvas, classId, customProfile = null) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const profile = customProfile || cloneClassProfile(classId);
  profile.equipment.enabled = true;
  const anim = createRigAnimState();
  const baked = bakeROCharacter(profile, anim, 2);
  if (!baked) return;

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingEnabled = false;
  const pad = 2;
  const avail = Math.min(canvas.width, canvas.height) - pad * 2;
  const fit = Math.min(avail / baked.width, avail / baked.height);
  const dw = Math.max(1, Math.round(baked.width * fit));
  const dh = Math.max(1, Math.round(baked.height * fit));
  const dx = Math.floor((canvas.width - dw) / 2);
  const dy = Math.floor((canvas.height - dh) / 2);
  ctx.drawImage(baked, 0, 0, baked.width, baked.height, dx, dy, dw, dh);
}
