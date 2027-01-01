# PixiJS v8 Bone/Socket Character & Equipment Rig (`arena/src/rig/`)

`arena/src/rig/` is the single source of truth for character and equipment rendering in the main WebGL/PixiJS arena loop.

> **Scope note:** Canvas 2D fallback (`arena/src/render/worldRenderer.js`) and UI portraits (`arena/src/ui/splashScreen.js`) intentionally remain on `drawHeroArticulated` for now. Do **not** slice legacy `*_strip6.webp` or combined `chest_*.webp` / `set_*_chest.webp` sprites at runtime.

---

## 1. Rig Hierarchy & Render Passes

```
root (isometric ground/sort origin)
 ├── pelvis
 │    ├── leg_l
 │    ├── leg_r
 │    └── torso (carries build height scale; width aspect applied to torso/chest/mantle sprites)
 │         ├── head            -> socket: head
 │         ├── upper_arm_l     -> socket: sleeve_l
 │         │    └── forearm_l
 │         │         └── hand_l -> socket: shield
 │         ├── upper_arm_r     -> socket: sleeve_r
 │         │    └── forearm_r
 │         │         └── hand_r -> socket: weapon
 │         └── (torso sockets: chest, mantle)
 └── RenderLayers: back -> mid -> front (cross-bone 3-pass draw order + zIndex)
```

All equipment and body-part sprites stay parented to their bone/socket `PIXI.Container`s for exact transform inheritance, while PixiJS v8 `RenderLayer`s (`back`, `mid`, `front`) reorder draw passes dynamically per frame so arms, weapons, and mantles can cross cleanly behind or in front of the torso.

---

## 2. Feature Flag, Fallback & Debug Tools

| Mechanism | Purpose | Default |
|---|---|---|
| `PIXI_RIG_ENABLED` (`arena/src/rig/config.ts`) | Opt-in flag for PixiJS bone/socket rig in WebGL/PixiJS arena | **`false`** (until chopped hero crops pass F8 `walk`/`strike`/`hit` check) |
| URL `?pixiRig=1` / `?pixiRig=0` | Highest-priority override (disabling falls back to legacy PixiJS `_updateHeroStamp`, **not** Canvas 2D) | — |
| `localStorage['sf16_pixi_rig_opt_in']` | Persisted by Debug Tools **Pixi Rig (Beta)** checkbox | — |
| Env `VITE_PIXI_RIG_ENABLED` | Build-time override (`"0"` or `"1"`) | — |
| `F8` or `?rigDebug=1` | Toggles **Rig Overlay [F8]** (bone links, joint crosshairs, socket `[B]/[M]/[F]` labels, red `MISSING:` asset tag) | `false` |
| Debug Tools **Rig Telemetry** or `?rigTelemetry=1` | Enables throttled console summary of missing `(buildId, animName, frameIndex, slot)` textures, legacy chest fallbacks, and missing sockets | `false` |

All Debug Tools controls (`Rig Overlay [F8]`, pose lock/stepping, `Flip`, `Test Hit`) call `.blur()` on interaction so normal combat controls (`WASD`, `Space`, `1-4`, mouse) keep focus.

### Zero Procedural / Synthetic Geometry Policy
`heroRigAdapter.ts` and `CharacterRigController.ts` never synthesize rectangles, capsules, or placeholder armor. Body parts (`head`, `torso`, `arm_l`, `arm_r`, `leg_l`, `leg_r`) come strictly from offline-sliced real hero sheet crops (`arena/assets/sprites/heroes/parts/*.webp`), and equipment sockets bind real loaded gear sprites (`weapon`, `shield`, `head`/crown, and transitional `chest` sprite). If any required crop or equipped slot texture is missing, the missing `(buildId, animName, frameIndex, slot)` key is logged via telemetry and rendering falls back cleanly to the legacy PixiJS sprite stamp (or displays a red `MISSING:` tag under `F8` debug mode).

### Offline Hero Sheet Slicing
Crop coordinates, seam overlaps (`+4px` around joint pivots), and limb-isolation clip polygons live in `arena/src/rig/heroPartCrops.ts`. Regenerate all 84 lossless cropped part `.webp` files (`7 classes × front/back × 6 parts`) anytime a hero sheet updates:

```bash
node scripts/slice-hero-parts.mjs
```

---

## 3. Unified Socket Manifest Schema

Manifests (`UnifiedSocketManifest` in `arena/src/rig/types.ts`) are keyed by `(buildId, animName, frameIndex)`:

- **Front animations:** `idle`, `walk` (4 frames), `windup`, `strike`, `hit`
- **Back animations (explicit — never mirrored from front):** `idle_back`, `walk_back` (4 frames), `windup_back`, `strike_back`, `hit_back`
- **Unified 7 slots:** `head`, `chest`, `mantle`, `sleeve_l`, `sleeve_r`, `weapon`, `shield`
- **Per-slot entry:** `{ x, y, rotation, scaleX, scaleY, layer: 'back' | 'mid' | 'front', boneId?, zOrder?, pivotX?, pivotY?, visible?, textureOverride? }`

Legacy front/back pin tables in `HERO_REF_SPECS` (`arena/src/render/hero.js`) are **deprecated** and used only by `migrateLegacyHeroSpecsToManifest(...)` and the rollback/Canvas 2D path.

---

## 4. Pre-Split Armor Slot Contract (Art & Asset Batches)

Going forward, armor sets must be exported as **pre-split per-slot textures** rather than combined `chest_*.webp` / `set_*_chest.webp` sheets, and registered via `registerPreSplitArmorPack(chestKey, pack)` in `arena/src/rig/heroRigAdapter.ts`.

### Required & Optional Slot Textures

All dimensions are authored in rig reference pixel space (`referenceSizePx = 160`, nearest-neighbor pixel art, transparent background, 1px dark outline `#0f0c14`–`#120f17`). Pivots are **joint-aligned** (normalized `0..1` unless `pivotUnit: 'px'` is specified):

| Slot | Required | Default Bone | Reference Size (px) | Joint-Aligned Pivot `(pivotX, pivotY)` | Layer Behavior | Notes |
|---|---|---|---|---|---|---|
| `chest` | **Yes** | `torso` | `28 × 42` | `(0.50, 0.10)` — collar / upper sternum | `mid` | Core cuirass/tunic only. **Must NOT include sleeves or shoulder caps** (arms swing independently). Inherits build `torsoScaleX / torsoScaleY` aspect automatically. |
| `mantle` | Optional | `torso` | `34 × 48` (base) | `(0.50, 0.08)` — collar clasp | `back` on front views; **`front` on `*_back` views** | Cloak / shoulder cape / hood drape. Keep collar clasp centered on `(0.50, 0.08)`. |
| `sleeve_l` | Optional | `upper_arm_l` | `12 × 15..20` | `(0.50, 0.16)` — left shoulder joint | Follows arm pass (`back` / `mid` / `front`) | Upper-arm sleeve / pauldron cap oriented straight down (`0 rad` = hanging along `+Y`). Rotates with `upper_arm_l`. |
| `sleeve_r` | Optional | `upper_arm_r` | `12 × 15..20` | `(0.50, 0.16)` — right shoulder joint | Follows arm pass (`back` / `mid` / `front`) | Weapon-arm sleeve / pauldron cap oriented straight down (`0 rad` = hanging along `+Y`). Rotates with `upper_arm_r`. |

### Back-View Variants (`back`)

Provide optional `pack.back` (`{ chest?, mantle?, sleeve_l?, sleeve_r? }`) for `*_back` animations whenever front details (buckles, breastplate crests, open tunic lapels) differ from the back view. Any omitted `back.*` field falls back to the front texture.

### Extreme-Pose `strike` / `hit` Texture Overrides

On extreme swing/recoil frames where pure rigid rotation clips or flattens silhouettes, `CharacterRigController` resolves `slotTf.textureOverride` keys from each slot asset's `frameOverrides` map (or global `registerTextureOverride`):

| Override Key | Slot | Triggered On | Reference Size (px) | Art Direction |
|---|---|---|---|---|
| `mantle_strike_sweep` | `mantle` | `strike`, `strike_back` | `42 × 48` | Wider billowing cloak flare trailing opposite the weapon follow-through; keep collar pivot at `(0.50, 0.08)`. |
| `sleeve_r_strike_foreshortened` | `sleeve_r` | `strike`, `strike_back` | `14 × 12..16` | Foreshortened/compressed weapon-arm sleeve & pauldron for forward thrust/cleave; keep shoulder pivot at `(0.50, 0.16)`. |
| `sleeve_l_hit_recoil` | `sleeve_l` | `hit`, `hit_back` | `13 × 13..17` | Raised/flared off-hand guard sleeve during hitstun recoil; keep shoulder pivot at `(0.50, 0.16)`. |

### Registration Example

```ts
import { registerPreSplitArmorPack } from './arena/src/rig';

registerPreSplitArmorPack('set_warden_chest', {
  isPlaceholder: false,
  chest:    { texture: texChest,   pivotX: 0.5, pivotY: 0.10, itemId: 'set_warden_chest' },
  mantle:   {
    texture: texMantle,
    pivotX: 0.5,
    pivotY: 0.08,
    itemId: 'set_warden_chest:mantle',
    frameOverrides: { mantle_strike_sweep: texMantleStrike },
  },
  sleeve_l: {
    texture: texSleeveL,
    pivotX: 0.5,
    pivotY: 0.16,
    itemId: 'set_warden_chest:sleeve_l',
    frameOverrides: { sleeve_l_hit_recoil: texSleeveLHit },
  },
  sleeve_r: {
    texture: texSleeveR,
    pivotX: 0.5,
    pivotY: 0.16,
    itemId: 'set_warden_chest:sleeve_r',
    frameOverrides: { sleeve_r_strike_foreshortened: texSleeveRStrike },
  },
  back: {
    chest:  { texture: texChestBack,  pivotX: 0.5, pivotY: 0.10, itemId: 'set_warden_chest:back' },
    mantle: { texture: texMantleBack, pivotX: 0.5, pivotY: 0.08, itemId: 'set_warden_chest:mantle_back' },
  },
});
```

Unregistered legacy chest items (`chest_*.webp`, `set_*_chest.webp`) automatically fall back to mounting their existing combined texture on the `chest` slot only (with `mantle`, `sleeve_l`, `sleeve_r` cleared and zero runtime slicing), and are reported under `legacyChestFallbacks` when telemetry is enabled.

---

## 5. Verification & Regression Testing

Run the automated manifest, migration, layer-swap, and hotspot audit suite:

```bash
node scripts/verify-rig.mjs
npx tsc --noEmit
```
