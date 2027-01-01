/**
 * Shared Bone/Socket Rig & Unified Equipment Manifest Types (PixiJS 2D Isometric ARPG)
 *
 * Single source of truth for:
 * - Skeletal hierarchy (`root` -> `pelvis` -> `torso` -> `head` / arms, `pelvis` -> legs)
 * - Unified per-frame socket schema keyed by `(buildId, animName, frameIndex)`
 * - Dynamic `'back' | 'mid' | 'front'` layer ordering & per-frame texture overrides
 * - Legacy front/back pin structures for one-way migration off static pin arrays
 */

import type { Texture } from 'pixi.js';

// ---------------------------------------------------------------------------
// 1. Skeletal Rig Hierarchy (Single Source of Truth)
// ---------------------------------------------------------------------------

export const RIG_BONE_IDS = [
  'root',
  'pelvis',
  'torso',
  'head',
  'upper_arm_l',
  'forearm_l',
  'hand_l',
  'upper_arm_r',
  'forearm_r',
  'hand_r',
  'leg_l',
  'leg_r',
] as const;

export type BoneId = (typeof RIG_BONE_IDS)[number];

/**
 * Exact parent-child rig tree (topological order matches RIG_BONE_IDS):
 * - root (isometric ground/sort origin) -> pelvis -> torso (carries build scale/width)
 * - torso -> head (helm/crown socket)
 * - torso -> upper_arm_l -> forearm_l -> hand_l (shield/grip socket)
 * - torso -> upper_arm_r -> forearm_r -> hand_r (weapon/grip socket)
 * - pelvis -> leg_l, leg_r
 */
export const RIG_BONE_PARENT: Readonly<Record<BoneId, BoneId | null>> = Object.freeze({
  root: null,
  pelvis: 'root',
  torso: 'pelvis',
  head: 'torso',
  upper_arm_l: 'torso',
  forearm_l: 'upper_arm_l',
  hand_l: 'forearm_l',
  upper_arm_r: 'torso',
  forearm_r: 'upper_arm_r',
  hand_r: 'forearm_r',
  leg_l: 'pelvis',
  leg_r: 'pelvis',
});

export type BoneLink = readonly [parent: BoneId, child: BoneId];

export const RIG_BONE_LINKS: readonly BoneLink[] = Object.freeze(
  RIG_BONE_IDS.filter((id): id is Exclude<BoneId, 'root'> => RIG_BONE_PARENT[id] !== null).map(
    (child) => [RIG_BONE_PARENT[child] as BoneId, child] as const,
  ),
);

// ---------------------------------------------------------------------------
// 2. Unified Equipment Slots & Layer Passes
// ---------------------------------------------------------------------------

export const EQUIPMENT_SLOT_IDS = [
  'head',
  'chest',
  'mantle',
  'sleeve_l',
  'sleeve_r',
  'weapon',
  'shield',
] as const;

export type EquipmentSlotId = (typeof EQUIPMENT_SLOT_IDS)[number];

export const SOCKET_LAYERS = ['back', 'mid', 'front'] as const;

export type SocketLayer = (typeof SOCKET_LAYERS)[number];

/**
 * Default owning bone container for each equipment slot.
 * Equipment sprites attach to socket containers under these bones so transforms
 * inherit cleanly from the shared skeleton.
 */
export const SLOT_DEFAULT_BONE: Readonly<Record<EquipmentSlotId, BoneId>> = Object.freeze({
  head: 'head',
  chest: 'torso',
  mantle: 'torso',
  sleeve_l: 'upper_arm_l',
  sleeve_r: 'upper_arm_r',
  weapon: 'hand_r',
  shield: 'hand_l',
});

/**
 * Default intra-layer zIndex tie-breakers so pieces in the same back/mid/front
 * pass sort deterministically without Z-fighting.
 */
export const SLOT_DEFAULT_Z_ORDER: Readonly<Record<EquipmentSlotId, number>> = Object.freeze({
  mantle: 10,
  chest: 20,
  sleeve_l: 30,
  sleeve_r: 35,
  head: 40,
  shield: 50,
  weapon: 60,
});

export const BODY_PART_DEFAULT_LAYER: Readonly<Record<BoneId, SocketLayer>> = Object.freeze({
  root: 'mid',
  pelvis: 'mid',
  leg_l: 'mid',
  leg_r: 'mid',
  torso: 'mid',
  head: 'mid',
  upper_arm_l: 'back',
  forearm_l: 'back',
  hand_l: 'back',
  upper_arm_r: 'front',
  forearm_r: 'front',
  hand_r: 'front',
});

export const BODY_PART_DEFAULT_Z_ORDER: Readonly<Record<BoneId, number>> = Object.freeze({
  root: 0,
  leg_l: 4,
  leg_r: 6,
  pelvis: 8,
  torso: 12,
  head: 16,
  upper_arm_l: 14,
  forearm_l: 15,
  hand_l: 16,
  upper_arm_r: 22,
  forearm_r: 24,
  hand_r: 26,
});

// ---------------------------------------------------------------------------
// 3. Unified Per-Frame Socket & Bone Schema
// ---------------------------------------------------------------------------

export type StandardAnimName =
  | 'idle'
  | 'walk'
  | 'windup'
  | 'strike'
  | 'cast'
  | 'hit'
  | 'recover'
  | 'dash'
  | 'idle_back'
  | 'walk_back'
  | 'windup_back'
  | 'strike_back'
  | 'hit_back';

export type AnimName = StandardAnimName | (string & {});

/**
 * Per-slot attachment transform inside its owning bone/socket coordinate space.
 * Replaces legacy front/back pin coordinate lists.
 */
export interface SlotTransform {
  x: number;
  y: number;
  rotation: number;
  scaleX: number;
  scaleY: number;
  layer: SocketLayer;
  /** Optional bone override when a slot temporarily switches parent bone (e.g., 2H grip or back sheath). */
  boneId?: BoneId;
  /** Optional fine zIndex tie-breaker inside the active `back | mid | front` pass. */
  zOrder?: number;
  /** Optional joint-aligned pivot override in texture pixels. */
  pivotX?: number;
  pivotY?: number;
  /**
   * Optional per-frame texture override key for extreme `strike` / `hit` frames
   * where pure bone rotation clips (e.g., foreshortened sleeves, sweeping mantle).
   */
  textureOverride?: string;
  /** Optional per-frame visibility toggle (defaults to true). */
  visible?: boolean;
}

/**
 * Local transform of a rig bone relative to its parent bone.
 */
export interface BonePose {
  x: number;
  y: number;
  rotation: number;
  scaleX: number;
  scaleY: number;
  /** Optional dynamic layer pass for the body part sprite attached to this bone. */
  layer?: SocketLayer;
  /** Optional fine zIndex inside the layer pass. */
  zOrder?: number;
  /** Optional per-frame texture override key for foreshortened limbs/torso on extreme strike/hit frames. */
  textureOverride?: string;
  visible?: boolean;
}

/**
 * Complete unified pose and equipment socket state for a single `(buildId, animName, frameIndex)`.
 */
export interface RigFrameData {
  frameIndex: number;
  /** Local bone poses; omitted bones fall back to the build's rest pose. */
  bones: Partial<Record<BoneId, Partial<BonePose>>>;
  /** Unified per-slot socket transforms across all 7 equipment slots. */
  slots: Record<EquipmentSlotId, SlotTransform>;
}

/**
 * Joint-aligned pivot specification in normalized `[0..1]` fractions of texture dimensions
 * OR explicit pixel coordinates (when `unit === 'px'`).
 */
export interface JointPivotSpec {
  x: number;
  y: number;
  unit?: 'norm' | 'px';
}

/**
 * Character body build profile. `torso` bone carries `torsoScaleX` / `torsoScaleY`
 * so diverse builds (bulky warrior/paladin vs slender witch/necromancer) share the
 * exact same rig hierarchy and equipment sockets without separate pin lists.
 */
export interface BuildProfile {
  buildId: string;
  label?: string;
  /** Build width/height scale applied on the `torso` bone. */
  torsoScaleX: number;
  torsoScaleY: number;
  /** Rest proportions in rig reference units (root = (0, 0) at isometric ground contact). */
  pelvisY: number;
  torsoHeight: number;
  shoulderHalfWidth: number;
  shoulderY: number;
  neckY: number;
  upperArmLength: number;
  forearmLength: number;
  hipHalfWidth: number;
  legLength: number;
  /** True when the legacy source art faces screen-left before mirroring. */
  baseFlip?: boolean;
  /** Unified animation table keyed by `animName` -> frames indexed by `frameIndex`. */
  animations: Record<string, RigFrameData[]>;
}

/**
 * Root unified socket manifest replacing separate front/back pin tables.
 * Lookup key: `(buildId, animName, frameIndex)`.
 */
export interface UnifiedSocketManifest {
  schemaVersion: 1;
  /** Reference rig height in pixels (e.g., 160px ground-to-crown reference space). */
  referenceHeightPx: number;
  /** Per-build skeletons and animation frame tables. */
  builds: Record<string, BuildProfile>;
  /** Default joint-anchor pivots per equipment slot (aligned to joints, not sprite centers). */
  slotPivots?: Partial<Record<EquipmentSlotId, JointPivotSpec>>;
  /** Optional named texture override catalog (`overrideKey` -> asset URL or atlas frame key). */
  textureOverrides?: Record<string, string>;
}

/**
 * Tuple key for unified frame lookup.
 */
export interface FrameLookupKey {
  buildId: string;
  animName: AnimName;
  frameIndex: number;
}

// ---------------------------------------------------------------------------
// 4. PixiJS Runtime Asset & Controller Types
// ---------------------------------------------------------------------------

/**
 * Texture + joint-aligned pivot binding for an equipped item slot.
 */
export interface EquippedSlotAsset {
  /** Base PixiJS texture for this slot (e.g., helm, chest plate, mantle, sleeve, weapon, shield). */
  texture: Texture;
  /** Joint anchor pivot in texture coordinates (normalized `0..1` by default, or px if `pivotUnit === 'px'`). */
  pivotX: number;
  pivotY: number;
  pivotUnit?: 'norm' | 'px';
  /** Optional base scale multiplier for normalizing sprite resolution to rig reference units. */
  baseScale?: number;
  /** Optional PixiJS hex tint (e.g., `0x4cc2ff`). Defaults to `0xffffff`. */
  tint?: number;
  /** Optional item-specific texture overrides keyed by `SlotTransform.textureOverride` key. */
  frameOverrides?: Record<string, Texture>;
  /** Optional identifier for debug display. */
  itemId?: string;
}

/**
 * Texture + joint-aligned pivot binding for a modular body part attached to a bone.
 */
export interface BodyPartAsset {
  texture: Texture;
  pivotX: number;
  pivotY: number;
  pivotUnit?: 'norm' | 'px';
  baseScale?: number;
  /** Optional local rotation offset (radians) canceling the crop's painted idle rest angle. */
  rotationOffset?: number;
  /** Apply build torsoScaleX/torsoScaleY width ratio (false for class-specific real hero crops). */
  applyTorsoWidthScale?: boolean;
  tint?: number;
  frameOverrides?: Record<string, Texture>;
}

export interface TextureOverrideResolver {
  (overrideKey: string, context: {
    buildId: string;
    animName: string;
    frameIndex: number;
    slotId?: EquipmentSlotId;
    boneId?: BoneId;
  }): Texture | null | undefined;
}

// ---------------------------------------------------------------------------
// 5. Validation & Legacy Pin Migration Types
// ---------------------------------------------------------------------------

export interface ManifestValidationIssue {
  path: string;
  message: string;
  severity: 'error' | 'warning';
}

export interface ManifestValidationResult {
  valid: boolean;
  errors: ManifestValidationIssue[];
  warnings: ManifestValidationIssue[];
  manifest: UnifiedSocketManifest | null;
}

export interface LegacyAnchorPoint {
  fx: number;
  fy: number;
  rot?: number;
  behind?: boolean;
}

export interface LegacyHandPair {
  main?: LegacyAnchorPoint;
  off?: LegacyAnchorPoint;
}

export interface LegacyBodyClip {
  neckOff?: number;
  waistOff?: number;
  shoulderW?: number;
  torsoW?: number;
  clipRx?: number;
  headCutOff?: number;
}

/**
 * Shape of legacy `HERO_REF_SPECS[classId]` entries with separate front/back pin lists.
 */
export interface LegacyHeroSpec {
  footFracX?: number;
  baseFlip?: boolean;
  frames?: number;
  bodyHeightFrac?: number;
  chestScale?: number;
  bodyClip?: LegacyBodyClip;
  handAnchors?: LegacyHandPair[];
  headAnchors?: LegacyAnchorPoint[];
  torsoAnchors?: LegacyAnchorPoint[];
  amuletAnchors?: LegacyAnchorPoint[];
  backAnchors?: LegacyAnchorPoint[];
  backHeadAnchors?: LegacyAnchorPoint[];
  backTorsoAnchors?: LegacyAnchorPoint[];
  backHandAnchors?: LegacyHandPair[];
}

export interface LegacyMigrationOptions {
  /** Reference frame size in pixels used by legacy normalized `fx/fy` anchors (default: 160). */
  referenceSizePx?: number;
  /** Ground contact Y fraction inside legacy frame (default: 0.93 matching groundSinkPx). */
  groundFracY?: number;
  /** Include migrated `*_back` animations alongside front animations (default: true). */
  includeBackViews?: boolean;
  /** Optional mapping of legacy build IDs -> override keys on extreme strike/hit frames. */
  defaultStrikeOverrides?: boolean;
}
