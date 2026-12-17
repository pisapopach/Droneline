import {
  RUSSIAN_AIRBASE_PRESETS,
  RUSSIAN_AIRCRAFT_BY_ID,
  type RussianAircraftId,
} from './airfields';
import {
  AIR_DEFENSE_BY_ID,
  BUILDING_BY_ID,
  BUILDINGS,
  MUNITION_BY_ID,
  RU_AIRFIELD_AI_COST,
  type AirDefenseId,
  type AltitudeMode,
  type BuildingId,
  type MunitionId,
} from './munitions';
import {
  computeBearingDeg,
  haversineDistanceKm,
  isBlackOrAzovSeaPoint,
  isFlightPathAllowed,
  resolveAirspaceBypassRoute,
} from '../utils/geoBoundaries';
import {
  buildThreateningPvoCircles,
  computeAiEvadePvoRoute,
  getAiSalvoFanOptions,
  type PlannerPvoLike,
} from '../utils/aiRoutePlanner';
import {
  AI_DEEP_REAR_MIN_KM,
  AI_FORWARD_BELT_MAX_KM,
  AI_FORWARD_BELT_MIN_KM,
  AI_MID_REAR_MIN_KM,
  getDistanceFromFrontlineKm,
  isFactionPlacementAllowed,
  isFactionTargetAllowed,
} from '../utils/frontline2026';

export type AiWaveType = 'daily' | 'medium_massive' | 'massive';

export interface AiDirectorOptions {
  currentDay: number;
  waveType: AiWaveType;
  forceDailyKab: boolean;
}

export interface InitialBuildingTemplate {
  id: string;
  label: string;
  buildingId: BuildingId;
  lat: number;
  lng: number;
}

export interface AiLaunchOrigin {
  id: string;
  name: string;
  lat: number;
  lng: number;
}

export interface AiLauncherSpawn {
  id: string;
  munitionId: MunitionId;
  lat: number;
  lng: number;
  ammo: number;
  headingDeg: number;
  originName: string;
  isNavalShip?: boolean;
}

export interface AiWaveStrikeOrder {
  launcherId: string;
  munitionId: MunitionId;
  lowAltitude?: boolean;
  altitudeMode?: AltitudeMode;
  climbAtProgress?: number;
  postClimbAltitudeMode?: AltitudeMode;
  waypoints: Array<{ lat: number; lng: number }>;
  targetBuildingId?: string;
  targetPvoId?: string;
  delaySec: number;
  originName: string;
  aiEvadePvo?: boolean;
  preferEvadeSide?: -1 | 1;
  aiAutonomousHunt?: boolean;
}

export interface AiAirfieldSortieOrder {
  airfieldPresetId: string;
  airfieldId?: string;
  aircraftId: RussianAircraftId;
  missileCount: number;
  launchPoint: { lat: number; lng: number };
  missileWaypoints: Array<{ lat: number; lng: number }>;
  targetBuildingId?: string;
  targetPvoId?: string;
  delaySec: number;
  isInterceptor?: boolean;
  patrolCenter?: { lat: number; lng: number };
  aiEvadePvo?: boolean;
  preferEvadeSide?: -1 | 1;
}

export const AI_STARTING_MONEY = 850;
export const AI_FIRST_WAVE_PREP_SEC = 10;
export const AI_LAUNCHER_KILL_BOUNTY = 90;
export const AI_PVO_KILL_BOUNTY = 110;
export const AI_SHIP_COST = 820;
export const AI_DECOY_PVO_COST = 45;
export const AI_DECOY_POP_BOUNTY = 15;

export const AI_RU_PVO_IDS: AirDefenseId[] = [
  'ru-mg-pickup',
  'pantsir-s1',
  'tor-m2',
  'buk-m3',
  's400',
  'osa',
  'tunguska',
  's300vm',
  'ru-radar',
];

export function getAiBuildingBounty(buildingId: BuildingId): number {
  const maxHp = BUILDING_BY_ID[buildingId].maxHp;
  return Math.max(120, Math.round(maxHp * 0.9));
}

export const INITIAL_AI_BUILDINGS: InitialBuildingTemplate[] = [
  { id: 'ai_bldg_kyiv', label: 'Киев (ТЭС)', buildingId: 'power-plant', lat: 50.4501, lng: 30.5234 },
  { id: 'ai_bldg_kharkiv', label: 'Харьков (Завод)', buildingId: 'factory', lat: 49.9935, lng: 36.2304 },
  { id: 'ai_bldg_dnipro', label: 'Днепр (Склад БК)', buildingId: 'ammo-depot', lat: 48.4647, lng: 35.0462 },
  { id: 'ai_bldg_odesa', label: 'Одесса (Порт)', buildingId: 'port', lat: 46.4825, lng: 30.7233 },
  { id: 'ai_bldg_zap', label: 'Запорожье (Меткомбинат)', buildingId: 'metallurgy', lat: 47.8388, lng: 35.1396 },
  { id: 'ai_bldg_kremenchuk', label: 'Кременчуг (НПЗ)', buildingId: 'oil-depot', lat: 49.0658, lng: 33.41 },
  { id: 'ai_bldg_lviv', label: 'Львов (Ж/Д узел)', buildingId: 'railway-hub', lat: 49.8397, lng: 24.0297 },
  { id: 'ai_bldg_mykolaiv', label: 'Николаев (Порт)', buildingId: 'port', lat: 46.975, lng: 31.9946 },
  { id: 'ai_bldg_vinnytsia', label: 'Винница (Штаб / КП)', buildingId: 'command-center', lat: 49.2331, lng: 28.4682 },
  { id: 'ai_bldg_poltava', label: 'Полтава (Воен. база)', buildingId: 'military-base', lat: 49.5883, lng: 34.5514 },
  { id: 'ai_bldg_kryvyi', label: 'Кривой Рог (Меткомбинат)', buildingId: 'metallurgy', lat: 47.9105, lng: 33.3918 },
  { id: 'ai_bldg_chernihiv', label: 'Чернигов (Воен. база)', buildingId: 'military-base', lat: 51.4982, lng: 31.2893 },
  { id: 'ai_bldg_sumy', label: 'Сумы (Заправка)', buildingId: 'gas-station', lat: 50.9077, lng: 34.7981 },
  { id: 'ai_bldg_cherkasy', label: 'Черкассы (Мост)', buildingId: 'bridge', lat: 49.4444, lng: 32.0598 },
  { id: 'ai_bldg_zhytomyr', label: 'Житомир (Склад БК)', buildingId: 'ammo-depot', lat: 50.2547, lng: 28.6587 },
  { id: 'ai_bldg_khmel', label: 'Хмельницкий (ТЭС)', buildingId: 'power-plant', lat: 49.4229, lng: 26.9871 },
  { id: 'ai_bldg_rivne', label: 'Ровно (Ж/Д узел)', buildingId: 'railway-hub', lat: 50.6199, lng: 26.2516 },
  { id: 'ai_bldg_ivano', label: 'Ивано-Франковск (Квартал)', buildingId: 'residential', lat: 48.9226, lng: 24.7111 },
];

export const INITIAL_AI_ENEMY_BUILDINGS: InitialBuildingTemplate[] = [
  { id: 'ai_ru_voronezh', label: 'Воронеж (Воен. база)', buildingId: 'military-base', lat: 51.672, lng: 39.184 },
  { id: 'ai_ru_lipetsk', label: 'Липецк (Завод)', buildingId: 'factory', lat: 52.608, lng: 39.599 },
  { id: 'ai_ru_orel', label: 'Орёл (Склад БК)', buildingId: 'ammo-depot', lat: 52.967, lng: 36.069 },
  { id: 'ai_ru_bryansk', label: 'Брянск (Ж/Д узел)', buildingId: 'railway-hub', lat: 53.243, lng: 34.363 },
  { id: 'ai_ru_millerovo', label: 'Миллерово (Воен. база)', buildingId: 'military-base', lat: 48.953, lng: 40.297 },
  { id: 'ai_ru_rostov', label: 'Ростов-на-Дону (Штаб / КП)', buildingId: 'command-center', lat: 47.235, lng: 39.701 },
  { id: 'ai_ru_krasnodar', label: 'Краснодар (НПЗ)', buildingId: 'oil-depot', lat: 45.035, lng: 38.975 },
  { id: 'ai_ru_novorossiysk', label: 'Новороссийск (Порт)', buildingId: 'port', lat: 44.723, lng: 37.768 },
  { id: 'ai_ru_tuapse', label: 'Туапсе (НПЗ)', buildingId: 'oil-depot', lat: 44.105, lng: 39.077 },
  { id: 'ai_ru_tambov', label: 'Тамбов (Склад БК)', buildingId: 'ammo-depot', lat: 52.721, lng: 41.452 },
  { id: 'ai_ru_stavropol', label: 'Ставрополь (ТЭС)', buildingId: 'power-plant', lat: 45.043, lng: 41.969 },
  { id: 'ai_ru_engels', label: 'Энгельс (ТЭС)', buildingId: 'power-plant', lat: 51.495, lng: 46.122 },
];

export const AI_LAUNCH_ORIGINS: AiLaunchOrigin[] = [
  { id: 'kursk', name: 'Курская обл.', lat: 51.7373, lng: 36.1873 },
  { id: 'millerovo', name: 'Миллерово', lat: 48.9531, lng: 40.2966 },
  { id: 'voronezh', name: 'Воронеж', lat: 51.672, lng: 39.1843 },
  { id: 'melitopol', name: 'Мелитополь', lat: 46.8489, lng: 35.3653 },
  { id: 'bryansk', name: 'Брянск', lat: 53.2435, lng: 34.3634 },
  { id: 'primorsko', name: 'Приморско-Ахтарск', lat: 46.08, lng: 38.22 },
];

const AI_KAB_FRONTLINE_ORIGINS: AiLaunchOrigin[] = [
  { id: 'kab_belgorod', name: 'Белгородское напр.', lat: 50.45, lng: 36.75 },
  { id: 'kab_tokmak', name: 'Запорожское напр.', lat: 47.34, lng: 35.58 },
  { id: 'kab_donetsk', name: 'Донецкое напр.', lat: 47.92, lng: 37.68 },
  { id: 'kab_sumy_border', name: 'Сумское приграничье', lat: 51.25, lng: 35.15 },
];

const AI_BLACK_SEA_SHIP_SPOTS: AiLaunchOrigin[] = [
  { id: 'ship_novoross', name: 'Чёрное море (Новороссийск)', lat: 44.28, lng: 37.18 },
  { id: 'ship_crimea_s', name: 'Чёрное море (ЮБК)', lat: 43.92, lng: 34.25 },
  { id: 'ship_crimea_w', name: 'Чёрное море (акватория)', lat: 44.32, lng: 32.25 },
];

const AI_STANDOFF_LAUNCH_POINTS: Record<
  string,
  { aircraftId: RussianAircraftId; launchPoint: { lat: number; lng: number } }
> = {
  savasleyka: { aircraftId: 'mig31k', launchPoint: { lat: 52.85, lng: 41.2 } },
  engels: { aircraftId: 'tu95', launchPoint: { lat: 51.35, lng: 43.4 } },
  shaykovka: { aircraftId: 'tu22m3', launchPoint: { lat: 52.35, lng: 34.15 } },
  baltimore: { aircraftId: 'su57-x69', launchPoint: { lat: 50.55, lng: 36.45 } },
  mozdok: { aircraftId: 'tu22m3', launchPoint: { lat: 46.25, lng: 36.85 } },
};

function pickTargetWithinRange<T extends { lat: number; lng: number }>(
  originLat: number,
  originLng: number,
  candidates: T[],
  maxRangeKm?: number,
): T | null {
  if (candidates.length === 0) return null;
  if (!maxRangeKm) {
    return candidates[Math.floor(Math.random() * candidates.length)];
  }
  const safeKm = maxRangeKm * 0.84;
  const within = candidates.filter(
    (c) => haversineDistanceKm(originLat, originLng, c.lat, c.lng) <= safeKm,
  );
  if (within.length > 0) {
    return within[Math.floor(Math.random() * within.length)];
  }
  let closest = candidates[0];
  let minDist = haversineDistanceKm(originLat, originLng, closest.lat, closest.lng);
  for (let i = 1; i < candidates.length; i++) {
    const d = haversineDistanceKm(originLat, originLng, candidates[i].lat, candidates[i].lng);
    if (d < minDist) {
      minDist = d;
      closest = candidates[i];
    }
  }
  return closest;
}

function pickOriginForTarget(
  origins: AiLaunchOrigin[],
  targetLat: number,
  targetLng: number,
  maxRangeKm?: number,
): AiLaunchOrigin {
  if (!maxRangeKm) {
    return origins[Math.floor(Math.random() * Math.min(2, origins.length))];
  }
  const safeKm = maxRangeKm * 0.84;
  const inRange = origins.filter(
    (o) => haversineDistanceKm(o.lat, o.lng, targetLat, targetLng) <= safeKm,
  );
  if (inRange.length > 0) {
    return inRange[Math.floor(Math.random() * inRange.length)];
  }
  let best = origins[0];
  let bestDist = haversineDistanceKm(best.lat, best.lng, targetLat, targetLng);
  for (let i = 1; i < origins.length; i++) {
    const d = haversineDistanceKm(origins[i].lat, origins[i].lng, targetLat, targetLng);
    if (d < bestDist) {
      bestDist = d;
      best = origins[i];
    }
  }
  return best;
}

const SAFE_CORRIDOR_WAYPOINTS: Array<{ lat: number; lng: number }> = [
  { lat: 50.65, lng: 32.15 },
  { lat: 49.55, lng: 34.45 },
  { lat: 48.75, lng: 32.65 },
  { lat: 47.45, lng: 33.85 },
];

export function buildDynamicAiRedirectWaypoints(
  startLat: number,
  startLng: number,
  targetLat: number,
  targetLng: number,
  preferDogleg: boolean,
): Array<{ lat: number; lng: number }> | null {
  const directOk = isFlightPathAllowed(startLat, startLng, targetLat, targetLng).allowed;
  if (directOk && !preferDogleg) {
    return [
      { lat: startLat, lng: startLng },
      { lat: targetLat, lng: targetLng },
    ];
  }

  const shuffledCorridors = [...SAFE_CORRIDOR_WAYPOINTS].sort(() => Math.random() - 0.5);
  for (const mid of shuffledCorridors) {
    const midPt = {
      lat: mid.lat + (Math.random() - 0.5) * 0.45,
      lng: mid.lng + (Math.random() - 0.5) * 0.55,
    };
    const seg1 = isFlightPathAllowed(startLat, startLng, midPt.lat, midPt.lng).allowed;
    const seg2 = isFlightPathAllowed(midPt.lat, midPt.lng, targetLat, targetLng).allowed;
    if (seg1 && seg2) {
      return [{ lat: startLat, lng: startLng }, midPt, { lat: targetLat, lng: targetLng }];
    }
  }

  if (directOk) {
    return [
      { lat: startLat, lng: startLng },
      { lat: targetLat, lng: targetLng },
    ];
  }
  return resolveAirspaceBypassRoute(startLat, startLng, targetLat, targetLng);
}

export function createInitialAiBuildings() {
  return INITIAL_AI_BUILDINGS.map((tpl) => {
    const spec = BUILDING_BY_ID[tpl.buildingId];
    return {
      id: tpl.id,
      buildingId: tpl.buildingId,
      lat: tpl.lat,
      lng: tpl.lng,
      hp: spec.maxHp,
      maxHp: spec.maxHp,
      isAi: false,
    };
  });
}

export function createInitialEnemyAiBuildings() {
  return INITIAL_AI_ENEMY_BUILDINGS.map((tpl) => {
    const spec = BUILDING_BY_ID[tpl.buildingId];
    return {
      id: tpl.id,
      buildingId: tpl.buildingId,
      lat: tpl.lat,
      lng: tpl.lng,
      hp: spec.maxHp,
      maxHp: spec.maxHp,
      isAi: true,
      isRevealed: false,
    };
  });
}

export function createInitialAiAirfields() {
  const aiPresetIds = new Set(['savasleyka', 'engels', 'shaykovka', 'baltimore', 'mozdok']);
  return RUSSIAN_AIRBASE_PRESETS.filter((p) => aiPresetIds.has(p.id)).map((preset) => {
    const acSpec = RUSSIAN_AIRCRAFT_BY_ID[preset.defaultAircraftId];
    return {
      id: `ai_af_${preset.id}`,
      name: preset.name,
      presetId: preset.id,
      faction: 'RU' as const,
      lat: preset.lat,
      lng: preset.lng,
      selectedAircraftId: preset.defaultAircraftId,
      availableAircraftIds: preset.availableAircraftIds,
      salvoCount: Math.min(2, acSpec.missileCount),
      isAi: true,
      isRevealed: false,
    };
  });
}

function jitterLauncherCoords(origin: AiLaunchOrigin): { lat: number; lng: number } {
  for (let i = 0; i < 8; i++) {
    const lat = origin.lat + (Math.random() - 0.5) * 0.36;
    const lng = origin.lng + (Math.random() - 0.5) * 0.46;
    if (isFactionPlacementAllowed('RU', lat, lng).allowed) {
      return { lat, lng };
    }
  }
  return { lat: origin.lat, lng: origin.lng };
}

function jitterSeaShipCoords(): { originName: string; lat: number; lng: number } | null {
  const spots = [...AI_BLACK_SEA_SHIP_SPOTS].sort(() => Math.random() - 0.5);
  for (const spot of spots) {
    for (let i = 0; i < 6; i++) {
      const lat = spot.lat + (Math.random() - 0.5) * 0.35;
      const lng = spot.lng + (Math.random() - 0.5) * 0.5;
      if (isBlackOrAzovSeaPoint(lat, lng)) {
        return { originName: spot.name, lat, lng };
      }
    }
    if (isBlackOrAzovSeaPoint(spot.lat, spot.lng)) {
      return { originName: spot.name, lat: spot.lat, lng: spot.lng };
    }
  }
  return null;
}

function randomShahedAltitude(): {
  altitudeMode: AltitudeMode;
  climbAtProgress?: number;
  postClimbAltitudeMode?: AltitudeMode;
} {
  const r = Math.random();
  const altMode: AltitudeMode = r < 0.36 ? 'ultra-low' : r < 0.78 ? 'low' : 'normal';
  const willClimb = altMode === 'ultra-low' && Math.random() < 0.85;
  return {
    altitudeMode: altMode,
    climbAtProgress: willClimb ? 0.42 + Math.random() * 0.32 : undefined,
    postClimbAltitudeMode: willClimb ? (Math.random() < 0.72 ? 'normal' : 'low') : undefined,
  };
}

/**
 * AI Director:
 * - 'daily': starts with few Shaheds (1-2 early -> scales up gently over time) + daily frontline КАБ when due.
 *   NEVER launches cruise/ballistic missiles on normal days.
 * - 'medium_massive': 3-5 Shaheds + Black Sea Kalibr ship + S-8000 Banderol / Iskander + tactical sortie.
 * - 'massive' (max once per 3-5 game weeks = 21-35 game days): 6-8 Shaheds + Black Sea Kalibr ship +
 *   S-8000 Banderol + Iskander-M + strategic Kh-101 / Kinzhal airfield sorties.
 */
export function generateAiWaveOrders(
  waveNumber: number,
  buildings: Array<{ id: string; lat: number; lng: number }>,
  pvoUnits: Array<{ id: string; lat: number; lng: number; isRadar?: boolean }>,
  options: AiDirectorOptions = { currentDay: 1, waveType: 'daily', forceDailyKab: waveNumber === 1 },
): {
  launchers: AiLauncherSpawn[];
  orders: AiWaveStrikeOrder[];
  airfieldSorties: AiAirfieldSortieOrder[];
  nextIntervalSec: number;
  waveType: AiWaveType;
  spawnedKab: boolean;
} {
  const combatPvo = pvoUnits.filter((p) => !p.isRadar);
  if (buildings.length === 0 && combatPvo.length === 0) {
    return {
      launchers: [],
      orders: [],
      airfieldSorties: [],
      nextIntervalSec: 22,
      waveType: options.waveType,
      spawnedKab: false,
    };
  }

  const { waveType, currentDay, forceDailyKab } = options;
  const orders: AiWaveStrikeOrder[] = [];
  const launchers: AiLauncherSpawn[] = [];
  const airfieldSorties: AiAirfieldSortieOrder[] = [];
  let spawnedKab = false;

  const plan: Array<{
    munitionId: MunitionId;
    altitudeMode: AltitudeMode;
    climbAtProgress?: number;
    postClimbAltitudeMode?: AltitudeMode;
  }> = [];

  // 1. Shahed count by wave type & progression (few at first, growing over days)
  let shahedCount = 1;
  if (waveType === 'massive') {
    shahedCount = 6 + Math.floor(Math.random() * 3); // 6-8
  } else if (waveType === 'medium_massive') {
    shahedCount = 3 + Math.floor(Math.random() * 3); // 3-5
  } else {
    if (waveNumber === 1) {
      shahedCount = 1;
    } else if (waveNumber === 2) {
      shahedCount = 2;
    } else if (waveNumber <= 5) {
      shahedCount = 2 + (Math.random() < 0.45 ? 1 : 0);
    } else {
      shahedCount = Math.min(5, 2 + Math.floor((waveNumber + currentDay) / 5));
    }
  }

  const warheadChoices: MunitionId[] = [];
  for (let i = 0; i < shahedCount; i++) {
    let pick: MunitionId = 'shahed-136';
    if (shahedCount >= 2 && i === 0) {
      // Vanguard bait drone ahead of strike group to trigger/drain PVO
      pick = Math.random() < 0.55 ? 'parodya' : 'gerbera-foam';
    } else if (shahedCount >= 4 && i === 1 && Math.random() < 0.65) {
      pick = Math.random() < 0.45 ? 'gerbera-foam' : Math.random() < 0.5 ? 'gerbera-2-foam' : 'parodya';
    } else if (waveNumber >= 2) {
      const r = Math.random();
      if (r < 0.24) pick = 'harpy-a1';
      else if (r < 0.44) pick = 'gerbera-2';
      else if (r < 0.62) pick = 'gerbera-warhead';
      else if (r < 0.8) pick = 'shahed-238';
      else pick = 'shahed-136';
    } else {
      pick = Math.random() < 0.45 ? 'gerbera-warhead' : 'shahed-136';
    }
    warheadChoices.push(pick);
  }

  for (let i = 0; i < warheadChoices.length; i++) {
    const altCfg =
      waveNumber === 1 && i === 0
        ? {
            altitudeMode: 'ultra-low' as AltitudeMode,
            climbAtProgress: 0.54,
            postClimbAltitudeMode: 'normal' as AltitudeMode,
          }
        : randomShahedAltitude();
    plan.push({
      munitionId: warheadChoices[i],
      ...altCfg,
    });
  }

  // 2. Missiles ONLY during 'medium_massive' or 'massive' attacks
  let kalibrShipCount = 0;
  if (waveType === 'medium_massive') {
    kalibrShipCount = 2 + Math.floor(Math.random() * 2); // 2-3 Kalibr from sea ship
    if (Math.random() < 0.7) {
      plan.push({ munitionId: 'iskander', altitudeMode: 'normal' });
    }
  } else if (waveType === 'massive') {
    kalibrShipCount = 4 + Math.floor(Math.random() * 3); // 4-6 Kalibr from Black Sea ship
    plan.push({ munitionId: 'iskander', altitudeMode: 'normal' });
    plan.push({ munitionId: 'iskander', altitudeMode: 'normal' });
  }

  const waveOrigins = [...AI_LAUNCH_ORIGINS].sort(() => Math.random() - 0.5);
  const launcherMap = new Map<string, AiLauncherSpawn>();

  plan.forEach((item, idx) => {
    const shouldTargetPvo =
      combatPvo.length > 0 &&
      (buildings.length === 0 || (waveNumber >= 2 && Math.random() < (idx === plan.length - 1 ? 0.32 : 0.18)));

    let targetLat = 0;
    let targetLng = 0;
    let targetBuildingId: string | undefined;
    let targetPvoId: string | undefined;

    if (shouldTargetPvo) {
      const chosenPvo = combatPvo[Math.floor(Math.random() * combatPvo.length)];
      targetLat = chosenPvo.lat;
      targetLng = chosenPvo.lng;
      targetPvoId = chosenPvo.id;
    } else if (buildings.length > 0) {
      const chosenBldg = buildings[Math.floor(Math.random() * buildings.length)];
      targetLat = chosenBldg.lat;
      targetLng = chosenBldg.lng;
      targetBuildingId = chosenBldg.id;
    } else {
      return;
    }

    const itemSpec = MUNITION_BY_ID[item.munitionId];
    const isDrone = itemSpec.profile === 'prop-drone' || itemSpec.profile === 'jet-drone';
    const isBaitDrone = Boolean(itemSpec.noWarhead);
    const originSeed = waveOrigins[idx % Math.min(2, waveOrigins.length)];
    const baseOrigin = itemSpec.maxRangeKm
      ? pickOriginForTarget(waveOrigins, targetLat, targetLng, itemSpec.maxRangeKm)
      : originSeed;
    if (
      itemSpec.maxRangeKm &&
      haversineDistanceKm(baseOrigin.lat, baseOrigin.lng, targetLat, targetLng) >
        itemSpec.maxRangeKm * 0.88 &&
      buildings.length > 0 &&
      !shouldTargetPvo
    ) {
      const reachableBldg = pickTargetWithinRange(
        baseOrigin.lat,
        baseOrigin.lng,
        buildings,
        itemSpec.maxRangeKm,
      );
      if (reachableBldg) {
        targetLat = reachableBldg.lat;
        targetLng = reachableBldg.lng;
        targetBuildingId = reachableBldg.id;
      }
    }
    const groupKey = `${baseOrigin.id}_${item.munitionId}`;

    let assignedLauncher = launcherMap.get(groupKey);
    if (!assignedLauncher) {
      const coords = jitterLauncherCoords(baseOrigin);
      assignedLauncher = {
        id: `ai_lnch_${waveNumber}_${launchers.length}_${Math.random().toString(36).slice(2, 6)}`,
        munitionId: item.munitionId,
        lat: coords.lat,
        lng: coords.lng,
        ammo: 0,
        headingDeg: computeBearingDeg(coords.lat, coords.lng, targetLat, targetLng),
        originName: baseOrigin.name,
      };
      launcherMap.set(groupKey, assignedLauncher);
      launchers.push(assignedLauncher);
    }

    const route = buildDynamicAiRedirectWaypoints(
      assignedLauncher.lat,
      assignedLauncher.lng,
      targetLat,
      targetLng,
      isDrone && Math.random() < 0.65,
    );

    if (route) {
      assignedLauncher.ammo += 1;
      const baseDelay = isBaitDrone ? 1.4 : isDrone ? 3.8 : 4.2;
      orders.push({
        launcherId: assignedLauncher.id,
        munitionId: item.munitionId,
        lowAltitude: item.altitudeMode !== 'normal',
        altitudeMode: item.altitudeMode,
        climbAtProgress: item.climbAtProgress,
        postClimbAltitudeMode: item.postClimbAltitudeMode,
        waypoints: route,
        targetBuildingId,
        targetPvoId,
        delaySec: baseDelay + idx * (isBaitDrone ? 0.85 : isDrone ? 1.25 : 1.0),
        originName: assignedLauncher.originName,
      });
    }
  });

  // 3. Naval Ship in Black Sea launching Kalibr missiles (strictly sea-based)
  if (kalibrShipCount > 0) {
    const seaSpot = jitterSeaShipCoords();
    if (seaSpot) {
      const shipId = `ai_ship_${waveNumber}_${Math.random().toString(36).slice(2, 6)}`;
      const firstBldg = buildings[Math.floor(Math.random() * buildings.length)];
      const shipSpawn: AiLauncherSpawn = {
        id: shipId,
        munitionId: 'kalibr',
        lat: seaSpot.lat,
        lng: seaSpot.lng,
        ammo: 0,
        headingDeg: computeBearingDeg(seaSpot.lat, seaSpot.lng, firstBldg.lat, firstBldg.lng),
        originName: seaSpot.originName,
        isNavalShip: true,
      };
      launchers.push(shipSpawn);

      for (let k = 0; k < kalibrShipCount; k++) {
        const chosenBldg = buildings[Math.floor(Math.random() * buildings.length)];
        const route = buildDynamicAiRedirectWaypoints(
          seaSpot.lat,
          seaSpot.lng,
          chosenBldg.lat,
          chosenBldg.lng,
          Math.random() < 0.55,
        );
        if (route) {
          shipSpawn.ammo += 1;
          orders.push({
            launcherId: shipId,
            munitionId: 'kalibr',
            lowAltitude: false,
            altitudeMode: 'normal',
            waypoints: route,
            targetBuildingId: chosenBldg.id,
            delaySec: 3.1 + k * 0.9,
            originName: seaSpot.originName,
          });
        }
      }
    }
  }

  // 4. Daily frontline КАБ attack (at least once every game day)
  if (forceDailyKab) {
    let bestOrigin: AiLaunchOrigin | null = null;
    let bestBldg: { id: string; lat: number; lng: number } | null = null;
    let bestDist = Infinity;

    for (const kabOrg of AI_KAB_FRONTLINE_ORIGINS) {
      for (const b of buildings) {
        const d = haversineDistanceKm(kabOrg.lat, kabOrg.lng, b.lat, b.lng);
        if (d <= 72 && d < bestDist && isFlightPathAllowed(kabOrg.lat, kabOrg.lng, b.lat, b.lng).allowed) {
          bestDist = d;
          bestOrigin = kabOrg;
          bestBldg = b;
        }
      }
    }

    if (bestOrigin && bestBldg) {
      const coords = jitterLauncherCoords(bestOrigin);
      const kabDist = haversineDistanceKm(coords.lat, coords.lng, bestBldg.lat, bestBldg.lng);
      if (kabDist <= 74 && isFlightPathAllowed(coords.lat, coords.lng, bestBldg.lat, bestBldg.lng).allowed) {
        const kabLauncherId = `ai_kab_${waveNumber}_${Math.random().toString(36).slice(2, 6)}`;
        launchers.push({
          id: kabLauncherId,
          munitionId: 'kab',
          lat: coords.lat,
          lng: coords.lng,
          ammo: 1,
          headingDeg: computeBearingDeg(coords.lat, coords.lng, bestBldg.lat, bestBldg.lng),
          originName: bestOrigin.name,
        });
        orders.push({
          launcherId: kabLauncherId,
          munitionId: 'kab',
          altitudeMode: 'normal',
          waypoints: [
            { lat: coords.lat, lng: coords.lng },
            { lat: bestBldg.lat, lng: bestBldg.lng },
          ],
          targetBuildingId: bestBldg.id,
          delaySec: 3.2,
          originName: bestOrigin.name,
        });
        spawnedKab = true;
      }
    }
  }

  // 5. Airfield sorties ONLY in medium_massive or massive raids (plus S-8000 Banderol carriers: Orion UAV / Mi-28NM)
  const banderolCarriers: Array<{ presetId: string; aircraftId: 'orion' | 'mi28nm'; launchPoint: { lat: number; lng: number } }> = [
    { presetId: 'baltimore', aircraftId: 'orion', launchPoint: { lat: 50.65, lng: 36.4 } },
    { presetId: 'shaykovka', aircraftId: 'mi28nm', launchPoint: { lat: 52.1, lng: 34.4 } },
    { presetId: 'mozdok', aircraftId: 'orion', launchPoint: { lat: 46.9, lng: 36.9 } },
  ];

  if (waveType === 'massive') {
    const massiveSortieIds: string[] = ['engels', 'savasleyka'];
    for (let sIdx = 0; sIdx < massiveSortieIds.length; sIdx++) {
      const chosenPresetId = massiveSortieIds[sIdx];
      const sortieCfg = AI_STANDOFF_LAUNCH_POINTS[chosenPresetId];
      if (!sortieCfg) continue;
      const acSpec = RUSSIAN_AIRCRAFT_BY_ID[sortieCfg.aircraftId];
      const mSpec = MUNITION_BY_ID[acSpec.missileId];
      const chosenBldg =
        pickTargetWithinRange(
          sortieCfg.launchPoint.lat,
          sortieCfg.launchPoint.lng,
          buildings,
          mSpec.kabMaxRangeKm ?? mSpec.maxRangeKm,
        ) ?? buildings[0];
      const mRoute = buildDynamicAiRedirectWaypoints(
        sortieCfg.launchPoint.lat,
        sortieCfg.launchPoint.lng,
        chosenBldg.lat,
        chosenBldg.lng,
        true,
      );
      if (mRoute) {
        airfieldSorties.push({
          airfieldPresetId: chosenPresetId,
          aircraftId: sortieCfg.aircraftId,
          missileCount: Math.min(chosenPresetId === 'engels' ? 3 : 2, acSpec.missileCount),
          launchPoint: sortieCfg.launchPoint,
          missileWaypoints: mRoute,
          targetBuildingId: chosenBldg.id,
          delaySec: 1.5 + sIdx * 2.2,
        });
      }
    }
    const carrier = banderolCarriers[waveNumber % banderolCarriers.length];
    const bTarget =
      pickTargetWithinRange(
        carrier.launchPoint.lat,
        carrier.launchPoint.lng,
        buildings,
        MUNITION_BY_ID.banderol.maxRangeKm,
      ) ?? buildings[0];
    const bRoute = buildDynamicAiRedirectWaypoints(
      carrier.launchPoint.lat,
      carrier.launchPoint.lng,
      bTarget.lat,
      bTarget.lng,
      true,
    );
    if (bRoute) {
      airfieldSorties.push({
        airfieldPresetId: carrier.presetId,
        aircraftId: carrier.aircraftId,
        missileCount: 2,
        launchPoint: carrier.launchPoint,
        missileWaypoints: bRoute,
        targetBuildingId: bTarget.id,
        delaySec: 2.4,
      });
    }
  } else if (waveType === 'medium_massive') {
    const medPresetIds = ['baltimore', 'shaykovka', 'engels'];
    const chosenPresetId = medPresetIds[waveNumber % medPresetIds.length];
    const sortieCfg = AI_STANDOFF_LAUNCH_POINTS[chosenPresetId];
    if (sortieCfg) {
      const acSpec = RUSSIAN_AIRCRAFT_BY_ID[sortieCfg.aircraftId];
      const mSpec = MUNITION_BY_ID[acSpec.missileId];
      const chosenBldg =
        pickTargetWithinRange(
          sortieCfg.launchPoint.lat,
          sortieCfg.launchPoint.lng,
          buildings,
          mSpec.kabMaxRangeKm ?? mSpec.maxRangeKm,
        ) ?? buildings[0];
      const mRoute = buildDynamicAiRedirectWaypoints(
        sortieCfg.launchPoint.lat,
        sortieCfg.launchPoint.lng,
        chosenBldg.lat,
        chosenBldg.lng,
        true,
      );
      if (mRoute) {
        airfieldSorties.push({
          airfieldPresetId: chosenPresetId,
          aircraftId: sortieCfg.aircraftId,
          missileCount: Math.min(2, acSpec.missileCount),
          launchPoint: sortieCfg.launchPoint,
          missileWaypoints: mRoute,
          targetBuildingId: chosenBldg.id,
          delaySec: 1.8,
        });
      }
    }
    if (Math.random() < 0.75) {
      const carrier = banderolCarriers[(waveNumber + 1) % banderolCarriers.length];
      const bTarget =
        pickTargetWithinRange(
          carrier.launchPoint.lat,
          carrier.launchPoint.lng,
          buildings,
          MUNITION_BY_ID.banderol.maxRangeKm,
        ) ?? buildings[0];
      const bRoute = buildDynamicAiRedirectWaypoints(
        carrier.launchPoint.lat,
        carrier.launchPoint.lng,
        bTarget.lat,
        bTarget.lng,
        true,
      );
      if (bRoute) {
        airfieldSorties.push({
          airfieldPresetId: carrier.presetId,
          aircraftId: carrier.aircraftId,
          missileCount: 2,
          launchPoint: carrier.launchPoint,
          missileWaypoints: bRoute,
          targetBuildingId: bTarget.id,
          delaySec: 2.9,
        });
      }
    }
  }

  const validLaunchers = launchers.filter((l) => l.ammo > 0);
  const nextIntervalSec =
    waveType === 'massive'
      ? 26
      : waveType === 'medium_massive'
        ? 23
        : Math.max(17, 24 - Math.floor(waveNumber * 0.4));
  return {
    launchers: validLaunchers,
    orders,
    airfieldSorties,
    nextIntervalSec,
    waveType,
    spawnedKab,
  };
}

// ============================================================================
// ZERO-START AI ECONOMY & AUTONOMOUS FORCE BUILDER (VS AI MODE)
// ============================================================================

export function pickAiBuildingCandidate(
  existingAiBuildings: Array<{ lat: number; lng: number }>,
  aiMoney: number,
  aiDailyRemaining: number,
): { buildingId: BuildingId; lat: number; lng: number; cost: number } | null {
  if (aiDailyRemaining <= 0) return null;

  // Enforce Deep Rear placement (>= 135 km from active frontline): never spawn HQs/factories/depots near front
  const unusedTemplates = INITIAL_AI_ENEMY_BUILDINGS.filter(
    (tpl) =>
      isFactionPlacementAllowed('RU', tpl.lat, tpl.lng).allowed &&
      getDistanceFromFrontlineKm(tpl.lat, tpl.lng) >= AI_DEEP_REAR_MIN_KM &&
      !existingAiBuildings.some((b) => haversineDistanceKm(b.lat, b.lng, tpl.lat, tpl.lng) < 22),
  );

  let chosenLat: number | null = null;
  let chosenLng: number | null = null;
  let preferredId: BuildingId | null = null;

  if (unusedTemplates.length > 0) {
    const tpl = unusedTemplates[Math.floor(Math.random() * unusedTemplates.length)];
    chosenLat = tpl.lat;
    chosenLng = tpl.lng;
    preferredId = tpl.buildingId;
  } else {
    const deepRearAnchors = [...INITIAL_AI_ENEMY_BUILDINGS].sort(() => Math.random() - 0.5);
    for (const org of deepRearAnchors) {
      for (let i = 0; i < 12; i++) {
        const lat = org.lat + (Math.random() - 0.5) * 1.5;
        const lng = org.lng + (Math.random() - 0.5) * 2.0;
        if (
          isFactionPlacementAllowed('RU', lat, lng).allowed &&
          getDistanceFromFrontlineKm(lat, lng) >= AI_DEEP_REAR_MIN_KM &&
          !existingAiBuildings.some((b) => haversineDistanceKm(b.lat, b.lng, lat, lng) < 22)
        ) {
          chosenLat = lat;
          chosenLng = lng;
          break;
        }
      }
      if (chosenLat !== null) break;
    }
  }

  if (chosenLat === null || chosenLng === null) return null;

  const affordable = BUILDINGS.filter(
    (b) =>
      b.cost <= aiMoney &&
      b.id !== 'fire-station' &&
      b.id !== 'substation' &&
      b.id !== 'hub-substation' &&
      b.id !== 'dtek',
  );
  if (affordable.length === 0) return null;

  if (preferredId && existingAiBuildings.length >= 2) {
    const prefSpec = BUILDING_BY_ID[preferredId];
    if (prefSpec.cost <= aiMoney) {
      return { buildingId: prefSpec.id, lat: chosenLat, lng: chosenLng, cost: prefSpec.cost };
    }
  }

  const sorted = [...affordable].sort((a, b) =>
    existingAiBuildings.length < 2 ? a.cost - b.cost : b.incomePerSec - a.incomePerSec,
  );
  const topPool = sorted.slice(0, Math.min(3, sorted.length));
  const picked = topPool[Math.floor(Math.random() * topPool.length)];
  return {
    buildingId: picked.id,
    lat: chosenLat,
    lng: chosenLng,
    cost: picked.cost,
  };
}

const RU_FRONTLINE_CORRIDOR_ANCHORS: Array<{ lat: number; lng: number }> = [
  { lat: 52.15, lng: 32.85 }, // Bryansk/Chernihiv axis
  { lat: 51.35, lng: 35.15 }, // Kursk/Sumy axis
  { lat: 50.48, lng: 36.75 }, // Belgorod/Kharkiv axis
  { lat: 49.45, lng: 38.25 }, // Svatove/Kupiansk axis
  { lat: 48.25, lng: 38.25 }, // Donetsk/Luhansk axis
  { lat: 47.25, lng: 36.15 }, // Zaporizhzhia/Tokmak axis
  { lat: 46.48, lng: 33.85 }, // Kherson left bank axis
];

const RU_MID_REAR_RADAR_SPOTS: Array<{ lat: number; lng: number }> = [
  { lat: 52.82, lng: 34.65 }, // Bryansk mid-rear
  { lat: 51.78, lng: 37.35 }, // Stary Oskol / Kursk east
  { lat: 50.55, lng: 38.85 }, // Voronezh south / Rossosh
  { lat: 48.95, lng: 39.85 }, // Millerovo
  { lat: 47.42, lng: 39.25 }, // Rostov approach
  { lat: 46.25, lng: 36.55 }, // Berdyansk / Sea of Azov mid-rear
  { lat: 45.45, lng: 34.45 }, // Crimea central rear
];

export function pickAiRussianPvoCandidate(
  aiBuildings: Array<{ id: string; lat: number; lng: number }>,
  existingAiPvo: Array<{ airDefenseId: AirDefenseId; lat: number; lng: number; isRadar?: boolean }>,
  existingAiAirfields: Array<{ lat: number; lng: number }>,
  aiMoney: number,
  breachSpots?: Array<{ lat: number; lng: number; reconConfirmed?: boolean }>,
): { airDefenseId: AirDefenseId; lat: number; lng: number; cost: number } | null {
  const assetsToDefend = [...aiBuildings, ...existingAiAirfields];
  const radarSpec = AIR_DEFENSE_BY_ID['ru-radar'];
  const activeRadars = existingAiPvo.filter((p) => p.airDefenseId === 'ru-radar' || p.isRadar);
  const combatRuPvo = existingAiPvo.filter((p) => !p.isRadar && p.airDefenseId !== 'ru-radar');

  const isPointCoveredByRadar = (lat: number, lng: number, marginKm = 8): boolean =>
    activeRadars.some(
      (r) =>
        haversineDistanceKm(lat, lng, r.lat, r.lng) <=
        (AIR_DEFENSE_BY_ID[r.airDefenseId].rangeKm || radarSpec.rangeKm) - marginKm,
    );

  const uncoveredCombat = combatRuPvo.filter((p) => !isPointCoveredByRadar(p.lat, p.lng, 0));
  const uncoveredAsset = assetsToDefend.find((a) => !isPointCoveredByRadar(a.lat, a.lng, 20));

  // RULE 1: Radar First & Immediate Rebuild if 0 radars or any PVO/base is outside radar coverage
  if (activeRadars.length === 0 || uncoveredCombat.length > 0 || (uncoveredAsset && activeRadars.length < 3)) {
    if (aiMoney < radarSpec.cost) {
      // Save budget for Radar instead of buying blind PVOs that cannot shoot
      return null;
    }

    const radarAnchorPool: Array<{ lat: number; lng: number }> = [];
    if (uncoveredCombat.length > 0) {
      for (const u of uncoveredCombat) {
        const dFront = getDistanceFromFrontlineKm(u.lat, u.lng);
        radarAnchorPool.push(
          dFront >= AI_MID_REAR_MIN_KM
            ? { lat: u.lat, lng: u.lng }
            : { lat: u.lat + 0.15, lng: u.lng + 0.55 },
        );
      }
    }
    if (uncoveredAsset) {
      radarAnchorPool.push({
        lat: uncoveredAsset.lat,
        lng: uncoveredAsset.lng - 0.55,
      });
    }
    radarAnchorPool.push(...RU_MID_REAR_RADAR_SPOTS);
    for (const a of assetsToDefend) {
      radarAnchorPool.push({ lat: a.lat, lng: a.lng });
    }

    for (const anchor of radarAnchorPool) {
      for (let attempt = 0; attempt < 12; attempt++) {
        const lat = anchor.lat + (Math.random() - 0.5) * (attempt === 0 ? 0.15 : 0.75);
        const lng = anchor.lng + (Math.random() - 0.5) * (attempt === 0 ? 0.18 : 0.95);
        if (!isFactionPlacementAllowed('RU', lat, lng).allowed) continue;
        const dFront = getDistanceFromFrontlineKm(lat, lng);
        if (dFront < AI_MID_REAR_MIN_KM) continue;
        const tooCloseToRadar = activeRadars.some(
          (r) => haversineDistanceKm(r.lat, r.lng, lat, lng) < 85,
        );
        if (tooCloseToRadar) continue;
        return { airDefenseId: 'ru-radar', lat, lng, cost: radarSpec.cost };
      }
    }
  }

  // Must have at least 1 active radar before placing combat PVOs
  if (activeRadars.length === 0 || assetsToDefend.length === 0) return null;

  // RULE 2: Balanced cheap anti-drone forward screen vs mid-rear heavy/medium SAMs
  const cheapAaCount = combatRuPvo.filter(
    (p) => p.airDefenseId === 'ru-mg-pickup' || p.airDefenseId === 'tunguska',
  ).length;
  const heavySamCount = combatRuPvo.length - cheapAaCount;

  const needForwardScreen =
    cheapAaCount < 2 || cheapAaCount <= Math.ceil(heavySamCount * 0.95);

  let chosenId: AirDefenseId | null = null;
  if (needForwardScreen) {
    if (aiMoney >= AIR_DEFENSE_BY_ID.tunguska.cost && cheapAaCount >= 1 && Math.random() < 0.34) {
      chosenId = 'tunguska';
    } else if (aiMoney >= AIR_DEFENSE_BY_ID['ru-mg-pickup'].cost) {
      chosenId = 'ru-mg-pickup';
    }
  } else {
    let samCandidates: AirDefenseId[];
    if (aiMoney >= AIR_DEFENSE_BY_ID.s400.cost && combatRuPvo.length >= 3 && Math.random() < 0.45) {
      samCandidates = ['s400', 's300vm', 'buk-m3'];
    } else if (aiMoney >= AIR_DEFENSE_BY_ID.s300vm.cost && combatRuPvo.length >= 2 && Math.random() < 0.5) {
      samCandidates = ['s300vm', 'buk-m3', 'tor-m2'];
    } else if (aiMoney >= AIR_DEFENSE_BY_ID['buk-m3'].cost && Math.random() < 0.65) {
      samCandidates = ['buk-m3', 'tor-m2', 'pantsir-s1'];
    } else {
      samCandidates = Math.random() < 0.5 ? ['tor-m2', 'pantsir-s1', 'osa'] : ['pantsir-s1', 'osa', 'ru-mg-pickup'];
    }
    chosenId = samCandidates.find((id) => AIR_DEFENSE_BY_ID[id].cost <= aiMoney) ?? null;
  }

  if (!chosenId) return null;
  const spec = AIR_DEFENSE_BY_ID[chosenId];
  const isForwardPost = chosenId === 'ru-mg-pickup' || chosenId === 'tunguska';

  // Priority ambush rebuild: if a previous PVO was destroyed (especially if recon confirmed it clear!),
  // place a fresh hidden PVO back along that cleared corridor while radar still covers it.
  if (breachSpots && breachSpots.length > 0 && Math.random() < 0.72) {
    const openBreaches = breachSpots
      .filter((spot) => {
        const alreadyRebuilt = combatRuPvo.some(
          (p) => haversineDistanceKm(p.lat, p.lng, spot.lat, spot.lng) <= 28,
        );
        if (alreadyRebuilt) return false;
        if (!isPointCoveredByRadar(spot.lat, spot.lng, 10)) return false;
        const dFront = getDistanceFromFrontlineKm(spot.lat, spot.lng);
        return dFront >= (isForwardPost ? AI_FORWARD_BELT_MIN_KM : AI_MID_REAR_MIN_KM);
      })
      .sort((a, b) => (b.reconConfirmed ? 1 : 0) - (a.reconConfirmed ? 1 : 0));

    for (const spot of openBreaches) {
      for (let attempt = 0; attempt < 12; attempt++) {
        const angle = Math.random() * Math.PI * 2;
        const offsetDeg = 0.08 + Math.random() * 0.16;
        const lat = spot.lat + Math.cos(angle) * offsetDeg;
        const lng = spot.lng + Math.sin(angle) * (offsetDeg * 1.35);
        if (!isFactionPlacementAllowed('RU', lat, lng).allowed) continue;
        if (!isPointCoveredByRadar(lat, lng, 8)) continue;
        const dFront = getDistanceFromFrontlineKm(lat, lng);
        if (dFront < (isForwardPost ? AI_FORWARD_BELT_MIN_KM : AI_MID_REAR_MIN_KM)) continue;
        const tooClose = existingAiPvo.some((p) => haversineDistanceKm(p.lat, p.lng, lat, lng) < 15);
        if (!tooClose) {
          return { airDefenseId: chosenId, lat, lng, cost: spec.cost };
        }
      }
    }
  }

  if (isForwardPost) {
    // Place forward cheap anti-drone posts along drone ingress corridors (26-65 km from front) inside radar cover
    const corridors = [...RU_FRONTLINE_CORRIDOR_ANCHORS].sort((a, b) => {
      const covA = combatRuPvo.filter((p) => haversineDistanceKm(p.lat, p.lng, a.lat, a.lng) <= 45).length;
      const covB = combatRuPvo.filter((p) => haversineDistanceKm(p.lat, p.lng, b.lat, b.lng) <= 45).length;
      return covA - covB;
    });

    for (const cor of corridors) {
      for (let attempt = 0; attempt < 14; attempt++) {
        const lat = cor.lat + (Math.random() - 0.5) * 0.72;
        const lng = cor.lng + (Math.random() - 0.5) * 0.85;
        if (!isFactionPlacementAllowed('RU', lat, lng).allowed) continue;
        if (!isPointCoveredByRadar(lat, lng, 12)) continue;
        const dFront = getDistanceFromFrontlineKm(lat, lng);
        if (dFront < AI_FORWARD_BELT_MIN_KM || dFront > AI_FORWARD_BELT_MAX_KM + 18) continue;
        const tooClose = existingAiPvo.some((p) => haversineDistanceKm(p.lat, p.lng, lat, lng) < 22);
        if (!tooClose) {
          return { airDefenseId: chosenId, lat, lng, cost: spec.cost };
        }
      }
    }
  }

  // Mid-Rear / Deep-Rear SAM placement (>= 68 km from front, inside radar cover, protecting radars/bases/airfields)
  const defendTargets = [
    ...activeRadars.map((r) => ({ lat: r.lat, lng: r.lng, priorityBias: 1.3 })),
    ...existingAiAirfields.map((a) => ({ lat: a.lat, lng: a.lng, priorityBias: 1.15 })),
    ...aiBuildings.map((b) => ({ lat: b.lat, lng: b.lng, priorityBias: 1.0 })),
  ].sort((a, b) => {
    const covA =
      combatRuPvo.filter((p) => haversineDistanceKm(p.lat, p.lng, a.lat, a.lng) <= 65).length /
      a.priorityBias;
    const covB =
      combatRuPvo.filter((p) => haversineDistanceKm(p.lat, p.lng, b.lat, b.lng) <= 65).length /
      b.priorityBias;
    return covA - covB;
  });

  for (const targetAsset of defendTargets) {
    for (let i = 0; i < 14; i++) {
      const lat = targetAsset.lat + (Math.random() - 0.5) * 0.45;
      const lng = targetAsset.lng + (Math.random() - 0.5) * 0.55;
      if (!isFactionPlacementAllowed('RU', lat, lng).allowed) continue;
      if (!isPointCoveredByRadar(lat, lng, 10)) continue;
      const dFront = getDistanceFromFrontlineKm(lat, lng);
      if (dFront < (isForwardPost ? AI_FORWARD_BELT_MIN_KM : AI_MID_REAR_MIN_KM)) continue;
      const tooClose = existingAiPvo.some((p) => haversineDistanceKm(p.lat, p.lng, lat, lng) < 15);
      if (!tooClose) {
        return { airDefenseId: chosenId, lat, lng, cost: spec.cost };
      }
    }
  }

  return null;
}

export function pickAiAirfieldCandidate(
  existingAiPresetIds: string[],
  aiMoney: number,
): { presetId: string; name: string; lat: number; lng: number; defaultAircraftId: RussianAircraftId; availableAircraftIds: RussianAircraftId[]; cost: number } | null {
  if (aiMoney < RU_AIRFIELD_AI_COST) return null;
  const available = RUSSIAN_AIRBASE_PRESETS.filter((p) => !existingAiPresetIds.includes(p.id));
  if (available.length === 0) return null;
  // Prefer closer operational bases first (baltimore, shaykovka, mozdok, engels, savasleyka)
  const priorityOrder = ['baltimore', 'shaykovka', 'mozdok', 'engels', 'savasleyka', 'olenya'];
  available.sort((a, b) => {
    const ia = priorityOrder.indexOf(a.id);
    const ib = priorityOrder.indexOf(b.id);
    return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
  });
  const picked = available[0];
  return {
    presetId: picked.id,
    name: picked.name,
    lat: picked.lat,
    lng: picked.lng,
    defaultAircraftId: picked.defaultAircraftId,
    availableAircraftIds: picked.availableAircraftIds,
    cost: RU_AIRFIELD_AI_COST,
  };
}

export function pickAiImmediateStrike(
  aiMoney: number,
  playerBuildings: Array<{ id: string; lat: number; lng: number; isRevealedToAi?: boolean }>,
  playerPvo: Array<{
    id: string;
    airDefenseId: AirDefenseId;
    lat: number;
    lng: number;
    hp: number;
    ammo: number;
    isRadar?: boolean;
    isRevealedToAi?: boolean;
  }>,
  existingAiBuildingsCount: number,
  waveCounter: number,
  aiAirfields: Array<{ id: string; presetId?: string; lat: number; lng: number }> = [],
): {
  cost: number;
  launcher?: AiLauncherSpawn;
  orders: AiWaveStrikeOrder[];
  sortie?: AiAirfieldSortieOrder;
} | null {
  const knownBuildings = playerBuildings.filter((b) => b.isRevealedToAi);
  const knownPvo = playerPvo.filter((p) => !p.isRadar && p.isRevealedToAi);
  const noKnownTargetsYet = knownBuildings.length === 0 && knownPvo.length === 0;
  if (noKnownTargetsYet && (existingAiBuildingsCount < 1 || waveCounter < 1 || aiMoney < 320)) {
    return null;
  }

  const plannerPvos: PlannerPvoLike[] = playerPvo.map((p) => ({
    id: p.id,
    airDefenseId: p.airDefenseId,
    lat: p.lat,
    lng: p.lng,
    hp: p.hp,
    ammo: p.ammo,
    isAi: false,
    isRevealedToAi: Boolean(p.isRevealedToAi),
  }));

  // Air-launched S-8000 Banderol from Orion UAV or Mi-28NM when AI owns an airfield
  if (
    aiAirfields.length > 0 &&
    knownBuildings.length > 0 &&
    aiMoney >= RUSSIAN_AIRCRAFT_BY_ID.orion.sortieCost &&
    Math.random() < 0.28
  ) {
    const carrierId: 'orion' | 'mi28nm' =
      aiMoney >= RUSSIAN_AIRCRAFT_BY_ID.mi28nm.sortieCost && Math.random() < 0.48
        ? 'mi28nm'
        : 'orion';
    const acSpec = RUSSIAN_AIRCRAFT_BY_ID[carrierId];
    const af = aiAirfields[Math.floor(Math.random() * aiAirfields.length)];
    const b = knownBuildings[Math.floor(Math.random() * knownBuildings.length)];
    const standoffLat = Math.max(46.2, Math.min(52.2, af.lat * 0.45 + b.lat * 0.55));
    const standoffLng = Math.max(34.4, Math.min(37.6, af.lng * 0.4 + b.lng * 0.6));
    const launchPoint = isFactionPlacementAllowed('RU', standoffLat, standoffLng).allowed
      ? { lat: standoffLat, lng: standoffLng }
      : { lat: af.lat, lng: af.lng };
    const bCircles = buildThreateningPvoCircles(
      { id: af.id, lat: launchPoint.lat, lng: launchPoint.lng, munitionId: 'banderol', isAi: true },
      plannerPvos,
      'ai',
    );
    const bFan = getAiSalvoFanOptions(waveCounter % 3, 2, waveCounter * 0.61);
    const bPlan = computeAiEvadePvoRoute(
      launchPoint,
      [{ lat: b.lat, lng: b.lng }],
      bCircles,
      MUNITION_BY_ID.banderol.maxRangeKm,
      bFan,
    );
    const mRoute =
      bPlan.waypoints.length > 0
        ? [launchPoint, ...bPlan.waypoints]
        : buildDynamicAiRedirectWaypoints(launchPoint.lat, launchPoint.lng, b.lat, b.lng, false);
    if (mRoute) {
      return {
        cost: acSpec.sortieCost,
        orders: [],
        sortie: {
          airfieldPresetId: af.presetId ?? '',
          airfieldId: af.id,
          aircraftId: carrierId,
          missileCount: acSpec.missileCount,
          launchPoint,
          missileWaypoints: mRoute,
          targetBuildingId: b.id,
          delaySec: 0.4,
          aiEvadePvo: true,
          preferEvadeSide: bFan?.preferSide,
        },
      };
    }
  }

  // Choose an affordable ground/sea RU munition to buy and launch immediately (no ground Banderol launcher)
  let chosenMunition: MunitionId | null = null;
  let burstCount = 1;

  if (noKnownTargetsYet) {
    if (aiMoney >= (MUNITION_BY_ID['harpy-a1'].cost ?? 225) && Math.random() < 0.26) {
      chosenMunition = 'harpy-a1';
      burstCount = 1;
    } else if (aiMoney >= (MUNITION_BY_ID['gerbera-2'].cost ?? 185) && Math.random() < 0.34) {
      chosenMunition = 'gerbera-2';
      burstCount = 1;
    } else if (aiMoney >= (MUNITION_BY_ID['shahed-238'].cost ?? 240) && Math.random() < 0.28) {
      chosenMunition = 'shahed-238';
      burstCount = 1;
    } else if (aiMoney >= (MUNITION_BY_ID['gerbera-warhead'].cost ?? 145) && Math.random() < 0.42) {
      chosenMunition = 'gerbera-warhead';
      burstCount = aiMoney >= 310 ? 2 : 1;
    } else if (aiMoney >= (MUNITION_BY_ID.parodya.cost ?? 75) && Math.random() < 0.28) {
      chosenMunition = 'parodya';
      burstCount = aiMoney >= 160 ? 2 : 1;
    } else if (aiMoney >= (MUNITION_BY_ID['shahed-136'].cost ?? 160)) {
      chosenMunition = 'shahed-136';
      burstCount = aiMoney >= 420 && Math.random() < 0.45 ? 2 : 1;
    } else if (aiMoney >= (MUNITION_BY_ID['gerbera-2-foam'].cost ?? 75) && Math.random() < 0.5) {
      chosenMunition = 'gerbera-2-foam';
      burstCount = aiMoney >= 160 ? 2 : 1;
    } else if (aiMoney >= (MUNITION_BY_ID['gerbera-foam'].cost ?? 55)) {
      chosenMunition = 'gerbera-foam';
      burstCount = aiMoney >= 120 ? 2 : 1;
    }
  } else if (aiMoney >= AI_SHIP_COST && existingAiBuildingsCount >= 3 && Math.random() < 0.23) {
    chosenMunition = 'kalibr';
    burstCount = 2 + Math.floor(Math.random() * 2);
  } else if (aiMoney >= (MUNITION_BY_ID.iskander.cost ?? 780) && existingAiBuildingsCount >= 2 && Math.random() < 0.24) {
    chosenMunition = 'iskander';
    burstCount = 1;
  } else if (knownPvo.length >= 2 && aiMoney >= (MUNITION_BY_ID.parodya.cost ?? 75) && Math.random() < 0.3) {
    chosenMunition = Math.random() < 0.5 ? 'parodya' : Math.random() < 0.5 ? 'gerbera-2-foam' : 'gerbera-foam';
    burstCount = Math.min(3, Math.max(1, Math.floor(aiMoney / Math.max(55, MUNITION_BY_ID[chosenMunition].cost ?? 75))));
  } else if (aiMoney >= (MUNITION_BY_ID['harpy-a1'].cost ?? 225) && Math.random() < 0.34) {
    chosenMunition = 'harpy-a1';
    burstCount = 1 + (aiMoney >= 500 && Math.random() < 0.35 ? 1 : 0);
  } else if (aiMoney >= (MUNITION_BY_ID['geran-5-k5k'].cost ?? 360) && Math.random() < 0.2) {
    chosenMunition = 'geran-5-k5k';
    burstCount = 1 + (aiMoney >= 620 && Math.random() < 0.3 ? 1 : 0);
  } else if (aiMoney >= (MUNITION_BY_ID['gerbera-2'].cost ?? 185) && Math.random() < 0.34) {
    chosenMunition = 'gerbera-2';
    burstCount = 1 + (aiMoney >= 400 && Math.random() < 0.4 ? 1 : 0);
  } else if (aiMoney >= (MUNITION_BY_ID['geran-5'].cost ?? 300) && Math.random() < 0.24) {
    chosenMunition = 'geran-5';
    burstCount = 1 + (aiMoney >= 520 && Math.random() < 0.35 ? 1 : 0);
  } else if (aiMoney >= (MUNITION_BY_ID['gerbera-warhead'].cost ?? 145) && Math.random() < 0.38) {
    chosenMunition = 'gerbera-warhead';
    burstCount = 1 + (aiMoney >= 320 && Math.random() < 0.4 ? 1 : 0);
  } else if (aiMoney >= (MUNITION_BY_ID['shahed-238'].cost ?? 240) && Math.random() < 0.4) {
    chosenMunition = 'shahed-238';
    burstCount = 1 + (aiMoney >= 420 && Math.random() < 0.45 ? 1 : 0);
  } else if (aiMoney >= (MUNITION_BY_ID['shahed-136'].cost ?? 160)) {
    chosenMunition = 'shahed-136';
    burstCount = 1 + (aiMoney >= 340 && Math.random() < 0.4 ? 1 : 0);
  } else if (aiMoney >= (MUNITION_BY_ID.parodya.cost ?? 75)) {
    chosenMunition = 'parodya';
    burstCount = 1;
  } else if (aiMoney >= (MUNITION_BY_ID['gerbera-foam'].cost ?? 55)) {
    chosenMunition = 'gerbera-foam';
    burstCount = 1;
  }

  if (!chosenMunition) return null;
  const spec = MUNITION_BY_ID[chosenMunition];
  const unitCost = chosenMunition === 'kalibr' ? AI_SHIP_COST : (spec.cost ?? 180);
  const cost =
    chosenMunition === 'kalibr'
      ? AI_SHIP_COST
      : spec.perLaunchCost
        ? Math.min(aiMoney, unitCost * burstCount)
        : unitCost;

  // Pick launch coordinates
  let originName = 'Курская обл.';
  let startLat = 51.737;
  let startLng = 36.187;
  let isNavalShip = false;

  if (chosenMunition === 'kalibr') {
    const seaSpot = jitterSeaShipCoords();
    if (!seaSpot) return null;
    originName = seaSpot.originName;
    startLat = seaSpot.lat;
    startLng = seaSpot.lng;
    isNavalShip = true;
  } else {
    const sampleTgt = knownBuildings[0] ?? knownPvo[0];
    const origin =
      sampleTgt && spec.maxRangeKm
        ? pickOriginForTarget(AI_LAUNCH_ORIGINS, sampleTgt.lat, sampleTgt.lng, spec.maxRangeKm)
        : AI_LAUNCH_ORIGINS[Math.floor(Math.random() * AI_LAUNCH_ORIGINS.length)];
    const coords = jitterLauncherCoords(origin);
    originName = origin.name;
    startLat = coords.lat;
    startLng = coords.lng;
  }

  const launcherId = `ai_buy_${waveCounter}_${Math.random().toString(36).slice(2, 6)}`;
  const strikeCircles = buildThreateningPvoCircles(
    { id: launcherId, lat: startLat, lng: startLng, munitionId: chosenMunition, isAi: true },
    plannerPvos,
    'ai',
  );
  const orders: AiWaveStrikeOrder[] = [];
  const isBallistic = chosenMunition === 'iskander';
  const isDrone = spec.profile === 'prop-drone' || spec.profile === 'jet-drone';
  const fanSlots = isBallistic ? 1 : Math.max(burstCount, isDrone ? 2 : burstCount);

  for (let i = 0; i < burstCount; i++) {
    const hitPvo = knownPvo.length > 0 && (knownBuildings.length === 0 || Math.random() < 0.25);
    let targetLat: number | null = null;
    let targetLng: number | null = null;
    let targetBuildingId: string | undefined;
    let targetPvoId: string | undefined;

    if (hitPvo) {
      const p = pickTargetWithinRange(startLat, startLng, knownPvo, spec.maxRangeKm);
      if (p) {
        targetLat = p.lat;
        targetLng = p.lng;
        targetPvoId = p.id;
      }
    } else if (knownBuildings.length > 0) {
      const b = pickTargetWithinRange(startLat, startLng, knownBuildings, spec.maxRangeKm);
      if (b) {
        targetLat = b.lat;
        targetLng = b.lng;
        targetBuildingId = b.id;
      }
    } else if (noKnownTargetsYet) {
      // Loitering patrol entry point deep inside controlled Ukraine
      const patrolCandidates: Array<{ lat: number; lng: number }> = [
        { lat: 50.25 + (Math.random() - 0.5) * 1.4, lng: 33.4 + (Math.random() - 0.5) * 1.8 },
        { lat: 49.4 + (Math.random() - 0.5) * 1.5, lng: 32.1 + (Math.random() - 0.5) * 1.8 },
        { lat: 48.35 + (Math.random() - 0.5) * 1.2, lng: 34.1 + (Math.random() - 0.5) * 1.8 },
        { lat: 47.4 + (Math.random() - 0.5) * 1.0, lng: 31.4 + (Math.random() - 0.5) * 1.6 },
        { lat: 49.8 + (Math.random() - 0.5) * 1.2, lng: 28.9 + (Math.random() - 0.5) * 1.8 },
      ];
      const maxDistPatrol = spec.maxRangeKm ? spec.maxRangeKm * 0.78 : Infinity;
      const validCands = patrolCandidates.filter(
        (cand) =>
          isFactionTargetAllowed('RU', cand.lat, cand.lng).allowed &&
          haversineDistanceKm(startLat, startLng, cand.lat, cand.lng) <= maxDistPatrol,
      );
      const pickedCand =
        validCands.length > 0
          ? validCands[Math.floor(Math.random() * validCands.length)]
          : patrolCandidates.find((cand) => isFactionTargetAllowed('RU', cand.lat, cand.lng).allowed);
      if (pickedCand) {
        targetLat = pickedCand.lat;
        targetLng = pickedCand.lng;
      }
      if (targetLat === null || targetLng === null) {
        targetLat = 49.45;
        targetLng = 32.05;
      }
    }
    if (targetLat === null || targetLng === null) continue;

    const fanOpts = isBallistic
      ? undefined
      : getAiSalvoFanOptions((waveCounter + i) % Math.max(2, fanSlots), fanSlots, waveCounter * 0.83 + i);
    const planRes = computeAiEvadePvoRoute(
      { lat: startLat, lng: startLng },
      [{ lat: targetLat, lng: targetLng }],
      strikeCircles,
      spec.maxRangeKm,
      fanOpts,
    );
    const route =
      planRes.waypoints.length > 0
        ? [{ lat: startLat, lng: startLng }, ...planRes.waypoints]
        : buildDynamicAiRedirectWaypoints(startLat, startLng, targetLat, targetLng, false);
    if (!route) continue;

    const altCfg = isDrone ? randomShahedAltitude() : { altitudeMode: 'normal' as AltitudeMode };
    orders.push({
      launcherId,
      munitionId: chosenMunition,
      lowAltitude: altCfg.altitudeMode !== 'normal',
      altitudeMode: altCfg.altitudeMode,
      climbAtProgress: altCfg.climbAtProgress,
      postClimbAltitudeMode: altCfg.postClimbAltitudeMode,
      waypoints: route,
      targetBuildingId,
      targetPvoId,
      delaySec: 0.8 + i * 1.1,
      originName,
      aiEvadePvo: !isBallistic,
      preferEvadeSide: fanOpts?.preferSide,
      aiAutonomousHunt: isDrone || noKnownTargetsYet,
    });
  }

  if (orders.length === 0) return null;
  const firstWp = orders[0].waypoints[orders[0].waypoints.length - 1];
  return {
    cost,
    launcher: {
      id: launcherId,
      munitionId: chosenMunition,
      lat: startLat,
      lng: startLng,
      ammo: orders.length,
      headingDeg: computeBearingDeg(startLat, startLng, firstWp.lat, firstWp.lng),
      originName,
      isNavalShip,
    },
    orders,
  };
}

const AI_RECON_SWEEP_HUBS: Array<{ lat: number; lng: number }> = [
  { lat: 50.45, lng: 30.52 }, // Kyiv
  { lat: 49.99, lng: 36.23 }, // Kharkiv
  { lat: 48.46, lng: 35.04 }, // Dnipro
  { lat: 47.84, lng: 35.14 }, // Zaporizhzhia
  { lat: 49.59, lng: 34.55 }, // Poltava
  { lat: 49.44, lng: 32.06 }, // Cherkasy
  { lat: 51.49, lng: 31.29 }, // Chernihiv
  { lat: 50.91, lng: 34.80 }, // Sumy
  { lat: 46.97, lng: 31.99 }, // Mykolaiv
  { lat: 46.48, lng: 30.72 }, // Odesa
  { lat: 48.51, lng: 32.26 }, // Kropyvnytskyi
  { lat: 49.23, lng: 28.47 }, // Vinnytsia
];

export function pickAiReconSortie(
  aiMoney: number,
  playerAssets: Array<{ lat: number; lng: number; isRevealedToAi?: boolean }>,
  waveCounter: number,
): { cost: number; launcher: AiLauncherSpawn; orders: AiWaveStrikeOrder[] } | null {
  const cost = MUNITION_BY_ID['orlan-recon'].cost ?? 110;
  if (aiMoney < cost) return null;

  const origin = AI_LAUNCH_ORIGINS[Math.floor(Math.random() * AI_LAUNCH_ORIGINS.length)];
  const coords = jitterLauncherCoords(origin);

  const unrevealed = playerAssets.filter((a) => !a.isRevealedToAi);
  const sectorAnchors = unrevealed.length > 0 ? unrevealed : AI_RECON_SWEEP_HUBS;
  const anchorA = sectorAnchors[Math.floor(Math.random() * sectorAnchors.length)];
  const wp1 = {
    lat: Math.max(45.5, Math.min(51.9, anchorA.lat + (Math.random() - 0.5) * 1.1)),
    lng: Math.max(23.5, Math.min(39.0, anchorA.lng + (Math.random() - 0.5) * 1.5)),
  };
  const hubB = AI_RECON_SWEEP_HUBS[Math.floor(Math.random() * AI_RECON_SWEEP_HUBS.length)];
  const wp2 = {
    lat: Math.max(45.5, Math.min(51.9, (wp1.lat * 0.45 + hubB.lat * 0.55) + (Math.random() - 0.5) * 0.9)),
    lng: Math.max(23.5, Math.min(39.0, (wp1.lng * 0.45 + hubB.lng * 0.55) + (Math.random() - 0.5) * 1.2)),
  };

  const leg1 = buildDynamicAiRedirectWaypoints(coords.lat, coords.lng, wp1.lat, wp1.lng, true);
  if (!leg1 || leg1.length < 2) return null;
  const leg2 = buildDynamicAiRedirectWaypoints(wp1.lat, wp1.lng, wp2.lat, wp2.lng, false);
  const waypoints =
    leg2 && leg2.length >= 2 ? [...leg1, ...leg2.slice(1)] : leg1;

  const launcherId = `ai_recon_${waveCounter}_${Math.random().toString(36).slice(2, 6)}`;
  const altMode: AltitudeMode = Math.random() < 0.65 ? 'low' : 'normal';
  return {
    cost,
    launcher: {
      id: launcherId,
      munitionId: 'orlan-recon',
      lat: coords.lat,
      lng: coords.lng,
      ammo: 1,
      headingDeg: computeBearingDeg(coords.lat, coords.lng, wp1.lat, wp1.lng),
      originName: origin.name,
    },
    orders: [
      {
        launcherId,
        munitionId: 'orlan-recon',
        lowAltitude: altMode !== 'normal',
        altitudeMode: altMode,
        waypoints,
        delaySec: 0.4,
        originName: origin.name,
      },
    ],
  };
}

export function planAiInterceptorSortie(
  aiAirfields: Array<{ id: string; presetId?: string; lat: number; lng: number; availableAircraftIds?: RussianAircraftId[] }>,
  incomingPlayerThreats: Array<{ lat: number; lng: number; isMissile?: boolean }>,
  aiMoney: number,
): { cost: number; sortie: AiAirfieldSortieOrder } | null {
  if (aiAirfields.length === 0 || incomingPlayerThreats.length === 0) return null;
  const targetThreat =
    incomingPlayerThreats.find((t) => t.isMissile) ?? incomingPlayerThreats[0];
  const needsAntiMissile = Boolean(targetThreat.isMissile);

  // Find closest AI airfield that carries a suitable interceptor & is affordable
  let bestAirfield: (typeof aiAirfields)[number] | null = null;
  let bestAc: RussianAircraftId | null = null;
  let bestDist = Infinity;

  for (const af of aiAirfields) {
    const candidates = (af.availableAircraftIds ?? ['ka52-hunter', 'su35-cap', 'mig31bm-cap']).filter((id) => {
      const spec = RUSSIAN_AIRCRAFT_BY_ID[id];
      if (!spec || spec.roleType !== 'interceptor' || spec.sortieCost > aiMoney) return false;
      if (needsAntiMissile && !spec.canInterceptMissiles) return false;
      return true;
    });
    if (candidates.length === 0) continue;
    const d = haversineDistanceKm(af.lat, af.lng, targetThreat.lat, targetThreat.lng);
    if (d < bestDist) {
      bestDist = d;
      bestAirfield = af;
      if (needsAntiMissile) {
        bestAc = candidates.includes('mig31bm-cap')
          ? 'mig31bm-cap'
          : candidates.includes('su35-cap')
            ? 'su35-cap'
            : candidates[0];
      } else {
        bestAc =
          d < 220 && candidates.includes('ka52-hunter')
            ? 'ka52-hunter'
            : candidates.includes('su35-cap')
              ? 'su35-cap'
              : candidates.includes('mig31bm-cap')
                ? 'mig31bm-cap'
                : candidates[0];
      }
    }
  }

  if (!bestAirfield || !bestAc) return null;
  const acSpec = RUSSIAN_AIRCRAFT_BY_ID[bestAc];
  // Set patrol center slightly on RU/occupied side if threat is still over UA, or at threat if already over RU
  const patrolLat = isFactionPlacementAllowed('RU', targetThreat.lat, targetThreat.lng).allowed
    ? targetThreat.lat
    : (bestAirfield.lat + targetThreat.lat) * 0.5;
  const patrolLng = isFactionPlacementAllowed('RU', targetThreat.lat, targetThreat.lng).allowed
    ? targetThreat.lng
    : (bestAirfield.lng + targetThreat.lng) * 0.5;

  return {
    cost: acSpec.sortieCost,
    sortie: {
      airfieldPresetId: bestAirfield.presetId ?? '',
      airfieldId: bestAirfield.id,
      aircraftId: bestAc,
      missileCount: acSpec.interceptAmmo ?? 6,
      launchPoint: { lat: patrolLat, lng: patrolLng },
      missileWaypoints: [],
      delaySec: 0.4,
      isInterceptor: true,
      patrolCenter: { lat: patrolLat, lng: patrolLng },
    },
  };
}

const DECOY_DISGUISE_PVO_IDS: AirDefenseId[] = ['s400', 's300vm', 'buk-m3', 'pantsir-s1'];

export function pickAiDecoyPvoCandidate(
  aiBuildings: Array<{ lat: number; lng: number; hp: number }>,
  aiAirfields: Array<{ lat: number; lng: number }>,
  existingPvos: Array<{ lat: number; lng: number; hp: number }>,
  aiMoney: number,
): { airDefenseId: AirDefenseId; lat: number; lng: number; cost: number } | null {
  if (aiMoney < AI_DECOY_PVO_COST) return null;
  const activeDecoyAndReal = existingPvos.filter((p) => p.hp > 0);
  if (activeDecoyAndReal.length >= 16) return null;

  const anchors: Array<{ lat: number; lng: number }> = [
    ...aiBuildings.filter((b) => b.hp > 0).map((b) => ({ lat: b.lat, lng: b.lng })),
    ...aiAirfields.map((a) => ({ lat: a.lat, lng: a.lng })),
    ...AI_LAUNCH_ORIGINS.map((o) => ({ lat: o.lat, lng: o.lng })),
  ];
  if (anchors.length === 0) return null;

  for (let attempt = 0; attempt < 18; attempt++) {
    const anchor = anchors[Math.floor(Math.random() * anchors.length)];
    const lat = anchor.lat + (Math.random() - 0.5) * 0.95;
    const lng = anchor.lng + (Math.random() - 0.5) * 1.15;
    if (!isFactionPlacementAllowed('RU', lat, lng).allowed) continue;
    const tooClose = activeDecoyAndReal.some(
      (p) => haversineDistanceKm(p.lat, p.lng, lat, lng) < 28,
    );
    if (tooClose) continue;
    const airDefenseId =
      DECOY_DISGUISE_PVO_IDS[Math.floor(Math.random() * DECOY_DISGUISE_PVO_IDS.length)];
    return {
      airDefenseId,
      lat,
      lng,
      cost: AI_DECOY_PVO_COST,
    };
  }
  return null;
}

export function pickRelocatedCoordsRu(
  lat: number,
  lng: number,
  options?: {
    minFrontKm?: number;
    radarAnchors?: Array<{ lat: number; lng: number; rangeKm: number }>;
    evadeAnchor?: { lat: number; lng: number; evadeRadiusKm: number };
  },
): { lat: number; lng: number } | null {
  const minFrontKm = options?.minFrontKm ?? AI_MID_REAR_MIN_KM;
  const radarAnchors = options?.radarAnchors;
  const evadeAnchor = options?.evadeAnchor;

  if (evadeAnchor) {
    // Shift laterally onto the left/right bypass flank around the old recon-known position
    // so enemy missiles/drones routing around the old ghost walk straight into the relocated PVO.
    const cosLat = Math.max(0.25, Math.cos((evadeAnchor.lat * Math.PI) / 180));
    const axisX = (evadeAnchor.lng - 32.0) * cosLat;
    const axisY = evadeAnchor.lat - 48.8;
    const baseAxisRad = Math.atan2(axisY, axisX);
    const chosenFlankSign = Math.random() < 0.5 ? 1 : -1;

    for (let attempt = 0; attempt < 14; attempt++) {
      const sign = attempt < 7 ? chosenFlankSign : -chosenFlankSign;
      const flankRad = baseAxisRad + sign * (Math.PI / 2 + (Math.random() - 0.5) * 0.72);
      const shiftKm = Math.max(
        34,
        Math.min(92, evadeAnchor.evadeRadiusKm + 8 + Math.random() * 24),
      );
      const nLat = evadeAnchor.lat + (Math.sin(flankRad) * shiftKm) / 111.32;
      const nLng = evadeAnchor.lng + (Math.cos(flankRad) * shiftKm) / (111.32 * cosLat);
      if (!isFactionPlacementAllowed('RU', nLat, nLng).allowed) continue;
      if (getDistanceFromFrontlineKm(nLat, nLng) < minFrontKm) continue;
      if (
        radarAnchors &&
        radarAnchors.length > 0 &&
        !radarAnchors.some((r) => haversineDistanceKm(nLat, nLng, r.lat, r.lng) <= r.rangeKm - 8)
      ) {
        continue;
      }
      return { lat: nLat, lng: nLng };
    }
  }

  for (let attempt = 0; attempt < 16; attempt++) {
    const angle = Math.random() * Math.PI * 2;
    const degDist = 0.14 + Math.random() * 0.16;
    const nLat = lat + Math.cos(angle) * degDist;
    const nLng = lng + Math.sin(angle) * (degDist * 1.35);
    if (!isFactionPlacementAllowed('RU', nLat, nLng).allowed) continue;
    if (getDistanceFromFrontlineKm(nLat, nLng) < minFrontKm) continue;
    if (
      radarAnchors &&
      radarAnchors.length > 0 &&
      !radarAnchors.some((r) => haversineDistanceKm(nLat, nLng, r.lat, r.lng) <= r.rangeKm - 8)
    ) {
      continue;
    }
    return { lat: nLat, lng: nLng };
  }
  return null;
}

