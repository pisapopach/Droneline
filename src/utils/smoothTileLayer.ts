import L from 'leaflet';
import type { Position } from 'geojson';

export type TileClipPolygonsResult = Position[][][] | 'all' | 'none';

export interface SmoothTileOptions extends L.GridLayerOptions {
  styleKey: string;
  url: string;
  subdomains?: string[];
  maxNativeZoom: number;
  transparent?: boolean;
  crossOrigin?: boolean;
  shouldLoad?: () => boolean;
  clipPolygonsProvider?: (z: number, x: number, y: number) => TileClipPolygonsResult;
  tileTransform?: (
    img: HTMLImageElement,
    z: number,
    x: number,
    y: number,
  ) => HTMLCanvasElement | null;
}

type CachedTile = HTMLImageElement | HTMLCanvasElement;

const MAX_CACHE_ENTRIES = 1800;
const imageCache = new Map<string, CachedTile>();
const inFlightLoads = new Map<string, Promise<CachedTile | null>>();

function isTileReady(entry: CachedTile | undefined): entry is CachedTile {
  if (!entry) return false;
  if (entry instanceof HTMLImageElement) {
    return entry.complete && entry.naturalWidth > 0;
  }
  return entry.width > 0 && entry.height > 0;
}

function getTileDims(entry: CachedTile): { w: number; h: number } {
  if (entry instanceof HTMLImageElement) {
    return { w: entry.naturalWidth, h: entry.naturalHeight };
  }
  return { w: entry.width, h: entry.height };
}

// Reusable synchronous buffers for zero-GC tile street-light transformation (256x256)
const TILE_PX = 256;
const TILE_CELLS = TILE_PX * TILE_PX;
let scratchCanvas: HTMLCanvasElement | null = null;
let scratchCtx: CanvasRenderingContext2D | null = null;
const bufLuma = new Uint8Array(TILE_CELLS);
const bufStreet = new Uint8Array(TILE_CELLS);
const bufHSum = new Uint16Array(TILE_CELLS);
const bufDensity = new Uint16Array(TILE_CELLS);
const bufR = new Uint8Array(TILE_CELLS);
const bufG = new Uint8Array(TILE_CELLS);
const bufB = new Uint8Array(TILE_CELLS);
const bufA = new Float32Array(TILE_CELLS);

/**
 * Converts ArcGIS World_Dark_Gray_Reference tiles (dark gray text glyphs on transparent background)
 * into clean, high-contrast bright off-white labels readable over satellite imagery without watermarks.
 */
export function transformDarkGrayLabelsToLight(
  img: HTMLImageElement,
): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  if (!scratchCanvas) {
    scratchCanvas = document.createElement('canvas');
    scratchCanvas.width = TILE_PX;
    scratchCanvas.height = TILE_PX;
    scratchCtx = scratchCanvas.getContext('2d', { willReadFrequently: true });
  }
  if (!scratchCtx) return null;

  try {
    scratchCtx.clearRect(0, 0, TILE_PX, TILE_PX);
    scratchCtx.drawImage(img, 0, 0, TILE_PX, TILE_PX);
    const src = scratchCtx.getImageData(0, 0, TILE_PX, TILE_PX).data;

    const outCanvas = document.createElement('canvas');
    outCanvas.width = TILE_PX;
    outCanvas.height = TILE_PX;
    const outCtx = outCanvas.getContext('2d');
    if (!outCtx) return null;
    const outImg = outCtx.createImageData(TILE_PX, TILE_PX);
    const out = outImg.data;

    for (let p = 0; p < TILE_CELLS; p++) {
      const q = p << 2;
      const a = src[q + 3];
      if (a <= 10) continue;
      // Dark gray glyphs become crisp bright off-white; soft halo pixels stay slightly darker for contrast
      const lum = (src[q] * 77 + src[q + 1] * 150 + src[q + 2] * 29) >> 8;
      if (lum > 185) {
        out[q] = 10;
        out[q + 1] = 15;
        out[q + 2] = 24;
        out[q + 3] = Math.min(255, Math.round(a * 0.72));
      } else {
        out[q] = 241;
        out[q + 1] = 245;
        out[q + 2] = 249;
        out[q + 3] = Math.min(255, Math.round(a * 1.12));
      }
    }
    outCtx.putImageData(outImg, 0, 0);
    return outCanvas;
  } catch {
    return null;
  }
}

/**
 * Converts a high-resolution ArcGIS World_Dark_Gray_Base tile into a crisp,
 * zero-blur nighttime city street-lights & illuminated urban-quarter overlay.
 * Executed once per newly loaded tile (< 1ms), then cached forever.
 */
export function transformDarkGrayToNightCityLights(
  img: HTMLImageElement,
  z: number,
  tx: number,
  ty: number,
): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  if (!scratchCanvas) {
    scratchCanvas = document.createElement('canvas');
    scratchCanvas.width = TILE_PX;
    scratchCanvas.height = TILE_PX;
    scratchCtx = scratchCanvas.getContext('2d', { willReadFrequently: true });
  }
  if (!scratchCtx) return null;

  try {
    scratchCtx.clearRect(0, 0, TILE_PX, TILE_PX);
    scratchCtx.drawImage(img, 0, 0, TILE_PX, TILE_PX);
    const srcData = scratchCtx.getImageData(0, 0, TILE_PX, TILE_PX).data;

    const outCanvas = document.createElement('canvas');
    outCanvas.width = TILE_PX;
    outCanvas.height = TILE_PX;
    const outCtx = outCanvas.getContext('2d');
    if (!outCtx) return null;
    const outImg = outCtx.createImageData(TILE_PX, TILE_PX);
    const out = outImg.data;

    const tileSeed = ((tx * 83492791) ^ (ty * 2971215073) ^ (z * 49979687)) >>> 0;

    if (z <= 11) {
      // Regional/city-scale view (z=6..11): extract crisp highway webs & dense urban streetlamp pinpoints with zero hazy mud
      for (let p = 0; p < TILE_CELLS; p++) {
        const q = p << 2;
        const v = (srcData[q] * 77 + srcData[q + 1] * 150 + srcData[q + 2] * 29) >> 8;
        if (v < 76) continue;

        const x = p & 255;
        const y = p >> 8;
        const h = ((x * 73856093) ^ (y * 19349663) ^ tileSeed) >>> 0;

        if (v >= 89) {
          // Primary motorways & major arterial corridors: bright warm-white ribbons
          out[q] = 255;
          out[q + 1] = 250;
          out[q + 2] = 224;
          out[q + 3] = 250;
        } else if (v >= 82) {
          // Secondary highways & urban ring roads
          if ((h % 7) < 5) {
            out[q] = 255;
            out[q + 1] = 236;
            out[q + 2] = 176;
            out[q + 3] = 228;
          } else {
            out[q] = 250;
            out[q + 1] = 198;
            out[q + 2] = 96;
            out[q + 3] = 152;
          }
        } else {
          // Dense urban pinpoint streetlamps inside city borders (keeps rural terrain obsidian black)
          const mod = z <= 8 ? 5 : z <= 10 ? 6 : 8;
          if ((h % mod) === 0) {
            if (((h >>> 8) & 7) === 0) {
              out[q] = 248;
              out[q + 1] = 252;
              out[q + 2] = 255;
            } else {
              out[q] = 255;
              out[q + 1] = 228;
              out[q + 2] = 150;
            }
            out[q + 3] = 178 + ((h >>> 12) & 75);
          }
        }
      }
      outCtx.putImageData(outImg, 0, 0);
      return outCanvas;
    }

    // Close-up city street & block view (z >= 12)
    bufStreet.fill(0);
    bufA.fill(0);
    for (let p = 0; p < TILE_CELLS; p++) {
      const q = p << 2;
      const v = (srcData[q] * 77 + srcData[q + 1] * 150 + srcData[q + 2] * 29) >> 8;
      bufLuma[p] = v;
      if (v >= 84) bufStreet[p] = 1;
    }

    // Fast separable 19x19 (radius 9) street-density filter: identifies dense urban blocks vs open countryside
    const R = 9;
    for (let y = 0; y < TILE_PX; y++) {
      const row = y * TILE_PX;
      let s = 0;
      for (let x = 0; x <= R; x++) s += bufStreet[row + x];
      for (let x = 0; x < TILE_PX; x++) {
        bufHSum[row + x] = s;
        const addX = x + R + 1;
        const remX = x - R;
        if (addX < TILE_PX) s += bufStreet[row + addX];
        if (remX >= 0) s -= bufStreet[row + remX];
      }
    }
    for (let x = 0; x < TILE_PX; x++) {
      let s = 0;
      for (let y = 0; y <= R; y++) s += bufHSum[y * TILE_PX + x];
      for (let y = 0; y < TILE_PX; y++) {
        bufDensity[y * TILE_PX + x] = s;
        const addY = y + R + 1;
        const remY = y - R;
        if (addY < TILE_PX) s += bufHSum[addY * TILE_PX + x];
        if (remY >= 0) s -= bufHSum[remY * TILE_PX + x];
      }
    }

    const urbanChance = z <= 12 ? 12 : 15;
    for (let p = 0; p < TILE_CELLS; p++) {
      const v = bufLuma[p];
      if (v < 74) continue;

      const x = p & 255;
      const y = p >> 8;
      const h = ((x * 73856093) ^ (y * 19349663) ^ tileSeed) >>> 0;

      if (v >= 95) {
        // Main city avenues, boulevards & major intersections
        const t = Math.min(1, (v - 95) / 28);
        bufA[p] = 0.84 + t * 0.16;
        if ((h & 7) === 0) {
          bufR[p] = 255;
          bufG[p] = 254;
          bufB[p] = 246;
        } else {
          bufR[p] = 255;
          bufG[p] = 242;
          bufB[p] = 198;
        }
      } else if (v >= 84) {
        // Secondary & residential streets: crisp bead chains of streetlights + warm sodium strip
        const t = (v - 84) / 11;
        if ((h % 5) < 2) {
          bufA[p] = 0.68 + t * 0.30;
          bufR[p] = 255;
          bufG[p] = 238;
          bufB[p] = 182;
        } else if ((h % 11) === 0) {
          bufA[p] = 0.56 + t * 0.34;
          bufR[p] = 248;
          bufG[p] = 252;
          bufB[p] = 255;
        } else {
          bufA[p] = 0.24 + t * 0.24;
          bufR[p] = 245;
          bufG[p] = 186;
          bufB[p] = 82;
        }
      } else if (v >= 78 && z >= 13) {
        // Real urban building footprints at z >= 13
        if ((h % 9) === 0) {
          bufA[p] = 0.64;
          bufR[p] = 255;
          bufG[p] = 232;
          bufB[p] = 154;
        } else if ((h % 23) === 1) {
          bufA[p] = 0.48;
          bufR[p] = 246;
          bufG[p] = 250;
          bufB[p] = 255;
        }
      } else if (bufDensity[p] >= 16) {
        // Dense residential quarters between streets (parks v <= 73 & rural fields stay dark)
        if ((h % urbanChance) === 0) {
          const urbanStrength = Math.min(1, (bufDensity[p] - 16) / 46);
          bufA[p] = (0.34 + urbanStrength * 0.42) * ((((h >>> 8) & 15) / 15) * 0.55 + 0.45);
          if (((h >>> 12) & 7) === 0) {
            bufR[p] = 246;
            bufG[p] = 250;
            bufB[p] = 255;
          } else {
            bufR[p] = 255;
            bufG[p] = 224;
            bufB[p] = 142;
          }
        }
      }
    }

    // Crisp 1px cardinal cross halo ONLY around main bright avenues (v >= 100)
    for (let y = 1; y < TILE_PX - 1; y++) {
      const row = y * TILE_PX;
      for (let x = 1; x < TILE_PX - 1; x++) {
        const p = row + x;
        const lv = bufLuma[p];
        if (lv >= 100) {
          const boost = Math.min(0.26, ((lv - 99) / 25) * 0.24);
          const n0 = p - 1;
          const n1 = p + 1;
          const n2 = p - TILE_PX;
          const n3 = p + TILE_PX;
          if (bufA[n0] < boost) {
            bufA[n0] = boost;
            bufR[n0] = 255;
            bufG[n0] = 226;
            bufB[n0] = 150;
          }
          if (bufA[n1] < boost) {
            bufA[n1] = boost;
            bufR[n1] = 255;
            bufG[n1] = 226;
            bufB[n1] = 150;
          }
          if (bufA[n2] < boost) {
            bufA[n2] = boost;
            bufR[n2] = 255;
            bufG[n2] = 226;
            bufB[n2] = 150;
          }
          if (bufA[n3] < boost) {
            bufA[n3] = boost;
            bufR[n3] = 255;
            bufG[n3] = 226;
            bufB[n3] = 150;
          }
        }
      }
    }

    for (let p = 0; p < TILE_CELLS; p++) {
      const a = bufA[p];
      if (a <= 0.005) continue;
      const q = p << 2;
      out[q] = bufR[p];
      out[q + 1] = bufG[p];
      out[q + 2] = bufB[p];
      out[q + 3] = Math.min(255, Math.round(a * 255));
    }

    outCtx.putImageData(outImg, 0, 0);
    return outCanvas;
  } catch {
    return null;
  }
}

function makeCacheKey(styleKey: string, z: number, x: number, y: number): string {
  return `${styleKey}:${z}:${x}:${y}`;
}

function setCachedTile(key: string, z: number, tile: CachedTile) {
  if (imageCache.has(key)) {
    imageCache.delete(key);
  }
  imageCache.set(key, tile);

  if (imageCache.size > MAX_CACHE_ENTRIES) {
    // Evict oldest high-zoom tiles first; always preserve low-zoom overview tiles (z <= 6)
    for (const oldKey of imageCache.keys()) {
      const parts = oldKey.split(':');
      const oldZ = Number(parts[1]);
      if (oldZ > 6) {
        imageCache.delete(oldKey);
        if (imageCache.size <= MAX_CACHE_ENTRIES - 150) break;
      }
    }
    while (imageCache.size > MAX_CACHE_ENTRIES) {
      const first = imageCache.keys().next().value;
      if (!first) break;
      imageCache.delete(first);
    }
  }
}

function resolveTileUrl(
  template: string,
  subdomains: string[] | undefined,
  z: number,
  x: number,
  y: number,
): string {
  const s =
    subdomains && subdomains.length > 0
      ? subdomains[Math.abs(x + y) % subdomains.length]
      : 'a';
  return template
    .replace('{s}', s)
    .replace('{z}', String(z))
    .replace('{x}', String(x))
    .replace('{y}', String(y));
}

// Frame-budgeted queue for pixel-heavy tileTransform jobs so panning stays locked at 60fps
const pendingTransformJobs: Array<() => void> = [];
let transformRafScheduled = false;

function pumpTransformJobs() {
  transformRafScheduled = false;
  const startMs = typeof performance !== 'undefined' ? performance.now() : 0;
  let processed = 0;
  while (pendingTransformJobs.length > 0 && processed < 2) {
    const next = pendingTransformJobs.shift();
    next?.();
    processed++;
    if (typeof performance !== 'undefined' && performance.now() - startMs >= 3.2) {
      break;
    }
  }
  if (pendingTransformJobs.length > 0 && typeof requestAnimationFrame !== 'undefined') {
    transformRafScheduled = true;
    requestAnimationFrame(pumpTransformJobs);
  }
}

function scheduleTransformJob(job: () => void) {
  pendingTransformJobs.push(job);
  if (typeof requestAnimationFrame === 'undefined') {
    const next = pendingTransformJobs.shift();
    next?.();
    return;
  }
  if (transformRafScheduled) return;
  transformRafScheduled = true;
  requestAnimationFrame(pumpTransformJobs);
}

function loadTileImage(
  styleKey: string,
  template: string,
  subdomains: string[] | undefined,
  z: number,
  x: number,
  y: number,
  crossOrigin?: boolean,
  tileTransform?: SmoothTileOptions['tileTransform'],
): Promise<CachedTile | null> {
  const key = makeCacheKey(styleKey, z, x, y);
  const existing = imageCache.get(key);
  if (isTileReady(existing)) {
    return Promise.resolve(existing);
  }
  const pending = inFlightLoads.get(key);
  if (pending) return pending;

  const url = resolveTileUrl(template, subdomains, z, x, y);
  const promise = new Promise<CachedTile | null>((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    if (crossOrigin) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => {
      inFlightLoads.delete(key);
      if (img.naturalWidth > 0) {
        if (!tileTransform) {
          setCachedTile(key, z, img);
          resolve(img);
          return;
        }
        scheduleTransformJob(() => {
          const finalTile: CachedTile = tileTransform(img, z, x, y) ?? img;
          setCachedTile(key, z, finalTile);
          resolve(finalTile);
        });
      } else {
        resolve(null);
      }
    };
    img.onerror = () => {
      inFlightLoads.delete(key);
      resolve(null);
    };
    img.src = url;
  });

  inFlightLoads.set(key, promise);
  return promise;
}

/**
 * Pre-warms overview tiles (z=4 and z=5) covering Ukraine, Russia & surrounding regions
 * so any fast zoom or pan immediately has cached ancestor tiles available in 0ms.
 */
export function prewarmTheaterOverviewTiles(
  styleKey: string,
  url: string,
  subdomains?: string[],
) {
  // Zoom 4 tiles covering Europe / Ukraine / Russia (x: 8..12, y: 3..6)
  for (let x = 8; x <= 12; x++) {
    for (let y = 3; y <= 6; y++) {
      void loadTileImage(styleKey, url, subdomains, 4, x, y);
    }
  }
  // Zoom 5 tiles covering Ukraine & Western Russia (x: 17..22, y: 8..12)
  for (let x = 17; x <= 22; x++) {
    for (let y = 8; y <= 12; y++) {
      void loadTileImage(styleKey, url, subdomains, 5, x, y);
    }
  }
}

/**
 * Synchronous canvas fallback drawer:
 * Draws highest-resolution cached ancestor quadrant (or child tile/mosaic on zoom-out)
 * onto the tile <canvas> BEFORE it enters the DOM, eliminating black frames on zoom/pan.
 */
function paintFallbackFromCache(
  ctx: CanvasRenderingContext2D,
  styleKey: string,
  reqZ: number,
  gridZ: number,
  rawX: number,
  rawY: number,
  gridScaleDiff: number,
  tileSize: number,
  transparent: boolean,
): boolean {
  let drewAnything = false;

  if (!transparent) {
    ctx.fillStyle = '#0c1626';
    ctx.fillRect(0, 0, tileSize, tileSize);
  }

  // 1. Check highest-resolution cached ancestor tile (zooming in / panning)
  let drewCloseAncestor = false;
  for (let dz = 1; dz <= reqZ; dz++) {
    const az = reqZ - dz;
    const shiftFromAz = gridZ - az;
    const scale = 1 << shiftFromAz;
    const ax = Math.floor(rawX / scale);
    const ay = Math.floor(rawY / scale);
    const azWrap = 1 << az;
    const normAx = ((ax % azWrap) + azWrap) % azWrap;
    const key = makeCacheKey(styleKey, az, normAx, ay);
    const ancestor = imageCache.get(key);
    if (isTileReady(ancestor)) {
      const dims = getTileDims(ancestor);
      const ox = rawX - ax * scale;
      const oy = rawY - ay * scale;
      const sw = dims.w / scale;
      const sh = dims.h / scale;
      ctx.drawImage(
        ancestor,
        ox * sw,
        oy * sh,
        sw,
        sh,
        0,
        0,
        tileSize,
        tileSize,
      );
      drewAnything = true;
      drewCloseAncestor = dz === 1;
      break;
    }
  }

  // 2. Check immediate cached children (reqZ+1) when zooming out
  if (!drewCloseAncestor) {
    const childZ = reqZ + 1;
    const childWrap = 1 << childZ;
    if (gridScaleDiff === 1) {
      // 128px sub-tile at native zoom maps 1:1 to a single cached 256px child tile at reqZ+1
      const normCx = ((rawX % childWrap) + childWrap) % childWrap;
      const childTile = imageCache.get(makeCacheKey(styleKey, childZ, normCx, rawY));
      if (isTileReady(childTile)) {
        ctx.drawImage(childTile, 0, 0, tileSize, tileSize);
        drewAnything = true;
      }
    } else if (gridScaleDiff === 0) {
      const half = tileSize / 2;
      for (let dx = 0; dx < 2; dx++) {
        for (let dy = 0; dy < 2; dy++) {
          const cx = rawX * 2 + dx;
          const cy = rawY * 2 + dy;
          const normCx = ((cx % childWrap) + childWrap) % childWrap;
          const childTile = imageCache.get(makeCacheKey(styleKey, childZ, normCx, cy));
          if (isTileReady(childTile)) {
            ctx.drawImage(childTile, dx * half, dy * half, half, half);
            drewAnything = true;
          }
        }
      }
    }
  }

  return drewAnything;
}

function applyGeoClipToTileCanvas(
  ctx: CanvasRenderingContext2D,
  z: number,
  tileX: number,
  tileY: number,
  tileSize: number,
  polys: Position[][][],
): void {
  const worldPx = tileSize * Math.pow(2, z);
  const originX = tileX * tileSize;
  const originY = tileY * tileSize;
  const degToRad = Math.PI / 180;
  const fourPi = 4 * Math.PI;

  ctx.beginPath();
  for (let p = 0; p < polys.length; p++) {
    const rings = polys[p];
    for (let r = 0; r < rings.length; r++) {
      const ring = rings[r];
      if (ring.length < 3) continue;
      for (let i = 0; i < ring.length; i++) {
        const lng = ring[i][0];
        const lat = Math.max(-85.05112878, Math.min(85.05112878, ring[i][1]));
        const px = ((lng + 180) / 360) * worldPx - originX;
        const sinLat = Math.sin(lat * degToRad);
        const py = (0.5 - Math.log((1 + sinLat) / (1 - sinLat)) / fourPi) * worldPx - originY;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
    }
  }
  ctx.clip('evenodd');
}

interface GridLayerInternal {
  _map?: L.Map;
  _tileZoom?: number;
  _loading?: boolean;
  _level?: { el: HTMLElement };
  _tiles: Record<string, { el: HTMLElement; coords: L.Coords; current?: boolean; loaded?: number }>;
  _clampZoom: (zoom: number) => number;
  _getTiledPixelBounds: (center: L.LatLng) => L.Bounds;
  _pxBoundsToTileRange: (bounds: L.Bounds) => L.Bounds;
  _isValidTile: (coords: L.Coords) => boolean;
  _tileCoordsToKey: (coords: L.Coords) => string;
  _addTile: (coords: L.Coords, container: DocumentFragment | HTMLElement) => void;
  _setZoomTransforms: (center: L.LatLng, zoom: number) => void;
  _setView: (center: L.LatLng, zoom: number, noPrune?: boolean, noUpdate?: boolean) => void;
  _pruneTiles: () => void;
}

export class SmoothCachedTileLayer extends L.GridLayer {
  private tileOpts: SmoothTileOptions;
  private isZoomActiveFn: () => boolean;
  private pendingTileQueue: L.Coords[] = [];
  private pendingTileZoom: number | undefined = undefined;
  private pendingQueueRafId: number | null = null;

  constructor(options: SmoothTileOptions, isZoomActiveFn: () => boolean) {
    super(options);
    this.tileOpts = options;
    this.isZoomActiveFn = isZoomActiveFn;
  }

  private cancelPendingQueue() {
    this.pendingTileQueue = [];
    if (this.pendingQueueRafId !== null && typeof cancelAnimationFrame !== 'undefined') {
      cancelAnimationFrame(this.pendingQueueRafId);
    }
    this.pendingQueueRafId = null;
  }

  onRemove(map: L.Map): this {
    this.cancelPendingQueue();
    return super.onRemove(map);
  }

  protected _noTilesToLoad(): boolean {
    if (this.pendingTileQueue.length > 0) return false;
    const protoNoTiles = (
      L.GridLayer.prototype as unknown as { _noTilesToLoad: () => boolean }
    )._noTilesToLoad;
    return protoNoTiles.call(this);
  }

  protected _invalidateAll() {
    const gl = this as unknown as GridLayerInternal;
    if (this.isZoomActiveFn() && gl._map && gl._tileZoom !== undefined) {
      return;
    }
    this.cancelPendingQueue();
    const protoInvalidate = (
      L.GridLayer.prototype as unknown as { _invalidateAll: () => void }
    )._invalidateAll;
    protoInvalidate.call(this);
  }

  protected _setView(
    center: L.LatLng,
    zoom: number,
    noPrune?: boolean,
    noUpdate?: boolean,
  ) {
    const gl = this as unknown as GridLayerInternal;
    const prevZoom = gl._tileZoom;
    const protoSetView = (
      L.GridLayer.prototype as unknown as {
        _setView: (c: L.LatLng, z: number, np?: boolean, nu?: boolean) => void;
      }
    )._setView;
    protoSetView.call(this, center, zoom, noPrune, noUpdate);
    if (gl._tileZoom !== prevZoom) {
      this.cancelPendingQueue();
    }
  }

  protected _resetView(e: L.LeafletEvent) {
    const gl = this as unknown as GridLayerInternal;
    if (this.isZoomActiveFn() && gl._map && gl._tileZoom !== undefined) {
      const targetZoom = Math.min(
        this.tileOpts.maxNativeZoom,
        Math.max(this.tileOpts.minZoom ?? 0, Math.round(gl._map.getZoom())),
      );
      if (Math.abs(targetZoom - gl._tileZoom) <= 1.45) {
        gl._setZoomTransforms(gl._map.getCenter(), gl._map.getZoom());
        return;
      }
    }
    const protoReset = (
      L.GridLayer.prototype as unknown as { _resetView: (ev: L.LeafletEvent) => void }
    )._resetView;
    protoReset.call(this, e);
  }

  private scheduleQueueDrain() {
    if (this.pendingQueueRafId !== null) return;
    if (typeof requestAnimationFrame === 'undefined') {
      this.drainPendingTileQueue();
      return;
    }
    this.pendingQueueRafId = requestAnimationFrame(() => {
      this.pendingQueueRafId = null;
      this.drainPendingTileQueue();
    });
  }

  private drainPendingTileQueue() {
    const gl = this as unknown as GridLayerInternal;
    if (
      !gl._map ||
      !gl._level?.el ||
      gl._tileZoom === undefined ||
      gl._tileZoom !== this.pendingTileZoom ||
      (this.tileOpts.shouldLoad && !this.tileOpts.shouldLoad())
    ) {
      this.pendingTileQueue = [];
      return;
    }

    if (this.isZoomActiveFn()) {
      this.scheduleQueueDrain();
      return;
    }

    const fragment = document.createDocumentFragment();
    const startMs = typeof performance !== 'undefined' ? performance.now() : 0;
    let added = 0;
    const maxBatch = 8;
    const minBatch = 4;

    while (this.pendingTileQueue.length > 0 && added < maxBatch) {
      const coords = this.pendingTileQueue.shift()!;
      const key = gl._tileCoordsToKey(coords);
      if (gl._tiles[key]) continue;
      gl._addTile(coords, fragment);
      added++;
      if (
        added >= minBatch &&
        typeof performance !== 'undefined' &&
        performance.now() - startMs >= 2.8
      ) {
        break;
      }
    }

    if (added > 0) {
      gl._level.el.appendChild(fragment);
    }

    if (this.pendingTileQueue.length > 0) {
      this.scheduleQueueDrain();
    } else if (gl._loading && this._noTilesToLoad()) {
      gl._loading = false;
      this.fire('load');
      gl._pruneTiles();
    }
  }

  protected _update(center?: L.LatLng) {
    const gl = this as unknown as GridLayerInternal;
    const map = gl._map;
    if (!map) return;

    const tileZoom = gl._tileZoom;
    if (this.isZoomActiveFn() && tileZoom !== undefined) {
      if (Math.abs(map.getZoom() - tileZoom) <= 1.45) {
        gl._setZoomTransforms(map.getCenter(), map.getZoom());
        return;
      }
    }

    if (this.tileOpts.shouldLoad && !this.tileOpts.shouldLoad()) {
      this.cancelPendingQueue();
      return;
    }

    if (tileZoom === undefined) return;

    const zoom = gl._clampZoom(map.getZoom());
    const targetCenter = center ?? map.getCenter();
    const pixelBounds = gl._getTiledPixelBounds(targetCenter);
    const tileRange = gl._pxBoundsToTileRange(pixelBounds);
    if (!tileRange.min || !tileRange.max) return;
    if (
      !(
        isFinite(tileRange.min.x) &&
        isFinite(tileRange.min.y) &&
        isFinite(tileRange.max.x) &&
        isFinite(tileRange.max.y)
      )
    ) {
      throw new Error('Attempted to load an infinite number of tiles');
    }

    const tileCenter = tileRange.getCenter();
    const margin = this.tileOpts.keepBuffer ?? 2;
    const noPruneRange = L.bounds(
      tileRange.getBottomLeft().subtract([margin, -margin]),
      tileRange.getTopRight().add([margin, -margin]),
    );

    let existingCount = 0;
    for (const key in gl._tiles) {
      existingCount++;
      const c = gl._tiles[key].coords;
      if (c.z !== tileZoom || !noPruneRange.contains(L.point(c.x, c.y))) {
        gl._tiles[key].current = false;
      }
    }

    if (Math.abs(zoom - tileZoom) > 1) {
      gl._setView(targetCenter, zoom);
      return;
    }

    const queue: L.Coords[] = [];
    for (let j = tileRange.min.y; j <= tileRange.max.y; j++) {
      for (let i = tileRange.min.x; i <= tileRange.max.x; i++) {
        const coords = L.point(i, j) as L.Coords;
        coords.z = tileZoom;
        if (!gl._isValidTile(coords)) continue;

        const tile = gl._tiles[gl._tileCoordsToKey(coords)];
        if (tile) {
          tile.current = true;
        } else {
          queue.push(coords);
        }
      }
    }

    queue.sort((a, b) => a.distanceTo(tileCenter) - b.distanceTo(tileCenter));

    this.cancelPendingQueue();

    if (queue.length === 0) return;

    if (!gl._loading) {
      gl._loading = true;
      this.fire('loading');
    }

    const fragment = document.createDocumentFragment();
    const startMs = typeof performance !== 'undefined' ? performance.now() : 0;
    const maxSyncTiles = existingCount === 0 ? 18 : 8;
    const minSyncTiles = existingCount === 0 ? 8 : 4;
    const maxBudgetMs = existingCount === 0 ? 4.2 : 2.8;
    let idx = 0;

    while (idx < queue.length && idx < maxSyncTiles) {
      gl._addTile(queue[idx], fragment);
      idx++;
      if (
        idx >= minSyncTiles &&
        typeof performance !== 'undefined' &&
        performance.now() - startMs >= maxBudgetMs
      ) {
        break;
      }
    }

    if (gl._level?.el) {
      gl._level.el.appendChild(fragment);
    }

    if (idx < queue.length) {
      this.pendingTileQueue = queue.slice(idx);
      this.pendingTileZoom = tileZoom;
      this.scheduleQueueDrain();
    }
  }

  flushAfterZoom() {
    const gl = this as unknown as GridLayerInternal;
    const map = gl._map;
    if (!map) return;
    if (this.tileOpts.shouldLoad && !this.tileOpts.shouldLoad()) return;

    const minZ = this.tileOpts.minZoom ?? 0;
    const maxZ = this.tileOpts.maxZoom ?? 18;
    const rounded = Math.round(map.getZoom());
    if (rounded < minZ || rounded > maxZ) return;

    const targetZoom = Math.min(this.tileOpts.maxNativeZoom, Math.max(minZ, rounded));
    if (gl._tileZoom !== targetZoom) {
      gl._setView(map.getCenter(), map.getZoom());
    } else {
      this._update(map.getCenter());
    }
  }

  createTile(coords: L.Coords, done: L.DoneCallback): HTMLElement {
    const size = this.getTileSize();
    const canvas = document.createElement('canvas');
    canvas.width = size.x;
    canvas.height = size.y;
    canvas.className = 'leaflet-tile leaflet-tile-loaded';
    canvas.style.visibility = 'visible';
    canvas.style.opacity = '1';

    const ctx = canvas.getContext('2d');
    const maxZ = this.tileOpts.maxNativeZoom;
    const subShift = size.x < 256 ? Math.max(0, Math.round(Math.log2(256 / size.x))) : 0;
    const gridZ = coords.z + subShift;
    const reqZ = Math.min(coords.z, maxZ);
    const gridScaleDiff = Math.max(0, gridZ - reqZ);
    const divisor = 1 << gridScaleDiff;
    const reqX = Math.floor(coords.x / divisor);
    const reqY = Math.floor(coords.y / divisor);

    if (ctx) {
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = coords.z > maxZ ? 'medium' : 'low';
    }

    const wrapCount = 1 << reqZ;
    const normX = ((reqX % wrapCount) + wrapCount) % wrapCount;

    if (!ctx || reqY < 0 || reqY >= wrapCount) {
      queueMicrotask(() => done(undefined, canvas));
      return canvas;
    }

    const {
      styleKey,
      url,
      subdomains,
      transparent = false,
      crossOrigin,
      clipPolygonsProvider,
      tileTransform,
    } = this.tileOpts;

    if (clipPolygonsProvider) {
      const fullWrap = 1 << gridZ;
      const normScreenX = ((coords.x % fullWrap) + fullWrap) % fullWrap;
      const clipRes = clipPolygonsProvider(gridZ, normScreenX, coords.y);
      if (clipRes === 'none') {
        queueMicrotask(() => done(undefined, canvas));
        return canvas;
      }
      if (clipRes !== 'all') {
        applyGeoClipToTileCanvas(ctx, gridZ, normScreenX, coords.y, size.x, clipRes);
      }
    }

    const exactKey = makeCacheKey(styleKey, reqZ, normX, reqY);
    const exactTile = imageCache.get(exactKey);

    const drawSubTile = (tileSrc: CachedTile) => {
      if (gridScaleDiff === 0) {
        ctx.drawImage(tileSrc, 0, 0, size.x, size.y);
      } else {
        const dims = getTileDims(tileSrc);
        const ox = coords.x - reqX * divisor;
        const oy = coords.y - reqY * divisor;
        const sw = dims.w / divisor;
        const sh = dims.h / divisor;
        ctx.drawImage(tileSrc, ox * sw, oy * sh, sw, sh, 0, 0, size.x, size.y);
      }
    };

    if (isTileReady(exactTile)) {
      drawSubTile(exactTile);
      queueMicrotask(() => done(undefined, canvas));
      return canvas;
    }

    // Synchronous ancestor/child paint -> 0ms non-black tile immediately on screen
    paintFallbackFromCache(
      ctx,
      styleKey,
      reqZ,
      gridZ,
      coords.x,
      coords.y,
      gridScaleDiff,
      size.x,
      transparent,
    );

    loadTileImage(
      styleKey,
      url,
      subdomains,
      reqZ,
      normX,
      reqY,
      crossOrigin,
      tileTransform,
    ).then((tileSrc) => {
      if (tileSrc && canvas.isConnected) {
        if (transparent) {
          ctx.clearRect(0, 0, size.x, size.y);
        }
        drawSubTile(tileSrc);
      }
      done(undefined, canvas);
    });

    return canvas;
  }
}
