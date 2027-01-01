/**
 * SiegeForge 16 — Isometric Pixel Action-RPG Engine
 * - 2:1 Isometric projection with Y-sorted depth rendering & imageSmoothingEnabled = false
 * - Solid arena pillar & perimeter wall collision boxes (respected by actors, dashes, teleports, projectiles, minions)
 * - Modular Skill Animation & VFX Primitive Executor (motions, arc_sweep, projectile_volley, ground_zone, aura_ring, summon_or_detonate, multi_slash)
 * - 7 Playable Classes × 4 Active Skills (1-4 / Q-E-R-F) + Sandbox / Progression (Lvl 1/2/4/6)
 * - Persistent Enemy Corpses (15s decay, cap 20) + Autonomous 32x32 Skeleton Minions (up to 4)
 */

import { resolveTagProfile } from './lexicon.js';
import {
  getTintedSprite,
  sampleSpriteColors,
  computeHeroPose,
  drawHeroArticulated,
  drawCompanionArticulated,
} from './sprites.js';
import {
  drawCompositeEnemy,
  getEnemyHitRadius,
  getEnemyScreenHitbox,
  getEnemyWorldHeightM,
} from './render/enemies.js';
import { drawCompositeNpc } from './render/npcs.js';
import { drawFloorLootDrop } from './render/items.js';
import { worldRendererMethods } from './render/worldRenderer.js';
import { PixiArenaRenderer } from './render/pixiRenderer.js';
import { MinimapRenderer } from './render/minimap.js';
import { CoopSession } from './net/coopSession.js';
import {
  ENEMY_SKILL_THEMES,
  getEnemySkillPacing,
  pickEnemySkill,
  resolveEnemyProjectileSpec,
  resolveEnemySkillTheme,
} from './core/enemySkills.js';
import { createServiceSession } from './core/services.js';
import {
  validateItemEntry,
  sanitizeItemList,
  getDurabilityState,
  getEffectiveItemStats,
  applyCombatDurabilityWear,
  repairEquipment,
  salvageGearItem,
  upgradeGearItem,
  buyMerchantItem,
  sellBagItem,
  useConsumableItem,
  gambleGearItem,
  reforgeGearItem,
  respecSkillTree as respecSkillTreeEconomy,
  getGambleCost,
  getReforgeCost,
  getRespecCost,
} from './core/economy.js';
import { initVfxAtlas, getVfxSprite, resolveArrowStyleForEquipment } from './vfxSprites.js';
import {
  getBakedChunkGround,
  drawPixelProp,
  drawDenVisual,
  drawBossShrineVisual,
  drawEdgePortalVisual,
} from './terrainArt.js';
import { preloadMap2Assets } from './render/map2Assets.js';
import { preloadMap3Assets } from './render/map3Assets.js';
import { preloadMap4Assets } from './render/map4Assets.js';
import { preloadMap5Assets } from './render/map5Assets.js';
import {
  computeWallConnections,
  getObstacleScreenBounds,
  getPlayerScreenBodyRect,
  isPlayerOccludedByObstacle,
  isStructureKind,
  updateObstacleOcclusionAlpha,
} from './render/structures.js';
import {
  CLASS_DEFS,
  SKILL_UNLOCK_LEVELS,
  getWarriorSkillsForLoadout,
  getRangerSkillsForLoadout,
  getWitchSkillsForLoadout,
  getClericSkillsForLoadout,
  getAssassinSkillsForLoadout,
  getNecromancerSkillsForLoadout,
  getPaladinSkillsForLoadout,
} from './skills.js';
import { WARRIOR_LOADOUT_PRESETS, resolveWarriorLoadout } from './data/warriorBuild.js';
import { RANGER_BUILD_PRESETS, resolveRangerLoadout } from './data/rangerBuild.js';
import { WITCH_BUILD_PRESETS, resolveWitchLoadout } from './data/witchBuild.js';
import { CLERIC_BUILD_PRESETS, resolveClericLoadout } from './data/clericBuild.js';
import { ASSASSIN_BUILD_PRESETS, resolveAssassinLoadout } from './data/assassinBuild.js';
import { NECROMANCER_BUILD_PRESETS, resolveNecromancerLoadout } from './data/necromancerBuild.js';
import { PALADIN_BUILD_PRESETS, resolvePaladinLoadout } from './data/paladinBuild.js';
import {
  getClassSkillTree,
  getTotalSkillPoints,
  getSpentSkillPoints,
  investNode,
  refundNode,
  buildPresetRanks,
  getSkillRankModifiers,
  computeSkillTreeBonuses,
} from './data/skillTree.js';
import { getCompanionDefForClass } from './data/companions.js';
import { HERO_RADIUS_M } from './data/worldScale.js';
import { TILE_W, TILE_H, HERO_RENDER_PX_SCALED, RENDER_SCALE } from './render/renderScale.js';
import { getWorldArcDef } from './data/worldArc.js';
import { buildDenInstanceZone } from './core/mapGen.js';
import { pointHitsCaveWall, resolveCaveWallCollision } from './core/caveLayout.js';
import {
  pointHitsTerrainWall,
  resolveTerrainWallCollision,
} from './core/worldTerrainLayout.js';
import { resolveMirroredArrival } from './core/transitions.js';
import {
  HERO_SKILL_STANCES,
  initHeroAnimState,
  startHeroActionMotion,
  tickHeroAnimState,
  applyHeroFacing,
  resolveWeaponMotionOverride,
} from './core/heroAnim.js';
import {
  renderProjectiles,
  renderParticlesAndFloatText,
} from './render/projectiles.js';
import { createRng } from './core/prng.js';
import { SpatialGrid } from './core/spatialGrid.js';
import {
  ChunkManager,
  CHUNK_SIZE,
  DEFAULT_ACTIVE_CHUNK_RADIUS,
  getChunkCoords,
  generateChunkContent,
} from './core/chunkGen.js';
import {
  ACTIVE_SIM_RADIUS,
  SLEEP_SIM_RADIUS,
  updateActiveSimulation,
} from './core/activeSimulation.js';
import {
  instantiateEnemyFromLineage,
  instantiateEnemyPack,
  instantiateBoss,
  applyEnemyAuras,
} from './core/enemyGen.js';
import { getSkillResourceRule } from './data/resources.js';
import { getBasicAttackForClass } from './data/basicAttacks.js';
import {
  createResourceState,
  tickResource,
  applyHitResourceGain,
  canAffordSkill,
  applySkillResource,
} from './core/resources.js';
import {
  computeCompanionStats,
  createCompanionState,
  stepCompanion,
  triggerCatRetaliation,
} from './core/companions.js';
import {
  INTENT_TYPES,
  IntentQueue,
  dispatchIntent,
  createMoveToIntent,
  createCastSkillIntent,
  createBasicAttackIntent,
  createSetTargetIntent,
  createClearTargetIntent,
  createControlModeIntent,
} from './core/intents.js';
import {
  BASE_DODGE_CAP,
  ABSOLUTE_DODGE_CAP,
  MIN_ATTACK_COOLDOWN_SEC,
  applyStatus,
  applyStunWithDR,
  tickStatuses,
  computeDamage,
  computeDirectHeal,
  computeHeroCombatStats,
  resolvePlayerMitigation,
  resolveEnemyVariantTrait,
} from './core/combat.js';
import { executeSkillPrimitive } from './core/skillExecutor.js';
import { getEnemyDefById, createAllEnemies } from './entities.js';
import {
  DEFAULT_ZONE_ID,
  ZONE_ORDER,
  ZONES,
  ZONE_LIST,
  resolveZoneId,
  getZoneDef,
  reseedZone,
} from './maps.js';
import {
  createProgressionState,
  canEnterZone,
  recordBossDefeated,
  getForwardCampWaypoints,
} from './core/progression.js';
import {
  EQUIP_SLOTS,
  RARITIES,
  createStarterEquipment,
  createStarterBag,
  createClassStarterHandItem,
  mergeOrAddBagItem,
  isItemCompatibleWithClass,
  generateRandomDrop,
  buildGearItem,
  collectEquipmentMythicHooks,
  collectEquipmentSetBonuses,
} from './gear.js';

const DEFAULT_ARENA_SIZE = 36;
const DEFAULT_HALF_ARENA = DEFAULT_ARENA_SIZE / 2;

const MAX_CORPSES = 20;
const CORPSE_DECAY_SEC = 15.0;
const MAX_PARTICLES = 180;
const MAX_FLOAT_TEXTS = 40;
const MAX_SLASHES = 36;

export class ArenaEngine {
  constructor(canvas, callbacks) {
    this.canvas = canvas;
    // Do NOT call getContext('2d') eagerly so PixiJS WebGL can acquire the canvas context cleanly.
    this.ctx = null;
    this.pixiRenderer = null;
    this.usePixi = false;
    this._viewW = Math.max(320, Math.floor(canvas?.clientWidth || canvas?.width || 800));
    this._viewH = Math.max(240, Math.floor(canvas?.clientHeight || canvas?.height || 600));
    this.callbacks = callbacks;
    this._hudDirty = false;
    this._lastHudFlushTs = 0;
    this._drawables = [];
    this._mythicProcCds = {};
    this._cachedSetBonuses = null;
    this._cachedMythicHooks = null;
    this._enemyGrid = new SpatialGrid(3.0);
    this._gridScratch = [];
    this.minimap = new MinimapRenderer();
    this.showMinimap = true;
    this.coopSession = null;
    this.remotePlayers = new Map();

    this.paused = false;
    this.modalOpen = false;
    this.gameOver = false;
    this.time = 0;
    this.rafId = null;
    this.lastTs = 0;
    this._lastDt = 0.016;

    this.classId = 'warrior';
    this.progressionMode = false; // false = Sandbox (all 4 skills unlocked), true = Live Mode (Lvl 1/2/4/6 + staged maps)
    this.progressionState = createProgressionState({ mode: 'sandbox' });
    this.controlMode = 'wasd'; // 'wasd' | 'click_move'

    // Input & Intent state
    this.keys = new Set();
    this.mouseScreen = { x: 0, y: 0, active: false };
    this.mouseLockEnabled = false;
    this.mouseLocked = false;
    this._mouseLockErrorBannerPending = false;
    this.mouseDown = false;
    this.rightMouseDown = false;
    this.moveTarget = null;
    this.moveMarkers = [];
    this.lockedTargetId = null;
    this.intentQueue = new IntentQueue();

    // Camera & hit-stop micro-freeze
    this.cam = { x: 0, y: 0, shake: 0 };
    this.hitStopTimer = 0;
    this.arenaSize = DEFAULT_ARENA_SIZE;
    this.halfArena = DEFAULT_HALF_ARENA;
    this._inSafeZone = false;

    // Roster & Gear refs
    this.enemyDefs = [];
    this.itemDefs = [];
    this.partnerDef = null;

    // Entities & VFX
    this.player = null;
    this.partner = null;
    this.rangerPetKey = 'falcon';
    this.warriorLoadout = resolveWarriorLoadout(WARRIOR_LOADOUT_PRESETS.hybrid);
    CLASS_DEFS.warrior.skills = getWarriorSkillsForLoadout(this.warriorLoadout);
    this.rangerLoadout = resolveRangerLoadout(RANGER_BUILD_PRESETS.hybrid);
    CLASS_DEFS.ranger.skills = getRangerSkillsForLoadout(this.rangerLoadout);
    this.witchLoadout = resolveWitchLoadout(WITCH_BUILD_PRESETS.hybrid);
    CLASS_DEFS.witch.skills = getWitchSkillsForLoadout(this.witchLoadout);
    this.clericLoadout = resolveClericLoadout(CLERIC_BUILD_PRESETS.hybrid);
    CLASS_DEFS.cleric.skills = getClericSkillsForLoadout(this.clericLoadout);
    this.assassinLoadout = resolveAssassinLoadout(ASSASSIN_BUILD_PRESETS.hybrid);
    CLASS_DEFS.assassin.skills = getAssassinSkillsForLoadout(this.assassinLoadout);
    this.necromancerLoadout = resolveNecromancerLoadout(NECROMANCER_BUILD_PRESETS.hybrid);
    CLASS_DEFS.necromancer.skills = getNecromancerSkillsForLoadout(this.necromancerLoadout);
    this.paladinLoadout = resolvePaladinLoadout(PALADIN_BUILD_PRESETS.hybrid);
    CLASS_DEFS.paladin.skills = getPaladinSkillsForLoadout(this.paladinLoadout);
    this.skillTreeRanks = {};
    for (const cid of Object.keys(CLASS_DEFS)) {
      this.skillTreeRanks[cid] = buildPresetRanks(
        cid,
        'hybrid',
        getTotalSkillPoints({ level: 1, progressionMode: this.progressionMode })
      );
    }
    this.skillTreeBonuses = computeSkillTreeBonuses(this.classId, this.skillTreeRanks[this.classId] || {});
    this.partnerUnlocked = false;
    this.debugPartnerUnlock = false;
    this.enemies = [];
    this.minions = []; // Autonomous 32x32 skeletons
    this.corpses = []; // Persistent fallen enemy corpses
    this.projectiles = [];
    this.slashes = [];
    this.rings = [];
    this.groundZones = [];
    this.particles = [];
    this.floatTexts = [];
    this.xpOrbs = [];
    this.ghosts = [];
    this.lightnings = [];
    this.tethers = [];
    this.groundWedges = [];
    this.earthSpikes = [];
    this.groundDrops = [];
    this.altHeld = false;
    this.ctrlHeld = false;
    this.shiftHeld = false;
    this.vHeld = false;
    this.inspectKey = 'shift'; // 'shift' | 'v' | 'ctrl' | 'alt'
    this.showLabelsToggle = false;
    this.hoveredDrop = null;
    this.pendingPickupDrop = null;
    this.npcs = [];
    this.hoveredNpc = null;
    this.hoveredEnemy = null;
    this.pendingInteractNpc = null;
    this.activeNpcId = null;
    this.activeServiceSession = null;
    this.clearedDens = new Set();
    this.activeDenContext = null;
    this.nearbyDen = null;
    this.lastClientPos = { x: 0, y: 0 };

    // 7-Slot Character Equipment & Bag
    this.gold = 250;
    this.equipment = this._sanitizeEquipment(createStarterEquipment());
    this.bag = sanitizeItemList(createStarterBag()).items;
    this.scannedTemplates = [];

    // Progression & Sandbox Zone state
    this.wave = 1;
    this.kills = 0;
    this.waveRemainingToSpawn = 0;
    this.spawnTimer = 0;
    this.waveClearTimer = 0;

    this.currentZoneId = DEFAULT_ZONE_ID;
    this.currentZone = null;
    this.currentZoneSeed = null;
    this.zoneSeeds = {};
    this.obstacles = [];
    this.wallConnections = new Map();
    this.chunkManager = null;
    this._lastChunkKey = null;
    this._allZoneDens = null;
    this.performanceMode = false;
    this.renderScale = 1;
    this._frameShakeX = 0;
    this._frameShakeY = 0;
    this._caveVignetteCache = new Map();
    this._obsGridCache = null;
    this._obsQueryStamp = 0;
    this.spawnPoints = [];
    this.secretZones = [];
    this.edgeExits = [];
    this.dens = [];
    this.candidateBossSpots = [];
    this.bossAnchor = null;
    this.exitCooldown = 0;
    this.arrivalSafeBuffer = null;
    this.clearedDens = new Set();
    this.activeDenContext = null;
    this.nearbyDen = null;
    this.sandboxInspector = {
      showHitboxes: false,
      showSpawns: false,
      showDestructibles: false,
      showSecrets: false,
      showEnemyMeta: false,
      showBossSpots: false,
      showDens: false,
    };
    this.debugInspector = {
      hitboxes: false,
      spawns: false,
      destructibles: false,
      secrets: false,
      enemyMeta: false,
      bossSpots: false,
      dens: false,
    };

    this._bindEvents();
    this._initRenderer();
  }

  _initRenderer() {
    if (!this.canvas || typeof document === 'undefined') return;
    const scale = this.performanceMode ? 0.75 : 1;
    this.renderScale = scale;
    const physW = Math.max(240, Math.floor(this._viewW * scale));
    const physH = Math.max(240, Math.floor(this._viewH * scale));
    this.pixiRenderer = new PixiArenaRenderer(this);
    this.pixiRenderer.init(this.canvas, physW, physH, scale).then((ok) => {
      if (ok && this.pixiRenderer?.ready) {
        this.usePixi = true;
        const curScale = this.performanceMode ? 0.75 : 1;
        this.renderScale = curScale;
        this.pixiRenderer.resize(
          Math.max(240, Math.floor(this._viewW * curScale)),
          Math.max(240, Math.floor(this._viewH * curScale)),
          curScale
        );
      } else {
        this.usePixi = false;
        this.ctx = this.canvas.getContext('2d', { alpha: false });
        const curScale = this.performanceMode ? 0.75 : 1;
        this.renderScale = curScale;
        this.canvas.width = Math.max(240, Math.floor(this._viewW * curScale));
        this.canvas.height = Math.max(240, Math.floor(this._viewH * curScale));
      }
    });
  }

  init({ enemyDefs, partnerDef, itemDefs, initialZoneId = DEFAULT_ZONE_ID }) {
    initVfxAtlas();
    preloadMap2Assets();
    preloadMap3Assets();
    preloadMap4Assets();
    preloadMap5Assets();
    this.enemyDefs = enemyDefs && enemyDefs.length ? enemyDefs : createAllEnemies();
    this.partnerDef = partnerDef;
    this.itemDefs = itemDefs;
    this.restart(initialZoneId);
  }

  setClass(classId) {
    if (!CLASS_DEFS[classId]) return;
    this.classId = classId;
    if (this.player) {
      this.player.skillCds = [0, 0, 0, 0];
      this.player.orbitBuff = null;
      this.player.activeBuffs = {};
      this.minions = [];
      this.player.resourceState = createResourceState(classId);
      this._syncPlayerResourceFields();
      // Enforce class hand rules on MainHand & OffHand and auto-equip a compatible weapon/offhand
      const rarityRank = { scanned: 4, rare: 3, magic: 2, common: 1 };
      for (const slot of ['MainHand', 'OffHand']) {
        const cur = this.equipment[slot];
        if (cur && !isItemCompatibleWithClass(cur, classId)) {
          this.bag.unshift(cur);
          this.equipment[slot] = null;
        }
        if (!this.equipment[slot]) {
          let bestIdx = -1;
          let bestScore = -1;
          for (let i = 0; i < this.bag.length; i++) {
            const cand = this.bag[i];
            if (cand && cand.slot === slot && isItemCompatibleWithClass(cand, classId)) {
              const score = (rarityRank[cand.rarity] || 0) * 100 + (cand.level || 1);
              if (score > bestScore) {
                bestScore = score;
                bestIdx = i;
              }
            }
          }
          if (bestIdx >= 0) {
            this.equipment[slot] = this.bag.splice(bestIdx, 1)[0];
          } else {
            this.equipment[slot] = createClassStarterHandItem(classId, slot, Math.max(1, this.player.level || 1));
          }
        }
      }
      this.recomputePlayerStats(false);
    }
    this._syncClassCompanion(false);
    this.callbacks.onBanner?.(`CLASS: ${CLASS_DEFS[classId].name.toUpperCase()}`);
    this._requestHudUpdate();
  }

  getRangerPet() {
    return this.rangerPetKey;
  }

  setRangerPet(petKey) {
    if (!['falcon', 'wolf', 'bear'].includes(petKey)) return;
    this.rangerPetKey = petKey;
    if (this.classId === 'ranger') {
      this._syncClassCompanion(true);
      this.callbacks.onBanner?.(`COMPANION: ${this.partnerDef?.name?.toUpperCase() || petKey.toUpperCase()}`);
      this._requestHudUpdate();
    }
  }

  getWarriorLoadout() {
    return [...this.warriorLoadout];
  }

  setWarriorLoadout(skillIds) {
    this.warriorLoadout = resolveWarriorLoadout(skillIds);
    CLASS_DEFS.warrior.skills = getWarriorSkillsForLoadout(this.warriorLoadout);
    if (this.player && this.classId === 'warrior') {
      this.player.skillCds = [0, 0, 0, 0];
    }
    this._requestHudUpdate();
    return [...this.warriorLoadout];
  }

  applyWarriorPreset(presetId) {
    const resolved = resolveWarriorLoadout(presetId);
    const out = this.setWarriorLoadout(resolved);
    const label = typeof presetId === 'string' ? presetId.toUpperCase() : 'CUSTOM';
    this.callbacks.onBanner?.(`WARRIOR BUILD: ${label}`);
    return out;
  }

  getRangerLoadout() {
    return [...this.rangerLoadout];
  }

  setRangerLoadout(skillIds) {
    this.rangerLoadout = resolveRangerLoadout(skillIds);
    CLASS_DEFS.ranger.skills = getRangerSkillsForLoadout(this.rangerLoadout);
    if (this.player && this.classId === 'ranger') {
      this.player.skillCds = [0, 0, 0, 0];
      if (this.partner && this.partnerUnlocked) {
        this._syncPartnerStats(false);
      }
    }
    this._requestHudUpdate();
    return [...this.rangerLoadout];
  }

  applyRangerPreset(presetId) {
    const resolved = resolveRangerLoadout(presetId);
    const out = this.setRangerLoadout(resolved);
    const label = typeof presetId === 'string' ? presetId.toUpperCase() : 'CUSTOM';
    this.callbacks.onBanner?.(`RANGER BUILD: ${label}`);
    return out;
  }

  getWitchLoadout() {
    return [...this.witchLoadout];
  }

  setWitchLoadout(skillIds) {
    this.witchLoadout = resolveWitchLoadout(skillIds);
    CLASS_DEFS.witch.skills = getWitchSkillsForLoadout(this.witchLoadout);
    if (this.player && this.classId === 'witch') {
      this.player.skillCds = [0, 0, 0, 0];
    }
    this._requestHudUpdate();
    return [...this.witchLoadout];
  }

  applyWitchPreset(presetId) {
    const resolved = resolveWitchLoadout(presetId);
    const out = this.setWitchLoadout(resolved);
    const label = typeof presetId === 'string' ? presetId.toUpperCase() : 'CUSTOM';
    this.callbacks.onBanner?.(`WITCH BUILD: ${label}`);
    return out;
  }

  getClericLoadout() {
    return [...this.clericLoadout];
  }

  setClericLoadout(skillIds) {
    this.clericLoadout = resolveClericLoadout(skillIds);
    CLASS_DEFS.cleric.skills = getClericSkillsForLoadout(this.clericLoadout);
    if (this.player && this.classId === 'cleric') {
      this.player.skillCds = [0, 0, 0, 0];
    }
    this._requestHudUpdate();
    return [...this.clericLoadout];
  }

  applyClericPreset(presetId) {
    const resolved = resolveClericLoadout(presetId);
    const out = this.setClericLoadout(resolved);
    const label = typeof presetId === 'string' ? presetId.toUpperCase() : 'CUSTOM';
    this.callbacks.onBanner?.(`CLERIC BUILD: ${label}`);
    return out;
  }

  getAssassinLoadout() {
    return [...this.assassinLoadout];
  }

  setAssassinLoadout(skillIds) {
    this.assassinLoadout = resolveAssassinLoadout(skillIds);
    CLASS_DEFS.assassin.skills = getAssassinSkillsForLoadout(this.assassinLoadout);
    if (this.player && this.classId === 'assassin') {
      this.player.skillCds = [0, 0, 0, 0];
    }
    this._requestHudUpdate();
    return [...this.assassinLoadout];
  }

  applyAssassinPreset(presetId) {
    const resolved = resolveAssassinLoadout(presetId);
    const out = this.setAssassinLoadout(resolved);
    const label = typeof presetId === 'string' ? presetId.toUpperCase() : 'CUSTOM';
    this.callbacks.onBanner?.(`ASSASSIN BUILD: ${label}`);
    return out;
  }

  getNecromancerLoadout() {
    return [...this.necromancerLoadout];
  }

  setNecromancerLoadout(skillIds) {
    this.necromancerLoadout = resolveNecromancerLoadout(skillIds);
    CLASS_DEFS.necromancer.skills = getNecromancerSkillsForLoadout(this.necromancerLoadout);
    if (this.player && this.classId === 'necromancer') {
      this.player.skillCds = [0, 0, 0, 0];
    }
    this._requestHudUpdate();
    return [...this.necromancerLoadout];
  }

  applyNecromancerPreset(presetId) {
    const resolved = resolveNecromancerLoadout(presetId);
    const out = this.setNecromancerLoadout(resolved);
    const label = typeof presetId === 'string' ? presetId.toUpperCase() : 'CUSTOM';
    this.callbacks.onBanner?.(`NECROMANCER BUILD: ${label}`);
    return out;
  }

  getPaladinLoadout() {
    return [...this.paladinLoadout];
  }

  setPaladinLoadout(skillIds) {
    this.paladinLoadout = resolvePaladinLoadout(skillIds);
    CLASS_DEFS.paladin.skills = getPaladinSkillsForLoadout(this.paladinLoadout);
    if (this.player && this.classId === 'paladin') {
      this.player.skillCds = [0, 0, 0, 0];
    }
    this._requestHudUpdate();
    return [...this.paladinLoadout];
  }

  applyPaladinPreset(presetId) {
    const resolved = resolvePaladinLoadout(presetId);
    const out = this.setPaladinLoadout(resolved);
    const label = typeof presetId === 'string' ? presetId.toUpperCase() : 'CUSTOM';
    this.callbacks.onBanner?.(`PALADIN BUILD: ${label}`);
    return out;
  }

  // --- Skill Tree & Ranks API ---

  getClassLoadout(classId = this.classId) {
    const map = {
      warrior: () => this.getWarriorLoadout(),
      ranger: () => this.getRangerLoadout(),
      witch: () => this.getWitchLoadout(),
      cleric: () => this.getClericLoadout(),
      assassin: () => this.getAssassinLoadout(),
      necromancer: () => this.getNecromancerLoadout(),
      paladin: () => this.getPaladinLoadout(),
    };
    return map[classId] ? map[classId]() : [];
  }

  setClassLoadout(classId = this.classId, skillIds = []) {
    const map = {
      warrior: (ids) => this.setWarriorLoadout(ids),
      ranger: (ids) => this.setRangerLoadout(ids),
      witch: (ids) => this.setWitchLoadout(ids),
      cleric: (ids) => this.setClericLoadout(ids),
      assassin: (ids) => this.setAssassinLoadout(ids),
      necromancer: (ids) => this.setNecromancerLoadout(ids),
      paladin: (ids) => this.setPaladinLoadout(ids),
    };
    return map[classId] ? map[classId](skillIds) : [];
  }

  getSkillRank(skillId, classId = this.classId) {
    const ranks = this.skillTreeRanks?.[classId] || {};
    return Math.max(0, Number(ranks[skillId]) || 0);
  }

  getAvailableSkillPoints(classId = this.classId) {
    const total = getTotalSkillPoints({
      level: this.player?.level || 1,
      progressionMode: this.progressionMode,
    });
    const spent = getSpentSkillPoints(this.skillTreeRanks?.[classId] || {});
    return Math.max(0, total - spent);
  }

  getSkillTreeSnapshot(classId = this.classId) {
    const tree = getClassSkillTree(classId);
    const ranks = { ...(this.skillTreeRanks?.[classId] || {}) };
    const level = this.player?.level || 1;
    const totalPoints = getTotalSkillPoints({ level, progressionMode: this.progressionMode });
    const spentPoints = getSpentSkillPoints(ranks);
    const availablePoints = Math.max(0, totalPoints - spentPoints);
    const bonuses = computeSkillTreeBonuses(classId, ranks);
    const loadout = this.getClassLoadout(classId);
    return {
      classId,
      tree,
      ranks,
      totalPoints,
      spentPoints,
      availablePoints,
      bonuses,
      loadout,
      progressionMode: this.progressionMode,
      level,
    };
  }

  investSkillNode(nodeId) {
    const tree = getClassSkillTree(this.classId);
    if (!tree) return { ok: false, reason: 'No skill tree' };
    const curRanks = this.skillTreeRanks[this.classId] || {};
    const avail = this.getAvailableSkillPoints(this.classId);
    const res = investNode(tree, curRanks, nodeId, avail);
    if (!res.ok) return res;
    this.skillTreeRanks[this.classId] = res.ranks;
    this.recomputePlayerStats(false);
    this._requestHudUpdate();
    return { ok: true, ranks: res.ranks };
  }

  refundSkillNode(nodeId) {
    const tree = getClassSkillTree(this.classId);
    if (!tree) return { ok: false, reason: 'No skill tree' };
    const curRanks = this.skillTreeRanks[this.classId] || {};
    const res = refundNode(tree, curRanks, nodeId);
    if (!res.ok) return res;
    this.skillTreeRanks[this.classId] = res.ranks;
    this.recomputePlayerStats(false);
    this._requestHudUpdate();
    return { ok: true, ranks: res.ranks };
  }

  respecSkillTree() {
    this.skillTreeRanks[this.classId] = {};
    this.recomputePlayerStats(false);
    this.callbacks.onBanner?.(`${CLASS_DEFS[this.classId]?.name?.toUpperCase() || 'CLASS'} TREE RESET`);
    this._requestHudUpdate();
    return this.getSkillTreeSnapshot(this.classId);
  }

  respecSkillsWithGold(context = null) {
    const spentPoints = getSpentSkillPoints(this.skillTreeRanks?.[this.classId] || {});
    const res = respecSkillTreeEconomy({
      gold: this.gold || 0,
      spentPoints,
      level: this.player?.level || 1,
      context,
    });
    if (!res.ok) return res;
    this.gold = res.gold;
    this.skillTreeRanks[this.classId] = {};
    this.recomputePlayerStats(false);
    this.callbacks.onBanner?.(`RESPEC (-${res.cost}G)`);
    this._requestHudUpdate();
    return res;
  }

  gambleGear(context = null) {
    const zoneMapIndex = this.currentZone?.mapIndex ?? 1;
    const zoneTier = Math.max(1, Math.min(4, Math.ceil(zoneMapIndex / 2)));
    const res = gambleGearItem({
      bag: this.bag,
      gold: this.gold || 0,
      level: this.player?.level || 1,
      classId: this.classId,
      zoneTier,
      zoneMapIndex,
      context,
    });
    if (!res.ok) return res;
    this.gold = res.gold;
    this.bag = res.bag;
    this._requestHudUpdate();
    return res;
  }

  reforgeGear({ slot = null, itemId = null, context = null } = {}) {
    const res = reforgeGearItem({
      equipment: this.equipment,
      bag: this.bag,
      gold: this.gold || 0,
      slot,
      itemId,
      classId: this.classId,
      context,
    });
    if (!res.ok) return res;
    this.gold = res.gold;
    this.equipment = res.equipment;
    this.bag = res.bag;
    this.recomputePlayerStats(false);
    this._requestHudUpdate();
    return res;
  }

  applySkillTreePreset(presetId) {
    const tree = getClassSkillTree(this.classId);
    if (!tree) return null;
    const preset = tree.presets.find((p) => p.id === presetId) || tree.presets[0];
    if (!preset) return null;
    const budget = getTotalSkillPoints({
      level: this.player?.level || 1,
      progressionMode: this.progressionMode,
    });
    this.skillTreeRanks[this.classId] = buildPresetRanks(this.classId, preset.id, budget);
    this.setClassLoadout(this.classId, preset.skills);
    this.recomputePlayerStats(false);
    this.callbacks.onBanner?.(`${tree.title.toUpperCase()} BUILD: ${preset.label.toUpperCase()}`);
    this._requestHudUpdate();
    return this.getSkillTreeSnapshot(this.classId);
  }

  equipSkillToSlot(skillId, slotIndex) {
    const idx = Math.max(0, Math.min(3, Math.floor(slotIndex)));
    const tree = getClassSkillTree(this.classId);
    const node = tree?.nodeMap?.[skillId];
    if (!node || node.kind !== 'active') return { ok: false, reason: 'Not an active skill' };
    if (this.progressionMode && this.getSkillRank(skillId) < 1) {
      return { ok: false, reason: 'Invest at least 1 rank first' };
    }
    const next = this.getClassLoadout(this.classId);
    const existingIdx = next.indexOf(skillId);
    if (existingIdx === idx) return { ok: true, loadout: next };
    if (existingIdx !== -1) {
      const displaced = next[idx];
      next[idx] = skillId;
      next[existingIdx] = displaced;
    } else {
      next[idx] = skillId;
    }
    const updated = this.setClassLoadout(this.classId, next);
    return { ok: true, loadout: updated };
  }

  setModalOpen(open) {
    this.modalOpen = Boolean(open);
    if (this.modalOpen) {
      this.keys.clear();
      this.mouseDown = false;
      this.rightMouseDown = false;
      this.releaseMouseLock();
    }
  }

  isMouseLocked() {
    return Boolean(
      typeof document !== 'undefined' &&
      this.canvas &&
      document.pointerLockElement === this.canvas
    );
  }

  setMouseLockEnabled(enabled, { engageNow = false } = {}) {
    this.mouseLockEnabled = Boolean(enabled);
    if (!this.mouseLockEnabled) {
      this.releaseMouseLock();
      this.callbacks.onMouseLockChange?.({
        enabled: false,
        locked: false,
      });
      return;
    }
    this.callbacks.onMouseLockChange?.({
      enabled: true,
      locked: this.isMouseLocked(),
    });
    if (engageNow && !this.paused && !this.modalOpen && !this.gameOver) {
      this.requestMouseLock({ silent: false });
    }
  }

  requestMouseLock({ silent = false } = {}) {
    if (!this.canvas || typeof document === 'undefined') return false;
    if (typeof this.canvas.requestPointerLock !== 'function') {
      if (!silent) {
        this.callbacks.onBanner?.('MOUSE LOCK UNAVAILABLE IN THIS BROWSER');
      }
      return false;
    }
    if (this.isMouseLocked()) return true;
    this._mouseLockErrorBannerPending = !silent;
    try {
      const maybePromise = this.canvas.requestPointerLock();
      if (maybePromise && typeof maybePromise.catch === 'function') {
        maybePromise.catch(() => {
          if (this._mouseLockErrorBannerPending) {
            this._mouseLockErrorBannerPending = false;
            this.callbacks.onBanner?.('CLICK THE ARENA TO LOCK MOUSE');
          }
        });
      }
      return true;
    } catch {
      if (!silent) {
        this.callbacks.onBanner?.('CLICK THE ARENA TO LOCK MOUSE');
      }
      return false;
    }
  }

  releaseMouseLock() {
    if (typeof document === 'undefined') return;
    if (document.pointerLockElement && typeof document.exitPointerLock === 'function') {
      try {
        document.exitPointerLock();
      } catch {
        /* ignore exitPointerLock error */
      }
    }
  }

  _syncVirtualCursorState() {
    const locked = this.isMouseLocked();
    this.mouseLocked = locked;
    if (!locked || !this.canvas) {
      this.callbacks.onVirtualCursor?.({ visible: false, x: 0, y: 0, state: 'default' });
      return;
    }
    const rect = this.canvas.getBoundingClientRect();
    const viewW = Math.max(1, this.getViewWidth());
    const viewH = Math.max(1, this.getViewHeight());
    if (!this.mouseScreen.active) {
      this.mouseScreen.x = viewW * 0.5;
      this.mouseScreen.y = viewH * 0.5;
      this.mouseScreen.active = true;
    } else {
      this.mouseScreen.x = Math.max(2, Math.min(viewW - 2, this.mouseScreen.x));
      this.mouseScreen.y = Math.max(2, Math.min(viewH - 2, this.mouseScreen.y));
    }
    const cssX = (this.mouseScreen.x / viewW) * rect.width;
    const cssY = (this.mouseScreen.y / viewH) * rect.height;
    this.lastClientPos.x = rect.left + cssX;
    this.lastClientPos.y = rect.top + cssY;
    const state = this.hoveredNpc || this.hoveredDrop
      ? 'interact'
      : this.hoveredEnemy
        ? 'enemy'
        : 'default';
    this.callbacks.onVirtualCursor?.({
      visible: true,
      x: cssX,
      y: cssY,
      state,
    });
  }

  _syncPlayerResourceFields() {
    if (!this.player || !this.player.resourceState) return;
    this.player.resource = this.player.resourceState.current;
    this.player.maxResource = this.player.resourceState.max;
  }

  _syncClassCompanion(preservePos = false) {
    const def = getCompanionDefForClass(this.classId, this.rangerPetKey);
    this.partnerDef = def;
    if (!def) {
      this.partner = null;
      this.partnerUnlocked = false;
      return;
    }
    this.partnerUnlocked = true;
    this._spawnPartnerEntity(preservePos);
  }

  setInspectKey(mode) {
    this.inspectKey = mode || 'shift';
    this._syncHoverAfterModifierChange();
  }

  isInspectModifierActive() {
    if (this.inspectKey === 'shift') return this.shiftHeld;
    if (this.inspectKey === 'v') return this.vHeld;
    if (this.inspectKey === 'ctrl') return this.ctrlHeld;
    if (this.inspectKey === 'alt') return this.altHeld;
    return this.shiftHeld;
  }

  _syncHoverAfterModifierChange() {
    if (!this.isInspectModifierActive()) {
      if (this.hoveredDrop) {
        this.hoveredDrop = null;
      }
      this.canvas.style.cursor = 'crosshair';
      this.callbacks.onHoverDrop?.(null);
      this._syncVirtualCursorState();
      return;
    }
    if (this.mouseScreen.active) {
      const hitDrop = this._hitTestGroundDrop(this.mouseScreen.x, this.mouseScreen.y);
      this.hoveredDrop = hitDrop;
      this.canvas.style.cursor = hitDrop ? 'pointer' : 'crosshair';
      this.callbacks.onHoverDrop?.(hitDrop, this.lastClientPos.x, this.lastClientPos.y);
      this._syncVirtualCursorState();
    }
  }

  setControlMode(mode) {
    this.controlMode = mode === 'click_move' ? 'click_move' : 'wasd';
    this.moveTarget = null;
    this.mouseDown = false;
    this.rightMouseDown = false;
    this.callbacks.onBanner?.(
      this.controlMode === 'click_move'
        ? 'CONTROLS: CLICK-MOVE / POINT-ATTACK'
        : 'CONTROLS: WASD MOVEMENT'
    );
    this._requestHudUpdate();
  }

  toggleControlMode() {
    this.setControlMode(this.controlMode === 'wasd' ? 'click_move' : 'wasd');
    return this.controlMode;
  }

  getLockedTarget() {
    if (!this.lockedTargetId) return null;
    const found = this.enemies.find((e) => e.id === this.lockedTargetId);
    if (!found || Math.hypot(found.x - this.player.x, found.y - this.player.y) > 14) {
      this.lockedTargetId = null;
      return null;
    }
    return found;
  }

  cycleTarget() {
    const candidates = this.enemies
      .filter((e) => Math.hypot(e.x - this.player.x, e.y - this.player.y) <= 11.5)
      .sort((a, b) => {
        const da = Math.hypot(a.x - this.player.x, a.y - this.player.y);
        const db = Math.hypot(b.x - this.player.x, b.y - this.player.y);
        return da - db;
      });

    if (candidates.length === 0) {
      this.lockedTargetId = null;
      this._addFloatText(this.player.x, this.player.y - 0.8, 'NO TARGET IN RANGE', '#94a3b8');
      return null;
    }

    const curIdx = candidates.findIndex((e) => e.id === this.lockedTargetId);
    const next = candidates[(curIdx + 1) % candidates.length];
    this.lockedTargetId = next.id;
    this._addFloatText(next.x, next.y - 0.9, `LOCKED: ${next.name}`, '#f5c542');
    return next;
  }

  clearTargetLock() {
    if (this.lockedTargetId) {
      this.lockedTargetId = null;
      this._addFloatText(this.player.x, this.player.y - 0.7, 'TARGET CLEARED', '#94a3b8');
    }
  }

  _getCurrentAim() {
    const locked = this.getLockedTarget();
    if (locked) {
      return { targetId: locked.id, x: locked.x, y: locked.y };
    }
    if (this.mouseScreen.active) {
      const hovered = this._hitTestEnemy(this.mouseScreen.x, this.mouseScreen.y);
      if (hovered) {
        return { targetId: hovered.id, x: hovered.x, y: hovered.y };
      }
      const w = this.screenToWorld(this.mouseScreen.x, this.mouseScreen.y + PROJ_VISUAL_Y_OFFSET_PX);
      return { targetId: null, x: w.x, y: w.y };
    }
    return null;
  }

  applyIntent(intent) {
    if (!intent) return null;
    switch (intent.type) {
      case INTENT_TYPES.MOVE_TO: {
        const safe = this._resolveObstacles(intent.x, intent.y, HERO_RADIUS_M);
        this.moveTarget = safe;
        if (!intent.continuous) {
          this.moveMarkers.push({ x: safe.x, y: safe.y, life: 0.45, maxLife: 0.45 });
        }
        return safe;
      }
      case INTENT_TYPES.CAST_SKILL: {
        const hasAim = intent.targetId != null || (intent.x != null && intent.y != null);
        this._intentAim = hasAim ? intent : null;
        try {
          if (intent.slot === 'primary') return this.triggerPrimaryAttack();
          if (intent.slot === 'dash') return this.triggerDash();
          return this.triggerSkill(intent.slot);
        } finally {
          this._intentAim = null;
        }
      }
      case INTENT_TYPES.BASIC_ATTACK: {
        const hasAim = intent.targetId != null || (intent.x != null && intent.y != null);
        this._intentAim = hasAim ? intent : null;
        try {
          return this.triggerBasicAttack();
        } finally {
          this._intentAim = null;
        }
      }
      case INTENT_TYPES.SET_TARGET: {
        if (intent.cycle) return this.cycleTarget();
        this.lockedTargetId = intent.targetId ?? null;
        return this.getLockedTarget();
      }
      case INTENT_TYPES.CLEAR_TARGET: {
        this.clearTargetLock();
        return null;
      }
      case INTENT_TYPES.CONTROL_MODE: {
        if (intent.mode) {
          this.setControlMode(intent.mode);
          return this.controlMode;
        }
        return this.toggleControlMode();
      }
      case INTENT_TYPES.EQUIP_ITEM: {
        if (intent.action === 'unequip') {
          return { ok: this.unequipSlot(intent.slot) };
        }
        return this.equipBagItem(intent.itemId);
      }
      case INTENT_TYPES.REPAIR_ITEM: {
        const res = repairEquipment({
          equipment: this.equipment,
          bag: this.bag,
          gold: this.gold,
          targetSlot: intent.slot || 'all',
          context: this._getActiveServiceContext(['blacksmith']),
        });
        if (res.ok) {
          this.gold = res.gold;
          this.recomputePlayerStats(false);
        }
        this._requestHudUpdate();
        this.callbacks.onServiceUpdate?.(res, this.activeServiceSession);
        return res;
      }
      case INTENT_TYPES.SALVAGE_ITEM: {
        const res = salvageGearItem({
          bag: this.bag,
          itemId: intent.itemId,
          context: this._getActiveServiceContext(['blacksmith']),
        });
        if (res.ok) {
          this.bag = res.bag;
          this.gold += res.goldGained || 0;
        }
        this._requestHudUpdate();
        this.callbacks.onServiceUpdate?.(res, this.activeServiceSession);
        return res;
      }
      case INTENT_TYPES.UPGRADE_ITEM: {
        const res = upgradeGearItem({
          equipment: this.equipment,
          bag: this.bag,
          gold: this.gold,
          itemId: intent.itemId ?? null,
          targetSlot: intent.slot ?? null,
          context: this._getActiveServiceContext(['blacksmith']),
        });
        if (res.ok) {
          this.gold = res.gold;
          this.bag = res.bag;
          if (res.succeeded) {
            this.recomputePlayerStats(false);
          }
        }
        this._requestHudUpdate();
        this.callbacks.onServiceUpdate?.(res, this.activeServiceSession);
        return res;
      }
      case INTENT_TYPES.BUY_ITEM: {
        const catalogEntry =
          this.activeServiceSession?.stock?.find((entry) => entry.catalogId === intent.catalogId) || null;
        const res = buyMerchantItem({
          bag: this.bag,
          gold: this.gold,
          catalogEntry,
          qty: intent.qty ?? 1,
          context: this._getActiveServiceContext(['equipment_merchant', 'consumable_merchant']),
        });
        if (res.ok) {
          this.gold = res.gold;
          this.bag = res.bag;
        }
        this._requestHudUpdate();
        this.callbacks.onServiceUpdate?.(res, this.activeServiceSession);
        return res;
      }
      case INTENT_TYPES.SELL_ITEM: {
        const res = sellBagItem({
          bag: this.bag,
          gold: this.gold,
          itemId: intent.itemId,
          qty: intent.qty ?? 1,
          context: this._getActiveServiceContext(['equipment_merchant', 'consumable_merchant']),
        });
        if (res.ok) {
          this.gold = res.gold;
          this.bag = res.bag;
        }
        this._requestHudUpdate();
        this.callbacks.onServiceUpdate?.(res, this.activeServiceSession);
        return res;
      }
      default:
        return null;
    }
  }

  setProgressionMode(enabled) {
    this.progressionMode = Boolean(enabled);
    if (this.progressionState) {
      this.progressionState.mode = this.progressionMode ? 'live' : 'sandbox';
    }
    // Keep skill tree allocations valid for the active mode's point budget
    const budget = getTotalSkillPoints({
      level: this.player?.level || 1,
      progressionMode: this.progressionMode,
    });
    for (const cid of Object.keys(CLASS_DEFS)) {
      const spent = getSpentSkillPoints(this.skillTreeRanks?.[cid] || {});
      if (spent > budget || (!this.progressionMode && spent === 0)) {
        this.skillTreeRanks[cid] = buildPresetRanks(cid, 'hybrid', this.progressionMode ? Math.min(1, budget) : budget);
      }
    }
    if (this.player) {
      this.recomputePlayerStats(false);
    }
    this._requestHudUpdate();
  }

  getProgressionState() {
    return this.progressionState;
  }

  getForwardCampWaypoints() {
    return getForwardCampWaypoints(this.progressionState);
  }

  returnToHub() {
    return this.loadZone('prontera_hub');
  }

  isSkillUnlocked(slotIndex) {
    if (!this.progressionMode) return true;
    const cls = CLASS_DEFS[this.classId];
    const skill = cls?.skills?.[slotIndex];
    if (skill && this.skillTreeRanks?.[this.classId]) {
      return this.getSkillRank(skill.id) >= 1;
    }
    const req = SKILL_UNLOCK_LEVELS[slotIndex] || 1;
    return (this.player?.level || 1) >= req;
  }

  /**
   * Serializes the active hero's complete persistent state for localStorage retention.
   * @param {object} [meta]
   */
  exportCharacterSnapshot(meta = {}) {
    const p = this.player || {};
    const safeZoneId = this.activeDenContext?.returnZoneId
      ? resolveZoneId(this.activeDenContext.returnZoneId)
      : resolveZoneId(this.currentZoneId || DEFAULT_ZONE_ID);

    return {
      ...meta,
      classId: this.classId,
      level: Math.max(1, Number(p.level) || 1),
      xp: Math.max(0, Math.floor(Number(p.xp) || 0)),
      xpNext: Math.max(60, Math.floor(Number(p.xpNext) || 160)),
      hp: Math.max(1, Math.round(Number(p.hp) || Number(p.maxHp) || 120)),
      maxHp: Math.max(60, Math.round(Number(p.maxHp) || 120)),
      gold: Math.max(0, Math.floor(Number(this.gold) || 0)),
      kills: Math.max(0, Math.floor(Number(this.kills) || 0)),
      wave: Math.max(1, Math.floor(Number(this.wave) || 1)),
      progressionMode: Boolean(this.progressionMode),
      progressionState: createProgressionState(this.progressionState || {}),
      currentZoneId: safeZoneId,
      controlMode: this.controlMode === 'click_move' ? 'click_move' : 'wasd',
      rangerPetKey: this.rangerPetKey || 'falcon',
      equipment: JSON.parse(JSON.stringify(this.equipment || {})),
      bag: JSON.parse(JSON.stringify(this.bag || [])),
      clearedDens: Array.from(this.clearedDens || []),
      loadouts: {
        warrior: [...(this.warriorLoadout || [])],
        ranger: [...(this.rangerLoadout || [])],
        witch: [...(this.witchLoadout || [])],
        cleric: [...(this.clericLoadout || [])],
        assassin: [...(this.assassinLoadout || [])],
        necromancer: [...(this.necromancerLoadout || [])],
        paladin: [...(this.paladinLoadout || [])],
      },
      skillTreeRanks: JSON.parse(JSON.stringify(this.skillTreeRanks || {})),
    };
  }

  /**
   * Hydrates the engine from a saved character record without losing gear, skills, gold, or zone progress.
   * @param {object} saveRecord
   */
  loadCharacterSnapshot(saveRecord) {
    if (!saveRecord || !CLASS_DEFS[saveRecord.classId]) return false;

    const cid = saveRecord.classId;
    const isLive = Boolean(saveRecord.progressionMode);
    this.classId = cid;
    this.progressionMode = isLive;
    this.progressionState = createProgressionState({
      ...(saveRecord.progressionState || {}),
      mode: isLive ? 'live' : 'sandbox',
    });
    this.controlMode = saveRecord.controlMode === 'click_move' ? 'click_move' : 'wasd';
    if (['falcon', 'wolf', 'bear'].includes(saveRecord.rangerPetKey)) {
      this.rangerPetKey = saveRecord.rangerPetKey;
    }

    // Restore class skill loadouts if present
    if (saveRecord.loadouts && typeof saveRecord.loadouts === 'object') {
      for (const classKey of Object.keys(CLASS_DEFS)) {
        const savedSkills = saveRecord.loadouts[classKey];
        if (Array.isArray(savedSkills) && savedSkills.length > 0) {
          this.setClassLoadout(classKey, savedSkills);
        }
      }
    }

    const safeZoneId = resolveZoneId(saveRecord.currentZoneId || DEFAULT_ZONE_ID);
    this.restart(safeZoneId);

    // Restore persistent economy, progression, gear & bag after restart() initializes arena structures
    this.gold = Math.max(0, Math.floor(Number(saveRecord.gold) || 0));
    this.kills = Math.max(0, Math.floor(Number(saveRecord.kills) || 0));
    this.wave = Math.max(1, Math.floor(Number(saveRecord.wave) || 1));
    this.clearedDens = new Set(Array.isArray(saveRecord.clearedDens) ? saveRecord.clearedDens : []);

    if (saveRecord.equipment && typeof saveRecord.equipment === 'object') {
      const clonedEq = JSON.parse(JSON.stringify(saveRecord.equipment));
      this.equipment = this._sanitizeEquipment(clonedEq);
      for (const slot of ['MainHand', 'OffHand']) {
        if (this.equipment[slot] && !isItemCompatibleWithClass(this.equipment[slot], cid)) {
          this.equipment[slot] = createClassStarterHandItem(cid, slot, Math.max(1, Number(saveRecord.level) || 1));
        }
      }
    }
    if (Array.isArray(saveRecord.bag)) {
      const clonedBag = JSON.parse(JSON.stringify(saveRecord.bag));
      this.bag = sanitizeItemList(clonedBag).items;
    }

    // Restore hero level, XP & skill tree ranks
    const lvl = Math.max(1, Math.floor(Number(saveRecord.level) || 1));
    this.player.level = lvl;
    this.player.xp = Math.max(0, Math.floor(Number(saveRecord.xp) || 0));
    this.player.xpNext = Math.max(60, Math.floor(Number(saveRecord.xpNext) || 160));

    if (saveRecord.skillTreeRanks && typeof saveRecord.skillTreeRanks === 'object') {
      this.skillTreeRanks = JSON.parse(JSON.stringify(saveRecord.skillTreeRanks));
    } else {
      const budget = getTotalSkillPoints({ level: lvl, progressionMode: this.progressionMode });
      for (const classKey of Object.keys(CLASS_DEFS)) {
        this.skillTreeRanks[classKey] = buildPresetRanks(
          classKey,
          'hybrid',
          this.progressionMode ? Math.min(1, budget) : budget
        );
      }
    }

    this.recomputePlayerStats(false);
    const savedHp = Number(saveRecord.hp);
    if (Number.isFinite(savedHp) && savedHp > 0) {
      const minSafeHp = Math.max(1, Math.round(this.player.maxHp * 0.25));
      this.player.hp = Math.min(this.player.maxHp, Math.max(minSafeHp, Math.round(savedHp)));
    } else {
      this.player.hp = this.player.maxHp;
    }
    this.player.resourceState = createResourceState(cid);
    this._syncPlayerResourceFields();
    this._syncClassCompanion(true);
    this._requestHudUpdate();
    return true;
  }

  restart(zoneId = this.currentZoneId || DEFAULT_ZONE_ID) {
    this.gameOver = false;
    this.paused = false;
    this.wave = 1;
    this.kills = 0;
    this.waveRemainingToSpawn = 0;
    this.spawnTimer = 0;
    this.waveClearTimer = 0;
    this.enemies = [];
    this.minions = [];
    this.corpses = [];
    this.projectiles = [];
    this.slashes = [];
    this.rings = [];
    this.groundZones = [];
    this.particles = [];
    this.floatTexts = [];
    this.xpOrbs = [];
    this.ghosts = [];
    this.lightnings = [];
    this.tethers = [];
    this.groundWedges = [];
    this.earthSpikes = [];
    this.groundDrops = [];
    this.altHeld = false;
    this.ctrlHeld = false;
    this.shiftHeld = false;
    this.vHeld = false;
    this.inspectKey = this.inspectKey || 'shift';
    this.showLabelsToggle = false;
    this.hoveredDrop = null;
    this.pendingPickupDrop = null;
    this.npcs = [];
    this.hoveredNpc = null;
    this.hoveredEnemy = null;
    this.pendingInteractNpc = null;
    this.activeNpcId = null;
    this.activeServiceSession = null;
    this.clearedDens = new Set();
    this.activeDenContext = null;
    this.nearbyDen = null;
    this.lastClientPos = { x: 0, y: 0 };

    // 7-Slot Character Equipment & Bag
    this.gold = 250;
    this.equipment = this._sanitizeEquipment(createStarterEquipment());
    this.bag = sanitizeItemList(createStarterBag()).items;
    this.scannedTemplates = [];

    const resourceState = createResourceState(this.classId);
    this.player = {
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      facingX: 1,
      facingY: 0.4,
      flip: false,
      level: 1,
      xp: 0,
      xpNext: 160,
      hp: 120,
      maxHp: 120,
      resourceState,
      resource: resourceState.current,
      maxResource: resourceState.max,
      shield: 0,
      atk: 16,
      def: 4,
      int: 8,
      agi: 10,
      speed: 4.1,
      attackSpeed: 1.0,
      crit: 0.12,
      critDmg: 1.7,
      dodge: 0,
      dodgeCap: BASE_DODGE_CAP,
      rageGainMult: 1.0,
      rageEfficiency: 0,
      rageCostMult: 1.0,
      procs: [],
      auras: [],
      // Skill & motion timers
      attackCd: 0,
      dashCd: 0,
      dashTimer: 0,
      dashDirX: 1,
      dashDirY: 0,
      dashSpeed: 14,
      dashRamDmg: 0,
      dashRamKb: 0,
      dashBashStun: 0,
      dashBashRadius: 1.1,
      dashRamHit: new Set(),
      skillCds: [0, 0, 0, 0],
      invulnTimer: 0,
      stealthTimer: 0,
      hitFlash: 0,
      lungeTimer: 0,
      lungeX: 0,
      lungeY: 0,
      spinTimer: 0,
      castRaiseTimer: 0,
      motionState: 'idle',
      motionTimer: 0,
      motionDur: 0.2,
      walkPhase: 0,
      auraTick: 0,
      regenTick: 0,
      bubbleTimer: 0,
      activeBuffs: {}, // rally, pace, aegis, ironWard
      orbitBuff: null, // holy_pillars, ossuary_ward
      multiSlashQueue: null,
    };
    initHeroAnimState(this.player);

    if (this.progressionMode) {
      for (const cid of Object.keys(CLASS_DEFS)) {
        this.skillTreeRanks[cid] = buildPresetRanks(cid, 'hybrid', 1);
      }
    }

    this.partner = null;
    this.recomputePlayerStats(true);
    this._syncClassCompanion(false);

    this.loadZone(zoneId || DEFAULT_ZONE_ID);
    if (this.currentZone?.wavesEnabled) {
      this._startWave(1);
    }
    this._requestHudUpdate();
  }

  // --- Zone & Sandbox Map Methods ---

  getZoneList() {
    return ZONE_LIST;
  }

  getCurrentZone() {
    return this.currentZone;
  }

  setInspectorFlag(key, val) {
    const map = {
      hitboxes: ['hitboxes', 'showHitboxes'],
      showHitboxes: ['hitboxes', 'showHitboxes'],
      spawns: ['spawns', 'showSpawns'],
      showSpawns: ['spawns', 'showSpawns'],
      destructibles: ['destructibles', 'showDestructibles'],
      showDestructibles: ['destructibles', 'showDestructibles'],
      secrets: ['secrets', 'showSecrets'],
      showSecrets: ['secrets', 'showSecrets'],
      enemyMeta: ['enemyMeta', 'showEnemyMeta'],
      showEnemyMeta: ['enemyMeta', 'showEnemyMeta'],
      bossSpots: ['bossSpots', 'showBossSpots'],
      showBossSpots: ['bossSpots', 'showBossSpots'],
      dens: ['dens', 'showDens'],
      showDens: ['dens', 'showDens'],
    };
    const pair = map[key];
    if (!pair) return;
    const enabled = Boolean(val);
    this.debugInspector[pair[0]] = enabled;
    this.sandboxInspector[pair[1]] = enabled;
  }

  setInspectorOption(key, value) {
    this.setInspectorFlag(key, value);
  }

  loadZone(zoneId = DEFAULT_ZONE_ID, spawnOverride = null, seedOverride = null) {
    const resolvedId = resolveZoneId(zoneId);
    const gateSeed = (seedOverride !== undefined && seedOverride !== null && seedOverride !== '')
      ? seedOverride
      : (this.zoneSeeds[resolvedId] ?? 1);
    const targetZoneArc = getWorldArcDef(resolvedId, gateSeed);
    const gate = canEnterZone(this.progressionState, resolvedId, targetZoneArc?.ringIndex ?? targetZoneArc?.mapIndex);
    if (!gate.allowed) {
      this.callbacks.onBanner?.(gate.reason || 'Zone locked in Live Mode.');
      this._requestHudUpdate();
      return false;
    }

    if (seedOverride !== undefined && seedOverride !== null && seedOverride !== '') {
      this.zoneSeeds[resolvedId] = seedOverride;
    }
    const effectiveSeed = this.zoneSeeds[resolvedId] ?? undefined;
    const zone = getZoneDef(resolvedId, effectiveSeed);
    this.currentZoneId = zone.id;
    this.currentZone = zone;
    this.arenaSize = zone.arenaSize ?? ((zone.halfW ?? DEFAULT_HALF_ARENA) * 2);
    this.halfArena = this.arenaSize / 2;
    this.currentZoneSeed = zone.seed;
    this.zoneSeeds[zone.id] = zone.seed;
    this.secretZones = zone.secretZones;
    this.edgeExits = zone.edgeExits;
    this.candidateBossSpots = zone.candidateBossSpots || [];
    this.bossAnchor = zone.bossAnchor || null;
    this.npcs = zone.npcs || [];

    const targetSpawn = spawnOverride || zone.defaultSpawn || { x: 0, y: 0 };
    this.arrivalSafeBuffer = spawnOverride?.safeBuffer || null;
    this.activeDenContext = null;
    this.nearbyDen = null;
    this._allZoneDens = null;
    this._lastChunkKey = null;
    this.chunkManager = new ChunkManager(zone, { activeChunkRadius: DEFAULT_ACTIVE_CHUNK_RADIUS });
    const chunkRes = this._updateChunkStreaming(targetSpawn.x, targetSpawn.y, true);
    if (!chunkRes) {
      this.obstacles = zone.obstacles;
      this.wallConnections = computeWallConnections(this.obstacles);
      this.spawnPoints = zone.spawnPoints;
      this.dens = zone.dens || [];
    }

    // Clear transient combat/VFX state
    this.enemies = [];
    this.corpses = [];
    this.projectiles = [];
    this.slashes = [];
    this.rings = [];
    this.groundZones = [];
    this.particles = [];
    this.floatTexts = [];
    this.xpOrbs = [];
    this.ghosts = [];
    this.lightnings = [];
    this.tethers = [];
    this.groundWedges = [];
    this.earthSpikes = [];
    this.groundDrops = [];
    this.moveTarget = null;
    this.moveMarkers = [];
    this.lockedTargetId = null;
    this.intentQueue = new IntentQueue();
    this.hoveredDrop = null;
    this.pendingPickupDrop = null;
    this.hoveredNpc = null;
    this.hoveredEnemy = null;
    this.pendingInteractNpc = null;
    this.activeNpcId = null;
    this.activeServiceSession = null;
    this.clearedDens = new Set();
    this.activeDenContext = null;
    this.nearbyDen = null;

    if (!zone.wavesEnabled) {
      this.waveRemainingToSpawn = 0;
      this.waveClearTimer = 0;
    }

    if (this.player) {
      const targetSpawn = spawnOverride || zone.defaultSpawn || { x: 0, y: 0 };
      const safe = this._resolveObstacles(targetSpawn.x, targetSpawn.y, HERO_RADIUS_M);
      this.player.x = safe.x;
      this.player.y = safe.y;
      this.player.vx = 0;
      this.player.vy = 0;
      this.player.dashTimer = 0;
      if (spawnOverride && typeof spawnOverride.facingX === 'number' && typeof spawnOverride.facingY === 'number') {
        applyHeroFacing(this.player, spawnOverride.facingX, spawnOverride.facingY);
      }
      this.cam.x = safe.x;
      this.cam.y = safe.y;
      this._inSafeZone = this._isPointInSafeZone(safe.x, safe.y, -0.5);

      if (this.partner) {
        const pSafe = this._resolveObstacles(safe.x - 1.0, safe.y + 1.0, 0.35);
        this.partner.x = pSafe.x;
        this.partner.y = pSafe.y;
      }
      for (let i = 0; i < this.minions.length; i++) {
        const a = (i / Math.max(1, this.minions.length)) * Math.PI * 2;
        const mSafe = this._resolveObstacles(safe.x + Math.cos(a) * 1.3, safe.y + Math.sin(a) * 1.3, 0.32);
        this.minions[i].x = mSafe.x;
        this.minions[i].y = mSafe.y;
      }
    }

    this.exitCooldown = spawnOverride?.portalCooldownSec ?? 1.0;
    this.respawnZoneSpawners();
    this._spawnZoneBoss();

    this.callbacks.onBanner?.(zone.name.toUpperCase());
    this.callbacks.onZoneChange?.(zone);
    this._requestHudUpdate();
    return true;
  }

  _updateChunkStreaming(x = this.player?.x ?? 0, y = this.player?.y ?? 0, force = false) {
    if (!this.chunkManager) return null;
    const { cx, cy } = getChunkCoords(x, y);
    const key = `${cx},${cy}`;
    if (!force && key === this._lastChunkKey) return null;
    this._lastChunkKey = key;
    const res = this.chunkManager.update(x, y);
    this.obstacles = res.obstacles;
    this.dens = res.dens;
    this.spawnPoints = res.spawnPoints;
    if (res.loaded.length > 0 || res.unloaded.length > 0 || force) {
      this.wallConnections = computeWallConnections(this.obstacles);
    }
    return res;
  }

  _resolveEnemySpawnPosition(x, y) {
    let safe = this._resolveObstacles(x, y, 0.38);
    if (this._isPointInSafeZone(safe.x, safe.y, 0.5)) {
      const pushed = this._pushOutsideSafeZone(safe.x, safe.y, 0.75);
      safe = this._resolveObstacles(pushed.x, pushed.y, 0.38);
    }
    return safe;
  }

  _updateZoneSimulation(dt = 0) {
    if (this.currentZone?.isSecretPigDen) {
      return { sleptCount: 0, sleptIds: [], spawnedCount: 0, activeSpawnerCount: 0 };
    }
    const px = this.player?.x ?? 0;
    const py = this.player?.y ?? 0;
    const prevLen = this.enemies.length;
    const res = updateActiveSimulation({
      zoneArc: this.currentZone || getWorldArcDef(this.currentZoneId),
      zoneSeed: this.currentZoneSeed ?? this.currentZone?.seed ?? 1,
      spawnPoints: this.spawnPoints,
      enemies: this.enemies,
      playerX: px,
      playerY: py,
      playerLevel: Math.max(1, this.player?.level || 1),
      dt,
      time: this.time,
      activeRadius: ACTIVE_SIM_RADIUS,
      sleepRadius: SLEEP_SIM_RADIUS,
      resolvePosition: (x, y) => this._resolveEnemySpawnPosition(x, y),
    });
    if (res.spawnedCount > 0) {
      const startIdx = Math.max(0, this.enemies.length - res.spawnedCount);
      for (let i = startIdx; i < this.enemies.length; i++) {
        const enemy = this.enemies[i];
        if (!enemy) continue;
        this._spawnRing(
          enemy.x,
          enemy.y,
          enemy.isElite ? 0.95 : 0.75,
          enemy.eliteRank === 'apex' || enemy.isExtremeOutlier
            ? 'rgba(244, 63, 94, 0.8)'
            : enemy.isElite
              ? 'rgba(251, 191, 36, 0.7)'
              : 'rgba(245, 197, 66, 0.45)',
          0.3
        );
      }
    }
    if (res.sleptCount > 0 && this.lockedTargetId && res.sleptIds.includes(this.lockedTargetId)) {
      this.lockedTargetId = null;
    }
    return res;
  }

  resetDestructibles() {
    let count = 0;
    this.chunkManager?.destroyedObstacleIds.clear();
    const seen = new Set();
    const restoreList = (list) => {
      if (!Array.isArray(list)) return;
      for (const obs of list) {
        if (!obs || seen.has(obs.id)) continue;
        seen.add(obs.id);
        if (obs.maxHp > 0) {
          obs.destructibleHp = obs.maxHp;
          obs.destroyed = false;
          obs.hitFlash = 0;
          this._spawnParticles(obs.x, obs.y, '#fbbf24', 6);
          count++;
        }
      }
    };
    restoreList(this.currentZone?.baseObstacles);
    if (this.chunkManager) {
      for (const chunk of this.chunkManager.activeChunks.values()) {
        restoreList(chunk.obstacles);
      }
      this._updateChunkStreaming(this.player?.x ?? 0, this.player?.y ?? 0, true);
    } else {
      restoreList(this.obstacles);
      if (count > 0) {
        this.wallConnections = computeWallConnections(this.obstacles);
      }
    }
    if (count > 0) {
      this.callbacks.onBanner?.(`RESTORED ${count} DESTRUCTIBLE PROPS`);
    }
  }

  respawnZoneSpawners() {
    for (const sp of this.spawnPoints) {
      if (sp) sp._timer = 0;
    }
    this._updateZoneSimulation(0);
  }

  _spawnZoneBoss() {
    if (!this.bossAnchor) return null;
    if (this.enemies.some((e) => e.isBoss && e.hp > 0)) return null;
    const zoneArc = getWorldArcDef(this.currentZoneId);
    const playerLevel = Math.max(1, this.player?.level || 1);
    const bossRng = createRng(`${this.currentZoneSeed ?? 1}:boss:${this.currentZoneId}`);
    const boss = instantiateBoss({
      zoneArc,
      bossAnchor: this.bossAnchor,
      playerLevel,
      rng: bossRng,
    });
    if (!boss) return null;
    let safe = this._resolveObstacles(boss.x, boss.y, 0.44);
    if (this._isPointInArrivalBuffer(safe.x, safe.y, 0.5)) {
      const pushed = this._pushOutsideSafeZone(safe.x, safe.y, 0.75);
      safe = this._resolveObstacles(pushed.x, pushed.y, 0.44);
    }
    boss.x = safe.x;
    boss.y = safe.y;
    this.enemies.push(boss);
    this._spawnRing(boss.x, boss.y, 1.8, 'rgba(248, 113, 113, 0.75)', 0.55);
    return boss;
  }

  reseedCurrentZone(newSeed = null) {
    const resolvedId = resolveZoneId(this.currentZoneId);
    const effectiveSeed =
      newSeed !== undefined && newSeed !== null && newSeed !== ''
        ? newSeed
        : (Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0;
    const fresh = reseedZone(resolvedId, effectiveSeed);
    this.zoneSeeds[resolvedId] = effectiveSeed;
    this.loadZone(resolvedId, null, effectiveSeed);
    this.callbacks.onBanner?.(`RESEEDED ${fresh.name.toUpperCase()} (${this.currentZoneSeed})`);
    return { zoneId: resolvedId, seed: this.currentZoneSeed };
  }

  _teleportPartyTo(x, y) {
    if (!this.player) return;
    this._updateChunkStreaming(x, y, true);
    const safe = this._resolveObstacles(x, y, HERO_RADIUS_M);
    this.player.x = safe.x;
    this.player.y = safe.y;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.dashTimer = 0;
    this.moveTarget = null;
    this.cam.x = safe.x;
    this.cam.y = safe.y;
    this._inSafeZone = this._isPointInSafeZone(safe.x, safe.y, -0.5);

    if (this.partner) {
      const pSafe = this._resolveObstacles(safe.x - 0.9, safe.y + 0.9, 0.35);
      this.partner.x = pSafe.x;
      this.partner.y = pSafe.y;
    }
    for (let i = 0; i < this.minions.length; i++) {
      const a = (i / Math.max(1, this.minions.length)) * Math.PI * 2;
      const mSafe = this._resolveObstacles(safe.x + Math.cos(a) * 1.1, safe.y + Math.sin(a) * 1.1, 0.32);
      this.minions[i].x = mSafe.x;
      this.minions[i].y = mSafe.y;
    }
    this._updateZoneSimulation(0);
    this._spawnRing(safe.x, safe.y, 1.3, 'rgba(56, 189, 248, 0.75)', 0.4);
  }

  teleportToBossSpot() {
    if (!this.bossAnchor) return null;
    const ang = Math.atan2(-this.bossAnchor.y, -this.bossAnchor.x);
    this._teleportPartyTo(
      this.bossAnchor.x + Math.cos(ang) * 2.1,
      this.bossAnchor.y + Math.sin(ang) * 2.1
    );
    this.callbacks.onBanner?.(`TELEPORTED TO ${this.bossAnchor.label.toUpperCase()}`);
    return this.bossAnchor;
  }

  jumpToBoss() {
    return this.teleportToBossSpot();
  }

  _getZoneDenPool() {
    if (this._allZoneDens && this._allZoneDens.length > 0) {
      return this._allZoneDens;
    }
    if (this.currentZone) {
      const halfW = Number(this.currentZone.halfW ?? 48);
      const halfH = Number(this.currentZone.halfH ?? 48);
      const minCx = Math.floor(-halfW / CHUNK_SIZE);
      const maxCx = Math.floor((halfW - 1e-6) / CHUNK_SIZE);
      const minCy = Math.floor(-halfH / CHUNK_SIZE);
      const maxCy = Math.floor((halfH - 1e-6) / CHUNK_SIZE);
      const allDens = [...(this.currentZone.baseDens || [])];
      const allSpawns = [...(this.currentZone.baseSpawnPoints || [])];
      for (let cy = minCy; cy <= maxCy; cy++) {
        for (let cx = minCx; cx <= maxCx; cx++) {
          const chunk = generateChunkContent(this.currentZone, cx, cy);
          for (const d of chunk.dens) allDens.push(d);
          for (const sp of chunk.spawnPoints) allSpawns.push(sp);
        }
      }
      if (allDens.length > 0) {
        this._allZoneDens = allDens;
        return allDens;
      }
      if (allSpawns.length > 0) {
        this._allZoneDens = allSpawns;
        return allSpawns;
      }
    }
    return this.dens.length > 0 ? this.dens : this.spawnPoints;
  }

  teleportToRandomDen(index = null) {
    const pool = this._getZoneDenPool();
    if (!pool.length) return null;
    const chosen =
      index != null && pool[index]
        ? pool[index]
        : pool[Math.floor(Math.random() * pool.length)];
    this._teleportPartyTo(chosen.x + 1.4, chosen.y + 1.0);
    this.callbacks.onBanner?.(`TELEPORTED TO ${(chosen.label || 'DEN').toUpperCase()}`);
    return chosen;
  }

  jumpToDen(index = null) {
    return this.teleportToRandomDen(index);
  }

  enterDen(den) {
    if (!den || this.activeDenContext || !this.currentZone || !this.player) return false;
    const denZone = buildDenInstanceZone({
      den,
      parentZone: this.currentZone,
      seed: this.currentZoneSeed ?? 1,
    });
    const alreadyCleared = this.clearedDens.has(den.id);
    this.activeDenContext = {
      denId: den.id,
      label: den.label || 'Monster Den',
      parentZoneId: this.currentZoneId,
      parentZoneSeed: this.currentZoneSeed,
      returnPos: { x: den.x, y: den.y },
      cleared: alreadyCleared,
      rewardGranted: alreadyCleared,
    };
    this.nearbyDen = null;
    this.currentZoneId = denZone.id;
    this.currentZone = denZone;
    this.arenaSize = denZone.arenaSize;
    this.halfArena = denZone.halfW;
    this.chunkManager = null;
    this._lastChunkKey = null;
    this.obstacles = denZone.obstacles;
    this.wallConnections = computeWallConnections(this.obstacles);
    this.edgeExits = denZone.edgeExits;
    this.spawnPoints = denZone.spawnPoints;
    this.dens = [];
    this.npcs = [];
    this.bossAnchor = null;
    this.candidateBossSpots = [];
    this.secretZones = [];
    this.arrivalSafeBuffer = null;

    this.enemies = [];
    this.corpses = [];
    this.projectiles = [];
    this.slashes = [];
    this.rings = [];
    this.groundZones = [];
    this.particles = [];
    this.floatTexts = [];
    this.xpOrbs = [];
    this.ghosts = [];
    this.lightnings = [];
    this.tethers = [];
    this.groundWedges = [];
    this.earthSpikes = [];
    this.groundDrops = [];
    this.moveTarget = null;
    this.moveMarkers = [];
    this.lockedTargetId = null;
    this.intentQueue = new IntentQueue();
    this.hoveredDrop = null;
    this.pendingPickupDrop = null;
    this.hoveredNpc = null;
    this.hoveredEnemy = null;
    this.pendingInteractNpc = null;
    this.activeNpcId = null;
    this.activeServiceSession = null;

    const safe = this._resolveObstacles(denZone.defaultSpawn.x, denZone.defaultSpawn.y, HERO_RADIUS_M);
    this.player.x = safe.x;
    this.player.y = safe.y;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.dashTimer = 0;
    applyHeroFacing(this.player, 1, 0);
    this.cam.x = safe.x;
    this.cam.y = safe.y;
    this._inSafeZone = false;

    if (this.partner) {
      const pSafe = this._resolveObstacles(safe.x - 1.0, safe.y + 1.0, 0.35);
      this.partner.x = pSafe.x;
      this.partner.y = pSafe.y;
    }
    for (let i = 0; i < this.minions.length; i++) {
      const a = (i / Math.max(1, this.minions.length)) * Math.PI * 2;
      const mSafe = this._resolveObstacles(safe.x + Math.cos(a) * 1.2, safe.y + Math.sin(a) * 1.2, 0.32);
      this.minions[i].x = mSafe.x;
      this.minions[i].y = mSafe.y;
    }

    this.exitCooldown = 1.0;
    if (!alreadyCleared) {
      if (denZone.isSecretPigDen) {
        this._spawnSecretPigPasture(denZone);
      } else {
        this.respawnZoneSpawners();
      }
    }
    this.callbacks.onBanner?.(
      alreadyCleared
        ? `${denZone.name.toUpperCase()} (CLEARED)`
        : denZone.isSecretPigDen
          ? 'SECRET DEN: THE PIG PASTURE!'
          : `ENTERED ${denZone.name.toUpperCase()}!`
    );
    this.callbacks.onZoneChange?.(denZone);
    this._requestHudUpdate();
    return true;
  }

  enterSecretPigDen() {
    if (!this.currentZone || !this.player) return false;
    if (this.activeDenContext) {
      this.activeDenContext = null;
    }
    return this.enterDen({
      id: `debug_pig_pasture_${Date.now()}`,
      label: 'Secret Pig Pasture',
      x: this.player.x,
      y: this.player.y,
      isSecretPigDen: true,
    });
  }

  exitDen() {
    if (!this.activeDenContext) return false;
    const ctx = this.activeDenContext;
    this.activeDenContext = null;
    this.nearbyDen = null;
    const rx = ctx.returnPos.x;
    const ry = ctx.returnPos.y + 2.2;
    return this.loadZone(
      ctx.parentZoneId,
      {
        x: rx,
        y: ry,
        facingX: 0,
        facingY: 1,
        portalCooldownSec: 1.2,
        safeBuffer: { x: rx, y: ry, radius: 5.5 },
      },
      ctx.parentZoneSeed
    );
  }

  interactNearbyDen() {
    if (!this.player) return false;
    if (this.activeDenContext) {
      const ex = this.edgeExits.find((e) => e.isDenReturn);
      if (ex && Math.hypot(this.player.x - ex.x, this.player.y - ex.y) <= 3.2) {
        return this.exitDen();
      }
      return false;
    }
    if (this.nearbyDen) {
      return this.enterDen(this.nearbyDen);
    }
    return false;
  }

  getZoneStatusBadge() {
    if (this.activeDenContext) {
      return this.activeDenContext.cleared
        ? 'DEN: CLEARED'
        : `DEN: ${this.enemies.length} LEFT`;
    }
    if (this.currentZone?.id === 'prontera_hub') {
      return 'SANCTUARY';
    }
    if (this.bossAnchor) {
      const bossAlive = this.enemies.some((e) => e.isBoss && e.hp > 0);
      return bossAlive ? 'BOSS: ACTIVE' : 'BOSS: SLAIN';
    }
    return 'EXPLORING';
  }

  getInspectedEnemyInfo(enemy = null) {
    const e = enemy || this.getLockedTarget() || this.enemies[0] || null;
    if (!e) return null;
    return {
      id: e.id,
      name: e.name,
      baseName: e.baseName || e.name,
      lineageKey: e.lineageKey || null,
      originRingIndex: e.originRingIndex ?? e.originMapIndex ?? this.currentZone?.ringIndex ?? this.currentZone?.mapIndex ?? 1,
      currentRingIndex: e.currentRingIndex ?? e.currentMapIndex ?? this.currentZone?.ringIndex ?? this.currentZone?.mapIndex ?? 1,
      ringDistance: e.ringDistance ?? e.mapDistance ?? 0,
      originMapIndex: e.originMapIndex ?? e.originRingIndex ?? this.currentZone?.mapIndex ?? 1,
      currentMapIndex: e.currentMapIndex ?? e.currentRingIndex ?? this.currentZone?.mapIndex ?? 1,
      mapDistance: e.mapDistance ?? e.ringDistance ?? 0,
      stageIndex: e.stageIndex ?? 0,
      maxStages: e.maxStages ?? 1,
      isCorrupted: Boolean(e.isCorrupted),
      isExtremeOutlier: Boolean(e.isExtremeOutlier),
      isElite: Boolean(e.isElite),
      eliteRank: e.eliteRank || null,
      instantAggro: Boolean(e.instantAggro),
      isBoss: Boolean(e.isBoss),
      modifiers: [...(e.modifiers || [])],
      modifierLabels: [...(e.modifierLabels || [])],
      auraBuffs: e.auraBuffs ? { ...e.auraBuffs } : { atkMult: 1, maxHpMult: 1, regenPct: 0 },
      hp: Math.round(e.hp),
      maxHp: Math.round(e.maxHp),
      atk: Math.round(e.atk),
      baseAtk: Math.round(e.baseAtk ?? e.atk),
      def: Math.round(e.def),
      speed: Number((e.speed || 0).toFixed(2)),
    };
  }

  getZoneInspectionData() {
    return {
      zoneId: this.currentZoneId,
      ringIndex: this.currentZone?.ringIndex ?? this.currentZone?.mapIndex ?? 1,
      mapIndex: this.currentZone?.mapIndex ?? 1,
      seed: this.currentZoneSeed,
      safeCoreRadius: this.currentZone?.safeCoreRadius ?? 0,
      spawnPoints: this.spawnPoints.map((sp) => ({
        id: sp.id,
        label: sp.label,
        x: sp.x,
        y: sp.y,
        radius: sp.radius,
        count: sp.count,
        activeCount: sp._activeIds ? sp._activeIds.size : 0,
        enemyIds: [...(sp.enemyIds || [])],
      })),
      obstacles: this.obstacles.map((o) => ({
        id: o.id,
        kind: o.kind,
        x: o.x,
        y: o.y,
        w: o.w,
        h: o.h,
        blocksMovement: o.blocksMovement,
        blocksProjectiles: o.blocksProjectiles,
        coverHeight: o.coverHeight,
        destructibleHp: o.destructibleHp,
        maxHp: o.maxHp,
        destroyed: o.destroyed,
      })),
      destructibles: this.obstacles.filter((o) => o.maxHp > 0),
      secretZones: this.secretZones.map((s) => ({ ...s })),
      dens: this.dens.map((d) => ({ ...d })),
      candidateBossSpots: this.candidateBossSpots.map((b) => ({ ...b })),
      bossAnchor: this.bossAnchor ? { ...this.bossAnchor } : null,
    };
  }

  respawnCurrentZone() {
    this.respawnZoneSpawners();
    this._spawnZoneBoss();
  }

  revealAllSecrets() {
    let revealed = 0;
    for (const sec of this.secretZones) {
      if (!sec.discovered) {
        sec.discovered = true;
        revealed++;
        this._grantSecretReward(sec);
      } else {
        this._spawnRing(sec.x, sec.y, 1.1, '#f5c542', 0.45);
      }
    }
    this.callbacks.onBanner?.(
      revealed > 0 ? `REVEALED ${revealed} SECRET${revealed > 1 ? 'S' : ''}!` : 'ALL SECRETS REVEALED'
    );
  }

  spawnArchetypeWave(mood = this.currentZone?.mood || 'meadow') {
    const moodRosters = {
      hub: ['enemy-slime', 'enemy-mint_gel', 'enemy-hopper', 'enemy-slime-s1', 'enemy-slime-s2', 'enemy-hell_scab'],
      meadow: ['enemy-poring', 'enemy-drops', 'enemy-marin', 'enemy-poporing', 'enemy-angeling'],
      twilight: ['enemy-fallen-shaman', 'enemy-hell-imp', 'enemy-wraith', 'enemy-ghoul'],
      hell: ['enemy-hell-hound', 'enemy-blood-fiend', 'enemy-doom-knight', 'enemy-abyssal-fiend', 'enemy-bone-horror'],
    };
    const ids = moodRosters[mood] || moodRosters.meadow;
    const count = 4;
    for (let i = 0; i < count; i++) {
      const eid = ids[i % ids.length];
      const def = getEnemyDefById(eid) || this.enemyDefs.find((d) => d.id === eid) || this.enemyDefs[0];
      if (def) this.spawnEnemyFromDef(def, true);
    }
    this.callbacks.onBanner?.(`SPAWNED ${mood.toUpperCase()} PACK`);
  }

  _grantSecretReward(sec) {
    if (!sec) return;
    this._spawnRing(sec.x, sec.y, 1.4, '#fbbf24', 0.55);
    this._spawnParticles(sec.x, sec.y, '#fde047', 16);
    this._addFloatText(sec.x, sec.y - 0.9, `SECRET: ${sec.label.toUpperCase()}`, '#fbbf24');

    const p = this.player;
    if (!p) return;

    if (sec.rewardKind === 'heal_full') {
      p.hp = p.maxHp;
      if (p.resourceState) {
        p.resourceState.current = p.resourceState.max;
        this._syncPlayerResourceFields();
      } else {
        p.resource = p.maxResource;
      }
      this._addFloatText(p.x, p.y - 0.8, 'FULL RESTORE!', '#4ade80');
    } else if (sec.rewardKind === 'xp_burst') {
      this._gainXp(45);
      this._addFloatText(p.x, p.y - 0.8, '+45 XP', '#4cc2ff');
    } else if (sec.rewardKind === 'shrine_buff') {
      p.activeBuffs.pace = 12;
      p.activeBuffs.aegis = 12;
      this.recomputePlayerStats(false);
      this._addFloatText(p.x, p.y - 0.8, 'SHRINE BLESSING!', '#c084fc');
    } else if (sec.rewardKind === 'loot_rare') {
      const drop = generateRandomDrop(
        Math.max(2, p.level + 1),
        this.classId,
        'rare',
        this.scannedTemplates,
        this.currentZone?.mapIndex ?? null
      );
      this._spawnLootDrop(drop, sec.x, sec.y);
    }
    this._requestHudUpdate();
  }

  _requestHudUpdate() {
    this._hudDirty = true;
  }

  start() {
    this.lastTs = performance.now();
    let lastLoopErrorLogTs = 0;
    const loop = (ts) => {
      try {
        const dt = Math.min(0.05, (ts - this.lastTs) / 1000);
        this.lastTs = ts;
        this._lastDt = dt;
        if (!this.paused && !this.gameOver) {
          this.update(dt);
        }
        this.render();
        if (this._hudDirty && (ts - this._lastHudFlushTs >= 66 || this.paused || this.gameOver)) {
          this._hudDirty = false;
          this._lastHudFlushTs = ts;
          this.callbacks.onHudUpdate?.();
        }
      } catch (err) {
        if (ts - lastLoopErrorLogTs > 2000) {
          lastLoopErrorLogTs = ts;
          console.error('[GameLoop]', err);
        }
      } finally {
        this.rafId = requestAnimationFrame(loop);
      }
    };
    this.rafId = requestAnimationFrame(loop);
  }

  setPaused(p) {
    this.paused = p;
    if (this.paused) {
      this.releaseMouseLock();
    }
  }

  hostCoop(roomCode = 'COOP1', { wsUrl = '' } = {}) {
    this.leaveCoop();
    this.coopSession = new CoopSession({
      role: 'host',
      roomCode,
      wsUrl,
      onPeerChange: () => this._requestHudUpdate(),
    });
    this.remotePlayers = this.coopSession.remotePlayers;
    this.callbacks.onBanner?.(`CO-OP HOST: ${this.coopSession.roomCode}`);
    this._requestHudUpdate();
    return { ok: true, role: 'host', roomCode: this.coopSession.roomCode };
  }

  joinCoop(roomCode = 'COOP1', { wsUrl = '' } = {}) {
    this.leaveCoop();
    this.coopSession = new CoopSession({
      role: 'guest',
      roomCode,
      wsUrl,
      onPeerChange: () => this._requestHudUpdate(),
    });
    this.remotePlayers = this.coopSession.remotePlayers;
    this.callbacks.onBanner?.(`CO-OP JOINED: ${this.coopSession.roomCode}`);
    this._requestHudUpdate();
    return { ok: true, role: 'guest', roomCode: this.coopSession.roomCode };
  }

  leaveCoop() {
    if (this.coopSession) {
      this.coopSession.close();
      this.coopSession = null;
    }
    this.remotePlayers = new Map();
    this._requestHudUpdate();
  }

  setDebugPartnerUnlock(enabled) {
    this.debugPartnerUnlock = enabled;
    if (!this.partnerDef) {
      this.partnerUnlocked = false;
      this.partner = null;
      this._requestHudUpdate();
      return;
    }
    if (enabled && !this.partnerUnlocked) {
      this.partnerUnlocked = true;
      this._spawnPartnerEntity();
      this.callbacks.onBanner?.(`COMPANION ACTIVE: ${this.partnerDef.name.toUpperCase()}`);
      this._requestHudUpdate();
    }
  }

  refreshPartnerFromDef() {
    if (this.partnerUnlocked && this.partnerDef) {
      this._spawnPartnerEntity(true);
    }
  }

  spawnTestCorpses(count = 4) {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + Math.random() * 0.4;
      const r = 1.6 + Math.random() * 1.4;
      const pt = this._resolveObstacles(
        this.player.x + Math.cos(a) * r,
        this.player.y + Math.sin(a) * r,
        0.3
      );
      this._addCorpse(pt.x, pt.y);
      this._spawnParticles(pt.x, pt.y, '#94a3b8', 5);
    }
    this._addFloatText(this.player.x, this.player.y - 0.8, `+${count} TEST CORPSES`, '#2dd4bf');
  }

  _addCorpse(x, y) {
    this.corpses.push({ x, y, life: CORPSE_DECAY_SEC, maxLife: CORPSE_DECAY_SEC });
    if (this.corpses.length > MAX_CORPSES) {
      this.corpses.shift();
    }
  }

  spawnTestLoot() {
    const rarities = ['common', 'magic', 'rare', 'scanned'];
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.35;
      const r = 1.7 + Math.random() * 0.9;
      const pt = this._resolveObstacles(
        this.player.x + Math.cos(a) * r,
        this.player.y + Math.sin(a) * r,
        0.3
      );
      let item;
      if (rarities[i] === 'scanned' && this.scannedTemplates.length === 0) {
        item = buildGearItem({
          name: 'Scanned Fox Fang',
          slot: 'MainHand',
          subtype: CLASS_DEFS[this.classId]?.id === 'ranger' ? 'Bow'
            : CLASS_DEFS[this.classId]?.id === 'witch' || CLASS_DEFS[this.classId]?.id === 'necromancer' ? 'Wand'
            : CLASS_DEFS[this.classId]?.id === 'cleric' ? 'Mace'
            : CLASS_DEFS[this.classId]?.id === 'assassin' ? 'Dagger'
            : '1H Sword',
          rarity: 'scanned',
          variant: 'arcane',
          tags: 'fierce rabid bite frost shard',
          level: this.player.level,
        });
      } else {
        item = generateRandomDrop(this.player.level, this.classId, rarities[i], this.scannedTemplates);
      }
      this._spawnLootDrop(item, pt.x, pt.y);
    }
    this._addFloatText(this.player.x, this.player.y - 0.85, '+4 TEST LOOT DROPS', '#f5c542');
  }

  _spawnLootDrop(item, x, y) {
    const a = Math.random() * Math.PI * 2;
    const safe = this._resolveObstacles(x, y, 0.25);
    this.groundDrops.push({
      id: `drop-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      item,
      x: safe.x,
      y: safe.y,
      z: 0.35,
      vx: Math.cos(a) * 1.4,
      vy: Math.sin(a) * 1.4,
      vz: 4.6,
      labelRect: null,
    });
    if (this.groundDrops.length > 24) {
      this.groundDrops.shift();
    }
  }

  equipBagItem(itemId) {
    const idx = this.bag.findIndex((it) => it.id === itemId);
    if (idx === -1) return { ok: false, reason: 'Item not found' };
    const item = this.bag[idx];
    if (!isItemCompatibleWithClass(item, this.classId)) {
      return { ok: false, reason: `${CLASS_DEFS[this.classId].name} cannot equip ${item.subtype}` };
    }
    const prev = this.equipment[item.slot];
    this.bag.splice(idx, 1);
    if (prev) this.bag.unshift(prev);
    this.equipment[item.slot] = item;
    this.recomputePlayerStats(false);
    this._requestHudUpdate();
    return { ok: true };
  }

  unequipSlot(slot) {
    const cur = this.equipment[slot];
    if (!cur) return false;
    this.equipment[slot] = null;
    mergeOrAddBagItem(this.bag, cur);
    this.recomputePlayerStats(false);
    this._requestHudUpdate();
    return true;
  }

  _sanitizeEquipment(equipment) {
    const clean = {};
    for (const slot of EQUIP_SLOTS) {
      const item = equipment?.[slot] || null;
      clean[slot] = item && validateItemEntry(item).valid ? item : null;
    }
    return clean;
  }

  _getActiveServiceContext(expectedRoles = null) {
    const npc = this.npcs?.find((n) => n.id === this.activeNpcId) || null;
    const session = this.activeServiceSession;
    const roleId = npc?.roleId || session?.roleId || null;
    const inSafeZone = Boolean(
      this.currentZone?.isHub || this.currentZone?.inSafeZone || session?.inSafeZone || npc?.inSafeZone
    );
    const distance =
      npc && this.player ? Math.hypot(npc.x - this.player.x, npc.y - this.player.y) : Infinity;
    const interactRadius = npc?.interactRadius ?? 2.8;
    const ctx = {
      inSafeZone,
      npcRoleId: roleId,
      distance,
      interactRadius,
    };
    if (Array.isArray(expectedRoles) && expectedRoles.length > 0 && !expectedRoles.includes(roleId)) {
      ctx.npcRoleId = roleId;
    }
    return ctx;
  }

  _applyDurabilityWear(mode = 'hit') {
    if (!this.equipment) return;
    const wear = applyCombatDurabilityWear(this.equipment, mode);
    if (!wear.changed) return;
    if (wear.brokenSlots.length > 0) {
      this.recomputePlayerStats(false);
      this._addFloatText(this.player.x, this.player.y - 1.0, `BROKEN: ${wear.brokenSlots.join(', ')}`, '#ef4444');
      this.callbacks.onBanner?.(`GEAR BROKEN: ${wear.brokenSlots.join(', ')} — Repair at Blacksmith`);
    }
    if (wear.brokenSlots.length > 0 || wear.wornSlots.length > 0) {
      this._requestHudUpdate();
    }
  }

  useConsumable(itemId) {
    const res = useConsumableItem({
      bag: this.bag,
      player: this.player,
      itemId,
      context: {
        inSafeZone: Boolean(this.currentZone?.isHub || this.currentZone?.inSafeZone),
        isHub: Boolean(this.currentZone?.isHub),
      },
    });
    if (!res.ok) {
      if (res.reason) this.callbacks.onBanner?.(res.reason);
      return false;
    }

    this.bag = res.bag;
    if (res.effect === 'heal_hp' || res.effect === 'heal_hp_large') {
      const heal = res.amount;
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + heal);
      this._spawnRing(this.player.x, this.player.y, 1.5, '#ef4444', 0.35);
      this._spawnParticles(this.player.x, this.player.y, '#4ade80', 10);
      this._addFloatText(this.player.x, this.player.y - 0.8, `+${heal} HP`, '#4ade80');
    } else if (res.effect === 'refresh_cds') {
      this.player.skillCds = [0, 0, 0, 0];
      this.player.activeBuffs.pace = Math.max(this.player.activeBuffs.pace || 0, 4.0);
      this._spawnRing(this.player.x, this.player.y, 1.8, '#38bdf8', 0.35);
      this._spawnParticles(this.player.x, this.player.y, '#38bdf8', 10);
      this._addFloatText(this.player.x, this.player.y - 0.8, 'COOLDOWNS REFRESHED!', '#38bdf8');
    } else if (res.effect === 'return_hub') {
      this.loadZone(DEFAULT_ZONE_ID);
      this.callbacks.onBanner?.('WAYSTONE: RETURNED TO CAMP');
    }

    this._requestHudUpdate();
    return true;
  }

  recomputePlayerStats(healFull = false) {
    const p = this.player;
    const lvl = p.level;
    const itemStatsList = [];
    const procs = [];
    const auras = [];

    // 1. 7-Slot Character Equipment
    for (const slot of EQUIP_SLOTS) {
      const gear = this.equipment[slot];
      if (!gear || !isItemCompatibleWithClass(gear, this.classId)) continue;
      itemStatsList.push(getEffectiveItemStats(gear));
      if (getDurabilityState(gear).id !== 'broken') {
        for (const pr of gear.procs || []) procs.push(pr);
        for (const au of gear.auras || []) auras.push(au);
      }
    }

    // 2. Starter Relics
    for (const item of this.itemDefs) {
      if (!item.equipped) continue;
      const prof = resolveTagProfile(item.tags, 'equippable', lvl, item.variant);
      itemStatsList.push(prof.stats);
      for (const pr of prof.procs) procs.push(pr);
      for (const au of prof.auras) auras.push(au);
    }

    const stats = computeHeroCombatStats({
      level: lvl,
      itemStatsList,
      activeBuffs: {},
      classId: this.classId,
      inGroup: Boolean(this.partnerUnlocked && this.partner),
    });
    const treeBonuses = computeSkillTreeBonuses(this.classId, this.skillTreeRanks?.[this.classId] || {});
    this.skillTreeBonuses = treeBonuses;

    this._refreshEquipmentCaches();
    const setBonuses = this._cachedSetBonuses || collectEquipmentSetBonuses(this.equipment, this.classId);

    const hpRatio = p.maxHp > 0 ? p.hp / p.maxHp : 1;
    p.maxHp = Math.max(20, Math.round(stats.maxHp * (1 + treeBonuses.maxHpPct)));
    p.hp = healFull ? p.maxHp : Math.min(p.maxHp, Math.max(1, Math.round(p.maxHp * hpRatio)));
    p.atk = Math.max(2, Math.round(stats.atk * (1 + treeBonuses.atkPct)));
    p.def = Math.max(0, Math.round(stats.def * (1 + treeBonuses.defPct)));
    p.int = Math.max(1, Math.round((stats.int ?? 8) * (1 + treeBonuses.intPct)));
    p.agi = Math.max(1, Math.round((stats.agi ?? 10) * (1 + (treeBonuses.agiPct || 0))));
    p.speed = +(stats.speed * (1 + treeBonuses.speedPct)).toFixed(2);
    p.attackSpeed = +Math.min(4.2, (stats.attackSpeed || 1.0) * (1 + treeBonuses.atkSpeedPct)).toFixed(3);
    p.crit = +Math.max(0.05, Math.min(0.75, (stats.crit || 0.1) + treeBonuses.critAdd)).toFixed(4);
    p.critDmg = +Math.min(3.5, (stats.critDmg || 1.7) + treeBonuses.critDmgAdd).toFixed(3);

    const totalResEff = Math.min(0.60, (stats.rageEfficiency || 0) + (setBonuses.resourceEffAdd || 0));
    p.rageEfficiency = +totalResEff.toFixed(4);
    p.rageGainMult = +((1 + totalResEff * 0.85) * (1 + (treeBonuses.rageGainPct || 0))).toFixed(3);
    p.rageCostMult = +Math.max(0.45, (1 - Math.min(0.45, totalResEff * 0.65)) * (1 + (treeBonuses.resourceCostPct || 0))).toFixed(3);
    p.skillCdrPct = +Math.min(0.50, (treeBonuses.cdrPct || 0) + (stats.gearCdrPct || 0) + (setBonuses.resourceEffAdd || 0) * 0.35).toFixed(4);

    p.dodgeCap = +Math.min(ABSOLUTE_DODGE_CAP, (stats.dodgeCap || BASE_DODGE_CAP) + (setBonuses.dodgeCapAdd || 0)).toFixed(4);
    p.dodge = +Math.max(0, Math.min(p.dodgeCap, (stats.dodge || 0) + (treeBonuses.dodgeAdd || 0))).toFixed(4);
    p.procs = procs;
    p.auras = auras;

    if (this.partner && this.partnerUnlocked) {
      this._syncPartnerStats(false);
    }
  }

  _refreshEquipmentCaches() {
    this._cachedSetBonuses = collectEquipmentSetBonuses(this.equipment, this.classId);
    this._cachedMythicHooks = collectEquipmentMythicHooks(this.equipment);
    this._weaponHitCounters = {};
    if (this.player) this.player.immunities = this._cachedMythicHooks.immunities;
  }

  _getEffectivePlayerStats() {
    const p = this.player;
    const mythicHooks = this._cachedMythicHooks || collectEquipmentMythicHooks(this.equipment);
    p.immunities = mythicHooks.immunities;
    const setBonuses = this._cachedSetBonuses || collectEquipmentSetBonuses(this.equipment, this.classId);
    const setMods = setBonuses.mods || {};
    const rally = p.activeBuffs.rally > 0;
    const pace = p.activeBuffs.pace > 0;
    const beastCommand = p.activeBuffs.beastCommand > 0;
    const ironWard = p.activeBuffs.ironWard > 0;
    const aegis = p.activeBuffs.aegis > 0;
    const bloodlust = p.activeBuffs.bloodlust > 0;
    const blessingMult = p.activeBuffs.divineBlessing > 0 ? 1.15 : 1.0;
    const slowMult = p.stunTimer > 0 ? 0 : (p.chillTimer > 0 || p.slowTimer > 0) ? 0.62 : 1.0;
    const blCritAdd = bloodlust ? (0.20 + (setMods.bloodlustCritAdd || 0)) : 0;
    const blCritDmgAdd = bloodlust ? (setMods.bloodlustCritDmgAdd || 0) : 0;
    const blAtkSpdMult = bloodlust ? (1.30 * (setMods.bloodlustAtkSpdMult || 1.0)) : 1.0;
    const blRageMult = bloodlust ? (setMods.bloodlustRageMult || 1.0) : 1.0;
    const effDodgeCap = +Math.min(ABSOLUTE_DODGE_CAP, p.dodgeCap || BASE_DODGE_CAP).toFixed(4);
    const rawAtkSpd =
      (p.attackSpeed || 1.0) *
      (pace ? 1.35 : 1.0) *
      (beastCommand ? 1.20 : 1.0) *
      blAtkSpdMult *
      setBonuses.atkSpeedMult *
      blessingMult;
    return {
      atk: Math.round(p.atk * (rally ? 1.25 : 1.0) * (beastCommand ? 1.18 : 1.0) * setBonuses.atkMult * blessingMult),
      def: Math.round(p.def * (rally ? 1.20 : 1.0) * (ironWard ? 1.35 : 1.0) * (aegis ? 1.35 : 1.0) * setBonuses.defMult * blessingMult),
      int: Math.round((p.int ?? 8) * setBonuses.intMult * blessingMult),
      agi: Math.round((p.agi ?? 10) * blessingMult),
      speed: +(p.speed * (pace ? 1.28 : 1.0) * (bloodlust ? 1.18 : 1.0) * setBonuses.speedMult * blessingMult * slowMult).toFixed(2),
      atkSpeedMult: +Math.min(5.8, rawAtkSpd).toFixed(3),
      crit: +Math.max(0.05, Math.min(0.75, ((p.crit || 0.1) + blCritAdd + setBonuses.critAdd) * blessingMult)).toFixed(4),
      critDmg: +Math.min(3.5, (p.critDmg || 1.7) + blCritDmgAdd + setBonuses.critDmgAdd + ((p.stealthTimer || 0) > 0 ? (setMods.stealthBleedCritDmgAdd || 0) : 0)).toFixed(3),
      dodge: +Math.max(0, Math.min(effDodgeCap, (p.dodge || 0) * blessingMult)).toFixed(4),
      dodgeCap: effDodgeCap,
      skillCdrPct: p.skillCdrPct || 0,
      rageGainMult: (p.rageGainMult || 1.0) * blRageMult,
      rageEfficiency: p.rageEfficiency || 0,
      rageCostMult: p.rageCostMult || 1.0,
      activeSets: setBonuses.activeSets,
      setMods,
      maxSkeletonsAdd: setBonuses.maxSkeletonsAdd || 0,
      minionHpMult: setBonuses.minionHpMult || 1.0,
      minionAtkMult: setBonuses.minionAtkMult || 1.0,
      skeletonElementalCycle: Boolean(setBonuses.skeletonElementalCycle),
      skeletonElementalMult: setBonuses.skeletonElementalMult || 1.0,
    };
  }

  _spawnPartnerEntity(preservePos = false) {
    if (!this.partnerDef) return;
    const prevX = preservePos && this.partner ? this.partner.x : this.player.x - 1.2;
    const prevY = preservePos && this.partner ? this.partner.y : this.player.y + 0.8;
    const safe = this._resolveObstacles(prevX, prevY, 0.35);

    const lvl = this.player.level;
    const prof = resolveTagProfile(this.partnerDef.tags, 'partner', lvl, this.partnerDef.variant);
    this.partner = createCompanionState(
      this.partnerDef,
      { ...prof.stats, procs: prof.procs, auras: prof.auras },
      safe.x,
      safe.y
    );
    this._syncPartnerStats(true);
  }

  _syncPartnerStats(healFull) {
    if (!this.partner || !this.partnerDef) return;
    const lvl = this.player.level;
    const prof = resolveTagProfile(this.partnerDef.tags, 'partner', lvl, this.partnerDef.variant);
    if (this.player) {
      const heroStats = {
        maxHp: this.player.maxHp,
        atk: this.player.atk,
        int: this.player.int,
        agi: this.player.agi,
        def: this.player.def,
        crit: this.player.crit,
        critDmg: this.player.critDmg,
        attackSpeed: this.player.attackSpeed,
        speed: this.player.speed,
      };
      const scaled = computeCompanionStats(this.partnerDef, heroStats, this.player.activeBuffs);
      const compMult = 1 + (this.skillTreeBonuses?.companionPowerPct || 0);
      const scaledMaxHp = Math.max(20, Math.round(scaled.maxHp * compMult));
      const prevMaxHp = this.partner.maxHp || scaledMaxHp;
      this.partner.maxHp = scaledMaxHp;
      if (healFull) {
        this.partner.hp = scaledMaxHp;
      } else if (this.partner.hp <= 0 || this.partner.reviveTimer > 0) {
        this.partner.hp = 0;
      } else {
        const ratio = prevMaxHp > 0 ? this.partner.hp / prevMaxHp : 1;
        this.partner.hp = Math.min(scaledMaxHp, Math.max(1, Math.round(scaledMaxHp * ratio)));
      }
      const effSetMods = this._getEffectivePlayerStats().setMods || {};
      this.partner.atk = Math.max(4, Math.round(scaled.atk * compMult * (effSetMods.companionAtkMult || 1)));
      this.partner.def = scaled.def;
      this.partner.crit = scaled.crit;
      this.partner.critDmg = scaled.critDmg;
      this.partner.attackSpeed = scaled.attackSpeed * (effSetMods.companionSpeedMult || 1);
      this.partner.speed = scaled.speed;
      this.partner.procChanceBonus = scaled.procChanceBonus;
      this.partner.procPowerMult = scaled.procPowerMult;
      this.partner.sigCdScale = scaled.sigCdScale;
    }
    this.partner.scale = this.partnerDef.scale || prof.stats.scale;
    this.partner.procs = prof.procs;
    this.partner.auras = prof.auras;
  }

  spawnEnemyFromDef(def, nearPlayer = false, spawnPos = null) {
    const lvl = Math.max(this.player?.level || 1, this.wave);
    const halfW = this.currentZone?.halfW ?? this.halfArena ?? DEFAULT_HALF_ARENA;
    const halfH = this.currentZone?.halfH ?? this.halfArena ?? DEFAULT_HALF_ARENA;

    let x, y;
    if (spawnPos) {
      x = spawnPos.x;
      y = spawnPos.y;
    } else if (nearPlayer) {
      const ang = Math.random() * Math.PI * 2;
      x = this.player.x + Math.cos(ang) * 3.4;
      y = this.player.y + Math.sin(ang) * 3.4;
    } else {
      const terrainLayout = this.currentZone?.terrainLayout || null;
      for (let attempt = 0; attempt < 10; attempt++) {
        const edge = Math.floor(Math.random() * 4);
        const posW = (Math.random() * 2 - 1) * (halfW - 1.2);
        const posH = (Math.random() * 2 - 1) * (halfH - 1.2);
        if (edge === 0) { x = -halfW + 1; y = posH; }
        else if (edge === 1) { x = halfW - 1; y = posH; }
        else if (edge === 2) { x = posW; y = -halfH + 1; }
        else { x = posW; y = halfH - 1; }
        if (terrainLayout && pointHitsTerrainWall(terrainLayout, x, y, 1.2)) {
          const snapped = resolveTerrainWallCollision(terrainLayout, x, y, 1.5);
          x = snapped.x;
          y = snapped.y;
        }
        if (!this._isPointInSafeZone(x, y, 0.5)) break;
      }
    }
    if (this._isPointInSafeZone(x, y, 0.5)) {
      const pushed = this._pushOutsideSafeZone(x, y, 0.75);
      x = pushed.x;
      y = pushed.y;
    }
    let safe = this._resolveObstacles(x, y, 0.38);
    if (this._isPointInSafeZone(safe.x, safe.y, 0.5)) {
      const pushed = this._pushOutsideSafeZone(safe.x, safe.y, 0.75);
      safe = this._resolveObstacles(pushed.x, pushed.y, 0.38);
    }

    let enemy;
    if (def?.lineageKey) {
      enemy = instantiateEnemyFromLineage({
        lineageKey: def.lineageKey,
        currentRingIndex: this.currentZone?.ringIndex ?? this.currentZone?.mapIndex ?? 1,
        currentMapIndex: this.currentZone?.mapIndex ?? 1,
        playerLevel: lvl,
        zonePowerBudget: this.currentZone?.powerBudget ?? 1.0,
        forceCorrupted: Boolean(def.isCorrupted),
        forceStage: def.stageIndex ?? null,
        pos: safe,
      });
    } else {
      const prof = resolveTagProfile(def.tags, 'enemy', lvl, def.variant);
      const curRing = this.currentZone?.ringIndex ?? this.currentZone?.mapIndex ?? 1;
      const budget = Math.max(1, this.currentZone?.powerBudget ?? 1.0);
      const scaledHp = Math.round(prof.stats.maxHp * budget);
      const scaledAtk = Math.round(prof.stats.atk * Math.pow(budget, 0.92));
      const scaledDef = Math.round(prof.stats.def * (1 + (budget - 1) * 0.65) + Math.max(0, curRing - 1) * 2.5);
      enemy = {
        id: `${def.id}-${Math.random().toString(36).slice(2, 7)}`,
        name: def.name,
        baseName: def.name,
        lineageKey: null,
        originRingIndex: curRing,
        currentRingIndex: curRing,
        ringDistance: 0,
        originMapIndex: curRing,
        currentMapIndex: curRing,
        mapDistance: 0,
        stageIndex: 0,
        maxStages: 1,
        spriteKey: def.spriteKey,
        variant: def.variant,
        tags: def.tags,
        isCorrupted: false,
        isExtremeOutlier: false,
        instantAggro: false,
        isBoss: false,
        modifiers: [],
        modifierLabels: [],
        auraBuffs: { atkMult: 1, maxHpMult: 1, regenPct: 0 },
        x: safe.x,
        y: safe.y,
        vx: 0,
        vy: 0,
        flip: false,
        hp: scaledHp,
        maxHp: scaledHp,
        baseMaxHp: scaledHp,
        atk: scaledAtk,
        baseAtk: scaledAtk,
        def: scaledDef,
        speed: prof.stats.speed,
        crit: prof.stats.crit,
        scale: prof.stats.scale,
        xpValue: prof.stats.xpValue,
        behavior: prof.behavior,
        procs: prof.procs,
        auras: prof.auras,
        attackCd: 0.4 + Math.random() * 0.4,
        hitFlash: 0,
        lungeTimer: 0,
        lungeX: 0,
        lungeY: 0,
        walkPhase: Math.random() * 6,
        auraTick: 0,
        burnTimer: 0,
        poisonTimer: 0,
        chillTimer: 0,
        bleedTimer: 0,
        rootTimer: 0,
        stunTimer: 0,
        shredTimer: 0,
        weakenTimer: 0,
        dotTick: 0,
      };
    }

    this.enemies.push(enemy);
    this._spawnRing(enemy.x, enemy.y, 0.9, 'rgba(245, 197, 66, 0.55)', 0.35);
    if (nearPlayer) {
      this._addFloatText(enemy.x, enemy.y - 0.6, `SPAWNED: ${enemy.name}`, '#f5c542');
    }
    return enemy;
  }

  _startWave(waveNum) {
    this.wave = waveNum;
    this.waveRemainingToSpawn = 4 + waveNum * 2;
    this.spawnTimer = 0.4;

    if ((waveNum >= 2 || this.player.level >= 2) && !this.partnerUnlocked && this.partnerDef) {
      this.partnerUnlocked = true;
      this._spawnPartnerEntity();
      this.callbacks.onBanner?.(`COMPANION JOINED: ${this.partnerDef.name.toUpperCase()}!`);
    } else if (waveNum > 1) {
      this.callbacks.onBanner?.(`WAVE ${waveNum} INCOMING!`);
    }

    this._requestHudUpdate();
  }

  // --- Modular Skill & Motion Execution ---

  triggerPrimaryAttack() {
    const p = this.player;
    const cls = CLASS_DEFS[this.classId];
    if (this.paused || this.gameOver || p.attackCd > 0 || !cls) return;

    const eff = this._getEffectivePlayerStats();
    p.attackCd = Math.max(MIN_ATTACK_COOLDOWN_SEC, cls.primary.cooldown / eff.atkSpeedMult);
    const dir = this._getAimDirection();
    applyHeroFacing(p, dir.x, dir.y);

    const primRule = getSkillResourceRule(cls.primary.id) || cls.primary;
    applySkillResource(p.resourceState, primRule, {
      rageGainMult: eff.rageGainMult,
      rageCostMult: eff.rageCostMult,
    });
    this._syncPlayerResourceFields();

    this._applyCasterMotion(cls.primary.motion, dir, { ...cls.primary, atkSpeedMult: eff.atkSpeedMult });
    for (const prim of cls.primary.primitives) {
      this._executePrimitive(prim, dir, eff);
    }
    this._applyDurabilityWear('attack');
  }

  triggerBasicAttack() {
    const p = this.player;
    const def = getBasicAttackForClass(this.classId);
    if (this.paused || this.gameOver || p.attackCd > 0 || !def) return;

    const eff = this._getEffectivePlayerStats();
    const isGoldRifle = this.classId === 'ranger' && this.equipment?.MainHand?.artKey === 'wpn_u_goldrifle';
    p.attackCd = isGoldRifle
      ? Math.max(0.085, 0.16 / eff.atkSpeedMult)
      : Math.max(MIN_ATTACK_COOLDOWN_SEC, def.cooldown / eff.atkSpeedMult);
    const dir = this._getAimDirection();
    applyHeroFacing(p, dir.x, dir.y);

    const atkMotion = resolveWeaponMotionOverride(this.equipment?.MainHand, 'basic', def.motion);
    if (isGoldRifle) {
      // Snappy automatic rifle shoulder-aim recoil kick + tight full-auto dispersion
      this._applyCasterMotion(atkMotion, dir, { ...def, cooldown: 0.16, atkSpeedMult: Math.max(1.35, eff.atkSpeedMult * 1.4) });
      const jitter = (Math.random() - 0.5) * 0.11;
      const aimA = Math.atan2(dir.y, dir.x) + jitter;
      const rifleDir = { x: Math.cos(aimA), y: Math.sin(aimA) };
      for (const prim of def.primitives) {
        this._executePrimitive(
          {
            ...prim,
            speed: 26.5,
            dmgMult: 0.48,
            life: 0.72,
            isRifleAuto: true,
          },
          rifleDir,
          eff
        );
      }
      this.cam.shake = Math.max(this.cam.shake, 1.15);
    } else {
      this._applyCasterMotion(atkMotion, dir, { ...def, atkSpeedMult: eff.atkSpeedMult });
      for (const prim of def.primitives) {
        this._executePrimitive(prim, dir, eff);
      }
    }
    this._applyDurabilityWear('attack');
  }

  triggerDash() {
    const p = this.player;
    const cls = CLASS_DEFS[this.classId];
    if (this.paused || this.gameOver || p.dashCd > 0 || !cls) return;

    const dash = cls.dash;
    const eff = this._getEffectivePlayerStats();
    p.dashCd = dash.cooldown;
    const move = this._getMoveVector();
    let dir = move.len > 0.01 ? { x: move.x, y: move.y } : this._getAimDirection();

    if (dash.autoTarget) {
      const locked = this.getLockedTarget();
      const snapTarget =
        locked && locked.hp > 0
          ? locked
          : this._findNearestEnemy(p.x, p.y, dash.snapRange || 6.5);
      if (snapTarget) {
        const dx = snapTarget.x - p.x;
        const dy = snapTarget.y - p.y;
        const d = Math.hypot(dx, dy);
        if (d > 0.05) {
          dir = { x: dx / d, y: dy / d };
        }
      }
      applyHeroFacing(p, dir.x, dir.y);
    }

    if (dash.motion === 'blink_teleport') {
      this._applyCasterMotion('blink_teleport', dir, { blinkDist: dash.blinkDist, color: dash.color });
      p.invulnTimer = dash.invuln;
      return;
    }

    const dashRule = getSkillResourceRule(dash.id) || dash;
    applySkillResource(p.resourceState, dashRule, {
      rageGainMult: eff.rageGainMult,
      rageCostMult: eff.rageCostMult,
    });
    this._syncPlayerResourceFields();

    if (dash.motion === 'backstep') {
      p.spinTimer = 0.24; // Vault Roll somersault
      p.spinType = 'roll';
    }
    const mult = dash.motion === 'backstep' ? -1 : 1;
    p.dashDirX = dir.x * mult;
    p.dashDirY = dir.y * mult;
    p.dashSpeed = dash.speed;
    p.dashTimer = dash.duration;
    p.invulnTimer = dash.invuln;
    p.dashRamDmg = dash.ramDmgMult || 0;
    p.dashRamKb = dash.ramKb || 0;
    p.dashBashStun = dash.bashStun || 0;
    p.dashBashShred = dash.bashShred || 0;
    p.dashRageOnHit = dash.rageGainOnHit || 0;
    p.dashBashRadius = dash.bashRadius || 1.1;
    p.dashRamHit.clear();
    if (this.classId === 'assassin' && p.stealthTimer > 0) {
      p.stealthTimer = Math.max(p.stealthTimer, 1.2);
    }
    this._spawnParticles(p.x, p.y, dash.color, 10);
    this.ghosts.push({ x: p.x, y: p.y, flip: p.flip, life: 0.22, maxLife: 0.22, spriteKey: this.classId, color: dash.color });
  }

  triggerSkill(slotIndex) {
    const p = this.player;
    const cls = CLASS_DEFS[this.classId];
    if (this.paused || this.gameOver || !cls) return;
    const skill = cls.skills[slotIndex];
    if (!skill) return;

    if (!this.isSkillUnlocked(slotIndex)) {
      this._addFloatText(p.x, p.y - 0.8, 'LOCKED — OPEN SKILL TREE [K]', '#94a3b8');
      return;
    }

    if (p.skillCds[slotIndex] > 0) return;

    // Warcraft-style Resource Check (Mana / Rage / Focus) — never hard-locked for Momentum
    const eff = this._getEffectivePlayerStats();
    const skillRule = getSkillResourceRule(skill.id) || skill;
    const afford = canAffordSkill(p.resourceState, skillRule, eff.rageCostMult);
    if (!afford.ok) {
      this._addFloatText(p.x, p.y - 0.8, `LOW ${p.resourceState.label}`, p.resourceState.color);
      return;
    }

    // Necromancer pre-check: do NOT consume cooldown or mana if no corpse/minion in range
    if (skill.requiresCorpse) {
      const prim = skill.primitives[0];
      if (!this._findNearestCorpse(p.x, p.y, prim.range)) {
        this._addFloatText(p.x, p.y - 0.8, 'No Corpse Nearby', '#2dd4bf');
        return;
      }
    }
    if (skill.requiresCorpseOrMinion) {
      const prim = skill.primitives[0];
      const hasCorpse = Boolean(this._findNearestCorpse(p.x, p.y, prim.range));
      const hasMinion = Boolean(this._findNearestMinion(p.x, p.y, prim.range));
      if (!hasCorpse && !hasMinion) {
        this._addFloatText(p.x, p.y - 0.8, 'No Corpse Nearby', '#2dd4bf');
        return;
      }
    }

    const resOutcome = applySkillResource(p.resourceState, skillRule, {
      rageGainMult: eff.rageGainMult,
      rageCostMult: eff.rageCostMult,
    });
    this._syncPlayerResourceFields();
    if (resOutcome.momentumSpent > 0) {
      this._addFloatText(p.x, p.y - 0.9, `${resOutcome.momentumSpent}x MOMENTUM!`, '#f59e0b');
    }

    const skillRank = this.getSkillRank(skill.id);
    const rankMod = getSkillRankModifiers(skillRank);
    const cdrScale = Math.max(0.45, 1 - (p.skillCdrPct || 0));
    p.skillCds[slotIndex] = Math.max(
      0.35,
      +(skill.cooldown * rankMod.cooldownMult * cdrScale).toFixed(2)
    );
    const dir = this._getAimDirection();
    applyHeroFacing(p, dir.x, dir.y);

    if (resOutcome.momentumSpent > 0) {
      eff.atk = Math.round(eff.atk * resOutcome.atkMult);
      eff.int = Math.round((eff.int || 0) * resOutcome.atkMult);
    }
    const skillMotion = resolveWeaponMotionOverride(this.equipment?.MainHand, 'skill', skill.motion);
    this._applyCasterMotion(skillMotion, dir, { ...skill, atkSpeedMult: eff.atkSpeedMult });

    for (const prim of skill.primitives) {
      let pClone =
        resOutcome.extraProjectiles > 0 && prim.type === 'projectile_volley'
          ? { ...prim, count: (prim.count || 1) + resOutcome.extraProjectiles }
          : resOutcome.extraHits > 0 && prim.type === 'multi_slash'
            ? { ...prim, hits: (prim.hits || 4) + resOutcome.extraHits }
            : { ...prim };
      if (rankMod.powerMult !== 1) {
        if (typeof pClone.dmgMult === 'number') {
          pClone.dmgMult = +(pClone.dmgMult * rankMod.powerMult).toFixed(3);
        }
        if (typeof pClone.intScale === 'number') {
          pClone.intScale = +(pClone.intScale * rankMod.powerMult).toFixed(3);
        }
        if (typeof pClone.baseHeal === 'number') {
          pClone.baseHeal = Math.round(pClone.baseHeal * rankMod.powerMult);
        }
        if (typeof pClone.healPct === 'number') {
          pClone.healPct = +(pClone.healPct * rankMod.powerMult).toFixed(3);
        }
        if (typeof pClone.shieldPct === 'number') {
          pClone.shieldPct = +(pClone.shieldPct * rankMod.powerMult).toFixed(3);
        }
      }
      this._executePrimitive(pClone, dir, eff, slotIndex);
    }
    this._applyDurabilityWear('skill');
  }

  _applyCasterMotion(motion, dir, cfg = {}) {
    const p = this.player;
    if (HERO_SKILL_STANCES.includes(motion)) {
      if (motion === 'backstep') {
        p.vx -= dir.x * 5.0;
        p.vy -= dir.y * 5.0;
      }
      startHeroActionMotion(p, motion, dir, { atkSpeedMult: cfg?.atkSpeedMult || 1 });
    } else if (motion === 'blink_teleport') {
      const startX = p.x;
      const startY = p.y;
      this.ghosts.push({ x: startX, y: startY, flip: p.flip, life: 0.32, maxLife: 0.32, spriteKey: this.classId, color: '#a855f7' });
      this._spawnRing(startX, startY, 1.35, '#a855f7', 0.24);
      this.earthSpikes.push({
        x: startX,
        y: startY,
        scale: 0.92,
        life: 0.30,
        maxLife: 0.30,
        spriteKey: 'shadow_step_rune',
        floatCrest: true,
        glowColor: 'rgba(168, 85, 247, 0.38)',
      });
      this._spawnParticles(startX, startY, cfg.color || '#c084fc', 12);

      let targetX = p.x + dir.x * (cfg.blinkDist || 3.5);
      let targetY = p.y + dir.y * (cfg.blinkDist || 3.5);

      if (cfg.blinkBehindTarget) {
        const locked = this.getLockedTarget();
        const aimWorld = this._getAimWorldPoint(4.2, dir);
        const blinkTarget =
          (locked && locked.hp > 0 && Math.hypot(locked.x - p.x, locked.y - p.y) <= 9.0 ? locked : null) ||
          this._findNearestEnemy(aimWorld.x, aimWorld.y, 4.5) ||
          this._findNearestEnemy(p.x, p.y, 8.5);
        if (blinkTarget) {
          const dx = blinkTarget.x - p.x;
          const dy = blinkTarget.y - p.y;
          const d = Math.hypot(dx, dy) || 1;
          targetX = blinkTarget.x + (dx / d) * 0.95;
          targetY = blinkTarget.y + (dy / d) * 0.95;
          applyHeroFacing(p, -(dx / d), -(dy / d));
        }
        startHeroActionMotion(p, 'flurry_cross', { x: p.facingX, y: p.facingY }, { atkSpeedMult: cfg?.atkSpeedMult || 1 });
      }

      // Ray-march toward target so blink/teleport respects wall & pillar collision boxes
      const landed = this._stepTeleportSafe(p.x, p.y, targetX, targetY);
      p.x = landed.x;
      p.y = landed.y;
      this.tethers.push({
        x1: startX,
        y1: startY,
        x2: p.x,
        y2: p.y,
        color: '#f43f5e',
        style: 'arcane_pact',
        life: 0.28,
        maxLife: 0.28,
      });
      this._spawnRing(p.x, p.y, 1.55, '#f43f5e', 0.26);
      this.earthSpikes.push({
        x: p.x,
        y: p.y,
        scale: 1.0,
        life: 0.32,
        maxLife: 0.32,
        spriteKey: 'shadow_step_rune',
        floatCrest: true,
        glowColor: 'rgba(244, 63, 94, 0.42)',
      });
      this._spawnParticles(p.x, p.y, cfg.color || '#c084fc', 14);
    }
  }

  _executePrimitive(prim, dir, eff, slotIndex = -1) {
    return executeSkillPrimitive.call(this, prim, dir, eff, slotIndex);
  }

  _spawnSkeletonMinion(x, y, role, eff, opts = {}) {
    const p = this.player;
    const isColossus = role === 'colossus';
    const isArcher = role === 'archer';

    if (isColossus) {
      // Max 1 active Bone Colossus alongside regular skeleton legion
      for (let i = this.minions.length - 1; i >= 0; i--) {
        if (this.minions[i].isColossus) {
          this.minions.splice(i, 1);
        }
      }
    } else {
      const cap = (opts.maxMinions || 5) + (this.skillTreeBonuses?.maxSkeletonsAdd || 0) + (eff.maxSkeletonsAdd || 0);
      let regularCount = this.minions.filter((m) => !m.isColossus).length;
      while (regularCount >= cap) {
        const oldestIdx = this.minions.findIndex((m) => !m.isColossus);
        if (oldestIdx === -1) break;
        this.minions.splice(oldestIdx, 1);
        regularCount--;
      }
    }

    const bodyRadius = isColossus ? 0.62 : 0.44;
    let spawnX = x;
    let spawnY = y;
    for (let attempt = 0; attempt < 6; attempt++) {
      let overlaps = false;
      for (const m of this.minions) {
        const minD = bodyRadius + (m.radius || (m.isColossus ? 0.62 : 0.44));
        const dx = spawnX - m.x;
        const dy = spawnY - m.y;
        const d = Math.hypot(dx, dy);
        if (d < minD) {
          overlaps = true;
          const ang = d > 0.01 ? Math.atan2(dy, dx) : (this.minions.length + attempt) * 2.39996;
          spawnX = m.x + Math.cos(ang) * (minD + 0.08);
          spawnY = m.y + Math.sin(ang) * (minD + 0.08);
        }
      }
      if (!overlaps) break;
    }

    const safe = this._resolveObstacles(spawnX, spawnY, isColossus ? 0.45 : 0.32);
    const minionMult = 1 + (this.skillTreeBonuses?.minionPowerPct || 0);
    const maxHp = Math.round(
      (isColossus
        ? p.maxHp * 2.2 + (eff.int || 0) * 8
        : isArcher
          ? p.maxHp * 0.55 + (eff.int || 0) * 2.5
          : p.maxHp * 0.72 + (eff.int || 0) * 3.5) * minionMult * (eff.minionHpMult || 1)
    );
    const casterPower = Math.max(eff.atk || 10, eff.int || 0);
    const atk = Math.round(
      (isColossus
        ? casterPower * 1.45
        : isArcher
          ? casterPower * 0.82
          : casterPower * 0.88) * minionMult * (eff.minionAtkMult || 1)
    );

    const minion = {
      x: safe.x,
      y: safe.y,
      role,
      spriteKey: isColossus ? 'skeleton_colossus' : isArcher ? 'skeleton_archer' : 'skeleton',
      scale: isColossus ? 1.45 : isArcher ? 0.96 : 1.0,
      radius: bodyRadius,
      isRanged: isArcher,
      isColossus,
      hp: maxHp,
      maxHp,
      shield: isColossus && opts.empowered ? Math.round(p.maxHp * 0.65) : 0,
      atk,
      crit: eff.crit || 0.12,
      speed: isColossus ? 3.35 : isArcher ? 3.7 : 3.9,
      attackCd: 0.25,
      lungeTimer: 0,
      lungeDur: 0.18,
      lungeX: 0,
      lungeY: 0,
      walkPhase: 0,
      isMoving: false,
      flip: false,
      hitFlash: 0,
      frenzyTimer: 0,
      commandTarget: null,
      life: Infinity,
    };
    this.minions.push(minion);
    return minion;
  }

  _triggerExplosion(cx, cy, radius, dmg, kb, color, shake = 6, opts = {}) {
    this._spawnRing(cx, cy, radius, color, 0.48);
    this._spawnParticles(cx, cy, color, 20);
    if (color === '#dc2626') {
      // Marrow Detonation: bold crimson/blood spray droplets + skull & femur bone shrapnel
      const bloodPalette = ['#dc2626', '#991b1b', '#f87171', '#ef4444'];
      for (let b = 0; b < 22; b++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 2.0 + Math.random() * 4.8;
        this.particles.push({
          x: cx,
          y: cy,
          z: 0.35 + Math.random() * 0.3,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          vz: 2.8 + Math.random() * 3.4,
          color: bloodPalette[b % bloodPalette.length],
          life: 0.45 + Math.random() * 0.25,
        });
      }
      this._spawnRing(cx, cy, radius * 0.65, '#f87171', 0.32);
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2 + 0.2;
        const spd = 3.0 + Math.random() * 2.5;
        this.particles.push({
          x: cx,
          y: cy,
          z: 0.45,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          vz: 3.6 + Math.random() * 2.0,
          color: '#e2e8f0',
          spriteKey: k % 2 === 0 ? 'skull' : 'bone',
          life: 0.58,
        });
      }
    } else if (color === '#e879f9') {
      // Spiritual Rupture: implosion-to-detonation violet/white shockwave + 4 amethyst crystal rift spires
      this._spawnRing(cx, cy, radius * 0.72, '#c084fc', 0.38);
      this._spawnRing(cx, cy, radius * 0.46, '#ffffff', 0.26);
      for (let k = 0; k < 4; k++) {
        const ang = (k / 4) * Math.PI * 2 + Math.PI * 0.25;
        const dist = radius * 0.48;
        this.earthSpikes.push({
          x: cx + Math.cos(ang) * dist,
          y: cy + Math.sin(ang) * dist,
          scale: 0.95,
          life: 0.52,
          maxLife: 0.52,
          spriteKey: 'void_shatter_spire',
        });
      }
      for (let s = 0; s < 26; s++) {
        const a = (s / 26) * Math.PI * 2;
        const spd = 2.4 + Math.random() * 4.2;
        this.particles.push({
          x: cx,
          y: cy,
          z: 0.3,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          vz: 3.4 + Math.random() * 3.2,
          color: s % 3 === 0 ? '#ffffff' : s % 2 === 0 ? '#e879f9' : '#a855f7',
          life: 0.52 + Math.random() * 0.25,
        });
      }
    }
    this.cam.shake = Math.max(this.cam.shake, shake);

    let anyPrepped = false;
    if (opts.hexOrChillBonus || opts.spreadHex) {
      for (const e of this.enemies) {
        if (Math.hypot(e.x - cx, e.y - cy) <= radius + getEnemyHitRadius(e)) {
          if ((e.hexedTimer || 0) > 0 || (e.chillTimer || 0) > 0) {
            anyPrepped = true;
            break;
          }
        }
      }
    }
    const baseFinalDmg =
      opts.hexOrChillBonus && anyPrepped ? Math.round(dmg * (1 + opts.hexOrChillBonus)) : dmg;
    if (opts.hexOrChillBonus && anyPrepped) {
      this._addFloatText(cx, cy - 1.0, 'RUPTURE!', '#f0abfc');
      this.earthSpikes.push({
        x: cx,
        y: cy,
        scale: 1.15,
        life: 0.42,
        maxLife: 0.42,
        spriteKey: 'void_shatter_spire',
      });
    }

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (!e || e.hp <= 0) continue;
      const dx = e.x - cx;
      const dy = e.y - cy;
      const dist = Math.hypot(dx, dy) || 0.01;
      if (dist <= radius + getEnemyHitRadius(e)) {
        const isShredded = (e.shredTimer || 0) > 0 || (e.defDownTimer || 0) > 0;
        const rupMult = (opts.spreadHex || opts.hexOrChillBonus) ? (this._getEffectivePlayerStats().setMods?.ruptureSpreadMult || 1) : 1;
        const targetDmg = Math.round(
          (opts.shredBonus && isShredded ? baseFinalDmg * (1 + opts.shredBonus) : baseFinalDmg) * rupMult
        );
        this._dealDamageToEnemy(e, targetDmg, this.player.crit + 0.15, this.player.procs, dx / dist, dy / dist, kb, true);
        if (opts.shredBonus && isShredded) {
          this._addFloatText(e.x, e.y - 1.2, 'SHATTER!', '#fca5a5');
        }
        if (opts.spreadHex && anyPrepped && e.hp > 0) {
          applyStatus(e, 'hex', opts.spreadHex);
        }
      }
    }
    this._damageObstaclesInRadius(cx, cy, radius + 0.45, baseFinalDmg);
  }

  // --- Update Loop ---

  update(dt) {
    this.time += dt;
    this.cam.shake = Math.max(0, this.cam.shake - dt * 22);

    const pendingIntents = this.intentQueue.drain();
    for (const intent of pendingIntents) {
      this.applyIntent(intent);
    }

    if (this.hitStopTimer > 0) {
      this.hitStopTimer = Math.max(0, this.hitStopTimer - dt);
      return;
    }

    this._updatePlayer(dt);
    this._updateChunkStreaming();
    this._updatePendingNpcInteract();
    this._updatePartner(dt);
    this._updateMinions(dt);
    this._updateWaves(dt);
    this._updateZoneSystems(dt);
    this._updateEnemies(dt);
    this._updateFoliageRustle(dt);
    if (this.mouseScreen.active) {
      const prevHovered = this.hoveredEnemy;
      this.hoveredEnemy = this.hoveredNpc ? null : this._hitTestEnemy(this.mouseScreen.x, this.mouseScreen.y);
      if (this.mouseLocked && Boolean(prevHovered) !== Boolean(this.hoveredEnemy)) {
        this._syncVirtualCursorState();
      }
    } else {
      this.hoveredEnemy = null;
    }
    this._updateGroundZones(dt);
    this._updateProjectiles(dt);
    this._updateCorpses(dt);
    this._updateGroundDrops(dt);
    this._updateXpOrbs(dt);
    this._updateVfx(dt);
    if (this.minimap && this.player && this.currentZone) {
      this.minimap.reveal(
        this.currentZoneId || this.currentZone.id,
        this.player.x,
        this.player.y,
        this.currentZone.halfW || 76,
        this.currentZone.halfH || 76
      );
    }
    if (this.coopSession) {
      this.coopSession.tick(dt, this.player, this);
    }
    if (this.particles.length > MAX_PARTICLES) this.particles.splice(0, this.particles.length - MAX_PARTICLES);
    if (this.floatTexts.length > MAX_FLOAT_TEXTS) this.floatTexts.splice(0, this.floatTexts.length - MAX_FLOAT_TEXTS);
    if (this.slashes.length > MAX_SLASHES) this.slashes.splice(0, this.slashes.length - MAX_SLASHES);

    this.cam.x += (this.player.x - this.cam.x) * Math.min(1, dt * 8);
    this.cam.y += (this.player.y - this.cam.y) * Math.min(1, dt * 8);

    this.callbacks.onHudTick?.();
  }

  _updateFoliageRustle(dt) {
    const obstacles = this.obstacles;
    const p = this.player;
    if (!obstacles || !obstacles.length || !p) return;

    const pSpeed = Math.hypot(p.vx || 0, p.vy || 0);
    const enemies = this.enemies || [];
    const canSpawnParticles = this.particles.length < 260;

    for (let i = 0; i < obstacles.length; i++) {
      const obs = obstacles[i];
      if (!obs || obs.destroyed) continue;
      if (obs.kind !== 'bush' && obs.kind !== 'wildflower_patch') continue;

      obs._rustle = Math.max(0, (obs._rustle || 0) - dt * 2.4);
      obs._rustlePhase = (obs._rustlePhase || 0) + dt * (obs._rustle > 0.05 ? 18 : 6);
      obs._rustleBurstCd = Math.max(0, (obs._rustleBurstCd || 0) - dt);

      const obsR = Math.max(obs.w || 1.2, obs.h || 1.2) * 0.58 + 0.25;
      const dx = p.x - obs.x;
      const dy = p.y - obs.y;
      const distSq = dx * dx + dy * dy;
      const inside = distSq < obsR * obsR;

      if (inside) {
        const moveStrength = Math.min(1, 0.38 + pSpeed * 0.14);
        obs._rustle = Math.max(obs._rustle, moveStrength);

        if ((!obs._playerInside || (pSpeed > 1.2 && obs._rustleBurstCd <= 0)) && canSpawnParticles) {
          const isBush = obs.kind === 'bush';
          const colors = isBush
            ? (obs.mood === 'cavern'
                ? ['#22d3ee', '#38bdf8', '#a5f3fc', '#94a3b8']
                : obs.mood === 'wilds'
                  ? ['#15803d', '#2dd4bf', '#3f6212', '#d97706']
                  : obs.mood === 'ruins'
                    ? ['#4d7c4f', '#93c5fd', '#94a3b8', '#e2e8f0']
                    : ['#65a30d', '#86efac', '#4d7c0f', '#ef4444'])
            : ['#facc15', '#f8fafc', '#60a5fa', '#f472b6'];
          const count = isBush ? 4 : 3;
          for (let k = 0; k < count; k++) {
            const ang = Math.random() * Math.PI * 2;
            const spd = 0.7 + Math.random() * 1.4;
            this.particles.push({
              x: obs.x + (Math.random() - 0.5) * 0.55,
              y: obs.y + (Math.random() - 0.5) * 0.45,
              z: isBush ? 0.38 + Math.random() * 0.32 : 0.14 + Math.random() * 0.18,
              vx: Math.cos(ang) * spd + (p.vx || 0) * 0.15,
              vy: Math.sin(ang) * spd + (p.vy || 0) * 0.15,
              vz: 1.5 + Math.random() * 1.6,
              color: colors[(i + k) % colors.length],
              life: 0.38 + Math.random() * 0.24,
            });
          }
          obs._rustleBurstCd = 0.42;
        }
      }
      obs._playerInside = inside;

      // Smoothly soften bush opacity slightly while player walks through it so hero stays crisp
      if (obs.kind === 'bush') {
        const curA = obs._overlapAlpha != null ? obs._overlapAlpha : 1;
        const targetA = inside ? 0.72 : 1;
        obs._overlapAlpha = curA + (targetA - curA) * Math.min(1, dt * 11);
      }

      // Nearby moving enemies also brush through bushes with a gentle rustle
      if (!inside && obs.kind === 'bush' && distSq < 256) {
        for (let eIdx = 0; eIdx < enemies.length; eIdx++) {
          const e = enemies[eIdx];
          if (!e || e.dead) continue;
          const edx = e.x - obs.x;
          const edy = e.y - obs.y;
          if (edx * edx + edy * edy < obsR * obsR) {
            obs._rustle = Math.max(obs._rustle, 0.58);
            break;
          }
        }
      }
    }
  }

  _updatePlayer(dt) {
    const p = this.player;
    p.attackCd = Math.max(0, p.attackCd - dt);
    p.dashCd = Math.max(0, p.dashCd - dt);
    for (let i = 0; i < 4; i++) p.skillCds[i] = Math.max(0, p.skillCds[i] - dt);

    p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    p.stealthTimer = Math.max(0, p.stealthTimer - dt);
    p.hitFlash = Math.max(0, p.hitFlash - dt);
    p.lungeTimer = Math.max(0, p.lungeTimer - dt);
    p.spinTimer = Math.max(0, p.spinTimer - dt);
    p.castRaiseTimer = Math.max(0, p.castRaiseTimer - dt);
    p.bloodlustHealCd = Math.max(0, (p.bloodlustHealCd || 0) - dt);

    const pStatus = tickStatuses(p, dt, Math.max(8, Math.round((p.maxHp || 100) * 0.05)));
    if (pStatus.dotTicks.length > 0 && !(p.bubbleTimer > 0)) {
      for (const dot of pStatus.dotTicks) {
        p.hp = Math.max(0, p.hp - dot.dmg);
        p.hitFlash = Math.max(p.hitFlash, 0.08);
        this._addFloatText(p.x, p.y - 0.65, `-${dot.dmg}`, dot.color);
      }
      if (p.hp <= 0) {
        this.gameOver = true;
        this.callbacks.onGameOver?.(this.wave, p.level, this.kills);
        return;
      }
    }

    // RO-style rising twinkling sparkle motes around buffed characters (guarded by particle cap)
    if (this.particles.length < 250) {
      if (p.activeBuffs.bloodlust > 0 && Math.random() < dt * 11) {
        this.particles.push({
          x: p.x + (Math.random() - 0.5) * 0.55,
          y: p.y + (Math.random() - 0.5) * 0.55,
          z: 0.7 + Math.random() * 0.5,
          vx: (Math.random() - 0.5) * 0.4,
          vy: (Math.random() - 0.5) * 0.4,
          vz: 1.8 + Math.random() * 1.1,
          color: Math.random() < 0.5 ? '#f43f5e' : '#fda4af',
          life: 0.36,
          maxLife: 0.36,
          isSparkle: true,
        });
      } else if (p.activeBuffs.rally > 0 && Math.random() < dt * 7) {
        this.particles.push({
          x: p.x + (Math.random() - 0.5) * 0.55,
          y: p.y + (Math.random() - 0.5) * 0.55,
          z: 0.8 + Math.random() * 0.45,
          vx: 0,
          vy: 0,
          vz: 1.4 + Math.random() * 0.8,
          color: Math.random() < 0.5 ? '#fde047' : '#f59e0b',
          life: 0.34,
          maxLife: 0.34,
          isSparkle: true,
        });
      } else if (p.activeBuffs.pace > 0 && Math.random() < dt * 9) {
        this.particles.push({
          x: p.x + (Math.random() - 0.5) * 0.5,
          y: p.y + (Math.random() - 0.5) * 0.5,
          z: 0.65 + Math.random() * 0.5,
          vx: -p.aimX * 1.2 + (Math.random() - 0.5) * 0.4,
          vy: -p.aimY * 1.2 + (Math.random() - 0.5) * 0.4,
          vz: 0.9 + Math.random() * 0.7,
          color: Math.random() < 0.4 ? '#fef08a' : '#4ade80',
          life: 0.30,
          maxLife: 0.30,
          isSparkle: true,
        });
      } else if (p.activeBuffs.beastCommand > 0 && Math.random() < dt * 7) {
        this.particles.push({
          x: p.x + (Math.random() - 0.5) * 0.55,
          y: p.y + (Math.random() - 0.5) * 0.55,
          z: 0.75 + Math.random() * 0.45,
          vx: 0,
          vy: 0,
          vz: 1.3 + Math.random() * 0.8,
          color: Math.random() < 0.5 ? '#34d399' : '#fde047',
          life: 0.32,
          maxLife: 0.32,
          isSparkle: true,
        });
        if (this.partner && this.partnerUnlocked && this.partner.reviveTimer <= 0) {
          this.particles.push({
            x: this.partner.x + (Math.random() - 0.5) * 0.45,
            y: this.partner.y + (Math.random() - 0.5) * 0.45,
            z: 0.55 + Math.random() * 0.35,
            vx: 0,
            vy: 0,
            vz: 1.3 + Math.random() * 0.7,
            color: '#34d399',
            life: 0.30,
            maxLife: 0.30,
            isSparkle: true,
          });
        }
      } else if (p.activeBuffs.arcaneWard > 0 && Math.random() < dt * 8) {
        this.particles.push({
          x: p.x + (Math.random() - 0.5) * 0.55,
          y: p.y + (Math.random() - 0.5) * 0.55,
          z: 0.75 + Math.random() * 0.5,
          vx: (Math.random() - 0.5) * 0.35,
          vy: (Math.random() - 0.5) * 0.35,
          vz: 1.4 + Math.random() * 0.9,
          color: Math.random() < 0.5 ? '#e879f9' : '#c084fc',
          life: 0.34,
          maxLife: 0.34,
          isSparkle: true,
        });
      } else if (p.activeBuffs.divineBlessing > 0 && Math.random() < dt * 8) {
        this.particles.push({
          x: p.x + (Math.random() - 0.5) * 0.55,
          y: p.y + (Math.random() - 0.5) * 0.55,
          z: 0.75 + Math.random() * 0.55,
          vx: (Math.random() - 0.5) * 0.25,
          vy: (Math.random() - 0.5) * 0.25,
          vz: 1.5 + Math.random() * 0.9,
          color: Math.random() < 0.4 ? '#bae6fd' : '#fde047',
          life: 0.36,
          maxLife: 0.36,
          isSparkle: true,
        });
        if (this.partner && this.partnerUnlocked && this.partner.reviveTimer <= 0) {
          this.particles.push({
            x: this.partner.x + (Math.random() - 0.5) * 0.4,
            y: this.partner.y + (Math.random() - 0.5) * 0.4,
            z: 0.6 + Math.random() * 0.4,
            vx: 0,
            vy: 0,
            vz: 1.4 + Math.random() * 0.7,
            color: '#fde047',
            life: 0.30,
            maxLife: 0.30,
            isSparkle: true,
          });
        }
      } else if (p.stealthTimer > 0 && Math.random() < dt * 8) {
        this.particles.push({
          x: p.x + (Math.random() - 0.5) * 0.5,
          y: p.y + (Math.random() - 0.5) * 0.5,
          z: 0.45 + Math.random() * 0.45,
          vx: (Math.random() - 0.5) * 0.35,
          vy: (Math.random() - 0.5) * 0.35,
          vz: 1.2 + Math.random() * 0.7,
          color: Math.random() < 0.5 ? '#a855f7' : '#f43f5e',
          life: 0.32,
          maxLife: 0.32,
          isSparkle: true,
        });
      } else if (p.activeBuffs.bastionRetribution > 0 && Math.random() < dt * 9) {
        this.particles.push({
          x: p.x + (Math.random() - 0.5) * 0.6,
          y: p.y + (Math.random() - 0.5) * 0.6,
          z: 0.65 + Math.random() * 0.55,
          vx: (Math.random() - 0.5) * 0.3,
          vy: (Math.random() - 0.5) * 0.3,
          vz: 1.7 + Math.random() * 0.9,
          color: Math.random() < 0.4 ? '#93c5fd' : '#fbbf24',
          life: 0.36,
          maxLife: 0.36,
          isSparkle: true,
        });
      }
    }

    p.consecrateManaCd = Math.max(0, (p.consecrateManaCd || 0) - dt);

    // Passive resource regeneration / Rage decay
    if (p.resourceState) {
      tickResource(p.resourceState, dt);
      this._syncPlayerResourceFields();
    }

    let companionBuffExpired = false;
    for (const k of Object.keys(p.activeBuffs)) {
      const prev = p.activeBuffs[k];
      p.activeBuffs[k] = Math.max(0, prev - dt);
      if (
        prev > 0 &&
        p.activeBuffs[k] === 0 &&
        (k === 'beastCommand' || k === 'rally' || k === 'pace' || k === 'divineBlessing')
      ) {
        companionBuffExpired = true;
      }
    }
    if (companionBuffExpired && this.partner && this.partnerUnlocked) {
      this._syncPartnerStats(false);
    }

    // Orbiting buffs (Ossuary Ward / Holy Pillars / Blessed Hammers)
    if (p.orbitBuff) {
      p.orbitBuff.duration -= dt;
      p.orbitBuff.hitTick -= dt;
      if (p.orbitBuff.hitTick <= 0) {
        const smOrbTick = this._getEffectivePlayerStats().setMods || {};
        p.orbitBuff.hitTick = 0.45 / Math.max(0.5, p.orbitBuff.speedMult || 1);
        for (let i = this.enemies.length - 1; i >= 0; i--) {
          const e = this.enemies[i];
          if (!e || e.hp <= 0) continue;
          const dx = e.x - p.x;
          const dy = e.y - p.y;
          const dist = Math.hypot(dx, dy) || 0.01;
          const enemyR = getEnemyHitRadius(e);
          if (Math.abs(dist - p.orbitBuff.radius) <= 0.6 + enemyR || dist <= p.orbitBuff.radius + enemyR) {
            const wasShredded = (e.shredTimer || 0) > 0 || (e.defDownTimer || 0) > 0;
            const wasBurning = (e.burnTimer || 0) > 0;
            const burnSetMult = (p.orbitBuff.type === 'holy_pillars' && wasBurning) ? (smOrbTick.holyPillarsBurnMult || 1) : 1;
            const hitDmg = Math.round(
              (p.orbitBuff.burnBonus > 0 && wasBurning
                ? p.orbitBuff.dmg * (1 + p.orbitBuff.burnBonus)
                : p.orbitBuff.dmg) * burnSetMult
            );
            this._dealDamageToEnemy(e, hitDmg, p.crit, [], dx / dist, dy / dist, p.orbitBuff.kb, true);
            if (p.orbitBuff.type === 'blessed_hammers' && smOrbTick.hammersVerdictCdReduce > 0) {
              for (let s = 0; s < p.skillCds.length; s++) {
                p.skillCds[s] = Math.max(0, p.skillCds[s] - smOrbTick.hammersVerdictCdReduce);
              }
            }
            if (p.orbitBuff.burnBonus > 0 && wasBurning) {
              this._addFloatText(e.x, e.y - 1.15, 'PURGE!', '#fde047');
              this._spawnParticles(e.x, e.y, '#f59e0b', 5);
            }
            if (p.orbitBuff.burnDuration > 0 && e.hp > 0) {
              applyStatus(e, 'burn', p.orbitBuff.burnDuration);
              this._spawnParticles(e.x, e.y, '#fde047', 4);
            }
            if (p.orbitBuff.healVsShredPct > 0 && wasShredded) {
              const healAmt = Math.max(2, Math.round(p.maxHp * p.orbitBuff.healVsShredPct));
              p.hp = Math.min(p.maxHp, p.hp + healAmt);
              this._addFloatText(p.x, p.y - 0.95, `+${healAmt} HP`, '#5eead4');
            }
          }
        }
      }
      if (p.orbitBuff.duration <= 0) p.orbitBuff = null;
    }

    // Assassin Deadly Strikes rapid shadow-flicker criss-cross slash flurry
    if (p.multiSlashQueue) {
      p.multiSlashQueue.timer -= dt;
      if (p.multiSlashQueue.timer <= 0) {
        const q = p.multiSlashQueue;
        q.timer = 0.11;
        q.remaining--;
        const target = this._findNearestEnemy(p.x, p.y, 4.8);
        const slashAngle = (q.remaining % 2 === 0 ? 0.65 : -0.65) + Math.atan2(p.facingY, p.facingX);
        this.ghosts.push({
          x: p.x,
          y: p.y,
          flip: p.flip,
          life: 0.24,
          maxLife: 0.24,
          spriteKey: this.classId,
          color: '#a855f7',
        });
        if (target) {
          const prevX = p.x;
          const prevY = p.y;
          const dx = target.x - p.x;
          const dy = target.y - p.y;
          const d = Math.hypot(dx, dy) || 1;
          const standOff = Math.max(0.7, getEnemyHitRadius(target) * 0.72);
          const step = this._resolveObstacles(target.x - (dx / d) * standOff, target.y - (dy / d) * standOff, 0.35);
          p.x = step.x;
          p.y = step.y;
          applyHeroFacing(p, dx, dy);
          if (Math.hypot(p.x - prevX, p.y - prevY) > 0.35) {
            this.tethers.push({
              x1: prevX,
              y1: prevY,
              x2: target.x,
              y2: target.y,
              color: q.remaining % 2 === 0 ? '#f43f5e' : '#c084fc',
              style: 'blood_chain',
              life: 0.22,
              maxLife: 0.22,
            });
          }
          this._spawnRing(target.x, target.y, 1.15, q.remaining % 2 === 0 ? '#f43f5e' : '#c084fc', 0.20);
          this.slashes.push({
            x: target.x,
            y: target.y,
            angle: slashAngle,
            span: 2.2,
            radius: 1.95,
            slashStyle: q.slashStyle || 'shadow_cross',
            flip: q.remaining % 2 === 0,
            color: q.color,
            colorEnd: '#f5c542',
            life: 0.22,
            maxLife: 0.22,
          });
          const isPrepped = (target.bleedTimer || 0) > 0 || q.wasStealthed || (p.stealthTimer || 0) > 0;
          const hitDmg = isPrepped && q.bleedOrStealthBonus > 0
            ? Math.round(q.dmg * (1 + q.bleedOrStealthBonus))
            : q.dmg;
          const wasAlive = target.hp > 0;
          const flurryCrit = Math.min(0.95, (q.crit ?? p.crit) + 0.30);
          this._dealDamageToEnemy(target, hitDmg, flurryCrit, p.procs, dx / d, dy / d, 2.0, true);
          if (q.applyBleed > 0 && target.hp > 0) {
            applyStatus(target, 'bleed', q.applyBleed);
          }
          if (wasAlive && target.hp <= 0 && q.killMomentumRefund > 0 && p.resourceState) {
            const dsStealth = this._getEffectivePlayerStats().setMods?.deadlyStrikesStealthOnKill || 0;
            if (dsStealth > 0) p.stealthTimer = Math.max(p.stealthTimer || 0, dsStealth);
            const gained = applySkillResource(p.resourceState, { momentumGain: q.killMomentumRefund }).gained;
            if (gained > 0) {
              this._syncPlayerResourceFields();
              this._addFloatText(p.x, p.y - 1.05, `KILL! +${Math.round(gained)} MOM`, '#f59e0b');
              this._spawnRing(p.x, p.y, 1.85, '#f43f5e', 0.28);
              this.earthSpikes.push({
                x: p.x,
                y: p.y,
                scale: 0.96,
                life: 0.40,
                maxLife: 0.40,
                spriteKey: 'shadow_veil_crest',
                floatCrest: true,
                glowColor: 'rgba(244, 63, 94, 0.44)',
              });
            }
          }
        } else {
          const step = this._resolveObstacles(p.x + p.facingX * 0.65, p.y + p.facingY * 0.65, HERO_RADIUS_M);
          p.x = step.x;
          p.y = step.y;
          this.slashes.push({
            x: p.x + p.facingX * 0.6,
            y: p.y + p.facingY * 0.6,
            angle: slashAngle,
            span: 2.2,
            radius: 1.85,
            slashStyle: q.slashStyle || 'shadow_cross',
            flip: q.remaining % 2 === 0,
            color: q.color,
            colorEnd: '#f5c542',
            life: 0.20,
            maxLife: 0.20,
          });
          this._spawnParticles(p.x + p.facingX * 0.7, p.y + p.facingY * 0.7, q.color, 5);
        }
        if (q.remaining <= 0) p.multiSlashQueue = null;
      }
    }

    const eff = this._getEffectivePlayerStats();
    let nx = p.x;
    let ny = p.y;

    if (p.dashTimer > 0) {
      p.dashTimer -= dt;
      nx += p.dashDirX * p.dashSpeed * dt;
      ny += p.dashDirY * p.dashSpeed * dt;
      if (Math.random() < 0.65) {
        this.ghosts.push({ x: p.x, y: p.y, flip: p.flip, life: 0.2, maxLife: 0.2, spriteKey: this.classId });
      }
      if (p.dashRamDmg > 0) {
        const hitRadius = p.dashBashRadius || 1.1;
        for (let i = this.enemies.length - 1; i >= 0; i--) {
          const e = this.enemies[i];
          if (!e || e.hp <= 0) continue;
          const seg = closestPointOnSegment(e.x, e.y, p.x, p.y, nx, ny);
          const effR = hitRadius + getEnemyHitRadius(e) * 0.65;
          if (!p.dashRamHit.has(e.id) && seg.distSq < effR * effR) {
            p.dashRamHit.add(e.id);
            this._dealDamageToEnemy(e, Math.round(eff.atk * p.dashRamDmg), eff.crit, [], p.dashDirX, p.dashDirY, p.dashRamKb, true);
            if (p.dashRageOnHit > 0 && p.dashRamHit.size <= 2 && p.resourceState) {
              const res = applySkillResource(
                p.resourceState,
                { rageGain: p.dashRageOnHit },
                { rageGainMult: eff.rageGainMult, rageCostMult: eff.rageCostMult }
              );
              this._syncPlayerResourceFields();
              if (res.gained > 0) {
                this._addFloatText(p.x, p.y - 1.0, `+${Math.round(res.gained)} RAGE`, '#ef4444');
              }
            }
            if (p.dashBashShred > 0 && e.hp > 0) {
              applyStatus(e, 'shred', p.dashBashShred);
              this._addFloatText(e.x, e.y - 1.15, 'SHRED', '#f59e0b');
            }
            if (p.dashBashStun > 0 && e.hp > 0) {
              const stunRes = applyStunWithDR(e, p.dashBashStun, this.time);
              if (stunRes.reason === 'STUN') {
                this._addFloatText(e.x, e.y - 0.9, 'STUN', '#f5c542');
              } else if (stunRes.reason === 'DR') {
                this._addFloatText(e.x, e.y - 0.9, 'DR', '#fbbf24');
              } else if (stunRes.reason === 'IMMUNE') {
                this._addFloatText(e.x, e.y - 0.9, 'IMMUNE', '#94a3b8');
              }
              this._spawnRing(e.x, e.y, hitRadius, '#f5c542', 0.25);
              this.particles.push({
                x: e.x,
                y: e.y,
                z: 0.55,
                vx: p.dashDirX * 0.8,
                vy: p.dashDirY * 0.8,
                vz: 0.6,
                color: '#f5c542',
                spriteKey: 'rush_bash_impact',
                life: 0.22,
              });
            }
          }
        }
      }
    } else {
      const move = this._getMoveVector();
      if (move.len > 0.01) {
        nx += move.x * eff.speed * dt;
        ny += move.y * eff.speed * dt;
        applyHeroFacing(p, move.x, move.y);
        p.walkPhase += dt * 13;
      } else {
        p.walkPhase = 0;
      }
    }

    // Advance pure 6-frame hero animation state machine (after dash/walk updates)
    tickHeroAnimState(p, dt);

    nx += p.vx * dt;
    ny += p.vy * dt;
    p.vx *= Math.pow(0.002, dt);
    p.vy *= Math.pow(0.002, dt);

    const safe = this._resolveObstacles(nx, ny, HERO_RADIUS_M);
    p.x = safe.x;
    p.y = safe.y;

    if ((this.controlMode === 'wasd' && this.mouseDown) || this.keys.has('KeyJ')) {
      this.triggerPrimaryAttack();
    }
    if (this.rightMouseDown) {
      this.triggerBasicAttack();
    }

    // Relic passive auras
    if (p.auras.length > 0) {
      p.auraTick += dt;
      if (p.auraTick >= 0.75) {
        p.auraTick = 0;
        for (const aura of p.auras) {
          for (let i = this.enemies.length - 1; i >= 0; i--) {
            const e = this.enemies[i];
            if (!e || e.hp <= 0) continue;
            if (Math.hypot(e.x - p.x, e.y - p.y) <= aura.radius) {
              const dmg = Math.max(2, Math.round(Math.max(eff.atk || 10, eff.int || 0) * 0.25));
              this._dealDamageToEnemy(e, dmg, 0, [{ type: aura.type === 'poison' ? 'poison' : 'chill', chance: 0.6 }], 0, 0, 0, false);
            }
          }
        }
      }
    }

    if (p.procs.some((pr) => pr.type === 'regen')) {
      p.regenTick += dt;
      if (p.regenTick >= 2.0 && p.hp < p.maxHp) {
        p.regenTick = 0;
        p.hp = Math.min(p.maxHp, p.hp + Math.max(2, Math.round(p.maxHp * 0.04)));
      }
    }

    const treeRegenPct = this.skillTreeBonuses?.hpRegenPct || 0;
    if (treeRegenPct > 0 && p.hp > 0 && p.hp < p.maxHp) {
      p._treeRegenAccum = (p._treeRegenAccum || 0) + p.maxHp * treeRegenPct * dt;
      if (p._treeRegenAccum >= 1) {
        const healAmt = Math.floor(p._treeRegenAccum);
        p._treeRegenAccum -= healAmt;
        p.hp = Math.min(p.maxHp, p.hp + healAmt);
      }
    } else if (p.hp >= p.maxHp) {
      p._treeRegenAccum = 0;
    }
  }

  _applyCompanionStepResult(res) {
    if (!res) return;
    for (const dc of res.damageCalls) {
      this._dealDamageToEnemy(dc.target, dc.dmg, dc.crit, dc.procs, dc.kbX, dc.kbY, dc.kbForce, false);
      // Crippling Snare synergy: pet hits on snared enemies restore Focus to the Ranger
      if (this.classId === 'ranger' && this.player?.resourceState && dc.target) {
        const snareZone = this.groundZones.find(
          (z) => z.snareFocusOnPetHit > 0 && Math.hypot(dc.target.x - z.x, dc.target.y - z.y) <= z.radius + 0.5
        );
        if (snareZone) {
          const gained = applySkillResource(this.player.resourceState, { focusGain: snareZone.snareFocusOnPetHit }).gained;
          if (gained > 0) {
            this._syncPlayerResourceFields();
            this._addFloatText(this.player.x, this.player.y - 1.0, `+${Math.round(gained)} FOC`, '#2dd4bf');
            this.tethers.push({
              x1: dc.target.x,
              y1: dc.target.y,
              x2: this.player.x,
              y2: this.player.y,
              color: '#2dd4bf',
              tetherStyle: 'soul_siphon',
              life: 0.28,
              maxLife: 0.28,
            });
          }
        }
      }
      // Witch Black Cat synergy: striking Hexed enemies restores +6 Mana
      if (this.classId === 'witch' && this.player?.resourceState && dc.target && (dc.target.hexedTimer || 0) > 0) {
        const gained = applySkillResource(this.player.resourceState, { manaGain: 6 }).gained;
        if (gained > 0) {
          this._syncPlayerResourceFields();
          this._addFloatText(this.player.x, this.player.y - 1.0, `+${Math.round(gained)} MP`, '#c084fc');
        }
      }
    }
    for (const v of res.vfx) {
      if (v.type === 'ring') {
        this._spawnRing(v.x, v.y, v.radius, v.color, v.duration);
      } else if (v.type === 'particles') {
        this._spawnParticles(v.x, v.y, v.color, v.count);
      } else if (v.type === 'slash') {
        this.slashes.push({
          x: v.x,
          y: v.y,
          angle: v.angle,
          span: v.span,
          radius: v.radius,
          color: v.color,
          life: v.life,
          maxLife: v.maxLife,
        });
      } else if (v.type === 'projectile') {
        this._spawnProjectile({ ...v });
      }
    }
    for (const ft of res.floatTexts) {
      this._addFloatText(ft.x, ft.y, ft.text, ft.color);
    }
    for (const ev of res.events) {
      if (ev.type === 'tome_heal' || ev.type === 'tome_bubble' || ev.type === 'tome_ward' || ev.type === 'tome_volley') {
        this._requestHudUpdate();
      }
    }
  }

  _updatePartner(dt) {
    const p = this.player;
    const m = this.partner;
    if (!m || !this.partnerUnlocked || !this.partnerDef) return;

    const res = stepCompanion(m, this.partnerDef, p, this.enemies, dt, this.time, {
      resolveObstacles: (x, y, r) => this._resolveObstacles(x, y, r),
      getEnemyHitRadius,
    });
    this._applyCompanionStepResult(res);
  }

  _triggerCatRetaliation(attacker) {
    if (!this.partnerUnlocked || !this.partner || !this.partnerDef) return;
    const res = triggerCatRetaliation(this.partner, this.partnerDef, this.classId, attacker, {
      resolveObstacles: (x, y, r) => this._resolveObstacles(x, y, r),
    });
    this._applyCompanionStepResult(res);
  }

  _updateMinions(dt) {
    const effMinionStats = this._getEffectivePlayerStats();
    const ELEM_CYCLE = [
      { status: 'burn', color: '#fb923c', tag: 'FIRE' },
      { status: 'chill', color: '#38bdf8', tag: 'ICE' },
      { status: 'poison', color: '#4ade80', tag: 'POISON' },
    ];
    for (let i = this.minions.length - 1; i >= 0; i--) {
      const sk = this.minions[i];
      sk._prevX = sk.x;
      sk._prevY = sk.y;
      if (Number.isFinite(sk.life)) sk.life -= dt;
      sk.attackCd = Math.max(0, sk.attackCd - dt);
      sk.lungeTimer = Math.max(0, sk.lungeTimer - dt);
      sk.hitFlash = Math.max(0, sk.hitFlash - dt);
      sk.frenzyTimer = Math.max(0, (sk.frenzyTimer || 0) - dt);

      if (sk.hp <= 0 || (Number.isFinite(sk.life) && sk.life <= 0)) {
        this._spawnParticles(sk.x, sk.y, sk.isColossus ? '#5eead4' : '#cbd5e1', sk.isColossus ? 14 : 6);
        this.minions.splice(i, 1);
        continue;
      }

      const isFrenzied = sk.frenzyTimer > 0;
      if (isFrenzied && Math.random() < dt * 9) {
        this.particles.push({
          x: sk.x + (Math.random() - 0.5) * 0.45,
          y: sk.y + (Math.random() - 0.5) * 0.45,
          z: 0.65 + Math.random() * 0.45,
          vx: 0,
          vy: 0,
          vz: 1.5 + Math.random() * 0.9,
          color: Math.random() < 0.5 ? '#5eead4' : '#2dd4bf',
          life: 0.28,
        });
      }

      // Target priority: Death Command target -> Soul-Marked enemy -> Shredded enemy -> nearest enemy
      let target = null;
      if (sk.commandTarget && sk.commandTarget.hp > 0 && this.enemies.includes(sk.commandTarget)) {
        if (Math.hypot(sk.commandTarget.x - sk.x, sk.commandTarget.y - sk.y) <= 12.5) {
          target = sk.commandTarget;
        }
      } else {
        sk.commandTarget = null;
      }
      if (!target) {
        let bestScore = Infinity;
        for (const e of this.enemies) {
          if (e.hp <= 0) continue;
          const d = Math.hypot(e.x - sk.x, e.y - sk.y);
          if (d > 10.5) continue;
          let priorityBias = 0;
          if ((e.soulMarkedTimer || 0) > 0) priorityBias -= 5.0;
          else if ((e.shredTimer || 0) > 0) priorityBias -= 2.2;
          const score = d + priorityBias;
          if (score < bestScore) {
            bestScore = score;
            target = e;
          }
        }
      }

      const spdMult = isFrenzied ? 1.30 : 1.0;
      const atkMult = isFrenzied ? 1.45 : 1.0;
      const cdMult = isFrenzied ? 0.69 : 1.0;
      let nx = sk.x;
      let ny = sk.y;

      if (target) {
        const dx = target.x - sk.x;
        const dy = target.y - sk.y;
        const dist = Math.hypot(dx, dy) || 0.01;
        sk.flip = (dx - dy) < 0;
        const witherMult = ((target.shredTimer || 0) > 0 || (target.defDownTimer || 0) > 0) ? 1.25 : 1.0;

        if (sk.isRanged) {
          // Skeletal Archer: holds mid-range and fires bone arrows
          const idealMax = 5.4;
          const tooClose = 2.0;
          if (dist > idealMax) {
            nx += (dx / dist) * sk.speed * spdMult * dt;
            ny += (dy / dist) * sk.speed * spdMult * dt;
            sk.walkPhase += dt * 13 * spdMult;
          } else if (dist < tooClose) {
            nx -= (dx / dist) * sk.speed * 0.72 * spdMult * dt;
            ny -= (dy / dist) * sk.speed * 0.72 * spdMult * dt;
            sk.walkPhase += dt * 11 * spdMult;
          } else {
            sk.walkPhase = 0;
          }
          if (dist <= idealMax + 0.8 && sk.attackCd <= 0) {
            sk.attackCd = 0.88 * cdMult;
            sk.lungeTimer = 0.20;
            sk.lungeDur = 0.20;
            sk.lungeX = -(dx / dist) * 0.10;
            sk.lungeY = -(dy / dist) * 0.10;
            this.particles.push({
              x: sk.x + (dx / dist) * 0.48,
              y: sk.y + (dy / dist) * 0.48,
              z: 2.35,
              vx: (dx / dist) * 1.4,
              vy: (dy / dist) * 1.4,
              vz: 0.6,
              color: '#5eead4',
              life: 0.18,
            });
            const elem = effMinionStats.skeletonElementalCycle
              ? ELEM_CYCLE[(sk._elemIdx || 0) % 3]
              : null;
            if (elem) sk._elemIdx = ((sk._elemIdx || 0) + 1) % 3;
            const elemMult = elem ? (effMinionStats.skeletonElementalMult || 1.5) : 1.0;
            this._spawnProjectile({
              owner: 'player',
              x: sk.x + (dx / dist) * 0.48,
              y: sk.y + (dy / dist) * 0.48,
              originX: sk.x,
              originY: sk.y,
              zPx: 42,
              vx: (dx / dist) * 13.5,
              vy: (dy / dist) * 13.5,
              dmg: Math.round(sk.atk * atkMult * witherMult * elemMult),
              icon: 'bone_arrow',
              color: elem ? elem.color : '#5eead4',
              trailColor: elem ? elem.color : '#2dd4bf',
              onHitStatus: elem ? elem.status : null,
              onHitStatusDuration: 3.0,
              kb: 1.6,
              life: 0.75,
            });
          }
        } else if (sk.isColossus) {
          // Bone Colossus: wide runic greatsword AoE cleaves that Shred & Taunt
          const attackReach = Math.max(1.65, 0.95 + getEnemyHitRadius(target) * 0.78);
          if (dist > attackReach) {
            nx += (dx / dist) * sk.speed * spdMult * dt;
            ny += (dy / dist) * sk.speed * spdMult * dt;
            sk.walkPhase += dt * 10 * spdMult;
          } else if (sk.attackCd <= 0) {
            sk.attackCd = 0.95 * cdMult;
            sk.lungeTimer = 0.24;
            sk.lungeDur = 0.24;
            sk.lungeX = (dx / dist) * 0.30;
            sk.lungeY = (dy / dist) * 0.30;
            const swingAng = Math.atan2(dy, dx);
            const impX = sk.x + (dx / dist) * 0.92;
            const impY = sk.y + (dy / dist) * 0.92;
            this.slashes.push({
              x: sk.x,
              y: sk.y,
              angle: swingAng,
              span: 2.4,
              radius: 2.4,
              slashStyle: 'soul_scythe',
              flip: sk.flip,
              color: '#2dd4bf',
              colorEnd: '#e2e8f0',
              life: 0.26,
              maxLife: 0.26,
            });
            this._spawnRing(impX, impY, 2.05, '#2dd4bf', 0.32);
            this._spawnRing(impX, impY, 1.1, '#e2e8f0', 0.22);
            this._spawnParticles(impX, impY, '#cbd5e1', 7);
            this.earthSpikes.push({
              x: impX,
              y: impY,
              scale: 0.92,
              spriteKey: 'bone_grave_spike',
              life: 0.38,
              maxLife: 0.38,
            });
            const colElem = effMinionStats.skeletonElementalCycle
              ? ELEM_CYCLE[(sk._elemIdx || 0) % 3]
              : null;
            if (colElem) sk._elemIdx = ((sk._elemIdx || 0) + 1) % 3;
            const colElemMult = colElem ? (effMinionStats.skeletonElementalMult || 1.5) : 1.0;
            const cleaveR = 2.45;
            for (const e of [...this.enemies]) {
              if (!e || e.hp <= 0) continue;
              const edx = e.x - sk.x;
              const edy = e.y - sk.y;
              const ed = Math.hypot(edx, edy) || 0.01;
              if (ed <= cleaveR + getEnemyHitRadius(e)) {
                const eWither = ((e.shredTimer || 0) > 0 || (e.defDownTimer || 0) > 0) ? 1.25 : 1.0;
                this._dealDamageToEnemy(e, Math.round(sk.atk * atkMult * eWither * colElemMult), sk.crit || 0.12, [], edx / ed, edy / ed, 3.4, false);
                if (e.hp > 0) {
                  applyStatus(e, 'shred', 4.0);
                  e.tauntTarget = 'minion';
                  applyStatus(e, 'taunt', 3.5);
                  if (colElem) {
                    applyStatus(e, colElem.status, 3.0);
                    this._spawnParticles(e.x, e.y, colElem.color, 4);
                  }
                }
              }
            }
          }
        } else {
          // Bone Vanguard: brisk melee fighter with spectral bone-teal blade slashes
          const attackReach = Math.max(1.15, 0.68 + getEnemyHitRadius(target) * 0.72);
          if (dist > attackReach) {
            nx += (dx / dist) * sk.speed * spdMult * dt;
            ny += (dy / dist) * sk.speed * spdMult * dt;
            sk.walkPhase += dt * 13 * spdMult;
          } else if (sk.attackCd <= 0) {
            sk.attackCd = 0.65 * cdMult;
            sk.lungeTimer = 0.18;
            sk.lungeDur = 0.18;
            sk.lungeX = (dx / dist) * 0.24;
            sk.lungeY = (dy / dist) * 0.24;
            this.slashes.push({
              x: sk.x,
              y: sk.y,
              angle: Math.atan2(dy, dx),
              span: 1.65,
              radius: 1.35,
              slashStyle: 'soul_scythe',
              flip: sk.flip,
              color: '#2dd4bf',
              colorEnd: '#e2e8f0',
              life: 0.18,
              maxLife: 0.18,
            });
            const melElem = effMinionStats.skeletonElementalCycle
              ? ELEM_CYCLE[(sk._elemIdx || 0) % 3]
              : null;
            if (melElem) sk._elemIdx = ((sk._elemIdx || 0) + 1) % 3;
            const melElemMult = melElem ? (effMinionStats.skeletonElementalMult || 1.5) : 1.0;
            this._spawnParticles(target.x, target.y, melElem ? melElem.color : '#5eead4', melElem ? 4 : 3);
            this._dealDamageToEnemy(target, Math.round(sk.atk * atkMult * witherMult * melElemMult), sk.crit || 0.12, [], dx / dist, dy / dist, 2.2, false);
            if (melElem && target.hp > 0) {
              applyStatus(target, melElem.status, 3.0);
            }
          }
        }
      } else {
        // Fan skeletons into distinct personal guard slots around the Necromancer
        const count = Math.max(1, this.minions.length);
        const slotAng = (i / count) * Math.PI * 2 + (sk.isRanged ? 0.55 : 0.15);
        const ringR = sk.isColossus ? 1.65 : sk.isRanged ? 2.65 : 1.95;
        const goalX = this.player.x + Math.cos(slotAng) * ringR;
        const goalY = this.player.y + Math.sin(slotAng) * ringR;
        const dx = goalX - sk.x;
        const dy = goalY - sk.y;
        const dist = Math.hypot(dx, dy) || 0.01;
        if (dist > 0.42) {
          const step = Math.min(dist, sk.speed * spdMult * dt);
          nx += (dx / dist) * step;
          ny += (dy / dist) * step;
          sk.flip = (dx - dy) < 0;
          sk.walkPhase += dt * 11 * spdMult;
        } else {
          sk.walkPhase = 0;
        }
      }

      const safe = this._resolveObstacles(nx, ny, sk.isColossus ? 0.42 : 0.32);
      sk.x = safe.x;
      sk.y = safe.y;
    }

    // 2-pass solid hitbox separation so skeletons never stack on each other, the player, or enemy centers
    const mCount = this.minions.length;
    for (let pass = 0; pass < 2; pass++) {
      // Minion vs Minion solid body separation
      for (let i = 0; i < mCount; i++) {
        const a = this.minions[i];
        const rA = a.radius || (a.isColossus ? 0.62 : 0.44);
        for (let j = i + 1; j < mCount; j++) {
          const b = this.minions[j];
          const rB = b.radius || (b.isColossus ? 0.62 : 0.44);
          const minDist = rA + rB;
          let dx = b.x - a.x;
          let dy = b.y - a.y;
          let dist = Math.hypot(dx, dy);
          if (dist < minDist) {
            if (dist < 0.001) {
              const ang = (i * 2.39996 + j * 1.17);
              dx = Math.cos(ang);
              dy = Math.sin(ang);
              dist = 1;
            }
            const overlap = minDist - dist;
            const nx = dx / dist;
            const ny = dy / dist;
            // Heavier Bone Colossus yields less to regular skeletons
            const wA = a.isColossus && !b.isColossus ? 0.25 : !a.isColossus && b.isColossus ? 0.75 : 0.5;
            const wB = 1 - wA;
            a.x -= nx * overlap * wA;
            a.y -= ny * overlap * wA;
            b.x += nx * overlap * wB;
            b.y += ny * overlap * wB;
          }
        }
      }

      // Minion vs Player & Minion vs Enemy body separation (keeps silhouettes clean & flanking)
      for (let i = 0; i < mCount; i++) {
        const sk = this.minions[i];
        const rS = sk.radius || (sk.isColossus ? 0.62 : 0.44);

        if (this.player) {
          const minP = rS + 0.48;
          const dx = sk.x - this.player.x;
          const dy = sk.y - this.player.y;
          const d = Math.hypot(dx, dy);
          if (d < minP) {
            const ang = d > 0.001 ? Math.atan2(dy, dx) : i * 2.39996;
            const push = (minP - d) * 0.65;
            sk.x += Math.cos(ang) * push;
            sk.y += Math.sin(ang) * push;
          }
        }

        for (const e of this.enemies) {
          if (e.hp <= 0) continue;
          const minE = rS + Math.max(0.32, getEnemyHitRadius(e) * 0.62);
          const dx = sk.x - e.x;
          const dy = sk.y - e.y;
          const d = Math.hypot(dx, dy);
          if (d < minE) {
            const ang = d > 0.001 ? Math.atan2(dy, dx) : i * 2.39996;
            const push = (minE - d) * 0.75;
            sk.x += Math.cos(ang) * push;
            sk.y += Math.sin(ang) * push;
          }
        }

        const safe = this._resolveObstacles(sk.x, sk.y, sk.isColossus ? 0.42 : 0.32);
        sk.x = safe.x;
        sk.y = safe.y;
      }
    }

    for (const sk of this.minions) {
      const movedDist = Math.hypot(sk.x - (sk._prevX ?? sk.x), sk.y - (sk._prevY ?? sk.y));
      sk.isMoving = movedDist > 0.005;
      if (!sk.isMoving) sk.walkPhase = 0;
    }
  }

  _updateWaves(dt) {
    if (!this.currentZone?.wavesEnabled) return;
    if (this.waveRemainingToSpawn > 0) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0 && this.enemies.length < 14) {
        const def = this.enemyDefs[Math.floor(Math.random() * this.enemyDefs.length)];
        if (def) this.spawnEnemyFromDef(def, false);
        this.waveRemainingToSpawn--;
        this.spawnTimer = Math.max(0.45, 1.35 - this.wave * 0.08);
      }
    } else if (this.enemies.length === 0) {
      this.waveClearTimer += dt;
      if (this.waveClearTimer >= 1.5) {
        this.waveClearTimer = 0;
        this._startWave(this.wave + 1);
      }
    }
  }

  _updateZoneSystems(dt) {
    for (const obs of this.obstacles) {
      if (obs.hitFlash > 0) {
        obs.hitFlash = Math.max(0, obs.hitFlash - dt);
      }
    }

    this._updateZoneSimulation(dt);

    const p = this.player;
    if (!p) return;

    for (const sec of this.secretZones) {
      if (sec.discovered) continue;
      if (sec.triggerType === 'destroy_linked' && sec.linkedObstacleId) {
        const linked = this.obstacles.find((o) => o.id === sec.linkedObstacleId);
        if (!linked || !linked.destroyed) continue;
      }
      if (Math.abs(p.x - sec.x) <= sec.w / 2 && Math.abs(p.y - sec.y) <= sec.h / 2) {
        sec.discovered = true;
        this._grantSecretReward(sec);
        this.callbacks.onBanner?.(`SECRET DISCOVERED: ${sec.label.toUpperCase()}`);
      }
    }

    if (this.activeDenContext) {
      this.nearbyDen = null;
      if (!this.activeDenContext.rewardGranted && this.enemies.length === 0) {
        this.clearedDens.add(this.activeDenContext.denId);
        this.activeDenContext.cleared = true;
        this.activeDenContext.rewardGranted = true;
        const budget = this.currentZone?.powerBudget || 1;
        this._gainXp(Math.round(55 * budget));
        const goldGain = Math.round(35 * budget);
        this.gold = (this.gold || 0) + goldGain;
        const dropLevel = Math.max(1, p.level || 1, (this.currentZone?.ringIndex || 1) * 3);
        for (let i = 0; i < 2; i++) {
          const denMapIdx = this.currentZone?.mapIndex ?? 1;
          let denRar = 'rare';
          if (i === 0) {
            const dr = Math.random();
            if (denMapIdx >= 5) {
              denRar = dr < 0.35 ? 'mythic' : dr < 0.70 ? 'unique' : 'set';
            } else {
              denRar = dr < 0.45 ? 'unique' : 'set';
            }
          }
          const item = generateRandomDrop(
            dropLevel,
            this.classId,
            denRar,
            this.scannedTemplates,
            this.currentZone?.mapIndex ?? null
          );
          if (item) {
            this.groundDrops.push({
              id: `den-loot-${Date.now()}-${i}`,
              x: Number(((i === 0 ? -0.9 : 0.9)).toFixed(2)),
              y: 0.4,
              item,
              life: 90,
              spawnTime: this.time,
            });
          }
        }
        this._spawnRing(0, 0, 2.8, '#f5c542', 0.65);
        this._addFloatText(p.x, p.y - 1.1, `DEN CLEARED! +${goldGain}G`, '#f5c542');
        this.callbacks.onBanner?.('DEN CLEARED! RETURN PORTAL OPEN');
        this._requestHudUpdate();
      }
    } else {
      let closestDen = null;
      let bestDist = 2.6;
      for (const den of this.dens) {
        const d = Math.hypot(den.x - p.x, den.y - p.y);
        if (d <= bestDist) {
          bestDist = d;
          closestDen = den;
        }
      }
      this.nearbyDen = closestDen;
    }

    if (this.exitCooldown > 0) {
      this.exitCooldown = Math.max(0, this.exitCooldown - dt);
    } else {
      for (const ex of this.edgeExits) {
        if (Math.abs(p.x - ex.x) <= ex.w / 2 && Math.abs(p.y - ex.y) <= ex.h / 2) {
          if (ex.isDenReturn) {
            this.exitDen();
            break;
          }
          const targetResolvedId = resolveZoneId(ex.targetZoneId);
          const targetArc = getWorldArcDef(targetResolvedId, this.zoneSeeds[targetResolvedId] ?? 1);
          const arrival = resolveMirroredArrival(ex, targetArc);
          if (!this.loadZone(ex.targetZoneId, arrival)) {
            this.exitCooldown = arrival.portalCooldownSec;
          }
          break;
        }
      }
    }
  }

  _updateEnemies(dt) {
    const p = this.player;
    const m = this.partnerUnlocked && this.partner && this.partner.reviveTimer <= 0 ? this.partner : null;
    this._enemyGrid.clear();
    for (let i = 0; i < this.enemies.length; i++) {
      this._enemyGrid.insert(this.enemies[i]);
    }

    // Apply surrounding +ATK / +HP aura modifiers from aura-modified enemies
    applyEnemyAuras(this.enemies, dt);
    const pigAuraSources = [];
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (e && e.hp > 0 && e.pigPentagramAura) pigAuraSources.push(e);
    }
    if (pigAuraSources.length > 0) {
      for (let i = 0; i < this.enemies.length; i++) {
        const ally = this.enemies[i];
        if (!ally || ally.hp <= 0 || !ally.isSecretPig) continue;
        let buffed = false;
        for (let j = 0; j < pigAuraSources.length; j++) {
          const src = pigAuraSources[j];
          const r = src.pigAuraRadius || 6.0;
          const dx = ally.x - src.x;
          const dy = ally.y - src.y;
          if (dx * dx + dy * dy <= r * r) {
            buffed = true;
            break;
          }
        }
        if (buffed) {
          ally.pigAuraBuffTimer = 0.35;
          ally.auraBuffs = ally.auraBuffs || { atkMult: 1, maxHpMult: 1, regenPct: 0 };
          ally.auraBuffs.atkMult = Math.max(ally.auraBuffs.atkMult || 1, 1.25);
        } else if (ally.pigAuraBuffTimer > 0) {
          ally.pigAuraBuffTimer = Math.max(0, ally.pigAuraBuffTimer - dt);
        }
      }
    }
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (!e || e.hp <= 0) continue;
      if (typeof e.baseMaxHp === 'number') {
        const nextMax = Math.round(e.baseMaxHp * (e.auraBuffs?.maxHpMult || 1));
        if (nextMax !== e.maxHp) {
          const ratio = e.maxHp > 0 ? e.hp / e.maxHp : 1;
          e.maxHp = nextMax;
          e.hp = Math.min(e.maxHp, Math.max(1, Math.round(e.maxHp * ratio)));
        }
      }
    }

    const safeZone = this._getSafeZone();
    const playerInZone = safeZone
      ? Math.hypot(p.x - safeZone.x, p.y - safeZone.y) < safeZone.radius - 0.5
      : false;
    const playerInArrival = this._isPointInArrivalBuffer(p.x, p.y, -0.5);
    const playerInSafeZone = playerInZone || playerInArrival;
    const activeSafeDisc = playerInArrival && this.arrivalSafeBuffer ? this.arrivalSafeBuffer : safeZone;
    this._inSafeZone = playerInSafeZone;

    const currentRingIdx = this.currentZone?.ringIndex ?? this.currentZone?.mapIndex ?? 1;
    const skillPacing = getEnemySkillPacing(currentRingIdx);
    this._nonBossSkillGlobalCd = Math.max(0, (this._nonBossSkillGlobalCd || 0) - dt);

    let activeNonBossTelegraphs = 0;
    for (let i = 0; i < this.enemies.length; i++) {
      const en = this.enemies[i];
      if (en && !en.isBoss && en.activeTelegraph) activeNonBossTelegraphs++;
    }

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (!e) continue;
      e.attackCd = Math.max(0, e.attackCd - dt);
      e.hitFlash = Math.max(0, e.hitFlash - dt);
      e.lungeTimer = Math.max(0, e.lungeTimer - dt);
      e.soulMarkedTimer = Math.max(0, (e.soulMarkedTimer || 0) - dt);
      e.atkBoostTimer = Math.max(0, (e.atkBoostTimer || 0) - dt);

      const dotBasePower = Math.max(p.atk || 10, p.int || 0);
      const statusRes = tickStatuses(e, dt, dotBasePower);
      let diedFromDot = false;
      for (const dot of statusRes.dotTicks) {
        e.hp -= dot.dmg;
        e.hitFlash = 0.07;
        this._addFloatText(e.x, e.y - 0.5, String(dot.dmg), dot.color);
        if (e.hp <= 0) {
          this._killEnemy(i);
          diedFromDot = true;
          break;
        }
      }
      if (diedFromDot) continue;

      if (statusRes.isStunned) {
        if (e.activeTelegraph) e.activeTelegraph = null;
        continue;
      }

      let target = p;
      let dist = Math.hypot(p.x - e.x, p.y - e.y);
      if (e.tauntTimer > 0) {
        if (e.tauntTarget === 'minion') {
          const colossus =
            this.minions.find((sk) => sk.isColossus && sk.hp > 0) ||
            this._findNearestMinion(e.x, e.y, 12);
          if (colossus) {
            target = colossus;
            dist = Math.hypot(colossus.x - e.x, colossus.y - e.y);
          }
        } else if (e.tauntTarget === 'player' || !m) {
          target = p;
          dist = Math.hypot(p.x - e.x, p.y - e.y);
        } else {
          target = m;
          dist = Math.hypot(m.x - e.x, m.y - e.y);
        }
      } else {
        if (m) {
          const dm = Math.hypot(m.x - e.x, m.y - e.y);
          if (dm < dist * 0.85) {
            target = m;
            dist = dm;
          }
        }
        for (const sk of this.minions) {
          const ds = Math.hypot(sk.x - e.x, sk.y - e.y);
          if (ds < dist * 0.8) {
            target = sk;
            dist = ds;
          }
        }
      }

      if (e.isSecretPig && !e._pigAggroed) {
        const damaged = e.hp < e.maxHp || (e.pigPhase || 0) > 0 || e.hitFlash > 0;
        if (dist <= 16.5 || damaged) {
          e._pigAggroed = true;
          if (damaged) {
            for (const mate of this.enemies) {
              if (mate !== e && mate.isSecretPig && !mate._pigAggroed) {
                const mdx = mate.x - e.x;
                const mdy = mate.y - e.y;
                if (mdx * mdx + mdy * mdy <= 42) mate._pigAggroed = true;
              }
            }
          }
        } else {
          e.walkPhase = 0;
          continue;
        }
      }

      if (this.currentZone?.caveLayout && !e._caveAggroed) {
        const damaged = e.hp < e.maxHp || e.hitFlash > 0;
        if (dist <= 17.5 || damaged) {
          e._caveAggroed = true;
          for (const mate of this.enemies) {
            if (mate !== e && !mate._caveAggroed) {
              const mdx = mate.x - e.x;
              const mdy = mate.y - e.y;
              if (mdx * mdx + mdy * mdy <= 46) mate._caveAggroed = true;
            }
          }
        } else {
          e.walkPhase = 0;
          continue;
        }
      }

      // Enemies cannot aggro on or chase the player inside safeZone (Sanctuary / Forward Camp / arrival buffer)
      if (playerInSafeZone && target === p && activeSafeDisc) {
        if (e.activeTelegraph) e.activeTelegraph = null;
        const dxSz = e.x - activeSafeDisc.x;
        const dySz = e.y - activeSafeDisc.y;
        const distSz = Math.hypot(dxSz, dySz);
        const leashRadius = activeSafeDisc.radius + 1.0;
        if (distSz < leashRadius) {
          const dirX = distSz > 0.001 ? dxSz / distSz : 1;
          const dirY = distSz > 0.001 ? dySz / distSz : 0;
          const step = Math.min(leashRadius - distSz + 0.1, e.speed * 0.85 * dt);
          const safe = this._resolveObstacles(e.x + dirX * step, e.y + dirY * step, 0.36);
          e.x = safe.x;
          e.y = safe.y;
          e.walkPhase += dt * (8 + e.speed);
          e.facingX = dirX;
          e.facingY = dirY;
          e.flip = (dirX - dirY) < 0;
        } else {
          e.walkPhase = 0;
        }
        continue;
      }

      let dx = target.x - e.x;
      let dy = target.y - e.y;
      if (statusRes.isDisoriented) {
        const jitter = Math.sin(this.time * 9 + e.x * 3.1 + e.y * 1.7) * 1.45;
        const cosJ = Math.cos(jitter);
        const sinJ = Math.sin(jitter);
        const rdx = dx * cosJ - dy * sinJ;
        const rdy = dx * sinJ + dy * cosJ;
        dx = rdx;
        dy = rdy;
      }
      const dSafe = dist || 0.01;
      let speedMult = statusRes.speedMult * (e.auraBuffs?.speedMult || 1);

      // Generalized ARPG Enemy & Boss Telegraphs (cleave / charge / slam / summon / nova / volley / rites / pounce / howl)
      if (e.activeTelegraph) {
        const tel = e.activeTelegraph;
        tel.timer -= dt;
        if (tel.followCaster) {
          tel.x = e.x;
          tel.y = e.y;
        }
        // Subtle lightweight RO-style cast windup sparkles
        if (Math.random() < (e.isBoss ? 0.36 : 0.22) && this.particles.length < 220) {
          const tPal = ENEMY_SKILL_THEMES[tel.theme] || ENEMY_SKILL_THEMES.crimson;
          const a = Math.random() * Math.PI * 2;
          const r = 0.45 + Math.random() * 0.45;
          this.particles.push({
            x: e.x + Math.cos(a) * r,
            y: e.y + Math.sin(a) * r,
            z: 0.15,
            vx: -Math.cos(a) * 0.5,
            vy: -Math.sin(a) * 0.5,
            vz: 2.2 + Math.random() * 1.1,
            color: Math.random() < 0.45 ? tPal.accent : tPal.primary,
            life: 0.34,
            maxLife: 0.34,
            isSparkle: true,
          });
        }
        speedMult = tel.shape === 'line' ? 0.04 : 0.1;
        if (tel.timer <= 0) {
          this._executeEnemyTelegraph(e, tel, target);
          e.activeTelegraph = null;
          if (!e.isBoss) activeNonBossTelegraphs = Math.max(0, activeNonBossTelegraphs - 1);
          const isEliteOrLeader = Boolean(e.isElite || e.isPackLeader || e.isCorrupted || (e.eliteRank || 0) > 0);
          e.telegraphCd = e.isBoss
            ? (2.6 + Math.random() * 1.4) * skillPacing.bossCdMult
            : (skillPacing.postMin + Math.random() * skillPacing.postRange) * (isEliteOrLeader ? skillPacing.elitePostScale : 1);
          e.attackCd = Math.max(e.attackCd, 0.55);
        }
      } else {
        const isEliteOrLeader = Boolean(e.isElite || e.isPackLeader || e.isCorrupted || (e.eliteRank || 0) > 0);
        if (e.telegraphCd == null) {
          e.telegraphCd = e.isBoss
            ? 2.1 * skillPacing.bossCdMult
            : (skillPacing.initMin + Math.random() * skillPacing.initRange) * (isEliteOrLeader ? skillPacing.eliteInitScale : 1);
        } else {
          e.telegraphCd = Math.max(0, e.telegraphCd - dt);
        }
        const canStartTelegraph =
          e.telegraphCd <= 0 &&
          (e.isBoss || (activeNonBossTelegraphs < skillPacing.maxSimultaneous && this._nonBossSkillGlobalCd <= 0));
        if (canStartTelegraph && dist <= (e.isBoss ? 7.6 : 6.8)) {
          const castChance = e.isBoss ? 1 : (isEliteOrLeader ? skillPacing.eliteChance : skillPacing.normalChance);
          if (castChance < 1 && Math.random() > castChance) {
            e.telegraphCd = skillPacing.retryMin + Math.random() * skillPacing.retryRange;
          } else {
            let nearbyAlliesCount = 0;
            let woundedAlliesCount = 0;
            if (!e.isBoss && (e.behavior === 'support' || String(e.lineageKey || '').includes('priest') || String(e.lineageKey || '').includes('pack_leader') || String(e.lineageKey || '').includes('warlord'))) {
              for (let k = 0; k < this.enemies.length; k++) {
                const ally = this.enemies[k];
                if (!ally || ally === e || ally.hp <= 0) continue;
                if (Math.hypot(ally.x - e.x, ally.y - e.y) <= 4.2) {
                  nearbyAlliesCount++;
                  if (ally.hp < ally.maxHp * 0.85) woundedAlliesCount++;
                }
              }
            }
            const picked = pickEnemySkill(e, target, dist, dx, dy, {
              enemyCount: this.enemies.length,
              nearbyAlliesCount,
              woundedAlliesCount,
            });
            if (picked) {
              e.activeTelegraph = picked;
              if (!e.isBoss) {
                activeNonBossTelegraphs++;
                this._nonBossSkillGlobalCd = Math.max(this._nonBossSkillGlobalCd, skillPacing.globalBreatherCd);
              }
              const tPal = ENEMY_SKILL_THEMES[picked.theme] || ENEMY_SKILL_THEMES.crimson;
              this._addFloatText(e.x, e.y - (e.isBoss ? 1.25 : 0.95), picked.label || 'SKILL!', tPal.accent);
            } else {
              e.telegraphCd = skillPacing.retryMin + Math.random() * skillPacing.retryRange;
            }
          }
        }
      }

      let nx = e.x;
      let ny = e.y;
      const enemyR = getEnemyHitRadius(e);
      const isRangedBehavior = e.behavior === 'caster' || e.behavior === 'ranged' || e.behavior === 'support';
      const desiredRange = isRangedBehavior
        ? (e.behavior === 'support' ? 3.8 : 3.4)
        : e.isBoss
          ? Math.max(1.45, enemyR * 0.92)
          : Math.max(1.05, enemyR * 0.85);
      if (dist > desiredRange && speedMult > 0) {
        nx += (dx / dSafe) * e.speed * speedMult * dt;
        ny += (dy / dSafe) * e.speed * speedMult * dt;
        e.walkPhase += dt * (9 + e.speed);
      } else {
        e.walkPhase = 0;
      }
      e.facingX = dx;
      e.facingY = dy;
      e.flip = (dx - dy) < 0;

      nx += e.vx * dt;
      ny += e.vy * dt;
      e.vx *= Math.pow(0.0015, dt);
      e.vy *= Math.pow(0.0015, dt);

      if (safeZone) {
        const dxSz = nx - safeZone.x;
        const dySz = ny - safeZone.y;
        const distSz = Math.hypot(dxSz, dySz);
        if (distSz < safeZone.radius) {
          const dirX = distSz > 0.001 ? dxSz / distSz : 1;
          const dirY = distSz > 0.001 ? dySz / distSz : 0;
          nx = safeZone.x + dirX * safeZone.radius;
          ny = safeZone.y + dirY * safeZone.radius;
        }
      }

      const safe = this._resolveObstacles(nx, ny, 0.36);
      e.x = safe.x;
      e.y = safe.y;

      if (!e.activeTelegraph && e.attackCd <= 0 && dist <= desiredRange + 0.5) {
        e.attackCd = isRangedBehavior ? 1.65 : 1.1;
        e.lungeTimer = 0.14;
        e.lungeX = (dx / dSafe) * 0.25;
        e.lungeY = (dy / dSafe) * 0.25;
        const boostMult = (e.atkBoostTimer || 0) > 0 ? 1.22 : 1.0;
        const effAtk = Math.round(e.atk * boostMult * (e.weakenTimer > 0 ? 0.7 : 1.0));

        if (isRangedBehavior) {
          const projSpec = resolveEnemyProjectileSpec(e);
          this._spawnProjectile({
            owner: 'enemy',
            x: e.x + (dx / dSafe) * 0.48,
            y: e.y + (dy / dSafe) * 0.48,
            originX: e.x,
            originY: e.y,
            zPx: Math.round(34 * (e.scale || 1)),
            vx: (dx / dSafe) * projSpec.speed,
            vy: (dy / dSafe) * projSpec.speed,
            dmg: effAtk,
            icon: projSpec.icon,
            color: projSpec.color,
            trailColor: projSpec.trailColor,
            life: 1.55,
          });
        } else {
          this._damageAlly(target, effAtk, dx / dSafe, dy / dSafe, null, e);
        }
      }

      if (e.auras && e.auras.length > 0) {
        e.auraTick += dt;
        if (e.auraTick >= 1.1) {
          e.auraTick = 0;
          for (const aura of e.auras) {
            // Ally-buffing auras (+ATK / +HP) emit subtle motes; offensive auras damage player
            const moteCol = aura.type === 'atk' ? '#fb7185'
              : aura.type === 'hp' ? '#34d399'
              : aura.type === 'cryo' ? '#cffafe'
              : aura.type === 'burning' ? '#fb923c'
              : aura.type === 'poison' ? '#a3e635'
              : '#c084fc';
            this._spawnParticles(
              e.x + (Math.random() - 0.5) * aura.radius,
              e.y + (Math.random() - 0.5) * aura.radius,
              moteCol,
              2
            );
            if (aura.type !== 'atk' && aura.type !== 'hp' && Math.hypot(p.x - e.x, p.y - e.y) <= aura.radius) {
              const tag = aura.type === 'cryo' ? 'FROST!' : aura.type === 'burning' ? 'SCORCH!' : 'NOXIOUS!';
              this._damageAlly(p, Math.max(2, Math.round(e.atk * 0.35)), 0, 0, tag);
              this._spawnParticles(p.x, p.y, moteCol, 5);
            }
          }
        }
      }
    }

    // 2-pass hard-circle physical separation so enemies never stack into a single blob
    const eCount = this.enemies.length;
    if (eCount > 0) {
      const bodyRadii = new Float32Array(eCount);
      for (let i = 0; i < eCount; i++) {
        const e = this.enemies[i];
        bodyRadii[i] = Math.max(0.42, Math.min(1.25, getEnemyHitRadius(e) * 0.65));
        e._sepIdx = i;
        e._bodyR = bodyRadii[i];
      }

      const playerDashing = (p.dashTimer || 0) > 0;
      const partnerAlive = this.partnerUnlocked && this.partner && this.partner.reviveTimer <= 0;
      const useSepGrid = eCount >= 20;

      for (let pass = 0; pass < 2; pass++) {
        if (useSepGrid) {
          this._enemyGrid.clear();
          for (let i = 0; i < eCount; i++) this._enemyGrid.insert(this.enemies[i]);
        }
        // Enemy vs Enemy solid body separation (heavier bosses/elites yield less)
        for (let i = 0; i < eCount; i++) {
          const a = this.enemies[i];
          const rA = bodyRadii[i];
          const heavyA = a.isBoss ? 3 : (a.scale || 1) >= 1.25 ? 2 : 1;
          const neighbors = useSepGrid
            ? this._enemyGrid.queryRadius(a.x, a.y, rA + 1.25, this._gridScratch)
            : this.enemies;
          const startJ = useSepGrid ? 0 : i + 1;
          for (let j = startJ; j < neighbors.length; j++) {
            const b = neighbors[j];
            if (useSepGrid && b._sepIdx <= i) continue;
            const rB = useSepGrid ? b._bodyR : bodyRadii[j];
            const minDist = rA + rB;
            let dx = b.x - a.x;
            let dy = b.y - a.y;
            const distSq = dx * dx + dy * dy;
            if (distSq < minDist * minDist) {
              let dist = Math.sqrt(distSq);
              if (dist < 0.001) {
                const ang = i * 2.39996 + (b._sepIdx || j) * 1.17;
                dx = Math.cos(ang);
                dy = Math.sin(ang);
                dist = 1;
              }
              const overlap = minDist - dist;
              const nx = dx / dist;
              const ny = dy / dist;
              const heavyB = b.isBoss ? 3 : (b.scale || 1) >= 1.25 ? 2 : 1;
              const totalHeavy = heavyA + heavyB;
              const wA = heavyB / totalHeavy;
              const wB = heavyA / totalHeavy;
              a.x -= nx * overlap * wA;
              a.y -= ny * overlap * wA;
              b.x += nx * overlap * wB;
              b.y += ny * overlap * wB;
            }
          }
        }

        // Enemy vs Player & Companion body spacing (mobs fan into a melee ring without stacking on hero)
        for (let i = 0; i < eCount; i++) {
          const e = this.enemies[i];
          const rE = bodyRadii[i];

          if (!playerDashing) {
            const minP = rE + HERO_RADIUS_M;
            let dx = e.x - p.x;
            let dy = e.y - p.y;
            const dSq = dx * dx + dy * dy;
            if (dSq < minP * minP) {
              let d = Math.sqrt(dSq);
              if (d < 0.001) {
                const ang = i * 2.39996;
                dx = Math.cos(ang);
                dy = Math.sin(ang);
                d = 1;
              }
              const push = (minP - d) * 0.85;
              e.x += (dx / d) * push;
              e.y += (dy / d) * push;
            }
          }

          if (partnerAlive) {
            const minM = rE + 0.38;
            let dx = e.x - this.partner.x;
            let dy = e.y - this.partner.y;
            let d = Math.hypot(dx, dy);
            if (d < minM) {
              if (d < 0.001) {
                const ang = i * 2.39996 + 0.7;
                dx = Math.cos(ang);
                dy = Math.sin(ang);
                d = 1;
              }
              const push = (minM - d) * 0.7;
              e.x += (dx / d) * push;
              e.y += (dy / d) * push;
            }
          }
        }
      }

      // Clamp separated positions against arena obstacles & safe zone
      for (let i = 0; i < eCount; i++) {
        const e = this.enemies[i];
        let ex = e.x;
        let ey = e.y;
        if (safeZone) {
          const dxSz = ex - safeZone.x;
          const dySz = ey - safeZone.y;
          const distSz = Math.hypot(dxSz, dySz);
          if (distSz < safeZone.radius) {
            const dirX = distSz > 0.001 ? dxSz / distSz : 1;
            const dirY = distSz > 0.001 ? dySz / distSz : 0;
            ex = safeZone.x + dirX * safeZone.radius;
            ey = safeZone.y + dirY * safeZone.radius;
          }
        }
        const safe = this._resolveObstacles(ex, ey, Math.min(0.65, bodyRadii[i] * 0.85));
        e.x = safe.x;
        e.y = safe.y;
      }
    }
  }

  _executeBossTelegraph(boss, tel, primaryTarget) {
    this._executeEnemyTelegraph(boss, tel, primaryTarget);
  }

  _spawnEnemyHazardZone(x, y, radius, themeKey, dmgPerTick, duration = 3.4) {
    // Keep enemy hazard count bounded so arenas stay clean and readable
    let enemyZones = 0;
    let oldestIdx = -1;
    for (let i = 0; i < this.groundZones.length; i++) {
      if (this.groundZones[i]?.owner === 'enemy') {
        enemyZones++;
        if (oldestIdx === -1) oldestIdx = i;
      }
    }
    if (enemyZones >= 5 && oldestIdx >= 0) {
      this.groundZones.splice(oldestIdx, 1);
    }
    const pal = ENEMY_SKILL_THEMES[themeKey] || ENEMY_SKILL_THEMES.occult;
    this.groundZones.push({
      owner: 'enemy',
      zoneType: pal.hazardType || 'enemy_occult',
      theme: pal.key,
      x,
      y,
      radius,
      dmg: Math.max(2, Math.round(dmgPerTick)),
      duration,
      maxDuration: duration,
      tickRate: 0.72,
      tickTimer: 0.42,
      color: pal.primary,
    });
  }

  _executeEnemyTelegraph(caster, tel, primaryTarget) {
    const allies = [this.player];
    if (this.partnerUnlocked && this.partner && this.partner.reviveTimer <= 0) {
      allies.push(this.partner);
    }
    for (const sk of this.minions) allies.push(sk);

    const boostMult = (caster.atkBoostTimer || 0) > 0 ? 1.22 : 1.0;
    const effAtk = Math.round(caster.atk * boostMult * (caster.weakenTimer > 0 ? 0.7 : 1.0));
    const pal = ENEMY_SKILL_THEMES[tel.theme] || resolveEnemySkillTheme(caster, 'crimson');

    if (tel.kind === 'cleave' || tel.kind === 'wicked_cleave') {
      const isBossSkill = tel.kind === 'cleave';
      const arcHalf = tel.arcHalf || 0.78;
      this.cam.shake = Math.max(this.cam.shake, isBossSkill ? 7.5 : 4.2);
      caster.lungeTimer = 0.22;
      caster.lungeX = Math.cos(tel.angle) * 0.35;
      caster.lungeY = Math.sin(tel.angle) * 0.35;
      this._spawnRing(caster.x, caster.y, tel.radius * 0.92, pal.primary, 0.32);
      this.slashes.push({
        x: caster.x,
        y: caster.y,
        angle: tel.angle,
        radius: tel.radius * 0.92,
        span: arcHalf * 2.1,
        slashStyle: isBossSkill ? 'savage_execute' : 'steel_cleave',
        life: 0.28,
        maxLife: 0.28,
      });
      const fanCount = isBossSkill ? 12 : 7;
      for (let i = 0; i < fanCount; i++) {
        const a = tel.angle - arcHalf + (i / Math.max(1, fanCount - 1)) * (arcHalf * 2);
        this._spawnParticles(
          caster.x + Math.cos(a) * (tel.radius * 0.68),
          caster.y + Math.sin(a) * (tel.radius * 0.68),
          i % 2 === 0 ? pal.primary : pal.accent,
          2
        );
      }
      const mult = isBossSkill ? 1.55 : 1.32;
      for (const ally of allies) {
        const dx = ally.x - caster.x;
        const dy = ally.y - caster.y;
        const d = Math.hypot(dx, dy);
        if (d <= tel.radius + 0.15) {
          let diff = Math.atan2(dy, dx) - tel.angle;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          if (Math.abs(diff) <= arcHalf + 0.08) {
            this._damageAlly(ally, Math.round(effAtk * mult), dx / (d || 1), dy / (d || 1), 'CLEAVE!', caster);
          }
        }
      }
    } else if (tel.kind === 'charge' || tel.kind === 'gore_rush' || tel.kind === 'pounce') {
      const isBossSkill = tel.kind === 'charge';
      const isPounce = tel.kind === 'pounce';
      this.cam.shake = Math.max(this.cam.shake, isBossSkill ? 6.5 : 3.5);
      const impulse = isBossSkill ? 14 : isPounce ? 11 : 12;
      caster.vx += tel.dirX * impulse;
      caster.vy += tel.dirY * impulse;
      caster.lungeTimer = 0.28;
      caster.lungeX = tel.dirX * 0.48;
      caster.lungeY = tel.dirY * 0.48;
      const startX = tel.x;
      const startY = tel.y;
      const endX = startX + tel.dirX * tel.length;
      const endY = startY + tel.dirY * tel.length;
      const travelDist = Math.min(tel.length * 0.72, isBossSkill ? 4.4 : 3.4);
      const stepDest = this._resolveObstacles(
        caster.x + tel.dirX * travelDist,
        caster.y + tel.dirY * travelDist,
        0.42
      );
      caster.x = stepDest.x;
      caster.y = stepDest.y;
      // Trail bursts along dash path
      for (let s = 0; s < 4; s++) {
        const frac = (s + 1) / 4;
        const px = startX + (caster.x - startX) * frac;
        const py = startY + (caster.y - startY) * frac;
        this._spawnParticles(px, py, s % 2 === 0 ? pal.primary : pal.accent, 3);
      }
      this._spawnRing(caster.x, caster.y, isBossSkill ? 1.9 : 1.35, pal.primary, 0.28);
      if (isPounce) {
        this.slashes.push({
          x: caster.x,
          y: caster.y,
          angle: tel.angle,
          radius: 1.9,
          span: 1.4,
          slashStyle: 'steel_cleave',
          life: 0.22,
          maxLife: 0.22,
        });
      }
      const mult = isBossSkill ? 1.42 : isPounce ? 1.2 : 1.28;
      for (const ally of allies) {
        const vx = endX - startX;
        const vy = endY - startY;
        const lenSq = vx * vx + vy * vy || 1;
        const t = Math.max(0, Math.min(1, ((ally.x - startX) * vx + (ally.y - startY) * vy) / lenSq));
        const px = startX + t * vx;
        const py = startY + t * vy;
        if (Math.hypot(ally.x - px, ally.y - py) <= tel.width * 0.75 + 0.15) {
          this._damageAlly(ally, Math.round(effAtk * mult), tel.dirX, tel.dirY, isPounce ? 'POUNCE!' : 'CRUSH!', caster);
        }
      }
    } else if (tel.kind === 'slam' || tel.kind === 'heavy_slam') {
      const isBossSkill = tel.kind === 'slam';
      this.cam.shake = Math.max(this.cam.shake, isBossSkill ? 9.5 : 5.5);
      this._spawnRing(caster.x, caster.y, tel.radius, pal.primary, 0.44);
      this._spawnRing(caster.x, caster.y, tel.radius * 0.56, pal.accent, 0.28);
      this._spawnParticles(caster.x, caster.y, pal.primary, isBossSkill ? 16 : 10);
      this._spawnParticles(caster.x, caster.y, pal.accent, isBossSkill ? 8 : 5);
      this.slashes.push({
        x: caster.x,
        y: caster.y,
        angle: tel.angle,
        radius: tel.radius * 0.88,
        span: Math.PI * 1.6,
        slashStyle: 'earthshatter',
        life: 0.30,
        maxLife: 0.30,
      });
      const spikeCount = isBossSkill ? 6 : 4;
      for (let k = 0; k < spikeCount; k++) {
        const a = (k / spikeCount) * Math.PI * 2 + tel.angle;
        const r = tel.radius * 0.62;
        this.earthSpikes.push({
          x: caster.x + Math.cos(a) * r,
          y: caster.y + Math.sin(a) * r,
          scale: isBossSkill ? 0.92 : 0.72,
          life: 0.42,
          maxLife: 0.42,
          spriteKey: 'earth_spike_spire',
          glowColor: `rgba(${pal.rgb}, 0.42)`,
        });
      }
      const mult = isBossSkill ? 1.72 : 1.38;
      for (const ally of allies) {
        const dx = ally.x - caster.x;
        const dy = ally.y - caster.y;
        const d = Math.hypot(dx, dy);
        if (d <= tel.radius) {
          this._damageAlly(ally, Math.round(effAtk * mult), (dx / (d || 1)) * 1.35, (dy / (d || 1)) * 1.35, 'SLAM!', caster);
        }
      }
    } else if (tel.kind === 'summon_pressure') {
      this._spawnRing(caster.x, caster.y, tel.radius, '#c084fc', 0.5);
      this._spawnRing(caster.x, caster.y, tel.radius * 0.58, '#f5d0fe', 0.32);
      const zoneArc = getWorldArcDef(this.currentZoneId);
      const pack = instantiateEnemyPack({
        zoneArc,
        spawner: {
          x: caster.x,
          y: caster.y,
          radius: 2.0,
          count: 2,
          lineagePool: zoneArc.corruptedPool?.length ? zoneArc.corruptedPool : zoneArc.archetypePool,
        },
        playerLevel: Math.max(1, this.player?.level || 1),
        rng: createRng(`${this.currentZoneSeed ?? 1}:boss_summon:${Math.floor(this.time * 100)}`),
      });
      for (const minion of pack) {
        const safe = this._resolveObstacles(minion.x, minion.y, 0.36);
        minion.x = safe.x;
        minion.y = safe.y;
        minion.instantAggro = true;
        this.enemies.push(minion);
        this._spawnRing(minion.x, minion.y, 1.05, '#c084fc', 0.36);
        this._spawnParticles(minion.x, minion.y, '#f5d0fe', 8);
        this.tethers.push({
          x1: caster.x,
          y1: caster.y,
          x2: minion.x,
          y2: minion.y,
          color: '#c084fc',
          style: 'arcane_pact',
          life: 0.42,
          maxLife: 0.42,
        });
      }
    } else if (tel.kind === 'elemental_nova') {
      this.cam.shake = Math.max(this.cam.shake, 7.5);
      const projSpec = resolveEnemyProjectileSpec(caster);
      this._spawnRing(caster.x, caster.y, tel.radius, pal.primary, 0.48);
      this._spawnRing(caster.x, caster.y, tel.radius * 0.55, pal.accent, 0.30);
      this._spawnParticles(caster.x, caster.y, pal.primary, 16);
      const bolts = 8;
      for (let k = 0; k < bolts; k++) {
        const a = tel.angle + (k / bolts) * Math.PI * 2;
        this._spawnProjectile({
          owner: 'enemy',
          x: caster.x + Math.cos(a) * 0.65,
          y: caster.y + Math.sin(a) * 0.65,
          originX: caster.x,
          originY: caster.y,
          zPx: Math.round(36 * (caster.scale || 1)),
          vx: Math.cos(a) * (projSpec.speed * 0.88),
          vy: Math.sin(a) * (projSpec.speed * 0.88),
          dmg: Math.round(effAtk * 0.95),
          icon: projSpec.icon,
          color: pal.primary,
          trailColor: pal.accent,
          life: 1.65,
        });
      }
      for (const ally of allies) {
        const dx = ally.x - caster.x;
        const dy = ally.y - caster.y;
        const d = Math.hypot(dx, dy);
        if (d <= tel.radius) {
          this._damageAlly(ally, Math.round(effAtk * 1.25), dx / (d || 1), dy / (d || 1), 'NOVA!', caster);
        }
      }
    } else if (tel.kind === 'elemental_barrage') {
      const projSpec = resolveEnemyProjectileSpec(caster);
      const count = tel.boltCount || 3;
      const spread = tel.arcHalf ? tel.arcHalf * 1.55 : 0.72;
      this._spawnRing(caster.x, caster.y, 1.15, pal.primary, 0.24);
      this._spawnParticles(caster.x, caster.y, pal.accent, 7);
      for (let k = 0; k < count; k++) {
        const frac = count === 1 ? 0 : k / (count - 1) - 0.5;
        const a = tel.angle + frac * spread;
        this._spawnProjectile({
          owner: 'enemy',
          x: caster.x + Math.cos(a) * 0.52,
          y: caster.y + Math.sin(a) * 0.52,
          originX: caster.x,
          originY: caster.y,
          zPx: Math.round(34 * (caster.scale || 1)),
          vx: Math.cos(a) * projSpec.speed,
          vy: Math.sin(a) * projSpec.speed,
          dmg: Math.round(effAtk * 0.82),
          icon: projSpec.icon,
          color: projSpec.color,
          trailColor: projSpec.trailColor,
          life: 1.45,
        });
      }
    } else if (tel.kind === 'hazard_nova' || tel.kind === 'dark_rite' || tel.kind === 'acid_glob' || tel.kind === 'meteor_volley') {
      const spots = tel.subTargets && tel.subTargets.length ? tel.subTargets : [{ x: tel.x, y: tel.y }];
      const isBossVolley = tel.kind === 'meteor_volley';
      this.cam.shake = Math.max(this.cam.shake, isBossVolley ? 7.0 : 3.8);
      for (const spot of spots) {
        this._spawnRing(spot.x, spot.y, tel.radius, pal.primary, 0.40);
        this._spawnRing(spot.x, spot.y, tel.radius * 0.5, pal.accent, 0.24);
        this._spawnParticles(spot.x, spot.y, pal.primary, 10);
        this._spawnParticles(spot.x, spot.y, pal.accent, 5);
        if (tel.kind === 'meteor_volley' || tel.kind === 'dark_rite') {
          this.lightnings.push({ x1: spot.x, y1: spot.y, x2: spot.x, y2: spot.y, skyBolt: true, life: 0.20 });
        }
        if (pal.key === 'cryo') {
          this.earthSpikes.push({
            x: spot.x,
            y: spot.y,
            scale: 0.86,
            life: 0.36,
            maxLife: 0.36,
            spriteKey: 'frost_crystal_crown',
            floatCrest: true,
            glowColor: 'rgba(56, 189, 248, 0.45)',
          });
        } else if (pal.key === 'blight') {
          this.earthSpikes.push({
            x: spot.x,
            y: spot.y,
            scale: 0.82,
            life: 0.34,
            maxLife: 0.34,
            spriteKey: 'venom_burst_sigil',
            floatCrest: true,
            glowColor: 'rgba(132, 204, 22, 0.45)',
          });
        }
        for (const ally of allies) {
          const dx = ally.x - spot.x;
          const dy = ally.y - spot.y;
          const d = Math.hypot(dx, dy);
          if (d <= tel.radius) {
            const mult = isBossVolley ? 1.25 : 1.12;
            this._damageAlly(ally, Math.round(effAtk * mult), dx / (d || 1), dy / (d || 1), tel.label || 'BLAST!', caster);
          }
        }
        // Leave a brief, clearly bordered elemental hazard pool
        this._spawnEnemyHazardZone(
          spot.x,
          spot.y,
          tel.radius * 0.9,
          pal.key,
          Math.max(2, effAtk * 0.34),
          isBossVolley ? 3.2 : 3.5
        );
      }
    } else if (tel.kind === 'blood_benediction' || tel.kind === 'war_howl') {
      const isHeal = tel.kind === 'blood_benediction';
      this._spawnRing(caster.x, caster.y, tel.radius, pal.primary, 0.44);
      this._spawnRing(caster.x, caster.y, tel.radius * 0.56, pal.accent, 0.28);
      this._spawnParticles(caster.x, caster.y, pal.accent, 10);
      for (let k = 0; k < this.enemies.length; k++) {
        const ally = this.enemies[k];
        if (!ally || ally.hp <= 0) continue;
        if (Math.hypot(ally.x - caster.x, ally.y - caster.y) <= tel.radius + 0.5) {
          ally.atkBoostTimer = Math.max(ally.atkBoostTimer || 0, 5.5);
          if (isHeal && ally.hp < ally.maxHp) {
            const healAmt = Math.max(6, Math.round(ally.maxHp * 0.14));
            ally.hp = Math.min(ally.maxHp, ally.hp + healAmt);
            this._addFloatText(ally.x, ally.y - 0.85, `+${healAmt}`, '#86efac');
          } else if (!isHeal && ally !== caster) {
            this._addFloatText(ally.x, ally.y - 0.85, 'RALLIED!', '#fde047');
          }
          this._spawnParticles(ally.x, ally.y, pal.accent, 4);
          if (ally !== caster && isHeal) {
            this.tethers.push({
              x1: caster.x,
              y1: caster.y,
              x2: ally.x,
              y2: ally.y,
              color: pal.primary,
              style: 'arcane_pact',
              life: 0.36,
              maxLife: 0.36,
            });
          }
        }
      }
    }
  }

  _updateGroundZones(dt) {
    const p = this.player;
    for (let i = this.groundZones.length - 1; i >= 0; i--) {
      const z = this.groundZones[i];
      z.duration -= dt;
      z.tickTimer -= dt;

      if (z.owner === 'enemy') {
        if (Math.random() < 0.28 && this.particles.length < 230) {
          const ang = Math.random() * Math.PI * 2;
          const r = Math.random() * z.radius * 0.85;
          this.particles.push({
            x: z.x + Math.cos(ang) * r,
            y: z.y + Math.sin(ang) * r,
            z: 0.1,
            vx: (Math.random() - 0.5) * 0.35,
            vy: (Math.random() - 0.5) * 0.35,
            vz: 1.85,
            color: z.color || '#ef4444',
            life: 0.42,
            maxLife: 0.42,
            isSparkle: true,
          });
        }
        if (z.tickTimer <= 0) {
          z.tickTimer = z.tickRate || 0.72;
          const hazardTag = z.zoneType === 'enemy_pyro' ? 'BURN!'
            : z.zoneType === 'enemy_cryo' ? 'CHILL!'
            : z.zoneType === 'enemy_blight' ? 'ACID!'
            : 'HEX!';
          const targets = [p];
          if (this.partnerUnlocked && this.partner && this.partner.reviveTimer <= 0) {
            targets.push(this.partner);
          }
          for (const sk of this.minions) targets.push(sk);
          for (const ally of targets) {
            if (Math.hypot(ally.x - z.x, ally.y - z.y) <= z.radius) {
              this._damageAlly(ally, z.dmg, 0, 0, hazardTag);
              this._spawnParticles(ally.x, ally.y, z.color || '#ef4444', 4);
            }
          }
        }
        if (z.duration <= 0) {
          this.groundZones.splice(i, 1);
        }
        continue;
      }

      if (z.stealthDodge && Math.hypot(p.x - z.x, p.y - z.y) <= z.radius) {
        p.stealthTimer = Math.max(p.stealthTimer, z.stealthLinger || 0.35);
      }

      if (z.zoneType === 'barrage' && Math.random() < 0.68) {
        const ang = Math.random() * Math.PI * 2;
        const r = Math.random() * z.radius;
        const ax = z.x + Math.cos(ang) * r;
        const ay = z.y + Math.sin(ang) * r;
        const arrowStyle = resolveArrowStyleForEquipment(this.equipment);
        // Falling arrow visual particle (starts high z=3.2 and drops to ground)
        this.particles.push({
          x: ax,
          y: ay,
          z: 3.2,
          vx: 0,
          vy: 0,
          vz: -10.5,
          color: arrowStyle.trailColor,
          arrowSpriteKey: arrowStyle.key,
          life: 0.32,
          isArrowDrop: true,
        });
        // Occasionally leave a grounded arrow embedded briefly in the turf
        if (Math.random() < 0.42) {
          this.particles.push({
            x: ax,
            y: ay,
            z: 0.05,
            vx: 0,
            vy: 0,
            vz: 0,
            color: arrowStyle.trailColor,
            arrowSpriteKey: arrowStyle.key,
            life: 0.78,
            tilt: (Math.random() - 0.5) * 0.28,
            isArrowStick: true,
          });
        }
      } else if (z.zoneType === 'tempest' && Math.random() < 0.42) {
        // Tempest Surge: crackling sky-to-ground lightning bolts + ozone sparks
        const ang = Math.random() * Math.PI * 2;
        const r = Math.random() * z.radius * 0.85;
        const bx = z.x + Math.cos(ang) * r;
        const by = z.y + Math.sin(ang) * r;
        this.lightnings.push({ x1: bx, y1: by, x2: bx, y2: by, skyBolt: true, life: 0.16 });
        this._spawnRing(bx, by, 0.72, '#38bdf8', 0.18);
        this._spawnParticles(bx, by, '#bae6fd', 4);
      } else if ((z.zoneType === 'miasma' || z.zoneType === 'smoke' || z.zoneType === 'wither' || z.zoneType === 'hallowed' || z.zoneType === 'consecrated') && Math.random() < 0.35 && this.particles.length < 250) {
        const ang = Math.random() * Math.PI * 2;
        const r = Math.random() * z.radius * 0.85;
        this.particles.push({
          x: z.x + Math.cos(ang) * r,
          y: z.y + Math.sin(ang) * r,
          z: 0.1,
          vx: (Math.random() - 0.5) * 0.35,
          vy: (Math.random() - 0.5) * 0.35,
          vz: z.zoneType === 'consecrated' ? 2.1 : 1.7,
          color: z.zoneType === 'smoke' ? '#c084fc' : z.zoneType === 'consecrated' ? '#fde047' : z.zoneType === 'wither' ? '#5eead4' : z.color,
          life: 0.48,
          maxLife: 0.48,
          isSparkle: true,
        });
      }

      if (z.tickTimer <= 0 && !z.detonateAtEnd) {
        z.tickTimer = z.tickRate;

        if (z.healPerTickPct > 0 && Math.hypot(p.x - z.x, p.y - z.y) <= z.radius) {
          const heal = Math.max(2, Math.round(p.maxHp * z.healPerTickPct));
          p.hp = Math.min(p.maxHp, p.hp + heal);
          this._spawnParticles(p.x, p.y, '#fef08a', 4);
        }
        if (z.healPerTickPct > 0 && this.partnerUnlocked && this.partner && this.partner.reviveTimer <= 0) {
          if (Math.hypot(this.partner.x - z.x, this.partner.y - z.y) <= z.radius) {
            const pHeal = Math.max(2, Math.round(this.partner.maxHp * z.healPerTickPct));
            this.partner.hp = Math.min(this.partner.maxHp, this.partner.hp + pHeal);
            this._spawnParticles(this.partner.x, this.partner.y, '#fef08a', 4);
          }
        }
        if (z.healMinionsPct > 0 && this.minions.length > 0) {
          for (const sk of this.minions) {
            if (Math.hypot(sk.x - z.x, sk.y - z.y) <= z.radius + 0.35) {
              const skHeal = Math.max(2, Math.round(sk.maxHp * z.healMinionsPct));
              sk.hp = Math.min(sk.maxHp, sk.hp + skHeal);
              this._spawnParticles(sk.x, sk.y, '#5eead4', 3);
            }
          }
        }

        let triggered = false;
        for (let j = this.enemies.length - 1; j >= 0; j--) {
          const e = this.enemies[j];
          if (!e || e.hp <= 0) continue;
          const ex = e.x - z.x;
          const ey = e.y - z.y;
          const maxR = z.radius + getEnemyHitRadius(e) * 0.78;
          if (ex * ex + ey * ey <= maxR * maxR) {
            triggered = true;
            if (z.zoneType === 'tempest') {
              this.lightnings.push({ x1: e.x, y1: e.y, x2: e.x, y2: e.y, skyBolt: true, life: 0.18 });
              const tempestPrepped = (e.hexedTimer || 0) > 0 || (e.chillTimer || 0) > 0;
              this._spawnRing(e.x, e.y, tempestPrepped ? 1.15 : 0.78, tempestPrepped ? '#ffffff' : '#38bdf8', 0.22);
              this._spawnParticles(e.x, e.y, tempestPrepped ? '#ffffff' : '#7dd3fc', tempestPrepped ? 7 : 4);
            }
            if (z.dmg > 0) {
              const isMarkedOrCC = (e.markedTimer || 0) > 0 || (e.rootTimer || 0) > 0 || (e.chillTimer || 0) > 0;
              const isHexedOrChilled = (e.hexedTimer || 0) > 0 || (e.chillTimer || 0) > 0;
              let hitDmg = z.dmg;
              if (z.markedBonus && isMarkedOrCC) {
                hitDmg = Math.round(hitDmg * (1 + z.markedBonus));
                if (z.zoneType === 'barrage') {
                  this._spawnParticles(e.x, e.y, '#fde047', 4);
                }
              }
              if (z.hexOrChillBonus && isHexedOrChilled) hitDmg = Math.round(hitDmg * (1 + z.hexOrChillBonus));
              this._dealDamageToEnemy(e, hitDmg, p.crit, [], 0, 0, z.kb, true);
            }
            // Localized cloud tick/contact particle reaction
            const reactCol = z.zoneType === 'miasma' ? '#c084fc'
              : z.zoneType === 'tempest' ? '#38bdf8'
              : z.zoneType === 'wither' ? '#5eead4'
              : z.zoneType === 'hallowed' || z.zoneType === 'consecrated' ? '#fde047'
              : z.zoneType === 'smoke' ? '#94a3b8'
              : z.color;
            this._spawnParticles(e.x, e.y, reactCol, 4);

            if (e.hp > 0) {
              if (z.slow) e.chillTimer = Math.max(e.chillTimer, 1.4);
              if (z.weaken) e.weakenTimer = Math.max(e.weakenTimer, 2.0);
              if (z.armorShred) e.shredTimer = Math.max(e.shredTimer, 2.5);
              if (z.rootDuration > 0) {
                e.rootTimer = Math.max(e.rootTimer, z.rootDuration);
                this._addFloatText(e.x, e.y - 0.85, 'ROOTED!', '#f97316');
              }
              if (z.bleed) e.bleedTimer = Math.max(e.bleedTimer, 3.5);
              if (z.poisonDuration > 0) {
                applyStatus(e, 'poison', z.poisonDuration);
              }
              if (z.burnDuration > 0) {
                applyStatus(e, 'burn', z.burnDuration);
              }
              if (z.markDuration > 0) {
                applyStatus(e, 'marked', z.markDuration);
                this._addFloatText(e.x, e.y - 1.15, 'MARKED', '#fde047');
                this.earthSpikes.push({
                  x: e.x,
                  y: e.y,
                  scale: 0.84,
                  life: 0.34,
                  maxLife: 0.34,
                  spriteKey: 'hunters_mark_sigil',
                  floatCrest: true,
                  glowColor: 'rgba(253, 224, 71, 0.42)',
                });
              }
              if (z.hexDuration > 0) {
                const wasHexed = (e.hexedTimer || 0) > 0;
                applyStatus(e, 'hex', z.hexDuration);
                if (!wasHexed) {
                  this._addFloatText(e.x, e.y - 1.15, 'HEXED', '#e879f9');
                }
              }
            }
            if (z.singleTrigger) break;
          }
        }
        if (z.dmg > 0) {
          this._damageObstaclesInRadius(z.x, z.y, z.radius + 0.35, z.dmg);
        }
        if (z.singleTrigger && triggered) {
          this._spawnRing(z.x, z.y, z.radius * 1.1, '#f97316', 0.28);
          this._spawnRing(z.x, z.y, z.radius * 0.55, '#fde047', 0.18);
          this.earthSpikes.push({
            x: z.x,
            y: z.y,
            scale: 1.0,
            life: 0.38,
            maxLife: 0.38,
            spriteKey: 'primal_fang_crest',
            floatCrest: true,
            glowColor: 'rgba(249, 115, 22, 0.48)',
          });
          this._spawnParticles(z.x, z.y, '#f43f5e', 14);
          z.singleTrigger = false;
          z.snappedTimer = 0.65;
          z.duration = 0.65;
          z.tickTimer = 99;
          continue;
        }
      }

      if (z.duration <= 0) {
        if (z.detonateAtEnd) {
          this._triggerExplosion(z.x, z.y, z.radius, z.dmg, z.kb, z.color, 7, {
            hexOrChillBonus: z.hexOrChillBonus || 0,
            spreadHex: z.spreadHex || 0,
          });
        }
        this.groundZones.splice(i, 1);
      }
    }
  }

  _updateGroundDrops(dt) {
    for (const d of this.groundDrops) {
      if (d.z > 0 || d.vz > 0) {
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        d.z += d.vz * dt;
        d.vz -= 18 * dt;
        if (d.z <= 0) {
          d.z = 0;
          d.vz = 0;
          d.vx = 0;
          d.vy = 0;
        }
        const safe = this._resolveObstacles(d.x, d.y, 0.22);
        d.x = safe.x;
        d.y = safe.y;
      }
    }

    if (this.pendingPickupDrop) {
      const target = this.pendingPickupDrop;
      if (!this.groundDrops.includes(target)) {
        this.pendingPickupDrop = null;
        return;
      }
      const dx = target.x - this.player.x;
      const dy = target.y - this.player.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= 1.35) {
        this._pickupDrop(target);
        this.pendingPickupDrop = null;
      } else {
        const eff = this._getEffectivePlayerStats();
        const safe = this._resolveObstacles(
          this.player.x + (dx / dist) * eff.speed * dt,
          this.player.y + (dy / dist) * eff.speed * dt,
          0.38
        );
        this.player.x = safe.x;
        this.player.y = safe.y;
        applyHeroFacing(this.player, dx / dist, dy / dist);
        this.player.walkPhase += dt * 13;
      }
    }
  }

  _pickupDrop(drop) {
    const idx = this.groundDrops.indexOf(drop);
    if (idx === -1) return;
    this.groundDrops.splice(idx, 1);
    if (this.hoveredDrop === drop) {
      this.hoveredDrop = null;
      this.callbacks.onHoverDrop?.(null);
    }
    mergeOrAddBagItem(this.bag, drop.item);
    const rar = RARITIES[drop.item.rarity] || RARITIES.common;
    this._spawnParticles(drop.x, drop.y, rar.color, 8);
    const qtyText = drop.item.stackable && drop.item.count > 1 ? ` x${drop.item.count}` : '';
    this._addFloatText(drop.x, drop.y - 0.5, `+ ${drop.item.name}${qtyText}`, rar.color);
    this._requestHudUpdate();
  }

  _updateCorpses(dt) {
    for (let i = this.corpses.length - 1; i >= 0; i--) {
      this.corpses[i].life -= dt;
      if (this.corpses[i].life <= 0) {
        this.corpses.splice(i, 1);
      }
    }
  }

  _dealDamageToEnemy(e, rawDmg, critChance, procs, kbX, kbY, kbForce, isPlayer) {
    // Hunter's Mark (+25%) and Witch Hex (+18%) damage amplification (companions apply theirs in companions.js)
    let ampRawDmg = rawDmg;
    if (isPlayer && (this.skillTreeBonuses?.allDmgPct || 0) > 0) {
      ampRawDmg = Math.round(ampRawDmg * (1 + this.skillTreeBonuses.allDmgPct));
    }
    if (isPlayer && (e.markedTimer || 0) > 0) ampRawDmg = Math.round(ampRawDmg * 1.25);
    if (isPlayer && (e.hexedTimer || 0) > 0) ampRawDmg = Math.round(ampRawDmg * 1.18);
    const effPlayer = isPlayer ? this._getEffectivePlayerStats() : null;
    const ringIdx = this.currentZone?.ringIndex ?? this.currentZone?.mapIndex ?? 1;
    const { dmg, isCrit } = computeDamage({
      rawDmg: ampRawDmg,
      critChance,
      critDmg: isPlayer ? (effPlayer?.critDmg || this.player?.critDmg || 1.7) : 1.7,
      targetDef: e.def,
      attackerLevel: isPlayer ? (this.player?.level || 1) : Math.max(1, (ringIdx - 1) * 3 + 1),
      defDownActive: (e.shredTimer || 0) > 0 || (e.defDownTimer || 0) > 0,
      isCritRoll: Math.random(),
    });
    e.hp -= dmg;
    e.hitFlash = 0.11;

    if (isPlayer && dmg > 0 && (this.skillTreeBonuses?.lifeOnHitAdd || 0) > 0 && this.player && this.player.hp > 0 && this.player.hp < this.player.maxHp) {
      const loh = Math.round(this.skillTreeBonuses.lifeOnHitAdd);
      if (loh > 0) {
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + loh);
      }
    }

    if (kbForce > 0) {
      const hasHeavyKb = procs.some((pr) => pr.type === 'knockback');
      const f = hasHeavyKb ? kbForce * 1.45 : kbForce;
      e.vx += kbX * f;
      e.vy += kbY * f;
    }

    this._addFloatText(
      e.x + (Math.random() - 0.5) * 0.3,
      e.y - 0.6,
      isCrit ? `${dmg}!` : String(dmg),
      isCrit ? '#f5c542' : '#ffffff'
    );
    this._spawnParticles(e.x, e.y, isCrit ? '#f5c542' : '#e2e8f0', isCrit ? 7 : 4);

    if (isPlayer && (isCrit || kbForce >= 6.5)) {
      this.hitStopTimer = Math.max(this.hitStopTimer, 0.036);
    }
    if (isPlayer && this.player.resourceState) {
      applyHitResourceGain(this.player.resourceState, 0.52, effPlayer?.rageGainMult || this.player.rageGainMult || 1.0);
      // Ranger Hunting Pace: crits refund +6 Focus
      if (isCrit && this.player.activeBuffs.pace > 0 && this.classId === 'ranger') {
        const gained = applySkillResource(this.player.resourceState, { focusGain: 6 }).gained;
        if (gained > 0) {
          this._addFloatText(this.player.x, this.player.y - 1.0, `+${Math.round(gained)} FOC`, '#4ade80');
        }
      }
      // Cleric Consecrated Ground & Paladin Judgment Seal: hits on enemies inside sacred ground refund Mana (throttled)
      if ((this.classId === 'cleric' || this.classId === 'paladin') && (this.player.consecrateManaCd || 0) <= 0) {
        const zone = this.groundZones.find(
          (z) => z.manaOnHitInside > 0 && Math.hypot(e.x - z.x, e.y - z.y) <= z.radius + getEnemyHitRadius(e) * 0.78
        );
        if (zone) {
          const gained = applySkillResource(this.player.resourceState, { manaGain: zone.manaOnHitInside }).gained;
          this.player.consecrateManaCd = 0.4;
          if (gained > 0) {
            this._addFloatText(this.player.x, this.player.y - 1.05, `+${Math.round(gained)} MP`, '#fde047');
          }
        }
      }
      this._syncPlayerResourceFields();
    }

    for (const pr of procs) {
      if (Math.random() > (pr.chance || 0.4)) continue;
      if (pr.type === 'burn') {
        applyStatus(e, 'burn', pr.duration ?? 3.0);
        this._addFloatText(e.x, e.y - 0.95, 'BURN', '#ff7b29');
      } else if (pr.type === 'poison') {
        applyStatus(e, 'poison', pr.duration ?? 3.5);
        this._addFloatText(e.x, e.y - 0.95, 'POISON', '#4ade80');
      } else if (pr.type === 'chill') {
        applyStatus(e, 'chill', pr.duration ?? 2.8);
        this._addFloatText(e.x, e.y - 0.95, pr.label || 'CHILL', '#6ce3ff');
      } else if (pr.type === 'bleed') {
        const wasBleeding = (e.bleedTimer || 0) > 0;
        applyStatus(e, 'bleed', pr.duration ?? 4.0);
        this._spawnParticles(e.x, e.y, '#e11d48', 4);
        if (!wasBleeding) {
          this._addFloatText(e.x, e.y - 0.95, pr.label || 'BLEED', '#f43f5e');
        }
      } else if (pr.type === 'shred' || pr.type === 'defDown') {
        applyStatus(e, 'shred', pr.duration ?? 4.5);
        this._addFloatText(e.x, e.y - 0.95, pr.label || 'SHRED', '#f59e0b');
      } else if (pr.type === 'marked' || pr.type === 'huntersMark') {
        const wasMarked = (e.markedTimer || 0) > 0;
        applyStatus(e, 'marked', pr.duration ?? 5.5);
        if (!wasMarked) {
          this._addFloatText(e.x, e.y - 1.05, pr.label || 'MARKED', '#fde047');
        }
      } else if (pr.type === 'hex' || pr.type === 'hexed') {
        const wasHexed = (e.hexedTimer || 0) > 0;
        applyStatus(e, 'hex', pr.duration ?? 5.5);
        if (!wasHexed) {
          this._addFloatText(e.x, e.y - 1.05, pr.label || 'HEXED', '#e879f9');
        }
      } else if (pr.type === 'lifesteal' && isPlayer) {
        const heal = Math.max(1, Math.round(dmg * 0.15));
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + heal);
      }
    }

    // Warrior Bloodlust: hitting bleeding enemies restores 4% max HP (throttled per 0.35s)
    if (
      isPlayer &&
      this.player.activeBuffs.bloodlust > 0 &&
      (e.bleedTimer || 0) > 0 &&
      (this.player.bloodlustHealCd || 0) <= 0
    ) {
      this.player.bloodlustHealCd = 0.35;
      const heal = Math.max(2, Math.round(this.player.maxHp * 0.04));
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + heal);
      this._addFloatText(this.player.x, this.player.y - 0.9, `+${heal} HP`, '#fb7185');
      this.tethers.push({
        x1: e.x,
        y1: e.y,
        x2: this.player.x,
        y2: this.player.y,
        color: '#f43f5e',
        style: 'blood_chain',
        life: 0.22,
        maxLife: 0.22,
      });
      this._spawnParticles(this.player.x, this.player.y, '#fb7185', 5);
    }

    if (isPlayer) {
      const mHooks = this._cachedMythicHooks || collectEquipmentMythicHooks(this.equipment);
      if (e.hp > 0 && !e.isBoss && mHooks.executeBelowPct > 0 && (e.hp / Math.max(1, e.maxHp)) <= mHooks.executeBelowPct) {
        e.hp = 0;
        this._addFloatText(e.x, e.y - 1.25, 'CULLED!', '#ff5e3a');
      }
      if (isCrit && mHooks.onCritArcs.length > 0) {
        for (const arc of mHooks.onCritArcs) {
          if (Math.random() < arc.chance) {
            const next = this._findNearestEnemy(e.x, e.y, arc.radius, new Set([e.id]));
            if (next && next.hp > 0) {
              const arcDmg = Math.max(4, Math.round(dmg * arc.mult));
              this._dealDamageToEnemy(next, arcDmg, 0, [], 0, 0, 0, false);
              this.lightnings.push({ x1: e.x, y1: e.y, x2: next.x, y2: next.y, life: 0.16 });
            }
          }
        }
      }

      // Unique & Mythic Weapon Traits: On-Hit, On-Crit, and Every-Nth-Hit
      const wEffStats = effPlayer || this._getEffectivePlayerStats();
      if (mHooks.onHitEffects && mHooks.onHitEffects.length > 0) {
        for (const eff of mHooks.onHitEffects) {
          this._triggerWeaponTraitEffect(eff, e, wEffStats, 'onHit');
        }
      }
      if (isCrit && mHooks.onCritEffects && mHooks.onCritEffects.length > 0) {
        for (const eff of mHooks.onCritEffects) {
          this._triggerWeaponTraitEffect(eff, e, wEffStats, 'onCrit');
        }
      }
      if (mHooks.everyNthHitEffects && mHooks.everyNthHitEffects.length > 0) {
        if (!this._weaponHitCounters) this._weaponHitCounters = {};
        for (const eff of mHooks.everyNthHitEffects) {
          const cid = eff.effectId || eff.id || eff.kind || 'nth';
          const nextCount = (this._weaponHitCounters[cid] || 0) + 1;
          this._weaponHitCounters[cid] = nextCount;
          if (eff.n > 0 && nextCount % eff.n === 0) {
            this._triggerWeaponTraitEffect(eff, e, wEffStats, 'everyNth');
          }
        }
      }
    }

    if (e.hp <= 0) {
      const idx = this.enemies.indexOf(e);
      if (idx !== -1) this._killEnemy(idx);
    }
    return { dmg, isCrit };
  }

  _resolveWeaponTraitPower(effStats, scaleStat = 'atk') {
    const atk = effStats?.atk || this.player?.atk || 10;
    const intel = effStats?.int || this.player?.int || 10;
    if (scaleStat === 'int') return Math.max(8, intel);
    if (scaleStat === 'hybrid') return Math.max(8, Math.round((atk + intel) * 0.65));
    return Math.max(8, atk);
  }

  _triggerWeaponTraitEffect(eff, target, effStats, triggerKind) {
    if (!eff || !target || !this.player) return;
    const p = this.player;
    const kind = eff.kind;
    const color = eff.color || '#ff9f2e';
    const power = this._resolveWeaponTraitPower(effStats, eff.scaleStat);
    const baseDmg = Math.max(4, Math.round(power * (eff.powerMult || 1.0)));

    // Always-applied secondary statuses before chance gate
    if (eff.alwaysChill && target.hp > 0) {
      applyStatus(target, 'chill', eff.slowDur || 2.8);
    }
    if (eff.alwaysBurn && target.hp > 0) {
      applyStatus(target, 'burn', 3.0);
    }

    if (kind === 'chill') {
      if (target.hp > 0 && Math.random() < (eff.chance ?? 1.0)) {
        applyStatus(target, 'chill', eff.slowDur || 2.5);
      }
      return;
    }
    if (kind === 'always_bleed') {
      if (target.hp > 0 && Math.random() < (eff.chance ?? 1.0)) {
        applyStatus(target, 'bleed', 4.0);
      }
      return;
    }

    if (eff.chance != null && eff.chance < 1 && Math.random() >= eff.chance) {
      return;
    }

    if (eff.shake) {
      this.cam.shake = Math.max(this.cam.shake, eff.shake * 22);
    }

    if (kind === 'fish_splash') {
      const r = eff.radius || 2.6;
      this._spawnRing(target.x, target.y, r, color, 0.34);
      this._spawnParticles(target.x, target.y, '#7dd3fc', 12);
      if (eff.callout) this._addFloatText(target.x, target.y - 1.15, eff.callout, color);
      for (let i = this.enemies.length - 1; i >= 0; i--) {
        const foe = this.enemies[i];
        if (!foe || foe.hp <= 0) continue;
        const maxR = r + getEnemyHitRadius(foe);
        if (Math.hypot(foe.x - target.x, foe.y - target.y) <= maxR) {
          applyStatus(foe, 'chill', eff.slowDur || 3.0);
          this._dealDamageToEnemy(foe, baseDmg, 0, [], 0, 0, 1.4, false);
        }
      }
      return;
    }

    if (kind === 'pan_bong') {
      if (target.hp > 0) {
        applyStatus(target, 'stun', eff.stunDur || 1.0);
      }
      if (eff.healPct > 0) {
        const heal = Math.max(2, Math.round(p.maxHp * eff.healPct));
        p.hp = Math.min(p.maxHp, p.hp + heal);
        this._addFloatText(p.x, p.y - 0.95, `+${heal} HP`, '#4ade80');
      }
      this._spawnRing(target.x, target.y, 1.5, color, 0.28);
      this._spawnParticles(target.x, target.y, '#fde047', 10);
      if (eff.callout) this._addFloatText(target.x, target.y - 1.2, eff.callout, color);
      return;
    }

    if (kind === 'pebble_bounce' || kind === 'quack_chain') {
      const bounces = eff.bounces || 2;
      const radius = eff.radius || 4.6;
      const visited = new Set([target.id]);
      let fromX = target.x;
      let fromY = target.y;
      let hitAny = false;
      for (let b = 0; b < bounces; b++) {
        const next = this._findNearestEnemy(fromX, fromY, radius, visited);
        if (!next || next.hp <= 0) break;
        visited.add(next.id);
        hitAny = true;
        if (kind === 'quack_chain') {
          this.lightnings.push({ x1: fromX, y1: fromY, x2: next.x, y2: next.y, life: 0.20, color });
        } else {
          this.tethers.push({ x1: fromX, y1: fromY, x2: next.x, y2: next.y, color, style: 'bolt', life: 0.18, maxLife: 0.18 });
        }
        if (eff.stunDur > 0) applyStatus(next, 'stun', eff.stunDur);
        this._dealDamageToEnemy(next, baseDmg, 0, [], 0, 0, 1.2, false);
        this._spawnParticles(next.x, next.y, color, 6);
        fromX = next.x;
        fromY = next.y;
      }
      if (!hitAny && target.hp > 0) {
        if (eff.stunDur > 0) applyStatus(target, 'stun', eff.stunDur);
        this._dealDamageToEnemy(target, Math.round(baseDmg * 0.75), 0, [], 0, 0, 1.0, false);
      }
      if (eff.callout) this._addFloatText(target.x, target.y - 1.15, eff.callout, color);
      return;
    }

    if (kind === 'shadow_echo') {
      if (target.hp <= 0) return;
      const ang = Math.atan2(target.y - p.y, target.x - p.x);
      this.slashes.push({
        x: target.x,
        y: target.y,
        angle: ang + 0.35,
        span: 2.2,
        radius: 1.85,
        slashStyle: 'shadow_cross',
        flip: true,
        color,
        colorEnd: '#f5d0fe',
        life: 0.24,
        maxLife: 0.24,
      });
      this._spawnRing(target.x, target.y, 1.25, color, 0.22);
      if (eff.status) applyStatus(target, eff.status, 4.0);
      this._dealDamageToEnemy(target, baseDmg, 1.0, [], 0, 0, 1.0, false);
      if (eff.callout) this._addFloatText(target.x, target.y - 1.2, eff.callout, color);
      return;
    }

    if (kind === 'home_run') {
      const dx = target.x - p.x;
      const dy = target.y - p.y;
      const dist = Math.hypot(dx, dy) || 1;
      const nx = dx / dist;
      const ny = dy / dist;
      const kb = eff.knockback || 5.2;
      if (target.hp > 0) {
        target.vx += nx * kb * 2.1;
        target.vy += ny * kb * 2.1;
        applyStatus(target, 'stun', 0.45);
      }
      const sr = eff.splashRadius || 2.4;
      this._spawnRing(target.x, target.y, sr, color, 0.36);
      this._spawnParticles(target.x, target.y, '#fde047', 14);
      if (eff.callout) this._addFloatText(target.x, target.y - 1.35, eff.callout, color);
      for (let i = this.enemies.length - 1; i >= 0; i--) {
        const foe = this.enemies[i];
        if (!foe || foe.hp <= 0 || foe.id === target.id) continue;
        const maxR = sr + getEnemyHitRadius(foe);
        if (Math.hypot(foe.x - target.x, foe.y - target.y) <= maxR) {
          this._dealDamageToEnemy(foe, baseDmg, 0, [], nx, ny, 3.8, false);
        }
      }
      return;
    }

    if (kind === 'starfall') {
      const r = eff.radius || 2.8;
      this.tethers.push({ x1: target.x - 1.2, y1: target.y - 5.5, x2: target.x, y2: target.y, color, style: 'beam', life: 0.28, maxLife: 0.28 });
      this._spawnRing(target.x, target.y, r, color, 0.38);
      this._spawnRing(target.x, target.y, r * 0.52, '#ffffff', 0.22);
      this._spawnParticles(target.x, target.y, '#fde047', 14);
      if (eff.paceDur > 0) {
        p.activeBuffs.pace = Math.max(p.activeBuffs.pace || 0, eff.paceDur);
      }
      if (eff.callout) this._addFloatText(target.x, target.y - 1.3, eff.callout, color);
      for (let i = this.enemies.length - 1; i >= 0; i--) {
        const foe = this.enemies[i];
        if (!foe || foe.hp <= 0) continue;
        const maxR = r + getEnemyHitRadius(foe);
        if (Math.hypot(foe.x - target.x, foe.y - target.y) <= maxR) {
          this._dealDamageToEnemy(foe, baseDmg, 0, [], 0, 0, 1.8, false);
        }
      }
      return;
    }

    if (kind === 'holy_pulse') {
      const r = eff.radius || 3.6;
      const cx = triggerKind === 'onKill' ? target.x : target.x;
      const cy = triggerKind === 'onKill' ? target.y : target.y;
      this._spawnRing(cx, cy, r, color, 0.40);
      this._spawnRing(cx, cy, r * 0.58, '#ffffff', 0.24);
      this._spawnParticles(cx, cy, color, 12);
      if (eff.healPct > 0) {
        const heal = Math.max(2, Math.round(p.maxHp * eff.healPct));
        p.hp = Math.min(p.maxHp, p.hp + heal);
        this._addFloatText(p.x, p.y - 0.95, `+${heal} HP`, '#fde047');
      }
      if (eff.callout) this._addFloatText(cx, cy - 1.25, eff.callout, color);
      for (let i = this.enemies.length - 1; i >= 0; i--) {
        const foe = this.enemies[i];
        if (!foe || foe.hp <= 0) continue;
        const maxR = r + getEnemyHitRadius(foe);
        if (Math.hypot(foe.x - cx, foe.y - cy) <= maxR) {
          this._dealDamageToEnemy(foe, baseDmg, 0, [], 0, 0, 1.5, false);
        }
      }
      return;
    }

    if (kind === 'snip_cull') {
      if (target.hp <= 0) return;
      const ang = Math.atan2(target.y - p.y, target.x - p.x);
      this.slashes.push({
        x: target.x,
        y: target.y,
        angle: ang,
        span: 1.9,
        radius: 1.75,
        slashStyle: 'shadow_cross',
        flip: false,
        color,
        colorEnd: '#ffffff',
        life: 0.22,
        maxLife: 0.22,
      });
      if (!target.isBoss && (target.hp / Math.max(1, target.maxHp)) <= (eff.cullPct || 0.20)) {
        target.hp = 0;
        this._spawnParticles(target.x, target.y, color, 14);
        this._addFloatText(target.x, target.y - 1.3, eff.callout || 'SNIP!', color);
      } else {
        applyStatus(target, 'bleed', 4.5);
        this._dealDamageToEnemy(target, baseDmg, 0, [], 0, 0, 0.8, false);
        if (eff.callout) this._addFloatText(target.x, target.y - 1.2, eff.callout, color);
      }
      return;
    }

    if (kind === 'solar_pillar' || kind === 'chair_slam' || kind === 'lava_fissure') {
      const r = eff.radius || 3.0;
      if (kind === 'solar_pillar') {
        this.tethers.push({ x1: target.x, y1: target.y - 6.0, x2: target.x, y2: target.y, color, style: 'beam', life: 0.32, maxLife: 0.32 });
      }
      this._spawnRing(target.x, target.y, r, color, 0.42);
      this._spawnRing(target.x, target.y, r * 0.52, '#ffffff', 0.22);
      this._spawnParticles(target.x, target.y, color, 16);
      if (eff.callout) this._addFloatText(target.x, target.y - 1.35, eff.callout, color);
      for (let i = this.enemies.length - 1; i >= 0; i--) {
        const foe = this.enemies[i];
        if (!foe || foe.hp <= 0) continue;
        const maxR = r + getEnemyHitRadius(foe);
        if (Math.hypot(foe.x - target.x, foe.y - target.y) <= maxR) {
          if (eff.stunDur > 0) applyStatus(foe, 'stun', eff.stunDur);
          if (eff.status) applyStatus(foe, eff.status, 3.5);
          this._dealDamageToEnemy(foe, baseDmg, 0, [], 0, 0, 2.6, false);
        }
      }
      return;
    }

    if (kind === 'pierce_wave') {
      const len = eff.length || 5.0;
      const halfW = (eff.width || 1.4) * 0.5;
      const dx = target.x - p.x;
      const dy = target.y - p.y;
      const dist = Math.hypot(dx, dy) || 1;
      const nx = dx / dist;
      const ny = dy / dist;
      const ex = p.x + nx * len;
      const ey = p.y + ny * len;
      this.tethers.push({ x1: p.x, y1: p.y, x2: ex, y2: ey, color, style: 'beam', life: 0.26, maxLife: 0.26 });
      this.slashes.push({
        x: p.x + nx * 1.4,
        y: p.y + ny * 1.4,
        angle: Math.atan2(ny, nx),
        span: 1.5,
        radius: 2.3,
        slashStyle: 'crescent',
        flip: false,
        color,
        colorEnd: '#ffffff',
        life: 0.24,
        maxLife: 0.24,
      });
      if (eff.barrierPct > 0) {
        const gain = Math.max(4, Math.round(p.maxHp * eff.barrierPct));
        p.shield = Math.min(p.maxHp, (p.shield || 0) + gain);
        this._addFloatText(p.x, p.y - 1.0, `+${gain} BARRIER`, color);
      }
      if (eff.callout) this._addFloatText(target.x, target.y - 1.25, eff.callout, color);
      for (let i = this.enemies.length - 1; i >= 0; i--) {
        const foe = this.enemies[i];
        if (!foe || foe.hp <= 0) continue;
        const fx = foe.x - p.x;
        const fy = foe.y - p.y;
        const proj = fx * nx + fy * ny;
        if (proj < -0.4 || proj > len + getEnemyHitRadius(foe)) continue;
        const perp = Math.abs(fx * -ny + fy * nx);
        if (perp <= halfW + getEnemyHitRadius(foe)) {
          if (eff.status) applyStatus(foe, eff.status, 4.0);
          this._dealDamageToEnemy(foe, baseDmg, 0, [], nx, ny, 2.0, false);
        }
      }
      return;
    }

    if (kind === 'bolt_barrage') {
      const bolts = eff.bolts || 3;
      const radius = eff.radius || 5.8;
      const inRange = this.enemies.filter((foe) => foe && foe.hp > 0 && Math.hypot(foe.x - p.x, foe.y - p.y) <= radius);
      if (inRange.length === 0 && target.hp > 0) inRange.push(target);
      if (eff.muzzleFlash) {
        this._spawnParticles(p.x, p.y - 0.15, '#fef08a', 10);
        this._spawnRing(p.x, p.y, 1.05, color, 0.18);
      }
      for (let b = 0; b < bolts; b++) {
        const foe = inRange[b % inRange.length];
        if (!foe || foe.hp <= 0) continue;
        const jx = (Math.random() - 0.5) * 0.25;
        const jy = (Math.random() - 0.5) * 0.25;
        this.tethers.push({ x1: p.x, y1: p.y, x2: foe.x + jx, y2: foe.y + jy, color, style: 'bolt', life: 0.16, maxLife: 0.16 });
        if (eff.status) applyStatus(foe, eff.status, 4.0);
        this._dealDamageToEnemy(foe, baseDmg, 0, [], 0, 0, 1.1, false);
        this._spawnParticles(foe.x, foe.y, color, 3);
      }
      if (eff.callout) this._addFloatText(p.x, p.y - 1.15, eff.callout, color);
      return;
    }

    if (kind === 'frost_nova') {
      const r = eff.radius || 3.2;
      this._spawnRing(target.x, target.y, r, color, 0.38);
      this._spawnParticles(target.x, target.y, '#bae6fd', 14);
      if (eff.restoreResPct > 0 && p.resourceState) {
        const maxR = p.resourceState.max || 100;
        const gain = Math.round(maxR * eff.restoreResPct);
        p.resourceState.current = Math.min(maxR, (p.resourceState.current || 0) + gain);
        this._syncPlayerResourceFields();
      }
      if (eff.callout) this._addFloatText(target.x, target.y - 1.15, eff.callout, color);
      for (let i = this.enemies.length - 1; i >= 0; i--) {
        const foe = this.enemies[i];
        if (!foe || foe.hp <= 0) continue;
        const maxR = r + getEnemyHitRadius(foe);
        if (Math.hypot(foe.x - target.x, foe.y - target.y) <= maxR) {
          applyStatus(foe, 'chill', 2.6);
          this._dealDamageToEnemy(foe, baseDmg, 0, [], 0, 0, 1.6, false);
        }
      }
      return;
    }

    if (kind === 'gore_burst') {
      if ((target.bleedTimer || 0) <= 0) return;
      const r = eff.radius || 2.6;
      this._spawnRing(target.x, target.y, r, color, 0.36);
      this._spawnParticles(target.x, target.y, '#f43f5e', 14);
      if (eff.bloodlustDur > 0) {
        p.activeBuffs.bloodlust = Math.max(p.activeBuffs.bloodlust || 0, eff.bloodlustDur);
      }
      if (eff.callout) this._addFloatText(target.x, target.y - 1.15, eff.callout, color);
      for (let i = this.enemies.length - 1; i >= 0; i--) {
        const foe = this.enemies[i];
        if (!foe || foe.hp <= 0) continue;
        const maxR = r + getEnemyHitRadius(foe);
        if (Math.hypot(foe.x - target.x, foe.y - target.y) <= maxR) {
          applyStatus(foe, 'bleed', 3.5);
          this._dealDamageToEnemy(foe, baseDmg, 0, [], 0, 0, 1.5, false);
        }
      }
      return;
    }

    if (kind === 'arcane_sweep') {
      const r = eff.radius || 2.8;
      this._spawnRing(target.x, target.y, r, color, 0.36);
      this._spawnParticles(target.x, target.y, '#d8b4fe', 12);
      if (eff.callout) this._addFloatText(target.x, target.y - 1.15, eff.callout, color);
      for (let i = this.enemies.length - 1; i >= 0; i--) {
        const foe = this.enemies[i];
        if (!foe || foe.hp <= 0) continue;
        const fx = foe.x - target.x;
        const fy = foe.y - target.y;
        const d = Math.hypot(fx, fy) || 1;
        const maxR = r + getEnemyHitRadius(foe);
        if (d <= maxR) {
          this._dealDamageToEnemy(foe, baseDmg, 0, [], fx / d, fy / d, eff.knockback || 2.6, false);
        }
      }
    }
  }

  _createSecretPigEntity(species, x, y, scaleCtx = 1) {
    const isBelted = species === 'belted';
    const isSprout = species === 'sprout';
    const isTeacup = species === 'teacup';
    const safe = this._resolveObstacles(x, y, isBelted ? 0.56 : 0.44);
    const hpScale = typeof scaleCtx === 'object' ? (scaleCtx.hpScale || 1) : scaleCtx;
    const atkScale = typeof scaleCtx === 'object' ? (scaleCtx.atkScale || 1) : Math.max(1, scaleCtx * 0.72);
    const defScale = typeof scaleCtx === 'object' ? (scaleCtx.defScale || 1) : Math.max(1, scaleCtx * 0.5);
    // Keep per-phase HP slightly under 1x normal mob so 4 full phases (5.45x total) feel tough but fair on every map
    const baseMaxHp = Math.round((isBelted ? 95 : isSprout ? 44 : isTeacup ? 38 : 60) * hpScale);
    const baseAtk = Math.round((isBelted ? 15 : isSprout ? 9 : isTeacup ? 8 : 11) * atkScale);
    const baseDef = Math.round((isBelted ? 5 : 3) * defScale);
    const baseSpeed = isBelted ? 1.85 : isTeacup ? 2.55 : isSprout ? 2.2 : 2.1;
    const pretty = species.charAt(0).toUpperCase() + species.slice(1);
    return {
      id: `pig_${species}_${Math.random().toString(36).slice(2, 9)}`,
      name: isBelted ? 'Belted Boar Lead' : `${pretty} Pig`,
      archetype: `pig_${species}`,
      spriteKey: `pig_${species}`,
      variant: 'base',
      tags: isBelted ? 'pig leader melee heavy' : 'pig pack melee',
      isSecretPig: true,
      pigSpecies: species,
      pigPhase: 0,
      pigPentagramAura: false,
      pigAuraRadius: 0,
      pigAuraBuffTimer: 0,
      isBoss: false,
      modifiers: [],
      modifierLabels: [],
      auraBuffs: { atkMult: 1, maxHpMult: 1, regenPct: 0 },
      x: safe.x,
      y: safe.y,
      vx: 0,
      vy: 0,
      flip: false,
      hp: baseMaxHp,
      maxHp: baseMaxHp,
      baseMaxHp,
      atk: baseAtk,
      baseAtk,
      def: baseDef,
      baseDef,
      speed: baseSpeed,
      baseSpeed,
      crit: isBelted ? 0.14 : 0.08,
      scale: isBelted ? 1.18 : isSprout ? 0.94 : isTeacup ? 0.85 : 1.0,
      xpValue: isBelted ? 80 : 38,
      behavior: 'melee',
      procs: [],
      auras: [],
      attackCd: 0.4 + Math.random() * 0.4,
      hitFlash: 0,
      lungeTimer: 0,
      lungeX: 0,
      lungeY: 0,
      walkPhase: Math.random() * 6,
      auraTick: 0,
      burnTimer: 0,
      poisonTimer: 0,
      chillTimer: 0,
      bleedTimer: 0,
      rootTimer: 0,
      stunTimer: 0,
      shredTimer: 0,
      weakenTimer: 0,
      dotTick: 0,
    };
  }

  _spawnSecretPigPasture(denZone) {
    const ring = Math.max(1, Number(denZone?.ringIndex ?? denZone?.mapIndex ?? 1));
    const budget = Math.max(1, Number(denZone?.powerBudget ?? denZone?.tierMultiplier ?? 1));
    const scaleCtx = {
      hpScale: budget * Math.pow(1.28, ring - 1),
      atkScale: Math.pow(budget, 0.95) * Math.pow(1.18, ring - 1),
      defScale: 1 + (budget - 1) * 0.65,
    };
    const hw = denZone?.halfW || 72;
    const hh = denZone?.halfH || 72;
    const entryX = denZone?.defaultSpawn?.x ?? 0;
    const entryY = denZone?.defaultSpawn?.y ?? (hh - 4.5);

    // Distribute 50 distinct swine herds across an 8x7 jittered grid, keeping the south entry safe
    const margin = 7.5;
    const usableW = Math.max(20, (hw - margin) * 2);
    const usableH = Math.max(20, (hh - margin) * 2);
    const cols = 8;
    const rows = 7;
    const cellW = usableW / cols;
    const cellH = usableH / rows;
    const candidates = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const cx = -(hw - margin) + (c + 0.5) * cellW;
        const cy = -(hh - margin) + (r + 0.5) * cellH;
        if (Math.hypot(cx - entryX, cy - entryY) < 10.5) continue;
        candidates.push({ cx, cy });
      }
    }
    for (let i = candidates.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = candidates[i];
      candidates[i] = candidates[j];
      candidates[j] = tmp;
    }

    const herdCount = Math.min(50, candidates.length);
    const companionPool = ['spotted', 'spotted', 'sprout', 'teacup'];
    for (let h = 0; h < herdCount; h++) {
      const cell = candidates[h];
      let hx = cell.cx + (Math.random() - 0.5) * cellW * 0.55;
      let hy = cell.cy + (Math.random() - 0.5) * cellH * 0.55;
      hx = Math.max(-(hw - 6), Math.min(hw - 6, hx));
      hy = Math.max(-(hh - 6), Math.min(hh - 6, hy));
      if (Math.hypot(hx - entryX, hy - entryY) < 9.5) {
        hx = cell.cx;
        hy = cell.cy;
      }

      // 1 Belted Boar Lead + 2-4 companion pigs per herd (~200 pigs across 50 herds)
      this.enemies.push(this._createSecretPigEntity('belted', hx, hy, scaleCtx));
      const compCount = 2 + Math.floor(Math.random() * 3);
      for (let k = 0; k < compCount; k++) {
        const a = (k / compCount) * Math.PI * 2 + Math.random() * 0.55;
        const rad = 1.4 + Math.random() * 1.9;
        const px = Math.max(-(hw - 4.5), Math.min(hw - 4.5, hx + Math.cos(a) * rad));
        const py = Math.max(-(hh - 4.5), Math.min(hh - 4.5, hy + Math.sin(a) * rad));
        const species = companionPool[Math.floor(Math.random() * companionPool.length)];
        this.enemies.push(this._createSecretPigEntity(species, px, py, scaleCtx));
      }
    }
  }

  _killEnemy(index) {
    const e = this.enemies[index];
    if (e?.isSecretPig && (e.pigPhase || 0) < 3) {
      e.pigPhase = (e.pigPhase || 0) + 1;
      const phaseSuffix = e.pigPhase === 1 ? 'bruised' : e.pigPhase === 2 ? 'corrupt' : 'corrupt2';
      const hpMult = e.pigPhase === 1 ? 1.15 : e.pigPhase === 2 ? 1.45 : 1.85;
      const atkMult = e.pigPhase === 1 ? 1.15 : e.pigPhase === 2 ? 1.4 : 1.75;
      const spdMult = e.pigPhase === 1 ? 1.06 : e.pigPhase === 2 ? 1.16 : 1.26;
      e.spriteKey = `pig_${e.pigSpecies}_${phaseSuffix}`;
      e.variant = e.pigPhase >= 2 ? 'abyss' : 'base';
      e.maxHp = Math.max(1, Math.round((e.baseMaxHp || e.maxHp) * hpMult));
      e.hp = e.maxHp;
      e.atk = Math.max(1, Math.round((e.baseAtk || e.atk) * atkMult));
      e.speed = Number(((e.baseSpeed || e.speed) * spdMult).toFixed(2));
      e.hitFlash = 0.28;
      if (e.pigSpecies === 'belted' && e.pigPhase >= 2) {
        e.pigPentagramAura = true;
        e.pigAuraRadius = e.pigPhase >= 3 ? 7.2 : 6.0;
      }
      const label = e.pigPhase === 1 ? 'BRUISED!' : e.pigPhase === 2 ? 'CORRUPTED!' : 'ABYSSAL SWINE!';
      const col = e.pigPhase === 1 ? '#fb923c' : e.pigPhase === 2 ? '#c084fc' : '#ef4444';
      this._addFloatText(e.x, e.y - 0.85, label, col);
      this._spawnRing(e.x, e.y, e.pigSpecies === 'belted' && e.pigPhase >= 2 ? e.pigAuraRadius : 1.4, col, 0.48);
      for (let i = 0; i < 14; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 1.6 + Math.random() * 3.0;
        this.particles.push({
          x: e.x,
          y: e.y,
          z: 0.25 + Math.random() * 0.4,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          vz: 2.0 + Math.random() * 2.8,
          color: col,
          life: 0.45 + Math.random() * 0.2,
        });
      }
      this._requestHudUpdate();
      return;
    }
    this.enemies.splice(index, 1);
    this.kills++;
    const killMythic = this._cachedMythicHooks || collectEquipmentMythicHooks(this.equipment);
    if (killMythic.onKillCdShave > 0 && this.player?.skillCds) {
      for (let s = 0; s < this.player.skillCds.length; s++) {
        this.player.skillCds[s] = Math.max(0, this.player.skillCds[s] - killMythic.onKillCdShave);
      }
    }
    if (killMythic.onKillNovas.length > 0 && this.player) {
      const effKill = this._getEffectivePlayerStats();
      const effPower = Math.max(effKill.atk || 10, effKill.int || 0);
      for (const nova of killMythic.onKillNovas) {
        const healAmt = Math.max(2, Math.round(this.player.maxHp * nova.healPct));
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + healAmt);
        this._spawnRing(e.x, e.y, nova.radius, '#f43f5e', 0.34);
        const nDmg = Math.max(4, Math.round(effPower * nova.atkMult));
        for (let j = this.enemies.length - 1; j >= 0; j--) {
          const foe = this.enemies[j];
          if (!foe || foe.hp <= 0) continue;
          const fx = foe.x - e.x;
          const fy = foe.y - e.y;
          const maxR = nova.radius + getEnemyHitRadius(foe);
          if (fx * fx + fy * fy <= maxR * maxR) {
            this._dealDamageToEnemy(foe, nDmg, 0, [], 0, 0, 1.5, false);
          }
        }
      }
    }
    if (killMythic.onKillEffects && killMythic.onKillEffects.length > 0 && this.player) {
      const effKillStats = this._getEffectivePlayerStats();
      for (const eff of killMythic.onKillEffects) {
        this._triggerWeaponTraitEffect(eff, e, effKillStats, 'onKill');
      }
    }
    const colors = sampleSpriteColors(e.spriteKey, e.variant, 8);
    for (let i = 0; i < 16; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 1.4 + Math.random() * 3.4;
      this.particles.push({
        x: e.x + (Math.random() - 0.5) * 0.35,
        y: e.y + (Math.random() - 0.5) * 0.35,
        z: 0.15 + Math.random() * 0.45,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        vz: 2.2 + Math.random() * 3.2,
        color: colors[i % colors.length],
        life: 0.42 + Math.random() * 0.25,
      });
    }
    this._addCorpse(e.x, e.y);
    if (e.isSecretPig) {
      const isLead = e.pigSpecies === 'belted';
      const pigDropChance = isLead ? 0.30 : 0.08;
      if (Math.random() < pigDropChance) {
        const roll = Math.random();
        const pigRarity = isLead
          ? roll < 0.34 ? 'rare' : roll < 0.62 ? 'unique' : roll < 0.86 ? 'set' : 'mythic'
          : roll < 0.30 ? 'magic' : roll < 0.64 ? 'rare' : roll < 0.80 ? 'unique' : roll < 0.93 ? 'set' : 'mythic';
        const drop = generateRandomDrop(
          this.player.level,
          this.classId,
          pigRarity,
          this.scannedTemplates,
          this.currentZone?.mapIndex ?? null
        );
        this._spawnLootDrop(drop, e.x, e.y);
      }
    } else if (e.isBoss) {
      const mapIdx = this.currentZone?.mapIndex ?? 1;
      for (let d = 0; d < 2; d++) {
        const roll = Math.random();
        let bossRarity;
        if (d === 0) {
          if (mapIdx <= 2) {
            bossRarity = roll < 0.45 ? 'rare' : roll < 0.80 ? 'unique' : 'set';
          } else if (mapIdx <= 4) {
            bossRarity = roll < 0.45 ? 'unique' : roll < 0.82 ? 'set' : 'mythic';
          } else {
            bossRarity = roll < 0.34 ? 'unique' : roll < 0.68 ? 'set' : 'mythic';
          }
        } else {
          bossRarity = mapIdx <= 2 ? (roll < 0.72 ? 'rare' : 'unique') : (roll < 0.50 ? 'rare' : roll < 0.80 ? 'unique' : 'set');
        }
        const drop = generateRandomDrop(
          this.player.level,
          this.classId,
          bossRarity,
          this.scannedTemplates,
          mapIdx
        );
        const ox = (d === 0 ? -0.55 : 0.55) + (Math.random() - 0.5) * 0.25;
        const oy = (Math.random() - 0.5) * 0.45;
        this._spawnLootDrop(drop, e.x + ox, e.y + oy);
      }
      this._addFloatText(e.x, e.y - 1.05, 'BOSS TREASURE!', '#ff9f2e');
    } else if (e.isPackLeader || e.isElite) {
      const mapIdx = this.currentZone?.mapIndex ?? 1;
      const leaderDropChance = e.isSpecialPackLeader
        ? 1.0
        : mapIdx <= 2
          ? 0.50
          : mapIdx <= 4
            ? 0.65
            : mapIdx <= 6
              ? 0.75
              : 0.85;
      if (Math.random() < leaderDropChance) {
        const dropCount = e.isSpecialPackLeader && mapIdx >= 5 ? 2 : 1;
        for (let d = 0; d < dropCount; d++) {
          const roll = Math.random();
          let leaderRarity;
          if (e.isSpecialPackLeader) {
            if (mapIdx <= 2) {
              leaderRarity = roll < 0.58 ? 'magic' : roll < 0.90 ? 'rare' : 'unique';
            } else if (mapIdx <= 4) {
              leaderRarity = roll < 0.48 ? 'rare' : roll < 0.76 ? 'unique' : 'set';
            } else if (mapIdx <= 6) {
              leaderRarity = roll < 0.36 ? 'rare' : roll < 0.62 ? 'unique' : roll < 0.86 ? 'set' : 'mythic';
            } else {
              leaderRarity = roll < 0.22 ? 'rare' : roll < 0.48 ? 'unique' : roll < 0.76 ? 'set' : 'mythic';
            }
          } else if (mapIdx <= 2) {
            leaderRarity = roll < 0.48 ? 'common' : roll < 0.90 ? 'magic' : roll < 0.98 ? 'rare' : 'unique';
          } else if (mapIdx <= 4) {
            leaderRarity = roll < 0.48 ? 'magic' : roll < 0.84 ? 'rare' : roll < 0.93 ? 'unique' : 'set';
          } else if (mapIdx <= 6) {
            leaderRarity = roll < 0.28 ? 'magic' : roll < 0.70 ? 'rare' : roll < 0.84 ? 'unique' : roll < 0.96 ? 'set' : 'mythic';
          } else {
            leaderRarity = roll < 0.30 ? 'rare' : roll < 0.56 ? 'unique' : roll < 0.82 ? 'set' : 'mythic';
          }
          const drop = generateRandomDrop(
            this.player.level,
            this.classId,
            leaderRarity,
            this.scannedTemplates,
            mapIdx
          );
          const ox = d === 0 ? 0 : (Math.random() - 0.5) * 0.9;
          const oy = d === 0 ? 0 : (Math.random() - 0.5) * 0.9;
          this._spawnLootDrop(drop, e.x + ox, e.y + oy);
        }
        this._addFloatText(
          e.x,
          e.y - 0.95,
          e.isSpecialPackLeader ? 'SPECIAL PACK LOOT!' : 'PACK LEADER LOOT!',
          e.isSpecialPackLeader ? '#ff5e3a' : '#f5c542'
        );
      }
    } else {
      const mapIdx = this.currentZone?.mapIndex ?? 1;
      const normalDropChance = mapIdx <= 2 ? 0.11 : mapIdx <= 4 ? 0.14 : 0.17;
      if (Math.random() < normalDropChance) {
        const drop = generateRandomDrop(
          this.player.level,
          this.classId,
          null,
          this.scannedTemplates,
          mapIdx
        );
        this._spawnLootDrop(drop, e.x, e.y);
      }
    }
    this.xpOrbs.push({ x: e.x, y: e.y, xp: e.xpValue, life: 16 });
    if (e.isBoss && this.progressionState) {
      const unlock = recordBossDefeated(
        this.progressionState,
        this.currentZoneId,
        this.currentZone?.ringIndex ?? this.currentZone?.mapIndex ?? 1
      );
      if (unlock.endlessAdvanced) {
        this.callbacks.onBanner?.(`OUTER RING ${unlock.unlockedRingIndex} UNLOCKED!`);
      } else if (unlock.unlockedZoneId) {
        const nextArc = getWorldArcDef(unlock.unlockedZoneId);
        this.callbacks.onBanner?.(`RING ${unlock.unlockedRingIndex} UNLOCKED: ${nextArc.name.toUpperCase()}!`);
      }
    }
    this._requestHudUpdate();
  }

  _damageAlly(target, rawDmg, kbX, kbY, customTag = null, attacker = null) {
    if (target === this.player) {
      const effStats = this._getEffectivePlayerStats();
      const attackerRing = attacker?.currentRingIndex ?? this.currentZone?.ringIndex ?? this.currentZone?.mapIndex ?? 1;
      const attackerLevel = attacker?.level || Math.max(1, (attackerRing - 1) * 3 + 1);
      const mitTarget = { ...target, dodge: effStats.dodge, dodgeCap: effStats.dodgeCap };
      const treeDr = Math.max(0, Math.min(0.45, this.skillTreeBonuses?.dmgReductionPct || 0));
      const reducedRawDmg = treeDr > 0 ? Math.max(1, Math.round(rawDmg * (1 - treeDr))) : rawDmg;
      const mit = resolvePlayerMitigation(mitTarget, reducedRawDmg, effStats.def, Math.random(), attackerLevel);
      if (mit.blocked) {
        if (mit.tag === 'IMMUNE') {
          this._addFloatText(target.x, target.y - 0.8, 'IMMUNE', '#fde047');
          this._spawnParticles(target.x, target.y, '#fef08a', 4);
        } else if (mit.tag === 'DODGE') {
          this._addFloatText(target.x, target.y - 0.7, 'DODGE', '#94a3b8');
          this._spawnParticles(target.x, target.y, '#64748b', 8);
          this._spawnParticles(target.x, target.y, '#a855f7', 4);
          const dodgePace = (this._cachedMythicHooks || collectEquipmentMythicHooks(this.equipment)).onDodgePace;
          if (dodgePace > 0) {
            target.activeBuffs.pace = Math.max(target.activeBuffs.pace || 0, dodgePace);
            this._addFloatText(target.x, target.y - 1.05, 'ZEPHYR PACE!', '#38bdf8');
          }
        }
        return;
      }
      if (mit.shieldAbsorbed > 0) {
        target.shield = Math.max(0, (target.shield || 0) - mit.shieldAbsorbed);
      }
      const dmg = mit.hpLoss;
      target.hp = Math.max(0, target.hp - dmg);
      target.hitFlash = 0.14;
      target.invulnTimer = 0.35;
      target.vx += kbX * 3.0;
      target.vy += kbY * 3.0;
      this.cam.shake = Math.max(this.cam.shake, 4.5);
      this._addFloatText(target.x, target.y - 0.65, customTag || `-${dmg}`, '#e64855');
      this._applyDurabilityWear('hit');

      if (target.hp > 0) {
        const mythicHooks = this._cachedMythicHooks || collectEquipmentMythicHooks(this.equipment);
        for (const eff of mythicHooks.onDamagedProcs) {
          const proc = eff.onDamagedProc;
          if (!proc) continue;
          if ((this._mythicProcCds[eff.id] || 0) <= this.time && Math.random() < proc.chance) {
            this._mythicProcCds[eff.id] = this.time + proc.cooldown;
            applyStatus(target, proc.status, proc.duration);
            this._addFloatText(target.x, target.y - 1.05, proc.banner, '#ff5e3a');
            this._spawnRing(target.x, target.y, 1.8, '#ff5e3a', 0.45);
          }
        }
        if (attacker) {
          const trait =
            resolveEnemyVariantTrait(attacker) ||
            resolveEnemyVariantTrait(attacker.auraBuffs?.empoweredBy);
          if (trait && Math.random() < trait.chance) {
            const applied = applyStatus(target, trait.status, trait.duration);
            if (applied) {
              this._addFloatText(target.x, target.y - 0.9, trait.label, trait.color);
            } else {
              this._addFloatText(target.x, target.y - 0.9, `IMMUNE (${trait.status.toUpperCase()})`, '#ff5e3a');
            }
          }
        }
      }

      if (target.hp > 0 && attacker) {
        // Warrior Iron Bastion reactive Thorns retaliation + Rage on hit
        if (target.activeBuffs?.ironWard > 0 && attacker.hp > 0) {
          const effStats = this._getEffectivePlayerStats();
          const thornsDmg = Math.max(4, Math.round((effStats.def * 0.45 + effStats.atk * 0.35) * (effStats.setMods?.thornsDmgMult || 1)));
          const tdx = attacker.x - target.x;
          const tdy = attacker.y - target.y;
          const td = Math.hypot(tdx, tdy) || 1;
          this._dealDamageToEnemy(attacker, thornsDmg, 0, [], tdx / td, tdy / td, 1.5, false);
          this._addFloatText(attacker.x, attacker.y - 1.0, `THORNS ${thornsDmg}`, '#93c5fd');
          this._spawnRing(attacker.x, attacker.y, 1.15, '#60a5fa', 0.24);
          this.earthSpikes.push({
            x: attacker.x,
            y: attacker.y,
            scale: 0.96,
            life: 0.34,
            maxLife: 0.34,
            spriteKey: 'thorns_spike_burst',
            floatCrest: true,
            glowColor: 'rgba(147, 197, 253, 0.42)',
          });
          this._spawnParticles(attacker.x, attacker.y, '#93c5fd', 9);
          if (target.resourceState) {
            applySkillResource(
              target.resourceState,
              { rageGain: 6 },
              { rageGainMult: effStats.rageGainMult, rageCostMult: effStats.rageCostMult }
            );
            this._syncPlayerResourceFields();
          }
        }
        // Paladin Bastion of Justice reactive Holy Retribution blast when struck
        if (target.activeBuffs?.bastionRetribution > 0 && attacker.hp > 0) {
          const effStats = this._getEffectivePlayerStats();
          const retDmg = Math.max(6, Math.round(effStats.def * 0.85 + effStats.atk * 0.45));
          this._spawnRing(target.x, target.y, 2.75, '#fde047', 0.34);
          this._spawnRing(target.x, target.y, 1.45, '#ffffff', 0.22);
          this._spawnParticles(target.x, target.y, '#fbbf24', 12);
          this.earthSpikes.push({
            x: attacker.x,
            y: attacker.y,
            scale: 1.0,
            spriteKey: 'retribution_burst_cross',
            floatCrest: true,
            glowColor: 'rgba(253, 224, 71, 0.32)',
            life: 0.42,
            maxLife: 0.42,
          });
          this.tethers.push({
            x1: target.x,
            y1: target.y,
            x2: attacker.x,
            y2: attacker.y,
            color: '#fde047',
            style: 'holy_ricochet',
            life: 0.26,
            maxLife: 0.26,
          });
          for (let j = this.enemies.length - 1; j >= 0; j--) {
            const foe = this.enemies[j];
            if (!foe || foe.hp <= 0) continue;
            const fdx = foe.x - target.x;
            const fdy = foe.y - target.y;
            const fd = Math.hypot(fdx, fdy) || 1;
            if (fd <= 2.7 + getEnemyHitRadius(foe)) {
              this._dealDamageToEnemy(foe, retDmg, effStats.crit * 0.5, [], fdx / fd, fdy / fd, 2.2, false);
              if (foe.hp > 0) applyStatus(foe, 'burn', 3.0);
            }
          }
          this._addFloatText(target.x, target.y - 1.05, 'RETRIBUTION!', '#fde047');
        }
        this._triggerCatRetaliation(attacker);
      }

      if (target.hp <= 0) {
        this.gameOver = true;
        this.callbacks.onGameOver?.(this.wave, target.level, this.kills);
      }
    } else if (target === this.partner && target.reviveTimer <= 0) {
      let dmg = Math.max(1, Math.round(rawDmg - target.def * 0.4));
      if (target.shield > 0) {
        const absorbed = Math.min(target.shield, dmg);
        target.shield -= absorbed;
        dmg -= absorbed;
      }
      target.hp = Math.max(0, target.hp - dmg);
      target.hitFlash = 0.14;
      this._addFloatText(target.x, target.y - 0.65, `-${dmg}`, '#fb923c');
      if (target.hp <= 0) {
        target.reviveTimer = 6.0;
        this._addFloatText(target.x, target.y - 0.9, 'MERC DOWN (6s)', '#fb923c');
      }
    } else if (this.minions.includes(target)) {
      let dmg = Math.max(1, rawDmg);
      if (target.shield > 0) {
        const absorbed = Math.min(target.shield, dmg);
        target.shield -= absorbed;
        dmg -= absorbed;
        if (absorbed > 0) this._spawnParticles(target.x, target.y, '#5eead4', 3);
      }
      target.hp -= dmg;
      target.hitFlash = 0.12;
    }
  }

  _spawnProjectile(proj) {
    this.projectiles.push(proj);
  }

  _updateProjectiles(dt) {
    const p = this.player;
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      const prevX = pr.x;
      const prevY = pr.y;
      const firstTick = !pr._stepped;
      pr._stepped = true;
      const segStartX = firstTick && pr.originX != null ? pr.originX : prevX;
      const segStartY = firstTick && pr.originY != null ? pr.originY : prevY;
      if (!pr.trail) pr.trail = [];
      pr.trail.push({ x: prevX, y: prevY });
      if (pr.trail.length > 6) pr.trail.shift();

      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      pr.life -= dt;

      const trailZ = (pr.zPx ?? 48) / 18;
      if (pr.isSnipe && Math.random() < 0.32) {
        this._spawnRing(pr.x, pr.y, 0.45, '#bbf7d0', 0.14);
      }
      if (pr.trailColor && Math.random() < 0.65) {
        this.particles.push({
          x: pr.x, y: pr.y, z: trailZ, vx: 0, vy: 0, vz: 0.25,
          color: pr.trailColor, life: 0.18,
        });
      }

      const midX = (prevX + pr.x) * 0.5;
      const midY = (prevY + pr.y) * 0.5;
      const hitObsMid = this._findHitObstacle(midX, midY, 0.12, true);
      const hitObsEnd = hitObsMid || this._findHitObstacle(pr.x, pr.y, 0.12, true);
      const obsT = hitObsMid ? 0.5 : (hitObsEnd ? 1.0 : Infinity);
      const projR = getProjectileHitRadius(pr);

      if (pr.owner === 'player') {
        const candidateHits = [];
        for (let j = this.enemies.length - 1; j >= 0; j--) {
          const e = this.enemies[j];
          if (!e || e.hp <= 0) continue;
          if (pr.hitIds && pr.hitIds.has(e.id)) continue;
          const hitR = getEnemyHitRadius(e) + projR;
          const seg = closestPointOnSegment(e.x, e.y, segStartX, segStartY, pr.x, pr.y);
          if (seg.distSq <= hitR * hitR && seg.t <= obsT) {
            candidateHits.push({ e, t: seg.t });
          }
        }

        if (candidateHits.length > 1) {
          candidateHits.sort((a, b) => a.t - b.t);
        }

        let consumed = false;
        let redirected = false;
        const effCritBase = this._getEffectivePlayerStats().crit;
        for (const { e, t } of candidateHits) {
          if (e.hp <= 0) continue;
          if (pr.hitIds) pr.hitIds.add(e.id);
          const len = Math.hypot(pr.vx, pr.vy) || 1;
          const procs = pr.proc ? [pr.proc] : [];
          const hitX = prevX + (pr.x - prevX) * t;
          const hitY = prevY + (pr.y - prevY) * t;
          const wasHexed = (e.hexedTimer || 0) > 0;
          const wasChilled = (e.chillTimer || 0) > 0;
          const wasBurning = (e.burnTimer || 0) > 0;
          const wasPoisoned = (e.poisonTimer || 0) > 0;
          const wasShredded = (e.shredTimer || 0) > 0 || (e.defDownTimer || 0) > 0;
          const wasAlive = e.hp > 0;
          let hitDmg = pr.dmg;
          if (
            pr.snipeBonus > 0 &&
            ((e.markedTimer || 0) > 0 || (e.rootTimer || 0) > 0 || wasChilled)
          ) {
            hitDmg = Math.round(hitDmg * (1 + pr.snipeBonus));
            this._addFloatText(e.x, e.y - 1.15, 'SNIPE!', '#fde047');
            this._spawnRing(e.x, e.y, 1.35, '#fde047', 0.28);
            this._spawnRing(e.x, e.y, 0.72, '#ffffff', 0.18);
            this.earthSpikes.push({
              x: e.x,
              y: e.y,
              scale: 0.96,
              life: 0.34,
              maxLife: 0.34,
              spriteKey: 'hunters_mark_sigil',
              floatCrest: true,
              glowColor: 'rgba(253, 224, 71, 0.50)',
            });
            this._spawnParticles(e.x, e.y, '#fde047', 10);
          }
          if (pr.burnBonus > 0 && wasBurning) {
            hitDmg = Math.round(hitDmg * (1 + pr.burnBonus));
            this._addFloatText(e.x, e.y - 1.15, 'SMITE!', '#fde047');
            this._spawnRing(e.x, e.y, 1.1, '#fef08a', 0.24);
            this.earthSpikes.push({
              x: e.x,
              y: e.y,
              scale: 0.82,
              life: 0.26,
              maxLife: 0.26,
              spriteKey: 'retribution_burst_cross',
              floatCrest: true,
              glowColor: 'rgba(254, 240, 138, 0.45)',
            });
            for (let k = 0; k < 6; k++) {
              const a = (k / 6) * Math.PI * 2;
              this.particles.push({
                x: e.x,
                y: e.y,
                z: 0.45,
                vx: Math.cos(a) * 2.6,
                vy: Math.sin(a) * 2.6,
                vz: 2.2 + Math.random() * 1.4,
                color: k % 2 === 0 ? '#ffffff' : '#fef08a',
                life: 0.24,
              });
            }
          }
          if (pr.poisonBonus > 0 && wasPoisoned) {
            hitDmg = Math.round(hitDmg * (1 + pr.poisonBonus));
            this._addFloatText(e.x, e.y - 1.15, 'VENOM!', '#4ade80');
            this._spawnRing(e.x, e.y, 1.05, '#4ade80', 0.22);
            this.earthSpikes.push({
              x: e.x,
              y: e.y,
              scale: 0.78,
              life: 0.26,
              maxLife: 0.26,
              spriteKey: 'venom_burst_sigil',
              floatCrest: true,
              glowColor: 'rgba(74, 222, 128, 0.42)',
            });
          }
          if (pr.shredBonus > 0 && wasShredded) {
            hitDmg = Math.round(hitDmg * (1 + pr.shredBonus));
            this._addFloatText(e.x, e.y - 1.15, 'IMPALE!', '#5eead4');
          }
          if (pr.stunOrShredBonus > 0 && ((e.stunTimer || 0) > 0 || wasShredded)) {
            hitDmg = Math.round(hitDmg * (1 + pr.stunOrShredBonus));
            this._addFloatText(e.x, e.y - 1.15, 'ZEAL!', '#fef08a');
          }
          if (pr.conductBonus > 0 && (wasChilled || wasHexed)) {
            hitDmg = Math.round(hitDmg * (1 + pr.conductBonus));
            this._addFloatText(e.x, e.y - 1.15, 'CONDUCT!', '#7dd3fc');
            this._spawnRing(e.x, e.y, 1.25, '#38bdf8', 0.24);
            this._spawnRing(e.x, e.y, 0.72, '#ffffff', 0.18);
            this.lightnings.push({ x1: e.x, y1: e.y, x2: e.x, y2: e.y, skyBolt: true, life: 0.16 });
            if (pr.conductExtraBounce > 0 && !pr.extraBounceUsed) {
              pr.chainBounce += pr.conductExtraBounce;
              pr.extraBounceUsed = true;
            }
            if (wasChilled && this._getEffectivePlayerStats().setMods?.conductiveShatterNova) {
              const novaDmg = Math.round(hitDmg * 1.5);
              this._spawnRing(e.x, e.y, 2.4, '#38bdf8', 0.34);
              this._addFloatText(e.x, e.y - 1.45, 'SHATTER NOVA!', '#7dd3fc');
              for (let j = this.enemies.length - 1; j >= 0; j--) {
                const foe = this.enemies[j];
                if (!foe || foe === e || foe.hp <= 0) continue;
                const fx = foe.x - e.x;
                const fy = foe.y - e.y;
                const maxR = 2.4 + getEnemyHitRadius(foe);
                if (fx * fx + fy * fy <= maxR * maxR) {
                  this._dealDamageToEnemy(foe, novaDmg, 0, [], 0, 0, 1.5, false);
                  if (foe.hp > 0) applyStatus(foe, 'stun', 0.6);
                }
              }
            }
          }
          if (pr.hexManaRefund > 0 && wasHexed && !pr.refundedMana && this.player?.resourceState) {
            const gained = applySkillResource(this.player.resourceState, { manaGain: pr.hexManaRefund }).gained;
            pr.refundedMana = true;
            if (gained > 0) {
              this._syncPlayerResourceFields();
              this._addFloatText(this.player.x, this.player.y - 1.0, `+${Math.round(gained)} MP`, '#c084fc');
              this.tethers.push({
                x1: e.x,
                y1: e.y,
                x2: this.player.x,
                y2: this.player.y,
                color: '#e879f9',
                style: 'arcane_pact',
                life: 0.32,
                maxLife: 0.32,
              });
              this._spawnParticles(e.x, e.y, '#e879f9', 6);
            }
          }
          if (pr.isTomeBolt && wasBurning && this.classId === 'cleric' && this.player?.resourceState) {
            const gained = applySkillResource(this.player.resourceState, { manaGain: 5 }).gained;
            if (gained > 0) {
              this._syncPlayerResourceFields();
              this._addFloatText(this.player.x, this.player.y - 1.05, `+${Math.round(gained)} MP`, '#fde047');
              this.tethers.push({
                x1: e.x,
                y1: e.y,
                x2: this.player.x,
                y2: this.player.y,
                color: '#bae6fd',
                style: 'holy_ricochet',
                life: 0.30,
                maxLife: 0.30,
              });
            }
          }
          const projCrit = Math.min(0.95, effCritBase + (pr.critBonus || 0));
          const projKb = pr.pullToCaster ? 0 : (pr.kb ?? 2.2);
          const dmgRes = this._dealDamageToEnemy(e, hitDmg, projCrit, procs, pr.vx / len, pr.vy / len, projKb, true);
          if (pr.soulMark > 0 && e.hp > 0) {
            e.soulMarkedTimer = Math.max(e.soulMarkedTimer || 0, pr.soulMark);
          }
          if (pr.tauntDuration > 0 && e.hp > 0) {
            e.tauntTarget = 'player';
            applyStatus(e, 'taunt', pr.tauntDuration);
          }
          if (pr.shredDuration > 0 && e.hp > 0) {
            applyStatus(e, 'shred', pr.shredDuration);
          }
          if (pr.shieldOnHitPct > 0) {
            const sGain = Math.max(3, Math.round(p.maxHp * pr.shieldOnHitPct));
            const sCap = Math.round(p.maxHp * 0.65);
            p.shield = Math.min(sCap, (p.shield || 0) + sGain);
            this._addFloatText(p.x, p.y - 0.95, `+${sGain} SHD`, '#fde047');
          }
          if (
            pr.spawnCorpseOnKillOrBossCrit &&
            !pr.corpseSpawned &&
            ((wasAlive && e.hp <= 0) || (e.isBoss && dmgRes?.isCrit))
          ) {
            pr.corpseSpawned = true;
            this._addCorpse(e.x, e.y);
            this._spawnRing(e.x, e.y, 1.05, '#2dd4bf', 0.30);
            this._addFloatText(e.x, e.y - 1.25, 'CORPSE!', '#5eead4');
          }
          if (pr.slowOnHit > 0 && e.hp > 0) {
            applyStatus(e, 'chill', pr.slowOnHit);
          }
          if (pr.onHitStatus && e.hp > 0) {
            applyStatus(e, pr.onHitStatus, pr.onHitStatusDuration || 3.0);
            this._spawnParticles(e.x, e.y, pr.color || '#5eead4', 4);
          }
          if (pr.autoDetonateOnKill && wasAlive && e.hp <= 0) {
            const detDmg = Math.max(6, Math.round(hitDmg * 0.9));
            this._spawnRing(e.x, e.y, 2.6, '#5eead4', 0.34);
            this._addFloatText(e.x, e.y - 1.3, 'MARROW DETONATION!', '#5eead4');
            for (let j = this.enemies.length - 1; j >= 0; j--) {
              const foe = this.enemies[j];
              if (!foe || foe === e || foe.hp <= 0) continue;
              const fx = foe.x - e.x;
              const fy = foe.y - e.y;
              const maxR = 2.6 + getEnemyHitRadius(foe);
              if (fx * fx + fy * fy <= maxR * maxR) {
                this._dealDamageToEnemy(foe, detDmg, 0, [], 0, 0, 1.8, false);
              }
            }
          }
          if (pr.pullToCaster > 0 && e.hp > 0) {
            const pdx = p.x - e.x;
            const pdy = p.y - e.y;
            const pDist = Math.hypot(pdx, pdy) || 1;
            if (pDist > 1.25) {
              const yank = Math.min(pr.pullToCaster, pDist - 1.15);
              const pulled = this._resolveObstacles(e.x + (pdx / pDist) * yank, e.y + (pdy / pDist) * yank, 0.35);
              this.tethers.push({
                x1: p.x,
                y1: p.y,
                x2: e.x,
                y2: e.y,
                color: '#f43f5e',
                style: 'blood_chain',
                life: 0.28,
                maxLife: 0.28,
              });
              this._spawnParticles(e.x, e.y, '#fb7185', 6);
              e.x = pulled.x;
              e.y = pulled.y;
            }
          }
          this._spawnRing(hitX, hitY, 0.78, pr.color, 0.18);
          this._spawnParticles(hitX, hitY, '#ffffff', 4);
          this._spawnParticles(hitX, hitY, pr.color, 6);

          if (pr.chainBounce > 0) {
            pr.chainBounce--;
            const next = this._findNearestEnemy(e.x, e.y, 5.6, pr.hitIds);
            if (next) {
              if (pr.icon === 'avenging_shield') {
                this._spawnRing(e.x, e.y, 1.15, '#fde047', 0.24);
                if (this._getEffectivePlayerStats().setMods?.avengingShieldRetributionNova) {
                  const nDmg = Math.max(6, Math.round(hitDmg * 0.6));
                  this._spawnRing(e.x, e.y, 2.2, '#fbbf24', 0.30);
                  for (let j = this.enemies.length - 1; j >= 0; j--) {
                    const foe = this.enemies[j];
                    if (!foe || foe === e || foe.hp <= 0) continue;
                    const fx = foe.x - e.x;
                    const fy = foe.y - e.y;
                    const maxR = 2.2 + getEnemyHitRadius(foe);
                    if (fx * fx + fy * fy <= maxR * maxR) {
                      this._dealDamageToEnemy(foe, nDmg, 0, [], 0, 0, 1.2, false);
                    }
                  }
                }
                this.tethers.push({
                  x1: e.x,
                  y1: e.y,
                  x2: next.x,
                  y2: next.y,
                  color: '#fde047',
                  style: 'holy_ricochet',
                  life: 0.28,
                  maxLife: 0.28,
                });
              } else {
                this.lightnings.push({ x1: e.x, y1: e.y, x2: next.x, y2: next.y, life: 0.16 });
              }
              const ndx = next.x - e.x;
              const ndy = next.y - e.y;
              const nd = Math.hypot(ndx, ndy) || 1;
              const spd = Math.hypot(pr.vx, pr.vy);
              pr.x = e.x;
              pr.y = e.y;
              pr.vx = (ndx / nd) * spd;
              pr.vy = (ndy / nd) * spd;
              redirected = true;
            } else {
              consumed = true;
            }
            break;
          } else if (pr.pierceChilled && wasChilled) {
            // Frost Lance pierces chilled foes with a glacial crystal crown burst
            this._spawnRing(hitX, hitY, 1.05, '#a5f3fc', 0.22);
            this.earthSpikes.push({
              x: hitX,
              y: hitY,
              scale: 0.80,
              life: 0.26,
              maxLife: 0.26,
              spriteKey: 'frost_crystal_crown',
              floatCrest: true,
              glowColor: 'rgba(103, 232, 249, 0.42)',
            });
            this._spawnParticles(hitX, hitY, '#cffafe', 10);
          } else if (pr.piercePoisoned && wasPoisoned && !pr.poisonPiercedOnce) {
            pr.poisonPiercedOnce = true;
            this._spawnRing(hitX, hitY, 0.95, '#4ade80', 0.20);
            this.earthSpikes.push({
              x: hitX,
              y: hitY,
              scale: 0.76,
              life: 0.26,
              maxLife: 0.26,
              spriteKey: 'venom_burst_sigil',
              floatCrest: true,
              glowColor: 'rgba(74, 222, 128, 0.40)',
            });
            this._spawnParticles(hitX, hitY, '#4ade80', 9);
            if (pr.poisonPierceMom > 0 && this.player?.resourceState) {
              const gained = applySkillResource(this.player.resourceState, { momentumGain: pr.poisonPierceMom }).gained;
              if (gained > 0) {
                this._syncPlayerResourceFields();
                this._addFloatText(this.player.x, this.player.y - 1.0, `+${Math.round(gained)} MOM`, '#4ade80');
                this.tethers.push({
                  x1: hitX,
                  y1: hitY,
                  x2: this.player.x,
                  y2: this.player.y,
                  color: '#4ade80',
                  style: 'soul_siphon',
                  life: 0.26,
                  maxLife: 0.26,
                });
              }
            }
          } else if (pr.pierceCount > 0) {
            pr.pierceCount--;
          } else if (!pr.pierce) {
            consumed = true;
            break;
          }
        }

        if (consumed) {
          this.projectiles.splice(i, 1);
          continue;
        }
        if (redirected) continue;
      } else {
        const allyTargets = [
          { unit: p, hitR: HERO_RADIUS_M + 0.18 },
        ];
        if (this.partnerUnlocked && this.partner && this.partner.reviveTimer <= 0) {
          allyTargets.push({ unit: this.partner, hitR: 0.5 });
        }
        for (const sk of this.minions) {
          if (sk && sk.hp > 0) allyTargets.push({ unit: sk, hitR: 0.44 });
        }
        let hitAlly = null;
        let bestT = obsT;
        for (const entry of allyTargets) {
          const seg = closestPointOnSegment(entry.unit.x, entry.unit.y, prevX, prevY, pr.x, pr.y);
          if (seg.distSq <= entry.hitR * entry.hitR && seg.t <= bestT) {
            bestT = seg.t;
            hitAlly = entry.unit;
          }
        }
        if (hitAlly) {
          const len = Math.hypot(pr.vx, pr.vy) || 1;
          this._damageAlly(hitAlly, pr.dmg, pr.vx / len, pr.vy / len);
          this._spawnRing(pr.x, pr.y, 0.72, pr.color || '#c084fc', 0.20);
          this._spawnParticles(pr.x, pr.y, pr.color || '#c084fc', 6);
          this._spawnParticles(pr.x, pr.y, pr.trailColor || '#ffffff', 3);
          this.projectiles.splice(i, 1);
          continue;
        }
      }

      if (pr.life <= 0 || hitObsEnd || this._pointHitsBounds(pr.x, pr.y, 0.12)) {
        if (hitObsEnd && pr.owner === 'player' && hitObsEnd.maxHp > 0) {
          this.damageObstacle(hitObsEnd, pr.dmg);
        }
        this._spawnParticles(pr.x, pr.y, pr.color, 7);
        this._spawnRing(pr.x, pr.y, 0.55, pr.color, 0.16);
        this.projectiles.splice(i, 1);
      }
    }
  }

  _updateXpOrbs(dt) {
    const p = this.player;
    for (let i = this.xpOrbs.length - 1; i >= 0; i--) {
      const orb = this.xpOrbs[i];
      orb.life -= dt;
      if (orb.life <= 0) {
        this.xpOrbs.splice(i, 1);
        continue;
      }
      const dx = p.x - orb.x;
      const dy = p.y - orb.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 3.4) {
        orb.x += (dx / (dist || 0.01)) * 7.5 * dt;
        orb.y += (dy / (dist || 0.01)) * 7.5 * dt;
      }
      if (dist < 0.6) {
        this.xpOrbs.splice(i, 1);
        this._gainXp(orb.xp);
      }
    }
  }

  _gainXp(amount) {
    const gain = Number(amount);
    if (!Number.isFinite(gain) || gain <= 0) return;
    const p = this.player;
    p.xp += gain;
    while (p.xp >= p.xpNext) {
      p.xp -= p.xpNext;
      p.level++;
      p.xpNext = Math.round(160 * Math.pow(1.48, p.level - 1));
      this.recomputePlayerStats(true);
      this._spawnRing(p.x, p.y, 3.6, '#f5c542', 0.55);
      this._addFloatText(p.x, p.y - 1.0, `LEVEL UP! LVL ${p.level}`, '#f5c542');

      const spNote = this.progressionMode
        ? (p.level % 3 === 0 ? ' · +2 SKILL PTS [K]' : ' · +1 SKILL PT [K]')
        : '';
      if (p.level === 2 && !this.partnerUnlocked && this.partnerDef) {
        this.partnerUnlocked = true;
        this._spawnPartnerEntity();
        this.callbacks.onBanner?.(`LEVEL 2 MILESTONE! ${this.partnerDef.name.toUpperCase()} UNLOCKED${spNote}`);
      } else {
        this.callbacks.onBanner?.(`LEVEL ${p.level} REACHED!${spNote}`);
      }
      this._requestHudUpdate();
    }
  }

  _updateVfx(dt) {
    for (let i = this.slashes.length - 1; i >= 0; i--) {
      this.slashes[i].life -= dt;
      if (this.slashes[i].life <= 0) this.slashes.splice(i, 1);
    }
    for (let i = this.rings.length - 1; i >= 0; i--) {
      this.rings[i].life -= dt;
      if (this.rings[i].life <= 0) this.rings.splice(i, 1);
    }
    for (let i = this.lightnings.length - 1; i >= 0; i--) {
      this.lightnings[i].life -= dt;
      if (this.lightnings[i].life <= 0) this.lightnings.splice(i, 1);
    }
    for (let i = this.tethers.length - 1; i >= 0; i--) {
      this.tethers[i].life -= dt;
      if (this.tethers[i].life <= 0) this.tethers.splice(i, 1);
    }
    for (let i = this.groundWedges.length - 1; i >= 0; i--) {
      this.groundWedges[i].life -= dt;
      if (this.groundWedges[i].life <= 0) this.groundWedges.splice(i, 1);
    }
    for (let i = this.earthSpikes.length - 1; i >= 0; i--) {
      this.earthSpikes[i].life -= dt;
      if (this.earthSpikes[i].life <= 0) this.earthSpikes.splice(i, 1);
    }
    for (let i = this.moveMarkers.length - 1; i >= 0; i--) {
      this.moveMarkers[i].life -= dt;
      if (this.moveMarkers[i].life <= 0) this.moveMarkers.splice(i, 1);
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.z += pt.vz * dt;
      pt.vz -= 12 * dt;
      if (pt.z < 0) { pt.z = 0; pt.vz *= -0.35; }
      pt.life -= dt;
      if (pt.life <= 0) this.particles.splice(i, 1);
    }
    for (let i = this.floatTexts.length - 1; i >= 0; i--) {
      const ft = this.floatTexts[i];
      ft.rise += dt * 34;
      ft.life -= dt;
      if (ft.life <= 0) this.floatTexts.splice(i, 1);
    }
    for (let i = this.ghosts.length - 1; i >= 0; i--) {
      this.ghosts[i].life -= dt;
      if (this.ghosts[i].life <= 0) this.ghosts.splice(i, 1);
    }
  }

  _spawnRing(x, y, maxRadius, color, duration, contract = false) {
    this.rings.push({ x, y, maxRadius, color, life: duration, maxLife: duration, contract });
  }

  _spawnParticles(x, y, color, count) {
    const cap = this.performanceMode ? 110 : 260;
    const effCount = this.performanceMode ? Math.max(1, Math.ceil(count * 0.55)) : count;
    const budget = Math.max(0, cap - this.particles.length);
    const n = Math.min(effCount, budget);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 1.2 + Math.random() * 2.8;
      const life = 0.32 + Math.random() * 0.2;
      this.particles.push({
        x, y, z: 0.25,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        vz: 2.5 + Math.random() * 2.5,
        color,
        life,
        maxLife: life,
      });
    }
  }

  _addFloatText(x, y, text, color) {
    this.floatTexts.push({ x, y, text, color, rise: 0, life: 0.85, maxLife: 0.85 });
  }

  // --- Obstacle & Spatial Helpers ---

  _getSafeZone() {
    const z = this.currentZone;
    if (z?.safeZone && z.safeZone.radius > 0) return z.safeZone;
    if (this.currentZoneId === 'prontera_hub' && (z?.safeCoreRadius ?? 0) > 0) {
      return { type: 'sanctuary', x: 0, y: 0, radius: z.safeCoreRadius, label: 'Prontera Sanctuary' };
    }
    return null;
  }

  _isPointInArrivalBuffer(x, y, margin = 0) {
    const buf = this.arrivalSafeBuffer;
    if (!buf || !(buf.radius > 0)) return false;
    const r = Math.max(0, buf.radius + margin);
    return Math.hypot(x - buf.x, y - buf.y) < r;
  }

  _isPointInSafeZone(x, y, margin = 0) {
    const sz = this._getSafeZone();
    if (sz && sz.radius > 0) {
      const r = Math.max(0, sz.radius + margin);
      if (Math.hypot(x - sz.x, y - sz.y) < r) return true;
    }
    return this._isPointInArrivalBuffer(x, y, margin);
  }

  _pushOutsideDisc(x, y, disc, pad = 0.75) {
    if (!disc || !(disc.radius > 0)) return { x, y };
    const minDist = disc.radius + pad;
    const dx = x - disc.x;
    const dy = y - disc.y;
    const d = Math.hypot(dx, dy);
    if (d >= minDist) return { x, y };
    const { halfW, halfH } = this._getZoneHalfBounds();
    const boundX = halfW - 0.85;
    const boundY = halfH - 0.85;
    let nx, ny;
    if (d > 0.001) {
      nx = disc.x + (dx / d) * minDist;
      ny = disc.y + (dy / d) * minDist;
    } else {
      const toCenterX = -disc.x;
      const toCenterY = -disc.y;
      const cd = Math.hypot(toCenterX, toCenterY);
      if (cd > 0.001) {
        nx = disc.x + (toCenterX / cd) * minDist;
        ny = disc.y + (toCenterY / cd) * minDist;
      } else {
        nx = disc.x + minDist;
        ny = disc.y;
      }
    }
    nx = clamp(nx, -boundX, boundX);
    ny = clamp(ny, -boundY, boundY);
    if (Math.hypot(nx - disc.x, ny - disc.y) < minDist) {
      const toCenterX = -disc.x;
      const toCenterY = -disc.y;
      const cd = Math.hypot(toCenterX, toCenterY);
      if (cd > 0.001) {
        nx = clamp(disc.x + (toCenterX / cd) * minDist, -boundX, boundX);
        ny = clamp(disc.y + (toCenterY / cd) * minDist, -boundY, boundY);
      }
    }
    return { x: nx, y: ny };
  }

  _pushOutsideSafeZone(x, y, pad = 0.75) {
    let pos = this._pushOutsideDisc(x, y, this._getSafeZone(), pad);
    if (this.arrivalSafeBuffer) {
      pos = this._pushOutsideDisc(pos.x, pos.y, this.arrivalSafeBuffer, pad);
    }
    return pos;
  }

  _getZoneHalfBounds() {
    return {
      halfW: this.currentZone?.halfW ?? this.halfArena ?? DEFAULT_HALF_ARENA,
      halfH: this.currentZone?.halfH ?? this.halfArena ?? DEFAULT_HALF_ARENA,
    };
  }

  _pointHitsBounds(x, y, radius = 0.2) {
    const { halfW, halfH } = this._getZoneHalfBounds();
    if (Math.abs(x) > halfW - 0.45 - radius || Math.abs(y) > halfH - 0.45 - radius) {
      return true;
    }
    if (this.currentZone?.caveLayout) {
      return pointHitsCaveWall(this.currentZone.caveLayout, x, y, radius);
    }
    if (this.currentZone?.terrainLayout) {
      return pointHitsTerrainWall(this.currentZone.terrainLayout, x, y, radius);
    }
    return false;
  }

  _findHitObstacle(x, y, radius = 0.2, forProjectile = false) {
    let hit = null;
    const qPad = radius + 0.8;
    this._forEachObstacleInBounds(x - qPad, x + qPad, y - qPad, y + qPad, (obs) => {
      if (hit || obs.destroyed) return;
      if (forProjectile) {
        if (!obs.blocksProjectiles || obs.coverHeight <= 0) return;
      } else {
        if (!obs.blocksMovement) return;
      }
      if (obs.radius != null) {
        if (Math.hypot(x - obs.x, y - obs.y) < obs.radius + radius) hit = obs;
      } else {
        const hw = (obs.w ?? 1.2) / 2;
        const hh = (obs.h ?? 1.2) / 2;
        if (Math.abs(x - obs.x) < hw + radius && Math.abs(y - obs.y) < hh + radius) hit = obs;
      }
    });
    return hit;
  }

  _pointHitsObstacle(x, y, radius = 0.2, forProjectile = false) {
    if (this._pointHitsBounds(x, y, radius)) {
      return true;
    }
    return this._findHitObstacle(x, y, radius, forProjectile) !== null;
  }

  setPerformanceMode(enabled) {
    this.performanceMode = Boolean(enabled);
    if (this.performanceMode && this.particles.length > 110) {
      this.particles.length = 110;
    }
  }

  resizeViewport(cssW, cssH) {
    this._viewW = Math.max(320, Math.floor(cssW || 800));
    this._viewH = Math.max(240, Math.floor(cssH || 600));
    const scale = this.performanceMode ? 0.75 : 1;
    this.renderScale = scale;
    const physW = Math.max(240, Math.floor(this._viewW * scale));
    const physH = Math.max(240, Math.floor(this._viewH * scale));
    if (this.usePixi && this.pixiRenderer?.ready) {
      this.pixiRenderer.resize(physW, physH, scale);
    } else if (this.ctx) {
      this.canvas.width = physW;
      this.canvas.height = physH;
    }
    if (this.isMouseLocked()) {
      this._syncVirtualCursorState();
    }
  }

  getViewWidth() {
    return this._viewW || (this.canvas.width / (this.renderScale || 1));
  }

  getViewHeight() {
    return this._viewH || (this.canvas.height / (this.renderScale || 1));
  }

  _getObstacleSpatialGrid() {
    const list = this.obstacles;
    if (
      this._obsGridCache &&
      this._obsGridCache.list === list &&
      this._obsGridCache.len === list.length
    ) {
      return this._obsGridCache;
    }
    const cellSize = 8;
    const cells = new Map();
    for (let i = 0; i < list.length; i++) {
      const obs = list[i];
      if (!obs) continue;
      const pad = Math.max(
        obs.radius != null ? obs.radius : 0,
        (obs.w ?? 1.2) * 0.5,
        (obs.h ?? 1.2) * 0.5,
        1.5
      );
      const minCx = Math.floor((obs.x - pad) / cellSize);
      const maxCx = Math.floor((obs.x + pad) / cellSize);
      const minCy = Math.floor((obs.y - pad) / cellSize);
      const maxCy = Math.floor((obs.y + pad) / cellSize);
      for (let cy = minCy; cy <= maxCy; cy++) {
        for (let cx = minCx; cx <= maxCx; cx++) {
          const key = (cx << 16) ^ (cy & 0xffff);
          let bucket = cells.get(key);
          if (!bucket) {
            bucket = [];
            cells.set(key, bucket);
          }
          bucket.push(obs);
        }
      }
    }
    this._obsGridCache = { list, len: list.length, cellSize, cells };
    return this._obsGridCache;
  }

  _forEachObstacleInBounds(minX, maxX, minY, maxY, fn) {
    const grid = this._getObstacleSpatialGrid();
    const { cellSize, cells } = grid;
    const minCx = Math.floor(minX / cellSize);
    const maxCx = Math.floor(maxX / cellSize);
    const minCy = Math.floor(minY / cellSize);
    const maxCy = Math.floor(maxY / cellSize);
    const stamp = ++this._obsQueryStamp;
    for (let cy = minCy; cy <= maxCy; cy++) {
      for (let cx = minCx; cx <= maxCx; cx++) {
        const bucket = cells.get((cx << 16) ^ (cy & 0xffff));
        if (!bucket) continue;
        for (let i = 0; i < bucket.length; i++) {
          const obs = bucket[i];
          if (obs._qStamp === stamp) continue;
          obs._qStamp = stamp;
          fn(obs);
        }
      }
    }
  }

  _resolveObstacles(x, y, radius = HERO_RADIUS_M) {
    const { halfW, halfH } = this._getZoneHalfBounds();
    let rx = clamp(x, -halfW + 0.5 + radius, halfW - 0.5 - radius);
    let ry = clamp(y, -halfH + 0.5 + radius, halfH - 0.5 - radius);
    const caveLayout = this.currentZone?.caveLayout || null;
    const terrainLayout = !caveLayout ? (this.currentZone?.terrainLayout || null) : null;
    if (caveLayout) {
      const resolvedCave = resolveCaveWallCollision(caveLayout, rx, ry, radius);
      rx = resolvedCave.x;
      ry = resolvedCave.y;
    } else if (terrainLayout) {
      const resolvedTerr = resolveTerrainWallCollision(terrainLayout, rx, ry, radius);
      rx = resolvedTerr.x;
      ry = resolvedTerr.y;
    }

    const qPad = radius + 0.8;
    this._forEachObstacleInBounds(rx - qPad, rx + qPad, ry - qPad, ry + qPad, (obs) => {
      if (obs.destroyed || !obs.blocksMovement) return;
      if (obs.radius != null) {
        const dx = rx - obs.x;
        const dy = ry - obs.y;
        const dist = Math.hypot(dx, dy);
        const minDist = obs.radius + radius;
        if (dist < minDist) {
          if (dist > 0.0001) {
            rx = obs.x + (dx / dist) * minDist;
            ry = obs.y + (dy / dist) * minDist;
          } else {
            rx = obs.x + minDist;
          }
        }
      } else {
        const hw = (obs.w ?? 1.2) / 2;
        const hh = (obs.h ?? 1.2) / 2;
        const dx = rx - obs.x;
        const dy = ry - obs.y;
        const ox = hw + radius - Math.abs(dx);
        const oy = hh + radius - Math.abs(dy);
        if (ox > 0 && oy > 0) {
          if (ox < oy) rx += dx >= 0 ? ox : -ox;
          else ry += dy >= 0 ? oy : -oy;
        }
      }
    });
    for (const npc of this.npcs || []) {
      const npcR = npc.radius ?? 0.44;
      const dx = rx - npc.x;
      const dy = ry - npc.y;
      const dist = Math.hypot(dx, dy);
      const minDist = npcR + radius;
      if (dist < minDist) {
        if (dist > 0.0001) {
          rx = npc.x + (dx / dist) * minDist;
          ry = npc.y + (dy / dist) * minDist;
        } else {
          rx = npc.x + minDist;
        }
      }
    }
    if (caveLayout) {
      const finalCave = resolveCaveWallCollision(caveLayout, rx, ry, radius);
      rx = finalCave.x;
      ry = finalCave.y;
    } else if (terrainLayout) {
      const finalTerr = resolveTerrainWallCollision(terrainLayout, rx, ry, radius);
      rx = finalTerr.x;
      ry = finalTerr.y;
    }
    return { x: rx, y: ry };
  }

  damageObstacle(obs, rawDmg) {
    if (!obs || obs.destroyed || obs.maxHp <= 0) return;
    const dmg = Math.max(1, Math.round(rawDmg));
    obs.destructibleHp = Math.max(0, obs.destructibleHp - dmg);
    obs.hitFlash = 0.14;
    this._spawnParticles(obs.x, obs.y, '#fde047', 5);
    this._addFloatText(obs.x, obs.y - 0.5, `${dmg}`, '#fde047');

    if (obs.destructibleHp <= 0) {
      obs.destroyed = true;
      this.chunkManager?.markObstacleDestroyed(obs.id);
      if (
        obs.kind === 'stone_wall' ||
        obs.kind === 'wall' ||
        obs.kind === 'gate_arch' ||
        obs.kind === 'palisade_wall' ||
        obs.kind === 'bastion_gate'
      ) {
        this.wallConnections = computeWallConnections(this.obstacles);
      }
      this._spawnParticles(obs.x, obs.y, '#f59e0b', 14);
      this._spawnRing(obs.x, obs.y, 0.9, '#fbbf24', 0.25);
      this._addFloatText(obs.x, obs.y - 0.85, 'BROKEN!', '#fbbf24');
      if (Math.random() < 0.45) {
        this.xpOrbs.push({ x: obs.x, y: obs.y, xp: 6, life: 16 });
      }
      if (Math.random() < 0.08) {
        const drop = generateRandomDrop(
          Math.max(1, this.player?.level || 1),
          this.classId,
          null,
          this.scannedTemplates,
          this.currentZone?.mapIndex ?? null
        );
        this._spawnLootDrop(drop, obs.x, obs.y);
      }
    }
  }

  _damageObstaclesInRadius(cx, cy, radius, dmg, dir = null, angleSpan = Math.PI * 2) {
    const cosHalf = Math.cos(angleSpan / 2);
    for (const obs of this.obstacles) {
      if (obs.destroyed || obs.maxHp <= 0) continue;
      const dx = obs.x - cx;
      const dy = obs.y - cy;
      const dist = Math.hypot(dx, dy);
      const obsRad = obs.radius != null ? obs.radius : Math.max(obs.w || 1, obs.h || 1) * 0.45;
      if (dist > radius + obsRad) continue;
      if (dir && angleSpan < Math.PI * 1.9 && dist >= 0.85) {
        const dot = dist > 0.001 ? (dx * dir.x + dy * dir.y) / dist : 1;
        if (dot < cosHalf) continue;
      }
      this.damageObstacle(obs, dmg);
    }
  }

  _stepTeleportSafe(x0, y0, x1, y1) {
    const steps = 12;
    let lastValid = { x: x0, y: y0 };
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const sx = x0 + (x1 - x0) * t;
      const sy = y0 + (y1 - y0) * t;
      if (!this._pointHitsObstacle(sx, sy, HERO_RADIUS_M)) {
        lastValid = { x: sx, y: sy };
      } else {
        break;
      }
    }
    return this._resolveObstacles(lastValid.x, lastValid.y, HERO_RADIUS_M);
  }

  _findNearestEnemy(x, y, maxRange, excludeIds = null) {
    const useGrid =
      this.enemies.length >= 24 &&
      maxRange <= 12 &&
      this._enemyGrid.size === this.enemies.length;
    const list = useGrid
      ? this._enemyGrid.queryRadius(x, y, maxRange + 1.5, this._gridScratch)
      : this.enemies;
    let best = null;
    let bestEdgeDist = maxRange;
    const coarseMaxSq = (maxRange + 1.5) * (maxRange + 1.5);
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      if (!e || (excludeIds && excludeIds.has(e.id))) continue;
      const dx = e.x - x;
      const dy = e.y - y;
      const dSq = dx * dx + dy * dy;
      if (dSq > coarseMaxSq) continue;
      const d = Math.sqrt(dSq);
      const edgeDist = Math.max(0, d - getEnemyHitRadius(e) * 0.5);
      if (edgeDist <= bestEdgeDist) {
        bestEdgeDist = edgeDist;
        best = e;
      }
    }
    return best;
  }

  _findNearestCorpse(x, y, maxRange) {
    let best = null;
    let bestDSq = maxRange * maxRange;
    for (let i = 0; i < this.corpses.length; i++) {
      const c = this.corpses[i];
      const dx = c.x - x;
      const dy = c.y - y;
      const dSq = dx * dx + dy * dy;
      if (dSq <= bestDSq) {
        bestDSq = dSq;
        best = c;
      }
    }
    return best;
  }

  _findNearestMinion(x, y, maxRange) {
    let best = null;
    let bestDSq = maxRange * maxRange;
    for (let i = 0; i < this.minions.length; i++) {
      const m = this.minions[i];
      const dx = m.x - x;
      const dy = m.y - y;
      const dSq = dx * dx + dy * dy;
      if (dSq <= bestDSq) {
        bestDSq = dSq;
        best = m;
      }
    }
    return best;
  }

  // --- Isometric Projection & Rendering ---

  worldToScreen(wx, wy) {
    const cw = this.getViewWidth();
    const ch = this.getViewHeight();
    const rx = wx - this.cam.x;
    const ry = wy - this.cam.y;
    return {
      x: Math.round(cw / 2 + (rx - ry) * (TILE_W / 2) + this._frameShakeX),
      y: Math.round(ch / 2 + (rx + ry) * (TILE_H / 2) + this._frameShakeY),
    };
  }

  worldToScreenUnshaken(wx, wy) {
    const cw = this.getViewWidth();
    const ch = this.getViewHeight();
    const rx = wx - this.cam.x;
    const ry = wy - this.cam.y;
    return {
      x: cw / 2 + (rx - ry) * (TILE_W / 2),
      y: ch / 2 + (rx + ry) * (TILE_H / 2),
    };
  }

  screenToWorld(sx, sy) {
    const rx = sx - this.getViewWidth() / 2;
    const ry = sy - this.getViewHeight() / 2;
    const wx = (rx / (TILE_W / 2) + ry / (TILE_H / 2)) / 2 + this.cam.x;
    const wy = (ry / (TILE_H / 2) - rx / (TILE_W / 2)) / 2 + this.cam.y;
    return { x: wx, y: wy };
  }

  render() {
    if (this.usePixi && this.pixiRenderer?.ready) {
      this.pixiRenderer.renderFrame();
      return;
    }
    const ctx = this.ctx;
    if (!ctx) return;
    const rs = this.renderScale || 1;
    const cw = this.getViewWidth();
    const ch = this.getViewHeight();

    this._frameShakeX = this.cam.shake > 0 ? (Math.random() - 0.5) * this.cam.shake : 0;
    this._frameShakeY = this.cam.shake > 0 ? (Math.random() - 0.5) * this.cam.shake : 0;

    ctx.save();
    if (rs !== 1) {
      ctx.scale(rs, rs);
    }
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = this.currentZone?.palette?.bg || '#07090e';
    ctx.fillRect(0, 0, cw, ch);

    this._renderIsoFloor(ctx);
    this._renderPortalsAndSecrets(ctx);
    this._renderGroundZones(ctx);
    this._renderCorpses(ctx);
    this._renderGroundDrops(ctx);
    ctx.save();
    try {
      this._renderAurasAndRings(ctx);
    } catch (err) {
      console.error('[RenderVfx] _renderAurasAndRings', err);
    } finally {
      ctx.restore();
    }
    this._renderDepthSortedActors(ctx);
    if (this.remotePlayers && this.remotePlayers.size > 0) {
      ctx.save();
      for (const rp of this.remotePlayers.values()) {
        if (rp.zoneId && rp.zoneId !== this.currentZoneId) continue;
        const sc = this.worldToScreen(rp.x, rp.y);
        ctx.fillStyle = 'rgba(56, 189, 248, 0.25)';
        ctx.beginPath();
        ctx.ellipse(sc.x, sc.y, 16, 8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.arc(sc.x, sc.y - 18, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.font = '600 10px monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#e0f2fe';
        ctx.fillText(`${rp.name || 'Ally'} (${rp.classId || 'hero'})`, sc.x, sc.y - 34);
      }
      ctx.restore();
    }
    for (const fn of ['_renderAurasAndRings', '_renderSlashesAndProjectiles', '_renderParticlesAndFloatText']) {
      if (fn === '_renderAurasAndRings') continue; // already rendered before depth sort
      ctx.save();
      try {
        this[fn](ctx);
      } catch (err) {
        console.error('[RenderVfx]', fn, err);
      } finally {
        ctx.restore();
      }
    }
    if (this.currentZone?.caveLayout) {
      this._renderCaveAtmosphere(ctx, cw, ch, 1.0);
    } else if (
      this.currentZone?.terrainTheme === 'cavern' ||
      this.currentZone?.terrainTheme === 'hell' ||
      this.currentZone?.mood === 'cavern' ||
      this.currentZone?.mood === 'hell'
    ) {
      this._renderCaveAtmosphere(ctx, cw, ch, 0.55);
    }
    this._renderInspectorOverlays(ctx);
    this._renderSafeZoneBadge(ctx);
    if (this.showMinimap && this.minimap) {
      ctx.save();
      try {
        this.minimap.render(ctx, this);
      } catch (err) {
        console.error('[RenderMinimap]', err);
      } finally {
        ctx.restore();
      }
    }
    ctx.restore();
  }

  _getCaveVignetteCanvas(theme) {
    const cached = this._caveVignetteCache.get(theme);
    if (cached) return cached;
    if (typeof document === 'undefined') return null;

    const tintMap = {
      meadow: { edge: 'rgba(6, 10, 8, 0.58)', mid: 'rgba(10, 15, 11, 0.16)', glow: 'rgba(251, 191, 36, 0.055)' },
      wilds: { edge: 'rgba(5, 11, 9, 0.62)', mid: 'rgba(8, 18, 14, 0.18)', glow: 'rgba(52, 211, 153, 0.06)' },
      ruins: { edge: 'rgba(9, 8, 14, 0.62)', mid: 'rgba(16, 13, 22, 0.18)', glow: 'rgba(192, 132, 252, 0.055)' },
      cavern: { edge: 'rgba(5, 8, 16, 0.64)', mid: 'rgba(9, 15, 28, 0.18)', glow: 'rgba(56, 189, 248, 0.06)' },
      mire: { edge: 'rgba(6, 11, 7, 0.64)', mid: 'rgba(12, 20, 10, 0.19)', glow: 'rgba(163, 230, 53, 0.055)' },
      hell: { edge: 'rgba(14, 4, 4, 0.62)', mid: 'rgba(26, 8, 6, 0.18)', glow: 'rgba(249, 115, 22, 0.07)' },
    };
    const t = tintMap[theme] || tintMap.meadow;

    const sz = 256;
    const half = sz * 0.5;
    const c = document.createElement('canvas');
    c.width = sz;
    c.height = sz;
    const gctx = c.getContext('2d');
    const vig = gctx.createRadialGradient(half, half, sz * 0.16, half, half, half);
    vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vig.addColorStop(0.55, t.mid);
    vig.addColorStop(1, t.edge);
    gctx.fillStyle = vig;
    gctx.fillRect(0, 0, sz, sz);

    const glow = gctx.createRadialGradient(half, half, 4, half, half, sz * 0.22);
    glow.addColorStop(0, t.glow);
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    gctx.fillStyle = glow;
    gctx.fillRect(0, 0, sz, sz);

    this._caveVignetteCache.set(theme, c);
    return c;
  }

  _renderCaveAtmosphere(ctx, cw, ch, intensity = 1.0) {
    const p = this.player;
    if (!p) return;
    const theme = this.currentZone?.caveTheme || this.currentZone?.terrainTheme || this.currentZone?.mood || 'meadow';
    const vigCanvas = this._getCaveVignetteCanvas(theme);
    if (!vigCanvas) return;

    const pSc = this.worldToScreen(p.x, p.y);
    const pulse = this.performanceMode ? 1 : 1 + Math.sin(this.time * 4.6) * 0.018;
    const spanW = Math.max(cw, ch) * 1.48 * pulse;
    const spanH = spanW;
    const dx = Math.round(pSc.x - spanW * 0.5);
    const dy = Math.round(pSc.y - 24 - spanH * 0.5);

    ctx.save();
    ctx.globalAlpha = Math.max(0.2, Math.min(1, intensity));
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(vigCanvas, dx, dy, spanW, spanH);
    ctx.restore();
  }

  _isInViewport(wx, wy, marginX = 160, marginY = 220) {
    const cw = this.getViewWidth();
    const ch = this.getViewHeight();
    const sc = this.worldToScreen(wx, wy);
    return sc.x >= -marginX && sc.x <= cw + marginX && sc.y >= -marginY && sc.y <= ch + marginY;
  }

  _renderIsoFloor(ctx) {
    const cw = this.getViewWidth();
    const ch = this.getViewHeight();
    const c0 = this.screenToWorld(0, 0);
    const c1 = this.screenToWorld(cw, 0);
    const c2 = this.screenToWorld(cw, ch);
    const c3 = this.screenToWorld(0, ch);
    const padM = 2;
    const minWx = Math.min(c0.x, c1.x, c2.x, c3.x) - padM;
    const maxWx = Math.max(c0.x, c1.x, c2.x, c3.x) + padM;
    const minWy = Math.min(c0.y, c1.y, c2.y, c3.y) - padM;
    const maxWy = Math.max(c0.y, c1.y, c2.y, c3.y) + padM;

    const halfW = Number(this.currentZone?.halfW ?? this.halfArena ?? 48);
    const halfH = Number(this.currentZone?.halfH ?? this.halfArena ?? 48);
    const zoneMinCx = Math.floor(-halfW / CHUNK_SIZE);
    const zoneMaxCx = Math.floor((halfW - 1e-6) / CHUNK_SIZE);
    const zoneMinCy = Math.floor(-halfH / CHUNK_SIZE);
    const zoneMaxCy = Math.floor((halfH - 1e-6) / CHUNK_SIZE);

    const minCx = Math.max(zoneMinCx, Math.floor(minWx / CHUNK_SIZE));
    const maxCx = Math.min(zoneMaxCx, Math.floor(maxWx / CHUNK_SIZE));
    const minCy = Math.max(zoneMinCy, Math.floor(minWy / CHUNK_SIZE));
    const maxCy = Math.min(zoneMaxCy, Math.floor(maxWy / CHUNK_SIZE));

    const chunkStep = this.performanceMode ? 4 : 2;
    const maxBakesPerFrame = this.performanceMode ? 1 : 2;
    const uncached = [];

    ctx.imageSmoothingEnabled = false;
    for (let cy = minCy; cy <= maxCy; cy++) {
      for (let cx = minCx; cx <= maxCx; cx++) {
        const cached = getBakedChunkGround(this.currentZone, cx, cy, TILE_W, TILE_H, {
          cacheOnly: true,
          step: chunkStep,
        });
        if (cached) {
          const centerSc = this.worldToScreen(cached._centerWx, cached._centerWy);
          const dx = Math.round(centerSc.x - cached._originX);
          const dy = Math.round(centerSc.y - cached._originY);
          if (dx + cached.width >= 0 && dx <= cw && dy + cached.height >= 0 && dy <= ch) {
            ctx.drawImage(cached, dx, dy);
          }
        } else {
          const cWx = (cx + 0.5) * CHUNK_SIZE;
          const cWy = (cy + 0.5) * CHUNK_SIZE;
          const dSq = (cWx - this.cam.x) ** 2 + (cWy - this.cam.y) ** 2;
          uncached.push({ cx, cy, cWx, cWy, dSq });
        }
      }
    }

    if (uncached.length > 0) {
      // Prioritize baking chunks closest to camera center first, capped per frame to prevent hitches
      if (uncached.length > maxBakesPerFrame) {
        uncached.sort((a, b) => a.dSq - b.dSq);
      }
      const fallbackColor = this.currentZone?.palette?.floorA || this.currentZone?.palette?.bg || '#141923';
      for (let i = 0; i < uncached.length; i++) {
        const u = uncached[i];
        if (i < maxBakesPerFrame) {
          const baked = getBakedChunkGround(this.currentZone, u.cx, u.cy, TILE_W, TILE_H, {
            step: chunkStep,
          });
          const centerSc = this.worldToScreen(baked._centerWx, baked._centerWy);
          const dx = Math.round(centerSc.x - baked._originX);
          const dy = Math.round(centerSc.y - baked._originY);
          if (dx + baked.width >= 0 && dx <= cw && dy + baked.height >= 0 && dy <= ch) {
            ctx.drawImage(baked, dx, dy);
          }
        } else {
          // Ultra-cheap 1-frame isometric diamond placeholder until baked on the next frame
          const x0 = Math.max(u.cx * CHUNK_SIZE, -halfW);
          const x1 = Math.min((u.cx + 1) * CHUNK_SIZE, halfW);
          const y0 = Math.max(u.cy * CHUNK_SIZE, -halfH);
          const y1 = Math.min((u.cy + 1) * CHUNK_SIZE, halfH);
          if (x0 < x1 && y0 < y1) {
            const p0 = this.worldToScreen(x0, y0);
            const p1 = this.worldToScreen(x1, y0);
            const p2 = this.worldToScreen(x1, y1);
            const p3 = this.worldToScreen(x0, y1);
            ctx.fillStyle = fallbackColor;
            ctx.beginPath();
            ctx.moveTo(p0.x, p0.y);
            ctx.lineTo(p1.x, p1.y);
            ctx.lineTo(p2.x, p2.y);
            ctx.lineTo(p3.x, p3.y);
            ctx.closePath();
            ctx.fill();
          }
        }
      }
    }
  }

  _drawIsoRect(ctx, x, y, w, h, fill, stroke = null, lineWidth = 1.5, dashed = false) {
    const hw = w / 2;
    const hh = h / 2;
    const p0 = this.worldToScreen(x - hw, y - hh);
    const p1 = this.worldToScreen(x + hw, y - hh);
    const p2 = this.worldToScreen(x + hw, y + hh);
    const p3 = this.worldToScreen(x - hw, y + hh);
    ctx.save();
    if (dashed) ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.lineTo(p3.x, p3.y);
    ctx.closePath();
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lineWidth;
      ctx.stroke();
    }
    ctx.restore();
  }

  _renderPortalsAndSecrets(ctx) {
    const pulse = 0.65 + 0.35 * Math.sin(this.time * 4.0);
    const safeZone = this._getSafeZone();
    if (
      safeZone &&
      this._isInViewport(
        safeZone.x,
        safeZone.y,
        safeZone.radius * (TILE_W * 0.5) + 60,
        safeZone.radius * (TILE_H * 0.5) + 60
      )
    ) {
      const szSc = this.worldToScreen(safeZone.x, safeZone.y);
      const isSanctuary = safeZone.type === 'sanctuary';
      const strokeAlpha = this._inSafeZone ? 0.34 : 0.14;
      const fillAlpha = this._inSafeZone ? 0.04 : 0.0;
      const rgb = isSanctuary ? '251, 191, 36' : '74, 222, 128';
      ctx.save();
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.ellipse(
        szSc.x,
        szSc.y,
        safeZone.radius * (TILE_W * 0.5),
        safeZone.radius * (TILE_H * 0.5),
        0,
        0,
        Math.PI * 2
      );
      if (fillAlpha > 0) {
        ctx.fillStyle = `rgba(${rgb}, ${fillAlpha})`;
        ctx.fill();
      }
      ctx.strokeStyle = `rgba(${rgb}, ${strokeAlpha})`;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();
    }

    const moodColors = {
      hub: { fill: 'rgba(251, 191, 36, 0.22)', stroke: '#fbbf24' },
      meadow: { fill: 'rgba(74, 222, 128, 0.22)', stroke: '#4ade80' },
      wilds: { fill: 'rgba(52, 211, 153, 0.22)', stroke: '#34d399' },
      ruins: { fill: 'rgba(167, 139, 250, 0.24)', stroke: '#a78bfa' },
      cavern: { fill: 'rgba(96, 165, 250, 0.22)', stroke: '#60a5fa' },
      mire: { fill: 'rgba(163, 230, 53, 0.22)', stroke: '#a3e635' },
      twilight: { fill: 'rgba(167, 139, 250, 0.24)', stroke: '#a78bfa' },
      hell: { fill: 'rgba(248, 113, 113, 0.26)', stroke: '#f87171' },
    };

    // Render randomized dens if not already represented in Y-sorted obstacles
    const hasDenObs = this.obstacles.some((o) => !o.destroyed && o.spriteKey === 'den_nest');
    if (!hasDenObs) {
      for (const den of this.dens) {
        if (!this._isInViewport(den.x, den.y)) continue;
        const sc = this.worldToScreen(den.x, den.y);
        drawDenVisual(ctx, den, sc.x, sc.y, this.time);
      }
    }

    // Render inactive candidate boss spots as subtle ground rune-stone rings
    for (const spot of this.candidateBossSpots) {
      if (spot.isAnchor) continue;
      if (!this._isInViewport(spot.x, spot.y)) continue;
      const sc = this.worldToScreen(spot.x, spot.y);
      drawBossShrineVisual(ctx, spot, sc.x, sc.y, this.time);
    }
    const hasBossObs = this.obstacles.some((o) => !o.destroyed && o.spriteKey === 'boss_altar_distinct');
    if (this.bossAnchor && !hasBossObs && this._isInViewport(this.bossAnchor.x, this.bossAnchor.y)) {
      const bsc = this.worldToScreen(this.bossAnchor.x, this.bossAnchor.y);
      drawBossShrineVisual(ctx, { ...this.bossAnchor, isAnchor: true }, bsc.x, bsc.y, this.time);
    }

    for (const sec of this.secretZones) {
      if (!sec.discovered) continue;
      if (!this._isInViewport(sec.x, sec.y, 200, 160)) continue;
      this._drawIsoRect(
        ctx,
        sec.x,
        sec.y,
        sec.w,
        sec.h,
        'rgba(250, 204, 21, 0.16)',
        'rgba(250, 204, 21, 0.65)',
        1.5,
        true
      );
      const sc = this.worldToScreen(sec.x, sec.y);
      ctx.save();
      ctx.font = 'bold 9px monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fde047';
      ctx.fillText(sec.label.toUpperCase(), sc.x, sc.y + 4);
      ctx.restore();
    }

    for (const ex of this.edgeExits) {
      if (!this._isInViewport(ex.x, ex.y, 220, 180)) continue;
      const col = moodColors[ex.mood] || moodColors.hub;
      this._drawIsoRect(ctx, ex.x, ex.y, ex.w, ex.h, col.fill, col.stroke, 1.5, false);
      const sc = this.worldToScreen(ex.x, ex.y);
      drawEdgePortalVisual(ctx, ex, sc.x, sc.y, this.time, 'pad');
    }
  }

  _renderSafeZoneBadge(ctx) {
    if (!this._inSafeZone) return;
    const sz = this._getSafeZone();
    if (!sz) return;
    const isSanctuary = sz.type === 'sanctuary';
    const label = (sz.label || (isSanctuary ? 'Prontera Sanctuary' : 'Forward Camp')).toUpperCase();
    const text = `SAFE ZONE · ${label}`;
    const accent = isSanctuary ? '#fbbf24' : '#4ade80';
    const border = isSanctuary ? 'rgba(251, 191, 36, 0.55)' : 'rgba(74, 222, 128, 0.55)';
    ctx.save();
    ctx.font = 'bold 10px monospace';
    const tw = ctx.measureText(text).width;
    const padX = 10;
    const bw = Math.round(tw + padX * 2 + 10);
    const bh = 20;
    const bx = Math.round((this.getViewWidth() - bw) / 2);
    const by = 52;
    ctx.fillStyle = 'rgba(9, 11, 16, 0.78)';
    ctx.fillRect(bx, by, bw, bh);
    ctx.strokeStyle = border;
    ctx.lineWidth = 1;
    ctx.strokeRect(bx + 0.5, by + 0.5, bw - 1, bh - 1);
    ctx.fillStyle = accent;
    ctx.fillRect(bx + 7, by + 7, 6, 6);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(text, bx + 18, by + bh / 2 + 0.5);
    ctx.restore();
  }

  _hitTestGroundDrop(sx, sy) {
    const showLabels = this.isInspectModifierActive() || this.showLabelsToggle;
    for (let i = this.groundDrops.length - 1; i >= 0; i--) {
      const d = this.groundDrops[i];
      if (showLabels && d.labelRect) {
        const r = d.labelRect;
        if (sx >= r.x && sx <= r.x + r.w && sy >= r.y && sy <= r.y + r.h) {
          return d;
        }
      }
      if (d.screenPos && Math.hypot(sx - d.screenPos.x, sy - d.screenPos.y) <= 24) {
        return d;
      }
    }
    return null;
  }

  getNearestInteractableNpc(maxDist = 2.8) {
    if (!this.player || !this.npcs?.length) return null;
    let best = null;
    let bestDist = Infinity;
    for (const npc of this.npcs) {
      const limit = Math.min(maxDist, npc.interactRadius ?? maxDist);
      const d = Math.hypot(npc.x - this.player.x, npc.y - this.player.y);
      if (d <= limit && d < bestDist) {
        best = npc;
        bestDist = d;
      }
    }
    return best;
  }

  _hitTestNpc(screenX, screenY) {
    if (!this.npcs?.length) return null;
    let best = null;
    let bestDepth = -Infinity;
    for (const npc of this.npcs) {
      const depth = npc.x + npc.y;
      if (depth <= bestDepth) continue;
      const sc = this.worldToScreenUnshaken(npc.x, npc.y);
      const halfW = 26;
      const topY = sc.y - 104;
      const bottomY = sc.y + 12;
      if (
        screenX >= sc.x - halfW &&
        screenX <= sc.x + halfW &&
        screenY >= topY &&
        screenY <= bottomY
      ) {
        best = npc;
        bestDepth = depth;
      }
    }
    return best;
  }

  _hitTestEnemy(screenX, screenY) {
    if (!this.enemies?.length) return null;
    // Test front-to-back in isometric depth so foreground enemies win over background ones
    let best = null;
    let bestDepth = -Infinity;
    for (const e of this.enemies) {
      if (e.hp <= 0) continue;
      const depth = e.x + e.y;
      if (depth <= bestDepth) continue;
      if (!this._isInViewport(e.x, e.y, e.isBoss ? 220 : 160, e.isBoss ? 260 : 220)) continue;
      const sc = this.worldToScreenUnshaken(e.x, e.y);
      const box = getEnemyScreenHitbox(e, sc.x, sc.y, this.time);
      if (
        screenX >= box.left &&
        screenX <= box.right &&
        screenY >= box.top &&
        screenY <= box.bottom
      ) {
        best = e;
        bestDepth = depth;
      }
    }
    return best;
  }

  _interactWithNpc(npc) {
    if (!npc || !this.player) return;
    this.activeNpcId = npc.id;
    this.activeServiceSession = createServiceSession(
      npc,
      { ...this.player, classId: this.classId },
      this.currentZone || {}
    );
    this.callbacks.onNpcInteract?.(npc, this.activeServiceSession);
  }

  _updatePendingNpcInteract() {
    if (!this.pendingInteractNpc || !this.player) return;
    const npc = this.pendingInteractNpc;
    if (!this.npcs?.includes(npc)) {
      this.pendingInteractNpc = null;

      if (!this.activeDenContext && this.dens.length > 0 && !this.isInspectModifierActive()) {
        const clickWorld = this.screenToWorld(this.mouseScreen.x, this.mouseScreen.y);
        for (const den of this.dens) {
          if (Math.hypot(clickWorld.x - den.x, clickWorld.y - den.y) <= 2.0) {
            const pDist = Math.hypot(den.x - this.player.x, den.y - this.player.y);
            if (pDist <= 3.4) {
              this.enterDen(den);
            } else {
              this._addFloatText(den.x, den.y - 0.9, 'Move closer [G]', '#fb923c');
            }
            return;
          }
        }
      }
      return;
    }
    const dist = Math.hypot(npc.x - this.player.x, npc.y - this.player.y);
    const interactR = npc.interactRadius ?? 2.8;
    if (dist <= interactR) {
      this.pendingInteractNpc = null;

      if (!this.activeDenContext && this.dens.length > 0 && !this.isInspectModifierActive()) {
        const clickWorld = this.screenToWorld(this.mouseScreen.x, this.mouseScreen.y);
        for (const den of this.dens) {
          if (Math.hypot(clickWorld.x - den.x, clickWorld.y - den.y) <= 2.0) {
            const pDist = Math.hypot(den.x - this.player.x, den.y - this.player.y);
            if (pDist <= 3.4) {
              this.enterDen(den);
            } else {
              this._addFloatText(den.x, den.y - 0.9, 'Move closer [G]', '#fb923c');
            }
            return;
          }
        }
      }
      this.moveTarget = null;
      this._interactWithNpc(npc);
    }
  }

  _getMoveVector() {
    let sx = 0, sy = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) sy -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) sy += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) sx -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) sx += 1;

    if (sx !== 0 || sy !== 0) {
      // Explicit WASD/Arrow input overrides any click-move target
      this.moveTarget = null;
      const wx = sx + sy;
      const wy = sy - sx;
      const len = Math.hypot(wx, wy) || 1;
      return { x: wx / len, y: wy / len, len: 1 };
    }

    if (this.controlMode === 'click_move' && this.moveTarget) {
      const dx = this.moveTarget.x - this.player.x;
      const dy = this.moveTarget.y - this.player.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= 0.18) {
        this.moveTarget = null;
        return { x: 0, y: 0, len: 0 };
      }
      const dirX = dx / dist;
      const dirY = dy / dist;
      const lookDist = Math.min(dist, 0.72);
      const probeX = this.player.x + dirX * lookDist;
      const probeY = this.player.y + dirY * lookDist;
      const resolved = this._resolveObstacles(probeX, probeY, HERO_RADIUS_M);
      if (Math.hypot(resolved.x - probeX, resolved.y - probeY) <= 0.08) {
        return { x: dirX, y: dirY, len: 1 };
      }

      // Steer around blocking obstacles using angled feelers
      const baseAngle = Math.atan2(dirY, dirX);
      const offsets = [0.52, -0.52, 1.05, -1.05, 1.48, -1.48];
      for (const off of offsets) {
        const ang = baseAngle + off;
        const fx = Math.cos(ang);
        const fy = Math.sin(ang);
        const tx = this.player.x + fx * lookDist;
        const ty = this.player.y + fy * lookDist;
        const res = this._resolveObstacles(tx, ty, HERO_RADIUS_M);
        if (Math.hypot(res.x - tx, res.y - ty) <= 0.08) {
          return { x: fx, y: fy, len: 1 };
        }
      }
      return { x: dirX, y: dirY, len: 1 };
    }

    return { x: 0, y: 0, len: 0 };
  }

  _getAimWorldPoint(fallbackDist = 3.2, fallbackDir = null) {
    const locked = this.getLockedTarget();
    if (locked) {
      return { x: locked.x, y: locked.y };
    }
    if (this._intentAim) {
      if (this._intentAim.targetId != null) {
        const target = this.enemies.find((e) => e.id === this._intentAim.targetId);
        if (target) return { x: target.x, y: target.y };
      }
      if (this._intentAim.x != null && this._intentAim.y != null) {
        return { x: this._intentAim.x, y: this._intentAim.y };
      }
    }
    if (this.mouseScreen.active) {
      const hovered = this._hitTestEnemy(this.mouseScreen.x, this.mouseScreen.y);
      if (hovered) {
        return { x: hovered.x, y: hovered.y };
      }
      return this.screenToWorld(this.mouseScreen.x, this.mouseScreen.y);
    }
    const dir = fallbackDir || { x: this.player.facingX, y: this.player.facingY };
    const len = Math.hypot(dir.x, dir.y) || 1;
    return {
      x: this.player.x + (dir.x / len) * fallbackDist,
      y: this.player.y + (dir.y / len) * fallbackDist,
    };
  }

  _getAimDirection() {
    const locked = this.getLockedTarget();
    if (locked) {
      const dx = locked.x - this.player.x;
      const dy = locked.y - this.player.y;
      const len = Math.hypot(dx, dy);
      if (len > 0.05) return { x: dx / len, y: dy / len };
    }
    if (this._intentAim && (this._intentAim.targetId != null || (this._intentAim.x != null && this._intentAim.y != null))) {
      const target = this._getAimWorldPoint(3.2);
      const dx = target.x - this.player.x;
      const dy = target.y - this.player.y;
      const len = Math.hypot(dx, dy);
      if (len > 0.05) return { x: dx / len, y: dy / len };
    }
    if (this.mouseScreen.active) {
      const hovered = this._hitTestEnemy(this.mouseScreen.x, this.mouseScreen.y);
      const target = hovered
        ? { x: hovered.x, y: hovered.y }
        : this.screenToWorld(this.mouseScreen.x, this.mouseScreen.y + PROJ_VISUAL_Y_OFFSET_PX);
      const dx = target.x - this.player.x;
      const dy = target.y - this.player.y;
      const len = Math.hypot(dx, dy);
      if (len > 0.05) return { x: dx / len, y: dy / len };
    }
    const len = Math.hypot(this.player.facingX, this.player.facingY) || 1;
    return { x: this.player.facingX / len, y: this.player.facingY / len };
  }

  _bindEvents() {
    window.addEventListener('keydown', (e) => {
      if (this.modalOpen) return;
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT' || e.target.tagName === 'TEXTAREA') {
        return;
      }
      if (e.code === 'KeyM') {
        this.showMinimap = !this.showMinimap;
        return;
      }
      if (e.key === 'Alt' || e.code === 'AltLeft' || e.code === 'AltRight') {
        if (this.inspectKey === 'alt') e.preventDefault();
        this.altHeld = true;
        this._syncHoverAfterModifierChange();
        return;
      }
      if (e.key === 'Control' || e.code === 'ControlLeft' || e.code === 'ControlRight') {
        this.ctrlHeld = true;
        this._syncHoverAfterModifierChange();
        return;
      }
      if (e.key === 'Shift' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        this.shiftHeld = true;
        this._syncHoverAfterModifierChange();
        return;
      }
      if (e.code === 'KeyV') {
        this.vHeld = true;
        this._syncHoverAfterModifierChange();
        return;
      }
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(e.code)) {
        e.preventDefault();
      }
      this.keys.add(e.code);

      if (e.code === 'Tab') {
        dispatchIntent(this.intentQueue, createSetTargetIntent(null, { cycle: true }));
      } else if (e.code === 'Escape') {
        dispatchIntent(this.intentQueue, createClearTargetIntent());
      } else if (e.code === 'KeyM') {
        dispatchIntent(this.intentQueue, createControlModeIntent());
      } else if (e.code === 'KeyG') {
        const nearestNpc = this.getNearestInteractableNpc();
        if (nearestNpc) {
          this._interactWithNpc(nearestNpc);
        }
      } else if (e.code === 'Space') {
        dispatchIntent(this.intentQueue, createCastSkillIntent('dash', this._getCurrentAim()));
      } else if (e.code === 'KeyJ') {
        dispatchIntent(this.intentQueue, createCastSkillIntent('primary', this._getCurrentAim()));
      } else if (e.code === 'KeyZ') {
        this.showLabelsToggle = !this.showLabelsToggle;
        this._addFloatText(this.player.x, this.player.y - 0.7, this.showLabelsToggle ? 'LOOT TAGS: ON' : 'LOOT TAGS: OFF', '#cbd5e1');
      } else if (e.code === 'Digit1' || e.code === 'KeyQ') {
        dispatchIntent(this.intentQueue, createCastSkillIntent(0, this._getCurrentAim()));
      } else if (e.code === 'Digit2' || e.code === 'KeyE') {
        dispatchIntent(this.intentQueue, createCastSkillIntent(1, this._getCurrentAim()));
      } else if (e.code === 'Digit3' || e.code === 'KeyR') {
        dispatchIntent(this.intentQueue, createCastSkillIntent(2, this._getCurrentAim()));
      } else if (e.code === 'Digit4' || e.code === 'KeyF') {
        dispatchIntent(this.intentQueue, createCastSkillIntent(3, this._getCurrentAim()));
      }
    });

    window.addEventListener('keyup', (e) => {
      if (e.key === 'Alt' || e.code === 'AltLeft' || e.code === 'AltRight') {
        this.altHeld = false;
        this._syncHoverAfterModifierChange();
      }
      if (e.key === 'Control' || e.code === 'ControlLeft' || e.code === 'ControlRight') {
        this.ctrlHeld = false;
        this._syncHoverAfterModifierChange();
      }
      if (e.key === 'Shift' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        this.shiftHeld = false;
        this._syncHoverAfterModifierChange();
      }
      if (e.code === 'KeyV') {
        this.vHeld = false;
        this._syncHoverAfterModifierChange();
      }
      this.keys.delete(e.code);
    });

    window.addEventListener('blur', () => {
      this.keys.clear();
      this.altHeld = false;
      this.ctrlHeld = false;
      this.shiftHeld = false;
      this.vHeld = false;
      this.mouseDown = false;
      this.rightMouseDown = false;
      this._syncHoverAfterModifierChange();
    });

    this.canvas.addEventListener('contextmenu', (e) => {
      e.preventDefault();
    });

    if (typeof document !== 'undefined') {
      document.addEventListener('pointerlockchange', () => {
        const locked = this.isMouseLocked();
        this.mouseLocked = locked;
        this._mouseLockErrorBannerPending = false;
        if (locked) {
          const viewW = Math.max(1, this.getViewWidth());
          const viewH = Math.max(1, this.getViewHeight());
          if (!this.mouseScreen.active) {
            this.mouseScreen.x = viewW * 0.5;
            this.mouseScreen.y = viewH * 0.5;
            this.mouseScreen.active = true;
          }
          this._syncVirtualCursorState();
        } else {
          this.mouseDown = false;
          this.rightMouseDown = false;
          this.callbacks.onVirtualCursor?.({ visible: false, x: 0, y: 0, state: 'default' });
        }
        this.callbacks.onMouseLockChange?.({
          enabled: this.mouseLockEnabled,
          locked,
        });
      });

      document.addEventListener('pointerlockerror', () => {
        if (this._mouseLockErrorBannerPending) {
          this._mouseLockErrorBannerPending = false;
          this.callbacks.onBanner?.('CLICK THE ARENA TO LOCK MOUSE');
        }
      });
    }

    this.canvas.addEventListener('pointermove', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const viewW = Math.max(1, this.getViewWidth());
      const viewH = Math.max(1, this.getViewHeight());
      const locked = this.isMouseLocked();

      if (locked) {
        if (!this.mouseScreen.active) {
          this.mouseScreen.x = viewW * 0.5;
          this.mouseScreen.y = viewH * 0.5;
          this.mouseScreen.active = true;
        }
        const rawMx = Number.isFinite(e.movementX) ? Math.max(-240, Math.min(240, e.movementX)) : 0;
        const rawMy = Number.isFinite(e.movementY) ? Math.max(-240, Math.min(240, e.movementY)) : 0;
        const scaleX = viewW / Math.max(1, rect.width);
        const scaleY = viewH / Math.max(1, rect.height);
        this.mouseScreen.x = Math.max(2, Math.min(viewW - 2, this.mouseScreen.x + rawMx * scaleX));
        this.mouseScreen.y = Math.max(2, Math.min(viewH - 2, this.mouseScreen.y + rawMy * scaleY));
        this.lastClientPos.x = rect.left + (this.mouseScreen.x / viewW) * rect.width;
        this.lastClientPos.y = rect.top + (this.mouseScreen.y / viewH) * rect.height;
      } else {
        this.mouseScreen.x = ((e.clientX - rect.left) / Math.max(1, rect.width)) * viewW;
        this.mouseScreen.y = ((e.clientY - rect.top) / Math.max(1, rect.height)) * viewH;
        this.mouseScreen.active = true;
        this.lastClientPos.x = e.clientX;
        this.lastClientPos.y = e.clientY;
      }

      this.altHeld = e.altKey;
      this.ctrlHeld = e.ctrlKey;
      this.shiftHeld = e.shiftKey;

      if (this.controlMode === 'click_move' && this.mouseDown && !this.isInspectModifierActive()) {
        const dest = this.screenToWorld(this.mouseScreen.x, this.mouseScreen.y);
        dispatchIntent(this.intentQueue, createMoveToIntent(dest.x, dest.y, { continuous: true }));
      }

      const hitNpc = this._hitTestNpc(this.mouseScreen.x, this.mouseScreen.y);
      this.hoveredNpc = hitNpc;
      this.hoveredEnemy = hitNpc ? null : this._hitTestEnemy(this.mouseScreen.x, this.mouseScreen.y);

      if (!this.isInspectModifierActive()) {
        if (this.hoveredDrop) {
          this.hoveredDrop = null;
        }
        this.canvas.style.cursor = hitNpc ? 'pointer' : 'crosshair';
        this.callbacks.onHoverDrop?.(null);
        if (locked) this._syncVirtualCursorState();
        return;
      }

      const hitDrop = this._hitTestGroundDrop(this.mouseScreen.x, this.mouseScreen.y);
      if (hitDrop !== this.hoveredDrop) {
        this.hoveredDrop = hitDrop;
      }
      this.canvas.style.cursor = (hitDrop || hitNpc) ? 'pointer' : 'crosshair';
      this.callbacks.onHoverDrop?.(hitDrop, this.lastClientPos.x, this.lastClientPos.y);
      if (locked) this._syncVirtualCursorState();
    });

    this.canvas.addEventListener('pointerdown', (e) => {
      const locked = this.isMouseLocked();
      if (!locked) {
        const rect = this.canvas.getBoundingClientRect();
        this.mouseScreen.x = ((e.clientX - rect.left) / Math.max(1, rect.width)) * this.getViewWidth();
        this.mouseScreen.y = ((e.clientY - rect.top) / Math.max(1, rect.height)) * this.getViewHeight();
        this.mouseScreen.active = true;
        this.lastClientPos.x = e.clientX;
        this.lastClientPos.y = e.clientY;
        if (
          this.mouseLockEnabled &&
          e.button === 0 &&
          !this.paused &&
          !this.modalOpen &&
          !this.gameOver &&
          this.callbacks.canLockMouse?.() !== false
        ) {
          this.requestMouseLock({ silent: true });
        }
      }

      this.altHeld = e.altKey;
      this.ctrlHeld = e.ctrlKey;
      this.shiftHeld = e.shiftKey;

      if (e.button === 2) {
        this.rightMouseDown = true;
        dispatchIntent(this.intentQueue, createBasicAttackIntent(this._getCurrentAim()));
        return;
      }

      if (e.button !== 0) return;

      const hitNpc = this._hitTestNpc(this.mouseScreen.x, this.mouseScreen.y);
      if (hitNpc) {
        const dist = Math.hypot(hitNpc.x - this.player.x, hitNpc.y - this.player.y);
        const interactR = hitNpc.interactRadius ?? 2.8;
        if (dist <= interactR) {
          this.pendingInteractNpc = null;

      if (!this.activeDenContext && this.dens.length > 0 && !this.isInspectModifierActive()) {
        const clickWorld = this.screenToWorld(this.mouseScreen.x, this.mouseScreen.y);
        for (const den of this.dens) {
          if (Math.hypot(clickWorld.x - den.x, clickWorld.y - den.y) <= 2.0) {
            const pDist = Math.hypot(den.x - this.player.x, den.y - this.player.y);
            if (pDist <= 3.4) {
              this.enterDen(den);
            } else {
              this._addFloatText(den.x, den.y - 0.9, 'Move closer [G]', '#fb923c');
            }
            return;
          }
        }
      }
          this._interactWithNpc(hitNpc);
        } else if (this.controlMode === 'click_move') {
          this.pendingInteractNpc = hitNpc;
          dispatchIntent(this.intentQueue, createMoveToIntent(hitNpc.x, hitNpc.y, { continuous: false }));
        } else {
          this._addFloatText(hitNpc.x, hitNpc.y - 0.9, 'Move closer [G]', '#fbbf24');
        }
        return;
      }
      this.pendingInteractNpc = null;

      if (!this.activeDenContext && this.dens.length > 0 && !this.isInspectModifierActive()) {
        const clickWorld = this.screenToWorld(this.mouseScreen.x, this.mouseScreen.y);
        for (const den of this.dens) {
          if (Math.hypot(clickWorld.x - den.x, clickWorld.y - den.y) <= 2.0) {
            const pDist = Math.hypot(den.x - this.player.x, den.y - this.player.y);
            if (pDist <= 3.4) {
              this.enterDen(den);
            } else {
              this._addFloatText(den.x, den.y - 0.9, 'Move closer [G]', '#fb923c');
            }
            return;
          }
        }
      }

      // Allow manual pickup when inspect modifier is held OR when loot tags are toggled on
      if (this.isInspectModifierActive() || this.showLabelsToggle) {
        const hitDrop = this._hitTestGroundDrop(this.mouseScreen.x, this.mouseScreen.y);
        if (hitDrop) {
          const dist = Math.hypot(hitDrop.x - this.player.x, hitDrop.y - this.player.y);
          if (dist <= 2.6) {
            this._pickupDrop(hitDrop);
          } else {
            this.pendingPickupDrop = hitDrop;
          }
          return;
        }
      }

      this.pendingPickupDrop = null;
      this.mouseDown = true;

      if (this.controlMode === 'click_move') {
        const hitEnemy = this._hitTestEnemy(this.mouseScreen.x, this.mouseScreen.y);
        const dest = this.screenToWorld(this.mouseScreen.x, this.mouseScreen.y);
        const locked = this.getLockedTarget();
        if (locked && hitEnemy?.id !== locked.id && Math.hypot(dest.x - locked.x, dest.y - locked.y) > 1.6) {
          dispatchIntent(this.intentQueue, createClearTargetIntent());
        }
        dispatchIntent(this.intentQueue, createMoveToIntent(dest.x, dest.y, { continuous: false }));
      } else {
        dispatchIntent(this.intentQueue, createCastSkillIntent('primary', this._getCurrentAim()));
      }
    });

    window.addEventListener('pointerup', (e) => {
      if (e.button === 2) this.rightMouseDown = false;
      else this.mouseDown = false;
    });
  }
}

const PROJ_VISUAL_Y_OFFSET_PX = 16;

function getProjectileHitRadius(pr) {
  if (Number.isFinite(pr?.radius) && pr.radius > 0) return pr.radius;
  switch (pr?.icon) {
    case 'axe':
      return 0.34;
    case 'sunlance':
    case 'lightning':
      return 0.28;
    case 'arrow':
      return 0.24;
    default:
      return 0.24;
  }
}

function closestPointOnSegment(px, py, x1, y1, x2, y2) {
  const vx = x2 - x1;
  const vy = y2 - y1;
  const lenSq = vx * vx + vy * vy;
  if (lenSq <= 1e-8) {
    const dx = px - x1;
    const dy = py - y1;
    return { distSq: dx * dx + dy * dy, t: 0 };
  }
  const t = clamp(((px - x1) * vx + (py - y1) * vy) / lenSq, 0, 1);
  const cx = x1 + t * vx;
  const cy = y1 + t * vy;
  const dx = px - cx;
  const dy = py - cy;
  return { distSq: dx * dx + dy * dy, t };
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}


Object.assign(ArenaEngine.prototype, worldRendererMethods);
