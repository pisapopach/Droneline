import { AIR_DEFENSE_SYSTEMS, BUILDINGS, MUNITIONS } from '../data/munitions';
import { ALL_AIRCRAFT } from '../data/airfields';
import {
  getAircraftSpriteCanvas,
  getAirfieldMapSpriteCanvas,
  getBuildingSpriteDataUrl,
  getLauncherSpriteDataUrl,
  getMunitionSpriteCanvas,
  getMunitionSpriteDataUrl,
  getPvoSpriteDataUrl,
  getSamInterceptorSpriteCanvas,
  getShipSpriteDataUrl,
} from './realisticSprites';
import { getPbrTextureSet } from './threeTextures';
import { warmupExplosionVfx } from './explosionVfx';
import { warmupFireVfx } from './fireVfx';
import { prewarmTheaterOverviewTiles } from './smoothTileLayer';

const WORLD_IMAGERY_URL =
  'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
const NASA_BLACK_MARBLE_URL =
  'https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/VIIRS_Black_Marble/default/2016-01-01/GoogleMapsCompatible_Level8/{z}/{y}/{x}.png';

let bootPrewarmStarted = false;
let vfxWarmed = false;
let allMapSpritesWarmed = false;

function nextAnimationFrame(): Promise<void> {
  return new Promise((resolve) => {
    if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
      window.requestAnimationFrame(() => resolve());
    } else {
      setTimeout(resolve, 16);
    }
  });
}

function preloadImageUrl(src: string): Promise<void> {
  if (typeof Image === 'undefined' || !src) return Promise.resolve();
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve();
    img.onerror = () => resolve();
    img.src = src;
  });
}

export function triggerOverviewTilePrewarm(): void {
  prewarmTheaterOverviewTiles('arcgis-sat', WORLD_IMAGERY_URL);
  prewarmTheaterOverviewTiles('nasa-black-marble', NASA_BLACK_MARBLE_URL);
}

/**
 * Brief incremental asset warmup run on initial site boot before revealing the menu.
 * Warms satellite overview tiles, key art images, and volumetric VFX frames without freezing the UI.
 */
export async function prewarmBootAssets(
  menuImageUrls: string[],
  onProgress?: (pct: number) => void,
): Promise<void> {
  if (bootPrewarmStarted) {
    onProgress?.(100);
    return;
  }
  bootPrewarmStarted = true;

  onProgress?.(14);
  triggerOverviewTilePrewarm();
  await nextAnimationFrame();

  onProgress?.(36);
  await Promise.race([
    Promise.all(menuImageUrls.map(preloadImageUrl)),
    new Promise<void>((r) => setTimeout(r, 700)),
  ]);

  if (!vfxWarmed) {
    onProgress?.(58);
    await nextAnimationFrame();
    warmupExplosionVfx();
    await nextAnimationFrame();
    onProgress?.(76);
    warmupFireVfx();
    vfxWarmed = true;
  }

  // Pre-bake core missiles & drones used first so gameplay opens with zero hitches
  const priorityMunitions = MUNITIONS.slice(0, 6);
  for (let i = 0; i < priorityMunitions.length; i++) {
    getMunitionSpriteCanvas(priorityMunitions[i].id);
    onProgress?.(82 + Math.round(((i + 1) / priorityMunitions.length) * 16));
    await nextAnimationFrame();
  }

  onProgress?.(100);
}

/**
 * Incrementally bakes all top-down 3D map sprites, sidebar DataURL icons, PBR textures,
 * and VFX buffers in short frame-sliced chunks while the loading overlay animates smoothly.
 */
export async function prewarmMapAssets(onProgress?: (pct: number) => void): Promise<void> {
  triggerOverviewTilePrewarm();

  if (!vfxWarmed) {
    warmupExplosionVfx();
    await nextAnimationFrame();
    warmupFireVfx();
    vfxWarmed = true;
    await nextAnimationFrame();
  }

  if (allMapSpritesWarmed) {
    onProgress?.(100);
    return;
  }

  const tasks: Array<() => void> = [
    () => {
      getPbrTextureSet();
    },
    () => {
      getBuildingSpriteDataUrl('airfield');
      getAirfieldMapSpriteCanvas();
    },
    () => {
      getShipSpriteDataUrl();
    },
    ...MUNITIONS.map((m) => () => {
      getMunitionSpriteCanvas(m.id);
      getMunitionSpriteDataUrl(m.id);
      getLauncherSpriteDataUrl(m.id);
    }),
    ...AIR_DEFENSE_SYSTEMS.map((p) => () => {
      getSamInterceptorSpriteCanvas(p.id);
      getPvoSpriteDataUrl(p.id);
    }),
    ...ALL_AIRCRAFT.map((a) => () => {
      getAircraftSpriteCanvas(a.id);
    }),
    ...BUILDINGS.map((b) => () => {
      getBuildingSpriteDataUrl(b.id);
    }),
  ];

  // Time-budgeted execution (~10ms per frame) keeps the loading overlay 60fps with zero freeze
  let idx = 0;
  while (idx < tasks.length) {
    const sliceStart = typeof performance !== 'undefined' ? performance.now() : 0;
    do {
      tasks[idx++]();
    } while (
      idx < tasks.length &&
      typeof performance !== 'undefined' &&
      performance.now() - sliceStart < 10
    );
    onProgress?.(Math.min(98, Math.round((idx / tasks.length) * 100)));
    await nextAnimationFrame();
  }

  allMapSpritesWarmed = true;
  onProgress?.(100);
}
