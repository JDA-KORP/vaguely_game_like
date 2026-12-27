/**
 * Pre-baked Offscreen Pixel-Art VFX Sprite Atlas (20x20 to 26x26, 1px #1b141a Outlines)
 * High-contrast highlights, rendered with imageSmoothingEnabled = false.
 */

import arrowEmeraldUrl from '../assets/sprites/projectiles/arrow_emerald.png';
import arrowPyroUrl from '../assets/sprites/projectiles/arrow_pyro.png';
import arrowCryoUrl from '../assets/sprites/projectiles/arrow_cryo.png';
import arrowVenomUrl from '../assets/sprites/projectiles/arrow_venom.png';
import arrowArcaneUrl from '../assets/sprites/projectiles/arrow_arcane.png';
import arrowHolyUrl from '../assets/sprites/projectiles/arrow_holy.png';

const OUTLINE_RGB = [27, 20, 26]; // #1b141a
const atlas = new Map();
const arrowSpriteUrls = Object.freeze({
  arrow: arrowEmeraldUrl,
  arrow_emerald: arrowEmeraldUrl,
  arrow_pyro: arrowPyroUrl,
  arrow_cryo: arrowCryoUrl,
  arrow_venom: arrowVenomUrl,
  arrow_arcane: arrowArcaneUrl,
  arrow_holy: arrowHolyUrl,
});
const arrowImageCache = new Map();

function warmArrowSprites() {
  if (typeof Image === 'undefined') return;
  for (const [key, url] of Object.entries(arrowSpriteUrls)) {
    if (arrowImageCache.has(key)) continue;
    const img = new Image();
    const entry = { img, loaded: false, failed: false };
    arrowImageCache.set(key, entry);
    img.onload = () => {
      entry.loaded = true;
    };
    img.onerror = () => {
      entry.failed = true;
    };
    img.src = url;
  }
}

export const ARROW_STYLES = Object.freeze({
  emerald: Object.freeze({ key: 'arrow_emerald', color: '#4ade80', trailColor: '#bbf7d0' }),
  pyro: Object.freeze({ key: 'arrow_pyro', color: '#f97316', trailColor: '#fde047' }),
  cryo: Object.freeze({ key: 'arrow_cryo', color: '#38bdf8', trailColor: '#bae6fd' }),
  venom: Object.freeze({ key: 'arrow_venom', color: '#22c55e', trailColor: '#bef264' }),
  arcane: Object.freeze({ key: 'arrow_arcane', color: '#c084fc', trailColor: '#f5d0fe' }),
  holy: Object.freeze({ key: 'arrow_holy', color: '#facc15', trailColor: '#fef9c3' }),
});

/**
 * Resolves the arrow sprite & trail palette matching the player's equipped Quiver
 * (falling back to Bow elemental style if no quiver is equipped).
 */
export function resolveArrowStyleForEquipment(equipment) {
  const quiver = equipment?.OffHand?.subtype === 'Quiver' ? equipment.OffHand : null;
  const src = quiver || (equipment?.MainHand?.subtype === 'Bow' ? equipment.MainHand : null);
  if (!src) return ARROW_STYLES.emerald;
  const variant = String(src.variant || '').toLowerCase();
  const text = `${src.name || ''} ${src.tags || ''}`.toLowerCase();

  if (variant === 'pyro' || /ember|flame|blaz|fire|pyro|inferno|magma|burn/.test(text)) {
    return ARROW_STYLES.pyro;
  }
  if (variant === 'cryo' || /frost|glaci|ice|cryo|chilling|storm|lightn/.test(text)) {
    return ARROW_STYLES.cryo;
  }
  if (variant === 'venom' || /venom|viper|poison|toxic|plague|acid|blight/.test(text)) {
    return ARROW_STYLES.venom;
  }
  if (variant === 'holy' || /holy|hallow|sun|dawn|sanctum|radiant|divine/.test(text)) {
    return ARROW_STYLES.holy;
  }
  if (variant === 'arcane' || /arcane|void|shadow|astral|razor|night|eldritch/.test(text)) {
    return ARROW_STYLES.arcane;
  }
  return ARROW_STYLES.emerald;
}

function bakeSprite(w, h, drawFn) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingEnabled = false;
  const px = (x, y, pw, ph, col) => {
    ctx.fillStyle = col;
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(pw), Math.round(ph));
  };
  drawFn(px);

  // 1px #1b141a outline pass
  const img = ctx.getImageData(0, 0, w, h);
  const src = img.data;
  const out = new Uint8ClampedArray(src);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      if (src[idx + 3] > 0) continue;
      const neighbor =
        (x > 0 && src[idx - 4 + 3] > 0) ||
        (x < w - 1 && src[idx + 4 + 3] > 0) ||
        (y > 0 && src[idx - w * 4 + 3] > 0) ||
        (y < h - 1 && src[idx + w * 4 + 3] > 0);
      if (neighbor) {
        out[idx] = OUTLINE_RGB[0];
        out[idx + 1] = OUTLINE_RGB[1];
        out[idx + 2] = OUTLINE_RGB[2];
        out[idx + 3] = 255;
      }
    }
  }
  ctx.putImageData(new ImageData(out, w, h), 0, 0);
  return c;
}

export function initVfxAtlas() {
  warmArrowSprites();
  if (atlas.size > 0) return atlas;

  // 1. Sleek fallback Pixel Arrow (32x10) while PNG image warms up
  atlas.set('arrow', bakeSprite(32, 10, (px) => {
    px(1, 2, 5, 2, '#16a34a');
    px(2, 3, 4, 1, '#4ade80');
    px(1, 6, 5, 2, '#16a34a');
    px(2, 6, 4, 1, '#4ade80');
    px(3, 4, 21, 2, '#784824');
    px(3, 4, 21, 1, '#b87a46');
    px(23, 2, 3, 6, '#94a3b8');
    px(26, 3, 3, 4, '#cbd5e1');
    px(29, 4, 2, 2, '#f8fafc');
  }));

  // 2. Pixel Skull (22x22): Ivory skull, dark sockets/teeth + glowing teal eyes
  atlas.set('skull', bakeSprite(22, 22, (px) => {
    px(4, 3, 14, 11, '#f1f5f9');
    px(3, 6, 16, 7, '#e2e8f0');
    px(6, 14, 10, 5, '#cbd5e1');
    px(6, 4, 10, 2, '#ffffff'); // cranium highlight
    // Deep dark sockets + bright teal glint
    px(5, 8, 4, 4, '#0f172a');
    px(13, 8, 4, 4, '#0f172a');
    px(6, 9, 2, 2, '#2dd4bf');
    px(14, 9, 2, 2, '#2dd4bf');
    // Nasal + jaw teeth
    px(10, 12, 2, 3, '#334155');
    px(7, 16, 2, 3, '#334155');
    px(10, 16, 2, 3, '#334155');
    px(13, 16, 2, 3, '#334155');
  }));

  // 3. Pixel Femur Bone (22x22)
  atlas.set('bone', bakeSprite(22, 22, (px) => {
    px(3, 4, 5, 5, '#f1f5f9');
    px(5, 2, 4, 4, '#cbd5e1');
    px(6, 7, 10, 8, '#e2e8f0');
    px(7, 8, 8, 3, '#ffffff');
    px(14, 13, 5, 5, '#f1f5f9');
    px(13, 15, 4, 4, '#cbd5e1');
  }));

  // 4. Pixel Throwing Hatchet (24x24): Long oak haft + broad curved steel blade
  atlas.set('axe', bakeSprite(24, 24, (px) => {
    px(9, 3, 3, 18, '#7c4a2d');
    px(10, 3, 2, 18, '#b47b4e'); // haft highlight
    px(11, 4, 8, 9, '#64748b');  // blade base
    px(13, 3, 7, 10, '#cbd5e1'); // steel curve
    px(17, 4, 4, 8, '#f8fafc');  // bright cutting edge
    px(20, 5, 2, 6, '#ffffff');  // razor glint
    px(7, 5, 3, 5, '#475569');   // pommel/poll
  }));

  // 5. Pixel Throwing Dagger (24x24): Tapered steel blade, crimson crossguard, dark hilt
  atlas.set('dagger', bakeSprite(24, 24, (px) => {
    px(2, 10, 6, 4, '#334155');   // dark hilt
    px(8, 7, 2, 10, '#be123c');   // crimson crossguard
    px(10, 9, 9, 6, '#94a3b8');   // blade shadow
    px(10, 9, 9, 3, '#e2e8f0');   // blade bevel
    px(18, 10, 4, 4, '#f8fafc');  // tapered point
    px(21, 11, 2, 2, '#ffffff');  // razor glint
  }));

  // 6. Pixel Bear Trap Open (26x26) & Closed/Snapped (26x26)
  atlas.set('trap_open', bakeSprite(26, 26, (px) => {
    px(3, 7, 20, 12, '#475569');
    px(6, 9, 14, 8, '#0f172a');
    // Open toothed steel jaws
    px(4, 5, 18, 3, '#94a3b8');
    px(4, 18, 18, 3, '#94a3b8');
    px(6, 7, 3, 3, '#f8fafc');
    px(11, 7, 4, 3, '#f8fafc');
    px(17, 7, 3, 3, '#f8fafc');
    px(6, 16, 3, 3, '#f8fafc');
    px(11, 16, 4, 3, '#f8fafc');
    px(17, 16, 3, 3, '#f8fafc');
    // Glowing orange trigger plate
    px(10, 11, 6, 4, '#f97316');
    px(11, 12, 4, 2, '#fde047');
  }));

  atlas.set('trap_closed', bakeSprite(26, 26, (px) => {
    px(4, 9, 18, 8, '#64748b');
    px(6, 11, 14, 4, '#f8fafc');
    px(8, 10, 10, 3, '#f43f5e'); // blood snap highlight
  }));

  // 7. Faceted Violet Crystal Bolt (20x20) & Soul-Teal Bolt (20x20)
  atlas.set('bolt_violet', bakeSprite(20, 20, (px) => {
    px(3, 6, 6, 8, '#7e22ce');
    px(6, 4, 8, 12, '#a855f7');
    px(9, 5, 7, 10, '#e9d5ff');
    px(13, 7, 5, 6, '#ffffff');
  }));

  atlas.set('bolt_teal', bakeSprite(20, 20, (px) => {
    px(3, 6, 6, 8, '#0f766e');
    px(6, 4, 8, 12, '#14b8a6');
    px(9, 5, 7, 10, '#99f6e4');
    px(13, 7, 5, 6, '#ffffff');
  }));

  // 8. Radiant Winged Gold Spear — Sunlance (22x22)
  atlas.set('sunlance', bakeSprite(22, 22, (px) => {
    px(3, 3, 4, 16, '#fde047'); // radiant wings
    px(2, 9, 13, 4, '#f59e0b'); // gold shaft
    px(11, 6, 6, 10, '#fef08a'); // spearhead
    px(16, 8, 4, 6, '#ffffff'); // bright tip
  }));

  // 9. Jagged Cyan Icicle Shard (20x20)
  atlas.set('icicle', bakeSprite(20, 20, (px) => {
    px(2, 6, 6, 8, '#0891b2');
    px(6, 4, 7, 12, '#22d3ee');
    px(11, 6, 5, 8, '#cffafe');
    px(15, 8, 3, 4, '#ffffff');
  }));

  // 10. Paladin-style Golden Immunity Bubble Dome (48x48)
  atlas.set('immunity_bubble', bakeSprite(48, 48, (px) => {
    const cx = 23.5;
    const cy = 23.5;
    const outerR = 21.5;
    const innerR = 18.5;
    for (let y = 1; y < 47; y++) {
      for (let x = 1; x < 47; x++) {
        const dx = x - cx;
        const dy = y - cy;
        const d = Math.hypot(dx, dy);
        if (d > outerR) continue;
        if (d >= innerR) {
          // Outer golden pixel rim
          if (d >= outerR - 1.2) {
            px(x, y, 1, 1, '#f59e0b');
          } else if (dx + dy < -6) {
            px(x, y, 1, 1, '#fef08a');
          } else {
            px(x, y, 1, 1, '#fde047');
          }
        } else {
          // Translucent interior + subtle hex-grid facets
          const hexCell = ((x + y) % 8 === 0 || (x - y + 48) % 8 === 0) && (x % 4 === 0 || y % 4 === 0);
          if (hexCell) {
            px(x, y, 1, 1, 'rgba(254, 240, 138, 0.55)');
          } else {
            px(x, y, 1, 1, 'rgba(253, 224, 71, 0.22)');
          }
        }
      }
    }
    // Top-left specular highlight & sacred cross glint
    px(11, 9, 5, 2, '#ffffff');
    px(9, 11, 3, 3, '#fef9c3');
    px(10, 14, 2, 2, '#fef08a');
    px(22, 6, 4, 2, '#fef9c3');
    px(23, 5, 2, 4, '#ffffff');
  }));

  // 11. Horizontal Spin Slash Arc — Twisted Strike (36x18)
  atlas.set('slash_spin_arc', bakeSprite(36, 18, (px) => {
    // Sweeping upright horizontal crescent (warm amber -> crimson -> white razor edge)
    for (let x = 2; x < 34; x++) {
      const nx = (x - 17.5) / 16; // -1..1
      const yCurve = Math.round(11 - (1 - nx * nx) * 7);
      const thickness = nx * nx < 0.45 ? 4 : nx * nx < 0.78 ? 3 : 2;
      px(x, yCurve, 1, thickness, '#e64855');
      px(x, yCurve, 1, Math.max(1, thickness - 1), '#ff9f43');
      if (nx > -0.65 && nx < 0.85) {
        px(x, yCurve, 1, 1, '#fef08a');
      }
      if (nx > -0.25 && nx < 0.55) {
        px(x, yCurve, 1, 1, '#ffffff');
      }
    }
    // Trailing motion sparks
    px(3, 12, 2, 1, '#ff9f43');
    px(31, 11, 2, 1, '#ffffff');
  }));

  // 12. Jagged Branching Ground Crack / Fissure — Earthshatter (32x24)
  atlas.set('earthshatter_fissure', bakeSprite(32, 24, (px) => {
    // Main jagged central crack (#090b10 core, #f59e0b rim, #fef08a sparks)
    const spine = [
      [2, 12], [6, 11], [9, 13], [14, 10], [19, 12], [24, 9], [29, 11],
    ];
    for (let i = 0; i < spine.length - 1; i++) {
      const [x0, y0] = spine[i];
      const [x1, y1] = spine[i + 1];
      const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
      for (let s = 0; s <= steps; s++) {
        const t = steps === 0 ? 0 : s / steps;
        const x = Math.round(x0 + (x1 - x0) * t);
        const y = Math.round(y0 + (y1 - y0) * t);
        px(x, y - 1, 2, 1, '#f59e0b');
        px(x, y, 2, 2, '#090b10');
        px(x, y + 2, 1, 1, '#b45309');
      }
    }
    // Upper & lower branching sub-cracks
    const branches = [
      [[9, 11], [11, 7], [13, 4], [16, 3]],
      [[19, 11], [21, 6], [25, 4]],
      [[14, 12], [15, 16], [18, 19], [21, 20]],
      [[9, 13], [7, 17], [5, 19]],
    ];
    for (const br of branches) {
      for (let i = 0; i < br.length - 1; i++) {
        const [x0, y0] = br[i];
        const [x1, y1] = br[i + 1];
        const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
        for (let s = 0; s <= steps; s++) {
          const t = steps === 0 ? 0 : s / steps;
          const x = Math.round(x0 + (x1 - x0) * t);
          const y = Math.round(y0 + (y1 - y0) * t);
          px(x, y, 1, 1, '#090b10');
          px(x + 1, y, 1, 1, '#d97706');
        }
      }
    }
    // Inner ember spark nodes
    px(14, 10, 2, 2, '#fef08a');
    px(24, 9, 2, 1, '#fde047');
    px(11, 7, 1, 1, '#fef08a');
    px(16, 16, 1, 1, '#f59e0b');
  }));

  // 13. Shield / Shoulder Impact Burst — Rush + Bash (28x28)
  atlas.set('rush_bash_impact', bakeSprite(28, 28, (px) => {
    // Crisp steel/gold shoulder-shield shockwave star
    px(10, 6, 8, 16, '#94a3b8');
    px(11, 7, 6, 14, '#e2e8f0');
    px(12, 8, 4, 12, '#ffffff');
    // Golden impact rays
    px(4, 12, 6, 4, '#f59e0b');
    px(18, 12, 6, 4, '#f59e0b');
    px(12, 3, 4, 4, '#fde047');
    px(12, 21, 4, 4, '#fde047');
    // Diagonal shock shards
    px(6, 6, 3, 3, '#e64855');
    px(19, 6, 3, 3, '#e64855');
    px(6, 19, 3, 3, '#fbbf24');
    px(19, 19, 3, 3, '#fbbf24');
    // Core flash
    px(11, 11, 6, 6, '#fef08a');
    px(12, 12, 4, 4, '#ffffff');
  }));

  // 14. Crisp Pixel Stun Ring — Rush + Bash / Earthshatter (26x14)
  atlas.set('stun_ring', bakeSprite(26, 14, (px) => {
    const cx = 12.5;
    const cy = 6.5;
    for (let y = 1; y < 13; y++) {
      for (let x = 1; x < 25; x++) {
        const dx = (x - cx) / 10.5;
        const dy = (y - cy) / 4.2;
        const d = Math.hypot(dx, dy);
        if (d >= 0.78 && d <= 1.05) {
          px(x, y, 1, 1, y < cy ? '#fef08a' : '#f59e0b');
        }
      }
    }
    // 3 orbiting pixel stun stars
    px(3, 5, 2, 2, '#ffffff');
    px(12, 1, 2, 2, '#ffffff');
    px(21, 5, 2, 2, '#ffffff');
  }));

  // 15. Barbed Crimson War-Hatchet — Rending Hatchet (28x28)
  atlas.set('axe_rending', bakeSprite(28, 28, (px) => {
    // Dark oak haft with leather/bone grip bands
    px(10, 3, 4, 21, '#5c341d');
    px(11, 3, 2, 21, '#8c5330');
    px(10, 16, 4, 2, '#1e293b');
    px(10, 20, 4, 2, '#1e293b');
    px(9, 23, 6, 3, '#475569'); // iron pommel
    // Back spike
    px(5, 6, 5, 3, '#64748b');
    px(3, 7, 3, 2, '#cbd5e1');
    // Broad bearded dark-iron blade + blood-crimson honed edge
    px(13, 3, 8, 12, '#334155');
    px(15, 2, 7, 13, '#64748b');
    px(19, 3, 4, 11, '#be123c');
    px(21, 4, 3, 10, '#f43f5e');
    px(23, 5, 2, 8, '#fecdd3'); // razor blood glint
    // Lower hooked beard barb (for yank visual)
    px(16, 14, 5, 4, '#94a3b8');
    px(14, 16, 4, 3, '#f43f5e');
    px(13, 17, 2, 2, '#ffffff');
  }));

  // 16. Orbiting Forged-Iron Spiked Bulwark — Iron Bastion (26x26)
  atlas.set('iron_shield_plate', bakeSprite(26, 26, (px) => {
    // Kite shield body (steel-blue rim + dark forged iron core)
    px(5, 4, 16, 10, '#60a5fa');
    px(6, 14, 14, 4, '#60a5fa');
    px(8, 18, 10, 3, '#3b82f6');
    px(10, 21, 6, 2, '#2563eb');
    // Dark steel face
    px(7, 6, 12, 8, '#1e293b');
    px(8, 14, 10, 3, '#1e293b');
    px(10, 17, 6, 3, '#0f172a');
    // Center iron boss & specular ridge
    px(11, 7, 4, 9, '#93c5fd');
    px(12, 8, 2, 7, '#e0f2fe');
    px(8, 10, 10, 3, '#93c5fd');
    // Razor Thorns spikes protruding on sides & top
    px(2, 8, 3, 3, '#e2e8f0');
    px(1, 9, 2, 1, '#ffffff');
    px(21, 8, 3, 3, '#e2e8f0');
    px(23, 9, 2, 1, '#ffffff');
    px(12, 1, 2, 3, '#ffffff');
    px(12, 23, 2, 2, '#e2e8f0');
  }));

  // 17. Erupting Obsidian/Magma Stone Spike — Earthshatter (26x32)
  atlas.set('earth_spike', bakeSprite(26, 32, (px) => {
    // Broad craggy basalt base
    px(4, 24, 18, 6, '#292524');
    px(6, 18, 14, 8, '#44403c');
    px(8, 12, 10, 8, '#57534e');
    px(10, 6, 6, 8, '#78716c');
    px(12, 2, 3, 5, '#a8a29e');
    // Lit left facet
    px(6, 20, 4, 8, '#78716c');
    px(8, 13, 3, 7, '#a8a29e');
    px(10, 7, 2, 6, '#d6d3d1');
    // Glowing molten amber fracture veins
    px(12, 11, 2, 15, '#d97706');
    px(13, 14, 2, 10, '#f59e0b');
    px(13, 18, 2, 5, '#fef08a');
    px(8, 25, 10, 2, '#f59e0b');
    px(10, 26, 6, 2, '#fde047');
  }));

  // 18. Forged-Steel Heavy Crescent — Iron Cleave (44x24)
  atlas.set('slash_steel_cleave', bakeSprite(44, 24, (px) => {
    for (let x = 3; x < 41; x++) {
      const nx = (x - 21.5) / 19; // -1..1
      const arch = 1 - nx * nx;
      const yTop = Math.round(16 - arch * 12);
      const thick = Math.max(1, Math.round(1 + arch * 5.5));
      px(x, yTop + 1, 1, thick + 1, '#475569'); // dark iron wake
      px(x, yTop, 1, Math.max(1, thick), '#cbd5e1'); // forged steel body
      if (arch > 0.25) {
        px(x, yTop, 1, Math.max(1, Math.floor(thick * 0.45)), '#f8fafc');
      }
      if (arch > 0.55) {
        px(x, yTop, 1, 1, '#ffffff');
      }
    }
    // Forged sparks trailing the tip
    px(37, 13, 2, 2, '#fde047');
    px(39, 16, 2, 1, '#fb923c');
    px(6, 15, 2, 1, '#94a3b8');
  }));

  // 19. Crimson Guillotine Crescent — Savage Execute (48x30)
  atlas.set('slash_savage_execute', bakeSprite(48, 30, (px) => {
    for (let x = 2; x < 46; x++) {
      const nx = (x - 23.5) / 21.5;
      const arch = Math.max(0, 1 - nx * nx);
      const yTop = Math.round(21 - arch * 16);
      const thick = Math.max(2, Math.round(2 + arch * 7.5));
      // Deep crimson wake + jagged serrations
      const jag = (x % 4 === 0) ? 2 : 0;
      px(x, yTop + 2, 1, thick + jag, '#881337');
      px(x, yTop + 1, 1, thick, '#e11d48');
      px(x, yTop, 1, Math.max(1, Math.floor(thick * 0.55)), '#fda4af');
      if (arch > 0.35) {
        px(x, yTop, 1, 2, '#fff1f2');
      }
      if (arch > 0.65) {
        px(x, yTop, 1, 1, '#ffffff');
      }
    }
    // Crimson blood-sparks flying off the arc
    px(41, 16, 3, 2, '#f43f5e');
    px(43, 20, 2, 2, '#fda4af');
    px(5, 19, 2, 2, '#be123c');
  }));

  // 20. Molten Seismic Crescent — Earthshatter (48x28)
  atlas.set('slash_earthshatter', bakeSprite(48, 28, (px) => {
    for (let x = 3; x < 45; x++) {
      const nx = (x - 23.5) / 20.5;
      const arch = Math.max(0, 1 - nx * nx);
      const yTop = Math.round(19 - arch * 14);
      const thick = Math.max(2, Math.round(2 + arch * 6.5));
      px(x, yTop + 2, 1, thick, '#78350f');
      px(x, yTop + 1, 1, Math.max(1, thick - 1), '#d97706');
      px(x, yTop, 1, Math.max(1, Math.floor(thick * 0.5)), '#f59e0b');
      if (arch > 0.4) {
        px(x, yTop, 1, 2, '#fef08a');
      }
      if (arch > 0.7) {
        px(x, yTop, 1, 1, '#ffffff');
      }
    }
  }));

  // 21. Hunter's Mark Target Crest (20x20)
  atlas.set('hunters_mark', bakeSprite(20, 20, (px) => {
    // Diamond/crosshair predator reticle (gold outer + emerald core)
    px(9, 2, 2, 5, '#fde047');
    px(9, 13, 2, 5, '#fde047');
    px(2, 9, 5, 2, '#fde047');
    px(13, 9, 5, 2, '#fde047');
    // Corner diagonal brackets
    px(5, 5, 2, 2, '#4ade80');
    px(13, 5, 2, 2, '#4ade80');
    px(5, 13, 2, 2, '#4ade80');
    px(13, 13, 2, 2, '#4ade80');
    // Center eye pip
    px(8, 8, 4, 4, '#22c55e');
    px(9, 9, 2, 2, '#ffffff');
  }));

  // 22. Emerald Bow-Wind Fan Burst — Split Volley (44x20)
  atlas.set('slash_bow_fan', bakeSprite(44, 20, (px) => {
    for (let x = 3; x < 41; x++) {
      const nx = (x - 21.5) / 19;
      const arch = Math.max(0, 1 - nx * nx);
      const yTop = Math.round(14 - arch * 10);
      const thick = Math.max(1, Math.round(1 + arch * 3.5));
      px(x, yTop + 1, 1, thick, '#16a34a');
      px(x, yTop, 1, Math.max(1, thick - 1), '#4ade80');
      if (arch > 0.4) px(x, yTop, 1, 1, '#dcfce7');
      if (arch > 0.72) px(x, yTop, 1, 1, '#ffffff');
    }
    px(9, 13, 3, 1, '#86efac');
    px(32, 13, 3, 1, '#86efac');
  }));

  // 23. Spectral Beast Claw / Talon Arc — Pack Hunt (40x24)
  atlas.set('slash_pack_claw', bakeSprite(40, 24, (px) => {
    for (let lane = 0; lane < 3; lane++) {
      const yOff = lane * 4;
      for (let x = 3 + lane * 2; x < 37 - lane * 2; x++) {
        const nx = (x - 19.5) / 16;
        const arch = Math.max(0, 1 - nx * nx);
        const y = Math.round(12 + yOff - arch * 9);
        px(x, y + 1, 1, 2, '#0d9488');
        px(x, y, 1, 2, lane === 1 ? '#5eead4' : '#34d399');
        if (arch > 0.55) px(x, y, 1, 1, '#f0fdfa');
      }
    }
  }));

  // 24. Floating Occult Hex Sigil Crest — Witch Hex status (20x20)
  atlas.set('hex_sigil', bakeSprite(20, 20, (px) => {
    // Outer occult diamond rune ring
    px(9, 1, 2, 3, '#c084fc');
    px(9, 16, 2, 3, '#c084fc');
    px(1, 9, 3, 2, '#c084fc');
    px(16, 9, 3, 2, '#c084fc');
    px(4, 4, 2, 2, '#a855f7');
    px(14, 4, 2, 2, '#a855f7');
    px(4, 14, 2, 2, '#a855f7');
    px(14, 14, 2, 2, '#a855f7');
    // Occult witch eye silhouette
    px(5, 8, 10, 4, '#581c87');
    px(6, 7, 8, 6, '#9333ea');
    px(7, 8, 6, 4, '#e879f9');
    // Vertical slit pupil
    px(9, 7, 2, 6, '#1e1b4b');
    px(9, 9, 2, 2, '#ffffff');
  }));

  // 25. Shadow-Hex Orb Projectile — Hex Bolt (20x20)
  atlas.set('hex_orb', bakeSprite(20, 20, (px) => {
    // Trailing shadow wisps
    px(2, 8, 4, 4, '#581c87');
    px(4, 6, 4, 8, '#7e22ce');
    // Main occult violet sphere
    px(7, 4, 8, 12, '#9333ea');
    px(6, 6, 11, 8, '#a855f7');
    px(8, 6, 7, 8, '#e879f9');
    // Bright specular core
    px(10, 8, 4, 4, '#fae8ff');
    px(12, 9, 2, 2, '#ffffff');
    // Swirling sparks
    px(5, 4, 2, 2, '#d8b4fe');
    px(6, 15, 2, 2, '#c084fc');
  }));

  // 26. Crackling Storm Lightning Orb — Conductive Arc (22x22)
  atlas.set('lightning_orb', bakeSprite(22, 22, (px) => {
    // Outer crackling electric halo
    px(7, 3, 8, 16, '#0284c7');
    px(3, 7, 16, 8, '#0284c7');
    px(5, 5, 12, 12, '#38bdf8');
    // Jagged electric arcs shooting out
    px(10, 1, 2, 3, '#bae6fd');
    px(10, 18, 2, 3, '#bae6fd');
    px(1, 10, 3, 2, '#bae6fd');
    px(18, 10, 3, 2, '#bae6fd');
    px(3, 4, 3, 2, '#7dd3fc');
    px(16, 16, 3, 2, '#7dd3fc');
    px(16, 4, 2, 3, '#e0f2fe');
    px(4, 15, 2, 3, '#e0f2fe');
    // Blazing white-cyan plasma core
    px(7, 7, 8, 8, '#bae6fd');
    px(9, 9, 4, 4, '#ffffff');
  }));

  // 27. Erupting Crystalline Ice Spike — Ice Burst (18x28)
  atlas.set('ice_spike', bakeSprite(18, 28, (px) => {
    // Frost base crust
    px(2, 22, 14, 5, '#0e7490');
    px(4, 17, 10, 7, '#06b6d4');
    px(5, 11, 8, 8, '#22d3ee');
    px(7, 5, 5, 8, '#67e8f9');
    px(8, 1, 3, 5, '#cffafe');
    // Bright left crystal facet
    px(5, 13, 3, 10, '#a5f3fc');
    px(7, 6, 2, 8, '#ecfeff');
    px(8, 2, 1, 5, '#ffffff');
    // Dark right shadow facet
    px(11, 15, 3, 9, '#0891b2');
    px(10, 9, 2, 7, '#0e7490');
    // Side mini frost shards
    px(1, 19, 3, 5, '#67e8f9');
    px(14, 20, 3, 4, '#22d3ee');
  }));

  return atlas;
}

export function getVfxSprite(key) {
  if (atlas.size === 0) initVfxAtlas();
  if (key && arrowSpriteUrls[key]) {
    const entry = arrowImageCache.get(key);
    if (entry && entry.loaded && !entry.failed && entry.img.naturalWidth > 0) {
      return entry.img;
    }
    return atlas.get('arrow');
  }
  return atlas.get(key) || atlas.get('bolt_violet');
}
