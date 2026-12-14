import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { EquipmentItem, PlantSection } from '../types/plant';
import { plantToWorld } from './equipmentData';

export interface LabelManager {
  root: THREE.Group;
  rebuild: (
    equipment: EquipmentItem[],
    selectedId: string | null,
    activeSection: PlantSection | 'All',
    visible: boolean,
    onLabelClick: (equipmentId: string) => void
  ) => void;
  updateState: (selectedId: string | null, activeSection: PlantSection | 'All') => void;
  setVisible: (visible: boolean) => void;
  dispose: () => void;
}

export function createLabelManager(): LabelManager {
  const root = new THREE.Group();
  root.name = 'EquipmentLabelsRoot';

  const labelEntries = new Map<
    string,
    { obj: CSS2DObject; el: HTMLButtonElement; section: PlantSection }
  >();

  let isVisible = true;

  const clear = () => {
    labelEntries.forEach(({ obj, el }) => {
      root.remove(obj);
      el.remove();
    });
    labelEntries.clear();
  };

  const updateState = (selectedId: string | null, activeSection: PlantSection | 'All') => {
    labelEntries.forEach(({ el, section }, id) => {
      el.classList.toggle('is-selected', id === selectedId);
      const dimmed = activeSection !== 'All' && section !== activeSection;
      el.classList.toggle('is-dimmed', dimmed);
      el.style.display = isVisible ? 'block' : 'none';
    });
  };

  const rebuild = (
    equipment: EquipmentItem[],
    selectedId: string | null,
    activeSection: PlantSection | 'All',
    visible: boolean,
    onLabelClick: (equipmentId: string) => void
  ) => {
    clear();
    isVisible = visible;
    root.visible = visible;

    equipment.forEach((eq) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'plant-eq-label';
      btn.textContent = eq.tag;
      btn.title = `${eq.tag} — ${eq.name}`;
      btn.style.display = visible ? 'block' : 'none';
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        onLabelClick(eq.id);
      });

      const obj = new CSS2DObject(btn);
      const pos = plantToWorld(
        eq.position.easting,
        eq.position.northing,
        eq.position.elevation + eq.dimensions.height + (eq.modelType === 'agitator' ? 0.55 : 0.42)
      );
      // Slight lateral offset for AG-201 so it never overlaps R-201 label
      const xOffset = eq.modelType === 'agitator' ? 0.85 : 0;
      obj.position.set(pos.x + xOffset, pos.y, pos.z);
      root.add(obj);

      labelEntries.set(eq.id, { obj, el: btn, section: eq.section });
    });

    updateState(selectedId, activeSection);
  };

  const setVisible = (visible: boolean) => {
    isVisible = visible;
    root.visible = visible;
    labelEntries.forEach(({ el }) => {
      el.style.display = visible ? 'block' : 'none';
    });
  };

  return {
    root,
    rebuild,
    updateState,
    setVisible,
    dispose: clear,
  };
}
