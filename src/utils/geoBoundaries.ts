import type { Feature, FeatureCollection, GeoJsonProperties, MultiPolygon, Polygon, Position } from 'geojson';
import { feature } from 'topojson-client';
import type { Topology, GeometryCollection } from 'topojson-specification';
import countriesTopoJson from 'world-atlas/countries-10m.json';
import rawOblastsData from '../data/ukraineOblasts.json';

export type TerritoryCode = 'UA' | 'RU';

type CountryGeometry = Polygon | MultiPolygon;

interface IndexedPolygon {
  rings: Position[][];
  minLng: number;
  maxLng: number;
  minLat: number;
  maxLat: number;
}

const UKRAINE_ISO = '804';
const RUSSIA_ISO = '643';

function normalizeRing(ring: Position[]): Position[] {
  let minLng = Infinity;
  let maxLng = -Infinity;
  for (const pt of ring) {
    if (pt[0] < minLng) minLng = pt[0];
    if (pt[0] > maxLng) maxLng = pt[0];
  }
  if (maxLng - minLng > 180) {
    return ring.map(([lng, lat]) => [lng < 0 ? lng + 360 : lng, lat]);
  }
  return ring;
}

function normalizeGeometry(geom: CountryGeometry): MultiPolygon {
  const rawPolys = geom.type === 'Polygon' ? [geom.coordinates] : geom.coordinates;
  const normalizedPolys = rawPolys.map((rings) => rings.map((ring) => normalizeRing(ring)));
  return {
    type: 'MultiPolygon',
    coordinates: normalizedPolys,
  };
}

function buildIndexedPolygons(mp: MultiPolygon): IndexedPolygon[] {
  return mp.coordinates.map((rings) => {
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
    return { rings, minLng, maxLng, minLat, maxLat };
  });
}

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

function pointInIndexedPolygons(lat: number, lng: number, polys: IndexedPolygon[]): boolean {
  const candidates = [lng, lng + 360, lng - 360];
  for (const poly of polys) {
    if (lat < poly.minLat || lat > poly.maxLat) continue;
    for (const testLng of candidates) {
      if (testLng < poly.minLng || testLng > poly.maxLng) continue;
      if (pointInRing(testLng, lat, poly.rings[0])) {
        let inHole = false;
        for (let h = 1; h < poly.rings.length; h++) {
          if (pointInRing(testLng, lat, poly.rings[h])) {
            inHole = true;
            break;
          }
        }
        if (!inHole) return true;
      }
    }
  }
  return false;
}

const topology = countriesTopoJson as unknown as Topology<{
  countries: GeometryCollection<GeoJsonProperties>;
}>;
const countriesFeatureCollection = feature(topology, topology.objects.countries);

const rawUkraine = countriesFeatureCollection.features.find((f) => String(f.id) === UKRAINE_ISO);
const rawRussia = countriesFeatureCollection.features.find((f) => String(f.id) === RUSSIA_ISO);

const rawUkraineGeom: MultiPolygon = rawUkraine
  ? normalizeGeometry(rawUkraine.geometry as CountryGeometry)
  : { type: 'MultiPolygon', coordinates: [] };

const rawRussiaGeom: MultiPolygon = rawRussia
  ? normalizeGeometry(rawRussia.geometry as CountryGeometry)
  : { type: 'MultiPolygon', coordinates: [] };

function isCrimeaRing(outer: Position[] | undefined): boolean {
  if (!outer || outer.length === 0) return false;
  let minLng = Infinity;
  let maxLng = -Infinity;
  let minLat = Infinity;
  let maxLat = -Infinity;
  for (const [lng, lat] of outer) {
    if (lng < minLng) minLng = lng;
    if (lng > maxLng) maxLng = lng;
    if (lat < minLat) minLat = lat;
    if (lat > maxLat) maxLat = lat;
  }
  return minLng >= 32 && maxLng <= 37 && minLat >= 44 && maxLat <= 46.5;
}

const crimeaPolysFromWorld: Position[][][] = rawRussiaGeom.coordinates.filter((rings) =>
  isCrimeaRing(rings[0]),
);

const crimeaOblastsPolys: Position[][][] = (
  rawOblastsData as {
    features: Array<{
      properties?: { name?: string };
      geometry?: CountryGeometry;
    }>;
  }
).features
  .filter(
    (f) =>
      f.properties?.name === 'Автономна Республіка Крим' ||
      f.properties?.name === 'Севастополь',
  )
  .flatMap((f) => (f.geometry ? normalizeGeometry(f.geometry).coordinates : []));

const ukraineGeom: MultiPolygon = {
  type: 'MultiPolygon',
  coordinates: [...rawUkraineGeom.coordinates, ...crimeaPolysFromWorld],
};

const russiaGeom: MultiPolygon = {
  type: 'MultiPolygon',
  coordinates: rawRussiaGeom.coordinates.filter((rings) => !isCrimeaRing(rings[0])),
};

function extractUaRuBorderFromUkraine10m(outerRing: Position[]): Position[] {
  if (outerRing.length < 4) return [];
  const findNearestIdx = (tLng: number, tLat: number) => {
    let best = 0;
    let bestD = Infinity;
    for (let i = 0; i < outerRing.length; i++) {
      const d = Math.hypot(outerRing[i][0] - tLng, outerRing[i][1] - tLat);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    return best;
  };
  const iTripoint = findNearestIdx(31.782, 52.112);
  const iAzov = findNearestIdx(38.23, 47.119);
  const n = outerRing.length;
  const forward: Position[] = [];
  for (let i = iTripoint; ; i = (i + 1) % n) {
    forward.push(outerRing[i]);
    if (i === iAzov || forward.length > n) break;
  }
  const backward: Position[] = [];
  for (let i = iTripoint; ; i = (i - 1 + n) % n) {
    backward.push(outerRing[i]);
    if (i === iAzov || backward.length > n) break;
  }
  return forward.length <= backward.length ? forward : backward;
}

export const uaRu10mBorderCoords: Position[] = extractUaRuBorderFromUkraine10m(
  rawUkraineGeom.coordinates[0]?.[0] ?? [],
);

function buildPolygonSpatialGrid(polys: IndexedPolygon[]): Map<number, IndexedPolygon[]> {
  const grid = new Map<number, IndexedPolygon[]>();
  for (const poly of polys) {
    const minLatCell = Math.max(-45, Math.floor(poly.minLat * 0.5));
    const maxLatCell = Math.min(45, Math.floor(poly.maxLat * 0.5));
    const minLngCell = Math.floor(poly.minLng * 0.5);
    const maxLngCell = Math.min(minLngCell + 180, Math.floor(poly.maxLng * 0.5));
    for (let cy = minLatCell; cy <= maxLatCell; cy++) {
      for (let cxRaw = minLngCell; cxRaw <= maxLngCell; cxRaw++) {
        const cx = ((((cxRaw + 90) % 180) + 180) % 180) - 90;
        const key = (cy + 90) * 256 + (cx + 90);
        let bucket = grid.get(key);
        if (!bucket) {
          bucket = [];
          grid.set(key, bucket);
        }
        if (bucket[bucket.length - 1] !== poly) {
          bucket.push(poly);
        }
      }
    }
  }
  return grid;
}

function queryPolygonSpatialGrid(
  lat: number,
  lng: number,
  grid: Map<number, IndexedPolygon[]>,
): boolean {
  const normLng = ((((lng + 180) % 360) + 360) % 360) - 180;
  const cy = Math.floor(lat * 0.5);
  const cx = Math.floor(normLng * 0.5);
  const key = (cy + 90) * 256 + (cx + 90);
  const bucket = grid.get(key);
  if (!bucket) return false;
  return pointInIndexedPolygons(lat, lng, bucket);
}

const thirdCountryPolygons: IndexedPolygon[] = [];
for (const feat of countriesFeatureCollection.features) {
  const idStr = String(feat.id);
  if (idStr === UKRAINE_ISO || idStr === RUSSIA_ISO) continue;
  const geom = feat.geometry;
  if (!geom || (geom.type !== 'Polygon' && geom.type !== 'MultiPolygon')) continue;
  const norm = normalizeGeometry(geom);
  thirdCountryPolygons.push(...buildIndexedPolygons(norm));
}

const ukraineIndexed = buildIndexedPolygons({
  type: 'MultiPolygon',
  coordinates: [...ukraineGeom.coordinates, ...crimeaOblastsPolys],
});
const russiaIndexed = buildIndexedPolygons(russiaGeom);

const ukraineGrid = buildPolygonSpatialGrid(ukraineIndexed);
const russiaGrid = buildPolygonSpatialGrid(russiaIndexed);
const thirdCountryGrid = buildPolygonSpatialGrid(thirdCountryPolygons);

export const ukraineGeoJson: Feature<MultiPolygon> = {
  type: 'Feature',
  properties: { code: 'UA', name: 'Украина' },
  geometry: ukraineGeom,
};

export const russiaGeoJson: Feature<MultiPolygon> = {
  type: 'Feature',
  properties: { code: 'RU', name: 'Россия' },
  geometry: russiaGeom,
};

/**
 * Inverse world mask polygon with holes punched out for Ukraine & Russia
 * so all surrounding territory is subtly dimmed on the satellite map.
 */
const worldOuterRing: Position[] = [
  [-360, -85],
  [540, -85],
  [540, 85],
  [-360, 85],
  [-360, -85],
];

const allowedOuterHoles: Position[][] = [
  ...ukraineGeom.coordinates.map((poly) => poly[0]),
  ...russiaGeom.coordinates.map((poly) => poly[0]),
];

export const inverseMaskGeoJson: Feature<Polygon> = {
  type: 'Feature',
  properties: { name: 'Restricted Airspace Mask' },
  geometry: {
    type: 'Polygon',
    coordinates: [worldOuterRing, ...allowedOuterHoles],
  },
};

export const thirdCountriesGeoJson: FeatureCollection<MultiPolygon> = {
  type: 'FeatureCollection',
  features: countriesFeatureCollection.features
    .filter((f) => {
      const idStr = String(f.id);
      return (
        idStr !== UKRAINE_ISO &&
        idStr !== RUSSIA_ISO &&
        idStr !== '010' && // Antarctica
        Boolean(f.geometry) &&
        (f.geometry.type === 'Polygon' || f.geometry.type === 'MultiPolygon')
      );
    })
    .map((f) => ({
      type: 'Feature',
      properties: f.properties ?? {},
      geometry: normalizeGeometry(f.geometry as CountryGeometry),
    })),
};

function polygonTouchesTheater(mp: MultiPolygon): boolean {
  for (const poly of mp.coordinates) {
    const outer = poly[0];
    if (!outer) continue;
    for (let i = 0; i < outer.length; i += Math.max(1, Math.floor(outer.length / 24))) {
      const [lng, lat] = outer[i];
      if (lng >= -18 && lng <= 115 && lat >= 26 && lat <= 80) {
        return true;
      }
    }
  }
  return false;
}

/** Pre-filtered neighbor polygons near Europe / Russia theater so map zoom doesn't re-render distant continents */
export const theaterNeighborGeoJson: FeatureCollection<MultiPolygon> = {
  type: 'FeatureCollection',
  features: thirdCountriesGeoJson.features.filter((f) => polygonTouchesTheater(f.geometry)),
};

const allowedTilePolys: IndexedPolygon[] = [
  ...buildIndexedPolygons(ukraineGeom),
  ...buildIndexedPolygons(russiaGeom),
];

const boundaryEdgeCells = new Set<number>();
for (const poly of allowedTilePolys) {
  for (const ring of poly.rings) {
    for (let i = 0; i < ring.length - 1; i++) {
      const x0 = ring[i][0];
      const y0 = ring[i][1];
      const x1 = ring[i + 1][0];
      const y1 = ring[i + 1][1];
      if (Math.abs(x1 - x0) > 180) continue;
      const minCy = Math.max(-180, Math.floor(Math.min(y0, y1) * 2));
      const maxCy = Math.min(180, Math.floor(Math.max(y0, y1) * 2));
      const minCx = Math.floor(Math.min(x0, x1) * 2);
      const maxCx = Math.floor(Math.max(x0, x1) * 2);
      for (let cy = minCy; cy <= maxCy; cy++) {
        for (let cxRaw = minCx; cxRaw <= maxCx; cxRaw++) {
          const cx = ((cxRaw % 720) + 720) % 720;
          boundaryEdgeCells.add((cy + 180) * 1024 + cx);
        }
      }
    }
  }
}

function tileHasAllowedBoundaryEdge(
  west: number,
  south: number,
  east: number,
  north: number,
): boolean {
  const minCy = Math.max(-180, Math.floor(south * 2));
  const maxCy = Math.min(180, Math.floor(north * 2));
  const minCx = Math.floor(west * 2);
  const maxCx = Math.floor(east * 2);
  for (let cy = minCy; cy <= maxCy; cy++) {
    for (let cxRaw = minCx; cxRaw <= maxCx; cxRaw++) {
      const cx = ((cxRaw % 720) + 720) % 720;
      if (boundaryEdgeCells.has((cy + 180) * 1024 + cx)) {
        return true;
      }
    }
  }
  return false;
}

function clipRingToRect(
  ring: Position[],
  minX: number,
  minY: number,
  maxX: number,
  maxY: number,
  lngShift = 0,
): Position[] {
  const len = ring.length;
  if (len < 3) return [];
  const end =
    ring[0][0] === ring[len - 1][0] && ring[0][1] === ring[len - 1][1] ? len - 1 : len;
  let pts: Position[] = new Array(end);
  for (let i = 0; i < end; i++) {
    pts[i] = [ring[i][0] + lngShift, ring[i][1]];
  }

  const clipSide = (
    input: Position[],
    isInside: (p: Position) => boolean,
    intersect: (a: Position, b: Position) => Position,
  ): Position[] => {
    if (input.length === 0) return [];
    const output: Position[] = [];
    let prev = input[input.length - 1];
    let prevIn = isInside(prev);
    for (let i = 0; i < input.length; i++) {
      const curr = input[i];
      const currIn = isInside(curr);
      if (currIn) {
        if (!prevIn) output.push(intersect(prev, curr));
        output.push(curr);
      } else if (prevIn) {
        output.push(intersect(prev, curr));
      }
      prev = curr;
      prevIn = currIn;
    }
    return output;
  };

  pts = clipSide(
    pts,
    (p) => p[0] >= minX,
    (a, b) => {
      const t = (minX - a[0]) / (b[0] - a[0] || 1e-12);
      return [minX, a[1] + t * (b[1] - a[1])];
    },
  );
  pts = clipSide(
    pts,
    (p) => p[0] <= maxX,
    (a, b) => {
      const t = (maxX - a[0]) / (b[0] - a[0] || 1e-12);
      return [maxX, a[1] + t * (b[1] - a[1])];
    },
  );
  pts = clipSide(
    pts,
    (p) => p[1] >= minY,
    (a, b) => {
      const t = (minY - a[1]) / (b[1] - a[1] || 1e-12);
      return [a[0] + t * (b[0] - a[0]), minY];
    },
  );
  pts = clipSide(
    pts,
    (p) => p[1] <= maxY,
    (a, b) => {
      const t = (maxY - a[1]) / (b[1] - a[1] || 1e-12);
      return [a[0] + t * (b[0] - a[0]), maxY];
    },
  );

  return pts.length >= 3 ? pts : [];
}

const TILE_CLIP_CACHE_MAX = 1800;
const tileClipPolygonCache = new Map<string, Position[][][] | 'all' | 'none'>();

/**
 * Returns strict Web Mercator tile clipping geometry for Ukraine & Russia only,
 * returning 'none' outside (skipping tile load/draw completely), 'all' deep inside,
 * or exact clipped border polygons along state boundaries.
 */
export function getAllowedTileClipPolygons(
  z: number,
  x: number,
  y: number,
): Position[][][] | 'all' | 'none' {
  const cacheKey = `${z}:${x}:${y}`;
  const cached = tileClipPolygonCache.get(cacheKey);
  if (cached !== undefined) {
    return cached;
  }

  const saveCache = (val: Position[][][] | 'all' | 'none') => {
    if (tileClipPolygonCache.size >= TILE_CLIP_CACHE_MAX) {
      const oldest = tileClipPolygonCache.keys().next().value;
      if (oldest !== undefined) tileClipPolygonCache.delete(oldest);
    }
    tileClipPolygonCache.set(cacheKey, val);
    return val;
  };

  const n = Math.pow(2, z);
  const west = (x / n) * 360 - 180;
  const east = ((x + 1) / n) * 360 - 180;
  const north =
    (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / n))) * 180) / Math.PI;
  const south =
    (Math.atan(Math.sinh(Math.PI * (1 - (2 * (y + 1)) / n))) * 180) / Math.PI;

  const padLng = Math.max(0.06, (east - west) * 0.08);
  const padLat = Math.max(0.04, (north - south) * 0.08);
  const cWest = west - padLng;
  const cEast = east + padLng;
  const cSouth = south - padLat;
  const cNorth = north + padLat;

  // Quick bbox check against Ukraine + Russia polygons
  let anyOverlap = false;
  for (let i = 0; i < allowedTilePolys.length; i++) {
    const p = allowedTilePolys[i];
    if (p.maxLat < cSouth || p.minLat > cNorth) continue;
    if (
      (p.maxLng >= cWest && p.minLng <= cEast) ||
      (p.maxLng > 180 && p.maxLng - 360 >= cWest && p.minLng - 360 <= cEast)
    ) {
      anyOverlap = true;
      break;
    }
  }
  if (!anyOverlap) return saveCache('none');

  // At regional/street zooms, tiles clear of any boundary edge are cleanly 100% inside or 100% outside
  if (z >= 7 && !tileHasAllowedBoundaryEdge(cWest, cSouth, cEast, cNorth)) {
    return saveCache(
      getTerritoryAt((south + north) * 0.5, (west + east) * 0.5) !== null ? 'all' : 'none',
    );
  }

  const result: Position[][][] = [];
  for (let i = 0; i < allowedTilePolys.length; i++) {
    const p = allowedTilePolys[i];
    if (p.maxLat < cSouth || p.minLat > cNorth) continue;

    const shifts: number[] = [];
    if (p.maxLng >= cWest && p.minLng <= cEast) shifts.push(0);
    if (p.maxLng > 180 && p.maxLng - 360 >= cWest && p.minLng - 360 <= cEast) shifts.push(-360);

    for (const shift of shifts) {
      const clippedOuter = clipRingToRect(p.rings[0], cWest, cSouth, cEast, cNorth, shift);
      if (clippedOuter.length < 3) continue;
      const rings: Position[][] = [clippedOuter];
      for (let h = 1; h < p.rings.length; h++) {
        const clippedHole = clipRingToRect(p.rings[h], cWest, cSouth, cEast, cNorth, shift);
        if (clippedHole.length >= 3) rings.push(clippedHole);
      }
      result.push(rings);
    }
  }

  return saveCache(result.length > 0 ? result : 'none');
}

export function getTerritoryAt(lat: number, lng: number): TerritoryCode | null {
  if (queryPolygonSpatialGrid(lat, lng, ukraineGrid)) {
    return 'UA';
  }
  if (queryPolygonSpatialGrid(lat, lng, russiaGrid)) {
    return 'RU';
  }
  return null;
}

export function isInsideThirdCountry(lat: number, lng: number): boolean {
  return queryPolygonSpatialGrid(lat, lng, thirdCountryGrid);
}

export function isBlackOrAzovSeaPoint(lat: number, lng: number): boolean {
  // Bound strictly within open Black Sea & Sea of Azov, outside UA/RU land and third-country coasts/waters
  if (lat < 42.15 || lat > 47.25 || lng < 29.15 || lng > 40.35) return false;
  if (lat < 42.6 && lng > 37.5) return false; // Georgian / SE Turkish coastal corridor
  if (lat < 44.8 && lng < 29.45) return false; // Romanian / Bulgarian coastal waters
  if (getTerritoryAt(lat, lng) !== null || isInsideThirdCountry(lat, lng)) return false;
  return true;
}

/**
 * Ensures launcher is strictly within Ukraine, Russia, or Black/Azov Sea,
 * target is within Ukraine or Russia, and the flight corridor never crosses third countries.
 */
export function isFlightPathAllowed(
  startLat: number,
  startLng: number,
  endLat: number,
  endLng: number,
): { allowed: boolean; reason?: string } {
  const startTerritory = getTerritoryAt(startLat, startLng);
  const startInSea = !startTerritory && isBlackOrAzovSeaPoint(startLat, startLng);
  if (!startTerritory && !startInSea) {
    return { allowed: false, reason: 'Пусковая установка должна быть в Украине, России или в море' };
  }
  const endTerritory = getTerritoryAt(endLat, endLng);
  if (!endTerritory) {
    return { allowed: false, reason: 'Цель должна находиться в Украине или России' };
  }

  const distKm = haversineDistanceKm(startLat, startLng, endLat, endLng);
  const steps = Math.max(18, Math.min(180, Math.ceil(distKm / 32)));

  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const pt = interpolatePath(startLat, startLng, endLat, endLng, t);
    const territory = getTerritoryAt(pt.lat, pt.lng);
    if (territory || isBlackOrAzovSeaPoint(pt.lat, pt.lng)) continue;

    if (isInsideThirdCountry(pt.lat, pt.lng)) {
      return {
        allowed: false,
        reason: 'Маршрут проходит над территорией другой страны — выберите цель в пределах UA / RU',
      };
    }

    const nearAllowed =
      getTerritoryAt(pt.lat + 0.55, pt.lng) !== null ||
      getTerritoryAt(pt.lat - 0.55, pt.lng) !== null ||
      getTerritoryAt(pt.lat, pt.lng + 0.85) !== null ||
      getTerritoryAt(pt.lat, pt.lng - 0.85) !== null;

    if (!nearAllowed) {
      return {
        allowed: false,
        reason: 'Маршрут выходит за пределы воздушного пространства Украины и России',
      };
    }
  }

  return { allowed: true };
}

/**
 * Checks whether a straight segment stays strictly on the given `territory`
 * (or Black/Azov Sea) without crossing into the opposing territory or third countries.
 */
export function isFlightPathInTerritory(
  startLat: number,
  startLng: number,
  endLat: number,
  endLng: number,
  territory: TerritoryCode,
): boolean {
  const other: TerritoryCode = territory === 'RU' ? 'UA' : 'RU';
  const distKm = haversineDistanceKm(startLat, startLng, endLat, endLng);
  const steps = Math.max(18, Math.min(180, Math.ceil(distKm / 20)));

  for (let i = 0; i <= steps; i++) {
    const pt = interpolatePath(startLat, startLng, endLat, endLng, i / steps);
    const ter = getTerritoryAt(pt.lat, pt.lng);
    if (ter === territory) continue;
    if (ter === other || isInsideThirdCountry(pt.lat, pt.lng)) return false;
    if (isBlackOrAzovSeaPoint(pt.lat, pt.lng)) continue;
    const nearAllowed =
      getTerritoryAt(pt.lat + 0.35, pt.lng) === territory ||
      getTerritoryAt(pt.lat - 0.35, pt.lng) === territory ||
      getTerritoryAt(pt.lat, pt.lng + 0.55) === territory ||
      getTerritoryAt(pt.lat, pt.lng - 0.55) === territory;
    if (!nearAllowed) return false;
  }
  return true;
}

interface CorridorNode {
  lat: number;
  lng: number;
}

const RAW_CORRIDOR_WAYPOINTS: CorridorNode[] = [
  // Ukraine interior & border-hugging corridor
  { lat: 50.45, lng: 30.52 }, // Kyiv
  { lat: 51.49, lng: 31.29 }, // Chernihiv
  { lat: 51.87, lng: 33.49 }, // Shostka
  { lat: 51.68, lng: 33.92 }, // Glukhiv
  { lat: 51.24, lng: 33.21 }, // Konotop
  { lat: 50.91, lng: 34.80 }, // Sumy
  { lat: 50.74, lng: 33.48 }, // Romny
  { lat: 50.59, lng: 32.39 }, // Pryluky
  { lat: 49.99, lng: 36.23 }, // Kharkiv
  { lat: 49.37, lng: 35.46 }, // Krasnohrad
  { lat: 48.89, lng: 36.32 }, // Lozova
  { lat: 48.53, lng: 35.87 }, // Pavlohrad
  { lat: 48.28, lng: 37.18 }, // Pokrovsk
  { lat: 48.74, lng: 37.58 }, // Kramatorsk
  { lat: 48.46, lng: 35.04 }, // Dnipro
  { lat: 47.84, lng: 35.14 }, // Zaporizhzhia
  { lat: 49.59, lng: 34.55 }, // Poltava
  { lat: 49.44, lng: 32.06 }, // Cherkasy
  { lat: 50.25, lng: 28.66 }, // Zhytomyr
  { lat: 49.23, lng: 28.47 }, // Vinnytsia
  { lat: 48.51, lng: 32.26 }, // Kropyvnytskyi
  { lat: 46.97, lng: 32.00 }, // Mykolaiv
  { lat: 46.48, lng: 30.72 }, // Odesa
  { lat: 45.35, lng: 28.84 }, // Izmail
  { lat: 49.42, lng: 26.99 }, // Khmelnytskyi
  { lat: 50.62, lng: 26.25 }, // Rivne
  { lat: 50.75, lng: 25.33 }, // Lutsk
  { lat: 49.84, lng: 24.03 }, // Lviv
  { lat: 49.55, lng: 25.59 }, // Ternopil
  { lat: 48.29, lng: 25.93 }, // Chernivtsi
  { lat: 48.62, lng: 22.30 }, // Uzhhorod
  // Crimea & Black Sea / Sea of Azov safe corridors
  { lat: 45.71, lng: 34.39 }, // Dzhankoy
  { lat: 44.95, lng: 34.10 }, // Simferopol
  { lat: 45.36, lng: 36.47 }, // Kerch
  { lat: 45.25, lng: 30.60 },
  { lat: 44.75, lng: 32.60 },
  { lat: 44.35, lng: 36.20 },
  { lat: 46.20, lng: 36.80 },
  { lat: 45.30, lng: 35.80 },
  // Russian border-hugging corridor (RU side of UA-RU border)
  { lat: 52.38, lng: 32.19 }, // Klimovo
  { lat: 52.53, lng: 33.48 }, // Trubchevsk
  { lat: 52.15, lng: 34.49 }, // Sevsk
  { lat: 51.57, lng: 34.68 }, // Rylsk
  { lat: 51.73, lng: 36.19 }, // Kursk
  { lat: 51.21, lng: 36.28 }, // Oboyan
  { lat: 50.79, lng: 36.68 }, // Korocha
  { lat: 51.30, lng: 37.84 }, // Stary Oskol
  { lat: 50.63, lng: 38.69 }, // Alekseyevka
  { lat: 50.21, lng: 38.10 }, // Valuyki
  { lat: 50.20, lng: 39.57 }, // Rossosh
  { lat: 49.94, lng: 40.55 }, // Boguchar
  { lat: 48.92, lng: 40.39 }, // Millerovo
  { lat: 48.32, lng: 40.26 }, // Kamensk-Shakhtinsky
  { lat: 47.76, lng: 39.94 }, // Novoshakhtinsk
  { lat: 47.24, lng: 38.89 }, // Taganrog
  { lat: 46.71, lng: 38.27 }, // Yeisk
  { lat: 45.27, lng: 37.38 }, // Temryuk
  // Western, Southern & Volga Russia
  { lat: 53.95, lng: 32.86 }, // Roslavl
  { lat: 52.97, lng: 36.07 }, // Orel
  { lat: 47.24, lng: 39.70 }, // Rostov
  { lat: 45.04, lng: 38.98 }, // Krasnodar
  { lat: 45.04, lng: 41.97 }, // Stavropol
  { lat: 48.71, lng: 44.51 }, // Volgograd
  { lat: 51.67, lng: 39.18 }, // Voronezh
  { lat: 53.24, lng: 34.36 }, // Bryansk
  { lat: 54.78, lng: 32.05 }, // Smolensk
  { lat: 55.75, lng: 37.62 }, // Moscow
  { lat: 59.93, lng: 30.33 }, // St. Petersburg
  { lat: 51.53, lng: 46.03 }, // Saratov
  { lat: 55.79, lng: 49.12 }, // Kazan
  { lat: 53.20, lng: 50.15 }, // Samara
  { lat: 54.73, lng: 55.97 }, // Ufa
  { lat: 58.01, lng: 56.25 }, // Perm
  // Urals, Siberia, Yakutia & Russian Far East (north of Kazakhstan / Mongolia / China)
  { lat: 56.84, lng: 60.61 }, // Yekaterinburg
  { lat: 57.15, lng: 65.53 }, // Tyumen
  { lat: 61.25, lng: 73.40 }, // Surgut
  { lat: 56.50, lng: 84.97 }, // Tomsk
  { lat: 56.01, lng: 92.87 }, // Krasnoyarsk
  { lat: 56.15, lng: 101.63 }, // Bratsk
  { lat: 57.85, lng: 114.20 }, // Bodaybo
  { lat: 62.03, lng: 129.73 }, // Yakutsk
  { lat: 58.60, lng: 125.38 }, // Aldan
  { lat: 56.66, lng: 124.71 }, // Neryungri
  { lat: 55.16, lng: 124.72 }, // Tynda
  { lat: 51.13, lng: 133.03 }, // Chegdomyn
  { lat: 50.55, lng: 137.01 }, // Komsomolsk-on-Amur
  { lat: 48.48, lng: 135.07 }, // Khabarovsk
  { lat: 45.93, lng: 133.73 }, // Dalnerechensk
  { lat: 44.60, lng: 132.82 }, // Spassk-Dalny
  { lat: 43.12, lng: 131.89 }, // Vladivostok
  { lat: 59.56, lng: 150.80 }, // Magadan
  { lat: 53.02, lng: 158.65 }, // Petropavlovsk
];

let cachedGraph: {
  nodes: CorridorNode[];
  adj: Array<Array<{ to: number; dist: number }>>;
} | null = null;
const cachedDomesticGraphs: Partial<
  Record<TerritoryCode, { nodes: CorridorNode[]; adj: Array<Array<{ to: number; dist: number }>> }>
> = {};

function getCorridorGraph() {
  if (cachedGraph) return cachedGraph;
  const nodes = RAW_CORRIDOR_WAYPOINTS.filter(
    (n) => getTerritoryAt(n.lat, n.lng) !== null || isBlackOrAzovSeaPoint(n.lat, n.lng),
  );
  const adj: Array<Array<{ to: number; dist: number }>> = nodes.map(() => []);
  for (let i = 0; i < nodes.length; i++) {
    for (let j = i + 1; j < nodes.length; j++) {
      const d = haversineDistanceKm(nodes[i].lat, nodes[i].lng, nodes[j].lat, nodes[j].lng);
      if (d > 2600) continue;
      if (isFlightPathAllowed(nodes[i].lat, nodes[i].lng, nodes[j].lat, nodes[j].lng).allowed) {
        adj[i].push({ to: j, dist: d });
        adj[j].push({ to: i, dist: d });
      }
    }
  }
  cachedGraph = { nodes, adj };
  return cachedGraph;
}

function getDomesticCorridorGraph(territory: TerritoryCode) {
  const cached = cachedDomesticGraphs[territory];
  if (cached) return cached;
  const nodes = RAW_CORRIDOR_WAYPOINTS.filter(
    (n) => getTerritoryAt(n.lat, n.lng) === territory || isBlackOrAzovSeaPoint(n.lat, n.lng),
  );
  const adj: Array<Array<{ to: number; dist: number }>> = nodes.map(() => []);
  for (let i = 0; i < nodes.length; i++) {
    for (let j = i + 1; j < nodes.length; j++) {
      const d = haversineDistanceKm(nodes[i].lat, nodes[i].lng, nodes[j].lat, nodes[j].lng);
      if (d > 2600) continue;
      if (isFlightPathInTerritory(nodes[i].lat, nodes[i].lng, nodes[j].lat, nodes[j].lng, territory)) {
        adj[i].push({ to: j, dist: d });
        adj[j].push({ to: i, dist: d });
      }
    }
  }
  const built = { nodes, adj };
  cachedDomesticGraphs[territory] = built;
  return built;
}

const bypassRouteCache = new Map<string, CorridorNode[] | null>();

function offsetPointPerpKm(
  lat: number,
  lng: number,
  bearingDeg: number,
  distKm: number,
): CorridorNode {
  const rad = (bearingDeg * Math.PI) / 180;
  return {
    lat: lat + (Math.cos(rad) * distKm) / 111.32,
    lng:
      lng +
      (Math.sin(rad) * distKm) / (111.32 * Math.max(0.2, Math.cos((lat * Math.PI) / 180))),
  };
}

function shortcutRoute(pts: CorridorNode[], strictTerritory?: TerritoryCode): CorridorNode[] {
  if (pts.length <= 2) return pts;
  const canJump = (a: CorridorNode, b: CorridorNode) =>
    strictTerritory
      ? isFlightPathInTerritory(a.lat, a.lng, b.lat, b.lng, strictTerritory)
      : isFlightPathAllowed(a.lat, a.lng, b.lat, b.lng).allowed;
  const out: CorridorNode[] = [pts[0]];
  let i = 0;
  while (i < pts.length - 1) {
    let nextIdx = i + 1;
    for (let j = pts.length - 1; j > i + 1; j--) {
      if (canJump(pts[i], pts[j])) {
        nextIdx = j;
        break;
      }
    }
    out.push(pts[nextIdx]);
    i = nextIdx;
  }
  return out;
}

/**
 * Resolves a route staying strictly inside `territory` (or Black/Azov Sea), routing along
 * the border rather than crossing into the opposite country when both endpoints are domestic.
 */
export function resolveDomesticBypassRoute(
  startLat: number,
  startLng: number,
  endLat: number,
  endLng: number,
  territory: TerritoryCode,
): CorridorNode[] | null {
  if (isFlightPathInTerritory(startLat, startLng, endLat, endLng, territory)) {
    return [
      { lat: startLat, lng: startLng },
      { lat: endLat, lng: endLng },
    ];
  }
  const cacheKey = `dom:${territory}:${startLat.toFixed(2)},${startLng.toFixed(2)}>${endLat.toFixed(2)},${endLng.toFixed(2)}`;
  if (bypassRouteCache.has(cacheKey)) {
    const hit = bypassRouteCache.get(cacheKey);
    return hit ? hit.map((p) => ({ ...p })) : null;
  }

  const start: CorridorNode = { lat: startLat, lng: startLng };
  const end: CorridorNode = { lat: endLat, lng: endLng };
  const baseHeading = computeBearingDeg(startLat, startLng, endLat, endLng);
  const directKm = haversineDistanceKm(startLat, startLng, endLat, endLng);

  if (directKm <= 2200) {
    const offsetsKm = [35, 70, 120, 185, 270, 380].filter((o) => o <= Math.max(140, directKm * 0.85));
    for (const offsetKm of offsetsKm) {
      for (const side of [-1, 1]) {
        for (const t of [0.5, 0.35, 0.65]) {
          const base = interpolatePath(startLat, startLng, endLat, endLng, t);
          const mid = offsetPointPerpKm(
            base.lat,
            base.lng,
            (baseHeading + side * 90 + 360) % 360,
            offsetKm,
          );
          if (
            isFlightPathInTerritory(startLat, startLng, mid.lat, mid.lng, territory) &&
            isFlightPathInTerritory(mid.lat, mid.lng, endLat, endLng, territory)
          ) {
            const res = [start, mid, end];
            if (bypassRouteCache.size > 300) bypassRouteCache.clear();
            bypassRouteCache.set(cacheKey, res);
            return res.map((p) => ({ ...p }));
          }
        }
      }
    }
  }

  const { nodes, adj } = getDomesticCorridorGraph(territory);
  const n = nodes.length;
  const START_IDX = n;
  const END_IDX = n + 1;

  const startSorted = nodes
    .map((node, idx) => ({
      idx,
      dist: haversineDistanceKm(startLat, startLng, node.lat, node.lng),
    }))
    .sort((a, b) => a.dist - b.dist);
  const endSorted = nodes
    .map((node, idx) => ({
      idx,
      dist: haversineDistanceKm(endLat, endLng, node.lat, node.lng),
    }))
    .sort((a, b) => a.dist - b.dist);

  const startEdges: Array<{ to: number; dist: number }> = [];
  for (const cand of startSorted) {
    if (startEdges.length >= 12) break;
    if (isFlightPathInTerritory(startLat, startLng, nodes[cand.idx].lat, nodes[cand.idx].lng, territory)) {
      startEdges.push({ to: cand.idx, dist: cand.dist });
    }
  }

  const endVisible = new Map<number, number>();
  for (const cand of endSorted) {
    if (endVisible.size >= 12) break;
    if (isFlightPathInTerritory(nodes[cand.idx].lat, nodes[cand.idx].lng, endLat, endLng, territory)) {
      endVisible.set(cand.idx, cand.dist);
    }
  }

  let result: CorridorNode[] | null = null;
  if (startEdges.length > 0 && endVisible.size > 0) {
    const dist = new Array<number>(n + 2).fill(Infinity);
    const prev = new Array<number>(n + 2).fill(-1);
    const visited = new Array<boolean>(n + 2).fill(false);
    dist[START_IDX] = 0;

    for (let iter = 0; iter < n + 2; iter++) {
      let u = -1;
      let best = Infinity;
      for (let i = 0; i < n + 2; i++) {
        if (!visited[i] && dist[i] < best) {
          best = dist[i];
          u = i;
        }
      }
      if (u === -1 || u === END_IDX || !Number.isFinite(best)) break;
      visited[u] = true;

      if (u === START_IDX) {
        for (const e of startEdges) {
          if (best + e.dist < dist[e.to]) {
            dist[e.to] = best + e.dist;
            prev[e.to] = START_IDX;
          }
        }
      } else {
        for (const e of adj[u]) {
          if (best + e.dist < dist[e.to]) {
            dist[e.to] = best + e.dist;
            prev[e.to] = u;
          }
        }
        const toEndDist = endVisible.get(u);
        if (toEndDist !== undefined && best + toEndDist < dist[END_IDX]) {
          dist[END_IDX] = best + toEndDist;
          prev[END_IDX] = u;
        }
      }
    }

    if (Number.isFinite(dist[END_IDX])) {
      const revIdx: number[] = [];
      let cur = END_IDX;
      while (cur !== -1 && cur !== START_IDX) {
        if (cur < n) revIdx.push(cur);
        cur = prev[cur];
      }
      revIdx.reverse();
      const rawRoute = [start, ...revIdx.map((idx) => nodes[idx]), end];
      result = shortcutRoute(rawRoute, territory);
    }
  }

  if (bypassRouteCache.size > 300) bypassRouteCache.clear();
  bypassRouteCache.set(cacheKey, result);
  return result ? result.map((p) => ({ ...p })) : null;
}

/**
 * Resolves a valid flight path between `start` and `end`. If the straight chord crosses
 * another country (e.g. Belarus, Moldova, Kazakhstan, Mongolia, China) while both endpoints
 * lie inside UA/RU/Black Sea, automatically computes a bypass route around that country.
 */
export function resolveAirspaceBypassRoute(
  startLat: number,
  startLng: number,
  endLat: number,
  endLng: number,
): CorridorNode[] | null {
  const startOk =
    getTerritoryAt(startLat, startLng) !== null || isBlackOrAzovSeaPoint(startLat, startLng);
  if (!startOk || getTerritoryAt(endLat, endLng) === null) {
    return null;
  }

  if (isFlightPathAllowed(startLat, startLng, endLat, endLng).allowed) {
    return [
      { lat: startLat, lng: startLng },
      { lat: endLat, lng: endLng },
    ];
  }

  const startTer = getTerritoryAt(startLat, startLng);
  const endTer = getTerritoryAt(endLat, endLng);
  if (startTer && startTer === endTer) {
    const dom = resolveDomesticBypassRoute(startLat, startLng, endLat, endLng, startTer);
    if (dom) return dom;
  }

  const cacheKey = `${startLat.toFixed(2)},${startLng.toFixed(2)}>${endLat.toFixed(2)},${endLng.toFixed(2)}`;
  if (bypassRouteCache.has(cacheKey)) {
    const hit = bypassRouteCache.get(cacheKey);
    return hit ? hit.map((p) => ({ ...p })) : null;
  }

  const start: CorridorNode = { lat: startLat, lng: startLng };
  const end: CorridorNode = { lat: endLat, lng: endLng };
  const baseHeading = computeBearingDeg(startLat, startLng, endLat, endLng);
  const directKm = haversineDistanceKm(startLat, startLng, endLat, endLng);

  // 1. Fast single-midpoint perpendicular detour for localized borders (Belarus, Moldova, Caucasus)
  if (directKm <= 2600) {
    const offsetsKm = [55, 110, 185, 280, 420].filter((o) => o <= Math.max(140, directKm * 0.8));
    for (const offsetKm of offsetsKm) {
      for (const side of [-1, 1]) {
        for (const t of [0.5, 0.35, 0.65]) {
          const base = interpolatePath(startLat, startLng, endLat, endLng, t);
          const mid = offsetPointPerpKm(
            base.lat,
            base.lng,
            (baseHeading + side * 90 + 360) % 360,
            offsetKm,
          );
          if (
            isFlightPathAllowed(startLat, startLng, mid.lat, mid.lng).allowed &&
            isFlightPathAllowed(mid.lat, mid.lng, endLat, endLng).allowed
          ) {
            const res = [start, mid, end];
            if (bypassRouteCache.size > 300) bypassRouteCache.clear();
            bypassRouteCache.set(cacheKey, res);
            return res.map((p) => ({ ...p }));
          }
        }
      }
    }
  }

  // 2. Multi-leg corridor graph Dijkstra across UA / Black Sea / Russia
  const { nodes, adj } = getCorridorGraph();
  const n = nodes.length;
  const START_IDX = n;
  const END_IDX = n + 1;

  const startSorted = nodes
    .map((node, idx) => ({
      idx,
      dist: haversineDistanceKm(startLat, startLng, node.lat, node.lng),
    }))
    .sort((a, b) => a.dist - b.dist);
  const endSorted = nodes
    .map((node, idx) => ({
      idx,
      dist: haversineDistanceKm(endLat, endLng, node.lat, node.lng),
    }))
    .sort((a, b) => a.dist - b.dist);

  const startEdges: Array<{ to: number; dist: number }> = [];
  for (const cand of startSorted) {
    if (startEdges.length >= 10) break;
    if (
      isFlightPathAllowed(startLat, startLng, nodes[cand.idx].lat, nodes[cand.idx].lng).allowed
    ) {
      startEdges.push({ to: cand.idx, dist: cand.dist });
    }
  }

  const endVisible = new Map<number, number>();
  for (const cand of endSorted) {
    if (endVisible.size >= 10) break;
    if (isFlightPathAllowed(nodes[cand.idx].lat, nodes[cand.idx].lng, endLat, endLng).allowed) {
      endVisible.set(cand.idx, cand.dist);
    }
  }

  let result: CorridorNode[] | null = null;
  if (startEdges.length > 0 && endVisible.size > 0) {
    const dist = new Array<number>(n + 2).fill(Infinity);
    const prev = new Array<number>(n + 2).fill(-1);
    const visited = new Array<boolean>(n + 2).fill(false);
    dist[START_IDX] = 0;

    for (let iter = 0; iter < n + 2; iter++) {
      let u = -1;
      let best = Infinity;
      for (let i = 0; i < n + 2; i++) {
        if (!visited[i] && dist[i] < best) {
          best = dist[i];
          u = i;
        }
      }
      if (u === -1 || u === END_IDX || !Number.isFinite(best)) break;
      visited[u] = true;

      if (u === START_IDX) {
        for (const e of startEdges) {
          if (best + e.dist < dist[e.to]) {
            dist[e.to] = best + e.dist;
            prev[e.to] = START_IDX;
          }
        }
      } else {
        for (const e of adj[u]) {
          if (best + e.dist < dist[e.to]) {
            dist[e.to] = best + e.dist;
            prev[e.to] = u;
          }
        }
        const toEndDist = endVisible.get(u);
        if (toEndDist !== undefined && best + toEndDist < dist[END_IDX]) {
          dist[END_IDX] = best + toEndDist;
          prev[END_IDX] = u;
        }
      }
    }

    if (Number.isFinite(dist[END_IDX])) {
      const revIdx: number[] = [];
      let cur = END_IDX;
      while (cur !== -1 && cur !== START_IDX) {
        if (cur < n) revIdx.push(cur);
        cur = prev[cur];
      }
      revIdx.reverse();
      const rawRoute = [start, ...revIdx.map((idx) => nodes[idx]), end];
      result = shortcutRoute(rawRoute);
    }
  }

  if (bypassRouteCache.size > 300) bypassRouteCache.clear();
  bypassRouteCache.set(cacheKey, result);
  return result ? result.map((p) => ({ ...p })) : null;
}

export function haversineDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function computeBearingDeg(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const phi1 = (lat1 * Math.PI) / 180;
  const phi2 = (lat2 * Math.PI) / 180;
  const dLambda = ((lng2 - lng1) * Math.PI) / 180;
  const y = Math.sin(dLambda) * Math.cos(phi2);
  const x =
    Math.cos(phi1) * Math.sin(phi2) -
    Math.sin(phi1) * Math.cos(phi2) * Math.cos(dLambda);
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

export function interpolatePath(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
  t: number,
): { lat: number; lng: number } {
  return {
    lat: lat1 + (lat2 - lat1) * t,
    lng: lng1 + (lng2 - lng1) * t,
  };
}
