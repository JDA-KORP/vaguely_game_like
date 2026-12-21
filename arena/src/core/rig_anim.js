export function createRigAnimState() {
  return {
    state: 'idle',
    facingX: 1,
    facingY: 1,
    idlePhase: 0,
    walkPhase: 0,
    actionKind: 'melee',
    actionTimer: 0,
    actionDuration: 0.35,
    windupSplit: 0.36,
    comboHand: 0,
    hitTimer: 0,
    plumeLag: 0,
    dashTimer: 0,
    stunTimer: 0,
    stealth: false,
    spinTimer: 0,
    spinDur: 0.26,
    spinType: null,
    _bowStringHandX: undefined,
    _bowStringHandY: undefined,
  };
}

export function setRigFacing(anim, dx, dy) {
  if (!anim) return;
  if (Math.abs(dx) > 0.05) anim.facingX = dx > 0 ? 1 : -1;
  if (Math.abs(dy) > 0.05) anim.facingY = dy > 0 ? 1 : -1;
}

export function triggerRigAttack(anim, kind = 'melee', windupSec = 0.13, swingSec = 0.22) {
  if (!anim) return;
  if (kind === 'melee') {
    anim.comboHand = anim.comboHand === 0 ? 1 : 0;
  }
  anim.actionKind = kind;
  anim.actionTimer = 0;
  anim.actionDuration = Math.max(0.12, windupSec + swingSec);
  anim.windupSplit = Math.max(0.18, Math.min(0.65, windupSec / anim.actionDuration));
  anim.state = 'windup';
}

export function triggerRigHit(anim) {
  if (!anim) return;
  anim.hitTimer = 0.26;
  if (anim.state === 'idle' || anim.state === 'walk') {
    anim.state = 'hit';
  }
}

export function stepRigAnimState(anim, dt, vx, vy, walkFreq = 10.5) {
  if (!anim) return;
  const speed = Math.hypot(vx, vy);
  if (anim.state !== 'windup' && anim.state !== 'action') {
    if (Math.abs(vx) > 0.05) anim.facingX = vx > 0 ? 1 : -1;
    if (Math.abs(vy) > 0.05) anim.facingY = vy > 0 ? 1 : -1;
  }

  anim.idlePhase += dt * 3.4;
  if (anim.hitTimer > 0) {
    anim.hitTimer = Math.max(0, anim.hitTimer - dt);
  }
  if (anim.dashTimer > 0) {
    anim.dashTimer = Math.max(0, anim.dashTimer - dt);
  }
  if (anim.stunTimer > 0) {
    anim.stunTimer = Math.max(0, anim.stunTimer - dt);
  }
  if (anim.spinTimer > 0) {
    anim.spinTimer = Math.max(0, anim.spinTimer - dt);
  }

  const targetLag = speed > 0.05 ? -anim.facingX * 0.85 : Math.sin(anim.idlePhase * 0.8) * 0.2;
  anim.plumeLag += (targetLag - anim.plumeLag) * Math.min(1, dt * 10);

  if (anim.state === 'windup' || anim.state === 'action') {
    anim.actionTimer += dt;
    const prog = anim.actionTimer / Math.max(0.001, anim.actionDuration);
    if (prog >= 1) {
      anim.state = speed > 0.05 ? 'walk' : 'idle';
      anim.actionTimer = 0;
    } else if (prog >= anim.windupSplit) {
      anim.state = 'action';
    }
    return;
  }

  if (anim.hitTimer > 0) {
    anim.state = 'hit';
    return;
  }

  if (speed > 0.05) {
    anim.state = 'walk';
    anim.walkPhase += dt * walkFreq;
  } else {
    anim.state = 'idle';
    anim.walkPhase = 0;
  }
}
