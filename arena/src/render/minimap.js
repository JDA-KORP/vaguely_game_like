/**
 * Compact D2/PoE-Style Fog-of-War Minimap Renderer.
 * Tracks explored cells per zoneId in a lightweight 48x48 Uint8Array (~2.3 KB/zone).
 */

import { sampleCaveSignedDist } from '../core/caveLayout.js';
import { sampleTerrainSignedDist } from '../core/worldTerrainLayout.js';

const GRID_RES = 48;

const TERRAIN_MINIMAP_PALETTE = {
  hub: { floor: 'rgba(210, 194, 162, 0.44)', wall: 'rgba(240, 228, 202, 0.68)' },
  meadow: { floor: 'rgba(98, 158, 86, 0.44)', wall: 'rgba(176, 214, 154, 0.64)' },
  wilds: { floor: 'rgba(66, 126, 92, 0.44)', wall: 'rgba(132, 192, 158, 0.64)' },
  ruins: { floor: 'rgba(148, 136, 118, 0.44)', wall: 'rgba(212, 198, 174, 0.65)' },
  cavern: { floor: 'rgba(92, 128, 176, 0.44)', wall: 'rgba(164, 206, 245, 0.66)' },
  mire: { floor: 'rgba(84, 138, 88, 0.44)', wall: 'rgba(163, 230, 53, 0.62)' },
  hell: { floor: 'rgba(176, 72, 48, 0.46)', wall: 'rgba(251, 146, 60, 0.72)' },
};

export class MinimapRenderer {
  constructor() {
    this._exploredByZone = new Map();
    this._exploredCountByZone = new Map();
    this._exploredVersionByZone = new Map();
    this._terrainMaskByZone = new Map();
    this._terrainLayerCache = null;
  }

  _getGrid(zoneId) {
    let grid = this._exploredByZone.get(zoneId);
    if (!grid) {
      grid = new Uint8Array(GRID_RES * GRID_RES);
      this._exploredByZone.set(zoneId, grid);
      this._exploredCountByZone.set(zoneId, 0);
    }
    return grid;
  }

  _getTerrainMask(zoneId, zone) {
    const cave = zone && zone.caveLayout;
    const terrain = !cave && zone && zone.terrainLayout;
    if (!cave && !terrain) return null;

    const layout = cave || terrain;
    const isCave = Boolean(cave);
    const hw = Math.max(10, zone.halfW || layout.halfW || 48);
    const hh = Math.max(10, zone.halfH || layout.halfH || 48);
    const kindTag = isCave ? 'cave' : `terr:${layout.archetype || ''}`;
    const key = `${zoneId}:${kindTag}:${zone.seed || layout.seed || 0}:${hw}x${hh}`;
    const cached = this._terrainMaskByZone.get(zoneId);
    if (cached && cached.key === key) return cached;

    const mask = new Uint8Array(GRID_RES * GRID_RES);
    const cellW = (hw * 2) / GRID_RES;
    const cellH = (hh * 2) / GRID_RES;
    // Rim thickness ~ 1.15 minimap cells so outlines look crisp at every map scale
    const floorTol = isCave ? 0.15 : 0.35;
    const rimDist = isCave ? 2.65 : Math.max(3.6, Math.max(cellW, cellH) * 1.15);
    let walkableCount = 0;

    for (let gy = 0; gy < GRID_RES; gy++) {
      const wy = -hh + (gy + 0.5) * cellH;
      const rowOff = gy * GRID_RES;
      for (let gx = 0; gx < GRID_RES; gx++) {
        const wx = -hw + (gx + 0.5) * cellW;
        const sd = isCave
          ? sampleCaveSignedDist(cave, wx, wy)
          : sampleTerrainSignedDist(terrain, wx, wy);
        if (sd <= floorTol) {
          mask[rowOff + gx] = 2; // Walkable landmass / cave floor
          walkableCount++;
        } else if (sd <= rimDist) {
          mask[rowOff + gx] = 1; // Cliff / wall / shoreline rim
        } else {
          mask[rowOff + gx] = 0; // Impassable rock / chasm / lava / bog
        }
      }
    }

    const entry = { key, isCave, mask, walkableCount: Math.max(1, walkableCount) };
    this._terrainMaskByZone.set(zoneId, entry);
    return entry;
  }

  resetZone(zoneId) {
    if (!zoneId) return;
    this._exploredByZone.delete(zoneId);
    this._exploredCountByZone.delete(zoneId);
    this._exploredVersionByZone.delete(zoneId);
    this._terrainMaskByZone.delete(zoneId);
    if (this._terrainLayerCache?.zoneId === zoneId) {
      this._terrainLayerCache = null;
    }
  }

  reveal(zoneId, wx, wy, halfW = 76, halfH = 76, revealRadius = 24) {
    if (!zoneId || !Number.isFinite(wx) || !Number.isFinite(wy)) return;
    const grid = this._getGrid(zoneId);
    const hw = Math.max(10, halfW);
    const hh = Math.max(10, halfH);
    const cellW = (hw * 2) / GRID_RES;
    const cellH = (hh * 2) / GRID_RES;
    const rCellsX = Math.ceil(revealRadius / cellW);
    const rCellsY = Math.ceil(revealRadius / cellH);
    const cx = Math.floor(((wx + hw) / (hw * 2)) * GRID_RES);
    const cy = Math.floor(((wy + hh) / (hh * 2)) * GRID_RES);
    const rSq = revealRadius * revealRadius;

    let added = 0;
    const minX = Math.max(0, cx - rCellsX);
    const maxX = Math.min(GRID_RES - 1, cx + rCellsX);
    const minY = Math.max(0, cy - rCellsY);
    const maxY = Math.min(GRID_RES - 1, cy + rCellsY);

    for (let gy = minY; gy <= maxY; gy++) {
      const cellWorldY = -hh + (gy + 0.5) * cellH;
      const dy = cellWorldY - wy;
      const dySq = dy * dy;
      const rowOff = gy * GRID_RES;
      for (let gx = minX; gx <= maxX; gx++) {
        const idx = rowOff + gx;
        if (grid[idx]) continue;
        const cellWorldX = -hw + (gx + 0.5) * cellW;
        const dx = cellWorldX - wx;
        if (dx * dx + dySq <= rSq) {
          grid[idx] = 1;
          added++;
        }
      }
    }
    if (added > 0) {
      this._exploredCountByZone.set(zoneId, (this._exploredCountByZone.get(zoneId) || 0) + added);
      this._exploredVersionByZone.set(zoneId, (this._exploredVersionByZone.get(zoneId) || 0) + 1);
    }
  }

  isExplored(zoneId, wx, wy, halfW = 76, halfH = 76) {
    const grid = this._exploredByZone.get(zoneId);
    if (!grid) return false;
    const gx = Math.max(0, Math.min(GRID_RES - 1, Math.floor(((wx + halfW) / (halfW * 2)) * GRID_RES)));
    const gy = Math.max(0, Math.min(GRID_RES - 1, Math.floor(((wy + halfH) / (halfH * 2)) * GRID_RES)));
    return grid[gy * GRID_RES + gx] === 1;
  }

  ensureTerrainLayer(engine, size = 148) {
    const zone = engine.currentZone;
    if (!zone) return null;
    const hw = Math.max(10, zone.halfW || 76);
    const hh = Math.max(10, zone.halfH || 76);
    const zoneId = engine.currentZoneId || zone.id || 'zone';
    const grid = this._getGrid(zoneId);
    const terrainMaskEntry = this._getTerrainMask(zoneId, zone);
    const exploredVersion = this._exploredVersionByZone.get(zoneId) || 0;

    const rawTheme =
      zone.caveTheme ||
      zone.terrainTheme ||
      (zone.mood === 'endless' ? zone.primaryMood : zone.mood) ||
      'meadow';
    const themeKey = rawTheme === 'caverns' ? 'cavern' : rawTheme;
    const layerKey = `${zoneId}|${terrainMaskEntry?.key || zone.mood || 'meadow'}|${themeKey}|${size}`;

    let dirty = false;
    if (
      !this._terrainLayerCache ||
      this._terrainLayerCache.layerKey !== layerKey ||
      this._terrainLayerCache.version !== exploredVersion
    ) {
      dirty = true;
      let offCanvas = this._terrainLayerCache?.canvas;
      if (!offCanvas && typeof document !== 'undefined') {
        offCanvas = document.createElement('canvas');
        offCanvas.width = size;
        offCanvas.height = size;
      }
      let exploredWalkableCount = 0;
      if (offCanvas) {
        const octx = offCanvas.getContext('2d');
        octx.clearRect(0, 0, size, size);
        octx.fillStyle = terrainMaskEntry?.isCave ? 'rgba(5, 7, 12, 0.9)' : 'rgba(7, 10, 18, 0.88)';
        octx.fillRect(0, 0, size, size);

        const cellPx = size / GRID_RES;
        if (terrainMaskEntry) {
          const mask = terrainMaskEntry.mask;
          const tPal = TERRAIN_MINIMAP_PALETTE[themeKey] || TERRAIN_MINIMAP_PALETTE.meadow;

          octx.fillStyle = tPal.floor;
          for (let gy = 0; gy < GRID_RES; gy++) {
            const rowOff = gy * GRID_RES;
            const py = gy * cellPx;
            for (let gx = 0; gx < GRID_RES; gx++) {
              const idx = rowOff + gx;
              if (!grid[idx] || mask[idx] !== 2) continue;
              exploredWalkableCount++;
              octx.fillRect(gx * cellPx, py, cellPx + 0.45, cellPx + 0.45);
            }
          }

          octx.fillStyle = tPal.wall;
          for (let gy = 0; gy < GRID_RES; gy++) {
            const rowOff = gy * GRID_RES;
            const py = gy * cellPx;
            for (let gx = 0; gx < GRID_RES; gx++) {
              const idx = rowOff + gx;
              if (!grid[idx] || mask[idx] !== 1) continue;
              octx.fillRect(gx * cellPx, py, cellPx + 0.35, cellPx + 0.35);
            }
          }
        } else {
          const biomeTint =
            zone.mood === 'hell'
              ? 'rgba(180, 65, 45, 0.34)'
              : zone.mood === 'mire'
                ? 'rgba(65, 130, 85, 0.34)'
                : zone.mood === 'cavern'
                  ? 'rgba(95, 110, 145, 0.34)'
                  : zone.mood === 'ruins'
                    ? 'rgba(150, 135, 105, 0.34)'
                    : 'rgba(72, 138, 92, 0.34)';
          octx.fillStyle = biomeTint;
          for (let gy = 0; gy < GRID_RES; gy++) {
            const rowOff = gy * GRID_RES;
            const py = gy * cellPx;
            for (let gx = 0; gx < GRID_RES; gx++) {
              if (!grid[rowOff + gx]) continue;
              octx.fillRect(gx * cellPx, py, cellPx + 0.4, cellPx + 0.4);
            }
          }
        }
      }
      this._terrainLayerCache = {
        zoneId,
        layerKey,
        version: exploredVersion,
        exploredWalkable: exploredWalkableCount,
        canvas: offCanvas,
      };
    }

    const exploredWalkable = this._terrainLayerCache.exploredWalkable;
    const pct = terrainMaskEntry
      ? Math.min(100, Math.round((exploredWalkable / terrainMaskEntry.walkableCount) * 100))
      : Math.min(100, Math.round(((this._exploredCountByZone.get(zoneId) || 0) / (GRID_RES * GRID_RES)) * 100));

    return {
      canvas: this._terrainLayerCache.canvas,
      layerKey,
      version: exploredVersion,
      dirty,
      zoneId,
      hw,
      hh,
      terrainMaskEntry,
      pct,
    };
  }

  render(ctx, engine) {
    const zone = engine.currentZone;
    const p = engine.player;
    if (!zone || !p) return;

    const cw = engine.getViewWidth ? engine.getViewWidth() : engine.canvas.width;
    const size = 148;
    const pad = 12;
    const x0 = cw - size - pad;
    const y0 = 12;
    const layer = this.ensureTerrainLayer(engine, size);
    if (!layer) return;
    const { hw, hh, zoneId, terrainMaskEntry } = layer;

    const toMiniX = (wx) => x0 + ((wx + hw) / (hw * 2)) * size;
    const toMiniY = (wy) => y0 + ((wy + hh) / (hh * 2)) * size;

    ctx.save();
    const exploredWalkable = this._terrainLayerCache.exploredWalkable;
    if (this._terrainLayerCache.canvas) {
      ctx.drawImage(this._terrainLayerCache.canvas, x0, y0);
    }

    // Safe Zone / Camp (always visible)
    const sz = zone.safeZone || zone.entryCamp;
    if (sz && Number.isFinite(sz.x) && Number.isFinite(sz.y)) {
      ctx.fillStyle = 'rgba(56, 189, 248, 0.25)';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(toMiniX(sz.x), toMiniY(sz.y), Math.max(3, ((sz.radius || 7) / (hw * 2)) * size), 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Edge Portals / Exits (visible once explored)
    const exits = zone.edgeExits || [];
    for (let i = 0; i < exits.length; i++) {
      const ex = exits[i];
      if (!ex || !this.isExplored(zoneId, ex.x, ex.y, hw, hh)) continue;
      const mx = toMiniX(ex.x);
      const my = toMiniY(ex.y);
      ctx.fillStyle = '#f5c542';
      ctx.fillRect(mx - 2.5, my - 2.5, 5, 5);
    }

    // Monster Dens (visible once explored)
    const dens = zone.dens || [];
    for (let i = 0; i < dens.length; i++) {
      const d = dens[i];
      if (!d || !this.isExplored(zoneId, d.x, d.y, hw, hh)) continue;
      const mx = toMiniX(d.x);
      const my = toMiniY(d.y);
      ctx.fillStyle = d.isSecretPigDen ? '#e879f9' : '#f59e0b';
      ctx.fillRect(mx - 2, my - 2, 4, 4);
    }

    // Boss Altar (visible once explored)
    if (engine.bossAnchor && this.isExplored(zoneId, engine.bossAnchor.x, engine.bossAnchor.y, hw, hh)) {
      const bx = toMiniX(engine.bossAnchor.x);
      const by = toMiniY(engine.bossAnchor.y);
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(bx, by, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Nearby living enemies (within 32m of player; in caves require explored tile or close range)
    const enemies = engine.enemies || [];
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (!e || e.hp <= 0) continue;
      const dx = e.x - p.x;
      const dy = e.y - p.y;
      const distSq = dx * dx + dy * dy;
      if (distSq > 1024) continue;
      if (terrainMaskEntry?.isCave && distSq > 256 && !this.isExplored(zoneId, e.x, e.y, hw, hh)) continue;
      const ex = toMiniX(e.x);
      const ey = toMiniY(e.y);
      if (e.isBoss || e.isSpecialPackLeader) {
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(ex - 2, ey - 2, 4, 4);
      } else if (e.isPackLeader || e.isElite) {
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(ex - 1.5, ey - 1.5, 3, 3);
      } else {
        ctx.fillStyle = '#f87171';
        ctx.fillRect(ex - 1, ey - 1, 2, 2);
      }
    }

    // High-tier floor drops (Unique / Set / Mythic)
    const drops = engine.groundDrops || [];
    for (let i = 0; i < drops.length; i++) {
      const d = drops[i];
      const rar = d?.item?.rarity;
      if (rar !== 'set' && rar !== 'mythic' && rar !== 'unique') continue;
      const dx = toMiniX(d.x);
      const dy = toMiniY(d.y);
      ctx.fillStyle = rar === 'mythic' ? '#ff5e3a' : rar === 'unique' ? '#ff9f2e' : '#34d399';
      ctx.fillRect(dx - 1.5, dy - 1.5, 3, 3);
    }

    // Player dot
    const px = toMiniX(p.x);
    const py = toMiniY(p.y);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(px, py, 2.8, 0, Math.PI * 2);
    ctx.fill();

    // Border & Footer label
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.5)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x0 + 0.5, y0 + 0.5, size - 1, size - 1);

    const pct = terrainMaskEntry
      ? Math.min(100, Math.round((exploredWalkable / terrainMaskEntry.walkableCount) * 100))
      : Math.min(100, Math.round(((this._exploredCountByZone.get(zoneId) || 0) / (GRID_RES * GRID_RES)) * 100));
    ctx.font = '600 9px monospace';
    ctx.fillStyle = 'rgba(226, 232, 240, 0.85)';
    ctx.textAlign = 'left';
    ctx.fillText(`${zone.name || 'Zone'} · ${pct}%`, x0 + 5, y0 + size - 5);
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(148, 163, 184, 0.75)';
    ctx.fillText('[M]', x0 + size - 5, y0 + size - 5);

    ctx.restore();
  }
}
