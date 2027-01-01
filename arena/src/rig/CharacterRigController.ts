/**
 * PixiJS v8 Bone/Socket Character & Equipment Rig Controller
 *
 * Hierarchy (single source of truth):
 *   root (isometric ground/sort origin)
 *    ├── pelvis
 *    │    ├── leg_l
 *    │    ├── leg_r
 *    │    └── torso (carries build scale/width)
 *    │         ├── head            -> socket: head
 *    │         ├── upper_arm_l     -> socket: sleeve_l
 *    │         │    └── forearm_l
 *    │         │         └── hand_l -> socket: shield
 *    │         └── upper_arm_r     -> socket: sleeve_r
 *    │              └── forearm_r
 *    │                   └── hand_r -> socket: weapon
 *    │         (torso sockets: chest, mantle)
 *    └── RenderLayers: back -> mid -> front (cross-bone 3-pass draw ordering)
 *
 * Equipment and body-part sprites stay parented to their bone/socket Containers
 * for exact hierarchical transform inheritance, while PixiJS RenderLayers reorder
 * draw passes (`back | mid | front` + `zIndex`) dynamically per frame.
 */

import { Container, Point, RenderLayer, Sprite, Texture } from 'pixi.js';
import {
  BODY_PART_DEFAULT_LAYER,
  BODY_PART_DEFAULT_Z_ORDER,
  EQUIPMENT_SLOT_IDS,
  RIG_BONE_IDS,
  RIG_BONE_PARENT,
  SLOT_DEFAULT_BONE,
  SLOT_DEFAULT_Z_ORDER,
  SOCKET_LAYERS,
  type AnimName,
  type BodyPartAsset,
  type BoneId,
  type BuildProfile,
  type EquipmentSlotId,
  type EquippedSlotAsset,
  type RigFrameData,
  type SlotTransform,
  type SocketLayer,
  type TextureOverrideResolver,
  type UnifiedSocketManifest,
} from './types';
import { DEFAULT_SLOT_PIVOTS, SocketManifestStore, type ManifestFallbackReason } from './manifest';

export type ManifestFallbackListener = (
  buildId: string,
  animName: string,
  frameIndex: number,
  reason: ManifestFallbackReason,
) => void;

export interface CharacterRigOptions {
  /** Initial build profile ID (e.g. `'warrior'`, `'paladin'`, `'witch'`). */
  buildId?: string;
  /** Uniform scale converting rig reference pixels (default 160px) to world screen pixels. */
  rigScale?: number;
  /** Optional resolver for manifest `textureOverride` keys on extreme strike/hit frames. */
  textureOverrideResolver?: TextureOverrideResolver;
  /** Optional callback invoked whenever a `(buildId, animName, frameIndex)` lookup falls back. */
  onManifestFallback?: ManifestFallbackListener;
}

export interface RigPoseApplyOptions {
  /** Horizontal flip around the isometric ground origin (`true` = face screen-left). */
  flipX?: boolean;
  /** Optional uniform rig scale override. */
  rigScale?: number;
  /** Optional extra vertical lift in screen pixels (jump/hover). */
  liftPx?: number;
  /** Optional overall alpha (e.g. stealth). */
  alpha?: number;
  /** Optional additive white/hit flash tint override. */
  tint?: number;
}

export interface RigRuntimeSnapshot {
  buildId: string;
  animName: string;
  frameIndex: number;
  flipX: boolean;
  rigScale: number;
  slotLayers: Readonly<Record<EquipmentSlotId, SocketLayer>>;
  slotBones: Readonly<Record<EquipmentSlotId, BoneId>>;
  activeSlotOverrides: Readonly<Partial<Record<EquipmentSlotId, string>>>;
  activeBoneOverrides: Readonly<Partial<Record<BoneId, string>>>;
  equippedSlots: Readonly<Partial<Record<EquipmentSlotId, string>>>;
}

const SCRATCH_GLOBAL = new Point();
const SCRATCH_LOCAL = new Point();

function applyJointPivot(
  sprite: Sprite,
  texture: Texture,
  pivotX: number,
  pivotY: number,
  unit: 'norm' | 'px' = 'norm',
): void {
  sprite.anchor.set(0, 0);
  if (unit === 'px') {
    sprite.pivot.set(pivotX, pivotY);
    return;
  }
  const tw = texture.width || 1;
  const th = texture.height || 1;
  sprite.pivot.set(pivotX * tw, pivotY * th);
}

export class CharacterRigController {
  /** Isometric ground/sort origin Container — add this directly to your depth-sorted world layer. */
  public readonly root: Container;

  /** Named bone Containers forming the exact single-source-of-truth skeletal hierarchy. */
  public readonly bones: Readonly<Record<BoneId, Container>>;

  /** Named socket Containers attached under their owning bone Containers. */
  public readonly sockets: Readonly<Record<EquipmentSlotId, Container>>;

  /** Three-pass PixiJS RenderLayers decoupling draw order from bone transform hierarchy. */
  public readonly layers: Readonly<Record<SocketLayer, RenderLayer>>;

  /** Modular body-part sprites (torso stays in the rig alongside pelvis, head, arms, legs). */
  public readonly bodySprites: Readonly<Record<BoneId, Sprite>>;

  /** Equipment sprites bound to the 7 unified slots. */
  public readonly equipmentSprites: Readonly<Record<EquipmentSlotId, Sprite>>;

  private readonly store: SocketManifestStore;
  private readonly bodyAssets = new Map<BoneId, BodyPartAsset>();
  private readonly equippedAssets = new Map<EquipmentSlotId, EquippedSlotAsset>();
  private readonly registeredOverrides = new Map<string, Texture>();
  private textureOverrideResolver?: TextureOverrideResolver;
  private onManifestFallback?: ManifestFallbackListener;

  private currentBuildId: string;
  private currentAnimName: string = 'idle';
  private currentFrameIndex: number = 0;
  private currentFlipX: boolean = false;
  private rigScale: number;

  private readonly slotLayerState: Record<EquipmentSlotId, SocketLayer>;
  private readonly slotBoneState: Record<EquipmentSlotId, BoneId>;
  private readonly activeSlotOverrides: Partial<Record<EquipmentSlotId, string>> = {};
  private readonly activeBoneOverrides: Partial<Record<BoneId, string>> = {};

  constructor(manifest: UnifiedSocketManifest, options: CharacterRigOptions = {}) {
    this.store = new SocketManifestStore(manifest);
    this.rigScale = options.rigScale ?? 1;
    this.textureOverrideResolver = options.textureOverrideResolver;
    this.onManifestFallback = options.onManifestFallback;

    const firstBuildId = Object.keys(this.store.manifest.builds)[0];
    this.currentBuildId =
      options.buildId && this.store.manifest.builds[options.buildId] ? options.buildId : firstBuildId;

    // 1. Build exact skeletal Container tree from RIG_BONE_IDS / RIG_BONE_PARENT
    const bonesMutable = {} as Record<BoneId, Container>;
    for (const boneId of RIG_BONE_IDS) {
      const c = new Container();
      c.label = `bone:${boneId}`;
      bonesMutable[boneId] = c;
    }
    for (const boneId of RIG_BONE_IDS) {
      const parentId = RIG_BONE_PARENT[boneId];
      if (parentId !== null) {
        bonesMutable[parentId].addChild(bonesMutable[boneId]);
      }
    }
    this.bones = bonesMutable;
    this.root = bonesMutable.root;

    // 2. Mount 3-pass back/mid/front RenderLayers directly on `root`
    const layersMutable = {} as Record<SocketLayer, RenderLayer>;
    for (const layerId of SOCKET_LAYERS) {
      const rl = new RenderLayer({ sortableChildren: true });
      rl.label = `layer:${layerId}`;
      this.root.addChild(rl);
      layersMutable[layerId] = rl;
    }
    this.layers = layersMutable;

    // 3. Create modular body-part sprites attached to their bones (torso included!)
    const bodySpritesMutable = {} as Record<BoneId, Sprite>;
    for (const boneId of RIG_BONE_IDS) {
      const spr = new Sprite(Texture.EMPTY);
      spr.label = `body:${boneId}`;
      spr.visible = false;
      spr.zIndex = BODY_PART_DEFAULT_Z_ORDER[boneId];
      this.bones[boneId].addChild(spr);
      this.layers[BODY_PART_DEFAULT_LAYER[boneId]].attach(spr);
      bodySpritesMutable[boneId] = spr;
    }
    this.bodySprites = bodySpritesMutable;

    // 4. Create the 7 unified equipment socket Containers + Sprites
    const socketsMutable = {} as Record<EquipmentSlotId, Container>;
    const eqSpritesMutable = {} as Record<EquipmentSlotId, Sprite>;
    const slotLayersInit = {} as Record<EquipmentSlotId, SocketLayer>;
    const slotBonesInit = {} as Record<EquipmentSlotId, BoneId>;

    for (const slotId of EQUIPMENT_SLOT_IDS) {
      const defaultBone = SLOT_DEFAULT_BONE[slotId];
      const sock = new Container();
      sock.label = `socket:${slotId}`;
      this.bones[defaultBone].addChild(sock);
      socketsMutable[slotId] = sock;

      const spr = new Sprite(Texture.EMPTY);
      spr.label = `equip:${slotId}`;
      spr.visible = false;
      spr.zIndex = SLOT_DEFAULT_Z_ORDER[slotId];
      sock.addChild(spr);
      this.layers.mid.attach(spr);
      eqSpritesMutable[slotId] = spr;

      slotLayersInit[slotId] = 'mid';
      slotBonesInit[slotId] = defaultBone;
    }

    this.sockets = socketsMutable;
    this.equipmentSprites = eqSpritesMutable;
    this.slotLayerState = slotLayersInit;
    this.slotBoneState = slotBonesInit;

    // Apply initial idle frame 0
    this.applyPose(this.currentBuildId, 'idle', 0);
  }

  // -------------------------------------------------------------------------
  // Asset & Equipment Binding API
  // -------------------------------------------------------------------------

  public setTextureOverrideResolver(resolver: TextureOverrideResolver | undefined): void {
    this.textureOverrideResolver = resolver;
  }

  public setManifestFallbackListener(listener: ManifestFallbackListener | undefined): void {
    this.onManifestFallback = listener;
  }

  public registerTextureOverride(overrideKey: string, texture: Texture): void {
    this.registeredOverrides.set(overrideKey, texture);
  }

  public unregisterTextureOverride(overrideKey: string): void {
    this.registeredOverrides.delete(overrideKey);
  }

  public setBodyPart(boneId: BoneId, asset: BodyPartAsset | null): void {
    const spr = this.bodySprites[boneId];
    if (!asset) {
      this.bodyAssets.delete(boneId);
      spr.texture = Texture.EMPTY;
      spr.visible = false;
      return;
    }
    this.bodyAssets.set(boneId, asset);
    spr.texture = asset.texture;
    spr.tint = asset.tint ?? 0xffffff;
    spr.rotation = asset.rotationOffset ?? 0;
    const baseScale = asset.baseScale ?? 1;
    spr.scale.set(baseScale, baseScale);
    applyJointPivot(spr, asset.texture, asset.pivotX, asset.pivotY, asset.pivotUnit ?? 'norm');
    spr.visible = true;
  }

  public setBodyParts(parts: Partial<Record<BoneId, BodyPartAsset | null>>): void {
    for (const boneId of RIG_BONE_IDS) {
      if (boneId in parts) {
        this.setBodyPart(boneId, parts[boneId] ?? null);
      }
    }
  }

  public setEquipment(slotId: EquipmentSlotId, asset: EquippedSlotAsset | null): void {
    const spr = this.equipmentSprites[slotId];
    if (!asset) {
      this.equippedAssets.delete(slotId);
      spr.texture = Texture.EMPTY;
      spr.visible = false;
      return;
    }
    this.equippedAssets.set(slotId, asset);
    spr.texture = asset.texture;
    spr.tint = asset.tint ?? 0xffffff;
    const baseScale = asset.baseScale ?? 1;
    spr.scale.set(baseScale, baseScale);
    applyJointPivot(spr, asset.texture, asset.pivotX, asset.pivotY, asset.pivotUnit ?? 'norm');
    spr.visible = true;
  }

  public clearAllEquipment(): void {
    for (const slotId of EQUIPMENT_SLOT_IDS) {
      this.setEquipment(slotId, null);
    }
  }

  public setRigScale(scale: number): void {
    this.rigScale = Math.max(0.1, scale);
    this.root.scale.set(this.currentFlipX ? -this.rigScale : this.rigScale, this.rigScale);
  }

  public setFacing(flipX: boolean): void {
    this.currentFlipX = flipX;
    this.root.scale.set(flipX ? -this.rigScale : this.rigScale, this.rigScale);
  }

  public setWorldPosition(screenX: number, screenY: number): void {
    this.root.position.set(Math.round(screenX), Math.round(screenY));
  }

  // -------------------------------------------------------------------------
  // Per-Frame Pose, Socket & Dynamic Layer Application
  // -------------------------------------------------------------------------

  public applyPose(
    buildId: string,
    animName: AnimName,
    frameIndex: number,
    options: RigPoseApplyOptions = {},
  ): RigFrameData {
    const resolved = this.store.resolve(buildId, animName, frameIndex);
    if (resolved.fallbackReason && this.onManifestFallback) {
      this.onManifestFallback(buildId, animName, frameIndex, resolved.fallbackReason);
    }
    const { build, frame } = resolved;

    this.currentBuildId = build.buildId;
    this.currentAnimName = resolved.animName;
    this.currentFrameIndex = resolved.frameIndex;

    if (options.rigScale !== undefined) {
      this.rigScale = Math.max(0.1, options.rigScale);
    }
    if (options.flipX !== undefined) {
      this.currentFlipX = options.flipX;
    }

    this.root.scale.set(this.currentFlipX ? -this.rigScale : this.rigScale, this.rigScale);
    if (options.alpha !== undefined) {
      this.root.alpha = options.alpha;
    }

    const liftOffsetRigUnits = options.liftPx ? -options.liftPx / Math.max(0.01, this.rigScale) : 0;

    // 1. Update every bone in topological order (root -> pelvis -> torso -> limbs/head)
    for (const boneId of RIG_BONE_IDS) {
      const container = this.bones[boneId];
      const pose = frame.bones[boneId];
      const rest = this.getDefaultBoneTransform(build, boneId);

      if (boneId !== 'root') {
        const bx = pose?.x ?? rest.x;
        const by = (pose?.y ?? rest.y) + (boneId === 'pelvis' ? liftOffsetRigUnits : 0);
        const brot = pose?.rotation ?? rest.rotation;
        const bsx = pose?.scaleX ?? rest.scaleX;
        const bsy = pose?.scaleY ?? rest.scaleY;

        container.position.set(bx, by);
        container.rotation = brot;
        container.scale.set(bsx, bsy);
      }

      // Apply body-part sprite visibility, dynamic layer, and extreme-frame texture override
      const bodyAsset = this.bodyAssets.get(boneId);
      const bodySpr = this.bodySprites[boneId];
      delete this.activeBoneOverrides[boneId];

      if (bodyAsset) {
        const isVisible = pose?.visible !== false;
        bodySpr.visible = isVisible;

        const targetLayer: SocketLayer = pose?.layer ?? BODY_PART_DEFAULT_LAYER[boneId];
        if (bodySpr.parentRenderLayer !== this.layers[targetLayer]) {
          this.layers[targetLayer].attach(bodySpr);
        }
        bodySpr.zIndex = pose?.zOrder ?? BODY_PART_DEFAULT_Z_ORDER[boneId];

        const overrideKey = pose?.textureOverride;
        const overrideTex = overrideKey
          ? this.resolveTextureOverride(overrideKey, bodyAsset.frameOverrides, { boneId })
          : null;
        const finalTex = overrideTex ?? bodyAsset.texture;
        if (overrideKey && overrideTex) {
          this.activeBoneOverrides[boneId] = overrideKey;
        }
        if (bodySpr.texture !== finalTex) {
          bodySpr.texture = finalTex;
          applyJointPivot(bodySpr, finalTex, bodyAsset.pivotX, bodyAsset.pivotY, bodyAsset.pivotUnit ?? 'norm');
        }
        const baseScale = bodyAsset.baseScale ?? 1;
        const torsoWidthAspect =
          boneId === 'torso' && bodyAsset.applyTorsoWidthScale
            ? build.torsoScaleX / Math.max(0.01, build.torsoScaleY)
            : 1;
        bodySpr.rotation = bodyAsset.rotationOffset ?? 0;
        bodySpr.scale.set(baseScale * torsoWidthAspect, baseScale);
        bodySpr.tint = options.tint ?? bodyAsset.tint ?? 0xffffff;
      } else {
        bodySpr.visible = false;
      }
    }

    // 2. Update all 7 unified equipment sockets (transform + owning bone + 3-pass layer + texture override)
    for (const slotId of EQUIPMENT_SLOT_IDS) {
      const slotTf: SlotTransform = frame.slots[slotId];
      const socket = this.sockets[slotId];
      const spr = this.equipmentSprites[slotId];
      delete this.activeSlotOverrides[slotId];

      // Reparent socket if frame temporarily moves slot to another bone
      const targetBoneId: BoneId = slotTf.boneId ?? SLOT_DEFAULT_BONE[slotId];
      const targetBone = this.bones[targetBoneId];
      if (socket.parent !== targetBone) {
        targetBone.addChild(socket);
      }
      this.slotBoneState[slotId] = targetBoneId;
      this.slotLayerState[slotId] = slotTf.layer;

      // Apply local socket transform inside bone space
      socket.position.set(slotTf.x, slotTf.y);
      socket.rotation = slotTf.rotation;
      socket.scale.set(slotTf.scaleX, slotTf.scaleY);

      const eqAsset = this.equippedAssets.get(slotId);
      if (!eqAsset || slotTf.visible === false) {
        spr.visible = false;
        continue;
      }

      spr.visible = true;

      // Dynamic per-frame back/mid/front RenderLayer assignment + intra-layer zIndex
      const targetLayer = this.layers[slotTf.layer];
      if (spr.parentRenderLayer !== targetLayer) {
        targetLayer.attach(spr);
      }
      // Offset equipment zIndex above body parts in the same pass unless overridden
      spr.zIndex = slotTf.zOrder ?? SLOT_DEFAULT_Z_ORDER[slotId];

      // Per-frame texture override on extreme strike/hit frames where rotation alone clips
      const overrideKey = slotTf.textureOverride;
      const overrideTex = overrideKey
        ? this.resolveTextureOverride(overrideKey, eqAsset.frameOverrides, { slotId })
        : null;
      const finalTex = overrideTex ?? eqAsset.texture;
      if (overrideKey && overrideTex) {
        this.activeSlotOverrides[slotId] = overrideKey;
      }

      const pivotSpec = this.store.manifest.slotPivots?.[slotId] ?? DEFAULT_SLOT_PIVOTS[slotId];
      const px = slotTf.pivotX ?? eqAsset.pivotX ?? pivotSpec.x;
      const py = slotTf.pivotY ?? eqAsset.pivotY ?? pivotSpec.y;
      const pUnit: 'norm' | 'px' =
        slotTf.pivotX !== undefined || slotTf.pivotY !== undefined
          ? 'px'
          : (eqAsset.pivotUnit ?? pivotSpec.unit ?? 'norm');

      if (spr.texture !== finalTex) {
        spr.texture = finalTex;
      }
      applyJointPivot(spr, finalTex, px, py, pUnit);

      const baseScale = eqAsset.baseScale ?? 1;
      spr.scale.set(baseScale, baseScale);
      spr.tint = options.tint ?? eqAsset.tint ?? 0xffffff;
    }

    return frame;
  }

  // -------------------------------------------------------------------------
  // Query & Coordinate Inspection Helpers (for Debug Overlay & VFX Anchors)
  // -------------------------------------------------------------------------

  public getRuntimeSnapshot(): RigRuntimeSnapshot {
    const equippedSlots: Partial<Record<EquipmentSlotId, string>> = {};
    for (const [slotId, asset] of this.equippedAssets.entries()) {
      equippedSlots[slotId] = asset.itemId ?? slotId;
    }
    return {
      buildId: this.currentBuildId,
      animName: this.currentAnimName,
      frameIndex: this.currentFrameIndex,
      flipX: this.currentFlipX,
      rigScale: this.rigScale,
      slotLayers: { ...this.slotLayerState },
      slotBones: { ...this.slotBoneState },
      activeSlotOverrides: { ...this.activeSlotOverrides },
      activeBoneOverrides: { ...this.activeBoneOverrides },
      equippedSlots,
    };
  }

  public getManifestStore(): SocketManifestStore {
    return this.store;
  }

  /**
   * Computes a bone pivot's exact position in `targetSpace` (or global stage space if omitted).
   */
  public getBonePosition(boneId: BoneId, targetSpace?: Container): { x: number; y: number } {
    const bone = this.bones[boneId];
    const g = bone.toGlobal(SCRATCH_LOCAL.set(0, 0), SCRATCH_GLOBAL);
    if (!targetSpace) {
      return { x: g.x, y: g.y };
    }
    const local = targetSpace.toLocal(g, undefined, SCRATCH_LOCAL);
    return { x: local.x, y: local.y };
  }

  /**
   * Computes a socket's exact joint-anchor position in `targetSpace` (or global stage space).
   */
  public getSocketPosition(slotId: EquipmentSlotId, targetSpace?: Container): { x: number; y: number } {
    const sock = this.sockets[slotId];
    const g = sock.toGlobal(SCRATCH_LOCAL.set(0, 0), SCRATCH_GLOBAL);
    if (!targetSpace) {
      return { x: g.x, y: g.y };
    }
    const local = targetSpace.toLocal(g, undefined, SCRATCH_LOCAL);
    return { x: local.x, y: local.y };
  }

  public destroy(): void {
    for (const layer of Object.values(this.layers)) {
      layer.detachAll();
    }
    this.bodyAssets.clear();
    this.equippedAssets.clear();
    this.registeredOverrides.clear();
    this.root.destroy({ children: true });
  }

  // -------------------------------------------------------------------------
  // Internals
  // -------------------------------------------------------------------------

  private resolveTextureOverride(
    overrideKey: string,
    localOverrides: Record<string, Texture> | undefined,
    target: { slotId?: EquipmentSlotId; boneId?: BoneId },
  ): Texture | null {
    if (localOverrides && localOverrides[overrideKey]) {
      return localOverrides[overrideKey];
    }
    const registered = this.registeredOverrides.get(overrideKey);
    if (registered) {
      return registered;
    }
    if (this.textureOverrideResolver) {
      const resolved = this.textureOverrideResolver(overrideKey, {
        buildId: this.currentBuildId,
        animName: this.currentAnimName,
        frameIndex: this.currentFrameIndex,
        ...target,
      });
      if (resolved) return resolved;
    }
    return null;
  }

  private getDefaultBoneTransform(
    build: BuildProfile,
    boneId: BoneId,
  ): { x: number; y: number; rotation: number; scaleX: number; scaleY: number } {
    switch (boneId) {
      case 'root':
        return { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1 };
      case 'pelvis':
        return { x: 0, y: build.pelvisY, rotation: 0, scaleX: 1, scaleY: 1 };
      case 'torso':
        return { x: 0, y: 0, rotation: 0, scaleX: build.torsoScaleY, scaleY: build.torsoScaleY };
      case 'head':
        return {
          x: 0,
          y: build.neckY / build.torsoScaleY,
          rotation: 0,
          scaleX: 1 / build.torsoScaleY,
          scaleY: 1 / build.torsoScaleY,
        };
      case 'upper_arm_l':
        return {
          x: -build.shoulderHalfWidth / build.torsoScaleY,
          y: build.shoulderY / build.torsoScaleY,
          rotation: 0.12,
          scaleX: 1 / build.torsoScaleY,
          scaleY: 1 / build.torsoScaleY,
        };
      case 'forearm_l':
        return { x: 0, y: build.upperArmLength, rotation: -0.18, scaleX: 1, scaleY: 1 };
      case 'hand_l':
        return { x: 0, y: build.forearmLength, rotation: 0, scaleX: 1, scaleY: 1 };
      case 'upper_arm_r':
        return {
          x: build.shoulderHalfWidth / build.torsoScaleY,
          y: build.shoulderY / build.torsoScaleY,
          rotation: -0.12,
          scaleX: 1 / build.torsoScaleY,
          scaleY: 1 / build.torsoScaleY,
        };
      case 'forearm_r':
        return { x: 0, y: build.upperArmLength, rotation: 0.18, scaleX: 1, scaleY: 1 };
      case 'hand_r':
        return { x: 0, y: build.forearmLength, rotation: 0, scaleX: 1, scaleY: 1 };
      case 'leg_l':
        return { x: -build.hipHalfWidth, y: 2, rotation: 0.08, scaleX: 1, scaleY: 1 };
      case 'leg_r':
        return { x: build.hipHalfWidth, y: 2, rotation: -0.08, scaleX: 1, scaleY: 1 };
    }
  }
}
