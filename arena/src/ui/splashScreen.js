/**
 * Startup Splash Screen, Character Picker & Saved Roster Chamber
 * - Renders live animated pixel-art hero on the sanctuary stone dais
 * - Manages saved hero slots (Continue / Create New / Delete) backed by characterStore.js
 */

import splashBgUrl from '../../assets/splash/siegeforge_splash_bg.webp';
import { CLASS_DEFS } from '../skills.js';
import { CLASS_HAND_RULES } from '../gear.js';
import { getZoneDef } from '../maps.js';
import { drawHeroArticulated, drawHeroThumb } from '../render/hero.js';
import {
  MAX_CHARACTER_SLOTS,
  listCharacters,
  getLastCharacterId,
  createCharacterRecord,
  deleteCharacter,
  suggestHeroName,
  buildInitialEquipmentForClass,
  countEquippedSlots,
  formatRelativeTime,
} from '../core/characterStore.js';

const CLASS_ORDER = ['warrior', 'paladin', 'ranger', 'assassin', 'witch', 'cleric', 'necromancer'];

const CLASS_FLAVOR = {
  warrior: {
    role: 'Frontline Bruiser',
    blurb: 'Relentless steel vanguard who builds Rage in melee to cleave, stun, and shatter armor.',
  },
  paladin: {
    role: 'Holy Bulwark',
    blurb: 'Shield-bearing crusader blending high DEF scaling, radiant pillars, and defensive auras.',
  },
  ranger: {
    role: 'Precision Marksman',
    blurb: 'Agile longbow hunter commanding a loyal beast companion while kiting with Focus.',
  },
  assassin: {
    role: 'Shadow Striker',
    blurb: 'High-dodge twin-dagger specialist weaving stealth crits and rapid Momentum finishers.',
  },
  witch: {
    role: 'Arcane Weaver',
    blurb: 'High-INT spellcaster unleashing chain lightning, frost novas, and dark hexes.',
  },
  cleric: {
    role: 'Solar Templar',
    blurb: 'Battle-priest pairing radiant sunmace strikes with direct heals, shields, and blessings.',
  },
  necromancer: {
    role: 'Soul Commander',
    blurb: 'Death-mage raising autonomous skeleton legions while draining foes with soul bolts.',
  },
};

export function createSplashScreen({ containerEl, onEnterCharacter }) {
  let visible = false;
  let mode = 'roster'; // 'roster' | 'create'
  let selectedHeroId = null;
  let createClassId = 'warrior';
  let createName = suggestHeroName('warrior');
  let nameManuallyEdited = false;
  let createLiveMode = true;
  let pendingDeleteId = null;
  let errorMsg = '';

  let previewRaf = null;
  let thumbWarmupTimer = null;
  let previewCanvas = null;
  let previewEqCache = { classId: null, eq: null };

  function getStarterPreviewEquipment(classId) {
    if (previewEqCache.classId !== classId || !previewEqCache.eq) {
      previewEqCache = {
        classId,
        eq: buildInitialEquipmentForClass(classId),
      };
    }
    return previewEqCache.eq;
  }

  function stopPreviewLoop() {
    if (previewRaf) {
      cancelAnimationFrame(previewRaf);
      previewRaf = null;
    }
    if (thumbWarmupTimer) {
      clearTimeout(thumbWarmupTimer);
      thumbWarmupTimer = null;
    }
  }

  function drawAllThumbs() {
    if (!containerEl) return;
    containerEl.querySelectorAll('canvas[data-hero-thumb]').forEach((cv) => {
      const cid = cv.dataset.heroThumb;
      if (cid) drawHeroThumb(cv, cid);
    });
  }

  function startPreviewLoop() {
    stopPreviewLoop();
    const tick = (nowMs) => {
      if (!visible) return;
      if (previewCanvas && previewCanvas.isConnected) {
        const ctx = previewCanvas.getContext('2d');
        if (ctx) {
          const w = previewCanvas.width;
          const h = previewCanvas.height;
          ctx.clearRect(0, 0, w, h);
          ctx.imageSmoothingEnabled = false;

          const chars = listCharacters();
          const activeHero = mode === 'roster' ? chars.find((c) => c.id === selectedHeroId) || chars[0] : null;
          const cid = activeHero ? activeHero.classId : createClassId;
          const eq = activeHero ? activeHero.equipment : getStarterPreviewEquipment(cid);
          const t = nowMs * 0.001;
          const breathe = Math.sin(t * 2.4) * 1.4;

          // Subtle pedestal glow directly under feet
          const clsColor = CLASS_DEFS[cid]?.color || '#d4a44a';
          const grad = ctx.createRadialGradient(w * 0.5, h * 0.77, 8, w * 0.5, h * 0.77, w * 0.34);
          grad.addColorStop(0, `${clsColor}44`);
          grad.addColorStop(0.6, `${clsColor}14`);
          grad.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.ellipse(w * 0.5, h * 0.77, w * 0.34, h * 0.12, 0, 0, Math.PI * 2);
          ctx.fill();

          drawHeroArticulated(
            ctx,
            cid,
            {
              facingX: 0.4,
              facingY: 1,
              vx: 0,
              vy: 0,
              walkPhase: 0,
              motionState: 'idle',
            },
            eq,
            {
              x: Math.round(w * 0.5),
              y: Math.round(h * 0.76 + breathe),
              sizePx: 148,
              time: t,
              drawShadow: true,
            }
          );
        }
      }
      previewRaf = requestAnimationFrame(tick);
    };
    previewRaf = requestAnimationFrame(tick);

    // Re-paint thumbnails shortly after open so async PNG strips snap in crisp
    thumbWarmupTimer = setTimeout(() => {
      if (visible) drawAllThumbs();
    }, 260);
  }

  function enterSelectedHero() {
    const chars = listCharacters();
    const hero = chars.find((c) => c.id === selectedHeroId) || chars[0];
    if (!hero) {
      mode = 'create';
      render();
      return;
    }
    hide();
    onEnterCharacter?.(hero, { isNew: false });
  }

  function submitNewHero() {
    errorMsg = '';
    const res = createCharacterRecord({
      name: createName,
      classId: createClassId,
      progressionMode: createLiveMode,
    });
    if (!res.ok) {
      errorMsg = res.reason || 'Could not create character.';
      render();
      return;
    }
    selectedHeroId = res.character.id;
    hide();
    onEnterCharacter?.(res.character, { isNew: true });
  }

  function render() {
    if (!containerEl) return;
    const chars = listCharacters();
    if (mode === 'roster' && chars.length === 0) {
      mode = 'create';
    }
    if (mode === 'roster' && chars.length > 0) {
      if (!chars.some((c) => c.id === selectedHeroId)) {
        const lastId = getLastCharacterId();
        selectedHeroId = chars.some((c) => c.id === lastId) ? lastId : chars[0].id;
      }
    }

    const selectedHero = mode === 'roster' ? chars.find((c) => c.id === selectedHeroId) || chars[0] : null;
    const showcaseClassId = selectedHero ? selectedHero.classId : createClassId;
    const clsDef = CLASS_DEFS[showcaseClassId] || CLASS_DEFS.warrior;
    const handRule = CLASS_HAND_RULES[showcaseClassId];
    const flavor = CLASS_FLAVOR[showcaseClassId] || CLASS_FLAVOR.warrior;

    let stageFooterHtml = '';
    if (mode === 'roster' && selectedHero) {
      const zoneDef = getZoneDef(selectedHero.currentZoneId);
      const zoneName = zoneDef?.name || 'Sanctuary Hub';
      const ringNum = zoneDef?.ringIndex || 1;
      const eqCount = countEquippedSlots(selectedHero.equipment);
      const modeLabel = selectedHero.progressionMode ? 'Live Progression' : 'Sandbox';
      stageFooterHtml = `
        <div class="splash-hero-identity">
          <h2 class="splash-hero-name">${escapeHtml(selectedHero.name)}</h2>
          <div class="splash-hero-meta">
            <span style="color:${clsDef.color}">${clsDef.name}</span>
            <span aria-hidden="true">·</span>
            <span>Level ${selectedHero.level || 1}</span>
            <span aria-hidden="true">·</span>
            <span>${escapeHtml(zoneName)} (Ring ${ringNum})</span>
          </div>
          <div class="splash-hero-meta splash-hero-meta-dim">
            <span>${selectedHero.gold ?? 0} Gold</span>
            <span aria-hidden="true">·</span>
            <span>${eqCount}/7 Equipped</span>
            <span aria-hidden="true">·</span>
            <span>${selectedHero.kills || 0} Slain</span>
            <span aria-hidden="true">·</span>
            <span>${modeLabel}</span>
          </div>
        </div>
        <div class="splash-primary-actions">
          <button type="button" class="splash-cta-primary" id="btn-splash-enter">Enter World</button>
          ${
            chars.length < MAX_CHARACTER_SLOTS
              ? '<button type="button" class="splash-cta-secondary" id="btn-splash-to-create">Create New Hero</button>'
              : ''
          }
        </div>
      `;
    } else {
      const skillNames = (clsDef.skills || []).slice(0, 4).map((s) => s.name).join(' · ');
      stageFooterHtml = `
        <div class="splash-hero-identity">
          <div class="splash-class-kicker" style="color:${clsDef.color}">${clsDef.name} · ${flavor.role}</div>
          <p class="splash-class-blurb">${flavor.blurb}</p>
          <div class="splash-hero-meta splash-hero-meta-dim">
            <span>Resource: ${clsDef.resource?.label || 'Energy'}</span>
            <span aria-hidden="true">·</span>
            <span>Gear: ${handRule?.desc || 'Standard'}</span>
          </div>
          <div class="splash-skill-preview">
            <span class="splash-skill-k">Kit</span>
            <span class="splash-skill-v">${clsDef.primary?.name || 'Attack'} · ${clsDef.dash?.name || 'Dash'} · ${skillNames}</span>
          </div>
        </div>
        <form class="splash-create-form" id="splash-create-form">
          <div class="splash-name-row">
            <input
              type="text"
              id="splash-hero-name-input"
              class="splash-name-input"
              maxlength="20"
              placeholder="Enter hero name..."
              value="${escapeAttr(createName)}"
              autocomplete="off"
            />
            <button type="button" id="btn-splash-random-name" class="splash-small-btn">Random Name</button>
          </div>
          <div class="splash-mode-row" role="group" aria-label="Play Mode">
            <button type="button" class="splash-mode-btn ${createLiveMode ? 'active' : ''}" data-live="true">
              Live Progression
            </button>
            <button type="button" class="splash-mode-btn ${!createLiveMode ? 'active' : ''}" data-live="false">
              Sandbox Mode
            </button>
          </div>
          ${errorMsg ? `<div class="splash-error">${escapeHtml(errorMsg)}</div>` : ''}
          <div class="splash-primary-actions">
            <button type="submit" class="splash-cta-primary" id="btn-splash-begin">Begin Adventure</button>
            ${
              chars.length > 0
                ? '<button type="button" class="splash-cta-secondary" id="btn-splash-back-roster">Back to Roster</button>'
                : ''
            }
          </div>
        </form>
      `;
    }

    let rightPanelHtml = '';
    if (mode === 'roster') {
      const cardsHtml = chars
        .map((c) => {
          const cDef = CLASS_DEFS[c.classId] || CLASS_DEFS.warrior;
          const zoneDef = getZoneDef(c.currentZoneId);
          const isSel = c.id === selectedHeroId;
          const isConfirmDel = pendingDeleteId === c.id;
          return `
            <div class="roster-card ${isSel ? 'is-selected' : ''}" data-char-id="${c.id}" style="--cls-color:${cDef.color}">
              <button type="button" class="roster-card-select" data-select-char="${c.id}">
                <canvas class="roster-thumb" width="46" height="46" data-hero-thumb="${c.classId}"></canvas>
                <div class="roster-card-info">
                  <div class="roster-card-top">
                    <span class="roster-card-name">${escapeHtml(c.name)}</span>
                    <span class="roster-card-lvl">Lv. ${c.level || 1}</span>
                  </div>
                  <div class="roster-card-meta">
                    <span style="color:${cDef.color}">${cDef.name}</span>
                    <span aria-hidden="true">·</span>
                    <span>${escapeHtml(zoneDef?.name || 'Sanctuary')}</span>
                    <span aria-hidden="true">·</span>
                    <span>${c.gold ?? 0} G</span>
                  </div>
                  <div class="roster-card-sub">
                    <span>${c.progressionMode ? 'Live' : 'Sandbox'}</span>
                    <span aria-hidden="true">·</span>
                    <span>${countEquippedSlots(c.equipment)}/7 gear</span>
                    <span aria-hidden="true">·</span>
                    <span>${formatRelativeTime(c.updatedAt)}</span>
                  </div>
                </div>
              </button>
              <div class="roster-card-actions">
                ${
                  isConfirmDel
                    ? `
                      <button type="button" class="roster-del-confirm" data-confirm-del="${c.id}">Confirm</button>
                      <button type="button" class="roster-del-cancel" data-cancel-del="${c.id}">Cancel</button>
                    `
                    : `<button type="button" class="roster-del-btn" data-request-del="${c.id}" title="Delete Hero">Delete</button>`
                }
              </div>
            </div>
          `;
        })
        .join('');

      rightPanelHtml = `
        <div class="splash-panel-head">
          <div>
            <h3>Saved Heroes</h3>
            <p class="splash-panel-sub">${chars.length} of ${MAX_CHARACTER_SLOTS} slots used · Auto-saved locally</p>
          </div>
          ${
            chars.length < MAX_CHARACTER_SLOTS
              ? '<button type="button" class="splash-small-btn" id="btn-roster-new">+ New Hero</button>'
              : ''
          }
        </div>
        <div class="roster-list">${cardsHtml}</div>
      `;
    } else {
      const classCardsHtml = CLASS_ORDER.map((cid) => {
        const cDef = CLASS_DEFS[cid];
        const fl = CLASS_FLAVOR[cid];
        const rule = CLASS_HAND_RULES[cid];
        const isSel = cid === createClassId;
        return `
          <button
            type="button"
            class="class-pick-card ${isSel ? 'is-selected' : ''}"
            data-pick-class="${cid}"
            style="--cls-color:${cDef.color}"
          >
            <canvas class="class-pick-thumb" width="44" height="44" data-hero-thumb="${cid}"></canvas>
            <div class="class-pick-info">
              <div class="class-pick-top">
                <span class="class-pick-name">${cDef.name}</span>
                <span class="class-pick-res">${cDef.resource?.label || ''}</span>
              </div>
              <div class="class-pick-role">${fl?.role || ''}</div>
              <div class="class-pick-gear">${rule?.desc || ''}</div>
            </div>
          </button>
        `;
      }).join('');

      rightPanelHtml = `
        <div class="splash-panel-head">
          <div>
            <h3>Choose Your Class</h3>
            <p class="splash-panel-sub">7 distinct classes · Progress saves automatically</p>
          </div>
        </div>
        <div class="class-pick-list">${classCardsHtml}</div>
      `;
    }

    containerEl.innerHTML = `
      <div class="splash-backdrop-wrap" aria-hidden="true">
        <img class="splash-backdrop-img" src="${splashBgUrl}" alt="" referrerPolicy="no-referrer" />
        <div class="splash-backdrop-scrim"></div>
      </div>

      <div class="splash-layout">
        <header class="splash-brand-header">
          <h1 class="splash-wordmark">SIEGEFORGE <span class="splash-wordmark-num">16</span></h1>
          <p class="splash-tagline">Isometric Dark-Fantasy Action RPG</p>
        </header>

        <div class="splash-columns">
          <section class="splash-stage-col" aria-label="Selected Hero Showcase">
            <div class="splash-pedestal-wrap">
              <canvas id="splash-hero-canvas" class="splash-hero-canvas" width="260" height="230"></canvas>
            </div>
            ${stageFooterHtml}
          </section>

          <aside class="splash-side-col" aria-label="${mode === 'roster' ? 'Saved Characters' : 'Class Selection'}">
            ${rightPanelHtml}
          </aside>
        </div>
      </div>
    `;

    previewCanvas = containerEl.querySelector('#splash-hero-canvas');
    drawAllThumbs();
    bindRenderedEvents();
  }

  function bindRenderedEvents() {
    containerEl.querySelector('#btn-splash-enter')?.addEventListener('click', enterSelectedHero);

    containerEl.querySelector('#btn-splash-to-create')?.addEventListener('click', () => {
      mode = 'create';
      pendingDeleteId = null;
      errorMsg = '';
      if (!nameManuallyEdited) {
        createName = suggestHeroName(createClassId);
      }
      render();
    });

    containerEl.querySelector('#btn-roster-new')?.addEventListener('click', () => {
      mode = 'create';
      pendingDeleteId = null;
      errorMsg = '';
      if (!nameManuallyEdited) {
        createName = suggestHeroName(createClassId);
      }
      render();
    });

    containerEl.querySelector('#btn-splash-back-roster')?.addEventListener('click', () => {
      mode = 'roster';
      pendingDeleteId = null;
      errorMsg = '';
      render();
    });

    // Saved roster slot clicks & delete confirmation
    containerEl.querySelectorAll('[data-select-char]').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedHeroId = btn.dataset.selectChar;
        pendingDeleteId = null;
        render();
      });
      btn.addEventListener('dblclick', () => {
        selectedHeroId = btn.dataset.selectChar;
        enterSelectedHero();
      });
    });

    containerEl.querySelectorAll('[data-request-del]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        pendingDeleteId = btn.dataset.requestDel;
        render();
      });
    });

    containerEl.querySelectorAll('[data-cancel-del]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        pendingDeleteId = null;
        render();
      });
    });

    containerEl.querySelectorAll('[data-confirm-del]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const delId = btn.dataset.confirmDel;
        deleteCharacter(delId);
        pendingDeleteId = null;
        const remaining = listCharacters();
        if (remaining.length === 0) {
          mode = 'create';
          selectedHeroId = null;
        } else if (selectedHeroId === delId) {
          selectedHeroId = remaining[0].id;
        }
        render();
      });
    });

    // Class picker cards
    containerEl.querySelectorAll('[data-pick-class]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const cid = btn.dataset.pickClass;
        if (!CLASS_DEFS[cid]) return;
        createClassId = cid;
        if (!nameManuallyEdited) {
          createName = suggestHeroName(cid);
        }
        render();
      });
    });

    // Hero Name input & randomize
    const nameInput = containerEl.querySelector('#splash-hero-name-input');
    nameInput?.addEventListener('input', () => {
      createName = nameInput.value;
      nameManuallyEdited = createName.trim().length > 0;
    });

    containerEl.querySelector('#btn-splash-random-name')?.addEventListener('click', () => {
      createName = suggestHeroName(createClassId, createName);
      nameManuallyEdited = false;
      const inp = containerEl.querySelector('#splash-hero-name-input');
      if (inp) inp.value = createName;
    });

    // Play mode toggle
    containerEl.querySelectorAll('.splash-mode-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        createLiveMode = btn.dataset.live === 'true';
        render();
      });
    });

    // Create form submit
    containerEl.querySelector('#splash-create-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      submitNewHero();
    });
  }

  function show(opts = {}) {
    if (!containerEl) return;
    const chars = listCharacters();
    if (opts.mode === 'create') {
      mode = 'create';
    } else if (opts.mode === 'roster' && chars.length > 0) {
      mode = 'roster';
    } else {
      mode = chars.length > 0 ? 'roster' : 'create';
    }
    if (opts.selectedId && chars.some((c) => c.id === opts.selectedId)) {
      selectedHeroId = opts.selectedId;
    } else if (!selectedHeroId && chars.length > 0) {
      const lastId = getLastCharacterId();
      selectedHeroId = chars.some((c) => c.id === lastId) ? lastId : chars[0].id;
    }
    pendingDeleteId = null;
    errorMsg = '';
    visible = true;
    containerEl.classList.remove('hidden');
    render();
    startPreviewLoop();
  }

  function hide() {
    if (!containerEl) return;
    visible = false;
    stopPreviewLoop();
    containerEl.classList.add('hidden');
  }

  function isVisible() {
    return visible;
  }

  return {
    show,
    hide,
    isVisible,
    render,
  };
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function escapeAttr(str) {
  return escapeHtml(str).replace(/'/g, '&#39;');
}
