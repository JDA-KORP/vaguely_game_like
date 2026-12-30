/**
 * Procedural Enemy Instantiation, Pack Spawning, Bosses & Aura Application
 * Zero DOM/browser globals.
 */

import { createRng } from './prng.js';
import { SpatialGrid } from './spatialGrid.js';

const _auraGrid = new SpatialGrid(3.5);
const _auraNeighbors = [];
import {
  MAX_LINEAGE_STAGES,
  LINEAGE_DB,
  getLineageDef,
  getStageDef,
} from '../data/enemyLineages.js';
import { getRingDistance } from '../data/worldArc.js';
import {
  computeScaledStats,
  rollCrossMapModifiers,
  rollGuaranteedModifiers,
  resolveTargetStage,
} from './scaling.js';

let instanceSeq = 0;

function nextId(prefix) {
  instanceSeq += 1;
  return `${prefix}-${instanceSeq}`;
}

function distSq(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

/**
 * Instantiates a single enemy from a lineage definition with cross-ring scaling and modifiers.
 * @param {{
 *   lineageKey: string,
 *   currentRingIndex?: number,
 *   currentMapIndex?: number,
 *   playerLevel?: number,
 *   zonePowerBudget?: number,
 *   forceCorrupted?: boolean,
 *   forceStage?: number|null,
 *   pos?: { x: number, y: number },
 *   rng?: ReturnType<typeof createRng>
 * }} params
 * @returns {object}
 */
export function instantiateEnemyFromLineage({
  lineageKey,
  currentRingIndex,
  currentMapIndex,
  playerLevel = 1,
  zonePowerBudget = 1.0,
  forceCorrupted = false,
  forceStage = null,
  guaranteedModCount = 0,
  isElite = false,
  eliteRank = null,
  isDenSpecial = false,
  pos = { x: 0, y: 0 },
  rng = null,
} = {}) {
  const currentRing = currentRingIndex ?? currentMapIndex ?? 1;
  const r = rng || createRng(`${lineageKey}:${currentRing}:${instanceSeq + 1}`);
  const lineage = getLineageDef(lineageKey) || LINEAGE_DB.slime;
  const originRing = lineage.originRingIndex ?? lineage.originMapIndex ?? 1;

  const { modifiers, isExtremeOutlier, ringDistance } = rollCrossMapModifiers({
    originRingIndex: originRing,
    currentRingIndex: currentRing,
    rng: r,
  });

  if (guaranteedModCount > modifiers.length) {
    const needed = guaranteedModCount - modifiers.length;
    const extra = rollGuaranteedModifiers({
      count: needed + modifiers.length,
      allowAura: true,
      rng: r,
    });
    const usedKeys = new Set(modifiers.map((m) => m.key));
    for (let i = 0; i < extra.length && modifiers.length < guaranteedModCount; i++) {
      if (!usedKeys.has(extra[i].key)) {
        usedKeys.add(extra[i].key);
        modifiers.push(extra[i]);
      }
    }
  }
  const modifierStackCount = modifiers.length;
  const hardCap = Math.min(lineage.stages.length - 1, MAX_LINEAGE_STAGES - 1);

  let computedStage =
    forceStage != null
      ? Math.max(0, Math.min(hardCap, Math.floor(forceStage)))
      : resolveTargetStage({
          lineage,
          originRingIndex: originRing,
          currentRingIndex: currentRing,
          isCorrupted: forceCorrupted,
          isExtremeOutlier,
        });

  if (forceStage == null && (isElite || guaranteedModCount > 0)) {
    computedStage = Math.min(hardCap, computedStage + 1);
  }

  const resolvedElite = Boolean(isElite || guaranteedModCount > 0 || isExtremeOutlier);
  const resolvedEliteRank = resolvedElite
    ? eliteRank || (modifierStackCount >= 2 || isExtremeOutlier ? 'apex' : 'champion')
    : null;

  const stageDef = getStageDef(lineage.key, computedStage);
  const scaled = computeScaledStats({
    baseStats: lineage.baseStats,
    originRingIndex: originRing,
    currentRingIndex: currentRing,
    stageIndex: stageDef.stageIndex,
    stageDef,
    modifiers,
    playerLevel,
    zonePowerBudget,
  });

  if (resolvedEliteRank === 'apex') {
    scaled.maxHp = Math.round(scaled.maxHp * 1.75);
    scaled.atk = Math.round(scaled.atk * 1.32);
    scaled.scale = Number((scaled.scale + 0.18).toFixed(2));
    scaled.xpValue = Math.round(scaled.xpValue * 2.4);
  } else if (resolvedEliteRank === 'champion') {
    scaled.maxHp = Math.round(scaled.maxHp * 1.35);
    scaled.atk = Math.round(scaled.atk * 1.18);
    scaled.scale = Number((scaled.scale + 0.10).toFixed(2));
    scaled.xpValue = Math.round(scaled.xpValue * 1.6);
  }

  const modifierLabels = modifiers.map((m) => m.label);
  const modPrefix = modifierLabels.length > 0 ? `[${modifierLabels.join(' ')}] ` : '';
  const elitePrefix = resolvedEliteRank === 'apex' ? '★ ' : resolvedEliteRank === 'champion' ? '◆ ' : '';
  const isCorrupted = Boolean(forceCorrupted || stageDef.isCorrupted || isExtremeOutlier || resolvedElite);

  const auras = [];
  for (let i = 0; i < modifiers.length; i++) {
    if (modifiers[i].isAura) {
      auras.push({
        type: modifiers[i].auraType,
        radius: modifiers[i].auraRadius,
        ...modifiers[i].auraBonus,
      });
    }
  }

  return {
    id: nextId(lineage.key),
    name: `${elitePrefix}${modPrefix}${stageDef.name}`,
    baseName: stageDef.name,
    role: lineage.role,
    lineageKey: lineage.key,
    originRingIndex: originRing,
    currentRingIndex: currentRing,
    ringDistance,
    originMapIndex: originRing,
    currentMapIndex: currentRing,
    mapDistance: ringDistance,
    stageIndex: stageDef.stageIndex,
    maxStages: Math.min(lineage.stages.length, MAX_LINEAGE_STAGES),
    spriteKey: stageDef.spriteKey,
    variant: stageDef.variant,
    tags: stageDef.tags,
    isCorrupted,
    isExtremeOutlier,
    isElite: resolvedElite,
    eliteRank: resolvedEliteRank,
    isDenSpecial: Boolean(isDenSpecial || resolvedElite),
    instantAggro: Boolean(stageDef.instantAggro || isExtremeOutlier || resolvedElite),
    isBoss: lineage.role === 'boss',
    modifiers: modifiers.map((m) => m.key),
    modifierDefs: modifiers,
    modifierLabels,
    modifierStackCount,
    x: Number(pos?.x ?? 0),
    y: Number(pos?.y ?? 0),
    vx: 0,
    vy: 0,
    flip: false,
    hp: scaled.maxHp,
    maxHp: scaled.maxHp,
    baseMaxHp: scaled.maxHp,
    atk: scaled.atk,
    baseAtk: scaled.atk,
    def: scaled.def,
    speed: scaled.speed,
    crit: scaled.crit,
    scale: scaled.scale,
    xpValue: scaled.xpValue,
    behavior: lineage.behavior,
    procs: [],
    auras,
    auraBuffs: {
      atkMult: 1,
      maxHpMult: 1,
      regenPct: 0,
    },
    attackCd: r.range(0.35, 0.85),
    hitFlash: 0,
    lungeTimer: 0,
    lungeX: 0,
    lungeY: 0,
    walkPhase: r.range(0, Math.PI * 2),
    auraTick: 0,
    burnTimer: 0,
    poisonTimer: 0,
    chillTimer: 0,
    slowTimer: 0,
    bleedTimer: 0,
    rootTimer: 0,
    stunTimer: 0,
    disorientTimer: 0,
    shredTimer: 0,
    defDownTimer: 0,
    weakenTimer: 0,
    dotTick: 0,
  };
}

/**
 * Instantiates a pack of enemies around a spawner/den using the zone's pools and corruption quotas.
 * @param {{
 *   zoneArc: object,
 *   spawner: { x: number, y: number, radius?: number, count?: number, lineagePool?: string[] },
 *   playerLevel?: number,
 *   rng?: ReturnType<typeof createRng>
 * }} params
 * @returns {object[]}
 */
export const PACK_LEADER_AURA_POOL = Object.freeze([
  Object.freeze({ type: 'atk', label: 'Warlord', radius: 4.8, atkMult: 1.25, color: '#fb7185', rgb: '251, 113, 133' }),
  Object.freeze({ type: 'hp', label: 'Bulwark', radius: 4.8, maxHpMult: 1.20, hpRegenPct: 0.025, color: '#34d399', rgb: '52, 211, 153' }),
  Object.freeze({ type: 'haste', label: 'Frenzy', radius: 5.0, speedMult: 1.28, color: '#38bdf8', rgb: '56, 189, 248' }),
  Object.freeze({ type: 'ironhide', label: 'Ironhide', radius: 4.8, defMult: 1.45, color: '#fbbf24', rgb: '251, 191, 36' }),
  Object.freeze({ type: 'empower', label: 'Blightcaller', radius: 4.8, empowerStatus: true, color: '#c084fc', rgb: '192, 132, 252' }),
]);

export const SPECIAL_PACK_COMPOSITIONS = Object.freeze([
  Object.freeze({ id: 'frost_vanguard', label: 'Frostbound', auras: Object.freeze(['haste', 'ironhide']), packTag: 'ice frost', color: '#38bdf8', rgb: '56, 189, 248' }),
  Object.freeze({ id: 'blight_coven', label: 'Blightcoven', auras: Object.freeze(['empower', 'hp']), packTag: 'blight poison', color: '#4ade80', rgb: '74, 222, 128' }),
  Object.freeze({ id: 'abyssal_warband', label: 'Abyssal', auras: Object.freeze(['atk', 'haste']), packTag: 'corrupt2 ember', color: '#fb923c', rgb: '251, 146, 60' }),
]);

export function instantiateEnemyPack({
  zoneArc,
  spawner,
  playerLevel = 1,
  rng = null,
  safeZone = null,
} = {}) {
  const r = rng || createRng(`${zoneArc?.id || 'zone'}:${spawner?.id || 'sp'}:${instanceSeq + 1}`);
  const count = Math.max(1, Math.round(Number(spawner?.count ?? 3)));
  const radius = Math.max(0.4, Number(spawner?.radius ?? 1.8));
  const currentRingIndex = zoneArc?.ringIndex ?? zoneArc?.mapIndex ?? 1;
  const zonePowerBudget = zoneArc?.powerBudget ?? 1.0;
  const sz = safeZone || zoneArc?.safeZone || null;
  const halfW = zoneArc?.halfW ?? 18;
  const halfH = zoneArc?.halfH ?? 18;
  const maxBoundX = Math.max(1, halfW - 1);
  const maxBoundY = Math.max(1, halfH - 1);

  const basePool =
    Array.isArray(spawner?.lineagePool) && spawner.lineagePool.length > 0
      ? spawner.lineagePool
      : zoneArc?.archetypePool || ['slime'];
  const corruptedPool =
    Array.isArray(zoneArc?.corruptedPool) && zoneArc.corruptedPool.length > 0
      ? zoneArc.corruptedPool
      : basePool;
  const edgePool =
    Array.isArray(zoneArc?.edgeOverlapPool) && zoneArc.edgeOverlapPool.length > 0
      ? zoneArc.edgeOverlapPool
      : [];

  const isDenPack = Boolean(spawner?.isDenPack || spawner?.isDen || zoneArc?.isDenInstance);
  const specialCount = isDenPack
    ? Math.min(count, Math.max(1, Number(spawner?.guaranteeSpecialCount ?? (spawner?.isApexPack ? 2 : 1))))
    : 0;

  const [cMin, cMax] = zoneArc?.corruptedVariantCount || [0, 1];
  const targetCorrupted = isDenPack
    ? Math.min(count, Math.max(specialCount, r.int(Math.max(1, cMin), Math.max(2, cMax))))
    : Math.min(count, r.int(cMin, cMax));
  const pack = [];

  for (let i = 0; i < count; i++) {
    const isSpecialSlot = isDenPack && i < specialCount;
    const isCorruptedSlot = isSpecialSlot || i < targetCorrupted || (isDenPack && r.chance(0.6));
    const useEdgeOverlap = !isCorruptedSlot && edgePool.length > 0 && r.chance(0.22);

    const lineageKey = isCorruptedSlot
      ? r.pick(corruptedPool)
      : useEdgeOverlap
        ? r.pick(edgePool)
        : r.pick(basePool);

    const ang = r.range(0, Math.PI * 2);
    const dist = r.range(0.25, radius);
    let px = (spawner?.x ?? 0) + Math.cos(ang) * dist;
    let py = (spawner?.y ?? 0) + Math.sin(ang) * dist;

    if (sz && Number.isFinite(sz.radius)) {
      const dx = px - sz.x;
      const dy = py - sz.y;
      const d = Math.hypot(dx, dy);
      if (d < sz.radius + 0.5) {
        const outAngle = d > 1e-6 ? Math.atan2(dy, dx) : ang;
        const pushR = sz.radius + 0.75;
        px = Math.max(-maxBoundX, Math.min(maxBoundX, sz.x + Math.cos(outAngle) * pushR));
        py = Math.max(-maxBoundY, Math.min(maxBoundY, sz.y + Math.sin(outAngle) * pushR));
        if (Math.hypot(px - sz.x, py - sz.y) < sz.radius + 0.5) {
          const toCenterAngle = Math.atan2(-sz.y, -sz.x);
          px = Math.max(-maxBoundX, Math.min(maxBoundX, sz.x + Math.cos(toCenterAngle) * pushR));
          py = Math.max(-maxBoundY, Math.min(maxBoundY, sz.y + Math.sin(toCenterAngle) * pushR));
        }
      }
    }

    const pos = {
      x: Number(px.toFixed(2)),
      y: Number(py.toFixed(2)),
    };

    const forceStage =
      currentRingIndex === 1 && isCorruptedSlot && (lineageKey === 'slime' || lineageKey === 'mint_gel')
        ? (r.chance(0.4) ? 2 : 1)
        : null;

    let guaranteedModCount = 0;
    let isElite = false;
    let eliteRank = null;
    if (isSpecialSlot) {
      isElite = true;
      if (spawner?.isApexPack && i === 0) {
        eliteRank = 'apex';
        guaranteedModCount = r.int(2, 3);
      } else {
        eliteRank = 'champion';
        guaranteedModCount = r.chance(0.35) ? 2 : 1;
      }
    } else if (isDenPack && r.chance(0.25)) {
      isElite = true;
      eliteRank = 'champion';
      guaranteedModCount = 1;
    }

    const enemy = instantiateEnemyFromLineage({
      lineageKey: lineageKey || 'slime',
      currentRingIndex,
      playerLevel,
      zonePowerBudget,
      forceCorrupted: isCorruptedSlot,
      forceStage,
      guaranteedModCount,
      isElite,
      eliteRank,
      isDenSpecial: isDenPack,
      pos,
      rng: r,
    });
    pack.push(enemy);
  }

  const isSpecialComp = !isDenPack && currentRingIndex >= 3 && count >= 3 && r.chance(0.035);
  if (isSpecialComp && pack[0] && !pack[0].isBoss) {
    const comp = r.pick(SPECIAL_PACK_COMPOSITIONS);
    const leader = pack[0];
    leader.isPackLeader = true;
    leader.isSpecialPackLeader = true;
    leader.isElite = true;
    leader.eliteRank = 'apex';
    leader.specialPackId = comp.id;
    if (!Array.isArray(leader.auras)) leader.auras = [];
    const compAuras = comp.auras
      .map((t) => PACK_LEADER_AURA_POOL.find((a) => a.type === t))
      .filter(Boolean);
    for (const a of compAuras) {
      leader.auras.push({ ...a, radius: 5.6 });
    }
    const primaryAura = compAuras[0] || PACK_LEADER_AURA_POOL[0];
    leader.packAura = { ...primaryAura, radius: 5.6, color: comp.color, label: comp.label };
    if (typeof leader.name === 'string' && !leader.name.startsWith('★♛ ')) {
      leader.name = `★♛ [${comp.label}] ${leader.name}`;
    }
    const nextMaxHp = Math.max(10, Math.round((leader.maxHp || 45) * 1.75));
    leader.maxHp = nextMaxHp;
    leader.baseMaxHp = nextMaxHp;
    leader.hp = nextMaxHp;
    const nextAtk = Math.max(2, Math.round((leader.atk || 10) * 1.30));
    leader.atk = nextAtk;
    leader.baseAtk = nextAtk;
    leader.scale = Number(((leader.scale || 1.0) + 0.20).toFixed(2));
    leader.xpValue = Math.max(5, Math.round((leader.xpValue || 15) * 2.4));
    for (const member of pack) {
      if (!member) continue;
      member.tags = member.tags ? `${member.tags} ${comp.packTag}` : comp.packTag;
    }
  } else {
    const leaderChance = isDenPack
      ? 0.55
      : Math.min(0.08, 0.04 + Math.max(0, currentRingIndex - 1) * 0.008);
    if (count >= 2 && pack[0] && !pack[0].isBoss && r.chance(leaderChance)) {
      const leader = pack[0];
      const aura = r.pick(PACK_LEADER_AURA_POOL);
      leader.isPackLeader = true;
      leader.packAura = aura;
      if (!Array.isArray(leader.auras)) leader.auras = [];
      leader.auras.push({ ...aura });
      const prefix = `♛ [${aura.label}] `;
      if (typeof leader.name === 'string' && !leader.name.startsWith('♛ ')) {
        leader.name = `${prefix}${leader.name}`;
      }
      const nextMaxHp = Math.max(10, Math.round((leader.maxHp || 45) * 1.45));
      leader.maxHp = nextMaxHp;
      leader.baseMaxHp = nextMaxHp;
      leader.hp = nextMaxHp;
      const nextAtk = Math.max(2, Math.round((leader.atk || 10) * 1.20));
      leader.atk = nextAtk;
      leader.baseAtk = nextAtk;
      leader.scale = Number(((leader.scale || 1.0) + 0.14).toFixed(2));
      leader.xpValue = Math.max(5, Math.round((leader.xpValue || 15) * 1.8));
    }
  }

  return pack;
}

/**
 * Instantiates the zone boss at the designated bossAnchor.
 * @param {{
 *   zoneArc: object,
 *   bossAnchor: { x: number, y: number, bossArchetypeId?: string },
 *   playerLevel?: number,
 *   rng?: ReturnType<typeof createRng>
 * }} params
 * @returns {object}
 */
export function instantiateBoss({
  zoneArc,
  bossAnchor,
  playerLevel = 1,
  rng = null,
} = {}) {
  if (!bossAnchor || zoneArc?.safeZone?.type === 'sanctuary') {
    return null;
  }
  const r = rng || createRng(`boss:${zoneArc?.id || 'zone'}:${instanceSeq + 1}`);
  const currentRingIndex = zoneArc?.ringIndex ?? zoneArc?.mapIndex ?? 1;
  const bossBudget = (zoneArc?.powerBudget ?? 1.0) * (1 + (zoneArc?.tierMultiplier ?? 1.0) * 0.25);
  const lineageKey = bossAnchor?.bossArchetypeId || zoneArc?.bossArchetypeId || 'boss_monarch';
  const stageGuess = Math.min(
    MAX_LINEAGE_STAGES - 1,
    currentRingIndex >= 6
      ? 2 + Math.floor((currentRingIndex - 6) / 3)
      : currentRingIndex >= 3
        ? 1
        : 0
  );

  const boss = instantiateEnemyFromLineage({
    lineageKey,
    currentRingIndex,
    playerLevel,
    zonePowerBudget: bossBudget,
    forceCorrupted: true,
    forceStage: stageGuess,
    pos: {
      x: Number(bossAnchor?.x ?? 0),
      y: Number(bossAnchor?.y ?? 0),
    },
    rng: r,
  });

  boss.isBoss = true;
  boss.role = 'boss';
  boss.instantAggro = true;
  boss.telegraphs = ['cleave', 'charge', 'slam', 'summon_pressure'];
  boss.telegraphCd = 2.5;
  boss.activeTelegraph = null;

  return boss;
}

/**
 * Applies surrounding aura modifiers (+ATK Aura, +HP Aura) from alive enemies to nearby allies.
 * @param {object[]} enemies
 * @param {number} [dt=0]
 * @returns {Array<{ sourceId: string, targetId: string, auraType: string, amount?: number }>}
 */
export function applyEnemyAuras(enemies, dt = 0) {
  const events = [];
  if (!Array.isArray(enemies) || enemies.length === 0) return events;

  // Reset transient aura multipliers
  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    if (!e || e.hp <= 0) continue;
    if (!e.auraBuffs) {
      e.auraBuffs = { atkMult: 1, maxHpMult: 1, regenPct: 0, speedMult: 1, defMult: 1, empoweredBy: null };
    }
    e.auraBuffs.atkMult = 1;
    e.auraBuffs.maxHpMult = 1;
    e.auraBuffs.regenPct = 0;
    e.auraBuffs.speedMult = 1;
    e.auraBuffs.defMult = 1;
    e.auraBuffs.empoweredBy = null;
    if (typeof e.baseAtk === 'number') {
      e.atk = e.baseAtk;
    }
    if (typeof e.baseDef !== 'number') {
      e.baseDef = e.def || 0;
    }
    e.def = e.baseDef;
  }

  const useGrid = enemies.length >= 20;
  if (useGrid) {
    _auraGrid.clear();
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (e && e.hp > 0) _auraGrid.insert(e);
    }
  }

  for (let i = 0; i < enemies.length; i++) {
    const src = enemies[i];
    if (!src || src.hp <= 0 || !Array.isArray(src.auras) || src.auras.length === 0) {
      continue;
    }

    for (let a = 0; a < src.auras.length; a++) {
      const aura = src.auras[a];
      const radius = Number(aura.radius || 3.8);
      const rSq = radius * radius;
      const list = useGrid
        ? _auraGrid.queryRadius(src.x, src.y, radius, _auraNeighbors)
        : enemies;

      for (let j = 0; j < list.length; j++) {
        const tgt = list[j];
        if (!tgt || tgt.hp <= 0) continue;
        if (!useGrid && distSq(src.x, src.y, tgt.x, tgt.y) > rSq) continue;

        if (aura.type === 'atk' && aura.atkMult) {
          tgt.auraBuffs.atkMult = Math.max(tgt.auraBuffs.atkMult, aura.atkMult);
          const baseAtk = typeof tgt.baseAtk === 'number' ? tgt.baseAtk : tgt.atk;
          tgt.atk = Math.round(baseAtk * tgt.auraBuffs.atkMult);
          events.push({
            sourceId: src.id,
            targetId: tgt.id,
            auraType: 'atk',
            amount: tgt.atk - baseAtk,
          });
        } else if (aura.type === 'hp') {
          if (aura.maxHpMult) {
            tgt.auraBuffs.maxHpMult = Math.max(tgt.auraBuffs.maxHpMult, aura.maxHpMult);
          }
          if (aura.hpRegenPct && dt > 0 && tgt.hp < tgt.maxHp) {
            const heal = Math.max(0.1, tgt.maxHp * aura.hpRegenPct * dt);
            const prevHp = tgt.hp;
            tgt.hp = Math.min(tgt.maxHp, tgt.hp + heal);
            const healed = Number((tgt.hp - prevHp).toFixed(2));
            if (healed > 0) {
              events.push({
                sourceId: src.id,
                targetId: tgt.id,
                auraType: 'hp',
                amount: healed,
              });
            }
          } else {
            events.push({
              sourceId: src.id,
              targetId: tgt.id,
              auraType: 'hp',
            });
          }
        } else if (aura.type === 'haste' && aura.speedMult) {
          tgt.auraBuffs.speedMult = Math.max(tgt.auraBuffs.speedMult, aura.speedMult);
          events.push({
            sourceId: src.id,
            targetId: tgt.id,
            auraType: 'haste',
          });
        } else if (aura.type === 'ironhide' && aura.defMult) {
          tgt.auraBuffs.defMult = Math.max(tgt.auraBuffs.defMult, aura.defMult);
          tgt.def = Math.round(tgt.baseDef * tgt.auraBuffs.defMult);
          events.push({
            sourceId: src.id,
            targetId: tgt.id,
            auraType: 'ironhide',
          });
        } else if (aura.type === 'empower') {
          tgt.auraBuffs.empoweredBy = src;
          events.push({
            sourceId: src.id,
            targetId: tgt.id,
            auraType: 'empower',
          });
        }
      }
    }
  }

  return events;
}
