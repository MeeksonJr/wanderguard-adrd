/**
 * Unified 2D/3D Spatial Digital Twin Blueprint Schema, Presets & Geometry Math
 */

export const DOOR_STATES = ['RESTRICTED', 'MONITORED', 'PERMITTED'];

export const FURNITURE_CATALOG = {
  bed: { label: 'Bed', w: 1.9, d: 1.05, color: '#64748b' },
  chair: { label: 'Armchair', w: 0.85, d: 0.85, color: '#38bdf8' },
  sofa: { label: 'Sofa', w: 2.1, d: 0.95, color: '#6366f1' },
  table: { label: 'Table', w: 1.3, d: 1.3, color: '#94a3b8' },
  desk: { label: 'Nurse Desk', w: 2.4, d: 0.9, color: '#0284c7' },
  piano: { label: 'Piano', w: 1.5, d: 0.7, color: '#1e293b' },
};

export function uid(prefix = 'id') {
  return `${prefix}-${Math.random().toString(36).slice(2, 8)}`;
}

export function cloneBlueprint(bp) {
  return JSON.parse(JSON.stringify(bp));
}

export function createMemoryCareWingPreset() {
  return {
    id: 'memory-care-wing',
    name: 'Memory Care Wing (24m × 16m)',
    width: 24,
    depth: 16,
    spawn: { x: -8.2, z: -4.4 },
    rooms: [
      { id: 'room-101', name: 'Room 101 (Eleanor)', type: 'SAFE', xMin: -12, xMax: -6, zMin: -8, zMax: -2.2 },
      { id: 'room-102', name: 'Room 102', type: 'SAFE', xMin: -12, xMax: -6, zMin: 2.2, zMax: 8 },
      { id: 'room-103', name: 'Room 103', type: 'SAFE', xMin: 6, xMax: 12, zMin: -8, zMax: -2.2 },
      { id: 'room-104', name: 'Room 104', type: 'SAFE', xMin: 6, xMax: 12, zMin: 2.2, zMax: 8 },
      { id: 'lounge', name: 'Central Lounge & Parlor', type: 'SAFE', xMin: -3.6, xMax: 3.6, zMin: -2.4, zMax: 2.4 },
    ],
    walls: [
      // Outer perimeter (doors automatically carve openings)
      { id: 'w-north', x1: -12, z1: -8, x2: 12, z2: -8 },
      { id: 'w-south', x1: -12, z1: 8, x2: 12, z2: 8 },
      { id: 'w-west', x1: -12, z1: -8, x2: -12, z2: 8 },
      { id: 'w-east', x1: 12, z1: -8, x2: 12, z2: 8 },
      // Room 101 interior walls
      { id: 'w-r101-e', x1: -6, z1: -8, x2: -6, z2: -2.2 },
      { id: 'w-r101-s', x1: -12, z1: -2.2, x2: -6, z2: -2.2 },
      // Room 102 interior walls
      { id: 'w-r102-e', x1: -6, z1: 2.2, x2: -6, z2: 8 },
      { id: 'w-r102-n', x1: -12, z1: 2.2, x2: -6, z2: 2.2 },
      // Room 103 interior walls
      { id: 'w-r103-w', x1: 6, z1: -8, x2: 6, z2: -2.2 },
      { id: 'w-r103-s', x1: 6, z1: -2.2, x2: 12, z2: -2.2 },
      // Room 104 interior walls
      { id: 'w-r104-w', x1: 6, z1: 2.2, x2: 6, z2: 8 },
      { id: 'w-r104-n', x1: 6, z1: 2.2, x2: 12, z2: 2.2 },
    ],
    doors: [
      { id: 'EXIT-A', name: 'North Fire Exit', x: 0, z: -8, orientation: 'horizontal', nx: 0, nz: 1, state: 'RESTRICTED', width: 2.1 },
      { id: 'EXIT-B', name: 'East Main Vestibule', x: 12, z: 0, orientation: 'vertical', nx: -1, nz: 0, state: 'RESTRICTED', width: 2.1 },
      { id: 'EXIT-C', name: 'South Patio Courtyard', x: 0, z: 8, orientation: 'horizontal', nx: 0, nz: -1, state: 'MONITORED', width: 2.1 },
      { id: 'EXIT-D', name: 'West Stairwell', x: -12, z: 0, orientation: 'vertical', nx: 1, nz: 0, state: 'RESTRICTED', width: 2.1 },
      // Interior room doors (PERMITTED)
      { id: 'D-101', name: 'Room 101 Door', x: -6, z: -3.8, orientation: 'vertical', nx: 1, nz: 0, state: 'PERMITTED', width: 1.8 },
      { id: 'D-102', name: 'Room 102 Door', x: -6, z: 3.8, orientation: 'vertical', nx: 1, nz: 0, state: 'PERMITTED', width: 1.8 },
      { id: 'D-103', name: 'Room 103 Door', x: 6, z: -3.8, orientation: 'vertical', nx: -1, nz: 0, state: 'PERMITTED', width: 1.8 },
      { id: 'D-104', name: 'Room 104 Door', x: 6, z: 3.8, orientation: 'vertical', nx: -1, nz: 0, state: 'PERMITTED', width: 1.8 },
    ],
    furniture: [
      { id: 'f-bed-1', type: 'bed', label: 'Bed 101', x: -10.2, z: -6.5, rotation: 0, w: 1.9, d: 1.05 },
      { id: 'f-bed-2', type: 'bed', label: 'Bed 102', x: -10.2, z: 6.5, rotation: 0, w: 1.9, d: 1.05 },
      { id: 'f-bed-3', type: 'bed', label: 'Bed 103', x: 10.2, z: -6.5, rotation: Math.PI, w: 1.9, d: 1.05 },
      { id: 'f-bed-4', type: 'bed', label: 'Bed 104', x: 10.2, z: 6.5, rotation: Math.PI, w: 1.9, d: 1.05 },
      { id: 'f-desk', type: 'desk', label: 'Nurse Station', x: -1.5, z: 0.9, rotation: 0, w: 2.4, d: 0.9 },
      { id: 'f-piano', type: 'piano', label: 'Piano', x: 2.0, z: -1.2, rotation: 0, w: 1.5, d: 0.7 },
      { id: 'f-table', type: 'table', label: 'Parlor Tea Table', x: 1.2, z: 0.9, rotation: 0, w: 1.3, d: 1.3 },
      { id: 'f-chair-1', type: 'chair', label: 'Armchair', x: -1.6, z: -1.3, rotation: 0.4, w: 0.85, d: 0.85 },
    ],
    anchors: [
      { id: 'ANC-NW', label: 'BLE 5.2 AoA #1', x: -5.5, y: 2.85, z: -3.5 },
      { id: 'ANC-NE', label: 'BLE 5.2 AoA #2', x: 5.5, y: 2.85, z: -3.5 },
      { id: 'ANC-SW', label: 'UWB Anchor #3', x: -5.5, y: 2.85, z: 3.5 },
      { id: 'ANC-SE', label: 'UWB Anchor #4', x: 5.5, y: 2.85, z: 3.5 },
    ],
    customZones: [],
  };
}

export function createHomeApartmentPreset() {
  return {
    id: 'home-apartment',
    name: 'Home Apartment (16m × 12m)',
    width: 16,
    depth: 12,
    spawn: { x: -4.5, z: -2.8 },
    rooms: [
      { id: 'apt-bed', name: 'Primary Bedroom', type: 'SAFE', xMin: -8, xMax: -1, zMin: -6, zMax: 0 },
      { id: 'apt-bath', name: 'Bathroom', type: 'CAUTION', xMin: -8, xMax: -2.5, zMin: 0, zMax: 6 },
      { id: 'apt-living', name: 'Living Room & Dining', type: 'SAFE', xMin: -1, xMax: 8, zMin: -6, zMax: 6 },
    ],
    walls: [
      { id: 'aw-n', x1: -8, z1: -6, x2: 8, z2: -6 },
      { id: 'aw-s', x1: -8, z1: 6, x2: 8, z2: 6 },
      { id: 'aw-w', x1: -8, z1: -6, x2: -8, z2: 6 },
      { id: 'aw-e', x1: 8, z1: -6, x2: 8, z2: 6 },
      { id: 'aw-mid-v', x1: -1, z1: -6, x2: -1, z2: 1.5 },
      { id: 'aw-bath-n', x1: -8, z1: 0, x2: -2.5, z2: 0 },
      { id: 'aw-bath-e', x1: -2.5, z1: 0, x2: -2.5, z2: 6 },
    ],
    doors: [
      { id: 'EXIT-FRONT', name: 'Front Entry Door', x: 4.5, z: -6, orientation: 'horizontal', nx: 0, nz: 1, state: 'RESTRICTED', width: 2.0 },
      { id: 'EXIT-PATIO', name: 'Balcony Slider', x: 8, z: 1.5, orientation: 'vertical', nx: -1, nz: 0, state: 'MONITORED', width: 2.1 },
      { id: 'D-BED', name: 'Bedroom Door', x: -1, z: -2.2, orientation: 'vertical', nx: 1, nz: 0, state: 'PERMITTED', width: 1.7 },
      { id: 'D-BATH', name: 'Bathroom Door', x: -2.5, z: 2.4, orientation: 'vertical', nx: 1, nz: 0, state: 'PERMITTED', width: 1.5 },
    ],
    furniture: [
      { id: 'af-bed', type: 'bed', label: 'Queen Bed', x: -5.8, z: -4.2, rotation: 0, w: 1.9, d: 1.3 },
      { id: 'af-sofa', type: 'sofa', label: 'Living Sofa', x: 3.5, z: 2.2, rotation: 0, w: 2.2, d: 0.95 },
      { id: 'af-table', type: 'table', label: 'Dining Table', x: 3.5, z: -1.8, rotation: 0, w: 1.5, d: 1.2 },
      { id: 'af-chair', type: 'chair', label: 'Reading Chair', x: 0.8, z: 3.5, rotation: 0.6, w: 0.85, d: 0.85 },
    ],
    anchors: [
      { id: 'ANC-1', label: 'BLE Anchor #1', x: -3.5, y: 2.75, z: -2.5 },
      { id: 'ANC-2', label: 'BLE Anchor #2', x: 4.2, y: 2.75, z: 0.5 },
    ],
    customZones: [],
  };
}

export function createBlankStudioPreset() {
  return {
    id: 'blank-studio',
    name: 'Blank Studio (20m × 14m)',
    width: 20,
    depth: 14,
    spawn: { x: -4.0, z: 0 },
    rooms: [
      { id: 'base-safe', name: 'Main Care Area', type: 'SAFE', xMin: -6, xMax: 2, zMin: -4, zMax: 4 },
    ],
    walls: [
      { id: 'bw-n', x1: -10, z1: -7, x2: 10, z2: -7 },
      { id: 'bw-s', x1: -10, z1: 7, x2: 10, z2: 7 },
      { id: 'bw-w', x1: -10, z1: -7, x2: -10, z2: 7 },
      { id: 'bw-e', x1: 10, z1: -7, x2: 10, z2: 7 },
    ],
    doors: [
      { id: 'EXIT-1', name: 'Main Exit Door', x: 0, z: -7, orientation: 'horizontal', nx: 0, nz: 1, state: 'RESTRICTED', width: 2.1 },
    ],
    furniture: [],
    anchors: [
      { id: 'ANC-1', label: 'BLE 5.2 Hub', x: 0, y: 2.85, z: 0 },
    ],
    customZones: [],
  };
}

export const PRESET_BUILDERS = {
  'memory-care-wing': createMemoryCareWingPreset,
  'home-apartment': createHomeApartmentPreset,
  'blank-studio': createBlankStudioPreset,
};

/**
 * Carves clean doorway gaps out of continuous wall segments.
 * Any door whose center is within 0.48m of a wall segment cuts an opening of width `door.width`.
 */
export function carveWallSegments(walls, doors) {
  const result = [];
  for (const wall of walls) {
    const dx = wall.x2 - wall.x1;
    const dz = wall.z2 - wall.z1;
    const len = Math.hypot(dx, dz);
    if (len < 0.05) continue;

    const ux = dx / len;
    const uz = dz / len;
    let intervals = [[0, len]];

    for (const door of doors) {
      const px = door.x - wall.x1;
      const pz = door.z - wall.z1;
      const proj = px * ux + pz * uz;
      const perp = Math.abs(px * -uz + pz * ux);
      const halfW = (door.width || 2.0) / 2;

      if (perp <= 0.48 && proj >= -halfW && proj <= len + halfW) {
        const cutStart = Math.max(0, proj - halfW);
        const cutEnd = Math.min(len, proj + halfW);
        if (cutEnd > cutStart + 0.05) {
          const nextIntervals = [];
          for (const [s, e] of intervals) {
            if (cutEnd <= s || cutStart >= e) {
              nextIntervals.push([s, e]);
            } else {
              if (cutStart - s > 0.08) nextIntervals.push([s, cutStart]);
              if (e - cutEnd > 0.08) nextIntervals.push([cutEnd, e]);
            }
          }
          intervals = nextIntervals;
        }
      }
    }

    for (const [s, e] of intervals) {
      result.push({
        id: wall.id,
        x1: wall.x1 + ux * s,
        z1: wall.z1 + uz * s,
        x2: wall.x1 + ux * e,
        z2: wall.z1 + uz * e,
      });
    }
  }
  return result;
}

/**
 * Point-to-segment projection helper for wall snapping and collision
 */
export function projectPointToSegment(px, pz, x1, z1, x2, z2) {
  const dx = x2 - x1;
  const dz = z2 - z1;
  const lenSq = dx * dx + dz * dz;
  if (lenSq < 1e-6) {
    return { x: x1, z: z1, dist: Math.hypot(px - x1, pz - z1), t: 0, dx: 1, dz: 0, len: 0 };
  }
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (pz - z1) * dz) / lenSq));
  const projX = x1 + t * dx;
  const projZ = z1 + t * dz;
  const len = Math.sqrt(lenSq);
  return {
    x: projX,
    z: projZ,
    dist: Math.hypot(px - projX, pz - projZ),
    t,
    dx: dx / len,
    dz: dz / len,
    len,
  };
}

/**
 * Ray-casting Point-in-Polygon (Jordan Curve Theorem)
 */
export function pointInPolygon(px, pz, polygon) {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i].x;
    const zi = polygon[i].z;
    const xj = polygon[j].x;
    const zj = polygon[j].z;
    const intersect =
      zi > pz !== zj > pz && px < ((xj - xi) * (pz - zi)) / (zj - zi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

/**
 * Shortest Euclidean distance from point (px, pz) to an axis-aligned rectangle
 */
export function distanceToRect(px, pz, rect) {
  const dx = Math.max(rect.xMin - px, 0, px - rect.xMax);
  const dz = Math.max(rect.zMin - pz, 0, pz - rect.zMax);
  return Math.hypot(dx, dz);
}
