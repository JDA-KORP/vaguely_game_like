/**
 * SiegeForge 16 — Arena HUD, Entity Creator Drawer, PNG+JSON Importer & Controller
 */

import { ArenaEngine } from './engine.js';
import { canEnterZone } from './core/progression.js';
import { createStarterEnemies, createStarterPartner, createStarterItems } from './entities.js';
import { RANGER_PET_KEYS, RANGER_PETS } from './data/companions.js';
import { getBasicAttackForClass } from './data/basicAttacks.js';
import { getSkillResourceRule } from './data/resources.js';
import { canAffordSkill } from './core/resources.js';
import {
  BASE_DODGE_CAP,
  MIN_ATTACK_COOLDOWN_SEC,
  attacksPerSecToAspd,
  computeArmorMitigation,
} from './core/combat.js';
import {
  dispatchIntent,
  createControlModeIntent,
  createEquipItemIntent,
  createSalvageItemIntent,
  createUpgradeItemIntent,
  createRepairItemIntent,
  createBuyItemIntent,
  createSellItemIntent,
} from './core/intents.js';
import { createServiceSession } from './core/services.js';
import {
  UPGRADE_CURVE,
  SALVAGE_TRACKS,
  SALVAGE_YIELD_BY_RARITY,
  resolveItemTrack,
} from './data/economy.js';
import {
  getDurabilityState,
  getEffectiveItemStats,
  getItemRepairCost,
  getItemSellValue,
} from './core/economy.js';
import { resolveTagProfile } from './lexicon.js';
import {
  CLASS_DEFS,
  WARRIOR_SKILL_POOL,
  WARRIOR_LOADOUT_PRESETS,
  RANGER_SKILL_POOL,
  RANGER_BUILD_PRESETS,
  WITCH_SKILL_POOL,
  WITCH_BUILD_PRESETS,
  CLERIC_SKILL_POOL,
  CLERIC_BUILD_PRESETS,
  ASSASSIN_SKILL_POOL,
  ASSASSIN_BUILD_PRESETS,
  NECROMANCER_SKILL_POOL,
  NECROMANCER_BUILD_PRESETS,
  PALADIN_SKILL_POOL,
  PALADIN_BUILD_PRESETS,
} from './skills.js';
import { registerCustomSprite, drawSpriteThumb } from './sprites.js';
import { drawItemIcon } from './render/items.js';
import { getNpcPortraitUrl } from './render/npcs.js';
import {
  EQUIP_SLOTS,
  RARITIES,
  CLASS_HAND_RULES,
  SET_DEFS,
  collectEquipmentSetBonuses,
  isItemCompatibleWithClass,
  buildGearItem,
  computeStatDeltas,
} from './gear.js';
import { createSkillTreeModal } from './ui/skillTreeModal.js';
import { createSplashScreen } from './ui/splashScreen.js';
import { upsertCharacter, setLastCharacterId } from './core/characterStore.js';

const MAX_EQUIPPED = 3;

const enemyDefs = createStarterEnemies();
let partnerDef = createStarterPartner();
const itemDefs = createStarterItems();

// Tracks latest custom/scanned entity for the quick "+ Spawn Scanned Entity" button
let lastScannedEnemy = enemyDefs[0];

// Drawer draft state
const draft = {
  spriteKey: 'goblin',
  variant: 'base',
  role: 'enemy',
  name: 'Rabid Biter',
  tags: 'fierce rabid bite',
  customCounter: 1,
};

// DOM references
const els = {
  stage: document.getElementById('canvas-stage'),
  canvas: document.getElementById('arena-canvas'),
  bannerToast: document.getElementById('banner-toast'),
  gameoverOverlay: document.getElementById('gameover-overlay'),
  gameoverSummary: document.getElementById('gameover-summary'),
  btnRestart: document.getElementById('btn-restart'),
  btnGameoverHeroes: document.getElementById('btn-gameover-heroes'),

  hudWave: document.getElementById('hud-wave'),
  hudLevel: document.getElementById('hud-level'),
  hudGold: document.getElementById('hud-gold'),
  hudMapTier: document.getElementById('hud-map-tier'),
  hudHpText: document.getElementById('hud-hp-text'),
  hudHpFill: document.getElementById('hud-hp-fill'),
  hudResGroup: document.getElementById('hud-res-group'),
  hudResLabel: document.getElementById('hud-res-label'),
  hudResText: document.getElementById('hud-res-text'),
  hudMomentumPips: document.getElementById('hud-momentum-pips'),
  momentumPipEls: Array.from(document.querySelectorAll('#hud-momentum-pips .momentum-pip')),
  hudResFill: document.getElementById('hud-res-fill'),
  hudXpText: document.getElementById('hud-xp-text'),
  hudXpFill: document.getElementById('hud-xp-fill'),
  hudKills: document.getElementById('hud-kills'),
  heroStatsGrid: document.getElementById('hero-stats-grid'),
  classLoadoutCard: document.getElementById('class-loadout-card'),
  classLoadoutTitle: document.getElementById('class-loadout-title'),
  classLoadoutBadge: document.getElementById('class-loadout-badge'),
  classPresetRow: document.getElementById('class-preset-row'),
  loadoutPetRow: document.getElementById('loadout-pet-row'),
  classSkillPool: document.getElementById('class-skill-pool'),

  classSelect: document.getElementById('class-select'),
  btnControlMode: document.getElementById('btn-control-mode'),
  controlsLegend: document.getElementById('controls-legend'),
  btnOpenSkills: document.getElementById('btn-open-skills'),
  skillTreeModal: document.getElementById('skill-tree-modal'),
  splashScreen: document.getElementById('splash-screen'),
  btnOpenGear: document.getElementById('btn-open-gear'),
  btnSpawnCustom: document.getElementById('btn-spawn-custom'),
  btnOpenDrawer: document.getElementById('btn-open-drawer'),
  btnOpenSplash: document.getElementById('btn-open-splash'),
  btnPerfMode: document.getElementById('btn-perf-mode'),
  btnMouseLock: document.getElementById('btn-mouse-lock'),
  virtualCursor: document.getElementById('virtual-cursor'),
  btnPause: document.getElementById('btn-pause'),

  toggleProgression: document.getElementById('toggle-progression-mode'),
  btnSpawnCorpses: document.getElementById('btn-spawn-corpses'),
  btnDropLoot: document.getElementById('btn-drop-loot'),
  inspectKeySelect: document.getElementById('inspect-key-select'),
  corpseCountLabel: document.getElementById('corpse-count-label'),
  sandboxCompanionBox: document.getElementById('sandbox-companion-box'),

  // Map & Zone Inspector
  zoneTierBadge: document.getElementById('zone-tier-badge'),
  zoneSelect: document.getElementById('zone-select'),
  endlessDepthBadge: document.getElementById('endless-depth-badge'),
  btnEndlessNextDepth: document.getElementById('btn-endless-next-depth'),
  forwardCampPills: document.getElementById('forward-camp-pills'),
  zoneSeedLabel: document.getElementById('zone-seed-label'),
  btnReseedMap: document.getElementById('btn-reseed-map'),
  btnJumpBoss: document.getElementById('btn-jump-boss'),
  btnJumpDen: document.getElementById('btn-jump-den'),
  inspHitboxes: document.getElementById('insp-hitboxes'),
  inspSpawns: document.getElementById('insp-spawns'),
  inspDestructibles: document.getElementById('insp-destructibles'),
  inspSecrets: document.getElementById('insp-secrets'),
  inspBossSpots: document.getElementById('insp-boss-spots'),
  inspDens: document.getElementById('insp-dens'),
  inspEnemyMeta: document.getElementById('insp-enemy-meta'),
  inspRigDebug: document.getElementById('insp-rig-debug'),
  inspUsePixiRig: document.getElementById('insp-use-pixi-rig'),
  inspRigTelemetry: document.getElementById('insp-rig-telemetry'),
  rigAnimSelect: document.getElementById('rig-anim-select'),
  btnRigPrev: document.getElementById('btn-rig-prev'),
  btnRigNext: document.getElementById('btn-rig-next'),
  btnRigFlip: document.getElementById('btn-rig-flip'),
  btnRigTestHit: document.getElementById('btn-rig-test-hit'),
  rigFrameBadge: document.getElementById('rig-frame-badge'),
  btnResetProps: document.getElementById('btn-reset-props'),
  btnRespawnZone: document.getElementById('btn-respawn-zone'),
  btnRevealSecrets: document.getElementById('btn-reveal-secrets'),
  zoneInspectionSummary: document.getElementById('zone-inspection-summary'),
  enemyInspectionBox: document.getElementById('enemy-inspection-box'),

  lootTooltip: document.getElementById('loot-tooltip'),
  skillTooltip: document.getElementById('skill-tooltip'),

  gearDrawer: document.getElementById('gear-drawer'),
  btnCloseGear: document.getElementById('btn-close-gear'),
  gearHeroTitle: document.getElementById('gear-hero-title'),
  gearSlottedCount: document.getElementById('gear-slotted-count'),
  gearGoldLabel: document.getElementById('gear-gold-label'),
  gearMaterialsBar: document.getElementById('gear-materials-bar'),
  gearClassRule: document.getElementById('gear-class-rule'),
  paperdollStage: document.getElementById('paperdoll-stage'),
  gearSlotsGrid: document.getElementById('gear-slots-grid'),
  gearActiveBuffs: document.getElementById('gear-active-buffs'),
  gearStatsLedger: document.getElementById('gear-stats-ledger'),
  gearActiveEffects: document.getElementById('gear-active-effects'),
  gearBagFilters: document.getElementById('gear-bag-filters'),
  btnBagViewGrid: document.getElementById('btn-bag-view-grid'),
  btnBagViewList: document.getElementById('btn-bag-view-list'),
  gearBagList: document.getElementById('gear-bag-list'),
  bagCountLabel: document.getElementById('bag-count-label'),

  serviceDrawer: document.getElementById('service-drawer'),
  btnCloseService: document.getElementById('btn-close-service'),
  serviceNpcPortrait: document.getElementById('service-npc-portrait'),
  serviceNpcName: document.getElementById('service-npc-name'),
  serviceTierTag: document.getElementById('service-tier-tag'),
  serviceNpcTitle: document.getElementById('service-npc-title'),
  serviceGoldLabel: document.getElementById('service-gold-label'),
  serviceMaterialsBar: document.getElementById('service-materials-bar'),
  serviceTabs: document.getElementById('service-tabs'),
  serviceActionsList: document.getElementById('service-actions-list'),
  serviceStatusNote: document.getElementById('service-status-note'),
  serviceBagCount: document.getElementById('service-bag-count'),
  serviceBagGrid: document.getElementById('service-bag-grid'),
  serviceBagHint: document.getElementById('service-bag-hint'),

  cdAttack: document.getElementById('cd-attack'),
  cdBasic: document.getElementById('cd-basic'),
  cdDash: document.getElementById('cd-dash'),
  cdTextAttack: document.getElementById('cd-text-attack'),
  cdTextBasic: document.getElementById('cd-text-basic'),
  cdTextDash: document.getElementById('cd-text-dash'),
  nameAttack: document.getElementById('name-attack'),
  nameBasic: document.getElementById('name-basic'),
  nameDash: document.getElementById('name-dash'),
  costAttack: document.getElementById('cost-attack'),
  costBasic: document.getElementById('cost-basic'),
  costDash: document.getElementById('cost-dash'),
  slotAttack: document.getElementById('slot-attack'),
  slotBasic: document.getElementById('slot-basic'),
  slotDash: document.getElementById('slot-dash'),

  skillSlots: [0, 1, 2, 3].map((i) => ({
    slot: document.getElementById(`slot-skill${i}`),
    name: document.getElementById(`name-skill${i}`),
    cost: document.getElementById(`cost-skill${i}`),
    lock: document.getElementById(`lock-skill${i}`),
    cdText: document.getElementById(`cd-text-skill${i}`),
    cd: document.getElementById(`cd-skill${i}`),
  })),

  toggleDebugPartner: document.getElementById('toggle-debug-partner'),
  partnerPanel: document.getElementById('partner-panel'),
  equippedCount: document.getElementById('equipped-count'),
  equipmentList: document.getElementById('equipment-list'),
  rosterCount: document.getElementById('roster-count'),
  rosterList: document.getElementById('roster-list'),

  // Drawer
  drawerBackdrop: document.getElementById('drawer-backdrop'),
  drawer: document.getElementById('entity-drawer'),
  btnCloseDrawer: document.getElementById('btn-close-drawer'),
  drawerPreview: document.getElementById('drawer-preview-canvas'),
  importInput: document.getElementById('import-png-input'),
  importStatus: document.getElementById('import-status'),
  builtinSelect: document.getElementById('builtin-sprite-select'),
  nameInput: document.getElementById('entity-name-input'),
  roleSelect: document.getElementById('entity-role-select'),
  equippableSlotRow: document.getElementById('equippable-slot-row'),
  entitySlotSelect: document.getElementById('entity-slot-select'),
  entitySubtypeSelect: document.getElementById('entity-subtype-select'),
  variantRow: document.getElementById('drawer-variant-row'),
  tagsInput: document.getElementById('entity-tags-input'),
  tagPresets: document.getElementById('tag-presets'),
  lexiconScaleLabel: document.getElementById('lexicon-scale-label'),
  traitChips: document.getElementById('lexicon-trait-chips'),
  statChips: document.getElementById('lexicon-stat-chips'),
  moveChips: document.getElementById('lexicon-move-chips'),
  btnSaveEntity: document.getElementById('btn-save-entity'),
  btnSaveAndSpawn: document.getElementById('btn-save-and-spawn'),
};

let bannerTimer = null;
let lastZoneSummarySig = '';
let lastEnemyInspSig = '';
let lastHeroStatsSig = '';
let lastCompanionStatsSig = '';
let lastControlsLegendSig = '';
let lastHotbarSig = '';
let lastLoadoutSig = '';
let lastSandboxCompSig = '';
let lastPartnerPanelSig = '';
let lastEquipListSig = '';
let lastRosterListSig = '';

const LOADOUT_CLASS_CONFIG = {
  warrior: {
    title: 'WARRIOR BUILD',
    pool: WARRIOR_SKILL_POOL,
    presets: WARRIOR_LOADOUT_PRESETS,
    presetButtons: [
      { id: 'tank', label: 'Rage Tank' },
      { id: 'berserker', label: 'Berserker' },
      { id: 'hybrid', label: 'Hybrid' },
    ],
    getLoadout: () => engine.getWarriorLoadout(),
    setLoadout: (next) => engine.setWarriorLoadout(next),
    applyPreset: (id) => engine.applyWarriorPreset(id),
    getBadge: (sk) =>
      sk.archetype === 'tank'
        ? { cls: 'is-tank', label: 'TANK' }
        : { cls: 'is-berserker', label: 'BERSERKER' },
    hasPetSelector: false,
  },
  ranger: {
    title: 'RANGER BUILD',
    pool: RANGER_SKILL_POOL,
    presets: RANGER_BUILD_PRESETS,
    presetButtons: [
      { id: 'pet_support', label: 'Pet/Support' },
      { id: 'damage', label: 'Damage' },
      { id: 'hybrid', label: 'Hybrid' },
    ],
    getLoadout: () => engine.getRangerLoadout(),
    setLoadout: (next) => engine.setRangerLoadout(next),
    applyPreset: (id) => engine.applyRangerPreset(id),
    getBadge: (sk) =>
      sk.archetype === 'pet_support'
        ? { cls: 'is-pet-support', label: 'PET/SUP' }
        : { cls: 'is-damage', label: 'DAMAGE' },
    hasPetSelector: true,
  },
  witch: {
    title: 'WITCH BUILD',
    pool: WITCH_SKILL_POOL,
    presets: WITCH_BUILD_PRESETS,
    presetButtons: [
      { id: 'hex', label: 'Hex / Occult' },
      { id: 'elemental', label: 'Elemental' },
      { id: 'hybrid', label: 'Hybrid' },
    ],
    getLoadout: () => engine.getWitchLoadout(),
    setLoadout: (next) => engine.setWitchLoadout(next),
    applyPreset: (id) => engine.applyWitchPreset(id),
    getBadge: (sk) =>
      sk.archetype === 'hex'
        ? { cls: 'is-hex', label: 'HEX' }
        : { cls: 'is-elemental', label: 'STORM' },
    hasPetSelector: false,
  },
  cleric: {
    title: 'CLERIC BUILD',
    pool: CLERIC_SKILL_POOL,
    presets: CLERIC_BUILD_PRESETS,
    presetButtons: [
      { id: 'sanctum', label: 'Sanctum' },
      { id: 'wrath', label: 'Solar Wrath' },
      { id: 'hybrid', label: 'Hybrid' },
    ],
    getLoadout: () => engine.getClericLoadout(),
    setLoadout: (next) => engine.setClericLoadout(next),
    applyPreset: (id) => engine.applyClericPreset(id),
    getBadge: (sk) =>
      sk.archetype === 'sanctum'
        ? { cls: 'is-sanctum', label: 'SANCTUM' }
        : { cls: 'is-wrath', label: 'WRATH' },
    hasPetSelector: false,
  },
  assassin: {
    title: 'ASSASSIN BUILD',
    pool: ASSASSIN_SKILL_POOL,
    presets: ASSASSIN_BUILD_PRESETS,
    presetButtons: [
      { id: 'shadow', label: 'Shadow Blade' },
      { id: 'venom', label: 'Venom Craft' },
      { id: 'hybrid', label: 'Hybrid' },
    ],
    getLoadout: () => engine.getAssassinLoadout(),
    setLoadout: (next) => engine.setAssassinLoadout(next),
    applyPreset: (id) => engine.applyAssassinPreset(id),
    getBadge: (sk) =>
      sk.archetype === 'shadow'
        ? { cls: 'is-shadow', label: 'SHADOW' }
        : { cls: 'is-venom', label: 'VENOM' },
    hasPetSelector: false,
  },
  necromancer: {
    title: 'NECROMANCER BUILD',
    pool: NECROMANCER_SKILL_POOL,
    presets: NECROMANCER_BUILD_PRESETS,
    presetButtons: [
      { id: 'legion', label: 'Bone Legion' },
      { id: 'deathcraft', label: 'Deathcraft' },
      { id: 'hybrid', label: 'Hybrid' },
    ],
    getLoadout: () => engine.getNecromancerLoadout(),
    setLoadout: (next) => engine.setNecromancerLoadout(next),
    applyPreset: (id) => engine.applyNecromancerPreset(id),
    getBadge: (sk) =>
      sk.archetype === 'legion'
        ? { cls: 'is-legion', label: 'LEGION' }
        : { cls: 'is-deathcraft', label: 'DEATHCRAFT' },
    hasPetSelector: false,
  },
  paladin: {
    title: 'PALADIN BUILD',
    pool: PALADIN_SKILL_POOL,
    presets: PALADIN_BUILD_PRESETS,
    presetButtons: [
      { id: 'bulwark', label: 'Bulwark' },
      { id: 'crusader', label: 'Crusader' },
      { id: 'hybrid', label: 'Hybrid' },
    ],
    getLoadout: () => engine.getPaladinLoadout(),
    setLoadout: (next) => engine.setPaladinLoadout(next),
    applyPreset: (id) => engine.applyPaladinPreset(id),
    getBadge: (sk) =>
      sk.archetype === 'bulwark'
        ? { cls: 'is-bulwark', label: 'BULWARK' }
        : { cls: 'is-crusader', label: 'CRUSADER' },
    hasPetSelector: false,
  },
};
let activeServiceSession = null;
let activeServiceTab = null;

const slotTooltipData = {
  attack: null,
  basic: null,
  dash: null,
  skills: [null, null, null, null],
};
function showBanner(text) {
  els.bannerToast.textContent = text;
  els.bannerToast.classList.remove('hidden');
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => {
    els.bannerToast.classList.add('hidden');
  }, 2800);
}

let activeCharacter = null;
let lastPlayTimeMarkMs = Date.now();
let lastSavedSignature = '';

function saveActiveCharacter(force = false) {
  if (!activeCharacter || !engine || !engine.player) return null;
  if (splashScreen && splashScreen.isVisible() && !force) return null;
  const now = Date.now();
  const deltaSec = Math.max(0, Math.min(30, Math.floor((now - lastPlayTimeMarkMs) / 1000)));
  if (deltaSec > 0) {
    activeCharacter.playTimeSec = (activeCharacter.playTimeSec || 0) + deltaSec;
    lastPlayTimeMarkMs = now;
  }

  const snapshot = engine.exportCharacterSnapshot({
    id: activeCharacter.id,
    name: activeCharacter.name,
    createdAt: activeCharacter.createdAt,
    playTimeSec: activeCharacter.playTimeSec || 0,
  });

  const sig = JSON.stringify([
    snapshot.classId,
    snapshot.level,
    snapshot.xp,
    snapshot.gold,
    snapshot.kills,
    snapshot.currentZoneId,
    snapshot.progressionMode,
    snapshot.progressionState,
    snapshot.equipment,
    snapshot.bag,
    snapshot.skillTreeRanks,
    snapshot.loadouts,
    snapshot.rangerPetKey,
    snapshot.controlMode,
  ]);
  if (!force && sig === lastSavedSignature) return activeCharacter;
  lastSavedSignature = sig;
  const saved = upsertCharacter(snapshot);
  if (saved) activeCharacter = saved;
  return saved;
}

function openCharacterSplash(opts = {}) {
  saveActiveCharacter(true);
  closeGearDrawer();
  closeServiceDrawer();
  closeDrawer();
  if (skillTreeModal?.isOpen()) skillTreeModal.close();
  els.gameoverOverlay?.classList.add('hidden');
  engine.modalOpen = true;
  engine.setPaused(true);
  els.btnPause.textContent = 'Resume';
  splashScreen.show({
    selectedId: activeCharacter?.id || null,
    ...opts,
  });
}

// Initialize Arena Engine
const engine = new ArenaEngine(els.canvas, {
  onHudUpdate: () => renderSidebarAndTopHud(),
  onHudTick: () => updateLiveBarsAndCooldowns(),
  onZoneChange: () => {
    closeServiceDrawer();
    renderMapInspector(true);
    saveActiveCharacter(false);
  },
  onNpcInteract: (npc, session) => openServiceDrawer(npc, session),
  onServiceUpdate: (res, session) => {
    if (session) activeServiceSession = session;
    if (!els.serviceDrawer.classList.contains('hidden')) {
      renderServiceDrawer(res);
    }
    saveActiveCharacter(false);
  },
  onHoverDrop: (drop, clientX, clientY) => renderLootTooltip(drop?.item || null, clientX, clientY, Boolean(drop)),
  canLockMouse: () =>
    (!els.gearDrawer || els.gearDrawer.classList.contains('hidden')) &&
    (!els.serviceDrawer || els.serviceDrawer.classList.contains('hidden')) &&
    (!els.drawer || els.drawer.classList.contains('hidden')),
  onMouseLockChange: () => syncMouseLockButton(),
  onVirtualCursor: ({ visible, x, y, state }) => {
    if (!els.virtualCursor) return;
    if (!visible) {
      els.virtualCursor.classList.add('hidden');
      return;
    }
    els.virtualCursor.classList.remove('hidden');
    els.virtualCursor.dataset.state = state || 'default';
    els.virtualCursor.style.transform = `translate3d(${Math.round(x)}px, ${Math.round(y)}px, 0)`;
  },
  onBanner: (msg) => showBanner(msg),
  onGameOver: (wave, level, kills) => {
    engine.releaseMouseLock();
    saveActiveCharacter(true);
    const ring = engine.currentZone?.ringIndex || 1;
    const heroLabel = activeCharacter?.name ? `${activeCharacter.name} · ` : '';
    els.gameoverSummary.textContent = `${heroLabel}Ring ${ring} · Level ${level} · ${kills} Kills`;
    els.gameoverOverlay.classList.remove('hidden');
  },
});

const skillTreeModal = createSkillTreeModal({
  containerEl: els.skillTreeModal,
  engine,
  onChanged: () => {
    renderSidebarAndTopHud();
    saveActiveCharacter(false);
  },
});

const splashScreen = createSplashScreen({
  containerEl: els.splashScreen,
  onEnterCharacter: (charRecord, { isNew }) => {
    activeCharacter = charRecord;
    lastPlayTimeMarkMs = Date.now();
    lastSavedSignature = '';
    setLastCharacterId(charRecord.id);

    engine.loadCharacterSnapshot(charRecord);
    els.classSelect.value = charRecord.classId;
    if (els.toggleProgression) {
      els.toggleProgression.checked = Boolean(charRecord.progressionMode);
    }
    engine.modalOpen = false;
    engine.setPaused(false);
    els.btnPause.textContent = 'Pause';
    renderSidebarAndTopHud();
    renderMapInspector(true);
    saveActiveCharacter(true);

    const clsName = CLASS_DEFS[charRecord.classId]?.name || charRecord.classId;
    showBanner(
      isNew
        ? `HERO CREATED: ${charRecord.name.toUpperCase()} (${clsName.toUpperCase()})`
        : `WELCOME BACK, ${charRecord.name.toUpperCase()} · LV. ${charRecord.level || 1}`
    );
  },
});

function syncPerfModeButton() {
  if (!els.btnPerfMode) return;
  const on = Boolean(engine.performanceMode);
  els.btnPerfMode.textContent = on ? 'Perf: On' : 'Perf: Off';
  els.btnPerfMode.setAttribute('aria-pressed', String(on));
  els.btnPerfMode.classList.toggle('btn-accent', on);
  els.btnPerfMode.classList.toggle('btn-secondary', !on);
  if (els.canvas) {
    els.canvas.style.imageRendering = on ? 'pixelated' : '';
  }
}

function syncMouseLockButton() {
  if (!els.btnMouseLock) return;
  const enabled = Boolean(engine.mouseLockEnabled);
  const locked = Boolean(engine.mouseLocked);
  els.btnMouseLock.textContent = locked
    ? 'Mouse: Locked [L]'
    : enabled
      ? 'Mouse Lock: Armed [L]'
      : 'Lock Mouse [L]';
  els.btnMouseLock.setAttribute('aria-pressed', String(enabled));
  els.btnMouseLock.classList.toggle('btn-accent', enabled);
  els.btnMouseLock.classList.toggle('btn-secondary', !enabled);
}

function toggleMouseLock() {
  if (splashScreen.isVisible()) return;
  const next = !engine.mouseLockEnabled;
  const hasOverlayOpen =
    Boolean(engine.paused) ||
    Boolean(engine.modalOpen) ||
    Boolean(engine.gameOver) ||
    (els.gearDrawer && !els.gearDrawer.classList.contains('hidden')) ||
    (els.serviceDrawer && !els.serviceDrawer.classList.contains('hidden')) ||
    (els.drawer && !els.drawer.classList.contains('hidden'));
  engine.setMouseLockEnabled(next, { engageNow: next && !hasOverlayOpen });
  try {
    localStorage.setItem('sf16_mouse_lock', next ? '1' : '0');
  } catch {}
  syncMouseLockButton();
  showBanner(
    next
      ? 'MOUSE LOCK ON · ESC TO RELEASE, CLICK ARENA TO RELOCK'
      : 'MOUSE LOCK OFF · FREE CURSOR'
  );
}

function resizeCanvas() {
  const rect = els.stage.getBoundingClientRect();
  engine.resizeViewport(rect.width, rect.height);
}

try {
  if (localStorage.getItem('sf16_perf_mode') === '1') {
    engine.setPerformanceMode(true);
  }
  if (localStorage.getItem('sf16_mouse_lock') === '1') {
    engine.setMouseLockEnabled(true, { engageNow: false });
  }
} catch {}
syncPerfModeButton();
syncMouseLockButton();

new ResizeObserver(resizeCanvas).observe(els.stage);
resizeCanvas();

engine.init({ enemyDefs, partnerDef, itemDefs });
engine.start();
engine.modalOpen = true;
engine.setPaused(true);
els.btnPause.textContent = 'Resume';
splashScreen.show();

setInterval(() => {
  if (!splashScreen.isVisible() && activeCharacter) {
    saveActiveCharacter(false);
  }
}, 4000);

window.addEventListener('beforeunload', () => {
  saveActiveCharacter(true);
});

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') {
    saveActiveCharacter(true);
  }
});

// --- Live HUD & Sidebar Renderers ---

function formatCooldownText(el, cd) {
  if (!el) return;
  if (cd > 0.05) {
    el.textContent = `${cd.toFixed(1)}s`;
    el.classList.remove('hidden');
  } else {
    el.textContent = '';
    el.classList.add('hidden');
  }
}

function getActionCostBadge(action) {
  if (!action) return '';
  if (action.costLabel) return action.costLabel;
  if (action.rageGain) return `+${action.rageGain} RAGE`;
  if (action.momentumGain) return `+${action.momentumGain} MOM`;
  return '';
}

function summarizeActionMechanics(action) {
  if (!action) return '';
  const parts = [];
  const prims = action.primitives || [];
  let maxRadius = 0;

  for (const pr of prims) {
    if (pr.radius && pr.radius > maxRadius) maxRadius = pr.radius;
    if (pr.type === 'projectile_volley') {
      const countLabel = pr.count > 1 ? `${pr.count} projectiles` : 'Projectile';
      const intText = pr.intScale ? ` (+${Math.round(pr.intScale * 100)}% INT)` : '';
      if (pr.chainBounce) parts.push(`${countLabel}${intText} (Chain x${pr.chainBounce})`);
      else parts.push(`${countLabel}${intText}`);
    } else if (pr.type === 'direct_heal') {
      const allyText = pr.applyToPartner ? ' (Self + Ally)' : '';
      const intText = pr.intScale ? ` + ${Math.round(pr.intScale * 100)}% INT` : '';
      parts.push(`Direct Heal ${pr.baseHeal || 0}${intText}${allyText}`);
    } else if (pr.type === 'single_target_buff') {
      const pct = Math.round((pr.allStatsPct || 0.1) * 100);
      parts.push(`Divine Blessing (+${pct}% All Stats, ${pr.duration || 8}s)`);
    } else if (pr.type === 'arc_sweep') {
      parts.push(pr.angleSpan >= Math.PI * 1.9 ? '360° Spin Sweep' : 'Cleave Arc');
    } else if (pr.type === 'aura_ring') {
      if (pr.orbitType === 'holy_pillars') {
        parts.push(`${pr.orbitCount || 4} Orbiting Holy Pillars (${pr.duration}s)`);
      } else if (pr.orbitType === 'ossuary_ward') {
        parts.push(`${pr.orbitCount || 4} Orbiting Bone Shields (${pr.duration}s)`);
      } else if (pr.buffType === 'aegis') {
        parts.push(`Heal ${Math.round((pr.healPct || 0.24) * 100)}% + Shield (${pr.duration}s)`);
      } else if (pr.label) {
        parts.push(`${pr.label} (${pr.duration}s)`);
      } else {
        parts.push('Radial Nova');
      }
    } else if (pr.type === 'ground_zone') {
      parts.push(`${pr.label || pr.zoneType || 'Zone'} (${pr.duration}s)`);
    } else if (pr.type === 'multi_slash') {
      parts.push(`${pr.hits || 4} Rapid Slashes`);
    } else if (pr.type === 'summon_or_detonate') {
      if (pr.mode === 'summon_skeleton') parts.push(`Raise Skeleton (max ${pr.maxMinions || 4})`);
      else if (pr.mode === 'marrow_detonate') parts.push('Detonate Corpse / Minion');
      else parts.push('Shockwave Detonation');
    }
    if (pr.proc?.label) parts.push(pr.proc.label);
    if (pr.stun) parts.push(`Stun ${pr.stun}s`);
    if (pr.rootDuration) parts.push(`Root ${pr.rootDuration}s`);
    if (pr.stealthDodge) parts.push('Stealth Dodge');
    if (pr.armorShred) parts.push('Armor Shred');
    if (pr.weaken) parts.push('Weaken');
    if (pr.forceCrit) parts.push('Guaranteed Crit');
  }

  if (action.motion === 'blink_teleport') parts.push(action.blinkBehindTarget ? 'Shadowstep' : 'Blink');
  if (maxRadius > 0) parts.unshift(`AoE ${maxRadius.toFixed(1)}m`);
  if (action.consumeMomentum) {
    const bonusPct = Math.round((action.empowerAtkPerPoint || 0.18) * 100);
    parts.push(`Consumes Momentum (+${bonusPct}% ATK/pt)`);
  }
  return parts.join(' · ') || 'Class Ability';
}

function buildSkillTooltipData(action, keyHint, unlocked = true) {
  const costText = getActionCostBadge(action) || 'No Cost';
  const cdText = `${(action.cooldown || 0).toFixed(2).replace(/\.00$/, '').replace(/(\.\d)0$/, '$1')}s CD`;
  const desc = action.description || summarizeActionMechanics(action);
  const lockText = !unlocked && action.unlockLevel ? `Locked — Unlocks at Level ${action.unlockLevel}` : '';
  return {
    title: action.name,
    keyHint,
    costText,
    cdText,
    desc,
    lockText,
    nativeTitle: `${action.name} (${keyHint}) — ${costText} · ${cdText}\n${desc}${lockText ? `\n${lockText}` : ''}`,
  };
}

function showSkillTooltip(data, clientX, clientY) {
  if (!data || !els.skillTooltip) return;
  els.skillTooltip.innerHTML = `
    <div class="stt-head">
      <span class="stt-title">${data.title}</span>
      <span class="stt-key">${data.keyHint}</span>
    </div>
    <div class="stt-meta">
      <span>${data.costText}</span>
      <span>${data.cdText}</span>
    </div>
    <div class="stt-desc">${data.desc}</div>
    ${data.lockText ? `<div class="stt-lock">${data.lockText}</div>` : ''}
  `;
  els.skillTooltip.classList.remove('hidden');
  const tw = 246;
  const th = els.skillTooltip.offsetHeight || 96;
  const x = Math.max(12, Math.min(window.innerWidth - tw - 12, clientX - tw / 2));
  const y = Math.max(12, clientY - th - 14);
  els.skillTooltip.style.left = `${x}px`;
  els.skillTooltip.style.top = `${y}px`;
}

function hideSkillTooltip() {
  if (els.skillTooltip) els.skillTooltip.classList.add('hidden');
}

function updateLiveBarsAndCooldowns() {
  const p = engine.player;
  const cls = CLASS_DEFS[engine.classId];
  if (!p || !cls) return;

  els.hudHpText.textContent = `${Math.ceil(p.hp)} / ${p.maxHp}${p.shield > 0 ? ` (+${p.shield})` : ''}`;
  els.hudHpFill.style.width = `${Math.max(0, Math.min(100, (p.hp / p.maxHp) * 100))}%`;

  const resDef = cls.resource;
  if (resDef) {
    els.hudResGroup.dataset.resource = resDef.type;
    els.hudResLabel.textContent = resDef.label;
    const currentRes = Math.floor(p.resource);
    els.hudResText.textContent = `${currentRes} / ${p.maxResource}`;
    els.hudResFill.style.width = `${Math.max(0, Math.min(100, (p.resource / p.maxResource) * 100))}%`;
    els.hudResFill.style.background = resDef.color;

    const isMomentum = resDef.type === 'momentum';
    els.hudMomentumPips.classList.toggle('hidden', !isMomentum);
    if (isMomentum) {
      els.momentumPipEls.forEach((pip, idx) => {
        pip.classList.toggle('is-filled', idx < currentRes);
      });
    }
  }

  els.hudXpText.textContent = `${p.xp} / ${p.xpNext}`;
  els.hudXpFill.style.width = `${Math.max(0, Math.min(100, (p.xp / p.xpNext) * 100))}%`;

  const basicDef = getBasicAttackForClass(engine.classId);
  els.cdAttack.style.height = `${Math.min(100, (p.attackCd / cls.primary.cooldown) * 100)}%`;
  if (els.cdBasic) {
    const basicCdMax = basicDef?.cooldown || cls.primary.cooldown;
    els.cdBasic.style.height = `${Math.min(100, (p.attackCd / basicCdMax) * 100)}%`;
  }
  els.cdDash.style.height = `${Math.min(100, (p.dashCd / cls.dash.cooldown) * 100)}%`;
  formatCooldownText(els.cdTextAttack, p.attackCd);
  if (els.cdTextBasic) formatCooldownText(els.cdTextBasic, p.attackCd);
  formatCooldownText(els.cdTextDash, p.dashCd);

  for (let i = 0; i < 4; i++) {
    const sk = cls.skills[i];
    const ui = els.skillSlots[i];
    if (sk && ui) {
      ui.cd.style.height = `${Math.min(100, (p.skillCds[i] / sk.cooldown) * 100)}%`;
      formatCooldownText(ui.cdText, p.skillCds[i]);
      const unlocked = engine.isSkillUnlocked(i);
      const affordable = !p.resourceState || canAffordSkill(p.resourceState, getSkillResourceRule(sk.id), p.rageCostMult || 1.0);
      ui.slot.classList.toggle('is-unaffordable', unlocked && !affordable);
    }
  }

  els.corpseCountLabel.textContent = `${engine.corpses.length} CORPSES · ${engine.minions.length} SKELS`;

  renderHeroStatsGrid(false);
  updateLiveCompanionStats();
  renderEnemyInspectionBox(false);
}

function renderMapInspector(force = false) {
  const zone = engine.getCurrentZone();
  const data = engine.getZoneInspectionData();
  if (!data) return;

  const ringIdx = data.ringIndex ?? zone?.ringIndex ?? data.mapIndex ?? zone?.mapIndex ?? 1;
  const tierMult = zone?.tierMultiplier ?? zone?.powerBudget ?? 1.0;
  const tierLabel = ringIdx >= 8
    ? `OUTER RING ${ringIdx} · ${Number(tierMult).toFixed(1)}x`
    : `RING ${ringIdx}/7 · ${Number(tierMult).toFixed(1)}x`;

  const progState = engine.getProgressionState?.();
  const isLiveMode = progState?.mode === 'live';

  if (els.hudMapTier) els.hudMapTier.textContent = tierLabel;
  if (els.zoneTierBadge) els.zoneTierBadge.textContent = tierLabel;
  if (els.zoneSelect) {
    for (const opt of els.zoneSelect.options) {
      if (opt.dataset.isEndless === 'true') {
        const endlessOptId = ringIdx >= 8 ? data.zoneId : (isLiveMode ? `endless_${progState.endlessDepth || 8}` : 'endless_8');
        const endlessOptRing = ringIdx >= 8 ? ringIdx : (isLiveMode ? (progState.endlessDepth || 8) : 8);
        opt.value = endlessOptId;
        opt.dataset.baseLabel = ringIdx >= 8
          ? `8+: Outer Ring (Ring ${endlessOptRing})`
          : '8+: Outer Ring (Ring 8+)';
      } else if (!opt.dataset.baseLabel) {
        opt.dataset.baseLabel = opt.textContent;
      }
      const baseLabel = opt.dataset.baseLabel || opt.textContent;
      if (isLiveMode) {
        const gate = canEnterZone(progState, opt.value);
        opt.disabled = !gate.allowed;
        opt.textContent = gate.allowed ? baseLabel : `🔒 ${baseLabel}`;
      } else {
        opt.disabled = false;
        opt.textContent = baseLabel;
      }
    }
    if (els.zoneSelect.value !== data.zoneId) {
      els.zoneSelect.value = data.zoneId;
    }
  }
  if (els.endlessDepthBadge) {
    const maxDepth = progState?.endlessDepth ?? 8;
    els.endlessDepthBadge.textContent = ringIdx >= 8
      ? `OUTER RING ${ringIdx} · MAX ${maxDepth}`
      : `OUTER RING ${maxDepth}`;
  }
  if (els.btnEndlessNextDepth) {
    const targetNextIdx = ringIdx >= 8 ? ringIdx + 1 : (isLiveMode ? (progState?.endlessDepth ?? 8) : 8);
    const targetNextId = `endless_${targetNextIdx}`;
    const gate = isLiveMode ? canEnterZone(progState, targetNextId, targetNextIdx) : { allowed: true };
    els.btnEndlessNextDepth.disabled = !gate.allowed;
    els.btnEndlessNextDepth.textContent = ringIdx >= 8 ? `Next Depth (${targetNextIdx})` : `Enter Ring ${targetNextIdx}`;
    els.btnEndlessNextDepth.title = gate.allowed
      ? `Enter ${targetNextId} (Ring ${targetNextIdx})`
      : (gate.reason || 'Locked in Live Mode');
  }
  if (els.forwardCampPills && engine.getForwardCampWaypoints) {
    const waypoints = engine.getForwardCampWaypoints();
    const campSig = `${data.zoneId}|${isLiveMode}|${waypoints.map((w) => w.zoneId).join(',')}`;
    if (force || els.forwardCampPills.dataset.sig !== campSig) {
      els.forwardCampPills.dataset.sig = campSig;
      els.forwardCampPills.innerHTML = '';
      for (const wp of waypoints) {
        const wpRing = wp.ringIndex ?? wp.mapIndex;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `camp-pill${wp.zoneId === data.zoneId ? ' is-active' : ''}${wp.isEndless ? ' is-endless' : ''}`;
        btn.textContent = wp.isEndless ? `Ring ${wpRing}` : `${wpRing}: ${wp.label}`;
        btn.title = `Warp to ${wp.label} (${wp.zoneId})`;
        btn.addEventListener('click', () => {
          engine.loadZone(wp.zoneId);
        });
        els.forwardCampPills.appendChild(btn);
      }
    }
  }
  if (els.zoneSeedLabel) {
    els.zoneSeedLabel.textContent = String(data.seed ?? '—');
  }

  const insp = engine.debugInspector;
  if (insp) {
    if (els.inspHitboxes) els.inspHitboxes.checked = Boolean(insp.hitboxes);
    if (els.inspSpawns) els.inspSpawns.checked = Boolean(insp.spawns);
    if (els.inspDestructibles) els.inspDestructibles.checked = Boolean(insp.destructibles);
    if (els.inspSecrets) els.inspSecrets.checked = Boolean(insp.secrets);
    if (els.inspBossSpots) els.inspBossSpots.checked = Boolean(insp.bossSpots);
    if (els.inspDens) els.inspDens.checked = Boolean(insp.dens);
    if (els.inspEnemyMeta) els.inspEnemyMeta.checked = Boolean(insp.enemyMeta);
    if (els.inspRigDebug) els.inspRigDebug.checked = Boolean(insp.rigDebug);
    if (els.inspUsePixiRig) els.inspUsePixiRig.checked = Boolean(insp.usePixiRig);
    if (els.inspRigTelemetry) els.inspRigTelemetry.checked = Boolean(insp.rigTelemetry);
  }

  const activeBoss = engine.enemies.find((e) => e.isBoss && e.hp > 0);
  const discoveredSecrets = data.secretZones.filter((s) => s.discovered).length;
  const intactProps = data.destructibles.filter((d) => !d.destroyed).length;
  const bossStatus = activeBoss
    ? `${activeBoss.name} (${Math.ceil(activeBoss.hp)}/${activeBoss.maxHp})`
    : data.bossAnchor
      ? `${data.bossAnchor.label} (Cleared)`
      : 'None';

  const summarySig = `${data.zoneId}|${data.seed}|${data.dens.length}|${data.spawnPoints.length}|${discoveredSecrets}/${data.secretZones.length}|${intactProps}/${data.destructibles.length}|${bossStatus}`;
  if (force || summarySig !== lastZoneSummarySig) {
    lastZoneSummarySig = summarySig;
    if (els.zoneInspectionSummary) {
      els.zoneInspectionSummary.innerHTML = `
        <div class="insp-line">
          <span class="insp-title">BOSS</span>
          <span class="insp-meta">${bossStatus}</span>
        </div>
        <div class="insp-line">
          <span class="insp-meta">${data.dens.length} Dens · ${data.spawnPoints.length} Spawners</span>
          <span class="insp-meta">${discoveredSecrets}/${data.secretZones.length} Secrets · ${intactProps} Props</span>
        </div>
      `;
    }
  }

  renderEnemyInspectionBox(force);
}

function renderEnemyInspectionBox(force = false) {
  if (!els.enemyInspectionBox) return;
  const info = engine.getInspectedEnemyInfo();
  if (!info) {
    if (force || lastEnemyInspSig !== 'NONE') {
      lastEnemyInspSig = 'NONE';
      els.enemyInspectionBox.innerHTML = `<div class="insp-meta">No active target or enemy in zone.</div>`;
    }
    return;
  }

  const auraAtk = info.auraBuffs?.atkMult ?? 1;
  const auraHp = info.auraBuffs?.maxHpMult ?? 1;
  const auraRegen = info.auraBuffs?.regenPct ?? 0;
  const sig = `${info.id}|${info.hp}/${info.maxHp}|${info.atk}|${info.stageIndex}|${info.modifierLabels.join(',')}|${auraAtk.toFixed(2)}|${auraHp.toFixed(2)}|${auraRegen.toFixed(2)}`;
  if (!force && sig === lastEnemyInspSig) return;
  lastEnemyInspSig = sig;

  const badges = [];
  if (info.isBoss) badges.push(`<span class="insp-chip is-boss">BOSS</span>`);
  if (info.isCorrupted) badges.push(`<span class="insp-chip is-corrupted">CORRUPTED</span>`);
  if (info.isExtremeOutlier) badges.push(`<span class="insp-chip is-outlier">OUTLIER</span>`);
  if (info.instantAggro) badges.push(`<span class="insp-chip is-boss">AGGRO</span>`);
  for (const label of info.modifierLabels) {
    badges.push(`<span class="insp-chip is-mod">${label}</span>`);
  }
  if (auraAtk > 1.001) {
    badges.push(`<span class="insp-chip is-aura">ATK Aura ×${auraAtk.toFixed(2)}</span>`);
  }
  if (auraHp > 1.001) {
    badges.push(`<span class="insp-chip is-aura">HP Aura ×${auraHp.toFixed(2)}</span>`);
  }
  if (auraRegen > 0.001) {
    badges.push(`<span class="insp-chip is-aura">Regen +${Math.round(auraRegen * 100)}%/s</span>`);
  }

  const originRing = info.originRingIndex ?? info.originMapIndex;
  const currentRing = info.currentRingIndex ?? info.currentMapIndex;
  const ringDist = info.ringDistance ?? info.mapDistance ?? 0;
  const stageLine = info.lineageKey
    ? `Stage ${info.stageIndex + 1}/${info.maxStages} · R${originRing}→R${currentRing}${ringDist > 0 ? ` (Δ${ringDist})` : ''}`
    : `Ring ${currentRing}`;

  const atkText = info.atk !== info.baseAtk ? `${info.atk} (${info.baseAtk})` : `${info.atk}`;

  els.enemyInspectionBox.innerHTML = `
    <div class="insp-line">
      <span class="insp-title">${info.name}</span>
      <span class="insp-meta">${info.hp}/${info.maxHp} HP</span>
    </div>
    <div class="insp-line">
      <span class="insp-meta">${stageLine}</span>
      <span class="insp-meta">ATK ${atkText} · DEF ${info.def} · SPD ${info.speed}</span>
    </div>
    ${badges.length ? `<div class="insp-chips">${badges.join('')}</div>` : ''}
  `;
}

function renderHotbarClassConfig(force = false) {
  const cls = CLASS_DEFS[engine.classId];
  if (!cls) return;
  const hotbarSig = [
    engine.classId,
    engine.progressionMode ? 1 : 0,
    engine.player?.level || 1,
    cls.skills.map((s, idx) => `${s.id}:${engine.isSkillUnlocked(idx) ? 1 : 0}`).join(','),
  ].join('|');
  if (!force && hotbarSig === lastHotbarSig) return;
  lastHotbarSig = hotbarSig;
  els.nameAttack.textContent = cls.primary.name;
  els.nameDash.textContent = cls.dash.name;
  if (els.costAttack) els.costAttack.textContent = getActionCostBadge(cls.primary);
  if (els.costDash) els.costDash.textContent = getActionCostBadge(cls.dash);

  slotTooltipData.attack = buildSkillTooltipData(cls.primary, 'LMB / J', true);
  slotTooltipData.dash = buildSkillTooltipData(cls.dash, 'Space', true);
  els.slotAttack.title = slotTooltipData.attack.nativeTitle;
  els.slotDash.title = slotTooltipData.dash.nativeTitle;

  const basicDef = getBasicAttackForClass(engine.classId);
  if (basicDef && els.slotBasic) {
    const basicRule = getSkillResourceRule(basicDef.id);
    const isManaClass = cls.resource?.type === 'mana';
    const basicCostBadge = isManaClass ? '0 MP · FREE' : (basicRule?.costLabel || 'FREE');
    const basicAction = {
      ...basicDef,
      name: `${cls.primary.name} (Basic)`,
      costLabel: basicCostBadge,
    };
    if (els.nameBasic) els.nameBasic.textContent = 'Basic Attack';
    if (els.costBasic) els.costBasic.textContent = basicCostBadge;
    slotTooltipData.basic = buildSkillTooltipData(basicAction, 'RMB', true);
    els.slotBasic.title = slotTooltipData.basic.nativeTitle;
  }

  const keyHints = ['1 / Q', '2 / E', '3 / R', '4 / F'];
  for (let i = 0; i < 4; i++) {
    const sk = cls.skills[i];
    const ui = els.skillSlots[i];
    if (!sk || !ui) continue;
    ui.name.textContent = sk.name;
    if (ui.cost) ui.cost.textContent = getActionCostBadge(sk);
    const unlocked = engine.isSkillUnlocked(i);
    ui.slot.classList.toggle('is-locked', !unlocked);
    ui.lock.classList.toggle('hidden', unlocked);
    ui.lock.textContent = `LVL ${sk.unlockLevel}`;

    const tt = buildSkillTooltipData(sk, keyHints[i], unlocked);
    slotTooltipData.skills[i] = tt;
    ui.slot.title = tt.nativeTitle;
  }
}

function renderSidebarAndTopHud() {
  const p = engine.player;
  if (!p) return;

  els.hudWave.textContent = engine.getZoneStatusBadge();
  els.hudLevel.textContent = `LVL ${p.level}`;
  if (els.hudGold) els.hudGold.textContent = `${engine.gold ?? 0} G`;
  els.hudKills.textContent = `${engine.kills} KILLS`;
  if (els.classSelect && els.classSelect.value !== engine.classId) {
    els.classSelect.value = engine.classId;
  }

  renderHotbarClassConfig();

  const legendSig = `${engine.controlMode}|${engine.inspectKey}`;
  if (legendSig !== lastControlsLegendSig) {
    lastControlsLegendSig = legendSig;
    const isClickMove = engine.controlMode === 'click_move';
    els.btnControlMode.textContent = isClickMove ? 'Controls: Click-Move [M]' : 'Controls: WASD [M]';
    els.btnControlMode.setAttribute('aria-pressed', String(isClickMove));
    els.btnControlMode.dataset.mode = engine.controlMode;
    els.btnControlMode.classList.toggle('btn-accent', isClickMove);
    els.btnControlMode.classList.toggle('btn-secondary', !isClickMove);
    els.controlsLegend.dataset.mode = engine.controlMode;
    if (els.stage) els.stage.dataset.mode = engine.controlMode;
    const inspectKeyLabel =
      engine.inspectKey === 'v'
        ? 'V'
        : engine.inspectKey === 'ctrl'
          ? 'Ctrl'
          : engine.inspectKey === 'alt'
            ? 'Alt'
            : 'Shift';
    const inspectLegend = `<span>Hold <kbd>${inspectKeyLabel}</kbd> / <kbd>Z</kbd> Loot</span>`;
    els.controlsLegend.innerHTML = isClickMove
      ? `<span class="legend-mode-badge is-click-move">CLICK-MOVE</span><span><kbd>LMB</kbd> Move</span><span><kbd>RMB</kbd> Basic Attack</span><span><kbd>J</kbd> Primary</span><span><kbd>Space</kbd> Dash</span><span><kbd>1-4</kbd>/<kbd>QERF</kbd> Skills</span><span><kbd>Tab</kbd> Target</span><span><kbd>Esc</kbd> Clear</span>${inspectLegend}<span><kbd>K</kbd> Skills</span><span><kbd>I</kbd>/<kbd>C</kbd> Gear</span><span><kbd>M</kbd> Mode</span><span><kbd>L</kbd> Mouse Lock</span>`
      : `<span class="legend-mode-badge">WASD</span><span><kbd>WASD</kbd> Move</span><span><kbd>Space</kbd> Dash</span><span><kbd>LMB</kbd>/<kbd>J</kbd> Primary</span><span><kbd>RMB</kbd> Basic Attack</span><span><kbd>1-4</kbd>/<kbd>QERF</kbd> Skills</span><span><kbd>Tab</kbd> Target</span><span><kbd>Esc</kbd> Clear</span>${inspectLegend}<span><kbd>K</kbd> Skills</span><span><kbd>I</kbd>/<kbd>C</kbd> Gear</span><span><kbd>M</kbd> Mode</span><span><kbd>L</kbd> Mouse Lock</span>`;
  }

  if (els.btnOpenSkills) {
    const availPts = engine.getAvailableSkillPoints();
    els.btnOpenSkills.textContent = availPts > 0 ? `Skills [K] · ${availPts}` : 'Skills [K]';
    els.btnOpenSkills.classList.toggle('btn-accent', availPts > 0 && engine.progressionMode);
    els.btnOpenSkills.classList.toggle('btn-secondary', !(availPts > 0 && engine.progressionMode));
  }

  renderHeroStatsGrid(false);
  renderClassLoadoutPanel(false);
  renderSandboxCompanionBox(false);
  renderMapInspector(false);
  renderPartnerPanel(false);
  renderEquipmentList(false);
  renderRosterList(false);
  updateLiveBarsAndCooldowns();
  if (!els.gearDrawer.classList.contains('hidden')) {
    renderGearDrawer();
  }
  if (els.skillTreeModal && !els.skillTreeModal.classList.contains('hidden')) {
    skillTreeModal.refresh();
  }
  if (els.serviceGoldLabel) {
    els.serviceGoldLabel.textContent = `${engine.gold ?? 0} G`;
  }
}

function formatItemStatSummary(eff) {
  if (!eff) return '';
  const parts = [];
  if (eff.atkBonus) parts.push(`+${eff.atkBonus} ATK`);
  if (eff.intBonus) parts.push(`+${eff.intBonus} INT`);
  if (eff.agiBonus) parts.push(`+${eff.agiBonus} AGI`);
  if (eff.hpBonus) parts.push(`+${eff.hpBonus} HP`);
  if (eff.defBonus) parts.push(`+${eff.defBonus} DEF`);
  if (eff.dodgeCapBonus) parts.push(`+${eff.dodgeCapBonus}% MAX DODGE`);
  if (eff.atkSpeedBonus) parts.push(`+${eff.atkSpeedBonus}% ASPD`);
  if (eff.critBonus) parts.push(`+${eff.critBonus}% CRIT`);
  if (eff.dodgeBonus) parts.push(`+${eff.dodgeBonus}% DODGE`);
  if (eff.critDmgBonus) parts.push(`+${eff.critDmgBonus}% CRIT DMG`);
  if (eff.speedBonus) parts.push(`+${eff.speedBonus}% SPD`);
  const resEff = eff.resourceEffBonus ?? eff.rageEfficiencyBonus ?? 0;
  if (resEff) parts.push(`+${resEff}% RES`);
  return parts.slice(0, 3).join(' · ') || 'No Stats';
}

function renderHeroStatsGrid(force = false) {
  if (!els.heroStatsGrid || !engine.player) return;
  const p = engine.player;
  const eff = engine._getEffectivePlayerStats();
  const baseAtkCd =
    getBasicAttackForClass(engine.classId)?.cooldown ||
    CLASS_DEFS[engine.classId]?.primary?.cooldown ||
    0.62;
  const effCd = Math.max(MIN_ATTACK_COOLDOWN_SEC, baseAtkCd / (eff.atkSpeedMult || 1.0));
  const aps = 1 / effCd;
  const aspd = attacksPerSecToAspd(aps);
  const dodgePct = Math.round((eff.dodge || 0) * 100);
  const dodgeCapPct = Math.round((eff.dodgeCap || BASE_DODGE_CAP) * 100);
  const stats = [
    ['MAX HP', p.maxHp],
    ['ATK', eff.atk],
    ['INT', eff.int ?? 0],
    ['AGI', eff.agi ?? 0],
    ['ASPD', `${aspd} (${aps.toFixed(1)}/s)`],
    ['CRIT', `${Math.round((eff.crit || 0) * 100)}%`],
    ['CRIT DMG', `${Math.round((eff.critDmg || 1.7) * 100)}%`],
    ['SPD', Number(eff.speed || p.speed).toFixed(1)],
    ['DEF', eff.def],
    ['DODGE', `${dodgePct}%/${dodgeCapPct}%`],
    ['RES EFF', `${Math.round((eff.rageEfficiency || 0) * 100)}%`],
    ['CDR', `${Math.round((eff.skillCdrPct || 0) * 100)}%`],
  ];
  const sig = stats.map(([k, v]) => `${k}:${v}`).join('|');
  if (force || sig !== lastHeroStatsSig) {
    lastHeroStatsSig = sig;
    els.heroStatsGrid.innerHTML = stats
      .map(([k, v]) => `<div class="stat-pill"><span class="k">${k}</span><span class="v">${v}</span></div>`)
      .join('');
  }
  if (els.gearDrawer && !els.gearDrawer.classList.contains('hidden')) {
    renderGearStatsBox(force);
  }
}

// --- PoE-Style Floating Stat Comparison Tooltip ---

function createItemIconCanvas(item, size = 28, options = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  canvas.className = `item-icon-canvas${size <= 28 ? ' is-sm' : ''}${options.className ? ` ${options.className}` : ''}`;
  drawItemIcon(canvas.getContext('2d'), item, size, options);
  return canvas;
}

function renderLootTooltip(item, clientX, clientY, isFloorDrop = true) {
  if (!item) {
    els.lootTooltip.classList.add('hidden');
    return;
  }

  const rar = RARITIES[item.rarity] || RARITIES.common;
  const equipped = engine.equipment[item.slot] || null;
  const candForDelta = EQUIP_SLOTS.includes(item.slot)
    ? { ...item, stats: getEffectiveItemStats(item) }
    : item;
  const eqForDelta = equipped && EQUIP_SLOTS.includes(equipped.slot)
    ? { ...equipped, stats: getEffectiveItemStats(equipped) }
    : equipped;
  const deltas = computeStatDeltas(candForDelta, eqForDelta);
  const compatible = isItemCompatibleWithClass(item, engine.classId);

  const deltaRows = deltas.map((d) => {
    const valSign = d.val >= 0 ? `+${d.val}` : `${d.val}`;
    const sign = d.delta > 0 ? `+${d.delta}` : d.delta < 0 ? `${d.delta}` : '0';
    const cls = d.delta > 0 ? 'delta-pos' : d.delta < 0 ? 'delta-neg' : 'delta-zero';
    return `<div class="tt-row">
      <span>${valSign}${d.suffix} ${d.key}</span>
      <span class="${cls}">(${sign}${d.suffix})</span>
    </div>`;
  }).join('');

  const procsHtml = (item.procs || []).length > 0
    ? `<div class="tt-tags">${item.procs.map((p) => p.label).join(' · ')}</div>`
    : '';

  const mythicHtml = item.mythicEffect
    ? `<div class="tt-mythic">
        <div class="tt-mythic-title">Mythic · ${item.mythicEffect.label}</div>
        <div class="tt-mythic-desc">${item.mythicEffect.desc}</div>
      </div>`
    : '';

  const uniqueHtml = item.uniqueEffect
    ? `<div class="tt-unique">
        <div class="tt-unique-title">Unique · ${item.uniqueEffect.label}</div>
        <div class="tt-unique-desc">${item.uniqueEffect.desc}</div>
      </div>`
    : '';

  const flavorHtml = item.flavorText
    ? `<div class="tt-flavor">"${item.flavorText}"</div>`
    : '';

  let setHtml = '';
  if (item.setId && SET_DEFS[item.setId]) {
    const def = SET_DEFS[item.setId];
    const wrongClass = Boolean(def.classId && def.classId !== engine.classId);
    const equippedCount = collectEquipmentSetBonuses(engine.equipment, engine.classId).counts[item.setId] || 0;
    const bonusLines = Object.keys(def.bonuses)
      .map(Number)
      .sort((a, b) => a - b)
      .map((threshold) => {
        const bonus = def.bonuses[threshold];
        const active = !wrongClass && equippedCount >= threshold;
        return `<div class="tt-set-line ${active ? 'is-active' : 'is-inactive'}">(${threshold}) ${bonus.label}</div>`;
      })
      .join('');
    const reqTag = wrongClass
      ? ` (Requires ${CLASS_DEFS[def.classId]?.name || def.classId})`
      : '';
    setHtml = `<div class="tt-set">
      <div class="tt-set-title">${def.name} (${equippedCount} equipped)${reqTag}</div>
      ${bonusLines}
    </div>`;
  }

  const warnHtml = !compatible
    ? `<div class="tt-warn">Incompatible with ${CLASS_DEFS[engine.classId].name} (${item.subtype})</div>`
    : '';

  const isEquippedItem = Boolean(equipped && equipped.id && item.id && equipped.id === item.id);
  const vsLabel = isEquippedItem
    ? 'Equipped'
    : equipped
      ? `vs ${equipped.name}`
      : 'vs Empty Slot';
  const actionHint = isFloorDrop
    ? 'Click to pick up'
    : isEquippedItem
      ? 'Click slot to unequip'
      : item.stackable
        ? item.effect
          ? 'Click to use'
          : 'Crafting / Salvage Material'
        : compatible
          ? 'Click to equip'
          : 'Class locked';
  const slotLabel = item.subtype && item.subtype !== item.slot ? `${item.slot} · ${item.subtype}` : item.slot;
  const isGear = EQUIP_SLOTS.includes(item.slot);
  const upgText = (item.upgradeLevel || 0) > 0 ? ` +${item.upgradeLevel}` : '';
  const tierVal = item.tier || 1;
  const trackVal = item.track || (isGear ? resolveItemTrack(item) : null);
  const trackText = trackVal ? ` · T${tierVal} ${trackVal === 'arcane' ? 'Arcane' : 'Physical'}` : '';
  const isUnbreakable = Boolean(item.unbreakable || item.rarity === 'mythic');
  const durInfo = isGear && !isUnbreakable ? getDurabilityState(item) : null;
  const durHtml = isGear
    ? isUnbreakable
      ? '<div class="tt-dur tt-unbreakable">Unbreakable</div>'
      : `<div class="tt-dur" style="color:${durInfo.color}">Durability: ${Math.ceil(durInfo.current)}/${durInfo.max} (${durInfo.label})</div>`
    : '';

  els.lootTooltip.style.borderColor = rar.color;
  els.lootTooltip.innerHTML = `
    <div class="tt-header">
      <div class="tt-header-row">
        <div class="tt-header-text">
          <div class="tt-title" style="color:${rar.color}">${item.name}${upgText}</div>
          <div class="tt-sub">${rar.label} ${slotLabel} · Lvl ${item.level || 1}${trackText}</div>
        </div>
      </div>
    </div>
    <div class="tt-tags">Tags: ${item.tags || '—'}</div>
    ${durHtml}
    <div class="tt-deltas">${deltaRows || '<div class="tt-row"><span>Base Gear</span></div>'}</div>
    ${procsHtml}
    ${mythicHtml}
    ${uniqueHtml}
    ${setHtml}
    ${flavorHtml}
    ${warnHtml}
    <div class="tt-hint">${vsLabel} · ${actionHint}</div>
  `;
  const headerRow = els.lootTooltip.querySelector('.tt-header-row');
  if (headerRow) {
    headerRow.prepend(createItemIconCanvas(item, 28, { className: 'tt-icon' }));
  }

  els.lootTooltip.classList.remove('hidden');
  const tw = 252;
  const th = els.lootTooltip.offsetHeight || 160;
  const x = Math.min(window.innerWidth - tw - 12, clientX + 16);
  const y = Math.max(12, Math.min(window.innerHeight - th - 12, clientY - 18));
  els.lootTooltip.style.left = `${x}px`;
  els.lootTooltip.style.top = `${y}px`;
}

// --- 7-Slot Character Equipment & Bag Drawer ---

function openGearDrawer() {
  engine.releaseMouseLock();
  if (els.serviceDrawer && !els.serviceDrawer.classList.contains('hidden')) {
    closeServiceDrawer();
  }
  els.gearDrawer.classList.remove('hidden');
  renderGearDrawer();
}

function closeGearDrawer() {
  els.gearDrawer.classList.add('hidden');
  els.lootTooltip.classList.add('hidden');
}

function formatItemMetaBadges(item) {
  const isGear = EQUIP_SLOTS.includes(item.slot);
  const tier = item.tier || 1;
  const track = item.track || (isGear ? resolveItemTrack(item) : null);
  const trackShort = track === 'arcane' ? 'ARC' : 'PHYS';
  const trackCls = track === 'arcane' ? 'is-arc' : 'is-phys';
  const upg = (item.upgradeLevel || 0) > 0 ? `<span class="meta-pill is-upg">+${item.upgradeLevel}</span>` : '';
  const tierPill = track ? `<span class="meta-pill ${trackCls}">T${tier} ${trackShort}</span>` : '';
  const mythicPill = (item.rarity === 'mythic' || item.unbreakable) ? '<span class="meta-pill is-mythic">MYTHIC</span>' : '';
  const uniquePill = item.rarity === 'unique' ? '<span class="meta-pill is-unique">UNIQUE</span>' : '';
  const setPill = item.setId ? '<span class="meta-pill is-set">SET</span>' : '';
  return `${upg}${tierPill}${mythicPill}${uniquePill}${setPill}`;
}

function getBagMaterialCount(track, tier) {
  const targetCatalogId = SALVAGE_TRACKS[track]?.[tier - 1]?.catalogId;
  if (!targetCatalogId) return 0;
  return engine.bag.reduce(
    (sum, it) => sum + (it && it.slot === 'Material' && it.catalogId === targetCatalogId ? (it.count || 1) : 0),
    0
  );
}

function formatServiceResultMessage(res) {
  if (!res) return activeServiceSession?.notice || '';
  if (!res.ok) return res.reason || 'Action failed.';
  if (Array.isArray(res.repairedSlots)) {
    return `Repaired ${res.repairedSlots.join(', ')} for ${res.totalCost} G.`;
  }
  if (res.materialGranted) {
    return `Salvaged into x${res.materialGranted.count} ${res.materialGranted.name} + ${res.goldGained} G.`;
  }
  if (typeof res.succeeded === 'boolean') {
    if (res.succeeded) {
      return `Upgrade succeeded! ${res.item?.name || 'Gear'} is now +${res.newLevel}.`;
    }
    return `Upgrade failed at +${res.newLevel}. Gold and materials consumed.`;
  }
  if (res.purchased) {
    const name = Array.isArray(res.purchased) ? `${res.purchased.length}x items` : res.purchased.name;
    return `Purchased ${name}.`;
  }
  if (typeof res.goldGained === 'number') {
    return `Sold item for +${res.goldGained} G.`;
  }
  return activeServiceSession?.notice || 'Done.';
}

function renderSalvageMaterialsHtml() {
  const mats = [];
  for (const track of ['physical', 'arcane']) {
    for (const mat of SALVAGE_TRACKS[track]) {
      const count = getBagMaterialCount(track, mat.tier);
      if (count > 0) {
        mats.push(
          `<span class="diablo-mat-chip ${track === 'arcane' ? 'is-arc' : 'is-phys'}" title="${mat.name}">T${mat.tier} ${track === 'arcane' ? 'ARC' : 'PHYS'} <strong>${count}</strong></span>`
        );
      }
    }
  }
  return mats.length > 0 ? mats.join('') : '<span class="mono-dim">No salvage mats</span>';
}

function createServiceIconSocket(item, rarityColor) {
  const wrap = document.createElement('div');
  wrap.className = 'svc-icon-socket';
  wrap.style.setProperty('--cell-rarity', rarityColor);
  wrap.appendChild(createItemIconCanvas(item, 36));
  if (item?.stackable && (item.count || 1) > 1) {
    const qty = document.createElement('span');
    qty.className = 'bag-cell-qty';
    qty.textContent = `${item.count}`;
    wrap.appendChild(qty);
  } else if ((item?.upgradeLevel || 0) > 0) {
    const upg = document.createElement('span');
    upg.className = 'bag-cell-upg';
    upg.textContent = `+${item.upgradeLevel}`;
    wrap.appendChild(upg);
  }
  return wrap;
}

function openServiceDrawer(npc, sessionOverride = null) {
  if (!npc) return;
  engine.releaseMouseLock();
  if (els.gearDrawer && !els.gearDrawer.classList.contains('hidden')) {
    closeGearDrawer();
  }
  activeServiceSession =
    sessionOverride ||
    createServiceSession(npc, { ...engine.player, classId: engine.classId }, engine.currentZone || {});
  activeServiceTab = activeServiceSession.roleId === 'blacksmith' ? 'repair' : 'buy';

  const zoneLabel = engine.currentZone?.name || activeServiceSession.zoneId || '';
  if (els.serviceNpcPortrait) {
    els.serviceNpcPortrait.src = getNpcPortraitUrl(
      activeServiceSession.zoneId || engine.currentZone?.id || 'prontera_hub',
      activeServiceSession.roleId
    );
  }
  els.serviceNpcName.textContent = activeServiceSession.npcName.toUpperCase();
  if (els.serviceTierTag) {
    els.serviceTierTag.textContent = `TIER ${activeServiceSession.zoneTier || 1} · ${
      activeServiceSession.inSafeZone ? 'SAFE CAMP' : 'OUTSIDE CAMP'
    }`;
  }
  els.serviceNpcTitle.textContent = zoneLabel
    ? `${activeServiceSession.npcTitle} · ${zoneLabel}`
    : activeServiceSession.npcTitle;

  els.serviceStatusNote.textContent = activeServiceSession.notice;
  els.serviceStatusNote.className = 'svc-status-note';
  els.serviceDrawer.classList.remove('hidden');
  renderServiceDrawer();
}

function renderServiceDrawer(lastResult = null) {
  if (!activeServiceSession || !els.serviceActionsList) return;
  const session = activeServiceSession;
  if (els.serviceGoldLabel) {
    els.serviceGoldLabel.textContent = `${engine.gold ?? 0} G`;
  }
  if (els.serviceMaterialsBar) {
    els.serviceMaterialsBar.innerHTML = renderSalvageMaterialsHtml();
  }

  const tabs =
    session.roleId === 'blacksmith'
      ? [
          { id: 'repair', label: 'Repair' },
          { id: 'upgrade', label: 'Upgrade' },
          { id: 'salvage', label: 'Salvage' },
        ]
      : [
          { id: 'buy', label: session.roleId === 'consumable_merchant' ? 'Buy Supplies' : 'Buy Gear' },
          { id: 'sell', label: 'Sell Bag' },
        ];

  if (!tabs.some((t) => t.id === activeServiceTab)) {
    activeServiceTab = tabs[0].id;
  }

  els.serviceTabs.innerHTML = '';
  for (const tab of tabs) {
    const btn = document.createElement('button');
    btn.type = 'button';
    const isActive = activeServiceTab === tab.id;
    btn.className = `svc-tab-btn${isActive ? ' active' : ''}`;
    btn.setAttribute('role', 'tab');
    btn.setAttribute('aria-selected', isActive ? 'true' : 'false');
    btn.textContent = tab.label;
    btn.addEventListener('click', () => {
      activeServiceTab = tab.id;
      els.lootTooltip.classList.add('hidden');
      renderServiceDrawer();
    });
    els.serviceTabs.appendChild(btn);
  }

  els.serviceActionsList.innerHTML = '';
  const inSafeZone = Boolean(session.inSafeZone);

  if (session.roleId === 'blacksmith') {
    if (activeServiceTab === 'repair') {
      renderBlacksmithRepairTab(inSafeZone);
    } else if (activeServiceTab === 'upgrade') {
      renderBlacksmithUpgradeTab(inSafeZone);
    } else {
      renderBlacksmithSalvageTab(inSafeZone);
    }
  } else if (activeServiceTab === 'buy') {
    renderMerchantBuyTab(session, inSafeZone);
  } else {
    renderMerchantSellTab(inSafeZone);
  }

  renderServiceSatchelGrid(session, inSafeZone);

  if (lastResult) {
    els.serviceStatusNote.textContent = formatServiceResultMessage(lastResult);
    const isErr = !lastResult.ok || lastResult.succeeded === false;
    els.serviceStatusNote.className = `svc-status-note ${isErr ? 'is-warn' : 'is-ok'}`;
  }
}

function renderServiceSatchelGrid(session, inSafeZone) {
  if (!els.serviceBagGrid) return;
  if (els.serviceBagCount) {
    els.serviceBagCount.textContent = `${engine.bag.length} ${engine.bag.length === 1 ? 'ITEM' : 'ITEMS'}`;
  }

  const isMerchant = session.roleId !== 'blacksmith';
  const isSalvage = session.roleId === 'blacksmith' && activeServiceTab === 'salvage';
  const isUpgrade = session.roleId === 'blacksmith' && activeServiceTab === 'upgrade';

  if (els.serviceBagHint) {
    if (isMerchant) {
      els.serviceBagHint.textContent = 'Hover item to compare · Click any satchel item to sell 1x for gold';
    } else if (isSalvage) {
      els.serviceBagHint.textContent = 'Hover gear to inspect · Click bag gear to salvage into mats + gold';
    } else if (isUpgrade) {
      els.serviceBagHint.textContent = 'Hover gear to inspect · Click bag gear to temper (+1..+10)';
    } else {
      els.serviceBagHint.textContent = 'Hover item to inspect · Use Repair tab to mend equipped slots';
    }
  }

  els.serviceBagGrid.innerHTML = '';
  const minCells = 30;
  const totalCells = Math.max(minCells, Math.ceil(engine.bag.length / 6) * 6);

  for (let i = 0; i < totalCells; i++) {
    const item = engine.bag[i] || null;
    if (!item) {
      const emptyCell = document.createElement('div');
      emptyCell.className = 'bag-cell is-empty';
      emptyCell.setAttribute('aria-hidden', 'true');
      els.serviceBagGrid.appendChild(emptyCell);
      continue;
    }

    const rar = RARITIES[item.rarity] || RARITIES.common;
    const isGear = !item.stackable && EQUIP_SLOTS.includes(item.slot);
    const actionable =
      inSafeZone && (isMerchant || ((isSalvage || isUpgrade) && isGear));

    const cell = document.createElement('button');
    cell.type = 'button';
    cell.className = `bag-cell is-filled${actionable ? '' : ' is-muted-action'}`;
    cell.style.setProperty('--cell-rarity', rar.color);
    cell.setAttribute('aria-label', item.name);

    const thumb = createItemIconCanvas(item, 40, { className: 'bag-cell-icon' });
    cell.appendChild(thumb);

    if (item.stackable && (item.count || 1) > 1) {
      const qty = document.createElement('span');
      qty.className = 'bag-cell-qty';
      qty.textContent = `${item.count}`;
      cell.appendChild(qty);
    } else if (isGear && (item.upgradeLevel || 0) > 0) {
      const upg = document.createElement('span');
      upg.className = 'bag-cell-upg';
      upg.textContent = `+${item.upgradeLevel}`;
      cell.appendChild(upg);
    }

    if (isMerchant) {
      const priceTag = document.createElement('span');
      priceTag.className = 'svc-cell-price';
      priceTag.textContent = `${getItemSellValue(item)}G`;
      cell.appendChild(priceTag);
    } else if (isGear) {
      const isUnbreakable = Boolean(item.unbreakable || item.rarity === 'mythic');
      const dur = isUnbreakable ? null : getDurabilityState(item);
      const durPct = isUnbreakable ? 100 : Math.round(dur.ratio * 100);
      const durColor = isUnbreakable ? '#ff8c66' : dur.color;
      const durBar = document.createElement('span');
      durBar.className = 'bag-cell-dur';
      durBar.innerHTML = `<span style="width:${durPct}%;background:${durColor}"></span>`;
      cell.appendChild(durBar);
    }

    cell.addEventListener('click', () => {
      if (!inSafeZone) return;
      if (isMerchant) {
        dispatchIntent(engine, createSellItemIntent(item.id, 1));
        els.lootTooltip.classList.add('hidden');
      } else if (isSalvage && isGear) {
        dispatchIntent(engine, createSalvageItemIntent(item.id));
        els.lootTooltip.classList.add('hidden');
      } else if (isUpgrade && isGear) {
        dispatchIntent(engine, createUpgradeItemIntent({ itemId: item.id, slot: null }));
        els.lootTooltip.classList.add('hidden');
      }
    });
    cell.addEventListener('pointermove', (e) => renderLootTooltip(item, e.clientX, e.clientY, false));
    cell.addEventListener('pointerleave', () => els.lootTooltip.classList.add('hidden'));

    els.serviceBagGrid.appendChild(cell);
  }
}

function renderBlacksmithRepairTab(inSafeZone) {
  let totalAllCost = 0;
  const equippedEntries = [];
  for (const slot of EQUIP_SLOTS) {
    const item = engine.equipment[slot];
    if (!item) continue;
    const cost = getItemRepairCost(item);
    totalAllCost += cost;
    equippedEntries.push({ slot, item, cost, dur: getDurabilityState(item) });
  }

  const allBtn = document.createElement('button');
  allBtn.type = 'button';
  allBtn.className = `svc-forge-cta${totalAllCost > 0 && inSafeZone && engine.gold >= totalAllCost ? ' is-ready' : ''}`;
  allBtn.textContent =
    totalAllCost > 0 ? `Repair All Equipped (${totalAllCost} G)` : 'All Equipped Gear Intact';
  allBtn.disabled = !inSafeZone || totalAllCost <= 0 || engine.gold < totalAllCost;
  allBtn.addEventListener('click', () => {
    dispatchIntent(engine, createRepairItemIntent('all'));
  });
  els.serviceActionsList.appendChild(allBtn);

  if (equippedEntries.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'diablo-empty-note';
    empty.textContent = 'No gear equipped to repair.';
    els.serviceActionsList.appendChild(empty);
    return;
  }

  for (const { slot, item, cost, dur } of equippedEntries) {
    const rar = RARITIES[item.rarity] || RARITIES.common;
    const isUnbreakable = Boolean(item.unbreakable || item.rarity === 'mythic');
    const durPct = isUnbreakable ? 100 : Math.round(dur.ratio * 100);
    const durColor = isUnbreakable ? '#ff8c66' : dur.color;

    const row = document.createElement('div');
    row.className = 'svc-item-row';
    row.style.setProperty('--cell-rarity', rar.color);

    const iconWrap = createServiceIconSocket(item, rar.color);
    const info = document.createElement('div');
    info.className = 'svc-item-info';
    info.innerHTML = `
      <div class="svc-item-title" style="color:${rar.color}">${item.name}</div>
      <div class="svc-item-meta">
        <span>${slot}</span>
        <span aria-hidden="true">·</span>
        <span style="color:${durColor}">${isUnbreakable ? 'Unbreakable' : `${dur.label} (${Math.ceil(dur.current)}/${dur.max})`}</span>
      </div>
      <div class="svc-dur-track"><span class="svc-dur-fill" style="width:${durPct}%;background:${durColor}"></span></div>
    `;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `svc-action-btn${cost > 0 && inSafeZone && engine.gold >= cost ? ' is-gold' : ''}`;
    btn.textContent = cost > 0 ? `Repair · ${cost} G` : 'Intact';
    btn.disabled = !inSafeZone || cost <= 0 || engine.gold < cost;
    btn.addEventListener('click', () => {
      dispatchIntent(engine, createRepairItemIntent(slot));
    });

    row.addEventListener('pointermove', (e) => renderLootTooltip(item, e.clientX, e.clientY, false));
    row.addEventListener('pointerleave', () => els.lootTooltip.classList.add('hidden'));

    row.append(iconWrap, info, btn);
    els.serviceActionsList.appendChild(row);
  }
}

function renderBlacksmithUpgradeTab(inSafeZone) {
  const targets = [];
  for (const slot of EQUIP_SLOTS) {
    const item = engine.equipment[slot];
    if (item) targets.push({ item, slot, itemId: null, location: `Equipped · ${slot}` });
  }
  for (const item of engine.bag) {
    if (item && EQUIP_SLOTS.includes(item.slot)) {
      targets.push({ item, slot: null, itemId: item.id, location: `Satchel · ${item.slot}` });
    }
  }

  if (targets.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'diablo-empty-note';
    empty.textContent = 'No upgradable gear in equipment or satchel.';
    els.serviceActionsList.appendChild(empty);
    return;
  }

  for (const { item, slot, itemId, location } of targets) {
    const rar = RARITIES[item.rarity] || RARITIES.common;
    const level = Math.max(0, Math.floor(item.upgradeLevel || 0));
    const isMax = level >= 10;
    const curve = !isMax ? UPGRADE_CURVE[level] : null;
    const track = item.track || resolveItemTrack(item);
    const tier = Math.max(1, Math.min(4, Math.floor(item.tier || 1)));
    const matTpl = SALVAGE_TRACKS[track][tier - 1];
    const ownedMats = getBagMaterialCount(track, tier);
    const canAfford =
      !isMax && inSafeZone && engine.gold >= curve.goldCost && ownedMats >= curve.matCost;

    const row = document.createElement('div');
    row.className = 'svc-item-row';
    row.style.setProperty('--cell-rarity', rar.color);

    const iconWrap = createServiceIconSocket(item, rar.color);
    const info = document.createElement('div');
    info.className = 'svc-item-info';
    if (isMax) {
      info.innerHTML = `
        <div class="svc-item-title" style="color:${rar.color}">${item.name}</div>
        <div class="svc-item-meta"><span>${location}</span><span aria-hidden="true">·</span><span style="color:#fde047">Max Temper (+10)</span></div>
      `;
    } else {
      const pct = Math.round(curve.successRate * 100);
      const hasGold = engine.gold >= curve.goldCost;
      const hasMat = ownedMats >= curve.matCost;
      info.innerHTML = `
        <div class="svc-item-title" style="color:${rar.color}">${item.name}</div>
        <div class="svc-item-meta">
          <span>${location}</span>
          <span aria-hidden="true">·</span>
          <span>Next +${curve.level} (${pct}% chance)</span>
        </div>
        <div class="svc-item-cost">
          <span class="${hasGold ? 'is-ok' : 'is-short'}">${curve.goldCost} G</span>
          <span aria-hidden="true">+</span>
          <span class="${hasMat ? 'is-ok' : 'is-short'}">${curve.matCost}× ${matTpl.name} (${ownedMats})</span>
        </div>
      `;
    }

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `svc-action-btn${canAfford ? ' is-gold' : ''}`;
    btn.textContent = isMax ? 'MAX' : `Temper +${curve.level}`;
    btn.disabled = !canAfford;
    btn.addEventListener('click', () => {
      dispatchIntent(engine, createUpgradeItemIntent({ itemId, slot }));
    });

    row.addEventListener('pointermove', (e) => renderLootTooltip(item, e.clientX, e.clientY, false));
    row.addEventListener('pointerleave', () => els.lootTooltip.classList.add('hidden'));

    row.append(iconWrap, info, btn);
    els.serviceActionsList.appendChild(row);
  }
}

function renderBlacksmithSalvageTab(inSafeZone) {
  const gearInBag = engine.bag.filter((it) => it && EQUIP_SLOTS.includes(it.slot));
  if (gearInBag.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'diablo-empty-note';
    empty.textContent = 'No spare gear in satchel to salvage.';
    els.serviceActionsList.appendChild(empty);
    return;
  }

  for (const item of gearInBag) {
    const rar = RARITIES[item.rarity] || RARITIES.common;
    const track = item.track || resolveItemTrack(item);
    const tier = Math.max(1, Math.min(4, Math.floor(item.tier || 1)));
    const matTpl = SALVAGE_TRACKS[track][tier - 1];
    const [minY, maxY] = SALVAGE_YIELD_BY_RARITY[item.rarity] || SALVAGE_YIELD_BY_RARITY.common;
    const bonus = Math.floor((item.upgradeLevel || 0) / 2);
    const yieldText =
      minY + bonus === maxY + bonus
        ? `${minY + bonus}× ${matTpl.name}`
        : `${minY + bonus}–${maxY + bonus}× ${matTpl.name}`;
    const goldOut = tier * 3 + (item.upgradeLevel || 0) * 2;

    const row = document.createElement('div');
    row.className = 'svc-item-row';
    row.style.setProperty('--cell-rarity', rar.color);

    const iconWrap = createServiceIconSocket(item, rar.color);
    const info = document.createElement('div');
    info.className = 'svc-item-info';
    info.innerHTML = `
      <div class="svc-item-title" style="color:${rar.color}">${item.name}</div>
      <div class="svc-item-meta">
        <span>${item.slot}</span>
        <span aria-hidden="true">·</span>
        <span>T${tier} ${track === 'arcane' ? 'Arcane' : 'Physical'}</span>
      </div>
      <div class="svc-item-cost">Yields ${yieldText} + ${goldOut} G</div>
    `;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'svc-action-btn is-forge';
    btn.textContent = 'Salvage';
    btn.disabled = !inSafeZone;
    btn.addEventListener('click', () => {
      dispatchIntent(engine, createSalvageItemIntent(item.id));
      els.lootTooltip.classList.add('hidden');
    });

    row.addEventListener('pointermove', (e) => renderLootTooltip(item, e.clientX, e.clientY, false));
    row.addEventListener('pointerleave', () => els.lootTooltip.classList.add('hidden'));

    row.append(iconWrap, info, btn);
    els.serviceActionsList.appendChild(row);
  }
}

function renderMerchantBuyTab(session, inSafeZone) {
  const stock = session.stock || [];
  if (stock.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'diablo-empty-note';
    empty.textContent = 'No stock available for this camp tier.';
    els.serviceActionsList.appendChild(empty);
    return;
  }

  for (const entry of stock) {
    const tpl = entry.template;
    const rar = RARITIES[tpl.rarity] || RARITIES.common;
    const canAfford = inSafeZone && engine.gold >= entry.price;

    const previewItem = {
      ...tpl,
      tier: entry.tier || tpl.tier || 1,
      track: tpl.track || (EQUIP_SLOTS.includes(tpl.slot) ? resolveItemTrack(tpl) : undefined),
    };
    const compat = entry.kind === 'gear' ? isItemCompatibleWithClass(previewItem, engine.classId) : true;

    const row = document.createElement('div');
    row.className = 'svc-item-row';
    row.style.setProperty('--cell-rarity', rar.color);

    const iconWrap = createServiceIconSocket(previewItem, rar.color);
    const info = document.createElement('div');
    info.className = 'svc-item-info';
    const subParts =
      entry.kind === 'consumable'
        ? [tpl.slot, tpl.tags || 'Consumable']
        : [
            `${tpl.slot}${tpl.subtype && tpl.subtype !== tpl.slot ? ` · ${tpl.subtype}` : ''}`,
            `T${entry.tier} ${(tpl.track || resolveItemTrack(tpl)) === 'arcane' ? 'Arcane' : 'Physical'}`,
            !compat ? 'Class Locked' : null,
          ].filter(Boolean);

    info.innerHTML = `
      <div class="svc-item-title" style="color:${rar.color}">${tpl.name}</div>
      <div class="svc-item-meta">${subParts.map((s) => `<span>${s}</span>`).join('<span aria-hidden="true">·</span>')}</div>
    `;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `svc-action-btn${canAfford ? ' is-gold' : ''}`;
    btn.textContent = `Buy · ${entry.price} G`;
    btn.disabled = !canAfford;
    btn.addEventListener('click', () => {
      dispatchIntent(engine, createBuyItemIntent(entry.catalogId, 1));
    });

    row.addEventListener('pointermove', (e) => renderLootTooltip(previewItem, e.clientX, e.clientY, false));
    row.addEventListener('pointerleave', () => els.lootTooltip.classList.add('hidden'));

    row.append(iconWrap, info, btn);
    els.serviceActionsList.appendChild(row);
  }
}

function renderMerchantSellTab(inSafeZone) {
  if (engine.bag.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'diablo-empty-note';
    empty.textContent = 'Satchel is empty.';
    els.serviceActionsList.appendChild(empty);
    return;
  }

  for (const item of engine.bag) {
    const rar = RARITIES[item.rarity] || RARITIES.common;
    const unitVal = getItemSellValue(item);

    const row = document.createElement('div');
    row.className = 'svc-item-row';
    row.style.setProperty('--cell-rarity', rar.color);

    const iconWrap = createServiceIconSocket(item, rar.color);
    const info = document.createElement('div');
    info.className = 'svc-item-info';
    info.innerHTML = `
      <div class="svc-item-title" style="color:${rar.color}">${item.name}${item.count > 1 ? ` (×${item.count})` : ''}</div>
      <div class="svc-item-meta"><span>${item.slot}</span><span aria-hidden="true">·</span><span>Sell value ${unitVal} G</span></div>
    `;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'svc-action-btn is-forge';
    btn.textContent = `Sell +${unitVal} G`;
    btn.disabled = !inSafeZone;
    btn.addEventListener('click', () => {
      dispatchIntent(engine, createSellItemIntent(item.id, 1));
      els.lootTooltip.classList.add('hidden');
    });

    row.addEventListener('pointermove', (e) => renderLootTooltip(item, e.clientX, e.clientY, false));
    row.addEventListener('pointerleave', () => els.lootTooltip.classList.add('hidden'));

    row.append(iconWrap, info, btn);
    els.serviceActionsList.appendChild(row);
  }
}

function closeServiceDrawer() {
  if (!els.serviceDrawer) return;
  els.serviceDrawer.classList.add('hidden');
  els.lootTooltip.classList.add('hidden');
  activeServiceSession = null;
  activeServiceTab = null;
  if (engine) engine.activeNpcId = null;
}

let gearBagFilter = 'all';
let gearBagViewMode = 'grid';
let lastGearStatsSig = '';

const PAPERDOLL_SLOT_LABELS = {
  Helmet: 'Helm',
  Amulet: 'Amulet',
  MainHand: 'Main Hand',
  Chest: 'Chest',
  OffHand: 'Off Hand',
  Gloves: 'Gloves',
  Boots: 'Boots',
};

function matchesBagFilter(item, filter) {
  if (!item) return false;
  if (filter === 'all') return true;
  if (filter === 'gear') return !item.stackable && EQUIP_SLOTS.includes(item.slot);
  if (filter === 'consumable') return Boolean(item.stackable && item.effect);
  if (filter === 'material') return Boolean(item.stackable && !item.effect);
  return true;
}

function renderGearStatsBox(force = false) {
  if (!els.gearStatsLedger || !engine || !engine.player) return;
  const p = engine.player;
  const eff = engine._getEffectivePlayerStats();
  const lvl = Math.max(1, p.level || 1);
  const baseAtkCd =
    getBasicAttackForClass(engine.classId)?.cooldown ||
    CLASS_DEFS[engine.classId]?.primary?.cooldown ||
    0.62;
  const effCd = Math.max(MIN_ATTACK_COOLDOWN_SEC, baseAtkCd / (eff.atkSpeedMult || 1.0));
  const aps = 1 / effCd;
  const aspd = attacksPerSecToAspd(aps);

  // Derived secondary math mirroring core/combat.js exactly
  const critPct = Math.round((eff.crit || 0) * 100);
  const critDmgPct = Math.round((eff.critDmg || 1.6) * 100);
  const armorMitPct = Math.round((1 - computeArmorMitigation(eff.def || 0, lvl)) * 100);
  const agiVal = eff.agi ?? 0;
  const agiDodgePct = +(agiVal * 0.28).toFixed(1);
  const effAgiForAspd = agiVal <= 150 ? agiVal : 150 + (agiVal - 150) * 0.45;
  const agiAspdPct = Math.round(Math.max(0, (effAgiForAspd - 8) * 1.15));
  const baseDodgePct = Math.round((eff.dodge || 0) * 100);
  const dodgeCapPct = Math.round((eff.dodgeCap || BASE_DODGE_CAP) * 100);
  const isStealthed = (p.stealthTimer || 0) > 0;
  const liveDodgePct = isStealthed ? Math.min(85, baseDodgePct + 35) : baseDodgePct;
  const isDodgeCapped = !isStealthed && baseDodgePct >= dodgeCapPct && dodgeCapPct > 0;
  const resEffPct = Math.round((eff.rageEfficiency || 0) * 100);
  const costRedPct = Math.max(0, Math.round((1 - (eff.rageCostMult || 1)) * 100));
  const gainBonusPct = Math.max(0, Math.round(((eff.rageGainMult || 1) - 1) * 100));
  const cdrPct = Math.round((eff.skillCdrPct || 0) * 100);
  const speedVal = Number(eff.speed || p.speed || 0).toFixed(1);
  const shieldVal = Math.round(p.shield || 0);
  const curHp = Math.ceil(p.hp || 0);

  // Active temporary buffs summary
  const activeBuffLabels = [];
  const buffs = p.activeBuffs || {};
  if (buffs.rally > 0) activeBuffLabels.push('Rally');
  if (buffs.pace > 0) activeBuffLabels.push('Haste');
  if (buffs.ironWard > 0) activeBuffLabels.push('Ward');
  if (buffs.aegis > 0) activeBuffLabels.push('Aegis');
  if (buffs.bloodlust > 0) activeBuffLabels.push('Bloodlust');
  if (buffs.divineBlessing > 0) activeBuffLabels.push('Blessing');
  if (isStealthed) activeBuffLabels.push('Stealth');

  // Active equipped Set Bonuses, Procs, Mythic Immunities
  const activeSets = Array.isArray(eff.activeSets) ? eff.activeSets : [];
  const uniqueProcs = [];
  const seenProcs = new Set();
  for (const pr of p.procs || []) {
    const label = pr?.label || pr?.type;
    if (label && !seenProcs.has(label)) {
      seenProcs.add(label);
      uniqueProcs.push(label);
    }
  }
  const mythicPassives = [];
  const uniquePassives = [];
  for (const slot of EQUIP_SLOTS) {
    const it = engine.equipment[slot];
    if (it && it.mythicEffect?.label) {
      mythicPassives.push(it.mythicEffect.label);
    }
    if (it && it.uniqueEffect?.label) {
      uniquePassives.push(it.uniqueEffect.label);
    }
  }
  const immunities = p.immunities
    ? Array.from(p.immunities)
    : [];

  const sig = [
    curHp,
    p.maxHp,
    shieldVal,
    eff.atk,
    eff.def,
    eff.agi,
    eff.int,
    critPct,
    critDmgPct,
    armorMitPct,
    liveDodgePct,
    dodgeCapPct,
    aspd,
    aps.toFixed(1),
    speedVal,
    resEffPct,
    cdrPct,
    activeBuffLabels.join(','),
    activeSets.map((s) => `${s.setId}:${s.count}`).join(','),
    uniqueProcs.join(','),
    mythicPassives.join(','),
    uniquePassives.join(','),
    immunities.join(','),
  ].join('|');

  if (!force && sig === lastGearStatsSig) return;
  lastGearStatsSig = sig;

  if (els.gearActiveBuffs) {
    els.gearActiveBuffs.textContent =
      activeBuffLabels.length > 0 ? `Buffs: ${activeBuffLabels.join(' · ')}` : `Lv. ${lvl} Combat Sheet`;
    els.gearActiveBuffs.classList.toggle('has-buffs', activeBuffLabels.length > 0);
  }

  const statGroups = [
    {
      key: 'MAX HP',
      accent: 'is-hp',
      total: `${p.maxHp}`,
      attached: [
        {
          label: 'Vitality',
          val: `${curHp} / ${p.maxHp}`,
          note: shieldVal > 0 ? `+${shieldVal} Shield` : '',
          tone: shieldVal > 0 ? 'is-accent' : '',
        },
      ],
    },
    {
      key: 'ATK',
      accent: 'is-atk',
      total: `${eff.atk}`,
      attached: [
        {
          label: 'Crit Chance',
          val: `${critPct}%`,
          note: `Crit DMG ${critDmgPct}%`,
          tone: critPct >= 30 ? 'is-gold' : '',
        },
      ],
    },
    {
      key: 'DEF',
      accent: 'is-def',
      total: `${eff.def}`,
      attached: [
        {
          label: 'Damage Mitigation',
          val: `${armorMitPct}%`,
          note: `vs Lv.${lvl}`,
          tone: armorMitPct >= 45 ? 'is-green' : '',
        },
      ],
    },
    {
      key: 'AGI',
      accent: 'is-agi',
      total: `${agiVal}`,
      attached: [
        {
          label: 'Dodge Chance',
          val: `${liveDodgePct}%`,
          note: isStealthed
            ? `Stealth +35% · Cap ${dodgeCapPct}%`
            : isDodgeCapped
              ? `Cap ${dodgeCapPct}% · CAPPED`
              : `Cap ${dodgeCapPct}% · +${agiDodgePct}% AGI`,
          tone: liveDodgePct > 0 ? 'is-green' : '',
        },
        {
          label: 'Attack Speed',
          val: `${aspd} ASPD`,
          note: `${aps.toFixed(1)}/s${agiAspdPct > 0 ? ` · +${agiAspdPct}% AGI` : ''}`,
          tone: aspd >= 180 ? 'is-gold' : '',
        },
        {
          label: 'Move Speed',
          val: `${speedVal}`,
          note: 'u/s',
          tone: '',
        },
      ],
    },
    {
      key: 'INT',
      accent: 'is-int',
      total: `${eff.int ?? 0}`,
      attached: [
        {
          label: 'Spell Power',
          val: `${eff.int ?? 0}`,
          note: cdrPct > 0 ? `CDR ${cdrPct}%` : 'CDR 0%',
          tone: cdrPct > 0 ? 'is-purple' : '',
        },
        {
          label: 'Resource Efficiency',
          val: `${resEffPct}%`,
          note:
            costRedPct > 0 || gainBonusPct > 0
              ? `-${costRedPct}% Cost · +${gainBonusPct}% Gain`
              : 'Base rate',
          tone: resEffPct > 0 ? 'is-accent' : '',
        },
      ],
    },
  ];

  els.gearStatsLedger.innerHTML = statGroups
    .map(
      (g) => `
      <div class="stat-group ${g.accent}">
        <div class="stat-primary-row">
          <span class="stat-primary-label">${g.key}</span>
          <span class="stat-primary-val">${g.total}</span>
        </div>
        <div class="stat-attached-list">
          ${g.attached
            .map(
              (sub) => `
            <div class="stat-attached-row">
              <span class="stat-attached-name">${sub.label}</span>
              <span class="stat-attached-right">
                <span class="stat-attached-val ${sub.tone}">${sub.val}</span>
                ${sub.note ? `<span class="stat-attached-note">${sub.note}</span>` : ''}
              </span>
            </div>
          `
            )
            .join('')}
        </div>
      </div>
    `
    )
    .join('');

  if (els.gearActiveEffects) {
    const effectRows = [];
    for (const s of activeSets) {
      effectRows.push(
        `<div class="active-effect-line is-set"><span class="ae-kind">SET</span><span class="ae-text">${s.name} (${s.count}pc): ${s.label}</span></div>`
      );
    }
    for (const m of mythicPassives) {
      effectRows.push(
        `<div class="active-effect-line is-mythic"><span class="ae-kind">MYTHIC</span><span class="ae-text">${m}</span></div>`
      );
    }
    for (const u of uniquePassives) {
      effectRows.push(
        `<div class="active-effect-line is-unique"><span class="ae-kind">UNIQUE</span><span class="ae-text">${u}</span></div>`
      );
    }
    if (uniqueProcs.length > 0) {
      effectRows.push(
        `<div class="active-effect-line is-proc"><span class="ae-kind">PROCS</span><span class="ae-text">${uniqueProcs.join(' · ')}</span></div>`
      );
    }
    if (immunities.length > 0) {
      effectRows.push(
        `<div class="active-effect-line is-imm"><span class="ae-kind">IMMUNE</span><span class="ae-text">${immunities.join(', ')}</span></div>`
      );
    }

    if (effectRows.length > 0) {
      els.gearActiveEffects.innerHTML = effectRows.join('');
      els.gearActiveEffects.classList.remove('hidden');
    } else {
      els.gearActiveEffects.innerHTML = '';
      els.gearActiveEffects.classList.add('hidden');
    }
  }
}

function toggleGearDrawer() {
  if (els.gearDrawer.classList.contains('hidden')) openGearDrawer();
  else closeGearDrawer();
}

function renderGearDrawer() {
  const clsDef = CLASS_DEFS[engine.classId];
  const rule = CLASS_HAND_RULES[engine.classId];
  const lvl = engine.player?.level || 1;
  const equippedCount = EQUIP_SLOTS.reduce((acc, s) => acc + (engine.equipment[s] ? 1 : 0), 0);

  if (els.gearHeroTitle) {
    const namePrefix = activeCharacter?.name ? `${activeCharacter.name.toUpperCase()} · ` : '';
    els.gearHeroTitle.textContent = `${namePrefix}LV. ${lvl} ${clsDef.name.toUpperCase()}`;
  }
  if (els.gearSlottedCount) {
    els.gearSlottedCount.textContent = `${equippedCount} / ${EQUIP_SLOTS.length} SLOTTED`;
  }
  els.gearClassRule.textContent = `${clsDef.name} Loadout: ${rule?.desc || 'Standard'}`;
  if (els.paperdollStage) {
    els.paperdollStage.style.setProperty('--class-accent', clsDef.color || '#d4a44a');
  }
  if (els.gearGoldLabel) {
    els.gearGoldLabel.textContent = `${engine.gold ?? 0} G`;
  }
  if (els.gearMaterialsBar) {
    const mats = [];
    for (const track of ['physical', 'arcane']) {
      for (const mat of SALVAGE_TRACKS[track]) {
        const count = getBagMaterialCount(track, mat.tier);
        if (count > 0) {
          mats.push(
            `<span class="diablo-mat-chip ${track === 'arcane' ? 'is-arc' : 'is-phys'}" title="${mat.name}">T${mat.tier} ${track === 'arcane' ? 'ARC' : 'PHYS'} <strong>${count}</strong></span>`
          );
        }
      }
    }
    els.gearMaterialsBar.innerHTML =
      mats.length > 0 ? mats.join('') : '<span class="mono-dim">No salvage mats</span>';
  }

  // 7 Anatomical Paper-Doll Equipment Sockets
  els.gearSlotsGrid.innerHTML = '';
  for (const slot of EQUIP_SLOTS) {
    const item = engine.equipment[slot];
    const isTallSlot = slot === 'MainHand' || slot === 'OffHand' || slot === 'Chest';
    const iconSize = slot === 'Amulet' ? 32 : isTallSlot ? 46 : 38;
    const slotBtn = document.createElement('button');
    slotBtn.type = 'button';
    slotBtn.className = `pd-slot pd-slot-${slot.toLowerCase()} ${item ? 'is-equipped' : 'is-empty'}`;
    slotBtn.dataset.slot = slot;
    slotBtn.setAttribute(
      'aria-label',
      item ? `${PAPERDOLL_SLOT_LABELS[slot] || slot}: ${item.name}. Click to unequip.` : `${PAPERDOLL_SLOT_LABELS[slot] || slot}: Empty`
    );

    const thumb = createItemIconCanvas(item, iconSize, { emptySlot: !item, slot, className: 'pd-icon' });
    slotBtn.appendChild(thumb);

    const labelEl = document.createElement('span');
    labelEl.className = 'pd-slot-label';
    labelEl.textContent = PAPERDOLL_SLOT_LABELS[slot] || slot;
    slotBtn.appendChild(labelEl);

    if (item) {
      const rar = RARITIES[item.rarity] || RARITIES.common;
      slotBtn.style.setProperty('--slot-rarity', rar.color);

      if ((item.upgradeLevel || 0) > 0) {
        const upg = document.createElement('span');
        upg.className = 'pd-upg-tag';
        upg.textContent = `+${item.upgradeLevel}`;
        slotBtn.appendChild(upg);
      }

      if (item.rarity === 'mythic' || item.rarity === 'unique' || item.setId) {
        const mark = document.createElement('span');
        const cls = item.rarity === 'mythic' ? 'is-mythic' : item.rarity === 'unique' ? 'is-unique' : 'is-set';
        mark.className = `pd-special-mark ${cls}`;
        mark.textContent = item.rarity === 'mythic' ? 'M' : item.rarity === 'unique' ? 'U' : 'S';
        slotBtn.appendChild(mark);
      }

      const isUnbreakable = Boolean(item.unbreakable || item.rarity === 'mythic');
      const dur = isUnbreakable ? null : getDurabilityState(item);
      const durPct = isUnbreakable ? 100 : Math.round(dur.ratio * 100);
      const durColor = isUnbreakable ? '#ff8c66' : dur.color;
      const durBar = document.createElement('span');
      durBar.className = 'pd-dur-bar';
      durBar.innerHTML = `<span class="pd-dur-fill" style="width:${durPct}%;background:${durColor}"></span>`;
      slotBtn.appendChild(durBar);

      slotBtn.addEventListener('click', () => {
        dispatchIntent(engine, createEquipItemIntent(null, { slot, action: 'unequip' }));
        els.lootTooltip.classList.add('hidden');
      });
      slotBtn.addEventListener('pointermove', (e) => renderLootTooltip(item, e.clientX, e.clientY, false));
      slotBtn.addEventListener('pointerleave', () => els.lootTooltip.classList.add('hidden'));
    }

    els.gearSlotsGrid.appendChild(slotBtn);
  }

  // Live Character Stat Box with Attached Derived Effects
  renderGearStatsBox(true);

  // Update Filter Tab counts & active states
  const filterCounts = {
    all: engine.bag.length,
    gear: engine.bag.filter((it) => matchesBagFilter(it, 'gear')).length,
    consumable: engine.bag.filter((it) => matchesBagFilter(it, 'consumable')).length,
    material: engine.bag.filter((it) => matchesBagFilter(it, 'material')).length,
  };
  if (els.gearBagFilters) {
    const labelMap = { all: 'All', gear: 'Gear', consumable: 'Potions', material: 'Mats' };
    els.gearBagFilters.querySelectorAll('.bag-filter-tab').forEach((tab) => {
      const f = tab.dataset.filter || 'all';
      const active = f === gearBagFilter;
      tab.classList.toggle('active', active);
      tab.setAttribute('aria-selected', active ? 'true' : 'false');
      tab.textContent = `${labelMap[f] || f} (${filterCounts[f] ?? 0})`;
    });
  }
  if (els.btnBagViewGrid && els.btnBagViewList) {
    els.btnBagViewGrid.classList.toggle('active', gearBagViewMode === 'grid');
    els.btnBagViewList.classList.toggle('active', gearBagViewMode === 'list');
  }

  const filteredItems = engine.bag.filter((it) => matchesBagFilter(it, gearBagFilter));
  els.bagCountLabel.textContent =
    gearBagFilter === 'all'
      ? `${engine.bag.length} ${engine.bag.length === 1 ? 'ITEM' : 'ITEMS'}`
      : `${filteredItems.length} / ${engine.bag.length}`;

  els.gearBagList.innerHTML = '';
  els.gearBagList.className = gearBagViewMode === 'grid' ? 'diablo-bag-grid' : 'diablo-bag-list';

  if (gearBagViewMode === 'grid') {
    const minCells = 36;
    const totalCells = Math.max(minCells, Math.ceil(filteredItems.length / 6) * 6);

    for (let i = 0; i < totalCells; i++) {
      const item = filteredItems[i] || null;
      if (!item) {
        const emptyCell = document.createElement('div');
        emptyCell.className = 'bag-cell is-empty';
        emptyCell.setAttribute('aria-hidden', 'true');
        els.gearBagList.appendChild(emptyCell);
        continue;
      }

      const rar = RARITIES[item.rarity] || RARITIES.common;
      const isGear = !item.stackable && EQUIP_SLOTS.includes(item.slot);
      const isConsumable = Boolean(item.stackable && item.effect);
      const compat = isGear ? isItemCompatibleWithClass(item, engine.classId) : true;

      const cell = document.createElement('button');
      cell.type = 'button';
      cell.className = `bag-cell is-filled ${!compat ? 'is-locked' : ''} ${isConsumable ? 'is-consumable' : ''}`;
      cell.style.setProperty('--cell-rarity', rar.color);
      cell.setAttribute('aria-label', `${item.name}${!compat ? ' (Incompatible class)' : ''}`);

      const thumb = createItemIconCanvas(item, 40, { className: 'bag-cell-icon' });
      cell.appendChild(thumb);

      if (item.stackable && (item.count || 1) > 1) {
        const qty = document.createElement('span');
        qty.className = 'bag-cell-qty';
        qty.textContent = `${item.count}`;
        cell.appendChild(qty);
      } else if (isGear && (item.upgradeLevel || 0) > 0) {
        const upg = document.createElement('span');
        upg.className = 'bag-cell-upg';
        upg.textContent = `+${item.upgradeLevel}`;
        cell.appendChild(upg);
      }

      if (item.rarity === 'mythic' || item.rarity === 'unique' || item.setId) {
        const mark = document.createElement('span');
        const cls = item.rarity === 'mythic' ? 'is-mythic' : item.rarity === 'unique' ? 'is-unique' : 'is-set';
        mark.className = `bag-cell-mark ${cls}`;
        mark.textContent = item.rarity === 'mythic' ? 'M' : item.rarity === 'unique' ? 'U' : 'S';
        cell.appendChild(mark);
      }

      if (isGear && !compat) {
        const lock = document.createElement('span');
        lock.className = 'bag-cell-lock';
        lock.textContent = 'LOCK';
        cell.appendChild(lock);
      }

      if (isGear) {
        const isUnbreakable = Boolean(item.unbreakable || item.rarity === 'mythic');
        const dur = isUnbreakable ? null : getDurabilityState(item);
        const durPct = isUnbreakable ? 100 : Math.round(dur.ratio * 100);
        const durColor = isUnbreakable ? '#ff8c66' : dur.color;
        const durBar = document.createElement('span');
        durBar.className = 'bag-cell-dur';
        durBar.innerHTML = `<span style="width:${durPct}%;background:${durColor}"></span>`;
        cell.appendChild(durBar);
      }

      cell.addEventListener('click', () => {
        if (isConsumable) {
          engine.useConsumable(item.id);
          els.lootTooltip.classList.add('hidden');
        } else if (isGear) {
          if (!compat) {
            showBanner(`${item.subtype || item.slot} cannot be equipped by ${clsDef.name}.`);
            return;
          }
          const res = dispatchIntent(engine, createEquipItemIntent(item.id, { action: 'equip' }));
          if (res && !res.ok) showBanner(res.reason);
          els.lootTooltip.classList.add('hidden');
        }
      });
      cell.addEventListener('pointermove', (e) => renderLootTooltip(item, e.clientX, e.clientY, false));
      cell.addEventListener('pointerleave', () => els.lootTooltip.classList.add('hidden'));

      els.gearBagList.appendChild(cell);
    }
    return;
  }

  // Detailed List View
  if (filteredItems.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'diablo-empty-note';
    empty.textContent =
      engine.bag.length === 0
        ? 'Satchel is empty. Defeat enemies or click "Drop Test Loot" to gather gear.'
        : 'No items match this filter.';
    els.gearBagList.appendChild(empty);
    return;
  }

  for (const item of filteredItems) {
    const rar = RARITIES[item.rarity] || RARITIES.common;
    const compat = isItemCompatibleWithClass(item, engine.classId);
    const row = document.createElement('div');
    row.className = 'diablo-bag-row';
    row.style.setProperty('--cell-rarity', rar.color);

    const thumbWrap = document.createElement('div');
    thumbWrap.className = 'thumb-wrap';
    const thumb = createItemIconCanvas(item, 32);
    thumbWrap.appendChild(thumb);
    if (item.stackable && (item.count || 1) > 1) {
      const qty = document.createElement('span');
      qty.className = 'qty-badge';
      qty.textContent = `x${item.count}`;
      thumbWrap.appendChild(qty);
    }

    const info = document.createElement('div');
    info.className = 'entity-info';
    if (item.stackable) {
      info.innerHTML = `
        <div class="entity-title" style="color:${rar.color}">${item.name}${item.count > 1 ? ` (x${item.count})` : ''} ${item.slot === 'Material' ? formatItemMetaBadges(item) : ''}</div>
        <div class="entity-sub">${item.slot} · ${item.tags || ''}</div>
      `;
    } else {
      const eff = getEffectiveItemStats(item);
      const isUnbreakable = Boolean(item.unbreakable || item.rarity === 'mythic');
      const dur = isUnbreakable ? null : getDurabilityState(item);
      const durSpan = isUnbreakable
        ? '<span style="color:#ff8c66">Unbreakable</span>'
        : `<span style="color:${dur.color}">${dur.label}</span>`;
      info.innerHTML = `
        <div class="entity-title" style="color:${rar.color}">${item.name} ${formatItemMetaBadges(item)}</div>
        <div class="entity-sub">${item.slot}${item.subtype !== item.slot ? ` (${item.subtype})` : ''} · ${formatItemStatSummary(eff)} · ${durSpan}</div>
      `;
    }

    const btn = document.createElement('button');
    btn.type = 'button';
    if (item.stackable) {
      if (item.effect) {
        btn.className = 'btn btn-xs btn-secondary';
        btn.textContent = 'Use';
        btn.addEventListener('click', () => {
          engine.useConsumable(item.id);
          els.lootTooltip.classList.add('hidden');
        });
      } else {
        btn.className = 'btn btn-xs btn-ghost';
        btn.textContent = 'Mat';
        btn.disabled = true;
      }
    } else {
      btn.className = `btn btn-xs ${compat ? 'btn-accent' : 'btn-ghost'}`;
      btn.textContent = compat ? 'Equip' : 'Locked';
      btn.disabled = !compat;
      btn.addEventListener('click', () => {
        const res = dispatchIntent(engine, createEquipItemIntent(item.id, { action: 'equip' }));
        if (res && !res.ok) showBanner(res.reason);
        els.lootTooltip.classList.add('hidden');
      });
    }

    row.addEventListener('pointermove', (e) => renderLootTooltip(item, e.clientX, e.clientY, false));
    row.addEventListener('pointerleave', () => els.lootTooltip.classList.add('hidden'));

    row.append(thumbWrap, info, btn);
    els.gearBagList.appendChild(row);
  }
}

function createRangerPetSelectorRow(rowClass, btnClass) {
  const petRow = document.createElement('div');
  petRow.className = rowClass;
  const activePetKey = engine.getRangerPet();
  for (const key of RANGER_PET_KEYS) {
    const pet = RANGER_PETS[key];
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `${btnClass} ${activePetKey === key ? 'active' : ''}`;
    btn.textContent = key === 'falcon' ? 'Falcon' : key === 'wolf' ? 'Wolf' : 'Bear';
    btn.title = `${pet.name} — Signature: ${pet.signatureName}`;
    btn.addEventListener('click', () => {
      engine.setRangerPet(key);
      renderClassLoadoutPanel();
      renderSandboxCompanionBox();
      renderPartnerPanel();
      updateLiveCompanionStats();
    });
    petRow.appendChild(btn);
  }
  return petRow;
}

function renderClassLoadoutPanel(force = false) {
  if (!els.classLoadoutCard) return;
  const cfg = LOADOUT_CLASS_CONFIG[engine.classId];
  els.classLoadoutCard.classList.toggle('hidden', !cfg);
  if (!cfg) {
    lastLoadoutSig = '';
    return;
  }

  const activeIds = cfg.getLoadout();
  const loadoutSig = `${engine.classId}|${activeIds.join(',')}|${engine.rangerPetId || ''}|${engine.player?.level || 1}|${engine.progressionMode ? 1 : 0}`;
  if (!force && loadoutSig === lastLoadoutSig) return;
  lastLoadoutSig = loadoutSig;
  if (els.classLoadoutTitle) {
    els.classLoadoutTitle.textContent = cfg.title;
  }
  if (els.classLoadoutBadge) {
    els.classLoadoutBadge.textContent = `${activeIds.length} / ${cfg.pool.length} SLOTTED`;
  }

  if (els.classPresetRow) {
    els.classPresetRow.innerHTML = '';
    for (const pBtn of cfg.presetButtons) {
      const preset = cfg.presets[pBtn.id];
      const isMatch = Boolean(
        preset &&
          preset.length === activeIds.length &&
          preset.every((id, idx) => id === activeIds[idx])
      );
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.preset = pBtn.id;
      btn.className = `btn ${isMatch ? 'btn-accent' : 'btn-secondary'} btn-xs`;
      btn.textContent = pBtn.label;
      els.classPresetRow.appendChild(btn);
    }
  }

  if (els.loadoutPetRow) {
    els.loadoutPetRow.innerHTML = '';
    els.loadoutPetRow.classList.toggle('hidden', !cfg.hasPetSelector);
    if (cfg.hasPetSelector) {
      const row = createRangerPetSelectorRow('pet-selector-row', 'pet-btn');
      while (row.firstChild) els.loadoutPetRow.appendChild(row.firstChild);
    }
  }

  if (!els.classSkillPool) return;
  els.classSkillPool.innerHTML = '';
  for (const sk of cfg.pool) {
    const slotIdx = activeIds.indexOf(sk.id);
    const isSlotted = slotIdx !== -1;
    const badge = cfg.getBadge(sk);
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = `pool-skill-chip${isSlotted ? ' is-slotted' : ''}`;
    const descLine = sk.description ? `\n${sk.description}` : '';
    chip.title = isSlotted
      ? `${sk.name} (Slot ${slotIdx + 1}) — Click to promote to Slot 1${descLine}`
      : `${sk.name} — Click to slot into Active Bar${descLine}`;
    chip.innerHTML = `
      <span class="pool-chip-top">
        <span class="pool-slot-badge">${isSlotted ? slotIdx + 1 : '—'}</span>
        <span class="pool-arch-badge ${badge.cls}">${badge.label}</span>
      </span>
      <span class="pool-skill-name">${sk.name}</span>
      <span class="pool-skill-cost">${sk.costLabel || ''}</span>
    `;
    chip.addEventListener('click', () => {
      const current = cfg.getLoadout();
      const idx = current.indexOf(sk.id);
      const next =
        idx === -1
          ? [...current.slice(1), sk.id]
          : [sk.id, ...current.filter((id) => id !== sk.id)];
      cfg.setLoadout(next);
      renderHotbarClassConfig();
      renderClassLoadoutPanel();
      renderHeroStatsGrid(false);
      updateLiveCompanionStats();
    });
    els.classSkillPool.appendChild(chip);
  }
}

function formatCompanionLiveTexts() {
  const activeDef = engine.partnerDef;
  if (!activeDef) return null;
  const m = engine.partner;
  const prof = resolveTagProfile(activeDef.tags, 'partner', engine.player.level, activeDef.variant);
  const isReviving = Boolean(m && m.reviveTimer > 0);
  const hp = m ? Math.ceil(m.hp) : prof.stats.maxHp;
  const maxHp = m ? m.maxHp : prof.stats.maxHp;
  const atk = m ? m.atk : prof.stats.atk;
  const def = m ? m.def : prof.stats.def;
  const spd = Number(m ? m.speed : (activeDef.speed || prof.stats.speed)).toFixed(1);
  const atkSpd = Math.round((m?.attackSpeed || 1.0) * 100);
  const crit = Math.round((m?.crit ?? prof.stats.crit ?? 0.1) * 100);
  const critDmg = Math.round((m?.critDmg || 1.7) * 100);
  const compactStatus = isReviving
    ? `Reviving ${m.reviveTimer.toFixed(1)}s`
    : (m ? `HP ${hp}/${maxHp}${m.shield > 0 ? ` (+${Math.ceil(m.shield)})` : ''}` : 'Ready');
  const metaLine = isReviving
    ? `Reviving (${m.reviveTimer.toFixed(1)}s)`
    : `LVL ${engine.player.level} · HP ${hp}/${maxHp}${m?.shield > 0 ? ` (+${Math.ceil(m.shield)})` : ''} · ATK ${atk}`;
  const statsLine = `DEF ${def} · ATK SPD ${atkSpd}% · CRIT ${crit}% (${critDmg}%) · SPD ${spd}`;
  return { compactStatus, metaLine, statsLine, isReviving };
}

function updateLiveCompanionStats() {
  const info = formatCompanionLiveTexts();
  if (!info) return;
  const sig = `${info.compactStatus}|${info.metaLine}|${info.statsLine}`;
  if (sig === lastCompanionStatsSig) return;
  lastCompanionStatsSig = sig;

  const compactStatusEl = document.getElementById('sandbox-companion-status');
  if (compactStatusEl) compactStatusEl.textContent = info.compactStatus;
  const compactStatsEl = document.getElementById('sandbox-companion-stats');
  if (compactStatsEl) compactStatsEl.textContent = info.statsLine;
  const partnerMetaEl = document.getElementById('partner-live-meta');
  if (partnerMetaEl) partnerMetaEl.textContent = info.metaLine;
  const partnerStatsEl = document.getElementById('partner-live-stats');
  if (partnerStatsEl) partnerStatsEl.textContent = info.statsLine;
}

function renderSandboxCompanionBox(force = false) {
  if (!els.sandboxCompanionBox) return;
  const classId = engine.classId;
  const activeDef = engine.partnerDef;
  const m = engine.partner;
  const isRevivingNow = Boolean(m && m.reviveTimer > 0);
  const compSig = `${classId}|${activeDef?.id || activeDef?.name || 'none'}|${isRevivingNow ? 1 : 0}|${engine.rangerPetId || ''}`;
  if (!force && compSig === lastSandboxCompSig) return;
  lastSandboxCompSig = compSig;
  els.sandboxCompanionBox.innerHTML = '';
  lastCompanionStatsSig = '';

  const topRow = document.createElement('div');
  topRow.className = 'companion-status-row';

  if (!activeDef) {
    const clsName = CLASS_DEFS[classId]?.name || classId;
    topRow.innerHTML = `
      <span class="companion-badge"><span class="companion-dot is-none"></span>No Standard Pet</span>
      <span class="companion-sub">${classId === 'necromancer' ? 'Skeleton Minions' : `${clsName} (Solo)`}</span>
    `;
    els.sandboxCompanionBox.appendChild(topRow);
    return;
  }

  const isReviving = Boolean(m && m.reviveTimer > 0);
  const dotClass = isReviving ? 'is-reviving' : 'is-active';
  const displayName = classId === 'cleric' ? 'Holy Tome' : activeDef.name;
  const live = formatCompanionLiveTexts();

  topRow.innerHTML = `
    <span class="companion-badge"><span class="companion-dot ${dotClass}"></span>${displayName}</span>
    <span class="companion-sub" id="sandbox-companion-status">${live?.compactStatus || 'Ready'}</span>
  `;
  els.sandboxCompanionBox.appendChild(topRow);

  if (classId === 'ranger') {
    els.sandboxCompanionBox.appendChild(createRangerPetSelectorRow('pet-selector-row', 'pet-btn'));
  } else {
    const sig = document.createElement('div');
    sig.className = 'companion-sub';
    sig.textContent = activeDef.signatureName || 'Active Companion';
    els.sandboxCompanionBox.appendChild(sig);
  }

  const statsEl = document.createElement('div');
  statsEl.className = 'companion-sub';
  statsEl.id = 'sandbox-companion-stats';
  statsEl.textContent = live?.statsLine || '';
  els.sandboxCompanionBox.appendChild(statsEl);
}

function renderPartnerPanel(force = false) {
  const activeDef = engine.partnerDef;
  const partnerSig = `${engine.classId}|${activeDef?.id || activeDef?.name || 'none'}|${activeDef?.stance || ''}|${engine.rangerPetId || ''}`;
  if (!force && partnerSig === lastPartnerPanelSig) return;
  lastPartnerPanelSig = partnerSig;
  els.partnerPanel.innerHTML = '';
  lastCompanionStatsSig = '';
  if (!activeDef) {
    const none = document.createElement('div');
    none.className = 'partner-locked';
    const clsName = CLASS_DEFS[engine.classId]?.name || engine.classId;
    const note = engine.classId === 'necromancer'
      ? 'Necromancer relies on corpses, Skeleton minions, and Ossuary Ward instead of a standard pet.'
      : `${clsName} fights solo with no standard pet.`;
    none.innerHTML = `<strong>No Standard Pet</strong><br/>${note}`;
    els.partnerPanel.appendChild(none);
    return;
  }

  // Ranger Pet Selector (Falcon / Wolf / Bear)
  if (engine.classId === 'ranger') {
    const petRow = createRangerPetSelectorRow('stance-row', 'stance-btn');
    petRow.style.marginBottom = '8px';
    els.partnerPanel.appendChild(petRow);
  }

  const row = document.createElement('div');
  row.className = 'partner-row';

  const thumb = document.createElement('canvas');
  thumb.width = 34;
  thumb.height = 34;
  thumb.className = 'mini-sprite';
  drawSpriteThumb(thumb, activeDef.spriteKey, activeDef.variant);

  const info = document.createElement('div');
  info.className = 'partner-info';
  const live = formatCompanionLiveTexts();
  const displayName = engine.classId === 'cleric' ? `${activeDef.name} (Holy Tome)` : activeDef.name;
  info.innerHTML = `
    <div class="partner-name">${displayName}</div>
    <div class="partner-meta" id="partner-live-meta">${live?.metaLine || ''}</div>
    <div class="partner-meta" id="partner-live-stats">${live?.statsLine || ''}</div>
    <div class="partner-meta">Signature: ${activeDef.signatureName || 'Support'}</div>
  `;

  row.append(thumb, info);
  els.partnerPanel.appendChild(row);

  // Stance toggle (Aggressive / Guard)
  const stanceRow = document.createElement('div');
  stanceRow.className = 'stance-row';
  for (const st of ['aggressive', 'guard']) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `stance-btn ${activeDef.stance === st ? 'active' : ''}`;
    btn.textContent = st === 'aggressive' ? 'AI: Aggressive' : 'AI: Guard Hero';
    btn.addEventListener('click', () => {
      activeDef.stance = st;
      renderPartnerPanel();
    });
    stanceRow.appendChild(btn);
  }
  els.partnerPanel.appendChild(stanceRow);
}

function renderEquipmentList(force = false) {
  const lvl = engine.player.level;
  const eqSig = `${lvl}|${itemDefs.map((it) => `${it.id}:${it.equipped ? 1 : 0}:${it.name}`).join(',')}`;
  if (!force && eqSig === lastEquipListSig) return;
  lastEquipListSig = eqSig;
  const equippedTotal = itemDefs.filter((it) => it.equipped).length;
  els.equippedCount.textContent = `${equippedTotal} / ${MAX_EQUIPPED}`;
  els.equipmentList.innerHTML = '';
  for (const item of itemDefs) {
    const prof = resolveTagProfile(item.tags, 'equippable', lvl, item.variant);
    const row = document.createElement('div');
    row.className = `entity-row ${item.equipped ? 'equipped' : ''}`;

    const thumb = createItemIconCanvas(item, 28);

    const info = document.createElement('div');
    info.className = 'entity-info';
    info.innerHTML = `
      <div class="entity-title">${item.name}</div>
      <div class="entity-sub">${prof.chips.stats.slice(0, 3).join(' · ')}</div>
    `;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `btn btn-xs ${item.equipped ? 'btn-accent' : 'btn-ghost'}`;
    btn.textContent = item.equipped ? 'Equipped' : 'Equip';
    btn.addEventListener('click', () => {
      if (item.equipped) {
        item.equipped = false;
      } else {
        if (itemDefs.filter((it) => it.equipped).length >= MAX_EQUIPPED) {
          // Swap out the oldest equipped item
          const first = itemDefs.find((it) => it.equipped);
          if (first) first.equipped = false;
        }
        item.equipped = true;
      }
      engine.recomputePlayerStats(false);
      renderSidebarAndTopHud();
    });

    row.append(thumb, info, btn);
    els.equipmentList.appendChild(row);
  }
}

function renderRosterList(force = false) {
  const lvl = engine.player.level;
  const rosterSig = `${lvl}|${enemyDefs.map((d) => `${d.id}:${d.name}:${d.variant || ''}`).join(',')}`;
  if (!force && rosterSig === lastRosterListSig) return;
  lastRosterListSig = rosterSig;
  els.rosterCount.textContent = `${enemyDefs.length} ENEMIES`;
  els.rosterList.innerHTML = '';
  for (const def of enemyDefs) {
    const prof = resolveTagProfile(def.tags, 'enemy', lvl, def.variant);
    const row = document.createElement('div');
    row.className = 'entity-row';

    const thumb = document.createElement('canvas');
    thumb.width = 34;
    thumb.height = 34;
    thumb.className = 'mini-sprite';
    drawSpriteThumb(thumb, def.spriteKey, def.variant);

    const info = document.createElement('div');
    info.className = 'entity-info';
    info.innerHTML = `
      <div class="entity-title">${def.name}</div>
      <div class="entity-sub">${prof.traits.map((t) => t.name).join(' · ')}</div>
    `;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn btn-secondary btn-xs';
    btn.textContent = 'Spawn';
    btn.addEventListener('click', () => {
      lastScannedEnemy = def;
      engine.spawnEnemyFromDef(def, true);
      renderSidebarAndTopHud();
    });

    row.append(thumb, info, btn);
    els.rosterList.appendChild(row);
  }
}

// --- Create / Edit Entity Drawer ---

function openDrawer() {
  els.drawer.classList.remove('hidden');
  els.drawerBackdrop.classList.remove('hidden');
  engine.setPaused(true);
  els.btnPause.textContent = 'Resume';
  updateDrawerPreview();
}

function closeDrawer() {
  els.drawer.classList.add('hidden');
  els.drawerBackdrop.classList.add('hidden');
  engine.setPaused(false);
  els.btnPause.textContent = 'Pause';
}

function updateDrawerPreview() {
  const lvl = engine.player?.level || 1;
  els.lexiconScaleLabel.textContent = `Scaled to Lvl ${lvl}`;
  drawSpriteThumb(els.drawerPreview, draft.spriteKey, draft.variant);

  const prof = resolveTagProfile(draft.tags, draft.role, lvl, draft.variant);

  els.traitChips.innerHTML = prof.chips.traits
    .map((c) => `<span class="chip chip-trait" style="border-color:${c.color};color:${c.color}">${c.label}</span>`)
    .join('');

  els.statChips.innerHTML = prof.chips.stats
    .map((s) => `<span class="chip chip-stat">${s}</span>`)
    .join('');

  els.moveChips.innerHTML = prof.chips.moves
    .map((m) => `<span class="chip chip-move">${m}</span>`)
    .join('');
}

function saveDraftEntity(spawnImmediately) {
  const name = els.nameInput.value.trim() || 'Scanned Entity';
  const tags = els.tagsInput.value.trim() || 'fierce rabid bite';
  const def = {
    id: `custom-${Date.now().toString(36)}`,
    name,
    role: draft.role,
    spriteKey: draft.spriteKey,
    variant: draft.variant,
    tags,
  };

  if (draft.role === 'enemy') {
    enemyDefs.unshift(def);
    lastScannedEnemy = def;
    if (spawnImmediately) {
      closeDrawer();
      engine.spawnEnemyFromDef(def, true);
    } else {
      showBanner(`ADDED ENEMY: ${name.toUpperCase()}`);
    }
  } else if (draft.role === 'partner') {
    partnerDef = { ...def, stance: partnerDef.stance || 'aggressive' };
    engine.partnerDef = partnerDef;
    if (spawnImmediately) {
      els.toggleDebugPartner.checked = true;
      engine.setDebugPartnerUnlock(true);
      engine.refreshPartnerFromDef();
      closeDrawer();
    } else {
      engine.refreshPartnerFromDef();
      showBanner(`UPDATED MERCENARY: ${name.toUpperCase()}`);
    }
  } else if (draft.role === 'equippable') {
    const slot = els.entitySlotSelect.value || 'MainHand';
    const subtype = (slot === 'MainHand' || slot === 'OffHand') ? els.entitySubtypeSelect.value : slot;
    const isCustomSprite = draft.spriteKey.startsWith('scanned_');
    const gear = buildGearItem({
      name,
      slot,
      subtype,
      rarity: 'scanned',
      spriteKey: isCustomSprite ? draft.spriteKey : null,
      variant: draft.variant,
      tags,
      level: engine.player?.level || 1,
    });
    engine.scannedTemplates.unshift({
      name,
      slot,
      subtype,
      spriteKey: gear.spriteKey,
      variant: draft.variant,
      tags,
    });

    if (spawnImmediately) {
      closeDrawer();
      engine._spawnLootDrop(gear, engine.player.x + 1.4, engine.player.y + 0.6);
      showBanner(`DROPPED SCANNED GEAR: ${name.toUpperCase()}`);
    } else {
      engine.bag.unshift(gear);
      showBanner(`ADDED TO BAG: ${name.toUpperCase()}`);
    }
  }

  renderSidebarAndTopHud();
}

// --- Event Listeners ---

els.btnOpenDrawer.addEventListener('click', openDrawer);
els.btnCloseDrawer.addEventListener('click', closeDrawer);
els.drawerBackdrop.addEventListener('click', closeDrawer);
els.btnOpenSkills?.addEventListener('click', () => {
  skillTreeModal.toggle();
  els.btnOpenSkills.blur();
});
els.btnOpenGear.addEventListener('click', toggleGearDrawer);
els.btnCloseGear.addEventListener('click', closeGearDrawer);
els.gearBagFilters?.addEventListener('click', (e) => {
  const tab = e.target.closest('.bag-filter-tab');
  if (!tab) return;
  gearBagFilter = tab.dataset.filter || 'all';
  renderGearDrawer();
});
els.btnBagViewGrid?.addEventListener('click', () => {
  gearBagViewMode = 'grid';
  renderGearDrawer();
});
els.btnBagViewList?.addEventListener('click', () => {
  gearBagViewMode = 'list';
  renderGearDrawer();
});
els.btnCloseService.addEventListener('click', closeServiceDrawer);
els.btnControlMode.addEventListener('click', () => {
  dispatchIntent(engine.intentQueue, createControlModeIntent());
  els.btnControlMode.blur();
});

els.btnDropLoot.addEventListener('click', () => {
  engine.spawnTestLoot();
});

document.getElementById('btn-pig-den')?.addEventListener('click', () => {
  engine.enterSecretPigDen();
});

const debugSidebarEl = document.getElementById('debug-sidebar');
const debugToggleBtn = document.getElementById('btn-debug-toggle');
const debugCloseBtn = document.getElementById('btn-debug-close');
const setDebugOpen = (open) => {
  if (!debugSidebarEl) return;
  debugSidebarEl.classList.toggle('is-collapsed', !open);
  if (debugToggleBtn) debugToggleBtn.classList.toggle('hidden', open);
};
debugToggleBtn?.addEventListener('click', () => setDebugOpen(true));
debugCloseBtn?.addEventListener('click', () => setDebugOpen(false));

const coopStatusEl = document.getElementById('coop-status-badge');
const coopRoomEl = document.getElementById('coop-room-input');
const coopWsEl = document.getElementById('coop-ws-input');
const refreshCoopBadge = () => {
  if (!coopStatusEl) return;
  if (!engine.coopSession) {
    coopStatusEl.textContent = 'SOLO';
    return;
  }
  const count = engine.remotePlayers ? engine.remotePlayers.size : 0;
  coopStatusEl.textContent = `${engine.coopSession.role.toUpperCase()} · ${engine.coopSession.roomCode} (${count + 1}P)`;
};
document.getElementById('btn-coop-host')?.addEventListener('click', () => {
  engine.hostCoop(coopRoomEl?.value || 'COOP1', { wsUrl: coopWsEl?.value || '' });
  refreshCoopBadge();
});
document.getElementById('btn-coop-join')?.addEventListener('click', () => {
  engine.joinCoop(coopRoomEl?.value || 'COOP1', { wsUrl: coopWsEl?.value || '' });
  refreshCoopBadge();
});
document.getElementById('btn-coop-leave')?.addEventListener('click', () => {
  engine.leaveCoop();
  refreshCoopBadge();
});

els.inspectKeySelect.addEventListener('change', () => {
  engine.setInspectKey(els.inspectKeySelect.value);
  els.inspectKeySelect.blur();
  renderSidebarAndTopHud();
});

window.addEventListener('keydown', (e) => {
  if (splashScreen.isVisible()) {
    return;
  }
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT' || e.target.tagName === 'TEXTAREA') {
    return;
  }
  if (e.code === 'KeyK') {
    skillTreeModal.toggle();
  } else if (e.code === 'Escape' && skillTreeModal.isOpen()) {
    skillTreeModal.close();
  } else if (e.code === 'KeyI' || e.code === 'KeyC') {
    toggleGearDrawer();
  } else if (e.code === 'KeyL') {
    toggleMouseLock();
  } else if (e.code === 'KeyG' || e.code === 'Enter') {
    engine.interactNearbyDen();
  } else if (e.code === 'F8') {
    e.preventDefault();
    const on = engine.toggleRigDebugOverlay();
    if (els.inspRigDebug) els.inspRigDebug.checked = on;
    showBanner(on ? 'RIG DEBUG OVERLAY ON [F8]' : 'RIG DEBUG OVERLAY OFF');
  } else if (e.code === 'Escape' && !els.serviceDrawer.classList.contains('hidden')) {
    closeServiceDrawer();
  }
});

els.btnOpenSplash?.addEventListener('click', () => {
  openCharacterSplash();
  els.btnOpenSplash.blur();
});

els.btnPerfMode?.addEventListener('click', () => {
  const next = !engine.performanceMode;
  engine.setPerformanceMode(next);
  try {
    localStorage.setItem('sf16_perf_mode', next ? '1' : '0');
  } catch {}
  syncPerfModeButton();
  resizeCanvas();
  showBanner(next ? 'PERFORMANCE MODE ON · 0.75X PIXEL SCALE' : 'PERFORMANCE MODE OFF · FULL RESOLUTION');
  els.btnPerfMode.blur();
});

els.btnMouseLock?.addEventListener('click', () => {
  toggleMouseLock();
  els.btnMouseLock.blur();
});

els.btnPause.addEventListener('click', () => {
  if (splashScreen.isVisible()) return;
  engine.setPaused(!engine.paused);
  els.btnPause.textContent = engine.paused ? 'Resume' : 'Pause';
});

els.btnRestart.addEventListener('click', () => {
  els.gameoverOverlay.classList.add('hidden');
  if (activeCharacter && engine.player) {
    engine.gameOver = false;
    engine.player.hp = engine.player.maxHp;
    engine.player.shield = 0;
    engine.player.invulnTimer = 1.5;
    engine.returnToHub();
    saveActiveCharacter(true);
    showBanner(`REVIVED AT SANCTUARY · ${activeCharacter.name.toUpperCase()}`);
  } else {
    engine.restart();
  }
});

els.btnGameoverHeroes?.addEventListener('click', () => {
  openCharacterSplash();
});

els.btnSpawnCustom.addEventListener('click', () => {
  const def = lastScannedEnemy || enemyDefs[0];
  if (def) {
    engine.spawnEnemyFromDef(def, true);
    renderSidebarAndTopHud();
  }
});

els.classSelect.addEventListener('change', () => {
  engine.setClass(els.classSelect.value);
  els.classSelect.blur();
  saveActiveCharacter(false);
});

if (els.classPresetRow) {
  els.classPresetRow.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-preset]');
    const cfg = LOADOUT_CLASS_CONFIG[engine.classId];
    if (!btn || !cfg) return;
    engine.applySkillTreePreset(btn.dataset.preset);
    renderHotbarClassConfig();
    renderClassLoadoutPanel();
    renderHeroStatsGrid(false);
    updateLiveCompanionStats();
  });
}

els.toggleProgression.addEventListener('change', () => {
  engine.setProgressionMode(els.toggleProgression.checked);
});

els.btnSpawnCorpses.addEventListener('click', () => {
  engine.spawnTestCorpses(4);
  updateLiveBarsAndCooldowns();
});

els.toggleDebugPartner.addEventListener('change', () => {
  engine.setDebugPartnerUnlock(els.toggleDebugPartner.checked);
});

// Map & Zone Inspector Event Listeners
els.zoneSelect?.addEventListener('change', () => {
  engine.loadZone(els.zoneSelect.value);
  els.zoneSelect.blur();
  renderMapInspector(true);
});

els.btnEndlessNextDepth?.addEventListener('click', () => {
  const zone = engine.getCurrentZone();
  const progState = engine.getProgressionState?.();
  const curIdx = zone?.ringIndex ?? zone?.mapIndex ?? 1;
  const targetIdx = curIdx >= 8
    ? curIdx + 1
    : (progState?.mode === 'live' ? (progState.endlessDepth ?? 8) : 8);
  engine.loadZone(`endless_${targetIdx}`);
  renderMapInspector(true);
});

els.btnReseedMap?.addEventListener('click', () => {
  engine.reseedCurrentZone();
  renderMapInspector(true);
});

els.btnJumpBoss?.addEventListener('click', () => {
  engine.jumpToBoss();
  renderMapInspector(true);
});

els.btnJumpDen?.addEventListener('click', () => {
  engine.jumpToDen();
  renderMapInspector(true);
});

[
  [els.inspHitboxes, 'hitboxes'],
  [els.inspSpawns, 'spawns'],
  [els.inspDestructibles, 'destructibles'],
  [els.inspSecrets, 'secrets'],
  [els.inspBossSpots, 'bossSpots'],
  [els.inspDens, 'dens'],
  [els.inspEnemyMeta, 'enemyMeta'],
  [els.inspRigDebug, 'rigDebug'],
  [els.inspUsePixiRig, 'usePixiRig'],
  [els.inspRigTelemetry, 'rigTelemetry'],
].forEach(([checkbox, flag]) => {
  checkbox?.addEventListener('change', () => {
    engine.setInspectorFlag(flag, checkbox.checked);
    checkbox.blur();
  });
});

function syncRigStepperBadge() {
  const ctrl = engine.rigDebugControl;
  if (!ctrl || !els.rigFrameBadge) return;
  els.rigFrameBadge.textContent = ctrl.animName === 'live' ? 'LIVE' : `#${ctrl.frameIndex}`;
}

els.rigAnimSelect?.addEventListener('change', () => {
  const anim = els.rigAnimSelect.value || 'live';
  engine.setRigPreviewAnim(anim);
  if (anim !== 'live' && !engine.debugInspector.rigDebug && !engine.debugInspector.usePixiRig) {
    engine.setInspectorFlag('rigDebug', true);
    if (els.inspRigDebug) els.inspRigDebug.checked = true;
  }
  syncRigStepperBadge();
  els.rigAnimSelect.blur();
});

els.btnRigPrev?.addEventListener('click', () => {
  engine.stepRigPreviewFrame(-1);
  syncRigStepperBadge();
  els.btnRigPrev.blur();
});

els.btnRigNext?.addEventListener('click', () => {
  engine.stepRigPreviewFrame(1);
  syncRigStepperBadge();
  els.btnRigNext.blur();
});

els.btnRigFlip?.addEventListener('click', () => {
  engine.toggleRigPreviewFlip();
  els.btnRigFlip.blur();
});

els.btnRigTestHit?.addEventListener('click', () => {
  engine.triggerRigTestHit();
  els.btnRigTestHit.blur();
});

els.btnResetProps?.addEventListener('click', () => {
  engine.resetDestructibles();
  renderMapInspector(true);
});

els.btnRespawnZone?.addEventListener('click', () => {
  engine.respawnCurrentZone();
  renderMapInspector(true);
});

els.btnRevealSecrets?.addEventListener('click', () => {
  engine.revealAllSecrets();
  renderMapInspector(true);
});

// Clickable skillbar slots & dynamic tooltips
els.slotAttack.addEventListener('click', () => engine.triggerPrimaryAttack());
els.slotAttack.addEventListener('pointerenter', (e) => showSkillTooltip(slotTooltipData.attack, e.clientX, e.clientY));
els.slotAttack.addEventListener('pointermove', (e) => showSkillTooltip(slotTooltipData.attack, e.clientX, e.clientY));
els.slotAttack.addEventListener('pointerleave', hideSkillTooltip);

if (els.slotBasic) {
  els.slotBasic.addEventListener('click', () => engine.triggerBasicAttack());
  els.slotBasic.addEventListener('pointerenter', (e) => showSkillTooltip(slotTooltipData.basic, e.clientX, e.clientY));
  els.slotBasic.addEventListener('pointermove', (e) => showSkillTooltip(slotTooltipData.basic, e.clientX, e.clientY));
  els.slotBasic.addEventListener('pointerleave', hideSkillTooltip);
}

els.slotDash.addEventListener('click', () => engine.triggerDash());
els.slotDash.addEventListener('pointerenter', (e) => showSkillTooltip(slotTooltipData.dash, e.clientX, e.clientY));
els.slotDash.addEventListener('pointermove', (e) => showSkillTooltip(slotTooltipData.dash, e.clientX, e.clientY));
els.slotDash.addEventListener('pointerleave', hideSkillTooltip);

els.skillSlots.forEach((ui, idx) => {
  ui.slot.addEventListener('click', () => engine.triggerSkill(idx));
  ui.slot.addEventListener('pointerenter', (e) => showSkillTooltip(slotTooltipData.skills[idx], e.clientX, e.clientY));
  ui.slot.addEventListener('pointermove', (e) => showSkillTooltip(slotTooltipData.skills[idx], e.clientX, e.clientY));
  ui.slot.addEventListener('pointerleave', hideSkillTooltip);
});

// Drawer Inputs
els.builtinSelect.addEventListener('change', () => {
  draft.spriteKey = els.builtinSelect.value;
  els.importStatus.textContent = `Using built-in sprite (${draft.spriteKey})`;
  updateDrawerPreview();
});

els.nameInput.addEventListener('input', () => {
  draft.name = els.nameInput.value;
});

els.roleSelect.addEventListener('change', () => {
  draft.role = els.roleSelect.value;
  els.equippableSlotRow.classList.toggle('hidden', draft.role !== 'equippable');
  updateDrawerPreview();
});

els.variantRow.addEventListener('click', (e) => {
  const btn = e.target.closest('.v-btn');
  if (!btn) return;
  draft.variant = btn.dataset.variant;
  els.variantRow.querySelectorAll('.v-btn').forEach((b) => {
    b.classList.toggle('active', b === btn);
  });
  updateDrawerPreview();
});

els.tagsInput.addEventListener('input', () => {
  draft.tags = els.tagsInput.value;
  updateDrawerPreview();
});

els.tagPresets.addEventListener('click', (e) => {
  const chip = e.target.closest('.preset-chip');
  if (!chip) return;
  draft.tags = chip.dataset.tags;
  els.tagsInput.value = draft.tags;
  updateDrawerPreview();
});

// Import SpriteForge PNG + optional companion JSON metadata
els.importInput.addEventListener('change', async (e) => {
  const files = Array.from(e.target.files || []);
  if (files.length === 0) return;

  const pngFile = files.find((f) => f.type === 'image/png' || f.name.toLowerCase().endsWith('.png'));
  const jsonFile = files.find((f) => f.type === 'application/json' || f.name.toLowerCase().endsWith('.json'));

  if (jsonFile) {
    try {
      const meta = JSON.parse(await jsonFile.text());
      if (meta.variant && ['base', 'cryo', 'pyro', 'arcane'].includes(meta.variant)) {
        draft.variant = meta.variant;
        els.variantRow.querySelectorAll('.v-btn').forEach((b) => {
          b.classList.toggle('active', b.dataset.variant === draft.variant);
        });
      }
      if (meta.sourceFilename) {
        const clean = meta.sourceFilename.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ');
        els.nameInput.value = clean;
        draft.name = clean;
      }
    } catch {
      // Ignore malformed JSON
    }
  }

  if (pngFile) {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const key = `scanned_${draft.customCounter++}`;
        registerCustomSprite(key, img);
        draft.spriteKey = key;
        if (!jsonFile) {
          const clean = pngFile.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ');
          els.nameInput.value = clean;
          draft.name = clean;
        }
        els.importStatus.textContent = `Loaded ${pngFile.name} (${img.naturalWidth}×${img.naturalHeight})${jsonFile ? ' + JSON' : ''}`;
        updateDrawerPreview();
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(pngFile);
  }

  e.target.value = '';
});

els.btnSaveEntity.addEventListener('click', () => saveDraftEntity(false));
els.btnSaveAndSpawn.addEventListener('click', () => saveDraftEntity(true));

// Initial HUD paint
renderSidebarAndTopHud();
