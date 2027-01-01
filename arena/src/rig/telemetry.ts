/**
 * Throttled Fallback & Missing-Asset Telemetry Tracker for the PixiJS Rig
 *
 * Off by default unless debug/telemetry flag is enabled (`?rigTelemetry=1`,
 * `?rigDebug=1`, or F8 Debug Overlay active). Emits a concise throttled console
 * summary whenever fallback or missing-asset paths are hit:
 *   - missingSlotTextures: missing `(buildId, animName, frameIndex, slot)` textures
 *   - legacyChestFallbacks: combined legacy chest sprites mounted chest-only
 *   - missingSocketEntries: missing `(buildId, animName, frameIndex)` manifest lookups
 */

export interface RigTelemetryReport {
  enabled: boolean;
  missingSlotTextures: Record<string, number>;
  legacyChestFallbacks: Record<string, number>;
  missingSocketEntries: Record<string, number>;
  totalFallbackHits: number;
}

export class RigTelemetryTracker {
  private _enabled: boolean;
  private readonly throttleMs: number;
  private lastLogAtMs = 0;
  private lastPrintedSig = '';

  private readonly missingSlotTextureHits = new Map<string, number>();
  private readonly legacyChestHits = new Map<string, number>();
  private readonly missingSocketHits = new Map<string, number>();

  constructor(options: { enabled?: boolean; throttleMs?: number } = {}) {
    this._enabled = Boolean(options.enabled);
    this.throttleMs = Math.max(500, options.throttleMs ?? 4000);
  }

  public get enabled(): boolean {
    return this._enabled;
  }

  public setEnabled(val: boolean): void {
    const next = Boolean(val);
    if (next && !this._enabled) {
      this.lastPrintedSig = '';
    }
    this._enabled = next;
  }

  public recordMissingSlotTexture(
    buildId: string,
    animName: string,
    frameIndex: number,
    slot: string,
  ): string {
    const key = `(${buildId}, ${animName}, ${frameIndex}, ${slot})`;
    this.increment(this.missingSlotTextureHits, key);
    this.maybeFlush();
    return key;
  }

  public recordLegacyChestFallback(chestKey: string): void {
    this.increment(this.legacyChestHits, chestKey);
    this.maybeFlush();
  }

  public recordMissingSocketEntry(
    buildId: string,
    animName: string,
    frameIndex: number,
    reason: 'missing_build' | 'missing_anim' | 'missing_frame',
  ): void {
    const key = `${buildId}/${animName}#${frameIndex} (${reason})`;
    this.increment(this.missingSocketHits, key);
    this.maybeFlush();
  }

  public getReport(): RigTelemetryReport {
    const missingSlotTextures = Object.fromEntries(this.missingSlotTextureHits.entries());
    const legacyChestFallbacks = Object.fromEntries(this.legacyChestHits.entries());
    const missingSocketEntries = Object.fromEntries(this.missingSocketHits.entries());
    let totalFallbackHits = 0;
    for (const c of this.missingSlotTextureHits.values()) totalFallbackHits += c;
    for (const c of this.legacyChestHits.values()) totalFallbackHits += c;
    for (const c of this.missingSocketHits.values()) totalFallbackHits += c;

    return {
      enabled: this._enabled,
      missingSlotTextures,
      legacyChestFallbacks,
      missingSocketEntries,
      totalFallbackHits,
    };
  }

  public reset(): void {
    this.missingSlotTextureHits.clear();
    this.legacyChestHits.clear();
    this.missingSocketHits.clear();
    this.lastPrintedSig = '';
  }

  public flush(force: boolean = false): void {
    if (!this._enabled && !force) return;
    const report = this.getReport();
    if (report.totalFallbackHits === 0) return;

    const missingTexKeys = Object.keys(report.missingSlotTextures);
    const legacyKeys = Object.keys(report.legacyChestFallbacks);
    const missingSockKeys = Object.keys(report.missingSocketEntries);

    const sig = `${missingTexKeys.join(',')}|${legacyKeys.join(',')}|${missingSockKeys.join(',')}`;
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (!force && sig === this.lastPrintedSig && now - this.lastLogAtMs < this.throttleMs) {
      return;
    }

    this.lastPrintedSig = sig;
    this.lastLogAtMs = now;

    const parts: string[] = [];
    if (missingTexKeys.length > 0) {
      parts.push(`missingSlotTextures=[${missingTexKeys.join(', ')}]`);
    }
    if (legacyKeys.length > 0) {
      parts.push(`legacyChestOnly=[${legacyKeys.join(', ')}]`);
    }
    if (missingSockKeys.length > 0) {
      parts.push(`missingSockets=[${missingSockKeys.join(', ')}]`);
    }
    console.info(`[PixiRig Telemetry] ${parts.join(' | ')}`);
  }

  private increment(map: Map<string, number>, key: string): void {
    map.set(key, (map.get(key) ?? 0) + 1);
  }

  private maybeFlush(): void {
    if (!this._enabled) return;
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (now - this.lastLogAtMs >= this.throttleMs) {
      this.flush(false);
    }
  }
}
