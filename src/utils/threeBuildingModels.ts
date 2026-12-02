import * as THREE from 'three';
import type { BuildingId } from '../data/munitions';
import { getPbrTextureSet } from './threeTextures';

function addShadowDisc(
  parent: THREE.Group,
  x: number,
  z: number,
  rx: number,
  rz: number,
  opacity = 0.55,
  y = 0.015,
) {
  const tex = getPbrTextureSet().contactShadowMap;
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    opacity,
    depthWrite: false,
  });
  const geo = new THREE.PlaneGeometry(rx * 2, rz * 2);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(x, y, z);
  mesh.renderOrder = 1;
  parent.add(mesh);
}

function makeBox(
  w: number,
  h: number,
  d: number,
  mat: THREE.Material,
  x: number,
  yCenter: number,
  z: number,
  castShadow = true,
  receiveShadow = true,
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, yCenter, z);
  m.castShadow = castShadow;
  m.receiveShadow = receiveShadow;
  return m;
}

function addFoundation(
  group: THREE.Group,
  w: number,
  d: number,
  mat: THREE.Material,
  h = 0.16,
) {
  addShadowDisc(group, 0, 0, w * 0.68, d * 0.68, 0.58, 0.005);
  const pad = makeBox(w, h, d, mat, 0, h / 2, 0, false, true);
  group.add(pad);
}

function add3DTree(group: THREE.Group, x: number, z: number, scale = 1, baseY = 0.16) {
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4b3828, roughness: 0.92 });
  const leafMatA = new THREE.MeshStandardMaterial({ color: 0x356127, roughness: 0.86 });
  const leafMatB = new THREE.MeshStandardMaterial({ color: 0x497934, roughness: 0.82 });

  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055 * scale, 0.085 * scale, 0.36 * scale, 7),
    trunkMat,
  );
  trunk.position.set(x, baseY + 0.18 * scale, z);
  trunk.castShadow = true;
  group.add(trunk);

  const c1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24 * scale, 1), leafMatA);
  c1.position.set(x, baseY + 0.45 * scale, z);
  c1.castShadow = true;
  group.add(c1);

  const c2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.17 * scale, 1), leafMatB);
  c2.position.set(x - 0.08 * scale, baseY + 0.56 * scale, z + 0.07 * scale);
  c2.castShadow = true;
  group.add(c2);
}

function addTinyCar(group: THREE.Group, x: number, z: number, colorHex: number, rotY = 0, baseY = 0.16) {
  const carG = new THREE.Group();
  carG.position.set(x, baseY, z);
  carG.rotation.y = rotY;
  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: colorHex,
    roughness: 0.32,
    metalness: 0.42,
    clearcoat: 0.72,
  });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x162230, roughness: 0.14, metalness: 0.75 });
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x14171c, roughness: 0.92 });
  const headMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xfde68a,
    emissiveIntensity: 0.7,
  });
  const tailMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xdc2626,
    emissiveIntensity: 0.6,
  });

  carG.add(makeBox(0.4, 0.105, 0.195, bodyMat, 0, 0.075, 0));
  carG.add(makeBox(0.21, 0.078, 0.165, glassMat, -0.02, 0.158, 0));
  carG.add(makeBox(0.02, 0.032, 0.04, headMat, 0.2, 0.078, -0.06, false, false));
  carG.add(makeBox(0.02, 0.032, 0.04, headMat, 0.2, 0.078, 0.06, false, false));
  carG.add(makeBox(0.02, 0.032, 0.04, tailMat, -0.2, 0.078, -0.06, false, false));
  carG.add(makeBox(0.02, 0.032, 0.04, tailMat, -0.2, 0.078, 0.06, false, false));
  for (const wx of [-0.12, 0.12]) {
    for (const wz of [-0.095, 0.095]) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.032, 10), wheelMat);
      w.rotation.x = Math.PI / 2;
      w.position.set(wx, 0.042, wz);
      carG.add(w);
    }
  }
  group.add(carG);
}

function addStreetLight(
  group: THREE.Group,
  x: number,
  z: number,
  baseY: number,
  steelMat: THREE.Material,
  armDirX = 0,
  armDirZ = 0,
) {
  const lampMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xfde047,
    emissiveIntensity: 0.9,
  });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.028, 0.62, 8), steelMat);
  pole.position.set(x, baseY + 0.31, z);
  pole.castShadow = true;
  group.add(pole);

  const arm = makeBox(
    armDirX !== 0 ? 0.18 : 0.04,
    0.03,
    armDirZ !== 0 ? 0.18 : 0.04,
    steelMat,
    x + armDirX * 0.08,
    baseY + 0.61,
    z + armDirZ * 0.08,
  );
  group.add(arm);
  group.add(
    makeBox(
      0.07,
      0.028,
      0.05,
      lampMat,
      x + armDirX * 0.15,
      baseY + 0.59,
      z + armDirZ * 0.15,
      false,
      false,
    ),
  );
}

function addPerimeterFence(
  group: THREE.Group,
  w: number,
  d: number,
  baseY: number,
  postMat: THREE.Material,
  gateMat: THREE.Material,
) {
  const hw = w * 0.48;
  const hd = d * 0.48;
  const fenceH = 0.24;
  // Corners + mid posts
  for (const px of [-hw, 0, hw]) {
    for (const pz of [-hd, 0, hd]) {
      if (px === 0 && pz === 0) continue;
      if (pz === hd && Math.abs(px) < 0.2) continue; // Gate opening in front
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, fenceH + 0.04, 6), postMat);
      post.position.set(px, baseY + fenceH / 2, pz);
      group.add(post);
    }
  }
  // Perimeter rails (leave gap in front center for security gate)
  group.add(makeBox(w * 0.96, 0.022, 0.022, postMat, 0, baseY + fenceH, -hd));
  group.add(makeBox(0.022, 0.022, d * 0.96, postMat, -hw, baseY + fenceH, 0));
  group.add(makeBox(0.022, 0.022, d * 0.96, postMat, hw, baseY + fenceH, 0));
  group.add(makeBox(w * 0.34, 0.022, 0.022, postMat, -hw * 0.66, baseY + fenceH, hd));
  group.add(makeBox(w * 0.34, 0.022, 0.022, postMat, hw * 0.66, baseY + fenceH, hd));

  // Security barrier gate arm + guard kiosk
  group.add(makeBox(0.32, 0.28, 0.26, gateMat, -0.58, baseY + 0.14, hd + 0.05));
  group.add(
    makeBox(
      0.72,
      0.032,
      0.032,
      new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.45 }),
      -0.02,
      baseY + 0.18,
      hd + 0.03,
    ),
  );
}

function addTruckVehicle(
  group: THREE.Group,
  x: number,
  z: number,
  rotY: number,
  baseY: number,
  mode: 'cargo' | 'tanker' | 'military',
  cabColor = 0xd97706,
  cargoColor = 0xe2e8f0,
) {
  const trG = new THREE.Group();
  trG.position.set(x, baseY, z);
  trG.rotation.y = rotY;
  const cabMat = new THREE.MeshStandardMaterial({ color: cabColor, roughness: 0.42, metalness: 0.35 });
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85, metalness: 0.5 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x162230, roughness: 0.14, metalness: 0.78 });
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x111318, roughness: 0.92 });
  const cargoMat = new THREE.MeshStandardMaterial({
    color: cargoColor,
    roughness: mode === 'tanker' ? 0.28 : 0.68,
    metalness: mode === 'tanker' ? 0.65 : 0.18,
  });

  // Chassis frame & cab
  trG.add(makeBox(0.92, 0.05, 0.22, frameMat, 0, 0.075, 0));
  trG.add(makeBox(0.28, 0.24, 0.24, cabMat, 0.32, 0.2, 0));
  trG.add(makeBox(0.04, 0.11, 0.2, glassMat, 0.45, 0.24, 0));
  trG.add(
    makeBox(
      0.02,
      0.03,
      0.045,
      new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xfde047, emissiveIntensity: 0.8 }),
      0.47,
      0.13,
      -0.07,
      false,
      false,
    ),
  );
  trG.add(
    makeBox(
      0.02,
      0.03,
      0.045,
      new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xfde047, emissiveIntensity: 0.8 }),
      0.47,
      0.13,
      0.07,
      false,
      false,
    ),
  );

  if (mode === 'tanker') {
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.135, 0.64, 14), cargoMat);
    tank.rotation.z = Math.PI / 2;
    tank.position.set(-0.16, 0.23, 0);
    tank.castShadow = true;
    trG.add(tank);
    // Top fuel filler domes
    for (const dx of [-0.32, -0.16, 0.0]) {
      const dome = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.04, 8), frameMat);
      dome.position.set(dx, 0.37, 0);
      trG.add(dome);
    }
  } else {
    trG.add(makeBox(0.64, 0.25, 0.25, cargoMat, -0.16, 0.22, 0));
    if (mode === 'military') {
      // Canvas ribs over cargo bed
      for (const rx of [-0.38, -0.18, 0.02]) {
        trG.add(makeBox(0.03, 0.27, 0.26, frameMat, rx, 0.225, 0));
      }
    }
  }

  for (const wx of [-0.36, -0.18, 0.3]) {
    for (const wz of [-0.12, 0.12]) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.04, 10), wheelMat);
      w.rotation.x = Math.PI / 2;
      w.position.set(wx, 0.055, wz);
      trG.add(w);
    }
  }
  group.add(trG);
}

function addHelipadSpot(
  group: THREE.Group,
  padX: number,
  padZ: number,
  baseY: number,
  asphaltMat: THREE.Material,
  radius = 0.85,
) {
  const heliPad = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius + 0.04, 0.05, 24), asphaltMat);
  heliPad.position.set(padX, baseY + 0.025, padZ);
  heliPad.receiveShadow = true;
  group.add(heliPad);

  const ringMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.55 });
  const ring = new THREE.Mesh(new THREE.RingGeometry(radius * 0.72, radius * 0.83, 24), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(padX, baseY + 0.055, padZ);
  group.add(ring);

  const barL = radius * 0.58;
  const barO = radius * 0.2;
  group.add(makeBox(radius * 0.11, 0.012, barL, ringMat, padX - barO, baseY + 0.055, padZ, false, false));
  group.add(makeBox(radius * 0.11, 0.012, barL, ringMat, padX + barO, baseY + 0.055, padZ, false, false));
  group.add(makeBox(barO * 2.1, 0.012, radius * 0.11, ringMat, padX, baseY + 0.055, padZ, false, false));

  const edgeLightMat = new THREE.MeshStandardMaterial({
    color: 0x4ade80,
    emissive: 0x22c55e,
    emissiveIntensity: 1.0,
  });
  for (let a = 0; a < 6; a++) {
    const ang = (a * Math.PI) / 3;
    const lx = padX + Math.cos(ang) * (radius * 0.92);
    const lz = padZ + Math.sin(ang) * (radius * 0.92);
    group.add(makeBox(0.055, 0.035, 0.055, edgeLightMat, lx, baseY + 0.05, lz, false, false));
  }
}

function addRooftopEquipment(
  group: THREE.Group,
  x: number,
  topY: number,
  z: number,
  w: number,
  d: number,
  concreteMat: THREE.Material,
  steelLightMat: THREE.Material,
  steelDarkMat: THREE.Material,
  solarMat?: THREE.Material,
) {
  // Elevator penthouse + louver trim
  group.add(makeBox(w * 0.34, 0.26, d * 0.32, concreteMat, x - w * 0.14, topY + 0.13, z - d * 0.1));
  group.add(makeBox(w * 0.36, 0.04, d * 0.34, steelDarkMat, x - w * 0.14, topY + 0.27, z - d * 0.1));
  // Dual HVAC chiller condensers + vent stacks + ducting
  for (const hx of [x + w * 0.18, x + w * 0.3]) {
    group.add(makeBox(0.16, 0.12, 0.18, steelLightMat, hx, topY + 0.06, z + d * 0.16));
    const fan = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.02, 10), steelDarkMat);
    fan.position.set(hx, topY + 0.125, z + d * 0.16);
    group.add(fan);
  }
  group.add(makeBox(w * 0.26, 0.06, 0.08, steelLightMat, x + w * 0.02, topY + 0.04, z + d * 0.16));
  // Rooftop telecom antenna mast + dish
  const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.018, 0.44, 6), steelLightMat);
  ant.position.set(x - w * 0.28, topY + 0.22, z + d * 0.22);
  group.add(ant);
  group.add(makeBox(0.05, 0.12, 0.03, steelDarkMat, x - w * 0.28, topY + 0.38, z + d * 0.24));
  // Solar array panel tilted slightly if supplied
  if (solarMat) {
    const sp = makeBox(w * 0.38, 0.025, d * 0.28, solarMat, x + w * 0.16, topY + 0.08, z - d * 0.2);
    sp.rotation.x = 0.26;
    group.add(sp);
  }
}

export function buildBuilding3DGroup(id: BuildingId | 'airfield'): THREE.Group {
  const tex = getPbrTextureSet();
  const root = new THREE.Group();

  const concreteMat = new THREE.MeshStandardMaterial({
    map: tex.concreteMap,
    bumpMap: tex.concreteBump,
    bumpScale: 0.028,
    roughness: 0.86,
    metalness: 0.05,
  });
  const asphaltMat = new THREE.MeshStandardMaterial({
    map: tex.asphaltMap,
    roughness: 0.9,
    metalness: 0.04,
  });
  const corrugatedMat = new THREE.MeshStandardMaterial({
    map: tex.corrugatedMap,
    bumpMap: tex.corrugatedBump,
    bumpScale: 0.038,
    roughness: 0.48,
    metalness: 0.62,
  });
  const brickMat = new THREE.MeshStandardMaterial({
    map: tex.brickMap,
    bumpMap: tex.brickBump,
    bumpScale: 0.032,
    roughness: 0.88,
    metalness: 0.02,
  });
  const roofGravelMat = new THREE.MeshStandardMaterial({
    map: tex.roofGravelMap,
    roughness: 0.92,
    metalness: 0.05,
  });
  const solarMat = new THREE.MeshStandardMaterial({
    map: tex.solarMap,
    roughness: 0.2,
    metalness: 0.55,
  });
  const steelDarkMat = new THREE.MeshStandardMaterial({
    color: 0x262d36,
    roughness: 0.4,
    metalness: 0.82,
  });
  const steelLightMat = new THREE.MeshStandardMaterial({
    color: 0x8f9aa6,
    roughness: 0.34,
    metalness: 0.85,
  });
  const roofDarkMat = new THREE.MeshStandardMaterial({
    color: 0x373e48,
    roughness: 0.86,
    metalness: 0.1,
  });

  if (id === 'residential') {
    const courtyardMat = new THREE.MeshStandardMaterial({ color: 0x4f5f42, roughness: 0.92 });
    addFoundation(root, 4.8, 4.6, courtyardMat, 0.14);
    // Paved courtyard road + pedestrian sidewalks + parking bays
    root.add(makeBox(4.4, 0.03, 0.74, asphaltMat, 0, 0.155, 0.35, false, true));
    root.add(makeBox(0.7, 0.03, 3.9, asphaltMat, 0.05, 0.155, 0, false, true));
    root.add(makeBox(4.4, 0.035, 0.14, concreteMat, 0, 0.16, -0.04, false, true));
    const paintMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.6 });
    for (let px = -0.7; px <= 1.6; px += 0.45) {
      root.add(makeBox(0.04, 0.01, 0.26, paintMat, px, 0.174, 0.55, false, false));
    }

    const facadeTex1 = tex.windowFacadeMap.clone();
    facadeTex1.repeat.set(2, 2.6);
    facadeTex1.needsUpdate = true;
    const facadeMat1 = new THREE.MeshStandardMaterial({
      map: facadeTex1,
      bumpMap: tex.windowFacadeBump,
      bumpScale: 0.028,
      roughness: 0.62,
      metalness: 0.16,
    });
    const warmWallMat = new THREE.MeshStandardMaterial({ color: 0xc2b6a2, roughness: 0.85 });
    const terracottaMat = new THREE.MeshStandardMaterial({ color: 0x8b4636, roughness: 0.78 });
    const railMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5, metalness: 0.7 });

    const towers = [
      { x: -1.25, z: -1.05, w: 1.48, h: 2.4, d: 1.18, accent: terracottaMat },
      { x: 1.22, z: -0.95, w: 1.38, h: 1.8, d: 1.25, accent: warmWallMat },
      { x: -1.12, z: 1.3, w: 1.52, h: 1.45, d: 1.08, accent: warmWallMat },
    ];

    for (const t of towers) {
      addShadowDisc(root, t.x, t.z, t.w * 0.75, t.d * 0.75, 0.46, 0.15);
      const bldg = new THREE.Mesh(
        new THREE.BoxGeometry(t.w, t.h, t.d),
        [facadeMat1, facadeMat1, roofGravelMat, concreteMat, facadeMat1, facadeMat1],
      );
      bldg.position.set(t.x, 0.14 + t.h / 2, t.z);
      bldg.castShadow = true;
      bldg.receiveShadow = true;
      root.add(bldg);

      // Ground-floor lobby entrance canopy
      root.add(makeBox(0.46, 0.05, 0.24, steelDarkMat, t.x, 0.42, t.z + t.d / 2 + 0.1));
      root.add(makeBox(0.32, 0.24, 0.06, steelDarkMat, t.x, 0.27, t.z + t.d / 2 + 0.02));

      // Roof parapet rim & full HVAC/solar equipment
      root.add(makeBox(t.w + 0.08, 0.09, t.d + 0.08, t.accent, t.x, 0.14 + t.h + 0.04, t.z));
      addRooftopEquipment(
        root,
        t.x,
        0.14 + t.h + 0.02,
        t.z,
        t.w,
        t.d,
        concreteMat,
        steelLightMat,
        steelDarkMat,
        t.h > 2 ? solarMat : undefined,
      );

      // Protruding concrete balconies + metal guardrails + side-wall AC split condensers
      const floors = Math.floor(t.h / 0.44);
      for (let f = 1; f < floors; f++) {
        const by = 0.14 + f * 0.44;
        const bz = t.z + t.d / 2 + 0.075;
        root.add(makeBox(t.w * 0.56, 0.055, 0.16, concreteMat, t.x, by, bz));
        root.add(makeBox(t.w * 0.56, 0.065, 0.02, railMat, t.x, by + 0.06, bz + 0.07));
        // Side-wall split AC units & glowing stairwell vertical window accent
        root.add(makeBox(0.09, 0.07, 0.05, steelLightMat, t.x + t.w * 0.38, by + 0.08, t.z + t.d / 2 + 0.03));
        root.add(makeBox(0.06, 0.09, 0.11, steelLightMat, t.x + t.w / 2 + 0.03, by + 0.06, t.z + 0.18));
      }
      // Illuminated vertical stairwell glazing strip on right wing
      const stairGlass = new THREE.MeshStandardMaterial({
        color: 0xfef3c7,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.35,
        roughness: 0.25,
      });
      root.add(makeBox(0.14, t.h * 0.84, 0.03, stairGlass, t.x - t.w * 0.37, 0.14 + t.h * 0.45, t.z + t.d / 2 + 0.015));
    }

    // Playground canopy + sandbox + slide + park benches + green hedges + trees + streetlights + cars
    root.add(makeBox(0.68, 0.03, 0.68, new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.9 }), 1.24, 0.16, 1.24));
    root.add(makeBox(0.32, 0.2, 0.26, new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45 }), 1.15, 0.28, 1.18));
    root.add(makeBox(0.28, 0.04, 0.1, new THREE.MeshStandardMaterial({ color: 0x3b82f6, roughness: 0.4 }), 1.38, 0.22, 1.34));
    root.add(makeBox(0.24, 0.06, 0.09, new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.85 }), 0.65, 0.19, 1.05));
    root.add(makeBox(0.24, 0.06, 0.09, new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.85 }), 0.65, 0.19, 1.48));
    // Bus shelter & utility waste enclosure
    root.add(makeBox(0.55, 0.24, 0.22, steelDarkMat, 1.85, 0.27, 0.12));
    root.add(makeBox(0.58, 0.03, 0.28, new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.25 }), 1.85, 0.4, 0.12));
    add3DTree(root, 1.68, 1.42, 1.05, 0.14);
    add3DTree(root, 0.72, 1.56, 0.88, 0.14);
    add3DTree(root, -0.2, -1.52, 0.95, 0.14);
    add3DTree(root, 1.92, -1.72, 0.85, 0.14);
    add3DTree(root, -2.05, 0.1, 0.9, 0.14);
    addStreetLight(root, 0.42, 0.75, 0.15, steelDarkMat, 0, -1);
    addStreetLight(root, -0.35, -0.05, 0.15, steelDarkMat, 0, 1);
    addStreetLight(root, 1.55, 0.75, 0.15, steelDarkMat, 0, -1);
    addTinyCar(root, 0.72, 0.42, 0x3b82f6, Math.PI / 2, 0.17);
    addTinyCar(root, 1.28, 0.42, 0xd97706, Math.PI / 2, 0.17);
    addTinyCar(root, -0.45, 0.35, 0xe2e8f0, Math.PI, 0.17);
    addTinyCar(root, 0.18, -1.18, 0x64748b, 0, 0.17);
    return root;
  }

  if (id === 'factory') {
    addFoundation(root, 4.95, 4.55, concreteMat, 0.16);
    root.add(makeBox(4.7, 0.03, 1.02, asphaltMat, 0, 0.17, 1.58, false, true));

    // Twin sawtooth industrial assembly halls + skylight glazing
    const sawShape = new THREE.Shape();
    sawShape.moveTo(-1.85, 0);
    sawShape.lineTo(1.85, 0);
    sawShape.lineTo(1.85, 1.05);
    sawShape.lineTo(1.2, 1.42);
    sawShape.lineTo(1.2, 1.05);
    sawShape.lineTo(0.2, 1.42);
    sawShape.lineTo(0.2, 1.05);
    sawShape.lineTo(-0.85, 1.42);
    sawShape.lineTo(-0.85, 1.05);
    sawShape.lineTo(-1.85, 1.42);
    sawShape.closePath();

    const hallGeo = new THREE.ExtrudeGeometry(sawShape, {
      depth: 1.55,
      bevelEnabled: true,
      bevelThickness: 0.03,
      bevelSize: 0.03,
      bevelSegments: 2,
    });
    const hall1 = new THREE.Mesh(hallGeo, corrugatedMat);
    hall1.position.set(-0.22, 0.16, -1.68);
    hall1.castShadow = true;
    hall1.receiveShadow = true;
    root.add(hall1);

    const hall2 = new THREE.Mesh(hallGeo, brickMat);
    hall2.scale.set(0.92, 0.86, 0.75);
    hall2.position.set(-0.3, 0.16, 0.15);
    hall2.castShadow = true;
    hall2.receiveShadow = true;
    root.add(hall2);

    // Sawtooth northlight skylight strips
    const skylightMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.2,
      roughness: 0.2,
    });
    for (const sx of [-1.25, -0.25, 0.78]) {
      root.add(makeBox(0.04, 0.28, 1.42, skylightMat, sx + 0.35, 1.38, -0.92));
    }
    // Roll-up loading bay doors with hazard trim
    for (const dx of [-1.1, -0.2, 0.7]) {
      root.add(makeBox(0.54, 0.56, 0.08, steelDarkMat, dx, 0.44, 1.31));
      root.add(makeBox(0.6, 0.08, 0.12, new THREE.MeshStandardMaterial({ map: tex.hazardMap }), dx, 0.76, 1.31));
    }

    // Tall brick/concrete smokestack with red/white aviation stripes + maintenance ladder
    const stackX = 1.84;
    const stackZ = -1.25;
    const stackBase = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 2.8, 16), brickMat);
    stackBase.position.set(stackX, 0.16 + 1.4, stackZ);
    stackBase.castShadow = true;
    root.add(stackBase);
    const whiteBand = new THREE.Mesh(
      new THREE.CylinderGeometry(0.195, 0.21, 0.25, 16),
      new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.6 }),
    );
    whiteBand.position.set(stackX, 2.42, stackZ);
    root.add(whiteBand);
    const redBand = new THREE.Mesh(
      new THREE.CylinderGeometry(0.185, 0.198, 0.26, 16),
      new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.55 }),
    );
    redBand.position.set(stackX, 2.7, stackZ);
    root.add(redBand);
    root.add(makeBox(0.06, 2.4, 0.06, steelDarkMat, stackX, 1.35, stackZ + 0.22));

    // Overhead pipe bridge & external steel silos with conical hoppers + cyclone dust collector + cooling tank
    root.add(makeBox(1.85, 0.12, 0.26, steelLightMat, 0.5, 1.32, 0.05));
    const ductPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.2, 10), steelLightMat);
    ductPipe.rotation.z = Math.PI / 2;
    ductPipe.position.set(-0.2, 1.58, -0.8);
    root.add(ductPipe);
    for (const sx of [-1.92, -1.42]) {
      const silo = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 1.45, 16), steelLightMat);
      silo.position.set(sx, 0.16 + 0.725, 1.5);
      silo.castShadow = true;
      root.add(silo);
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.24, 16), steelDarkMat);
      cone.position.set(sx, 0.16 + 1.56, 1.5);
      root.add(cone);
    }
    // Rooftop turbine exhaust fans on main hall
    for (const vx of [-1.45, -0.55, 0.35]) {
      const fanHousing = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.2, 12), steelLightMat);
      fanHousing.position.set(vx, 1.52, -0.9);
      root.add(fanHousing);
    }

    // Yard overhead gantry crane spanning loading bay + cargo semi-truck + containers + drums
    const hazardMat = new THREE.MeshStandardMaterial({ map: tex.hazardMap, roughness: 0.48 });
    for (const gx of [-0.95, 1.25]) {
      for (const gz of [1.22, 1.98]) {
        root.add(makeBox(0.07, 0.95, 0.07, hazardMat, gx, 0.64, gz));
      }
    }
    root.add(makeBox(2.38, 0.11, 0.14, hazardMat, 0.15, 1.12, 1.6));
    root.add(makeBox(0.24, 0.14, 0.24, steelDarkMat, 0.35, 1.03, 1.6));
    addTruckVehicle(root, -0.2, 1.65, 0, 0.18, 'cargo', 0x2563eb, 0xf1f5f9);
    root.add(makeBox(0.75, 0.3, 0.32, new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.6 }), 1.58, 0.31, 1.38));
    root.add(makeBox(0.75, 0.3, 0.32, new THREE.MeshStandardMaterial({ color: 0xc2410c, roughness: 0.6 }), 1.58, 0.31, 1.74));
    addPerimeterFence(root, 4.82, 4.42, 0.16, steelDarkMat, concreteMat);
    addStreetLight(root, -2.1, 1.95, 0.16, steelDarkMat, 1, 0);
    addStreetLight(root, 2.1, 1.95, 0.16, steelDarkMat, -1, 0);
    return root;
  }

  if (id === 'gas-station') {
    addFoundation(root, 4.7, 4.3, asphaltMat, 0.14);
    root.add(makeBox(3.6, 0.04, 2.45, concreteMat, -0.25, 0.16, 0.25, false, true));

    // Convenience store / operator kiosk with illuminated glass storefront & rooftop AC
    const shopMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.62 });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0x7dd3fc,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.3,
      roughness: 0.12,
      metalness: 0.4,
      clearcoat: 1.0,
    });
    root.add(makeBox(1.88, 0.86, 1.08, shopMat, -0.95, 0.58, -1.25));
    root.add(makeBox(1.56, 0.54, 0.06, glassMat, -0.95, 0.52, -0.7));
    root.add(makeBox(2.08, 0.12, 1.28, new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.4 }), -0.95, 1.06, -1.25));
    addRooftopEquipment(root, -0.95, 1.12, -1.25, 1.8, 1.0, concreteMat, steelLightMat, steelDarkMat, solarMat);

    // Elevated fuel forecourt canopy with illuminated under-lights
    const canopyMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.35, metalness: 0.3 });
    const fasciaMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xd97706,
      emissiveIntensity: 0.28,
      roughness: 0.38,
    });
    root.add(makeBox(2.92, 0.14, 1.9, canopyMat, 0.1, 1.5, 0.48));
    root.add(makeBox(2.98, 0.1, 1.96, fasciaMat, 0.1, 1.58, 0.48));
    const ledMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfef3c7, emissiveIntensity: 0.9 });
    for (const lx of [-0.6, 0.8]) {
      root.add(makeBox(0.5, 0.02, 0.14, ledMat, lx, 1.42, 0.1, false, false));
      root.add(makeBox(0.5, 0.02, 0.14, ledMat, lx, 1.42, 0.85, false, false));
    }

    for (const cx of [-0.95, 1.15]) {
      for (const cz of [-0.22, 1.18]) {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.078, 1.34, 12), steelLightMat);
        col.position.set(cx, 0.81, cz);
        col.castShadow = true;
        root.add(col);
        root.add(makeBox(0.22, 0.14, 0.22, new THREE.MeshStandardMaterial({ map: tex.hazardMap }), cx, 0.23, cz));
      }
    }

    // 4 double-sided fuel dispensers on concrete curbs + yellow crash bollards
    const pumpBody = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 });
    const pumpHead = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45 });
    const bollardMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.45 });
    for (const px of [-0.55, 0.72]) {
      for (const pz of [0.1, 0.85]) {
        root.add(makeBox(0.42, 0.06, 0.24, concreteMat, px, 0.19, pz));
        root.add(makeBox(0.24, 0.42, 0.14, pumpBody, px, 0.43, pz));
        root.add(makeBox(0.26, 0.1, 0.16, pumpHead, px, 0.65, pz));
        for (const bx of [px - 0.24, px + 0.24]) {
          const bol = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.24, 8), bollardMat);
          bol.position.set(bx, 0.28, pz);
          root.add(bol);
        }
      }
    }

    // Car wash bay beside convenience shop + underground fuel tank manhole hatches
    root.add(makeBox(0.95, 0.78, 1.05, shopMat, 0.56, 0.54, -1.25));
    root.add(makeBox(0.68, 0.56, 0.06, glassMat, 0.56, 0.45, -0.71));
    root.add(makeBox(1.04, 0.1, 1.15, fasciaMat, 0.56, 0.96, -1.25));
    for (const mx of [-1.65, -1.35, -1.05]) {
      const hatch = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.025, 12), steelDarkMat);
      hatch.position.set(mx, 0.16, 1.55);
      root.add(hatch);
    }
    // Outdoor cafe umbrella tables + air/vacuum station
    for (const tx of [-1.55, -0.95]) {
      const umb = new THREE.Mesh(
        new THREE.ConeGeometry(0.22, 0.12, 8),
        new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.6 }),
      );
      umb.position.set(tx, 0.48, -0.45);
      root.add(umb);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.34, 6), steelDarkMat);
      pole.position.set(tx, 0.31, -0.45);
      root.add(pole);
    }

    // Fuel price totem pylon with LED strips + detailed cylindrical fuel tanker unloading
    root.add(makeBox(0.32, 1.95, 0.14, steelDarkMat, 1.95, 1.12, -1.25));
    root.add(makeBox(0.36, 0.72, 0.16, fasciaMat, 1.95, 1.72, -1.25));
    root.add(makeBox(0.28, 0.12, 0.18, ledMat, 1.95, 1.48, -1.25, false, false));
    root.add(makeBox(0.28, 0.12, 0.18, ledMat, 1.95, 1.24, -1.25, false, false));
    addTruckVehicle(root, 1.62, 0.25, Math.PI / 2, 0.16, 'tanker', 0xea580c, 0xdbeafe);
    addTinyCar(root, -0.55, 0.46, 0xef4444, 0.05, 0.18);
    addTinyCar(root, 0.72, 1.22, 0xe2e8f0, -0.04, 0.18);
    add3DTree(root, -2.05, -1.65, 0.85, 0.14);
    add3DTree(root, 2.02, 1.75, 0.82, 0.14);
    return root;
  }

  if (id === 'oil-depot') {
    const gravelMat = new THREE.MeshStandardMaterial({ color: 0x5c574f, roughness: 0.94 });
    addFoundation(root, 4.95, 4.65, gravelMat, 0.15);

    // Concrete bund containment walls + floodlight masts
    for (const bz of [-2.18, 2.18]) {
      root.add(makeBox(4.75, 0.26, 0.12, concreteMat, 0, 0.27, bz));
    }
    for (const bx of [-2.32, 2.32]) {
      root.add(makeBox(0.12, 0.26, 4.42, concreteMat, bx, 0.27, 0));
    }

    const tankWhiteMat = new THREE.MeshStandardMaterial({ color: 0xd8dfe6, roughness: 0.36, metalness: 0.55 });
    const hazardBandMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.45, metalness: 0.25 });

    // 3 large cylindrical vertical crude oil storage tanks with top perimeter handrails & spiral stair cages
    const tanks = [
      { x: -1.12, z: -0.95, r: 0.85, h: 1.28 },
      { x: 1.05, z: -0.95, r: 0.85, h: 1.28 },
      { x: -1.05, z: 1.05, r: 0.78, h: 1.18 },
    ];
    for (const tk of tanks) {
      addShadowDisc(root, tk.x, tk.z, tk.r * 1.25, tk.r * 1.25, 0.48, 0.16);
      const cyl = new THREE.Mesh(new THREE.CylinderGeometry(tk.r, tk.r, tk.h, 28), tankWhiteMat);
      cyl.position.set(tk.x, 0.15 + tk.h / 2, tk.z);
      cyl.castShadow = true;
      cyl.receiveShadow = true;
      root.add(cyl);

      const band = new THREE.Mesh(
        new THREE.CylinderGeometry(tk.r + 0.012, tk.r + 0.012, 0.16, 28),
        hazardBandMat,
      );
      band.position.set(tk.x, 0.15 + tk.h * 0.78, tk.z);
      root.add(band);

      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(tk.r, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.35),
        steelLightMat,
      );
      dome.scale.set(1, 0.45, 1);
      dome.position.set(tk.x, 0.15 + tk.h - 0.18, tk.z);
      dome.castShadow = true;
      root.add(dome);

      // Top safety handrail ring & vent stack
      const railRing = new THREE.Mesh(
        new THREE.TorusGeometry(tk.r * 0.9, 0.018, 6, 28),
        steelDarkMat,
      );
      railRing.rotation.x = Math.PI / 2;
      railRing.position.set(tk.x, 0.15 + tk.h + 0.08, tk.z);
      root.add(railRing);

      // Vertical external access ladder cage
      root.add(makeBox(0.12, tk.h, 0.08, steelDarkMat, tk.x + tk.r + 0.03, 0.15 + tk.h / 2, tk.z));
    }

    // Spherical LPG Horton pressure sphere on steel legs + cross bracing
    const sphereX = 1.2;
    const sphereZ = 1.05;
    const lpgSphere = new THREE.Mesh(new THREE.SphereGeometry(0.55, 24, 18), tankWhiteMat);
    lpgSphere.position.set(sphereX, 0.86, sphereZ);
    lpgSphere.castShadow = true;
    root.add(lpgSphere);
    for (let a = 0; a < 4; a++) {
      const ang = (a * Math.PI) / 2 + Math.PI / 4;
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.78, 8), steelDarkMat);
      leg.position.set(sphereX + Math.cos(ang) * 0.38, 0.52, sphereZ + Math.sin(ang) * 0.38);
      root.add(leg);
    }

    // Refinery distillation fractionating columns + service platforms + burning flare stack
    for (const [cx, cz, ch, cr] of [
      [1.82, -0.25, 2.15, 0.16],
      [1.82, 0.28, 1.65, 0.13],
    ]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(cr, cr * 1.08, ch, 16), steelLightMat);
      col.position.set(cx, 0.15 + ch / 2, cz);
      col.castShadow = true;
      root.add(col);
      for (const py of [0.85, 1.45]) {
        if (py < ch) {
          const plat = new THREE.Mesh(new THREE.TorusGeometry(cr + 0.06, 0.02, 6, 16), steelDarkMat);
          plat.rotation.x = Math.PI / 2;
          plat.position.set(cx, 0.15 + py, cz);
          root.add(plat);
        }
      }
    }
    // Flare stack with glowing pilot flame tip
    const flare = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.06, 2.35, 10), steelDarkMat);
    flare.position.set(2.05, 1.32, -1.75);
    root.add(flare);
    const flareFlame = new THREE.Mesh(
      new THREE.ConeGeometry(0.11, 0.28, 10),
      new THREE.MeshStandardMaterial({
        color: 0xfde047,
        emissive: 0xf97316,
        emissiveIntensity: 1.8,
        roughness: 0.25,
      }),
    );
    flareFlame.position.set(2.05, 2.6, -1.75);
    root.add(flareFlame);

    // Overhead multi-pipe manifold + red shutoff valves + pump house + tanker loading rack
    for (const pz of [-0.14, -0.02]) {
      const pipeCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-1.1, 0.65, pz),
        new THREE.Vector3(0.0, 0.65, pz),
        new THREE.Vector3(1.5, 0.65, pz),
      ]);
      const pipe = new THREE.Mesh(new THREE.TubeGeometry(pipeCurve, 12, 0.058, 10, false), steelLightMat);
      pipe.castShadow = true;
      root.add(pipe);
    }
    for (const vx of [-0.55, 0.15, 0.65]) {
      const valve = new THREE.Mesh(
        new THREE.CylinderGeometry(0.085, 0.085, 0.04, 10),
        new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4 }),
      );
      valve.position.set(vx, 0.76, -0.08);
      root.add(valve);
    }
    root.add(makeBox(0.84, 0.48, 0.6, corrugatedMat, -0.05, 0.39, 1.48));
    // Loading rack canopy + parked tanker truck
    root.add(makeBox(1.1, 0.08, 0.54, roofDarkMat, 0.92, 0.96, 1.72));
    root.add(makeBox(0.06, 0.8, 0.06, steelDarkMat, 0.45, 0.55, 1.72));
    root.add(makeBox(0.06, 0.8, 0.06, steelDarkMat, 1.38, 0.55, 1.72));
    addTruckVehicle(root, 0.92, 1.74, 0, 0.16, 'tanker', 0x3b82f6, 0xe2e8f0);
    addStreetLight(root, -2.15, 2.0, 0.15, steelDarkMat, 1, -1);
    addStreetLight(root, 2.15, 2.0, 0.15, steelDarkMat, -1, -1);
    return root;
  }

  if (id === 'power-plant') {
    addFoundation(root, 5.15, 4.75, concreteMat, 0.16);

    // Massive Turbine Hall + crane monitor roof + auxiliary boiler house
    root.add(makeBox(2.48, 1.08, 1.68, corrugatedMat, -0.95, 0.7, 0.85));
    root.add(makeBox(2.58, 0.12, 1.78, roofGravelMat, -0.95, 1.28, 0.85));
    root.add(makeBox(1.85, 0.24, 0.65, concreteMat, -0.95, 1.44, 0.85));

    // Twin iconic Hyperbolic Cooling Towers via LatheGeometry + base V-columns
    const hyperPoints: THREE.Vector2[] = [];
    for (let i = 0; i <= 14; i++) {
      const t = i / 14;
      const y = t * 2.2;
      const r = 0.69 - Math.sin(t * Math.PI * 0.82) * 0.24 + t * 0.04;
      hyperPoints.push(new THREE.Vector2(r, y));
    }
    const towerGeo = new THREE.LatheGeometry(hyperPoints, 28);
    const towerMat = new THREE.MeshStandardMaterial({
      map: tex.concreteMap,
      color: 0xd0d6dc,
      roughness: 0.82,
      side: THREE.DoubleSide,
    });
    const darkThroatMat = new THREE.MeshStandardMaterial({ color: 0x141a22, roughness: 0.9 });

    for (const [tx, tz] of [
      [-1.35, -1.05],
      [0.35, -1.15],
    ]) {
      addShadowDisc(root, tx, tz, 0.92, 0.92, 0.5, 0.165);
      const tMesh = new THREE.Mesh(towerGeo, towerMat);
      tMesh.position.set(tx, 0.16, tz);
      tMesh.castShadow = true;
      tMesh.receiveShadow = true;
      root.add(tMesh);

      const throat = new THREE.Mesh(new THREE.CircleGeometry(0.46, 22), darkThroatMat);
      throat.rotation.x = -Math.PI / 2;
      throat.position.set(tx, 2.3, tz);
      root.add(throat);

      const rimBand = new THREE.Mesh(
        new THREE.TorusGeometry(0.5, 0.032, 8, 28),
        new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.55 }),
      );
      rimBand.rotation.x = Math.PI / 2;
      rimBand.position.set(tx, 2.34, tz);
      root.add(rimBand);

      // Diagonal concrete V-support struts around cooling tower base
      for (let sIdx = 0; sIdx < 12; sIdx++) {
        const ang = (sIdx * Math.PI * 2) / 12;
        const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 0.28, 6), concreteMat);
        strut.position.set(tx + Math.cos(ang) * 0.68, 0.26, tz + Math.sin(ang) * 0.68);
        strut.rotation.z = (sIdx % 2 === 0 ? 1 : -1) * 0.34;
        root.add(strut);
      }

      // Soft translucent steam wisp ring emerging above cooling tower throat
      const steamMat = new THREE.MeshStandardMaterial({
        color: 0xf8fafc,
        transparent: true,
        opacity: 0.34,
        roughness: 0.95,
      });
      const steam = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32, 1), steamMat);
      steam.scale.set(1.2, 0.55, 1.2);
      steam.position.set(tx + 0.06, 2.52, tz - 0.04);
      root.add(steam);
    }

    // Tall striped flue stack + inclined fuel/coal conveyor gallery into boiler house
    const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.23, 2.8, 16), concreteMat);
    stack.position.set(1.75, 1.56, -1.15);
    stack.castShadow = true;
    root.add(stack);
    const stackTip = new THREE.Mesh(
      new THREE.CylinderGeometry(0.145, 0.16, 0.36, 16),
      new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.5 }),
    );
    stackTip.position.set(1.75, 2.76, -1.15);
    root.add(stackTip);
    const conv = makeBox(1.55, 0.22, 0.26, steelDarkMat, -0.55, 0.95, 1.75);
    conv.rotation.z = 0.28;
    root.add(conv);

    // Outdoor High-Voltage Switchyard Transformers, Ceramic Bushings & Sagging Overhead Power Lines
    const trfMat = new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.48, metalness: 0.65 });
    const coilGlowMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.55,
      roughness: 0.3,
    });
    for (const tx of [0.85, 1.65]) {
      root.add(makeBox(0.56, 0.54, 0.66, trfMat, tx, 0.43, 0.95));
      for (const bx of [-0.15, 0, 0.15]) {
        const bush = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.32, 8), coilGlowMat);
        bush.position.set(tx + bx, 0.84, 0.95);
        root.add(bush);
        const cable = new THREE.CatmullRomCurve3([
          new THREE.Vector3(tx + bx, 0.98, 0.95),
          new THREE.Vector3(tx + bx, 1.24, 1.3),
          new THREE.Vector3(tx + bx, 1.56, 1.65),
        ]);
        root.add(new THREE.Mesh(new THREE.TubeGeometry(cable, 8, 0.012, 5, false), steelDarkMat));
      }
    }
    // HV switchyard portal gantry frame + circuit breaker cabinets
    root.add(makeBox(0.08, 1.45, 0.08, steelLightMat, 0.45, 0.88, 1.65));
    root.add(makeBox(0.08, 1.45, 0.08, steelLightMat, 2.05, 0.88, 1.65));
    root.add(makeBox(1.72, 0.08, 0.08, steelLightMat, 1.25, 1.58, 1.65));
    addPerimeterFence(root, 4.95, 4.55, 0.16, steelDarkMat, concreteMat);
    return root;
  }

  if (id === 'ammo-depot') {
    const turfMat = new THREE.MeshStandardMaterial({ color: 0x445234, roughness: 0.92 });
    addFoundation(root, 4.85, 4.45, turfMat, 0.14);
    root.add(makeBox(4.35, 0.03, 0.72, concreteMat, 0, 0.15, 0.12, false, true));

    // Earth-bermed arched concrete reinforcement bunkers
    const archShape = new THREE.Shape();
    archShape.moveTo(-0.75, 0);
    archShape.absarc(0, 0, 0.75, Math.PI, 0, true);
    archShape.lineTo(0.75, 0);
    archShape.closePath();

    const archGeo = new THREE.ExtrudeGeometry(archShape, {
      depth: 1.55,
      bevelEnabled: true,
      bevelThickness: 0.05,
      bevelSize: 0.04,
      bevelSegments: 3,
    });

    const bunkerConfigs = [
      { x: -1.15, z: -1.7 },
      { x: 1.05, z: -1.7 },
      { x: -1.15, z: 0.55 },
    ];
    for (const bk of bunkerConfigs) {
      const m = new THREE.Mesh(archGeo, turfMat);
      m.position.set(bk.x, 0.14, bk.z);
      m.castShadow = true;
      m.receiveShadow = true;
      root.add(m);

      // Front reinforced concrete headwall, ventilator stack & steel blast doors
      root.add(makeBox(1.56, 0.82, 0.1, concreteMat, bk.x, 0.55, bk.z + 1.56));
      root.add(makeBox(0.78, 0.55, 0.12, steelDarkMat, bk.x, 0.42, bk.z + 1.58));
      const vent = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.3, 8), steelLightMat);
      vent.position.set(bk.x, 0.98, bk.z + 0.75);
      root.add(vent);
    }

    // Stacked dark green munition crates + cylindrical missile tubes + blast revetment wall + supply truck
    const crateMat = new THREE.MeshStandardMaterial({ map: tex.natoOliveMap, roughness: 0.78 });
    for (let cx = 0.45; cx <= 1.45; cx += 0.48) {
      root.add(makeBox(0.38, 0.25, 0.34, crateMat, cx, 0.27, 1.15));
      root.add(makeBox(0.34, 0.22, 0.3, crateMat, cx + 0.02, 0.49, 1.15));
    }
    // Cylindrical missile canisters on skids + protective blast L-wall
    for (const mz of [0.55, 0.72]) {
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.86, 10), crateMat);
      tube.rotation.z = Math.PI / 2;
      tube.position.set(0.95, 0.24, mz);
      root.add(tube);
    }
    root.add(makeBox(1.45, 0.56, 0.12, concreteMat, 0.95, 0.42, 0.32));
    addTruckVehicle(root, 0.48, 1.68, 0, 0.14, 'military', 0x4d5d3d, 0x3b492f);

    // Opposite corner watchtowers with roof searchlight
    for (const [wx, wz] of [
      [1.95, 1.65],
      [-2.0, -1.75],
    ]) {
      root.add(makeBox(0.38, 1.15, 0.38, steelDarkMat, wx, 0.72, wz));
      root.add(makeBox(0.62, 0.34, 0.62, concreteMat, wx, 1.42, wz));
      root.add(makeBox(0.72, 0.08, 0.72, roofDarkMat, wx, 1.64, wz));
    }
    addPerimeterFence(root, 4.75, 4.35, 0.14, steelDarkMat, concreteMat);
    return root;
  }

  if (id === 'port') {
    const waterMat = new THREE.MeshPhysicalMaterial({
      map: tex.waterMap,
      bumpMap: tex.waterBump,
      bumpScale: 0.04,
      roughness: 0.16,
      metalness: 0.15,
      clearcoat: 0.88,
    });
    const hazardMat = new THREE.MeshStandardMaterial({ map: tex.hazardMap, roughness: 0.5 });

    addShadowDisc(root, 0, 0, 3.3, 3.1, 0.55, 0.005);
    root.add(makeBox(5.1, 0.12, 4.6, waterMat, 0, 0.06, 0, false, true));
    root.add(makeBox(5.1, 0.34, 2.35, concreteMat, 0, 0.17, -1.12, false, true));

    // Quay mooring bollards & rubber fender tires along quay wall
    for (let bx = -2.1; bx <= 2.1; bx += 0.84) {
      const bol = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.14, 8), steelDarkMat);
      bol.position.set(bx, 0.4, -0.02);
      root.add(bol);
    }

    // Quayside customs warehouse & stacked ISO containers
    root.add(makeBox(1.85, 0.74, 0.96, corrugatedMat, -1.45, 0.7, -1.6));
    const containerColors = [0xdc2626, 0x2563eb, 0x16a34a, 0xd97706];
    for (let i = 0; i < 4; i++) {
      root.add(
        makeBox(
          0.62,
          0.26,
          0.28,
          new THREE.MeshStandardMaterial({ color: containerColors[i], roughness: 0.55 }),
          0.35 + (i % 2) * 0.7,
          0.46 + Math.floor(i / 2) * 0.26,
          -1.65,
        ),
      );
    }

    // Two Towering Ship-to-Shore Gantry Cranes with tension cables & operator cab
    for (const gx of [-0.65, 1.15]) {
      for (const lx of [-0.24, 0.24]) {
        for (const lz of [-0.85, -0.15]) {
          root.add(makeBox(0.08, 1.6, 0.08, hazardMat, gx + lx, 1.08, lz));
        }
      }
      root.add(makeBox(0.32, 0.15, 2.6, hazardMat, gx, 1.88, 0.12));
      root.add(makeBox(0.28, 0.18, 0.28, steelDarkMat, gx, 1.75, 0.85));
      // A-frame top apex & backstay cables
      root.add(makeBox(0.18, 0.45, 0.18, hazardMat, gx, 2.15, -0.45));
      const stay = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.75, 6), steelLightMat);
      stay.position.set(gx, 2.1, 0.42);
      stay.rotation.x = 1.32;
      root.add(stay);
    }

    // Docked Container Vessel in Harbor Water (detailed bridge tiers, radar mast, lifeboats, wake & tugboat)
    const hullMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.55, metalness: 0.35 });
    const deckMat = new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.65 });
    const bridgeWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.38 });
    root.add(makeBox(3.55, 0.38, 0.98, hullMat, 0.15, 0.24, 1.05));
    const bow = new THREE.Mesh(new THREE.ConeGeometry(0.49, 0.88, 4), hullMat);
    bow.rotation.z = -Math.PI / 2;
    bow.rotation.x = Math.PI / 4;
    bow.scale.set(1, 1, 0.42);
    bow.position.set(2.18, 0.24, 1.05);
    root.add(bow);
    root.add(makeBox(3.25, 0.05, 0.86, deckMat, 0.1, 0.44, 1.05));
    // Multi-tier bridge superstructure + radar mast + orange enclosed lifeboats
    root.add(makeBox(0.56, 0.56, 0.74, bridgeWhiteMat, -1.25, 0.72, 1.05));
    root.add(makeBox(0.42, 0.26, 0.92, bridgeWhiteMat, -1.24, 1.12, 1.05));
    root.add(makeBox(0.36, 0.1, 0.86, steelDarkMat, -1.24, 1.14, 1.05));
    root.add(makeBox(0.05, 0.38, 0.05, steelLightMat, -1.22, 1.42, 1.05));
    root.add(makeBox(0.05, 0.05, 0.32, steelLightMat, -1.22, 1.52, 1.05));
    root.add(makeBox(0.24, 0.32, 0.24, new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.5 }), -1.42, 1.12, 1.05));
    root.add(makeBox(0.22, 0.1, 0.12, new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.4 }), -1.22, 0.86, 1.48));
    // Harbor yellow safety line along quay + container terminal truck + moored tugboat
    root.add(makeBox(5.0, 0.015, 0.06, new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.5 }), 0, 0.35, -0.02, false, false));
    addTruckVehicle(root, 0.2, -1.1, 0, 0.34, 'cargo', 0xf59e0b, 0x2563eb);
    root.add(makeBox(0.72, 0.18, 0.32, hullMat, 2.02, 0.16, 1.85));
    root.add(makeBox(0.26, 0.22, 0.24, new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.45 }), 2.05, 0.32, 1.85));
    for (let cx = -0.65; cx <= 1.25; cx += 0.62) {
      for (const cz of [0.85, 1.22]) {
        root.add(
          makeBox(
            0.54,
            0.34,
            0.26,
            new THREE.MeshStandardMaterial({
              color: containerColors[Math.abs(Math.round(cx * 3 + cz * 5)) % 4],
              roughness: 0.55,
            }),
            cx,
            0.63,
            cz,
          ),
        );
      }
    }
    return root;
  }

  if (id === 'military-base') {
    const baseDirt = new THREE.MeshStandardMaterial({ color: 0x454d38, roughness: 0.92 });
    const camoMat = new THREE.MeshStandardMaterial({ map: tex.uaPixelCamoMap, roughness: 0.78 });
    addFoundation(root, 4.95, 4.55, baseDirt, 0.15);
    root.add(makeBox(4.35, 0.03, 3.85, concreteMat, 0, 0.16, 0, false, true));

    // Command HQ & Barracks + rooftop comms & HVAC
    root.add(makeBox(1.88, 0.8, 1.18, camoMat, -1.15, 0.56, -1.1));
    root.add(makeBox(1.94, 0.08, 1.24, roofDarkMat, -1.15, 1.0, -1.1));
    addRooftopEquipment(root, -1.15, 1.02, -1.1, 1.75, 1.05, concreteMat, steelLightMat, steelDarkMat);

    // Armored vehicle motor pool revetment with detailed military trucks & APC hull
    root.add(makeBox(1.95, 0.05, 1.32, asphaltMat, -1.05, 0.18, 1.05, false, true));
    addTruckVehicle(root, -1.15, 0.76, 0, 0.2, 'military', 0x4b5c3b, 0x3b4a2f);
    addTruckVehicle(root, -1.15, 1.32, 0, 0.2, 'military', 0x4b5c3b, 0x3b4a2f);
    // Secondary barracks building + fuel tank
    root.add(makeBox(1.15, 0.54, 0.78, concreteMat, 0.35, 0.44, -1.2));
    root.add(makeBox(1.22, 0.06, 0.84, roofDarkMat, 0.35, 0.74, -1.2));
    const baseTank = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.72, 12), new THREE.MeshStandardMaterial({ map: tex.natoOliveMap, roughness: 0.7 }));
    baseTank.rotation.z = Math.PI / 2;
    baseTank.position.set(0.35, 0.35, -0.35);
    root.add(baseTank);

    // Helipad with parked utility helicopter (fuselage, tail boom, 5 rotor blades)
    const padX = 1.2;
    const padZ = 0.85;
    addHelipadSpot(root, padX, padZ, 0.17, asphaltMat, 0.92);
    const heliG = new THREE.Group();
    heliG.position.set(padX, 0.24, padZ);
    heliG.rotation.y = -0.5;
    const heliMat = new THREE.MeshStandardMaterial({ color: 0x3f4e37, roughness: 0.6 });
    heliG.add(makeBox(0.62, 0.22, 0.24, heliMat, 0.08, 0.12, 0));
    heliG.add(makeBox(0.54, 0.08, 0.08, heliMat, -0.45, 0.16, 0));
    heliG.add(makeBox(0.12, 0.18, 0.05, heliMat, -0.7, 0.24, 0));
    heliG.add(makeBox(0.16, 0.12, 0.2, new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.15 }), 0.36, 0.14, 0));
    heliG.add(makeBox(0.95, 0.015, 0.05, steelDarkMat, 0.08, 0.26, 0));
    heliG.add(makeBox(0.05, 0.015, 0.95, steelDarkMat, 0.08, 0.26, 0));
    root.add(heliG);

    // Lattice radar comms tower + perimeter fence & checkpoint gate
    root.add(makeBox(0.34, 1.48, 0.34, steelLightMat, 1.42, 0.9, -1.25));
    const dish = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 16, 12),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.3 }),
    );
    dish.position.set(1.42, 1.75, -1.25);
    root.add(dish);
    addPerimeterFence(root, 4.8, 4.4, 0.15, steelDarkMat, concreteMat);
    return root;
  }

  if (id === 'metallurgy') {
    const slagPad = new THREE.MeshStandardMaterial({ color: 0x322f2d, roughness: 0.92 });
    addFoundation(root, 5.05, 4.65, slagPad, 0.16);

    // Main rolling-mill heavy hall + rooftop monitor vents
    root.add(makeBox(2.68, 1.08, 1.78, corrugatedMat, -0.85, 0.7, 0.95));
    root.add(makeBox(2.24, 0.28, 0.48, steelDarkMat, -0.85, 1.35, 0.95));

    // Giant Blast Furnace Tower (LatheGeometry + external stair rings & inclined skip hoist bridge)
    const bfX = 1.15;
    const bfZ = -0.95;
    const bfPts = [
      new THREE.Vector2(0.75, 0),
      new THREE.Vector2(0.75, 0.55),
      new THREE.Vector2(0.56, 1.35),
      new THREE.Vector2(0.45, 2.08),
      new THREE.Vector2(0.58, 2.18),
      new THREE.Vector2(0.32, 2.48),
    ];
    const bfMesh = new THREE.Mesh(new THREE.LatheGeometry(bfPts, 20), steelDarkMat);
    bfMesh.position.set(bfX, 0.16, bfZ);
    bfMesh.castShadow = true;
    root.add(bfMesh);

    // External blast furnace catwalk rings
    for (const ry of [1.15, 1.95]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.64, 0.035, 8, 20), steelLightMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(bfX, ry, bfZ);
      root.add(ring);
    }

    // Triple hot-blast Cowper stoves + inclined skip-hoist conveyor bridge to blast furnace top
    for (const sx of [-0.62, -0.05, 0.52]) {
      const stove = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 1.78, 16), steelLightMat);
      stove.position.set(sx, 1.05, -1.25);
      stove.castShadow = true;
      root.add(stove);
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 10), steelLightMat);
      cap.position.set(sx, 1.94, -1.25);
      root.add(cap);
    }
    const skipBridge = makeBox(1.85, 0.18, 0.24, steelDarkMat, 1.55, 1.42, 0.18);
    skipBridge.rotation.y = Math.PI / 2;
    skipBridge.rotation.z = -0.82;
    root.add(skipBridge);

    // Overhead hot gas main duct
    const ductCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(bfX, 2.15, bfZ),
      new THREE.Vector3(0.45, 2.3, -1.1),
      new THREE.Vector3(-0.62, 1.98, -1.25),
    ]);
    root.add(new THREE.Mesh(new THREE.TubeGeometry(ductCurve, 12, 0.1, 10, false), steelDarkMat));

    // Glowing molten slag ladle pit + rail torpedo ladle car + stacked hot steel slabs
    const moltenMat = new THREE.MeshStandardMaterial({
      color: 0xf97316,
      emissive: 0xea580c,
      emissiveIntensity: 1.5,
      roughness: 0.35,
    });
    const pit = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.35, 0.26, 16), moltenMat);
    pit.position.set(1.35, 0.29, 1.05);
    root.add(pit);
    root.add(makeBox(0.6, 0.08, 0.6, steelDarkMat, 1.35, 0.2, 1.05));
    // Hot-rolled steel coils / ingots in yard
    for (const cx of [-1.85, -1.42, -1.0]) {
      const coil = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.24, 14), steelLightMat);
      coil.rotation.z = Math.PI / 2;
      coil.position.set(cx, 0.3, -1.2);
      root.add(coil);
    }
    return root;
  }

  if (id === 'railway-hub') {
    const ballastMat = new THREE.MeshStandardMaterial({ color: 0x4b443e, roughness: 0.94 });
    addFoundation(root, 5.15, 4.55, ballastMat, 0.15);

    const railMat = new THREE.MeshStandardMaterial({ map: tex.railTrackMap, roughness: 0.72, metalness: 0.35 });
    for (const rz of [-1.45, -0.55, 0.35, 1.25]) {
      root.add(makeBox(4.95, 0.03, 0.56, railMat, 0, 0.17, rz, false, true));
    }

    // Brick Locomotive Repair Depot + arched clerestory + elevated pedestrian overpass across tracks
    root.add(makeBox(1.88, 0.9, 1.72, brickMat, -1.35, 0.61, -1.0));
    root.add(makeBox(1.94, 0.14, 1.78, corrugatedMat, -1.35, 1.1, -1.0));
    root.add(makeBox(1.5, 0.08, 0.36, concreteMat, 1.05, 0.21, -0.1, false, true));
    root.add(makeBox(1.1, 0.04, 0.28, steelLightMat, 1.05, 0.56, -0.1));
    // Pedestrian overpass bridge spanning tracks
    root.add(makeBox(0.32, 0.14, 3.3, steelLightMat, 0.25, 1.18, -0.05));
    root.add(makeBox(0.12, 1.04, 0.12, steelDarkMat, 0.25, 0.68, -1.68));
    root.add(makeBox(0.12, 1.04, 0.12, steelDarkMat, 0.25, 0.68, 1.58));

    // Overhead catenary steel gantries + contact wire + trackside green/red signal mast
    for (const gx of [-0.15, 1.45]) {
      root.add(makeBox(0.08, 1.18, 0.08, steelLightMat, gx, 0.74, -1.85));
      root.add(makeBox(0.08, 1.18, 0.08, steelLightMat, gx, 0.74, 1.65));
      root.add(makeBox(0.08, 0.08, 3.6, steelLightMat, gx, 1.28, -0.1));
    }
    root.add(makeBox(0.06, 0.75, 0.06, steelDarkMat, 2.1, 0.52, -0.15));
    root.add(makeBox(0.08, 0.14, 0.08, new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x22c55e, emissiveIntensity: 1.2 }), 2.1, 0.85, -0.15, false, false));
    for (const wz of [-0.55, 0.35, 1.25]) {
      root.add(makeBox(4.7, 0.02, 0.02, steelLightMat, 0, 1.2, wz, false, false));
    }

    // Diesel Locomotive with bogies & glowing headlight + Tank & Freight Cars + 2nd Green Train
    const locoMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.42, metalness: 0.45 });
    const tankCarMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.35, metalness: 0.6 });
    const freightMat = new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.7 });

    root.add(makeBox(1.38, 0.42, 0.34, locoMat, 1.1, 0.44, 0.35));
    root.add(makeBox(0.38, 0.16, 0.32, new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 }), 1.58, 0.48, 0.35));
    root.add(
      makeBox(
        0.04,
        0.08,
        0.1,
        new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xfde047, emissiveIntensity: 1.0 }),
        1.8,
        0.44,
        0.35,
        false,
        false,
      ),
    );
    for (const tx of [-0.25, -1.45]) {
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.165, 0.98, 16), tankCarMat);
      tank.rotation.z = Math.PI / 2;
      tank.position.set(tx, 0.44, 0.35);
      tank.castShadow = true;
      root.add(tank);
    }
    for (const fx of [0.95, -0.25, -1.45]) {
      root.add(makeBox(0.98, 0.36, 0.34, freightMat, fx, 0.4, 1.25));
    }
    return root;
  }

  if (id === 'command-center') {
    const gravelMat = new THREE.MeshStandardMaterial({ color: 0x424a42, roughness: 0.9 });
    addFoundation(root, 4.75, 4.45, gravelMat, 0.16);

    const bunkerShape = new THREE.Shape();
    bunkerShape.moveTo(-1.85, 0);
    bunkerShape.lineTo(1.85, 0);
    bunkerShape.lineTo(1.42, 0.98);
    bunkerShape.lineTo(-1.42, 0.98);
    bunkerShape.closePath();

    const bunkerGeo = new THREE.ExtrudeGeometry(bunkerShape, {
      depth: 2.35,
      bevelEnabled: true,
      bevelThickness: 0.05,
      bevelSize: 0.05,
      bevelSegments: 2,
    });
    const bunkerMesh = new THREE.Mesh(bunkerGeo, concreteMat);
    bunkerMesh.position.set(-0.25, 0.16, -1.25);
    bunkerMesh.castShadow = true;
    bunkerMesh.receiveShadow = true;
    root.add(bunkerMesh);

    // Blast doors, armored ventilation hoods, Jersey barriers, backup diesel generator & perimeter fence
    root.add(makeBox(0.95, 0.62, 0.15, steelDarkMat, -0.25, 0.48, 1.13));
    root.add(makeBox(0.45, 0.24, 0.45, steelDarkMat, -1.25, 1.26, -0.45));
    root.add(makeBox(0.55, 0.34, 0.42, steelLightMat, 1.58, 0.33, -1.15));
    for (const jx of [-1.6, -0.8, 0.8, 1.6]) {
      root.add(makeBox(0.55, 0.22, 0.14, concreteMat, jx, 0.27, 1.72));
    }
    addPerimeterFence(root, 4.65, 4.35, 0.16, steelDarkMat, concreteMat);

    // Geodesic SATCOM Radome sphere + parabolic dish + tall comms mast + helipad + comms truck
    const radomeMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.28, metalness: 0.1 });
    const radome = new THREE.Mesh(new THREE.SphereGeometry(0.58, 22, 16), radomeMat);
    radome.position.set(-0.82, 1.54, -0.1);
    radome.castShadow = true;
    root.add(radome);

    const dishPts = [
      new THREE.Vector2(0.01, 0),
      new THREE.Vector2(0.22, 0.05),
      new THREE.Vector2(0.38, 0.18),
    ];
    const dish = new THREE.Mesh(new THREE.LatheGeometry(dishPts, 18), steelLightMat);
    dish.position.set(0.55, 1.36, -0.5);
    dish.rotation.x = Math.PI / 4;
    dish.castShadow = true;
    root.add(dish);

    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.12, 1.68, 8), steelLightMat);
    mast.position.set(0.65, 1.98, 0.4);
    mast.castShadow = true;
    root.add(mast);
    const beacon = new THREE.Mesh(
      new THREE.SphereGeometry(0.08, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 1.5 }),
    );
    beacon.position.set(0.65, 2.84, 0.4);
    root.add(beacon);

    addHelipadSpot(root, 1.55, 0.92, 0.16, asphaltMat, 0.62);
    addTruckVehicle(root, -1.45, 1.25, Math.PI / 2, 0.16, 'military', 0x4b5c3b, 0x3f4e34);
    return root;
  }

  if (id === 'bridge') {
    const waterMat = new THREE.MeshPhysicalMaterial({
      map: tex.waterMap,
      bumpMap: tex.waterBump,
      bumpScale: 0.04,
      roughness: 0.16,
      metalness: 0.15,
      clearcoat: 0.88,
    });
    const bankMat = new THREE.MeshStandardMaterial({ color: 0x4b5a3c, roughness: 0.92 });
    addShadowDisc(root, 0, 0, 3.2, 2.8, 0.5, 0.005);

    root.add(makeBox(5.1, 0.14, 4.1, waterMat, 0, 0.07, 0, false, true));
    root.add(makeBox(1.0, 0.36, 4.1, bankMat, -2.05, 0.18, 0, false, true));
    root.add(makeBox(1.0, 0.36, 4.1, bankMat, 2.05, 0.18, 0, false, true));

    // Concrete river piers with pointed cutwater prows
    for (const px of [-0.95, 0.95]) {
      root.add(makeBox(0.32, 0.72, 1.38, concreteMat, px, 0.36, 0));
      for (const side of [-1, 1]) {
        const prow = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.68, 4), concreteMat);
        prow.position.set(px, 0.35, side * 0.72);
        prow.rotation.y = Math.PI / 4;
        root.add(prow);
      }
    }

    // Multi-lane asphalt bridge roadway + center Jersey divider + concrete parapets + lamps + traffic
    root.add(makeBox(5.1, 0.18, 1.24, concreteMat, 0, 0.72, 0));
    root.add(makeBox(5.1, 0.04, 0.98, asphaltMat, 0, 0.82, 0, false, true));
    root.add(makeBox(5.1, 0.08, 0.06, concreteMat, 0, 0.86, 0));
    const dashMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.5 });
    for (let dx = -2.1; dx <= 2.1; dx += 0.65) {
      root.add(makeBox(0.32, 0.015, 0.03, dashMat, dx, 0.845, -0.24, false, false));
      root.add(makeBox(0.32, 0.015, 0.03, dashMat, dx, 0.845, 0.24, false, false));
    }
    root.add(makeBox(5.1, 0.12, 0.07, steelLightMat, 0, 0.88, -0.56));
    root.add(makeBox(5.1, 0.12, 0.07, steelLightMat, 0, 0.88, 0.56));

    for (const lx of [-1.8, 0, 1.8]) {
      addStreetLight(root, lx, -0.56, 0.82, steelLightMat, 0, 1);
      addStreetLight(root, lx, 0.56, 0.82, steelLightMat, 0, -1);
    }
    addTinyCar(root, -0.45, -0.24, 0x3b82f6, 0, 0.84);
    addTinyCar(root, 1.35, 0.24, 0xe2e8f0, Math.PI, 0.84);
    addTinyCar(root, -1.75, 0.24, 0xef4444, Math.PI, 0.84);
    addTruckVehicle(root, 0.45, -0.24, 0, 0.84, 'cargo', 0x2563eb, 0xf8fafc);

    // Twin A-frame Cable-Stayed Concrete Pylons + red aviation beacons + taut steel stay cables
    const cableMat = new THREE.MeshStandardMaterial({ color: 0xdbeafe, roughness: 0.3, metalness: 0.85 });
    const beaconMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 1.4 });
    for (const px of [-0.95, 0.95]) {
      for (const pz of [-0.56, 0.56]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.95, 0.14), concreteMat);
        leg.position.set(px, 1.65, pz * 0.76);
        leg.rotation.x = pz < 0 ? 0.14 : -0.14;
        leg.castShadow = true;
        root.add(leg);
      }
      root.add(makeBox(0.16, 0.16, 0.7, concreteMat, px, 2.48, 0));
      const bcn = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), beaconMat);
      bcn.position.set(px, 2.6, 0);
      root.add(bcn);

      for (const side of [-1, 1]) {
        for (let k = 1; k <= 3; k++) {
          const targetX = px + side * (k * 0.45);
          for (const pz of [-0.54, 0.54]) {
            const p0 = new THREE.Vector3(px, 2.42 - k * 0.12, pz * 0.6);
            const p1 = new THREE.Vector3(targetX, 0.86, pz);
            const len = p0.distanceTo(p1);
            const cable = new THREE.Mesh(
              new THREE.CylinderGeometry(0.015, 0.015, len, 6),
              cableMat,
            );
            cable.position.copy(p0).lerp(p1, 0.5);
            cable.quaternion.setFromUnitVectors(
              new THREE.Vector3(0, 1, 0),
              p1.clone().sub(p0).normalize(),
            );
            root.add(cable);
          }
        }
      }
    }
    return root;
  }

  if (id === 'fire-station') {
    const yardMat = new THREE.MeshStandardMaterial({ color: 0x45533c, roughness: 0.92 });
    const fireRedMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.56, metalness: 0.14 });
    const darkRedTrimMat = new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.6 });
    const whiteTrimMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.48 });
    const bayDoorGlassMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.28,
      metalness: 0.55,
    });
    const waterTankMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.42, metalness: 0.35 });
    const beaconRedMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xef4444,
      emissiveIntensity: 1.8,
    });
    const beaconBlueMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 1.5,
    });

    addFoundation(root, 4.9, 4.45, yardMat, 0.14);
    // Concrete station apron + asphalt front driveway
    root.add(makeBox(4.35, 0.03, 2.05, concreteMat, 0, 0.155, -0.35, false, true));
    root.add(makeBox(4.65, 0.03, 1.55, asphaltMat, 0, 0.155, 1.25, false, true));
    // Red-white safety driveway markings in front of bays
    for (const bx of [-0.65, 0.72]) {
      root.add(makeBox(0.96, 0.012, 0.08, fireRedMat, bx, 0.172, 0.62, false, false));
      root.add(makeBox(0.96, 0.012, 0.08, whiteTrimMat, bx, 0.172, 0.74, false, false));
    }

    // Main 2-bay firehouse hall
    addShadowDisc(root, 0.15, -0.78, 1.8, 1.15, 0.48, 0.15);
    root.add(makeBox(2.85, 1.16, 1.72, fireRedMat, 0.2, 0.72, -0.82));
    // White fascia & slate roof deck with HVAC/siren
    root.add(makeBox(2.94, 0.11, 1.8, whiteTrimMat, 0.2, 1.32, -0.82));
    root.add(makeBox(2.98, 0.14, 1.84, roofDarkMat, 0.2, 1.44, -0.82));
    addRooftopEquipment(root, 0.45, 1.51, -0.82, 1.8, 1.3, concreteMat, steelLightMat, steelDarkMat);
    // Two tall sectional garage bay doors
    for (const dx of [-0.55, 0.72]) {
      root.add(makeBox(0.94, 0.84, 0.06, bayDoorGlassMat, dx, 0.56, 0.05));
      root.add(makeBox(1.02, 0.07, 0.1, whiteTrimMat, dx, 1.0, 0.06));
      for (const ry of [0.36, 0.58, 0.78]) {
        root.add(makeBox(0.9, 0.03, 0.08, steelLightMat, dx, ry, 0.06));
      }
      // Red/white safety bollards beside bays
      root.add(makeBox(0.06, 0.24, 0.06, fireRedMat, dx - 0.52, 0.26, 0.14));
      root.add(makeBox(0.06, 0.24, 0.06, fireRedMat, dx + 0.52, 0.26, 0.14));
    }

    // Tall hose-drying & watch tower on left side
    addShadowDisc(root, -1.62, -0.92, 0.75, 0.75, 0.5, 0.15);
    root.add(makeBox(0.86, 2.38, 0.88, brickMat, -1.62, 1.33, -0.92));
    root.add(makeBox(0.94, 0.12, 0.96, darkRedTrimMat, -1.62, 2.55, -0.92));
    root.add(makeBox(0.96, 0.08, 0.98, roofDarkMat, -1.62, 2.65, -0.92));
    // Watch tower illuminated windows + siren mast & glowing red emergency beacon
    const towerWinMat = new THREE.MeshStandardMaterial({
      color: 0xbae6fd,
      emissive: 0x0284c7,
      emissiveIntensity: 0.45,
      roughness: 0.2,
    });
    for (const wy of [1.25, 1.75, 2.22]) {
      root.add(makeBox(0.46, 0.22, 0.05, towerWinMat, -1.62, wy, -0.46));
    }
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.045, 0.62, 8), steelLightMat);
    mast.position.set(-1.62, 2.98, -0.92);
    root.add(mast);
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8), beaconRedMat);
    beacon.position.set(-1.62, 3.31, -0.92);
    root.add(beacon);

    // Reserve firefighting water tank & yellow hydrant on right side
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.96, 16), waterTankMat);
    tank.position.set(1.96, 0.64, -0.92);
    tank.castShadow = true;
    root.add(tank);
    root.add(makeBox(0.14, 0.28, 0.14, new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 }), 1.88, 0.3, 0.25));

    // Detailed parked red fire truck on front apron with ladder & flashing lightbar
    const truckG = new THREE.Group();
    truckG.position.set(-0.35, 0.17, 1.18);
    truckG.rotation.y = 0.06;
    truckG.add(makeBox(0.98, 0.28, 0.34, fireRedMat, 0, 0.22, 0));
    truckG.add(makeBox(0.32, 0.26, 0.32, fireRedMat, 0.36, 0.21, 0));
    truckG.add(makeBox(0.94, 0.06, 0.355, whiteTrimMat, 0, 0.2, 0));
    truckG.add(makeBox(0.06, 0.16, 0.28, bayDoorGlassMat, 0.51, 0.25, 0));
    truckG.add(makeBox(0.76, 0.05, 0.12, steelLightMat, -0.1, 0.4, 0)); // roof extension ladder
    truckG.add(makeBox(0.08, 0.05, 0.12, beaconRedMat, 0.38, 0.37, -0.07, false, false));
    truckG.add(makeBox(0.08, 0.05, 0.12, beaconBlueMat, 0.38, 0.37, 0.07, false, false));
    root.add(truckG);

    // Second fire truck parked angled near right driveway
    const truck2 = truckG.clone();
    truck2.position.set(1.18, 0.17, 1.32);
    truck2.rotation.y = -0.28;
    root.add(truck2);

    add3DTree(root, -2.08, 1.62, 0.95, 0.14);
    add3DTree(root, 2.08, 1.56, 0.88, 0.14);
    add3DTree(root, -2.1, -1.75, 0.85, 0.14);
    addStreetLight(root, -1.25, 1.9, 0.15, steelDarkMat, 0, -1);
    addStreetLight(root, 1.6, 1.9, 0.15, steelDarkMat, 0, -1);
    return root;
  }

  if (id === 'substation') {
    const gravelMat = new THREE.MeshStandardMaterial({ color: 0x4b535c, roughness: 0.94 });
    const hvBlueMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.65,
      roughness: 0.25,
    });
    const trfBodyMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.45, metalness: 0.72 });
    const ceramicMat = new THREE.MeshStandardMaterial({ color: 0x7dd3fc, roughness: 0.22, metalness: 0.2 });

    addFoundation(root, 4.75, 4.3, gravelMat, 0.14);
    root.add(makeBox(4.35, 0.03, 3.85, concreteMat, 0, 0.155, 0, false, true));

    // Relay control building
    addShadowDisc(root, 1.42, 0.85, 0.9, 0.8, 0.45, 0.16);
    root.add(makeBox(1.18, 0.76, 1.12, concreteMat, 1.42, 0.54, 0.85));
    root.add(makeBox(1.26, 0.1, 1.2, roofDarkMat, 1.42, 0.95, 0.85));
    root.add(makeBox(0.55, 0.06, 0.06, hvBlueMat, 1.42, 0.92, 1.42));

    // Two 330 kV autotransformers with radiator fins + glowing porcelain bushings
    for (const tz of [-0.95, 0.55]) {
      addShadowDisc(root, -0.75, tz, 0.8, 0.65, 0.48, 0.16);
      root.add(makeBox(1.12, 0.68, 0.78, trfBodyMat, -0.75, 0.5, tz));
      root.add(makeBox(1.26, 0.48, 0.12, steelDarkMat, -0.75, 0.48, tz + 0.43));
      root.add(makeBox(1.26, 0.48, 0.12, steelDarkMat, -0.75, 0.48, tz - 0.43));
      // Conservator oil drum on top
      const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.82, 12), steelLightMat);
      drum.rotation.z = Math.PI / 2;
      drum.position.set(-0.75, 0.98, tz - 0.18);
      root.add(drum);
      for (const bx of [-0.3, 0, 0.3]) {
        const bush = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.055, 0.42, 8), ceramicMat);
        bush.position.set(-0.75 + bx, 1.04, tz + 0.14);
        root.add(bush);
      }
    }

    // Steel gantry portals + overhead 330 kV busbars
    for (const gx of [-1.75, -0.75, 0.25, 1.25]) {
      for (const gz of [-1.62, -0.15]) {
        root.add(makeBox(0.08, 1.48, 0.08, steelLightMat, gx, 0.9, gz));
      }
      root.add(makeBox(0.08, 0.08, 1.56, steelLightMat, gx, 1.62, -0.88));
    }
    for (const bz of [-1.3, -0.88, -0.45]) {
      root.add(makeBox(3.15, 0.03, 0.03, hvBlueMat, -0.25, 1.65, bz));
    }

    // Utility service van + perimeter fence
    addTruckVehicle(root, 0.42, 1.42, Math.PI / 2, 0.16, 'cargo', 0xe2e8f0, 0x0284c7);
    addPerimeterFence(root, 4.6, 4.15, 0.14, steelDarkMat, concreteMat);
    addStreetLight(root, -1.9, 1.75, 0.14, steelDarkMat, 1, -1);
    return root;
  }

  if (id === 'hub-substation') {
    const gravelMat = new THREE.MeshStandardMaterial({ color: 0x3b434d, roughness: 0.92 });
    const ehvCyanMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.95,
      roughness: 0.2,
    });
    const hubAccentMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.42, metalness: 0.4 });
    const trfMat = new THREE.MeshStandardMaterial({ color: 0x525d6b, roughness: 0.42, metalness: 0.72 });

    addFoundation(root, 5.4, 4.9, gravelMat, 0.16);
    root.add(makeBox(5.05, 0.03, 4.45, concreteMat, 0, 0.175, 0, false, true));

    // Three massive 750 kV single-phase autotransformer banks with concrete blast firewalls between them
    for (const [tx, tz] of [
      [-1.42, -0.95],
      [-0.18, -0.95],
      [1.06, -0.95],
    ]) {
      addShadowDisc(root, tx, tz, 0.65, 0.72, 0.5, 0.18);
      root.add(makeBox(0.82, 0.84, 0.96, trfMat, tx, 0.6, tz));
      root.add(makeBox(0.86, 0.1, 1.0, hubAccentMat, tx, 1.04, tz));
      for (const bz of [-0.2, 0.2]) {
        const bush = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.075, 0.64, 10), ehvCyanMat);
        bush.position.set(tx, 1.38, tz + bz);
        bush.rotation.z = 0.14;
        root.add(bush);
      }
    }
    // Concrete blast barrier walls separating 750 kV transformer bays
    for (const wx of [-0.8, 0.44]) {
      root.add(makeBox(0.12, 1.08, 1.38, concreteMat, wx, 0.72, -0.95));
    }

    // Dual tall 750 kV lattice transmission pylons + overhead high-voltage portal gantries
    for (const [px, pz] of [
      [-1.78, 1.05],
      [0.2, 1.05],
    ]) {
      for (const lx of [-0.22, 0.22]) {
        for (const lz of [-0.22, 0.22]) {
          const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.055, 2.35, 6), steelLightMat);
          leg.position.set(px + lx * 0.6, 1.34, pz + lz * 0.6);
          root.add(leg);
        }
      }
      root.add(makeBox(1.22, 0.08, 0.16, steelLightMat, px, 2.15, pz));
      root.add(makeBox(0.95, 0.07, 0.14, steelLightMat, px, 2.48, pz));
      const beacon = new THREE.Mesh(
        new THREE.SphereGeometry(0.06, 8, 6),
        new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 1.5 }),
      );
      beacon.position.set(px, 2.58, pz);
      root.add(beacon);
    }

    // Overhead 750 kV glowing busbars across yard
    for (const bz of [-1.72, 0.12, 1.05]) {
      root.add(makeBox(4.1, 0.04, 0.04, ehvCyanMat, -0.25, 1.92, bz));
    }
    for (const gx of [-1.78, -0.75, 0.28, 1.32]) {
      root.add(makeBox(0.09, 1.8, 0.09, steelLightMat, gx, 1.06, 0.12));
      root.add(makeBox(0.09, 1.8, 0.09, steelLightMat, gx, 1.06, -1.72));
    }

    // Hardened Dispatch Control Building & Telemetry Radome
    addShadowDisc(root, 1.65, 1.12, 0.95, 0.85, 0.48, 0.18);
    root.add(makeBox(1.42, 0.86, 1.24, concreteMat, 1.65, 0.6, 1.12));
    root.add(makeBox(1.48, 0.12, 1.3, hubAccentMat, 1.65, 1.06, 1.12));
    root.add(makeBox(0.75, 0.07, 0.06, ehvCyanMat, 1.65, 0.86, 1.76));
    addPerimeterFence(root, 5.25, 4.75, 0.16, steelDarkMat, concreteMat);
    addStreetLight(root, -2.2, 1.95, 0.16, steelDarkMat, 1, -1);
    addStreetLight(root, 2.2, 1.95, 0.16, steelDarkMat, -1, -1);
    return root;
  }

  if (id === 'dtek') {
    const dtekYellowMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      roughness: 0.42,
      metalness: 0.25,
    });
    const dtekAmberGlowMat = new THREE.MeshStandardMaterial({
      color: 0xfde047,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.0,
    });
    const spoolWoodMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.85 });

    addFoundation(root, 4.8, 4.35, asphaltMat, 0.14);
    root.add(makeBox(4.35, 0.03, 1.55, concreteMat, 0, 0.155, 1.15, false, true));

    // Main DTEK equipment garage & workshop with iconic yellow fascia
    addShadowDisc(root, -0.75, -0.75, 1.45, 1.05, 0.48, 0.16);
    root.add(makeBox(2.5, 0.92, 1.65, corrugatedMat, -0.75, 0.62, -0.75));
    root.add(makeBox(2.58, 0.1, 1.74, roofDarkMat, -0.75, 1.12, -0.75));
    root.add(makeBox(2.6, 0.14, 1.76, dtekYellowMat, -0.75, 1.02, -0.75));
    // Two dark rolling bay doors facing apron
    for (const dx of [-1.35, -0.15]) {
      root.add(makeBox(0.72, 0.56, 0.06, steelDarkMat, dx, 0.44, 0.08));
    }

    // Dispatch & Transformer Test Annex
    root.add(makeBox(1.15, 0.72, 1.25, concreteMat, 1.35, 0.52, -0.78));
    root.add(makeBox(1.22, 0.1, 1.32, dtekYellowMat, 1.35, 0.92, -0.78));

    // High-voltage cable reels & spare mobile transformer in yard
    for (const [rx, rz] of [
      [1.15, 0.35],
      [1.68, 0.35],
    ]) {
      const reel = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.28, 12), spoolWoodMat);
      reel.rotation.z = Math.PI / 2;
      reel.position.set(rx, 0.37, rz);
      reel.castShadow = true;
      root.add(reel);
    }
    root.add(makeBox(0.54, 0.42, 0.48, steelLightMat, 1.42, 0.36, 1.25));

    // Parked yellow DTEK emergency repair trucks ready on apron
    addTruckVehicle(root, -1.25, 1.15, Math.PI / 2, 0.16, 'cargo', 0xfacc15, 0x1e293b);
    addTruckVehicle(root, -0.15, 1.22, Math.PI / 2, 0.16, 'cargo', 0xfacc15, 0x1e293b);
    // Amber beacon mast
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 1.55, 8), steelLightMat);
    mast.position.set(1.92, 0.92, -1.55);
    root.add(mast);
    const mastLamp = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), dtekAmberGlowMat);
    mastLamp.position.set(1.92, 1.72, -1.55);
    root.add(mastLamp);

    addPerimeterFence(root, 4.65, 4.18, 0.14, steelDarkMat, concreteMat);
    addStreetLight(root, -1.95, 1.75, 0.14, steelDarkMat, 1, -1);
    return root;
  }

  // 'airfield' — Realistic 3D Military Airbase Diorama with Full Runway, Taxiway Connectors & Approach Lights
  const apronMat = concreteMat;
  const fieldGrassMat = new THREE.MeshStandardMaterial({ color: 0x35432e, roughness: 0.92 });
  const runwayMat = new THREE.MeshStandardMaterial({ map: tex.runwayMap, roughness: 0.84 });
  const taxiYellowMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.5 });
  const rwEdgeLight = new THREE.MeshStandardMaterial({
    color: 0xfde047,
    emissive: 0xfacc15,
    emissiveIntensity: 1.1,
  });
  const rwGreenLight = new THREE.MeshStandardMaterial({
    color: 0x4ade80,
    emissive: 0x22c55e,
    emissiveIntensity: 1.2,
  });

  addFoundation(root, 6.4, 4.9, fieldGrassMat, 0.14);

  root.add(makeBox(6.15, 0.045, 1.38, runwayMat, 0, 0.16, 1.38, false, true));
  for (const bx of [-2.85, 2.85]) {
    root.add(makeBox(0.35, 0.03, 1.34, concreteMat, bx, 0.155, 1.38, false, true));
  }
  for (let lx = -2.55; lx <= 2.55; lx += 0.64) {
    root.add(makeBox(0.08, 0.05, 0.08, rwEdgeLight, lx, 0.19, 0.68, false, false));
    root.add(makeBox(0.08, 0.05, 0.08, rwEdgeLight, lx, 0.19, 2.08, false, false));
  }
  for (const lz of [0.9, 1.22, 1.54, 1.86]) {
    root.add(makeBox(0.08, 0.05, 0.09, rwGreenLight, -3.02, 0.19, lz, false, false));
  }

  root.add(makeBox(5.1, 0.035, 0.42, asphaltMat, 0, 0.155, 0.2, false, true));
  root.add(makeBox(4.8, 0.015, 0.05, taxiYellowMat, 0, 0.175, 0.2, false, false));
  for (const cx of [-2.1, 0, 2.1]) {
    root.add(makeBox(0.36, 0.035, 0.68, asphaltMat, cx, 0.155, 0.56, false, true));
    root.add(makeBox(0.05, 0.015, 0.62, taxiYellowMat, cx, 0.175, 0.56, false, false));
  }

  root.add(makeBox(4.2, 0.04, 1.65, apronMat, -0.45, 0.16, -1.05, false, true));

  const hasShape = new THREE.Shape();
  hasShape.moveTo(-0.62, 0);
  hasShape.absarc(0, 0, 0.62, Math.PI, 0, true);
  hasShape.lineTo(0.62, 0);
  hasShape.closePath();
  const hasGeo = new THREE.ExtrudeGeometry(hasShape, {
    depth: 1.15,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.03,
    bevelSegments: 2,
  });
  for (const hx of [-1.7, -0.3]) {
    const hMesh = new THREE.Mesh(hasGeo, corrugatedMat);
    hMesh.position.set(hx, 0.16, -2.02);
    hMesh.castShadow = true;
    hMesh.receiveShadow = true;
    root.add(hMesh);
    root.add(makeBox(0.9, 0.46, 0.08, steelDarkMat, hx, 0.39, -0.89));
  }

  const towerGlass = new THREE.MeshPhysicalMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.4,
    roughness: 0.1,
    metalness: 0.5,
    clearcoat: 1.0,
  });
  root.add(makeBox(0.45, 1.32, 0.45, concreteMat, 1.88, 0.82, -1.25));
  root.add(makeBox(0.7, 0.34, 0.7, towerGlass, 1.88, 1.6, -1.25));
  root.add(makeBox(0.78, 0.08, 0.78, roofDarkMat, 1.88, 1.8, -1.25));
  root.add(makeBox(0.42, 0.12, 0.1, steelLightMat, 1.88, 1.94, -1.25));

  for (const fz of [-0.62, -0.22]) {
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.65, 14), steelLightMat);
    tank.rotation.z = Math.PI / 2;
    tank.position.set(2.05, 0.34, fz);
    tank.castShadow = true;
    root.add(tank);
  }

  const jetMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.36, metalness: 0.68 });
  const canopyGlassMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.15, metalness: 0.7 });
  for (const [jx, jz, jRot] of [
    [-0.65, -0.52, -0.35],
    [-1.78, -0.52, -0.2],
  ]) {
    const jetG = new THREE.Group();
    jetG.position.set(jx, 0.24, jz);
    jetG.rotation.y = jRot;
    jetG.add(makeBox(1.12, 0.11, 0.18, jetMat, 0, 0.05, 0));
    jetG.add(makeBox(0.28, 0.08, 0.1, canopyGlassMat, 0.26, 0.11, 0));
    const wings = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.03, 0.98), jetMat);
    wings.position.set(-0.1, 0.04, 0);
    wings.castShadow = true;
    jetG.add(wings);
    jetG.add(makeBox(0.18, 0.18, 0.04, jetMat, -0.45, 0.15, -0.08));
    jetG.add(makeBox(0.18, 0.18, 0.04, jetMat, -0.45, 0.15, 0.08));
    root.add(jetG);
  }
  // Fuel bowser tanker truck on apron + jet blast wall
  addTruckVehicle(root, 0.72, -0.78, 0.25, 0.18, 'tanker', 0x64748b, 0xe2e8f0);
  root.add(makeBox(2.2, 0.28, 0.1, concreteMat, -1.0, 0.32, -1.92));

  return root;
}
