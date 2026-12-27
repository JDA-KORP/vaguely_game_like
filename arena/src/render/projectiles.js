/**
 * Projectile, Particle & Floating Combat Text Renderer
 *
 * Pure Canvas 2D render module extracted from ArenaEngine.
 * Renders directional pixel projectiles (quiver-matched arrows, daggers,
 * spinning hatchets, sunlances, icicles, arcane/necro bolts), arrow-rain
 * drops, sprite/pixel particles, and floating combat numbers.
 */

import { getVfxSprite } from '../vfxSprites.js';

export function renderProjectiles(ctx, projectiles, worldToScreen, time) {
  for (const pr of projectiles) {
    const sc = worldToScreen(pr.x, pr.y);
    const isoDx = pr.vx - pr.vy;
    const isoDy = (pr.vx + pr.vy) * 0.5;
    const ang = Math.atan2(isoDy, isoDx);

    // Tapered directional pixel motion trail (sleek line for arrows, pixel pips for spells)
    if (pr.trail && pr.trail.length > 1) {
      ctx.save();
      if (pr.icon === 'arrow') {
        if (pr.isSnipe) {
          // Blazing sonic rail-beam streak + wind chevrons for Piercing Snipe
          const first = worldToScreen(pr.trail[0].x, pr.trail[0].y);
          ctx.lineCap = 'round';
          ctx.globalAlpha = 0.45;
          ctx.strokeStyle = '#4ade80';
          ctx.lineWidth = 7;
          ctx.beginPath();
          ctx.moveTo(first.x, first.y - 16);
          ctx.lineTo(sc.x, sc.y - 16);
          ctx.stroke();
          ctx.globalAlpha = 0.85;
          ctx.strokeStyle = '#fef08a';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(first.x, first.y - 16);
          ctx.lineTo(sc.x, sc.y - 16);
          ctx.stroke();
          ctx.globalAlpha = 0.95;
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(first.x, first.y - 16);
          ctx.lineTo(sc.x, sc.y - 16);
          ctx.stroke();
        } else {
          ctx.strokeStyle = pr.trailColor || pr.color;
          ctx.lineCap = 'butt';
          for (let t = 1; t < pr.trail.length; t++) {
            const p0 = worldToScreen(pr.trail[t - 1].x, pr.trail[t - 1].y);
            const p1 = worldToScreen(pr.trail[t].x, pr.trail[t].y);
            const frac = t / pr.trail.length;
            ctx.globalAlpha = frac * 0.42;
            ctx.lineWidth = Math.max(1, Math.round(2.2 * frac));
            ctx.beginPath();
            ctx.moveTo(p0.x, p0.y - 16);
            ctx.lineTo(p1.x, p1.y - 16);
            ctx.stroke();
          }
        }
      } else {
        for (let t = 0; t < pr.trail.length; t++) {
          const pt = worldToScreen(pr.trail[t].x, pr.trail[t].y);
          const frac = (t + 1) / pr.trail.length;
          ctx.globalAlpha = frac * 0.55;
          ctx.fillStyle = pr.trailColor || pr.color;
          const sz = Math.max(2, Math.round(6 * frac));
          ctx.fillRect(pt.x - Math.floor(sz / 2), pt.y - 16 - Math.floor(sz / 2), sz, sz);
        }
      }
      ctx.restore();
    }

    let spriteKey = 'bolt_violet';
    let drawW = 24;
    let drawH = 24;
    let rot = ang;

    if (pr.icon === 'arrow') {
      spriteKey = pr.arrowSpriteKey || 'arrow_emerald';
      drawW = pr.isSnipe ? 44 : 36;
      drawH = pr.isSnipe ? 11 : 9;
    } else if (pr.icon === 'dagger') {
      spriteKey = 'dagger';
      drawW = 26;
      drawH = 26;
    } else if (pr.icon === 'axe' || pr.icon === 'axe_rending') {
      const isRending = pr.icon === 'axe_rending';
      spriteKey = isRending ? 'axe_rending' : 'axe';
      drawW = isRending ? 34 : 30;
      drawH = isRending ? 34 : 30;
      rot = time * (isRending ? 28 : 24);
      // Spinning motion-blur arc around thrown axe
      ctx.save();
      ctx.globalAlpha = isRending ? 0.8 : 0.65;
      ctx.strokeStyle = isRending ? '#f43f5e' : '#e2e8f0';
      ctx.lineWidth = isRending ? 4 : 3;
      ctx.beginPath();
      ctx.arc(sc.x, sc.y - 16, isRending ? 17 : 15, rot, rot + Math.PI * 1.25);
      ctx.stroke();
      if (isRending) {
        ctx.globalAlpha = 0.7;
        ctx.strokeStyle = '#fecdd3';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(sc.x, sc.y - 16, 15, rot + 0.35, rot + Math.PI * 0.95);
        ctx.stroke();
      }
      ctx.restore();
    } else if (pr.icon === 'sunlance') {
      spriteKey = 'sunlance';
      drawW = 28;
      drawH = 28;
    } else if (pr.icon === 'icicle') {
      spriteKey = 'icicle';
      drawW = 28;
      drawH = 28;
      ctx.save();
      ctx.globalAlpha = 0.55;
      ctx.strokeStyle = '#a5f3fc';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(sc.x - isoDx * 1.4, sc.y - 16 - isoDy * 1.4);
      ctx.lineTo(sc.x, sc.y - 16);
      ctx.stroke();
      ctx.restore();
    } else if (pr.icon === 'hex_orb') {
      spriteKey = 'hex_orb';
      drawW = 24;
      drawH = 24;
      rot = ang;
    } else if (pr.icon === 'lightning') {
      spriteKey = 'lightning_orb';
      drawW = 26;
      drawH = 26;
      rot = time * 18;
      ctx.save();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(sc.x - isoDx * 2.8, sc.y - 16 - isoDy * 2.8);
      ctx.lineTo(sc.x - isoDx * 1.5 + Math.sin(time * 42) * 6, sc.y - 18 - isoDy * 1.5);
      ctx.lineTo(sc.x - isoDx * 0.6 - Math.cos(time * 38) * 5, sc.y - 14 - isoDy * 0.6);
      ctx.lineTo(sc.x, sc.y - 16);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.3;
      ctx.stroke();
      ctx.restore();
    } else {
      spriteKey = pr.color === '#2dd4bf' ? 'bolt_teal' : 'bolt_violet';
    }

    const spr = getVfxSprite(spriteKey);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.translate(sc.x, sc.y - 16);
    ctx.rotate(rot);
    ctx.drawImage(spr, Math.round(-drawW / 2), Math.round(-drawH / 2), drawW, drawH);
    ctx.restore();
  }
}

export function renderParticlesAndFloatText(ctx, particles, floatTexts, worldToScreen, time) {
  for (const pt of particles) {
    const sc = worldToScreen(pt.x, pt.y);
    const py = Math.round(sc.y - pt.z * 18);
    if (pt.isArrowDrop) {
      // Ground shadow pip
      ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
      ctx.fillRect(sc.x - 4, sc.y - 2, 8, 3);
      // Angled downward pixel arrow sprite matching equipped quiver
      const spr = getVfxSprite(pt.arrowSpriteKey || 'arrow_emerald');
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.translate(sc.x, py);
      ctx.rotate(Math.PI / 2 - 0.16);
      ctx.drawImage(spr, -17, -4, 34, 9);
      ctx.restore();
    } else if (pt.isArrowStick) {
      // Pinned arrow embedded in turf after Raining Volley impact
      const spr = getVfxSprite(pt.arrowSpriteKey || 'arrow_emerald');
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.globalAlpha = Math.max(0, Math.min(1, pt.life * 2.2));
      ctx.translate(sc.x, sc.y - 7);
      ctx.rotate(Math.PI / 2 - 0.24 + (pt.tilt || 0));
      ctx.drawImage(spr, -14, -4, 28, 8);
      ctx.restore();
    } else if (pt.spriteKey) {
      const spr = getVfxSprite(pt.spriteKey);
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.translate(sc.x, py);
      ctx.rotate(time * 14 + pt.vx);
      ctx.drawImage(spr, -12, -12, 24, 24);
      ctx.restore();
    } else {
      ctx.fillStyle = pt.color;
      ctx.fillRect(sc.x - 2, py - 2, 4, 4);
    }
  }

  ctx.font = 'bold 12px ui-monospace, Consolas, monospace';
  ctx.textAlign = 'center';
  for (const ft of floatTexts) {
    const sc = worldToScreen(ft.x, ft.y);
    ctx.save();
    ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
    ctx.fillStyle = '#090b10';
    ctx.fillText(ft.text, sc.x + 1, Math.round(sc.y - 26 - ft.rise) + 1);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, sc.x, Math.round(sc.y - 26 - ft.rise));
    ctx.restore();
  }
}
