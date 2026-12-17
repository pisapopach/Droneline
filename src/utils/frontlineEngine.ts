import type { Feature, LineString, MultiPolygon, Polygon, Position } from 'geojson';
import {
  area,
  bbox,
  bboxClip,
  bezierSpline,
  booleanIntersects,
  booleanPointInPolygon,
  buffer,
  centerOfMass,
  cleanCoords,
  difference,
  distance,
  featureCollection,
  intersect,
  length,
  lineString,
  point,
  polygon,
  rewind,
  simplify,
  union,
  unkinkPolygon,
} from '@turf/turf';
import { russiaGeoJson, ukraineGeoJson } from './geoBoundaries';
import {
  deepstateContestedGeoJson,
  uaRuBorderGeoJson,
  unifiedOccupiedGeoJson,
} from './frontline2026';

export type FrontlineFaction = 'blue' | 'red';
export type FrontlineSpeed = 1 | 2 | 5;

/** 360 real seconds (6 real min) at 1x speed = 1 game day (15 real sec = 1 game hour, 0.25s = 1 game minute). */
export const FRONTLINE_SECONDS_PER_GAME_DAY = 360;

export interface FrontlineCityNode {
  name: string;
  lat: number;
  lng: number;
  radiusKm: number;
  weight: number;
}

export interface FrontlineRiverCorridor {
  name: string;
  line: Feature<LineString>;
}

export interface WaveFieldGrid {
  minLng: number;
  minLat: number;
  stepLng: number;
  stepLat: number;
  gw: number;
  gh: number;
  maxDist: number;
  field: Float32Array;
}

export interface ActiveFrontlineWave {
  id: string;
  faction: FrontlineFaction;
  targetDeltaPoly: Feature<Polygon | MultiPolygon>;
  fieldGrid: WaveFieldGrid;
  rearGreyTargetPoly: Feature<Polygon | MultiPolygon> | null;
  rearGreyGrid: WaveFieldGrid | null;
  rearGreyProgress: number; // 0..1 smooth push of trailing Grey Zone beyond targetDeltaPoly
  rearGreyKm2: number;
  rearGreyWidthKm: number;
  greyShare: number; // 0 = enemy only, 0..1 = grey first then enemy, 1 = grey only
  greyProgress: number; // 0..1 leading edge (Grey Zone)
  captureProgress: number; // 0..1 lagging edge (Solid Faction Color)
  terrainSpeedMult: number;
  terrainHint: string | null;
  areaKm2: number;
  deltaEnemyKm2: number;
  deltaGreyKm2: number;
  ageSec: number;
  leadSamplePts: Position[];
}

export interface FrontlineCaptureRecord {
  fillPoly: Feature<Polygon | MultiPolygon>;
  defenderFaction: FrontlineFaction;
  carvedGreyPoly: Feature<Polygon | MultiPolygon> | null;
}

export interface FrontlineCapturedPatch {
  poly: Feature<Polygon | MultiPolygon>;
  capturedAtDay: number;
}

export interface FrontlineStats {
  bluePct: number;
  greyPct: number;
  redPct: number;
  blueKm2: number;
  redKm2: number;
  greyKm2: number;
  ruCapturedKm2: number;
  capturedNetKm2: number;
  activeWavesCount: number;
  activeCauldronsCount: number;
  activeTerrainHint: string | null;
  gameDay: number;
  gameHour: number;
  gameMinute: number;
}

export interface FrontlineCombatEvent {
  id: string;
  kind: 'city_battle' | 'capture';
  message: string;
}

interface PolyRingBox {
  outer: Position[];
  holes: Position[][];
  minLng: number;
  maxLng: number;
  minLat: number;
  maxLat: number;
}

export interface FrontlineState {
  playerFaction: FrontlineFaction;
  greyZoneWidthKm: number;
  bluePoly: Feature<Polygon | MultiPolygon> | null;
  redPoly: Feature<Polygon | MultiPolygon> | null;
  redVisualPoly: Feature<Polygon | MultiPolygon> | null;
  standingGreyPoly: Feature<Polygon | MultiPolygon> | null;
  uaHomePoly: Feature<Polygon | MultiPolygon>;
  ruHomePoly: Feature<Polygon | MultiPolygon>;
  theaterPoly: Feature<Polygon | MultiPolygon>;
  uaFreshPatches: FrontlineCapturedPatch[];
  uaCapturedCyanPoly: Feature<Polygon | MultiPolygon> | null;
  uaLiberatedGreenPoly: Feature<Polygon | MultiPolygon> | null;
  ruCapturedPoly: Feature<Polygon | MultiPolygon> | null;
  blueIndex: PolyRingBox[];
  redIndex: PolyRingBox[];
  greyIndex: PolyRingBox[];
  contactPts: Position[];
  ruBorderPts: Position[];
  blueKm2: number;
  redKm2: number;
  redVisualKm2: number;
  ruCapturedKm2: number;
  standingGreyKm2: number;
  netBlueCapturedKm2: number;
  totalTheaterKm2: number;
  postCaptureRecords: FrontlineCaptureRecord[];
  waves: ActiveFrontlineWave[];
  simTimeSec: number;
  gameDayExact: number;
}

type PolyFeat = Feature<Polygon | MultiPolygon>;

export const FRONTLINE_URBAN_CENTERS: FrontlineCityNode[] = [
  { name: 'Киев', lat: 50.4501, lng: 30.5234, radiusKm: 18, weight: 1 },
  { name: 'Харьков', lat: 49.9935, lng: 36.2304, radiusKm: 16, weight: 1 },
  { name: 'Днепр', lat: 48.4647, lng: 35.0462, radiusKm: 15, weight: 1 },
  { name: 'Запорожье', lat: 47.8388, lng: 35.1396, radiusKm: 13, weight: 1 },
  { name: 'Херсон', lat: 46.6354, lng: 32.6169, radiusKm: 10, weight: 1 },
  { name: 'Николаев', lat: 46.975, lng: 31.9946, radiusKm: 11, weight: 1 },
  { name: 'Одесса', lat: 46.4825, lng: 30.7233, radiusKm: 14, weight: 1 },
  { name: 'Сумы', lat: 50.9077, lng: 34.7981, radiusKm: 10, weight: 1 },
  { name: 'Чернигов', lat: 51.4982, lng: 31.2893, radiusKm: 10, weight: 1 },
  { name: 'Полтава', lat: 49.5883, lng: 34.5514, radiusKm: 11, weight: 1 },
  { name: 'Кривой Рог', lat: 47.9105, lng: 33.3918, radiusKm: 13, weight: 1 },
  { name: 'Донецк', lat: 48.0159, lng: 37.8029, radiusKm: 15, weight: 1 },
  { name: 'Луганск', lat: 48.574, lng: 39.3078, radiusKm: 12, weight: 1 },
  { name: 'Мариуполь', lat: 47.0971, lng: 37.5434, radiusKm: 12, weight: 1 },
  { name: 'Мелитополь', lat: 46.8489, lng: 35.3653, radiusKm: 9, weight: 1 },
  { name: 'Бердянск', lat: 46.7598, lng: 36.7986, radiusKm: 8, weight: 1 },
  { name: 'Покровск', lat: 48.282, lng: 37.181, radiusKm: 9, weight: 1 },
  { name: 'Краматорск', lat: 48.7389, lng: 37.5844, radiusKm: 10, weight: 1 },
  { name: 'Славянск', lat: 48.8531, lng: 37.6056, radiusKm: 9, weight: 1 },
  { name: 'Купянск', lat: 49.7145, lng: 37.6143, radiusKm: 8, weight: 1 },
  { name: 'Изюм', lat: 49.212, lng: 37.256, radiusKm: 8, weight: 1 },
  { name: 'Орехов', lat: 47.567, lng: 35.788, radiusKm: 7, weight: 1 },
  { name: 'Никополь', lat: 47.5772, lng: 34.3965, radiusKm: 8, weight: 1 },
  { name: 'Павлоград', lat: 48.5343, lng: 35.871, radiusKm: 9, weight: 1 },
  { name: 'Симферополь', lat: 44.9521, lng: 34.1024, radiusKm: 11, weight: 1 },
  { name: 'Севастополь', lat: 44.6167, lng: 33.5254, radiusKm: 11, weight: 1 },
  { name: 'Черкассы', lat: 49.4444, lng: 32.0598, radiusKm: 10, weight: 1 },
  { name: 'Кременчуг', lat: 49.0658, lng: 33.41, radiusKm: 10, weight: 1 },
  { name: 'Винница', lat: 49.2331, lng: 28.4682, radiusKm: 11, weight: 1 },
  { name: 'Львов', lat: 49.8397, lng: 24.0297, radiusKm: 14, weight: 1 },
];

export const FRONTLINE_RIVER_CORRIDORS: FrontlineRiverCorridor[] = [
  {
    name: 'Днепр',
    line: lineString([
      [30.58, 51.35],
      [30.52, 50.45],
      [31.46, 49.75],
      [32.06, 49.44],
      [33.41, 49.06],
      [34.61, 48.51],
      [35.05, 48.46],
      [35.14, 47.84],
      [34.4, 47.57],
      [33.43, 46.84],
      [32.62, 46.63],
      [32.28, 46.5],
    ]),
  },
  {
    name: 'Северский Донец',
    line: lineString([
      [36.93, 50.28],
      [36.86, 49.46],
      [37.26, 49.21],
      [37.65, 49.01],
      [38.08, 48.88],
      [38.52, 48.72],
      [39.32, 48.62],
    ]),
  },
  {
    name: 'Южный Буг',
    line: lineString([
      [28.47, 49.23],
      [29.8, 48.62],
      [30.85, 48.04],
      [31.33, 47.56],
      [32.0, 46.97],
    ]),
  },
];

function hasValidRings(feat: PolyFeat | null | undefined): feat is PolyFeat {
  if (!feat || !feat.geometry) return false;
  if (feat.geometry.type === 'Polygon') {
    return feat.geometry.coordinates.length > 0 && feat.geometry.coordinates[0].length >= 4;
  }
  return feat.geometry.coordinates.length > 0;
}

function cleanPolygonRingsSafe(rings: Position[][]): Position[][] | null {
  if (!rings || rings.length === 0 || rings[0].length < 4) return null;
  const cleanedRings: Position[][] = [];
  for (let r = 0; r < rings.length; r++) {
    const ring = rings[r];
    if (!ring || ring.length < 4) continue;
    try {
      const single = cleanCoords(polygon([ring])) as Feature<Polygon>;
      const cr = single.geometry.coordinates[0];
      if (cr && cr.length >= 4 && area(single) >= (r === 0 ? 5000 : 1000)) {
        cleanedRings.push(cr);
      }
    } catch {
      // Drop degenerate collinear ring (sliver/hole collapsing to < 4 vertices)
    }
  }
  if (cleanedRings.length === 0) return null;
  return cleanedRings;
}

function safeCleanPoly(feat: PolyFeat | null | undefined, minAreaM2 = 1e4): PolyFeat | null {
  if (!hasValidRings(feat)) return null;
  try {
    const cleaned = cleanCoords(feat) as PolyFeat;
    const rewound = rewind(cleaned, { reverse: false }) as PolyFeat;
    if (hasValidRings(rewound) && area(rewound) >= minAreaM2) {
      return rewound;
    }
  } catch {
    // Fall through to per-ring repair if a degenerate sliver/hole caused cleanCoords to throw
  }
  try {
    const srcPolys =
      feat.geometry.type === 'Polygon' ? [feat.geometry.coordinates] : feat.geometry.coordinates;
    const repaired: Position[][][] = [];
    for (let i = 0; i < srcPolys.length; i++) {
      const cr = cleanPolygonRingsSafe(srcPolys[i]);
      if (cr) repaired.push(cr);
    }
    if (repaired.length === 0) return null;
    const rebuilt: PolyFeat =
      repaired.length === 1
        ? polygon(repaired[0])
        : {
            type: 'Feature',
            properties: {},
            geometry: { type: 'MultiPolygon', coordinates: repaired },
          };
    const rewound = rewind(rebuilt, { reverse: false }) as PolyFeat;
    if (!hasValidRings(rewound) || area(rewound) < minAreaM2) return null;
    return rewound;
  } catch {
    return null;
  }
}

/**
 * Strips tiny micro-sliver polygon fragments (< 0.35 km²) created by boolean edges
 * so no stray leftover lines or triangles stay behind after capture.
 */
function pruneTinySliverParts(feat: PolyFeat | null, minPartKm2 = 0.35): PolyFeat | null {
  if (!hasValidRings(feat)) return null;
  if (feat.geometry.type === 'Polygon') {
    return area(feat) / 1e6 >= minPartKm2 ? feat : null;
  }
  const kept: Position[][][] = [];
  for (let i = 0; i < feat.geometry.coordinates.length; i++) {
    const rings = feat.geometry.coordinates[i];
    if (!rings.length || rings[0].length < 4) continue;
    const p = polygon(rings);
    if (area(p) / 1e6 >= minPartKm2) {
      kept.push(rings);
    }
  }
  if (kept.length === 0) return null;
  if (kept.length === 1) return polygon(kept[0]);
  return {
    type: 'Feature',
    properties: {},
    geometry: {
      type: 'MultiPolygon',
      coordinates: kept,
    },
  };
}

function safeUnion(polys: PolyFeat[]): PolyFeat | null {
  const valid = polys.filter((p): p is PolyFeat => hasValidRings(p));
  if (valid.length === 0) return null;
  if (valid.length === 1) return safeCleanPoly(valid[0]);
  try {
    const u = union(featureCollection(valid)) as PolyFeat | null;
    return safeCleanPoly(u);
  } catch {
    let acc = safeCleanPoly(valid[0]);
    for (let i = 1; i < valid.length; i++) {
      try {
        if (!acc) {
          acc = safeCleanPoly(valid[i]);
          continue;
        }
        const next = union(featureCollection([acc, valid[i]])) as PolyFeat | null;
        const cleaned = safeCleanPoly(next);
        if (cleaned) acc = cleaned;
      } catch {
        // skip faulty ring
      }
    }
    return acc;
  }
}

function safeDiff(a: PolyFeat | null, b: PolyFeat | null): PolyFeat | null {
  if (!hasValidRings(a)) return null;
  if (!hasValidRings(b)) return a;
  try {
    const d = difference(featureCollection([a, b])) as PolyFeat | null;
    if (d === null) return null;
    const cleaned = safeCleanPoly(d);
    if (cleaned) return cleaned;
  } catch {
    // fallback: subtract single polygon parts one-by-one
  }
  const bParts = toSinglePolygons(b);
  if (bParts.length <= 1) return a;
  let cur: PolyFeat | null = a;
  for (let i = 0; i < bParts.length && cur; i++) {
    try {
      const next = difference(featureCollection([cur, bParts[i]])) as PolyFeat | null;
      if (next === null) {
        cur = null;
        break;
      }
      const cleaned = safeCleanPoly(next);
      if (cleaned) cur = cleaned;
    } catch {
      // skip faulty part
    }
  }
  return cur;
}

function safeIntersect(a: PolyFeat | null, b: PolyFeat | null): PolyFeat | null {
  if (!hasValidRings(a) || !hasValidRings(b)) return null;
  try {
    const inter = intersect(featureCollection([a, b])) as PolyFeat | null;
    return safeCleanPoly(inter);
  } catch {
    return null;
  }
}

function toSinglePolygons(feat: PolyFeat | null): Feature<Polygon>[] {
  if (!feat) return [];
  if (feat.geometry.type === 'Polygon') {
    return [feat as Feature<Polygon>];
  }
  return feat.geometry.coordinates
    .filter((rings) => rings.length > 0 && rings[0].length >= 4)
    .map((rings) => polygon(rings));
}

function countPolyVertices(feat: PolyFeat | null): number {
  if (!feat) return 0;
  const polys = feat.geometry.type === 'Polygon' ? [feat.geometry.coordinates] : feat.geometry.coordinates;
  let total = 0;
  for (let i = 0; i < polys.length; i++) {
    for (let r = 0; r < polys[i].length; r++) {
      total += polys[i][r].length;
    }
  }
  return total;
}

function buildPolyIndex(poly: PolyFeat | null): PolyRingBox[] {
  if (!poly) return [];
  const polys = poly.geometry.type === 'Polygon' ? [poly.geometry.coordinates] : poly.geometry.coordinates;
  const out: PolyRingBox[] = [];
  for (let pi = 0; pi < polys.length; pi++) {
    const rings = polys[pi];
    const outer = rings[0];
    if (!outer || outer.length < 4) continue;
    let minLng = Infinity;
    let maxLng = -Infinity;
    let minLat = Infinity;
    let maxLat = -Infinity;
    for (let i = 0; i < outer.length; i++) {
      const p = outer[i];
      if (p[0] < minLng) minLng = p[0];
      if (p[0] > maxLng) maxLng = p[0];
      if (p[1] < minLat) minLat = p[1];
      if (p[1] > maxLat) maxLat = p[1];
    }
    out.push({
      outer,
      holes: rings.slice(1),
      minLng,
      maxLng,
      minLat,
      maxLat,
    });
  }
  return out;
}

function pointInRingFast(lng: number, lat: number, ring: Position[]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0];
    const yi = ring[i][1];
    const xj = ring[j][0];
    const yj = ring[j][1];
    const hit = yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi + 1e-12) + xi;
    if (hit) inside = !inside;
  }
  return inside;
}

function fastPointInPoly(lng: number, lat: number, index: PolyRingBox[]): boolean {
  for (let i = 0; i < index.length; i++) {
    const b = index[i];
    if (lng < b.minLng || lng > b.maxLng || lat < b.minLat || lat > b.maxLat) continue;
    if (!pointInRingFast(lng, lat, b.outer)) continue;
    let inHole = false;
    for (let h = 0; h < b.holes.length; h++) {
      if (pointInRingFast(lng, lat, b.holes[h])) {
        inHole = true;
        break;
      }
    }
    if (!inHole) return true;
  }
  return false;
}

function extractBoundarySamplePoints(poly: PolyFeat | null, maxPoints = 640): Position[] {
  if (!poly) return [];
  const pts: Position[] = [];
  const polys = poly.geometry.type === 'Polygon' ? [poly.geometry.coordinates] : poly.geometry.coordinates;
  let totalRings = 0;
  for (const rings of polys) {
    totalRings += rings.length;
  }
  const perRingTarget = Math.max(24, Math.floor(maxPoints / Math.max(1, totalRings)));
  for (const rings of polys) {
    for (let r = 0; r < rings.length; r++) {
      const ring = rings[r];
      if (!ring || ring.length < 3) continue;
      const step = Math.max(1, Math.floor(ring.length / perRingTarget));
      for (let i = 0; i < ring.length; i += step) {
        pts.push(ring[i]);
      }
    }
  }
  return pts;
}

function findNearestCoord(pt: Position, candidates: Position[]): Position {
  if (candidates.length === 0) return pt;
  let best = candidates[0];
  let bestD = Infinity;
  const px = pt[0];
  const py = pt[1];
  for (let i = 0; i < candidates.length; i++) {
    const c = candidates[i];
    const dx = c[0] - px;
    const dy = c[1] - py;
    const d = dx * dx + dy * dy;
    if (d < bestD) {
      bestD = d;
      best = c;
    }
  }
  return best;
}

function approxDistKm(a: Position, b: Position): number {
  const cosLat = Math.max(0.2, Math.cos((((a[1] + b[1]) * 0.5) * Math.PI) / 180));
  const dLatKm = (a[1] - b[1]) * 111.32;
  const dLngKm = (a[0] - b[0]) * 111.32 * cosLat;
  return Math.hypot(dLatKm, dLngKm);
}

function computeFrontContactPts(
  bluePoly: PolyFeat | null,
  redIndex: PolyRingBox[],
  greyIndex: PolyRingBox[],
  greyPoly: PolyFeat | null = null,
  redVisualPoly: PolyFeat | null = null,
): Position[] {
  const bluePts = extractBoundarySamplePoints(bluePoly, 680);
  const redVisPts = extractBoundarySamplePoints(redVisualPoly, 420);
  const greyPts = extractBoundarySamplePoints(greyPoly, 480);
  const contact: Position[] = [];
  const enemyOrGreyForBlue = redVisPts.length > 0 || greyPts.length > 0 ? [...redVisPts, ...greyPts] : [];

  // Cardinal probe (~3.8 km) detects contact with ANY enemy territory (including inside Kursk/Belgorod/etc.)
  const dLng = 0.045;
  const dLat = 0.032;

  for (let i = 0; i < bluePts.length; i++) {
    const bp = bluePts[i];
    let onFront = false;
    if (
      fastPointInPoly(bp[0] + dLng, bp[1], redIndex) ||
      fastPointInPoly(bp[0] - dLng, bp[1], redIndex) ||
      fastPointInPoly(bp[0], bp[1] + dLat, redIndex) ||
      fastPointInPoly(bp[0], bp[1] - dLat, redIndex) ||
      fastPointInPoly(bp[0] + dLng, bp[1], greyIndex) ||
      fastPointInPoly(bp[0] - dLng, bp[1], greyIndex) ||
      fastPointInPoly(bp[0], bp[1] + dLat, greyIndex) ||
      fastPointInPoly(bp[0], bp[1] - dLat, greyIndex)
    ) {
      onFront = true;
    } else if (
      enemyOrGreyForBlue.length > 0 &&
      approxDistKm(bp, findNearestCoord(bp, enemyOrGreyForBlue)) <= 10.5
    ) {
      onFront = true;
    }
    if (onFront) {
      contact.push(bp);
    }
  }
  for (let i = 0; i < redVisPts.length; i++) {
    const rp = redVisPts[i];
    if (bluePts.length > 0 && approxDistKm(rp, findNearestCoord(rp, bluePts)) <= 12.5) {
      contact.push(rp);
    }
  }
  for (let i = 0; i < greyPts.length; i++) {
    contact.push(greyPts[i]);
  }
  return contact;
}

let cachedBaseGeometry: {
  bluePoly: PolyFeat;
  redPoly: PolyFeat;
  redVisualPoly: PolyFeat;
  standingGreyPoly: PolyFeat | null;
  uaHomePoly: PolyFeat;
  ruHomePoly: PolyFeat;
  theaterPoly: PolyFeat;
  blueIndex: PolyRingBox[];
  redIndex: PolyRingBox[];
  greyIndex: PolyRingBox[];
  contactPts: Position[];
  ruBorderPts: Position[];
  blueKm2: number;
  redKm2: number;
  redVisualKm2: number;
  standingGreyKm2: number;
  totalTheaterKm2: number;
} | null = null;

function buildBaseFrontlineGeometry() {
  if (cachedBaseGeometry) {
    return cachedBaseGeometry;
  }

  const uaClean =
    safeCleanPoly(simplify(ukraineGeoJson, { tolerance: 0.0018, highQuality: true }) as PolyFeat) ??
    (ukraineGeoJson as PolyFeat);

  // Pre-filter & fast-clip European Russia polygons overlapping [30.0..45.0, 43.5..56.0] (Kursk, Belgorod, Bryansk, Voronezh, Rostov)
  const ruSubPolys = russiaGeoJson.geometry.coordinates.filter((rings) => {
    if (!rings.length || rings[0].length < 4) return false;
    const [x0, y0, x1, y1] = bbox(polygon(rings));
    return x1 >= 30.0 && x0 <= 45.0 && y1 >= 43.5 && y0 <= 56.0;
  });
  const ruSubset: PolyFeat = {
    type: 'Feature',
    properties: {},
    geometry: {
      type: 'MultiPolygon',
      coordinates: ruSubPolys,
    },
  };
  const ruClipped =
    safeCleanPoly(bboxClip(ruSubset, [30.0, 43.5, 45.0, 56.0]) as PolyFeat) ?? ruSubset;
  const ruSimp =
    safeCleanPoly(simplify(ruClipped, { tolerance: 0.0018, highQuality: true }) as PolyFeat) ??
    ruClipped;
  const ruHomePoly =
    pruneTinySliverParts(safeDiff(ruSimp, uaClean), 0.5) ?? ruSimp;

  const theaterPoly = safeUnion([uaClean, ruHomePoly]) ?? uaClean;

  const occPolys: PolyFeat[] = [];
  for (const f of unifiedOccupiedGeoJson.features) {
    try {
      const s = simplify(f, { tolerance: 0.0015, highQuality: true }) as PolyFeat;
      const c = safeCleanPoly(s);
      if (c) occPolys.push(c);
    } catch {
      // skip invalid feature
    }
  }
  const redRaw = safeUnion(occPolys) ?? occPolys[0];

  const greyParts: PolyFeat[] = [];
  for (const f of deepstateContestedGeoJson.features) {
    try {
      const s = simplify(f, { tolerance: 0.0012, highQuality: true }) as PolyFeat;
      const c = safeCleanPoly(s);
      if (c) greyParts.push(c);
    } catch {
      // skip invalid feature
    }
  }
  const greyRaw = safeUnion(greyParts);

  // Smooth & bridge microscopic gaps so the initial grey zone forms an even, continuous ribbon along the frontline
  let standingGreyCandidate: PolyFeat | null = null;
  if (greyRaw) {
    try {
      const gExpanded = buffer(greyRaw, 0.3, { units: 'kilometers', steps: 8 }) as
        | PolyFeat
        | undefined;
      const gClosed = gExpanded
        ? (buffer(gExpanded, -0.26, { units: 'kilometers', steps: 8 }) as PolyFeat | undefined)
        : undefined;
      const gSmoothed = gClosed
        ? safeCleanPoly(simplify(gClosed, { tolerance: 0.001, highQuality: true }) as PolyFeat) ?? gClosed
        : greyRaw;
      standingGreyCandidate = safeIntersect(gSmoothed, theaterPoly) ?? safeIntersect(greyRaw, theaterPoly);
    } catch {
      standingGreyCandidate = safeIntersect(greyRaw, theaterPoly);
    }
  }

  const redInUa = safeIntersect(redRaw, uaClean) ?? redRaw;
  const redVisualInitial = standingGreyCandidate
    ? pruneTinySliverParts(safeDiff(redInUa, standingGreyCandidate), 0.15) ?? redInUa
    : redInUa;
  const ruUnoccupiedInitial = standingGreyCandidate
    ? pruneTinySliverParts(safeDiff(ruHomePoly, standingGreyCandidate), 0.5) ?? ruHomePoly
    : ruHomePoly;

  // Prune detached micro-specks so only genuine frontline-connected grey belts remain
  let standingGreyPoly: PolyFeat | null = null;
  if (standingGreyCandidate) {
    const keptGreyParts: Feature<Polygon>[] = [];
    for (const part of toSinglePolygons(standingGreyCandidate)) {
      const km2 = area(part) / 1e6;
      if (km2 < 0.75) continue;
      let touchesFront = false;
      let touchesUa = false;
      try {
        touchesFront =
          booleanIntersects(part, redVisualInitial) ||
          booleanIntersects(part, ruUnoccupiedInitial);
        touchesUa = booleanIntersects(part, uaClean);
      } catch {
        touchesFront = true;
        touchesUa = true;
      }
      if ((touchesFront && touchesUa) || km2 >= 15) {
        keptGreyParts.push(part);
      }
    }
    if (keptGreyParts.length === 1) {
      standingGreyPoly = keptGreyParts[0];
    } else if (keptGreyParts.length > 1) {
      standingGreyPoly = {
        type: 'Feature',
        properties: {},
        geometry: {
          type: 'MultiPolygon',
          coordinates: keptGreyParts.map((p) => p.geometry.coordinates),
        },
      };
    }
  }

  const redInitial = safeUnion([redVisualInitial, ruUnoccupiedInitial]) ?? redVisualInitial;

  const blueSubtractMask = standingGreyPoly
    ? safeUnion([redVisualInitial, standingGreyPoly]) ?? redVisualInitial
    : redVisualInitial;
  let blueInitial = pruneTinySliverParts(safeDiff(uaClean, blueSubtractMask), 0.5) ?? uaClean;
  if (blueSubtractMask === redVisualInitial && standingGreyPoly) {
    blueInitial = pruneTinySliverParts(safeDiff(blueInitial, standingGreyPoly), 0.5) ?? blueInitial;
  }

  const rawBorderCoords = uaRuBorderGeoJson.geometry.coordinates;
  const ruBorderPts: Position[] = [];
  const bStep = Math.max(1, Math.floor(rawBorderCoords.length / 200));
  for (let i = 0; i < rawBorderCoords.length; i += bStep) {
    ruBorderPts.push(rawBorderCoords[i]);
  }

  const blueIndex = buildPolyIndex(blueInitial);
  const redIndex = buildPolyIndex(redInitial);
  const greyIndex = buildPolyIndex(standingGreyPoly);
  const contactPts = computeFrontContactPts(
    blueInitial,
    redIndex,
    greyIndex,
    standingGreyPoly,
    redVisualInitial,
  );

  const blueKm2 = area(blueInitial) / 1e6;
  const redKm2 = area(redInitial) / 1e6;
  const redVisualKm2 = area(redVisualInitial) / 1e6;
  const standingGreyKm2 = standingGreyPoly ? area(standingGreyPoly) / 1e6 : 0;
  const totalTheaterKm2 = Math.max(1, blueKm2 + redVisualKm2 + standingGreyKm2);

  cachedBaseGeometry = {
    bluePoly: blueInitial,
    redPoly: redInitial,
    redVisualPoly: redVisualInitial,
    standingGreyPoly,
    uaHomePoly: uaClean,
    ruHomePoly,
    theaterPoly,
    blueIndex,
    redIndex,
    greyIndex,
    contactPts,
    ruBorderPts,
    blueKm2,
    redKm2,
    redVisualKm2,
    standingGreyKm2,
    totalTheaterKm2,
  };
  return cachedBaseGeometry;
}

export function createInitialFrontlineState(
  playerFaction: FrontlineFaction = 'blue',
  greyZoneWidthKm = 2.0,
): FrontlineState {
  const base = buildBaseFrontlineGeometry();
  const clampedGreyKm = Math.max(0, Math.min(6, Number.isFinite(greyZoneWidthKm) ? greyZoneWidthKm : 2.0));
  return {
    playerFaction,
    greyZoneWidthKm: clampedGreyKm,
    bluePoly: base.bluePoly,
    redPoly: base.redPoly,
    redVisualPoly: base.redVisualPoly,
    standingGreyPoly: base.standingGreyPoly,
    uaHomePoly: base.uaHomePoly,
    ruHomePoly: base.ruHomePoly,
    theaterPoly: base.theaterPoly,
    uaFreshPatches: [],
    uaCapturedCyanPoly: null,
    uaLiberatedGreenPoly: null,
    ruCapturedPoly: null,
    blueIndex: base.blueIndex,
    redIndex: base.redIndex,
    greyIndex: base.greyIndex,
    contactPts: base.contactPts,
    ruBorderPts: base.ruBorderPts,
    blueKm2: base.blueKm2,
    redKm2: base.redKm2,
    redVisualKm2: base.redVisualKm2,
    ruCapturedKm2: 0,
    standingGreyKm2: base.standingGreyKm2,
    netBlueCapturedKm2: 0,
    totalTheaterKm2: base.totalTheaterKm2,
    postCaptureRecords: [],
    waves: [],
    simTimeSec: 0,
    gameDayExact: 0,
  };
}

function evaluateTerrainSpeed(deltaPoly: PolyFeat): { mult: number; hint: string | null } {
  for (const city of FRONTLINE_URBAN_CENTERS) {
    const cPt = point([city.lng, city.lat]);
    let inside = false;
    try {
      inside = booleanPointInPolygon(cPt, deltaPoly);
    } catch {
      inside = false;
    }
    if (!inside) {
      try {
        const cm = centerOfMass(deltaPoly);
        const dKm = distance(cm, cPt, { units: 'kilometers' });
        if (dKm <= city.radiusKm) inside = true;
      } catch {
        // ignore
      }
    }
    if (inside) {
      return {
        mult: 0.45,
        hint: `Городские бои · ${city.name}`,
      };
    }
  }

  for (const river of FRONTLINE_RIVER_CORRIDORS) {
    try {
      if (booleanIntersects(deltaPoly, river.line)) {
        return {
          mult: 0.58,
          hint: `Форсирование · р. ${river.name}`,
        };
      }
    } catch {
      // ignore
    }
  }

  return { mult: 1.0, hint: null };
}

function rasterizePolyToMask(
  poly: PolyFeat,
  minLng: number,
  minLat: number,
  stepLng: number,
  stepLat: number,
  gw: number,
  gh: number,
): Uint8Array {
  const parity = new Int16Array(gw * gh);
  const polys =
    poly.geometry.type === 'Polygon'
      ? [poly.geometry.coordinates]
      : poly.geometry.coordinates;

  for (let pi = 0; pi < polys.length; pi++) {
    const rings = polys[pi];
    for (let ri = 0; ri < rings.length; ri++) {
      const ring = rings[ri];
      if (!ring || ring.length < 3) continue;
      const sign = ri === 0 ? 1 : -1;
      for (let gy = 0; gy < gh; gy++) {
        const y = minLat + (gy + 0.5) * stepLat;
        const xs: number[] = [];
        for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
          const yi = ring[i][1];
          const yj = ring[j][1];
          if ((yi > y) !== (yj > y)) {
            xs.push(ring[j][0] + ((y - yj) * (ring[i][0] - ring[j][0])) / (yi - yj));
          }
        }
        if (xs.length < 2) continue;
        xs.sort((a, b) => a - b);
        for (let k = 0; k + 1 < xs.length; k += 2) {
          const gx0 = Math.max(0, Math.ceil((xs[k] - minLng) / stepLng - 0.5));
          const gx1 = Math.min(gw - 1, Math.floor((xs[k + 1] - minLng) / stepLng - 0.5));
          const rowOff = gy * gw;
          for (let gx = gx0; gx <= gx1; gx++) {
            parity[rowOff + gx] += sign;
          }
        }
      }
    }
  }

  const mask = new Uint8Array(gw * gh);
  for (let i = 0; i < parity.length; i++) {
    if (parity[i] > 0) mask[i] = 1;
  }
  return mask;
}

/**
 * Extracts dense boundary vertices (+ subdivided segment midpoints) of `poly` inside a padded bbox
 * so long straight frontline edges never create seeding gaps.
 */
function extractBboxBoundaryPts(
  poly: PolyFeat | null,
  minLng: number,
  minLat: number,
  maxLng: number,
  maxLat: number,
  maxSegDeg = 0.012,
): Position[] {
  if (!poly) return [];
  const pts: Position[] = [];
  const polys =
    poly.geometry.type === 'Polygon' ? [poly.geometry.coordinates] : poly.geometry.coordinates;
  for (let pi = 0; pi < polys.length; pi++) {
    const rings = polys[pi];
    for (let ri = 0; ri < rings.length; ri++) {
      const ring = rings[ri];
      if (!ring || ring.length < 2) continue;
      for (let i = 0; i < ring.length; i++) {
        const a = ring[i];
        const inA = a[0] >= minLng && a[0] <= maxLng && a[1] >= minLat && a[1] <= maxLat;
        if (inA) pts.push(a);
        if (i + 1 < ring.length) {
          const b = ring[i + 1];
          const inB = b[0] >= minLng && b[0] <= maxLng && b[1] >= minLat && b[1] <= maxLat;
          if (inA || inB) {
            const dDeg = Math.hypot(b[0] - a[0], b[1] - a[1]);
            if (dDeg > maxSegDeg) {
              const steps = Math.min(24, Math.ceil(dDeg / maxSegDeg));
              for (let s = 1; s < steps; s++) {
                const t = s / steps;
                pts.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
              }
            }
          }
        }
      }
    }
  }
  return pts;
}

const DIRS_16: Array<[number, number, number, number, number]> = [
  // [dx, dy, dist, check1X, check1Y] (check1/check2 ensure knight steps don't jump walls)
  [1, 0, 1, 0, 0],
  [-1, 0, 1, 0, 0],
  [0, 1, 1, 0, 0],
  [0, -1, 1, 0, 0],
  [1, 1, 1.41421356, 0, 0],
  [-1, 1, 1.41421356, 0, 0],
  [1, -1, 1.41421356, 0, 0],
  [-1, -1, 1.41421356, 0, 0],
  [2, 1, 2.23606798, 1, 0],
  [2, -1, 2.23606798, 1, 0],
  [-2, 1, 2.23606798, -1, 0],
  [-2, -1, 2.23606798, -1, 0],
  [1, 2, 2.23606798, 0, 1],
  [-1, 2, 2.23606798, 0, 1],
  [1, -2, 2.23606798, 0, -1],
  [-1, -2, 2.23606798, 0, -1],
];

/**
 * Builds ONE continuous 16-direction geodesic distance field inside `deltaPoly` seeded evenly
 * along the entire frontline contact seam so territory advances uniformly in parallel without circles.
 */
function buildWaveFieldGrid(
  deltaPoly: PolyFeat,
  deltaEnemyPoly: PolyFeat | null,
  requestedGreyShare: number,
  attackerIndex: PolyRingBox[],
  attackerPoly: PolyFeat | null,
  faction: FrontlineFaction,
  ruBorderPts: Position[],
  entryPt: Position,
): { grid: WaveFieldGrid; effectiveGreyShare: number } {
  const [rawMinX, rawMinY, rawMaxX, rawMaxY] = bbox(deltaPoly);
  const spanX = Math.max(0.012, rawMaxX - rawMinX);
  const spanY = Math.max(0.012, rawMaxY - rawMinY);
  const padX = Math.max(0.004, spanX * 0.045);
  const padY = Math.max(0.004, spanY * 0.045);
  const minLng = rawMinX - padX;
  const maxLng = rawMaxX + padX;
  const minLat = rawMinY - padY;
  const maxLat = rawMaxY + padY;

  const gw = 92;
  const gh = 92;
  const stepLng = (maxLng - minLng) / gw;
  const stepLat = (maxLat - minLat) / gh;

  const inside = rasterizePolyToMask(deltaPoly, minLng, minLat, stepLng, stepLat, gw, gh);
  const enemyMask =
    requestedGreyShare > 0.001 && requestedGreyShare < 0.999 && deltaEnemyPoly
      ? rasterizePolyToMask(deltaEnemyPoly, minLng, minLat, stepLng, stepLat, gw, gh)
      : null;

  let greyPixelCount = 0;
  let enemyPixelCount = 0;
  if (enemyMask) {
    for (let i = 0; i < inside.length; i++) {
      if (inside[i] === 1) {
        if (enemyMask[i] === 1) enemyPixelCount++;
        else greyPixelCount++;
      }
    }
  }
  const hasMixedZones = enemyMask !== null && greyPixelCount >= 2 && enemyPixelCount >= 1;

  const field = new Float32Array(gw * gh);
  field.fill(Infinity);

  const heapDist = new Float32Array(gw * gh * 8);
  const heapIdx = new Int32Array(gw * gh * 8);
  let heapLen = 0;
  const pushHeap = (idx: number, d: number) => {
    let cur = heapLen++;
    heapIdx[cur] = idx;
    heapDist[cur] = d;
    while (cur > 0) {
      const parent = (cur - 1) >> 1;
      if (heapDist[parent] <= d) break;
      heapIdx[cur] = heapIdx[parent];
      heapDist[cur] = heapDist[parent];
      cur = parent;
    }
    heapIdx[cur] = idx;
    heapDist[cur] = d;
  };
  const popHeap = (): number => {
    const top = heapIdx[0];
    const lastIdx = heapIdx[--heapLen];
    const lastDist = heapDist[heapLen];
    if (heapLen > 0) {
      let cur = 0;
      while (true) {
        const l = (cur << 1) + 1;
        if (l >= heapLen) break;
        const r = l + 1;
        const bestChild = r < heapLen && heapDist[r] < heapDist[l] ? r : l;
        if (heapDist[bestChild] >= lastDist) break;
        heapIdx[cur] = heapIdx[bestChild];
        heapDist[cur] = heapDist[bestChild];
        cur = bestChild;
      }
      heapIdx[cur] = lastIdx;
      heapDist[cur] = lastDist;
    }
    return top;
  };

  const midLat = (minLat + maxLat) * 0.5;
  const cellKmX = stepLng * 111.32 * Math.max(0.25, Math.cos((midLat * Math.PI) / 180));
  const cellKmY = stepLat * 111.32;
  const cellKm = Math.max(0.15, Math.hypot(cellKmX, cellKmY) * 0.72);
  const snapKm = Math.max(1.35, cellKm * 2.25);

  const localAttackerPts = extractBboxBoundaryPts(
    attackerPoly,
    minLng - 0.08,
    minLat - 0.08,
    maxLng + 0.08,
    maxLat + 0.08,
    0.01,
  );

  const dirs4 = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];

  const frontOutCells: number[] = [];
  const boundaryCells: Array<{ idx: number; gx: number; gy: number; distEntry: number }> = [];
  const seedCells: number[] = [];

  for (let gy = 0; gy < gh; gy++) {
    const cLat = minLat + (gy + 0.5) * stepLat;
    for (let gx = 0; gx < gw; gx++) {
      const idx = gy * gw + gx;
      if (inside[idx] === 0) continue;

      let isBoundary = false;
      let touchesOwn = false;
      for (let k = 0; k < 4; k++) {
        const nx = gx + dirs4[k][0];
        const ny = gy + dirs4[k][1];
        if (nx < 0 || ny < 0 || nx >= gw || ny >= gh || inside[ny * gw + nx] === 0) {
          isBoundary = true;
          const nLng = minLng + (nx + 0.5) * stepLng;
          const nLat = minLat + (ny + 0.5) * stepLat;
          if (fastPointInPoly(nLng, nLat, attackerIndex)) {
            touchesOwn = true;
            if (nx >= 0 && ny >= 0 && nx < gw && ny < gh) {
              frontOutCells.push(ny * gw + nx);
            }
          }
        }
      }
      if (!isBoundary) continue;

      const cLng = minLng + (gx + 0.5) * stepLng;
      boundaryCells.push({
        idx,
        gx,
        gy,
        distEntry: approxDistKm([cLng, cLat], entryPt),
      });

      let seedDistKm: number | null = touchesOwn ? 0.15 : null;
      if (seedDistKm === null && localAttackerPts.length > 0) {
        const nearFront = findNearestCoord([cLng, cLat], localAttackerPts);
        const dFrontKm = approxDistKm([cLng, cLat], nearFront);
        if (dFrontKm <= snapKm) {
          seedDistKm = dFrontKm;
        }
      }
      if (seedDistKm === null && faction === 'red' && ruBorderPts.length > 0) {
        const nr = findNearestCoord([cLng, cLat], ruBorderPts);
        const dRuKm = approxDistKm([cLng, cLat], nr);
        if (dRuKm <= Math.max(2.4, snapKm)) {
          seedDistKm = dRuKm;
        }
      }

      if (seedDistKm !== null) {
        seedCells.push(idx);
        const initD = Math.max(0.2, Math.min(0.85, 0.25 + (seedDistKm / cellKm) * 0.25));
        if (initD < field[idx]) {
          field[idx] = initD;
          pushHeap(idx, initD);
        }
      }
    }
  }

  if (seedCells.length === 0 && boundaryCells.length > 0) {
    boundaryCells.sort((a, b) => a.distEntry - b.distEntry);
    const keepCount = Math.min(boundaryCells.length, Math.max(4, Math.floor(boundaryCells.length * 0.22)));
    for (let i = 0; i < keepCount; i++) {
      const bc = boundaryCells[i];
      const initD = 0.25 + i * 0.02;
      field[bc.idx] = initD;
      pushHeap(bc.idx, initD);
    }
  }

  // Smooth isotropic 16-direction Geodesic Dijkstra (uniform progression without circular pincers)
  while (heapLen > 0) {
    const dCur = heapDist[0];
    const idx = popHeap();
    if (dCur > field[idx]) continue;
    const gx = idx % gw;
    const gy = (idx - gx) / gw;
    for (let k = 0; k < DIRS_16.length; k++) {
      const dir = DIRS_16[k];
      const nx = gx + dir[0];
      const ny = gy + dir[1];
      if (nx < 0 || ny < 0 || nx >= gw || ny >= gh) continue;
      const nIdx = ny * gw + nx;
      if (inside[nIdx] === 0) continue;
      if (k >= 8) {
        // Knight's move must stay inside polygon across intermediate step
        const m1Idx = (gy + dir[4]) * gw + (gx + dir[3]);
        if (inside[m1Idx] === 0) continue;
      }
      const stepWeight = enemyMask && enemyMask[nIdx] === 1 ? 1.0 : 0.94;
      const nd = dCur + dir[2] * stepWeight;
      if (nd < field[nIdx]) {
        field[nIdx] = nd;
        pushHeap(nIdx, nd);
      }
    }
  }

  let maxDist = 1;
  for (let i = 0; i < field.length; i++) {
    if (inside[i] === 1 && Number.isFinite(field[i]) && field[i] > maxDist) {
      maxDist = field[i];
    }
  }
  for (let gy = 0; gy < gh; gy++) {
    for (let gx = 0; gx < gw; gx++) {
      const i = gy * gw + gx;
      if (inside[i] === 1 && !Number.isFinite(field[i])) {
        field[i] = maxDist;
      }
    }
  }

  let effectiveGreyShare = 0;
  if (requestedGreyShare >= 0.999) {
    effectiveGreyShare = 1;
  } else if (hasMixedZones && enemyMask) {
    const enemyVals: number[] = [];
    for (let i = 0; i < inside.length; i++) {
      if (inside[i] === 1 && enemyMask[i] === 1 && Number.isFinite(field[i])) {
        enemyVals.push(field[i]);
      }
    }
    if (enemyVals.length > 0) {
      enemyVals.sort((a, b) => a - b);
      // Calibrate against the 4th percentile of enemy cells so Frame 0 NEVER snaps enemy territory grey
      const minEnemyVal = enemyVals[Math.min(enemyVals.length - 1, Math.floor(enemyVals.length * 0.04))];
      const seamFrac = Math.max(0, Math.min(0.86, (minEnemyVal - 0.18) / Math.max(1, maxDist + 1.25)));
      effectiveGreyShare = Math.min(
        0.72,
        Math.max(0, 1 - Math.sqrt(Math.max(0, 1 - seamFrac))),
      );
    } else {
      effectiveGreyShare = Math.min(0.45, requestedGreyShare);
    }
  }

  // Extrapolate 1-cell border outward so clipped contour hugs targetDeltaPoly edges seamlessly
  const outCopy = new Float32Array(field);
  for (let i = 0; i < frontOutCells.length; i++) {
    outCopy[frontOutCells[i]] = 0;
  }
  for (let gy = 0; gy < gh; gy++) {
    for (let gx = 0; gx < gw; gx++) {
      const idx = gy * gw + gx;
      if (inside[idx] === 1 || outCopy[idx] === 0) continue;
      let minAdj = Infinity;
      for (let k = 0; k < 8; k++) {
        const nx = gx + DIRS_16[k][0];
        const ny = gy + DIRS_16[k][1];
        if (nx < 0 || ny < 0 || nx >= gw || ny >= gh) continue;
        const nIdx = ny * gw + nx;
        if (inside[nIdx] === 1 && field[nIdx] < minAdj) {
          minAdj = field[nIdx];
        }
      }
      if (Number.isFinite(minAdj)) {
        outCopy[idx] = minAdj;
      }
    }
  }

  return {
    grid: {
      minLng,
      minLat,
      stepLng,
      stepLat,
      gw,
      gh,
      maxDist,
      field: outCopy,
    },
    effectiveGreyShare,
  };
}

/**
 * Samples normalized wave arrival progress (0..1) from an active `deltaGrid` at `(lng, lat)`
 * so the trailing rear Grey Zone emerges seamlessly along the advancing wave perimeter.
 */
function sampleWaveFieldNorm(grid: WaveFieldGrid, lng: number, lat: number): number {
  const gx = Math.max(0, Math.min(grid.gw - 1, Math.floor((lng - grid.minLng) / grid.stepLng)));
  const gy = Math.max(0, Math.min(grid.gh - 1, Math.floor((lat - grid.minLat) / grid.stepLat)));
  let best = grid.field[gy * grid.gw + gx];
  if (!Number.isFinite(best)) {
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        const nx = gx + dx;
        const ny = gy + dy;
        if (nx < 0 || ny < 0 || nx >= grid.gw || ny >= grid.gh) continue;
        const v = grid.field[ny * grid.gw + nx];
        if (Number.isFinite(v) && v < best) best = v;
      }
    }
  }
  if (!Number.isFinite(best)) return 0.25;
  return Math.max(0, Math.min(1, best / Math.max(1, grid.maxDist + 1.25)));
}

/**
 * Builds a synchronized 16-direction geodesic distance grid for the trailing Grey Zone outside `deltaPoly`.
 * Seeded evenly along the shared border with `deltaPoly` so the rear buffer expands in parallel
 * with zero concentric circular blobs around tips.
 */
function buildRearGreyFieldGrid(
  rearPoly: PolyFeat,
  deltaPoly: PolyFeat,
  widthKm: number,
  deltaGrid?: WaveFieldGrid,
): WaveFieldGrid {
  const [rawMinX, rawMinY, rawMaxX, rawMaxY] = bbox(rearPoly);
  const spanX = Math.max(0.012, rawMaxX - rawMinX);
  const spanY = Math.max(0.012, rawMaxY - rawMinY);
  const padX = Math.max(0.004, spanX * 0.05);
  const padY = Math.max(0.004, spanY * 0.05);
  const minLng = rawMinX - padX;
  const maxLng = rawMaxX + padX;
  const minLat = rawMinY - padY;
  const maxLat = rawMaxY + padY;

  const gw = 92;
  const gh = 92;
  const stepLng = (maxLng - minLng) / gw;
  const stepLat = (maxLat - minLat) / gh;

  const inside = rasterizePolyToMask(rearPoly, minLng, minLat, stepLng, stepLat, gw, gh);
  const deltaPts = extractBboxBoundaryPts(
    deltaPoly,
    minLng - 0.06,
    minLat - 0.06,
    maxLng + 0.06,
    maxLat + 0.06,
    0.008,
  );
  const midLat = (minLat + maxLat) * 0.5;
  const cellKmX = stepLng * 111.32 * Math.max(0.25, Math.cos((midLat * Math.PI) / 180));
  const cellKmY = stepLat * 111.32;
  const cellKm = Math.max(0.08, Math.hypot(cellKmX, cellKmY) * 0.72);
  const seamSnapKm = Math.max(0.65, cellKm * 2.0);
  const normStepCost = (cellKm / Math.max(0.35, widthKm)) * 42;

  const field = new Float32Array(gw * gh);
  field.fill(Infinity);

  const heapDist = new Float32Array(gw * gh * 8);
  const heapIdx = new Int32Array(gw * gh * 8);
  let heapLen = 0;
  const pushHeap = (idx: number, d: number) => {
    let cur = heapLen++;
    heapIdx[cur] = idx;
    heapDist[cur] = d;
    while (cur > 0) {
      const parent = (cur - 1) >> 1;
      if (heapDist[parent] <= d) break;
      heapIdx[cur] = heapIdx[parent];
      heapDist[cur] = heapDist[parent];
      cur = parent;
    }
    heapIdx[cur] = idx;
    heapDist[cur] = d;
  };
  const popHeap = (): number => {
    const top = heapIdx[0];
    const lastIdx = heapIdx[--heapLen];
    const lastDist = heapDist[heapLen];
    if (heapLen > 0) {
      let cur = 0;
      while (true) {
        const l = (cur << 1) + 1;
        if (l >= heapLen) break;
        const r = l + 1;
        const bestChild = r < heapLen && heapDist[r] < heapDist[l] ? r : l;
        if (heapDist[bestChild] >= lastDist) break;
        heapIdx[cur] = heapIdx[bestChild];
        heapDist[cur] = heapDist[bestChild];
        cur = bestChild;
      }
      heapIdx[cur] = lastIdx;
      heapDist[cur] = lastDist;
    }
    return top;
  };

  const dirs4 = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];

  let seeded = 0;
  for (let gy = 0; gy < gh; gy++) {
    const cLat = minLat + (gy + 0.5) * stepLat;
    for (let gx = 0; gx < gw; gx++) {
      const idx = gy * gw + gx;
      if (inside[idx] === 0) continue;
      let isBoundary = false;
      for (let k = 0; k < 4; k++) {
        const nx = gx + dirs4[k][0];
        const ny = gy + dirs4[k][1];
        if (nx < 0 || ny < 0 || nx >= gw || ny >= gh || inside[ny * gw + nx] === 0) {
          isBoundary = true;
          break;
        }
      }
      if (!isBoundary) continue;
      const cLng = minLng + (gx + 0.5) * stepLng;
      const nearPt =
        deltaPts.length > 0 ? findNearestCoord([cLng, cLat], deltaPts) : ([cLng, cLat] as Position);
      const distKm = approxDistKm([cLng, cLat], nearPt);
      if (distKm <= seamSnapKm) {
        const arrival = deltaGrid ? sampleWaveFieldNorm(deltaGrid, nearPt[0], nearPt[1]) : 0.15;
        const initV = Math.max(0.25, Math.min(82, arrival * 58 + (distKm / cellKm) * 0.45));
        if (initV < field[idx]) {
          field[idx] = initV;
          pushHeap(idx, initV);
          seeded++;
        }
      }
    }
  }

  if (seeded === 0) {
    for (let gy = 0; gy < gh; gy++) {
      const cLat = minLat + (gy + 0.5) * stepLat;
      for (let gx = 0; gx < gw; gx++) {
        const idx = gy * gw + gx;
        if (inside[idx] === 0) continue;
        const cLng = minLng + (gx + 0.5) * stepLng;
        const nearPt =
          deltaPts.length > 0 ? findNearestCoord([cLng, cLat], deltaPts) : ([cLng, cLat] as Position);
        const distKm = approxDistKm([cLng, cLat], nearPt);
        const arrival = deltaGrid ? sampleWaveFieldNorm(deltaGrid, nearPt[0], nearPt[1]) : 0.2;
        field[idx] = Math.min(100, Math.max(0.25, arrival * 60 + (distKm / Math.max(0.35, widthKm)) * 38));
      }
    }
  } else {
    while (heapLen > 0) {
      const dCur = heapDist[0];
      const idx = popHeap();
      if (dCur > field[idx]) continue;
      const gx = idx % gw;
      const gy = (idx - gx) / gw;
      for (let k = 0; k < DIRS_16.length; k++) {
        const dir = DIRS_16[k];
        const nx = gx + dir[0];
        const ny = gy + dir[1];
        if (nx < 0 || ny < 0 || nx >= gw || ny >= gh) continue;
        const nIdx = ny * gw + nx;
        if (inside[nIdx] === 0) continue;
        if (k >= 8) {
          const m1Idx = (gy + dir[4]) * gw + (gx + dir[3]);
          if (inside[m1Idx] === 0) continue;
        }
        const nd = dCur + dir[2] * normStepCost;
        if (nd < field[nIdx]) {
          field[nIdx] = nd;
          pushHeap(nIdx, nd);
        }
      }
    }
  }

  let maxDist = 1;
  for (let i = 0; i < field.length; i++) {
    if (inside[i] === 1 && Number.isFinite(field[i]) && field[i] > maxDist) {
      maxDist = field[i];
    }
  }
  for (let i = 0; i < field.length; i++) {
    if (inside[i] === 1 && !Number.isFinite(field[i])) {
      field[i] = maxDist;
    }
  }

  const outCopy = new Float32Array(field);
  for (let gy = 0; gy < gh; gy++) {
    for (let gx = 0; gx < gw; gx++) {
      const idx = gy * gw + gx;
      if (inside[idx] === 1) continue;
      let minAdj = Infinity;
      for (let k = 0; k < 8; k++) {
        const nx = gx + DIRS_16[k][0];
        const ny = gy + DIRS_16[k][1];
        if (nx < 0 || ny < 0 || nx >= gw || ny >= gh) continue;
        const nIdx = ny * gw + nx;
        if (inside[nIdx] === 1 && field[nIdx] < minAdj) {
          minAdj = field[nIdx];
        }
      }
      if (Number.isFinite(minAdj)) {
        outCopy[idx] = Math.max(0, minAdj - 0.8);
      }
    }
  }

  return {
    minLng,
    minLat,
    stepLng,
    stepLat,
    gw,
    gh,
    maxDist,
    field: outCopy,
  };
}

/**
 * Keeps only grey polygon parts that are genuinely attached to the given frontline edge
 * (`anchorPoly`) and above `minKm2`, preventing detached grey islands from floating off the front.
 */
function keepFrontAttachedParts(
  candidate: PolyFeat | null,
  anchorPoly: PolyFeat | null,
  minKm2 = 0.42,
  maxGapKm = 0.14,
): PolyFeat | null {
  if (!candidate || !hasValidRings(candidate)) return null;
  if (!anchorPoly || !hasValidRings(anchorPoly)) return pruneTinySliverParts(candidate, minKm2);
  const anchorPts = extractBoundarySamplePoints(anchorPoly, 420);
  const kept: Feature<Polygon>[] = [];
  for (const part of toSinglePolygons(candidate)) {
    const km2 = area(part) / 1e6;
    if (km2 < minKm2) continue;
    let attached = false;
    try {
      attached = booleanIntersects(part, anchorPoly);
    } catch {
      attached = false;
    }
    if (!attached && anchorPts.length > 0 && maxGapKm > 0.01) {
      const ring = part.geometry.coordinates[0];
      const step = Math.max(1, Math.floor(ring.length / 48));
      for (let i = 0; i < ring.length; i += step) {
        if (approxDistKm(ring[i], findNearestCoord(ring[i], anchorPts)) <= maxGapKm) {
          attached = true;
          break;
        }
      }
    }
    if (attached) kept.push(part);
  }
  if (kept.length === 0) return null;
  return kept.length === 1 ? kept[0] : safeUnion(kept);
}

function smoothRearGreyBand(
  rawBand: PolyFeat | null,
  deltaPoly: PolyFeat,
  attackerPoly: PolyFeat | null,
  defenderPoly: PolyFeat | null,
): PolyFeat | null {
  if (!rawBand || !hasValidRings(rawBand)) return null;
  let band: PolyFeat | null = rawBand;
  try {
    const exp = buffer(rawBand, 0.14, { units: 'kilometers', steps: 6 }) as PolyFeat | undefined;
    const closed = exp
      ? (buffer(exp, -0.12, { units: 'kilometers', steps: 6 }) as PolyFeat | undefined)
      : undefined;
    if (closed && hasValidRings(closed)) {
      band = closed;
    }
  } catch {
    // keep rawBand
  }
  if (!band) return null;
  const simp = safeCleanPoly(simplify(band, { tolerance: 0.0005, highQuality: true }) as PolyFeat);
  if (simp) band = simp;
  if (defenderPoly) band = safeIntersect(band, defenderPoly);
  if (band) band = safeDiff(band, deltaPoly);
  if (band && attackerPoly) band = safeDiff(band, attackerPoly);
  return keepFrontAttachedParts(band, deltaPoly, 0.35, 0.32);
}

function computeRearGreyForDelta(
  deltaPoly: PolyFeat,
  attackerPoly: PolyFeat | null,
  defenderPoly: PolyFeat | null,
  standingGreyPoly: PolyFeat | null,
  otherWaves: ActiveFrontlineWave[],
  widthKm: number,
  deltaGrid?: WaveFieldGrid,
): { targetPoly: PolyFeat | null; grid: WaveFieldGrid | null; areaKm2: number } {
  if (widthKm < 0.15 || !defenderPoly) {
    return { targetPoly: null, grid: null, areaKm2: 0 };
  }
  try {
    const outerBuf = buffer(deltaPoly, widthKm, { units: 'kilometers', steps: 8 }) as
      | PolyFeat
      | undefined;
    const rawRear = outerBuf ? safeIntersect(outerBuf, defenderPoly) : null;
    if (!rawRear) return { targetPoly: null, grid: null, areaKm2: 0 };
    let cleanRear = smoothRearGreyBand(rawRear, deltaPoly, attackerPoly, defenderPoly);
    if (cleanRear && standingGreyPoly) cleanRear = safeDiff(cleanRear, standingGreyPoly);
    for (const aw of otherWaves) {
      if (cleanRear) cleanRear = safeDiff(cleanRear, aw.targetDeltaPoly);
      if (cleanRear && aw.rearGreyTargetPoly) {
        cleanRear = safeDiff(cleanRear, aw.rearGreyTargetPoly);
      }
    }
    cleanRear = keepFrontAttachedParts(cleanRear, deltaPoly, 0.35, 0.32);
    if (!cleanRear || !hasValidRings(cleanRear)) {
      return { targetPoly: null, grid: null, areaKm2: 0 };
    }
    const km2 = area(cleanRear) / 1e6;
    if (!Number.isFinite(km2) || km2 < 0.08) {
      return { targetPoly: null, grid: null, areaKm2: 0 };
    }
    return {
      targetPoly: cleanRear,
      grid: buildRearGreyFieldGrid(cleanRear, deltaPoly, widthKm, deltaGrid),
      areaKm2: km2,
    };
  } catch {
    return { targetPoly: null, grid: null, areaKm2: 0 };
  }
}

function easeOutSmooth(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - c, 2.0);
}

/**
 * Evaluates smooth closed contour rings from a wave's geodesic field at `progress` (0..1)
 * using directed Marching Squares. Rendered inside Canvas `clip(targetDeltaPoly)`.
 */
export function evaluateWaveFieldPolys(
  grid: WaveFieldGrid,
  progress: number,
): Position[][][] {
  const p = Math.max(0, Math.min(1, progress));
  if (p <= 0.002) return [];
  const eased = easeOutSmooth(p);
  const threshold = eased * (grid.maxDist + 1.25);

  const { gw, gh, minLng, minLat, stepLng, stepLat, field } = grid;
  const pw = gw + 2;
  const ph = gh + 2;

  const getV = (x: number, y: number): number => {
    if (x <= 0 || y <= 0 || x >= pw - 1 || y >= ph - 1) return Infinity;
    return field[(y - 1) * gw + (x - 1)];
  };
  const ptX = (gx: number) => minLng + (gx - 0.5) * stepLng;
  const ptY = (gy: number) => minLat + (gy - 0.5) * stepLat;

  const edgeKey = (ex: number, ey: number, ori: number) => ((ey * (pw + 1) + ex) << 1) | ori;
  const nextMap = new Map<number, Array<{ nextKey: number; x: number; y: number }>>();

  const interp = (v1: number, v2: number): number => {
    if (!Number.isFinite(v1) && !Number.isFinite(v2)) return 0.5;
    if (!Number.isFinite(v1)) return 0.98;
    if (!Number.isFinite(v2)) return 0.02;
    const denom = v2 - v1;
    if (Math.abs(denom) < 1e-9) return 0.5;
    return Math.max(0.01, Math.min(0.99, (threshold - v1) / denom));
  };

  for (let cy = 0; cy < ph - 1; cy++) {
    for (let cx = 0; cx < pw - 1; cx++) {
      const vTL = getV(cx, cy);
      const vTR = getV(cx + 1, cy);
      const vBR = getV(cx + 1, cy + 1);
      const vBL = getV(cx, cy + 1);
      const bTL = vTL <= threshold ? 8 : 0;
      const bTR = vTR <= threshold ? 4 : 0;
      const bBR = vBR <= threshold ? 2 : 0;
      const bBL = vBL <= threshold ? 1 : 0;
      const mask = bTL | bTR | bBR | bBL;
      if (mask === 0 || mask === 15) continue;

      const edgePos = (e: number): [number, number, number] => {
        if (e === 0) {
          const t = interp(vTL, vTR);
          return [edgeKey(cx, cy, 0), ptX(cx + t), ptY(cy)];
        }
        if (e === 1) {
          const t = interp(vTR, vBR);
          return [edgeKey(cx + 1, cy, 1), ptX(cx + 1), ptY(cy + t)];
        }
        if (e === 2) {
          const t = interp(vBL, vBR);
          return [edgeKey(cx, cy + 1, 0), ptX(cx + t), ptY(cy + 1)];
        }
        const t = interp(vTL, vBL);
        return [edgeKey(cx, cy, 1), ptX(cx), ptY(cy + t)];
      };

      const addSeg = (eFrom: number, eTo: number) => {
        const [k1, x1, y1] = edgePos(eFrom);
        const [k2] = edgePos(eTo);
        let list = nextMap.get(k1);
        if (!list) {
          list = [];
          nextMap.set(k1, list);
        }
        list.push({ nextKey: k2, x: x1, y: y1 });
      };

      switch (mask) {
        case 1:
          addSeg(3, 2);
          break;
        case 2:
          addSeg(2, 1);
          break;
        case 3:
          addSeg(3, 1);
          break;
        case 4:
          addSeg(1, 0);
          break;
        case 5: {
          const avg = (vTL + vTR + vBR + vBL) * 0.25;
          if (avg <= threshold) {
            addSeg(3, 0);
            addSeg(1, 2);
          } else {
            addSeg(3, 2);
            addSeg(1, 0);
          }
          break;
        }
        case 6:
          addSeg(2, 0);
          break;
        case 7:
          addSeg(3, 0);
          break;
        case 8:
          addSeg(0, 3);
          break;
        case 9:
          addSeg(0, 2);
          break;
        case 10: {
          const avg = (vTL + vTR + vBR + vBL) * 0.25;
          if (avg <= threshold) {
            addSeg(0, 1);
            addSeg(2, 3);
          } else {
            addSeg(0, 3);
            addSeg(2, 1);
          }
          break;
        }
        case 11:
          addSeg(0, 1);
          break;
        case 12:
          addSeg(1, 3);
          break;
        case 13:
          addSeg(1, 2);
          break;
        case 14:
          addSeg(2, 3);
          break;
      }
    }
  }

  const rings: Position[][] = [];
  for (const [startKey, entries] of nextMap) {
    while (entries.length > 0) {
      const ring: Position[] = [];
      const first = entries.pop()!;
      ring.push([first.x, first.y]);
      let curKey = first.nextKey;
      let guard = 0;
      while (curKey !== startKey && guard++ < 12000) {
        const nextList = nextMap.get(curKey);
        if (!nextList || nextList.length === 0) break;
        const step = nextList.pop()!;
        ring.push([step.x, step.y]);
        curKey = step.nextKey;
      }
      if (ring.length >= 3) {
        ring.push(ring[0]);
        rings.push(ring);
      }
    }
  }

  if (rings.length === 0) return [];
  // Return as single MultiPolygon-style array so `evenodd` handles outer rings + holes cleanly
  return [rings];
}

/**
 * Ultra-fast zero-Turf check: returns true if a stroke point sits inside the
 * faction's controlled territory or near an active frontline / RU border entry.
 */
export function isStrokeStartNearFactionBorder(
  state: FrontlineState,
  faction: FrontlineFaction,
  lngLat: Position,
): boolean {
  const index = faction === 'blue' ? state.blueIndex : state.redIndex;
  if (fastPointInPoly(lngLat[0], lngLat[1], index)) {
    return true;
  }
  if (fastPointInPoly(lngLat[0], lngLat[1], state.greyIndex)) {
    return true;
  }
  if (state.contactPts.length > 0) {
    const nearest = findNearestCoord(lngLat, state.contactPts);
    if (approxDistKm(lngLat, nearest) <= 26) {
      return true;
    }
  }
  if (faction === 'red' && state.ruBorderPts.length > 0) {
    const nearestRu = findNearestCoord(lngLat, state.ruBorderPts);
    if (approxDistKm(lngLat, nearestRu) <= 26) {
      return true;
    }
  }
  return false;
}

/**
 * Checks whether a candidate captured polygon part actually touches the attacker's
 * existing frontline, adjacent grey edge, or RU border entry (preventing detached captures).
 */
function isDeltaPartConnectedToFront(
  part: Feature<Polygon>,
  attackerIndex: PolyRingBox[],
  attackerBorderPts: Position[],
  faction: FrontlineFaction,
  ruBorderPts: Position[],
  entryPt: Position,
): boolean {
  const ring = part.geometry.coordinates[0];
  if (!ring || ring.length < 4) return false;
  const step = Math.max(1, Math.floor(ring.length / 80));

  for (let i = 0; i < ring.length; i += step) {
    const pt = ring[i];
    if (fastPointInPoly(pt[0], pt[1], attackerIndex)) return true;
    if (attackerBorderPts.length > 0) {
      const nb = findNearestCoord(pt, attackerBorderPts);
      if (approxDistKm(pt, nb) <= 6.5) return true;
    }
    if (faction === 'red' && ruBorderPts.length > 0) {
      const nr = findNearestCoord(pt, ruBorderPts);
      if (approxDistKm(pt, nr) <= 6.5) return true;
    }
  }

  try {
    if (booleanPointInPolygon(point(entryPt), part)) return true;
  } catch {
    // ignore
  }
  const nearestVert = findNearestCoord(entryPt, ring);
  return approxDistKm(entryPt, nearestVert) <= 7.0;
}

/**
 * Converts a player's LMB-drawn closed/dashed offensive contour into a smooth
 * geodesic wavefront animation expanding from the frontline edge.
 * Captures BOTH Enemy Territory AND Contested Grey Zone enclosed by the contour.
 */
export function commitOffensiveStroke(
  state: FrontlineState,
  faction: FrontlineFaction,
  rawLngLat: Position[],
): { ok: boolean; reason?: string; state: FrontlineState; areaKm2: number } {
  if (rawLngLat.length < 2) {
    return { ok: false, state, areaKm2: 0 };
  }

  try {
    const attackerPoly = faction === 'blue' ? state.bluePoly : state.redPoly;
    const defenderPoly = faction === 'blue' ? state.redPoly : state.bluePoly;
    const attackerIndex = faction === 'blue' ? state.blueIndex : state.redIndex;

    if (!defenderPoly && !state.standingGreyPoly) {
      return { ok: false, reason: 'Вся территория уже под контролем', state, areaKm2: 0 };
    }

    // Validate that stroke starts from controlled territory, grey zone, or frontline
    let entryPt: Position | null = null;
    for (let i = 0; i < rawLngLat.length; i++) {
      if (isStrokeStartNearFactionBorder(state, faction, rawLngLat[i])) {
        entryPt = rawLngLat[i];
        break;
      }
    }
    if (!entryPt && rawLngLat.length >= 2) {
      for (let i = 0; i < rawLngLat.length - 1; i++) {
        const a = rawLngLat[i];
        const b = rawLngLat[i + 1];
        const mid: Position = [(a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5];
        if (isStrokeStartNearFactionBorder(state, faction, mid)) {
          entryPt = mid;
          break;
        }
      }
    }

    if (!entryPt) {
      return {
        ok: false,
        reason: 'Начинайте обводку от своего фронта или своей территории',
        state,
        areaKm2: 0,
      };
    }

    const anchorSeam =
      state.contactPts.length > 0 ? findNearestCoord(entryPt, state.contactPts) : entryPt;
    const waveEntryPt = approxDistKm(entryPt, anchorSeam) <= 32 ? anchorSeam : entryPt;

    // Deduplicate densely sampled points
    let filtered: Position[] = [rawLngLat[0]];
    for (let i = 1; i < rawLngLat.length; i++) {
      const prev = filtered[filtered.length - 1];
      const curr = rawLngLat[i];
      if (
        Number.isFinite(curr[0]) &&
        Number.isFinite(curr[1]) &&
        Math.hypot(curr[0] - prev[0], curr[1] - prev[1]) >= 0.0035
      ) {
        filtered.push(curr);
      }
    }
    if (filtered.length < 2) {
      filtered.push(rawLngLat[rawLngLat.length - 1]);
    }
    if (filtered.length > 100) {
      try {
        const simpLine = simplify(lineString(filtered), { tolerance: 0.0014, highQuality: false });
        if (simpLine.geometry.coordinates.length >= 3) {
          filtered = simpLine.geometry.coordinates;
        }
      } catch {
        // keep unfiltered
      }
    }

    let smoothedLine: Feature<LineString>;
    try {
      smoothedLine =
        filtered.length >= 3
          ? bezierSpline(lineString(filtered), { resolution: 3500, sharpness: 0.65 })
          : lineString(filtered);
    } catch {
      smoothedLine = lineString(filtered);
    }

    const strokeCoords = smoothedLine.geometry.coordinates;
    const strokeLenKm = Math.max(1, length(smoothedLine, { units: 'kilometers' }));

    // Build the exact closed contour matching the dashed closing line preview
    let rawOffensivePoly: PolyFeat | null = null;
    if (strokeCoords.length >= 3) {
      try {
        const closedRing = [...strokeCoords, strokeCoords[0]];
        const rawPoly = rewind(cleanCoords(polygon([closedRing])), { reverse: false }) as Feature<Polygon>;
        const unkinked = unkinkPolygon(rawPoly);
        const validParts = unkinked.features.filter((f) => area(f) > 2e5);
        rawOffensivePoly = validParts.length > 0 ? safeUnion(validParts) : safeCleanPoly(rawPoly);
      } catch {
        rawOffensivePoly = null;
      }
    }

    // Fallback only if user dragged a nearly straight thin line without enclosing area
    if (!rawOffensivePoly || area(rawOffensivePoly) / 1e6 < 1.5) {
      const corridorKm = Math.max(4.0, Math.min(14, strokeLenKm * 0.16));
      try {
        const buf = buffer(smoothedLine, corridorKm, { units: 'kilometers', steps: 8 }) as
          | PolyFeat
          | undefined;
        rawOffensivePoly = safeCleanPoly(buf);
      } catch {
        rawOffensivePoly = null;
      }
    }

    if (!rawOffensivePoly) {
      return { ok: false, reason: 'Выделите замкнутый участок наступления', state, areaKm2: 0 };
    }

    // Simplify BEFORE intersecting with target zones so shared boundary vertices stay exact
    const preSimpOffensive =
      safeCleanPoly(simplify(rawOffensivePoly, { tolerance: 0.0016, highQuality: true }) as PolyFeat) ??
      rawOffensivePoly;

    const clippedToTheater = safeIntersect(preSimpOffensive, state.theaterPoly);
    if (!clippedToTheater) {
      return { ok: false, reason: 'Область находится вне карты боевых действий', state, areaKm2: 0 };
    }

    // Capture BOTH Enemy Territory AND Grey Zone inside the drawn contour (intersected cleanly on small contour)
    const partEnemy = defenderPoly ? safeIntersect(clippedToTheater, defenderPoly) : null;
    const partGrey = state.standingGreyPoly
      ? safeIntersect(clippedToTheater, state.standingGreyPoly)
      : null;

    let rawDeltaPoly: PolyFeat | null =
      partEnemy && partGrey
        ? safeUnion([partEnemy, partGrey])
        : partEnemy ?? partGrey;

    if (rawDeltaPoly) {
      for (const aw of state.waves) {
        if (aw.faction === faction) {
          rawDeltaPoly = safeDiff(rawDeltaPoly, aw.targetDeltaPoly);
        }
      }
    }

    if (!rawDeltaPoly) {
      return {
        ok: false,
        reason: 'Выделите участок серой зоны или территории противника',
        state,
        areaKm2: 0,
      };
    }

    // Keep polygon parts connected to our frontline (including holes around grey pockets)
    const attackerBorderPts = extractBoundarySamplePoints(attackerPoly, 700);
    const deltaParts = toSinglePolygons(rawDeltaPoly).filter(
      (p) =>
        area(p) / 1e6 >= 0.35 &&
        isDeltaPartConnectedToFront(
          p,
          attackerIndex,
          attackerBorderPts,
          faction,
          state.ruBorderPts,
          waveEntryPt,
        ),
    );

    if (deltaParts.length === 0) {
      return {
        ok: false,
        reason: 'Участок не прилегает к вашей линии фронта',
        state,
        areaKm2: 0,
      };
    }

    const connectedDelta = deltaParts.length === 1 ? deltaParts[0] : safeUnion(deltaParts);
    if (!connectedDelta) {
      return { ok: false, state, areaKm2: 0 };
    }

    const deltaKm2 = area(connectedDelta) / 1e6;
    if (!Number.isFinite(deltaKm2) || deltaKm2 < 1.0) {
      return { ok: false, reason: 'Слишком маленький участок для наступления', state, areaKm2: 0 };
    }

    const deltaEnemyPoly = defenderPoly ? safeIntersect(connectedDelta, defenderPoly) : null;
    const rawEnemyKm2 = deltaEnemyPoly ? area(deltaEnemyPoly) / 1e6 : 0;
    const deltaEnemyKm2 = Math.max(0, Math.min(deltaKm2, Number.isFinite(rawEnemyKm2) ? rawEnemyKm2 : 0));
    const deltaGreyKm2 = Math.max(0, deltaKm2 - deltaEnemyKm2);

    const requestedGreyShare =
      deltaEnemyKm2 <= 0.05
        ? 1
        : deltaGreyKm2 > 0.15
          ? Math.max(0.15, Math.min(0.65, deltaGreyKm2 / Math.max(0.5, deltaKm2)))
          : 0;

    const { mult, hint } = evaluateTerrainSpeed(connectedDelta);
    const { grid: fieldGrid, effectiveGreyShare } = buildWaveFieldGrid(
      connectedDelta,
      deltaEnemyPoly,
      requestedGreyShare,
      attackerIndex,
      attackerPoly,
      faction,
      state.ruBorderPts,
      waveEntryPt,
    );

    // Trim any active wave's pending rearGreyTargetPoly so two waves never fight over the same cells
    const updatedExistingWaves = state.waves.map((aw) => {
      if (!aw.rearGreyTargetPoly) return aw;
      try {
        if (!booleanIntersects(aw.rearGreyTargetPoly, connectedDelta)) return aw;
      } catch {
        // continue to trim
      }
      const trimmedRear = pruneTinySliverParts(safeDiff(aw.rearGreyTargetPoly, connectedDelta), 0.35);
      if (!trimmedRear) {
        return {
          ...aw,
          rearGreyTargetPoly: null,
          rearGreyGrid: null,
          rearGreyKm2: 0,
        };
      }
      return {
        ...aw,
        rearGreyTargetPoly: trimmedRear,
        rearGreyGrid: buildRearGreyFieldGrid(trimmedRear, aw.targetDeltaPoly, aw.rearGreyWidthKm, aw.fieldGrid),
        rearGreyKm2: area(trimmedRear) / 1e6,
      };
    });

    const leadSamplePts = extractBoundarySamplePoints(connectedDelta, 18);

    const rearGrey = computeRearGreyForDelta(
      connectedDelta,
      attackerPoly,
      defenderPoly,
      state.standingGreyPoly,
      updatedExistingWaves,
      state.greyZoneWidthKm,
      fieldGrid,
    );

    const startGreyProgress = effectiveGreyShare;

    const wave: ActiveFrontlineWave = {
      id: `wave_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      faction,
      targetDeltaPoly: connectedDelta,
      fieldGrid,
      rearGreyTargetPoly: rearGrey.targetPoly,
      rearGreyGrid: rearGrey.grid,
      rearGreyProgress: 0,
      rearGreyKm2: rearGrey.areaKm2,
      rearGreyWidthKm: state.greyZoneWidthKm,
      greyShare: effectiveGreyShare,
      greyProgress: startGreyProgress,
      captureProgress: 0,
      terrainSpeedMult: mult,
      terrainHint: hint,
      areaKm2: deltaKm2,
      deltaEnemyKm2,
      deltaGreyKm2,
      ageSec: 0,
      leadSamplePts,
    };

    return {
      ok: true,
      state: {
        ...state,
        waves: [...updatedExistingWaves, wave],
      },
      areaKm2: deltaKm2,
    };
  } catch {
    return {
      ok: false,
      reason: 'Не удалось обработать контур — обведите участок плавнее',
      state,
      areaKm2: 0,
    };
  }
}

/**
 * Re-carves trailing post-capture Grey Zones on the enemy side of captured borders
 * whenever the player changes the Grey Zone width slider (0..6 km).
 */
export function setFrontlineGreyWidth(
  state: FrontlineState,
  widthKm: number,
): FrontlineState {
  const clampedWidth = Math.max(0, Math.min(6, Number.isFinite(widthKm) ? widthKm : 2.0));
  if (Math.abs(clampedWidth - state.greyZoneWidthKm) < 0.05) {
    return {
      ...state,
      greyZoneWidthKm: clampedWidth,
    };
  }

  let bluePoly = state.bluePoly;
  let redPoly = state.redPoly;
  let redVisualPoly = state.redVisualPoly;
  let standingGreyPoly = state.standingGreyPoly;

  // 1. Restore previously carved rear grey bands back to their defending faction
  for (const rec of state.postCaptureRecords) {
    if (!rec.carvedGreyPoly || !hasValidRings(rec.carvedGreyPoly)) continue;
    const attackerPoly = rec.defenderFaction === 'red' ? bluePoly : redPoly;
    const restore = attackerPoly ? safeDiff(rec.carvedGreyPoly, attackerPoly) : rec.carvedGreyPoly;
    standingGreyPoly = pruneTinySliverParts(safeDiff(standingGreyPoly, rec.carvedGreyPoly), 0.08);
    if (!restore) continue;
    if (rec.defenderFaction === 'red') {
      redPoly = redPoly ? safeUnion([redPoly, restore]) : restore;
      const restoreUa = safeIntersect(restore, state.uaHomePoly);
      if (restoreUa) {
        redVisualPoly = redVisualPoly ? safeUnion([redVisualPoly, restoreUa]) : restoreUa;
      }
    } else {
      bluePoly = bluePoly ? safeUnion([bluePoly, restore]) : restore;
    }
  }

  // 2. Re-carve smooth fresh rear grey bands at the new width behind each captured polygon
  const nextRecords: FrontlineCaptureRecord[] = [];
  for (const rec of state.postCaptureRecords) {
    const attackerPoly = rec.defenderFaction === 'red' ? bluePoly : redPoly;
    let defenderPoly = rec.defenderFaction === 'red' ? redPoly : bluePoly;
    let carvedGreyPoly: PolyFeat | null = null;

    if (clampedWidth >= 0.15 && defenderPoly && hasValidRings(rec.fillPoly)) {
      try {
        const outerBuf = buffer(rec.fillPoly, clampedWidth, {
          units: 'kilometers',
          steps: 8,
        }) as PolyFeat | undefined;
        const rawRear = outerBuf ? safeIntersect(outerBuf, defenderPoly) : null;
        const diffedRear = rawRear
          ? attackerPoly
            ? safeDiff(rawRear, attackerPoly)
            : rawRear
          : null;
        const cleanRear = smoothRearGreyBand(diffedRear, rec.fillPoly, attackerPoly, defenderPoly);
        if (cleanRear && hasValidRings(cleanRear)) {
          carvedGreyPoly = cleanRear;
          defenderPoly = pruneTinySliverParts(safeDiff(defenderPoly, cleanRear), 0.25);
          if (rec.defenderFaction === 'red' && redVisualPoly) {
            redVisualPoly = pruneTinySliverParts(safeDiff(redVisualPoly, cleanRear), 0.25);
          }
          standingGreyPoly = standingGreyPoly
            ? safeUnion([standingGreyPoly, cleanRear])
            : cleanRear;
        }
      } catch {
        // ignore buffer edge case
      }
    }

    if (rec.defenderFaction === 'red') {
      redPoly = defenderPoly;
    } else {
      bluePoly = defenderPoly;
    }
    nextRecords.push({
      fillPoly: rec.fillPoly,
      defenderFaction: rec.defenderFaction,
      carvedGreyPoly,
    });
  }

  // 3. Also refresh any currently active waves' trailing rear grey target
  const nextWaves = state.waves.map((w) => {
    const attackerPoly = w.faction === 'blue' ? bluePoly : redPoly;
    const defenderPoly = w.faction === 'blue' ? redPoly : bluePoly;
    const rg = computeRearGreyForDelta(
      w.targetDeltaPoly,
      attackerPoly,
      defenderPoly,
      standingGreyPoly,
      [],
      clampedWidth,
      w.fieldGrid,
    );
    return {
      ...w,
      rearGreyTargetPoly: rg.targetPoly,
      rearGreyGrid: rg.grid,
      rearGreyKm2: rg.areaKm2,
      rearGreyWidthKm: clampedWidth,
    };
  });

  const blueIndex = buildPolyIndex(bluePoly);
  const redIndex = buildPolyIndex(redPoly);
  const greyIndex = buildPolyIndex(standingGreyPoly);
  const contactPts = computeFrontContactPts(
    bluePoly,
    redIndex,
    greyIndex,
    standingGreyPoly,
    redVisualPoly,
  );
  const blueKm2 = bluePoly ? area(bluePoly) / 1e6 : 0;
  const redKm2 = redPoly ? area(redPoly) / 1e6 : 0;
  const redVisualKm2 = redVisualPoly ? area(redVisualPoly) / 1e6 : 0;
  const standingGreyKm2 = standingGreyPoly ? area(standingGreyPoly) / 1e6 : 0;

  return {
    ...state,
    greyZoneWidthKm: clampedWidth,
    bluePoly,
    redPoly,
    redVisualPoly,
    standingGreyPoly,
    blueIndex,
    redIndex,
    greyIndex,
    contactPts,
    blueKm2,
    redKm2,
    redVisualKm2,
    standingGreyKm2,
    postCaptureRecords: nextRecords,
    waves: nextWaves,
  };
}

function promoteAgedUaPatches(
  patches: FrontlineCapturedPatch[],
  currentDayExact: number,
  existingGreenPoly: PolyFeat | null,
): {
  freshPatches: FrontlineCapturedPatch[];
  cyanPoly: PolyFeat | null;
  greenPoly: PolyFeat | null;
  promotedKm2: number;
} {
  const stillFresh: FrontlineCapturedPatch[] = [];
  const agedPolys: PolyFeat[] = [];
  let promotedKm2 = 0;

  for (let i = 0; i < patches.length; i++) {
    const p = patches[i];
    if (!hasValidRings(p.poly)) continue;
    if (currentDayExact - p.capturedAtDay >= 1.0) {
      agedPolys.push(p.poly);
      promotedKm2 += area(p.poly) / 1e6;
    } else {
      stillFresh.push(p);
    }
  }

  let nextGreen = existingGreenPoly;
  if (agedPolys.length > 0) {
    nextGreen = nextGreen ? safeUnion([nextGreen, ...agedPolys]) : safeUnion(agedPolys);
  }
  const nextCyan =
    stillFresh.length > 0 ? safeUnion(stillFresh.map((p) => p.poly)) : null;

  return {
    freshPatches: stillFresh,
    cyanPoly: nextCyan,
    greenPoly: nextGreen,
    promotedKm2,
  };
}

/**
 * Immediately advances the Frontline simulation clock by +1 full game day and transitions
 * any freshly captured Ukrainian territories (>= 1 game day old) from cyan to green.
 */
export function advanceFrontlineOneDay(state: FrontlineState): FrontlineState {
  const nextDayExact = state.gameDayExact + 1.0;
  const promoted = promoteAgedUaPatches(
    state.uaFreshPatches,
    nextDayExact,
    state.uaLiberatedGreenPoly,
  );
  return {
    ...state,
    simTimeSec: state.simTimeSec + FRONTLINE_SECONDS_PER_GAME_DAY,
    gameDayExact: nextDayExact,
    uaFreshPatches: promoted.freshPatches,
    uaCapturedCyanPoly: promoted.cyanPoly,
    uaLiberatedGreenPoly: promoted.greenPoly,
  };
}

/**
 * Advances active manual offensive wave animations AND game days smoothly via requestAnimationFrame.
 */
export function stepFrontlineState(
  state: FrontlineState,
  dtSec: number,
  speedMult: FrontlineSpeed,
  paused: boolean,
  captureDurationSec = 4.0,
): { state: FrontlineState; events: FrontlineCombatEvent[]; changedGeometry: boolean } {
  const events: FrontlineCombatEvent[] = [];
  if (paused || dtSec <= 0) {
    return { state, events, changedGeometry: false };
  }

  const effDt = Math.min(0.08, dtSec) * speedMult;
  const nextSimTimeSec = state.simTimeSec + effDt;
  const nextGameDayExact = state.gameDayExact + effDt / FRONTLINE_SECONDS_PER_GAME_DAY;

  const dur = Math.max(0.8, Math.min(20, Number.isFinite(captureDurationSec) ? captureDurationSec : 4.0));
  let bluePoly = state.bluePoly;
  let redPoly = state.redPoly;
  let redVisualPoly = state.redVisualPoly;
  let standingGreyPoly = state.standingGreyPoly;
  let uaFreshPatches = state.uaFreshPatches;
  let uaCapturedCyanPoly = state.uaCapturedCyanPoly;
  let uaLiberatedGreenPoly = state.uaLiberatedGreenPoly;
  let ruCapturedPoly = state.ruCapturedPoly;
  let postCaptureRecords = state.postCaptureRecords;
  let changedGeometry = false;
  let patchesDirty = false;
  let netBlueCapturedKm2 = state.netBlueCapturedKm2;

  const nextWaves: ActiveFrontlineWave[] = [];
  for (const w of state.waves) {
    const nextAge = w.ageSec + effDt;
    const gs = w.greyShare;
    let nextGrey = w.greyProgress;
    let nextCapture = w.captureProgress;
    let nextRearGrey = w.rearGreyProgress;

    if (gs >= 0.99) {
      // Pure Grey Zone contour: faction color and trailing rear Grey advance together at identical smooth speed
      nextGrey = 1;
      const stepFrac = (effDt / (dur * 0.85)) * w.terrainSpeedMult;
      nextCapture = Math.min(1, w.captureProgress + stepFrac);
      if (w.rearGreyTargetPoly) {
        nextRearGrey = Math.min(1, w.rearGreyProgress + stepFrac);
      }
    } else {
      // Enemy OR Combined Grey + Enemy contour: everything moves simultaneously from t=0 with zero phase pauses
      nextGrey = Math.min(
        1,
        w.greyProgress + (((1 - gs) * effDt) / (dur * 0.68)) * w.terrainSpeedMult,
      );
      const captureCap = nextGrey >= 0.995 ? 1 : Math.min(0.99, nextGrey * 0.92);
      nextCapture = Math.min(
        captureCap,
        w.captureProgress + (effDt / dur) * w.terrainSpeedMult,
      );
      if (w.rearGreyTargetPoly) {
        const syncTarget = Math.min(1, nextGrey * 0.55 + nextCapture * 0.45);
        nextRearGrey = Math.max(
          w.rearGreyProgress,
          Math.min(1, Math.max(syncTarget, w.rearGreyProgress + (effDt / dur) * w.terrainSpeedMult)),
        );
      }
    }

    const rearDone = !w.rearGreyTargetPoly || nextRearGrey >= 0.996;
    if (nextCapture >= 0.998 && rearDone) {
      // Micro-buffer subtraction & matching clipped union prevent any 1px border slivers
      let erasePoly: PolyFeat = w.targetDeltaPoly;
      let fillPoly: PolyFeat = w.targetDeltaPoly;
      try {
        const b = buffer(w.targetDeltaPoly, 0.04, { units: 'kilometers', steps: 2 }) as
          | PolyFeat
          | undefined;
        if (b && hasValidRings(b)) {
          erasePoly = b;
          fillPoly = safeIntersect(b, state.theaterPoly) ?? w.targetDeltaPoly;
        }
      } catch {
        // fallback to exact delta
      }

      if (w.faction === 'blue') {
        bluePoly = bluePoly ? safeUnion([bluePoly, fillPoly]) : fillPoly;
        redPoly = pruneTinySliverParts(safeDiff(redPoly, erasePoly), 0.25);
        redVisualPoly = pruneTinySliverParts(safeDiff(redVisualPoly, erasePoly), 0.25);
        standingGreyPoly = pruneTinySliverParts(safeDiff(standingGreyPoly, erasePoly), 0.12);
        netBlueCapturedKm2 += w.areaKm2;

        // Track Ukrainian-territory captures (cyan -> green after 1 day) separately from Russian-territory captures (always cyan)
        const uaFill = pruneTinySliverParts(safeIntersect(fillPoly, state.uaHomePoly), 0.12);
        if (uaFill) {
          uaFreshPatches = [...uaFreshPatches, { poly: uaFill, capturedAtDay: nextGameDayExact }];
          patchesDirty = true;
        }
        const ruFill = pruneTinySliverParts(safeIntersect(fillPoly, state.ruHomePoly), 0.12);
        if (ruFill) {
          ruCapturedPoly = ruCapturedPoly ? safeUnion([ruCapturedPoly, ruFill]) : ruFill;
        }
      } else {
        redPoly = redPoly ? safeUnion([redPoly, fillPoly]) : fillPoly;
        bluePoly = pruneTinySliverParts(safeDiff(bluePoly, erasePoly), 0.25);
        standingGreyPoly = pruneTinySliverParts(safeDiff(standingGreyPoly, erasePoly), 0.12);
        netBlueCapturedKm2 -= w.areaKm2;

        const uaFill = pruneTinySliverParts(safeIntersect(fillPoly, state.uaHomePoly), 0.15);
        if (uaFill) {
          redVisualPoly = redVisualPoly ? safeUnion([redVisualPoly, uaFill]) : uaFill;
        }
        if (uaFreshPatches.length > 0) {
          const nextPatches: FrontlineCapturedPatch[] = [];
          for (const p of uaFreshPatches) {
            const trimmed = pruneTinySliverParts(safeDiff(p.poly, erasePoly), 0.12);
            if (trimmed) nextPatches.push({ poly: trimmed, capturedAtDay: p.capturedAtDay });
          }
          uaFreshPatches = nextPatches;
          patchesDirty = true;
        }
        if (uaLiberatedGreenPoly) {
          uaLiberatedGreenPoly = pruneTinySliverParts(
            safeDiff(uaLiberatedGreenPoly, erasePoly),
            0.12,
          );
        }
        if (ruCapturedPoly) {
          ruCapturedPoly = pruneTinySliverParts(safeDiff(ruCapturedPoly, erasePoly), 0.12);
        }
      }

      // Trim any older carved grey bands clipped by this new capture
      if (postCaptureRecords.length > 0) {
        postCaptureRecords = postCaptureRecords.map((rec) => {
          if (!rec.carvedGreyPoly) return rec;
          const trimmed = pruneTinySliverParts(safeDiff(rec.carvedGreyPoly, erasePoly), 0.08);
          return { ...rec, carvedGreyPoly: trimmed };
        });
      }

      // Commit the trailing smooth Grey Zone into standingGreyPoly strictly disjoint from attacker
      const attackerPolyNow = w.faction === 'blue' ? bluePoly : redPoly;
      let defenderPolyNow = w.faction === 'blue' ? redPoly : bluePoly;
      let carvedGreyPoly: PolyFeat | null = null;
      if (state.greyZoneWidthKm >= 0.15 && defenderPolyNow) {
        if (w.rearGreyTargetPoly && Math.abs(w.rearGreyWidthKm - state.greyZoneWidthKm) < 0.05) {
          const clippedRear = safeIntersect(w.rearGreyTargetPoly, defenderPolyNow);
          const diffedRear = clippedRear
            ? attackerPolyNow
              ? safeDiff(clippedRear, attackerPolyNow)
              : clippedRear
            : null;
          const cleanRear = keepFrontAttachedParts(diffedRear, fillPoly, 0.35, 0.12);
          if (cleanRear && hasValidRings(cleanRear)) {
            carvedGreyPoly = cleanRear;
            defenderPolyNow = pruneTinySliverParts(safeDiff(defenderPolyNow, cleanRear), 0.25);
            if (w.faction === 'blue' && redVisualPoly) {
              redVisualPoly = pruneTinySliverParts(safeDiff(redVisualPoly, cleanRear), 0.25);
            }
            standingGreyPoly = standingGreyPoly
              ? safeUnion([standingGreyPoly, cleanRear])
              : cleanRear;
          }
        } else {
          try {
            const outerBuf = buffer(fillPoly, state.greyZoneWidthKm, {
              units: 'kilometers',
              steps: 8,
            }) as PolyFeat | undefined;
            const rawRear = outerBuf ? safeIntersect(outerBuf, defenderPolyNow) : null;
            const diffedRear = rawRear
              ? attackerPolyNow
                ? safeDiff(rawRear, attackerPolyNow)
                : rawRear
              : null;
            const cleanRear = smoothRearGreyBand(diffedRear, fillPoly, attackerPolyNow, defenderPolyNow);
            if (cleanRear && hasValidRings(cleanRear)) {
              carvedGreyPoly = cleanRear;
              defenderPolyNow = pruneTinySliverParts(safeDiff(defenderPolyNow, cleanRear), 0.25);
              if (w.faction === 'blue' && redVisualPoly) {
                redVisualPoly = pruneTinySliverParts(safeDiff(redVisualPoly, cleanRear), 0.25);
              }
              standingGreyPoly = standingGreyPoly
                ? safeUnion([standingGreyPoly, cleanRear])
                : cleanRear;
            }
          } catch {
            // ignore buffer edge case
          }
        }
      }
      if (w.faction === 'blue') {
        redPoly = defenderPolyNow;
      } else {
        bluePoly = defenderPolyNow;
      }

      // Guarantee strict disjointness: standingGreyPoly never overlaps committed cyan/green/RF patches
      const greySubtract = standingGreyPoly;
      if (greySubtract) {
        if (uaFreshPatches.length > 0) {
          uaFreshPatches = uaFreshPatches
            .map((p) => {
              const t = pruneTinySliverParts(safeDiff(p.poly, greySubtract), 0.12);
              return t ? { poly: t, capturedAtDay: p.capturedAtDay } : null;
            })
            .filter((p): p is FrontlineCapturedPatch => p !== null);
          patchesDirty = true;
        }
        if (uaLiberatedGreenPoly) {
          uaLiberatedGreenPoly = pruneTinySliverParts(
            safeDiff(uaLiberatedGreenPoly, greySubtract),
            0.12,
          );
        }
        if (ruCapturedPoly) {
          ruCapturedPoly = pruneTinySliverParts(safeDiff(ruCapturedPoly, greySubtract), 0.12);
        }
      }

      // Absorb stranded grey pockets cut off behind the newly advanced front (zero enemy contact)
      if (standingGreyPoly && defenderPolyNow) {
        const greyPartsNow = toSinglePolygons(standingGreyPoly);
        const keepGrey: Feature<Polygon>[] = [];
        const absorbGrey: Feature<Polygon>[] = [];
        for (const gp of greyPartsNow) {
          const km2 = area(gp) / 1e6;
          if (km2 < 18.0) {
            let touchesDef = false;
            try {
              touchesDef = booleanIntersects(gp, defenderPolyNow);
            } catch {
              touchesDef = true;
            }
            if (!touchesDef) {
              absorbGrey.push(gp);
              continue;
            }
          }
          keepGrey.push(gp);
        }
        if (absorbGrey.length > 0) {
          standingGreyPoly = keepGrey.length === 1 ? keepGrey[0] : keepGrey.length > 1 ? safeUnion(keepGrey) : null;
          const absorbedUnion = safeUnion(absorbGrey);
          if (absorbedUnion) {
            if (w.faction === 'blue') {
              bluePoly = bluePoly ? safeUnion([bluePoly, absorbedUnion]) : absorbedUnion;
              const absUa = pruneTinySliverParts(safeIntersect(absorbedUnion, state.uaHomePoly), 0.1);
              if (absUa) {
                uaFreshPatches = [...uaFreshPatches, { poly: absUa, capturedAtDay: nextGameDayExact }];
                patchesDirty = true;
              }
              const absRu = pruneTinySliverParts(safeIntersect(absorbedUnion, state.ruHomePoly), 0.1);
              if (absRu) {
                ruCapturedPoly = ruCapturedPoly ? safeUnion([ruCapturedPoly, absRu]) : absRu;
              }
            } else {
              redPoly = redPoly ? safeUnion([redPoly, absorbedUnion]) : absorbedUnion;
              const absUa = pruneTinySliverParts(safeIntersect(absorbedUnion, state.uaHomePoly), 0.1);
              if (absUa) {
                redVisualPoly = redVisualPoly ? safeUnion([redVisualPoly, absUa]) : absUa;
              }
            }
          }
        }
      }

      postCaptureRecords = [
        ...postCaptureRecords,
        {
          fillPoly,
          defenderFaction: w.faction === 'blue' ? 'red' : 'blue',
          carvedGreyPoly,
        },
      ];

      if (bluePoly && countPolyVertices(bluePoly) > 7500) {
        bluePoly =
          safeCleanPoly(simplify(bluePoly, { tolerance: 0.0012, highQuality: false }) as PolyFeat) ??
          bluePoly;
      }
      if (redPoly && countPolyVertices(redPoly) > 7500) {
        redPoly =
          safeCleanPoly(simplify(redPoly, { tolerance: 0.0012, highQuality: false }) as PolyFeat) ??
          redPoly;
      }

      changedGeometry = true;

      if (w.areaKm2 >= 5) {
        events.push({
          id: `cap_${w.id}`,
          kind: 'capture',
          message: `Занято +${Math.round(w.areaKm2).toLocaleString('ru-RU')} км²${w.terrainHint ? ` (${w.terrainHint})` : ''}`,
        });
      }
    } else {
      nextWaves.push({
        ...w,
        ageSec: nextAge,
        greyProgress: nextGrey,
        captureProgress: nextCapture,
        rearGreyProgress: nextRearGrey,
      });
    }
  }

  // Promote any UA captured patches that reached >= 1 game day of control into Green
  const hasAgedPatch = uaFreshPatches.some((p) => nextGameDayExact - p.capturedAtDay >= 1.0);
  if (patchesDirty || hasAgedPatch) {
    const promoted = promoteAgedUaPatches(
      uaFreshPatches,
      nextGameDayExact,
      uaLiberatedGreenPoly,
    );
    uaFreshPatches = promoted.freshPatches;
    uaCapturedCyanPoly = promoted.cyanPoly;
    uaLiberatedGreenPoly = promoted.greenPoly;
    if (promoted.promotedKm2 >= 1) {
      changedGeometry = true;
    }
  }

  let blueIndex = state.blueIndex;
  let redIndex = state.redIndex;
  let greyIndex = state.greyIndex;
  let contactPts = state.contactPts;
  let blueKm2 = state.blueKm2;
  let redKm2 = state.redKm2;
  let redVisualKm2 = state.redVisualKm2;
  let ruCapturedKm2 = state.ruCapturedKm2;
  let standingGreyKm2 = state.standingGreyKm2;

  if (changedGeometry) {
    blueIndex = buildPolyIndex(bluePoly);
    redIndex = buildPolyIndex(redPoly);
    greyIndex = buildPolyIndex(standingGreyPoly);
    contactPts = computeFrontContactPts(
      bluePoly,
      redIndex,
      greyIndex,
      standingGreyPoly,
      redVisualPoly,
    );

    blueKm2 = bluePoly ? area(bluePoly) / 1e6 : 0;
    redKm2 = redPoly ? area(redPoly) / 1e6 : 0;
    redVisualKm2 = redVisualPoly ? area(redVisualPoly) / 1e6 : 0;
    ruCapturedKm2 = ruCapturedPoly ? area(ruCapturedPoly) / 1e6 : 0;
    standingGreyKm2 = standingGreyPoly ? area(standingGreyPoly) / 1e6 : 0;
  }

  return {
    state: {
      ...state,
      bluePoly,
      redPoly,
      redVisualPoly,
      standingGreyPoly,
      uaFreshPatches,
      uaCapturedCyanPoly,
      uaLiberatedGreenPoly,
      ruCapturedPoly,
      blueIndex,
      redIndex,
      greyIndex,
      contactPts,
      blueKm2,
      redKm2,
      redVisualKm2,
      ruCapturedKm2,
      standingGreyKm2,
      netBlueCapturedKm2,
      postCaptureRecords,
      waves: nextWaves,
      simTimeSec: nextSimTimeSec,
      gameDayExact: nextGameDayExact,
    },
    events,
    changedGeometry,
  };
}

export function computeFrontlineStats(state: FrontlineState): FrontlineStats {
  let greyDelta = 0;
  let blueDelta = 0;
  let redDelta = 0;
  let waveBlueCapture = 0;
  let activeTerrainHint: string | null = null;

  for (const w of state.waves) {
    if (!activeTerrainHint && w.terrainHint) {
      activeTerrainHint = w.terrainHint;
    }
    const gs = w.greyShare;
    let capturedKm2 = 0;
    let greyedEnemyKm2 = 0;
    if (gs <= 0.001) {
      capturedKm2 = w.areaKm2 * w.captureProgress;
      greyedEnemyKm2 = w.deltaEnemyKm2 * w.greyProgress;
    } else if (gs >= 0.999) {
      capturedKm2 = w.areaKm2 * w.captureProgress;
      greyedEnemyKm2 = 0;
    } else {
      const greyFracCap = Math.min(1, w.captureProgress / gs);
      const enemyFracGrey =
        w.greyProgress <= gs ? 0 : Math.min(1, (w.greyProgress - gs) / (1 - gs));
      const enemyFracCap = Math.min(
        enemyFracGrey,
        w.captureProgress <= gs * 0.35
          ? 0
          : (w.captureProgress - gs * 0.35) / Math.max(0.05, 1 - gs * 0.35),
      );
      capturedKm2 = w.deltaGreyKm2 * greyFracCap + w.deltaEnemyKm2 * enemyFracCap;
      greyedEnemyKm2 = w.deltaEnemyKm2 * enemyFracGrey;
    }
    const rearGreyActiveKm2 = w.rearGreyKm2 * w.rearGreyProgress;

    if (w.faction === 'blue') {
      redDelta -= greyedEnemyKm2 + rearGreyActiveKm2;
      greyDelta += greyedEnemyKm2 + rearGreyActiveKm2 - capturedKm2;
      blueDelta += capturedKm2;
      waveBlueCapture += capturedKm2;
    } else {
      blueDelta -= greyedEnemyKm2 + rearGreyActiveKm2;
      greyDelta += greyedEnemyKm2 + rearGreyActiveKm2 - capturedKm2;
      redDelta += capturedKm2;
      waveBlueCapture -= capturedKm2;
    }
  }

  // Balance bar compares Ukraine-controlled area (+ captured RF) against occupied UA + grey zone
  const adjBlue = Math.max(0, state.blueKm2 + blueDelta);
  const adjRedOccupied = Math.max(0, state.redVisualKm2 + redDelta * 0.5);
  const greyKm2 = Math.max(0, state.standingGreyKm2 + greyDelta);
  const denom = Math.max(1, adjBlue + adjRedOccupied + greyKm2);

  const bluePct = (adjBlue / denom) * 100;
  const redPct = (adjRedOccupied / denom) * 100;
  const greyPct = Math.max(0, 100 - bluePct - redPct);

  const liveNetBlueKm2 = state.netBlueCapturedKm2 + waveBlueCapture;
  const capturedNetKm2 =
    state.playerFaction === 'blue' ? liveNetBlueKm2 : -liveNetBlueKm2;

  const gameDay = Math.floor(state.gameDayExact + 1e-9) + 1;
  const totalDayMinutes = Math.floor((((state.gameDayExact % 1) + 1) % 1) * 1440 + 1e-6) % 1440;
  const gameHour = Math.floor(totalDayMinutes / 60);
  const gameMinute = totalDayMinutes % 60;

  return {
    bluePct,
    greyPct,
    redPct,
    blueKm2: adjBlue,
    redKm2: adjRedOccupied,
    greyKm2,
    ruCapturedKm2: state.ruCapturedKm2,
    capturedNetKm2,
    activeWavesCount: state.waves.length,
    activeCauldronsCount: 0,
    activeTerrainHint,
    gameDay,
    gameHour,
    gameMinute,
  };
}

export function getPolyCoordsList(poly: PolyFeat | null): Position[][][] {
  if (!poly) return [];
  return poly.geometry.type === 'Polygon' ? [poly.geometry.coordinates] : poly.geometry.coordinates;
}
