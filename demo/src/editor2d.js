import {
  FURNITURE_CATALOG,
  DOOR_STATES,
  carveWallSegments,
  projectPointToSegment,
  uid,
} from './floorplan.js';

const ROOM_COLORS = {
  SAFE: { fill: 'rgba(16, 185, 129, 0.16)', stroke: 'rgba(16, 185, 129, 0.68)' },
  CAUTION: { fill: 'rgba(245, 158, 11, 0.18)', stroke: 'rgba(245, 158, 11, 0.72)' },
  RESTRICTED: { fill: 'rgba(244, 63, 94, 0.22)', stroke: 'rgba(244, 63, 94, 0.85)' },
};

const DOOR_HEX = {
  RESTRICTED: '#F43F5E',
  MONITORED: '#F59E0B',
  PERMITTED: '#10B981',
};

export class Editor2D {
  constructor(canvas, sim, callbacks = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.sim = sim;
    this.callbacks = callbacks;

    this.active = false;
    this.tool = 'select'; // 'select' | 'pan' | 'room' | 'wall' | 'door' | 'furniture' | 'anchor' | 'spawn' | 'erase'
    this.roomType = 'SAFE';
    this.roomLabel = 'New Room';
    this.furnitureType = 'bed';
    this.snapStep = 0.5;

    // Camera viewport transform (pixels per meter, pan in world meters)
    this.pxPerMeter = 32;
    this.panX = 0;
    this.panZ = 0;

    // Image trace state
    this.traceImg = null;
    this.traceOpacity = 0.38;
    this.traceScale = 1.0;

    // Interaction state
    this.selected = null; // { kind: 'room'|'wall'|'door'|'furniture'|'anchor'|'spawn', id }
    this.dragState = null;
    this.hoverWorld = null;
    this.preview = null;

    this._bindEvents();
  }

  get blueprint() {
    return this.sim.blueprint;
  }

  setActive(flag) {
    this.active = flag;
    if (flag) {
      this.resize();
      this.fitView();
      this.render();
    }
  }

  setTool(tool) {
    this.tool = tool;
    this.dragState = null;
    this.preview = null;
    this.render();
  }

  setTraceImage(dataUrl) {
    if (!dataUrl) {
      this.traceImg = null;
      this.render();
      return;
    }
    const img = new Image();
    img.onload = () => {
      this.traceImg = img;
      this.render();
    };
    img.src = dataUrl;
  }

  fitView() {
    const w = this.canvas.width / (window.devicePixelRatio || 1);
    const h = this.canvas.height / (window.devicePixelRatio || 1);
    const bpW = (this.blueprint.width || 24) + 5;
    const bpD = (this.blueprint.depth || 16) + 5;
    this.pxPerMeter = Math.max(14, Math.min(54, Math.min((w - 60) / bpW, (h - 140) / bpD)));
    this.panX = 0;
    this.panZ = 0;
    this.render();
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = this.canvas.parentElement
      ? this.canvas.parentElement.getBoundingClientRect()
      : { width: window.innerWidth, height: window.innerHeight };
    this.canvas.width = Math.max(1, Math.floor(rect.width * dpr));
    this.canvas.height = Math.max(1, Math.floor(rect.height * dpr));
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  screenToWorld(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    const w = rect.width;
    const h = rect.height;
    return {
      x: (sx - w / 2) / this.pxPerMeter + this.panX,
      z: (sy - h / 2) / this.pxPerMeter + this.panZ,
    };
  }

  worldToScreen(wx, wz) {
    const rect = this.canvas.getBoundingClientRect();
    const w = rect.width || window.innerWidth;
    const h = rect.height || window.innerHeight;
    return {
      x: (wx - this.panX) * this.pxPerMeter + w / 2,
      y: (wz - this.panZ) * this.pxPerMeter + h / 2,
    };
  }

  snap(val, step = this.snapStep) {
    return Math.round(val / step) * step;
  }

  snapToWallEndpoint(wx, wz) {
    const sx = this.snap(wx);
    const sz = this.snap(wz);
    let best = { x: sx, z: sz };
    let minD = 0.55;
    for (const w of this.blueprint.walls) {
      for (const pt of [
        { x: w.x1, z: w.z1 },
        { x: w.x2, z: w.z2 },
      ]) {
        const d = Math.hypot(wx - pt.x, wz - pt.z);
        if (d < minD) {
          minD = d;
          best = { x: pt.x, z: pt.z };
        }
      }
    }
    return best;
  }

  findWallSnapForDoor(wx, wz) {
    let best = null;
    let bestDist = 0.9;
    for (const w of this.blueprint.walls) {
      const p = projectPointToSegment(wx, wz, w.x1, w.z1, w.x2, w.z2);
      if (p.dist < bestDist) {
        bestDist = p.dist;
        // Normal pointing inward toward center (0, 0)
        let nx = -p.dz;
        let nz = p.dx;
        if (p.x * nx + p.z * nz > 0) {
          nx = -nx;
          nz = -nz;
        }
        const angle = Math.atan2(p.dz, p.dx);
        const orientation = Math.abs(p.dx) >= Math.abs(p.dz) ? 'horizontal' : 'vertical';
        best = { x: p.x, z: p.z, nx, nz, angle, orientation };
      }
    }
    return best;
  }

  hitTest(wx, wz) {
    // 1. Spawn
    if (this.blueprint.spawn && Math.hypot(wx - this.blueprint.spawn.x, wz - this.blueprint.spawn.z) < 0.7) {
      return { kind: 'spawn', id: 'spawn', item: this.blueprint.spawn };
    }
    // 2. Doors
    for (let i = this.blueprint.doors.length - 1; i >= 0; i--) {
      const d = this.blueprint.doors[i];
      if (Math.hypot(wx - d.x, wz - d.z) < 1.1) {
        return { kind: 'door', id: d.id, index: i, item: d };
      }
    }
    // 3. Anchors
    for (let i = this.blueprint.anchors.length - 1; i >= 0; i--) {
      const a = this.blueprint.anchors[i];
      if (Math.hypot(wx - a.x, wz - a.z) < 0.75) {
        return { kind: 'anchor', id: a.id, index: i, item: a };
      }
    }
    // 4. Furniture
    for (let i = this.blueprint.furniture.length - 1; i >= 0; i--) {
      const f = this.blueprint.furniture[i];
      const cos = Math.cos(-(f.rotation || 0));
      const sin = Math.sin(-(f.rotation || 0));
      const lx = (wx - f.x) * cos - (wz - f.z) * sin;
      const lz = (wx - f.x) * sin + (wz - f.z) * cos;
      if (Math.abs(lx) <= f.w / 2 + 0.25 && Math.abs(lz) <= f.d / 2 + 0.25) {
        return { kind: 'furniture', id: f.id, index: i, item: f };
      }
    }
    // 5. Walls
    for (let i = this.blueprint.walls.length - 1; i >= 0; i--) {
      const w = this.blueprint.walls[i];
      const p = projectPointToSegment(wx, wz, w.x1, w.z1, w.x2, w.z2);
      if (p.dist < 0.45) {
        return { kind: 'wall', id: w.id, index: i, item: w };
      }
    }
    // 6. Rooms (prefer smallest area match)
    let matchedRoom = null;
    let minArea = Infinity;
    for (let i = 0; i < this.blueprint.rooms.length; i++) {
      const r = this.blueprint.rooms[i];
      if (wx >= r.xMin && wx <= r.xMax && wz >= r.zMin && wz <= r.zMax) {
        const area = (r.xMax - r.xMin) * (r.zMax - r.zMin);
        if (area < minArea) {
          minArea = area;
          matchedRoom = { kind: 'room', id: r.id, index: i, item: r };
        }
      }
    }
    return matchedRoom;
  }

  deleteSelected() {
    if (!this.selected) return false;
    const { kind, id } = this.selected;
    if (kind === 'room') {
      this.blueprint.rooms = this.blueprint.rooms.filter((r) => r.id !== id);
    } else if (kind === 'wall') {
      this.blueprint.walls = this.blueprint.walls.filter((w) => w.id !== id);
    } else if (kind === 'door') {
      this.blueprint.doors = this.blueprint.doors.filter((d) => d.id !== id);
    } else if (kind === 'furniture') {
      this.blueprint.furniture = this.blueprint.furniture.filter((f) => f.id !== id);
    } else if (kind === 'anchor') {
      this.blueprint.anchors = this.blueprint.anchors.filter((a) => a.id !== id);
    } else {
      return false;
    }
    this.selected = null;
    this._notifyChange();
    this.render();
    return true;
  }

  rotateSelected() {
    if (!this.selected) return false;
    if (this.selected.kind === 'furniture') {
      const f = this.blueprint.furniture.find((item) => item.id === this.selected.id);
      if (f) {
        f.rotation = ((f.rotation || 0) + Math.PI / 4) % (Math.PI * 2);
        this._notifyChange();
        this.render();
        return true;
      }
    } else if (this.selected.kind === 'door') {
      const d = this.blueprint.doors.find((item) => item.id === this.selected.id);
      if (d) {
        d.orientation = d.orientation === 'horizontal' ? 'vertical' : 'horizontal';
        d.angle = d.orientation === 'vertical' ? Math.PI / 2 : 0;
        d.nx = d.orientation === 'vertical' ? -1 : 0;
        d.nz = d.orientation === 'horizontal' ? 1 : 0;
        this._notifyChange();
        this.render();
        return true;
      }
    }
    return false;
  }

  cycleSelectedDoorState() {
    if (!this.selected || this.selected.kind !== 'door') return null;
    const d = this.blueprint.doors.find((item) => item.id === this.selected.id);
    if (!d) return null;
    const idx = DOOR_STATES.indexOf(d.state);
    d.state = DOOR_STATES[(idx + 1) % DOOR_STATES.length];
    this._notifyChange();
    this.render();
    return d;
  }

  _notifyChange() {
    if (this.callbacks.onBlueprintChanged) {
      this.callbacks.onBlueprintChanged(this.selected);
    }
  }

  _bindEvents() {
    window.addEventListener('resize', () => {
      if (this.active) {
        this.resize();
        this.render();
      }
    });

    this.canvas.addEventListener('wheel', (e) => {
      if (!this.active) return;
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.12 : 0.89;
      this.pxPerMeter = Math.max(12, Math.min(72, this.pxPerMeter * factor));
      this.render();
    }, { passive: false });

    this.canvas.addEventListener('pointerdown', (e) => {
      if (!this.active) return;
      this.canvas.setPointerCapture(e.pointerId);
      const world = this.screenToWorld(e.clientX, e.clientY);
      this.hoverWorld = world;

      if (this.tool === 'pan' || e.button === 1 || e.button === 2) {
        this.dragState = { mode: 'pan', startClientX: e.clientX, startClientY: e.clientY, startPanX: this.panX, startPanZ: this.panZ };
        return;
      }

      if (this.tool === 'select') {
        const hit = this.hitTest(world.x, world.z);
        this.selected = hit ? { kind: hit.kind, id: hit.id } : null;
        if (hit) {
          this.dragState = {
            mode: 'move',
            hit,
            startX: world.x,
            startZ: world.z,
            orig: JSON.parse(JSON.stringify(hit.item)),
          };
        } else {
          // Drag on empty space pans smoothly
          this.dragState = { mode: 'pan', startClientX: e.clientX, startClientY: e.clientY, startPanX: this.panX, startPanZ: this.panZ };
        }
        this._notifyChange();
        this.render();
        return;
      }

      if (this.tool === 'erase') {
        const hit = this.hitTest(world.x, world.z);
        if (hit && hit.kind !== 'spawn') {
          this.selected = { kind: hit.kind, id: hit.id };
          this.deleteSelected();
        }
        return;
      }

      if (this.tool === 'room') {
        const sx = this.snap(world.x);
        const sz = this.snap(world.z);
        this.dragState = { mode: 'draw_room', x1: sx, z1: sz, x2: sx, z2: sz };
        this.preview = { kind: 'room', x1: sx, z1: sz, x2: sx, z2: sz };
        this.render();
        return;
      }

      if (this.tool === 'wall') {
        const pt = this.snapToWallEndpoint(world.x, world.z);
        this.dragState = { mode: 'draw_wall', x1: pt.x, z1: pt.z, x2: pt.x, z2: pt.z };
        this.preview = { kind: 'wall', x1: pt.x, z1: pt.z, x2: pt.x, z2: pt.z };
        this.render();
        return;
      }

      if (this.tool === 'door') {
        const snapped = this.findWallSnapForDoor(world.x, world.z);
        const x = snapped ? snapped.x : this.snap(world.x);
        const z = snapped ? snapped.z : this.snap(world.z);
        const exitCount = this.blueprint.doors.length + 1;
        const door = {
          id: `DOOR-${exitCount}`,
          name: `Door ${exitCount}`,
          x,
          z,
          orientation: snapped ? snapped.orientation : 'horizontal',
          angle: snapped ? snapped.angle : 0,
          nx: snapped ? snapped.nx : 0,
          nz: snapped ? snapped.nz : 1,
          state: 'RESTRICTED',
          width: 2.0,
        };
        this.blueprint.doors.push(door);
        this.selected = { kind: 'door', id: door.id };
        this._notifyChange();
        this.render();
        return;
      }

      if (this.tool === 'furniture') {
        const spec = FURNITURE_CATALOG[this.furnitureType] || FURNITURE_CATALOG.bed;
        const item = {
          id: uid('furn'),
          type: this.furnitureType,
          label: spec.label,
          x: this.snap(world.x, 0.25),
          z: this.snap(world.z, 0.25),
          rotation: 0,
          w: spec.w,
          d: spec.d,
        };
        this.blueprint.furniture.push(item);
        this.selected = { kind: 'furniture', id: item.id };
        this._notifyChange();
        this.render();
        return;
      }

      if (this.tool === 'anchor') {
        const anc = {
          id: `ANC-${this.blueprint.anchors.length + 1}`,
          label: `BLE/UWB #${this.blueprint.anchors.length + 1}`,
          x: this.snap(world.x, 0.5),
          y: 2.85,
          z: this.snap(world.z, 0.5),
        };
        this.blueprint.anchors.push(anc);
        this.selected = { kind: 'anchor', id: anc.id };
        this._notifyChange();
        this.render();
        return;
      }

      if (this.tool === 'spawn') {
        this.blueprint.spawn = {
          x: this.snap(world.x, 0.25),
          z: this.snap(world.z, 0.25),
        };
        this.sim.x = this.blueprint.spawn.x;
        this.sim.z = this.blueprint.spawn.z;
        this.selected = { kind: 'spawn', id: 'spawn' };
        this._notifyChange();
        this.render();
      }
    });

    this.canvas.addEventListener('pointermove', (e) => {
      if (!this.active) return;
      const world = this.screenToWorld(e.clientX, e.clientY);
      this.hoverWorld = world;

      if (!this.dragState) {
        if (this.tool === 'door') this.render();
        return;
      }

      if (this.dragState.mode === 'pan') {
        const dx = (e.clientX - this.dragState.startClientX) / this.pxPerMeter;
        const dz = (e.clientY - this.dragState.startClientY) / this.pxPerMeter;
        this.panX = this.dragState.startPanX - dx;
        this.panZ = this.dragState.startPanZ - dz;
        this.render();
        return;
      }

      if (this.dragState.mode === 'move') {
        const { hit, startX, startZ, orig } = this.dragState;
        const dx = this.snap(world.x - startX, 0.25);
        const dz = this.snap(world.z - startZ, 0.25);

        if (hit.kind === 'furniture') {
          hit.item.x = orig.x + dx;
          hit.item.z = orig.z + dz;
        } else if (hit.kind === 'anchor') {
          hit.item.x = orig.x + dx;
          hit.item.z = orig.z + dz;
        } else if (hit.kind === 'spawn') {
          this.blueprint.spawn.x = orig.x + dx;
          this.blueprint.spawn.z = orig.z + dz;
        } else if (hit.kind === 'door') {
          const snapped = this.findWallSnapForDoor(world.x, world.z);
          if (snapped) {
            hit.item.x = snapped.x;
            hit.item.z = snapped.z;
            hit.item.nx = snapped.nx;
            hit.item.nz = snapped.nz;
            hit.item.angle = snapped.angle;
            hit.item.orientation = snapped.orientation;
          } else {
            hit.item.x = orig.x + dx;
            hit.item.z = orig.z + dz;
          }
        } else if (hit.kind === 'room') {
          hit.item.xMin = orig.xMin + dx;
          hit.item.xMax = orig.xMax + dx;
          hit.item.zMin = orig.zMin + dz;
          hit.item.zMax = orig.zMax + dz;
        } else if (hit.kind === 'wall') {
          hit.item.x1 = orig.x1 + dx;
          hit.item.z1 = orig.z1 + dz;
          hit.item.x2 = orig.x2 + dx;
          hit.item.z2 = orig.z2 + dz;
        }
        this.render();
        return;
      }

      if (this.dragState.mode === 'draw_room') {
        this.dragState.x2 = this.snap(world.x);
        this.dragState.z2 = this.snap(world.z);
        this.preview = { ...this.dragState, kind: 'room' };
        this.render();
        return;
      }

      if (this.dragState.mode === 'draw_wall') {
        const pt = this.snapToWallEndpoint(world.x, world.z);
        this.dragState.x2 = pt.x;
        this.dragState.z2 = pt.z;
        this.preview = { ...this.dragState, kind: 'wall' };
        this.render();
      }
    });

    const finishPointer = () => {
      if (!this.dragState) return;
      if (this.dragState.mode === 'draw_room') {
        const xMin = Math.min(this.dragState.x1, this.dragState.x2);
        const xMax = Math.max(this.dragState.x1, this.dragState.x2);
        const zMin = Math.min(this.dragState.z1, this.dragState.z2);
        const zMax = Math.max(this.dragState.z1, this.dragState.z2);
        if (xMax - xMin >= 1.0 && zMax - zMin >= 1.0) {
          const count = this.blueprint.rooms.length + 1;
          const room = {
            id: uid('room'),
            name: this.roomLabel && this.roomLabel !== 'New Room' ? this.roomLabel : `Room ${count}`,
            type: this.roomType,
            xMin,
            xMax,
            zMin,
            zMax,
          };
          this.blueprint.rooms.push(room);
          this.selected = { kind: 'room', id: room.id };
          this._expandBoundsIfNeeded(xMin, xMax, zMin, zMax);
          this._notifyChange();
        }
      } else if (this.dragState.mode === 'draw_wall') {
        const len = Math.hypot(this.dragState.x2 - this.dragState.x1, this.dragState.z2 - this.dragState.z1);
        if (len >= 0.5) {
          const wall = {
            id: uid('wall'),
            x1: this.dragState.x1,
            z1: this.dragState.z1,
            x2: this.dragState.x2,
            z2: this.dragState.z2,
          };
          this.blueprint.walls.push(wall);
          this.selected = { kind: 'wall', id: wall.id };
          this._expandBoundsIfNeeded(
            Math.min(wall.x1, wall.x2),
            Math.max(wall.x1, wall.x2),
            Math.min(wall.z1, wall.z2),
            Math.max(wall.z1, wall.z2)
          );
          this._notifyChange();
        }
      } else if (this.dragState.mode === 'move') {
        this._notifyChange();
      }
      this.dragState = null;
      this.preview = null;
      this.render();
    };

    this.canvas.addEventListener('pointerup', finishPointer);
    this.canvas.addEventListener('pointercancel', finishPointer);
  }

  _expandBoundsIfNeeded(xMin, xMax, zMin, zMax) {
    const needW = Math.ceil(Math.max(Math.abs(xMin), Math.abs(xMax)) * 2);
    const needD = Math.ceil(Math.max(Math.abs(zMin), Math.abs(zMax)) * 2);
    if (needW > this.blueprint.width) this.blueprint.width = needW;
    if (needD > this.blueprint.depth) this.blueprint.depth = needD;
  }

  render() {
    if (!this.active) return;
    const ctx = this.ctx;
    const rect = this.canvas.getBoundingClientRect();
    const w = rect.width || window.innerWidth;
    const h = rect.height || window.innerHeight;

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#090F1D';
    ctx.fillRect(0, 0, w, h);

    // Draw Trace Image Underlay if loaded
    if (this.traceImg) {
      const origin = this.worldToScreen(0, 0);
      const baseW = (this.blueprint.width || 24) * this.pxPerMeter * this.traceScale;
      const aspect = this.traceImg.height / Math.max(1, this.traceImg.width);
      const drawW = baseW;
      const drawH = baseW * aspect;
      ctx.save();
      ctx.globalAlpha = this.traceOpacity;
      ctx.drawImage(this.traceImg, origin.x - drawW / 2, origin.y - drawH / 2, drawW, drawH);
      ctx.restore();
    }

    // Draw Floor Bounds & Architectural Grid
    const halfW = (this.blueprint.width || 24) / 2;
    const halfD = (this.blueprint.depth || 16) / 2;
    const tl = this.worldToScreen(-halfW, -halfD);
    const br = this.worldToScreen(halfW, halfD);

    ctx.fillStyle = 'rgba(17, 26, 46, 0.55)';
    ctx.fillRect(tl.x, tl.y, br.x - tl.x, br.y - tl.y);

    // 0.5m minor & 1m major grid across visible viewport
    const minWX = Math.floor(this.screenToWorld(0, 0).x * 2) / 2;
    const maxWX = Math.ceil(this.screenToWorld(w, 0).x * 2) / 2;
    const minWZ = Math.floor(this.screenToWorld(0, 0).z * 2) / 2;
    const maxWZ = Math.ceil(this.screenToWorld(0, h).z * 2) / 2;

    for (let x = minWX; x <= maxWX; x += 0.5) {
      const p = this.worldToScreen(x, 0);
      const isMajor = Math.abs(x - Math.round(x)) < 0.01;
      ctx.strokeStyle = isMajor ? 'rgba(56, 189, 248, 0.14)' : 'rgba(56, 189, 248, 0.05)';
      ctx.lineWidth = isMajor ? 1 : 0.7;
      ctx.beginPath();
      ctx.moveTo(p.x, 0);
      ctx.lineTo(p.x, h);
      ctx.stroke();
    }
    for (let z = minWZ; z <= maxWZ; z += 0.5) {
      const p = this.worldToScreen(0, z);
      const isMajor = Math.abs(z - Math.round(z)) < 0.01;
      ctx.strokeStyle = isMajor ? 'rgba(56, 189, 248, 0.14)' : 'rgba(56, 189, 248, 0.05)';
      ctx.lineWidth = isMajor ? 1 : 0.7;
      ctx.beginPath();
      ctx.moveTo(0, p.y);
      ctx.lineTo(w, p.y);
      ctx.stroke();
    }

    // Draw Rooms
    for (const r of this.blueprint.rooms) {
      const p1 = this.worldToScreen(r.xMin, r.zMin);
      const p2 = this.worldToScreen(r.xMax, r.zMax);
      const style = ROOM_COLORS[r.type] || ROOM_COLORS.SAFE;
      const isSel = this.selected && this.selected.kind === 'room' && this.selected.id === r.id;

      ctx.fillStyle = style.fill;
      ctx.fillRect(p1.x, p1.y, p2.x - p1.x, p2.y - p1.y);
      ctx.strokeStyle = isSel ? '#FFFFFF' : style.stroke;
      ctx.lineWidth = isSel ? 2.5 : 1.5;
      ctx.strokeRect(p1.x, p1.y, p2.x - p1.x, p2.y - p1.y);

      ctx.fillStyle = '#E2E8F0';
      ctx.font = '600 11px Roboto, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        `${r.name} (${(r.xMax - r.xMin).toFixed(1)}×${(r.zMax - r.zMin).toFixed(1)}m)`,
        (p1.x + p2.x) / 2,
        (p1.y + p2.y) / 2
      );
    }

    // Draw Furniture
    for (const f of this.blueprint.furniture) {
      const c = this.worldToScreen(f.x, f.z);
      const pw = f.w * this.pxPerMeter;
      const pd = f.d * this.pxPerMeter;
      const isSel = this.selected && this.selected.kind === 'furniture' && this.selected.id === f.id;
      const spec = FURNITURE_CATALOG[f.type] || FURNITURE_CATALOG.bed;

      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(f.rotation || 0);
      ctx.fillStyle = 'rgba(30, 41, 59, 0.9)';
      ctx.fillRect(-pw / 2, -pd / 2, pw, pd);
      ctx.strokeStyle = isSel ? '#FFFFFF' : spec.color;
      ctx.lineWidth = isSel ? 2.5 : 1.8;
      ctx.strokeRect(-pw / 2, -pd / 2, pw, pd);

      // Visual furniture cue (pillow on bed, keys on piano)
      if (f.type === 'bed') {
        ctx.fillStyle = '#94A3B8';
        ctx.fillRect(-pw / 2 + 3, -pd / 2 + 4, pw * 0.24, pd - 8);
      } else if (f.type === 'piano') {
        ctx.fillStyle = '#F8FAFC';
        ctx.fillRect(-pw / 2 + 4, pd / 2 - 6, pw - 8, 4);
      }

      ctx.fillStyle = '#CBD5E1';
      ctx.font = '600 10px Roboto, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(f.label, 0, 0);
      ctx.restore();
    }

    // Draw Carved Walls (solid wall segments leaving door gaps visible!)
    const carved = carveWallSegments(this.blueprint.walls, this.blueprint.doors);
    ctx.lineCap = 'round';
    for (const wall of carved) {
      const a = this.worldToScreen(wall.x1, wall.z1);
      const b = this.worldToScreen(wall.x2, wall.z2);
      const isSel = this.selected && this.selected.kind === 'wall' && this.selected.id === wall.id;
      ctx.strokeStyle = isSel ? '#38BDF8' : '#CBD5E1';
      ctx.lineWidth = Math.max(4, 0.18 * this.pxPerMeter);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }

    // Draw Doors
    for (const d of this.blueprint.doors) {
      const c = this.worldToScreen(d.x, d.z);
      const doorPx = (d.width || 2.0) * this.pxPerMeter;
      const angle =
        typeof d.angle === 'number'
          ? d.angle
          : d.orientation === 'vertical'
            ? Math.PI / 2
            : 0;
      const color = DOOR_HEX[d.state] || '#F43F5E';
      const isSel = this.selected && this.selected.kind === 'door' && this.selected.id === d.id;

      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(angle);
      ctx.fillStyle = color;
      ctx.fillRect(-doorPx / 2, -5, doorPx, 10);
      if (isSel) {
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2;
        ctx.strokeRect(-doorPx / 2 - 2, -7, doorPx + 4, 14);
      }
      ctx.restore();

      ctx.fillStyle = color;
      ctx.font = 'bold 10px Roboto, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${d.id} (${d.state})`, c.x, c.y - 14);
    }

    // Draw RF Anchors
    for (const a of this.blueprint.anchors) {
      const c = this.worldToScreen(a.x, a.z);
      const isSel = this.selected && this.selected.kind === 'anchor' && this.selected.id === a.id;
      ctx.beginPath();
      ctx.arc(c.x, c.y, 10, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(56, 189, 248, 0.25)';
      ctx.fill();
      ctx.strokeStyle = isSel ? '#FFFFFF' : '#38BDF8';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = '#38BDF8';
      ctx.beginPath();
      ctx.arc(c.x, c.y, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Draw Resident Spawn Marker
    if (this.blueprint.spawn) {
      const sp = this.worldToScreen(this.blueprint.spawn.x, this.blueprint.spawn.z);
      const isSel = this.selected && this.selected.kind === 'spawn';
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, 11, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(34, 211, 238, 0.3)';
      ctx.fill();
      ctx.strokeStyle = isSel ? '#FFFFFF' : '#22D3EE';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 10px Roboto, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('RESIDENT START', sp.x, sp.y - 16);
    }

    // Draw Live Tool Preview
    if (this.preview && this.preview.kind === 'room') {
      const p1 = this.worldToScreen(this.preview.x1, this.preview.z1);
      const p2 = this.worldToScreen(this.preview.x2, this.preview.z2);
      const style = ROOM_COLORS[this.roomType] || ROOM_COLORS.SAFE;
      ctx.fillStyle = style.fill;
      ctx.fillRect(p1.x, p1.y, p2.x - p1.x, p2.y - p1.y);
      ctx.strokeStyle = '#38BDF8';
      ctx.setLineDash([5, 4]);
      ctx.strokeRect(p1.x, p1.y, p2.x - p1.x, p2.y - p1.y);
      ctx.setLineDash([]);

      const rw = Math.abs(this.preview.x2 - this.preview.x1).toFixed(1);
      const rd = Math.abs(this.preview.z2 - this.preview.z1).toFixed(1);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 12px Roboto, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${rw}m × ${rd}m`, (p1.x + p2.x) / 2, (p1.y + p2.y) / 2);
    } else if (this.preview && this.preview.kind === 'wall') {
      const a = this.worldToScreen(this.preview.x1, this.preview.z1);
      const b = this.worldToScreen(this.preview.x2, this.preview.z2);
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = Math.max(4, 0.18 * this.pxPerMeter);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();

      const len = Math.hypot(this.preview.x2 - this.preview.x1, this.preview.z2 - this.preview.z1).toFixed(1);
      ctx.fillStyle = '#38BDF8';
      ctx.font = 'bold 12px Roboto, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${len} m`, (a.x + b.x) / 2, (a.y + b.y) / 2 - 12);
    } else if (this.tool === 'door' && this.hoverWorld) {
      const snapped = this.findWallSnapForDoor(this.hoverWorld.x, this.hoverWorld.z);
      if (snapped) {
        const c = this.worldToScreen(snapped.x, snapped.z);
        ctx.save();
        ctx.translate(c.x, c.y);
        ctx.rotate(snapped.angle);
        ctx.fillStyle = 'rgba(244, 63, 94, 0.65)';
        ctx.fillRect(-this.pxPerMeter, -5, this.pxPerMeter * 2, 10);
        ctx.restore();
      }
    }
  }
}
