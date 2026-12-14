import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, EyeOff, FlaskConical } from 'lucide-react';
import { EquipmentItem } from '../types/plant';
import { INITIAL_PIPES, PLANT_SITE } from '../engine/equipmentData';

interface EngineeringDashboardProps {
  equipment: EquipmentItem[];
  onOpenDesignBasis: () => void;
  onHideHud: () => void;
}

export const EngineeringDashboard: React.FC<EngineeringDashboardProps> = ({
  equipment,
  onOpenDesignBasis,
  onHideHud,
}) => {
  const [minimized, setMinimized] = useState(false);

  const metrics = useMemo(() => {
    const totalEquipment = equipment.length;
    const storageTanks = equipment.filter((e) => e.category === 'Storage Tank').length;
    const pumps = equipment.filter((e) => e.category === 'Centrifugal Pump').length;
    const reactors = equipment.filter((e) => e.category === 'Agitated Reactor').length;
    const heatExchangers = equipment.filter((e) => e.category === 'Heat Exchanger').length;
    const processConnections = INITIAL_PIPES.length;

    return {
      totalEquipment,
      storageTanks,
      pumps,
      reactors,
      heatExchangers,
      processConnections,
    };
  }, [equipment]);

  return (
    <section
      aria-label="Engineering Drawing Dashboard"
      className="fixed top-3 right-3 z-20 w-[308px] bg-[#f8fafc] border border-slate-300 shadow-md text-slate-800 pointer-events-auto"
    >
      {/* CAD Drawing Title Block Header */}
      <div className="px-3 py-2 bg-slate-900 text-white border-b border-slate-700 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="text-[11px] font-bold tracking-wide truncate">
            {PLANT_SITE.shortProjectName}
          </div>
          <div className="text-[10px] text-slate-300 font-mono-tabular mt-0.5">
            {PLANT_SITE.drawingNumber} · REV {PLANT_SITE.revision} · {PLANT_SITE.documentStatus}
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onHideHud}
            title="Hide Overlays (Shortcut: H)"
            className="p-1 text-slate-300 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <EyeOff className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setMinimized((v) => !v)}
            title={minimized ? 'Expand Dashboard' : 'Minimize Dashboard'}
            className="p-1 text-slate-300 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
          >
            {minimized ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {!minimized && (
        <div className="p-2.5 space-y-2.5">
          {/* Document metadata strip */}
          <div className="text-[10px] text-slate-600 flex items-center justify-between border-b border-slate-200 pb-1.5">
            <span>{PLANT_SITE.documentTitle}</span>
            <span className="font-mono-tabular text-slate-800 font-medium">
              AREA: {PLANT_SITE.areaSqM.toLocaleString()} m² ({PLANT_SITE.widthMeters}×{PLANT_SITE.depthMeters}m)
            </span>
          </div>

          {/* Live Calculated Plant Metrics Grid */}
          <div className="grid grid-cols-3 gap-x-2 gap-y-2 text-left">
            <div className="border border-slate-200 bg-white px-2 py-1.5">
              <div className="text-[10px] text-slate-500 truncate">Total Equip.</div>
              <div className="text-sm font-bold font-mono-tabular text-slate-900">
                {metrics.totalEquipment}
              </div>
            </div>
            <div className="border border-slate-200 bg-white px-2 py-1.5">
              <div className="text-[10px] text-slate-500 truncate">Storage Tanks</div>
              <div className="text-sm font-bold font-mono-tabular text-slate-900">
                {metrics.storageTanks}
              </div>
            </div>
            <div className="border border-slate-200 bg-white px-2 py-1.5">
              <div className="text-[10px] text-slate-500 truncate">Pumps</div>
              <div className="text-sm font-bold font-mono-tabular text-slate-900">
                {metrics.pumps}
              </div>
            </div>
            <div className="border border-slate-200 bg-white px-2 py-1.5">
              <div className="text-[10px] text-slate-500 truncate">Reactors</div>
              <div className="text-sm font-bold font-mono-tabular text-slate-900">
                {metrics.reactors}
              </div>
            </div>
            <div className="border border-slate-200 bg-white px-2 py-1.5">
              <div className="text-[10px] text-slate-500 truncate">Heat Exch.</div>
              <div className="text-sm font-bold font-mono-tabular text-slate-900">
                {metrics.heatExchangers}
              </div>
            </div>
            <div className="border border-slate-200 bg-white px-2 py-1.5">
              <div className="text-[10px] text-slate-500 truncate">Connections</div>
              <div className="text-sm font-bold font-mono-tabular text-slate-900">
                {metrics.processConnections}
              </div>
            </div>
          </div>

          {/* Engineering Basis Button */}
          <button
            type="button"
            onClick={onOpenDesignBasis}
            className="w-full flex items-center justify-center gap-1.5 py-1.5 px-2.5 bg-white border border-slate-300 text-xs font-semibold text-blue-800 hover:bg-blue-50 hover:border-blue-400 transition-colors cursor-pointer"
          >
            <FlaskConical className="w-3.5 h-3.5" />
            <span>Process Design Basis (Lab Reference)</span>
          </button>
        </div>
      )}
    </section>
  );
};
