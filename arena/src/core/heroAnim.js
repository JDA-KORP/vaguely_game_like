/**
 * Pure Playable Hero Animation State Machine & 6-Frame Strip Contract
 *
 * Simulation-only module with zero browser, DOM, or raster globals.
 * Coordinates deterministic 6-frame strip selection:
 *   idle | walk_a | walk_b | windup | action | hit
 * plus 3-phase action timing (windup -> active release -> recover),
 * alternating melee combo state, discrete 4-beat stride steps, and facing.
 */

export const HERO_STRIP_FRAMES = Object.freeze([
  'idle',
  'walk_a',
  'walk_b',
  'windup',
  'action',
  'hit',
]);

export const HERO_STRIP_FRAME_INDEX = Object.freeze({
  idle: 0,
  walk_a: 1,
  walk_b: 2,
  windup: 3,
  action: 4,
  hit: 5,
});

export const HERO_ANIM_TIMINGS = Object.freeze({
  attack: Object.freeze({ windup: 0.085, active: 0.135, recover: 0.120 }),
  cast: Object.freeze({ windup: 0.110, active: 0.160, recover: 0.135 }),
  spin: Object.freeze({ windup: 0.050, active: 0.260, recover: 0.100 }),
  backstep: Object.freeze({ windup: 0, active: 0, recover: 0.170 }),
  overhead_slam: Object.freeze({ windup: 0.140, active: 0.180, recover: 0.160 }),
  shield_thrust: Object.freeze({ windup: 0.080, active: 0.170, recover: 0.130 }),
  bow_draw: Object.freeze({ windup: 0.130, active: 0.135, recover: 0.115 }),
  war_cry: Object.freeze({ windup: 0.080, active: 0.240, recover: 0.140 }),
  channel_hover: Object.freeze({ windup: 0.110, active: 0.280, recover: 0.150 }),
  ground_plant: Object.freeze({ windup: 0.095, active: 0.170, recover: 0.125 }),
  flurry_cross: Object.freeze({ windup: 0.060, active: 0.220, recover: 0.110 }),
  throw_cast: Object.freeze({ windup: 0.090, active: 0.145, recover: 0.115 }),
});

export const HERO_SKILL_STANCES = Object.freeze([
  'lunge_forward',
  'cast_raise',
  'spin_360',
  'backstep',
  'overhead_slam',
  'shield_thrust',
  'bow_draw',
  'war_cry',
  'channel_hover',
  'ground_plant',
  'flurry_cross',
  'throw_cast',
]);

const CAST_STANCES = new Set(['cast', 'war_cry', 'channel_hover', 'ground_plant']);

function clampSpeedMult(mult) {
  const m = Number.isFinite(mult) && mult > 0 ? mult : 1;
  return m < 0.65 ? 0.65 : m > 1.35 ? 1.35 : m;
}

/**
 * Resolves isometric horizontal mirror facing from a world aim/move vector.
 * @param {number} facingX
 * @param {number} facingY
 * @returns {{ flip: boolean, dir: -1 | 1 }}
 */
export function resolveHeroFacing(facingX, facingY) {
  const flip = (facingX - facingY) < 0;
  return { flip, dir: flip ? -1 : 1 };
}

/**
 * Deterministically maps high-level simulation state onto the 6-frame strip contract.
 * @param {string} state
 * @param {number} [strideStep=0]
 * @param {number} [phaseT=0]
 * @returns {'idle'|'walk_a'|'walk_b'|'windup'|'action'|'hit'}
 */
export function resolveStripFrameFromState(state, strideStep = 0, phaseT = 0) {
  if (state === 'windup') return 'windup';
  if (state === 'strike' || state === 'cast' || state === 'attack' || state === 'dash') {
    return 'action';
  }
  if (state === 'recover') {
    return phaseT < 0.55 ? 'action' : 'idle';
  }
  if (state === 'hit' || state === 'hitstun' || state === 'stun') {
    return 'hit';
  }
  if (state === 'walk' || state === 'move') {
    const beat = (((strideStep || 0) % 4) + 4) % 4;
    if (beat === 0) return 'walk_a';
    if (beat === 2) return 'walk_b';
    return 'idle';
  }
  return 'idle';
}

/**
 * Initializes all animation state, strip index, and lunge fields on a hero actor.
 * @param {object} actor
 * @returns {object}
 */
export function initHeroAnimState(actor) {
  if (!actor || typeof actor !== 'object') return actor;
  actor.motionState = 'idle';
  actor.motionAction = 'none';
  actor.motionStance = 'none';
  actor.motionTimer = 0;
  actor.motionDur = 0.2;
  actor.motionPhaseT = 0;
  actor.comboStep = 0;
  actor.strideStep = 0;
  actor.facingDir = actor.flip ? -1 : 1;
  actor.animFrame = 'idle';
  actor.animFrameIndex = HERO_STRIP_FRAME_INDEX.idle;
  actor.pendingLungeX = 0;
  actor.pendingLungeY = 0;
  actor.pendingLungeDur = 0;
  actor.lungeDur = HERO_ANIM_TIMINGS.attack.active;
  actor.spinDur = HERO_ANIM_TIMINGS.spin.active;
  actor.actionSpeedScale = 1;
  return actor;
}

/**
 * Begins an anticipation -> release -> recover action sequence on an actor.
 * Visual forward lunge waits until windup completes so anticipation reads clearly.
 * @param {object} actor
 * @param {string} motion - Any stance in HERO_SKILL_STANCES
 * @param {{ x: number, y: number }} [dir]
 * @param {{ atkSpeedMult?: number }} [options]
 */
export function startHeroActionMotion(actor, motion, dir = { x: 1, y: 0 }, options = {}) {
  if (!actor) return;
  const speedScale = 1 / clampSpeedMult(options.atkSpeedMult);
  actor.actionSpeedScale = speedScale;
  actor.motionStance = motion || 'lunge_forward';

  if (motion === 'lunge_forward') {
    const t = HERO_ANIM_TIMINGS.attack;
    const windupDur = Math.max(0.05, t.windup * speedScale);
    const activeDur = Math.max(0.08, t.active * speedScale);
    actor.motionAction = 'attack';
    actor.motionState = 'windup';
    actor.motionDur = windupDur;
    actor.motionTimer = windupDur;
    actor.motionPhaseT = 0;
    actor.comboStep = ((actor.comboStep || 0) + 1) % 2;
    actor.castRaiseTimer = 0;
    actor.lungeTimer = 0;
    actor.pendingLungeX = (dir?.x || 0) * 0.36;
    actor.pendingLungeY = (dir?.y || 0) * 0.36;
    actor.pendingLungeDur = activeDur;
  } else if (motion === 'cast_raise') {
    const t = HERO_ANIM_TIMINGS.cast;
    const windupDur = Math.max(0.06, t.windup * speedScale);
    const activeDur = Math.max(0.09, t.active * speedScale);
    actor.motionAction = 'cast';
    actor.motionState = 'windup';
    actor.motionDur = windupDur;
    actor.motionTimer = windupDur;
    actor.motionPhaseT = 0;
    actor.castRaiseTimer = windupDur + activeDur;
    actor.lungeTimer = 0;
    actor.pendingLungeX = 0;
    actor.pendingLungeY = 0;
    actor.pendingLungeDur = 0;
  } else if (motion === 'spin_360') {
    const t = HERO_ANIM_TIMINGS.spin;
    const windupDur = Math.max(0.04, t.windup * speedScale);
    const activeDur = Math.max(0.16, t.active * speedScale);
    actor.motionAction = 'spin';
    actor.motionState = 'windup';
    actor.motionDur = windupDur;
    actor.motionTimer = windupDur;
    actor.motionPhaseT = 0;
    actor.castRaiseTimer = 0;
    actor.spinTimer = 0;
    actor.spinType = 'horizontal';
    actor.spinDur = activeDur;
    actor.lungeTimer = 0;
    actor.pendingLungeX = 0;
    actor.pendingLungeY = 0;
    actor.pendingLungeDur = 0;
  } else if (motion === 'backstep') {
    const t = HERO_ANIM_TIMINGS.backstep;
    actor.motionAction = 'backstep';
    actor.motionState = 'recover';
    actor.motionDur = t.recover;
    actor.motionTimer = t.recover;
    actor.motionPhaseT = 0;
    actor.castRaiseTimer = 0;
    actor.pendingLungeX = 0;
    actor.pendingLungeY = 0;
    actor.pendingLungeDur = 0;
  } else if (HERO_ANIM_TIMINGS[motion]) {
    const t = HERO_ANIM_TIMINGS[motion];
    const windupDur = Math.max(0.045, t.windup * speedScale);
    const activeDur = Math.max(0.10, t.active * speedScale);
    actor.motionAction = motion;
    actor.motionState = 'windup';
    actor.motionDur = windupDur;
    actor.motionTimer = windupDur;
    actor.motionPhaseT = 0;
    actor.comboStep = ((actor.comboStep || 0) + 1) % 2;
    actor.castRaiseTimer = CAST_STANCES.has(motion) ? windupDur + activeDur : 0;
    actor.lungeTimer = 0;

    // Stance-tuned micro-lunge impulse on active release
    const lungeMag =
      motion === 'overhead_slam'
        ? 0.44
        : motion === 'shield_thrust'
          ? 0.48
          : motion === 'flurry_cross'
            ? 0.34
            : motion === 'throw_cast'
              ? 0.22
              : 0;
    actor.pendingLungeX = (dir?.x || 0) * lungeMag;
    actor.pendingLungeY = (dir?.y || 0) * lungeMag;
    actor.pendingLungeDur = lungeMag > 0 ? activeDur : 0;
  }

  actor.animFrame = resolveStripFrameFromState(actor.motionState, actor.strideStep || 0, 0);
  actor.animFrameIndex = HERO_STRIP_FRAME_INDEX[actor.animFrame] ?? 0;
}

function resolveLocomotionState(actor) {
  if ((actor.hitFlash || 0) > 0) return 'hit';
  if ((actor.stunTimer || 0) > 0) return 'stun';
  if ((actor.dashTimer || 0) > 0) return 'dash';
  if ((actor.walkPhase || 0) > 0) return 'walk';
  return 'idle';
}

/**
 * Advances active animation timers, phase transitions, discrete stride, and 6-frame strip indices.
 * @param {object} actor
 * @param {number} dt
 */
export function tickHeroAnimState(actor, dt) {
  if (!actor) return;

  const wp = actor.walkPhase || 0;
  actor.strideStep =
    wp > 0
      ? Math.floor((((wp % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) / (Math.PI * 2) * 4) % 4
      : 0;
  actor.facingDir = actor.flip ? -1 : 1;

  if ((actor.motionTimer || 0) > 0) {
    actor.motionTimer = Math.max(0, actor.motionTimer - dt);
    if (actor.motionTimer === 0) {
      const scale = actor.actionSpeedScale || 1;
      const action = actor.motionAction || 'none';
      const timingDef = HERO_ANIM_TIMINGS[action] || HERO_ANIM_TIMINGS.attack;

      if (actor.motionState === 'windup') {
        if (CAST_STANCES.has(action)) {
          const dur = Math.max(0.09, timingDef.active * scale);
          actor.motionState = 'cast';
          actor.motionDur = dur;
          actor.motionTimer = dur;
        } else if (action === 'spin') {
          const dur = Math.max(0.16, HERO_ANIM_TIMINGS.spin.active * scale);
          actor.motionState = 'strike';
          actor.motionDur = dur;
          actor.motionTimer = dur;
          actor.spinTimer = dur;
          actor.spinDur = dur;
          actor.spinType = 'horizontal';
        } else {
          const dur = Math.max(0.08, timingDef.active * scale);
          actor.motionState = 'strike';
          actor.motionDur = dur;
          actor.motionTimer = dur;
          if ((actor.pendingLungeDur || 0) > 0) {
            actor.lungeTimer = actor.pendingLungeDur;
            actor.lungeDur = actor.lungeTimer;
            actor.lungeX = actor.pendingLungeX || 0;
            actor.lungeY = actor.pendingLungeY || 0;
          }
          actor.pendingLungeX = 0;
          actor.pendingLungeY = 0;
          actor.pendingLungeDur = 0;
        }
      } else if (actor.motionState === 'strike' || actor.motionState === 'cast') {
        const recDur = Math.max(0.08, timingDef.recover * scale);
        actor.motionState = 'recover';
        actor.motionDur = recDur;
        actor.motionTimer = recDur;
      } else {
        actor.motionAction = 'none';
        actor.motionStance = 'none';
        actor.motionState = resolveLocomotionState(actor);
      }
    }
  } else {
    actor.motionAction = 'none';
    actor.motionStance = 'none';
    actor.motionState = resolveLocomotionState(actor);
  }

  const dur = actor.motionDur > 0 ? actor.motionDur : 0.2;
  actor.motionPhaseT =
    actor.motionTimer > 0 ? Math.max(0, Math.min(1, 1 - actor.motionTimer / dur)) : 0;
  actor.animFrame = resolveStripFrameFromState(
    actor.motionState,
    actor.strideStep,
    actor.motionPhaseT
  );
  actor.animFrameIndex = HERO_STRIP_FRAME_INDEX[actor.animFrame] ?? 0;
}
