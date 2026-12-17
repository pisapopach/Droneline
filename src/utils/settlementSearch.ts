import { haversineDistanceKm } from './geoBoundaries';
import { getRaionAt } from './raionAlerts';
import {
  RUSSIA_SETTLEMENTS,
  UKRAINE_SETTLEMENTS,
  formatOblastDisplayRu,
  type SettlementPoint,
} from './telegramIntel';

export type SettlementCountryFilter = 'all' | 'ua' | 'ru';

export interface SettlementSearchResult {
  id: string;
  name: string;
  kind: string;
  oblast: string;
  raion?: string;
  country: 'UA' | 'RU';
  lat: number;
  lng: number;
  zoom: number;
  source: 'local' | 'remote';
  isMajor?: boolean;
}

export interface SearchPinState {
  name: string;
  kind: string;
  oblast: string;
  raion?: string;
  country: 'UA' | 'RU';
  lat: number;
  lng: number;
  createdAtMs: number;
  expiresAtMs: number;
}

function normalizeSearchText(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/і/g, 'и')
    .replace(/ї/g, 'и')
    .replace(/є/g, 'е')
    .replace(/['’`]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function stripSettlementKindPrefix(raw: string): string {
  return raw
    .replace(
      /^\s*(г\.|гор\.|город|с\.|село|пгт\.?|п\.г\.т\.?|пос\.|посёлок|поселок|д\.|деревня|х\.|хутор|ст-ца|станица|м\.|смт\.?)\s+/i,
      '',
    )
    .trim();
}

function cleanDisplaySettlementName(rawName: string): string {
  return rawName.replace(/\s*\([^)]*\)\s*$/g, '').trim() || rawName;
}

function resolveRegionLabelsAt(
  lat: number,
  lng: number,
  fallbackCountry: 'UA' | 'RU',
): { oblast: string; raion?: string } {
  const meta = getRaionAt(lat, lng);
  if (!meta) {
    return { oblast: fallbackCountry === 'UA' ? 'Украина' : 'Россия' };
  }
  if (meta.oblast === 'Россия') {
    return { oblast: formatOblastDisplayRu(meta.name) };
  }
  return {
    oblast: formatOblastDisplayRu(meta.oblast),
    raion: meta.name,
  };
}

function computeLocalZoom(s: SettlementPoint): number {
  if (s.isMajor) return 10.5;
  if (s.kind === 'г.') return 12;
  if (s.kind === 'пгт') return 13;
  return 13.5;
}

let cachedLocalIndex: SettlementSearchResult[] | null = null;

function getLocalSettlementIndex(): SettlementSearchResult[] {
  if (cachedLocalIndex) return cachedLocalIndex;

  const list: SettlementSearchResult[] = [];
  const pushItem = (item: SettlementPoint, country: 'UA' | 'RU', idx: number) => {
    const cleanName = cleanDisplaySettlementName(item.name);
    const norm = normalizeSearchText(cleanName);
    const duplicate = list.find(
      (ex) =>
        normalizeSearchText(ex.name) === norm &&
        haversineDistanceKm(ex.lat, ex.lng, item.lat, item.lng) < 6,
    );
    if (duplicate) return;

    const { oblast, raion } = resolveRegionLabelsAt(item.lat, item.lng, country);
    // Keep disambiguation parenthetical if present (e.g. "Киров (Калуж.)")
    const disambigOblast =
      item.name.includes('Калуж') && oblast === 'Россия' ? 'Калужская область' : oblast;

    list.push({
      id: `loc_${country}_${idx}_${norm}`,
      name: cleanName,
      kind: item.kind,
      oblast: disambigOblast,
      raion,
      country,
      lat: item.lat,
      lng: item.lng,
      zoom: computeLocalZoom(item),
      source: 'local',
      isMajor: item.isMajor,
    });
  };

  UKRAINE_SETTLEMENTS.forEach((s, idx) => pushItem(s, 'UA', idx));
  RUSSIA_SETTLEMENTS.forEach((s, idx) => pushItem(s, 'RU', idx));

  cachedLocalIndex = list;
  return list;
}

const FEATURED_DEFAULT_NAMES = [
  'Киев',
  'Харьков',
  'Донецк',
  'Покровск',
  'Запорожье',
  'Одесса',
  'Суджа',
  'Белгород',
  'Курск',
  'Ростов-на-Дону',
  'Симферополь',
  'Москва',
];

function scoreSettlementMatch(item: SettlementSearchResult, queryNorm: string): number {
  const nameNorm = normalizeSearchText(item.name);
  const oblastNorm = normalizeSearchText(item.oblast);
  const raionNorm = item.raion ? normalizeSearchText(item.raion) : '';

  let score = 0;
  if (nameNorm === queryNorm) {
    score = 200;
  } else if (nameNorm.startsWith(queryNorm)) {
    score = 135;
  } else if (nameNorm.split(/[\s-]+/).some((part) => part.startsWith(queryNorm))) {
    score = 100;
  } else if (nameNorm.includes(queryNorm)) {
    score = 65;
  } else if (oblastNorm.startsWith(queryNorm)) {
    score = 35;
  } else if (oblastNorm.includes(queryNorm) || raionNorm.includes(queryNorm)) {
    score = 20;
  } else {
    return 0;
  }

  if (item.isMajor) score += 16;
  if (item.kind === 'г.') score += 10;
  else if (item.kind === 'пгт') score += 5;
  return score;
}

export function getLocalSettlementSuggestions(
  rawQuery: string,
  countryFilter: SettlementCountryFilter = 'all',
  limit = 14,
): SettlementSearchResult[] {
  const index = getLocalSettlementIndex();
  const filteredPool =
    countryFilter === 'all'
      ? index
      : index.filter((item) => item.country === (countryFilter === 'ua' ? 'UA' : 'RU'));

  const stripped = stripSettlementKindPrefix(rawQuery);
  const queryNorm = normalizeSearchText(stripped);

  if (!queryNorm) {
    const featured: SettlementSearchResult[] = [];
    for (const target of FEATURED_DEFAULT_NAMES) {
      const targetNorm = normalizeSearchText(target);
      const hit = filteredPool.find((item) => normalizeSearchText(item.name) === targetNorm);
      if (hit) featured.push(hit);
    }
    if (featured.length < limit) {
      for (const item of filteredPool) {
        if (featured.length >= limit) break;
        if (!featured.some((f) => f.id === item.id) && item.isMajor) {
          featured.push(item);
        }
      }
    }
    return featured.slice(0, limit);
  }

  const scored: Array<{ item: SettlementSearchResult; score: number }> = [];
  for (const item of filteredPool) {
    const score = scoreSettlementMatch(item, queryNorm);
    if (score > 0) {
      scored.push({ item, score });
    }
  }

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.item.name.localeCompare(b.item.name, 'ru');
  });

  return scored.slice(0, limit).map((x) => x.item);
}

interface RemoteGeocodeResponse {
  results?: Array<{
    id: string;
    name: string;
    kind: string;
    oblast: string;
    raion?: string;
    country: 'UA' | 'RU';
    lat: number;
    lng: number;
    zoom: number;
    importance?: number;
  }>;
}

export async function searchSettlementsRemote(
  rawQuery: string,
  countryFilter: SettlementCountryFilter = 'all',
  signal?: AbortSignal,
): Promise<SettlementSearchResult[]> {
  const stripped = stripSettlementKindPrefix(rawQuery);
  if (stripped.length < 2) return [];

  const params = new URLSearchParams({
    q: stripped,
    country: countryFilter,
  });

  const resp = await fetch(`/api/geocode?${params.toString()}`, {
    method: 'GET',
    signal,
    headers: { Accept: 'application/json' },
  });
  if (!resp.ok) return [];
  const data = (await resp.json()) as RemoteGeocodeResponse;
  if (!Array.isArray(data?.results)) return [];

  return data.results.map((r) => {
    let oblast = r.oblast;
    let raion = r.raion;
    if (!oblast || oblast === 'Украина' || oblast === 'Россия') {
      const resolved = resolveRegionLabelsAt(r.lat, r.lng, r.country);
      oblast = resolved.oblast;
      if (!raion) raion = resolved.raion;
    }
    return {
      id: r.id,
      name: r.name,
      kind: r.kind,
      oblast,
      raion,
      country: r.country,
      lat: r.lat,
      lng: r.lng,
      zoom: r.zoom,
      source: 'remote',
      isMajor: (r.importance ?? 0) >= 0.68,
    };
  });
}

export function mergeSettlementResults(
  rawQuery: string,
  localItems: SettlementSearchResult[],
  remoteItems: SettlementSearchResult[],
  limit = 18,
): SettlementSearchResult[] {
  const queryNorm = normalizeSearchText(stripSettlementKindPrefix(rawQuery));
  const combined: SettlementSearchResult[] = [...localItems];

  for (const remote of remoteItems) {
    const rNameNorm = normalizeSearchText(remote.name);
    const dup = combined.find(
      (existing) =>
        normalizeSearchText(existing.name) === rNameNorm &&
        haversineDistanceKm(existing.lat, existing.lng, remote.lat, remote.lng) < 5,
    );
    if (!dup) {
      combined.push(remote);
    } else if (!dup.raion && remote.raion) {
      // Enrich local hit with exact district from OSM when missing
      dup.raion = remote.raion;
    }
  }

  if (!queryNorm) return combined.slice(0, limit);

  return combined
    .map((item) => ({
      item,
      score:
        scoreSettlementMatch(item, queryNorm) +
        (item.source === 'local' ? 4 : 0),
    }))
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return a.item.name.localeCompare(b.item.name, 'ru');
    })
    .slice(0, limit)
    .map((x) => x.item);
}
