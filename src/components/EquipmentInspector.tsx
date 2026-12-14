import React, { useRef, useState } from 'react';
import { Crosshair, Edit3, Eye, Upload, X } from 'lucide-react';
import { EquipmentItem, NozzleSpec, SelectedNozzleInfo } from '../types/plant';
import { STREAM_CONFIG } from '../engine/equipmentData';

interface EquipmentInspectorProps {
  equipment: EquipmentItem | null;
  allEquipment: EquipmentItem[];
  selectedNozzle: SelectedNozzleInfo | null;
  onClose: () => void;
  onFocus: (id: string) => void;
  onSelectConnected: (tagOrId: string) => void;
  onUpdateEquipment: (updated: EquipmentItem) => void;
  onImportGltf: (equipmentId: string, file: File) => void;
  onClearGltf: (equipmentId: string) => void;
}

export const EquipmentInspector: React.FC<EquipmentInspectorProps> = ({
  equipment,
  allEquipment,
  selectedNozzle,
  onClose,
  onFocus,
  onSelectConnected,
  onUpdateEquipment,
  onImportGltf,
  onClearGltf,
}) => {
  const [mode, setMode] = useState<'specs' | 'edit'>('specs');
  const gltfInputRef = useRef<HTMLInputElement>(null);

  if (!equipment) return null;

  const topElevation = equipment.position.elevation + equipment.dimensions.height;

  const updateField = <K extends keyof EquipmentItem>(key: K, value: EquipmentItem[K]) => {
    onUpdateEquipment({ ...equipment, [key]: value });
  };

  const updateDimension = (key: 'diameter' | 'height' | 'length', raw: string) => {
    const val = parseFloat(raw);
    if (Number.isNaN(val) || val < 0.2) return;
    onUpdateEquipment({
      ...equipment,
      dimensions: { ...equipment.dimensions, [key]: val },
    });
  };

  const updatePosition = (key: 'easting' | 'northing' | 'elevation', raw: string) => {
    const val = parseFloat(raw);
    if (Number.isNaN(val)) return;
    onUpdateEquipment({
      ...equipment,
      position: { ...equipment.position, [key]: val },
    });
  };

  const updateNozzle = (
    direction: 'inlet' | 'outlet',
    nozzleId: string,
    patch: Partial<NozzleSpec>
  ) => {
    const key = direction === 'inlet' ? 'inletNozzles' : 'outletNozzles';
    const nextList = equipment[key].map((n) => (n.id === nozzleId ? { ...n, ...patch } : n));
    onUpdateEquipment({ ...equipment, [key]: nextList });
  };

  return (
    <aside
      aria-label="Equipment Technical Information"
      className="fixed right-3 bottom-14 top-[236px] z-20 w-[308px] flex flex-col bg-[#f8fafc] border border-slate-300 shadow-md text-slate-800 pointer-events-auto"
    >
      {/* Header */}
      <div className="px-3 py-2 bg-slate-800 text-white flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="text-xs font-bold font-mono-tabular truncate">
            {equipment.tag} — {equipment.name}
          </div>
          <div className="text-[10px] text-slate-300 truncate">
            {equipment.category} · {equipment.section}
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => onFocus(equipment.id)}
            title="Focus Camera on Equipment"
            className="p-1 text-slate-300 hover:text-white hover:bg-slate-700 cursor-pointer"
          >
            <Crosshair className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onClose}
            title="Close Panel"
            className="p-1 text-slate-300 hover:text-white hover:bg-slate-700 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Mode Switcher */}
      <div className="grid grid-cols-2 bg-slate-100 border-b border-slate-300 p-1 gap-1">
        <button
          type="button"
          onClick={() => setMode('specs')}
          className={`flex items-center justify-center gap-1.5 py-1 text-[11px] font-semibold cursor-pointer ${
            mode === 'specs'
              ? 'bg-white text-blue-800 border border-slate-300'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Eye className="w-3 h-3" />
          <span>Data Sheet</span>
        </button>
        <button
          type="button"
          onClick={() => setMode('edit')}
          className={`flex items-center justify-center gap-1.5 py-1 text-[11px] font-semibold cursor-pointer ${
            mode === 'edit'
              ? 'bg-white text-blue-800 border border-slate-300'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Edit3 className="w-3 h-3" />
          <span>Edit 3D Model</span>
        </button>
      </div>

      {/* Scrollable Content */}
      <div className="flex-1 overflow-y-auto eng-scroll p-3 space-y-3 text-xs">
        {/* Highlighted Nozzle Card when a nozzle was directly clicked */}
        {selectedNozzle && selectedNozzle.equipmentId === equipment.id && (
          <div className="p-2.5 bg-blue-50 border border-blue-300 space-y-1">
            <div className="flex items-center justify-between">
              <span className="font-mono-tabular font-bold text-blue-950">
                NOZZLE {selectedNozzle.nozzle.tag} ({selectedNozzle.nozzle.direction.toUpperCase()})
              </span>
              <span className="font-mono-tabular text-[10px] font-semibold text-blue-800">
                {selectedNozzle.nozzle.nominalSize}
              </span>
            </div>
            <div className="text-[11px] text-slate-800">{selectedNozzle.nozzle.service}</div>
            <div className="text-[10px] font-mono-tabular text-slate-600">
              E {selectedNozzle.worldEasting}m · N {selectedNozzle.worldNorthing}m · EL{' '}
              {selectedNozzle.worldElevation}m · Rating: {selectedNozzle.nozzle.rating ?? 'TBD'}
            </div>
            {selectedNozzle.connectedLines.length > 0 && (
              <div className="text-[10px] text-slate-700 pt-1 border-t border-blue-200">
                Line: {selectedNozzle.connectedLines.join(', ')}
              </div>
            )}
          </div>
        )}

        {mode === 'specs' ? (
          <>
            {/* Key Technical Data Grid */}
            <div className="border border-slate-200 bg-white divide-y divide-slate-200">
              <div className="grid grid-cols-2 px-2.5 py-1.5">
                <span className="text-slate-500">Equipment Tag</span>
                <span className="font-mono-tabular font-semibold text-slate-900 text-right">
                  {equipment.tag}
                </span>
              </div>
              <div className="grid grid-cols-2 px-2.5 py-1.5">
                <span className="text-slate-500">Category</span>
                <span className="text-slate-900 text-right">{equipment.category}</span>
              </div>
              <div className="grid grid-cols-2 px-2.5 py-1.5">
                <span className="text-slate-500">Process Section</span>
                <span className="text-slate-900 text-right">{equipment.section}</span>
              </div>
              <div className="grid grid-cols-2 px-2.5 py-1.5">
                <span className="text-slate-500">Dimensions (Prelim.)</span>
                <span className="font-mono-tabular text-slate-900 text-right">
                  {equipment.dimensions.length
                    ? `${equipment.dimensions.length.toFixed(2)}L × ${equipment.dimensions.diameter.toFixed(2)}W × ${equipment.dimensions.height.toFixed(2)}H m`
                    : `Ø${equipment.dimensions.diameter.toFixed(2)} × ${equipment.dimensions.height.toFixed(2)}H m`}
                </span>
              </div>
              <div className="grid grid-cols-2 px-2.5 py-1.5">
                <span className="text-slate-500">Easting / Northing</span>
                <span className="font-mono-tabular text-slate-900 text-right">
                  E {equipment.position.easting.toFixed(2)}m · N {equipment.position.northing.toFixed(2)}m
                </span>
              </div>
              <div className="grid grid-cols-2 px-2.5 py-1.5">
                <span className="text-slate-500">Ground / Top EL</span>
                <span className="font-mono-tabular text-slate-900 text-right">
                  +{equipment.position.elevation.toFixed(2)}m / +{topElevation.toFixed(2)}m
                </span>
              </div>
              <div className="grid grid-cols-2 px-2.5 py-1.5">
                <span className="text-slate-500">Orientation</span>
                <span className="font-mono-tabular text-slate-900 text-right">
                  {equipment.orientationDeg}°
                </span>
              </div>
              <div className="px-2.5 py-1.5">
                <div className="text-slate-500 text-[11px]">Material of Construction</div>
                <div className="text-slate-900 font-medium mt-0.5">{equipment.material}</div>
              </div>
            </div>

            {/* Process Function */}
            <div>
              <div className="text-[11px] font-semibold text-slate-700 mb-1">Process Function</div>
              <p className="text-[11px] text-slate-700 bg-white border border-slate-200 p-2 leading-relaxed">
                {equipment.processFunction}
              </p>
              <p className="text-[10px] text-slate-500 mt-1">{equipment.designBasisNote}</p>
            </div>

            {/* Inlet Nozzles */}
            <div>
              <div className="text-[11px] font-semibold text-slate-700 mb-1">
                Inlet Nozzles ({equipment.inletNozzles.length})
              </div>
              {equipment.inletNozzles.length === 0 ? (
                <div className="text-[11px] text-slate-500">None</div>
              ) : (
                <div className="space-y-1">
                  {equipment.inletNozzles.map((n) => (
                    <div
                      key={n.id}
                      className="px-2 py-1.5 bg-white border border-slate-200 flex items-center justify-between gap-2 text-[11px]"
                    >
                      <div className="min-w-0">
                        <div className="font-mono-tabular font-semibold text-slate-900">
                          {n.tag} · {n.nominalSize}
                        </div>
                        <div className="text-[10px] text-slate-600 truncate">{n.service}</div>
                      </div>
                      <span
                        className="w-2.5 h-2.5 shrink-0 border border-slate-400"
                        style={{ backgroundColor: STREAM_CONFIG[n.stream].color }}
                        title={STREAM_CONFIG[n.stream].label}
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Outlet Nozzles */}
            <div>
              <div className="text-[11px] font-semibold text-slate-700 mb-1">
                Outlet Nozzles ({equipment.outletNozzles.length})
              </div>
              {equipment.outletNozzles.length === 0 ? (
                <div className="text-[11px] text-slate-500">None</div>
              ) : (
                <div className="space-y-1">
                  {equipment.outletNozzles.map((n) => (
                    <div
                      key={n.id}
                      className="px-2 py-1.5 bg-white border border-slate-200 flex items-center justify-between gap-2 text-[11px]"
                    >
                      <div className="min-w-0">
                        <div className="font-mono-tabular font-semibold text-slate-900">
                          {n.tag} · {n.nominalSize}
                        </div>
                        <div className="text-[10px] text-slate-600 truncate">{n.service}</div>
                      </div>
                      <span
                        className="w-2.5 h-2.5 shrink-0 border border-slate-400"
                        style={{ backgroundColor: STREAM_CONFIG[n.stream].color }}
                        title={STREAM_CONFIG[n.stream].label}
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Connected Equipment */}
            <div>
              <div className="text-[11px] font-semibold text-slate-700 mb-1">
                Connected Equipment
              </div>
              <div className="flex flex-wrap gap-1">
                {equipment.connectedEquipment.map((connId) => {
                  const target = allEquipment.find((e) => e.id === connId || e.tag === connId);
                  return (
                    <button
                      key={connId}
                      type="button"
                      onClick={() => onSelectConnected(target ? target.id : connId)}
                      className="px-2 py-1 bg-white border border-slate-300 font-mono-tabular text-[11px] font-semibold text-blue-800 hover:bg-blue-50 cursor-pointer"
                    >
                      {target ? target.tag : connId}
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        ) : (
          /* LIVE EDIT MODE */
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <label className="block">
                <span className="text-[10px] font-semibold text-slate-600">Equipment Tag</span>
                <input
                  type="text"
                  value={equipment.tag}
                  onChange={(e) => updateField('tag', e.target.value)}
                  className="mt-0.5 w-full px-2 py-1 bg-white border border-slate-300 font-mono-tabular text-xs"
                />
              </label>
              <label className="block">
                <span className="text-[10px] font-semibold text-slate-600">Equipment Color</span>
                <div className="mt-0.5 flex items-center gap-1.5">
                  <input
                    type="color"
                    value={equipment.color}
                    onChange={(e) => updateField('color', e.target.value)}
                    className="w-8 h-7 border border-slate-300 bg-white cursor-pointer"
                  />
                  <span className="font-mono-tabular text-[11px] text-slate-700">
                    {equipment.color.toUpperCase()}
                  </span>
                </div>
              </label>
            </div>

            <label className="block">
              <span className="text-[10px] font-semibold text-slate-600">Equipment Name</span>
              <input
                type="text"
                value={equipment.name}
                onChange={(e) => updateField('name', e.target.value)}
                className="mt-0.5 w-full px-2 py-1 bg-white border border-slate-300 text-xs"
              />
            </label>

            <label className="block">
              <span className="text-[10px] font-semibold text-slate-600">Material of Construction</span>
              <input
                type="text"
                value={equipment.material}
                onChange={(e) => updateField('material', e.target.value)}
                className="mt-0.5 w-full px-2 py-1 bg-white border border-slate-300 text-xs"
              />
            </label>

            {/* Dimensions */}
            <div className="pt-2 border-t border-slate-200">
              <div className="text-[11px] font-semibold text-slate-700 mb-1.5">
                Conceptual Dimensions (m)
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                <label className="block">
                  <span className="text-[10px] text-slate-600">
                    {equipment.modelType === 'qc_station' ? 'Width' : 'Dia'}
                  </span>
                  <input
                    type="number"
                    step="0.1"
                    min="0.4"
                    max="10"
                    value={equipment.dimensions.diameter}
                    onChange={(e) => updateDimension('diameter', e.target.value)}
                    className="mt-0.5 w-full px-1.5 py-1 bg-white border border-slate-300 font-mono-tabular text-xs"
                  />
                </label>
                <label className="block">
                  <span className="text-[10px] text-slate-600">Height</span>
                  <input
                    type="number"
                    step="0.1"
                    min="0.5"
                    max="12"
                    value={equipment.dimensions.height}
                    onChange={(e) => updateDimension('height', e.target.value)}
                    className="mt-0.5 w-full px-1.5 py-1 bg-white border border-slate-300 font-mono-tabular text-xs"
                  />
                </label>
                {equipment.dimensions.length !== undefined && (
                  <label className="block">
                    <span className="text-[10px] text-slate-600">Length</span>
                    <input
                      type="number"
                      step="0.1"
                      min="0.6"
                      max="12"
                      value={equipment.dimensions.length}
                      onChange={(e) => updateDimension('length', e.target.value)}
                      className="mt-0.5 w-full px-1.5 py-1 bg-white border border-slate-300 font-mono-tabular text-xs"
                    />
                  </label>
                )}
              </div>
            </div>

            {/* Position & Orientation */}
            <div className="pt-2 border-t border-slate-200">
              <div className="text-[11px] font-semibold text-slate-700 mb-1.5">
                Coordinates & Orientation
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <label className="block">
                  <span className="text-[10px] text-slate-600">Easting (m)</span>
                  <input
                    type="number"
                    step="0.5"
                    min="2"
                    max="46"
                    value={equipment.position.easting}
                    onChange={(e) => updatePosition('easting', e.target.value)}
                    className="mt-0.5 w-full px-1.5 py-1 bg-white border border-slate-300 font-mono-tabular text-xs"
                  />
                </label>
                <label className="block">
                  <span className="text-[10px] text-slate-600">Northing (m)</span>
                  <input
                    type="number"
                    step="0.5"
                    min="6"
                    max="34"
                    value={equipment.position.northing}
                    onChange={(e) => updatePosition('northing', e.target.value)}
                    className="mt-0.5 w-full px-1.5 py-1 bg-white border border-slate-300 font-mono-tabular text-xs"
                  />
                </label>
                <label className="block">
                  <span className="text-[10px] text-slate-600">Elevation (m)</span>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    max="10"
                    value={equipment.position.elevation}
                    onChange={(e) => updatePosition('elevation', e.target.value)}
                    className="mt-0.5 w-full px-1.5 py-1 bg-white border border-slate-300 font-mono-tabular text-xs"
                  />
                </label>
                <label className="block">
                  <span className="text-[10px] text-slate-600">Rotation (°)</span>
                  <input
                    type="number"
                    step="15"
                    min="0"
                    max="345"
                    value={equipment.orientationDeg}
                    onChange={(e) => {
                      const deg = parseFloat(e.target.value);
                      if (!Number.isNaN(deg)) updateField('orientationDeg', deg);
                    }}
                    className="mt-0.5 w-full px-1.5 py-1 bg-white border border-slate-300 font-mono-tabular text-xs"
                  />
                </label>
              </div>
            </div>

            {/* Nozzle Location Editing */}
            {(equipment.inletNozzles.length > 0 || equipment.outletNozzles.length > 0) && (
              <div className="pt-2 border-t border-slate-200 space-y-2">
                <div className="text-[11px] font-semibold text-slate-700">
                  Nozzle Angles & Elevations
                </div>
                {[...equipment.inletNozzles, ...equipment.outletNozzles].map((nozzle) => (
                  <div
                    key={nozzle.id}
                    className="p-2 bg-white border border-slate-200 space-y-1.5"
                  >
                    <div className="flex justify-between text-[10px] font-semibold text-slate-700">
                      <span className="font-mono-tabular">
                        {nozzle.tag} ({nozzle.direction})
                      </span>
                      <span className="text-slate-500 truncate max-w-[140px]">
                        {nozzle.nominalSize}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      <label className="block">
                        <span className="text-[10px] text-slate-500">Angle (°)</span>
                        <input
                          type="number"
                          step="15"
                          value={nozzle.angleDeg}
                          onChange={(e) => {
                            const v = parseFloat(e.target.value);
                            if (!Number.isNaN(v)) {
                              updateNozzle(nozzle.direction, nozzle.id, { angleDeg: v });
                            }
                          }}
                          className="w-full px-1.5 py-0.5 border border-slate-300 font-mono-tabular text-[11px]"
                        />
                      </label>
                      <label className="block">
                        <span className="text-[10px] text-slate-500">Height (0.1–0.95)</span>
                        <input
                          type="number"
                          step="0.05"
                          min="0.1"
                          max="0.95"
                          value={nozzle.heightFraction}
                          onChange={(e) => {
                            const v = parseFloat(e.target.value);
                            if (!Number.isNaN(v) && v >= 0.1 && v <= 0.95) {
                              updateNozzle(nozzle.direction, nozzle.id, { heightFraction: v });
                            }
                          }}
                          className="w-full px-1.5 py-0.5 border border-slate-300 font-mono-tabular text-[11px]"
                        />
                      </label>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* External GLTF / GLB Asset Loader */}
            <div className="pt-2 border-t border-slate-200 space-y-1.5">
              <div className="text-[11px] font-semibold text-slate-700">
                External 3D Asset (GLTF / GLB)
              </div>
              <input
                ref={gltfInputRef}
                type="file"
                accept=".glb,.gltf"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) onImportGltf(equipment.id, file);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                onClick={() => gltfInputRef.current?.click()}
                className="w-full flex items-center justify-center gap-1.5 py-1.5 px-2 bg-white border border-slate-300 text-[11px] font-semibold text-slate-800 hover:bg-slate-100 cursor-pointer"
              >
                <Upload className="w-3 h-3" />
                <span>Load Custom GLB / GLTF Model</span>
              </button>
              {equipment.hasCustomGltf && (
                <button
                  type="button"
                  onClick={() => onClearGltf(equipment.id)}
                  className="w-full py-1 text-[11px] text-red-700 hover:underline cursor-pointer"
                >
                  Revert to Procedural Model
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};
