/**
 * Public entry point for SiegeForge's PixiJS v8 Bone/Socket Character & Equipment Rig.
 */

export * from './types';
export {
  PIXI_RIG_DEFAULT_ENABLED,
  PIXI_RIG_ENABLED,
  PIXI_RIG_STORAGE_KEY,
  persistPixiRigEnabled,
  resolvePixiRigEnabled,
  resolveRigDebugEnabled,
  resolveRigTelemetryEnabled,
} from './config';
export {
  RigTelemetryTracker,
  type RigTelemetryReport,
} from './telemetry';
export {
  DEFAULT_SLOT_PIVOTS,
  SocketManifestStore,
  SocketManifestValidationError,
  loadSocketManifest,
  migrateLegacyHeroSpecsToManifest,
  validateSocketManifest,
  type ManifestFallbackReason,
  type ResolvedRigFrame,
} from './manifest';
export {
  CharacterRigController,
  type CharacterRigOptions,
  type ManifestFallbackListener,
  type RigPoseApplyOptions,
  type RigRuntimeSnapshot,
} from './CharacterRigController';
export {
  RigDebugOverlay,
  type RigDebugOverlayOptions,
} from './RigDebugOverlay';
export {
  HERO_BODY_PART_IDS,
  HERO_PART_TO_BONE,
  buildHeroPartCropManifest,
  type HeroBodyPartId,
  type HeroPartCropManifest,
  type HeroPartCropRegion,
  type HeroPartView,
  type HeroViewCropSpec,
} from './heroPartCrops';
export {
  destroyHeroPartTextureCache,
  getHeroPartAssetFilename,
  getLoadedHeroPartTexture,
  hasHeroPartAssetUrl,
  warmHeroPartTextures,
} from './heroPartAssets';
export {
  HeroRigBridge,
  getHeroPartCropManifest,
  getMigratedHeroManifest,
  getPreSplitArmorPack,
  registerPreSplitArmorPack,
  resolveUnifiedAnimFrame,
  type DebugPoseOverride,
  type HeroEquipmentRecord,
  type HeroRigSyncResult,
  type PreSplitArmorPack,
  type RuntimeHeroSyncInput,
} from './heroRigAdapter';
