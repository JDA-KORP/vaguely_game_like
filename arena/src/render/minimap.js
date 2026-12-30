/**
 * Compact D2/PoE-Style Fog-of-War Minimap Renderer.
 * Tracks explored cells per zoneId in a lightweight 48x48 Uint8Array (~2.3 KB/zone).
 */

const GRID_RES = 48;

export class MinimapRenderer {
  constructor() {
    this._exploredByZone = new Map();
    this._exploredCountByZone = new Map();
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

  resetZone(zoneId) {
    if (!zoneId) return;
    this._exploredByZone.delete(zoneId);
    this._exploredCountByZone.delete(zoneId);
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
    }
  }

  isExplored(zoneId, wx, wy, halfW = 76, halfH = 76) {
    const grid = this._exploredByZone.get(zoneId);
    if (!grid) return false;
    const gx = Math.max(0, Math.min(GRID_RES - 1, Math.floor(((wx + halfW) / (halfW * 2)) * GRID_RES)));
    const gy = Math.max(0, Math.min(GRID_RES - 1, Math.floor(((wy + halfH) / (halfH * 2)) * GRID_RES)));
    return grid[gy * GRID_RES + gx] === 1;
  }

  render(ctx, engine) {
    const zone = engine.currentZone;
    const p = engine.player;
    if (!zone || !p) return;

    const cw = engine.canvas.width;
    const size = 148;
    const pad = 12;
    const x0 = cw - size - pad;
    const y0 = 12;
    const hw = Math.max(10, zone.halfW || 76);
    const hh = Math.max(10, zone.halfH || 76);
    const zoneId = engine.currentZoneId || zone.id || 'zone';
    const grid = this._getGrid(zoneId);

    const toMiniX = (wx) => x0 + ((wx + hw) / (hw * 2)) * size;
    const toMiniY = (wy) => y0 + ((wy + hh) / (hh * 2)) * size;

    ctx.save();
    // Panel background (unexplored fog)
    ctx.fillStyle = 'rgba(8, 12, 20, 0.84)';
    ctx.fillRect(x0, y0, size, size);

    // Explored fog-of-war cells
    const cellPx = size / GRID_RES;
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
    ctx.fillStyle = biomeTint;
    for (let gy = 0; gy < GRID_RES; gy++) {
      const rowOff = gy * GRID_RES;
      const py = y0 + gy * cellPx;
      for (let gx = 0; gx < GRID_RES; gx++) {
        if (!grid[rowOff + gx]) continue;
        ctx.fillRect(x0 + gx * cellPx, py, cellPx + 0.4, cellPx + 0.4);
      }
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

    // Nearby living enemies (within 32m of player)
    const enemies = engine.enemies || [];
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (!e || e.hp <= 0) continue;
      const dx = e.x - p.x;
      const dy = e.y - p.y;
      if (dx * dx + dy * dy > 1024) continue;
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

    // High-tier floor drops (Set / Mythic)
    const drops = engine.groundDrops || [];
    for (let i = 0; i < drops.length; i++) {
      const d = drops[i];
      const rar = d?.item?.rarity;
      if (rar !== 'set' && rar !== 'mythic') continue;
      const dx = toMiniX(d.x);
      const dy = toMiniY(d.y);
      ctx.fillStyle = rar === 'mythic' ? '#ff5e3a' : '#34d399';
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

    const pct = Math.min(100, Math.round(((this._exploredCountByZone.get(zoneId) || 0) / (GRID_RES * GRID_RES)) * 100));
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
