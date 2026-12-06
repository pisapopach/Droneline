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
      // Regional/city-scale view (z=8..11): urban polygons are ~77..82, roads >=83, rural fields <=74, sea ~35
      for (let p = 0; p < TILE_CELLS; p++) {
        const q = p << 2;
        const v = (srcData[q] * 77 + srcData[q + 1] * 150 + srcData[q + 2] * 29) >> 8;
        if (v < 77) continue;

        const x = p & 255;
        const y = p >> 8;
        const h = ((x * 73856093) ^ (y * 19349663) ^ tileSeed) >>> 0;

        if (v >= 92) {
          out[q] = 255;
          out[q + 1] = 247;
          out[q + 2] = 216;
          out[q + 3] = 240;
        } else if (v >= 83) {
          if ((h % 5) < 2) {
            out[q] = 255;
            out[q + 1] = 236;
            out[q + 2] = 176;
            out[q + 3] = 225;
          } else {
            out[q] = 242;
            out[q + 1] = 184;
            out[q + 2] = 78;
            out[q + 3] = 115;
          }
        } else {
          // Dense urban footprint points inside city borders (keeps rural countryside dark)
          const mod = z <= 9 ? 7 : 10;
          if ((h % mod) === 0) {
            if (((h >>> 8) & 7) === 0) {
              out[q] = 246;
              out[q + 1] = 250;
              out[q + 2] = 255;
            } else {
              out[q] = 255;
              out[q + 1] = 228;
              out[q + 2] = 152;
            }
            out[q + 3] = 155 + ((h >>> 12) & 63);
          } else if (v >= 78) {
            out[q] = 212;
            out[q + 1] = 148;
            out[q + 2] = 56;
            out[q + 3] = 24;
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
      if (v >= 85) bufStreet[p] = 1;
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

    const urbanChance = z <= 12 ? 15 : 18;
    for (let p = 0; p < TILE_CELLS; p++) {
      const v = bufLuma[p];
      if (v < 74) continue;

      const x = p & 255;
      const y = p >> 8;
      const h = ((x * 73856093) ^ (y * 19349663) ^ tileSeed) >>> 0;

      if (v >= 97) {
        // Main city avenues, boulevards & major intersections
        const t = Math.min(1, (v - 97) / 28);
        bufA[p] = 0.78 + t * 0.22;
        if ((h & 7) === 0) {
          bufR[p] = 255;
          bufG[p] = 254;
          bufB[p] = 244;
        } else {
          bufR[p] = 255;
          bufG[p] = 240;
          bufB[p] = 192;
        }
      } else if (v >= 85) {
        // Secondary & residential streets: crisp bead chains of streetlights + warm sodium strip
        const t = (v - 85) / 12;
        if ((h % 6) < 2) {
          bufA[p] = 0.62 + t * 0.36;
          bufR[p] = 255;
          bufG[p] = 238;
          bufB[p] = 180;
        } else if ((h % 13) === 0) {
          bufA[p] = 0.5 + t * 0.35;
          bufR[p] = 246;
          bufG[p] = 251;
          bufB[p] = 255;
        } else {
          bufA[p] = 0.2 + t * 0.22;
          bufR[p] = 240;
          bufG[p] = 180;
          bufB[p] = 74;
        }
      } else if (v >= 79 && z >= 13) {
        // Real urban building footprints at z >= 13
        if ((h % 11) === 0) {
          bufA[p] = 0.58;
          bufR[p] = 255;
          bufG[p] = 228;
          bufB[p] = 148;
        } else if ((h % 29) === 1) {
          bufA[p] = 0.44;
          bufR[p] = 245;
          bufG[p] = 249;
          bufB[p] = 255;
        }
      } else if (bufDensity[p] >= 18) {
        // Dense residential quarters between streets (parks v <= 73 & rural fields stay dark)
        if ((h % urbanChance) === 0) {
          const urbanStrength = Math.min(1, (bufDensity[p] - 18) / 48);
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
        const finalTile: CachedTile = (tileTransform ? tileTransform(img, z, x, y) : null) ?? img;
        setCachedTile(key, z, finalTile);
        resolve(finalTile);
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
 * Draws highest-resolution cached ancestor quadrant (or child mosaic on zoom-out)
 * onto the tile <canvas> BEFORE it enters the DOM, eliminating black frames on zoom.
 */
function paintFallbackFromCache(
  ctx: CanvasRenderingContext2D,
  styleKey: string,
  z: number,
  x: number,
  y: number,
  tileSize: number,
  transparent: boolean,
): boolean {
  let drewAnything = false;

  if (!transparent) {
    ctx.fillStyle = '#0c1626';
    ctx.fillRect(0, 0, tileSize, tileSize);
  }

  // 1. Check highest-resolution cached ancestor tile (zooming in / panning)
  for (let dz = 1; dz <= z; dz++) {
    const az = z - dz;
    const scale = 1 << dz;
    const ax = Math.floor(x / scale);
    const ay = Math.floor(y / scale);
    const key = makeCacheKey(styleKey, az, ax, ay);
    const ancestor = imageCache.get(key);
    if (isTileReady(ancestor)) {
      const dims = getTileDims(ancestor);
      const ox = x - ax * scale;
      const oy = y - ay * scale;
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
      break;
    }
  }

  // 2. Check immediate cached children (z+1) for crisp mosaic when zooming out
  const childZ = z + 1;
  const half = tileSize / 2;
  for (let dx = 0; dx < 2; dx++) {
    for (let dy = 0; dy < 2; dy++) {
      const cx = x * 2 + dx;
      const cy = y * 2 + dy;
      const childTile = imageCache.get(makeCacheKey(styleKey, childZ, cx, cy));
      if (isTileReady(childTile)) {
        ctx.drawImage(childTile, dx * half, dy * half, half, half);
        drewAnything = true;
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

export class SmoothCachedTileLayer extends L.GridLayer {
  private tileOpts: SmoothTileOptions;
  private isZoomActiveFn: () => boolean;

  constructor(options: SmoothTileOptions, isZoomActiveFn: () => boolean) {
    super(options);
    this.tileOpts = options;
    this.isZoomActiveFn = isZoomActiveFn;
  }

  protected _invalidateAll() {
    const map = (this as unknown as { _map?: L.Map })._map;
    const tileZoom = (this as unknown as { _tileZoom?: number })._tileZoom;
    if (this.isZoomActiveFn() && map && tileZoom !== undefined) {
      return;
    }
    const protoInvalidate = (
      L.GridLayer.prototype as unknown as { _invalidateAll: () => void }
    )._invalidateAll;
    protoInvalidate.call(this);
  }

  protected _resetView(e: L.LeafletEvent) {
    const map = (this as unknown as { _map?: L.Map })._map;
    const tileZoom = (this as unknown as { _tileZoom?: number })._tileZoom;
    if (this.isZoomActiveFn() && map && tileZoom !== undefined) {
      const targetZoom = Math.min(
        this.tileOpts.maxNativeZoom,
        Math.max(this.tileOpts.minZoom ?? 0, Math.round(map.getZoom())),
      );
      if (Math.abs(targetZoom - tileZoom) <= 1.45) {
        (
          this as unknown as { _setZoomTransforms: (c: L.LatLng, z: number) => void }
        )._setZoomTransforms(map.getCenter(), map.getZoom());
        return;
      }
    }
    const protoReset = (
      L.GridLayer.prototype as unknown as { _resetView: (ev: L.LeafletEvent) => void }
    )._resetView;
    protoReset.call(this, e);
  }

  protected _update(center?: L.LatLng) {
    const map = (this as unknown as { _map?: L.Map })._map;
    const tileZoom = (this as unknown as { _tileZoom?: number })._tileZoom;
    if (this.isZoomActiveFn() && map && tileZoom !== undefined) {
      if (Math.abs(map.getZoom() - tileZoom) <= 1.45) {
        (
          this as unknown as { _setZoomTransforms: (c: L.LatLng, z: number) => void }
        )._setZoomTransforms(map.getCenter(), map.getZoom());
        return;
      }
    }
    const protoUpdate = (
      L.GridLayer.prototype as unknown as { _update: (c?: L.LatLng) => void }
    )._update;
    protoUpdate.call(this, center);
  }

  flushAfterZoom() {
    const map = (this as unknown as { _map?: L.Map })._map;
    if (!map) return;
    const targetZoom = Math.min(
      this.tileOpts.maxNativeZoom,
      Math.max(this.tileOpts.minZoom ?? 0, Math.round(map.getZoom())),
    );
    const tileZoom = (this as unknown as { _tileZoom?: number })._tileZoom;
    if (tileZoom !== targetZoom) {
      (
        this as unknown as { _setView: (c: L.LatLng, z: number) => void }
      )._setView(map.getCenter(), map.getZoom());
    } else {
      const protoUpdate = (
        L.GridLayer.prototype as unknown as { _update: (c?: L.LatLng) => void }
      )._update;
      protoUpdate.call(this, map.getCenter());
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
    const reqZ = Math.min(coords.z, maxZ);
    const scaleDiff = Math.max(0, coords.z - reqZ);
    const divisor = 1 << scaleDiff;
    const reqX = Math.floor(coords.x / divisor);
    const reqY = Math.floor(coords.y / divisor);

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

    let clipPolys: Position[][][] | null = null;
    if (clipPolygonsProvider) {
      const fullWrap = 1 << coords.z;
      const normScreenX = ((coords.x % fullWrap) + fullWrap) % fullWrap;
      const clipRes = clipPolygonsProvider(coords.z, normScreenX, coords.y);
      if (clipRes === 'none') {
        queueMicrotask(() => done(undefined, canvas));
        return canvas;
      }
      if (clipRes !== 'all') {
        clipPolys = clipRes;
        applyGeoClipToTileCanvas(ctx, coords.z, normScreenX, coords.y, size.x, clipPolys);
      }
    }

    const exactKey = makeCacheKey(styleKey, reqZ, normX, reqY);
    const exactTile = imageCache.get(exactKey);

    const drawSubTile = (tileSrc: CachedTile) => {
      if (scaleDiff === 0) {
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
    paintFallbackFromCache(ctx, styleKey, reqZ, normX, reqY, size.x, transparent);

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
