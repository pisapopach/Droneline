import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { RussianAircraftId } from '../data/airfields';
import type { AirDefenseId, BuildingId, MunitionId } from '../data/munitions';
import { buildBuilding3DGroup } from './threeBuildingModels';
import {
  buildAircraft3DGroup,
  buildMunition3DGroup,
  setMunitionTextureAnisotropy,
} from './threeMunitionModels';
import { buildLauncher3DAssembly } from './threeLauncherModels';
import { buildPvo3DAssembly } from './threePvoModels';
import { setTextureMaxAnisotropy } from './threeTextures';

const Y_AXIS = new THREE.Vector3(0, 1, 0);

interface BakerContext {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  envTexture: THREE.Texture;
  isSoftwareGl: boolean;
}

let bakerCtx: BakerContext | null | undefined = undefined;

function detectSoftwareWebGL(): boolean {
  if (typeof document === 'undefined') return true;
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function getBakerContext(): BakerContext | null {
  if (bakerCtx !== undefined) return bakerCtx;
  if (typeof document === 'undefined') {
    bakerCtx = null;
    return null;
  }
  try {
    const isSoftwareGl = detectSoftwareWebGL();
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: true,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    renderer.setPixelRatio(1);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setClearColor(0x000000, 0);

    const aniso = isSoftwareGl ? 1 : renderer.capabilities.getMaxAnisotropy();
    setTextureMaxAnisotropy(aniso);
    setMunitionTextureAnisotropy(aniso);

    const scene = new THREE.Scene();
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTexture = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTexture;
    pmremGenerator.dispose();

    // 3-point balanced outdoor tactical lighting rig (warm sun from NW, cool hemisphere fill, subtle rim)
    const hemi = new THREE.HemisphereLight(0xbfe0ff, 0x3b352c, 0.95);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfff1dc, 2.35);
    sun.position.set(-7, 12, -5.5);
    sun.castShadow = !isSoftwareGl;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 30;
    const d = 4.2;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.02;
    scene.add(sun);

    const rim = new THREE.DirectionalLight(0x93c5fd, 0.72);
    rim.position.set(6, 5, 7);
    scene.add(rim);

    bakerCtx = { renderer, scene, envTexture, isSoftwareGl };
    return bakerCtx;
  } catch {
    bakerCtx = null;
    return null;
  }
}

function disposeGroup(group: THREE.Object3D) {
  group.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) {
      mesh.geometry.dispose();
    }
    if (mesh.material) {
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) {
        if (!m.userData?.sharedMaterial) {
          m.dispose();
        }
      }
    }
  });
}

function copyRendererToCanvas(renderer: THREE.WebGLRenderer, w: number, h: number): HTMLCanvasElement {
  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const ctx = out.getContext('2d')!;
  ctx.drawImage(renderer.domElement, 0, 0, w, h);
  return out;
}

// ============================================================================
// BUILDINGS & AIRFIELD 3D SPRITE BAKER
// ============================================================================

export function bakeBuilding3DCanvas(id: BuildingId | 'airfield'): HTMLCanvasElement | null {
  const ctx3d = getBakerContext();
  if (!ctx3d) return null;

  const W = 560;
  const H = 434;
  ctx3d.renderer.setSize(W, H, false);

  const camera = new THREE.PerspectiveCamera(31, W / H, 0.5, 40);
  camera.position.set(6.75, 5.85, 6.75);
  camera.lookAt(0, 0.62, 0);
  camera.updateProjectionMatrix();

  const model = buildBuilding3DGroup(id);
  // Slight organic angle alignment so isometric diagonals frame cleanly
  model.rotation.y = 0;
  ctx3d.scene.add(model);
  ctx3d.renderer.render(ctx3d.scene, camera);

  const result = copyRendererToCanvas(ctx3d.renderer, W, H);
  ctx3d.scene.remove(model);
  disposeGroup(model);
  return result;
}

// ============================================================================
// PVO 3D MENU SHOWCASE & DIRECTIONAL MAP SPRITE BAKER
// ============================================================================

export function bakePvoMenu3DCanvas(id: AirDefenseId): HTMLCanvasElement | null {
  const ctx3d = getBakerContext();
  if (!ctx3d) return null;

  const W = 400;
  const H = 260;
  ctx3d.renderer.setSize(W, H, false);

  const isLongArticulated = id === 'patriot' || id === 's400' || id === 's300' || id === 's300vm';
  const camera = new THREE.PerspectiveCamera(29, W / H, 0.5, 45);
  camera.position.set(
    isLongArticulated ? 5.35 : 4.65,
    isLongArticulated ? 3.7 : 3.25,
    isLongArticulated ? 5.8 : 5.05,
  );
  camera.lookAt(isLongArticulated ? -0.05 : 0.05, 0.6, 0);
  camera.updateProjectionMatrix();

  const { chassis, turret, turretAnchor } = buildPvo3DAssembly(id, 12, true);
  turret.position.copy(turretAnchor);
  chassis.add(turret);
  // Rotate slightly so both front cab/wheels & side profile read sharply
  chassis.rotation.y = -0.38;
  ctx3d.scene.add(chassis);
  ctx3d.renderer.render(ctx3d.scene, camera);

  const result = copyRendererToCanvas(ctx3d.renderer, W, H);
  ctx3d.scene.remove(chassis);
  disposeGroup(chassis);
  return result;
}

export function bakeMunitionMenu3DCanvas(id: MunitionId): HTMLCanvasElement | null {
  const ctx3d = getBakerContext();
  if (!ctx3d) return null;

  const W = 380;
  const H = 220;
  ctx3d.renderer.setSize(W, H, false);

  const camera = new THREE.PerspectiveCamera(28, W / H, 0.5, 40);
  const model = buildMunition3DGroup(id);

  if (id === 'iskander' || id === 'kinzhal' || id === 'kab') {
    // Clean horizontal-ish side/slight-3/4 profile matching the 9M723 Iskander-M reference screenshot
    camera.position.set(0.25, 0.55, 5.2);
    camera.lookAt(0.05, 0, 0);
    model.rotation.set(0.08, 0.16, 0.04);
  } else if (id === 'sapsan' || id === 'neptune' || id === 'aim9' || id === 'meteor' || id === 'r77') {
    // Sleek dynamic 3/4 showcase highlighting seeker dome, bands, canards, intakes & cruciform fins
    camera.position.set(1.65, 0.88, 4.7);
    camera.lookAt(0.04, 0, 0);
    model.rotation.set(0.12, -0.34, 0.12);
  } else if (id === 'aasm-hammer') {
    // Crisp angled studio shot showing olive guidance strakes, black collar, brass lugs & trailing paddles
    camera.position.set(1.55, 0.92, 4.35);
    camera.lookAt(0, 0.02, 0);
    model.rotation.set(0.1, -0.36, 0.08);
  } else if (id === 'storm-shadow') {
    // Elevated 3/4 studio view showcasing faceted hull, gold tip, yellow band, top swept wings & twin fins
    camera.position.set(2.15, 1.55, 4.15);
    camera.lookAt(0.04, 0.02, 0);
    model.rotation.set(0.08, -0.38, 0.05);
  } else if (id === 'bober' || id === 'lyutyi' || id === 'recon-drone' || id === 'orlan-recon') {
    // Elevated 3/4 showcase revealing twin booms/winglets/gear or canards & exposed boxer engine
    camera.position.set(2.55, 1.85, 4.35);
    camera.lookAt(0, -0.04, 0);
    model.rotation.set(0.06, -0.46, 0.04);
  } else if (id === 'peklo' || id === 'flamingo' || id === 'palyanytsya') {
    // Crisp 3/4 studio angle showing straight wings & dorsal jet nacelles
    camera.position.set(2.35, 1.65, 4.25);
    camera.lookAt(0, 0.04, 0);
    model.rotation.set(0.08, -0.42, 0.04);
  } else if (id === 'shahed-136' || id === 'shahed-238') {
    // Crisp top-3/4 angle showcasing delta wing & tail fins matching Shahed photos
    camera.position.set(2.3, 2.55, 3.85);
    camera.lookAt(0, 0, 0);
    model.rotation.y = -0.35;
  } else if (id === 'geran-5') {
    // Showcase 3/4 view matching NV infographic (cylindrical fuselage, long straight wings, twin H-tail, dorsal pod & belly jet)
    camera.position.set(2.45, 2.05, 4.15);
    camera.lookAt(0, 0.03, 0);
    model.rotation.set(0.08, -0.42, 0.04);
  } else if (id === 'heli-ammo') {
    // 3/4 showcase angle showing olive ammo box and linked brass cartridge belt
    camera.position.set(2.05, 1.45, 3.65);
    camera.lookAt(0.12, 0.05, 0);
    model.rotation.set(0.06, -0.45, 0.04);
  } else if (id === 'airstrike' || id === 'su57-kab') {
    camera.position.set(3.2, 2.35, 3.8);
    camera.lookAt(0, 0.06, 0);
    model.rotation.y = -0.45;
  } else {
    // Sleek 3/4 showcase angle for cruise missiles (Kh-69, Kh-101, Kalibr, Banderol, etc.)
    camera.position.set(2.2, 1.45, 4.15);
    camera.lookAt(0.05, 0, 0);
    model.rotation.set(0.06, -0.35, 0.05);
  }
  camera.updateProjectionMatrix();

  ctx3d.scene.add(model);
  ctx3d.renderer.render(ctx3d.scene, camera);

  const result = copyRendererToCanvas(ctx3d.renderer, W, H);
  ctx3d.scene.remove(model);
  disposeGroup(model);
  return result;
}

export function bakeMunitionTopDown3DCanvas(id: MunitionId): HTMLCanvasElement | null {
  const ctx3d = getBakerContext();
  if (!ctx3d) return null;

  const W = 220;
  const H = 150;
  ctx3d.renderer.setSize(W, H, false);

  const aspect = W / H;
  const isWideWing =
    id === 'lyutyi' ||
    id === 'recon-drone' ||
    id === 'orlan-recon' ||
    id === 'bober' ||
    id === 'peklo' ||
    id === 'flamingo' ||
    id === 'palyanytsya' ||
    id === 'geran-5' ||
    id === 'kh101' ||
    id === 'storm-shadow';
  const halfH = id === 'airstrike' || id === 'su57-kab' ? 2.65 : isWideWing ? 2.15 : 1.88;
  const camera = new THREE.OrthographicCamera(
    -halfH * aspect,
    halfH * aspect,
    halfH,
    -halfH,
    0.5,
    30,
  );
  camera.up.set(0, 0, -1);
  camera.position.set(0, 8.5, 0.32);
  camera.lookAt(0, 0, 0);
  camera.updateProjectionMatrix();

  const model = buildMunition3DGroup(id);
  // Subtle X-axis roll on cylindrical missiles so top-down reveals flank stencil markings cleanly
  if (
    id === 'iskander' ||
    id === 'sapsan' ||
    id === 'neptune' ||
    id === 'kinzhal' ||
    id === 'kalibr' ||
    id === 'kh22' ||
    id === 'aim9' ||
    id === 'meteor' ||
    id === 'r77' ||
    id === 'aasm-hammer'
  ) {
    model.rotation.x = -0.32;
  }
  ctx3d.scene.add(model);
  ctx3d.renderer.render(ctx3d.scene, camera);

  const result = copyRendererToCanvas(ctx3d.renderer, W, H);
  ctx3d.scene.remove(model);
  disposeGroup(model);
  return result;
}

export function bakeAircraftMenu3DCanvas(id: RussianAircraftId): HTMLCanvasElement | null {
  const ctx3d = getBakerContext();
  if (!ctx3d) return null;

  const W = 380;
  const H = 240;
  ctx3d.renderer.setSize(W, H, false);

  const camera = new THREE.PerspectiveCamera(28, W / H, 0.5, 40);
  const model = buildAircraft3DGroup(id, false);
  const isLarge = id === 'tu95' || id === 'tu160' || id === 'tu22m3';
  const isHeli = id === 'ka52-hunter' || id === 'mi8-hunter' || id === 'mi28nm';
  const isMi8 = id === 'mi8-hunter';
  camera.position.set(
    isLarge ? 4.2 : isMi8 ? 3.45 : 3.2,
    isLarge ? 2.85 : isMi8 ? 1.8 : isHeli ? 1.85 : 2.15,
    isLarge ? 4.8 : isMi8 ? 4.1 : 3.8,
  );
  camera.lookAt(0, isHeli ? 0.22 : 0.06, 0);
  camera.updateProjectionMatrix();

  model.rotation.y = -0.42;
  ctx3d.scene.add(model);
  ctx3d.renderer.render(ctx3d.scene, camera);

  const result = copyRendererToCanvas(ctx3d.renderer, W, H);
  ctx3d.scene.remove(model);
  disposeGroup(model);
  return result;
}

export function bakeAircraftTopDown3DCanvas(id: RussianAircraftId): HTMLCanvasElement | null {
  const ctx3d = getBakerContext();
  if (!ctx3d) return null;

  const W = 240;
  const H = 180;
  ctx3d.renderer.setSize(W, H, false);

  const aspect = W / H;
  const isHeli = id === 'ka52-hunter' || id === 'mi8-hunter' || id === 'mi28nm';
  const isWide = id === 'orion' || id === 'tu95' || id === 'tu160';
  const halfH = isWide ? 2.55 : isHeli ? 2.35 : 2.15;
  const camera = new THREE.OrthographicCamera(
    -halfH * aspect,
    halfH * aspect,
    halfH,
    -halfH,
    0.5,
    30,
  );
  camera.up.set(0, 0, -1);
  camera.position.set(0, 9.0, 0.45);
  camera.lookAt(0, 0, 0);
  camera.updateProjectionMatrix();

  const model = buildAircraft3DGroup(id, true);
  ctx3d.scene.add(model);
  ctx3d.renderer.render(ctx3d.scene, camera);

  const result = copyRendererToCanvas(ctx3d.renderer, W, H);
  ctx3d.scene.remove(model);
  disposeGroup(model);
  return result;
}

const DIRECTION_BINS = 16; // Every 22.5 deg -> max 11.25 deg residual rotation
const PVO_MAP_SIZE = 224;
const RU_PVO_ORTHO_HALF = 3.25;
const RU_PVO_CAM_POS = new THREE.Vector3(0, 9.6, 0.72);
const RU_PVO_CAM_LOOK = new THREE.Vector3(0, 0, 0);

let sharedRuTopDownCam: THREE.OrthographicCamera | null = null;
function getTopDownPvoOrthoCam(): THREE.OrthographicCamera {
  if (sharedRuTopDownCam) return sharedRuTopDownCam;
  sharedRuTopDownCam = new THREE.OrthographicCamera(
    -RU_PVO_ORTHO_HALF,
    RU_PVO_ORTHO_HALF,
    RU_PVO_ORTHO_HALF,
    -RU_PVO_ORTHO_HALF,
    0.5,
    30,
  );
  sharedRuTopDownCam.position.copy(RU_PVO_CAM_POS);
  sharedRuTopDownCam.lookAt(RU_PVO_CAM_LOOK);
  sharedRuTopDownCam.updateProjectionMatrix();
  sharedRuTopDownCam.updateMatrixWorld();
  return sharedRuTopDownCam;
}

const pvoChassisCache = new Map<string, HTMLCanvasElement>();
const pvoTurretCache = new Map<string, HTMLCanvasElement>();
const pvoFullCache = new Map<string, HTMLCanvasElement>();
const pvoAssemblyPool = new Map<string, ReturnType<typeof buildPvo3DAssembly>>();

function normalizePvoAmmoKey(id: AirDefenseId, ammo: number): number {
  const rounded = Math.max(0, Math.round(ammo));
  if (
    id === 'patriot' ||
    id === 's300' ||
    id === 's400' ||
    id === 's300vm' ||
    id === 'buk-m1' ||
    id === 'strela-10'
  ) {
    return Math.min(4, rounded);
  }
  if (id === 'buk-m3' || id === 'nasams' || id === 'osa') return Math.min(6, rounded);
  if (id === 'iris-t' || id === 'tunguska') return Math.min(8, rounded);
  if (id === 'pantsir-s1') return Math.min(12, rounded);
  return 0;
}

function getPooledPvoAssembly(id: AirDefenseId, ammoKey: number) {
  const key = `${id}_${ammoKey}`;
  let asm = pvoAssemblyPool.get(key);
  if (!asm) {
    asm = buildPvo3DAssembly(id, ammoKey, false);
    pvoAssemblyPool.set(key, asm);
  }
  return asm;
}

export function quantizeAngleBin(angleRad: number): { bin: number; binRad: number; residualRad: number } {
  const twoPi = Math.PI * 2;
  const norm = ((angleRad % twoPi) + twoPi) % twoPi;
  const step = twoPi / DIRECTION_BINS;
  const bin = Math.round(norm / step) % DIRECTION_BINS;
  const binRad = bin * step;
  let residualRad = norm - binRad;
  if (residualRad > Math.PI) residualRad -= twoPi;
  if (residualRad < -Math.PI) residualRad += twoPi;
  return { bin, binRad, residualRad };
}

export interface PvoMap3DLayers {
  fullSprite?: HTMLCanvasElement;
  chassisSprite?: HTMLCanvasElement;
  turretSprite?: HTMLCanvasElement;
  turretOffsetX: number;
  turretOffsetY: number;
  binRad: number;
  turretBinRad: number;
  turretRotates: boolean;
}

const _tmpVec = new THREE.Vector3();
const _zeroVec = new THREE.Vector3(0, 0, 0);

/**
 * Lazily renders and caches 3D tactical views of a PVO unit at 22.5-degree azimuth steps
 * with consistent NW sunlight and exact projected turret pivot coordinates.
 */
export function getPvo3DMapLayers(
  id: AirDefenseId,
  chassisAngleRad: number,
  turretAngleRad: number,
  ammo: number,
  drawWidthPx: number,
): PvoMap3DLayers | null {
  const ctx3d = getBakerContext();
  if (!ctx3d) return null;

  const ammoKey = normalizePvoAmmoKey(id, ammo);
  const asm = getPooledPvoAssembly(id, ammoKey);
  const cBin = quantizeAngleBin(chassisAngleRad);
  const cam = getTopDownPvoOrthoCam();

  // For single-body units (IRIS-T, S-300, S-400, S-300VM), bake combined chassis+launcher in 1 sprite keyed by ammo
  if (!asm.turretRotates) {
    const key = `${id}_${cBin.bin}_${ammoKey}`;
    let full = pvoFullCache.get(key);
    if (!full) {
      ctx3d.renderer.setSize(PVO_MAP_SIZE, PVO_MAP_SIZE, false);
      asm.turret.position.copy(asm.turretAnchor);
      asm.turret.rotation.y = 0;
      asm.chassis.add(asm.turret);
      asm.chassis.rotation.y = -cBin.binRad;
      ctx3d.scene.add(asm.chassis);
      ctx3d.renderer.render(ctx3d.scene, cam);
      full = copyRendererToCanvas(ctx3d.renderer, PVO_MAP_SIZE, PVO_MAP_SIZE);
      ctx3d.scene.remove(asm.chassis);
      asm.chassis.remove(asm.turret);
      pvoFullCache.set(key, full);
    }
    return {
      fullSprite: full,
      turretOffsetX: 0,
      turretOffsetY: 0,
      binRad: cBin.binRad,
      turretBinRad: cBin.binRad,
      turretRotates: false,
    };
  }

  // Separate 3D Chassis + 3D Rotating Turret/Radar
  const chassisKey = `${id}_ch_${cBin.bin}`;
  let chSprite = pvoChassisCache.get(chassisKey);
  if (!chSprite) {
    ctx3d.renderer.setSize(PVO_MAP_SIZE, PVO_MAP_SIZE, false);
    asm.chassis.remove(asm.turret);
    asm.chassis.rotation.y = -cBin.binRad;
    ctx3d.scene.add(asm.chassis);
    ctx3d.renderer.render(ctx3d.scene, cam);
    chSprite = copyRendererToCanvas(ctx3d.renderer, PVO_MAP_SIZE, PVO_MAP_SIZE);
    ctx3d.scene.remove(asm.chassis);
    pvoChassisCache.set(chassisKey, chSprite);
  }

  const tBin = quantizeAngleBin(turretAngleRad);
  const turretAmmoKey =
    id === 'patriot' ||
    id === 'buk-m3' ||
    id === 'pantsir-s1' ||
    id === 'buk-m1' ||
    id === 'nasams' ||
    id === 'osa' ||
    id === 'tunguska' ||
    id === 'strela-10'
      ? ammoKey
      : 0;
  const turretKey = `${id}_tu_${tBin.bin}_${turretAmmoKey}`;
  let tuSprite = pvoTurretCache.get(turretKey);
  if (!tuSprite) {
    ctx3d.renderer.setSize(PVO_MAP_SIZE, PVO_MAP_SIZE, false);
    asm.chassis.remove(asm.turret);
    asm.turret.position.set(0, 0, 0);
    asm.turret.rotation.y = -tBin.binRad;
    ctx3d.scene.add(asm.turret);
    ctx3d.renderer.render(ctx3d.scene, cam);
    tuSprite = copyRendererToCanvas(ctx3d.renderer, PVO_MAP_SIZE, PVO_MAP_SIZE);
    ctx3d.scene.remove(asm.turret);
    pvoTurretCache.set(turretKey, tuSprite);
  }

  // Compute exact screen-space offset of turretAnchor relative to vehicle origin (0,0,0)
  _tmpVec.copy(asm.turretAnchor).applyAxisAngle(Y_AXIS, -chassisAngleRad);
  _tmpVec.project(cam);
  const pxScale = drawWidthPx / 2;
  const turretOffsetX = _tmpVec.x * pxScale;
  const turretOffsetY = -_tmpVec.y * pxScale;

  // Subtract origin projection Y so offset is purely relative to center of chassis sprite
  _tmpVec.copy(_zeroVec).project(cam);
  const originProjY = -_tmpVec.y * pxScale;

  return {
    chassisSprite: chSprite,
    turretSprite: tuSprite,
    turretOffsetX,
    turretOffsetY: turretOffsetY - originProjY,
    binRad: cBin.binRad,
    turretBinRad: tBin.binRad,
    turretRotates: true,
  };
}

// ============================================================================
// GROUND STRIKE LAUNCHER 3D DIRECTIONAL MAP SPRITE BAKER
// ============================================================================

const LAUNCHER_ORTHO_HALF = 3.55;
let sharedLauncherCam: THREE.OrthographicCamera | null = null;
function getTopDownLauncherOrthoCam(): THREE.OrthographicCamera {
  if (sharedLauncherCam) return sharedLauncherCam;
  sharedLauncherCam = new THREE.OrthographicCamera(
    -LAUNCHER_ORTHO_HALF,
    LAUNCHER_ORTHO_HALF,
    LAUNCHER_ORTHO_HALF,
    -LAUNCHER_ORTHO_HALF,
    0.5,
    30,
  );
  sharedLauncherCam.position.copy(RU_PVO_CAM_POS);
  sharedLauncherCam.lookAt(RU_PVO_CAM_LOOK);
  sharedLauncherCam.updateProjectionMatrix();
  sharedLauncherCam.updateMatrixWorld();
  return sharedLauncherCam;
}

const launcherSpriteCache = new Map<string, HTMLCanvasElement>();
const launcherAssemblyPool = new Map<string, THREE.Group>();

function normalizeLauncherAmmoKey(id: MunitionId, ammo: number): number {
  const rounded = Math.max(0, Math.round(ammo));
  if (id === 'iskander' || id === 'sapsan' || id === 'flamingo') return Math.min(2, rounded);
  if (id === 'neptune' || id === 'shahed-238' || id === 'geran-5' || id === 'palyanytsya') return Math.min(4, rounded);
  if (id === 'shahed-136' || id === 'peklo') return Math.min(5, rounded);
  if (id === 'lyutyi' || id === 'bober' || id === 'recon-drone' || id === 'orlan-recon') return Math.min(3, rounded);
  return Math.min(4, rounded);
}

export function getLauncher3DMapSprite(
  id: MunitionId,
  angleRad: number,
  ammo: number,
): { sprite: HTMLCanvasElement; binRad: number } | null {
  const ctx3d = getBakerContext();
  if (!ctx3d) return null;

  const ammoKey = normalizeLauncherAmmoKey(id, ammo);
  const { bin, binRad } = quantizeAngleBin(angleRad);
  const cacheKey = `${id}_${bin}_${ammoKey}`;
  let sprite = launcherSpriteCache.get(cacheKey);
  if (!sprite) {
    const poolKey = `${id}_${ammoKey}`;
    let group = launcherAssemblyPool.get(poolKey);
    if (!group) {
      group = buildLauncher3DAssembly(id, ammoKey);
      launcherAssemblyPool.set(poolKey, group);
    }
    const cam = getTopDownLauncherOrthoCam();
    ctx3d.renderer.setSize(PVO_MAP_SIZE, PVO_MAP_SIZE, false);
    group.rotation.y = -binRad;
    ctx3d.scene.add(group);
    ctx3d.renderer.render(ctx3d.scene, cam);
    sprite = copyRendererToCanvas(ctx3d.renderer, PVO_MAP_SIZE, PVO_MAP_SIZE);
    ctx3d.scene.remove(group);
    launcherSpriteCache.set(cacheKey, sprite);
  }
  return { sprite, binRad };
}
