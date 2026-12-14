export type PlantSection =
  | 'Feedstock Preparation'
  | 'Transesterification'
  | 'Phase Separation'
  | 'Biodiesel Purification'
  | 'Product Storage'
  | 'By-product Handling'
  | 'Quality Control';

export type EquipmentCategory =
  | 'Storage Tank'
  | 'Process Vessel'
  | 'Filtration Unit'
  | 'Agitated Reactor'
  | 'Reactor Agitator'
  | 'Heat Exchanger'
  | 'Phase Separator'
  | 'Washing Unit'
  | 'Drying Unit'
  | 'Centrifugal Pump'
  | 'Quality Control Station';

export type EquipmentModelType =
  | 'vertical_storage_tank'
  | 'vertical_process_vessel'
  | 'filtration_unit'
  | 'reactor'
  | 'agitator'
  | 'heat_exchanger'
  | 'horizontal_separator'
  | 'washing_unit'
  | 'drying_unit'
  | 'pump'
  | 'qc_station';

export type StreamType =
  | 'feedstock'
  | 'methanol'
  | 'catalyst'
  | 'reaction'
  | 'biodiesel'
  | 'glycerol'
  | 'wash_water'
  | 'wastewater';

export type CameraViewPreset = 'ISO' | 'PLAN' | 'NORTH' | 'SOUTH' | 'EAST' | 'WEST';

export interface NozzleSpec {
  id: string;
  tag: string;
  direction: 'inlet' | 'outlet';
  service: string;
  stream: StreamType;
  nominalSize: string; // e.g. 'DN50 (2")'
  /** Angle around equipment vertical axis in degrees (0 = East/+X, 90 = North/-Z, 180 = West/-X, 270 = South/+Z) */
  angleDeg: number;
  /** Relative vertical height fraction (0..1) from bottom of equipment body, or exact offset for horizontal vessels */
  heightFraction: number;
  /** Optional axial position fraction (-0.45..0.45) for horizontal vessels */
  axialFraction?: number;
  /** Optional top/bottom head placement */
  placement?: 'shell' | 'top' | 'bottom';
  rating?: string;
}

export interface EquipmentDimensions {
  diameter: number; // meters (or width for rectangular QC shelter / pump skid)
  height: number; // meters
  length?: number; // meters (used for horizontal vessels, heat exchangers, pumps, QC station)
}

export interface EquipmentPosition {
  easting: number; // meters (0..48)
  northing: number; // meters (0..36)
  elevation: number; // base ground/support elevation in meters
}

export interface EquipmentItem {
  id: string;
  tag: string;
  name: string;
  category: EquipmentCategory;
  modelType: EquipmentModelType;
  section: PlantSection;
  dimensions: EquipmentDimensions;
  position: EquipmentPosition;
  orientationDeg: number;
  color: string;
  material: string;
  designBasisNote: string;
  processFunction: string;
  inletNozzles: NozzleSpec[];
  outletNozzles: NozzleSpec[];
  connectedEquipment: string[];
  hasCustomGltf?: boolean;
}

export interface PipeConnection {
  id: string;
  lineNumber: string;
  stream: StreamType;
  section: PlantSection;
  fromEquipmentId: string | null; // null = plant utility header
  fromNozzleId: string | null;
  fromFixedPoint?: { easting: number; northing: number; elevation: number };
  toEquipmentId: string | null; // null = plant drain/sump
  toNozzleId: string | null;
  toFixedPoint?: { easting: number; northing: number; elevation: number };
  diameterMm: number;
  usePipeRack?: boolean;
  rackElevation?: number;
  rackNorthing?: number;
  description: string;
}

export interface VisibilityOptions {
  labels: boolean;
  piping: boolean;
  structures: boolean;
  nozzles: boolean;
  foundations: boolean;
  accessZones: boolean;
  plantBoundary: boolean;
  dimensions: boolean;
  grid: boolean;
  flowDirection: boolean;
}

export interface ExperimentalDesignBasis {
  wcoVolumeMl: number;
  methanolVolumeMl: number;
  catalystMassG: number;
  biodieselProductMl: number;
  scaleUpFactor: number;
  targetBatchUnit: 'mL' | 'L';
  notes: string;
}

export interface MeasurementResult {
  pointA: { easting: number; northing: number; elevation: number } | null;
  pointB: { easting: number; northing: number; elevation: number } | null;
  distance: number | null;
  deltaE: number | null;
  deltaN: number | null;
  deltaEL: number | null;
}

export interface SelectedNozzleInfo {
  equipmentId: string;
  equipmentTag: string;
  nozzle: NozzleSpec;
  worldEasting: number;
  worldNorthing: number;
  worldElevation: number;
  connectedLines: string[];
}

export interface SavedPlantConfig {
  version: string;
  drawingNumber: string;
  savedAt: string;
  equipment: EquipmentItem[];
  designBasis: ExperimentalDesignBasis;
}
