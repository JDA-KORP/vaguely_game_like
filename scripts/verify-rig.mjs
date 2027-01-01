#!/usr/bin/env node
/**
 * PixiJS v8 Bone/Socket Rig Verification & Hotspot Audit Script
 *
 * Verifies:
 *   1. `PIXI_RIG_DEFAULT_ENABLED === false` (safe opt-in until F8 walk/strike/hit passes)
 *   2. Zero procedural/synthetic body or armor drawing helpers in `heroRigAdapter.ts` & `CharacterRigController.ts`
 *   3. All 84 offline-sliced real hero body-part `.webp` crops exist (7 builds × front/back × 6 parts)
 *   4. `migrateLegacyHeroSpecsToManifest` & `validateSocketManifest` across all 7 classes (front + `*_back`)
 *   5. `SocketManifestStore.resolve` & `CharacterRigController` hierarchy, 3-pass `RenderLayer` swaps, overrides
 *   6. `RigTelemetryTracker` missing `(buildId, animName, frameIndex, slot)` texture logging
 *   7. Clip / override / legacy-chest hotspot audit
 *
 * Run: `node scripts/verify-rig.mjs`
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import Module from 'node:module';
import { fileURLToPath } from 'node:url';
import esbuild from 'esbuild';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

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

  const code = res.outputFiles[0].text;
  const mod = new Module(entryAbs, null);
  mod.filename = entryAbs;
  mod.paths = Module._nodeModulePaths(path.dirname(entryAbs));
  mod._compile(code, entryAbs);
  return mod.exports;
}

async function main() {
  const configMod = await loadBundledModule('arena/src/rig/config.ts');
  const cropsMod = await loadBundledModule('arena/src/rig/heroPartCrops.ts');
  const manifestMod = await loadBundledModule('arena/src/rig/manifest.ts');
  const controllerMod = await loadBundledModule('arena/src/rig/CharacterRigController.ts');
  const telemetryMod = await loadBundledModule('arena/src/rig/telemetry.ts');
  const typesMod = await loadBundledModule('arena/src/rig/types.ts');
  const heroMod = await loadBundledModule('arena/src/render/hero.js');

  const { PIXI_RIG_DEFAULT_ENABLED } = configMod;
  const { HERO_BODY_PART_IDS, buildHeroPartCropManifest } = cropsMod;
  const {
    validateSocketManifest,
    migrateLegacyHeroSpecsToManifest,
    SocketManifestStore,
    SocketManifestValidationError,
  } = manifestMod;
  const { CharacterRigController } = controllerMod;
  const { RigTelemetryTracker } = telemetryMod;
  const { EQUIPMENT_SLOT_IDS, RIG_BONE_IDS, RIG_BONE_PARENT } = typesMod;
  const { HERO_REF_SPECS, GEAR_SPRITE_META } = heroMod;

  const expectedBuilds = ['warrior', 'paladin', 'cleric', 'witch', 'ranger', 'assassin', 'necromancer'];
  const expectedFrontAnims = ['idle', 'walk', 'windup', 'strike', 'hit'];
  const expectedBackAnims = ['idle_back', 'walk_back', 'windup_back', 'strike_back', 'hit_back'];
  const expectedAnims = [...expectedFrontAnims, ...expectedBackAnims];

  // -------------------------------------------------------------------------
  // 1. Default flag & zero synthetic-geometry guard
  // -------------------------------------------------------------------------
  assert.equal(
    PIXI_RIG_DEFAULT_ENABLED,
    false,
    'PIXI_RIG_DEFAULT_ENABLED must default to false until real hero crops pass F8 check',
  );

  const adapterSrc = fs.readFileSync(path.join(ROOT, 'arena/src/rig/heroRigAdapter.ts'), 'utf8');
  const controllerSrc = fs.readFileSync(path.join(ROOT, 'arena/src/rig/CharacterRigController.ts'), 'utf8');
  const forbiddenSyntheticPatterns = [
    'drawCapsuleCanvas',
    'buildModularBodyParts',
    'buildPlaceholderPreSplitArmor',
    'CLASS_PALETTES',
    'STARTER_PRE_SPLIT_THEMES',
  ];
  for (const token of forbiddenSyntheticPatterns) {
    assert.equal(adapterSrc.includes(token), false, `Forbidden synthetic generator '${token}' found in heroRigAdapter.ts`);
    assert.equal(controllerSrc.includes(token), false, `Forbidden synthetic generator '${token}' found in CharacterRigController.ts`);
  }

  // -------------------------------------------------------------------------
  // 2. Offline-sliced real hero crop asset verification (7 builds × 2 views × 6 parts = 84 files)
  // -------------------------------------------------------------------------
  const cropManifest = buildHeroPartCropManifest(HERO_REF_SPECS, 160, 0.93);
  const partsDir = path.join(ROOT, 'arena/assets/sprites/heroes/parts');
  let verifiedCrops = 0;
  for (const buildId of expectedBuilds) {
    for (const view of ['front', 'back']) {
      const viewSpec = cropManifest[buildId]?.[view];
      assert.ok(viewSpec, `Missing crop manifest for ${buildId}/${view}`);
      for (const partId of HERO_BODY_PART_IDS) {
        const region = viewSpec.parts[partId];
        assert.ok(region.w >= 4 && region.h >= 4, `Degenerate crop rect for ${buildId}/${view}/${partId}`);
        assert.ok(region.overlapPx >= 2, `Missing seam overlap for ${buildId}/${view}/${partId}`);
        const cropFile = path.join(partsDir, `${buildId}_${view}_${partId}.webp`);
        assert.ok(fs.existsSync(cropFile), `Missing sliced crop file: ${cropFile}`);
        assert.ok(fs.statSync(cropFile).size > 50, `Empty sliced crop file: ${cropFile}`);
        verifiedCrops += 1;
      }
    }
  }
  assert.equal(verifiedCrops, 84);

  // -------------------------------------------------------------------------
  // 3. Migrate legacy HERO_REF_SPECS & validate unified manifest
  // -------------------------------------------------------------------------
  const migrated = migrateLegacyHeroSpecsToManifest(HERO_REF_SPECS, {
    referenceSizePx: 160,
    groundFracY: 0.93,
    includeBackViews: true,
    defaultStrikeOverrides: true,
  });

  const fmtErr = (e) => (typeof e === 'string' ? e : `${e.path}: ${e.message}`);
  const validation = validateSocketManifest(migrated);
  assert.equal(
    validation.valid,
    true,
    `Migrated manifest failed validation: ${validation.errors.map(fmtErr).join('; ')}`,
  );
  assert.equal(validation.errors.length, 0);

  for (const buildId of expectedBuilds) {
    const build = migrated.builds[buildId];
    assert.ok(build, `Missing migrated build '${buildId}'`);
    for (const animName of expectedAnims) {
      const frames = build.animations[animName];
      assert.ok(Array.isArray(frames) && frames.length > 0, `Missing frames for ${buildId}/${animName}`);
      const expectedLen = animName === 'walk' || animName === 'walk_back' ? 4 : 1;
      assert.equal(frames.length, expectedLen, `Unexpected frame count for ${buildId}/${animName}`);
    }
  }

  // Negative schema checks
  const badMissingSlot = structuredClone(migrated);
  delete badMissingSlot.builds.warrior.animations.idle[0].slots.sleeve_r;
  assert.equal(validateSocketManifest(badMissingSlot).valid, false);

  const badLayer = structuredClone(migrated);
  badLayer.builds.warrior.animations.strike[0].slots.weapon.layer = 'topmost';
  assert.equal(validateSocketManifest(badLayer).valid, false);

  const badCoord = structuredClone(migrated);
  badCoord.builds.paladin.animations.walk_back[2].slots.shield.x = Number.NaN;
  assert.equal(validateSocketManifest(badCoord).valid, false);

  const badDupFrame = structuredClone(migrated);
  badDupFrame.builds.witch.animations.walk[1].frameIndex = 0;
  assert.equal(validateSocketManifest(badDupFrame).valid, false);

  assert.throws(() => new SocketManifestStore(badMissingSlot), SocketManifestValidationError);

  // -------------------------------------------------------------------------
  // 4. SocketManifestStore.resolve coverage (0 misses on valid, explicit reasons on invalid)
  // -------------------------------------------------------------------------
  const store = new SocketManifestStore(migrated);
  let checkedFrames = 0;
  for (const buildId of expectedBuilds) {
    for (const animName of expectedAnims) {
      const frames = migrated.builds[buildId].animations[animName];
      for (let fi = 0; fi < frames.length; fi++) {
        const resolved = store.resolve(buildId, animName, fi);
        assert.equal(resolved.fallbackReason, undefined);
        checkedFrames += 1;
      }
    }
  }
  assert.equal(store.resolve('unknown_build', 'idle', 0).fallbackReason, 'missing_build');
  assert.equal(store.resolve('warrior', 'spin_attack', 0).fallbackReason, 'missing_anim');
  assert.equal(store.resolve('warrior', 'idle', 5).fallbackReason, 'missing_frame');

  // -------------------------------------------------------------------------
  // 5. CharacterRigController hierarchy, 3-pass layer swaps & overrides
  // -------------------------------------------------------------------------
  const fallbackEvents = [];
  const rig = new CharacterRigController(migrated, {
    buildId: 'warrior',
    rigScale: 1,
    onManifestFallback: (b, a, f, r) => fallbackEvents.push({ b, a, f, r }),
  });

  for (const boneId of RIG_BONE_IDS) {
    const parentId = RIG_BONE_PARENT[boneId];
    if (parentId === null) {
      assert.equal(rig.bones[boneId], rig.root);
    } else {
      assert.equal(rig.bones[boneId].parent, rig.bones[parentId]);
    }
  }
  assert.equal(rig.bodySprites.torso.parent, rig.bones.torso);
  for (const slotId of EQUIPMENT_SLOT_IDS) {
    assert.ok(rig.sockets[slotId]);
    assert.ok(rig.equipmentSprites[slotId]);
  }

  assert.equal(rig.applyPose('warrior', 'windup', 0).slots.weapon.layer, 'back');
  assert.equal(rig.applyPose('warrior', 'strike', 0).slots.weapon.layer, 'front');
  assert.equal(rig.applyPose('warrior', 'strike_back', 0).slots.mantle.layer, 'front');
  assert.equal(rig.applyPose('warrior', 'hit', 0).slots.sleeve_l.textureOverride, 'sleeve_l_hit_recoil');
  assert.equal(fallbackEvents.length, 0);
  rig.applyPose('warrior', 'nonexistent_pose', 0);
  assert.equal(fallbackEvents.length, 1);
  rig.destroy();

  // -------------------------------------------------------------------------
  // 6. Telemetry tracker sanity check (missing slot texture + legacy chest + missing socket)
  // -------------------------------------------------------------------------
  const tracker = new RigTelemetryTracker({ enabled: false, throttleMs: 5000 });
  const missKey = tracker.recordMissingSlotTexture('warrior', 'strike', 0, 'weapon:axe_handaxe');
  assert.equal(missKey, '(warrior, strike, 0, weapon:axe_handaxe)');
  tracker.recordLegacyChestFallback('chest_plate');
  tracker.recordMissingSocketEntry('warrior', 'jump', 0, 'missing_anim');
  const rep = tracker.getReport();
  assert.equal(rep.enabled, false);
  assert.equal(rep.totalFallbackHits, 3);
  assert.equal(rep.missingSlotTextures[missKey], 1);
  assert.equal(rep.legacyChestFallbacks.chest_plate, 1);

  // -------------------------------------------------------------------------
  // 7. Legacy chest-only fallback count (all real chest sprites until pre-split packs are authored)
  // -------------------------------------------------------------------------
  const legacyChestKeys = Object.keys(GEAR_SPRITE_META || {}).filter(
    (k) => k.startsWith('chest_') || k.endsWith('_chest') || k.endsWith('_cuirass'),
  );

  console.log('=== PixiJS Rig Verification Passed ===');
  console.log(`PIXI_RIG_DEFAULT_ENABLED: ${PIXI_RIG_DEFAULT_ENABLED} (safe opt-in until F8 check passes)`);
  console.log(`Real offline-sliced hero body-part crops verified: ${verifiedCrops}/84 (zero synthetic geometry)`);
  console.log(`Validated ${expectedBuilds.length} builds × ${expectedAnims.length} animations (${checkedFrames} frames, front + *_back).`);
  console.log(`Negative schema checks: 5/5 caught. Controller & telemetry checks: PASS.`);
  console.log(
    `Transitional real chest sprites mounted on 'chest' socket (${legacyChestKeys.length}): ${legacyChestKeys.join(', ')}`,
  );
}

main().catch((err) => {
  console.error('Rig verification FAILED:', err);
  process.exit(1);
});
