import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CameraViewPreset, EquipmentItem } from '../types/plant';
import { plantToWorld } from './equipmentData';

export interface CameraController {
  setPreset: (preset: CameraViewPreset) => void;
  focusEquipment: (eq: EquipmentItem) => void;
  resetCamera: () => void;
  cancelTransition: () => void;
  update: (delta: number) => boolean; // returns true while transitioning
}

const PRESET_VIEWS: Record<
  CameraViewPreset,
  { pos: [number, number, number]; target: [number, number, number] }
> = {
  ISO: { pos: [29, 23, 30], target: [0, 1.8, -1.0] },
  PLAN: { pos: [0, 56, 0.01], target: [0, 0, 0] },
  NORTH: { pos: [0, 11.5, 38], target: [0, 2.4, 0] },
  SOUTH: { pos: [0, 11.5, -38], target: [0, 2.4, 0] },
  EAST: { pos: [-42, 11.5, 0], target: [0, 2.4, 0] },
  WEST: { pos: [42, 11.5, 0], target: [0, 2.4, 0] },
};

export function createCameraController(
  camera: THREE.PerspectiveCamera,
  controls: OrbitControls
): CameraController {
  let active = false;
  const goalPos = new THREE.Vector3();
  const goalTarget = new THREE.Vector3();

  const startTransition = (pos: THREE.Vector3, target: THREE.Vector3) => {
    goalPos.copy(pos);
    goalTarget.copy(target);
    active = true;
  };

  const setPreset = (preset: CameraViewPreset) => {
    const view = PRESET_VIEWS[preset];
    startTransition(
      new THREE.Vector3(...view.pos),
      new THREE.Vector3(...view.target)
    );
  };

  const focusEquipment = (eq: EquipmentItem) => {
    const p = plantToWorld(
      eq.position.easting,
      eq.position.northing,
      eq.position.elevation + eq.dimensions.height * 0.5
    );
    const span = Math.max(
      eq.dimensions.diameter,
      eq.dimensions.height,
      eq.dimensions.length ?? 0,
      2.2
    );
    const dist = span * 2.5 + 3.2;
    const target = new THREE.Vector3(p.x, p.y, p.z);
    const pos = new THREE.Vector3(p.x + dist * 0.72, p.y + dist * 0.52, p.z + dist * 0.76);
    startTransition(pos, target);
  };

  const resetCamera = () => {
    setPreset('ISO');
  };

  const cancelTransition = () => {
    active = false;
  };

  const update = (delta: number): boolean => {
    if (!active) return false;
    const lambda = 7.5;
    camera.position.x = THREE.MathUtils.damp(camera.position.x, goalPos.x, lambda, delta);
    camera.position.y = THREE.MathUtils.damp(camera.position.y, goalPos.y, lambda, delta);
    camera.position.z = THREE.MathUtils.damp(camera.position.z, goalPos.z, lambda, delta);

    controls.target.x = THREE.MathUtils.damp(controls.target.x, goalTarget.x, lambda, delta);
    controls.target.y = THREE.MathUtils.damp(controls.target.y, goalTarget.y, lambda, delta);
    controls.target.z = THREE.MathUtils.damp(controls.target.z, goalTarget.z, lambda, delta);

    const posDist = camera.position.distanceTo(goalPos);
    const targetDist = controls.target.distanceTo(goalTarget);
    if (posDist < 0.05 && targetDist < 0.05) {
      camera.position.copy(goalPos);
      controls.target.copy(goalTarget);
      active = false;
    }
    return active;
  };

  return {
    setPreset,
    focusEquipment,
    resetCamera,
    cancelTransition,
    update,
  };
}
