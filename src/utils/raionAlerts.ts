import type { Feature, FeatureCollection, MultiPolygon, Polygon, Position } from 'geojson';
import { MUNITION_BY_ID, type MunitionId } from '../data/munitions';
import rawRaionsData from '../data/ukraineRaions.json';
import rawControlledRaionsData from '../data/ukraineControlledRaions.json';
import rawOblastsData from '../data/ukraineOblasts.json';
import rawRussiaRegionsData from '../data/russiaRegions.json';
import { haversineDistanceKm } from './geoBoundaries';

export type ThreatLevel = 'none' | 'drone' | 'missile';

export interface RaionMeta {
  id: string;
  name: string;
  oblast: string;
}

export interface RaionProperties extends RaionMeta {}

interface IndexedRaion {
  meta: RaionMeta;
  polys: {
    rings: Position[][];
    minLng: number;
    maxLng: number;
    minLat: number;
    maxLat: number;
  }[];
  minLng: number;
  maxLng: number;
  minLat: number;
  maxLat: number;
  centerLat: number;
  centerLng: number;
  approxRadiusKm: number;
}

export const ukraineRaionsGeoJson = rawRaionsData as unknown as FeatureCollection<
  Polygon | MultiPolygon,
  RaionProperties
>;

export const ukraineControlledRaionsGeoJson = rawControlledRaionsData as unknown as FeatureCollection<
  Polygon | MultiPolygon,
  RaionProperties
>;

export const ukraineOblastsGeoJson = rawOblastsData as unknown as FeatureCollection<
  Polygon | MultiPolygon,
  { id: string; name: string }
>;

export const russiaRegionsGeoJson = rawRussiaRegionsData as unknown as FeatureCollection<
  Polygon | MultiPolygon,
  RaionProperties
>;

function pointInRing(lng: number, lat: number, ring: Position[]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0];
    const yi = ring[i][1];
    const xj = ring[j][0];
    const yj = ring[j][1];
    const intersect =
      yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function pointInRaion(lat: number, lng: number, r: IndexedRaion): boolean {
  if (lat < r.minLat || lat > r.maxLat || lng < r.minLng || lng > r.maxLng) return false;
  for (const poly of r.polys) {
    if (lat < poly.minLat || lat > poly.maxLat || lng < poly.minLng || lng > poly.maxLng) {
      continue;
    }
    if (pointInRing(lng, lat, poly.rings[0])) {
      let inHole = false;
      for (let h = 1; h < poly.rings.length; h++) {
        if (pointInRing(lng, lat, poly.rings[h])) {
          inHole = true;
          break;
        }
      }
      if (!inHole) return true;
    }
  }
  return false;
}

function buildIndexedRaions(fc: FeatureCollection<Polygon | MultiPolygon, RaionProperties>): IndexedRaion[] {
  return fc.features.map((feat: Feature<Polygon | MultiPolygon, RaionProperties>) => {
    const rawPolys =
      feat.geometry.type === 'Polygon' ? [feat.geometry.coordinates] : feat.geometry.coordinates;

    let rMinLng = Infinity;
    let rMaxLng = -Infinity;
    let rMinLat = Infinity;
    let rMaxLat = -Infinity;

    const polys = rawPolys.map((rings) => {
      let minLng = Infinity;
      let maxLng = -Infinity;
      let minLat = Infinity;
      let maxLat = -Infinity;
      for (const pt of rings[0]) {
        if (pt[0] < minLng) minLng = pt[0];
        if (pt[0] > maxLng) maxLng = pt[0];
        if (pt[1] < minLat) minLat = pt[1];
        if (pt[1] > maxLat) maxLat = pt[1];
      }
      if (minLng < rMinLng) rMinLng = minLng;
      if (maxLng > rMaxLng) rMaxLng = maxLng;
      if (minLat < rMinLat) rMinLat = minLat;
      if (maxLat > rMaxLat) rMaxLat = maxLat;
      return { rings, minLng, maxLng, minLat, maxLat };
    });

    const centerLat = (rMinLat + rMaxLat) * 0.5;
    const centerLng = (rMinLng + rMaxLng) * 0.5;
    const approxRadiusKm = haversineDistanceKm(centerLat, centerLng, rMaxLat, rMaxLng) + 3;

    return {
      meta: {
        id: feat.properties.id,
        name: feat.properties.name,
        oblast: feat.properties.oblast,
      },
      polys,
      minLng: rMinLng,
      maxLng: rMaxLng,
      minLat: rMinLat,
      maxLat: rMaxLat,
      centerLat,
      centerLng,
      approxRadiusKm,
    };
  });
}

const indexedRaions = buildIndexedRaions(ukraineRaionsGeoJson);
const indexedControlledRaions = buildIndexedRaions(ukraineControlledRaionsGeoJson);
const indexedRussiaRegions = buildIndexedRaions(russiaRegionsGeoJson);

export const CONTROLLED_UA_RAION_IDS: ReadonlySet<string> = new Set(
  indexedControlledRaions.map((r) => r.meta.id),
);
const EXCLUDED_UA_ALERT_OBLASTS: ReadonlySet<string> = new Set([
  'АР Крим',
  'м. Севастополь',
  'Луганська область',
]);
const controlledAlertRegions = indexedControlledRaions.filter(
  (r) => !EXCLUDED_UA_ALERT_OBLASTS.has(r.meta.oblast),
);
export const ukraineDisplayRaionsGeoJson: FeatureCollection<
  Polygon | MultiPolygon,
  RaionProperties
> = {
  type: 'FeatureCollection',
  features: [
    ...ukraineControlledRaionsGeoJson.features,
    ...ukraineRaionsGeoJson.features.filter(
      (f) => !CONTROLLED_UA_RAION_IDS.has(f.properties.id),
    ),
  ],
};
const indexedDisplayRaions = buildIndexedRaions(ukraineDisplayRaionsGeoJson);
const indexedOccupiedUaRaions = indexedRaions.filter((r) => !CONTROLLED_UA_RAION_IDS.has(r.meta.id));
const uaStrikeTargetRegions = [...indexedRussiaRegions, ...indexedOccupiedUaRaions];

const ORDLO_DONETSK_RAION_IDS = new Set([
  'ua_r_50', // Донецький район
  'ua_r_55', // Горлівський район
  'ua_r_56', // Кальміуський район
]);

export const PERMANENT_ALERT_RAION_IDS: ReadonlySet<string> = new Set(
  indexedRaions
    .filter(
      (r) =>
        r.meta.oblast === 'АР Крим' ||
        r.meta.oblast === 'м. Севастополь' ||
        r.meta.oblast === 'Луганська область' ||
        ORDLO_DONETSK_RAION_IDS.has(r.meta.id),
    )
    .map((r) => r.meta.id),
);

export function isPermanentAlertRaionId(raionId: string): boolean {
  return PERMANENT_ALERT_RAION_IDS.has(raionId);
}

const WESTERN_UA_EXCLUDED_OBLASTS: ReadonlySet<string> = new Set([
  'Волинська область',
  'Рівненська область',
  'Львівська область',
  'Тернопільська область',
  'Хмельницька область',
  'Івано-Франківська область',
  'Чернівецька область',
  'Закарпатська область',
]);

const RAION_META_BY_ID = new Map<string, RaionMeta>([
  ...indexedRaions.map((r) => [r.meta.id, r.meta] as const),
  ...indexedRussiaRegions.map((r) => [r.meta.id, r.meta] as const),
]);

export function getRaionMetaById(raionId: string): RaionMeta | null {
  return RAION_META_BY_ID.get(raionId) ?? null;
}

function buildRaionSpatialGrid(raions: IndexedRaion[]): Map<number, IndexedRaion[]> {
  const grid = new Map<number, IndexedRaion[]>();
  for (const r of raions) {
    const minY = Math.floor(r.minLat);
    const maxY = Math.floor(r.maxLat);
    const minX = Math.floor(r.minLng);
    const maxX = Math.floor(r.maxLng);
    for (let cy = minY; cy <= maxY; cy++) {
      for (let cx = minX; cx <= maxX; cx++) {
        const key = (cy + 90) * 512 + (cx + 180);
        let bucket = grid.get(key);
        if (!bucket) {
          bucket = [];
          grid.set(key, bucket);
        }
        bucket.push(r);
      }
    }
  }
  return grid;
}

const raionSpatialGrid = buildRaionSpatialGrid(indexedRaions);
const russiaRegionSpatialGrid = buildRaionSpatialGrid(indexedRussiaRegions);

export function getRaionAt(lat: number, lng: number): RaionMeta | null {
  const key = (Math.floor(lat) + 90) * 512 + (Math.floor(lng) + 180);
  const uaBucket = raionSpatialGrid.get(key);
  if (uaBucket) {
    for (let i = 0; i < uaBucket.length; i++) {
      const r = uaBucket[i];
      if (pointInRaion(lat, lng, r)) {
        return r.meta;
      }
    }
  }
  const ruBucket = russiaRegionSpatialGrid.get(key);
  if (ruBucket) {
    for (let i = 0; i < ruBucket.length; i++) {
      const r = ruBucket[i];
      if (pointInRaion(lat, lng, r)) {
        return r.meta;
      }
    }
  }
  return null;
}

function isPointWithinRadiusOfRaion(
  lat: number,
  lng: number,
  raion: IndexedRaion,
  radiusKm: number,
): boolean {
  // Fast bounding-box rejection before computing spherical haversine distance
  const cosLat = Math.max(0.2, Math.cos((lat * Math.PI) / 180));
  const degPadLat = radiusKm / 110.5 + 0.08;
  const degPadLng = radiusKm / (110.5 * cosLat) + 0.08;
  if (
    lat < raion.minLat - degPadLat ||
    lat > raion.maxLat + degPadLat ||
    lng < raion.minLng - degPadLng ||
    lng > raion.maxLng + degPadLng
  ) {
    return false;
  }

  // Fast radial distance rejection using precomputed bounding radius
  const dxCenterKm = (lng - raion.centerLng) * 111.32 * cosLat;
  const dyCenterKm = (lat - raion.centerLat) * 111.32;
  const maxReachKm = raion.approxRadiusKm + 8 + radiusKm;
  if (dxCenterKm * dxCenterKm + dyCenterKm * dyCenterKm > maxReachKm * maxReachKm) {
    return false;
  }

  // Exact containment check (distance = 0)
  if (pointInRaion(lat, lng, raion)) {
    return true;
  }

  if (radiusKm <= 0) {
    return false;
  }

  // Exact point-to-polygon-boundary distance in local km coordinates
  const ky = 111.32;
  const kx = 111.32 * Math.max(0.25, Math.cos((lat * Math.PI) / 180));
  const rSq = radiusKm * radiusKm;

  for (const poly of raion.polys) {
    const ring = poly.rings[0];
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const ax = (ring[j][0] - lng) * kx;
      const ay = (ring[j][1] - lat) * ky;
      const bx = (ring[i][0] - lng) * kx;
      const by = (ring[i][1] - lat) * ky;

      const dx = bx - ax;
      const dy = by - ay;
      const lenSq = dx * dx + dy * dy;
      let t = 0;
      if (lenSq > 1e-9) {
        t = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / lenSq));
      }
      const px = ax + t * dx;
      const py = ay + t * dy;
      if (px * px + py * py <= rSq) {
        return true;
      }
    }
  }

  return false;
}

export interface ThreatFlightInput {
  lat: number;
  lng: number;
  munitionId: MunitionId;
  faction?: 'RU' | 'UA';
  isCarrierAircraft?: boolean;
  waypoints?: Array<{ lat: number; lng: number }>;
  segmentIndex?: number;
  ageSec?: number;
}

function getMunitionThreatLevel(
  munitionId: MunitionId,
  isCarrierAircraft?: boolean,
): Exclude<ThreatLevel, 'none'> {
  if (isCarrierAircraft) return 'missile';
  const profile = MUNITION_BY_ID[munitionId].profile;
  return profile === 'prop-drone' || profile === 'jet-drone' ? 'drone' : 'missile';
}

function clipPolylineToKm(
  points: Array<{ lat: number; lng: number }>,
  maxKm: number,
): Array<{ lat: number; lng: number }> {
  if (points.length <= 1 || maxKm <= 0) return points.slice(0, 1);
  const out: Array<{ lat: number; lng: number }> = [points[0]];
  let accKm = 0;

  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    const segKm = haversineDistanceKm(a.lat, a.lng, b.lat, b.lng);
    if (accKm + segKm <= maxKm) {
      out.push(b);
      accKm += segKm;
    } else {
      const rem = maxKm - accKm;
      const frac = segKm > 0.001 ? Math.max(0, Math.min(1, rem / segKm)) : 0;
      out.push({
        lat: a.lat + (b.lat - a.lat) * frac,
        lng: a.lng + (b.lng - a.lng) * frac,
      });
      break;
    }
  }

  return out;
}

function samplePolylinePoints(
  points: Array<{ lat: number; lng: number }>,
  stepKm = 65,
): Array<{ lat: number; lng: number }> {
  if (points.length <= 1) return points;
  const samples: Array<{ lat: number; lng: number }> = [points[0]];
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    const segKm = haversineDistanceKm(a.lat, a.lng, b.lat, b.lng);
    const steps = Math.max(1, Math.ceil(segKm / stepKm));
    for (let s = 1; s <= steps; s++) {
      const f = s / steps;
      samples.push({
        lat: a.lat + (b.lat - a.lat) * f,
        lng: a.lng + (b.lng - a.lng) * f,
      });
    }
  }
  return samples;
}

/**
 * Computes active instantaneous threat level per Ukrainian raion (for RU/general strikes)
 * and per Russian region (for Ukrainian UAVs & missiles):
 * - 'drone' (yellow) within `alertRadiusKm`
 * - 'missile' (red) spreading rapidly wave-by-wave upon launch along the forward corridor.
 */
export function computeRaionThreatLevels(
  flights: ThreatFlightInput[],
  alertRadiusKm = 50,
): Map<string, ThreatLevel> {
  const result = new Map<string, ThreatLevel>();
  if (flights.length === 0) return result;

  const baseRadius = Math.max(0, alertRadiusKm);

  for (const flt of flights) {
    const spec = MUNITION_BY_ID[flt.munitionId];
    const isUaStrike = flt.faction
      ? flt.faction === 'UA'
      : spec.faction === 'UA' || spec.allowedTerritory === 'UA';
    const targetRegions = isUaStrike ? uaStrikeTargetRegions : controlledAlertRegions;
    const level = getMunitionThreatLevel(flt.munitionId, flt.isCarrierAircraft);

    // Any aircraft departing from a Russian airfield places Ukraine's controlled territory on red missile alert
    if (flt.isCarrierAircraft && !isUaStrike) {
      for (const region of controlledAlertRegions) {
        result.set(region.meta.id, 'missile');
      }
      continue;
    }

    if (level === 'drone') {
      for (const region of targetRegions) {
        const prev = result.get(region.meta.id);
        if (prev === 'missile' || prev === 'drone') continue;

        if (isPointWithinRadiusOfRaion(flt.lat, flt.lng, region, baseRadius)) {
          result.set(region.meta.id, 'drone');
        }
      }
      continue;
    }

    // Ballistic missile launch from RF/occupied ground triggers alert across non-western Ukrainian controlled oblasts
    if (!isUaStrike && spec.profile === 'ballistic') {
      for (const region of controlledAlertRegions) {
        if (!WESTERN_UA_EXCLUDED_OBLASTS.has(region.meta.oblast)) {
          result.set(region.meta.id, 'missile');
        }
      }
    }

    // Missile / ballistic / tactical aviation / KAB rapid wave expansion along forward corridor
    const profile = spec.profile;
    const targetNearRadiusKm =
      profile === 'ballistic'
        ? Math.max(baseRadius, 460)
        : profile === 'cruise'
          ? Math.max(baseRadius, 165)
          : Math.max(baseRadius, 135);
    const corridorKm =
      profile === 'ballistic' ? 210 : profile === 'cruise' ? 120 : 85;

    const ageSec = Math.max(0, flt.ageSec ?? 99);
    const waveSpeedKmPerSec = profile === 'ballistic' ? 840 : 560;
    const initialReachKm = profile === 'ballistic' ? 125 : 90;
    const waveReachKm = initialReachKm + ageSec * waveSpeedKmPerSec;
    const effectiveNearRadiusKm = Math.min(targetNearRadiusKm, waveReachKm);

    const fullRemainingPath: Array<{ lat: number; lng: number }> =
      flt.waypoints && flt.waypoints.length > 0
        ? [{ lat: flt.lat, lng: flt.lng }, ...flt.waypoints.slice((flt.segmentIndex ?? 0) + 1)]
        : [{ lat: flt.lat, lng: flt.lng }];
    const activeWavePath = clipPolylineToKm(fullRemainingPath, waveReachKm);
    const waveSamples =
      activeWavePath.length >= 2 ? samplePolylinePoints(activeWavePath, 60) : [];

    let waveMinLat = Infinity;
    let waveMaxLat = -Infinity;
    let waveMinLng = Infinity;
    let waveMaxLng = -Infinity;
    if (waveSamples.length > 0) {
      for (let i = 0; i < waveSamples.length; i++) {
        const pt = waveSamples[i];
        if (pt.lat < waveMinLat) waveMinLat = pt.lat;
        if (pt.lat > waveMaxLat) waveMaxLat = pt.lat;
        if (pt.lng < waveMinLng) waveMinLng = pt.lng;
        if (pt.lng > waveMaxLng) waveMaxLng = pt.lng;
      }
      const padLat = corridorKm / 110.5 + 0.12;
      const padLng = corridorKm / 65 + 0.18;
      waveMinLat -= padLat;
      waveMaxLat += padLat;
      waveMinLng -= padLng;
      waveMaxLng += padLng;
    }

    for (const region of targetRegions) {
      if (result.get(region.meta.id) === 'missile') continue;

      if (isPointWithinRadiusOfRaion(flt.lat, flt.lng, region, effectiveNearRadiusKm)) {
        result.set(region.meta.id, 'missile');
        continue;
      }

      if (
        waveSamples.length === 0 ||
        region.maxLat < waveMinLat ||
        region.minLat > waveMaxLat ||
        region.maxLng < waveMinLng ||
        region.minLng > waveMaxLng
      ) {
        continue;
      }

      for (let i = 0; i < waveSamples.length; i++) {
        const pt = waveSamples[i];
        if (isPointWithinRadiusOfRaion(pt.lat, pt.lng, region, corridorKm)) {
          result.set(region.meta.id, 'missile');
          break;
        }
      }
    }
  }

  return result;
}

export interface AlertBoundaryArc {
  idA: string;
  idB: string | null;
  lines: Array<Array<[number, number]>>;
}

interface RawArcSeg {
  a: [number, number];
  b: [number, number];
  ka: string;
  kb: string;
  idA: string;
  idB: string | null;
}

function buildStitchedBoundaryArcs(
  fc: FeatureCollection<Polygon | MultiPolygon, RaionProperties>,
  indexedList: IndexedRaion[],
): AlertBoundaryArc[] {
  const segMap = new Map<string, RawArcSeg>();
  const ptKey = (pt: Position) => `${Math.round(pt[0] * 1e5)},${Math.round(pt[1] * 1e5)}`;

  for (const feat of fc.features) {
    const id = feat.properties.id;
    const polys =
      feat.geometry.type === 'Polygon' ? [feat.geometry.coordinates] : feat.geometry.coordinates;
    for (const rings of polys) {
      for (const ring of rings) {
        for (let i = 0; i < ring.length - 1; i++) {
          const a = ring[i];
          const b = ring[i + 1];
          const ka = ptKey(a);
          const kb = ptKey(b);
          if (ka === kb) continue;
          const ek = ka < kb ? `${ka}|${kb}` : `${kb}|${ka}`;
          const existing = segMap.get(ek);
          if (!existing) {
            segMap.set(ek, {
              a: [a[1], a[0]],
              b: [b[1], b[0]],
              ka,
              kb,
              idA: id,
              idB: null,
            });
          } else if (existing.idA !== id && existing.idB === null) {
            existing.idB = id;
          }
        }
      }
    }
  }

  // Repair tiny topological seam gaps/overlaps between adjacent raions where exact vertices miss 1e-5 quantization
  const byId = new Map<string, IndexedRaion>();
  for (const r of indexedList) byId.set(r.meta.id, r);
  const PROBE_OFFSETS_DEG = [0.002, 0.006, 0.014, 0.022];

  for (const seg of segMap.values()) {
    if (seg.idB !== null) continue;
    const ownR = byId.get(seg.idA);
    if (!ownR) continue;
    const dLat = seg.b[0] - seg.a[0];
    const dLng = seg.b[1] - seg.a[1];
    const len = Math.hypot(dLat, dLng);
    if (len < 1e-7) continue;
    const nLat = -dLng / len;
    const nLng = dLat / len;
    const midLat = (seg.a[0] + seg.b[0]) * 0.5;
    const midLng = (seg.a[1] + seg.b[1]) * 0.5;

    const plusOwn = pointInRaion(midLat + nLat * 0.0015, midLng + nLng * 0.0015, ownR);
    const minusOwn = pointInRaion(midLat - nLat * 0.0015, midLng - nLng * 0.0015, ownR);
    const dir = plusOwn && !minusOwn ? -1 : !plusOwn && minusOwn ? 1 : 0;
    const dirs = dir !== 0 ? [dir] : [1, -1];

    let foundNeighbor: string | null = null;
    for (const d of dirs) {
      for (const off of PROBE_OFFSETS_DEG) {
        const pLat = midLat + nLat * off * d;
        const pLng = midLng + nLng * off * d;
        for (const r of indexedList) {
          if (r.meta.id === seg.idA) continue;
          if (pointInRaion(pLat, pLng, r)) {
            foundNeighbor = r.meta.id;
            break;
          }
        }
        if (foundNeighbor) break;
      }
      if (foundNeighbor) break;
    }
    if (foundNeighbor) {
      seg.idB = foundNeighbor;
    }
  }

  const byPair = new Map<string, RawArcSeg[]>();
  for (const seg of segMap.values()) {
    const pKey = seg.idB
      ? seg.idA < seg.idB
        ? `${seg.idA}|${seg.idB}`
        : `${seg.idB}|${seg.idA}`
      : `${seg.idA}|_`;
    let list = byPair.get(pKey);
    if (!list) {
      list = [];
      byPair.set(pKey, list);
    }
    list.push(seg);
  }

  const arcs: AlertBoundaryArc[] = [];
  for (const [pKey, segs] of byPair) {
    const sepIdx = pKey.indexOf('|');
    const idA = pKey.slice(0, sepIdx);
    const idBRaw = pKey.slice(sepIdx + 1);
    const idB = idBRaw === '_' ? null : idBRaw;

    const adj = new Map<
      string,
      Array<{ idx: number; endKey: string; toPt: [number, number] }>
    >();
    for (let i = 0; i < segs.length; i++) {
      const s = segs[i];
      let listA = adj.get(s.ka);
      if (!listA) {
        listA = [];
        adj.set(s.ka, listA);
      }
      listA.push({ idx: i, endKey: s.kb, toPt: s.b });

      let listB = adj.get(s.kb);
      if (!listB) {
        listB = [];
        adj.set(s.kb, listB);
      }
      listB.push({ idx: i, endKey: s.ka, toPt: s.a });
    }

    const used = new Uint8Array(segs.length);
    const lines: Array<Array<[number, number]>> = [];
    for (let i = 0; i < segs.length; i++) {
      if (used[i]) continue;
      used[i] = 1;
      const line: Array<[number, number]> = [segs[i].a, segs[i].b];

      let curKey = segs[i].kb;
      while (true) {
        const nexts = adj.get(curKey);
        let moved = false;
        if (nexts) {
          for (let j = 0; j < nexts.length; j++) {
            const n = nexts[j];
            if (!used[n.idx]) {
              used[n.idx] = 1;
              line.push(n.toPt);
              curKey = n.endKey;
              moved = true;
              break;
            }
          }
        }
        if (!moved) break;
      }

      curKey = segs[i].ka;
      const prefix: Array<[number, number]> = [];
      while (true) {
        const nexts = adj.get(curKey);
        let moved = false;
        if (nexts) {
          for (let j = 0; j < nexts.length; j++) {
            const n = nexts[j];
            if (!used[n.idx]) {
              used[n.idx] = 1;
              prefix.push(n.toPt);
              curKey = n.endKey;
              moved = true;
              break;
            }
          }
        }
        if (!moved) break;
      }

      const finishedLine = prefix.length > 0 ? [...prefix.reverse(), ...line] : line;
      if (idB === null && finishedLine.length >= 3) {
        const first = finishedLine[0];
        const last = finishedLine[finishedLine.length - 1];
        const isClosedLoop =
          Math.abs(first[0] - last[0]) < 0.002 && Math.abs(first[1] - last[1]) < 0.002;
        if (isClosedLoop) {
          let minLat = Infinity;
          let maxLat = -Infinity;
          let minLng = Infinity;
          let maxLng = -Infinity;
          for (let k = 0; k < finishedLine.length; k++) {
            const pt = finishedLine[k];
            if (pt[0] < minLat) minLat = pt[0];
            if (pt[0] > maxLat) maxLat = pt[0];
            if (pt[1] < minLng) minLng = pt[1];
            if (pt[1] > maxLng) maxLng = pt[1];
          }
          if (maxLat - minLat < 0.055 && maxLng - minLng < 0.055) {
            continue;
          }
        }
      }
      lines.push(finishedLine);
    }

    if (lines.length > 0) {
      arcs.push({ idA, idB, lines });
    }
  }

  return arcs;
}

let cachedAlertBoundaryArcs: AlertBoundaryArc[] | null = null;

export function getAlertBoundaryArcs(): AlertBoundaryArc[] {
  if (!cachedAlertBoundaryArcs) {
    cachedAlertBoundaryArcs = [
      ...buildStitchedBoundaryArcs(ukraineDisplayRaionsGeoJson, indexedDisplayRaions),
      ...buildStitchedBoundaryArcs(russiaRegionsGeoJson, indexedRussiaRegions),
    ];
  }
  return cachedAlertBoundaryArcs;
}
