/**
 * Interactive Pixel-Trim Editor:
 * - Magic-Wand flood-fill erase (BFS with Euclidean RGB color tolerance)
 * - Manual Eraser brush (1x1 and 3x3) with Bresenham line interpolation
 * - Undo stack + Reset to un-trimmed sprite
 * - Auto-center / trim bounding-box
 * - Crisp magnified canvas renderer with optional 1px pixel-grid overlay
 */

import { cloneImageData, findConnectedComponents, rgbToHex } from './pipeline.js';

const MAX_UNDO = 40;

export class PixelEditor {
  constructor(canvas, callbacks) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.callbacks = callbacks;

    this.basePixels = null;     // Un-trimmed quantized ImageData
    this.workingPixels = null;  // User-trimmed ImageData
    this.displayPixels = null;  // Composed ImageData (outline + elemental tint)

    this.undoStack = [];
    this.tool = 'wand';         // 'wand' | 'eraser-1' | 'eraser-3'
    this.tolerance = 28;
    this.showGrid = true;
    this.speckThreshold = 15;
    this.autoPurge = false;

    this.isDrawing = false;
    this.strokeModified = false;
    this.strokeSnapshot = null;
    this.lastGridPos = null;
    this.hoverPos = null;

    this._offscreen = document.createElement('canvas');
    this._offscreenCtx = this._offscreen.getContext('2d');

    this._bindEvents();
  }

  loadBasePixels(imgData) {
    this.basePixels = cloneImageData(imgData);
    this.workingPixels = cloneImageData(imgData);
    this.undoStack = [];
    this._notifyChange();
  }

  setDisplayPixels(composedImgData) {
    this.displayPixels = composedImgData;
    this.render();
  }

  getWorkingPixels() {
    return this.workingPixels;
  }

  setTool(tool) {
    this.tool = tool;
    this.render();
  }

  setTolerance(val) {
    this.tolerance = Number(val);
  }

  setShowGrid(show) {
    this.showGrid = Boolean(show);
    this.render();
  }

  setSpeckThreshold(val) {
    this.speckThreshold = Number(val);
  }

  setAutoPurge(enabled) {
    this.autoPurge = Boolean(enabled);
  }

  /**
   * Analyzes 8-way connected components on the current trimmed workingPixels.
   */
  getComponentStats() {
    if (!this.workingPixels) {
      return { totalIslands: 0, strayIslands: 0, speckIslands: 0, largestSize: 0 };
    }
    const islands = findConnectedComponents(this.workingPixels);
    const totalIslands = islands.length;
    const strayIslands = totalIslands > 1 ? totalIslands - 1 : 0;
    let speckIslands = 0;
    for (let i = 1; i < islands.length; i++) {
      if (islands[i].count < this.speckThreshold) {
        speckIslands++;
      }
    }
    return {
      totalIslands,
      strayIslands,
      speckIslands,
      largestSize: totalIslands > 0 ? islands[0].count : 0,
    };
  }

  /**
   * Keeps only the single largest connected pixel island and sets all smaller
   * disconnected islands to transparent (alpha = 0). Integrated with Undo stack.
   */
  keepMainSubject() {
    if (!this.workingPixels) return null;
    const islands = findConnectedComponents(this.workingPixels);
    if (islands.length <= 1) return null;

    this._pushUndo(this.workingPixels.data);
    const toRemove = islands.slice(1);
    const removedPixels = this._clearIslands(toRemove);
    this._notifyChange();
    return { removedIslands: toRemove.length, removedPixels };
  }

  /**
   * Deletes any isolated pixel island smaller than the given threshold while
   * preserving larger separate components (and always keeping the largest island safe).
   */
  purgeSpecks(threshold = this.speckThreshold) {
    if (!this.workingPixels) return null;
    const islands = findConnectedComponents(this.workingPixels);
    if (islands.length <= 1) return null;

    const toRemove = [];
    for (let i = 1; i < islands.length; i++) {
      if (islands[i].count < threshold) {
        toRemove.push(islands[i]);
      }
    }
    if (toRemove.length === 0) return null;

    this._pushUndo(this.workingPixels.data);
    const removedPixels = this._clearIslands(toRemove);
    this._notifyChange();
    return { removedIslands: toRemove.length, removedPixels };
  }

  _clearIslands(islands) {
    const { width, data } = this.workingPixels;
    let removedPixels = 0;
    for (let i = 0; i < islands.length; i++) {
      const coords = islands[i].coords;
      for (let j = 0; j < coords.length; j++) {
        const { x, y } = coords[j];
        const idx = (y * width + x) * 4;
        data[idx] = 0;
        data[idx + 1] = 0;
        data[idx + 2] = 0;
        data[idx + 3] = 0;
        removedPixels++;
      }
    }
    return removedPixels;
  }

  canUndo() {
    return this.undoStack.length > 0;
  }

  getUndoCount() {
    return this.undoStack.length;
  }

  undo() {
    if (!this.workingPixels || this.undoStack.length === 0) return false;
    const prev = this.undoStack.pop();
    this.workingPixels = new ImageData(prev, this.workingPixels.width, this.workingPixels.height);
    this._notifyChange();
    return true;
  }

  reset() {
    if (!this.basePixels) return false;
    this._pushUndo(this.workingPixels.data);
    this.workingPixels = cloneImageData(this.basePixels);
    this._notifyChange();
    return true;
  }

  /**
   * Trims transparent outer margins and re-centers the opaque subject on the grid.
   */
  autoCenter() {
    if (!this.workingPixels) return false;
    const { width, height, data } = this.workingPixels;

    let minX = width, minY = height, maxX = -1, maxY = -1;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        if (data[(y * width + x) * 4 + 3] > 0) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }

    if (maxX < minX || maxY < minY) return false;

    const bboxW = maxX - minX + 1;
    const bboxH = maxY - minY + 1;
    const targetX = Math.floor((width - bboxW) / 2);
    const targetY = Math.floor((height - bboxH) / 2);

    if (targetX === minX && targetY === minY) return false;

    this._pushUndo(data);
    const next = new Uint8ClampedArray(width * height * 4);

    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const srcIdx = (y * width + x) * 4;
        if (data[srcIdx + 3] === 0) continue;
        const dstX = x - minX + targetX;
        const dstY = y - minY + targetY;
        const dstIdx = (dstY * width + dstX) * 4;
        next[dstIdx] = data[srcIdx];
        next[dstIdx + 1] = data[srcIdx + 1];
        next[dstIdx + 2] = data[srcIdx + 2];
        next[dstIdx + 3] = data[srcIdx + 3];
      }
    }

    this.workingPixels = new ImageData(next, width, height);
    this._notifyChange();
    return true;
  }

  _pushUndo(dataArray) {
    this.undoStack.push(new Uint8ClampedArray(dataArray));
    if (this.undoStack.length > MAX_UNDO) {
      this.undoStack.shift();
    }
  }

  _getGridPos(e) {
    if (!this.workingPixels) return null;
    const rect = this.canvas.getBoundingClientRect();
    const res = this.workingPixels.width;
    const gx = Math.floor(((e.clientX - rect.left) / rect.width) * res);
    const gy = Math.floor(((e.clientY - rect.top) / rect.height) * res);
    if (gx < 0 || gy < 0 || gx >= res || gy >= res) return null;
    return { x: gx, y: gy };
  }

  _bindEvents() {
    this.canvas.addEventListener('pointerdown', (e) => {
      if (!this.workingPixels || e.button !== 0) return;
      const pos = this._getGridPos(e);
      if (!pos) return;

      e.preventDefault();
      this.canvas.setPointerCapture(e.pointerId);

      if (this.tool === 'wand') {
        this._floodErase(pos.x, pos.y);
      } else {
        this.isDrawing = true;
        this.strokeModified = false;
        this.strokeSnapshot = new Uint8ClampedArray(this.workingPixels.data);
        this.lastGridPos = pos;
        const radius = this.tool === 'eraser-3' ? 1 : 0;
        if (this._eraseBrush(pos.x, pos.y, radius)) {
          this.strokeModified = true;
          this._notifyChange();
        }
      }
    });

    this.canvas.addEventListener('pointermove', (e) => {
      if (!this.workingPixels) return;
      const pos = this._getGridPos(e);
      this.hoverPos = pos;
      this._emitHover(pos);

      if (this.isDrawing && pos) {
        const radius = this.tool === 'eraser-3' ? 1 : 0;
        const changed = this._eraseLine(this.lastGridPos.x, this.lastGridPos.y, pos.x, pos.y, radius);
        this.lastGridPos = pos;
        if (changed) {
          this.strokeModified = true;
          this._notifyChange();
        }
      } else {
        this.render();
      }
    });

    const endStroke = (e) => {
      if (this.isDrawing) {
        if (this.strokeModified && this.strokeSnapshot) {
          let autoPurgeResult = null;
          if (this.autoPurge) {
            const islands = findConnectedComponents(this.workingPixels);
            if (islands.length > 1) {
              const specks = [];
              for (let i = 1; i < islands.length; i++) {
                if (islands[i].count < this.speckThreshold) {
                  specks.push(islands[i]);
                }
              }
              if (specks.length > 0) {
                const removedPixels = this._clearIslands(specks);
                autoPurgeResult = { removedIslands: specks.length, removedPixels };
              }
            }
          }
          this._pushUndo(this.strokeSnapshot);
          this._notifyChange();
          if (autoPurgeResult && this.callbacks.onAutoPurge) {
            this.callbacks.onAutoPurge(autoPurgeResult);
          }
        }
        this.isDrawing = false;
        this.strokeModified = false;
        this.strokeSnapshot = null;
        this.lastGridPos = null;
      }
      if (this.canvas.hasPointerCapture(e.pointerId)) {
        this.canvas.releasePointerCapture(e.pointerId);
      }
    };

    this.canvas.addEventListener('pointerup', endStroke);
    this.canvas.addEventListener('pointercancel', endStroke);
    this.canvas.addEventListener('pointerleave', () => {
      this.hoverPos = null;
      this._emitHover(null);
      this.render();
    });
  }

  _floodErase(startX, startY) {
    const { width, height, data } = this.workingPixels;
    const seedIdx = (startY * width + startX) * 4;
    if (data[seedIdx + 3] === 0) return;

    const sr = data[seedIdx];
    const sg = data[seedIdx + 1];
    const sb = data[seedIdx + 2];
    const tolSq = this.tolerance * this.tolerance;

    const visited = new Uint8Array(width * height);
    const queue = new Int32Array(width * height);
    let head = 0;
    let tail = 0;

    const startOffset = startY * width + startX;
    visited[startOffset] = 1;
    queue[tail++] = startOffset;

    this._pushUndo(data);

    let erasedCount = 0;
    while (head < tail) {
      const offset = queue[head++];
      const idx = offset * 4;
      data[idx] = 0;
      data[idx + 1] = 0;
      data[idx + 2] = 0;
      data[idx + 3] = 0;
      erasedCount++;

      const x = offset % width;
      const y = (offset - x) / width;

      // 4-connected neighbors
      const neighbors = [
        x > 0 ? offset - 1 : -1,
        x < width - 1 ? offset + 1 : -1,
        y > 0 ? offset - width : -1,
        y < height - 1 ? offset + width : -1,
      ];

      for (let i = 0; i < 4; i++) {
        const nOff = neighbors[i];
        if (nOff < 0 || visited[nOff]) continue;
        const nIdx = nOff * 4;
        if (data[nIdx + 3] === 0) continue;

        const dr = data[nIdx] - sr;
        const dg = data[nIdx + 1] - sg;
        const db = data[nIdx + 2] - sb;
        if (dr * dr + dg * dg + db * db <= tolSq) {
          visited[nOff] = 1;
          queue[tail++] = nOff;
        }
      }
    }

    if (erasedCount === 0) {
      this.undoStack.pop();
      return;
    }

    this._notifyChange();
  }

  _eraseBrush(cx, cy, radius) {
    const { width, height, data } = this.workingPixels;
    let changed = false;
    for (let dy = -radius; dy <= radius; dy++) {
      const ny = cy + dy;
      if (ny < 0 || ny >= height) continue;
      for (let dx = -radius; dx <= radius; dx++) {
        const nx = cx + dx;
        if (nx < 0 || nx >= width) continue;
        const idx = (ny * width + nx) * 4;
        if (data[idx + 3] !== 0) {
          data[idx] = 0;
          data[idx + 1] = 0;
          data[idx + 2] = 0;
          data[idx + 3] = 0;
          changed = true;
        }
      }
    }
    return changed;
  }

  _eraseLine(x0, y0, x1, y1, radius) {
    let changed = false;
    const dx = Math.abs(x1 - x0);
    const dy = Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1;
    const sy = y0 < y1 ? 1 : -1;
    let err = dx - dy;

    while (true) {
      if (this._eraseBrush(x0, y0, radius)) changed = true;
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 > -dy) {
        err -= dy;
        x0 += sx;
      }
      if (e2 < dx) {
        err += dx;
        y0 += sy;
      }
    }
    return changed;
  }

  render() {
    const ctx = this.ctx;
    const cw = this.canvas.width;
    const ch = this.canvas.height;
    ctx.clearRect(0, 0, cw, ch);

    if (!this.displayPixels) return;

    const res = this.displayPixels.width;
    if (this._offscreen.width !== res || this._offscreen.height !== res) {
      this._offscreen.width = res;
      this._offscreen.height = res;
    }
    this._offscreenCtx.putImageData(this.displayPixels, 0, 0);

    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this._offscreen, 0, 0, cw, ch);

    const cell = cw / res;

    // Optional subtle 1px pixel-grid overlay
    if (this.showGrid) {
      ctx.save();
      ctx.strokeStyle = res <= 64 ? 'rgba(255, 255, 255, 0.08)' : 'rgba(255, 255, 255, 0.05)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 1; i < res; i++) {
        const p = Math.round(i * cell) + 0.5;
        ctx.moveTo(p, 0);
        ctx.lineTo(p, ch);
        ctx.moveTo(0, p);
        ctx.lineTo(cw, p);
      }
      ctx.stroke();
      ctx.restore();
    }

    // Pixel-aligned hover cursor preview
    if (this.hoverPos) {
      const { x, y } = this.hoverPos;
      const radius = this.tool === 'eraser-3' ? 1 : 0;
      const bx = Math.max(0, x - radius) * cell;
      const by = Math.max(0, y - radius) * cell;
      const bw = (Math.min(res - 1, x + radius) - Math.max(0, x - radius) + 1) * cell;
      const bh = (Math.min(res - 1, y + radius) - Math.max(0, y - radius) + 1) * cell;

      ctx.save();
      ctx.strokeStyle = this.tool === 'wand' ? '#4cc2ff' : '#ff6b6b';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(bx + 0.5, by + 0.5, bw - 1, bh - 1);
      ctx.restore();
    }
  }

  _emitHover(pos) {
    if (!this.callbacks.onHover) return;
    if (!pos || !this.displayPixels) {
      this.callbacks.onHover(null);
      return;
    }
    const { width, data } = this.displayPixels;
    const idx = (pos.y * width + pos.x) * 4;
    const a = data[idx + 3];
    const hex = a > 0 ? rgbToHex(data[idx], data[idx + 1], data[idx + 2]) : 'transparent';
    this.callbacks.onHover({ x: pos.x, y: pos.y, hex });
  }

  _notifyChange() {
    if (this.callbacks.onChange) {
      this.callbacks.onChange();
    }
  }
}
