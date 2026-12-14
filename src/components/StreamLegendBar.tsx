import React from 'react';
import { StreamType } from '../types/plant';
import { STREAM_CONFIG } from '../engine/equipmentData';

interface StreamLegendBarProps {
  processFlowMode: boolean;
  measureMode: boolean;
}

const STREAM_ORDER: StreamType[] = [
  'feedstock',
  'methanol',
  'catalyst',
  'reaction',
  'biodiesel',
  'glycerol',
  'wash_water',
  'wastewater',
];

export const StreamLegendBar: React.FC<StreamLegendBarProps> = ({
  processFlowMode,
  measureMode,
}) => {
  return (
    <div className="fixed bottom-3 left-1/2 -translate-x-1/2 z-20 max-w-[96vw] bg-[#f8fafc] border border-slate-300 shadow-sm px-3 py-1.5 pointer-events-auto">
      <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[10px] text-slate-700">
        {STREAM_ORDER.map((stream) => {
          const cfg = STREAM_CONFIG[stream];
          return (
            <div key={stream} className="flex items-center gap-1.5 whitespace-nowrap">
              <span
                className="w-2.5 h-2.5 inline-block border border-slate-500/50"
                style={{ backgroundColor: cfg.color }}
              />
              <span className="font-medium">{cfg.label}</span>
            </div>
          );
        })}
        <span className="text-slate-300 hidden xl:inline" aria-hidden="true">
          |
        </span>
        <span className="text-slate-500 font-mono-tabular hidden xl:inline whitespace-nowrap">
          {measureMode
            ? 'MEASURE MODE: Click two points in 3D'
            : processFlowMode
              ? 'PROCESS FLOW MODE ACTIVE'
              : 'LMB Rotate · RMB Pan · Wheel Zoom · Dbl-Click Focus'}
        </span>
      </div>
    </div>
  );
};
