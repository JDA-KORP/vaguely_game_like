/**
 * Pre-baked Offscreen Pixel-Art VFX Sprite Atlas (20x20 to 26x26, 1px #1b141a Outlines)
 * High-contrast highlights, rendered with imageSmoothingEnabled = false.
 */

const OUTLINE_RGB = [27, 20, 26]; // #1b141a
const atlas = new Map();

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
  if (atlas.size > 0) return atlas;

  // 1. Pixel Arrow (24x12): Broad steel arrowhead, oak shaft, emerald/white fletching
  atlas.set('arrow', bakeSprite(24, 12, (px) => {
    px(1, 2, 5, 2, '#4ade80');
    px(1, 8, 5, 2, '#4ade80');
    px(2, 4, 4, 4, '#f8fafc');
    px(5, 5, 11, 2, '#a47148'); // oak shaft
    px(5, 5, 11, 1, '#d4a373'); // shaft highlight
    px(15, 2, 4, 8, '#94a3b8'); // steel broadhead
    px(18, 3, 3, 6, '#e2e8f0');
    px(20, 4, 3, 4, '#ffffff'); // tip glint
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

  return atlas;
}

export function getVfxSprite(key) {
  if (atlas.size === 0) initVfxAtlas();
  return atlas.get(key) || atlas.get('bolt_violet');
}
