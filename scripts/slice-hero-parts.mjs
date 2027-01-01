#!/usr/bin/env node
/**
 * Offline One-Time Hero Sheet Slicing Helper
 *
 * Extracts real pixel-art body-part crops (`head`, `torso`, `arm_l`, `arm_r`,
 * `leg_l`, `leg_r`) from existing `arena/assets/sprites/heroes/*_strip6.webp`
 * and `*_back_strip6.webp` sheets using the joint-aligned overlap regions in
 * `arena/src/rig/heroPartCrops.ts`.
 *
 * Outputs:
 *   - `arena/assets/sprites/heroes/parts/{buildId}_{front|back}_{part}.webp` (lossless)
 *   - `arena/assets/sprites/heroes/parts/crops-manifest.json`
 *
 * Run: `node scripts/slice-hero-parts.mjs`
 */

import fs from 'node:fs';
import path from 'node:path';
import Module from 'node:module';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import esbuild from 'esbuild';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const HEROES_DIR = path.join(ROOT, 'arena/assets/sprites/heroes');
const OUT_DIR = path.join(HEROES_DIR, 'parts');

async function loadBundledModule(entryRelPath) {
  const entryAbs = path.join(ROOT, entryRelPath);
  const res = await esbuild.build({
    entryPoints: [entryAbs],
    bundle: true,
    platform: 'node',
    format: 'cjs',
    write: false,
    external: ['pixi.js'],
    plugins: [
      {
        name: 'stub-static-assets',
        setup(build) {
          build.onResolve({ filter: /\.(webp|png|jpe?g|gif|svg|wav|mp3|ogg|css)(\?.*)?$/i }, (args) => ({
            path: args.path,
            namespace: 'asset-stub',
          }));
          build.onLoad({ filter: /.*/, namespace: 'asset-stub' }, () => ({
            contents: 'module.exports = "";',
            loader: 'js',
          }));
        },
      },
    ],
  });
  const mod = new Module(entryAbs, null);
  mod.filename = entryAbs;
  mod.paths = Module._nodeModulePaths(path.dirname(entryAbs));
  mod._compile(res.outputFiles[0].text, entryAbs);
  return mod.exports;
}

/**
 * Keeps only opaque pixels connected (8-neighbor BFS) to the component nearest the joint
 * pivot (or largest component if pivot lies on transparent pixels), cleanly removing any
 * disconnected stray trouser/hand corners without altering real limb silhouettes.
 */
function keepPivotConnectedComponent(rgbaBuf, w, h, pivotX, pivotY) {
  const total = w * h;
  const isOpaque = (idx) => rgbaBuf[idx * 4 + 3] > 16;

  // Find all 8-connected components
  const compId = new Int32Array(total).fill(-1);
  const compSizes = [];
  const queue = new Int32Array(total);
  let nextComp = 0;

  for (let i = 0; i < total; i++) {
    if (compId[i] !== -1 || !isOpaque(i)) continue;
    const cid = nextComp++;
    let head = 0;
    let tail = 0;
    queue[tail++] = i;
    compId[i] = cid;
    let size = 0;

    while (head < tail) {
      const cur = queue[head++];
      size++;
      const cx = cur % w;
      const cy = (cur - cx) / w;
      for (let dy = -1; dy <= 1; dy++) {
        const ny = cy + dy;
        if (ny < 0 || ny >= h) continue;
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dy === 0) continue;
          const nx = cx + dx;
          if (nx < 0 || nx >= w) continue;
          const nIdx = ny * w + nx;
          if (compId[nIdx] === -1 && isOpaque(nIdx)) {
            compId[nIdx] = cid;
            queue[tail++] = nIdx;
          }
        }
      }
    }
    compSizes.push(size);
  }

  if (compSizes.length <= 1) return rgbaBuf;

  // Pick the largest component that is near the joint pivot (within 12px), else overall largest
  const px = Math.max(0, Math.min(w - 1, Math.round(pivotX)));
  const py = Math.max(0, Math.min(h - 1, Math.round(pivotY)));
  let bestComp = -1;
  let bestSize = -1;
  const radius = 12;
  for (let dy = -radius; dy <= radius; dy++) {
    const ny = py + dy;
    if (ny < 0 || ny >= h) continue;
    for (let dx = -radius; dx <= radius; dx++) {
      const nx = px + dx;
      if (nx < 0 || nx >= w) continue;
      const cid = compId[ny * w + nx];
      if (cid !== -1 && compSizes[cid] > bestSize) {
        bestSize = compSizes[cid];
        bestComp = cid;
      }
    }
  }
  if (bestComp === -1) {
    for (let cid = 0; cid < compSizes.length; cid++) {
      if (compSizes[cid] > bestSize) {
        bestSize = compSizes[cid];
        bestComp = cid;
      }
    }
  }

  // Keep bestComp (plus any substantial component >= 35% of bestComp so deliberate split hair/straps survive)
  const minKeepSize = Math.max(40, Math.floor(bestSize * 0.35));
  for (let i = 0; i < total; i++) {
    const cid = compId[i];
    if (cid !== -1 && cid !== bestComp && compSizes[cid] < minKeepSize) {
      rgbaBuf[i * 4 + 0] = 0;
      rgbaBuf[i * 4 + 1] = 0;
      rgbaBuf[i * 4 + 2] = 0;
      rgbaBuf[i * 4 + 3] = 0;
    }
  }
  return rgbaBuf;
}

function slicePartWithImageMagick(sourceStripPath, outPath, frameSize, frameIndex, baseFlip, region) {
  const frameOffsetX = frameIndex * frameSize;
  const polyPoints = region.clipPolygon.map(([px, py]) => `${px},${py}`).join(' ');

  const args = [
    sourceStripPath,
    '-crop',
    `${frameSize}x${frameSize}+${frameOffsetX}+0`,
    '+repage',
  ];
  if (baseFlip) {
    args.push('-flop');
  }
  // Apply crisp non-antialiased polygon alpha mask in normalized 160x160 frame space,
  // crop to exact region, and stream raw RGBA for connected-component cleanup.
  args.push(
    '-alpha',
    'set',
    '(',
    '-size',
    `${frameSize}x${frameSize}`,
    'xc:none',
    '+antialias',
    '-fill',
    'white',
    '-draw',
    `polygon ${polyPoints}`,
    ')',
    '-compose',
    'DstIn',
    '-composite',
    '-crop',
    `${region.w}x${region.h}+${region.x}+${region.y}`,
    '+repage',
    '-depth',
    '8',
    'rgba:-',
  );

  const rawRgba = execFileSync('convert', args, { maxBuffer: 4 * 1024 * 1024 });
  const cleaned = keepPivotConnectedComponent(
    Buffer.from(rawRgba),
    region.w,
    region.h,
    region.pivotX,
    region.pivotY,
  );

  execFileSync(
    'convert',
    [
      '-size',
      `${region.w}x${region.h}`,
      '-depth',
      '8',
      'rgba:-',
      '-define',
      'webp:lossless=true',
      outPath,
    ],
    { input: cleaned, stdio: ['pipe', 'pipe', 'pipe'] },
  );
}

async function main() {
  const { HERO_REF_SPECS } = await loadBundledModule('arena/src/render/hero.js');
  const { HERO_BODY_PART_IDS, buildHeroPartCropManifest } = await loadBundledModule(
    'arena/src/rig/heroPartCrops.ts',
  );

  fs.mkdirSync(OUT_DIR, { recursive: true });

  const cropManifest = buildHeroPartCropManifest(HERO_REF_SPECS, 160, 0.93);
  const summary = { generatedAt: new Date().toISOString(), totalFiles: 0, builds: {} };

  for (const [buildId, views] of Object.entries(cropManifest)) {
    summary.builds[buildId] = {};
    for (const view of ['front', 'back']) {
      const viewSpec = views[view];
      const stripFile = view === 'back' ? `${buildId}_back_strip6.webp` : `${buildId}_strip6.webp`;
      const sourcePath = path.join(HEROES_DIR, stripFile);
      if (!fs.existsSync(sourcePath)) {
        throw new Error(`Missing source hero strip: ${sourcePath}`);
      }

      summary.builds[buildId][view] = {
        sourceStrip: stripFile,
        sourceBaseFlip: viewSpec.sourceBaseFlip,
        parts: {},
      };

      for (const partId of HERO_BODY_PART_IDS) {
        const region = viewSpec.parts[partId];
        const outFile = `${buildId}_${view}_${partId}.webp`;
        const outPath = path.join(OUT_DIR, outFile);
        slicePartWithImageMagick(
          sourcePath,
          outPath,
          viewSpec.frameSizePx,
          region.sourceFrameIndex,
          viewSpec.sourceBaseFlip,
          region,
        );
        summary.totalFiles += 1;
        summary.builds[buildId][view].parts[partId] = {
          file: outFile,
          x: region.x,
          y: region.y,
          w: region.w,
          h: region.h,
          pivotX: region.pivotX,
          pivotY: region.pivotY,
          overlapPx: region.overlapPx,
        };
      }
    }
  }

  fs.writeFileSync(path.join(OUT_DIR, 'crops-manifest.json'), JSON.stringify(summary, null, 2) + '\n');
  console.log(
    `Sliced ${summary.totalFiles} real hero body-part crops into ${path.relative(ROOT, OUT_DIR)} (7 classes × front/back × 6 parts).`,
  );
}

main().catch((err) => {
  console.error('Hero part slicing FAILED:', err);
  process.exit(1);
});
