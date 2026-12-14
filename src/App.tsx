import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Eye } from 'lucide-react';
import {
  CameraViewPreset,
  EquipmentItem,
  ExperimentalDesignBasis,
  MeasurementResult,
  PlantSection,
  SelectedNozzleInfo,
  VisibilityOptions,
} from './types/plant';
import {
  DEFAULT_DESIGN_BASIS,
  DEFAULT_VISIBILITY,
  PLANT_SITE,
  clearSavedLayout,
  createInitialEquipment,
  generateEquipmentCSV,
  loadLayoutFromLocalStorage,
  saveLayoutToLocalStorage,
} from './engine/equipmentData';
import { PlantViewerController, createPlantViewer } from './engine/plantViewer';
import { ControlPanel } from './components/ControlPanel';
import { EngineeringDashboard } from './components/EngineeringDashboard';
import { EquipmentInspector } from './components/EquipmentInspector';
import { DesignBasisModal } from './components/DesignBasisModal';
import { StreamLegendBar } from './components/StreamLegendBar';

const EMPTY_MEASUREMENT: MeasurementResult = {
  pointA: null,
  pointB: null,
  distance: null,
  deltaE: null,
  deltaN: null,
  deltaEL: null,
};

function triggerBlobDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export default function App() {
  const viewportRef = useRef<HTMLDivElement>(null);
  const viewerRef = useRef<PlantViewerController | null>(null);

  // Load any previously saved layout config from localStorage if present
  const initialConfig = useMemo(() => loadLayoutFromLocalStorage(), []);

  const [equipment, setEquipment] = useState<EquipmentItem[]>(
    () => initialConfig?.equipment ?? createInitialEquipment()
  );
  const [designBasis, setDesignBasis] = useState<ExperimentalDesignBasis>(
    () => initialConfig?.designBasis ?? { ...DEFAULT_DESIGN_BASIS }
  );
  const [visibility, setVisibility] = useState<VisibilityOptions>(() => ({
    ...DEFAULT_VISIBILITY,
  }));
  const [activeCamera, setActiveCamera] = useState<CameraViewPreset>('ISO');
  const [selectedEquipmentId, setSelectedEquipmentId] = useState<string | null>(null);
  const [selectedNozzle, setSelectedNozzle] = useState<SelectedNozzleInfo | null>(null);
  const [activeSection, setActiveSection] = useState<PlantSection | 'All'>('All');
  const [processFlowMode, setProcessFlowMode] = useState(false);
  const [measureMode, setMeasureMode] = useState(false);
  const [measurement, setMeasurement] = useState<MeasurementResult>(EMPTY_MEASUREMENT);
  const [designBasisOpen, setDesignBasisOpen] = useState(false);
  const [hudHidden, setHudHidden] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);

  const initialEquipmentRef = useRef(equipment);
  const initialVisibilityRef = useRef(visibility);

  const flashStatus = useCallback((msg: string) => {
    setStatusMessage(msg);
    window.setTimeout(() => {
      setStatusMessage((prev) => (prev === msg ? null : prev));
    }, 3500);
  }, []);

  // Mount Three.js engine once in isolated container ref
  useEffect(() => {
    const container = viewportRef.current;
    if (!container) return;

    try {
      const controller = createPlantViewer(
        container,
        initialEquipmentRef.current,
        initialVisibilityRef.current,
        {
          onSelectEquipment: (id) => setSelectedEquipmentId(id),
          onSelectNozzle: (info) => setSelectedNozzle(info),
          onMeasurementUpdate: (res) => setMeasurement(res),
          onWebGLContextError: (msg) => setWebglError(msg || null),
        }
      );
      viewerRef.current = controller;

      return () => {
        controller.dispose();
        viewerRef.current = null;
      };
    } catch (err) {
      setWebglError(
        err instanceof Error ? err.message : 'Unable to initialize 3D WebGL viewport.'
      );
      return undefined;
    }
  }, []);

  // Sync equipment array changes to 3D scene
  const isFirstEquipSync = useRef(true);
  useEffect(() => {
    if (isFirstEquipSync.current) {
      isFirstEquipSync.current = false;
      return;
    }
    viewerRef.current?.syncEquipment(equipment);
  }, [equipment]);

  // Sync visibility toggles
  useEffect(() => {
    viewerRef.current?.setVisibility(visibility);
  }, [visibility]);

  // Sync section filter
  useEffect(() => {
    viewerRef.current?.setActiveSection(activeSection);
  }, [activeSection]);

  // Sync process flow mode
  useEffect(() => {
    viewerRef.current?.setProcessFlowMode(processFlowMode);
  }, [processFlowMode]);

  // Sync measure mode
  useEffect(() => {
    viewerRef.current?.setMeasureMode(measureMode);
  }, [measureMode]);

  // Keyboard shortcuts & fullscreen listener
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.key === 'h' || e.key === 'H') {
        setHudHidden((v) => !v);
      } else if (e.key === 'Escape') {
        setMeasureMode(false);
        setDesignBasisOpen(false);
      }
    };

    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };

    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('fullscreenchange', onFsChange);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('fullscreenchange', onFsChange);
    };
  }, []);

  const selectedEquipment = useMemo(
    () => equipment.find((e) => e.id === selectedEquipmentId) ?? null,
    [equipment, selectedEquipmentId]
  );

  const handleToggleVisibility = useCallback((key: keyof VisibilityOptions) => {
    setVisibility((prev) => ({ ...prev, [key]: !prev[key] }));
  }, []);

  const handleCameraPreset = useCallback((preset: CameraViewPreset) => {
    setActiveCamera(preset);
    viewerRef.current?.setCameraPreset(preset);
  }, []);

  const handleResetCamera = useCallback(() => {
    setActiveCamera('ISO');
    viewerRef.current?.resetCamera();
  }, []);

  const handleToggleMeasureMode = useCallback(() => {
    setMeasureMode((prev) => {
      const next = !prev;
      if (!next) {
        viewerRef.current?.clearMeasurement();
      }
      return next;
    });
  }, []);

  const handleClearMeasurement = useCallback(() => {
    viewerRef.current?.clearMeasurement();
  }, []);

  const handleSelectAndFocusEquipment = useCallback((id: string) => {
    setSelectedEquipmentId(id);
    setSelectedNozzle(null);
    viewerRef.current?.setSelectedEquipment(id);
    viewerRef.current?.focusEquipment(id);
  }, []);

  const handleUpdateEquipment = useCallback((updated: EquipmentItem) => {
    setEquipment((prev) => {
      const next = prev.map((item) => (item.id === updated.id ? updated : item));
      // Keep AG-201 co-located above R-201 if R-201 is repositioned or resized
      if (updated.id === 'R-201') {
        return next.map((item) =>
          item.id === 'AG-201'
            ? {
                ...item,
                position: {
                  easting: updated.position.easting,
                  northing: updated.position.northing,
                  elevation: Number((updated.position.elevation + updated.dimensions.height).toFixed(2)),
                },
              }
            : item
        );
      }
      return next;
    });
  }, []);

  const handleExportPng = useCallback(() => {
    const dataUrl = viewerRef.current?.exportPngDataUrl();
    if (!dataUrl) return;
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `${PLANT_SITE.drawingNumber}_3D_View.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    flashStatus('Exported 3D viewport snapshot (PNG).');
  }, [flashStatus]);

  const handleExportCsv = useCallback(() => {
    const csv = generateEquipmentCSV(equipment);
    triggerBlobDownload(`${PLANT_SITE.drawingNumber}_Equipment_Register.csv`, csv, 'text/csv;charset=utf-8');
    flashStatus('Exported equipment register (CSV).');
  }, [equipment, flashStatus]);

  const handleExportJson = useCallback(() => {
    const payload = {
      drawingNumber: PLANT_SITE.drawingNumber,
      revision: PLANT_SITE.revision,
      projectName: PLANT_SITE.projectName,
      exportedAt: new Date().toISOString(),
      designBasis,
      equipment,
    };
    triggerBlobDownload(
      `${PLANT_SITE.drawingNumber}_Plant_Layout.json`,
      JSON.stringify(payload, null, 2),
      'application/json'
    );
    flashStatus('Exported plant layout data (JSON).');
  }, [equipment, designBasis, flashStatus]);

  const handleSaveConfig = useCallback(() => {
    saveLayoutToLocalStorage(equipment, designBasis);
    flashStatus('Layout configuration saved locally.');
  }, [equipment, designBasis, flashStatus]);

  const handleReloadConfig = useCallback(() => {
    const loaded = loadLayoutFromLocalStorage();
    if (!loaded) {
      flashStatus('No saved configuration found.');
      return;
    }
    setEquipment(loaded.equipment);
    if (loaded.designBasis) setDesignBasis(loaded.designBasis);
    flashStatus('Reloaded saved layout configuration.');
  }, [flashStatus]);

  const handleImportJson = useCallback(
    async (file: File) => {
      try {
        const text = await file.text();
        const parsed = JSON.parse(text);
        if (Array.isArray(parsed.equipment) && parsed.equipment.length > 0) {
          setEquipment(parsed.equipment);
          if (parsed.designBasis) setDesignBasis(parsed.designBasis);
          flashStatus(`Imported layout from ${file.name}.`);
        } else {
          flashStatus('Invalid JSON layout file.');
        }
      } catch {
        flashStatus('Failed to parse JSON layout file.');
      }
    },
    [flashStatus]
  );

  const handleResetLayout = useCallback(() => {
    clearSavedLayout();
    setEquipment(createInitialEquipment());
    setDesignBasis({ ...DEFAULT_DESIGN_BASIS });
    setSelectedEquipmentId(null);
    setSelectedNozzle(null);
    setActiveSection('All');
    setProcessFlowMode(false);
    setMeasureMode(false);
    viewerRef.current?.clearMeasurement();
    viewerRef.current?.resetCamera();
    setActiveCamera('ISO');
    flashStatus('Plant layout reset to conceptual defaults.');
  }, [flashStatus]);

  const handleToggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {
        flashStatus('Fullscreen blocked by browser iframe policy.');
      });
    } else {
      document.exitFullscreen?.();
    }
  }, [flashStatus]);

  const handleImportGltf = useCallback(
    async (equipmentId: string, file: File) => {
      try {
        await viewerRef.current?.importGltfForEquipment(equipmentId, file);
        setEquipment((prev) =>
          prev.map((item) => (item.id === equipmentId ? { ...item, hasCustomGltf: true } : item))
        );
        flashStatus(`Loaded GLTF model onto ${equipmentId}.`);
      } catch {
        flashStatus('Unable to load GLTF/GLB file.');
      }
    },
    [flashStatus]
  );

  const handleClearGltf = useCallback(
    (equipmentId: string) => {
      viewerRef.current?.clearGltfForEquipment(equipmentId);
      setEquipment((prev) =>
        prev.map((item) => (item.id === equipmentId ? { ...item, hasCustomGltf: false } : item))
      );
      flashStatus(`Restored procedural model for ${equipmentId}.`);
    },
    [flashStatus]
  );

  return (
    <main className="relative w-full h-full overflow-hidden bg-[#D7DFE8]">
      {/* Isolated 3D WebGL Viewport Mount Container */}
      <div
        ref={viewportRef}
        className="absolute inset-0 w-full h-full"
        aria-label="3D Biodiesel Plant Interactive Plot Plan"
      />

      {webglError && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-200/95 p-6">
          <div className="max-w-md bg-white border border-slate-300 p-5 shadow-md text-sm text-slate-800">
            <h1 className="font-bold text-slate-900">3D Viewport Notice</h1>
            <p className="mt-1 text-xs text-slate-600">{webglError}</p>
          </div>
        </div>
      )}

      {/* HUD Overlays (Toggleable via Hide HUD / Shortcut H) */}
      {!hudHidden ? (
        <>
          <ControlPanel
            visibility={visibility}
            onToggleVisibility={handleToggleVisibility}
            activeCamera={activeCamera}
            onCameraPreset={handleCameraPreset}
            onResetCamera={handleResetCamera}
            measureMode={measureMode}
            onToggleMeasureMode={handleToggleMeasureMode}
            measurement={measurement}
            onClearMeasurement={handleClearMeasurement}
            activeSection={activeSection}
            onSelectSection={setActiveSection}
            processFlowMode={processFlowMode}
            onToggleProcessFlowMode={() => setProcessFlowMode((v) => !v)}
            equipment={equipment}
            selectedEquipmentId={selectedEquipmentId}
            onSelectAndFocusEquipment={handleSelectAndFocusEquipment}
            onExportPng={handleExportPng}
            onExportCsv={handleExportCsv}
            onExportJson={handleExportJson}
            onSaveConfig={handleSaveConfig}
            onReloadConfig={handleReloadConfig}
            onImportJson={handleImportJson}
            onResetLayout={handleResetLayout}
            isFullscreen={isFullscreen}
            onToggleFullscreen={handleToggleFullscreen}
            statusMessage={statusMessage}
          />

          <EngineeringDashboard
            equipment={equipment}
            onOpenDesignBasis={() => setDesignBasisOpen(true)}
            onHideHud={() => setHudHidden(true)}
          />

          <EquipmentInspector
            equipment={selectedEquipment}
            allEquipment={equipment}
            selectedNozzle={selectedNozzle}
            onClose={() => {
              setSelectedEquipmentId(null);
              setSelectedNozzle(null);
              viewerRef.current?.setSelectedEquipment(null);
            }}
            onFocus={(id) => viewerRef.current?.focusEquipment(id)}
            onSelectConnected={handleSelectAndFocusEquipment}
            onUpdateEquipment={handleUpdateEquipment}
            onImportGltf={handleImportGltf}
            onClearGltf={handleClearGltf}
          />

          <StreamLegendBar processFlowMode={processFlowMode} measureMode={measureMode} />
        </>
      ) : (
        <button
          type="button"
          onClick={() => setHudHidden(false)}
          className="fixed top-3 right-3 z-20 flex items-center gap-1.5 px-3 py-1.5 bg-slate-900 text-white text-xs font-semibold border border-slate-700 shadow-md hover:bg-slate-800 cursor-pointer"
        >
          <Eye className="w-3.5 h-3.5" />
          <span>Show Engineering HUD (H)</span>
        </button>
      )}

      <DesignBasisModal
        open={designBasisOpen}
        basis={designBasis}
        onChange={setDesignBasis}
        onClose={() => setDesignBasisOpen(false)}
      />
    </main>
  );
}
