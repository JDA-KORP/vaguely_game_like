/// <reference types="vite/client" />
/**
 * Runtime loader for offline-sliced real hero body-part textures
 * (`arena/assets/sprites/heroes/parts/{buildId}_{front|back}_{part}.webp`).
 *
 * Zero procedural/synthetic fallback geometry is ever generated here: if an
 * asset URL is missing, still loading, or failed to decode, `getLoadedHeroPartTexture`
 * returns `null` so `HeroRigBridge` can log the missing `(buildId, animName, frameIndex, slot)`
 * key and fall back cleanly to the legacy Pixi sprite stamp path.
 */

import { CanvasSource, Texture } from 'pixi.js';
import { bumpAssetVersion } from '../render/assetVersion.js';
import type { HeroBodyPartId, HeroPartView } from './heroPartCrops';

// Static Vite glob bundling all offline-sliced real hero body-part crops
const PART_URL_MODULES = import.meta.glob<string>('../../assets/sprites/heroes/parts/*.webp', {
  eager: true,
  import: 'default',
});

const PART_URLS = new Map<string, string>();
for (const [rawPath, url] of Object.entries(PART_URL_MODULES)) {
  const filename = rawPath.split('/').pop();
  if (filename && typeof url === 'string' && url.length > 0) {
    PART_URLS.set(filename, url);
  }
}

interface CachedPartTexture {
  url: string;
  img: HTMLImageElement;
  texture: Texture | null;
  loaded: boolean;
  failed: boolean;
}

const partTextureCache = new Map<string, CachedPartTexture>();

export function getHeroPartAssetFilename(
  buildId: string,
  view: HeroPartView,
  partId: HeroBodyPartId,
): string {
  return `${buildId}_${view}_${partId}.webp`;
}

export function hasHeroPartAssetUrl(
  buildId: string,
  view: HeroPartView,
  partId: HeroBodyPartId,
): boolean {
  return PART_URLS.has(getHeroPartAssetFilename(buildId, view, partId));
}

function createNearestTextureFromImage(img: HTMLImageElement): Texture | null {
  if (typeof document === 'undefined') return null;
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  if (!w || !h) return null;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(img, 0, 0);
  const source = new CanvasSource({
    resource: c,
    scaleMode: 'nearest',
    autoGenerateMipmaps: false,
  });
  return new Texture({ source });
}

/**
 * Returns the decoded nearest-neighbor PixiJS `Texture` for a real cropped hero body part,
 * or `null` if the asset is missing, failed, or still decoding asynchronously.
 */
export function getLoadedHeroPartTexture(
  buildId: string,
  view: HeroPartView,
  partId: HeroBodyPartId,
): { texture: Texture | null; status: 'ready' | 'loading' | 'missing' | 'failed' } {
  const filename = getHeroPartAssetFilename(buildId, view, partId);
  const url = PART_URLS.get(filename);
  if (!url) {
    return { texture: null, status: 'missing' };
  }
  if (typeof Image === 'undefined') {
    return { texture: null, status: 'loading' };
  }

  let entry = partTextureCache.get(filename);
  if (!entry) {
    const img = new Image();
    entry = { url, img, texture: null, loaded: false, failed: false };
    partTextureCache.set(filename, entry);

    img.onload = () => {
      if (!entry) return;
      entry.loaded = true;
      entry.texture = createNearestTextureFromImage(img);
      if (!entry.texture) {
        entry.failed = true;
      }
      bumpAssetVersion('hero');
    };
    img.onerror = () => {
      if (!entry) return;
      entry.failed = true;
      bumpAssetVersion('hero');
    };
    img.src = url;
  }

  if (entry.failed) {
    return { texture: null, status: 'failed' };
  }
  if (entry.loaded && entry.texture) {
    return { texture: entry.texture, status: 'ready' };
  }
  return { texture: null, status: 'loading' };
}

/**
 * Kicks off async loading for all 6 body parts of `(buildId, view)` up front.
 */
export function warmHeroPartTextures(buildId: string, view: HeroPartView): void {
  const parts: readonly HeroBodyPartId[] = ['head', 'torso', 'arm_l', 'arm_r', 'leg_l', 'leg_r'];
  for (const partId of parts) {
    getLoadedHeroPartTexture(buildId, view, partId);
  }
}

export function destroyHeroPartTextureCache(): void {
  for (const entry of partTextureCache.values()) {
    try {
      entry.texture?.destroy(true);
    } catch {}
  }
  partTextureCache.clear();
}
