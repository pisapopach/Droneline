import * as THREE from 'three';
import type { BuildingId } from '../data/munitions';
import { getPbrTextureSet } from './threeTextures';

// ============================================================================
// CORE GEOMETRY & SQUARE PLINTH HELPERS
// ============================================================================

function addShadowDisc(
  parent: THREE.Group,
  x: number,
  z: number,
  rx: number,
  rz: number,
  opacity = 0.56,
  y = 0.008,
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

/** Uniform square foundation plinth (default 4.8 x 4.8) with beveled soil/concrete side rim. */
function addSquarePlinth(
  group: THREE.Group,
  size: number,
  topMat: THREE.Material,
  rimMat: THREE.Material,
  h = 0.16,
) {
  addShadowDisc(group, 0, 0, size * 0.7, size * 0.7, 0.56, 0.004);
  group.add(makeBox(size, h * 0.65, size, rimMat, 0, h * 0.325, 0, false, true));
  group.add(makeBox(size - 0.04, h * 0.38, size - 0.04, topMat, 0, h * 0.81, 0, false, true));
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

// ============================================================================
// MICRO-DETAILS: TREES, CURBS, MANHOLES, VEHICLES, LADDERS, FENCES, PYLONS
// ============================================================================

function add3DTree(group: THREE.Group, x: number, z: number, scale = 1, baseY = 0.16) {
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4c3c2d, roughness: 0.94 });
  const leafMatA = new THREE.MeshStandardMaterial({ color: 0x435434, roughness: 0.88 });
  const leafMatB = new THREE.MeshStandardMaterial({ color: 0x566742, roughness: 0.86 });

  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.045 * scale, 0.072 * scale, 0.34 * scale, 7),
    trunkMat,
  );
  trunk.position.set(x, baseY + 0.17 * scale, z);
  trunk.castShadow = true;
  group.add(trunk);

  const c1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.22 * scale, 1), leafMatA);
  c1.position.set(x, baseY + 0.42 * scale, z);
  c1.castShadow = true;
  group.add(c1);

  const c2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.16 * scale, 1), leafMatB);
  c2.position.set(x - 0.07 * scale, baseY + 0.52 * scale, z + 0.06 * scale);
  c2.castShadow = true;
  group.add(c2);
}

function addCurbRect(
  group: THREE.Group,
  cx: number,
  cz: number,
  w: number,
  d: number,
  baseY: number,
  curbMat: THREE.Material,
  curbH = 0.045,
) {
  const t = 0.045;
  group.add(makeBox(w, curbH, t, curbMat, cx, baseY + curbH / 2, cz - d / 2, false, true));
  group.add(makeBox(w, curbH, t, curbMat, cx, baseY + curbH / 2, cz + d / 2, false, true));
  group.add(makeBox(t, curbH, d, curbMat, cx - w / 2, baseY + curbH / 2, cz, false, true));
  group.add(makeBox(t, curbH, d, curbMat, cx + w / 2, baseY + curbH / 2, cz, false, true));
}

function addManholeHatch(
  group: THREE.Group,
  x: number,
  z: number,
  baseY: number,
  ringMat: THREE.Material,
  lidMat: THREE.Material,
) {
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.095, 0.018, 12), ringMat);
  ring.position.set(x, baseY + 0.009, z);
  ring.receiveShadow = true;
  group.add(ring);
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.022, 12), lidMat);
  lid.position.set(x, baseY + 0.011, z);
  group.add(lid);
}

function addTrashBin(group: THREE.Group, x: number, z: number, baseY: number, binMat: THREE.Material) {
  const bin = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.042, 0.12, 8), binMat);
  bin.position.set(x, baseY + 0.06, z);
  bin.castShadow = true;
  group.add(bin);
}

function addBench(
  group: THREE.Group,
  x: number,
  z: number,
  rotY: number,
  baseY: number,
  woodMat: THREE.Material,
  ironMat: THREE.Material,
) {
  const bg = new THREE.Group();
  bg.position.set(x, baseY, z);
  bg.rotation.y = rotY;
  bg.add(makeBox(0.24, 0.022, 0.08, woodMat, 0, 0.055, 0));
  bg.add(makeBox(0.24, 0.06, 0.02, woodMat, 0, 0.1, -0.032));
  bg.add(makeBox(0.025, 0.055, 0.075, ironMat, -0.09, 0.028, 0));
  bg.add(makeBox(0.025, 0.055, 0.075, ironMat, 0.09, 0.028, 0));
  group.add(bg);
}

function addLowYardFence(
  group: THREE.Group,
  cx: number,
  cz: number,
  w: number,
  d: number,
  baseY: number,
  railMat: THREE.Material,
) {
  const h = 0.095;
  const hw = w / 2;
  const hd = d / 2;
  group.add(makeBox(w, 0.014, 0.014, railMat, cx, baseY + h, cz - hd));
  group.add(makeBox(w, 0.014, 0.014, railMat, cx, baseY + h, cz + hd));
  group.add(makeBox(0.014, 0.014, d, railMat, cx - hw, baseY + h, cz));
  group.add(makeBox(0.014, 0.014, d, railMat, cx + hw, baseY + h, cz));
  const corners = [
    [cx - hw, cz - hd],
    [cx + hw, cz - hd],
    [cx - hw, cz + hd],
    [cx + hw, cz + hd],
    [cx, cz - hd],
    [cx, cz + hd],
  ];
  for (const [px, pz] of corners) {
    group.add(makeBox(0.018, h + 0.01, 0.018, railMat, px, baseY + (h + 0.01) / 2, pz));
  }
}

function addTinyCar(group: THREE.Group, x: number, z: number, colorHex: number, rotY = 0, baseY = 0.16) {
  const carG = new THREE.Group();
  carG.position.set(x, baseY, z);
  carG.rotation.y = rotY;
  const bodyMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.48, metalness: 0.25 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x222c36, roughness: 0.22, metalness: 0.45 });
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x1a1c1e, roughness: 0.92 });

  carG.add(makeBox(0.38, 0.095, 0.185, bodyMat, 0, 0.072, 0));
  carG.add(makeBox(0.2, 0.072, 0.155, glassMat, -0.02, 0.15, 0));
  for (const wx of [-0.11, 0.11]) {
    for (const wz of [-0.09, 0.09]) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.03, 10), wheelMat);
      w.rotation.x = Math.PI / 2;
      w.position.set(wx, 0.04, wz);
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
  height = 0.64,
) {
  const lampMat = new THREE.MeshStandardMaterial({ color: 0xc8ccd0, roughness: 0.45 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.026, height, 8), steelMat);
  pole.position.set(x, baseY + height / 2, z);
  pole.castShadow = true;
  group.add(pole);

  const arm = makeBox(
    armDirX !== 0 ? 0.16 : 0.035,
    0.025,
    armDirZ !== 0 ? 0.16 : 0.035,
    steelMat,
    x + armDirX * 0.075,
    baseY + height - 0.01,
    z + armDirZ * 0.075,
  );
  group.add(arm);
  group.add(
    makeBox(
      0.065,
      0.024,
      0.045,
      lampMat,
      x + armDirX * 0.14,
      baseY + height - 0.025,
      z + armDirZ * 0.14,
      false,
      false,
    ),
  );
}

function addTruckVehicle(
  group: THREE.Group,
  x: number,
  z: number,
  rotY: number,
  baseY: number,
  mode: 'cargo' | 'tanker' | 'military' | 'firetruck' | 'bucket',
  cabColor = 0xb5853b,
  cargoColor = 0xb8b5ab,
) {
  const trG = new THREE.Group();
  trG.position.set(x, baseY, z);
  trG.rotation.y = rotY;
  const cabMat = new THREE.MeshStandardMaterial({ color: cabColor, roughness: 0.52, metalness: 0.25 });
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x26292e, roughness: 0.88, metalness: 0.45 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x24303a, roughness: 0.2, metalness: 0.55 });
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x181a1c, roughness: 0.94 });
  const cargoMat = new THREE.MeshStandardMaterial({
    color: cargoColor,
    roughness: mode === 'tanker' ? 0.42 : 0.75,
    metalness: mode === 'tanker' ? 0.45 : 0.15,
  });

  trG.add(makeBox(0.88, 0.048, 0.21, frameMat, 0, 0.072, 0));
  trG.add(makeBox(0.26, 0.23, 0.23, cabMat, 0.3, 0.195, 0));
  trG.add(makeBox(0.035, 0.1, 0.19, glassMat, 0.42, 0.23, 0));

  if (mode === 'tanker') {
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.6, 14), cargoMat);
    tank.rotation.z = Math.PI / 2;
    tank.position.set(-0.15, 0.22, 0);
    tank.castShadow = true;
    trG.add(tank);
  } else if (mode === 'firetruck') {
    trG.add(makeBox(0.6, 0.24, 0.24, cabMat, -0.15, 0.21, 0));
    // White side locker panels & silver roof ladder
    trG.add(makeBox(0.46, 0.13, 0.246, cargoMat, -0.15, 0.19, 0));
    trG.add(makeBox(0.54, 0.035, 0.1, new THREE.MeshStandardMaterial({ color: 0xaab0b6, roughness: 0.48 }), -0.14, 0.35, 0));
  } else if (mode === 'bucket') {
    trG.add(makeBox(0.42, 0.12, 0.22, frameMat, -0.15, 0.15, 0));
    const arm1 = makeBox(0.46, 0.045, 0.045, cabMat, -0.05, 0.3, 0);
    arm1.rotation.z = 0.48;
    trG.add(arm1);
    trG.add(makeBox(0.13, 0.1, 0.13, cargoMat, 0.14, 0.42, 0));
  } else {
    trG.add(makeBox(0.6, 0.24, 0.24, cargoMat, -0.15, 0.21, 0));
    if (mode === 'military') {
      for (const rx of [-0.36, -0.16, 0.04]) {
        trG.add(makeBox(0.025, 0.25, 0.248, frameMat, rx, 0.215, 0));
      }
    }
  }

  for (const wx of [-0.34, -0.16, 0.28]) {
    for (const wz of [-0.115, 0.115]) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.038, 10), wheelMat);
      w.rotation.x = Math.PI / 2;
      w.position.set(wx, 0.052, wz);
      trG.add(w);
    }
  }
  group.add(trG);
}

/** External spiral staircase rising around a vertical cylindrical tank. */
function addExternalSpiralStair(
  group: THREE.Group,
  cx: number,
  cz: number,
  radius: number,
  baseY: number,
  topY: number,
  steelMat: THREE.Material,
  steps = 16,
  arcStart = 0.2,
  arcSpan = Math.PI * 1.15,
) {
  const stepH = (topY - baseY) / steps;
  for (let i = 0; i < steps; i++) {
    const t = (i + 0.5) / steps;
    const ang = arcStart + t * arcSpan;
    const sx = cx + Math.cos(ang) * (radius + 0.065);
    const sz = cz + Math.sin(ang) * (radius + 0.065);
    const sy = baseY + (i + 0.5) * stepH;

    const tread = makeBox(0.12, 0.018, 0.075, steelMat, sx, sy, sz);
    tread.rotation.y = -ang;
    group.add(tread);

    if (i % 3 === 0 || i === steps - 1) {
      const postX = cx + Math.cos(ang) * (radius + 0.115);
      const postZ = cz + Math.sin(ang) * (radius + 0.115);
      group.add(makeBox(0.014, 0.11, 0.014, steelMat, postX, sy + 0.055, postZ, false, false));
    }
  }
}

/** Post-Soviet PO-2 diamond concrete perimeter fence with optional barbed wire, gate opening, & KPP booth. */
function addPO2ConcreteFence(
  group: THREE.Group,
  w: number,
  d: number,
  baseY: number,
  po2Mat: THREE.Material,
  postMat: THREE.Material,
  steelMat: THREE.Material,
  opts: {
    barbedWire?: boolean;
    gateSide?: 'front' | 'none';
    kppMat?: THREE.Material;
    hazardMat?: THREE.Material;
    addAntiRam?: boolean;
  } = {},
) {
  const hw = w / 2;
  const hd = d / 2;
  const fh = 0.27;
  const { barbedWire = true, gateSide = 'front', kppMat, hazardMat, addAntiRam = false } = opts;

  // Back wall (-Z)
  group.add(makeBox(w, fh, 0.042, po2Mat, 0, baseY + fh / 2, -hd));
  // Left wall (-X)
  group.add(makeBox(0.042, fh, d, po2Mat, -hw, baseY + fh / 2, 0));
  // Right wall (+X)
  group.add(makeBox(0.042, fh, d, po2Mat, hw, baseY + fh / 2, 0));

  // Front wall (+Z) with or without central gate gap
  if (gateSide === 'front') {
    const segW = w * 0.34;
    group.add(makeBox(segW, fh, 0.042, po2Mat, -hw + segW / 2, baseY + fh / 2, hd));
    group.add(makeBox(segW, fh, 0.042, po2Mat, hw - segW / 2, baseY + fh / 2, hd));
    // Sliding steel gate partially open + KPP checkpoint kiosk
    group.add(makeBox(w * 0.26, fh * 0.9, 0.025, steelMat, -0.08, baseY + fh * 0.45, hd + 0.03));
    if (kppMat) {
      group.add(makeBox(0.36, 0.3, 0.28, kppMat, -0.68, baseY + 0.15, hd - 0.18));
      group.add(makeBox(0.4, 0.035, 0.32, steelMat, -0.68, baseY + 0.315, hd - 0.18));
    }
    if (hazardMat) {
      group.add(makeBox(0.68, 0.028, 0.028, hazardMat, 0.06, baseY + 0.19, hd + 0.08));
    }
    if (addAntiRam) {
      for (const bx of [-0.42, 0.46]) {
        group.add(makeBox(0.16, 0.11, 0.1, postMat, bx, baseY + 0.055, hd + 0.14));
      }
    }
  } else {
    group.add(makeBox(w, fh, 0.042, po2Mat, 0, baseY + fh / 2, hd));
  }

  // Concrete fence pillars
  for (let i = 0; i <= 4; i++) {
    const px = -hw + (w * i) / 4;
    group.add(makeBox(0.065, fh + 0.04, 0.065, postMat, px, baseY + fh / 2 + 0.015, -hd));
    if (gateSide !== 'front' || Math.abs(px) > w * 0.18) {
      group.add(makeBox(0.065, fh + 0.04, 0.065, postMat, px, baseY + fh / 2 + 0.015, hd));
    }
  }
  for (let i = 1; i <= 3; i++) {
    const pz = -hd + (d * i) / 4;
    group.add(makeBox(0.065, fh + 0.04, 0.065, postMat, -hw, baseY + fh / 2 + 0.015, pz));
    group.add(makeBox(0.065, fh + 0.04, 0.065, postMat, hw, baseY + fh / 2 + 0.015, pz));
  }

  if (barbedWire) {
    const wireY = baseY + fh + 0.045;
    group.add(makeBox(w, 0.014, 0.014, steelMat, 0, wireY, -hd, false, false));
    group.add(makeBox(0.014, 0.014, d, steelMat, -hw, wireY, 0, false, false));
    group.add(makeBox(0.014, 0.014, d, steelMat, hw, wireY, 0, false, false));
    if (gateSide === 'front') {
      const segW = w * 0.34;
      group.add(makeBox(segW, 0.014, 0.014, steelMat, -hw + segW / 2, wireY, hd, false, false));
      group.add(makeBox(segW, 0.014, 0.014, steelMat, hw - segW / 2, wireY, hd, false, false));
    } else {
      group.add(makeBox(w, 0.014, 0.014, steelMat, 0, wireY, hd, false, false));
    }
  }
}

/** Double chain-link mesh fence + barbed-wire top for ammo depot / secured yards. */
function addChainLinkDoubleFence(
  group: THREE.Group,
  wOuter: number,
  dOuter: number,
  baseY: number,
  meshMat: THREE.Material,
  postMat: THREE.Material,
  gateSide: 'front' | 'none' = 'front',
) {
  for (const offset of [0, 0.16]) {
    const w = wOuter - offset * 2;
    const d = dOuter - offset * 2;
    const hw = w / 2;
    const hd = d / 2;
    const fh = 0.25;
    group.add(makeBox(w, fh, 0.016, meshMat, 0, baseY + fh / 2, -hd, false, false));
    group.add(makeBox(0.016, fh, d, meshMat, -hw, baseY + fh / 2, 0, false, false));
    group.add(makeBox(0.016, fh, d, meshMat, hw, baseY + fh / 2, 0, false, false));
    if (gateSide === 'front') {
      const segW = w * 0.34;
      group.add(makeBox(segW, fh, 0.016, meshMat, -hw + segW / 2, baseY + fh / 2, hd, false, false));
      group.add(makeBox(segW, fh, 0.016, meshMat, hw - segW / 2, baseY + fh / 2, hd, false, false));
    } else {
      group.add(makeBox(w, fh, 0.016, meshMat, 0, baseY + fh / 2, hd, false, false));
    }
    // Corner posts
    for (const px of [-hw, 0, hw]) {
      for (const pz of [-hd, 0, hd]) {
        if (px === 0 && pz === 0) continue;
        if (gateSide === 'front' && pz === hd && Math.abs(px) < 0.25) continue;
        group.add(makeBox(0.03, fh + 0.05, 0.03, postMat, px, baseY + (fh + 0.05) / 2, pz));
      }
    }
  }
}

/** Corrugated sheet-metal industrial fence with sliding gate. */
function addCorrugatedFence(
  group: THREE.Group,
  w: number,
  d: number,
  baseY: number,
  sheetMat: THREE.Material,
  postMat: THREE.Material,
  frontOpen = true,
  backClosed = true,
) {
  const hw = w / 2;
  const hd = d / 2;
  const fh = 0.24;
  if (backClosed) group.add(makeBox(w, fh, 0.028, sheetMat, 0, baseY + fh / 2, -hd));
  group.add(makeBox(0.028, fh, d, sheetMat, -hw, baseY + fh / 2, 0));
  group.add(makeBox(0.028, fh, d, sheetMat, hw, baseY + fh / 2, 0));
  if (frontOpen) {
    const segW = w * 0.33;
    group.add(makeBox(segW, fh, 0.028, sheetMat, -hw + segW / 2, baseY + fh / 2, hd));
    group.add(makeBox(segW, fh, 0.028, sheetMat, hw - segW / 2, baseY + fh / 2, hd));
    // Sliding gate shifted slightly open
    group.add(makeBox(w * 0.25, fh * 0.92, 0.026, postMat, -0.14, baseY + fh * 0.46, hd + 0.028));
  } else {
    group.add(makeBox(w, fh, 0.028, sheetMat, 0, baseY + fh / 2, hd));
  }
  for (const px of [-hw, -hw / 2, 0, hw / 2, hw]) {
    if (backClosed) group.add(makeBox(0.04, fh + 0.03, 0.04, postMat, px, baseY + fh / 2, -hd));
    if (!frontOpen || Math.abs(px) > w * 0.18) {
      group.add(makeBox(0.04, fh + 0.03, 0.04, postMat, px, baseY + fh / 2, hd));
    }
  }
}

function addRooftopShaftsAndVents(
  group: THREE.Group,
  x: number,
  topY: number,
  z: number,
  w: number,
  d: number,
  concreteMat: THREE.Material,
  steelDarkMat: THREE.Material,
) {
  // Elevator machine penthouse + concrete vent stacks
  group.add(makeBox(w * 0.26, 0.24, d * 0.3, concreteMat, x - w * 0.16, topY + 0.12, z));
  group.add(makeBox(w * 0.28, 0.035, d * 0.32, steelDarkMat, x - w * 0.16, topY + 0.25, z));
  for (const vx of [x + w * 0.14, x + w * 0.32]) {
    group.add(makeBox(0.11, 0.16, 0.11, concreteMat, vx, topY + 0.08, z - d * 0.12));
    group.add(makeBox(0.13, 0.025, 0.13, steelDarkMat, vx, topY + 0.17, z - d * 0.12));
  }
  // Rooftop antenna mast
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.014, 0.4, 6), steelDarkMat);
  mast.position.set(x - w * 0.3, topY + 0.2, z + d * 0.2);
  group.add(mast);
}

/** Open High-Voltage Switchgear Portal Gantry with suspended insulators + busbar wire. */
function addHVPortalGantry(
  group: THREE.Group,
  x: number,
  z: number,
  baseY: number,
  span: number,
  height: number,
  steelMat: THREE.Material,
  insulatorMat: THREE.Material,
  rotY = 0,
  addTallPeaks = true,
) {
  const pg = new THREE.Group();
  pg.position.set(x, baseY, z);
  pg.rotation.y = rotY;
  // Two lattice columns
  for (const lx of [-span / 2, span / 2]) {
    pg.add(makeBox(0.06, height, 0.06, steelMat, lx, height / 2, 0));
    if (addTallPeaks) {
      const spire = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.28, 4), steelMat);
      spire.position.set(lx, height + 0.14, 0);
      pg.add(spire);
    }
  }
  // Crossbar truss
  pg.add(makeBox(span + 0.08, 0.065, 0.065, steelMat, 0, height - 0.05, 0));
  // 3 suspended phase insulator strings
  for (const ix of [-span * 0.28, 0, span * 0.28]) {
    const ins = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.19, 8), insulatorMat);
    ins.position.set(ix, height - 0.16, 0);
    pg.add(ins);
  }
  group.add(pg);
}

function addHelipadSpot(
  group: THREE.Group,
  padX: number,
  padZ: number,
  baseY: number,
  asphaltMat: THREE.Material,
  radius = 0.72,
) {
  const heliPad = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius + 0.03, 0.04, 24), asphaltMat);
  heliPad.position.set(padX, baseY + 0.02, padZ);
  heliPad.receiveShadow = true;
  group.add(heliPad);

  const ringMat = new THREE.MeshStandardMaterial({ color: 0xb9963b, roughness: 0.78 });
  const ring = new THREE.Mesh(new THREE.RingGeometry(radius * 0.72, radius * 0.82, 24), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(padX, baseY + 0.044, padZ);
  group.add(ring);

  const barL = radius * 0.56;
  const barO = radius * 0.19;
  group.add(makeBox(radius * 0.1, 0.01, barL, ringMat, padX - barO, baseY + 0.044, padZ, false, false));
  group.add(makeBox(radius * 0.1, 0.01, barL, ringMat, padX + barO, baseY + 0.044, padZ, false, false));
  group.add(makeBox(barO * 2.1, 0.01, radius * 0.1, ringMat, padX, baseY + 0.044, padZ, false, false));
}

// ============================================================================
// MAIN BUILDING BUILDER (16 INFRASTRUCTURE BUILDINGS + AIRFIELD)
// ============================================================================

export function buildBuilding3DGroup(id: BuildingId | 'airfield'): THREE.Group {
  const tex = getPbrTextureSet();
  const root = new THREE.Group();

  // Shared muted post-Soviet matte material palette
  const concreteMat = new THREE.MeshStandardMaterial({
    map: tex.concreteMap,
    bumpMap: tex.concreteBump,
    bumpScale: 0.03,
    roughness: 0.88,
    metalness: 0.04,
  });
  const plinthRimMat = new THREE.MeshStandardMaterial({ color: 0x565550, roughness: 0.94, metalness: 0.02 });
  const curbMat = new THREE.MeshStandardMaterial({ color: 0x939590, roughness: 0.9 });
  const asphaltMat = new THREE.MeshStandardMaterial({ map: tex.asphaltMap, roughness: 0.92, metalness: 0.02 });
  const turfMat = new THREE.MeshStandardMaterial({ map: tex.turfMap, roughness: 0.95, metalness: 0.01 });
  const gravelMat = new THREE.MeshStandardMaterial({ map: tex.gravelYardMap, roughness: 0.95, metalness: 0.02 });
  const corrugatedMat = new THREE.MeshStandardMaterial({
    map: tex.corrugatedMap,
    bumpMap: tex.corrugatedBump,
    bumpScale: 0.035,
    roughness: 0.62,
    metalness: 0.45,
  });
  const sootMetalMat = new THREE.MeshStandardMaterial({
    map: tex.sootMetalMap,
    bumpMap: tex.corrugatedBump,
    bumpScale: 0.032,
    roughness: 0.72,
    metalness: 0.4,
  });
  const brickMat = new THREE.MeshStandardMaterial({
    map: tex.brickMap,
    bumpMap: tex.brickBump,
    bumpScale: 0.04,
    roughness: 0.9,
    metalness: 0.03,
  });
  const windowWallMat = new THREE.MeshStandardMaterial({
    map: tex.windowFacadeMap,
    bumpMap: tex.windowFacadeBump,
    bumpScale: 0.045,
    roughness: 0.76,
    metalness: 0.08,
  });
  const sovietPanelMat = new THREE.MeshStandardMaterial({
    map: tex.sovietPanelMap,
    bumpMap: tex.sovietPanelBump,
    bumpScale: 0.048,
    roughness: 0.86,
    metalness: 0.04,
  });
  const roofDarkMat = new THREE.MeshStandardMaterial({
    map: tex.roofGravelMap,
    roughness: 0.92,
    metalness: 0.05,
  });
  const po2Mat = new THREE.MeshStandardMaterial({
    map: tex.po2FenceMap,
    bumpMap: tex.po2FenceBump,
    bumpScale: 0.04,
    roughness: 0.9,
    metalness: 0.02,
  });
  const chainLinkMat = new THREE.MeshStandardMaterial({
    map: tex.chainLinkMap,
    transparent: true,
    alphaTest: 0.25,
    side: THREE.DoubleSide,
    roughness: 0.68,
    metalness: 0.48,
  });
  const steelDarkMat = new THREE.MeshStandardMaterial({ color: 0x3b4045, roughness: 0.66, metalness: 0.55 });
  const steelLightMat = new THREE.MeshStandardMaterial({ color: 0x7b8086, roughness: 0.56, metalness: 0.55 });
  const rustyPipeMat = new THREE.MeshStandardMaterial({ color: 0x6b4735, roughness: 0.78, metalness: 0.42 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x70563c, roughness: 0.9 });
  const tankMat = new THREE.MeshStandardMaterial({
    map: tex.tankWeatherMap,
    bumpMap: tex.tankWeatherBump,
    bumpScale: 0.025,
    roughness: 0.58,
    metalness: 0.35,
  });
  const smokestackMat = new THREE.MeshStandardMaterial({ map: tex.smokestackMap, roughness: 0.86 });
  const hazardMat = new THREE.MeshStandardMaterial({ map: tex.hazardMap, roughness: 0.65 });
  const roadLineMat = new THREE.MeshStandardMaterial({ color: 0xc8c7be, roughness: 0.85 });
  const ceramicMat = new THREE.MeshStandardMaterial({ color: 0x745848, roughness: 0.42, metalness: 0.1 });
  const glassInsulatorMat = new THREE.MeshStandardMaterial({ color: 0x5c7672, roughness: 0.35, metalness: 0.2 });

  const BASE = 4.8;

  // --------------------------------------------------------------------------
  // 1. ЖИЛОЙ КВАРТАЛ — Two 9-story Soviet panel blocks + courtyard, playground, lawns, benches & low fence
  // --------------------------------------------------------------------------
  if (id === 'residential') {
    addSquarePlinth(root, BASE, asphaltMat, plinthRimMat, 0.16);
    const panelGrey = new THREE.MeshStandardMaterial({ color: 0x8b8c87, roughness: 0.88 });
    const balconyGlaze = new THREE.MeshStandardMaterial({ color: 0x3f4c54, roughness: 0.32, metalness: 0.35 });
    const balconyWood = new THREE.MeshStandardMaterial({ color: 0x6a503a, roughness: 0.88 });
    const lawnFenceMat = new THREE.MeshStandardMaterial({ color: 0x354738, roughness: 0.72, metalness: 0.4 });
    const slideMat = new THREE.MeshStandardMaterial({ color: 0x9c6234, roughness: 0.65 });

    // Courtyard sidewalks along blocks + parking stall markings in center-front
    root.add(makeBox(1.55, 0.01, 0.045, roadLineMat, 0.35, 0.166, 1.56, false, false));
    for (const px of [-0.28, 0.12, 0.52, 0.92]) {
      root.add(makeBox(0.04, 0.01, 0.44, roadLineMat, px, 0.166, 1.82, false, false));
    }
    addTinyCar(root, -0.08, 1.82, 0x5b656e, Math.PI / 2, 0.16);
    addTinyCar(root, 0.72, 1.82, 0x735244, Math.PI / 2, 0.16);

    // Two green courtyard lawns with curbs, trees, benches & low dark-green perimeter lawn railings
    for (const [lx, lz, lw, ld] of [
      [0.32, -0.2, 1.48, 1.18],
      [-1.12, 1.42, 1.15, 0.96],
    ]) {
      addCurbRect(root, lx, lz, lw + 0.04, ld + 0.04, 0.16, curbMat);
      root.add(makeBox(lw, 0.03, ld, turfMat, lx, 0.175, lz, false, true));
      addLowYardFence(root, lx, lz, lw - 0.04, ld - 0.04, 0.19, lawnFenceMat);
    }

    // Playground inside central courtyard lawn
    root.add(makeBox(0.58, 0.035, 0.44, new THREE.MeshStandardMaterial({ color: 0x968566, roughness: 0.95 }), 0.1, 0.2, -0.15)); // sandbox
    root.add(makeBox(0.18, 0.22, 0.18, slideMat, 0.62, 0.3, -0.25)); // play house
    const slide = makeBox(0.28, 0.03, 0.12, steelLightMat, 0.8, 0.24, -0.25);
    slide.rotation.z = -0.5;
    root.add(slide);
    // Swing frame
    root.add(makeBox(0.32, 0.025, 0.025, steelDarkMat, 0.42, 0.44, 0.14));
    root.add(makeBox(0.025, 0.26, 0.025, steelDarkMat, 0.27, 0.31, 0.14));
    root.add(makeBox(0.025, 0.26, 0.025, steelDarkMat, 0.57, 0.31, 0.14));

    // Trees, yard benches, trash bins, manhole & streetlamp
    add3DTree(root, -1.28, 1.46, 1.0, 0.18);
    add3DTree(root, -0.82, 1.25, 0.82, 0.18);
    add3DTree(root, 0.84, 0.14, 0.95, 0.18);
    addBench(root, -0.15, 0.52, 0, 0.16, woodMat, steelDarkMat);
    addBench(root, 0.72, 0.52, 0, 0.16, woodMat, steelDarkMat);
    addTrashBin(root, 0.04, 0.52, 0.16, steelDarkMat);
    addManholeHatch(root, -0.45, 0.88, 0.16, concreteMat, steelDarkMat);
    addStreetLight(root, -0.45, 1.42, 0.16, steelDarkMat, 1, 0, 0.68);

    // Helper for 9-story Soviet panel block with balconies, mixed glazing & entrance canopies
    const buildNineStoryPanel = (bx: number, bz: number, bw: number, bd: number, rotY: number) => {
      const bg = new THREE.Group();
      bg.position.set(bx, 0.16, bz);
      bg.rotation.y = rotY;
      const bh = 1.98;
      bg.add(makeBox(bw, bh, bd, sovietPanelMat, 0, bh / 2, 0));
      // Ground plinth band + roof cornice + ruberoid roof parapet
      bg.add(makeBox(bw + 0.04, 0.14, bd + 0.04, panelGrey, 0, 0.07, 0));
      bg.add(makeBox(bw + 0.04, 0.09, bd + 0.04, roofDarkMat, 0, bh + 0.045, 0));
      addRooftopShaftsAndVents(bg, 0, bh + 0.09, 0, bw, bd, panelGrey, steelDarkMat);

      // 2 Entrance porches (подъезды) facing courtyard (+Z side) with concrete canopies + steps
      for (const px of [-bw * 0.25, bw * 0.25]) {
        bg.add(makeBox(0.28, 0.24, 0.04, steelDarkMat, px, 0.14, bd / 2 + 0.02));
        bg.add(makeBox(0.38, 0.05, 0.22, panelGrey, px, 0.29, bd / 2 + 0.11)); // canopy
        bg.add(makeBox(0.36, 0.06, 0.18, concreteMat, px, 0.03, bd / 2 + 0.1)); // steps
      }

      // Glazed & unglazed projecting balconies across floors 2-9
      const floors = 8;
      for (let f = 1; f < floors; f++) {
        const fy = 0.28 + f * 0.215;
        for (const bxOff of [-bw * 0.34, -bw * 0.04, bw * 0.3]) {
          const isGlazed = (f + Math.round(bxOff * 10)) % 3 !== 0;
          const isWoodClad = (f * 3 + Math.round(bxOff * 5)) % 4 === 0;
          bg.add(makeBox(0.34, 0.03, 0.14, panelGrey, bxOff, fy - 0.06, bd / 2 + 0.07));
          bg.add(
            makeBox(
              0.34,
              0.085,
              0.03,
              isWoodClad ? balconyWood : panelGrey,
              bxOff,
              fy - 0.015,
              bd / 2 + 0.13,
            ),
          );
          if (isGlazed) {
            bg.add(makeBox(0.32, 0.08, 0.11, balconyGlaze, bxOff, fy + 0.06, bd / 2 + 0.065));
          }
        }
      }
      root.add(bg);
    };

    // Building 1 (North back block facing courtyard) + Building 2 (West block perpendicular)
    buildNineStoryPanel(0.32, -1.48, 2.75, 0.82, 0);
    buildNineStoryPanel(-1.55, -0.35, 2.15, 0.8, Math.PI / 2);
    return root;
  }

  // --------------------------------------------------------------------------
  // 2. ПРОМЫШЛЕННЫЙ ЗАВОД — Concrete+Brick hall, skylights, red-white smokestack, pipes, truck & PO-2 fence
  // --------------------------------------------------------------------------
  if (id === 'factory') {
    addSquarePlinth(root, BASE, concreteMat, plinthRimMat, 0.16);
    const hallGrey = new THREE.MeshStandardMaterial({ color: 0x767b7e, roughness: 0.86 });

    // Main factory hall (concrete frame + brick lower walls + ribbed roof + sawtooth skylights)
    root.add(makeBox(2.35, 0.38, 1.55, brickMat, -0.42, 0.35, -0.68));
    root.add(makeBox(2.38, 0.56, 1.58, hallGrey, -0.42, 0.82, -0.68));
    root.add(makeBox(2.44, 0.07, 1.64, corrugatedMat, -0.42, 1.13, -0.68));
    for (const sx of [-1.15, -0.42, 0.31]) {
      root.add(makeBox(0.38, 0.16, 1.32, windowWallMat, sx, 1.24, -0.68));
      root.add(makeBox(0.42, 0.04, 1.36, steelDarkMat, sx, 1.33, -0.68));
    }
    // Loading bay doors & concrete loading ramp on front (+Z) side
    root.add(makeBox(1.8, 0.14, 0.34, concreteMat, -0.5, 0.23, 0.22));
    for (const gx of [-1.05, -0.45, 0.15]) {
      root.add(makeBox(0.36, 0.36, 0.04, corrugatedMat, gx, 0.46, 0.1));
    }

    // Tall red-white aviation-banded brick smokestack + boiler house annex
    root.add(makeBox(0.75, 0.62, 0.72, brickMat, 1.35, 0.47, -1.08));
    const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.2, 2.38, 14), smokestackMat);
    stack.position.set(1.5, 1.35, -1.08);
    stack.castShadow = true;
    root.add(stack);
    // Breeching flue duct connecting hall/boiler to stack
    root.add(makeBox(0.68, 0.22, 0.22, steelDarkMat, 1.05, 0.72, -1.08));

    // Rusty overhead pipe bridge & surface pipes + valves
    for (const pz of [-0.08, 0.02]) {
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 1.15, 8), rustyPipeMat);
      pipe.rotation.z = Math.PI / 2;
      pipe.position.set(1.3, 0.52, pz);
      pipe.castShadow = true;
      root.add(pipe);
    }
    for (const px of [0.85, 1.75]) {
      root.add(makeBox(0.06, 0.42, 0.22, steelDarkMat, px, 0.37, -0.03));
    }

    // Wooden pallets & stacked crates + truck backed at loading dock + manhole
    for (const [px, pz] of [
      [1.1, 0.85],
      [1.42, 0.85],
      [1.1, 1.18],
    ]) {
      root.add(makeBox(0.24, 0.04, 0.22, woodMat, px, 0.18, pz));
      root.add(makeBox(0.19, 0.14, 0.17, new THREE.MeshStandardMaterial({ color: 0x876c4a, roughness: 0.88 }), px, 0.27, pz));
    }
    addTruckVehicle(root, -0.45, 0.88, -Math.PI / 2, 0.16, 'cargo', 0x5c6670, 0xaba79d);
    addManholeHatch(root, 0.45, 1.18, 0.16, concreteMat, steelDarkMat);
    addStreetLight(root, 1.82, 1.75, 0.16, steelDarkMat, -1, 0);

    // Perimeter Soviet PO-2 diamond concrete fence with barbed wire, gate & checkpoint kiosk
    addPO2ConcreteFence(root, 4.45, 4.45, 0.16, po2Mat, concreteMat, steelDarkMat, {
      barbedWire: true,
      gateSide: 'front',
      kppMat: brickMat,
      hazardMat,
    });
    return root;
  }

  // --------------------------------------------------------------------------
  // 3. АЗС (ЗАПРАВКА) — Canopy, 4 fuel dispensers, panoramic shop, price stele, hatches, curbs & low fence
  // --------------------------------------------------------------------------
  if (id === 'gas-station') {
    addSquarePlinth(root, BASE, asphaltMat, plinthRimMat, 0.16);
    const fasciaMat = new THREE.MeshStandardMaterial({ color: 0x43574b, roughness: 0.58, metalness: 0.2 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0xb68a36, roughness: 0.62 });
    const shopGlass = new THREE.MeshStandardMaterial({ color: 0x2c3c46, roughness: 0.18, metalness: 0.55 });
    const canopyTop = new THREE.MeshStandardMaterial({ color: 0xc2c3bd, roughness: 0.65 });
    const lowRailMat = new THREE.MeshStandardMaterial({ color: 0x4e5459, roughness: 0.65, metalness: 0.45 });

    // Lane entrance/exit white road markings & concrete curbs
    addCurbRect(root, 0, 0, 4.55, 4.55, 0.16, curbMat, 0.04);
    for (const lx of [-1.25, 0.85]) {
      root.add(makeBox(0.06, 0.008, 1.4, roadLineMat, lx, 0.165, 1.45, false, false));
    }

    // Main station shop building (rear-left) with panoramic storefront glass + AC unit
    root.add(makeBox(1.95, 0.56, 1.05, concreteMat, -0.55, 0.44, -1.28));
    root.add(makeBox(1.55, 0.36, 0.05, shopGlass, -0.55, 0.38, -0.75));
    root.add(makeBox(2.04, 0.1, 1.14, fasciaMat, -0.55, 0.76, -1.28));
    root.add(makeBox(0.24, 0.14, 0.22, steelLightMat, -1.1, 0.88, -1.42)); // rooftop HVAC

    // Forecourt canopy on 4 steel columns covering 2 pump islands (4 fuel dispensers)
    root.add(makeBox(2.65, 0.09, 1.75, canopyTop, -0.25, 1.04, 0.38));
    root.add(makeBox(2.69, 0.06, 1.79, fasciaMat, -0.25, 1.02, 0.38));
    root.add(makeBox(2.71, 0.025, 1.81, trimMat, -0.25, 1.06, 0.38));
    for (const [cx, cz] of [
      [-1.05, -0.15],
      [0.55, -0.15],
      [-1.05, 0.92],
      [0.55, 0.92],
    ]) {
      root.add(makeBox(0.11, 0.86, 0.11, steelLightMat, cx, 0.59, cz));
    }

    // Two pump islands with 4 dispensers, crash bollards & trash bins
    for (const iz of [-0.08, 0.82]) {
      root.add(makeBox(2.05, 0.06, 0.36, curbMat, -0.25, 0.19, iz));
      for (const px of [-0.68, 0.18]) {
        root.add(makeBox(0.22, 0.28, 0.14, canopyTop, px, 0.36, iz));
        root.add(makeBox(0.23, 0.06, 0.15, fasciaMat, px, 0.47, iz));
      }
      // Yellow-black crash bollards at island ends + trash bin
      for (const bx of [-1.22, 0.72]) {
        const bol = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.18, 8), hazardMat);
        bol.position.set(bx, 0.26, iz);
        root.add(bol);
      }
      addTrashBin(root, -0.25, iz, 0.22, steelDarkMat);
    }

    // Price pylon stele near entrance road + underground tank hatches + parked car refueling
    root.add(makeBox(0.28, 1.08, 0.12, fasciaMat, 1.68, 0.7, 1.48));
    root.add(makeBox(0.22, 0.54, 0.13, steelDarkMat, 1.68, 0.76, 1.48));
    for (const hz of [-0.95, -0.58, -0.21]) {
      addManholeHatch(root, 1.58, hz, 0.16, concreteMat, steelDarkMat);
    }
    addTinyCar(root, -0.22, 0.36, 0x5c6870, 0, 0.16);
    addLowYardFence(root, 0, -2.18, 4.4, 0.04, 0.16, lowRailMat);
    addLowYardFence(root, -2.18, 0, 0.04, 4.4, 0.16, lowRailMat);
    addLowYardFence(root, 2.18, 0, 0.04, 4.4, 0.16, lowRailMat);
    return root;
  }

  // --------------------------------------------------------------------------
  // 4. НЕФТЕБАЗА / НПЗ — 4 large vertical steel tanks w/ spiral stairs & rust, manifold pipes & bund walls
  // --------------------------------------------------------------------------
  if (id === 'oil-depot') {
    addSquarePlinth(root, BASE, gravelMat, plinthRimMat, 0.16);
    const valveRedMat = new THREE.MeshStandardMaterial({ color: 0x7c342e, roughness: 0.65 });

    // Concrete containment bund wall around tank farm
    addCurbRect(root, -0.35, -0.25, 3.25, 3.25, 0.16, concreteMat, 0.22);
    root.add(makeBox(3.2, 0.03, 3.2, concreteMat, -0.35, 0.175, -0.25, false, true));

    // 4 large cylindrical storage tanks with rust streaks, roof guardrails & spiral staircases
    for (const [tx, tz, stairAngle] of [
      [-1.12, -1.02, 0.4],
      [0.42, -1.02, 0.6],
      [-1.12, 0.52, -0.3],
      [0.42, 0.52, 0.1],
    ]) {
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.58, 0.92, 24), tankMat);
      tank.position.set(tx, 0.65, tz);
      tank.castShadow = true;
      tank.receiveShadow = true;
      root.add(tank);

      const coneRoof = new THREE.Mesh(new THREE.ConeGeometry(0.59, 0.13, 24), tankMat);
      coneRoof.position.set(tx, 1.175, tz);
      coneRoof.castShadow = true;
      root.add(coneRoof);

      // Top safety handrail ring + roof hatch
      const rail = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.012, 6, 20), steelDarkMat);
      rail.rotation.x = Math.PI / 2;
      rail.position.set(tx, 1.19, tz);
      root.add(rail);
      addManholeHatch(root, tx + 0.18, tz + 0.15, 1.13, steelDarkMat, rustyPipeMat);

      addExternalSpiralStair(root, tx, tz, 0.58, 0.19, 1.14, steelDarkMat, 14, stairAngle, Math.PI * 1.1);
    }

    // Piping manifold + shutoff valves between tank rows & pump station
    for (const px of [-0.36, -0.28]) {
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 2.7, 8), steelLightMat);
      pipe.rotation.x = Math.PI / 2;
      pipe.position.set(px, 0.3, -0.25);
      root.add(pipe);
    }
    for (const vz of [-0.85, 0.35, 1.48]) {
      const vw = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.025, 10), valveRedMat);
      vw.position.set(-0.32, 0.37, vz);
      root.add(vw);
    }

    // Pump station building + fuel tanker loading bay
    root.add(makeBox(0.75, 0.42, 0.95, brickMat, 1.62, 0.37, -0.82));
    root.add(makeBox(0.8, 0.05, 1.0, roofDarkMat, 1.62, 0.605, -0.82));
    addTruckVehicle(root, 1.62, 0.82, Math.PI / 2, 0.16, 'tanker', 0x5c646b, 0xbabcb6);
    addManholeHatch(root, 1.25, 1.55, 0.16, concreteMat, steelDarkMat);

    // Perimeter solid concrete fence with barbed wire & corner floodlight masts
    addPO2ConcreteFence(root, 4.46, 4.46, 0.16, po2Mat, concreteMat, steelDarkMat, {
      barbedWire: true,
      gateSide: 'front',
      kppMat: concreteMat,
    });
    for (const [mx, mz] of [
      [-1.98, -1.98],
      [1.98, -1.98],
      [1.98, 1.98],
    ]) {
      addStreetLight(root, mx, mz, 0.16, steelDarkMat, mx > 0 ? -1 : 1, mz > 0 ? -1 : 1, 1.15);
    }
    return root;
  }

  // --------------------------------------------------------------------------
  // 5. ТЭС (ЭЛЕКТРОСТАНЦИЯ) — Turbine/boiler hall, 2 hyperbolic cooling towers, stack, switchgear & barbed fence
  // --------------------------------------------------------------------------
  if (id === 'power-plant') {
    addSquarePlinth(root, BASE, concreteMat, plinthRimMat, 0.16);
    const towerConcrete = new THREE.MeshStandardMaterial({
      map: tex.concreteMap,
      color: 0x999993,
      roughness: 0.9,
      side: THREE.DoubleSide,
    });
    const insulatedPipe = new THREE.MeshStandardMaterial({ color: 0x8f9294, roughness: 0.62 });

    // Hyperbolic concrete cooling tower generator
    const buildCoolingTower = (cx: number, cz: number) => {
      const pts: THREE.Vector2[] = [];
      for (let i = 0; i <= 14; i++) {
        const t = i / 14;
        const r = 0.29 + Math.pow(t - 0.68, 2) * 0.42;
        pts.push(new THREE.Vector2(r, 0.14 + t * 1.48));
      }
      const tower = new THREE.Mesh(new THREE.LatheGeometry(pts, 24), towerConcrete);
      tower.position.set(cx, 0.16, cz);
      tower.castShadow = true;
      tower.receiveShadow = true;
      root.add(tower);

      // Dark basin + concrete V-columns supporting shell rim
      const basin = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.53, 0.08, 20), asphaltMat);
      basin.position.set(cx, 0.2, cz);
      root.add(basin);
      for (let k = 0; k < 10; k++) {
        const a = (k / 10) * Math.PI * 2;
        const strut = makeBox(0.032, 0.18, 0.032, concreteMat, cx + Math.cos(a) * 0.44, 0.25, cz + Math.sin(a) * 0.44);
        strut.rotation.z = Math.cos(a) * 0.22;
        root.add(strut);
      }
    };

    buildCoolingTower(-1.35, -1.2);
    buildCoolingTower(-0.1, -1.32);

    // Massive Turbine & Boiler Hall (concrete + corrugated sandwich cladding)
    root.add(makeBox(1.88, 0.72, 1.25, concreteMat, 0.98, 0.52, -0.58));
    root.add(makeBox(1.92, 0.46, 1.28, corrugatedMat, 0.98, 1.08, -0.58));
    root.add(makeBox(1.96, 0.06, 1.32, roofDarkMat, 0.98, 1.33, -0.58));
    root.add(makeBox(1.45, 0.22, 0.75, windowWallMat, 0.98, 0.62, 0.05));

    // Tall flue smokestack + steam pipes connecting boiler hall
    const flue = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.19, 2.52, 14), smokestackMat);
    flue.position.set(1.68, 1.42, -1.55);
    flue.castShadow = true;
    root.add(flue);

    const pipe1 = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.55, 8), insulatedPipe);
    pipe1.rotation.z = Math.PI / 2;
    pipe1.position.set(-0.45, 0.72, -0.58);
    root.add(pipe1);

    // Open High-Voltage Switchgear Yard (ОРУ) on crushed gravel pad in foreground
    root.add(makeBox(2.9, 0.03, 1.45, gravelMat, -0.25, 0.175, 1.05, false, true));
    addHVPortalGantry(root, -0.85, 0.78, 0.19, 1.05, 0.72, steelLightMat, ceramicMat, 0);
    addHVPortalGantry(root, 0.55, 0.78, 0.19, 1.05, 0.72, steelLightMat, ceramicMat, 0);
    // Overhead switchgear conductors
    for (const bx of [-1.14, -0.85, -0.56, 0.26, 0.55, 0.84]) {
      root.add(makeBox(0.012, 0.012, 0.62, steelDarkMat, bx, 0.76, 1.05, false, false));
    }
    // Step-up transformers near turbine hall
    for (const tx of [-0.55, 0.65]) {
      root.add(makeBox(0.36, 0.32, 0.28, steelDarkMat, tx, 0.34, 0.35));
    }
    addManholeHatch(root, 1.48, 0.88, 0.16, concreteMat, steelDarkMat);

    addPO2ConcreteFence(root, 4.46, 4.46, 0.16, po2Mat, concreteMat, steelDarkMat, {
      barbedWire: true,
      gateSide: 'front',
      kppMat: concreteMat,
    });
    return root;
  }

  // --------------------------------------------------------------------------
  // 6. СКЛАД БК / АРСЕНАЛ — Earth-bermed arched bunkers + crates under camo net + fire shield + watchtower + double chain-link
  // --------------------------------------------------------------------------
  if (id === 'ammo-depot') {
    addSquarePlinth(root, BASE, turfMat, plinthRimMat, 0.16);
    const doorMat = new THREE.MeshStandardMaterial({ color: 0x3b4438, roughness: 0.76, metalness: 0.4 });
    const crateMat = new THREE.MeshStandardMaterial({ color: 0x675b40, roughness: 0.9 });
    const camoMat = new THREE.MeshStandardMaterial({
      map: tex.camoNetMap,
      transparent: true,
      alphaTest: 0.25,
      side: THREE.DoubleSide,
      roughness: 0.92,
    });
    const fireBoardMat = new THREE.MeshStandardMaterial({ color: 0x8b332c, roughness: 0.7 });

    // Concrete access drive & loading apron
    root.add(makeBox(4.0, 0.025, 0.95, concreteMat, 0, 0.172, 1.12, false, true));

    // Earth-bermed arched concrete storage bunkers (2 parallel caponiers)
    const capShape = new THREE.Shape();
    capShape.moveTo(-0.56, 0);
    capShape.absarc(0, 0, 0.56, Math.PI, 0, true);
    capShape.lineTo(0.56, 0);
    capShape.closePath();
    const moundGeo = new THREE.ExtrudeGeometry(capShape, { depth: 1.55, bevelEnabled: false });

    for (const bx of [-1.08, 0.55]) {
      const berm = new THREE.Mesh(moundGeo, turfMat);
      berm.position.set(bx, 0.16, -1.68);
      berm.castShadow = true;
      berm.receiveShadow = true;
      root.add(berm);

      // Concrete portal headwall + recessed steel blast doors
      root.add(makeBox(0.92, 0.52, 0.12, concreteMat, bx, 0.42, -0.13));
      root.add(makeBox(0.52, 0.36, 0.05, doorMat, bx, 0.34, -0.06));
      // Vent pipe on top of earthen berm + lightning rod mast
      const vent = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.26, 8), steelDarkMat);
      vent.position.set(bx, 0.78, -0.92);
      root.add(vent);
      const lRod = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.018, 1.05, 6), steelLightMat);
      lRod.position.set(bx + 0.38, 0.78, -1.38);
      root.add(lRod);
    }

    // Open concrete storage pad with wooden ammo crates under draped camo netting
    for (let cx = -1.32; cx <= -0.58; cx += 0.26) {
      for (let cz = 0.88; cz <= 1.32; cz += 0.22) {
        root.add(makeBox(0.2, 0.14, 0.16, crateMat, cx, 0.255, cz));
      }
    }
    const netGeo = new THREE.PlaneGeometry(1.12, 0.85, 6, 6);
    const net = new THREE.Mesh(netGeo, camoMat);
    net.rotation.x = -Math.PI / 2;
    net.position.set(-0.95, 0.46, 1.1);
    net.castShadow = true;
    root.add(net);
    for (const [px, pz] of [
      [-1.46, 0.7],
      [-0.44, 0.7],
      [-1.46, 1.5],
      [-0.44, 1.5],
    ]) {
      root.add(makeBox(0.025, 0.3, 0.025, woodMat, px, 0.31, pz));
    }

    // Red fire-safety tool shield + Guard Watchtower
    root.add(makeBox(0.18, 0.22, 0.04, fireBoardMat, 0.05, 0.32, 0.62));
    // Watchtower on corner
    for (const [wx, wz] of [
      [1.45, 0.45],
      [1.79, 0.45],
      [1.45, 0.79],
      [1.79, 0.79],
    ]) {
      root.add(makeBox(0.035, 0.68, 0.035, steelDarkMat, wx, 0.5, wz));
    }
    root.add(makeBox(0.46, 0.32, 0.46, concreteMat, 1.62, 0.96, 0.62));
    root.add(makeBox(0.54, 0.06, 0.54, roofDarkMat, 1.62, 1.15, 0.62));

    addChainLinkDoubleFence(root, 4.46, 4.46, 0.16, chainLinkMat, steelDarkMat, 'front');
    return root;
  }

  // --------------------------------------------------------------------------
  // 7. МОРСКОЙ / РЕЧНОЙ ПОРТ — Quay w/ bollards & fenders, moored ship, rusty portal crane, rails, containers, corrugated fence
  // --------------------------------------------------------------------------
  if (id === 'port') {
    const waterMat = new THREE.MeshStandardMaterial({
      map: tex.waterMap,
      bumpMap: tex.waterBump,
      bumpScale: 0.03,
      roughness: 0.34,
      metalness: 0.25,
    });
    const quayFloorMat = concreteMat;
    const craneOchre = new THREE.MeshStandardMaterial({ color: 0xa47936, roughness: 0.64, metalness: 0.35 });
    const railBedMat = new THREE.MeshStandardMaterial({ map: tex.railTrackMap, roughness: 0.85 });
    const hullMat = new THREE.MeshStandardMaterial({ color: 0x3b3d40, roughness: 0.74 });
    const hullRustMat = new THREE.MeshStandardMaterial({ color: 0x6c3d32, roughness: 0.82 });
    const cMatA = new THREE.MeshStandardMaterial({ color: 0x744337, roughness: 0.76 });
    const cMatB = new THREE.MeshStandardMaterial({ color: 0x455868, roughness: 0.76 });
    const cMatC = new THREE.MeshStandardMaterial({ color: 0x4f5b46, roughness: 0.76 });
    const fenderMat = new THREE.MeshStandardMaterial({ color: 0x202224, roughness: 0.92 });

    // Square plinth split between water basin (front +Z) & reinforced concrete quay (back -Z)
    addSquarePlinth(root, BASE, waterMat, plinthRimMat, 0.14);
    root.add(makeBox(4.74, 0.18, 2.82, quayFloorMat, 0, 0.22, -0.96, false, true));

    // Quay edge mooring bollards & black rubber dock fenders
    for (const bx of [-1.75, -0.65, 0.45, 1.55]) {
      const bol = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.11, 8), steelDarkMat);
      bol.position.set(bx, 0.36, 0.36);
      root.add(bol);
      const fend = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.22, 8), fenderMat);
      fend.rotation.z = Math.PI / 2;
      fend.position.set(bx + 0.35, 0.24, 0.46);
      root.add(fend);
    }

    // Rail tracks along quay wall + warehouse + stacked containers
    root.add(makeBox(4.4, 0.015, 0.34, railBedMat, 0, 0.318, 0.02, false, true));
    root.add(makeBox(1.58, 0.56, 1.05, corrugatedMat, -1.28, 0.59, -1.32));
    root.add(makeBox(1.64, 0.06, 1.1, roofDarkMat, -1.28, 0.9, -1.32));
    for (let i = 0; i < 6; i++) {
      const cx = 0.22 + (i % 3) * 0.56;
      const cz = i < 3 ? -1.48 : -1.08;
      const cm = i % 3 === 0 ? cMatA : i % 3 === 1 ? cMatB : cMatC;
      root.add(makeBox(0.48, 0.22, 0.24, cm, cx, 0.42, cz));
      if (i % 2 === 0) root.add(makeBox(0.48, 0.22, 0.24, cMatB, cx, 0.64, cz));
    }

    // Large weathered ochre portal dock crane straddling quay rails
    for (const lx of [-0.35, 0.28]) {
      root.add(makeBox(0.08, 0.85, 0.08, craneOchre, lx, 0.72, -0.18));
      root.add(makeBox(0.08, 0.85, 0.08, craneOchre, lx, 0.72, 0.24));
    }
    root.add(makeBox(0.72, 0.14, 0.54, craneOchre, -0.04, 1.18, 0.03));
    root.add(makeBox(0.28, 0.24, 0.28, craneOchre, -0.04, 1.37, 0.03));
    const boom = makeBox(0.11, 0.12, 1.65, craneOchre, -0.04, 1.56, 0.65);
    boom.rotation.x = 0.38;
    root.add(boom);

    // Moored cargo container ship along quay (+Z water side)
    const shipG = new THREE.Group();
    shipG.position.set(0.15, 0.16, 1.38);
    shipG.add(makeBox(3.4, 0.22, 0.88, hullMat, 0, 0.11, 0));
    shipG.add(makeBox(3.42, 0.08, 0.9, hullRustMat, 0, 0.04, 0));
    shipG.add(makeBox(0.55, 0.52, 0.74, new THREE.MeshStandardMaterial({ color: 0xbcbab2, roughness: 0.75 }), -1.25, 0.46, 0));
    shipG.add(makeBox(0.68, 0.14, 0.78, steelDarkMat, -1.25, 0.62, 0));
    for (const sx of [-0.55, 0.05, 0.65]) {
      shipG.add(makeBox(0.5, 0.2, 0.3, cMatA, sx, 0.32, -0.18));
      shipG.add(makeBox(0.5, 0.2, 0.3, cMatB, sx, 0.32, 0.18));
      shipG.add(makeBox(0.5, 0.2, 0.3, cMatC, sx, 0.52, -0.18));
    }
    root.add(shipG);

    // Landward corrugated steel perimeter fence (back & side edges)
    addCorrugatedFence(root, 4.46, 2.75, 0.3, corrugatedMat, steelDarkMat, false, true);
    return root;
  }

  // --------------------------------------------------------------------------
  // 8. ВОЕННАЯ БАЗА — 2-story khaki HQ, hangars, helipad 'H', comms tower, sandbags, blocks, barbed fence & KPP
  // --------------------------------------------------------------------------
  if (id === 'military-base') {
    addSquarePlinth(root, BASE, concreteMat, plinthRimMat, 0.16);
    const khakiWallMat = new THREE.MeshStandardMaterial({ color: 0x5c6248, roughness: 0.88 });
    const sandbagMat = new THREE.MeshStandardMaterial({ color: 0x867a5c, roughness: 0.94 });

    // 2-story khaki headquarters & barracks
    root.add(makeBox(1.85, 0.72, 0.95, khakiWallMat, -1.05, 0.52, -1.32));
    root.add(makeBox(1.78, 0.52, 0.97, windowWallMat, -1.05, 0.52, -1.32));
    root.add(makeBox(1.92, 0.08, 1.02, roofDarkMat, -1.05, 0.91, -1.32));
    root.add(makeBox(0.32, 0.08, 0.2, concreteMat, -1.05, 0.2, -0.78)); // entrance steps

    // Vehicle hangars (2 bays) + military cargo truck
    for (const hz of [-0.15, 0.85]) {
      root.add(makeBox(1.42, 0.54, 0.78, corrugatedMat, -1.25, 0.43, hz));
      root.add(makeBox(0.05, 0.38, 0.56, steelDarkMat, -0.53, 0.35, hz));
    }
    addTruckVehicle(root, 0.1, 0.72, 0.15, 0.16, 'military', 0x4b533b, 0x525c41);

    // Circular helipad with faded ochre "H"
    addHelipadSpot(root, 1.02, 0.42, 0.16, asphaltMat, 0.78);

    // Lattice comms tower w/ dish & antennas
    const towerG = new THREE.Group();
    towerG.position.set(1.28, 0.16, -1.28);
    for (const [lx, lz] of [
      [-0.14, -0.14],
      [0.14, -0.14],
      [-0.14, 0.14],
      [0.14, 0.14],
    ]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.028, 1.65, 6), steelLightMat);
      leg.position.set(lx * 0.7, 0.825, lz * 0.7);
      towerG.add(leg);
    }
    const whip = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.014, 0.52, 6), steelLightMat);
    whip.position.set(0, 1.88, 0);
    towerG.add(whip);
    const dish = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.04, 0.06, 12), concreteMat);
    dish.rotation.x = Math.PI / 2;
    dish.position.set(0, 1.38, 0.15);
    towerG.add(dish);
    root.add(towerG);

    // Sandbag bunker positions at KPP entry + manhole
    root.add(makeBox(0.45, 0.16, 0.14, sandbagMat, -0.68, 0.24, 1.78));
    root.add(makeBox(0.45, 0.16, 0.14, sandbagMat, 0.72, 0.24, 1.78));
    addManholeHatch(root, 0.12, -0.58, 0.16, concreteMat, steelDarkMat);

    // Perimeter concrete PO-2 fence w/ barbed wire, striped barrier arm, KPP booth & anti-ram blocks
    addPO2ConcreteFence(root, 4.46, 4.46, 0.16, po2Mat, concreteMat, steelDarkMat, {
      barbedWire: true,
      gateSide: 'front',
      kppMat: khakiWallMat,
      hazardMat,
      addAntiRam: true,
    });
    return root;
  }

  // --------------------------------------------------------------------------
  // 9. МЕТКОМБИНАТ — Soot mill hall, blast furnace w/ stairs & Cowper stoves, slag ladles, ore/coal piles, rail wagons
  // --------------------------------------------------------------------------
  if (id === 'metallurgy') {
    addSquarePlinth(root, BASE, concreteMat, plinthRimMat, 0.16);
    const furnaceSteel = new THREE.MeshStandardMaterial({ color: 0x36393d, roughness: 0.72, metalness: 0.52 });
    const oreMat = new THREE.MeshStandardMaterial({ color: 0x623b2c, roughness: 0.96 });
    const coalMat = new THREE.MeshStandardMaterial({ color: 0x222426, roughness: 0.96 });
    const railMat = new THREE.MeshStandardMaterial({ map: tex.railTrackMap, roughness: 0.86 });

    // Huge dark soot-stained mill hall with monitor skylights
    root.add(makeBox(2.45, 0.92, 1.35, sootMetalMat, -0.78, 0.62, -1.15));
    root.add(makeBox(2.5, 0.06, 1.4, roofDarkMat, -0.78, 1.11, -1.15));
    root.add(makeBox(2.05, 0.2, 0.42, sootMetalMat, -0.78, 1.22, -1.15));

    // Blast furnace tower + structural collar platforms + downcomer pipe + 3 Cowper hot-blast stoves
    const bf = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.38, 1.75, 16), furnaceSteel);
    bf.position.set(1.18, 1.04, -1.02);
    bf.castShadow = true;
    root.add(bf);
    for (const py of [0.85, 1.32, 1.72]) {
      const deck = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.04, 14), steelLightMat);
      deck.position.set(1.18, py, -1.02);
      root.add(deck);
    }
    addExternalSpiralStair(root, 1.18, -1.02, 0.36, 0.18, 1.72, steelLightMat, 14, 0.5, Math.PI * 1.25);

    for (const sx of [0.38, 0.68, 0.98]) {
      const cowper = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 1.18, 12), furnaceSteel);
      cowper.position.set(sx, 0.75, -0.35);
      cowper.castShadow = true;
      root.add(cowper);
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 8), furnaceSteel);
      dome.position.set(sx, 1.34, -0.35);
      root.add(dome);
    }
    // Pipe & conveyor trestle bridge connecting furnace to mill hall
    const bridge = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 1.25, 8), rustyPipeMat);
    bridge.rotation.z = Math.PI / 2;
    bridge.position.set(0.45, 1.32, -1.05);
    root.add(bridge);

    // Dual soot-darkened smokestacks
    for (const [cx, cz] of [
      [-1.72, -1.55],
      [1.72, -1.55],
    ]) {
      const ch = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.14, 2.05, 12), sootMetalMat);
      ch.position.set(cx, 1.18, cz);
      ch.castShadow = true;
      root.add(ch);
    }

    // Iron ore & coal conical stockpiles
    const orePile = new THREE.Mesh(new THREE.ConeGeometry(0.54, 0.44, 14), oreMat);
    orePile.position.set(-1.38, 0.38, 0.62);
    orePile.castShadow = true;
    root.add(orePile);
    const coalPile = new THREE.Mesh(new THREE.ConeGeometry(0.5, 0.4, 14), coalMat);
    coalPile.position.set(-0.28, 0.36, 0.66);
    coalPile.castShadow = true;
    root.add(coalPile);

    // Railway siding + freight hopper wagons & conical slag ladles
    root.add(makeBox(4.3, 0.02, 0.42, railMat, 0, 0.17, 1.5, false, true));
    for (const wx of [-1.25, -0.38]) {
      root.add(makeBox(0.72, 0.24, 0.26, rustyPipeMat, wx, 0.31, 1.5));
    }
    for (const lx of [0.85, 1.42]) {
      const ladle = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.09, 0.24, 12), furnaceSteel);
      ladle.position.set(lx, 0.3, 1.5);
      root.add(ladle);
    }

    addPO2ConcreteFence(root, 4.46, 4.46, 0.16, po2Mat, concreteMat, steelDarkMat, {
      barbedWire: false,
      gateSide: 'front',
    });
    return root;
  }

  // --------------------------------------------------------------------------
  // 10. Ж/Д УЗЕЛ / ДЕПО — Brick loco depot, parallel ballast tracks w/ sleepers, catenary, diesel loco & cars, semaphores
  // --------------------------------------------------------------------------
  if (id === 'railway-hub') {
    addSquarePlinth(root, BASE, gravelMat, plinthRimMat, 0.16);
    const railMat = new THREE.MeshStandardMaterial({ map: tex.railTrackMap, roughness: 0.88 });
    const locoGreen = new THREE.MeshStandardMaterial({ color: 0x3b5241, roughness: 0.62 });
    const wagonBrown = new THREE.MeshStandardMaterial({ color: 0x6b4536, roughness: 0.82 });

    // Brick locomotive depot with 2 tall steel bay doors + skylights & exhaust hoods
    root.add(makeBox(1.85, 0.72, 1.25, brickMat, -1.05, 0.52, -1.18));
    root.add(makeBox(1.9, 0.07, 1.3, roofDarkMat, -1.05, 0.91, -1.18));
    for (const dz of [-1.45, -0.92]) {
      root.add(makeBox(0.04, 0.48, 0.38, corrugatedMat, -0.11, 0.4, dz));
    }
    for (const vx of [-1.45, -0.75]) {
      root.add(makeBox(0.22, 0.12, 0.65, steelDarkMat, vx, 1.0, -1.18));
    }

    // 4 parallel rail tracks on raised gravel ballast + wooden ties
    for (const tz of [-1.45, -0.88, 0.22, 0.88, 1.48]) {
      const wLen = tz < 0 ? 2.45 : 4.35;
      const xPos = tz < 0 ? 0.95 : 0;
      root.add(makeBox(wLen, 0.035, 0.42, railMat, xPos, 0.18, tz, false, true));
    }

    // Overhead catenary contact-wire portal masts + wires
    for (const mx of [-1.65, 0.1, 1.65]) {
      root.add(makeBox(0.05, 0.84, 0.05, concreteMat, mx, 0.58, -0.25));
      root.add(makeBox(0.05, 0.84, 0.05, concreteMat, mx, 0.58, 1.82));
      root.add(makeBox(0.04, 0.04, 2.12, steelDarkMat, mx, 0.96, 0.78));
    }
    for (const wz of [0.22, 0.88, 1.48]) {
      root.add(makeBox(3.4, 0.01, 0.01, steelDarkMat, 0, 0.88, wz, false, false));
    }

    // Weathered diesel locomotive (2TE10 style cab) + freight wagons
    root.add(makeBox(1.05, 0.32, 0.27, locoGreen, 0.65, 0.37, 0.22));
    root.add(makeBox(0.28, 0.36, 0.28, steelDarkMat, 1.05, 0.39, 0.22));
    for (const wx of [-1.15, -0.15, 0.85]) {
      root.add(makeBox(0.78, 0.27, 0.27, wagonBrown, wx, 0.34, 0.88));
    }
    root.add(makeBox(0.76, 0.26, 0.27, steelLightMat, -0.65, 0.34, 1.48));

    // Brick dispatcher booth (Пост ЭЦ) + semaphore signal masts + chain-link perimeter fence
    root.add(makeBox(0.62, 0.46, 0.52, brickMat, 1.45, 0.39, -0.28));
    root.add(makeBox(0.66, 0.05, 0.56, roofDarkMat, 1.45, 0.64, -0.28));
    for (const [sx, sz] of [
      [-1.85, 0.55],
      [1.82, 1.18],
    ]) {
      root.add(makeBox(0.03, 0.55, 0.03, steelLightMat, sx, 0.44, sz));
      root.add(makeBox(0.06, 0.14, 0.04, steelDarkMat, sx, 0.68, sz));
    }
    addChainLinkDoubleFence(root, 4.46, 4.46, 0.16, chainLinkMat, concreteMat, 'front');
    return root;
  }

  // --------------------------------------------------------------------------
  // 11. КОМАНДНЫЙ ПУНКТ — Semi-underground reinforced concrete bunker, airlock entrance, white radome, diesel gen, vents, anti-ram
  // --------------------------------------------------------------------------
  if (id === 'command-center') {
    addSquarePlinth(root, BASE, concreteMat, plinthRimMat, 0.16);
    const bunkerMat = new THREE.MeshStandardMaterial({ color: 0x767974, roughness: 0.92 });
    const blastDoorMat = new THREE.MeshStandardMaterial({ color: 0x3b4042, roughness: 0.74, metalness: 0.45 });
    const radomeMat = new THREE.MeshStandardMaterial({ color: 0xc8c9c2, roughness: 0.52 });

    // Thick semi-underground battered concrete bunker mound & upper deck
    const mound = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 2.2, 0.56, 4), bunkerMat);
    mound.rotation.y = Math.PI / 4;
    mound.position.set(0, 0.44, -0.18);
    mound.castShadow = true;
    mound.receiveShadow = true;
    root.add(mound);

    root.add(makeBox(2.25, 0.14, 2.1, concreteMat, 0, 0.74, -0.18));

    // Hardened entrance airlock (тамбур-шлюз) with recessed ramp & blast door
    root.add(makeBox(0.95, 0.52, 0.68, concreteMat, -0.15, 0.42, 1.12));
    root.add(makeBox(0.48, 0.36, 0.08, blastDoorMat, -0.15, 0.34, 1.47));

    // Rooftop white geodesic radome + lattice antenna masts + armored vent shafts
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.46, 18, 14), radomeMat);
    dome.position.set(-0.55, 1.12, -0.45);
    dome.castShadow = true;
    root.add(dome);
    const domeCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.5, 0.18, 18), concreteMat);
    domeCollar.position.set(-0.55, 0.89, -0.45);
    root.add(domeCollar);

    for (const [ax, az] of [
      [0.65, -0.78],
      [0.75, 0.25],
    ]) {
      const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.03, 1.25, 6), steelLightMat);
      ant.position.set(ax, 1.42, az);
      root.add(ant);
      root.add(makeBox(0.28, 0.025, 0.025, steelLightMat, ax, 1.85, az));
    }

    // Diesel generator unit + concrete armored ventilation intakes + emergency manhole hatch
    root.add(makeBox(0.75, 0.36, 0.48, steelDarkMat, 1.32, 0.34, 0.82));
    for (const vx of [0.18, 0.52]) {
      root.add(makeBox(0.22, 0.28, 0.22, concreteMat, vx, 0.94, 0.48));
      root.add(makeBox(0.26, 0.06, 0.26, steelDarkMat, vx, 1.1, 0.48));
    }
    addManholeHatch(root, 0.12, -0.18, 0.81, concreteMat, steelDarkMat);

    // Tall PO-2 concrete fence w/ barbed wire + anti-ram blocks at entrance
    addPO2ConcreteFence(root, 4.46, 4.46, 0.16, po2Mat, concreteMat, steelDarkMat, {
      barbedWire: true,
      gateSide: 'front',
      kppMat: concreteMat,
      addAntiRam: true,
    });
    return root;
  }

  // --------------------------------------------------------------------------
  // 12. СТРАТЕГИЧЕСКИЙ МОСТ — Road+rail river bridge, concrete piers, steel trusses, crash barriers, reeded banks w/ concrete slabs
  // --------------------------------------------------------------------------
  if (id === 'bridge') {
    const waterMat = new THREE.MeshStandardMaterial({
      map: tex.waterMap,
      bumpMap: tex.waterBump,
      bumpScale: 0.032,
      roughness: 0.34,
      metalness: 0.24,
    });
    const trussSteel = new THREE.MeshStandardMaterial({ color: 0x525a62, roughness: 0.68, metalness: 0.48 });
    const railMat = new THREE.MeshStandardMaterial({ map: tex.railTrackMap, roughness: 0.88 });
    const reedMat = new THREE.MeshStandardMaterial({ color: 0x5d643d, roughness: 0.95 });

    addSquarePlinth(root, BASE, waterMat, plinthRimMat, 0.14);

    // Sloped green riverbanks (-X & +X) with concrete revetment slope slabs + shoreline reeds
    for (const bx of [-1.85, 1.85]) {
      const sign = Math.sign(bx);
      root.add(makeBox(1.05, 0.36, 4.72, turfMat, bx, 0.32, 0, false, true));
      const slopeSlab = makeBox(0.62, 0.08, 4.7, concreteMat, bx - sign * 0.65, 0.32, 0, false, true);
      slopeSlab.rotation.z = sign * 0.46;
      root.add(slopeSlab);

      for (const rz of [-1.75, -1.15, 1.25, 1.82]) {
        const reed = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.24, 5), reedMat);
        reed.position.set(bx - sign * 0.88, 0.24, rz);
        root.add(reed);
      }
    }

    // Two massive reinforced concrete piers with cutwaters in river
    for (const px of [-0.72, 0.72]) {
      root.add(makeBox(0.32, 0.64, 1.45, concreteMat, px, 0.42, 0));
      const cutWater = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.64, 4), concreteMat);
      cutWater.rotation.y = Math.PI / 4;
      cutWater.position.set(px, 0.42, 0.76);
      root.add(cutWater);
    }

    // Continuous concrete deck slab + asphalt 2-lane roadway + white center dashes + parallel rail track
    root.add(makeBox(4.78, 0.12, 1.38, concreteMat, 0, 0.78, 0));
    root.add(makeBox(4.78, 0.02, 0.68, asphaltMat, 0, 0.85, 0.24, false, true));
    for (let dx = -2.1; dx <= 2.1; dx += 0.48) {
      root.add(makeBox(0.24, 0.01, 0.035, roadLineMat, dx, 0.862, 0.24, false, false));
    }
    root.add(makeBox(4.78, 0.025, 0.42, railMat, 0, 0.852, -0.38, false, true));

    // Crash barriers & outer pedestrian railings
    root.add(makeBox(4.76, 0.09, 0.04, steelLightMat, 0, 0.89, -0.14));
    root.add(makeBox(4.76, 0.11, 0.03, steelDarkMat, 0, 0.9, 0.66));
    root.add(makeBox(4.76, 0.11, 0.03, steelDarkMat, 0, 0.9, -0.66));

    // Steel truss superstructure over center span
    for (const tz of [-0.65, -0.14, 0.65]) {
      root.add(makeBox(2.4, 0.06, 0.06, trussSteel, 0, 1.42, tz));
      for (let tx = -1.1; tx <= 1.1; tx += 0.55) {
        root.add(makeBox(0.05, 0.56, 0.05, trussSteel, tx, 1.14, tz));
        if (tx < 1.0) {
          const diag = makeBox(0.04, 0.72, 0.04, trussSteel, tx + 0.275, 1.14, tz);
          diag.rotation.z = 0.72;
          root.add(diag);
        }
      }
    }
    // Cross-bracing portals + bridge lampposts
    for (const cx of [-1.1, 0, 1.1]) {
      root.add(makeBox(0.05, 0.05, 1.32, trussSteel, cx, 1.42, 0));
    }
    for (const lx of [-1.75, 0, 1.75]) {
      addStreetLight(root, lx, 0.64, 0.84, steelDarkMat, 0, -1, 0.52);
    }
    return root;
  }

  // --------------------------------------------------------------------------
  // 13. ПОЖАРНАЯ ЧАСТЬ — 2-story brick station, 3 red bay doors, hose-drying tower, 2 fire trucks, water tank & neat fence
  // --------------------------------------------------------------------------
  if (id === 'fire-station') {
    addSquarePlinth(root, BASE, concreteMat, plinthRimMat, 0.16);
    const fireRedMat = new THREE.MeshStandardMaterial({ color: 0x8f2d27, roughness: 0.62, metalness: 0.2 });
    const neatFenceMat = new THREE.MeshStandardMaterial({ color: 0x455748, roughness: 0.72, metalness: 0.35 });

    // 2-story brick firehouse + white cornice trim + 3 red garage doors
    root.add(makeBox(2.45, 0.84, 1.35, brickMat, -0.35, 0.58, -1.05));
    root.add(makeBox(2.5, 0.07, 1.4, concreteMat, -0.35, 1.03, -1.05));
    root.add(makeBox(2.42, 0.06, 1.32, roofDarkMat, -0.35, 1.08, -1.05));
    // Upper crew windows + roof acoustic siren
    root.add(makeBox(2.2, 0.28, 0.04, windowWallMat, -0.35, 0.82, -0.37));
    const siren = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.14, 10), steelLightMat);
    siren.position.set(-0.95, 1.17, -1.05);
    root.add(siren);

    for (const dx of [-1.15, -0.35, 0.45]) {
      root.add(makeBox(0.54, 0.44, 0.05, fireRedMat, dx, 0.38, -0.37));
    }

    // Tall brick hose-drying & training tower on right side of station
    root.add(makeBox(0.58, 1.85, 0.58, brickMat, 1.25, 1.08, -1.2));
    root.add(makeBox(0.64, 0.08, 0.64, concreteMat, 1.25, 2.04, -1.2));
    for (const wy of [0.75, 1.18, 1.62]) {
      root.add(makeBox(0.22, 0.18, 0.04, windowWallMat, 1.25, wy, -0.9));
    }

    // Cylindrical reserve fire water tank + apron road lines + 2 red fire trucks outside
    const waterTank = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.62, 16), steelLightMat);
    waterTank.position.set(1.75, 0.47, -0.25);
    waterTank.castShadow = true;
    root.add(waterTank);

    root.add(makeBox(2.6, 0.01, 0.045, roadLineMat, -0.3, 0.166, 0.55, false, false));
    addTruckVehicle(root, -0.82, 0.72, Math.PI / 2, 0.16, 'firetruck', 0x8f2d27, 0xc7c6be);
    addTruckVehicle(root, 0.18, 0.72, Math.PI / 2, 0.16, 'firetruck', 0x8f2d27, 0xc7c6be);
    addManholeHatch(root, 1.1, 1.32, 0.16, concreteMat, fireRedMat);

    // Neat gray-green sectional perimeter fence & wide exit gate
    addCorrugatedFence(root, 4.46, 4.46, 0.16, neatFenceMat, concreteMat, true, true);
    return root;
  }

  // --------------------------------------------------------------------------
  // 14. ПОДСТАНЦИЯ 330 кВ — Gravel yard, concrete walkways, radiator transformers, steel portals, relay house, 'Danger' fence
  // --------------------------------------------------------------------------
  if (id === 'substation') {
    addSquarePlinth(root, BASE, gravelMat, plinthRimMat, 0.16);
    const txPaintMat = new THREE.MeshStandardMaterial({ color: 0x5c665d, roughness: 0.64, metalness: 0.35 });
    const warnSignMat = new THREE.MeshStandardMaterial({ color: 0xba8f2c, roughness: 0.7 });

    // Precast concrete cable-trench walkways across gravel yard
    root.add(makeBox(3.8, 0.025, 0.24, concreteMat, 0, 0.172, 0.32, false, true));
    root.add(makeBox(0.24, 0.025, 3.6, concreteMat, 0, 0.172, -0.08, false, true));

    // Two 330kV power transformers with cooling radiator banks, oil conservators & porcelain bushings
    for (const tx of [-0.92, 0.92]) {
      root.add(makeBox(0.68, 0.44, 0.48, txPaintMat, tx, 0.38, -0.35));
      for (const rz of [-0.62, -0.08]) {
        root.add(makeBox(0.56, 0.34, 0.09, steelLightMat, tx, 0.35, rz));
      }
      const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.48, 10), steelLightMat);
      drum.rotation.z = Math.PI / 2;
      drum.position.set(tx, 0.68, -0.45);
      root.add(drum);
      for (const bx of [tx - 0.18, tx, tx + 0.18]) {
        const bush = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.036, 0.24, 8), ceramicMat);
        bush.position.set(bx, 0.71, -0.22);
        root.add(bush);
      }
    }

    // Tall steel portal gantries w/ insulator strings & overhead busbars + relay control house
    addHVPortalGantry(root, -0.95, -1.35, 0.16, 1.45, 0.98, steelLightMat, ceramicMat);
    addHVPortalGantry(root, 0.95, -1.35, 0.16, 1.45, 0.98, steelLightMat, ceramicMat);
    addHVPortalGantry(root, -0.95, 0.85, 0.16, 1.45, 0.88, steelLightMat, glassInsulatorMat);
    addHVPortalGantry(root, 0.95, 0.85, 0.16, 1.45, 0.88, steelLightMat, glassInsulatorMat);
    for (const wx of [-1.32, -0.95, -0.58, 0.58, 0.95, 1.32]) {
      root.add(makeBox(0.012, 0.012, 2.2, steelDarkMat, wx, 0.96, -0.25, false, false));
    }

    // Relay control building (ОПУ) + surge arresters
    root.add(makeBox(1.15, 0.46, 0.72, brickMat, -1.35, 0.39, 1.48));
    root.add(makeBox(1.2, 0.05, 0.76, roofDarkMat, -1.35, 0.64, 1.48));
    addPO2ConcreteFence(root, 4.46, 4.46, 0.16, po2Mat, concreteMat, steelDarkMat, {
      barbedWire: true,
      gateSide: 'front',
    });
    // Yellow "Опасно" warning placards mounted on front concrete fence
    for (const sx of [-1.25, 1.25]) {
      root.add(makeBox(0.16, 0.12, 0.02, warnSignMat, sx, 0.32, 2.26, false, false));
    }
    return root;
  }

  // --------------------------------------------------------------------------
  // 15. УЗЛОВАЯ ПС 750 кВ — Expansive gravel yard, blast walls, massive autotransformers, giant 750kV pylons, control house, floodlights
  // --------------------------------------------------------------------------
  if (id === 'hub-substation') {
    addSquarePlinth(root, BASE, gravelMat, plinthRimMat, 0.16);
    const txPaintMat = new THREE.MeshStandardMaterial({ color: 0x566058, roughness: 0.62, metalness: 0.35 });

    // Concrete access tracks
    root.add(makeBox(4.15, 0.024, 0.24, concreteMat, 0, 0.172, 0.45, false, true));
    root.add(makeBox(0.24, 0.024, 3.85, concreteMat, 0, 0.172, 0, false, true));

    // 3 Massive 750kV single-phase autotransformers separated by tall concrete fire-blast walls
    for (const tx of [-1.18, 0, 1.18]) {
      root.add(makeBox(0.74, 0.56, 0.56, txPaintMat, tx, 0.44, -0.2));
      const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.62, 12), steelLightMat);
      drum.rotation.z = Math.PI / 2;
      drum.position.set(tx, 0.82, -0.32);
      root.add(drum);
      // Giant angled 750kV HV bushings
      for (const bx of [tx - 0.18, tx + 0.18]) {
        const bush = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.048, 0.42, 8), glassInsulatorMat);
        bush.position.set(bx, 0.9, -0.08);
        bush.rotation.x = 0.25;
        root.add(bush);
      }
    }
    for (const wx of [-0.59, 0.59]) {
      root.add(makeBox(0.12, 0.82, 0.92, concreteMat, wx, 0.57, -0.2));
    }

    // Giant 750kV steel portal pylons with long glass insulator strings & overhead busbars
    for (const pz of [-1.45, 0.95]) {
      addHVPortalGantry(root, -1.08, pz, 0.16, 1.72, 1.32, steelLightMat, glassInsulatorMat);
      addHVPortalGantry(root, 1.08, pz, 0.16, 1.72, 1.32, steelLightMat, glassInsulatorMat);
    }
    for (const wx of [-1.52, -1.08, -0.64, 0.64, 1.08, 1.52]) {
      root.add(makeBox(0.015, 0.015, 2.45, steelDarkMat, wx, 1.28, -0.25, false, false));
    }

    // 2-story Main Control Building (ОПУ) + corner floodlight towers
    root.add(makeBox(1.42, 0.68, 0.86, windowWallMat, -1.25, 0.5, 1.48));
    root.add(makeBox(1.48, 0.06, 0.92, roofDarkMat, -1.25, 0.87, 1.48));
    for (const [fx, fz] of [
      [-1.95, -1.95],
      [1.95, -1.95],
    ]) {
      addStreetLight(root, fx, fz, 0.16, steelLightMat, fx > 0 ? -1 : 1, 1, 1.38);
    }

    addPO2ConcreteFence(root, 4.46, 4.46, 0.16, po2Mat, concreteMat, steelDarkMat, {
      barbedWire: true,
      gateSide: 'front',
      kppMat: concreteMat,
    });
    return root;
  }

  // --------------------------------------------------------------------------
  // 16. БАЗА ДТЭК (РЕМОНТ) — Admin w/ muted yellow-black trim, open garage bay, yellow vans & bucket truck, cable spools & poles
  // --------------------------------------------------------------------------
  if (id === 'dtek') {
    addSquarePlinth(root, BASE, asphaltMat, plinthRimMat, 0.16);
    const dtekWallMat = new THREE.MeshStandardMaterial({ color: 0x7c8185, roughness: 0.78 });
    const dtekYellowMat = new THREE.MeshStandardMaterial({ color: 0xb9912a, roughness: 0.62 });
    const dtekDarkMat = new THREE.MeshStandardMaterial({ color: 0x26292d, roughness: 0.74 });
    const bayInterior = new THREE.MeshStandardMaterial({ color: 0x1c1e20, roughness: 0.94 });

    // 1-story admin building w/ muted yellow-black DTEK trim + entrance canopy
    root.add(makeBox(1.95, 0.58, 1.15, dtekWallMat, -1.05, 0.45, -1.18));
    root.add(makeBox(1.98, 0.12, 1.18, dtekYellowMat, -1.05, 0.76, -1.18));
    root.add(makeBox(2.02, 0.05, 1.22, dtekDarkMat, -1.05, 0.84, -1.18));
    root.add(makeBox(1.55, 0.24, 0.04, windowWallMat, -1.05, 0.48, -0.59));
    root.add(makeBox(0.45, 0.04, 0.24, dtekDarkMat, -1.05, 0.42, -0.48));

    // Adjacent repair garage bay with open roller door showing dark interior
    root.add(makeBox(1.25, 0.66, 1.15, corrugatedMat, 0.62, 0.49, -1.18));
    root.add(makeBox(1.28, 0.06, 1.18, roofDarkMat, 0.62, 0.85, -1.18));
    root.add(makeBox(0.75, 0.44, 0.16, bayInterior, 0.62, 0.38, -0.66));
    root.add(makeBox(0.78, 0.08, 0.05, dtekYellowMat, 0.62, 0.62, -0.59));

    // Storage yard: wooden cable spools, spare insulators & stacked tapered concrete utility poles
    for (const [sx, sz] of [
      [-1.78, 0.35],
      [-1.42, 0.42],
      [-1.72, 0.82],
    ]) {
      const spool = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.14, 12), woodMat);
      spool.rotation.z = Math.PI / 2;
      spool.position.set(sx, 0.32, sz);
      spool.castShadow = true;
      root.add(spool);
      const wireCore = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.11, 10), steelDarkMat);
      wireCore.rotation.z = Math.PI / 2;
      wireCore.position.set(sx, 0.32, sz);
      root.add(wireCore);
    }
    for (const pz of [1.22, 1.38]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.055, 1.48, 8), concreteMat);
      pole.rotation.z = Math.PI / 2;
      pole.position.set(-1.18, 0.215, pz);
      root.add(pole);
    }
    // Rack of spare glass insulators
    root.add(makeBox(0.45, 0.22, 0.26, woodMat, -1.55, 0.27, 1.65));

    // Yellow emergency vans + aerial bucket truck (автовышка) on asphalt apron
    addTruckVehicle(root, 0.62, 0.32, 0.2, 0.16, 'bucket', 0xb9912a, 0xc4c4bc);
    addTruckVehicle(root, 1.32, 0.92, Math.PI * 0.48, 0.16, 'cargo', 0xb9912a, 0xb9912a);
    addTruckVehicle(root, 0.32, 1.28, -0.1, 0.16, 'cargo', 0xb9912a, 0x2a2d32);
    addManholeHatch(root, -0.25, 0.42, 0.16, concreteMat, dtekDarkMat);

    // Gray corrugated metal fence with wide sliding gate
    addCorrugatedFence(root, 4.46, 4.46, 0.16, corrugatedMat, steelDarkMat, true, true);
    return root;
  }

  // --------------------------------------------------------------------------
  // 17. ВОЕННЫЙ АЭРОДРОМ — PAG concrete slab runway w/ bitumen seams & launch line, earth-bermed JBU shelters, ATC w/ radar, fuel depot, jet under camo net & PO-2 fence w/ KPP
  // --------------------------------------------------------------------------
  addSquarePlinth(root, BASE, turfMat, plinthRimMat, 0.16);

  const runwayMat = new THREE.MeshStandardMaterial({
    map: tex.runwayMap,
    bumpMap: tex.runwayBump,
    bumpScale: 0.032,
    roughness: 0.88,
    metalness: 0.03,
  });
  const launchLineMat = new THREE.MeshStandardMaterial({ color: 0xb58b32, roughness: 0.78 });
  const camoNetMat = new THREE.MeshStandardMaterial({
    map: tex.camoNetMap,
    transparent: true,
    alphaTest: 0.25,
    side: THREE.DoubleSide,
    roughness: 0.92,
  });
  const towerGlassMat = new THREE.MeshStandardMaterial({
    color: 0x35434c,
    roughness: 0.22,
    metalness: 0.48,
  });
  const lampHousingMat = new THREE.MeshStandardMaterial({ color: 0x9c8b4e, roughness: 0.6 });
  const greenLampMat = new THREE.MeshStandardMaterial({ color: 0x4c7852, roughness: 0.6 });

  // Main PAG concrete slab runway (z = +1.22) with concrete overrun shoulders & edge marker lamps
  root.add(makeBox(4.24, 0.04, 1.06, runwayMat, 0, 0.18, 1.22, false, true));
  for (const bx of [-2.02, 2.02]) {
    root.add(makeBox(0.18, 0.025, 1.02, concreteMat, bx, 0.172, 1.22, false, true));
  }
  for (let lx = -1.85; lx <= 1.85; lx += 0.62) {
    root.add(makeBox(0.055, 0.035, 0.055, lampHousingMat, lx, 0.2, 0.66, false, false));
    root.add(makeBox(0.055, 0.035, 0.055, lampHousingMat, lx, 0.2, 1.78, false, false));
  }
  for (const lz of [0.85, 1.1, 1.35, 1.6]) {
    root.add(makeBox(0.055, 0.035, 0.06, greenLampMat, -2.14, 0.2, lz, false, false));
  }

  // Parallel concrete taxiway (z = +0.26), dispersal apron (z = -0.58) & clear launch/takeoff guideline (пусковая линия)
  root.add(makeBox(3.75, 0.03, 0.34, concreteMat, -0.05, 0.175, 0.26, false, true));
  root.add(makeBox(3.5, 0.01, 0.042, launchLineMat, -0.05, 0.193, 0.26, false, false));
  for (const cx of [-1.52, -0.1, 1.38]) {
    root.add(makeBox(0.32, 0.03, 0.56, concreteMat, cx, 0.175, 0.56, false, true));
    root.add(makeBox(0.042, 0.01, 0.54, launchLineMat, cx, 0.193, 0.56, false, false));
  }
  // Launch starter threshold link onto runway centerline
  root.add(makeBox(0.045, 0.01, 0.5, launchLineMat, -1.52, 0.203, 0.96, false, false));

  // Concrete dispersal apron connecting JBU shelters & camouflaged fighter parking stand
  root.add(makeBox(2.95, 0.032, 0.92, concreteMat, -0.55, 0.176, -0.45, false, true));
  for (const px of [-1.45, -0.35, 0.52]) {
    root.add(makeBox(0.038, 0.01, 0.72, launchLineMat, px, 0.195, -0.1, false, false));
  }

  // Two Earth-Bermed Arched Reinforced-Concrete Aircraft Shelters (ЖБУ)
  const earthArchShape = new THREE.Shape();
  earthArchShape.moveTo(-0.58, 0);
  earthArchShape.absarc(0, 0, 0.58, Math.PI, 0, true);
  earthArchShape.lineTo(0.58, 0);
  earthArchShape.closePath();
  const earthBermGeo = new THREE.ExtrudeGeometry(earthArchShape, { depth: 1.08, bevelEnabled: false });

  const innerArchShape = new THREE.Shape();
  innerArchShape.moveTo(-0.46, 0);
  innerArchShape.absarc(0, 0, 0.46, Math.PI, 0, true);
  innerArchShape.lineTo(0.46, 0);
  innerArchShape.closePath();
  const innerVaultGeo = new THREE.ExtrudeGeometry(innerArchShape, { depth: 1.12, bevelEnabled: false });

  for (const hx of [-1.45, -0.32]) {
    const berm = new THREE.Mesh(earthBermGeo, turfMat);
    berm.position.set(hx, 0.16, -2.02);
    berm.castShadow = true;
    berm.receiveShadow = true;
    root.add(berm);

    const vault = new THREE.Mesh(innerVaultGeo, concreteMat);
    vault.position.set(hx, 0.16, -2.04);
    vault.castShadow = true;
    vault.receiveShadow = true;
    root.add(vault);

    // Concrete portal face + heavy split steel blast doors + rear exhaust baffle
    root.add(makeBox(0.96, 0.48, 0.08, concreteMat, hx, 0.4, -0.94));
    root.add(makeBox(0.32, 0.36, 0.05, steelDarkMat, hx - 0.17, 0.34, -0.89));
    root.add(makeBox(0.32, 0.36, 0.05, steelDarkMat, hx + 0.17, 0.34, -0.89));
    root.add(makeBox(0.34, 0.18, 0.1, steelDarkMat, hx, 0.25, -2.06));
  }

  // Fighter Jet parked on concrete stand under draped camouflage netting (истребитель под масксетью)
  const jetG = new THREE.Group();
  jetG.position.set(0.52, 0.21, -0.78);
  jetG.rotation.y = -Math.PI / 2;
  const jetBodyMat = new THREE.MeshStandardMaterial({ color: 0x6f777d, roughness: 0.58, metalness: 0.38 });
  const canopyMat = new THREE.MeshStandardMaterial({ color: 0x3a434a, roughness: 0.24, metalness: 0.55 });
  jetG.add(makeBox(0.86, 0.09, 0.14, jetBodyMat, 0, 0.045, 0));
  jetG.add(makeBox(0.22, 0.06, 0.08, canopyMat, 0.2, 0.095, 0));
  const jetWings = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.025, 0.72), jetBodyMat);
  jetWings.position.set(-0.08, 0.04, 0);
  jetWings.castShadow = true;
  jetG.add(jetWings);
  jetG.add(makeBox(0.14, 0.14, 0.03, jetBodyMat, -0.35, 0.12, -0.065));
  jetG.add(makeBox(0.14, 0.14, 0.03, jetBodyMat, -0.35, 0.12, 0.065));
  root.add(jetG);

  // Draped camo net canopy over fighter stand
  const camoCanopy = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 1.05, 4, 4), camoNetMat);
  camoCanopy.rotation.x = -Math.PI / 2;
  camoCanopy.position.set(0.52, 0.52, -0.82);
  camoCanopy.castShadow = true;
  root.add(camoCanopy);
  for (const [px, pz] of [
    [0.08, -1.32],
    [0.96, -1.32],
    [0.08, -0.32],
    [0.96, -0.32],
  ]) {
    root.add(makeBox(0.028, 0.36, 0.028, woodMat, px, 0.34, pz));
  }

  // ATC Control Tower (КДП) with muted cab glazing, balcony railing, radar dish & comms antennas
  root.add(makeBox(0.54, 1.05, 0.54, brickMat, 1.56, 0.685, -1.48));
  root.add(makeBox(0.76, 0.05, 0.76, concreteMat, 1.56, 1.22, -1.48));
  root.add(makeBox(0.68, 0.28, 0.68, towerGlassMat, 1.56, 1.38, -1.48));
  root.add(makeBox(0.76, 0.07, 0.76, roofDarkMat, 1.56, 1.55, -1.48));
  // Radar scanner dish + comm whip masts
  root.add(makeBox(0.08, 0.16, 0.08, steelDarkMat, 1.56, 1.66, -1.48));
  root.add(makeBox(0.34, 0.1, 0.05, steelLightMat, 1.56, 1.76, -1.48));
  const antMast = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.018, 0.55, 6), steelDarkMat);
  antMast.position.set(1.78, 1.85, -1.68);
  root.add(antMast);

  // Fuel Depot (Склад ГСМ) with 2 weathered horizontal tanks on containment pad + fuel tanker truck
  addCurbRect(root, 1.54, -0.35, 0.96, 1.15, 0.16, concreteMat, 0.08);
  root.add(makeBox(0.92, 0.025, 1.12, concreteMat, 1.54, 0.172, -0.35, false, true));
  for (const fz of [-0.62, -0.1]) {
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.66, 16), tankMat);
    tank.rotation.z = Math.PI / 2;
    tank.position.set(1.54, 0.36, fz);
    tank.castShadow = true;
    root.add(tank);
  }
  addTruckVehicle(root, 0.85, 0.02, 0.15, 0.16, 'tanker', 0x5c6469, 0xbabbb4);

  // Windsock pole, manhole hatches & service road behind runway edge
  const wsPole = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.018, 0.56, 6), steelDarkMat);
  wsPole.position.set(-1.95, 0.44, 0.48);
  root.add(wsPole);
  const wsCone = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.18, 8), new THREE.MeshStandardMaterial({ color: 0xa65a34, roughness: 0.78 }));
  wsCone.rotation.z = -Math.PI / 2;
  wsCone.position.set(-1.86, 0.68, 0.48);
  root.add(wsCone);
  addManholeHatch(root, 1.1, 0.45, 0.16, concreteMat, steelDarkMat);

  // Full PO-2 diamond concrete perimeter fence w/ barbed wire, KPP guardhouse & striped barrier gate
  addPO2ConcreteFence(root, 4.5, 4.5, 0.16, po2Mat, concreteMat, steelDarkMat, {
    barbedWire: true,
    gateSide: 'front',
    kppMat: brickMat,
    hazardMat,
    addAntiRam: true,
  });

  return root;
}

/**
 * Wide tactical-map 3D military airfield in weathered post-Soviet style:
 * centered long PAG concrete runway along z = 0 (aligned to AIRFIELD_RUNWAY_TILT_RAD),
 * parallel taxiway & turnoffs with yellow starter/launch lines, concrete dispersal apron,
 * 3 earth-bermed ЖБУ shelters, camouflaged fighter stand, ATC tower, fuel depot & PO-2 fence.
 */
export function buildAirfieldMap3DGroup(): THREE.Group {
  const tex = getPbrTextureSet();
  const root = new THREE.Group();

  const concreteMat = new THREE.MeshStandardMaterial({
    map: tex.concreteMap,
    bumpMap: tex.concreteBump,
    bumpScale: 0.025,
    roughness: 0.9,
    metalness: 0.04,
  });
  const brickMat = new THREE.MeshStandardMaterial({
    map: tex.brickMap,
    bumpMap: tex.brickBump,
    bumpScale: 0.032,
    roughness: 0.88,
  });
  const roofDarkMat = new THREE.MeshStandardMaterial({ color: 0x35393d, roughness: 0.86 });
  const steelDarkMat = new THREE.MeshStandardMaterial({ color: 0x2f353b, roughness: 0.68, metalness: 0.5 });
  const steelLightMat = new THREE.MeshStandardMaterial({ color: 0x7e878f, roughness: 0.56, metalness: 0.45 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x5c4632, roughness: 0.92 });
  const po2Mat = new THREE.MeshStandardMaterial({
    map: tex.po2FenceMap,
    bumpMap: tex.po2FenceBump,
    bumpScale: 0.042,
    roughness: 0.92,
  });
  const turfMat = new THREE.MeshStandardMaterial({
    map: tex.turfMap,
    color: 0x8d9584,
    roughness: 0.96,
  });
  const plinthRimMat = new THREE.MeshStandardMaterial({ color: 0x262922, roughness: 0.96 });
  const hazardMat = new THREE.MeshStandardMaterial({ map: tex.hazardMap, roughness: 0.72 });
  const tankMat = new THREE.MeshStandardMaterial({
    map: tex.tankWeatherMap,
    bumpMap: tex.tankWeatherBump,
    bumpScale: 0.025,
    roughness: 0.64,
    metalness: 0.25,
  });
  const longRunwayMat = new THREE.MeshStandardMaterial({
    map: tex.longRunwayMap,
    bumpMap: tex.longRunwayBump,
    bumpScale: 0.032,
    roughness: 0.88,
    metalness: 0.03,
  });
  const launchLineMat = new THREE.MeshStandardMaterial({ color: 0xb98d34, roughness: 0.76 });
  const camoNetMat = new THREE.MeshStandardMaterial({
    map: tex.camoNetMap,
    transparent: true,
    alphaTest: 0.25,
    side: THREE.DoubleSide,
    roughness: 0.92,
  });
  const towerGlassMat = new THREE.MeshStandardMaterial({
    color: 0x35434c,
    roughness: 0.22,
    metalness: 0.48,
  });
  const lampHousingMat = new THREE.MeshStandardMaterial({ color: 0xa6944e, roughness: 0.55 });
  const greenLampMat = new THREE.MeshStandardMaterial({ color: 0x508456, roughness: 0.55 });

  // Ground compound plinth centered horizontally at x = 0; runway centerline sits at z = 0
  const baseW = 9.36;
  const baseD = 3.74;
  const baseZ = -0.55;
  addShadowDisc(root, 0, baseZ, baseW * 0.56, baseD * 0.66, 0.52, 0.004);
  root.add(makeBox(baseW, 0.1, baseD, plinthRimMat, 0, 0.05, baseZ, false, true));
  root.add(makeBox(baseW - 0.06, 0.06, baseD - 0.06, turfMat, 0, 0.13, baseZ, false, true));

  // Main PAG concrete slab runway (x ∈ [-4.15, +4.15], centered at z = 0)
  root.add(makeBox(8.3, 0.044, 1.04, longRunwayMat, 0, 0.182, 0, false, true));
  // Concrete blast overrun pads at both ends
  for (const ox of [-4.33, 4.33]) {
    root.add(makeBox(0.36, 0.026, 0.98, concreteMat, ox, 0.173, 0, false, true));
    root.add(makeBox(0.05, 0.01, 0.62, launchLineMat, ox, 0.189, 0, false, false));
  }
  // Runway edge marker housings & threshold end bars
  for (let lx = -3.72; lx <= 3.72; lx += 0.74) {
    root.add(makeBox(0.055, 0.032, 0.055, lampHousingMat, lx, 0.196, -0.57, false, false));
    root.add(makeBox(0.055, 0.032, 0.055, lampHousingMat, lx, 0.196, 0.57, false, false));
  }
  for (const lz of [-0.36, -0.12, 0.12, 0.36]) {
    root.add(makeBox(0.055, 0.032, 0.06, greenLampMat, -4.18, 0.196, lz, false, false));
    root.add(makeBox(0.055, 0.032, 0.06, greenLampMat, 4.18, 0.196, lz, false, false));
  }

  // Parallel concrete taxiway (z = -0.84) & 3 turnoff connectors onto runway
  root.add(makeBox(7.2, 0.03, 0.32, concreteMat, 0, 0.175, -0.84, false, true));
  root.add(makeBox(6.95, 0.01, 0.042, launchLineMat, 0, 0.193, -0.84, false, false));
  for (const cx of [-3.36, -0.22, 3.36]) {
    root.add(makeBox(0.34, 0.03, 0.44, concreteMat, cx, 0.175, -0.58, false, true));
    root.add(makeBox(0.042, 0.01, 0.52, launchLineMat, cx, 0.193, -0.6, false, false));
  }

  // Wide concrete dispersal apron north of taxiway (connecting ЖБУ shelters, jet stand & fuel pad)
  root.add(makeBox(5.65, 0.032, 0.78, concreteMat, -0.58, 0.176, -1.36, false, true));
  for (const px of [-2.62, -1.42, -0.22, 0.96]) {
    root.add(makeBox(0.038, 0.01, 0.64, launchLineMat, px, 0.195, -1.24, false, false));
  }

  // 3 Earth-Bermed Arched Reinforced-Concrete Aircraft Shelters (ЖБУ)
  const earthArchShape = new THREE.Shape();
  earthArchShape.moveTo(-0.48, 0);
  earthArchShape.absarc(0, 0, 0.48, Math.PI, 0, true);
  earthArchShape.lineTo(0.48, 0);
  earthArchShape.closePath();
  const earthBermGeo = new THREE.ExtrudeGeometry(earthArchShape, { depth: 0.78, bevelEnabled: false });

  const innerArchShape = new THREE.Shape();
  innerArchShape.moveTo(-0.38, 0);
  innerArchShape.absarc(0, 0, 0.38, Math.PI, 0, true);
  innerArchShape.lineTo(0.38, 0);
  innerArchShape.closePath();
  const innerVaultGeo = new THREE.ExtrudeGeometry(innerArchShape, { depth: 0.81, bevelEnabled: false });

  for (const hx of [-2.62, -1.42, -0.22]) {
    const berm = new THREE.Mesh(earthBermGeo, turfMat);
    berm.position.set(hx, 0.16, -2.26);
    berm.castShadow = true;
    berm.receiveShadow = true;
    root.add(berm);

    const vault = new THREE.Mesh(innerVaultGeo, concreteMat);
    vault.position.set(hx, 0.16, -2.27);
    vault.castShadow = true;
    vault.receiveShadow = true;
    root.add(vault);

    // Concrete front portal + split heavy steel blast doors + rear exhaust baffle
    root.add(makeBox(0.8, 0.4, 0.07, concreteMat, hx, 0.36, -1.48));
    root.add(makeBox(0.26, 0.3, 0.04, steelDarkMat, hx - 0.14, 0.31, -1.44));
    root.add(makeBox(0.26, 0.3, 0.04, steelDarkMat, hx + 0.14, 0.31, -1.44));
    root.add(makeBox(0.28, 0.16, 0.09, steelDarkMat, hx, 0.24, -2.29));
  }

  // Fighter jet parked on concrete stand under draped camouflage netting
  const jetG = new THREE.Group();
  jetG.position.set(0.96, 0.21, -1.42);
  jetG.rotation.y = -Math.PI / 2;
  const jetBodyMat = new THREE.MeshStandardMaterial({ color: 0x6f777d, roughness: 0.56, metalness: 0.38 });
  const canopyMat = new THREE.MeshStandardMaterial({ color: 0x3a434a, roughness: 0.24, metalness: 0.55 });
  jetG.add(makeBox(0.84, 0.09, 0.14, jetBodyMat, 0, 0.045, 0));
  jetG.add(makeBox(0.22, 0.06, 0.08, canopyMat, 0.2, 0.095, 0));
  const jetWings = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.025, 0.7), jetBodyMat);
  jetWings.position.set(-0.08, 0.04, 0);
  jetWings.castShadow = true;
  jetG.add(jetWings);
  jetG.add(makeBox(0.14, 0.14, 0.03, jetBodyMat, -0.34, 0.12, -0.065));
  jetG.add(makeBox(0.14, 0.14, 0.03, jetBodyMat, -0.34, 0.12, 0.065));
  root.add(jetG);

  const camoCanopy = new THREE.Mesh(new THREE.PlaneGeometry(0.98, 0.96, 4, 4), camoNetMat);
  camoCanopy.rotation.x = -Math.PI / 2;
  camoCanopy.position.set(0.96, 0.48, -1.42);
  camoCanopy.castShadow = true;
  root.add(camoCanopy);
  for (const [px, pz] of [
    [0.5, -1.86],
    [1.42, -1.86],
    [0.5, -0.98],
    [1.42, -0.98],
  ]) {
    root.add(makeBox(0.028, 0.32, 0.028, woodMat, px, 0.32, pz));
  }

  // Brick & Glass ATC Control Tower (КДП)
  root.add(makeBox(0.48, 0.94, 0.48, brickMat, 2.18, 0.63, -1.66));
  root.add(makeBox(0.68, 0.05, 0.68, concreteMat, 2.18, 1.11, -1.66));
  root.add(makeBox(0.6, 0.24, 0.6, towerGlassMat, 2.18, 1.25, -1.66));
  root.add(makeBox(0.68, 0.06, 0.68, roofDarkMat, 2.18, 1.39, -1.66));
  root.add(makeBox(0.08, 0.14, 0.08, steelDarkMat, 2.18, 1.49, -1.66));
  const antMast = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.018, 0.48, 6), steelDarkMat);
  antMast.position.set(2.38, 1.65, -1.84);
  root.add(antMast);

  // Fuel Depot (Склад ГСМ) with 3 weathered horizontal cisterns + parked fuel tanker truck
  addCurbRect(root, 3.38, -1.52, 1.32, 0.96, 0.16, concreteMat, 0.075);
  root.add(makeBox(1.28, 0.025, 0.92, concreteMat, 3.38, 0.172, -1.52, false, true));
  for (const fz of [-1.78, -1.52, -1.26]) {
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.86, 16), tankMat);
    tank.rotation.z = Math.PI / 2;
    tank.position.set(3.38, 0.32, fz);
    tank.castShadow = true;
    root.add(tank);
  }
  addTruckVehicle(root, 2.66, -1.16, 0.1, 0.16, 'tanker', 0x5c6469, 0xbabbb4);

  // Windsock & concrete manhole hatches south/north of runway
  const wsPole = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.018, 0.52, 6), steelDarkMat);
  wsPole.position.set(-3.65, 0.42, 0.76);
  root.add(wsPole);
  const wsCone = new THREE.Mesh(
    new THREE.ConeGeometry(0.042, 0.18, 8),
    new THREE.MeshStandardMaterial({ color: 0xa65a34, roughness: 0.78 }),
  );
  wsCone.rotation.z = -Math.PI / 2;
  wsCone.position.set(-3.56, 0.64, 0.76);
  root.add(wsCone);
  addManholeHatch(root, 1.65, -0.7, 0.16, concreteMat, steelDarkMat);
  addManholeHatch(root, -1.85, 0.8, 0.16, concreteMat, steelDarkMat);

  // Soviet PO-2 diamond concrete perimeter fence leaving runway ends completely open
  const fenceH = 0.25;
  const fBaseY = 0.16;
  const backZ = -2.35;
  const frontZ = 1.22;
  const sideX = 4.56;
  // Back PO-2 wall
  root.add(makeBox(sideX * 2, fenceH, 0.042, po2Mat, 0, fBaseY + fenceH / 2, backZ));
  // Front PO-2 wall split around KPP gate at x = +1.85
  const leftFrontLen = sideX + 1.35; // -4.56 to +1.35
  root.add(makeBox(leftFrontLen, fenceH, 0.042, po2Mat, -sideX + leftFrontLen / 2, fBaseY + fenceH / 2, frontZ));
  const rightFrontLen = sideX - 2.35; // +2.35 to +4.56
  root.add(makeBox(rightFrontLen, fenceH, 0.042, po2Mat, sideX - rightFrontLen / 2, fBaseY + fenceH / 2, frontZ));
  // Side PO-2 segments keeping z ∈ [-0.66, +0.66] unobstructed for takeoff/landing
  const northSideLen = Math.abs(backZ - -0.66);
  const southSideLen = Math.abs(frontZ - 0.66);
  for (const sx of [-sideX, sideX]) {
    root.add(makeBox(0.042, fenceH, northSideLen, po2Mat, sx, fBaseY + fenceH / 2, (backZ - 0.66) / 2));
    root.add(makeBox(0.042, fenceH, southSideLen, po2Mat, sx, fBaseY + fenceH / 2, (frontZ + 0.66) / 2));
  }
  // KPP brick checkpoint kiosk, striped barrier arm & anti-ram blocks at front gate (x = +1.85)
  root.add(makeBox(0.42, 0.28, 0.3, brickMat, 1.18, fBaseY + 0.14, frontZ - 0.2));
  root.add(makeBox(0.46, 0.035, 0.34, steelDarkMat, 1.18, fBaseY + 0.295, frontZ - 0.2));
  root.add(makeBox(0.84, 0.028, 0.028, hazardMat, 1.85, fBaseY + 0.18, frontZ + 0.06));
  for (const bx of [1.46, 2.24]) {
    root.add(makeBox(0.16, 0.11, 0.1, concreteMat, bx, fBaseY + 0.055, frontZ + 0.12));
  }

  return root;
}

