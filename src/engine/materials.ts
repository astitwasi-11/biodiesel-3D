import * as THREE from 'three';

export interface PlantMaterialLibrary {
  concreteFloor: THREE.MeshStandardMaterial;
  outerTerrain: THREE.MeshStandardMaterial;
  concreteFoundation: THREE.MeshStandardMaterial;
  asphaltRoad: THREE.MeshStandardMaterial;
  walkway: THREE.MeshStandardMaterial;
  clearanceZone: THREE.MeshStandardMaterial;
  structuralSteel: THREE.MeshStandardMaterial;
  steelGrating: THREE.MeshStandardMaterial;
  safetyYellow: THREE.MeshStandardMaterial;
  stainlessSteel: THREE.MeshStandardMaterial;
  darkSteel: THREE.MeshStandardMaterial;
  motorHousing: THREE.MeshStandardMaterial;
  flangeSteel: THREE.MeshStandardMaterial;
  sightGlass: THREE.MeshPhysicalMaterial;
  boundaryPost: THREE.MeshStandardMaterial;
  controlCabinet: THREE.MeshStandardMaterial;
  hmiScreen: THREE.MeshStandardMaterial;
  northArrowMat: THREE.MeshStandardMaterial;
  createEquipmentMaterial: (hexColor: string, metalness?: number, roughness?: number) => THREE.MeshStandardMaterial;
  dispose: () => void;
}

function createConcreteTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#c8cfd6';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle industrial aggregate variation
  for (let i = 0; i < 4500; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const shade = 188 + Math.floor(Math.random() * 24);
    ctx.fillStyle = `rgb(${shade}, ${shade + 4}, ${shade + 8})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Subtle concrete slab control joints
  ctx.strokeStyle = 'rgba(100, 116, 139, 0.25)';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, 510, 510);
  ctx.beginPath();
  ctx.moveTo(256, 0);
  ctx.lineTo(256, 512);
  ctx.moveTo(0, 256);
  ctx.lineTo(512, 256);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 6);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createAsphaltTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#47505a';
  ctx.fillRect(0, 0, 512, 256);

  for (let i = 0; i < 3200; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 256;
    const v = 60 + Math.floor(Math.random() * 26);
    ctx.fillStyle = `rgb(${v}, ${v + 4}, ${v + 9})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Edge solid white lines
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(0, 14, 512, 6);
  ctx.fillRect(0, 236, 512, 6);

  // Dashed yellow centerline
  ctx.fillStyle = '#facc15';
  for (let x = 20; x < 512; x += 96) {
    ctx.fillRect(x, 124, 52, 8);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(6, 1);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createClearanceTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = 'rgba(250, 204, 21, 0.16)';
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = 'rgba(202, 138, 4, 0.55)';
  ctx.lineWidth = 10;
  for (let i = -256; i < 512; i += 40) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 256, 256);
    ctx.stroke();
  }

  ctx.strokeStyle = '#ca8a04';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 248, 248);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createGratingTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#52606d';
  ctx.fillRect(0, 0, 128, 128);

  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 3;
  for (let i = 0; i <= 128; i += 16) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 128);
    ctx.moveTo(0, i);
    ctx.lineTo(128, i);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 4);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createNorthArrowTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, 256, 256);

  // Outer circle
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(128, 128, 96, 0, Math.PI * 2);
  ctx.stroke();

  // North arrow pointing UP (-Z on plane rotated -PI/2 around X)
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.moveTo(128, 22);
  ctx.lineTo(164, 152);
  ctx.lineTo(128, 126);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#64748b';
  ctx.beginPath();
  ctx.moveTo(128, 22);
  ctx.lineTo(92, 152);
  ctx.lineTo(128, 126);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#0f172a';
  ctx.font = '700 44px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('N', 128, 198);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createHmiTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 160;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 256, 160);

  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 3;
  ctx.strokeRect(8, 8, 240, 144);

  ctx.fillStyle = '#38bdf8';
  ctx.font = '600 14px monospace';
  ctx.fillText('QC-501 ANALYZER', 20, 32);

  ctx.fillStyle = '#22c55e';
  ctx.fillRect(20, 48, 80, 12);
  ctx.fillStyle = '#eab308';
  ctx.fillRect(20, 72, 110, 12);
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(20, 96, 65, 12);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '500 11px monospace';
  ctx.fillText('BD-PL-LAY-0001', 20, 136);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createPlantMaterialLibrary(
  maxAnisotropy: number,
  isSoftwareGl: boolean
): PlantMaterialLibrary {
  const textures: THREE.Texture[] = [];
  const materials: THREE.Material[] = [];

  const concreteTex = createConcreteTexture(maxAnisotropy);
  const asphaltTex = createAsphaltTexture(maxAnisotropy);
  const clearanceTex = createClearanceTexture(maxAnisotropy);
  const gratingTex = createGratingTexture(maxAnisotropy);
  const northTex = createNorthArrowTexture(maxAnisotropy);
  const hmiTex = createHmiTexture(maxAnisotropy);
  textures.push(concreteTex, asphaltTex, clearanceTex, gratingTex, northTex, hmiTex);

  const concreteFloor = new THREE.MeshStandardMaterial({
    map: concreteTex,
    roughness: 0.88,
    metalness: 0.04,
  });

  const outerTerrain = new THREE.MeshStandardMaterial({
    color: 0xc2cbd4,
    roughness: 0.96,
    metalness: 0.0,
  });

  const concreteFoundation = new THREE.MeshStandardMaterial({
    color: 0x9aa4af,
    roughness: 0.86,
    metalness: 0.05,
  });

  const asphaltRoad = new THREE.MeshStandardMaterial({
    map: asphaltTex,
    roughness: 0.9,
    metalness: 0.05,
  });

  const walkway = new THREE.MeshStandardMaterial({
    color: 0x9fb0bf,
    roughness: 0.84,
    metalness: 0.06,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const clearanceZone = new THREE.MeshStandardMaterial({
    map: clearanceTex,
    transparent: true,
    opacity: 0.85,
    roughness: 0.85,
    metalness: 0.0,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });

  const structuralSteel = new THREE.MeshStandardMaterial({
    color: 0x374151,
    roughness: 0.45,
    metalness: 0.72,
  });

  const steelGrating = new THREE.MeshStandardMaterial({
    map: gratingTex,
    roughness: 0.55,
    metalness: 0.65,
  });

  const safetyYellow = new THREE.MeshStandardMaterial({
    color: 0xeab308,
    roughness: 0.42,
    metalness: 0.25,
  });

  const stainlessSteel = new THREE.MeshStandardMaterial({
    color: 0xd1d9e0,
    roughness: 0.26,
    metalness: 0.85,
  });

  const darkSteel = new THREE.MeshStandardMaterial({
    color: 0x1f2937,
    roughness: 0.48,
    metalness: 0.78,
  });

  const motorHousing = new THREE.MeshStandardMaterial({
    color: 0x1e3a5f,
    roughness: 0.38,
    metalness: 0.65,
  });

  const flangeSteel = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    roughness: 0.36,
    metalness: 0.78,
  });

  const sightGlass = new THREE.MeshPhysicalMaterial({
    color: 0xdbeafe,
    roughness: 0.1,
    metalness: 0.05,
    transmission: isSoftwareGl ? 0 : 0.75,
    transparent: true,
    opacity: isSoftwareGl ? 0.45 : 0.9,
    ior: 1.5,
  });

  const boundaryPost = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    roughness: 0.45,
    metalness: 0.35,
  });

  const controlCabinet = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.4,
    metalness: 0.35,
  });

  const hmiScreen = new THREE.MeshStandardMaterial({
    map: hmiTex,
    roughness: 0.2,
    metalness: 0.1,
    emissive: new THREE.Color(0x0c4a6e),
    emissiveIntensity: 0.35,
  });

  const northArrowMat = new THREE.MeshStandardMaterial({
    map: northTex,
    transparent: true,
    roughness: 0.8,
    metalness: 0.0,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });

  materials.push(
    concreteFloor,
    outerTerrain,
    concreteFoundation,
    asphaltRoad,
    walkway,
    clearanceZone,
    structuralSteel,
    steelGrating,
    safetyYellow,
    stainlessSteel,
    darkSteel,
    motorHousing,
    flangeSteel,
    sightGlass,
    boundaryPost,
    controlCabinet,
    hmiScreen,
    northArrowMat
  );

  const createEquipmentMaterial = (
    hexColor: string,
    metalness = 0.42,
    roughness = 0.38
  ) => {
    return new THREE.MeshStandardMaterial({
      color: new THREE.Color(hexColor),
      metalness,
      roughness,
    });
  };

  return {
    concreteFloor,
    outerTerrain,
    concreteFoundation,
    asphaltRoad,
    walkway,
    clearanceZone,
    structuralSteel,
    steelGrating,
    safetyYellow,
    stainlessSteel,
    darkSteel,
    motorHousing,
    flangeSteel,
    sightGlass,
    boundaryPost,
    controlCabinet,
    hmiScreen,
    northArrowMat,
    createEquipmentMaterial,
    dispose: () => {
      textures.forEach((t) => t.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
