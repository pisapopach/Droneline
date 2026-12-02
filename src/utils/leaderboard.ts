import type { AppLang } from './i18n';

export interface LeaderboardEntry {
  playerId: string;
  nickname: string;
  totalSeconds: number;
  updatedAt: number;
}

export interface LocalPlayerProfile {
  playerId: string;
  nickname: string;
  totalSeconds: number;
}

const PROFILE_STORAGE_KEY = 'airdef_player_profile_v1';
const LOCAL_ENTRIES_STORAGE_KEY = 'airdef_leaderboard_cache_v1';

const CALLSIGN_PREFIXES_RU = [
  'Сокол',
  'Беркут',
  'Вихрь',
  'Радар',
  'Щит',
  'Стриж',
  'Ястреб',
  'Альфа',
  'Орион',
  'Зенит',
  'Кречет',
  'Коршун',
  'Гром',
  'Гранит',
];

const CALLSIGN_PREFIXES_EN = [
  'Falcon',
  'Vanguard',
  'Radar',
  'Aegis',
  'Hawkeye',
  'Zenith',
  'Orion',
  'Bastion',
  'Kestrel',
  'Valkyrie',
];

function createPlayerId(): string {
  const rand = Math.random().toString(36).slice(2, 10);
  const time = Date.now().toString(36);
  return `p_${time}_${rand}`;
}

export function generateRandomNickname(lang: AppLang = 'ru'): string {
  const pool = lang === 'en' ? CALLSIGN_PREFIXES_EN : CALLSIGN_PREFIXES_RU;
  const word = pool[Math.floor(Math.random() * pool.length)];
  const num = Math.floor(10 + Math.random() * 89);
  return `${word}-${num}`;
}

export function sanitizeNicknameInput(raw: string): string {
  return raw
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 24);
}

export function loadLocalPlayerProfile(): LocalPlayerProfile {
  if (typeof window === 'undefined') {
    return { playerId: createPlayerId(), nickname: '', totalSeconds: 0 };
  }
  try {
    const raw = window.localStorage.getItem(PROFILE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<LocalPlayerProfile>;
      const playerId =
        typeof parsed.playerId === 'string' && /^[a-zA-Z0-9_-]{4,64}$/.test(parsed.playerId)
          ? parsed.playerId
          : createPlayerId();
      const nickname = typeof parsed.nickname === 'string' ? sanitizeNicknameInput(parsed.nickname) : '';
      const totalSeconds =
        typeof parsed.totalSeconds === 'number' && Number.isFinite(parsed.totalSeconds) && parsed.totalSeconds >= 0
          ? Math.floor(parsed.totalSeconds)
          : 0;
      return { playerId, nickname, totalSeconds };
    }
  } catch {
    // ignore storage errors
  }
  const fresh: LocalPlayerProfile = {
    playerId: createPlayerId(),
    nickname: '',
    totalSeconds: 0,
  };
  saveLocalPlayerProfile(fresh);
  return fresh;
}

export function saveLocalPlayerProfile(profile: LocalPlayerProfile): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // ignore storage errors
  }
}

export function loadCachedLeaderboard(): LeaderboardEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(LOCAL_ENTRIES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is LeaderboardEntry => {
        return (
          Boolean(item) &&
          typeof item === 'object' &&
          typeof (item as LeaderboardEntry).playerId === 'string' &&
          typeof (item as LeaderboardEntry).nickname === 'string' &&
          typeof (item as LeaderboardEntry).totalSeconds === 'number'
        );
      })
      .sort((a, b) => b.totalSeconds - a.totalSeconds);
  } catch {
    return [];
  }
}

export function saveCachedLeaderboard(entries: LeaderboardEntry[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LOCAL_ENTRIES_STORAGE_KEY, JSON.stringify(entries.slice(0, 100)));
  } catch {
    // ignore storage errors
  }
}

export function upsertLocalLeaderboardEntry(
  entries: LeaderboardEntry[],
  profile: LocalPlayerProfile,
): LeaderboardEntry[] {
  if (!profile.nickname) return entries;
  const now = Date.now();
  const map = new Map<string, LeaderboardEntry>();
  for (const e of entries) {
    map.set(e.playerId, e);
  }
  const existing = map.get(profile.playerId);
  map.set(profile.playerId, {
    playerId: profile.playerId,
    nickname: profile.nickname,
    totalSeconds: Math.max(existing?.totalSeconds ?? 0, profile.totalSeconds),
    updatedAt: now,
  });
  const sorted = Array.from(map.values()).sort((a, b) => {
    if (b.totalSeconds !== a.totalSeconds) return b.totalSeconds - a.totalSeconds;
    return b.updatedAt - a.updatedAt;
  });
  saveCachedLeaderboard(sorted);
  return sorted;
}

export async function fetchLeaderboardEntries(): Promise<LeaderboardEntry[]> {
  try {
    const res = await fetch('/api/leaderboard', { cache: 'no-store' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as { entries?: LeaderboardEntry[] };
    if (Array.isArray(data.entries)) {
      saveCachedLeaderboard(data.entries);
      return data.entries;
    }
  } catch {
    // Fallback to cached local entries if offline or static hosting
  }
  return loadCachedLeaderboard();
}

export async function syncLeaderboardProfile(params: {
  playerId: string;
  nickname: string;
  addSeconds: number;
}): Promise<{ entry?: LeaderboardEntry; entries?: LeaderboardEntry[] } | null> {
  const cleanNick = sanitizeNicknameInput(params.nickname);
  if (!cleanNick) return null;
  try {
    const res = await fetch('/api/leaderboard/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        playerId: params.playerId,
        nickname: cleanNick,
        addSeconds: Math.max(0, Math.floor(params.addSeconds)),
      }),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as {
      entry?: LeaderboardEntry;
      entries?: LeaderboardEntry[];
    };
    if (Array.isArray(data.entries)) {
      saveCachedLeaderboard(data.entries);
    }
    return data;
  } catch {
    return null;
  }
}

export function formatPlayDuration(totalSeconds: number, lang: AppLang = 'ru'): string {
  const sec = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(sec / 3600);
  const mins = Math.floor((sec % 3600) / 60);
  const remSec = sec % 60;

  const hUnit = lang === 'en' ? 'h' : 'ч';
  const mUnit = lang === 'en' ? 'm' : 'м';
  const sUnit = lang === 'en' ? 's' : 'с';
  const hUnitUk = lang === 'uk' ? 'год' : hUnit;
  const mUnitUk = lang === 'uk' ? 'хв' : mUnit;

  if (hours > 0) {
    return `${hours} ${hUnitUk} ${String(mins).padStart(2, '0')} ${mUnitUk} ${String(remSec).padStart(2, '0')} ${sUnit}`;
  }
  if (mins > 0) {
    return `${mins} ${mUnitUk} ${String(remSec).padStart(2, '0')} ${sUnit}`;
  }
  return `${remSec} ${sUnit}`;
}
