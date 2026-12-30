/**
 * Pre-baked Offscreen Pixel-Art VFX Sprite Atlas (20x20 to 26x26, 1px #1b141a Outlines)
 * High-contrast highlights, rendered with imageSmoothingEnabled = false.
 */

import arrowEmeraldUrl from '../assets/sprites/projectiles/arrow_emerald.webp';
import arrowPyroUrl from '../assets/sprites/projectiles/arrow_pyro.webp';
import arrowCryoUrl from '../assets/sprites/projectiles/arrow_cryo.webp';
import arrowVenomUrl from '../assets/sprites/projectiles/arrow_venom.webp';
import arrowArcaneUrl from '../assets/sprites/projectiles/arrow_arcane.webp';
import arrowHolyUrl from '../assets/sprites/projectiles/arrow_holy.webp';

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

  // 28. Radiant Sunmace Crescent — Cleric Primary (44x24)
  atlas.set('slash_solar_mace', bakeSprite(44, 24, (px) => {
    for (let x = 3; x < 41; x++) {
      const nx = (x - 21.5) / 19;
      const arch = Math.max(0, 1 - nx * nx);
      const yTop = Math.round(16 - arch * 12);
      const thick = Math.max(1, Math.round(1 + arch * 5.2));
      px(x, yTop + 1, 1, thick + 1, '#d97706');
      px(x, yTop, 1, Math.max(1, thick), '#fbbf24');
      if (arch > 0.25) px(x, yTop, 1, Math.max(1, Math.floor(thick * 0.5)), '#fef08a');
      if (arch > 0.6) px(x, yTop, 1, 1, '#ffffff');
    }
    px(37, 13, 2, 2, '#fef08a');
    px(6, 15, 2, 1, '#f59e0b');
  }));

  // 29. Blazing Solar Hammer Arc — Cleric Solar Hammer (48x28)
  atlas.set('slash_solar_hammer', bakeSprite(48, 28, (px) => {
    for (let x = 2; x < 46; x++) {
      const nx = (x - 23.5) / 21.5;
      const arch = Math.max(0, 1 - nx * nx);
      const yTop = Math.round(20 - arch * 15);
      const thick = Math.max(2, Math.round(2 + arch * 7.2));
      px(x, yTop + 2, 1, thick, '#b45309');
      px(x, yTop + 1, 1, Math.max(1, thick - 1), '#f59e0b');
      px(x, yTop, 1, Math.max(1, Math.floor(thick * 0.55)), '#fde047');
      if (arch > 0.35) px(x, yTop, 1, 2, '#fef9c3');
      if (arch > 0.68) px(x, yTop, 1, 1, '#ffffff');
    }
    // Sunflare trailing sparks
    px(41, 16, 3, 2, '#fde047');
    px(43, 19, 2, 2, '#ffffff');
    px(5, 18, 2, 2, '#f59e0b');
  }));

  // 30. Twin Fang Dagger Crescent — Assassin Primary (44x24)
  atlas.set('slash_twin_fang', bakeSprite(44, 24, (px) => {
    // Sleek dual-layered crimson & razor-silver crescent slash
    for (let x = 3; x < 41; x++) {
      const nx = (x - 21.5) / 19;
      const arch = Math.max(0, 1 - nx * nx);
      const yTop = Math.round(16 - arch * 12);
      const thick = Math.max(1, Math.round(1 + arch * 4.5));
      px(x, yTop + 1, 1, thick + 1, '#9f1239');
      px(x, yTop, 1, Math.max(1, thick), '#fb7185');
      if (arch > 0.22) px(x, yTop, 1, Math.max(1, Math.floor(thick * 0.45)), '#f8fafc');
      if (arch > 0.62) px(x, yTop, 1, 1, '#ffffff');
    }
    // Secondary faint echo blade trail
    for (let x = 8; x < 36; x++) {
      const nx = (x - 21.5) / 14;
      const arch = Math.max(0, 1 - nx * nx);
      const y2 = Math.round(19 - arch * 8);
      px(x, y2, 1, 1, '#fda4af');
    }
    px(38, 13, 2, 2, '#ffffff');
    px(5, 15, 2, 1, '#f43f5e');
  }));

  // 31. Shadow Cross Blade Slash — Blindside / Shadow Fang / Deadly Strikes (46x28)
  atlas.set('slash_shadow_cross', bakeSprite(46, 28, (px) => {
    // Razor-sharp violet-crimson shadow crescent with luminous white cutting edge
    for (let x = 2; x < 44; x++) {
      const nx = (x - 22.5) / 20.5;
      const arch = Math.max(0, 1 - nx * nx);
      const yTop = Math.round(20 - arch * 15);
      const thick = Math.max(1, Math.round(1.5 + arch * 6.0));
      px(x, yTop + 2, 1, thick, '#581c87');
      px(x, yTop + 1, 1, Math.max(1, thick - 1), '#e11d48');
      px(x, yTop, 1, Math.max(1, Math.floor(thick * 0.48)), '#fda4af');
      if (arch > 0.45) px(x, yTop, 1, 1, '#ffffff');
    }
    // Shadow-step trailing wisps
    px(40, 17, 3, 2, '#f43f5e');
    px(42, 19, 2, 2, '#ffffff');
    px(4, 19, 3, 2, '#a855f7');
  }));

  // 32. Venom-Tipped Emerald Kunai — Viper Kunai & Razor Spray (24x24)
  atlas.set('dagger_venom', bakeSprite(24, 24, (px) => {
    // Ring pommel & wrapped dark-slate hilt
    px(2, 10, 3, 4, '#64748b');
    px(3, 11, 1, 2, '#0f172a');
    px(5, 11, 4, 2, '#334155');
    px(8, 9, 2, 6, '#94a3b8'); // crossguard
    // Steel kunai blade dipped in glowing toxic emerald venom
    px(10, 10, 5, 4, '#cbd5e1');
    px(10, 11, 4, 2, '#f8fafc');
    px(14, 9, 5, 6, '#15803d');
    px(15, 10, 5, 4, '#22c55e');
    px(18, 11, 4, 2, '#4ade80');
    px(21, 11, 2, 2, '#dcfce7'); // glowing toxic tip
    // Dripping venom glint pixels
    px(16, 15, 2, 1, '#4ade80');
    px(19, 8, 1, 2, '#86efac');
  }));

  // 33. Spectral Soul Bolt — Necromancer Primary (22x22)
  atlas.set('soul_bolt', bakeSprite(22, 22, (px) => {
    // Trailing spectral wisps
    px(2, 9, 5, 4, '#0f766e');
    px(4, 8, 6, 6, '#14b8a6');
    // Glowing skull-wisp head
    px(8, 5, 9, 12, '#2dd4bf');
    px(10, 6, 8, 10, '#99f6e4');
    px(12, 8, 6, 6, '#f0fdfa');
    px(14, 9, 3, 2, '#0f172a'); // spectral eye socket
    px(15, 9, 1, 1, '#ffffff');
    px(18, 10, 2, 2, '#ffffff');
  }));

  // 34. Piercing Bone Spear — Necromancer Bone Spear (34x14)
  atlas.set('bone_spear', bakeSprite(34, 14, (px) => {
    // Jagged vertebral bone shaft
    px(2, 6, 20, 2, '#cbd5e1');
    px(4, 5, 16, 4, '#e2e8f0');
    px(7, 4, 2, 6, '#f8fafc');
    px(13, 4, 2, 6, '#f8fafc');
    // Wicked ivory-and-teal barbed spearhead
    px(19, 3, 6, 8, '#14b8a6');
    px(21, 4, 7, 6, '#f1f5f9');
    px(26, 5, 5, 4, '#99f6e4');
    px(30, 6, 3, 2, '#ffffff');
    // Trailing necrotic aura bits
    px(1, 5, 3, 1, '#2dd4bf');
    px(1, 8, 3, 1, '#2dd4bf');
  }));

  // 35. Spectral Bone Arrow — Skeletal Archer (26x10)
  atlas.set('bone_arrow', bakeSprite(26, 10, (px) => {
    px(1, 3, 4, 1, '#2dd4bf');
    px(1, 6, 4, 1, '#2dd4bf');
    px(3, 4, 16, 2, '#e2e8f0');
    px(18, 3, 5, 4, '#5eead4');
    px(22, 4, 3, 2, '#ffffff');
  }));

  // 36. Spectral Soul Scythe Arc — Soul Harvest & Bone Colossus Cleave (46x26)
  atlas.set('slash_soul_scythe', bakeSprite(46, 26, (px) => {
    for (let x = 2; x < 44; x++) {
      const nx = (x - 22.5) / 20.5;
      const arch = Math.max(0, 1 - nx * nx);
      const yTop = Math.round(18 - arch * 14);
      const thick = Math.max(1, Math.round(1.5 + arch * 5.8));
      px(x, yTop + 2, 1, thick, '#0f766e');
      px(x, yTop + 1, 1, Math.max(1, thick - 1), '#14b8a6');
      px(x, yTop, 1, Math.max(1, Math.floor(thick * 0.5)), '#99f6e4');
      if (arch > 0.55) px(x, yTop, 1, 1, '#ffffff');
    }
    px(40, 15, 3, 2, '#5eead4');
    px(42, 17, 2, 2, '#ffffff');
    px(4, 17, 2, 2, '#14b8a6');
  }));

  // 37. Holy Cleave — Forged Gold & Ivory Paladin Primary Slash (44x24)
  atlas.set('slash_holy_cleave', bakeSprite(44, 24, (px) => {
    for (let x = 2; x < 42; x++) {
      const nx = (x - 21.5) / 19.5;
      const arch = Math.max(0, 1 - nx * nx);
      const yTop = Math.round(17 - arch * 13);
      const thick = Math.max(1, Math.round(1.6 + arch * 5.2));
      px(x, yTop + 2, 1, thick, '#b45309');
      px(x, yTop + 1, 1, Math.max(1, thick - 1), '#fbbf24');
      px(x, yTop, 1, Math.max(1, Math.floor(thick * 0.5)), '#fef08a');
      if (arch > 0.5) px(x, yTop, 1, 1, '#ffffff');
    }
    px(21, 2, 2, 5, '#ffffff');
    px(19, 4, 6, 1, '#fef08a');
  }));

  // 38. Shield Bash Shockwave Crescent — Heavy Golden Bastion Wave (42x26)
  atlas.set('slash_shield_bash', bakeSprite(42, 26, (px) => {
    for (let x = 3; x < 39; x++) {
      const nx = (x - 20.5) / 17.5;
      const arch = Math.max(0, 1 - nx * nx);
      const yTop = Math.round(18 - arch * 14);
      const thick = Math.max(2, Math.round(2.5 + arch * 6.0));
      px(x, yTop + 2, 1, thick, '#92400e');
      px(x, yTop + 1, 1, thick - 1, '#f59e0b');
      px(x, yTop, 1, Math.max(1, Math.floor(thick * 0.55)), '#fde047');
      if (arch > 0.4) px(x, yTop, 1, 2, '#ffffff');
    }
    // Central heraldic sun-cross impact stamp
    px(19, 5, 4, 10, '#ffffff');
    px(16, 8, 10, 3, '#fef08a');
  }));

  // 39. Avenging Shield — Spinning Golden-Azure Heraldic Kite Shield (24x24)
  atlas.set('avenging_shield', bakeSprite(24, 24, (px) => {
    // Outer golden rim
    px(5, 3, 14, 12, '#b45309');
    px(7, 15, 10, 4, '#b45309');
    px(9, 19, 6, 3, '#b45309');
    px(11, 22, 2, 1, '#fbbf24');
    // Bright gold bevel
    px(6, 4, 12, 10, '#fbbf24');
    px(8, 14, 8, 4, '#fbbf24');
    px(10, 18, 4, 3, '#fde047');
    // Royal azure/white inner field
    px(8, 6, 8, 8, '#1d4ed8');
    px(9, 14, 6, 3, '#2563eb');
    // Radiant golden cross emblem
    px(11, 5, 2, 13, '#fef08a');
    px(7, 9, 10, 2, '#fef08a');
    px(11, 9, 2, 2, '#ffffff');
  }));

  // 40. Blessed Hammer — Winged Golden Spinning Warhammer (24x24)
  atlas.set('blessed_hammer', bakeSprite(24, 24, (px) => {
    // Handle
    px(11, 10, 2, 12, '#92400e');
    px(11, 11, 1, 10, '#d97706');
    px(10, 20, 4, 2, '#fbbf24');
    // Hammer head
    px(4, 4, 16, 7, '#b45309');
    px(5, 5, 14, 5, '#fbbf24');
    px(6, 6, 12, 3, '#fef08a');
    px(10, 5, 4, 5, '#ffffff');
    // Radiant angel-wing flares on hammer sides
    px(2, 5, 3, 2, '#fef9c3');
    px(19, 5, 3, 2, '#fef9c3');
    px(3, 3, 2, 2, '#fde047');
    px(19, 3, 2, 2, '#fde047');
  }));

  // 41. Radiant Lance — Piercing Golden Spear of Light (36x14)
  atlas.set('radiant_lance', bakeSprite(36, 14, (px) => {
    px(1, 6, 22, 2, '#d97706');
    px(3, 5, 20, 4, '#fbbf24');
    px(6, 6, 18, 2, '#fef08a');
    // Winged crossguard
    px(19, 2, 3, 10, '#f59e0b');
    px(20, 3, 2, 8, '#fef08a');
    // Blazing lance tip
    px(22, 4, 8, 6, '#fde047');
    px(24, 5, 9, 4, '#fef9c3');
    px(28, 6, 7, 2, '#ffffff');
  }));

  // 42. Heavenly Verdict Sky-Sword — Colossal Descending Golden Greatsword (32x64)
  atlas.set('verdict_sword', bakeSprite(32, 64, (px) => {
    // Pommel & grip
    px(13, 2, 6, 4, '#fbbf24');
    px(14, 3, 4, 2, '#ffffff');
    px(14, 6, 4, 10, '#92400e');
    px(15, 6, 2, 10, '#d97706');
    // Winged celestial crossguard
    px(4, 14, 24, 5, '#b45309');
    px(5, 15, 22, 3, '#fbbf24');
    px(8, 15, 16, 2, '#fef08a');
    px(2, 12, 4, 4, '#fde047');
    px(26, 12, 4, 4, '#fde047');
    px(14, 14, 4, 5, '#ffffff');
    // Massive glowing greatsword blade
    px(10, 19, 12, 33, '#d97706');
    px(11, 19, 10, 34, '#fbbf24');
    px(13, 19, 6, 36, '#fef08a');
    px(15, 19, 2, 38, '#ffffff');
    // Tapered razor point
    px(12, 52, 8, 4, '#fbbf24');
    px(13, 55, 6, 4, '#fef08a');
    px(14, 58, 4, 3, '#ffffff');
    px(15, 61, 2, 2, '#ffffff');
  }));

  // 43. Aegis Holy Crest — Orbiting Golden Paladin Ward (20x20)
  atlas.set('holy_crest', bakeSprite(20, 20, (px) => {
    px(4, 3, 12, 10, '#b45309');
    px(6, 13, 8, 3, '#b45309');
    px(8, 16, 4, 2, '#fbbf24');
    px(5, 4, 10, 8, '#fbbf24');
    px(7, 12, 6, 3, '#fde047');
    px(9, 4, 2, 11, '#ffffff');
    px(6, 7, 8, 2, '#fef08a');
  }));

  // 44. Bone Grave Spike — Erupting Skeletal Rib-Claw & Teal Soul Flame (28x38)
  atlas.set('bone_grave_spike', bakeSprite(28, 38, (px) => {
    // Cracked grave earth & spectral soul flare base
    px(4, 32, 20, 4, '#1e293b');
    px(6, 30, 16, 4, '#0f766e');
    px(8, 29, 12, 3, '#2dd4bf');
    px(11, 28, 6, 3, '#ccfbf1');
    // Left flanking curved rib shard
    px(5, 19, 4, 12, '#64748b');
    px(6, 17, 3, 12, '#cbd5e1');
    px(7, 15, 2, 7, '#f8fafc');
    // Right flanking curved rib shard
    px(19, 20, 4, 11, '#64748b');
    px(19, 18, 3, 11, '#cbd5e1');
    px(19, 16, 2, 7, '#f8fafc');
    // Central towering jagged bone spire
    px(10, 12, 8, 19, '#475569');
    px(11, 8, 6, 22, '#cbd5e1');
    px(12, 4, 4, 24, '#e2e8f0');
    px(13, 1, 2, 20, '#ffffff');
    // Teal necrotic vein notches along spine
    px(11, 14, 2, 2, '#2dd4bf');
    px(15, 19, 2, 2, '#2dd4bf');
    px(12, 24, 4, 2, '#5eead4');
  }));

  // 45. Marrow Spike — Blood-Splattered Ivory Bone Shrapnel Spire (28x38)
  atlas.set('marrow_spike', bakeSprite(28, 38, (px) => {
    // Crimson marrow blast crater base
    px(3, 31, 22, 5, '#450a0a');
    px(5, 29, 18, 5, '#991b1b');
    px(8, 28, 12, 3, '#ef4444');
    px(11, 28, 6, 2, '#fca5a5');
    // Jagged side bone splinters
    px(4, 20, 4, 10, '#7f1d1d');
    px(5, 18, 3, 10, '#e2e8f0');
    px(20, 19, 4, 11, '#7f1d1d');
    px(20, 17, 3, 11, '#e2e8f0');
    // Central crimson-drenched bone tusk
    px(10, 11, 8, 19, '#7f1d1d');
    px(11, 7, 6, 22, '#dc2626');
    px(12, 4, 4, 22, '#f1f5f9');
    px(13, 1, 2, 16, '#ffffff');
    // Glowing marrow veins & flecks
    px(11, 15, 3, 3, '#ef4444');
    px(14, 20, 3, 3, '#f87171');
    px(7, 13, 2, 2, '#ef4444');
    px(20, 12, 2, 2, '#fca5a5');
  }));

  // 46. Ossuary Skull Ward — Horned Spectral-Teal Orbiting War-Skull (24x24)
  atlas.set('ossuary_skull_ward', bakeSprite(24, 24, (px) => {
    // Spectral teal aura outline
    px(5, 3, 14, 15, '#0f766e');
    px(3, 6, 18, 9, '#0d9488');
    // Curved ivory horns
    px(3, 4, 3, 5, '#cbd5e1');
    px(2, 2, 3, 4, '#f8fafc');
    px(18, 4, 3, 5, '#cbd5e1');
    px(19, 2, 3, 4, '#f8fafc');
    // Cranium
    px(6, 4, 12, 11, '#cbd5e1');
    px(7, 5, 10, 9, '#f1f5f9');
    px(8, 5, 8, 4, '#ffffff');
    // Jaw & teeth
    px(8, 15, 8, 5, '#94a3b8');
    px(9, 15, 6, 4, '#e2e8f0');
    px(10, 17, 1, 2, '#0f172a');
    px(13, 17, 1, 2, '#0f172a');
    // Glowing spectral eye sockets & nasal cleft
    px(8, 9, 3, 3, '#0f172a');
    px(13, 9, 3, 3, '#0f172a');
    px(9, 10, 2, 2, '#2dd4bf');
    px(14, 10, 2, 2, '#2dd4bf');
    px(9, 10, 1, 1, '#ffffff');
    px(14, 10, 1, 1, '#ffffff');
    px(11, 12, 2, 2, '#334155');
  }));

  // 47. Ossuary Rib Ward — Interlocking Bone-Shield & Necromantic Rune (24x24)
  atlas.set('ossuary_rib_ward', bakeSprite(24, 24, (px) => {
    // Spectral teal shield backing
    px(5, 3, 14, 17, '#0f766e');
    px(7, 19, 10, 3, '#0f766e');
    px(6, 4, 12, 15, '#134e4a');
    // Spine center column
    px(10, 3, 4, 18, '#94a3b8');
    px(11, 4, 2, 16, '#f1f5f9');
    // Curved ivory ribs flanking the spine
    px(5, 6, 5, 2, '#e2e8f0');
    px(14, 6, 5, 2, '#e2e8f0');
    px(4, 10, 6, 2, '#f8fafc');
    px(14, 10, 6, 2, '#f8fafc');
    px(5, 14, 5, 2, '#cbd5e1');
    px(14, 14, 5, 2, '#cbd5e1');
    px(7, 18, 10, 2, '#94a3b8');
    // Glowing central necromantic soul gem
    px(10, 9, 4, 5, '#14b8a6');
    px(11, 10, 2, 3, '#5eead4');
    px(11, 10, 1, 1, '#ffffff');
  }));

  // 48. Death Brand Mark — Spectral Skull-Crosshair Command Sigil (26x26)
  atlas.set('death_brand_mark', bakeSprite(26, 26, (px) => {
    // Diamond crosshair corners
    px(12, 1, 2, 4, '#5eead4');
    px(12, 21, 2, 4, '#5eead4');
    px(1, 12, 4, 2, '#5eead4');
    px(21, 12, 4, 2, '#5eead4');
    px(4, 4, 3, 2, '#2dd4bf');
    px(19, 4, 3, 2, '#2dd4bf');
    px(4, 20, 3, 2, '#2dd4bf');
    px(19, 20, 3, 2, '#2dd4bf');
    // Spectral skull core
    px(7, 6, 12, 10, '#0f766e');
    px(8, 7, 10, 8, '#2dd4bf');
    px(9, 7, 8, 5, '#ccfbf1');
    px(10, 15, 6, 4, '#2dd4bf');
    px(11, 16, 1, 2, '#042f2e');
    px(14, 16, 1, 2, '#042f2e');
    // Hollow piercing eye sockets
    px(9, 10, 3, 3, '#042f2e');
    px(14, 10, 3, 3, '#042f2e');
    px(10, 11, 1, 1, '#ffffff');
    px(15, 11, 1, 1, '#ffffff');
  }));

  // 49. Solar Judgment Sigil — 8-Point Golden Sun-Cross Emblem with Azure Core (28x28)
  atlas.set('solar_judgment_sigil', bakeSprite(28, 28, (px) => {
    // Cardinal sun-spear rays
    px(13, 1, 2, 26, '#f59e0b');
    px(1, 13, 26, 2, '#f59e0b');
    px(13, 3, 2, 22, '#fde047');
    px(3, 13, 22, 2, '#fde047');
    // Diagonal solar spurs
    px(5, 5, 3, 3, '#fbbf24');
    px(20, 5, 3, 3, '#fbbf24');
    px(5, 20, 3, 3, '#fbbf24');
    px(20, 20, 3, 3, '#fbbf24');
    px(8, 8, 12, 12, '#b45309');
    px(9, 9, 10, 10, '#fbbf24');
    // Royal azure heraldic center & white highlight
    px(11, 11, 6, 6, '#1d4ed8');
    px(12, 12, 4, 4, '#3b82f6');
    px(13, 12, 2, 4, '#fef9c3');
    px(12, 13, 4, 2, '#ffffff');
  }));

  // 50. Bastion Pillar Ward — Erupting Golden-Azure Templar Light Spire (24x40)
  atlas.set('bastion_pillar_ward', bakeSprite(24, 40, (px) => {
    // Sacred ground flare pedestal
    px(3, 34, 18, 4, '#92400e');
    px(5, 32, 14, 4, '#f59e0b');
    px(7, 31, 10, 3, '#fde047');
    px(9, 31, 6, 2, '#ffffff');
    // Flanking azure-gold shield fins
    px(5, 20, 3, 12, '#1d4ed8');
    px(6, 18, 2, 12, '#fbbf24');
    px(16, 20, 3, 12, '#1d4ed8');
    px(16, 18, 2, 12, '#fbbf24');
    // Central blazing golden spire
    px(8, 10, 8, 22, '#d97706');
    px(9, 6, 6, 25, '#fbbf24');
    px(10, 3, 4, 27, '#fef08a');
    px(11, 1, 2, 26, '#ffffff');
    // Heraldic crossband
    px(7, 15, 10, 3, '#fef08a');
    px(9, 15, 6, 2, '#ffffff');
  }));

  // 51. Retribution Burst Cross — Celestial Holy Sunburst Stamp (28x28)
  atlas.set('retribution_burst_cross', bakeSprite(28, 28, (px) => {
    px(12, 1, 4, 26, '#f59e0b');
    px(1, 12, 26, 4, '#f59e0b');
    px(13, 2, 2, 24, '#fef08a');
    px(2, 13, 24, 2, '#fef08a');
    // Diagonal starburst arms
    px(6, 6, 4, 4, '#fde047');
    px(18, 6, 4, 4, '#fde047');
    px(6, 18, 4, 4, '#fde047');
    px(18, 18, 4, 4, '#fde047');
    px(9, 9, 10, 10, '#fde047');
    px(11, 11, 6, 6, '#ffffff');
  }));

  // 52. Radiant Wing Crest — Ascending Angelic Golden Light Wings (36x22)
  atlas.set('radiant_wing_crest', bakeSprite(36, 22, (px) => {
    // Left angelic wing feathers (sweeping up and out)
    px(2, 4, 6, 4, '#f59e0b');
    px(4, 3, 7, 5, '#fbbf24');
    px(6, 6, 8, 5, '#fde047');
    px(9, 9, 7, 5, '#fef08a');
    px(4, 11, 8, 4, '#fbbf24');
    px(7, 14, 7, 3, '#f59e0b');
    px(5, 4, 5, 2, '#ffffff');
    px(9, 7, 5, 2, '#ffffff');
    // Right angelic wing feathers (mirrored)
    px(28, 4, 6, 4, '#f59e0b');
    px(25, 3, 7, 5, '#fbbf24');
    px(22, 6, 8, 5, '#fde047');
    px(20, 9, 7, 5, '#fef08a');
    px(24, 11, 8, 4, '#fbbf24');
    px(22, 14, 7, 3, '#f59e0b');
    px(26, 4, 5, 2, '#ffffff');
    px(22, 7, 5, 2, '#ffffff');
    // Central royal-azure & white sunburst core
    px(15, 7, 6, 9, '#d97706');
    px(16, 8, 4, 7, '#2563eb');
    px(17, 6, 2, 11, '#ffffff');
    px(14, 10, 8, 2, '#fef9c3');
  }));

  // 53. Sanctum Halo Crest — Angelic White-Gold & Pearl-Sky Halo (32x18)
  atlas.set('sanctum_halo_crest', bakeSprite(32, 18, (px) => {
    // Outer angelic golden-ivory halo ellipse
    px(8, 3, 16, 2, '#f59e0b');
    px(8, 13, 16, 2, '#f59e0b');
    px(4, 5, 4, 2, '#f59e0b');
    px(24, 5, 4, 2, '#f59e0b');
    px(2, 7, 3, 4, '#f59e0b');
    px(27, 7, 3, 4, '#f59e0b');
    px(4, 11, 4, 2, '#f59e0b');
    px(24, 11, 4, 2, '#f59e0b');
    // Bright luminous white-gold inner rim
    px(9, 4, 14, 2, '#fef08a');
    px(9, 12, 14, 2, '#fef08a');
    px(5, 6, 4, 2, '#fef9c3');
    px(23, 6, 4, 2, '#fef9c3');
    px(4, 8, 2, 2, '#ffffff');
    px(26, 8, 2, 2, '#ffffff');
    px(5, 10, 4, 2, '#fef9c3');
    px(23, 10, 4, 2, '#fef9c3');
    px(11, 4, 10, 1, '#ffffff');
    px(11, 13, 10, 1, '#ffffff');
    // Pearl-sky angelic star emblem at center
    px(15, 1, 2, 16, '#fef9c3');
    px(11, 8, 10, 2, '#7dd3fc');
    px(14, 6, 4, 6, '#bae6fd');
    px(15, 5, 2, 8, '#ffffff');
    px(13, 8, 6, 2, '#ffffff');
  }));

  // 54. Mend Cross Mote — Purifying Emerald-Gold Cathedral Cross (22x22)
  atlas.set('mend_cross_mote', bakeSprite(22, 22, (px) => {
    // Soft emerald-gold halo backing
    px(8, 2, 6, 18, '#16a34a');
    px(2, 8, 18, 6, '#16a34a');
    px(6, 6, 10, 10, '#22c55e');
    // Luminous golden-ivory cathedral cross arms
    px(9, 3, 4, 16, '#fde047');
    px(3, 9, 16, 4, '#fde047');
    // Pure white core + corner sparkle pips
    px(10, 4, 2, 14, '#ffffff');
    px(4, 10, 14, 2, '#ffffff');
    px(9, 9, 4, 4, '#ffffff');
    px(4, 4, 2, 2, '#86efac');
    px(16, 4, 2, 2, '#86efac');
    px(4, 16, 2, 2, '#86efac');
    px(16, 16, 2, 2, '#86efac');
  }));

  // 55. Consecrated Rose Sigil — Stained-Glass Cathedral Rose Emblem (36x36)
  atlas.set('consecrated_rose_sigil', bakeSprite(36, 36, (px) => {
    const cx = 17.5;
    const cy = 17.5;
    for (let y = 0; y < 36; y++) {
      for (let x = 0; x < 36; x++) {
        const dx = x - cx;
        const dy = y - cy;
        const r = Math.hypot(dx, dy);
        if (r >= 15.2 && r <= 17.2) {
          px(x, y, 1, 1, r > 16.2 ? '#f59e0b' : '#fef08a');
        } else if (r >= 9.6 && r <= 11.2) {
          px(x, y, 1, 1, '#fef9c3');
        } else if (r >= 4.2 && r <= 5.4) {
          px(x, y, 1, 1, '#7dd3fc');
        }
      }
    }
    // 8-petal stained-glass filigree spokes
    px(17, 2, 2, 32, '#fef08a');
    px(2, 17, 32, 2, '#fef08a');
    for (let k = 6; k <= 29; k++) {
      px(k, k, 1, 1, '#fde047');
      px(35 - k, k, 1, 1, '#fde047');
    }
    // Cardinal pearl-sky & emerald rose-window jewels
    px(16, 5, 4, 4, '#7dd3fc');
    px(17, 6, 2, 2, '#ffffff');
    px(16, 27, 4, 4, '#7dd3fc');
    px(17, 28, 2, 2, '#ffffff');
    px(5, 16, 4, 4, '#7dd3fc');
    px(6, 17, 2, 2, '#ffffff');
    px(27, 16, 4, 4, '#7dd3fc');
    px(28, 17, 2, 2, '#ffffff');
    // Diagonal emerald grace pips
    px(9, 9, 3, 3, '#86efac');
    px(24, 9, 3, 3, '#86efac');
    px(9, 24, 3, 3, '#86efac');
    px(24, 24, 3, 3, '#86efac');
    // Blazing white center cross
    px(15, 15, 6, 6, '#fef08a');
    px(17, 12, 2, 12, '#ffffff');
    px(12, 17, 12, 2, '#ffffff');
  }));

  // 56. Celestial Flare Pillar — Angelic White-Gold Light Spire (24x42)
  atlas.set('celestial_flare_pillar', bakeSprite(24, 42, (px) => {
    // Ground sunburst halo pedestal
    px(2, 36, 20, 4, '#f59e0b');
    px(5, 34, 14, 4, '#fde047');
    px(8, 33, 8, 3, '#ffffff');
    // Outer angelic golden aura rays
    px(7, 8, 10, 27, '#f59e0b');
    px(8, 4, 8, 31, '#fde047');
    // Pearl-sky cathedral side glints
    px(5, 18, 2, 12, '#bae6fd');
    px(17, 18, 2, 12, '#bae6fd');
    // Blazing white-gold central shaft
    px(9, 2, 6, 33, '#fef9c3');
    px(11, 0, 2, 35, '#ffffff');
    // Diamond sun-ray crossbeam near crown
    px(4, 12, 16, 3, '#fef08a');
    px(6, 11, 12, 5, '#fef9c3');
    px(3, 13, 18, 1, '#ffffff');
    px(10, 9, 4, 9, '#ffffff');
  }));

  // 57. Tome Radiant Bolt — Sanctum Tome Golden-Pearl Star Orb (18x18)
  atlas.set('tome_radiant_bolt', bakeSprite(18, 18, (px) => {
    // Outer warm solar-gold star glow
    px(7, 1, 4, 16, '#f59e0b');
    px(1, 7, 16, 4, '#f59e0b');
    px(4, 4, 10, 10, '#fde047');
    // Pearl-sky cathedral sparkle tips
    px(8, 0, 2, 18, '#fef08a');
    px(0, 8, 18, 2, '#fef08a');
    px(5, 5, 8, 8, '#fef9c3');
    px(6, 6, 6, 6, '#ffffff');
    px(4, 4, 2, 2, '#bae6fd');
    px(12, 4, 2, 2, '#bae6fd');
    px(4, 12, 2, 2, '#bae6fd');
    px(12, 12, 2, 2, '#bae6fd');
  }));

  // 58. Occult Cat Crest — Violet-Magenta Familiar Sigil (32x22)
  atlas.set('occult_cat_crest', bakeSprite(32, 22, (px) => {
    // Pointed occult cat ears & crescent horns
    px(6, 2, 3, 5, '#7e22ce');
    px(7, 3, 2, 4, '#c084fc');
    px(23, 2, 3, 5, '#7e22ce');
    px(23, 3, 2, 4, '#c084fc');
    // Flanking crescent arcane wisps
    px(2, 9, 4, 3, '#a855f7');
    px(3, 12, 4, 3, '#e879f9');
    px(26, 9, 4, 3, '#a855f7');
    px(25, 12, 4, 3, '#e879f9');
    // Feline silhouette head + violet rim
    px(8, 6, 16, 11, '#4c1d95');
    px(9, 7, 14, 9, '#6b21a8');
    px(11, 16, 10, 3, '#7e22ce');
    px(13, 18, 6, 2, '#c084fc');
    // Piercing glowing magenta-gold feline slit eyes
    px(10, 10, 4, 3, '#f0abfc');
    px(11, 10, 2, 2, '#ffffff');
    px(18, 10, 4, 3, '#f0abfc');
    px(19, 10, 2, 2, '#ffffff');
    // Third-eye forehead diamond rune
    px(15, 7, 2, 4, '#e879f9');
    px(14, 8, 4, 2, '#ffffff');
  }));

  // 59. Rupture Void Sigil — Occult Arcane Star Emblem (36x36)
  atlas.set('rupture_void_sigil', bakeSprite(36, 36, (px) => {
    const cx = 17.5;
    const cy = 17.5;
    for (let y = 0; y < 36; y++) {
      for (let x = 0; x < 36; x++) {
        const dx = x - cx;
        const dy = y - cy;
        const r = Math.hypot(dx, dy);
        if (r >= 15.2 && r <= 17.2) {
          px(x, y, 1, 1, r > 16.2 ? '#7e22ce' : '#e879f9');
        } else if (r >= 9.4 && r <= 11.0) {
          px(x, y, 1, 1, '#c084fc');
        }
      }
    }
    // 8-point arcane occult star lines
    px(17, 2, 2, 32, '#d946ef');
    px(2, 17, 32, 2, '#d946ef');
    for (let k = 6; k <= 29; k++) {
      px(k, k, 1, 1, '#f0abfc');
      px(35 - k, k, 1, 1, '#f0abfc');
    }
    // Cardinal void rune diamonds
    px(16, 4, 4, 4, '#f0abfc');
    px(17, 5, 2, 2, '#ffffff');
    px(16, 28, 4, 4, '#f0abfc');
    px(17, 29, 2, 2, '#ffffff');
    px(4, 16, 4, 4, '#f0abfc');
    px(5, 17, 2, 2, '#ffffff');
    px(28, 16, 4, 4, '#f0abfc');
    px(29, 17, 2, 2, '#ffffff');
    // Imploding white-violet void eye at center
    px(14, 14, 8, 8, '#a855f7');
    px(15, 15, 6, 6, '#e879f9');
    px(16, 16, 4, 4, '#ffffff');
  }));

  // 60. Void Shatter Spire — Jagged Amethyst Crystal Rift (24x40)
  atlas.set('void_shatter_spire', bakeSprite(24, 40, (px) => {
    // Cracked dark-violet ground rift base
    px(3, 34, 18, 4, '#4c1d95');
    px(5, 32, 14, 4, '#9333ea');
    px(8, 32, 8, 2, '#f0abfc');
    // Flanking angled crystal shards
    px(4, 21, 4, 12, '#6b21a8');
    px(5, 19, 3, 12, '#c084fc');
    px(16, 21, 4, 12, '#6b21a8');
    px(16, 19, 3, 12, '#c084fc');
    // Central towering jagged amethyst spire
    px(8, 10, 8, 24, '#7e22ce');
    px(9, 5, 6, 28, '#c084fc');
    px(10, 2, 4, 29, '#f0abfc');
    px(11, 1, 2, 25, '#ffffff');
    // Horizontal arcane fracture glints
    px(7, 16, 10, 2, '#e879f9');
    px(9, 16, 6, 1, '#ffffff');
  }));

  // 61. Frost Crystal Crown — Hexagonal Glacial Ice Burst (24x24)
  atlas.set('frost_crystal_crown', bakeSprite(24, 24, (px) => {
    // Vertical & horizontal glacial crystal spears
    px(10, 1, 4, 22, '#0284c7');
    px(1, 10, 22, 4, '#0284c7');
    px(11, 2, 2, 20, '#67e8f9');
    px(2, 11, 20, 2, '#67e8f9');
    // Diagonal crystalline needle facets
    for (let k = 4; k <= 19; k++) {
      px(k, k, 2, 2, '#38bdf8');
      px(22 - k, k, 2, 2, '#38bdf8');
    }
    // Snow-white frost barbs
    px(8, 5, 8, 2, '#bae6fd');
    px(8, 17, 8, 2, '#bae6fd');
    px(5, 8, 2, 8, '#bae6fd');
    px(17, 8, 2, 8, '#bae6fd');
    // Pure icy white core diamond
    px(9, 9, 6, 6, '#cffafe');
    px(10, 10, 4, 4, '#ffffff');
  }));

  // 62. Storm Rune Sigil — Electric Cobalt-Cyan Tempest Circle (36x36)
  atlas.set('storm_rune_sigil', bakeSprite(36, 36, (px) => {
    const cx = 17.5;
    const cy = 17.5;
    for (let y = 0; y < 36; y++) {
      for (let x = 0; x < 36; x++) {
        const dx = x - cx;
        const dy = y - cy;
        const r = Math.hypot(dx, dy);
        if (r >= 15.0 && r <= 17.0) {
          px(x, y, 1, 1, r > 16.0 ? '#0369a1' : '#38bdf8');
        } else if (r >= 8.8 && r <= 10.4) {
          px(x, y, 1, 1, '#7dd3fc');
        }
      }
    }
    // Jagged electric lightning bolt glyph across center
    px(19, 5, 3, 5, '#7dd3fc');
    px(16, 9, 4, 5, '#38bdf8');
    px(13, 13, 6, 4, '#bae6fd');
    px(16, 16, 7, 4, '#ffffff');
    px(17, 19, 5, 5, '#38bdf8');
    px(14, 23, 4, 6, '#7dd3fc');
    px(18, 6, 2, 4, '#ffffff');
    px(15, 14, 6, 2, '#ffffff');
    px(15, 24, 2, 4, '#ffffff');
    // Cardinal storm charge nodes
    px(4, 16, 4, 4, '#38bdf8');
    px(5, 17, 2, 2, '#ffffff');
    px(28, 16, 4, 4, '#38bdf8');
    px(29, 17, 2, 2, '#ffffff');
    px(16, 2, 4, 3, '#bae6fd');
    px(16, 31, 4, 3, '#bae6fd');
  }));

  // 63. Warcry Horn Crest — Brass-Gold Horned Battle-Shout Emblem (34x22)
  atlas.set('warcry_horn_crest', bakeSprite(34, 22, (px) => {
    // Sweeping iron-gold bull horns on left & right
    px(2, 4, 4, 4, '#f59e0b');
    px(4, 7, 5, 5, '#fbbf24');
    px(7, 10, 5, 5, '#d97706');
    px(3, 3, 3, 3, '#fef08a');
    px(28, 4, 4, 4, '#f59e0b');
    px(25, 7, 5, 5, '#fbbf24');
    px(22, 10, 5, 5, '#d97706');
    px(28, 3, 3, 3, '#fef08a');
    // Forged steel-and-brass war helm crown
    px(11, 6, 12, 12, '#78350f');
    px(12, 7, 10, 10, '#f59e0b');
    px(13, 8, 8, 8, '#fde047');
    px(15, 4, 4, 4, '#fef08a');
    // Radiating shout shock-chevrons & glowing helm visor
    px(13, 11, 3, 2, '#ffffff');
    px(18, 11, 3, 2, '#ffffff');
    px(15, 14, 4, 2, '#fef9c3');
    px(16, 1, 2, 3, '#ffffff');
    px(11, 2, 2, 2, '#fde047');
    px(21, 2, 2, 2, '#fde047');
  }));

  // 64. Bloodlust Fang Crest — Crimson Berserker Rage Emblem (32x22)
  atlas.set('bloodlust_fang_crest', bakeSprite(32, 22, (px) => {
    // Jagged crimson rage-flame wings
    px(2, 6, 5, 4, '#9f1239');
    px(4, 9, 6, 5, '#e11d48');
    px(25, 6, 5, 4, '#9f1239');
    px(22, 9, 6, 5, '#e11d48');
    // Fierce crimson-iron berserker skull crest
    px(9, 4, 14, 12, '#881337');
    px(10, 5, 12, 10, '#e11d48');
    px(11, 6, 10, 7, '#f43f5e');
    // White-hot furious slanted eyes
    px(11, 8, 4, 3, '#fda4af');
    px(12, 9, 3, 2, '#ffffff');
    px(17, 8, 4, 3, '#fda4af');
    px(17, 9, 3, 2, '#ffffff');
    // Bared serrated fangs along lower jaw
    px(10, 15, 2, 5, '#fda4af');
    px(11, 16, 1, 4, '#ffffff');
    px(14, 15, 2, 4, '#fda4af');
    px(16, 15, 2, 4, '#fda4af');
    px(20, 15, 2, 5, '#fda4af');
    px(20, 16, 1, 4, '#ffffff');
  }));

  // 65. Thorns Spike Burst — Forged Steel-Blue Spiked Starburst (26x26)
  atlas.set('thorns_spike_burst', bakeSprite(26, 26, (px) => {
    // Forged steel cardinal spikes
    px(11, 1, 4, 24, '#334155');
    px(1, 11, 24, 4, '#334155');
    px(12, 2, 2, 22, '#60a5fa');
    px(2, 12, 22, 2, '#60a5fa');
    // Diagonal razor iron-cobalt barbs
    for (let k = 4; k <= 20; k++) {
      px(k, k, 2, 2, '#93c5fd');
      px(24 - k, k, 2, 2, '#93c5fd');
    }
    // Bright white-steel buckler boss core
    px(9, 9, 8, 8, '#475569');
    px(10, 10, 6, 6, '#bae6fd');
    px(11, 11, 4, 4, '#ffffff');
  }));

  // 66. Seismic Anvil Ring — Volcanic Basalt & Molten Amber Crater (28x20)
  atlas.set('seismic_anvil_ring', bakeSprite(28, 20, (px) => {
    // Jagged dark basalt rock collar
    px(2, 11, 24, 6, '#292524');
    px(4, 9, 20, 7, '#44403c');
    px(6, 7, 16, 7, '#57534e');
    // Glowing molten magma cracks radiating from epicenter
    px(5, 12, 18, 3, '#b45309');
    px(7, 10, 14, 4, '#f59e0b');
    px(10, 9, 8, 4, '#fde047');
    px(12, 10, 4, 2, '#ffffff');
    // Upward erupting molten rock shards
    px(7, 4, 3, 5, '#78716c');
    px(8, 3, 2, 4, '#f59e0b');
    px(18, 4, 3, 5, '#78716c');
    px(18, 3, 2, 4, '#f59e0b');
    px(13, 2, 2, 6, '#fde047');
  }));

  // 67. Shadow Veil Crest — Obsidian Hooded Phantom & Crimson Daggers (32x20)
  atlas.set('shadow_veil_crest', bakeSprite(32, 20, (px) => {
    // Crossed crimson-violet shadow kunai behind hood
    for (let k = 0; k < 14; k++) {
      px(5 + k, 3 + Math.floor(k * 0.85), 2, 2, k > 9 ? '#f43f5e' : '#a855f7');
      px(25 - k, 3 + Math.floor(k * 0.85), 2, 2, k > 9 ? '#f43f5e' : '#a855f7');
    }
    // Dark obsidian assassin hood silhouette
    px(10, 3, 12, 13, '#0f172a');
    px(11, 2, 10, 14, '#1e1b4b');
    px(12, 4, 8, 10, '#312e81');
    px(13, 5, 6, 8, '#09090b');
    // Twin piercing crimson-rose stealth eyes
    px(13, 8, 2, 2, '#f43f5e');
    px(14, 8, 1, 1, '#ffffff');
    px(17, 8, 2, 2, '#f43f5e');
    px(17, 8, 1, 1, '#ffffff');
    // Drifting smoke-violet lower cloak wisps
    px(9, 15, 4, 3, '#6b21a8');
    px(19, 15, 4, 3, '#6b21a8');
    px(14, 16, 4, 2, '#a855f7');
  }));

  // 68. Venom Fang Spire — Blackened-Steel & Toxic Emerald Blade Spire (24x40)
  atlas.set('venom_fang_spire', bakeSprite(24, 40, (px) => {
    // Bubbling acid-emerald splash base
    px(2, 34, 20, 4, '#14532d');
    px(4, 32, 16, 4, '#16a34a');
    px(7, 32, 10, 2, '#86efac');
    // Flanking curved toxic steel barbs
    px(4, 21, 4, 12, '#1e293b');
    px(5, 19, 2, 12, '#4ade80');
    px(16, 21, 4, 12, '#1e293b');
    px(17, 19, 2, 12, '#4ade80');
    // Central razor blackened-steel venom fang blade
    px(8, 9, 8, 24, '#0f172a');
    px(9, 5, 6, 27, '#15803d');
    px(10, 2, 4, 29, '#4ade80');
    px(11, 1, 2, 24, '#dcfce7');
    // Dripping neon venom droplets
    px(6, 14, 2, 3, '#86efac');
    px(16, 12, 2, 3, '#86efac');
  }));

  // 69. Venom Burst Sigil — Toxic Emerald Fang-Splatter Crest (24x24)
  atlas.set('venom_burst_sigil', bakeSprite(24, 24, (px) => {
    // Outer jagged acid splash rays
    px(10, 1, 4, 22, '#15803d');
    px(1, 10, 22, 4, '#15803d');
    px(6, 6, 12, 12, '#22c55e');
    // Bright neon-emerald diagonal fang-cross
    for (let k = 4; k <= 19; k++) {
      px(k, k, 2, 2, '#4ade80');
      px(22 - k, k, 2, 2, '#4ade80');
    }
    // Dripping acid-white core droplets
    px(9, 9, 6, 6, '#86efac');
    px(10, 10, 4, 4, '#ffffff');
    px(4, 3, 2, 2, '#bbf7d0');
    px(18, 4, 2, 2, '#bbf7d0');
    px(3, 18, 2, 2, '#bbf7d0');
    px(19, 18, 2, 2, '#bbf7d0');
  }));

  // 70. Shadow Step Rune — Obsidian-Crimson Blink Seal (26x26)
  atlas.set('shadow_step_rune', bakeSprite(26, 26, (px) => {
    const cx = 12.5;
    const cy = 12.5;
    for (let y = 0; y < 26; y++) {
      for (let x = 0; x < 26; x++) {
        const r = Math.hypot(x - cx, y - cy);
        if (r >= 9.8 && r <= 11.8) {
          px(x, y, 1, 1, r > 10.8 ? '#581c87' : '#f43f5e');
        }
      }
    }
    // Crossed twin shadow slashes inside blink seal
    for (let k = 5; k <= 20; k++) {
      px(k, k, 2, 2, '#fb7185');
      px(24 - k, k, 2, 2, '#c084fc');
    }
    px(10, 10, 6, 6, '#f43f5e');
    px(11, 11, 4, 4, '#ffffff');
  }));

  // 71. Wild Hunt Crest — Emerald-Gold Antlered Hunter Spirit Crest (32x22)
  atlas.set('wild_hunt_crest', bakeSprite(32, 22, (px) => {
    // Sweeping golden-emerald stag antlers flanking the crest
    px(3, 2, 3, 5, '#fde047');
    px(5, 5, 3, 5, '#4ade80');
    px(7, 8, 4, 4, '#16a34a');
    px(26, 2, 3, 5, '#fde047');
    px(24, 5, 3, 5, '#4ade80');
    px(21, 8, 4, 4, '#16a34a');
    // Secondary antler tines
    px(7, 3, 2, 4, '#fef08a');
    px(23, 3, 2, 4, '#fef08a');
    // Central emerald-forest beast helm / wolf-spirit emblem
    px(10, 6, 12, 11, '#14532d');
    px(11, 7, 10, 9, '#22c55e');
    px(12, 8, 8, 6, '#86efac');
    // Twin radiant amber-gold hunter eyes
    px(12, 10, 2, 2, '#fef08a');
    px(13, 10, 1, 1, '#ffffff');
    px(18, 10, 2, 2, '#fef08a');
    px(18, 10, 1, 1, '#ffffff');
    // Lower golden chevron arrowhead point
    px(13, 16, 6, 3, '#f59e0b');
    px(14, 18, 4, 2, '#fde047');
    px(15, 19, 2, 2, '#ffffff');
  }));

  // 72. Hunter's Mark Sigil — Gold-Emerald Crosshair Diamond Reticle (24x24)
  atlas.set('hunters_mark_sigil', bakeSprite(24, 24, (px) => {
    // Outer crosshair cardinal arms
    px(11, 1, 2, 7, '#fde047');
    px(11, 16, 2, 7, '#fde047');
    px(1, 11, 7, 2, '#fde047');
    px(16, 11, 7, 2, '#fde047');
    // Diamond emerald hunter sight frame
    for (let k = 0; k <= 7; k++) {
      px(11 - k, 4 + k, 2, 2, '#22c55e');
      px(11 + k, 4 + k, 2, 2, '#22c55e');
      px(11 - k, 18 - k, 2, 2, '#22c55e');
      px(11 + k, 18 - k, 2, 2, '#22c55e');
    }
    // Inner glowing gold-white bullseye pip
    px(9, 9, 6, 6, '#4ade80');
    px(10, 10, 4, 4, '#fde047');
    px(11, 11, 2, 2, '#ffffff');
  }));

  // 73. Briar Thorn Spire — Tangled Forest Vine & Barbed Teal-Emerald Thorn (24x38)
  atlas.set('briar_thorn_spire', bakeSprite(24, 38, (px) => {
    // Mossy root base
    px(3, 32, 18, 4, '#14532d');
    px(5, 30, 14, 4, '#166534');
    px(7, 30, 10, 2, '#2dd4bf');
    // Coiled dark-briar central thorn stalk
    px(9, 8, 6, 24, '#064e3b');
    px(10, 4, 4, 27, '#15803d');
    px(11, 1, 2, 28, '#5eead4');
    // Razor side-barbs jutting outward
    px(5, 22, 5, 3, '#166534');
    px(4, 21, 3, 2, '#4ade80');
    px(14, 18, 5, 3, '#166534');
    px(17, 17, 3, 2, '#4ade80');
    px(6, 12, 4, 3, '#0f766e');
    px(5, 11, 2, 2, '#99f6e4');
    px(14, 9, 4, 2, '#2dd4bf');
    // Glinting pale-mint needle tip
    px(11, 1, 2, 4, '#ffffff');
  }));

  // 74. Primal Fang Crest — Spectral Beast Jaw & Claw Burst (30x22)
  atlas.set('primal_fang_crest', bakeSprite(30, 22, (px) => {
    // Upper arched beast fangs
    px(4, 2, 22, 3, '#0f766e');
    px(6, 4, 18, 2, '#34d399');
    px(7, 5, 3, 6, '#ecfdf5');
    px(13, 5, 4, 5, '#d1fae5');
    px(20, 5, 3, 6, '#ecfdf5');
    // Lower opposing fangs
    px(4, 17, 22, 3, '#0f766e');
    px(6, 16, 18, 2, '#34d399');
    px(8, 12, 3, 5, '#ecfdf5');
    px(14, 13, 3, 4, '#d1fae5');
    px(19, 12, 3, 5, '#ecfdf5');
    // Glowing emerald-amber bite flash at center
    px(10, 9, 10, 4, '#4ade80');
    px(12, 10, 6, 2, '#fef08a');
    px(14, 10, 2, 2, '#ffffff');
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
