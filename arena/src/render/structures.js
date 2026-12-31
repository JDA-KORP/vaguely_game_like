/**
 * Isometric Composite Structures & Wall-Connection Renderer
 *
 * Browser/Canvas-only module. Renders multi-part 2:1 isometric pixel-art
 * architectural structures (connected wall runs, walk-under gatehouses,
 * cathedral frontal, multi-tiered fountain, market stalls, and shrines)
 * with crisp outlines, weathered stone/timber detail, overhanging pitched
 * roofs, gothic arches, and directional + ambient contact shadows.
 */

import { PROP_WORLD_METRICS } from '../data/worldScale.js';
import {
  HERO_RENDER_PX_SCALED,
  RENDER_PX_PER_METER,
  RENDER_SCALE,
  TILE_HALF_H,
  TILE_HALF_W,
} from './renderScale.js';
import { getMap2Sprite } from './map2Assets.js';
import { getMap3Sprite } from './map3Assets.js';
import { getMap4Sprite } from './map4Assets.js';
import { getMap5Sprite } from './map5Assets.js';

export const STRUCTURE_KINDS = new Set([
  'cathedral_arch',
  'gate_arch',
  'stone_wall',
  'wall',
  'fountain',
  'stall',
  'shrine',
  'guild_hall',
  'armory_building',
  'apothecary_shop',
  'cathedral_hall',
  // Map 2-7 Biome Structures & Trees
  'camp_tent',
  'timber_barricade',
  'fence',
  'meadow_tree',
  'thicket_tree',
  'twisted_tree',
  'ruin_arch',
  'cracked_pillar',
  'sunken_obelisk',
  'cavern_arch',
  'jagged_crag',
  'ash_pillar',
  'infernal_pillar',
  'hell_altar',
  'obsidian_arch',
  // Forward Base Fortification Structures
  'watchtower',
  'outpost_hall',
  'smithy_shelter',
  'palisade_wall',
  'bastion_gate',
]);

export function isStructureKind(kind) {
  return STRUCTURE_KINDS.has(String(kind || '').toLowerCase());
}

const OUTLINE = '#111318';
const AO_SHADOW_COLOR = 'rgba(4, 6, 10, 0.58)';
const CAST_SHADOW_COLOR = 'rgba(6, 8, 12, 0.34)';

function getMoodPalette(mood) {
  switch (mood) {
    case 'hub':
      return {
        stoneHi: '#cfc2aa',
        stoneMid: '#a6967c',
        stoneDark: '#736552',
        stoneDeep: '#473d30',
        stoneRim: '#e2d7c3',
        slateHi: '#4c5b6e',
        slateMid: '#2b3645',
        slateDark: '#18202b',
        slateTrim: '#94a3b8',
        woodHi: '#96653b',
        woodMid: '#6b4322',
        woodDark: '#422712',
        woodRim: '#b88558',
        moss: '#485e2c',
        mossHi: '#6b8544',
        brass: '#b38936',
        brassHi: '#d4ab53',
        accent: '#b38936',
      };
    case 'meadow':
    case 'wilds':
      return {
        stoneHi: '#a69a84',
        stoneMid: '#7d715e',
        stoneDark: '#544b3d',
        stoneDeep: '#363026',
        stoneRim: '#c4b8a1',
        slateHi: '#5a7349',
        slateMid: '#3c4f30',
        slateDark: '#24301d',
        slateTrim: '#84a36d',
        woodHi: '#946338',
        woodMid: '#694220',
        woodDark: '#422712',
        woodRim: '#b58254',
        moss: '#485e2c',
        mossHi: '#6b8544',
        brass: '#b38936',
        brassHi: '#d4ab53',
        accent: '#d4ab53',
      };
    case 'ruins':
      return {
        stoneHi: '#8b919c',
        stoneMid: '#606670',
        stoneDark: '#424752',
        stoneDeep: '#262a33',
        stoneRim: '#a9afb8',
        slateHi: '#525b6b',
        slateMid: '#353c4a',
        slateDark: '#1f242e',
        slateTrim: '#7e899e',
        woodHi: '#785c46',
        woodMid: '#523d2d',
        woodDark: '#33241a',
        woodRim: '#96765c',
        moss: '#3f5228',
        mossHi: '#5c753c',
        brass: '#947743',
        brassHi: '#b89658',
        accent: '#9333ea',
      };
    case 'cavern':
      return {
        stoneHi: '#626975',
        stoneMid: '#434854',
        stoneDark: '#2b2f38',
        stoneDeep: '#181a21',
        stoneRim: '#818996',
        slateHi: '#414d5e',
        slateMid: '#2b3545',
        slateDark: '#18202b',
        slateTrim: '#687991',
        woodHi: '#635347',
        woodMid: '#42362e',
        woodDark: '#29211c',
        woodRim: '#806d5e',
        moss: '#2f4538',
        mossHi: '#446351',
        brass: '#788496',
        brassHi: '#9aa8bd',
        accent: '#38bdf8',
      };
    case 'mire':
      return {
        stoneHi: '#707356',
        stoneMid: '#50523c',
        stoneDark: '#353627',
        stoneDeep: '#202117',
        stoneRim: '#8f9372',
        slateHi: '#565e41',
        slateMid: '#3b422c',
        slateDark: '#24291b',
        slateTrim: '#78855c',
        woodHi: '#6e5e3f',
        woodMid: '#4d412a',
        woodDark: '#302819',
        woodRim: '#8c7a55',
        moss: '#4a5e26',
        mossHi: '#6c873a',
        brass: '#8a8244',
        brassHi: '#ada358',
        accent: '#84cc16',
      };
    case 'endless':
      return {
        stoneHi: '#7a638f',
        stoneMid: '#544266',
        stoneDark: '#362945',
        stoneDeep: '#1f1629',
        stoneRim: '#9d85b5',
        slateHi: '#5b3975',
        slateMid: '#3a224d',
        slateDark: '#21122e',
        slateTrim: '#c084fc',
        woodHi: '#6b4754',
        woodMid: '#472d37',
        woodDark: '#29181f',
        woodRim: '#8c6271',
        moss: '#4f355e',
        mossHi: '#784f91',
        brass: '#b84b7c',
        brassHi: '#e879a8',
        accent: '#e879f9',
      };
    case 'hell':
    default:
      return {
        stoneHi: '#633f43',
        stoneMid: '#42262a',
        stoneDark: '#2b1619',
        stoneDeep: '#170a0c',
        stoneRim: '#85575c',
        slateHi: '#6e1919',
        slateMid: '#3d0a0a',
        slateDark: '#210505',
        slateTrim: '#9e3824',
        woodHi: '#542f29',
        woodMid: '#381d19',
        woodDark: '#210f0d',
        woodRim: '#75463e',
        moss: '#3d241c',
        mossHi: '#593326',
        brass: '#9c4b1e',
        brassHi: '#c96828',
        accent: '#f97316',
      };
  }
}

/**
 * Pure adjacency solver for wall runs and gatehouses.
 * Computes directional connection flags and corner bastion states
 * without touching DOM/Canvas or mutating obstacle objects.
 *
 * @param {Array<object>} obstacles
 * @returns {Map<string, object>}
 */
export function computeWallConnections(obstacles) {
  const result = new Map();
  if (!Array.isArray(obstacles)) return result;

  const wallKinds = new Set(['stone_wall', 'wall', 'gate_arch', 'bastion_gate']);
  const palisadeKinds = new Set(['palisade_wall']);
  const fenceKinds = new Set(['timber_barricade', 'fence']);
  const nodes = [];

  for (let i = 0; i < obstacles.length; i++) {
    const obs = obstacles[i];
    if (!obs || obs.destroyed) continue;
    const kind = String(obs.kind || '').toLowerCase();
    const group = wallKinds.has(kind)
      ? 'wall'
      : palisadeKinds.has(kind)
        ? 'palisade'
        : fenceKinds.has(kind)
          ? 'fence'
          : null;
    if (!group) continue;
    const id = obs.id ?? `wall_${i}`;
    nodes.push({
      id,
      obs,
      kind,
      group,
      x: obs.x ?? 0,
      y: obs.y ?? 0,
      w: obs.w ?? 1,
      h: obs.h ?? 1,
      n: false,
      s: false,
      e: false,
      wDir: false,
      isCorner: false,
    });
  }

  const canJoinGroups = (a, b) =>
    a.group === b.group ||
    (a.kind === 'bastion_gate' && (b.group === 'wall' || b.group === 'palisade')) ||
    (b.kind === 'bastion_gate' && (a.group === 'wall' || a.group === 'palisade'));

  // 1. Collinear E/W and N/S links
  for (let i = 0; i < nodes.length; i++) {
    const a = nodes[i];
    for (let j = i + 1; j < nodes.length; j++) {
      const b = nodes[j];
      if (!canJoinGroups(a, b)) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const adx = Math.abs(dx);
      const ady = Math.abs(dy);

      if (ady <= 0.45 && adx >= 0.5 && adx <= (a.w + b.w) * 0.5 + 0.75) {
        if (dx > 0) {
          a.e = true;
          b.wDir = true;
        } else {
          a.wDir = true;
          b.e = true;
        }
      }

      if (adx <= 0.45 && ady >= 0.5 && ady <= (a.h + b.h) * 0.5 + 0.75) {
        if (dy > 0) {
          a.s = true;
          b.n = true;
        } else {
          a.n = true;
          b.s = true;
        }
      }
    }
  }

  // 2. Corner bastion links between perpendicular endpoints
  const hasSingleCollinearLink = (node) => {
    if (node.kind === 'gate_arch' || node.kind === 'bastion_gate') return false;
    const ewOnly = (node.e !== node.wDir) && !node.n && !node.s;
    const nsOnly = (node.n !== node.s) && !node.e && !node.wDir;
    return ewOnly || nsOnly;
  };

  const singleEndpoints = nodes.filter(hasSingleCollinearLink);
  for (let i = 0; i < singleEndpoints.length; i++) {
    const a = singleEndpoints[i];
    const aHorizontal = a.e || a.wDir;
    for (let j = i + 1; j < singleEndpoints.length; j++) {
      const b = singleEndpoints[j];
      if (a.group !== b.group) continue;
      const bHorizontal = b.e || b.wDir;
      if (aHorizontal === bHorizontal) continue;

      const dx = b.x - a.x;
      const dy = b.y - a.y;
      if (Math.abs(dx) <= 1.5 && Math.abs(dy) <= 1.85) {
        if (dx > 0) {
          a.e = true;
          b.wDir = true;
        } else if (dx < 0) {
          a.wDir = true;
          b.e = true;
        }
        if (dy > 0) {
          a.s = true;
          b.n = true;
        } else if (dy < 0) {
          a.n = true;
          b.s = true;
        }
        a.isCorner = true;
        b.isCorner = true;
      }
    }
  }

  // 3. Finalize WallConn descriptors
  for (const node of nodes) {
    const isCorner = node.isCorner || ((node.n || node.s) && (node.e || node.wDir));
    let axis = 'isolated';
    if (isCorner) axis = 'corner';
    else if (node.e || node.wDir) axis = 'ew';
    else if (node.n || node.s) axis = 'ns';

    const spanW = node.w * 0.5 + (node.e ? 0.11 : 0) + (node.wDir ? 0.11 : 0);
    const spanH = node.h * 0.5 + (node.n ? 0.11 : 0) + (node.s ? 0.11 : 0);

    result.set(node.id, {
      n: node.n,
      s: node.s,
      e: node.e,
      w: node.wDir,
      isCorner,
      axis,
      spanW,
      spanH,
    });
  }

  return result;
}

// --- 2:1 Isometric Geometry & Pixel Helpers ---

function isoPt(sx, sy, dx, dy, zPx = 0) {
  return {
    x: Math.round(sx + (dx - dy) * TILE_HALF_W),
    y: Math.round(sy + (dx + dy) * TILE_HALF_H - zPx),
  };
}

function lerpPt(a, b, t) {
  return {
    x: Math.round(a.x + (b.x - a.x) * t),
    y: Math.round(a.y + (b.y - a.y) * t),
  };
}

function hashDet(a, b, c = 0) {
  const n = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453;
  return n - Math.floor(n);
}

function fillPoly(ctx, pts, color) {
  if (!pts.length) return;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) {
    ctx.lineTo(pts[i].x, pts[i].y);
  }
  ctx.closePath();
  ctx.fill();
}

function strokePoly(ctx, pts, color, lineWidth = 1) {
  if (!pts.length) return;
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.beginPath();
  ctx.moveTo(pts[0].x + 0.5, pts[0].y + 0.5);
  for (let i = 1; i < pts.length; i++) {
    ctx.lineTo(pts[i].x + 0.5, pts[i].y + 0.5);
  }
  ctx.closePath();
  ctx.stroke();
}

function drawLine(ctx, p0, p1, color, lineWidth = 1) {
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.beginPath();
  ctx.moveTo(p0.x + 0.5, p0.y + 0.5);
  ctx.lineTo(p1.x + 0.5, p1.y + 0.5);
  ctx.stroke();
}

function pxRect(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

/**
 * Two-layer grounded shadow:
 * (1) Directional SE cast shadow scaled by structure heightPx
 * (2) Tight deep ambient occlusion contact skirt around plinth base
 */
function drawIsoShadow(ctx, sx, sy, x0, y0, x1, y1, heightPx = 22, _oy = 0) {
  const h = Math.max(8, heightPx);
  const castX = Math.round(h * 0.28 + 3);
  const castY = Math.round(h * 0.16 + 2);

  // Directional SE cast shadow hull
  const nw = isoPt(sx, sy, x0, y0, 0);
  const ne = isoPt(sx, sy, x1, y0, 0);
  const sw = isoPt(sx, sy, x0, y1, 0);
  const neCast = { x: ne.x + castX, y: ne.y + castY };
  const seCast = isoPt(sx + castX, sy + castY, x1, y1, 0);
  const swCast = { x: sw.x + castX, y: sw.y + castY };
  fillPoly(ctx, [nw, ne, neCast, seCast, swCast, sw], CAST_SHADOW_COLOR);

  // Tight deep AO contact skirt
  const aoPad = 0.05;
  const aoNW = isoPt(sx + 1, sy + 1, x0 - aoPad, y0 - aoPad, 0);
  const aoNE = isoPt(sx + 1, sy + 1, x1 + aoPad, y0 - aoPad, 0);
  const aoSE = isoPt(sx + 1, sy + 1, x1 + aoPad, y1 + aoPad, 0);
  const aoSW = isoPt(sx + 1, sy + 1, x0 - aoPad, y1 + aoPad, 0);
  fillPoly(ctx, [aoNW, aoNE, aoSE, aoSW], AO_SHADOW_COLOR);
}

/**
 * Draws an extruded 2:1 isometric prism for world-relative bounds [x0, x1] x [y0, y1]
 * from height zBase to zTop (in screen pixels), with coursed ashlar mortar,
 * staggered vertical joints, subtle course tone variation, and weathered cracks.
 */
function drawIsoBox(ctx, sx, sy, x0, y0, x1, y1, zBase, zTop, colors, opts = {}) {
  const topCol = opts.flash ? '#ffffff' : colors.top;
  const leftCol = opts.flash ? '#f1f5f9' : colors.left;
  const rightCol = opts.flash ? '#e2e8f0' : colors.right;
  const outline = opts.outline ?? OUTLINE;

  const nwT = isoPt(sx, sy, x0, y0, zTop);
  const neT = isoPt(sx, sy, x1, y0, zTop);
  const seT = isoPt(sx, sy, x1, y1, zTop);
  const swT = isoPt(sx, sy, x0, y1, zTop);

  const neB = isoPt(sx, sy, x1, y0, zBase);
  const seB = isoPt(sx, sy, x1, y1, zBase);
  const swB = isoPt(sx, sy, x0, y1, zBase);

  // Left face (SW: swT -> seT -> seB -> swB)
  fillPoly(ctx, [swT, seT, seB, swB], leftCol);
  // Right face (SE: seT -> neT -> neB -> seB)
  fillPoly(ctx, [seT, neT, neB, seB], rightCol);
  // Top face
  fillPoly(ctx, [nwT, neT, seT, swT], topCol);

  // Optional coursed ashlar masonry on visible vertical faces
  if (opts.mortar && !opts.flash && zTop - zBase >= 8) {
    const mortarCol = opts.mortarColor || colors.mortar || OUTLINE;
    const step = opts.mortarStep ?? 7;
    const spanX = Math.max(0.1, x1 - x0);
    const spanY = Math.max(0.1, y1 - y0);
    const blockW = opts.blockSize ?? 0.42;

    let courseIdx = 0;
    for (let z = zBase; z < zTop - 1; z += step) {
      const zNext = Math.min(zTop, z + step);

      // Subtle per-course stone tone variation
      if (courseIdx % 2 === 1 && zNext - z >= 3) {
        const cSwT = isoPt(sx, sy, x0, y1, zNext);
        const cSeT = isoPt(sx, sy, x1, y1, zNext);
        const cNeT = isoPt(sx, sy, x1, y0, zNext);
        const cSwB = isoPt(sx, sy, x0, y1, z);
        const cSeB = isoPt(sx, sy, x1, y1, z);
        const cNeB = isoPt(sx, sy, x1, y0, z);
        fillPoly(ctx, [cSwT, cSeT, cSeB, cSwB], 'rgba(0, 0, 0, 0.06)');
        fillPoly(ctx, [cSeT, cNeT, cNeB, cSeB], 'rgba(0, 0, 0, 0.08)');
      }

      // Horizontal mortar seam at top of course
      if (z > zBase && z < zTop - 2) {
        const mSw = isoPt(sx, sy, x0, y1, z);
        const mSe = isoPt(sx, sy, x1, y1, z);
        const mNe = isoPt(sx, sy, x1, y0, z);
        drawLine(ctx, mSw, mSe, mortarCol, 1);
        drawLine(ctx, mSe, mNe, mortarCol, 1);
      }

      // Staggered vertical ashlar joints
      if (zNext - z >= 3) {
        const stagger = (courseIdx % 2) * (blockW * 0.5);
        for (let vx = x0 + stagger + blockW * 0.65; vx < x1 - 0.1; vx += blockW) {
          const jTop = isoPt(sx, sy, vx, y1, zNext);
          const jBot = isoPt(sx, sy, vx, y1, z);
          drawLine(ctx, jTop, jBot, mortarCol, 1);
        }
        for (let vy = y0 + stagger + blockW * 0.65; vy < y1 - 0.1; vy += blockW) {
          const jTop = isoPt(sx, sy, x1, vy, zNext);
          const jBot = isoPt(sx, sy, x1, vy, z);
          drawLine(ctx, jTop, jBot, mortarCol, 1);
        }
      }

      // Deterministic weathered hairline stone crack
      if (opts.weathered !== false && zTop - zBase >= 14 && hashDet(x0, z, courseIdx) > 0.78) {
        const cx = x0 + spanX * (0.2 + 0.6 * hashDet(z, y0, 1));
        const cy = y0 + spanY * (0.2 + 0.6 * hashDet(x1, z, 2));
        if (courseIdx % 2 === 0) {
          const cp = isoPt(sx, sy, cx, y1, (z + zNext) * 0.5);
          pxRect(ctx, cp.x, cp.y - 2, 1, 3, mortarCol);
          pxRect(ctx, cp.x + 1, cp.y, 2, 1, mortarCol);
        } else {
          const cp = isoPt(sx, sy, x1, cy, (z + zNext) * 0.5);
          pxRect(ctx, cp.x, cp.y - 2, 1, 3, mortarCol);
          pxRect(ctx, cp.x - 1, cp.y + 1, 2, 1, mortarCol);
        }
      }

      courseIdx++;
    }
  }

  // Top rim highlight along front edges (SW -> SE -> NE)
  if (colors.rim && !opts.flash) {
    drawLine(ctx, swT, seT, colors.rim, 1);
    drawLine(ctx, seT, neT, colors.rim, 1);
  }

  // Crisp 1px silhouette & ridge outline
  if (outline) {
    strokePoly(ctx, [nwT, neT, neB, seB, swB, swT], outline, 1);
    drawLine(ctx, swT, seT, outline, 1);
    drawLine(ctx, seT, neT, outline, 1);
    drawLine(ctx, seT, seB, outline, 1);
  }
}

function drawDamageCracksIso(ctx, sx, sy, x0, y0, x1, y1, zTop, dmgRatio) {
  if (dmgRatio <= 0.02) return;
  const count = Math.ceil(dmgRatio * 5);
  const cx = (x0 + x1) * 0.5;
  const cy = (y0 + y1) * 0.5;
  for (let i = 0; i < count; i++) {
    const ox = ((i * 37) % 60 - 30) / 100 * (x1 - x0);
    const oy = ((i * 53) % 60 - 30) / 100 * (y1 - y0);
    const pt = isoPt(sx, sy, cx + ox, cy + oy, zTop * 0.55);
    pxRect(ctx, pt.x, pt.y, 2, 4, OUTLINE);
    pxRect(ctx, pt.x + 1, pt.y + 3, 3, 2, OUTLINE);
  }
}

// --- Structure Renderers ---

function drawStoneWall(ctx, obs, sx, sy, pal, flash, dmgRatio, options) {
  const kind = String(obs.kind || 'stone_wall').toLowerCase();
  const metrics = PROP_WORLD_METRICS[kind] || PROP_WORLD_METRICS.stone_wall;
  const hw = (obs.w ?? metrics.w) * 0.5;
  const hh = (obs.h ?? metrics.h) * 0.5;
  const conn = options.connections?.get(obs.id) || {
    n: false,
    s: false,
    e: false,
    w: false,
    isCorner: false,
  };

  const ext = 0.22;
  const x0 = -hw - (conn.w ? ext : 0);
  const x1 = hw + (conn.e ? ext : 0);
  const y0 = -hh - (conn.n ? ext : 0);
  const y1 = hh + (conn.s ? ext : 0);

  const wallH = Math.round((obs.heightM ?? metrics.heightM) * RENDER_PX_PER_METER);
  const plinth1H = Math.max(4, Math.round(wallH * 0.05));
  const plinth2H = Math.max(8, Math.round(wallH * 0.10));
  const corniceH = Math.max(4, Math.round(wallH * 0.05));
  const mortarStep = Math.max(8, Math.round(wallH * 0.11));
  const merlonH = Math.max(8, Math.round(wallH * 0.11));
  const isCorner = Boolean(conn.isCorner);

  // Directional cast shadow + deep AO skirt
  drawIsoShadow(ctx, sx, sy, x0, y0, x1, y1, wallH + (isCorner ? Math.round(wallH * 0.18) : merlonH));

  // Two-tier stepped stone plinth
  drawIsoBox(ctx, sx, sy, x0 - 0.07, y0 - 0.07, x1 + 0.07, y1 + 0.07, 0, plinth1H, {
    top: pal.stoneDark,
    left: pal.stoneDeep,
    right: pal.stoneDeep,
    rim: pal.stoneMid,
  }, { flash });
  drawIsoBox(ctx, sx, sy, x0 - 0.04, y0 - 0.04, x1 + 0.04, y1 + 0.04, plinth1H - 1, plinth2H, {
    top: pal.stoneMid,
    left: pal.stoneDark,
    right: pal.stoneDeep,
    rim: pal.stoneHi,
  }, { flash });

  // Main coursed ashlar wall body
  drawIsoBox(ctx, sx, sy, x0, y0, x1, y1, plinth2H - 1, wallH - corniceH, {
    top: pal.stoneHi,
    left: pal.stoneMid,
    right: pal.stoneDark,
    rim: pal.stoneRim || pal.stoneHi,
    mortar: pal.stoneDeep,
  }, { flash, mortar: true, mortarStep });

  // Projecting stone coping / cornice band under battlements
  drawIsoBox(ctx, sx, sy, x0 - 0.03, y0 - 0.03, x1 + 0.03, y1 + 0.03, wallH - corniceH, wallH + 2, {
    top: pal.stoneHi,
    left: pal.stoneMid,
    right: pal.stoneDark,
    rim: pal.stoneRim || pal.stoneHi,
  }, { flash });

  // Recessed inner parapet slate
  const padX = Math.min(0.22, (x1 - x0) * 0.2);
  const padY = Math.min(0.22, (y1 - y0) * 0.2);
  if (!flash && x1 - x0 > padX * 2.2 && y1 - y0 > padY * 2.2) {
    const nw = isoPt(sx, sy, x0 + padX, y0 + padY, wallH + 2);
    const ne = isoPt(sx, sy, x1 - padX, y0 + padY, wallH + 2);
    const se = isoPt(sx, sy, x1 - padX, y1 - padY, wallH + 2);
    const sw = isoPt(sx, sy, x0 + padX, y1 - padY, wallH + 2);
    fillPoly(ctx, [nw, ne, se, sw], pal.stoneDark);
    drawLine(ctx, nw, ne, pal.stoneDeep, 1);
    drawLine(ctx, nw, sw, pal.stoneDeep, 1);
  }

  // Battlements / Merlons or Corner Bastion Turret
  if (isCorner) {
    const bx0 = -Math.max(hw, 0.58);
    const bx1 = Math.max(hw, 0.58);
    const by0 = -Math.max(hh, 0.58);
    const by1 = Math.max(hh, 0.58);
    const turretH = wallH + Math.round(wallH * 0.18);
    drawIsoBox(ctx, sx, sy, bx0, by0, bx1, by1, wallH - corniceH, turretH, {
      top: pal.stoneHi,
      left: pal.stoneMid,
      right: pal.stoneDark,
      rim: pal.stoneRim || pal.stoneHi,
      mortar: pal.stoneDeep,
    }, { flash, mortar: true, mortarStep });

    // Chamfered arrow slits on bastion faces
    if (!flash) {
      const slitH = Math.max(11, Math.round(wallH * 0.16));
      const slitSW = isoPt(sx, sy, (bx0 + bx1) * 0.5, by1 + 0.01, wallH * 0.62);
      pxRect(ctx, slitSW.x - 2, slitSW.y - Math.round(slitH * 0.5), 5, slitH + 2, pal.stoneDeep);
      pxRect(ctx, slitSW.x - 1, slitSW.y - Math.round(slitH * 0.5) + 1, 3, slitH, OUTLINE);
      pxRect(ctx, slitSW.x - 2, slitSW.y - 1, 5, 2, OUTLINE);

      const slitSE = isoPt(sx, sy, bx1 + 0.01, (by0 + by1) * 0.5, wallH * 0.62);
      pxRect(ctx, slitSE.x - 1, slitSE.y - Math.round(slitH * 0.5), 3, slitH + 2, pal.stoneDeep);
      pxRect(ctx, slitSE.x, slitSE.y - Math.round(slitH * 0.5) + 1, 1, slitH, OUTLINE);
    }

    // Corner bastion merlons with sloped caps
    const mSize = 0.28;
    const corners = [
      [bx0, by0, bx0 + mSize, by0 + mSize],
      [bx1 - mSize, by0, bx1, by0 + mSize],
      [bx0, by1 - mSize, bx0 + mSize, by1],
      [bx1 - mSize, by1 - mSize, bx1, by1],
    ];
    for (const [mx0, my0, mx1, my1] of corners) {
      drawIsoBox(ctx, sx, sy, mx0, my0, mx1, my1, turretH, turretH + merlonH, {
        top: pal.stoneHi,
        left: pal.stoneMid,
        right: pal.stoneDark,
        rim: pal.stoneRim || pal.stoneHi,
      }, { flash });
    }
  } else {
    const merlonColors = {
      top: pal.stoneHi,
      left: pal.stoneMid,
      right: pal.stoneDark,
      rim: pal.stoneRim || pal.stoneHi,
    };
    const isNS = (conn.n || conn.s) && !(conn.e || conn.w);
    if (isNS) {
      const span = y1 - y0;
      const mH = 0.38;
      const steps = span >= 1.8 ? [-hh * 0.68, -mH * 0.5, hh * 0.68 - mH] : [-hh * 0.55, hh * 0.55 - mH];
      for (const sy0 of steps) {
        drawIsoBox(ctx, sx, sy, x0, sy0, x0 + 0.24, sy0 + mH, wallH + 2, wallH + 2 + merlonH, merlonColors, { flash });
        drawIsoBox(ctx, sx, sy, x1 - 0.24, sy0, x1, sy0 + mH, wallH + 2, wallH + 2 + merlonH, merlonColors, { flash });
      }
    } else {
      const span = x1 - x0;
      const mW = 0.38;
      const steps = span >= 1.8 ? [-hw * 0.68, -mW * 0.5, hw * 0.68 - mW] : [-hw * 0.55, hw * 0.55 - mW];
      for (const sx0 of steps) {
        drawIsoBox(ctx, sx, sy, sx0, y0, sx0 + mW, y0 + 0.24, wallH + 2, wallH + 2 + merlonH, merlonColors, { flash });
        drawIsoBox(ctx, sx, sy, sx0, y1 - 0.24, sx0 + mW, y1, wallH + 2, wallH + 2 + merlonH, merlonColors, { flash });
      }
    }
  }

  drawDamageCracksIso(ctx, sx, sy, x0, y0, x1, y1, wallH, dmgRatio);
}

function drawGateTower(ctx, sx, sy, cx, cy, tw, th, towerH, pal, flash, time, isEW, isFront) {
  const x0 = cx - tw;
  const x1 = cx + tw;
  const y0 = cy - th;
  const y1 = cy + th;

  const plinth1H = Math.max(5, Math.round(towerH * 0.04));
  const plinth2H = Math.max(10, Math.round(towerH * 0.08));
  const corniceH = Math.max(5, Math.round(towerH * 0.04));
  const merlonH = Math.max(10, Math.round(towerH * 0.08));
  const mortarStep = Math.max(10, Math.round(towerH * 0.08));

  // Two-tier plinth
  drawIsoBox(ctx, sx, sy, x0 - 0.08, y0 - 0.08, x1 + 0.08, y1 + 0.08, 0, plinth1H, {
    top: pal.stoneDark,
    left: pal.stoneDeep,
    right: pal.stoneDeep,
    rim: pal.stoneMid,
  }, { flash });
  drawIsoBox(ctx, sx, sy, x0 - 0.05, y0 - 0.05, x1 + 0.05, y1 + 0.05, plinth1H - 1, plinth2H, {
    top: pal.stoneMid,
    left: pal.stoneDark,
    right: pal.stoneDeep,
    rim: pal.stoneHi,
  }, { flash });

  // Tower shaft
  drawIsoBox(ctx, sx, sy, x0, y0, x1, y1, plinth2H - 1, towerH - corniceH, {
    top: pal.stoneHi,
    left: pal.stoneMid,
    right: pal.stoneDark,
    rim: pal.stoneRim || pal.stoneHi,
    mortar: pal.stoneDeep,
  }, { flash, mortar: true, mortarStep });

  // Projecting tower cornice
  drawIsoBox(ctx, sx, sy, x0 - 0.04, y0 - 0.04, x1 + 0.04, y1 + 0.04, towerH - corniceH, towerH + 2, {
    top: pal.stoneHi,
    left: pal.stoneMid,
    right: pal.stoneDark,
    rim: pal.stoneRim || pal.stoneHi,
  }, { flash });

  // Chamfered arrow slit with stone embrasure on front-facing side
  if (!flash) {
    const slitH = Math.max(14, Math.round(towerH * 0.12));
    const slitPt = isoPt(sx, sy, isEW ? x1 + 0.01 : cx, isEW ? cy : y1 + 0.01, towerH * 0.56);
    pxRect(ctx, slitPt.x - 3, slitPt.y - Math.round(slitH * 0.5), 6, slitH + 2, pal.stoneDeep);
    pxRect(ctx, slitPt.x - 1, slitPt.y - Math.round(slitH * 0.5) + 1, 2, slitH, OUTLINE);
    pxRect(ctx, slitPt.x - 3, slitPt.y - 1, 6, 2, OUTLINE);
  }

  // Crenellated crown
  const m = 0.22;
  const crown = [
    [x0, y0, x0 + m, y0 + m],
    [x1 - m, y0, x1, y0 + m],
    [x0, y1 - m, x0 + m, y1],
    [x1 - m, y1 - m, x1, y1],
  ];
  for (const [mx0, my0, mx1, my1] of crown) {
    drawIsoBox(ctx, sx, sy, mx0, my0, mx1, my1, towerH + 2, towerH + 2 + merlonH, {
      top: pal.stoneHi,
      left: pal.stoneMid,
      right: pal.stoneDark,
      rim: pal.stoneRim || pal.stoneHi,
    }, { flash });
  }

  // Warm flickering sconce lantern on front pier
  if (isFront && !flash) {
    const sconcePt = isoPt(sx, sy, isEW ? x1 + 0.06 : cx, isEW ? cy : y1 + 0.06, Math.round(towerH * 0.34));
    const flicker = 0.75 + 0.25 * Math.sin(time * 9 + cx + cy);
    ctx.fillStyle = `rgba(251, 191, 36, ${(0.28 * flicker).toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(sconcePt.x, sconcePt.y, 12, 0, Math.PI * 2);
    ctx.fill();
    pxRect(ctx, sconcePt.x - 3, sconcePt.y + 4, 6, 2, '#334155');
    pxRect(ctx, sconcePt.x - 2, sconcePt.y - 3, 4, 7, '#ea580c');
    pxRect(ctx, sconcePt.x - 1, sconcePt.y - 2, 2, 4, '#fde047');
  }
}

function drawBanner(ctx, x, y, primary, highlight, trim, time, phase, scale = 1.4) {
  const sway = Math.round(Math.sin(time * 2.4 + phase) * 1.5);
  const w = Math.round(10 * scale);
  const h = Math.round(16 * scale);
  const hw = Math.round(w * 0.5);
  pxRect(ctx, x - hw - 1, y - 1, w + 2, 2, OUTLINE);
  pxRect(ctx, x - hw, y, w, 1, trim);
  pxRect(ctx, x - hw, y + 1, w, h, OUTLINE);
  pxRect(ctx, x - hw + 1, y + 1, w - 2, h - 1, primary);
  pxRect(ctx, x - hw + 2, y + 2, Math.max(2, Math.round(w * 0.3)), h - 4, highlight);
  pxRect(ctx, x - hw + 1 + sway, y + h, Math.max(2, Math.round(w * 0.3)), 5, primary);
  pxRect(ctx, x + 1 + sway, y + h, Math.max(2, Math.round(w * 0.3)), 5, primary);
  pxRect(ctx, x - hw + 2, y + Math.round(h * 0.3), w - 4, 2, trim);
  pxRect(ctx, x - hw + 3, y + Math.round(h * 0.55), w - 6, 2, trim);
}

function drawGateArch(ctx, obs, sx, sy, time, pal, flash, dmgRatio, layer) {
  const metrics = PROP_WORLD_METRICS.gate_arch;
  const isEW = obs.variant === 'ew';
  const span = isEW ? (obs.h ?? metrics.h) * 0.5 : (obs.w ?? metrics.w) * 0.5;
  const pierOffset = Math.max(0.85, span - 0.48);
  const tw = 0.48;
  const th = 0.48;
  const towerH = Math.round((obs.heightM ?? metrics.heightM) * RENDER_PX_PER_METER);

  const rearX = isEW ? 0 : -pierOffset;
  const rearY = isEW ? -pierOffset : 0;
  const frontX = isEW ? 0 : pierOffset;
  const frontY = isEW ? pierOffset : 0;

  if (layer === 'base' || layer === 'full') {
    drawIsoShadow(ctx, sx, sy, rearX - tw, rearY - th, rearX + tw, rearY + th, towerH);
    drawIsoShadow(ctx, sx, sy, frontX - tw, frontY - th, frontX + tw, frontY + th, towerH);

    // Cobblestone threshold sill across passage
    if (isEW) {
      drawIsoBox(ctx, sx, sy, -0.34, -pierOffset + th, 0.34, pierOffset - th, 0, 3, {
        top: pal.stoneMid,
        left: pal.stoneDark,
        right: pal.stoneDeep,
        rim: pal.stoneHi,
      }, { flash });
    } else {
      drawIsoBox(ctx, sx, sy, -pierOffset + tw, -0.34, pierOffset - tw, 0.34, 0, 3, {
        top: pal.stoneMid,
        left: pal.stoneDark,
        right: pal.stoneDeep,
        rim: pal.stoneHi,
      }, { flash });
    }

    drawGateTower(ctx, sx, sy, rearX, rearY, tw, th, towerH, pal, flash, time, isEW, false);
  }

  if (layer === 'overhead' || layer === 'full') {
    const lintelZ0 = Math.round((obs.archClearanceM ?? metrics.archClearanceM ?? 3.2) * RENDER_PX_PER_METER);
    const lintelZ1 = Math.max(lintelZ0 + 24, Math.round(towerH * 0.88));
    const lx0 = isEW ? -0.38 : -pierOffset + 0.1;
    const lx1 = isEW ? 0.38 : pierOffset - 0.1;
    const ly0 = isEW ? -pierOffset + 0.1 : -0.38;
    const ly1 = isEW ? pierOffset - 0.1 : 0.38;
    const innerHalf = Math.max(0.6, pierOffset - (isEW ? th : tw) - 0.08);

    // Cross-barred iron portcullis grid raised high under the arch
    if (!flash) {
      const teeth = [-innerHalf * 0.75, -innerHalf * 0.38, 0, innerHalf * 0.38, innerHalf * 0.75];
      const barLeft = isoPt(sx, sy, isEW ? 0.3 : -innerHalf, isEW ? -innerHalf : 0.3, lintelZ0 - 8);
      const barRight = isoPt(sx, sy, isEW ? 0.3 : innerHalf, isEW ? innerHalf : 0.3, lintelZ0 - 8);
      const barLeft2 = isoPt(sx, sy, isEW ? 0.3 : -innerHalf, isEW ? -innerHalf : 0.3, lintelZ0 - 18);
      const barRight2 = isoPt(sx, sy, isEW ? 0.3 : innerHalf, isEW ? innerHalf : 0.3, lintelZ0 - 18);
      drawLine(ctx, barLeft, barRight, OUTLINE, 3);
      drawLine(ctx, barLeft, barRight, '#475569', 1);
      drawLine(ctx, barLeft2, barRight2, OUTLINE, 3);
      drawLine(ctx, barLeft2, barRight2, '#475569', 1);

      for (const t of teeth) {
        const px = isEW ? 0.3 : t;
        const py = isEW ? t : 0.3;
        const pTop = isoPt(sx, sy, px, py, lintelZ0);
        pxRect(ctx, pTop.x - 1, pTop.y, 3, 24, OUTLINE);
        pxRect(ctx, pTop.x, pTop.y + 1, 1, 22, '#64748b');
        pxRect(ctx, pTop.x, pTop.y + 23, 1, 3, '#94a3b8');
      }
    }

    // Gothic arch voussoir spandrels flanking the passage
    if (!flash) {
      const archInner = innerHalf * 0.72;
      const archDrop = Math.round(lintelZ0 * 0.24);
      if (isEW) {
        const vN0 = isoPt(sx, sy, 0.38, -pierOffset + th, lintelZ0);
        const vN1 = isoPt(sx, sy, 0.38, -archInner, lintelZ0);
        const vN2 = isoPt(sx, sy, 0.38, -pierOffset + th, lintelZ0 - archDrop);
        fillPoly(ctx, [vN0, vN1, vN2], pal.stoneDark);
        strokePoly(ctx, [vN0, vN1, vN2], OUTLINE, 1);

        const vS0 = isoPt(sx, sy, 0.38, pierOffset - th, lintelZ0);
        const vS1 = isoPt(sx, sy, 0.38, archInner, lintelZ0);
        const vS2 = isoPt(sx, sy, 0.38, pierOffset - th, lintelZ0 - archDrop);
        fillPoly(ctx, [vS0, vS1, vS2], pal.stoneDark);
        strokePoly(ctx, [vS0, vS1, vS2], OUTLINE, 1);
      } else {
        const vW0 = isoPt(sx, sy, -pierOffset + tw, 0.38, lintelZ0);
        const vW1 = isoPt(sx, sy, -archInner, 0.38, lintelZ0);
        const vW2 = isoPt(sx, sy, -pierOffset + tw, 0.38, lintelZ0 - archDrop);
        fillPoly(ctx, [vW0, vW1, vW2], pal.stoneMid);
        strokePoly(ctx, [vW0, vW1, vW2], OUTLINE, 1);

        const vE0 = isoPt(sx, sy, pierOffset - tw, 0.38, lintelZ0);
        const vE1 = isoPt(sx, sy, archInner, 0.38, lintelZ0);
        const vE2 = isoPt(sx, sy, pierOffset - tw, 0.38, lintelZ0 - archDrop);
        fillPoly(ctx, [vE0, vE1, vE2], pal.stoneMid);
        strokePoly(ctx, [vE0, vE1, vE2], OUTLINE, 1);
      }
    }

    drawIsoBox(ctx, sx, sy, lx0, ly0, lx1, ly1, lintelZ0, lintelZ1, {
      top: pal.stoneHi,
      left: pal.stoneMid,
      right: pal.stoneDark,
      rim: pal.stoneRim || pal.stoneHi,
      mortar: pal.stoneDeep,
    }, { flash, mortar: true, mortarStep: 14 });

    // Parapet merlons along lintel top
    const merlonOffsets = [-innerHalf * 0.68, 0, innerHalf * 0.68];
    for (const mo of merlonOffsets) {
      const mx0 = isEW ? lx0 : mo - 0.18;
      const mx1 = isEW ? lx0 + 0.2 : mo + 0.18;
      const my0 = isEW ? mo - 0.18 : ly0;
      const my1 = isEW ? mo + 0.18 : ly0 + 0.2;
      drawIsoBox(ctx, sx, sy, mx0, my0, mx1, my1, lintelZ1, lintelZ1 + 10, {
        top: pal.stoneHi,
        left: pal.stoneMid,
        right: pal.stoneDark,
        rim: pal.stoneRim || pal.stoneHi,
      }, { flash });
    }

    drawGateTower(ctx, sx, sy, frontX, frontY, tw, th, towerH, pal, flash, time, isEW, true);

    if (!flash) {
      const bannerColor = isEW ? '#24385c' : '#6e1f24';
      const bannerHi = isEW ? '#365387' : '#8f2930';
      const bannerZ = Math.round(lintelZ0 + (lintelZ1 - lintelZ0) * 0.72);
      const bOff = innerHalf * 0.62;
      const b1 = isoPt(sx, sy, isEW ? 0.4 : -bOff, isEW ? -bOff : 0.4, bannerZ);
      const b2 = isoPt(sx, sy, isEW ? 0.4 : bOff, isEW ? bOff : 0.4, bannerZ);
      drawBanner(ctx, b1.x, b1.y, bannerColor, bannerHi, pal.brass || '#b38936', time, 0, 1.5);
      drawBanner(ctx, b2.x, b2.y, bannerColor, bannerHi, pal.brass || '#b38936', time, 1.4, 1.5);
    }

    drawDamageCracksIso(ctx, sx, sy, lx0, ly0, lx1, ly1, lintelZ1, dmgRatio);
  }
}

function drawCathedralButtress(ctx, sx, sy, cx, cy, totalH, pal, flash) {
  const bw = 0.44;
  const bh = 0.46;
  const x0 = cx - bw;
  const x1 = cx + bw;
  const y0 = cy - bh;
  const y1 = cy + bh;
  const plinthTop = Math.max(14, Math.round(totalH * 0.14));
  const shaftTop = Math.round(totalH * 0.80);
  const spireTop = Math.round(totalH * 0.92);
  const finialTop = totalH + 10;

  drawIsoBox(ctx, sx, sy, x0 - 0.08, y0 - 0.08, x1 + 0.08, y1 + 0.08, 4, plinthTop, {
    top: pal.stoneMid,
    left: pal.stoneDark,
    right: pal.stoneDeep,
    rim: pal.stoneHi,
  }, { flash });

  drawIsoBox(ctx, sx, sy, x0, y0, x1, y1, plinthTop - 1, shaftTop, {
    top: pal.stoneHi,
    left: pal.stoneMid,
    right: pal.stoneDark,
    rim: pal.stoneRim || pal.stoneHi,
    mortar: pal.stoneDeep,
  }, { flash, mortar: true, mortarStep: 14 });

  // Pointed finial spire
  drawIsoBox(ctx, sx, sy, cx - 0.24, cy - 0.24, cx + 0.24, cy + 0.24, shaftTop, spireTop, {
    top: pal.slateHi,
    left: pal.slateMid,
    right: pal.slateDark,
    rim: pal.slateTrim,
  }, { flash });

  if (!flash) {
    const tip = isoPt(sx, sy, cx, cy, finialTop);
    const base = isoPt(sx, sy, cx, cy, spireTop);
    pxRect(ctx, tip.x - 1, tip.y, 2, base.y - tip.y + 2, pal.brassHi || '#d4ab53');
  }
}

function drawCathedralArch(ctx, obs, sx, sy, time, pal, flash, dmgRatio, layer) {
  const metrics = PROP_WORLD_METRICS.cathedral_arch;
  const hw = (obs.w ?? metrics.w) * 0.5;
  const hh = (obs.h ?? metrics.h) * 0.5;
  const totalH = Math.round((obs.heightM ?? metrics.heightM) * RENDER_PX_PER_METER);
  const archClearancePx = Math.round((obs.archClearanceM ?? metrics.archClearanceM ?? 3.2) * RENDER_PX_PER_METER);
  const lintelTop = Math.max(archClearancePx + 24, Math.round(totalH * 0.76));
  const roofH = Math.max(18, Math.round(totalH * 0.18));
  const buttressX = Math.max(1.1, hw - 0.48);

  if (layer === 'base' || layer === 'full') {
    drawIsoShadow(ctx, sx, sy, -hw - 0.1, -hh - 0.1, hw + 0.1, hh + 0.1, totalH);

    // Stepped isometric stone dais
    drawIsoBox(ctx, sx, sy, -hw - 0.06, -hh - 0.06, hw + 0.06, hh + 0.06, 0, 5, {
      top: pal.stoneMid,
      left: pal.stoneDark,
      right: pal.stoneDeep,
      rim: pal.stoneHi,
    }, { flash });
    drawIsoBox(ctx, sx, sy, -hw, -hh, hw, hh, 4, 10, {
      top: pal.stoneHi,
      left: pal.stoneMid,
      right: pal.stoneDark,
      rim: pal.stoneRim || pal.stoneHi,
    }, { flash });

    drawCathedralButtress(ctx, sx, sy, -buttressX, 0, totalH, pal, flash);

    // Pointed gothic arched doorway backdrop
    if (!flash) {
      const archShoulderZ = Math.round(archClearancePx * 0.85);
      const dSW = isoPt(sx, sy, -0.95, -0.1, 10);
      const dNW = isoPt(sx, sy, -0.95, -0.1, archShoulderZ);
      const dPeak = isoPt(sx, sy, 0, -0.1, archClearancePx + 14);
      const dNE = isoPt(sx, sy, 0.95, -0.1, archShoulderZ);
      const dSE = isoPt(sx, sy, 0.95, -0.1, 10);
      fillPoly(ctx, [dSW, dNW, dPeak, dNE, dSE], '#090c12');
      strokePoly(ctx, [dSW, dNW, dPeak, dNE, dSE], pal.stoneMid, 2);
      strokePoly(ctx, [dSW, dNW, dPeak, dNE, dSE], OUTLINE, 1);
    }
  }

  if (layer === 'overhead' || layer === 'full') {
    drawIsoBox(ctx, sx, sy, -buttressX + 0.15, -0.38, buttressX - 0.15, 0.38, archClearancePx, lintelTop, {
      top: pal.stoneHi,
      left: pal.stoneMid,
      right: pal.stoneDark,
      rim: pal.stoneRim || pal.stoneHi,
      mortar: pal.stoneDeep,
    }, { flash, mortar: true, mortarStep: 14 });

    // Overhanging angled slate-blue pitched roof
    drawPitchedRoof(ctx, sx, sy, -buttressX + 0.12, -0.4, buttressX - 0.12, 0.4, lintelTop, roofH, {
      top: pal.slateHi,
      left: pal.slateMid,
      right: pal.slateDark,
      rim: pal.slateTrim,
      shingleLine: OUTLINE,
    }, flash, true, { eave: 0.14, hipRatio: 0.18 });

    drawCathedralButtress(ctx, sx, sy, buttressX, 0, totalH, pal, flash);

    // Circular stone-traceried stained-glass rose window
    if (!flash) {
      const rose = isoPt(sx, sy, 0, 0.4, Math.round((archClearancePx + lintelTop) * 0.5));
      const pulse = 0.75 + 0.25 * Math.sin(time * 2.2);
      ctx.fillStyle = `rgba(96, 165, 250, ${(0.24 * pulse).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(rose.x, rose.y, 14, 0, Math.PI * 2);
      ctx.fill();

      // Stone outer ring
      ctx.fillStyle = OUTLINE;
      ctx.beginPath();
      ctx.arc(rose.x, rose.y, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = pal.stoneMid;
      ctx.beginPath();
      ctx.arc(rose.x, rose.y, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(rose.x, rose.y, 7, 0, Math.PI * 2);
      ctx.fill();

      // Stained glass quadrant petals
      pxRect(ctx, rose.x - 5, rose.y - 5, 4, 4, '#38bdf8');
      pxRect(ctx, rose.x + 1, rose.y - 5, 4, 4, '#a855f7');
      pxRect(ctx, rose.x - 5, rose.y + 1, 4, 4, '#e11d48');
      pxRect(ctx, rose.x + 1, rose.y + 1, 4, 4, '#60a5fa');
      // Stone tracery cross + central brass boss
      pxRect(ctx, rose.x, rose.y - 7, 1, 14, pal.stoneHi);
      pxRect(ctx, rose.x - 7, rose.y, 14, 1, pal.stoneHi);
      pxRect(ctx, rose.x - 1, rose.y - 1, 3, 3, pal.brassHi || '#d4ab53');
    }

    drawDamageCracksIso(ctx, sx, sy, -hw, -hh, hw, hh, lintelTop, dmgRatio);
  }
}

function drawFountain(ctx, obs, sx, sy, time, pal, flash, dmgRatio) {
  const metrics = PROP_WORLD_METRICS.fountain;
  const hw = (obs.w ?? metrics.w) * 0.5;
  const hh = (obs.h ?? metrics.h) * 0.5;
  const totalH = Math.round((obs.heightM ?? metrics.heightM) * RENDER_PX_PER_METER);

  const plinthZ = Math.max(8, Math.round(totalH * 0.14));
  const basinZ = Math.max(22, Math.round(totalH * 0.40));
  const waterZ = basinZ - 3;
  const colTopZ = Math.round(totalH * 0.74);
  const upperBasinZ0 = colTopZ - 3;
  const upperBasinZ1 = Math.round(totalH * 0.90);

  drawIsoShadow(ctx, sx, sy, -hw - 0.1, -hh - 0.1, hw + 0.1, hh + 0.1, totalH);

  // Outer stepped stone plinth
  drawIsoBox(ctx, sx, sy, -hw, -hh, hw, hh, 0, plinthZ, {
    top: pal.stoneHi,
    left: pal.stoneMid,
    right: pal.stoneDark,
    rim: pal.stoneRim || pal.stoneHi,
  }, { flash });

  // Outer carved basin wall
  const bw = hw * 0.85;
  const bh = hh * 0.85;
  drawIsoBox(ctx, sx, sy, -bw, -bh, bw, bh, plinthZ, basinZ, {
    top: pal.stoneHi,
    left: pal.stoneMid,
    right: pal.stoneDark,
    rim: pal.stoneRim || pal.stoneHi,
    mortar: pal.stoneDeep,
  }, { flash, mortar: true, mortarStep: 10 });

  // Mossy weathered stone clusters at plinth & basin corners
  if (!flash) {
    const mossCol = pal.moss || '#485e2c';
    const mossHi = pal.mossHi || '#6b8544';
    const mPts = [
      isoPt(sx, sy, -bw + 0.05, bh, plinthZ + 2),
      isoPt(sx, sy, bw - 0.08, bh, Math.round((plinthZ + basinZ) * 0.5)),
      isoPt(sx, sy, bw, -bh + 0.12, plinthZ + 4),
    ];
    for (const mp of mPts) {
      pxRect(ctx, mp.x - 4, mp.y - 2, 7, 4, mossCol);
      pxRect(ctx, mp.x - 3, mp.y - 2, 4, 2, mossHi);
    }
  }

  // Deep-to-specular water basin surface
  if (!flash) {
    const ww = bw * 0.82;
    const wh = bh * 0.82;
    const wNW = isoPt(sx, sy, -ww, -wh, waterZ);
    const wNE = isoPt(sx, sy, ww, -wh, waterZ);
    const wSE = isoPt(sx, sy, ww, wh, waterZ);
    const wSW = isoPt(sx, sy, -ww, wh, waterZ);
    fillPoly(ctx, [wNW, wNE, wSE, wSW], '#0c334a');

    // Mid-depth inner water pool
    const iw = ww * 0.72;
    const ih = wh * 0.72;
    const iNW = isoPt(sx, sy, -iw, -ih, waterZ);
    const iNE = isoPt(sx, sy, iw, -ih, waterZ);
    const iSE = isoPt(sx, sy, iw, ih, waterZ);
    const iSW = isoPt(sx, sy, -iw, ih, waterZ);
    fillPoly(ctx, [iNW, iNE, iSE, iSW], '#164e63');
    strokePoly(ctx, [wNW, wNE, wSE, wSW], pal.stoneDeep, 1);

    const waterCenter = isoPt(sx, sy, 0, 0, waterZ);
    for (let r = 0; r < 2; r++) {
      const phase = ((time * 0.8 + r * 0.5) % 1);
      const rx = 12 + phase * (hw * 14);
      const ry = 6 + phase * (hh * 7);
      ctx.strokeStyle = phase < 0.45 ? '#7dd3fc' : '#1b5e7a';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(waterCenter.x, waterCenter.y, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // Central carved pedestal column
  const colW = Math.max(0.32, hw * 0.18);
  const colH = Math.max(0.32, hh * 0.18);
  drawIsoBox(ctx, sx, sy, -colW, -colH, colW, colH, waterZ, colTopZ, {
    top: pal.stoneHi,
    left: pal.stoneMid,
    right: pal.stoneDark,
    rim: pal.stoneRim || pal.stoneHi,
  }, { flash });

  // Upper overflow basin
  const upW = Math.max(0.58, hw * 0.34);
  const upH = Math.max(0.58, hh * 0.34);
  drawIsoBox(ctx, sx, sy, -upW, -upH, upW, upH, upperBasinZ0, upperBasinZ1, {
    top: pal.stoneHi,
    left: pal.stoneMid,
    right: pal.stoneDark,
    rim: pal.stoneRim || pal.stoneHi,
  }, { flash });

  // 4 carved stone gargoyle/lion spouts + animated water plume & jets
  if (!flash) {
    const spoutZ = Math.round((upperBasinZ0 + upperBasinZ1) * 0.5);
    const spouts = [
      [0, upH + 0.02],
      [upW + 0.02, 0],
      [0, -upH - 0.02],
      [-upW - 0.02, 0],
    ];
    for (const [spX, spY] of spouts) {
      const sp = isoPt(sx, sy, spX, spY, spoutZ);
      pxRect(ctx, sp.x - 3, sp.y - 3, 6, 6, OUTLINE);
      pxRect(ctx, sp.x - 2, sp.y - 2, 4, 4, pal.stoneHi);
    }

    const topCenter = isoPt(sx, sy, 0, 0, upperBasinZ1);
    const bob = Math.round(Math.sin(time * 7) * 3);
    const plumeH = Math.max(14, totalH - upperBasinZ1 + 12);
    pxRect(ctx, topCenter.x - 4, topCenter.y - plumeH + bob, 8, plumeH - bob, '#0284c7');
    pxRect(ctx, topCenter.x - 2, topCenter.y - plumeH - 4 + bob, 4, plumeH - 2, '#7dd3fc');
    pxRect(ctx, topCenter.x - 1, topCenter.y - plumeH - 6 + bob, 2, 8, '#f0f9ff');

    // Cascading water streams from carved spouts into lower basin
    const dropSpan = Math.max(12, upperBasinZ0 - waterZ);
    const dropOffset = Math.round((time * 28) % dropSpan);
    for (const side of [-1, 1]) {
      pxRect(ctx, topCenter.x + side * 14, topCenter.y + 6 + dropOffset, 2, 8, '#38bdf8');
      pxRect(ctx, topCenter.x + side * 19, topCenter.y + 12 + ((dropOffset + 6) % dropSpan), 2, 7, '#bae6fd');
    }
  }

  drawDamageCracksIso(ctx, sx, sy, -bw, -bh, bw, bh, basinZ, dmgRatio);
}

function getStallAwningPalette(variant) {
  // Weathered medieval dyed canvas & unbleached linen
  switch (variant) {
    case 'blue':
      return {
        a: '#24385c',
        aHi: '#324c7a',
        b: '#9c8f76',
        bHi: '#b8ab92',
        trim: '#7d7059',
      };
    case 'gold':
      return {
        a: '#8c5620',
        aHi: '#ab6c2b',
        b: '#9c8f76',
        bHi: '#b8ab92',
        trim: '#7d7059',
      };
    case 'red':
    default:
      return {
        a: '#6e1f24',
        aHi: '#8a2b31',
        b: '#9c8f76',
        bHi: '#b8ab92',
        trim: '#7d7059',
      };
  }
}

function drawStall(ctx, obs, sx, sy, pal, flash, dmgRatio) {
  const metrics = PROP_WORLD_METRICS.stall;
  const hw = (obs.w ?? metrics.w) * 0.5;
  const hh = (obs.h ?? metrics.h) * 0.5;
  const totalH = Math.round((obs.heightM ?? metrics.heightM) * RENDER_PX_PER_METER);
  const counterH = Math.round(totalH * 0.34);
  const postTopZ = Math.round(totalH * 0.84);
  const zBack = totalH;
  const zFront = Math.round(totalH * 0.78);
  const valanceDrop = Math.max(6, Math.round(totalH * 0.08));
  const awn = getStallAwningPalette(obs.variant);

  drawIsoShadow(ctx, sx, sy, -hw - 0.06, -hh - 0.06, hw + 0.06, hh + 0.06, totalH);

  // Timber counter base
  drawIsoBox(ctx, sx, sy, -hw, -hh, hw, hh, 0, counterH, {
    top: pal.woodHi,
    left: pal.woodMid,
    right: pal.woodDark,
    rim: pal.woodRim || '#b88558',
    mortar: pal.woodDark,
  }, { flash, mortar: true, mortarStep: 8, weathered: false });

  // Counter wares
  if (!flash) {
    const w1 = isoPt(sx, sy, -hw * 0.45, 0.05, counterH + 2);
    const w2 = isoPt(sx, sy, 0, 0.1, counterH + 2);
    const w3 = isoPt(sx, sy, hw * 0.45, 0.05, counterH + 2);
    pxRect(ctx, w1.x - 4, w1.y - 8, 4, 8, '#0284c7');
    pxRect(ctx, w1.x + 1, w1.y - 10, 4, 10, '#991b1b');
    pxRect(ctx, w2.x - 6, w2.y - 6, 12, 6, '#92400e');
    pxRect(ctx, w2.x - 3, w2.y - 9, 6, 3, '#d97706');
    pxRect(ctx, w3.x - 5, w3.y - 6, 10, 6, awn.aHi);
  }

  // Four corner timber posts
  const postW = 0.09;
  const posts = [
    [-hw + postW, -hh + postW],
    [hw - postW, -hh + postW],
    [-hw + postW, hh - postW],
    [hw - postW, hh - postW],
  ];
  for (const [px, py] of posts) {
    drawIsoBox(ctx, sx, sy, px - postW, py - postW, px + postW, py + postW, counterH, postTopZ, {
      top: pal.woodHi,
      left: pal.woodMid,
      right: pal.woodDark,
    }, { flash });
  }

  // Diagonal timber braces under the eaves
  if (!flash) {
    const braceZ0 = Math.round(postTopZ * 0.78);
    const braceZ1 = postTopZ - 3;
    const bL0 = isoPt(sx, sy, -hw + postW, hh - postW, braceZ0);
    const bL1 = isoPt(sx, sy, -hw + 0.42, hh - postW, braceZ1);
    drawLine(ctx, bL0, bL1, pal.woodDark, 2);
    const bR0 = isoPt(sx, sy, hw - postW, hh - postW, braceZ0);
    const bR1 = isoPt(sx, sy, hw - 0.42, hh - postW, braceZ1);
    drawLine(ctx, bR0, bR1, pal.woodDark, 2);
  }

  // Sloped pitched canvas canopy with weathered linen stripes & scalloped hem
  const xStart = -hw - 0.12;
  const xEnd = hw + 0.12;
  const yBack = -hh - 0.14;
  const yFront = hh + 0.16;
  const stripes = 6;
  const stepX = (xEnd - xStart) / stripes;

  for (let i = 0; i < stripes; i++) {
    const sx0 = xStart + i * stepX;
    const sx1 = sx0 + stepX;
    const isPrimary = i % 2 === 0;
    const topCol = flash ? '#ffffff' : (isPrimary ? awn.aHi : awn.bHi);
    const trimCol = flash ? '#e2e8f0' : (isPrimary ? awn.a : awn.b);

    const pNW = isoPt(sx, sy, sx0, yBack, zBack);
    const pNE = isoPt(sx, sy, sx1, yBack, zBack);
    const pSE = isoPt(sx, sy, sx1, yFront, zFront);
    const pSW = isoPt(sx, sy, sx0, yFront, zFront);
    fillPoly(ctx, [pNW, pNE, pSE, pSW], topCol);

    // Front hanging valance / scalloped hem
    const vSW = isoPt(sx, sy, sx0, yFront, zFront - valanceDrop);
    const vSE = isoPt(sx, sy, sx1, yFront, zFront - valanceDrop);
    fillPoly(ctx, [pSW, pSE, vSE, vSW], trimCol);
    if (!flash) {
      drawLine(ctx, pSW, pSE, awn.trim, 1);
      drawLine(ctx, vSW, vSE, OUTLINE, 1);
    }
  }

  // Right-side canvas end flap & crisp roof outline
  const rNE = isoPt(sx, sy, xEnd, yBack, zBack);
  const rSE = isoPt(sx, sy, xEnd, yFront, zFront);
  const rSEb = isoPt(sx, sy, xEnd, yFront, zFront - valanceDrop);
  const rNEb = isoPt(sx, sy, xEnd, yBack, zBack - Math.round(valanceDrop * 0.7));
  fillPoly(ctx, [rNE, rSE, rSEb, rNEb], flash ? '#e2e8f0' : awn.a);
  if (!flash) {
    const oNW = isoPt(sx, sy, xStart, yBack, zBack);
    const oSW = isoPt(sx, sy, xStart, yFront, zFront);
    strokePoly(ctx, [oNW, rNE, rSE, oSW], OUTLINE, 1);
  }

  drawDamageCracksIso(ctx, sx, sy, -hw, -hh, hw, hh, counterH, dmgRatio);
}

function drawShrine(ctx, obs, sx, sy, time, pal, flash, dmgRatio) {
  const metrics = PROP_WORLD_METRICS.shrine;
  const hw = (obs.w ?? metrics.w) * 0.5;
  const hh = (obs.h ?? metrics.h) * 0.5;
  const totalH = Math.round((obs.heightM ?? metrics.heightM) * RENDER_PX_PER_METER);
  const plinthH = Math.max(12, Math.round(totalH * 0.22));
  const shaftTop = Math.round(totalH * 0.78);
  const crystalH = Math.max(10, Math.round(totalH * 0.14));

  drawIsoShadow(ctx, sx, sy, -hw - 0.08, -hh - 0.08, hw + 0.08, hh + 0.08, totalH);

  drawIsoBox(ctx, sx, sy, -hw, -hh, hw, hh, 0, plinthH, {
    top: pal.stoneHi,
    left: pal.stoneMid,
    right: pal.stoneDark,
    rim: pal.stoneRim || pal.stoneHi,
  }, { flash });

  const ow = hw * 0.52;
  const oh = hh * 0.52;
  drawIsoBox(ctx, sx, sy, -ow, -oh, ow, oh, plinthH, shaftTop, {
    top: pal.stoneHi,
    left: pal.stoneMid,
    right: pal.stoneDark,
    rim: pal.stoneRim || pal.stoneHi,
    mortar: pal.stoneDeep,
  }, { flash, mortar: true, mortarStep: 12 });

  if (!flash) {
    const rune = isoPt(sx, sy, 0, oh, Math.round((plinthH + shaftTop) * 0.52));
    const pulse = 0.7 + 0.3 * Math.sin(time * 3.2);
    const prevAlpha = ctx.globalAlpha;
    ctx.globalAlpha = prevAlpha * pulse;
    pxRect(ctx, rune.x - 4, rune.y - 8, 8, 16, OUTLINE);
    pxRect(ctx, rune.x - 3, rune.y - 7, 6, 14, pal.accent);
    pxRect(ctx, rune.x - 1, rune.y - 4, 2, 8, '#ffffff');
    ctx.globalAlpha = prevAlpha;
  }

  const hoverZ = Math.round(totalH * 0.84) + Math.round(Math.sin(time * 2.5) * 3);
  drawIsoBox(ctx, sx, sy, -ow * 0.75, -oh * 0.75, ow * 0.75, oh * 0.75, hoverZ, hoverZ + crystalH, {
    top: pal.accent,
    left: pal.stoneHi,
    right: pal.stoneMid,
    rim: pal.stoneRim || pal.stoneHi,
  }, { flash });

  drawDamageCracksIso(ctx, sx, sy, -ow, -oh, ow, oh, shaftTop, dmgRatio);
}

// --- Solid Hub Building Architectural Helpers & Renderers ---

function drawCornerButtress(ctx, sx, sy, cx, cy, bw, bh, z0, z1, pal, flash) {
  // Lower projecting plinth
  drawIsoBox(ctx, sx, sy, cx - bw - 0.05, cy - bh - 0.05, cx + bw + 0.05, cy + bh + 0.05, z0, z0 + 7, {
    top: pal.stoneMid,
    left: pal.stoneDark,
    right: pal.stoneDeep,
    rim: pal.stoneHi,
  }, { flash });
  // Main buttress shaft
  const midZ = Math.round((z0 + z1) * 0.58);
  drawIsoBox(ctx, sx, sy, cx - bw, cy - bh, cx + bw, cy + bh, z0 + 6, midZ, {
    top: pal.stoneHi,
    left: pal.stoneMid,
    right: pal.stoneDark,
    rim: pal.stoneRim || pal.stoneHi,
    mortar: pal.stoneDeep,
  }, { flash, mortar: true, mortarStep: 7 });
  // Upper set-off tier
  drawIsoBox(ctx, sx, sy, cx - bw * 0.78, cy - bh * 0.78, cx + bw * 0.78, cy + bh * 0.78, midZ - 1, z1, {
    top: pal.stoneHi,
    left: pal.stoneMid,
    right: pal.stoneDark,
    rim: pal.stoneRim || pal.stoneHi,
    mortar: pal.stoneDeep,
  }, { flash, mortar: true, mortarStep: 7 });
}

/**
 * Draws a true angled isometric gabled/hipped roof with overhanging eaves,
 * underside eave shadow, shingle/slate courses, ridge beam, and finials.
 */
function drawPitchedRoof(ctx, sx, sy, x0, y0, x1, y1, zBase, ridgeH, colors, flash, ridgeAlongX = true, opts = {}) {
  const eave = opts.eave ?? 0.16;
  const hipRatio = opts.hipRatio ?? 0.16;
  const ex0 = x0 - eave;
  const ex1 = x1 + eave;
  const ey0 = y0 - eave;
  const ey1 = y1 + eave;
  const cx = (ex0 + ex1) * 0.5;
  const cy = (ey0 + ey1) * 0.5;
  const zPeak = zBase + ridgeH;

  const topCol = flash ? '#ffffff' : colors.top;
  const leftCol = flash ? '#f1f5f9' : colors.left;
  const rightCol = flash ? '#e2e8f0' : colors.right;
  const shingleCol = flash ? '#cbd5e1' : (colors.shingleLine || OUTLINE);
  const rimCol = flash ? '#ffffff' : (colors.rim || colors.top);

  const nw = isoPt(sx, sy, ex0, ey0, zBase);
  const ne = isoPt(sx, sy, ex1, ey0, zBase);
  const se = isoPt(sx, sy, ex1, ey1, zBase);
  const sw = isoPt(sx, sy, ex0, ey1, zBase);

  // Underside eave shadow along front edges
  if (!flash) {
    const swUnder = isoPt(sx, sy, ex0, ey1, zBase - 3);
    const seUnder = isoPt(sx, sy, ex1, ey1, zBase - 3);
    const neUnder = isoPt(sx, sy, ex1, ey0, zBase - 3);
    fillPoly(ctx, [sw, se, seUnder, swUnder], 'rgba(6, 8, 12, 0.55)');
    fillPoly(ctx, [se, ne, neUnder, seUnder], 'rgba(6, 8, 12, 0.65)');
  }

  if (ridgeAlongX) {
    const inset = (ex1 - ex0) * hipRatio;
    const rW = isoPt(sx, sy, ex0 + inset, cy, zPeak);
    const rE = isoPt(sx, sy, ex1 - inset, cy, zPeak);

    // Back NW slope
    fillPoly(ctx, [nw, ne, rE, rW], rightCol);
    // Front SW slope (lit)
    fillPoly(ctx, [sw, se, rE, rW], topCol);
    // East SE hip triangle
    fillPoly(ctx, [se, ne, rE], rightCol);
    // West hip edge if visible
    fillPoly(ctx, [nw, sw, rW], leftCol);

    // Shingle course lines along SW slope & SE hip
    if (!flash) {
      for (const t of [0.28, 0.55, 0.8]) {
        drawLine(ctx, lerpPt(sw, rW, t), lerpPt(se, rE, t), shingleCol, 1);
        drawLine(ctx, lerpPt(se, rE, t), lerpPt(ne, rE, t), shingleCol, 1);
      }
      // Ridge beam & finials
      drawLine(ctx, rW, rE, OUTLINE, 3);
      drawLine(ctx, rW, rE, rimCol, 1);
      pxRect(ctx, rW.x - 1, rW.y - 3, 2, 4, rimCol);
      pxRect(ctx, rE.x - 1, rE.y - 3, 2, 4, rimCol);

      // Crisp silhouette & hip creases
      strokePoly(ctx, [nw, rW, sw, se, ne, rE], OUTLINE, 1);
      drawLine(ctx, sw, rW, OUTLINE, 1);
      drawLine(ctx, se, rE, OUTLINE, 1);
      drawLine(ctx, ne, rE, OUTLINE, 1);
      drawLine(ctx, sw, se, rimCol, 1);
    }
  } else {
    const inset = (ey1 - ey0) * hipRatio;
    const rN = isoPt(sx, sy, cx, ey0 + inset, zPeak);
    const rS = isoPt(sx, sy, cx, ey1 - inset, zPeak);

    // Back-left NW slope
    fillPoly(ctx, [nw, sw, rS, rN], leftCol);
    // Front-right SE slope
    fillPoly(ctx, [se, ne, rN, rS], rightCol);
    // Front-left SW hip triangle (lit)
    fillPoly(ctx, [sw, se, rS], topCol);
    // Back-right NE hip
    fillPoly(ctx, [nw, ne, rN], rightCol);

    if (!flash) {
      for (const t of [0.28, 0.55, 0.8]) {
        drawLine(ctx, lerpPt(sw, rS, t), lerpPt(se, rS, t), shingleCol, 1);
        drawLine(ctx, lerpPt(se, rS, t), lerpPt(ne, rN, t), shingleCol, 1);
      }
      drawLine(ctx, rN, rS, OUTLINE, 3);
      drawLine(ctx, rN, rS, rimCol, 1);
      pxRect(ctx, rN.x - 1, rN.y - 3, 2, 4, rimCol);
      pxRect(ctx, rS.x - 1, rS.y - 3, 2, 4, rimCol);

      strokePoly(ctx, [nw, ne, se, sw], OUTLINE, 1);
      drawLine(ctx, sw, rS, OUTLINE, 1);
      drawLine(ctx, se, rS, OUTLINE, 1);
      drawLine(ctx, ne, rN, OUTLINE, 1);
      drawLine(ctx, sw, se, rimCol, 1);
    }
  }
}

/**
 * Recessed pointed gothic lancet window with stone sill/hood molding,
 * warm lit panes, and iron tracery.
 */
function drawArchedWindow(ctx, sx, sy, dx, dy, z, wPx, hPx, glowCol, frameCol, time, phase, flash) {
  if (flash) return;
  const pt = isoPt(sx, sy, dx, dy, z);
  const pulse = 0.78 + 0.22 * Math.sin(time * 2.6 + phase);
  ctx.fillStyle = glowCol.aura.replace('ALPHA', (0.24 * pulse).toFixed(2));
  ctx.beginPath();
  ctx.arc(pt.x, pt.y, Math.max(wPx, hPx) * 0.82, 0, Math.PI * 2);
  ctx.fill();

  const hw = Math.round(wPx * 0.5);
  const hh = Math.round(hPx * 0.5);
  const topY = pt.y - hh;
  const botY = pt.y + hh;
  const archPeakY = topY - 3;

  // Pointed gothic stone hood molding & frame
  const hoodPts = [
    { x: pt.x - hw - 1, y: botY + 1 },
    { x: pt.x - hw - 1, y: topY + 2 },
    { x: pt.x, y: archPeakY - 1 },
    { x: pt.x + hw + 1, y: topY + 2 },
    { x: pt.x + hw + 1, y: botY + 1 },
  ];
  fillPoly(ctx, hoodPts, OUTLINE);

  const innerFrame = [
    { x: pt.x - hw, y: botY },
    { x: pt.x - hw, y: topY + 2 },
    { x: pt.x, y: archPeakY },
    { x: pt.x + hw, y: topY + 2 },
    { x: pt.x + hw, y: botY },
  ];
  fillPoly(ctx, innerFrame, frameCol);

  // Recessed glowing glass lancet
  const glassPts = [
    { x: pt.x - hw + 1, y: botY - 1 },
    { x: pt.x - hw + 1, y: topY + 2 },
    { x: pt.x, y: archPeakY + 1 },
    { x: pt.x + hw - 1, y: topY + 2 },
    { x: pt.x + hw - 1, y: botY - 1 },
  ];
  fillPoly(ctx, glassPts, glowCol.core);
  pxRect(ctx, pt.x - hw + 2, topY + 2, Math.max(2, wPx - 4), Math.max(2, Math.round(hPx * 0.45)), glowCol.bright);

  // Iron tracery & stone sill
  pxRect(ctx, pt.x, archPeakY + 2, 1, hPx, OUTLINE);
  pxRect(ctx, pt.x - hw + 1, pt.y, wPx - 2, 1, OUTLINE);
  pxRect(ctx, pt.x - hw - 2, botY, wPx + 4, 2, frameCol);
  pxRect(ctx, pt.x - hw - 2, botY + 1, wPx + 4, 1, OUTLINE);
}

/**
 * Recessed gothic stone arch voussoirs, deep shadow reveal,
 * planked oak leaves, and wrought-iron strap hinges/studs.
 */
function drawOakDoor(ctx, sx, sy, dx, dy, zBase, wPx, hPx, pal, flash) {
  if (flash) return;
  const pt = isoPt(sx, sy, dx, dy, zBase);
  const hw = Math.round(wPx * 0.5);
  const topY = pt.y - hPx;
  const archDrop = Math.max(4, Math.round(hPx * 0.14));
  const shoulderY = topY + Math.max(3, Math.round(hPx * 0.10));
  const archPeakY = topY - archDrop;

  // Pointed gothic stone arch surround (voussoirs)
  const archOuter = [
    { x: pt.x - hw - 3, y: pt.y },
    { x: pt.x - hw - 3, y: shoulderY },
    { x: pt.x, y: archPeakY - 3 },
    { x: pt.x + hw + 3, y: shoulderY },
    { x: pt.x + hw + 3, y: pt.y },
  ];
  fillPoly(ctx, archOuter, OUTLINE);

  const archStone = [
    { x: pt.x - hw - 2, y: pt.y },
    { x: pt.x - hw - 2, y: shoulderY },
    { x: pt.x, y: archPeakY - 2 },
    { x: pt.x + hw + 2, y: shoulderY },
    { x: pt.x + hw + 2, y: pt.y },
  ];
  fillPoly(ctx, archStone, pal.stoneMid);
  // Alternating voussoir block lines
  for (let vy = shoulderY + 6; vy < pt.y - 6; vy += 10) {
    pxRect(ctx, pt.x - hw - 2, vy, 2, 1, pal.stoneDeep);
    pxRect(ctx, pt.x + hw, vy, 2, 1, pal.stoneDeep);
  }
  pxRect(ctx, pt.x - 2, archPeakY - 2, 4, 3, pal.stoneHi);

  // Deep shadow reveal & planked oak leaves
  const doorPts = [
    { x: pt.x - hw, y: pt.y },
    { x: pt.x - hw, y: shoulderY },
    { x: pt.x, y: archPeakY + 1 },
    { x: pt.x + hw, y: shoulderY },
    { x: pt.x + hw, y: pt.y },
  ];
  fillPoly(ctx, doorPts, pal.woodDark);
  pxRect(ctx, pt.x - hw + 1, shoulderY, Math.max(2, hw - 1), pt.y - shoulderY, pal.woodMid);
  pxRect(ctx, pt.x + 1, shoulderY, Math.max(2, hw - 2), pt.y - shoulderY, pal.woodHi);

  // Center seam & vertical plank grooves
  pxRect(ctx, pt.x, archPeakY + 2, 1, pt.y - archPeakY - 2, OUTLINE);
  if (hw >= 6) {
    const plankH = pt.y - shoulderY - 1;
    pxRect(ctx, pt.x - Math.round(hw * 0.5), shoulderY + 1, 1, plankH, pal.woodDark);
    pxRect(ctx, pt.x + Math.round(hw * 0.5), shoulderY + 1, 1, plankH, pal.woodDark);
  }

  // Wrought-iron strap hinges & studs
  const h1Y = pt.y - Math.round(hPx * 0.65);
  const h2Y = pt.y - Math.round(hPx * 0.28);
  pxRect(ctx, pt.x - hw + 1, h1Y, wPx - 2, 2, '#334155');
  pxRect(ctx, pt.x - hw + 1, h2Y, wPx - 2, 2, '#334155');
  pxRect(ctx, pt.x - hw + 2, h1Y - 1, 2, 4, '#64748b');
  pxRect(ctx, pt.x + hw - 4, h2Y - 1, 2, 4, '#64748b');
}

function drawTimberFrame(ctx, sx, sy, x0, y0, x1, y1, z0, z1, pal, flash) {
  if (flash) return;
  const beamCol = pal.woodDark;
  const hiCol = pal.woodHi;
  for (const z of [z0 + 1, z1 - 2]) {
    const sw = isoPt(sx, sy, x0, y1, z);
    const se = isoPt(sx, sy, x1, y1, z);
    const ne = isoPt(sx, sy, x1, y0, z);
    drawLine(ctx, sw, se, beamCol, 2);
    drawLine(ctx, se, ne, beamCol, 2);
  }
  const posts = [
    [x0, y1],
    [(x0 + x1) * 0.5, y1],
    [x1, y1],
    [x1, (y0 + y1) * 0.5],
    [x1, y0],
  ];
  for (const [px, py] of posts) {
    const b = isoPt(sx, sy, px, py, z0);
    const t = isoPt(sx, sy, px, py, z1);
    drawLine(ctx, b, t, beamCol, 2);
    pxRect(ctx, t.x - 1, t.y, 1, b.y - t.y, hiCol);
  }
}

function drawCathedralHall(ctx, obs, sx, sy, time, pal, flash, dmgRatio) {
  const metrics = PROP_WORLD_METRICS.cathedral_hall;
  const hw = (obs.w ?? metrics.w) * 0.5;
  const hh = (obs.h ?? metrics.h) * 0.5;
  const totalH = Math.round((obs.heightM ?? metrics.heightM) * RENDER_PX_PER_METER);
  const plinth1H = Math.max(6, Math.round(totalH * 0.025));
  const plinth2H = Math.max(12, Math.round(totalH * 0.055));
  const wallH = Math.round(totalH * 0.48);
  const roofH = Math.round(totalH * 0.20);
  const spireBase = wallH + Math.round(roofH * 0.80);
  const spireTop = Math.round(totalH * 0.84);
  const spireRoofH = Math.round(totalH * 0.10);

  drawIsoShadow(ctx, sx, sy, -hw - 0.14, -hh - 0.14, hw + 0.14, hh + 0.14, totalH);

  // Two-tier grand stepped stone plinth
  drawIsoBox(ctx, sx, sy, -hw - 0.1, -hh - 0.1, hw + 0.1, hh + 0.1, 0, plinth1H, {
    top: pal.stoneMid,
    left: pal.stoneDark,
    right: pal.stoneDeep,
    rim: pal.stoneHi,
  }, { flash });
  drawIsoBox(ctx, sx, sy, -hw - 0.05, -hh - 0.05, hw + 0.05, hh + 0.05, plinth1H - 1, plinth2H, {
    top: pal.stoneHi,
    left: pal.stoneMid,
    right: pal.stoneDark,
    rim: pal.stoneRim || pal.stoneHi,
    mortar: pal.stoneDeep,
  }, { flash, mortar: true, mortarStep: 7 });

  // Tall gothic stone nave
  drawIsoBox(ctx, sx, sy, -hw + 0.12, -hh + 0.12, hw - 0.12, hh - 0.12, plinth2H - 1, wallH - 3, {
    top: pal.stoneHi,
    left: pal.stoneMid,
    right: pal.stoneDark,
    rim: pal.stoneRim || pal.stoneHi,
    mortar: pal.stoneDeep,
  }, { flash, mortar: true, mortarStep: 14 });

  // Stone cornice molding
  drawIsoBox(ctx, sx, sy, -hw + 0.08, -hh + 0.08, hw - 0.08, hh - 0.08, wallH - 3, wallH + 2, {
    top: pal.stoneHi,
    left: pal.stoneMid,
    right: pal.stoneDark,
    rim: pal.stoneRim || pal.stoneHi,
  }, { flash });

  // Tiered corner buttresses
  const bx = hw - 0.12;
  const by = hh - 0.12;
  drawCornerButtress(ctx, sx, sy, -bx, by, 0.24, 0.24, plinth2H - 1, wallH + 8, pal, flash);
  drawCornerButtress(ctx, sx, sy, bx, by, 0.26, 0.26, plinth2H - 1, wallH + 12, pal, flash);
  drawCornerButtress(ctx, sx, sy, bx, -by, 0.24, 0.24, plinth2H - 1, wallH + 8, pal, flash);

  // Overhanging pitched cathedral slate roof
  drawPitchedRoof(ctx, sx, sy, -hw + 0.02, -hh + 0.02, hw - 0.02, hh - 0.02, wallH + 2, roofH, {
    top: pal.slateHi,
    left: pal.slateMid,
    right: pal.slateDark,
    rim: pal.slateTrim,
    shingleLine: OUTLINE,
  }, flash, true, { eave: 0.22, hipRatio: 0.18 });

  // Central bell-gable spirelet with pitched cap & brass cross
  drawIsoBox(ctx, sx, sy, -0.45, -0.45, 0.45, 0.45, spireBase, spireTop, {
    top: pal.stoneHi,
    left: pal.stoneMid,
    right: pal.stoneDark,
    rim: pal.stoneRim || pal.stoneHi,
    mortar: pal.stoneDeep,
  }, { flash, mortar: true, mortarStep: 12 });
  drawPitchedRoof(ctx, sx, sy, -0.36, -0.36, 0.36, 0.36, spireTop, spireRoofH, {
    top: pal.slateHi,
    left: pal.slateMid,
    right: pal.slateDark,
    rim: pal.slateTrim,
    shingleLine: OUTLINE,
  }, flash, true, { eave: 0.1, hipRatio: 0.35 });
  if (!flash) {
    const tip = isoPt(sx, sy, 0, 0, totalH);
    const base = isoPt(sx, sy, 0, 0, spireTop + spireRoofH);
    const crossCol = pal.brassHi || '#d4ab53';
    pxRect(ctx, tip.x - 1, tip.y, 3, Math.max(12, base.y - tip.y + 4), crossCol);
    pxRect(ctx, tip.x - 5, tip.y + 5, 11, 3, crossCol);
  }

  // Tall stained-glass gothic lancet windows
  const glassGlow = { aura: 'rgba(96, 165, 250, ALPHA)', core: '#1d4ed8', bright: '#93c5fd' };
  const frameCol = pal.stoneDeep;
  const winZ = Math.round(wallH * 0.62);
  drawArchedWindow(ctx, sx, sy, -hw * 0.46, by + 0.02, winZ, 13, 32, glassGlow, frameCol, time, 0.2, flash);
  drawArchedWindow(ctx, sx, sy, hw * 0.46, by + 0.02, winZ, 13, 32, glassGlow, frameCol, time, 1.1, flash);
  drawArchedWindow(ctx, sx, sy, bx + 0.02, -hh * 0.36, winZ, 13, 32, glassGlow, frameCol, time, 2.0, flash);
  drawArchedWindow(ctx, sx, sy, bx + 0.02, hh * 0.36, winZ, 13, 32, glassGlow, frameCol, time, 2.9, flash);

  // Gothic arched oak doors & weathered royal banners
  const doorH = Math.max(Math.round(2.35 * RENDER_PX_PER_METER), Math.round(wallH * 0.58));
  const doorW = Math.round(1.45 * RENDER_PX_PER_METER);
  drawOakDoor(ctx, sx, sy, 0, by + 0.03, plinth2H, doorW, doorH, pal, flash);
  if (!flash) {
    const bannerZ = Math.round(wallH * 0.74);
    const b1 = isoPt(sx, sy, -0.82, by + 0.08, bannerZ);
    const b2 = isoPt(sx, sy, 0.82, by + 0.08, bannerZ);
    drawBanner(ctx, b1.x, b1.y, '#24385c', '#324c7a', pal.brass || '#b38936', time, 0.4, 1.6);
    drawBanner(ctx, b2.x, b2.y, '#24385c', '#324c7a', pal.brass || '#b38936', time, 1.8, 1.6);
  }

  drawDamageCracksIso(ctx, sx, sy, -hw, -hh, hw, hh, wallH, dmgRatio);
}

function drawGuildHall(ctx, obs, sx, sy, time, pal, flash, dmgRatio) {
  const metrics = PROP_WORLD_METRICS.guild_hall;
  const hw = (obs.w ?? metrics.w) * 0.5;
  const hh = (obs.h ?? metrics.h) * 0.5;
  const totalH = Math.round((obs.heightM ?? metrics.heightM) * RENDER_PX_PER_METER);
  const plinthH = Math.max(10, Math.round(totalH * 0.06));
  const story1Top = Math.round(totalH * 0.36);
  const wallH = Math.round(totalH * 0.62);
  const roofH = Math.round(totalH * 0.26);

  drawIsoShadow(ctx, sx, sy, -hw - 0.12, -hh - 0.12, hw + 0.12, hh + 0.12, totalH);

  // Stepped stone foundation plinth
  drawIsoBox(ctx, sx, sy, -hw - 0.06, -hh - 0.06, hw + 0.06, hh + 0.06, 0, plinthH, {
    top: pal.stoneMid,
    left: pal.stoneDark,
    right: pal.stoneDeep,
    rim: pal.stoneHi,
  }, { flash });

  // Lower stone masonry story
  drawIsoBox(ctx, sx, sy, -hw + 0.06, -hh + 0.06, hw - 0.06, hh - 0.06, plinthH, story1Top, {
    top: pal.stoneHi,
    left: pal.stoneMid,
    right: pal.stoneDark,
    rim: pal.stoneRim || pal.stoneHi,
    mortar: pal.stoneDeep,
  }, { flash, mortar: true, mortarStep: 12 });

  // Upper half-timbered weathered wattle-and-daub story
  drawIsoBox(ctx, sx, sy, -hw, -hh, hw, hh, story1Top, wallH, {
    top: pal.stoneHi,
    left: '#bfb199',
    right: '#9c8d74',
    rim: pal.stoneRim || '#cfc2aa',
  }, { flash });
  drawTimberFrame(ctx, sx, sy, -hw, -hh, hw, hh, story1Top, wallH, pal, flash);

  // Tiered corner stone buttress pier
  drawCornerButtress(ctx, sx, sy, hw - 0.06, hh - 0.06, 0.2, 0.2, plinthH, story1Top + 6, pal, flash);

  // Overhanging weathered burgundy-slate pitched roof
  drawPitchedRoof(ctx, sx, sy, -hw, -hh, hw, hh, wallH, roofH, {
    top: '#5e1d1d',
    left: '#451313',
    right: '#2b0b0b',
    rim: '#8c4a4a',
    shingleLine: '#1a0606',
  }, flash, true, { eave: 0.2, hipRatio: 0.15 });

  // Tall stone chimney with cornice cap
  const chimTop = totalH;
  drawIsoBox(ctx, sx, sy, -hw + 0.3, -hh + 0.2, -hw + 0.85, -hh + 0.75, wallH + 10, chimTop - 6, {
    top: pal.stoneHi,
    left: pal.stoneMid,
    right: pal.stoneDark,
    rim: pal.stoneRim || pal.stoneHi,
    mortar: pal.stoneDeep,
  }, { flash, mortar: true, mortarStep: 10 });
  drawIsoBox(ctx, sx, sy, -hw + 0.25, -hh + 0.15, -hw + 0.9, -hh + 0.8, chimTop - 7, chimTop, {
    top: pal.stoneHi,
    left: pal.stoneMid,
    right: pal.stoneDark,
    rim: pal.stoneRim || pal.stoneHi,
  }, { flash });

  // Warm amber gothic lancet windows
  const amberGlow = { aura: 'rgba(251, 191, 36, ALPHA)', core: '#d97706', bright: '#fde047' };
  const winZ = Math.round((story1Top + wallH) * 0.5);
  drawArchedWindow(ctx, sx, sy, -hw * 0.48, hh + 0.02, winZ, 12, 22, amberGlow, pal.woodDark, time, 0.5, flash);
  drawArchedWindow(ctx, sx, sy, hw * 0.48, hh + 0.02, winZ, 12, 22, amberGlow, pal.woodDark, time, 1.4, flash);
  drawArchedWindow(ctx, sx, sy, hw + 0.02, -hh * 0.36, winZ, 12, 22, amberGlow, pal.woodDark, time, 2.2, flash);
  drawArchedWindow(ctx, sx, sy, hw + 0.02, hh * 0.36, winZ, 12, 22, amberGlow, pal.woodDark, time, 3.1, flash);

  // Heavy oak guild doors + flanking weathered crimson/brass banners
  const doorH = Math.max(Math.round(2.25 * RENDER_PX_PER_METER), Math.round((wallH - plinthH) * 0.62));
  const doorW = Math.round(1.30 * RENDER_PX_PER_METER);
  drawOakDoor(ctx, sx, sy, 0, hh + 0.03, plinthH, doorW, doorH, pal, flash);
  if (!flash) {
    const bannerZ = Math.round(wallH * 0.72);
    const b1 = isoPt(sx, sy, -0.85, hh + 0.08, bannerZ);
    const b2 = isoPt(sx, sy, 0.85, hh + 0.08, bannerZ);
    drawBanner(ctx, b1.x, b1.y, '#6e1f24', '#8a2b31', pal.brass || '#b38936', time, 0.8, 1.4);
    drawBanner(ctx, b2.x, b2.y, '#6e1f24', '#8a2b31', pal.brass || '#b38936', time, 2.1, 1.4);
  }

  drawDamageCracksIso(ctx, sx, sy, -hw, -hh, hw, hh, wallH, dmgRatio);
}

function drawApothecaryShop(ctx, obs, sx, sy, time, pal, flash, dmgRatio) {
  const metrics = PROP_WORLD_METRICS.apothecary_shop;
  const hw = (obs.w ?? metrics.w) * 0.5;
  const hh = (obs.h ?? metrics.h) * 0.5;
  const totalH = Math.round((obs.heightM ?? metrics.heightM) * RENDER_PX_PER_METER);
  const plinthH = Math.max(10, Math.round(totalH * 0.06));
  const story1Top = Math.round(totalH * 0.32);
  const wallH = Math.round(totalH * 0.58);
  const roofH = Math.round(totalH * 0.28);

  drawIsoShadow(ctx, sx, sy, -hw - 0.1, -hh - 0.1, hw + 0.1, hh + 0.1, totalH);

  // Stone foundation plinth
  drawIsoBox(ctx, sx, sy, -hw - 0.05, -hh - 0.05, hw + 0.05, hh + 0.05, 0, plinthH, {
    top: pal.stoneMid,
    left: pal.stoneDark,
    right: pal.stoneDeep,
    rim: pal.stoneHi,
  }, { flash });

  // Lower stone wainscot
  drawIsoBox(ctx, sx, sy, -hw + 0.04, -hh + 0.04, hw - 0.04, hh - 0.04, plinthH, story1Top, {
    top: pal.stoneHi,
    left: pal.stoneMid,
    right: pal.stoneDark,
    rim: pal.stoneRim || pal.stoneHi,
    mortar: pal.stoneDeep,
  }, { flash, mortar: true, mortarStep: 10 });

  // Upper timber & weathered wattle-and-daub cottage walls
  drawIsoBox(ctx, sx, sy, -hw, -hh, hw, hh, story1Top, wallH, {
    top: pal.stoneHi,
    left: '#bfb199',
    right: '#9c8d74',
    rim: pal.stoneRim || '#cfc2aa',
  }, { flash });
  drawTimberFrame(ctx, sx, sy, -hw, -hh, hw, hh, story1Top, wallH, pal, flash);

  // Steep oxidized verdigris copper pitched roof
  drawPitchedRoof(ctx, sx, sy, -hw, -hh, hw, hh, wallH, roofH, {
    top: '#1f4f4b',
    left: '#163a37',
    right: '#0e2624',
    rim: '#457a74',
    shingleLine: '#071716',
  }, flash, false, { eave: 0.2, hipRatio: 0.14 });

  // Alchemist chimney with cap
  const chimTop = totalH;
  drawIsoBox(ctx, sx, sy, -hw + 0.25, -hh + 0.25, -hw + 0.72, -hh + 0.72, wallH + 10, chimTop - 6, {
    top: pal.stoneHi,
    left: pal.stoneMid,
    right: pal.stoneDark,
    rim: pal.stoneRim || pal.stoneHi,
    mortar: pal.stoneDeep,
  }, { flash, mortar: true, mortarStep: 10 });
  drawIsoBox(ctx, sx, sy, -hw + 0.2, -hh + 0.2, -hw + 0.77, -hh + 0.77, chimTop - 7, chimTop, {
    top: pal.stoneHi,
    left: pal.stoneMid,
    right: pal.stoneDark,
    rim: pal.stoneRim || pal.stoneHi,
  }, { flash });

  // Glowing emerald & cyan potion lancet windows
  const emeraldGlow = { aura: 'rgba(52, 211, 153, ALPHA)', core: '#059669', bright: '#6ee7b7' };
  const cyanGlow = { aura: 'rgba(56, 189, 248, ALPHA)', core: '#0284c7', bright: '#bae6fd' };
  const winZ = Math.round((story1Top + wallH) * 0.5);
  drawArchedWindow(ctx, sx, sy, -hw * 0.48, hh + 0.02, winZ, 11, 20, emeraldGlow, pal.woodDark, time, 0.3, flash);
  drawArchedWindow(ctx, sx, sy, hw * 0.48, hh + 0.02, winZ, 11, 20, cyanGlow, pal.woodDark, time, 1.7, flash);
  drawArchedWindow(ctx, sx, sy, hw + 0.02, 0, winZ, 12, 22, emeraldGlow, pal.woodDark, time, 2.5, flash);

  // Shop door & sloped weathered herb canopy
  const doorH = Math.max(Math.round(2.15 * RENDER_PX_PER_METER), Math.round((wallH - plinthH) * 0.72));
  const doorW = Math.round(1.12 * RENDER_PX_PER_METER);
  drawOakDoor(ctx, sx, sy, 0, hh + 0.03, plinthH, doorW, doorH, pal, flash);
  const canopyZ0 = Math.min(wallH - 4, plinthH + doorH + 14);
  const canopyZ1 = canopyZ0 - 8;
  const cNW = isoPt(sx, sy, -0.72, hh, canopyZ0);
  const cNE = isoPt(sx, sy, 0.72, hh, canopyZ0);
  const cSE = isoPt(sx, sy, 0.72, hh + 0.38, canopyZ1);
  const cSW = isoPt(sx, sy, -0.72, hh + 0.38, canopyZ1);
  fillPoly(ctx, [cNW, cNE, cSE, cSW], flash ? '#ffffff' : '#1f4f4b');
  if (!flash) {
    strokePoly(ctx, [cNW, cNE, cSE, cSW], OUTLINE, 1);
    drawLine(ctx, cSW, cSE, '#457a74', 1);
  }

  // Hanging wrought-iron potion vial sign
  if (!flash) {
    const signPt = isoPt(sx, sy, hw + 0.16, hh * 0.45, Math.round(wallH * 0.62));
    pxRect(ctx, signPt.x - 4, signPt.y - 2, 8, 2, OUTLINE);
    pxRect(ctx, signPt.x - 3, signPt.y, 6, 9, OUTLINE);
    pxRect(ctx, signPt.x - 2, signPt.y + 1, 4, 7, '#2dd4bf');
  }

  drawDamageCracksIso(ctx, sx, sy, -hw, -hh, hw, hh, wallH, dmgRatio);
}

function drawArmoryBuilding(ctx, obs, sx, sy, time, pal, flash, dmgRatio) {
  const metrics = PROP_WORLD_METRICS.armory_building;
  const hw = (obs.w ?? metrics.w) * 0.5;
  const hh = (obs.h ?? metrics.h) * 0.5;
  const totalH = Math.round((obs.heightM ?? metrics.heightM) * RENDER_PX_PER_METER);
  const plinthH = Math.max(12, Math.round(totalH * 0.07));
  const wallH = Math.round(totalH * 0.60);
  const roofH = Math.round(totalH * 0.24);

  drawIsoShadow(ctx, sx, sy, -hw - 0.12, -hh - 0.12, hw + 0.12, hh + 0.12, totalH);

  // Heavy fortified stone plinth
  drawIsoBox(ctx, sx, sy, -hw - 0.06, -hh - 0.06, hw + 0.06, hh + 0.06, 0, plinthH, {
    top: pal.stoneMid,
    left: pal.stoneDark,
    right: pal.stoneDeep,
    rim: pal.stoneHi,
    mortar: pal.stoneDeep,
  }, { flash, mortar: true, mortarStep: 7 });

  // Thick ashlar stone walls
  drawIsoBox(ctx, sx, sy, -hw + 0.05, -hh + 0.05, hw - 0.05, hh - 0.05, plinthH - 1, wallH - 3, {
    top: pal.stoneHi,
    left: pal.stoneMid,
    right: pal.stoneDark,
    rim: pal.stoneRim || pal.stoneHi,
    mortar: pal.stoneDeep,
  }, { flash, mortar: true, mortarStep: 14 });

  // Stone cornice molding
  drawIsoBox(ctx, sx, sy, -hw + 0.02, -hh + 0.02, hw - 0.02, hh - 0.02, wallH - 3, wallH + 2, {
    top: pal.stoneHi,
    left: pal.stoneMid,
    right: pal.stoneDark,
    rim: pal.stoneRim || pal.stoneHi,
  }, { flash });

  // Tiered corner iron-reinforced buttresses
  drawCornerButtress(ctx, sx, sy, -hw + 0.05, hh - 0.05, 0.22, 0.22, plinthH - 1, wallH + 6, pal, flash);
  drawCornerButtress(ctx, sx, sy, hw - 0.05, hh - 0.05, 0.24, 0.24, plinthH - 1, wallH + 8, pal, flash);
  drawCornerButtress(ctx, sx, sy, hw - 0.05, -hh + 0.05, 0.22, 0.22, plinthH - 1, wallH + 6, pal, flash);

  // Dark forge-iron pitched roof with overhanging eaves
  drawPitchedRoof(ctx, sx, sy, -hw + 0.02, -hh + 0.02, hw - 0.02, hh - 0.02, wallH + 2, roofH, {
    top: '#2b3340',
    left: '#1e242e',
    right: '#13171f',
    rim: '#64748b',
    shingleLine: '#090b0f',
  }, flash, true, { eave: 0.18, hipRatio: 0.15 });

  // Forge smokestack with stone cap & warm ember glow
  const chimTop = totalH;
  drawIsoBox(ctx, sx, sy, -hw + 0.28, -hh + 0.2, -hw + 0.88, -hh + 0.78, wallH + 10, chimTop, {
    top: '#334155',
    left: pal.stoneDark,
    right: pal.stoneDeep,
    rim: '#64748b',
    mortar: OUTLINE,
  }, { flash, mortar: true, mortarStep: 10 });
  if (!flash) {
    const ember = isoPt(sx, sy, -hw + 0.58, -hh + 0.49, chimTop);
    const flicker = 0.7 + 0.3 * Math.sin(time * 7);
    const prevAlpha = ctx.globalAlpha;
    ctx.globalAlpha = prevAlpha * flicker;
    pxRect(ctx, ember.x - 5, ember.y - 3, 10, 4, '#ea580c');
    pxRect(ctx, ember.x - 3, ember.y - 3, 6, 2, '#fde047');
    ctx.globalAlpha = prevAlpha;
  }

  // Forge-lit gothic lancet windows
  const forgeGlow = { aura: 'rgba(249, 115, 22, ALPHA)', core: '#ea580c', bright: '#fde047' };
  const winZ = Math.round(wallH * 0.64);
  drawArchedWindow(ctx, sx, sy, -hw * 0.48, hh + 0.02, winZ, 12, 22, forgeGlow, '#334155', time, 0.7, flash);
  drawArchedWindow(ctx, sx, sy, hw * 0.48, hh + 0.02, winZ, 12, 22, forgeGlow, '#334155', time, 1.9, flash);
  drawArchedWindow(ctx, sx, sy, hw + 0.02, 0, winZ, 12, 22, forgeGlow, '#334155', time, 2.8, flash);

  // Iron-bound double oak doors + shield crest
  const doorH = Math.max(Math.round(2.20 * RENDER_PX_PER_METER), Math.round((wallH - plinthH) * 0.68));
  const doorW = Math.round(1.25 * RENDER_PX_PER_METER);
  drawOakDoor(ctx, sx, sy, 0, hh + 0.03, plinthH, doorW, doorH, pal, flash);
  if (!flash) {
    const crest = isoPt(sx, sy, 0, hh + 0.05, Math.min(wallH - 6, plinthH + doorH + 14));
    pxRect(ctx, crest.x - 5, crest.y - 5, 10, 12, OUTLINE);
    pxRect(ctx, crest.x - 4, crest.y - 4, 8, 10, '#475569');
    pxRect(ctx, crest.x - 3, crest.y - 3, 6, 8, '#94a3b8');
    pxRect(ctx, crest.x - 1, crest.y - 2, 2, 5, '#7a2229');
  }

  drawDamageCracksIso(ctx, sx, sy, -hw, -hh, hw, hh, wallH, dmgRatio);
}

function drawTimberBarricade(ctx, obs, sx, sy, pal, flash, dmgRatio, options) {
  const metrics = PROP_WORLD_METRICS.timber_barricade;
  const hw = (obs.w ?? metrics.w) * 0.5;
  const hh = (obs.h ?? metrics.h) * 0.5;
  const conn = options.connections?.get(obs.id) || {
    n: false,
    s: false,
    e: false,
    w: false,
    isCorner: false,
  };

  const isNS = obs.variant === 'ns' || hh > hw || ((conn.n || conn.s) && !(conn.e || conn.w));
  const ext = 0.18;
  const x0 = -hw - (conn.w ? ext : 0);
  const x1 = hw + (conn.e ? ext : 0);
  const y0 = -hh - (conn.n ? ext : 0);
  const y1 = hh + (conn.s ? ext : 0);

  const wallH = Math.round((obs.heightM ?? metrics.heightM) * RENDER_PX_PER_METER);
  const woodCols = {
    top: '#c49a6c',
    left: pal.woodHi,
    right: pal.woodMid,
    rim: '#e0bc91',
  };
  const railCols = {
    top: pal.woodHi,
    left: pal.woodMid,
    right: pal.woodDark,
    rim: '#c49a6c',
  };

  drawIsoShadow(ctx, sx, sy, x0, y0, x1, y1, wallH);

  // Horizontal isometric rails along active directions or primary axis
  const drawRailEW = (rx0, rx1, ry) => {
    const rHalf = 0.09;
    drawIsoBox(ctx, sx, sy, rx0, ry - rHalf, rx1, ry + rHalf, Math.round(wallH * 0.28), Math.round(wallH * 0.42), railCols, { flash });
    drawIsoBox(ctx, sx, sy, rx0, ry - rHalf, rx1, ry + rHalf, Math.round(wallH * 0.62), Math.round(wallH * 0.76), railCols, { flash });
  };
  const drawRailNS = (rx, ry0, ry1) => {
    const rHalf = 0.09;
    drawIsoBox(ctx, sx, sy, rx - rHalf, ry0, rx + rHalf, ry1, Math.round(wallH * 0.28), Math.round(wallH * 0.42), railCols, { flash });
    drawIsoBox(ctx, sx, sy, rx - rHalf, ry0, rx + rHalf, ry1, Math.round(wallH * 0.62), Math.round(wallH * 0.76), railCols, { flash });
  };

  if (conn.e || conn.w || !isNS) {
    drawRailEW(conn.w ? x0 : -hw + 0.08, conn.e ? x1 : hw - 0.08, 0);
  }
  if (conn.n || conn.s || isNS) {
    drawRailNS(0, conn.n ? y0 : -hh + 0.08, conn.s ? y1 : hh - 0.08);
  }

  // Sharpened vertical palisade stakes
  const stakePositions = [];
  if (conn.isCorner) {
    stakePositions.push([0, 0]);
    if (conn.e) stakePositions.push([hw * 0.55, 0]);
    if (conn.w) stakePositions.push([-hw * 0.55, 0]);
    if (conn.n) stakePositions.push([0, -hh * 0.55]);
    if (conn.s) stakePositions.push([0, hh * 0.55]);
  } else if (isNS) {
    const steps = [-0.68, -0.22, 0.22, 0.68];
    for (const f of steps) stakePositions.push([0, hh * f]);
  } else {
    const steps = [-0.68, -0.22, 0.22, 0.68];
    for (const f of steps) stakePositions.push([hw * f, 0]);
  }

  for (const [px, py] of stakePositions) {
    const sr = 0.13;
    drawIsoBox(ctx, sx, sy, px - sr, py - sr, px + sr, py + sr, 0, wallH - 5, woodCols, { flash });
    // Sharpened stake tip
    const tipBase = isoPt(sx, sy, px, py, wallH - 5);
    const tipTop = isoPt(sx, sy, px, py, wallH + 3);
    const tipL = isoPt(sx, sy, px - sr, py + sr, wallH - 5);
    const tipR = isoPt(sx, sy, px + sr, py - sr, wallH - 5);
    fillPoly(ctx, [tipL, tipTop, tipR, tipBase], flash ? '#ffffff' : '#c49a6c');
    strokePoly(ctx, [tipL, tipTop, tipR], OUTLINE, 1);

    // Iron lashing & nails at rail junctions
    if (!flash) {
      const lash1 = isoPt(sx, sy, px, py, Math.round(wallH * 0.69));
      const lash2 = isoPt(sx, sy, px, py, Math.round(wallH * 0.35));
      pxRect(ctx, lash1.x - 2, lash1.y - 1, 4, 2, '#334155');
      pxRect(ctx, lash1.x - 1, lash1.y - 1, 2, 1, '#94a3b8');
      pxRect(ctx, lash2.x - 2, lash2.y - 1, 4, 2, '#334155');
      pxRect(ctx, lash2.x - 1, lash2.y - 1, 2, 1, '#94a3b8');
      // Meadow / Wilds moss & vine tufts tucked around palisade stake roots
      if (obs.mood === 'meadow') {
        const rootPt = isoPt(sx, sy, px, py, 2);
        pxRect(ctx, rootPt.x - 4, rootPt.y - 1, 4, 2, '#2d5a24');
        pxRect(ctx, rootPt.x - 3, rootPt.y - 2, 2, 2, '#5ca338');
        pxRect(ctx, rootPt.x + 1, rootPt.y, 3, 2, '#3b732b');
      } else if (obs.mood === 'wilds') {
        const rootPt = isoPt(sx, sy, px, py, 2);
        const midPt = isoPt(sx, sy, px, py, Math.round(wallH * 0.52));
        pxRect(ctx, rootPt.x - 4, rootPt.y - 1, 5, 2, '#1d3b1b');
        pxRect(ctx, rootPt.x - 3, rootPt.y - 2, 3, 2, '#3d7031');
        pxRect(ctx, midPt.x - 2, midPt.y, 3, 2, '#2d5727');
      }
    }
  }

  drawDamageCracksIso(ctx, sx, sy, x0 + 0.1, y0 + 0.1, x1 - 0.1, y1 - 0.1, wallH, dmgRatio);
}

function drawFence(ctx, obs, sx, sy, pal, flash, dmgRatio, options) {
  const metrics = PROP_WORLD_METRICS.fence;
  const hw = (obs.w ?? metrics.w) * 0.5;
  const hh = (obs.h ?? metrics.h) * 0.5;
  const conn = options.connections?.get(obs.id) || {
    n: false,
    s: false,
    e: false,
    w: false,
    isCorner: false,
  };

  const isNS = obs.variant === 'ns' || hh > hw || ((conn.n || conn.s) && !(conn.e || conn.w));
  const ext = 0.18;
  const x0 = -hw - (conn.w ? ext : 0);
  const x1 = hw + (conn.e ? ext : 0);
  const y0 = -hh - (conn.n ? ext : 0);
  const y1 = hh + (conn.s ? ext : 0);

  const fenceH = Math.round((obs.heightM ?? metrics.heightM) * RENDER_PX_PER_METER);
  const postCols = {
    top: '#c49a6c',
    left: pal.woodHi,
    right: pal.woodDark,
    rim: '#e0bc91',
  };
  const railCols = {
    top: pal.woodHi,
    left: pal.woodMid,
    right: pal.woodDark,
    rim: '#c49a6c',
  };

  drawIsoShadow(ctx, sx, sy, x0, y0, x1, y1, fenceH);

  const rHalf = 0.07;
  if (conn.e || conn.w || !isNS) {
    const rx0 = conn.w ? x0 : -hw + 0.08;
    const rx1 = conn.e ? x1 : hw - 0.08;
    drawIsoBox(ctx, sx, sy, rx0, -rHalf, rx1, rHalf, Math.round(fenceH * 0.34), Math.round(fenceH * 0.46), railCols, { flash });
    drawIsoBox(ctx, sx, sy, rx0, -rHalf, rx1, rHalf, Math.round(fenceH * 0.68), Math.round(fenceH * 0.80), railCols, { flash });
  }
  if (conn.n || conn.s || isNS) {
    const ry0 = conn.n ? y0 : -hh + 0.08;
    const ry1 = conn.s ? y1 : hh - 0.08;
    drawIsoBox(ctx, sx, sy, -rHalf, ry0, rHalf, ry1, Math.round(fenceH * 0.34), Math.round(fenceH * 0.46), railCols, { flash });
    drawIsoBox(ctx, sx, sy, -rHalf, ry0, rHalf, ry1, Math.round(fenceH * 0.68), Math.round(fenceH * 0.80), railCols, { flash });
  }

  const posts = conn.isCorner
    ? [[0, 0], ...(conn.e ? [[hw * 0.65, 0]] : []), ...(conn.w ? [[-hw * 0.65, 0]] : []), ...(conn.n ? [[0, -hh * 0.65]] : []), ...(conn.s ? [[0, hh * 0.65]] : [])]
    : isNS
      ? [[0, -hh * 0.65], [0, 0], [0, hh * 0.65]]
      : [[-hw * 0.65, 0], [0, 0], [hw * 0.65, 0]];

  for (const [px, py] of posts) {
    const pr = 0.11;
    drawIsoBox(ctx, sx, sy, px - pr, py - pr, px + pr, py + pr, 0, fenceH, postCols, { flash });
    if (!flash) {
      const nail = isoPt(sx, sy, px, py, Math.round(fenceH * 0.74));
      pxRect(ctx, nail.x - 1, nail.y - 1, 2, 2, '#94a3b8');
    }
  }

  drawDamageCracksIso(ctx, sx, sy, x0 + 0.1, y0 + 0.1, x1 - 0.1, y1 - 0.1, fenceH, dmgRatio);
}

// --- Map 2–7 Biome Structure & Tree Renderers ---

function drawCampTent(ctx, obs, sx, sy, time, pal, flash, dmgRatio) {
  const metrics = PROP_WORLD_METRICS.camp_tent;
  const hw = (obs.w ?? metrics.w) * 0.5;
  const hh = (obs.h ?? metrics.h) * 0.5;
  const totalH = Math.round((obs.heightM ?? metrics.heightM) * RENDER_PX_PER_METER);

  if (obs.mood === 'meadow') {
    const tentSpr = getMap2Sprite('camp_tent');
    if (tentSpr) {
      const drawH = Math.round(totalH * 1.24);
      const drawW = Math.round(drawH * tentSpr.aspect);
      const anchorY = Math.round(sy + 14);

      // Soft isometric meadow ground shadow
      ctx.fillStyle = 'rgba(7, 18, 9, 0.28)';
      ctx.beginPath();
      ctx.ellipse(Math.round(sx + 6), anchorY - 4, Math.round(drawW * 0.44), Math.round(drawW * 0.20), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(4, 12, 6, 0.44)';
      ctx.beginPath();
      ctx.ellipse(Math.round(sx), anchorY - 5, Math.round(drawW * 0.37), Math.round(drawW * 0.16), 0, 0, Math.PI * 2);
      ctx.fill();

      const prevSmooth = ctx.imageSmoothingEnabled;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(
        flash ? tentSpr.flashCanvas : tentSpr.canvas,
        Math.round(sx - drawW * 0.5),
        Math.round(anchorY - drawH),
        drawW,
        drawH
      );
      ctx.imageSmoothingEnabled = prevSmooth;

      // Subtle warm flickering lantern halo near tent awning
      if (!flash) {
        const flicker = 0.78 + 0.22 * Math.sin(time * 5.8 + (obs.x || 0) * 1.7);
        const lanX = Math.round(sx + drawW * 0.17);
        const lanY = Math.round(anchorY - drawH * 0.37);
        const prevA = ctx.globalAlpha;
        ctx.globalAlpha = prevA * 0.18 * flicker;
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath();
        ctx.arc(lanX, lanY, Math.round(drawW * 0.12), 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = prevA * 0.32 * flicker;
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(lanX, lanY, Math.round(drawW * 0.055), 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = prevA;
      }
      return;
    }
  }

  if (obs.mood === 'wilds') {
    const rangerSpr = getMap3Sprite('ranger_tent');
    if (rangerSpr) {
      const drawH = Math.round(totalH * 1.28);
      const drawW = Math.round(drawH * rangerSpr.aspect);
      const anchorY = Math.round(sy + 15);

      // Soft forest-floor isometric shadow
      ctx.fillStyle = 'rgba(5, 13, 8, 0.32)';
      ctx.beginPath();
      ctx.ellipse(Math.round(sx + 6), anchorY - 4, Math.round(drawW * 0.45), Math.round(drawW * 0.21), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(3, 9, 5, 0.48)';
      ctx.beginPath();
      ctx.ellipse(Math.round(sx), anchorY - 5, Math.round(drawW * 0.37), Math.round(drawW * 0.17), 0, 0, Math.PI * 2);
      ctx.fill();

      const prevSmooth = ctx.imageSmoothingEnabled;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(
        flash ? rangerSpr.flashCanvas : rangerSpr.canvas,
        Math.round(sx - drawW * 0.5),
        Math.round(anchorY - drawH),
        drawW,
        drawH
      );
      ctx.imageSmoothingEnabled = prevSmooth;

      // Warm flickering amber glow over the ranger tent's hanging doorway lantern
      if (!flash) {
        const flicker = 0.76 + 0.24 * Math.sin(time * 5.4 + (obs.x || 0) * 1.9);
        const lanX = Math.round(sx - drawW * 0.06);
        const lanY = Math.round(anchorY - drawH * 0.34);
        const prevA = ctx.globalAlpha;
        ctx.globalAlpha = prevA * 0.22 * flicker;
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath();
        ctx.arc(lanX, lanY, Math.round(drawW * 0.12), 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = prevA * 0.38 * flicker;
        ctx.fillStyle = '#fde68a';
        ctx.beginPath();
        ctx.arc(lanX, lanY, Math.round(drawW * 0.055), 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = prevA;
      }
      return;
    }
  }

  if (obs.mood === 'ruins') {
    const expSpr = getMap4Sprite('expedition_tent');
    if (expSpr) {
      const drawH = Math.round(totalH * 1.28);
      const drawW = Math.round(drawH * expSpr.aspect);
      const anchorY = Math.round(sy + 15);

      // Cool twilight flagstone shadow
      ctx.fillStyle = 'rgba(8, 10, 18, 0.34)';
      ctx.beginPath();
      ctx.ellipse(Math.round(sx + 6), anchorY - 4, Math.round(drawW * 0.44), Math.round(drawW * 0.20), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(5, 6, 12, 0.50)';
      ctx.beginPath();
      ctx.ellipse(Math.round(sx), anchorY - 5, Math.round(drawW * 0.36), Math.round(drawW * 0.16), 0, 0, Math.PI * 2);
      ctx.fill();

      const prevSmooth = ctx.imageSmoothingEnabled;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(
        flash ? expSpr.flashCanvas : expSpr.canvas,
        Math.round(sx - drawW * 0.5),
        Math.round(anchorY - drawH),
        drawW,
        drawH
      );
      ctx.imageSmoothingEnabled = prevSmooth;

      // Warm flickering amber glow over expedition lantern
      if (!flash) {
        const flicker = 0.78 + 0.22 * Math.sin(time * 5.6 + (obs.x || 0) * 1.7);
        const lanX = Math.round(sx - drawW * 0.05);
        const lanY = Math.round(anchorY - drawH * 0.36);
        const prevA = ctx.globalAlpha;
        ctx.globalAlpha = prevA * 0.22 * flicker;
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath();
        ctx.arc(lanX, lanY, Math.round(drawW * 0.12), 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = prevA * 0.38 * flicker;
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(lanX, lanY, Math.round(drawW * 0.055), 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = prevA;
      }
      return;
    }
  }

  if (obs.mood === 'cavern') {
    const delverSpr = getMap5Sprite('delver_tent');
    if (delverSpr) {
      const drawH = Math.round(totalH * 1.30);
      const drawW = Math.round(drawH * delverSpr.aspect);
      const anchorY = Math.round(sy + 15);

      // Deep subterranean cavern shadow
      ctx.fillStyle = 'rgba(5, 7, 14, 0.38)';
      ctx.beginPath();
      ctx.ellipse(Math.round(sx + 6), anchorY - 4, Math.round(drawW * 0.45), Math.round(drawW * 0.21), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(3, 4, 10, 0.56)';
      ctx.beginPath();
      ctx.ellipse(Math.round(sx), anchorY - 5, Math.round(drawW * 0.37), Math.round(drawW * 0.16), 0, 0, Math.PI * 2);
      ctx.fill();

      const prevSmooth = ctx.imageSmoothingEnabled;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(
        flash ? delverSpr.flashCanvas : delverSpr.canvas,
        Math.round(sx - drawW * 0.5),
        Math.round(anchorY - drawH),
        drawW,
        drawH
      );
      ctx.imageSmoothingEnabled = prevSmooth;

      // Warm flickering amber glow over hanging delver mining lantern
      if (!flash) {
        const flicker = 0.78 + 0.22 * Math.sin(time * 6.0 + (obs.x || 0) * 1.9);
        const lanX = Math.round(sx + drawW * 0.04);
        const lanY = Math.round(anchorY - drawH * 0.44);
        const prevA = ctx.globalAlpha;
        ctx.globalAlpha = prevA * 0.24 * flicker;
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath();
        ctx.arc(lanX, lanY, Math.round(drawW * 0.13), 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = prevA * 0.42 * flicker;
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(lanX, lanY, Math.round(drawW * 0.055), 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = prevA;
      }
      return;
    }
  }

  const wallH = Math.round(totalH * 0.52);
  const ridgeH = totalH - wallH;

  drawIsoShadow(ctx, sx, sy, -hw - 0.1, -hh - 0.1, hw + 0.1, hh + 0.1, totalH);

  // Timber base sill & corner tent poles
  drawIsoBox(ctx, sx, sy, -hw, -hh, hw, hh, 0, 6, {
    top: pal.woodMid,
    left: pal.woodDark,
    right: pal.woodDark,
    rim: pal.woodHi,
  }, { flash });

  // Canvas tent body
  drawIsoBox(ctx, sx, sy, -hw + 0.08, -hh + 0.08, hw - 0.08, hh - 0.08, 6, wallH, {
    top: '#d6c7a9',
    left: '#c2b08e',
    right: '#9c8a6b',
    rim: '#ebe0c8',
  }, { flash });

  // Pitched canvas roof
  drawPitchedRoof(ctx, sx, sy, -hw - 0.06, -hh - 0.06, hw + 0.06, hh + 0.06, wallH, ridgeH, {
    hi: '#d9ccb2',
    mid: '#bfa986',
    dark: '#8c795b',
    rim: '#f0e6d2',
    trim: pal.brass || '#b38936',
  }, flash, hw >= hh, { eavesDrop: 5 });

  if (!flash) {
    // 4-tone canvas fold shading along pitched eaves & crisp 1px top-left rim highlights
    for (const fOff of [-0.65, -0.25, 0.25, 0.65]) {
      const eaveTop = isoPt(sx, sy, hw * fOff * 0.85, 0, wallH + ridgeH - 4);
      const eaveBot = isoPt(sx, sy, hw * fOff, hh + 0.02, wallH - 3);
      drawLine(ctx, eaveTop, eaveBot, '#7a684c', 1);
      const eaveHi = isoPt(sx, sy, hw * fOff - 0.04, hh + 0.02, wallH - 2);
      drawLine(ctx, eaveTop, eaveHi, '#f0e6d2', 1);
    }

    // Ridge-pole brass/timber finial caps
    const ridgeL = isoPt(sx, sy, -hw - 0.08, 0, wallH + ridgeH);
    const ridgeR = isoPt(sx, sy, hw + 0.08, 0, wallH + ridgeH);
    for (const rPt of [ridgeL, ridgeR]) {
      pxRect(ctx, rPt.x - 2, rPt.y - 3, 4, 5, OUTLINE);
      pxRect(ctx, rPt.x - 1, rPt.y - 2, 2, 3, pal.brassHi || '#d4ab53');
    }

    // Deeper entrance interior gradient on front SW face
    const f0 = isoPt(sx, sy, -0.45, hh - 0.08, 6);
    const f1 = isoPt(sx, sy, 0.45, hh - 0.08, 6);
    const f2 = isoPt(sx, sy, 0.35, hh - 0.08, wallH - 4);
    const f3 = isoPt(sx, sy, -0.35, hh - 0.08, wallH - 4);
    fillPoly(ctx, [f3, f2, f1, f0], '#1c1917');
    const in0 = isoPt(sx, sy, -0.28, hh - 0.08, 8);
    const in1 = isoPt(sx, sy, 0.28, hh - 0.08, 8);
    const in2 = isoPt(sx, sy, 0.22, hh - 0.08, wallH - 8);
    const in3 = isoPt(sx, sy, -0.22, hh - 0.08, wallH - 8);
    fillPoly(ctx, [in3, in2, in1, in0], '#0c0a09');
    strokePoly(ctx, [f3, f2, f1, f0], OUTLINE, 1);

    // Rolled canvas tie-back with 1px #f0e6d2 rim
    const rollL = isoPt(sx, sy, -0.42, hh - 0.04, wallH - 6);
    const rollR = isoPt(sx, sy, 0.42, hh - 0.04, wallH - 6);
    drawLine(ctx, rollL, rollR, '#ebe0c8', 3);
    drawLine(ctx, { x: rollL.x, y: rollL.y - 1 }, { x: rollR.x, y: rollR.y - 1 }, '#f0e6d2', 1);

    // Guy-ropes & wooden pegs
    for (const gx of [-hw - 0.28, hw + 0.28]) {
      const topR = isoPt(sx, sy, gx * 0.72, 0, wallH);
      const peg = isoPt(sx, sy, gx, 0.15, 0);
      drawLine(ctx, topR, peg, '#786246', 1);
      pxRect(ctx, peg.x - 1, peg.y - 3, 2, 4, pal.woodDark);
    }

    // Hanging camp lantern near entrance
    const lan = isoPt(sx, sy, 0.52, hh + 0.06, wallH - 6);
    const flicker = 0.75 + 0.25 * Math.sin(time * 6 + (obs.x || 0));
    pxRect(ctx, lan.x - 2, lan.y, 4, 6, OUTLINE);
    const prevA = ctx.globalAlpha;
    ctx.globalAlpha = prevA * flicker;
    pxRect(ctx, lan.x - 1, lan.y + 1, 2, 4, '#fbbf24');
    ctx.globalAlpha = prevA;
  }

  drawDamageCracksIso(ctx, sx, sy, -hw + 0.1, -hh + 0.1, hw - 0.1, hh - 0.1, wallH, dmgRatio);
}

function drawTreeCanopyLobe(ctx, cx, cy, rx, ry, colors, seed, flash) {
  const step = 3;
  const x0 = Math.floor((cx - rx) / step) * step;
  const x1 = Math.ceil((cx + rx) / step) * step;
  const y0 = Math.floor((cy - ry) / step) * step;
  const y1 = Math.ceil((cy + ry) / step) * step;

  for (let py = y0; py <= y1; py += step) {
    for (let px = x0; px <= x1; px += step) {
      const nx = (px - cx) / Math.max(1, rx);
      const ny = (py - cy) / Math.max(1, ry);
      const jitter = (hashDet(px, py, seed) - 0.5) * 0.28;
      if (nx * nx + ny * ny + jitter <= 1.0) {
        pxRect(ctx, px - 1, py - 1, step + 2, step + 2, OUTLINE);
      }
    }
  }

  for (let py = y0; py <= y1; py += step) {
    for (let px = x0; px <= x1; px += step) {
      const nx = (px - cx) / Math.max(1, rx);
      const ny = (py - cy) / Math.max(1, ry);
      const jitter = (hashDet(px, py, seed) - 0.5) * 0.28;
      if (nx * nx + ny * ny + jitter > 1.0) continue;

      const light = (-nx * 0.42 - ny * 0.58) * 0.5 + 0.5 + (hashDet(px >> 1, py >> 1, seed + 7) - 0.5) * 0.22;
      let col = flash ? '#94a3b8' : (colors.deep || colors.dark);
      if (light > 0.64) col = flash ? '#ffffff' : colors.hi;
      else if (light > 0.38) col = flash ? '#e2e8f0' : colors.mid;
      else if (light > 0.18 && ny <= 0.42) col = flash ? '#cbd5e1' : colors.dark;
      pxRect(ctx, px, py, step, step, col);
    }
  }
}

function drawBiomeTree(ctx, obs, sx, sy, time, pal, flash, dmgRatio, treeType) {
  const metrics = PROP_WORLD_METRICS[treeType] || PROP_WORLD_METRICS.meadow_tree;
  const hw = (obs.w ?? metrics.w) * 0.5;
  const hh = (obs.h ?? metrics.h) * 0.5;
  const totalH = Math.round((obs.heightM ?? metrics.heightM) * RENDER_PX_PER_METER);
  const seed = Math.round((obs.x || 0) * 31 + (obs.y || 0) * 17);

  // Remodeled Map 2 pixel-art meadow trees (oak + blossom variants)
  if (treeType === 'meadow_tree') {
    const variantHash = hashDet(Math.round((obs.x || 0) * 7), Math.round((obs.y || 0) * 11), 409);
    const spriteKey = variantHash < 0.62 ? 'oak_tree' : 'blossom_tree';
    const treeSpr = getMap2Sprite(spriteKey);
    if (treeSpr) {
      const flipX = hashDet(Math.round((obs.x || 0) * 13), Math.round((obs.y || 0) * 19), 733) > 0.5 ? -1 : 1;
      const sizeVar = 0.94 + hashDet(Math.round((obs.x || 0) * 17), Math.round((obs.y || 0) * 23), 911) * 0.20;
      const drawH = Math.round(totalH * 1.12 * sizeVar);
      const drawW = Math.round(drawH * treeSpr.aspect);
      const anchorY = Math.round(sy + 7);
      const breeze = Math.sin(time * 1.45 + seed * 0.2) * 0.015;

      // Wide dappled canopy shadow + tighter root contact AO
      ctx.fillStyle = 'rgba(7, 17, 9, 0.28)';
      ctx.beginPath();
      ctx.ellipse(Math.round(sx + 8), anchorY - 2, Math.round(drawW * 0.44), Math.round(drawW * 0.20), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(5, 11, 6, 0.48)';
      ctx.beginPath();
      ctx.ellipse(Math.round(sx), anchorY - 3, Math.round(drawW * 0.22), Math.round(drawW * 0.10), 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.translate(Math.round(sx), anchorY);
      ctx.rotate(breeze);
      ctx.scale(flipX, 1);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(
        flash ? treeSpr.flashCanvas : treeSpr.canvas,
        Math.round(-drawW * 0.5),
        -drawH,
        drawW,
        drawH
      );
      ctx.restore();
      return;
    }
  }

  // Remodeled Map 3 pixel-art ancient woodland thicket trees (ancient pine + weeping willow)
  if (treeType === 'thicket_tree') {
    const variantHash = hashDet(Math.round((obs.x || 0) * 7), Math.round((obs.y || 0) * 11), 619);
    const spriteKey = variantHash < 0.56 ? 'ancient_pine' : 'weeping_willow';
    const treeSpr = getMap3Sprite(spriteKey);
    if (treeSpr) {
      const flipX = hashDet(Math.round((obs.x || 0) * 13), Math.round((obs.y || 0) * 19), 827) > 0.5 ? -1 : 1;
      const sizeVar = 0.95 + hashDet(Math.round((obs.x || 0) * 17), Math.round((obs.y || 0) * 23), 971) * 0.21;
      const drawH = Math.round(totalH * 1.12 * sizeVar);
      const drawW = Math.round(drawH * treeSpr.aspect);
      const anchorY = Math.round(sy + 8);
      const breeze = Math.sin(time * 1.25 + seed * 0.22) * 0.013;

      // Deep woodland canopy shadow + tighter root contact AO
      ctx.fillStyle = 'rgba(4, 12, 7, 0.34)';
      ctx.beginPath();
      ctx.ellipse(Math.round(sx + 8), anchorY - 2, Math.round(drawW * 0.45), Math.round(drawW * 0.21), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(3, 8, 5, 0.52)';
      ctx.beginPath();
      ctx.ellipse(Math.round(sx), anchorY - 3, Math.round(drawW * 0.24), Math.round(drawW * 0.11), 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.translate(Math.round(sx), anchorY);
      ctx.rotate(breeze);
      ctx.scale(flipX, 1);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(
        flash ? treeSpr.flashCanvas : treeSpr.canvas,
        Math.round(-drawW * 0.5),
        -drawH,
        drawW,
        drawH
      );

      // Subtle warm amber glow pulsing on the ancient pine's sap hollow
      if (spriteKey === 'ancient_pine' && !flash) {
        const pulse = 0.65 + 0.35 * Math.sin(time * 3.1 + seed * 0.5);
        const hx = Math.round(drawW * 0.045);
        const hy = Math.round(-drawH * 0.34);
        const prevA = ctx.globalAlpha;
        ctx.globalAlpha = prevA * 0.20 * pulse;
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath();
        ctx.arc(hx, hy, Math.round(drawW * 0.055), 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = prevA;
      }
      ctx.restore();
      return;
    }
  }

  const trunkH = Math.round(totalH * 0.44);
  const tw = treeType === 'thicket_tree' ? 0.34 : 0.28;

  // Wide canopy cast shadow + tight root AO
  drawIsoShadow(ctx, sx, sy, -hw * 0.85, -hh * 0.85, hw * 0.85, hh * 0.85, totalH * 0.72);

  // Flared root buttress
  drawIsoBox(ctx, sx, sy, -tw * 1.45, -tw * 1.45, tw * 1.45, tw * 1.45, 0, 8, {
    top: treeType === 'twisted_tree' ? '#4a4438' : pal.woodMid,
    left: treeType === 'twisted_tree' ? '#363128' : pal.woodDark,
    right: '#241a12',
    rim: pal.woodHi,
  }, { flash });

  // Main gnarled trunk
  drawIsoBox(ctx, sx, sy, -tw, -tw, tw, tw, 8, trunkH, {
    top: treeType === 'twisted_tree' ? '#544d40' : pal.woodHi,
    left: treeType === 'twisted_tree' ? '#403b31' : pal.woodMid,
    right: treeType === 'twisted_tree' ? '#29251e' : pal.woodDark,
    rim: pal.woodRim || pal.woodHi,
  }, { flash });

  // 4-tone bark crevices on trunk
  if (!flash) {
    for (let bz = 11; bz < trunkH - 6; bz += 9) {
      const bPtL = isoPt(sx, sy, -tw * 0.35, tw, bz);
      const bPtR = isoPt(sx, sy, tw, -tw * 0.25, bz + 3);
      pxRect(ctx, bPtL.x, bPtL.y - 4, 1, 5, pal.woodDark);
      pxRect(ctx, bPtL.x - 1, bPtL.y - 3, 1, 3, pal.woodRim || pal.woodHi);
      pxRect(ctx, bPtR.x, bPtR.y - 4, 1, 5, OUTLINE);
    }
  }

  // Thicket tree glowing amber bee-hollow / sap fleck
  if (treeType === 'thicket_tree' && !flash) {
    const hollow = isoPt(sx, sy, tw, 0, Math.round(trunkH * 0.58));
    pxRect(ctx, hollow.x - 3, hollow.y - 4, 6, 8, OUTLINE);
    pxRect(ctx, hollow.x - 2, hollow.y - 3, 4, 6, '#b45309');
    pxRect(ctx, hollow.x - 1, hollow.y - 2, 2, 3, '#fbbf24');
  }

  const crownBase = isoPt(sx, sy, 0, 0, trunkH);
  const cr = Math.max(26, Math.round((hw + hh) * 20));

  if (treeType === 'twisted_tree') {
    // Crooked bare branches + sparse mire moss & blight spores
    const bL = { x: crownBase.x - Math.round(cr * 0.85), y: crownBase.y - Math.round(cr * 0.55) };
    const bR = { x: crownBase.x + Math.round(cr * 0.88), y: crownBase.y - Math.round(cr * 0.48) };
    const bT = { x: crownBase.x - 4, y: crownBase.y - Math.round(cr * 1.05) };
    const branchCol = flash ? '#e2e8f0' : '#4a4438';
    drawLine(ctx, crownBase, bL, OUTLINE, 6);
    drawLine(ctx, crownBase, bL, branchCol, 4);
    drawLine(ctx, crownBase, bR, OUTLINE, 6);
    drawLine(ctx, crownBase, bR, branchCol, 4);
    drawLine(ctx, crownBase, bT, OUTLINE, 5);
    drawLine(ctx, crownBase, bT, branchCol, 3);

    const mireCols = { hi: '#6c873a', mid: '#4a5e26', dark: '#2d3b17' };
    drawTreeCanopyLobe(ctx, bL.x, bL.y + 4, Math.round(cr * 0.45), Math.round(cr * 0.34), mireCols, seed + 1, flash);
    drawTreeCanopyLobe(ctx, bR.x, bR.y + 4, Math.round(cr * 0.42), Math.round(cr * 0.32), mireCols, seed + 2, flash);
    drawTreeCanopyLobe(ctx, bT.x, bT.y + 8, Math.round(cr * 0.52), Math.round(cr * 0.38), mireCols, seed + 3, flash);

    if (!flash) {
      const pulse = 0.65 + 0.35 * Math.sin(time * 3 + seed);
      const prevA = ctx.globalAlpha;
      ctx.globalAlpha = prevA * pulse;
      pxRect(ctx, bL.x - 4, bL.y + 10, 3, 3, '#a855f7');
      pxRect(ctx, bR.x + 2, bR.y + 8, 3, 3, '#a855f7');
      ctx.globalAlpha = prevA;
    }
  } else {
    const canopyCols = treeType === 'meadow_tree'
      ? { hi: '#789e47', mid: '#56782e', dark: '#354f1a', deep: '#233810' }
      : { hi: '#4e7337', mid: '#345223', dark: '#1e3313', deep: '#14240d' };

    drawTreeCanopyLobe(ctx, crownBase.x - Math.round(cr * 0.48), crownBase.y - Math.round(cr * 0.22), Math.round(cr * 0.68), Math.round(cr * 0.54), canopyCols, seed + 1, flash);
    drawTreeCanopyLobe(ctx, crownBase.x + Math.round(cr * 0.48), crownBase.y - Math.round(cr * 0.18), Math.round(cr * 0.66), Math.round(cr * 0.52), canopyCols, seed + 2, flash);
    drawTreeCanopyLobe(ctx, crownBase.x, crownBase.y - Math.round(cr * 0.65), Math.round(cr * 0.82), Math.round(cr * 0.66), canopyCols, seed + 3, flash);

    // Sunlit 2-3px clustered meadow blossoms with #1b141a pixel backing
    if (treeType === 'meadow_tree' && !flash) {
      const blossomSpots = [
        [crownBase.x - Math.round(cr * 0.36), crownBase.y - Math.round(cr * 0.42), '#fbbf24'],
        [crownBase.x + Math.round(cr * 0.18), crownBase.y - Math.round(cr * 0.72), '#f8fafc'],
        [crownBase.x + Math.round(cr * 0.38), crownBase.y - Math.round(cr * 0.26), '#f472b6'],
        [crownBase.x - Math.round(cr * 0.10), crownBase.y - Math.round(cr * 0.88), '#fbbf24'],
      ];
      for (const [bx, by, bCol] of blossomSpots) {
        pxRect(ctx, bx - 1, by - 1, 5, 5, '#1b141a');
        pxRect(ctx, bx, by, 3, 3, bCol);
        pxRect(ctx, bx + 2, by + 2, 2, 2, bCol);
      }
    }
  }

  drawDamageCracksIso(ctx, sx, sy, -tw, -tw, tw, tw, trunkH, dmgRatio);
}

function drawBiomeArch(ctx, obs, sx, sy, time, pal, flash, dmgRatio, layer, archType) {
  const metrics = PROP_WORLD_METRICS[archType] || PROP_WORLD_METRICS.ruin_arch;
  const isEW = obs.variant === 'ew';
  const span = isEW ? (obs.h ?? metrics.h) * 0.5 : (obs.w ?? metrics.w) * 0.5;
  const pierOffset = Math.max(0.95, span - 0.48);
  const pw = 0.48;
  const ph = 0.48;
  const totalH = Math.round((obs.heightM ?? metrics.heightM) * RENDER_PX_PER_METER);
  const lintelZ0 = Math.round((obs.archClearanceM ?? metrics.archClearanceM ?? 3.1) * RENDER_PX_PER_METER);
  const lintelZ1 = Math.max(lintelZ0 + 22, Math.round(totalH * 0.88));

  const rearX = isEW ? 0 : -pierOffset;
  const rearY = isEW ? -pierOffset : 0;
  const frontX = isEW ? 0 : pierOffset;
  const frontY = isEW ? pierOffset : 0;

  const boxCols = {
    top: pal.stoneHi,
    left: pal.stoneMid,
    right: pal.stoneDark,
    rim: pal.stoneRim || pal.stoneHi,
    mortar: pal.stoneDeep,
  };

  const drawPier = (cx, cy) => {
    drawIsoBox(ctx, sx, sy, cx - pw - 0.08, cy - ph - 0.08, cx + pw + 0.08, cy + ph + 0.08, 0, 12, {
      top: pal.stoneMid,
      left: pal.stoneDark,
      right: pal.stoneDeep,
      rim: pal.stoneHi,
    }, { flash });
    drawIsoBox(ctx, sx, sy, cx - pw, cy - ph, cx + pw, cy + ph, 12, totalH, boxCols, {
      flash,
      mortar: true,
      mortarStep: 12,
    });
    if (!flash) {
      if (archType === 'ruin_arch') {
        const mossPt = isoPt(sx, sy, cx, cy + ph, Math.round(totalH * 0.45));
        pxRect(ctx, mossPt.x - 5, mossPt.y - 3, 10, 5, pal.mossHi);
      } else if (archType === 'cavern_arch') {
        const crys = isoPt(sx, sy, cx + pw, cy, Math.round(totalH * 0.52));
        const pulse = 0.70 + 0.30 * Math.sin(time * 3.1 + cx * 2.1);
        pxRect(ctx, crys.x - 3, crys.y - 6, 6, 12, OUTLINE);
        pxRect(ctx, crys.x - 2, crys.y - 5, 4, 10, '#0284c7');
        const prevA = ctx.globalAlpha;
        ctx.globalAlpha = prevA * pulse;
        pxRect(ctx, crys.x - 1, crys.y - 4, 2, 7, '#7dd3fc');
        ctx.globalAlpha = prevA;
      } else if (archType === 'obsidian_arch') {
        const rune = isoPt(sx, sy, cx, cy + ph, Math.round(totalH * 0.5));
        const pulse = 0.7 + 0.3 * Math.sin(time * 4 + cx);
        const prevA = ctx.globalAlpha;
        ctx.globalAlpha = prevA * pulse;
        pxRect(ctx, rune.x - 2, rune.y - 6, 4, 12, '#f97316');
        ctx.globalAlpha = prevA;
      }
    }
  };

  if (layer === 'base' || layer === 'full') {
    drawIsoShadow(ctx, sx, sy, rearX - pw, rearY - ph, rearX + pw, rearY + ph, totalH);
    drawIsoShadow(ctx, sx, sy, frontX - pw, frontY - ph, frontX + pw, frontY + ph, totalH);

    // Threshold sill across passage
    const sx0 = isEW ? -0.34 : -pierOffset + pw;
    const sx1 = isEW ? 0.34 : pierOffset - pw;
    const sy0 = isEW ? -pierOffset + ph : -0.34;
    const sy1 = isEW ? pierOffset - ph : 0.34;
    drawIsoBox(ctx, sx, sy, sx0, sy0, sx1, sy1, 0, 3, {
      top: archType === 'obsidian_arch' ? '#451a1a' : pal.stoneMid,
      left: pal.stoneDark,
      right: pal.stoneDeep,
      rim: archType === 'obsidian_arch' ? '#ea580c' : pal.stoneHi,
    }, { flash });

    drawPier(rearX, rearY);
  }

  if (layer === 'overhead' || layer === 'full') {
    const lx0 = isEW ? -0.4 : -pierOffset + 0.08;
    const lx1 = isEW ? 0.4 : pierOffset - 0.08;
    const ly0 = isEW ? -pierOffset + 0.08 : -0.4;
    const ly1 = isEW ? pierOffset - 0.08 : 0.4;
    const innerHalf = Math.max(0.6, pierOffset - pw - 0.08);

    // Lintel span
    drawIsoBox(ctx, sx, sy, lx0, ly0, lx1, ly1, lintelZ0, lintelZ1, boxCols, {
      flash,
      mortar: true,
      mortarStep: 11,
    });

    // Biome-specific underside teeth / spandrels / runes
    if (!flash) {
      if (archType === 'cavern_arch') {
        const pulse = 0.70 + 0.30 * Math.sin(time * 3.2 + (obs.x || 0));
        for (const t of [-innerHalf * 0.65, -innerHalf * 0.25, innerHalf * 0.25, innerHalf * 0.65]) {
          const st = isoPt(sx, sy, isEW ? 0.28 : t, isEW ? t : 0.28, lintelZ0);
          pxRect(ctx, st.x - 3, st.y, 6, 12, OUTLINE);
          pxRect(ctx, st.x - 2, st.y, 4, 10, pal.stoneMid);
          pxRect(ctx, st.x - 1, st.y + 7, 2, 6, '#38bdf8');
          const prevA = ctx.globalAlpha;
          ctx.globalAlpha = prevA * 0.85 * pulse;
          pxRect(ctx, st.x - 1, st.y + 9, 2, 3, '#e0f2fe');
          ctx.globalAlpha = prevA;
        }
      } else if (archType === 'obsidian_arch') {
        const key = isoPt(sx, sy, isEW ? 0.4 : 0, isEW ? 0 : 0.4, Math.round((lintelZ0 + lintelZ1) * 0.5));
        const pulse = 0.72 + 0.28 * Math.sin(time * 4.5);
        const prevA = ctx.globalAlpha;
        ctx.globalAlpha = prevA * pulse;
        pxRect(ctx, key.x - 5, key.y - 7, 10, 14, OUTLINE);
        pxRect(ctx, key.x - 4, key.y - 6, 8, 12, '#ea580c');
        pxRect(ctx, key.x - 2, key.y - 3, 4, 6, '#fde047');
        ctx.globalAlpha = prevA;
      } else {
        // Ruin arch glowing arcane cyan-indigo keystone & draping moss vines
        const key = isoPt(sx, sy, isEW ? 0.4 : 0, isEW ? 0 : 0.4, lintelZ0 + 6);
        const pulse = 0.72 + 0.28 * Math.sin(time * 3.4 + (obs.x || 0));
        pxRect(ctx, key.x - 5, key.y - 5, 10, 12, OUTLINE);
        pxRect(ctx, key.x - 4, key.y - 4, 8, 10, '#334155');
        const prevA = ctx.globalAlpha;
        ctx.globalAlpha = prevA * pulse;
        pxRect(ctx, key.x - 2, key.y - 2, 4, 6, '#38bdf8');
        pxRect(ctx, key.x - 1, key.y - 1, 2, 4, '#e0f2fe');
        ctx.globalAlpha = prevA;
        pxRect(ctx, key.x + 12, key.y + 1, 4, 11, pal.mossHi);
        pxRect(ctx, key.x - 16, key.y + 2, 3, 8, pal.mossHi);
      }
    }

    // Spiked/crenelated top crown
    for (const mo of [-innerHalf * 0.55, 0, innerHalf * 0.55]) {
      const mx0 = isEW ? -0.22 : mo - 0.18;
      const mx1 = isEW ? 0.22 : mo + 0.18;
      const my0 = isEW ? mo - 0.18 : -0.22;
      const my1 = isEW ? mo + 0.18 : 0.22;
      drawIsoBox(ctx, sx, sy, mx0, my0, mx1, my1, lintelZ1, totalH + 6, boxCols, { flash });
    }

    drawPier(frontX, frontY);
    drawDamageCracksIso(ctx, sx, sy, lx0, ly0, lx1, ly1, lintelZ1, dmgRatio);
  }
}

function drawBiomePillar(ctx, obs, sx, sy, time, pal, flash, dmgRatio, pillarType) {
  const metrics = PROP_WORLD_METRICS[pillarType] || PROP_WORLD_METRICS.cracked_pillar;
  const hw = (obs.w ?? metrics.w) * 0.5;
  const hh = (obs.h ?? metrics.h) * 0.5;
  const totalH = Math.round((obs.heightM ?? metrics.heightM) * RENDER_PX_PER_METER);

  // Remodeled Map 4 fluted cracked temple column sprite
  if (pillarType === 'cracked_pillar') {
    const pilSpr = getMap4Sprite('cracked_pillar');
    if (pilSpr) {
      const flipX = hashDet(Math.round((obs.x || 0) * 11), Math.round((obs.y || 0) * 17), 541) > 0.5 ? -1 : 1;
      const sizeVar = 0.94 + hashDet(Math.round((obs.x || 0) * 13), Math.round((obs.y || 0) * 7), 557) * 0.16;
      const drawH = Math.round(totalH * 1.12 * sizeVar);
      const drawW = Math.round(drawH * pilSpr.aspect);
      const anchorY = Math.round(sy + 14);

      ctx.fillStyle = 'rgba(7, 9, 16, 0.34)';
      ctx.beginPath();
      ctx.ellipse(Math.round(sx + 6), anchorY - 4, Math.round(drawW * 0.48), Math.round(drawW * 0.24), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(4, 6, 12, 0.52)';
      ctx.beginPath();
      ctx.ellipse(Math.round(sx), anchorY - 5, Math.round(drawW * 0.38), Math.round(drawW * 0.19), 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.translate(Math.round(sx), anchorY);
      ctx.scale(flipX, 1);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(
        flash ? pilSpr.flashCanvas : pilSpr.canvas,
        Math.round(-drawW * 0.5),
        -drawH,
        drawW,
        drawH
      );
      ctx.restore();
      return;
    }
  }

  // Remodeled Map 5 iron-banded basalt ash pillar with crystal shards
  if (pillarType === 'ash_pillar') {
    const ashSpr = getMap5Sprite('ash_pillar');
    if (ashSpr) {
      const flipX = hashDet(Math.round((obs.x || 0) * 11), Math.round((obs.y || 0) * 17), 733) > 0.5 ? -1 : 1;
      const sizeVar = 0.94 + hashDet(Math.round((obs.x || 0) * 13), Math.round((obs.y || 0) * 7), 751) * 0.16;
      const drawH = Math.round(totalH * 1.14 * sizeVar);
      const drawW = Math.round(drawH * ashSpr.aspect);
      const anchorY = Math.round(sy + 14);

      ctx.fillStyle = 'rgba(5, 7, 14, 0.38)';
      ctx.beginPath();
      ctx.ellipse(Math.round(sx + 6), anchorY - 4, Math.round(drawW * 0.48), Math.round(drawW * 0.24), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(3, 4, 10, 0.56)';
      ctx.beginPath();
      ctx.ellipse(Math.round(sx), anchorY - 5, Math.round(drawW * 0.38), Math.round(drawW * 0.19), 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.translate(Math.round(sx), anchorY);
      ctx.scale(flipX, 1);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(
        flash ? ashSpr.flashCanvas : ashSpr.canvas,
        Math.round(-drawW * 0.5),
        -drawH,
        drawW,
        drawH
      );
      ctx.restore();

      if (!flash) {
        const pulse = 0.55 + 0.45 * Math.sin(time * 3.0 + (obs.x || 0) * 0.8);
        const cx = Math.round(sx + flipX * drawW * 0.12);
        const cy = Math.round(anchorY - drawH * 0.46);
        const prevA = ctx.globalAlpha;
        ctx.globalAlpha = prevA * 0.17 * pulse;
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.ellipse(cx, cy, Math.round(drawW * 0.16), Math.round(drawH * 0.16), 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = prevA;
      }
      return;
    }
  }

  const plinthH = Math.round(totalH * 0.16);
  const shaftTop = Math.round(totalH * 0.84);

  drawIsoShadow(ctx, sx, sy, -hw, -hh, hw, hh, totalH);

  drawIsoBox(ctx, sx, sy, -hw, -hh, hw, hh, 0, plinthH, {
    top: pal.stoneMid,
    left: pal.stoneDark,
    right: pal.stoneDeep,
    rim: pal.stoneHi,
  }, { flash });

  const sw = hw * 0.68;
  const sh = hh * 0.68;
  drawIsoBox(ctx, sx, sy, -sw, -sh, sw, sh, plinthH, shaftTop, {
    top: pal.stoneHi,
    left: pal.stoneMid,
    right: pal.stoneDark,
    rim: pal.stoneRim || pal.stoneHi,
    mortar: pal.stoneDeep,
  }, { flash, mortar: true, mortarStep: 12 });

  // Capital / broken crown
  drawIsoBox(ctx, sx, sy, -hw * 0.88, -hh * 0.88, hw * 0.88, hh * 0.88, shaftTop, totalH, {
    top: pal.stoneHi,
    left: pal.stoneMid,
    right: pal.stoneDark,
    rim: pal.stoneRim || pal.stoneHi,
  }, { flash });

  if (!flash) {
    if (pillarType === 'cracked_pillar') {
      const c0 = isoPt(sx, sy, -sw * 0.4, sh, Math.round(totalH * 0.72));
      const c1 = isoPt(sx, sy, sw * 0.3, sh, Math.round(totalH * 0.38));
      drawLine(ctx, c0, c1, OUTLINE, 2);
      pxRect(ctx, c0.x - 4, c0.y + 8, 7, 4, pal.mossHi);
    } else if (pillarType === 'ash_pillar') {
      const crystal = isoPt(sx, sy, sw, 0, Math.round(totalH * 0.55));
      pxRect(ctx, crystal.x - 2, crystal.y - 6, 4, 12, '#38bdf8');
      pxRect(ctx, crystal.x - 1, crystal.y - 4, 2, 8, '#bae6fd');
    } else if (pillarType === 'infernal_pillar') {
      const rune = isoPt(sx, sy, 0, sh, Math.round(totalH * 0.54));
      const pulse = 0.72 + 0.28 * Math.sin(time * 4.2 + (obs.x || 0));
      const prevA = ctx.globalAlpha;
      ctx.globalAlpha = prevA * pulse;
      pxRect(ctx, rune.x - 3, rune.y - 9, 6, 18, OUTLINE);
      pxRect(ctx, rune.x - 2, rune.y - 8, 4, 16, '#ea580c');
      pxRect(ctx, rune.x - 1, rune.y - 5, 2, 10, '#fde047');
      ctx.globalAlpha = prevA;
    }
  }

  drawDamageCracksIso(ctx, sx, sy, -sw, -sh, sw, sh, shaftTop, dmgRatio);
}

function drawSunkenObelisk(ctx, obs, sx, sy, time, pal, flash, dmgRatio) {
  const metrics = PROP_WORLD_METRICS.sunken_obelisk;
  const hw = (obs.w ?? metrics.w) * 0.5;
  const hh = (obs.h ?? metrics.h) * 0.5;
  const totalH = Math.round((obs.heightM ?? metrics.heightM) * RENDER_PX_PER_METER);

  const obSpr = getMap4Sprite('sunken_obelisk');
  if (obSpr) {
    const sizeVar = 0.96 + hashDet(Math.round((obs.x || 0) * 9), Math.round((obs.y || 0) * 13), 683) * 0.14;
    const drawH = Math.round(totalH * 1.12 * sizeVar);
    const drawW = Math.round(drawH * obSpr.aspect);
    const anchorY = Math.round(sy + 16);

    ctx.fillStyle = 'rgba(7, 9, 18, 0.36)';
    ctx.beginPath();
    ctx.ellipse(Math.round(sx + 8), anchorY - 5, Math.round(drawW * 0.50), Math.round(drawW * 0.25), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(4, 6, 14, 0.54)';
    ctx.beginPath();
    ctx.ellipse(Math.round(sx), anchorY - 6, Math.round(drawW * 0.40), Math.round(drawW * 0.20), 0, 0, Math.PI * 2);
    ctx.fill();

    const prevSmooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(
      flash ? obSpr.flashCanvas : obSpr.canvas,
      Math.round(sx - drawW * 0.5),
      Math.round(anchorY - drawH),
      drawW,
      drawH
    );
    ctx.imageSmoothingEnabled = prevSmooth;

    // Subtle pulsing arcane cyan glow along the carved vertical runes
    if (!flash) {
      const pulse = 0.55 + 0.45 * Math.sin(time * 2.9 + (obs.x || 0) * 0.7);
      const rx = Math.round(sx - drawW * 0.08);
      const ry = Math.round(anchorY - drawH * 0.56);
      const prevA = ctx.globalAlpha;
      ctx.globalAlpha = prevA * 0.18 * pulse;
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.ellipse(rx, ry, Math.round(drawW * 0.13), Math.round(drawH * 0.24), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = prevA;
    }
    return;
  }

  const plinthH = Math.round(totalH * 0.16);
  const midZ = Math.round(totalH * 0.58);
  const shaftTop = Math.round(totalH * 0.86);

  drawIsoShadow(ctx, sx, sy, -hw - 0.08, -hh - 0.08, hw + 0.08, hh + 0.08, totalH);

  drawIsoBox(ctx, sx, sy, -hw, -hh, hw, hh, 0, plinthH, {
    top: pal.stoneMid,
    left: pal.stoneDark,
    right: pal.stoneDeep,
    rim: pal.stoneHi,
  }, { flash });

  drawIsoBox(ctx, sx, sy, -hw * 0.65, -hh * 0.65, hw * 0.65, hh * 0.65, plinthH, midZ, {
    top: pal.stoneHi,
    left: pal.stoneMid,
    right: pal.stoneDark,
    rim: pal.stoneRim,
    mortar: pal.stoneDeep,
  }, { flash, mortar: true, mortarStep: 12 });

  drawIsoBox(ctx, sx, sy, -hw * 0.48, -hh * 0.48, hw * 0.48, hh * 0.48, midZ, shaftTop, {
    top: pal.stoneHi,
    left: pal.stoneMid,
    right: pal.stoneDark,
    rim: pal.stoneRim,
  }, { flash });

  // Pyramidion apex
  const apex = isoPt(sx, sy, 0, 0, totalH);
  const nw = isoPt(sx, sy, -hw * 0.48, -hh * 0.48, shaftTop);
  const ne = isoPt(sx, sy, hw * 0.48, -hh * 0.48, shaftTop);
  const se = isoPt(sx, sy, hw * 0.48, hh * 0.48, shaftTop);
  const sw = isoPt(sx, sy, -hw * 0.48, hh * 0.48, shaftTop);
  fillPoly(ctx, [sw, se, apex], flash ? '#f1f5f9' : pal.stoneHi);
  fillPoly(ctx, [se, ne, apex], flash ? '#e2e8f0' : pal.stoneMid);
  fillPoly(ctx, [nw, ne, apex], flash ? '#ffffff' : pal.stoneRim);
  strokePoly(ctx, [sw, se, ne, apex], OUTLINE, 1);

  if (!flash) {
    const rune = isoPt(sx, sy, 0, hh * 0.48, Math.round((midZ + shaftTop) * 0.5));
    const pulse = 0.68 + 0.32 * Math.sin(time * 3.0 + (obs.x || 0));
    const prevA = ctx.globalAlpha;
    ctx.globalAlpha = prevA * pulse;
    pxRect(ctx, rune.x - 3, rune.y - 10, 6, 20, OUTLINE);
    pxRect(ctx, rune.x - 2, rune.y - 9, 4, 18, '#9333ea');
    pxRect(ctx, rune.x - 1, rune.y - 5, 2, 10, '#e879f9');
    ctx.globalAlpha = prevA;
  }

  drawDamageCracksIso(ctx, sx, sy, -hw * 0.5, -hh * 0.5, hw * 0.5, hh * 0.5, shaftTop, dmgRatio);
}

function drawJaggedCrag(ctx, obs, sx, sy, time, pal, flash, dmgRatio) {
  const metrics = PROP_WORLD_METRICS.jagged_crag;
  const hw = (obs.w ?? metrics.w) * 0.5;
  const hh = (obs.h ?? metrics.h) * 0.5;
  const totalH = Math.round((obs.heightM ?? metrics.heightM) * RENDER_PX_PER_METER);

  // Remodeled Map 5 towering jagged basalt stalagmite crag with cyan quartz crystals
  const cragSpr = getMap5Sprite('jagged_crag');
  if (cragSpr) {
    const flipX = hashDet(Math.round((obs.x || 0) * 11), Math.round((obs.y || 0) * 17), 809) > 0.5 ? -1 : 1;
    const sizeVar = 0.94 + hashDet(Math.round((obs.x || 0) * 9), Math.round((obs.y || 0) * 13), 827) * 0.20;
    const drawH = Math.round(totalH * 1.18 * sizeVar);
    const drawW = Math.round(drawH * cragSpr.aspect);
    const anchorY = Math.round(sy + 16);

    ctx.fillStyle = 'rgba(5, 7, 14, 0.40)';
    ctx.beginPath();
    ctx.ellipse(Math.round(sx + 8), anchorY - 5, Math.round(drawW * 0.48), Math.round(drawW * 0.23), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(3, 4, 10, 0.58)';
    ctx.beginPath();
    ctx.ellipse(Math.round(sx), anchorY - 6, Math.round(drawW * 0.38), Math.round(drawW * 0.18), 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(Math.round(sx), anchorY);
    ctx.scale(flipX, 1);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(
      flash ? cragSpr.flashCanvas : cragSpr.canvas,
      Math.round(-drawW * 0.5),
      -drawH,
      drawW,
      drawH
    );
    ctx.restore();

    // Subtle pulsing icy-cyan shimmer over the crystal clusters
    if (!flash) {
      const pulse = 0.55 + 0.45 * Math.sin(time * 2.8 + (obs.x || 0) * 0.7 + (obs.y || 0) * 0.4);
      const gx = Math.round(sx + flipX * drawW * 0.08);
      const gy = Math.round(anchorY - drawH * 0.42);
      const prevA = ctx.globalAlpha;
      ctx.globalAlpha = prevA * 0.18 * pulse;
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.ellipse(gx, gy, Math.round(drawW * 0.22), Math.round(drawH * 0.18), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = prevA;
    }
    return;
  }

  drawIsoShadow(ctx, sx, sy, -hw, -hh, hw, hh, totalH);

  // Base rock shelf
  drawIsoBox(ctx, sx, sy, -hw, -hh, hw, hh, 0, Math.round(totalH * 0.34), {
    top: pal.stoneMid,
    left: pal.stoneDark,
    right: pal.stoneDeep,
    rim: pal.stoneHi,
  }, { flash });

  // Main jagged spire
  const apex = isoPt(sx, sy, -0.1, -0.1, totalH);
  const baseW = isoPt(sx, sy, -hw * 0.65, hh * 0.65, Math.round(totalH * 0.32));
  const baseS = isoPt(sx, sy, hw * 0.55, hh * 0.72, Math.round(totalH * 0.32));
  const baseE = isoPt(sx, sy, hw * 0.68, -hh * 0.55, Math.round(totalH * 0.32));
  fillPoly(ctx, [baseW, baseS, apex], flash ? '#f1f5f9' : pal.stoneHi);
  fillPoly(ctx, [baseS, baseE, apex], flash ? '#e2e8f0' : pal.stoneDark);
  strokePoly(ctx, [baseW, baseS, baseE, apex], OUTLINE, 1);

  // Secondary flanking shard
  const shardApex = isoPt(sx, sy, hw * 0.45, hh * 0.35, Math.round(totalH * 0.68));
  const s0 = isoPt(sx, sy, 0.05, hh * 0.75, Math.round(totalH * 0.25));
  const s1 = isoPt(sx, sy, hw * 0.85, hh * 0.25, Math.round(totalH * 0.25));
  fillPoly(ctx, [s0, s1, shardApex], flash ? '#ffffff' : pal.stoneMid);
  strokePoly(ctx, [s0, s1, shardApex], OUTLINE, 1);

  if (!flash) {
    const vein = isoPt(sx, sy, 0.15, hh * 0.45, Math.round(totalH * 0.5));
    const pulse = 0.7 + 0.3 * Math.sin(time * 3.8 + (obs.x || 0));
    const prevA = ctx.globalAlpha;
    ctx.globalAlpha = prevA * pulse;
    pxRect(ctx, vein.x - 2, vein.y - 6, 3, 12, '#38bdf8');
    ctx.globalAlpha = prevA;
  }

  drawDamageCracksIso(ctx, sx, sy, -hw * 0.8, -hh * 0.8, hw * 0.8, hh * 0.8, Math.round(totalH * 0.34), dmgRatio);
}

function drawHellAltar(ctx, obs, sx, sy, time, pal, flash, dmgRatio) {
  const metrics = PROP_WORLD_METRICS.hell_altar;
  const hw = (obs.w ?? metrics.w) * 0.5;
  const hh = (obs.h ?? metrics.h) * 0.5;
  const totalH = Math.round((obs.heightM ?? metrics.heightM) * RENDER_PX_PER_METER);
  const daisH = Math.round(totalH * 0.28);
  const altarH = Math.round(totalH * 0.64);

  drawIsoShadow(ctx, sx, sy, -hw - 0.1, -hh - 0.1, hw + 0.1, hh + 0.1, totalH);

  // Stepped basalt dais
  drawIsoBox(ctx, sx, sy, -hw, -hh, hw, hh, 0, daisH, {
    top: pal.stoneMid,
    left: pal.stoneDark,
    right: pal.stoneDeep,
    rim: pal.stoneHi,
    mortar: pal.stoneDeep,
  }, { flash, mortar: true, mortarStep: 10 });

  // Central altar block
  drawIsoBox(ctx, sx, sy, -hw * 0.66, -hh * 0.66, hw * 0.66, hh * 0.66, daisH, altarH, {
    top: '#2e1517',
    left: pal.stoneMid,
    right: pal.stoneDark,
    rim: '#ea580c',
    mortar: pal.stoneDeep,
  }, { flash, mortar: true, mortarStep: 10 });

  // Four corner iron horns
  for (const [cx, cy] of [[-hw * 0.72, -hh * 0.72], [hw * 0.72, -hh * 0.72], [-hw * 0.72, hh * 0.72], [hw * 0.72, hh * 0.72]]) {
    drawIsoBox(ctx, sx, sy, cx - 0.16, cy - 0.16, cx + 0.16, cy + 0.16, daisH, totalH, {
      top: pal.slateTrim,
      left: pal.stoneDark,
      right: pal.stoneDeep,
      rim: '#f97316',
    }, { flash });
  }

  // Glowing magma basin & flickering flame on top
  if (!flash) {
    const topCenter = isoPt(sx, sy, 0, 0, altarH);
    const pulse = 0.75 + 0.25 * Math.sin(time * 5.2);
    const prevA = ctx.globalAlpha;
    ctx.globalAlpha = prevA * pulse;
    pxRect(ctx, topCenter.x - 10, topCenter.y - 4, 20, 8, '#991b1b');
    pxRect(ctx, topCenter.x - 7, topCenter.y - 3, 14, 5, '#ea580c');
    pxRect(ctx, topCenter.x - 4, topCenter.y - 9, 8, 8, '#fbbf24');
    pxRect(ctx, topCenter.x - 2, topCenter.y - 12, 4, 6, '#fef08a');
    ctx.globalAlpha = prevA;
  }

  drawDamageCracksIso(ctx, sx, sy, -hw * 0.66, -hh * 0.66, hw * 0.66, hh * 0.66, altarH, dmgRatio);
}

// --- Forward Base Fortification Structures ---

function drawPalisadeWall(ctx, obs, sx, sy, pal, flash, dmgRatio, options) {
  const metrics = PROP_WORLD_METRICS.palisade_wall;
  const hw = (obs.w ?? metrics.w) * 0.5;
  const hh = (obs.h ?? metrics.h) * 0.5;
  const conn = options.connections?.get(obs.id) || {
    n: false,
    s: false,
    e: false,
    w: false,
    isCorner: false,
  };
  const ext = 0.2;
  const x0 = -hw - (conn.w ? ext : 0);
  const x1 = hw + (conn.e ? ext : 0);
  const y0 = -hh - (conn.n ? ext : 0);
  const y1 = hh + (conn.s ? ext : 0);
  const wallH = Math.round((obs.heightM ?? metrics.heightM) * RENDER_PX_PER_METER);
  const isNS = (y1 - y0) > (x1 - x0);
  const mood = String(obs.mood || 'meadow');

  drawIsoShadow(ctx, sx, sy, x0, y0, x1, y1, wallH);

  // Compact earth/stone footing berm
  drawIsoBox(ctx, sx, sy, x0 - 0.05, y0 - 0.05, x1 + 0.05, y1 + 0.05, 0, Math.max(5, Math.round(wallH * 0.09)), {
    top: pal.stoneMid,
    left: pal.stoneDark,
    right: pal.stoneDeep,
    rim: pal.stoneHi,
  }, { flash });

  // Vertical sharpened timber logs packed cleanly along the run
  const logCount = 6;
  for (let i = 0; i < logCount; i++) {
    const t0 = i / logCount;
    const t1 = (i + 1) / logCount;
    const jitter = ((hashDet(obs.x || 0, obs.y || 0, i * 19 + 3) - 0.5) * 8) | 0;
    const lh = wallH + jitter;
    const lx0 = isNS ? x0 + 0.08 : x0 + (x1 - x0) * t0 + 0.02;
    const lx1 = isNS ? x1 - 0.08 : x0 + (x1 - x0) * t1 - 0.02;
    const ly0 = isNS ? y0 + (y1 - y0) * t0 + 0.02 : y0 + 0.08;
    const ly1 = isNS ? y0 + (y1 - y0) * t1 - 0.02 : y1 - 0.08;

    drawIsoBox(ctx, sx, sy, lx0, ly0, lx1, ly1, 4, lh - 10, {
      top: pal.woodRim,
      left: i % 2 === 0 ? pal.woodHi : pal.woodMid,
      right: pal.woodDark,
      rim: pal.woodRim,
    }, { flash });

    // Sharpened beveled stake tip
    if (!flash) {
      const cxLog = (lx0 + lx1) * 0.5;
      const cyLog = (ly0 + ly1) * 0.5;
      const tip = isoPt(sx, sy, cxLog, cyLog, lh + 4);
      const sw = isoPt(sx, sy, lx0, ly1, lh - 10);
      const se = isoPt(sx, sy, lx1, ly1, lh - 10);
      const ne = isoPt(sx, sy, lx1, ly0, lh - 10);
      const nw = isoPt(sx, sy, lx0, ly0, lh - 10);
      fillPoly(ctx, [sw, se, tip], pal.woodRim);
      fillPoly(ctx, [se, ne, tip], pal.woodHi);
      fillPoly(ctx, [nw, sw, tip], pal.woodMid);
      strokePoly(ctx, [sw, se, ne, tip], OUTLINE, 1);
    }
  }

  // Heavy horizontal cross-beams & iron/rope lashings
  const railLevels = [Math.round(wallH * 0.34), Math.round(wallH * 0.68)];
  for (const rz of railLevels) {
    drawIsoBox(ctx, sx, sy, x0 - 0.02, y0 - 0.02, x1 + 0.02, y1 + 0.02, rz, rz + 7, {
      top: pal.woodHi,
      left: pal.woodMid,
      right: pal.woodDark,
      rim: pal.woodRim,
    }, { flash });
  }

  // Corner fortified sentry post
  if (conn.isCorner) {
    const postH = wallH + 14;
    drawIsoBox(ctx, sx, sy, -0.34, -0.34, 0.34, 0.34, 0, postH, {
      top: pal.woodRim,
      left: pal.woodHi,
      right: pal.woodDark,
      rim: pal.brassHi,
    }, { flash });
    if (!flash && mood === 'mire') {
      const topPt = isoPt(sx, sy, 0, 0, postH + 4);
      pxRect(ctx, topPt.x - 3, topPt.y - 3, 6, 6, '#84cc16');
      pxRect(ctx, topPt.x - 1, topPt.y - 1, 2, 2, '#ecfccb');
    }
  } else if (!flash && (mood === 'wilds' || mood === 'mire')) {
    // Mossy tufts / ward talisman strips on timber palisade
    const mPt = isoPt(sx, sy, (x0 + x1) * 0.5, y1, Math.round(wallH * 0.45));
    pxRect(ctx, mPt.x - 4, mPt.y, 8, 3, mood === 'mire' ? '#65a30d' : pal.mossHi);
  }

  drawDamageCracksIso(ctx, sx, sy, x0, y0, x1, y1, wallH, dmgRatio);
}

function drawBastionGate(ctx, obs, sx, sy, time, pal, flash, dmgRatio, layer) {
  const metrics = PROP_WORLD_METRICS.bastion_gate;
  const mood = String(obs.mood || 'ruins');
  const isTimber = mood === 'meadow' || mood === 'wilds' || mood === 'mire';
  const isInfernal = mood === 'hell' || mood === 'endless';
  const isEW = obs.variant === 'ew';
  const span = isEW ? (obs.h ?? metrics.h) * 0.5 : (obs.w ?? metrics.w) * 0.5;
  const pierOffset = Math.max(0.95, span - 0.52);
  const tw = 0.52;
  const th = 0.52;
  const towerH = Math.round((obs.heightM ?? metrics.heightM) * RENDER_PX_PER_METER);

  const rearX = isEW ? 0 : -pierOffset;
  const rearY = isEW ? -pierOffset : 0;
  const frontX = isEW ? 0 : pierOffset;
  const frontY = isEW ? pierOffset : 0;

  const bodyColors = isTimber
    ? { top: pal.woodHi, left: pal.woodMid, right: pal.woodDark, rim: pal.woodRim }
    : { top: pal.stoneHi, left: pal.stoneMid, right: pal.stoneDark, rim: pal.stoneRim || pal.stoneHi, mortar: pal.stoneDeep };

  const lanternCol =
    mood === 'mire' ? '#84cc16' :
    mood === 'cavern' ? '#38bdf8' :
    mood === 'endless' ? '#e879f9' :
    mood === 'hell' ? '#f97316' :
    '#fbbf24';
  const lanternCore =
    mood === 'mire' ? '#ecfccb' :
    mood === 'cavern' ? '#e0f2fe' :
    mood === 'endless' ? '#fae8ff' :
    '#fef08a';

  const drawPier = (px, py, isFront) => {
    // Stone plinth footing
    drawIsoBox(ctx, sx, sy, px - tw - 0.08, py - th - 0.08, px + tw + 0.08, py + th + 0.08, 0, 12, {
      top: pal.stoneMid,
      left: pal.stoneDark,
      right: pal.stoneDeep,
      rim: pal.stoneHi,
    }, { flash });

    // Main pier tower shaft
    drawIsoBox(ctx, sx, sy, px - tw, py - th, px + tw, py + th, 11, towerH - 12, bodyColors, {
      flash,
      mortar: !isTimber,
      mortarStep: 11,
    });

    // Upper parapet collar / timber cap
    drawIsoBox(ctx, sx, sy, px - tw - 0.06, py - th - 0.06, px + tw + 0.06, py + th + 0.06, towerH - 12, towerH, {
      top: isTimber ? pal.woodRim : pal.stoneHi,
      left: isTimber ? pal.woodHi : pal.stoneMid,
      right: isTimber ? pal.woodDark : pal.stoneDark,
      rim: pal.brassHi,
    }, { flash });

    // Roof/battlement cap or flaming brazier crown
    if (isTimber) {
      const capZ = towerH;
      const apex = isoPt(sx, sy, px, py, capZ + 22);
      const nw = isoPt(sx, sy, px - tw - 0.14, py - th - 0.14, capZ);
      const ne = isoPt(sx, sy, px + tw + 0.14, py - th - 0.14, capZ);
      const se = isoPt(sx, sy, px + tw + 0.14, py + th + 0.14, capZ);
      const sw = isoPt(sx, sy, px - tw - 0.14, py + th + 0.14, capZ);
      fillPoly(ctx, [sw, se, apex], flash ? '#ffffff' : pal.slateMid);
      fillPoly(ctx, [se, ne, apex], flash ? '#e2e8f0' : pal.slateDark);
      fillPoly(ctx, [nw, sw, apex], flash ? '#f8fafc' : pal.slateHi);
      strokePoly(ctx, [nw, sw, se, ne], OUTLINE, 1);
      drawLine(ctx, sw, apex, OUTLINE, 1);
      drawLine(ctx, se, apex, OUTLINE, 1);
      drawLine(ctx, ne, apex, OUTLINE, 1);
    } else {
      // Corner merlons + beacon flame
      const mOff = 0.26;
      for (const [mx, my] of [[-mOff, -mOff], [mOff, -mOff], [-mOff, mOff], [mOff, mOff]]) {
        drawIsoBox(ctx, sx, sy, px + mx - 0.16, py + my - 0.16, px + mx + 0.16, py + my + 0.16, towerH, towerH + (isInfernal ? 14 : 10), {
          top: isInfernal ? pal.slateTrim : pal.stoneHi,
          left: pal.stoneMid,
          right: pal.stoneDeep,
          rim: pal.stoneRim || pal.stoneHi,
        }, { flash });
      }
      if (!flash) {
        const pulse = 0.78 + 0.22 * Math.sin(time * 6.2 + px * 2 + py);
        const topC = isoPt(sx, sy, px, py, towerH + 6);
        const prevA = ctx.globalAlpha;
        ctx.globalAlpha = prevA * 0.26 * pulse;
        ctx.fillStyle = lanternCol;
        ctx.beginPath();
        ctx.arc(topC.x, topC.y - 4, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = prevA * pulse;
        pxRect(ctx, topC.x - 4, topC.y - 6, 8, 6, lanternCol);
        pxRect(ctx, topC.x - 2, topC.y - 10, 4, 6, lanternCore);
        ctx.globalAlpha = prevA;
      }
    }

    // Hanging glowing gate lantern / rune plaque on front pier face
    if (!flash && isFront) {
      const pulse = 0.8 + 0.2 * Math.sin(time * 5.6 + px + py);
      const sconce = isoPt(sx, sy, isEW ? px + tw + 0.04 : px, isEW ? py : py + th + 0.04, Math.round(towerH * 0.56));
      const prevA = ctx.globalAlpha;
      ctx.globalAlpha = prevA * 0.24 * pulse;
      ctx.fillStyle = lanternCol;
      ctx.beginPath();
      ctx.arc(sconce.x, sconce.y, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = prevA;
      pxRect(ctx, sconce.x - 3, sconce.y - 4, 6, 8, OUTLINE);
      pxRect(ctx, sconce.x - 2, sconce.y - 3, 4, 6, lanternCol);
      pxRect(ctx, sconce.x - 1, sconce.y - 2, 2, 3, lanternCore);
    }
  };

  if (layer === 'base' || layer === 'full') {
    drawIsoShadow(ctx, sx, sy, rearX - tw, rearY - th, rearX + tw, rearY + th, towerH);
    drawIsoShadow(ctx, sx, sy, frontX - tw, frontY - th, frontX + tw, frontY + th, towerH);

    // Threshold sill across walkway
    if (isEW) {
      drawIsoBox(ctx, sx, sy, -0.36, -pierOffset + th, 0.36, pierOffset - th, 0, 3, {
        top: isTimber ? pal.woodMid : pal.stoneMid,
        left: pal.stoneDark,
        right: pal.stoneDeep,
        rim: pal.stoneHi,
      }, { flash });
    } else {
      drawIsoBox(ctx, sx, sy, -pierOffset + tw, -0.36, pierOffset - tw, 0.36, 0, 3, {
        top: isTimber ? pal.woodMid : pal.stoneMid,
        left: pal.stoneDark,
        right: pal.stoneDeep,
        rim: pal.stoneHi,
      }, { flash });
    }

    drawPier(rearX, rearY, false);
  }

  if (layer === 'overhead' || layer === 'full') {
    const lintelZ0 = Math.round((obs.archClearanceM ?? metrics.archClearanceM ?? 3.3) * RENDER_PX_PER_METER);
    const lintelZ1 = Math.max(lintelZ0 + 22, Math.round(towerH * 0.86));
    const lx0 = isEW ? -0.4 : -pierOffset + 0.1;
    const lx1 = isEW ? 0.4 : pierOffset - 0.1;
    const ly0 = isEW ? -pierOffset + 0.1 : -0.4;
    const ly1 = isEW ? pierOffset - 0.1 : 0.4;
    const innerHalf = Math.max(0.6, pierOffset - (isEW ? th : tw) - 0.08);

    // Raised portcullis teeth (stone/iron/infernal gates) or diagonal timber braces
    if (!flash) {
      if (!isTimber) {
        const teeth = [-innerHalf * 0.72, -innerHalf * 0.36, 0, innerHalf * 0.36, innerHalf * 0.72];
        const bL = isoPt(sx, sy, isEW ? 0.32 : -innerHalf, isEW ? -innerHalf : 0.32, lintelZ0 - 8);
        const bR = isoPt(sx, sy, isEW ? 0.32 : innerHalf, isEW ? innerHalf : 0.32, lintelZ0 - 8);
        drawLine(ctx, bL, bR, OUTLINE, 3);
        drawLine(ctx, bL, bR, isInfernal ? '#991b1b' : '#64748b', 1);
        for (const t of teeth) {
          const pTop = isoPt(sx, sy, isEW ? 0.32 : t, isEW ? t : 0.32, lintelZ0);
          pxRect(ctx, pTop.x - 1, pTop.y, 3, 20, OUTLINE);
          pxRect(ctx, pTop.x, pTop.y + 1, 1, 18, isInfernal ? '#dc2626' : '#94a3b8');
        }
      } else {
        // Diagonal timber knee-braces under bridge lintel
        const pL0 = isoPt(sx, sy, isEW ? 0.32 : -innerHalf, isEW ? -innerHalf : 0.32, lintelZ0 - 20);
        const pL1 = isoPt(sx, sy, isEW ? 0.32 : -innerHalf * 0.45, isEW ? -innerHalf * 0.45 : 0.32, lintelZ0);
        const pR0 = isoPt(sx, sy, isEW ? 0.32 : innerHalf, isEW ? innerHalf : 0.32, lintelZ0 - 20);
        const pR1 = isoPt(sx, sy, isEW ? 0.32 : innerHalf * 0.45, isEW ? innerHalf * 0.45 : 0.32, lintelZ0);
        drawLine(ctx, pL0, pL1, OUTLINE, 5);
        drawLine(ctx, pL0, pL1, pal.woodHi, 2);
        drawLine(ctx, pR0, pR1, OUTLINE, 5);
        drawLine(ctx, pR0, pR1, pal.woodHi, 2);
      }
    }

    // Overhead bridge / gatehouse lintel
    drawIsoBox(ctx, sx, sy, lx0, ly0, lx1, ly1, lintelZ0, lintelZ1, bodyColors, {
      flash,
      mortar: !isTimber,
      mortarStep: 9,
    });

    // Center heraldic emblem / glowing ward crest on lintel
    if (!flash) {
      const crestPt = isoPt(sx, sy, isEW ? 0.42 : 0, isEW ? 0 : 0.42, Math.round((lintelZ0 + lintelZ1) * 0.5));
      pxRect(ctx, crestPt.x - 5, crestPt.y - 6, 10, 12, OUTLINE);
      pxRect(ctx, crestPt.x - 4, crestPt.y - 5, 8, 10, pal.brass);
      pxRect(ctx, crestPt.x - 2, crestPt.y - 3, 4, 6, lanternCol);
    }

    drawPier(frontX, frontY, true);
  }
}

function drawWatchtower(ctx, obs, sx, sy, time, pal, flash, dmgRatio) {
  const metrics = PROP_WORLD_METRICS.watchtower;
  const hw = (obs.w ?? metrics.w) * 0.5;
  const hh = (obs.h ?? metrics.h) * 0.5;
  const totalH = Math.round((obs.heightM ?? metrics.heightM) * RENDER_PX_PER_METER);
  const mood = String(obs.mood || 'ruins');
  const isTimber = mood === 'meadow' || mood === 'wilds' || mood === 'mire';
  const isInfernal = mood === 'hell' || mood === 'endless';

  drawIsoShadow(ctx, sx, sy, -hw, -hh, hw, hh, totalH);

  // 1. Wide reinforced stone base plinth
  const plinthH = Math.round(totalH * 0.14);
  drawIsoBox(ctx, sx, sy, -hw, -hh, hw, hh, 0, plinthH, {
    top: pal.stoneHi,
    left: pal.stoneMid,
    right: pal.stoneDark,
    rim: pal.stoneRim || pal.stoneHi,
    mortar: pal.stoneDeep,
  }, { flash, mortar: true, mortarStep: 9 });

  // 2. Tapered main tower shaft
  const shaftW = hw * 0.78;
  const shaftH = hh * 0.78;
  const deckZ = Math.round(totalH * 0.68);
  if (isTimber) {
    // Timber corner posts + planked shaft
    drawIsoBox(ctx, sx, sy, -shaftW, -shaftH, shaftW, shaftH, plinthH - 2, deckZ, {
      top: pal.woodHi,
      left: pal.woodMid,
      right: pal.woodDark,
      rim: pal.woodRim,
    }, { flash });
    // Structural X-bracing lines on visible faces
    if (!flash) {
      const swB = isoPt(sx, sy, -shaftW, shaftH, plinthH + 4);
      const seB = isoPt(sx, sy, shaftW, shaftH, plinthH + 4);
      const neB = isoPt(sx, sy, shaftW, -shaftH, plinthH + 4);
      const swT = isoPt(sx, sy, -shaftW, shaftH, deckZ - 6);
      const seT = isoPt(sx, sy, shaftW, shaftH, deckZ - 6);
      const neT = isoPt(sx, sy, shaftW, -shaftH, deckZ - 6);
      drawLine(ctx, swB, seT, pal.woodDark, 2);
      drawLine(ctx, seB, swT, pal.woodDark, 2);
      drawLine(ctx, seB, neT, OUTLINE, 2);
      drawLine(ctx, neB, seT, OUTLINE, 2);
    }
  } else {
    drawIsoBox(ctx, sx, sy, -shaftW, -shaftH, shaftW, shaftH, plinthH - 2, deckZ, {
      top: pal.stoneHi,
      left: pal.stoneMid,
      right: pal.stoneDark,
      rim: pal.stoneRim || pal.stoneHi,
      mortar: pal.stoneDeep,
    }, { flash, mortar: true, mortarStep: 11 });
    // Recessed vertical arrow slits on both visible faces
    if (!flash) {
      const slitZ = Math.round((plinthH + deckZ) * 0.52);
      const slitL = isoPt(sx, sy, 0, shaftH + 0.02, slitZ);
      const slitR = isoPt(sx, sy, shaftW + 0.02, 0, slitZ);
      pxRect(ctx, slitL.x - 2, slitL.y - 10, 4, 20, OUTLINE);
      pxRect(ctx, slitL.x - 1, slitL.y - 8, 2, 16, isInfernal ? '#dc2626' : '#0f172a');
      pxRect(ctx, slitR.x - 2, slitR.y - 10, 4, 20, OUTLINE);
      pxRect(ctx, slitR.x - 1, slitR.y - 8, 2, 16, isInfernal ? '#991b1b' : '#0f172a');
    }
  }

  // 3. Cantilevered overhanging lookout gallery / parapet deck
  const deckW = hw * 0.96;
  const deckH = hh * 0.96;
  const galleryTopZ = Math.round(totalH * 0.80);
  drawIsoBox(ctx, sx, sy, -deckW, -deckH, deckW, deckH, deckZ - 2, galleryTopZ, {
    top: isTimber ? pal.woodRim : pal.stoneHi,
    left: isTimber ? pal.woodHi : pal.stoneMid,
    right: isTimber ? pal.woodDark : pal.stoneDark,
    rim: pal.brassHi,
    mortar: pal.stoneDeep,
  }, { flash, mortar: !isTimber, mortarStep: 8 });

  // 4. Roof spire (meadow/wilds/mire/ruins) OR spiked brazier crown (cavern/hell/endless)
  const beaconCol =
    mood === 'mire' ? '#84cc16' :
    mood === 'cavern' ? '#38bdf8' :
    mood === 'endless' ? '#e879f9' :
    mood === 'hell' ? '#f97316' :
    '#fbbf24';
  const beaconCore =
    mood === 'mire' ? '#ecfccb' :
    mood === 'cavern' ? '#e0f2fe' :
    mood === 'endless' ? '#fae8ff' :
    '#fef08a';

  if (isTimber || mood === 'ruins') {
    // Open lookout posts + pitched pyramid shingle/slate roof
    const postTopZ = galleryTopZ + 22;
    for (const [px, py] of [[-deckW * 0.78, -deckH * 0.78], [deckW * 0.78, -deckH * 0.78], [-deckW * 0.78, deckH * 0.78], [deckW * 0.78, deckH * 0.78]]) {
      drawIsoBox(ctx, sx, sy, px - 0.12, py - 0.12, px + 0.12, py + 0.12, galleryTopZ, postTopZ, {
        top: pal.woodRim,
        left: pal.woodHi,
        right: pal.woodDark,
        rim: pal.woodRim,
      }, { flash });
    }
    // Glowing lookout lantern hanging inside gallery
    if (!flash) {
      const pulse = 0.76 + 0.24 * Math.sin(time * 5.2 + (obs.x || 0));
      const lanPt = isoPt(sx, sy, 0, 0, galleryTopZ + 12);
      const prevA = ctx.globalAlpha;
      ctx.globalAlpha = prevA * 0.28 * pulse;
      ctx.fillStyle = beaconCol;
      ctx.beginPath();
      ctx.arc(lanPt.x, lanPt.y, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = prevA;
      pxRect(ctx, lanPt.x - 3, lanPt.y - 4, 6, 8, beaconCol);
      pxRect(ctx, lanPt.x - 1, lanPt.y - 2, 2, 4, beaconCore);
    }
    // Overhanging pitched roof
    const rW = deckW + 0.22;
    const rH = deckH + 0.22;
    const apex = isoPt(sx, sy, 0, 0, totalH + 14);
    const nw = isoPt(sx, sy, -rW, -rH, postTopZ - 2);
    const ne = isoPt(sx, sy, rW, -rH, postTopZ - 2);
    const se = isoPt(sx, sy, rW, rH, postTopZ - 2);
    const sw = isoPt(sx, sy, -rW, rH, postTopZ - 2);
    fillPoly(ctx, [sw, se, apex], flash ? '#ffffff' : pal.slateMid);
    fillPoly(ctx, [se, ne, apex], flash ? '#e2e8f0' : pal.slateDark);
    fillPoly(ctx, [nw, sw, apex], flash ? '#f8fafc' : pal.slateHi);
    strokePoly(ctx, [nw, sw, se, ne], OUTLINE, 1);
    drawLine(ctx, sw, apex, OUTLINE, 1);
    drawLine(ctx, se, apex, OUTLINE, 1);
    drawLine(ctx, ne, apex, OUTLINE, 1);
    // Finial spike / pennant
    if (!flash) {
      pxRect(ctx, apex.x - 1, apex.y - 10, 2, 10, pal.brassHi);
      pxRect(ctx, apex.x + 1, apex.y - 9, 8, 4, pal.accent);
    }
  } else {
    // Battlemented iron/obsidian beacon tower crown with blazing brazier/crystal
    const mOff = deckW * 0.65;
    for (const [mx, my] of [[-mOff, -mOff], [mOff, -mOff], [-mOff, mOff], [mOff, mOff]]) {
      drawIsoBox(ctx, sx, sy, mx - 0.22, my - 0.22, mx + 0.22, my + 0.22, galleryTopZ, galleryTopZ + (isInfernal ? 22 : 16), {
        top: isInfernal ? pal.slateTrim : pal.stoneRim,
        left: pal.stoneMid,
        right: pal.stoneDeep,
        rim: pal.brassHi,
      }, { flash });
    }
    if (!flash) {
      const pulse = 0.78 + 0.22 * Math.sin(time * 6.4 + (obs.x || 0) * 1.3);
      const bPt = isoPt(sx, sy, 0, 0, galleryTopZ + 10);
      const prevA = ctx.globalAlpha;
      ctx.globalAlpha = prevA * 0.30 * pulse;
      ctx.fillStyle = beaconCol;
      ctx.beginPath();
      ctx.arc(bPt.x, bPt.y - 8, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = prevA * pulse;
      pxRect(ctx, bPt.x - 8, bPt.y - 5, 16, 7, OUTLINE);
      pxRect(ctx, bPt.x - 6, bPt.y - 12, 12, 10, beaconCol);
      pxRect(ctx, bPt.x - 3, bPt.y - 18, 6, 12, beaconCore);
      ctx.globalAlpha = prevA;
    }
  }

  drawDamageCracksIso(ctx, sx, sy, -shaftW, -shaftH, shaftW, shaftH, deckZ, dmgRatio);
}

function drawOutpostHall(ctx, obs, sx, sy, time, pal, flash, dmgRatio) {
  const metrics = PROP_WORLD_METRICS.outpost_hall;
  const hw = (obs.w ?? metrics.w) * 0.5;
  const hh = (obs.h ?? metrics.h) * 0.5;
  const totalH = Math.round((obs.heightM ?? metrics.heightM) * RENDER_PX_PER_METER);
  const mood = String(obs.mood || 'meadow');
  const isTimber = mood === 'meadow' || mood === 'wilds' || mood === 'mire';
  const isInfernal = mood === 'hell' || mood === 'endless';
  const isStoneKeep = mood === 'ruins' || mood === 'cavern' || isInfernal;

  drawIsoShadow(ctx, sx, sy, -hw, -hh, hw, hh, totalH);

  const plinthH = Math.round(totalH * 0.14);
  const wallTopZ = Math.round(totalH * 0.62);

  // 1. Foundation (raised pilings in mire, stepped stone foundation elsewhere)
  if (mood === 'mire') {
    for (const [px, py] of [[-hw * 0.88, -hh * 0.84], [0, -hh * 0.84], [hw * 0.88, -hh * 0.84], [-hw * 0.88, hh * 0.84], [0, hh * 0.84], [hw * 0.88, hh * 0.84]]) {
      drawIsoBox(ctx, sx, sy, px - 0.18, py - 0.18, px + 0.18, py + 0.18, 0, plinthH + 4, {
        top: pal.woodMid,
        left: pal.woodDark,
        right: OUTLINE,
        rim: pal.woodHi,
      }, { flash });
    }
    drawIsoBox(ctx, sx, sy, -hw, -hh, hw, hh, plinthH - 2, plinthH + 6, {
      top: pal.woodHi,
      left: pal.woodMid,
      right: pal.woodDark,
      rim: pal.woodRim,
    }, { flash });
  } else {
    drawIsoBox(ctx, sx, sy, -hw - 0.08, -hh - 0.08, hw + 0.08, hh + 0.08, 0, plinthH, {
      top: pal.stoneMid,
      left: pal.stoneDark,
      right: pal.stoneDeep,
      rim: pal.stoneHi,
    }, { flash });
  }

  // 2. Main hall walls
  const wallColors = isTimber
    ? {
        top: mood === 'meadow' ? '#d8ccb2' : pal.woodHi,
        left: mood === 'meadow' ? '#c9ba9b' : pal.woodMid,
        right: mood === 'meadow' ? '#9e8f72' : pal.woodDark,
        rim: pal.woodRim,
      }
    : {
        top: pal.stoneHi,
        left: pal.stoneMid,
        right: pal.stoneDark,
        rim: pal.stoneRim || pal.stoneHi,
        mortar: pal.stoneDeep,
      };

  drawIsoBox(ctx, sx, sy, -hw * 0.94, -hh * 0.92, hw * 0.94, hh * 0.92, plinthH - 1, wallTopZ, wallColors, {
    flash,
    mortar: isStoneKeep,
    mortarStep: 11,
  });

  // Heavy corner timber posts or stone buttresses
  for (const [bx, by] of [[-hw * 0.94, hh * 0.92], [hw * 0.94, hh * 0.92], [hw * 0.94, -hh * 0.92]]) {
    drawIsoBox(ctx, sx, sy, bx - 0.2, by - 0.2, bx + 0.2, by + 0.2, plinthH - 1, wallTopZ + 3, {
      top: isTimber ? pal.woodRim : pal.stoneRim,
      left: isTimber ? pal.woodHi : pal.stoneMid,
      right: isTimber ? pal.woodDark : pal.stoneDeep,
      rim: pal.brassHi,
    }, { flash });
  }

  // 3. Arched entrance door + glowing biome windows on front (SW) and side (SE) walls
  if (!flash) {
    const winCol =
      mood === 'mire' ? '#84cc16' :
      mood === 'cavern' ? '#38bdf8' :
      mood === 'endless' ? '#e879f9' :
      mood === 'hell' ? '#f97316' :
      '#fbbf24';
    const winCore =
      mood === 'mire' ? '#ecfccb' :
      mood === 'cavern' ? '#e0f2fe' :
      mood === 'endless' ? '#fae8ff' :
      '#fef08a';
    const pulse = 0.84 + 0.16 * Math.sin(time * 4.4 + (obs.x || 0));

    // Recessed main doorway on SW face
    const d0 = isoPt(sx, sy, -0.45, hh * 0.93, plinthH + 2);
    const d1 = isoPt(sx, sy, 0.45, hh * 0.93, plinthH + 2);
    const d2 = isoPt(sx, sy, 0.45, hh * 0.93, plinthH + 34);
    const d3 = isoPt(sx, sy, -0.45, hh * 0.93, plinthH + 34);
    fillPoly(ctx, [d0, d1, d2, d3], OUTLINE);
    const innerD0 = lerpPt(d0, d1, 0.14);
    const innerD1 = lerpPt(d0, d1, 0.86);
    const innerD2 = lerpPt(d3, d2, 0.86);
    const innerD3 = lerpPt(d3, d2, 0.14);
    fillPoly(ctx, [innerD0, innerD1, innerD2, innerD3], isInfernal ? '#450a0a' : pal.woodDark);

    // Glowing flanking windows on SW face + side window on SE face
    const winZ = Math.round((plinthH + wallTopZ) * 0.56);
    const winPts = [
      isoPt(sx, sy, -hw * 0.52, hh * 0.94, winZ),
      isoPt(sx, sy, hw * 0.52, hh * 0.94, winZ),
      isoPt(sx, sy, hw * 0.95, 0, winZ),
    ];
    for (const wp of winPts) {
      pxRect(ctx, wp.x - 6, wp.y - 8, 12, 16, OUTLINE);
      const prevA = ctx.globalAlpha;
      ctx.globalAlpha = prevA * pulse;
      pxRect(ctx, wp.x - 4, wp.y - 6, 8, 12, winCol);
      pxRect(ctx, wp.x - 2, wp.y - 4, 4, 6, winCore);
      ctx.globalAlpha = prevA;
      // Mullion cross
      pxRect(ctx, wp.x - 5, wp.y - 1, 10, 2, OUTLINE);
      pxRect(ctx, wp.x - 1, wp.y - 7, 2, 14, OUTLINE);
    }
  }

  // 4. Biome-authentic roof (pitched gable lodge / crenellated war-keep)
  const rW = hw * 1.06;
  const rH = hh * 1.06;
  if (isInfernal || mood === 'ruins') {
    // Battlemented stone keep roof with stepped parapet & corner merlons
    drawIsoBox(ctx, sx, sy, -rW, -rH, rW, rH, wallTopZ - 2, wallTopZ + 12, {
      top: pal.stoneHi,
      left: pal.stoneMid,
      right: pal.stoneDark,
      rim: pal.stoneRim || pal.stoneHi,
    }, { flash });
    // Inner pitched command roof crest rising inside the parapet
    const ridgeZ = totalH + 8;
    const rw = hw * 0.72;
    const rh = hh * 0.72;
    const rNW = isoPt(sx, sy, -rw, -rh, wallTopZ + 10);
    const rNE = isoPt(sx, sy, rw, -rh, wallTopZ + 10);
    const rSE = isoPt(sx, sy, rw, rh, wallTopZ + 10);
    const rSW = isoPt(sx, sy, -rw, rh, wallTopZ + 10);
    const gW = isoPt(sx, sy, -rw * 0.85, 0, ridgeZ);
    const gE = isoPt(sx, sy, rw * 0.85, 0, ridgeZ);
    fillPoly(ctx, [rSW, rSE, gE, gW], flash ? '#ffffff' : pal.slateMid);
    fillPoly(ctx, [rSE, rNE, gE], flash ? '#e2e8f0' : pal.slateDark);
    fillPoly(ctx, [rNW, rNE, gE, gW], flash ? '#f8fafc' : pal.slateHi);
    strokePoly(ctx, [rSW, rSE, gE, gW], OUTLINE, 1);
    strokePoly(ctx, [rSE, rNE, gE], OUTLINE, 1);
    drawLine(ctx, gW, gE, isInfernal ? pal.accent : pal.brassHi, 2);
  } else {
    // Overhanging pitched gable roof (meadow lodge, wilds longhouse, cavern iron-roof, mire wardhouse)
    const ridgeZ = totalH + 10;
    const rNW = isoPt(sx, sy, -rW, -rH, wallTopZ - 2);
    const rNE = isoPt(sx, sy, rW, -rH, wallTopZ - 2);
    const rSE = isoPt(sx, sy, rW, rH, wallTopZ - 2);
    const rSW = isoPt(sx, sy, -rW, rH, wallTopZ - 2);
    const gW = isoPt(sx, sy, -rW, 0, ridgeZ);
    const gE = isoPt(sx, sy, rW, 0, ridgeZ);

    fillPoly(ctx, [rNW, rNE, gE, gW], flash ? '#f8fafc' : pal.slateHi);
    fillPoly(ctx, [rSW, rSE, gE, gW], flash ? '#ffffff' : pal.slateMid);
    fillPoly(ctx, [rSE, rNE, gE], flash ? '#e2e8f0' : pal.woodDark);
    strokePoly(ctx, [rSW, rSE, gE, gW], OUTLINE, 1);
    strokePoly(ctx, [rSE, rNE, gE], OUTLINE, 1);
    drawLine(ctx, gW, gE, pal.slateTrim || pal.brassHi, 2);

    // Stone / iron chimney flue on rear roof slope
    drawIsoBox(ctx, sx, sy, -hw * 0.48, -hh * 0.48, -hw * 0.14, -hh * 0.14, wallTopZ + 8, ridgeZ + 18, {
      top: pal.stoneDark,
      left: pal.stoneMid,
      right: pal.stoneDeep,
      rim: pal.stoneHi,
    }, { flash });
    if (!flash) {
      const smokePt = isoPt(sx, sy, -hw * 0.31, -hh * 0.31, ridgeZ + 22);
      const drift = Math.sin(time * 2.4 + (obs.x || 0)) * 4;
      const prevA = ctx.globalAlpha;
      ctx.globalAlpha = prevA * 0.32;
      ctx.fillStyle = mood === 'cavern' ? '#94a3b8' : '#e2e8f0';
      ctx.beginPath();
      ctx.arc(smokePt.x + drift, smokePt.y - 6, 7, 0, Math.PI * 2);
      ctx.arc(smokePt.x + drift * 1.6 + 4, smokePt.y - 16, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = prevA;
    }
  }

  drawDamageCracksIso(ctx, sx, sy, -hw * 0.9, -hh * 0.9, hw * 0.9, hh * 0.9, wallTopZ, dmgRatio);
}

function drawSmithyShelter(ctx, obs, sx, sy, time, pal, flash, dmgRatio) {
  const metrics = PROP_WORLD_METRICS.smithy_shelter;
  const hw = (obs.w ?? metrics.w) * 0.5;
  const hh = (obs.h ?? metrics.h) * 0.5;
  const totalH = Math.round((obs.heightM ?? metrics.heightM) * RENDER_PX_PER_METER);
  const eaveZ = Math.round(totalH * 0.64);
  const ridgeZ = totalH + 6;

  drawIsoShadow(ctx, sx, sy, -hw, -hh, hw, hh, totalH);

  // 1. Stone forge deck pad
  drawIsoBox(ctx, sx, sy, -hw, -hh, hw, hh, 0, 7, {
    top: pal.stoneMid,
    left: pal.stoneDark,
    right: pal.stoneDeep,
    rim: pal.stoneHi,
  }, { flash });

  // 2. Rear stone forge furnace + glowing ember firebox + tall chimney stack
  drawIsoBox(ctx, sx, sy, -hw * 0.82, -hh * 0.82, -hw * 0.05, -hh * 0.12, 6, eaveZ - 4, {
    top: pal.stoneHi,
    left: pal.stoneMid,
    right: pal.stoneDark,
    rim: pal.stoneRim || pal.stoneHi,
    mortar: pal.stoneDeep,
  }, { flash, mortar: true, mortarStep: 8 });
  // Chimney rising above roof
  drawIsoBox(ctx, sx, sy, -hw * 0.72, -hh * 0.74, -hw * 0.28, -hh * 0.28, eaveZ - 6, ridgeZ + 20, {
    top: pal.stoneDark,
    left: pal.stoneMid,
    right: pal.stoneDeep,
    rim: pal.stoneHi,
  }, { flash });

  // Glowing coal bed inside furnace mouth
  if (!flash) {
    const pulse = 0.78 + 0.22 * Math.sin(time * 7.5 + (obs.x || 0));
    const hearthPt = isoPt(sx, sy, -hw * 0.42, -hh * 0.08, 22);
    const prevA = ctx.globalAlpha;
    ctx.globalAlpha = prevA * 0.32 * pulse;
    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.arc(hearthPt.x, hearthPt.y, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = prevA;
    pxRect(ctx, hearthPt.x - 8, hearthPt.y - 6, 16, 12, OUTLINE);
    pxRect(ctx, hearthPt.x - 6, hearthPt.y - 4, 12, 8, '#ea580c');
    pxRect(ctx, hearthPt.x - 4, hearthPt.y - 2, 8, 5, '#fbbf24');
    pxRect(ctx, hearthPt.x - 2, hearthPt.y - 1, 4, 3, '#fef08a');
  }

  // 3. Four heavy timber/iron corner pavilion posts
  const postCoords = [
    [-hw * 0.88, -hh * 0.84],
    [hw * 0.88, -hh * 0.84],
    [-hw * 0.88, hh * 0.84],
    [hw * 0.88, hh * 0.84],
  ];
  for (const [px, py] of postCoords) {
    drawIsoBox(ctx, sx, sy, px - 0.14, py - 0.14, px + 0.14, py + 0.14, 6, eaveZ, {
      top: pal.woodRim,
      left: pal.woodHi,
      right: pal.woodDark,
      rim: pal.woodRim,
    }, { flash });
  }

  // 4. Open pitched blacksmith canopy roof
  const rW = hw * 1.08;
  const rH = hh * 1.08;
  const rNW = isoPt(sx, sy, -rW, -rH, eaveZ - 2);
  const rNE = isoPt(sx, sy, rW, -rH, eaveZ - 2);
  const rSE = isoPt(sx, sy, rW, rH, eaveZ - 2);
  const rSW = isoPt(sx, sy, -rW, rH, eaveZ - 2);
  const gW = isoPt(sx, sy, -rW, 0, ridgeZ);
  const gE = isoPt(sx, sy, rW, 0, ridgeZ);

  fillPoly(ctx, [rNW, rNE, gE, gW], flash ? '#f8fafc' : pal.slateHi);
  fillPoly(ctx, [rSW, rSE, gE, gW], flash ? '#ffffff' : pal.slateMid);
  fillPoly(ctx, [rSE, rNE, gE], flash ? '#e2e8f0' : pal.slateDark);
  strokePoly(ctx, [rSW, rSE, gE, gW], OUTLINE, 1);
  strokePoly(ctx, [rSE, rNE, gE], OUTLINE, 1);
  drawLine(ctx, gW, gE, pal.brassHi, 2);

  // Subtle ember smoke rising from chimney
  if (!flash) {
    const smPt = isoPt(sx, sy, -hw * 0.5, -hh * 0.5, ridgeZ + 22);
    const drift = Math.sin(time * 3.1 + (obs.y || 0)) * 4;
    const prevA = ctx.globalAlpha;
    ctx.globalAlpha = prevA * 0.34;
    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath();
    ctx.arc(smPt.x + drift, smPt.y - 6, 6, 0, Math.PI * 2);
    ctx.arc(smPt.x + drift * 1.4 + 3, smPt.y - 15, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = prevA;
  }

  drawDamageCracksIso(ctx, sx, sy, -hw * 0.85, -hh * 0.85, hw * 0.85, hh * 0.85, eaveZ, dmgRatio);
}

/**
 * Renders an isometric composite architectural structure.
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {object} obs
 * @param {number} sx
 * @param {number} sy
 * @param {number} [time=0]
 * @param {object} [options={}]
 */
export function drawCompositeStructure(ctx, obs, sx, sy, time = 0, options = {}) {
  if (!ctx || !obs) return;

  const kind = String(obs.kind || '').toLowerCase();
  if (!isStructureKind(kind)) return;

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  if (options.alpha != null && options.alpha < 1) {
    ctx.globalAlpha *= Math.max(0, options.alpha);
  }

  const layer = options.layer || 'full';
  const pal = options.palette || getMoodPalette(obs.mood || 'hub');
  const flash = obs.hitFlash > 0;
  const dmgRatio = obs.maxHp > 0
    ? Math.max(0, 1 - (obs.destructibleHp ?? obs.maxHp) / obs.maxHp)
    : 0;

  const x = Math.round(sx);
  const y = Math.round(sy);

  switch (kind) {
    case 'stone_wall':
    case 'wall':
      drawStoneWall(ctx, obs, x, y, pal, flash, dmgRatio, options);
      break;
    case 'gate_arch':
      drawGateArch(ctx, obs, x, y, time, pal, flash, dmgRatio, layer);
      break;
    case 'cathedral_arch':
      drawCathedralArch(ctx, obs, x, y, time, pal, flash, dmgRatio, layer);
      break;
    case 'fountain':
      drawFountain(ctx, obs, x, y, time, pal, flash, dmgRatio);
      break;
    case 'stall':
      drawStall(ctx, obs, x, y, pal, flash, dmgRatio);
      break;
    case 'shrine':
      drawShrine(ctx, obs, x, y, time, pal, flash, dmgRatio);
      break;
    case 'cathedral_hall':
      drawCathedralHall(ctx, obs, x, y, time, pal, flash, dmgRatio);
      break;
    case 'guild_hall':
      drawGuildHall(ctx, obs, x, y, time, pal, flash, dmgRatio);
      break;
    case 'apothecary_shop':
      drawApothecaryShop(ctx, obs, x, y, time, pal, flash, dmgRatio);
      break;
    case 'armory_building':
      drawArmoryBuilding(ctx, obs, x, y, time, pal, flash, dmgRatio);
      break;
    case 'camp_tent':
      drawCampTent(ctx, obs, x, y, time, pal, flash, dmgRatio);
      break;
    case 'timber_barricade':
      drawTimberBarricade(ctx, obs, x, y, pal, flash, dmgRatio, options);
      break;
    case 'fence':
      drawFence(ctx, obs, x, y, pal, flash, dmgRatio, options);
      break;
    case 'meadow_tree':
    case 'thicket_tree':
    case 'twisted_tree':
      drawBiomeTree(ctx, obs, x, y, time, pal, flash, dmgRatio, kind);
      break;
    case 'ruin_arch':
    case 'cavern_arch':
    case 'obsidian_arch':
      drawBiomeArch(ctx, obs, x, y, time, pal, flash, dmgRatio, layer, kind);
      break;
    case 'cracked_pillar':
    case 'ash_pillar':
    case 'infernal_pillar':
      drawBiomePillar(ctx, obs, x, y, time, pal, flash, dmgRatio, kind);
      break;
    case 'sunken_obelisk':
      drawSunkenObelisk(ctx, obs, x, y, time, pal, flash, dmgRatio);
      break;
    case 'jagged_crag':
      drawJaggedCrag(ctx, obs, x, y, time, pal, flash, dmgRatio);
      break;
    case 'hell_altar':
      drawHellAltar(ctx, obs, x, y, time, pal, flash, dmgRatio);
      break;
    case 'palisade_wall':
      drawPalisadeWall(ctx, obs, x, y, pal, flash, dmgRatio, options);
      break;
    case 'bastion_gate':
      drawBastionGate(ctx, obs, x, y, time, pal, flash, dmgRatio, layer);
      break;
    case 'watchtower':
      drawWatchtower(ctx, obs, x, y, time, pal, flash, dmgRatio);
      break;
    case 'outpost_hall':
      drawOutpostHall(ctx, obs, x, y, time, pal, flash, dmgRatio);
      break;
    case 'smithy_shelter':
      drawSmithyShelter(ctx, obs, x, y, time, pal, flash, dmgRatio);
      break;
    default:
      break;
  }

  ctx.restore();
}

const _occlusionAlpha = new WeakMap();

/**
 * Returns screen-space visual bounds { left, top, right, bottom } for tall
 * structures/trees (heightM >= 2.2), or null if non-occluding.
 * Uses TILE_HALF_W = 52, TILE_HALF_H = 26, RENDER_PX_PER_METER.
 */
export function getObstacleScreenBounds(obs, sx, sy) {
  if (!obs) return null;
  const kind = String(obs.kind || '').toLowerCase();
  const metrics = PROP_WORLD_METRICS[kind] || { w: 1.2, h: 1.2, heightM: 1.5 };
  const heightM = obs.heightM ?? metrics.heightM ?? 1.5;
  if (heightM < 2.2) return null;

  const totalHPx = Math.round(heightM * RENDER_PX_PER_METER);
  const hw = (obs.w ?? metrics.w) * 0.5;
  const hh = (obs.h ?? metrics.h) * 0.5;

  if (kind === 'garden_tree' || kind === 'tree' || kind === 'meadow_tree' || kind === 'thicket_tree' || kind === 'twisted_tree') {
    if (kind === 'meadow_tree' || kind === 'thicket_tree') {
      const halfSpan = Math.round(totalHPx * 0.54);
      return {
        left: sx - halfSpan,
        right: sx + halfSpan,
        top: sy - Math.round(totalHPx * 1.14),
        bottom: sy + 7,
      };
    }
    const bw = Math.round((hw + hh) * TILE_HALF_W);
    const cr = Math.max(26, Math.round(bw * 0.70));
    const th = Math.round(totalHPx * 0.44);
    return {
      left: sx - Math.round(cr * 1.15),
      right: sx + Math.round(cr * 1.15),
      top: sy - th - Math.round(cr * 1.3),
      bottom: sy + 4,
    };
  }

  if (isStructureKind(kind)) {
    const spanX = (hw + hh) * TILE_HALF_W + 8;
    const spanY = (hw + hh) * TILE_HALF_H;
    return {
      left: sx - spanX,
      right: sx + spanX,
      top: sy - spanY - totalHPx,
      bottom: sy + spanY,
    };
  }

  if (kind === 'mire_totem') {
    const spanX = Math.max(20, Math.round((hw + hh) * TILE_HALF_W * 0.55));
    return {
      left: sx - spanX,
      right: sx + spanX,
      top: sy - totalHPx - 6,
      bottom: sy + 6,
    };
  }

  return null;
}

/**
 * Returns screen-space body rect { left, top, right, bottom } for the player.
 */
export function getPlayerScreenBodyRect(playerScreenX, playerScreenY, heroRenderPx = HERO_RENDER_PX_SCALED) {
  const halfW = Math.round(16 * RENDER_SCALE);
  return {
    left: playerScreenX - halfW,
    right: playerScreenX + halfW,
    top: playerScreenY - Math.round(heroRenderPx * 0.85),
    bottom: playerScreenY,
  };
}

/**
 * Returns true iff playerDepth < obsDepth AND playerBodyRect overlaps obsBounds.
 */
export function isPlayerOccludedByObstacle(playerDepth, playerBodyRect, obsDepth, obsBounds) {
  if (!playerBodyRect || !obsBounds) return false;
  if (!(playerDepth < obsDepth)) return false;
  return (
    playerBodyRect.left < obsBounds.right &&
    playerBodyRect.right > obsBounds.left &&
    playerBodyRect.top < obsBounds.bottom &&
    playerBodyRect.bottom > obsBounds.top
  );
}

/**
 * Lerps per-obstacle alpha in WeakMap toward 0.38 when occluding, else 1.0.
 */
export function updateObstacleOcclusionAlpha(obs, isOccluding, dt, minAlpha = 0.38, speed = 10) {
  if (!obs) return 1;
  const current = _occlusionAlpha.has(obs) ? _occlusionAlpha.get(obs) : 1;
  const target = isOccluding ? minAlpha : 1;
  const step = Math.min(1, Math.max(0, (dt ?? 0.016) * speed));
  const next = Math.abs(target - current) < 0.005 ? target : current + (target - current) * step;
  _occlusionAlpha.set(obs, next);
  return next;
}
