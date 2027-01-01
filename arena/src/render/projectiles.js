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
    const zOff = pr.zPx ?? 48;
    const isoDx = pr.vx - pr.vy;
    const isoDy = (pr.vx + pr.vy) * 0.5;
    const ang = Math.atan2(isoDy, isoDx);

    // Crisp isometric ground contact shadow so airborne projectiles read cleanly in 3D space
    ctx.fillStyle = 'rgba(0, 0, 0, 0.30)';
    ctx.fillRect(Math.round(sc.x) - 5, Math.round(sc.y) - 1, 10, 3);

    // High-velocity 24K gilded assault rifle ballistic tracer + golden bullet slug
    if (pr.icon === 'bullet_gold') {
      const len = pr.isSnipe ? 52 : 34;
      const tailX = pr.trail && pr.trail.length > 1
        ? worldToScreen(pr.trail[0].x, pr.trail[0].y).x
        : sc.x - Math.cos(ang) * len;
      const tailY = pr.trail && pr.trail.length > 1
        ? worldToScreen(pr.trail[0].x, pr.trail[0].y).y - zOff
        : sc.y - zOff - Math.sin(ang) * len;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      ctx.globalAlpha = 0.45;
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = pr.isSnipe ? 8 : 5;
      ctx.beginPath();
      ctx.moveTo(tailX, tailY);
      ctx.lineTo(sc.x, sc.y - zOff);
      ctx.stroke();
      ctx.globalAlpha = 0.92;
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = pr.isSnipe ? 3.5 : 2.2;
      ctx.beginPath();
      ctx.moveTo((tailX + sc.x) * 0.5, (tailY + sc.y - zOff) * 0.5);
      ctx.lineTo(sc.x, sc.y - zOff);
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = pr.isSnipe ? 1.8 : 1.2;
      ctx.beginPath();
      ctx.moveTo(sc.x - Math.cos(ang) * 10, sc.y - zOff - Math.sin(ang) * 10);
      ctx.lineTo(sc.x, sc.y - zOff);
      ctx.stroke();
      ctx.restore();

      // Crisp 24K golden bullet slug at the nose
      ctx.save();
      ctx.translate(Math.round(sc.x), Math.round(sc.y - zOff));
      ctx.rotate(ang);
      const bw = pr.isSnipe ? 12 : 9;
      const bh = pr.isSnipe ? 4 : 3;
      ctx.fillStyle = '#78350f';
      ctx.fillRect(-Math.floor(bw / 2) - 1, -Math.floor(bh / 2) - 1, bw + 2, bh + 2);
      ctx.fillStyle = '#eab308';
      ctx.fillRect(-Math.floor(bw / 2), -Math.floor(bh / 2), bw, bh);
      ctx.fillStyle = '#fef9c3';
      ctx.fillRect(0, -Math.floor(bh / 2), Math.ceil(bw / 2), Math.max(1, bh - 1));
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(Math.floor(bw / 2) - 1, -1, 2, 2);
      ctx.restore();
      continue;
    }

    // Tapered directional pixel motion trail (sleek line for arrows, glowing ribbon for spells)
    if (pr.trail && pr.trail.length > 1) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      if (pr.icon === 'arrow') {
        if (pr.isSnipe) {
          // Blazing sonic rail-beam streak + wind chevrons for Piercing Snipe
          const first = worldToScreen(pr.trail[0].x, pr.trail[0].y);
          ctx.lineCap = 'round';
          ctx.globalAlpha = 0.42;
          ctx.strokeStyle = '#22c55e';
          ctx.lineWidth = 9.5;
          ctx.beginPath();
          ctx.moveTo(first.x, first.y - zOff);
          ctx.lineTo(sc.x, sc.y - zOff);
          ctx.stroke();
          ctx.globalAlpha = 0.88;
          ctx.strokeStyle = '#fde047';
          ctx.lineWidth = 3.8;
          ctx.beginPath();
          ctx.moveTo(first.x, first.y - zOff);
          ctx.lineTo(sc.x, sc.y - zOff);
          ctx.stroke();
          ctx.globalAlpha = 0.98;
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(first.x, first.y - zOff);
          ctx.lineTo(sc.x, sc.y - zOff);
          ctx.stroke();
          // Sonic wind-ring sparkles along the rail wake
          const midX = (first.x + sc.x) * 0.5;
          const midY = (first.y + sc.y) * 0.5 - zOff;
          const flutter = Math.sin(time * 40 + sc.x * 0.25) * 4.5;
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(Math.round(midX) - 1, Math.round(midY + flutter) - 1, 3, 3);
          ctx.fillStyle = '#86efac';
          ctx.fillRect(Math.round((midX + first.x) * 0.5) - 1, Math.round((midY + first.y - zOff) * 0.5 - flutter) - 1, 3, 3);
        } else {
          // Crisp twin-layer aerodynamic emerald-wind arrow streak
          const first = worldToScreen(pr.trail[0].x, pr.trail[0].y);
          ctx.lineCap = 'round';
          ctx.globalAlpha = 0.34;
          ctx.strokeStyle = pr.trailColor || pr.color;
          ctx.lineWidth = 4.2;
          ctx.beginPath();
          ctx.moveTo(first.x, first.y - zOff);
          ctx.lineTo(sc.x, sc.y - zOff);
          ctx.stroke();
          ctx.strokeStyle = '#dcfce7';
          ctx.lineCap = 'butt';
          for (let t = 1; t < pr.trail.length; t++) {
            const p0 = worldToScreen(pr.trail[t - 1].x, pr.trail[t - 1].y);
            const p1 = worldToScreen(pr.trail[t].x, pr.trail[t].y);
            const frac = t / pr.trail.length;
            ctx.globalAlpha = frac * 0.72;
            ctx.lineWidth = Math.max(1, Math.round(2.0 * frac));
            ctx.beginPath();
            ctx.moveTo(p0.x, p0.y - zOff);
            ctx.lineTo(p1.x, p1.y - zOff);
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
          ctx.fillRect(pt.x - Math.floor(sz / 2), pt.y - zOff - Math.floor(sz / 2), sz, sz);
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
      drawW = pr.isSnipe ? 46 : 36;
      drawH = pr.isSnipe ? 12 : 9;
    } else if (pr.icon === 'dagger' || pr.icon === 'dagger_venom') {
      const isVenom = pr.icon === 'dagger_venom';
      spriteKey = isVenom ? 'dagger_venom' : 'dagger';
      drawW = isVenom ? 29 : 26;
      drawH = isVenom ? 29 : 26;
      if (pr.trail && pr.trail.length > 1) {
        const first = worldToScreen(pr.trail[0].x, pr.trail[0].y);
        ctx.save();
        ctx.lineCap = 'round';
        ctx.globalAlpha = isVenom ? 0.54 : 0.4;
        ctx.strokeStyle = isVenom ? '#16a34a' : '#e2e8f0';
        ctx.lineWidth = isVenom ? 5.8 : 3;
        ctx.beginPath();
        ctx.moveTo(first.x, first.y - zOff);
        ctx.lineTo(sc.x, sc.y - zOff);
        ctx.stroke();
        ctx.globalAlpha = 0.90;
        ctx.strokeStyle = isVenom ? '#86efac' : '#ffffff';
        ctx.lineWidth = isVenom ? 2.2 : 1.4;
        ctx.beginPath();
        ctx.moveTo(first.x, first.y - zOff);
        ctx.lineTo(sc.x, sc.y - zOff);
        ctx.stroke();
        if (isVenom) {
          const midX = (first.x + sc.x) * 0.5;
          const midY = (first.y + sc.y) * 0.5 - zOff;
          const drip = Math.sin(time * 34 + sc.x * 0.22) * 3.5;
          ctx.fillStyle = '#dcfce7';
          ctx.fillRect(Math.round(midX) - 1, Math.round(midY + drip) - 1, 3, 3);
          ctx.fillStyle = '#4ade80';
          ctx.fillRect(Math.round((midX + first.x) * 0.5) - 1, Math.round((midY + first.y - zOff) * 0.5 - drip) - 1, 3, 3);
        }
        ctx.restore();
      }
    } else if (pr.icon === 'axe' || pr.icon === 'axe_rending') {
      const isRending = pr.icon === 'axe_rending';
      spriteKey = isRending ? 'axe_rending' : 'axe';
      drawW = isRending ? 35 : 30;
      drawH = isRending ? 35 : 30;
      rot = time * (isRending ? 28 : 24);
      // Spinning motion-blur arc + crimson-steel flight ribbon around thrown war-axe
      ctx.save();
      ctx.lineCap = 'round';
      if (isRending && pr.trail && pr.trail.length > 1) {
        const first = worldToScreen(pr.trail[0].x, pr.trail[0].y);
        ctx.globalAlpha = 0.44;
        ctx.strokeStyle = '#be123c';
        ctx.lineWidth = 7.5;
        ctx.beginPath();
        ctx.moveTo(first.x, first.y - zOff);
        ctx.lineTo(sc.x, sc.y - zOff);
        ctx.stroke();
        ctx.globalAlpha = 0.85;
        ctx.strokeStyle = '#fda4af';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(first.x, first.y - zOff);
        ctx.lineTo(sc.x, sc.y - zOff);
        ctx.stroke();
      }
      ctx.globalAlpha = isRending ? 0.86 : 0.65;
      ctx.strokeStyle = isRending ? '#f43f5e' : '#e2e8f0';
      ctx.lineWidth = isRending ? 4.4 : 3;
      ctx.beginPath();
      ctx.arc(sc.x, sc.y - zOff, isRending ? 18 : 15, rot, rot + Math.PI * 1.3);
      ctx.stroke();
      if (isRending) {
        ctx.globalAlpha = 0.85;
        ctx.strokeStyle = '#fff1f2';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(sc.x, sc.y - zOff, 15, rot + 0.35, rot + Math.PI * 0.95);
        ctx.stroke();
      }
      ctx.restore();
    } else if (pr.icon === 'sunlance') {
      spriteKey = 'sunlance';
      drawW = 36;
      drawH = 36;
      if (pr.trail && pr.trail.length > 1) {
        const first = worldToScreen(pr.trail[0].x, pr.trail[0].y);
        ctx.save();
        ctx.lineCap = 'round';
        ctx.globalAlpha = 0.44;
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 8.5;
        ctx.beginPath();
        ctx.moveTo(first.x, first.y - zOff);
        ctx.lineTo(sc.x, sc.y - zOff);
        ctx.stroke();
        ctx.globalAlpha = 0.86;
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 3.8;
        ctx.beginPath();
        ctx.moveTo(first.x, first.y - zOff);
        ctx.lineTo(sc.x, sc.y - zOff);
        ctx.stroke();
        ctx.globalAlpha = 0.96;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(first.x, first.y - zOff);
        ctx.lineTo(sc.x, sc.y - zOff);
        ctx.stroke();
        // Trailing white-gold & pearl-sky solar flare flecks along the lance wake
        const midX = (first.x + sc.x) * 0.5;
        const midY = (first.y + sc.y) * 0.5 - zOff;
        const flutter = Math.sin(time * 36 + sc.x * 0.2) * 4.5;
        ctx.globalAlpha = 0.92;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(Math.round(midX - 2), Math.round(midY + flutter - 2), 3, 3);
        ctx.fillStyle = '#bae6fd';
        ctx.fillRect(Math.round((midX + first.x) * 0.5) - 1, Math.round((midY + first.y - zOff) * 0.5 - flutter) - 1, 3, 3);
        ctx.restore();
      }
    } else if (pr.icon === 'icicle') {
      spriteKey = 'icicle';
      drawW = 30;
      drawH = 30;
      ctx.save();
      ctx.lineCap = 'round';
      // Triple-layer glacial frost wake + trailing ice crystal flecks
      ctx.globalAlpha = 0.44;
      ctx.strokeStyle = '#0ea5e9';
      ctx.lineWidth = 6.5;
      ctx.beginPath();
      ctx.moveTo(sc.x - isoDx * 1.9, sc.y - zOff - isoDy * 1.9);
      ctx.lineTo(sc.x, sc.y - zOff);
      ctx.stroke();
      ctx.globalAlpha = 0.85;
      ctx.strokeStyle = '#a5f3fc';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(sc.x - isoDx * 1.45, sc.y - zOff - isoDy * 1.45);
      ctx.lineTo(sc.x, sc.y - zOff);
      ctx.stroke();
      ctx.globalAlpha = 0.96;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(sc.x - isoDx * 0.9, sc.y - zOff - isoDy * 0.9);
      ctx.lineTo(sc.x, sc.y - zOff);
      ctx.stroke();
      const glint = Math.sin(time * 32 + sc.x * 0.25) * 4;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(Math.round(sc.x - isoDx * 1.15) - 1, Math.round(sc.y - zOff - 1 - isoDy * 1.15 + glint), 3, 3);
      ctx.fillStyle = '#67e8f9';
      ctx.fillRect(Math.round(sc.x - isoDx * 1.6) - 1, Math.round(sc.y - zOff - 1 - isoDy * 1.6 - glint * 0.7), 3, 3);
      ctx.restore();
    } else if (pr.icon === 'hex_orb') {
      spriteKey = 'hex_orb';
      drawW = 26;
      drawH = 26;
      rot = ang;
      ctx.save();
      ctx.lineCap = 'round';
      // Wavering violet-magenta occult shadow ribbon behind Hex Bolt
      const wave = Math.sin(time * 30 + sc.y * 0.16) * 4;
      ctx.globalAlpha = 0.46;
      ctx.strokeStyle = '#7e22ce';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(sc.x - isoDx * 2.0, sc.y - zOff - isoDy * 2.0 + wave);
      ctx.lineTo(sc.x - isoDx * 0.95, sc.y - zOff - isoDy * 0.95 - wave * 0.6);
      ctx.lineTo(sc.x, sc.y - zOff);
      ctx.stroke();
      ctx.globalAlpha = 0.88;
      ctx.strokeStyle = '#e879f9';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(sc.x - isoDx * 1.4, sc.y - zOff - isoDy * 1.4 + wave * 0.45);
      ctx.lineTo(sc.x, sc.y - zOff);
      ctx.stroke();
      ctx.fillStyle = '#f5d0fe';
      ctx.fillRect(Math.round(sc.x - isoDx * 1.25) - 1, Math.round(sc.y - zOff - 1 - isoDy * 1.25 - wave * 0.5), 3, 3);
      ctx.restore();
    } else if (pr.icon === 'lightning') {
      spriteKey = 'lightning_orb';
      drawW = 28;
      drawH = 28;
      rot = time * 18;
      ctx.save();
      ctx.lineCap = 'round';
      // Outer cobalt-cyan plasma halo + double jagged crackling tail
      ctx.globalAlpha = 0.52;
      ctx.strokeStyle = '#0284c7';
      ctx.lineWidth = 6.2;
      ctx.beginPath();
      ctx.moveTo(sc.x - isoDx * 2.8, sc.y - zOff - isoDy * 2.8);
      ctx.lineTo(sc.x - isoDx * 1.5 + Math.sin(time * 42) * 6, sc.y - zOff - 2 - isoDy * 1.5);
      ctx.lineTo(sc.x - isoDx * 0.6 - Math.cos(time * 38) * 5, sc.y - zOff + 2 - isoDy * 0.6);
      ctx.lineTo(sc.x, sc.y - zOff);
      ctx.stroke();
      ctx.globalAlpha = 0.92;
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 3.0;
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      // Crackling corona arc around orb
      ctx.globalAlpha = 0.78;
      ctx.strokeStyle = '#bae6fd';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(sc.x, sc.y - zOff, 13, rot, rot + Math.PI * 1.15);
      ctx.stroke();
      ctx.restore();
    } else if (pr.icon === 'soul_bolt') {
      spriteKey = 'soul_bolt';
      drawW = 26;
      drawH = 26;
      rot = ang;
      ctx.save();
      ctx.lineCap = 'round';
      // Wavering spectral teal wisp ribbon behind Soul Bolt
      const wave = Math.sin(time * 28 + sc.x * 0.12) * 3.5;
      ctx.globalAlpha = 0.42;
      ctx.strokeStyle = '#0d9488';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(sc.x - isoDx * 2.1, sc.y - zOff - isoDy * 2.1 + wave);
      ctx.lineTo(sc.x - isoDx * 0.9, sc.y - zOff - isoDy * 0.9 - wave * 0.5);
      ctx.lineTo(sc.x, sc.y - zOff);
      ctx.stroke();
      ctx.globalAlpha = 0.85;
      ctx.strokeStyle = '#5eead4';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(sc.x - isoDx * 1.45, sc.y - zOff - isoDy * 1.45 + wave * 0.5);
      ctx.lineTo(sc.x, sc.y - zOff);
      ctx.stroke();
      ctx.fillStyle = '#ccfbf1';
      ctx.fillRect(Math.round(sc.x - isoDx * 1.35) - 1, Math.round(sc.y - zOff - 1 - isoDy * 1.35 + wave * 0.6), 3, 3);
      ctx.restore();
    } else if (pr.icon === 'bone_spear') {
      spriteKey = 'bone_spear';
      drawW = 40;
      drawH = 16;
      rot = ang;
      if (pr.trail && pr.trail.length > 1) {
        const first = worldToScreen(pr.trail[0].x, pr.trail[0].y);
        ctx.save();
        ctx.lineCap = 'round';
        ctx.globalAlpha = 0.48;
        ctx.strokeStyle = '#14b8a6';
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.moveTo(first.x, first.y - zOff);
        ctx.lineTo(sc.x, sc.y - zOff);
        ctx.stroke();
        ctx.globalAlpha = 0.92;
        ctx.strokeStyle = '#f1f5f9';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(first.x, first.y - zOff);
        ctx.lineTo(sc.x, sc.y - zOff);
        ctx.stroke();
        // Trailing ivory bone-shard flecks & cyan soul sparks along the spear wake
        const midX = (first.x + sc.x) * 0.5;
        const midY = (first.y + sc.y) * 0.5 - zOff;
        const jitter = Math.sin(time * 36 + sc.x) * 4;
        ctx.globalAlpha = 0.85;
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(Math.round(midX - 2), Math.round(midY + jitter - 2), 3, 3);
        ctx.fillStyle = '#5eead4';
        ctx.fillRect(Math.round((midX + first.x) * 0.5), Math.round((midY + first.y - zOff) * 0.5 - jitter), 3, 3);
        ctx.restore();
      }
    } else if (pr.icon === 'bone_arrow') {
      spriteKey = 'bone_arrow';
      drawW = 30;
      drawH = 12;
      rot = ang;
      ctx.save();
      ctx.lineCap = 'round';
      // Crisp spectral-bone streak trail for Skeletal Archer volleys
      ctx.globalAlpha = 0.46;
      ctx.strokeStyle = '#14b8a6';
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.moveTo(sc.x - isoDx * 1.65, sc.y - zOff - isoDy * 1.65);
      ctx.lineTo(sc.x, sc.y - zOff);
      ctx.stroke();
      ctx.globalAlpha = 0.9;
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(sc.x - isoDx * 1.15, sc.y - zOff - isoDy * 1.15);
      ctx.lineTo(sc.x, sc.y - zOff);
      ctx.stroke();
      ctx.restore();
    } else if (pr.icon === 'avenging_shield') {
      spriteKey = 'avenging_shield';
      drawW = 32;
      drawH = 32;
      rot = time * 20;
      ctx.save();
      ctx.lineCap = 'round';
      // Golden-azure ricochet flight ribbon behind the spinning kite shield
      if (pr.trail && pr.trail.length > 1) {
        const first = worldToScreen(pr.trail[0].x, pr.trail[0].y);
        ctx.globalAlpha = 0.42;
        ctx.strokeStyle = '#3b82f6';
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.moveTo(first.x, first.y - zOff);
        ctx.lineTo(sc.x, sc.y - zOff);
        ctx.stroke();
        ctx.globalAlpha = 0.82;
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(first.x, first.y - zOff);
        ctx.lineTo(sc.x, sc.y - zOff);
        ctx.stroke();
      }
      // Golden spinning halo arcs
      ctx.globalAlpha = 0.78;
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 3.6;
      ctx.beginPath();
      ctx.arc(sc.x, sc.y - zOff, 17, rot, rot + Math.PI * 1.35);
      ctx.stroke();
      ctx.globalAlpha = 0.9;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(sc.x, sc.y - zOff, 15, rot + 0.3, rot + Math.PI * 0.9);
      ctx.stroke();
      ctx.restore();
    } else if (pr.icon === 'radiant_lance') {
      spriteKey = 'radiant_lance';
      drawW = 42;
      drawH = 16;
      rot = ang;
      if (pr.trail && pr.trail.length > 1) {
        const first = worldToScreen(pr.trail[0].x, pr.trail[0].y);
        ctx.save();
        ctx.lineCap = 'round';
        // Triple-layer blazing solar lance wake
        ctx.globalAlpha = 0.42;
        ctx.strokeStyle = '#d97706';
        ctx.lineWidth = 9;
        ctx.beginPath();
        ctx.moveTo(first.x, first.y - zOff);
        ctx.lineTo(sc.x, sc.y - zOff);
        ctx.stroke();
        ctx.globalAlpha = 0.82;
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 4.2;
        ctx.beginPath();
        ctx.moveTo(first.x, first.y - zOff);
        ctx.lineTo(sc.x, sc.y - zOff);
        ctx.stroke();
        ctx.globalAlpha = 0.95;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo((first.x + sc.x) * 0.5, (first.y + sc.y) * 0.5 - zOff);
        ctx.lineTo(sc.x, sc.y - zOff);
        ctx.stroke();
        // Trailing golden solar sparks
        const midX = (first.x + sc.x) * 0.5;
        const midY = (first.y + sc.y) * 0.5 - zOff;
        const jitter = Math.sin(time * 34 + sc.x) * 4;
        ctx.globalAlpha = 0.9;
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(Math.round(midX - 2), Math.round(midY + jitter - 2), 3, 3);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(Math.round((midX + first.x) * 0.5), Math.round((midY + first.y - zOff) * 0.5 - jitter), 3, 3);
        ctx.restore();
      }
    } else if (pr.isTomeBolt) {
      spriteKey = 'tome_radiant_bolt';
      drawW = 22;
      drawH = 22;
      rot = time * 10;
      ctx.save();
      ctx.lineCap = 'round';
      const wave = Math.sin(time * 26 + sc.y * 0.18) * 3;
      ctx.globalAlpha = 0.45;
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(sc.x - isoDx * 1.45, sc.y - zOff - isoDy * 1.45 + wave);
      ctx.lineTo(sc.x, sc.y - zOff);
      ctx.stroke();
      ctx.globalAlpha = 0.92;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(sc.x - isoDx * 0.95, sc.y - zOff - isoDy * 0.95 + wave * 0.4);
      ctx.lineTo(sc.x, sc.y - zOff);
      ctx.stroke();
      ctx.fillStyle = '#bae6fd';
      ctx.fillRect(Math.round(sc.x - isoDx * 1.2) - 1, Math.round(sc.y - zOff - 1 - isoDy * 1.2 - wave), 3, 3);
      ctx.restore();
    } else if (
      pr.icon === 'enemy_fire' ||
      pr.icon === 'enemy_frost' ||
      pr.icon === 'enemy_venom' ||
      pr.icon === 'enemy_void'
    ) {
      const py = sc.y - zOff;
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.lineCap = 'round';
      const wave = Math.sin(time * 28 + sc.x * 0.18) * 3.2;

      if (pr.icon === 'enemy_fire') {
        // Blazing enemy fireball with crimson-orange flame wake & hot white core
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.5;
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.moveTo(sc.x - isoDx * 2.1, py - isoDy * 2.1 + wave * 0.4);
        ctx.lineTo(sc.x, py);
        ctx.stroke();
        ctx.globalAlpha = 0.9;
        ctx.strokeStyle = '#fb923c';
        ctx.lineWidth = 3.6;
        ctx.beginPath();
        ctx.moveTo(sc.x - isoDx * 1.4, py - isoDy * 1.4);
        ctx.lineTo(sc.x, py);
        ctx.stroke();
        // Glowing orb core
        ctx.globalAlpha = 0.85;
        ctx.fillStyle = '#f97316';
        ctx.beginPath();
        ctx.arc(sc.x, py, 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(sc.x, py, 4.0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(Math.round(sc.x - 1), Math.round(py - 1), 3, 3);
        ctx.fillStyle = '#fde047';
        ctx.fillRect(Math.round(sc.x - isoDx * 1.35) - 1, Math.round(py - isoDy * 1.35 - wave) - 1, 3, 3);
      } else if (pr.icon === 'enemy_frost') {
        // Jagged enemy frost lance with glacial wake & ice flecks
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.48;
        ctx.strokeStyle = '#0284c7';
        ctx.lineWidth = 6.5;
        ctx.beginPath();
        ctx.moveTo(sc.x - isoDx * 1.9, py - isoDy * 1.9);
        ctx.lineTo(sc.x, py);
        ctx.stroke();
        ctx.globalAlpha = 0.92;
        ctx.strokeStyle = '#bae6fd';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(sc.x - isoDx * 1.3, py - isoDy * 1.3);
        ctx.lineTo(sc.x, py);
        ctx.stroke();
        // Rotated diamond ice crystal head
        ctx.translate(sc.x, py);
        ctx.rotate(ang);
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.moveTo(10, 0);
        ctx.lineTo(0, -4.5);
        ctx.lineTo(-7, 0);
        ctx.lineTo(0, 4.5);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(7, 0);
        ctx.lineTo(0, -2);
        ctx.lineTo(-4, 0);
        ctx.lineTo(0, 2);
        ctx.closePath();
        ctx.fill();
      } else if (pr.icon === 'enemy_venom') {
        // Toxic enemy venom barb / glob with caustic lime drips
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.46;
        ctx.strokeStyle = '#15803d';
        ctx.lineWidth = 6.0;
        ctx.beginPath();
        ctx.moveTo(sc.x - isoDx * 1.85, py - isoDy * 1.85 + wave * 0.35);
        ctx.lineTo(sc.x, py);
        ctx.stroke();
        ctx.globalAlpha = 0.9;
        ctx.strokeStyle = '#a3e635';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(sc.x - isoDx * 1.25, py - isoDy * 1.25);
        ctx.lineTo(sc.x, py);
        ctx.stroke();
        ctx.fillStyle = '#84cc16';
        ctx.fillRect(Math.round(sc.x - isoDx * 1.2) - 1, Math.round(py - isoDy * 1.2 + Math.abs(wave)), 3, 3);
        ctx.translate(sc.x, py);
        ctx.rotate(ang);
        ctx.fillStyle = '#84cc16';
        ctx.beginPath();
        ctx.moveTo(9, 0);
        ctx.lineTo(-4, -4);
        ctx.lineTo(-7, 0);
        ctx.lineTo(-4, 4);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ecfccb';
        ctx.fillRect(-2, -1, 7, 2);
      } else {
        // Swirling abyssal void orb with occult crimson-violet ribbon & glowing eye core
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.5;
        ctx.strokeStyle = '#7e22ce';
        ctx.lineWidth = 7.5;
        ctx.beginPath();
        ctx.moveTo(sc.x - isoDx * 2.1, py - isoDy * 2.1 + wave);
        ctx.lineTo(sc.x - isoDx * 1.0, py - isoDy * 1.0 - wave * 0.6);
        ctx.lineTo(sc.x, py);
        ctx.stroke();
        ctx.globalAlpha = 0.9;
        ctx.strokeStyle = '#e879f9';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(sc.x - isoDx * 1.35, py - isoDy * 1.35 + wave * 0.4);
        ctx.lineTo(sc.x, py);
        ctx.stroke();
        // Dark occult ring + bright magenta core
        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = '#2e1065';
        ctx.beginPath();
        ctx.arc(sc.x, py, 6.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = '#e11d48';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(sc.x, py, 6.8, time * 10, time * 10 + Math.PI * 1.3);
        ctx.stroke();
        ctx.fillStyle = '#f5d0fe';
        ctx.beginPath();
        ctx.arc(sc.x, py, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(Math.round(sc.x - 1), Math.round(py - 1), 2, 2);
      }

      ctx.restore();
      continue;
    } else {
      spriteKey = pr.color === '#2dd4bf' ? 'bolt_teal' : 'bolt_violet';
      // Sleek additive energy wake + pulsing diamond glow for basic Witch/Necro bolts
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      ctx.globalAlpha = 0.42;
      ctx.strokeStyle = pr.color || '#c084fc';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(sc.x - isoDx * 1.8, sc.y - zOff - isoDy * 1.8);
      ctx.lineTo(sc.x, sc.y - zOff);
      ctx.stroke();
      ctx.globalAlpha = 0.88;
      ctx.strokeStyle = pr.trailColor || '#f5d0fe';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(sc.x - isoDx * 1.15, sc.y - zOff - isoDy * 1.15);
      ctx.lineTo(sc.x, sc.y - zOff);
      ctx.stroke();
      ctx.restore();
    }

    // Subtle additive glint halo behind magic/radiant projectiles (no shadowBlur cost)
    const isEnergyProj =
      pr.icon === 'sunlance' ||
      pr.icon === 'radiant_lance' ||
      pr.icon === 'lightning' ||
      pr.icon === 'hex_orb' ||
      pr.icon === 'soul_bolt' ||
      pr.icon === 'icicle' ||
      pr.icon === 'bolt' ||
      pr.isSnipe ||
      pr.isTomeBolt;
    if (isEnergyProj) {
      const pulseR = 9 + Math.sin(time * 24 + sc.x * 0.15) * 2;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.28;
      ctx.fillStyle = pr.color || '#c084fc';
      ctx.beginPath();
      ctx.moveTo(sc.x, sc.y - zOff - pulseR);
      ctx.lineTo(sc.x + pulseR, sc.y - zOff);
      ctx.lineTo(sc.x, sc.y - zOff + pulseR);
      ctx.lineTo(sc.x - pulseR, sc.y - zOff);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    const spr = getVfxSprite(spriteKey);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.translate(sc.x, sc.y - zOff);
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
      // Downward emerald-gold wind streak behind falling volley arrow
      ctx.save();
      ctx.lineCap = 'round';
      ctx.globalAlpha = 0.58;
      ctx.strokeStyle = pt.color || '#86efac';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(sc.x - 5, py - 24);
      ctx.lineTo(sc.x, py);
      ctx.stroke();
      // Angled downward pixel arrow sprite matching equipped quiver
      const spr = getVfxSprite(pt.arrowSpriteKey || 'arrow_emerald');
      ctx.imageSmoothingEnabled = false;
      ctx.globalAlpha = 1;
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
    } else if (pt.isSparkle) {
      const maxL = pt.maxLife || 0.36;
      const frac = Math.max(0, Math.min(1, pt.life / maxL));
      const twinkle = Math.sin(frac * Math.PI) * (0.65 + 0.35 * Math.sin(time * 22 + pt.x * 7 + pt.y * 5));
      const r = Math.max(2, Math.round(2.5 + twinkle * 3.5));
      const ix = Math.round(sc.x);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = Math.min(1, twinkle * 0.92);
      ctx.fillStyle = pt.color;
      // Vertical shimmer tail beneath rising sparkle star
      ctx.fillRect(ix, py + 1, 1, Math.round(r * 1.4));
      // 4-point pixel star arms
      ctx.fillRect(ix - r, py - 1, r * 2 + 1, 2);
      ctx.fillRect(ix - 1, py - r, 2, r * 2 + 1);
      // White-hot twinkling center glint
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(ix - 1, py, 3, 1);
      ctx.fillRect(ix, py - 1, 1, 3);
      ctx.restore();
    } else {
      const maxL = pt.maxLife || 0.45;
      const frac = Math.max(0, Math.min(1, pt.life / maxL));
      const spdSq = (pt.vx || 0) * (pt.vx || 0) + (pt.vy || 0) * (pt.vy || 0);
      ctx.save();
      ctx.globalAlpha = Math.min(1, frac * 1.45);
      if (spdSq > 2.2) {
        // Directional velocity-aligned spark streak for crisp 16-bit hit/explosion energy
        const ivx = (pt.vx - pt.vy) * 1.9;
        const ivy = (pt.vx + pt.vy) * 0.95 - (pt.vz || 0) * 0.9;
        ctx.strokeStyle = pt.color;
        ctx.lineWidth = frac > 0.55 ? 2.4 : 1.6;
        ctx.beginPath();
        ctx.moveTo(sc.x - ivx, py - ivy);
        ctx.lineTo(sc.x + ivx * 0.45, py + ivy * 0.45);
        ctx.stroke();
        if (frac > 0.62) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(Math.round(sc.x) - 1, Math.round(py) - 1, 2, 2);
        }
      } else {
        const sz = frac > 0.5 ? 4 : 3;
        const half = sz >> 1;
        ctx.fillStyle = pt.color;
        ctx.fillRect(Math.round(sc.x) - half, Math.round(py) - half, sz, sz);
        if (frac > 0.72) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(Math.round(sc.x) - 1, Math.round(py) - 1, 2, 2);
        }
      }
      ctx.restore();
    }
  }

  ctx.textAlign = 'center';
  for (const ft of floatTexts) {
    const sc = worldToScreen(ft.x, ft.y);
    const maxL = ft.maxLife || 0.85;
    const age = maxL - ft.life;
    const isCritPop = typeof ft.text === 'string' && ft.text.endsWith('!');
    const popScale = isCritPop
      ? age < 0.14
        ? 1.42 - (age / 0.14) * 0.28
        : 1.14
      : 1.0;
    const drawY = Math.round(sc.y - 26 - ft.rise);
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, (ft.life / maxL) * 1.25));
    ctx.font = isCritPop
      ? '900 13px ui-monospace, Consolas, monospace'
      : 'bold 12px ui-monospace, Consolas, monospace';
    if (popScale !== 1.0) {
      ctx.translate(sc.x, drawY);
      ctx.scale(popScale, popScale);
      ctx.fillStyle = '#090b10';
      ctx.fillText(ft.text, 1, 1);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, 0, 0);
    } else {
      ctx.fillStyle = '#090b10';
      ctx.fillText(ft.text, sc.x + 1, drawY + 1);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, sc.x, drawY);
    }
    ctx.restore();
  }
}
