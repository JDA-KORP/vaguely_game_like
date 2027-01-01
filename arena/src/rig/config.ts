/**
 * PixiJS v8 Bone/Socket Rig Feature Flags & Rollback Configuration
 *
 * Resolution order (highest priority first):
 *   1. URL query parameter (`?pixiRig=0|1`, `?rigDebug=0|1`, `?rigTelemetry=0|1`)
 *   2. Persisted localStorage toggle (`sf16_pixi_rig_opt_in`)
 *   3. Build-time Vite env override (`VITE_PIXI_RIG_ENABLED`)
 *   4. Default (`PIXI_RIG_DEFAULT_ENABLED = false` until chopped hero crops pass F8 walk/strike/hit check)
 *
 * When disabled (or if any required cropped body texture is missing), rendering falls back
 * cleanly to the legacy PixiJS sprite stamp (`_updateHeroStamp`), NOT the Canvas 2D fallback.
 */

export const PIXI_RIG_DEFAULT_ENABLED = false;
export const PIXI_RIG_STORAGE_KEY = 'sf16_pixi_rig_opt_in';

function parseBoolFlag(raw: string | null | undefined): boolean | null {
  if (raw === null || raw === undefined) return null;
  const v = String(raw).trim().toLowerCase();
  if (v === '1' || v === 'true' || v === 'on' || v === 'yes') return true;
  if (v === '0' || v === 'false' || v === 'off' || v === 'no') return false;
  return null;
}

function readQueryParam(name: string): string | null {
  if (typeof window === 'undefined' || !window.location?.search) return null;
  try {
    return new URLSearchParams(window.location.search).get(name);
  } catch {
    return null;
  }
}

function readStorageFlag(key: string): boolean | null {
  if (typeof window === 'undefined') return null;
  try {
    return parseBoolFlag(window.localStorage?.getItem(key));
  } catch {
    return null;
  }
}

function readEnvFlag(name: string): boolean | null {
  try {
    const env = (import.meta as unknown as { env?: Record<string, string | undefined> })?.env;
    return parseBoolFlag(env?.[name]);
  } catch {
    return null;
  }
}

/**
 * Resolves whether the PixiJS bone/socket rig is enabled on startup.
 */
export function resolvePixiRigEnabled(): boolean {
  const fromQuery = parseBoolFlag(readQueryParam('pixiRig'));
  if (fromQuery !== null) return fromQuery;

  const fromStorage = readStorageFlag(PIXI_RIG_STORAGE_KEY);
  if (fromStorage !== null) return fromStorage;

  const fromEnv = readEnvFlag('VITE_PIXI_RIG_ENABLED');
  if (fromEnv !== null) return fromEnv;

  return PIXI_RIG_DEFAULT_ENABLED;
}

/**
 * Persists a one-toggle runtime rollback/re-enable choice in localStorage.
 */
export function persistPixiRigEnabled(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage?.setItem(PIXI_RIG_STORAGE_KEY, enabled ? '1' : '0');
  } catch {
    // Ignore restricted storage contexts (e.g., private iframes).
  }
}

/**
 * Resolves initial Rig Debug Overlay state (`?rigDebug=1` enables on load; default false).
 */
export function resolveRigDebugEnabled(): boolean {
  return parseBoolFlag(readQueryParam('rigDebug')) ?? false;
}

/**
 * Resolves whether throttled rig fallback/regression telemetry logging is active.
 * Off by default unless `?rigTelemetry=1` or `?rigDebug=1` (or Debug Overlay toggled on).
 */
export function resolveRigTelemetryEnabled(): boolean {
  const explicit = parseBoolFlag(readQueryParam('rigTelemetry'));
  if (explicit !== null) return explicit;
  return resolveRigDebugEnabled();
}

/** Initial feature flag snapshot evaluated at module load. */
export const PIXI_RIG_ENABLED: boolean = resolvePixiRigEnabled();
