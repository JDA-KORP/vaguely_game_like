/**
 * Unified Socket Manifest Loader, Strict Validator, Fast Index & Legacy Pin Migration
 *
 * Replaces legacy separate front/back anchor pin arrays (`headAnchors`, `backHeadAnchors`,
 * `torsoAnchors`, `backTorsoAnchors`, `handAnchors`, `backHandAnchors`) with a single
 * unified manifest keyed by `(buildId, animName, frameIndex)`.
 */

import {
  EQUIPMENT_SLOT_IDS,
  RIG_BONE_IDS,
  SOCKET_LAYERS,
  SLOT_DEFAULT_BONE,
  type AnimName,
  type BoneId,
  type BonePose,
  type BuildProfile,
  type EquipmentSlotId,
  type JointPivotSpec,
  type LegacyAnchorPoint,
  type LegacyHandPair,
  type LegacyHeroSpec,
  type LegacyMigrationOptions,
  type ManifestValidationIssue,
  type ManifestValidationResult,
  type RigFrameData,
  type SlotTransform,
  type SocketLayer,
  type UnifiedSocketManifest,
} from './types';

const VALID_BONES = new Set<string>(RIG_BONE_IDS);
const VALID_SLOTS = new Set<string>(EQUIPMENT_SLOT_IDS);
const VALID_LAYERS = new Set<string>(SOCKET_LAYERS);

/**
 * Default joint-aligned pivots (normalized texture fractions `[0..1]`, NOT arbitrary centers).
 * - head: brow/crown base joint
 * - chest: sternum/collar root joint
 * - mantle: neck clasp / upper trapezius joint
 * - sleeve_l / sleeve_r: shoulder ball-joint socket at top of upper arm
 * - weapon: hilt grip tang (bottom-left grip for diagonal melee art)
 * - shield: forearm strap center-inside joint
 */
export const DEFAULT_SLOT_PIVOTS: Readonly<Record<EquipmentSlotId, JointPivotSpec>> = Object.freeze({
  head: { x: 0.5, y: 0.82, unit: 'norm' },
  chest: { x: 0.5, y: 0.16, unit: 'norm' },
  mantle: { x: 0.5, y: 0.14, unit: 'norm' },
  sleeve_l: { x: 0.5, y: 0.14, unit: 'norm' },
  sleeve_r: { x: 0.5, y: 0.14, unit: 'norm' },
  weapon: { x: 0.22, y: 0.78, unit: 'norm' },
  shield: { x: 0.5, y: 0.5, unit: 'norm' },
});

// ---------------------------------------------------------------------------
// 1. Strict Manifest Validator
// ---------------------------------------------------------------------------

export class SocketManifestValidationError extends Error {
  public readonly issues: readonly ManifestValidationIssue[];

  constructor(issues: readonly ManifestValidationIssue[]) {
    const summary = issues
      .filter((i) => i.severity === 'error')
      .slice(0, 8)
      .map((i) => `${i.path}: ${i.message}`)
      .join('; ');
    super(`Invalid unified socket manifest (${issues.length} issue(s)): ${summary}`);
    this.name = 'SocketManifestValidationError';
    this.issues = issues;
  }
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function isFiniteNum(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

function isPositiveNum(v: unknown): v is number {
  return isFiniteNum(v) && v > 0;
}

export function validateSocketManifest(raw: unknown): ManifestValidationResult {
  const errors: ManifestValidationIssue[] = [];
  const warnings: ManifestValidationIssue[] = [];

  const pushError = (path: string, message: string): void => {
    errors.push({ path, message, severity: 'error' });
  };
  const pushWarn = (path: string, message: string): void => {
    warnings.push({ path, message, severity: 'warning' });
  };

  if (!isRecord(raw)) {
    pushError('$', 'Manifest root must be a JSON object.');
    return { valid: false, errors, warnings, manifest: null };
  }

  if (raw.schemaVersion !== 1) {
    pushError('$.schemaVersion', `Expected schemaVersion === 1, received ${String(raw.schemaVersion)}.`);
  }

  if (!isPositiveNum(raw.referenceHeightPx)) {
    pushError('$.referenceHeightPx', 'referenceHeightPx must be a finite positive number.');
  }

  const declaredOverrides = new Set<string>();
  if (raw.textureOverrides !== undefined) {
    if (!isRecord(raw.textureOverrides)) {
      pushError('$.textureOverrides', 'textureOverrides must be a record of key -> asset string.');
    } else {
      for (const [k, v] of Object.entries(raw.textureOverrides)) {
        if (typeof v !== 'string' || !v.trim()) {
          pushError(`$.textureOverrides.${k}`, 'Override target must be a non-empty string.');
        } else {
          declaredOverrides.add(k);
        }
      }
    }
  }

  if (raw.slotPivots !== undefined) {
    if (!isRecord(raw.slotPivots)) {
      pushError('$.slotPivots', 'slotPivots must be an object keyed by EquipmentSlotId.');
    } else {
      for (const [slotKey, spec] of Object.entries(raw.slotPivots)) {
        if (!VALID_SLOTS.has(slotKey)) {
          pushWarn(`$.slotPivots.${slotKey}`, `Unknown equipment slot "${slotKey}".`);
          continue;
        }
        if (!isRecord(spec) || !isFiniteNum(spec.x) || !isFiniteNum(spec.y)) {
          pushError(`$.slotPivots.${slotKey}`, 'JointPivotSpec requires finite numeric x and y.');
        } else if (spec.unit !== undefined && spec.unit !== 'norm' && spec.unit !== 'px') {
          pushError(`$.slotPivots.${slotKey}.unit`, `Invalid pivot unit "${String(spec.unit)}".`);
        }
      }
    }
  }

  if (!isRecord(raw.builds) || Object.keys(raw.builds).length === 0) {
    pushError('$.builds', 'Manifest must define at least one build profile under builds.');
    return { valid: false, errors, warnings, manifest: null };
  }

  for (const [buildKey, buildVal] of Object.entries(raw.builds)) {
    const bp = `$.builds.${buildKey}`;
    if (!isRecord(buildVal)) {
      pushError(bp, 'BuildProfile must be an object.');
      continue;
    }
    if (buildVal.buildId !== buildKey) {
      pushWarn(`${bp}.buildId`, `buildId ("${String(buildVal.buildId)}") does not match map key "${buildKey}".`);
    }

    const positiveFields = [
      'torsoScaleX',
      'torsoScaleY',
      'torsoHeight',
      'upperArmLength',
      'forearmLength',
      'legLength',
    ] as const;
    for (const f of positiveFields) {
      if (!isPositiveNum(buildVal[f])) {
        pushError(`${bp}.${f}`, `${f} must be a finite positive number.`);
      }
    }

    const finiteFields = ['pelvisY', 'shoulderHalfWidth', 'shoulderY', 'neckY', 'hipHalfWidth'] as const;
    for (const f of finiteFields) {
      if (!isFiniteNum(buildVal[f])) {
        pushError(`${bp}.${f}`, `${f} must be a finite number.`);
      }
    }

    if (!isRecord(buildVal.animations) || Object.keys(buildVal.animations).length === 0) {
      pushError(`${bp}.animations`, 'BuildProfile must define at least one animation.');
      continue;
    }

    for (const [animName, framesVal] of Object.entries(buildVal.animations)) {
      const ap = `${bp}.animations.${animName}`;
      if (!Array.isArray(framesVal) || framesVal.length === 0) {
        pushError(ap, 'Animation must be a non-empty array of RigFrameData.');
        continue;
      }

      const seenIndices = new Set<number>();
      for (let i = 0; i < framesVal.length; i++) {
        const frame = framesVal[i];
        const fp = `${ap}[${i}]`;
        if (!isRecord(frame)) {
          pushError(fp, 'Frame entry must be an object.');
          continue;
        }
        if (!Number.isInteger(frame.frameIndex) || (frame.frameIndex as number) < 0) {
          pushError(`${fp}.frameIndex`, 'frameIndex must be a non-negative integer.');
        } else {
          const fi = frame.frameIndex as number;
          if (seenIndices.has(fi)) {
            pushError(`${fp}.frameIndex`, `Duplicate frameIndex ${fi} in animation "${animName}".`);
          }
          seenIndices.add(fi);
          if (fi !== i) {
            pushWarn(`${fp}.frameIndex`, `frameIndex ${fi} differs from array index ${i}.`);
          }
        }

        // Validate optional bone transforms
        if (!isRecord(frame.bones)) {
          pushError(`${fp}.bones`, 'bones must be an object keyed by BoneId.');
        } else {
          for (const [boneKey, poseVal] of Object.entries(frame.bones)) {
            const bonePath = `${fp}.bones.${boneKey}`;
            if (!VALID_BONES.has(boneKey)) {
              pushError(bonePath, `Unknown boneId "${boneKey}".`);
              continue;
            }
            if (!isRecord(poseVal)) {
              pushError(bonePath, 'BonePose must be an object.');
              continue;
            }
            for (const numField of ['x', 'y', 'rotation', 'scaleX', 'scaleY', 'zOrder'] as const) {
              if (poseVal[numField] !== undefined && !isFiniteNum(poseVal[numField])) {
                pushError(`${bonePath}.${numField}`, `${numField} must be a finite number.`);
              }
            }
            if (poseVal.layer !== undefined && !VALID_LAYERS.has(String(poseVal.layer))) {
              pushError(`${bonePath}.layer`, `layer must be 'back' | 'mid' | 'front'.`);
            }
            if (poseVal.textureOverride !== undefined) {
              if (typeof poseVal.textureOverride !== 'string' || !poseVal.textureOverride.trim()) {
                pushError(`${bonePath}.textureOverride`, 'textureOverride must be a non-empty string.');
              } else if (declaredOverrides.size > 0 && !declaredOverrides.has(poseVal.textureOverride)) {
                pushWarn(
                  `${bonePath}.textureOverride`,
                  `Override "${poseVal.textureOverride}" is not listed in manifest.textureOverrides.`,
                );
              }
            }
          }
        }

        // Validate unified equipment slots
        if (!isRecord(frame.slots)) {
          pushError(`${fp}.slots`, 'slots must be an object containing all 7 unified equipment slots.');
          continue;
        }
        for (const reqSlot of EQUIPMENT_SLOT_IDS) {
          const slotPath = `${fp}.slots.${reqSlot}`;
          const slotVal = frame.slots[reqSlot];
          if (!isRecord(slotVal)) {
            pushError(slotPath, `Missing required equipment slot "${reqSlot}".`);
            continue;
          }
          for (const numField of ['x', 'y', 'rotation', 'scaleX', 'scaleY'] as const) {
            if (!isFiniteNum(slotVal[numField])) {
              pushError(`${slotPath}.${numField}`, `${numField} must be a finite number.`);
            }
          }
          if (!VALID_LAYERS.has(String(slotVal.layer))) {
            pushError(
              `${slotPath}.layer`,
              `Invalid layer "${String(slotVal.layer)}"; expected 'back' | 'mid' | 'front'.`,
            );
          }
          if (slotVal.boneId !== undefined && !VALID_BONES.has(String(slotVal.boneId))) {
            pushError(`${slotPath}.boneId`, `Unknown override boneId "${String(slotVal.boneId)}".`);
          }
          for (const optNum of ['zOrder', 'pivotX', 'pivotY'] as const) {
            if (slotVal[optNum] !== undefined && !isFiniteNum(slotVal[optNum])) {
              pushError(`${slotPath}.${optNum}`, `${optNum} must be a finite number.`);
            }
          }
          if (slotVal.textureOverride !== undefined) {
            if (typeof slotVal.textureOverride !== 'string' || !slotVal.textureOverride.trim()) {
              pushError(`${slotPath}.textureOverride`, 'textureOverride must be a non-empty string.');
            } else if (declaredOverrides.size > 0 && !declaredOverrides.has(slotVal.textureOverride)) {
              pushWarn(
                `${slotPath}.textureOverride`,
                `Override "${slotVal.textureOverride}" is not listed in manifest.textureOverrides.`,
              );
            }
          }
        }
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    manifest: errors.length === 0 ? (raw as unknown as UnifiedSocketManifest) : null,
  };
}

// ---------------------------------------------------------------------------
// 2. Manifest Loader & O(1) `(buildId, animName, frameIndex)` Resolver
// ---------------------------------------------------------------------------

export async function loadSocketManifest(
  source: string | UnifiedSocketManifest,
  fetchImpl: typeof fetch = fetch,
): Promise<UnifiedSocketManifest> {
  let payload: unknown = source;
  if (typeof source === 'string') {
    const res = await fetchImpl(source);
    if (!res.ok) {
      throw new Error(`Failed to fetch unified socket manifest from "${source}" (HTTP ${res.status}).`);
    }
    payload = await res.json();
  }
  const result = validateSocketManifest(payload);
  if (!result.valid || !result.manifest) {
    throw new SocketManifestValidationError(result.errors);
  }
  return result.manifest;
}

export type ManifestFallbackReason = 'missing_build' | 'missing_anim' | 'missing_frame';

export interface ResolvedRigFrame {
  build: BuildProfile;
  animName: string;
  frameIndex: number;
  frame: RigFrameData;
  /** Non-null whenever the exact `(buildId, animName, frameIndex)` entry was missing and fell back. */
  fallbackReason?: ManifestFallbackReason;
}

/**
 * O(1) lookup index keyed by `(buildId, animName, frameIndex)` with deterministic fallback.
 */
export class SocketManifestStore {
  public readonly manifest: UnifiedSocketManifest;
  private readonly frameLookup = new Map<string, Map<string, Map<number, RigFrameData>>>();
  private readonly fallbackBuildId: string;

  constructor(manifest: UnifiedSocketManifest) {
    const check = validateSocketManifest(manifest);
    if (!check.valid || !check.manifest) {
      throw new SocketManifestValidationError(check.errors);
    }
    this.manifest = check.manifest;
    const buildIds = Object.keys(this.manifest.builds);
    this.fallbackBuildId = buildIds[0];

    for (const [buildId, build] of Object.entries(this.manifest.builds)) {
      const animMap = new Map<string, Map<number, RigFrameData>>();
      for (const [animName, frames] of Object.entries(build.animations)) {
        const idxMap = new Map<number, RigFrameData>();
        for (const frame of frames) {
          idxMap.set(frame.frameIndex, frame);
        }
        animMap.set(animName, idxMap);
      }
      this.frameLookup.set(buildId, animMap);
    }
  }

  public getBuild(buildId: string): BuildProfile {
    return this.manifest.builds[buildId] ?? this.manifest.builds[this.fallbackBuildId];
  }

  public getFrameCount(buildId: string, animName: AnimName): number {
    const build = this.getBuild(buildId);
    const list = build.animations[animName] ?? build.animations.idle;
    return list ? list.length : 0;
  }

  public resolve(buildId: string, animName: AnimName, frameIndex: number): ResolvedRigFrame {
    let fallbackReason: ManifestFallbackReason | undefined;
    const exactBuild = this.manifest.builds[buildId];
    if (!exactBuild) {
      fallbackReason = 'missing_build';
    }
    const build = exactBuild ?? this.manifest.builds[this.fallbackBuildId];
    const resolvedBuildId = build.buildId;
    const animMap = this.frameLookup.get(resolvedBuildId);

    let resolvedAnim = String(animName);
    let frames = build.animations[resolvedAnim];
    if (!frames || frames.length === 0) {
      fallbackReason = fallbackReason ?? 'missing_anim';
      // Strip `_back` suffix fallback before falling back to `idle`
      const baseAnim = resolvedAnim.endsWith('_back') ? resolvedAnim.slice(0, -5) : resolvedAnim;
      if (build.animations[baseAnim]?.length) {
        resolvedAnim = baseAnim;
        frames = build.animations[baseAnim];
      } else {
        resolvedAnim = build.animations.idle ? 'idle' : Object.keys(build.animations)[0];
        frames = build.animations[resolvedAnim];
      }
    }

    const idxMap = animMap?.get(resolvedAnim);
    const normalizedIdx = Math.max(0, Math.floor(frameIndex));
    const exact = idxMap?.get(normalizedIdx);
    if (exact) {
      return { build, animName: resolvedAnim, frameIndex: normalizedIdx, frame: exact, fallbackReason };
    }

    fallbackReason = fallbackReason ?? 'missing_frame';
    const wrapped = frames[normalizedIdx % frames.length];
    return {
      build,
      animName: resolvedAnim,
      frameIndex: wrapped.frameIndex,
      frame: wrapped,
      fallbackReason,
    };
  }
}

// ---------------------------------------------------------------------------
// 3. Migration Helper: Legacy Front/Back Pin Arrays -> Unified Bone/Socket Manifest
// ---------------------------------------------------------------------------

/**
 * Analytical 2-bone arm IK solver returning local shoulder rotation and elbow bend
 * relative to the parent bone (+Y downward rest orientation in 2D PixiJS coordinates).
 */
function solveArmChainAngles(
  shoulderX: number,
  shoulderY: number,
  handX: number,
  handY: number,
  upperLen: number,
  forearmLen: number,
  elbowBendSign: 1 | -1,
): { upperRot: number; forearmLocalRot: number; elbowX: number; elbowY: number } {
  const dx = handX - shoulderX;
  const dy = handY - shoulderY;
  const rawDist = Math.hypot(dx, dy);
  const minDist = Math.max(2, Math.abs(upperLen - forearmLen) + 1.5);
  const maxDist = Math.max(minDist + 1, upperLen + forearmLen - 0.5);
  const dist = Math.max(minDist, Math.min(maxDist, rawDist || minDist));

  // Base angle measured from +Y axis (downward resting arm = 0 rad)
  const targetAngleFromDown = Math.atan2(-dx, dy);

  const cosShoulder = Math.max(
    -1,
    Math.min(1, (upperLen * upperLen + dist * dist - forearmLen * forearmLen) / (2 * upperLen * dist)),
  );
  const shoulderDelta = Math.acos(cosShoulder) * elbowBendSign;
  const upperRot = targetAngleFromDown + shoulderDelta;

  const elbowX = shoulderX - Math.sin(upperRot) * upperLen;
  const elbowY = shoulderY + Math.cos(upperRot) * upperLen;

  const foreDx = handX - elbowX;
  const foreDy = handY - elbowY;
  const foreWorldRot = Math.atan2(-foreDx, foreDy);
  let forearmLocalRot = foreWorldRot - upperRot;
  while (forearmLocalRot > Math.PI) forearmLocalRot -= Math.PI * 2;
  while (forearmLocalRot < -Math.PI) forearmLocalRot += Math.PI * 2;

  return { upperRot, forearmLocalRot, elbowX, elbowY };
}

function round3(n: number): number {
  return Math.round(n * 1000) / 1000;
}

/**
 * Legacy 6-frame strip order (`HERO_STRIP_FRAMES`):
 *   0: idle
 *   1: walk_a
 *   2: walk_b
 *   3: windup
 *   4: action (strike)
 *   5: hit
 *
 * Maps cleanly to unified animation names with explicit frame indices:
 *   idle:   [strip 0]
 *   walk:   [strip 1, strip 0, strip 2, strip 0]  (4-beat walk_a -> idle -> walk_b -> idle cadence)
 *   windup: [strip 3]
 *   strike: [strip 4]
 *   hit:    [strip 5]
 */
const LEGACY_ANIM_STRIP_MAP: ReadonlyArray<readonly [animName: string, stripIndices: readonly number[]]> = [
  ['idle', [0]],
  ['walk', [1, 0, 2, 0]],
  ['windup', [3]],
  ['strike', [4]],
  ['hit', [5]],
];

function convertLegacyCoord(
  anchor: LegacyAnchorPoint | undefined,
  fallbackFx: number,
  fallbackFy: number,
  refSize: number,
  groundY: number,
  flipSign: 1 | -1,
): { x: number; y: number; rot: number; behind: boolean } {
  const fx = anchor?.fx ?? fallbackFx;
  const fy = anchor?.fy ?? fallbackFy;
  return {
    x: (fx - 0.5) * refSize * flipSign,
    y: fy * refSize - groundY,
    rot: (anchor?.rot ?? 0) * flipSign,
    behind: Boolean(anchor?.behind),
  };
}

/**
 * One-way migration helper converting legacy `HERO_REF_SPECS` (which relied on separate
 * front/back static pin lists like `headAnchors`/`backHeadAnchors` and `handAnchors`/`backHandAnchors`)
 * into a single unified bone/socket manifest keyed by `(buildId, animName, frameIndex)`.
 */
export function migrateLegacyHeroSpecsToManifest(
  legacySpecs: Record<string, LegacyHeroSpec>,
  options: LegacyMigrationOptions = {},
): UnifiedSocketManifest {
  const refSize = options.referenceSizePx ?? 160;
  const groundFracY = options.groundFracY ?? 0.93;
  const groundY = refSize * groundFracY;
  const includeBackViews = options.includeBackViews !== false;
  const defaultStrikeOverrides = options.defaultStrikeOverrides !== false;

  const builds: Record<string, BuildProfile> = {};

  for (const [buildId, spec] of Object.entries(legacySpecs)) {
    const clip = spec.bodyClip ?? {};
    const torsoW = clip.torsoW ?? 30;
    const shoulderW = clip.shoulderW ?? 42;
    const neckOff = clip.neckOff ?? -25;
    const waistOff = clip.waistOff ?? 26;
    const torsoHeight = Math.max(24, Math.abs(waistOff - neckOff));
    const torsoScaleX = round3(Math.max(0.72, Math.min(1.22, torsoW / 32)));
    const torsoScaleY = round3(Math.max(0.85, Math.min(1.15, torsoHeight / 51)));

    // Normalize all builds into unified +X-facing rig coordinates (eliminates baseFlip drift!)
    const flipSign: 1 | -1 = spec.baseFlip ? -1 : 1;

    const restTorso = convertLegacyCoord(spec.torsoAnchors?.[0], 0.5, 0.4, refSize, groundY, flipSign);
    const restHead = convertLegacyCoord(spec.headAnchors?.[0], 0.5, 0.17, refSize, groundY, flipSign);
    const pelvisY = round3(restTorso.y + torsoHeight * 0.44);
    const shoulderHalfWidth = round3(Math.max(11, shoulderW * 0.37));
    const shoulderY = round3(-torsoHeight * 0.84);
    const neckY = round3(restHead.y - pelvisY);
    const upperArmLength = round3(Math.max(16, torsoHeight * 0.38));
    const forearmLength = round3(Math.max(15, torsoHeight * 0.35));
    const hipHalfWidth = round3(Math.max(6, torsoW * 0.24));
    const legLength = round3(Math.max(28, Math.abs(pelvisY)));

    const animations: Record<string, RigFrameData[]> = {};

    const buildAnimFrames = (
      animName: string,
      stripIndices: readonly number[],
      isBackView: boolean,
    ): RigFrameData[] => {
      const headArr = isBackView && spec.backHeadAnchors?.length ? spec.backHeadAnchors : spec.headAnchors;
      const torsoArr = isBackView && spec.backTorsoAnchors?.length ? spec.backTorsoAnchors : spec.torsoAnchors;
      const handArr = isBackView && spec.backHandAnchors?.length ? spec.backHandAnchors : spec.handAnchors;

      return stripIndices.map((stripIdx, frameIndex) => {
        const torsoPt = convertLegacyCoord(torsoArr?.[stripIdx], 0.5, 0.4, refSize, groundY, flipSign);
        const headPt = convertLegacyCoord(headArr?.[stripIdx], 0.5, 0.17, refSize, groundY, flipSign);
        const handPair: LegacyHandPair = handArr?.[stripIdx] ?? {};
        const mainHand = convertLegacyCoord(handPair.main, 0.68, 0.5, refSize, groundY, flipSign);
        const offHand = convertLegacyCoord(handPair.off, 0.34, 0.52, refSize, groundY, flipSign);

        // Normalize legacy baseFlip weapon rotation (hero.js adds +PI/2 before horizontal mirror)
        const rawMainRot = handPair.main?.rot ?? 0;
        const normalizedMainRot = spec.baseFlip ? -(rawMainRot + Math.PI * 0.5) : rawMainRot;

        // Pelvis carries root ground-relative sway/bounce; torso carries uniform build scale
        // while chest/mantle/torso sprites carry horizontal width ratio (`widthAspect`) so
        // rotated child arms, sleeves, and weapons never experience non-uniform affine shear.
        const widthAspect = round3(torsoScaleX / torsoScaleY);
        const pelvisX = round3(torsoPt.x);
        const framePelvisY = round3(torsoPt.y + torsoHeight * 0.44);
        const spineDx = headPt.x - pelvisX;
        const spineDy = headPt.y - framePelvisY;
        const torsoRot = round3(
          Math.max(-0.42, Math.min(0.42, Math.atan2(spineDx, -spineDy) * 0.72 + torsoPt.rot * 0.35)),
        );

        // Compute world-space shoulder sockets on the torso for 2-bone arm IK
        const cosT = Math.cos(torsoRot);
        const sinT = Math.sin(torsoRot);
        const localToWorld = (lx: number, ly: number) => ({
          x: pelvisX + (lx * torsoScaleY * cosT - ly * torsoScaleY * sinT),
          y: framePelvisY + (lx * torsoScaleY * sinT + ly * torsoScaleY * cosT),
        });

        const shLocalX = round3(shoulderHalfWidth / torsoScaleY);
        const shLocalY = round3(shoulderY / torsoScaleY);

        // Left arm = off-hand / shield arm (-X side in +X-facing 3/4 view)
        // Right arm = main-hand / weapon arm (+X lead side in +X-facing 3/4 view)
        const shL = localToWorld(-shLocalX, shLocalY);
        const shR = localToWorld(shLocalX, shLocalY);

        const ikL = solveArmChainAngles(shL.x, shL.y, offHand.x, offHand.y, upperArmLength, forearmLength, -1);
        const ikR = solveArmChainAngles(shR.x, shR.y, mainHand.x, mainHand.y, upperArmLength, forearmLength, 1);

        // Walk stride leg swing (0 on idle, opposing arcs on walk_a/walk_b, brace on strike/hit)
        let legLRot = 0.08;
        let legRRot = -0.08;
        if (stripIdx === 1) {
          legLRot = 0.36;
          legRRot = -0.34;
        } else if (stripIdx === 2) {
          legLRot = -0.34;
          legRRot = 0.36;
        } else if (stripIdx === 3) {
          legLRot = 0.18;
          legRRot = -0.22;
        } else if (stripIdx === 4) {
          legLRot = 0.42;
          legRRot = -0.32;
        } else if (stripIdx === 5) {
          legLRot = -0.24;
          legRRot = 0.14;
        }

        const isStrike = stripIdx === 4;
        const isWindup = stripIdx === 3;
        const isHit = stripIdx === 5;

        // Dynamic back/mid/front layering: weapons, shields, sleeves, and mantle cross
        // cleanly behind or in front of torso across windup / strike / hit / back views.
        const mantleLayer: SocketLayer = isBackView ? 'front' : 'back';
        const chestLayer: SocketLayer = 'mid';
        const headLayer: SocketLayer = 'front';
        const sleeveLLayer: SocketLayer = isBackView ? 'mid' : offHand.behind ? 'back' : 'mid';
        const sleeveRLayer: SocketLayer = isBackView ? 'back' : isWindup ? 'back' : 'front';
        const weaponLayer: SocketLayer = isBackView
          ? isStrike
            ? 'front'
            : 'back'
          : isWindup
            ? 'back'
            : 'front';
        const shieldLayer: SocketLayer = isBackView
          ? 'back'
          : offHand.behind
            ? 'back'
            : 'front';

        // Local head coordinates relative to torso bone (uniform torsoScaleY -> zero shear)
        const invDx = headPt.x - pelvisX;
        const invDy = headPt.y - framePelvisY;
        const headLocalX = round3((invDx * cosT + invDy * sinT) / torsoScaleY);
        const headLocalY = round3((-invDx * sinT + invDy * cosT) / torsoScaleY);
        const invTorsoScale = round3(1 / torsoScaleY);

        const bones: Partial<Record<BoneId, Partial<BonePose>>> = {
          root: { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1 },
          pelvis: {
            x: pelvisX,
            y: framePelvisY,
            rotation: round3(torsoRot * 0.25),
            scaleX: 1,
            scaleY: 1,
            layer: 'mid',
          },
          torso: {
            x: 0,
            y: 0,
            rotation: round3(torsoRot * 0.75),
            scaleX: torsoScaleY,
            scaleY: torsoScaleY,
            layer: 'mid',
          },
          head: {
            x: headLocalX,
            y: headLocalY,
            rotation: round3(headPt.rot - torsoRot * 0.65),
            scaleX: invTorsoScale,
            scaleY: invTorsoScale,
            layer: isBackView ? 'mid' : 'front',
          },
          upper_arm_l: {
            x: -shLocalX,
            y: shLocalY,
            rotation: round3(ikL.upperRot - torsoRot),
            scaleX: invTorsoScale,
            scaleY: invTorsoScale,
            layer: sleeveLLayer,
            ...(defaultStrikeOverrides && isHit ? { textureOverride: 'limb_arm_l_hit_recoil' } : {}),
          },
          forearm_l: {
            x: 0,
            y: upperArmLength,
            rotation: round3(ikL.forearmLocalRot),
            scaleX: 1,
            scaleY: 1,
            layer: sleeveLLayer,
          },
          hand_l: {
            x: 0,
            y: forearmLength,
            rotation: round3(offHand.rot - (ikL.upperRot + ikL.forearmLocalRot)),
            scaleX: 1,
            scaleY: 1,
            layer: shieldLayer,
          },
          upper_arm_r: {
            x: shLocalX,
            y: shLocalY,
            rotation: round3(ikR.upperRot - torsoRot),
            scaleX: invTorsoScale,
            scaleY: invTorsoScale,
            layer: sleeveRLayer,
            ...(defaultStrikeOverrides && isStrike ? { textureOverride: 'limb_arm_r_strike_reach' } : {}),
          },
          forearm_r: {
            x: 0,
            y: upperArmLength,
            rotation: round3(ikR.forearmLocalRot),
            scaleX: 1,
            scaleY: 1,
            layer: sleeveRLayer,
            ...(defaultStrikeOverrides && isStrike ? { textureOverride: 'limb_forearm_r_strike_reach' } : {}),
          },
          hand_r: {
            x: 0,
            y: forearmLength,
            rotation: round3(normalizedMainRot - (ikR.upperRot + ikR.forearmLocalRot)),
            scaleX: 1,
            scaleY: 1,
            layer: weaponLayer,
          },
          leg_l: {
            x: -hipHalfWidth,
            y: 2,
            rotation: round3(legLRot),
            scaleX: 1,
            scaleY: 1,
            layer: 'mid',
          },
          leg_r: {
            x: hipHalfWidth,
            y: 2,
            rotation: round3(legRRot),
            scaleX: 1,
            scaleY: 1,
            layer: 'mid',
          },
        };

        const slots: Record<EquipmentSlotId, SlotTransform> = {
          head: {
            x: 0,
            y: -10,
            rotation: 0,
            scaleX: 1,
            scaleY: 1,
            layer: headLayer,
            boneId: SLOT_DEFAULT_BONE.head,
          },
          chest: {
            x: 0,
            y: shLocalY,
            rotation: 0,
            scaleX: widthAspect,
            scaleY: 1,
            layer: chestLayer,
            boneId: SLOT_DEFAULT_BONE.chest,
          },
          mantle: {
            x: 0,
            y: round3(shLocalY - 2),
            rotation: round3(isStrike ? -0.14 : isHit ? 0.16 : 0),
            scaleX: widthAspect,
            scaleY: 1,
            layer: mantleLayer,
            boneId: SLOT_DEFAULT_BONE.mantle,
            ...(defaultStrikeOverrides && isStrike ? { textureOverride: 'mantle_strike_sweep' } : {}),
          },
          sleeve_l: {
            x: 0,
            y: 0,
            rotation: 0,
            scaleX: 1,
            scaleY: 1,
            layer: sleeveLLayer,
            boneId: SLOT_DEFAULT_BONE.sleeve_l,
            ...(defaultStrikeOverrides && isHit ? { textureOverride: 'sleeve_l_hit_recoil' } : {}),
          },
          sleeve_r: {
            x: 0,
            y: 0,
            rotation: 0,
            scaleX: 1,
            scaleY: 1,
            layer: sleeveRLayer,
            boneId: SLOT_DEFAULT_BONE.sleeve_r,
            ...(defaultStrikeOverrides && isStrike ? { textureOverride: 'sleeve_r_strike_foreshortened' } : {}),
          },
          weapon: {
            x: 0,
            y: 0,
            rotation: 0,
            scaleX: 1,
            scaleY: 1,
            layer: weaponLayer,
            boneId: SLOT_DEFAULT_BONE.weapon,
          },
          shield: {
            x: 0,
            y: 0,
            rotation: 0,
            scaleX: 1,
            scaleY: 1,
            layer: shieldLayer,
            boneId: SLOT_DEFAULT_BONE.shield,
          },
        };

        return { frameIndex, bones, slots };
      });
    };

    for (const [animName, stripIndices] of LEGACY_ANIM_STRIP_MAP) {
      animations[animName] = buildAnimFrames(animName, stripIndices, false);
      if (includeBackViews) {
        animations[`${animName}_back`] = buildAnimFrames(`${animName}_back`, stripIndices, true);
      }
    }

    builds[buildId] = {
      buildId,
      label: buildId.charAt(0).toUpperCase() + buildId.slice(1),
      torsoScaleX,
      torsoScaleY,
      pelvisY,
      torsoHeight,
      shoulderHalfWidth,
      shoulderY,
      neckY,
      upperArmLength,
      forearmLength,
      hipHalfWidth,
      legLength,
      baseFlip: Boolean(spec.baseFlip),
      animations,
    };
  }

  return {
    schemaVersion: 1,
    referenceHeightPx: refSize,
    builds,
    slotPivots: { ...DEFAULT_SLOT_PIVOTS },
    textureOverrides: {},
  };
}
