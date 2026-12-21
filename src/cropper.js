/**
 * Interactive 1:1 square cropper over an uploaded local image.
 * Supports drag-to-move inside the square and 4 corner handles to resize
 * while locking strict 1:1 aspect ratio and clamping within image bounds.
 */

const HANDLE_HIT_RADIUS = 14;
const MIN_CROP_SIZE = 16;

export class SquareCropper {
  constructor(canvas, onCropChange) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.onCropChange = onCropChange;

    this.image = null;
    this.displayRect = { x: 0, y: 0, w: 0, h: 0, scale: 1 };
    this.crop = { x: 0, y: 0, size: 64 }; // In source image pixel coordinates

    this.dragMode = null; // 'move' | 'nw' | 'ne' | 'sw' | 'se'
    this.dragStartPointer = null;
    this.dragStartCrop = null;

    this._bindEvents();
  }

  setImage(img) {
    this.image = img;
    this._computeDisplayRect();

    // Initialize centered maximal square crop
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    this.crop = {
      x: Math.floor((img.naturalWidth - side) / 2),
      y: Math.floor((img.naturalHeight - side) / 2),
      size: side,
    };

    this.render();
    this._emitCrop();
  }

  getCropRect() {
    return { ...this.crop };
  }

  _computeDisplayRect() {
    if (!this.image) return;
    const cw = this.canvas.width;
    const ch = this.canvas.height;
    const iw = this.image.naturalWidth;
    const ih = this.image.naturalHeight;
    const scale = Math.min(cw / iw, ch / ih);
    const w = iw * scale;
    const h = ih * scale;
    this.displayRect = {
      x: (cw - w) / 2,
      y: (ch - h) / 2,
      w,
      h,
      scale,
    };
  }

  _imageToCanvas(ix, iy) {
    return {
      x: this.displayRect.x + ix * this.displayRect.scale,
      y: this.displayRect.y + iy * this.displayRect.scale,
    };
  }

  _canvasToImage(cx, cy) {
    return {
      x: (cx - this.displayRect.x) / this.displayRect.scale,
      y: (cy - this.displayRect.y) / this.displayRect.scale,
    };
  }

  _getPointerCoords(e) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * this.canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * this.canvas.height,
    };
  }

  _hitTest(cx, cy) {
    if (!this.image) return null;
    const tl = this._imageToCanvas(this.crop.x, this.crop.y);
    const sizePx = this.crop.size * this.displayRect.scale;
    const tr = { x: tl.x + sizePx, y: tl.y };
    const bl = { x: tl.x, y: tl.y + sizePx };
    const br = { x: tl.x + sizePx, y: tl.y + sizePx };

    const corners = [
      ['nw', tl],
      ['ne', tr],
      ['sw', bl],
      ['se', br],
    ];

    for (const [name, pt] of corners) {
      if (Math.hypot(cx - pt.x, cy - pt.y) <= HANDLE_HIT_RADIUS) {
        return name;
      }
    }

    if (cx >= tl.x && cx <= br.x && cy >= tl.y && cy <= br.y) {
      return 'move';
    }
    return null;
  }

  _bindEvents() {
    this.canvas.addEventListener('pointerdown', (e) => {
      if (!this.image) return;
      const pt = this._getPointerCoords(e);
      const hit = this._hitTest(pt.x, pt.y);
      if (!hit) return;

      e.preventDefault();
      this.canvas.setPointerCapture(e.pointerId);
      this.dragMode = hit;
      this.dragStartPointer = this._canvasToImage(pt.x, pt.y);
      this.dragStartCrop = { ...this.crop };
    });

    this.canvas.addEventListener('pointermove', (e) => {
      if (!this.image) return;
      const pt = this._getPointerCoords(e);

      if (!this.dragMode) {
        const hit = this._hitTest(pt.x, pt.y);
        if (hit === 'move') this.canvas.style.cursor = 'grab';
        else if (hit === 'nw' || hit === 'se') this.canvas.style.cursor = 'nwse-resize';
        else if (hit === 'ne' || hit === 'sw') this.canvas.style.cursor = 'nesw-resize';
        else this.canvas.style.cursor = 'default';
        return;
      }

      const curr = this._canvasToImage(pt.x, pt.y);
      const dx = curr.x - this.dragStartPointer.x;
      const dy = curr.y - this.dragStartPointer.y;
      const iw = this.image.naturalWidth;
      const ih = this.image.naturalHeight;
      const start = this.dragStartCrop;

      if (this.dragMode === 'move') {
        this.canvas.style.cursor = 'grabbing';
        const nx = Math.max(0, Math.min(iw - start.size, start.x + dx));
        const ny = Math.max(0, Math.min(ih - start.size, start.y + dy));
        this.crop = { x: Math.round(nx), y: Math.round(ny), size: start.size };
      } else {
        this._resizeFromCorner(this.dragMode, start, dx, dy, iw, ih);
      }

      this.render();
      this._emitCrop();
    });

    const endDrag = (e) => {
      if (!this.dragMode) return;
      this.dragMode = null;
      this.dragStartPointer = null;
      this.dragStartCrop = null;
      if (this.canvas.hasPointerCapture(e.pointerId)) {
        this.canvas.releasePointerCapture(e.pointerId);
      }
      this.canvas.style.cursor = 'default';
    };

    this.canvas.addEventListener('pointerup', endDrag);
    this.canvas.addEventListener('pointercancel', endDrag);
  }

  _resizeFromCorner(corner, start, dx, dy, iw, ih) {
    const minSize = Math.min(MIN_CROP_SIZE, iw, ih);
    let x = start.x;
    let y = start.y;
    let size = start.size;

    if (corner === 'se') {
      const delta = Math.abs(dx) > Math.abs(dy) ? dx : dy;
      const maxSize = Math.min(iw - start.x, ih - start.y);
      size = Math.max(minSize, Math.min(maxSize, start.size + delta));
    } else if (corner === 'nw') {
      const anchorX = start.x + start.size;
      const anchorY = start.y + start.size;
      const delta = Math.abs(dx) > Math.abs(dy) ? -dx : -dy;
      const maxSize = Math.min(anchorX, anchorY);
      size = Math.max(minSize, Math.min(maxSize, start.size + delta));
      x = anchorX - size;
      y = anchorY - size;
    } else if (corner === 'ne') {
      const anchorX = start.x;
      const anchorY = start.y + start.size;
      const delta = Math.abs(dx) > Math.abs(dy) ? dx : -dy;
      const maxSize = Math.min(iw - anchorX, anchorY);
      size = Math.max(minSize, Math.min(maxSize, start.size + delta));
      x = anchorX;
      y = anchorY - size;
    } else if (corner === 'sw') {
      const anchorX = start.x + start.size;
      const anchorY = start.y;
      const delta = Math.abs(dx) > Math.abs(dy) ? -dx : dy;
      const maxSize = Math.min(anchorX, ih - anchorY);
      size = Math.max(minSize, Math.min(maxSize, start.size + delta));
      x = anchorX - size;
      y = anchorY;
    }

    this.crop = {
      x: Math.round(x),
      y: Math.round(y),
      size: Math.round(size),
    };
  }

  render() {
    const ctx = this.ctx;
    const cw = this.canvas.width;
    const ch = this.canvas.height;
    ctx.clearRect(0, 0, cw, ch);

    if (!this.image) return;

    const { x, y, w, h, scale } = this.displayRect;
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(this.image, x, y, w, h);

    // Dimmed overlay outside crop square
    const cx = x + this.crop.x * scale;
    const cy = y + this.crop.y * scale;
    const cs = this.crop.size * scale;

    ctx.save();
    ctx.fillStyle = 'rgba(8, 10, 14, 0.68)';
    ctx.beginPath();
    ctx.rect(0, 0, cw, ch);
    ctx.rect(cx, cy, cs, cs);
    ctx.fill('evenodd');

    // Subtle rule-of-thirds guides
    ctx.strokeStyle = 'rgba(76, 194, 255, 0.25)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx + cs / 3, cy);
    ctx.lineTo(cx + cs / 3, cy + cs);
    ctx.moveTo(cx + (cs * 2) / 3, cy);
    ctx.lineTo(cx + (cs * 2) / 3, cy + cs);
    ctx.moveTo(cx, cy + cs / 3);
    ctx.lineTo(cx + cs, cy + cs / 3);
    ctx.moveTo(cx, cy + (cs * 2) / 3);
    ctx.lineTo(cx + cs, cy + (cs * 2) / 3);
    ctx.stroke();

    // Crisp crop border
    ctx.strokeStyle = '#4cc2ff';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(cx + 0.5, cy + 0.5, cs - 1, cs - 1);

    // 4 Corner handles
    const handleSize = 8;
    const corners = [
      [cx, cy],
      [cx + cs, cy],
      [cx, cy + cs],
      [cx + cs, cy + cs],
    ];
    ctx.fillStyle = '#4cc2ff';
    ctx.strokeStyle = '#0c0e13';
    ctx.lineWidth = 1.5;
    for (const [hx, hy] of corners) {
      ctx.fillRect(hx - handleSize / 2, hy - handleSize / 2, handleSize, handleSize);
      ctx.strokeRect(hx - handleSize / 2, hy - handleSize / 2, handleSize, handleSize);
    }

    ctx.restore();
  }

  _emitCrop() {
    if (this.onCropChange) {
      this.onCropChange(this.getCropRect());
    }
  }
}
