/**
 * Bespoke 64x64 Pixel-Art Weapon Sprite Generator
 *
 * Synthesizes 35 crisp 16-bit/32-bit Ragnarok-Online-style weapon sprites
 * (13 quirky Unique weapons, 7 endgame Mythic weapons, and 15 Class Set weapons)
 * onto cached transparent 64x64 canvases (32x32 logical pixels scaled 2x with
 * automatic crisp 1px dark outlines and diagonal hand-grip alignment).
 *
 * Shared by both hero.js (equipped in-hand sprites) and items.js (inventory icons
 * and floor loot drops) for 100% visual parity.
 */

const OUTLINE = '#120e18';

function createPixelGrid(size = 32) {
  const buf = new Array(size * size).fill(null);

  const inBounds = (x, y) => x >= 0 && y >= 0 && x < size && y < size;

  const px = (x, y, col) => {
    const ix = Math.round(x);
    const iy = Math.round(y);
    if (!inBounds(ix, iy)) return;
    buf[iy * size + ix] = col;
  };

  const get = (x, y) => {
    if (!inBounds(x, y)) return null;
    return buf[y * size + x];
  };

  const rect = (x, y, w, h, col) => {
    const x0 = Math.round(x);
    const y0 = Math.round(y);
    for (let dy = 0; dy < h; dy++) {
      for (let dx = 0; dx < w; dx++) {
        px(x0 + dx, y0 + dy, col);
      }
    }
  };

  const disc = (cx, cy, rx, ry, col) => {
    const isCircle = typeof ry === 'string';
    const rY = isCircle ? rx : (ry ?? rx);
    const fill = isCircle ? ry : col;
    const minX = Math.floor(cx - rx - 1);
    const maxX = Math.ceil(cx + rx + 1);
    const minY = Math.floor(cy - rY - 1);
    const maxY = Math.ceil(cy + rY + 1);
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const nx = (x - cx) / Math.max(0.5, rx);
        const ny = (y - cy) / Math.max(0.5, rY);
        if (nx * nx + ny * ny <= 1.0) px(x, y, fill);
      }
    }
  };

  const line = (x0, y0, x1, y1, col, thickness = 1) => {
    const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2));
    const half = (thickness - 1) * 0.5;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const cx = x0 + (x1 - x0) * t;
      const cy = y0 + (y1 - y0) * t;
      if (thickness <= 1) {
        px(cx, cy, col);
      } else {
        for (let oy = -half; oy <= half; oy += 0.5) {
          for (let ox = -half; ox <= half; ox += 0.5) {
            if (ox * ox + oy * oy <= half * half + 0.35) {
              px(cx + ox, cy + oy, col);
            }
          }
        }
      }
    }
  };

  const poly = (pts, col) => {
    if (!pts || pts.length < 3) return;
    let minY = size;
    let maxY = 0;
    for (const [, py] of pts) {
      if (py < minY) minY = Math.floor(py);
      if (py > maxY) maxY = Math.ceil(py);
    }
    minY = Math.max(0, minY);
    maxY = Math.min(size - 1, maxY);
    for (let y = minY; y <= maxY; y++) {
      const xs = [];
      for (let i = 0; i < pts.length; i++) {
        const [x1, y1] = pts[i];
        const [x2, y2] = pts[(i + 1) % pts.length];
        if ((y1 <= y && y2 > y) || (y2 <= y && y1 > y)) {
          const x = x1 + ((y - y1) * (x2 - x1)) / (y2 - y1);
          xs.push(x);
        }
      }
      xs.sort((a, b) => a - b);
      for (let i = 0; i < xs.length - 1; i += 2) {
        const xStart = Math.max(0, Math.floor(xs[i]));
        const xEnd = Math.min(size - 1, Math.ceil(xs[i + 1]));
        for (let x = xStart; x <= xEnd; x++) px(x, y, col);
      }
    }
  };

  const autoOutline = (outlineCol = OUTLINE) => {
    const toOutline = [];
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        if (buf[y * size + x]) continue;
        if (
          get(x - 1, y) ||
          get(x + 1, y) ||
          get(x, y - 1) ||
          get(x, y + 1)
        ) {
          toOutline.push([x, y]);
        }
      }
    }
    for (const [x, y] of toOutline) {
      buf[y * size + x] = outlineCol;
    }
  };

  const toCanvas = (outSize = 64) => {
    if (typeof document === 'undefined') return null;
    const c = document.createElement('canvas');
    c.width = outSize;
    c.height = outSize;
    const ctx = c.getContext('2d');
    if (!ctx) return null;
    ctx.imageSmoothingEnabled = false;
    const s = outSize / size;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const col = buf[y * size + x];
        if (!col) continue;
        ctx.fillStyle = col;
        ctx.fillRect(Math.round(x * s), Math.round(y * s), Math.ceil(s), Math.ceil(s));
      }
    }
    return c;
  };

  return { px, rect, disc, line, poly, autoOutline, toCanvas };
}

/**
 * Grip metadata for hero.js (64x64 calibrated scale & pivot points).
 */
export const CUSTOM_WEAPON_META = Object.freeze({
  // 14 Unique Weapons
  wpn_u_bat:        { gx: 0.20, gy: 0.80, scale: 1.02, mirrorBladeWhenBaseFlip: true, noTint: true },
  wpn_u_chair:      { gx: 0.22, gy: 0.78, scale: 1.18, mirrorBladeWhenBaseFlip: true, noTint: true },
  wpn_u_marlin:     { gx: 0.20, gy: 0.80, scale: 1.14, mirrorBladeWhenBaseFlip: true, noTint: true },
  wpn_u_skillet:    { gx: 0.20, gy: 0.80, scale: 0.98, mirrorBladeWhenBaseFlip: true, noTint: true },
  wpn_u_katana:     { gx: 0.22, gy: 0.78, scale: 1.12, mirrorBladeWhenBaseFlip: true, noTint: true },
  wpn_u_cleaver:    { gx: 0.22, gy: 0.78, scale: 1.06, mirrorBladeWhenBaseFlip: true, noTint: true },
  wpn_u_slingshot:  { gx: 0.50, gy: 0.64, scale: 0.96, isBow: true, isUprightBow: true, facing: 'right', noTint: true },
  wpn_u_crossbow:   { gx: 0.48, gy: 0.58, scale: 0.98, isBow: true, bowBaseRot: -0.74, facing: 'right', noTint: true },
  wpn_u_stopsign:   { gx: 0.26, gy: 0.74, scale: 1.18, mirrorBladeWhenBaseFlip: true, noTint: true },
  wpn_u_broom:      { gx: 0.34, gy: 0.66, scale: 1.14, mirrorBladeWhenBaseFlip: true, noTint: true },
  wpn_u_duckwand:   { gx: 0.22, gy: 0.78, scale: 0.96, mirrorBladeWhenBaseFlip: true, noTint: true },
  wpn_u_shears:     { gx: 0.22, gy: 0.78, scale: 1.02, mirrorBladeWhenBaseFlip: true, noTint: true },
  wpn_u_bell:       { gx: 0.22, gy: 0.78, scale: 1.02, mirrorBladeWhenBaseFlip: true, noTint: true },
  wpn_u_goldrifle:  { gx: 0.64, gy: 0.46, scale: 1.24, isRifle: true, facing: 'right', noTint: true },

  // 7 Endgame Mythic Weapons
  wpn_m_ragnarok:   { gx: 0.22, gy: 0.78, scale: 1.18, mirrorBladeWhenBaseFlip: true, noTint: true },
  wpn_m_scythe:     { gx: 0.34, gy: 0.66, scale: 1.20, mirrorBladeWhenBaseFlip: true, noTint: true },
  wpn_m_starfall:   { gx: 0.56, gy: 0.56, scale: 1.08, isBow: true, isUprightBow: true, facing: 'right', noTint: true },
  wpn_m_voidfang:   { gx: 0.20, gy: 0.80, scale: 1.00, mirrorBladeWhenBaseFlip: true, noTint: true },
  wpn_m_halberd:    { gx: 0.34, gy: 0.66, scale: 1.20, mirrorBladeWhenBaseFlip: true, noTint: true },
  wpn_m_seraphim:   { gx: 0.22, gy: 0.78, scale: 1.04, mirrorBladeWhenBaseFlip: true, noTint: true },
  wpn_m_worldender: { gx: 0.24, gy: 0.76, scale: 1.16, mirrorBladeWhenBaseFlip: true, noTint: true },

  // 15 Class Set Weapons
  wpn_set_astral:      { gx: 0.22, gy: 0.78, scale: 1.02, mirrorBladeWhenBaseFlip: true, noTint: true },
  wpn_set_ossuary:     { gx: 0.34, gy: 0.66, scale: 1.12, mirrorBladeWhenBaseFlip: true, noTint: true },
  wpn_set_marrow:      { gx: 0.22, gy: 0.78, scale: 0.94, mirrorBladeWhenBaseFlip: true, noTint: true },
  wpn_set_titan:       { gx: 0.22, gy: 0.78, scale: 1.06, mirrorBladeWhenBaseFlip: true, noTint: true },
  wpn_set_bloodreaver: { gx: 0.24, gy: 0.76, scale: 1.06, mirrorBladeWhenBaseFlip: true, noTint: true },
  wpn_set_alphas:      { gx: 0.56, gy: 0.56, scale: 1.02, isBow: true, isUprightBow: true, facing: 'right', noTint: true },
  wpn_set_tempest:     { gx: 0.56, gy: 0.56, scale: 1.02, isBow: true, isUprightBow: true, facing: 'right', noTint: true },
  wpn_set_coven:       { gx: 0.34, gy: 0.66, scale: 1.10, mirrorBladeWhenBaseFlip: true, noTint: true },
  wpn_set_stormweaver: { gx: 0.22, gy: 0.78, scale: 0.94, mirrorBladeWhenBaseFlip: true, noTint: true },
  wpn_set_nightmare:   { gx: 0.20, gy: 0.80, scale: 0.96, mirrorBladeWhenBaseFlip: true, noTint: true },
  wpn_set_viper:       { gx: 0.20, gy: 0.80, scale: 0.96, mirrorBladeWhenBaseFlip: true, noTint: true },
  wpn_set_dawn:        { gx: 0.22, gy: 0.78, scale: 0.96, mirrorBladeWhenBaseFlip: true, noTint: true },
  wpn_set_solar:       { gx: 0.22, gy: 0.78, scale: 1.00, mirrorBladeWhenBaseFlip: true, noTint: true },
  wpn_set_oath:        { gx: 0.34, gy: 0.66, scale: 1.16, mirrorBladeWhenBaseFlip: true, noTint: true },
  wpn_set_verdict:     { gx: 0.22, gy: 0.78, scale: 1.04, mirrorBladeWhenBaseFlip: true, noTint: true },
});

const DRAWERS = {
  // =========================================================================
  // 13 UNIQUE WEAPONS (Private-server RO flair + unforgettable silhouettes)
  // =========================================================================

  // 1. Grand Slam Slugger (Barbed-wire wooden baseball bat w/ red grip tape)
  wpn_u_bat(g) {
    // Pommel knob
    g.disc(5, 27, 1.8, '#5c361a');
    g.px(4, 26, '#c28b59');
    // Taped grip
    g.line(6, 26, 12, 20, '#b91c1c', 2.4);
    g.px(7, 25, '#f87171');
    g.px(9, 23, '#f87171');
    g.px(11, 21, '#f87171');
    // Expanding turned-ash barrel
    g.poly([[11, 19], [23, 5], [27, 5], [27, 9], [13, 21]], '#c28b59');
    g.poly([[12, 20], [25, 7], [27, 9], [13, 21]], '#8f582c');
    // Highlight stripe along upper wood grain
    g.line(13, 17, 24, 6, '#f3d4a4', 1.2);
    // Iron barrel band + barbed wire coils & spikes
    g.line(18, 11, 21, 14, '#64748b', 1.4);
    g.line(21, 8, 24, 11, '#94a3b8', 1.4);
    g.line(16, 13, 19, 16, '#475569', 1.2);
    // Nails / barbs sticking out
    g.line(19, 10, 17, 7, '#e2e8f0', 1);
    g.line(22, 13, 25, 15, '#e2e8f0', 1);
    g.line(22, 7, 21, 4, '#f8fafc', 1);
    g.line(25, 10, 28, 11, '#e2e8f0', 1);
    g.px(25, 7, '#fff7ed');
  },

  // 2. Unsanctioned Steel Chair (Folded WWE steel wrestling chair!)
  wpn_u_chair(g) {
    // Grip handle (bottom leg frame)
    g.line(5, 27, 13, 19, '#64748b', 2.2);
    g.line(6, 26, 13, 19, '#cbd5e1', 1);
    // Parallel folded back leg
    g.line(9, 28, 17, 20, '#475569', 1.8);
    // Folded steel chair frame body (rectangular tilted silhouette)
    g.poly([[10, 16], [22, 4], [28, 10], [16, 22]], '#64748b');
    g.poly([[11, 16], [22, 5], [27, 10], [16, 21]], '#94a3b8');
    // Recessed seat pan & upper backrest cutout
    g.poly([[14, 15], [19, 10], [23, 14], [18, 19]], '#cbd5e1');
    g.poly([[15, 15], [19, 11], [22, 14], [18, 18]], '#475569');
    // Upper backrest slat
    g.poly([[20, 7], [22, 5], [26, 9], [24, 11]], '#e2e8f0');
    // Cross-brace & metallic specular gleam
    g.line(11, 21, 15, 21, '#334155', 1.2);
    g.line(12, 15, 21, 6, '#f8fafc', 1);
    g.px(23, 6, '#ffffff');
    g.px(16, 17, '#e2e8f0');
    // Little battle dent + scuff mark
    g.px(19, 14, '#1e293b');
    g.px(20, 13, '#f8fafc');
  },

  // 3. Frozen King Marlin (Giant icy blue swordfish held by its forked tail!)
  wpn_u_marlin(g) {
    // Forked tail fin grip at bottom-left
    g.poly([[4, 24], [8, 25], [6, 29], [5, 26]], '#0284c7');
    g.poly([[6, 27], [10, 24], [9, 28]], '#0369a1');
    // Streamlined torpedo fish body
    g.poly([[8, 24], [14, 14], [22, 9], [24, 12], [18, 20], [10, 25]], '#0284c7');
    // Silver belly half
    g.poly([[10, 24], [16, 17], [23, 11], [23, 13], [17, 20], [11, 25]], '#cbd5e1');
    g.line(12, 22, 21, 13, '#f1f5f9', 1);
    // Deep cobalt back ridge
    g.line(10, 21, 20, 10, '#1d4ed8', 1.6);
    // Spiky blue sailfish/marlin dorsal fin!
    g.poly([[12, 16], [11, 10], [15, 11], [19, 9], [16, 14]], '#38bdf8');
    g.px(12, 11, '#e0f2fe');
    g.px(15, 11, '#bae6fd');
    // Pectoral fin
    g.poly([[16, 19], [20, 22], [19, 18]], '#0369a1');
    // Long needle swordfish bill pointing top-right!
    g.line(22, 10, 29, 3, '#38bdf8', 1.6);
    g.line(23, 9, 29, 3, '#e0f2fe', 1);
    // Big googly frozen eye
    g.disc(20, 12, 1.3, '#ffffff');
    g.px(20, 12, '#0f172a');
    // Frost glints
    g.px(16, 8, '#e0f2fe');
    g.px(27, 7, '#bae6fd');
  },

  // 4. Grandma's Cast-Iron Skillet (Heavy blackened frying pan glowing hot!)
  wpn_u_skillet(g) {
    // Cast-iron handle with hanging hole
    g.line(5, 27, 15, 17, '#334155', 2.6);
    g.line(6, 26, 14, 18, '#64748b', 1);
    g.px(6, 26, '#0f172a');
    // Heavy round skillet body
    g.disc(20, 12, 7.2, '#1e293b');
    g.disc(20, 12, 5.8, '#334155');
    // Inner pan depression + subtle seasoned metallic sheen
    g.disc(20, 12, 4.6, '#18181b');
    // Pouring spouts on left/right rim
    g.px(14, 8, '#475569');
    g.px(25, 17, '#475569');
    // Searing hot red-orange glow patch on the pan face!
    g.disc(21, 11, 2.8, '#7c2d12');
    g.disc(21, 11, 1.8, '#ea580c');
    g.px(21, 10, '#fde047');
    // Rim highlight + sizzling spark
    g.line(15, 8, 22, 6, '#94a3b8', 1);
    g.px(26, 6, '#fb923c');
    g.px(28, 9, '#fde047');
  },

  // 5. Muramasa, Whisper of Ash (Sleek curved crimson-edged eastern katana)
  wpn_u_katana(g) {
    // Diamond-wrapped tsuka handle
    g.line(4, 28, 10, 22, '#1f2937', 2.4);
    g.px(5, 27, '#dc2626');
    g.px(7, 25, '#dc2626');
    g.px(9, 23, '#dc2626');
    // Golden tsuba disc guard
    g.line(8, 20, 12, 24, '#d97706', 2.0);
    g.px(10, 22, '#fde047');
    // Gracefully curved odachi blade
    g.poly([[10, 21], [16, 13], [23, 7], [29, 3], [27, 7], [20, 14], [12, 22]], '#94a3b8');
    // Razor bright steel spine
    g.line(11, 20, 22, 8, '#f8fafc', 1.1);
    g.line(22, 8, 29, 3, '#ffffff', 1.0);
    // Cursed crimson hamon temper wave along cutting edge
    g.line(13, 21, 21, 13, '#ef4444', 1.1);
    g.line(21, 13, 28, 5, '#fb7185', 1.0);
    // Wispy ash-red glint
    g.px(26, 4, '#ffffff');
    g.px(18, 10, '#fecdd3');
  },

  // 6. Butcher's Saw-Cleaver (Oversized jagged-spine cleaver dripping crimson)
  wpn_u_cleaver(g) {
    // Bone-wrapped grip
    g.line(5, 27, 12, 20, '#78350f', 2.6);
    g.px(7, 25, '#e7e5e4');
    g.px(9, 23, '#e7e5e4');
    // Huge rectangular butcher cleaver blade
    g.poly([[11, 18], [22, 6], [28, 12], [17, 24]], '#64748b');
    g.poly([[12, 18], [22, 7], [27, 12], [17, 23]], '#94a3b8');
    // Hanging cleaver hole near tip
    g.disc(23, 10, 1.3, '#120e18');
    // Jagged saw-teeth along upper spine
    g.px(14, 13, '#cbd5e1');
    g.px(16, 11, '#cbd5e1');
    g.px(18, 9, '#cbd5e1');
    g.px(20, 7, '#cbd5e1');
    // Gleaming cutting edge + crimson stain
    g.line(17, 23, 27, 12, '#f8fafc', 1.4);
    g.line(19, 20, 26, 13, '#b91c1c', 1.4);
    g.px(22, 18, '#ef4444');
    g.px(24, 16, '#ef4444');
    g.px(25, 19, '#dc2626');
  },

  // 7. Goblin Y-Slingshot (Gnarled oak Y-fork with red bands & boulder!)
  wpn_u_slingshot(g) {
    // Upright wooden handle stem
    g.line(15, 28, 15, 17, '#78350f', 3.0);
    g.line(15, 27, 15, 17, '#b45309', 1.2);
    // Leather grip wrap
    g.rect(14, 21, 3, 4, '#451a03');
    g.px(15, 22, '#d97706');
    // Left & right forked Y-arms
    g.line(15, 17, 9, 8, '#78350f', 2.8);
    g.line(15, 17, 9, 8, '#b45309', 1.0);
    g.line(15, 17, 22, 8, '#78350f', 2.8);
    g.line(15, 17, 22, 8, '#b45309', 1.0);
    // Stretched bright-red elastic bands pulled back to pouch
    g.line(9, 9, 16, 12, '#dc2626', 1.4);
    g.line(22, 9, 16, 12, '#ef4444', 1.4);
    // Leather pouch + hefty smooth river boulder ready to fire!
    g.disc(16, 12, 2.8, '#78716c');
    g.disc(15.5, 11.5, 1.8, '#a8a29e');
    g.px(15, 11, '#f5f5f4');
  },

  // 8. Clockwork Repeating Crossbow (Mahogany & brass auto-crossbow)
  wpn_u_crossbow(g) {
    // Diagonal stock body
    g.line(7, 25, 23, 9, '#7c2d12', 3.0);
    g.line(8, 24, 22, 10, '#b45309', 1.2);
    // Steel cross-prod bow limbs
    g.line(12, 8, 24, 20, '#475569', 2.4);
    g.line(12, 8, 24, 20, '#cbd5e1', 1.0);
    // Bowstring drawn back
    g.line(12, 8, 13, 19, '#fde68a', 1.0);
    g.line(24, 20, 13, 19, '#fde68a', 1.0);
    // Brass clockwork repeating drum magazine on top!
    g.disc(16, 14, 3.6, '#b45309');
    g.disc(16, 14, 2.4, '#f59e0b');
    g.px(16, 14, '#fef08a');
    g.px(14, 12, '#fde047');
    g.px(18, 16, '#92400e');
    // Glowing brass bolt loaded on rail
    g.line(18, 14, 27, 5, '#fbbf24', 1.4);
    g.px(27, 5, '#ffffff');
  },

  // 9. Guild Hall Stop-Sign (Bent road pole + crimson octagonal STOP sign!)
  wpn_u_stopsign(g) {
    // Bent galvanized metal road-post pole
    g.line(5, 28, 15, 17, '#64748b', 2.4);
    g.line(6, 27, 15, 17, '#cbd5e1', 1.0);
    // Mounting bolt collar
    g.rect(14, 15, 3, 3, '#475569');
    // Octagonal crimson STOP sign head!
    g.poly([
      [18, 4], [24, 4], [28, 8], [28, 14],
      [24, 18], [18, 18], [14, 14], [14, 8],
    ], '#f8fafc');
    g.poly([
      [19, 5], [23, 5], [27, 9], [27, 13],
      [23, 17], [19, 17], [15, 13], [15, 9],
    ], '#dc2626');
    // Subtle top bevel & battle-dent highlight
    g.line(19, 6, 23, 6, '#f87171', 1);
    // Crisp white pixel letters "STOP" bar across middle
    g.rect(16, 10, 2, 3, '#ffffff'); // S
    g.rect(19, 10, 2, 3, '#ffffff'); // T
    g.rect(22, 10, 2, 3, '#ffffff'); // O
    g.rect(25, 10, 2, 3, '#ffffff'); // P
    g.px(17, 11, '#dc2626');
    g.px(20, 12, '#dc2626');
    g.px(23, 11, '#dc2626');
    g.px(26, 12, '#dc2626');
  },

  // 10. Witch's Turbo Broomstick (Gnarled broom + straw bristles + purple thrusters!)
  wpn_u_broom(g) {
    // Gnarled broomstick handle
    g.line(5, 27, 20, 12, '#5c361a', 2.4);
    g.line(6, 26, 19, 13, '#9a6338', 1.0);
    // Glowing purple arcane thruster strap & booster crystal!
    g.line(16, 12, 20, 16, '#7e22ce', 2.2);
    g.disc(19, 13, 2.2, '#c084fc');
    g.px(19, 13, '#ffffff');
    // Sweeping golden straw broom head
    g.poly([[18, 12], [25, 3], [29, 7], [28, 11], [21, 15]], '#ca8a04');
    g.poly([[19, 12], [25, 4], [28, 7], [20, 13]], '#facc15');
    // Straw bristle lines
    g.line(21, 11, 27, 5, '#fef08a', 1);
    g.line(22, 13, 28, 9, '#a16207', 1);
    // Fluttering violet-star ribbon & thruster sparks
    g.line(15, 15, 12, 19, '#a855f7', 1.2);
    g.px(11, 20, '#fde047');
    g.px(27, 13, '#e879f9');
    g.px(29, 4, '#f0abfc');
  },

  // 11. Archmage Duck-Scepter (Gilded arcane wand topped with a crowned rubber ducky!)
  wpn_u_duckwand(g) {
    // Ornate gilded wand shaft
    g.line(5, 27, 17, 15, '#b45309', 2.4);
    g.line(6, 26, 16, 16, '#fde047', 1.0);
    g.disc(5, 27, 1.8, '#7e22ce');
    // Pedestal collar
    g.line(14, 14, 18, 18, '#f59e0b', 2.0);
    // Bright yellow rubber ducky body & head!
    g.disc(20, 13, 4.0, '#eab308');
    g.disc(20, 12.5, 3.2, '#facc15');
    g.disc(22, 9, 3.0, '#facc15');
    g.px(21, 8, '#fef9c3');
    // Cute orange bill pointing right!
    g.rect(25, 9, 3, 2, '#f97316');
    g.px(26, 9, '#fdba74');
    // Dead-serious dark eye
    g.px(23, 8, '#0f172a');
    g.px(23, 7, '#ffffff');
    // Tiny royal crown perched on duck's head!
    g.rect(20, 5, 4, 2, '#f59e0b');
    g.px(20, 4, '#fde047');
    g.px(22, 4, '#fde047');
    g.px(23, 4, '#fde047');
    g.px(22, 5, '#a855f7');
    // Crackling eldritch lightning sparks
    g.px(15, 7, '#38bdf8');
    g.px(27, 5, '#fde047');
    g.px(26, 15, '#c084fc');
  },

  // 12. Tailor's Giant Shears (Parted twin-blade giant iron scissors!)
  wpn_u_shears(g) {
    // Twin finger-loop handles at bottom-left
    g.disc(6, 23, 2.8, '#64748b');
    g.disc(6, 23, 1.3, '#120e18');
    g.disc(10, 27, 2.8, '#64748b');
    g.disc(10, 27, 1.3, '#120e18');
    // Upper scissor blade (angled slightly up-right)
    g.poly([[8, 22], [14, 17], [26, 4], [24, 9], [15, 19]], '#cbd5e1');
    g.line(15, 17, 26, 4, '#ffffff', 1);
    // Lower scissor blade (angled slightly right-up in wicked V-snip!)
    g.poly([[11, 25], [16, 19], [29, 12], [25, 16], [14, 23]], '#94a3b8');
    g.line(16, 20, 29, 12, '#f1f5f9', 1);
    // Ornate brass pivot screw
    g.disc(14, 19, 1.8, '#d97706');
    g.px(14, 19, '#fde047');
    // Razor magenta glint at tips
    g.px(26, 4, '#f472b6');
    g.px(29, 12, '#f472b6');
  },

  // 13. Cathedral Brass Bell-Mace (Cracked giant church bell on a mahogany pole)
  wpn_u_bell(g) {
    // Mahogany mace shaft
    g.line(5, 27, 16, 16, '#7c2d12', 2.6);
    g.line(6, 26, 15, 17, '#b45309', 1.0);
    g.disc(5, 27, 1.8, '#d97706');
    // Flared ornate brass cathedral bell!
    g.poly([[15, 12], [21, 5], [27, 11], [23, 20], [13, 17]], '#b45309');
    g.poly([[16, 12], [21, 6], [26, 11], [22, 18], [15, 16]], '#eab308');
    g.line(17, 12, 22, 7, '#fef08a', 1.4);
    // Bell lip & hanging clapper
    g.line(14, 17, 23, 19, '#92400e', 1.6);
    g.disc(19, 19, 1.5, '#78350f');
    // Iconic crack & holy cross emblem
    g.line(21, 10, 20, 14, '#451a03', 1);
    g.px(23, 12, '#fef9c3');
    // Golden resonance sparkles
    g.px(27, 7, '#fef08a');
    g.px(14, 8, '#fde047');
    g.px(26, 16, '#fef08a');
  },

  // 14. 24K Gilded Assault Rifle (Horizontal 24K carbine w/ stock, banana mag, red-dot optic & muzzle brake!)
  wpn_u_goldrifle(g) {
    // 24K gilded buttstock on the left (tucks right into Ranger's shoulder)
    g.poly([[1, 13], [7, 13], [7, 17], [2, 20], [1, 19]], '#b45309');
    g.poly([[2, 13], [7, 13], [7, 16], [2, 18]], '#eab308');
    g.line(2, 13, 7, 13, '#fef08a', 1);
    g.rect(1, 13, 1, 7, '#1e293b'); // rubberized buttpad
    // Dark tactical pistol grip & trigger guard
    g.poly([[8, 17], [11, 17], [9, 23], [7, 22]], '#1e293b');
    g.px(9, 22, '#f59e0b');
    g.rect(11, 17, 2, 2, '#92400e');
    // Glossy 24K gold upper & lower receiver
    g.rect(7, 12, 13, 5, '#b45309');
    g.rect(7, 12, 13, 4, '#eab308');
    g.rect(7, 12, 13, 2, '#fde047');
    g.px(13, 14, '#78350f'); // ejection port
    g.px(14, 14, '#451a03');
    // Top Picatinny rail + holographic red-dot optic sight
    g.rect(9, 10, 8, 2, '#92400e');
    g.rect(10, 9, 5, 2, '#1e293b');
    g.rect(11, 9, 3, 1, '#fde047');
    g.px(14, 10, '#ef4444'); // glowing red-dot lens
    // Iconic curved 24K banana magazine dropping forward-down!
    g.poly([[14, 17], [18, 17], [20, 23], [17, 25], [15, 22]], '#b45309');
    g.poly([[15, 17], [17, 17], [19, 23], [17, 24]], '#facc15');
    g.line(16, 18, 18, 23, '#fef9c3', 1);
    // Vented tactical gilded handguard
    g.rect(19, 12, 6, 4, '#b45309');
    g.rect(19, 12, 6, 3, '#facc15');
    g.px(20, 14, '#451a03');
    g.px(22, 14, '#451a03');
    g.px(24, 14, '#451a03');
    // Extended barrel, front iron sight post & tactical muzzle brake
    g.rect(25, 13, 5, 2, '#92400e');
    g.rect(25, 13, 5, 1, '#fde047');
    g.rect(26, 11, 1, 2, '#b45309'); // front sight post
    g.rect(29, 12, 2, 3, '#eab308'); // muzzle brake
    g.px(30, 13, '#fef9c3');
    // 24K specular bling glints
    g.px(9, 12, '#ffffff');
    g.px(17, 12, '#ffffff');
    g.px(23, 12, '#ffffff');
    g.px(30, 12, '#ffffff');
  },

  // =========================================================================
  // 7 ENDGAME MYTHIC WEAPONS (Iconic dark-fantasy powerhouses)
  // =========================================================================

  // 14. Ragnarok, Twin-Sun Greatsword
  wpn_m_ragnarok(g) {
    // Pommel & crimson-gold hilt
    g.disc(4, 28, 2.0, '#f59e0b');
    g.line(5, 27, 11, 21, '#7f1d1d', 2.4);
    // Flared solar-wing crossguard
    g.poly([[6, 17], [12, 20], [15, 26], [11, 23], [8, 21]], '#f59e0b');
    g.line(7, 18, 14, 25, '#fef08a', 1);
    // Twin split greatsword blades framing glowing solar core
    g.poly([[11, 19], [25, 3], [29, 3], [29, 7], [13, 21]], '#ea580c');
    g.poly([[12, 19], [25, 4], [28, 4], [28, 7], [14, 20]], '#fbbf24');
    // Central glowing twin-sun channel
    g.line(14, 18, 26, 6, '#fffbeb', 1.6);
    g.disc(14, 18, 2.2, '#fef08a');
    g.px(14, 18, '#ffffff');
    // Molten flame wisps
    g.px(19, 8, '#f97316');
    g.px(24, 12, '#f97316');
    g.px(28, 3, '#ffffff');
  },

  // 15. Boreal Soul-Scythe
  wpn_m_scythe(g) {
    // Tall dark bone-and-obsidian haft
    g.line(5, 28, 23, 8, '#334155', 2.4);
    g.line(6, 27, 22, 9, '#64748b', 1.0);
    g.disc(5, 28, 1.8, '#38bdf8');
    // Sweeping crescent glacial scythe blade!
    g.poly([
      [22, 7], [17, 4], [11, 5], [7, 10],
      [12, 8], [17, 8], [21, 11],
    ], '#0284c7');
    g.poly([
      [22, 7], [17, 5], [11, 6], [8, 9],
      [13, 7], [18, 7], [21, 9],
    ], '#7dd3fc');
    g.line(8, 9, 17, 5, '#f0f9ff', 1.0);
    // Soul crystal eye at collar
    g.disc(22, 9, 2.2, '#0ea5e9');
    g.px(22, 9, '#e0f2fe');
    // Trailing frost wisps
    g.px(9, 13, '#38bdf8');
    g.px(13, 11, '#bae6fd');
    g.px(26, 6, '#e0f2fe');
  },

  // 16. Starfall Greatbow
  wpn_m_starfall(g) {
    // Sweeping cosmic indigo bow limbs (upright bow silhouette)
    g.line(18, 4, 24, 11, '#312e81', 3.0);
    g.line(24, 11, 24, 21, '#4338ca', 3.0);
    g.line(24, 21, 18, 28, '#312e81', 3.0);
    g.line(19, 5, 24, 11, '#818cf8', 1.2);
    g.line(24, 11, 24, 21, '#c084fc', 1.2);
    g.line(24, 21, 19, 27, '#818cf8', 1.2);
    // Golden star-winged limb tips
    g.disc(18, 4, 1.8, '#f59e0b');
    g.disc(18, 28, 1.8, '#f59e0b');
    g.px(18, 4, '#fef08a');
    g.px(18, 28, '#fef08a');
    // Luminous comet-silk bowstring
    g.line(17, 5, 11, 16, '#e9d5ff', 1.0);
    g.line(17, 27, 11, 16, '#e9d5ff', 1.0);
    // Blazing starlight arrow nocked!
    g.line(11, 16, 28, 16, '#fde047', 1.4);
    g.poly([[25, 14], [29, 16], [25, 18]], '#ffffff');
    g.px(22, 16, '#ffffff');
  },

  // 17. Voidfang Twin-Katar
  wpn_m_voidfang(g) {
    // Katar gauntlet crossbar grip
    g.line(5, 23, 10, 28, '#3b0764', 2.4);
    g.line(7, 21, 12, 26, '#7e22ce', 2.0);
    // Twin diverging void-obsidian blades!
    g.poly([[9, 20], [23, 4], [22, 10], [13, 21]], '#581c87');
    g.poly([[12, 23], [28, 9], [23, 15], [14, 24]], '#581c87');
    // Glowing magenta void edges
    g.line(11, 19, 23, 4, '#e879f9', 1.2);
    g.line(14, 22, 28, 9, '#e879f9', 1.2);
    g.px(23, 4, '#ffffff');
    g.px(28, 9, '#ffffff');
    // Void core jewel
    g.disc(11, 22, 1.8, '#d946ef');
    g.px(11, 22, '#fdf4ff');
  },

  // 18. Aurelia, Dawnbreaker Halberd
  wpn_m_halberd(g) {
    // Long gilded halberd shaft
    g.line(4, 28, 24, 8, '#78350f', 2.2);
    g.line(5, 27, 23, 9, '#d97706', 1.0);
    // Radiant spear point
    g.poly([[22, 8], [29, 3], [24, 10]], '#fef08a');
    g.px(29, 3, '#ffffff');
    // Winged golden-steel crescent axe blade
    g.poly([[16, 13], [14, 6], [21, 7], [23, 11], [19, 15]], '#f59e0b');
    g.poly([[16, 12], [15, 7], [20, 8], [19, 13]], '#f8fafc');
    // Back fluke spike
    g.poly([[21, 13], [26, 16], [22, 15]], '#f59e0b');
    // Crimson banner tassel
    g.line(17, 15, 16, 20, '#dc2626', 1.4);
    g.px(16, 21, '#f87171');
  },

  // 19. Seraphim's Astral Scepter
  wpn_m_seraphim(g) {
    // Ivory & gold shaft
    g.line(5, 27, 19, 13, '#d97706', 2.4);
    g.line(6, 26, 18, 14, '#fef3c7', 1.2);
    // Pair of feathered golden-white seraph wings!
    g.poly([[18, 12], [11, 6], [13, 12], [17, 14]], '#fef9c3');
    g.poly([[20, 14], [26, 21], [20, 19], [18, 15]], '#fef9c3');
    g.line(11, 6, 18, 12, '#f59e0b', 1);
    g.line(26, 21, 20, 14, '#f59e0b', 1);
    // Radiant golden halo & sun-crystal orb
    g.disc(23, 9, 4.2, '#f59e0b');
    g.disc(23, 9, 2.8, '#fef08a');
    g.disc(23, 9, 1.5, '#ffffff');
    g.px(27, 5, '#fef08a');
    g.px(19, 4, '#ffffff');
  },

  // 20. World-Ender Obsidian Cleaver
  wpn_m_worldender(g) {
    // Heavy volcanic iron shaft
    g.line(5, 27, 23, 9, '#27272a', 2.8);
    g.line(6, 26, 22, 10, '#52525b', 1.0);
    // Massive double-bearded obsidian war-axe head!
    g.poly([[14, 14], [14, 5], [23, 6], [26, 11], [19, 17]], '#18181b');
    g.poly([[17, 17], [26, 12], [28, 19], [22, 23], [16, 20]], '#18181b');
    // Glowing molten magma veins & fiery blade edges!
    g.line(14, 6, 23, 6, '#f97316', 1.4);
    g.line(26, 12, 27, 19, '#f97316', 1.4);
    g.line(17, 13, 22, 9, '#fb923c', 1.2);
    g.line(19, 16, 25, 16, '#fb923c', 1.2);
    g.px(20, 11, '#fef08a');
    g.px(24, 17, '#fef08a');
    g.px(15, 6, '#fde047');
  },

  // =========================================================================
  // 15 CLASS SET WEAPONS (Signature 5th piece for every set!)
  // =========================================================================

  // 21. Astral Starblade (Astral Conduit)
  wpn_set_astral(g) {
    g.line(5, 27, 10, 22, '#4c1d95', 2.2);
    g.line(7, 19, 13, 25, '#f59e0b', 2.0);
    g.poly([[10, 20], [26, 4], [28, 4], [28, 6], [12, 22]], '#7c3aed');
    g.line(12, 20, 27, 5, '#e9d5ff', 1.2);
    g.disc(10, 22, 1.8, '#fde047');
    g.px(22, 6, '#fde047');
    g.px(26, 10, '#c084fc');
  },

  // 22. Sovereign's Marrow Staff (Ossuary Sovereign)
  wpn_set_ossuary(g) {
    g.line(5, 27, 20, 12, '#d6d3d1', 2.2);
    g.line(6, 26, 19, 13, '#78716c', 1.0);
    // Bone ribcage cradle at crown
    g.poly([[17, 11], [19, 5], [25, 6], [27, 12], [21, 15]], '#e7e5e4');
    g.disc(22, 10, 3.0, '#10b981');
    g.disc(22, 10, 1.6, '#a7f3d0');
    g.px(21, 9, '#ffffff');
  },

  // 23. Bonecarver Spine-Wand (Marrow Harvester)
  wpn_set_marrow(g) {
    g.line(5, 27, 22, 10, '#e7e5e4', 2.2);
    // Vertebrae ridges along spine
    g.px(9, 21, '#f5f5f4');
    g.px(13, 17, '#f5f5f4');
    g.px(17, 13, '#f5f5f4');
    // Sharp glowing emerald marrow needle tip
    g.line(21, 11, 28, 4, '#22c55e', 2.0);
    g.line(22, 10, 28, 4, '#bbf7d0', 1.0);
    g.px(28, 4, '#ffffff');
  },

  // 24. Titan's Siegeblade (Bulwark of the Titan)
  wpn_set_titan(g) {
    g.line(5, 27, 10, 22, '#334155', 2.6);
    g.rect(7, 19, 7, 3, '#64748b');
    g.line(7, 20, 13, 20, '#cbd5e1', 1);
    // Broad fortress-steel blade
    g.poly([[10, 19], [24, 5], [28, 5], [28, 9], [14, 23]], '#64748b');
    g.poly([[11, 19], [24, 6], [27, 6], [27, 9], [14, 22]], '#94a3b8');
    g.line(13, 19, 26, 6, '#f8fafc', 1.4);
    g.line(15, 19, 24, 10, '#38bdf8', 1.0);
  },

  // 25. Bloodreaver's Waraxe (Bloodreaver's Fury)
  wpn_set_bloodreaver(g) {
    g.line(5, 27, 23, 9, '#450a0a', 2.4);
    g.poly([[15, 13], [16, 5], [24, 6], [26, 13], [19, 17]], '#991b1b');
    g.poly([[16, 13], [17, 6], [23, 7], [25, 12], [19, 15]], '#dc2626');
    g.line(17, 6, 24, 7, '#fca5a5', 1.2);
    g.line(24, 7, 25, 13, '#fecaca', 1.2);
    g.px(21, 11, '#fbbf24');
  },

  // 26. Fangwood Greatbow (Alpha's Kin)
  wpn_set_alphas(g) {
    g.line(17, 4, 23, 11, '#78350f', 2.8);
    g.line(23, 11, 23, 21, '#92400e', 2.8);
    g.line(23, 21, 17, 28, '#78350f', 2.8);
    // Bone wolf-fang tips & pelt grip
    g.line(17, 4, 14, 3, '#f5f5f4', 1.6);
    g.line(17, 28, 14, 29, '#f5f5f4', 1.6);
    g.rect(22, 14, 3, 4, '#d6d3d1');
    g.line(16, 5, 13, 16, '#e7e5e4', 1);
    g.line(16, 27, 13, 16, '#e7e5e4', 1);
    g.line(13, 16, 27, 16, '#b45309', 1.2);
    g.px(27, 16, '#f8fafc');
  },

  // 27. Gale-Striker Recurve (Tempest Quiver)
  wpn_set_tempest(g) {
    g.line(17, 4, 24, 11, '#0369a1', 2.8);
    g.line(24, 11, 24, 21, '#0284c7', 2.8);
    g.line(24, 21, 17, 28, '#0369a1', 2.8);
    g.line(18, 5, 24, 11, '#7dd3fc', 1.2);
    g.line(24, 21, 18, 27, '#7dd3fc', 1.2);
    g.line(16, 5, 12, 16, '#e0f2fe', 1);
    g.line(16, 27, 12, 16, '#e0f2fe', 1);
    g.line(12, 16, 28, 16, '#38bdf8', 1.4);
    g.px(28, 16, '#ffffff');
  },

  // 28. Blightbloom Hex-Staff (Coven of Ruin)
  wpn_set_coven(g) {
    g.line(5, 27, 19, 13, '#3f2e1c', 2.4);
    // Glowing toxic-emerald nightshade blossom crown
    g.disc(22, 10, 4.5, '#166534');
    g.disc(20, 8, 2.2, '#22c55e');
    g.disc(24, 8, 2.2, '#22c55e');
    g.disc(24, 12, 2.2, '#22c55e');
    g.disc(22, 10, 1.8, '#a3e635');
    g.px(22, 10, '#ecfccb');
    g.px(26, 6, '#84cc16');
  },

  // 29. Tempest-Coil Wand (Stormweaver's Regalia)
  wpn_set_stormweaver(g) {
    g.line(5, 27, 20, 12, '#1e3a8a', 2.2);
    // Copper-gold Tesla coil rings
    g.line(15, 13, 19, 17, '#f59e0b', 1.6);
    g.line(18, 10, 22, 14, '#f59e0b', 1.6);
    // Crackling lightning orb tip
    g.disc(24, 8, 3.0, '#0ea5e9');
    g.disc(24, 8, 1.6, '#e0f2fe');
    g.line(21, 5, 24, 8, '#7dd3fc', 1);
    g.line(27, 10, 24, 8, '#7dd3fc', 1);
  },

  // 30. Nightmare Kris (Veil of Nightmares)
  wpn_set_nightmare(g) {
    g.line(5, 27, 11, 21, '#312e81', 2.4);
    g.line(8, 19, 13, 24, '#7c3aed', 1.8);
    // Wavy ceremonial kris blade
    g.line(11, 21, 15, 15, '#581c87', 2.6);
    g.line(15, 15, 20, 13, '#6b21a8', 2.4);
    g.line(20, 13, 24, 7, '#7e22ce', 2.2);
    g.line(24, 7, 28, 4, '#a855f7', 1.6);
    g.line(12, 20, 15, 15, '#e9d5ff', 1);
    g.line(20, 12, 28, 4, '#f5d0fe', 1);
  },

  // 31. Viperfang Kukri (Viper's Embrace)
  wpn_set_viper(g) {
    g.line(5, 27, 11, 21, '#14532d', 2.4);
    // Forward-curved kukri blade dripping venom
    g.poly([[10, 20], [16, 12], [25, 6], [28, 10], [21, 16], [13, 22]], '#15803d');
    g.line(12, 20, 25, 7, '#86efac', 1.2);
    g.line(25, 7, 28, 10, '#4ade80', 1.2);
    g.px(24, 15, '#84cc16');
    g.px(22, 18, '#a3e635');
  },

  // 32. Dawnbreaker Scepter (Aegis of Dawn)
  wpn_set_dawn(g) {
    g.line(5, 27, 19, 13, '#d97706', 2.2);
    g.line(6, 26, 18, 14, '#fef3c7', 1.0);
    // Sunburst chalice head
    g.disc(22, 10, 3.8, '#f59e0b');
    g.disc(22, 10, 2.2, '#fef08a');
    g.px(22, 10, '#ffffff');
    g.line(22, 4, 22, 16, '#fde047', 1);
    g.line(16, 10, 28, 10, '#fde047', 1);
  },

  // 33. Inquisitor's Sun-Flail (Solar Inquisitor)
  wpn_set_solar(g) {
    g.line(5, 27, 17, 15, '#92400e', 2.4);
    // Flaming spiked solar orb head
    g.disc(22, 10, 4.4, '#ea580c');
    g.disc(22, 10, 3.0, '#f59e0b');
    g.disc(22, 10, 1.5, '#fef08a');
    // Cardinal spikes
    g.line(22, 3, 22, 17, '#fbbf24', 1.2);
    g.line(15, 10, 29, 10, '#fbbf24', 1.2);
    g.px(26, 6, '#fef08a');
    g.px(18, 14, '#f97316');
  },

  // 34. Oathkeeper's Lance (Bastion of the Oath)
  wpn_set_oath(g) {
    g.line(4, 28, 11, 21, '#78350f', 2.2);
    // Conical gold-trimmed vamplate guard
    g.poly([[8, 19], [14, 17], [13, 24]], '#f59e0b');
    g.px(11, 20, '#fef08a');
    // Fluted silver jousting lance tapering to tip
    g.poly([[12, 19], [29, 3], [15, 21]], '#cbd5e1');
    g.line(13, 19, 29, 3, '#ffffff', 1.0);
    // Royal blue knightly pennant fluttering below tip
    g.poly([[20, 11], [23, 16], [19, 15]], '#2563eb');
    g.px(21, 14, '#93c5fd');
  },

  // 35. Verdict Warhammer (Crusader's Verdict)
  wpn_set_verdict(g) {
    g.line(5, 27, 20, 12, '#78350f', 2.6);
    g.line(6, 26, 19, 13, '#d97706', 1.0);
    // Heavy rectangular gilded-steel warhammer head
    g.poly([[14, 9], [20, 4], [28, 12], [22, 18]], '#475569');
    g.poly([[15, 9], [20, 5], [27, 12], [22, 17]], '#94a3b8');
    // Gold end-caps & radiant cross emblem
    g.line(15, 9, 20, 5, '#f59e0b', 1.6);
    g.line(22, 17, 27, 12, '#f59e0b', 1.6);
    g.line(19, 11, 23, 11, '#fef08a', 1.2);
    g.line(21, 9, 21, 13, '#fef08a', 1.2);
  },
};

const _spriteCache = new Map();

export function hasCustomWeaponArt(key) {
  return Boolean(key && DRAWERS[key]);
}

export function getCustomWeaponArtKeys() {
  return Object.keys(DRAWERS);
}

/**
 * Returns a cached 64x64 transparent pixel-art canvas for a custom weapon artKey.
 */
export function getCustomWeaponCanvas(key) {
  if (!key || !DRAWERS[key]) return null;
  if (_spriteCache.has(key)) return _spriteCache.get(key);
  const g = createPixelGrid(32);
  DRAWERS[key](g);
  g.autoOutline(OUTLINE);
  const canvas = g.toCanvas(64);
  if (canvas) _spriteCache.set(key, canvas);
  return canvas;
}
