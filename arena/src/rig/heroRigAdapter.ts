/**
 * Adapter bridging SiegeForge's runtime hero/equipment state into the PixiJS v8
 * Bone/Socket CharacterRigController.
 *
 * Asset & Fallback Rules (Zero Procedural / Synthetic Geometry):
 * 1. Body parts (`head`, `torso`, `arm_l`, `arm_r`, `leg_l`, `leg_r`) are loaded
 *    exclusively from real offline-sliced hero sheet crops (`heroPartAssets.ts` +
 *    `heroPartCrops.ts`). No synthetic rectangles or colored placeholder shapes exist.
 * 2. Equipment (`weapon`, `shield`, `head`/crown, and transitional `chest` fallback)
 *    binds real loaded gear sprites directly to their socket Containers. Authored
 *    pre-split armor packs (`chest`, `mantle`, `sleeve_l`, `sleeve_r`) can be
 *    registered explicitly via `registerPreSplitArmorPack(...)`.
 * 3. If any required body-part crop or equipped slot texture is missing, `sync()`
 *    records the missing `(buildId, animName, frameIndex, slot)` key in telemetry
 *    and reports `ready: false` so the renderer cleanly falls back to the legacy
 *    PixiJS sprite stamp (or displays a visible missing-asset tag under F8 debug mode).
 */

import { CanvasSource, Texture } from 'pixi.js';
import {
  HERO_REF_SPECS,
  GEAR_SPRITE_META,
  resolveEquippedGearSpriteKey,
  getLoadedWeaponSprite,
  getLoadedBackGearSprite,
} from '../render/hero.js';
import { CharacterRigController } from './CharacterRigController';
import { resolveRigTelemetryEnabled } from './config';
import {
  HERO_BODY_PART_IDS,
  HERO_PART_TO_BONE,
  buildHeroPartCropManifest,
  type HeroPartCropManifest,
  type HeroPartView,
} from './heroPartCrops';
import { getLoadedHeroPartTexture, warmHeroPartTextures } from './heroPartAssets';
import { DEFAULT_SLOT_PIVOTS, migrateLegacyHeroSpecsToManifest } from './manifest';
import { RigTelemetryTracker, type RigTelemetryReport } from './telemetry';
import type {
  AnimName,
  BodyPartAsset,
  BoneId,
  EquippedSlotAsset,
  LegacyHeroSpec,
  UnifiedSocketManifest,
} from './types';

export interface HeroEquipmentRecord {
  MainHand?: Record<string, unknown> | null;
  OffHand?: Record<string, unknown> | null;
  Helmet?: Record<string, unknown> | null;
  Chest?: Record<string, unknown> | null;
  Gloves?: Record<string, unknown> | null;
  Boots?: Record<string, unknown> | null;
  Amulet?: Record<string, unknown> | null;
}

export interface DebugPoseOverride {
  animName: AnimName;
  frameIndex: number;
  flipX?: boolean;
}

export interface RuntimeHeroSyncInput {
  classId: string;
  poseState: string;
  strideStep?: number;
  phaseT?: number;
  flipX: boolean;
  facingBack: boolean;
  screenX: number;
  screenY: number;
  sizePx: number;
  liftPx?: number;
  stealth?: boolean;
  hitFlash?: boolean;
  equipment?: HeroEquipmentRecord | null;
  /** Optional frame-stepper lock from the debug inspector for verifying individual poses. */
  debugPoseOverride?: DebugPoseOverride | null;
}

export interface HeroRigSyncResult {
  /** True when all required real body crops AND equipped gear textures are bound and ready. */
  ready: boolean;
  /** True when all 6 real cropped body parts (`head`, `torso`, `arm_l`, `arm_r`, `leg_l`, `leg_r`) are ready. */
  bodyReady: boolean;
  /** Missing or unready body-part slot names for this frame. */
  missingBodyParts: string[];
  /** Missing or unready equipped gear slot names for this frame. */
  missingEquipSlots: string[];
  /** Formatted `(buildId, animName, frameIndex, slot)` keys for telemetry & F8 debug tag display. */
  missingKeys: string[];
}

/**
 * Authored pre-split armor pack providing independent textures for chest, mantle,
 * left/right sleeves, and optional extreme strike/hit texture overrides.
 */
export interface PreSplitArmorPack {
  chest: EquippedSlotAsset;
  mantle?: EquippedSlotAsset | null;
  sleeve_l?: EquippedSlotAsset | null;
  sleeve_r?: EquippedSlotAsset | null;
  /** Optional back-view specific slot assets when facing away (`*_back` animations). */
  back?: {
    chest?: EquippedSlotAsset;
    mantle?: EquippedSlotAsset | null;
    sleeve_l?: EquippedSlotAsset | null;
    sleeve_r?: EquippedSlotAsset | null;
  };
}

function makePixelTexture(canvas: HTMLCanvasElement): Texture {
  const source = new CanvasSource({
    resource: canvas,
    scaleMode: 'nearest',
    autoGenerateMipmaps: false,
  });
  return new Texture({ source });
}

/**
 * Global registry for authored pre-split armor packs (`chest`, `mantle`, `sleeve_l`, `sleeve_r`).
 * Only returns explicitly authored packs — never synthesizes procedural placeholder armor.
 * Unregistered chests bind their real legacy combined sprite directly to the `chest` socket.
 */
const PRE_SPLIT_ARMOR_REGISTRY = new Map<string, PreSplitArmorPack>();

export function registerPreSplitArmorPack(chestKey: string, pack: PreSplitArmorPack): void {
  PRE_SPLIT_ARMOR_REGISTRY.set(chestKey, pack);
}

export function getPreSplitArmorPack(chestKey: string): PreSplitArmorPack | null {
  return PRE_SPLIT_ARMOR_REGISTRY.get(chestKey) ?? null;
}

/**
 * Maps runtime simulation animation state + facing into explicit unified `(animName, frameIndex)`
 * keeping dedicated `*_back` animation names rather than mirroring front views.
 */
export function resolveUnifiedAnimFrame(
  poseState: string,
  strideStep: number = 0,
  phaseT: number = 0,
  facingBack: boolean = false,
): { animName: AnimName; frameIndex: number } {
  const suffix = facingBack ? '_back' : '';
  if (poseState === 'windup') {
    return { animName: `windup${suffix}`, frameIndex: 0 };
  }
  if (poseState === 'strike' || poseState === 'attack' || poseState === 'cast' || poseState === 'dash') {
    return { animName: `strike${suffix}`, frameIndex: 0 };
  }
  if (poseState === 'recover') {
    return phaseT < 0.55
      ? { animName: `strike${suffix}`, frameIndex: 0 }
      : { animName: `idle${suffix}`, frameIndex: 0 };
  }
  if (poseState === 'hit' || poseState === 'hitstun' || poseState === 'stun') {
    return { animName: `hit${suffix}`, frameIndex: 0 };
  }
  if (poseState === 'walk' || poseState === 'move') {
    const beat = (((strideStep || 0) % 4) + 4) % 4;
    return { animName: `walk${suffix}`, frameIndex: beat };
  }
  return { animName: `idle${suffix}`, frameIndex: 0 };
}

let cachedMigratedManifest: UnifiedSocketManifest | null = null;
let cachedCropManifest: HeroPartCropManifest | null = null;

export function getMigratedHeroManifest(): UnifiedSocketManifest {
  if (!cachedMigratedManifest) {
    cachedMigratedManifest = migrateLegacyHeroSpecsToManifest(
      HERO_REF_SPECS as unknown as Record<string, LegacyHeroSpec>,
      { referenceSizePx: 160, groundFracY: 0.93, includeBackViews: true, defaultStrikeOverrides: true },
    );
  }
  return cachedMigratedManifest;
}

export function getHeroPartCropManifest(): HeroPartCropManifest {
  if (!cachedCropManifest) {
    cachedCropManifest = buildHeroPartCropManifest(
      HERO_REF_SPECS as unknown as Record<string, LegacyHeroSpec>,
      160,
      0.93,
    );
  }
  return cachedCropManifest;
}

/**
 * Stateful bridge synchronizing the live PixiJS `CharacterRigController` with SiegeForge's
 * active hero build, real cropped hero body parts, and 7-slot equipment.
 */
export class HeroRigBridge {
  public readonly controller: CharacterRigController;
  public readonly telemetry: RigTelemetryTracker;

  private readonly rawImageTexCache = new WeakMap<HTMLImageElement | HTMLCanvasElement, Texture>();
  private readonly cropManifest: HeroPartCropManifest;

  private lastBodySig = '';
  private lastEqSig = '';
  private lastSyncResult: HeroRigSyncResult = {
    ready: false,
    bodyReady: false,
    missingBodyParts: [],
    missingEquipSlots: [],
    missingKeys: [],
  };

  constructor(
    manifest: UnifiedSocketManifest = getMigratedHeroManifest(),
    options: { telemetryEnabled?: boolean } = {},
  ) {
    this.cropManifest = getHeroPartCropManifest();
    this.telemetry = new RigTelemetryTracker({
      enabled: options.telemetryEnabled ?? resolveRigTelemetryEnabled(),
    });
    this.controller = new CharacterRigController(manifest, {
      buildId: 'warrior',
      rigScale: 1,
      onManifestFallback: (buildId, animName, frameIndex, reason) => {
        this.telemetry.recordMissingSocketEntry(buildId, animName, frameIndex, reason);
      },
    });
  }

  public setTelemetryEnabled(enabled: boolean): void {
    this.telemetry.setEnabled(enabled);
  }

  public getTelemetryReport(): RigTelemetryReport {
    return this.telemetry.getReport();
  }

  public getLastSyncResult(): HeroRigSyncResult {
    return this.lastSyncResult;
  }

  public sync(input: RuntimeHeroSyncInput): HeroRigSyncResult {
    const buildId = input.classId === 'hero' ? 'warrior' : input.classId || 'warrior';

    // 1. Resolve active animation + frame (live simulation or debug frame stepper override)
    const override = input.debugPoseOverride ?? null;
    const resolvedAnim = override
      ? { animName: override.animName, frameIndex: override.frameIndex }
      : resolveUnifiedAnimFrame(
          input.poseState,
          input.strideStep ?? 0,
          input.phaseT ?? 0,
          input.facingBack,
        );
    const animName = String(resolvedAnim.animName);
    const frameIndex = resolvedAnim.frameIndex;
    const isBackAnim = animName.endsWith('_back');
    const view: HeroPartView = isBackAnim ? 'back' : 'front';
    const flipX = override?.flipX !== undefined ? override.flipX : input.flipX;

    // Pre-warm both front and back crop sets for the active class
    warmHeroPartTextures(buildId, view);

    // 2. Bind real offline-sliced hero body-part crops (zero procedural fallback shapes!)
    const missingBodyParts: string[] = [];
    const missingEquipSlots: string[] = [];
    const missingKeys: string[] = [];

    const viewCrops = this.cropManifest[buildId]?.[view] ?? null;
    const store = this.controller.getManifestStore();
    const buildProfile = store.getBuild(buildId);
    const idleFrame = store.resolve(buildId, isBackAnim ? 'idle_back' : 'idle', 0).frame;

    const pelvisIdleRot = idleFrame.bones.pelvis?.rotation ?? 0;
    const torsoIdleRot = idleFrame.bones.torso?.rotation ?? 0;
    const torsoWorldIdleRot = pelvisIdleRot + torsoIdleRot;

    const bodyPartAssets: Partial<Record<BoneId, BodyPartAsset | null>> = {
      root: null,
      pelvis: null,
      forearm_l: null,
      hand_l: null,
      forearm_r: null,
      hand_r: null,
    };

    const partStates: string[] = [];
    for (const partId of HERO_BODY_PART_IDS) {
      const boneId = HERO_PART_TO_BONE[partId];
      const crop = viewCrops?.parts[partId] ?? null;
      const loaded = getLoadedHeroPartTexture(buildId, view, partId);

      if (!crop || !loaded.texture) {
        bodyPartAssets[boneId] = null;
        missingBodyParts.push(partId);
        // Log missing/failed textures cleanly (skip spamming while initial async fetch is still in flight)
        const key =
          loaded.status === 'missing' || loaded.status === 'failed' || !crop
            ? this.telemetry.recordMissingSlotTexture(buildId, animName, frameIndex, `body:${partId}`)
            : `(${buildId}, ${animName}, ${frameIndex}, body:${partId}[loading])`;
        missingKeys.push(key);
        partStates.push(`${partId}:0`);
        continue;
      }

      // Calibrate each cropped limb's local rotation offset so idle#0 aligns 1:1 with the source sheet
      let rotationOffset = 0;
      let baseScale = 1;
      if (partId === 'torso') {
        baseScale = 1 / Math.max(0.01, buildProfile.torsoScaleY);
        rotationOffset = -torsoWorldIdleRot;
      } else if (partId === 'head') {
        rotationOffset = -(torsoWorldIdleRot + (idleFrame.bones.head?.rotation ?? 0));
      } else if (partId === 'arm_l') {
        rotationOffset = -(torsoWorldIdleRot + (idleFrame.bones.upper_arm_l?.rotation ?? 0));
      } else if (partId === 'arm_r') {
        rotationOffset = -(torsoWorldIdleRot + (idleFrame.bones.upper_arm_r?.rotation ?? 0));
      } else if (partId === 'leg_l') {
        rotationOffset = -(pelvisIdleRot + (idleFrame.bones.leg_l?.rotation ?? 0.08));
      } else if (partId === 'leg_r') {
        rotationOffset = -(pelvisIdleRot + (idleFrame.bones.leg_r?.rotation ?? -0.08));
      }

      bodyPartAssets[boneId] = {
        texture: loaded.texture,
        pivotX: crop.pivotX,
        pivotY: crop.pivotY,
        pivotUnit: 'px',
        baseScale,
        rotationOffset,
        applyTorsoWidthScale: false,
      };
      partStates.push(`${partId}:1`);
    }

    const bodySig = `${buildId}|${view}|${partStates.join(',')}`;
    if (bodySig !== this.lastBodySig) {
      this.lastBodySig = bodySig;
      this.controller.setBodyParts(bodyPartAssets);
    }

    // 3. Bind real equipment sprites directly to their socket Containers
    const eq = input.equipment ?? {};
    const helmKey = eq.Helmet ? resolveEquippedGearSpriteKey(eq.Helmet, 'Helmet', buildId) : null;
    const chestKey = eq.Chest ? resolveEquippedGearSpriteKey(eq.Chest, 'Chest', buildId) : null;
    const mainKey = eq.MainHand ? resolveEquippedGearSpriteKey(eq.MainHand, 'MainHand', buildId) : null;
    const offKey = eq.OffHand ? resolveEquippedGearSpriteKey(eq.OffHand, 'OffHand', buildId) : null;

    const helmEntry = this.resolveGearEntry(helmKey, isBackAnim);
    const chestPack = chestKey ? getPreSplitArmorPack(chestKey) : null;
    const chestFallbackEntry = chestKey && !chestPack ? this.resolveGearEntry(chestKey, isBackAnim) : null;
    const mainEntry = this.resolveGearEntry(mainKey, isBackAnim);
    const offEntry = this.resolveGearEntry(offKey, isBackAnim);

    // Record missing equipped slot textures instead of inventing placeholders
    if (helmKey && !helmEntry) {
      missingEquipSlots.push('head');
      missingKeys.push(this.telemetry.recordMissingSlotTexture(buildId, animName, frameIndex, `head:${helmKey}`));
    }
    if (chestKey && !chestPack && !chestFallbackEntry) {
      missingEquipSlots.push('chest');
      missingKeys.push(this.telemetry.recordMissingSlotTexture(buildId, animName, frameIndex, `chest:${chestKey}`));
    }
    if (mainKey && !mainEntry) {
      missingEquipSlots.push('weapon');
      missingKeys.push(this.telemetry.recordMissingSlotTexture(buildId, animName, frameIndex, `weapon:${mainKey}`));
    }
    if (offKey && !offEntry) {
      missingEquipSlots.push('shield');
      missingKeys.push(this.telemetry.recordMissingSlotTexture(buildId, animName, frameIndex, `shield:${offKey}`));
    }

    const eqSig = [
      buildId,
      isBackAnim ? 1 : 0,
      `${helmKey || ''}:${helmEntry ? 1 : 0}`,
      `${chestKey || ''}:${chestPack ? 'P' : chestFallbackEntry ? 'F' : 0}`,
      `${mainKey || ''}:${mainEntry ? 1 : 0}`,
      `${offKey || ''}:${offEntry ? 1 : 0}`,
    ].join('|');

    if (eqSig !== this.lastEqSig) {
      this.lastEqSig = eqSig;
      this.applyEquipmentBindings(
        isBackAnim,
        helmKey,
        helmEntry,
        chestKey,
        chestPack,
        chestFallbackEntry,
        mainKey,
        mainEntry,
        offKey,
        offEntry,
      );
    }

    // 4. Apply unified (buildId, animName, frameIndex) pose & root isometric placement
    const rigScale = Math.max(0.25, (input.sizePx || 101) / (160 * 0.875));
    this.controller.setWorldPosition(input.screenX, input.screenY);
    this.controller.applyPose(buildId, resolvedAnim.animName, resolvedAnim.frameIndex, {
      flipX,
      rigScale,
      liftPx: input.liftPx ?? 0,
      alpha: input.stealth ? 0.52 : 1,
      tint: input.hitFlash ? 0xffffff : undefined,
    });

    const bodyReady = missingBodyParts.length === 0;
    const ready = bodyReady && missingEquipSlots.length === 0;
    this.lastSyncResult = {
      ready,
      bodyReady,
      missingBodyParts,
      missingEquipSlots,
      missingKeys,
    };
    return this.lastSyncResult;
  }

  private resolveGearEntry(
    key: string | null,
    facingBack: boolean,
  ): { img: HTMLImageElement | HTMLCanvasElement } | null {
    if (!key) return null;
    if (facingBack) {
      const back = getLoadedBackGearSprite(key) as { img: HTMLImageElement | HTMLCanvasElement } | null;
      if (back) return back;
    }
    return (getLoadedWeaponSprite(key) as { img: HTMLImageElement | HTMLCanvasElement } | null) ?? null;
  }

  private getTextureForImage(img: HTMLImageElement | HTMLCanvasElement): Texture {
    let tex = this.rawImageTexCache.get(img);
    if (!tex) {
      const c = document.createElement('canvas');
      const w = ('naturalWidth' in img ? img.naturalWidth : img.width) || img.width || 64;
      const h = ('naturalHeight' in img ? img.naturalHeight : img.height) || img.height || 64;
      c.width = w;
      c.height = h;
      const ctx = c.getContext('2d');
      if (ctx) {
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(img, 0, 0);
      }
      tex = makePixelTexture(c);
      this.rawImageTexCache.set(img, tex);
    }
    return tex;
  }

  private applyEquipmentBindings(
    isBackAnim: boolean,
    helmKey: string | null,
    helmEntry: { img: HTMLImageElement | HTMLCanvasElement } | null,
    chestKey: string | null,
    chestPack: PreSplitArmorPack | null,
    chestFallbackEntry: { img: HTMLImageElement | HTMLCanvasElement } | null,
    mainKey: string | null,
    mainEntry: { img: HTMLImageElement | HTMLCanvasElement } | null,
    offKey: string | null,
    offEntry: { img: HTMLImageElement | HTMLCanvasElement } | null,
  ): void {
    const metaMap = GEAR_SPRITE_META as Record<string, Record<string, unknown>>;

    // Helmet / Crown -> `head` socket
    if (helmKey && helmEntry) {
      const meta = metaMap[helmKey] ?? {};
      this.controller.setEquipment('head', {
        texture: this.getTextureForImage(helmEntry.img),
        pivotX: typeof meta.gx === 'number' ? meta.gx : DEFAULT_SLOT_PIVOTS.head.x,
        pivotY: typeof meta.gy === 'number' ? meta.gy : DEFAULT_SLOT_PIVOTS.head.y,
        baseScale: typeof meta.scale === 'number' ? meta.scale * 0.72 : 0.65,
        itemId: helmKey,
      });
    } else {
      this.controller.setEquipment('head', null);
    }

    // Chest + Mantle + Sleeves: authored pre-split pack if registered, else real combined chest on `chest` socket only
    if (chestPack) {
      const backSet = isBackAnim ? chestPack.back : undefined;
      this.controller.setEquipment('chest', backSet?.chest ?? chestPack.chest);
      this.controller.setEquipment(
        'mantle',
        backSet && 'mantle' in backSet ? (backSet.mantle ?? null) : (chestPack.mantle ?? null),
      );
      this.controller.setEquipment(
        'sleeve_l',
        backSet && 'sleeve_l' in backSet ? (backSet.sleeve_l ?? null) : (chestPack.sleeve_l ?? null),
      );
      this.controller.setEquipment(
        'sleeve_r',
        backSet && 'sleeve_r' in backSet ? (backSet.sleeve_r ?? null) : (chestPack.sleeve_r ?? null),
      );
    } else if (chestKey && chestFallbackEntry) {
      this.telemetry.recordLegacyChestFallback(chestKey);
      const meta = metaMap[chestKey] ?? {};
      this.controller.setEquipment('chest', {
        texture: this.getTextureForImage(chestFallbackEntry.img),
        pivotX: 0.5,
        pivotY: 0.14,
        baseScale: typeof meta.scale === 'number' ? meta.scale * 0.86 : 0.74,
        itemId: `${chestKey}:legacy`,
      });
      this.controller.setEquipment('mantle', null);
      this.controller.setEquipment('sleeve_l', null);
      this.controller.setEquipment('sleeve_r', null);
    } else {
      this.controller.setEquipment('chest', null);
      this.controller.setEquipment('mantle', null);
      this.controller.setEquipment('sleeve_l', null);
      this.controller.setEquipment('sleeve_r', null);
    }

    // MainHand -> `weapon` socket (attached to `hand_r`)
    if (mainKey && mainEntry) {
      const meta = metaMap[mainKey] ?? {};
      this.controller.setEquipment('weapon', {
        texture: this.getTextureForImage(mainEntry.img),
        pivotX: typeof meta.gx === 'number' ? meta.gx : DEFAULT_SLOT_PIVOTS.weapon.x,
        pivotY: typeof meta.gy === 'number' ? meta.gy : DEFAULT_SLOT_PIVOTS.weapon.y,
        baseScale: typeof meta.scale === 'number' ? meta.scale * 0.82 : 0.8,
        itemId: mainKey,
      });
    } else {
      this.controller.setEquipment('weapon', null);
    }

    // OffHand -> `shield` socket (attached to `hand_l`)
    if (offKey && offEntry) {
      const meta = metaMap[offKey] ?? {};
      this.controller.setEquipment('shield', {
        texture: this.getTextureForImage(offEntry.img),
        pivotX: typeof meta.gx === 'number' ? meta.gx : DEFAULT_SLOT_PIVOTS.shield.x,
        pivotY: typeof meta.gy === 'number' ? meta.gy : DEFAULT_SLOT_PIVOTS.shield.y,
        baseScale: typeof meta.scale === 'number' ? meta.scale * 0.78 : 0.75,
        itemId: offKey,
      });
    } else {
      this.controller.setEquipment('shield', null);
    }
  }

  public destroy(): void {
    this.controller.destroy();
  }
}
