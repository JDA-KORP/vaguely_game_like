/**
 * Render-Layer Scale Anchor (1.625x Larger Hero & Proportional World)
 *
 * Pure render-layer constants derived from data/worldScale.js without
 * mutating core/ or data/ modules.
 */

import { HERO_HEIGHT_M, HERO_RENDER_PX, PX_PER_METER } from '../data/worldScale.js';

export const RENDER_SCALE = 1.625; // Exact 13/8 integer-friendly scale within 1.55x-1.65x
export const HERO_RENDER_PX_SCALED = Math.round(HERO_RENDER_PX * RENDER_SCALE); // 101 px
export const RENDER_PX_PER_METER = PX_PER_METER * RENDER_SCALE; // ~56.6011 px/m

export const TILE_W = 64 * RENDER_SCALE; // 104 px
export const TILE_H = 32 * RENDER_SCALE; // 52 px
export const TILE_HALF_W = TILE_W / 2; // 52 px
export const TILE_HALF_H = TILE_H / 2; // 26 px

export { HERO_HEIGHT_M, HERO_RENDER_PX, PX_PER_METER };
