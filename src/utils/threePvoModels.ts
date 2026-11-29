import * as THREE from 'three';
import type { AirDefenseId } from '../data/munitions';
import { getPbrTextureSet } from './threeTextures';

export interface Pvo3DAssembly {
  chassis: THREE.Group;
  turret: THREE.Group;
  turretAnchor: THREE.Vector3;
  turretRotates: boolean;
}

function addWheel(
  parent: THREE.Group,
  x: number,
  y: number,
  z: number,
  radius: number,
  width: number,
  tireMat: THREE.Material,
  hubMat: THREE.Material,
  rimMat?: THREE.Material,
  shadowMat?: THREE.Material,
) {
  const tire = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, width, 20), tireMat);
  tire.rotation.x = Math.PI / 2;
  tire.position.set(x, y, z);
  tire.castShadow = true;
  parent.add(tire);

  const rim = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.62, radius * 0.62, width + 0.02, 14),
    rimMat ?? hubMat,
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

  if (shadowMat) {
    const tireShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(radius * 2.5, width * 1.75),
      shadowMat,
    );
    tireShadow.rotation.x = -Math.PI / 2;
    tireShadow.position.set(x, 0.012, z);
    parent.add(tireShadow);
  }
}

function addBox(
  parent: THREE.Group,
  w: number,
  h: number,
  d: number,
  mat: THREE.Material,
  x: number,
  y: number,
  z: number,
) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

/**
 * Adds a realistic diagonally splayed hydraulic stabilizer outrigger leg
 * with steel beam, vertical cylinder piston, heavy circular ground footpad,
 * and baked soft contact shadow underneath.
 */
function addOutriggerLeg(
  parent: THREE.Group,
  baseX: number,
  baseZ: number,
  endX: number,
  endZ: number,
  armY: number,
  armMat: THREE.Material,
  steelMat: THREE.Material,
  shadowMat: THREE.Material,
  padRadius = 0.24,
) {
  const dx = endX - baseX;
  const dz = endZ - baseZ;
  const dy = 0.22 - armY;
  const len = Math.hypot(dx, dy, dz);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(len, 0.13, 0.14), armMat);
  arm.position.set((baseX + endX) * 0.5, (armY + 0.22) * 0.5, (baseZ + endZ) * 0.5);
  const horizLen = Math.max(0.001, Math.hypot(dx, dz));
  arm.rotation.y = -Math.atan2(dz, dx);
  arm.rotation.z = Math.atan2(dy, horizLen);
  arm.castShadow = true;
  parent.add(arm);

  // Vertical hydraulic cylinder housing
  const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.36, 12), armMat);
  cyl.position.set(endX, 0.24, endZ);
  cyl.castShadow = true;
  parent.add(cyl);

  // Polished chrome piston rod
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.18, 10), steelMat);
  rod.position.set(endX, 0.1, endZ);
  parent.add(rod);

  // Circular ground stabilizer footpad
  const pad = new THREE.Mesh(
    new THREE.CylinderGeometry(padRadius * 0.88, padRadius, 0.075, 16),
    steelMat,
  );
  pad.position.set(endX, 0.04, endZ);
  pad.castShadow = true;
  parent.add(pad);

  // Soft contact shadow directly under footpad
  const padShadow = new THREE.Mesh(
    new THREE.CircleGeometry(padRadius * 2.1, 18),
    shadowMat,
  );
  padShadow.rotation.x = -Math.PI / 2;
  padShadow.position.set(endX, 0.015, endZ);
  parent.add(padShadow);
}

/**
 * Adds detailed continuous tank/SAM track assembly with road wheels, drive sprocket,
 * idler wheel, track pad ribs, and armored top side skirt.
 */
function addTrackedRun(
  parent: THREE.Group,
  length: number,
  tz: number,
  wheelRadius: number,
  roadWheelCount: number,
  skirtMat: THREE.Material,
  tireMat: THREE.Material,
  darkMetal: THREE.Material,
  hubMat: THREE.Material,
) {
  // Track belt & upper return path
  addBox(parent, length, wheelRadius * 2.1, 0.38, tireMat, 0, wheelRadius + 0.04, tz);
  // Front idler & rear drive sprocket slightly raised
  addWheel(parent, length * 0.45, wheelRadius + 0.1, tz, wheelRadius * 0.92, 0.36, darkMetal, hubMat);
  addWheel(parent, -length * 0.45, wheelRadius + 0.1, tz, wheelRadius * 0.95, 0.36, darkMetal, hubMat);

  // Road wheels along bottom run
  const span = length * 0.72;
  for (let i = 0; i < roadWheelCount; i++) {
    const wx = -span * 0.5 + (i / Math.max(1, roadWheelCount - 1)) * span;
    addWheel(parent, wx, wheelRadius, tz, wheelRadius, 0.34, darkMetal, hubMat, tireMat);
  }
  // Armored track fender / side skirt + bolted edge strip
  addBox(parent, length + 0.08, 0.2, 0.46, skirtMat, 0, wheelRadius * 2 + 0.12, tz);
  addBox(parent, length + 0.04, 0.06, 0.48, darkMetal, 0, wheelRadius * 2 + 0.02, tz);
}

/**
 * Adds scale-model cab accessories: windshield wipers, side mirrors on arms,
 * roof hatch ring, louvers, and whip antenna.
 */
function addCabDetails(
  parent: THREE.Group,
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
  // Twin side-view mirrors on tubular brackets
  for (const sz of [-1, 1]) {
    const mz = sz * (halfW + 0.11);
    addBox(parent, 0.12, 0.03, 0.14, darkMetal, cabFrontX - 0.18, glassY + 0.06, mz - sz * 0.05);
    addBox(parent, 0.05, 0.22, 0.09, darkMetal, cabFrontX - 0.12, glassY, mz);
  }
  // Twin windshield wipers
  for (const wz of [-cabWidth * 0.22, cabWidth * 0.22]) {
    const w = addBox(parent, 0.03, 0.24, 0.025, darkMetal, cabFrontX + 0.05, glassY - 0.02, wz);
    w.rotation.x = 0.35;
  }
  // Roof commander hatch ring + vent grille
  const hatch = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.07, 14), darkMetal);
  hatch.position.set(cabCenterX - 0.05, cabRoofY + 0.035, -cabWidth * 0.18);
  parent.add(hatch);
  const hatchLid = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.04, 14), hatchMat);
  hatchLid.position.set(cabCenterX - 0.05, cabRoofY + 0.075, -cabWidth * 0.18);
  parent.add(hatchLid);
  // Roof HVAC / louver rack
  addBox(parent, 0.34, 0.07, 0.44, darkMetal, cabCenterX + 0.08, cabRoofY + 0.035, cabWidth * 0.2);

  if (includeWhip) {
    const antBase = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.12, 8), darkMetal);
    antBase.position.set(cabCenterX - 0.3, cabRoofY + 0.06, halfW - 0.12);
    parent.add(antBase);
    const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.014, 0.92, 6), steelMat);
    ant.position.set(cabCenterX - 0.3, cabRoofY + 0.56, halfW - 0.12);
    ant.rotation.z = 0.08;
    parent.add(ant);
  }
}

interface SharedPvoMaterials {
  natoMat: THREE.MeshStandardMaterial;
  pixelMat: THREE.MeshStandardMaterial;
  hullOlive: THREE.MeshStandardMaterial;
  darkMetal: THREE.MeshStandardMaterial;
  gunSteel: THREE.MeshStandardMaterial;
  tireMat: THREE.MeshStandardMaterial;
  glassMat: THREE.MeshStandardMaterial;
  lightGlow: THREE.MeshStandardMaterial;
  shadowMat: THREE.MeshBasicMaterial;
  radarLightMetal: THREE.MeshStandardMaterial;
  searchBarMat: THREE.MeshStandardMaterial;
  tubeOliveMat: THREE.MeshStandardMaterial;
  capLightMat: THREE.MeshStandardMaterial;
  ringSteelMat: THREE.MeshStandardMaterial;
  radarArrayMat: THREE.MeshStandardMaterial;
  iffYellowMat: THREE.MeshStandardMaterial;
  patriotCanMat: THREE.MeshStandardMaterial;
  patriotBandMat: THREE.MeshStandardMaterial;
  patriotNoseMat: THREE.MeshStandardMaterial;
  openHoleMat: THREE.MeshStandardMaterial;
  camoNetMat: THREE.MeshStandardMaterial;
  s400TubeMat: THREE.MeshStandardMaterial;
  s400CapMat: THREE.MeshStandardMaterial;
  warningStripeMat: THREE.MeshStandardMaterial;
  exhaustSteelMat: THREE.MeshStandardMaterial;
  meshGrilleMat: THREE.MeshStandardMaterial;
}

let cachedPvoMats: SharedPvoMaterials | null = null;

function getSharedPvoMaterials(): SharedPvoMaterials {
  if (cachedPvoMats) return cachedPvoMats;
  const tex = getPbrTextureSet();
  const mark = <T extends THREE.Material>(m: T): T => {
    m.userData.sharedMaterial = true;
    return m;
  };
  cachedPvoMats = {
    natoMat: mark(
      new THREE.MeshStandardMaterial({
        map: tex.natoOliveMap,
        roughness: 0.64,
        metalness: 0.2,
      }),
    ),
    pixelMat: mark(
      new THREE.MeshStandardMaterial({
        map: tex.uaPixelCamoMap,
        roughness: 0.68,
        metalness: 0.16,
      }),
    ),
    hullOlive: mark(
      new THREE.MeshStandardMaterial({
        color: 0x20301b,
        roughness: 0.6,
        metalness: 0.24,
      }),
    ),
    darkMetal: mark(
      new THREE.MeshStandardMaterial({
        color: 0x1a1f26,
        roughness: 0.44,
        metalness: 0.78,
      }),
    ),
    gunSteel: mark(
      new THREE.MeshStandardMaterial({
        color: 0x5c6670,
        roughness: 0.3,
        metalness: 0.86,
      }),
    ),
    tireMat: mark(
      new THREE.MeshStandardMaterial({
        color: 0x13161a,
        roughness: 0.92,
        metalness: 0.04,
      }),
    ),
    glassMat: mark(
      new THREE.MeshStandardMaterial({
        color: 0x152536,
        roughness: 0.12,
        metalness: 0.82,
      }),
    ),
    lightGlow: mark(
      new THREE.MeshStandardMaterial({
        color: 0xfef08a,
        emissive: 0xfde047,
        emissiveIntensity: 0.85,
        roughness: 0.2,
      }),
    ),
    shadowMat: mark(
      new THREE.MeshBasicMaterial({
        map: tex.contactShadowMap,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
      }),
    ),
    radarLightMetal: mark(
      new THREE.MeshStandardMaterial({
        color: 0x4b5946,
        roughness: 0.42,
        metalness: 0.42,
      }),
    ),
    searchBarMat: mark(
      new THREE.MeshStandardMaterial({
        color: 0x62735c,
        roughness: 0.36,
        metalness: 0.46,
      }),
    ),
    tubeOliveMat: mark(
      new THREE.MeshStandardMaterial({
        color: 0x24361f,
        roughness: 0.5,
        metalness: 0.3,
      }),
    ),
    capLightMat: mark(
      new THREE.MeshStandardMaterial({
        color: 0x56654f,
        roughness: 0.42,
        metalness: 0.32,
      }),
    ),
    ringSteelMat: mark(
      new THREE.MeshStandardMaterial({
        color: 0x30422b,
        roughness: 0.42,
        metalness: 0.48,
      }),
    ),
    radarArrayMat: mark(
      new THREE.MeshStandardMaterial({
        color: 0x2f4b4e,
        emissive: 0x0c3442,
        emissiveIntensity: 0.3,
        roughness: 0.32,
        metalness: 0.62,
      }),
    ),
    iffYellowMat: mark(
      new THREE.MeshStandardMaterial({
        color: 0xd9a816,
        roughness: 0.45,
      }),
    ),
    patriotCanMat: mark(
      new THREE.MeshStandardMaterial({
        color: 0x23361e,
        roughness: 0.52,
        metalness: 0.28,
      }),
    ),
    patriotBandMat: mark(
      new THREE.MeshStandardMaterial({
        color: 0x33472d,
        roughness: 0.44,
        metalness: 0.46,
      }),
    ),
    patriotNoseMat: mark(
      new THREE.MeshStandardMaterial({
        color: 0x5c6855,
        roughness: 0.58,
      }),
    ),
    openHoleMat: mark(
      new THREE.MeshStandardMaterial({
        color: 0x0b0f14,
        roughness: 0.9,
      }),
    ),
    camoNetMat: mark(
      new THREE.MeshStandardMaterial({
        color: 0x202e1a,
        roughness: 0.95,
        metalness: 0.04,
      }),
    ),
    s400TubeMat: mark(
      new THREE.MeshStandardMaterial({
        color: 0x253820,
        roughness: 0.56,
        metalness: 0.24,
      }),
    ),
    s400CapMat: mark(
      new THREE.MeshStandardMaterial({
        color: 0x45523d,
        roughness: 0.5,
        metalness: 0.18,
      }),
    ),
    warningStripeMat: mark(
      new THREE.MeshStandardMaterial({
        color: 0xdc2626,
        roughness: 0.45,
        metalness: 0.15,
      }),
    ),
    exhaustSteelMat: mark(
      new THREE.MeshStandardMaterial({
        color: 0x474e57,
        roughness: 0.55,
        metalness: 0.72,
      }),
    ),
    meshGrilleMat: mark(
      new THREE.MeshStandardMaterial({
        color: 0x161b22,
        roughness: 0.72,
        metalness: 0.52,
      }),
    ),
  };
  return cachedPvoMats;
}

export function buildPvo3DAssembly(
  id: AirDefenseId,
  ammo: number,
  isMenuShowcase = false,
): Pvo3DAssembly {
  const mats = getSharedPvoMaterials();
  const {
    natoMat,
    pixelMat,
    hullOlive,
    darkMetal,
    gunSteel,
    tireMat,
    glassMat,
    lightGlow,
    shadowMat,
    exhaustSteelMat,
    meshGrilleMat,
  } = mats;

  const chassis = new THREE.Group();
  const turret = new THREE.Group();

  // Soft contact shadow disc under vehicle
  const isArticulatedLong = id === 'patriot';
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(isArticulatedLong ? 7.2 : 5.8, isArticulatedLong ? 4.4 : 3.9),
    shadowMat,
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.01;
  chassis.add(shadowPlane);

  if (id === 'mg-pickup') {
    // 4x4 Tactical Technical Pickup w/ bullbar, side mirrors, roof rack, cargo bed & DShK
    for (const wx of [-1.25, 1.15]) {
      for (const wz of [-0.88, 0.88]) {
        addWheel(chassis, wx, 0.36, wz, 0.36, 0.27, tireMat, hullOlive, darkMetal, shadowMat);
      }
    }
    addBox(chassis, 3.68, 0.42, 1.66, pixelMat, 0.05, 0.56, 0);
    // Open recessed rear cargo bed + tailgate ribs
    addBox(chassis, 1.56, 0.1, 1.48, darkMetal, -0.92, 0.74, 0);
    addBox(chassis, 1.56, 0.27, 0.09, pixelMat, -0.92, 0.86, -0.74);
    addBox(chassis, 1.56, 0.27, 0.09, pixelMat, -0.92, 0.86, 0.74);
    addBox(chassis, 0.09, 0.27, 1.48, pixelMat, -1.68, 0.86, 0);
    // Ammo crates in rear bed
    addBox(chassis, 0.38, 0.22, 0.28, hullOlive, -1.36, 0.85, -0.45);
    addBox(chassis, 0.38, 0.22, 0.28, hullOlive, -1.36, 0.85, 0.45);
    // Tubular rollbar + roof rack
    addBox(chassis, 0.1, 0.68, 1.44, darkMetal, -0.1, 1.08, 0);
    addBox(chassis, 1.08, 0.56, 1.48, pixelMat, 0.45, 1.04, 0);
    addBox(chassis, 0.14, 0.42, 1.34, glassMat, 0.96, 1.02, 0);
    addBox(chassis, 0.75, 0.05, 1.25, darkMetal, 0.38, 1.34, 0);
    addCabDetails(chassis, {
      cabFrontX: 0.98,
      cabRoofY: 1.32,
      cabCenterX: 0.45,
      cabWidth: 1.48,
      glassY: 1.05,
      hatchMat: pixelMat,
      darkMetal,
      steelMat: gunSteel,
      includeWhip: true,
    });
    // Sculpted hood + radiator louver + bullbar bumper + headlights
    addBox(chassis, 0.94, 0.36, 1.54, hullOlive, 1.36, 0.74, 0);
    addBox(chassis, 0.35, 0.05, 0.9, meshGrilleMat, 1.32, 0.93, 0);
    addBox(chassis, 0.16, 0.24, 1.72, darkMetal, 1.9, 0.5, 0);
    addBox(chassis, 0.08, 0.26, 0.92, darkMetal, 1.98, 0.72, 0);
    addBox(chassis, 0.06, 0.12, 0.24, lightGlow, 1.85, 0.7, -0.55);
    addBox(chassis, 0.06, 0.12, 0.24, lightGlow, 1.85, 0.7, 0.55);

    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.23, 0.52, 12), darkMetal);
    ped.position.set(0, 0.26, 0);
    ped.castShadow = true;
    turret.add(ped);

    const cradle = new THREE.Group();
    cradle.position.set(0, 0.56, 0);
    cradle.rotation.z = isMenuShowcase ? 0.16 : 0.22;
    addBox(cradle, 0.68, 0.14, 0.16, darkMetal, 0.12, 0, 0);
    addBox(cradle, 0.28, 0.2, 0.24, hullOlive, 0.02, 0.02, 0.21);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.044, 1.2, 10), gunSteel);
    barrel.rotation.z = -Math.PI / 2;
    barrel.position.set(0.95, 0.02, 0);
    barrel.castShadow = true;
    cradle.add(barrel);
    const fh = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.14, 8), darkMetal);
    fh.rotation.z = Math.PI / 2;
    fh.position.set(1.54, 0.02, 0);
    cradle.add(fh);
    turret.add(cradle);

    return {
      chassis,
      turret,
      turretAnchor: new THREE.Vector3(-0.88, 0.78, 0),
      turretRotates: true,
    };
  }

  if (id === 'gepard') {
    // Flakpanzer Gepard Leopard-1 tracked hull w/ detailed track runs, hatches, engine deck louvers & twin 35mm pods
    for (const tz of [-1.05, 1.05]) {
      addTrackedRun(chassis, 3.74, tz, 0.25, 7, natoMat, tireMat, darkMetal, hullOlive);
    }
    addBox(chassis, 3.48, 0.56, 1.66, natoMat, -0.08, 0.68, 0);
    const glacis = addBox(chassis, 0.92, 0.36, 1.62, natoMat, 1.56, 0.56, 0);
    glacis.rotation.z = -0.35;
    // Driver periscope hatch + engine deck louver grilles + exhaust grilles
    addBox(chassis, 0.42, 0.08, 0.44, darkMetal, 1.1, 0.98, 0.36);
    addBox(chassis, 0.98, 0.08, 1.34, meshGrilleMat, -1.14, 0.98, 0);
    addBox(chassis, 0.48, 0.05, 0.46, gunSteel, -1.14, 1.01, -0.4);
    addBox(chassis, 0.48, 0.05, 0.46, gunSteel, -1.14, 1.01, 0.4);
    addBox(chassis, 0.06, 0.12, 0.22, lightGlow, 1.88, 0.66, -0.58);
    addBox(chassis, 0.06, 0.12, 0.22, lightGlow, 1.88, 0.66, 0.58);

    // Turret: Armored Gepard turret + hatches + smoke dischargers + twin 35mm Oerlikon KDA gun pods + dual radars
    addBox(turret, 1.56, 0.58, 1.34, natoMat, -0.1, 0.3, 0);
    addBox(turret, 0.88, 0.48, 1.06, hullOlive, 0.66, 0.26, 0);
    for (const hz of [-0.32, 0.32]) {
      const h = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.09, 14), darkMetal);
      h.position.set(-0.22, 0.62, hz);
      turret.add(h);
      const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.04, 12), hullOlive);
      lid.position.set(-0.22, 0.66, hz);
      turret.add(lid);
      // 4-tube smoke grenade launcher clusters
      addBox(turret, 0.24, 0.16, 0.16, darkMetal, 0.38, 0.36, hz * 2.15);
    }
    for (const gz of [-0.82, 0.82]) {
      const pod = new THREE.Group();
      pod.position.set(0.1, 0.36, gz);
      pod.rotation.z = isMenuShowcase ? 0.32 : 0.38;
      addBox(pod, 0.94, 0.38, 0.33, hullOlive, 0, 0, 0);
      addBox(pod, 0.52, 0.08, 0.24, darkMetal, 0.05, 0.21, 0);
      const bbl = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.066, 1.9, 12), gunSteel);
      bbl.rotation.z = -Math.PI / 2;
      bbl.position.set(1.28, 0.04, 0);
      bbl.castShadow = true;
      pod.add(bbl);
      addBox(pod, 0.25, 0.15, 0.15, darkMetal, 2.08, 0.04, 0);
      turret.add(pod);
    }
    const trackDish = new THREE.Mesh(new THREE.SphereGeometry(0.28, 16, 12), mats.radarLightMetal);
    trackDish.scale.set(0.55, 1, 1);
    trackDish.position.set(1.08, 0.42, 0);
    turret.add(trackDish);

    addBox(turret, 0.14, 0.45, 0.16, darkMetal, -0.78, 0.72, 0);
    addBox(turret, 0.18, 0.22, 1.18, mats.searchBarMat, -0.78, 0.96, 0);

    return {
      chassis,
      turret,
      turretAnchor: new THREE.Vector3(0.05, 0.96, 0),
      turretRotates: true,
    };
  }

  if (id === 'iris-t') {
    // MAN HX 8x8 Tactical Truck + Splayed Outriggers + Generator + 8-cell Vertical Launch Rack
    for (const wx of [-1.52, -0.62, 0.45, 1.38]) {
      for (const wz of [-0.95, 0.95]) {
        addWheel(chassis, wx, 0.4, wz, 0.4, 0.3, tireMat, hullOlive, darkMetal, shadowMat);
      }
    }
    addBox(chassis, 3.88, 0.28, 1.66, darkMetal, -0.05, 0.56, 0);
    // 4 diagonally splayed hydraulic outrigger legs w/ pads + shadows
    addOutriggerLeg(chassis, -1.12, -0.82, -1.55, -1.48, 0.48, darkMetal, gunSteel, shadowMat, 0.23);
    addOutriggerLeg(chassis, -1.12, 0.82, -1.55, 1.48, 0.48, darkMetal, gunSteel, shadowMat, 0.23);
    addOutriggerLeg(chassis, 0.62, -0.82, 0.78, -1.46, 0.48, darkMetal, gunSteel, shadowMat, 0.23);
    addOutriggerLeg(chassis, 0.62, 0.82, 0.78, 1.46, 0.48, darkMetal, gunSteel, shadowMat, 0.23);

    // Armored MAN HX cab w/ wipers, mirrors, hatch & exhaust stack
    addBox(chassis, 1.06, 1.08, 1.72, natoMat, 1.32, 1.18, 0);
    addBox(chassis, 0.1, 0.44, 0.68, glassMat, 1.84, 1.32, -0.4);
    addBox(chassis, 0.1, 0.44, 0.68, glassMat, 1.84, 1.32, 0.4);
    addBox(chassis, 0.06, 0.22, 1.3, meshGrilleMat, 1.85, 0.9, 0);
    addBox(chassis, 0.06, 0.14, 0.24, lightGlow, 1.86, 0.85, -0.62);
    addBox(chassis, 0.06, 0.14, 0.24, lightGlow, 1.86, 0.85, 0.62);
    addCabDetails(chassis, {
      cabFrontX: 1.84,
      cabRoofY: 1.72,
      cabCenterX: 1.32,
      cabWidth: 1.72,
      glassY: 1.32,
      hatchMat: hullOlive,
      darkMetal,
      steelMat: gunSteel,
      includeWhip: true,
    });
    // Mid power/hydraulic module + exhaust stack
    addBox(chassis, 0.62, 0.86, 1.56, hullOlive, 0.42, 1.06, 0);
    addBox(chassis, 0.5, 0.06, 1.2, meshGrilleMat, 0.42, 1.5, 0);
    const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.95, 10), exhaustSteelMat);
    stack.position.set(0.76, 1.35, -0.78);
    chassis.add(stack);

    // 8-cell IRIS-T SLM VLS Launcher Rack
    const rackTilt = isMenuShowcase ? 1.16 : 0.96;
    const rack = new THREE.Group();
    rack.rotation.z = Math.PI / 2 - rackTilt;
    addBox(rack, 1.98, 0.24, 1.46, darkMetal, 0, 0.1, 0);
    addBox(rack, 1.82, 0.16, 1.48, hullOlive, 0, 1.12, 0);
    const tubeMat = mats.tubeOliveMat;
    const capMat = mats.capLightMat;
    let idx = 0;
    for (const cx of [-0.66, -0.22, 0.22, 0.66]) {
      for (const cz of [-0.36, 0.36]) {
        const loaded = idx < ammo;
        idx++;
        const cell = new THREE.Mesh(
          new THREE.CylinderGeometry(0.18, 0.18, 1.78, 16),
          loaded ? tubeMat : darkMetal,
        );
        cell.position.set(cx, 0.98, cz);
        cell.castShadow = true;
        rack.add(cell);
        for (const ry of [0.42, 1.48]) {
          const strap = new THREE.Mesh(
            new THREE.CylinderGeometry(0.194, 0.194, 0.08, 14),
            mats.ringSteelMat,
          );
          strap.position.set(cx, ry, cz);
          rack.add(strap);
        }
        if (loaded) {
          const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.08, 14), capMat);
          cap.position.set(cx, 1.89, cz);
          rack.add(cap);
        }
      }
    }
    turret.add(rack);

    return {
      chassis,
      turret,
      turretAnchor: new THREE.Vector3(-0.78, 0.72, 0),
      turretRotates: false,
    };
  }

  if (id === 's300') {
    // MAZ-543P 8x8 Heavy TEL with Split Twin Cabs, Central Engine Bay, Outriggers & 4 Ribbed 5P85S Cylinders
    for (const wx of [-1.58, -0.64, 0.56, 1.5]) {
      for (const wz of [-1.02, 1.02]) {
        addWheel(chassis, wx, 0.44, wz, 0.44, 0.32, tireMat, hullOlive, darkMetal, shadowMat);
      }
    }
    addBox(chassis, 4.1, 0.32, 1.78, darkMetal, -0.05, 0.62, 0);
    // Iconic MAZ-543 split twin cabs flanking central recessed engine deck
    for (const cz of [-0.66, 0.66]) {
      addBox(chassis, 1.18, 0.94, 0.64, natoMat, 1.4, 1.14, cz);
      addBox(chassis, 0.08, 0.4, 0.52, glassMat, 1.97, 1.26, cz);
      addBox(chassis, 0.06, 0.12, 0.2, lightGlow, 1.99, 0.84, cz);
      // Roof hatch per cab
      const h = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.07, 12), darkMetal);
      h.position.set(1.36, 1.63, cz);
      chassis.add(h);
    }
    // Central engine bay + cooling louver grille + tow bumper
    addBox(chassis, 1.16, 0.74, 0.68, hullOlive, 1.36, 1.02, 0);
    addBox(chassis, 0.82, 0.06, 0.54, meshGrilleMat, 1.36, 1.41, 0);
    addBox(chassis, 0.18, 0.2, 1.88, darkMetal, 2.04, 0.64, 0);
    // Behind-cab radiator/equipment bay + twin exhaust stacks + spare wheel
    addBox(chassis, 0.92, 0.88, 1.64, hullOlive, 0.26, 1.08, 0);
    addBox(chassis, 0.62, 0.06, 1.26, meshGrilleMat, 0.26, 1.54, 0);
    // Rear splayed hydraulic jacks w/ footpads & shadows
    addOutriggerLeg(chassis, -1.65, -0.84, -1.96, -1.38, 0.56, darkMetal, gunSteel, shadowMat, 0.24);
    addOutriggerLeg(chassis, -1.65, 0.84, -1.96, 1.38, 0.56, darkMetal, gunSteel, shadowMat, 0.24);

    // Elevated 4 towering ribbed S-300 5P85S launch canisters
    const elevGroup = new THREE.Group();
    elevGroup.rotation.z = isMenuShowcase ? 0.5 : 0.42;
    addBox(elevGroup, 0.34, 2.2, 1.24, hullOlive, -0.14, 1.1, 0);
    const canisterMat = mats.tubeOliveMat;
    const ringMat = mats.ringSteelMat;

    for (let i = 0; i < 4; i++) {
      const cz = -0.66 + i * 0.44;
      const loaded = i < ammo;
      const tube = new THREE.Mesh(
        new THREE.CylinderGeometry(0.172, 0.172, 2.38, 16),
        loaded ? canisterMat : darkMetal,
      );
      tube.position.set(0.06, 1.18, cz);
      tube.castShadow = true;
      elevGroup.add(tube);

      for (const ry of [0.35, 1.15, 1.95]) {
        const band = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.11, 16), ringMat);
        band.position.set(0.06, ry, cz);
        elevGroup.add(band);
      }
      if (loaded) {
        const cap = new THREE.Mesh(
          new THREE.SphereGeometry(0.17, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5),
          ringMat,
        );
        cap.position.set(0.06, 2.36, cz);
        elevGroup.add(cap);
      }
    }
    turret.add(elevGroup);

    return {
      chassis,
      turret,
      turretAnchor: new THREE.Vector3(-1.38, 0.78, 0),
      turretRotates: false,
    };
  }

  if (id === 'radar') {
    // 6x6 36D6 Mobile Surveillance Radar Complex w/ 4 Splayed Outriggers, Electronics Shelter & Rotating Phased-Array
    for (const wx of [-1.32, 0.0, 1.26]) {
      for (const wz of [-0.94, 0.94]) {
        addWheel(chassis, wx, 0.38, wz, 0.38, 0.28, tireMat, hullOlive, darkMetal, shadowMat);
      }
    }
    addOutriggerLeg(chassis, -1.42, -0.78, -1.78, -1.42, 0.42, darkMetal, gunSteel, shadowMat, 0.23);
    addOutriggerLeg(chassis, -1.42, 0.78, -1.78, 1.42, 0.42, darkMetal, gunSteel, shadowMat, 0.23);
    addOutriggerLeg(chassis, 0.55, -0.78, 0.65, -1.42, 0.42, darkMetal, gunSteel, shadowMat, 0.23);
    addOutriggerLeg(chassis, 0.55, 0.78, 0.65, 1.42, 0.42, darkMetal, gunSteel, shadowMat, 0.23);

    addBox(chassis, 3.68, 0.28, 1.64, darkMetal, -0.05, 0.54, 0);
    addBox(chassis, 0.94, 0.96, 1.58, natoMat, 1.28, 1.1, 0);
    addBox(chassis, 0.08, 0.42, 1.4, glassMat, 1.75, 1.24, 0);
    addCabDetails(chassis, {
      cabFrontX: 1.74,
      cabRoofY: 1.58,
      cabCenterX: 1.28,
      cabWidth: 1.58,
      glassY: 1.24,
      hatchMat: hullOlive,
      darkMetal,
      steelMat: gunSteel,
    });
    // Armored electronics shelter cabin + roof HVAC & side access louvers
    addBox(chassis, 2.28, 1.06, 1.6, hullOlive, -0.52, 1.15, 0);
    addBox(chassis, 1.1, 0.08, 1.15, meshGrilleMat, -0.78, 1.7, 0);
    addBox(chassis, 0.56, 0.28, 0.06, meshGrilleMat, -1.15, 1.12, -0.81);
    addBox(chassis, 0.56, 0.28, 0.06, meshGrilleMat, -1.15, 1.12, 0.81);

    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 0.62, 16), darkMetal);
    ped.position.set(0, 0.31, 0);
    ped.castShadow = true;
    turret.add(ped);

    const dishMat = mats.radarLightMetal;
    const arrayFaceMat = mats.radarArrayMat;
    const arrayGroup = new THREE.Group();
    arrayGroup.position.set(0, 0.86, 0);
    arrayGroup.rotation.z = -0.22;
    addBox(arrayGroup, 0.16, 0.78, 2.02, dishMat, 0, 0, 0);
    addBox(arrayGroup, 0.06, 0.66, 1.86, arrayFaceMat, 0.1, 0, 0);
    addBox(arrayGroup, 0.12, 0.74, 0.14, darkMetal, -0.1, 0, -0.6);
    addBox(arrayGroup, 0.12, 0.74, 0.14, darkMetal, -0.1, 0, 0.6);
    addBox(arrayGroup, 0.65, 0.06, 0.08, darkMetal, 0.36, -0.08, 0);
    addBox(arrayGroup, 0.1, 0.14, 1.38, mats.iffYellowMat, 0.02, 0.49, 0);
    turret.add(arrayGroup);

    return {
      chassis,
      turret,
      turretAnchor: new THREE.Vector3(-0.32, 1.68, 0),
      turretRotates: true,
    };
  }

  if (id === 'pantsir-s1') {
    // KamAZ-6560 8x8 Armored Truck + Side Mesh Stowage Cages + Outriggers + 2x6 57E6 + Twin 30mm Guns
    for (const wx of [-1.54, -0.64, 0.54, 1.46]) {
      for (const wz of [-0.96, 0.96]) {
        addWheel(chassis, wx, 0.38, wz, 0.38, 0.28, tireMat, hullOlive, darkMetal, shadowMat);
      }
    }
    addBox(chassis, 3.94, 0.26, 1.66, darkMetal, -0.05, 0.54, 0);
    addBox(chassis, 1.08, 1.06, 1.68, hullOlive, 1.36, 1.14, 0);
    addBox(chassis, 0.08, 0.4, 0.66, glassMat, 1.89, 1.3, -0.39);
    addBox(chassis, 0.08, 0.4, 0.66, glassMat, 1.89, 1.3, 0.39);
    addBox(chassis, 0.06, 0.24, 1.32, meshGrilleMat, 1.9, 0.9, 0);
    addBox(chassis, 0.16, 0.18, 1.76, darkMetal, 1.95, 0.62, 0);
    addBox(chassis, 0.06, 0.13, 0.22, lightGlow, 1.91, 0.78, -0.62);
    addBox(chassis, 0.06, 0.13, 0.22, lightGlow, 1.91, 0.78, 0.62);
    addCabDetails(chassis, {
      cabFrontX: 1.89,
      cabRoofY: 1.67,
      cabCenterX: 1.36,
      cabWidth: 1.68,
      glassY: 1.3,
      hatchMat: hullOlive,
      darkMetal,
      steelMat: gunSteel,
      includeWhip: true,
    });
    // Equipment cabin + roof louvers + spare tire behind cab + signature wire-mesh stowage cages
    addBox(chassis, 0.98, 0.98, 1.62, hullOlive, 0.24, 1.12, 0);
    addBox(chassis, 0.64, 0.06, 1.24, meshGrilleMat, 0.24, 1.63, 0);
    addBox(chassis, 1.88, 0.72, 1.46, hullOlive, -1.06, 0.98, 0);
    for (const sz of [-0.82, 0.82]) {
      addBox(chassis, 1.64, 0.52, 0.06, meshGrilleMat, -1.05, 1.0, sz);
      addBox(chassis, 1.68, 0.05, 0.1, gunSteel, -1.05, 1.27, sz);
      addBox(chassis, 1.68, 0.05, 0.1, gunSteel, -1.05, 0.73, sz);
      for (const bx of [-1.82, -1.28, -0.74, -0.22]) {
        addBox(chassis, 0.04, 0.54, 0.09, gunSteel, bx, 1.0, sz);
      }
    }
    // 4 splayed stabilizer legs w/ circular pads & contact shadows
    addOutriggerLeg(chassis, -1.42, -0.82, -1.68, -1.32, 0.44, darkMetal, gunSteel, shadowMat, 0.2);
    addOutriggerLeg(chassis, -1.42, 0.82, -1.68, 1.32, 0.44, darkMetal, gunSteel, shadowMat, 0.2);
    addOutriggerLeg(chassis, 0.35, -0.82, 0.42, -1.32, 0.44, darkMetal, gunSteel, shadowMat, 0.2);
    addOutriggerLeg(chassis, 0.35, 0.82, 0.42, 1.32, 0.44, darkMetal, gunSteel, shadowMat, 0.2);

    // Turret: Combat module + twin 30mm 2A38M autocannons + 2x6 57E6 tubes + front tracking radar + rear search radar
    addBox(turret, 1.48, 0.62, 1.2, hullOlive, -0.04, 0.33, 0);
    addBox(turret, 0.75, 0.07, 0.82, darkMetal, -0.1, 0.67, 0);
    for (const gz of [-0.66, 0.66]) {
      const pod = new THREE.Group();
      pod.position.set(0.2, 0.34, gz);
      pod.rotation.z = isMenuShowcase ? 0.32 : 0.35;
      addBox(pod, 0.48, 0.22, 0.2, darkMetal, 0.18, 0, 0);
      const bbl = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.048, 1.46, 10), gunSteel);
      bbl.rotation.z = -Math.PI / 2;
      bbl.position.set(0.9, 0, 0);
      pod.add(bbl);
      turret.add(pod);
    }

    let tubeIdx = 0;
    for (const sz of [-0.94, 0.94]) {
      const rack = new THREE.Group();
      rack.position.set(0.02, 0.42, sz);
      rack.rotation.z = isMenuShowcase ? 0.36 : 0.42;
      for (let row = 0; row < 2; row++) {
        for (let col = 0; col < 3; col++) {
          const loaded = tubeIdx < ammo;
          tubeIdx++;
          const tx = 0.12;
          const ty = row * 0.21 - 0.09;
          const tz = (col - 1) * 0.17 * (sz > 0 ? 1 : -1);
          const tube = new THREE.Mesh(
            new THREE.CylinderGeometry(0.082, 0.082, 1.54, 12),
            loaded ? mats.tubeOliveMat : darkMetal,
          );
          tube.rotation.z = -Math.PI / 2;
          tube.position.set(tx, ty, tz);
          rack.add(tube);
          if (loaded) {
            const cap = new THREE.Mesh(
              new THREE.CylinderGeometry(0.084, 0.084, 0.06, 10),
              mats.ringSteelMat,
            );
            cap.rotation.z = -Math.PI / 2;
            cap.position.set(tx + 0.78, ty, tz);
            rack.add(cap);
          }
        }
      }
      turret.add(rack);
    }

    const trackDish = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.24, 0.16, 14),
      mats.radarLightMetal,
    );
    trackDish.rotation.z = Math.PI / 2;
    trackDish.position.set(0.75, 0.46, 0);
    turret.add(trackDish);

    const mast = new THREE.Group();
    mast.position.set(-0.56, 0.98, 0);
    mast.rotation.z = -0.26;
    addBox(mast, 0.2, 0.65, 0.48, hullOlive, 0, -0.05, 0);
    addBox(mast, 0.12, 0.74, 1.08, mats.searchBarMat, 0.08, 0.32, 0);
    turret.add(mast);

    return {
      chassis,
      turret,
      turretAnchor: new THREE.Vector3(-0.98, 1.32, 0),
      turretRotates: true,
    };
  }

  if (id === 'tor-m2') {
    // 6x6 Wheeled MZKT-6922 Armored Chassis w/ 3-pane sloped windshield, wipers, louvers & VLS Turret
    for (const wx of [-1.42, -0.58, 1.08]) {
      for (const wz of [-0.96, 0.96]) {
        addWheel(chassis, wx, 0.42, wz, 0.42, 0.3, tireMat, hullOlive, darkMetal, shadowMat);
      }
    }
    addBox(chassis, 3.7, 0.56, 1.72, hullOlive, -0.06, 0.74, 0);
    const nose = addBox(chassis, 0.98, 0.64, 1.66, hullOlive, 1.56, 0.76, 0);
    nose.rotation.z = -0.28;
    for (const wz of [-0.46, 0, 0.46]) {
      const pane = addBox(chassis, 0.08, 0.34, 0.38, glassMat, 1.48, 1.08, wz);
      pane.rotation.z = -0.45;
    }
    addCabDetails(chassis, {
      cabFrontX: 1.48,
      cabRoofY: 1.3,
      cabCenterX: 1.08,
      cabWidth: 1.66,
      glassY: 1.08,
      hatchMat: hullOlive,
      darkMetal,
      steelMat: gunSteel,
      includeWhip: true,
    });
    // Front tow cable bar + headlights + rear side engine louver grilles
    addBox(chassis, 0.12, 0.14, 1.42, darkMetal, 2.04, 0.52, 0);
    addBox(chassis, 0.06, 0.14, 0.22, lightGlow, 2.02, 0.66, -0.62);
    addBox(chassis, 0.06, 0.14, 0.22, lightGlow, 2.02, 0.66, 0.62);
    addBox(chassis, 0.96, 0.3, 0.06, meshGrilleMat, -1.18, 0.88, -0.87);
    addBox(chassis, 0.96, 0.3, 0.06, meshGrilleMat, -1.18, 0.88, 0.87);
    addBox(chassis, 0.72, 0.06, 1.24, meshGrilleMat, -1.42, 1.04, 0);

    // Tall boxy rotating Tor-M2 VLS combat turret w/ 8-cell launch hatch grid
    addBox(turret, 2.0, 0.88, 1.54, hullOlive, 0, 0.44, 0);
    addBox(turret, 1.08, 0.08, 1.02, darkMetal, 0.14, 0.9, 0);
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 4; c++) {
        addBox(turret, 0.22, 0.04, 0.22, gunSteel, -0.22 + c * 0.24, 0.95, -0.18 + r * 0.36);
      }
    }
    const fDish = addBox(turret, 0.22, 0.56, 0.8, mats.radarLightMetal, 1.05, 0.52, 0);
    fDish.rotation.z = -0.22;
    const tvPod = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.36, 12), gunSteel);
    tvPod.rotation.z = Math.PI / 2;
    tvPod.position.set(1.03, 0.66, -0.58);
    turret.add(tvPod);

    const radarGroup = new THREE.Group();
    radarGroup.position.set(-0.62, 1.18, 0);
    radarGroup.rotation.z = -0.25;
    addBox(radarGroup, 0.16, 0.56, 0.22, darkMetal, 0, -0.22, 0);
    addBox(radarGroup, 0.14, 0.68, 1.26, hullOlive, 0.04, 0.22, 0);
    addBox(radarGroup, 0.06, 0.56, 1.12, mats.searchBarMat, 0.1, 0.22, 0);
    addBox(radarGroup, 0.24, 0.14, 1.16, gunSteel, -0.06, 0.6, 0);
    turret.add(radarGroup);

    return {
      chassis,
      turret,
      turretAnchor: new THREE.Vector3(-0.22, 1.02, 0),
      turretRotates: true,
    };
  }

  if (id === 'buk-m3') {
    // Tracked GM-569A TELAR w/ detailed tracks, rolled glacis camo net, hatches & 6 ribbed canisters
    for (const tz of [-1.06, 1.06]) {
      addTrackedRun(chassis, 3.88, tz, 0.25, 7, hullOlive, tireMat, darkMetal, hullOlive);
    }
    addBox(chassis, 3.65, 0.56, 1.72, hullOlive, -0.05, 0.68, 0);
    addBox(chassis, 0.92, 0.08, 1.32, meshGrilleMat, -1.16, 0.97, 0);
    addBox(chassis, 0.06, 0.14, 0.22, lightGlow, 1.78, 0.7, -0.58);
    addBox(chassis, 0.06, 0.14, 0.22, lightGlow, 1.78, 0.7, 0.58);

    // Rolled brownish-olive camouflage net bundle draped across front glacis
    for (let k = 0; k < 3; k++) {
      const roll = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.2, 1.5, 14),
        mats.camoNetMat,
      );
      roll.rotation.x = Math.PI / 2;
      roll.position.set(1.52 - k * 0.22, 0.94 + k * 0.08, 0);
      roll.castShadow = true;
      chassis.add(roll);
    }

    // Turret: armored stowage pannier boxes + hatches + elevation cradle + 6 9M317M tubes + dome
    addBox(turret, 1.68, 0.36, 1.66, hullOlive, -0.04, 0.22, 0);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 12), mats.patriotNoseMat);
    dome.scale.set(1.25, 0.72, 0.92);
    dome.position.set(0.92, 0.4, 0);
    turret.add(dome);

    const cradle = new THREE.Group();
    cradle.rotation.z = isMenuShowcase ? 0.46 : 0.56;
    addBox(cradle, 2.38, 0.12, 1.46, hullOlive, 0.16, 0.34, 0);
    addBox(cradle, 0.14, 0.18, 1.52, darkMetal, 1.18, 0.42, 0);
    for (let i = 0; i < 6; i++) {
      const cz = -0.64 + i * 0.255;
      const loaded = i < ammo;
      const tube = new THREE.Mesh(
        new THREE.CylinderGeometry(0.108, 0.108, 2.34, 14),
        loaded ? mats.tubeOliveMat : darkMetal,
      );
      tube.rotation.z = -Math.PI / 2;
      tube.position.set(0.18, 0.54, cz);
      tube.castShadow = true;
      cradle.add(tube);
      if (loaded) {
        const cap = new THREE.Mesh(
          new THREE.CylinderGeometry(0.105, 0.105, 0.08, 12),
          mats.patriotNoseMat,
        );
        cap.rotation.z = -Math.PI / 2;
        cap.position.set(1.36, 0.54, cz);
        cradle.add(cap);
      }
    }
    turret.add(cradle);

    return {
      chassis,
      turret,
      turretAnchor: new THREE.Vector3(-0.18, 0.95, 0),
      turretRotates: true,
    };
  }

  if (id === 's400') {
    // Heavy 8x8 BAZ-64022 / MZKT-7930 TEL + Splayed Rear Jacks + 4 Ribbed 5P85SM2 Canisters w/ Tan Caps
    for (const wx of [-1.58, -0.64, 0.58, 1.52]) {
      for (const wz of [-1.02, 1.02]) {
        addWheel(chassis, wx, 0.44, wz, 0.44, 0.32, tireMat, hullOlive, darkMetal, shadowMat);
      }
    }
    addBox(chassis, 4.18, 0.32, 1.78, darkMetal, -0.05, 0.62, 0);
    addBox(chassis, 1.18, 1.02, 1.78, hullOlive, 1.4, 1.18, 0);
    addBox(chassis, 0.1, 0.42, 0.68, glassMat, 1.98, 1.32, -0.45);
    addBox(chassis, 0.1, 0.42, 0.68, glassMat, 1.98, 1.32, 0.45);
    addBox(chassis, 0.12, 0.38, 1.56, meshGrilleMat, 2.02, 0.88, 0);
    addBox(chassis, 0.22, 0.18, 1.88, darkMetal, 2.08, 0.64, 0);
    addBox(chassis, 0.06, 0.14, 0.24, lightGlow, 2.06, 0.78, -0.66);
    addBox(chassis, 0.06, 0.14, 0.24, lightGlow, 2.06, 0.78, 0.66);
    addCabDetails(chassis, {
      cabFrontX: 1.98,
      cabRoofY: 1.69,
      cabCenterX: 1.4,
      cabWidth: 1.78,
      glassY: 1.32,
      hatchMat: hullOlive,
      darkMetal,
      steelMat: gunSteel,
      includeWhip: true,
    });
    // Equipment bays + roof exhaust/cooling grilles + red/white tactical hazard placard
    addBox(chassis, 1.08, 0.88, 1.66, hullOlive, 0.25, 1.1, 0);
    addBox(chassis, 0.72, 0.06, 1.3, meshGrilleMat, 0.25, 1.56, 0);
    addBox(chassis, 0.26, 0.26, 0.05, mats.warningStripeMat, 0.68, 1.32, 0.85);
    addBox(chassis, 0.26, 0.26, 0.05, mats.warningStripeMat, 0.68, 1.32, -0.85);
    // Twin rear splayed hydraulic stabilizer jacks w/ footpads & shadows
    addOutriggerLeg(chassis, -1.68, -0.84, -1.98, -1.42, 0.56, darkMetal, gunSteel, shadowMat, 0.25);
    addOutriggerLeg(chassis, -1.68, 0.84, -1.98, 1.42, 0.56, darkMetal, gunSteel, shadowMat, 0.25);

    const elevGroup = new THREE.Group();
    elevGroup.rotation.z = isMenuShowcase ? 0.36 : 0.44;
    addBox(elevGroup, 0.34, 2.28, 1.28, hullOlive, -0.14, 1.15, 0);
    for (let i = 0; i < 4; i++) {
      const cz = -0.68 + i * 0.45;
      const loaded = i < ammo;
      const tube = new THREE.Mesh(
        new THREE.CylinderGeometry(0.188, 0.188, 2.58, 16),
        loaded ? mats.s400TubeMat : darkMetal,
      );
      tube.position.set(0.06, 1.26, cz);
      tube.castShadow = true;
      elevGroup.add(tube);
      for (const ry of [0.32, 0.94, 1.56, 2.18]) {
        const band = new THREE.Mesh(
          new THREE.CylinderGeometry(0.206, 0.206, 0.09, 16),
          mats.ringSteelMat,
        );
        band.position.set(0.06, ry, cz);
        elevGroup.add(band);
      }
      if (loaded) {
        const cap = new THREE.Mesh(
          new THREE.SphereGeometry(0.186, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5),
          mats.s400CapMat,
        );
        cap.position.set(0.06, 2.54, cz);
        elevGroup.add(cap);
      }
    }
    turret.add(elevGroup);

    return {
      chassis,
      turret,
      turretAnchor: new THREE.Vector3(-1.38, 0.78, 0),
      turretRotates: false,
    };
  }

  if (id === 'ru-radar') {
    // 8x8 BAZ-6909 Nebo-M Radar Truck w/ Behind-Cab Spare Tire, Splayed Outriggers & Open-Lattice VHF Cross-Grid Mast
    for (const wx of [-1.48, -0.54, 0.54, 1.44]) {
      for (const wz of [-0.96, 0.96]) {
        addWheel(chassis, wx, 0.4, wz, 0.4, 0.3, tireMat, hullOlive, darkMetal, shadowMat);
      }
    }
    addOutriggerLeg(chassis, -1.62, -0.82, -1.86, -1.46, 0.44, darkMetal, gunSteel, shadowMat, 0.24);
    addOutriggerLeg(chassis, -1.62, 0.82, -1.86, 1.46, 0.44, darkMetal, gunSteel, shadowMat, 0.24);
    addOutriggerLeg(chassis, 0.55, -0.82, 0.64, -1.46, 0.44, darkMetal, gunSteel, shadowMat, 0.24);
    addOutriggerLeg(chassis, 0.55, 0.82, 0.64, 1.46, 0.44, darkMetal, gunSteel, shadowMat, 0.24);

    addBox(chassis, 3.94, 0.28, 1.68, darkMetal, -0.05, 0.56, 0);
    addBox(chassis, 0.98, 1.0, 1.66, hullOlive, 1.38, 1.12, 0);
    addBox(chassis, 0.08, 0.4, 0.64, glassMat, 1.88, 1.24, -0.38);
    addBox(chassis, 0.08, 0.4, 0.64, glassMat, 1.88, 1.24, 0.38);
    addBox(chassis, 0.06, 0.13, 0.22, lightGlow, 1.9, 0.8, -0.62);
    addBox(chassis, 0.06, 0.13, 0.22, lightGlow, 1.9, 0.8, 0.62);
    addCabDetails(chassis, {
      cabFrontX: 1.88,
      cabRoofY: 1.62,
      cabCenterX: 1.38,
      cabWidth: 1.66,
      glassY: 1.24,
      hatchMat: hullOlive,
      darkMetal,
      steelMat: gunSteel,
    });

    const spare = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.28, 16), tireMat);
    spare.rotation.x = Math.PI / 2;
    spare.position.set(0.56, 1.08, 0.64);
    spare.castShadow = true;
    chassis.add(spare);

    addBox(chassis, 2.26, 0.48, 1.62, hullOlive, -0.78, 0.86, 0);
    const flareL = addBox(chassis, 1.98, 0.38, 0.08, hullOlive, -0.78, 0.96, 0.98);
    flareL.rotation.x = 0.52;
    const flareR = addBox(chassis, 1.98, 0.38, 0.08, hullOlive, -0.78, 0.96, -0.98);
    flareR.rotation.x = -0.52;

    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 0.64, 14), darkMetal);
    ped.position.set(0, 0.32, 0);
    turret.add(ped);

    const latticeGroup = new THREE.Group();
    latticeGroup.position.set(0, 1.18, 0);
    latticeGroup.rotation.z = -0.22;
    addBox(latticeGroup, 0.14, 0.16, 2.58, hullOlive, -0.05, 0, 0);
    addBox(latticeGroup, 0.12, 1.2, 0.12, hullOlive, -0.05, 0, 0);
    for (const yRow of [-0.46, -0.23, 0, 0.23, 0.46]) {
      addBox(latticeGroup, 0.04, 0.04, 2.54, hullOlive, 0.02, yRow, 0);
    }
    for (let i = 0; i < 11; i++) {
      const gz = -1.2 + i * 0.24;
      addBox(latticeGroup, 0.04, 1.16, 0.035, mats.radarLightMetal, 0.06, 0, gz);
      addBox(latticeGroup, 0.22, 0.035, 0.035, gunSteel, 0.12, 0.28, gz);
      addBox(latticeGroup, 0.22, 0.035, 0.035, gunSteel, 0.12, -0.28, gz);
    }
    turret.add(latticeGroup);

    return {
      chassis,
      turret,
      turretAnchor: new THREE.Vector3(-0.62, 1.08, 0),
      turretRotates: true,
    };
  }

  if (id === 'strela-10') {
    // Tracked MT-LB Armored Amphibious Chassis + Rotating Turret w/ 4 Boxed 9M37M Pods
    for (const tz of [-0.98, 0.98]) {
      addTrackedRun(chassis, 3.5, tz, 0.21, 6, natoMat, tireMat, darkMetal, hullOlive);
    }
    addBox(chassis, 3.26, 0.52, 1.56, natoMat, -0.05, 0.62, 0);
    const nose = addBox(chassis, 0.88, 0.34, 1.52, natoMat, 1.48, 0.54, 0);
    nose.rotation.z = -0.32;
    for (const vz of [-0.42, 0.42]) {
      addBox(chassis, 0.14, 0.18, 0.34, glassMat, 1.48, 0.84, vz);
    }
    addBox(chassis, 0.06, 0.11, 0.18, lightGlow, 1.84, 0.6, -0.52);
    addBox(chassis, 0.06, 0.11, 0.18, lightGlow, 1.84, 0.6, 0.52);
    addBox(chassis, 0.88, 0.08, 1.24, meshGrilleMat, -1.02, 0.9, 0);

    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 0.36, 14), natoMat);
    ped.position.set(0, 0.18, 0);
    turret.add(ped);
    addBox(turret, 0.72, 0.46, 0.56, natoMat, 0.06, 0.52, 0);
    addBox(turret, 0.08, 0.26, 0.38, glassMat, 0.43, 0.56, 0);

    const podGroup = new THREE.Group();
    podGroup.position.set(0, 0.58, 0);
    podGroup.rotation.z = isMenuShowcase ? 0.34 : 0.42;
    addBox(podGroup, 0.24, 0.16, 1.46, darkMetal, 0, 0, 0);
    const podCoords: Array<[number, number]> = [
      [-0.58, 0.12],
      [-0.58, -0.18],
      [0.58, 0.12],
      [0.58, -0.18],
    ];
    for (let i = 0; i < 4; i++) {
      const [pz, py] = podCoords[i];
      const loaded = i < ammo;
      addBox(podGroup, 1.58, 0.24, 0.24, loaded ? mats.tubeOliveMat : darkMetal, 0.12, py, pz);
      addBox(
        podGroup,
        0.06,
        0.18,
        0.18,
        loaded ? mats.patriotNoseMat : mats.openHoleMat,
        0.92,
        py,
        pz,
      );
    }
    turret.add(podGroup);

    return {
      chassis,
      turret,
      turretAnchor: new THREE.Vector3(-0.22, 0.88, 0),
      turretRotates: true,
    };
  }

  if (id === 'skynex') {
    // Rheinmetall HX 8x8 Truck + Splayed Outriggers + X-TAR3D Rear Radar + Oerlikon Mk3 35mm Turret
    for (const wx of [-1.52, -0.62, 0.46, 1.38]) {
      for (const wz of [-0.95, 0.95]) {
        addWheel(chassis, wx, 0.39, wz, 0.39, 0.29, tireMat, hullOlive, darkMetal, shadowMat);
      }
    }
    addOutriggerLeg(chassis, -1.35, -0.8, -1.68, -1.38, 0.44, darkMetal, gunSteel, shadowMat, 0.21);
    addOutriggerLeg(chassis, -1.35, 0.8, -1.68, 1.38, 0.44, darkMetal, gunSteel, shadowMat, 0.21);
    addOutriggerLeg(chassis, 0.38, -0.8, 0.44, -1.38, 0.44, darkMetal, gunSteel, shadowMat, 0.21);
    addOutriggerLeg(chassis, 0.38, 0.8, 0.44, 1.38, 0.44, darkMetal, gunSteel, shadowMat, 0.21);

    addBox(chassis, 3.88, 0.28, 1.66, darkMetal, -0.05, 0.56, 0);
    addBox(chassis, 1.06, 1.06, 1.72, natoMat, 1.32, 1.16, 0);
    addBox(chassis, 0.08, 0.42, 0.68, glassMat, 1.85, 1.32, -0.4);
    addBox(chassis, 0.08, 0.42, 0.68, glassMat, 1.85, 1.32, 0.4);
    addBox(chassis, 0.06, 0.13, 0.22, lightGlow, 1.86, 0.82, -0.6);
    addBox(chassis, 0.06, 0.13, 0.22, lightGlow, 1.86, 0.82, 0.6);
    addCabDetails(chassis, {
      cabFrontX: 1.85,
      cabRoofY: 1.69,
      cabCenterX: 1.32,
      cabWidth: 1.72,
      glassY: 1.32,
      hatchMat: hullOlive,
      darkMetal,
      steelMat: gunSteel,
      includeWhip: true,
    });
    addBox(chassis, 2.38, 0.32, 1.68, natoMat, -0.68, 0.84, 0);
    addBox(chassis, 0.32, 0.66, 0.34, darkMetal, -1.62, 1.24, 0);
    addBox(chassis, 0.16, 0.36, 0.94, mats.searchBarMat, -1.62, 1.68, 0);

    addBox(turret, 1.56, 0.56, 1.36, natoMat, -0.05, 0.32, 0);
    addBox(turret, 0.92, 0.34, 1.12, mats.radarLightMetal, 0.12, 0.66, 0);
    addBox(turret, 0.44, 0.32, 0.32, darkMetal, 0.44, 0.56, 0.66);
    addBox(turret, 0.12, 0.22, 0.22, mats.radarArrayMat, 0.66, 0.56, 0.66);
    const gunCradle = new THREE.Group();
    gunCradle.position.set(0.55, 0.44, 0);
    gunCradle.rotation.z = isMenuShowcase ? 0.28 : 0.34;
    addBox(gunCradle, 0.54, 0.28, 0.34, hullOlive, 0.1, 0, 0);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.078, 1.86, 12), gunSteel);
    barrel.rotation.z = -Math.PI / 2;
    barrel.position.set(1.12, 0, 0);
    barrel.castShadow = true;
    gunCradle.add(barrel);
    addBox(gunCradle, 0.3, 0.17, 0.17, darkMetal, 1.98, 0, 0);
    turret.add(gunCradle);

    return {
      chassis,
      turret,
      turretAnchor: new THREE.Vector3(-0.38, 1.0, 0),
      turretRotates: true,
    };
  }

  if (id === 'nasams') {
    // 6x6 Tactical Truck + Splayed Outriggers + Generator + Rotating 6-cell AIM-120 Canister Rack
    for (const wx of [-1.32, -0.1, 1.24]) {
      for (const wz of [-0.94, 0.94]) {
        addWheel(chassis, wx, 0.38, wz, 0.38, 0.28, tireMat, hullOlive, darkMetal, shadowMat);
      }
    }
    addOutriggerLeg(chassis, -1.45, -0.78, -1.78, -1.38, 0.42, darkMetal, gunSteel, shadowMat, 0.22);
    addOutriggerLeg(chassis, -1.45, 0.78, -1.78, 1.38, 0.42, darkMetal, gunSteel, shadowMat, 0.22);
    addOutriggerLeg(chassis, 0.32, -0.78, 0.42, -1.36, 0.42, darkMetal, gunSteel, shadowMat, 0.22);
    addOutriggerLeg(chassis, 0.32, 0.78, 0.42, 1.36, 0.42, darkMetal, gunSteel, shadowMat, 0.22);

    addBox(chassis, 3.74, 0.28, 1.62, darkMetal, -0.05, 0.54, 0);
    addBox(chassis, 0.98, 0.98, 1.62, natoMat, 1.28, 1.1, 0);
    addBox(chassis, 0.08, 0.4, 1.44, glassMat, 1.78, 1.24, 0);
    addBox(chassis, 0.06, 0.12, 0.22, lightGlow, 1.8, 0.8, -0.58);
    addBox(chassis, 0.06, 0.12, 0.22, lightGlow, 1.8, 0.8, 0.58);
    addCabDetails(chassis, {
      cabFrontX: 1.78,
      cabRoofY: 1.59,
      cabCenterX: 1.28,
      cabWidth: 1.62,
      glassY: 1.24,
      hatchMat: hullOlive,
      darkMetal,
      steelMat: gunSteel,
      includeWhip: true,
    });
    // Generator behind cab
    addBox(chassis, 0.54, 0.74, 1.44, hullOlive, 0.42, 0.96, 0);
    addBox(chassis, 0.4, 0.06, 1.05, meshGrilleMat, 0.42, 1.35, 0);
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.62, 0.2, 16), darkMetal);
    ring.position.set(-0.62, 0.76, 0);
    chassis.add(ring);

    const cradle = new THREE.Group();
    cradle.rotation.z = isMenuShowcase ? 0.52 : 0.56;
    addBox(cradle, 1.2, 0.2, 1.38, darkMetal, 0, 0.12, 0);
    let idx = 0;
    for (let row = 0; row < 2; row++) {
      for (let col = 0; col < 3; col++) {
        const loaded = idx < ammo;
        idx++;
        const cy = 0.38 + row * 0.34;
        const cz = (col - 1) * 0.42;
        addBox(cradle, 2.28, 0.3, 0.34, loaded ? mats.patriotCanMat : darkMetal, 0.2, cy, cz);
        addBox(cradle, 0.1, 0.32, 0.36, mats.patriotBandMat, 0.82, cy, cz);
        addBox(cradle, 0.1, 0.32, 0.36, mats.patriotBandMat, -0.45, cy, cz);
        addBox(
          cradle,
          0.07,
          0.24,
          0.26,
          loaded ? mats.patriotNoseMat : mats.openHoleMat,
          1.35,
          cy,
          cz,
        );
      }
    }
    turret.add(cradle);

    return {
      chassis,
      turret,
      turretAnchor: new THREE.Vector3(-0.62, 0.88, 0),
      turretRotates: true,
    };
  }

  if (id === 'buk-m1') {
    // Tracked GM-569 Chassis + Rotating 9A310M1 TELAR w/ White Fire Dome Radar + 4 Exposed 9M38M1 Missiles
    for (const tz of [-1.06, 1.06]) {
      addTrackedRun(chassis, 3.86, tz, 0.25, 7, pixelMat, tireMat, darkMetal, hullOlive);
    }
    addBox(chassis, 3.6, 0.54, 1.7, pixelMat, -0.05, 0.68, 0);
    addBox(chassis, 0.92, 0.08, 1.3, meshGrilleMat, -1.16, 0.96, 0);
    addBox(chassis, 0.06, 0.14, 0.22, lightGlow, 1.76, 0.7, -0.58);
    addBox(chassis, 0.06, 0.14, 0.22, lightGlow, 1.76, 0.7, 0.58);

    addBox(turret, 1.64, 0.38, 1.56, pixelMat, -0.05, 0.22, 0);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.36, 16, 12), mats.patriotNoseMat);
    dome.scale.set(1.2, 0.78, 0.95);
    dome.position.set(0.92, 0.42, 0);
    turret.add(dome);

    const cradle = new THREE.Group();
    cradle.rotation.z = isMenuShowcase ? 0.44 : 0.54;
    addBox(cradle, 1.78, 0.14, 1.48, hullOlive, 0.1, 0.32, 0);
    for (let i = 0; i < 4; i++) {
      const cz = -0.62 + i * 0.41;
      addBox(cradle, 1.88, 0.08, 0.12, darkMetal, 0.15, 0.42, cz);
      if (i < ammo) {
        const missile = new THREE.Mesh(
          new THREE.CylinderGeometry(0.105, 0.105, 2.15, 12),
          mats.patriotNoseMat,
        );
        missile.rotation.z = -Math.PI / 2;
        missile.position.set(0.2, 0.56, cz);
        missile.castShadow = true;
        cradle.add(missile);
        const cone = new THREE.Mesh(new THREE.ConeGeometry(0.105, 0.42, 12), mats.patriotNoseMat);
        cone.rotation.z = -Math.PI / 2;
        cone.position.set(1.48, 0.56, cz);
        cradle.add(cone);
        addBox(cradle, 0.52, 0.03, 0.34, mats.radarLightMetal, 0.08, 0.56, cz);
        addBox(cradle, 0.22, 0.34, 0.03, mats.darkMetal, -0.75, 0.56, cz);
      }
    }
    turret.add(cradle);

    return {
      chassis,
      turret,
      turretAnchor: new THREE.Vector3(-0.18, 0.94, 0),
      turretRotates: true,
    };
  }

  if (id === 'osa') {
    // 6x6 Amphibious BAZ-5937 Boat-Hull Chassis + Central Radar Mast + 2x3 Boxed 9M33M3 Missiles
    for (const wx of [-1.28, 0.02, 1.28]) {
      for (const wz of [-0.94, 0.94]) {
        addWheel(chassis, wx, 0.38, wz, 0.38, 0.28, tireMat, hullOlive, darkMetal, shadowMat);
      }
    }
    addBox(chassis, 3.66, 0.72, 1.66, hullOlive, -0.04, 0.78, 0);
    const bow = addBox(chassis, 0.84, 0.54, 1.6, hullOlive, 1.54, 0.72, 0);
    bow.rotation.z = -0.34;
    for (const vz of [-0.4, 0.4]) {
      addBox(chassis, 0.08, 0.26, 0.42, glassMat, 1.56, 1.04, vz);
    }
    addBox(chassis, 0.06, 0.12, 0.2, lightGlow, 1.94, 0.66, -0.58);
    addBox(chassis, 0.06, 0.12, 0.2, lightGlow, 1.94, 0.66, 0.58);
    addBox(chassis, 0.82, 0.07, 1.24, meshGrilleMat, -1.2, 1.15, 0);

    addBox(turret, 1.32, 0.44, 1.05, hullOlive, 0, 0.24, 0);
    const trackDish = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.24, 0.14, 14),
      mats.radarLightMetal,
    );
    trackDish.rotation.z = Math.PI / 2;
    trackDish.position.set(0.72, 0.48, 0);
    turret.add(trackDish);
    addBox(turret, 0.16, 0.58, 0.22, darkMetal, -0.18, 0.74, 0);
    addBox(turret, 0.14, 0.52, 1.2, mats.searchBarMat, -0.18, 1.12, 0);

    const podGroup = new THREE.Group();
    podGroup.position.set(0.05, 0.46, 0);
    podGroup.rotation.z = isMenuShowcase ? 0.34 : 0.4;
    let idx = 0;
    for (const side of [-1, 1]) {
      for (let col = 0; col < 3; col++) {
        const loaded = idx < ammo;
        idx++;
        const cz = side * (0.66 + col * 0.24);
        addBox(podGroup, 1.88, 0.24, 0.2, loaded ? mats.tubeOliveMat : darkMetal, 0.1, 0, cz);
        addBox(
          podGroup,
          0.06,
          0.18,
          0.16,
          loaded ? mats.s400CapMat : mats.openHoleMat,
          1.06,
          0,
          cz,
        );
      }
    }
    turret.add(podGroup);

    return {
      chassis,
      turret,
      turretAnchor: new THREE.Vector3(-0.18, 1.14, 0),
      turretRotates: true,
    };
  }

  if (id === 'tunguska') {
    // Tracked GM-352 Chassis + 2K22M1 Tunguska Turret (Twin Dual 30mm 2A38 + 2x4 9M311 SAM Tubes + Rear Radar)
    for (const tz of [-1.05, 1.05]) {
      addTrackedRun(chassis, 3.78, tz, 0.25, 6, hullOlive, tireMat, darkMetal, hullOlive);
    }
    addBox(chassis, 3.52, 0.54, 1.66, hullOlive, -0.05, 0.68, 0);
    addBox(chassis, 0.88, 0.08, 1.24, meshGrilleMat, -1.16, 0.96, 0);
    addBox(chassis, 0.06, 0.12, 0.2, lightGlow, 1.72, 0.7, -0.58);
    addBox(chassis, 0.06, 0.12, 0.2, lightGlow, 1.72, 0.7, 0.58);

    addBox(turret, 1.54, 0.58, 1.32, hullOlive, -0.06, 0.32, 0);
    const trackDish = new THREE.Mesh(new THREE.SphereGeometry(0.25, 14, 10), mats.radarLightMetal);
    trackDish.scale.set(0.55, 1, 1);
    trackDish.position.set(0.84, 0.48, 0);
    turret.add(trackDish);
    addBox(turret, 0.14, 0.46, 0.18, darkMetal, -0.68, 0.74, 0);
    addBox(turret, 0.16, 0.36, 1.18, mats.searchBarMat, -0.68, 1.04, 0);

    for (const gz of [-0.74, 0.74]) {
      const gun = new THREE.Group();
      gun.position.set(0.18, 0.36, gz);
      gun.rotation.z = isMenuShowcase ? 0.32 : 0.36;
      addBox(gun, 0.54, 0.24, 0.22, hullOlive, 0, 0, 0);
      for (const bz of [-0.055, 0.055]) {
        const bbl = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 1.48, 8), gunSteel);
        bbl.rotation.z = -Math.PI / 2;
        bbl.position.set(0.92, 0, bz);
        gun.add(bbl);
      }
      turret.add(gun);
    }

    let idx = 0;
    for (const sz of [-1.06, 1.06]) {
      const rack = new THREE.Group();
      rack.position.set(0.02, 0.38, sz);
      rack.rotation.z = isMenuShowcase ? 0.34 : 0.4;
      for (let row = 0; row < 2; row++) {
        for (let col = 0; col < 2; col++) {
          const loaded = idx < ammo;
          idx++;
          const ty = row * 0.22 - 0.1;
          const tz = (col - 0.5) * 0.2 * (sz > 0 ? 1 : -1);
          const tube = new THREE.Mesh(
            new THREE.CylinderGeometry(0.088, 0.088, 1.62, 10),
            loaded ? mats.tubeOliveMat : darkMetal,
          );
          tube.rotation.z = -Math.PI / 2;
          tube.position.set(0.12, ty, tz);
          rack.add(tube);
          if (loaded) {
            const cap = new THREE.Mesh(
              new THREE.CylinderGeometry(0.09, 0.09, 0.06, 10),
              mats.ringSteelMat,
            );
            cap.rotation.z = -Math.PI / 2;
            cap.position.set(0.94, ty, tz);
            rack.add(cap);
          }
        }
      }
      turret.add(rack);
    }

    return {
      chassis,
      turret,
      turretAnchor: new THREE.Vector3(-0.08, 0.95, 0),
      turretRotates: true,
    };
  }

  if (id === 's300vm') {
    // Wide Tracked GM-830 Heavy Chassis (S-300V4) + Splayed Spades + Guidance Radar Mast + 4 Canisters
    for (const tz of [-1.14, 1.14]) {
      addTrackedRun(chassis, 4.12, tz, 0.27, 7, hullOlive, tireMat, darkMetal, hullOlive);
    }
    addBox(chassis, 3.86, 0.7, 1.82, hullOlive, -0.05, 0.78, 0);
    addBox(chassis, 1.06, 0.58, 1.72, hullOlive, 1.38, 1.18, 0);
    for (const wz of [-0.42, 0.42]) {
      addBox(chassis, 0.08, 0.3, 0.54, glassMat, 1.9, 1.24, wz);
    }
    addCabDetails(chassis, {
      cabFrontX: 1.9,
      cabRoofY: 1.47,
      cabCenterX: 1.38,
      cabWidth: 1.72,
      glassY: 1.24,
      hatchMat: hullOlive,
      darkMetal,
      steelMat: gunSteel,
      includeWhip: true,
    });
    addBox(chassis, 0.06, 0.13, 0.22, lightGlow, 1.92, 0.84, -0.64);
    addBox(chassis, 0.06, 0.13, 0.22, lightGlow, 1.92, 0.84, 0.64);
    addOutriggerLeg(chassis, -1.78, -0.88, -2.04, -1.42, 0.62, darkMetal, gunSteel, shadowMat, 0.25);
    addOutriggerLeg(chassis, -1.78, 0.88, -2.04, 1.42, 0.62, darkMetal, gunSteel, shadowMat, 0.25);

    addBox(chassis, 0.18, 1.55, 0.18, darkMetal, 0.58, 1.75, 0);
    addBox(chassis, 0.18, 0.48, 0.88, mats.radarArrayMat, 0.66, 2.52, 0);

    const elevGroup = new THREE.Group();
    elevGroup.rotation.z = isMenuShowcase ? 0.36 : 0.44;
    addBox(elevGroup, 0.34, 2.2, 1.36, hullOlive, -0.14, 1.15, 0);
    for (let i = 0; i < 4; i++) {
      const cz = -0.68 + i * 0.45;
      const loaded = i < ammo;
      const tube = new THREE.Mesh(
        new THREE.CylinderGeometry(0.192, 0.192, 2.55, 16),
        loaded ? mats.s400TubeMat : darkMetal,
      );
      tube.position.set(0.06, 1.26, cz);
      tube.castShadow = true;
      elevGroup.add(tube);
      for (const ry of [0.35, 1.05, 1.75, 2.3]) {
        const band = new THREE.Mesh(
          new THREE.CylinderGeometry(0.208, 0.208, 0.09, 16),
          mats.ringSteelMat,
        );
        band.position.set(0.06, ry, cz);
        elevGroup.add(band);
      }
      if (loaded) {
        const cap = new THREE.Mesh(
          new THREE.SphereGeometry(0.19, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5),
          mats.s400CapMat,
        );
        cap.position.set(0.06, 2.52, cz);
        elevGroup.add(cap);
      }
    }
    turret.add(elevGroup);

    return {
      chassis,
      turret,
      turretAnchor: new THREE.Vector3(-1.3, 0.92, 0),
      turretRotates: false,
    };
  }

  // 'patriot' — Full Articulated M983 HEMTT 8x8 Tractor + Fifth Wheel + M860 Semi-Trailer +
  // 4 Diagonally Splayed Outriggers w/ Circular Ground Footpads + Rear EPP Generator + M901 4x4 Rack!
  // (Matches reference photo /assets/aistudio/image_2f9939d6.png!)
  // 1) M983 HEMTT 8x8 Tractor (front +x side: x from +1.15 to +2.85)
  for (const wx of [1.22, 1.62, 2.28, 2.68]) {
    for (const wz of [-0.74, 0.74]) {
      addWheel(chassis, wx, 0.28, wz, 0.28, 0.22, tireMat, hullOlive, darkMetal, shadowMat);
    }
  }
  // Tractor spine frame & fifth-wheel hitch neck connecting to trailer
  addBox(chassis, 2.35, 0.18, 1.18, darkMetal, 1.78, 0.42, 0);
  addBox(chassis, 0.56, 0.12, 0.72, darkMetal, 0.94, 0.52, 0); // Fifth-wheel hitch plate
  // M983 armored cab (wide boxy cab w/ split windshield, wipers, mirrors, roof hatches & bumper)
  addBox(chassis, 0.98, 0.78, 1.42, natoMat, 2.36, 0.88, 0);
  addBox(chassis, 0.08, 0.3, 0.54, glassMat, 2.85, 0.98, -0.34);
  addBox(chassis, 0.08, 0.3, 0.54, glassMat, 2.85, 0.98, 0.34);
  addBox(chassis, 0.06, 0.18, 1.12, meshGrilleMat, 2.86, 0.68, 0);
  addBox(chassis, 0.14, 0.14, 1.48, darkMetal, 2.9, 0.44, 0);
  addBox(chassis, 0.05, 0.1, 0.18, lightGlow, 2.86, 0.56, -0.52);
  addBox(chassis, 0.05, 0.1, 0.18, lightGlow, 2.86, 0.56, 0.52);
  addCabDetails(chassis, {
    cabFrontX: 2.85,
    cabRoofY: 1.27,
    cabCenterX: 2.36,
    cabWidth: 1.42,
    glassY: 0.98,
    hatchMat: hullOlive,
    darkMetal,
    steelMat: gunSteel,
    includeWhip: false,
  });
  // Tractor mid-chassis equipment boxes, fuel tanks, spare tire & vertical exhaust stacks behind cab
  addBox(chassis, 0.82, 0.62, 1.38, hullOlive, 1.42, 0.78, 0);
  addBox(chassis, 0.52, 0.06, 1.05, meshGrilleMat, 1.42, 1.11, 0);
  for (const ez of [-0.66, 0.66]) {
    const stack = new THREE.Mesh(
      new THREE.CylinderGeometry(0.048, 0.048, 0.72, 10),
      exhaustSteelMat,
    );
    stack.position.set(1.86, 1.08, ez);
    chassis.add(stack);
  }

  // 2) M860 Semi-Trailer (rear -x side: x from -2.65 to +0.85)
  for (const wx of [-2.22, -1.72]) {
    for (const wz of [-0.76, 0.76]) {
      addWheel(chassis, wx, 0.28, wz, 0.28, 0.22, tireMat, hullOlive, darkMetal, shadowMat);
    }
  }
  // Long flatbed trailer deck + raised front gooseneck + side tool lockers
  addBox(chassis, 3.45, 0.22, 1.48, natoMat, -0.92, 0.5, 0);
  addBox(chassis, 0.88, 0.16, 1.24, darkMetal, 0.55, 0.58, 0);
  addBox(chassis, 0.95, 0.34, 1.56, hullOlive, -0.45, 0.66, 0);
  // 4 Diagonally X-Splayed Hydraulic Outriggers w/ Circular Footpads & Ground Contact Shadows!
  addOutriggerLeg(chassis, -1.72, -0.68, -2.18, -1.32, 0.48, darkMetal, gunSteel, shadowMat, 0.22);
  addOutriggerLeg(chassis, -1.72, 0.68, -2.18, 1.32, 0.48, darkMetal, gunSteel, shadowMat, 0.22);
  addOutriggerLeg(chassis, 0.08, -0.68, 0.46, -1.3, 0.48, darkMetal, gunSteel, shadowMat, 0.22);
  addOutriggerLeg(chassis, 0.08, 0.68, 0.46, 1.3, 0.48, darkMetal, gunSteel, shadowMat, 0.22);

  // Rear 15kW Diesel Generator EPP unit + louvers + rear mast dish + protruding side whip antenna!
  addBox(chassis, 0.74, 0.66, 1.26, hullOlive, -2.26, 0.92, 0);
  addBox(chassis, 0.52, 0.06, 0.92, meshGrilleMat, -2.26, 1.26, 0);
  addBox(chassis, 0.42, 0.46, 0.46, mats.patriotCanMat, -2.42, 1.36, -0.22);
  const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.02, 1.25, 8), darkMetal);
  ant.rotation.x = Math.PI / 2;
  ant.rotation.z = -0.18;
  ant.position.set(-2.05, 0.95, 1.05);
  chassis.add(ant);

  // Turntable pedestal ring on trailer deck
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.66, 0.2, 18), darkMetal);
  ring.position.set(-0.78, 0.72, 0);
  chassis.add(ring);

  // 3) Turret: Rotating elevation cradle + 4x4 canted rectangular M901 Patriot canisters w/ rib bands
  const cradle = new THREE.Group();
  cradle.rotation.z = isMenuShowcase ? 0.64 : 0.66;
  addBox(cradle, 1.38, 0.22, 1.36, darkMetal, 0, 0.11, 0);

  const canMat = mats.patriotCanMat;
  const bandMat = mats.patriotBandMat;
  const noseCapMat = mats.patriotNoseMat;
  const openHoleMat = mats.openHoleMat;

  for (let i = 0; i < 4; i++) {
    const cz = -0.54 + i * 0.36;
    const loaded = i < ammo;
    // Upper+lower twin-stack quad-pack silhouette matching top-down 4x4 grid!
    addBox(cradle, 2.35, 0.42, 0.3, loaded ? canMat : darkMetal, 0.22, 0.44, cz);
    for (const bx of [-0.55, 0.0, 0.55, 1.08]) {
      addBox(cradle, 0.09, 0.45, 0.33, bandMat, bx, 0.44, cz);
    }
    addBox(cradle, 0.07, 0.34, 0.24, loaded ? noseCapMat : openHoleMat, 1.42, 0.44, cz);
  }
  turret.add(cradle);

  return {
    chassis,
    turret,
    turretAnchor: new THREE.Vector3(-0.78, 0.82, 0),
    turretRotates: true,
  };
}
