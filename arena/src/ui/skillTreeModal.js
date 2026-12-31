/**
 * Modern Skill Tree Modal UI Controller
 * Renders the 2-branch ARPG skill tree (SVG connector paths + distinct node silhouettes),
 * right-hand Inspector Rail with Current vs Next Rank comparisons, slot assignment (1-4),
 * preset switching, respec, and subtle synthesized UI sound feedback.
 */

import {
  areNodePrereqsMet,
  canInvestNode,
  canRefundNode,
  getBranchPoints,
  getSkillRankModifiers,
  formatModifierLines,
} from '../data/skillTree.js';

const SLOT_KEYS = ['1 / Q', '2 / E', '3 / R', '4 / F'];

// Crisp minimalist 24x24 inline SVG icons (stroke-based, crisp at any DPI)
const ICONS = {
  active_1:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 4.5 19.5 9.5 9.5 19.5 4.5 19.5 4.5 14.5Z"/><path d="m12 7 5 5"/></svg>',
  active_2:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 3 15 9 21 10 16.5 14.5 17.5 21 12 18 6.5 21 7.5 14.5 3 10 9 9 12 3"/></svg>',
  active_3:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M13 2 4 14h7l-1 8 10-12h-7l0-8Z"/></svg>',
  active_4:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2.5c2.2 3.2 5.5 4.8 5.5 9.3a5.5 5.5 0 0 1-11 0c0-2.5 1.2-4.6 2.8-6.4.1 1.7 1.2 2.7 2.2 2.7-.2-2 .5-3.9.5-5.6Z"/></svg>',
  shield:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3 5 6v6c0 4.5 3 7.8 7 9 4-1.2 7-4.5 7-9V6l-7-3Z"/></svg>',
  bastion:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2.5 4.5 5.8v5.9c0 4.9 3.2 8.4 7.5 9.8 4.3-1.4 7.5-4.9 7.5-9.8V5.8L12 2.5Z"/><path d="M12 7v10M8.5 11.5h7"/></svg>',
  blade:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M19 5 5 19"/><path d="M15 5h4v4"/><path d="m7 13 4 4"/></svg>',
  bolt:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M13 2 4 14h7l-1 8 10-12h-7V2Z"/></svg>',
  flame:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3c3 4 6 6.2 6 10.5a6 6 0 1 1-12 0c0-2.7 1.3-4.8 3-6.6.2 1.6 1 2.6 2 2.6-.2-2 .6-4.5 1-6.5Z"/></svg>',
  skull:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3a7 7 0 0 0-7 7c0 2.5 1.2 4.3 2.5 5.3V18a1.5 1.5 0 0 0 1.5 1.5h6a1.5 1.5 0 0 0 1.5-1.5v-2.7C17.8 14.3 19 12.5 19 10a7 7 0 0 0-7-7Z"/><circle cx="9.5" cy="10.5" r="1.2"/><circle cx="14.5" cy="10.5" r="1.2"/><path d="M10 16.5v3M14 16.5v3"/></svg>',
  crown:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="m4 17 1.5-9 4.5 4 2-6 2 6 4.5-4L20 17H4Z"/><path d="M5 20h14"/></svg>',
  paw:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="7.5" cy="9" r="1.7"/><circle cx="12" cy="7" r="1.7"/><circle cx="16.5" cy="9" r="1.7"/><path d="M12 12c-3 0-5 2.1-5 4.2 0 1.5 1.2 2.3 2.7 2.3h4.6c1.5 0 2.7-.8 2.7-2.3 0-2.1-2-4.2-5-4.2Z"/></svg>',
  eye:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M2.5 12s3.8-6 9.5-6 9.5 6 9.5 6-3.8 6-9.5 6-9.5-6-9.5-6Z"/><circle cx="12" cy="12" r="2.7"/></svg>',
  wind:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9h10a2.5 2.5 0 1 0-2.4-3"/><path d="M3 13h14a2.5 2.5 0 1 1-2.4 3"/><path d="M6 17h6"/></svg>',
  gear:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3.2"/><path d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M18.4 5.6l-1.8 1.8M7.4 16.6l-1.8 1.8"/></svg>',
  orb:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="7.5"/><path d="M8.5 10.5c1-1.8 3-2.5 4.8-2"/></svg>',
  sun:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 3v2.2M12 18.8V21M3 12h2.2M18.8 12H21M5.6 5.6l1.6 1.6M16.8 16.8l1.6 1.6M18.4 5.6l-1.6 1.6M7.2 16.8l-1.6 1.6"/></svg>',
  flask:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M9.5 3h5"/><path d="M10.5 3v5.2L5.5 17a2.2 2.2 0 0 0 1.9 3.3h9.2a2.2 2.2 0 0 0 1.9-3.3l-5-8.8V3"/><path d="M8 15h8"/></svg>',
};

function getNodeIconSvg(node) {
  if (node.kind === 'active') {
    return ICONS[`active_${node.tier}`] || ICONS.active_1;
  }
  return ICONS[node.icon] || ICONS.orb;
}

// Gentle Web Audio micro-feedback (safe no-op if audio context is unavailable)
let _audioCtx = null;
function playTreeTone(type) {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    if (!_audioCtx) _audioCtx = new Ctx();
    if (_audioCtx.state === 'suspended') _audioCtx.resume();
    const now = _audioCtx.currentTime;
    const osc = _audioCtx.createOscillator();
    const gain = _audioCtx.createGain();
    osc.connect(gain);
    gain.connect(_audioCtx.destination);

    if (type === 'keystone') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(392, now);
      osc.frequency.exponentialRampToValueAtTime(587.3, now + 0.12);
      gain.gain.setValueAtTime(0.06, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
      osc.start(now);
      osc.stop(now + 0.25);
    } else if (type === 'invest') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(440, now);
      osc.frequency.exponentialRampToValueAtTime(554, now + 0.07);
      gain.gain.setValueAtTime(0.045, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
      osc.start(now);
      osc.stop(now + 0.13);
    } else if (type === 'refund') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(340, now);
      osc.frequency.exponentialRampToValueAtTime(240, now + 0.07);
      gain.gain.setValueAtTime(0.035, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.1);
      osc.start(now);
      osc.stop(now + 0.11);
    }
  } catch {
    // Ignore audio restrictions silently
  }
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function createSkillTreeModal({ containerEl, engine, onChanged }) {
  let isOpen = false;
  let selectedNodeId = null;
  let hoveredNodeId = null;
  let lastClassId = null;

  function ensureSelection(snapshot) {
    const { tree, loadout } = snapshot;
    if (!tree) return null;
    if (lastClassId !== snapshot.classId || !selectedNodeId || !tree.nodeMap[selectedNodeId]) {
      lastClassId = snapshot.classId;
      selectedNodeId = loadout?.[0] || tree.nodes[0]?.id || null;
      hoveredNodeId = null;
    }
    return tree.nodeMap[selectedNodeId] || tree.nodes[0] || null;
  }

  function detectActivePresetId(snapshot) {
    const { tree, loadout } = snapshot;
    if (!tree || !loadout) return null;
    for (const p of tree.presets) {
      if (p.skills.length === loadout.length && p.skills.every((id, i) => id === loadout[i])) {
        return p.id;
      }
    }
    return null;
  }

  function buildEdgePath(fromNode, toNode, edge) {
    const x1 = fromNode.x;
    const y1 = fromNode.y;
    const x2 = toNode.x;
    const y2 = toNode.y;

    if (x1 === x2 || edge.kind === 'spine' || edge.kind === 'keystone') {
      return `M ${x1} ${y1} L ${x2} ${y2}`;
    }
    // Clean horizontal S-curve so wing passives and hybrid bridges branch cleanly off the spine
    const midX = (x1 + x2) / 2;
    return `M ${x1} ${y1} C ${midX} ${y1}, ${midX} ${y2}, ${x2} ${y2}`;
  }

  function updateInspectorOnly() {
    if (!isOpen || !containerEl) return;
    const inspectorMain = containerEl.querySelector('.st-inspector-main');
    if (!inspectorMain) return;
    const snap = engine.getSkillTreeSnapshot();
    const { tree } = snap;
    if (!tree) return;
    const selectedNode = ensureSelection(snap);
    const activeNode = (hoveredNodeId && tree.nodeMap[hoveredNodeId]) || selectedNode;
    if (!activeNode) return;
    const isPreview = Boolean(hoveredNodeId && selectedNode && hoveredNodeId !== selectedNode.id);
    inspectorMain.innerHTML = renderInspector(snap, activeNode, { isPreview });
  }

  function selectNodeInPlace(nodeId) {
    selectedNodeId = nodeId;
    hoveredNodeId = null;
    const nodes = containerEl.querySelectorAll('.st-node[data-node-id]');
    for (const el of nodes) {
      el.classList.toggle('is-selected', el.dataset.nodeId === nodeId);
    }
    const hotbarSlots = containerEl.querySelectorAll('.st-hotbar-slot[data-select-node]');
    for (const el of hotbarSlots) {
      el.classList.toggle('is-selected', el.dataset.selectNode === nodeId);
    }
    updateInspectorOnly();
  }

  function render() {
    if (!isOpen || !containerEl) return;
    const prevScrollTop = containerEl.querySelector('.st-graph-scroll')?.scrollTop || 0;
    const snap = engine.getSkillTreeSnapshot();
    const { tree, ranks, availablePoints, spentPoints, totalPoints, bonuses, loadout, progressionMode, level } = snap;
    if (!tree) return;

    const selectedNode = ensureSelection(snap);
    const activePresetId = detectActivePresetId(snap);
    const [branchA, branchB] = tree.branches;
    const ptsA = getBranchPoints(tree, ranks, branchA.id);
    const ptsB = getBranchPoints(tree, ranks, branchB.id);

    containerEl.style.setProperty('--st-accent', tree.accent);
    containerEl.style.setProperty('--st-accent-soft', tree.accentSoft);

    // Build SVG connector paths
    const edgePathsHtml = tree.edges
      .map((edge) => {
        const fromNode = tree.nodeMap[edge.from];
        const toNode = tree.nodeMap[edge.to];
        if (!fromNode || !toNode) return '';
        const fromRank = ranks[fromNode.id] || 0;
        const toRank = ranks[toNode.id] || 0;
        const prereqTo = areNodePrereqsMet(tree, ranks, toNode.id);
        const cls = ['st-edge'];
        if (edge.kind === 'hybrid') cls.push('is-hybrid');
        if (fromRank > 0 && toRank > 0) {
          cls.push('is-active');
        } else if (fromRank > 0 && prereqTo.ok) {
          cls.push('is-available');
        }
        const edgeColor =
          edge.branchId === branchA.id
            ? branchA.accent
            : edge.branchId === branchB.id
              ? branchB.accent
              : tree.accent;
        const d = buildEdgePath(fromNode, toNode, edge);
        return `<path class="${cls.join(' ')}" d="${d}" style="--edge-color:${edgeColor}" />`;
      })
      .join('');

    // Build interactive node elements
    const nodesHtml = tree.nodes
      .map((node) => {
        const rank = ranks[node.id] || 0;
        const prereq = areNodePrereqsMet(tree, ranks, node.id);
        const isMaxed = rank >= node.maxRank;
        const isSelected = selectedNode && selectedNode.id === node.id;
        const slotIdx = node.kind === 'active' ? loadout.indexOf(node.skillId) : -1;

        const cls = ['st-node', `kind-${node.kind}`];
        if (rank > 0) cls.push('is-invested');
        else if (prereq.ok) cls.push('is-available');
        else cls.push('is-locked');
        if (isMaxed) cls.push('is-maxed');
        if (isSelected) cls.push('is-selected');

        const rankText = `${rank}/${node.maxRank}`;
        const slotBadge = slotIdx >= 0 ? `<span class="st-node-slot-tag">${slotIdx + 1}</span>` : '';

        return `
          <button
            type="button"
            class="${cls.join(' ')}"
            data-node-id="${escapeHtml(node.id)}"
            style="left:${node.x}%;top:${node.y}%;--node-accent:${node.branchAccent}"
            aria-label="${escapeHtml(node.name)} (${rankText})"
          >
            <span class="st-node-frame">
              <span class="st-node-icon">${getNodeIconSvg(node)}</span>
              ${slotBadge}
            </span>
            <span class="st-node-caption">
              <span class="st-node-label">${escapeHtml(node.shortLabel)}</span>
              <span class="st-node-rank">${rankText}</span>
            </span>
          </button>
        `;
      })
      .join('');

    // Build Inspector Rail details for hovered (if any) or selectedNode
    const inspectedNode = (hoveredNodeId && tree.nodeMap[hoveredNodeId]) || selectedNode;
    const isPreview = Boolean(hoveredNodeId && selectedNode && hoveredNodeId !== selectedNode.id);
    const inspectorHtml = inspectedNode ? renderInspector(snap, inspectedNode, { isPreview }) : '';

    // Build active passive summary text
    const summaryMods = formatModifierLines(bonuses, 1);
    const summaryText =
      summaryMods.length > 0
        ? summaryMods.slice(0, 8).join(' · ')
        : 'Invest into passives, notables, or keystones to gain stat bonuses.';

    // Build 4-slot live action bar preview
    const hotbarHtml = loadout
      .map((skillId, idx) => {
        const node = tree.nodeMap[skillId];
        const rank = ranks[skillId] || 0;
        const isSel = selectedNode?.id === skillId;
        return `
          <button
            type="button"
            class="st-hotbar-slot ${isSel ? 'is-selected' : ''}"
            data-select-node="${escapeHtml(skillId)}"
            title="Select ${escapeHtml(node?.name || skillId)}"
          >
            <span class="st-hotbar-top">
              <span>${SLOT_KEYS[idx]}</span>
              <span class="st-hotbar-rank">${rank > 0 ? `R${rank}` : 'Base'}</span>
            </span>
            <span class="st-hotbar-name">${escapeHtml(node?.name || skillId)}</span>
          </button>
        `;
      })
      .join('');

    const presetsHtml = tree.presets
      .map(
        (p) => `
        <button
          type="button"
          class="st-preset-btn ${activePresetId === p.id ? 'is-active' : ''}"
          data-tree-preset="${escapeHtml(p.id)}"
        >${escapeHtml(p.label)}</button>
      `
      )
      .join('');

    const modeNote = progressionMode ? `Progression · Level ${level}` : `Sandbox · ${totalPoints} pt budget`;

    containerEl.innerHTML = `
      <div class="st-modal" role="dialog" aria-modal="true" aria-labelledby="st-modal-title">
        <header class="st-header">
          <div class="st-title-block">
            <div class="st-title-row">
              <h2 class="st-title" id="st-modal-title">${escapeHtml(tree.title)} Skill Tree</h2>
              <span class="st-mode-note">${escapeHtml(modeNote)}</span>
            </div>
            <p class="st-subtitle">${escapeHtml(tree.subtitle)}</p>
          </div>

          <div class="st-header-controls">
            <div class="st-points-readout">
              <span class="st-points-avail ${availablePoints > 0 ? 'has-points' : ''}">${availablePoints}</span>
              <span>available</span>
              <span class="st-points-sep">·</span>
              <span>${spentPoints} spent</span>
            </div>

            <div class="st-presets" role="group" aria-label="Build Presets">
              ${presetsHtml}
            </div>

            <div class="st-header-actions">
              <button
                type="button"
                class="st-btn-ghost"
                data-action="respec"
                ${spentPoints <= 0 ? 'disabled' : ''}
              >Reset</button>
              <button
                type="button"
                class="st-btn-close"
                data-action="close"
                aria-label="Close Skill Tree"
                title="Close (K or Esc)"
              >✕</button>
            </div>
          </div>
        </header>

        <div class="st-body">
          <section class="st-canvas-pane" aria-label="Skill Tree Graph">
            <div class="st-branch-headers">
              <div class="st-branch-head">
                <span class="st-branch-name" style="color:${branchA.accent}">${escapeHtml(branchA.name)}</span>
                <span class="st-branch-meta">${escapeHtml(branchA.subtitle)} · <span class="st-branch-pts">${ptsA} pts</span></span>
              </div>
              <div class="st-branch-head">
                <span class="st-branch-meta">Bridge</span>
              </div>
              <div class="st-branch-head">
                <span class="st-branch-name" style="color:${branchB.accent}">${escapeHtml(branchB.name)}</span>
                <span class="st-branch-meta">${escapeHtml(branchB.subtitle)} · <span class="st-branch-pts">${ptsB} pts</span></span>
              </div>
            </div>

            <div class="st-graph-scroll">
              <div class="st-graph-stage" id="st-graph-stage">
                <svg class="st-edges-svg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                  ${edgePathsHtml}
                </svg>
                ${nodesHtml}
              </div>
            </div>

            <div class="st-canvas-footer">
              <span>Hover to preview · Click to inspect · Double-click or Shift+Click to invest · Right-click to refund</span>
              <span>Keystones require Tier 4 &amp; 6 branch pts</span>
            </div>
          </section>

          <aside class="st-inspector" aria-label="Selected Node Inspector">
            <div class="st-inspector-main">
              ${inspectorHtml}
            </div>
            <div class="st-inspector-footer">
              <div class="st-bonuses-summary">
                <strong>Active Tree Bonuses:</strong> ${escapeHtml(summaryText)}
              </div>
              <div class="st-hotbar-strip" aria-label="Equipped Action Bar">
                ${hotbarHtml}
              </div>
            </div>
          </aside>
        </div>
      </div>
    `;
    const scrollEl = containerEl.querySelector('.st-graph-scroll');
    if (scrollEl && prevScrollTop > 0) {
      scrollEl.scrollTop = prevScrollTop;
    }
  }

  function renderInspector(snap, node, { isPreview = false } = {}) {
    const { tree, ranks, availablePoints, loadout, progressionMode, bonuses } = snap;
    const rank = ranks[node.id] || 0;
    const investCheck = canInvestNode(tree, ranks, node.id, availablePoints);
    const refundCheck = canRefundNode(tree, ranks, node.id);

    const kindLabel =
      node.kind === 'active'
        ? `Active Skill · Tier ${node.tier}`
        : node.kind === 'passive'
          ? 'Minor Passive'
          : node.kind === 'notable'
            ? 'Branch Notable'
            : node.kind === 'hybrid'
              ? 'Hybrid Bridge Notable'
              : 'Capstone Keystone';

    const metaParts = [node.branchName, `Rank ${rank} / ${node.maxRank}`];
    if (node.kind === 'active') {
      if (node.costLabel) metaParts.push(node.costLabel);
      if (node.cooldown) metaParts.push(`${node.cooldown.toFixed(1)}s base CD`);
    }

    let scalingHtml = '';
    if (node.kind === 'active') {
      const curRankEff = Math.max(1, rank);
      const curMod = getSkillRankModifiers(curRankEff);
      const hasNext = rank > 0 && rank < node.maxRank;
      const nextMod = hasNext ? getSkillRankModifiers(rank + 1) : null;
      const cdrScale = Math.max(0.45, 1 - (bonuses.cdrPct || 0));
      const curCd = Math.max(0.35, node.cooldown * curMod.cooldownMult * cdrScale);
      const nextCd = nextMod ? Math.max(0.35, node.cooldown * nextMod.cooldownMult * cdrScale) : null;

      const powerVal = hasNext
        ? `${Math.round(curMod.powerMult * 100)}%<span class="st-rank-arrow">→</span><span class="st-rank-next">${Math.round(nextMod.powerMult * 100)}%</span>`
        : `${Math.round(curMod.powerMult * 100)}%`;

      const cdVal = hasNext
        ? `${curCd.toFixed(2)}s<span class="st-rank-arrow">→</span><span class="st-rank-next">${nextCd.toFixed(2)}s</span>`
        : `${curCd.toFixed(2)}s`;

      const synergyLine = (node.synergyTags || []).length
        ? `<div class="st-rank-row"><span class="st-rank-row-label">Traits</span><span class="st-rank-row-val">${escapeHtml(node.synergyTags.join(' · '))}</span></div>`
        : '';

      scalingHtml = `
        <div class="st-insp-section">
          <div class="st-insp-section-title">${rank === 0 ? 'Rank 1 Base' : rank >= node.maxRank ? 'Max Rank Scaling' : 'Rank Scaling'}</div>
          <div class="st-rank-rows">
            <div class="st-rank-row">
              <span class="st-rank-row-label">Skill Power</span>
              <span class="st-rank-row-val">${powerVal}</span>
            </div>
            <div class="st-rank-row">
              <span class="st-rank-row-label">Effective Cooldown</span>
              <span class="st-rank-row-val">${cdVal}</span>
            </div>
            ${synergyLine}
          </div>
        </div>
      `;
    } else if (node.perRank) {
      const curLines = rank > 0 ? formatModifierLines(node.perRank, rank) : [];
      const nextLines = rank < node.maxRank ? formatModifierLines(node.perRank, rank + 1) : [];

      scalingHtml = `
        <div class="st-insp-section">
          ${
            curLines.length > 0
              ? `
                <div class="st-insp-section-title">Current Rank (${rank}/${node.maxRank})</div>
                <ul class="st-mod-list">${curLines.map((l) => `<li>${escapeHtml(l)}</li>`).join('')}</ul>
              `
              : ''
          }
          ${
            nextLines.length > 0
              ? `
                <div class="st-insp-section-title" style="${curLines.length ? 'margin-top:6px;' : ''}">${rank === 0 ? 'At Rank 1' : `Next Rank (${rank + 1}/${node.maxRank})`}</div>
                <ul class="st-mod-list is-next">${nextLines.map((l) => `<li>${escapeHtml(l)}</li>`).join('')}</ul>
              `
              : ''
          }
        </div>
      `;
    }

    const prereq = areNodePrereqsMet(tree, ranks, node.id);
    const prereqHtml = !prereq.ok ? `<div class="st-prereq-note">${escapeHtml(prereq.reason)}</div>` : '';

    const investLabel =
      rank >= node.maxRank
        ? 'Max Rank'
        : rank === 0
          ? 'Unlock Rank 1'
          : `Invest Rank ${rank + 1}`;

    let equipHtml = '';
    if (node.kind === 'active') {
      const canEquip = !progressionMode || rank >= 1;
      const curSlot = loadout.indexOf(node.skillId);
      const buttons = [0, 1, 2, 3]
        .map((idx) => {
          const isAssigned = curSlot === idx;
          return `
            <button
              type="button"
              class="st-equip-btn ${isAssigned ? 'is-assigned' : ''}"
              data-equip-skill="${escapeHtml(node.skillId)}"
              data-equip-slot="${idx}"
              ${!canEquip ? 'disabled' : ''}
            >
              <span class="st-equip-key">${SLOT_KEYS[idx]}</span>
              <span class="st-equip-state">${isAssigned ? 'Equipped' : 'Assign'}</span>
            </button>
          `;
        })
        .join('');
      equipHtml = `
        <div class="st-insp-section">
          <div class="st-insp-section-title">Action Bar Slot${!canEquip ? ' · Unlock Rank 1 to equip' : ''}</div>
          <div class="st-equip-grid">${buttons}</div>
        </div>
      `;
    }

    const previewBadge = isPreview ? '<span class="st-preview-badge">Preview</span>' : '';

    return `
      <div class="st-insp-head">
        <div class="st-insp-eyebrow-row">
          <span class="st-insp-eyebrow" style="color:${node.branchAccent}">${escapeHtml(kindLabel)}</span>
          ${previewBadge}
        </div>
        <h3 class="st-insp-name">${escapeHtml(node.name)}</h3>
        <div class="st-insp-meta">${escapeHtml(metaParts.join(' · '))}</div>
      </div>

      <p class="st-insp-desc">${escapeHtml(node.description)}</p>

      ${prereqHtml}

      <div class="st-insp-actions">
        <button
          type="button"
          class="st-btn-primary"
          data-action="invest"
          data-node-id="${escapeHtml(node.id)}"
          ${!investCheck.ok ? 'disabled' : ''}
        >${escapeHtml(investLabel)}</button>
        <button
          type="button"
          class="st-btn-refund"
          data-action="refund"
          data-node-id="${escapeHtml(node.id)}"
          ${!refundCheck.ok ? 'disabled' : ''}
          title="${escapeHtml(refundCheck.ok ? 'Refund 1 rank' : refundCheck.reason)}"
        >Refund</button>
      </div>

      ${scalingHtml}
      ${equipHtml}
    `;
  }

  function handleInvest(nodeId) {
    const snapBefore = engine.getSkillTreeSnapshot();
    const node = snapBefore.tree?.nodeMap?.[nodeId];
    const res = engine.investSkillNode(nodeId);
    if (res.ok) {
      playTreeTone(
        node?.kind === 'keystone' || node?.kind === 'hybrid' || node?.kind === 'notable' ? 'keystone' : 'invest'
      );
      onChanged?.();
      render();
    }
    return res;
  }

  function handleRefund(nodeId) {
    const res = engine.refundSkillNode(nodeId);
    if (res.ok) {
      playTreeTone('refund');
      onChanged?.();
      render();
    }
    return res;
  }

  // Event delegation on containerEl
  containerEl.addEventListener('click', (e) => {
    if (e.target === containerEl) {
      close();
      return;
    }

    const actionEl = e.target.closest('[data-action]');
    if (actionEl) {
      const action = actionEl.dataset.action;
      if (action === 'close') {
        close();
      } else if (action === 'respec') {
        engine.respecSkillTree();
        playTreeTone('refund');
        onChanged?.();
        render();
      } else if (action === 'invest' && actionEl.dataset.nodeId) {
        handleInvest(actionEl.dataset.nodeId);
      } else if (action === 'refund' && actionEl.dataset.nodeId) {
        handleRefund(actionEl.dataset.nodeId);
      }
      return;
    }

    const presetBtn = e.target.closest('[data-tree-preset]');
    if (presetBtn) {
      engine.applySkillTreePreset(presetBtn.dataset.treePreset);
      playTreeTone('keystone');
      onChanged?.();
      render();
      return;
    }

    const equipBtn = e.target.closest('[data-equip-skill]');
    if (equipBtn) {
      const skillId = equipBtn.dataset.equipSkill;
      const slotIdx = Number(equipBtn.dataset.equipSlot);
      const res = engine.equipSkillToSlot(skillId, slotIdx);
      if (res.ok) {
        playTreeTone('invest');
        onChanged?.();
        render();
      }
      return;
    }

    const hotbarSel = e.target.closest('[data-select-node]');
    if (hotbarSel) {
      selectNodeInPlace(hotbarSel.dataset.selectNode);
      return;
    }

    const nodeBtn = e.target.closest('.st-node[data-node-id]');
    if (nodeBtn) {
      const nodeId = nodeBtn.dataset.nodeId;
      // Single click inspects without spending points (and without rebuilding DOM so dblclick fires cleanly);
      // Shift+Click quick-invests
      if (e.shiftKey) {
        selectedNodeId = nodeId;
        hoveredNodeId = null;
        const res = handleInvest(nodeId);
        if (!res.ok) selectNodeInPlace(nodeId);
      } else {
        selectNodeInPlace(nodeId);
      }
    }
  });

  // Double-click node to invest 1 rank directly
  containerEl.addEventListener('dblclick', (e) => {
    const nodeBtn = e.target.closest('.st-node[data-node-id]');
    if (!nodeBtn) return;
    const nodeId = nodeBtn.dataset.nodeId;
    selectedNodeId = nodeId;
    hoveredNodeId = null;
    const res = handleInvest(nodeId);
    if (!res.ok) render();
  });

  // Live hover preview in Inspector Rail without spending points or rebuilding DOM
  containerEl.addEventListener('mouseover', (e) => {
    const nodeBtn = e.target.closest('.st-node[data-node-id]');
    if (!nodeBtn) return;
    const nodeId = nodeBtn.dataset.nodeId;
    if (hoveredNodeId === nodeId) return;
    hoveredNodeId = nodeId;
    updateInspectorOnly();
  });

  containerEl.addEventListener('mouseout', (e) => {
    const nodeBtn = e.target.closest('.st-node[data-node-id]');
    if (!nodeBtn) return;
    const related = e.relatedTarget;
    if (related && nodeBtn.contains(related)) return;
    const nextNodeBtn = related?.closest?.('.st-node[data-node-id]');
    if (nextNodeBtn) {
      hoveredNodeId = nextNodeBtn.dataset.nodeId;
    } else {
      hoveredNodeId = null;
    }
    updateInspectorOnly();
  });

  // Right-click node to refund 1 rank
  containerEl.addEventListener('contextmenu', (e) => {
    const nodeBtn = e.target.closest('.st-node[data-node-id]');
    if (!nodeBtn) return;
    e.preventDefault();
    const nodeId = nodeBtn.dataset.nodeId;
    selectedNodeId = nodeId;
    hoveredNodeId = null;
    const res = handleRefund(nodeId);
    if (!res.ok) render();
  });

  function open() {
    if (isOpen) return;
    isOpen = true;
    hoveredNodeId = null;
    engine.setModalOpen?.(true);
    containerEl.classList.remove('hidden');
    render();
  }

  function close() {
    if (!isOpen) return;
    isOpen = false;
    hoveredNodeId = null;
    engine.setModalOpen?.(false);
    containerEl.classList.add('hidden');
  }

  function toggle() {
    if (isOpen) close();
    else open();
  }

  function refresh() {
    if (isOpen) render();
  }

  return {
    open,
    close,
    toggle,
    refresh,
    isOpen: () => isOpen,
  };
}
