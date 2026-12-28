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
} from './core/economy.js';
import { initVfxAtlas, getVfxSprite, resolveArrowStyleForEquipment } from './vfxSprites.js';
import {
  getBakedChunkGround,
  drawPixelProp,
  drawDenVisual,
  drawBossShrineVisual,
  drawEdgePortalVisual,
} from './terrainArt.js';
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
import { resolveMirroredArrival } from './core/transitions.js';
import {
  initHeroAnimState,
  startHeroActionMotion,
  tickHeroAnimState,
  resolveHeroFacing,
} from './core/heroAnim.js';
import {
  renderProjectiles,
  renderParticlesAndFloatText,
} from './render/projectiles.js';
import { createRng } from './core/prng.js';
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
  applyStatus,
  applyStunWithDR,
  tickStatuses,
  computeDamage,
  computeDirectHeal,
  computeHeroCombatStats,
  resolvePlayerMitigation,
  resolveEnemyVariantTrait,
} from './core/combat.js';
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

export class ArenaEngine {
  constructor(canvas, callbacks) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.callbacks = callbacks;
    this._hudDirty = false;
    this._lastHudFlushTs = 0;
    this._drawables = [];
    this._mythicProcCds = {};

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
    this.inspectKey = 'alt_or_ctrl'; // 'alt_or_ctrl' | 'alt' | 'ctrl' | 'shift'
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
  }

  init({ enemyDefs, partnerDef, itemDefs, initialZoneId = DEFAULT_ZONE_ID }) {
    initVfxAtlas();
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
    }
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
    this.inspectKey = mode || 'alt_or_ctrl';
    this._syncHoverAfterModifierChange();
  }

  isInspectModifierActive() {
    if (this.inspectKey === 'alt') return this.altHeld;
    if (this.inspectKey === 'ctrl') return this.ctrlHeld;
    if (this.inspectKey === 'shift') return this.shiftHeld;
    return this.altHeld || this.ctrlHeld;
  }

  _syncHoverAfterModifierChange() {
    if (!this.isInspectModifierActive()) {
      if (this.hoveredDrop) {
        this.hoveredDrop = null;
      }
      this.canvas.style.cursor = 'crosshair';
      this.callbacks.onHoverDrop?.(null);
      return;
    }
    if (this.mouseScreen.active) {
      const hitDrop = this._hitTestGroundDrop(this.mouseScreen.x, this.mouseScreen.y);
      this.hoveredDrop = hitDrop;
      this.canvas.style.cursor = hitDrop ? 'pointer' : 'crosshair';
      this.callbacks.onHoverDrop?.(hitDrop, this.lastClientPos.x, this.lastClientPos.y);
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
    this.inspectKey = 'alt_or_ctrl'; // 'alt_or_ctrl' | 'alt' | 'ctrl' | 'shift'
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
      xpNext: 55,
      hp: 120,
      maxHp: 120,
      resourceState,
      resource: resourceState.current,
      maxResource: resourceState.max,
      shield: 0,
      atk: 16,
      def: 4,
      speed: 4.1,
      attackSpeed: 1.0,
      crit: 0.12,
      critDmg: 1.7,
      dodge: 0,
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
        this.player.facingX = spawnOverride.facingX;
        this.player.facingY = spawnOverride.facingY;
        const facing = resolveHeroFacing(this.player.facingX, this.player.facingY);
        this.player.flip = facing.flip;
        this.player.facingDir = facing.dir;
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
    this.player.facingX = 0;
    this.player.facingY = -1;
    const facing = resolveHeroFacing(0, -1);
    this.player.flip = facing.flip;
    this.player.facingDir = facing.dir;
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

    const hpRatio = p.maxHp > 0 ? p.hp / p.maxHp : 1;
    p.maxHp = Math.max(20, Math.round(stats.maxHp * (1 + treeBonuses.maxHpPct)));
    p.hp = healFull ? p.maxHp : Math.min(p.maxHp, Math.max(1, Math.round(p.maxHp * hpRatio)));
    p.atk = Math.max(2, Math.round(stats.atk * (1 + treeBonuses.atkPct)));
    p.def = Math.max(0, Math.round(stats.def * (1 + treeBonuses.defPct)));
    p.int = Math.max(1, Math.round((stats.int ?? 8) * (1 + treeBonuses.intPct)));
    p.speed = +(stats.speed * (1 + treeBonuses.speedPct)).toFixed(2);
    p.attackSpeed = +((stats.attackSpeed || 1.0) * (1 + treeBonuses.atkSpeedPct)).toFixed(3);
    p.crit = +Math.max(0.05, Math.min(0.85, (stats.crit || 0.1) + treeBonuses.critAdd)).toFixed(4);
    p.critDmg = +((stats.critDmg || 1.7) + treeBonuses.critDmgAdd).toFixed(3);
    p.rageGainMult = +((stats.rageGainMult || 1.0) * (1 + treeBonuses.rageGainPct)).toFixed(3);
    p.rageEfficiency = stats.rageEfficiency;
    p.rageCostMult = +Math.max(0.45, (stats.rageCostMult || 1.0) * (1 + treeBonuses.resourceCostPct)).toFixed(3);
    p.skillCdrPct = treeBonuses.cdrPct || 0;
    p.dodge = +Math.max(0, Math.min(0.65, (stats.dodge || 0) + treeBonuses.dodgeAdd)).toFixed(4);
    p.procs = procs;
    p.auras = auras;

    if (this.partner && this.partnerUnlocked) {
      this._syncPartnerStats(false);
    }
  }

  _getEffectivePlayerStats() {
    const p = this.player;
    p.immunities = collectEquipmentMythicHooks(this.equipment).immunities;
    const setBonuses = collectEquipmentSetBonuses(this.equipment, this.classId);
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
    const blRageMult = bloodlust ? (setMods.bloodlustRageMult || 1.0) : 1.0;
    return {
      atk: Math.round(p.atk * (rally ? 1.25 : 1.0) * (beastCommand ? 1.18 : 1.0) * setBonuses.atkMult * blessingMult),
      def: Math.round(p.def * (rally ? 1.20 : 1.0) * (ironWard ? 1.35 : 1.0) * (aegis ? 1.35 : 1.0) * setBonuses.defMult * blessingMult),
      int: Math.round((p.int ?? 8) * setBonuses.intMult * blessingMult),
      speed: +(p.speed * (pace ? 1.28 : 1.0) * (bloodlust ? 1.18 : 1.0) * setBonuses.speedMult * blessingMult * slowMult).toFixed(2),
      atkSpeedMult: +((p.attackSpeed || 1.0) * (pace ? 1.35 : 1.0) * (beastCommand ? 1.20 : 1.0) * (bloodlust ? 1.30 : 1.0) * setBonuses.atkSpeedMult * blessingMult).toFixed(3),
      crit: +Math.max(0.05, Math.min(0.75, ((p.crit || 0.1) + blCritAdd + setBonuses.critAdd) * blessingMult)).toFixed(4),
      critDmg: +((p.critDmg || 1.7) + setBonuses.critDmgAdd + ((p.stealthTimer || 0) > 0 ? (setMods.stealthBleedCritDmgAdd || 0) : 0)).toFixed(3),
      dodge: +Math.max(0, Math.min(0.60, (p.dodge || 0) * blessingMult)).toFixed(4),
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
    if (this.classId === 'ranger' && this.player) {
      const heroStats = {
        maxHp: this.player.maxHp,
        atk: this.player.atk,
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
    } else {
      const rally = (this.player?.activeBuffs?.rally || 0) > 0;
      this.partner.maxHp = Math.max(25, Math.round(prof.stats.maxHp * (this.partnerDef.hpMult || 1)));
      this.partner.hp = healFull ? this.partner.maxHp : Math.min(this.partner.maxHp, this.partner.hp + 15);
      this.partner.atk = Math.max(4, Math.round(prof.stats.atk * (this.partnerDef.atkMult || 1) * (rally ? 1.25 : 1.0)));
      this.partner.def = Math.round(prof.stats.def * (rally ? 1.20 : 1.0));
      this.partner.speed = this.partnerDef.speed || prof.stats.speed;
      this.partner.crit = Math.min(0.85, prof.stats.crit + (this.partnerDef.critBonus || 0));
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
      for (let attempt = 0; attempt < 6; attempt++) {
        const edge = Math.floor(Math.random() * 4);
        const posW = (Math.random() * 2 - 1) * (halfW - 1.2);
        const posH = (Math.random() * 2 - 1) * (halfH - 1.2);
        if (edge === 0) { x = -halfW + 1; y = posH; }
        else if (edge === 1) { x = halfW - 1; y = posH; }
        else if (edge === 2) { x = posW; y = -halfH + 1; }
        else { x = posW; y = halfH - 1; }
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
    p.attackCd = cls.primary.cooldown / eff.atkSpeedMult;
    const dir = this._getAimDirection();
    p.facingX = dir.x;
    p.facingY = dir.y;
    const facing = resolveHeroFacing(dir.x, dir.y);
    p.flip = facing.flip;
    p.facingDir = facing.dir;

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
    p.attackCd = def.cooldown / eff.atkSpeedMult;
    const dir = this._getAimDirection();
    p.facingX = dir.x;
    p.facingY = dir.y;
    const facing = resolveHeroFacing(dir.x, dir.y);
    p.flip = facing.flip;
    p.facingDir = facing.dir;

    this._applyCasterMotion(def.motion, dir, { ...def, atkSpeedMult: eff.atkSpeedMult });
    for (const prim of def.primitives) {
      this._executePrimitive(prim, dir, eff);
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
      p.facingX = dir.x;
      p.facingY = dir.y;
      const dashFacing = resolveHeroFacing(dir.x, dir.y);
      p.flip = dashFacing.flip;
      p.facingDir = dashFacing.dir;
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
      (skill.cooldown * rankMod.cooldownMult * cdrScale) / (eff.atkSpeedMult || 1.0)
    );
    const dir = this._getAimDirection();
    p.facingX = dir.x;
    p.facingY = dir.y;
    const skillFacing = resolveHeroFacing(dir.x, dir.y);
    p.flip = skillFacing.flip;
    p.facingDir = skillFacing.dir;

    if (resOutcome.momentumSpent > 0) {
      eff.atk = Math.round(eff.atk * resOutcome.atkMult);
    }
    this._applyCasterMotion(skill.motion, dir, { ...skill, atkSpeedMult: eff.atkSpeedMult });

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
    if (
      motion === 'lunge_forward' ||
      motion === 'spin_360' ||
      motion === 'cast_raise' ||
      motion === 'backstep' ||
      motion === 'overhead_slam' ||
      motion === 'shield_thrust' ||
      motion === 'bow_draw' ||
      motion === 'war_cry' ||
      motion === 'channel_hover' ||
      motion === 'ground_plant' ||
      motion === 'flurry_cross' ||
      motion === 'throw_cast'
    ) {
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
          p.facingX = -(dx / d);
          p.facingY = -(dy / d);
          const blinkFacing = resolveHeroFacing(p.facingX, p.facingY);
          p.flip = blinkFacing.flip;
          p.facingDir = blinkFacing.dir;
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
    const p = this.player;
    const baseAtk = eff.atk;

    if (prim.type === 'arc_sweep') {
      const aimAngle = Math.atan2(dir.y, dir.x);
      p.slashFlip = !p.slashFlip;
      const slashStyle = prim.slashStyle || null;
      const slashLife =
        slashStyle === 'whirlwind'
          ? 0.30
          : slashStyle === 'savage_execute'
          ? 0.28
          : slashStyle === 'earthshatter' || slashStyle === 'solar_hammer'
          ? 0.26
          : 0.21;
      this.slashes.push({
        x: p.x + (prim.angleSpan >= Math.PI * 1.9 ? 0 : dir.x * 0.55),
        y: p.y + (prim.angleSpan >= Math.PI * 1.9 ? 0 : dir.y * 0.55),
        angle: aimAngle,
        span: prim.angleSpan,
        radius: prim.radius,
        spinBurst: Boolean(prim.spinBurst),
        slashStyle,
        flip: p.slashFlip,
        color: this.classId === 'assassin' && p.slashFlip ? prim.colorEnd : prim.colorStart,
        colorEnd: this.classId === 'assassin' && p.slashFlip ? prim.colorStart : prim.colorEnd,
        life: slashLife,
        maxLife: slashLife,
      });

      // Style-specific cast sparks for Warrior melee weight & Cleric radiant arcs
      if (slashStyle === 'steel_cleave') {
        for (let k = 0; k < 5; k++) {
          const a = aimAngle + (Math.random() - 0.5) * prim.angleSpan;
          const dist = 0.8 + Math.random() * 1.1;
          this.particles.push({
            x: p.x + Math.cos(a) * dist,
            y: p.y + Math.sin(a) * dist,
            z: 0.35 + Math.random() * 0.25,
            vx: Math.cos(a) * 2.4,
            vy: Math.sin(a) * 2.4,
            vz: 1.8 + Math.random() * 1.8,
            color: k % 2 === 0 ? '#f8fafc' : '#fbbf24',
            life: 0.22 + Math.random() * 0.12,
          });
        }
      } else if (slashStyle === 'twin_fang' || slashStyle === 'shadow_cross') {
        const sparkCount = slashStyle === 'shadow_cross' ? 16 : 6;
        if (slashStyle === 'shadow_cross') {
          this._spawnRing(p.x + dir.x * 0.65, p.y + dir.y * 0.65, prim.radius * 0.68, '#f43f5e', 0.24);
          this._spawnRing(p.x + dir.x * 0.65, p.y + dir.y * 0.65, prim.radius * 0.38, '#a855f7', 0.16);
        }
        for (let k = 0; k < sparkCount; k++) {
          const a = aimAngle + (Math.random() - 0.5) * prim.angleSpan;
          const dist = 0.65 + Math.random() * 1.25;
          this.particles.push({
            x: p.x + Math.cos(a) * dist,
            y: p.y + Math.sin(a) * dist,
            z: 0.35 + Math.random() * 0.28,
            vx: Math.cos(a) * 3.4,
            vy: Math.sin(a) * 3.4,
            vz: 2.0 + Math.random() * 1.6,
            color: k % 4 === 0 ? '#ffffff' : k % 3 === 0 ? '#f43f5e' : k % 2 === 0 ? '#fb7185' : '#a855f7',
            life: 0.24 + Math.random() * 0.14,
          });
        }
      } else if (slashStyle === 'solar_mace' || slashStyle === 'solar_hammer') {
        const sparkCount = slashStyle === 'solar_hammer' ? 16 : 6;
        if (slashStyle === 'solar_hammer') {
          const apexX = p.x + dir.x * 0.95;
          const apexY = p.y + dir.y * 0.95;
          this._spawnRing(apexX, apexY, prim.radius * 0.78, '#fde047', 0.28);
          this._spawnRing(apexX, apexY, prim.radius * 0.44, '#ffffff', 0.18);
          this.earthSpikes.push({
            x: apexX,
            y: apexY,
            scale: 0.72,
            life: 0.28,
            maxLife: 0.28,
            spriteKey: 'celestial_flare_pillar',
          });
        }
        for (let k = 0; k < sparkCount; k++) {
          const a = aimAngle + (Math.random() - 0.5) * prim.angleSpan;
          const dist = 0.75 + Math.random() * (slashStyle === 'solar_hammer' ? 1.65 : 0.95);
          this.particles.push({
            x: p.x + Math.cos(a) * dist,
            y: p.y + Math.sin(a) * dist,
            z: 0.35 + Math.random() * 0.32,
            vx: Math.cos(a) * (slashStyle === 'solar_hammer' ? 3.5 : 2.1),
            vy: Math.sin(a) * (slashStyle === 'solar_hammer' ? 3.5 : 2.1),
            vz: 2.2 + Math.random() * 1.9,
            color: k % 4 === 0 ? '#ffffff' : k % 3 === 0 ? '#bae6fd' : k % 2 === 0 ? '#fef08a' : '#f59e0b',
            life: 0.24 + Math.random() * 0.16,
          });
        }
      } else if (slashStyle === 'savage_execute') {
        const apexX = p.x + dir.x * 1.05;
        const apexY = p.y + dir.y * 1.05;
        this._spawnRing(apexX, apexY, prim.radius * 0.64, '#e11d48', 0.24);
        this._spawnRing(apexX, apexY, prim.radius * 0.34, '#fff1f2', 0.16);
        for (let k = 0; k < 18; k++) {
          const a = aimAngle + (Math.random() - 0.5) * prim.angleSpan * 1.15;
          const spd = 2.8 + Math.random() * 4.4;
          this.particles.push({
            x: p.x + Math.cos(a) * 0.9,
            y: p.y + Math.sin(a) * 0.9,
            z: 0.35 + Math.random() * 0.35,
            vx: Math.cos(a) * spd,
            vy: Math.sin(a) * spd,
            vz: 2.8 + Math.random() * 3.0,
            color: k % 4 === 0 ? '#ffffff' : k % 3 === 0 ? '#fda4af' : k % 2 === 0 ? '#f43f5e' : '#9f1239',
            life: 0.34 + Math.random() * 0.2,
          });
        }
      } else if (slashStyle === 'whirlwind') {
        this._spawnRing(p.x, p.y, prim.radius * 0.98, '#ff9f43', 0.28);
        this._spawnRing(p.x, p.y, prim.radius * 0.68, '#f43f5e', 0.22);
        this._spawnRing(p.x, p.y, prim.radius * 0.40, '#fff7ed', 0.16);
        for (let k = 0; k < 18; k++) {
          const a = (k / 18) * Math.PI * 2;
          this.particles.push({
            x: p.x + Math.cos(a) * (prim.radius * 0.68),
            y: p.y + Math.sin(a) * (prim.radius * 0.68),
            z: 0.35,
            vx: -Math.sin(a) * 4.8,
            vy: Math.cos(a) * 4.8,
            vz: 1.8 + Math.random() * 1.8,
            color: k % 3 === 0 ? '#ffffff' : k % 2 === 0 ? '#ff9f43' : '#f43f5e',
            life: 0.30 + Math.random() * 0.16,
          });
        }
      }

      if (prim.shake) this.cam.shake = Math.max(this.cam.shake, prim.shake);
      if (prim.stun) {
        // Earthshatter: generate squiggly/scraggly branching ground cracks across the frontal wedge
        const fissures = [];
        const rayCount = 5;
        for (let r = 0; r < rayCount; r++) {
          const baseAng = aimAngle + ((r / (rayCount - 1)) - 0.5) * prim.angleSpan * 1.05;
          const segs = 7;
          const pts = [{ x: p.x + Math.cos(baseAng) * 0.4, y: p.y + Math.sin(baseAng) * 0.4 }];
          let curAng = baseAng;
          for (let s = 1; s <= segs; s++) {
            const stepLen = (prim.radius - 0.3) / segs;
            curAng += (Math.random() - 0.5) * 0.78;
            const prev = pts[pts.length - 1];
            const nx = prev.x + Math.cos(curAng) * stepLen;
            const ny = prev.y + Math.sin(curAng) * stepLen;
            pts.push({ x: nx, y: ny });

            // Pop debris/dust along the splits
            if (s % 2 === 0) {
              this.particles.push({
                x: nx,
                y: ny,
                z: 0.15,
                vx: (Math.random() - 0.5) * 2.4,
                vy: (Math.random() - 0.5) * 2.4,
                vz: 2.8 + Math.random() * 2.4,
                color: s % 4 === 0 ? '#f5c542' : '#78716c',
                life: 0.42 + Math.random() * 0.2,
              });
            }

            // Fork scraggly sub-branches mid-way
            if (s === 2 || s === 4) {
              const subAng = curAng + (s === 2 ? 0.65 : -0.68) + (Math.random() - 0.5) * 0.25;
              const subPts = [{ x: nx, y: ny }];
              let sa = subAng;
              for (let k = 1; k <= 3; k++) {
                sa += (Math.random() - 0.5) * 0.6;
                const sp = subPts[subPts.length - 1];
                subPts.push({ x: sp.x + Math.cos(sa) * 0.42, y: sp.y + Math.sin(sa) * 0.42 });
              }
              fissures.push({ pts: subPts, isSub: true });
            }
          }
          fissures.push({ pts, isSub: false });
        }

        this.groundWedges.push({
          fissures,
          life: 1.65,
          maxLife: 1.65,
        });
      }

      const halfAngle = prim.angleSpan * 0.5;
      const hits = [];
      for (let i = this.enemies.length - 1; i >= 0; i--) {
        const e = this.enemies[i];
        const enemyR = getEnemyHitRadius(e);
        const dx = e.x - p.x;
        const dy = e.y - p.y;
        const dist = Math.hypot(dx, dy);
        if (dist > prim.radius + enemyR) continue;

        const dot = dist > 0.001 ? (dx * dir.x + dy * dir.y) / dist : 1;
        const angularSlack = dist > enemyR ? Math.asin(Math.min(1, enemyR / dist)) : Math.PI;
        const cosAllow = Math.cos(Math.min(Math.PI, halfAngle + angularSlack));
        if (prim.angleSpan >= Math.PI * 1.9 || dot >= cosAllow || dist < enemyR + 0.55) {
          hits.push({ e, dist, dx, dy });
        }
      }

      let resolvedHits = hits;
      if (prim.singleTarget && hits.length > 1) {
        hits.sort((a, b) => {
          const aLocked = a.e.id === this.lockedTargetId ? 0 : 1;
          const bLocked = b.e.id === this.lockedTargetId ? 0 : 1;
          if (aLocked !== bLocked) return aLocked - bLocked;
          return a.dist - b.dist;
        });
        resolvedHits = [hits[0]];
      }

      let scaleMult = 1.0;
      if (prim.targetCountScaling && resolvedHits.length > 1) {
        const bonusPerExtra = prim.targetCountScaling.bonusPerExtraTarget ?? 0.18;
        const maxBonus = prim.targetCountScaling.maxBonus ?? 0.90;
        scaleMult = 1 + Math.min(maxBonus, Math.max(0, resolvedHits.length - 1) * bonusPerExtra);
      }

      const rawBase =
        baseAtk * prim.dmgMult +
        (eff.int || 0) * (prim.intScale || 0) +
        (eff.def || 0) * (prim.defScale || 0) +
        (p.shield || 0) * (prim.shieldScale || 0);
      const procs = prim.proc ? [...p.procs, prim.proc] : p.procs;
      const wasStealthed = (p.stealthTimer || 0) > 0;
      let killedCount = 0;
      let ambushMomGranted = false;

      for (const { e, dist, dx, dy } of resolvedHits) {
        const kbDirX = dist > 0.001 ? dx / dist : dir.x;
        const kbDirY = dist > 0.001 ? dy / dist : dir.y;
        let hitMult = scaleMult;
        let triggeredExecute = false;
        let triggeredBleed = false;
        let triggeredAmbush = false;
        const wasBurning = (e.burnTimer || 0) > 0;
        const hadAilment = (e.bleedTimer || 0) > 0 || (e.poisonTimer || 0) > 0;
        if (prim.executeBonus && e.maxHp > 0 && e.hp / e.maxHp <= 0.35) {
          hitMult *= 1 + prim.executeBonus;
          triggeredExecute = true;
        }
        if (prim.stealthBonus && wasStealthed) {
          hitMult *= 1 + prim.stealthBonus;
          triggeredAmbush = true;
        } else if (prim.bleedBonus && (e.bleedTimer || 0) > 0) {
          hitMult *= 1 + prim.bleedBonus;
          triggeredBleed = true;
        }
        if ((triggeredAmbush || triggeredBleed) && prim.stealthBonusMom && !ambushMomGranted && p.resourceState) {
          ambushMomGranted = true;
          const gained = applySkillResource(p.resourceState, { momentumGain: prim.stealthBonusMom }).gained;
          if (gained > 0) {
            this._syncPlayerResourceFields();
            this._addFloatText(p.x, p.y - 1.05, `+${Math.round(gained)} MOM`, '#f59e0b');
          }
        }
        const wasAlive = e.hp > 0;
        const isForceCrit = Boolean(prim.forceCrit || (prim.stealthForceCrit && wasStealthed));
        const smArc = eff.setMods || {};
        const execMult = (prim.slashStyle === 'savage_execute' && smArc.executeCleaveMult) ? smArc.executeCleaveMult : 1.0;
        this._dealDamageToEnemy(
          e,
          Math.round(rawBase * hitMult * execMult),
          isForceCrit ? 1.0 : eff.crit,
          procs,
          kbDirX,
          kbDirY,
          prim.kb || 0,
          true
        );
        if (triggeredExecute) {
          this._addFloatText(e.x, e.y - 1.15, 'EXECUTE!', '#f43f5e');
          this._spawnRing(e.x, e.y, 1.35, '#e11d48', 0.26);
          this._spawnRing(e.x, e.y, 0.72, '#fff1f2', 0.18);
          this._spawnParticles(e.x, e.y, '#f43f5e', 10);
        } else if (triggeredAmbush) {
          this._addFloatText(e.x, e.y - 1.15, 'AMBUSH!', '#fde047');
          this._spawnRing(e.x, e.y, 1.25, '#f43f5e', 0.24);
          this.earthSpikes.push({
            x: e.x,
            y: e.y,
            scale: 0.92,
            life: 0.34,
            maxLife: 0.34,
            spriteKey: 'shadow_veil_crest',
            floatCrest: true,
            glowColor: 'rgba(244, 63, 94, 0.42)',
          });
          this._spawnParticles(e.x, e.y, '#fb7185', 8);
        } else if (triggeredBleed) {
          this._addFloatText(e.x, e.y - 1.15, 'REND!', '#fb7185');
          this._spawnRing(e.x, e.y, 1.05, '#fb7185', 0.22);
          this._spawnParticles(e.x, e.y, '#fb7185', 7);
        }
        if (wasAlive && e.hp <= 0) {
          killedCount++;
        }
        if (prim.shred && e.hp > 0) {
          applyStatus(e, 'shred', prim.shred);
          this._addFloatText(e.x, e.y - 0.95, 'SHRED', '#f59e0b');
        } else if (prim.shredIfAilment && hadAilment && e.hp > 0) {
          applyStatus(e, 'shred', prim.shredIfAilment);
          this._addFloatText(e.x, e.y - 0.95, 'SHRED', '#f59e0b');
        }
        if (prim.stunIfBurning && wasBurning && e.hp > 0) {
          const stunRes = applyStunWithDR(e, prim.stunIfBurning, this.time);
          if (stunRes.applied) {
            this._addFloatText(e.x, e.y - 1.2, 'STUNNED!', '#fde047');
            this._spawnRing(e.x, e.y, 1.15, '#fef08a', 0.26);
            this.earthSpikes.push({
              x: e.x,
              y: e.y,
              scale: 0.92,
              life: 0.30,
              maxLife: 0.30,
              spriteKey: 'retribution_burst_cross',
              floatCrest: true,
              glowColor: 'rgba(254, 240, 138, 0.45)',
            });
            this._spawnParticles(e.x, e.y, '#fef08a', 9);
          }
        }
        if (prim.pullStrength && e.hp > 0 && dist > 1.05) {
          const pullStep = Math.min(prim.pullStrength, Math.max(0, dist - 1.05));
          const pulled = this._resolveObstacles(
            e.x - kbDirX * pullStep,
            e.y - kbDirY * pullStep,
            0.35
          );
          e.x = pulled.x;
          e.y = pulled.y;
        }
        if (prim.stun && e.hp > 0) {
          const stunRes = applyStunWithDR(e, prim.stun, this.time);
          if (stunRes.reason === 'STUN') {
            this._addFloatText(e.x, e.y - 0.9, 'STUN', '#f5c542');
          } else if (stunRes.reason === 'DR') {
            this._addFloatText(e.x, e.y - 0.9, 'DR', '#fbbf24');
          } else if (stunRes.reason === 'IMMUNE') {
            this._addFloatText(e.x, e.y - 0.9, 'IMMUNE', '#94a3b8');
          }
        }
      }

      if (prim.shieldOnHitPct > 0 && resolvedHits.length > 0) {
        const shieldGain = Math.max(4, Math.round(p.maxHp * prim.shieldOnHitPct));
        const shieldCap = Math.round(p.maxHp * 0.65);
        p.shield = Math.min(shieldCap, (p.shield || 0) + shieldGain);
        this._spawnParticles(p.x, p.y, '#fde047', 6);
        this._addFloatText(p.x, p.y - 0.95, `+${shieldGain} SHD`, '#fde047');
      }

      if (prim.grantStealth > 0) {
        p.stealthTimer = Math.max(p.stealthTimer || 0, prim.grantStealth);
        this._spawnRing(p.x, p.y, 1.65, '#a855f7', 0.28);
        this.earthSpikes.push({
          x: p.x,
          y: p.y,
          scale: 1.0,
          life: 0.46,
          maxLife: 0.46,
          spriteKey: 'shadow_veil_crest',
          floatCrest: true,
          glowColor: 'rgba(168, 85, 247, 0.42)',
        });
        this._spawnParticles(p.x, p.y, '#a855f7', 12);
        this._addFloatText(p.x, p.y - 0.95, 'STEALTH', '#c084fc');
      }

      // Savage Execute kill refund (Rage + Cooldown reduction)
      if (killedCount > 0 && (prim.killRageRefund || prim.killCdRefundPct || eff.setMods?.executeResetOnKill)) {
        if (prim.killRageRefund && p.resourceState) {
          applySkillResource(
            p.resourceState,
            { rageGain: prim.killRageRefund },
            { rageGainMult: eff.rageGainMult, rageCostMult: eff.rageCostMult }
          );
          this._syncPlayerResourceFields();
        }
        if (slotIndex >= 0 && slotIndex < p.skillCds.length) {
          if (eff.setMods?.executeResetOnKill && prim.slashStyle === 'savage_execute') {
            p.skillCds[slotIndex] = 0;
            this._addFloatText(p.x, p.y - 1.35, 'EXECUTE RESET!', '#f43f5e');
          } else if (prim.killCdRefundPct) {
            p.skillCds[slotIndex] = +(p.skillCds[slotIndex] * (1 - prim.killCdRefundPct)).toFixed(2);
          }
        }
        this._addFloatText(p.x, p.y - 1.05, `REAP! +${prim.killRageRefund || 0} RAGE`, '#f43f5e');
        this._spawnRing(p.x, p.y, 2.1, '#f43f5e', 0.32);
        this._spawnRing(p.x, p.y, 1.15, '#fff1f2', 0.20);
        this.earthSpikes.push({
          x: p.x,
          y: p.y,
          scale: 1.05,
          life: 0.46,
          maxLife: 0.46,
          spriteKey: 'bloodlust_fang_crest',
          floatCrest: true,
          glowColor: 'rgba(244, 63, 94, 0.44)',
        });
      }

      if (prim.slashStyle === 'earthshatter' && eff.setMods?.earthshatterTremor) {
        const tx = p.x + dir.x * 1.8;
        const ty = p.y + dir.y * 1.8;
        this.groundZones.push({
          x: tx, y: ty, zoneType: 'tremor', radius: 2.6, duration: 3.0, maxDuration: 3.0,
          tickRate: 0.6, tickTimer: 0.1, color: '#f59e0b', dmg: Math.max(4, Math.round(baseAtk * 0.6)),
          armorShred: true, kb: 0.5,
        });
      }
      this._damageObstaclesInRadius(p.x, p.y, prim.radius + 0.55, Math.round(rawBase), dir, prim.angleSpan);
    } else if (prim.type === 'projectile_volley') {
      const smVol = eff.setMods || {};
      const baseAngle = Math.atan2(dir.y, dir.x);
      const isSplitVolley = prim.vfxStyle === 'bow_fan';
      const count = (prim.count || 1) + (isSplitVolley ? (smVol.splitVolleyExtraArrows || 0) : 0);
      if (isSplitVolley && smVol.splitVolleyMiniRain) {
        this._splitVolleyCount = (this._splitVolleyCount || 0) + 1;
        if (this._splitVolleyCount % 3 === 0) {
          const aimPt = this._getAimWorldPoint(3.6, dir);
          this.groundZones.push({
            x: aimPt.x, y: aimPt.y, zoneType: 'barrage', radius: 2.4, duration: 2.0, maxDuration: 2.0,
            tickRate: 0.4, tickTimer: 0.05, color: '#34d399', dmg: Math.max(4, Math.round(baseAtk * 0.65)),
          });
          this._addFloatText(aimPt.x, aimPt.y - 0.9, 'MINI RAIN!', '#34d399');
        }
      }
      const spread = prim.spread || 0;
      const isArrow = prim.icon === 'arrow';
      const arrowStyle = isArrow ? resolveArrowStyleForEquipment(this.equipment) : null;
      if (prim.vfxStyle === 'bow_fan') {
        this._spawnRing(p.x + Math.cos(baseAngle) * 0.55, p.y + Math.sin(baseAngle) * 0.55, 1.35, '#4ade80', 0.22);
        this.slashes.push({
          x: p.x + Math.cos(baseAngle) * 0.55,
          y: p.y + Math.sin(baseAngle) * 0.55,
          angle: baseAngle,
          span: 1.05,
          radius: 1.95,
          color: '#86efac',
          slashStyle: 'bow_fan',
          life: 0.24,
          maxLife: 0.24,
        });
        for (let k = 0; k < 10; k++) {
          const a = baseAngle + Math.PI + (Math.random() - 0.5) * 1.15;
          this.particles.push({
            x: p.x,
            y: p.y,
            z: 0.35 + (k % 3) * 0.65,
            vx: Math.cos(a) * (1.8 + Math.random() * 2.0),
            vy: Math.sin(a) * (1.8 + Math.random() * 2.0),
            vz: 1.1 + Math.random() * 0.9,
            color: k % 3 === 0 ? '#fde047' : k % 2 === 0 ? '#86efac' : '#d6d3d1',
            life: 0.30,
          });
        }
      } else if (prim.isSnipe) {
        const mzX = p.x + Math.cos(baseAngle) * 0.72;
        const mzY = p.y + Math.sin(baseAngle) * 0.72;
        this._spawnRing(mzX, mzY, 1.35, '#fde047', 0.24);
        this._spawnRing(mzX, mzY, 0.75, '#ffffff', 0.16);
        for (let k = 0; k < 12; k++) {
          const spreadA = baseAngle + (Math.random() - 0.5) * 0.65;
          this.particles.push({
            x: mzX,
            y: mzY,
            z: 2.75 + (Math.random() - 0.5) * 0.35,
            vx: Math.cos(spreadA) * (3.2 + Math.random() * 3.5),
            vy: Math.sin(spreadA) * (3.2 + Math.random() * 3.5),
            vz: (Math.random() - 0.5) * 1.0,
            color: k % 3 === 0 ? '#ffffff' : k % 2 === 0 ? '#fde047' : '#4ade80',
            life: 0.24 + Math.random() * 0.10,
          });
        }
        this.cam.shake = Math.max(this.cam.shake, 4.5);
      } else if (prim.icon === 'dagger_venom' && spread >= Math.PI * 1.9) {
        // Razor Spray 360-degree emerald blade spin burst
        this._spawnRing(p.x, p.y, 2.35, '#4ade80', 0.28);
        this._spawnRing(p.x, p.y, 1.35, '#dcfce7', 0.20);
        for (let k = 0; k < 14; k++) {
          const a = (k / 14) * Math.PI * 2;
          this.particles.push({
            x: p.x + Math.cos(a) * 0.55,
            y: p.y + Math.sin(a) * 0.55,
            z: 2.55,
            vx: Math.cos(a) * 3.8,
            vy: Math.sin(a) * 3.8,
            vz: 1.6 + Math.random() * 1.2,
            color: k % 3 === 0 ? '#ffffff' : k % 2 === 0 ? '#4ade80' : '#16a34a',
            life: 0.26 + Math.random() * 0.12,
          });
        }
      }
      const iconName = prim.icon || 'bolt';
      const launchLead = isArrow
        ? 0.64
        : (iconName === 'axe' || iconName === 'axe_rending' || iconName === 'dagger' || iconName === 'dagger_venom' || iconName === 'avenging_shield')
          ? 0.54
          : 0.58;
      const launchZPx = isArrow
        ? 50
        : (iconName === 'axe' || iconName === 'axe_rending' || iconName === 'dagger' || iconName === 'dagger_venom' || iconName === 'avenging_shield')
          ? 48
          : 50;
      for (let i = 0; i < count; i++) {
        const frac = count === 1 ? 0 : i / (count - 1) - 0.5;
        const a = spread >= Math.PI * 1.9 ? (i / count) * Math.PI * 2 : baseAngle + frac * spread;
        const vx = Math.cos(a) * prim.speed;
        const vy = Math.sin(a) * prim.speed;
        const markProc =
          prim.markCenter && Math.abs(frac) <= 0.26
            ? { type: 'marked', chance: 1.0, duration: 5.5, label: 'MARKED' }
            : null;
        const isBoneSpear = iconName === 'bone_spear' || iconName === 'spear_bone' || prim.spawnCorpseOnKillOrBossCrit;
        const isRazorSpray = iconName === 'dagger_venom' && spread >= Math.PI * 1.9;
        const isSmiteBolt = iconName === 'smite' || iconName === 'holy_bolt';
        const isAvengingShield = iconName === 'avenging_shield';
        const isFrostLance = Boolean(prim.pierceChilled);
        const setOnHitStatus = (isRazorSpray && smVol.razorSprayDualAilment)
          ? 'bleed'
          : (isSmiteBolt && smVol.smiteAppliesBurn)
            ? 'burn'
            : null;
        this._spawnProjectile({
          owner: 'player',
          x: p.x + Math.cos(a) * launchLead,
          y: p.y + Math.sin(a) * launchLead,
          originX: p.x,
          originY: p.y,
          zPx: launchZPx,
          vx,
          vy,
          dmg: Math.round(
            (baseAtk * prim.dmgMult +
            (eff.int || 0) * (prim.intScale || 0) +
            (eff.def || 0) * (prim.defScale || 0)) * (isBoneSpear ? (smVol.boneSpearDmgMult || 1) : 1)
          ),
          icon: iconName,
          arrowSpriteKey: arrowStyle ? arrowStyle.key : null,
          color: prim.isSnipe ? '#fde047' : (arrowStyle ? arrowStyle.color : (prim.color || '#4cc2ff')),
          trailColor: prim.isSnipe ? '#4ade80' : (arrowStyle ? arrowStyle.trailColor : (prim.trailColor || prim.color)),
          proc: markProc || prim.proc || null,
          pullToCaster: prim.pullToCaster || 0,
          pierce: Boolean(prim.pierce) || (isBoneSpear && (smVol.boneSpearPierceAdd || 0) > 0),
          pierceCount: (prim.pierceCount || 0) + (isBoneSpear ? (smVol.boneSpearPierceAdd || 0) : 0),
          autoDetonateOnKill: Boolean(isBoneSpear && smVol.boneSpearAutoDetonate),
          pierceChilled: Boolean(prim.pierceChilled),
          critBonus: prim.critBonus || 0,
          snipeBonus: prim.snipeBonus || 0,
          hexManaRefund: prim.hexManaRefund || 0,
          conductBonus: prim.conductBonus || 0,
          conductExtraBounce: prim.conductExtraBounce || 0,
          burnBonus: prim.burnBonus || 0,
          poisonBonus: prim.poisonBonus || 0,
          slowOnHit: (prim.slowOnHit || 0) * (isFrostLance && smVol.frostChillExtra ? 1.5 : 1),
          onHitStatus: setOnHitStatus,
          onHitStatusDuration: setOnHitStatus === 'bleed' ? 4.0 : 3.5,
          piercePoisoned: Boolean(prim.piercePoisoned),
          poisonPierceMom: prim.poisonPierceMom || 0,
          soulMark: prim.soulMark || 0,
          shredBonus: prim.shredBonus || 0,
          spawnCorpseOnKillOrBossCrit: Boolean(prim.spawnCorpseOnKillOrBossCrit),
          tauntDuration: prim.tauntDuration || 0,
          shredDuration: prim.shredDuration || 0,
          shieldOnHitPct: prim.shieldOnHitPct || 0,
          stunOrShredBonus: prim.stunOrShredBonus || 0,
          isSnipe: Boolean(prim.isSnipe),
          kb: prim.kb ?? 2.2,
          chainBounce: (prim.chainBounce || 0) + (isAvengingShield ? (smVol.avengingShieldBouncesAdd || 0) : 0),
          hitIds: new Set(),
          life: prim.life || 1.0,
        });
      }
    } else if (prim.type === 'ground_zone') {
      let zx = p.x;
      let zy = p.y;
      if (prim.targetAim) {
        const aimWorld = this._getAimWorldPoint(3.2, dir);
        const dx = aimWorld.x - p.x;
        const dy = aimWorld.y - p.y;
        const d = Math.hypot(dx, dy);
        const maxRange = prim.maxRange || 5.5;
        const tx = d > maxRange ? p.x + (dx / d) * maxRange : aimWorld.x;
        const ty = d > maxRange ? p.y + (dy / d) * maxRange : aimWorld.y;
        const safe = this._resolveObstacles(tx, ty, 0.4);
        zx = safe.x;
        zy = safe.y;
      }

      const smGz = eff.setMods || {};
      const isDotZone = Boolean(prim.poisonDuration || prim.hexDuration);
      const gzDur = prim.duration * (isDotZone ? (smGz.dotDurationMult || 1) : 1);
      const gzBaseDmg = Math.round(
        (baseAtk * (prim.dmgMult || 0.5) +
        (eff.int || 0) * (prim.intScale || 0) +
        (eff.def || 0) * (prim.defScale || 0)) * (isDotZone ? (smGz.dotDmgMult || 1) : 1)
      );
      const gzDmg = (prim.zoneType === 'consecrate' && smGz.consecrateHolyPulse)
        ? Math.max(gzBaseDmg, Math.round((eff.int || 10) * 1.2))
        : gzBaseDmg;
      this.groundZones.push({
        x: zx,
        y: zy,
        zoneType: prim.zoneType,
        radius: prim.radius,
        duration: gzDur,
        maxDuration: gzDur,
        tickRate: prim.tickRate || 0.5,
        tickTimer: 0.05,
        color: prim.color,
        dmg: gzDmg,
        kb: prim.kb || 0,
        slow: Boolean(prim.slow),
        weaken: Boolean(prim.weaken),
        armorShred: Boolean(prim.armorShred),
        rootDuration: prim.rootDuration || 0,
        bleed: Boolean(prim.bleed),
        markDuration: prim.markDuration || 0,
        markedBonus: prim.markedBonus || 0,
        hexDuration: prim.hexDuration || 0,
        hexOrChillBonus: prim.hexOrChillBonus || 0,
        spreadHex: prim.spreadHex || 0,
        snareFocusOnPetHit: prim.snareFocusOnPetHit || 0,
        singleTrigger: Boolean(prim.singleTrigger),
        detonateAtEnd: Boolean(prim.detonateAtEnd),
        healPerTickPct: prim.healPerTickPct || 0,
        healMinionsPct: prim.healMinionsPct || 0,
        burnDuration: prim.burnDuration || 0,
        poisonDuration: prim.poisonDuration || 0,
        manaOnHitInside: prim.manaOnHitInside || 0,
        stealthDodge: Boolean(prim.stealthDodge),
        stealthLinger: prim.stealthLinger || 0,
      });
      if (prim.zoneType === 'snare') {
        this._spawnRing(zx, zy, prim.radius, '#2dd4bf', 0.34);
        this._spawnRing(zx, zy, prim.radius * 0.55, '#4ade80', 0.24);
        for (let k = 0; k < 4; k++) {
          const a = (k / 4) * Math.PI * 2 + 0.45;
          this.earthSpikes.push({
            x: zx + Math.cos(a) * (prim.radius * 0.62),
            y: zy + Math.sin(a) * (prim.radius * 0.62),
            scale: 0.92,
            life: 0.68,
            maxLife: 0.68,
            spriteKey: 'briar_thorn_spire',
          });
        }
        this._spawnParticles(zx, zy, '#5eead4', 10);
      } else if (prim.zoneType === 'trap') {
        this._spawnRing(zx, zy, prim.radius, '#f97316', 0.26);
        this._spawnParticles(zx, zy, '#fbbf24', 6);
      } else if (prim.zoneType === 'barrage') {
        this._spawnRing(zx, zy, prim.radius, '#4ade80', 0.34);
        this._spawnRing(zx, zy, prim.radius * 0.42, '#fde047', 0.26);
        this.earthSpikes.push({
          x: zx,
          y: zy,
          scale: 1.05,
          life: 0.46,
          maxLife: 0.46,
          spriteKey: 'hunters_mark_sigil',
          floatCrest: true,
          glowColor: 'rgba(74, 222, 128, 0.38)',
        });
      }
      this._addFloatText(zx, zy - 0.6, prim.label || 'ZONE', prim.color);
    } else if (prim.type === 'aura_ring') {
      if (prim.vfxStyle === 'warcry') {
        this._spawnRing(p.x, p.y, prim.radius, '#f59e0b', 0.44);
        this._spawnRing(p.x, p.y, prim.radius * 0.68, '#fde047', 0.32);
        this._spawnRing(p.x, p.y, prim.radius * 0.38, '#ffffff', 0.20);
        this.earthSpikes.push({
          x: p.x,
          y: p.y,
          scale: 1.15,
          life: 0.62,
          maxLife: 0.62,
          spriteKey: 'warcry_horn_crest',
          floatCrest: true,
          glowColor: 'rgba(245, 197, 66, 0.40)',
        });
        for (let k = 0; k < 18; k++) {
          const a = (k / 18) * Math.PI * 2;
          this.particles.push({
            x: p.x + Math.cos(a) * 0.72,
            y: p.y + Math.sin(a) * 0.72,
            z: 0.25,
            vx: Math.cos(a) * 3.8,
            vy: Math.sin(a) * 3.8,
            vz: 3.4 + Math.random() * 2.2,
            color: k % 3 === 0 ? '#ffffff' : k % 2 === 0 ? '#fef08a' : '#f59e0b',
            life: 0.42 + Math.random() * 0.16,
          });
        }
        if (this.partnerUnlocked && this.partner && this.partner.reviveTimer <= 0) {
          this.earthSpikes.push({
            x: this.partner.x,
            y: this.partner.y,
            scale: 0.86,
            life: 0.50,
            maxLife: 0.50,
            spriteKey: 'warcry_horn_crest',
            floatCrest: true,
            glowColor: 'rgba(245, 197, 66, 0.34)',
          });
          this._spawnRing(this.partner.x, this.partner.y, 1.45, '#fde047', 0.30);
        }
      } else if (prim.vfxStyle === 'iron_bastion') {
        this._spawnRing(p.x, p.y, 2.7, '#3b82f6', 0.38);
        this._spawnRing(p.x, p.y, 1.75, '#93c5fd', 0.28);
        this._spawnRing(p.x, p.y, 1.1, '#ffffff', 0.20);
        for (let k = 0; k < 16; k++) {
          const a = (k / 16) * Math.PI * 2;
          this.particles.push({
            x: p.x + Math.cos(a) * 0.9,
            y: p.y + Math.sin(a) * 0.9,
            z: 0.4,
            vx: Math.cos(a) * 2.0,
            vy: Math.sin(a) * 2.0,
            vz: 2.4 + Math.random() * 1.5,
            color: k % 3 === 0 ? '#ffffff' : k % 2 === 0 ? '#93c5fd' : '#64748b',
            life: 0.38 + Math.random() * 0.14,
          });
        }
      } else if (prim.vfxStyle === 'titan_grasp') {
        this._spawnRing(p.x, p.y, prim.radius, '#f59e0b', 0.42, true);
        this._spawnRing(p.x, p.y, prim.radius * 0.65, '#fde047', 0.30, true);
        this._spawnRing(p.x, p.y, prim.radius * 0.36, '#ffffff', 0.20);
        this.earthSpikes.push({
          x: p.x,
          y: p.y,
          scale: 1.25,
          life: 0.48,
          maxLife: 0.48,
          spriteKey: 'seismic_anvil_ring',
        });
        for (let k = 0; k < 6; k++) {
          const ang = (k / 6) * Math.PI * 2 + 0.3;
          const dist = prim.radius * 0.68;
          this.earthSpikes.push({
            x: p.x + Math.cos(ang) * dist,
            y: p.y + Math.sin(ang) * dist,
            scale: 0.85,
            life: 0.46,
            maxLife: 0.46,
          });
        }
        this._spawnParticles(p.x, p.y, '#f59e0b', 18);
      } else if (prim.vfxStyle === 'bloodlust') {
        this._spawnRing(p.x, p.y, 2.8, '#e11d48', 0.40);
        this._spawnRing(p.x, p.y, 1.7, '#fb7185', 0.28);
        this._spawnRing(p.x, p.y, 1.0, '#fff1f2', 0.18);
        this.earthSpikes.push({
          x: p.x,
          y: p.y,
          scale: 1.15,
          life: 0.62,
          maxLife: 0.62,
          spriteKey: 'bloodlust_fang_crest',
          floatCrest: true,
          glowColor: 'rgba(244, 63, 94, 0.46)',
        });
        for (let k = 0; k < 20; k++) {
          const a = (k / 20) * Math.PI * 2;
          this.particles.push({
            x: p.x + Math.cos(a) * 0.65,
            y: p.y + Math.sin(a) * 0.65,
            z: 0.2,
            vx: Math.cos(a) * 2.5,
            vy: Math.sin(a) * 2.5,
            vz: 3.6 + Math.random() * 2.4,
            color: k % 4 === 0 ? '#ffffff' : k % 3 === 0 ? '#fda4af' : '#e11d48',
            life: 0.44 + Math.random() * 0.18,
          });
        }
      } else if (prim.vfxStyle === 'beast_command') {
        this._spawnRing(p.x, p.y, 3.0, '#34d399', 0.42);
        this._spawnRing(p.x, p.y, 2.0, '#fde047', 0.30);
        this._spawnRing(p.x, p.y, 1.15, '#ffffff', 0.20);
        this.earthSpikes.push({
          x: p.x,
          y: p.y,
          scale: 1.12,
          life: 0.62,
          maxLife: 0.62,
          spriteKey: 'wild_hunt_crest',
          floatCrest: true,
          glowColor: 'rgba(52, 211, 153, 0.42)',
        });
        for (let k = 0; k < 18; k++) {
          const a = (k / 18) * Math.PI * 2;
          this.particles.push({
            x: p.x + Math.cos(a) * 0.68,
            y: p.y + Math.sin(a) * 0.68,
            z: 0.35,
            vx: Math.cos(a) * 2.3,
            vy: Math.sin(a) * 2.3,
            vz: 2.9 + Math.random() * 1.7,
            color: k % 3 === 0 ? '#ffffff' : k % 2 === 0 ? '#34d399' : '#fef08a',
            life: 0.44 + Math.random() * 0.14,
          });
        }
        if (this.partnerUnlocked && this.partner && this.partner.reviveTimer <= 0) {
          this.earthSpikes.push({
            x: this.partner.x,
            y: this.partner.y,
            scale: 1.02,
            life: 0.56,
            maxLife: 0.56,
            spriteKey: 'wild_hunt_crest',
            floatCrest: true,
            glowColor: 'rgba(253, 224, 71, 0.44)',
          });
          this.tethers.push({
            x1: p.x,
            y1: p.y,
            x2: this.partner.x,
            y2: this.partner.y,
            color: '#34d399',
            tetherStyle: 'soul_siphon',
            life: 0.46,
            maxLife: 0.46,
          });
        }
      } else if (prim.vfxStyle === 'hunting_pace') {
        this._spawnRing(p.x, p.y, 2.55, '#4ade80', 0.36);
        this._spawnRing(p.x, p.y, 1.55, '#fde047', 0.26);
        this._spawnRing(p.x, p.y, 0.95, '#ffffff', 0.18);
        this.earthSpikes.push({
          x: p.x,
          y: p.y,
          scale: 1.04,
          life: 0.54,
          maxLife: 0.54,
          spriteKey: 'wild_hunt_crest',
          floatCrest: true,
          glowColor: 'rgba(74, 222, 128, 0.40)',
        });
        for (let k = 0; k < 18; k++) {
          const a = (k / 18) * Math.PI * 2;
          this.particles.push({
            x: p.x + Math.cos(a) * 0.72,
            y: p.y + Math.sin(a) * 0.72,
            z: 0.4 + Math.random() * 0.4,
            vx: Math.cos(a) * 3.4,
            vy: Math.sin(a) * 3.4,
            vz: 1.8 + Math.random() * 1.2,
            color: k % 4 === 0 ? '#ffffff' : k % 3 === 0 ? '#fef08a' : '#4ade80',
            life: 0.36 + Math.random() * 0.14,
          });
        }
      } else if (prim.vfxStyle === 'familiars_pact') {
        this._spawnRing(p.x, p.y, 2.8, '#c084fc', 0.42);
        this._spawnRing(p.x, p.y, 1.85, '#e879f9', 0.30);
        this._spawnRing(p.x, p.y, 1.15, '#ffffff', 0.20);
        this.earthSpikes.push({
          x: p.x,
          y: p.y,
          scale: 1.12,
          life: 0.62,
          maxLife: 0.62,
          spriteKey: 'occult_cat_crest',
          floatCrest: true,
          glowColor: 'rgba(192, 132, 252, 0.42)',
        });
        for (let k = 0; k < 18; k++) {
          const a = (k / 18) * Math.PI * 2;
          this.particles.push({
            x: p.x + Math.cos(a) * 0.72,
            y: p.y + Math.sin(a) * 0.72,
            z: 0.35,
            vx: Math.cos(a) * 2.4,
            vy: Math.sin(a) * 2.4,
            vz: 2.8 + Math.random() * 1.6,
            color: k % 3 === 0 ? '#ffffff' : k % 2 === 0 ? '#e879f9' : '#a855f7',
            life: 0.42 + Math.random() * 0.16,
          });
        }
        if (this.partnerUnlocked && this.partner && this.partner.reviveTimer <= 0) {
          this.tethers.push({
            x1: p.x,
            y1: p.y,
            x2: this.partner.x,
            y2: this.partner.y,
            color: '#e879f9',
            style: 'arcane_pact',
            life: 0.48,
            maxLife: 0.48,
          });
          this.earthSpikes.push({
            x: this.partner.x,
            y: this.partner.y,
            scale: 0.94,
            life: 0.54,
            maxLife: 0.54,
            spriteKey: 'occult_cat_crest',
            floatCrest: true,
            glowColor: 'rgba(232, 121, 249, 0.40)',
          });
          this._spawnRing(this.partner.x, this.partner.y, 1.5, '#e879f9', 0.32);
        }
      } else if (prim.vfxStyle === 'ice_burst') {
        this._spawnRing(p.x, p.y, prim.radius, '#38bdf8', 0.44);
        this._spawnRing(p.x, p.y, prim.radius * 0.68, '#67e8f9', 0.34);
        this._spawnRing(p.x, p.y, prim.radius * 0.42, '#ffffff', 0.24);
        for (let k = 0; k < 8; k++) {
          const ang = (k / 8) * Math.PI * 2 + 0.2;
          const dist = prim.radius * (0.58 + (k % 2) * 0.26);
          this.earthSpikes.push({
            x: p.x + Math.cos(ang) * dist,
            y: p.y + Math.sin(ang) * dist,
            scale: k % 2 === 0 ? 1.18 : 0.88,
            life: 0.60,
            maxLife: 0.60,
            spriteKey: 'ice_spike',
          });
        }
        for (let k = 0; k < 20; k++) {
          const a = (k / 20) * Math.PI * 2;
          const spd = 2.6 + Math.random() * 3.4;
          this.particles.push({
            x: p.x + Math.cos(a) * 0.6,
            y: p.y + Math.sin(a) * 0.6,
            z: 0.3 + Math.random() * 0.35,
            vx: Math.cos(a) * spd,
            vy: Math.sin(a) * spd,
            vz: 2.2 + Math.random() * 1.8,
            color: k % 3 === 0 ? '#ffffff' : k % 2 === 0 ? '#a5f3fc' : '#38bdf8',
            life: 0.34 + Math.random() * 0.16,
          });
        }
      } else if (prim.vfxStyle === 'divine_blessing') {
        this.lightnings.push({
          x1: p.x,
          y1: p.y,
          x2: p.x,
          y2: p.y,
          skyBeam: true,
          color: '#fef08a',
          width: 18,
          life: 0.38,
          maxLife: 0.38,
        });
        this.earthSpikes.push({
          x: p.x,
          y: p.y,
          scale: 1.18,
          life: 0.62,
          maxLife: 0.62,
          spriteKey: 'sanctum_halo_crest',
          floatCrest: true,
          glowColor: 'rgba(186, 230, 253, 0.38)',
        });
        this._spawnRing(p.x, p.y, 2.7, '#fef08a', 0.40);
        this._spawnRing(p.x, p.y, 1.55, '#bae6fd', 0.28);
        for (let k = 0; k < 18; k++) {
          const a = (k / 18) * Math.PI * 2;
          this.particles.push({
            x: p.x + Math.cos(a) * 0.65,
            y: p.y + Math.sin(a) * 0.65,
            z: 0.35,
            vx: Math.cos(a) * 1.9,
            vy: Math.sin(a) * 1.9,
            vz: 3.0 + Math.random() * 1.8,
            color: k % 4 === 0 ? '#ffffff' : k % 3 === 0 ? '#bae6fd' : k % 2 === 0 ? '#fef08a' : '#f59e0b',
            life: 0.44 + Math.random() * 0.16,
          });
        }
        if (this.partnerUnlocked && this.partner && this.partner.reviveTimer <= 0) {
          this.tethers.push({
            x1: p.x,
            y1: p.y,
            x2: this.partner.x,
            y2: this.partner.y,
            color: '#fef08a',
            style: 'holy_ricochet',
            life: 0.48,
            maxLife: 0.48,
          });
          this.earthSpikes.push({
            x: this.partner.x,
            y: this.partner.y,
            scale: 0.92,
            life: 0.54,
            maxLife: 0.54,
            spriteKey: 'sanctum_halo_crest',
            floatCrest: true,
            glowColor: 'rgba(254, 240, 138, 0.36)',
          });
          this._spawnRing(this.partner.x, this.partner.y, 1.45, '#fef08a', 0.32);
        }
      } else if (prim.vfxStyle === 'sanctuary_aegis') {
        this._spawnRing(p.x, p.y, prim.radius, '#fef08a', 0.44);
        this._spawnRing(p.x, p.y, prim.radius * 0.68, '#bae6fd', 0.34);
        this._spawnRing(p.x, p.y, prim.radius * 0.42, '#ffffff', 0.24);
        // 4 cardinal cathedral flare pillars erupting around the Sanctuary Aegis blast
        for (let k = 0; k < 4; k++) {
          const ang = (k / 4) * Math.PI * 2 + Math.PI * 0.25;
          const dist = Math.min(2.05, prim.radius * 0.56);
          this.earthSpikes.push({
            x: p.x + Math.cos(ang) * dist,
            y: p.y + Math.sin(ang) * dist,
            scale: 0.88,
            life: 0.44,
            maxLife: 0.44,
            spriteKey: 'celestial_flare_pillar',
          });
        }
        for (let k = 0; k < 22; k++) {
          const a = (k / 22) * Math.PI * 2;
          this.particles.push({
            x: p.x + Math.cos(a) * 0.75,
            y: p.y + Math.sin(a) * 0.75,
            z: 0.4,
            vx: Math.cos(a) * 4.1,
            vy: Math.sin(a) * 4.1,
            vz: 2.4 + Math.random() * 1.5,
            color: k % 4 === 0 ? '#ffffff' : k % 3 === 0 ? '#bae6fd' : k % 2 === 0 ? '#fef08a' : '#f59e0b',
            life: 0.38 + Math.random() * 0.16,
          });
        }
        if (this.partnerUnlocked && this.partner && this.partner.reviveTimer <= 0) {
          this.tethers.push({
            x1: p.x,
            y1: p.y,
            x2: this.partner.x,
            y2: this.partner.y,
            color: '#fef08a',
            style: 'holy_ricochet',
            life: 0.44,
            maxLife: 0.44,
          });
          this._spawnRing(this.partner.x, this.partner.y, 1.35, '#bae6fd', 0.28);
        }
      } else if (prim.vfxStyle === 'oath_of_light') {
        this.lightnings.push({
          x1: p.x,
          y1: p.y,
          x2: p.x,
          y2: p.y,
          skyBeam: true,
          color: '#fde047',
          width: 18,
          life: 0.38,
          maxLife: 0.38,
        });
        this.earthSpikes.push({
          x: p.x,
          y: p.y,
          scale: 1.45,
          spriteKey: 'radiant_wing_crest',
          floatCrest: true,
          glowColor: 'rgba(253, 224, 71, 0.28)',
          life: 0.72,
          maxLife: 0.72,
        });
        this._spawnRing(p.x, p.y, prim.radius, '#fbbf24', 0.42);
        this._spawnRing(p.x, p.y, 1.85, '#fef9c3', 0.28);
        for (let k = 0; k < 18; k++) {
          const a = (k / 18) * Math.PI * 2;
          this.particles.push({
            x: p.x + Math.cos(a) * 0.7,
            y: p.y + Math.sin(a) * 0.7,
            z: 0.35,
            vx: Math.cos(a) * 2.5,
            vy: Math.sin(a) * 2.5,
            vz: 2.6 + Math.random() * 1.4,
            color: k % 3 === 0 ? '#ffffff' : k % 2 === 0 ? '#fde047' : '#f59e0b',
            life: 0.42 + Math.random() * 0.14,
          });
        }
      } else if (prim.vfxStyle === 'bastion_of_justice') {
        this._spawnRing(p.x, p.y, prim.radius, '#fbbf24', 0.48);
        this._spawnRing(p.x, p.y, prim.radius * 0.58, '#ffffff', 0.32);
        this.earthSpikes.push({
          x: p.x,
          y: p.y,
          scale: 1.55,
          spriteKey: 'radiant_wing_crest',
          floatCrest: true,
          glowColor: 'rgba(251, 191, 36, 0.30)',
          life: 0.78,
          maxLife: 0.78,
        });
        for (let k = 0; k < 4; k++) {
          const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
          this.earthSpikes.push({
            x: p.x + Math.cos(a) * 1.55,
            y: p.y + Math.sin(a) * 1.55,
            scale: 1.05,
            spriteKey: 'bastion_pillar_ward',
            life: 0.62,
            maxLife: 0.62,
          });
        }
        for (let k = 0; k < 22; k++) {
          const a = (k / 22) * Math.PI * 2;
          this.particles.push({
            x: p.x + Math.cos(a) * 0.85,
            y: p.y + Math.sin(a) * 0.85,
            z: 0.4,
            vx: Math.cos(a) * 3.8,
            vy: Math.sin(a) * 3.8,
            vz: 2.4 + Math.random() * 1.4,
            color: k % 3 === 0 ? '#ffffff' : k % 2 === 0 ? '#fde047' : '#d97706',
            life: 0.42 + Math.random() * 0.16,
          });
        }
      } else {
        this._spawnRing(p.x, p.y, prim.radius, prim.color, 0.45);
      }
      if (prim.shake) this.cam.shake = Math.max(this.cam.shake, prim.shake);

      if (prim.bonusManaPerEnemy > 0 && p.resourceState) {
        let nearbyCount = 0;
        for (const e of this.enemies) {
          if (Math.hypot(e.x - p.x, e.y - p.y) <= (prim.radius || 4.0) + 1.5) {
            nearbyCount++;
          }
        }
        const bonusMp = Math.min(6, nearbyCount) * prim.bonusManaPerEnemy;
        if (bonusMp > 0) {
          const gained = applySkillResource(p.resourceState, { manaGain: bonusMp }).gained;
          if (gained > 0) {
            this._syncPlayerResourceFields();
            this._addFloatText(p.x, p.y - 1.15, `+${Math.round(gained)} BONUS MP`, '#fde047');
          }
        }
      }

      // Taunt nearby enemies onto the Warrior (e.g. Rallying Roar)
      if (prim.tauntRadius) {
        const tauntDur = prim.tauntDuration || 4.0;
        for (const e of this.enemies) {
          const dist = Math.hypot(e.x - p.x, e.y - p.y);
          if (dist <= prim.tauntRadius + getEnemyHitRadius(e)) {
            e.tauntTarget = 'player';
            applyStatus(e, 'taunt', tauntDur);
            this._addFloatText(e.x, e.y - 0.9, 'TAUNTED', '#f5c542');
          }
        }
      }

      if (prim.bubbleDuration) {
        applyStatus(p, 'immunityBubble', prim.bubbleDuration);
        this._addFloatText(p.x, p.y - 1.0, prim.label || 'IMMUNITY!', '#fef08a');
      }

      let commandedPartner = false;
      if (prim.buffType) {
        p.activeBuffs[prim.buffType] = prim.duration;
        if (prim.healPct) {
          const heal = Math.round(p.maxHp * prim.healPct);
          p.hp = Math.min(p.maxHp, p.hp + heal);
          p.shield = Math.max(p.shield, Math.round(p.maxHp * (prim.shieldPct || 0.25)));
          this._addFloatText(p.x, p.y - 0.85, `+${heal} HP + SHIELD`, prim.color);
        } else if (prim.shieldPct) {
          const shieldAmt = Math.round(p.maxHp * prim.shieldPct);
          p.shield = Math.max(p.shield, shieldAmt);
          this._addFloatText(p.x, p.y - 0.85, prim.label || `+${shieldAmt} SHIELD`, prim.color);
        } else {
          this._addFloatText(p.x, p.y - 0.85, prim.label, prim.color);
        }

        if (prim.applyToPartner && this.partnerUnlocked && this.partner && this.partner.reviveTimer <= 0) {
          if (
            prim.buffType === 'beastCommand' ||
            prim.buffType === 'rally' ||
            prim.buffType === 'pace' ||
            prim.buffType === 'divineBlessing'
          ) {
            this._syncPartnerStats(false);
          }
          this._spawnRing(this.partner.x, this.partner.y, 1.5, prim.color, 0.4);
          if (prim.commandPetSignature) {
            commandedPartner = true;
            const aimWorld = this._getAimWorldPoint(3.5, dir);
            const cmdTarget =
              this.getLockedTarget() ||
              this._findNearestEnemy(aimWorld.x, aimWorld.y, 4.8) ||
              this._findNearestEnemy(p.x, p.y, 10.5);
            this.partner.forceSignature = true;
            this.partner.signatureCd = 0;
            if (cmdTarget) {
              this.partner.commandTarget = cmdTarget;
            }
          }
          if (prim.healPct) {
            const pHeal = Math.round(this.partner.maxHp * prim.healPct);
            this.partner.hp = Math.min(this.partner.maxHp, this.partner.hp + pHeal);
            this.partner.shield = Math.max(
              this.partner.shield,
              Math.round(this.partner.maxHp * (prim.shieldPct || 0.16))
            );
            this._addFloatText(
              this.partner.x,
              this.partner.y - 0.7,
              prim.commandPetSignature ? 'ATTACK!' : (prim.buffType === 'beastCommand' ? `+${pHeal} HP / EMPOWER` : prim.label),
              prim.commandPetSignature ? '#fef08a' : prim.color
            );
          } else if (prim.shieldPct) {
            const pShield = Math.round(this.partner.maxHp * (prim.shieldPct * 0.7));
            this.partner.shield = Math.max(this.partner.shield || 0, pShield);
            this._addFloatText(this.partner.x, this.partner.y - 0.7, `+${pShield} SHIELD`, prim.color);
          } else {
            this._addFloatText(this.partner.x, this.partner.y - 0.7, prim.label, prim.color);
          }
        }
      }

      if (prim.commandPetSignature && !commandedPartner && this.partnerUnlocked && this.partner && this.partner.reviveTimer <= 0) {
        const aimWorld = this._getAimWorldPoint(3.5, dir);
        const cmdTarget =
          this.getLockedTarget() ||
          this._findNearestEnemy(aimWorld.x, aimWorld.y, 5.2) ||
          this._findNearestEnemy(p.x, p.y, 10.5);
        this.partner.forceSignature = true;
        this.partner.signatureCd = 0;
        if (cmdTarget) {
          this.partner.commandTarget = cmdTarget;
        }
        this._spawnRing(this.partner.x, this.partner.y, 1.5, prim.color || '#fef08a', 0.36);
      }

      if (prim.orbitType) {
        if (prim.shieldPct && !prim.buffType) {
          const shieldAmt = Math.round(p.maxHp * prim.shieldPct);
          p.shield = Math.max(p.shield || 0, shieldAmt);
          this._spawnParticles(p.x, p.y, '#5eead4', 10);
        }
        const smOrb = eff.setMods || {};
        const isPillars = prim.orbitType === 'holy_pillars';
        const isHammers = prim.orbitType === 'blessed_hammers';
        p.orbitBuff = {
          type: prim.orbitType,
          count: (prim.orbitCount || 3) + (isPillars ? (smOrb.holyPillarsExtra || 0) : 0),
          radius: prim.radius,
          duration: prim.duration,
          maxDuration: prim.duration,
          dmg: Math.round(
            (baseAtk * (prim.dmgMult || 0.75) +
            (eff.int || 0) * (prim.intScale || 0) +
            (eff.def || 0) * (prim.defScale || 0)) * (isHammers ? (smOrb.hammersDmgMult || 1) : 1)
          ),
          speedMult: isHammers ? (smOrb.hammersSpeedMult || 1) : 1,
          burnDuration: prim.orbitBurn || 0,
          burnBonus: prim.orbitBurnBonus || 0,
          healVsShredPct: prim.orbitHealVsShredPct || 0,
          kb: prim.kb || 2.5,
          color: prim.color,
          hitTick: 0,
        };
        const orbitLabel = prim.shieldPct && !prim.buffType
          ? `${prim.label} (+${Math.round(p.maxHp * prim.shieldPct)} SHD)`
          : prim.label;
        this._addFloatText(p.x, p.y - 0.85, orbitLabel, prim.color);
      }

      if (prim.dmgMult && !prim.orbitType) {
        this._spawnParticles(p.x, p.y, prim.color, 14);
        const ringDmg = Math.round(
          baseAtk * prim.dmgMult +
          (eff.int || 0) * (prim.intScale || 0) +
          (eff.def || 0) * (prim.defScale || 0)
        );
        if (prim.proc?.type === 'chill') {
          // Ice Burst: radial jagged cyan icicle shard sprites
          for (let k = 0; k < 8; k++) {
            const a = (k / 8) * Math.PI * 2;
            this._spawnProjectile({
              owner: 'player',
              x: p.x + Math.cos(a) * 0.50,
              y: p.y + Math.sin(a) * 0.50,
              originX: p.x,
              originY: p.y,
              zPx: 46,
              vx: Math.cos(a) * 9.6,
              vy: Math.sin(a) * 9.6,
              dmg: Math.round(baseAtk * 0.45 + (eff.int || 0) * (prim.intScale || 0) * 0.3),
              icon: 'icicle',
              color: '#6ce3ff',
              trailColor: '#cffafe',
              proc: prim.proc,
              life: 0.40,
            });
          }
        }
        for (let i = this.enemies.length - 1; i >= 0; i--) {
          const e = this.enemies[i];
          const dx = e.x - p.x;
          const dy = e.y - p.y;
          const dist = Math.hypot(dx, dy) || 0.01;
          if (dist <= prim.radius + getEnemyHitRadius(e)) {
            const wasPreppedForFreeze =
              prim.freezeIfChilledOrHexed > 0 &&
              ((e.chillTimer || 0) > 0 || (e.hexedTimer || 0) > 0);
            this._dealDamageToEnemy(
              e,
              ringDmg,
              eff.crit,
              prim.proc ? [prim.proc] : p.procs,
              dx / dist,
              dy / dist,
              prim.kb ?? 4.0,
              true
            );
            if (wasPreppedForFreeze && e.hp > 0) {
              const stunRes = applyStunWithDR(e, prim.freezeIfChilledOrHexed, this.time);
              if (stunRes.applied) {
                this._addFloatText(e.x, e.y - 1.15, 'FROZEN!', '#cffafe');
                this._spawnRing(e.x, e.y, 1.15, '#a5f3fc', 0.30);
                this.earthSpikes.push({
                  x: e.x,
                  y: e.y,
                  scale: 0.96,
                  life: 0.38,
                  maxLife: 0.38,
                  spriteKey: 'frost_crystal_crown',
                  floatCrest: true,
                  glowColor: 'rgba(103, 232, 249, 0.46)',
                });
                this._spawnParticles(e.x, e.y, '#a5f3fc', 10);
              }
            }
            if (prim.pullStrength && e.hp > 0 && dist > 1.05) {
              const pullStep = Math.min(prim.pullStrength, Math.max(0, dist - 1.05));
              const pulled = this._resolveObstacles(
                e.x - (dx / dist) * pullStep,
                e.y - (dy / dist) * pullStep,
                0.35
              );
              this.tethers.push({
                x1: p.x,
                y1: p.y,
                x2: e.x,
                y2: e.y,
                color: prim.color || '#f59e0b',
                life: 0.22,
                maxLife: 0.22,
              });
              e.x = pulled.x;
              e.y = pulled.y;
            }
          }
        }
        this._damageObstaclesInRadius(p.x, p.y, prim.radius + 0.45, Math.round(baseAtk * prim.dmgMult));
      }
    } else if (prim.type === 'direct_heal') {
      const smHeal = eff.setMods || {};
      const { heal: rawHeal, isCrit } = computeDirectHeal({
        baseHeal: prim.baseHeal ?? 24,
        int: eff.int ?? 0,
        healScale: prim.intScale ?? 1.6,
        critChance: eff.crit ?? p.crit ?? 0,
        critDmg: eff.critDmg ?? p.critDmg ?? 1.7,
        isCritRoll: Math.random(),
      });
      const heal = Math.round(rawHeal * (smHeal.healMult || 1));
      const canOverheal = Boolean(prim.overhealToShield || (smHeal.overhealShieldCapPct || 0) > 0);
      const overheal = canOverheal ? Math.max(0, p.hp + heal - p.maxHp) : 0;
      p.hp = Math.min(p.maxHp, p.hp + heal);
      if (overheal > 0) {
        const capPct = Math.max(0.45 * (prim.overhealToShield ? 1 : 0), smHeal.overhealShieldCapPct || 0);
        const shieldCap = Math.round(p.maxHp * capPct);
        p.shield = Math.min(shieldCap, (p.shield || 0) + overheal);
      }
      this.lightnings.push({
        x1: p.x,
        y1: p.y,
        x2: p.x,
        y2: p.y,
        skyBeam: true,
        color: '#fef08a',
        width: 12,
        life: 0.28,
        maxLife: 0.28,
      });
      this.earthSpikes.push({
        x: p.x,
        y: p.y,
        scale: 1.05,
        life: 0.54,
        maxLife: 0.54,
        spriteKey: 'mend_cross_mote',
        floatCrest: true,
        glowColor: overheal > 0 ? 'rgba(134, 239, 172, 0.44)' : 'rgba(254, 240, 138, 0.38)',
      });
      this._spawnRing(p.x, p.y, prim.pulseRadius || prim.radius || 3.2, prim.color || '#fde047', 0.42);
      this._spawnRing(p.x, p.y, (prim.pulseRadius || prim.radius || 3.2) * 0.52, overheal > 0 ? '#86efac' : '#ffffff', 0.28);
      const mendParticles = overheal > 0 ? 16 : 12;
      for (let k = 0; k < mendParticles; k++) {
        const a = (k / mendParticles) * Math.PI * 2;
        this.particles.push({
          x: p.x + Math.cos(a) * 0.58,
          y: p.y + Math.sin(a) * 0.58,
          z: 0.3,
          vx: Math.cos(a) * 1.55,
          vy: Math.sin(a) * 1.55,
          vz: 2.8 + Math.random() * 1.6,
          color: k % 3 === 0 ? '#ffffff' : k % 2 === 0 ? '#86efac' : '#fde047',
          life: 0.38 + Math.random() * 0.16,
        });
      }
      const healLabel =
        overheal > 0
          ? `+${heal} HP (+${overheal} SHD)${isCrit ? '!' : ''}`
          : `+${heal} HP${isCrit ? '!' : ''}`;
      this._addFloatText(p.x, p.y - 0.85, healLabel, prim.color || '#fde047');

      if (prim.applyToPartner && this.partnerUnlocked && this.partner && this.partner.reviveTimer <= 0) {
        const pOver = prim.overhealToShield ? Math.max(0, this.partner.hp + heal - this.partner.maxHp) : 0;
        this.partner.hp = Math.min(this.partner.maxHp, this.partner.hp + heal);
        if (pOver > 0) {
          this.partner.shield = Math.min(Math.round(this.partner.maxHp * 0.4), (this.partner.shield || 0) + pOver);
        }
        this.tethers.push({
          x1: p.x,
          y1: p.y,
          x2: this.partner.x,
          y2: this.partner.y,
          color: '#fef08a',
          style: 'holy_ricochet',
          life: 0.42,
          maxLife: 0.42,
        });
        this.earthSpikes.push({
          x: this.partner.x,
          y: this.partner.y,
          scale: 0.85,
          life: 0.48,
          maxLife: 0.48,
          spriteKey: 'mend_cross_mote',
          floatCrest: true,
          glowColor: 'rgba(134, 239, 172, 0.38)',
        });
        this._spawnRing(this.partner.x, this.partner.y, 1.55, prim.color || '#fde047', 0.4);
        this._addFloatText(this.partner.x, this.partner.y - 0.7, `+${heal} HP${isCrit ? '!' : ''}`, prim.color || '#fde047');
      }

      if (prim.pulseRadius && prim.pulseDmgMult) {
        const pulseDmg = Math.round(baseAtk * prim.pulseDmgMult + (eff.int || 0) * (prim.pulseIntScale || 0));
        for (let i = this.enemies.length - 1; i >= 0; i--) {
          const e = this.enemies[i];
          const dx = e.x - p.x;
          const dy = e.y - p.y;
          const dist = Math.hypot(dx, dy) || 0.01;
          if (dist <= prim.pulseRadius + getEnemyHitRadius(e)) {
            this._dealDamageToEnemy(e, pulseDmg, eff.crit, p.procs, dx / dist, dy / dist, prim.pulseKb ?? 4.2, true);
          }
        }
        this._damageObstaclesInRadius(p.x, p.y, prim.pulseRadius + 0.3, pulseDmg);
      }
    } else if (prim.type === 'single_target_buff') {
      let target = p;
      if (this.partnerUnlocked && this.partner && this.partner.reviveTimer <= 0) {
        const aimWorld = this._getAimWorldPoint(3.2, dir);
        const distToPartner = Math.hypot(aimWorld.x - this.partner.x, aimWorld.y - this.partner.y);
        const distToPlayer = Math.hypot(aimWorld.x - p.x, aimWorld.y - p.y);
        if (distToPartner <= 1.8 && distToPartner < distToPlayer) {
          target = this.partner;
        }
      }
      applyStatus(target, prim.buffType || 'divineBlessing', prim.duration ?? 8.0);
      this._spawnRing(target.x, target.y, prim.radius || 2.2, prim.color || '#f5c542', 0.45);
      this._addFloatText(target.x, target.y - 0.85, prim.label || '+10% ALL STATS', prim.color || '#f5c542');
    } else if (prim.type === 'summon_or_detonate') {
      if (prim.mode === 'summon_skeleton') {
        const aimWorld = this._getAimWorldPoint(2.6, dir);
        const corpse =
          this._findNearestCorpse(aimWorld.x, aimWorld.y, Math.min(prim.range || 7.5, 4.5)) ||
          this._findNearestCorpse(p.x, p.y, prim.range || 7.5);
        const maxRegular = prim.maxMinions || 5;

        if (corpse) {
          const cx = corpse.x;
          const cy = corpse.y;
          this.corpses.splice(this.corpses.indexOf(corpse), 1);

          const count = prim.raiseCountWithCorpse || 2;
          const roles = count >= 2 ? ['vanguard', 'archer'] : ['vanguard'];
          for (let rIdx = 0; rIdx < roles.length; rIdx++) {
            const ang = rIdx === 0 ? 0 : Math.PI;
            const ox = count >= 2 ? Math.cos(ang) * 0.55 : 0;
            const oy = count >= 2 ? Math.sin(ang) * 0.55 : 0;
            const sk = this._spawnSkeletonMinion(cx + ox, cy + oy, roles[rIdx], eff, { maxMinions: maxRegular });
            this._spawnRing(sk.x, sk.y, 1.35, prim.color || '#2dd4bf', 0.36);
            this._spawnRing(sk.x, sk.y, 0.72, '#e2e8f0', 0.24);
            this._spawnParticles(sk.x, sk.y, rIdx === 0 ? '#e2e8f0' : '#5eead4', 10);
            this.earthSpikes.push({
              x: sk.x + (rIdx === 0 ? -0.22 : 0.22),
              y: sk.y + 0.14,
              scale: 0.92,
              spriteKey: 'bone_grave_spike',
              life: 0.44,
              maxLife: 0.44,
            });
            this.tethers.push({ x1: p.x, y1: p.y, x2: sk.x, y2: sk.y, color: '#2dd4bf', style: 'soul_siphon', life: 0.38, maxLife: 0.38 });
          }
          this._addFloatText(cx, cy - 0.8, count >= 2 ? 'LEGION RAISED!' : 'SKELETON RAISED', '#5eead4');
        } else if (prim.allowGraveFallback) {
          const tx = p.x + dir.x * 2.2;
          const ty = p.y + dir.y * 2.2;
          const sk = this._spawnSkeletonMinion(tx, ty, 'vanguard', eff, { maxMinions: maxRegular });
          this._spawnRing(sk.x, sk.y, 1.4, '#2dd4bf', 0.38);
          this._spawnRing(sk.x, sk.y, 0.75, '#e2e8f0', 0.24);
          this._spawnParticles(sk.x, sk.y, '#94a3b8', 12);
          this._spawnParticles(sk.x, sk.y, '#2dd4bf', 8);
          this.earthSpikes.push({
            x: sk.x,
            y: sk.y + 0.16,
            scale: 1.0,
            spriteKey: 'bone_grave_spike',
            life: 0.46,
            maxLife: 0.46,
          });
          this.tethers.push({ x1: p.x, y1: p.y, x2: sk.x, y2: sk.y, color: '#2dd4bf', style: 'soul_siphon', life: 0.38, maxLife: 0.38 });
          this._addFloatText(sk.x, sk.y - 0.8, 'GRAVE RISEN!', '#2dd4bf');
        } else {
          return;
        }
      } else if (prim.mode === 'summon_colossus') {
        const aimWorld = this._getAimWorldPoint(3.0, dir);
        const corpse =
          this._findNearestCorpse(aimWorld.x, aimWorld.y, Math.min(prim.range || 6.5, 4.5)) ||
          this._findNearestCorpse(p.x, p.y, prim.range || 6.5);
        let sx = p.x + dir.x * 2.4;
        let sy = p.y + dir.y * 2.4;
        let empowered = false;
        if (corpse) {
          sx = corpse.x;
          sy = corpse.y;
          this.corpses.splice(this.corpses.indexOf(corpse), 1);
          empowered = true;
        } else {
          const dx = aimWorld.x - p.x;
          const dy = aimWorld.y - p.y;
          const dist = Math.hypot(dx, dy);
          const cap = Math.min(dist, prim.range || 6.5);
          if (dist > 0.2) {
            sx = p.x + (dx / dist) * cap;
            sy = p.y + (dy / dist) * cap;
          }
        }
        const col = this._spawnSkeletonMinion(sx, sy, 'colossus', eff, {
          duration: prim.duration || 22,
          empowered,
        });
        this._spawnRing(col.x, col.y, empowered ? 3.2 : 2.4, '#2dd4bf', 0.48);
        this._spawnRing(col.x, col.y, 1.5, '#e2e8f0', 0.30);
        this._spawnParticles(col.x, col.y, '#5eead4', 20);
        this._spawnParticles(col.x, col.y, '#e2e8f0', 14);
        for (let k = 0; k < 4; k++) {
          const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
          const rSp = empowered ? 1.15 : 0.9;
          this.earthSpikes.push({
            x: col.x + Math.cos(a) * rSp,
            y: col.y + Math.sin(a) * rSp,
            scale: empowered ? 1.25 : 1.05,
            spriteKey: 'bone_grave_spike',
            life: 0.62,
            maxLife: 0.62,
          });
        }
        this.tethers.push({ x1: p.x, y1: p.y, x2: col.x, y2: col.y, color: '#5eead4', style: 'soul_siphon', life: 0.48, maxLife: 0.48 });
        this.cam.shake = Math.max(this.cam.shake, empowered ? 6.5 : 4.5);

        // Landing shockwave taunts & damages nearby foes (stronger if corpse-empowered)
        const slamR = empowered ? 3.2 : 2.3;
        const slamDmg = Math.round((baseAtk * (empowered ? 1.35 : 0.75)) + (eff.int || 0) * (empowered ? 0.85 : 0.45));
        for (let i = this.enemies.length - 1; i >= 0; i--) {
          const e = this.enemies[i];
          const dx = e.x - col.x;
          const dy = e.y - col.y;
          const d = Math.hypot(dx, dy) || 0.01;
          if (d <= slamR + getEnemyHitRadius(e)) {
            this._dealDamageToEnemy(e, slamDmg, eff.crit, [], dx / d, dy / d, 3.2, true);
            if (e.hp > 0) {
              e.tauntTarget = 'minion';
              applyStatus(e, 'taunt', 4.0);
              applyStatus(e, 'shred', 4.5);
            }
          }
        }
        this._addFloatText(col.x, col.y - 1.15, empowered ? 'EMPOWERED COLOSSUS!' : 'BONE COLOSSUS!', '#5eead4');
      } else if (prim.mode === 'marrow_detonate') {
        const aimWorld = this._getAimWorldPoint(3.8, dir);
        const maxRange = prim.range || 8.8;
        let corpse = null;
        let bestAimD = Infinity;
        for (const c of this.corpses) {
          if (Math.hypot(c.x - p.x, c.y - p.y) > maxRange) continue;
          const ad = Math.hypot(c.x - aimWorld.x, c.y - aimWorld.y);
          if (ad < bestAimD) {
            bestAimD = ad;
            corpse = c;
          }
        }
        if (!corpse) corpse = this._findNearestCorpse(p.x, p.y, maxRange);

        let minion = null;
        if (!corpse) {
          // Prefer sacrificing a regular skeleton before the Bone Colossus
          let bestM = Infinity;
          for (const m of this.minions) {
            if (Math.hypot(m.x - p.x, m.y - p.y) > maxRange) continue;
            const score = Math.hypot(m.x - aimWorld.x, m.y - aimWorld.y) + (m.isColossus ? 100 : 0);
            if (score < bestM) {
              bestM = score;
              minion = m;
            }
          }
        }
        const target = corpse || minion;
        if (!target) return;

        const tx = target.x;
        const ty = target.y;
        if (corpse) this.corpses.splice(this.corpses.indexOf(corpse), 1);
        else if (minion) this.minions.splice(this.minions.indexOf(minion), 1);

        const blastDmg = Math.round(baseAtk * (prim.dmgMult || 2.65) + (eff.int || 0) * (prim.intScale || 1.45));
        this.tethers.push({ x1: p.x, y1: p.y, x2: tx, y2: ty, color: '#ef4444', style: 'blood_chain', life: 0.32, maxLife: 0.32 });
        this._triggerExplosion(tx, ty, prim.radius, blastDmg, prim.kb, '#dc2626', prim.shake, {
          shredBonus: prim.shredBonus || 0,
        });
        this._spawnParticles(tx, ty, '#e2e8f0', 12);
        for (let k = 0; k < 3; k++) {
          const a = (k / 3) * Math.PI * 2 + 0.35;
          this.earthSpikes.push({
            x: tx + Math.cos(a) * 0.72,
            y: ty + Math.sin(a) * 0.72,
            scale: k === 0 ? 1.15 : 0.92,
            spriteKey: 'marrow_spike',
            life: 0.52,
            maxLife: 0.52,
          });
        }
        this._addFloatText(tx, ty - 0.95, 'MARROW DETONATION!', '#f87171');

        // Chain-detonate 1 nearby corpse for 75% blast damage
        let chainsLeft = prim.chainCorpseCount || 0;
        let lastX = tx;
        let lastY = ty;
        while (chainsLeft > 0) {
          const chainCorpse = this._findNearestCorpse(lastX, lastY, 4.6);
          if (!chainCorpse) break;
          const cx = chainCorpse.x;
          const cy = chainCorpse.y;
          this.corpses.splice(this.corpses.indexOf(chainCorpse), 1);
          this.tethers.push({ x1: lastX, y1: lastY, x2: cx, y2: cy, color: '#f87171', style: 'blood_chain', life: 0.34, maxLife: 0.34 });
          this._triggerExplosion(cx, cy, prim.radius * 0.85, Math.round(blastDmg * 0.75), prim.kb * 0.8, '#dc2626', 6, {
            shredBonus: prim.shredBonus || 0,
          });
          this._spawnParticles(cx, cy, '#f1f5f9', 8);
          for (let k = 0; k < 2; k++) {
            const a = k * Math.PI + 0.5;
            this.earthSpikes.push({
              x: cx + Math.cos(a) * 0.58,
              y: cy + Math.sin(a) * 0.58,
              scale: 0.95,
              spriteKey: 'marrow_spike',
              life: 0.46,
              maxLife: 0.46,
            });
          }
          this._addFloatText(cx, cy - 0.95, 'CHAIN MARROW!', '#fca5a5');
          lastX = cx;
          lastY = cy;
          chainsLeft--;
        }

        // Raise a Bone Vanguard from the detonation if running low on skeletons
        if (prim.raiseIfUnderMinions > 0 && this.minions.filter((m) => !m.isColossus).length < prim.raiseIfUnderMinions) {
          const sk = this._spawnSkeletonMinion(tx, ty, 'vanguard', eff, { maxMinions: 5 });
          this._spawnRing(sk.x, sk.y, 1.25, '#2dd4bf', 0.34);
          this.earthSpikes.push({
            x: sk.x,
            y: sk.y + 0.14,
            scale: 0.9,
            spriteKey: 'bone_grave_spike',
            life: 0.42,
            maxLife: 0.42,
          });
          this._addFloatText(sk.x, sk.y - 0.65, 'RISEN!', '#5eead4');
        }
      } else if (prim.mode === 'detonate') {
        const cx = p.x + dir.x * (prim.offsetForward || 1.2);
        const cy = p.y + dir.y * (prim.offsetForward || 1.2);
        this._spawnRing(cx, cy, prim.radius, prim.color, 0.36);
        this._spawnParticles(cx, cy, prim.color, prim.particles || 12);
        if (prim.vfxStyle === 'earth_eruption') {
          this._spawnRing(cx, cy, prim.radius * 0.64, '#fef08a', 0.30);
          this._spawnRing(cx, cy, prim.radius * 0.36, '#ffffff', 0.20);
          this.earthSpikes.push({
            x: cx,
            y: cy,
            scale: 1.32,
            life: 0.64,
            maxLife: 0.64,
            spriteKey: 'seismic_anvil_ring',
          });
          const aimAng = Math.atan2(dir.y, dir.x);
          for (let k = 0; k < 6; k++) {
            const ang = aimAng + ((k / 5) - 0.5) * 1.65;
            const dist = k === 2 || k === 3 ? 0.65 : 1.15 + (k % 2) * 0.65;
            this.earthSpikes.push({
              x: cx + Math.cos(ang) * dist,
              y: cy + Math.sin(ang) * dist,
              scale: k === 2 || k === 3 ? 1.22 : 0.88 + Math.random() * 0.25,
              life: 0.64,
              maxLife: 0.64,
            });
          }
          for (let k = 0; k < 14; k++) {
            const a = Math.random() * Math.PI * 2;
            const spd = 2.0 + Math.random() * 3.4;
            this.particles.push({
              x: cx,
              y: cy,
              z: 0.25,
              vx: Math.cos(a) * spd,
              vy: Math.sin(a) * spd,
              vz: 3.4 + Math.random() * 2.6,
              color: k % 3 === 0 ? '#fde047' : k % 2 === 0 ? '#f59e0b' : '#78716c',
              life: 0.44 + Math.random() * 0.2,
            });
          }
        }
        if (prim.dmgMult) {
          const detDmg = Math.round(baseAtk * prim.dmgMult + (eff.def || 0) * (prim.defScale || 0));
          for (let i = this.enemies.length - 1; i >= 0; i--) {
            const e = this.enemies[i];
            const dx = e.x - cx;
            const dy = e.y - cy;
            const dist = Math.hypot(dx, dy) || 0.01;
            if (dist <= prim.radius + getEnemyHitRadius(e)) {
              this._dealDamageToEnemy(e, detDmg, eff.crit, p.procs, dx / dist, dy / dist, prim.kb || 1.2, true);
            }
          }
          this._damageObstaclesInRadius(cx, cy, prim.radius + 0.35, detDmg);
        }
      }
    } else if (prim.type === 'multi_slash') {
      p.multiSlashQueue = {
        remaining: (prim.hits || 4) + (eff.setMods?.deadlyStrikesExtraTargets || 0),
        timer: 0,
        radius: prim.radius,
        dmg: Math.round(baseAtk * prim.dmgMult),
        crit: eff.crit,
        bleedOrStealthBonus: prim.bleedOrStealthBonus || 0,
        applyBleed: prim.applyBleed || 0,
        killMomentumRefund: prim.killMomentumRefund || 0,
        slashStyle: prim.slashStyle || 'shadow_cross',
        wasStealthed: (p.stealthTimer || 0) > 0,
        color: prim.color,
      };
    } else if (prim.type === 'pack_hunt') {
      const aimWorld = this._getAimWorldPoint(3.6, dir);
      const dxA = aimWorld.x - p.x;
      const dyA = aimWorld.y - p.y;
      const dA = Math.hypot(dxA, dyA);
      const maxRange = prim.maxRange || 5.8;
      const rawTx = dA > maxRange ? p.x + (dxA / dA) * maxRange : aimWorld.x;
      const rawTy = dA > maxRange ? p.y + (dyA / dA) * maxRange : aimWorld.y;
      const safe = this._resolveObstacles(rawTx, rawTy, 0.45);
      const tx = safe.x;
      const ty = safe.y;
      const petKey = this.partnerDef?.petKey || 'wolf';
      const radius = prim.radius || 3.2;

      if (eff.setMods?.packHuntSpectralWolves) {
        for (let w = 0; w < 2; w++) {
          const ang = w * Math.PI;
          const sk = this._spawnSkeletonMinion(tx + Math.cos(ang) * 0.9, ty + Math.sin(ang) * 0.9, { role: 'melee', maxMinions: 8 });
          if (sk) {
            sk.life = Math.min(sk.life || 6.0, 6.0);
            sk.atk = Math.max(4, Math.round((eff.atk || 10) * 0.75));
          }
        }
        this._addFloatText(tx, ty - 1.1, 'SPECTRAL WOLVES!', '#34d399');
      }

      if (this.partnerUnlocked && this.partner && this.partner.reviveTimer <= 0) {
        this.tethers.push({
          x1: this.partner.x,
          y1: this.partner.y,
          x2: tx,
          y2: ty,
          color: petKey === 'falcon' ? '#38bdf8' : petKey === 'bear' ? '#f59e0b' : '#34d399',
          tetherStyle: 'soul_siphon',
          life: 0.36,
          maxLife: 0.36,
        });
      }

      if (petKey === 'falcon') {
        this._spawnRing(tx, ty, radius, '#38bdf8', 0.46);
        this._spawnRing(tx, ty, radius * 0.65, '#34d399', 0.32);
        this._spawnRing(tx, ty, radius * 0.32, '#ffffff', 0.20);
        this.earthSpikes.push({
          x: tx,
          y: ty,
          scale: 1.15,
          life: 0.50,
          maxLife: 0.50,
          spriteKey: 'primal_fang_crest',
          floatCrest: true,
          glowColor: 'rgba(56, 189, 248, 0.46)',
        });
        for (let k = 0; k < 4; k++) {
          const ang = (k / 4) * Math.PI * 2 + 0.35;
          this.slashes.push({
            x: tx + Math.cos(ang) * 0.6,
            y: ty + Math.sin(ang) * 0.6,
            angle: ang,
            span: 1.55,
            radius: radius * 0.88,
            color: '#38bdf8',
            slashStyle: 'pack_claw',
            life: 0.32 + k * 0.04,
            maxLife: 0.32 + k * 0.04,
          });
        }
        this._spawnParticles(tx, ty, '#7dd3fc', 20);
        this._addFloatText(tx, ty - 0.9, 'TALON STORM!', '#38bdf8');
      } else if (petKey === 'bear') {
        this._spawnRing(tx, ty, radius, '#f59e0b', 0.48);
        this._spawnRing(tx, ty, radius * 0.62, '#34d399', 0.32);
        this._spawnRing(tx, ty, radius * 0.32, '#fef08a', 0.22);
        this.earthSpikes.push({
          x: tx,
          y: ty,
          scale: 1.18,
          life: 0.52,
          maxLife: 0.52,
          spriteKey: 'primal_fang_crest',
          floatCrest: true,
          glowColor: 'rgba(245, 158, 11, 0.48)',
        });
        for (let k = 0; k < 5; k++) {
          const ang = (k / 5) * Math.PI * 2 + 0.4;
          this.earthSpikes.push({
            x: tx + Math.cos(ang) * (0.85 + (k % 2) * 0.65),
            y: ty + Math.sin(ang) * (0.85 + (k % 2) * 0.65),
            scale: k === 0 ? 1.28 : 1.0,
            life: 0.66,
            maxLife: 0.66,
            spriteKey: k % 2 === 0 ? 'earth_spike' : 'briar_thorn_spire',
          });
        }
        this._spawnParticles(tx, ty, '#fbbf24', 20);
        this._addFloatText(tx, ty - 0.9, 'PRIMAL MAUL!', '#fbbf24');
      } else {
        this._spawnRing(tx, ty, radius, '#34d399', 0.46);
        this._spawnRing(tx, ty, radius * 0.65, '#fb7185', 0.32);
        this._spawnRing(tx, ty, radius * 0.34, '#ffffff', 0.20);
        this.earthSpikes.push({
          x: tx,
          y: ty,
          scale: 1.16,
          life: 0.52,
          maxLife: 0.52,
          spriteKey: 'primal_fang_crest',
          floatCrest: true,
          glowColor: 'rgba(52, 211, 153, 0.48)',
        });
        for (let k = 0; k < 4; k++) {
          const ang = (k / 4) * Math.PI * 2 + 0.25;
          this.slashes.push({
            x: tx + Math.cos(ang) * 0.62,
            y: ty + Math.sin(ang) * 0.62,
            angle: ang,
            span: 1.5,
            radius: radius * 0.92,
            color: k % 2 === 0 ? '#34d399' : '#fb7185',
            slashStyle: 'pack_claw',
            life: 0.30 + k * 0.04,
            maxLife: 0.30 + k * 0.04,
          });
        }
        this._spawnParticles(tx, ty, '#34d399', 20);
        this._addFloatText(tx, ty - 0.9, 'PACK LUNGE!', '#34d399');
      }

      if (prim.shake) this.cam.shake = Math.max(this.cam.shake, prim.shake);

      const basePackDmg = Math.round(baseAtk * (prim.dmgMult || 2.05));
      for (let i = this.enemies.length - 1; i >= 0; i--) {
        const e = this.enemies[i];
        const edx = e.x - tx;
        const edy = e.y - ty;
        const dist = Math.hypot(edx, edy) || 0.01;
        if (dist <= radius + getEnemyHitRadius(e)) {
          const isPrepped = (e.markedTimer || 0) > 0 || (e.rootTimer || 0) > 0 || (e.chillTimer || 0) > 0;
          const bonusMult = isPrepped ? 1 + (prim.markedOrSnaredBonus || 0) : 1;
          const hitDmg = Math.round(basePackDmg * bonusMult);
          this._dealDamageToEnemy(e, hitDmg, eff.crit, p.procs, edx / dist, edy / dist, petKey === 'bear' ? 4.4 : 2.6, true);
          if (e.hp > 0) {
            if (petKey === 'falcon') {
              const stunRes = applyStunWithDR(e, 0.9);
              if (stunRes.applied) this._addFloatText(e.x, e.y - 1.0, 'STUNNED', '#38bdf8');
            } else if (petKey === 'bear') {
              applyStatus(e, 'shred', 4.5);
              this._addFloatText(e.x, e.y - 1.0, 'SHRED', '#f59e0b');
            } else {
              applyStatus(e, 'bleed', 4.5);
              this._addFloatText(e.x, e.y - 1.0, 'BLEED', '#fb7185');
            }
          }
        }
      }
      this._damageObstaclesInRadius(tx, ty, radius + 0.35, basePackDmg);
    } else if (prim.type === 'celestial_beam') {
      const aimWorld = this._getAimWorldPoint(3.6, dir);
      const dxA = aimWorld.x - p.x;
      const dyA = aimWorld.y - p.y;
      const dA = Math.hypot(dxA, dyA);
      const maxRange = prim.maxRange || 6.0;
      const rawTx = dA > maxRange ? p.x + (dxA / dA) * maxRange : aimWorld.x;
      const rawTy = dA > maxRange ? p.y + (dyA / dA) * maxRange : aimWorld.y;
      const safe = this._resolveObstacles(rawTx, rawTy, 0.35);
      const tx = safe.x;
      const ty = safe.y;
      const radius = prim.radius || 2.85;

      this.lightnings.push({
        x1: tx,
        y1: ty,
        x2: tx,
        y2: ty,
        skyBeam: true,
        color: prim.color || '#fde047',
        width: 34,
        life: 0.48,
        maxLife: 0.48,
      });
      this.lightnings.push({
        x1: tx,
        y1: ty,
        x2: tx,
        y2: ty,
        skyBeam: true,
        color: '#ffffff',
        width: 14,
        life: 0.34,
        maxLife: 0.34,
      });
      this._spawnRing(tx, ty, radius, '#fde047', 0.46);
      this._spawnRing(tx, ty, radius * 0.68, '#bae6fd', 0.34);
      this._spawnRing(tx, ty, radius * 0.42, '#ffffff', 0.24);
      // 4 cathedral flare pillars erupting in a solar cross around the Celestial Beam
      for (let k = 0; k < 4; k++) {
        const ang = (k / 4) * Math.PI * 2;
        const dist = radius * 0.52;
        this.earthSpikes.push({
          x: tx + Math.cos(ang) * dist,
          y: ty + Math.sin(ang) * dist,
          scale: 0.96,
          life: 0.48,
          maxLife: 0.48,
          spriteKey: 'celestial_flare_pillar',
        });
      }
      for (let k = 0; k < 26; k++) {
        const a = (k / 26) * Math.PI * 2;
        const spd = 2.6 + Math.random() * 4.2;
        this.particles.push({
          x: tx + Math.cos(a) * 0.45,
          y: ty + Math.sin(a) * 0.45,
          z: 0.25 + Math.random() * 0.65,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          vz: 3.5 + Math.random() * 3.0,
          color: k % 4 === 0 ? '#ffffff' : k % 3 === 0 ? '#bae6fd' : k % 2 === 0 ? '#fef08a' : '#f59e0b',
          life: 0.38 + Math.random() * 0.20,
        });
      }
      if (prim.shake) this.cam.shake = Math.max(this.cam.shake, prim.shake);

      const baseBeamDmg = Math.round(baseAtk * (prim.dmgMult || 2.15) + (eff.int || 0) * (prim.intScale || 1.25));
      let totalDealt = 0;
      for (let i = this.enemies.length - 1; i >= 0; i--) {
        const e = this.enemies[i];
        const edx = e.x - tx;
        const edy = e.y - ty;
        const dist = Math.hypot(edx, edy) || 0.01;
        if (dist <= radius + getEnemyHitRadius(e)) {
          const wasBurning = (e.burnTimer || 0) > 0;
          const hitDmg = wasBurning && prim.burnBonus ? Math.round(baseBeamDmg * (1 + prim.burnBonus)) : baseBeamDmg;
          const hpBefore = Math.max(0, e.hp);
          this._dealDamageToEnemy(e, hitDmg, eff.crit, p.procs, edx / dist, edy / dist, prim.kb ?? 4.2, true);
          totalDealt += Math.max(0, hpBefore - Math.max(0, e.hp));
          if (wasBurning && prim.burnBonus) {
            this._addFloatText(e.x, e.y - 1.2, 'SMITE!', '#fde047');
            this.earthSpikes.push({
              x: e.x,
              y: e.y,
              scale: 0.95,
              life: 0.32,
              maxLife: 0.32,
              spriteKey: 'retribution_burst_cross',
              floatCrest: true,
              glowColor: 'rgba(254, 240, 138, 0.5)',
            });
          }
          if (prim.burnDuration && e.hp > 0) {
            applyStatus(e, 'burn', prim.burnDuration);
          }
        }
      }
      if (totalDealt > 0 && prim.healPctOfDmg > 0) {
        const selfHeal = Math.max(4, Math.round(totalDealt * prim.healPctOfDmg));
        p.hp = Math.min(p.maxHp, p.hp + selfHeal);
        this._addFloatText(p.x, p.y - 0.95, `+${selfHeal} HP`, '#fde047');
        this.tethers.push({
          x1: tx,
          y1: ty,
          x2: p.x,
          y2: p.y,
          color: '#fef08a',
          style: 'holy_ricochet',
          life: 0.42,
          maxLife: 0.42,
        });
        this.earthSpikes.push({
          x: p.x,
          y: p.y,
          scale: 0.85,
          life: 0.44,
          maxLife: 0.44,
          spriteKey: 'mend_cross_mote',
          floatCrest: true,
          glowColor: 'rgba(134, 239, 172, 0.38)',
        });
        if (this.partnerUnlocked && this.partner && this.partner.reviveTimer <= 0) {
          const pHeal = Math.max(2, Math.round(selfHeal * 0.75));
          this.partner.hp = Math.min(this.partner.maxHp, this.partner.hp + pHeal);
          this.tethers.push({
            x1: tx,
            y1: ty,
            x2: this.partner.x,
            y2: this.partner.y,
            color: '#fef08a',
            style: 'holy_ricochet',
            life: 0.38,
            maxLife: 0.38,
          });
        }
      }
      this._damageObstaclesInRadius(tx, ty, radius + 0.35, baseBeamDmg);
    } else if (prim.type === 'venom_rupture') {
      const aimWorld = this._getAimWorldPoint(3.5, dir);
      const dxA = aimWorld.x - p.x;
      const dyA = aimWorld.y - p.y;
      const dA = Math.hypot(dxA, dyA);
      const maxRange = prim.maxRange || 5.6;
      const rawTx = dA > maxRange ? p.x + (dxA / dA) * maxRange : aimWorld.x;
      const rawTy = dA > maxRange ? p.y + (dyA / dA) * maxRange : aimWorld.y;
      const safe = this._resolveObstacles(rawTx, rawTy, 0.35);
      const tx = safe.x;
      const ty = safe.y;
      const radius = prim.radius || 3.3;

      this._spawnRing(tx, ty, radius, '#4ade80', 0.46);
      this._spawnRing(tx, ty, radius * 0.66, '#86efac', 0.34);
      this._spawnRing(tx, ty, radius * 0.38, '#ffffff', 0.22);
      // 4 cardinal blackened-steel Venom Fang Spires erupting around Venom Rupture
      for (let k = 0; k < 4; k++) {
        const ang = (k / 4) * Math.PI * 2 + Math.PI * 0.25;
        const dist = radius * 0.48;
        this.earthSpikes.push({
          x: tx + Math.cos(ang) * dist,
          y: ty + Math.sin(ang) * dist,
          scale: 0.96,
          life: 0.50,
          maxLife: 0.50,
          spriteKey: 'venom_fang_spire',
        });
      }
      for (let k = 0; k < 28; k++) {
        const a = (k / 28) * Math.PI * 2;
        const spd = 2.6 + Math.random() * 4.5;
        this.particles.push({
          x: tx + Math.cos(a) * 0.4,
          y: ty + Math.sin(a) * 0.4,
          z: 0.25 + Math.random() * 0.55,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          vz: 2.8 + Math.random() * 2.6,
          color: k % 4 === 0 ? '#ffffff' : k % 3 === 0 ? '#dcfce7' : k % 2 === 0 ? '#4ade80' : '#15803d',
          life: 0.38 + Math.random() * 0.20,
        });
      }
      if (prim.shake) this.cam.shake = Math.max(this.cam.shake, prim.shake);

      const baseRuptureDmg = Math.round(baseAtk * (prim.dmgMult || 1.75));
      let totalDealt = 0;
      for (let i = this.enemies.length - 1; i >= 0; i--) {
        const e = this.enemies[i];
        const edx = e.x - tx;
        const edy = e.y - ty;
        const dist = Math.hypot(edx, edy) || 0.01;
        if (dist <= radius + getEnemyHitRadius(e)) {
          const wasPoisoned = (e.poisonTimer || 0) > 0;
          const wasBleeding = (e.bleedTimer || 0) > 0;
          const bonusMult =
            1 +
            (wasPoisoned ? prim.poisonBonus || 0 : 0) +
            (wasBleeding ? prim.bleedBonus || 0 : 0);
          const hitDmg = Math.round(baseRuptureDmg * bonusMult * (eff.setMods?.venomRuptureDmgMult || 1));
          const hpBefore = Math.max(0, e.hp);
          this._dealDamageToEnemy(e, hitDmg, eff.crit, p.procs, edx / dist, edy / dist, prim.kb ?? 3.6, true);
          totalDealt += Math.max(0, hpBefore - Math.max(0, e.hp));
          if (wasPoisoned || wasBleeding) {
            this._addFloatText(e.x, e.y - 1.2, 'RUPTURE!', '#4ade80');
            this.earthSpikes.push({
              x: e.x,
              y: e.y,
              scale: 0.94,
              life: 0.34,
              maxLife: 0.34,
              spriteKey: 'venom_burst_sigil',
              floatCrest: true,
              glowColor: 'rgba(74, 222, 128, 0.46)',
            });
          }
          if (prim.spreadPoison > 0 && e.hp > 0) {
            applyStatus(e, 'poison', prim.spreadPoison);
          }
        } else if (prim.spreadPoison > 0 && dist <= radius * 1.45 + getEnemyHitRadius(e) && e.hp > 0) {
          applyStatus(e, 'poison', prim.spreadPoison);
          this._spawnParticles(e.x, e.y, '#4ade80', 4);
        }
      }
      if (totalDealt > 0 && prim.healPctOfDmg > 0) {
        const selfHeal = Math.max(4, Math.round(totalDealt * prim.healPctOfDmg));
        p.hp = Math.min(p.maxHp, p.hp + selfHeal);
        this._addFloatText(p.x, p.y - 0.95, `+${selfHeal} HP`, '#4ade80');
        this.tethers.push({
          x1: tx,
          y1: ty,
          x2: p.x,
          y2: p.y,
          color: '#4ade80',
          style: 'soul_siphon',
          life: 0.38,
          maxLife: 0.38,
        });
        this._spawnParticles(p.x, p.y, '#86efac', 7);
      }
      if (eff.setMods?.venomRuptureMire) {
        this.groundZones.push({
          x: tx, y: ty, zoneType: 'caltrop', radius: 2.6, duration: 3.5, maxDuration: 3.5,
          tickRate: 0.5, tickTimer: 0.1, color: '#4ade80', dmg: Math.max(3, Math.round(baseAtk * 0.45)),
          slow: true,
        });
      }
      this._damageObstaclesInRadius(tx, ty, radius + 0.35, baseRuptureDmg);
    } else if (prim.type === 'soul_harvest') {
      const radius = prim.radius || 3.5;
      const harvestDmg = Math.round(baseAtk * (prim.dmgMult || 1.05) + (eff.int || 0) * (prim.intScale || 0.75));
      const baseAng = Math.atan2(dir.y, dir.x);
      // Twin opposing spectral scythe arcs for full 360-degree reap feel
      for (let pass = 0; pass < 2; pass++) {
        this.slashes.push({
          x: p.x,
          y: p.y,
          angle: baseAng + pass * Math.PI,
          span: 2.8,
          radius: radius * 0.92,
          slashStyle: 'soul_scythe',
          flip: pass === 1,
          color: '#2dd4bf',
          colorEnd: '#e2e8f0',
          life: 0.28,
          maxLife: 0.28,
        });
      }
      this._spawnRing(p.x, p.y, radius, '#2dd4bf', 0.40);
      this._spawnRing(p.x, p.y, radius * 0.56, '#ccfbf1', 0.24);
      this._spawnParticles(p.x, p.y, '#5eead4', 16);

      for (let i = this.enemies.length - 1; i >= 0; i--) {
        const e = this.enemies[i];
        const dx = e.x - p.x;
        const dy = e.y - p.y;
        const dist = Math.hypot(dx, dy) || 0.01;
        if (dist <= radius + getEnemyHitRadius(e)) {
          this._dealDamageToEnemy(e, harvestDmg, eff.crit, p.procs, dx / dist, dy / dist, prim.kb ?? 3.6, true);
        }
      }
      this._damageObstaclesInRadius(p.x, p.y, radius + 0.3, harvestDmg);

      // Heal & refresh all active skeletons + siphon soul tethers for bonus Mana
      let bonusEntities = 0;
      for (const sk of this.minions) {
        const healAmt = Math.max(4, Math.round(sk.maxHp * (prim.minionHealPct || 0.35)));
        sk.hp = Math.min(sk.maxHp, sk.hp + healAmt);
        this._spawnRing(sk.x, sk.y, sk.isColossus ? 1.45 : 1.0, '#5eead4', 0.36);
        this._spawnParticles(sk.x, sk.y, '#ccfbf1', 6);
        this._addFloatText(sk.x, sk.y - 0.75, `+${healAmt} HP`, '#5eead4');
        this.tethers.push({ x1: sk.x, y1: sk.y, x2: p.x, y2: p.y, color: '#2dd4bf', style: 'soul_siphon', life: 0.42, maxLife: 0.42 });
        bonusEntities++;
      }
      for (const c of this.corpses) {
        if (Math.hypot(c.x - p.x, c.y - p.y) <= 7.5) {
          this.tethers.push({ x1: c.x, y1: c.y, x2: p.x, y2: p.y, color: '#5eead4', style: 'soul_siphon', life: 0.38, maxLife: 0.38 });
          bonusEntities++;
        }
      }
      const cappedStacks = Math.min(6, bonusEntities);
      const extraMana = cappedStacks * (prim.bonusManaPerEntity || 4);
      if (extraMana > 0 && p.resourceState) {
        const gained = applySkillResource(p.resourceState, { manaGain: extraMana }).gained;
        this._syncPlayerResourceFields();
        this._addFloatText(p.x, p.y - 1.05, `+${Math.round(26 + gained)} MP HARVEST`, '#5eead4');
      } else {
        this._addFloatText(p.x, p.y - 1.0, prim.label || '+26 MP · HARVEST', '#5eead4');
      }
    } else if (prim.type === 'death_command') {
      const aimWorld = this._getAimWorldPoint(3.6, dir);
      const dxA = aimWorld.x - p.x;
      const dyA = aimWorld.y - p.y;
      const distA = Math.hypot(dxA, dyA);
      const maxRange = prim.maxRange || 6.2;
      const rawX = distA > maxRange ? p.x + (dxA / distA) * maxRange : aimWorld.x;
      const rawY = distA > maxRange ? p.y + (dyA / distA) * maxRange : aimWorld.y;
      const safeTarget = this._resolveObstacles(rawX, rawY, 0.35);
      const tx = safeTarget.x;
      const ty = safeTarget.y;
      const radius = prim.radius || 3.0;

      this._spawnRing(tx, ty, radius, '#2dd4bf', 0.46);
      this._spawnRing(tx, ty, radius * 0.55, '#ccfbf1', 0.30);
      this._spawnParticles(tx, ty, '#5eead4', 20);
      this.earthSpikes.push({
        x: tx,
        y: ty,
        scale: 1.35,
        spriteKey: 'death_brand_mark',
        floatCrest: true,
        life: 0.85,
        maxLife: 0.85,
      });
      for (let k = 0; k < 3; k++) {
        const a = (k / 3) * Math.PI * 2 + 0.25;
        this.earthSpikes.push({
          x: tx + Math.cos(a) * 0.95,
          y: ty + Math.sin(a) * 0.95,
          scale: 0.82,
          spriteKey: 'bone_grave_spike',
          life: 0.45,
          maxLife: 0.45,
        });
      }
      this.tethers.push({ x1: p.x, y1: p.y, x2: tx, y2: ty, color: '#5eead4', style: 'soul_siphon', life: 0.38, maxLife: 0.38 });

      const cmdDmg = Math.round(baseAtk * (prim.dmgMult || 0.85) + (eff.int || 0) * (prim.intScale || 0.65));
      let focusEnemy = null;
      let bestFocusD = Infinity;
      for (let i = this.enemies.length - 1; i >= 0; i--) {
        const e = this.enemies[i];
        const edx = e.x - tx;
        const edy = e.y - ty;
        const ed = Math.hypot(edx, edy) || 0.01;
        if (ed <= radius + getEnemyHitRadius(e)) {
          this._dealDamageToEnemy(e, cmdDmg, eff.crit, p.procs, edx / ed, edy / ed, 1.8, true);
          if (e.hp > 0) {
            applyStatus(e, 'shred', prim.shredDuration || 5.0);
            e.soulMarkedTimer = Math.max(e.soulMarkedTimer || 0, prim.frenzyDuration || 6.0);
            if (ed < bestFocusD) {
              bestFocusD = ed;
              focusEnemy = e;
            }
          }
        }
      }
      if (!focusEnemy) {
        focusEnemy = this._findNearestEnemy(tx, ty, 5.5);
      }
      this._damageObstaclesInRadius(tx, ty, radius + 0.25, cmdDmg);

      const frenzyDur = prim.frenzyDuration || 6.0;
      for (let mIdx = 0; mIdx < this.minions.length; mIdx++) {
        const sk = this.minions[mIdx];
        sk.frenzyTimer = Math.max(sk.frenzyTimer || 0, frenzyDur);
        if (focusEnemy) sk.commandTarget = focusEnemy;

        // Surge melee skeletons right onto the branded area (archers reposition to crisp firing range)
        const dToBrand = Math.hypot(sk.x - tx, sk.y - ty);
        if (!sk.isRanged && dToBrand > 1.8) {
          this.ghosts.push({
            x: sk.x,
            y: sk.y,
            flip: sk.flip,
            life: 0.24,
            maxLife: 0.24,
            spriteKey: sk.spriteKey || 'skeleton',
          });
          const ang = (mIdx / Math.max(1, this.minions.length)) * Math.PI * 2;
          const surgeSpot = this._resolveObstacles(
            tx + Math.cos(ang) * (sk.isColossus ? 0.65 : 1.05),
            ty + Math.sin(ang) * (sk.isColossus ? 0.65 : 1.05),
            0.34
          );
          this.tethers.push({ x1: sk.x, y1: sk.y, x2: surgeSpot.x, y2: surgeSpot.y, color: '#2dd4bf', style: 'soul_siphon', life: 0.34, maxLife: 0.34 });
          sk.x = surgeSpot.x;
          sk.y = surgeSpot.y;
        }
        this._spawnRing(sk.x, sk.y, sk.isColossus ? 1.45 : 1.0, '#5eead4', 0.36);
        this._spawnParticles(sk.x, sk.y, '#ccfbf1', 5);
      }
      this._addFloatText(tx, ty - 1.0, prim.label || 'GRAVE FRENZY!', '#5eead4');
    } else if (prim.type === 'heavenly_verdict') {
      const aimWorld = this._getAimWorldPoint(3.4, dir);
      const dxA = aimWorld.x - p.x;
      const dyA = aimWorld.y - p.y;
      const distA = Math.hypot(dxA, dyA);
      const maxRange = prim.maxRange || 6.2;
      const rawX = distA > maxRange ? p.x + (dxA / distA) * maxRange : aimWorld.x;
      const rawY = distA > maxRange ? p.y + (dyA / distA) * maxRange : aimWorld.y;
      const safe = this._resolveObstacles(rawX, rawY, 0.4);
      const tx = safe.x;
      const ty = safe.y;
      const radius = prim.radius || 4.1;

      // Colossal descending Golden Greatsword + celestial sky-beam + 4 cardinal Bastion spires + shockwave
      this.lightnings.push({
        x1: tx,
        y1: ty,
        x2: tx,
        y2: ty,
        skyBeam: true,
        color: '#fde047',
        width: 28,
        life: 0.48,
        maxLife: 0.48,
      });
      this.earthSpikes.push({
        x: tx,
        y: ty,
        scale: 1.62,
        life: 1.02,
        maxLife: 1.02,
        spriteKey: 'verdict_sword',
        dropFromSky: true,
      });
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
        this.earthSpikes.push({
          x: tx + Math.cos(a) * 1.75,
          y: ty + Math.sin(a) * 1.75,
          scale: 1.0,
          spriteKey: 'bastion_pillar_ward',
          life: 0.68,
          maxLife: 0.68,
        });
      }
      this._spawnRing(tx, ty, radius, '#fbbf24', 0.50);
      this._spawnRing(tx, ty, radius * 0.58, '#ffffff', 0.32);
      for (let k = 0; k < 26; k++) {
        const a = (k / 26) * Math.PI * 2;
        const spd = 2.6 + Math.random() * 4.4;
        this.particles.push({
          x: tx,
          y: ty,
          z: 0.4,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          vz: 3.0 + Math.random() * 2.8,
          color: k % 3 === 0 ? '#ffffff' : k % 2 === 0 ? '#fde047' : '#f59e0b',
          life: 0.48 + Math.random() * 0.22,
        });
      }
      this.cam.shake = Math.max(this.cam.shake, prim.shake || 8);

      const baseVerdictDmg = Math.round(
        baseAtk * (prim.dmgMult || 2.25) +
        (eff.def || 0) * (prim.defScale || 0.85) +
        (eff.int || 0) * (prim.intScale || 0.85)
      );
      for (let i = this.enemies.length - 1; i >= 0; i--) {
        const e = this.enemies[i];
        const edx = e.x - tx;
        const edy = e.y - ty;
        const dist = Math.hypot(edx, edy) || 0.01;
        if (dist <= radius + getEnemyHitRadius(e)) {
          const wasBurning = (e.burnTimer || 0) > 0;
          const hitDmg = wasBurning && prim.burnDetonateBonus > 0
            ? Math.round(baseVerdictDmg * (1 + prim.burnDetonateBonus))
            : baseVerdictDmg;
          this._dealDamageToEnemy(e, hitDmg, eff.crit + 0.15, p.procs, edx / dist, edy / dist, prim.kb ?? 7.4, true);
          if (eff.setMods?.verdictDoubleStrike && e.hp > 0) {
            this._dealDamageToEnemy(e, Math.round(hitDmg * 0.85), eff.crit + 0.15, p.procs, edx / dist, edy / dist, 2.0, true);
            this._addFloatText(e.x, e.y - 1.55, 'DOUBLE VERDICT!', '#fef08a');
          }
          if (wasBurning && prim.burnDetonateBonus > 0) {
            this._addFloatText(e.x, e.y - 1.25, 'VERDICT!', '#fef08a');
            this._spawnParticles(e.x, e.y, '#ff7b29', 10);
            this.earthSpikes.push({
              x: e.x,
              y: e.y,
              scale: 1.05,
              spriteKey: 'retribution_burst_cross',
              floatCrest: true,
              glowColor: 'rgba(251, 146, 60, 0.34)',
              life: 0.46,
              maxLife: 0.46,
            });
          }
          if (e.hp > 0) {
            if (prim.burnDuration > 0) applyStatus(e, 'burn', prim.burnDuration);
            if (prim.stun > 0) {
              const stunRes = applyStunWithDR(e, prim.stun, this.time);
              if (stunRes.reason === 'STUN') {
                this._addFloatText(e.x, e.y - 0.95, 'STUN', '#fde047');
              } else if (stunRes.reason === 'DR') {
                this._addFloatText(e.x, e.y - 0.95, 'DR', '#fbbf24');
              }
            }
          }
        }
      }
      this._damageObstaclesInRadius(tx, ty, radius + 0.45, baseVerdictDmg);
      this._addFloatText(tx, ty - 1.1, prim.label || 'HEAVENLY VERDICT!', '#fde047');
    }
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
    const atk = Math.round(
      (isColossus
        ? eff.atk * 1.45 + (eff.int || 0) * 0.9
        : isArcher
          ? eff.atk * 0.78 + (eff.int || 0) * 0.55
          : eff.atk * 0.85 + (eff.int || 0) * 0.45) * minionMult * (eff.minionAtkMult || 1)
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
    if (this.mouseScreen.active) {
      this.hoveredEnemy = this.hoveredNpc ? null : this._hitTestEnemy(this.mouseScreen.x, this.mouseScreen.y);
    } else {
      this.hoveredEnemy = null;
    }
    this._updateGroundZones(dt);
    this._updateProjectiles(dt);
    this._updateCorpses(dt);
    this._updateGroundDrops(dt);
    this._updateXpOrbs(dt);
    this._updateVfx(dt);

    this.cam.x += (this.player.x - this.cam.x) * Math.min(1, dt * 8);
    this.cam.y += (this.player.y - this.cam.y) * Math.min(1, dt * 8);

    this.callbacks.onHudTick?.();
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
    if (pStatus.dotTicks.length > 0 && !(p.activeBuffs?.immunityBubble > 0)) {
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

    // Subtle body-level buff embers/wind sparks (no flat ground puddles)
    if (p.activeBuffs.bloodlust > 0 && Math.random() < dt * 11) {
      this.particles.push({
        x: p.x + (Math.random() - 0.5) * 0.55,
        y: p.y + (Math.random() - 0.5) * 0.55,
        z: 0.7 + Math.random() * 0.5,
        vx: (Math.random() - 0.5) * 0.4,
        vy: (Math.random() - 0.5) * 0.4,
        vz: 1.8 + Math.random() * 1.1,
        color: Math.random() < 0.5 ? '#f43f5e' : '#fda4af',
        life: 0.34,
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
        life: 0.32,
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
        life: 0.28,
      });
    } else if (p.activeBuffs.beastCommand > 0 && Math.random() < dt * 7) {
      this.particles.push({
        x: p.x + (Math.random() - 0.5) * 0.55,
        y: p.y + (Math.random() - 0.5) * 0.55,
        z: 0.75 + Math.random() * 0.45,
        vx: 0,
        vy: 0,
        vz: 1.3 + Math.random() * 0.8,
        color: Math.random() < 0.5 ? '#34d399' : '#a7f3d0',
        life: 0.30,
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
          life: 0.28,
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
        life: 0.32,
      });
    } else if (p.activeBuffs.divineBlessing > 0 && Math.random() < dt * 8) {
      this.particles.push({
        x: p.x + (Math.random() - 0.5) * 0.55,
        y: p.y + (Math.random() - 0.5) * 0.55,
        z: 0.75 + Math.random() * 0.55,
        vx: (Math.random() - 0.5) * 0.25,
        vy: (Math.random() - 0.5) * 0.25,
        vz: 1.5 + Math.random() * 0.9,
        color: Math.random() < 0.35 ? '#ffffff' : '#fde047',
        life: 0.34,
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
          life: 0.28,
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
        color: Math.random() < 0.5 ? '#a855f7' : '#94a3b8',
        life: 0.32,
      });
    } else if (p.activeBuffs.bastionRetribution > 0 && Math.random() < dt * 9) {
      this.particles.push({
        x: p.x + (Math.random() - 0.5) * 0.6,
        y: p.y + (Math.random() - 0.5) * 0.6,
        z: 0.65 + Math.random() * 0.55,
        vx: (Math.random() - 0.5) * 0.3,
        vy: (Math.random() - 0.5) * 0.3,
        vz: 1.7 + Math.random() * 0.9,
        color: Math.random() < 0.4 ? '#ffffff' : '#fbbf24',
        life: 0.34,
      });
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
          const msFacing = resolveHeroFacing(dx, dy);
          p.flip = msFacing.flip;
          p.facingDir = msFacing.dir;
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
        p.facingX = move.x;
        p.facingY = move.y;
        const moveFacing = resolveHeroFacing(move.x, move.y);
        p.flip = moveFacing.flip;
        p.facingDir = moveFacing.dir;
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
            if (Math.hypot(e.x - p.x, e.y - p.y) <= aura.radius) {
              const dmg = Math.max(2, Math.round(eff.atk * 0.25));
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
    p.bubbleTimer = Math.max(0, (p.bubbleTimer || 0) - dt);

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
            for (let j = this.enemies.length - 1; j >= 0; j--) {
              const e = this.enemies[j];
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
          const item = generateRandomDrop(
            dropLevel,
            this.classId,
            i === 0 ? 'epic' : 'rare',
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

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      e.attackCd = Math.max(0, e.attackCd - dt);
      e.hitFlash = Math.max(0, e.hitFlash - dt);
      e.lungeTimer = Math.max(0, e.lungeTimer - dt);
      e.soulMarkedTimer = Math.max(0, (e.soulMarkedTimer || 0) - dt);

      const statusRes = tickStatuses(e, dt, p.atk);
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

      // Boss ARPG Telegraphs (cleave / charge / slam / summon_pressure)
      if (e.isBoss) {
        if (e.activeTelegraph) {
          const tel = e.activeTelegraph;
          tel.timer -= dt;
          if (tel.kind !== 'charge') {
            tel.x = e.x;
            tel.y = e.y;
          }
          speedMult = tel.kind === 'charge' ? 0.05 : 0.12;
          if (tel.timer <= 0) {
            this._executeBossTelegraph(e, tel, target);
            e.activeTelegraph = null;
            e.telegraphCd = 2.8 + Math.random() * 1.4;
          }
        } else {
          e.telegraphCd = Math.max(0, (e.telegraphCd ?? 2.4) - dt);
          if (e.telegraphCd <= 0 && dist <= 6.8) {
            const choices = [];
            if (dist <= 3.6) choices.push('cleave', 'slam');
            if (dist >= 2.2) choices.push('charge');
            if (this.enemies.length < 18) choices.push('summon_pressure');
            const kind = choices.length ? choices[Math.floor(Math.random() * choices.length)] : 'slam';
            const windup = kind === 'charge' ? 0.85 : kind === 'slam' ? 1.05 : kind === 'cleave' ? 0.8 : 0.95;
            e.activeTelegraph = {
              kind,
              timer: windup,
              maxTimer: windup,
              x: e.x,
              y: e.y,
              dirX: dx / dSafe,
              dirY: dy / dSafe,
              angle: Math.atan2(dy, dx),
              radius: kind === 'slam' ? 3.5 : kind === 'cleave' ? 3.3 : 2.5,
              length: 6.0,
              width: 1.35,
            };
            const labelMap = {
              cleave: 'CLEAVE!',
              charge: 'CHARGE!',
              slam: 'EARTH SLAM!',
              summon_pressure: 'PACK PRESSURE!',
            };
            this._addFloatText(e.x, e.y - 1.1, labelMap[kind] || 'TELEGRAPH!', '#f87171');
          }
        }
      }

      let nx = e.x;
      let ny = e.y;
      const enemyR = getEnemyHitRadius(e);
      const desiredRange = e.behavior === 'caster'
        ? 3.2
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

      for (let j = i - 1; j >= 0; j--) {
        const o = this.enemies[j];
        const sx = nx - o.x;
        const sy = ny - o.y;
        const sd = Math.hypot(sx, sy);
        const minSep = Math.min(1.85, Math.max(0.85, (enemyR + getEnemyHitRadius(o)) * 0.62));
        if (sd > 0.001 && sd < minSep) {
          const push = (minSep - sd) * 2.2 * dt;
          nx += (sx / sd) * push;
          ny += (sy / sd) * push;
        }
      }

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

      if (e.attackCd <= 0 && dist <= desiredRange + 0.45) {
        e.attackCd = e.behavior === 'caster' ? 1.65 : 1.1;
        e.lungeTimer = 0.14;
        e.lungeX = (dx / dSafe) * 0.25;
        e.lungeY = (dy / dSafe) * 0.25;
        const effAtk = Math.round(e.atk * (e.weakenTimer > 0 ? 0.7 : 1.0));

        if (e.behavior === 'caster') {
          const col = e.variant === 'cryo' ? '#6ce3ff' : e.variant === 'pyro' ? '#ff7b29' : '#c084fc';
          this._spawnProjectile({
            owner: 'enemy',
            x: e.x + (dx / dSafe) * 0.48,
            y: e.y + (dy / dSafe) * 0.48,
            originX: e.x,
            originY: e.y,
            zPx: Math.round(36 * (e.scale || 1)),
            vx: (dx / dSafe) * 6.5,
            vy: (dy / dSafe) * 6.5,
            dmg: effAtk,
            icon: 'bolt',
            color: col,
            life: 1.4,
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
  }

  _executeBossTelegraph(boss, tel, primaryTarget) {
    const allies = [this.player];
    if (this.partnerUnlocked && this.partner && this.partner.reviveTimer <= 0) {
      allies.push(this.partner);
    }
    for (const sk of this.minions) allies.push(sk);

    const effAtk = Math.round(boss.atk * (boss.weakenTimer > 0 ? 0.7 : 1.0));

    if (tel.kind === 'cleave') {
      this.cam.shake = Math.max(this.cam.shake, 7);
      this._spawnRing(boss.x, boss.y, tel.radius, 'rgba(248, 113, 113, 0.85)', 0.35);
      for (let i = 0; i < 14; i++) {
        const a = tel.angle - 0.75 + (i / 13) * 1.5;
        this._spawnParticles(boss.x + Math.cos(a) * (tel.radius * 0.65), boss.y + Math.sin(a) * (tel.radius * 0.65), '#fb7185', 2);
      }
      for (const ally of allies) {
        const dx = ally.x - boss.x;
        const dy = ally.y - boss.y;
        const d = Math.hypot(dx, dy);
        if (d <= tel.radius) {
          let diff = Math.atan2(dy, dx) - tel.angle;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          if (Math.abs(diff) <= 0.8) {
            this._damageAlly(ally, Math.round(effAtk * 1.55), dx / (d || 1), dy / (d || 1), 'CLEAVE!', boss);
          }
        }
      }
    } else if (tel.kind === 'charge') {
      this.cam.shake = Math.max(this.cam.shake, 6.5);
      boss.vx += tel.dirX * 15;
      boss.vy += tel.dirY * 15;
      boss.lungeTimer = 0.28;
      boss.lungeX = tel.dirX * 0.45;
      boss.lungeY = tel.dirY * 0.45;
      const endX = boss.x + tel.dirX * tel.length;
      const endY = boss.y + tel.dirY * tel.length;
      const stepDest = this._resolveObstacles(
        boss.x + tel.dirX * Math.min(tel.length * 0.65, 4.0),
        boss.y + tel.dirY * Math.min(tel.length * 0.65, 4.0),
        0.44
      );
      boss.x = stepDest.x;
      boss.y = stepDest.y;
      this._spawnParticles(boss.x, boss.y, '#fb923c', 12);
      for (const ally of allies) {
        // Distance from ally to charge segment
        const vx = endX - tel.x;
        const vy = endY - tel.y;
        const lenSq = vx * vx + vy * vy || 1;
        const t = Math.max(0, Math.min(1, ((ally.x - tel.x) * vx + (ally.y - tel.y) * vy) / lenSq));
        const px = tel.x + t * vx;
        const py = tel.y + t * vy;
        if (Math.hypot(ally.x - px, ally.y - py) <= tel.width * 0.75) {
          this._damageAlly(ally, Math.round(effAtk * 1.4), tel.dirX, tel.dirY, 'CRUSH!', boss);
        }
      }
    } else if (tel.kind === 'slam') {
      this.cam.shake = Math.max(this.cam.shake, 9.5);
      this._spawnRing(boss.x, boss.y, tel.radius, 'rgba(251, 146, 60, 0.9)', 0.48);
      this._spawnParticles(boss.x, boss.y, '#f59e0b', 18);
      for (const ally of allies) {
        const dx = ally.x - boss.x;
        const dy = ally.y - boss.y;
        const d = Math.hypot(dx, dy);
        if (d <= tel.radius) {
          this._damageAlly(ally, Math.round(effAtk * 1.75), (dx / (d || 1)) * 1.4, (dy / (d || 1)) * 1.4, 'SLAM!', boss);
        }
      }
    } else if (tel.kind === 'summon_pressure') {
      this._spawnRing(boss.x, boss.y, tel.radius, 'rgba(192, 132, 252, 0.85)', 0.5);
      const zoneArc = getWorldArcDef(this.currentZoneId);
      const pack = instantiateEnemyPack({
        zoneArc,
        spawner: {
          x: boss.x,
          y: boss.y,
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
        this._spawnRing(minion.x, minion.y, 0.8, 'rgba(192, 132, 252, 0.7)', 0.35);
      }
    }
  }

  _updateGroundZones(dt) {
    const p = this.player;
    for (let i = this.groundZones.length - 1; i >= 0; i--) {
      const z = this.groundZones[i];
      z.duration -= dt;
      z.tickTimer -= dt;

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
      } else if ((z.zoneType === 'miasma' || z.zoneType === 'smoke' || z.zoneType === 'wither' || z.zoneType === 'hallowed' || z.zoneType === 'consecrated') && Math.random() < 0.35) {
        const ang = Math.random() * Math.PI * 2;
        const r = Math.random() * z.radius * 0.85;
        this.particles.push({
          x: z.x + Math.cos(ang) * r,
          y: z.y + Math.sin(ang) * r,
          z: 0.1,
          vx: (Math.random() - 0.5) * 0.4,
          vy: (Math.random() - 0.5) * 0.4,
          vz: z.zoneType === 'consecrated' ? 2.0 : 1.6,
          color: z.zoneType === 'smoke' ? '#94a3b8' : z.zoneType === 'consecrated' ? '#fde047' : z.color,
          life: 0.45,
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
          if (Math.hypot(e.x - z.x, e.y - z.y) <= z.radius + getEnemyHitRadius(e) * 0.78) {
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
        this.player.flip = (dx - dy) < 0;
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
    if (isPlayer && (e.markedTimer || 0) > 0) ampRawDmg = Math.round(ampRawDmg * 1.25);
    if (isPlayer && (e.hexedTimer || 0) > 0) ampRawDmg = Math.round(ampRawDmg * 1.18);
    const { dmg, isCrit } = computeDamage({
      rawDmg: ampRawDmg,
      critChance,
      critDmg: isPlayer ? (this.player?.critDmg || 1.7) : 1.7,
      targetDef: e.def,
      defDownActive: (e.shredTimer || 0) > 0 || (e.defDownTimer || 0) > 0,
      isCritRoll: Math.random(),
    });
    e.hp -= dmg;
    e.hitFlash = 0.11;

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
      applyHitResourceGain(this.player.resourceState, 0.35, this.player.rageGainMult || 1.0);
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
      const mHooks = collectEquipmentMythicHooks(this.equipment);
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
    }

    if (e.hp <= 0) {
      const idx = this.enemies.indexOf(e);
      if (idx !== -1) this._killEnemy(idx);
    }
    return { dmg, isCrit };
  }

  _createSecretPigEntity(species, x, y, tierMult) {
    const isBelted = species === 'belted';
    const isSprout = species === 'sprout';
    const isTeacup = species === 'teacup';
    const safe = this._resolveObstacles(x, y, isBelted ? 0.56 : 0.44);
    const baseMaxHp = Math.round((isBelted ? 145 : isSprout ? 62 : isTeacup ? 54 : 88) * tierMult);
    const baseAtk = Math.round((isBelted ? 18 : isSprout ? 10 : isTeacup ? 9 : 13) * Math.max(1, tierMult * 0.72));
    const baseDef = Math.round((isBelted ? 6 : 3) * Math.max(1, tierMult * 0.5));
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
    const tierMult = Math.max(1, Number(denZone?.tierMultiplier) || 1);
    const packAnchors = [
      { x: -9.5, y: -7.5 },
      { x: 9.5, y: -6.5 },
      { x: 0.0, y: -11.0 },
    ];
    for (const anchor of packAnchors) {
      const beltedCount = Math.random() < 0.5 ? 1 : 2;
      for (let i = 0; i < beltedCount; i++) {
        const a = Math.random() * Math.PI * 2;
        const r = 0.8 + Math.random() * 1.1;
        this.enemies.push(this._createSecretPigEntity('belted', anchor.x + Math.cos(a) * r, anchor.y + Math.sin(a) * r, tierMult));
      }
      const spottedCount = 3 + Math.floor(Math.random() * 5); // 3–7 per pack
      for (let i = 0; i < spottedCount; i++) {
        const a = (i / spottedCount) * Math.PI * 2 + Math.random() * 0.4;
        const r = 1.6 + Math.random() * 2.2;
        this.enemies.push(this._createSecretPigEntity('spotted', anchor.x + Math.cos(a) * r, anchor.y + Math.sin(a) * r, tierMult));
      }
    }
    const sproutCount = 3 + Math.floor(Math.random() * 3); // 3–5 sprinkled
    for (let i = 0; i < sproutCount; i++) {
      const x = (Math.random() - 0.5) * 28;
      const y = -13 + Math.random() * 20;
      this.enemies.push(this._createSecretPigEntity('sprout', x, y, tierMult));
    }
    const teacupCount = 3 + Math.floor(Math.random() * 3); // 3–5 sprinkled
    for (let i = 0; i < teacupCount; i++) {
      const x = (Math.random() - 0.5) * 28;
      const y = -13 + Math.random() * 20;
      this.enemies.push(this._createSecretPigEntity('teacup', x, y, tierMult));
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
    const killMythic = collectEquipmentMythicHooks(this.equipment);
    if (killMythic.onKillCdShave > 0 && this.player?.skillCds) {
      for (let s = 0; s < this.player.skillCds.length; s++) {
        this.player.skillCds[s] = Math.max(0, this.player.skillCds[s] - killMythic.onKillCdShave);
      }
    }
    if (killMythic.onKillNovas.length > 0 && this.player) {
      const effAtk = this._getEffectivePlayerStats().atk || 10;
      for (const nova of killMythic.onKillNovas) {
        const healAmt = Math.max(2, Math.round(this.player.maxHp * nova.healPct));
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + healAmt);
        this._spawnRing(e.x, e.y, nova.radius, '#f43f5e', 0.34);
        const nDmg = Math.max(4, Math.round(effAtk * nova.atkMult));
        for (let j = this.enemies.length - 1; j >= 0; j--) {
          const foe = this.enemies[j];
          if (foe && foe.hp > 0 && Math.hypot(foe.x - e.x, foe.y - e.y) <= nova.radius + getEnemyHitRadius(foe)) {
            this._dealDamageToEnemy(foe, nDmg, 0, [], 0, 0, 1.5, false);
          }
        }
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
      const pigRarity = Math.random() < 0.35 ? 'mythic' : 'set';
      const drop = generateRandomDrop(
        this.player.level,
        this.classId,
        pigRarity,
        this.scannedTemplates,
        this.currentZone?.mapIndex ?? null
      );
      this._spawnLootDrop(drop, e.x, e.y);
    } else if (e.isPackLeader || e.isElite) {
      const mapIdx = this.currentZone?.mapIndex ?? 1;
      const dropCount = e.isSpecialPackLeader ? 2 : 1;
      for (let d = 0; d < dropCount; d++) {
        const roll = Math.random();
        let leaderRarity;
        if (e.isSpecialPackLeader) {
          if (mapIdx <= 6) {
            leaderRarity = roll < 0.45 ? 'rare' : roll < 0.85 ? 'set' : 'mythic';
          } else {
            leaderRarity = roll < 0.25 ? 'rare' : roll < 0.75 ? 'set' : 'mythic';
          }
        } else if (mapIdx <= 2) {
          leaderRarity = roll < 0.70 ? 'magic' : 'rare';
        } else if (mapIdx <= 4) {
          leaderRarity = roll < 0.65 ? 'rare' : 'set';
        } else if (mapIdx <= 6) {
          leaderRarity = roll < 0.45 ? 'rare' : roll < 0.85 ? 'set' : 'mythic';
        } else {
          leaderRarity = roll < 0.25 ? 'rare' : roll < 0.75 ? 'set' : 'mythic';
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
    } else if (Math.random() < 0.45) {
      const drop = generateRandomDrop(
        this.player.level,
        this.classId,
        null,
        this.scannedTemplates,
        this.currentZone?.mapIndex ?? null
      );
      this._spawnLootDrop(drop, e.x, e.y);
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
      const effDef = this._getEffectivePlayerStats().def;
      const mit = resolvePlayerMitigation(target, rawDmg, effDef, Math.random());
      if (mit.blocked) {
        if (mit.tag === 'IMMUNE') {
          this._addFloatText(target.x, target.y - 0.8, 'IMMUNE', '#fde047');
          this._spawnParticles(target.x, target.y, '#fef08a', 4);
        } else if (mit.tag === 'DODGE') {
          this._addFloatText(target.x, target.y - 0.7, 'DODGE', '#94a3b8');
          this._spawnParticles(target.x, target.y, '#64748b', 8);
          this._spawnParticles(target.x, target.y, '#a855f7', 4);
          const dodgePace = collectEquipmentMythicHooks(this.equipment).onDodgePace;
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
        const mythicHooks = collectEquipmentMythicHooks(this.equipment);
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
                if (foe !== e && foe.hp > 0 && Math.hypot(foe.x - e.x, foe.y - e.y) <= 2.4 + getEnemyHitRadius(foe)) {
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
              if (foe !== e && foe.hp > 0 && Math.hypot(foe.x - e.x, foe.y - e.y) <= 2.6 + getEnemyHitRadius(foe)) {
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
                    if (foe !== e && foe.hp > 0 && Math.hypot(foe.x - e.x, foe.y - e.y) <= 2.2 + getEnemyHitRadius(foe)) {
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
        const playerHitR = HERO_RADIUS_M + 0.18;
        const segP = closestPointOnSegment(p.x, p.y, prevX, prevY, pr.x, pr.y);
        if (segP.distSq <= playerHitR * playerHitR && segP.t <= obsT) {
          const len = Math.hypot(pr.vx, pr.vy) || 1;
          this._damageAlly(p, pr.dmg, pr.vx / len, pr.vy / len);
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
      p.xpNext = Math.round(55 * Math.pow(1.38, p.level - 1));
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
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 1.2 + Math.random() * 2.8;
      this.particles.push({
        x, y, z: 0.25,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        vz: 2.5 + Math.random() * 2.5,
        color,
        life: 0.32 + Math.random() * 0.2,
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
    return Math.abs(x) > halfW - 0.45 - radius || Math.abs(y) > halfH - 0.45 - radius;
  }

  _findHitObstacle(x, y, radius = 0.2, forProjectile = false) {
    for (const obs of this.obstacles) {
      if (obs.destroyed) continue;
      if (forProjectile) {
        if (!obs.blocksProjectiles || obs.coverHeight <= 0) continue;
      } else {
        if (!obs.blocksMovement) continue;
      }
      if (obs.radius != null) {
        if (Math.hypot(x - obs.x, y - obs.y) < obs.radius + radius) return obs;
      } else {
        const hw = (obs.w ?? 1.2) / 2;
        const hh = (obs.h ?? 1.2) / 2;
        if (Math.abs(x - obs.x) < hw + radius && Math.abs(y - obs.y) < hh + radius) return obs;
      }
    }
    return null;
  }

  _pointHitsObstacle(x, y, radius = 0.2, forProjectile = false) {
    if (this._pointHitsBounds(x, y, radius)) {
      return true;
    }
    return this._findHitObstacle(x, y, radius, forProjectile) !== null;
  }

  _resolveObstacles(x, y, radius = HERO_RADIUS_M) {
    const { halfW, halfH } = this._getZoneHalfBounds();
    let rx = clamp(x, -halfW + 0.5 + radius, halfW - 0.5 - radius);
    let ry = clamp(y, -halfH + 0.5 + radius, halfH - 0.5 - radius);

    for (const obs of this.obstacles) {
      if (obs.destroyed || !obs.blocksMovement) continue;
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
    }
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
      if (obs.kind === 'stone_wall' || obs.kind === 'wall' || obs.kind === 'gate_arch') {
        this.wallConnections = computeWallConnections(this.obstacles);
      }
      this._spawnParticles(obs.x, obs.y, '#f59e0b', 14);
      this._spawnRing(obs.x, obs.y, 0.9, '#fbbf24', 0.25);
      this._addFloatText(obs.x, obs.y - 0.85, 'BROKEN!', '#fbbf24');
      if (Math.random() < 0.45) {
        this.xpOrbs.push({ x: obs.x, y: obs.y, xp: 6, life: 16 });
      }
      if (Math.random() < 0.18) {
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
    let best = null;
    let bestEdgeDist = maxRange;
    for (const e of this.enemies) {
      if (excludeIds && excludeIds.has(e.id)) continue;
      const d = Math.hypot(e.x - x, e.y - y);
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
    let bestD = maxRange;
    for (const c of this.corpses) {
      const d = Math.hypot(c.x - x, c.y - y);
      if (d <= bestD) {
        bestD = d;
        best = c;
      }
    }
    return best;
  }

  _findNearestMinion(x, y, maxRange) {
    let best = null;
    let bestD = maxRange;
    for (const m of this.minions) {
      const d = Math.hypot(m.x - x, m.y - y);
      if (d <= bestD) {
        bestD = d;
        best = m;
      }
    }
    return best;
  }

  // --- Isometric Projection & Rendering ---

  worldToScreen(wx, wy) {
    const cw = this.canvas.width;
    const ch = this.canvas.height;
    const rx = wx - this.cam.x;
    const ry = wy - this.cam.y;
    const shakeX = this.cam.shake > 0 ? (Math.random() - 0.5) * this.cam.shake : 0;
    const shakeY = this.cam.shake > 0 ? (Math.random() - 0.5) * this.cam.shake : 0;
    return {
      x: Math.round(cw / 2 + (rx - ry) * (TILE_W / 2) + shakeX),
      y: Math.round(ch / 2 + (rx + ry) * (TILE_H / 2) + shakeY),
    };
  }

  worldToScreenUnshaken(wx, wy) {
    const cw = this.canvas.width;
    const ch = this.canvas.height;
    const rx = wx - this.cam.x;
    const ry = wy - this.cam.y;
    return {
      x: cw / 2 + (rx - ry) * (TILE_W / 2),
      y: ch / 2 + (rx + ry) * (TILE_H / 2),
    };
  }

  screenToWorld(sx, sy) {
    const rx = sx - this.canvas.width / 2;
    const ry = sy - this.canvas.height / 2;
    const wx = (rx / (TILE_W / 2) + ry / (TILE_H / 2)) / 2 + this.cam.x;
    const wy = (ry / (TILE_H / 2) - rx / (TILE_W / 2)) / 2 + this.cam.y;
    return { x: wx, y: wy };
  }

  render() {
    const ctx = this.ctx;
    const cw = this.canvas.width;
    const ch = this.canvas.height;

    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = this.currentZone?.palette?.bg || '#07090e';
    ctx.fillRect(0, 0, cw, ch);

    this._renderIsoFloor(ctx);
    this._renderPortalsAndSecrets(ctx);
    this._renderGroundZones(ctx);
    this._renderCorpses(ctx);
    this._renderGroundDrops(ctx);
    this._renderAurasAndRings(ctx);
    this._renderDepthSortedActors(ctx);
    this._renderSlashesAndProjectiles(ctx);
    this._renderInspectorOverlays(ctx);
    this._renderParticlesAndFloatText(ctx);
    this._renderSafeZoneBadge(ctx);
  }

  _isInViewport(wx, wy, marginX = 160, marginY = 220) {
    const cw = this.canvas.width;
    const ch = this.canvas.height;
    const sc = this.worldToScreen(wx, wy);
    return sc.x >= -marginX && sc.x <= cw + marginX && sc.y >= -marginY && sc.y <= ch + marginY;
  }

  _renderIsoFloor(ctx) {
    const cw = this.canvas.width;
    const ch = this.canvas.height;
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

    ctx.imageSmoothingEnabled = false;
    for (let cy = minCy; cy <= maxCy; cy++) {
      for (let cx = minCx; cx <= maxCx; cx++) {
        const chunkCanvas = getBakedChunkGround(this.currentZone, cx, cy, TILE_W, TILE_H);
        const centerSc = this.worldToScreen(chunkCanvas._centerWx, chunkCanvas._centerWy);
        const dx = Math.round(centerSc.x - chunkCanvas._originX);
        const dy = Math.round(centerSc.y - chunkCanvas._originY);
        if (dx + chunkCanvas.width < 0 || dx > cw || dy + chunkCanvas.height < 0 || dy > ch) {
          continue;
        }
        ctx.drawImage(chunkCanvas, dx, dy);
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
    const bx = Math.round((this.canvas.width - bw) / 2);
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

  _renderGroundZones(ctx) {
    // Belted Pig corrupt/corrupt2 ground pentagram AoE buff rings
    for (const e of this.enemies) {
      if (!e || e.hp <= 0 || !e.pigPentagramAura) continue;
      if (!this._isInViewport(e.x, e.y, 260, 220)) continue;
      const sc = this.worldToScreen(e.x, e.y);
      const rWorld = e.pigAuraRadius || 6.0;
      const rx = rWorld * 22;
      const ry = rx * 0.5;
      const pulse = 0.78 + Math.sin(this.time * 4.2 + e.x) * 0.16;
      const strokeCol = (e.pigPhase || 0) >= 3 ? '#ef4444' : '#c084fc';
      const fillCol = (e.pigPhase || 0) >= 3 ? 'rgba(239, 68, 68, 0.10)' : 'rgba(192, 132, 252, 0.10)';
      ctx.save();
      ctx.translate(sc.x, sc.y);
      ctx.scale(1, ry / Math.max(1, rx));
      ctx.globalAlpha = pulse;
      ctx.fillStyle = fillCol;
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = strokeCol;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, 0, rx * 0.88, 0, Math.PI * 2);
      ctx.stroke();
      // 5-pointed pentagram star inscribed in inner ring
      const starR = rx * 0.86;
      const rot = this.time * 0.25;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      for (let i = 0; i <= 5; i++) {
        const idx = (i * 2) % 5;
        const ang = rot - Math.PI / 2 + (idx / 5) * Math.PI * 2;
        const px = Math.cos(ang) * starR;
        const py = Math.sin(ang) * starR;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
      ctx.restore();
    }

    // Earthshatter squiggly/scraggly branching ground cracks
    for (const w of this.groundWedges) {
      const alpha = Math.max(0, Math.min(1, (w.life / w.maxLife) * 1.4));
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.globalAlpha = alpha;

      for (const fis of w.fissures || []) {
        const pts = fis.pts.map((pt) => this.worldToScreen(pt.x, pt.y));
        if (pts.length < 2) continue;

        // 1. Dark fissure core
        ctx.strokeStyle = '#090b10';
        ctx.lineWidth = fis.isSub ? 2.5 : 4.5;
        ctx.lineCap = 'square';
        ctx.lineJoin = 'miter';
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length; i++) {
          ctx.lineTo(pts[i].x, pts[i].y);
        }
        ctx.stroke();

        // 2. Warm/bright fracture rim highlight
        ctx.strokeStyle = fis.isSub ? '#d97706' : '#f59e0b';
        ctx.lineWidth = fis.isSub ? 1 : 2;
        ctx.beginPath();
        ctx.moveTo(pts[0].x + 1, pts[0].y - 1);
        for (let i = 1; i < pts.length; i++) {
          ctx.lineTo(pts[i].x + 1, pts[i].y - 1);
        }
        ctx.stroke();

        // 3. Crisp inner spark core on main cracks
        if (!fis.isSub) {
          ctx.strokeStyle = '#fef08a';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(pts[0].x, pts[0].y);
          for (let i = 1; i < Math.min(4, pts.length); i++) {
            ctx.lineTo(pts[i].x, pts[i].y);
          }
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    for (const z of this.groundZones) {
      const sc = this.worldToScreen(z.x, z.y);
      const lifeFrac = Math.max(0, Math.min(1, z.duration / z.maxDuration));
      const age = z.maxDuration - z.duration;
      const seed = (z.x * 13.7 + z.y * 7.3) || 1;

      if (z.zoneType === 'trap') {
        // Armed trigger radius + subtle steel glint shimmer + open/snapped Bear Trap sprite
        const rx = z.radius * (TILE_W * 0.5);
        const ry = z.radius * (TILE_H * 0.5);
        if (!z.snappedTimer) {
          const pulse = 0.65 + Math.sin(this.time * 5.5 + seed) * 0.25;
          this._drawDashedIsoRing(ctx, sc.x, sc.y, z.radius, `rgba(249, 115, 22, ${(0.52 * pulse).toFixed(3)})`);
          ctx.save();
          ctx.fillStyle = `rgba(249, 115, 22, ${(0.08 * pulse).toFixed(3)})`;
          ctx.beginPath();
          ctx.ellipse(sc.x, sc.y, rx * 0.52, ry * 0.52, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else {
          ctx.save();
          ctx.strokeStyle = 'rgba(244, 63, 94, 0.72)';
          ctx.lineWidth = 2.0;
          ctx.beginPath();
          ctx.ellipse(sc.x, sc.y, rx * 0.68, ry * 0.68, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
        const trapSpr = getVfxSprite(z.snappedTimer > 0 ? 'trap_closed' : 'trap_open');
        ctx.save();
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(trapSpr, sc.x - 19, sc.y - 19, 38, 38);
        ctx.restore();
      } else if (z.zoneType === 'barrage') {
        const rx = z.radius * (TILE_W * 0.5);
        const ry = z.radius * (TILE_H * 0.5);
        const pulse = 0.85 + Math.sin(this.time * 9) * 0.14;
        const fade = Math.min(1, lifeFrac * 1.6);
        ctx.save();
        ctx.fillStyle = `rgba(34, 197, 94, ${(0.11 * fade * pulse).toFixed(3)})`;
        ctx.beginPath();
        ctx.ellipse(sc.x, sc.y, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        this._drawDashedIsoRing(ctx, sc.x, sc.y, z.radius, 'rgba(74, 222, 128, 0.78)');
        ctx.save();
        ctx.globalAlpha = fade * pulse;
        ctx.strokeStyle = '#86efac';
        ctx.lineWidth = 1.8;
        // Inner pulsing hunter reticle + 4 cardinal sight ticks
        ctx.beginPath();
        ctx.ellipse(sc.x, sc.y, rx * 0.42, ry * 0.42, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(sc.x - 18, sc.y);
        ctx.lineTo(sc.x - 6, sc.y);
        ctx.moveTo(sc.x + 6, sc.y);
        ctx.lineTo(sc.x + 18, sc.y);
        ctx.moveTo(sc.x, sc.y - 9);
        ctx.lineTo(sc.x, sc.y - 3);
        ctx.moveTo(sc.x, sc.y + 3);
        ctx.lineTo(sc.x, sc.y + 9);
        ctx.stroke();
        for (let k = 0; k < 4; k++) {
          const a = this.time * 2.2 + (k / 4) * Math.PI * 2;
          const bx = sc.x + Math.cos(a) * rx * 0.85;
          const by = sc.y + Math.sin(a) * ry * 0.85;
          ctx.fillStyle = k % 2 === 0 ? '#fde047' : '#86efac';
          ctx.fillRect(Math.round(bx) - 2, Math.round(by) - 2, 4, 4);
        }
        ctx.restore();
      } else if (z.zoneType === 'snare') {
        // Crippling Snare: tangled thorny briar vines, barbed snare wires & iron anchor pegs
        const rx = z.radius * (TILE_W * 0.5);
        const ry = z.radius * (TILE_H * 0.5);
        const fade = Math.min(1, lifeFrac * 2.2);
        ctx.save();
        ctx.globalAlpha = 0.88 * fade;
        // Deep moss-teal briar bed wash
        ctx.fillStyle = 'rgba(20, 83, 45, 0.24)';
        ctx.beginPath();
        ctx.ellipse(sc.x, sc.y, rx * 0.92, ry * 0.92, 0, 0, Math.PI * 2);
        ctx.fill();
        // Subtle dashed snare perimeter
        this._drawDashedIsoRing(ctx, sc.x, sc.y, z.radius, 'rgba(45, 212, 191, 0.65)');
        // Crisscrossing barbed snare wires + briar vines across the zone
        const pegCount = 6;
        const pegs = [];
        for (let k = 0; k < pegCount; k++) {
          const a = (k / pegCount) * Math.PI * 2 + 0.35;
          pegs.push({
            x: sc.x + Math.cos(a) * rx * 0.86,
            y: sc.y + Math.sin(a) * ry * 0.86,
          });
        }
        // Dark thorny briar under-vines
        ctx.strokeStyle = '#14532d';
        ctx.lineWidth = 2.8;
        for (let k = 0; k < pegCount; k++) {
          const p0 = pegs[k];
          const p1 = pegs[(k + 2) % pegCount];
          const midX = (p0.x + p1.x) * 0.5 + Math.sin(seed + k * 2.1) * 6;
          const midY = (p0.y + p1.y) * 0.5 + Math.cos(seed + k * 1.7) * 3;
          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.quadraticCurveTo(midX, midY, p1.x, p1.y);
          ctx.stroke();
        }
        // Teal-glinting barbed wire highlight + thorns
        ctx.strokeStyle = '#2dd4bf';
        ctx.lineWidth = 1.4;
        for (let k = 0; k < pegCount; k++) {
          const p0 = pegs[k];
          const p1 = pegs[(k + 3) % pegCount];
          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(p1.x, p1.y);
          ctx.stroke();
          // Tiny thorn barbs along wire
          for (let b = 1; b <= 2; b++) {
            const bx = p0.x + (p1.x - p0.x) * (b / 3);
            const by = p0.y + (p1.y - p0.y) * (b / 3);
            ctx.fillStyle = b % 2 === 0 ? '#5eead4' : '#4ade80';
            ctx.fillRect(Math.round(bx) - 1, Math.round(by) - 2, 3, 4);
          }
        }
        // Spiked iron anchor pegs around perimeter
        for (const peg of pegs) {
          ctx.fillStyle = '#334155';
          ctx.fillRect(Math.round(peg.x) - 2, Math.round(peg.y) - 4, 4, 6);
          ctx.fillStyle = '#94a3b8';
          ctx.fillRect(Math.round(peg.x) - 1, Math.round(peg.y) - 5, 2, 2);
        }
        // Rising mint-teal briar spore glints inside snare
        for (let k = 0; k < 5; k++) {
          const phase = (this.time * 1.7 + k * 0.41 + seed) % 1;
          const a = seed + k * 1.9;
          const sx = sc.x + Math.cos(a) * rx * 0.55;
          const sy = sc.y + Math.sin(a) * ry * 0.55 - phase * 11;
          ctx.globalAlpha = (1 - phase) * 0.78 * fade;
          ctx.fillStyle = k % 2 === 0 ? '#5eead4' : '#86efac';
          ctx.fillRect(Math.round(sx) - 1, Math.round(sy) - 1, 3, 3);
        }
        ctx.restore();
      } else if (z.zoneType === 'rupture') {
        // Spiritual Rupture: elaborate multi-layered occult sigil + embedded void rune star + converging streaks
        const rx = z.radius * (TILE_W * 0.5);
        const ry = z.radius * (TILE_H * 0.5);
        const charge = Math.max(0.08, lifeFrac);
        const rot = this.time * 2.8;
        ctx.save();
        ctx.imageSmoothingEnabled = false;

        // Pulsing violet void floor wash
        ctx.fillStyle = `rgba(168, 85, 247, ${(0.12 + (1 - charge) * 0.14).toFixed(3)})`;
        ctx.beginPath();
        ctx.ellipse(sc.x, sc.y, rx * 0.96, ry * 0.96, 0, 0, Math.PI * 2);
        ctx.fill();

        // Embedded isometric Rupture Void Sigil sprite contracting toward detonation
        const rupSpr = getVfxSprite('rupture_void_sigil');
        if (rupSpr) {
          ctx.save();
          ctx.globalAlpha = 0.78;
          const scaleFactor = 0.72 + charge * 0.76;
          const rw = Math.round(rx * scaleFactor);
          const rh = Math.round(ry * scaleFactor);
          ctx.drawImage(rupSpr, Math.round(sc.x - rw / 2), Math.round(sc.y - rh / 2), rw, rh);
          ctx.restore();
        }

        // Outer void halo ring
        ctx.globalAlpha = 0.86;
        ctx.strokeStyle = '#a855f7';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.ellipse(sc.x, sc.y, rx, ry, 0, 0, Math.PI * 2);
        ctx.stroke();

        // Inner contracting sigil ring
        ctx.strokeStyle = '#f5d0fe';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.ellipse(sc.x, sc.y, rx * charge, ry * charge, 0, 0, Math.PI * 2);
        ctx.stroke();

        // Rotating 8-point arcane rune star + glyphs
        ctx.strokeStyle = '#e879f9';
        ctx.lineWidth = 1.6;
        for (let k = 0; k < 4; k++) {
          const a0 = rot + (k / 4) * Math.PI;
          const a1 = a0 + Math.PI;
          ctx.beginPath();
          ctx.moveTo(sc.x + Math.cos(a0) * rx * 0.9, sc.y + Math.sin(a0) * ry * 0.9);
          ctx.lineTo(sc.x + Math.cos(a1) * rx * 0.9, sc.y + Math.sin(a1) * ry * 0.9);
          ctx.stroke();
        }
        // Converging void energy streaks + spirit embers
        for (let k = 0; k < 8; k++) {
          const a = -rot * 1.45 + (k / 8) * Math.PI * 2;
          const sx = sc.x + Math.cos(a) * rx * (0.3 + charge * 0.68);
          const sy = sc.y + Math.sin(a) * ry * (0.3 + charge * 0.68);
          ctx.fillStyle = k % 2 === 0 ? '#ffffff' : '#e879f9';
          ctx.fillRect(Math.round(sx) - 2, Math.round(sy) - 2, 4, 4);
        }
        // Blazing implosion core diamond
        ctx.fillStyle = '#e879f9';
        ctx.fillRect(sc.x - 6, sc.y - 4, 12, 8);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(sc.x - 3, sc.y - 2, 6, 4);
        ctx.restore();
      } else if (z.zoneType === 'tempest') {
        // Tempest Surge: crackling electric storm rune circle + embedded storm sigil + orbiting arc nodes
        const rx = z.radius * (TILE_W * 0.5);
        const ry = z.radius * (TILE_H * 0.5);
        const fade = Math.min(1, lifeFrac * 2.5);
        const rot = this.time * 3.4;
        const pulse = 0.95 + Math.sin(this.time * 8.5 + seed) * 0.05;
        ctx.save();
        ctx.imageSmoothingEnabled = false;
        ctx.globalAlpha = 0.86 * fade;

        // Soft ozone-cyan floor charge wash
        ctx.fillStyle = 'rgba(56, 189, 248, 0.12)';
        ctx.beginPath();
        ctx.ellipse(sc.x, sc.y, rx * 0.94, ry * 0.94, 0, 0, Math.PI * 2);
        ctx.fill();

        // Embedded pulsing Storm Rune Sigil sprite
        const stormSpr = getVfxSprite('storm_rune_sigil');
        if (stormSpr) {
          ctx.save();
          ctx.globalAlpha = 0.68 * fade;
          const sw = Math.round(rx * 1.38 * pulse);
          const sh = Math.round(ry * 1.38 * pulse);
          ctx.drawImage(stormSpr, Math.round(sc.x - sw / 2), Math.round(sc.y - sh / 2), sw, sh);
          ctx.restore();
        }

        ctx.strokeStyle = '#0284c7';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.ellipse(sc.x, sc.y, rx, ry, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#7dd3fc';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.ellipse(sc.x, sc.y, rx * 0.74, ry * 0.74, 0, rot, rot + Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        // Crackling electric nodes + short perimeter arcs around storm rim
        for (let k = 0; k < 6; k++) {
          const a = rot * 0.85 + (k / 6) * Math.PI * 2;
          const sx = sc.x + Math.cos(a) * rx * 0.9;
          const sy = sc.y + Math.sin(a) * ry * 0.9;
          ctx.fillStyle = k % 2 === 0 ? '#ffffff' : '#38bdf8';
          ctx.fillRect(Math.round(sx) - 2, Math.round(sy) - 2, 4, 4);
        }
        ctx.restore();
      } else if (z.zoneType === 'consecrated') {
        // Consecrated Ground: stained-glass cathedral rose-window circle with ivory-gold halos & ascending grace motes
        const rx = z.radius * (TILE_W * 0.5);
        const ry = z.radius * (TILE_H * 0.5);
        const fade = Math.min(1, lifeFrac * 2.4);
        const rot = this.time * 0.95;
        const pulse = 0.96 + Math.sin(this.time * 5.2 + seed) * 0.04;
        ctx.save();
        ctx.imageSmoothingEnabled = false;
        ctx.globalAlpha = 0.88 * fade;

        // Soft luminous ivory-gold sanctum wash
        ctx.fillStyle = 'rgba(254, 240, 138, 0.12)';
        ctx.beginPath();
        ctx.ellipse(sc.x, sc.y, rx * 0.95, ry * 0.95, 0, 0, Math.PI * 2);
        ctx.fill();

        // Embedded isometric cathedral rose-window sigil sprite
        const roseSpr = getVfxSprite('consecrated_rose_sigil');
        if (roseSpr) {
          ctx.save();
          ctx.globalAlpha = 0.72 * fade;
          const rw = Math.round(rx * 1.44 * pulse);
          const rh = Math.round(ry * 1.44 * pulse);
          ctx.drawImage(roseSpr, Math.round(sc.x - rw / 2), Math.round(sc.y - rh / 2), rw, rh);
          ctx.restore();
        }

        // Outer golden cathedral halo + crisp ivory inner rim
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.ellipse(sc.x, sc.y, rx, ry, 0, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = '#fef9c3';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.ellipse(sc.x, sc.y, rx * 0.74, ry * 0.74, 0, 0, Math.PI * 2);
        ctx.stroke();

        // Rotating 4-point solar cross arms
        ctx.strokeStyle = 'rgba(254, 240, 138, 0.78)';
        ctx.lineWidth = 1.6;
        for (let k = 0; k < 2; k++) {
          const a0 = rot + (k * Math.PI) * 0.5;
          const a1 = a0 + Math.PI;
          ctx.beginPath();
          ctx.moveTo(sc.x + Math.cos(a0) * rx * 0.92, sc.y + Math.sin(a0) * ry * 0.92);
          ctx.lineTo(sc.x + Math.cos(a1) * rx * 0.92, sc.y + Math.sin(a1) * ry * 0.92);
          ctx.stroke();
        }
        // Cardinal pearl-sky & ivory rune stones along rim
        for (let k = 0; k < 8; k++) {
          const a = rot + (k / 8) * Math.PI * 2;
          const sx = sc.x + Math.cos(a) * rx * 0.87;
          const sy = sc.y + Math.sin(a) * ry * 0.87;
          ctx.fillStyle = k % 2 === 0 ? '#ffffff' : '#bae6fd';
          ctx.fillRect(Math.round(sx) - 2, Math.round(sy) - 2, 4, 4);
        }
        // Gentle ascending emerald-gold healing grace motes inside the sanctum
        for (let k = 0; k < 6; k++) {
          const ma = seed * 2.1 + (k / 6) * Math.PI * 2 + this.time * 0.45;
          const radF = 0.25 + ((k * 0.29) % 0.55);
          const mx = sc.x + Math.cos(ma) * rx * radF;
          const rise = ((this.time * 22 + k * 9) % 24);
          const my = sc.y + Math.sin(ma) * ry * radF - rise;
          ctx.globalAlpha = Math.max(0, (1 - rise / 24) * 0.85 * fade);
          ctx.fillStyle = k % 3 === 0 ? '#86efac' : k % 2 === 0 ? '#ffffff' : '#fef08a';
          ctx.fillRect(Math.round(mx) - 1, Math.round(my) - 1, 3, 3);
        }
        ctx.restore();
      } else if (z.zoneType === 'caltrops') {
        // Caltrop Mire: toxic emerald mist wash + glinting iron caltrops + rising acid vapor bubbles
        const rx = z.radius * (TILE_W * 0.5);
        const ry = z.radius * (TILE_H * 0.5);
        const fade = Math.min(1, lifeFrac * 2.4);
        ctx.save();
        ctx.imageSmoothingEnabled = false;
        ctx.globalAlpha = 0.90 * fade;
        // Faint venomous floor puddle wash
        ctx.fillStyle = 'rgba(34, 197, 94, 0.11)';
        ctx.beginPath();
        ctx.ellipse(sc.x, sc.y, rx * 0.94, ry * 0.94, 0, 0, Math.PI * 2);
        ctx.fill();
        this._drawDashedIsoRing(ctx, sc.x, sc.y, z.radius, 'rgba(74, 222, 128, 0.62)');
        for (let k = 0; k < 16; k++) {
          const ang = seed * 3.1 + k * 2.39996;
          const distFrac = 0.16 + ((k * 0.37) % 0.74);
          const cx = Math.round(sc.x + Math.cos(ang) * rx * distFrac);
          const cy = Math.round(sc.y + Math.sin(ang) * ry * distFrac);
          // Iron tetrahedron caltrop base + upturned poisoned spike
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(cx - 5, cy + 1, 10, 2);
          ctx.fillStyle = '#334155';
          ctx.fillRect(cx - 4, cy, 8, 2);
          ctx.fillStyle = '#cbd5e1';
          ctx.fillRect(cx - 3, cy - 1, 6, 2);
          ctx.fillRect(cx - 1, cy - 4, 2, 4);
          // Glowing toxic emerald venom tip
          ctx.fillStyle = (k + Math.floor(this.time * 5)) % 3 === 0 ? '#dcfce7' : '#4ade80';
          ctx.fillRect(cx - 1, cy - 5, 2, 2);
        }
        // Rising toxic emerald fumes above caltrops
        for (let k = 0; k < 6; k++) {
          const phase = (this.time * 0.85 + k * 0.18 + seed * 0.13) % 1;
          const ang = seed + k * 1.1;
          const bx = sc.x + Math.cos(ang) * rx * (0.25 + (k % 3) * 0.22);
          const by = sc.y + Math.sin(ang) * ry * (0.25 + (k % 3) * 0.22) - phase * 18;
          ctx.globalAlpha = Math.max(0, (1 - phase) * 0.72 * fade);
          ctx.fillStyle = k % 2 === 0 ? '#86efac' : '#4ade80';
          ctx.fillRect(Math.round(bx) - 1, Math.round(by) - 1, 3, 3);
        }
        ctx.restore();
      } else if (z.zoneType === 'wither') {
        // Wither Toll: crisp obsidian & spectral-teal necromantic rune circle with counter-rotating hexagram
        const rx = z.radius * (TILE_W * 0.5);
        const ry = z.radius * (TILE_H * 0.5);
        const fade = Math.min(1, lifeFrac * 2.4);
        const rot = this.time * 0.65 + seed;
        ctx.save();
        ctx.imageSmoothingEnabled = false;
        ctx.globalAlpha = 0.86 * fade;

        // Outer & inner etched spectral teal rune rings
        ctx.beginPath();
        ctx.ellipse(sc.x, sc.y, rx, ry, 0, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(13, 148, 136, 0.14)';
        ctx.fill();
        ctx.strokeStyle = '#2dd4bf';
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.beginPath();
        ctx.ellipse(sc.x, sc.y, rx * 0.72, ry * 0.72, 0, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(94, 234, 212, 0.65)';
        ctx.lineWidth = 1.4;
        ctx.stroke();

        // Twin interlocking triangles (necromantic hexagram)
        ctx.strokeStyle = 'rgba(45, 212, 191, 0.72)';
        ctx.lineWidth = 1.4;
        for (let tri = 0; tri < 2; tri++) {
          ctx.beginPath();
          for (let v = 0; v < 3; v++) {
            const a = rot * (tri === 0 ? 1 : -1) + (v / 3) * Math.PI * 2 + tri * (Math.PI / 3);
            const vx = sc.x + Math.cos(a) * rx * 0.84;
            const vy = sc.y + Math.sin(a) * ry * 0.84;
            if (v === 0) ctx.moveTo(vx, vy);
            else ctx.lineTo(vx, vy);
          }
          ctx.closePath();
          ctx.stroke();
        }

        // Six perimeter bone-teal rune nodes + rising soul wisps
        for (let k = 0; k < 6; k++) {
          const a = rot + (k / 6) * Math.PI * 2;
          const nx = sc.x + Math.cos(a) * rx * 0.88;
          const ny = sc.y + Math.sin(a) * ry * 0.88;
          ctx.fillStyle = k % 2 === 0 ? '#ccfbf1' : '#2dd4bf';
          ctx.fillRect(Math.round(nx) - 2, Math.round(ny) - 2, 4, 4);
          const rise = ((this.time * 1.1 + k * 0.17) % 1) * 16;
          ctx.fillStyle = 'rgba(94, 234, 212, 0.75)';
          ctx.fillRect(Math.round(nx) - 1, Math.round(ny - 4 - rise), 2, 4);
        }
        // Central pulsing necromantic skull seal embedded in the hexagram
        const sigil = getVfxSprite('death_brand_mark');
        const sigilPulse = 0.42 + Math.sin(this.time * 5.2 + seed) * 0.16;
        ctx.globalAlpha = sigilPulse * fade;
        ctx.drawImage(sigil, Math.round(sc.x - 14), Math.round(sc.y - 10), 28, 20);
        ctx.restore();
      } else if (z.zoneType === 'hallowed') {
        // Paladin Judgment Seal / Sanctuary Seal: crisp rotating solar octagon & counter-rotating diamonds
        const rx = z.radius * (TILE_W * 0.5);
        const ry = z.radius * (TILE_H * 0.5);
        const fade = Math.min(1, lifeFrac * 2.4);
        const rot = this.time * 0.55 + seed;
        ctx.save();
        ctx.imageSmoothingEnabled = false;
        ctx.globalAlpha = 0.88 * fade;

        ctx.beginPath();
        ctx.ellipse(sc.x, sc.y, rx, ry, 0, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(245, 158, 11, 0.13)';
        ctx.fill();
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Twin interlocking squares (8-point solar star seal)
        ctx.strokeStyle = 'rgba(254, 240, 138, 0.78)';
        ctx.lineWidth = 1.5;
        for (let sq = 0; sq < 2; sq++) {
          ctx.beginPath();
          for (let v = 0; v < 4; v++) {
            const a = rot * (sq === 0 ? 1 : -1) + (v / 4) * Math.PI * 2 + sq * (Math.PI / 4);
            const vx = sc.x + Math.cos(a) * rx * 0.86;
            const vy = sc.y + Math.sin(a) * ry * 0.86;
            if (v === 0) ctx.moveTo(vx, vy);
            else ctx.lineTo(vx, vy);
          }
          ctx.closePath();
          ctx.stroke();
        }

        // 8 perimeter golden rune studs + rising amber embers
        for (let k = 0; k < 8; k++) {
          const a = rot + (k / 8) * Math.PI * 2;
          const nx = sc.x + Math.cos(a) * rx * 0.88;
          const ny = sc.y + Math.sin(a) * ry * 0.88;
          ctx.fillStyle = k % 2 === 0 ? '#ffffff' : '#fde047';
          ctx.fillRect(Math.round(nx) - 2, Math.round(ny) - 2, 4, 4);
          if (k % 2 === 0) {
            const rise = ((this.time * 1.2 + k * 0.14) % 1) * 18;
            ctx.fillStyle = 'rgba(254, 240, 138, 0.82)';
            ctx.fillRect(Math.round(nx) - 1, Math.round(ny - 4 - rise), 2, 4);
          }
        }
        // Central pulsing golden-azure Solar Judgment emblem embedded in the seal
        const sigil = getVfxSprite('solar_judgment_sigil');
        const sigilPulse = 0.52 + Math.sin(this.time * 5.0 + seed) * 0.18;
        ctx.globalAlpha = sigilPulse * fade;
        ctx.drawImage(sigil, Math.round(sc.x - 16), Math.round(sc.y - 11), 32, 22);
        ctx.restore();
      } else {
        // Organic multi-layered pixel-art cloud/fog AoE (miasma, smoke)
        this._drawPixelCloudAoE(ctx, sc.x, sc.y, z.radius, z.zoneType, lifeFrac, age, seed);
        if (z.zoneType === 'miasma') {
          // Rising occult violet rune diamonds + subtle coven hex-ring shimmer inside Miasma mist
          const rx = z.radius * (TILE_W * 0.44);
          const ry = z.radius * (TILE_H * 0.44);
          const fade = Math.min(1, lifeFrac * 2.5);
          ctx.save();
          ctx.imageSmoothingEnabled = false;
          ctx.globalAlpha = 0.46 * fade;
          ctx.strokeStyle = '#e879f9';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.ellipse(sc.x, sc.y, rx * 0.72, ry * 0.72, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.globalAlpha = 0.82 * fade;
          for (let k = 0; k < 7; k++) {
            const phase = (this.time * 0.95 + k * 0.19 + seed * 0.1) % 1;
            const ang = seed + k * 1.15 + this.time * 0.25;
            const gx = sc.x + Math.cos(ang) * rx * (0.3 + (k % 3) * 0.24);
            const gy = sc.y + Math.sin(ang) * ry * (0.3 + (k % 3) * 0.24) - phase * 22;
            ctx.fillStyle = k % 3 === 0 ? '#ffffff' : k % 2 === 0 ? '#e879f9' : '#c084fc';
            ctx.fillRect(Math.round(gx) - 1, Math.round(gy) - 3, 2, 6);
            ctx.fillRect(Math.round(gx) - 3, Math.round(gy) - 1, 6, 2);
          }
          ctx.restore();
        } else if (z.zoneType === 'smoke') {
          // Swirling obsidian-violet shadow-veil shimmer & ninja smoke wisps inside Smoke Bomb
          const rx = z.radius * (TILE_W * 0.44);
          const ry = z.radius * (TILE_H * 0.44);
          const fade = Math.min(1, lifeFrac * 2.5);
          const rot = this.time * 1.4 + seed;
          ctx.save();
          ctx.imageSmoothingEnabled = false;
          ctx.globalAlpha = 0.48 * fade;
          ctx.strokeStyle = '#94a3b8';
          ctx.lineWidth = 1.6;
          ctx.setLineDash([6, 6]);
          ctx.beginPath();
          ctx.ellipse(sc.x, sc.y, rx * 0.80, ry * 0.80, 0, rot, rot + Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.globalAlpha = 0.78 * fade;
          for (let k = 0; k < 6; k++) {
            const phase = (this.time * 0.8 + k * 0.21 + seed * 0.1) % 1;
            const ang = seed + k * 1.05 - this.time * 0.35;
            const gx = sc.x + Math.cos(ang) * rx * (0.28 + (k % 3) * 0.24);
            const gy = sc.y + Math.sin(ang) * ry * (0.28 + (k % 3) * 0.24) - phase * 20;
            ctx.fillStyle = k % 3 === 0 ? '#f43f5e' : k % 2 === 0 ? '#c084fc' : '#cbd5e1';
            ctx.fillRect(Math.round(gx) - 2, Math.round(gy) - 1, 4, 2);
            ctx.fillRect(Math.round(gx) - 1, Math.round(gy) - 2, 2, 4);
          }
          ctx.restore();
        }
      }
    }
  }

  _drawDashedIsoRing(ctx, cx, cy, radius, strokeColor) {
    const rx = radius * (TILE_W * 0.5);
    const ry = radius * (TILE_H * 0.5);
    ctx.save();
    ctx.setLineDash([4, 6]);
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  }

  _drawPixelCloudAoE(ctx, cx, cy, radius, theme, lifeFrac, age, seed) {
    const palettes = {
      miasma: { outer: '#6d28d9', inner: '#a855f7', wisp: '#c084fc', ring: 'rgba(192, 132, 252, 0.42)' },
      smoke: { outer: '#334155', inner: '#475569', wisp: '#7e22ce', ring: 'rgba(148, 163, 184, 0.36)' },
      hallowed: { outer: '#d97706', inner: '#f59e0b', wisp: '#fef08a', ring: 'rgba(253, 224, 71, 0.45)' },
      wither: { outer: '#0f766e', inner: '#14b8a6', wisp: '#5eead4', ring: 'rgba(94, 234, 212, 0.42)' },
      snare: { outer: '#0f766e', inner: '#14b8a6', wisp: '#2dd4bf', ring: 'rgba(45, 212, 191, 0.45)' },
      noxious: { outer: '#3f6212', inner: '#65a30d', wisp: '#a3e635', ring: 'rgba(163, 230, 53, 0.40)' },
      poison: { outer: '#15803d', inner: '#22c55e', wisp: '#86efac', ring: 'rgba(134, 239, 172, 0.42)' },
      cryo: { outer: '#0e7490', inner: '#22d3ee', wisp: '#cffafe', ring: 'rgba(108, 227, 255, 0.42)' },
      burning: { outer: '#44403c', inner: '#ea580c', wisp: '#fb923c', ring: 'rgba(251, 146, 60, 0.42)' },
      arcane: { outer: '#6b21a8', inner: '#a855f7', wisp: '#e879f9', ring: 'rgba(232, 121, 249, 0.42)' },
    };
    const pal = palettes[theme] || palettes.miasma;

    const spawnScale = Math.min(1, Math.max(0.25, age * 4.5));
    const breath = 1 + Math.sin(this.time * 2.8 + seed) * 0.04;
    const fade = Math.min(1, lifeFrac * 3.5);
    const rx = radius * (TILE_W * 0.5) * spawnScale * breath;
    const ry = radius * (TILE_H * 0.5) * spawnScale * breath;

    ctx.save();
    ctx.imageSmoothingEnabled = false;

    // 1. Subtle dotted/dashed pixel perimeter ring for true radius readability
    ctx.globalAlpha = fade * 0.85;
    ctx.setLineDash([4, 6]);
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.strokeStyle = pal.ring;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.setLineDash([]);

    // 2. Outer faint mist wisps (pixel-snapped cloud puffs)
    const outerCount = 11;
    for (let i = 0; i < outerCount; i++) {
      const a = (i / outerCount) * Math.PI * 2 + this.time * 0.45 + seed;
      const distF = 0.58 + 0.24 * Math.sin(i * 2.3 + this.time * 1.4);
      const px = Math.round((cx + Math.cos(a) * rx * distF) / 2) * 2;
      const py = Math.round((cy + Math.sin(a) * ry * distF) / 2) * 2;
      const pw = Math.round((18 + 8 * Math.sin(i + this.time * 2)) * spawnScale);
      const ph = Math.round(pw * 0.52);

      ctx.globalAlpha = fade * 0.22;
      ctx.fillStyle = pal.outer;
      ctx.fillRect(px - Math.floor(pw / 2), py - Math.floor(ph / 2), pw, ph);
      ctx.fillRect(px - Math.floor(pw * 0.35), py - Math.floor(ph * 0.7), Math.floor(pw * 0.7), Math.floor(ph * 0.4));
    }

    // 3. Denser inner swirling cloud puffs + bright pixel wisps
    const innerCount = 8;
    for (let i = 0; i < innerCount; i++) {
      const a = (i / innerCount) * Math.PI * 2 - this.time * 0.72 + seed * 1.7;
      const distF = 0.16 + 0.36 * Math.abs(Math.cos(i * 1.9 + this.time * 1.1));
      const px = Math.round((cx + Math.cos(a) * rx * distF) / 2) * 2;
      const py = Math.round((cy + Math.sin(a) * ry * distF) / 2) * 2;
      const pw = Math.round((14 + 6 * Math.cos(i * 2 + this.time * 2.5)) * spawnScale);
      const ph = Math.round(pw * 0.5);

      ctx.globalAlpha = fade * 0.32;
      ctx.fillStyle = pal.inner;
      ctx.fillRect(px - Math.floor(pw / 2), py - Math.floor(ph / 2), pw, ph);

      ctx.globalAlpha = fade * 0.45;
      ctx.fillStyle = pal.wisp;
      ctx.fillRect(px - 3, py - 2, 6, 3);
    }

    ctx.restore();
  }

  _renderCorpses(ctx) {
    const spr = getTintedSprite('corpse', 'base');
    const isNecro = this.player?.classKey === 'necromancer';
    for (let i = 0; i < this.corpses.length; i++) {
      const c = this.corpses[i];
      if (!this._isInViewport(c.x, c.y, 80, 80)) continue;
      const sc = this.worldToScreen(c.x, c.y);
      const fade = Math.min(1, c.life / 2.5);
      ctx.save();
      ctx.globalAlpha = fade;
      ctx.imageSmoothingEnabled = false;
      if (isNecro) {
        const pulse = 0.55 + Math.sin(this.time * 4.5 + i * 1.7) * 0.25;
        ctx.fillStyle = `rgba(20, 184, 166, ${(0.18 * pulse).toFixed(3)})`;
        ctx.beginPath();
        ctx.ellipse(sc.x, sc.y - 3, 18, 9, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = `rgba(94, 234, 212, ${(0.52 * pulse).toFixed(3)})`;
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }
      ctx.drawImage(spr, sc.x - 16, sc.y - 22, 32, 32);
      if (isNecro) {
        const rise1 = ((this.time * 0.9 + i * 0.37) % 1) * 14;
        const rise2 = ((this.time * 0.9 + i * 0.37 + 0.5) % 1) * 14;
        ctx.fillStyle = '#5eead4';
        ctx.fillRect(Math.round(sc.x - 6), Math.round(sc.y - 8 - rise1), 2, 3);
        ctx.fillStyle = '#ccfbf1';
        ctx.fillRect(Math.round(sc.x + 5), Math.round(sc.y - 6 - rise2), 2, 2);
      }
      ctx.restore();
    }
  }

  _renderGroundDrops(ctx) {
    const inspectActive = this.isInspectModifierActive();
    const showLabels = inspectActive || this.showLabelsToggle;

    ctx.save();
    ctx.imageSmoothingEnabled = false;
    for (const d of this.groundDrops) {
      if (!this._isInViewport(d.x, d.y, 180, 120)) continue;
      const sc = this.worldToScreen(d.x, d.y);
      const isHovered = inspectActive && this.hoveredDrop === d;
      drawFloorLootDrop(ctx, d, sc.x, sc.y, this.time, isHovered, { showLabel: showLabels });
    }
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
      if (d.screenPos && Math.hypot(sx - d.screenPos.x, sy - d.screenPos.y) <= 18) {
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

  _renderAurasAndRings(ctx) {
    // Player active buff rings (all revamped classes use orbiting sprites / body sparks instead of flat floor circles)
    const p = this.player;
    const pSc = this.worldToScreen(p.x, p.y);
    if (
      p.shield > 0 &&
      !(p.activeBuffs.ironWard > 0) &&
      this.classId !== 'ranger' &&
      this.classId !== 'witch' &&
      this.classId !== 'cleric' &&
      this.classId !== 'necromancer' &&
      this.classId !== 'paladin'
    ) {
      this._drawAuraEllipse(ctx, pSc, 1.15, 'rgba(253, 224, 71, 0.22)', '#fde047');
    }
    if (p.activeBuffs?.rally > 0) {
      // Rallying Roar active brass-gold war-banner ground ring
      const rot = this.time * 1.3;
      const rx = 27;
      const ry = 13;
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.globalAlpha = 0.70;
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(pSc.x, pSc.y + 1, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();
      for (let k = 0; k < 4; k++) {
        const a = rot + (k / 4) * Math.PI * 2;
        const sx = pSc.x + Math.cos(a) * rx;
        const sy = pSc.y + 1 + Math.sin(a) * ry;
        ctx.fillStyle = k % 2 === 0 ? '#fef08a' : '#f59e0b';
        ctx.fillRect(Math.round(sx) - 2, Math.round(sy) - 2, 4, 4);
      }
      ctx.restore();
    }
    if (p.activeBuffs?.beastCommand > 0) {
      // Beast Command active emerald-gold primal bond ring beneath Ranger and active Pet
      const pulse = 0.72 + Math.sin(this.time * 6.5) * 0.22;
      const rot = this.time * 1.9;
      const targets = [pSc];
      if (this.partnerUnlocked && this.partner && this.partner.reviveTimer <= 0) {
        targets.push(this.worldToScreen(this.partner.x, this.partner.y));
      }
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      for (const scPt of targets) {
        const rx = 28;
        const ry = 13;
        ctx.fillStyle = `rgba(52, 211, 153, ${(0.12 * pulse).toFixed(3)})`;
        ctx.beginPath();
        ctx.ellipse(scPt.x, scPt.y + 1, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = `rgba(52, 211, 153, ${(0.78 * pulse).toFixed(3)})`;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.ellipse(scPt.x, scPt.y + 1, rx, ry, 0, 0, Math.PI * 2);
        ctx.stroke();
        for (let k = 0; k < 4; k++) {
          const a = rot + (k / 4) * Math.PI * 2;
          const sx = scPt.x + Math.cos(a) * rx;
          const sy = scPt.y + 1 + Math.sin(a) * ry;
          ctx.fillStyle = k % 2 === 0 ? '#fde047' : '#34d399';
          ctx.fillRect(Math.round(sx) - 2, Math.round(sy) - 2, 4, 4);
        }
      }
      ctx.restore();
    }
    if (p.activeBuffs?.pace > 0) {
      // Hunting Pace active wind-stride emerald-lime haste ring
      const rot = this.time * 3.2;
      const rx = 25;
      const ry = 11;
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.globalAlpha = 0.78;
      ctx.strokeStyle = '#4ade80';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([7, 4]);
      ctx.beginPath();
      ctx.ellipse(pSc.x, pSc.y + 1, rx, ry, 0, rot, rot + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      for (let k = 0; k < 4; k++) {
        const a = -rot * 1.15 + (k / 4) * Math.PI * 2;
        const sx = pSc.x + Math.cos(a) * rx;
        const sy = pSc.y + 1 + Math.sin(a) * ry;
        ctx.fillStyle = k % 2 === 0 ? '#fef08a' : '#86efac';
        ctx.fillRect(Math.round(sx) - 2, Math.round(sy) - 2, 4, 4);
      }
      ctx.restore();
    }
    if (p.stealthTimer > 0) {
      // Active Assassin Stealth cloak veil & drifting shadow-crimson rim
      const pulse = 0.68 + Math.sin(this.time * 7.5) * 0.24;
      const rot = -this.time * 2.1;
      const rx = 26;
      const ry = 12;
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = `rgba(30, 27, 75, ${(0.22 * pulse).toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(pSc.x, pSc.y + 1, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = `rgba(168, 85, 247, ${(0.76 * pulse).toFixed(3)})`;
      ctx.lineWidth = 1.6;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.ellipse(pSc.x, pSc.y + 1, rx, ry, 0, rot, rot + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      for (let k = 0; k < 4; k++) {
        const a = rot + (k / 4) * Math.PI * 2;
        const sx = pSc.x + Math.cos(a) * rx;
        const sy = pSc.y + 1 + Math.sin(a) * ry;
        ctx.fillStyle = k % 2 === 0 ? '#f43f5e' : '#c084fc';
        ctx.fillRect(Math.round(sx) - 2, Math.round(sy) - 2, 4, 4);
      }
      ctx.restore();
    }
    if (p.activeBuffs?.bloodlust > 0) {
      // Bloodlust active crimson frenzy ground pulse & orbiting rage sparks
      const pulse = 0.72 + Math.sin(this.time * 8.0) * 0.24;
      const rot = this.time * 2.4;
      const rx = 29;
      const ry = 14;
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = `rgba(225, 29, 72, ${(0.15 * pulse).toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(pSc.x, pSc.y + 1, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = `rgba(244, 63, 94, ${(0.84 * pulse).toFixed(3)})`;
      ctx.lineWidth = 2.0;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.ellipse(pSc.x, pSc.y + 1, rx, ry, 0, rot, rot + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      for (let k = 0; k < 4; k++) {
        const a = -rot + (k / 4) * Math.PI * 2;
        const sx = pSc.x + Math.cos(a) * rx;
        const sy = pSc.y + 1 + Math.sin(a) * ry;
        ctx.fillStyle = k % 2 === 0 ? '#fff1f2' : '#f43f5e';
        ctx.fillRect(Math.round(sx) - 2, Math.round(sy) - 2, 4, 4);
      }
      ctx.restore();
    }
    if (p.activeBuffs?.arcaneWard > 0) {
      // Familiar's Pact active hexagonal occult Arcane Ward ring & orbiting rune pips
      const pulse = 0.74 + Math.sin(this.time * 6.0) * 0.20;
      const rot = -this.time * 1.5;
      const rx = 30;
      const ry = 14;
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = `rgba(168, 85, 247, ${(0.14 * pulse).toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(pSc.x, pSc.y + 1, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = `rgba(232, 121, 249, ${(0.82 * pulse).toFixed(3)})`;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      for (let v = 0; v < 6; v++) {
        const a = rot + (v / 6) * Math.PI * 2;
        const vx = pSc.x + Math.cos(a) * rx;
        const vy = pSc.y + 1 + Math.sin(a) * ry;
        if (v === 0) ctx.moveTo(vx, vy);
        else ctx.lineTo(vx, vy);
      }
      ctx.closePath();
      ctx.stroke();
      for (let k = 0; k < 6; k++) {
        const a = rot + (k / 6) * Math.PI * 2;
        const sx = pSc.x + Math.cos(a) * rx;
        const sy = pSc.y + 1 + Math.sin(a) * ry;
        ctx.fillStyle = k % 2 === 0 ? '#ffffff' : '#c084fc';
        ctx.fillRect(Math.round(sx) - 2, Math.round(sy) - 2, 4, 4);
      }
      ctx.restore();
    }
    if (p.activeBuffs?.bastionRetribution > 0) {
      // Armed Bastion of Justice rotating golden-azure octagonal retribution ward
      const pulse = 0.72 + Math.sin(this.time * 6.5) * 0.22;
      const rot = this.time * 1.35;
      const rx = 34;
      const ry = 16;
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = `rgba(251, 191, 36, ${(0.16 * pulse).toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(pSc.x, pSc.y + 1, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = `rgba(253, 224, 71, ${(0.84 * pulse).toFixed(3)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let v = 0; v < 8; v++) {
        const a = rot + (v / 8) * Math.PI * 2;
        const vx = pSc.x + Math.cos(a) * rx;
        const vy = pSc.y + 1 + Math.sin(a) * ry;
        if (v === 0) ctx.moveTo(vx, vy);
        else ctx.lineTo(vx, vy);
      }
      ctx.closePath();
      ctx.stroke();
      // Rotating royal-azure & gold corner ward studs
      for (let k = 0; k < 4; k++) {
        const a = -rot * 1.2 + (k / 4) * Math.PI * 2;
        const sx = pSc.x + Math.cos(a) * (rx * 0.92);
        const sy = pSc.y + 1 + Math.sin(a) * (ry * 0.92);
        ctx.fillStyle = k % 2 === 0 ? '#60a5fa' : '#fef9c3';
        ctx.fillRect(Math.round(sx) - 2, Math.round(sy) - 2, 4, 4);
      }
      ctx.restore();
    }
    if (p.activeBuffs?.divineBlessing > 0) {
      // Divine Blessing active angelic halo & luminous ivory-pearl sanctum ring
      const rot = this.time * 1.4;
      const rx = 25;
      const ry = 12;
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.globalAlpha = 0.72;
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(pSc.x, pSc.y + 1, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();
      for (let k = 0; k < 4; k++) {
        const a = rot + (k / 4) * Math.PI * 2;
        const sx = pSc.x + Math.cos(a) * rx;
        const sy = pSc.y + 1 + Math.sin(a) * ry;
        ctx.fillStyle = k % 2 === 0 ? '#ffffff' : '#bae6fd';
        ctx.fillRect(Math.round(sx) - 2, Math.round(sy) - 2, 4, 4);
      }
      const haloSpr = getVfxSprite('sanctum_halo_crest');
      if (haloSpr) {
        const bob = Math.sin(this.time * 4.5) * 2.5;
        ctx.globalAlpha = 0.84;
        ctx.drawImage(haloSpr, Math.round(pSc.x - 16), Math.round(pSc.y - 68 + bob), 32, 18);
      }
      ctx.restore();
    }
    if (p.bubbleTimer > 0) {
      const bubbleSpr = getVfxSprite('immunity_bubble');
      const pulse = 1 + Math.sin(this.time * 10) * 0.04;
      const size = Math.round(66 * pulse);
      const rot = this.time * 2.6;
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      // Prismatic golden-pearl Sanctuary Aegis outer ring
      ctx.globalAlpha = 0.65;
      ctx.strokeStyle = '#bae6fd';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(pSc.x, pSc.y - 18, size * 0.52, rot, rot + Math.PI * 1.45);
      ctx.stroke();
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(pSc.x, pSc.y - 18, size * 0.52, rot + Math.PI, rot + Math.PI * 2.2);
      ctx.stroke();
      ctx.globalAlpha = 0.94;
      ctx.drawImage(bubbleSpr, Math.round(pSc.x - size / 2), Math.round(pSc.y - 18 - size / 2), size, size);
      // 4 orbiting diamond light glints on the Sanctuary Aegis shell
      for (let k = 0; k < 4; k++) {
        const a = rot + (k / 4) * Math.PI * 2;
        const gx = pSc.x + Math.cos(a) * (size * 0.52);
        const gy = pSc.y - 18 + Math.sin(a) * (size * 0.52);
        ctx.fillStyle = k % 2 === 0 ? '#ffffff' : '#fef08a';
        ctx.fillRect(Math.round(gx) - 2, Math.round(gy) - 2, 4, 4);
      }
      ctx.restore();
    }

    // Note: Ossuary Ward & Holy Pillars are depth-sorted in _renderDepthSortedActors()

    // Enemy active buff indicators (+ATK / +HP / +SPD / +DEF / Empower aura buffs), source rings, Hunter's Mark / Hex crests & boss telegraphs
    for (const e of this.enemies) {
      if (e.isPackLeader && e.packAura) {
        const esc = this.worldToScreen(e.x, e.y);
        const pulse = 0.8 + Math.sin(this.time * 4 + e.x) * 0.15;
        const hex = e.packAura.color || '#fbbf24';
        const rHex = parseInt(hex.slice(1, 3), 16) || 251;
        const gHex = parseInt(hex.slice(3, 5), 16) || 191;
        const bHex = parseInt(hex.slice(5, 7), 16) || 36;
        this._drawAuraEllipse(
          ctx,
          esc,
          e.packAura.radius || 4.8,
          `rgba(${rHex}, ${gHex}, ${bHex}, ${(0.06 * pulse).toFixed(3)})`,
          `rgba(${rHex}, ${gHex}, ${bHex}, ${(0.42 * pulse).toFixed(3)})`
        );
      }
      if (e.auraBuffs?.atkMult > 1) {
        const esc = this.worldToScreen(e.x, e.y);
        this._drawAuraEllipse(ctx, esc, 0.62, 'rgba(244, 63, 94, 0.08)', 'rgba(251, 113, 133, 0.45)');
      }
      if (e.auraBuffs?.maxHpMult > 1) {
        const esc = this.worldToScreen(e.x, e.y);
        this._drawAuraEllipse(ctx, esc, 0.72, 'rgba(16, 185, 129, 0.07)', 'rgba(52, 211, 153, 0.45)');
      }
      if (e.auraBuffs?.speedMult > 1) {
        const esc = this.worldToScreen(e.x, e.y);
        this._drawAuraEllipse(ctx, esc, 0.66, 'rgba(56, 189, 248, 0.07)', 'rgba(56, 189, 248, 0.45)');
      }
      if (e.auraBuffs?.defMult > 1) {
        const esc = this.worldToScreen(e.x, e.y);
        this._drawAuraEllipse(ctx, esc, 0.68, 'rgba(251, 191, 36, 0.07)', 'rgba(251, 191, 36, 0.45)');
      }
      if (e.auraBuffs?.empoweredBy) {
        const esc = this.worldToScreen(e.x, e.y);
        this._drawAuraEllipse(ctx, esc, 0.70, 'rgba(192, 132, 252, 0.07)', 'rgba(192, 132, 252, 0.45)');
      }
      if ((e.markedTimer || 0) > 0) {
        const esc = this.worldToScreen(e.x, e.y);
        const markSpr = getVfxSprite('hunters_mark');
        if (markSpr) {
          const bob = Math.sin(this.time * 7 + (e.id || 0)) * 2.5;
          const hPx = Math.round(getEnemyWorldHeightM(e) * 28);
          ctx.save();
          ctx.imageSmoothingEnabled = false;
          ctx.drawImage(markSpr, Math.round(esc.x - 11), Math.round(esc.y - hPx - 24 + bob), 22, 22);
          ctx.restore();
        }
      }
      if ((e.hexedTimer || 0) > 0) {
        const esc = this.worldToScreen(e.x, e.y);
        const hexSpr = getVfxSprite('hex_sigil');
        if (hexSpr) {
          const bob = Math.sin(this.time * 6.5 + (e.id || 0) * 1.3) * 2.5;
          const hPx = Math.round(getEnemyWorldHeightM(e) * 28);
          const xOff = (e.markedTimer || 0) > 0 ? 12 : 0;
          ctx.save();
          ctx.imageSmoothingEnabled = false;
          ctx.drawImage(hexSpr, Math.round(esc.x - 11 + xOff), Math.round(esc.y - hPx - 25 + bob), 22, 22);
          ctx.restore();
        }
      }
      // Punchy ARPG boss telegraph ground indicators
      if (e.isBoss && e.activeTelegraph) {
        this._renderBossTelegraph(ctx, e.activeTelegraph);
      }
    }

    // Click-Move destination indicators
    for (const m of this.moveMarkers) {
      const sc = this.worldToScreen(m.x, m.y);
      const t = 1 - m.life / m.maxLife;
      const rad = 16 * (1 - t * 0.45);
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - t);
      ctx.strokeStyle = '#4cc2ff';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(sc.x, sc.y - rad * 0.5);
      ctx.lineTo(sc.x + rad, sc.y);
      ctx.lineTo(sc.x, sc.y + rad * 0.5);
      ctx.lineTo(sc.x - rad, sc.y);
      ctx.closePath();
      ctx.stroke();
      ctx.restore();
    }

    // Tab-locked isometric target reticle (scaled to enemy hitbox footprint)
    const locked = this.getLockedTarget();
    if (locked) {
      const lsc = this.worldToScreen(locked.x, locked.y);
      const pulse = 1 + Math.sin(this.time * 8) * 0.08;
      const baseRx = Math.max(24, Math.round(getEnemyHitRadius(locked) * 34));
      const rx = baseRx * pulse;
      const ry = baseRx * 0.5 * pulse;
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.strokeStyle = '#f5c542';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(lsc.x, lsc.y + 1, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();
      // 4 crisp corner pips
      ctx.fillStyle = '#e64855';
      ctx.fillRect(Math.round(lsc.x - rx) - 2, Math.round(lsc.y) - 1, 5, 4);
      ctx.fillRect(Math.round(lsc.x + rx) - 3, Math.round(lsc.y) - 1, 5, 4);
      ctx.fillRect(Math.round(lsc.x) - 2, Math.round(lsc.y - ry) - 2, 4, 5);
      ctx.fillRect(Math.round(lsc.x) - 2, Math.round(lsc.y + ry) - 1, 4, 5);
      ctx.restore();
    }

    for (const r of this.rings) {
      const t = 1 - r.life / r.maxLife;
      const sc = this.worldToScreen(r.x, r.y);
      const rad = r.contract
        ? r.maxRadius * Math.max(0.15, 1 - t * 0.82)
        : r.maxRadius * (0.25 + t * 0.75);
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - t);
      ctx.beginPath();
      ctx.ellipse(sc.x, sc.y, rad * (TILE_W * 0.5), rad * (TILE_H * 0.5), 0, 0, Math.PI * 2);
      ctx.strokeStyle = r.color;
      ctx.lineWidth = r.contract ? 3.5 : 3;
      ctx.stroke();
      ctx.restore();
    }
  }

  _drawAuraEllipse(ctx, sc, radius, fill, stroke) {
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(sc.x, sc.y, radius * (TILE_W * 0.5), radius * (TILE_H * 0.5), 0, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  }

  _renderBossTelegraph(ctx, tel) {
    const progress = Math.max(0, Math.min(1, 1 - tel.timer / Math.max(0.01, tel.maxTimer)));
    ctx.save();
    ctx.imageSmoothingEnabled = false;

    if (tel.kind === 'slam' || tel.kind === 'summon_pressure') {
      const sc = this.worldToScreen(tel.x, tel.y);
      const col = tel.kind === 'summon_pressure' ? '192, 132, 252' : '239, 68, 68';
      const stroke = tel.kind === 'summon_pressure' ? '#c084fc' : '#f87171';
      this._drawAuraEllipse(ctx, sc, tel.radius, `rgba(${col}, 0.14)`, stroke);
      this._drawAuraEllipse(ctx, sc, Math.max(0.25, tel.radius * progress), `rgba(${col}, 0.28)`, '#fde047');
    } else if (tel.kind === 'cleave') {
      const origin = this.worldToScreen(tel.x, tel.y);
      const arcHalf = 0.78;
      const steps = 8;
      ctx.beginPath();
      ctx.moveTo(origin.x, origin.y);
      for (let i = 0; i <= steps; i++) {
        const a = tel.angle - arcHalf + (i / steps) * (arcHalf * 2);
        const pt = this.worldToScreen(tel.x + Math.cos(a) * tel.radius, tel.y + Math.sin(a) * tel.radius);
        ctx.lineTo(pt.x, pt.y);
      }
      ctx.closePath();
      ctx.fillStyle = `rgba(239, 68, 68, ${0.18 + progress * 0.28})`;
      ctx.fill();
      ctx.strokeStyle = progress > 0.75 ? '#fde047' : '#f87171';
      ctx.lineWidth = 2;
      ctx.stroke();
    } else if (tel.kind === 'charge') {
      const perpX = -tel.dirY * (tel.width * 0.5);
      const perpY = tel.dirX * (tel.width * 0.5);
      const endX = tel.x + tel.dirX * tel.length;
      const endY = tel.y + tel.dirY * tel.length;
      const fillEndX = tel.x + tel.dirX * tel.length * progress;
      const fillEndY = tel.y + tel.dirY * tel.length * progress;

      const c1 = this.worldToScreen(tel.x + perpX, tel.y + perpY);
      const c2 = this.worldToScreen(endX + perpX, endY + perpY);
      const c3 = this.worldToScreen(endX - perpX, endY - perpY);
      const c4 = this.worldToScreen(tel.x - perpX, tel.y - perpY);

      ctx.beginPath();
      ctx.moveTo(c1.x, c1.y);
      ctx.lineTo(c2.x, c2.y);
      ctx.lineTo(c3.x, c3.y);
      ctx.lineTo(c4.x, c4.y);
      ctx.closePath();
      ctx.fillStyle = 'rgba(239, 68, 68, 0.16)';
      ctx.fill();
      ctx.strokeStyle = '#f87171';
      ctx.lineWidth = 2;
      ctx.stroke();

      const f2 = this.worldToScreen(fillEndX + perpX, fillEndY + perpY);
      const f3 = this.worldToScreen(fillEndX - perpX, fillEndY - perpY);
      ctx.beginPath();
      ctx.moveTo(c1.x, c1.y);
      ctx.lineTo(f2.x, f2.y);
      ctx.lineTo(f3.x, f3.y);
      ctx.lineTo(c4.x, c4.y);
      ctx.closePath();
      ctx.fillStyle = 'rgba(251, 146, 60, 0.34)';
      ctx.fill();
    }

    ctx.restore();
  }

  _renderDepthSortedActors(ctx) {
    ctx.imageSmoothingEnabled = false;
    const drawables = this._drawables;
    drawables.length = 0;

    for (const obs of this.obstacles) {
      if (obs.destroyed) continue;
      const obsMarginX = 180 + (obs.w || 1) * 32;
      const obsMarginY = 240 + (obs.heightM || 2) * 32;
      if (!this._isInViewport(obs.x, obs.y, obsMarginX, obsMarginY)) continue;
      const kind = String(obs.kind || '').toLowerCase();
      if (
        kind === 'gate_arch' ||
        kind === 'cathedral_arch' ||
        kind === 'ruin_arch' ||
        kind === 'cavern_arch' ||
        kind === 'obsidian_arch'
      ) {
        drawables.push({
          depth: obs.x + obs.y - 0.35,
          kind: 'obstacle',
          layer: 'base',
          data: obs,
        });
        drawables.push({
          depth: obs.x + obs.y + (obs.depthOffset ?? 0.65),
          kind: 'obstacle',
          layer: 'overhead',
          data: obs,
        });
      } else if (isStructureKind(kind)) {
        const w = obs.w ?? 1;
        const h = obs.h ?? 1;
        const footprintBias =
          w >= 2.0 || h >= 2.0
            ? (w + h) * 0.25
            : Math.min(0.45, (w + h) * 0.1);
        const depth = obs.x + obs.y + (obs.depthOffset || footprintBias);
        drawables.push({ depth, kind: 'obstacle', layer: 'full', data: obs });
      } else {
        // Ground-level hazards/patches like lava_pool & wildflower_patch sort behind actors
        const baseDepth =
          kind === 'lava_pool' || kind === 'wildflower_patch'
            ? obs.x + obs.y - 2.0
            : obs.x + obs.y;
        const depth = baseDepth + (obs.depthOffset ?? 0);
        drawables.push({ depth, kind: 'obstacle', layer: 'full', data: obs });
      }
    }
    for (const g of this.ghosts) {
      if (!this._isInViewport(g.x, g.y)) continue;
      drawables.push({ depth: g.x + g.y - 0.05, kind: 'ghost', data: g });
    }
    for (const orb of this.xpOrbs) {
      if (!this._isInViewport(orb.x, orb.y, 60, 60)) continue;
      drawables.push({ depth: orb.x + orb.y, kind: 'orb', data: orb });
    }

    drawables.push({ depth: this.player.x + this.player.y, kind: 'player', data: this.player });

    // Depth-sorted orbiting sprites (Necromancer Ossuary Ward, Cleric Holy Pillars, Warrior Iron Bastion)
    if (this.player.orbitBuff) {
      const ob = this.player.orbitBuff;
      for (let i = 0; i < ob.count; i++) {
        const a = this.time * 4.2 + (i / ob.count) * Math.PI * 2;
        const ox = this.player.x + Math.cos(a) * ob.radius;
        const oy = this.player.y + Math.sin(a) * ob.radius;
        drawables.push({
          depth: ox + oy,
          kind: 'orbit',
          data: { ox, oy, type: ob.type, index: i },
        });
      }
    }
    if (this.player.activeBuffs?.ironWard > 0) {
      for (let i = 0; i < 3; i++) {
        const a = this.time * 3.1 + (i / 3) * Math.PI * 2;
        const ox = this.player.x + Math.cos(a) * 0.92;
        const oy = this.player.y + Math.sin(a) * 0.92;
        drawables.push({
          depth: ox + oy,
          kind: 'orbit',
          data: { ox, oy, type: 'iron_bastion', index: i },
        });
      }
    }
    if (this.player.activeBuffs?.aegis > 0) {
      for (let i = 0; i < 3; i++) {
        const a = this.time * 3.4 + (i / 3) * Math.PI * 2;
        const ox = this.player.x + Math.cos(a) * 1.0;
        const oy = this.player.y + Math.sin(a) * 1.0;
        drawables.push({
          depth: ox + oy,
          kind: 'orbit',
          data: { ox, oy, type: 'holy_crest', index: i },
        });
      }
    }
    for (const sp of this.earthSpikes) {
      drawables.push({
        depth: sp.x + sp.y,
        kind: 'earth_spike',
        data: sp,
      });
    }

    if (this.partner && this.partnerUnlocked && this.partner.reviveTimer <= 0) {
      drawables.push({ depth: this.partner.x + this.partner.y, kind: 'partner', data: this.partner });
    }
    for (const sk of this.minions) {
      drawables.push({ depth: sk.x + sk.y, kind: 'minion', data: sk });
    }
    for (const e of this.enemies) {
      if (!this._isInViewport(e.x, e.y, e.isBoss ? 220 : 160, e.isBoss ? 260 : 220)) continue;
      drawables.push({ depth: e.x + e.y, kind: 'enemy', data: e });
    }
    for (const npc of this.npcs || []) {
      if (!this._isInViewport(npc.x, npc.y)) continue;
      drawables.push({ depth: npc.x + npc.y, kind: 'npc', data: npc });
    }
    for (const ex of this.edgeExits || []) {
      if (!this._isInViewport(ex.x, ex.y, 220, 180)) continue;
      drawables.push({ depth: ex.x + ex.y, kind: 'edge_portal', data: ex });
    }

    drawables.sort((a, b) => a.depth - b.depth);

    const nearestNpc = this.getNearestInteractableNpc();
    const npcAvoidRects = [];
    if (this.npcs?.length) {
      for (const obs of this.obstacles) {
        if (obs.destroyed) continue;
        const kind = String(obs.kind || '').toLowerCase();
        if (kind !== 'camp_tent' && kind !== 'banner' && kind !== 'royal_banner') continue;
        if (!this._isInViewport(obs.x, obs.y, 240, 260)) continue;
        const osc = this.worldToScreen(obs.x, obs.y);
        const bounds = getObstacleScreenBounds(obs, osc.x, osc.y) || (
          (kind === 'banner' || kind === 'royal_banner')
            ? { left: osc.x - 22, right: osc.x + 22, top: osc.y - 120, bottom: osc.y + 4 }
            : null
        );
        if (bounds) npcAvoidRects.push(bounds);
      }
    }
    const playerDepth = this.player ? this.player.x + this.player.y : 0;
    const playerSc = this.player ? this.worldToScreen(this.player.x, this.player.y) : null;
    const playerBodyRect = playerSc
      ? getPlayerScreenBodyRect(playerSc.x, playerSc.y, HERO_RENDER_PX_SCALED)
      : null;

    for (const item of drawables) {
      if (item.kind === 'obstacle') {
        this._drawObstacle(ctx, item.data, item.layer, item.depth, playerDepth, playerBodyRect);
      } else if (item.kind === 'pillar') {
        this._drawIsoPillar(ctx, item.data);
      } else if (item.kind === 'orb') {
        const sc = this.worldToScreen(item.data.x, item.data.y);
        const bob = Math.sin(this.time * 7 + item.data.x) * 3;
        ctx.fillStyle = '#4cc2ff';
        ctx.fillRect(sc.x - 3, sc.y - 10 + bob, 6, 6);
        ctx.fillStyle = '#e0f2fe';
        ctx.fillRect(sc.x - 1, sc.y - 8 + bob, 2, 2);
      } else if (item.kind === 'ghost') {
        const g = item.data;
        const sc = this.worldToScreen(g.x, g.y);
        const spr = getTintedSprite(g.spriteKey || 'hero', 'cryo');
        const ghostSize = Math.round(58 * RENDER_SCALE);
        ctx.save();
        ctx.imageSmoothingEnabled = false;
        ctx.globalAlpha = (g.life / g.maxLife) * 0.45;
        ctx.translate(sc.x, sc.y);
        if (g.flip) ctx.scale(-1, 1);
        ctx.drawImage(spr, -47, -86, ghostSize, ghostSize);
        ctx.restore();
      } else if (item.kind === 'player') {
        this._drawSpriteActor(ctx, item.data, this.classId, 'base', HERO_RENDER_PX_SCALED, false, null, true);
      } else if (item.kind === 'orbit') {
        const { ox, oy, type, index } = item.data;
        const osc = this.worldToScreen(ox, oy);
        if (type === 'holy_pillars') {
          const shimmer = 0.88 + Math.sin(this.time * 9 + index * 1.7) * 0.12;
          ctx.save();
          ctx.imageSmoothingEnabled = false;
          // Soft luminous golden-ivory ground halo + cruciform ground mark
          ctx.fillStyle = 'rgba(254, 240, 138, 0.24)';
          ctx.beginPath();
          ctx.ellipse(osc.x, osc.y, 15, 7, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = 'rgba(253, 224, 71, 0.58)';
          ctx.fillRect(osc.x - 13, osc.y - 2, 26, 4);
          ctx.fillRect(osc.x - 4, osc.y - 6, 8, 12);

          // Outer cathedral amber-gold cruciform aura
          ctx.globalAlpha = 0.44 * shimmer;
          ctx.fillStyle = '#f59e0b';
          ctx.fillRect(osc.x - 10, osc.y - 68, 20, 68);
          ctx.fillRect(osc.x - 18, osc.y - 48, 36, 12);

          // Inner luminous white-gold shaft & crossbeam
          ctx.globalAlpha = 0.94;
          ctx.fillStyle = '#fde047';
          ctx.fillRect(osc.x - 5, osc.y - 64, 10, 64);
          ctx.fillRect(osc.x - 15, osc.y - 46, 30, 8);

          // Pearl-sky cathedral side glints
          ctx.fillStyle = '#bae6fd';
          ctx.fillRect(osc.x - 6, osc.y - 54, 2, 34);
          ctx.fillRect(osc.x + 4, osc.y - 54, 2, 34);

          // Pure white blazing core & diamond cross-intersection star
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(osc.x - 2, osc.y - 60, 4, 60);
          ctx.fillRect(osc.x - 11, osc.y - 44, 22, 3);
          ctx.fillRect(osc.x - 4, osc.y - 47, 8, 8);

          // Ascending white-gold & pearl-sky light motes
          const moteY = (this.time * 48 + index * 17) % 58;
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(osc.x - 8, Math.round(osc.y - 8 - moteY), 3, 3);
          ctx.fillStyle = '#bae6fd';
          ctx.fillRect(osc.x + 6, Math.round(osc.y - 18 - ((moteY * 0.85) % 48)), 3, 3);
          ctx.fillStyle = '#fef08a';
          ctx.fillRect(osc.x - 1, Math.round(osc.y - 26 - ((moteY * 1.1) % 36)), 2, 4);
          ctx.restore();
        } else if (type === 'iron_bastion') {
          const spr = getVfxSprite('iron_shield_plate');
          const bob = Math.sin(this.time * 6 + index * 2.1) * 3;
          const tailAng = this.time * 4.0 + index * 2.1;
          ctx.save();
          ctx.imageSmoothingEnabled = false;
          // Cold forged-steel ground glint + cobalt-steel orbital wake arc
          ctx.fillStyle = 'rgba(96, 165, 250, 0.24)';
          ctx.beginPath();
          ctx.ellipse(osc.x, osc.y - 2, 11, 5, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = 'rgba(59, 130, 246, 0.56)';
          ctx.lineWidth = 3.2;
          ctx.beginPath();
          ctx.arc(Math.round(osc.x), Math.round(osc.y - 21 + bob), 14, tailAng, tailAng + Math.PI * 0.95);
          ctx.stroke();
          ctx.strokeStyle = 'rgba(224, 242, 254, 0.88)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(Math.round(osc.x), Math.round(osc.y - 21 + bob), 14, tailAng + 0.25, tailAng + Math.PI * 0.72);
          ctx.stroke();
          ctx.drawImage(spr, Math.round(osc.x - 14), Math.round(osc.y - 35 + bob), 28, 28);
          ctx.restore();
        } else if (type === 'holy_crest') {
          const spr = getVfxSprite('holy_crest');
          const bob = Math.sin(this.time * 6.5 + index * 2.1) * 3.5;
          const tailAng = this.time * 4.2 + index * 2.1;
          ctx.save();
          ctx.imageSmoothingEnabled = false;
          // Golden ground glint + azure-gold orbital wake arc
          ctx.fillStyle = 'rgba(251, 191, 36, 0.24)';
          ctx.beginPath();
          ctx.ellipse(osc.x, osc.y - 2, 10, 4.5, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = 'rgba(96, 165, 250, 0.52)';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(Math.round(osc.x), Math.round(osc.y - 22 + bob), 14, tailAng, tailAng + Math.PI * 0.9);
          ctx.stroke();
          ctx.strokeStyle = 'rgba(254, 240, 138, 0.85)';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(Math.round(osc.x), Math.round(osc.y - 22 + bob), 12, tailAng + 0.15, tailAng + Math.PI * 0.75);
          ctx.stroke();
          ctx.drawImage(spr, Math.round(osc.x - 13), Math.round(osc.y - 35 + bob), 26, 26);
          ctx.restore();
        } else if (type === 'blessed_hammers') {
          const spr = getVfxSprite('blessed_hammer');
          const spin = this.time * 18 + index * 2.1;
          ctx.save();
          ctx.imageSmoothingEnabled = false;
          // Warm golden ground reflection beneath spiraling hammer
          ctx.fillStyle = 'rgba(245, 158, 11, 0.24)';
          ctx.beginPath();
          ctx.ellipse(osc.x, osc.y - 2, 13, 6, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.translate(Math.round(osc.x), Math.round(osc.y - 21));
          ctx.strokeStyle = 'rgba(245, 158, 11, 0.52)';
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.arc(0, 0, 16, spin, spin + Math.PI * 1.25);
          ctx.stroke();
          ctx.strokeStyle = 'rgba(254, 249, 195, 0.92)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(0, 0, 15, spin + 0.2, spin + Math.PI * 0.95);
          ctx.stroke();
          ctx.rotate(spin);
          ctx.drawImage(spr, -16, -16, 32, 32);
          ctx.restore();
        } else if (type === 'ossuary_ward') {
          const spr = getVfxSprite(index % 2 === 0 ? 'ossuary_skull_ward' : 'ossuary_rib_ward');
          const bob = Math.sin(this.time * 6.5 + index * 1.6) * 3.5;
          const tailAng = this.time * 3.8 + index * 2.1;
          ctx.save();
          ctx.imageSmoothingEnabled = false;
          // Soft spectral teal ground glow & sweeping orbital wake arc
          ctx.fillStyle = 'rgba(45, 212, 191, 0.22)';
          ctx.beginPath();
          ctx.ellipse(osc.x, osc.y - 2, 11, 5, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = 'rgba(94, 234, 212, 0.62)';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.arc(Math.round(osc.x), Math.round(osc.y - 22 + bob), 14, tailAng, tailAng + Math.PI * 0.95);
          ctx.stroke();
          ctx.drawImage(spr, Math.round(osc.x - 13), Math.round(osc.y - 35 + bob), 26, 26);
          ctx.restore();
        } else {
          const spr = getVfxSprite(index % 2 === 0 ? 'skull' : 'bone');
          ctx.save();
          ctx.imageSmoothingEnabled = false;
          ctx.drawImage(spr, osc.x - 14, osc.y - 28, 28, 28);
          ctx.restore();
        }
      } else if (item.kind === 'earth_spike') {
        const sp = item.data;
        const sc = this.worldToScreen(sp.x, sp.y);
        const age = 1 - sp.life / sp.maxLife;
        const spr = getVfxSprite(sp.spriteKey || 'earth_spike');
        if (sp.dropFromSky) {
          // Heavenly Verdict descending golden greatsword
          const dropT = Math.min(1, age / 0.14);
          const ease = 1 - Math.pow(1 - dropT, 3);
          const yOffset = (1 - ease) * 195;
          const alpha = age > 0.68 ? Math.max(0, (1 - age) / 0.32) : 1;
          const dw = Math.round(36 * sp.scale);
          const dh = Math.round(72 * sp.scale);
          ctx.save();
          ctx.imageSmoothingEnabled = false;
          ctx.globalAlpha = alpha;
          // Layered solar sunburst ground crater & crack flare beneath planted greatsword
          if (dropT >= 0.85) {
            ctx.fillStyle = 'rgba(245, 158, 11, 0.32)';
            ctx.beginPath();
            ctx.ellipse(sc.x, sc.y, 38, 17, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = 'rgba(254, 240, 138, 0.85)';
            ctx.lineWidth = 2;
            ctx.stroke();
            ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
            ctx.beginPath();
            ctx.ellipse(sc.x, sc.y, 18, 8, 0, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.drawImage(spr, Math.round(sc.x - dw / 2), Math.round(sc.y - dh + 10 - yOffset), dw, dh);
          ctx.restore();
        } else if (sp.floatCrest) {
          // Floating Death Command / Paladin Angelic Wings / Retribution Cross crest
          const pop = age < 0.16 ? 0.55 + (age / 0.16) * 0.55 : 1 + Math.sin(age * Math.PI * 4) * 0.08;
          const alpha = age > 0.68 ? Math.max(0, (1 - age) / 0.32) : 0.96;
          const riseY = 26 + age * 22;
          const natW = spr.width || 26;
          const natH = spr.height || 26;
          const baseScale = (30 * sp.scale * pop) / Math.max(natW, natH);
          const cw = Math.round(natW * baseScale);
          const ch = Math.round(natH * baseScale);
          ctx.save();
          ctx.imageSmoothingEnabled = false;
          ctx.globalAlpha = alpha;
          ctx.fillStyle = sp.glowColor || 'rgba(45, 212, 191, 0.24)';
          ctx.beginPath();
          ctx.ellipse(sc.x, sc.y, 22 * sp.scale, 10 * sp.scale, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.drawImage(spr, Math.round(sc.x - cw / 2), Math.round(sc.y - riseY - ch / 2), cw, ch);
          ctx.restore();
        } else {
          const rise = age < 0.22 ? age / 0.22 : 1;
          const alpha = age > 0.7 ? Math.max(0, (1 - age) / 0.3) : 1;
          const dw = Math.round((sp.spriteKey === 'ice_spike' ? 22 : sp.spriteKey === 'bastion_pillar_ward' ? 26 : 30) * sp.scale);
          const dh = Math.round((sp.spriteKey === 'ice_spike' ? 34 : sp.spriteKey === 'bastion_pillar_ward' ? 44 : 38) * sp.scale * rise);
          ctx.save();
          ctx.imageSmoothingEnabled = false;
          ctx.globalAlpha = alpha;
          if (sp.spriteKey === 'bone_grave_spike' || sp.spriteKey === 'marrow_spike' || sp.spriteKey === 'bastion_pillar_ward') {
            ctx.fillStyle = sp.spriteKey === 'marrow_spike'
              ? 'rgba(220, 38, 38, 0.32)'
              : sp.spriteKey === 'bastion_pillar_ward'
                ? 'rgba(251, 191, 36, 0.36)'
                : 'rgba(20, 184, 166, 0.30)';
            ctx.beginPath();
            ctx.ellipse(sc.x, sc.y + 1, 14 * sp.scale, 6 * sp.scale, 0, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.drawImage(spr, Math.round(sc.x - dw / 2), Math.round(sc.y - dh + 4), dw, Math.max(4, dh));
          ctx.restore();
        }
      } else if (item.kind === 'partner') {
        this._drawSpriteActor(
          ctx,
          item.data,
          this.partnerDef.spriteKey,
          this.partnerDef.variant,
          Math.round(55 * RENDER_SCALE * item.data.scale),
          true,
          '#f5c542'
        );
      } else if (item.kind === 'minion') {
        const sk = item.data;
        const skSc = this.worldToScreen(sk.x, sk.y);
        const skSizePx = Math.round(50 * RENDER_SCALE * (sk.scale || 1));
        if (sk.isColossus || (sk.frenzyTimer || 0) > 0) {
          ctx.save();
          ctx.imageSmoothingEnabled = false;
          const pulse = 0.65 + Math.sin(this.time * 8 + sk.x) * 0.25;
          if (sk.isColossus) {
            // Command rune ring beneath Bone Colossus
            this._drawAuraEllipse(
              ctx,
              skSc,
              0.78,
              'rgba(13, 148, 136, 0.20)',
              `rgba(94, 234, 212, ${(0.72 * pulse).toFixed(3)})`
            );
          }
          if ((sk.frenzyTimer || 0) > 0) {
            // Grave Frenzy active aura ring + orbiting cyan speed sparks
            const rx = sk.isColossus ? 28 : 17;
            const ry = sk.isColossus ? 13 : 8;
            ctx.strokeStyle = `rgba(94, 234, 212, ${(0.88 * pulse).toFixed(3)})`;
            ctx.lineWidth = sk.isColossus ? 2.4 : 1.8;
            ctx.beginPath();
            ctx.ellipse(skSc.x, skSc.y, rx, ry, 0, 0, Math.PI * 2);
            ctx.stroke();
            for (let k = 0; k < 2; k++) {
              const a = this.time * 7.5 + k * Math.PI + sk.y;
              const sx = skSc.x + Math.cos(a) * rx;
              const sy = skSc.y + Math.sin(a) * ry - 6;
              ctx.fillStyle = '#ccfbf1';
              ctx.fillRect(Math.round(sx) - 1, Math.round(sy) - 2, 3, 3);
            }
          }
          ctx.restore();
        }
        this._drawSpriteActor(
          ctx,
          sk,
          sk.spriteKey || 'skeleton',
          'base',
          skSizePx,
          true,
          sk.isColossus ? '#5eead4' : '#2dd4bf'
        );
        // Empowered Bone Colossus spectral shield ward halo & shield bar
        if (sk.isColossus && (sk.shield || 0) > 0) {
          ctx.save();
          ctx.imageSmoothingEnabled = false;
          const shAng = this.time * 3.2;
          ctx.strokeStyle = 'rgba(153, 246, 228, 0.72)';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(skSc.x, skSc.y - Math.round(skSizePx * 0.48), 24, shAng, shAng + Math.PI * 1.1);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(skSc.x, skSc.y - Math.round(skSizePx * 0.48), 24, shAng + Math.PI, shAng + Math.PI * 2.1);
          ctx.stroke();
          // Compact cyan shield bar above Colossus
          const bw = 34;
          const bx = skSc.x - bw / 2;
          const by = skSc.y - skSizePx - 11;
          const shFrac = Math.min(1, sk.shield / Math.max(1, sk.maxHp * 0.45));
          ctx.fillStyle = '#042f2e';
          ctx.fillRect(bx - 1, by - 1, bw + 2, 4);
          ctx.fillStyle = '#99f6e4';
          ctx.fillRect(bx, by, Math.max(2, Math.round(bw * shFrac)), 2);
          ctx.restore();
        }
      } else if (item.kind === 'enemy') {
        this._drawEnemyActor(ctx, item.data);
      } else if (item.kind === 'npc') {
        const npc = item.data;
        const sc = this.worldToScreen(npc.x, npc.y);
        const isNearby = nearestNpc === npc;
        const isHovered = this.hoveredNpc === npc;
        ctx.save();
        ctx.imageSmoothingEnabled = false;
        drawCompositeNpc(ctx, npc, sc.x, sc.y, this.time, isNearby, isHovered, {
          avoidRects: npcAvoidRects,
          canvasHeight: ctx.canvas?.height,
        });
        ctx.restore();
      } else if (item.kind === 'edge_portal') {
        const ex = item.data;
        const sc = this.worldToScreen(ex.x, ex.y);
        ctx.save();
        ctx.imageSmoothingEnabled = false;
        drawEdgePortalVisual(ctx, ex, sc.x, sc.y, this.time, 'pillars');
        const label = `[${ex.direction}] ${ex.label}`;
        const labelY = Math.round(sc.y - 48 * RENDER_SCALE);
        ctx.font = 'bold 10px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const tw = ctx.measureText(label).width;
        const pw = Math.round(tw + 12);
        const ph = 16;
        const px = Math.round(sc.x - pw / 2);
        const py = Math.round(labelY - ph / 2);
        ctx.fillStyle = 'rgba(9, 11, 16, 0.82)';
        ctx.fillRect(px, py, pw, ph);
        ctx.strokeStyle = 'rgba(251, 191, 36, 0.65)';
        ctx.lineWidth = 1;
        ctx.strokeRect(px + 0.5, py + 0.5, pw - 1, ph - 1);
        ctx.fillStyle = '#fef08a';
        ctx.fillText(label, sc.x, labelY + 0.5);
        ctx.restore();
      }
    }

    if (this.nearbyDen && !this.activeDenContext) {
      const den = this.nearbyDen;
      const sc = this.worldToScreen(den.x, den.y);
      const isCleared = this.clearedDens.has(den.id);
      const prompt = isCleared ? 'CLEARED DEN [G / CLICK]' : 'ENTER DEN [G / CLICK]';
      const py = Math.round(sc.y - 42 * RENDER_SCALE);
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const tw = ctx.measureText(prompt).width;
      const pw = Math.round(tw + 14);
      const ph = 18;
      const px = Math.round(sc.x - pw / 2);
      const boxY = Math.round(py - ph / 2);
      ctx.fillStyle = 'rgba(9, 11, 16, 0.88)';
      ctx.fillRect(px, boxY, pw, ph);
      ctx.strokeStyle = isCleared ? 'rgba(74, 222, 128, 0.85)' : 'rgba(249, 115, 22, 0.9)';
      ctx.lineWidth = 1;
      ctx.strokeRect(px + 0.5, boxY + 0.5, pw - 1, ph - 1);
      ctx.fillStyle = isCleared ? '#86efac' : '#fed7aa';
      ctx.fillText(prompt, sc.x, py + 0.5);
      ctx.restore();
    }
  }

  _drawObstacle(ctx, obs, layer = 'full', obsDepth = null, playerDepth = 0, playerBodyRect = null) {
    const sc = this.worldToScreen(obs.x, obs.y);
    const prop = obs.mood ? obs : { ...obs, mood: this.currentZone?.mood || 'hub' };

    let alpha = 1;
    if (layer !== 'base' && playerBodyRect && obsDepth != null) {
      const obsBounds = getObstacleScreenBounds(obs, sc.x, sc.y);
      if (obsBounds) {
        const isOccluding = isPlayerOccludedByObstacle(
          playerDepth,
          playerBodyRect,
          obsDepth,
          obsBounds
        );
        alpha = updateObstacleOcclusionAlpha(obs, isOccluding, this._lastDt);
      }
    }

    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha *= alpha;
    drawPixelProp(ctx, prop, sc.x, sc.y, this.time, {
      layer,
      connections: this.wallConnections,
    });
    ctx.restore();

    if (layer !== 'base' && obs.maxHp > 0 && obs.destructibleHp < obs.maxHp) {
      const barW = 28;
      const barH = 4;
      const pct = Math.max(0, obs.destructibleHp / obs.maxHp);
      const bx = Math.round(sc.x - barW / 2);
      const by = Math.round(sc.y - 46);
      ctx.fillStyle = '#090b10';
      ctx.fillRect(bx - 1, by - 1, barW + 2, barH + 2);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(bx, by, Math.round(barW * pct), barH);
    }
  }

  _drawIsoPillar(ctx, pil) {
    const sc = this.worldToScreen(pil.x, pil.y);
    drawPixelProp(
      ctx,
      {
        ...pil,
        w: (pil.halfW ?? 0.65) * 2,
        h: (pil.halfH ?? 0.65) * 2,
        kind: 'pillar',
        mood: this.currentZone?.mood || 'hub',
      },
      sc.x,
      sc.y,
      this.time
    );
  }

  _renderInspectorOverlays(ctx) {
    const insp = this.debugInspector;
    if (
      !insp.hitboxes &&
      !insp.spawns &&
      !insp.destructibles &&
      !insp.secrets &&
      !insp.bossSpots &&
      !insp.dens &&
      !insp.enemyMeta
    ) {
      return;
    }

    ctx.save();
    ctx.font = 'bold 9px monospace';
    ctx.textAlign = 'center';

    if (insp.hitboxes) {
      for (const obs of this.obstacles) {
        if (obs.destroyed) continue;
        const stroke = obs.blocksMovement ? '#38bdf8' : '#f59e0b';
        if (obs.radius != null) {
          const sc = this.worldToScreen(obs.x, obs.y);
          this._drawAuraEllipse(ctx, sc, obs.radius, 'rgba(56, 189, 248, 0.12)', stroke);
        } else {
          this._drawIsoRect(ctx, obs.x, obs.y, obs.w, obs.h, 'rgba(56, 189, 248, 0.1)', stroke, 1.5, false);
        }
        const sc = this.worldToScreen(obs.x, obs.y);
        ctx.fillStyle = '#e0f2fe';
        ctx.fillText(`M:${obs.blocksMovement ? 1 : 0} P:${obs.blocksProjectiles ? 1 : 0} H:${obs.coverHeight}`, sc.x, sc.y + 12);
      }

      if (this.player) {
        const psc = this.worldToScreen(this.player.x, this.player.y);
        this._drawAuraEllipse(ctx, psc, 0.38, 'rgba(74, 222, 128, 0.12)', '#4ade80');
      }
      for (const e of this.enemies) {
        const esc = this.worldToScreen(e.x, e.y);
        const hitR = getEnemyHitRadius(e);
        this._drawAuraEllipse(ctx, esc, hitR, 'rgba(248, 113, 113, 0.14)', '#f87171');
        const box = getEnemyScreenHitbox(e, esc.x, esc.y, this.time);
        ctx.strokeStyle = 'rgba(251, 191, 36, 0.55)';
        ctx.lineWidth = 1;
        ctx.strokeRect(Math.round(box.left), Math.round(box.top), Math.round(box.width), Math.round(box.height));
      }
    }

    if (insp.spawns) {
      for (const sp of this.spawnPoints) {
        const sc = this.worldToScreen(sp.x, sp.y);
        this._drawAuraEllipse(ctx, sc, sp.radius, 'rgba(192, 132, 252, 0.1)', '#c084fc');
        const active = sp._activeIds ? sp._activeIds.size : 0;
        ctx.fillStyle = '#e9d5ff';
        ctx.fillText(`${sp.label} (${active}/${sp.count})`, sc.x, sc.y - 8);
        ctx.fillStyle = '#c084fc';
        ctx.fillText(sp.enemyIds.join(', '), sc.x, sc.y + 4);
      }
    }

    if (insp.destructibles) {
      for (const obs of this.obstacles) {
        if (obs.maxHp <= 0) continue;
        const sc = this.worldToScreen(obs.x, obs.y);
        const stateLabel = obs.destroyed ? 'DESTROYED' : `INTACT ${obs.destructibleHp}/${obs.maxHp}`;
        const col = obs.destroyed ? '#94a3b8' : '#fbbf24';
        this._drawIsoRect(ctx, obs.x, obs.y, obs.w, obs.h, 'rgba(251, 191, 36, 0.12)', col, 1.5, obs.destroyed);
        ctx.fillStyle = col;
        ctx.fillText(stateLabel, sc.x, sc.y - 14);
      }
    }

    if (insp.secrets) {
      for (const sec of this.secretZones) {
        const col = sec.discovered ? '#4ade80' : '#f472b6';
        this._drawIsoRect(ctx, sec.x, sec.y, sec.w, sec.h, 'rgba(244, 114, 182, 0.14)', col, 2, true);
        const sc = this.worldToScreen(sec.x, sec.y);
        ctx.fillStyle = col;
        ctx.fillText(`${sec.label} [${sec.discovered ? 'DISCOVERED' : 'HIDDEN'}]`, sc.x, sc.y - 6);
        if (sec.hint) {
          ctx.fillStyle = '#fbcfe8';
          ctx.fillText(sec.hint, sc.x, sc.y + 6);
        }
      }
    }

    if (insp.bossSpots) {
      for (const spot of this.candidateBossSpots) {
        const sc = this.worldToScreen(spot.x, spot.y);
        const isAnchor = Boolean(spot.isAnchor);
        this._drawAuraEllipse(
          ctx,
          sc,
          spot.radius || 1.8,
          isAnchor ? 'rgba(248, 113, 113, 0.18)' : 'rgba(148, 163, 184, 0.1)',
          isAnchor ? '#f87171' : '#94a3b8'
        );
        ctx.fillStyle = isAnchor ? '#fde047' : '#cbd5e1';
        ctx.fillText(isAnchor ? `BOSS ANCHOR (${this.bossAnchor?.label || 'BOSS'})` : spot.label, sc.x, sc.y - 10);
      }
    }

    if (insp.dens) {
      for (const den of this.dens) {
        const sc = this.worldToScreen(den.x, den.y);
        this._drawAuraEllipse(ctx, sc, den.radius || 1.9, 'rgba(245, 158, 11, 0.12)', '#f59e0b');
        ctx.fillStyle = '#fde68a';
        ctx.fillText(`${den.label} [${(den.lineagePool || []).join(',')}]`, sc.x, sc.y - 12);
      }
    }

    if (insp.enemyMeta) {
      for (const e of this.enemies) {
        const sc = this.worldToScreen(e.x, e.y);
        const mods = e.modifierLabels?.length ? ` ${e.modifierLabels.join(',')}` : '';
        const tag = `R${e.originRingIndex ?? e.originMapIndex ?? '?'}→R${e.currentRingIndex ?? e.currentMapIndex ?? '?'} S${(e.stageIndex ?? 0) + 1}${mods}`;
        ctx.fillStyle = e.eliteRank === 'apex' || e.isExtremeOutlier
          ? '#fb7185'
          : e.isElite
            ? '#fbbf24'
            : e.isBoss
              ? '#fde047'
              : '#bae6fd';
        ctx.fillText(tag, sc.x, sc.y - Math.round(55 * (e.scale || 1)) - 14);
      }
    }

    ctx.restore();
  }

  _computeMotionPose(actor) {
    let rawState = actor.motionState;
    if (!rawState) {
      if (actor.hitFlash > 0) {
        rawState = 'hit';
      } else if ((actor.stunTimer || 0) > 0) {
        rawState = 'stun';
      } else if (actor.activeTelegraph || actor.motionType === 'windup') {
        rawState = 'windup';
      } else if (actor.castRaiseTimer > 0) {
        rawState = 'cast';
      } else if (actor.motionTimer > 0) {
        const dur = actor.motionDur > 0 ? actor.motionDur : 0.28;
        const t = Math.max(0, Math.min(1, 1 - actor.motionTimer / dur));
        rawState = t < 0.25 ? 'windup' : t < 0.72 ? 'strike' : 'recover';
      } else if (actor.lungeTimer > 0) {
        rawState = 'strike';
      } else if (actor.dashTimer > 0) {
        rawState = 'dash';
      } else if (actor.walkPhase > 0) {
        rawState = 'walk';
      } else {
        rawState = 'idle';
      }
    }

    const state = rawState === 'move' ? 'walk' : rawState === 'hitstun' ? 'hit' : rawState;
    const pose = computeHeroPose({ ...actor, state }, this.time);

    if (actor.spinTimer > 0 && actor.spinType === 'roll') {
      pose.bodyRot = (1 - actor.spinTimer / 0.24) * Math.PI * 2;
      pose.sx = 1;
      pose.sy = 1;
    }

    return pose;
  }

  _drawEnemyActor(ctx, e) {
    const lungeFrac = e.lungeTimer > 0 ? Math.sin((e.lungeTimer / 0.16) * Math.PI) : 0;
    const sc = this.worldToScreen(
      e.x + (e.lungeX || 0) * lungeFrac + (e.shakeX || 0),
      e.y + (e.lungeY || 0) * lungeFrac
    );
    const pose = this._computeMotionPose(e);

    ctx.save();
    ctx.imageSmoothingEnabled = false;
    if (e.isElite && !e.isBoss) {
      const isApex = e.eliteRank === 'apex' || e.isExtremeOutlier;
      this._drawAuraEllipse(
        ctx,
        sc,
        isApex ? 0.72 : 0.58,
        isApex ? 'rgba(244, 63, 94, 0.18)' : 'rgba(251, 191, 36, 0.16)',
        isApex ? 'rgba(251, 113, 133, 0.72)' : 'rgba(251, 191, 36, 0.65)'
      );
    }
    if ((e.soulMarkedTimer || 0) > 0) {
      const pulse = 0.65 + Math.sin(this.time * 7.5 + e.id) * 0.25;
      this._drawAuraEllipse(
        ctx,
        sc,
        e.isBoss ? 0.92 : 0.56,
        'rgba(20, 184, 166, 0.16)',
        `rgba(94, 234, 212, ${(0.82 * pulse).toFixed(3)})`
      );
    }
    drawCompositeEnemy(ctx, e, sc.x, sc.y, this.time, {
      pose,
      zHeight: e.zHeight || 0,
      showHpBar: true,
      barColor: e.chillTimer > 0 ? '#6ce3ff' : '#e64855',
      isTarget: e.id === this.lockedTargetId || e.id === this.hoveredEnemy?.id,
    });
    if ((e.soulMarkedTimer || 0) > 0) {
      const markSpr = getVfxSprite('death_brand_mark');
      const bob = Math.sin(this.time * 6.5 + e.id) * 2.5;
      const headOffset = Math.round((e.isBoss ? 92 : 66) * (e.scale || 1));
      ctx.globalAlpha = Math.min(1, e.soulMarkedTimer * 1.4);
      ctx.drawImage(markSpr, Math.round(sc.x - 10), Math.round(sc.y - headOffset - 16 + bob), 20, 20);
    }
    ctx.restore();
  }

  _drawSpriteActor(ctx, actor, spriteKey, variant, sizePx, showHpBar, barColor, isPlayerClass = false) {
    const lungeDur = actor.lungeDur || 0.16;
    const lungeFrac = actor.lungeTimer > 0 ? Math.sin((actor.lungeTimer / lungeDur) * Math.PI) : 0;
    const sc = this.worldToScreen(
      actor.x + (actor.lungeX || 0) * lungeFrac + (actor.shakeX || 0),
      actor.y + (actor.lungeY || 0) * lungeFrac
    );

    const pose = this._computeMotionPose(actor);
    const poseInput = {
      ...actor,
      ...pose,
      state: pose.state,
      t: pose.t,
    };
    const drawOptions = {
      x: sc.x,
      y: sc.y,
      sizePx,
      time: this.time,
      flip: Boolean(actor.flip),
      stealth: actor.stealthTimer > 0,
      zHeight: actor.zHeight || 0,
      hitFlash: actor.hitFlash > 0,
      entity: isPlayerClass ? actor : null,
    };

    ctx.save();
    ctx.imageSmoothingEnabled = false;
    if (isPlayerClass) {
      drawHeroArticulated(ctx, spriteKey, poseInput, this.equipment, drawOptions);
    } else {
      drawCompanionArticulated(ctx, spriteKey, poseInput, drawOptions);
    }
    ctx.restore();

    if (showHpBar && actor.hp < actor.maxHp) {
      const bw = 34;
      const bh = 4;
      const bx = sc.x - bw / 2;
      const by = sc.y - sizePx - 6;
      ctx.fillStyle = '#090b10';
      ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
      ctx.fillStyle = barColor;
      ctx.fillRect(bx, by, Math.max(0, Math.round(bw * (actor.hp / actor.maxHp))), bh);
    }
  }

  _renderSlashesAndProjectiles(ctx) {
    for (const s of this.slashes) {
      const sc = this.worldToScreen(s.x, s.y);
      const t = 1 - s.life / s.maxLife;
      const halfSpan = (s.span || 2.0) / 2;
      const isoDx = Math.cos(s.angle) - Math.sin(s.angle);
      const isoDy = (Math.cos(s.angle) + Math.sin(s.angle)) * 0.5;
      const screenAng = Math.atan2(isoDy, isoDx);
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.globalAlpha = Math.max(0, 1 - t * 0.92);

      if (s.slashStyle === 'whirlwind') {
        // Dual counter-phased forged-steel, crimson & ember whirlwind blades
        const spinSprite = getVfxSprite('slash_spin_arc');
        const rot = screenAng + t * Math.PI * 2.8;
        const dw = Math.round(s.radius * 40);
        const dh = Math.round(s.radius * 20);
        for (let pass = 0; pass < 2; pass++) {
          ctx.save();
          ctx.translate(sc.x, sc.y - 16);
          ctx.rotate(rot + pass * Math.PI);
          ctx.scale(1, 0.72);
          ctx.drawImage(spinSprite, -dw / 2, -dh / 2 - 12, dw, dh);
          ctx.restore();
        }
        ctx.strokeStyle = 'rgba(244, 63, 94, 0.68)';
        ctx.lineWidth = 5 * (1 - t * 0.55);
        ctx.beginPath();
        ctx.ellipse(sc.x, sc.y - 14, s.radius * 28, s.radius * 14, 0, rot + Math.PI, rot + Math.PI * 2.35);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255, 159, 67, 0.85)';
        ctx.lineWidth = 3.6 * (1 - t * 0.55);
        ctx.beginPath();
        ctx.ellipse(sc.x, sc.y - 14, s.radius * 25, s.radius * 12.5, 0, rot, rot + Math.PI * 1.45);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.82)';
        ctx.lineWidth = 1.6 * (1 - t * 0.6);
        ctx.beginPath();
        ctx.ellipse(sc.x, sc.y - 14, s.radius * 25, s.radius * 12.5, 0, rot + 0.35, rot + Math.PI * 0.95);
        ctx.stroke();
      } else if (s.slashStyle === 'steel_cleave') {
        const spr = getVfxSprite('slash_steel_cleave');
        const sweepRot = screenAng + Math.PI / 2 + (s.flip ? 0.35 - t * 0.7 : -0.35 + t * 0.7);
        const dw = Math.round(s.radius * 34);
        const dh = Math.round(s.radius * 19);
        ctx.save();
        ctx.translate(sc.x, sc.y - 16);
        ctx.rotate(sweepRot);
        ctx.drawImage(spr, Math.round(-dw / 2), Math.round(-dh * 0.85), dw, dh);
        ctx.restore();
      } else if (s.slashStyle === 'savage_execute') {
        // Twin crossed crimson guillotine X-cleave + white-hot crimson flash arcs
        const spr = getVfxSprite('slash_savage_execute');
        const dw = Math.round(s.radius * 41);
        const dh = Math.round(s.radius * 26);
        for (let pass = 0; pass < 2; pass++) {
          const offsetAng = pass === 0 ? -0.42 + t * 0.25 : 0.42 - t * 0.25;
          ctx.save();
          ctx.translate(sc.x, sc.y - 16);
          ctx.rotate(screenAng + Math.PI / 2 + offsetAng);
          if (pass === 1) ctx.scale(-1, 1);
          ctx.globalAlpha = Math.max(0, (1 - t) * 0.62);
          ctx.strokeStyle = '#e11d48';
          ctx.lineWidth = 5.5;
          ctx.beginPath();
          ctx.arc(0, 4, Math.round(dw * 0.44), -Math.PI * 0.82, -Math.PI * 0.18);
          ctx.stroke();
          ctx.globalAlpha = Math.max(0, 1 - t * 0.88);
          ctx.drawImage(spr, Math.round(-dw / 2), Math.round(-dh * 0.88), dw, dh);
          ctx.restore();
        }
      } else if (s.slashStyle === 'earthshatter') {
        const spr = getVfxSprite('slash_earthshatter');
        const dw = Math.round(s.radius * 39);
        const dh = Math.round(s.radius * 23);
        ctx.save();
        ctx.translate(sc.x, sc.y - 10);
        ctx.rotate(screenAng + Math.PI / 2);
        // Molten amber-gold seismic shock-arc behind Earthshatter slam
        ctx.globalAlpha = Math.max(0, (1 - t) * 0.64);
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 6.5;
        ctx.beginPath();
        ctx.arc(0, 4, Math.round(dw * 0.44), -Math.PI * 0.82, -Math.PI * 0.18);
        ctx.stroke();
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(0, 4, Math.round(dw * 0.44), -Math.PI * 0.78, -Math.PI * 0.22);
        ctx.stroke();
        ctx.globalAlpha = Math.max(0, 1 - t * 0.86);
        ctx.drawImage(spr, Math.round(-dw / 2), Math.round(-dh * 0.82), dw, dh);
        ctx.restore();
      } else if (s.slashStyle === 'bow_fan') {
        const spr = getVfxSprite('slash_bow_fan');
        const dw = Math.round(s.radius * 36);
        const dh = Math.round(s.radius * 18);
        ctx.save();
        ctx.translate(sc.x, sc.y - 48);
        ctx.rotate(screenAng + Math.PI / 2);
        // Emerald-gold wind-release arc behind Split Volley's bow fan
        ctx.globalAlpha = Math.max(0, (1 - t) * 0.56);
        ctx.strokeStyle = '#4ade80';
        ctx.lineWidth = 4.5;
        ctx.beginPath();
        ctx.arc(0, 4, Math.round(dw * 0.42), -Math.PI * 0.82, -Math.PI * 0.18);
        ctx.stroke();
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(0, 4, Math.round(dw * 0.42), -Math.PI * 0.76, -Math.PI * 0.24);
        ctx.stroke();
        ctx.globalAlpha = Math.max(0, 1 - t * 0.86);
        ctx.drawImage(spr, Math.round(-dw / 2), Math.round(-dh * 0.85), dw, dh);
        ctx.restore();
      } else if (s.slashStyle === 'pack_claw') {
        const spr = getVfxSprite('slash_pack_claw');
        const dw = Math.round(s.radius * 32);
        const dh = Math.round(s.radius * 20);
        ctx.save();
        ctx.translate(sc.x, sc.y - 24);
        ctx.rotate(screenAng + Math.PI / 2 + t * 0.4);
        // Spectral beast claw backing swipe matching Falcon / Wolf / Bear tint
        ctx.globalAlpha = Math.max(0, (1 - t) * 0.54);
        ctx.strokeStyle = s.color || '#34d399';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(0, 4, Math.round(dw * 0.40), -Math.PI * 0.80, -Math.PI * 0.20);
        ctx.stroke();
        ctx.globalAlpha = Math.max(0, 1 - t * 0.86);
        ctx.drawImage(spr, Math.round(-dw / 2), Math.round(-dh * 0.7), dw, dh);
        ctx.restore();
      } else if (s.slashStyle === 'solar_mace') {
        const spr = getVfxSprite('slash_solar_mace');
        const sweepRot = screenAng + Math.PI / 2 + (s.flip ? 0.34 - t * 0.68 : -0.34 + t * 0.68);
        const dw = Math.round(s.radius * 35);
        const dh = Math.round(s.radius * 20);
        ctx.save();
        ctx.translate(sc.x, sc.y - 15);
        ctx.rotate(sweepRot);
        ctx.drawImage(spr, Math.round(-dw / 2), Math.round(-dh * 0.85), dw, dh);
        ctx.restore();
      } else if (s.slashStyle === 'solar_hammer') {
        const spr = getVfxSprite('slash_solar_hammer');
        const sweepRot = screenAng + Math.PI / 2 + (s.flip ? 0.26 - t * 0.52 : -0.26 + t * 0.52);
        const dw = Math.round(s.radius * 41);
        const dh = Math.round(s.radius * 24);
        ctx.save();
        ctx.translate(sc.x, sc.y - 15);
        ctx.rotate(sweepRot);
        // Radiant white-gold shockwave halo behind Solar Hammer's heavy mace arc
        ctx.globalAlpha = Math.max(0, (1 - t) * 0.58);
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(0, 4, Math.round(dw * 0.44), -Math.PI * 0.82, -Math.PI * 0.18);
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(0, 4, Math.round(dw * 0.44), -Math.PI * 0.78, -Math.PI * 0.22);
        ctx.stroke();
        ctx.globalAlpha = Math.max(0, 1 - t * 0.85);
        ctx.drawImage(spr, Math.round(-dw / 2), Math.round(-dh * 0.84), dw, dh);
        ctx.restore();
      } else if (s.slashStyle === 'twin_fang') {
        const spr = getVfxSprite('slash_twin_fang');
        const sweepRot = screenAng + Math.PI / 2 + (s.flip ? 0.38 - t * 0.76 : -0.38 + t * 0.76);
        const dw = Math.round(s.radius * 34);
        const dh = Math.round(s.radius * 19);
        ctx.save();
        ctx.translate(sc.x, sc.y - 15);
        ctx.rotate(sweepRot);
        if (s.flip) ctx.scale(-1, 1);
        ctx.drawImage(spr, Math.round(-dw / 2), Math.round(-dh * 0.85), dw, dh);
        ctx.restore();
      } else if (s.slashStyle === 'shadow_cross') {
        const spr = getVfxSprite('slash_shadow_cross');
        const dw = Math.round(s.radius * 39);
        const dh = Math.round(s.radius * 24);
        for (let pass = 0; pass < 2; pass++) {
          const offsetAng = pass === 0 ? -0.36 + t * 0.24 : 0.36 - t * 0.24;
          ctx.save();
          ctx.translate(sc.x, sc.y - 15);
          ctx.rotate(screenAng + Math.PI / 2 + offsetAng);
          if (pass === 1) ctx.scale(-1, 1);
          // Razor crimson-violet shadow streak backing behind X-cross slash
          ctx.globalAlpha = Math.max(0, (1 - t) * 0.62);
          ctx.strokeStyle = pass === 0 ? '#f43f5e' : '#a855f7';
          ctx.lineWidth = 4.6;
          ctx.beginPath();
          ctx.arc(0, 4, Math.round(dw * 0.43), -Math.PI * 0.80, -Math.PI * 0.20);
          ctx.stroke();
          ctx.globalAlpha = Math.max(0, 1 - t * 0.86);
          ctx.drawImage(spr, Math.round(-dw / 2), Math.round(-dh * 0.84), dw, dh);
          ctx.restore();
        }
      } else if (s.slashStyle === 'soul_scythe') {
        const spr = getVfxSprite('slash_soul_scythe');
        const sweepRot = screenAng + Math.PI / 2 + (s.flip ? 0.32 - t * 0.64 : -0.32 + t * 0.64);
        const dw = Math.round(s.radius * 38);
        const dh = Math.round(s.radius * 22);
        ctx.save();
        ctx.translate(sc.x, sc.y - 14);
        ctx.rotate(sweepRot);
        if (s.flip) ctx.scale(-1, 1);
        ctx.drawImage(spr, Math.round(-dw / 2), Math.round(-dh * 0.84), dw, dh);
        ctx.restore();
      } else if (s.slashStyle === 'holy_cleave') {
        const spr = getVfxSprite('slash_holy_cleave');
        const sweepRot = screenAng + Math.PI / 2 + (s.flip ? 0.34 - t * 0.68 : -0.34 + t * 0.68);
        const dw = Math.round(s.radius * 36);
        const dh = Math.round(s.radius * 20);
        ctx.save();
        ctx.translate(sc.x, sc.y - 15);
        ctx.rotate(sweepRot);
        if (s.flip) ctx.scale(-1, 1);
        ctx.drawImage(spr, Math.round(-dw / 2), Math.round(-dh * 0.85), dw, dh);
        ctx.restore();
      } else if (s.slashStyle === 'shield_bash') {
        const spr = getVfxSprite('slash_shield_bash');
        const expand = 0.88 + t * 0.26;
        const dw = Math.round(s.radius * 37 * expand);
        const dh = Math.round(s.radius * 24 * expand);
        ctx.save();
        ctx.translate(sc.x, sc.y - 14);
        ctx.rotate(screenAng + Math.PI / 2);
        // Expanding golden-azure impact shockwave arc behind shield wave
        ctx.strokeStyle = 'rgba(253, 224, 71, 0.72)';
        ctx.lineWidth = Math.max(1.5, 4.5 * (1 - t * 0.65));
        ctx.beginPath();
        ctx.arc(0, 6, Math.round(dw * 0.48), -Math.PI * 0.85, -Math.PI * 0.15);
        ctx.stroke();
        ctx.drawImage(spr, Math.round(-dw / 2), Math.round(-dh * 0.86), dw, dh);
        if (t < 0.42) {
          const crossSpr = getVfxSprite('retribution_burst_cross');
          const cSz = Math.round(28 * (1 - t * 0.5));
          ctx.globalAlpha *= 0.85;
          ctx.drawImage(crossSpr, Math.round(-cSz / 2), Math.round(-dh * 0.56 - cSz / 2), cSz, cSz);
        }
        ctx.restore();
      } else {
        if (s.spinBurst) {
          const spinSprite = getVfxSprite('slash_spin_arc');
          if (spinSprite) {
            const rot = s.angle + t * Math.PI * 2;
            const dw = Math.round(s.radius * 32);
            const dh = Math.round(s.radius * 16);
            ctx.save();
            ctx.translate(sc.x, sc.y - 12);
            ctx.rotate(rot);
            ctx.drawImage(spinSprite, -dw / 2, -dh / 2, dw, dh);
            ctx.restore();
          }
        }
        ctx.strokeStyle = s.color;
        ctx.lineWidth = 6 * (1 - t * 0.45);
        ctx.beginPath();
        ctx.ellipse(sc.x, sc.y - 12, s.radius * 22, s.radius * 12, 0, s.angle - halfSpan, s.angle + halfSpan);
        ctx.stroke();
        if (s.colorEnd) {
          ctx.strokeStyle = s.colorEnd;
          ctx.lineWidth = 2.5 * (1 - t * 0.5);
          ctx.beginPath();
          ctx.ellipse(sc.x, sc.y - 12, s.radius * 19, s.radius * 10, 0, s.angle - halfSpan * 0.85, s.angle + halfSpan * 0.85);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    for (const l of this.lightnings) {
      const b = this.worldToScreen(l.x2, l.y2);
      if (l.skyBeam) {
        const frac = Math.max(0, Math.min(1, l.life / (l.maxLife || 0.4)));
        const w = (l.width || 24) * (0.45 + frac * 0.75);
        const topY = b.y - 320;
        ctx.save();
        ctx.imageSmoothingEnabled = false;
        ctx.globalAlpha = Math.min(1, frac * 1.35);
        // Outer warm amber aura shaft
        ctx.fillStyle = 'rgba(245, 158, 11, 0.32)';
        ctx.fillRect(Math.round(b.x - w), Math.round(topY), Math.round(w * 2), Math.round(b.y - topY + 6));
        // Mid solar golden pillar
        ctx.fillStyle = l.color || '#fde047';
        ctx.fillRect(Math.round(b.x - w * 0.52), Math.round(topY), Math.round(w * 1.04), Math.round(b.y - topY + 4));
        // Blinding white core beam
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(Math.round(b.x - w * 0.22), Math.round(topY), Math.max(2, Math.round(w * 0.44)), Math.round(b.y - topY + 2));
        // Ground sunburst cross flare
        const flareR = w * 1.15;
        ctx.fillStyle = '#fef9c3';
        ctx.fillRect(Math.round(b.x - flareR), Math.round(b.y - 2), Math.round(flareR * 2), 4);
        ctx.fillRect(Math.round(b.x - 3), Math.round(b.y - flareR * 0.55), 6, Math.round(flareR * 1.1));
        ctx.restore();
        continue;
      }
      const a = l.skyBolt ? { x: b.x + (Math.random() - 0.5) * 22, y: b.y - 165 } : this.worldToScreen(l.x1, l.y1);
      ctx.save();
      ctx.strokeStyle = l.skyBolt ? '#38bdf8' : '#7dd3fc';
      ctx.lineWidth = l.skyBolt ? 3.4 : 2.5;
      ctx.beginPath();
      ctx.moveTo(a.x, l.skyBolt ? a.y : a.y - 14);
      const segs = l.skyBolt ? 6 : 4;
      for (let i = 1; i < segs; i++) {
        const f = i / segs;
        ctx.lineTo(
          a.x + (b.x - a.x) * f + (Math.random() - 0.5) * (l.skyBolt ? 18 : 16),
          (l.skyBolt ? a.y : a.y - 14) + ((l.skyBolt ? b.y : b.y - 14) - (l.skyBolt ? a.y : a.y - 14)) * f + (Math.random() - 0.5) * 10
        );
      }
      ctx.lineTo(b.x, l.skyBolt ? b.y - 4 : b.y - 14);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = l.skyBolt ? 1.5 : 1;
      ctx.stroke();
      ctx.restore();
    }

    for (const t of this.tethers) {
      const a = this.worldToScreen(t.x1, t.y1);
      const b = this.worldToScreen(t.x2, t.y2);
      const alpha = Math.max(0, t.life / t.maxLife);
      const prog = 1 - alpha;
      const ax = a.x;
      const ay = a.y - 16;
      const bx = b.x;
      const by = b.y - 10;
      const cx = (ax + bx) * 0.5;
      const cy = (ay + by) * 0.5 - 22;
      ctx.save();
      ctx.lineCap = 'round';
      if (t.style === 'soul_siphon' || t.style === 'holy_ricochet' || t.style === 'arcane_pact') {
        const isHoly = t.style === 'holy_ricochet';
        const isArcane = t.style === 'arcane_pact';
        // Glowing double-layer curved ribbon + animated energy beads racing from a -> b
        ctx.globalAlpha = alpha * 0.48;
        ctx.strokeStyle = t.color || (isHoly ? '#f59e0b' : isArcane ? '#a855f7' : '#2dd4bf');
        ctx.lineWidth = isHoly ? 7.0 : 6.5;
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.quadraticCurveTo(cx, cy, bx, by);
        ctx.stroke();

        ctx.globalAlpha = alpha * 0.94;
        ctx.strokeStyle = isHoly ? '#fef9c3' : isArcane ? '#f5d0fe' : '#ccfbf1';
        ctx.lineWidth = isHoly ? 2.4 : 2.0;
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.quadraticCurveTo(cx, cy, bx, by);
        ctx.stroke();

        // Three glowing pixel energy beads racing along the curve
        for (let k = 0; k < 3; k++) {
          const u = (prog * 1.35 + k * 0.31) % 1;
          const inv = 1 - u;
          const px = inv * inv * ax + 2 * inv * u * cx + u * u * bx;
          const py = inv * inv * ay + 2 * inv * u * cy + u * u * by;
          ctx.globalAlpha = alpha;
          ctx.fillStyle = isHoly ? '#fde047' : isArcane ? '#e879f9' : '#5eead4';
          ctx.fillRect(Math.round(px) - 3, Math.round(py) - 3, 6, 6);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(Math.round(px) - 1, Math.round(py) - 1, 2, 2);
        }
      } else if (t.style === 'blood_chain') {
        // Jagged crimson-ivory marrow lightning arc
        const segs = 5;
        const pts = [{ x: ax, y: ay }];
        for (let k = 1; k < segs; k++) {
          const f = k / segs;
          const jag = Math.sin(this.time * 48 + k * 2.7 + ax) * 9;
          pts.push({
            x: ax + (bx - ax) * f + jag * 0.65,
            y: ay + (by - ay) * f - Math.sin(f * Math.PI) * 16 + jag * 0.45,
          });
        }
        pts.push({ x: bx, y: by });
        ctx.globalAlpha = alpha * 0.55;
        ctx.strokeStyle = t.color || '#ef4444';
        ctx.lineWidth = 6;
        ctx.beginPath();
        pts.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
        ctx.stroke();
        ctx.globalAlpha = alpha * 0.95;
        ctx.strokeStyle = '#fee2e2';
        ctx.lineWidth = 2;
        ctx.stroke();
      } else {
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = t.color;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.lineTo(cx, cy - 2);
        ctx.lineTo(bx, by + 4);
        ctx.stroke();
      }
      ctx.restore();
    }

    renderProjectiles(ctx, this.projectiles, (wx, wy) => this.worldToScreen(wx, wy), this.time);
  }

  _renderParticlesAndFloatText(ctx) {
    renderParticlesAndFloatText(
      ctx,
      this.particles,
      this.floatTexts,
      (wx, wy) => this.worldToScreen(wx, wy),
      this.time
    );
  }

  // --- Input Helpers ---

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
      if (e.key === 'Alt' || e.code === 'AltLeft' || e.code === 'AltRight') {
        e.preventDefault();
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
      this.keys.delete(e.code);
    });

    window.addEventListener('blur', () => {
      this.keys.clear();
      this.altHeld = false;
      this.ctrlHeld = false;
      this.shiftHeld = false;
      this.mouseDown = false;
      this.rightMouseDown = false;
      this._syncHoverAfterModifierChange();
    });

    this.canvas.addEventListener('contextmenu', (e) => {
      e.preventDefault();
    });

    this.canvas.addEventListener('pointermove', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      this.mouseScreen.x = ((e.clientX - rect.left) / rect.width) * this.canvas.width;
      this.mouseScreen.y = ((e.clientY - rect.top) / rect.height) * this.canvas.height;
      this.mouseScreen.active = true;
      this.lastClientPos.x = e.clientX;
      this.lastClientPos.y = e.clientY;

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
        return;
      }

      const hitDrop = this._hitTestGroundDrop(this.mouseScreen.x, this.mouseScreen.y);
      if (hitDrop !== this.hoveredDrop) {
        this.hoveredDrop = hitDrop;
      }
      this.canvas.style.cursor = (hitDrop || hitNpc) ? 'pointer' : 'crosshair';
      this.callbacks.onHoverDrop?.(hitDrop, e.clientX, e.clientY);
    });

    this.canvas.addEventListener('pointerdown', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      this.mouseScreen.x = ((e.clientX - rect.left) / rect.width) * this.canvas.width;
      this.mouseScreen.y = ((e.clientY - rect.top) / rect.height) * this.canvas.height;
      this.mouseScreen.active = true;
      this.lastClientPos.x = e.clientX;
      this.lastClientPos.y = e.clientY;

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
