import React, { useRef, useState } from 'react';
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Download,
  FileJson,
  FileSpreadsheet,
  FolderOpen,
  GitBranch,
  Layers,
  Maximize2,
  Minimize2,
  RotateCcw,
  Ruler,
  Save,
  Upload,
} from 'lucide-react';
import {
  CameraViewPreset,
  EquipmentItem,
  MeasurementResult,
  PlantSection,
  VisibilityOptions,
} from '../types/plant';
import { PLANT_SECTIONS } from '../engine/equipmentData';

interface ControlPanelProps {
  visibility: VisibilityOptions;
  onToggleVisibility: (key: keyof VisibilityOptions) => void;
  activeCamera: CameraViewPreset;
  onCameraPreset: (preset: CameraViewPreset) => void;
  onResetCamera: () => void;
  measureMode: boolean;
  onToggleMeasureMode: () => void;
  measurement: MeasurementResult;
  onClearMeasurement: () => void;
  activeSection: PlantSection | 'All';
  onSelectSection: (section: PlantSection | 'All') => void;
  processFlowMode: boolean;
  onToggleProcessFlowMode: () => void;
  equipment: EquipmentItem[];
  selectedEquipmentId: string | null;
  onSelectAndFocusEquipment: (id: string) => void;
  onExportPng: () => void;
  onExportCsv: () => void;
  onExportJson: () => void;
  onSaveConfig: () => void;
  onReloadConfig: () => void;
  onImportJson: (file: File) => void;
  onResetLayout: () => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  statusMessage: string | null;
}

const CAMERA_PRESETS: CameraViewPreset[] = ['ISO', 'PLAN', 'NORTH', 'SOUTH', 'EAST', 'WEST'];

const VISIBILITY_ITEMS: { key: keyof VisibilityOptions; label: string }[] = [
  { key: 'labels', label: 'Equipment Labels' },
  { key: 'piping', label: 'Process Piping' },
  { key: 'structures', label: 'Structural Framework' },
  { key: 'nozzles', label: 'Nozzle Connections' },
  { key: 'foundations', label: 'Equipment Foundations' },
  { key: 'accessZones', label: 'Access Zones' },
  { key: 'plantBoundary', label: 'Plant Boundary' },
  { key: 'dimensions', label: 'Equipment Dimensions' },
  { key: 'grid', label: 'Grid Visibility' },
  { key: 'flowDirection', label: 'Flow Direction' },
];

export const ControlPanel: React.FC<ControlPanelProps> = ({
  visibility,
  onToggleVisibility,
  activeCamera,
  onCameraPreset,
  onResetCamera,
  measureMode,
  onToggleMeasureMode,
  measurement,
  onClearMeasurement,
  activeSection,
  onSelectSection,
  processFlowMode,
  onToggleProcessFlowMode,
  equipment,
  selectedEquipmentId,
  onSelectAndFocusEquipment,
  onExportPng,
  onExportCsv,
  onExportJson,
  onSaveConfig,
  onReloadConfig,
  onImportJson,
  onResetLayout,
  isFullscreen,
  onToggleFullscreen,
  statusMessage,
}) => {
  const [collapsed, setCollapsed] = useState(false);
  const [tab, setTab] = useState<'layers' | 'sections' | 'export'>('layers');
  const jsonInputRef = useRef<HTMLInputElement>(null);

  if (collapsed) {
    return (
      <div className="fixed top-3 left-3 z-20 pointer-events-auto">
        <button
          type="button"
          onClick={() => setCollapsed(false)}
          className="flex items-center gap-2 px-3 py-2 bg-[#f8fafc] border border-slate-300 shadow-sm text-xs font-semibold text-slate-800 hover:bg-white hover:border-slate-400 transition-colors cursor-pointer"
        >
          <Layers className="w-3.5 h-3.5 text-blue-700" />
          <span className="whitespace-nowrap">Plot Plan Controls</span>
          <ChevronRight className="w-3.5 h-3.5 text-slate-500" />
        </button>
      </div>
    );
  }

  const filteredEquipment =
    activeSection === 'All'
      ? equipment
      : equipment.filter((item) => item.section === activeSection);

  return (
    <aside
      aria-label="Plant Layout Controls"
      className="fixed top-3 left-3 z-20 w-[284px] max-h-[calc(100vh-88px)] flex flex-col bg-[#f8fafc] border border-slate-300 shadow-md text-slate-800 pointer-events-auto"
    >
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2.5 bg-slate-900 text-white border-b border-slate-700">
        <div className="min-w-0">
          <div className="text-[11px] font-semibold tracking-wide truncate">
            LAYOUT CONTROL PANEL
          </div>
          <div className="text-[10px] text-slate-300 font-mono-tabular truncate">
            BD-PL-LAY-0001 · REV A
          </div>
        </div>
        <button
          type="button"
          onClick={() => setCollapsed(true)}
          title="Collapse Control Panel"
          className="p-1 text-slate-300 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
      </div>

      {/* Segmented Navigation Tabs */}
      <div className="grid grid-cols-3 bg-slate-100 border-b border-slate-300 p-1 gap-1">
        <button
          type="button"
          onClick={() => setTab('layers')}
          className={`flex items-center justify-center gap-1 py-1.5 text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
            tab === 'layers'
              ? 'bg-white text-blue-800 border border-slate-300 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Layers className="w-3 h-3" />
          <span>View</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('sections')}
          className={`flex items-center justify-center gap-1 py-1.5 text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
            tab === 'sections'
              ? 'bg-white text-blue-800 border border-slate-300 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <GitBranch className="w-3 h-3" />
          <span>Process</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('export')}
          className={`flex items-center justify-center gap-1 py-1.5 text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
            tab === 'export'
              ? 'bg-white text-blue-800 border border-slate-300 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Download className="w-3 h-3" />
          <span>Export</span>
        </button>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto eng-scroll p-3 space-y-4">
        {tab === 'layers' && (
          <>
            {/* Camera Views */}
            <section>
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-semibold text-slate-700 flex items-center gap-1.5">
                  <Camera className="w-3.5 h-3.5 text-slate-500" />
                  Camera Orientation
                </span>
                <button
                  type="button"
                  onClick={onResetCamera}
                  className="text-[11px] font-medium text-blue-700 hover:text-blue-900 cursor-pointer"
                >
                  Reset
                </button>
              </div>
              <div className="grid grid-cols-3 gap-1">
                {CAMERA_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => onCameraPreset(preset)}
                    className={`py-1.5 text-[11px] font-mono-tabular font-semibold border transition-colors cursor-pointer ${
                      activeCamera === preset
                        ? 'bg-blue-700 text-white border-blue-800'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </section>

            {/* Layer Visibility Toggles */}
            <section className="pt-3 border-t border-slate-200">
              <div className="text-[11px] font-semibold text-slate-700 mb-2">
                Display Layers
              </div>
              <div className="space-y-1.5">
                {VISIBILITY_ITEMS.map((item) => (
                  <label
                    key={item.key}
                    className="flex items-center gap-2.5 py-0.5 text-xs text-slate-700 hover:text-slate-950 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={visibility[item.key]}
                      onChange={() => onToggleVisibility(item.key)}
                      className="w-3.5 h-3.5 accent-blue-700 cursor-pointer"
                    />
                    <span className="truncate">{item.label}</span>
                  </label>
                ))}
              </div>
            </section>

            {/* Interactive Measurement Tool */}
            <section className="pt-3 border-t border-slate-200">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-semibold text-slate-700 flex items-center gap-1.5">
                  <Ruler className="w-3.5 h-3.5 text-slate-500" />
                  Distance Measurement
                </span>
                {(measurement.pointA || measurement.pointB) && (
                  <button
                    type="button"
                    onClick={onClearMeasurement}
                    className="text-[11px] font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={onToggleMeasureMode}
                className={`w-full py-2 px-3 text-xs font-semibold border transition-colors cursor-pointer ${
                  measureMode
                    ? 'bg-amber-600 text-white border-amber-700'
                    : 'bg-white text-slate-800 border-slate-300 hover:bg-slate-100'
                }`}
              >
                {measureMode ? 'Measuring: Click 2 Points in 3D' : 'Measure (Select Two Points)'}
              </button>

              {(measureMode || measurement.pointA) && (
                <div className="mt-2 p-2 bg-slate-100 border border-slate-200 text-[11px] font-mono-tabular space-y-1">
                  <div className="flex justify-between text-slate-600">
                    <span>Point A:</span>
                    <span className="text-slate-900">
                      {measurement.pointA
                        ? `E ${measurement.pointA.easting} / N ${measurement.pointA.northing} / EL ${measurement.pointA.elevation}`
                        : 'Select point...'}
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>Point B:</span>
                    <span className="text-slate-900">
                      {measurement.pointB
                        ? `E ${measurement.pointB.easting} / N ${measurement.pointB.northing} / EL ${measurement.pointB.elevation}`
                        : measurement.pointA
                          ? 'Select second point...'
                          : '—'}
                    </span>
                  </div>
                  {measurement.distance !== null && (
                    <div className="pt-1 mt-1 border-t border-slate-300 space-y-0.5">
                      <div className="flex justify-between font-semibold text-slate-950">
                        <span>3D Distance:</span>
                        <span>{measurement.distance.toFixed(2)} m</span>
                      </div>
                      <div className="flex justify-between text-[10px] text-slate-600">
                        <span>ΔE {measurement.deltaE?.toFixed(2)}m</span>
                        <span>ΔN {measurement.deltaN?.toFixed(2)}m</span>
                        <span>ΔEL {measurement.deltaEL?.toFixed(2)}m</span>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </section>
          </>
        )}

        {tab === 'sections' && (
          <>
            {/* Process Flow Mode */}
            <section>
              <div className="text-[11px] font-semibold text-slate-700 mb-2">
                Process Flow Visualization
              </div>
              <button
                type="button"
                onClick={onToggleProcessFlowMode}
                className={`w-full py-2 px-3 text-xs font-semibold border transition-colors cursor-pointer ${
                  processFlowMode
                    ? 'bg-emerald-700 text-white border-emerald-800'
                    : 'bg-white text-slate-800 border-slate-300 hover:bg-slate-100'
                }`}
              >
                {processFlowMode ? 'Process Flow Mode: Active' : 'Activate Process Flow Mode'}
              </button>
              <p className="mt-1.5 text-[11px] text-slate-600 leading-relaxed">
                Highlights feedstock, reaction, phase separation, purification, biodiesel product,
                and glycerol by-product pathways with directional flow indicators.
              </p>
            </section>

            {/* Plant Section Explorer */}
            <section className="pt-3 border-t border-slate-200">
              <div className="text-[11px] font-semibold text-slate-700 mb-2">
                Plant Section Explorer
              </div>
              <div className="space-y-1">
                <button
                  type="button"
                  onClick={() => onSelectSection('All')}
                  className={`w-full flex items-center justify-between px-2.5 py-1.5 text-xs border transition-colors cursor-pointer ${
                    activeSection === 'All'
                      ? 'bg-blue-700 text-white border-blue-800 font-semibold'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <span>All Plant Units</span>
                  <span className="font-mono-tabular text-[11px]">{equipment.length}</span>
                </button>
                {PLANT_SECTIONS.map((sec) => {
                  const count = equipment.filter((e) => e.section === sec).length;
                  const active = activeSection === sec;
                  return (
                    <button
                      key={sec}
                      type="button"
                      onClick={() => onSelectSection(sec)}
                      className={`w-full flex items-center justify-between px-2.5 py-1.5 text-xs border transition-colors cursor-pointer ${
                        active
                          ? 'bg-blue-700 text-white border-blue-800 font-semibold'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      <span className="truncate">{sec}</span>
                      <span className="font-mono-tabular text-[11px]">{count}</span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Equipment Quick Directory */}
            <section className="pt-3 border-t border-slate-200">
              <div className="text-[11px] font-semibold text-slate-700 mb-2">
                Equipment Register ({filteredEquipment.length})
              </div>
              <div className="space-y-1 max-h-44 overflow-y-auto eng-scroll pr-0.5">
                {filteredEquipment.map((eq) => (
                  <button
                    key={eq.id}
                    type="button"
                    onClick={() => onSelectAndFocusEquipment(eq.id)}
                    className={`w-full text-left px-2 py-1.5 text-[11px] border transition-colors cursor-pointer ${
                      selectedEquipmentId === eq.id
                        ? 'bg-blue-50 border-blue-600 text-blue-900 font-semibold'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-tabular font-semibold">{eq.tag}</span>
                      <span className="text-[10px] text-slate-500 truncate">{eq.category}</span>
                    </div>
                    <div className="text-[10px] text-slate-600 truncate">{eq.name}</div>
                  </button>
                ))}
              </div>
            </section>
          </>
        )}

        {tab === 'export' && (
          <>
            <section className="space-y-1.5">
              <div className="text-[11px] font-semibold text-slate-700 mb-2">
                Documentation Exports
              </div>
              <button
                type="button"
                onClick={onExportPng}
                className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium bg-white border border-slate-300 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-blue-700" />
                <span>Export 3D View (PNG)</span>
              </button>
              <button
                type="button"
                onClick={onExportCsv}
                className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium bg-white border border-slate-300 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" />
                <span>Export Equipment Register (CSV)</span>
              </button>
              <button
                type="button"
                onClick={onExportJson}
                className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium bg-white border border-slate-300 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <FileJson className="w-3.5 h-3.5 text-slate-700" />
                <span>Export Plant Layout Data (JSON)</span>
              </button>
            </section>

            <section className="pt-3 border-t border-slate-200 space-y-1.5">
              <div className="text-[11px] font-semibold text-slate-700 mb-2">
                Configuration Management
              </div>
              <button
                type="button"
                onClick={onSaveConfig}
                className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium bg-white border border-slate-300 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <Save className="w-3.5 h-3.5 text-blue-700" />
                <span>Save Layout Configuration</span>
              </button>
              <button
                type="button"
                onClick={onReloadConfig}
                className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium bg-white border border-slate-300 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <FolderOpen className="w-3.5 h-3.5 text-slate-700" />
                <span>Reload Saved Configuration</span>
              </button>
              <input
                ref={jsonInputRef}
                type="file"
                accept=".json,application/json"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) onImportJson(file);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                onClick={() => jsonInputRef.current?.click()}
                className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium bg-white border border-slate-300 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5 text-slate-700" />
                <span>Import Layout JSON File</span>
              </button>
            </section>

            <section className="pt-3 border-t border-slate-200 space-y-1.5">
              <div className="text-[11px] font-semibold text-slate-700 mb-2">
                Viewport & Reset
              </div>
              <button
                type="button"
                onClick={onToggleFullscreen}
                className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium bg-white border border-slate-300 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                {isFullscreen ? (
                  <Minimize2 className="w-3.5 h-3.5 text-slate-700" />
                ) : (
                  <Maximize2 className="w-3.5 h-3.5 text-slate-700" />
                )}
                <span>{isFullscreen ? 'Exit Full-Screen View' : 'Full-Screen Viewing Mode'}</span>
              </button>
              <button
                type="button"
                onClick={onResetCamera}
                className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium bg-white border border-slate-300 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <Camera className="w-3.5 h-3.5 text-slate-700" />
                <span>Reset Camera Orientation</span>
              </button>
              <button
                type="button"
                onClick={onResetLayout}
                className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium bg-white border border-red-300 text-red-700 hover:bg-red-50 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Equipment Arrangement</span>
              </button>
            </section>
          </>
        )}

        {statusMessage && (
          <div className="p-2 bg-slate-900 text-white text-[11px] font-medium">
            {statusMessage}
          </div>
        )}
      </div>
    </aside>
  );
};
