import * as THREE from 'three';
import type { AirDefenseId } from '../data/munitions';
import { getPbrTextureSet } from './threeTextures';

export interface Pvo3DAssembly {
  chassis: THREE.Group;
  turret: THREE.Group;
  turretAnchor: THREE.Vector3;
  turretRotates: boolean;
}

function addBox(
  parent: THREE.Object3D,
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
 * Multi-part military off-road wheel with chevron tread, beveled sidewall ring,
 * dished steel rim, central planetary hub, and 6 radial lug bolts.
 */
function addWheel(
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  radius: number,
  width: number,
  tireMat: THREE.Material,
  hubMat: THREE.Material,
  rimMat?: THREE.Material,
  shadowMat?: THREE.Material,
  boltMat?: THREE.Material,
) {
  const wg = new THREE.Group();
  wg.position.set(x, y, z);

  const tire = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, width, 24), tireMat);
  tire.rotation.x = Math.PI / 2;
  tire.castShadow = true;
  tire.receiveShadow = true;
  wg.add(tire);

  const rimMatResolved = rimMat ?? hubMat;
  const sideSign = z >= 0 ? 1 : -1;

  // Raised sidewall bevel collar on outer face
  const sidewall = new THREE.Mesh(
    new THREE.TorusGeometry(radius * 0.72, radius * 0.08, 8, 20),
    tireMat,
  );
  sidewall.position.z = sideSign * (width * 0.44);
  wg.add(sidewall);

  // Dished steel rim
  const rim = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.6, radius * 0.6, width + 0.018, 16),
    rimMatResolved,
  );
  rim.rotation.x = Math.PI / 2;
  wg.add(rim);

  // Planetary reduction hub cap
  const hub = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.3, radius * 0.34, width + 0.055, 12),
    hubMat,
  );
  hub.rotation.x = Math.PI / 2;
  wg.add(hub);

  // 6 radial lug bolts on outward wheel face
  const boltM = boltMat ?? rimMatResolved;
  const boltGeo = new THREE.CylinderGeometry(radius * 0.048, radius * 0.048, 0.032, 6);
  boltGeo.rotateX(Math.PI / 2);
  const boltR = radius * 0.44;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const b = new THREE.Mesh(boltGeo, boltM);
    b.position.set(Math.cos(a) * boltR, Math.sin(a) * boltR, sideSign * (width * 0.5 + 0.014));
    wg.add(b);
  }

  parent.add(wg);

  if (shadowMat) {
    const tireShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(radius * 2.55, width * 1.8),
      shadowMat,
    );
    tireShadow.rotation.x = -Math.PI / 2;
    tireShadow.position.set(x, 0.012, z);
    parent.add(tireShadow);
  }
}

/**
 * Adds a diagonally splayed hydraulic stabilizer outrigger leg
 * with reinforced gusset beam, chrome piston rod, circular footpad & ground contact shadow.
 */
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
  padRadius = 0.24,
) {
  const dx = endX - baseX;
  const dz = endZ - baseZ;
  const dy = 0.22 - armY;
  const len = Math.hypot(dx, dy, dz);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(len, 0.135, 0.145), armMat);
  arm.position.set((baseX + endX) * 0.5, (armY + 0.22) * 0.5, (baseZ + endZ) * 0.5);
  const horizLen = Math.max(0.001, Math.hypot(dx, dz));
  arm.rotation.y = -Math.atan2(dz, dx);
  arm.rotation.z = Math.atan2(dy, horizLen);
  arm.castShadow = true;
  parent.add(arm);

  // Inner reinforcement collar
  const collar = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.19), steelMat);
  collar.position.set(baseX, armY, baseZ);
  parent.add(collar);

  // Vertical hydraulic cylinder housing
  const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.36, 12), armMat);
  cyl.position.set(endX, 0.24, endZ);
  cyl.castShadow = true;
  parent.add(cyl);

  // Polished chrome piston rod
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.19, 10), steelMat);
  rod.position.set(endX, 0.1, endZ);
  parent.add(rod);

  // Heavy circular ground footpad w/ bevel ring
  const pad = new THREE.Mesh(
    new THREE.CylinderGeometry(padRadius * 0.88, padRadius, 0.08, 16),
    steelMat,
  );
  pad.position.set(endX, 0.04, endZ);
  pad.castShadow = true;
  parent.add(pad);

  const padShadow = new THREE.Mesh(new THREE.CircleGeometry(padRadius * 2.1, 18), shadowMat);
  padShadow.rotation.x = -Math.PI / 2;
  padShadow.position.set(endX, 0.015, endZ);
  parent.add(padShadow);
}

/**
 * Adds articulated armored tank/SAM track assembly with grouser track pads,
 * toothed front drive sprocket, rear idler, upper return rollers,
 * twin-rimmed road wheels with lug hubs, and bolted camo side skirts.
 */
function addTrackedRun(
  parent: THREE.Object3D,
  length: number,
  tz: number,
  wheelRadius: number,
  roadWheelCount: number,
  skirtMat: THREE.Material,
  tireMat: THREE.Material,
  darkMetal: THREE.Material,
  hubMat: THREE.Material,
  boltMat?: THREE.Material,
) {
  // Continuous track belt housing
  addBox(parent, length, wheelRadius * 2.08, 0.38, tireMat, 0, wheelRadius + 0.04, tz);

  // Grouser track link pads along top & bottom runs
  const padCount = Math.max(8, Math.floor(length * 3.8));
  for (let i = 0; i < padCount; i++) {
    const px = -length * 0.47 + (i / (padCount - 1)) * (length * 0.94);
    addBox(parent, 0.075, 0.035, 0.41, darkMetal, px, wheelRadius * 2.06 + 0.04, tz);
    addBox(parent, 0.075, 0.03, 0.41, darkMetal, px, 0.025, tz);
  }

  // Front toothed drive sprocket & rear tension idler (slightly raised)
  addWheel(
    parent,
    length * 0.45,
    wheelRadius + 0.11,
    tz,
    wheelRadius * 0.92,
    0.36,
    darkMetal,
    hubMat,
    darkMetal,
    undefined,
    boltMat,
  );
  addWheel(
    parent,
    -length * 0.45,
    wheelRadius + 0.11,
    tz,
    wheelRadius * 0.94,
    0.36,
    darkMetal,
    hubMat,
    darkMetal,
    undefined,
    boltMat,
  );

  // Road wheels along bottom run
  const span = length * 0.72;
  for (let i = 0; i < roadWheelCount; i++) {
    const wx = -span * 0.5 + (i / Math.max(1, roadWheelCount - 1)) * span;
    addWheel(
      parent,
      wx,
      wheelRadius,
      tz,
      wheelRadius,
      0.34,
      darkMetal,
      hubMat,
      tireMat,
      undefined,
      boltMat,
    );
  }

  // Return rollers supporting top track run
  for (const rx of [-span * 0.3, 0, span * 0.3]) {
    const roller = new THREE.Mesh(
      new THREE.CylinderGeometry(wheelRadius * 0.34, wheelRadius * 0.34, 0.36, 10),
      darkMetal,
    );
    roller.rotation.x = Math.PI / 2;
    roller.position.set(rx, wheelRadius * 1.72, tz);
    parent.add(roller);
  }

  // Armored side skirt + bolted stiffening edge bar + mounting mudguard flaps
  addBox(parent, length + 0.1, 0.21, 0.47, skirtMat, 0, wheelRadius * 2 + 0.13, tz);
  addBox(parent, length + 0.06, 0.065, 0.49, darkMetal, 0, wheelRadius * 2 + 0.025, tz);
  for (const fx of [-length * 0.52, length * 0.52]) {
    addBox(parent, 0.08, 0.24, 0.45, darkMetal, fx, wheelRadius * 1.65, tz);
  }
}

/**
 * Adds military recessed headlight with illuminated lens and protective steel wire brush guard cage.
 */
function addCagedHeadlight(
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  lightMat: THREE.Material,
  cageMat: THREE.Material,
) {
  addBox(parent, 0.07, 0.15, 0.24, cageMat, x - 0.01, y, z);
  addBox(parent, 0.06, 0.11, 0.19, lightMat, x + 0.01, y, z);
  // Protective brush-guard horizontal & vertical cage bars
  addBox(parent, 0.022, 0.018, 0.25, cageMat, x + 0.048, y + 0.032, z);
  addBox(parent, 0.022, 0.018, 0.25, cageMat, x + 0.048, y - 0.032, z);
  addBox(parent, 0.022, 0.16, 0.02, cageMat, x + 0.048, y, z - 0.065);
  addBox(parent, 0.022, 0.16, 0.02, cageMat, x + 0.048, y, z + 0.065);
}

/**
 * Adds armored windshield frames, wipers, tubular side mirrors, roof commander hatch,
 * door grab handrails, radiator HVAC box, strapped fuel tanks, and perforated vertical exhaust stack.
 */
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
    perfMetal?: THREE.Material;
    exhaustPos?: [number, number, number];
    fuelTankPos?: [number, number, number];
    includeWhip?: boolean;
  },
) {
  const {
    cabFrontX,
    cabRoofY,
    cabCenterX,
    cabWidth,
    glassY,
    hatchMat,
    darkMetal,
    steelMat,
    perfMetal,
    exhaustPos,
    fuelTankPos,
    includeWhip,
  } = opts;
  const halfW = cabWidth * 0.5;

  // Armored windshield divider mullion & upper visor brow
  addBox(parent, 0.09, 0.44, 0.08, darkMetal, cabFrontX + 0.02, glassY, 0);
  addBox(parent, 0.14, 0.05, cabWidth * 0.86, hatchMat, cabFrontX + 0.04, glassY + 0.22, 0);

  // Twin side-view mirrors on tubular brackets + cab door boarding handrails
  for (const sz of [-1, 1]) {
    const mz = sz * (halfW + 0.11);
    addBox(parent, 0.12, 0.03, 0.14, darkMetal, cabFrontX - 0.18, glassY + 0.06, mz - sz * 0.05);
    addBox(parent, 0.05, 0.24, 0.095, darkMetal, cabFrontX - 0.12, glassY, mz);
    // Vertical boarding grab handrail along door pillar
    addBox(parent, 0.035, 0.42, 0.035, darkMetal, cabCenterX - 0.26, glassY - 0.24, sz * (halfW + 0.03));
  }

  // Twin windshield wipers
  for (const wz of [-cabWidth * 0.22, cabWidth * 0.22]) {
    const w = addBox(parent, 0.03, 0.26, 0.025, darkMetal, cabFrontX + 0.05, glassY - 0.02, wz);
    w.rotation.x = 0.35;
  }

  // Roof commander hatch ring + periscope hood
  const hatch = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.07, 14), darkMetal);
  hatch.position.set(cabCenterX - 0.05, cabRoofY + 0.035, -cabWidth * 0.18);
  parent.add(hatch);
  const hatchLid = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.045, 14), hatchMat);
  hatchLid.position.set(cabCenterX - 0.05, cabRoofY + 0.075, -cabWidth * 0.18);
  parent.add(hatchLid);

  // Roof HVAC / louver rack
  addBox(parent, 0.34, 0.075, 0.46, perfMetal ?? darkMetal, cabCenterX + 0.08, cabRoofY + 0.038, cabWidth * 0.2);

  if (exhaustPos) {
    const [ex, ey, ez] = exhaustPos;
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.96, 10), steelMat);
    pipe.position.set(ex, ey, ez);
    pipe.castShadow = true;
    parent.add(pipe);
    // Perforated cylindrical heat shield sleeve
    const shield = new THREE.Mesh(
      new THREE.CylinderGeometry(0.082, 0.082, 0.58, 12),
      perfMetal ?? darkMetal,
    );
    shield.position.set(ex, ey - 0.05, ez);
    parent.add(shield);
  }

  if (fuelTankPos) {
    const [fx, fy, fz] = fuelTankPos;
    addBox(parent, 0.56, 0.28, 0.28, darkMetal, fx, fy, fz);
    addBox(parent, 0.04, 0.3, 0.3, steelMat, fx - 0.18, fy, fz);
    addBox(parent, 0.04, 0.3, 0.3, steelMat, fx + 0.18, fy, fz);
  }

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

/**
 * Adds heavy autocannon barrel with perforated cooling shroud, stepped fluted tube,
 * and slotted muzzle brake.
 */
function addPerforatedAutocannon(
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  len: number,
  rad: number,
  barrelMat: THREE.Material,
  perfMat: THREE.Material,
  darkMetal: THREE.Material,
) {
  // Perforated cooling shroud over breech half
  const jacketLen = len * 0.46;
  const jacket = new THREE.Mesh(
    new THREE.CylinderGeometry(rad * 1.48, rad * 1.56, jacketLen, 14),
    perfMat,
  );
  jacket.rotation.z = -Math.PI / 2;
  jacket.position.set(x + jacketLen * 0.5, y, z);
  jacket.castShadow = true;
  parent.add(jacket);

  // Main fluted steel barrel
  const bbl = new THREE.Mesh(
    new THREE.CylinderGeometry(rad * 0.85, rad * 1.15, len, 12),
    barrelMat,
  );
  bbl.rotation.z = -Math.PI / 2;
  bbl.position.set(x + len * 0.5, y, z);
  bbl.castShadow = true;
  parent.add(bbl);

  // Slotted muzzle brake assembly
  const mbX = x + len;
  addBox(parent, 0.22, rad * 2.9, rad * 2.9, darkMetal, mbX, y, z);
  addBox(parent, 0.04, rad * 3.3, rad * 3.2, barrelMat, mbX - 0.06, y, z);
  addBox(parent, 0.04, rad * 3.3, rad * 3.2, barrelMat, mbX + 0.06, y, z);
}

/**
 * Adds a hydraulic elevation ram cylinder + polished chrome piston rod under a launcher cradle.
 */
function addHydraulicElevCylinder(
  parent: THREE.Object3D,
  x0: number,
  y0: number,
  z0: number,
  x1: number,
  y1: number,
  z1: number,
  bodyMat: THREE.Material,
  chromeMat: THREE.Material,
) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const dz = z1 - z0;
  const len = Math.max(0.05, Math.hypot(dx, dy, dz));
  const dir = new THREE.Vector3(dx, dy, dz).normalize();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);

  const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.075, len * 0.62, 10), bodyMat);
  sleeve.position.set(x0 + dx * 0.31, y0 + dy * 0.31, z0 + dz * 0.31);
  sleeve.quaternion.copy(q);
  sleeve.castShadow = true;
  parent.add(sleeve);

  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, len * 0.55, 10), chromeMat);
  rod.position.set(x0 + dx * 0.72, y0 + dy * 0.72, z0 + dz * 0.72);
  rod.quaternion.copy(q);
  parent.add(rod);
}

/**
 * Adds a curved heavy umbilical power/data cable via TubeGeometry.
 */
function addUmbilicalCable(
  parent: THREE.Object3D,
  p0: THREE.Vector3,
  p1: THREE.Vector3,
  p2: THREE.Vector3,
  cableMat: THREE.Material,
  radius = 0.03,
) {
  const curve = new THREE.QuadraticBezierCurve3(p0, p1, p2);
  const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, radius, 8, false), cableMat);
  tube.castShadow = true;
  parent.add(tube);
}

interface SharedPvoMaterials {
  natoMat: THREE.MeshStandardMaterial;
  natoTurretMat: THREE.MeshStandardMaterial;
  pixelMat: THREE.MeshStandardMaterial;
  pixelTurretMat: THREE.MeshStandardMaterial;
  hullOlive: THREE.MeshStandardMaterial;
  darkMetal: THREE.MeshStandardMaterial;
  gunSteel: THREE.MeshStandardMaterial;
  hydraulicChrome: THREE.MeshStandardMaterial;
  perfMetalMat: THREE.MeshStandardMaterial;
  umbilicalMat: THREE.MeshStandardMaterial;
  tireMat: THREE.MeshStandardMaterial;
  glassMat: THREE.MeshPhysicalMaterial;
  lensGlassMat: THREE.MeshPhysicalMaterial;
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
        bumpMap: tex.vehicleArmorBump,
        bumpScale: 0.018,
        color: 0xffffff,
        roughness: 0.8,
        metalness: 0.16,
      }),
    ),
    natoTurretMat: mark(
      new THREE.MeshStandardMaterial({
        map: tex.camoWoodlandAltMap,
        bumpMap: tex.vehicleArmorBump,
        bumpScale: 0.018,
        color: 0xf4f5ef,
        roughness: 0.78,
        metalness: 0.18,
      }),
    ),
    pixelMat: mark(
      new THREE.MeshStandardMaterial({
        map: tex.uaPixelCamoMap,
        bumpMap: tex.vehicleArmorBump,
        bumpScale: 0.018,
        color: 0xffffff,
        roughness: 0.82,
        metalness: 0.15,
      }),
    ),
    pixelTurretMat: mark(
      new THREE.MeshStandardMaterial({
        map: tex.uaPixelCamoAltMap,
        bumpMap: tex.vehicleArmorBump,
        bumpScale: 0.018,
        color: 0xf2f4ec,
        roughness: 0.8,
        metalness: 0.16,
      }),
    ),
    hullOlive: mark(
      new THREE.MeshStandardMaterial({
        map: tex.camoWoodlandAltMap,
        bumpMap: tex.vehicleArmorBump,
        bumpScale: 0.016,
        color: 0xc8ccb8,
        roughness: 0.78,
        metalness: 0.2,
      }),
    ),
    darkMetal: mark(
      new THREE.MeshStandardMaterial({
        color: 0x1b1f25,
        roughness: 0.5,
        metalness: 0.74,
      }),
    ),
    gunSteel: mark(
      new THREE.MeshStandardMaterial({
        color: 0x2a313a,
        roughness: 0.32,
        metalness: 0.86,
      }),
    ),
    hydraulicChrome: mark(
      new THREE.MeshStandardMaterial({
        color: 0xc2ccd6,
        roughness: 0.2,
        metalness: 0.92,
      }),
    ),
    perfMetalMat: mark(
      new THREE.MeshStandardMaterial({
        map: tex.perfMetalMap,
        bumpMap: tex.perfMetalBump,
        bumpScale: 0.024,
        roughness: 0.38,
        metalness: 0.78,
      }),
    ),
    umbilicalMat: mark(
      new THREE.MeshStandardMaterial({
        color: 0x14161a,
        roughness: 0.88,
        metalness: 0.06,
      }),
    ),
    tireMat: mark(
      new THREE.MeshStandardMaterial({
        map: tex.tireTreadMap,
        bumpMap: tex.tireTreadBump,
        bumpScale: 0.028,
        roughness: 0.9,
        metalness: 0.04,
      }),
    ),
    glassMat: mark(
      new THREE.MeshPhysicalMaterial({
        color: 0x0f272e,
        roughness: 0.08,
        metalness: 0.82,
        clearcoat: 1.0,
        clearcoatRoughness: 0.08,
      }),
    ),
    lensGlassMat: mark(
      new THREE.MeshPhysicalMaterial({
        color: 0x0a2538,
        emissive: 0x062436,
        emissiveIntensity: 0.34,
        roughness: 0.05,
        metalness: 0.85,
        clearcoat: 1.0,
      }),
    ),
    lightGlow: mark(
      new THREE.MeshStandardMaterial({
        color: 0xfef3c7,
        emissive: 0xfde047,
        emissiveIntensity: 0.9,
        roughness: 0.2,
      }),
    ),
    shadowMat: mark(
      new THREE.MeshBasicMaterial({
        map: tex.contactShadowMap,
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
      }),
    ),
    radarLightMetal: mark(
      new THREE.MeshStandardMaterial({
        color: 0x55634d,
        roughness: 0.46,
        metalness: 0.42,
      }),
    ),
    searchBarMat: mark(
      new THREE.MeshStandardMaterial({
        color: 0x67755d,
        roughness: 0.4,
        metalness: 0.48,
      }),
    ),
    tubeOliveMat: mark(
      new THREE.MeshStandardMaterial({
        map: tex.camoWoodlandCanisterMap,
        bumpMap: tex.vehicleArmorBump,
        bumpScale: 0.015,
        color: 0xe6eadc,
        roughness: 0.72,
        metalness: 0.22,
      }),
    ),
    capLightMat: mark(
      new THREE.MeshStandardMaterial({
        color: 0x5d694f,
        roughness: 0.62,
        metalness: 0.26,
      }),
    ),
    ringSteelMat: mark(
      new THREE.MeshStandardMaterial({
        color: 0x2c3329,
        roughness: 0.46,
        metalness: 0.56,
      }),
    ),
    radarArrayMat: mark(
      new THREE.MeshStandardMaterial({
        color: 0x304e52,
        emissive: 0x0b2d38,
        emissiveIntensity: 0.3,
        roughness: 0.34,
        metalness: 0.62,
      }),
    ),
    iffYellowMat: mark(
      new THREE.MeshStandardMaterial({
        color: 0xc29828,
        roughness: 0.52,
        metalness: 0.2,
      }),
    ),
    patriotCanMat: mark(
      new THREE.MeshStandardMaterial({
        map: tex.camoWoodlandCanisterMap,
        bumpMap: tex.vehicleArmorBump,
        bumpScale: 0.016,
        color: 0xf4f5ee,
        roughness: 0.72,
        metalness: 0.22,
      }),
    ),
    patriotBandMat: mark(
      new THREE.MeshStandardMaterial({
        color: 0x222a20,
        roughness: 0.44,
        metalness: 0.58,
      }),
    ),
    patriotNoseMat: mark(
      new THREE.MeshStandardMaterial({
        color: 0x69745d,
        roughness: 0.6,
        metalness: 0.22,
      }),
    ),
    openHoleMat: mark(
      new THREE.MeshStandardMaterial({
        color: 0x07090c,
        roughness: 0.94,
        metalness: 0.04,
      }),
    ),
    camoNetMat: mark(
      new THREE.MeshStandardMaterial({
        map: tex.natoOliveMap,
        color: 0xc2c7ad,
        roughness: 0.94,
        metalness: 0.04,
      }),
    ),
    s400TubeMat: mark(
      new THREE.MeshStandardMaterial({
        map: tex.camoWoodlandCanisterMap,
        bumpMap: tex.vehicleArmorBump,
        bumpScale: 0.015,
        color: 0xd8dfd0,
        roughness: 0.72,
        metalness: 0.22,
      }),
    ),
    s400CapMat: mark(
      new THREE.MeshStandardMaterial({
        color: 0x5c6853,
        roughness: 0.58,
        metalness: 0.2,
      }),
    ),
    warningStripeMat: mark(
      new THREE.MeshStandardMaterial({
        map: tex.hazardMap,
        roughness: 0.52,
        metalness: 0.18,
      }),
    ),
    exhaustSteelMat: mark(
      new THREE.MeshStandardMaterial({
        color: 0x454b54,
        roughness: 0.52,
        metalness: 0.76,
      }),
    ),
    meshGrilleMat: mark(
      new THREE.MeshStandardMaterial({
        map: tex.perfMetalMap,
        bumpMap: tex.perfMetalBump,
        bumpScale: 0.02,
        color: 0x484f57,
        roughness: 0.62,
        metalness: 0.58,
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
    natoTurretMat,
    pixelMat,
    pixelTurretMat,
    hullOlive,
    darkMetal,
    gunSteel,
    hydraulicChrome,
    perfMetalMat,
    umbilicalMat,
    tireMat,
    glassMat,
    lensGlassMat,
    lightGlow,
    shadowMat,
    exhaustSteelMat,
    meshGrilleMat,
  } = mats;

  const chassis = new THREE.Group();
  const turret = new THREE.Group();

  const isArticulatedLong = id === 'patriot';
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(isArticulatedLong ? 7.2 : 5.8, isArticulatedLong ? 4.4 : 3.9),
    shadowMat,
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.01;
  chassis.add(shadowPlane);

  if (id === 'mg-pickup' || id === 'ru-mg-pickup') {
    const isRuPickup = id === 'ru-mg-pickup';
    const bodyMat = isRuPickup ? hullOlive : pixelMat;
    const shieldMat = isRuPickup ? natoTurretMat : pixelTurretMat;
    // 4x4 Tactical Technical Pickup: pixel camo (UA) or olive camo (RU), bullbar, caged headlights, grab rails, cargo bed & DShK-M 12.7mm
    for (const wx of [-1.25, 1.15]) {
      for (const wz of [-0.88, 0.88]) {
        addWheel(chassis, wx, 0.36, wz, 0.36, 0.27, tireMat, hullOlive, darkMetal, shadowMat, hydraulicChrome);
      }
    }
    addBox(chassis, 3.68, 0.42, 1.66, bodyMat, 0.05, 0.56, 0);
    // Side step rails & fuel tank
    addBox(chassis, 1.1, 0.06, 0.14, darkMetal, 0.42, 0.36, -0.88);
    addBox(chassis, 1.1, 0.06, 0.14, darkMetal, 0.42, 0.36, 0.88);
    // Open recessed rear cargo bed + tailgate ribs
    addBox(chassis, 1.56, 0.1, 1.48, darkMetal, -0.92, 0.74, 0);
    addBox(chassis, 1.56, 0.27, 0.09, bodyMat, -0.92, 0.86, -0.74);
    addBox(chassis, 1.56, 0.27, 0.09, bodyMat, -0.92, 0.86, 0.74);
    addBox(chassis, 0.09, 0.27, 1.48, bodyMat, -1.68, 0.86, 0);
    // Ammo crates in rear bed
    addBox(chassis, 0.38, 0.22, 0.28, hullOlive, -1.36, 0.85, -0.45);
    addBox(chassis, 0.38, 0.22, 0.28, hullOlive, -1.36, 0.85, 0.45);
    // Tubular rollbar + armored roof rack
    addBox(chassis, 0.1, 0.68, 1.44, darkMetal, -0.1, 1.08, 0);
    addBox(chassis, 1.08, 0.56, 1.48, bodyMat, 0.45, 1.04, 0);
    addBox(chassis, 0.14, 0.42, 1.34, glassMat, 0.96, 1.02, 0);
    addBox(chassis, 0.75, 0.05, 1.25, darkMetal, 0.38, 1.34, 0);
    addCabDetails(chassis, {
      cabFrontX: 0.98,
      cabRoofY: 1.32,
      cabCenterX: 0.45,
      cabWidth: 1.48,
      glassY: 1.05,
      hatchMat: shieldMat,
      darkMetal,
      steelMat: gunSteel,
      perfMetal: perfMetalMat,
      includeWhip: true,
    });
    // Sculpted hood + radiator louver + heavy bullbar + caged headlights
    addBox(chassis, 0.94, 0.36, 1.54, shieldMat, 1.36, 0.74, 0);
    addBox(chassis, 0.35, 0.05, 0.9, perfMetalMat, 1.32, 0.93, 0);
    addBox(chassis, 0.16, 0.24, 1.72, darkMetal, 1.9, 0.5, 0);
    addBox(chassis, 0.08, 0.26, 0.92, darkMetal, 1.98, 0.72, 0);
    addCagedHeadlight(chassis, 1.85, 0.7, -0.55, lightGlow, darkMetal);
    addCagedHeadlight(chassis, 1.85, 0.7, 0.55, lightGlow, darkMetal);

    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.23, 0.52, 12), darkMetal);
    ped.position.set(0, 0.26, 0);
    ped.castShadow = true;
    turret.add(ped);

    const cradle = new THREE.Group();
    cradle.position.set(0, 0.56, 0);
    cradle.rotation.z = isMenuShowcase ? 0.16 : 0.22;
    addBox(cradle, 0.68, 0.14, 0.16, darkMetal, 0.12, 0, 0);
    addBox(cradle, 0.28, 0.2, 0.24, hullOlive, 0.02, 0.02, 0.21);
    addBox(cradle, 0.28, 0.36, 0.5, shieldMat, 0.36, 0.06, 0); // gun shield
    addPerforatedAutocannon(cradle, 0.35, 0.02, 0, 1.18, 0.036, gunSteel, perfMetalMat, darkMetal);
    turret.add(cradle);

    return {
      chassis,
      turret,
      turretAnchor: new THREE.Vector3(-0.88, 0.78, 0),
      turretRotates: true,
    };
  }

  if (id === 'gepard') {
    // Flakpanzer Gepard Leopard-1 tracked hull w/ grouser tracks, bolted skirts, caged headlights & dual-tone woodland camo
    for (const tz of [-1.05, 1.05]) {
      addTrackedRun(chassis, 3.74, tz, 0.25, 7, natoMat, tireMat, darkMetal, hullOlive, hydraulicChrome);
    }
    addBox(chassis, 3.48, 0.56, 1.66, natoMat, -0.08, 0.68, 0);
    const glacis = addBox(chassis, 0.92, 0.36, 1.62, natoMat, 1.56, 0.56, 0);
    glacis.rotation.z = -0.35;
    addBox(chassis, 0.42, 0.08, 0.44, darkMetal, 1.1, 0.98, 0.36);
    addBox(chassis, 0.98, 0.08, 1.34, perfMetalMat, -1.14, 0.98, 0);
    addBox(chassis, 0.48, 0.05, 0.46, gunSteel, -1.14, 1.01, -0.4);
    addBox(chassis, 0.48, 0.05, 0.46, gunSteel, -1.14, 1.01, 0.4);
    addCagedHeadlight(chassis, 1.88, 0.66, -0.58, lightGlow, darkMetal);
    addCagedHeadlight(chassis, 1.88, 0.66, 0.58, lightGlow, darkMetal);

    // Turret: Multi-tone armored Gepard turret + hatches + smoke dischargers + twin 35mm Oerlikon KDA gun pods + dual radars
    addBox(turret, 1.56, 0.58, 1.34, natoTurretMat, -0.1, 0.3, 0);
    addBox(turret, 0.88, 0.48, 1.06, hullOlive, 0.66, 0.26, 0);
    for (const hz of [-0.32, 0.32]) {
      const h = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.09, 14), darkMetal);
      h.position.set(-0.22, 0.62, hz);
      turret.add(h);
      const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.04, 12), natoTurretMat);
      lid.position.set(-0.22, 0.66, hz);
      turret.add(lid);
      // 4-tube smoke grenade launcher clusters
      addBox(turret, 0.24, 0.16, 0.16, darkMetal, 0.38, 0.36, hz * 2.15);
    }
    // EO/Laser optic aperture next to track dish
    addBox(turret, 0.26, 0.22, 0.22, darkMetal, 0.92, 0.48, -0.34);
    addBox(turret, 0.04, 0.14, 0.14, lensGlassMat, 1.05, 0.48, -0.34);

    for (const gz of [-0.82, 0.82]) {
      const pod = new THREE.Group();
      pod.position.set(0.1, 0.36, gz);
      pod.rotation.z = isMenuShowcase ? 0.32 : 0.38;
      addBox(pod, 0.94, 0.38, 0.33, natoTurretMat, 0, 0, 0);
      addBox(pod, 0.52, 0.08, 0.24, darkMetal, 0.05, 0.21, 0);
      addPerforatedAutocannon(pod, 0.34, 0.04, 0, 1.84, 0.052, gunSteel, perfMetalMat, darkMetal);
      turret.add(pod);
    }
    const trackDish = new THREE.Mesh(new THREE.SphereGeometry(0.28, 16, 12), mats.radarLightMetal);
    trackDish.scale.set(0.55, 1, 1);
    trackDish.position.set(1.08, 0.42, 0);
    turret.add(trackDish);

    // Rear open-lattice surveillance radar bar
    addBox(turret, 0.14, 0.45, 0.16, darkMetal, -0.78, 0.72, 0);
    addBox(turret, 0.18, 0.22, 1.18, mats.searchBarMat, -0.78, 0.96, 0);
    addBox(turret, 0.04, 0.24, 1.2, perfMetalMat, -0.69, 0.96, 0);

    return {
      chassis,
      turret,
      turretAnchor: new THREE.Vector3(0.05, 0.96, 0),
      turretRotates: true,
    };
  }

  if (id === 'iris-t') {
    // MAN HX 8x8 Tactical Truck: 4-tone woodland cab, handrails, caged headlights, fuel tanks, exhaust stack,
    // splayed outriggers, hydraulic lift rams, umbilical cables & 8-cell VLS rack w/ open hollow throats when fired
    for (const wx of [-1.52, -0.62, 0.45, 1.38]) {
      for (const wz of [-0.95, 0.95]) {
        addWheel(chassis, wx, 0.4, wz, 0.4, 0.3, tireMat, hullOlive, darkMetal, shadowMat, hydraulicChrome);
      }
    }
    addBox(chassis, 3.88, 0.28, 1.66, darkMetal, -0.05, 0.56, 0);
    addOutriggerLeg(chassis, -1.12, -0.82, -1.55, -1.48, 0.48, darkMetal, hydraulicChrome, shadowMat, 0.23);
    addOutriggerLeg(chassis, -1.12, 0.82, -1.55, 1.48, 0.48, darkMetal, hydraulicChrome, shadowMat, 0.23);
    addOutriggerLeg(chassis, 0.62, -0.82, 0.78, -1.46, 0.48, darkMetal, hydraulicChrome, shadowMat, 0.23);
    addOutriggerLeg(chassis, 0.62, 0.82, 0.78, 1.46, 0.48, darkMetal, hydraulicChrome, shadowMat, 0.23);

    addBox(chassis, 1.06, 1.08, 1.72, natoMat, 1.32, 1.18, 0);
    addBox(chassis, 0.1, 0.44, 0.68, glassMat, 1.84, 1.32, -0.4);
    addBox(chassis, 0.1, 0.44, 0.68, glassMat, 1.84, 1.32, 0.4);
    addBox(chassis, 0.06, 0.22, 1.3, perfMetalMat, 1.85, 0.9, 0);
    addCagedHeadlight(chassis, 1.86, 0.85, -0.62, lightGlow, darkMetal);
    addCagedHeadlight(chassis, 1.86, 0.85, 0.62, lightGlow, darkMetal);
    addCabDetails(chassis, {
      cabFrontX: 1.84,
      cabRoofY: 1.72,
      cabCenterX: 1.32,
      cabWidth: 1.72,
      glassY: 1.32,
      hatchMat: hullOlive,
      darkMetal,
      steelMat: exhaustSteelMat,
      perfMetal: perfMetalMat,
      exhaustPos: [0.76, 1.35, -0.78],
      fuelTankPos: [0.05, 0.64, 0.84],
      includeWhip: true,
    });
    addBox(chassis, 0.62, 0.86, 1.56, hullOlive, 0.42, 1.06, 0);
    addBox(chassis, 0.5, 0.06, 1.2, perfMetalMat, 0.42, 1.5, 0);

    // 8-cell IRIS-T SLM VLS Launcher Rack w/ hydraulic elevation pistons + umbilical conduits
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
        } else {
          const throat = new THREE.Mesh(
            new THREE.CylinderGeometry(0.15, 0.15, 0.08, 14),
            mats.openHoleMat,
          );
          throat.position.set(cx, 1.86, cz);
          rack.add(throat);
        }
      }
    }
    turret.add(rack);
    addHydraulicElevCylinder(turret, -0.25, -0.05, -0.48, 0.15, 0.58, -0.48, darkMetal, hydraulicChrome);
    addHydraulicElevCylinder(turret, -0.25, -0.05, 0.48, 0.15, 0.58, 0.48, darkMetal, hydraulicChrome);
    addUmbilicalCable(
      turret,
      new THREE.Vector3(0.45, -0.02, 0.62),
      new THREE.Vector3(0.65, 0.28, 0.72),
      new THREE.Vector3(0.28, 0.52, 0.66),
      umbilicalMat,
    );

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
        addWheel(chassis, wx, 0.44, wz, 0.44, 0.32, tireMat, hullOlive, darkMetal, shadowMat, hydraulicChrome);
      }
    }
    addBox(chassis, 4.1, 0.32, 1.78, darkMetal, -0.05, 0.62, 0);
    for (const cz of [-0.66, 0.66]) {
      addBox(chassis, 1.18, 0.94, 0.64, natoMat, 1.4, 1.14, cz);
      addBox(chassis, 0.08, 0.4, 0.52, glassMat, 1.97, 1.26, cz);
      addCagedHeadlight(chassis, 1.99, 0.84, cz, lightGlow, darkMetal);
      const h = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.07, 12), darkMetal);
      h.position.set(1.36, 1.63, cz);
      chassis.add(h);
    }
    addBox(chassis, 1.16, 0.74, 0.68, hullOlive, 1.36, 1.02, 0);
    addBox(chassis, 0.82, 0.06, 0.54, perfMetalMat, 1.36, 1.41, 0);
    addBox(chassis, 0.18, 0.2, 1.88, darkMetal, 2.04, 0.64, 0);
    addBox(chassis, 0.92, 0.88, 1.64, hullOlive, 0.26, 1.08, 0);
    addBox(chassis, 0.62, 0.06, 1.26, perfMetalMat, 0.26, 1.54, 0);
    addBox(chassis, 0.56, 0.3, 0.3, darkMetal, -0.42, 0.66, 0.88);
    addBox(chassis, 0.56, 0.3, 0.3, darkMetal, -0.42, 0.66, -0.88);
    addOutriggerLeg(chassis, -1.65, -0.84, -1.96, -1.38, 0.56, darkMetal, hydraulicChrome, shadowMat, 0.24);
    addOutriggerLeg(chassis, -1.65, 0.84, -1.96, 1.38, 0.56, darkMetal, hydraulicChrome, shadowMat, 0.24);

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
      } else {
        const openBore = new THREE.Mesh(
          new THREE.CylinderGeometry(0.145, 0.145, 0.08, 14),
          mats.openHoleMat,
        );
        openBore.position.set(0.06, 2.35, cz);
        elevGroup.add(openBore);
      }
    }
    turret.add(elevGroup);
    addHydraulicElevCylinder(turret, 0.42, -0.12, -0.44, -0.22, 0.72, -0.44, darkMetal, hydraulicChrome);
    addHydraulicElevCylinder(turret, 0.42, -0.12, 0.44, -0.22, 0.72, 0.44, darkMetal, hydraulicChrome);
    addUmbilicalCable(
      turret,
      new THREE.Vector3(0.32, -0.05, 0.58),
      new THREE.Vector3(0.45, 0.45, 0.75),
      new THREE.Vector3(-0.08, 0.82, 0.62),
      umbilicalMat,
    );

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
        addWheel(chassis, wx, 0.38, wz, 0.38, 0.28, tireMat, hullOlive, darkMetal, shadowMat, hydraulicChrome);
      }
    }
    addOutriggerLeg(chassis, -1.42, -0.78, -1.78, -1.42, 0.42, darkMetal, hydraulicChrome, shadowMat, 0.23);
    addOutriggerLeg(chassis, -1.42, 0.78, -1.78, 1.42, 0.42, darkMetal, hydraulicChrome, shadowMat, 0.23);
    addOutriggerLeg(chassis, 0.55, -0.78, 0.65, -1.42, 0.42, darkMetal, hydraulicChrome, shadowMat, 0.23);
    addOutriggerLeg(chassis, 0.55, 0.78, 0.65, 1.42, 0.42, darkMetal, hydraulicChrome, shadowMat, 0.23);

    addBox(chassis, 3.68, 0.28, 1.64, darkMetal, -0.05, 0.54, 0);
    addBox(chassis, 0.94, 0.96, 1.58, natoMat, 1.28, 1.1, 0);
    addBox(chassis, 0.08, 0.42, 1.4, glassMat, 1.75, 1.24, 0);
    addCagedHeadlight(chassis, 1.76, 0.82, -0.56, lightGlow, darkMetal);
    addCagedHeadlight(chassis, 1.76, 0.82, 0.56, lightGlow, darkMetal);
    addCabDetails(chassis, {
      cabFrontX: 1.74,
      cabRoofY: 1.58,
      cabCenterX: 1.28,
      cabWidth: 1.58,
      glassY: 1.24,
      hatchMat: hullOlive,
      darkMetal,
      steelMat: exhaustSteelMat,
      perfMetal: perfMetalMat,
      exhaustPos: [0.74, 1.32, -0.76],
      fuelTankPos: [0.55, 0.62, 0.82],
    });
    // Armored electronics shelter cabin + roof HVAC + side access louvers + tool lockers
    addBox(chassis, 2.28, 1.06, 1.6, hullOlive, -0.52, 1.15, 0);
    addBox(chassis, 1.1, 0.08, 1.15, perfMetalMat, -0.78, 1.7, 0);
    addBox(chassis, 0.56, 0.28, 0.06, perfMetalMat, -1.15, 1.12, -0.81);
    addBox(chassis, 0.56, 0.28, 0.06, perfMetalMat, -1.15, 1.12, 0.81);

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
    // Horizontal planar dipole emitter bars across radar face
    for (const ry of [-0.24, -0.08, 0.08, 0.24]) {
      addBox(arrayGroup, 0.03, 0.03, 1.82, mats.searchBarMat, 0.135, ry, 0);
    }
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
    // KamAZ-6560 8x8 Armored Truck + Wire-Mesh Stowage Cages + Outriggers + 2x6 57E6 + Twin 30mm 2A38M Guns
    for (const wx of [-1.54, -0.64, 0.54, 1.46]) {
      for (const wz of [-0.96, 0.96]) {
        addWheel(chassis, wx, 0.38, wz, 0.38, 0.28, tireMat, hullOlive, darkMetal, shadowMat, hydraulicChrome);
      }
    }
    addBox(chassis, 3.94, 0.26, 1.66, darkMetal, -0.05, 0.54, 0);
    addBox(chassis, 1.08, 1.06, 1.68, natoMat, 1.36, 1.14, 0);
    addBox(chassis, 0.08, 0.4, 0.66, glassMat, 1.89, 1.3, -0.39);
    addBox(chassis, 0.08, 0.4, 0.66, glassMat, 1.89, 1.3, 0.39);
    addBox(chassis, 0.06, 0.24, 1.32, perfMetalMat, 1.9, 0.9, 0);
    addBox(chassis, 0.16, 0.18, 1.76, darkMetal, 1.95, 0.62, 0);
    addCagedHeadlight(chassis, 1.91, 0.78, -0.62, lightGlow, darkMetal);
    addCagedHeadlight(chassis, 1.91, 0.78, 0.62, lightGlow, darkMetal);
    addCabDetails(chassis, {
      cabFrontX: 1.89,
      cabRoofY: 1.67,
      cabCenterX: 1.36,
      cabWidth: 1.68,
      glassY: 1.3,
      hatchMat: hullOlive,
      darkMetal,
      steelMat: exhaustSteelMat,
      perfMetal: perfMetalMat,
      exhaustPos: [0.76, 1.36, -0.8],
      fuelTankPos: [-0.08, 0.64, 0.82],
      includeWhip: true,
    });
    addBox(chassis, 0.98, 0.98, 1.62, hullOlive, 0.24, 1.12, 0);
    addBox(chassis, 0.64, 0.06, 1.24, perfMetalMat, 0.24, 1.63, 0);
    addBox(chassis, 1.88, 0.72, 1.46, hullOlive, -1.06, 0.98, 0);
    for (const sz of [-0.82, 0.82]) {
      addBox(chassis, 1.64, 0.52, 0.06, perfMetalMat, -1.05, 1.0, sz);
      addBox(chassis, 1.68, 0.05, 0.1, gunSteel, -1.05, 1.27, sz);
      addBox(chassis, 1.68, 0.05, 0.1, gunSteel, -1.05, 0.73, sz);
      for (const bx of [-1.82, -1.28, -0.74, -0.22]) {
        addBox(chassis, 0.04, 0.54, 0.09, gunSteel, bx, 1.0, sz);
      }
    }
    addOutriggerLeg(chassis, -1.42, -0.82, -1.68, -1.32, 0.44, darkMetal, hydraulicChrome, shadowMat, 0.2);
    addOutriggerLeg(chassis, -1.42, 0.82, -1.68, 1.32, 0.44, darkMetal, hydraulicChrome, shadowMat, 0.2);
    addOutriggerLeg(chassis, 0.35, -0.82, 0.42, -1.32, 0.44, darkMetal, hydraulicChrome, shadowMat, 0.2);
    addOutriggerLeg(chassis, 0.35, 0.82, 0.42, 1.32, 0.44, darkMetal, hydraulicChrome, shadowMat, 0.2);

    // Turret: Multi-tone Combat module + twin 30mm 2A38M autocannons + 2x6 57E6 tubes + EO ball + dual radars
    addBox(turret, 1.48, 0.62, 1.2, natoTurretMat, -0.04, 0.33, 0);
    addBox(turret, 0.75, 0.07, 0.82, darkMetal, -0.1, 0.67, 0);
    // Optical target tracker turret w/ coated lens
    addBox(turret, 0.26, 0.22, 0.24, darkMetal, 0.68, 0.68, -0.34);
    const eoEye = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), lensGlassMat);
    eoEye.position.set(0.8, 0.68, -0.34);
    turret.add(eoEye);

    for (const gz of [-0.66, 0.66]) {
      const pod = new THREE.Group();
      pod.position.set(0.2, 0.34, gz);
      pod.rotation.z = isMenuShowcase ? 0.32 : 0.35;
      addBox(pod, 0.48, 0.22, 0.2, darkMetal, 0.18, 0, 0);
      addPerforatedAutocannon(pod, 0.24, 0, 0, 1.42, 0.04, gunSteel, perfMetalMat, darkMetal);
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
          } else {
            const throat = new THREE.Mesh(
              new THREE.CylinderGeometry(0.068, 0.068, 0.04, 10),
              mats.openHoleMat,
            );
            throat.rotation.z = -Math.PI / 2;
            throat.position.set(tx + 0.77, ty, tz);
            rack.add(throat);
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
    addBox(mast, 0.2, 0.65, 0.48, natoTurretMat, 0, -0.05, 0);
    addBox(mast, 0.12, 0.74, 1.08, mats.searchBarMat, 0.08, 0.32, 0);
    addBox(mast, 0.04, 0.66, 1.0, perfMetalMat, 0.14, 0.32, 0);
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
        addWheel(chassis, wx, 0.42, wz, 0.42, 0.3, tireMat, hullOlive, darkMetal, shadowMat, hydraulicChrome);
      }
    }
    addBox(chassis, 3.7, 0.56, 1.72, natoMat, -0.06, 0.74, 0);
    const nose = addBox(chassis, 0.98, 0.64, 1.66, natoMat, 1.56, 0.76, 0);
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
      steelMat: exhaustSteelMat,
      perfMetal: perfMetalMat,
      includeWhip: true,
    });
    addBox(chassis, 0.12, 0.14, 1.42, darkMetal, 2.04, 0.52, 0);
    addCagedHeadlight(chassis, 2.02, 0.66, -0.62, lightGlow, darkMetal);
    addCagedHeadlight(chassis, 2.02, 0.66, 0.62, lightGlow, darkMetal);
    addBox(chassis, 0.96, 0.3, 0.06, perfMetalMat, -1.18, 0.88, -0.87);
    addBox(chassis, 0.96, 0.3, 0.06, perfMetalMat, -1.18, 0.88, 0.87);
    addBox(chassis, 0.72, 0.06, 1.24, perfMetalMat, -1.42, 1.04, 0);

    addBox(turret, 2.0, 0.88, 1.54, natoTurretMat, 0, 0.44, 0);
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
    const tvLens = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), lensGlassMat);
    tvLens.position.set(1.21, 0.66, -0.58);
    turret.add(tvLens);

    const radarGroup = new THREE.Group();
    radarGroup.position.set(-0.62, 1.18, 0);
    radarGroup.rotation.z = -0.25;
    addBox(radarGroup, 0.16, 0.56, 0.22, darkMetal, 0, -0.22, 0);
    addBox(radarGroup, 0.14, 0.68, 1.26, natoTurretMat, 0.04, 0.22, 0);
    addBox(radarGroup, 0.06, 0.56, 1.12, mats.searchBarMat, 0.1, 0.22, 0);
    addBox(radarGroup, 0.03, 0.52, 1.06, perfMetalMat, 0.135, 0.22, 0);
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
    // Tracked GM-569A TELAR w/ grouser tracks, bolted skirts, rolled glacis camo net, hydraulic ram & 6 ribbed 9M317M tubes
    for (const tz of [-1.06, 1.06]) {
      addTrackedRun(chassis, 3.88, tz, 0.25, 7, natoMat, tireMat, darkMetal, hullOlive, hydraulicChrome);
    }
    addBox(chassis, 3.65, 0.56, 1.72, natoMat, -0.05, 0.68, 0);
    addBox(chassis, 0.92, 0.08, 1.32, perfMetalMat, -1.16, 0.97, 0);
    addCagedHeadlight(chassis, 1.78, 0.7, -0.58, lightGlow, darkMetal);
    addCagedHeadlight(chassis, 1.78, 0.7, 0.58, lightGlow, darkMetal);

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

    addBox(turret, 1.68, 0.36, 1.66, natoTurretMat, -0.04, 0.22, 0);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 12), mats.patriotNoseMat);
    dome.scale.set(1.25, 0.72, 0.92);
    dome.position.set(0.92, 0.4, 0);
    turret.add(dome);
    addBox(turret, 0.24, 0.2, 0.2, darkMetal, 0.98, 0.54, 0.42);
    addBox(turret, 0.05, 0.14, 0.14, lensGlassMat, 1.1, 0.54, 0.42);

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
      } else {
        const bore = new THREE.Mesh(
          new THREE.CylinderGeometry(0.088, 0.088, 0.06, 12),
          mats.openHoleMat,
        );
        bore.rotation.z = -Math.PI / 2;
        bore.position.set(1.34, 0.54, cz);
        cradle.add(bore);
      }
    }
    turret.add(cradle);
    addHydraulicElevCylinder(turret, -0.32, 0.18, -0.45, 0.25, 0.48, -0.45, darkMetal, hydraulicChrome);
    addHydraulicElevCylinder(turret, -0.32, 0.18, 0.45, 0.25, 0.48, 0.45, darkMetal, hydraulicChrome);
    addUmbilicalCable(
      turret,
      new THREE.Vector3(-0.4, 0.15, 0.72),
      new THREE.Vector3(-0.62, 0.35, 0.84),
      new THREE.Vector3(-0.35, 0.42, 0.68),
      umbilicalMat,
    );

    return {
      chassis,
      turret,
      turretAnchor: new THREE.Vector3(-0.18, 0.95, 0),
      turretRotates: true,
    };
  }

  if (id === 's400') {
    // Heavy 8x8 MZKT-7930 TEL + Splayed Rear Jacks + Hydraulic Rams + 4 Ribbed 5P85SM2 Canisters
    for (const wx of [-1.58, -0.64, 0.58, 1.52]) {
      for (const wz of [-1.02, 1.02]) {
        addWheel(chassis, wx, 0.44, wz, 0.44, 0.32, tireMat, hullOlive, darkMetal, shadowMat, hydraulicChrome);
      }
    }
    addBox(chassis, 4.18, 0.32, 1.78, darkMetal, -0.05, 0.62, 0);
    addBox(chassis, 1.18, 1.02, 1.78, natoMat, 1.4, 1.18, 0);
    addBox(chassis, 0.1, 0.42, 0.68, glassMat, 1.98, 1.32, -0.45);
    addBox(chassis, 0.1, 0.42, 0.68, glassMat, 1.98, 1.32, 0.45);
    addBox(chassis, 0.12, 0.38, 1.56, perfMetalMat, 2.02, 0.88, 0);
    addBox(chassis, 0.22, 0.18, 1.88, darkMetal, 2.08, 0.64, 0);
    addCagedHeadlight(chassis, 2.06, 0.78, -0.66, lightGlow, darkMetal);
    addCagedHeadlight(chassis, 2.06, 0.78, 0.66, lightGlow, darkMetal);
    addCabDetails(chassis, {
      cabFrontX: 1.98,
      cabRoofY: 1.69,
      cabCenterX: 1.4,
      cabWidth: 1.78,
      glassY: 1.32,
      hatchMat: hullOlive,
      darkMetal,
      steelMat: exhaustSteelMat,
      perfMetal: perfMetalMat,
      exhaustPos: [0.88, 1.38, -0.82],
      fuelTankPos: [-0.36, 0.65, 0.86],
      includeWhip: true,
    });
    addBox(chassis, 1.08, 0.88, 1.66, hullOlive, 0.25, 1.1, 0);
    addBox(chassis, 0.72, 0.06, 1.3, perfMetalMat, 0.25, 1.56, 0);
    addBox(chassis, 0.26, 0.26, 0.05, mats.warningStripeMat, 0.68, 1.32, 0.85);
    addBox(chassis, 0.26, 0.26, 0.05, mats.warningStripeMat, 0.68, 1.32, -0.85);
    addOutriggerLeg(chassis, -1.68, -0.84, -1.98, -1.42, 0.56, darkMetal, hydraulicChrome, shadowMat, 0.25);
    addOutriggerLeg(chassis, -1.68, 0.84, -1.98, 1.42, 0.56, darkMetal, hydraulicChrome, shadowMat, 0.25);

    const elevGroup = new THREE.Group();
    elevGroup.rotation.z = isMenuShowcase ? 0.36 : 0.44;
    addBox(elevGroup, 0.34, 2.28, 1.28, natoTurretMat, -0.14, 1.15, 0);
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
      } else {
        const bore = new THREE.Mesh(
          new THREE.CylinderGeometry(0.16, 0.16, 0.08, 14),
          mats.openHoleMat,
        );
        bore.position.set(0.06, 2.53, cz);
        elevGroup.add(bore);
      }
    }
    turret.add(elevGroup);
    addHydraulicElevCylinder(turret, 0.46, -0.14, -0.46, -0.22, 0.78, -0.46, darkMetal, hydraulicChrome);
    addHydraulicElevCylinder(turret, 0.46, -0.14, 0.46, -0.22, 0.78, 0.46, darkMetal, hydraulicChrome);
    addUmbilicalCable(
      turret,
      new THREE.Vector3(0.35, -0.08, 0.6),
      new THREE.Vector3(0.52, 0.48, 0.78),
      new THREE.Vector3(-0.08, 0.92, 0.65),
      umbilicalMat,
    );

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
        addWheel(chassis, wx, 0.4, wz, 0.4, 0.3, tireMat, hullOlive, darkMetal, shadowMat, hydraulicChrome);
      }
    }
    addOutriggerLeg(chassis, -1.62, -0.82, -1.86, -1.46, 0.44, darkMetal, hydraulicChrome, shadowMat, 0.24);
    addOutriggerLeg(chassis, -1.62, 0.82, -1.86, 1.46, 0.44, darkMetal, hydraulicChrome, shadowMat, 0.24);
    addOutriggerLeg(chassis, 0.55, -0.82, 0.64, -1.46, 0.44, darkMetal, hydraulicChrome, shadowMat, 0.24);
    addOutriggerLeg(chassis, 0.55, 0.82, 0.64, 1.46, 0.44, darkMetal, hydraulicChrome, shadowMat, 0.24);

    addBox(chassis, 3.94, 0.28, 1.68, darkMetal, -0.05, 0.56, 0);
    addBox(chassis, 0.98, 1.0, 1.66, natoMat, 1.38, 1.12, 0);
    addBox(chassis, 0.08, 0.4, 0.64, glassMat, 1.88, 1.24, -0.38);
    addBox(chassis, 0.08, 0.4, 0.64, glassMat, 1.88, 1.24, 0.38);
    addCagedHeadlight(chassis, 1.9, 0.8, -0.62, lightGlow, darkMetal);
    addCagedHeadlight(chassis, 1.9, 0.8, 0.62, lightGlow, darkMetal);
    addCabDetails(chassis, {
      cabFrontX: 1.88,
      cabRoofY: 1.62,
      cabCenterX: 1.38,
      cabWidth: 1.66,
      glassY: 1.24,
      hatchMat: hullOlive,
      darkMetal,
      steelMat: exhaustSteelMat,
      perfMetal: perfMetalMat,
      exhaustPos: [0.8, 1.32, -0.78],
      fuelTankPos: [0.02, 0.62, 0.84],
    });

    const spare = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.28, 18), tireMat);
    spare.rotation.x = Math.PI / 2;
    spare.position.set(0.56, 1.08, 0.64);
    spare.castShadow = true;
    chassis.add(spare);
    const spareHub = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.3, 12), hullOlive);
    spareHub.rotation.x = Math.PI / 2;
    spareHub.position.set(0.56, 1.08, 0.64);
    chassis.add(spareHub);

    addBox(chassis, 2.26, 0.48, 1.62, hullOlive, -0.78, 0.86, 0);
    const flareL = addBox(chassis, 1.98, 0.38, 0.08, natoTurretMat, -0.78, 0.96, 0.98);
    flareL.rotation.x = 0.52;
    const flareR = addBox(chassis, 1.98, 0.38, 0.08, natoTurretMat, -0.78, 0.96, -0.98);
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
      addBox(latticeGroup, 0.22, 0.035, 0.035, hydraulicChrome, 0.12, 0.28, gz);
      addBox(latticeGroup, 0.22, 0.035, 0.035, hydraulicChrome, 0.12, -0.28, gz);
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
    // Tracked MT-LB Armored Amphibious Chassis w/ grouser tracks + Rotating Turret w/ 4 Boxed 9M37M Pods
    for (const tz of [-0.98, 0.98]) {
      addTrackedRun(chassis, 3.5, tz, 0.21, 6, natoMat, tireMat, darkMetal, hullOlive, hydraulicChrome);
    }
    addBox(chassis, 3.26, 0.52, 1.56, natoMat, -0.05, 0.62, 0);
    const nose = addBox(chassis, 0.88, 0.34, 1.52, natoMat, 1.48, 0.54, 0);
    nose.rotation.z = -0.32;
    for (const vz of [-0.42, 0.42]) {
      addBox(chassis, 0.14, 0.18, 0.34, glassMat, 1.48, 0.84, vz);
    }
    addCagedHeadlight(chassis, 1.84, 0.6, -0.52, lightGlow, darkMetal);
    addCagedHeadlight(chassis, 1.84, 0.6, 0.52, lightGlow, darkMetal);
    addBox(chassis, 0.88, 0.08, 1.24, perfMetalMat, -1.02, 0.9, 0);

    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 0.36, 14), natoTurretMat);
    ped.position.set(0, 0.18, 0);
    turret.add(ped);
    addBox(turret, 0.72, 0.46, 0.56, natoTurretMat, 0.06, 0.52, 0);
    addBox(turret, 0.08, 0.26, 0.38, lensGlassMat, 0.43, 0.56, 0);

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
      addBox(podGroup, 0.08, 0.26, 0.26, mats.patriotBandMat, 0.52, py, pz);
      addBox(podGroup, 0.08, 0.26, 0.26, mats.patriotBandMat, -0.28, py, pz);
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
    addHydraulicElevCylinder(turret, 0.16, 0.28, -0.36, 0.22, 0.54, -0.36, darkMetal, hydraulicChrome);

    return {
      chassis,
      turret,
      turretAnchor: new THREE.Vector3(-0.22, 0.88, 0),
      turretRotates: true,
    };
  }

  if (id === 'skynex') {
    // Rheinmetall HX 8x8 Truck: UA digital pixel camo + contrasting turret, X-TAR3D Rear Radar + Oerlikon Mk3 35mm Gun
    for (const wx of [-1.52, -0.62, 0.46, 1.38]) {
      for (const wz of [-0.95, 0.95]) {
        addWheel(chassis, wx, 0.39, wz, 0.39, 0.29, tireMat, hullOlive, darkMetal, shadowMat, hydraulicChrome);
      }
    }
    addOutriggerLeg(chassis, -1.35, -0.8, -1.68, -1.38, 0.44, darkMetal, hydraulicChrome, shadowMat, 0.21);
    addOutriggerLeg(chassis, -1.35, 0.8, -1.68, 1.38, 0.44, darkMetal, hydraulicChrome, shadowMat, 0.21);
    addOutriggerLeg(chassis, 0.38, -0.8, 0.44, -1.38, 0.44, darkMetal, hydraulicChrome, shadowMat, 0.21);
    addOutriggerLeg(chassis, 0.38, 0.8, 0.44, 1.38, 0.44, darkMetal, hydraulicChrome, shadowMat, 0.21);

    addBox(chassis, 3.88, 0.28, 1.66, darkMetal, -0.05, 0.56, 0);
    addBox(chassis, 1.06, 1.06, 1.72, pixelMat, 1.32, 1.16, 0);
    addBox(chassis, 0.08, 0.42, 0.68, glassMat, 1.85, 1.32, -0.4);
    addBox(chassis, 0.08, 0.42, 0.68, glassMat, 1.85, 1.32, 0.4);
    addCagedHeadlight(chassis, 1.86, 0.82, -0.6, lightGlow, darkMetal);
    addCagedHeadlight(chassis, 1.86, 0.82, 0.6, lightGlow, darkMetal);
    addCabDetails(chassis, {
      cabFrontX: 1.85,
      cabRoofY: 1.69,
      cabCenterX: 1.32,
      cabWidth: 1.72,
      glassY: 1.32,
      hatchMat: pixelTurretMat,
      darkMetal,
      steelMat: exhaustSteelMat,
      perfMetal: perfMetalMat,
      exhaustPos: [0.74, 1.38, -0.8],
      fuelTankPos: [-0.04, 0.64, 0.84],
      includeWhip: true,
    });
    addBox(chassis, 2.38, 0.32, 1.68, pixelMat, -0.68, 0.84, 0);
    addBox(chassis, 0.32, 0.66, 0.34, darkMetal, -1.62, 1.24, 0);
    addBox(chassis, 0.16, 0.36, 0.94, mats.searchBarMat, -1.62, 1.68, 0);
    addBox(chassis, 0.04, 0.3, 0.88, perfMetalMat, -1.53, 1.68, 0);

    addBox(turret, 1.56, 0.56, 1.36, pixelTurretMat, -0.05, 0.32, 0);
    addBox(turret, 0.92, 0.34, 1.12, mats.radarLightMetal, 0.12, 0.66, 0);
    addBox(turret, 0.44, 0.32, 0.32, darkMetal, 0.44, 0.56, 0.66);
    addBox(turret, 0.12, 0.22, 0.22, lensGlassMat, 0.66, 0.56, 0.66);
    const gunCradle = new THREE.Group();
    gunCradle.position.set(0.55, 0.44, 0);
    gunCradle.rotation.z = isMenuShowcase ? 0.28 : 0.34;
    addBox(gunCradle, 0.54, 0.28, 0.34, hullOlive, 0.1, 0, 0);
    addPerforatedAutocannon(gunCradle, 0.28, 0, 0, 1.78, 0.06, gunSteel, perfMetalMat, darkMetal);
    turret.add(gunCradle);

    return {
      chassis,
      turret,
      turretAnchor: new THREE.Vector3(-0.38, 1.0, 0),
      turretRotates: true,
    };
  }

  if (id === 'nasams') {
    // 6x6 Tactical Truck: UA pixel camo cab + contrasting woodland canisters + hydraulic rams + 6-cell AIM-120 rack
    for (const wx of [-1.32, -0.1, 1.24]) {
      for (const wz of [-0.94, 0.94]) {
        addWheel(chassis, wx, 0.38, wz, 0.38, 0.28, tireMat, hullOlive, darkMetal, shadowMat, hydraulicChrome);
      }
    }
    addOutriggerLeg(chassis, -1.45, -0.78, -1.78, -1.38, 0.42, darkMetal, hydraulicChrome, shadowMat, 0.22);
    addOutriggerLeg(chassis, -1.45, 0.78, -1.78, 1.38, 0.42, darkMetal, hydraulicChrome, shadowMat, 0.22);
    addOutriggerLeg(chassis, 0.32, -0.78, 0.42, -1.36, 0.42, darkMetal, hydraulicChrome, shadowMat, 0.22);
    addOutriggerLeg(chassis, 0.32, 0.78, 0.42, 1.36, 0.42, darkMetal, hydraulicChrome, shadowMat, 0.22);

    addBox(chassis, 3.74, 0.28, 1.62, darkMetal, -0.05, 0.54, 0);
    addBox(chassis, 0.98, 0.98, 1.62, pixelMat, 1.28, 1.1, 0);
    addBox(chassis, 0.08, 0.4, 1.44, glassMat, 1.78, 1.24, 0);
    addCagedHeadlight(chassis, 1.8, 0.8, -0.58, lightGlow, darkMetal);
    addCagedHeadlight(chassis, 1.8, 0.8, 0.58, lightGlow, darkMetal);
    addCabDetails(chassis, {
      cabFrontX: 1.78,
      cabRoofY: 1.59,
      cabCenterX: 1.28,
      cabWidth: 1.62,
      glassY: 1.24,
      hatchMat: pixelTurretMat,
      darkMetal,
      steelMat: exhaustSteelMat,
      perfMetal: perfMetalMat,
      exhaustPos: [0.74, 1.32, -0.76],
      fuelTankPos: [0.02, 0.62, 0.8],
      includeWhip: true,
    });
    addBox(chassis, 0.54, 0.74, 1.44, hullOlive, 0.42, 0.96, 0);
    addBox(chassis, 0.4, 0.06, 1.05, perfMetalMat, 0.42, 1.35, 0);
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
    addHydraulicElevCylinder(turret, -0.34, 0.1, -0.48, 0.22, 0.52, -0.48, darkMetal, hydraulicChrome);
    addHydraulicElevCylinder(turret, -0.34, 0.1, 0.48, 0.22, 0.52, 0.48, darkMetal, hydraulicChrome);
    addUmbilicalCable(
      turret,
      new THREE.Vector3(-0.38, 0.08, 0.65),
      new THREE.Vector3(-0.62, 0.35, 0.78),
      new THREE.Vector3(-0.24, 0.52, 0.66),
      umbilicalMat,
    );

    return {
      chassis,
      turret,
      turretAnchor: new THREE.Vector3(-0.62, 0.88, 0),
      turretRotates: true,
    };
  }

  if (id === 'buk-m1') {
    // Tracked GM-569 Chassis w/ UA pixel camo, grouser tracks + 9A310M1 Fire Dome Turret + 4 Exposed 9M38M1 Missiles
    for (const tz of [-1.06, 1.06]) {
      addTrackedRun(chassis, 3.86, tz, 0.25, 7, pixelMat, tireMat, darkMetal, hullOlive, hydraulicChrome);
    }
    addBox(chassis, 3.6, 0.54, 1.7, pixelMat, -0.05, 0.68, 0);
    addBox(chassis, 0.92, 0.08, 1.3, perfMetalMat, -1.16, 0.96, 0);
    addCagedHeadlight(chassis, 1.76, 0.7, -0.58, lightGlow, darkMetal);
    addCagedHeadlight(chassis, 1.76, 0.7, 0.58, lightGlow, darkMetal);

    addBox(turret, 1.64, 0.38, 1.56, pixelTurretMat, -0.05, 0.22, 0);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.36, 16, 12), mats.patriotNoseMat);
    dome.scale.set(1.2, 0.78, 0.95);
    dome.position.set(0.92, 0.42, 0);
    turret.add(dome);
    addBox(turret, 0.24, 0.2, 0.22, darkMetal, 0.98, 0.56, 0.42);
    addBox(turret, 0.05, 0.14, 0.14, lensGlassMat, 1.1, 0.56, 0.42);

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
    addHydraulicElevCylinder(turret, -0.3, 0.18, -0.44, 0.24, 0.48, -0.44, darkMetal, hydraulicChrome);
    addHydraulicElevCylinder(turret, -0.3, 0.18, 0.44, 0.24, 0.48, 0.44, darkMetal, hydraulicChrome);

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
        addWheel(chassis, wx, 0.38, wz, 0.38, 0.28, tireMat, hullOlive, darkMetal, shadowMat, hydraulicChrome);
      }
    }
    addBox(chassis, 3.66, 0.72, 1.66, natoMat, -0.04, 0.78, 0);
    const bow = addBox(chassis, 0.84, 0.54, 1.6, natoMat, 1.54, 0.72, 0);
    bow.rotation.z = -0.34;
    for (const vz of [-0.4, 0.4]) {
      addBox(chassis, 0.08, 0.26, 0.42, glassMat, 1.56, 1.04, vz);
    }
    addCagedHeadlight(chassis, 1.94, 0.66, -0.58, lightGlow, darkMetal);
    addCagedHeadlight(chassis, 1.94, 0.66, 0.58, lightGlow, darkMetal);
    addBox(chassis, 0.82, 0.07, 1.24, perfMetalMat, -1.2, 1.15, 0);

    addBox(turret, 1.32, 0.44, 1.05, natoTurretMat, 0, 0.24, 0);
    const trackDish = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.24, 0.14, 14),
      mats.radarLightMetal,
    );
    trackDish.rotation.z = Math.PI / 2;
    trackDish.position.set(0.72, 0.48, 0);
    turret.add(trackDish);
    addBox(turret, 0.16, 0.58, 0.22, darkMetal, -0.18, 0.74, 0);
    addBox(turret, 0.14, 0.52, 1.2, mats.searchBarMat, -0.18, 1.12, 0);
    addBox(turret, 0.04, 0.46, 1.14, perfMetalMat, -0.11, 1.12, 0);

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
        addBox(podGroup, 0.08, 0.26, 0.22, mats.patriotBandMat, 0.58, 0, cz);
        addBox(podGroup, 0.08, 0.26, 0.22, mats.patriotBandMat, -0.38, 0, cz);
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
      addTrackedRun(chassis, 3.78, tz, 0.25, 6, natoMat, tireMat, darkMetal, hullOlive, hydraulicChrome);
    }
    addBox(chassis, 3.52, 0.54, 1.66, natoMat, -0.05, 0.68, 0);
    addBox(chassis, 0.88, 0.08, 1.24, perfMetalMat, -1.16, 0.96, 0);
    addCagedHeadlight(chassis, 1.72, 0.7, -0.58, lightGlow, darkMetal);
    addCagedHeadlight(chassis, 1.72, 0.7, 0.58, lightGlow, darkMetal);

    addBox(turret, 1.54, 0.58, 1.32, natoTurretMat, -0.06, 0.32, 0);
    const trackDish = new THREE.Mesh(new THREE.SphereGeometry(0.25, 14, 10), mats.radarLightMetal);
    trackDish.scale.set(0.55, 1, 1);
    trackDish.position.set(0.84, 0.48, 0);
    turret.add(trackDish);
    addBox(turret, 0.22, 0.2, 0.2, darkMetal, 0.72, 0.64, -0.34);
    addBox(turret, 0.04, 0.14, 0.14, lensGlassMat, 0.84, 0.64, -0.34);
    addBox(turret, 0.14, 0.46, 0.18, darkMetal, -0.68, 0.74, 0);
    addBox(turret, 0.16, 0.36, 1.18, mats.searchBarMat, -0.68, 1.04, 0);
    addBox(turret, 0.04, 0.32, 1.12, perfMetalMat, -0.6, 1.04, 0);

    for (const gz of [-0.74, 0.74]) {
      const gun = new THREE.Group();
      gun.position.set(0.18, 0.36, gz);
      gun.rotation.z = isMenuShowcase ? 0.32 : 0.36;
      addBox(gun, 0.54, 0.24, 0.22, hullOlive, 0, 0, 0);
      for (const bz of [-0.055, 0.055]) {
        addPerforatedAutocannon(gun, 0.2, 0, bz, 1.44, 0.032, gunSteel, perfMetalMat, darkMetal);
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
          } else {
            const bore = new THREE.Mesh(
              new THREE.CylinderGeometry(0.072, 0.072, 0.04, 10),
              mats.openHoleMat,
            );
            bore.rotation.z = -Math.PI / 2;
            bore.position.set(0.93, ty, tz);
            rack.add(bore);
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
      addTrackedRun(chassis, 4.12, tz, 0.27, 7, natoMat, tireMat, darkMetal, hullOlive, hydraulicChrome);
    }
    addBox(chassis, 3.86, 0.7, 1.82, natoMat, -0.05, 0.78, 0);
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
      steelMat: exhaustSteelMat,
      perfMetal: perfMetalMat,
      includeWhip: true,
    });
    addCagedHeadlight(chassis, 1.92, 0.84, -0.64, lightGlow, darkMetal);
    addCagedHeadlight(chassis, 1.92, 0.84, 0.64, lightGlow, darkMetal);
    addOutriggerLeg(chassis, -1.78, -0.88, -2.04, -1.42, 0.62, darkMetal, hydraulicChrome, shadowMat, 0.25);
    addOutriggerLeg(chassis, -1.78, 0.88, -2.04, 1.42, 0.62, darkMetal, hydraulicChrome, shadowMat, 0.25);

    addBox(chassis, 0.18, 1.55, 0.18, darkMetal, 0.58, 1.75, 0);
    addBox(chassis, 0.18, 0.48, 0.88, mats.radarArrayMat, 0.66, 2.52, 0);
    addBox(chassis, 0.04, 0.38, 0.78, perfMetalMat, 0.76, 2.52, 0);

    const elevGroup = new THREE.Group();
    elevGroup.rotation.z = isMenuShowcase ? 0.36 : 0.44;
    addBox(elevGroup, 0.34, 2.2, 1.36, natoTurretMat, -0.14, 1.15, 0);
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
      } else {
        const bore = new THREE.Mesh(
          new THREE.CylinderGeometry(0.165, 0.165, 0.08, 14),
          mats.openHoleMat,
        );
        bore.position.set(0.06, 2.51, cz);
        elevGroup.add(bore);
      }
    }
    turret.add(elevGroup);
    addHydraulicElevCylinder(turret, 0.46, -0.14, -0.48, -0.22, 0.82, -0.48, darkMetal, hydraulicChrome);
    addHydraulicElevCylinder(turret, 0.46, -0.14, 0.48, -0.22, 0.82, 0.48, darkMetal, hydraulicChrome);
    addUmbilicalCable(
      turret,
      new THREE.Vector3(0.32, -0.06, 0.62),
      new THREE.Vector3(0.48, 0.5, 0.8),
      new THREE.Vector3(-0.1, 0.9, 0.66),
      umbilicalMat,
    );

    return {
      chassis,
      turret,
      turretAnchor: new THREE.Vector3(-1.3, 0.92, 0),
      turretRotates: false,
    };
  }

  // 'patriot' — Full Articulated M983 HEMTT 8x8 Tractor + Fifth Wheel + M860 Semi-Trailer +
  // 4 Diagonally Splayed Outriggers w/ Circular Footpads + U-Shaped Turntable Cradle + Split 2+2 Quad-Pack!
  for (const wx of [1.22, 1.62, 2.28, 2.68]) {
    for (const wz of [-0.76, 0.76]) {
      addWheel(chassis, wx, 0.28, wz, 0.28, 0.22, tireMat, hullOlive, darkMetal, shadowMat, hydraulicChrome);
    }
  }
  addBox(chassis, 2.38, 0.18, 1.2, darkMetal, 1.78, 0.42, 0);
  addBox(chassis, 0.58, 0.14, 0.78, darkMetal, 0.94, 0.52, 0);
  addBox(chassis, 1.02, 0.78, 1.46, natoMat, 2.36, 0.88, 0);
  addBox(chassis, 0.88, 0.05, 1.32, mats.patriotNoseMat, 2.35, 1.28, 0);
  addBox(chassis, 0.08, 0.3, 0.54, glassMat, 2.86, 0.98, -0.34);
  addBox(chassis, 0.08, 0.3, 0.54, glassMat, 2.86, 0.98, 0.34);
  addBox(chassis, 0.06, 0.18, 1.12, perfMetalMat, 2.87, 0.68, 0);
  addBox(chassis, 0.14, 0.14, 1.5, darkMetal, 2.91, 0.44, 0);
  addCagedHeadlight(chassis, 2.87, 0.56, -0.52, lightGlow, darkMetal);
  addCagedHeadlight(chassis, 2.87, 0.56, 0.52, lightGlow, darkMetal);
  addCabDetails(chassis, {
    cabFrontX: 2.86,
    cabRoofY: 1.3,
    cabCenterX: 2.36,
    cabWidth: 1.46,
    glassY: 0.98,
    hatchMat: natoTurretMat,
    darkMetal,
    steelMat: exhaustSteelMat,
    perfMetal: perfMetalMat,
    fuelTankPos: [1.55, 0.48, 0.72],
    includeWhip: false,
  });
  addBox(chassis, 0.86, 0.62, 1.4, natoMat, 1.42, 0.78, 0);
  addBox(chassis, 0.56, 0.06, 1.08, perfMetalMat, 1.42, 1.11, 0);
  addBox(chassis, 0.36, 0.08, 0.42, mats.patriotBandMat, 1.62, 1.12, -0.44);
  for (const ez of [-0.66, 0.66]) {
    const stack = new THREE.Mesh(
      new THREE.CylinderGeometry(0.048, 0.048, 0.72, 10),
      exhaustSteelMat,
    );
    stack.position.set(1.86, 1.08, ez);
    chassis.add(stack);
    const shield = new THREE.Mesh(
      new THREE.CylinderGeometry(0.068, 0.068, 0.42, 10),
      perfMetalMat,
    );
    shield.position.set(1.86, 1.04, ez);
    chassis.add(shield);
  }

  // 2) M860 Semi-Trailer (rear -x side: x from -2.65 to +0.85)
  for (const wx of [-2.22, -1.72]) {
    for (const wz of [-0.78, 0.78]) {
      addWheel(chassis, wx, 0.28, wz, 0.28, 0.22, tireMat, hullOlive, darkMetal, shadowMat, hydraulicChrome);
    }
  }
  addBox(chassis, 3.5, 0.22, 1.52, natoMat, -0.92, 0.5, 0);
  addBox(chassis, 0.88, 0.16, 1.26, darkMetal, 0.55, 0.58, 0);
  addBox(chassis, 0.98, 0.34, 1.58, hullOlive, -0.42, 0.66, 0);
  addBox(chassis, 0.76, 0.08, 1.2, perfMetalMat, -0.42, 0.84, 0);
  addOutriggerLeg(chassis, -1.68, -0.7, -2.08, -1.42, 0.48, mats.capLightMat, hydraulicChrome, shadowMat, 0.25);
  addOutriggerLeg(chassis, -1.68, 0.7, -2.08, 1.42, 0.48, mats.capLightMat, hydraulicChrome, shadowMat, 0.25);
  addOutriggerLeg(chassis, 0.08, -0.7, 0.42, -1.4, 0.48, mats.capLightMat, hydraulicChrome, shadowMat, 0.25);
  addOutriggerLeg(chassis, 0.08, 0.7, 0.42, 1.4, 0.48, mats.capLightMat, hydraulicChrome, shadowMat, 0.25);

  addBox(chassis, 0.78, 0.66, 1.3, natoMat, -2.26, 0.92, 0);
  addBox(chassis, 0.54, 0.06, 0.94, perfMetalMat, -2.26, 1.26, 0);
  addBox(chassis, 0.42, 0.46, 0.46, mats.patriotCanMat, -2.42, 1.36, -0.22);
  addBox(chassis, 0.3, 0.24, 0.38, darkMetal, -2.42, 1.28, 0.34);
  const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.02, 1.25, 8), darkMetal);
  ant.rotation.x = Math.PI / 2;
  ant.rotation.z = -0.18;
  ant.position.set(-2.05, 0.95, 1.05);
  chassis.add(ant);

  const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.7, 0.2, 20), mats.capLightMat);
  ring.position.set(-0.82, 0.72, 0);
  chassis.add(ring);

  // 3) Turret: Visible U-shaped Rear Elevation Cradle Ring + Hydraulic Cylinders + Umbilical Cables + Split 2+2 Quad-Pack!
  const uArc = new THREE.Mesh(
    new THREE.TorusGeometry(0.56, 0.11, 10, 20, Math.PI * 1.15),
    mats.capLightMat,
  );
  uArc.rotation.x = Math.PI / 2;
  uArc.rotation.z = Math.PI * 0.425;
  uArc.position.set(-0.62, 0.24, 0);
  turret.add(uArc);
  addBox(turret, 0.85, 0.16, 0.18, mats.capLightMat, -0.22, 0.24, -0.56);
  addBox(turret, 0.85, 0.16, 0.18, mats.capLightMat, -0.22, 0.24, 0.56);
  addBox(turret, 0.26, 0.18, 0.95, darkMetal, -1.04, 0.26, 0);

  const cradle = new THREE.Group();
  cradle.rotation.z = isMenuShowcase ? 0.58 : 0.6;
  addBox(cradle, 1.46, 0.2, 1.46, darkMetal, 0.06, 0.12, 0);

  const canMat = mats.patriotCanMat;
  const bandMat = mats.patriotBandMat;
  const noseCapMat = mats.patriotNoseMat;
  const openHoleMat = mats.openHoleMat;

  const canisterZs = [-0.57, -0.22, 0.22, 0.57];
  for (let i = 0; i < 4; i++) {
    const cz = canisterZs[i];
    const loaded = i < ammo;
    addBox(cradle, 2.42, 0.42, 0.3, loaded ? canMat : darkMetal, 0.24, 0.44, cz);
    for (const bx of [-0.62, -0.04, 0.54, 1.12]) {
      addBox(cradle, 0.085, 0.45, 0.325, bandMat, bx, 0.44, cz);
    }
    addBox(cradle, 0.07, 0.35, 0.25, loaded ? noseCapMat : openHoleMat, 1.46, 0.44, cz);
    addBox(cradle, 0.07, 0.35, 0.25, darkMetal, -0.97, 0.44, cz);
  }
  turret.add(cradle);
  addHydraulicElevCylinder(turret, -0.45, 0.24, -0.56, 0.15, 0.62, -0.56, darkMetal, hydraulicChrome);
  addHydraulicElevCylinder(turret, -0.45, 0.24, 0.56, 0.15, 0.62, 0.56, darkMetal, hydraulicChrome);
  addUmbilicalCable(
    turret,
    new THREE.Vector3(-0.72, 0.18, 0.55),
    new THREE.Vector3(-0.88, 0.48, 0.72),
    new THREE.Vector3(-0.35, 0.58, 0.62),
    umbilicalMat,
  );

  return {
    chassis,
    turret,
    turretAnchor: new THREE.Vector3(-0.82, 0.82, 0),
    turretRotates: true,
  };
}
