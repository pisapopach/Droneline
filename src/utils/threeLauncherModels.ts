import * as THREE from 'three';
import type { MunitionId } from '../data/munitions';
import { buildMunition3DGroup } from './threeMunitionModels';
import { getPbrTextureSet } from './threeTextures';

function addBox(
  parent: THREE.Object3D,
  w: number,
  h: number,
  d: number,
  mat: THREE.Material,
  x: number,
  y: number,
  z: number,
  rx = 0,
  ry = 0,
  rz = 0,
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

function addWheel(
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  radius: number,
  width: number,
  tireMat: THREE.Material,
  hubMat: THREE.Material,
  rimMat: THREE.Material,
  shadowMat: THREE.Material,
) {
  const tire = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, width, 20), tireMat);
  tire.rotation.x = Math.PI / 2;
  tire.position.set(x, y, z);
  tire.castShadow = true;
  parent.add(tire);

  const rim = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.62, radius * 0.62, width + 0.02, 14),
    rimMat,
  );
  rim.rotation.x = Math.PI / 2;
  rim.position.set(x, y, z);
  parent.add(rim);

  const hub = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.34, radius * 0.34, width + 0.05, 12),
    hubMat,
  );
  hub.rotation.x = Math.PI / 2;
  hub.position.set(x, y, z);
  parent.add(hub);

  const tireShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(radius * 2.45, width * 1.75),
    shadowMat,
  );
  tireShadow.rotation.x = -Math.PI / 2;
  tireShadow.position.set(x, 0.012, z);
  parent.add(tireShadow);
}

function addOutriggerLeg(
  parent: THREE.Object3D,
  baseX: number,
  baseZ: number,
  endX: number,
  endZ: number,
  armY: number,
  armMat: THREE.Material,
  steelMat: THREE.Material,
  shadowMat: THREE.Material,
  padRadius = 0.22,
) {
  const dx = endX - baseX;
  const dz = endZ - baseZ;
  const dy = 0.22 - armY;
  const len = Math.hypot(dx, dy, dz);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(len, 0.12, 0.13), armMat);
  arm.position.set((baseX + endX) * 0.5, (armY + 0.22) * 0.5, (baseZ + endZ) * 0.5);
  const horizLen = Math.max(0.001, Math.hypot(dx, dz));
  arm.rotation.y = -Math.atan2(dz, dx);
  arm.rotation.z = Math.atan2(dy, horizLen);
  arm.castShadow = true;
  parent.add(arm);

  const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.34, 12), armMat);
  cyl.position.set(endX, 0.23, endZ);
  cyl.castShadow = true;
  parent.add(cyl);

  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.17, 10), steelMat);
  rod.position.set(endX, 0.1, endZ);
  parent.add(rod);

  const pad = new THREE.Mesh(
    new THREE.CylinderGeometry(padRadius * 0.88, padRadius, 0.07, 16),
    steelMat,
  );
  pad.position.set(endX, 0.04, endZ);
  pad.castShadow = true;
  parent.add(pad);

  const padShadow = new THREE.Mesh(new THREE.CircleGeometry(padRadius * 2.05, 18), shadowMat);
  padShadow.rotation.x = -Math.PI / 2;
  padShadow.position.set(endX, 0.015, endZ);
  parent.add(padShadow);
}

function addCabDetails(
  parent: THREE.Object3D,
  opts: {
    cabFrontX: number;
    cabRoofY: number;
    cabCenterX: number;
    cabWidth: number;
    glassY: number;
    hatchMat: THREE.Material;
    darkMetal: THREE.Material;
    steelMat: THREE.Material;
    includeWhip?: boolean;
  },
) {
  const { cabFrontX, cabRoofY, cabCenterX, cabWidth, glassY, hatchMat, darkMetal, steelMat, includeWhip } =
    opts;
  const halfW = cabWidth * 0.5;
  for (const sz of [-1, 1]) {
    const mz = sz * (halfW + 0.11);
    addBox(parent, 0.11, 0.03, 0.14, darkMetal, cabFrontX - 0.16, glassY + 0.06, mz - sz * 0.05);
    addBox(parent, 0.05, 0.2, 0.08, darkMetal, cabFrontX - 0.1, glassY, mz);
  }
  for (const wz of [-cabWidth * 0.22, cabWidth * 0.22]) {
    addBox(parent, 0.03, 0.22, 0.024, darkMetal, cabFrontX + 0.04, glassY - 0.02, wz, 0.35);
  }
  const hatch = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.06, 14), darkMetal);
  hatch.position.set(cabCenterX - 0.05, cabRoofY + 0.03, -cabWidth * 0.18);
  parent.add(hatch);
  const hatchLid = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.04, 14), hatchMat);
  hatchLid.position.set(cabCenterX - 0.05, cabRoofY + 0.065, -cabWidth * 0.18);
  parent.add(hatchLid);
  addBox(parent, 0.3, 0.06, 0.38, darkMetal, cabCenterX + 0.06, cabRoofY + 0.03, cabWidth * 0.2);

  if (includeWhip) {
    const antBase = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.04, 0.1, 8), darkMetal);
    antBase.position.set(cabCenterX - 0.25, cabRoofY + 0.05, halfW - 0.11);
    parent.add(antBase);
    const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.013, 0.85, 6), steelMat);
    ant.position.set(cabCenterX - 0.25, cabRoofY + 0.5, halfW - 0.11);
    ant.rotation.z = 0.08;
    parent.add(ant);
  }
}

function addUaFlagPlate(
  parent: THREE.Object3D,
  blueMat: THREE.Material,
  yellowMat: THREE.Material,
  x: number,
  y: number,
  z: number,
  w = 0.22,
  d = 0.3,
) {
  addBox(parent, w, 0.03, d * 0.5, blueMat, x, y, z - d * 0.25);
  addBox(parent, w, 0.03, d * 0.5, yellowMat, x, y, z + d * 0.25);
}

interface SharedLauncherMats {
  ruOliveMat: THREE.MeshStandardMaterial;
  ruArmorMat: THREE.MeshStandardMaterial;
  uaPixelMat: THREE.MeshStandardMaterial;
  uaOliveMat: THREE.MeshStandardMaterial;
  darkMetal: THREE.MeshStandardMaterial;
  steelMat: THREE.MeshStandardMaterial;
  tireMat: THREE.MeshStandardMaterial;
  glassMat: THREE.MeshStandardMaterial;
  lightGlow: THREE.MeshStandardMaterial;
  hazardMat: THREE.MeshStandardMaterial;
  shadowMat: THREE.MeshBasicMaterial;
  openBayMat: THREE.MeshStandardMaterial;
  tubeOliveMat: THREE.MeshStandardMaterial;
  capLightMat: THREE.MeshStandardMaterial;
  blueFlagMat: THREE.MeshStandardMaterial;
  yellowFlagMat: THREE.MeshStandardMaterial;
  blastPlateMat: THREE.MeshStandardMaterial;
  tankRedMat: THREE.MeshStandardMaterial;
}

let cachedMats: SharedLauncherMats | null = null;
function getMats(): SharedLauncherMats {
  if (cachedMats) return cachedMats;
  const tex = getPbrTextureSet();
  const mark = <T extends THREE.Material>(m: T): T => {
    m.userData.sharedMaterial = true;
    return m;
  };
  cachedMats = {
    ruOliveMat: mark(new THREE.MeshStandardMaterial({ map: tex.natoOliveMap, roughness: 0.62, metalness: 0.22 })),
    ruArmorMat: mark(new THREE.MeshStandardMaterial({ color: 0x1d2c18, roughness: 0.58, metalness: 0.26 })),
    uaPixelMat: mark(new THREE.MeshStandardMaterial({ map: tex.uaPixelCamoMap, roughness: 0.64, metalness: 0.18 })),
    uaOliveMat: mark(new THREE.MeshStandardMaterial({ color: 0x20311a, roughness: 0.6, metalness: 0.22 })),
    darkMetal: mark(new THREE.MeshStandardMaterial({ color: 0x1a1f26, roughness: 0.44, metalness: 0.78 })),
    steelMat: mark(new THREE.MeshStandardMaterial({ color: 0x5c6672, roughness: 0.3, metalness: 0.84 })),
    tireMat: mark(new THREE.MeshStandardMaterial({ color: 0x13161a, roughness: 0.92, metalness: 0.04 })),
    glassMat: mark(new THREE.MeshStandardMaterial({ color: 0x152536, roughness: 0.1, metalness: 0.85 })),
    lightGlow: mark(
      new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfde047, emissiveIntensity: 0.85, roughness: 0.2 }),
    ),
    hazardMat: mark(new THREE.MeshStandardMaterial({ map: tex.hazardMap, roughness: 0.55, metalness: 0.2 })),
    shadowMat: mark(
      new THREE.MeshBasicMaterial({ map: tex.contactShadowMap, transparent: true, opacity: 0.72, depthWrite: false }),
    ),
    openBayMat: mark(new THREE.MeshStandardMaterial({ color: 0x0b0e12, roughness: 0.92, metalness: 0.1 })),
    tubeOliveMat: mark(new THREE.MeshStandardMaterial({ color: 0x24361f, roughness: 0.5, metalness: 0.32 })),
    capLightMat: mark(new THREE.MeshStandardMaterial({ color: 0x4b5946, roughness: 0.42, metalness: 0.28 })),
    blueFlagMat: mark(new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.45, metalness: 0.15 })),
    yellowFlagMat: mark(new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.45, metalness: 0.15 })),
    blastPlateMat: mark(new THREE.MeshStandardMaterial({ color: 0x2b333c, roughness: 0.42, metalness: 0.68 })),
    tankRedMat: mark(new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.48, metalness: 0.25 })),
  };
  return cachedMats;
}

function addContactShadow(parent: THREE.Object3D, shadowMat: THREE.Material, len: number, wid: number) {
  const s = new THREE.Mesh(new THREE.PlaneGeometry(len, wid), shadowMat);
  s.rotation.x = -Math.PI / 2;
  s.position.y = 0.01;
  parent.add(s);
}

function addTruckHeadlights(parent: THREE.Object3D, lightMat: THREE.Material, x: number, y: number, zHalf: number) {
  addBox(parent, 0.06, 0.14, 0.2, lightMat, x, y, -zHalf);
  addBox(parent, 0.06, 0.14, 0.2, lightMat, x, y, zHalf);
}

/**
 * Builds a realistic multi-part 3D tactical launcher vehicle or catapult rig
 * for Russian and Ukrainian ground-based strike systems.
 */
export function buildLauncher3DAssembly(
  id: MunitionId,
  ammo: number,
  erectProgress = 0,
): THREE.Group {
  const root = new THREE.Group();
  const M = getMats();
  const erect = Math.max(0, Math.min(1, erectProgress));

  // Helper: twin telescoping hydraulic rams connecting truck deck anchor to raised cradle boom
  const addHydraulicLiftRams = (
    chassisX: number,
    chassisY: number,
    pivotX: number,
    pivotY: number,
    attachLocalX: number,
    zHalf: number,
    tiltRad: number,
  ) => {
    const tipX = pivotX + Math.cos(tiltRad) * attachLocalX;
    const tipY = pivotY + Math.sin(tiltRad) * attachLocalX;
    const dx = tipX - chassisX;
    const dy = tipY - chassisY;
    const len = Math.max(0.28, Math.hypot(dx, dy));
    const midX = (chassisX + tipX) * 0.5;
    const midY = (chassisY + tipY) * 0.5;
    const ang = Math.atan2(dy, dx);
    for (const sz of [-1, 1]) {
      const z = sz * zHalf;
      const lowerBarrel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.068, 0.075, len * 0.58, 10),
        M.darkMetal,
      );
      lowerBarrel.position.set(chassisX + dx * 0.3, chassisY + dy * 0.3, z);
      lowerBarrel.rotation.z = ang - Math.PI * 0.5;
      root.add(lowerBarrel);

      const upperRod = new THREE.Mesh(
        new THREE.CylinderGeometry(0.044, 0.048, len * 0.62, 10),
        M.steelMat,
      );
      upperRod.position.set(midX + dx * 0.19, midY + dy * 0.19, z);
      upperRod.rotation.z = ang - Math.PI * 0.5;
      root.add(upperRod);
    }
  };

  // ============================================================================
  // 1. RUSSIAN SPU 9P78-1 ISKANDER-M (MZKT-7930 8x8 TEL, 0..2 missiles)
  // ============================================================================
  if (id === 'iskander') {
    addContactShadow(root, M.shadowMat, 5.75, 2.75);
    for (const wx of [-1.78, -0.76, 0.56, 1.66]) {
      addWheel(root, wx, 0.44, -0.98, 0.44, 0.34, M.tireMat, M.ruArmorMat, M.steelMat, M.shadowMat);
      addWheel(root, wx, 0.44, 0.98, 0.44, 0.34, M.tireMat, M.ruArmorMat, M.steelMat, M.shadowMat);
    }

    // Heavy lower frame & armored fender skirts
    addBox(root, 4.75, 0.3, 1.68, M.darkMetal, -0.05, 0.54, 0);
    addBox(root, 4.45, 0.14, 1.98, M.ruOliveMat, -0.05, 0.78, 0);
    addBox(root, 0.24, 0.24, 1.92, M.darkMetal, 2.34, 0.56, 0); // Heavy bull-bar bumper
    addTruckHeadlights(root, M.lightGlow, 2.42, 0.64, 0.72);

    // Split twin armored cabs characteristic of MZKT-7930 Astrolog
    for (const sz of [-1, 1]) {
      const cz = sz * 0.58;
      addBox(root, 1.24, 0.82, 0.68, M.ruOliveMat, 1.66, 1.22, cz);
      addBox(root, 0.16, 0.42, 0.56, M.glassMat, 2.24, 1.32, cz, 0, 0, -0.18);
      // Twin side mirror + roof hatch on each cab
      addBox(root, 0.06, 0.2, 0.09, M.darkMetal, 2.1, 1.32, cz + sz * 0.42);
      const h = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.06, 12), M.darkMetal);
      h.position.set(1.52, 1.66, cz);
      root.add(h);
    }
    // Central engine radiator louver bay between twin cabs
    addBox(root, 1.1, 0.64, 0.48, M.darkMetal, 1.62, 1.12, 0);
    addBox(root, 0.06, 0.46, 0.42, M.steelMat, 2.18, 1.12, 0);
    // Whip antenna behind right cab
    const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.014, 0.85, 6), M.steelMat);
    ant.position.set(1.06, 1.98, 0.85);
    root.add(ant);

    // Behind-cab diesel bay, spare tire & hazard rear bumper
    addBox(root, 0.52, 0.76, 1.82, M.ruArmorMat, 0.74, 1.2, 0);
    const spare = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.24, 16), M.tireMat);
    spare.position.set(0.74, 1.68, 0.45);
    root.add(spare);
    addBox(root, 0.14, 0.14, 1.92, M.hazardMat, -2.28, 0.62, 0);

    // 4 heavy splayed hydraulic outrigger stabilizer pads
    for (const ox of [-1.25, 0.35]) {
      addOutriggerLeg(root, ox, -0.82, ox - 0.12, -1.28, 0.62, M.ruArmorMat, M.steelMat, M.shadowMat, 0.2);
      addOutriggerLeg(root, ox, 0.82, ox - 0.12, 1.28, 0.62, M.ruArmorMat, M.steelMat, M.shadowMat, 0.2);
    }

    // Recessed open armored missile bay + hinged clamshell doors swung wider during launch erection
    addBox(root, 2.66, 0.28, 1.56, M.openBayMat, -0.88, 0.92, 0);
    const doorOpenAngle = 0.45 + erect * 0.62;
    for (const sz of [-1, 1]) {
      addBox(
        root,
        2.66,
        0.58,
        0.1,
        M.ruArmorMat,
        -0.88,
        1.22,
        sz * (0.84 + erect * 0.14),
        sz * doorOpenAngle,
        0,
        0,
      );
    }

    // Aft-hinged ballistic erector cradle (rotates nose steeply upward around rear trunnion)
    const pivotX = -1.96;
    const pivotY = 1.04;
    const tiltRad = erect * 1.24; // up to ~71 deg near-vertical launch attitude
    const cradlePivot = new THREE.Group();
    cradlePivot.position.set(pivotX, pivotY, 0);
    cradlePivot.rotation.z = tiltRad;
    root.add(cradlePivot);

    // Rear trunnion axle & armored flame blast deflector skirt
    const trunnion = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 1.58, 12), M.steelMat);
    trunnion.rotation.x = Math.PI * 0.5;
    cradlePivot.add(trunnion);
    addBox(cradlePivot, 2.48, 0.12, 1.18, M.darkMetal, 1.08, -0.02, 0); // Erector strongback spine
    addBox(cradlePivot, 0.12, 0.36, 1.26, M.steelMat, -0.06, 0.14, 0); // Rear exhaust blast deflector

    // Twin hydraulic lifting cylinders pushing the strongback upright
    if (erect > 0.04) {
      addHydraulicLiftRams(-0.18, 0.88, pivotX, pivotY, 1.32, 0.52, tiltRad);
    }

    // Embedded real 3D 9M723 Iskander-M missiles mounted on the elevating rails
    const count = Math.min(2, Math.max(0, ammo));
    const slotZs = [-0.4, 0.4];
    for (let i = 0; i < 2; i++) {
      addBox(cradlePivot, 2.35, 0.08, 0.24, M.steelMat, 1.08, 0.08, slotZs[i]);
      if (i < count) {
        const missile = buildMunition3DGroup('iskander');
        missile.scale.setScalar(0.66);
        missile.position.set(1.08, 0.28, slotZs[i]);
        cradlePivot.add(missile);
      }
    }
    return root;
  }

  // ============================================================================
  // 2. UKRAINIAN OTRK SAPSAN / HRIM-2 (10x10 Heavy TEL, 0..2 missiles)
  // ============================================================================
  if (id === 'sapsan') {
    addContactShadow(root, M.shadowMat, 6.2, 2.85);
    // 5 full axles = 10 heavy wheels!
    for (const wx of [-2.05, -1.18, -0.22, 0.84, 1.82]) {
      addWheel(root, wx, 0.43, -1.0, 0.43, 0.32, M.tireMat, M.uaOliveMat, M.steelMat, M.shadowMat);
      addWheel(root, wx, 0.43, 1.0, 0.43, 0.32, M.tireMat, M.uaOliveMat, M.steelMat, M.shadowMat);
    }

    addBox(root, 5.15, 0.3, 1.72, M.darkMetal, -0.05, 0.53, 0);
    addBox(root, 4.95, 0.16, 2.02, M.uaPixelMat, -0.05, 0.76, 0);
    addBox(root, 0.24, 0.24, 1.94, M.darkMetal, 2.52, 0.56, 0);
    addTruckHeadlights(root, M.lightGlow, 2.6, 0.64, 0.72);

    // Split twin forward armored cabs in UA pixel camo
    for (const sz of [-1, 1]) {
      const cz = sz * 0.59;
      addBox(root, 1.32, 0.84, 0.68, M.uaPixelMat, 1.84, 1.22, cz);
      addBox(root, 0.16, 0.42, 0.56, M.glassMat, 2.46, 1.32, cz, 0, 0, -0.2);
      addBox(root, 0.06, 0.2, 0.09, M.darkMetal, 2.28, 1.34, cz + sz * 0.42);
      const h = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.06, 12), M.darkMetal);
      h.position.set(1.68, 1.66, cz);
      root.add(h);
    }
    addBox(root, 1.15, 0.66, 0.5, M.darkMetal, 1.82, 1.12, 0);
    addUaFlagPlate(root, M.blueFlagMat, M.yellowFlagMat, 1.82, 1.48, 0, 0.26, 0.38);

    // Mid power-pack bay + whip antenna
    addBox(root, 0.62, 0.82, 1.86, M.uaOliveMat, 0.84, 1.22, 0);
    const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.014, 0.85, 6), M.steelMat);
    ant.position.set(0.95, 2.02, -0.84);
    root.add(ant);

    // 4 heavy hydraulic outriggers
    for (const ox of [-1.55, 0.3]) {
      addOutriggerLeg(root, ox, -0.86, ox - 0.1, -1.34, 0.62, M.uaOliveMat, M.steelMat, M.shadowMat, 0.21);
      addOutriggerLeg(root, ox, 0.86, ox - 0.1, 1.34, 0.62, M.uaOliveMat, M.steelMat, M.shadowMat, 0.21);
    }

    // Open armored container bay holding 0..2 real 3D Sapsan (white + twin blue bands) missiles
    addBox(root, 2.95, 0.28, 1.64, M.openBayMat, -1.02, 0.9, 0);
    const doorOpenAngle = 0.46 + erect * 0.62;
    for (const sz of [-1, 1]) {
      addBox(
        root,
        2.95,
        0.62,
        0.1,
        M.uaPixelMat,
        -1.02,
        1.24,
        sz * (0.88 + erect * 0.14),
        sz * doorOpenAngle,
        0,
        0,
      );
    }

    const pivotX = -2.18;
    const pivotY = 1.03;
    const tiltRad = erect * 1.24;
    const cradlePivot = new THREE.Group();
    cradlePivot.position.set(pivotX, pivotY, 0);
    cradlePivot.rotation.z = tiltRad;
    root.add(cradlePivot);

    const trunnion = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 1.64, 12), M.steelMat);
    trunnion.rotation.x = Math.PI * 0.5;
    cradlePivot.add(trunnion);
    addBox(cradlePivot, 2.68, 0.12, 1.24, M.darkMetal, 1.16, -0.02, 0);
    addBox(cradlePivot, 0.12, 0.38, 1.32, M.steelMat, -0.06, 0.14, 0);

    if (erect > 0.04) {
      addHydraulicLiftRams(-0.22, 0.87, pivotX, pivotY, 1.42, 0.54, tiltRad);
    }

    const count = Math.min(2, Math.max(0, ammo));
    const slotZs = [-0.42, 0.42];
    for (let i = 0; i < 2; i++) {
      addBox(cradlePivot, 2.55, 0.08, 0.24, M.steelMat, 1.16, 0.08, slotZs[i]);
      if (i < count) {
        const m = buildMunition3DGroup('sapsan');
        m.scale.setScalar(0.72);
        m.position.set(1.16, 0.29, slotZs[i]);
        cradlePivot.add(m);
      }
    }
    return root;
  }

  // ============================================================================
  // 3. UKRAINIAN RK-360MC NEPTUNE (Tatra/KrAZ 8x8 4-Canister TEL, 0..4 tubes)
  // ============================================================================
  if (id === 'neptune') {
    addContactShadow(root, M.shadowMat, 5.4, 2.6);
    for (const wx of [-1.68, -0.78, 0.48, 1.48]) {
      addWheel(root, wx, 0.42, -0.94, 0.42, 0.32, M.tireMat, M.uaOliveMat, M.steelMat, M.shadowMat);
      addWheel(root, wx, 0.42, 0.94, 0.42, 0.32, M.tireMat, M.uaOliveMat, M.steelMat, M.shadowMat);
    }

    addBox(root, 4.45, 0.28, 1.56, M.darkMetal, -0.08, 0.52, 0);
    addBox(root, 4.28, 0.14, 1.88, M.uaPixelMat, -0.08, 0.74, 0);
    addBox(root, 0.22, 0.22, 1.84, M.darkMetal, 2.14, 0.54, 0);
    addTruckHeadlights(root, M.lightGlow, 2.2, 0.6, 0.68);

    // Armored forward crew cab (KrAZ / Tatra)
    addBox(root, 1.18, 0.84, 1.72, M.uaPixelMat, 1.52, 1.22, 0);
    addBox(root, 0.16, 0.4, 1.44, M.glassMat, 2.08, 1.32, 0, 0, 0, -0.16);
    addCabDetails(root, {
      cabFrontX: 2.1,
      cabRoofY: 1.64,
      cabCenterX: 1.52,
      cabWidth: 1.72,
      glassY: 1.32,
      hatchMat: M.uaOliveMat,
      darkMetal: M.darkMetal,
      steelMat: M.steelMat,
      includeWhip: true,
    });
    addUaFlagPlate(root, M.blueFlagMat, M.yellowFlagMat, 1.18, 1.66, 0.52);

    // Behind-cab hydraulic winch/APU cabinet + fuel tank
    addBox(root, 0.48, 0.74, 1.68, M.uaOliveMat, 0.62, 1.18, 0);

    // 4 splayed hydraulic jacks
    for (const ox of [-1.45, 0.2]) {
      addOutriggerLeg(root, ox, -0.82, ox - 0.08, -1.24, 0.6, M.uaOliveMat, M.steelMat, M.shadowMat, 0.19);
      addOutriggerLeg(root, ox, 0.82, ox - 0.08, 1.24, 0.6, M.uaOliveMat, M.steelMat, M.shadowMat, 0.19);
    }

    // Hydraulic elevating cradle + 4 ribbed cylindrical R-360 launch canisters
    const cradle = new THREE.Group();
    cradle.position.set(-0.92, 1.12, 0);
    cradle.rotation.z = 0.24; // slight combat elevation
    addBox(cradle, 2.2, 0.18, 1.54, M.darkMetal, 0, 0, 0);

    const count = Math.min(4, Math.max(0, ammo));
    const tubeZs = [-0.6, -0.2, 0.2, 0.6];
    tubeZs.forEach((tz, idx) => {
      const loaded = idx < count;
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 2.75, 16), M.tubeOliveMat);
      tube.rotation.z = -Math.PI / 2;
      tube.position.set(0.05, 0.22, tz);
      tube.castShadow = true;
      cradle.add(tube);

      // Ribbed structural clamp bands along canister
      for (const rx of [-0.95, 0, 0.95]) {
        const band = new THREE.Mesh(new THREE.CylinderGeometry(0.185, 0.185, 0.08, 14), M.darkMetal);
        band.rotation.z = -Math.PI / 2;
        band.position.set(rx + 0.05, 0.22, tz);
        cradle.add(band);
      }

      // Front cap: white/light cap when loaded, open dark hollow bore when fired!
      const cap = new THREE.Mesh(
        new THREE.CylinderGeometry(0.145, 0.145, 0.07, 14),
        loaded ? M.capLightMat : M.openBayMat,
      );
      cap.rotation.z = -Math.PI / 2;
      cap.position.set(1.42, 0.22, tz);
      cradle.add(cap);
    });
    root.add(cradle);
    return root;
  }

  // ============================================================================
  // 4. RUSSIAN / SHARED SHAHED VARIANTS & GERAN-5 (KamAZ 6x6 Multi-Rail Catapult / TPK)
  // ============================================================================
  if (
    id === 'shahed-136' ||
    id === 'shahed-238' ||
    id === 'gerbera-warhead' ||
    id === 'gerbera-foam' ||
    id === 'gerbera-2' ||
    id === 'gerbera-2-foam' ||
    id === 'harpy-a1' ||
    id === 'parodya' ||
    id === 'geran-5' ||
    id === 'geran-5-k5k'
  ) {
    const isJet =
      id === 'shahed-238' || id === 'geran-5' || id === 'geran-5-k5k';
    addContactShadow(root, M.shadowMat, 4.9, 2.45);
    for (const wx of [-1.46, -0.58, 1.24]) {
      addWheel(root, wx, 0.39, -0.9, 0.39, 0.3, M.tireMat, M.ruArmorMat, M.steelMat, M.shadowMat);
      addWheel(root, wx, 0.39, 0.9, 0.39, 0.3, M.tireMat, M.ruArmorMat, M.steelMat, M.shadowMat);
    }

    addBox(root, 3.85, 0.24, 1.48, M.darkMetal, -0.08, 0.48, 0);
    addBox(root, 3.7, 0.14, 1.78, M.ruOliveMat, -0.08, 0.68, 0);
    addBox(root, 0.2, 0.2, 1.76, M.darkMetal, 1.88, 0.48, 0);
    addTruckHeadlights(root, M.lightGlow, 1.94, 0.56, 0.64);

    // KamAZ cab + windshield + mirrors + wipers + roof hatch + whip antenna
    addBox(root, 1.08, 0.82, 1.66, M.ruOliveMat, 1.32, 1.14, 0);
    addBox(root, 0.14, 0.38, 1.38, M.glassMat, 1.84, 1.24, 0, 0, 0, -0.15);
    addCabDetails(root, {
      cabFrontX: 1.86,
      cabRoofY: 1.56,
      cabCenterX: 1.32,
      cabWidth: 1.66,
      glassY: 1.24,
      hatchMat: M.ruArmorMat,
      darkMetal: M.darkMetal,
      steelMat: M.steelMat,
      includeWhip: true,
    });

    // Side stowage/fuel tanks & spare wheel behind cab
    addBox(root, 0.62, 0.32, 1.76, M.darkMetal, 0.45, 0.66, 0);
    // Rear hydraulic outriggers
    addOutriggerLeg(root, -1.55, -0.78, -1.68, -1.16, 0.58, M.ruArmorMat, M.steelMat, M.shadowMat, 0.16);
    addOutriggerLeg(root, -1.55, 0.78, -1.68, 1.16, 0.58, M.ruArmorMat, M.steelMat, M.shadowMat, 0.16);

    // Inclined launch rack / TPK frame
    const rack = new THREE.Group();
    rack.position.set(-0.76, 1.05, 0);
    rack.rotation.z = 0.26;
    addBox(rack, 2.25, 0.12, 1.62, M.darkMetal, 0, 0, 0);
    addBox(rack, 0.14, 0.52, 1.56, M.blastPlateMat, -1.08, 0.22, 0); // Rear blast deflector

    if (isJet) {
      // Shahed-238 / Shahed-Fast / Geran-5: 4-slot angular launch rack + 0..4 jet UAVs
      const count = Math.min(4, Math.max(0, ammo));
      for (const rz of [-0.62, -0.21, 0.21, 0.62]) {
        addBox(rack, 2.1, 0.08, 0.16, M.steelMat, 0.05, 0.12, rz);
      }
      const slots: [number, number, number][] = [
        [0.12, 0.3, -0.45],
        [0.12, 0.3, 0.45],
        [-0.36, 0.64, -0.45],
        [-0.36, 0.64, 0.45],
      ];
      for (let i = 0; i < count; i++) {
        const [sx, sy, sz] = slots[i];
        const d = buildMunition3DGroup(id);
        d.scale.setScalar(id === 'geran-5' ? 0.33 : id === 'geran-5-k5k' ? 0.35 : 0.36);
        d.position.set(sx, sy, sz);
        rack.add(d);
      }
    } else {
      // Prop Shahed variants: 5-drone open-frame rocket-catapult rack
      const count = Math.min(5, Math.max(0, ammo));
      for (const rz of [-0.55, 0, 0.55]) {
        addBox(rack, 2.15, 0.08, 0.12, M.steelMat, 0.05, 0.1, rz);
      }
      const slots: [number, number, number][] = [
        [0.24, 0.26, -0.48],
        [0.24, 0.26, 0.48],
        [-0.25, 0.54, -0.48],
        [-0.25, 0.54, 0.48],
        [0.05, 0.78, 0],
      ];
      for (let i = 0; i < count; i++) {
        const [sx, sy, sz] = slots[i];
        const d = buildMunition3DGroup(id);
        d.scale.setScalar(0.34);
        d.position.set(sx, sy, sz);
        rack.add(d);
      }
    }
    root.add(rack);
    return root;
  }

  // ============================================================================
  // 5. UKRAINIAN BOBER & LYUTYI (4x4 Armored Tactical Pickup + Towed Catapult Rail)
  // ============================================================================
  if (id === 'lyutyi' || id === 'fp-1' || id === 'bober' || id === 'recon-drone') {
    const isLyutyi = id === 'lyutyi' || id === 'fp-1' || id === 'recon-drone';
    addContactShadow(root, M.shadowMat, 5.4, 2.2);

    // Front 4x4 Tactical Armored Pickup
    for (const wx of [-0.08, 1.38]) {
      addWheel(root, wx, 0.34, -0.78, 0.34, 0.24, M.tireMat, M.uaOliveMat, M.steelMat, M.shadowMat);
      addWheel(root, wx, 0.34, 0.78, 0.34, 0.24, M.tireMat, M.uaOliveMat, M.steelMat, M.shadowMat);
    }
    addBox(root, 2.45, 0.34, 1.32, M.uaPixelMat, 0.68, 0.56, 0);
    addBox(root, 0.18, 0.18, 1.34, M.darkMetal, 1.94, 0.46, 0);
    addTruckHeadlights(root, M.lightGlow, 1.94, 0.54, 0.48);

    // Cab + hood + cargo bed + rollbar
    addBox(root, 0.94, 0.56, 1.24, M.uaPixelMat, 0.88, 0.98, 0);
    addBox(root, 0.14, 0.32, 1.04, M.glassMat, 1.34, 1.0, 0, 0, 0, -0.22);
    addBox(root, 0.85, 0.22, 1.18, M.darkMetal, -0.05, 0.78, 0);
    addCabDetails(root, {
      cabFrontX: 1.34,
      cabRoofY: 1.26,
      cabCenterX: 0.88,
      cabWidth: 1.24,
      glassY: 1.0,
      hatchMat: M.uaOliveMat,
      darkMetal: M.darkMetal,
      steelMat: M.steelMat,
      includeWhip: true,
    });
    addUaFlagPlate(root, M.blueFlagMat, M.yellowFlagMat, 0.58, 1.28, 0.34);

    // Tow hitch bar + single-axle wheeled catapult trailer at aft
    addBox(root, 0.75, 0.08, 0.12, M.steelMat, -0.72, 0.42, 0);
    for (const tz of [-0.76, 0.76]) {
      addWheel(root, -1.45, 0.3, tz, 0.3, 0.22, M.tireMat, M.uaOliveMat, M.steelMat, M.shadowMat);
    }
    addBox(root, 1.55, 0.12, 1.26, M.darkMetal, -1.48, 0.46, 0);
    // Pneumatic accumulator cylinders on trailer
    for (const tz of [-0.36, 0.36]) {
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.88, 12), M.tankRedMat);
      tank.rotation.z = Math.PI / 2;
      tank.position.set(-1.35, 0.62, tz);
      root.add(tank);
    }

    // Inclined anodized steel/aluminum pneumatic catapult rail
    const rail = new THREE.Group();
    rail.position.set(-1.2, 0.92, 0);
    rail.rotation.z = 0.24;
    addBox(rail, 2.55, 0.08, 0.32, M.steelMat, 0.15, 0, 0);
    addBox(rail, 2.4, 0.05, 0.08, M.darkMetal, 0.15, 0.06, -0.14);
    addBox(rail, 2.4, 0.05, 0.08, M.darkMetal, 0.15, 0.06, 0.14);

    // Show lead UAV poised on catapult rail + spare drone(s) racked forward if ammo > 1
    if (ammo >= 1) {
      const lead = buildMunition3DGroup(id);
      lead.scale.setScalar(isLyutyi ? 0.52 : 0.48);
      lead.position.set(0.28, 0.34, 0);
      rail.add(lead);
    }
    root.add(rail);

    if (ammo >= 2) {
      const reserveCount = Math.min(2, ammo - 1);
      for (let i = 0; i < reserveCount; i++) {
        const res = buildMunition3DGroup(id);
        res.scale.setScalar(0.32);
        res.position.set(-0.08, 1.04 + i * 0.26, (i === 0 ? -0.28 : 0.28));
        root.add(res);
      }
    }
    return root;
  }

  // ============================================================================
  // 6. UKRAINIAN PALYANYTSYA & PEKLO (6x6 Mobile Armored Multi-Rail Carrier)
  // ============================================================================
  if (id === 'palyanytsya' || id === 'peklo') {
    const isPeklo = id === 'peklo';
    addContactShadow(root, M.shadowMat, 5.1, 2.5);
    for (const wx of [-1.52, -0.62, 1.28]) {
      addWheel(root, wx, 0.4, -0.92, 0.4, 0.3, M.tireMat, M.uaOliveMat, M.steelMat, M.shadowMat);
      addWheel(root, wx, 0.4, 0.92, 0.4, 0.3, M.tireMat, M.uaOliveMat, M.steelMat, M.shadowMat);
    }

    addBox(root, 4.05, 0.26, 1.5, M.darkMetal, -0.06, 0.5, 0);
    addBox(root, 3.88, 0.14, 1.82, M.uaPixelMat, -0.06, 0.7, 0);
    addBox(root, 0.2, 0.2, 1.78, M.darkMetal, 1.96, 0.5, 0);
    addTruckHeadlights(root, M.lightGlow, 2.02, 0.58, 0.66);

    addBox(root, 1.12, 0.84, 1.68, M.uaPixelMat, 1.38, 1.16, 0);
    addBox(root, 0.15, 0.38, 1.4, M.glassMat, 1.92, 1.26, 0, 0, 0, -0.16);
    addCabDetails(root, {
      cabFrontX: 1.94,
      cabRoofY: 1.58,
      cabCenterX: 1.38,
      cabWidth: 1.68,
      glassY: 1.26,
      hatchMat: M.uaOliveMat,
      darkMetal: M.darkMetal,
      steelMat: M.steelMat,
      includeWhip: true,
    });
    addUaFlagPlate(root, M.blueFlagMat, M.yellowFlagMat, 1.02, 1.6, 0.5);

    // Power unit & rear stabilizer pads
    addBox(root, 0.44, 0.68, 1.64, M.uaOliveMat, 0.52, 1.1, 0);
    addOutriggerLeg(root, -1.58, -0.8, -1.72, -1.2, 0.58, M.uaOliveMat, M.steelMat, M.shadowMat, 0.17);
    addOutriggerLeg(root, -1.58, 0.8, -1.72, 1.2, 0.58, M.uaOliveMat, M.steelMat, M.shadowMat, 0.17);

    // Inclined tactical multi-rail cradle + blast deflector
    const cradle = new THREE.Group();
    cradle.position.set(-0.82, 1.06, 0);
    cradle.rotation.z = 0.24;
    addBox(cradle, 2.35, 0.12, 1.68, M.darkMetal, 0, 0, 0);
    addBox(cradle, 0.14, 0.52, 1.62, M.blastPlateMat, -1.14, 0.22, 0);

    const railZs = [-0.56, 0, 0.56];
    for (const rz of railZs) {
      addBox(cradle, 2.25, 0.08, 0.14, M.steelMat, 0.05, 0.1, rz);
    }

    const maxVis = isPeklo ? 5 : 4;
    const count = Math.min(maxVis, Math.max(0, ammo));
    const slots: [number, number, number][] = [
      [0.14, 0.28, -0.54],
      [0.14, 0.28, 0.54],
      [0.18, 0.32, 0],
      [-0.22, 0.68, -0.45],
      [-0.22, 0.68, 0.45],
    ];
    for (let i = 0; i < count; i++) {
      const [sx, sy, sz] = slots[i];
      const m = buildMunition3DGroup(id);
      m.scale.setScalar(0.38);
      m.position.set(sx, sy, sz);
      cradle.add(m);
    }
    root.add(cradle);
    return root;
  }

  // ============================================================================
  // 7. UKRAINIAN FLAMINGO FP-5 (Heavy Tractor + Inclined Semi-Trailer Ramp, 0..2)
  // ============================================================================
  if (id === 'flamingo') {
    addContactShadow(root, M.shadowMat, 6.1, 2.65);

    // Front 6x6 Prime Mover Tractor
    for (const wx of [0.55, 1.25, 2.15]) {
      addWheel(root, wx, 0.38, -0.9, 0.38, 0.28, M.tireMat, M.uaOliveMat, M.steelMat, M.shadowMat);
      addWheel(root, wx, 0.38, 0.9, 0.38, 0.28, M.tireMat, M.uaOliveMat, M.steelMat, M.shadowMat);
    }
    addBox(root, 2.45, 0.24, 1.48, M.darkMetal, 1.32, 0.48, 0);
    addBox(root, 1.12, 0.84, 1.66, M.uaPixelMat, 1.88, 1.14, 0);
    addBox(root, 0.15, 0.4, 1.4, M.glassMat, 2.42, 1.24, 0, 0, 0, -0.15);
    addBox(root, 0.2, 0.2, 1.72, M.darkMetal, 2.48, 0.48, 0);
    addTruckHeadlights(root, M.lightGlow, 2.54, 0.56, 0.64);
    addCabDetails(root, {
      cabFrontX: 2.44,
      cabRoofY: 1.56,
      cabCenterX: 1.88,
      cabWidth: 1.66,
      glassY: 1.24,
      hatchMat: M.uaOliveMat,
      darkMetal: M.darkMetal,
      steelMat: M.steelMat,
      includeWhip: true,
    });
    addUaFlagPlate(root, M.blueFlagMat, M.yellowFlagMat, 1.52, 1.58, 0.48);

    // Fifth-wheel saddle + Low-bed Ramp Semi-Trailer
    addBox(root, 3.25, 0.18, 1.84, M.darkMetal, -0.82, 0.68, 0);
    for (const wx of [-1.42, -2.18]) {
      addWheel(root, wx, 0.38, -0.92, 0.38, 0.28, M.tireMat, M.uaOliveMat, M.steelMat, M.shadowMat);
      addWheel(root, wx, 0.38, 0.92, 0.38, 0.28, M.tireMat, M.uaOliveMat, M.steelMat, M.shadowMat);
    }
    addOutriggerLeg(root, -1.95, -0.84, -2.08, -1.26, 0.64, M.uaOliveMat, M.steelMat, M.shadowMat, 0.19);
    addOutriggerLeg(root, -1.95, 0.84, -2.08, 1.26, 0.64, M.uaOliveMat, M.steelMat, M.shadowMat, 0.19);
    addBox(root, 0.14, 0.14, 1.86, M.hazardMat, -2.42, 0.68, 0);

    // Hydraulic inclined ramp + 0..2 massive matte-black Flamingo FP-5 cruise missiles
    const ramp = new THREE.Group();
    ramp.position.set(-0.78, 0.96, 0);
    ramp.rotation.z = 0.22;
    addBox(ramp, 2.95, 0.14, 1.56, M.steelMat, 0, 0, 0);
    addBox(ramp, 0.16, 0.56, 1.52, M.blastPlateMat, -1.42, 0.24, 0);
    // Hydraulic lift struts underneath ramp
    addBox(root, 0.16, 0.62, 0.16, M.steelMat, -0.25, 0.9, -0.45, 0, 0, -0.32);
    addBox(root, 0.16, 0.62, 0.16, M.steelMat, -0.25, 0.9, 0.45, 0, 0, -0.32);

    const count = Math.min(2, Math.max(0, ammo));
    if (count >= 1) {
      const m1 = buildMunition3DGroup('flamingo');
      m1.scale.setScalar(0.68);
      m1.position.set(0.05, 0.32, count === 2 ? -0.42 : 0);
      ramp.add(m1);
    }
    if (count >= 2) {
      const m2 = buildMunition3DGroup('flamingo');
      m2.scale.setScalar(0.68);
      m2.position.set(0.05, 0.32, 0.42);
      ramp.add(m2);
    }
    root.add(ramp);
    return root;
  }

  // ============================================================================
  // 8. FALLBACK CONTAINER TEL (for any unexpected land munition ID)
  // ============================================================================
  addContactShadow(root, M.shadowMat, 4.9, 2.45);
  for (const wx of [-1.46, -0.58, 1.24]) {
    addWheel(root, wx, 0.39, -0.9, 0.39, 0.3, M.tireMat, M.ruArmorMat, M.steelMat, M.shadowMat);
    addWheel(root, wx, 0.39, 0.9, 0.39, 0.3, M.tireMat, M.ruArmorMat, M.steelMat, M.shadowMat);
  }
  addBox(root, 3.85, 0.28, 1.68, M.ruOliveMat, -0.06, 0.64, 0);
  addBox(root, 1.05, 0.82, 1.62, M.ruOliveMat, 1.32, 1.12, 0);
  addBox(root, 0.14, 0.36, 1.36, M.glassMat, 1.84, 1.22, 0, 0, 0, -0.15);
  addBox(root, 2.25, 0.72, 1.52, M.ruArmorMat, -0.78, 1.14, 0);
  return root;
}

// ============================================================================
// 9. RUSSIAN NAVY PROJECT 11356R FRIGATE ("ADMIRAL MAKAROV" #799, TOP-DOWN 3D)
// ============================================================================

let cachedHelipadTex: THREE.CanvasTexture | null = null;
function getFrigateHelipadTexture(): THREE.CanvasTexture {
  if (cachedHelipadTex) return cachedHelipadTex;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#3b4551';
  ctx.fillRect(0, 0, 256, 256);

  // Non-skid deck planks & weathered salt wear
  ctx.fillStyle = 'rgba(255,255,255,0.035)';
  for (let y = 8; y < 256; y += 16) {
    ctx.fillRect(0, y, 256, 2);
  }
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.85)';
  ctx.lineWidth = 6;
  ctx.strokeRect(14, 14, 228, 228);

  // White landing circle & approach line
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(128, 128, 78, 0, Math.PI * 2);
  ctx.stroke();

  // Center 'H' marking oriented along ship axis
  ctx.fillStyle = 'rgba(241, 245, 249, 0.9)';
  ctx.fillRect(94, 88, 14, 80);
  ctx.fillRect(148, 88, 14, 80);
  ctx.fillRect(94, 121, 68, 14);

  // Aft deck safety yellow warning edge bars
  ctx.fillStyle = 'rgba(251, 191, 36, 0.78)';
  ctx.fillRect(14, 22, 16, 212);

  cachedHelipadTex = new THREE.CanvasTexture(c);
  cachedHelipadTex.colorSpace = THREE.SRGBColorSpace;
  return cachedHelipadTex;
}

let cachedHull799Tex: THREE.CanvasTexture | null = null;
function getHull799Texture(): THREE.CanvasTexture {
  if (cachedHull799Tex) return cachedHull799Tex;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 96;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#8b96a3';
  ctx.fillRect(0, 0, 256, 96);
  ctx.fillStyle = 'rgba(248, 250, 252, 0.92)';
  ctx.font = 'italic 800 54px "Arial", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('799', 128, 50);
  cachedHull799Tex = new THREE.CanvasTexture(c);
  cachedHull799Tex.colorSpace = THREE.SRGBColorSpace;
  return cachedHull799Tex;
}

interface SharedShipMats {
  hullLightMat: THREE.MeshStandardMaterial;
  hullFlareMat: THREE.MeshStandardMaterial;
  deckGreyMat: THREE.MeshStandardMaterial;
  mastTanMat: THREE.MeshStandardMaterial;
  radomeWhiteMat: THREE.MeshStandardMaterial;
  vlsHatchMat: THREE.MeshStandardMaterial;
  perfGrilleMat: THREE.MeshStandardMaterial;
  eoGlassMat: THREE.MeshPhysicalMaterial;
  navRedMat: THREE.MeshStandardMaterial;
  navGreenMat: THREE.MeshStandardMaterial;
  helipadMat: THREE.MeshStandardMaterial;
  hull799Mat: THREE.MeshStandardMaterial;
}

let cachedShipMats: SharedShipMats | null = null;
function getShipMats(): SharedShipMats {
  if (cachedShipMats) return cachedShipMats;
  const tex = getPbrTextureSet();
  const mark = <T extends THREE.Material>(m: T): T => {
    m.userData.sharedMaterial = true;
    return m;
  };
  cachedShipMats = {
    hullLightMat: mark(
      new THREE.MeshStandardMaterial({
        color: 0x8994a0,
        bumpMap: tex.vehicleArmorBump,
        bumpScale: 0.011,
        roughness: 0.58,
        metalness: 0.24,
      }),
    ),
    hullFlareMat: mark(
      new THREE.MeshStandardMaterial({
        color: 0x77828f,
        bumpMap: tex.vehicleArmorBump,
        bumpScale: 0.011,
        roughness: 0.6,
        metalness: 0.26,
      }),
    ),
    deckGreyMat: mark(
      new THREE.MeshStandardMaterial({
        color: 0x4b5561,
        bumpMap: tex.vehicleArmorBump,
        bumpScale: 0.008,
        roughness: 0.84,
        metalness: 0.14,
      }),
    ),
    mastTanMat: mark(
      new THREE.MeshStandardMaterial({
        color: 0xc2b08e,
        bumpMap: tex.perfMetalBump,
        bumpScale: 0.012,
        roughness: 0.44,
        metalness: 0.36,
      }),
    ),
    radomeWhiteMat: mark(
      new THREE.MeshStandardMaterial({ color: 0xe6edf5, roughness: 0.36, metalness: 0.12 }),
    ),
    vlsHatchMat: mark(
      new THREE.MeshStandardMaterial({
        color: 0x9aa6b2,
        bumpMap: tex.vehicleArmorBump,
        bumpScale: 0.01,
        roughness: 0.4,
        metalness: 0.54,
      }),
    ),
    perfGrilleMat: mark(
      new THREE.MeshStandardMaterial({
        map: tex.perfMetalMap,
        bumpMap: tex.perfMetalBump,
        bumpScale: 0.02,
        roughness: 0.42,
        metalness: 0.78,
      }),
    ),
    eoGlassMat: mark(
      new THREE.MeshPhysicalMaterial({
        color: 0x092234,
        emissive: 0x041a2b,
        emissiveIntensity: 0.32,
        roughness: 0.05,
        metalness: 0.74,
        clearcoat: 1.0,
      }),
    ),
    navRedMat: mark(
      new THREE.MeshStandardMaterial({
        color: 0xef4444,
        emissive: 0xdc2626,
        emissiveIntensity: 1.85,
        roughness: 0.2,
      }),
    ),
    navGreenMat: mark(
      new THREE.MeshStandardMaterial({
        color: 0x22c55e,
        emissive: 0x16a34a,
        emissiveIntensity: 1.85,
        roughness: 0.2,
      }),
    ),
    helipadMat: mark(
      new THREE.MeshStandardMaterial({
        map: getFrigateHelipadTexture(),
        bumpMap: tex.vehicleArmorBump,
        bumpScale: 0.008,
        roughness: 0.78,
        metalness: 0.14,
      }),
    ),
    hull799Mat: mark(
      new THREE.MeshStandardMaterial({
        map: getHull799Texture(),
        roughness: 0.56,
        metalness: 0.22,
      }),
    ),
  };
  return cachedShipMats;
}

export function buildNavalShip3DAssembly(ammo: number, vlsOpenProgress = 0): THREE.Group {
  const root = new THREE.Group();
  const M = getMats();
  const S = getShipMats();
  const openT = Math.max(0, Math.min(1, vlsOpenProgress));

  const siloGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfdba74,
    emissive: 0xf97316,
    emissiveIntensity: 0.6 + openT * 2.1,
    roughness: 0.3,
  });

  // Soft ocean shadow beneath hull
  addContactShadow(root, M.shadowMat, 6.95, 2.05);

  // 1. Stealth Project 11356R Flared Frigate Hull (Bow +X = +3.32, Stern -X = -3.12)
  // Lower red waterline boot-top belt
  const bootShape = new THREE.Shape();
  bootShape.moveTo(3.22, 0);
  bootShape.quadraticCurveTo(2.45, -0.44, 1.3, -0.58);
  bootShape.lineTo(-2.35, -0.58);
  bootShape.lineTo(-3.08, -0.46);
  bootShape.lineTo(-3.08, 0.46);
  bootShape.lineTo(-2.35, 0.58);
  bootShape.lineTo(1.3, 0.58);
  bootShape.quadraticCurveTo(2.45, 0.44, 3.22, 0);
  bootShape.closePath();

  const bootGeo = new THREE.ExtrudeGeometry(bootShape, { depth: 0.09, bevelEnabled: false });
  bootGeo.rotateX(Math.PI / 2);
  const bootMesh = new THREE.Mesh(bootGeo, M.tankRedMat);
  bootMesh.position.y = 0.09;
  bootMesh.castShadow = true;
  root.add(bootMesh);

  // Main upper flared stealth hull (Extrude with subtle chamfer bevel + steel armor bump)
  const mainShape = new THREE.Shape();
  mainShape.moveTo(3.32, 0);
  mainShape.quadraticCurveTo(2.48, -0.49, 1.28, -0.63);
  mainShape.lineTo(-2.35, -0.62);
  mainShape.lineTo(-3.12, -0.5);
  mainShape.lineTo(-3.12, 0.5);
  mainShape.lineTo(-2.35, 0.62);
  mainShape.lineTo(1.28, 0.63);
  mainShape.quadraticCurveTo(2.48, 0.49, 3.32, 0);
  mainShape.closePath();

  const hullGeo = new THREE.ExtrudeGeometry(mainShape, {
    depth: 0.36,
    bevelEnabled: true,
    bevelThickness: 0.035,
    bevelSize: 0.035,
    bevelSegments: 2,
  });
  hullGeo.rotateX(Math.PI / 2);
  const hullMesh = new THREE.Mesh(hullGeo, S.hullLightMat);
  hullMesh.position.y = 0.46;
  hullMesh.castShadow = true;
  hullMesh.receiveShadow = true;
  root.add(hullMesh);

  // Matte anti-skid weather deck inset
  const deckShape = new THREE.Shape();
  deckShape.moveTo(3.16, 0);
  deckShape.quadraticCurveTo(2.38, -0.41, 1.24, -0.55);
  deckShape.lineTo(-2.28, -0.54);
  deckShape.lineTo(-3.04, -0.44);
  deckShape.lineTo(-3.04, 0.44);
  deckShape.lineTo(-2.28, 0.54);
  deckShape.lineTo(1.24, 0.55);
  deckShape.quadraticCurveTo(2.38, 0.41, 3.16, 0);
  deckShape.closePath();

  const deckGeo = new THREE.ExtrudeGeometry(deckShape, { depth: 0.04, bevelEnabled: false });
  deckGeo.rotateX(Math.PI / 2);
  const deckMesh = new THREE.Mesh(deckGeo, S.deckGreyMat);
  deckMesh.position.y = 0.505;
  deckMesh.receiveShadow = true;
  root.add(deckMesh);

  // Hull tactical number '799' plaques & rubbing strakes on bow flare
  for (const sz of [-1, 1]) {
    const plaque = addBox(
      root,
      0.66,
      0.22,
      0.03,
      S.hull799Mat,
      1.92,
      0.28,
      sz * 0.51,
      sz * -0.18,
      sz * 0.25,
      0,
    );
    plaque.castShadow = false;
    // Forecastle deck coaming rail ledge
    addBox(root, 1.85, 0.045, 0.03, S.hullFlareMat, 0.4, 0.53, sz * 0.56);
  }

  // Bow jackstaff, capstans, twin mooring bollards, hawsepipes, anchors & breakwater
  const jackstaff = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.018, 0.46, 8), M.steelMat);
  jackstaff.position.set(3.16, 0.72, 0);
  root.add(jackstaff);

  for (const sz of [-1, 1]) {
    // Capstans & heavy anchor chains + hawsepipe bolsters
    const capstan = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.08, 12), M.steelMat);
    capstan.position.set(2.68, 0.54, sz * 0.14);
    root.add(capstan);
    addBox(root, 0.36, 0.025, 0.04, M.darkMetal, 2.86, 0.515, sz * 0.14, 0, sz * -0.12, 0);
    addBox(root, 0.1, 0.08, 0.06, S.hullFlareMat, 2.84, 0.38, sz * 0.27);
    // Suspended bow Hall anchors on hull cheeks
    addBox(root, 0.12, 0.22, 0.07, M.darkMetal, 2.82, 0.3, sz * 0.29);
    addBox(root, 0.16, 0.08, 0.09, M.darkMetal, 2.82, 0.21, sz * 0.31);
    // Double mooring bollards fore & aft
    for (const bx of [2.56, -2.76]) {
      for (const off of [-0.04, 0.04]) {
        const bitt = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.024, 0.07, 8), M.darkMetal);
        bitt.position.set(bx + off, 0.54, sz * 0.34);
        root.add(bitt);
      }
    }
  }
  // V-shaped wave breakwater coaming ahead of forward weapons
  addBox(root, 0.44, 0.09, 0.05, S.hullFlareMat, 2.52, 0.54, -0.18, 0, -0.62, 0);
  addBox(root, 0.44, 0.09, 0.05, S.hullFlareMat, 2.52, 0.54, 0.18, 0, 0.62, 0);

  // RBU-6000 Smerch-2 12-tube ASW rocket launcher on bow deck (x = +2.42)
  const rbuBase = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.07, 12), M.darkMetal);
  rbuBase.position.set(2.42, 0.535, 0);
  root.add(rbuBase);
  const rbuDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.22, 12), S.hullFlareMat);
  rbuDrum.rotation.x = Math.PI / 2;
  rbuDrum.position.set(2.42, 0.6, 0);
  root.add(rbuDrum);
  for (const rOff of [-0.06, 0, 0.06]) {
    const rTube = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.018, 0.2, 8), M.steelMat);
    rTube.rotation.z = Math.PI / 2 - 0.52;
    rTube.position.set(2.5, 0.66, rOff);
    root.add(rTube);
  }

  // 2. Forward A-190 100mm Stealth Deck Turret (x = +2.12)
  const turretBase = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.27, 0.08, 16), M.darkMetal);
  turretBase.position.set(2.12, 0.53, 0);
  root.add(turretBase);
  addBox(root, 0.44, 0.2, 0.38, S.hullLightMat, 2.1, 0.64, 0);
  addBox(root, 0.22, 0.16, 0.3, S.hullLightMat, 2.26, 0.62, 0, 0, 0, -0.35);
  addBox(root, 0.14, 0.09, 0.03, M.darkMetal, 2.04, 0.64, 0.195); // Turret access hatch
  addBox(root, 0.14, 0.09, 0.03, M.darkMetal, 2.04, 0.64, -0.195);
  // 5P-10 optical roof sight & cooled A-190 barrel w/ jacket + muzzle brake
  addBox(root, 0.09, 0.06, 0.09, M.darkMetal, 2.08, 0.77, 0);
  const turretEo = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 8), S.eoGlassMat);
  turretEo.position.set(2.13, 0.77, 0);
  root.add(turretEo);
  const gunCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.044, 0.18, 10), S.hullFlareMat);
  gunCollar.rotation.z = Math.PI / 2 - 0.14;
  gunCollar.position.set(2.38, 0.66, 0);
  root.add(gunCollar);
  const gunBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.028, 0.66, 12), M.steelMat);
  gunBarrel.rotation.z = Math.PI / 2 - 0.14;
  gunBarrel.position.set(2.58, 0.69, 0);
  gunBarrel.castShadow = true;
  root.add(gunBarrel);
  const muzzle = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.06, 10), M.darkMetal);
  muzzle.rotation.z = Math.PI / 2 - 0.14;
  muzzle.position.set(2.89, 0.735, 0);
  root.add(muzzle);

  // 3. Forward 3S90M Shtil-1 SAM Deck VLS Cluster (x = +1.64)
  addBox(root, 0.44, 0.06, 0.56, M.darkMetal, 1.64, 0.525, 0);
  for (const sx of [1.53, 1.75]) {
    for (const sz of [-0.17, 0, 0.17]) {
      addBox(root, 0.16, 0.025, 0.12, S.vlsHatchMat, sx, 0.56, sz);
      addBox(root, 0.03, 0.03, 0.11, M.darkMetal, sx - 0.07, 0.565, sz);
    }
  }

  // 4. Main 3S14 UKSK 8-Cell Kalibr VLS Battery ahead of Bridge (x = +1.02, 4x2 vertical silos)
  addBox(root, 0.8, 0.08, 0.64, M.darkMetal, 1.02, 0.535, 0);
  const vlsXs = [0.76, 0.93, 1.1, 1.27];
  const vlsZs = [-0.15, 0.15];
  const clampedAmmo = Math.max(0, Math.min(8, Math.round(ammo)));
  const activeFireCellIdx = openT > 0.04 ? Math.max(0, Math.min(7, clampedAmmo - 1)) : -1;

  let cellIdx = 0;
  for (const vx of vlsXs) {
    for (const vz of vlsZs) {
      const isActiveFire = cellIdx === activeFireCellIdx;
      const isLoaded = cellIdx < clampedAmmo;

      if (isActiveFire) {
        addBox(root, 0.13, 0.04, 0.21, siloGlowMat, vx, 0.575, vz);
        const doorPivot = new THREE.Group();
        doorPivot.position.set(vx - 0.065, 0.585, vz);
        doorPivot.rotation.z = openT * 1.48;
        addBox(doorPivot, 0.13, 0.028, 0.21, S.vlsHatchMat, 0.065, 0, 0);
        root.add(doorPivot);
      } else if (isLoaded) {
        addBox(root, 0.13, 0.032, 0.21, S.vlsHatchMat, vx, 0.582, vz);
        addBox(root, 0.025, 0.036, 0.18, M.darkMetal, vx - 0.055, 0.584, vz);
      } else {
        addBox(root, 0.12, 0.015, 0.19, M.openBayMat, vx, 0.575, vz);
      }
      cellIdx++;
    }
  }

  // 5. Central Stealth Superstructure, Bridge, Mast, Fregat-M2EM Radar & Twin Funnels
  addBox(root, 1.88, 0.38, 0.98, S.hullLightMat, -0.35, 0.68, 0);
  // Perforated superstructure machinery intake louvers & watertight doors
  for (const sz of [-1, 1]) {
    addBox(root, 0.42, 0.16, 0.025, S.perfGrilleMat, -0.45, 0.72, sz * 0.495);
    addBox(root, 0.14, 0.22, 0.025, M.darkMetal, -0.02, 0.68, sz * 0.495);
    // Tubular white life-raft canisters mounted on deck cradles
    for (const rx of [-0.14, 0.02]) {
      const raft = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.13, 10), S.radomeWhiteMat);
      raft.rotation.x = Math.PI / 2;
      raft.position.set(rx, 0.58, sz * 0.52);
      root.add(raft);
    }
  }

  // Sloped forward bridge block + wider bridge wings + multi-pane dark glass visor w/ mullions
  addBox(root, 0.85, 0.34, 0.86, S.hullLightMat, 0.2, 0.94, 0);
  addBox(root, 0.28, 0.18, 1.22, S.hullLightMat, 0.32, 0.92, 0); // Bridge wings
  addBox(root, 0.18, 0.11, 0.88, M.glassMat, 0.56, 0.98, 0); // Bridge visor windows
  for (const mz of [-0.3, -0.1, 0.1, 0.3]) {
    addBox(root, 0.19, 0.12, 0.028, S.hullFlareMat, 0.565, 0.98, mz); // vertical bridge mullions
  }
  addBox(root, 0.18, 0.18, 0.78, S.hullLightMat, 0.45, 0.72, 0, 0, 0, -0.32);

  // Port RED / Starboard GREEN maritime navigation sidelights + bridge wing gyrocompass stands
  for (const sz of [-1, 1]) {
    const wingNav = new THREE.Mesh(
      new THREE.SphereGeometry(0.036, 8, 8),
      sz < 0 ? S.navRedMat : S.navGreenMat,
    );
    wingNav.position.set(0.38, 1.03, sz * 0.61);
    root.add(wingNav);
    const pelorus = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.04, 0.1, 8), M.darkMetal);
    pelorus.position.set(0.3, 1.05, sz * 0.54);
    root.add(pelorus);
  }

  // Forward fire-control radar dome, optical director & twin white SATCOM radomes
  const fwdRadome = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 12), S.radomeWhiteMat);
  fwdRadome.position.set(0.32, 1.18, 0);
  root.add(fwdRadome);
  addBox(root, 0.1, 0.08, 0.12, M.darkMetal, 0.46, 1.14, 0);
  const fwdDirectorEo = new THREE.Mesh(new THREE.SphereGeometry(0.038, 8, 8), S.eoGlassMat);
  fwdDirectorEo.position.set(0.51, 1.14, 0);
  root.add(fwdDirectorEo);
  for (const sz of [-1, 1]) {
    const sideDome = new THREE.Mesh(new THREE.SphereGeometry(0.095, 14, 10), S.radomeWhiteMat);
    sideDome.position.set(-0.2, 1.06, sz * 0.34);
    root.add(sideDome);
  }

  // Iconic Enclosed Foremast Tower + Yardarms + TK-25E EW Pods + Detailed Fregat-M2EM Phased Array!
  addBox(root, 0.38, 0.68, 0.42, S.hullFlareMat, -0.02, 1.38, 0);
  addBox(root, 0.24, 0.46, 0.26, S.hullLightMat, -0.04, 1.78, 0);
  addBox(root, 0.16, 0.24, 0.44, S.perfGrilleMat, -0.02, 1.42, 0); // mast electronics bay vents

  const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.035, 0.55, 8), M.steelMat);
  spire.position.set(-0.04, 2.22, 0);
  root.add(spire);
  // Masthead steaming light
  const mastLight = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 6), M.lightGlow);
  mastLight.position.set(-0.01, 2.38, 0);
  root.add(mastLight);
  addBox(root, 0.04, 0.04, 0.78, M.steelMat, -0.04, 1.88, 0); // Cross-yardarm
  for (const sz of [-1, 1]) {
    // Yardarm TK-25E ECM sponsons + aft whip antennas
    addBox(root, 0.12, 0.09, 0.1, M.darkMetal, -0.02, 1.62, sz * 0.26);
    const whip = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.012, 0.72, 6), M.steelMat);
    whip.position.set(-0.46, 1.48, sz * 0.42);
    root.add(whip);
  }

  // Detailed Fregat-M2EM ("Top Plate") tilted back-to-back radar array atop foremast
  const fregatGroup = new THREE.Group();
  fregatGroup.position.set(-0.02, 1.98, 0);
  fregatGroup.rotation.set(0.18, 0.32, -0.26);
  const fPedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.12, 12), M.darkMetal);
  fPedestal.position.y = -0.14;
  fregatGroup.add(fPedestal);
  addBox(fregatGroup, 0.1, 0.34, 0.44, S.mastTanMat, 0, 0, 0); // slotted array face
  addBox(fregatGroup, 0.13, 0.28, 0.38, S.perfGrilleMat, -0.02, 0, 0); // perforated backing frame
  addBox(fregatGroup, 0.15, 0.035, 0.46, M.steelMat, 0, 0.16, 0); // top stabilizer bar
  fregatGroup.castShadow = true;
  root.add(fregatGroup);

  // Midships twin angled stealth exhaust smokestacks w/ perforated turbine grilles & soot caps
  addBox(root, 0.54, 0.34, 0.72, S.hullFlareMat, -0.62, 1.02, 0);
  addBox(root, 0.36, 0.2, 0.74, S.perfGrilleMat, -0.6, 1.04, 0);
  for (const sz of [-1, 1]) {
    addBox(root, 0.28, 0.24, 0.24, S.hullLightMat, -0.62, 1.2, sz * 0.2, 0, 0, -0.15);
    addBox(root, 0.22, 0.06, 0.18, M.darkMetal, -0.64, 1.33, sz * 0.2);
    addBox(root, 0.18, 0.02, 0.14, S.perfGrilleMat, -0.64, 1.365, sz * 0.2);
  }

  // Twin mid-aft AK-630M 30mm 6-barrel Gatling CIWS turrets, Bass Tilt drum radars & RHIB boats
  for (const sz of [-1, 1]) {
    // Ship's boat (RHIB) w/ dark inner hull + safety-orange inflatable collar + steel davit crane
    addBox(root, 0.48, 0.08, 0.14, M.darkMetal, -0.52, 0.6, sz * 0.5);
    addBox(root, 0.44, 0.04, 0.17, M.tankRedMat, -0.52, 0.64, sz * 0.5);
    addBox(root, 0.035, 0.22, 0.04, M.steelMat, -0.34, 0.7, sz * 0.48);
    addBox(root, 0.035, 0.22, 0.04, M.steelMat, -0.7, 0.7, sz * 0.48);

    // AK-630M CIWS stealth cupola + multi-barrel Gatling cluster
    const ciws = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.14, 14), S.hullLightMat);
    ciws.position.set(-1.12, 0.96, sz * 0.38);
    root.add(ciws);
    const barrelCluster = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, 0.22, 8), M.darkMetal);
    barrelCluster.rotation.z = Math.PI / 2 - 0.25;
    barrelCluster.position.set(-1.24, 0.98, sz * 0.38);
    root.add(barrelCluster);

    // Adjacent MR-123-02 ("Bass Tilt") CIWS fire-control drum radar
    const btBase = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.12, 10), M.darkMetal);
    btBase.position.set(-0.92, 0.96, sz * 0.36);
    root.add(btBase);
    const btDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.1, 12), S.radomeWhiteMat);
    btDrum.rotation.z = Math.PI / 2;
    btDrum.position.set(-0.94, 1.05, sz * 0.36);
    root.add(btDrum);
  }

  // 6. Aft Ka-27 Helicopter Hangar + Orekh-M Roof Domes + Approach Lights + Flight Deck Helipad
  addBox(root, 0.76, 0.42, 0.88, S.hullLightMat, -1.36, 0.72, 0);
  addBox(root, 0.04, 0.32, 0.54, S.perfGrilleMat, -1.75, 0.68, 0); // Ribbed hangar roller door
  addBox(root, 0.05, 0.04, 0.6, M.hazardMat, -1.75, 0.86, 0); // Overhead safety stripe lintel
  for (const sz of [-1, 1]) {
    const orekhDome = new THREE.Mesh(new THREE.SphereGeometry(0.085, 14, 10), S.radomeWhiteMat);
    orekhDome.position.set(-1.26, 0.98, sz * 0.24);
    root.add(orekhDome);
    // Hangar aft deck approach floodlights
    const flood = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.06), M.lightGlow);
    flood.position.set(-1.76, 0.88, sz * 0.34);
    root.add(flood);
  }

  // Aft Helipad deck plate with painted landing circle, 'H' & perimeter safety coaming
  const helipad = addBox(root, 1.18, 0.03, 0.84, S.helipadMat, -2.38, 0.515, 0);
  helipad.castShadow = false;
  for (const sz of [-1, 1]) {
    addBox(root, 1.14, 0.025, 0.03, S.hullFlareMat, -2.38, 0.525, sz * 0.44);
  }

  // Stern safety coaming & aft flag/ensign mast
  addBox(root, 0.06, 0.08, 0.86, S.hullFlareMat, -3.02, 0.53, 0);
  const aftMast = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.015, 0.36, 6), M.steelMat);
  aftMast.position.set(-3.0, 0.7, 0);
  aftMast.rotation.z = 0.14;
  root.add(aftMast);

  return root;
}

