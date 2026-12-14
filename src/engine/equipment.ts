import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { EquipmentItem, NozzleSpec, PlantSection } from '../types/plant';
import { STREAM_CONFIG, plantToWorld } from './equipmentData';
import { PlantMaterialLibrary } from './materials';

export interface NozzleAnchor {
  equipmentId: string;
  nozzle: NozzleSpec;
  worldPos: THREE.Vector3;
  worldDir: THREE.Vector3;
  group: THREE.Group;
}

export interface BuiltEquipmentUnit {
  item: EquipmentItem;
  root: THREE.Group;
  bodyGroup: THREE.Group;
  nozzlesGroup: THREE.Group;
  dimensionsGroup: THREE.Group;
  bodyMaterials: THREE.MeshStandardMaterial[];
  nozzleAnchors: NozzleAnchor[];
  agitatorShaft?: THREE.Object3D;
}

export interface EquipmentRegistry {
  root: THREE.Group;
  units: Map<string, BuiltEquipmentUnit>;
  nozzleMap: Map<string, NozzleAnchor>;
  customGltfModels: Map<string, THREE.Object3D>;
  rebuildAll: (
    items: EquipmentItem[],
    selectedId: string | null,
    activeSection: PlantSection | 'All',
    processFlowMode: boolean,
    showNozzles: boolean,
    showDimensions: boolean
  ) => void;
  applyHighlightState: (
    selectedId: string | null,
    activeSection: PlantSection | 'All',
    processFlowMode: boolean
  ) => void;
  setNozzlesVisible: (visible: boolean) => void;
  setDimensionsVisible: (visible: boolean) => void;
  attachCustomGltf: (equipmentId: string, file: File) => Promise<void>;
  clearCustomGltf: (equipmentId: string) => void;
  updateAnimation: (delta: number) => void;
  dispose: () => void;
}

function createDishedHeadGeometry(radius: number, depth: number, top: boolean): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [];
  const steps = 12;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const angle = (t * Math.PI) / 2;
    const r = Math.cos(angle) * radius;
    const y = Math.sin(angle) * depth * (top ? 1 : -1);
    pts.push(new THREE.Vector2(Math.max(0.001, r), y));
  }
  return new THREE.LatheGeometry(pts, 28);
}

function addVerticalLadder(
  parent: THREE.Group,
  radius: number,
  height: number,
  angleRad: number,
  railMat: THREE.Material
) {
  const ladderGrp = new THREE.Group();
  ladderGrp.rotation.y = angleRad;

  const offsetR = radius + 0.14;
  const ladderW = 0.42;
  for (const zOff of [-ladderW / 2, ladderW / 2]) {
    const stile = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.022, height + 0.7, 8),
      railMat
    );
    stile.position.set(offsetR, height / 2 + 0.3, zOff);
    stile.castShadow = true;
    ladderGrp.add(stile);
  }

  const rungs = Math.max(4, Math.floor(height / 0.34));
  for (let i = 0; i <= rungs; i++) {
    const ry = 0.25 + (i / rungs) * (height - 0.1);
    const rung = new THREE.Mesh(
      new THREE.CylinderGeometry(0.015, 0.015, ladderW, 6),
      railMat
    );
    rung.rotation.x = Math.PI / 2;
    rung.position.set(offsetR, ry, 0);
    ladderGrp.add(rung);
  }

  // Safety cage hoops for taller tanks
  if (height >= 3.2) {
    for (let hy = 2.1; hy <= height + 0.45; hy += 0.78) {
      const hoop = new THREE.Mesh(
        new THREE.TorusGeometry(0.32, 0.016, 6, 16, Math.PI * 1.15),
        railMat
      );
      hoop.rotation.x = Math.PI / 2;
      hoop.rotation.z = -Math.PI * 0.57;
      hoop.position.set(offsetR + 0.24, hy, 0);
      ladderGrp.add(hoop);
    }
  }

  parent.add(ladderGrp);
}

function addManway(
  parent: THREE.Group,
  radius: number,
  yPos: number,
  angleRad: number,
  shellMat: THREE.Material,
  flangeMat: THREE.Material
) {
  const mw = new THREE.Group();
  mw.rotation.y = angleRad;

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.26, 18), shellMat);
  neck.rotation.z = Math.PI / 2;
  neck.position.set(radius + 0.08, yPos, 0);
  mw.add(neck);

  const cover = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.31, 0.06, 18), flangeMat);
  cover.rotation.z = Math.PI / 2;
  cover.position.set(radius + 0.22, yPos, 0);
  cover.castShadow = true;
  mw.add(cover);

  parent.add(mw);
}

function addSupportLegs(
  parent: THREE.Group,
  radius: number,
  legHeight: number,
  count: number,
  steelMat: THREE.Material
) {
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + Math.PI / 4;
    const lx = Math.cos(a) * (radius * 0.84);
    const lz = Math.sin(a) * (radius * 0.84);

    const leg = new THREE.Mesh(
      new THREE.CylinderGeometry(0.065, 0.075, legHeight + 0.35, 10),
      steelMat
    );
    leg.position.set(lx, (legHeight + 0.35) / 2, lz);
    leg.castShadow = true;
    leg.receiveShadow = true;
    parent.add(leg);

    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.05, 0.26), steelMat);
    foot.position.set(lx, 0.025, lz);
    parent.add(foot);
  }
}

function createNozzleMesh(
  eq: EquipmentItem,
  nozzle: NozzleSpec,
  materials: PlantMaterialLibrary
): { group: THREE.Group; localTip: THREE.Vector3; localDir: THREE.Vector3 } {
  const grp = new THREE.Group();
  grp.name = `Nozzle_${nozzle.id}`;

  const d = eq.dimensions.diameter;
  const h = eq.dimensions.height;
  const len = eq.dimensions.length ?? d;
  const rad = d / 2;
  const stubLen = 0.32;
  const pipeRad = nozzle.nominalSize.includes('80')
    ? 0.075
    : nozzle.nominalSize.includes('50')
      ? 0.062
      : nozzle.nominalSize.includes('40')
        ? 0.052
        : 0.042;

  const angleRad = THREE.MathUtils.degToRad(nozzle.angleDeg);
  // Plant angle: 0 = +X (East), 90 = -Z (North), 180 = -X (West), 270 = +Z (South)
  const dirX = Math.cos(angleRad);
  const dirZ = -Math.sin(angleRad);

  let basePos = new THREE.Vector3();
  let dir = new THREE.Vector3(dirX, 0, dirZ).normalize();

  if (eq.modelType === 'horizontal_separator' || eq.modelType === 'heat_exchanger') {
    const axial = (nozzle.axialFraction ?? 0) * (len * 0.85);
    const centerY = h * 0.56;
    if (nozzle.placement === 'top') {
      basePos.set(axial, centerY + rad, 0);
      dir.set(0, 1, 0);
    } else if (nozzle.placement === 'bottom') {
      basePos.set(axial, centerY - rad - (eq.modelType === 'horizontal_separator' ? 0.26 : 0), 0);
      dir.set(0, -1, 0);
    } else {
      // Shell nozzle along side/end
      if (Math.abs(dirX) > 0.7) {
        basePos.set(Math.sign(dirX) * (len * 0.5), centerY + (nozzle.heightFraction - 0.5) * rad * 0.8, 0);
        dir.set(Math.sign(dirX), 0, 0);
      } else {
        basePos.set(axial, centerY + (nozzle.heightFraction - 0.5) * rad * 0.6, Math.sign(dirZ || 1) * rad);
        dir.set(0, 0, Math.sign(dirZ || 1));
      }
    }
  } else if (eq.modelType === 'pump') {
    if (nozzle.placement === 'top') {
      basePos.set(len * 0.16, h * 0.72, 0);
      dir.set(0, 1, 0);
    } else {
      basePos.set(dirX * (len * 0.42), h * 0.46, dirZ * (rad * 0.8));
      dir.set(dirX, 0, dirZ).normalize();
    }
  } else if (eq.modelType === 'qc_station') {
    const halfW = d / 2;
    const halfD = len / 2;
    if (Math.abs(dirZ) >= Math.abs(dirX)) {
      basePos.set(0, h * nozzle.heightFraction, Math.sign(dirZ || -1) * halfD);
      dir.set(0, 0, Math.sign(dirZ || -1));
    } else {
      basePos.set(Math.sign(dirX || 1) * halfW, h * nozzle.heightFraction, 0);
      dir.set(Math.sign(dirX || 1), 0, 0);
    }
  } else {
    // Vertical tank / vessel / reactor / filter / washer / dryer
    const yPos = Math.max(0.35, Math.min(h - 0.35, h * nozzle.heightFraction));
    basePos.set(dirX * rad, yPos, dirZ * rad);
    dir.set(dirX, 0, dirZ).normalize();
  }

  const streamMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(STREAM_CONFIG[nozzle.stream].color),
    roughness: 0.36,
    metalness: 0.48,
  });

  // Pipe stub
  const stub = new THREE.Mesh(
    new THREE.CylinderGeometry(pipeRad, pipeRad, stubLen, 14),
    streamMat
  );
  const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
  stub.quaternion.copy(quat);
  stub.position.copy(basePos).addScaledVector(dir, stubLen * 0.5);
  stub.castShadow = true;
  stub.userData = { equipmentId: eq.id, nozzleId: nozzle.id, isNozzle: true };
  grp.add(stub);

  // Welded reinforcement pad
  const pad = new THREE.Mesh(
    new THREE.CylinderGeometry(pipeRad * 1.45, pipeRad * 1.55, 0.04, 14),
    materials.flangeSteel
  );
  pad.quaternion.copy(quat);
  pad.position.copy(basePos).addScaledVector(dir, 0.02);
  pad.userData = { equipmentId: eq.id, nozzleId: nozzle.id, isNozzle: true };
  grp.add(pad);

  // Raised-face flange disc at tip
  const flange = new THREE.Mesh(
    new THREE.CylinderGeometry(pipeRad * 1.85, pipeRad * 1.85, 0.055, 16),
    materials.flangeSteel
  );
  flange.quaternion.copy(quat);
  flange.position.copy(basePos).addScaledVector(dir, stubLen);
  flange.castShadow = true;
  flange.userData = { equipmentId: eq.id, nozzleId: nozzle.id, isNozzle: true };
  grp.add(flange);

  const localTip = basePos.clone().addScaledVector(dir, stubLen + 0.03);
  return { group: grp, localTip, localDir: dir.clone() };
}

function buildDimensionCallouts(eq: EquipmentItem): THREE.Group {
  const grp = new THREE.Group();
  const d = eq.dimensions.diameter;
  const h = eq.dimensions.height;
  const len = eq.dimensions.length;
  const lineMat = new THREE.LineBasicMaterial({ color: 0x0f172a });

  // Vertical height dimension line offset to the side
  const xOff = (len ? Math.max(len, d) : d) / 2 + 0.55;
  const vPts = [
    new THREE.Vector3(xOff, 0, 0),
    new THREE.Vector3(xOff, h, 0),
    new THREE.Vector3(xOff - 0.18, h, 0),
    new THREE.Vector3(xOff + 0.18, h, 0),
    new THREE.Vector3(xOff, h, 0),
    new THREE.Vector3(xOff, 0, 0),
    new THREE.Vector3(xOff - 0.18, 0, 0),
    new THREE.Vector3(xOff + 0.18, 0, 0),
  ];
  const vGeo = new THREE.BufferGeometry().setFromPoints(vPts);
  grp.add(new THREE.Line(vGeo, lineMat));

  const hDiv = document.createElement('div');
  hDiv.className = 'plant-dim-label';
  hDiv.textContent = `H ${h.toFixed(1)}m`;
  const hLabel = new CSS2DObject(hDiv);
  hLabel.position.set(xOff + 0.1, h / 2, 0);
  grp.add(hLabel);

  // Horizontal span dimension line above equipment
  const span = len ?? d;
  const hPts = [
    new THREE.Vector3(-span / 2, h + 0.45, 0),
    new THREE.Vector3(span / 2, h + 0.45, 0),
  ];
  const hGeo = new THREE.BufferGeometry().setFromPoints(hPts);
  grp.add(new THREE.Line(hGeo, lineMat));

  const dDiv = document.createElement('div');
  dDiv.className = 'plant-dim-label';
  dDiv.textContent = len ? `L ${len.toFixed(1)}m × Ø${d.toFixed(1)}m` : `Ø${d.toFixed(1)}m`;
  const dLabel = new CSS2DObject(dDiv);
  dLabel.position.set(0, h + 0.55, 0);
  grp.add(dLabel);

  return grp;
}

function buildProceduralEquipmentGeometry(
  eq: EquipmentItem,
  materials: PlantMaterialLibrary
): {
  bodyGroup: THREE.Group;
  bodyMaterials: THREE.MeshStandardMaterial[];
  agitatorShaft?: THREE.Object3D;
} {
  const bodyGroup = new THREE.Group();
  const primaryMat = materials.createEquipmentMaterial(eq.color, 0.42, 0.36);
  const accentMat = materials.createEquipmentMaterial(eq.color, 0.55, 0.28);
  accentMat.color.offsetHSL(0, 0.04, -0.07);
  const bodyMaterials = [primaryMat, accentMat];

  const d = Math.max(0.4, eq.dimensions.diameter);
  const h = Math.max(0.5, eq.dimensions.height);
  const len = eq.dimensions.length ? Math.max(0.6, eq.dimensions.length) : d;
  const rad = d / 2;
  let agitatorShaft: THREE.Object3D | undefined;

  switch (eq.modelType) {
    case 'vertical_storage_tank': {
      const shellH = h * 0.84;
      const roofH = h * 0.16;

      // Bottom skirt ring
      const baseRing = new THREE.Mesh(
        new THREE.CylinderGeometry(rad * 1.04, rad * 1.06, 0.14, 28),
        materials.darkSteel
      );
      baseRing.position.y = 0.07;
      baseRing.castShadow = true;
      baseRing.receiveShadow = true;
      bodyGroup.add(baseRing);

      // Cylindrical shell
      const shell = new THREE.Mesh(
        new THREE.CylinderGeometry(rad, rad, shellH, 32),
        primaryMat
      );
      shell.position.y = 0.14 + shellH / 2;
      shell.castShadow = true;
      shell.receiveShadow = true;
      bodyGroup.add(shell);

      // Stiffening wind girder rings
      for (const frac of [0.35, 0.72]) {
        const band = new THREE.Mesh(
          new THREE.TorusGeometry(rad + 0.025, 0.035, 8, 32),
          accentMat
        );
        band.rotation.x = Math.PI / 2;
        band.position.y = 0.14 + shellH * frac;
        bodyGroup.add(band);
      }

      // Conical roof
      const roof = new THREE.Mesh(
        new THREE.ConeGeometry(rad * 1.02, roofH, 32),
        materials.stainlessSteel
      );
      roof.position.y = 0.14 + shellH + roofH / 2;
      roof.castShadow = true;
      bodyGroup.add(roof);

      // Top breather vent valve
      const vent = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.11, 0.34, 14),
        materials.flangeSteel
      );
      vent.position.y = 0.14 + shellH + roofH + 0.14;
      bodyGroup.add(vent);

      // Roof perimeter safety rail
      const roofEdgeY = 0.14 + shellH;
      const railRingTop = new THREE.Mesh(
        new THREE.TorusGeometry(rad * 0.96, 0.024, 6, 28),
        materials.safetyYellow
      );
      railRingTop.rotation.x = Math.PI / 2;
      railRingTop.position.y = roofEdgeY + 0.92;
      bodyGroup.add(railRingTop);

      const railRingMid = new THREE.Mesh(
        new THREE.TorusGeometry(rad * 0.96, 0.02, 6, 28),
        materials.safetyYellow
      );
      railRingMid.rotation.x = Math.PI / 2;
      railRingMid.position.y = roofEdgeY + 0.48;
      bodyGroup.add(railRingMid);

      const postCount = Math.max(8, Math.round(rad * 7));
      for (let i = 0; i < postCount; i++) {
        const a = (i / postCount) * Math.PI * 2;
        const post = new THREE.Mesh(
          new THREE.CylinderGeometry(0.022, 0.022, 0.92, 6),
          materials.safetyYellow
        );
        post.position.set(Math.cos(a) * rad * 0.96, roofEdgeY + 0.46, Math.sin(a) * rad * 0.96);
        bodyGroup.add(post);
      }

      // Manway & side ladder + level gauge tube
      addManway(bodyGroup, rad, 0.85, Math.PI * 0.72, accentMat, materials.flangeSteel);
      addVerticalLadder(bodyGroup, rad, shellH + 0.15, Math.PI * 0.28, materials.safetyYellow);

      const gauge = new THREE.Mesh(
        new THREE.CylinderGeometry(0.032, 0.032, shellH * 0.7, 10),
        materials.sightGlass
      );
      gauge.position.set(rad + 0.11, 0.14 + shellH * 0.5, 0.18);
      bodyGroup.add(gauge);
      break;
    }

    case 'vertical_process_vessel':
    case 'washing_unit':
    case 'drying_unit': {
      const legH = 0.65;
      const headDepth = Math.min(rad * 0.55, 0.45);
      const cylH = Math.max(0.8, h - legH - headDepth * 2);
      const cylBottomY = legH + headDepth;

      addSupportLegs(bodyGroup, rad, legH, 4, materials.structuralSteel);

      // Bottom & top torispherical dished heads
      const botHead = new THREE.Mesh(createDishedHeadGeometry(rad, headDepth, false), primaryMat);
      botHead.position.y = cylBottomY;
      botHead.castShadow = true;
      bodyGroup.add(botHead);

      const shell = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad, cylH, 30), primaryMat);
      shell.position.y = cylBottomY + cylH / 2;
      shell.castShadow = true;
      shell.receiveShadow = true;
      bodyGroup.add(shell);

      const topHead = new THREE.Mesh(createDishedHeadGeometry(rad, headDepth, true), primaryMat);
      topHead.position.y = cylBottomY + cylH;
      topHead.castShadow = true;
      bodyGroup.add(topHead);

      // Top inspection flange & pressure gauge
      const topNozzle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.14, 0.24, 14),
        materials.flangeSteel
      );
      topNozzle.position.y = cylBottomY + cylH + headDepth + 0.1;
      bodyGroup.add(topNozzle);

      // Special features for Washing Unit & Drying Unit & Catalyst Tank
      if (eq.modelType === 'washing_unit') {
        // Sight glass column to observe wash water/biodiesel interface
        const sgFrame = new THREE.Mesh(
          new THREE.BoxGeometry(0.18, cylH * 0.58, 0.16),
          materials.flangeSteel
        );
        sgFrame.position.set(0, cylBottomY + cylH * 0.5, rad + 0.06);
        bodyGroup.add(sgFrame);

        const sgTube = new THREE.Mesh(
          new THREE.CylinderGeometry(0.042, 0.042, cylH * 0.52, 12),
          materials.sightGlass
        );
        sgTube.position.set(0, cylBottomY + cylH * 0.5, rad + 0.12);
        bodyGroup.add(sgTube);
      } else if (eq.modelType === 'drying_unit') {
        // External thermal heating bands & moisture vent stack
        for (let i = 0; i < 4; i++) {
          const band = new THREE.Mesh(
            new THREE.CylinderGeometry(rad * 1.05, rad * 1.05, 0.18, 28),
            materials.stainlessSteel
          );
          band.position.y = cylBottomY + cylH * (0.2 + i * 0.2);
          bodyGroup.add(band);
        }
        const ventPipe = new THREE.Mesh(
          new THREE.CylinderGeometry(0.08, 0.08, 0.65, 12),
          materials.stainlessSteel
        );
        ventPipe.position.set(rad * 0.35, cylBottomY + cylH + headDepth + 0.28, 0);
        bodyGroup.add(ventPipe);
      } else if (eq.tag === 'TK-202') {
        // Small top mixer motor for Catalyst Preparation Tank (NaOH + Methanol dissolution)
        const mixerMotor = new THREE.Mesh(
          new THREE.CylinderGeometry(0.16, 0.16, 0.42, 16),
          materials.motorHousing
        );
        mixerMotor.position.y = cylBottomY + cylH + headDepth + 0.32;
        mixerMotor.castShadow = true;
        bodyGroup.add(mixerMotor);
      }

      addManway(bodyGroup, rad, cylBottomY + cylH * 0.62, Math.PI * 0.25, accentMat, materials.flangeSteel);
      break;
    }

    case 'filtration_unit': {
      const legH = 0.55;
      const bodyH = h - legH - 0.35;
      addSupportLegs(bodyGroup, rad, legH, 3, materials.structuralSteel);

      const housing = new THREE.Mesh(
        new THREE.CylinderGeometry(rad, rad, bodyH, 24),
        primaryMat
      );
      housing.position.y = legH + bodyH / 2;
      housing.castShadow = true;
      housing.receiveShadow = true;
      bodyGroup.add(housing);

      // Quick-opening bolted top flange lid with swing bolts
      const flangeLip = new THREE.Mesh(
        new THREE.CylinderGeometry(rad * 1.18, rad * 1.18, 0.14, 24),
        materials.flangeSteel
      );
      flangeLip.position.y = legH + bodyH;
      flangeLip.castShadow = true;
      bodyGroup.add(flangeLip);

      const domeCap = new THREE.Mesh(
        createDishedHeadGeometry(rad * 1.05, 0.26, true),
        materials.stainlessSteel
      );
      domeCap.position.y = legH + bodyH + 0.06;
      domeCap.castShadow = true;
      bodyGroup.add(domeCap);

      // Differential pressure gauge assembly on top
      const dpStem = new THREE.Mesh(
        new THREE.CylinderGeometry(0.03, 0.03, 0.25, 8),
        materials.stainlessSteel
      );
      dpStem.position.set(rad * 0.4, legH + bodyH + 0.28, 0);
      bodyGroup.add(dpStem);

      const dpDial = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.11, 0.05, 16),
        materials.controlCabinet
      );
      dpDial.rotation.x = Math.PI / 2;
      dpDial.position.set(rad * 0.4, legH + bodyH + 0.42, 0);
      bodyGroup.add(dpDial);
      break;
    }

    case 'reactor': {
      const legH = 0.85;
      const headDepth = Math.min(rad * 0.52, 0.55);
      const cylH = Math.max(1.2, h - legH - headDepth * 2);
      const cylBottomY = legH + headDepth;

      // Heavy structural support skirt / 4 gusseted legs
      addSupportLegs(bodyGroup, rad, legH, 4, materials.structuralSteel);

      // Bottom dished head
      const botHead = new THREE.Mesh(createDishedHeadGeometry(rad, headDepth, false), primaryMat);
      botHead.position.y = cylBottomY;
      botHead.castShadow = true;
      bodyGroup.add(botHead);

      // Main reactor vessel shell
      const shell = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad, cylH, 32), primaryMat);
      shell.position.y = cylBottomY + cylH / 2;
      shell.castShadow = true;
      shell.receiveShadow = true;
      bodyGroup.add(shell);

      // External thermal heating jacket wrap around lower 68% of shell
      const jacket = new THREE.Mesh(
        new THREE.CylinderGeometry(rad * 1.07, rad * 1.07, cylH * 0.66, 32),
        accentMat
      );
      jacket.position.y = cylBottomY + cylH * 0.38;
      jacket.castShadow = true;
      bodyGroup.add(jacket);

      // Jacket top & bottom flanged closure rings
      for (const jy of [cylBottomY + cylH * 0.05, cylBottomY + cylH * 0.71]) {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(rad * 1.07, 0.045, 8, 32),
          materials.stainlessSteel
        );
        ring.rotation.x = Math.PI / 2;
        ring.position.y = jy;
        bodyGroup.add(ring);
      }

      // Top dished head & heavy agitator mounting flange pad
      const topHead = new THREE.Mesh(createDishedHeadGeometry(rad, headDepth, true), primaryMat);
      topHead.position.y = cylBottomY + cylH;
      topHead.castShadow = true;
      bodyGroup.add(topHead);

      const agiPad = new THREE.Mesh(
        new THREE.CylinderGeometry(rad * 0.38, rad * 0.42, 0.22, 20),
        materials.flangeSteel
      );
      agiPad.position.y = cylBottomY + cylH + headDepth;
      bodyGroup.add(agiPad);

      // Sight glass port & manway on upper head
      addManway(bodyGroup, rad, cylBottomY + cylH * 0.84, Math.PI * 1.32, accentMat, materials.flangeSteel);

      const sgPort = new THREE.Mesh(
        new THREE.CylinderGeometry(0.16, 0.16, 0.14, 16),
        materials.sightGlass
      );
      sgPort.rotation.z = Math.PI / 2;
      sgPort.position.set(rad + 0.05, cylBottomY + cylH * 0.78, 0.35);
      bodyGroup.add(sgPort);
      break;
    }

    case 'agitator': {
      // Top-mounted reactor agitator drive: mounting pedestal, gearbox reducer, TEFC electric motor, cooling fins, shaft extending down
      const pedestalH = h * 0.28;
      const gearH = h * 0.26;
      const motorH = h * 0.46;

      // Mounting flange
      const mountFlange = new THREE.Mesh(
        new THREE.CylinderGeometry(rad * 0.82, rad * 0.88, 0.1, 20),
        materials.flangeSteel
      );
      mountFlange.position.y = 0.05;
      bodyGroup.add(mountFlange);

      // Lantern stool pedestal
      const stool = new THREE.Mesh(
        new THREE.CylinderGeometry(rad * 0.45, rad * 0.62, pedestalH, 16),
        materials.structuralSteel
      );
      stool.position.y = 0.1 + pedestalH / 2;
      stool.castShadow = true;
      bodyGroup.add(stool);

      // Gearbox reducer housing
      const gearbox = new THREE.Mesh(
        new THREE.BoxGeometry(rad * 1.15, gearH, rad * 1.15),
        accentMat
      );
      gearbox.position.y = 0.1 + pedestalH + gearH / 2;
      gearbox.castShadow = true;
      bodyGroup.add(gearbox);

      // Electric drive motor
      const motor = new THREE.Mesh(
        new THREE.CylinderGeometry(rad * 0.58, rad * 0.58, motorH, 20),
        primaryMat
      );
      motor.position.y = 0.1 + pedestalH + gearH + motorH / 2;
      motor.castShadow = true;
      bodyGroup.add(motor);

      // Motor junction box
      const jbox = new THREE.Mesh(
        new THREE.BoxGeometry(0.26, 0.28, 0.24),
        materials.darkSteel
      );
      jbox.position.set(rad * 0.66, 0.1 + pedestalH + gearH + motorH * 0.45, 0);
      bodyGroup.add(jbox);

      // Rotating coupling & internal shaft indicator (visible in lantern stool gap)
      const shaftGrp = new THREE.Group();
      const shaft = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.06, pedestalH + 0.5, 12),
        materials.stainlessSteel
      );
      shaft.position.y = pedestalH * 0.4;
      shaftGrp.add(shaft);

      const coupling = new THREE.Mesh(
        new THREE.BoxGeometry(0.22, 0.12, 0.08),
        materials.safetyYellow
      );
      coupling.position.y = pedestalH * 0.55;
      shaftGrp.add(coupling);
      bodyGroup.add(shaftGrp);
      agitatorShaft = shaftGrp;
      break;
    }

    case 'heat_exchanger': {
      // Horizontal Shell-and-Tube Heat Exchanger on twin steel saddles
      const centerY = h * 0.56;
      const shellLen = len * 0.72;

      // Twin steel saddles
      for (const xOff of [-shellLen * 0.34, shellLen * 0.34]) {
        const saddle = new THREE.Mesh(
          new THREE.BoxGeometry(0.24, centerY - rad * 0.5, rad * 1.65),
          materials.structuralSteel
        );
        saddle.position.set(xOff, (centerY - rad * 0.5) / 2, 0);
        saddle.castShadow = true;
        bodyGroup.add(saddle);
      }

      // Main cylindrical shell along X axis
      const shell = new THREE.Mesh(
        new THREE.CylinderGeometry(rad, rad, shellLen, 28),
        primaryMat
      );
      shell.rotation.z = Math.PI / 2;
      shell.position.y = centerY;
      shell.castShadow = true;
      shell.receiveShadow = true;
      bodyGroup.add(shell);

      // Flanged channel heads on both ends
      for (const sign of [-1, 1]) {
        const flange = new THREE.Mesh(
          new THREE.CylinderGeometry(rad * 1.24, rad * 1.24, 0.14, 24),
          materials.flangeSteel
        );
        flange.rotation.z = Math.PI / 2;
        flange.position.set(sign * (shellLen / 2 + 0.07), centerY, 0);
        flange.castShadow = true;
        bodyGroup.add(flange);

        const bonnet = new THREE.Mesh(
          new THREE.CylinderGeometry(rad * 1.02, rad * 1.02, len * 0.12, 24),
          accentMat
        );
        bonnet.rotation.z = Math.PI / 2;
        bonnet.position.set(sign * (shellLen / 2 + 0.14 + len * 0.06), centerY, 0);
        bonnet.castShadow = true;
        bodyGroup.add(bonnet);

        const endCap = new THREE.Mesh(
          createDishedHeadGeometry(rad * 1.02, 0.24, true),
          materials.stainlessSteel
        );
        endCap.rotation.z = sign === 1 ? -Math.PI / 2 : Math.PI / 2;
        endCap.position.set(sign * (shellLen / 2 + 0.14 + len * 0.12), centerY, 0);
        bodyGroup.add(endCap);
      }
      break;
    }

    case 'horizontal_separator': {
      // Biodiesel–Glycerol Horizontal Phase Settling Vessel with Twin Saddles & Lower Glycerol Boot
      const centerY = h * 0.56;
      const headDepth = Math.min(rad * 0.55, 0.55);
      const cylLen = Math.max(1.2, len - headDepth * 2);

      // Twin steel saddles
      for (const xOff of [-cylLen * 0.32, cylLen * 0.32]) {
        const saddle = new THREE.Mesh(
          new THREE.BoxGeometry(0.32, centerY - rad * 0.45, rad * 1.6),
          materials.structuralSteel
        );
        saddle.position.set(xOff, (centerY - rad * 0.45) / 2, 0);
        saddle.castShadow = true;
        bodyGroup.add(saddle);
      }

      // Horizontal cylinder shell
      const shell = new THREE.Mesh(
        new THREE.CylinderGeometry(rad, rad, cylLen, 32),
        primaryMat
      );
      shell.rotation.z = Math.PI / 2;
      shell.position.y = centerY;
      shell.castShadow = true;
      shell.receiveShadow = true;
      bodyGroup.add(shell);

      // Torispherical end heads
      for (const sign of [-1, 1]) {
        const head = new THREE.Mesh(
          createDishedHeadGeometry(rad, headDepth, true),
          primaryMat
        );
        head.rotation.z = sign === 1 ? -Math.PI / 2 : Math.PI / 2;
        head.position.set(sign * (cylLen / 2), centerY, 0);
        head.castShadow = true;
        bodyGroup.add(head);
      }

      // Bottom Glycerol Settling Boot
      const boot = new THREE.Mesh(
        new THREE.CylinderGeometry(rad * 0.36, rad * 0.36, 0.52, 20),
        accentMat
      );
      boot.position.set(cylLen * 0.18, centerY - rad - 0.16, 0);
      boot.castShadow = true;
      bodyGroup.add(boot);

      // Top manway & interface level sight glass
      const topManway = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.28, 0.28, 18),
        materials.flangeSteel
      );
      topManway.position.set(-cylLen * 0.12, centerY + rad + 0.12, 0);
      bodyGroup.add(topManway);

      const levelGlass = new THREE.Mesh(
        new THREE.CylinderGeometry(0.045, 0.045, rad * 1.35, 10),
        materials.sightGlass
      );
      levelGlass.position.set(cylLen * 0.28, centerY, rad + 0.12);
      bodyGroup.add(levelGlass);
      break;
    }

    case 'pump': {
      // Industrial Centrifugal Process Pump Skid (baseplate, TEFC electric motor, coupling guard, volute casing)
      const skidH = 0.14;
      const base = new THREE.Mesh(
        new THREE.BoxGeometry(len, skidH, d),
        materials.darkSteel
      );
      base.position.y = skidH / 2;
      base.castShadow = true;
      base.receiveShadow = true;
      bodyGroup.add(base);

      // Electric motor (left half)
      const motorRad = Math.min(d * 0.34, h * 0.34);
      const motorLen = len * 0.44;
      const motor = new THREE.Mesh(
        new THREE.CylinderGeometry(motorRad, motorRad, motorLen, 18),
        materials.motorHousing
      );
      motor.rotation.z = Math.PI / 2;
      motor.position.set(-len * 0.2, skidH + motorRad + 0.08, 0);
      motor.castShadow = true;
      bodyGroup.add(motor);

      // Coupling guard (center)
      const guard = new THREE.Mesh(
        new THREE.CylinderGeometry(motorRad * 0.52, motorRad * 0.52, len * 0.16, 12),
        materials.safetyYellow
      );
      guard.rotation.z = Math.PI / 2;
      guard.position.set(len * 0.06, skidH + motorRad + 0.08, 0);
      bodyGroup.add(guard);

      // Centrifugal volute casing (right half)
      const volute = new THREE.Mesh(
        new THREE.CylinderGeometry(motorRad * 1.05, motorRad * 1.05, len * 0.16, 20),
        primaryMat
      );
      volute.rotation.z = Math.PI / 2;
      volute.position.set(len * 0.24, skidH + motorRad + 0.08, 0);
      volute.castShadow = true;
      bodyGroup.add(volute);

      // Discharge riser neck
      const riser = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.095, h * 0.34, 14),
        primaryMat
      );
      riser.position.set(len * 0.24, skidH + motorRad + 0.08 + h * 0.22, 0);
      bodyGroup.add(riser);
      break;
    }

    case 'qc_station': {
      // Biodiesel Quality Analysis Station: Modular Industrial Analyzer Shelter + Instrumentation Panel + Sampling Manifold
      const shelterW = d;
      const shelterD = len;
      const shelterH = h;

      // Steel perimeter skid frame
      const baseSkid = new THREE.Mesh(
        new THREE.BoxGeometry(shelterW, 0.18, shelterD),
        materials.darkSteel
      );
      baseSkid.position.y = 0.09;
      baseSkid.castShadow = true;
      baseSkid.receiveShadow = true;
      bodyGroup.add(baseSkid);

      // Insulated modular enclosure body
      const walls = new THREE.Mesh(
        new THREE.BoxGeometry(shelterW - 0.12, shelterH - 0.34, shelterD - 0.12),
        materials.controlCabinet
      );
      walls.position.y = 0.18 + (shelterH - 0.34) / 2;
      walls.castShadow = true;
      walls.receiveShadow = true;
      bodyGroup.add(walls);

      // Industrial blue roof fascia & overhanging canopy
      const roof = new THREE.Mesh(
        new THREE.BoxGeometry(shelterW + 0.25, 0.22, shelterD + 0.25),
        primaryMat
      );
      roof.position.y = shelterH - 0.06;
      roof.castShadow = true;
      bodyGroup.add(roof);

      // Front viewing window & HMI Analyzer Screen
      const windowGlass = new THREE.Mesh(
        new THREE.BoxGeometry(shelterW * 0.42, shelterH * 0.36, 0.08),
        materials.sightGlass
      );
      windowGlass.position.set(-shelterW * 0.18, shelterH * 0.56, shelterD / 2 - 0.03);
      bodyGroup.add(windowGlass);

      // Industrial access door on right side of front face
      const door = new THREE.Mesh(
        new THREE.BoxGeometry(0.95, shelterH * 0.72, 0.08),
        accentMat
      );
      door.position.set(shelterW * 0.28, 0.18 + shelterH * 0.36, shelterD / 2 - 0.03);
      bodyGroup.add(door);

      // Local Control Panel & HMI Display mounted on East exterior wall
      const panelBox = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 1.35, 1.1),
        materials.controlCabinet
      );
      panelBox.position.set(shelterW / 2 + 0.14, 1.45, 0);
      panelBox.castShadow = true;
      bodyGroup.add(panelBox);

      const hmi = new THREE.Mesh(
        new THREE.PlaneGeometry(0.76, 0.48),
        materials.hmiScreen
      );
      hmi.rotation.y = Math.PI / 2;
      hmi.position.set(shelterW / 2 + 0.31, 1.62, 0);
      bodyGroup.add(hmi);

      // Stainless sampling manifold rack on North wall
      const manifold = new THREE.Mesh(
        new THREE.BoxGeometry(1.1, 0.85, 0.22),
        materials.stainlessSteel
      );
      manifold.position.set(0, 1.4, -shelterD / 2 - 0.08);
      bodyGroup.add(manifold);
      break;
    }
  }

  return { bodyGroup, bodyMaterials, agitatorShaft };
}

export function createEquipmentRegistry(materials: PlantMaterialLibrary): EquipmentRegistry {
  const root = new THREE.Group();
  root.name = 'EquipmentRegistryRoot';
  const units = new Map<string, BuiltEquipmentUnit>();
  const nozzleMap = new Map<string, NozzleAnchor>();
  const customGltfModels = new Map<string, THREE.Object3D>();
  const gltfLoader = new GLTFLoader();

  const disposeUnit = (unit: BuiltEquipmentUnit) => {
    unit.root.traverse((child) => {
      if (child instanceof THREE.Mesh || child instanceof THREE.Line) {
        if (!child.userData.isSharedGltf) {
          child.geometry.dispose();
        }
      }
      if (child instanceof CSS2DObject) {
        child.element.remove();
      }
    });
    unit.bodyMaterials.forEach((m) => m.dispose());
    root.remove(unit.root);
  };

  const applyHighlightState = (
    selectedId: string | null,
    activeSection: PlantSection | 'All',
    processFlowMode: boolean
  ) => {
    units.forEach((unit) => {
      const isSelected = unit.item.id === selectedId;
      const inSection = activeSection === 'All' || unit.item.section === activeSection;
      const dimmed = !inSection;

      unit.bodyMaterials.forEach((mat) => {
        mat.transparent = dimmed;
        mat.opacity = dimmed ? 0.24 : 1.0;
        mat.depthWrite = !dimmed;
        if (isSelected) {
          mat.emissive.setHex(0x1d4ed8);
          mat.emissiveIntensity = 0.42;
        } else if (processFlowMode && inSection) {
          mat.emissive.setHex(0x0f172a);
          mat.emissiveIntensity = 0.1;
        } else {
          mat.emissive.setHex(0x000000);
          mat.emissiveIntensity = 0;
        }
      });

      unit.bodyGroup.traverse((child) => {
        if (child instanceof THREE.Mesh && !unit.bodyMaterials.includes(child.material as THREE.MeshStandardMaterial)) {
          // Leave shared structural materials untouched; adjust visibility slightly for very dimmed custom models
          if (child.userData.isSharedGltf && child.material instanceof THREE.MeshStandardMaterial) {
            child.material.transparent = dimmed;
            child.material.opacity = dimmed ? 0.28 : 1.0;
          }
        }
      });
    });
  };

  const rebuildAll = (
    items: EquipmentItem[],
    selectedId: string | null,
    activeSection: PlantSection | 'All',
    processFlowMode: boolean,
    showNozzles: boolean,
    showDimensions: boolean
  ) => {
    units.forEach((u) => disposeUnit(u));
    units.clear();
    nozzleMap.clear();

    items.forEach((eq) => {
      const eqRoot = new THREE.Group();
      eqRoot.name = `Equipment_${eq.id}`;
      const worldPos = plantToWorld(eq.position.easting, eq.position.northing, eq.position.elevation);
      eqRoot.position.set(worldPos.x, worldPos.y, worldPos.z);
      eqRoot.rotation.y = THREE.MathUtils.degToRad(eq.orientationDeg);

      let bodyGroup: THREE.Group;
      let bodyMaterials: THREE.MeshStandardMaterial[] = [];
      let agitatorShaft: THREE.Object3D | undefined;

      const customModel = customGltfModels.get(eq.id);
      if (customModel) {
        bodyGroup = new THREE.Group();
        const cloned = customModel.clone(true);
        // Normalize custom GLTF model to match equipment bounding box
        const box = new THREE.Box3().setFromObject(cloned);
        const size = new THREE.Vector3();
        box.getSize(size);
        const targetH = Math.max(0.5, eq.dimensions.height);
        const scale = size.y > 0.001 ? targetH / size.y : 1;
        cloned.scale.setScalar(scale);
        box.setFromObject(cloned);
        const center = new THREE.Vector3();
        box.getCenter(center);
        cloned.position.set(-center.x, -box.min.y, -center.z);
        cloned.traverse((c) => {
          if (c instanceof THREE.Mesh) {
            c.castShadow = true;
            c.receiveShadow = true;
            c.userData = { equipmentId: eq.id, isEquipment: true, isSharedGltf: true };
          }
        });
        bodyGroup.add(cloned);
      } else {
        const built = buildProceduralEquipmentGeometry(eq, materials);
        bodyGroup = built.bodyGroup;
        bodyMaterials = built.bodyMaterials;
        agitatorShaft = built.agitatorShaft;
        bodyGroup.traverse((c) => {
          if (c instanceof THREE.Mesh) {
            c.userData = { ...c.userData, equipmentId: eq.id, isEquipment: true };
          }
        });
      }

      eqRoot.add(bodyGroup);

      // Build nozzles
      const nozzlesGroup = new THREE.Group();
      nozzlesGroup.visible = showNozzles;
      const allNozzles = [...eq.inletNozzles, ...eq.outletNozzles];
      const anchors: NozzleAnchor[] = [];

      eqRoot.add(nozzlesGroup);
      eqRoot.updateMatrixWorld(true);

      allNozzles.forEach((nozzle) => {
        const builtNozzle = createNozzleMesh(eq, nozzle, materials);
        nozzlesGroup.add(builtNozzle.group);

        const worldTip = builtNozzle.localTip.clone().applyMatrix4(eqRoot.matrixWorld);
        const normalMat = new THREE.Matrix3().getNormalMatrix(eqRoot.matrixWorld);
        const worldDir = builtNozzle.localDir.clone().applyMatrix3(normalMat).normalize();

        const anchor: NozzleAnchor = {
          equipmentId: eq.id,
          nozzle,
          worldPos: worldTip,
          worldDir,
          group: builtNozzle.group,
        };
        anchors.push(anchor);
        nozzleMap.set(nozzle.id, anchor);
      });

      // Build CAD dimensions group
      const dimensionsGroup = buildDimensionCallouts(eq);
      dimensionsGroup.visible = showDimensions;
      eqRoot.add(dimensionsGroup);

      root.add(eqRoot);
      units.set(eq.id, {
        item: eq,
        root: eqRoot,
        bodyGroup,
        nozzlesGroup,
        dimensionsGroup,
        bodyMaterials,
        nozzleAnchors: anchors,
        agitatorShaft,
      });
    });

    applyHighlightState(selectedId, activeSection, processFlowMode);
  };

  const setNozzlesVisible = (visible: boolean) => {
    units.forEach((u) => {
      u.nozzlesGroup.visible = visible;
    });
  };

  const setDimensionsVisible = (visible: boolean) => {
    units.forEach((u) => {
      u.dimensionsGroup.visible = visible;
      u.dimensionsGroup.traverse((child) => {
        if (child instanceof CSS2DObject) {
          child.element.style.display = visible ? 'block' : 'none';
        }
      });
    });
  };

  const attachCustomGltf = async (equipmentId: string, file: File): Promise<void> => {
    const buffer = await file.arrayBuffer();
    return new Promise((resolve, reject) => {
      gltfLoader.parse(
        buffer,
        '',
        (gltf) => {
          customGltfModels.set(equipmentId, gltf.scene);
          resolve();
        },
        (err) => reject(err)
      );
    });
  };

  const clearCustomGltf = (equipmentId: string) => {
    customGltfModels.delete(equipmentId);
  };

  const updateAnimation = (delta: number) => {
    units.forEach((u) => {
      if (u.agitatorShaft) {
        u.agitatorShaft.rotation.y += delta * 2.4;
      }
    });
  };

  const dispose = () => {
    units.forEach((u) => disposeUnit(u));
    units.clear();
    nozzleMap.clear();
    customGltfModels.clear();
  };

  return {
    root,
    units,
    nozzleMap,
    customGltfModels,
    rebuildAll,
    applyHighlightState,
    setNozzlesVisible,
    setDimensionsVisible,
    attachCustomGltf,
    clearCustomGltf,
    updateAnimation,
    dispose,
  };
}
