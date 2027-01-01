/**
 * Lightweight reactive version counters bumped whenever async external PNG/WebP
 * assets finish loading so GPU sprite stamp caches invalidate immediately and
 * never retain stale procedural fallback frames.
 */

export const assetLoadVersions = {
  npc: 0,
  enemy: 0,
  prop: 0,
  ground: 0,
  item: 0,
  hero: 0,
};

export function bumpAssetVersion(category) {
  if (Object.prototype.hasOwnProperty.call(assetLoadVersions, category)) {
    assetLoadVersions[category] += 1;
  }
}
