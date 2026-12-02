import type { PlacedBuilding } from '../components/TacticalMap';
import {
  HUB_SUBSTATION_FEED_KM,
  POWER_PLANT_FEED_KM,
  SUBSTATION_SUPPLY_KM,
  type BuildingId,
} from '../data/munitions';
import { getTerritoryAt, haversineDistanceKm } from './geoBoundaries';
import { getRaionAt } from './raionAlerts';

export type BuildingPowerStatus =
  | 'powered'
  | 'reduced'
  | 'blackout'
  | 'unfed'
  | 'reserve';

export interface PowerTransmissionLink {
  fromLat: number;
  fromLng: number;
  toLat: number;
  toLng: number;
  kind: '750kv' | '330kv' | 'local';
  powerRatio: number;
  isBlackout: boolean;
}

export interface PowerGridState {
  buildingPowerById: Record<string, number>;
  buildingStatusById: Record<string, BuildingPowerStatus>;
  blackoutOblasts: Set<string>;
  links: PowerTransmissionLink[];
  hasPlayerGrid: boolean;
  playerAvgPowerPct: number;
  playerBlackoutCount: number;
}

const HUB_FROM_TPP_MAX_KM = 155;

function getTppNominalCapacity(level = 1): number {
  return level >= 3 ? 10.5 : level === 2 ? 7.5 : 5.0;
}

function getHubNominalCapacity(level = 1): number {
  return level >= 3 ? 9.0 : level === 2 ? 6.5 : 4.5;
}

function getSubNominalCapacity(level = 1): number {
  return level >= 3 ? 6.5 : level === 2 ? 4.5 : 3.0;
}

function getConsumerLoad(b: PlacedBuilding): number {
  const lvl = b.level ?? 1;
  if (b.buildingId === 'fire-station' || b.buildingId === 'dtek') {
    return 0.45;
  }
  return 1.0 + (lvl - 1) * 0.45;
}

/**
 * Canonicalizes oblast names across ukraineRaions.json and ukraineOblasts.json
 * (e.g. 'Автономна Республіка Крим' -> 'АР Крим', 'Севастополь' -> 'м. Севастополь').
 */
export function normalizeUkraineOblastName(name: string): string {
  if (name === 'Автономна Республіка Крим') return 'АР Крим';
  if (name === 'Севастополь') return 'м. Севастополь';
  return name;
}

/**
 * Real-world regional 750 kV transmission clusters: losing a hub substation
 * plunges the host oblast + 2–3 interconnected neighboring oblasts into blackout.
 */
export const UKRAINE_OBLAST_BLACKOUT_CLUSTERS: Record<string, string[]> = {
  'Київська область': ['м. Київ', 'Київська область', 'Житомирська область', 'Чернігівська область'],
  'м. Київ': ['м. Київ', 'Київська область', 'Житомирська область', 'Черкаська область'],
  'Рівненська область': ['Рівненська область', 'Волинська область', 'Житомирська область'],
  'Волинська область': ['Волинська область', 'Рівненська область', 'Львівська область'],
  'Житомирська область': ['Житомирська область', 'Київська область', 'Вінницька область', 'Рівненська область'],
  'Львівська область': ['Львівська область', 'Івано-Франківська область', 'Закарпатська область'],
  'Івано-Франківська область': ['Івано-Франківська область', 'Чернівецька область', 'Закарпатська область'],
  'Закарпатська область': ['Закарпатська область', 'Львівська область', 'Івано-Франківська область'],
  'Тернопільська область': ['Тернопільська область', 'Хмельницька область', 'Чернівецька область'],
  'Чернівецька область': ['Чернівецька область', 'Івано-Франківська область', 'Тернопільська область'],
  'Хмельницька область': ['Хмельницька область', 'Тернопільська область', 'Вінницька область'],
  'Вінницька область': ['Вінницька область', 'Хмельницька область', 'Черкаська область', 'Житомирська область'],
  'Черкаська область': ['Черкаська область', 'Кіровоградська область', 'Полтавська область'],
  'Кіровоградська область': ['Кіровоградська область', 'Черкаська область', 'Дніпропетровська область', 'Миколаївська область'],
  'Полтавська область': ['Полтавська область', 'Сумська область', 'Харківська область', 'Черкаська область'],
  'Чернігівська область': ['Чернігівська область', 'Сумська область', 'Київська область'],
  'Сумська область': ['Сумська область', 'Чернігівська область', 'Харківська область', 'Полтавська область'],
  'Харківська область': ['Харківська область', 'Полтавська область', 'Сумська область'],
  'Дніпропетровська область': ['Дніпропетровська область', 'Запорізька область', 'Кіровоградська область'],
  'Запорізька область': ['Запорізька область', 'Дніпропетровська область', 'Херсонська область'],
  'Донецька область': ['Донецька область', 'Луганська область', 'Дніпропетровська область'],
  'Луганська область': ['Луганська область', 'Донецька область', 'Харківська область'],
  'Одеська область': ['Одеська область', 'Миколаївська область', 'Херсонська область'],
  'Миколаївська область': ['Миколаївська область', 'Одеська область', 'Херсонська область', 'Кіровоградська область'],
  'Херсонська область': ['Херсонська область', 'Миколаївська область', 'Запорізька область'],
  'АР Крим': ['АР Крим', 'м. Севастополь', 'Херсонська область'],
  'м. Севастополь': ['м. Севастополь', 'АР Крим', 'Херсонська область'],
};

function getBuildingOblast(b: PlacedBuilding): string | null {
  const raion = getRaionAt(b.lat, b.lng);
  return raion ? normalizeUkraineOblastName(raion.oblast) : null;
}

export function isPowerInfraBuilding(id: BuildingId): boolean {
  return id === 'power-plant' || id === 'hub-substation' || id === 'substation';
}

export function computePowerGridState(buildings: PlacedBuilding[]): PowerGridState {
  const buildingPowerById: Record<string, number> = {};
  const buildingStatusById: Record<string, BuildingPowerStatus> = {};
  const links: PowerTransmissionLink[] = [];
  const rawBlackoutOblasts = new Set<string>();
  const shieldedOblasts = new Set<string>();

  if (buildings.length === 0) {
    return {
      buildingPowerById,
      buildingStatusById,
      blackoutOblasts: new Set<string>(),
      links,
      hasPlayerGrid: false,
      playerAvgPowerPct: 100,
      playerBlackoutCount: 0,
    };
  }

  // Group buildings by faction side + territory (UA vs RU) so opposing grids stay independent
  const groups = new Map<string, PlacedBuilding[]>();
  for (const b of buildings) {
    const territory = getTerritoryAt(b.lat, b.lng) ?? 'UA';
    const key = `${b.isAi ? 'AI' : 'PL'}_${territory}`;
    const list = groups.get(key);
    if (list) list.push(b);
    else groups.set(key, [b]);
  }

  let hasPlayerGrid = false;

  for (const groupBuildings of groups.values()) {
    const powerPlants = groupBuildings.filter((b) => b.buildingId === 'power-plant');
    const hubs = groupBuildings.filter((b) => b.buildingId === 'hub-substation');
    const substations = groupBuildings.filter((b) => b.buildingId === 'substation');
    const regularBuildings = groupBuildings.filter((b) => !isPowerInfraBuilding(b.buildingId));

    const hasPowerInfra = powerPlants.length > 0 || hubs.length > 0 || substations.length > 0;
    if (groupBuildings.some((b) => !b.isAi) && hasPowerInfra) {
      hasPlayerGrid = true;
    }

    // 1. Bottom-up consumer assignment: ONLY substations (330 kV) feed end objects (within 32 km)
    const subConsumers = new Map<string, Array<{ building: PlacedBuilding; distKm: number; load: number }>>();
    const subDemand = new Map<string, number>();
    const unattachedRegular: PlacedBuilding[] = [];

    for (const sub of substations) {
      subConsumers.set(sub.id, []);
      subDemand.set(sub.id, 0);
    }

    for (const b of regularBuildings) {
      if (b.hp <= 0) {
        buildingPowerById[b.id] = 0;
        buildingStatusById[b.id] = 'unfed';
        continue;
      }
      if (!hasPowerInfra) {
        buildingPowerById[b.id] = 0.65;
        buildingStatusById[b.id] = 'reserve';
        continue;
      }

      const candidateSubs = substations
        .map((sub) => ({
          sub,
          distKm: haversineDistanceKm(b.lat, b.lng, sub.lat, sub.lng),
        }))
        .filter((item) => item.distKm <= SUBSTATION_SUPPLY_KM)
        .sort((a, bItem) => {
          // Prefer alive substations first, then least loaded/closest
          const aliveDiff = (bItem.sub.hp > 0 ? 1 : 0) - (a.sub.hp > 0 ? 1 : 0);
          if (aliveDiff !== 0) return aliveDiff;
          return a.distKm - bItem.distKm;
        });

      if (candidateSubs.length === 0) {
        unattachedRegular.push(b);
        continue;
      }

      const chosen = candidateSubs[0];
      const load = getConsumerLoad(b);
      subConsumers.get(chosen.sub.id)!.push({
        building: b,
        distKm: chosen.distKm,
        load,
      });
      subDemand.set(chosen.sub.id, (subDemand.get(chosen.sub.id) ?? 0) + load);
    }

    // 2. Assign substation demand upstream -> hub-substation (within 115 km) or directly to ТЭС (within 135 km)
    const subFeedSource = new Map<
      string,
      { kind: 'hub' | 'tpp'; source: PlacedBuilding; distKm: number } | null
    >();
    const hubDemand = new Map<string, number>();
    const tppDemand = new Map<string, number>();

    for (const hub of hubs) hubDemand.set(hub.id, 0);
    for (const tpp of powerPlants) tppDemand.set(tpp.id, 0);

    for (const sub of substations) {
      const demand = Math.max(0.5, subDemand.get(sub.id) ?? 0);
      const hubFeeds = hubs
        .map((hub) => ({
          kind: 'hub' as const,
          source: hub,
          distKm: haversineDistanceKm(sub.lat, sub.lng, hub.lat, hub.lng),
        }))
        .filter((f) => f.distKm <= HUB_SUBSTATION_FEED_KM);
      const tppFeeds = powerPlants
        .map((tpp) => ({
          kind: 'tpp' as const,
          source: tpp,
          distKm: haversineDistanceKm(sub.lat, sub.lng, tpp.lat, tpp.lng),
        }))
        .filter((f) => f.distKm <= POWER_PLANT_FEED_KM);

      const candidates = [...hubFeeds, ...tppFeeds].sort((a, bItem) => {
        const aliveDiff = (bItem.source.hp > 0 ? 1 : 0) - (a.source.hp > 0 ? 1 : 0);
        if (aliveDiff !== 0) return aliveDiff;
        return a.distKm - bItem.distKm;
      });

      const primary = candidates[0] ?? null;
      subFeedSource.set(sub.id, primary);
      if (primary && primary.source.hp > 0) {
        if (primary.kind === 'hub') {
          hubDemand.set(primary.source.id, (hubDemand.get(primary.source.id) ?? 0) + demand);
        } else {
          tppDemand.set(primary.source.id, (tppDemand.get(primary.source.id) ?? 0) + demand);
        }
      }
    }

    // 3. Assign hub-substation demand upstream -> ТЭС (within 155 km)
    const hubTppsMap = new Map<
      string,
      Array<{ tpp: PlacedBuilding; distKm: number }>
    >();
    for (const hub of hubs) {
      const nearbyTpps = powerPlants
        .map((tpp) => ({
          tpp,
          distKm: haversineDistanceKm(hub.lat, hub.lng, tpp.lat, tpp.lng),
        }))
        .filter((item) => item.distKm <= HUB_FROM_TPP_MAX_KM)
        .sort((a, bItem) => {
          const aliveDiff = (bItem.tpp.hp > 0 ? 1 : 0) - (a.tpp.hp > 0 ? 1 : 0);
          if (aliveDiff !== 0) return aliveDiff;
          return a.distKm - bItem.distKm;
        });
      const activeTpps = nearbyTpps.slice(0, 2);
      hubTppsMap.set(hub.id, activeTpps);

      const hDem = Math.max(0.5, hubDemand.get(hub.id) ?? 0);
      const aliveTpps = activeTpps.filter((x) => x.tpp.hp > 0);
      if (aliveTpps.length > 0) {
        const share = hDem / aliveTpps.length;
        for (const item of aliveTpps) {
          tppDemand.set(item.tpp.id, (tppDemand.get(item.tpp.id) ?? 0) + share);
        }
      }
    }

    // 4. Evaluate ТЭС (power-plant): ONLY feeds hubs and substations, capacity vs demand
    const tppOutput = new Map<string, number>();
    for (const tpp of powerPlants) {
      const hpFrac = tpp.hp <= 0 ? 0 : tpp.hp / Math.max(1, tpp.maxHp);
      const availCap = hpFrac * getTppNominalCapacity(tpp.level ?? 1);
      const dem = Math.max(1, tppDemand.get(tpp.id) ?? 0);
      // Both HP damage and excess consumer load sharply lower output ratio
      const loadRatio = tpp.hp <= 0 ? 0 : Math.min(1, availCap / dem);
      const out = tpp.hp <= 0 ? 0 : Math.min(hpFrac, loadRatio);
      tppOutput.set(tpp.id, out);
      buildingPowerById[tpp.id] = out;
      buildingStatusById[tpp.id] =
        out <= 0.01 ? 'unfed' : out < 0.88 ? 'reduced' : 'powered';
    }

    // 5. Evaluate Узловые ПС 750 кВ (hub-substation) + blackout clusters
    const hubOutput = new Map<string, number>();
    const groupBlackouts = new Set<string>();

    for (const hub of hubs) {
      const hubOblast = getBuildingOblast(hub);
      const hpFrac = hub.hp <= 0 ? 0 : hub.hp / Math.max(1, hub.maxHp);
      const nearbyTpps = hubTppsMap.get(hub.id) ?? [];

      let feedFactor = 0;
      if (nearbyTpps.length > 0) {
        let weightedSum = 0;
        let weightTotal = 0;
        for (const item of nearbyTpps) {
          const w = 1 / Math.max(20, item.distKm);
          weightedSum += (tppOutput.get(item.tpp.id) ?? 0) * w;
          weightTotal += w;
        }
        feedFactor = weightTotal > 0 ? weightedSum / weightTotal : 0;
      }

      const hDem = Math.max(1, hubDemand.get(hub.id) ?? 0);
      const hubCapRatio = Math.min(1, (hpFrac * getHubNominalCapacity(hub.level ?? 1)) / hDem);
      let out = hub.hp <= 0 ? 0 : feedFactor * hpFrac * hubCapRatio;

      // Severe overload + damage collapses the 750 kV hub into blackout
      const overloadedTrip = hub.hp > 0 && hDem >= 3 && out < 0.25;
      if (overloadedTrip) {
        out = 0;
      }

      hubOutput.set(hub.id, out);
      buildingPowerById[hub.id] = out;
      buildingStatusById[hub.id] =
        hub.hp <= 0 || overloadedTrip
          ? 'blackout'
          : out <= 0.01
            ? 'unfed'
            : out < 0.88
              ? 'reduced'
              : 'powered';

      for (const item of nearbyTpps) {
        const tOut = tppOutput.get(item.tpp.id) ?? 0;
        links.push({
          fromLat: item.tpp.lat,
          fromLng: item.tpp.lng,
          toLat: hub.lat,
          toLng: hub.lng,
          kind: '750kv',
          powerRatio: Math.min(tOut, out),
          isBlackout: hub.hp <= 0 || overloadedTrip || tOut <= 0.01,
        });
      }

      if (hubOblast) {
        if (hub.hp <= 0 || overloadedTrip) {
          const cluster = UKRAINE_OBLAST_BLACKOUT_CLUSTERS[hubOblast] ?? [hubOblast];
          for (const obl of cluster) {
            groupBlackouts.add(obl);
            rawBlackoutOblasts.add(obl);
          }
        } else if (out > 0.2) {
          shieldedOblasts.add(hubOblast);
        }
      }
    }

    for (const obl of shieldedOblasts) {
      groupBlackouts.delete(obl);
    }

    // 6. Evaluate Подстанции 330 кВ (substation)
    const subOutput = new Map<string, number>();
    for (const sub of substations) {
      const subOblast = getBuildingOblast(sub);
      const inBlackout = Boolean(subOblast && groupBlackouts.has(subOblast));
      const feed = subFeedSource.get(sub.id);
      const hpFrac = sub.hp <= 0 ? 0 : sub.hp / Math.max(1, sub.maxHp);

      const upstreamOut = !feed
        ? 0
        : feed.kind === 'hub'
          ? hubOutput.get(feed.source.id) ?? 0
          : tppOutput.get(feed.source.id) ?? 0;

      const sDem = Math.max(1, subDemand.get(sub.id) ?? 0);
      const subCapRatio = Math.min(1, (hpFrac * getSubNominalCapacity(sub.level ?? 1)) / sDem);
      let out = sub.hp <= 0 || inBlackout ? 0 : upstreamOut * hpFrac * subCapRatio;

      // If heavy overload or damage drives substation below 20%, emergency trip shuts it off
      const tripped = (subDemand.get(sub.id) ?? 0) > 0 && out < 0.2;
      if (tripped) {
        out = 0;
      }

      subOutput.set(sub.id, out);
      buildingPowerById[sub.id] = out;
      buildingStatusById[sub.id] =
        inBlackout || tripped
          ? 'blackout'
          : out <= 0.01
            ? 'unfed'
            : out < 0.88
              ? 'reduced'
              : 'powered';

      if (feed) {
        links.push({
          fromLat: feed.source.lat,
          fromLng: feed.source.lng,
          toLat: sub.lat,
          toLng: sub.lng,
          kind: '330kv',
          powerRatio: inBlackout || tripped ? 0 : Math.min(upstreamOut, out),
          isBlackout: inBlackout || tripped || out <= 0.01,
        });
      }
    }

    // 7. Distribute electricity from Подстанции 330 кВ to connected objects with rolling blackouts under deficit
    for (const sub of substations) {
      const consumers = subConsumers.get(sub.id) ?? [];
      if (consumers.length === 0) continue;

      const sOut = subOutput.get(sub.id) ?? 0;
      const sStatus = buildingStatusById[sub.id];

      // Priority order: utility (fire-station, dtek) & closest buildings get kept online longest
      const ordered = [...consumers].sort((a, bItem) => {
        const aUtil = a.building.buildingId === 'fire-station' || a.building.buildingId === 'dtek' ? 0 : 1;
        const bUtil = bItem.building.buildingId === 'fire-station' || bItem.building.buildingId === 'dtek' ? 0 : 1;
        if (aUtil !== bUtil) return aUtil - bUtil;
        return a.distKm - bItem.distKm;
      });

      const subBlackout = sStatus === 'blackout' || sOut <= 0.01;
      // Number of consumers that can stay energized (others get shed into blackout when grid is strained!)
      const activeSlots = subBlackout
        ? 0
        : sOut >= 0.85
          ? ordered.length
          : sOut < 0.36
            ? Math.min(1, Math.floor(ordered.length * sOut))
            : Math.max(1, Math.floor(ordered.length * (sOut + 0.12)));

      for (let i = 0; i < ordered.length; i++) {
        const b = ordered[i].building;
        const bOblast = getBuildingOblast(b);
        const oblastDark = Boolean(bOblast && groupBlackouts.has(bOblast));
        const isShed = subBlackout || oblastDark || i >= activeSlots;

        const powerRatio = isShed ? 0 : sOut;
        buildingPowerById[b.id] = powerRatio;
        buildingStatusById[b.id] = isShed
          ? 'blackout'
          : powerRatio < 0.88
            ? 'reduced'
            : 'powered';

        links.push({
          fromLat: sub.lat,
          fromLng: sub.lng,
          toLat: b.lat,
          toLng: b.lng,
          kind: 'local',
          powerRatio,
          isBlackout: isShed,
        });
      }
    }

    // 8. Any regular building outside all 330 kV substation radii when power grid exists gets 0% ('unfed')
    for (const b of unattachedRegular) {
      const bOblast = getBuildingOblast(b);
      const oblastDark = Boolean(bOblast && groupBlackouts.has(bOblast));
      buildingPowerById[b.id] = 0;
      buildingStatusById[b.id] = oblastDark ? 'blackout' : 'unfed';
    }
  }

  for (const obl of shieldedOblasts) {
    rawBlackoutOblasts.delete(obl);
  }

  // Aggregate player power metrics
  const playerAliveBuildings = buildings.filter((b) => !b.isAi && b.hp > 0);
  let powerSum = 0;
  let playerBlackoutCount = 0;
  for (const b of playerAliveBuildings) {
    const p = buildingPowerById[b.id] ?? 1;
    powerSum += p;
    if (buildingStatusById[b.id] === 'blackout') {
      playerBlackoutCount += 1;
    }
  }
  const playerAvgPowerPct =
    playerAliveBuildings.length > 0
      ? Math.round((powerSum / playerAliveBuildings.length) * 100)
      : 100;

  return {
    buildingPowerById,
    buildingStatusById,
    blackoutOblasts: rawBlackoutOblasts,
    links,
    hasPlayerGrid,
    playerAvgPowerPct,
    playerBlackoutCount,
  };
}

export interface UkrainePowerGridPresetNode {
  buildingId: BuildingId;
  lat: number;
  lng: number;
}

/**
 * Realistic Ukrainian power grid preset (ТЭС, Узловые ПС 750 кВ, ПС 330 кВ, ДТЭК & key objects)
 * aligned with real-world transmission/distribution radii.
 */
export const UKRAINE_POWER_GRID_PRESET: UkrainePowerGridPresetNode[] = [
  // Kyiv & Central-North node
  { buildingId: 'power-plant', lat: 50.135, lng: 30.745 }, // Трипільська ТЕС
  { buildingId: 'hub-substation', lat: 50.56, lng: 29.78 }, // ПС 750 кВ Київська
  { buildingId: 'substation', lat: 50.53, lng: 30.82 }, // ПС 330 кВ Броварська
  { buildingId: 'dtek', lat: 50.33, lng: 30.69 }, // База ДТЭК Київ
  { buildingId: 'railway-hub', lat: 50.44, lng: 30.48 },
  { buildingId: 'factory', lat: 50.47, lng: 30.62 },

  // Western node
  { buildingId: 'power-plant', lat: 49.21, lng: 24.66 }, // Бурштинська ТЕС
  { buildingId: 'hub-substation', lat: 49.38, lng: 24.16 }, // ПС 750 кВ Західноукраїнська
  { buildingId: 'substation', lat: 49.76, lng: 24.03 }, // ПС 330 кВ Львів
  { buildingId: 'factory', lat: 49.84, lng: 24.01 },

  // Dnipro / Zaporizhzhia node
  { buildingId: 'power-plant', lat: 48.41, lng: 35.12 }, // Придніпровська ТЕС
  { buildingId: 'hub-substation', lat: 48.55, lng: 34.48 }, // ПС 750 кВ Дніпровська
  { buildingId: 'substation', lat: 47.92, lng: 35.22 }, // ПС 330 кВ Запоріжжя
  { buildingId: 'substation', lat: 47.91, lng: 33.41 }, // ПС 330 кВ Кривий Ріг
  { buildingId: 'dtek', lat: 48.48, lng: 34.81 }, // База ДТЭК Дніпро
  { buildingId: 'metallurgy', lat: 47.88, lng: 33.39 },

  // Eastern node
  { buildingId: 'power-plant', lat: 49.59, lng: 36.53 }, // Зміївська ТЕС
  { buildingId: 'substation', lat: 49.94, lng: 36.38 }, // ПС 330 кВ Харків
  { buildingId: 'railway-hub', lat: 49.99, lng: 36.20 },

  // Southern node
  { buildingId: 'power-plant', lat: 47.81, lng: 31.22 }, // Південний енерговузол
  { buildingId: 'hub-substation', lat: 46.84, lng: 30.88 }, // ПС 750 кВ Приморська
  { buildingId: 'substation', lat: 46.53, lng: 30.65 }, // ПС 330 кВ Одеса
  { buildingId: 'port', lat: 46.49, lng: 30.76 },
];
