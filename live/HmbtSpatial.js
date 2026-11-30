// HmbtSpatial.js — Spiracle v4.00 spatial hash for swarm update culling (Meaty/Puddle-class perf)
/** Zig owns the cell size and the full-AI radius; ask it, do not hardcode. */
function zigConst(name, dflt) {
    const poly = typeof window !== 'undefined' && window.SPIRACLE_POLYGLOT;
    if (poly && typeof poly[name] === 'function') {
        const v = poly[name]() | 0;
        if (v > 0) return v;
    }
    return dflt;
}

export class HmbtSpatial {
  constructor(cellSize) {
    // Zig exported swarm_cell_size / swarm_full_ai_dist and nothing ever asked.
    this.cellSize = cellSize || zigConst('swarmCellSize', 80);
    this.fullAiDist = zigConst('swarmFullAiDist', 120);
    this.cells = new Map();
    this.frame = 0;
  }

  _key(x, z) {
    const poly = typeof window !== 'undefined' && window.SPIRACLE_POLYGLOT;
    if (poly && typeof poly.swarmCell === 'function') {
      const cx = poly.swarmCell(x | 0, this.cellSize >>> 0);
      const cz = poly.swarmCell(z | 0, this.cellSize >>> 0);
      return cx + ',' + cz;
    }
    const cx = Math.floor(x / this.cellSize);
    const cz = Math.floor(z / this.cellSize);
    return cx + ',' + cz;
  }

  clear() {
    this.cells.clear();
  }

  insert(enemy) {
    if (!enemy || !enemy.isAlive || !enemy.mesh) return;
    const p = enemy.mesh.position;
    const k = this._key(p.x, p.z);
    let arr = this.cells.get(k);
    if (!arr) {
      arr = [];
      this.cells.set(k, arr);
    }
    arr.push(enemy);
  }

  rebuild(enemies) {
    this.clear();
    for (let i = 0; i < enemies.length; i++) this.insert(enemies[i]);
    this.frame++;
  }

  /** Enemies in cells near (x,z) within cellRadius */
  queryNear(x, z, cellRadius = 2) {
    const out = [];
    const cx = Math.floor(x / this.cellSize);
    const cz = Math.floor(z / this.cellSize);
    for (let dx = -cellRadius; dx <= cellRadius; dx++) {
      for (let dz = -cellRadius; dz <= cellRadius; dz++) {
        const arr = this.cells.get((cx + dx) + ',' + (cz + dz));
        if (arr) {
          for (let i = 0; i < arr.length; i++) out.push(arr[i]);
        }
      }
    }
    return out;
  }

  /** Should this enemy run full AI this frame? Far units tick every N frames. */
  shouldFullUpdate(enemy, playerPos, frame) {
    if (!enemy || !enemy.mesh) return false;
    const dx = (enemy.mesh.position.x - playerPos.x) | 0;
    const dz = (enemy.mesh.position.z - playerPos.z) | 0;
    const poly = (typeof window !== 'undefined' && window.SPIRACLE_POLYGLOT);
    if (poly && typeof poly.swarmShouldFull === 'function') {
      return poly.swarmShouldFull(dx, dz, enemy.isBoss ? 1 : 0, frame >>> 0) !== 0;
    }
    if (enemy.isBoss) return true;
    const d2 = dx * dx + dz * dz;
    if (d2 < 120 * 120) return true;
    if (d2 < 220 * 220) return (frame % 2) === 0;
    if (d2 < 350 * 350) return (frame % 3) === 0;
    return (frame % 5) === 0;
  }
}

if (typeof window !== 'undefined') {
  window.HMBT_SPATIAL = { VERSION: '5.00', HmbtSpatial };
}
