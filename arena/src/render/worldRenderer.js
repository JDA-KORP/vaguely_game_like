/**
 * World, Actor, Ground Zone & VFX Canvas 2D Renderer — extracted from ArenaEngine.
 * Mixed onto ArenaEngine.prototype.
 */

import { getTintedSprite, computeHeroPose, drawHeroArticulated, drawCompanionArticulated } from '../sprites.js';
import { drawCompositeEnemy, getEnemyHitRadius, getEnemyScreenHitbox, getEnemyWorldHeightM } from './enemies.js';
import { drawCompositeNpc } from './npcs.js';
import { drawFloorLootDrop } from './items.js';
import { getVfxSprite } from '../vfxSprites.js';
import { drawPixelProp, drawEdgePortalVisual } from '../terrainArt.js';
import { getObstacleScreenBounds, getPlayerScreenBodyRect, isPlayerOccludedByObstacle, isStructureKind, updateObstacleOcclusionAlpha } from './structures.js';
import { TILE_W, TILE_H, HERO_RENDER_PX_SCALED, RENDER_SCALE } from './renderScale.js';
import { renderProjectiles, renderParticlesAndFloatText } from './projectiles.js';

export const worldRendererMethods = {
  _renderGroundZones(ctx) {
    // Belted Pig corrupt/corrupt2 ground pentagram AoE buff rings
    for (const e of this.enemies) {
      if (!e || e.hp <= 0 || !e.pigPentagramAura) continue;
      if (!this._isInViewport(e.x, e.y, 260, 220)) continue;
      const sc = this.worldToScreen(e.x, e.y);
      const rWorld = e.pigAuraRadius || 6.0;
      const rx = rWorld * 22;
      const ry = rx * 0.5;
      const pulse = 0.78 + Math.sin(this.time * 4.2 + e.x) * 0.16;
      const strokeCol = (e.pigPhase || 0) >= 3 ? '#ef4444' : '#c084fc';
      const fillCol = (e.pigPhase || 0) >= 3 ? 'rgba(239, 68, 68, 0.10)' : 'rgba(192, 132, 252, 0.10)';
      ctx.save();
      ctx.translate(sc.x, sc.y);
      ctx.scale(1, ry / Math.max(1, rx));
      ctx.globalAlpha = pulse;
      ctx.fillStyle = fillCol;
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = strokeCol;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, 0, rx * 0.88, 0, Math.PI * 2);
      ctx.stroke();
      // 5-pointed pentagram star inscribed in inner ring
      const starR = rx * 0.86;
      const rot = this.time * 0.25;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      for (let i = 0; i <= 5; i++) {
        const idx = (i * 2) % 5;
        const ang = rot - Math.PI / 2 + (idx / 5) * Math.PI * 2;
        const px = Math.cos(ang) * starR;
        const py = Math.sin(ang) * starR;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
      ctx.restore();
    }

    // Earthshatter squiggly/scraggly branching ground cracks
    for (const w of this.groundWedges) {
      const alpha = Math.max(0, Math.min(1, (w.life / w.maxLife) * 1.4));
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.globalAlpha = alpha;

      for (const fis of w.fissures || []) {
        const pts = fis.pts.map((pt) => this.worldToScreen(pt.x, pt.y));
        if (pts.length < 2) continue;

        // 1. Dark fissure core
        ctx.strokeStyle = '#090b10';
        ctx.lineWidth = fis.isSub ? 2.5 : 4.5;
        ctx.lineCap = 'square';
        ctx.lineJoin = 'miter';
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length; i++) {
          ctx.lineTo(pts[i].x, pts[i].y);
        }
        ctx.stroke();

        // 2. Warm/bright fracture rim highlight
        ctx.strokeStyle = fis.isSub ? '#d97706' : '#f59e0b';
        ctx.lineWidth = fis.isSub ? 1 : 2;
        ctx.beginPath();
        ctx.moveTo(pts[0].x + 1, pts[0].y - 1);
        for (let i = 1; i < pts.length; i++) {
          ctx.lineTo(pts[i].x + 1, pts[i].y - 1);
        }
        ctx.stroke();

        // 3. Crisp inner spark core on main cracks
        if (!fis.isSub) {
          ctx.strokeStyle = '#fef08a';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(pts[0].x, pts[0].y);
          for (let i = 1; i < Math.min(4, pts.length); i++) {
            ctx.lineTo(pts[i].x, pts[i].y);
          }
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    for (const z of this.groundZones) {
      const sc = this.worldToScreen(z.x, z.y);
      const lifeFrac = Math.max(0, Math.min(1, z.duration / z.maxDuration));
      const age = z.maxDuration - z.duration;
      const seed = (z.x * 13.7 + z.y * 7.3) || 1;

      if (z.zoneType === 'trap') {
        // Armed trigger radius + subtle steel glint shimmer + open/snapped Bear Trap sprite
        const rx = z.radius * (TILE_W * 0.5);
        const ry = z.radius * (TILE_H * 0.5);
        if (!z.snappedTimer) {
          const pulse = 0.65 + Math.sin(this.time * 5.5 + seed) * 0.25;
          this._drawDashedIsoRing(ctx, sc.x, sc.y, z.radius, `rgba(249, 115, 22, ${(0.52 * pulse).toFixed(3)})`);
          ctx.save();
          ctx.fillStyle = `rgba(249, 115, 22, ${(0.08 * pulse).toFixed(3)})`;
          ctx.beginPath();
          ctx.ellipse(sc.x, sc.y, rx * 0.52, ry * 0.52, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else {
          ctx.save();
          ctx.strokeStyle = 'rgba(244, 63, 94, 0.72)';
          ctx.lineWidth = 2.0;
          ctx.beginPath();
          ctx.ellipse(sc.x, sc.y, rx * 0.68, ry * 0.68, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
        const trapSpr = getVfxSprite(z.snappedTimer > 0 ? 'trap_closed' : 'trap_open');
        ctx.save();
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(trapSpr, sc.x - 19, sc.y - 19, 38, 38);
        ctx.restore();
      } else if (z.zoneType === 'barrage') {
        const rx = z.radius * (TILE_W * 0.5);
        const ry = z.radius * (TILE_H * 0.5);
        const pulse = 0.85 + Math.sin(this.time * 9) * 0.14;
        const fade = Math.min(1, lifeFrac * 1.6);
        ctx.save();
        ctx.fillStyle = `rgba(34, 197, 94, ${(0.11 * fade * pulse).toFixed(3)})`;
        ctx.beginPath();
        ctx.ellipse(sc.x, sc.y, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        this._drawDashedIsoRing(ctx, sc.x, sc.y, z.radius, 'rgba(74, 222, 128, 0.78)');
        ctx.save();
        ctx.globalAlpha = fade * pulse;
        ctx.strokeStyle = '#86efac';
        ctx.lineWidth = 1.8;
        // Inner pulsing hunter reticle + 4 cardinal sight ticks
        ctx.beginPath();
        ctx.ellipse(sc.x, sc.y, rx * 0.42, ry * 0.42, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(sc.x - 18, sc.y);
        ctx.lineTo(sc.x - 6, sc.y);
        ctx.moveTo(sc.x + 6, sc.y);
        ctx.lineTo(sc.x + 18, sc.y);
        ctx.moveTo(sc.x, sc.y - 9);
        ctx.lineTo(sc.x, sc.y - 3);
        ctx.moveTo(sc.x, sc.y + 3);
        ctx.lineTo(sc.x, sc.y + 9);
        ctx.stroke();
        for (let k = 0; k < 4; k++) {
          const a = this.time * 2.2 + (k / 4) * Math.PI * 2;
          const bx = sc.x + Math.cos(a) * rx * 0.85;
          const by = sc.y + Math.sin(a) * ry * 0.85;
          ctx.fillStyle = k % 2 === 0 ? '#fde047' : '#86efac';
          ctx.fillRect(Math.round(bx) - 2, Math.round(by) - 2, 4, 4);
        }
        ctx.restore();
      } else if (z.zoneType === 'snare') {
        // Crippling Snare: tangled thorny briar vines, barbed snare wires & iron anchor pegs
        const rx = z.radius * (TILE_W * 0.5);
        const ry = z.radius * (TILE_H * 0.5);
        const fade = Math.min(1, lifeFrac * 2.2);
        ctx.save();
        ctx.globalAlpha = 0.88 * fade;
        // Deep moss-teal briar bed wash
        ctx.fillStyle = 'rgba(20, 83, 45, 0.24)';
        ctx.beginPath();
        ctx.ellipse(sc.x, sc.y, rx * 0.92, ry * 0.92, 0, 0, Math.PI * 2);
        ctx.fill();
        // Subtle dashed snare perimeter
        this._drawDashedIsoRing(ctx, sc.x, sc.y, z.radius, 'rgba(45, 212, 191, 0.65)');
        // Crisscrossing barbed snare wires + briar vines across the zone
        const pegCount = 6;
        const pegs = [];
        for (let k = 0; k < pegCount; k++) {
          const a = (k / pegCount) * Math.PI * 2 + 0.35;
          pegs.push({
            x: sc.x + Math.cos(a) * rx * 0.86,
            y: sc.y + Math.sin(a) * ry * 0.86,
          });
        }
        // Dark thorny briar under-vines
        ctx.strokeStyle = '#14532d';
        ctx.lineWidth = 2.8;
        for (let k = 0; k < pegCount; k++) {
          const p0 = pegs[k];
          const p1 = pegs[(k + 2) % pegCount];
          const midX = (p0.x + p1.x) * 0.5 + Math.sin(seed + k * 2.1) * 6;
          const midY = (p0.y + p1.y) * 0.5 + Math.cos(seed + k * 1.7) * 3;
          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.quadraticCurveTo(midX, midY, p1.x, p1.y);
          ctx.stroke();
        }
        // Teal-glinting barbed wire highlight + thorns
        ctx.strokeStyle = '#2dd4bf';
        ctx.lineWidth = 1.4;
        for (let k = 0; k < pegCount; k++) {
          const p0 = pegs[k];
          const p1 = pegs[(k + 3) % pegCount];
          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(p1.x, p1.y);
          ctx.stroke();
          // Tiny thorn barbs along wire
          for (let b = 1; b <= 2; b++) {
            const bx = p0.x + (p1.x - p0.x) * (b / 3);
            const by = p0.y + (p1.y - p0.y) * (b / 3);
            ctx.fillStyle = b % 2 === 0 ? '#5eead4' : '#4ade80';
            ctx.fillRect(Math.round(bx) - 1, Math.round(by) - 2, 3, 4);
          }
        }
        // Spiked iron anchor pegs around perimeter
        for (const peg of pegs) {
          ctx.fillStyle = '#334155';
          ctx.fillRect(Math.round(peg.x) - 2, Math.round(peg.y) - 4, 4, 6);
          ctx.fillStyle = '#94a3b8';
          ctx.fillRect(Math.round(peg.x) - 1, Math.round(peg.y) - 5, 2, 2);
        }
        // Rising mint-teal briar spore glints inside snare
        for (let k = 0; k < 5; k++) {
          const phase = (this.time * 1.7 + k * 0.41 + seed) % 1;
          const a = seed + k * 1.9;
          const sx = sc.x + Math.cos(a) * rx * 0.55;
          const sy = sc.y + Math.sin(a) * ry * 0.55 - phase * 11;
          ctx.globalAlpha = (1 - phase) * 0.78 * fade;
          ctx.fillStyle = k % 2 === 0 ? '#5eead4' : '#86efac';
          ctx.fillRect(Math.round(sx) - 1, Math.round(sy) - 1, 3, 3);
        }
        ctx.restore();
      } else if (z.zoneType === 'rupture') {
        // Spiritual Rupture: elaborate multi-layered occult sigil + embedded void rune star + converging streaks
        const rx = z.radius * (TILE_W * 0.5);
        const ry = z.radius * (TILE_H * 0.5);
        const charge = Math.max(0.08, lifeFrac);
        const rot = this.time * 2.8;
        ctx.save();
        ctx.imageSmoothingEnabled = false;

        // Pulsing violet void floor wash
        ctx.fillStyle = `rgba(168, 85, 247, ${(0.12 + (1 - charge) * 0.14).toFixed(3)})`;
        ctx.beginPath();
        ctx.ellipse(sc.x, sc.y, rx * 0.96, ry * 0.96, 0, 0, Math.PI * 2);
        ctx.fill();

        // Embedded isometric Rupture Void Sigil sprite contracting toward detonation
        const rupSpr = getVfxSprite('rupture_void_sigil');
        if (rupSpr) {
          ctx.save();
          ctx.globalAlpha = 0.78;
          const scaleFactor = 0.72 + charge * 0.76;
          const rw = Math.round(rx * scaleFactor);
          const rh = Math.round(ry * scaleFactor);
          ctx.drawImage(rupSpr, Math.round(sc.x - rw / 2), Math.round(sc.y - rh / 2), rw, rh);
          ctx.restore();
        }

        // Outer void halo ring
        ctx.globalAlpha = 0.86;
        ctx.strokeStyle = '#a855f7';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.ellipse(sc.x, sc.y, rx, ry, 0, 0, Math.PI * 2);
        ctx.stroke();

        // Inner contracting sigil ring
        ctx.strokeStyle = '#f5d0fe';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.ellipse(sc.x, sc.y, rx * charge, ry * charge, 0, 0, Math.PI * 2);
        ctx.stroke();

        // Rotating 8-point arcane rune star + glyphs
        ctx.strokeStyle = '#e879f9';
        ctx.lineWidth = 1.6;
        for (let k = 0; k < 4; k++) {
          const a0 = rot + (k / 4) * Math.PI;
          const a1 = a0 + Math.PI;
          ctx.beginPath();
          ctx.moveTo(sc.x + Math.cos(a0) * rx * 0.9, sc.y + Math.sin(a0) * ry * 0.9);
          ctx.lineTo(sc.x + Math.cos(a1) * rx * 0.9, sc.y + Math.sin(a1) * ry * 0.9);
          ctx.stroke();
        }
        // Converging void energy streaks + spirit embers
        for (let k = 0; k < 8; k++) {
          const a = -rot * 1.45 + (k / 8) * Math.PI * 2;
          const sx = sc.x + Math.cos(a) * rx * (0.3 + charge * 0.68);
          const sy = sc.y + Math.sin(a) * ry * (0.3 + charge * 0.68);
          ctx.fillStyle = k % 2 === 0 ? '#ffffff' : '#e879f9';
          ctx.fillRect(Math.round(sx) - 2, Math.round(sy) - 2, 4, 4);
        }
        // Blazing implosion core diamond
        ctx.fillStyle = '#e879f9';
        ctx.fillRect(sc.x - 6, sc.y - 4, 12, 8);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(sc.x - 3, sc.y - 2, 6, 4);
        ctx.restore();
      } else if (z.zoneType === 'tempest') {
        // Tempest Surge: crackling electric storm rune circle + embedded storm sigil + orbiting arc nodes
        const rx = z.radius * (TILE_W * 0.5);
        const ry = z.radius * (TILE_H * 0.5);
        const fade = Math.min(1, lifeFrac * 2.5);
        const rot = this.time * 3.4;
        const pulse = 0.95 + Math.sin(this.time * 8.5 + seed) * 0.05;
        ctx.save();
        ctx.imageSmoothingEnabled = false;
        ctx.globalAlpha = 0.86 * fade;

        // Soft ozone-cyan floor charge wash
        ctx.fillStyle = 'rgba(56, 189, 248, 0.12)';
        ctx.beginPath();
        ctx.ellipse(sc.x, sc.y, rx * 0.94, ry * 0.94, 0, 0, Math.PI * 2);
        ctx.fill();

        // Embedded pulsing Storm Rune Sigil sprite
        const stormSpr = getVfxSprite('storm_rune_sigil');
        if (stormSpr) {
          ctx.save();
          ctx.globalAlpha = 0.68 * fade;
          const sw = Math.round(rx * 1.38 * pulse);
          const sh = Math.round(ry * 1.38 * pulse);
          ctx.drawImage(stormSpr, Math.round(sc.x - sw / 2), Math.round(sc.y - sh / 2), sw, sh);
          ctx.restore();
        }

        ctx.strokeStyle = '#0284c7';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.ellipse(sc.x, sc.y, rx, ry, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#7dd3fc';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.ellipse(sc.x, sc.y, rx * 0.74, ry * 0.74, 0, rot, rot + Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        // Crackling electric nodes + short perimeter arcs around storm rim
        for (let k = 0; k < 6; k++) {
          const a = rot * 0.85 + (k / 6) * Math.PI * 2;
          const sx = sc.x + Math.cos(a) * rx * 0.9;
          const sy = sc.y + Math.sin(a) * ry * 0.9;
          ctx.fillStyle = k % 2 === 0 ? '#ffffff' : '#38bdf8';
          ctx.fillRect(Math.round(sx) - 2, Math.round(sy) - 2, 4, 4);
        }
        ctx.restore();
      } else if (z.zoneType === 'consecrated') {
        // Consecrated Ground: stained-glass cathedral rose-window circle with ivory-gold halos & ascending grace motes
        const rx = z.radius * (TILE_W * 0.5);
        const ry = z.radius * (TILE_H * 0.5);
        const fade = Math.min(1, lifeFrac * 2.4);
        const rot = this.time * 0.95;
        const pulse = 0.96 + Math.sin(this.time * 5.2 + seed) * 0.04;
        ctx.save();
        ctx.imageSmoothingEnabled = false;
        ctx.globalAlpha = 0.88 * fade;

        // Soft luminous ivory-gold sanctum wash
        ctx.fillStyle = 'rgba(254, 240, 138, 0.12)';
        ctx.beginPath();
        ctx.ellipse(sc.x, sc.y, rx * 0.95, ry * 0.95, 0, 0, Math.PI * 2);
        ctx.fill();

        // Embedded isometric cathedral rose-window sigil sprite
        const roseSpr = getVfxSprite('consecrated_rose_sigil');
        if (roseSpr) {
          ctx.save();
          ctx.globalAlpha = 0.72 * fade;
          const rw = Math.round(rx * 1.44 * pulse);
          const rh = Math.round(ry * 1.44 * pulse);
          ctx.drawImage(roseSpr, Math.round(sc.x - rw / 2), Math.round(sc.y - rh / 2), rw, rh);
          ctx.restore();
        }

        // Outer golden cathedral halo + crisp ivory inner rim
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.ellipse(sc.x, sc.y, rx, ry, 0, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = '#fef9c3';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.ellipse(sc.x, sc.y, rx * 0.74, ry * 0.74, 0, 0, Math.PI * 2);
        ctx.stroke();

        // Rotating 4-point solar cross arms
        ctx.strokeStyle = 'rgba(254, 240, 138, 0.78)';
        ctx.lineWidth = 1.6;
        for (let k = 0; k < 2; k++) {
          const a0 = rot + (k * Math.PI) * 0.5;
          const a1 = a0 + Math.PI;
          ctx.beginPath();
          ctx.moveTo(sc.x + Math.cos(a0) * rx * 0.92, sc.y + Math.sin(a0) * ry * 0.92);
          ctx.lineTo(sc.x + Math.cos(a1) * rx * 0.92, sc.y + Math.sin(a1) * ry * 0.92);
          ctx.stroke();
        }
        // Cardinal pearl-sky & ivory rune stones along rim
        for (let k = 0; k < 8; k++) {
          const a = rot + (k / 8) * Math.PI * 2;
          const sx = sc.x + Math.cos(a) * rx * 0.87;
          const sy = sc.y + Math.sin(a) * ry * 0.87;
          ctx.fillStyle = k % 2 === 0 ? '#ffffff' : '#bae6fd';
          ctx.fillRect(Math.round(sx) - 2, Math.round(sy) - 2, 4, 4);
        }
        // Gentle ascending emerald-gold healing grace motes inside the sanctum
        for (let k = 0; k < 6; k++) {
          const ma = seed * 2.1 + (k / 6) * Math.PI * 2 + this.time * 0.45;
          const radF = 0.25 + ((k * 0.29) % 0.55);
          const mx = sc.x + Math.cos(ma) * rx * radF;
          const rise = ((this.time * 22 + k * 9) % 24);
          const my = sc.y + Math.sin(ma) * ry * radF - rise;
          ctx.globalAlpha = Math.max(0, (1 - rise / 24) * 0.85 * fade);
          ctx.fillStyle = k % 3 === 0 ? '#86efac' : k % 2 === 0 ? '#ffffff' : '#fef08a';
          ctx.fillRect(Math.round(mx) - 1, Math.round(my) - 1, 3, 3);
        }
        ctx.restore();
      } else if (z.zoneType === 'caltrops') {
        // Caltrop Mire: toxic emerald mist wash + glinting iron caltrops + rising acid vapor bubbles
        const rx = z.radius * (TILE_W * 0.5);
        const ry = z.radius * (TILE_H * 0.5);
        const fade = Math.min(1, lifeFrac * 2.4);
        ctx.save();
        ctx.imageSmoothingEnabled = false;
        ctx.globalAlpha = 0.90 * fade;
        // Faint venomous floor puddle wash
        ctx.fillStyle = 'rgba(34, 197, 94, 0.11)';
        ctx.beginPath();
        ctx.ellipse(sc.x, sc.y, rx * 0.94, ry * 0.94, 0, 0, Math.PI * 2);
        ctx.fill();
        this._drawDashedIsoRing(ctx, sc.x, sc.y, z.radius, 'rgba(74, 222, 128, 0.62)');
        for (let k = 0; k < 16; k++) {
          const ang = seed * 3.1 + k * 2.39996;
          const distFrac = 0.16 + ((k * 0.37) % 0.74);
          const cx = Math.round(sc.x + Math.cos(ang) * rx * distFrac);
          const cy = Math.round(sc.y + Math.sin(ang) * ry * distFrac);
          // Iron tetrahedron caltrop base + upturned poisoned spike
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(cx - 5, cy + 1, 10, 2);
          ctx.fillStyle = '#334155';
          ctx.fillRect(cx - 4, cy, 8, 2);
          ctx.fillStyle = '#cbd5e1';
          ctx.fillRect(cx - 3, cy - 1, 6, 2);
          ctx.fillRect(cx - 1, cy - 4, 2, 4);
          // Glowing toxic emerald venom tip
          ctx.fillStyle = (k + Math.floor(this.time * 5)) % 3 === 0 ? '#dcfce7' : '#4ade80';
          ctx.fillRect(cx - 1, cy - 5, 2, 2);
        }
        // Rising toxic emerald fumes above caltrops
        for (let k = 0; k < 6; k++) {
          const phase = (this.time * 0.85 + k * 0.18 + seed * 0.13) % 1;
          const ang = seed + k * 1.1;
          const bx = sc.x + Math.cos(ang) * rx * (0.25 + (k % 3) * 0.22);
          const by = sc.y + Math.sin(ang) * ry * (0.25 + (k % 3) * 0.22) - phase * 18;
          ctx.globalAlpha = Math.max(0, (1 - phase) * 0.72 * fade);
          ctx.fillStyle = k % 2 === 0 ? '#86efac' : '#4ade80';
          ctx.fillRect(Math.round(bx) - 1, Math.round(by) - 1, 3, 3);
        }
        ctx.restore();
      } else if (z.zoneType === 'wither') {
        // Wither Toll: crisp obsidian & spectral-teal necromantic rune circle with counter-rotating hexagram
        const rx = z.radius * (TILE_W * 0.5);
        const ry = z.radius * (TILE_H * 0.5);
        const fade = Math.min(1, lifeFrac * 2.4);
        const rot = this.time * 0.65 + seed;
        ctx.save();
        ctx.imageSmoothingEnabled = false;
        ctx.globalAlpha = 0.86 * fade;

        // Outer & inner etched spectral teal rune rings
        ctx.beginPath();
        ctx.ellipse(sc.x, sc.y, rx, ry, 0, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(13, 148, 136, 0.14)';
        ctx.fill();
        ctx.strokeStyle = '#2dd4bf';
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.beginPath();
        ctx.ellipse(sc.x, sc.y, rx * 0.72, ry * 0.72, 0, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(94, 234, 212, 0.65)';
        ctx.lineWidth = 1.4;
        ctx.stroke();

        // Twin interlocking triangles (necromantic hexagram)
        ctx.strokeStyle = 'rgba(45, 212, 191, 0.72)';
        ctx.lineWidth = 1.4;
        for (let tri = 0; tri < 2; tri++) {
          ctx.beginPath();
          for (let v = 0; v < 3; v++) {
            const a = rot * (tri === 0 ? 1 : -1) + (v / 3) * Math.PI * 2 + tri * (Math.PI / 3);
            const vx = sc.x + Math.cos(a) * rx * 0.84;
            const vy = sc.y + Math.sin(a) * ry * 0.84;
            if (v === 0) ctx.moveTo(vx, vy);
            else ctx.lineTo(vx, vy);
          }
          ctx.closePath();
          ctx.stroke();
        }

        // Six perimeter bone-teal rune nodes + rising soul wisps
        for (let k = 0; k < 6; k++) {
          const a = rot + (k / 6) * Math.PI * 2;
          const nx = sc.x + Math.cos(a) * rx * 0.88;
          const ny = sc.y + Math.sin(a) * ry * 0.88;
          ctx.fillStyle = k % 2 === 0 ? '#ccfbf1' : '#2dd4bf';
          ctx.fillRect(Math.round(nx) - 2, Math.round(ny) - 2, 4, 4);
          const rise = ((this.time * 1.1 + k * 0.17) % 1) * 16;
          ctx.fillStyle = 'rgba(94, 234, 212, 0.75)';
          ctx.fillRect(Math.round(nx) - 1, Math.round(ny - 4 - rise), 2, 4);
        }
        // Central pulsing necromantic skull seal embedded in the hexagram
        const sigil = getVfxSprite('death_brand_mark');
        const sigilPulse = 0.42 + Math.sin(this.time * 5.2 + seed) * 0.16;
        ctx.globalAlpha = sigilPulse * fade;
        ctx.drawImage(sigil, Math.round(sc.x - 14), Math.round(sc.y - 10), 28, 20);
        ctx.restore();
      } else if (z.zoneType === 'hallowed') {
        // Paladin Judgment Seal / Sanctuary Seal: crisp rotating solar octagon & counter-rotating diamonds
        const rx = z.radius * (TILE_W * 0.5);
        const ry = z.radius * (TILE_H * 0.5);
        const fade = Math.min(1, lifeFrac * 2.4);
        const rot = this.time * 0.55 + seed;
        ctx.save();
        ctx.imageSmoothingEnabled = false;
        ctx.globalAlpha = 0.88 * fade;

        ctx.beginPath();
        ctx.ellipse(sc.x, sc.y, rx, ry, 0, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(245, 158, 11, 0.13)';
        ctx.fill();
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Twin interlocking squares (8-point solar star seal)
        ctx.strokeStyle = 'rgba(254, 240, 138, 0.78)';
        ctx.lineWidth = 1.5;
        for (let sq = 0; sq < 2; sq++) {
          ctx.beginPath();
          for (let v = 0; v < 4; v++) {
            const a = rot * (sq === 0 ? 1 : -1) + (v / 4) * Math.PI * 2 + sq * (Math.PI / 4);
            const vx = sc.x + Math.cos(a) * rx * 0.86;
            const vy = sc.y + Math.sin(a) * ry * 0.86;
            if (v === 0) ctx.moveTo(vx, vy);
            else ctx.lineTo(vx, vy);
          }
          ctx.closePath();
          ctx.stroke();
        }

        // 8 perimeter golden rune studs + rising amber embers
        for (let k = 0; k < 8; k++) {
          const a = rot + (k / 8) * Math.PI * 2;
          const nx = sc.x + Math.cos(a) * rx * 0.88;
          const ny = sc.y + Math.sin(a) * ry * 0.88;
          ctx.fillStyle = k % 2 === 0 ? '#ffffff' : '#fde047';
          ctx.fillRect(Math.round(nx) - 2, Math.round(ny) - 2, 4, 4);
          if (k % 2 === 0) {
            const rise = ((this.time * 1.2 + k * 0.14) % 1) * 18;
            ctx.fillStyle = 'rgba(254, 240, 138, 0.82)';
            ctx.fillRect(Math.round(nx) - 1, Math.round(ny - 4 - rise), 2, 4);
          }
        }
        // Central pulsing golden-azure Solar Judgment emblem embedded in the seal
        const sigil = getVfxSprite('solar_judgment_sigil');
        const sigilPulse = 0.52 + Math.sin(this.time * 5.0 + seed) * 0.18;
        ctx.globalAlpha = sigilPulse * fade;
        ctx.drawImage(sigil, Math.round(sc.x - 16), Math.round(sc.y - 11), 32, 22);
        ctx.restore();
      } else {
        // Organic multi-layered pixel-art cloud/fog AoE (miasma, smoke)
        this._drawPixelCloudAoE(ctx, sc.x, sc.y, z.radius, z.zoneType, lifeFrac, age, seed);
        if (z.zoneType === 'miasma') {
          // Rising occult violet rune diamonds + subtle coven hex-ring shimmer inside Miasma mist
          const rx = z.radius * (TILE_W * 0.44);
          const ry = z.radius * (TILE_H * 0.44);
          const fade = Math.min(1, lifeFrac * 2.5);
          ctx.save();
          ctx.imageSmoothingEnabled = false;
          ctx.globalAlpha = 0.46 * fade;
          ctx.strokeStyle = '#e879f9';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.ellipse(sc.x, sc.y, rx * 0.72, ry * 0.72, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.globalAlpha = 0.82 * fade;
          for (let k = 0; k < 7; k++) {
            const phase = (this.time * 0.95 + k * 0.19 + seed * 0.1) % 1;
            const ang = seed + k * 1.15 + this.time * 0.25;
            const gx = sc.x + Math.cos(ang) * rx * (0.3 + (k % 3) * 0.24);
            const gy = sc.y + Math.sin(ang) * ry * (0.3 + (k % 3) * 0.24) - phase * 22;
            ctx.fillStyle = k % 3 === 0 ? '#ffffff' : k % 2 === 0 ? '#e879f9' : '#c084fc';
            ctx.fillRect(Math.round(gx) - 1, Math.round(gy) - 3, 2, 6);
            ctx.fillRect(Math.round(gx) - 3, Math.round(gy) - 1, 6, 2);
          }
          ctx.restore();
        } else if (z.zoneType === 'smoke') {
          // Swirling obsidian-violet shadow-veil shimmer & ninja smoke wisps inside Smoke Bomb
          const rx = z.radius * (TILE_W * 0.44);
          const ry = z.radius * (TILE_H * 0.44);
          const fade = Math.min(1, lifeFrac * 2.5);
          const rot = this.time * 1.4 + seed;
          ctx.save();
          ctx.imageSmoothingEnabled = false;
          ctx.globalAlpha = 0.48 * fade;
          ctx.strokeStyle = '#94a3b8';
          ctx.lineWidth = 1.6;
          ctx.setLineDash([6, 6]);
          ctx.beginPath();
          ctx.ellipse(sc.x, sc.y, rx * 0.80, ry * 0.80, 0, rot, rot + Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.globalAlpha = 0.78 * fade;
          for (let k = 0; k < 6; k++) {
            const phase = (this.time * 0.8 + k * 0.21 + seed * 0.1) % 1;
            const ang = seed + k * 1.05 - this.time * 0.35;
            const gx = sc.x + Math.cos(ang) * rx * (0.28 + (k % 3) * 0.24);
            const gy = sc.y + Math.sin(ang) * ry * (0.28 + (k % 3) * 0.24) - phase * 20;
            ctx.fillStyle = k % 3 === 0 ? '#f43f5e' : k % 2 === 0 ? '#c084fc' : '#cbd5e1';
            ctx.fillRect(Math.round(gx) - 2, Math.round(gy) - 1, 4, 2);
            ctx.fillRect(Math.round(gx) - 1, Math.round(gy) - 2, 2, 4);
          }
          ctx.restore();
        }
      }
    }
  },

  _drawDashedIsoRing(ctx, cx, cy, radius, strokeColor) {
    const rx = radius * (TILE_W * 0.5);
    const ry = radius * (TILE_H * 0.5);
    ctx.save();
    ctx.setLineDash([4, 6]);
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  },

  _drawPixelCloudAoE(ctx, cx, cy, radius, theme, lifeFrac, age, seed) {
    const palettes = {
      miasma: { outer: '#6d28d9', inner: '#a855f7', wisp: '#c084fc', ring: 'rgba(192, 132, 252, 0.42)' },
      smoke: { outer: '#334155', inner: '#475569', wisp: '#7e22ce', ring: 'rgba(148, 163, 184, 0.36)' },
      hallowed: { outer: '#d97706', inner: '#f59e0b', wisp: '#fef08a', ring: 'rgba(253, 224, 71, 0.45)' },
      wither: { outer: '#0f766e', inner: '#14b8a6', wisp: '#5eead4', ring: 'rgba(94, 234, 212, 0.42)' },
      snare: { outer: '#0f766e', inner: '#14b8a6', wisp: '#2dd4bf', ring: 'rgba(45, 212, 191, 0.45)' },
      noxious: { outer: '#3f6212', inner: '#65a30d', wisp: '#a3e635', ring: 'rgba(163, 230, 53, 0.40)' },
      poison: { outer: '#15803d', inner: '#22c55e', wisp: '#86efac', ring: 'rgba(134, 239, 172, 0.42)' },
      cryo: { outer: '#0e7490', inner: '#22d3ee', wisp: '#cffafe', ring: 'rgba(108, 227, 255, 0.42)' },
      burning: { outer: '#44403c', inner: '#ea580c', wisp: '#fb923c', ring: 'rgba(251, 146, 60, 0.42)' },
      arcane: { outer: '#6b21a8', inner: '#a855f7', wisp: '#e879f9', ring: 'rgba(232, 121, 249, 0.42)' },
    };
    const pal = palettes[theme] || palettes.miasma;

    const spawnScale = Math.min(1, Math.max(0.25, age * 4.5));
    const breath = 1 + Math.sin(this.time * 2.8 + seed) * 0.04;
    const fade = Math.min(1, lifeFrac * 3.5);
    const rx = radius * (TILE_W * 0.5) * spawnScale * breath;
    const ry = radius * (TILE_H * 0.5) * spawnScale * breath;

    ctx.save();
    ctx.imageSmoothingEnabled = false;

    // 1. Subtle dotted/dashed pixel perimeter ring for true radius readability
    ctx.globalAlpha = fade * 0.85;
    ctx.setLineDash([4, 6]);
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.strokeStyle = pal.ring;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.setLineDash([]);

    // 2. Outer faint mist wisps (pixel-snapped cloud puffs)
    const outerCount = 11;
    for (let i = 0; i < outerCount; i++) {
      const a = (i / outerCount) * Math.PI * 2 + this.time * 0.45 + seed;
      const distF = 0.58 + 0.24 * Math.sin(i * 2.3 + this.time * 1.4);
      const px = Math.round((cx + Math.cos(a) * rx * distF) / 2) * 2;
      const py = Math.round((cy + Math.sin(a) * ry * distF) / 2) * 2;
      const pw = Math.round((18 + 8 * Math.sin(i + this.time * 2)) * spawnScale);
      const ph = Math.round(pw * 0.52);

      ctx.globalAlpha = fade * 0.22;
      ctx.fillStyle = pal.outer;
      ctx.fillRect(px - Math.floor(pw / 2), py - Math.floor(ph / 2), pw, ph);
      ctx.fillRect(px - Math.floor(pw * 0.35), py - Math.floor(ph * 0.7), Math.floor(pw * 0.7), Math.floor(ph * 0.4));
    }

    // 3. Denser inner swirling cloud puffs + bright pixel wisps
    const innerCount = 8;
    for (let i = 0; i < innerCount; i++) {
      const a = (i / innerCount) * Math.PI * 2 - this.time * 0.72 + seed * 1.7;
      const distF = 0.16 + 0.36 * Math.abs(Math.cos(i * 1.9 + this.time * 1.1));
      const px = Math.round((cx + Math.cos(a) * rx * distF) / 2) * 2;
      const py = Math.round((cy + Math.sin(a) * ry * distF) / 2) * 2;
      const pw = Math.round((14 + 6 * Math.cos(i * 2 + this.time * 2.5)) * spawnScale);
      const ph = Math.round(pw * 0.5);

      ctx.globalAlpha = fade * 0.32;
      ctx.fillStyle = pal.inner;
      ctx.fillRect(px - Math.floor(pw / 2), py - Math.floor(ph / 2), pw, ph);

      ctx.globalAlpha = fade * 0.45;
      ctx.fillStyle = pal.wisp;
      ctx.fillRect(px - 3, py - 2, 6, 3);
    }

    ctx.restore();
  },

  _renderCorpses(ctx) {
    const spr = getTintedSprite('corpse', 'base');
    const isNecro = this.player?.classKey === 'necromancer';
    for (let i = 0; i < this.corpses.length; i++) {
      const c = this.corpses[i];
      if (!this._isInViewport(c.x, c.y, 80, 80)) continue;
      const sc = this.worldToScreen(c.x, c.y);
      const fade = Math.min(1, c.life / 2.5);
      ctx.save();
      ctx.globalAlpha = fade;
      ctx.imageSmoothingEnabled = false;
      if (isNecro) {
        const pulse = 0.55 + Math.sin(this.time * 4.5 + i * 1.7) * 0.25;
        ctx.fillStyle = `rgba(20, 184, 166, ${(0.18 * pulse).toFixed(3)})`;
        ctx.beginPath();
        ctx.ellipse(sc.x, sc.y - 3, 18, 9, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = `rgba(94, 234, 212, ${(0.52 * pulse).toFixed(3)})`;
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }
      ctx.drawImage(spr, sc.x - 16, sc.y - 22, 32, 32);
      if (isNecro) {
        const rise1 = ((this.time * 0.9 + i * 0.37) % 1) * 14;
        const rise2 = ((this.time * 0.9 + i * 0.37 + 0.5) % 1) * 14;
        ctx.fillStyle = '#5eead4';
        ctx.fillRect(Math.round(sc.x - 6), Math.round(sc.y - 8 - rise1), 2, 3);
        ctx.fillStyle = '#ccfbf1';
        ctx.fillRect(Math.round(sc.x + 5), Math.round(sc.y - 6 - rise2), 2, 2);
      }
      ctx.restore();
    }
  },

  _renderGroundDrops(ctx) {
    const inspectActive = this.isInspectModifierActive();
    const showLabels = inspectActive || this.showLabelsToggle;

    ctx.save();
    ctx.imageSmoothingEnabled = false;
    for (const d of this.groundDrops) {
      if (!this._isInViewport(d.x, d.y, 180, 120)) continue;
      const sc = this.worldToScreen(d.x, d.y);
      const isHovered = inspectActive && this.hoveredDrop === d;
      drawFloorLootDrop(ctx, d, sc.x, sc.y, this.time, isHovered, { showLabel: showLabels });
    }
    ctx.restore();
  },

  _renderAurasAndRings(ctx) {
    // Player active buff rings (all revamped classes use orbiting sprites / body sparks instead of flat floor circles)
    const p = this.player;
    const pSc = this.worldToScreen(p.x, p.y);
    if (
      p.shield > 0 &&
      !(p.activeBuffs.ironWard > 0) &&
      this.classId !== 'ranger' &&
      this.classId !== 'witch' &&
      this.classId !== 'cleric' &&
      this.classId !== 'necromancer' &&
      this.classId !== 'paladin'
    ) {
      this._drawAuraEllipse(ctx, pSc, 1.15, 'rgba(253, 224, 71, 0.22)', '#fde047');
    }
    if (p.activeBuffs?.rally > 0) {
      // Rallying Roar active brass-gold war-banner ground ring
      const rot = this.time * 1.3;
      const rx = 27;
      const ry = 13;
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.globalAlpha = 0.70;
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(pSc.x, pSc.y + 1, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();
      for (let k = 0; k < 4; k++) {
        const a = rot + (k / 4) * Math.PI * 2;
        const sx = pSc.x + Math.cos(a) * rx;
        const sy = pSc.y + 1 + Math.sin(a) * ry;
        ctx.fillStyle = k % 2 === 0 ? '#fef08a' : '#f59e0b';
        ctx.fillRect(Math.round(sx) - 2, Math.round(sy) - 2, 4, 4);
      }
      ctx.restore();
    }
    if (p.activeBuffs?.beastCommand > 0) {
      // Beast Command active emerald-gold primal bond ring beneath Ranger and active Pet
      const pulse = 0.72 + Math.sin(this.time * 6.5) * 0.22;
      const rot = this.time * 1.9;
      const targets = [pSc];
      if (this.partnerUnlocked && this.partner && this.partner.reviveTimer <= 0) {
        targets.push(this.worldToScreen(this.partner.x, this.partner.y));
      }
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      for (const scPt of targets) {
        const rx = 28;
        const ry = 13;
        ctx.fillStyle = `rgba(52, 211, 153, ${(0.12 * pulse).toFixed(3)})`;
        ctx.beginPath();
        ctx.ellipse(scPt.x, scPt.y + 1, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = `rgba(52, 211, 153, ${(0.78 * pulse).toFixed(3)})`;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.ellipse(scPt.x, scPt.y + 1, rx, ry, 0, 0, Math.PI * 2);
        ctx.stroke();
        for (let k = 0; k < 4; k++) {
          const a = rot + (k / 4) * Math.PI * 2;
          const sx = scPt.x + Math.cos(a) * rx;
          const sy = scPt.y + 1 + Math.sin(a) * ry;
          ctx.fillStyle = k % 2 === 0 ? '#fde047' : '#34d399';
          ctx.fillRect(Math.round(sx) - 2, Math.round(sy) - 2, 4, 4);
        }
      }
      ctx.restore();
    }
    if (p.activeBuffs?.pace > 0) {
      // Hunting Pace active wind-stride emerald-lime haste ring
      const rot = this.time * 3.2;
      const rx = 25;
      const ry = 11;
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.globalAlpha = 0.78;
      ctx.strokeStyle = '#4ade80';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([7, 4]);
      ctx.beginPath();
      ctx.ellipse(pSc.x, pSc.y + 1, rx, ry, 0, rot, rot + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      for (let k = 0; k < 4; k++) {
        const a = -rot * 1.15 + (k / 4) * Math.PI * 2;
        const sx = pSc.x + Math.cos(a) * rx;
        const sy = pSc.y + 1 + Math.sin(a) * ry;
        ctx.fillStyle = k % 2 === 0 ? '#fef08a' : '#86efac';
        ctx.fillRect(Math.round(sx) - 2, Math.round(sy) - 2, 4, 4);
      }
      ctx.restore();
    }
    if (p.stealthTimer > 0) {
      // Active Assassin Stealth cloak veil & drifting shadow-crimson rim
      const pulse = 0.68 + Math.sin(this.time * 7.5) * 0.24;
      const rot = -this.time * 2.1;
      const rx = 26;
      const ry = 12;
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = `rgba(30, 27, 75, ${(0.22 * pulse).toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(pSc.x, pSc.y + 1, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = `rgba(168, 85, 247, ${(0.76 * pulse).toFixed(3)})`;
      ctx.lineWidth = 1.6;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.ellipse(pSc.x, pSc.y + 1, rx, ry, 0, rot, rot + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      for (let k = 0; k < 4; k++) {
        const a = rot + (k / 4) * Math.PI * 2;
        const sx = pSc.x + Math.cos(a) * rx;
        const sy = pSc.y + 1 + Math.sin(a) * ry;
        ctx.fillStyle = k % 2 === 0 ? '#f43f5e' : '#c084fc';
        ctx.fillRect(Math.round(sx) - 2, Math.round(sy) - 2, 4, 4);
      }
      ctx.restore();
    }
    if (p.activeBuffs?.bloodlust > 0) {
      // Bloodlust active crimson frenzy ground pulse & orbiting rage sparks
      const pulse = 0.72 + Math.sin(this.time * 8.0) * 0.24;
      const rot = this.time * 2.4;
      const rx = 29;
      const ry = 14;
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = `rgba(225, 29, 72, ${(0.15 * pulse).toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(pSc.x, pSc.y + 1, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = `rgba(244, 63, 94, ${(0.84 * pulse).toFixed(3)})`;
      ctx.lineWidth = 2.0;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.ellipse(pSc.x, pSc.y + 1, rx, ry, 0, rot, rot + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      for (let k = 0; k < 4; k++) {
        const a = -rot + (k / 4) * Math.PI * 2;
        const sx = pSc.x + Math.cos(a) * rx;
        const sy = pSc.y + 1 + Math.sin(a) * ry;
        ctx.fillStyle = k % 2 === 0 ? '#fff1f2' : '#f43f5e';
        ctx.fillRect(Math.round(sx) - 2, Math.round(sy) - 2, 4, 4);
      }
      ctx.restore();
    }
    if (p.activeBuffs?.arcaneWard > 0) {
      // Familiar's Pact active hexagonal occult Arcane Ward ring & orbiting rune pips
      const pulse = 0.74 + Math.sin(this.time * 6.0) * 0.20;
      const rot = -this.time * 1.5;
      const rx = 30;
      const ry = 14;
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = `rgba(168, 85, 247, ${(0.14 * pulse).toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(pSc.x, pSc.y + 1, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = `rgba(232, 121, 249, ${(0.82 * pulse).toFixed(3)})`;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      for (let v = 0; v < 6; v++) {
        const a = rot + (v / 6) * Math.PI * 2;
        const vx = pSc.x + Math.cos(a) * rx;
        const vy = pSc.y + 1 + Math.sin(a) * ry;
        if (v === 0) ctx.moveTo(vx, vy);
        else ctx.lineTo(vx, vy);
      }
      ctx.closePath();
      ctx.stroke();
      for (let k = 0; k < 6; k++) {
        const a = rot + (k / 6) * Math.PI * 2;
        const sx = pSc.x + Math.cos(a) * rx;
        const sy = pSc.y + 1 + Math.sin(a) * ry;
        ctx.fillStyle = k % 2 === 0 ? '#ffffff' : '#c084fc';
        ctx.fillRect(Math.round(sx) - 2, Math.round(sy) - 2, 4, 4);
      }
      ctx.restore();
    }
    if (p.activeBuffs?.bastionRetribution > 0) {
      // Armed Bastion of Justice rotating golden-azure octagonal retribution ward
      const pulse = 0.72 + Math.sin(this.time * 6.5) * 0.22;
      const rot = this.time * 1.35;
      const rx = 34;
      const ry = 16;
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = `rgba(251, 191, 36, ${(0.16 * pulse).toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(pSc.x, pSc.y + 1, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = `rgba(253, 224, 71, ${(0.84 * pulse).toFixed(3)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let v = 0; v < 8; v++) {
        const a = rot + (v / 8) * Math.PI * 2;
        const vx = pSc.x + Math.cos(a) * rx;
        const vy = pSc.y + 1 + Math.sin(a) * ry;
        if (v === 0) ctx.moveTo(vx, vy);
        else ctx.lineTo(vx, vy);
      }
      ctx.closePath();
      ctx.stroke();
      // Rotating royal-azure & gold corner ward studs
      for (let k = 0; k < 4; k++) {
        const a = -rot * 1.2 + (k / 4) * Math.PI * 2;
        const sx = pSc.x + Math.cos(a) * (rx * 0.92);
        const sy = pSc.y + 1 + Math.sin(a) * (ry * 0.92);
        ctx.fillStyle = k % 2 === 0 ? '#60a5fa' : '#fef9c3';
        ctx.fillRect(Math.round(sx) - 2, Math.round(sy) - 2, 4, 4);
      }
      ctx.restore();
    }
    if (p.activeBuffs?.divineBlessing > 0) {
      // Divine Blessing active angelic halo & luminous ivory-pearl sanctum ring
      const rot = this.time * 1.4;
      const rx = 25;
      const ry = 12;
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.globalAlpha = 0.72;
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(pSc.x, pSc.y + 1, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();
      for (let k = 0; k < 4; k++) {
        const a = rot + (k / 4) * Math.PI * 2;
        const sx = pSc.x + Math.cos(a) * rx;
        const sy = pSc.y + 1 + Math.sin(a) * ry;
        ctx.fillStyle = k % 2 === 0 ? '#ffffff' : '#bae6fd';
        ctx.fillRect(Math.round(sx) - 2, Math.round(sy) - 2, 4, 4);
      }
      const haloSpr = getVfxSprite('sanctum_halo_crest');
      if (haloSpr) {
        const bob = Math.sin(this.time * 4.5) * 2.5;
        ctx.globalAlpha = 0.84;
        ctx.drawImage(haloSpr, Math.round(pSc.x - 16), Math.round(pSc.y - 68 + bob), 32, 18);
      }
      ctx.restore();
    }
    if (p.bubbleTimer > 0) {
      const bubbleSpr = getVfxSprite('immunity_bubble');
      const pulse = 1 + Math.sin(this.time * 10) * 0.04;
      const size = Math.round(66 * pulse);
      const rot = this.time * 2.6;
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      // Prismatic golden-pearl Sanctuary Aegis outer ring
      ctx.globalAlpha = 0.65;
      ctx.strokeStyle = '#bae6fd';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(pSc.x, pSc.y - 18, size * 0.52, rot, rot + Math.PI * 1.45);
      ctx.stroke();
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(pSc.x, pSc.y - 18, size * 0.52, rot + Math.PI, rot + Math.PI * 2.2);
      ctx.stroke();
      ctx.globalAlpha = 0.94;
      ctx.drawImage(bubbleSpr, Math.round(pSc.x - size / 2), Math.round(pSc.y - 18 - size / 2), size, size);
      // 4 orbiting diamond light glints on the Sanctuary Aegis shell
      for (let k = 0; k < 4; k++) {
        const a = rot + (k / 4) * Math.PI * 2;
        const gx = pSc.x + Math.cos(a) * (size * 0.52);
        const gy = pSc.y - 18 + Math.sin(a) * (size * 0.52);
        ctx.fillStyle = k % 2 === 0 ? '#ffffff' : '#fef08a';
        ctx.fillRect(Math.round(gx) - 2, Math.round(gy) - 2, 4, 4);
      }
      ctx.restore();
    }

    // Note: Ossuary Ward & Holy Pillars are depth-sorted in _renderDepthSortedActors()

    // Enemy active buff indicators (+ATK / +HP / +SPD / +DEF / Empower aura buffs), source rings, Hunter's Mark / Hex crests & boss telegraphs
    for (const e of this.enemies) {
      if (e.isPackLeader && e.packAura) {
        const esc = this.worldToScreen(e.x, e.y);
        const pulse = 0.8 + Math.sin(this.time * 4 + e.x) * 0.15;
        const rgb = e.packAura.rgb || '251, 191, 36';
        this._drawAuraEllipse(
          ctx,
          esc,
          e.packAura.radius || 4.8,
          `rgba(${rgb}, ${(0.06 * pulse).toFixed(3)})`,
          `rgba(${rgb}, ${(0.42 * pulse).toFixed(3)})`
        );
      }
      if (e.auraBuffs?.atkMult > 1) {
        const esc = this.worldToScreen(e.x, e.y);
        this._drawAuraEllipse(ctx, esc, 0.62, 'rgba(244, 63, 94, 0.08)', 'rgba(251, 113, 133, 0.45)');
      }
      if (e.auraBuffs?.maxHpMult > 1) {
        const esc = this.worldToScreen(e.x, e.y);
        this._drawAuraEllipse(ctx, esc, 0.72, 'rgba(16, 185, 129, 0.07)', 'rgba(52, 211, 153, 0.45)');
      }
      if (e.auraBuffs?.speedMult > 1) {
        const esc = this.worldToScreen(e.x, e.y);
        this._drawAuraEllipse(ctx, esc, 0.66, 'rgba(56, 189, 248, 0.07)', 'rgba(56, 189, 248, 0.45)');
      }
      if (e.auraBuffs?.defMult > 1) {
        const esc = this.worldToScreen(e.x, e.y);
        this._drawAuraEllipse(ctx, esc, 0.68, 'rgba(251, 191, 36, 0.07)', 'rgba(251, 191, 36, 0.45)');
      }
      if (e.auraBuffs?.empoweredBy) {
        const esc = this.worldToScreen(e.x, e.y);
        this._drawAuraEllipse(ctx, esc, 0.70, 'rgba(192, 132, 252, 0.07)', 'rgba(192, 132, 252, 0.45)');
      }
      if ((e.markedTimer || 0) > 0) {
        const esc = this.worldToScreen(e.x, e.y);
        const markSpr = getVfxSprite('hunters_mark');
        if (markSpr) {
          const bob = Math.sin(this.time * 7 + (e.id || 0)) * 2.5;
          const hPx = Math.round(getEnemyWorldHeightM(e) * 28);
          ctx.save();
          ctx.imageSmoothingEnabled = false;
          ctx.drawImage(markSpr, Math.round(esc.x - 11), Math.round(esc.y - hPx - 24 + bob), 22, 22);
          ctx.restore();
        }
      }
      if ((e.hexedTimer || 0) > 0) {
        const esc = this.worldToScreen(e.x, e.y);
        const hexSpr = getVfxSprite('hex_sigil');
        if (hexSpr) {
          const bob = Math.sin(this.time * 6.5 + (e.id || 0) * 1.3) * 2.5;
          const hPx = Math.round(getEnemyWorldHeightM(e) * 28);
          const xOff = (e.markedTimer || 0) > 0 ? 12 : 0;
          ctx.save();
          ctx.imageSmoothingEnabled = false;
          ctx.drawImage(hexSpr, Math.round(esc.x - 11 + xOff), Math.round(esc.y - hPx - 25 + bob), 22, 22);
          ctx.restore();
        }
      }
      // Punchy ARPG boss telegraph ground indicators
      if (e.isBoss && e.activeTelegraph) {
        this._renderBossTelegraph(ctx, e.activeTelegraph);
      }
    }

    // Click-Move destination indicators
    for (const m of this.moveMarkers) {
      const sc = this.worldToScreen(m.x, m.y);
      const t = 1 - m.life / m.maxLife;
      const rad = 16 * (1 - t * 0.45);
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - t);
      ctx.strokeStyle = '#4cc2ff';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(sc.x, sc.y - rad * 0.5);
      ctx.lineTo(sc.x + rad, sc.y);
      ctx.lineTo(sc.x, sc.y + rad * 0.5);
      ctx.lineTo(sc.x - rad, sc.y);
      ctx.closePath();
      ctx.stroke();
      ctx.restore();
    }

    // Tab-locked isometric target reticle (scaled to enemy hitbox footprint)
    const locked = this.getLockedTarget();
    if (locked) {
      const lsc = this.worldToScreen(locked.x, locked.y);
      const pulse = 1 + Math.sin(this.time * 8) * 0.08;
      const baseRx = Math.max(24, Math.round(getEnemyHitRadius(locked) * 34));
      const rx = baseRx * pulse;
      const ry = baseRx * 0.5 * pulse;
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.strokeStyle = '#f5c542';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(lsc.x, lsc.y + 1, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();
      // 4 crisp corner pips
      ctx.fillStyle = '#e64855';
      ctx.fillRect(Math.round(lsc.x - rx) - 2, Math.round(lsc.y) - 1, 5, 4);
      ctx.fillRect(Math.round(lsc.x + rx) - 3, Math.round(lsc.y) - 1, 5, 4);
      ctx.fillRect(Math.round(lsc.x) - 2, Math.round(lsc.y - ry) - 2, 4, 5);
      ctx.fillRect(Math.round(lsc.x) - 2, Math.round(lsc.y + ry) - 1, 4, 5);
      ctx.restore();
    }

    for (const r of this.rings) {
      const t = 1 - r.life / r.maxLife;
      const sc = this.worldToScreen(r.x, r.y);
      const rad = r.contract
        ? r.maxRadius * Math.max(0.15, 1 - t * 0.82)
        : r.maxRadius * (0.25 + t * 0.75);
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - t);
      ctx.beginPath();
      ctx.ellipse(sc.x, sc.y, rad * (TILE_W * 0.5), rad * (TILE_H * 0.5), 0, 0, Math.PI * 2);
      ctx.strokeStyle = r.color;
      ctx.lineWidth = r.contract ? 3.5 : 3;
      ctx.stroke();
      ctx.restore();
    }
  },

  _drawAuraEllipse(ctx, sc, radius, fill, stroke) {
    if (!Number.isFinite(radius) || radius <= 0) return;
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(sc.x, sc.y, radius * (TILE_W * 0.5), radius * (TILE_H * 0.5), 0, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  },

  _renderBossTelegraph(ctx, tel) {
    const progress = Math.max(0, Math.min(1, 1 - tel.timer / Math.max(0.01, tel.maxTimer)));
    ctx.save();
    ctx.imageSmoothingEnabled = false;

    if (tel.kind === 'slam' || tel.kind === 'summon_pressure') {
      const sc = this.worldToScreen(tel.x, tel.y);
      const col = tel.kind === 'summon_pressure' ? '192, 132, 252' : '239, 68, 68';
      const stroke = tel.kind === 'summon_pressure' ? '#c084fc' : '#f87171';
      this._drawAuraEllipse(ctx, sc, tel.radius, `rgba(${col}, 0.14)`, stroke);
      this._drawAuraEllipse(ctx, sc, Math.max(0.25, tel.radius * progress), `rgba(${col}, 0.28)`, '#fde047');
    } else if (tel.kind === 'cleave') {
      const origin = this.worldToScreen(tel.x, tel.y);
      const arcHalf = 0.78;
      const steps = 8;
      ctx.beginPath();
      ctx.moveTo(origin.x, origin.y);
      for (let i = 0; i <= steps; i++) {
        const a = tel.angle - arcHalf + (i / steps) * (arcHalf * 2);
        const pt = this.worldToScreen(tel.x + Math.cos(a) * tel.radius, tel.y + Math.sin(a) * tel.radius);
        ctx.lineTo(pt.x, pt.y);
      }
      ctx.closePath();
      ctx.fillStyle = `rgba(239, 68, 68, ${0.18 + progress * 0.28})`;
      ctx.fill();
      ctx.strokeStyle = progress > 0.75 ? '#fde047' : '#f87171';
      ctx.lineWidth = 2;
      ctx.stroke();
    } else if (tel.kind === 'charge') {
      const perpX = -tel.dirY * (tel.width * 0.5);
      const perpY = tel.dirX * (tel.width * 0.5);
      const endX = tel.x + tel.dirX * tel.length;
      const endY = tel.y + tel.dirY * tel.length;
      const fillEndX = tel.x + tel.dirX * tel.length * progress;
      const fillEndY = tel.y + tel.dirY * tel.length * progress;

      const c1 = this.worldToScreen(tel.x + perpX, tel.y + perpY);
      const c2 = this.worldToScreen(endX + perpX, endY + perpY);
      const c3 = this.worldToScreen(endX - perpX, endY - perpY);
      const c4 = this.worldToScreen(tel.x - perpX, tel.y - perpY);

      ctx.beginPath();
      ctx.moveTo(c1.x, c1.y);
      ctx.lineTo(c2.x, c2.y);
      ctx.lineTo(c3.x, c3.y);
      ctx.lineTo(c4.x, c4.y);
      ctx.closePath();
      ctx.fillStyle = 'rgba(239, 68, 68, 0.16)';
      ctx.fill();
      ctx.strokeStyle = '#f87171';
      ctx.lineWidth = 2;
      ctx.stroke();

      const f2 = this.worldToScreen(fillEndX + perpX, fillEndY + perpY);
      const f3 = this.worldToScreen(fillEndX - perpX, fillEndY - perpY);
      ctx.beginPath();
      ctx.moveTo(c1.x, c1.y);
      ctx.lineTo(f2.x, f2.y);
      ctx.lineTo(f3.x, f3.y);
      ctx.lineTo(c4.x, c4.y);
      ctx.closePath();
      ctx.fillStyle = 'rgba(251, 146, 60, 0.34)';
      ctx.fill();
    }

    ctx.restore();
  },

  _renderDepthSortedActors(ctx) {
    ctx.imageSmoothingEnabled = false;
    const drawables = this._drawables;
    drawables.length = 0;

    for (const obs of this.obstacles) {
      if (obs.destroyed) continue;
      const obsMarginX = 180 + (obs.w || 1) * 32;
      const obsMarginY = 240 + (obs.heightM || 2) * 32;
      if (!this._isInViewport(obs.x, obs.y, obsMarginX, obsMarginY)) continue;
      const kind = String(obs.kind || '').toLowerCase();
      if (
        kind === 'gate_arch' ||
        kind === 'cathedral_arch' ||
        kind === 'ruin_arch' ||
        kind === 'cavern_arch' ||
        kind === 'obsidian_arch'
      ) {
        drawables.push({
          depth: obs.x + obs.y - 0.35,
          kind: 'obstacle',
          layer: 'base',
          data: obs,
        });
        drawables.push({
          depth: obs.x + obs.y + (obs.depthOffset ?? 0.65),
          kind: 'obstacle',
          layer: 'overhead',
          data: obs,
        });
      } else if (isStructureKind(kind)) {
        const w = obs.w ?? 1;
        const h = obs.h ?? 1;
        const footprintBias =
          w >= 2.0 || h >= 2.0
            ? (w + h) * 0.25
            : Math.min(0.45, (w + h) * 0.1);
        const depth = obs.x + obs.y + (obs.depthOffset || footprintBias);
        drawables.push({ depth, kind: 'obstacle', layer: 'full', data: obs });
      } else {
        // Ground-level hazards/patches like lava_pool & wildflower_patch sort behind actors
        const baseDepth =
          kind === 'lava_pool' || kind === 'wildflower_patch'
            ? obs.x + obs.y - 2.0
            : obs.x + obs.y;
        const depth = baseDepth + (obs.depthOffset ?? 0);
        drawables.push({ depth, kind: 'obstacle', layer: 'full', data: obs });
      }
    }
    for (const g of this.ghosts) {
      if (!this._isInViewport(g.x, g.y)) continue;
      drawables.push({ depth: g.x + g.y - 0.05, kind: 'ghost', data: g });
    }
    for (const orb of this.xpOrbs) {
      if (!this._isInViewport(orb.x, orb.y, 60, 60)) continue;
      drawables.push({ depth: orb.x + orb.y, kind: 'orb', data: orb });
    }

    drawables.push({ depth: this.player.x + this.player.y, kind: 'player', data: this.player });

    // Depth-sorted orbiting sprites (Necromancer Ossuary Ward, Cleric Holy Pillars, Warrior Iron Bastion)
    if (this.player.orbitBuff) {
      const ob = this.player.orbitBuff;
      for (let i = 0; i < ob.count; i++) {
        const a = this.time * 4.2 + (i / ob.count) * Math.PI * 2;
        const ox = this.player.x + Math.cos(a) * ob.radius;
        const oy = this.player.y + Math.sin(a) * ob.radius;
        drawables.push({
          depth: ox + oy,
          kind: 'orbit',
          data: { ox, oy, type: ob.type, index: i },
        });
      }
    }
    if (this.player.activeBuffs?.ironWard > 0) {
      for (let i = 0; i < 3; i++) {
        const a = this.time * 3.1 + (i / 3) * Math.PI * 2;
        const ox = this.player.x + Math.cos(a) * 0.92;
        const oy = this.player.y + Math.sin(a) * 0.92;
        drawables.push({
          depth: ox + oy,
          kind: 'orbit',
          data: { ox, oy, type: 'iron_bastion', index: i },
        });
      }
    }
    if (this.player.activeBuffs?.aegis > 0) {
      for (let i = 0; i < 3; i++) {
        const a = this.time * 3.4 + (i / 3) * Math.PI * 2;
        const ox = this.player.x + Math.cos(a) * 1.0;
        const oy = this.player.y + Math.sin(a) * 1.0;
        drawables.push({
          depth: ox + oy,
          kind: 'orbit',
          data: { ox, oy, type: 'holy_crest', index: i },
        });
      }
    }
    for (const sp of this.earthSpikes) {
      drawables.push({
        depth: sp.x + sp.y,
        kind: 'earth_spike',
        data: sp,
      });
    }

    if (this.partner && this.partnerUnlocked && this.partner.reviveTimer <= 0) {
      drawables.push({ depth: this.partner.x + this.partner.y, kind: 'partner', data: this.partner });
    }
    for (const sk of this.minions) {
      drawables.push({ depth: sk.x + sk.y, kind: 'minion', data: sk });
    }
    for (const e of this.enemies) {
      if (!this._isInViewport(e.x, e.y, e.isBoss ? 220 : 160, e.isBoss ? 260 : 220)) continue;
      drawables.push({ depth: e.x + e.y, kind: 'enemy', data: e });
    }
    for (const npc of this.npcs || []) {
      if (!this._isInViewport(npc.x, npc.y)) continue;
      drawables.push({ depth: npc.x + npc.y, kind: 'npc', data: npc });
    }
    for (const ex of this.edgeExits || []) {
      if (!this._isInViewport(ex.x, ex.y, 220, 180)) continue;
      drawables.push({ depth: ex.x + ex.y, kind: 'edge_portal', data: ex });
    }

    drawables.sort((a, b) => a.depth - b.depth);

    const nearestNpc = this.getNearestInteractableNpc();
    const npcAvoidRects = [];
    if (this.npcs?.length) {
      for (const obs of this.obstacles) {
        if (obs.destroyed) continue;
        const kind = String(obs.kind || '').toLowerCase();
        if (kind !== 'camp_tent' && kind !== 'banner' && kind !== 'royal_banner') continue;
        if (!this._isInViewport(obs.x, obs.y, 240, 260)) continue;
        const osc = this.worldToScreen(obs.x, obs.y);
        const bounds = getObstacleScreenBounds(obs, osc.x, osc.y) || (
          (kind === 'banner' || kind === 'royal_banner')
            ? { left: osc.x - 22, right: osc.x + 22, top: osc.y - 120, bottom: osc.y + 4 }
            : null
        );
        if (bounds) npcAvoidRects.push(bounds);
      }
    }
    const playerDepth = this.player ? this.player.x + this.player.y : 0;
    const playerSc = this.player ? this.worldToScreen(this.player.x, this.player.y) : null;
    const playerBodyRect = playerSc
      ? getPlayerScreenBodyRect(playerSc.x, playerSc.y, HERO_RENDER_PX_SCALED)
      : null;

    for (const item of drawables) {
      if (item.kind === 'obstacle') {
        this._drawObstacle(ctx, item.data, item.layer, item.depth, playerDepth, playerBodyRect);
      } else if (item.kind === 'pillar') {
        this._drawIsoPillar(ctx, item.data);
      } else if (item.kind === 'orb') {
        const sc = this.worldToScreen(item.data.x, item.data.y);
        const bob = Math.sin(this.time * 7 + item.data.x) * 3;
        ctx.fillStyle = '#4cc2ff';
        ctx.fillRect(sc.x - 3, sc.y - 10 + bob, 6, 6);
        ctx.fillStyle = '#e0f2fe';
        ctx.fillRect(sc.x - 1, sc.y - 8 + bob, 2, 2);
      } else if (item.kind === 'ghost') {
        const g = item.data;
        const sc = this.worldToScreen(g.x, g.y);
        const spr = getTintedSprite(g.spriteKey || 'hero', 'cryo');
        const ghostSize = Math.round(58 * RENDER_SCALE);
        ctx.save();
        ctx.imageSmoothingEnabled = false;
        ctx.globalAlpha = (g.life / g.maxLife) * 0.45;
        ctx.translate(sc.x, sc.y);
        if (g.flip) ctx.scale(-1, 1);
        ctx.drawImage(spr, -47, -86, ghostSize, ghostSize);
        ctx.restore();
      } else if (item.kind === 'player') {
        this._drawSpriteActor(ctx, item.data, this.classId, 'base', HERO_RENDER_PX_SCALED, false, null, true);
      } else if (item.kind === 'orbit') {
        const { ox, oy, type, index } = item.data;
        const osc = this.worldToScreen(ox, oy);
        if (type === 'holy_pillars') {
          const shimmer = 0.88 + Math.sin(this.time * 9 + index * 1.7) * 0.12;
          ctx.save();
          ctx.imageSmoothingEnabled = false;
          // Soft luminous golden-ivory ground halo + cruciform ground mark
          ctx.fillStyle = 'rgba(254, 240, 138, 0.24)';
          ctx.beginPath();
          ctx.ellipse(osc.x, osc.y, 15, 7, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = 'rgba(253, 224, 71, 0.58)';
          ctx.fillRect(osc.x - 13, osc.y - 2, 26, 4);
          ctx.fillRect(osc.x - 4, osc.y - 6, 8, 12);

          // Outer cathedral amber-gold cruciform aura
          ctx.globalAlpha = 0.44 * shimmer;
          ctx.fillStyle = '#f59e0b';
          ctx.fillRect(osc.x - 10, osc.y - 68, 20, 68);
          ctx.fillRect(osc.x - 18, osc.y - 48, 36, 12);

          // Inner luminous white-gold shaft & crossbeam
          ctx.globalAlpha = 0.94;
          ctx.fillStyle = '#fde047';
          ctx.fillRect(osc.x - 5, osc.y - 64, 10, 64);
          ctx.fillRect(osc.x - 15, osc.y - 46, 30, 8);

          // Pearl-sky cathedral side glints
          ctx.fillStyle = '#bae6fd';
          ctx.fillRect(osc.x - 6, osc.y - 54, 2, 34);
          ctx.fillRect(osc.x + 4, osc.y - 54, 2, 34);

          // Pure white blazing core & diamond cross-intersection star
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(osc.x - 2, osc.y - 60, 4, 60);
          ctx.fillRect(osc.x - 11, osc.y - 44, 22, 3);
          ctx.fillRect(osc.x - 4, osc.y - 47, 8, 8);

          // Ascending white-gold & pearl-sky light motes
          const moteY = (this.time * 48 + index * 17) % 58;
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(osc.x - 8, Math.round(osc.y - 8 - moteY), 3, 3);
          ctx.fillStyle = '#bae6fd';
          ctx.fillRect(osc.x + 6, Math.round(osc.y - 18 - ((moteY * 0.85) % 48)), 3, 3);
          ctx.fillStyle = '#fef08a';
          ctx.fillRect(osc.x - 1, Math.round(osc.y - 26 - ((moteY * 1.1) % 36)), 2, 4);
          ctx.restore();
        } else if (type === 'iron_bastion') {
          const spr = getVfxSprite('iron_shield_plate');
          const bob = Math.sin(this.time * 6 + index * 2.1) * 3;
          const tailAng = this.time * 4.0 + index * 2.1;
          ctx.save();
          ctx.imageSmoothingEnabled = false;
          // Cold forged-steel ground glint + cobalt-steel orbital wake arc
          ctx.fillStyle = 'rgba(96, 165, 250, 0.24)';
          ctx.beginPath();
          ctx.ellipse(osc.x, osc.y - 2, 11, 5, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = 'rgba(59, 130, 246, 0.56)';
          ctx.lineWidth = 3.2;
          ctx.beginPath();
          ctx.arc(Math.round(osc.x), Math.round(osc.y - 21 + bob), 14, tailAng, tailAng + Math.PI * 0.95);
          ctx.stroke();
          ctx.strokeStyle = 'rgba(224, 242, 254, 0.88)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(Math.round(osc.x), Math.round(osc.y - 21 + bob), 14, tailAng + 0.25, tailAng + Math.PI * 0.72);
          ctx.stroke();
          ctx.drawImage(spr, Math.round(osc.x - 14), Math.round(osc.y - 35 + bob), 28, 28);
          ctx.restore();
        } else if (type === 'holy_crest') {
          const spr = getVfxSprite('holy_crest');
          const bob = Math.sin(this.time * 6.5 + index * 2.1) * 3.5;
          const tailAng = this.time * 4.2 + index * 2.1;
          ctx.save();
          ctx.imageSmoothingEnabled = false;
          // Golden ground glint + azure-gold orbital wake arc
          ctx.fillStyle = 'rgba(251, 191, 36, 0.24)';
          ctx.beginPath();
          ctx.ellipse(osc.x, osc.y - 2, 10, 4.5, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = 'rgba(96, 165, 250, 0.52)';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(Math.round(osc.x), Math.round(osc.y - 22 + bob), 14, tailAng, tailAng + Math.PI * 0.9);
          ctx.stroke();
          ctx.strokeStyle = 'rgba(254, 240, 138, 0.85)';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(Math.round(osc.x), Math.round(osc.y - 22 + bob), 12, tailAng + 0.15, tailAng + Math.PI * 0.75);
          ctx.stroke();
          ctx.drawImage(spr, Math.round(osc.x - 13), Math.round(osc.y - 35 + bob), 26, 26);
          ctx.restore();
        } else if (type === 'blessed_hammers') {
          const spr = getVfxSprite('blessed_hammer');
          const spin = this.time * 18 + index * 2.1;
          ctx.save();
          ctx.imageSmoothingEnabled = false;
          // Warm golden ground reflection beneath spiraling hammer
          ctx.fillStyle = 'rgba(245, 158, 11, 0.24)';
          ctx.beginPath();
          ctx.ellipse(osc.x, osc.y - 2, 13, 6, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.translate(Math.round(osc.x), Math.round(osc.y - 21));
          ctx.strokeStyle = 'rgba(245, 158, 11, 0.52)';
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.arc(0, 0, 16, spin, spin + Math.PI * 1.25);
          ctx.stroke();
          ctx.strokeStyle = 'rgba(254, 249, 195, 0.92)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(0, 0, 15, spin + 0.2, spin + Math.PI * 0.95);
          ctx.stroke();
          ctx.rotate(spin);
          ctx.drawImage(spr, -16, -16, 32, 32);
          ctx.restore();
        } else if (type === 'ossuary_ward') {
          const spr = getVfxSprite(index % 2 === 0 ? 'ossuary_skull_ward' : 'ossuary_rib_ward');
          const bob = Math.sin(this.time * 6.5 + index * 1.6) * 3.5;
          const tailAng = this.time * 3.8 + index * 2.1;
          ctx.save();
          ctx.imageSmoothingEnabled = false;
          // Soft spectral teal ground glow & sweeping orbital wake arc
          ctx.fillStyle = 'rgba(45, 212, 191, 0.22)';
          ctx.beginPath();
          ctx.ellipse(osc.x, osc.y - 2, 11, 5, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = 'rgba(94, 234, 212, 0.62)';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.arc(Math.round(osc.x), Math.round(osc.y - 22 + bob), 14, tailAng, tailAng + Math.PI * 0.95);
          ctx.stroke();
          ctx.drawImage(spr, Math.round(osc.x - 13), Math.round(osc.y - 35 + bob), 26, 26);
          ctx.restore();
        } else {
          const spr = getVfxSprite(index % 2 === 0 ? 'skull' : 'bone');
          ctx.save();
          ctx.imageSmoothingEnabled = false;
          ctx.drawImage(spr, osc.x - 14, osc.y - 28, 28, 28);
          ctx.restore();
        }
      } else if (item.kind === 'earth_spike') {
        const sp = item.data;
        const sc = this.worldToScreen(sp.x, sp.y);
        const age = 1 - sp.life / sp.maxLife;
        const spr = getVfxSprite(sp.spriteKey || 'earth_spike');
        if (sp.dropFromSky) {
          // Heavenly Verdict descending golden greatsword
          const dropT = Math.min(1, age / 0.14);
          const ease = 1 - Math.pow(1 - dropT, 3);
          const yOffset = (1 - ease) * 195;
          const alpha = age > 0.68 ? Math.max(0, (1 - age) / 0.32) : 1;
          const dw = Math.round(36 * sp.scale);
          const dh = Math.round(72 * sp.scale);
          ctx.save();
          ctx.imageSmoothingEnabled = false;
          ctx.globalAlpha = alpha;
          // Layered solar sunburst ground crater & crack flare beneath planted greatsword
          if (dropT >= 0.85) {
            ctx.fillStyle = 'rgba(245, 158, 11, 0.32)';
            ctx.beginPath();
            ctx.ellipse(sc.x, sc.y, 38, 17, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = 'rgba(254, 240, 138, 0.85)';
            ctx.lineWidth = 2;
            ctx.stroke();
            ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
            ctx.beginPath();
            ctx.ellipse(sc.x, sc.y, 18, 8, 0, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.drawImage(spr, Math.round(sc.x - dw / 2), Math.round(sc.y - dh + 10 - yOffset), dw, dh);
          ctx.restore();
        } else if (sp.floatCrest) {
          // Floating Death Command / Paladin Angelic Wings / Retribution Cross crest
          const pop = age < 0.16 ? 0.55 + (age / 0.16) * 0.55 : 1 + Math.sin(age * Math.PI * 4) * 0.08;
          const alpha = age > 0.68 ? Math.max(0, (1 - age) / 0.32) : 0.96;
          const riseY = 26 + age * 22;
          const natW = spr.width || 26;
          const natH = spr.height || 26;
          const baseScale = (30 * sp.scale * pop) / Math.max(natW, natH);
          const cw = Math.round(natW * baseScale);
          const ch = Math.round(natH * baseScale);
          ctx.save();
          ctx.imageSmoothingEnabled = false;
          ctx.globalAlpha = alpha;
          ctx.fillStyle = sp.glowColor || 'rgba(45, 212, 191, 0.24)';
          ctx.beginPath();
          ctx.ellipse(sc.x, sc.y, 22 * sp.scale, 10 * sp.scale, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.drawImage(spr, Math.round(sc.x - cw / 2), Math.round(sc.y - riseY - ch / 2), cw, ch);
          ctx.restore();
        } else {
          const rise = age < 0.22 ? age / 0.22 : 1;
          const alpha = age > 0.7 ? Math.max(0, (1 - age) / 0.3) : 1;
          const dw = Math.round((sp.spriteKey === 'ice_spike' ? 22 : sp.spriteKey === 'bastion_pillar_ward' ? 26 : 30) * sp.scale);
          const dh = Math.round((sp.spriteKey === 'ice_spike' ? 34 : sp.spriteKey === 'bastion_pillar_ward' ? 44 : 38) * sp.scale * rise);
          ctx.save();
          ctx.imageSmoothingEnabled = false;
          ctx.globalAlpha = alpha;
          if (sp.spriteKey === 'bone_grave_spike' || sp.spriteKey === 'marrow_spike' || sp.spriteKey === 'bastion_pillar_ward') {
            ctx.fillStyle = sp.spriteKey === 'marrow_spike'
              ? 'rgba(220, 38, 38, 0.32)'
              : sp.spriteKey === 'bastion_pillar_ward'
                ? 'rgba(251, 191, 36, 0.36)'
                : 'rgba(20, 184, 166, 0.30)';
            ctx.beginPath();
            ctx.ellipse(sc.x, sc.y + 1, 14 * sp.scale, 6 * sp.scale, 0, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.drawImage(spr, Math.round(sc.x - dw / 2), Math.round(sc.y - dh + 4), dw, Math.max(4, dh));
          ctx.restore();
        }
      } else if (item.kind === 'partner') {
        this._drawSpriteActor(
          ctx,
          item.data,
          this.partnerDef.spriteKey,
          this.partnerDef.variant,
          Math.round(55 * RENDER_SCALE * item.data.scale),
          true,
          '#f5c542'
        );
      } else if (item.kind === 'minion') {
        const sk = item.data;
        const skSc = this.worldToScreen(sk.x, sk.y);
        const skSizePx = Math.round(50 * RENDER_SCALE * (sk.scale || 1));
        if (sk.isColossus || (sk.frenzyTimer || 0) > 0) {
          ctx.save();
          ctx.imageSmoothingEnabled = false;
          const pulse = 0.65 + Math.sin(this.time * 8 + sk.x) * 0.25;
          if (sk.isColossus) {
            // Command rune ring beneath Bone Colossus
            this._drawAuraEllipse(
              ctx,
              skSc,
              0.78,
              'rgba(13, 148, 136, 0.20)',
              `rgba(94, 234, 212, ${(0.72 * pulse).toFixed(3)})`
            );
          }
          if ((sk.frenzyTimer || 0) > 0) {
            // Grave Frenzy active aura ring + orbiting cyan speed sparks
            const rx = sk.isColossus ? 28 : 17;
            const ry = sk.isColossus ? 13 : 8;
            ctx.strokeStyle = `rgba(94, 234, 212, ${(0.88 * pulse).toFixed(3)})`;
            ctx.lineWidth = sk.isColossus ? 2.4 : 1.8;
            ctx.beginPath();
            ctx.ellipse(skSc.x, skSc.y, rx, ry, 0, 0, Math.PI * 2);
            ctx.stroke();
            for (let k = 0; k < 2; k++) {
              const a = this.time * 7.5 + k * Math.PI + sk.y;
              const sx = skSc.x + Math.cos(a) * rx;
              const sy = skSc.y + Math.sin(a) * ry - 6;
              ctx.fillStyle = '#ccfbf1';
              ctx.fillRect(Math.round(sx) - 1, Math.round(sy) - 2, 3, 3);
            }
          }
          ctx.restore();
        }
        this._drawSpriteActor(
          ctx,
          sk,
          sk.spriteKey || 'skeleton',
          'base',
          skSizePx,
          true,
          sk.isColossus ? '#5eead4' : '#2dd4bf'
        );
        // Empowered Bone Colossus spectral shield ward halo & shield bar
        if (sk.isColossus && (sk.shield || 0) > 0) {
          ctx.save();
          ctx.imageSmoothingEnabled = false;
          const shAng = this.time * 3.2;
          ctx.strokeStyle = 'rgba(153, 246, 228, 0.72)';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(skSc.x, skSc.y - Math.round(skSizePx * 0.48), 24, shAng, shAng + Math.PI * 1.1);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(skSc.x, skSc.y - Math.round(skSizePx * 0.48), 24, shAng + Math.PI, shAng + Math.PI * 2.1);
          ctx.stroke();
          // Compact cyan shield bar above Colossus
          const bw = 34;
          const bx = skSc.x - bw / 2;
          const by = skSc.y - skSizePx - 11;
          const shFrac = Math.min(1, sk.shield / Math.max(1, sk.maxHp * 0.45));
          ctx.fillStyle = '#042f2e';
          ctx.fillRect(bx - 1, by - 1, bw + 2, 4);
          ctx.fillStyle = '#99f6e4';
          ctx.fillRect(bx, by, Math.max(2, Math.round(bw * shFrac)), 2);
          ctx.restore();
        }
      } else if (item.kind === 'enemy') {
        this._drawEnemyActor(ctx, item.data);
      } else if (item.kind === 'npc') {
        const npc = item.data;
        const sc = this.worldToScreen(npc.x, npc.y);
        const isNearby = nearestNpc === npc;
        const isHovered = this.hoveredNpc === npc;
        ctx.save();
        ctx.imageSmoothingEnabled = false;
        drawCompositeNpc(ctx, npc, sc.x, sc.y, this.time, isNearby, isHovered, {
          avoidRects: npcAvoidRects,
          canvasHeight: ctx.canvas?.height,
        });
        ctx.restore();
      } else if (item.kind === 'edge_portal') {
        const ex = item.data;
        const sc = this.worldToScreen(ex.x, ex.y);
        ctx.save();
        ctx.imageSmoothingEnabled = false;
        drawEdgePortalVisual(ctx, ex, sc.x, sc.y, this.time, 'pillars');
        const label = `[${ex.direction}] ${ex.label}`;
        const labelY = Math.round(sc.y - 48 * RENDER_SCALE);
        ctx.font = 'bold 10px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const tw = ctx.measureText(label).width;
        const pw = Math.round(tw + 12);
        const ph = 16;
        const px = Math.round(sc.x - pw / 2);
        const py = Math.round(labelY - ph / 2);
        ctx.fillStyle = 'rgba(9, 11, 16, 0.82)';
        ctx.fillRect(px, py, pw, ph);
        ctx.strokeStyle = 'rgba(251, 191, 36, 0.65)';
        ctx.lineWidth = 1;
        ctx.strokeRect(px + 0.5, py + 0.5, pw - 1, ph - 1);
        ctx.fillStyle = '#fef08a';
        ctx.fillText(label, sc.x, labelY + 0.5);
        ctx.restore();
      }
    }

    if (this.nearbyDen && !this.activeDenContext) {
      const den = this.nearbyDen;
      const sc = this.worldToScreen(den.x, den.y);
      const isCleared = this.clearedDens.has(den.id);
      const prompt = isCleared ? 'CLEARED DEN [G / CLICK]' : 'ENTER DEN [G / CLICK]';
      const py = Math.round(sc.y - 42 * RENDER_SCALE);
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const tw = ctx.measureText(prompt).width;
      const pw = Math.round(tw + 14);
      const ph = 18;
      const px = Math.round(sc.x - pw / 2);
      const boxY = Math.round(py - ph / 2);
      ctx.fillStyle = 'rgba(9, 11, 16, 0.88)';
      ctx.fillRect(px, boxY, pw, ph);
      ctx.strokeStyle = isCleared ? 'rgba(74, 222, 128, 0.85)' : 'rgba(249, 115, 22, 0.9)';
      ctx.lineWidth = 1;
      ctx.strokeRect(px + 0.5, boxY + 0.5, pw - 1, ph - 1);
      ctx.fillStyle = isCleared ? '#86efac' : '#fed7aa';
      ctx.fillText(prompt, sc.x, py + 0.5);
      ctx.restore();
    }
  },

  _drawObstacle(ctx, obs, layer = 'full', obsDepth = null, playerDepth = 0, playerBodyRect = null) {
    const sc = this.worldToScreen(obs.x, obs.y);
    const prop = obs.mood ? obs : { ...obs, mood: this.currentZone?.mood || 'hub' };

    let alpha = 1;
    if (layer !== 'base' && playerBodyRect && obsDepth != null) {
      const obsBounds = getObstacleScreenBounds(obs, sc.x, sc.y);
      if (obsBounds) {
        const isOccluding = isPlayerOccludedByObstacle(
          playerDepth,
          playerBodyRect,
          obsDepth,
          obsBounds
        );
        alpha = updateObstacleOcclusionAlpha(obs, isOccluding, this._lastDt);
      }
    }

    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha *= alpha;
    drawPixelProp(ctx, prop, sc.x, sc.y, this.time, {
      layer,
      connections: this.wallConnections,
    });
    ctx.restore();

    if (layer !== 'base' && obs.maxHp > 0 && obs.destructibleHp < obs.maxHp) {
      const barW = 28;
      const barH = 4;
      const pct = Math.max(0, obs.destructibleHp / obs.maxHp);
      const bx = Math.round(sc.x - barW / 2);
      const by = Math.round(sc.y - 46);
      ctx.fillStyle = '#090b10';
      ctx.fillRect(bx - 1, by - 1, barW + 2, barH + 2);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(bx, by, Math.round(barW * pct), barH);
    }
  },

  _drawIsoPillar(ctx, pil) {
    const sc = this.worldToScreen(pil.x, pil.y);
    drawPixelProp(
      ctx,
      {
        ...pil,
        w: (pil.halfW ?? 0.65) * 2,
        h: (pil.halfH ?? 0.65) * 2,
        kind: 'pillar',
        mood: this.currentZone?.mood || 'hub',
      },
      sc.x,
      sc.y,
      this.time
    );
  },

  _renderInspectorOverlays(ctx) {
    const insp = this.debugInspector;
    if (
      !insp.hitboxes &&
      !insp.spawns &&
      !insp.destructibles &&
      !insp.secrets &&
      !insp.bossSpots &&
      !insp.dens &&
      !insp.enemyMeta
    ) {
      return;
    }

    ctx.save();
    ctx.font = 'bold 9px monospace';
    ctx.textAlign = 'center';

    if (insp.hitboxes) {
      for (const obs of this.obstacles) {
        if (obs.destroyed) continue;
        const stroke = obs.blocksMovement ? '#38bdf8' : '#f59e0b';
        if (obs.radius != null) {
          const sc = this.worldToScreen(obs.x, obs.y);
          this._drawAuraEllipse(ctx, sc, obs.radius, 'rgba(56, 189, 248, 0.12)', stroke);
        } else {
          this._drawIsoRect(ctx, obs.x, obs.y, obs.w, obs.h, 'rgba(56, 189, 248, 0.1)', stroke, 1.5, false);
        }
        const sc = this.worldToScreen(obs.x, obs.y);
        ctx.fillStyle = '#e0f2fe';
        ctx.fillText(`M:${obs.blocksMovement ? 1 : 0} P:${obs.blocksProjectiles ? 1 : 0} H:${obs.coverHeight}`, sc.x, sc.y + 12);
      }

      if (this.player) {
        const psc = this.worldToScreen(this.player.x, this.player.y);
        this._drawAuraEllipse(ctx, psc, 0.38, 'rgba(74, 222, 128, 0.12)', '#4ade80');
      }
      for (const e of this.enemies) {
        const esc = this.worldToScreen(e.x, e.y);
        const hitR = getEnemyHitRadius(e);
        this._drawAuraEllipse(ctx, esc, hitR, 'rgba(248, 113, 113, 0.14)', '#f87171');
        const box = getEnemyScreenHitbox(e, esc.x, esc.y, this.time);
        ctx.strokeStyle = 'rgba(251, 191, 36, 0.55)';
        ctx.lineWidth = 1;
        ctx.strokeRect(Math.round(box.left), Math.round(box.top), Math.round(box.width), Math.round(box.height));
      }
    }

    if (insp.spawns) {
      for (const sp of this.spawnPoints) {
        const sc = this.worldToScreen(sp.x, sp.y);
        this._drawAuraEllipse(ctx, sc, sp.radius, 'rgba(192, 132, 252, 0.1)', '#c084fc');
        const active = sp._activeIds ? sp._activeIds.size : 0;
        ctx.fillStyle = '#e9d5ff';
        ctx.fillText(`${sp.label} (${active}/${sp.count})`, sc.x, sc.y - 8);
        ctx.fillStyle = '#c084fc';
        ctx.fillText(sp.enemyIds.join(', '), sc.x, sc.y + 4);
      }
    }

    if (insp.destructibles) {
      for (const obs of this.obstacles) {
        if (obs.maxHp <= 0) continue;
        const sc = this.worldToScreen(obs.x, obs.y);
        const stateLabel = obs.destroyed ? 'DESTROYED' : `INTACT ${obs.destructibleHp}/${obs.maxHp}`;
        const col = obs.destroyed ? '#94a3b8' : '#fbbf24';
        this._drawIsoRect(ctx, obs.x, obs.y, obs.w, obs.h, 'rgba(251, 191, 36, 0.12)', col, 1.5, obs.destroyed);
        ctx.fillStyle = col;
        ctx.fillText(stateLabel, sc.x, sc.y - 14);
      }
    }

    if (insp.secrets) {
      for (const sec of this.secretZones) {
        const col = sec.discovered ? '#4ade80' : '#f472b6';
        this._drawIsoRect(ctx, sec.x, sec.y, sec.w, sec.h, 'rgba(244, 114, 182, 0.14)', col, 2, true);
        const sc = this.worldToScreen(sec.x, sec.y);
        ctx.fillStyle = col;
        ctx.fillText(`${sec.label} [${sec.discovered ? 'DISCOVERED' : 'HIDDEN'}]`, sc.x, sc.y - 6);
        if (sec.hint) {
          ctx.fillStyle = '#fbcfe8';
          ctx.fillText(sec.hint, sc.x, sc.y + 6);
        }
      }
    }

    if (insp.bossSpots) {
      for (const spot of this.candidateBossSpots) {
        const sc = this.worldToScreen(spot.x, spot.y);
        const isAnchor = Boolean(spot.isAnchor);
        this._drawAuraEllipse(
          ctx,
          sc,
          spot.radius || 1.8,
          isAnchor ? 'rgba(248, 113, 113, 0.18)' : 'rgba(148, 163, 184, 0.1)',
          isAnchor ? '#f87171' : '#94a3b8'
        );
        ctx.fillStyle = isAnchor ? '#fde047' : '#cbd5e1';
        ctx.fillText(isAnchor ? `BOSS ANCHOR (${this.bossAnchor?.label || 'BOSS'})` : spot.label, sc.x, sc.y - 10);
      }
    }

    if (insp.dens) {
      for (const den of this.dens) {
        const sc = this.worldToScreen(den.x, den.y);
        this._drawAuraEllipse(ctx, sc, den.radius || 1.9, 'rgba(245, 158, 11, 0.12)', '#f59e0b');
        ctx.fillStyle = '#fde68a';
        ctx.fillText(`${den.label} [${(den.lineagePool || []).join(',')}]`, sc.x, sc.y - 12);
      }
    }

    if (insp.enemyMeta) {
      for (const e of this.enemies) {
        const sc = this.worldToScreen(e.x, e.y);
        const mods = e.modifierLabels?.length ? ` ${e.modifierLabels.join(',')}` : '';
        const tag = `R${e.originRingIndex ?? e.originMapIndex ?? '?'}→R${e.currentRingIndex ?? e.currentMapIndex ?? '?'} S${(e.stageIndex ?? 0) + 1}${mods}`;
        ctx.fillStyle = e.eliteRank === 'apex' || e.isExtremeOutlier
          ? '#fb7185'
          : e.isElite
            ? '#fbbf24'
            : e.isBoss
              ? '#fde047'
              : '#bae6fd';
        ctx.fillText(tag, sc.x, sc.y - Math.round(55 * (e.scale || 1)) - 14);
      }
    }

    ctx.restore();
  },

  _computeMotionPose(actor) {
    let rawState = actor.motionState;
    if (!rawState) {
      if (actor.hitFlash > 0) {
        rawState = 'hit';
      } else if ((actor.stunTimer || 0) > 0) {
        rawState = 'stun';
      } else if (actor.activeTelegraph || actor.motionType === 'windup') {
        rawState = 'windup';
      } else if (actor.castRaiseTimer > 0) {
        rawState = 'cast';
      } else if (actor.motionTimer > 0) {
        const dur = actor.motionDur > 0 ? actor.motionDur : 0.28;
        const t = Math.max(0, Math.min(1, 1 - actor.motionTimer / dur));
        rawState = t < 0.25 ? 'windup' : t < 0.72 ? 'strike' : 'recover';
      } else if (actor.lungeTimer > 0) {
        rawState = 'strike';
      } else if (actor.dashTimer > 0) {
        rawState = 'dash';
      } else if (actor.walkPhase > 0) {
        rawState = 'walk';
      } else {
        rawState = 'idle';
      }
    }

    const state = rawState === 'move' ? 'walk' : rawState === 'hitstun' ? 'hit' : rawState;
    const pose = computeHeroPose({ ...actor, state }, this.time);

    if (actor.spinTimer > 0 && actor.spinType === 'roll') {
      pose.bodyRot = (1 - actor.spinTimer / 0.24) * Math.PI * 2;
      pose.sx = 1;
      pose.sy = 1;
    }

    return pose;
  },

  _drawEnemyActor(ctx, e) {
    const lungeFrac = e.lungeTimer > 0 ? Math.sin((e.lungeTimer / 0.16) * Math.PI) : 0;
    const sc = this.worldToScreen(
      e.x + (e.lungeX || 0) * lungeFrac + (e.shakeX || 0),
      e.y + (e.lungeY || 0) * lungeFrac
    );
    const pose = this._computeMotionPose(e);

    ctx.save();
    ctx.imageSmoothingEnabled = false;
    if (e.isElite && !e.isBoss) {
      const isApex = e.eliteRank === 'apex' || e.isExtremeOutlier;
      this._drawAuraEllipse(
        ctx,
        sc,
        isApex ? 0.72 : 0.58,
        isApex ? 'rgba(244, 63, 94, 0.18)' : 'rgba(251, 191, 36, 0.16)',
        isApex ? 'rgba(251, 113, 133, 0.72)' : 'rgba(251, 191, 36, 0.65)'
      );
    }
    if ((e.soulMarkedTimer || 0) > 0) {
      const pulse = 0.65 + Math.sin(this.time * 7.5 + e.id) * 0.25;
      this._drawAuraEllipse(
        ctx,
        sc,
        e.isBoss ? 0.92 : 0.56,
        'rgba(20, 184, 166, 0.16)',
        `rgba(94, 234, 212, ${(0.82 * pulse).toFixed(3)})`
      );
    }
    drawCompositeEnemy(ctx, e, sc.x, sc.y, this.time, {
      pose,
      zHeight: e.zHeight || 0,
      showHpBar: true,
      barColor: e.chillTimer > 0 ? '#6ce3ff' : '#e64855',
      isTarget: e.id === this.lockedTargetId || e.id === this.hoveredEnemy?.id,
    });
    if ((e.soulMarkedTimer || 0) > 0) {
      const markSpr = getVfxSprite('death_brand_mark');
      const bob = Math.sin(this.time * 6.5 + e.id) * 2.5;
      const headOffset = Math.round((e.isBoss ? 92 : 66) * (e.scale || 1));
      ctx.globalAlpha = Math.min(1, e.soulMarkedTimer * 1.4);
      ctx.drawImage(markSpr, Math.round(sc.x - 10), Math.round(sc.y - headOffset - 16 + bob), 20, 20);
    }
    ctx.restore();
  },

  _drawSpriteActor(ctx, actor, spriteKey, variant, sizePx, showHpBar, barColor, isPlayerClass = false) {
    const lungeDur = actor.lungeDur || 0.16;
    const lungeFrac = actor.lungeTimer > 0 ? Math.sin((actor.lungeTimer / lungeDur) * Math.PI) : 0;
    const sc = this.worldToScreen(
      actor.x + (actor.lungeX || 0) * lungeFrac + (actor.shakeX || 0),
      actor.y + (actor.lungeY || 0) * lungeFrac
    );

    const pose = this._computeMotionPose(actor);
    const poseInput = {
      ...actor,
      ...pose,
      state: pose.state,
      t: pose.t,
    };
    const drawOptions = {
      x: sc.x,
      y: sc.y,
      sizePx,
      time: this.time,
      flip: Boolean(actor.flip),
      stealth: actor.stealthTimer > 0,
      zHeight: actor.zHeight || 0,
      hitFlash: actor.hitFlash > 0,
      entity: isPlayerClass ? actor : null,
    };

    ctx.save();
    ctx.imageSmoothingEnabled = false;
    if (isPlayerClass) {
      drawHeroArticulated(ctx, spriteKey, poseInput, this.equipment, drawOptions);
    } else {
      drawCompanionArticulated(ctx, spriteKey, poseInput, drawOptions);
    }
    ctx.restore();

    if (showHpBar && actor.hp < actor.maxHp) {
      const bw = 34;
      const bh = 4;
      const bx = sc.x - bw / 2;
      const by = sc.y - sizePx - 6;
      ctx.fillStyle = '#090b10';
      ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
      ctx.fillStyle = barColor;
      ctx.fillRect(bx, by, Math.max(0, Math.round(bw * (actor.hp / actor.maxHp))), bh);
    }
  },

  _renderSlashesAndProjectiles(ctx) {
    for (const s of this.slashes) {
      if (!s || s.life <= 0 || !Number.isFinite(s.radius) || s.radius <= 0) continue;
      const sc = this.worldToScreen(s.x, s.y);
      const t = 1 - s.life / s.maxLife;
      const halfSpan = (s.span || 2.0) / 2;
      const isoDx = Math.cos(s.angle) - Math.sin(s.angle);
      const isoDy = (Math.cos(s.angle) + Math.sin(s.angle)) * 0.5;
      const screenAng = Math.atan2(isoDy, isoDx);
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.globalAlpha = Math.max(0, 1 - t * 0.92);

      if (s.slashStyle === 'whirlwind') {
        // Dual counter-phased forged-steel, crimson & ember whirlwind blades
        const spinSprite = getVfxSprite('slash_spin_arc');
        const rot = screenAng + t * Math.PI * 2.8;
        const dw = Math.round(s.radius * 40);
        const dh = Math.round(s.radius * 20);
        for (let pass = 0; pass < 2; pass++) {
          ctx.save();
          ctx.translate(sc.x, sc.y - 16);
          ctx.rotate(rot + pass * Math.PI);
          ctx.scale(1, 0.72);
          ctx.drawImage(spinSprite, -dw / 2, -dh / 2 - 12, dw, dh);
          ctx.restore();
        }
        ctx.strokeStyle = 'rgba(244, 63, 94, 0.68)';
        ctx.lineWidth = 5 * (1 - t * 0.55);
        ctx.beginPath();
        ctx.ellipse(sc.x, sc.y - 14, s.radius * 28, s.radius * 14, 0, rot + Math.PI, rot + Math.PI * 2.35);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255, 159, 67, 0.85)';
        ctx.lineWidth = 3.6 * (1 - t * 0.55);
        ctx.beginPath();
        ctx.ellipse(sc.x, sc.y - 14, s.radius * 25, s.radius * 12.5, 0, rot, rot + Math.PI * 1.45);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.82)';
        ctx.lineWidth = 1.6 * (1 - t * 0.6);
        ctx.beginPath();
        ctx.ellipse(sc.x, sc.y - 14, s.radius * 25, s.radius * 12.5, 0, rot + 0.35, rot + Math.PI * 0.95);
        ctx.stroke();
      } else if (s.slashStyle === 'steel_cleave') {
        const spr = getVfxSprite('slash_steel_cleave');
        const sweepRot = screenAng + Math.PI / 2 + (s.flip ? 0.35 - t * 0.7 : -0.35 + t * 0.7);
        const dw = Math.round(s.radius * 34);
        const dh = Math.round(s.radius * 19);
        ctx.save();
        ctx.translate(sc.x, sc.y - 16);
        ctx.rotate(sweepRot);
        ctx.drawImage(spr, Math.round(-dw / 2), Math.round(-dh * 0.85), dw, dh);
        ctx.restore();
      } else if (s.slashStyle === 'savage_execute') {
        // Twin crossed crimson guillotine X-cleave + white-hot crimson flash arcs
        const spr = getVfxSprite('slash_savage_execute');
        const dw = Math.round(s.radius * 41);
        const dh = Math.round(s.radius * 26);
        for (let pass = 0; pass < 2; pass++) {
          const offsetAng = pass === 0 ? -0.42 + t * 0.25 : 0.42 - t * 0.25;
          ctx.save();
          ctx.translate(sc.x, sc.y - 16);
          ctx.rotate(screenAng + Math.PI / 2 + offsetAng);
          if (pass === 1) ctx.scale(-1, 1);
          ctx.globalAlpha = Math.max(0, (1 - t) * 0.62);
          ctx.strokeStyle = '#e11d48';
          ctx.lineWidth = 5.5;
          ctx.beginPath();
          ctx.arc(0, 4, Math.round(dw * 0.44), -Math.PI * 0.82, -Math.PI * 0.18);
          ctx.stroke();
          ctx.globalAlpha = Math.max(0, 1 - t * 0.88);
          ctx.drawImage(spr, Math.round(-dw / 2), Math.round(-dh * 0.88), dw, dh);
          ctx.restore();
        }
      } else if (s.slashStyle === 'earthshatter') {
        const spr = getVfxSprite('slash_earthshatter');
        const dw = Math.round(s.radius * 39);
        const dh = Math.round(s.radius * 23);
        ctx.save();
        ctx.translate(sc.x, sc.y - 10);
        ctx.rotate(screenAng + Math.PI / 2);
        // Molten amber-gold seismic shock-arc behind Earthshatter slam
        ctx.globalAlpha = Math.max(0, (1 - t) * 0.64);
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 6.5;
        ctx.beginPath();
        ctx.arc(0, 4, Math.round(dw * 0.44), -Math.PI * 0.82, -Math.PI * 0.18);
        ctx.stroke();
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(0, 4, Math.round(dw * 0.44), -Math.PI * 0.78, -Math.PI * 0.22);
        ctx.stroke();
        ctx.globalAlpha = Math.max(0, 1 - t * 0.86);
        ctx.drawImage(spr, Math.round(-dw / 2), Math.round(-dh * 0.82), dw, dh);
        ctx.restore();
      } else if (s.slashStyle === 'bow_fan') {
        const spr = getVfxSprite('slash_bow_fan');
        const dw = Math.round(s.radius * 36);
        const dh = Math.round(s.radius * 18);
        ctx.save();
        ctx.translate(sc.x, sc.y - 48);
        ctx.rotate(screenAng + Math.PI / 2);
        // Emerald-gold wind-release arc behind Split Volley's bow fan
        ctx.globalAlpha = Math.max(0, (1 - t) * 0.56);
        ctx.strokeStyle = '#4ade80';
        ctx.lineWidth = 4.5;
        ctx.beginPath();
        ctx.arc(0, 4, Math.round(dw * 0.42), -Math.PI * 0.82, -Math.PI * 0.18);
        ctx.stroke();
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(0, 4, Math.round(dw * 0.42), -Math.PI * 0.76, -Math.PI * 0.24);
        ctx.stroke();
        ctx.globalAlpha = Math.max(0, 1 - t * 0.86);
        ctx.drawImage(spr, Math.round(-dw / 2), Math.round(-dh * 0.85), dw, dh);
        ctx.restore();
      } else if (s.slashStyle === 'pack_claw') {
        const spr = getVfxSprite('slash_pack_claw');
        const dw = Math.round(s.radius * 32);
        const dh = Math.round(s.radius * 20);
        ctx.save();
        ctx.translate(sc.x, sc.y - 24);
        ctx.rotate(screenAng + Math.PI / 2 + t * 0.4);
        // Spectral beast claw backing swipe matching Falcon / Wolf / Bear tint
        ctx.globalAlpha = Math.max(0, (1 - t) * 0.54);
        ctx.strokeStyle = s.color || '#34d399';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(0, 4, Math.round(dw * 0.40), -Math.PI * 0.80, -Math.PI * 0.20);
        ctx.stroke();
        ctx.globalAlpha = Math.max(0, 1 - t * 0.86);
        ctx.drawImage(spr, Math.round(-dw / 2), Math.round(-dh * 0.7), dw, dh);
        ctx.restore();
      } else if (s.slashStyle === 'solar_mace') {
        const spr = getVfxSprite('slash_solar_mace');
        const sweepRot = screenAng + Math.PI / 2 + (s.flip ? 0.34 - t * 0.68 : -0.34 + t * 0.68);
        const dw = Math.round(s.radius * 35);
        const dh = Math.round(s.radius * 20);
        ctx.save();
        ctx.translate(sc.x, sc.y - 15);
        ctx.rotate(sweepRot);
        ctx.drawImage(spr, Math.round(-dw / 2), Math.round(-dh * 0.85), dw, dh);
        ctx.restore();
      } else if (s.slashStyle === 'solar_hammer') {
        const spr = getVfxSprite('slash_solar_hammer');
        const sweepRot = screenAng + Math.PI / 2 + (s.flip ? 0.26 - t * 0.52 : -0.26 + t * 0.52);
        const dw = Math.round(s.radius * 41);
        const dh = Math.round(s.radius * 24);
        ctx.save();
        ctx.translate(sc.x, sc.y - 15);
        ctx.rotate(sweepRot);
        // Radiant white-gold shockwave halo behind Solar Hammer's heavy mace arc
        ctx.globalAlpha = Math.max(0, (1 - t) * 0.58);
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(0, 4, Math.round(dw * 0.44), -Math.PI * 0.82, -Math.PI * 0.18);
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(0, 4, Math.round(dw * 0.44), -Math.PI * 0.78, -Math.PI * 0.22);
        ctx.stroke();
        ctx.globalAlpha = Math.max(0, 1 - t * 0.85);
        ctx.drawImage(spr, Math.round(-dw / 2), Math.round(-dh * 0.84), dw, dh);
        ctx.restore();
      } else if (s.slashStyle === 'twin_fang') {
        const spr = getVfxSprite('slash_twin_fang');
        const sweepRot = screenAng + Math.PI / 2 + (s.flip ? 0.38 - t * 0.76 : -0.38 + t * 0.76);
        const dw = Math.round(s.radius * 34);
        const dh = Math.round(s.radius * 19);
        ctx.save();
        ctx.translate(sc.x, sc.y - 15);
        ctx.rotate(sweepRot);
        if (s.flip) ctx.scale(-1, 1);
        ctx.drawImage(spr, Math.round(-dw / 2), Math.round(-dh * 0.85), dw, dh);
        ctx.restore();
      } else if (s.slashStyle === 'shadow_cross') {
        const spr = getVfxSprite('slash_shadow_cross');
        const dw = Math.round(s.radius * 39);
        const dh = Math.round(s.radius * 24);
        for (let pass = 0; pass < 2; pass++) {
          const offsetAng = pass === 0 ? -0.36 + t * 0.24 : 0.36 - t * 0.24;
          ctx.save();
          ctx.translate(sc.x, sc.y - 15);
          ctx.rotate(screenAng + Math.PI / 2 + offsetAng);
          if (pass === 1) ctx.scale(-1, 1);
          // Razor crimson-violet shadow streak backing behind X-cross slash
          ctx.globalAlpha = Math.max(0, (1 - t) * 0.62);
          ctx.strokeStyle = pass === 0 ? '#f43f5e' : '#a855f7';
          ctx.lineWidth = 4.6;
          ctx.beginPath();
          ctx.arc(0, 4, Math.round(dw * 0.43), -Math.PI * 0.80, -Math.PI * 0.20);
          ctx.stroke();
          ctx.globalAlpha = Math.max(0, 1 - t * 0.86);
          ctx.drawImage(spr, Math.round(-dw / 2), Math.round(-dh * 0.84), dw, dh);
          ctx.restore();
        }
      } else if (s.slashStyle === 'soul_scythe') {
        const spr = getVfxSprite('slash_soul_scythe');
        const sweepRot = screenAng + Math.PI / 2 + (s.flip ? 0.32 - t * 0.64 : -0.32 + t * 0.64);
        const dw = Math.round(s.radius * 38);
        const dh = Math.round(s.radius * 22);
        ctx.save();
        ctx.translate(sc.x, sc.y - 14);
        ctx.rotate(sweepRot);
        if (s.flip) ctx.scale(-1, 1);
        ctx.drawImage(spr, Math.round(-dw / 2), Math.round(-dh * 0.84), dw, dh);
        ctx.restore();
      } else if (s.slashStyle === 'holy_cleave') {
        const spr = getVfxSprite('slash_holy_cleave');
        const sweepRot = screenAng + Math.PI / 2 + (s.flip ? 0.34 - t * 0.68 : -0.34 + t * 0.68);
        const dw = Math.round(s.radius * 36);
        const dh = Math.round(s.radius * 20);
        ctx.save();
        ctx.translate(sc.x, sc.y - 15);
        ctx.rotate(sweepRot);
        if (s.flip) ctx.scale(-1, 1);
        ctx.drawImage(spr, Math.round(-dw / 2), Math.round(-dh * 0.85), dw, dh);
        ctx.restore();
      } else if (s.slashStyle === 'shield_bash') {
        const spr = getVfxSprite('slash_shield_bash');
        const expand = 0.88 + t * 0.26;
        const dw = Math.round(s.radius * 37 * expand);
        const dh = Math.round(s.radius * 24 * expand);
        ctx.save();
        ctx.translate(sc.x, sc.y - 14);
        ctx.rotate(screenAng + Math.PI / 2);
        // Expanding golden-azure impact shockwave arc behind shield wave
        ctx.strokeStyle = 'rgba(253, 224, 71, 0.72)';
        ctx.lineWidth = Math.max(1.5, 4.5 * (1 - t * 0.65));
        ctx.beginPath();
        ctx.arc(0, 6, Math.round(dw * 0.48), -Math.PI * 0.85, -Math.PI * 0.15);
        ctx.stroke();
        ctx.drawImage(spr, Math.round(-dw / 2), Math.round(-dh * 0.86), dw, dh);
        if (t < 0.42) {
          const crossSpr = getVfxSprite('retribution_burst_cross');
          const cSz = Math.round(28 * (1 - t * 0.5));
          ctx.globalAlpha *= 0.85;
          ctx.drawImage(crossSpr, Math.round(-cSz / 2), Math.round(-dh * 0.56 - cSz / 2), cSz, cSz);
        }
        ctx.restore();
      } else {
        if (s.spinBurst) {
          const spinSprite = getVfxSprite('slash_spin_arc');
          if (spinSprite) {
            const rot = s.angle + t * Math.PI * 2;
            const dw = Math.round(s.radius * 32);
            const dh = Math.round(s.radius * 16);
            ctx.save();
            ctx.translate(sc.x, sc.y - 12);
            ctx.rotate(rot);
            ctx.drawImage(spinSprite, -dw / 2, -dh / 2, dw, dh);
            ctx.restore();
          }
        }
        ctx.strokeStyle = s.color;
        ctx.lineWidth = 6 * (1 - t * 0.45);
        ctx.beginPath();
        ctx.ellipse(sc.x, sc.y - 12, s.radius * 22, s.radius * 12, 0, s.angle - halfSpan, s.angle + halfSpan);
        ctx.stroke();
        if (s.colorEnd) {
          ctx.strokeStyle = s.colorEnd;
          ctx.lineWidth = 2.5 * (1 - t * 0.5);
          ctx.beginPath();
          ctx.ellipse(sc.x, sc.y - 12, s.radius * 19, s.radius * 10, 0, s.angle - halfSpan * 0.85, s.angle + halfSpan * 0.85);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    for (const l of this.lightnings) {
      const b = this.worldToScreen(l.x2, l.y2);
      if (l.skyBeam) {
        const frac = Math.max(0, Math.min(1, l.life / (l.maxLife || 0.4)));
        const w = (l.width || 24) * (0.45 + frac * 0.75);
        const topY = b.y - 320;
        ctx.save();
        ctx.imageSmoothingEnabled = false;
        ctx.globalAlpha = Math.min(1, frac * 1.35);
        // Outer warm amber aura shaft
        ctx.fillStyle = 'rgba(245, 158, 11, 0.32)';
        ctx.fillRect(Math.round(b.x - w), Math.round(topY), Math.round(w * 2), Math.round(b.y - topY + 6));
        // Mid solar golden pillar
        ctx.fillStyle = l.color || '#fde047';
        ctx.fillRect(Math.round(b.x - w * 0.52), Math.round(topY), Math.round(w * 1.04), Math.round(b.y - topY + 4));
        // Blinding white core beam
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(Math.round(b.x - w * 0.22), Math.round(topY), Math.max(2, Math.round(w * 0.44)), Math.round(b.y - topY + 2));
        // Ground sunburst cross flare
        const flareR = w * 1.15;
        ctx.fillStyle = '#fef9c3';
        ctx.fillRect(Math.round(b.x - flareR), Math.round(b.y - 2), Math.round(flareR * 2), 4);
        ctx.fillRect(Math.round(b.x - 3), Math.round(b.y - flareR * 0.55), 6, Math.round(flareR * 1.1));
        ctx.restore();
        continue;
      }
      const a = l.skyBolt ? { x: b.x + (Math.random() - 0.5) * 22, y: b.y - 165 } : this.worldToScreen(l.x1, l.y1);
      ctx.save();
      ctx.strokeStyle = l.skyBolt ? '#38bdf8' : '#7dd3fc';
      ctx.lineWidth = l.skyBolt ? 3.4 : 2.5;
      ctx.beginPath();
      ctx.moveTo(a.x, l.skyBolt ? a.y : a.y - 14);
      const segs = l.skyBolt ? 6 : 4;
      for (let i = 1; i < segs; i++) {
        const f = i / segs;
        ctx.lineTo(
          a.x + (b.x - a.x) * f + (Math.random() - 0.5) * (l.skyBolt ? 18 : 16),
          (l.skyBolt ? a.y : a.y - 14) + ((l.skyBolt ? b.y : b.y - 14) - (l.skyBolt ? a.y : a.y - 14)) * f + (Math.random() - 0.5) * 10
        );
      }
      ctx.lineTo(b.x, l.skyBolt ? b.y - 4 : b.y - 14);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = l.skyBolt ? 1.5 : 1;
      ctx.stroke();
      ctx.restore();
    }

    for (const t of this.tethers) {
      const a = this.worldToScreen(t.x1, t.y1);
      const b = this.worldToScreen(t.x2, t.y2);
      const alpha = Math.max(0, t.life / t.maxLife);
      const prog = 1 - alpha;
      const ax = a.x;
      const ay = a.y - 16;
      const bx = b.x;
      const by = b.y - 10;
      const cx = (ax + bx) * 0.5;
      const cy = (ay + by) * 0.5 - 22;
      ctx.save();
      ctx.lineCap = 'round';
      if (t.style === 'soul_siphon' || t.style === 'holy_ricochet' || t.style === 'arcane_pact') {
        const isHoly = t.style === 'holy_ricochet';
        const isArcane = t.style === 'arcane_pact';
        // Glowing double-layer curved ribbon + animated energy beads racing from a -> b
        ctx.globalAlpha = alpha * 0.48;
        ctx.strokeStyle = t.color || (isHoly ? '#f59e0b' : isArcane ? '#a855f7' : '#2dd4bf');
        ctx.lineWidth = isHoly ? 7.0 : 6.5;
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.quadraticCurveTo(cx, cy, bx, by);
        ctx.stroke();

        ctx.globalAlpha = alpha * 0.94;
        ctx.strokeStyle = isHoly ? '#fef9c3' : isArcane ? '#f5d0fe' : '#ccfbf1';
        ctx.lineWidth = isHoly ? 2.4 : 2.0;
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.quadraticCurveTo(cx, cy, bx, by);
        ctx.stroke();

        // Three glowing pixel energy beads racing along the curve
        for (let k = 0; k < 3; k++) {
          const u = (prog * 1.35 + k * 0.31) % 1;
          const inv = 1 - u;
          const px = inv * inv * ax + 2 * inv * u * cx + u * u * bx;
          const py = inv * inv * ay + 2 * inv * u * cy + u * u * by;
          ctx.globalAlpha = alpha;
          ctx.fillStyle = isHoly ? '#fde047' : isArcane ? '#e879f9' : '#5eead4';
          ctx.fillRect(Math.round(px) - 3, Math.round(py) - 3, 6, 6);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(Math.round(px) - 1, Math.round(py) - 1, 2, 2);
        }
      } else if (t.style === 'blood_chain') {
        // Jagged crimson-ivory marrow lightning arc
        const segs = 5;
        const pts = [{ x: ax, y: ay }];
        for (let k = 1; k < segs; k++) {
          const f = k / segs;
          const jag = Math.sin(this.time * 48 + k * 2.7 + ax) * 9;
          pts.push({
            x: ax + (bx - ax) * f + jag * 0.65,
            y: ay + (by - ay) * f - Math.sin(f * Math.PI) * 16 + jag * 0.45,
          });
        }
        pts.push({ x: bx, y: by });
        ctx.globalAlpha = alpha * 0.55;
        ctx.strokeStyle = t.color || '#ef4444';
        ctx.lineWidth = 6;
        ctx.beginPath();
        pts.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
        ctx.stroke();
        ctx.globalAlpha = alpha * 0.95;
        ctx.strokeStyle = '#fee2e2';
        ctx.lineWidth = 2;
        ctx.stroke();
      } else {
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = t.color;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.lineTo(cx, cy - 2);
        ctx.lineTo(bx, by + 4);
        ctx.stroke();
      }
      ctx.restore();
    }

    renderProjectiles(ctx, this.projectiles, (wx, wy) => this.worldToScreen(wx, wy), this.time);
  },

  _renderParticlesAndFloatText(ctx) {
    renderParticlesAndFloatText(
      ctx,
      this.particles,
      this.floatTexts,
      (wx, wy) => this.worldToScreen(wx, wy),
      this.time
    );
  }

  // --- Input Helpers ---
};
