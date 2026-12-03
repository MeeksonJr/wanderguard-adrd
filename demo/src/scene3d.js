import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { carveWallSegments } from './floorplan.js';

const STATE_COLORS = {
  RESTRICTED: 0xf43f5e,
  MONITORED: 0xf59e0b,
  PERMITTED: 0x10b981,
};

const ROOM_COLORS = {
  SAFE: 0x10b981,
  CAUTION: 0xf59e0b,
  RESTRICTED: 0xf43f5e,
};

export class Scene3D {
  constructor(container, sim, callbacks = {}) {
    this.container = container;
    this.sim = sim;
    this.callbacks = callbacks;

    this.viewMode = '3D';
    this.drawMode = false;
    this.showEntropy = true;
    this.showRF = true;

    this.cameraLerp = {
      active: false,
      targetPos: new THREE.Vector3(0, 17.5, 16.5),
      targetLook: new THREE.Vector3(0, 0, 0),
    };

    this.drawStart = null;
    this.pointerDownPos = { x: 0, y: 0 };

    this._initScene();
    this._buildAvatarAndForecast();
    this._buildTier2Effects();
    this.rebuildFromBlueprint();
    this._bindEvents();
  }

  _initScene() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x090f1d);
    this.scene.fog = new THREE.FogExp2(0x090f1d, 0.011);

    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;

    this.camera = new THREE.PerspectiveCamera(46, w / h, 0.1, 140);
    this.camera.position.set(0, 17.5, 16.5);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.container.appendChild(this.renderer.domElement);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.07;
    this.controls.maxPolarAngle = Math.PI * 0.46;
    this.controls.minDistance = 6;
    this.controls.maxDistance = 42;
    this.controls.touches = {
      ONE: THREE.TOUCH.ROTATE,
      TWO: THREE.TOUCH.DOLLY_PAN,
    };

    this.ambientLight = new THREE.AmbientLight(0xcbd5e1, 0.58);
    this.scene.add(this.ambientLight);

    this.mainDirLight = new THREE.DirectionalLight(0xe2e8f0, 0.88);
    this.mainDirLight.position.set(10, 22, 12);
    this.mainDirLight.castShadow = true;
    this.mainDirLight.shadow.mapSize.width = 1024;
    this.mainDirLight.shadow.mapSize.height = 1024;
    this.mainDirLight.shadow.camera.near = 2;
    this.mainDirLight.shadow.camera.far = 52;
    const d = 18;
    this.mainDirLight.shadow.camera.left = -d;
    this.mainDirLight.shadow.camera.right = d;
    this.mainDirLight.shadow.camera.top = d;
    this.mainDirLight.shadow.camera.bottom = -d;
    this.scene.add(this.mainDirLight);

    this.loungeLight = new THREE.PointLight(0xfef08a, 1.4, 15, 1.4);
    this.loungeLight.position.set(0, 3.4, 0);
    this.scene.add(this.loungeLight);

    this.corridorLight = new THREE.PointLight(0x93c5fd, 1.1, 15, 1.5);
    this.corridorLight.position.set(0, 3.2, -5.8);
    this.scene.add(this.corridorLight);

    // Dynamic groups rebuilt whenever 2D Blueprint changes
    this.facilityGroup = new THREE.Group();
    this.rfGroup = new THREE.Group();
    this.customZoneGroup = new THREE.Group();
    this.scene.add(this.facilityGroup, this.rfGroup, this.customZoneGroup);

    // Live draw preview mesh
    const prevMat = new THREE.MeshBasicMaterial({
      color: 0xf43f5e,
      transparent: true,
      opacity: 0.35,
      side: THREE.DoubleSide,
    });
    this.drawPreviewMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), prevMat);
    this.drawPreviewMesh.rotation.x = -Math.PI / 2;
    this.drawPreviewMesh.position.y = 0.04;
    this.drawPreviewMesh.visible = false;
    this.scene.add(this.drawPreviewMesh);
  }

  _disposeGroup(group) {
    while (group.children.length > 0) {
      const child = group.children.pop();
      this._disposeObject(child);
    }
  }

  _disposeObject(obj) {
    if (obj.children) {
      while (obj.children.length > 0) {
        const sub = obj.children.pop();
        this._disposeObject(sub);
      }
    }
    if (obj.geometry) obj.geometry.dispose();
    if (obj.material) {
      if (Array.isArray(obj.material)) {
        obj.material.forEach((m) => {
          if (m.map) m.map.dispose();
          m.dispose();
        });
      } else {
        if (obj.material.map) obj.material.map.dispose();
        obj.material.dispose();
      }
    }
  }

  _makeLabelSprite(text, bgColor = 'rgba(15, 23, 42, 0.85)', textColor = '#E2E8F0', scale = 2.6) {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = bgColor;
    ctx.beginPath();
    ctx.roundRect(10, 18, 492, 92, 20);
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
    ctx.stroke();

    ctx.fillStyle = textColor;
    ctx.font = 'bold 34px Roboto, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 256, 65);

    const tex = new THREE.CanvasTexture(canvas);
    tex.needsUpdate = true;
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(scale, scale * 0.25, 1);
    return { sprite, canvas, ctx, tex };
  }

  /**
   * 2D-to-3D Extrusion Compiler:
   * Dynamically converts the unified Blueprint (rooms, walls, doors, furniture, RF anchors) into 3D meshes.
   */
  rebuildFromBlueprint() {
    const bp = this.sim.blueprint;
    const w = bp.width || 24;
    const d = bp.depth || 16;

    this._disposeGroup(this.facilityGroup);
    this._disposeGroup(this.rfGroup);

    // 1. Floor slab & 1-meter grid
    const floorGeo = new THREE.PlaneGeometry(w + 0.8, d + 0.8);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x111a2e,
      roughness: 0.85,
      metalness: 0.12,
    });
    this.floorMesh = new THREE.Mesh(floorGeo, floorMat);
    this.floorMesh.rotation.x = -Math.PI / 2;
    this.floorMesh.receiveShadow = true;
    this.facilityGroup.add(this.floorMesh);

    const grid = new THREE.GridHelper(w, Math.max(4, Math.round(w)), 0x1e293b, 0x172236);
    grid.position.y = 0.01;
    grid.scale.z = d / w;
    this.facilityGroup.add(grid);

    // 2. Rooms / Zones
    for (const r of bp.rooms || []) {
      const rw = Math.max(0.4, r.xMax - r.xMin);
      const rd = Math.max(0.4, r.zMax - r.zMin);
      const color = ROOM_COLORS[r.type] || ROOM_COLORS.SAFE;
      const zoneMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(rw - 0.12, rd - 0.12),
        new THREE.MeshBasicMaterial({
          color,
          transparent: true,
          opacity: r.type === 'RESTRICTED' ? 0.22 : r.id === 'lounge' ? 0.15 : 0.09,
          side: THREE.DoubleSide,
        })
      );
      zoneMesh.rotation.x = -Math.PI / 2;
      zoneMesh.position.set((r.xMin + r.xMax) / 2, 0.015, (r.zMin + r.zMax) / 2);
      this.facilityGroup.add(zoneMesh);

      const labelObj = this._makeLabelSprite(r.name, 'rgba(15, 23, 42, 0.76)', '#CBD5E1', 3.1);
      labelObj.sprite.position.set((r.xMin + r.xMax) / 2, 0.25, (r.zMin + r.zMax) / 2);
      this.facilityGroup.add(labelObj.sprite);
    }

    // 3. Carved Architectural Walls (automatically splits around every placed door!)
    const carvedWalls = carveWallSegments(bp.walls || [], bp.doors || []);
    const wallMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.55,
      metalness: 0.2,
      transparent: true,
      opacity: 0.78,
    });
    const wallHeight = 2.1;
    const wallThick = 0.16;

    for (const wall of carvedWalls) {
      const dx = wall.x2 - wall.x1;
      const dz = wall.z2 - wall.z1;
      const len = Math.hypot(dx, dz);
      if (len < 0.08) continue;
      const geo = new THREE.BoxGeometry(len + wallThick * 0.5, wallHeight, wallThick);
      const mesh = new THREE.Mesh(geo, wallMat);
      mesh.position.set((wall.x1 + wall.x2) / 2, wallHeight / 2, (wall.z1 + wall.z2) / 2);
      mesh.rotation.y = -Math.atan2(dz, dx);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.facilityGroup.add(mesh);
    }

    // 4. 3D Furniture Extrusion
    for (const f of bp.furniture || []) {
      const fGroup = this._createFurnitureMesh(f);
      fGroup.position.set(f.x, 0, f.z);
      fGroup.rotation.y = -(f.rotation || 0);
      this.facilityGroup.add(fGroup);
    }

    // 5. Interactive Door Portals
    this.doorMeshes = new Map();
    this.interactableMeshes = [];

    for (const door of bp.doors || []) {
      const group = new THREE.Group();
      group.position.set(door.x, 0, door.z);
      const angle =
        typeof door.angle === 'number'
          ? door.angle
          : door.orientation === 'vertical'
            ? Math.PI / 2
            : 0;
      group.rotation.y = -angle;

      const dw = door.width || 2.0;
      const halfSpan = dw / 2;
      const colorHex = STATE_COLORS[door.state] || 0xf43f5e;
      const frameMat = new THREE.MeshStandardMaterial({
        color: colorHex,
        emissive: colorHex,
        emissiveIntensity: 0.45,
        roughness: 0.3,
      });

      const leftPost = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.25, 0.24), frameMat);
      leftPost.position.set(-halfSpan, 1.125, 0);
      const rightPost = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.25, 0.24), frameMat);
      rightPost.position.set(halfSpan, 1.125, 0);
      const lintel = new THREE.Mesh(new THREE.BoxGeometry(dw + 0.2, 0.16, 0.24), frameMat);
      lintel.position.set(0, 2.2, 0);

      // Door Contact / Reed Sensor LED box mounted on top frame
      const sensorMat = new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x38bdf8,
        emissiveIntensity: 0.7,
      });
      const sensorBox = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.3), sensorMat);
      sensorBox.position.set(halfSpan - 0.25, 2.34, 0);

      // Hinged door leaf pivot at left jamb so physical door swings open on sensor trigger
      const doorLeafPivot = new THREE.Group();
      doorLeafPivot.position.set(-halfSpan, 0, 0);

      const panelMat = new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.3,
        side: THREE.DoubleSide,
      });
      const panel = new THREE.Mesh(new THREE.BoxGeometry(dw - 0.1, 2.1, 0.12), panelMat);
      panel.position.set(halfSpan, 1.05, 0);
      panel.userData = { doorId: door.id };
      doorLeafPivot.add(panel);

      const padMat = new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.24,
        side: THREE.DoubleSide,
      });
      const pad = new THREE.Mesh(new THREE.PlaneGeometry(dw + 0.3, 1.3), padMat);
      pad.rotation.x = -Math.PI / 2;
      pad.position.set(0, 0.025, 0);

      const labelObj = this._makeLabelSprite(
        `${door.id}: ${door.state}`,
        'rgba(15, 23, 42, 0.9)',
        '#FFFFFF',
        2.95
      );
      labelObj.sprite.position.set(0, 2.8, 0);

      group.add(leftPost, rightPost, lintel, sensorBox, doorLeafPivot, pad, labelObj.sprite);
      this.facilityGroup.add(group);
      this.interactableMeshes.push(panel);
      this.doorMeshes.set(door.id, {
        group,
        doorLeafPivot,
        frameMat,
        panelMat,
        padMat,
        sensorMat,
        labelObj,
        lastKey: '',
      });
    }

    // 6. Ceiling RF Anchors
    this.anchorRings = [];
    this.rfLines = [];
    const anchorMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.8,
    });

    for (const anc of bp.anchors || []) {
      const box = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.14, 12), anchorMat);
      box.position.set(anc.x, anc.y || 2.85, anc.z);
      this.rfGroup.add(box);

      const ringGeo = new THREE.RingGeometry(0.28, 0.36, 24);
      const ringMat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.55,
        side: THREE.DoubleSide,
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(anc.x, (anc.y || 2.85) - 0.05, anc.z);
      this.rfGroup.add(ring);
      this.anchorRings.push({ ring, mat: ringMat, phase: Math.random() * Math.PI * 2 });

      const lineGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(anc.x, anc.y || 2.85, anc.z),
        new THREE.Vector3(this.sim.x, 1.0, this.sim.z),
      ]);
      const lineMat = new THREE.LineBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.28,
      });
      const line = new THREE.Line(lineGeo, lineMat);
      this.rfGroup.add(line);
      this.rfLines.push({ line, anc });
    }

    // Position lounge & corridor lights sensibly relative to blueprint bounds
    this.loungeLight.position.set(0, 3.4, 0);
    this.corridorLight.position.set(0, 3.2, -d * 0.34);

    this.syncCustomZones();
    this.syncDoors();
  }

  _createFurnitureMesh(f) {
    const group = new THREE.Group();
    const w = f.w || 1.4;
    const d = f.d || 1.0;

    if (f.type === 'bed') {
      const frame = new THREE.Mesh(
        new THREE.BoxGeometry(w, 0.38, d),
        new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.7 })
      );
      frame.position.y = 0.19;
      frame.castShadow = true;
      const mattress = new THREE.Mesh(
        new THREE.BoxGeometry(w * 0.94, 0.14, d * 0.92),
        new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.85 })
      );
      mattress.position.y = 0.44;
      const pillow = new THREE.Mesh(
        new THREE.BoxGeometry(w * 0.22, 0.12, d * 0.7),
        new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.8 })
      );
      pillow.position.set(-w * 0.33, 0.54, 0);
      group.add(frame, mattress, pillow);
    } else if (f.type === 'chair') {
      const base = new THREE.Mesh(
        new THREE.BoxGeometry(w, 0.42, d),
        new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.65 })
      );
      base.position.y = 0.21;
      const back = new THREE.Mesh(
        new THREE.BoxGeometry(w, 0.52, d * 0.24),
        new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.65 })
      );
      back.position.set(0, 0.62, -d * 0.36);
      group.add(base, back);
    } else if (f.type === 'sofa') {
      const seat = new THREE.Mesh(
        new THREE.BoxGeometry(w, 0.42, d),
        new THREE.MeshStandardMaterial({ color: 0x312e81, roughness: 0.65 })
      );
      seat.position.y = 0.21;
      const back = new THREE.Mesh(
        new THREE.BoxGeometry(w, 0.5, d * 0.24),
        new THREE.MeshStandardMaterial({ color: 0x4338ca, roughness: 0.65 })
      );
      back.position.set(0, 0.6, -d * 0.36);
      group.add(seat, back);
    } else if (f.type === 'table') {
      const top = new THREE.Mesh(
        new THREE.CylinderGeometry(Math.min(w, d) / 2, Math.min(w, d) / 2, 0.08, 22),
        new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.5 })
      );
      top.position.y = 0.72;
      const leg = new THREE.Mesh(
        new THREE.CylinderGeometry(0.12, 0.22, 0.7, 14),
        new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6 })
      );
      leg.position.y = 0.35;
      group.add(top, leg);
    } else if (f.type === 'desk') {
      const desk = new THREE.Mesh(
        new THREE.BoxGeometry(w, 0.9, d),
        new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.5 })
      );
      desk.position.y = 0.45;
      desk.castShadow = true;
      const monitor = new THREE.Mesh(
        new THREE.BoxGeometry(0.7, 0.42, 0.06),
        new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.45 })
      );
      monitor.position.set(0, 1.15, 0);
      group.add(desk, monitor);
    } else if (f.type === 'piano') {
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(w, 0.95, d),
        new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.3, metalness: 0.35 })
      );
      body.position.y = 0.475;
      body.castShadow = true;
      const keys = new THREE.Mesh(
        new THREE.BoxGeometry(w * 0.88, 0.06, d * 0.25),
        new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 })
      );
      keys.position.set(0, 0.72, d * 0.45);
      group.add(body, keys);
    } else {
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(w, 0.6, d),
        new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.6 })
      );
      box.position.y = 0.3;
      group.add(box);
    }
    return group;
  }

  _buildAvatarAndForecast() {
    this.avatarGroup = new THREE.Group();

    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.45,
      metalness: 0.1,
    });
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.65, 8, 14), bodyMat);
    torso.position.y = 0.82;
    torso.castShadow = true;

    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 16, 16),
      new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.4 })
    );
    head.position.y = 1.46;
    head.castShadow = true;

    this.armPivot = new THREE.Group();
    this.armPivot.position.set(0.28, 1.12, 0);
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.36, 4, 8), bodyMat);
    arm.position.y = -0.18;

    this.watchMat = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x22d3ee,
      emissiveIntensity: 1.4,
    });
    const watch = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.078, 0.08, 14), this.watchMat);
    watch.position.y = -0.34;
    this.armPivot.add(arm, watch);

    this.avatarGroup.add(torso, head, this.armPivot);
    this.scene.add(this.avatarGroup);

    this.bufferMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
    });
    this.bufferRing = new THREE.Mesh(new THREE.RingGeometry(0.92, 1.0, 48), this.bufferMat);
    this.bufferRing.rotation.x = -Math.PI / 2;
    this.bufferRing.position.y = 0.03;
    this.scene.add(this.bufferRing);

    this.coneMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.2,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.exitCone = new THREE.Mesh(
      new THREE.CircleGeometry(1, 24, -Math.PI / 6, Math.PI / 3),
      this.coneMat
    );
    this.exitCone.rotation.x = -Math.PI / 2;
    this.exitCone.position.y = 0.028;
    this.scene.add(this.exitCone);

    this.trailMaxPoints = 180;
    const trailPositions = new Float32Array(this.trailMaxPoints * 3);
    this.trailGeo = new THREE.BufferGeometry();
    this.trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPositions, 3));
    this.trailLine = new THREE.Line(
      this.trailGeo,
      new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.72 })
    );
    this.scene.add(this.trailLine);

    this.predMeshes = [];
    for (let i = 0; i < 10; i++) {
      const m = new THREE.Mesh(
        new THREE.CircleGeometry(1, 20),
        new THREE.MeshBasicMaterial({
          color: 0xf59e0b,
          transparent: true,
          opacity: Math.max(0.12, 0.5 - i * 0.04),
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      m.rotation.x = -Math.PI / 2;
      m.position.y = 0.035;
      this.scene.add(m);
      this.predMeshes.push(m);
    }

    this.entropyGroup = new THREE.Group();
    this.entropyTiles = [];
    const tileGeo = new THREE.PlaneGeometry(0.92, 0.92);
    for (let i = 0; i < 64; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const tile = new THREE.Mesh(tileGeo, mat);
      tile.rotation.x = -Math.PI / 2;
      tile.position.y = 0.02;
      tile.visible = false;
      this.entropyGroup.add(tile);
      this.entropyTiles.push(tile);
    }
    this.scene.add(this.entropyGroup);
  }

  _buildTier2Effects() {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = '#090D16';
    const step = 32;
    for (let y = 0; y < 256; y += step) {
      for (let x = 0; x < 256; x += step) {
        if ((x / step + y / step) % 2 === 0) {
          ctx.fillRect(x, y, step, step);
        }
      }
    }
    const gridTex = new THREE.CanvasTexture(canvas);
    gridTex.wrapS = THREE.RepeatWrapping;
    gridTex.wrapT = THREE.RepeatWrapping;

    this.opticalBarrierMat = new THREE.MeshBasicMaterial({
      map: gridTex,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
    });
    this.opticalBarrierGroup = new THREE.Group();
    this.opticalBarrierMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.5), this.opticalBarrierMat);
    this.opticalBarrierMesh.rotation.x = -Math.PI / 2;
    this.opticalBarrierGroup.add(this.opticalBarrierMesh);
    this.opticalBarrierGroup.position.set(0, 0.045, -6.9);
    this.opticalBarrierGroup.visible = false;
    this.scene.add(this.opticalBarrierGroup);
  }

  _bindEvents() {
    this._onResize = () => {
      const w = this.container.clientWidth || window.innerWidth;
      const h = this.container.clientHeight || window.innerHeight;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
    };
    window.addEventListener('resize', this._onResize);

    this.raycaster = new THREE.Raycaster();
    this.pointerNDC = new THREE.Vector2();
    const dom = this.renderer.domElement;

    dom.addEventListener('pointerdown', (e) => {
      this.pointerDownPos = { x: e.clientX, y: e.clientY };
      if (this.drawMode) {
        const hit = this._raycastFloor(e);
        if (hit) {
          this.drawStart = hit;
          this.controls.enabled = false;
        }
      }
    });

    dom.addEventListener('pointermove', (e) => {
      if (this.drawMode && this.drawStart) {
        const hit = this._raycastFloor(e);
        if (hit) {
          this.drawPreviewMesh.visible = true;
          const cx = (this.drawStart.x + hit.x) / 2;
          const cz = (this.drawStart.z + hit.z) / 2;
          const w = Math.max(0.2, Math.abs(hit.x - this.drawStart.x));
          const d = Math.max(0.2, Math.abs(hit.z - this.drawStart.z));
          this.drawPreviewMesh.position.set(cx, 0.04, cz);
          this.drawPreviewMesh.scale.set(w, d, 1);
        }
      }
    });

    dom.addEventListener('pointerup', (e) => {
      if (this.drawMode && this.drawStart) {
        const hit = this._raycastFloor(e);
        this.drawPreviewMesh.visible = false;
        this.controls.enabled = true;
        if (hit) {
          const zone = this.sim.addCustomZone(this.drawStart.x, this.drawStart.z, hit.x, hit.z);
          if (zone) {
            this.syncCustomZones();
            if (this.callbacks.onCustomZoneAdded) this.callbacks.onCustomZoneAdded(zone);
          }
        }
        this.drawStart = null;
        return;
      }

      const distMoved = Math.hypot(e.clientX - this.pointerDownPos.x, e.clientY - this.pointerDownPos.y);
      if (distMoved < 6) {
        const rect = dom.getBoundingClientRect();
        this.pointerNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        this.pointerNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        this.raycaster.setFromCamera(this.pointerNDC, this.camera);
        const hits = this.raycaster.intersectObjects(this.interactableMeshes, false);
        if (hits.length > 0) {
          const doorId = hits[0].object.userData.doorId;
          const updated = this.sim.cycleDoorState(doorId);
          if (updated) {
            this.syncDoors();
            if (this.callbacks.onDoorToggled) this.callbacks.onDoorToggled(updated);
          }
        }
      }
    });
  }

  _raycastFloor(e) {
    if (!this.floorMesh) return null;
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointerNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointerNDC, this.camera);
    const hits = this.raycaster.intersectObject(this.floorMesh, false);
    return hits.length > 0 ? hits[0].point : null;
  }

  setViewMode(mode) {
    this.viewMode = mode;
    this.cameraLerp.active = true;
    const maxDim = Math.max(this.sim.blueprint.width || 24, (this.sim.blueprint.depth || 16) * 1.4);
    const scale = maxDim / 24;
    if (mode === '2D') {
      this.cameraLerp.targetPos.set(0, 29.5 * scale, 0.01);
      this.cameraLerp.targetLook.set(0, 0, 0);
      this.controls.enableRotate = false;
    } else {
      this.cameraLerp.targetPos.set(0, 17.5 * scale, 16.5 * scale);
      this.cameraLerp.targetLook.set(0, 0, 0);
      this.controls.enableRotate = true;
    }
  }

  setDrawMode(enabled) {
    this.drawMode = enabled;
    this.drawStart = null;
    this.drawPreviewMesh.visible = false;
    this.controls.enabled = true;
    this.renderer.domElement.style.cursor = enabled ? 'crosshair' : 'grab';
  }

  setShowEntropy(flag) {
    this.showEntropy = flag;
    this.entropyGroup.visible = flag;
  }

  setShowRF(flag) {
    this.showRF = flag;
    this.rfGroup.visible = flag;
  }

  syncDoors() {
    for (const door of this.sim.doors) {
      const obj = this.doorMeshes.get(door.id);
      if (!obj) continue;
      const sensorState = door.sensorState || 'CLOSED';
      const key = `${door.state}|${sensorState}`;
      if (obj.lastKey === key) continue;
      obj.lastKey = key;

      const colorHex = STATE_COLORS[door.state] || 0xf43f5e;
      obj.frameMat.color.setHex(colorHex);
      obj.frameMat.emissive.setHex(colorHex);
      obj.panelMat.color.setHex(colorHex);
      obj.padMat.color.setHex(colorHex);

      const sensorHex =
        sensorState === 'BREACHED' ? 0xf43f5e : sensorState === 'OPEN' ? 0xf59e0b : 0x38bdf8;
      obj.sensorMat.color.setHex(sensorHex);
      obj.sensorMat.emissive.setHex(sensorHex);

      const { ctx, tex } = obj.labelObj;
      ctx.clearRect(0, 0, 512, 128);
      ctx.fillStyle =
        sensorState === 'BREACHED'
          ? 'rgba(136, 19, 55, 0.94)'
          : sensorState === 'OPEN'
            ? 'rgba(120, 53, 15, 0.92)'
            : 'rgba(15, 23, 42, 0.9)';
      ctx.beginPath();
      ctx.roundRect(10, 18, 492, 92, 20);
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle =
        sensorState === 'BREACHED'
          ? '#F43F5E'
          : sensorState === 'OPEN'
            ? '#F59E0B'
            : door.state === 'RESTRICTED'
              ? '#F43F5E'
              : door.state === 'MONITORED'
                ? '#F59E0B'
                : '#10B981';
      ctx.stroke();

      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 30px Roboto, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const badgeText =
        sensorState === 'CLOSED' ? `${door.id}: ${door.state}` : `${door.id}: ${sensorState}!`;
      ctx.fillText(badgeText, 256, 65);
      tex.needsUpdate = true;
    }
  }

  syncCustomZones() {
    this._disposeGroup(this.customZoneGroup);

    for (const z of this.sim.customZones) {
      const w = z.xMax - z.xMin;
      const d = z.zMax - z.zMin;
      const cx = (z.xMin + z.xMax) / 2;
      const cz = (z.zMin + z.zMax) / 2;

      const plane = new THREE.Mesh(
        new THREE.PlaneGeometry(w, d),
        new THREE.MeshBasicMaterial({
          color: 0xf43f5e,
          transparent: true,
          opacity: 0.28,
          side: THREE.DoubleSide,
        })
      );
      plane.rotation.x = -Math.PI / 2;
      plane.position.set(cx, 0.032, cz);

      const border = new THREE.LineLoop(
        new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(z.xMin, 0.05, z.zMin),
          new THREE.Vector3(z.xMax, 0.05, z.zMin),
          new THREE.Vector3(z.xMax, 0.05, z.zMax),
          new THREE.Vector3(z.xMin, 0.05, z.zMax),
        ]),
        new THREE.LineBasicMaterial({ color: 0xf43f5e })
      );

      this.customZoneGroup.add(plane, border);
    }
  }

  update(nowSec) {
    if (this.cameraLerp.active) {
      this.camera.position.lerp(this.cameraLerp.targetPos, 0.1);
      this.controls.target.lerp(this.cameraLerp.targetLook, 0.1);
      if (this.camera.position.distanceTo(this.cameraLerp.targetPos) < 0.08) {
        this.cameraLerp.active = false;
      }
    }
    this.controls.update();

    this.avatarGroup.position.set(this.sim.x, 0, this.sim.z);
    this.avatarGroup.rotation.y = -this.sim.heading + Math.PI / 2;

    const walkAmp = Math.min(1, this.sim.speed * 1.1);
    const gaitFreq = nowSec * 6.5;
    this.avatarGroup.position.y = Math.abs(Math.sin(gaitFreq)) * 0.045 * walkAmp;
    this.armPivot.rotation.x = Math.sin(gaitFreq) * 0.45 * walkAmp;

    const alertColor =
      this.sim.activeTier >= 3 ? 0xf43f5e : this.sim.activeTier === 2 ? 0xf59e0b : 0x38bdf8;
    this.watchMat.color.setHex(alertColor);
    this.watchMat.emissive.setHex(alertColor);
    this.watchMat.emissiveIntensity = 1.0 + 0.6 * Math.sin(nowSec * 6);

    const bufScale = Math.max(1.0, Math.min(4.8, this.sim.dynamicBuffer * 0.65));
    this.bufferRing.position.set(this.sim.x, 0.03, this.sim.z);
    this.bufferRing.scale.set(bufScale, bufScale, 1);
    this.bufferMat.color.setHex(alertColor);

    const coneLen = Math.max(1.8, Math.min(5.2, 1.5 + this.sim.speed * 2.6));
    this.exitCone.position.set(this.sim.x, 0.028, this.sim.z);
    this.exitCone.rotation.z = -this.sim.heading;
    this.exitCone.scale.set(coneLen, coneLen, 1);
    this.coneMat.color.setHex(alertColor);
    this.coneMat.opacity = this.sim.speed > 0.12 ? 0.24 : 0.08;

    const posAttr = this.trailGeo.getAttribute('position');
    const count = Math.min(this.sim.trail.length, this.trailMaxPoints);
    for (let i = 0; i < count; i++) {
      const pt = this.sim.trail[i];
      posAttr.setXYZ(i, pt.x, 0.04, pt.z);
    }
    this.trailGeo.setDrawRange(0, count);
    posAttr.needsUpdate = true;

    for (let i = 0; i < this.predMeshes.length; i++) {
      const m = this.predMeshes[i];
      const p = this.sim.predictedPath[i];
      if (p && this.sim.speed > 0.1) {
        m.visible = true;
        m.position.set(p.x, 0.035, p.z);
        m.scale.set(p.radius, p.radius, 1);
        m.material.color.setHex(alertColor);
      } else {
        m.visible = false;
      }
    }

    if (this.showEntropy) {
      const bpW = this.sim.blueprint.width || 24;
      const bpD = this.sim.blueprint.depth || 16;
      const entries = Array.from(this.sim.cellVisits.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, this.entropyTiles.length);
      const maxCount = entries.length > 0 ? entries[0][1] : 1;

      for (let i = 0; i < this.entropyTiles.length; i++) {
        const tile = this.entropyTiles[i];
        if (i < entries.length) {
          const [key, cnt] = entries[i];
          const [col, row] = key.split(',').map(Number);
          const wx = col - bpW / 2 + 0.5;
          const wz = row - bpD / 2 + 0.5;
          const intensity = cnt / maxCount;
          tile.visible = true;
          tile.position.set(wx, 0.02, wz);
          tile.material.opacity = 0.08 + intensity * 0.26;
          tile.material.color.setHex(this.sim.activeTier >= 3 ? 0xf59e0b : 0x38bdf8);
        } else {
          tile.visible = false;
        }
      }
    }

    if (this.showRF) {
      for (const a of this.anchorRings) {
        const pulse = (nowSec * 1.4 + a.phase) % 1;
        a.ring.scale.setScalar(1 + pulse * 1.6);
        a.mat.opacity = 0.55 * (1 - pulse);
      }
      for (const item of this.rfLines) {
        const attr = item.line.geometry.getAttribute('position');
        attr.setXYZ(1, this.sim.x, 0.9, this.sim.z);
        attr.needsUpdate = true;
        item.line.material.color.setHex(alertColor);
      }
    }

    const tier2Active = this.sim.activeTier >= 2 || this.sim.redirectActive;
    const targetLounge = tier2Active ? 2.8 : 1.3;
    const targetCorridor = tier2Active ? 0.25 : 1.1;
    this.loungeLight.intensity += (targetLounge - this.loungeLight.intensity) * 0.08;
    this.corridorLight.intensity += (targetCorridor - this.corridorLight.intensity) * 0.08;

    if (tier2Active && this.sim.targetHazard && this.sim.targetHazard.kind === 'door') {
      const d = this.sim.doors.find((item) => item.id === this.sim.targetHazard.id);
      if (d) {
        const angle =
          typeof d.angle === 'number'
            ? d.angle
            : d.orientation === 'vertical'
              ? Math.PI / 2
              : 0;
        this.opticalBarrierGroup.visible = true;
        this.opticalBarrierGroup.position.set(
          d.x + (d.nx || 0) * 1.15,
          0.045,
          d.z + (d.nz || 0) * 1.15
        );
        this.opticalBarrierGroup.rotation.y = -angle;
        this.opticalBarrierMat.opacity += (0.9 - this.opticalBarrierMat.opacity) * 0.1;
      }
    } else {
      this.opticalBarrierMat.opacity += (0 - this.opticalBarrierMat.opacity) * 0.1;
      if (this.opticalBarrierMat.opacity < 0.03) {
        this.opticalBarrierGroup.visible = false;
      }
    }

    // Animate 3D Hinged Door Leaf & Reed Sensor LEDs
    let doorChanged = false;
    for (const door of this.sim.doors) {
      const obj = this.doorMeshes.get(door.id);
      if (!obj) continue;
      if (obj.doorLeafPivot) {
        obj.doorLeafPivot.rotation.y = -(door.openAmount || 0) * Math.PI * 0.44;
      }
      if (obj.sensorMat) {
        const sState = door.sensorState || 'CLOSED';
        obj.sensorMat.emissiveIntensity =
          sState === 'CLOSED' ? 0.6 : 1.1 + 0.9 * Math.sin(nowSec * 10);
      }
      if (obj.lastKey !== `${door.state}|${door.sensorState || 'CLOSED'}`) {
        doorChanged = true;
      }
    }
    if (doorChanged) this.syncDoors();

    this.renderer.render(this.scene, this.camera);
  }
}
