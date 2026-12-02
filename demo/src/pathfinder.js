import { carveWallSegments, projectPointToSegment } from './floorplan.js';

const CELL_SIZE = 0.4;

/**
 * Fast Grid-Based A* Navigation & Obstacle Map for Any Custom 2D/3D Floorplan
 */
export class NavigationGrid {
  constructor(blueprint) {
    this.blueprint = blueprint;
    this.cellSize = CELL_SIZE;
    this.width = blueprint.width || 24;
    this.depth = blueprint.depth || 16;
    this.cols = Math.max(8, Math.ceil(this.width / this.cellSize));
    this.rows = Math.max(8, Math.ceil(this.depth / this.cellSize));
    this.halfW = this.width / 2;
    this.halfD = this.depth / 2;
    this.blocked = new Uint8Array(this.cols * this.rows);
    this.carvedWalls = [];
    this.rebuild(blueprint);
  }

  rebuild(blueprint) {
    this.blueprint = blueprint;
    this.width = blueprint.width || 24;
    this.depth = blueprint.depth || 16;
    this.cols = Math.max(8, Math.ceil(this.width / this.cellSize));
    this.rows = Math.max(8, Math.ceil(this.depth / this.cellSize));
    this.halfW = this.width / 2;
    this.halfD = this.depth / 2;
    this.blocked = new Uint8Array(this.cols * this.rows);

    this.carvedWalls = carveWallSegments(blueprint.walls || [], blueprint.doors || []);

    const wallMargin = 0.24;
    const furnitureMargin = 0.22;

    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        const wx = -this.halfW + (c + 0.5) * this.cellSize;
        const wz = -this.halfD + (r + 0.5) * this.cellSize;
        const idx = r * this.cols + c;

        // Outer boundary border
        if (
          wx < -this.halfW + 0.3 ||
          wx > this.halfW - 0.3 ||
          wz < -this.halfD + 0.3 ||
          wz > this.halfD - 0.3
        ) {
          this.blocked[idx] = 1;
          continue;
        }

        // Carved walls
        let hit = false;
        for (const w of this.carvedWalls) {
          const p = projectPointToSegment(wx, wz, w.x1, w.z1, w.x2, w.z2);
          if (p.dist < wallMargin) {
            hit = true;
            break;
          }
        }
        if (hit) {
          this.blocked[idx] = 1;
          continue;
        }

        // Furniture (rotated bounding box check)
        for (const f of blueprint.furniture || []) {
          const cos = Math.cos(-(f.rotation || 0));
          const sin = Math.sin(-(f.rotation || 0));
          const dx = wx - f.x;
          const dz = wz - f.z;
          const lx = dx * cos - dz * sin;
          const lz = dx * sin + dz * cos;
          if (
            Math.abs(lx) <= (f.w || 1) / 2 + furnitureMargin &&
            Math.abs(lz) <= (f.d || 1) / 2 + furnitureMargin
          ) {
            hit = true;
            break;
          }
        }
        if (hit) {
          this.blocked[idx] = 1;
        }
      }
    }
  }

  worldToCell(x, z) {
    const c = Math.max(0, Math.min(this.cols - 1, Math.floor((x + this.halfW) / this.cellSize)));
    const r = Math.max(0, Math.min(this.rows - 1, Math.floor((z + this.halfD) / this.cellSize)));
    return { c, r };
  }

  cellToWorld(c, r) {
    return {
      x: -this.halfW + (c + 0.5) * this.cellSize,
      z: -this.halfD + (r + 0.5) * this.cellSize,
    };
  }

  isBlocked(c, r) {
    if (c < 0 || c >= this.cols || r < 0 || r >= this.rows) return true;
    return this.blocked[r * this.cols + c] === 1;
  }

  findNearestPassable(x, z) {
    const start = this.worldToCell(x, z);
    if (!this.isBlocked(start.c, start.r)) return start;

    for (let rad = 1; rad <= 12; rad++) {
      for (let dr = -rad; dr <= rad; dr++) {
        for (let dc = -rad; dc <= rad; dc++) {
          if (Math.abs(dr) !== rad && Math.abs(dc) !== rad) continue;
          const nc = start.c + dc;
          const nr = start.r + dr;
          if (!this.isBlocked(nc, nr)) return { c: nc, r: nr };
        }
      }
    }
    return start;
  }

  hasLineOfSight(x1, z1, x2, z2) {
    const dist = Math.hypot(x2 - x1, z2 - z1);
    const steps = Math.max(2, Math.ceil(dist / (this.cellSize * 0.5)));
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const px = x1 + (x2 - x1) * t;
      const pz = z1 + (z2 - z1) * t;
      const cell = this.worldToCell(px, pz);
      if (this.isBlocked(cell.c, cell.r)) return false;
    }
    return true;
  }

  /**
   * Compute A* smoothed path from (sx, sz) to (gx, gz)
   */
  findPath(sx, sz, gx, gz) {
    const s = this.findNearestPassable(sx, sz);
    const g = this.findNearestPassable(gx, gz);
    const total = this.cols * this.rows;
    const startIdx = s.r * this.cols + s.c;
    const goalIdx = g.r * this.cols + g.c;

    if (startIdx === goalIdx) {
      return [this.cellToWorld(g.c, g.r)];
    }

    const gScore = new Float32Array(total).fill(Infinity);
    const fScore = new Float32Array(total).fill(Infinity);
    const cameFrom = new Int32Array(total).fill(-1);
    const closed = new Uint8Array(total);
    const open = [startIdx];

    gScore[startIdx] = 0;
    fScore[startIdx] = Math.hypot(g.c - s.c, g.r - s.r);

    const dirs = [
      [1, 0, 1],
      [-1, 0, 1],
      [0, 1, 1],
      [0, -1, 1],
      [1, 1, 1.414],
      [-1, 1, 1.414],
      [1, -1, 1.414],
      [-1, -1, 1.414],
    ];

    let iterations = 0;
    while (open.length > 0 && iterations < 5000) {
      iterations++;
      let bestPos = 0;
      for (let i = 1; i < open.length; i++) {
        if (fScore[open[i]] < fScore[open[bestPos]]) bestPos = i;
      }
      const curr = open.splice(bestPos, 1)[0];
      if (curr === goalIdx) {
        const raw = [];
        let p = curr;
        while (p !== -1) {
          const pc = p % this.cols;
          const pr = Math.floor(p / this.cols);
          raw.push(this.cellToWorld(pc, pr));
          p = cameFrom[p];
        }
        raw.reverse();
        return this._smoothPath(raw);
      }
      closed[curr] = 1;

      const cc = curr % this.cols;
      const cr = Math.floor(curr / this.cols);

      for (const [dc, dr, cost] of dirs) {
        const nc = cc + dc;
        const nr = cr + dr;
        if (this.isBlocked(nc, nr)) continue;
        // Prevent corner clipping on diagonals
        if (dc !== 0 && dr !== 0 && (this.isBlocked(cc + dc, cr) || this.isBlocked(cc, cr + dr))) {
          continue;
        }
        const nIdx = nr * this.cols + nc;
        if (closed[nIdx]) continue;

        const tentativeG = gScore[curr] + cost;
        if (tentativeG < gScore[nIdx]) {
          cameFrom[nIdx] = curr;
          gScore[nIdx] = tentativeG;
          fScore[nIdx] = tentativeG + Math.hypot(g.c - nc, g.r - nr);
          if (!open.includes(nIdx)) open.push(nIdx);
        }
      }
    }

    // Fallback straight point
    return [this.cellToWorld(g.c, g.r)];
  }

  _smoothPath(points) {
    if (points.length <= 2) return points;
    const out = [points[0]];
    let anchor = 0;
    while (anchor < points.length - 1) {
      let furthest = anchor + 1;
      for (let probe = points.length - 1; probe > anchor + 1; probe--) {
        if (this.hasLineOfSight(points[anchor].x, points[anchor].z, points[probe].x, points[probe].z)) {
          furthest = probe;
          break;
        }
      }
      out.push(points[furthest]);
      anchor = furthest;
    }
    return out;
  }

  /**
   * Push resident gently out of solid carved walls so movement never penetrates walls
   */
  resolveWallCollision(x, z, radius = 0.25) {
    let rx = Math.max(-this.halfW + radius, Math.min(this.halfW - radius, x));
    let rz = Math.max(-this.halfD + radius, Math.min(this.halfD - radius, z));

    for (const w of this.carvedWalls) {
      const p = projectPointToSegment(rx, rz, w.x1, w.z1, w.x2, w.z2);
      if (p.dist < radius && p.dist > 1e-5) {
        const push = radius - p.dist;
        rx += ((rx - p.x) / p.dist) * push;
        rz += ((rz - p.z) / p.dist) * push;
      }
    }
    return { x: rx, z: rz };
  }

  /**
   * Pick a random passable coordinate on the current blueprint
   */
  randomPassablePoint() {
    for (let i = 0; i < 60; i++) {
      const c = 2 + Math.floor(Math.random() * Math.max(1, this.cols - 4));
      const r = 2 + Math.floor(Math.random() * Math.max(1, this.rows - 4));
      if (!this.isBlocked(c, r)) return this.cellToWorld(c, r);
    }
    return { x: 0, z: 0 };
  }

  /**
   * Synthesize dynamic pacing endpoints parallel to a restricted door (or longest open hallway)
   */
  findPacingEndpoints() {
    const doors = this.blueprint.doors || [];
    const targetDoor =
      doors.find((d) => d.state === 'RESTRICTED') || doors[0];

    if (targetDoor) {
      // Corridor position 2.2m inward from door
      const cx = targetDoor.x + (targetDoor.nx || 0) * 2.2;
      const cz = targetDoor.z + (targetDoor.nz || 0) * 2.2;
      // Tangent axis perpendicular to door normal
      const tx = -(targetDoor.nz || 0);
      const tz = targetDoor.nx || 1;
      const maxSpan = 4.2;

      const probe = (sign) => {
        let lastGood = { x: cx, z: cz };
        for (let step = 0.4; step <= maxSpan; step += 0.4) {
          const px = cx + tx * step * sign;
          const pz = cz + tz * step * sign;
          const cell = this.worldToCell(px, pz);
          if (this.isBlocked(cell.c, cell.r)) break;
          lastGood = { x: px, z: pz };
        }
        return lastGood;
      };

      const p1 = probe(-1);
      const p2 = probe(1);
      if (Math.hypot(p2.x - p1.x, p2.z - p1.z) >= 2.2) {
        return [p1, p2];
      }
    }

    // Fallback: horizontal sweep across center
    const center = this.findNearestPassable(0, 0);
    const origin = this.cellToWorld(center.c, center.r);
    return [
      { x: Math.max(-this.halfW + 1.5, origin.x - 3.2), z: origin.z },
      { x: Math.min(this.halfW - 1.5, origin.x + 3.2), z: origin.z },
    ];
  }

  /**
   * Find safe destination room center (e.g. Lounge or furthest safe room from spawn)
   */
  findSafeDestination(fromX, fromZ) {
    const safeRooms = (this.blueprint.rooms || []).filter((r) => r.type === 'SAFE');
    if (safeRooms.length > 0) {
      // Pick the safe room furthest from current position (or named Lounge/Living)
      const lounge = safeRooms.find((r) => /lounge|living|parlor/i.test(r.name));
      const chosen =
        lounge ||
        safeRooms.reduce((best, cur) => {
          const bx = (best.xMin + best.xMax) / 2;
          const bz = (best.zMin + best.zMax) / 2;
          const cx = (cur.xMin + cur.xMax) / 2;
          const cz = (cur.zMin + cur.zMax) / 2;
          return Math.hypot(cx - fromX, cz - fromZ) > Math.hypot(bx - fromX, bz - fromZ)
            ? cur
            : best;
        });
      const cx = (chosen.xMin + chosen.xMax) / 2;
      const cz = (chosen.zMin + chosen.zMax) / 2;
      const pass = this.findNearestPassable(cx, cz);
      return this.cellToWorld(pass.c, pass.r);
    }
    const pass = this.findNearestPassable(0, 0);
    return this.cellToWorld(pass.c, pass.r);
  }
}
