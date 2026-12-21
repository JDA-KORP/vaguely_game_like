/**
 * SpriteForge 16 — Application Controller
 * Zero-dependency vanilla ES module entry point.
 */

import { SquareCropper } from './cropper.js';
import { PixelEditor } from './editor.js';
import {
  pixelizeCrop,
  quantizeImageData,
  composeSprite,
  computeMetadata,
} from './pipeline.js';
import { exportSpriteBundle } from './exporter.js';

const state = {
  sourceImage: null,
  sourceFilename: null,
  cropRect: null,
  resolution: 64,
  paletteMode: '16', // '16' | '32' | 'full'
  outlineEnabled: true,
  showGrid: true,
  variant: 'base',   // 'base' | 'cryo' | 'pyro' | 'arcane'
  composedPixels: null,
  meta: null,
};

// DOM References
const els = {
  fileInput: document.getElementById('file-input'),
  dropZone: document.getElementById('drop-zone'),
  dropOverlay: document.getElementById('drop-overlay'),
  cropCanvas: document.getElementById('crop-canvas'),
  btnSample: document.getElementById('btn-sample'),
  btnSampleInline: document.getElementById('btn-sample-inline'),

  metaFilename: document.getElementById('meta-filename'),
  metaSourceDim: document.getElementById('meta-source-dim'),
  metaCropRect: document.getElementById('meta-crop-rect'),

  resToggle: document.getElementById('resolution-toggle'),
  paletteToggle: document.getElementById('palette-toggle'),
  toggleOutline: document.getElementById('toggle-outline'),
  toggleGrid: document.getElementById('toggle-grid'),
  btnExport: document.getElementById('btn-export'),

  editorCanvas: document.getElementById('editor-canvas'),
  editorEmpty: document.getElementById('editor-empty'),
  btnUndo: document.getElementById('btn-undo'),
  btnAutoCenter: document.getElementById('btn-autocenter'),
  btnReset: document.getElementById('btn-reset'),

  btnKeepMain: document.getElementById('btn-keep-main'),
  btnPurgeSpecks: document.getElementById('btn-purge-specks'),
  speckThreshold: document.getElementById('speck-threshold'),
  toggleAutoPurge: document.getElementById('toggle-auto-purge'),
  strayBadge: document.getElementById('stray-badge'),

  toolButtons: Array.from(document.querySelectorAll('.tool-btn')),
  toleranceWrap: document.getElementById('tolerance-wrap'),
  wandTolerance: document.getElementById('wand-tolerance'),
  wandToleranceVal: document.getElementById('wand-tolerance-val'),

  statusXY: document.getElementById('status-xy'),
  statusPixel: document.getElementById('status-pixel'),
  statusUndo: document.getElementById('status-undo'),
  statusHint: document.getElementById('status-hint'),

  variantSelector: document.getElementById('variant-selector'),
  previewNative: document.getElementById('preview-native'),
  previewNativeLabel: document.getElementById('preview-native-label'),
  previewScaled: document.getElementById('preview-scaled'),

  statRes: document.getElementById('stat-res'),
  statOpaque: document.getElementById('stat-opaque'),
  statBbox: document.getElementById('stat-bbox'),
  statColors: document.getElementById('stat-colors'),
  paletteGrid: document.getElementById('palette-grid'),
};

const cropper = new SquareCropper(els.cropCanvas, (cropRect) => {
  state.cropRect = cropRect;
  els.metaCropRect.textContent = `${cropRect.x}, ${cropRect.y} (${cropRect.size}×${cropRect.size})`;
  rebuildFromCrop();
});

const editor = new PixelEditor(els.editorCanvas, {
  onChange: () => {
    recomposeAndRender();
  },
  onAutoPurge: ({ removedIslands, removedPixels }) => {
    const label = removedIslands === 1 ? 'island' : 'islands';
    els.statusHint.textContent = `Auto-cleaned ${removedIslands} stray ${label} (${removedPixels} px).`;
  },
  onHover: (info) => {
    if (!info) {
      els.statusXY.textContent = '—';
      els.statusPixel.textContent = '—';
    } else {
      els.statusXY.textContent = `${info.x}, ${info.y}`;
      els.statusPixel.textContent = info.hex;
    }
  },
});

/**
 * Re-runs deterministic downscale + palette quantization from the current crop.
 */
function rebuildFromCrop() {
  if (!state.sourceImage || !state.cropRect) return;
  const downscaled = pixelizeCrop(state.sourceImage, state.cropRect, state.resolution);
  const quantized = quantizeImageData(downscaled, state.paletteMode);
  editor.loadBasePixels(quantized);
}

/**
 * Applies non-destructive post-passes (elemental tint + 1px dark outline)
 * and updates editor, previews, metadata, and palette swatches.
 */
function recomposeAndRender() {
  const working = editor.getWorkingPixels();
  if (!working) return;

  const composed = composeSprite(working, {
    outlineEnabled: state.outlineEnabled,
    variant: state.variant,
  });
  state.composedPixels = composed;
  state.meta = computeMetadata(composed);

  editor.setDisplayPixels(composed);
  els.editorEmpty.classList.add('hidden');

  updatePreviews(composed);
  updateStatsAndPalette(state.meta);
  updateActionStates();
}

function updatePreviews(composed) {
  const res = composed.width;

  // 1x native preview
  els.previewNative.width = res;
  els.previewNative.height = res;
  els.previewNative.style.width = `${Math.min(res, 128)}px`;
  els.previewNative.style.height = `${Math.min(res, 128)}px`;
  els.previewNativeLabel.textContent = `1× (${res}×${res})`;

  const nCtx = els.previewNative.getContext('2d');
  nCtx.clearRect(0, 0, res, res);
  nCtx.putImageData(composed, 0, 0);

  // 2x game-scale preview (always drawn crisply into 128x128 display canvas)
  const sCtx = els.previewScaled.getContext('2d');
  sCtx.imageSmoothingEnabled = false;
  sCtx.clearRect(0, 0, els.previewScaled.width, els.previewScaled.height);
  sCtx.drawImage(els.previewNative, 0, 0, els.previewScaled.width, els.previewScaled.height);
}

function updateStatsAndPalette(meta) {
  els.statRes.textContent = `${meta.resolution.width}×${meta.resolution.height}`;
  els.statOpaque.textContent = meta.opaquePixelCount.toLocaleString();
  els.statBbox.textContent = meta.boundingBox
    ? `${meta.boundingBox.x}, ${meta.boundingBox.y} (${meta.boundingBox.width}×${meta.boundingBox.height})`
    : 'Empty';

  const count = meta.palette.length;
  els.statColors.textContent = `${count} ${count === 1 ? 'color' : 'colors'}`;

  // Render up to 64 swatches cleanly in the inspector (full array still exported in JSON)
  const displayPalette = meta.palette.slice(0, 64);
  const frag = document.createDocumentFragment();
  for (const hex of displayPalette) {
    const chip = document.createElement('div');
    chip.className = 'swatch-chip';
    chip.title = hex;

    const box = document.createElement('span');
    box.className = 'swatch-box';
    box.style.backgroundColor = hex;

    const label = document.createElement('span');
    label.textContent = hex;

    chip.append(box, label);
    frag.appendChild(chip);
  }
  if (meta.palette.length > 64) {
    const more = document.createElement('div');
    more.className = 'swatch-chip';
    more.textContent = `+${meta.palette.length - 64} more`;
    frag.appendChild(more);
  }
  els.paletteGrid.replaceChildren(frag);
}

function updateActionStates() {
  const hasSprite = Boolean(state.composedPixels);
  els.btnExport.disabled = !hasSprite;
  els.btnAutoCenter.disabled = !hasSprite;
  els.btnReset.disabled = !hasSprite;
  els.btnUndo.disabled = !editor.canUndo();
  els.statusUndo.textContent = String(editor.getUndoCount());
  updateIslandFeedback(hasSprite);
}

function updateIslandFeedback(hasSprite) {
  if (!hasSprite) {
    els.btnKeepMain.disabled = true;
    els.btnPurgeSpecks.disabled = true;
    els.strayBadge.textContent = '—';
    els.strayBadge.classList.remove('is-clean', 'has-strays');
    return;
  }

  const { strayIslands, speckIslands } = editor.getComponentStats();
  els.btnKeepMain.disabled = strayIslands === 0;
  els.btnPurgeSpecks.disabled = speckIslands === 0;

  if (strayIslands === 0) {
    els.strayBadge.textContent = '0 stray islands';
    els.strayBadge.classList.add('is-clean');
    els.strayBadge.classList.remove('has-strays');
  } else {
    const noun = strayIslands === 1 ? 'stray island' : 'stray islands';
    els.strayBadge.textContent = `${strayIslands} ${noun}`;
    els.strayBadge.classList.add('has-strays');
    els.strayBadge.classList.remove('is-clean');
  }
}

function loadImageFile(file) {
  if (!file) return;
  const validTypes = ['image/jpeg', 'image/png', 'image/webp'];
  if (!validTypes.includes(file.type)) {
    els.statusHint.textContent = 'Unsupported file type. Use JPG, PNG, or WebP.';
    return;
  }

  const reader = new FileReader();
  reader.onload = () => {
    loadImageFromSrc(reader.result, file.name);
  };
  reader.readAsDataURL(file);
}

function loadImageFromSrc(src, filename) {
  const img = new Image();
  img.onload = () => {
    state.sourceImage = img;
    state.sourceFilename = filename;
    els.dropOverlay.classList.add('hidden');
    els.metaFilename.textContent = filename;
    els.metaSourceDim.textContent = `${img.naturalWidth}×${img.naturalHeight}`;
    cropper.setImage(img);
    els.statusHint.textContent = 'Loaded. Click background with Magic Wand to flood-erase.';
  };
  img.src = src;
}

/**
 * Generates a clean local procedural test subject (a shaded woodland fox/cat creature
 * on a soft studio backdrop) so the user can test every pipeline step immediately.
 */
function loadProceduralSample() {
  const w = 480;
  const h = 360;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');

  // Subtle studio backdrop (slightly uneven gradient to test wand tolerance)
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#cfd8e3');
  bg.addColorStop(1, '#bcc7d6');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Subject positioned slightly off-center so crop & auto-center are meaningful
  const cx = 258;
  const cy = 192;

  // Tail
  ctx.fillStyle = '#c45b24';
  ctx.beginPath();
  ctx.ellipse(cx + 76, cy + 36, 46, 22, -0.45, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f5efe6';
  ctx.beginPath();
  ctx.ellipse(cx + 106, cy + 20, 18, 12, -0.45, 0, Math.PI * 2);
  ctx.fill();

  // Body
  const bodyGrad = ctx.createRadialGradient(cx - 12, cy + 16, 12, cx, cy + 34, 72);
  bodyGrad.addColorStop(0, '#e37b36');
  bodyGrad.addColorStop(1, '#9c3f18');
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.ellipse(cx, cy + 38, 56, 48, 0, 0, Math.PI * 2);
  ctx.fill();

  // Cream chest fur
  ctx.fillStyle = '#f2e8da';
  ctx.beginPath();
  ctx.ellipse(cx - 4, cy + 44, 28, 30, 0, 0, Math.PI * 2);
  ctx.fill();

  // Paws
  ctx.fillStyle = '#332421';
  ctx.beginPath();
  ctx.ellipse(cx - 26, cy + 82, 14, 10, 0, 0, Math.PI * 2);
  ctx.ellipse(cx + 22, cy + 82, 14, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  // Ears
  ctx.fillStyle = '#b84b1d';
  ctx.beginPath();
  ctx.moveTo(cx - 46, cy - 30);
  ctx.lineTo(cx - 64, cy - 92);
  ctx.lineTo(cx - 14, cy - 52);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(cx + 46, cy - 30);
  ctx.lineTo(cx + 64, cy - 92);
  ctx.lineTo(cx + 14, cy - 52);
  ctx.closePath();
  ctx.fill();

  // Inner ears
  ctx.fillStyle = '#3b2426';
  ctx.beginPath();
  ctx.moveTo(cx - 42, cy - 38);
  ctx.lineTo(cx - 54, cy - 76);
  ctx.lineTo(cx - 22, cy - 50);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(cx + 42, cy - 38);
  ctx.lineTo(cx + 54, cy - 76);
  ctx.lineTo(cx + 22, cy - 50);
  ctx.closePath();
  ctx.fill();

  // Head
  const headGrad = ctx.createRadialGradient(cx - 10, cy - 36, 10, cx, cy - 22, 62);
  headGrad.addColorStop(0, '#ee873d');
  headGrad.addColorStop(1, '#ad451a');
  ctx.fillStyle = headGrad;
  ctx.beginPath();
  ctx.ellipse(cx, cy - 22, 54, 46, 0, 0, Math.PI * 2);
  ctx.fill();

  // Cheeks / muzzle
  ctx.fillStyle = '#f5ece0';
  ctx.beginPath();
  ctx.ellipse(cx - 24, cy - 8, 24, 16, 0.2, 0, Math.PI * 2);
  ctx.ellipse(cx + 24, cy - 8, 24, 16, -0.2, 0, Math.PI * 2);
  ctx.ellipse(cx, cy - 4, 22, 14, 0, 0, Math.PI * 2);
  ctx.fill();

  // Eyes
  ctx.fillStyle = '#1b141a';
  ctx.beginPath();
  ctx.arc(cx - 20, cy - 24, 7, 0, Math.PI * 2);
  ctx.arc(cx + 20, cy - 24, 7, 0, Math.PI * 2);
  ctx.fill();

  // Eye highlights
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(cx - 22, cy - 26, 2.5, 0, Math.PI * 2);
  ctx.arc(cx + 18, cy - 26, 2.5, 0, Math.PI * 2);
  ctx.fill();

  // Nose
  ctx.fillStyle = '#24171c';
  ctx.beginPath();
  ctx.ellipse(cx, cy - 11, 7, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Blue scarf accessory for distinct color silhouette
  ctx.fillStyle = '#2c6eb5';
  ctx.beginPath();
  ctx.roundRect(cx - 42, cy + 12, 84, 16, 8);
  ctx.fill();
  ctx.fillStyle = '#53a6eb';
  ctx.fillRect(cx + 12, cy + 20, 16, 26);

  loadImageFromSrc(c.toDataURL('image/png'), 'sample_fox_photo.png');
}

function setActiveTool(tool) {
  editor.setTool(tool);
  for (const btn of els.toolButtons) {
    btn.classList.toggle('active', btn.dataset.tool === tool);
  }
  const isWand = tool === 'wand';
  els.toleranceWrap.classList.toggle('dimmed', !isWand);
  els.statusHint.textContent = isWand
    ? 'Magic Wand: click contiguous background to flood-erase'
    : `Manual Eraser (${tool === 'eraser-3' ? '3×3' : '1×1'}): click and drag to erase pixels`;
}

// --- Event Listeners ---

// File input & Drag-and-Drop
els.fileInput.addEventListener('change', (e) => {
  const file = e.target.files?.[0];
  if (file) loadImageFile(file);
  e.target.value = '';
});

els.dropOverlay.addEventListener('click', (e) => {
  if (e.target === els.btnSampleInline) return;
  els.fileInput.click();
});

els.btnSample.addEventListener('click', loadProceduralSample);
els.btnSampleInline.addEventListener('click', (e) => {
  e.stopPropagation();
  loadProceduralSample();
});

['dragenter', 'dragover'].forEach((evt) => {
  els.dropZone.addEventListener(evt, (e) => {
    e.preventDefault();
    els.dropZone.classList.add('drag-over');
  });
});

['dragleave', 'drop'].forEach((evt) => {
  els.dropZone.addEventListener(evt, (e) => {
    e.preventDefault();
    els.dropZone.classList.remove('drag-over');
  });
});

els.dropZone.addEventListener('drop', (e) => {
  const file = e.dataTransfer?.files?.[0];
  if (file) loadImageFile(file);
});

// Resolution Toggle (64x64 / 128x128)
els.resToggle.addEventListener('click', (e) => {
  const btn = e.target.closest('.seg-btn');
  if (!btn) return;
  const nextRes = Number(btn.dataset.value);
  if (nextRes === state.resolution) return;

  state.resolution = nextRes;
  els.resToggle.querySelectorAll('.seg-btn').forEach((b) => {
    b.classList.toggle('active', b === btn);
  });
  rebuildFromCrop();
});

// Palette Quantization Toggle (16 / 32 / Full)
els.paletteToggle.addEventListener('click', (e) => {
  const btn = e.target.closest('.seg-btn');
  if (!btn) return;
  const nextMode = btn.dataset.value;
  if (nextMode === state.paletteMode) return;

  state.paletteMode = nextMode;
  els.paletteToggle.querySelectorAll('.seg-btn').forEach((b) => {
    b.classList.toggle('active', b === btn);
  });
  rebuildFromCrop();
});

// Outline & Pixel Grid Toggles
els.toggleOutline.addEventListener('change', () => {
  state.outlineEnabled = els.toggleOutline.checked;
  recomposeAndRender();
});

els.toggleGrid.addEventListener('change', () => {
  state.showGrid = els.toggleGrid.checked;
  editor.setShowGrid(state.showGrid);
});

// Editor Tools & Tolerance
for (const btn of els.toolButtons) {
  btn.addEventListener('click', () => setActiveTool(btn.dataset.tool));
}

els.wandTolerance.addEventListener('input', () => {
  const val = Number(els.wandTolerance.value);
  els.wandToleranceVal.textContent = String(val);
  editor.setTolerance(val);
});

// Undo / Auto-Center / Reset
els.btnUndo.addEventListener('click', () => editor.undo());
els.btnAutoCenter.addEventListener('click', () => {
  if (editor.autoCenter()) {
    els.statusHint.textContent = 'Subject trimmed & re-centered on grid.';
  }
});
els.btnReset.addEventListener('click', () => {
  if (editor.reset()) {
    els.statusHint.textContent = 'Reset to un-trimmed quantized sprite.';
  }
});

// Connected-Component Cleanup ("Purge Stragglers")
els.btnKeepMain.addEventListener('click', () => {
  const res = editor.keepMainSubject();
  if (res) {
    const noun = res.removedIslands === 1 ? 'island' : 'islands';
    els.statusHint.textContent = `Kept main subject — purged ${res.removedIslands} disconnected ${noun} (${res.removedPixels} px).`;
  }
});

els.btnPurgeSpecks.addEventListener('click', () => {
  const threshold = Number(els.speckThreshold.value);
  const res = editor.purgeSpecks(threshold);
  if (res) {
    const noun = res.removedIslands === 1 ? 'speck' : 'specks';
    els.statusHint.textContent = `Purged ${res.removedIslands} ${noun} < ${threshold}px (${res.removedPixels} px).`;
  }
});

els.speckThreshold.addEventListener('change', () => {
  const threshold = Number(els.speckThreshold.value);
  editor.setSpeckThreshold(threshold);
  updateActionStates();
});

els.toggleAutoPurge.addEventListener('change', () => {
  editor.setAutoPurge(els.toggleAutoPurge.checked);
  els.statusHint.textContent = els.toggleAutoPurge.checked
    ? `Auto-clean enabled: specks < ${els.speckThreshold.value}px purge on brush release.`
    : 'Auto-clean on mouse-up disabled.';
});

// Elemental Variant Selector
els.variantSelector.addEventListener('click', (e) => {
  const btn = e.target.closest('.variant-btn');
  if (!btn) return;
  const variant = btn.dataset.variant;
  if (variant === state.variant) return;

  state.variant = variant;
  els.variantSelector.querySelectorAll('.variant-btn').forEach((b) => {
    b.classList.toggle('active', b === btn);
  });
  recomposeAndRender();
});

// Export PNG + JSON
els.btnExport.addEventListener('click', () => {
  if (!state.composedPixels || !state.meta) return;
  exportSpriteBundle(state.composedPixels, state.meta, {
    sourceFilename: state.sourceFilename,
    paletteMode: state.paletteMode,
    outlineEnabled: state.outlineEnabled,
    variant: state.variant,
  });
  els.statusHint.textContent = `Exported ${state.resolution}×${state.resolution} PNG + JSON (${state.variant}).`;
});

// Keyboard Shortcuts
window.addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT' && e.target.type !== 'range' && e.target.type !== 'checkbox') {
    return;
  }

  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
    e.preventDefault();
    editor.undo();
    return;
  }

  if (e.ctrlKey || e.metaKey || e.altKey) return;

  const k = e.key.toLowerCase();
  if (k === 'w') setActiveTool('wand');
  else if (k === '1' || k === 'e') setActiveTool('eraser-1');
  else if (k === '3') setActiveTool('eraser-3');
  else if (k === 'g') {
    els.toggleGrid.checked = !els.toggleGrid.checked;
    state.showGrid = els.toggleGrid.checked;
    editor.setShowGrid(state.showGrid);
  } else if (k === 'o') {
    els.toggleOutline.checked = !els.toggleOutline.checked;
    state.outlineEnabled = els.toggleOutline.checked;
    recomposeAndRender();
  }
});
