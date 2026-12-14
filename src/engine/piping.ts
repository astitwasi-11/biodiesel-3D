import * as THREE from 'three';
import { PipeConnection, PlantSection } from '../types/plant';
import { STREAM_CONFIG, plantToWorld } from './equipmentData';
import { NozzleAnchor } from './equipment';
import { PlantMaterialLibrary } from './materials';

interface FlowMarker {
  mesh: THREE.Mesh;
  curve: THREE.CurvePath<THREE.Vector3>;
  progress: number;
  speed: number;
  pipeSection: PlantSection;
  fromEqId: string | null;
  toEqId: string | null;
}

interface BuiltPipe {
  connection: PipeConnection;
  group: THREE.Group;
  material: THREE.MeshStandardMaterial;
}

export interface PipingNetwork {
  root: THREE.Group;
  flowGroup: THREE.Group;
  rebuild: (
    pipes: PipeConnection[],
    nozzleMap: Map<string, NozzleAnchor>,
    activeSection: PlantSection | 'All',
    processFlowMode: boolean,
    showFlow: boolean
  ) => void;
  applyHighlightState: (activeSection: PlantSection | 'All', processFlowMode: boolean) => void;
  setVisible: (visible: boolean) => void;
  setFlowVisible: (visible: boolean) => void;
  updateAnimation: (delta: number, processFlowMode: boolean) => void;
  dispose: () => void;
}

const _pos = new THREE.Vector3();
const _tan = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _quat = new THREE.Quaternion();

/**
 * Generates clean orthogonal waypoints with 90-degree bends connecting two 3D nozzle tips,
 * optionally routing over the central structural steel pipe rack.
 */
function buildOrthogonalWaypoints(
  start: THREE.Vector3,
  startDir: THREE.Vector3,
  end: THREE.Vector3,
  endDir: THREE.Vector3,
  conn: PipeConnection
): THREE.Vector3[] {
  const lead = 0.42;
  const pStartOut = start.clone().addScaledVector(startDir, lead);
  const pEndOut = end.clone().addScaledVector(endDir, lead);

  const pts: THREE.Vector3[] = [start.clone(), pStartOut.clone()];

  if (conn.usePipeRack) {
    const rackY = conn.rackElevation ?? 4.55;
    const rackZ = plantToWorld(0, conn.rackNorthing ?? 19.0, 0).z;

    // Rise up to pipe rack elevation at source
    pts.push(new THREE.Vector3(pStartOut.x, rackY, pStartOut.z));
    // Move to pipe rack corridor Z
    pts.push(new THREE.Vector3(pStartOut.x, rackY, rackZ));
    // Run along pipe rack X toward destination
    pts.push(new THREE.Vector3(pEndOut.x, rackY, rackZ));
    // Drop over destination Z
    pts.push(new THREE.Vector3(pEndOut.x, rackY, pEndOut.z));
    pts.push(pEndOut.clone());
  } else {
    // Choose a clean non-intersecting intermediate elevation
    const isDrain = conn.stream === 'wastewater';
    const isShortLow = start.distanceTo(end) < 6.5;
    const travelY = isDrain
      ? 0.42
      : Math.max(
          isShortLow ? 0.55 : 0.85,
          Math.min(pStartOut.y, pEndOut.y) < 0.7 ? Math.max(pStartOut.y, pEndOut.y) : (pStartOut.y + pEndOut.y) * 0.5
        );

    const midX = (pStartOut.x + pEndOut.x) / 2;

    if (Math.abs(pStartOut.y - travelY) > 0.08) {
      pts.push(new THREE.Vector3(pStartOut.x, travelY, pStartOut.z));
    }

    if (Math.abs(pStartOut.x - pEndOut.x) > 0.15 && Math.abs(pStartOut.z - pEndOut.z) > 0.15) {
      // Orthogonal Z-then-X or X-then-Z depending on start nozzle direction
      if (Math.abs(startDir.x) >= Math.abs(startDir.z)) {
        pts.push(new THREE.Vector3(midX, travelY, pStartOut.z));
        pts.push(new THREE.Vector3(midX, travelY, pEndOut.z));
      } else {
        pts.push(new THREE.Vector3(pStartOut.x, travelY, pEndOut.z));
      }
    }

    if (Math.abs(pEndOut.y - travelY) > 0.08) {
      pts.push(new THREE.Vector3(pEndOut.x, travelY, pEndOut.z));
    }
    pts.push(pEndOut.clone());
  }

  pts.push(end.clone());

  // Deduplicate near-identical consecutive points
  const cleaned: THREE.Vector3[] = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    if (pts[i].distanceTo(cleaned[cleaned.length - 1]) > 0.06) {
      cleaned.push(pts[i]);
    }
  }
  return cleaned;
}

/**
 * Converts orthogonal waypoints into a smooth CurvePath with realistic 90-degree elbows.
 */
function buildFilletedCurvePath(points: THREE.Vector3[], bendRadius = 0.2): THREE.CurvePath<THREE.Vector3> {
  const path = new THREE.CurvePath<THREE.Vector3>();
  if (points.length < 2) return path;

  let currentStart = points[0].clone();

  for (let i = 1; i < points.length - 1; i++) {
    const prev = points[i - 1];
    const corner = points[i];
    const next = points[i + 1];

    const vIn = corner.clone().sub(prev);
    const vOut = next.clone().sub(corner);
    const lenIn = vIn.length();
    const lenOut = vOut.length();

    if (lenIn < 0.05 || lenOut < 0.05) continue;

    const dirIn = vIn.clone().normalize();
    const dirOut = vOut.clone().normalize();

    // Check if collinear
    if (dirIn.dot(dirOut) > 0.99) continue;

    const r = Math.min(bendRadius, lenIn * 0.42, lenOut * 0.42);
    const pBefore = corner.clone().addScaledVector(dirIn, -r);
    const pAfter = corner.clone().addScaledVector(dirOut, r);

    if (currentStart.distanceTo(pBefore) > 0.01) {
      path.add(new THREE.LineCurve3(currentStart, pBefore));
    }
    path.add(new THREE.QuadraticBezierCurve3(pBefore, corner.clone(), pAfter));
    currentStart = pAfter;
  }

  const last = points[points.length - 1];
  if (currentStart.distanceTo(last) > 0.01) {
    path.add(new THREE.LineCurve3(currentStart, last));
  }

  return path;
}

export function createPipingNetwork(materials: PlantMaterialLibrary): PipingNetwork {
  const root = new THREE.Group();
  root.name = 'PipingNetworkRoot';
  const pipesGroup = new THREE.Group();
  const flowGroup = new THREE.Group();
  root.add(pipesGroup, flowGroup);

  const builtPipes: BuiltPipe[] = [];
  const flowMarkers: FlowMarker[] = [];
  const arrowGeo = new THREE.ConeGeometry(0.11, 0.28, 10);
  const arrowMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0x0f172a,
    emissiveIntensity: 0.25,
    roughness: 0.3,
    metalness: 0.2,
  });

  const clearAll = () => {
    builtPipes.forEach((bp) => {
      bp.group.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          child.geometry.dispose();
        }
      });
      bp.material.dispose();
    });
    pipesGroup.clear();
    builtPipes.length = 0;

    flowGroup.clear();
    flowMarkers.length = 0;
  };

  const applyHighlightState = (activeSection: PlantSection | 'All', processFlowMode: boolean) => {
    builtPipes.forEach((bp) => {
      const inSection = activeSection === 'All' || bp.connection.section === activeSection;
      const dimmed = !inSection;
      bp.material.transparent = dimmed;
      bp.material.opacity = dimmed ? 0.16 : 1.0;
      bp.material.depthWrite = !dimmed;

      if (processFlowMode && inSection) {
        bp.material.emissive.set(STREAM_CONFIG[bp.connection.stream].color);
        bp.material.emissiveIntensity = 0.42;
      } else {
        bp.material.emissive.setHex(0x000000);
        bp.material.emissiveIntensity = 0;
      }
    });

    flowMarkers.forEach((fm) => {
      const inSection = activeSection === 'All' || fm.pipeSection === activeSection;
      fm.mesh.visible = inSection;
    });
  };

  const rebuild = (
    pipes: PipeConnection[],
    nozzleMap: Map<string, NozzleAnchor>,
    activeSection: PlantSection | 'All',
    processFlowMode: boolean,
    showFlow: boolean
  ) => {
    clearAll();
    flowGroup.visible = showFlow;

    pipes.forEach((conn) => {
      let startPos: THREE.Vector3;
      let startDir: THREE.Vector3;
      let endPos: THREE.Vector3;
      let endDir: THREE.Vector3;

      if (conn.fromNozzleId && nozzleMap.has(conn.fromNozzleId)) {
        const a = nozzleMap.get(conn.fromNozzleId)!;
        startPos = a.worldPos.clone();
        startDir = a.worldDir.clone();
      } else if (conn.fromFixedPoint) {
        const p = plantToWorld(
          conn.fromFixedPoint.easting,
          conn.fromFixedPoint.northing,
          conn.fromFixedPoint.elevation
        );
        startPos = new THREE.Vector3(p.x, p.y, p.z);
        startDir = new THREE.Vector3(1, 0, 0);
      } else {
        return;
      }

      if (conn.toNozzleId && nozzleMap.has(conn.toNozzleId)) {
        const b = nozzleMap.get(conn.toNozzleId)!;
        endPos = b.worldPos.clone();
        endDir = b.worldDir.clone();
      } else if (conn.toFixedPoint) {
        const p = plantToWorld(
          conn.toFixedPoint.easting,
          conn.toFixedPoint.northing,
          conn.toFixedPoint.elevation
        );
        endPos = new THREE.Vector3(p.x, p.y, p.z);
        endDir = new THREE.Vector3(1, 0, 0);
      } else {
        return;
      }

      const waypoints = buildOrthogonalWaypoints(startPos, startDir, endPos, endDir, conn);
      const curvePath = buildFilletedCurvePath(waypoints, 0.22);
      const totalLen = curvePath.getLength();
      if (totalLen < 0.05) return;

      const pipeRadius = Math.max(0.038, (conn.diameterMm / 1000) * 0.62);
      const tubularSegments = Math.min(180, Math.max(24, Math.ceil(totalLen * 8)));

      const pipeMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(STREAM_CONFIG[conn.stream].color),
        roughness: 0.36,
        metalness: 0.42,
      });

      const pipeGrp = new THREE.Group();
      pipeGrp.name = `Pipe_${conn.lineNumber}`;

      const tubeGeo = new THREE.TubeGeometry(curvePath, tubularSegments, pipeRadius, 10, false);
      const tubeMesh = new THREE.Mesh(tubeGeo, pipeMat);
      tubeMesh.castShadow = true;
      tubeMesh.receiveShadow = true;
      pipeGrp.add(tubeMesh);

      // Add flanged coupling collars near start and end + inline valve marker near midpoint
      for (const t of [0.02, 0.98]) {
        const pt = curvePath.getPointAt(t);
        const tan = curvePath.getTangentAt(t).normalize();
        const collar = new THREE.Mesh(
          new THREE.CylinderGeometry(pipeRadius * 1.65, pipeRadius * 1.65, 0.05, 12),
          materials.flangeSteel
        );
        collar.position.copy(pt);
        collar.quaternion.setFromUnitVectors(_up, tan);
        pipeGrp.add(collar);
      }

      // Add inline industrial isolation valve body at t = 0.5 on longer runs
      if (totalLen > 2.4) {
        const midPt = curvePath.getPointAt(0.5);
        const midTan = curvePath.getTangentAt(0.5).normalize();
        const valveBody = new THREE.Mesh(
          new THREE.CylinderGeometry(pipeRadius * 1.8, pipeRadius * 1.8, 0.16, 12),
          materials.darkSteel
        );
        valveBody.position.copy(midPt);
        valveBody.quaternion.setFromUnitVectors(_up, midTan);
        pipeGrp.add(valveBody);
      }

      pipesGroup.add(pipeGrp);
      builtPipes.push({ connection: conn, group: pipeGrp, material: pipeMat });

      // Spawn directional flow cones spaced along the pipe
      const markerCount = Math.max(1, Math.min(5, Math.floor(totalLen / 4.2)));
      for (let i = 0; i < markerCount; i++) {
        const marker = new THREE.Mesh(arrowGeo, arrowMat);
        flowGroup.add(marker);
        flowMarkers.push({
          mesh: marker,
          curve: curvePath,
          progress: i / markerCount,
          speed: 1.6 / Math.max(totalLen, 2.5),
          pipeSection: conn.section,
          fromEqId: conn.fromEquipmentId,
          toEqId: conn.toEquipmentId,
        });
      }
    });

    applyHighlightState(activeSection, processFlowMode);
    updateAnimation(0.001, processFlowMode);
  };

  const updateAnimation = (delta: number, processFlowMode: boolean) => {
    if (!root.visible || !flowGroup.visible) return;
    const boost = processFlowMode ? 1.85 : 1.0;

    for (let i = 0; i < flowMarkers.length; i++) {
      const fm = flowMarkers[i];
      if (!fm.mesh.visible) continue;
      fm.progress = (fm.progress + delta * fm.speed * boost) % 1;
      fm.curve.getPointAt(fm.progress, _pos);
      fm.curve.getTangentAt(fm.progress, _tan).normalize();
      fm.mesh.position.copy(_pos);
      _quat.setFromUnitVectors(_up, _tan);
      fm.mesh.quaternion.copy(_quat);
      const scale = processFlowMode ? 1.25 : 0.95;
      fm.mesh.scale.setScalar(scale);
    }
  };

  const setVisible = (visible: boolean) => {
    root.visible = visible;
  };

  const setFlowVisible = (visible: boolean) => {
    flowGroup.visible = visible;
  };

  const dispose = () => {
    clearAll();
    arrowGeo.dispose();
    arrowMat.dispose();
  };

  return {
    root,
    flowGroup,
    rebuild,
    applyHighlightState,
    setVisible,
    setFlowVisible,
    updateAnimation,
    dispose,
  };
}
