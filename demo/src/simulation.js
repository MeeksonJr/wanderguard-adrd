import {
  PRESET_BUILDERS,
  createMemoryCareWingPreset,
  cloneBlueprint,
  distanceToRect,
  pointInPolygon,
} from './floorplan.js';
import { NavigationGrid } from './pathfinder.js';

export const SCENARIOS = [
  {
    id: 'room_exit',
    label: 'Room-Exit Sensor',
    shortLabel: 'Room Exit',
    badge: 'DOOR SENSOR + LIVE GPS',
    description:
      'Simulates resident opening Room 101 door, triggering door reed sensor, live location sharing, and caregiver push notification.',
  },
  {
    id: 'direct',
    label: 'Direct Walk',
    shortLabel: 'Direct',
    badge: 'SAFE',
    description: 'Calm A* transit from Resident Start to Safe Lounge/Room.',
  },
  {
    id: 'pacing',
    label: 'Hallway Pacing',
    shortLabel: 'Pacing',
    badge: 'ALARM SUPPRESSED',
    description: '1D reciprocating pacing near Restricted Exit — legacy buzzers fail, WanderGuard suppresses.',
  },
  {
    id: 'lapping',
    label: 'Courtyard Lapping',
    shortLabel: 'Lapping',
    badge: 'BENIGN',
    description: 'Closed-loop circular lapping around the central space.',
  },
  {
    id: 'random',
    label: 'Random Wandering',
    shortLabel: 'Random',
    badge: 'DISORIENTED',
    description: 'High-entropy A* wandering across custom rooms and hallways.',
  },
  {
    id: 'exit_seeking',
    label: 'Exit-Seeking',
    shortLabel: 'Exit Alert',
    badge: 'PRE-EMPTIVE',
    description: 'A* egress path toward nearest Restricted Exit — 30–60s advance forecast.',
  },
];

export const RESIDENT_PROFILE = {
  id: 'RES-101',
  name: 'Eleanor Vance',
  age: 82,
  diagnosis: "Moderate Alzheimer's (FAST Stage 6b)",
  sundowningWindow: '16:30 – 18:30 (Peak Restlessness)',
  priorElopements: 2,
  calmingCues: 'Classical piano, afternoon parlor tea, Nurse Sarah',
};

export const STORAGE_KEY = 'wanderguard_blueprint_v2';

export class SimulationEngine {
  constructor(callbacks = {}) {
    this.callbacks = callbacks;
    this.blueprint = this._loadInitialBlueprint();
    this._ensureDoorSensorFields();
    this.navGrid = new NavigationGrid(this.blueprint);

    this.scenario = 'exit_seeking';
    this.sundowning = true;
    this.simSpeed = 1.0;
    this.paused = false;

    this.time = 0;
    this.phaseTime = 0;

    const sp = this.blueprint.spawn || { x: -8.2, z: -4.4 };
    this.x = sp.x;
    this.z = sp.z;
    this.vx = 0;
    this.vz = 0;
    this.ax = 0;
    this.az = 0;
    this.heading = 0;
    this.speed = 0;

    // Room occupancy & live location sharing state
    this.homeRoom = this._detectRoomAt(sp.x, sp.z) || 'Room 101 (Eleanor)';
    this.currentRoom = this.homeRoom;
    this.previousRoom = this.homeRoom;
    this.locationSharingActive = false;
    this.exitedAtTime = null;
    this.notifications = [];
    this.activeToast = null;

    // Biomechanical & Spatial telemetry
    this.strideCV = 4.1;
    this.rmsJerk = 10.4;
    this.spatialEntropy = 1.85;
    this.cosineAlignment = 0.0;
    this.phiDeg = 90.0;
    this.dynamicBuffer = 1.5;
    this.timeToBreach = null;
    this.riskScore = 0.12;
    this.targetHazard = null;
    this.triageTier = 'LEVEL_1_INFO';
    this.predictedPath = [];

    // Alarm Fatigue Comparison Counters
    this.legacyFalseAlarms = 0;
    this.wanderguardFalseAlarms = 0;
    this.pacingPassCooldown = 0;

    // Intervention State
    this.redirectActive = false;
    this.redirectTimer = 0;
    this.activeTier = 0;

    // Rolling history
    this.trail = [];
    this.cellVisits = new Map();
    this.visitHistory = [];

    // Dynamic A* route waypoints
    this.routeWaypoints = [];
    this.waypointIndex = 0;
    this.pacingEndpoints = [];

    // External hardware override mode (Wear OS / ESP32 door sensor telemetry bridge)
    this.hardwareFeedActive = false;
    this.hardwareLastPacketAt = 0;

    this.setScenario('exit_seeking');
  }

  get doors() {
    return this.blueprint.doors;
  }

  get customZones() {
    return this.blueprint.customZones;
  }

  _ensureDoorSensorFields() {
    for (const d of this.blueprint.doors || []) {
      if (!d.sensorState) d.sensorState = 'CLOSED';
      if (typeof d.openAmount !== 'number') d.openAmount = 0;
      if (typeof d.openHoldTimer !== 'number') d.openHoldTimer = 0;
      if (typeof d.sensorCooldown !== 'number') d.sensorCooldown = 0;
      d._residentInZone = false;
    }
  }

  _detectRoomAt(px, pz) {
    let best = null;
    let minArea = Infinity;
    for (const r of this.blueprint.rooms || []) {
      if (px >= r.xMin && px <= r.xMax && pz >= r.zMin && pz <= r.zMax) {
        const area = (r.xMax - r.xMin) * (r.zMax - r.zMin);
        if (area < minArea) {
          minArea = area;
          best = r.name;
        }
      }
    }
    return best || 'Corridor / Hallway';
  }

  _pushNotification(event) {
    const entry = {
      id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      ...event,
    };
    this.notifications.unshift(entry);
    if (this.notifications.length > 25) this.notifications.pop();
    this.activeToast = entry;
    if (this.callbacks.onCaregiverNotification) {
      this.callbacks.onCaregiverNotification(entry);
    }
  }

  dismissToast() {
    this.activeToast = null;
  }

  _loadInitialBlueprint() {
    try {
      const saved = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null;
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && Array.isArray(parsed.walls) && Array.isArray(parsed.doors)) {
          return parsed;
        }
      }
    } catch {
      // Fallback
    }
    return createMemoryCareWingPreset();
  }

  saveBlueprint() {
    try {
      if (typeof localStorage !== 'undefined') {
        const cleanBp = cloneBlueprint(this.blueprint);
        for (const d of cleanBp.doors || []) {
          delete d.sensorState;
          delete d.openAmount;
          delete d.openHoldTimer;
          delete d.sensorCooldown;
        }
        localStorage.setItem(STORAGE_KEY, JSON.stringify(cleanBp));
      }
    } catch {
      // Ignore
    }
  }

  loadPreset(presetId) {
    const builder = PRESET_BUILDERS[presetId] || createMemoryCareWingPreset;
    this.loadBlueprint(builder());
  }

  loadBlueprint(bp) {
    this.blueprint = cloneBlueprint(bp);
    if (!this.blueprint.customZones) this.blueprint.customZones = [];
    this._ensureDoorSensorFields();
    const sp = this.blueprint.spawn || { x: 0, z: 0 };
    this.homeRoom = this._detectRoomAt(sp.x, sp.z);
    this.rebuildNavigation();
    this.saveBlueprint();
    this.setScenario(this.scenario);
  }

  rebuildNavigation() {
    this._ensureDoorSensorFields();
    const sp = this.blueprint.spawn || { x: 0, z: 0 };
    this.homeRoom = this._detectRoomAt(sp.x, sp.z);
    this.navGrid.rebuild(this.blueprint);
    this._planScenarioRoute();
    this.saveBlueprint();
  }

  setScenario(id) {
    this.scenario = id;
    this.phaseTime = 0;
    this.waypointIndex = 0;
    this.redirectActive = false;
    this.redirectTimer = 0;
    this.activeTier = 0;
    this.trail = [];
    this.cellVisits.clear();
    this.visitHistory = [];
    this.pacingPassCooldown = 0;
    this.hardwareFeedActive = false;

    for (const d of this.doors) {
      d.sensorState = 'CLOSED';
      d.openAmount = 0;
      d.openHoldTimer = 0;
      d.sensorCooldown = 0;
      d._residentInZone = false;
    }

    const sp = this.blueprint.spawn || { x: 0, z: 0 };
    this.homeRoom = this._detectRoomAt(sp.x, sp.z);

    if (id === 'pacing') {
      this.pacingEndpoints = this.navGrid.findPacingEndpoints();
      this.x = this.pacingEndpoints[0].x;
      this.z = this.pacingEndpoints[0].z;
      this.locationSharingActive = true;
    } else if (id === 'lapping') {
      const safeGoal = this.navGrid.findSafeDestination(sp.x, sp.z);
      const r = 3.2;
      const pt = { x: safeGoal.x - r, z: safeGoal.z - r * 0.7 };
      const c = this.navGrid.findNearestPassable(pt.x, pt.z);
      const w = this.navGrid.cellToWorld(c.c, c.r);
      this.x = w.x;
      this.z = w.z;
      this.locationSharingActive = true;
    } else {
      const startCell = this.navGrid.findNearestPassable(sp.x, sp.z);
      const startW = this.navGrid.cellToWorld(startCell.c, startCell.r);
      this.x = startW.x;
      this.z = startW.z;
      // In room_exit and direct, location sharing starts in Room Standby until she exits her room!
      this.locationSharingActive = id !== 'room_exit' && id !== 'direct';
    }

    this.currentRoom = this._detectRoomAt(this.x, this.z);
    this.previousRoom = this.currentRoom;
    this.exitedAtTime = null;
    this.vx = 0;
    this.vz = 0;
    this._planScenarioRoute();
    this.step(0.016);
  }

  _planScenarioRoute() {
    const sp = this.blueprint.spawn || { x: 0, z: 0 };
    if (this.scenario === 'direct') {
      const safeDest = this.navGrid.findSafeDestination(this.x, this.z);
      const forward = this.navGrid.findPath(this.x, this.z, safeDest.x, safeDest.z);
      const back = this.navGrid.findPath(safeDest.x, safeDest.z, sp.x, sp.z);
      this.routeWaypoints = [...forward, ...back];
      this.waypointIndex = 0;
    } else if (this.scenario === 'pacing') {
      this.pacingEndpoints = this.navGrid.findPacingEndpoints();
      this.routeWaypoints = [...this.pacingEndpoints];
      this.waypointIndex = 0;
    } else if (this.scenario === 'lapping') {
      const center = this.navGrid.findSafeDestination(sp.x, sp.z);
      const r = 3.4;
      const corners = [
        { x: center.x - r, z: center.z - r * 0.75 },
        { x: center.x + r, z: center.z - r * 0.75 },
        { x: center.x + r, z: center.z + r * 0.75 },
        { x: center.x - r, z: center.z + r * 0.75 },
      ].map((pt) => {
        const c = this.navGrid.findNearestPassable(pt.x, pt.z);
        return this.navGrid.cellToWorld(c.c, c.r);
      });
      const fullLoop = [];
      for (let i = 0; i < corners.length; i++) {
        const a = corners[i];
        const b = corners[(i + 1) % corners.length];
        fullLoop.push(...this.navGrid.findPath(a.x, a.z, b.x, b.z));
      }
      this.routeWaypoints = fullLoop.length > 0 ? fullLoop : corners;
      this.waypointIndex = 0;
    } else if (this.scenario === 'random') {
      const nextPt = this.navGrid.randomPassablePoint();
      this.routeWaypoints = this.navGrid.findPath(this.x, this.z, nextPt.x, nextPt.z);
      this.waypointIndex = 0;
    } else if (this.scenario === 'room_exit' || this.scenario === 'exit_seeking') {
      const restrictedDoors = this.doors.filter((d) => d.state === 'RESTRICTED');
      const monitoredDoors = this.doors.filter((d) => d.state === 'MONITORED');
      const candidates = restrictedDoors.length > 0 ? restrictedDoors : monitoredDoors;

      let goal = null;
      if (candidates.length > 0) {
        const targetDoor =
          candidates.find((d) => d.id === 'EXIT-A') ||
          candidates.reduce((best, cur) =>
            Math.hypot(cur.x - this.x, cur.z - this.z) < Math.hypot(best.x - this.x, best.z - this.z)
              ? cur
              : best
          );
        const approachOffset = this.scenario === 'room_exit' ? 0.55 : 0.95;
        goal = {
          x: targetDoor.x + (targetDoor.nx || 0) * approachOffset,
          z: targetDoor.z + (targetDoor.nz || 0) * approachOffset,
        };
      } else {
        const badRoom = (this.blueprint.rooms || []).find((r) => r.type === 'RESTRICTED');
        const badZone = this.customZones[0];
        if (badRoom) {
          goal = { x: (badRoom.xMin + badRoom.xMax) / 2, z: (badRoom.zMin + badRoom.zMax) / 2 };
        } else if (badZone) {
          goal = { x: (badZone.xMin + badZone.xMax) / 2, z: (badZone.zMin + badZone.zMax) / 2 };
        } else {
          goal = this.navGrid.randomPassablePoint();
        }
      }
      this.routeWaypoints = this.navGrid.findPath(this.x, this.z, goal.x, goal.z);
      this.waypointIndex = 0;
    }
  }

  /**
   * Manually trigger a virtual hardware Door Contact Sensor test (or real ESP32/MQTT packet)
   */
  triggerDoorSensor(doorId, reason = 'MANUAL_SENSOR_TEST') {
    const door = this.doors.find((d) => d.id === doorId);
    if (!door) return null;

    const isRestricted = door.state === 'RESTRICTED';
    door.sensorState = isRestricted ? 'BREACHED' : 'OPEN';
    door.openHoldTimer = 3.2;
    door.sensorCooldown = 3.8;
    this.locationSharingActive = true;
    if (this.exitedAtTime === null) this.exitedAtTime = this.time;

    const kind = isRestricted ? 'EXIT_BREACH' : 'DOOR_OPENED';
    const title = isRestricted
      ? `CRITICAL: ${door.name} (${door.id}) Triggered!`
      : `Door Sensor: ${door.name} (${door.id}) Opened`;
    const detail = isRestricted
      ? `${RESIDENT_PROFILE.name} sensor alert at restricted portal. Live location sharing active at (${this.x.toFixed(1)}m, ${this.z.toFixed(1)}m).`
      : `Door contact sensor ${door.id} opened. Current zone: ${this.currentRoom}. Live coordinates (${this.x.toFixed(1)}m, ${this.z.toFixed(1)}m) shared with nurses.`;

    this._pushNotification({
      kind,
      urgent: isRestricted,
      doorId: door.id,
      doorName: door.name,
      room: this.currentRoom,
      title,
      detail,
      reason,
      coords: { x: Number(this.x.toFixed(2)), z: Number(this.z.toFixed(2)) },
    });
    return door;
  }

  /**
   * Hardware Telemetry Bridge Hook for upcoming Wear OS Smartwatch + ESP32/BLE Door Sensors
   */
  injectHardwarePacket(packet = {}) {
    this.hardwareFeedActive = true;
    this.hardwareLastPacketAt = this.time;
    if (typeof packet.x === 'number' && typeof packet.z === 'number') {
      this.x = packet.x;
      this.z = packet.z;
    }
    if (typeof packet.strideCV === 'number') this.strideCV = packet.strideCV;
    if (typeof packet.rmsJerk === 'number') this.rmsJerk = packet.rmsJerk;
    if (packet.doorId && (packet.doorState === 'OPEN' || packet.doorState === 'BREACHED')) {
      this.triggerDoorSensor(packet.doorId, 'HARDWARE_PACKET');
    }
    this._evaluateDoorSensors(0.016);
    this._evaluateHazardsAndPrediction();
  }

  _evaluateDoorSensors(dt) {
    // 1. Update open/close door hinge animations & cooldowns
    for (const door of this.doors) {
      if (door.sensorCooldown > 0) door.sensorCooldown -= dt;
      if (door.openHoldTimer > 0) {
        door.openHoldTimer -= dt;
        door.openAmount = Math.min(1, door.openAmount + dt * 4.8);
      } else {
        door.openAmount = Math.max(0, door.openAmount - dt * 3.2);
        if (door.openAmount <= 0.02 && door.sensorState !== 'CLOSED') {
          door.sensorState = 'CLOSED';
        }
      }

      // Check proximity trigger when resident approaches/crosses doorway (latched so standing at door doesn't spam)
      const dist = Math.hypot(this.x - door.x, this.z - door.z);
      const triggerRadius = door.state === 'PERMITTED' ? 1.15 : 1.05;
      if (dist > triggerRadius + 0.55) {
        door._residentInZone = false;
      }

      // Keep door visibly held open while resident remains right at threshold (without duplicate toast spam)
      if (dist <= triggerRadius && !this.redirectActive) {
        door.openHoldTimer = Math.max(door.openHoldTimer, 0.6);
      }

      if (dist <= triggerRadius && !door._residentInZone && door.sensorCooldown <= 0 && !this.redirectActive) {
        door._residentInZone = true;
        door.sensorCooldown = 4.0;
        door.openHoldTimer = 3.2;
        const isRestricted = door.state === 'RESTRICTED';
        door.sensorState = isRestricted ? 'BREACHED' : 'OPEN';
        this.locationSharingActive = true;

        if (isRestricted) {
          this._pushNotification({
            kind: 'EXIT_BREACH',
            urgent: true,
            doorId: door.id,
            doorName: door.name,
            room: this.currentRoom,
            title: `EXIT ALERT: ${door.name} (${door.id}) Opened`,
            detail: `${RESIDENT_PROFILE.name} reached restricted exit ${door.id}. Live location (${this.x.toFixed(1)}m, ${this.z.toFixed(1)}m) broadcast to caregivers!`,
            coords: { x: Number(this.x.toFixed(2)), z: Number(this.z.toFixed(2)) },
          });
        } else {
          this._pushNotification({
            kind: 'DOOR_OPENED',
            urgent: false,
            doorId: door.id,
            doorName: door.name,
            room: this.currentRoom,
            title: `Door Opened: ${door.name} (${door.id})`,
            detail: `Door reed sensor triggered as ${RESIDENT_PROFILE.name} crossed threshold. Live location tracking active.`,
            coords: { x: Number(this.x.toFixed(2)), z: Number(this.z.toFixed(2)) },
          });
        }
      }
    }

    // 2. Detect room-leave transition (e.g. Room 101 -> Corridor / Hallway)
    const detected = this._detectRoomAt(this.x, this.z);
    if (detected !== this.currentRoom) {
      this.previousRoom = this.currentRoom;
      this.currentRoom = detected;

      const leftHomeRoom =
        this.previousRoom === this.homeRoom && detected !== this.homeRoom;
      if (leftHomeRoom) {
        this.locationSharingActive = true;
        this.exitedAtTime = this.time;
        this._pushNotification({
          kind: 'ROOM_EXIT',
          urgent: false,
          doorId: null,
          doorName: this.previousRoom,
          room: this.currentRoom,
          title: `Resident Left ${this.previousRoom}`,
          detail: `${RESIDENT_PROFILE.name} exited ${this.previousRoom} into ${this.currentRoom}. Live smartwatch location sharing ON.`,
          coords: { x: Number(this.x.toFixed(2)), z: Number(this.z.toFixed(2)) },
        });
      }
    }
  }

  setSundowning(enabled) {
    this.sundowning = enabled;
    const patio = this.doors.find((d) => d.id === 'EXIT-C' || d.id === 'EXIT-PATIO');
    if (patio) {
      patio.state = enabled ? 'RESTRICTED' : 'MONITORED';
      this.saveBlueprint();
    }
  }

  cycleDoorState(doorId) {
    const order = ['RESTRICTED', 'MONITORED', 'PERMITTED'];
    const door = this.doors.find((d) => d.id === doorId);
    if (!door) return null;
    const nextIdx = (order.indexOf(door.state) + 1) % order.length;
    door.state = order[nextIdx];
    this.saveBlueprint();
    if (this.scenario === 'exit_seeking' || this.scenario === 'room_exit') {
      this._planScenarioRoute();
    }
    return door;
  }

  addCustomZone(x1, z1, x2, z2) {
    const halfW = (this.blueprint.width || 24) / 2 - 0.2;
    const halfD = (this.blueprint.depth || 16) / 2 - 0.2;
    const xMin = Math.max(-halfW, Math.min(x1, x2));
    const xMax = Math.min(halfW, Math.max(x1, x2));
    const zMin = Math.max(-halfD, Math.min(z1, z2));
    const zMax = Math.min(halfD, Math.max(z1, z2));
    if (xMax - xMin < 0.8 || zMax - zMin < 0.8) return null;
    const zone = {
      id: `ZONE-${this.customZones.length + 1}`,
      name: `Custom Restricted Zone #${this.customZones.length + 1}`,
      xMin,
      xMax,
      zMin,
      zMax,
      polygon: [
        { x: xMin, z: zMin },
        { x: xMax, z: zMin },
        { x: xMax, z: zMax },
        { x: xMin, z: zMax },
      ],
    };
    this.customZones.push(zone);
    this.saveBlueprint();
    return zone;
  }

  clearCustomZones() {
    this.blueprint.customZones = [];
    this.saveBlueprint();
  }

  triggerRedirect() {
    this.redirectActive = true;
    this.redirectTimer = 0;
    const safeDest = this.navGrid.findSafeDestination(this.x, this.z);
    this.routeWaypoints = this.navGrid.findPath(this.x, this.z, safeDest.x, safeDest.z);
    this.waypointIndex = 0;
  }

  interceptResident() {
    this.redirectActive = false;
    this.activeTier = 0;
    this.setScenario('direct');
  }

  _moveToward(tx, tz, targetSpeed, dt, jitter = 0) {
    const dx = tx - this.x;
    const dz = tz - this.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.14) {
      return true;
    }
    const desiredVx = (dx / dist) * targetSpeed + (Math.random() - 0.5) * jitter;
    const desiredVz = (dz / dist) * targetSpeed + (Math.random() - 0.5) * jitter;
    const prevVx = this.vx;
    const prevVz = this.vz;
    const blend = Math.min(1, dt * 5.0);
    this.vx += (desiredVx - this.vx) * blend;
    this.vz += (desiredVz - this.vz) * blend;
    this.ax = (this.vx - prevVx) / Math.max(dt, 1e-3);
    this.az = (this.vz - prevVz) / Math.max(dt, 1e-3);

    const next = this.navGrid.resolveWallCollision(this.x + this.vx * dt, this.z + this.vz * dt);
    this.x = next.x;
    this.z = next.z;
    return false;
  }

  _updateKinematics(dt) {
    if (this.hardwareFeedActive && this.time - this.hardwareLastPacketAt < 5.0) {
      return;
    }

    if (this.redirectActive) {
      this.redirectTimer += dt;
      const wp = this.routeWaypoints[Math.min(this.waypointIndex, Math.max(0, this.routeWaypoints.length - 1))];
      if (wp && this._moveToward(wp.x, wp.z, 0.68, dt, 0.03)) {
        if (this.waypointIndex < this.routeWaypoints.length - 1) {
          this.waypointIndex++;
        } else {
          this.vx *= 0.85;
          this.vz *= 0.85;
        }
      }
      if (this.redirectTimer > 11) {
        this.redirectActive = false;
        this.setScenario('direct');
      }
      return;
    }

    // Room-Exit scenario pauses calmly inside bedroom for first 1.6s so observer sees STANDBY -> DOOR OPEN -> EXIT
    if (this.scenario === 'room_exit' && this.phaseTime < 1.6) {
      this.vx *= 0.7;
      this.vz *= 0.7;
      return;
    }

    if (this.routeWaypoints.length === 0) {
      this._planScenarioRoute();
    }

    const wp = this.routeWaypoints[Math.min(this.waypointIndex, Math.max(0, this.routeWaypoints.length - 1))];
    if (!wp) return;

    if (this.scenario === 'direct') {
      if (this._moveToward(wp.x, wp.z, 0.74, dt, 0.02)) {
        this.waypointIndex = (this.waypointIndex + 1) % this.routeWaypoints.length;
      }
    } else if (this.scenario === 'pacing') {
      const arrived = this._moveToward(wp.x, wp.z, 0.92, dt, 0.04);
      for (const d of this.doors) {
        if (d.state !== 'PERMITTED' && Math.hypot(this.x - d.x, this.z - d.z) < 2.8 && this.pacingPassCooldown <= 0) {
          this.legacyFalseAlarms += 1;
          this.pacingPassCooldown = 2.6;
          break;
        }
      }
      if (arrived) {
        this.waypointIndex = (this.waypointIndex + 1) % this.routeWaypoints.length;
      }
    } else if (this.scenario === 'lapping') {
      if (this._moveToward(wp.x, wp.z, 0.85, dt, 0.03)) {
        this.waypointIndex = (this.waypointIndex + 1) % this.routeWaypoints.length;
      }
    } else if (this.scenario === 'random') {
      if (this._moveToward(wp.x, wp.z, 0.7, dt, 0.24)) {
        if (this.waypointIndex < this.routeWaypoints.length - 1) {
          this.waypointIndex++;
        } else {
          this._planScenarioRoute();
        }
      }
    } else if (this.scenario === 'exit_seeking' || this.scenario === 'room_exit') {
      const speedTarget =
        this.scenario === 'room_exit' && this.currentRoom === this.homeRoom
          ? 0.85
          : this.waypointIndex >= Math.max(1, this.routeWaypoints.length - 2)
            ? 1.12
            : 0.92;
      const arrived = this._moveToward(wp.x, wp.z, speedTarget, dt, 0.05);
      if (arrived) {
        if (this.waypointIndex < this.routeWaypoints.length - 1) {
          this.waypointIndex++;
        } else {
          this.vx *= 0.84;
          this.vz *= 0.84;
          if (this.phaseTime > 22) {
            this.setScenario(this.scenario);
          }
        }
      }
    }
  }

  _updateSpatialEntropy() {
    const w = this.blueprint.width || 24;
    const d = this.blueprint.depth || 16;
    const cols = Math.max(1, Math.ceil(w));
    const rows = Math.max(1, Math.ceil(d));
    const col = Math.max(0, Math.min(cols - 1, Math.floor(this.x + w / 2)));
    const row = Math.max(0, Math.min(rows - 1, Math.floor(this.z + d / 2)));
    const key = `${col},${row}`;

    this.visitHistory.push({ key, t: this.time });
    this.cellVisits.set(key, (this.cellVisits.get(key) || 0) + 1);

    const cutoff = this.time - 45;
    while (this.visitHistory.length > 0 && this.visitHistory[0].t < cutoff) {
      const old = this.visitHistory.shift();
      const count = this.cellVisits.get(old.key) || 0;
      if (count <= 1) this.cellVisits.delete(old.key);
      else this.cellVisits.set(old.key, count - 1);
    }

    const total = this.visitHistory.length;
    if (total <= 1) {
      this.spatialEntropy = 0.5;
      return;
    }

    let h = 0;
    for (const count of this.cellVisits.values()) {
      const p = count / total;
      if (p > 0) h -= p * Math.log2(p);
    }
    this.spatialEntropy = Number(h.toFixed(2));
  }

  _evaluateGaitMetrics() {
    if (this.hardwareFeedActive && this.time - this.hardwareLastPacketAt < 5.0) return;

    const wave = Math.sin(this.time * 2.4) * 0.6 + Math.cos(this.time * 4.1) * 0.4;
    if (this.redirectActive) {
      this.strideCV = 4.6 + wave * 0.4;
      this.rmsJerk = 11.2 + wave * 1.1;
      return;
    }
    switch (this.scenario) {
      case 'room_exit':
        if (this.phaseTime < 1.6) {
          this.strideCV = 3.2 + wave * 0.25;
          this.rmsJerk = 7.4 + wave * 0.5;
        } else if (this.currentRoom === this.homeRoom) {
          this.strideCV = 7.8 + wave * 0.7;
          this.rmsJerk = 16.5 + wave * 1.5;
        } else {
          this.strideCV = 13.6 + wave * 1.0;
          this.rmsJerk = 27.9 + wave * 2.6;
        }
        break;
      case 'direct':
        this.strideCV = 3.5 + wave * 0.35;
        this.rmsJerk = 9.8 + wave * 0.9;
        break;
      case 'pacing':
        this.strideCV = 8.4 + wave * 0.9;
        this.rmsJerk = 17.6 + wave * 2.1;
        break;
      case 'lapping':
        this.strideCV = 6.2 + wave * 0.6;
        this.rmsJerk = 13.4 + wave * 1.4;
        break;
      case 'random':
        this.strideCV = 9.8 + wave * 1.2;
        this.rmsJerk = 19.2 + wave * 2.4;
        break;
      case 'exit_seeking': {
        const nearDoorBoost = this.targetHazard && this.targetHazard.dist < 3.0 ? 3.2 : 0;
        this.strideCV = 13.8 + nearDoorBoost * 0.4 + wave * 1.1;
        this.rmsJerk = 27.5 + nearDoorBoost * 2.5 + wave * 3.1;
        break;
      }
      default:
        this.strideCV = 4.0;
        this.rmsJerk = 10.0;
    }
  }

  _evaluateHazardsAndPrediction() {
    this.speed = Math.hypot(this.vx, this.vz);
    if (this.speed > 0.08) {
      this.heading = Math.atan2(this.vz, this.vx);
    }

    const dtInterveneScale = 2.6;
    const accelMag = Math.min(1.2, Math.hypot(this.ax, this.az));
    this.dynamicBuffer = 1.4 + this.speed * dtInterveneScale + 0.5 * accelMag * 0.8;

    const hazards = [];

    for (const door of this.doors) {
      if (door.state === 'PERMITTED') continue;
      const ux = door.x - this.x;
      const uz = door.z - this.z;
      const dist = Math.hypot(ux, uz);
      let cosPhi = 0;
      if (this.speed > 0.08 && dist > 0.05) {
        cosPhi = (this.vx * ux + this.vz * uz) / (this.speed * dist);
      }
      const phiDeg = (Math.acos(Math.max(-1, Math.min(1, cosPhi))) * 180) / Math.PI;
      const projectedVel = this.speed * Math.max(0.01, cosPhi);
      const atDoorThreshold = dist <= 1.35 && !this.redirectActive;
      const ttrSeconds = atDoorThreshold
        ? 0
        : cosPhi > 0.5 && this.speed > 0.15
          ? (dist / projectedVel) * 4.2
          : null;

      hazards.push({
        id: door.id,
        name: door.name,
        kind: 'door',
        state: door.state,
        sensorState: door.sensorState,
        atThreshold: atDoorThreshold,
        x: door.x,
        z: door.z,
        dist,
        cosPhi,
        phiDeg,
        ttrSeconds,
      });
    }

    const rectHazards = [
      ...this.customZones.map((z) => ({ ...z, kind: 'custom_zone' })),
      ...(this.blueprint.rooms || [])
        .filter((r) => r.type === 'RESTRICTED')
        .map((r) => ({
          ...r,
          kind: 'restricted_room',
          polygon: [
            { x: r.xMin, z: r.zMin },
            { x: r.xMax, z: r.zMin },
            { x: r.xMax, z: r.zMax },
            { x: r.xMin, z: r.zMax },
          ],
        })),
    ];

    for (const zone of rectHazards) {
      const cx = (zone.xMin + zone.xMax) / 2;
      const cz = (zone.zMin + zone.zMax) / 2;
      const dist = distanceToRect(this.x, this.z, zone);
      const inside = pointInPolygon(this.x, this.z, zone.polygon);
      const ux = cx - this.x;
      const uz = cz - this.z;
      const centerDist = Math.hypot(ux, uz);
      let cosPhi = 0;
      if (this.speed > 0.08 && centerDist > 0.05) {
        cosPhi = (this.vx * ux + this.vz * uz) / (this.speed * centerDist);
      }
      const phiDeg = (Math.acos(Math.max(-1, Math.min(1, cosPhi))) * 180) / Math.PI;
      const projectedVel = this.speed * Math.max(0.01, cosPhi);
      const ttrSeconds = inside
        ? 0
        : cosPhi > 0.5 && this.speed > 0.15
          ? (dist / projectedVel) * 4.2
          : null;

      hazards.push({
        id: zone.id,
        name: zone.name,
        kind: zone.kind,
        state: 'RESTRICTED',
        x: cx,
        z: cz,
        dist,
        inside,
        cosPhi,
        phiDeg,
        ttrSeconds,
      });
    }

    let bestHazard = null;
    let bestThreat = -1;
    for (const h of hazards) {
      const stateWeight = h.state === 'RESTRICTED' ? 1.0 : 0.65;
      const dirWeight = Math.max(0, h.cosPhi);
      const proxWeight = Math.max(0, 1 - h.dist / 16);
      const insideBonus = h.inside || (h.atThreshold && h.state === 'RESTRICTED') ? 2.0 : 0;
      const threat = stateWeight * (dirWeight * 0.6 + proxWeight * 0.4) + insideBonus;
      if (threat > bestThreat) {
        bestThreat = threat;
        bestHazard = h;
      }
    }

    this.targetHazard = bestHazard;
    this.cosineAlignment = bestHazard ? Math.max(0, bestHazard.cosPhi) : 0;
    this.phiDeg = bestHazard ? bestHazard.phiDeg : 90;
    this.timeToBreach =
      bestHazard && bestHazard.ttrSeconds !== null
        ? Math.min(90, Math.round(bestHazard.ttrSeconds))
        : null;

    const pBreach =
      bestHazard && (bestHazard.inside || (bestHazard.atThreshold && bestHazard.state === 'RESTRICTED'))
        ? 1.0
        : this.timeToBreach !== null && this.timeToBreach <= 50
          ? Math.max(0, Math.min(1, 1 - this.timeToBreach / 55))
          : 0.05;

    const dirAlign =
      bestHazard && bestHazard.atThreshold && bestHazard.state === 'RESTRICTED'
        ? 1.0
        : bestHazard && bestHazard.phiDeg <= 35 && bestHazard.state === 'RESTRICTED'
          ? this.cosineAlignment
          : bestHazard && bestHazard.phiDeg <= 35
            ? this.cosineAlignment * 0.55
            : 0.05;

    const agitationNorm = Math.min(1, Math.max(0, (this.strideCV - 3) / 14));
    const sundownFactor = this.sundowning ? 1.0 : 0.25;

    let rawRisk =
      0.42 * pBreach +
      0.26 * dirAlign +
      0.20 * agitationNorm +
      0.12 * sundownFactor;

    if (this.redirectActive) rawRisk = Math.min(rawRisk, 0.28);
    if (this.scenario === 'pacing') rawRisk = Math.min(rawRisk, 0.34);

    this.riskScore = Number(Math.max(0.05, Math.min(0.99, rawRisk)).toFixed(2));

    if (this.riskScore >= 0.72 || (bestHazard && bestHazard.inside)) {
      this.triageTier = 'LEVEL_3_URGENT_EGRESS_INTENT';
      this.activeTier = 3;
    } else if (this.riskScore >= 0.52) {
      this.triageTier = 'LEVEL_2_PREVENTIVE_REDIRECT';
      this.activeTier = 2;
    } else if (this.riskScore >= 0.38) {
      this.triageTier = 'LEVEL_1_EARLY_CAUTION';
      this.activeTier = 1;
    } else {
      this.triageTier = 'LEVEL_0_NOMINAL';
      this.activeTier = 0;
    }

    this.predictedPath = [];
    const dirX = this.speed > 0.05 ? this.vx / this.speed : Math.cos(this.heading);
    const dirZ = this.speed > 0.05 ? this.vz / this.speed : Math.sin(this.heading);
    const stepLen = Math.max(0.3, this.speed * 0.65);
    const halfW = (this.blueprint.width || 24) / 2 - 0.2;
    const halfD = (this.blueprint.depth || 16) / 2 - 0.2;

    for (let i = 0; i <= 10; i++) {
      const px = Math.max(-halfW, Math.min(halfW, this.x + dirX * stepLen * i));
      const pz = Math.max(-halfD, Math.min(halfD, this.z + dirZ * stepLen * i));
      const radius = 0.2 + i * 0.075;
      this.predictedPath.push({ x: px, z: pz, radius });
    }
  }

  getLLMTriagePayload() {
    const hazardName = this.targetHazard ? this.targetHazard.name : 'Central Wing Corridor';
    const leadSec = this.timeToBreach !== null ? this.timeToBreach : 0;

    if (this.redirectActive) {
      return {
        triage_tier: 'LEVEL_1_RESOLVED_REDIRECT',
        lead_time_seconds: 0,
        target_hazard: 'Safe Lounge Area',
        current_room: this.currentRoom,
        location_sharing: this.locationSharingActive,
        clinical_summary:
          'Tier 1/2 acoustic and circadian lighting cues engaged. Resident Eleanor Vance paused near perimeter and is returning calmly toward the designated Safe Area.',
        recommended_action:
          'Continue passive monitoring. No emergency nurse dispatch required.',
        de_escalation_script:
          'Praise warmly on arrival: "Wonderful seeing you here, Eleanor—classical piano is starting now."',
        trigger_conversational_ai: true,
      };
    }

    if (this.scenario === 'pacing') {
      return {
        triage_tier: 'LEVEL_0_FALSE_ALARM_SUPPRESSED',
        lead_time_seconds: 0,
        target_hazard: `${hazardName} (Parallel Transit)`,
        current_room: this.currentRoom,
        location_sharing: this.locationSharingActive,
        clinical_summary: `Resident pacing laterally at ${this.speed.toFixed(2)} m/s (heading offset φ = ${Math.round(this.phiDeg)}°). Legacy perimeter sensors triggered ${this.legacyFalseAlarms} false alarms; WanderGuard suppressed alert via directional cone rejection.`,
        recommended_action:
          'Suppress acoustic nurse buzzer. Log motor agitation trend to daily CMAI summary.',
        de_escalation_script:
          'If pacing continues >15 min, offer seated hydration or sensory activity.',
        trigger_conversational_ai: false,
      };
    }

    if (this.activeTier >= 3) {
      const isInside = Boolean(this.targetHazard && this.targetHazard.inside);
      const isAtDoor = Boolean(this.targetHazard && this.targetHazard.atThreshold);
      return {
        triage_tier: this.triageTier,
        lead_time_seconds: isInside || isAtDoor ? 0 : leadSec || 34,
        target_hazard: hazardName,
        current_room: this.currentRoom,
        location_sharing: this.locationSharingActive,
        clinical_summary: isInside
          ? `PERIMETER ALERT: Eleanor Vance has entered restricted zone "${hazardName}" (Stride CV ${this.strideCV.toFixed(1)}%, RMS Jerk ${this.rmsJerk.toFixed(1)} m/s³).`
          : isAtDoor
            ? `DOOR THRESHOLD ALERT: Eleanor Vance is directly at "${hazardName}" with elevated wrist jerk (${this.rmsJerk.toFixed(1)} m/s³). Live location sharing active.`
            : `Eleanor Vance exhibits elevated stride variability (${this.strideCV.toFixed(1)}%) and high wrist jerk (${this.rmsJerk.toFixed(1)} m/s³) aligned toward ${hazardName} (cos φ = ${this.cosineAlignment.toFixed(2)}). Estimated breach in ${leadSec || 34}s.`,
        recommended_action: isInside || isAtDoor
          ? `Tier 1 voice + Tier 2 optical cues active. Dispatch Nurse Sarah to ${hazardName} immediately for calm redirection.`
          : `Tier 1 voice + Tier 2 optical floor grid active. Dispatch Nurse Sarah to intercept smoothly before threshold.`,
        de_escalation_script:
          '"Hi Eleanor, Nurse Sarah made fresh tea in the parlor and your favorite piano piece is playing. Let’s walk back together."',
        trigger_conversational_ai: true,
      };
    }

    if (this.activeTier === 2) {
      return {
        triage_tier: this.triageTier,
        lead_time_seconds: leadSec || 42,
        target_hazard: hazardName,
        current_room: this.currentRoom,
        location_sharing: this.locationSharingActive,
        clinical_summary: `Resident trajectory converging toward ${hazardName} during ${this.sundowning ? 'sundowning window' : 'daytime hours'}. Risk index S_risk = ${this.riskScore.toFixed(2)}.`,
        recommended_action:
          'Activate Tier 1 Smartwatch Simulated Presence prompt & Tier 2 corridor circadian dimming.',
        de_escalation_script:
          'Prepare gentle verbal redirection using parlor music anchor; avoid physical blocking.',
        trigger_conversational_ai: true,
      };
    }

    return {
      triage_tier: 'LEVEL_0_NOMINAL',
      lead_time_seconds: 0,
      target_hazard: 'None (Inside Safe Zone)',
      current_room: this.currentRoom,
      location_sharing: this.locationSharingActive,
      clinical_summary: `Resident in ${this.currentRoom} (Spatial Entropy H = ${this.spatialEntropy.toFixed(2)}, Stride CV = ${this.strideCV.toFixed(1)}%). ${this.locationSharingActive ? 'Live location sharing active.' : 'Room privacy standby active.'}`,
      recommended_action: 'Maintain passive 25 Hz IMU + BLE 5.2 AoA fusion.',
      de_escalation_script: 'No intervention needed.',
      trigger_conversational_ai: false,
    };
  }

  step(rawDt) {
    if (this.paused) return;
    const dt = Math.min(0.05, rawDt) * this.simSpeed;
    this.time += dt;
    this.phaseTime += dt;
    if (this.pacingPassCooldown > 0) this.pacingPassCooldown -= dt;

    this._updateKinematics(dt);
    this._evaluateDoorSensors(dt);
    this._updateSpatialEntropy();
    this._evaluateHazardsAndPrediction();
    this._evaluateGaitMetrics();

    if (
      this.trail.length === 0 ||
      Math.hypot(this.x - this.trail[this.trail.length - 1].x, this.z - this.trail[this.trail.length - 1].z) > 0.16
    ) {
      this.trail.push({ x: this.x, z: this.z });
      if (this.trail.length > 160) this.trail.shift();
    }
  }
}
