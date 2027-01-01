/**
 * SiegeForge 16 — PixiJS v8 WebGL 2D Hardware-Accelerated Renderer
 *
 * Replaces per-frame Canvas 2D software rasterization with GPU-batched WebGL
 * sprites and vector passes while preserving 100% visual parity with all
 * procedural pixel art (heroes, 7-slot gear, 36 unique/mythic/set weapons,
 * 40+ enemies & bosses, terrain chunks, camp structures, loot beams, VFX).
 */

import {
  Application,
  Container,
  Sprite,
  Graphics,
  Texture,
  CanvasSource,
  TextureStyle,
} from 'pixi.js';

import {
  getTintedSprite,
  drawHeroArticulated,
  drawCompanionArticulated,
} from '../sprites.js';
import {
  drawCompositeEnemy,
  getEnemyHitRadius,
  getEnemyScreenHitbox,
} from './enemies.js';
import { drawCompositeNpc } from './npcs.js';
import { drawItemIcon } from './items.js';
import { RARITIES } from '../gear.js';
import { getVfxSprite } from '../vfxSprites.js';
import {
  getBakedChunkGround,
  drawPixelProp,
  drawDenVisual,
  drawBossShrineVisual,
  drawEdgePortalVisual,
} from '../terrainArt.js';
import {
  getObstacleScreenBounds,
  getPlayerScreenBodyRect,
  isPlayerOccludedByObstacle,
  isStructureKind,
  updateObstacleOcclusionAlpha,
} from './structures.js';
import { CHUNK_SIZE } from '../core/chunkGen.js';
import { TILE_W, TILE_H, HERO_RENDER_PX_SCALED, RENDER_SCALE } from './renderScale.js';
import { ENEMY_SKILL_THEMES } from '../core/enemySkills.js';
import { assetLoadVersions } from './assetVersion.js';
import { HeroRigBridge, RigDebugOverlay } from '../rig/index.ts';

// ---------------------------------------------------------------------------
// Fast CSS color -> { color: 0xRRGGBB, alpha: 0..1 } cache
// ---------------------------------------------------------------------------
const COLOR_CACHE = new Map();

function parseColor(css, fallback = 0xffffff, fallbackAlpha = 1) {
  if (typeof css === 'number') return { color: css, alpha: fallbackAlpha };
  if (!css || typeof css !== 'string') return { color: fallback, alpha: fallbackAlpha };
  const hit = COLOR_CACHE.get(css);
  if (hit) return hit;

  let color = fallback;
  let alpha = fallbackAlpha;
  const s = css.trim();
  if (s[0] === '#') {
    if (s.length === 4) {
      const r = parseInt(s[1] + s[1], 16);
      const g = parseInt(s[2] + s[2], 16);
      const b = parseInt(s[3] + s[3], 16);
      color = (r << 16) | (g << 8) | b;
    } else if (s.length >= 7) {
      color = parseInt(s.slice(1, 7), 16) & 0xffffff;
      if (s.length === 9) {
        alpha = parseInt(s.slice(7, 9), 16) / 255;
      }
    }
  } else if (s.startsWith('rgba(') || s.startsWith('rgb(')) {
    const inside = s.slice(s.indexOf('(') + 1, s.lastIndexOf(')'));
    const parts = inside.split(',');
    if (parts.length >= 3) {
      const r = Math.max(0, Math.min(255, Math.round(parseFloat(parts[0]) || 0)));
      const g = Math.max(0, Math.min(255, Math.round(parseFloat(parts[1]) || 0)));
      const b = Math.max(0, Math.min(255, Math.round(parseFloat(parts[2]) || 0)));
      color = (r << 16) | (g << 8) | b;
      if (parts.length >= 4) {
        const a = parseFloat(parts[3]);
        if (Number.isFinite(a)) alpha = Math.max(0, Math.min(1, a));
      }
    }
  }
  const entry = { color: Number.isFinite(color) ? color : fallback, alpha };
  if (COLOR_CACHE.size < 512) COLOR_CACHE.set(css, entry);
  return entry;
}

function makeCanvasTexture(canvas, scaleMode = 'nearest') {
  const source = new CanvasSource({
    resource: canvas,
    scaleMode,
    autoGenerateMipmaps: false,
  });
  return new Texture({ source });
}

// ---------------------------------------------------------------------------
// Bounded LRU GPU Texture Cache (auto-destroys evicted VRAM textures)
// ---------------------------------------------------------------------------
class LruTextureCache {
  constructor(maxEntries = 200) {
    this.maxEntries = maxEntries;
    this.map = new Map();
  }

  get(key) {
    const entry = this.map.get(key);
    if (!entry) return null;
    this.map.delete(key);
    this.map.set(key, entry);
    return entry;
  }

  set(key, entry) {
    const existing = this.map.get(key);
    if (existing) {
      if (existing.texture && existing.texture !== entry.texture) {
        existing.texture.destroy(true);
      }
      this.map.delete(key);
    }
    this.map.set(key, entry);
    if (this.map.size > this.maxEntries) {
      const oldestKey = this.map.keys().next().value;
      const oldest = this.map.get(oldestKey);
      this.map.delete(oldestKey);
      if (oldest?.texture) {
        try {
          oldest.texture.destroy(true);
        } catch {}
      }
    }
    return entry;
  }

  clear() {
    for (const entry of this.map.values()) {
      if (entry?.texture) {
        try {
          entry.texture.destroy(true);
        } catch {}
      }
    }
    this.map.clear();
  }
}

// ---------------------------------------------------------------------------
// Zero-allocation Sprite Pool (resets transforms cleanly per frame)
// ---------------------------------------------------------------------------
class SpritePool {
  constructor(container, defaultBlendMode = 'normal') {
    this.container = container;
    this.defaultBlendMode = defaultBlendMode;
    this.sprites = [];
    this.used = 0;
  }

  beginFrame() {
    this.used = 0;
  }

  acquire(texture) {
    let spr;
    if (this.used < this.sprites.length) {
      spr = this.sprites[this.used];
      if (spr.texture !== texture) spr.texture = texture;
    } else {
      spr = new Sprite(texture);
      this.sprites.push(spr);
      this.container.addChild(spr);
    }
    this.used++;
    spr.visible = true;
    spr.alpha = 1;
    spr.tint = 0xffffff;
    spr.rotation = 0;
    spr.scale.set(1, 1);
    spr.anchor.set(0, 0);
    spr.blendMode = this.defaultBlendMode;
    spr.zIndex = this.used;
    return spr;
  }

  endFrame() {
    for (let i = this.used; i < this.sprites.length; i++) {
      this.sprites[i].visible = false;
    }
  }
}

// ---------------------------------------------------------------------------
// Dynamic Reusable Canvas-Backed Texture (Hero, Companion, Minions, Minimap)
// ---------------------------------------------------------------------------
function createDynamicStamp(width, height, scaleMode = 'nearest') {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = scaleMode === 'linear';
  const texture = makeCanvasTexture(canvas, scaleMode);
  return { canvas, ctx, texture, width, height, lastSig: '' };
}

// ---------------------------------------------------------------------------
// Utility GPU Textures baked ONCE at init (0 per-frame allocations)
// ---------------------------------------------------------------------------
function createUtilityTextures() {
  // 1. 2x2 solid white pixel for fast tinted quads
  const pxC = document.createElement('canvas');
  pxC.width = 2;
  pxC.height = 2;
  const pxCtx = pxC.getContext('2d');
  pxCtx.fillStyle = '#ffffff';
  pxCtx.fillRect(0, 0, 2, 2);

  // 2. Vertical additive rarity loot beam (16x64, bright base -> soft fade top)
  const beamC = document.createElement('canvas');
  beamC.width = 16;
  beamC.height = 64;
  const bCtx = beamC.getContext('2d');
  const bg = bCtx.createLinearGradient(0, 64, 0, 0);
  bg.addColorStop(0, 'rgba(255,255,255,0.95)');
  bg.addColorStop(0.35, 'rgba(255,255,255,0.52)');
  bg.addColorStop(0.75, 'rgba(255,255,255,0.16)');
  bg.addColorStop(1, 'rgba(255,255,255,0)');
  bCtx.fillStyle = bg;
  bCtx.fillRect(2, 0, 12, 64);
  const coreG = bCtx.createLinearGradient(0, 64, 0, 8);
  coreG.addColorStop(0, 'rgba(255,255,255,1)');
  coreG.addColorStop(1, 'rgba(255,255,255,0)');
  bCtx.fillStyle = coreG;
  bCtx.fillRect(6, 8, 4, 56);

  // 3. 16x16 4-point RO pixel sparkle star
  const starC = document.createElement('canvas');
  starC.width = 16;
  starC.height = 16;
  const sCtx = starC.getContext('2d');
  sCtx.fillStyle = '#ffffff';
  sCtx.fillRect(1, 7, 14, 2);
  sCtx.fillRect(7, 1, 2, 14);
  sCtx.fillRect(5, 5, 6, 6);

  // 4. Crisp 24K golden bullet slug (14x6)
  const bulC = document.createElement('canvas');
  bulC.width = 14;
  bulC.height = 6;
  const uCtx = bulC.getContext('2d');
  uCtx.fillStyle = '#78350f';
  uCtx.fillRect(1, 0, 12, 6);
  uCtx.fillStyle = '#eab308';
  uCtx.fillRect(2, 1, 10, 4);
  uCtx.fillStyle = '#fef9c3';
  uCtx.fillRect(7, 1, 5, 3);
  uCtx.fillStyle = '#ffffff';
  uCtx.fillRect(11, 2, 2, 2);

  // 5. Soft radial glow (64x64) for additive spell/aura cores
  const glowC = document.createElement('canvas');
  glowC.width = 64;
  glowC.height = 64;
  const gCtx = glowC.getContext('2d');
  const rg = gCtx.createRadialGradient(32, 32, 2, 32, 32, 32);
  rg.addColorStop(0, 'rgba(255,255,255,0.95)');
  rg.addColorStop(0.4, 'rgba(255,255,255,0.38)');
  rg.addColorStop(1, 'rgba(255,255,255,0)');
  gCtx.fillStyle = rg;
  gCtx.fillRect(0, 0, 64, 64);

  return {
    whitePx: makeCanvasTexture(pxC, 'nearest'),
    lootBeam: makeCanvasTexture(beamC, 'linear'),
    sparkleStar: makeCanvasTexture(starC, 'nearest'),
    goldBullet: makeCanvasTexture(bulC, 'nearest'),
    softGlow: makeCanvasTexture(glowC, 'linear'),
  };
}

// Animated prop kinds whose visual changes over time
const ANIMATED_PROP_KINDS = new Set([
  'campfire',
  'torch',
  'brazier',
  'lava_pool',
  'banner',
  'royal_banner',
  'fountain',
  'hearth_pyre',
  'soul_brazier',
  'crystal_spire',
  'crystal_cluster',
  'arcane_obelisk',
  'magic_lantern',
  'den_nest',
  'boss_altar',
]);

// Helper to draw a dashed isometric ellipse in PixiJS v8 Graphics
function drawDashedIsoEllipse(g, cx, cy, rx, ry, color, width, alpha, dashCount = 18, phase = 0) {
  if (rx <= 1 || ry <= 1 || alpha <= 0.01) return;
  const step = (Math.PI * 2) / dashCount;
  for (let i = 0; i < dashCount; i++) {
    const a0 = phase + i * step;
    const a1 = a0 + step * 0.56;
    g.moveTo(cx + Math.cos(a0) * rx, cy + Math.sin(a0) * ry)
      .lineTo(cx + Math.cos(a1) * rx, cy + Math.sin(a1) * ry);
  }
  g.stroke({ color, width, alpha });
}

function drawSafeArc(g, cx, cy, r, a0, a1, color, width, alpha) {
  if (r <= 1 || alpha <= 0.01) return;
  g.moveTo(cx + Math.cos(a0) * r, cy + Math.sin(a0) * r)
    .arc(cx, cy, r, a0, a1)
    .stroke({ color, width, alpha, cap: 'round' });
}

function drawIsoPentagram(g, cx, cy, rx, ry, rot, color, width, alpha) {
  const pts = [];
  for (let i = 0; i < 5; i++) {
    const idx = (i * 2) % 5;
    const a = rot - Math.PI / 2 + (idx / 5) * Math.PI * 2;
    pts.push(cx + Math.cos(a) * rx, cy + Math.sin(a) * ry);
  }
  g.poly(pts, true).stroke({ color, width, alpha });
}

// ---------------------------------------------------------------------------
// Main PixiArenaRenderer Class
// ---------------------------------------------------------------------------
export class PixiArenaRenderer {
  constructor(engine) {
    this.engine = engine;
    this.app = null;
    this.ready = false;
    this.failed = false;
    this._destroyed = false;
    this._width = 800;
    this._height = 600;
    this._renderScale = 1;

    // GPU texture caches
    this.chunkTexCache = new LruTextureCache(108);
    this.obstacleTexCache = new LruTextureCache(240);
    this.enemyTexCache = new LruTextureCache(240);
    this.npcTexCache = new LruTextureCache(36);
    this.propVisualTexCache = new LruTextureCache(48);
    this.itemIconTexCache = new LruTextureCache(140);
    this.labelTexCache = new LruTextureCache(160);
    this.floatTextTexCache = new LruTextureCache(200);
    this.vignetteTexMap = new Map();
    this.staticCanvasTexMap = new Map(); // Weak/small bounded map for getVfxSprite & getTintedSprite

    // Dynamic actor stamps
    this.heroStamp = null;
    this.partnerStamp = null;
    this.minionStamps = [];
    this.minimapStampTex = null;
    this.minimapLastVersion = -1;
    this.minimapLastKey = '';

    // Reactive async asset-load version tracking (clears stale procedural fallbacks immediately on PNG load)
    this._seenAssetVersions = {
      npc: assetLoadVersions.npc,
      enemy: assetLoadVersions.enemy,
      prop: assetLoadVersions.prop,
      ground: assetLoadVersions.ground,
      item: assetLoadVersions.item,
      hero: assetLoadVersions.hero,
    };
  }

  async init(canvas, width, height, renderScale = 1) {
    this._width = Math.max(240, Math.floor(width || canvas.width || 800));
    this._height = Math.max(240, Math.floor(height || canvas.height || 600));
    this._renderScale = renderScale || 1;

    try {
      TextureStyle.defaultOptions.scaleMode = 'nearest';
      const app = new Application();
      await app.init({
        canvas,
        width: this._width,
        height: this._height,
        preference: 'webgl',
        antialias: false,
        autoDensity: false,
        backgroundColor: 0x07090e,
        backgroundAlpha: 1,
        powerPreference: 'high-performance',
        autoStart: false,
        roundPixels: true,
      });

      if (this._destroyed) {
        app.destroy(false, { children: true });
        return false;
      }

      this.app = app;
      this.app.stage.scale.set(this._renderScale, this._renderScale);
      canvas.style.width = '100%';
      canvas.style.height = '100%';
      this.utilTex = createUtilityTextures();

      // Dynamic offscreen stamps
      this.heroStamp = createDynamicStamp(220, 240, 'nearest');
      this.partnerStamp = createDynamicStamp(150, 170, 'nearest');
      this.minionStamps = [];
      for (let i = 0; i < 8; i++) {
        this.minionStamps.push(createDynamicStamp(140, 160, 'nearest'));
      }

      this._buildSceneGraph();
      this.ready = true;
      return true;
    } catch (err) {
      console.warn('[PixiArenaRenderer] WebGL init failed; falling back to Canvas 2D:', err);
      this.failed = true;
      this.ready = false;
      return false;
    }
  }

  _buildSceneGraph() {
    const stage = this.app.stage;

    // 1. Floor chunks & fallback diamonds
    this.floorFallbackGfx = new Graphics();
    this.floorLayer = new Container();
    this.floorPool = new SpritePool(this.floorLayer);

    // 2. Ground decals, zones, fissures, portals, telegraphs, rings, auras
    this.groundGfx = new Graphics();
    this.groundAddGfx = new Graphics();
    this.groundAddGfx.blendMode = 'add';

    this.groundSpriteLayer = new Container();
    this.groundSpritePool = new SpritePool(this.groundSpriteLayer);

    // 3. Floor loot beams (additive) & item icons
    this.lootBeamLayer = new Container();
    this.lootBeamPool = new SpritePool(this.lootBeamLayer, 'add');

    this.lootSpriteLayer = new Container();
    this.lootSpritePool = new SpritePool(this.lootSpriteLayer);

    // 4. Y-sorted world actors, obstacles, structures, hero, enemies, NPCs, orbits, spikes
    this.worldLayer = new Container();
    this.worldLayer.sortableChildren = true;
    this.worldPool = new SpritePool(this.worldLayer);

    // 4b. Shared PixiJS bone/socket hero rig + toggleable debug overlay
    this.heroRigBridge = new HeroRigBridge();
    this.heroRigBridge.controller.root.visible = false;
    this.worldLayer.addChild(this.heroRigBridge.controller.root);
    this.rigDebugOverlay = new RigDebugOverlay({ enabled: false });

    // 5. World UI (enemy/minion/destructible HP bars, lock reticles, status bars)
    this.worldUiGfx = new Graphics();

    // 6. Combat VFX (slashes, lightning, tethers, projectiles, particles)
    this.vfxNormalGfx = new Graphics();
    this.vfxAddGfx = new Graphics();
    this.vfxAddGfx.blendMode = 'add';

    this.slashSpriteLayer = new Container();
    this.slashSpritePool = new SpritePool(this.slashSpriteLayer);

    this.projSpriteLayer = new Container();
    this.projSpritePool = new SpritePool(this.projSpriteLayer);

    this.particleLayer = new Container();
    this.particlePool = new SpritePool(this.particleLayer);

    this.particleAddLayer = new Container();
    this.particleAddPool = new SpritePool(this.particleAddLayer, 'add');

    // 7. Floating combat text & world/loot labels
    this.textLayer = new Container();
    this.textPool = new SpritePool(this.textLayer);

    this.lootLabelLayer = new Container();
    this.lootLabelPool = new SpritePool(this.lootLabelLayer);

    // 8. Cave / cavern / hell atmosphere vignette
    this.lightingSprite = new Sprite(Texture.EMPTY);
    this.lightingSprite.visible = false;

    // 9. Inspector overlays + Safe Zone badge + Minimap
    this.inspectorGfx = new Graphics();
    this.uiSpriteLayer = new Container();
    this.uiSpritePool = new SpritePool(this.uiSpriteLayer);

    this.minimapContainer = new Container();
    this.minimapTerrainSprite = new Sprite(Texture.EMPTY);
    this.minimapGfx = new Graphics();
    this.minimapFooterSprite = new Sprite(Texture.EMPTY);
    this.minimapContainer.addChild(
      this.minimapTerrainSprite,
      this.minimapGfx,
      this.minimapFooterSprite
    );

    stage.addChild(
      this.floorFallbackGfx,
      this.floorLayer,
      this.groundGfx,
      this.groundAddGfx,
      this.groundSpriteLayer,
      this.lootBeamLayer,
      this.lootSpriteLayer,
      this.worldLayer,
      this.worldUiGfx,
      this.vfxNormalGfx,
      this.vfxAddGfx,
      this.slashSpriteLayer,
      this.projSpriteLayer,
      this.particleLayer,
      this.particleAddLayer,
      this.textLayer,
      this.lootLabelLayer,
      this.lightingSprite,
      this.inspectorGfx,
      this.rigDebugOverlay.container,
      this.uiSpriteLayer,
      this.minimapContainer
    );
  }

  resize(physW, physH, renderScale = 1) {
    this._width = Math.max(240, Math.floor(physW));
    this._height = Math.max(240, Math.floor(physH));
    this._renderScale = renderScale || 1;
    if (this.app && this.ready) {
      this.app.renderer.resize(this._width, this._height);
      this.app.stage.scale.set(this._renderScale, this._renderScale);
      if (this.app.canvas) {
        this.app.canvas.style.width = '100%';
        this.app.canvas.style.height = '100%';
      }
    }
  }

  destroy() {
    this._destroyed = true;
    this.ready = false;
    this.chunkTexCache.clear();
    this.obstacleTexCache.clear();
    this.enemyTexCache.clear();
    this.npcTexCache.clear();
    this.propVisualTexCache.clear();
    this.itemIconTexCache.clear();
    this.labelTexCache.clear();
    this.floatTextTexCache.clear();
    for (const tex of this.vignetteTexMap.values()) {
      try { tex.destroy(true); } catch {}
    }
    this.vignetteTexMap.clear();
    for (const tex of this.staticCanvasTexMap.values()) {
      try { tex.destroy(true); } catch {}
    }
    this.staticCanvasTexMap.clear();
    if (this.heroStamp?.texture) this.heroStamp.texture.destroy(true);
    if (this.partnerStamp?.texture) this.partnerStamp.texture.destroy(true);
    for (const ms of this.minionStamps) {
      if (ms?.texture) ms.texture.destroy(true);
    }
    if (this.minimapStampTex) this.minimapStampTex.destroy(true);
    if (this.utilTex) {
      for (const tex of Object.values(this.utilTex)) {
        try { tex.destroy(true); } catch {}
      }
    }
    if (this.heroRigBridge) {
      try { this.heroRigBridge.destroy(); } catch {}
      this.heroRigBridge = null;
    }
    if (this.rigDebugOverlay) {
      try { this.rigDebugOverlay.destroy(); } catch {}
      this.rigDebugOverlay = null;
    }
    if (this.app) {
      try { this.app.destroy(false, { children: true }); } catch {}
      this.app = null;
    }
  }

  // Wrap static offscreen canvases (from getVfxSprite / getTintedSprite) ONCE
  _getStaticCanvasTex(canvas) {
    if (!canvas) return null;
    let tex = this.staticCanvasTexMap.get(canvas);
    if (!tex) {
      tex = makeCanvasTexture(canvas, 'nearest');
      this.staticCanvasTexMap.set(canvas, tex);
    }
    return tex;
  }

  _getChunkTex(canvas) {
    if (!canvas) return null;
    let entry = this.chunkTexCache.get(canvas);
    if (!entry) {
      entry = { texture: makeCanvasTexture(canvas, 'nearest') };
      this.chunkTexCache.set(canvas, entry);
    }
    return entry.texture;
  }

  // Cached pill/label badge texture (item labels, portal labels, safe zone badge, den prompt)
  _getBadgeTex(key, drawFn, w, h) {
    let entry = this.labelTexCache.get(key);
    if (!entry) {
      const c = document.createElement('canvas');
      c.width = Math.max(4, Math.ceil(w));
      c.height = Math.max(4, Math.ceil(h));
      const ctx = c.getContext('2d');
      ctx.imageSmoothingEnabled = false;
      drawFn(ctx, c.width, c.height);
      entry = { texture: makeCanvasTexture(c, 'nearest'), width: c.width, height: c.height };
      this.labelTexCache.set(key, entry);
    }
    return entry;
  }

  // Cached floating combat text texture
  _getFloatTextTex(text, color, isCrit) {
    const key = `${text}|${color}|${isCrit ? 1 : 0}`;
    let entry = this.floatTextTexCache.get(key);
    if (!entry) {
      const c = document.createElement('canvas');
      const font = isCrit
        ? '900 13px ui-monospace, Consolas, monospace'
        : 'bold 12px ui-monospace, Consolas, monospace';
      const measCtx = this._measCtx || (this._measCtx = document.createElement('canvas').getContext('2d'));
      measCtx.font = font;
      const tw = Math.ceil(measCtx.measureText(String(text)).width);
      c.width = Math.max(12, tw + 8);
      c.height = 20;
      const ctx = c.getContext('2d');
      ctx.font = font;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#090b10';
      ctx.fillText(String(text), c.width / 2 + 1, c.height / 2 + 1);
      ctx.fillStyle = color || '#ffffff';
      ctx.fillText(String(text), c.width / 2, c.height / 2);
      entry = { texture: makeCanvasTexture(c, 'nearest'), width: c.width, height: c.height };
      this.floatTextTexCache.set(key, entry);
    }
    return entry;
  }

  // -------------------------------------------------------------------------
  // Main per-frame render entry point (called from ArenaEngine.render())
  // -------------------------------------------------------------------------
  _syncAssetVersions() {
    const seen = this._seenAssetVersions;
    if (seen.npc !== assetLoadVersions.npc) {
      seen.npc = assetLoadVersions.npc;
      this.npcTexCache.clear();
    }
    if (seen.enemy !== assetLoadVersions.enemy) {
      seen.enemy = assetLoadVersions.enemy;
      this.enemyTexCache.clear();
    }
    if (seen.prop !== assetLoadVersions.prop) {
      seen.prop = assetLoadVersions.prop;
      this.obstacleTexCache.clear();
      this.propVisualTexCache.clear();
    }
    if (seen.ground !== assetLoadVersions.ground) {
      seen.ground = assetLoadVersions.ground;
      this.chunkTexCache.clear();
    }
    if (seen.item !== assetLoadVersions.item) {
      seen.item = assetLoadVersions.item;
      this.itemIconTexCache.clear();
    }
    if (seen.hero !== assetLoadVersions.hero) {
      seen.hero = assetLoadVersions.hero;
      if (this.heroStamp) this.heroStamp.lastSig = '';
    }
  }

  renderFrame() {
    if (!this.ready || !this.app) return;
    this._syncAssetVersions();
    const engine = this.engine;
    const cw = engine.getViewWidth();
    const ch = engine.getViewHeight();

    engine._frameShakeX = engine.cam.shake > 0 ? (Math.random() - 0.5) * engine.cam.shake : 0;
    engine._frameShakeY = engine.cam.shake > 0 ? (Math.random() - 0.5) * engine.cam.shake : 0;

    // Background color synced to current zone palette
    const bgParsed = parseColor(engine.currentZone?.palette?.bg || '#07090e', 0x07090e);
    this.app.renderer.background.color = bgParsed.color;

    // Reset all pools & graphics buffers (zero allocations)
    this.floorFallbackGfx.clear();
    this.floorPool.beginFrame();
    this.groundGfx.clear();
    this.groundAddGfx.clear();
    this.groundSpritePool.beginFrame();
    this.lootBeamPool.beginFrame();
    this.lootSpritePool.beginFrame();
    this.worldPool.beginFrame();
    this.worldUiGfx.clear();
    this.vfxNormalGfx.clear();
    this.vfxAddGfx.clear();
    this.slashSpritePool.beginFrame();
    this.projSpritePool.beginFrame();
    this.particlePool.beginFrame();
    this.particleAddPool.beginFrame();
    this.textPool.beginFrame();
    this.lootLabelPool.beginFrame();
    this.inspectorGfx.clear();
    this.uiSpritePool.beginFrame();
    this.minimapGfx.clear();

    // 1. Terrain chunks
    this._renderFloor(cw, ch);

    // 2. Portals, dens, shrines, safe zone, secret zones
    this._renderPortalsAndSecrets();

    // 3. Ground zones, wedges/fissures, pig pentagrams
    this._renderGroundZones();

    // 4. Corpses
    this._renderCorpses();

    // 5. Floor loot drops + rarity beams + hover labels
    this._renderGroundDrops();

    // 6. Player auras, enemy telegraphs, move markers, target reticle, shockwave rings
    this._renderAurasTelegraphsAndRings();

    // 7. Depth-sorted world actors, obstacles, hero, partner, minions, enemies, NPCs, orbits, spikes
    this._renderDepthSortedWorld(cw, ch);

    // 8. Slashes, lightnings, sky beams, tethers, projectiles
    this._renderSlashesLightningsTethers();
    this._renderProjectiles();

    // 9. Particles & floating combat text
    this._renderParticlesAndFloatText();

    // 10. Cave / cavern / hell atmosphere vignette
    this._renderLighting(cw, ch);

    // 11. Debug inspector overlays, Safe Zone badge, Minimap
    this._renderInspectorOverlays();
    this._renderSafeZoneBadge(cw);
    this._renderMinimap(cw);

    // Hide unused pooled sprites
    this.floorPool.endFrame();
    this.groundSpritePool.endFrame();
    this.lootBeamPool.endFrame();
    this.lootSpritePool.endFrame();
    this.worldPool.endFrame();
    this.slashSpritePool.endFrame();
    this.projSpritePool.endFrame();
    this.particlePool.endFrame();
    this.particleAddPool.endFrame();
    this.textPool.endFrame();
    this.lootLabelPool.endFrame();
    this.uiSpritePool.endFrame();

    // Commit single GPU WebGL render pass
    this.app.renderer.render(this.app.stage);
  }

  // -------------------------------------------------------------------------
  // 1. Terrain Chunks
  // -------------------------------------------------------------------------
  _renderFloor(cw, ch) {
    const engine = this.engine;
    const zone = engine.currentZone;
    if (!zone) return;

    const c0 = engine.screenToWorld(0, 0);
    const c1 = engine.screenToWorld(cw, 0);
    const c2 = engine.screenToWorld(cw, ch);
    const c3 = engine.screenToWorld(0, ch);
    const padM = 2;
    const minWx = Math.min(c0.x, c1.x, c2.x, c3.x) - padM;
    const maxWx = Math.max(c0.x, c1.x, c2.x, c3.x) + padM;
    const minWy = Math.min(c0.y, c1.y, c2.y, c3.y) - padM;
    const maxWy = Math.max(c0.y, c1.y, c2.y, c3.y) + padM;

    const halfW = Number(zone.halfW ?? engine.halfArena ?? 48);
    const halfH = Number(zone.halfH ?? engine.halfArena ?? 48);
    const zoneMinCx = Math.floor(-halfW / CHUNK_SIZE);
    const zoneMaxCx = Math.floor((halfW - 1e-6) / CHUNK_SIZE);
    const zoneMinCy = Math.floor(-halfH / CHUNK_SIZE);
    const zoneMaxCy = Math.floor((halfH - 1e-6) / CHUNK_SIZE);

    const minCx = Math.max(zoneMinCx, Math.floor(minWx / CHUNK_SIZE));
    const maxCx = Math.min(zoneMaxCx, Math.floor(maxWx / CHUNK_SIZE));
    const minCy = Math.max(zoneMinCy, Math.floor(minWy / CHUNK_SIZE));
    const maxCy = Math.min(zoneMaxCy, Math.floor(maxWy / CHUNK_SIZE));

    const chunkStep = engine.performanceMode ? 4 : 2;
    const maxBakesPerFrame = engine.performanceMode ? 1 : 2;
    const uncached = [];

    for (let cy = minCy; cy <= maxCy; cy++) {
      for (let cx = minCx; cx <= maxCx; cx++) {
        const cached = getBakedChunkGround(zone, cx, cy, TILE_W, TILE_H, {
          cacheOnly: true,
          step: chunkStep,
        });
        if (cached) {
          const centerSc = engine.worldToScreen(cached._centerWx, cached._centerWy);
          const dx = Math.round(centerSc.x - cached._originX);
          const dy = Math.round(centerSc.y - cached._originY);
          if (dx + cached.width >= 0 && dx <= cw && dy + cached.height >= 0 && dy <= ch) {
            const spr = this.floorPool.acquire(this._getChunkTex(cached));
            spr.position.set(dx, dy);
          }
        } else {
          const cWx = (cx + 0.5) * CHUNK_SIZE;
          const cWy = (cy + 0.5) * CHUNK_SIZE;
          const dSq = (cWx - engine.cam.x) ** 2 + (cWy - engine.cam.y) ** 2;
          uncached.push({ cx, cy, dSq });
        }
      }
    }

    if (uncached.length > 0) {
      if (uncached.length > maxBakesPerFrame) {
        uncached.sort((a, b) => a.dSq - b.dSq);
      }
      const fbCol = parseColor(zone.palette?.floorA || zone.palette?.bg || '#141923', 0x141923);
      for (let i = 0; i < uncached.length; i++) {
        const u = uncached[i];
        if (i < maxBakesPerFrame) {
          const baked = getBakedChunkGround(zone, u.cx, u.cy, TILE_W, TILE_H, { step: chunkStep });
          const centerSc = engine.worldToScreen(baked._centerWx, baked._centerWy);
          const dx = Math.round(centerSc.x - baked._originX);
          const dy = Math.round(centerSc.y - baked._originY);
          if (dx + baked.width >= 0 && dx <= cw && dy + baked.height >= 0 && dy <= ch) {
            const spr = this.floorPool.acquire(this._getChunkTex(baked));
            spr.position.set(dx, dy);
          }
        } else {
          const x0 = Math.max(u.cx * CHUNK_SIZE, -halfW);
          const x1 = Math.min((u.cx + 1) * CHUNK_SIZE, halfW);
          const y0 = Math.max(u.cy * CHUNK_SIZE, -halfH);
          const y1 = Math.min((u.cy + 1) * CHUNK_SIZE, halfH);
          if (x0 < x1 && y0 < y1) {
            const p0 = engine.worldToScreen(x0, y0);
            const p1 = engine.worldToScreen(x1, y0);
            const p2 = engine.worldToScreen(x1, y1);
            const p3 = engine.worldToScreen(x0, y1);
            this.floorFallbackGfx
              .poly([p0.x, p0.y, p1.x, p1.y, p2.x, p2.y, p3.x, p3.y], true)
              .fill({ color: fbCol.color, alpha: 1 });
          }
        }
      }
    }
  }

  // -------------------------------------------------------------------------
  // 2. Portals, Dens, Shrines, Safe Zone, Secret Zones
  // -------------------------------------------------------------------------
  _drawIsoRectGfx(g, x, y, w, h, fillCss, strokeCss, lineWidth = 1.5) {
    const engine = this.engine;
    const hw = w / 2;
    const hh = h / 2;
    const p0 = engine.worldToScreen(x - hw, y - hh);
    const p1 = engine.worldToScreen(x + hw, y - hh);
    const p2 = engine.worldToScreen(x + hw, y + hh);
    const p3 = engine.worldToScreen(x - hw, y + hh);
    const pts = [p0.x, p0.y, p1.x, p1.y, p2.x, p2.y, p3.x, p3.y];
    if (fillCss) {
      const f = parseColor(fillCss);
      g.poly(pts, true).fill({ color: f.color, alpha: f.alpha });
    }
    if (strokeCss) {
      const s = parseColor(strokeCss);
      g.poly(pts, true).stroke({ color: s.color, width: lineWidth, alpha: s.alpha });
    }
  }

  _getStampedVisual(cacheKey, w, h, anchorX, anchorY, drawFn) {
    let entry = this.propVisualTexCache.get(cacheKey);
    if (!entry) {
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const ctx = c.getContext('2d');
      ctx.imageSmoothingEnabled = false;
      drawFn(ctx, anchorX, anchorY);
      entry = { texture: makeCanvasTexture(c, 'nearest'), anchorX, anchorY, width: w, height: h };
      this.propVisualTexCache.set(cacheKey, entry);
    }
    return entry;
  }

  _renderPortalsAndSecrets() {
    const engine = this.engine;
    const g = this.groundGfx;
    const animBeat = Math.floor(engine.time * 5) % 8;

    const safeZone = engine._getSafeZone();
    if (
      safeZone &&
      engine._isInViewport(
        safeZone.x,
        safeZone.y,
        safeZone.radius * (TILE_W * 0.5) + 60,
        safeZone.radius * (TILE_H * 0.5) + 60
      )
    ) {
      const szSc = engine.worldToScreen(safeZone.x, safeZone.y);
      const isSanctuary = safeZone.type === 'sanctuary';
      const col = isSanctuary ? 0xfbbf24 : 0x4ade80;
      const rx = safeZone.radius * (TILE_W * 0.5);
      const ry = safeZone.radius * (TILE_H * 0.5);
      if (engine._inSafeZone) {
        g.ellipse(szSc.x, szSc.y, rx, ry).fill({ color: col, alpha: 0.04 });
      }
      drawDashedIsoEllipse(g, szSc.x, szSc.y, rx, ry, col, 1.5, engine._inSafeZone ? 0.34 : 0.14, 28, 0);
    }

    const moodColors = {
      hub: { fill: 'rgba(251, 191, 36, 0.22)', stroke: '#fbbf24' },
      meadow: { fill: 'rgba(74, 222, 128, 0.22)', stroke: '#4ade80' },
      wilds: { fill: 'rgba(52, 211, 153, 0.22)', stroke: '#34d399' },
      ruins: { fill: 'rgba(167, 139, 250, 0.24)', stroke: '#a78bfa' },
      cavern: { fill: 'rgba(96, 165, 250, 0.22)', stroke: '#60a5fa' },
      mire: { fill: 'rgba(163, 230, 53, 0.22)', stroke: '#a3e635' },
      twilight: { fill: 'rgba(167, 139, 250, 0.24)', stroke: '#a78bfa' },
      hell: { fill: 'rgba(248, 113, 113, 0.26)', stroke: '#f87171' },
    };

    const hasDenObs = engine.obstacles.some((o) => !o.destroyed && o.spriteKey === 'den_nest');
    if (!hasDenObs) {
      for (const den of engine.dens) {
        if (!engine._isInViewport(den.x, den.y)) continue;
        const sc = engine.worldToScreen(den.x, den.y);
        const key = `den|${den.id || den.label}|${den.isSecretPigDen ? 1 : 0}|${animBeat}`;
        const st = this._getStampedVisual(key, 140, 120, 70, 82, (ctx, ax, ay) => {
          drawDenVisual(ctx, den, ax, ay, animBeat * 0.2);
        });
        const spr = this.groundSpritePool.acquire(st.texture);
        spr.position.set(Math.round(sc.x - st.anchorX), Math.round(sc.y - st.anchorY));
      }
    }

    for (const spot of engine.candidateBossSpots) {
      if (spot.isAnchor) continue;
      if (!engine._isInViewport(spot.x, spot.y)) continue;
      const sc = engine.worldToScreen(spot.x, spot.y);
      const key = `shrine_inactive|${spot.label || ''}`;
      const st = this._getStampedVisual(key, 140, 120, 70, 80, (ctx, ax, ay) => {
        drawBossShrineVisual(ctx, spot, ax, ay, 0);
      });
      const spr = this.groundSpritePool.acquire(st.texture);
      spr.position.set(Math.round(sc.x - st.anchorX), Math.round(sc.y - st.anchorY));
    }

    const hasBossObs = engine.obstacles.some((o) => !o.destroyed && o.spriteKey === 'boss_altar_distinct');
    if (engine.bossAnchor && !hasBossObs && engine._isInViewport(engine.bossAnchor.x, engine.bossAnchor.y)) {
      const bsc = engine.worldToScreen(engine.bossAnchor.x, engine.bossAnchor.y);
      const key = `shrine_active|${engine.bossAnchor.label || ''}|${animBeat}`;
      const st = this._getStampedVisual(key, 160, 140, 80, 96, (ctx, ax, ay) => {
        drawBossShrineVisual(ctx, { ...engine.bossAnchor, isAnchor: true }, ax, ay, animBeat * 0.2);
      });
      const spr = this.groundSpritePool.acquire(st.texture);
      spr.position.set(Math.round(bsc.x - st.anchorX), Math.round(bsc.y - st.anchorY));
    }

    for (const sec of engine.secretZones) {
      if (!sec.discovered) continue;
      if (!engine._isInViewport(sec.x, sec.y, 200, 160)) continue;
      this._drawIsoRectGfx(g, sec.x, sec.y, sec.w, sec.h, 'rgba(250, 204, 21, 0.16)', 'rgba(250, 204, 21, 0.65)', 1.5);
      const sc = engine.worldToScreen(sec.x, sec.y);
      const txt = this._getFloatTextTex(sec.label.toUpperCase(), '#fde047', false);
      const spr = this.textPool.acquire(txt.texture);
      spr.anchor.set(0.5, 0.5);
      spr.position.set(sc.x, sc.y + 4);
    }

    for (const ex of engine.edgeExits) {
      if (!engine._isInViewport(ex.x, ex.y, 220, 180)) continue;
      const col = moodColors[ex.mood] || moodColors.hub;
      this._drawIsoRectGfx(g, ex.x, ex.y, ex.w, ex.h, col.fill, col.stroke, 1.5);
      const sc = engine.worldToScreen(ex.x, ex.y);
      const key = `portal_pad|${ex.mood || 'hub'}|${ex.direction || ''}|${animBeat}`;
      const st = this._getStampedVisual(key, 160, 110, 80, 62, (ctx, ax, ay) => {
        drawEdgePortalVisual(ctx, ex, ax, ay, animBeat * 0.2, 'pad');
      });
      const spr = this.groundSpritePool.acquire(st.texture);
      spr.position.set(Math.round(sc.x - st.anchorX), Math.round(sc.y - st.anchorY));
    }
  }

  // -------------------------------------------------------------------------
  // 3. Ground Zones, Earthshatter Fissures & Belted Pig Pentagrams
  // -------------------------------------------------------------------------
  _renderGroundZones() {
    const engine = this.engine;
    const g = this.groundGfx;
    const ag = this.groundAddGfx;
    const t = engine.time;

    // Belted Pig pentagram aura
    for (const e of engine.enemies) {
      if (!e || e.hp <= 0 || !e.pigPentagramAura) continue;
      if (!engine._isInViewport(e.x, e.y, 260, 220)) continue;
      const sc = engine.worldToScreen(e.x, e.y);
      const rx = (e.pigAuraRadius || 6.0) * 22;
      const ry = rx * 0.5;
      const pulse = 0.78 + Math.sin(t * 4.2 + e.x) * 0.16;
      const col = (e.pigPhase || 0) >= 3 ? 0xef4444 : 0xc084fc;
      g.ellipse(sc.x, sc.y, rx, ry).fill({ color: col, alpha: 0.10 * pulse });
      g.ellipse(sc.x, sc.y, rx, ry).stroke({ color: col, width: 2.5, alpha: pulse });
      g.ellipse(sc.x, sc.y, rx * 0.88, ry * 0.88).stroke({ color: col, width: 1.4, alpha: pulse });
      drawIsoPentagram(ag, sc.x, sc.y, rx * 0.86, ry * 0.86, t * 0.25, col, 2.2, pulse);
    }

    // Earthshatter fissures
    for (const w of engine.groundWedges) {
      const alpha = Math.max(0, Math.min(1, (w.life / (w.maxLife || 1)) * 1.4));
      for (const fis of w.fissures || []) {
        const pts = fis.pts;
        if (!pts || pts.length < 2) continue;
        const sc0 = engine.worldToScreen(pts[0].x, pts[0].y);
        g.moveTo(sc0.x, sc0.y);
        for (let i = 1; i < pts.length; i++) {
          const p = engine.worldToScreen(pts[i].x, pts[i].y);
          g.lineTo(p.x, p.y);
        }
        g.stroke({ color: 0x090b10, width: fis.isSub ? 2.5 : 4.5, alpha });

        ag.moveTo(sc0.x + 1, sc0.y - 1);
        for (let i = 1; i < pts.length; i++) {
          const p = engine.worldToScreen(pts[i].x, pts[i].y);
          ag.lineTo(p.x + 1, p.y - 1);
        }
        ag.stroke({ color: fis.isSub ? 0xd97706 : 0xf59e0b, width: fis.isSub ? 1.2 : 2.2, alpha });

        if (!fis.isSub) {
          ag.moveTo(sc0.x, sc0.y);
          const n = Math.min(4, pts.length);
          for (let i = 1; i < n; i++) {
            const p = engine.worldToScreen(pts[i].x, pts[i].y);
            ag.lineTo(p.x, p.y);
          }
          ag.stroke({ color: 0xfef08a, width: 1.2, alpha });
        }
      }
    }

    // Active Ground Zones
    for (const z of engine.groundZones) {
      if (!engine._isInViewport(z.x, z.y, 260, 200)) continue;
      const sc = engine.worldToScreen(z.x, z.y);
      const rx = (z.radius || 2.0) * (TILE_W * 0.5);
      const ry = (z.radius || 2.0) * (TILE_H * 0.5);
      const lifeFrac = Math.max(0, Math.min(1, z.duration / Math.max(0.01, z.maxDuration || 1)));
      const fade = Math.min(1, lifeFrac * 1.6);
      const seed = (z.x * 13.7 + z.y * 7.3) || 1;
      const pulse = 0.78 + Math.sin(t * 6.5 + seed) * 0.18;

      if (z.owner === 'enemy') {
        const pal =
          z.zoneType === 'enemy_occult' ? { fill: 0x581c87, edge: 0xc084fc, core: 0xf5d0fe }
            : z.zoneType === 'enemy_pyro' ? { fill: 0x7c2d12, edge: 0xf97316, core: 0xfef08a }
              : z.zoneType === 'enemy_cryo' ? { fill: 0x0c4a6e, edge: 0x38bdf8, core: 0xe0f2fe }
                : { fill: 0x14532d, edge: 0x4ade80, core: 0xd9f99d };
        g.ellipse(sc.x, sc.y, rx, ry).fill({ color: pal.fill, alpha: 0.24 * fade });
        g.ellipse(sc.x, sc.y, rx, ry).stroke({ color: pal.edge, width: 2.0, alpha: 0.75 * fade * pulse });
        drawDashedIsoEllipse(ag, sc.x, sc.y, rx * 0.84, ry * 0.84, pal.core, 1.5, 0.58 * fade, 14, t * 0.8 + seed);
        if (z.zoneType === 'enemy_occult') {
          drawIsoPentagram(ag, sc.x, sc.y, rx * 0.78, ry * 0.78, t * 0.5 + seed, pal.edge, 1.8, 0.55 * fade);
        }
        continue;
      }

      if (z.zoneType === 'trap') {
        if (!z.snappedTimer) {
          drawDashedIsoEllipse(g, sc.x, sc.y, rx, ry, 0xf97316, 1.5, 0.52 * pulse, 16, t * 0.4);
          g.ellipse(sc.x, sc.y, rx * 0.52, ry * 0.52).fill({ color: 0xf97316, alpha: 0.08 * pulse });
        } else {
          g.ellipse(sc.x, sc.y, rx * 0.68, ry * 0.68).stroke({ color: 0xf43f5e, width: 2, alpha: 0.72 });
        }
        const trapTex = this._getStaticCanvasTex(getVfxSprite(z.snappedTimer > 0 ? 'trap_closed' : 'trap_open'));
        if (trapTex) {
          const spr = this.groundSpritePool.acquire(trapTex);
          spr.position.set(sc.x - 19, sc.y - 19);
          spr.width = 38;
          spr.height = 38;
        }
      } else if (z.zoneType === 'barrage') {
        g.ellipse(sc.x, sc.y, rx, ry).fill({ color: 0x22c55e, alpha: 0.11 * fade * pulse });
        drawDashedIsoEllipse(g, sc.x, sc.y, rx, ry, 0x4ade80, 1.8, 0.78 * fade, 18, t * 0.6);
        ag.ellipse(sc.x, sc.y, rx * 0.42, ry * 0.42).stroke({ color: 0x86efac, width: 1.8, alpha: fade * pulse });
        ag.moveTo(sc.x - 18, sc.y).lineTo(sc.x - 6, sc.y)
          .moveTo(sc.x + 6, sc.y).lineTo(sc.x + 18, sc.y)
          .moveTo(sc.x, sc.y - 9).lineTo(sc.x, sc.y - 3)
          .moveTo(sc.x, sc.y + 3).lineTo(sc.x, sc.y + 9)
          .stroke({ color: 0xfde047, width: 2, alpha: fade * pulse });
      } else if (z.zoneType === 'snare') {
        g.ellipse(sc.x, sc.y, rx, ry).fill({ color: 0x166534, alpha: 0.22 * fade });
        g.ellipse(sc.x, sc.y, rx, ry).stroke({ color: 0x4ade80, width: 2, alpha: 0.78 * fade });
        drawDashedIsoEllipse(ag, sc.x, sc.y, rx * 0.72, ry * 0.72, 0x86efac, 1.6, 0.65 * fade, 12, -t * 0.7);
      } else if (z.zoneType === 'rupture' || z.zoneType === 'tempest') {
        const isTempest = z.zoneType === 'tempest';
        const cOuter = isTempest ? 0x38bdf8 : 0xa855f7;
        const cCore = isTempest ? 0xe0f2fe : 0xf5d0fe;
        g.ellipse(sc.x, sc.y, rx, ry).fill({ color: cOuter, alpha: 0.16 * fade * pulse });
        ag.ellipse(sc.x, sc.y, rx, ry).stroke({ color: cOuter, width: 2.5, alpha: 0.8 * fade });
        drawDashedIsoEllipse(ag, sc.x, sc.y, rx * 0.76, ry * 0.76, cCore, 1.8, 0.75 * fade, 16, t * 2.1 + seed);
        if (!isTempest) {
          drawIsoPentagram(ag, sc.x, sc.y, rx * 0.82, ry * 0.82, t * 0.6 + seed, cCore, 1.6, 0.65 * fade);
        }
      } else if (z.zoneType === 'consecrated' || z.zoneType === 'hallowed') {
        g.ellipse(sc.x, sc.y, rx, ry).fill({ color: 0xf59e0b, alpha: 0.15 * fade * pulse });
        ag.ellipse(sc.x, sc.y, rx, ry).stroke({ color: 0xfde047, width: 2.2, alpha: 0.85 * fade * pulse });
        drawDashedIsoEllipse(ag, sc.x, sc.y, rx * 0.8, ry * 0.8, 0xfef9c3, 1.6, 0.72 * fade, 16, t * 0.5);
        // Cathedral cross mark
        ag.moveTo(sc.x - rx * 0.45, sc.y).lineTo(sc.x + rx * 0.45, sc.y)
          .moveTo(sc.x, sc.y - ry * 0.45).lineTo(sc.x, sc.y + ry * 0.45)
          .stroke({ color: 0xfef08a, width: 2.6, alpha: 0.58 * fade });
      } else if (z.zoneType === 'caltrops') {
        g.ellipse(sc.x, sc.y, rx, ry).fill({ color: 0x0f172a, alpha: 0.24 * fade });
        drawDashedIsoEllipse(g, sc.x, sc.y, rx, ry, 0x94a3b8, 1.5, 0.65 * fade, 16, 0);
        // Scattered steel caltrop pips
        for (let k = 0; k < 8; k++) {
          const a = seed + k * 2.399;
          const d = 0.25 + ((k * 0.37) % 0.65);
          const cx = sc.x + Math.cos(a) * rx * d;
          const cy = sc.y + Math.sin(a) * ry * d;
          g.rect(cx - 2, cy - 2, 4, 4).fill({ color: 0xe2e8f0, alpha: 0.85 * fade });
        }
      } else if (z.zoneType === 'wither' || z.zoneType === 'miasma') {
        const isWither = z.zoneType === 'wither';
        const cFill = isWither ? 0x115e59 : 0x365314;
        const cEdge = isWither ? 0x2dd4bf : 0xa3e635;
        g.ellipse(sc.x, sc.y, rx, ry).fill({ color: cFill, alpha: 0.26 * fade });
        ag.ellipse(sc.x, sc.y, rx, ry).stroke({ color: cEdge, width: 2, alpha: 0.72 * fade * pulse });
        drawDashedIsoEllipse(ag, sc.x, sc.y, rx * 0.72, ry * 0.72, 0xccfbf1, 1.4, 0.52 * fade, 14, -t * 0.9);
      } else if (z.zoneType === 'smoke') {
        g.ellipse(sc.x, sc.y, rx, ry).fill({ color: 0x1e1b4b, alpha: 0.34 * fade });
        g.ellipse(sc.x, sc.y, rx * 0.7, ry * 0.7).fill({ color: 0x312e81, alpha: 0.26 * fade * pulse });
        drawDashedIsoEllipse(g, sc.x, sc.y, rx, ry, 0x818cf8, 1.5, 0.55 * fade, 14, t * 0.6);
      } else {
        const c = parseColor(z.color || '#38bdf8', 0x38bdf8);
        g.ellipse(sc.x, sc.y, rx, ry).fill({ color: c.color, alpha: 0.16 * fade });
        ag.ellipse(sc.x, sc.y, rx, ry).stroke({ color: c.color, width: 2, alpha: 0.72 * fade });
      }
    }
  }

  // -------------------------------------------------------------------------
  // 4. Corpses
  // -------------------------------------------------------------------------
  _renderCorpses() {
    const engine = this.engine;
    const tex = this._getStaticCanvasTex(getTintedSprite('corpse', 'base'));
    const isNecro = engine.player?.classKey === 'necromancer';
    const g = this.groundGfx;
    const ag = this.groundAddGfx;

    for (let i = 0; i < engine.corpses.length; i++) {
      const c = engine.corpses[i];
      if (!engine._isInViewport(c.x, c.y, 80, 80)) continue;
      const sc = engine.worldToScreen(c.x, c.y);
      const fade = Math.min(1, c.life / 2.5);
      if (isNecro) {
        const pulse = 0.55 + Math.sin(engine.time * 4.5 + i * 1.7) * 0.25;
        g.ellipse(sc.x, sc.y - 3, 18, 9).fill({ color: 0x14b8a6, alpha: 0.18 * pulse * fade });
        ag.ellipse(sc.x, sc.y - 3, 18, 9).stroke({ color: 0x5eead4, width: 1.2, alpha: 0.52 * pulse * fade });
      }
      if (tex) {
        const spr = this.groundSpritePool.acquire(tex);
        spr.position.set(sc.x - 16, sc.y - 22);
        spr.width = 32;
        spr.height = 32;
        spr.alpha = fade;
      }
      if (isNecro) {
        const rise1 = ((engine.time * 0.9 + i * 0.37) % 1) * 14;
        const rise2 = ((engine.time * 0.9 + i * 0.37 + 0.5) % 1) * 14;
        ag.rect(Math.round(sc.x - 6), Math.round(sc.y - 8 - rise1), 2, 3).fill({ color: 0x5eead4, alpha: fade });
        ag.rect(Math.round(sc.x + 5), Math.round(sc.y - 6 - rise2), 2, 2).fill({ color: 0xccfbf1, alpha: fade });
      }
    }
  }

  // -------------------------------------------------------------------------
  // 5. Floor Loot Drops (GPU Beams + Cached Item Icons + Hover Labels)
  // -------------------------------------------------------------------------
  _getItemIconTex(item, iconSize) {
    const key = `${item.iconKey || item.weaponStyle || item.slot || 'item'}|${item.rarity || 'common'}|${item.name || ''}|${iconSize}`;
    let entry = this.itemIconTexCache.get(key);
    if (!entry) {
      const c = document.createElement('canvas');
      c.width = iconSize + 4;
      c.height = iconSize + 4;
      const ctx = c.getContext('2d');
      ctx.imageSmoothingEnabled = false;
      drawItemIcon(ctx, item, iconSize, { x: 2, y: 2, showFrame: false, showBadges: false });
      entry = { texture: makeCanvasTexture(c, 'nearest'), size: iconSize + 4 };
      this.itemIconTexCache.set(key, entry);
    }
    return entry;
  }

  _renderGroundDrops() {
    const engine = this.engine;
    const inspectActive = engine.isInspectModifierActive();
    const showLabels = inspectActive || engine.showLabelsToggle;
    const g = this.groundGfx;
    const iconSize = Math.round(25 * RENDER_SCALE);

    for (const d of engine.groundDrops) {
      if (!d || !d.item) continue;
      if (!engine._isInViewport(d.x, d.y, 180, 120)) {
        d.labelRect = null;
        continue;
      }
      const sc = engine.worldToScreen(d.x, d.y);
      const isHovered = inspectActive && engine.hoveredDrop === d;
      const rar = RARITIES[d.item.rarity] || RARITIES.common;
      const rarCol = parseColor(rar.color, 0xe2e8f0);
      const rarGlow = parseColor(rar.glow, rarCol.color, 0.25);

      const z = d.z || 0;
      const idleBob = z <= 0.02
        ? Math.round(Math.sin(engine.time * 3.2 + (d.x || 0) * 1.7 + (d.y || 0) * 2.3) * 1.2)
        : 0;
      const bounceY = Math.round(z * 14 * RENDER_SCALE) + idleBob;

      const shadowScale = Math.max(0.55, 1 - z * 0.25);
      const rx = Math.max(5, Math.round(12 * RENDER_SCALE * shadowScale));
      const ry = Math.max(3, Math.round(6 * RENDER_SCALE * shadowScale));

      // Contact shadow + rarity ground ring
      g.ellipse(sc.x, sc.y + 2, rx, ry).fill({ color: 0x07090e, alpha: 0.58 });
      g.ellipse(sc.x, sc.y + 1, Math.round(rx * 1.18), Math.round(ry * 1.18)).fill({
        color: rarGlow.color,
        alpha: rarGlow.alpha,
      });
      if (isHovered) {
        const pulse = 0.72 + 0.28 * Math.sin(engine.time * 7);
        g.ellipse(sc.x, sc.y + 1, Math.round(rx * 1.18), Math.round(ry * 1.18)).stroke({
          color: rarCol.color,
          width: 1.8,
          alpha: pulse,
        });
      }

      // Additive GPU vertical rarity beam
      const rKey = d.item.rarity;
      if (
        rKey === 'magic' ||
        rKey === 'rare' ||
        rKey === 'scanned' ||
        rKey === 'unique' ||
        rKey === 'set' ||
        rKey === 'mythic'
      ) {
        const isHighTier = rKey === 'unique' || rKey === 'set' || rKey === 'mythic';
        const baseBeamH = rKey === 'mythic' ? 66 : isHighTier ? 54 : 38;
        const beamH = Math.round(baseBeamH * RENDER_SCALE);
        const beamW = Math.max(6, Math.round((isHighTier ? 12 : 8) * RENDER_SCALE));
        const beamSpr = this.lootBeamPool.acquire(this.utilTex.lootBeam);
        beamSpr.blendMode = 'add';
        beamSpr.tint = rarCol.color;
        beamSpr.alpha = isHovered ? 0.9 : isHighTier ? 0.74 : 0.48;
        beamSpr.anchor.set(0.5, 1);
        beamSpr.position.set(sc.x, sc.y);
        beamSpr.width = beamW;
        beamSpr.height = beamH;
      }

      // Item icon sprite
      const iconEntry = this._getItemIconTex(d.item, iconSize);
      const itemSpr = this.lootSpritePool.acquire(iconEntry.texture);
      itemSpr.position.set(
        Math.round(sc.x - iconEntry.size / 2),
        Math.round(sc.y - iconSize - 4 - bounceY)
      );

      // Update hit-test anchor identically to Canvas 2D
      d.screenPos = { x: sc.x, y: sc.y - Math.round(14 * RENDER_SCALE) - bounceY };

      // Nameplate badge (cached GPU texture!)
      if (isHovered || showLabels) {
        const label = d.item.name || 'Item';
        const measCtx = this._measCtx || (this._measCtx = document.createElement('canvas').getContext('2d'));
        measCtx.font = 'bold 11.5px ui-monospace, Consolas, monospace';
        const bw = Math.ceil(measCtx.measureText(label).width) + 14;
        const bh = 19;
        const bx = Math.round(sc.x - bw / 2);
        const by = Math.round(sc.y - iconSize - 24 - bounceY);
        d.labelRect = { x: bx, y: by, w: bw, h: bh };

        const badgeKey = `loot|${label}|${rKey}|${isHovered ? 1 : 0}`;
        const badge = this._getBadgeTex(
          badgeKey,
          (ctx, w, h) => {
            ctx.fillStyle = isHovered ? 'rgba(20, 26, 38, 0.96)' : 'rgba(9, 11, 16, 0.88)';
            ctx.fillRect(0, 0, w, h);
            ctx.strokeStyle = isHovered ? '#ffffff' : rar.color;
            ctx.lineWidth = isHovered ? 1.5 : 1;
            ctx.strokeRect(0.5, 0.5, w - 1, h - 1);
            ctx.font = 'bold 11.5px ui-monospace, Consolas, monospace';
            ctx.fillStyle = rar.color;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(label, w / 2, h / 2 + 0.5);
          },
          bw,
          bh
        );
        const lSpr = this.lootLabelPool.acquire(badge.texture);
        lSpr.position.set(bx, by);
      } else {
        d.labelRect = null;
      }
    }
  }

  // -------------------------------------------------------------------------
  // 6. Player Buff Auras, Enemy Telegraphs, Move Markers, Target Reticle, Rings
  // -------------------------------------------------------------------------
  _drawRoBuffAuraGfx(cx, cy, rx, ry, outerHex, starHex, pulse, speed = 2.0) {
    const ag = this.groundAddGfx;
    const t = this.engine.time;
    const cOut = parseColor(outerHex, 0xf59e0b).color;
    const cStar = parseColor(starHex, 0xfef08a).color;
    const rot = t * speed;

    ag.ellipse(cx, cy, rx, ry).fill({ color: cOut, alpha: 0.14 * pulse });
    ag.ellipse(cx, cy, rx, ry).stroke({ color: cOut, width: 2.0, alpha: 0.72 * pulse });
    drawDashedIsoEllipse(ag, cx, cy, rx * 0.82, ry * 0.82, cStar, 1.4, 0.65 * pulse, 10, rot);

    for (let k = 0; k < 4; k++) {
      const a = rot + (k / 4) * Math.PI * 2;
      const sx = cx + Math.cos(a) * rx * 0.94;
      const sy = cy + Math.sin(a) * ry * 0.94;
      const rise = ((t * 1.4 + k * 0.25) % 1) * 26;
      const starSpr = this.particleAddPool.acquire(this.utilTex.sparkleStar);
      starSpr.blendMode = 'add';
      starSpr.tint = k % 2 === 0 ? cStar : cOut;
      starSpr.alpha = (1 - rise / 26) * 0.85 * pulse;
      starSpr.anchor.set(0.5, 0.5);
      starSpr.position.set(sx, sy - rise);
      starSpr.width = 7;
      starSpr.height = 7;
    }
  }

  _drawTelegraphGfx(tel, caster = null) {
    const engine = this.engine;
    const g = this.groundGfx;
    const ag = this.groundAddGfx;
    const progress = Math.max(0, Math.min(1, 1 - tel.timer / Math.max(0.01, tel.maxTimer)));
    const pal = ENEMY_SKILL_THEMES[tel.theme] || (
      tel.kind === 'summon_pressure' ? ENEMY_SKILL_THEMES.occult : ENEMY_SKILL_THEMES.crimson
    );
    const shape = tel.shape || (tel.kind === 'cleave' ? 'cone' : tel.kind === 'charge' ? 'line' : 'circle');
    const seed = (tel.x * 5.7 + tel.y * 3.1) || 1;
    const nearImpact = progress > 0.78;

    const cWash = parseColor(pal.wash, 0x1e0810);
    const cPrim = parseColor(pal.primary, 0xef4444);
    const cSec = parseColor(pal.secondary, 0xf97316);
    const cAcc = parseColor(pal.accent, 0xfef08a);

    if (caster) {
      const cSc = engine.worldToScreen(caster.x, caster.y);
      const cRx = Math.max(18, Math.round(getEnemyHitRadius(caster) * 29));
      const cRy = Math.round(cRx * 0.48);
      drawDashedIsoEllipse(ag, cSc.x, cSc.y + 1, cRx, cRy, nearImpact ? 0xffffff : cAcc.color, 1.8, 0.5 + progress * 0.4, 8, engine.time * 4);
    }

    if (shape === 'circle' || shape === 'target' || shape === 'targets') {
      const spots = shape === 'targets' && tel.subTargets?.length ? tel.subTargets : [{ x: tel.x, y: tel.y }];
      const pentagram = Boolean(tel.pentagram || tel.kind === 'summon_pressure');
      const rad = tel.radius || 2.2;
      const rx = rad * (TILE_W * 0.5);
      const ry = rad * (TILE_H * 0.5);
      const fillFrac = Math.max(0.14, progress);
      const rot = engine.time * (pentagram ? 0.85 : 1.35) + seed;

      for (let i = 0; i < spots.length; i++) {
        const sc = engine.worldToScreen(spots[i].x, spots[i].y);
        g.ellipse(sc.x, sc.y, rx, ry).fill({ color: cWash.color, alpha: 0.22 + progress * 0.16 });
        g.ellipse(sc.x, sc.y, rx, ry).stroke({
          color: nearImpact ? cAcc.color : cPrim.color,
          width: nearImpact ? 2.6 : 2.0,
          alpha: 0.78 + progress * 0.2,
        });
        drawDashedIsoEllipse(g, sc.x, sc.y, rx * 0.88, ry * 0.88, cSec.color, 1.4, 0.62, 16, rot);
        g.ellipse(sc.x, sc.y, rx * fillFrac, ry * fillFrac).fill({ color: cPrim.color, alpha: 0.18 + progress * 0.28 });
        ag.ellipse(sc.x, sc.y, rx * fillFrac, ry * fillFrac).stroke({
          color: nearImpact ? 0xffffff : cAcc.color,
          width: nearImpact ? 2.4 : 1.7,
          alpha: 0.58 + progress * 0.36,
        });

        if (pentagram) {
          drawIsoPentagram(ag, sc.x, sc.y, rx * 0.86, ry * 0.86, rot, cPrim.color, 4.0, 0.28 + progress * 0.34);
          drawIsoPentagram(ag, sc.x, sc.y, rx * 0.86, ry * 0.86, rot, nearImpact ? 0xffffff : cAcc.color, 1.6, 0.72 + progress * 0.26);
        } else {
          for (let k = 0; k < 4; k++) {
            const a = rot * 0.5 + (k / 4) * Math.PI * 2;
            ag.moveTo(sc.x + Math.cos(a) * rx * 0.76, sc.y + Math.sin(a) * ry * 0.76)
              .lineTo(sc.x + Math.cos(a) * rx * 1.04, sc.y + Math.sin(a) * ry * 1.04);
          }
          ag.stroke({ color: nearImpact ? 0xffffff : cAcc.color, width: 1.8, alpha: 0.7 + progress * 0.25 });
        }

        if ((shape === 'target' || shape === 'targets') && progress > 0.35) {
          const dropH = (1 - progress) * 78;
          ag.moveTo(sc.x, sc.y - dropH - 18).lineTo(sc.x, sc.y - dropH)
            .stroke({ color: cAcc.color, width: 2, alpha: 0.45 + progress * 0.45 });
        }
      }
    } else if (shape === 'cone') {
      const origin = engine.worldToScreen(tel.x, tel.y);
      const arcHalf = tel.arcHalf || 0.78;
      const steps = 10;
      const rad = tel.radius || 3.0;
      const fillRad = Math.max(0.35, rad * progress);
      const outerPts = [origin.x, origin.y];
      const innerPts = [origin.x, origin.y];
      for (let i = 0; i <= steps; i++) {
        const a = tel.angle - arcHalf + (i / steps) * (arcHalf * 2);
        const pt = engine.worldToScreen(tel.x + Math.cos(a) * rad, tel.y + Math.sin(a) * rad);
        outerPts.push(pt.x, pt.y);
        const ipt = engine.worldToScreen(tel.x + Math.cos(a) * fillRad, tel.y + Math.sin(a) * fillRad);
        innerPts.push(ipt.x, ipt.y);
      }
      g.poly(outerPts, true).fill({ color: cWash.color, alpha: 0.32 });
      g.poly(outerPts, true).fill({ color: cPrim.color, alpha: 0.16 + progress * 0.14 });
      g.poly(innerPts, true).fill({ color: cSec.color, alpha: 0.24 + progress * 0.26 });
      ag.poly(outerPts, true).stroke({
        color: nearImpact ? 0xffffff : cAcc.color,
        width: nearImpact ? 2.6 : 1.9,
        alpha: 0.82 + progress * 0.18,
      });
    } else if (shape === 'line') {
      const halfW = (tel.width || 1.2) * 0.5;
      const perpX = -tel.dirY * halfW;
      const perpY = tel.dirX * halfW;
      const len = tel.length || 5.0;
      const endX = tel.x + tel.dirX * len;
      const endY = tel.y + tel.dirY * len;
      const fillEndX = tel.x + tel.dirX * len * progress;
      const fillEndY = tel.y + tel.dirY * len * progress;

      const c1 = engine.worldToScreen(tel.x + perpX, tel.y + perpY);
      const c2 = engine.worldToScreen(endX + perpX, endY + perpY);
      const c3 = engine.worldToScreen(endX - perpX, endY - perpY);
      const c4 = engine.worldToScreen(tel.x - perpX, tel.y - perpY);
      const f2 = engine.worldToScreen(fillEndX + perpX, fillEndY + perpY);
      const f3 = engine.worldToScreen(fillEndX - perpX, fillEndY - perpY);

      const boxPts = [c1.x, c1.y, c2.x, c2.y, c3.x, c3.y, c4.x, c4.y];
      g.poly(boxPts, true).fill({ color: cWash.color, alpha: 0.28 });
      g.poly(boxPts, true).fill({ color: cPrim.color, alpha: 0.16 });
      g.poly([c1.x, c1.y, f2.x, f2.y, f3.x, f3.y, c4.x, c4.y], true).fill({
        color: cSec.color,
        alpha: 0.28 + progress * 0.24,
      });
      ag.poly(boxPts, true).stroke({
        color: nearImpact ? 0xffffff : cPrim.color,
        width: nearImpact ? 2.6 : 2.0,
        alpha: 0.85,
      });

      for (let k = 0; k < 3; k++) {
        const scroll = (engine.time * 2.4 + k / 3) % 1;
        const distAlong = 0.35 + scroll * (len - 0.7);
        const tip = engine.worldToScreen(tel.x + tel.dirX * (distAlong + 0.32), tel.y + tel.dirY * (distAlong + 0.32));
        const left = engine.worldToScreen(
          tel.x + tel.dirX * (distAlong - 0.15) + perpX * 0.62,
          tel.y + tel.dirY * (distAlong - 0.15) + perpY * 0.62
        );
        const right = engine.worldToScreen(
          tel.x + tel.dirX * (distAlong - 0.15) - perpX * 0.62,
          tel.y + tel.dirY * (distAlong - 0.15) - perpY * 0.62
        );
        ag.moveTo(left.x, left.y).lineTo(tip.x, tip.y).lineTo(right.x, right.y).stroke({
          color: nearImpact ? 0xffffff : cAcc.color,
          width: 2.2,
          alpha: Math.sin(scroll * Math.PI) * (0.72 + progress * 0.28),
        });
      }
    }
  }

  _renderAurasTelegraphsAndRings() {
    const engine = this.engine;
    const p = engine.player;
    const g = this.groundGfx;
    const ag = this.groundAddGfx;
    const t = engine.time;

    if (p) {
      const pSc = engine.worldToScreen(p.x, p.y);
      if (p.activeBuffs?.rally > 0) {
        this._drawRoBuffAuraGfx(pSc.x, pSc.y + 1, 28, 13, '#f59e0b', '#fef08a', 0.78 + Math.sin(t * 5.8) * 0.18, 1.8);
      }
      if (p.activeBuffs?.beastCommand > 0) {
        const pulse = 0.76 + Math.sin(t * 6.5) * 0.2;
        this._drawRoBuffAuraGfx(pSc.x, pSc.y + 1, 28, 13, '#10b981', '#fde047', pulse, 2.2);
        if (engine.partnerUnlocked && engine.partner && engine.partner.reviveTimer <= 0) {
          const petSc = engine.worldToScreen(engine.partner.x, engine.partner.y);
          this._drawRoBuffAuraGfx(petSc.x, petSc.y + 1, 28, 13, '#10b981', '#fde047', pulse, 2.2);
        }
      }
      if (p.activeBuffs?.pace > 0) {
        this._drawRoBuffAuraGfx(pSc.x, pSc.y + 1, 26, 12, '#22c55e', '#fef08a', 0.85, 3.4);
      }
      if (p.stealthTimer > 0) {
        const pulse = 0.68 + Math.sin(t * 7.5) * 0.24;
        g.ellipse(pSc.x, pSc.y + 1, 26, 12).fill({ color: 0x1e1b4b, alpha: 0.24 * pulse });
        drawDashedIsoEllipse(ag, pSc.x, pSc.y + 1, 26, 12, 0xa855f7, 1.8, 0.78 * pulse, 12, -t * 2.1);
      }
      if (p.activeBuffs?.bloodlust > 0) {
        this._drawRoBuffAuraGfx(pSc.x, pSc.y + 1, 29, 14, '#e11d48', '#fda4af', 0.74 + Math.sin(t * 8) * 0.24, 2.8);
      }
      if (p.activeBuffs?.arcaneWard > 0) {
        this._drawRoBuffAuraGfx(pSc.x, pSc.y + 1, 27, 13, '#a855f7', '#e879f9', 0.8 + Math.sin(t * 6) * 0.18, 2.0);
      }
      if (p.activeBuffs?.divineBlessing > 0 || p.bubbleTimer > 0) {
        this._drawRoBuffAuraGfx(pSc.x, pSc.y + 1, 29, 14, '#facc15', '#bae6fd', 0.84 + Math.sin(t * 5.5) * 0.16, 1.6);
      }
      if (p.activeBuffs?.shadowStep > 0) {
        this._drawRoBuffAuraGfx(pSc.x, pSc.y + 1, 26, 12, '#9333ea', '#f43f5e', 0.82, 3.0);
      }
    }

    // Enemy telegraphs & status rings
    for (const e of engine.enemies) {
      if (!e || e.hp <= 0) continue;
      if (e.activeTelegraph && engine._isInViewport(e.activeTelegraph.x ?? e.x, e.activeTelegraph.y ?? e.y, 260, 220)) {
        this._drawTelegraphGfx(e.activeTelegraph, e);
      }
    }

    // Click-to-move ground markers
    for (const m of engine.moveMarkers || []) {
      const sc = engine.worldToScreen(m.x, m.y);
      const frac = Math.max(0, m.life / (m.maxLife || 0.45));
      const r = 14 * (1 - frac * 0.5);
      ag.ellipse(sc.x, sc.y, r, r * 0.5).stroke({ color: 0x4ade80, width: 1.8, alpha: frac * 0.85 });
    }

    // Tab-locked target reticle
    const locked = engine.getLockedTarget?.();
    if (locked) {
      const lsc = engine.worldToScreen(locked.x, locked.y);
      const pulse = 1 + Math.sin(t * 8) * 0.08;
      const baseRx = Math.max(24, Math.round(getEnemyHitRadius(locked) * 34));
      const rx = baseRx * pulse;
      const ry = baseRx * 0.5 * pulse;
      g.ellipse(lsc.x, lsc.y + 1, rx, ry).stroke({ color: 0xf5c542, width: 2, alpha: 0.95 });
      g.rect(Math.round(lsc.x - rx) - 2, Math.round(lsc.y) - 1, 5, 4).fill({ color: 0xe64855, alpha: 1 });
      g.rect(Math.round(lsc.x + rx) - 3, Math.round(lsc.y) - 1, 5, 4).fill({ color: 0xe64855, alpha: 1 });
      g.rect(Math.round(lsc.x) - 2, Math.round(lsc.y - ry) - 2, 4, 5).fill({ color: 0xe64855, alpha: 1 });
      g.rect(Math.round(lsc.x) - 2, Math.round(lsc.y + ry) - 1, 4, 5).fill({ color: 0xe64855, alpha: 1 });
    }

    // Shockwave rings (1 batched additive GPU pass!)
    for (const r of engine.rings) {
      if (!engine._isInViewport(r.x, r.y, 260, 200)) continue;
      const frac = Math.max(0, Math.min(1, 1 - r.life / (r.maxLife || 0.35)));
      const sc = engine.worldToScreen(r.x, r.y);
      const easeOut = 1 - Math.pow(1 - frac, 2.5);
      const rad = r.contract
        ? r.maxRadius * Math.max(0.14, 1 - easeOut * 0.84)
        : r.maxRadius * (0.22 + easeOut * 0.78);
      const rx = rad * (TILE_W * 0.5);
      const ry = rad * (TILE_H * 0.5);
      const fade = Math.max(0, 1 - frac);
      const c = parseColor(r.color, 0xffffff).color;

      ag.ellipse(sc.x, sc.y, rx, ry).stroke({
        color: c,
        width: (r.contract ? 7.5 : 6.5) * (0.55 + fade * 0.45),
        alpha: fade * 0.34,
      });
      ag.ellipse(sc.x, sc.y, rx, ry).stroke({
        color: c,
        width: (r.contract ? 3.2 : 2.6) * (0.45 + fade * 0.55),
        alpha: fade * 0.92,
      });

      if (frac < 0.48) {
        const flashA = (1 - frac / 0.48) * 0.78;
        ag.ellipse(sc.x, sc.y, rx * 0.92, ry * 0.92).stroke({ color: 0xffffff, width: 1.4, alpha: flashA });
        const seedAng = (r.x * 1.7 + r.y * 2.3) % Math.PI;
        for (let k = 0; k < 6; k++) {
          const a = seedAng + (k / 6) * Math.PI * 2;
          const ca = Math.cos(a);
          const sa = Math.sin(a);
          ag.moveTo(sc.x + ca * rx * 0.84, sc.y + sa * ry * 0.84)
            .lineTo(sc.x + ca * rx * 1.14, sc.y + sa * ry * 1.14);
        }
        ag.stroke({ color: 0xffffff, width: 1.4, alpha: flashA });
      }
    }
  }

  // -------------------------------------------------------------------------
  // 7. Depth-Sorted World Actors, Obstacles, Hero, Companion, Minions, Enemies, NPCs
  // -------------------------------------------------------------------------
  _getObstacleStamp(obs, layer) {
    const engine = this.engine;
    const kind = String(obs.kind || '').toLowerCase();
    const mood = obs.mood || engine.currentZone?.mood || 'hub';
    const isAnim = ANIMATED_PROP_KINDS.has(kind);
    const animStep = isAnim ? Math.floor(engine.time * 6) % 8 : 0;
    const rustleStep = (obs._rustle || 0) > 0.06 ? Math.floor(obs._rustlePhase || 0) % 6 : 0;
    const conn = engine.wallConnections?.get?.(obs.id);
    const connTag = conn ? `${conn.n ? 1 : 0}${conn.s ? 1 : 0}${conn.e ? 1 : 0}${conn.w ? 1 : 0}` : '';
    const key = `obs|${kind}|${mood}|${obs.spriteKey || ''}|${obs.variant || ''}|${Math.round((obs.w || 1) * 10)}|${Math.round((obs.h || 1) * 10)}|${Math.round((obs.heightM || 1.5) * 10)}|${layer}|${connTag}|${animStep}|${rustleStep}`;

    let entry = this.obstacleTexCache.get(key);
    if (!entry) {
      const bounds = getObstacleScreenBounds(obs, 0, 0);
      let padL = 88;
      let padR = 88;
      let padT = 148;
      let padB = 48;
      if (bounds) {
        padL = Math.max(88, Math.ceil(-bounds.left) + 46);
        padR = Math.max(88, Math.ceil(bounds.right) + 46);
        padT = Math.max(148, Math.ceil(-bounds.top) + 52);
        padB = Math.max(48, Math.ceil(bounds.bottom) + 36);
      }
      // Cap extreme dimensions safely
      padL = Math.min(260, padL);
      padR = Math.min(260, padR);
      padT = Math.min(340, padT);
      padB = Math.min(160, padB);

      const c = document.createElement('canvas');
      c.width = padL + padR;
      c.height = padT + padB;
      const ctx = c.getContext('2d');
      ctx.imageSmoothingEnabled = false;
      const prop = { ...obs, mood, _overlapAlpha: 1 };
      drawPixelProp(ctx, prop, padL, padT, isAnim ? animStep * 0.167 : 0, {
        layer,
        connections: engine.wallConnections,
      });
      entry = { texture: makeCanvasTexture(c, 'nearest'), anchorX: padL, anchorY: padT };
      this.obstacleTexCache.set(key, entry);
    }
    return entry;
  }

  _updateHeroStamp(actor) {
    const engine = this.engine;
    const pose = engine._computeMotionPose(actor);
    const eq = engine.equipment || {};
    const eqSig = `${eq.MainHand?.id || eq.MainHand?.artKey || ''}|${eq.OffHand?.id || eq.OffHand?.artKey || ''}|${eq.Chest?.id || ''}|${eq.Helmet?.id || ''}|${eq.Amulet?.id || ''}|${eq.Gloves?.id || ''}`;
    const tQuant = Math.floor(engine.time * (pose.state === 'idle' ? 8 : 30));
    const aimQ = `${Math.round((actor.aimX || 0) * 12)},${Math.round((actor.aimY || 0) * 12)}`;
    const sig = `${engine.classId}|${pose.state}|${Math.round((pose.t || 0) * 24)}|${pose.strideStep || 0}|${actor.flip ? 1 : 0}|${actor.facingBack ? 1 : 0}|${actor.stealthTimer > 0 ? 1 : 0}|${Math.round((actor.zHeight || 0) * 10)}|${actor.hitFlash > 0 ? 1 : 0}|${Math.round((pose.bodyRot || 0) * 12)}|${actor.motionStance || ''}|${actor.animFrame || ''}|${aimQ}|${eqSig}|${tQuant}`;

    const stamp = this.heroStamp;
    if (stamp.lastSig !== sig) {
      stamp.lastSig = sig;
      const ctx = stamp.ctx;
      ctx.clearRect(0, 0, stamp.width, stamp.height);
      ctx.imageSmoothingEnabled = false;
      const poseInput = { ...actor, ...pose, state: pose.state, t: pose.t };
      drawHeroArticulated(ctx, engine.classId, poseInput, eq, {
        x: 110,
        y: 195,
        sizePx: HERO_RENDER_PX_SCALED,
        time: engine.time,
        flip: Boolean(actor.flip),
        facingBack: Boolean(actor.facingBack),
        stealth: actor.stealthTimer > 0,
        zHeight: actor.zHeight || 0,
        hitFlash: actor.hitFlash > 0,
        entity: actor,
      });
      stamp.texture.source.update();
    }
    return stamp;
  }

  _updateCompanionStamp(stamp, actor, spriteKey, sizePx) {
    const engine = this.engine;
    const pose = engine._computeMotionPose(actor);
    const tQuant = Math.floor(engine.time * 18);
    const sig = `${spriteKey}|${sizePx}|${pose.state}|${Math.round((pose.t || 0) * 16)}|${pose.strideStep || 0}|${actor.flip ? 1 : 0}|${actor.hitFlash > 0 ? 1 : 0}|${Math.round((actor.zHeight || 0) * 10)}|${tQuant}`;
    if (stamp.lastSig !== sig) {
      stamp.lastSig = sig;
      const ctx = stamp.ctx;
      ctx.clearRect(0, 0, stamp.width, stamp.height);
      ctx.imageSmoothingEnabled = false;
      const poseInput = { ...actor, ...pose, state: pose.state, t: pose.t };
      const ax = Math.floor(stamp.width * 0.5);
      const ay = stamp.height - 26;
      drawCompanionArticulated(ctx, spriteKey, poseInput, {
        x: ax,
        y: ay,
        sizePx,
        time: engine.time,
        flip: Boolean(actor.flip),
        stealth: false,
        zHeight: actor.zHeight || 0,
        hitFlash: actor.hitFlash > 0,
        entity: null,
      });
      stamp.texture.source.update();
    }
    return stamp;
  }

  _getEnemyStamp(e) {
    const engine = this.engine;
    const pose = engine._computeMotionPose(e);
    // Quantize enemy animation to ~10fps so entire packs share GPU textures!
    const animF = Math.floor(engine.time * 10) % 10;
    const poseT = Math.round((pose.t || 0) * 6);
    const scaleQ = Math.round((e.scale || 1) * 20);
    const fx = Number(e.facingX);
    const fy = Number(e.facingY);
    let dirView = 'F';
    let isBack = 0;
    if (Number.isFinite(fx) && Number.isFinite(fy) && (Math.abs(fx) > 0.001 || Math.abs(fy) > 0.001)) {
      const sdx = fx - fy;
      const sdy = fx + fy;
      if (sdy < -0.05) isBack = 1;
      if (Math.abs(sdx) > Math.abs(sdy) * 1.08) {
        dirView = sdx >= 0 ? 'R' : 'L';
      } else {
        dirView = sdy >= 0 ? 'F' : 'B';
      }
    }
    const key = [
      e.spriteKey || e.id || 'slime',
      e.archetype || '',
      e.variant || '',
      e.stageIndex ?? 0,
      scaleQ,
      pose.state,
      pose.strideStep ?? 0,
      poseT,
      animF,
      e.flip ? 1 : 0,
      dirView,
      isBack,
      (e.lungeTimer || 0) > 0 ? 1 : 0,
      e.hitFlash > 0 ? 1 : 0,
      e.activeTelegraph ? 1 : 0,
      e.chillTimer > 0 ? 1 : 0,
      e.burnTimer > 0 ? 1 : 0,
      e.poisonTimer > 0 ? 1 : 0,
      e.bleedTimer > 0 ? 1 : 0,
      e.stunTimer > 0 ? 1 : 0,
      e.pigPhase || 0,
      e.isBoss ? 1 : 0,
      e.isElite ? (e.eliteRank || 1) : 0,
    ].join('|');

    let entry = this.enemyTexCache.get(key);
    if (!entry) {
      const s = Math.max(0.8, e.scale || 1) * (e.isBoss ? 1.45 : 1.0);
      const w = Math.min(280, Math.max(128, Math.round(136 * s)));
      const h = Math.min(300, Math.max(144, Math.round(156 * s)));
      const ax = Math.floor(w * 0.5);
      const ay = h - 26;
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const ctx = c.getContext('2d');
      ctx.imageSmoothingEnabled = false;
      drawCompositeEnemy(ctx, e, ax, ay, animF * 0.1, {
        pose,
        zHeight: e.zHeight || 0,
        showHpBar: false,
        barColor: '#e64855',
        isTarget: false,
      });
      entry = { texture: makeCanvasTexture(c, 'nearest'), anchorX: ax, anchorY: ay, width: w, height: h };
      this.enemyTexCache.set(key, entry);
    }
    return entry;
  }

  _drawEnemyHpBarGfx(e, sc) {
    const ui = this.worldUiGfx;
    const isTarget = e.id === this.engine.lockedTargetId || e.id === this.engine.hoveredEnemy?.id;
    const showBar = e.isBoss || e.isElite || e.hp < e.maxHp || isTarget;
    if (!showBar) return;

    const scale = e.scale || 1;
    const topH = Math.round((e.isBoss ? 90 : 54) * scale * RENDER_SCALE * 0.72);
    const bw = e.isBoss ? 68 : e.isElite ? 44 : 32;
    const bh = e.isBoss ? 6 : 4;
    const bx = Math.round(sc.x - bw / 2);
    const by = Math.round(sc.y - topH - 12);
    const hpFrac = Math.max(0, Math.min(1, e.hp / Math.max(1, e.maxHp)));
    const barCol = e.chillTimer > 0 ? 0x6ce3ff : e.isBoss ? 0xf43f5e : e.isElite ? 0xfbbf24 : 0xe64855;

    ui.rect(bx - 1, by - 1, bw + 2, bh + 2).fill({ color: 0x090b10, alpha: 0.92 });
    if (isTarget || e.isBoss) {
      ui.rect(bx - 1.5, by - 1.5, bw + 3, bh + 3).stroke({
        color: isTarget ? 0xfef08a : 0xfbbf24,
        width: 1,
        alpha: 0.9,
      });
    }
    if (hpFrac > 0) {
      ui.rect(bx, by, Math.max(1, Math.round(bw * hpFrac)), bh).fill({ color: barCol, alpha: 1 });
    }
    if ((e.shield || 0) > 0) {
      const shFrac = Math.min(1, e.shield / Math.max(1, e.maxHp * 0.5));
      ui.rect(bx, by - 3, Math.max(2, Math.round(bw * shFrac)), 2).fill({ color: 0x7dd3fc, alpha: 0.95 });
    }

    // Compact status pips right above HP bar
    let pipX = bx;
    const pipY = by - 6;
    if (e.stunTimer > 0) { ui.rect(pipX, pipY, 4, 3).fill({ color: 0xfde047, alpha: 1 }); pipX += 5; }
    if (e.chillTimer > 0) { ui.rect(pipX, pipY, 4, 3).fill({ color: 0x38bdf8, alpha: 1 }); pipX += 5; }
    if (e.burnTimer > 0) { ui.rect(pipX, pipY, 4, 3).fill({ color: 0xf97316, alpha: 1 }); pipX += 5; }
    if (e.poisonTimer > 0) { ui.rect(pipX, pipY, 4, 3).fill({ color: 0x4ade80, alpha: 1 }); pipX += 5; }
    if (e.bleedTimer > 0) { ui.rect(pipX, pipY, 4, 3).fill({ color: 0xe11d48, alpha: 1 }); }

    // Boss or Elite nameplate (cached texture)
    if (e.isBoss || isTarget) {
      const name = e.name || (e.isBoss ? 'BOSS' : '');
      if (name) {
        const col = e.isBoss ? '#fde047' : e.isElite ? '#fbbf24' : '#f8fafc';
        const txt = this._getFloatTextTex(name, col, e.isBoss);
        const spr = this.textPool.acquire(txt.texture);
        spr.anchor.set(0.5, 1);
        spr.position.set(sc.x, by - 5);
      }
    }
  }

  _getNpcStamp(npc, isNearby, isHovered) {
    const beat = Math.floor(this.engine.time * 3) % 4;
    const key = `npc|${npc.zoneId || ''}|${npc.roleId || npc.role || ''}|${npc.id || npc.name}|${isNearby ? 1 : 0}|${isHovered ? 1 : 0}|${beat}`;
    let entry = this.npcTexCache.get(key);
    if (!entry) {
      const w = 180;
      const h = 160;
      const ax = 90;
      const ay = 132;
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const ctx = c.getContext('2d');
      ctx.imageSmoothingEnabled = false;
      drawCompositeNpc(ctx, npc, ax, ay, beat * 0.33, isNearby, isHovered, {
        avoidRects: [],
        canvasHeight: h,
      });
      entry = { texture: makeCanvasTexture(c, 'nearest'), anchorX: ax, anchorY: ay };
      this.npcTexCache.set(key, entry);
    }
    return entry;
  }

  _renderDepthSortedWorld(vw, vh) {
    const engine = this.engine;
    const drawables = engine._drawables;
    drawables.length = 0;

    const wc0 = engine.screenToWorld(-260, -280);
    const wc1 = engine.screenToWorld(vw + 260, -280);
    const wc2 = engine.screenToWorld(vw + 260, vh + 320);
    const wc3 = engine.screenToWorld(-260, vh + 320);
    const obsMinX = Math.min(wc0.x, wc1.x, wc2.x, wc3.x);
    const obsMaxX = Math.max(wc0.x, wc1.x, wc2.x, wc3.x);
    const obsMinY = Math.min(wc0.y, wc1.y, wc2.y, wc3.y);
    const obsMaxY = Math.max(wc0.y, wc1.y, wc2.y, wc3.y);

    const visitObstacle = (obs) => {
      if (obs.destroyed) return;
      const obsMarginX = 180 + (obs.w || 1) * 32;
      const obsMarginY = 240 + (obs.heightM || 2) * 32;
      if (!engine._isInViewport(obs.x, obs.y, obsMarginX, obsMarginY)) return;
      const kind = String(obs.kind || '').toLowerCase();
      if (
        kind === 'gate_arch' ||
        kind === 'bastion_gate' ||
        kind === 'cathedral_arch' ||
        kind === 'ruin_arch' ||
        kind === 'cavern_arch' ||
        kind === 'obsidian_arch'
      ) {
        drawables.push({ depth: obs.x + obs.y - 0.35, kind: 'obstacle', layer: 'base', data: obs });
        drawables.push({ depth: obs.x + obs.y + (obs.depthOffset ?? 0.65), kind: 'obstacle', layer: 'overhead', data: obs });
      } else if (isStructureKind(kind)) {
        const w = obs.w ?? 1;
        const h = obs.h ?? 1;
        const footprintBias = w >= 2.0 || h >= 2.0 ? (w + h) * 0.25 : Math.min(0.45, (w + h) * 0.1);
        drawables.push({ depth: obs.x + obs.y + (obs.depthOffset || footprintBias), kind: 'obstacle', layer: 'full', data: obs });
      } else {
        const baseDepth = kind === 'lava_pool' || kind === 'wildflower_patch' ? obs.x + obs.y - 2.0 : obs.x + obs.y;
        drawables.push({ depth: baseDepth + (obs.depthOffset ?? 0), kind: 'obstacle', layer: 'full', data: obs });
      }
    };

    if (engine._forEachObstacleInBounds) {
      engine._forEachObstacleInBounds(obsMinX, obsMaxX, obsMinY, obsMaxY, visitObstacle);
    } else {
      for (const obs of engine.obstacles) visitObstacle(obs);
    }

    for (const g of engine.ghosts) {
      if (!engine._isInViewport(g.x, g.y)) continue;
      drawables.push({ depth: g.x + g.y - 0.05, kind: 'ghost', data: g });
    }
    for (const orb of engine.xpOrbs) {
      if (!engine._isInViewport(orb.x, orb.y, 60, 60)) continue;
      drawables.push({ depth: orb.x + orb.y, kind: 'orb', data: orb });
    }

    if (engine.player) {
      drawables.push({ depth: engine.player.x + engine.player.y, kind: 'player', data: engine.player });

      if (engine.player.orbitBuff) {
        const ob = engine.player.orbitBuff;
        for (let i = 0; i < ob.count; i++) {
          const a = engine.time * 4.2 + (i / ob.count) * Math.PI * 2;
          const ox = engine.player.x + Math.cos(a) * ob.radius;
          const oy = engine.player.y + Math.sin(a) * ob.radius;
          drawables.push({ depth: ox + oy, kind: 'orbit', data: { ox, oy, type: ob.type, index: i } });
        }
      }
      if (engine.player.activeBuffs?.ironWard > 0) {
        for (let i = 0; i < 3; i++) {
          const a = engine.time * 3.1 + (i / 3) * Math.PI * 2;
          const ox = engine.player.x + Math.cos(a) * 0.92;
          const oy = engine.player.y + Math.sin(a) * 0.92;
          drawables.push({ depth: ox + oy, kind: 'orbit', data: { ox, oy, type: 'iron_bastion', index: i } });
        }
      }
      if (engine.player.activeBuffs?.aegis > 0) {
        for (let i = 0; i < 3; i++) {
          const a = engine.time * 3.4 + (i / 3) * Math.PI * 2;
          const ox = engine.player.x + Math.cos(a) * 1.0;
          const oy = engine.player.y + Math.sin(a) * 1.0;
          drawables.push({ depth: ox + oy, kind: 'orbit', data: { ox, oy, type: 'holy_crest', index: i } });
        }
      }
    }

    for (const sp of engine.earthSpikes) {
      drawables.push({ depth: sp.x + sp.y, kind: 'earth_spike', data: sp });
    }
    if (engine.partner && engine.partnerUnlocked && engine.partner.reviveTimer <= 0) {
      drawables.push({ depth: engine.partner.x + engine.partner.y, kind: 'partner', data: engine.partner });
    }
    for (let i = 0; i < engine.minions.length; i++) {
      const sk = engine.minions[i];
      drawables.push({ depth: sk.x + sk.y, kind: 'minion', data: sk, slotIdx: i });
    }
    for (const e of engine.enemies) {
      if (!engine._isInViewport(e.x, e.y, e.isBoss ? 220 : 160, e.isBoss ? 260 : 220)) continue;
      drawables.push({ depth: e.x + e.y, kind: 'enemy', data: e });
    }
    for (const npc of engine.npcs || []) {
      if (!engine._isInViewport(npc.x, npc.y)) continue;
      drawables.push({ depth: npc.x + npc.y, kind: 'npc', data: npc });
    }
    for (const ex of engine.edgeExits || []) {
      if (!engine._isInViewport(ex.x, ex.y, 220, 180)) continue;
      drawables.push({ depth: ex.x + ex.y, kind: 'edge_portal', data: ex });
    }

    drawables.sort((a, b) => a.depth - b.depth);

    const nearestNpc = engine.getNearestInteractableNpc();
    const playerDepth = engine.player ? engine.player.x + engine.player.y : 0;
    const playerSc = engine.player ? engine.worldToScreen(engine.player.x, engine.player.y) : null;
    const playerBodyRect = playerSc ? getPlayerScreenBodyRect(playerSc.x, playerSc.y, HERO_RENDER_PX_SCALED) : null;
    const ui = this.worldUiGfx;
    const ag = this.groundAddGfx;
    const portalBeat = Math.floor(engine.time * 5) % 8;

    for (let i = 0; i < drawables.length; i++) {
      const item = drawables[i];

      if (item.kind === 'obstacle') {
        const obs = item.data;
        const sc = engine.worldToScreen(obs.x, obs.y);
        let alpha = obs._overlapAlpha != null ? obs._overlapAlpha : 1;
        if (item.layer === 'base' && playerBodyRect) {
          const obsBounds = getObstacleScreenBounds(obs, sc.x, sc.y);
          if (obsBounds) {
            const overheadDepth = obs.x + obs.y + (obs.depthOffset ?? 0.65);
            const isOccluding = isPlayerOccludedByObstacle(playerDepth, playerBodyRect, overheadDepth, obsBounds);
            const occAlpha = updateObstacleOcclusionAlpha(obs, isOccluding, engine._lastDt);
            obs._archOccAlpha = occAlpha;
            alpha *= occAlpha;
          }
        } else if (item.layer === 'overhead' && obs._archOccAlpha != null) {
          alpha *= obs._archOccAlpha;
          obs._archOccAlpha = undefined;
        } else if (item.layer !== 'base' && playerBodyRect) {
          const obsBounds = getObstacleScreenBounds(obs, sc.x, sc.y);
          if (obsBounds) {
            const isOccluding = isPlayerOccludedByObstacle(playerDepth, playerBodyRect, item.depth, obsBounds);
            alpha *= updateObstacleOcclusionAlpha(obs, isOccluding, engine._lastDt);
          }
        }
        const st = this._getObstacleStamp(obs, item.layer);
        const spr = this.worldPool.acquire(st.texture);
        spr.position.set(Math.round(sc.x - st.anchorX), Math.round(sc.y - st.anchorY));
        spr.alpha = alpha;

        if (item.layer !== 'base' && obs.maxHp > 0 && obs.destructibleHp < obs.maxHp) {
          const bw = 28;
          const bh = 4;
          const pct = Math.max(0, obs.destructibleHp / obs.maxHp);
          const bx = Math.round(sc.x - bw / 2);
          const by = Math.round(sc.y - 46);
          ui.rect(bx - 1, by - 1, bw + 2, bh + 2).fill({ color: 0x090b10, alpha: 1 });
          ui.rect(bx, by, Math.round(bw * pct), bh).fill({ color: 0xf59e0b, alpha: 1 });
        }
      } else if (item.kind === 'orb') {
        const sc = engine.worldToScreen(item.data.x, item.data.y);
        const bob = Math.sin(engine.time * 7 + item.data.x) * 3;
        const spr = this.worldPool.acquire(this.utilTex.whitePx);
        spr.tint = 0x4cc2ff;
        spr.position.set(sc.x - 3, sc.y - 10 + bob);
        spr.width = 6;
        spr.height = 6;
      } else if (item.kind === 'ghost') {
        const g = item.data;
        const sc = engine.worldToScreen(g.x, g.y);
        const key = g.spriteKey || engine.classId || 'hero';
        const tint =
          key === 'warrior' || key === 'paladin' || key === 'cleric' ? 'pyro'
            : key === 'ranger' ? 'blight'
              : key === 'witch' ? 'arcane'
                : key === 'assassin' ? 'abyss'
                  : 'cryo';
        const tex = this._getStaticCanvasTex(getTintedSprite(key, tint));
        if (tex) {
          const ghostSize = Math.round(58 * RENDER_SCALE);
          const frac = Math.max(0, g.life / (g.maxLife || 0.3));
          const spr = this.worldPool.acquire(tex);
          spr.blendMode = 'add';
          spr.alpha = frac * 0.48;
          const sx = ghostSize / Math.max(1, tex.width);
          const sy = ghostSize / Math.max(1, tex.height);
          spr.anchor.set(0.5, 1);
          spr.scale.set(g.flip ? -sx : sx, sy);
          spr.position.set(sc.x, sc.y - 8);
        }
      } else if (item.kind === 'player') {
        const actor = item.data;
        const lungeDur = actor.lungeDur || 0.16;
        const lungeFrac = actor.lungeTimer > 0 ? Math.sin((actor.lungeTimer / lungeDur) * Math.PI) : 0;
        const sc = engine.worldToScreen(
          actor.x + (actor.lungeX || 0) * lungeFrac + (actor.shakeX || 0),
          actor.y + (actor.lungeY || 0) * lungeFrac
        );
        const insp = engine.debugInspector;
        const usePixiRig = Boolean(insp?.usePixiRig && this.heroRigBridge);
        const showRigOverlay = Boolean(insp?.rigDebug && this.heroRigBridge);

        let rigSyncRes = null;
        if (usePixiRig || showRigOverlay) {
          const pose = engine._computeMotionPose(actor);
          const rigCtrl = engine.rigDebugControl;
          const debugPoseOverride =
            rigCtrl && rigCtrl.animName && rigCtrl.animName !== 'live'
              ? {
                  animName: rigCtrl.animName,
                  frameIndex: rigCtrl.frameIndex || 0,
                  flipX: rigCtrl.flipOverride === null ? undefined : Boolean(rigCtrl.flipOverride),
                }
              : null;
          rigSyncRes = this.heroRigBridge.sync({
            classId: engine.classId,
            poseState: pose.state,
            strideStep: pose.strideStep || 0,
            phaseT: pose.t || 0,
            flipX: Boolean(actor.flip),
            facingBack: Boolean(actor.facingBack),
            screenX: sc.x,
            screenY: sc.y,
            sizePx: HERO_RENDER_PX_SCALED,
            liftPx: actor.zHeight || 0,
            stealth: actor.stealthTimer > 0,
            hitFlash: actor.hitFlash > 0,
            equipment: engine.equipment || null,
            debugPoseOverride,
          });
        }

        // Only render the PixiJS rig when real cropped body parts (and equipped textures in non-debug mode)
        // are ready; otherwise fall back cleanly to the legacy PixiJS sprite stamp (zero synthetic shapes).
        const canRenderRig = Boolean(
          usePixiRig &&
            rigSyncRes &&
            (rigSyncRes.ready || (showRigOverlay && rigSyncRes.bodyReady)),
        );

        if (canRenderRig) {
          const rigRoot = this.heroRigBridge.controller.root;
          rigRoot.visible = true;
          rigRoot.zIndex = this.worldPool.used + 0.5;
          const lift = Math.max(0, actor.zHeight || 0);
          const shadowScale = Math.max(0.55, 1 - lift * 0.008);
          const shW = Math.round(HERO_RENDER_PX_SCALED * 0.27 * shadowScale);
          const shH = Math.round(HERO_RENDER_PX_SCALED * 0.105 * shadowScale);
          const shAlpha = actor.stealthTimer > 0 ? 0.16 : 0.36;
          this.groundGfx
            .ellipse(sc.x, sc.y + 1, shW * 1.18, shH * 1.18)
            .fill({ color: 0x05040a, alpha: shAlpha * 0.55 })
            .ellipse(sc.x, sc.y + 1, shW * 0.78, shH * 0.76)
            .fill({ color: 0x05040a, alpha: shAlpha });
        } else {
          if (this.heroRigBridge) {
            this.heroRigBridge.controller.root.visible = false;
          }
          const stamp = this._updateHeroStamp(actor);
          const spr = this.worldPool.acquire(stamp.texture);
          spr.position.set(Math.round(sc.x - 110), Math.round(sc.y - 195));
        }
      } else if (item.kind === 'partner') {
        const actor = item.data;
        const lungeDur = actor.lungeDur || 0.16;
        const lungeFrac = actor.lungeTimer > 0 ? Math.sin((actor.lungeTimer / lungeDur) * Math.PI) : 0;
        const sc = engine.worldToScreen(
          actor.x + (actor.lungeX || 0) * lungeFrac + (actor.shakeX || 0),
          actor.y + (actor.lungeY || 0) * lungeFrac
        );
        const sizePx = Math.round(55 * RENDER_SCALE * (actor.scale || 1));
        const stamp = this._updateCompanionStamp(this.partnerStamp, actor, engine.partnerDef.spriteKey, sizePx);
        const spr = this.worldPool.acquire(stamp.texture);
        spr.position.set(Math.round(sc.x - stamp.width * 0.5), Math.round(sc.y - (stamp.height - 26)));
        if (actor.hp < actor.maxHp) {
          const bw = 34;
          const bx = sc.x - bw / 2;
          const by = sc.y - sizePx - 6;
          ui.rect(bx - 1, by - 1, bw + 2, 6).fill({ color: 0x090b10, alpha: 1 });
          ui.rect(bx, by, Math.max(0, Math.round(bw * (actor.hp / Math.max(1, actor.maxHp)))), 4).fill({ color: 0xf5c542, alpha: 1 });
        }
      } else if (item.kind === 'minion') {
        const sk = item.data;
        const skSc = engine.worldToScreen(sk.x, sk.y);
        const skSizePx = Math.round(50 * RENDER_SCALE * (sk.scale || 1));
        if (sk.isColossus) {
          const pulse = 0.65 + Math.sin(engine.time * 8 + sk.x) * 0.25;
          ag.ellipse(skSc.x, skSc.y, 0.78 * TILE_W * 0.5, 0.78 * TILE_H * 0.5).stroke({
            color: 0x5eead4,
            width: 1.8,
            alpha: 0.72 * pulse,
          });
        }
        if ((sk.frenzyTimer || 0) > 0) {
          const pulse = 0.65 + Math.sin(engine.time * 8 + sk.x) * 0.25;
          ag.ellipse(skSc.x, skSc.y, sk.isColossus ? 28 : 17, sk.isColossus ? 13 : 8).stroke({
            color: 0x5eead4,
            width: sk.isColossus ? 2.4 : 1.8,
            alpha: 0.88 * pulse,
          });
        }
        const slot = this.minionStamps[item.slotIdx % this.minionStamps.length];
        const stamp = this._updateCompanionStamp(slot, sk, sk.spriteKey || 'skeleton', skSizePx);
        const spr = this.worldPool.acquire(stamp.texture);
        spr.position.set(Math.round(skSc.x - stamp.width * 0.5), Math.round(skSc.y - (stamp.height - 26)));

        if (sk.hp < sk.maxHp) {
          const bw = 34;
          const bx = skSc.x - bw / 2;
          const by = skSc.y - skSizePx - 6;
          ui.rect(bx - 1, by - 1, bw + 2, 6).fill({ color: 0x090b10, alpha: 1 });
          ui.rect(bx, by, Math.max(0, Math.round(bw * (sk.hp / Math.max(1, sk.maxHp)))), 4).fill({
            color: sk.isColossus ? 0x5eead4 : 0x2dd4bf,
            alpha: 1,
          });
        }
        if (sk.isColossus && (sk.shield || 0) > 0) {
          const bw = 34;
          const bx = skSc.x - bw / 2;
          const by = skSc.y - skSizePx - 11;
          const shFrac = Math.min(1, sk.shield / Math.max(1, sk.maxHp * 0.45));
          ui.rect(bx - 1, by - 1, bw + 2, 4).fill({ color: 0x042f2e, alpha: 1 });
          ui.rect(bx, by, Math.max(2, Math.round(bw * shFrac)), 2).fill({ color: 0x99f6e4, alpha: 1 });
        }
      } else if (item.kind === 'enemy') {
        const e = item.data;
        const lungeFrac = e.lungeTimer > 0 ? Math.sin((e.lungeTimer / 0.16) * Math.PI) : 0;
        const sc = engine.worldToScreen(
          e.x + (e.lungeX || 0) * lungeFrac + (e.shakeX || 0),
          e.y + (e.lungeY || 0) * lungeFrac
        );
        if (e.isElite && !e.isBoss) {
          const isApex = e.eliteRank === 'apex' || e.isExtremeOutlier;
          const rad = isApex ? 0.72 : 0.58;
          this.groundGfx.ellipse(sc.x, sc.y, rad * TILE_W * 0.5, rad * TILE_H * 0.5)
            .fill({ color: isApex ? 0xf43f5e : 0xfbbf24, alpha: 0.17 })
            .stroke({ color: isApex ? 0xfb7185 : 0xfbbf24, width: 1.5, alpha: 0.7 });
        }
        if ((e.soulMarkedTimer || 0) > 0) {
          const pulse = 0.65 + Math.sin(engine.time * 7.5 + e.id) * 0.25;
          const rad = e.isBoss ? 0.92 : 0.56;
          ag.ellipse(sc.x, sc.y, rad * TILE_W * 0.5, rad * TILE_H * 0.5).stroke({
            color: 0x5eead4,
            width: 1.6,
            alpha: 0.82 * pulse,
          });
        }

        const st = this._getEnemyStamp(e);
        const spr = this.worldPool.acquire(st.texture);
        spr.position.set(Math.round(sc.x - st.anchorX), Math.round(sc.y - st.anchorY));

        if ((e.soulMarkedTimer || 0) > 0) {
          const markTex = this._getStaticCanvasTex(getVfxSprite('death_brand_mark'));
          if (markTex) {
            const bob = Math.sin(engine.time * 6.5 + e.id) * 2.5;
            const headOffset = Math.round((e.isBoss ? 92 : 66) * (e.scale || 1));
            const mSpr = this.worldPool.acquire(markTex);
            mSpr.position.set(Math.round(sc.x - 10), Math.round(sc.y - headOffset - 16 + bob));
            mSpr.width = 20;
            mSpr.height = 20;
            mSpr.alpha = Math.min(1, e.soulMarkedTimer * 1.4);
          }
        }
        this._drawEnemyHpBarGfx(e, sc);
      } else if (item.kind === 'npc') {
        const npc = item.data;
        const sc = engine.worldToScreen(npc.x, npc.y);
        const isNearby = nearestNpc === npc;
        const isHovered = engine.hoveredNpc === npc;
        const st = this._getNpcStamp(npc, isNearby, isHovered);
        const spr = this.worldPool.acquire(st.texture);
        spr.position.set(Math.round(sc.x - st.anchorX), Math.round(sc.y - st.anchorY));
      } else if (item.kind === 'orbit') {
        const { ox, oy, type, index } = item.data;
        const osc = engine.worldToScreen(ox, oy);
        const vfxAg = this.vfxAddGfx;
        if (type === 'holy_pillars') {
          const shimmer = 0.88 + Math.sin(engine.time * 9 + index * 1.7) * 0.12;
          vfxAg.ellipse(osc.x, osc.y, 16, 8).fill({ color: 0xfef08a, alpha: 0.28 });
          vfxAg.rect(osc.x - 10, osc.y - 68, 20, 68).fill({ color: 0xf59e0b, alpha: 0.44 * shimmer });
          vfxAg.rect(osc.x - 18, osc.y - 48, 36, 12).fill({ color: 0xf59e0b, alpha: 0.44 * shimmer });
          vfxAg.rect(osc.x - 5, osc.y - 64, 10, 64).fill({ color: 0xfde047, alpha: 0.9 });
          vfxAg.rect(osc.x - 15, osc.y - 46, 30, 8).fill({ color: 0xfde047, alpha: 0.9 });
          vfxAg.rect(osc.x - 2, osc.y - 60, 4, 60).fill({ color: 0xffffff, alpha: 1 });
        } else {
          const mapKey =
            type === 'iron_bastion' ? 'iron_shield_plate'
              : type === 'holy_crest' ? 'holy_crest'
                : type === 'blessed_hammers' ? 'blessed_hammer'
                  : type === 'ossuary_ward' ? (index % 2 === 0 ? 'ossuary_skull_ward' : 'ossuary_rib_ward')
                    : (index % 2 === 0 ? 'skull' : 'bone');
          const tex = this._getStaticCanvasTex(getVfxSprite(mapKey));
          const bob = type === 'blessed_hammers' ? 0 : Math.sin(engine.time * 6.2 + index * 2.0) * 3.2;
          const tailAng = engine.time * (type === 'blessed_hammers' ? 18 : 4.0) + index * 2.1;
          const ringCol =
            type === 'iron_bastion' ? 0x3b82f6
              : type === 'holy_crest' || type === 'blessed_hammers' ? 0xf59e0b
                : 0x2dd4bf;
          drawSafeArc(vfxAg, osc.x, osc.y - 21 + bob, 14, tailAng, tailAng + Math.PI, ringCol, 3.0, 0.62);
          if (tex) {
            const spr = this.worldPool.acquire(tex);
            spr.anchor.set(0.5, 0.5);
            spr.position.set(Math.round(osc.x), Math.round(osc.y - 21 + bob));
            const sz = type === 'blessed_hammers' ? 32 : 28;
            spr.width = sz;
            spr.height = sz;
            if (type === 'blessed_hammers') spr.rotation = tailAng;
          }
        }
      } else if (item.kind === 'earth_spike') {
        const sp = item.data;
        const sc = engine.worldToScreen(sp.x, sp.y);
        const age = 1 - sp.life / Math.max(0.01, sp.maxLife || 1);
        const tex = this._getStaticCanvasTex(getVfxSprite(sp.spriteKey || 'earth_spike'));
        if (tex) {
          const spr = this.worldPool.acquire(tex);
          if (sp.dropFromSky) {
            const dropT = Math.min(1, age / 0.14);
            const ease = 1 - Math.pow(1 - dropT, 3);
            const yOffset = (1 - ease) * 195;
            const alpha = age > 0.68 ? Math.max(0, (1 - age) / 0.32) : 1;
            const dw = Math.round(36 * sp.scale);
            const dh = Math.round(72 * sp.scale);
            if (dropT >= 0.85) {
              ag.ellipse(sc.x, sc.y, 38, 17).fill({ color: 0xf59e0b, alpha: 0.32 * alpha });
              ag.ellipse(sc.x, sc.y, 38, 17).stroke({ color: 0xfef08a, width: 2, alpha: 0.85 * alpha });
            }
            spr.position.set(Math.round(sc.x - dw / 2), Math.round(sc.y - dh + 10 - yOffset));
            spr.width = dw;
            spr.height = dh;
            spr.alpha = alpha;
          } else if (sp.floatCrest) {
            const pop = age < 0.16 ? 0.55 + (age / 0.16) * 0.55 : 1 + Math.sin(age * Math.PI * 4) * 0.08;
            const alpha = age > 0.68 ? Math.max(0, (1 - age) / 0.32) : 0.96;
            const riseY = 26 + age * 22;
            const baseScale = (30 * sp.scale * pop) / Math.max(tex.width, tex.height);
            const cw = Math.round(tex.width * baseScale);
            const ch = Math.round(tex.height * baseScale);
            spr.position.set(Math.round(sc.x - cw / 2), Math.round(sc.y - riseY - ch / 2));
            spr.width = cw;
            spr.height = ch;
            spr.alpha = alpha;
          } else {
            const rise = age < 0.22 ? age / 0.22 : 1;
            const alpha = age > 0.7 ? Math.max(0, (1 - age) / 0.3) : 1;
            const dw = Math.round((sp.spriteKey === 'ice_spike' ? 22 : sp.spriteKey === 'bastion_pillar_ward' ? 26 : 30) * sp.scale);
            const dh = Math.max(4, Math.round((sp.spriteKey === 'ice_spike' ? 34 : sp.spriteKey === 'bastion_pillar_ward' ? 44 : 38) * sp.scale * rise));
            spr.position.set(Math.round(sc.x - dw / 2), Math.round(sc.y - dh + 4));
            spr.width = dw;
            spr.height = dh;
            spr.alpha = alpha;
          }
        }
      } else if (item.kind === 'edge_portal') {
        const ex = item.data;
        const sc = engine.worldToScreen(ex.x, ex.y);
        const key = `portal_pillars|${ex.mood || 'hub'}|${ex.direction || ''}|${portalBeat}`;
        const st = this._getStampedVisual(key, 170, 150, 85, 108, (ctx, ax, ay) => {
          drawEdgePortalVisual(ctx, ex, ax, ay, portalBeat * 0.2, 'pillars');
        });
        const spr = this.worldPool.acquire(st.texture);
        spr.position.set(Math.round(sc.x - st.anchorX), Math.round(sc.y - st.anchorY));

        const label = `[${ex.direction}] ${ex.label}`;
        const measCtx = this._measCtx || (this._measCtx = document.createElement('canvas').getContext('2d'));
        measCtx.font = 'bold 10px monospace';
        const pw = Math.round(measCtx.measureText(label).width + 12);
        const ph = 16;
        const badge = this._getBadgeTex(
          `portal_lbl|${label}`,
          (ctx, w, h) => {
            ctx.fillStyle = 'rgba(9, 11, 16, 0.82)';
            ctx.fillRect(0, 0, w, h);
            ctx.strokeStyle = 'rgba(251, 191, 36, 0.65)';
            ctx.strokeRect(0.5, 0.5, w - 1, h - 1);
            ctx.font = 'bold 10px monospace';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillStyle = '#fef08a';
            ctx.fillText(label, w / 2, h / 2 + 0.5);
          },
          pw,
          ph
        );
        const lSpr = this.uiSpritePool.acquire(badge.texture);
        lSpr.anchor.set(0.5, 0.5);
        lSpr.position.set(sc.x, Math.round(sc.y - 48 * RENDER_SCALE));
      }
    }

    // Nearby den prompt
    if (engine.nearbyDen && !engine.activeDenContext) {
      const den = engine.nearbyDen;
      const sc = engine.worldToScreen(den.x, den.y);
      const isCleared = engine.clearedDens.has(den.id);
      const prompt = isCleared ? 'CLEARED DEN [G / CLICK]' : 'ENTER DEN [G / CLICK]';
      const measCtx = this._measCtx || (this._measCtx = document.createElement('canvas').getContext('2d'));
      measCtx.font = 'bold 10px monospace';
      const pw = Math.round(measCtx.measureText(prompt).width + 14);
      const ph = 18;
      const badge = this._getBadgeTex(
        `den_prompt|${prompt}`,
        (ctx, w, h) => {
          ctx.fillStyle = 'rgba(9, 11, 16, 0.88)';
          ctx.fillRect(0, 0, w, h);
          ctx.strokeStyle = isCleared ? 'rgba(74, 222, 128, 0.85)' : 'rgba(249, 115, 22, 0.9)';
          ctx.strokeRect(0.5, 0.5, w - 1, h - 1);
          ctx.font = 'bold 10px monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillStyle = isCleared ? '#86efac' : '#fed7aa';
          ctx.fillText(prompt, w / 2, h / 2 + 0.5);
        },
        pw,
        ph
      );
      const spr = this.uiSpritePool.acquire(badge.texture);
      spr.anchor.set(0.5, 0.5);
      spr.position.set(sc.x, Math.round(sc.y - 42 * RENDER_SCALE));
    }

    // Remote co-op players
    if (engine.remotePlayers && engine.remotePlayers.size > 0) {
      for (const rp of engine.remotePlayers.values()) {
        if (rp.zoneId && rp.zoneId !== engine.currentZoneId) continue;
        const sc = engine.worldToScreen(rp.x, rp.y);
        ui.ellipse(sc.x, sc.y, 16, 8).fill({ color: 0x38bdf8, alpha: 0.25 });
        ui.circle(sc.x, sc.y - 18, 10).fill({ color: 0x38bdf8, alpha: 1 }).stroke({ color: 0xffffff, width: 1.5, alpha: 1 });
        const txt = this._getFloatTextTex(`${rp.name || 'Ally'} (${rp.classId || 'hero'})`, '#e0f2fe', false);
        const spr = this.textPool.acquire(txt.texture);
        spr.anchor.set(0.5, 1);
        spr.position.set(sc.x, sc.y - 30);
      }
    }
  }

  // -------------------------------------------------------------------------
  // 8A. Combat Slashes, Lightning Bolts, Sky Beams & Tethers
  // -------------------------------------------------------------------------
  _drawTaperedSlashArcGfx(cx, cy, r, startAng, endAng, maxWidth, outerHex, coreHex, alpha, scaleY = 1, rotOffset = 0, flipX = false) {
    if (alpha <= 0.02 || r <= 2) return;
    const ag = this.vfxAddGfx;
    const steps = 8;
    const cOut = parseColor(outerHex, 0xffffff).color;
    const cCore = parseColor(coreHex, 0xffffff).color;
    const cosR = Math.cos(rotOffset);
    const sinR = Math.sin(rotOffset);

    const toPt = (ang, rad) => {
      let lx = Math.cos(ang) * rad;
      let ly = Math.sin(ang) * rad * scaleY;
      if (flipX) lx = -lx;
      return [cx + lx * cosR - ly * sinR, cy + lx * sinR + ly * cosR];
    };

    const outerPoly = [];
    for (let i = 0; i <= steps; i++) {
      const f = i / steps;
      const a = startAng + (endAng - startAng) * f;
      const taper = Math.sin(f * Math.PI);
      const p = toPt(a, r + maxWidth * 0.55 * taper);
      outerPoly.push(p[0], p[1]);
    }
    for (let i = steps; i >= 0; i--) {
      const f = i / steps;
      const a = startAng + (endAng - startAng) * f;
      const taper = Math.sin(f * Math.PI);
      const p = toPt(a, Math.max(1, r - maxWidth * 0.45 * taper));
      outerPoly.push(p[0], p[1]);
    }
    ag.poly(outerPoly, true).fill({ color: cOut, alpha: alpha * 0.72 });

    const corePoly = [];
    const coreW = maxWidth * 0.36;
    for (let i = 0; i <= steps; i++) {
      const f = i / steps;
      const a = startAng + (endAng - startAng) * f;
      const taper = Math.sin(f * Math.PI);
      const p = toPt(a, r + coreW * 0.5 * taper);
      corePoly.push(p[0], p[1]);
    }
    for (let i = steps; i >= 0; i--) {
      const f = i / steps;
      const a = startAng + (endAng - startAng) * f;
      const taper = Math.sin(f * Math.PI);
      const p = toPt(a, Math.max(1, r - coreW * 0.5 * taper));
      corePoly.push(p[0], p[1]);
    }
    ag.poly(corePoly, true).fill({ color: cCore, alpha: Math.min(1, alpha * 0.95) });
  }

  _renderSlashesLightningsTethers() {
    const engine = this.engine;
    const ag = this.vfxAddGfx;

    const SLASH_PRESETS = {
      steel_cleave: { spr: 'slash_steel_cleave', w: 34, h: 19, y: -16, out: '#94a3b8', core: '#f8fafc', sw: 7.5 },
      earthshatter: { spr: 'slash_earthshatter', w: 39, h: 23, y: -10, out: '#f59e0b', core: '#fef9c3', sw: 12 },
      bow_fan: { spr: 'slash_bow_fan', w: 36, h: 18, y: -48, out: '#4ade80', core: '#fef08a', sw: 8 },
      pack_claw: { spr: 'slash_pack_claw', w: 32, h: 20, y: -24, out: '#34d399', core: '#ecfdf5', sw: 9 },
      solar_mace: { spr: 'slash_solar_mace', w: 35, h: 20, y: -15, out: '#f59e0b', core: '#fef9c3', sw: 8 },
      solar_hammer: { spr: 'slash_solar_hammer', w: 41, h: 24, y: -15, out: '#fde047', core: '#ffffff', sw: 12 },
      twin_fang: { spr: 'slash_twin_fang', w: 34, h: 19, y: -15, out: '#a855f7', core: '#f5d0fe', sw: 7.5 },
      soul_scythe: { spr: 'slash_soul_scythe', w: 38, h: 22, y: -14, out: '#14b8a6', core: '#ccfbf1', sw: 9 },
      holy_cleave: { spr: 'slash_holy_cleave', w: 36, h: 20, y: -15, out: '#facc15', core: '#ffffff', sw: 8.5 },
      shield_bash: { spr: 'slash_shield_bash', w: 37, h: 24, y: -14, out: '#facc15', core: '#e0f2fe', sw: 10 },
    };

    for (const s of engine.slashes) {
      if (!s || s.life <= 0 || !Number.isFinite(s.radius) || s.radius <= 0) continue;
      const sc = engine.worldToScreen(s.x, s.y);
      const t = 1 - s.life / Math.max(0.01, s.maxLife || 0.25);
      const easeT = 1 - Math.pow(1 - t, 2);
      const alpha = Math.max(0, 1 - t * 0.92);
      const isoDx = Math.cos(s.angle) - Math.sin(s.angle);
      const isoDy = (Math.cos(s.angle) + Math.sin(s.angle)) * 0.5;
      const screenAng = Math.atan2(isoDy, isoDx);

      if (s.slashStyle === 'whirlwind') {
        const rot = screenAng + t * Math.PI * 2.9;
        this._drawTaperedSlashArcGfx(sc.x, sc.y - 14, s.radius * 27, rot, rot + Math.PI * 1.45, 9 * (1 - t * 0.45), '#f97316', '#fef08a', (1 - t * 0.75) * 0.92, 0.5, 0, false);
        this._drawTaperedSlashArcGfx(sc.x, sc.y - 14, s.radius * 25, rot + Math.PI, rot + Math.PI * 2.35, 8 * (1 - t * 0.45), '#f43f5e', '#ffffff', (1 - t * 0.78) * 0.85, 0.5, 0, false);
        const tex = this._getStaticCanvasTex(getVfxSprite('slash_spin_arc'));
        if (tex) {
          for (let pass = 0; pass < 2; pass++) {
            const spr = this.slashSpritePool.acquire(tex);
            spr.anchor.set(0.5, 0.5);
            spr.position.set(sc.x, sc.y - 16);
            spr.rotation = rot + pass * Math.PI;
            spr.width = Math.round(s.radius * 40);
            spr.height = Math.round(s.radius * 16);
            spr.alpha = alpha;
          }
        }
      } else if (s.slashStyle === 'savage_execute' || s.slashStyle === 'shadow_cross') {
        const isShadow = s.slashStyle === 'shadow_cross';
        const tex = this._getStaticCanvasTex(getVfxSprite(isShadow ? 'slash_shadow_cross' : 'slash_savage_execute'));
        const dw = Math.round(s.radius * (isShadow ? 39 : 41));
        const dh = Math.round(s.radius * (isShadow ? 24 : 26));
        for (let pass = 0; pass < 2; pass++) {
          const offsetAng = pass === 0 ? -0.4 + easeT * 0.28 : 0.4 - easeT * 0.28;
          const rot = screenAng + Math.PI / 2 + offsetAng;
          const cOut = isShadow ? (pass === 0 ? '#f43f5e' : '#a855f7') : '#e11d48';
          this._drawTaperedSlashArcGfx(sc.x, sc.y - 16, dw * 0.44, -Math.PI * 0.85, -Math.PI * 0.15, 10.5 * (1 - t * 0.35), cOut, '#ffffff', (1 - t) * 0.92, 1, rot, pass === 1);
          if (tex) {
            const spr = this.slashSpritePool.acquire(tex);
            spr.anchor.set(0.5, 0.85);
            spr.position.set(sc.x, sc.y - 16);
            spr.rotation = rot;
            const sx = dw / Math.max(1, tex.width);
            const sy = dh / Math.max(1, tex.height);
            spr.scale.set(pass === 1 ? -sx : sx, sy);
            spr.alpha = Math.max(0, 1 - t * 0.88);
          }
        }
      } else if (SLASH_PRESETS[s.slashStyle]) {
        const pr = SLASH_PRESETS[s.slashStyle];
        const sweepRot = screenAng + Math.PI / 2 + (s.flip ? 0.36 - easeT * 0.72 : -0.36 + easeT * 0.72);
        const expand = s.slashStyle === 'shield_bash' ? 0.88 + easeT * 0.28 : 1;
        const dw = Math.round(s.radius * pr.w * expand);
        const dh = Math.round(s.radius * pr.h * expand);
        const upFactor = Math.max(0, -Math.sin(screenAng));
        const baseLift = pr.y > -30 ? 22 : 0;
        const sxPos = sc.x + Math.round(Math.cos(screenAng) * 14);
        const syPos = sc.y + pr.y - baseLift - Math.round(upFactor * 8);
        this._drawTaperedSlashArcGfx(sxPos, syPos, dw * 0.44, -Math.PI * 0.85, -Math.PI * 0.15, pr.sw * (1 - t * 0.4), s.color || pr.out, pr.core, (1 - t) * 0.88, 1, sweepRot, Boolean(s.flip));
        const tex = this._getStaticCanvasTex(getVfxSprite(pr.spr));
        if (tex) {
          const spr = this.slashSpritePool.acquire(tex);
          spr.anchor.set(0.5, 0.85);
          spr.position.set(sxPos, syPos);
          spr.rotation = sweepRot;
          const sx = dw / Math.max(1, tex.width);
          const sy = dh / Math.max(1, tex.height);
          spr.scale.set(s.flip ? -sx : sx, sy);
          spr.alpha = alpha;
        }
      } else {
        const halfSpan = (s.span || 2.0) / 2;
        this._drawTaperedSlashArcGfx(sc.x, sc.y - 12, s.radius * 22, s.angle - halfSpan, s.angle + halfSpan, 8.5 * (1 - t * 0.4), s.color || '#ffffff', s.colorEnd || '#ffffff', 1 - t * 0.85, 0.55, 0, false);
      }
    }

    // Lightnings & Sky Beams
    for (const l of engine.lightnings) {
      const b = engine.worldToScreen(l.x2, l.y2);
      if (l.skyBeam) {
        const frac = Math.max(0, Math.min(1, l.life / (l.maxLife || 0.4)));
        const age = 1 - frac;
        const w = (l.width || 24) * (0.42 + frac * 0.82);
        const topY = b.y - 330;
        const col = parseColor(l.color || '#fde047', 0xfde047).color;
        ag.ellipse(b.x, b.y, w * (1.2 + age * 0.9), w * (0.52 + age * 0.35)).fill({ color: col, alpha: frac * 0.42 });
        ag.rect(Math.round(b.x - w), Math.round(topY + 40), Math.round(w * 2), Math.round(b.y - topY - 34)).fill({ color: 0xf59e0b, alpha: Math.min(1, frac * 0.42) });
        ag.rect(Math.round(b.x - w * 0.5), Math.round(topY), Math.round(w), Math.round(b.y - topY + 4)).fill({ color: col, alpha: Math.min(1, frac * 1.1) });
        ag.rect(Math.round(b.x - w * 0.22), Math.round(topY), Math.max(2, Math.round(w * 0.44)), Math.round(b.y - topY + 2)).fill({ color: 0xffffff, alpha: Math.min(1, frac * 1.2) });
        const flareR = w * (1.25 + age * 0.45);
        ag.rect(Math.round(b.x - flareR), Math.round(b.y - 2), Math.round(flareR * 2), 4).fill({ color: 0xfef9c3, alpha: frac });
        ag.rect(Math.round(b.x - 3), Math.round(b.y - flareR * 0.58), 6, Math.round(flareR * 1.16)).fill({ color: 0xfef9c3, alpha: frac });
        continue;
      }

      const a = l.skyBolt ? { x: b.x + (Math.random() - 0.5) * 22, y: b.y - 165 } : engine.worldToScreen(l.x1, l.y1);
      const startY = l.skyBolt ? a.y : a.y - 14;
      const endY = l.skyBolt ? b.y - 4 : b.y - 14;
      const segs = l.skyBolt ? 6 : 5;
      const pts = [{ x: a.x, y: startY }];
      for (let i = 1; i < segs; i++) {
        const f = i / segs;
        pts.push({
          x: a.x + (b.x - a.x) * f + (Math.random() - 0.5) * (l.skyBolt ? 20 : 16),
          y: startY + (endY - startY) * f + (Math.random() - 0.5) * 11,
        });
      }
      pts.push({ x: b.x, y: endY });

      const strokePts = (col, width, alpha) => {
        ag.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length; i++) ag.lineTo(pts[i].x, pts[i].y);
        ag.stroke({ color: col, width, alpha, cap: 'round' });
      };
      strokePts(l.skyBolt ? 0x38bdf8 : 0x7dd3fc, l.skyBolt ? 8.5 : 6.5, 0.4);
      strokePts(l.skyBolt ? 0x38bdf8 : 0x7dd3fc, l.skyBolt ? 3.2 : 2.4, 0.92);
      strokePts(0xffffff, l.skyBolt ? 1.5 : 1.1, 1);
      ag.rect(Math.round(b.x) - 6, Math.round(endY) - 1, 12, 2).fill({ color: 0xffffff, alpha: 1 });
      ag.rect(Math.round(b.x) - 1, Math.round(endY) - 6, 2, 12).fill({ color: 0xffffff, alpha: 1 });
    }

    // Tethers
    for (const t of engine.tethers) {
      const a = engine.worldToScreen(t.x1, t.y1);
      const b = engine.worldToScreen(t.x2, t.y2);
      const alpha = Math.max(0, t.life / Math.max(0.01, t.maxLife || 0.3));
      const prog = 1 - alpha;
      const ax = a.x;
      const ay = a.y - 16;
      const bx = b.x;
      const by = b.y - 10;
      const cx = (ax + bx) * 0.5;
      const cy = (ay + by) * 0.5 - 22;

      if (t.style === 'soul_siphon' || t.style === 'holy_ricochet' || t.style === 'arcane_pact') {
        const isHoly = t.style === 'holy_ricochet';
        const isArcane = t.style === 'arcane_pact';
        const cOut = parseColor(t.color || (isHoly ? '#f59e0b' : isArcane ? '#a855f7' : '#2dd4bf')).color;
        const cIn = isHoly ? 0xfef9c3 : isArcane ? 0xf5d0fe : 0xccfbf1;
        ag.moveTo(ax, ay).quadraticCurveTo(cx, cy, bx, by).stroke({ color: cOut, width: isHoly ? 7 : 6.5, alpha: alpha * 0.48, cap: 'round' });
        ag.moveTo(ax, ay).quadraticCurveTo(cx, cy, bx, by).stroke({ color: cIn, width: isHoly ? 2.4 : 2.0, alpha: alpha * 0.94, cap: 'round' });
        for (let k = 0; k < 3; k++) {
          const u = (prog * 1.35 + k * 0.31) % 1;
          const inv = 1 - u;
          const px = inv * inv * ax + 2 * inv * u * cx + u * u * bx;
          const py = inv * inv * ay + 2 * inv * u * cy + u * u * by;
          ag.rect(Math.round(px) - 3, Math.round(py) - 3, 6, 6).fill({ color: cOut, alpha });
          ag.rect(Math.round(px) - 1, Math.round(py) - 1, 2, 2).fill({ color: 0xffffff, alpha });
        }
      } else {
        const c = parseColor(t.color || '#ef4444').color;
        ag.moveTo(ax, ay).lineTo(cx, cy - 2).lineTo(bx, by + 4).stroke({ color: c, width: 3.5, alpha, cap: 'round' });
      }
    }
  }

  // -------------------------------------------------------------------------
  // 8B. Projectiles (24K Golden Bullets, Arrows, Spells, Thrown Axes/Daggers)
  // -------------------------------------------------------------------------
  _renderProjectiles() {
    const engine = this.engine;
    const ng = this.vfxNormalGfx;
    const ag = this.vfxAddGfx;
    const time = engine.time;

    for (const pr of engine.projectiles) {
      if (!engine._isInViewport(pr.x, pr.y, 120, 120)) continue;
      const sc = engine.worldToScreen(pr.x, pr.y);
      const zOff = pr.zPx ?? 48;
      const isoDx = pr.vx - pr.vy;
      const isoDy = (pr.vx + pr.vy) * 0.5;
      const ang = Math.atan2(isoDy, isoDx);
      const py = sc.y - zOff;

      // Ground contact shadow
      ng.rect(Math.round(sc.x) - 5, Math.round(sc.y) - 1, 10, 3).fill({ color: 0x000000, alpha: 0.30 });

      // 24K Gilded Assault Rifle ballistic tracer + golden slug
      if (pr.icon === 'bullet_gold') {
        const len = pr.isSnipe ? 52 : 34;
        const first = pr.trail && pr.trail.length > 1 ? engine.worldToScreen(pr.trail[0].x, pr.trail[0].y) : null;
        const tailX = first ? first.x : sc.x - Math.cos(ang) * len;
        const tailY = first ? first.y - zOff : py - Math.sin(ang) * len;

        ag.moveTo(tailX, tailY).lineTo(sc.x, py).stroke({ color: 0xf59e0b, width: pr.isSnipe ? 8 : 5, alpha: 0.45, cap: 'round' });
        ag.moveTo((tailX + sc.x) * 0.5, (tailY + py) * 0.5).lineTo(sc.x, py).stroke({ color: 0xfde047, width: pr.isSnipe ? 3.5 : 2.2, alpha: 0.92, cap: 'round' });
        ag.moveTo(sc.x - Math.cos(ang) * 10, py - Math.sin(ang) * 10).lineTo(sc.x, py).stroke({ color: 0xffffff, width: pr.isSnipe ? 1.8 : 1.2, alpha: 1, cap: 'round' });

        const spr = this.projSpritePool.acquire(this.utilTex.goldBullet);
        spr.anchor.set(0.5, 0.5);
        spr.position.set(Math.round(sc.x), Math.round(py));
        spr.rotation = ang;
        if (pr.isSnipe) spr.scale.set(1.3, 1.3);
        continue;
      }

      // Additive motion trail
      if (pr.trail && pr.trail.length > 1) {
        const first = engine.worldToScreen(pr.trail[0].x, pr.trail[0].y);
        const tCol = parseColor(pr.trailColor || pr.color || '#38bdf8', 0x38bdf8).color;
        if (pr.icon === 'arrow') {
          if (pr.isSnipe) {
            ag.moveTo(first.x, first.y - zOff).lineTo(sc.x, py).stroke({ color: 0x22c55e, width: 9.5, alpha: 0.42, cap: 'round' });
            ag.moveTo(first.x, first.y - zOff).lineTo(sc.x, py).stroke({ color: 0xfde047, width: 3.8, alpha: 0.88, cap: 'round' });
            ag.moveTo(first.x, first.y - zOff).lineTo(sc.x, py).stroke({ color: 0xffffff, width: 1.6, alpha: 0.98, cap: 'round' });
          } else {
            ag.moveTo(first.x, first.y - zOff).lineTo(sc.x, py).stroke({ color: tCol, width: 4.0, alpha: 0.36, cap: 'round' });
            ag.moveTo((first.x + sc.x) * 0.5, (first.y - zOff + py) * 0.5).lineTo(sc.x, py).stroke({ color: 0xdcfce7, width: 1.8, alpha: 0.72, cap: 'round' });
          }
        } else if (pr.icon === 'sunlance' || pr.icon === 'radiant_lance' || pr.icon === 'bone_spear') {
          ag.moveTo(first.x, first.y - zOff).lineTo(sc.x, py).stroke({ color: tCol, width: 7.5, alpha: 0.44, cap: 'round' });
          ag.moveTo(first.x, first.y - zOff).lineTo(sc.x, py).stroke({ color: 0xffffff, width: 2.0, alpha: 0.92, cap: 'round' });
        } else {
          for (let ti = 0; ti < pr.trail.length; ti++) {
            const pt = engine.worldToScreen(pr.trail[ti].x, pr.trail[ti].y);
            const frac = (ti + 1) / pr.trail.length;
            const sz = Math.max(2, Math.round(6 * frac));
            ag.rect(pt.x - (sz >> 1), pt.y - zOff - (sz >> 1), sz, sz).fill({ color: tCol, alpha: frac * 0.55 });
          }
        }
      }

      // Enemy elemental orb projectiles (drawn cleanly with GPU glow + core!)
      if (
        pr.icon === 'enemy_fire' ||
        pr.icon === 'enemy_frost' ||
        pr.icon === 'enemy_venom' ||
        pr.icon === 'enemy_void'
      ) {
        const pal =
          pr.icon === 'enemy_fire' ? { out: 0xf97316, core: 0xfef08a }
            : pr.icon === 'enemy_frost' ? { out: 0x38bdf8, core: 0xe0f2fe }
              : pr.icon === 'enemy_venom' ? { out: 0x4ade80, core: 0xecfccb }
                : { out: 0xa855f7, core: 0xf5d0fe };
        const glowSpr = this.particleAddPool.acquire(this.utilTex.softGlow);
        glowSpr.blendMode = 'add';
        glowSpr.tint = pal.out;
        glowSpr.alpha = 0.78;
        glowSpr.anchor.set(0.5, 0.5);
        glowSpr.position.set(sc.x, py);
        glowSpr.width = 24;
        glowSpr.height = 24;
        ag.circle(sc.x, py, 5.5).fill({ color: pal.out, alpha: 0.95 });
        ag.circle(sc.x, py, 2.8).fill({ color: pal.core, alpha: 1 });
        continue;
      }

      // Sprite-backed projectiles
      let spriteKey = pr.color === '#2dd4bf' ? 'bolt_teal' : 'bolt_violet';
      let drawW = 24;
      let drawH = 24;
      let rot = ang;

      if (pr.icon === 'arrow') {
        spriteKey = pr.arrowSpriteKey || 'arrow_emerald';
        drawW = pr.isSnipe ? 46 : 36;
        drawH = pr.isSnipe ? 12 : 9;
      } else if (pr.icon === 'dagger' || pr.icon === 'dagger_venom') {
        spriteKey = pr.icon === 'dagger_venom' ? 'dagger_venom' : 'dagger';
        drawW = drawH = pr.icon === 'dagger_venom' ? 29 : 26;
      } else if (pr.icon === 'axe' || pr.icon === 'axe_rending') {
        const isRending = pr.icon === 'axe_rending';
        spriteKey = isRending ? 'axe_rending' : 'axe';
        drawW = drawH = isRending ? 35 : 30;
        rot = time * (isRending ? 28 : 24);
        drawSafeArc(ag, sc.x, py, isRending ? 18 : 15, rot, rot + Math.PI * 1.3, isRending ? 0xf43f5e : 0xe2e8f0, isRending ? 4 : 3, 0.78);
      } else if (pr.icon === 'sunlance') {
        spriteKey = 'sunlance'; drawW = 36; drawH = 36;
      } else if (pr.icon === 'icicle') {
        spriteKey = 'icicle'; drawW = 30; drawH = 30;
      } else if (pr.icon === 'hex_orb') {
        spriteKey = 'hex_orb'; drawW = 26; drawH = 26; rot = time * 8;
      } else if (pr.icon === 'lightning') {
        spriteKey = 'lightning_orb'; drawW = 28; drawH = 28; rot = time * 12;
      } else if (pr.icon === 'soul_bolt') {
        spriteKey = 'soul_bolt'; drawW = 26; drawH = 26;
      } else if (pr.icon === 'bone_spear') {
        spriteKey = 'bone_spear'; drawW = 40; drawH = 16;
      } else if (pr.icon === 'bone_arrow') {
        spriteKey = 'bone_arrow'; drawW = 30; drawH = 12;
      } else if (pr.icon === 'avenging_shield') {
        spriteKey = 'avenging_shield'; drawW = 32; drawH = 32; rot = time * 18;
      } else if (pr.icon === 'radiant_lance') {
        spriteKey = 'radiant_lance'; drawW = 42; drawH = 16;
      } else if (pr.icon === 'tome_radiant_bolt') {
        spriteKey = 'tome_radiant_bolt'; drawW = 22; drawH = 22;
      }

      const tex = this._getStaticCanvasTex(getVfxSprite(spriteKey));
      if (tex) {
        const spr = this.projSpritePool.acquire(tex);
        spr.anchor.set(0.5, 0.5);
        spr.position.set(sc.x, py);
        spr.rotation = rot;
        spr.width = drawW;
        spr.height = drawH;
      }
    }
  }

  // -------------------------------------------------------------------------
  // 9. Particles & Floating Combat Text (100% GPU-Batched!)
  // -------------------------------------------------------------------------
  _renderParticlesAndFloatText() {
    const engine = this.engine;
    const ng = this.vfxNormalGfx;
    const ag = this.vfxAddGfx;
    const time = engine.time;

    for (let i = 0; i < engine.particles.length; i++) {
      const pt = engine.particles[i];
      if (!engine._isInViewport(pt.x, pt.y, 80, 120)) continue;
      const sc = engine.worldToScreen(pt.x, pt.y);
      const py = Math.round(sc.y - (pt.z || 0) * 18);

      if (pt.isArrowDrop) {
        ng.rect(sc.x - 4, sc.y - 2, 8, 3).fill({ color: 0x000000, alpha: 0.45 });
        const col = parseColor(pt.color || '#86efac', 0x86efac).color;
        ag.moveTo(sc.x - 5, py - 24).lineTo(sc.x, py).stroke({ color: col, width: 2.4, alpha: 0.58, cap: 'round' });
        const tex = this._getStaticCanvasTex(getVfxSprite(pt.arrowSpriteKey || 'arrow_emerald'));
        if (tex) {
          const spr = this.particlePool.acquire(tex);
          spr.anchor.set(0.5, 0.5);
          spr.position.set(sc.x, py);
          spr.rotation = Math.PI / 2 - 0.16;
          spr.width = 34;
          spr.height = 9;
        }
      } else if (pt.isArrowStick) {
        const tex = this._getStaticCanvasTex(getVfxSprite(pt.arrowSpriteKey || 'arrow_emerald'));
        if (tex) {
          const spr = this.particlePool.acquire(tex);
          spr.anchor.set(0.5, 0.5);
          spr.position.set(sc.x, sc.y - 7);
          spr.rotation = Math.PI / 2 - 0.24 + (pt.tilt || 0);
          spr.width = 28;
          spr.height = 8;
          spr.alpha = Math.max(0, Math.min(1, pt.life * 2.2));
        }
      } else if (pt.spriteKey) {
        const tex = this._getStaticCanvasTex(getVfxSprite(pt.spriteKey));
        if (tex) {
          const spr = this.particlePool.acquire(tex);
          spr.anchor.set(0.5, 0.5);
          spr.position.set(sc.x, py);
          spr.rotation = time * 14 + (pt.vx || 0);
          spr.width = 24;
          spr.height = 24;
        }
      } else if (pt.isSparkle) {
        const maxL = pt.maxLife || 0.36;
        const frac = Math.max(0, Math.min(1, pt.life / maxL));
        const twinkle = Math.sin(frac * Math.PI) * (0.65 + 0.35 * Math.sin(time * 22 + pt.x * 7 + pt.y * 5));
        const sz = Math.max(5, Math.round((2.5 + twinkle * 3.5) * 2.2));
        const spr = this.particleAddPool.acquire(this.utilTex.sparkleStar);
        spr.blendMode = 'add';
        spr.tint = parseColor(pt.color || '#fef08a', 0xfef08a).color;
        spr.alpha = Math.min(1, twinkle * 0.92);
        spr.anchor.set(0.5, 0.5);
        spr.position.set(sc.x, py);
        spr.width = sz;
        spr.height = sz;
      } else {
        const maxL = pt.maxLife || 0.45;
        const frac = Math.max(0, Math.min(1, pt.life / maxL));
        const alpha = Math.min(1, frac * 1.45);
        const col = parseColor(pt.color || '#ffffff', 0xffffff).color;
        const spdSq = (pt.vx || 0) * (pt.vx || 0) + (pt.vy || 0) * (pt.vy || 0);
        if (spdSq > 2.2) {
          const ivx = ((pt.vx || 0) - (pt.vy || 0)) * 1.9;
          const ivy = ((pt.vx || 0) + (pt.vy || 0)) * 0.95 - (pt.vz || 0) * 0.9;
          ag.moveTo(sc.x - ivx, py - ivy).lineTo(sc.x + ivx * 0.45, py + ivy * 0.45)
            .stroke({ color: col, width: frac > 0.55 ? 2.4 : 1.6, alpha });
        } else {
          const sz = frac > 0.5 ? 4 : 3;
          const spr = this.particlePool.acquire(this.utilTex.whitePx);
          spr.tint = col;
          spr.alpha = alpha;
          spr.anchor.set(0.5, 0.5);
          spr.position.set(sc.x, py);
          spr.width = sz;
          spr.height = sz;
        }
      }
    }

    // Floating combat numbers (cached GPU text stamps — zero strokeText/fillText stalls!)
    for (let i = 0; i < engine.floatTexts.length; i++) {
      const ft = engine.floatTexts[i];
      const sc = engine.worldToScreen(ft.x, ft.y);
      const maxL = ft.maxLife || 0.85;
      const age = maxL - ft.life;
      const isCritPop = typeof ft.text === 'string' && ft.text.endsWith('!');
      const popScale = isCritPop
        ? age < 0.14
          ? 1.42 - (age / 0.14) * 0.28
          : 1.14
        : 1.0;
      const drawY = Math.round(sc.y - 26 - (ft.rise || 0));
      const entry = this._getFloatTextTex(ft.text, ft.color, isCritPop);
      const spr = this.textPool.acquire(entry.texture);
      spr.anchor.set(0.5, 0.5);
      spr.position.set(sc.x, drawY);
      spr.scale.set(popScale, popScale);
      spr.alpha = Math.max(0, Math.min(1, (ft.life / maxL) * 1.25));
    }
  }

  // -------------------------------------------------------------------------
  // 10. Cave / Cavern / Hell Lighting Vignette (1 Linear-Filtered GPU Quad)
  // -------------------------------------------------------------------------
  _renderLighting(cw, ch) {
    const engine = this.engine;
    const z = engine.currentZone;
    const p = engine.player;
    let intensity = 0;
    if (z?.caveLayout) {
      intensity = 1.0;
    } else if (
      z?.terrainTheme === 'cavern' ||
      z?.terrainTheme === 'hell' ||
      z?.mood === 'cavern' ||
      z?.mood === 'hell'
    ) {
      intensity = 0.55;
    }
    if (intensity <= 0 || !p) {
      this.lightingSprite.visible = false;
      return;
    }

    const theme = z?.caveTheme || z?.terrainTheme || z?.mood || 'meadow';
    let tex = this.vignetteTexMap.get(theme);
    if (!tex) {
      const vigCanvas = engine._getCaveVignetteCanvas(theme);
      if (!vigCanvas) {
        this.lightingSprite.visible = false;
        return;
      }
      tex = makeCanvasTexture(vigCanvas, 'linear');
      this.vignetteTexMap.set(theme, tex);
    }

    const pSc = engine.worldToScreen(p.x, p.y);
    const pulse = engine.performanceMode ? 1 : 1 + Math.sin(engine.time * 4.6) * 0.018;
    const span = Math.max(cw, ch) * 1.48 * pulse;
    if (this.lightingSprite.texture !== tex) this.lightingSprite.texture = tex;
    this.lightingSprite.visible = true;
    this.lightingSprite.alpha = Math.max(0.2, Math.min(1, intensity));
    this.lightingSprite.anchor.set(0.5, 0.5);
    this.lightingSprite.position.set(Math.round(pSc.x), Math.round(pSc.y - 24));
    this.lightingSprite.width = span;
    this.lightingSprite.height = span;
  }

  // -------------------------------------------------------------------------
  // 11. Debug Inspector, Safe Zone Badge & Minimap
  // -------------------------------------------------------------------------
  _renderInspectorOverlays() {
    const engine = this.engine;
    const insp = engine.debugInspector;
    if (this.heroRigBridge) {
      this.heroRigBridge.setTelemetryEnabled(Boolean(insp?.rigDebug || insp?.rigTelemetry));
    }
    if (this.rigDebugOverlay) {
      const rigDebugOn = Boolean(insp?.rigDebug);
      this.rigDebugOverlay.setEnabled(rigDebugOn);
      if (rigDebugOn && this.heroRigBridge && engine.player) {
        const missingKeys = this.heroRigBridge.getLastSyncResult()?.missingKeys ?? [];
        const rigActive = Boolean(this.heroRigBridge.controller.root.visible);
        this.rigDebugOverlay.update(this.heroRigBridge.controller, missingKeys, rigActive ? 'RIG' : 'LEGACY');
      }
    }
    if (
      !insp ||
      (!insp.hitboxes && !insp.spawns && !insp.destructibles && !insp.secrets && !insp.bossSpots && !insp.dens && !insp.enemyMeta)
    ) {
      return;
    }
    const g = this.inspectorGfx;

    if (insp.hitboxes) {
      for (const obs of engine.obstacles) {
        if (obs.destroyed) continue;
        const col = obs.blocksMovement ? '#38bdf8' : '#f59e0b';
        if (obs.radius != null) {
          const sc = engine.worldToScreen(obs.x, obs.y);
          g.ellipse(sc.x, sc.y, obs.radius * TILE_W * 0.5, obs.radius * TILE_H * 0.5)
            .fill({ color: 0x38bdf8, alpha: 0.12 })
            .stroke({ color: parseColor(col).color, width: 1.5, alpha: 0.85 });
        } else {
          this._drawIsoRectGfx(g, obs.x, obs.y, obs.w, obs.h, 'rgba(56,189,248,0.1)', col, 1.5);
        }
      }
      if (engine.player) {
        const psc = engine.worldToScreen(engine.player.x, engine.player.y);
        g.ellipse(psc.x, psc.y, 0.38 * TILE_W * 0.5, 0.38 * TILE_H * 0.5)
          .fill({ color: 0x4ade80, alpha: 0.12 })
          .stroke({ color: 0x4ade80, width: 1.5, alpha: 0.9 });
      }
      for (const e of engine.enemies) {
        const esc = engine.worldToScreen(e.x, e.y);
        const hitR = getEnemyHitRadius(e);
        g.ellipse(esc.x, esc.y, hitR * TILE_W * 0.5, hitR * TILE_H * 0.5)
          .fill({ color: 0xf87171, alpha: 0.14 })
          .stroke({ color: 0xf87171, width: 1.5, alpha: 0.9 });
        const box = getEnemyScreenHitbox(e, esc.x, esc.y, engine.time);
        g.rect(Math.round(box.left), Math.round(box.top), Math.round(box.width), Math.round(box.height))
          .stroke({ color: 0xfbbf24, width: 1, alpha: 0.55 });
      }
    }
    if (insp.spawns) {
      for (const sp of engine.spawnPoints) {
        const sc = engine.worldToScreen(sp.x, sp.y);
        g.ellipse(sc.x, sc.y, sp.radius * TILE_W * 0.5, sp.radius * TILE_H * 0.5)
          .fill({ color: 0xc084fc, alpha: 0.1 })
          .stroke({ color: 0xc084fc, width: 1.5, alpha: 0.85 });
      }
    }
    if (insp.bossSpots) {
      for (const spot of engine.candidateBossSpots) {
        const sc = engine.worldToScreen(spot.x, spot.y);
        const col = spot.isAnchor ? 0xf87171 : 0x94a3b8;
        g.ellipse(sc.x, sc.y, (spot.radius || 1.8) * TILE_W * 0.5, (spot.radius || 1.8) * TILE_H * 0.5)
          .fill({ color: col, alpha: 0.15 })
          .stroke({ color: col, width: 1.5, alpha: 0.9 });
      }
    }
  }

  _renderSafeZoneBadge(cw) {
    const engine = this.engine;
    if (!engine._inSafeZone) return;
    const sz = engine._getSafeZone();
    if (!sz) return;
    const isSanctuary = sz.type === 'sanctuary';
    const label = (sz.label || (isSanctuary ? 'Prontera Sanctuary' : 'Forward Camp')).toUpperCase();
    const text = `SAFE ZONE · ${label}`;
    const accent = isSanctuary ? '#fbbf24' : '#4ade80';
    const border = isSanctuary ? 'rgba(251, 191, 36, 0.55)' : 'rgba(74, 222, 128, 0.55)';
    const measCtx = this._measCtx || (this._measCtx = document.createElement('canvas').getContext('2d'));
    measCtx.font = 'bold 10px monospace';
    const bw = Math.round(measCtx.measureText(text).width + 30);
    const bh = 20;

    const badge = this._getBadgeTex(
      `safezone|${text}|${accent}`,
      (ctx, w, h) => {
        ctx.fillStyle = 'rgba(9, 11, 16, 0.78)';
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = border;
        ctx.lineWidth = 1;
        ctx.strokeRect(0.5, 0.5, w - 1, h - 1);
        ctx.fillStyle = accent;
        ctx.fillRect(7, 7, 6, 6);
        ctx.font = 'bold 10px monospace';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#f8fafc';
        ctx.fillText(text, 18, h / 2 + 0.5);
      },
      bw,
      bh
    );
    const spr = this.uiSpritePool.acquire(badge.texture);
    spr.position.set(Math.round((cw - bw) / 2), 52);
  }

  _renderMinimap(cw) {
    const engine = this.engine;
    const mm = engine.minimap;
    const zone = engine.currentZone;
    const p = engine.player;
    if (!engine.showMinimap || !mm || !zone || !p) {
      this.minimapContainer.visible = false;
      return;
    }

    const size = 148;
    const pad = 12;
    const x0 = cw - size - pad;
    const y0 = 12;
    const layer = mm.ensureTerrainLayer(engine, size);
    if (!layer || !layer.canvas) {
      this.minimapContainer.visible = false;
      return;
    }

    this.minimapContainer.visible = true;
    this.minimapContainer.position.set(x0, y0);

    // Upload minimap terrain fog texture ONLY when exploredVersion or zone changes!
    if (!this.minimapStampTex) {
      this.minimapStampTex = makeCanvasTexture(layer.canvas, 'nearest');
      this.minimapTerrainSprite.texture = this.minimapStampTex;
      this.minimapLastVersion = layer.version;
      this.minimapLastKey = layer.layerKey;
    } else if (
      layer.dirty ||
      this.minimapLastVersion !== layer.version ||
      this.minimapLastKey !== layer.layerKey
    ) {
      if (this.minimapStampTex.source.resource !== layer.canvas) {
        this.minimapStampTex.destroy(true);
        this.minimapStampTex = makeCanvasTexture(layer.canvas, 'nearest');
        this.minimapTerrainSprite.texture = this.minimapStampTex;
      } else {
        this.minimapStampTex.source.update();
      }
      this.minimapLastVersion = layer.version;
      this.minimapLastKey = layer.layerKey;
    }

    const { hw, hh, zoneId, terrainMaskEntry, pct } = layer;
    const toMX = (wx) => ((wx + hw) / (hw * 2)) * size;
    const toMY = (wy) => ((wy + hh) / (hh * 2)) * size;
    const g = this.minimapGfx;

    // Safe Zone
    const sz = zone.safeZone || zone.entryCamp;
    if (sz && Number.isFinite(sz.x) && Number.isFinite(sz.y)) {
      const r = Math.max(3, ((sz.radius || 7) / (hw * 2)) * size);
      g.circle(toMX(sz.x), toMY(sz.y), r).fill({ color: 0x38bdf8, alpha: 0.25 }).stroke({ color: 0x38bdf8, width: 1, alpha: 0.9 });
    }

    // Exits
    for (const ex of zone.edgeExits || []) {
      if (!ex || !mm.isExplored(zoneId, ex.x, ex.y, hw, hh)) continue;
      g.rect(toMX(ex.x) - 2.5, toMY(ex.y) - 2.5, 5, 5).fill({ color: 0xf5c542, alpha: 1 });
    }

    // Dens
    for (const d of zone.dens || []) {
      if (!d || !mm.isExplored(zoneId, d.x, d.y, hw, hh)) continue;
      g.rect(toMX(d.x) - 2, toMY(d.y) - 2, 4, 4).fill({ color: d.isSecretPigDen ? 0xe879f9 : 0xf59e0b, alpha: 1 });
    }

    // Boss Anchor
    if (engine.bossAnchor && mm.isExplored(zoneId, engine.bossAnchor.x, engine.bossAnchor.y, hw, hh)) {
      g.circle(toMX(engine.bossAnchor.x), toMY(engine.bossAnchor.y), 3.2).fill({ color: 0xef4444, alpha: 1 });
    }

    // Nearby living enemies
    for (let i = 0; i < engine.enemies.length; i++) {
      const e = engine.enemies[i];
      if (!e || e.hp <= 0) continue;
      const dx = e.x - p.x;
      const dy = e.y - p.y;
      const distSq = dx * dx + dy * dy;
      if (distSq > 1024) continue;
      if (terrainMaskEntry?.isCave && distSq > 256 && !mm.isExplored(zoneId, e.x, e.y, hw, hh)) continue;
      const mx = toMX(e.x);
      const my = toMY(e.y);
      if (e.isBoss || e.isSpecialPackLeader) {
        g.rect(mx - 2, my - 2, 4, 4).fill({ color: 0xef4444, alpha: 1 });
      } else if (e.isPackLeader || e.isElite) {
        g.rect(mx - 1.5, my - 1.5, 3, 3).fill({ color: 0xfbbf24, alpha: 1 });
      } else {
        g.rect(mx - 1, my - 1, 2, 2).fill({ color: 0xf87171, alpha: 1 });
      }
    }

    // High-tier drops
    for (let i = 0; i < engine.groundDrops.length; i++) {
      const d = engine.groundDrops[i];
      const rar = d?.item?.rarity;
      if (rar !== 'set' && rar !== 'mythic' && rar !== 'unique') continue;
      g.rect(toMX(d.x) - 1.5, toMY(d.y) - 1.5, 3, 3).fill({
        color: rar === 'mythic' ? 0xff5e3a : rar === 'unique' ? 0xff9f2e : 0x34d399,
        alpha: 1,
      });
    }

    // Player dot & crisp border
    g.circle(toMX(p.x), toMY(p.y), 2.8).fill({ color: 0xffffff, alpha: 1 });
    g.rect(0.5, 0.5, size - 1, size - 1).stroke({ color: 0x94a3b8, width: 1, alpha: 0.5 });

    // Footer text (cached badge per zone + pct!)
    const footerText = `${zone.name || 'Zone'} · ${pct}%`;
    const fBadge = this._getBadgeTex(
      `mm_footer|${footerText}`,
      (ctx, w, h) => {
        ctx.font = '600 9px monospace';
        ctx.fillStyle = 'rgba(226, 232, 240, 0.85)';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'bottom';
        ctx.fillText(footerText, 5, h - 4);
        ctx.textAlign = 'right';
        ctx.fillStyle = 'rgba(148, 163, 184, 0.75)';
        ctx.fillText('[M]', w - 5, h - 4);
      },
      size,
      16
    );
    if (this.minimapFooterSprite.texture !== fBadge.texture) {
      this.minimapFooterSprite.texture = fBadge.texture;
    }
    this.minimapFooterSprite.position.set(0, size - 16);
  }
}
