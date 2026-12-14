import React from 'react';
import { RotateCcw, X } from 'lucide-react';
import { ExperimentalDesignBasis } from '../types/plant';
import { DEFAULT_DESIGN_BASIS } from '../engine/equipmentData';

interface DesignBasisModalProps {
  open: boolean;
  basis: ExperimentalDesignBasis;
  onChange: (next: ExperimentalDesignBasis) => void;
  onClose: () => void;
}

export const DesignBasisModal: React.FC<DesignBasisModalProps> = ({
  open,
  basis,
  onChange,
  onClose,
}) => {
  if (!open) return null;

  const scale = Math.max(0.01, basis.scaleUpFactor);
  const unitFactor = basis.targetBatchUnit === 'L' ? 0.001 : 1;
  const volUnit = basis.targetBatchUnit;
  const massUnit = basis.targetBatchUnit === 'L' ? 'kg' : 'g';

  const scaledWco = basis.wcoVolumeMl * scale * unitFactor;
  const scaledMeoh = basis.methanolVolumeMl * scale * unitFactor;
  const scaledNaoh = basis.catalystMassG * scale * unitFactor;
  const scaledProduct = basis.biodieselProductMl * scale * unitFactor;
  const yieldPct =
    basis.wcoVolumeMl > 0 ? ((basis.biodieselProductMl / basis.wcoVolumeMl) * 100).toFixed(1) : '0.0';

  const updateNum = (field: keyof ExperimentalDesignBasis, raw: string) => {
    const val = parseFloat(raw);
    if (Number.isNaN(val) || val < 0) return;
    onChange({ ...basis, [field]: val });
  };

  return (
    <div className="fixed inset-0 z-40 bg-slate-900/55 flex items-center justify-center p-4">
      <div className="w-full max-w-xl bg-[#f8fafc] border border-slate-400 shadow-xl text-slate-800">
        {/* Header */}
        <div className="px-4 py-3 bg-slate-900 text-white flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold">Process Engineering Design Basis</h2>
            <p className="text-[11px] text-slate-300 font-mono-tabular">
              BD-PL-LAY-0001 · Experimental Reference & Future Scale-Up Worksheet
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-slate-300 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-4 text-xs">
          {/* Disclaimer */}
          <div className="p-2.5 bg-amber-50 border border-amber-300 text-amber-950 text-[11px] leading-relaxed">
            <strong>Engineering Notice:</strong> Default values reflect laboratory experimental
            batch data (350 mL WCO, 70 mL Methanol, 3.5 g NaOH, ~300 mL Biodiesel). These are
            laboratory reference figures and must not be interpreted as verified industrial plant
            throughput or certified commercial equipment sizing.
          </div>

          {/* Editable Experimental Reference Inputs */}
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="text-[11px] font-semibold text-slate-700">
                Waste Cooking Oil Basis (mL)
              </span>
              <input
                type="number"
                step="10"
                min="1"
                value={basis.wcoVolumeMl}
                onChange={(e) => updateNum('wcoVolumeMl', e.target.value)}
                className="mt-1 w-full px-2.5 py-1.5 bg-white border border-slate-300 font-mono-tabular text-xs"
              />
            </label>
            <label className="block">
              <span className="text-[11px] font-semibold text-slate-700">
                Methanol Basis (mL)
              </span>
              <input
                type="number"
                step="5"
                min="0"
                value={basis.methanolVolumeMl}
                onChange={(e) => updateNum('methanolVolumeMl', e.target.value)}
                className="mt-1 w-full px-2.5 py-1.5 bg-white border border-slate-300 font-mono-tabular text-xs"
              />
            </label>
            <label className="block">
              <span className="text-[11px] font-semibold text-slate-700">
                NaOH Catalyst Basis (g)
              </span>
              <input
                type="number"
                step="0.1"
                min="0"
                value={basis.catalystMassG}
                onChange={(e) => updateNum('catalystMassG', e.target.value)}
                className="mt-1 w-full px-2.5 py-1.5 bg-white border border-slate-300 font-mono-tabular text-xs"
              />
            </label>
            <label className="block">
              <span className="text-[11px] font-semibold text-slate-700">
                Reported Biodiesel Product (mL)
              </span>
              <input
                type="number"
                step="10"
                min="0"
                value={basis.biodieselProductMl}
                onChange={(e) => updateNum('biodieselProductMl', e.target.value)}
                className="mt-1 w-full px-2.5 py-1.5 bg-white border border-slate-300 font-mono-tabular text-xs"
              />
            </label>
          </div>

          {/* Conceptual Scale-Up Controls */}
          <div className="pt-3 border-t border-slate-200 grid grid-cols-2 gap-3">
            <label className="block">
              <span className="text-[11px] font-semibold text-slate-700">
                Conceptual Scale-Up Multiplier (×)
              </span>
              <input
                type="number"
                step="10"
                min="1"
                value={basis.scaleUpFactor}
                onChange={(e) => updateNum('scaleUpFactor', e.target.value)}
                className="mt-1 w-full px-2.5 py-1.5 bg-white border border-slate-300 font-mono-tabular text-xs"
              />
            </label>
            <div>
              <span className="text-[11px] font-semibold text-slate-700 block">Display Units</span>
              <div className="mt-1 grid grid-cols-2 gap-1">
                {(['mL', 'L'] as const).map((u) => (
                  <button
                    key={u}
                    type="button"
                    onClick={() => onChange({ ...basis, targetBatchUnit: u })}
                    className={`py-1.5 text-xs font-mono-tabular font-semibold border cursor-pointer ${
                      basis.targetBatchUnit === u
                        ? 'bg-blue-700 text-white border-blue-800'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                    }`}
                  >
                    {u === 'mL' ? 'mL / g' : 'L / kg'}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Calculated Scaled Batch Summary Table */}
          <div className="border border-slate-300 bg-white">
            <div className="px-3 py-1.5 bg-slate-100 border-b border-slate-300 text-[11px] font-semibold text-slate-800 flex justify-between">
              <span>Scaled Conceptual Batch Basis (×{scale})</span>
              <span className="font-mono-tabular text-slate-600">Apparent Yield: {yieldPct}% v/v</span>
            </div>
            <div className="grid grid-cols-4 divide-x divide-slate-200 text-center">
              <div className="p-2">
                <div className="text-[10px] text-slate-500">WCO Feed</div>
                <div className="font-mono-tabular font-bold text-slate-900 mt-0.5">
                  {scaledWco.toFixed(2)} {volUnit}
                </div>
              </div>
              <div className="p-2">
                <div className="text-[10px] text-slate-500">Methanol</div>
                <div className="font-mono-tabular font-bold text-slate-900 mt-0.5">
                  {scaledMeoh.toFixed(2)} {volUnit}
                </div>
              </div>
              <div className="p-2">
                <div className="text-[10px] text-slate-500">NaOH Catalyst</div>
                <div className="font-mono-tabular font-bold text-slate-900 mt-0.5">
                  {scaledNaoh.toFixed(2)} {massUnit}
                </div>
              </div>
              <div className="p-2">
                <div className="text-[10px] text-slate-500">Est. Biodiesel</div>
                <div className="font-mono-tabular font-bold text-emerald-800 mt-0.5">
                  {scaledProduct.toFixed(2)} {volUnit}
                </div>
              </div>
            </div>
          </div>

          <label className="block">
            <span className="text-[11px] font-semibold text-slate-700">Engineering Basis Notes</span>
            <textarea
              rows={2}
              value={basis.notes}
              onChange={(e) => onChange({ ...basis, notes: e.target.value })}
              className="mt-1 w-full px-2.5 py-1.5 bg-white border border-slate-300 text-[11px] leading-relaxed"
            />
          </label>
        </div>

        {/* Footer */}
        <div className="px-4 py-2.5 bg-slate-100 border-t border-slate-300 flex items-center justify-between">
          <button
            type="button"
            onClick={() => onChange({ ...DEFAULT_DESIGN_BASIS })}
            className="flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-950 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Experimental Defaults</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 cursor-pointer"
          >
            Apply & Close
          </button>
        </div>
      </div>
    </div>
  );
};
