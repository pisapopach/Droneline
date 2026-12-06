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
export function buildLauncher3DAssembly(id: MunitionId, ammo: number): THREE.Group {
  const root = new THREE.Group();
  const M = getMats();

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

    // Recessed open armored missile bay + hinged clamshell doors swung open laterally
    addBox(root, 2.66, 0.28, 1.56, M.openBayMat, -0.88, 0.92, 0);
    for (const sz of [-1, 1]) {
      addBox(root, 2.66, 0.58, 0.1, M.ruArmorMat, -0.88, 1.22, sz * 0.84, sz * 0.45, 0, 0);
    }

    // Embedded real 3D 9M723 Iskander-M missiles inside twin bays
    const count = Math.min(2, Math.max(0, ammo));
    const slotZs = [-0.4, 0.4];
    for (let i = 0; i < 2; i++) {
      // Cradle saddle rails
      addBox(root, 2.35, 0.08, 0.24, M.steelMat, -0.88, 1.06, slotZs[i]);
      if (i < count) {
        const missile = buildMunition3DGroup('iskander');
        missile.scale.setScalar(0.66);
        missile.position.set(-0.88, 1.26, slotZs[i]);
        root.add(missile);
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
    for (const sz of [-1, 1]) {
      addBox(root, 2.95, 0.62, 0.1, M.uaPixelMat, -1.02, 1.24, sz * 0.88, sz * 0.46, 0, 0);
    }
    const count = Math.min(2, Math.max(0, ammo));
    const slotZs = [-0.42, 0.42];
    for (let i = 0; i < 2; i++) {
      addBox(root, 2.55, 0.08, 0.24, M.steelMat, -1.02, 1.05, slotZs[i]);
      if (i < count) {
        const m = buildMunition3DGroup('sapsan');
        m.scale.setScalar(0.72);
        m.position.set(-1.02, 1.26, slotZs[i]);
        root.add(m);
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
  // 4. RUSSIAN SHAHED-136 / SHAHED-238 / GERAN-5 (KamAZ 6x6 Multi-Rail Catapult / TPK)
  // ============================================================================
  if (id === 'shahed-136' || id === 'shahed-238' || id === 'geran-5') {
    const isJet = id === 'shahed-238' || id === 'geran-5';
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
      // Shahed-238 / Geran-5: 4-slot angular launch rack + 0..4 black jet UAVs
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
        const d = buildMunition3DGroup(id === 'geran-5' ? 'geran-5' : 'shahed-238');
        d.scale.setScalar(id === 'geran-5' ? 0.33 : 0.36);
        d.position.set(sx, sy, sz);
        rack.add(d);
      }
    } else {
      // Shahed-136: 5-drone open-frame rocket-catapult rack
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
        const d = buildMunition3DGroup('shahed-136');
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
  if (id === 'lyutyi' || id === 'bober' || id === 'recon-drone') {
    const isLyutyi = id === 'lyutyi' || id === 'recon-drone';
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
