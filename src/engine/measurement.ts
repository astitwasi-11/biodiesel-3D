import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { MeasurementResult } from '../types/plant';
import { worldToPlant } from './equipmentData';

export interface MeasurementTool {
  root: THREE.Group;
  addPoint: (worldPoint: THREE.Vector3) => MeasurementResult;
  clear: () => MeasurementResult;
  dispose: () => void;
}

export function createMeasurementTool(): MeasurementTool {
  const root = new THREE.Group();
  root.name = 'MeasurementToolRoot';

  const markerGeo = new THREE.SphereGeometry(0.18, 16, 16);
  const markerMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xb45309,
    emissiveIntensity: 0.45,
    roughness: 0.3,
  });
  const lineMat = new THREE.LineBasicMaterial({ color: 0xf59e0b });

  let pA: THREE.Vector3 | null = null;
  let pB: THREE.Vector3 | null = null;
  let labelObj: CSS2DObject | null = null;

  const rebuildVisuals = () => {
    root.traverse((child) => {
      if (child instanceof THREE.Line) {
        child.geometry.dispose();
      }
      if (child instanceof CSS2DObject) {
        child.element.remove();
      }
    });
    root.clear();
    labelObj = null;

    if (pA) {
      const mA = new THREE.Mesh(markerGeo, markerMat);
      mA.position.copy(pA);
      root.add(mA);
    }

    if (pA && pB) {
      const mB = new THREE.Mesh(markerGeo, markerMat);
      mB.position.copy(pB);
      root.add(mB);

      const lineGeo = new THREE.BufferGeometry().setFromPoints([pA, pB]);
      const line = new THREE.Line(lineGeo, lineMat);
      root.add(line);

      const dist = pA.distanceTo(pB);
      const mid = pA.clone().add(pB).multiplyScalar(0.5);
      const div = document.createElement('div');
      div.className = 'plant-measure-label';
      div.textContent = `${dist.toFixed(2)} m`;
      labelObj = new CSS2DObject(div);
      labelObj.position.set(mid.x, mid.y + 0.45, mid.z);
      root.add(labelObj);
    }
  };

  const buildResult = (): MeasurementResult => {
    const plantA = pA ? worldToPlant(pA.x, pA.y, pA.z) : null;
    const plantB = pB ? worldToPlant(pB.x, pB.y, pB.z) : null;
    if (!pA || !pB || !plantA || !plantB) {
      return {
        pointA: plantA,
        pointB: plantB,
        distance: null,
        deltaE: null,
        deltaN: null,
        deltaEL: null,
      };
    }

    return {
      pointA: plantA,
      pointB: plantB,
      distance: Number(pA.distanceTo(pB).toFixed(2)),
      deltaE: Number(Math.abs(plantB.easting - plantA.easting).toFixed(2)),
      deltaN: Number(Math.abs(plantB.northing - plantA.northing).toFixed(2)),
      deltaEL: Number(Math.abs(plantB.elevation - plantA.elevation).toFixed(2)),
    };
  };

  const addPoint = (worldPoint: THREE.Vector3): MeasurementResult => {
    if (!pA || (pA && pB)) {
      pA = worldPoint.clone();
      pB = null;
    } else {
      pB = worldPoint.clone();
    }
    rebuildVisuals();
    return buildResult();
  };

  const clear = (): MeasurementResult => {
    pA = null;
    pB = null;
    rebuildVisuals();
    return buildResult();
  };

  const dispose = () => {
    clear();
    markerGeo.dispose();
    markerMat.dispose();
    lineMat.dispose();
  };

  return {
    root,
    addPoint,
    clear,
    dispose,
  };
}
