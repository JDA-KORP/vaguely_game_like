/**
 * Toggleable PixiJS v8 Bone & Socket Rig Debug Overlay
 *
 * Draws over the active character so frame-by-frame alignment can be verified:
 * - Color-coded bone hierarchy links (`root -> pelvis -> torso -> head/arms`, `pelvis -> legs`)
 * - Joint pivot crosshairs on every bone origin
 * - Socket anchor markers + layer-coded labels (`[B]`, `[M]`, `[F]`, plus `*` when texture override is active)
 * - Active `(buildId, animName, frameIndex)` header badge
 */

import { Container, Graphics, Text, TextStyle } from 'pixi.js';
import {
  EQUIPMENT_SLOT_IDS,
  RIG_BONE_IDS,
  RIG_BONE_LINKS,
  type BoneId,
  type EquipmentSlotId,
  type SocketLayer,
} from './types';
import type { CharacterRigController } from './CharacterRigController';

export interface RigDebugOverlayOptions {
  /** Initial visibility state (default: false). */
  enabled?: boolean;
  /** Show text labels for sockets (default: true). */
  showSocketLabels?: boolean;
  /** Show bone link lines (default: true). */
  showBoneLinks?: boolean;
  /** Show joint crosshairs (default: true). */
  showJointCrosshairs?: boolean;
}

const LAYER_COLORS: Readonly<Record<SocketLayer, number>> = Object.freeze({
  back: 0xa78bfa,
  mid: 0xfbbf24,
  front: 0x34d399,
});

const LAYER_TAG: Readonly<Record<SocketLayer, string>> = Object.freeze({
  back: 'B',
  mid: 'M',
  front: 'F',
});

/** Deterministic label offsets in screen pixels so co-located sockets stay legible. */
const SOCKET_LABEL_OFFSETS: Readonly<Record<EquipmentSlotId, readonly [dx: number, dy: number]>> = Object.freeze({
  head: [18, -14],
  chest: [28, -4],
  mantle: [-64, -10],
  sleeve_l: [-68, 4],
  sleeve_r: [24, 6],
  shield: [-66, 16],
  weapon: [22, 16],
});

function getBoneLinkColor(child: BoneId): number {
  if (child === 'upper_arm_l' || child === 'forearm_l' || child === 'hand_l') return 0x38bdf8;
  if (child === 'upper_arm_r' || child === 'forearm_r' || child === 'hand_r') return 0xfb7185;
  if (child === 'leg_l' || child === 'leg_r') return 0x4ade80;
  return 0xfbbf24;
}

export class RigDebugOverlay {
  public readonly container: Container;
  private readonly gfx: Graphics;
  private readonly headerText: Text;
  private readonly missingTagText: Text;
  private readonly socketTexts: Record<EquipmentSlotId, Text>;
  private readonly bonePositions: Record<BoneId, { x: number; y: number }>;

  private _enabled: boolean;
  public showSocketLabels: boolean;
  public showBoneLinks: boolean;
  public showJointCrosshairs: boolean;

  constructor(options: RigDebugOverlayOptions = {}) {
    this._enabled = Boolean(options.enabled);
    this.showSocketLabels = options.showSocketLabels !== false;
    this.showBoneLinks = options.showBoneLinks !== false;
    this.showJointCrosshairs = options.showJointCrosshairs !== false;

    this.container = new Container();
    this.container.label = 'rig-debug-overlay';
    this.container.visible = this._enabled;

    this.gfx = new Graphics();
    this.container.addChild(this.gfx);

    const headerStyle = new TextStyle({
      fontFamily: 'ui-monospace, JetBrains Mono, Consolas, monospace',
      fontSize: 10,
      fontWeight: '700',
      fill: 0xf8fafc,
      stroke: { color: 0x090b10, width: 3 },
    });
    this.headerText = new Text({ text: '', style: headerStyle });
    this.headerText.anchor.set(0.5, 1);
    this.container.addChild(this.headerText);

    const missingStyle = new TextStyle({
      fontFamily: 'ui-monospace, JetBrains Mono, Consolas, monospace',
      fontSize: 9,
      fontWeight: '700',
      fill: 0xfca5a5,
      stroke: { color: 0x450a0a, width: 3 },
    });
    this.missingTagText = new Text({ text: '', style: missingStyle });
    this.missingTagText.anchor.set(0.5, 1);
    this.missingTagText.visible = false;
    this.container.addChild(this.missingTagText);

    const socketTextsMutable = {} as Record<EquipmentSlotId, Text>;
    for (const slotId of EQUIPMENT_SLOT_IDS) {
      const style = new TextStyle({
        fontFamily: 'ui-monospace, JetBrains Mono, Consolas, monospace',
        fontSize: 9,
        fontWeight: '700',
        fill: 0xffffff,
        stroke: { color: 0x090b10, width: 2.5 },
      });
      const txt = new Text({ text: slotId, style });
      txt.anchor.set(0, 0.5);
      this.container.addChild(txt);
      socketTextsMutable[slotId] = txt;
    }
    this.socketTexts = socketTextsMutable;

    const bonePosInit = {} as Record<BoneId, { x: number; y: number }>;
    for (const boneId of RIG_BONE_IDS) {
      bonePosInit[boneId] = { x: 0, y: 0 };
    }
    this.bonePositions = bonePosInit;
  }

  public get enabled(): boolean {
    return this._enabled;
  }

  public set enabled(val: boolean) {
    this.setEnabled(val);
  }

  public setEnabled(val: boolean): void {
    this._enabled = Boolean(val);
    this.container.visible = this._enabled;
    if (!this._enabled) {
      this.gfx.clear();
    }
  }

  public toggle(): boolean {
    this.setEnabled(!this._enabled);
    return this._enabled;
  }

  /**
   * Recomputes bone links, joint crosshairs, and socket labels directly in `this.container`'s
   * coordinate space so the overlay stays locked to the active character at any zoom/flip.
   */
  public update(
    rig: CharacterRigController | null,
    missingKeys: readonly string[] = [],
    modeTag: 'RIG' | 'LEGACY' = 'RIG',
  ): void {
    if (!this._enabled || !rig) {
      this.container.visible = false;
      return;
    }
    this.container.visible = true;

    const g = this.gfx;
    g.clear();

    // Ensure rig transforms are up to date before sampling global -> overlay-local positions
    const snap = rig.getRuntimeSnapshot();
    const space = this.container;

    for (const boneId of RIG_BONE_IDS) {
      const p = rig.getBonePosition(boneId, space);
      this.bonePositions[boneId].x = p.x;
      this.bonePositions[boneId].y = p.y;
    }

    // 1. Bone links (root -> pelvis -> torso -> head / arms, pelvis -> legs)
    if (this.showBoneLinks) {
      for (const [parentId, childId] of RIG_BONE_LINKS) {
        const a = this.bonePositions[parentId];
        const b = this.bonePositions[childId];
        const color = getBoneLinkColor(childId);
        // Dark contrast shadow line
        g.moveTo(a.x, a.y).lineTo(b.x, b.y).stroke({ color: 0x090b10, width: 3.4, alpha: 0.78 });
        // Colored bone link
        g.moveTo(a.x, a.y).lineTo(b.x, b.y).stroke({ color, width: 1.6, alpha: 0.95 });
      }
    }

    // 2. Joint crosshairs at every bone pivot
    if (this.showJointCrosshairs) {
      for (const boneId of RIG_BONE_IDS) {
        const p = this.bonePositions[boneId];
        const isRoot = boneId === 'root';
        const isTorso = boneId === 'torso' || boneId === 'pelvis';
        const arm = isRoot ? 6 : isTorso ? 4.5 : 3.5;
        const col = isRoot ? 0xfef08a : getBoneLinkColor(boneId);

        // Dark outline crosshair
        g.moveTo(p.x - arm - 1, p.y)
          .lineTo(p.x + arm + 1, p.y)
          .moveTo(p.x, p.y - arm - 1)
          .lineTo(p.x, p.y + arm + 1)
          .stroke({ color: 0x090b10, width: 2.6, alpha: 0.85 });

        // Crisp colored joint crosshair
        g.moveTo(p.x - arm, p.y)
          .lineTo(p.x + arm, p.y)
          .moveTo(p.x, p.y - arm)
          .lineTo(p.x, p.y + arm)
          .stroke({ color: col, width: 1.2, alpha: 1 });

        if (isRoot) {
          g.poly([p.x, p.y - 5, p.x + 5, p.y, p.x, p.y + 5, p.x - 5, p.y], true).stroke({
            color: 0xfef08a,
            width: 1.3,
            alpha: 0.95,
          });
        } else {
          g.circle(p.x, p.y, 1.8).fill({ color: col, alpha: 1 });
        }
      }
    }

    // 3. Socket crosshairs, leader lines, and layer-coded labels
    const flipSign = snap.flipX ? -1 : 1;
    for (const slotId of EQUIPMENT_SLOT_IDS) {
      const sp = rig.getSocketPosition(slotId, space);
      const layer = snap.slotLayers[slotId] ?? 'mid';
      const col = LAYER_COLORS[layer];
      const hasOverride = Boolean(snap.activeSlotOverrides[slotId]);
      const isEquipped = Boolean(snap.equippedSlots[slotId]);

      // Diamond socket anchor marker
      const r = isEquipped ? 3.5 : 2.5;
      g.poly([sp.x, sp.y - r, sp.x + r, sp.y, sp.x, sp.y + r, sp.x - r, sp.y], true)
        .fill({ color: 0x090b10, alpha: 0.72 })
        .stroke({ color: col, width: hasOverride ? 1.8 : 1.2, alpha: 0.96 });

      const txt = this.socketTexts[slotId];
      if (this.showSocketLabels) {
        const [baseDx, baseDy] = SOCKET_LABEL_OFFSETS[slotId];
        const lx = Math.round(sp.x + baseDx * flipSign);
        const ly = Math.round(sp.y + baseDy);

        // Thin leader line from socket pivot to label anchor
        g.moveTo(sp.x, sp.y).lineTo(lx, ly).stroke({ color: col, width: 0.9, alpha: 0.55 });

        const tag = LAYER_TAG[layer];
        const ovrTag = hasOverride ? '*' : '';
        const eqMark = isEquipped ? '' : '·';
        const nextText = `${slotId}[${tag}]${ovrTag}${eqMark}`;
        if (txt.text !== nextText) {
          txt.text = nextText;
        }
        txt.style.fill = col;
        txt.anchor.set(baseDx * flipSign < 0 ? 1 : 0, 0.5);
        txt.position.set(lx + (baseDx * flipSign < 0 ? -2 : 2), ly);
        txt.visible = true;
      } else {
        txt.visible = false;
      }
    }

    // 4. Active frame inspection header & missing-asset tag above head joint
    const headPos = this.bonePositions.head;
    const header = `${snap.buildId} · ${snap.animName} #${snap.frameIndex} · ${snap.flipX ? 'L' : 'R'} · [${modeTag}]`;
    if (this.headerText.text !== header) {
      this.headerText.text = header;
    }
    this.headerText.position.set(Math.round(headPos.x), Math.round(headPos.y - 26));
    this.headerText.visible = true;

    if (missingKeys.length > 0) {
      const preview = missingKeys.slice(0, 2).join(' ');
      const suffix = missingKeys.length > 2 ? ` +${missingKeys.length - 2}` : '';
      const tag = `MISSING: ${preview}${suffix}`;
      if (this.missingTagText.text !== tag) {
        this.missingTagText.text = tag;
      }
      this.missingTagText.position.set(Math.round(headPos.x), Math.round(headPos.y - 39));
      this.missingTagText.visible = true;
    } else {
      this.missingTagText.visible = false;
    }
  }

  public destroy(): void {
    this.container.destroy({ children: true });
  }
}
