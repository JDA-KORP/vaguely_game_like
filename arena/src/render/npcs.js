/**
 * Procedural RO-Style Service NPC Renderer
 *
 * Browser/Canvas-only module. Renders all biome-themed service NPCs at the
 * shared 1.625x player-relative scale (render/renderScale.js) with grounded
 * contact shadows, 4-tone RO x D3 pixel shading, articulated silhouettes,
 * grounded 1px idle breathing motion, and crisp overhead pill nameplates.
 */

import { HERO_HEIGHT_M, RENDER_PX_PER_METER } from './renderScale.js';
import { bumpAssetVersion } from './assetVersion.js';

import pronteraEquipUrl from '../../assets/sprites/npcs/prontera_hub_equipment_merchant.webp';
import pronteraSmithUrl from '../../assets/sprites/npcs/prontera_hub_blacksmith.webp';
import pronteraConsUrl from '../../assets/sprites/npcs/prontera_hub_consumable_merchant.webp';
import meadowsEquipUrl from '../../assets/sprites/npcs/sunlit_meadows_equipment_merchant.webp';
import meadowsSmithUrl from '../../assets/sprites/npcs/sunlit_meadows_blacksmith.webp';
import meadowsConsUrl from '../../assets/sprites/npcs/sunlit_meadows_consumable_merchant.webp';
import wildsEquipUrl from '../../assets/sprites/npcs/whispering_wilds_equipment_merchant.webp';
import wildsSmithUrl from '../../assets/sprites/npcs/whispering_wilds_blacksmith.webp';
import wildsConsUrl from '../../assets/sprites/npcs/whispering_wilds_consumable_merchant.webp';
import ruinsEquipUrl from '../../assets/sprites/npcs/sunken_ruins_equipment_merchant.webp';
import ruinsSmithUrl from '../../assets/sprites/npcs/sunken_ruins_blacksmith.webp';
import ruinsConsUrl from '../../assets/sprites/npcs/sunken_ruins_consumable_merchant.webp';
import cavernsEquipUrl from '../../assets/sprites/npcs/hollow_caverns_equipment_merchant.webp';
import cavernsSmithUrl from '../../assets/sprites/npcs/hollow_caverns_blacksmith.webp';
import cavernsConsUrl from '../../assets/sprites/npcs/hollow_caverns_consumable_merchant.webp';
import mireEquipUrl from '../../assets/sprites/npcs/festering_mire_equipment_merchant.webp';
import mireSmithUrl from '../../assets/sprites/npcs/festering_mire_blacksmith.webp';
import mireConsUrl from '../../assets/sprites/npcs/festering_mire_consumable_merchant.webp';
import hellforgeEquipUrl from '../../assets/sprites/npcs/hellforge_depths_equipment_merchant.webp';
import hellforgeSmithUrl from '../../assets/sprites/npcs/hellforge_depths_blacksmith.webp';
import hellforgeConsUrl from '../../assets/sprites/npcs/hellforge_depths_consumable_merchant.webp';

const OUTLINE = '#1b141a';
const NPC_RENDER_HEIGHT_PX = Math.round(HERO_HEIGHT_M * RENDER_PX_PER_METER); // 101px (1.625x)

const NPC_SPRITE_URLS = {
  prontera_hub_equipment_merchant: pronteraEquipUrl,
  prontera_hub_blacksmith: pronteraSmithUrl,
  prontera_hub_consumable_merchant: pronteraConsUrl,
  sunlit_meadows_equipment_merchant: meadowsEquipUrl,
  sunlit_meadows_blacksmith: meadowsSmithUrl,
  sunlit_meadows_consumable_merchant: meadowsConsUrl,
  whispering_wilds_equipment_merchant: wildsEquipUrl,
  whispering_wilds_blacksmith: wildsSmithUrl,
  whispering_wilds_consumable_merchant: wildsConsUrl,
  sunken_ruins_equipment_merchant: ruinsEquipUrl,
  sunken_ruins_blacksmith: ruinsSmithUrl,
  sunken_ruins_consumable_merchant: ruinsConsUrl,
  hollow_caverns_equipment_merchant: cavernsEquipUrl,
  hollow_caverns_blacksmith: cavernsSmithUrl,
  hollow_caverns_consumable_merchant: cavernsConsUrl,
  festering_mire_equipment_merchant: mireEquipUrl,
  festering_mire_blacksmith: mireSmithUrl,
  festering_mire_consumable_merchant: mireConsUrl,
  hellforge_depths_equipment_merchant: hellforgeEquipUrl,
  hellforge_depths_blacksmith: hellforgeSmithUrl,
  hellforge_depths_consumable_merchant: hellforgeConsUrl,
};

export function getNpcPortraitUrl(zoneId = 'prontera_hub', roleId = 'equipment_merchant') {
  const key = `${zoneId}_${roleId}`;
  return NPC_SPRITE_URLS[key] || NPC_SPRITE_URLS[`prontera_hub_${roleId}`] || pronteraEquipUrl;
}

const npcSpriteCache = new Map();

function buildHighlightCanvas(img) {
  if (typeof document === 'undefined' || !img?.naturalWidth || !img?.naturalHeight) return null;
  const c = document.createElement('canvas');
  c.width = img.naturalWidth;
  c.height = img.naturalHeight;
  const cctx = c.getContext('2d');
  if (!cctx) return null;
  cctx.imageSmoothingEnabled = false;
  cctx.drawImage(img, 0, 0);
  cctx.globalCompositeOperation = 'source-in';
  cctx.fillStyle = '#fbbf24';
  cctx.fillRect(0, 0, c.width, c.height);
  return c;
}

function getLoadedNpcSprite(npc) {
  if (typeof Image === 'undefined') return null;
  const zoneId = npc?.zoneId || 'prontera_hub';
  const roleId = npc?.roleId || 'equipment_merchant';
  const key = NPC_SPRITE_URLS[`${zoneId}_${roleId}`]
    ? `${zoneId}_${roleId}`
    : `prontera_hub_${roleId}`;
  const url = NPC_SPRITE_URLS[key];
  if (!url) return null;

  let entry = npcSpriteCache.get(key);
  if (!entry) {
    const img = new Image();
    entry = { img, loaded: false, highlightCanvas: null };
    img.onload = () => {
      entry.loaded = img.naturalWidth > 0 && img.naturalHeight > 0;
      if (entry.loaded) {
        entry.highlightCanvas = buildHighlightCanvas(img);
        bumpAssetVersion('npc');
      }
    };
    img.src = url;
    npcSpriteCache.set(key, entry);
  }
  return entry.loaded ? entry : null;
}

function clampByte(n) {
  return Math.max(0, Math.min(255, Math.round(n)));
}

function shiftHex(hex, delta) {
  if (typeof hex !== 'string' || !hex.startsWith('#') || (hex.length !== 7 && hex.length !== 4)) {
    return hex || '#94a3b8';
  }
  const full = hex.length === 4
    ? `#${hex[1]}${hex[1]}${hex[2]}${hex[2]}${hex[3]}${hex[3]}`
    : hex;
  const r = clampByte(parseInt(full.slice(1, 3), 16) + delta);
  const g = clampByte(parseInt(full.slice(3, 5), 16) + delta);
  const b = clampByte(parseInt(full.slice(5, 7), 16) + delta);
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

function px(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(w)), Math.max(1, Math.round(h)));
}

function outlinedRect(ctx, x, y, w, h, fill, outline = OUTLINE) {
  const rx = Math.round(x);
  const ry = Math.round(y);
  const rw = Math.max(1, Math.round(w));
  const rh = Math.max(1, Math.round(h));
  ctx.fillStyle = outline;
  ctx.fillRect(rx - 1, ry - 1, rw + 2, rh + 2);
  ctx.fillStyle = fill;
  ctx.fillRect(rx, ry, rw, rh);
}

/**
 * Draws an integer-snapped chamfered pixel pill with optional 1px border.
 */
function drawPillRect(ctx, x, y, w, h, r, fill, stroke) {
  const rx = Math.round(x);
  const ry = Math.round(y);
  const rw = Math.max(4, Math.round(w));
  const rh = Math.max(4, Math.round(h));
  const rad = Math.max(1, Math.min(Math.round(r || 3), Math.floor(Math.min(rw, rh) / 2)));

  if (fill) {
    ctx.fillStyle = fill;
    ctx.fillRect(rx + rad, ry, rw - rad * 2, rh);
    ctx.fillRect(rx, ry + rad, rw, rh - rad * 2);
    if (rad >= 2) {
      ctx.fillRect(rx + 1, ry + 1, rw - 2, rh - 2);
    }
  }

  if (stroke) {
    ctx.fillStyle = stroke;
    // Top & bottom straight edges
    ctx.fillRect(rx + rad, ry, rw - rad * 2, 1);
    ctx.fillRect(rx + rad, ry + rh - 1, rw - rad * 2, 1);
    // Left & right straight edges
    ctx.fillRect(rx, ry + rad, 1, rh - rad * 2);
    ctx.fillRect(rx + rw - 1, ry + rad, 1, rh - rad * 2);
    // Chamfered corner pixels
    if (rad >= 2) {
      for (let i = 1; i < rad; i++) {
        const inset = rad - i;
        ctx.fillRect(rx + inset, ry + i, 1, 1);
        ctx.fillRect(rx + rw - 1 - inset, ry + i, 1, 1);
        ctx.fillRect(rx + inset, ry + rh - 1 - i, 1, 1);
        ctx.fillRect(rx + rw - 1 - inset, ry + rh - 1 - i, 1, 1);
      }
    }
  }
}

function drawContactShadow(ctx, sx, sy, heightPx, highlighted) {
  const rx = Math.max(14, Math.round(heightPx * 0.28));
  const ry = Math.max(6, Math.round(heightPx * 0.12));

  if (highlighted) {
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(sx, sy + 2, rx + 5, ry + 3, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = 'rgba(251, 191, 36, 0.16)';
    ctx.beginPath();
    ctx.ellipse(sx, sy + 2, rx + 4, ry + 2, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = 'rgba(6, 8, 12, 0.34)';
  ctx.beginPath();
  ctx.ellipse(sx + 3, sy + 3, Math.round(rx * 1.15), Math.round(ry * 1.15), 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(4, 6, 10, 0.60)';
  ctx.beginPath();
  ctx.ellipse(sx, sy + 2, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawNpcLabel(ctx, npc, sx, topY, isNearby, isHovered, options = {}) {
  const highlighted = Boolean(isNearby || isHovered);
  const nameText = npc.name || npc.title || 'Service NPC';
  const roleText = npc.title && npc.title !== nameText ? npc.title : '';
  const avoidRects = Array.isArray(options?.avoidRects) ? options.avoidRects : null;
  const canvasHeight = options?.canvasHeight ?? ctx.canvas?.height ?? 0;

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  let roleW = 0;
  if (roleText) {
    ctx.font = '600 10px "Segoe UI", system-ui, sans-serif';
    roleW = Math.ceil(ctx.measureText(roleText).width) + 12;
  }

  ctx.font = '700 11px "Segoe UI", system-ui, sans-serif';
  const nw = Math.ceil(ctx.measureText(nameText).width) + 14;

  const badge = '[G] / Click';
  let bw = 0;
  if (highlighted) {
    ctx.font = '700 10px "Segoe UI", system-ui, sans-serif';
    bw = Math.ceil(ctx.measureText(badge).width) + 12;
  }

  const maxW = Math.max(nw, roleW, bw);
  const stackLeft = Math.round(sx - maxW / 2);
  const stackRight = Math.round(sx + maxW / 2);

  let labelY = Math.round(topY - 10);
  let roleGap = 15;

  const computeBoxes = (baseY, gap) => {
    const roleY = baseY - 18;
    const roleH = 14;
    const nameH = 16;
    const nameBoxY = roleText ? roleY - gap - 2 : baseY - 20;
    const badgeH = 14;
    const badgeY = nameBoxY - 17;
    const highestY = highlighted ? badgeY : nameBoxY;
    const lowestY = roleText ? roleY + roleH : nameBoxY + nameH;
    return { roleY, roleH, nameBoxY, nameH, badgeY, badgeH, highestY, lowestY };
  };

  let boxes = computeBoxes(labelY, roleGap);

  // Nudge above nearby tall occluders (tents, banners) if horizontally overlapping
  if (avoidRects && avoidRects.length > 0) {
    for (const rect of avoidRects) {
      if (!rect) continue;
      if (rect.right > stackLeft && rect.left < stackRight) {
        if (rect.bottom > boxes.highestY && rect.top < boxes.lowestY) {
          // Try compacting role gap by 4px first if it clears the top edge
          if (roleText && boxes.lowestY - 4 <= rect.top - 6) {
            roleGap = 11;
            boxes = computeBoxes(labelY, roleGap);
          } else {
            const neededShift = boxes.lowestY - (rect.top - 6);
            if (neededShift > 0) {
              labelY -= neededShift;
              if (roleText) roleGap = 11;
              boxes = computeBoxes(labelY, roleGap);
            }
          }
        }
      }
    }
  }

  // Clamp highest label element to >= 8px from top of viewport
  if (boxes.highestY < 8) {
    labelY += 8 - boxes.highestY;
    boxes = computeBoxes(labelY, roleGap);
  }
  if (canvasHeight > 0 && boxes.lowestY > canvasHeight - 8) {
    labelY -= boxes.lowestY - (canvasHeight - 8);
    boxes = computeBoxes(labelY, roleGap);
  }

  const borderStroke = highlighted ? '#fbbf24' : 'rgba(148, 163, 184, 0.42)';
  const pillFill = 'rgba(11, 13, 19, 0.86)';

  // Role subtitle pill
  if (roleText) {
    ctx.font = '600 10px "Segoe UI", system-ui, sans-serif';
    drawPillRect(ctx, Math.round(sx - roleW / 2), boxes.roleY, roleW, boxes.roleH, 3, pillFill, borderStroke);
    ctx.fillStyle = highlighted ? '#fde68a' : '#cbd5e1';
    ctx.fillText(roleText, Math.round(sx), boxes.roleY + Math.floor(boxes.roleH / 2) + 0.5);
  }

  // NPC Nameplate pill
  ctx.font = '700 11px "Segoe UI", system-ui, sans-serif';
  drawPillRect(ctx, Math.round(sx - nw / 2), boxes.nameBoxY, nw, boxes.nameH, 3, pillFill, borderStroke);
  ctx.fillStyle = highlighted ? '#fef08a' : '#f8fafc';
  ctx.fillText(nameText, Math.round(sx), boxes.nameBoxY + Math.floor(boxes.nameH / 2) + 0.5);

  // Interact badge when nearby or hovered
  if (highlighted) {
    ctx.font = '700 10px "Segoe UI", system-ui, sans-serif';
    drawPillRect(ctx, Math.round(sx - bw / 2), boxes.badgeY, bw, boxes.badgeH, 3, '#fbbf24', OUTLINE);
    ctx.fillStyle = '#1b141a';
    ctx.fillText(badge, Math.round(sx), boxes.badgeY + Math.floor(boxes.badgeH / 2) + 0.5);
  }

  ctx.restore();
}

function drawShoulderPauldron(ctx, x, y, w, h, topRim, litFace, underside, trim, outlineColor) {
  outlinedRect(ctx, x, y, w, h, litFace, outlineColor);
  px(ctx, x + 0.4, y + 0.3, w - 0.8, Math.max(1, h * 0.28), topRim);
  px(ctx, x + 0.3, y + h - Math.max(1, h * 0.34), w - 0.6, Math.max(1, h * 0.34), underside);
  px(ctx, x, y + h - Math.max(1, h * 0.18), w, Math.max(1, h * 0.18), trim);
}

/**
 * Renders a biome-themed service NPC with RO x D3 4-tone pixel shading,
 * articulated silhouettes, grounded contact shadow, 1px idle breathing,
 * and crisp pill role/interact labels.
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {object} npc
 * @param {number} sx - Screen X (ground anchor)
 * @param {number} sy - Screen Y (ground anchor)
 * @param {number} [time=0]
 * @param {boolean} [isNearby=false]
 * @param {boolean} [isHovered=false]
 * @param {object} [options={}]
 */
export function drawCompositeNpc(ctx, npc, sx, sy, time = 0, isNearby = false, isHovered = false, options = {}) {
  if (!ctx || !npc) return;

  const groundX = Math.round(sx);
  const groundY = Math.round(sy);
  const highlighted = Boolean(isNearby || isHovered);
  const outlineColor = highlighted ? '#fbbf24' : OUTLINE;

  const outfit = npc.outfit || {};
  const primary = outfit.primary || '#3b5998';
  const secondary = outfit.secondary || shiftHex(primary, -36);
  const primaryHi = shiftHex(primary, 26);
  const cloakDeep = shiftHex(secondary, -28);
  const trim = outfit.trim || '#d4a644';
  const trimHi = shiftHex(trim, 32);
  const apronOrRobe = outfit.apronOrRobe || '#5c3a21';
  const apronHi = shiftHex(apronOrRobe, 18);
  const apronShadow = shiftHex(apronOrRobe, -26);
  const apronDeep = shiftHex(apronOrRobe, -42);
  const hoodOrHelm = outfit.hoodOrHelm || secondary;
  const hoodHi = shiftHex(hoodOrHelm, 22);
  const hoodDeep = shiftHex(hoodOrHelm, -42);
  const skin = outfit.skin || '#ecc09c';
  const skinShadow = shiftHex(skin, -24);
  const skinDeep = shiftHex(skin, -42);
  const hair = outfit.hair || '#4a3525';
  const hairHi = shiftHex(hair, 20);
  const hairDeep = shiftHex(hair, -32);
  const bootDeep = '#18100b';
  const bootDark = '#2b1e16';
  const bootMid = '#4a3525';
  const bootHi = '#6e5038';

  const garb = npc.garb || (
    npc.roleId === 'blacksmith'
      ? 'smith_apron'
      : npc.roleId === 'consumable_merchant'
        ? 'apothecary_robe'
        : 'merchant_coat'
  );

  // 1.625x scale unit (101px / 32 canonical units ≈ 3.156px per unit)
  const u = NPC_RENDER_HEIGHT_PX / 32;
  const phase = time * 2.5 + (npc.x || 0) * 1.4 + (npc.y || 0) * 0.8;
  const breathY = Math.sin(phase) > 0.35 ? -1 : 0;
  const toolY = Math.sin(phase + 0.8) > 0.4 ? -1 : 0;
  const isBlinking = Math.sin(phase * 0.55) > 0.965;
  const facing = (npc.facing === -1 || npc.facing === 'west') ? -1 : 1;

  ctx.save();
  ctx.imageSmoothingEnabled = false;

  // 1. Grounded elliptical contact shadow
  drawContactShadow(ctx, groundX, groundY, NPC_RENDER_HEIGHT_PX, highlighted);

  // 2. Unique Camp Pixel-Art Sprite (fallback to procedural rig only while image loads)
  const spriteEntry = getLoadedNpcSprite(npc);
  if (spriteEntry) {
    const { img, highlightCanvas } = spriteEntry;
    const drawH = Math.round(NPC_RENDER_HEIGHT_PX * 1.06);
    const drawW = Math.max(24, Math.round(drawH * (img.naturalWidth / Math.max(1, img.naturalHeight))));
    const drawX = Math.round(-drawW / 2);
    const drawY = Math.round(-drawH + 4 + breathY);

    ctx.save();
    ctx.translate(groundX, groundY);
    ctx.scale(facing, 1);
    ctx.imageSmoothingEnabled = false;

    // Crisp 1px golden interact silhouette outline when nearby or hovered
    if (highlighted && highlightCanvas) {
      ctx.save();
      ctx.globalAlpha = 0.85;
      ctx.drawImage(highlightCanvas, drawX - 1, drawY, drawW, drawH);
      ctx.drawImage(highlightCanvas, drawX + 1, drawY, drawW, drawH);
      ctx.drawImage(highlightCanvas, drawX, drawY - 1, drawW, drawH);
      ctx.drawImage(highlightCanvas, drawX, drawY + 1, drawW, drawH);
      ctx.restore();
    }

    ctx.drawImage(img, drawX, drawY, drawW, drawH);
    ctx.restore();

    const npcTopY = groundY - drawH + 4 + breathY;
    drawNpcLabel(ctx, npc, groundX, npcTopY, isNearby, isHovered, options);
    ctx.restore();
    return;
  }

  // 2b. Procedural fallback rig (only shown briefly before PNG finishes loading)
  ctx.save();
  ctx.translate(groundX, groundY);
  ctx.scale(facing, 1);

  const torsoTop = -17 * u + breathY;
  const torsoW = garb === 'smith_apron' ? 11.4 * u : 10.2 * u;
  const torsoH = 12.8 * u;
  const torsoX = -torsoW / 2;

  // --- Draped Back Cloak / Mantle (behind boots & torso for coat & robe) ---
  if (garb === 'merchant_coat' || garb === 'apothecary_robe') {
    const cloakX = torsoX - 1.9 * u;
    const cloakW = torsoW + 3.4 * u;
    const cloakH = 14.2 * u;
    outlinedRect(ctx, cloakX, torsoTop + 0.8 * u, cloakW, cloakH, secondary, outlineColor);
    px(ctx, cloakX + cloakW - 2.6 * u, torsoTop + 1.2 * u, 2.4 * u, cloakH - 1.2 * u, cloakDeep);
    px(ctx, cloakX + 0.4 * u, torsoTop + 1.0 * u, 2.0 * u, cloakH - 1.4 * u, primary);
    px(ctx, cloakX, torsoTop + cloakH - 1.0 * u, cloakW, 0.9 * u, trim);
  }

  // --- Boots & Lower Legs (strictly planted at y = 0, zero sway) ---
  const bootW = garb === 'smith_apron' ? 4.2 * u : 3.6 * u;
  const bootH = 4.6 * u;
  outlinedRect(ctx, -4.4 * u, -bootH, bootW, bootH, bootDark, outlineColor);
  px(ctx, -4.4 * u, -1.2 * u, bootW, 1.2 * u, bootDeep);
  px(ctx, -4.4 * u + bootW * 0.62, -bootH + u, bootW * 0.38, bootH - 2.2 * u, bootDeep);
  px(ctx, -4.1 * u, -bootH + u, bootW * 0.45, bootH - 2.2 * u, bootMid);
  px(ctx, -4.0 * u, -1.9 * u, bootW * 0.35, 0.7 * u, bootHi);
  px(ctx, -4.4 * u, -bootH, bootW, u, trim);
  px(ctx, -4.1 * u, -bootH, bootW * 0.35, 0.5 * u, trimHi);

  outlinedRect(ctx, 0.8 * u, -bootH, bootW, bootH, bootDark, outlineColor);
  px(ctx, 0.8 * u, -1.2 * u, bootW, 1.2 * u, bootDeep);
  px(ctx, 0.8 * u + bootW * 0.62, -bootH + u, bootW * 0.38, bootH - 2.2 * u, bootDeep);
  px(ctx, 1.1 * u, -bootH + u, bootW * 0.45, bootH - 2.2 * u, bootMid);
  px(ctx, 1.2 * u, -1.9 * u, bootW * 0.35, 0.7 * u, bootHi);
  px(ctx, 0.8 * u, -bootH, bootW, u, trim);
  px(ctx, 1.1 * u, -bootH, bootW * 0.35, 0.5 * u, trimHi);

  // --- Torso / Garb (4-tone shading + deep collar/apron folds) ---
  if (garb === 'apothecary_robe') {
    // Flowing layered robe skirt
    outlinedRect(ctx, torsoX - 1.2 * u, torsoTop + 5 * u, torsoW + 2.4 * u, 8.2 * u, secondary, outlineColor);
    px(ctx, torsoX + torsoW - 1.6 * u, torsoTop + 5.4 * u, 2.4 * u, 7.2 * u, cloakDeep);
    px(ctx, torsoX - 0.5 * u, torsoTop + 5.5 * u, torsoW * 0.52, 6.8 * u, primary);
    px(ctx, torsoX - 0.3 * u, torsoTop + 5.8 * u, torsoW * 0.22, 6.0 * u, primaryHi);
    px(ctx, torsoX - 1.2 * u, torsoTop + 12 * u, torsoW + 2.4 * u, 1.2 * u, trim);

    // Upper tunic
    outlinedRect(ctx, torsoX, torsoTop, torsoW, 6.8 * u, primary, outlineColor);
    px(ctx, torsoX + 0.6 * u, torsoTop + 0.5 * u, torsoW * 0.4, 5.5 * u, primaryHi);
    px(ctx, torsoX + torsoW * 0.68, torsoTop + 0.5 * u, torsoW * 0.28, 5.5 * u, secondary);

    // Front herbalist tabard / apron (4 tones)
    outlinedRect(ctx, -2.4 * u, torsoTop + 1.5 * u, 4.8 * u, 10.2 * u, apronOrRobe, OUTLINE);
    px(ctx, -2.0 * u, torsoTop + 2 * u, 1.6 * u, 8.8 * u, apronHi);
    px(ctx, 0.9 * u, torsoTop + 2 * u, 1.3 * u, 9.2 * u, apronShadow);
    px(ctx, 1.4 * u, torsoTop + 6.5 * u, 0.9 * u, 4.9 * u, apronDeep);
    // Belt & potion bandolier vials
    px(ctx, torsoX, torsoTop + 5.2 * u, torsoW, 1.4 * u, '#3b2618');
    px(ctx, -1.2 * u, torsoTop + 5.1 * u, 2.4 * u, 1.6 * u, trimHi);
    px(ctx, -3.2 * u, torsoTop + 3 * u, 1.4 * u, 2 * u, '#38bdf8');
    px(ctx, -3.1 * u, torsoTop + 3.2 * u, 0.5 * u, 0.8 * u, '#f8fafc');
    px(ctx, 1.8 * u, torsoTop + 3 * u, 1.4 * u, 2 * u, '#ef4444');
    px(ctx, 1.9 * u, torsoTop + 3.2 * u, 0.5 * u, 0.8 * u, '#f8fafc');
  } else if (garb === 'smith_apron') {
    // Broad tunic + heavy leather forge apron
    outlinedRect(ctx, torsoX, torsoTop, torsoW, 11.6 * u, primary, outlineColor);
    px(ctx, torsoX + 0.8 * u, torsoTop + 0.6 * u, torsoW * 0.35, 5 * u, primaryHi);
    px(ctx, torsoX + torsoW * 0.65, torsoTop + 0.6 * u, torsoW * 0.3, 10 * u, secondary);
    px(ctx, torsoX + torsoW * 0.78, torsoTop + 4.5 * u, torsoW * 0.18, 6.2 * u, cloakDeep);

    // Heavy leather apron (4 tones)
    outlinedRect(ctx, -4.0 * u, torsoTop + 1.4 * u, 8.0 * u, 10.6 * u, apronOrRobe, OUTLINE);
    px(ctx, -3.5 * u, torsoTop + 1.8 * u, 2.8 * u, 9.6 * u, apronHi);
    px(ctx, 1.2 * u, torsoTop + 1.8 * u, 2.4 * u, 9.6 * u, apronShadow);
    px(ctx, 2.2 * u, torsoTop + 5.2 * u, 1.5 * u, 6.5 * u, apronDeep);
    px(ctx, -3.6 * u, torsoTop + 10.8 * u, 7.2 * u, 1.0 * u, apronDeep);
    // Straps & brass rivets
    px(ctx, -3.4 * u, torsoTop + 0.2 * u, 1.4 * u, 2.2 * u, trim);
    px(ctx, 2.0 * u, torsoTop + 0.2 * u, 1.4 * u, 2.2 * u, trim);
    px(ctx, -4.0 * u, torsoTop + 5.5 * u, 8.0 * u, 1.3 * u, '#2b1e16');
    px(ctx, -1.0 * u, torsoTop + 5.4 * u, 2.0 * u, 1.5 * u, trimHi);
  } else {
    // merchant_coat: tailored coat with lapels, gold buttons & cross-body satchel (4 tones)
    outlinedRect(ctx, torsoX, torsoTop, torsoW, torsoH, secondary, outlineColor);
    px(ctx, torsoX + torsoW * 0.72, torsoTop + 0.8 * u, torsoW * 0.24, torsoH - 1.4 * u, cloakDeep);
    px(ctx, torsoX + 0.6 * u, torsoTop + 0.6 * u, torsoW * 0.62, torsoH - 1.4 * u, primary);
    px(ctx, torsoX + 0.8 * u, torsoTop + 0.8 * u, torsoW * 0.25, torsoH - 2 * u, primaryHi);
    // Coat trim & gold buttons
    px(ctx, -0.7 * u, torsoTop + 1.2 * u, 1.4 * u, torsoH - 2 * u, trim);
    px(ctx, -0.4 * u, torsoTop + 2.2 * u, 0.9 * u, 0.9 * u, trimHi);
    px(ctx, -0.4 * u, torsoTop + 4.4 * u, 0.9 * u, 0.9 * u, trimHi);
    px(ctx, -0.4 * u, torsoTop + 6.6 * u, 0.9 * u, 0.9 * u, trimHi);
    // Cross-body satchel strap & hip pouch
    px(ctx, -torsoW * 0.38, torsoTop + 1 * u, 1.5 * u, 6.5 * u, apronOrRobe);
    outlinedRect(ctx, 2.2 * u, torsoTop + 6.2 * u, 3.6 * u, 4.2 * u, apronOrRobe, OUTLINE);
    px(ctx, 2.4 * u, torsoTop + 9.2 * u, 3.2 * u, 1.0 * u, apronDeep);
    px(ctx, 3.4 * u, torsoTop + 7.4 * u, 1.2 * u, 1.2 * u, trimHi);
  }

  // --- Back/Off-Hand Arm (grounded breath only, no horizontal wobble) ---
  const armY = torsoTop + 1.4 * u;
  outlinedRect(ctx, -torsoW / 2 - 2.6 * u, armY, 2.6 * u, 7.0 * u, primary, outlineColor);
  px(ctx, -torsoW / 2 - 2.3 * u, armY + 0.4 * u, 1.0 * u, 5.8 * u, primaryHi);
  outlinedRect(ctx, -torsoW / 2 - 2.4 * u, armY + 6.4 * u, 2.2 * u, 2.2 * u, skin, OUTLINE);
  px(ctx, -torsoW / 2 - 1.2 * u, armY + 7.5 * u, 0.9 * u, 0.9 * u, skinShadow);

  // --- Front/Main-Hand Arm & Role Tool ---
  const mainArmX = torsoW / 2;
  const mainArmY = torsoTop + 1.4 * u;
  const mainSleeveColor = garb === 'smith_apron' ? skin : primary;
  outlinedRect(
    ctx,
    mainArmX,
    mainArmY,
    2.7 * u,
    garb === 'smith_apron' ? 6.4 * u : 7.0 * u,
    mainSleeveColor,
    outlineColor
  );
  px(
    ctx,
    mainArmX + 1.6 * u,
    mainArmY + 0.5 * u,
    0.9 * u,
    garb === 'smith_apron' ? 5.2 * u : 5.8 * u,
    garb === 'smith_apron' ? skinShadow : secondary
  );
  outlinedRect(ctx, mainArmX + 0.2 * u, mainArmY + 6.2 * u + toolY, 2.3 * u, 2.2 * u, skin, OUTLINE);

  if (garb === 'smith_apron') {
    // Forged smithing hammer with 1px specular edge
    const hx = mainArmX + 1.6 * u;
    const hy = mainArmY + 2.2 * u + toolY;
    outlinedRect(ctx, hx, hy, 1.4 * u, 6.4 * u, '#734a2b', OUTLINE);
    px(ctx, hx + 0.8 * u, hy + 0.4 * u, 0.5 * u, 5.6 * u, '#4a2e18');
    outlinedRect(ctx, hx - 1.6 * u, hy - 2.4 * u, 4.6 * u, 2.8 * u, '#64748b', OUTLINE);
    px(ctx, hx - 1.4 * u, hy - 0.5 * u, 4.2 * u, 0.8 * u, '#334155');
    px(ctx, hx - 1.2 * u, hy - 2.1 * u, 3.8 * u, 1.0 * u, '#cbd5e1');
    px(ctx, hx - 1.2 * u, hy - 2.3 * u, 2.6 * u, 1, '#f8fafc');
  } else if (garb === 'apothecary_robe') {
    // Glowing alchemical vial with glass highlight & cork rim
    const vx = mainArmX + 0.6 * u;
    const vy = mainArmY + 4.2 * u + toolY;
    const glow = Math.sin(phase * 1.8) > 0 ? '#6ee7b7' : '#34d399';
    outlinedRect(ctx, vx, vy, 2.8 * u, 3.4 * u, '#059669', OUTLINE);
    px(ctx, vx + 0.5 * u, vy + 0.7 * u, 1.6 * u, 1.9 * u, glow);
    px(ctx, vx + 0.3 * u, vy + 0.4 * u, 1, 2.1 * u, '#f8fafc');
    px(ctx, vx + 0.6 * u, vy - 0.9 * u, 1.6 * u, 0.9 * u, '#94a3b8');
    px(ctx, vx + 0.8 * u, vy - 1.6 * u, 1.2 * u, 0.8 * u, '#b45309');
  } else {
    // Merchant ledger / parchment scroll with wax seal & ribbon
    const lx = mainArmX + 0.4 * u;
    const ly = mainArmY + 4.4 * u + toolY;
    outlinedRect(ctx, lx, ly, 3.5 * u, 4.1 * u, '#fef3c7', OUTLINE);
    px(ctx, lx + 2.4 * u, ly + 0.3 * u, 0.9 * u, 3.5 * u, '#fde68a');
    px(ctx, lx + 0.6 * u, ly + 0.9 * u, 2.0 * u, 0.5 * u, '#94a3b8');
    px(ctx, lx + 0.6 * u, ly + 1.8 * u, 1.6 * u, 0.5 * u, '#94a3b8');
    px(ctx, lx + 0.3 * u, ly + 2.8 * u, 2.9 * u, 0.6 * u, trim);
    px(ctx, lx + 1.2 * u, ly + 2.5 * u, 1.2 * u, 1.2 * u, '#dc2626');
    px(ctx, lx + 1.3 * u, ly + 2.6 * u, 1, 1, '#fca5a5');
  }

  // --- Layered Shoulder Pauldrons / Mantle Trim ---
  const pauldronLit = garb === 'smith_apron' ? hoodHi : primaryHi;
  const pauldronFace = garb === 'smith_apron' ? hoodOrHelm : primary;
  const pauldronUnder = garb === 'smith_apron' ? hoodDeep : secondary;
  drawShoulderPauldron(
    ctx,
    torsoX - 2.6 * u,
    torsoTop - 0.1 * u,
    3.4 * u,
    2.8 * u,
    pauldronLit,
    pauldronFace,
    pauldronUnder,
    trim,
    outlineColor
  );
  drawShoulderPauldron(
    ctx,
    torsoX + torsoW - 0.6 * u,
    torsoTop - 0.1 * u,
    3.5 * u,
    2.8 * u,
    pauldronLit,
    pauldronFace,
    pauldronUnder,
    trim,
    outlineColor
  );

  // --- Under-Chin / Collar Deep Shadow ---
  px(ctx, -3.2 * u, torsoTop - 0.2 * u, 6.4 * u, 1.1 * u, skinDeep);

  // --- Head & RO-Style Face (y: -27.5..-17 units) ---
  const headW = 9.4 * u;
  const headH = 9.0 * u;
  const headX = -headW / 2;
  const headY = torsoTop - headH + 0.6 * u;

  outlinedRect(ctx, headX, headY, headW, headH, skin, outlineColor);
  // 4-tone cheek & chin shadow
  px(ctx, headX + 0.6 * u, headY + headH - 1.8 * u, headW - 1.2 * u, 1.6 * u, skinShadow);
  px(ctx, headX + 1.2 * u, headY + headH - 0.8 * u, headW - 2.4 * u, 0.8 * u, skinDeep);

  // RO-style expressive vertical eyes
  const eyeY = headY + 4.4 * u;
  if (isBlinking) {
    px(ctx, -2.5 * u, eyeY + 0.8 * u, 1.8 * u, 0.7 * u, OUTLINE);
    px(ctx, 1.1 * u, eyeY + 0.8 * u, 1.8 * u, 0.7 * u, OUTLINE);
  } else {
    px(ctx, -2.4 * u, eyeY, 1.5 * u, 2.2 * u, OUTLINE);
    px(ctx, -2.2 * u, eyeY + 0.3 * u, 0.7 * u, 0.7 * u, '#ffffff');
    px(ctx, 1.2 * u, eyeY, 1.5 * u, 2.2 * u, OUTLINE);
    px(ctx, 1.4 * u, eyeY + 0.3 * u, 0.7 * u, 0.7 * u, '#ffffff');
  }

  // Hair bangs & side locks (with highlight & deep shadow)
  px(ctx, headX, headY, headW, 2.4 * u, hair);
  px(ctx, headX + 0.8 * u, headY + 0.4 * u, headW * 0.45, 0.9 * u, hairHi);
  px(ctx, headX, headY + 2.0 * u, 1.5 * u, 3.4 * u, hair);
  px(ctx, headX + headW - 1.5 * u, headY + 2.0 * u, 1.5 * u, 3.2 * u, hairDeep);

  // --- Garb-Specific Headwear (4-tone with hoodDeep underside) ---
  if (garb === 'apothecary_robe') {
    // Pointed draped alchemist hood
    outlinedRect(ctx, headX - 1.0 * u, headY - 2.6 * u, headW + 2.0 * u, 4.4 * u, hoodOrHelm, outlineColor);
    outlinedRect(ctx, headX + 1.0 * u, headY - 4.8 * u, headW - 2.4 * u, 2.6 * u, hoodHi, outlineColor);
    px(ctx, headX - 0.8 * u, headY + 0.2 * u, headW + 1.6 * u, 1.0 * u, hoodDeep);
    px(ctx, headX - 0.8 * u, headY + 1.0 * u, headW + 1.6 * u, 1.0 * u, trim);
  } else if (garb === 'smith_apron') {
    // Forged brow-guard / smith headband
    outlinedRect(ctx, headX - 0.5 * u, headY - 1.2 * u, headW + 1.0 * u, 2.8 * u, hoodOrHelm, outlineColor);
    px(ctx, headX + 0.4 * u, headY - 0.8 * u, headW - 0.8 * u, 1.0 * u, hoodHi);
    px(ctx, headX - 0.3 * u, headY + 0.8 * u, headW + 0.6 * u, 0.7 * u, hoodDeep);
    px(ctx, -1.0 * u, headY - 0.6 * u, 2.0 * u, 1.6 * u, trim);
  } else {
    // Merchant beret / cap with trim & plume
    outlinedRect(ctx, headX - 0.8 * u, headY - 2.2 * u, headW + 1.6 * u, 3.2 * u, hoodOrHelm, outlineColor);
    px(ctx, headX + 0.4 * u, headY - 1.8 * u, headW * 0.6, 1.2 * u, hoodHi);
    px(ctx, headX - 0.6 * u, headY - 0.2 * u, headW + 1.2 * u, 0.7 * u, hoodDeep);
    px(ctx, headX - 0.8 * u, headY + 0.4 * u, headW + 1.6 * u, 0.9 * u, trim);
    // Feather plume
    outlinedRect(ctx, headX - 2.2 * u, headY - 4.2 * u, 2.0 * u, 3.0 * u, trimHi, OUTLINE);
    px(ctx, headX - 1.8 * u, headY - 3.8 * u, 0.7 * u, 1.8 * u, '#fef9c3');
  }

  ctx.restore();

  // 3. Overhead Role Nameplate & Interact Badge
  const npcTopY = groundY - NPC_RENDER_HEIGHT_PX + breathY;
  drawNpcLabel(ctx, npc, groundX, npcTopY, isNearby, isHovered, options);

  ctx.restore();
}
