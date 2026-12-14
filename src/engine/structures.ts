import * as THREE from 'three';
import { EquipmentItem } from '../types/plant';
import { PLANT_SITE, plantToWorld } from './equipmentData';
import { PlantMaterialLibrary } from './materials';

export interface SiteStructureGroups {
  root: THREE.Group;
  groundGroup: THREE.Group;
  gridGroup: THREE.Group;
  structuresGroup: THREE.Group;
  accessZonesGroup: THREE.Group;
  boundaryGroup: THREE.Group;
  foundationsGroup: THREE.Group;
  groundPickMesh: THREE.Mesh;
  rebuildFoundations: (equipment: EquipmentItem[]) => void;
  dispose: () => void;
}

function disposeGroup(group: THREE.Group) {
  group.traverse((child) => {
    if (child instanceof THREE.Mesh || child instanceof THREE.Line || child instanceof THREE.LineSegments) {
      child.geometry.dispose();
    }
  });
  group.clear();
}

function addBeam(
  parent: THREE.Group,
  x1: number,
  y1: number,
  z1: number,
  x2: number,
  y2: number,
  z2: number,
  thickness: number,
  mat: THREE.Material,
  castShadow = true
) {
  const start = new THREE.Vector3(x1, y1, z1);
  const end = new THREE.Vector3(x2, y2, z2);
  const dist = start.distanceTo(end);
  if (dist < 0.001) return;

  const geo = new THREE.BoxGeometry(thickness, dist, thickness);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.copy(start).add(end).multiplyScalar(0.5);
  const dir = end.clone().sub(start).normalize();
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = true;
  parent.add(mesh);
}

function buildHandrailPerimeter(
  parent: THREE.Group,
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number,
  deckY: number,
  railMat: THREE.Material,
  stairGap?: { side: 'west' | 'east'; centerZ: number; width: number }
) {
  const railH = 1.05;
  const midH = 0.55;
  const postRadius = 0.032;

  const addRailSegment = (x1: number, z1: number, x2: number, z2: number) => {
    const len = Math.hypot(x2 - x1, z2 - z1);
    if (len < 0.08) return;
    // Top rail & mid rail
    addBeam(parent, x1, deckY + railH, z1, x2, deckY + railH, z2, 0.045, railMat, false);
    addBeam(parent, x1, deckY + midH, z1, x2, deckY + midH, z2, 0.036, railMat, false);
    // Kickplate
    const kick = new THREE.Mesh(
      new THREE.BoxGeometry(Math.abs(x2 - x1) > Math.abs(z2 - z1) ? len : 0.03, 0.14, Math.abs(z2 - z1) >= Math.abs(x2 - x1) ? len : 0.03),
      railMat
    );
    kick.position.set((x1 + x2) / 2, deckY + 0.08, (z1 + z2) / 2);
    parent.add(kick);

    // Posts
    const count = Math.max(2, Math.ceil(len / 1.4) + 1);
    for (let i = 0; i < count; i++) {
      const t = i / (count - 1);
      const px = THREE.MathUtils.lerp(x1, x2, t);
      const pz = THREE.MathUtils.lerp(z1, z2, t);
      const post = new THREE.Mesh(
        new THREE.CylinderGeometry(postRadius, postRadius, railH, 8),
        railMat
      );
      post.position.set(px, deckY + railH / 2, pz);
      parent.add(post);
    }
  };

  // North & South sides
  addRailSegment(minX, minZ, maxX, minZ);
  addRailSegment(minX, maxZ, maxX, maxZ);

  // West side
  if (stairGap && stairGap.side === 'west') {
    const gMin = stairGap.centerZ - stairGap.width / 2;
    const gMax = stairGap.centerZ + stairGap.width / 2;
    addRailSegment(minX, minZ, minX, gMin);
    addRailSegment(minX, gMax, minX, maxZ);
  } else {
    addRailSegment(minX, minZ, minX, maxZ);
  }

  // East side
  if (stairGap && stairGap.side === 'east') {
    const gMin = stairGap.centerZ - stairGap.width / 2;
    const gMax = stairGap.centerZ + stairGap.width / 2;
    addRailSegment(maxX, minZ, maxX, gMin);
    addRailSegment(maxX, gMax, maxX, maxZ);
  } else {
    addRailSegment(maxX, minZ, maxX, maxZ);
  }
}

function buildStairFlight(
  parent: THREE.Group,
  topX: number,
  topY: number,
  centerZ: number,
  directionX: -1 | 1,
  width: number,
  steelMat: THREE.Material,
  railMat: THREE.Material
) {
  const run = topY * 1.15;
  const bottomX = topX + directionX * run;
  const steps = Math.max(7, Math.round(topY / 0.26));

  // Stringers
  addBeam(parent, topX, topY - 0.1, centerZ - width / 2, bottomX, 0.05, centerZ - width / 2, 0.12, steelMat);
  addBeam(parent, topX, topY - 0.1, centerZ + width / 2, bottomX, 0.05, centerZ + width / 2, 0.12, steelMat);

  // Treads
  for (let i = 1; i <= steps; i++) {
    const t = i / (steps + 1);
    const sx = THREE.MathUtils.lerp(bottomX, topX, t);
    const sy = THREE.MathUtils.lerp(0.05, topY, t);
    const tread = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.05, width - 0.08), steelMat);
    tread.position.set(sx, sy, centerZ);
    tread.castShadow = true;
    tread.receiveShadow = true;
    parent.add(tread);
  }

  // Sloped handrails
  for (const zOff of [-width / 2, width / 2]) {
    addBeam(parent, topX, topY + 1.0, centerZ + zOff, bottomX, 1.0, centerZ + zOff, 0.04, railMat, false);
    addBeam(parent, bottomX, 0.05, centerZ + zOff, bottomX, 1.0, centerZ + zOff, 0.04, railMat, false);
    const midX = (topX + bottomX) / 2;
    const midY = topY / 2;
    addBeam(parent, midX, midY, centerZ + zOff, midX, midY + 1.0, centerZ + zOff, 0.038, railMat, false);
  }
}

export function createSiteStructures(materials: PlantMaterialLibrary): SiteStructureGroups {
  const root = new THREE.Group();
  root.name = 'SiteStructuresRoot';

  const groundGroup = new THREE.Group();
  const gridGroup = new THREE.Group();
  const structuresGroup = new THREE.Group();
  const accessZonesGroup = new THREE.Group();
  const boundaryGroup = new THREE.Group();
  const foundationsGroup = new THREE.Group();

  root.add(
    groundGroup,
    gridGroup,
    structuresGroup,
    accessZonesGroup,
    boundaryGroup,
    foundationsGroup
  );

  // ---------------------------------------------------------------------------
  // 1. CONTINUOUS OUTER SITE TERRAIN + PLANT CONCRETE SLAB + ACCESS ROAD
  // ---------------------------------------------------------------------------
  const outerGround = new THREE.Mesh(
    new THREE.PlaneGeometry(320, 320),
    materials.outerTerrain
  );
  outerGround.rotation.x = -Math.PI / 2;
  outerGround.position.y = -0.04;
  outerGround.receiveShadow = true;
  groundGroup.add(outerGround);

  // Main plant concrete plot slab (48m x 36m)
  const plotSlab = new THREE.Mesh(
    new THREE.BoxGeometry(PLANT_SITE.widthMeters, 0.08, PLANT_SITE.depthMeters),
    materials.concreteFloor
  );
  plotSlab.position.set(0, -0.02, 0);
  plotSlab.receiveShadow = true;
  plotSlab.userData = { isGround: true };
  groundGroup.add(plotSlab);

  // Main asphalt access road along South side (Northing 0.4..5.2 -> Z = 12.8..17.6)
  const roadCenter = plantToWorld(24, 2.8, 0.03);
  const roadMesh = new THREE.Mesh(
    new THREE.BoxGeometry(PLANT_SITE.widthMeters + 36, 0.04, 4.8),
    materials.asphaltRoad
  );
  roadMesh.position.set(roadCenter.x, 0.02, roadCenter.z);
  roadMesh.receiveShadow = true;
  groundGroup.add(roadMesh);

  // Concrete road curbs
  const curbNorth = new THREE.Mesh(
    new THREE.BoxGeometry(PLANT_SITE.widthMeters, 0.14, 0.24),
    materials.concreteFoundation
  );
  curbNorth.position.set(0, 0.07, plantToWorld(24, 5.32, 0).z);
  curbNorth.receiveShadow = true;
  groundGroup.add(curbNorth);

  // North arrow compass rose decal in NW plot corner
  const northPos = plantToWorld(3.2, 33.0, 0.04);
  const northCompass = new THREE.Mesh(
    new THREE.PlaneGeometry(3.2, 3.2),
    materials.northArrowMat
  );
  northCompass.rotation.x = -Math.PI / 2;
  northCompass.position.set(northPos.x, 0.04, northPos.z);
  groundGroup.add(northCompass);

  // ---------------------------------------------------------------------------
  // 2. ENGINEERING FLOOR GRID (2m spacing, major lines every 4m)
  // ---------------------------------------------------------------------------
  const gridVertsMinor: number[] = [];
  const gridVertsMajor: number[] = [];
  const halfW = PLANT_SITE.widthMeters / 2;
  const halfD = PLANT_SITE.depthMeters / 2;
  const gridY = 0.045;

  for (let e = 0; e <= PLANT_SITE.widthMeters; e += 2) {
    const x = e - halfW;
    const target = e % 4 === 0 ? gridVertsMajor : gridVertsMinor;
    target.push(x, gridY, -halfD, x, gridY, halfD);
  }
  for (let n = 0; n <= PLANT_SITE.depthMeters; n += 2) {
    const z = halfD - n;
    const target = n % 4 === 0 ? gridVertsMajor : gridVertsMinor;
    target.push(-halfW, gridY, z, halfW, gridY, z);
  }

  const minorGeo = new THREE.BufferGeometry();
  minorGeo.setAttribute('position', new THREE.Float32BufferAttribute(gridVertsMinor, 3));
  const minorLines = new THREE.LineSegments(
    minorGeo,
    new THREE.LineBasicMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.45 })
  );
  gridGroup.add(minorLines);

  const majorGeo = new THREE.BufferGeometry();
  majorGeo.setAttribute('position', new THREE.Float32BufferAttribute(gridVertsMajor, 3));
  const majorLines = new THREE.LineSegments(
    majorGeo,
    new THREE.LineBasicMaterial({ color: 0x64748b, transparent: true, opacity: 0.72 })
  );
  gridGroup.add(majorLines);

  // ---------------------------------------------------------------------------
  // 3. CENTRAL STRUCTURAL STEEL PIPE RACK + PROCESS ACCESS PLATFORMS
  // ---------------------------------------------------------------------------
  const rackStartE = PLANT_SITE.pipeRackStartEasting;
  const rackEndE = PLANT_SITE.pipeRackEndEasting;
  const rackCenterN = PLANT_SITE.pipeRackNorthing;
  const rackHalfW = PLANT_SITE.pipeRackWidth / 2;
  const tier1Y = 4.25;
  const tier2Y = 5.25;
  const bentSpacing = 4.5;

  const bentEastings: number[] = [];
  for (let e = rackStartE; e <= rackEndE + 0.01; e += bentSpacing) {
    bentEastings.push(Math.min(e, rackEndE));
  }

  const rackZNorth = plantToWorld(0, rackCenterN + rackHalfW, 0).z;
  const rackZSouth = plantToWorld(0, rackCenterN - rackHalfW, 0).z;

  bentEastings.forEach((e, idx) => {
    const x = plantToWorld(e, 0, 0).x;

    // Twin H-columns + concrete pedestals
    for (const z of [rackZNorth, rackZSouth]) {
      const pedestal = new THREE.Mesh(
        new THREE.BoxGeometry(0.55, 0.35, 0.55),
        materials.concreteFoundation
      );
      pedestal.position.set(x, 0.175, z);
      pedestal.castShadow = true;
      pedestal.receiveShadow = true;
      structuresGroup.add(pedestal);

      // Column
      const col = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, tier2Y + 0.3, 0.24),
        materials.structuralSteel
      );
      col.position.set(x, (tier2Y + 0.3) / 2 + 0.2, z);
      col.castShadow = true;
      col.receiveShadow = true;
      structuresGroup.add(col);
    }

    // Crossbeams at Tier 1 & Tier 2
    for (const y of [tier1Y, tier2Y]) {
      const cross = new THREE.Mesh(
        new THREE.BoxGeometry(0.2, 0.22, PLANT_SITE.pipeRackWidth + 0.5),
        materials.structuralSteel
      );
      cross.position.set(x, y, (rackZNorth + rackZSouth) / 2);
      cross.castShadow = true;
      cross.receiveShadow = true;
      structuresGroup.add(cross);
    }

    // Longitudinal stringers & diagonal X-bracing on alternating bays
    if (idx < bentEastings.length - 1) {
      const nextX = plantToWorld(bentEastings[idx + 1], 0, 0).x;
      for (const z of [rackZNorth, rackZSouth]) {
        addBeam(structuresGroup, x, tier1Y, z, nextX, tier1Y, z, 0.15, materials.structuralSteel);
        addBeam(structuresGroup, x, tier2Y, z, nextX, tier2Y, z, 0.14, materials.structuralSteel);
        if (idx % 3 === 0) {
          addBeam(structuresGroup, x, 0.4, z, nextX, tier1Y, z, 0.08, materials.structuralSteel, false);
          addBeam(structuresGroup, nextX, 0.4, z, x, tier1Y, z, 0.08, materials.structuralSteel, false);
        }
      }
    }
  });

  // Electrical / instrumentation cable tray along south edge of pipe rack
  const trayStart = plantToWorld(rackStartE, rackCenterN - rackHalfW - 0.22, tier2Y + 0.14);
  const trayEnd = plantToWorld(rackEndE, rackCenterN - rackHalfW - 0.22, tier2Y + 0.14);
  const trayLen = Math.abs(trayEnd.x - trayStart.x);
  const cableTray = new THREE.Mesh(
    new THREE.BoxGeometry(trayLen, 0.08, 0.32),
    materials.stainlessSteel
  );
  cableTray.position.set((trayStart.x + trayEnd.x) / 2, tier2Y + 0.14, trayStart.z);
  structuresGroup.add(cableTray);

  // Elevated Structural Steel Platform 1: Reactor Zone (R-201 access)
  const buildSteelPlatform = (
    eMin: number,
    eMax: number,
    nMin: number,
    nMax: number,
    deckY: number,
    stairSide: 'west' | 'east'
  ) => {
    const p1 = plantToWorld(eMin, nMax, 0);
    const p2 = plantToWorld(eMax, nMin, 0);
    const minX = Math.min(p1.x, p2.x);
    const maxX = Math.max(p1.x, p2.x);
    const minZ = Math.min(p1.z, p2.z);
    const maxZ = Math.max(p1.z, p2.z);
    const w = maxX - minX;
    const d = maxZ - minZ;
    const cx = (minX + maxX) / 2;
    const cz = (minZ + maxZ) / 2;

    // Grating deck
    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(w, 0.12, d),
      materials.steelGrating
    );
    deck.position.set(cx, deckY, cz);
    deck.castShadow = true;
    deck.receiveShadow = true;
    structuresGroup.add(deck);

    // Perimeter rim beams
    addBeam(structuresGroup, minX, deckY - 0.1, minZ, maxX, deckY - 0.1, minZ, 0.18, materials.structuralSteel);
    addBeam(structuresGroup, minX, deckY - 0.1, maxZ, maxX, deckY - 0.1, maxZ, 0.18, materials.structuralSteel);
    addBeam(structuresGroup, minX, deckY - 0.1, minZ, minX, deckY - 0.1, maxZ, 0.18, materials.structuralSteel);
    addBeam(structuresGroup, maxX, deckY - 0.1, minZ, maxX, deckY - 0.1, maxZ, 0.18, materials.structuralSteel);

    // Support columns at corners (plus mid columns if wide)
    const xCols = w > 6 ? [minX + 0.12, cx, maxX - 0.12] : [minX + 0.12, maxX - 0.12];
    const zCols = [minZ + 0.12, maxZ - 0.12];
    for (const x of xCols) {
      for (const z of zCols) {
        const col = new THREE.Mesh(
          new THREE.BoxGeometry(0.22, deckY, 0.22),
          materials.structuralSteel
        );
        col.position.set(x, deckY / 2, z);
        col.castShadow = true;
        col.receiveShadow = true;
        structuresGroup.add(col);
      }
    }

    // Handrails + stairs
    buildHandrailPerimeter(
      structuresGroup,
      minX + 0.06,
      maxX - 0.06,
      minZ + 0.06,
      maxZ - 0.06,
      deckY + 0.06,
      materials.safetyYellow,
      { side: stairSide, centerZ: cz, width: 1.05 }
    );

    buildStairFlight(
      structuresGroup,
      stairSide === 'west' ? minX : maxX,
      deckY,
      cz,
      stairSide === 'west' ? -1 : 1,
      1.05,
      materials.structuralSteel,
      materials.safetyYellow
    );
  };

  // Reactor operator access deck (positioned on the West/North/South around R-201)
  buildSteelPlatform(19.6, 24.4, 23.2, 27.2, 3.05, 'west');
  // Purification operator access deck (bridging D-401 & W-401)
  buildSteelPlatform(26.6, 36.8, 10.8, 14.3, 2.55, 'east');

  // ---------------------------------------------------------------------------
  // 4. INTERNAL SERVICE PATHWAYS & MAINTENANCE CLEARANCE ZONES
  // ---------------------------------------------------------------------------
  const addWalkway = (e1: number, n1: number, e2: number, n2: number) => {
    const a = plantToWorld(e1, n1, 0);
    const b = plantToWorld(e2, n2, 0);
    const w = Math.abs(b.x - a.x);
    const d = Math.abs(b.z - a.z);
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(w, d),
      materials.walkway
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set((a.x + b.x) / 2, 0.032, (a.z + b.z) / 2);
    mesh.receiveShadow = true;
    accessZonesGroup.add(mesh);
  };

  const addClearancePad = (e1: number, n1: number, e2: number, n2: number) => {
    const a = plantToWorld(e1, n1, 0);
    const b = plantToWorld(e2, n2, 0);
    const w = Math.abs(b.x - a.x);
    const d = Math.abs(b.z - a.z);
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(w, d),
      materials.clearanceZone
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set((a.x + b.x) / 2, 0.038, (a.z + b.z) / 2);
    accessZonesGroup.add(mesh);
  };

  // Service walkway corridors parallel to main road and pipe rack
  addWalkway(3.0, 5.6, 45.0, 7.2);
  addWalkway(3.0, 16.0, 45.0, 17.3);
  addWalkway(3.0, 20.6, 45.0, 21.8);
  addWalkway(17.0, 7.2, 18.4, 33.5);
  addWalkway(36.8, 7.2, 38.0, 33.5);

  // Maintenance & laydown clearance zones for key equipment groups
  addClearancePad(4.0, 22.4, 16.6, 33.0); // Feedstock zone
  addClearancePad(18.6, 20.8, 28.6, 33.6); // Reaction zone
  addClearancePad(29.8, 21.2, 42.6, 32.4); // Phase separation zone
  addClearancePad(25.2, 7.4, 37.8, 16.0); // Purification zone
  addClearancePad(6.0, 8.2, 21.4, 15.6); // By-product & QC zone

  // ---------------------------------------------------------------------------
  // 5. PLANT BOUNDARY LINE & CORNER MARKER POSTS
  // ---------------------------------------------------------------------------
  const bMinX = -halfW + 0.4;
  const bMaxX = halfW - 0.4;
  const bMinZ = -halfD + 0.4;
  const bMaxZ = halfD - 0.4;

  const boundaryPts = [
    new THREE.Vector3(bMinX, 0.08, bMinZ),
    new THREE.Vector3(bMaxX, 0.08, bMinZ),
    new THREE.Vector3(bMaxX, 0.08, bMaxZ),
    new THREE.Vector3(bMinX, 0.08, bMaxZ),
    new THREE.Vector3(bMinX, 0.08, bMinZ),
  ];
  const boundaryLineGeo = new THREE.BufferGeometry().setFromPoints(boundaryPts);
  const boundaryLine = new THREE.Line(
    boundaryLineGeo,
    new THREE.LineDashedMaterial({
      color: 0xd97706,
      dashSize: 1.0,
      gapSize: 0.5,
    })
  );
  boundaryLine.computeLineDistances();
  boundaryGroup.add(boundaryLine);

  // Perimeter fence posts & top rail (leaving South road entry open)
  const postStep = 4.0;
  const addFencePost = (x: number, z: number) => {
    const post = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.06, 1.45, 8),
      materials.structuralSteel
    );
    post.position.set(x, 0.725, z);
    post.castShadow = true;
    boundaryGroup.add(post);
  };

  for (let x = bMinX; x <= bMaxX + 0.01; x += postStep) {
    addFencePost(x, bMinZ); // North boundary
  }
  for (let z = bMinZ; z <= bMaxZ - 5.2; z += postStep) {
    addFencePost(bMinX, z); // West boundary
    addFencePost(bMaxX, z); // East boundary
  }
  addBeam(boundaryGroup, bMinX, 1.35, bMinZ, bMaxX, 1.35, bMinZ, 0.05, materials.boundaryPost, false);
  addBeam(boundaryGroup, bMinX, 1.35, bMinZ, bMinX, 1.35, bMaxZ - 5.2, 0.05, materials.boundaryPost, false);
  addBeam(boundaryGroup, bMaxX, 1.35, bMinZ, bMaxX, 1.35, bMaxZ - 5.2, 0.05, materials.boundaryPost, false);

  // Corner survey bollards
  for (const [cx, cz] of [
    [bMinX, bMinZ],
    [bMaxX, bMinZ],
    [bMaxX, bMaxZ],
    [bMinX, bMaxZ],
  ]) {
    const bollard = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.16, 1.1, 12),
      materials.safetyYellow
    );
    bollard.position.set(cx, 0.55, cz);
    bollard.castShadow = true;
    boundaryGroup.add(bollard);
  }

  // ---------------------------------------------------------------------------
  // 6. DYNAMIC EQUIPMENT CONCRETE FOUNDATIONS
  // ---------------------------------------------------------------------------
  const rebuildFoundations = (equipment: EquipmentItem[]) => {
    disposeGroup(foundationsGroup);

    equipment.forEach((eq) => {
      // Top-mounted agitator sits on reactor, no separate ground slab
      if (eq.modelType === 'agitator') return;

      const pos = plantToWorld(eq.position.easting, eq.position.northing, 0);
      const padH = Math.max(0.18, Math.min(eq.position.elevation, 0.45));

      if (eq.modelType === 'horizontal_separator' || eq.modelType === 'heat_exchanger') {
        const len = eq.dimensions.length ?? 3.4;
        const rad = eq.dimensions.diameter / 2;
        const grp = new THREE.Group();
        grp.position.set(pos.x, 0, pos.z);
        grp.rotation.y = THREE.MathUtils.degToRad(eq.orientationDeg);

        // Concrete plinth slab
        const slab = new THREE.Mesh(
          new THREE.BoxGeometry(len + 0.6, padH * 0.5, rad * 2 + 0.7),
          materials.concreteFoundation
        );
        slab.position.y = padH * 0.25;
        slab.castShadow = true;
        slab.receiveShadow = true;
        grp.add(slab);

        // Twin concrete piers
        for (const xOff of [-len * 0.28, len * 0.28]) {
          const pier = new THREE.Mesh(
            new THREE.BoxGeometry(0.55, padH, rad * 1.5),
            materials.concreteFoundation
          );
          pier.position.set(xOff, padH * 0.5, 0);
          pier.castShadow = true;
          pier.receiveShadow = true;
          grp.add(pier);
        }
        foundationsGroup.add(grp);
      } else if (eq.modelType === 'pump' || eq.modelType === 'qc_station') {
        const w = eq.modelType === 'qc_station' ? eq.dimensions.diameter + 0.5 : (eq.dimensions.length ?? 1.4) + 0.35;
        const d = eq.modelType === 'qc_station' ? (eq.dimensions.length ?? 3.4) + 0.5 : eq.dimensions.diameter + 0.35;
        const pad = new THREE.Mesh(
          new THREE.BoxGeometry(w, padH, d),
          materials.concreteFoundation
        );
        pad.position.set(pos.x, padH / 2, pos.z);
        pad.rotation.y = THREE.MathUtils.degToRad(eq.orientationDeg);
        pad.castShadow = true;
        pad.receiveShadow = true;
        foundationsGroup.add(pad);
      } else {
        // Octagonal / cylindrical concrete foundation ring pad for vertical tanks & vessels
        const radius = eq.dimensions.diameter / 2 + 0.38;
        const pad = new THREE.Mesh(
          new THREE.CylinderGeometry(radius * 0.96, radius, padH, 16),
          materials.concreteFoundation
        );
        pad.position.set(pos.x, padH / 2, pos.z);
        pad.castShadow = true;
        pad.receiveShadow = true;
        foundationsGroup.add(pad);
      }
    });
  };

  return {
    root,
    groundGroup,
    gridGroup,
    structuresGroup,
    accessZonesGroup,
    boundaryGroup,
    foundationsGroup,
    groundPickMesh: plotSlab,
    rebuildFoundations,
    dispose: () => {
      disposeGroup(groundGroup);
      disposeGroup(gridGroup);
      disposeGroup(structuresGroup);
      disposeGroup(accessZonesGroup);
      disposeGroup(boundaryGroup);
      disposeGroup(foundationsGroup);
    },
  };
}
