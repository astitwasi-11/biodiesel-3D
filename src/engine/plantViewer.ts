import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  CameraViewPreset,
  EquipmentItem,
  MeasurementResult,
  PlantSection,
  SelectedNozzleInfo,
  VisibilityOptions,
} from '../types/plant';
import { INITIAL_PIPES, worldToPlant } from './equipmentData';
import { createPlantMaterialLibrary } from './materials';
import { createPlantScene } from './scene';
import { createSiteStructures } from './structures';
import { createEquipmentRegistry } from './equipment';
import { createPipingNetwork } from './piping';
import { createCameraController } from './camera';
import { createLabelManager } from './labels';
import { createMeasurementTool } from './measurement';

export interface PlantViewerCallbacks {
  onSelectEquipment: (equipmentId: string | null) => void;
  onSelectNozzle: (info: SelectedNozzleInfo | null) => void;
  onMeasurementUpdate: (result: MeasurementResult) => void;
  onWebGLContextError?: (message: string) => void;
}

export interface PlantViewerController {
  syncEquipment: (equipment: EquipmentItem[]) => void;
  setVisibility: (options: VisibilityOptions) => void;
  setSelectedEquipment: (equipmentId: string | null) => void;
  setActiveSection: (section: PlantSection | 'All') => void;
  setProcessFlowMode: (enabled: boolean) => void;
  setMeasureMode: (enabled: boolean) => void;
  clearMeasurement: () => void;
  setCameraPreset: (preset: CameraViewPreset) => void;
  focusEquipment: (equipmentId: string) => void;
  resetCamera: () => void;
  exportPngDataUrl: () => string;
  importGltfForEquipment: (equipmentId: string, file: File) => Promise<void>;
  clearGltfForEquipment: (equipmentId: string) => void;
  dispose: () => void;
}

export function createPlantViewer(
  container: HTMLElement,
  initialEquipment: EquipmentItem[],
  initialVisibility: VisibilityOptions,
  callbacks: PlantViewerCallbacks
): PlantViewerController {
  const sceneCtx = createPlantScene(container);
  const { scene, camera, renderer, labelRenderer, isSoftwareGl, maxAnisotropy } = sceneCtx;

  const materials = createPlantMaterialLibrary(maxAnisotropy, isSoftwareGl);
  const structures = createSiteStructures(materials);
  const equipmentRegistry = createEquipmentRegistry(materials);
  const piping = createPipingNetwork(materials);
  const labels = createLabelManager();
  const measurement = createMeasurementTool();

  scene.add(structures.root);
  scene.add(equipmentRegistry.root);
  scene.add(piping.root);
  scene.add(labels.root);
  scene.add(measurement.root);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = !isSoftwareGl;
  controls.dampingFactor = 0.065;
  controls.screenSpacePanning = true;
  controls.maxPolarAngle = Math.PI / 2 - 0.03;
  controls.minDistance = 4;
  controls.maxDistance = 95;
  controls.target.set(0, 1.8, -1.0);
  controls.update();

  const cameraCtrl = createCameraController(camera, controls);

  // Mutable engine state
  let currentEquipment = initialEquipment;
  let currentVisibility = { ...initialVisibility };
  let currentSelectedId: string | null = null;
  let currentSection: PlantSection | 'All' = 'All';
  let currentProcessFlowMode = false;
  let currentMeasureMode = false;
  let disposed = false;

  // Render loop state (supports smooth continuous animation on GPU and paced afterDraw on software WebGL)
  let frameId = 0;
  let lastTime = performance.now();
  let renderBusy = false;
  let renderDirty = false;

  const needsContinuousLoop = () =>
    (currentVisibility.piping && currentVisibility.flowDirection) || currentProcessFlowMode;

  const afterDraw = (cb: () => void) => {
    const gl = renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const status = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (status === gl.UNSIGNALED) {
        frameId = window.setTimeout(poll, 6);
      } else {
        if (sync) gl.deleteSync(sync);
        frameId = window.setTimeout(cb, 85);
      }
    };
    frameId = window.setTimeout(poll, 6);
  };

  const renderOnce = (delta: number) => {
    const transitioning = cameraCtrl.update(delta);
    controls.update();
    if (needsContinuousLoop()) {
      equipmentRegistry.updateAnimation(delta);
      piping.updateAnimation(delta, currentProcessFlowMode);
    }
    renderer.render(scene, camera);
    labelRenderer.render(scene, camera);
    return transitioning;
  };

  const scheduleNextFrame = () => {
    if (disposed) return;
    if (renderBusy) {
      renderDirty = true;
      return;
    }
    renderBusy = true;

    const executeFrame = () => {
      if (disposed) return;
      renderDirty = false;
      const now = performance.now();
      const delta = Math.min((now - lastTime) / 1000, 0.1);
      lastTime = now;

      const stillTransitioning = renderOnce(delta);

      const finish = () => {
        renderBusy = false;
        if (disposed) return;
        if (renderDirty || stillTransitioning || needsContinuousLoop()) {
          scheduleNextFrame();
        }
      };

      if (isSoftwareGl) {
        afterDraw(finish);
      } else {
        finish();
      }
    };

    frameId = requestAnimationFrame(executeFrame);
  };

  controls.addEventListener('start', () => {
    cameraCtrl.cancelTransition();
  });
  controls.addEventListener('change', () => {
    scheduleNextFrame();
  });

  // Apply visibility options to scene groups
  const applyVisibility = (vis: VisibilityOptions) => {
    currentVisibility = { ...vis };
    labels.setVisible(vis.labels);
    piping.setVisible(vis.piping);
    piping.setFlowVisible(vis.flowDirection);
    structures.structuresGroup.visible = vis.structures;
    equipmentRegistry.setNozzlesVisible(vis.nozzles);
    structures.foundationsGroup.visible = vis.foundations;
    structures.accessZonesGroup.visible = vis.accessZones;
    structures.boundaryGroup.visible = vis.plantBoundary;
    equipmentRegistry.setDimensionsVisible(vis.dimensions);
    structures.gridGroup.visible = vis.grid;
    scheduleNextFrame();
  };

  const handleLabelSelect = (eqId: string) => {
    if (currentMeasureMode) return;
    currentSelectedId = eqId;
    equipmentRegistry.applyHighlightState(currentSelectedId, currentSection, currentProcessFlowMode);
    labels.updateState(currentSelectedId, currentSection);
    callbacks.onSelectNozzle(null);
    callbacks.onSelectEquipment(eqId);
    scheduleNextFrame();
  };

  const rebuildPlant = () => {
    structures.rebuildFoundations(currentEquipment);
    equipmentRegistry.rebuildAll(
      currentEquipment,
      currentSelectedId,
      currentSection,
      currentProcessFlowMode,
      currentVisibility.nozzles,
      currentVisibility.dimensions
    );
    piping.rebuild(
      INITIAL_PIPES,
      equipmentRegistry.nozzleMap,
      currentSection,
      currentProcessFlowMode,
      currentVisibility.flowDirection
    );
    labels.rebuild(
      currentEquipment,
      currentSelectedId,
      currentSection,
      currentVisibility.labels,
      handleLabelSelect
    );
    applyVisibility(currentVisibility);
  };

  rebuildPlant();

  if (!isSoftwareGl) {
    renderer.compile(scene, camera);
  }
  scheduleNextFrame();

  // ---------------------------------------------------------------------------
  // RAYCASTING & POINTER INTERACTION
  // ---------------------------------------------------------------------------
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let pointerDownPos = { x: 0, y: 0 };
  let lastHoverCheck = 0;

  const setPointerFromEvent = (e: MouseEvent) => {
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  };

  const onPointerDown = (e: PointerEvent) => {
    pointerDownPos = { x: e.clientX, y: e.clientY };
  };

  const onPointerMove = (e: PointerEvent) => {
    const now = performance.now();
    if (now - lastHoverCheck < 55) return;
    lastHoverCheck = now;

    if (currentMeasureMode) {
      renderer.domElement.style.cursor = 'crosshair';
      return;
    }

    setPointerFromEvent(e);
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(equipmentRegistry.root.children, true);
    renderer.domElement.style.cursor = hits.length > 0 ? 'pointer' : 'grab';
  };

  const onClick = (e: MouseEvent) => {
    const moveDist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
    if (moveDist > 5) return; // Ignore orbit drag releases

    setPointerFromEvent(e);
    raycaster.setFromCamera(pointer, camera);

    if (currentMeasureMode) {
      const targets: THREE.Object3D[] = [
        ...equipmentRegistry.root.children,
        structures.groundPickMesh,
      ];
      const hits = raycaster.intersectObjects(targets, true);
      if (hits.length > 0) {
        const res = measurement.addPoint(hits[0].point);
        callbacks.onMeasurementUpdate(res);
        scheduleNextFrame();
      }
      return;
    }

    const hits = raycaster.intersectObjects(equipmentRegistry.root.children, true);
    if (hits.length === 0) {
      currentSelectedId = null;
      equipmentRegistry.applyHighlightState(null, currentSection, currentProcessFlowMode);
      labels.updateState(null, currentSection);
      callbacks.onSelectNozzle(null);
      callbacks.onSelectEquipment(null);
      scheduleNextFrame();
      return;
    }

    // Prioritize nozzle clicks if user clicked directly on a flange/stub
    const nozzleHit = hits.find((h) => h.object.userData?.isNozzle);
    if (nozzleHit) {
      const { equipmentId, nozzleId } = nozzleHit.object.userData as {
        equipmentId: string;
        nozzleId: string;
      };
      const anchor = equipmentRegistry.nozzleMap.get(nozzleId);
      const eq = currentEquipment.find((item) => item.id === equipmentId);
      if (anchor && eq) {
        currentSelectedId = equipmentId;
        equipmentRegistry.applyHighlightState(currentSelectedId, currentSection, currentProcessFlowMode);
        labels.updateState(currentSelectedId, currentSection);

        const plantPt = worldToPlant(anchor.worldPos.x, anchor.worldPos.y, anchor.worldPos.z);
        const connectedLines = INITIAL_PIPES.filter(
          (p) => p.fromNozzleId === nozzleId || p.toNozzleId === nozzleId
        ).map((p) => `${p.lineNumber} (${p.description})`);

        callbacks.onSelectEquipment(equipmentId);
        callbacks.onSelectNozzle({
          equipmentId,
          equipmentTag: eq.tag,
          nozzle: anchor.nozzle,
          worldEasting: plantPt.easting,
          worldNorthing: plantPt.northing,
          worldElevation: plantPt.elevation,
          connectedLines,
        });
        scheduleNextFrame();
        return;
      }
    }

    // Otherwise select equipment
    const eqHit = hits.find((h) => h.object.userData?.equipmentId);
    if (eqHit) {
      const eqId = eqHit.object.userData.equipmentId as string;
      currentSelectedId = eqId;
      equipmentRegistry.applyHighlightState(currentSelectedId, currentSection, currentProcessFlowMode);
      labels.updateState(currentSelectedId, currentSection);
      callbacks.onSelectNozzle(null);
      callbacks.onSelectEquipment(eqId);
      scheduleNextFrame();
    }
  };

  const onDoubleClick = (e: MouseEvent) => {
    if (currentMeasureMode) return;
    setPointerFromEvent(e);
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(equipmentRegistry.root.children, true);
    const eqHit = hits.find((h) => h.object.userData?.equipmentId);
    if (eqHit) {
      const eqId = eqHit.object.userData.equipmentId as string;
      const eq = currentEquipment.find((item) => item.id === eqId);
      if (eq) {
        currentSelectedId = eqId;
        equipmentRegistry.applyHighlightState(currentSelectedId, currentSection, currentProcessFlowMode);
        labels.updateState(currentSelectedId, currentSection);
        callbacks.onSelectNozzle(null);
        callbacks.onSelectEquipment(eqId);
        cameraCtrl.focusEquipment(eq);
        scheduleNextFrame();
      }
    }
  };

  const onContextLost = (event: Event) => {
    event.preventDefault();
    callbacks.onWebGLContextError?.('WebGL context was lost. Restoring 3D viewport...');
  };

  const onContextRestored = () => {
    callbacks.onWebGLContextError?.('');
    scheduleNextFrame();
  };

  renderer.domElement.addEventListener('pointerdown', onPointerDown);
  renderer.domElement.addEventListener('pointermove', onPointerMove);
  renderer.domElement.addEventListener('click', onClick);
  renderer.domElement.addEventListener('dblclick', onDoubleClick);
  renderer.domElement.addEventListener('webglcontextlost', onContextLost);
  renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

  const resizeObserver = new ResizeObserver((entries) => {
    const entry = entries[0];
    if (!entry) return;
    sceneCtx.resize(entry.contentRect.width, entry.contentRect.height);
    scheduleNextFrame();
  });
  resizeObserver.observe(container);

  // ---------------------------------------------------------------------------
  // PUBLIC CONTROLLER METHODS
  // ---------------------------------------------------------------------------
  return {
    syncEquipment: (equipment: EquipmentItem[]) => {
      currentEquipment = equipment;
      rebuildPlant();
    },

    setVisibility: (options: VisibilityOptions) => {
      applyVisibility(options);
    },

    setSelectedEquipment: (equipmentId: string | null) => {
      currentSelectedId = equipmentId;
      equipmentRegistry.applyHighlightState(currentSelectedId, currentSection, currentProcessFlowMode);
      labels.updateState(currentSelectedId, currentSection);
      scheduleNextFrame();
    },

    setActiveSection: (section: PlantSection | 'All') => {
      currentSection = section;
      equipmentRegistry.applyHighlightState(currentSelectedId, currentSection, currentProcessFlowMode);
      piping.applyHighlightState(currentSection, currentProcessFlowMode);
      labels.updateState(currentSelectedId, currentSection);
      scheduleNextFrame();
    },

    setProcessFlowMode: (enabled: boolean) => {
      currentProcessFlowMode = enabled;
      equipmentRegistry.applyHighlightState(currentSelectedId, currentSection, currentProcessFlowMode);
      piping.applyHighlightState(currentSection, currentProcessFlowMode);
      if (enabled) {
        piping.setVisible(true);
        piping.setFlowVisible(true);
      } else {
        piping.setVisible(currentVisibility.piping);
        piping.setFlowVisible(currentVisibility.flowDirection);
      }
      scheduleNextFrame();
    },

    setMeasureMode: (enabled: boolean) => {
      currentMeasureMode = enabled;
      renderer.domElement.style.cursor = enabled ? 'crosshair' : 'grab';
    },

    clearMeasurement: () => {
      const res = measurement.clear();
      callbacks.onMeasurementUpdate(res);
      scheduleNextFrame();
    },

    setCameraPreset: (preset: CameraViewPreset) => {
      cameraCtrl.setPreset(preset);
      scheduleNextFrame();
    },

    focusEquipment: (equipmentId: string) => {
      const eq = currentEquipment.find((e) => e.id === equipmentId);
      if (eq) {
        cameraCtrl.focusEquipment(eq);
        scheduleNextFrame();
      }
    },

    resetCamera: () => {
      cameraCtrl.resetCamera();
      scheduleNextFrame();
    },

    exportPngDataUrl: () => {
      renderer.render(scene, camera);
      return renderer.domElement.toDataURL('image/png');
    },

    importGltfForEquipment: async (equipmentId: string, file: File) => {
      await equipmentRegistry.attachCustomGltf(equipmentId, file);
      rebuildPlant();
    },

    clearGltfForEquipment: (equipmentId: string) => {
      equipmentRegistry.clearCustomGltf(equipmentId);
      rebuildPlant();
    },

    dispose: () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('click', onClick);
      renderer.domElement.removeEventListener('dblclick', onDoubleClick);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      controls.dispose();
      measurement.dispose();
      labels.dispose();
      piping.dispose();
      equipmentRegistry.dispose();
      structures.dispose();
      materials.dispose();
      sceneCtx.dispose();
    },
  };
}
