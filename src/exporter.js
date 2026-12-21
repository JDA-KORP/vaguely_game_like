/**
 * Exports the clean transparent sprite PNG at native pixel size (64x64 or 128x128)
 * alongside a lightweight JSON metadata summary.
 */

export function exportSpriteBundle(composedPixels, meta, options) {
  const { width, height } = composedPixels;
  const baseName = sanitizeBaseName(options.sourceFilename || 'sprite');
  const stamp = `${baseName}_${width}x${height}_${options.variant}`;

  // 1. Native-resolution transparent PNG
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.putImageData(composedPixels, 0, 0);

  canvas.toBlob((blob) => {
    if (!blob) return;
    triggerDownload(blob, `${stamp}.png`);
  }, 'image/png');

  // 2. Companion JSON metadata summary
  const payload = {
    sourceFilename: options.sourceFilename || null,
    resolution: { width, height },
    paletteMode: options.paletteMode,
    outlineEnabled: options.outlineEnabled,
    outlineColor: options.outlineEnabled ? '#1b141a' : null,
    variant: options.variant,
    opaquePixelCount: meta.opaquePixelCount,
    boundingBox: meta.boundingBox,
    palette: meta.palette,
  };

  const jsonBlob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json',
  });

  // Slight delay prevents some browsers from suppressing the second download
  setTimeout(() => {
    triggerDownload(jsonBlob, `${stamp}.json`);
  }, 120);

  return payload;
}

function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function sanitizeBaseName(name) {
  return name
    .replace(/\.[^.]+$/, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .toLowerCase() || 'sprite';
}
