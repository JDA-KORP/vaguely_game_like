/**
 * Lightweight reusable 2D spatial hash grid for O(N) broadphase proximity queries.
 * Reuses bucket arrays across frames to minimize GC allocation churn.
 */

export class SpatialGrid {
  constructor(cellSize = 3.0) {
    this.cellSize = cellSize;
    this.invCellSize = 1 / cellSize;
    this.buckets = new Map();
    this._activeBuckets = [];
    this.size = 0;
  }

  _key(cx, cy) {
    // Safe integer pack for world cell coords in [-32768, 32767]
    return ((cx + 32768) << 16) | ((cy + 32768) & 0xffff);
  }

  clear() {
    for (let i = 0; i < this._activeBuckets.length; i++) {
      this._activeBuckets[i].length = 0;
    }
    this._activeBuckets.length = 0;
    this.size = 0;
  }

  insert(entity) {
    if (!entity || !Number.isFinite(entity.x) || !Number.isFinite(entity.y)) return;
    const cx = Math.floor(entity.x * this.invCellSize);
    const cy = Math.floor(entity.y * this.invCellSize);
    const key = this._key(cx, cy);
    let bucket = this.buckets.get(key);
    if (!bucket) {
      bucket = [];
      this.buckets.set(key, bucket);
    }
    if (bucket.length === 0) {
      this._activeBuckets.push(bucket);
    }
    bucket.push(entity);
    this.size++;
  }

  queryRadius(x, y, radius, out = []) {
    out.length = 0;
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(radius) || radius < 0) {
      return out;
    }
    const rSq = radius * radius;
    const minCx = Math.floor((x - radius) * this.invCellSize);
    const maxCx = Math.floor((x + radius) * this.invCellSize);
    const minCy = Math.floor((y - radius) * this.invCellSize);
    const maxCy = Math.floor((y + radius) * this.invCellSize);

    for (let cx = minCx; cx <= maxCx; cx++) {
      for (let cy = minCy; cy <= maxCy; cy++) {
        const bucket = this.buckets.get(this._key(cx, cy));
        if (!bucket || bucket.length === 0) continue;
        for (let i = 0; i < bucket.length; i++) {
          const e = bucket[i];
          const dx = e.x - x;
          const dy = e.y - y;
          if (dx * dx + dy * dy <= rSq) {
            out.push(e);
          }
        }
      }
    }
    return out;
  }
}
