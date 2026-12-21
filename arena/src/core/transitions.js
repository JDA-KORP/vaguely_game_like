/**
 * Mirrored Edge Warp Orientation & Arrival Resolution
 * Pure deterministic logic — zero DOM/browser/Canvas globals.
 */

export const DEFAULT_PORTAL_COOLDOWN_SEC = 1.0;
export const DEFAULT_ARRIVAL_SAFE_BUFFER_RADIUS = 5.5;
export const DEFAULT_ARRIVAL_INSET_M = 4.5;

export const OPPOSITE_DIRECTION = Object.freeze({
  N: 'S',
  S: 'N',
  E: 'W',
  W: 'E',
  NE: 'SW',
  SW: 'NE',
  NW: 'SE',
  SE: 'NW',
});

const INV_SQRT2 = Math.SQRT1_2; // 0.70710678...

export const DIRECTION_VECTORS = Object.freeze({
  N: Object.freeze({ x: 0, y: -1 }),
  S: Object.freeze({ x: 0, y: 1 }),
  E: Object.freeze({ x: 1, y: 0 }),
  W: Object.freeze({ x: -1, y: 0 }),
  NE: Object.freeze({ x: INV_SQRT2, y: -INV_SQRT2 }),
  SW: Object.freeze({ x: -INV_SQRT2, y: INV_SQRT2 }),
  NW: Object.freeze({ x: -INV_SQRT2, y: -INV_SQRT2 }),
  SE: Object.freeze({ x: INV_SQRT2, y: INV_SQRT2 }),
});

function normalizeDirection(dir) {
  const norm = String(dir || 'N').trim().toUpperCase();
  return Object.prototype.hasOwnProperty.call(DIRECTION_VECTORS, norm) ? norm : 'N';
}

/**
 * Returns the opposite compass direction (N<->S, E<->W, NE<->SW, NW<->SE).
 * @param {string} dir
 * @returns {'N'|'S'|'E'|'W'|'NE'|'SW'|'NW'|'SE'}
 */
export function getOppositeDirection(dir) {
  const norm = String(dir || 'N').trim().toUpperCase();
  return OPPOSITE_DIRECTION[norm] || 'S';
}

/**
 * Returns the outward unit vector `{ x, y }` from zone center toward `dir`.
 * @param {string} dir
 * @returns {{ x: number, y: number }}
 */
export function getDirectionVector(dir) {
  const norm = String(dir || 'N').trim().toUpperCase();
  const vec = DIRECTION_VECTORS[norm];
  return vec ? { x: vec.x, y: vec.y } : { x: 0, y: 1 };
}

/**
 * Computes mirrored arrival coordinates, inward facing vector, portal cooldown,
 * and protected arrival safe buffer when transitioning through `exitDef` into `targetZone`.
 * @param {object} exitDef
 * @param {object} targetZone
 * @param {object} [options]
 * @returns {{
 *   x: number,
 *   y: number,
 *   arrivalEdge: 'N'|'S'|'E'|'W'|'NE'|'SW'|'NW'|'SE',
 *   facingX: number,
 *   facingY: number,
 *   portalCooldownSec: number,
 *   safeBuffer: { x: number, y: number, radius: number }
 * }}
 */
export function resolveMirroredArrival(exitDef, targetZone, options = {}) {
  const arrivalInsetM = Number.isFinite(options.arrivalInsetM)
    ? options.arrivalInsetM
    : DEFAULT_ARRIVAL_INSET_M;
  const safeBufferRadius = Number.isFinite(options.safeBufferRadius)
    ? options.safeBufferRadius
    : DEFAULT_ARRIVAL_SAFE_BUFFER_RADIUS;
  const portalCooldownSec = Number.isFinite(options.portalCooldownSec)
    ? options.portalCooldownSec
    : DEFAULT_PORTAL_COOLDOWN_SEC;

  const exitDir = normalizeDirection(exitDef?.direction || 'N');
  const arrivalEdge = getOppositeDirection(exitDir);
  const inwardVec = getDirectionVector(exitDir);
  const arrVec = getDirectionVector(arrivalEdge);

  const safeZone = targetZone?.safeZone || null;
  const sanctuaryRadius = Number(safeZone?.radius ?? 13.5);
  const ts = exitDef?.targetSpawn;
  const targetsHubSanctuary =
    ts &&
    Number.isFinite(ts.x) &&
    Number.isFinite(ts.y) &&
    Math.hypot(ts.x - Number(safeZone?.x ?? 0), ts.y - Number(safeZone?.y ?? 0)) <= sanctuaryRadius;

  if ((exitDef?.isWaystone || targetZone?.id === 'prontera_hub') && targetsHubSanctuary) {
    const x = Number((ts?.x ?? targetZone?.defaultSpawn?.x ?? 0).toFixed(2));
    const y = Number((ts?.y ?? targetZone?.defaultSpawn?.y ?? 3.4).toFixed(2));
    const radius = Math.max(safeBufferRadius, sanctuaryRadius);
    return {
      x,
      y,
      arrivalEdge,
      facingX: 0,
      facingY: -1,
      portalCooldownSec,
      safeBuffer: { x, y, radius },
    };
  }

  const halfW = Number(targetZone?.halfW ?? (targetZone?.arenaSize ? targetZone.arenaSize / 2 : 60));
  const halfH = Number(targetZone?.halfH ?? (targetZone?.arenaSize ? targetZone.arenaSize / 2 : 60));

  const camp = targetZone?.entryCamp || (safeZone?.type === 'forward_camp' ? safeZone : null);
  let atCamp = false;
  let x;
  let y;

  if (camp && Number.isFinite(camp.x) && Number.isFinite(camp.y)) {
    const campLen = Math.hypot(camp.x, camp.y);
    const dot = campLen > 0.001 ? (camp.x / campLen) * arrVec.x + (camp.y / campLen) * arrVec.y : 0;
    if (dot > 0.5) {
      atCamp = true;
      x = camp.x;
      y = camp.y;
    }
  }

  if (!atCamp) {
    const exitsList = targetZone?.edgeExits || targetZone?.exits || [];
    const matchingExit = exitsList.find(
      (ex) => String(ex?.direction || '').trim().toUpperCase() === arrivalEdge
    );
    if (matchingExit && Number.isFinite(matchingExit.x) && Number.isFinite(matchingExit.y)) {
      x = matchingExit.x + inwardVec.x * arrivalInsetM;
      y = matchingExit.y + inwardVec.y * arrivalInsetM;
    } else {
      x = arrVec.x * Math.max(0, halfW - arrivalInsetM);
      y = arrVec.y * Math.max(0, halfH - arrivalInsetM);
    }
  }

  const rx = Number(x.toFixed(2));
  const ry = Number(y.toFixed(2));
  const campRadius = Number(camp?.radius ?? safeZone?.radius ?? 0);
  const bufferRadius = atCamp ? Math.max(safeBufferRadius, campRadius) : safeBufferRadius;

  return {
    x: rx,
    y: ry,
    arrivalEdge,
    facingX: inwardVec.x,
    facingY: inwardVec.y,
    portalCooldownSec,
    safeBuffer: {
      x: rx,
      y: ry,
      radius: bufferRadius,
    },
  };
}
