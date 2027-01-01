/**
 * Hero Sheet Body-Part Crop Configuration (Single Source of Truth)
 *
 * Defines deterministic, joint-pivot-aligned crop regions with slight seam overlap
 * for extracting real pixel-art body parts (`head`, `torso`, `arm_l`, `arm_r`,
 * `leg_l`, `leg_r`) from existing `arena/assets/sprites/heroes/*_strip6.webp` and
 * `*_back_strip6.webp` source sheets.
 *
 * Used by:
 *   1. Offline one-time slicing tool (`scripts/slice-hero-parts.mjs`) to generate
 *      lossless cropped `.webp` part assets in `arena/assets/sprites/heroes/parts/`.
 *   2. Runtime `HeroRigBridge` (`heroRigAdapter.ts`) to bind those real cropped
 *      part textures with exact joint-aligned pixel pivots and rest-angle calibration.
 */

import type { BoneId, LegacyHeroSpec } from './types';

export const HERO_BODY_PART_IDS = ['head', 'torso', 'arm_l', 'arm_r', 'leg_l', 'leg_r'] as const;
export type HeroBodyPartId = (typeof HERO_BODY_PART_IDS)[number];

export type HeroPartView = 'front' | 'back';

export const HERO_PART_TO_BONE: Readonly<Record<HeroBodyPartId, BoneId>> = Object.freeze({
  head: 'head',
  torso: 'torso',
  arm_l: 'upper_arm_l',
  arm_r: 'upper_arm_r',
  leg_l: 'leg_l',
  leg_r: 'leg_r',
});

export interface HeroPartCropRegion {
  /** Source strip frame index (0 = idle). */
  sourceFrameIndex: number;
  /** Crop rectangle inside normalized rig-right (+X) 160x160 frame space. */
  x: number;
  y: number;
  w: number;
  h: number;
  /** Joint-aligned pivot inside the cropped image (in texture pixels). */
  pivotX: number;
  pivotY: number;
  /** Overlap margin (px) extending across neighboring joint seams to prevent rotation gaps. */
  overlapPx: number;
  /** Optional clip polygon in normalized 160x160 frame coordinates masking out adjacent limbs. */
  clipPolygon: ReadonlyArray<readonly [x: number, y: number]>;
}

export interface HeroViewCropSpec {
  buildId: string;
  view: HeroPartView;
  frameSizePx: number;
  sourceBaseFlip: boolean;
  parts: Record<HeroBodyPartId, HeroPartCropRegion>;
}

export type HeroPartCropManifest = Record<string, Record<HeroPartView, HeroViewCropSpec>>;

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function makeRect(x0: number, y0: number, x1: number, y1: number, maxSize: number) {
  const rx0 = clamp(Math.floor(x0), 0, maxSize - 2);
  const ry0 = clamp(Math.floor(y0), 0, maxSize - 2);
  const rx1 = clamp(Math.ceil(x1), rx0 + 2, maxSize);
  const ry1 = clamp(Math.ceil(y1), ry0 + 2, maxSize);
  return { x: rx0, y: ry0, w: rx1 - rx0, h: ry1 - ry0 };
}

function computeViewCropSpec(
  buildId: string,
  spec: LegacyHeroSpec,
  view: HeroPartView,
  frameSizePx = 160,
  groundFracY = 0.93,
): HeroViewCropSpec {
  const isBack = view === 'back';
  const baseFlip = Boolean(spec.baseFlip);
  const groundY = frameSizePx * groundFracY;

  const clip = spec.bodyClip ?? {};
  const torsoW = clip.torsoW ?? 30;
  const shoulderW = clip.shoulderW ?? 42;
  const neckOff = clip.neckOff ?? -25;
  const waistOff = clip.waistOff ?? 26;
  const torsoHeight = Math.max(24, Math.abs(waistOff - neckOff));
  const shoulderHalfWidth = Math.max(11, shoulderW * 0.37);
  const hipHalfWidth = Math.max(6, torsoW * 0.24);
  const torsoHalfW = Math.max(11, torsoW * 0.5);

  const headAnchor = (isBack && spec.backHeadAnchors?.[0]) || spec.headAnchors?.[0] || { fx: 0.5, fy: 0.17 };
  const torsoAnchor = (isBack && spec.backTorsoAnchors?.[0]) || spec.torsoAnchors?.[0] || { fx: 0.5, fy: 0.4 };
  const handPair = (isBack && spec.backHandAnchors?.[0]) || spec.handAnchors?.[0] || {};

  const toNormX = (fx: number) => (baseFlip ? 1 - fx : fx) * frameSizePx;
  const toNormY = (fy: number) => fy * frameSizePx;

  const headX = toNormX(headAnchor.fx);
  const headY = toNormY(headAnchor.fy);
  const torsoX = toNormX(torsoAnchor.fx);
  const torsoY = toNormY(torsoAnchor.fy);
  const pelvisX = torsoX;
  const pelvisY = torsoY + torsoHeight * 0.44;
  const shY = pelvisY - torsoHeight * 0.84;
  const shLX = pelvisX - shoulderHalfWidth;
  const shRX = pelvisX + shoulderHalfWidth;

  const mainHandX = toNormX(handPair.main?.fx ?? (baseFlip ? 0.32 : 0.68));
  const mainHandY = toNormY(handPair.main?.fy ?? 0.5);
  const offHandX = toNormX(handPair.off?.fx ?? (baseFlip ? 0.66 : 0.34));
  const offHandY = toNormY(handPair.off?.fy ?? 0.52);

  // Screen-left arm corresponds to off-hand on front view (and left side of back view)
  const leftHandX = Math.min(offHandX, shLX + 2);
  const leftHandY = offHandY;
  const rightHandX = Math.max(mainHandX, shRX - 2);
  const rightHandY = mainHandY;

  const overlapPx = 4;

  // 1. HEAD (top of hair down to neck + tight collar overlap, excluding shoulder caps)
  const headBottomY = Math.round(shY + 3);
  const headNeckW = Math.round(Math.min(12, torsoHalfW * 0.65));
  const headRect = makeRect(headX - 24, 8, headX + 24, headBottomY, frameSizePx);
  const headPoly: ReadonlyArray<readonly [number, number]> = [
    [headRect.x, headRect.y],
    [headRect.x + headRect.w, headRect.y],
    [headRect.x + headRect.w, Math.round(shY - 6)],
    [Math.round(headX + headNeckW), headBottomY],
    [Math.round(headX - headNeckW), headBottomY],
    [headRect.x, Math.round(shY - 6)],
  ];

  // 2. TORSO (collar overlap down to tunic skirt hem, tightly masking out hanging arms at shoulder seams)
  const torsoTopY = Math.round(shY - 4);
  const torsoBotY = Math.round(Math.min(groundY - 44, pelvisY + 9));
  const torsoInnerL = Math.round(Math.max(shLX + 2, pelvisX - torsoHalfW - 1));
  const torsoInnerR = Math.round(Math.min(shRX - 2, pelvisX + torsoHalfW + 1));
  const torsoRect = makeRect(
    torsoInnerL - 4,
    torsoTopY,
    torsoInnerR + 4,
    torsoBotY,
    frameSizePx,
  );
  const torsoPoly: ReadonlyArray<readonly [number, number]> = [
    [torsoInnerL + 1, torsoTopY],
    [torsoInnerR - 1, torsoTopY],
    [torsoInnerR, Math.round(shY + 12)],
    [Math.round(pelvisX + torsoHalfW + 2), torsoBotY],
    [Math.round(pelvisX - torsoHalfW - 2), torsoBotY],
    [torsoInnerL, Math.round(shY + 12)],
  ];

  // 3. ARM_L (screen-left shoulder & arm with +4px shoulder overlap, cleanly outside torso & thigh)
  const armLTopY = Math.round(shY - 7);
  const armLBotY = Math.round(Math.min(pelvisY + 12, Math.max(leftHandY + 10, shY + 42)));
  const armLRect = makeRect(
    Math.min(shLX - 18, leftHandX - 16),
    armLTopY,
    shLX + 5,
    armLBotY,
    frameSizePx,
  );
  const armLPoly: ReadonlyArray<readonly [number, number]> = [
    [armLRect.x, armLTopY],
    [Math.round(shLX + 4), armLTopY],
    [Math.round(shLX + 3), Math.round(shY + 13)],
    [Math.round(shLX - 2), Math.round(shY + 26)],
    [Math.round(Math.min(shLX - 3, leftHandX + 10)), armLBotY],
    [armLRect.x, armLBotY],
  ];

  // 4. ARM_R (screen-right shoulder & arm with +4px shoulder overlap, cleanly outside torso & thigh)
  const armRTopY = Math.round(shY - 7);
  const armRBotY = Math.round(Math.min(pelvisY + 10, Math.max(rightHandY + 10, shY + 40)));
  const armRRect = makeRect(
    shRX - 5,
    armRTopY,
    Math.max(shRX + 18, rightHandX + 18),
    armRBotY,
    frameSizePx,
  );
  const armRPoly: ReadonlyArray<readonly [number, number]> = [
    [Math.round(shRX - 4), armRTopY],
    [armRRect.x + armRRect.w, armRTopY],
    [armRRect.x + armRRect.w, armRBotY],
    [Math.round(Math.max(shRX + 2, rightHandX - 14)), armRBotY],
    [Math.round(shRX - 1), Math.round(shY + 24)],
    [Math.round(shRX - 3), Math.round(shY + 12)],
  ];

  // 5. LEG_L (left hip down to boot with upward overlap under tunic hem; notch out hanging left fist)
  const legTopY = Math.round(pelvisY - 2);
  const legLRect = makeRect(pelvisX - 42, legTopY, pelvisX + 2, frameSizePx, frameSizePx);
  const leftFistClearY = Math.round(Math.max(legTopY + 4, leftHandY + 10));
  const leftHipOuterX = Math.round(pelvisX - hipHalfWidth - 9);
  const legLPoly: ReadonlyArray<readonly [number, number]> = [
    [leftHipOuterX, legTopY],
    [Math.round(pelvisX + 2), legTopY],
    [Math.round(pelvisX + 1), Math.round(pelvisY + 18)],
    [Math.round(pelvisX + 2), frameSizePx],
    [legLRect.x, frameSizePx],
    [legLRect.x, leftFistClearY],
    [Math.round(Math.max(leftHipOuterX - 4, leftHandX + 9)), leftFistClearY],
  ];

  // 6. LEG_R (right hip down to boot with upward overlap under tunic hem; notch out hanging right fist)
  const legRRect = makeRect(pelvisX - 2, legTopY, pelvisX + 42, frameSizePx, frameSizePx);
  const rightFistClearY = Math.round(Math.max(legTopY + 4, rightHandY + 10));
  const rightHipOuterX = Math.round(pelvisX + hipHalfWidth + 9);
  const legRPoly: ReadonlyArray<readonly [number, number]> = [
    [Math.round(pelvisX - 2), legTopY],
    [rightHipOuterX, legTopY],
    [Math.round(Math.min(rightHipOuterX + 4, rightHandX - 9)), rightFistClearY],
    [legRRect.x + legRRect.w, rightFistClearY],
    [legRRect.x + legRRect.w, frameSizePx],
    [Math.round(pelvisX - 2), frameSizePx],
    [Math.round(pelvisX - 1), Math.round(pelvisY + 18)],
  ];

  return {
    buildId,
    view,
    frameSizePx,
    sourceBaseFlip: baseFlip,
    parts: {
      head: {
        sourceFrameIndex: 0,
        ...headRect,
        pivotX: Math.round((headX - headRect.x) * 10) / 10,
        pivotY: Math.round((headY - headRect.y) * 10) / 10,
        overlapPx,
        clipPolygon: headPoly,
      },
      torso: {
        sourceFrameIndex: 0,
        ...torsoRect,
        pivotX: Math.round((pelvisX - torsoRect.x) * 10) / 10,
        pivotY: Math.round((pelvisY - torsoRect.y) * 10) / 10,
        overlapPx,
        clipPolygon: torsoPoly,
      },
      arm_l: {
        sourceFrameIndex: 0,
        ...armLRect,
        pivotX: Math.round((shLX - armLRect.x) * 10) / 10,
        pivotY: Math.round((shY - armLRect.y) * 10) / 10,
        overlapPx,
        clipPolygon: armLPoly,
      },
      arm_r: {
        sourceFrameIndex: 0,
        ...armRRect,
        pivotX: Math.round((shRX - armRRect.x) * 10) / 10,
        pivotY: Math.round((shY - armRRect.y) * 10) / 10,
        overlapPx,
        clipPolygon: armRPoly,
      },
      leg_l: {
        sourceFrameIndex: 0,
        ...legLRect,
        pivotX: Math.round((pelvisX - hipHalfWidth - legLRect.x) * 10) / 10,
        pivotY: Math.round((pelvisY + 2 - legLRect.y) * 10) / 10,
        overlapPx,
        clipPolygon: legLPoly,
      },
      leg_r: {
        sourceFrameIndex: 0,
        ...legRRect,
        pivotX: Math.round((pelvisX + hipHalfWidth - legRRect.x) * 10) / 10,
        pivotY: Math.round((pelvisY + 2 - legRRect.y) * 10) / 10,
        overlapPx,
        clipPolygon: legRPoly,
      },
    },
  };
}

/**
 * Builds the complete front + back body-part crop manifest for every hero build
 * defined in `HERO_REF_SPECS`.
 */
export function buildHeroPartCropManifest(
  legacySpecs: Record<string, LegacyHeroSpec>,
  frameSizePx = 160,
  groundFracY = 0.93,
): HeroPartCropManifest {
  const manifest: HeroPartCropManifest = {};
  for (const [buildId, spec] of Object.entries(legacySpecs)) {
    manifest[buildId] = {
      front: computeViewCropSpec(buildId, spec, 'front', frameSizePx, groundFracY),
      back: computeViewCropSpec(buildId, spec, 'back', frameSizePx, groundFracY),
    };
  }
  return manifest;
}
