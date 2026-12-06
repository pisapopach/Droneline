import type { AppLang } from './i18n';

export const LEADERBOARD_NICKNAME_MIN_LENGTH = 1;
export const LEADERBOARD_NICKNAME_MAX_LENGTH = 24;
export const LEADERBOARD_NICKNAME_PATTERN = /^[^\n\r\t]+$/;
export const LEADERBOARD_PASSWORD_MIN_LENGTH = 4;
export const LEADERBOARD_PASSWORD_MAX_LENGTH = 64;
export const LEADERBOARD_MAX_TOTAL_SECONDS = 315360000;
export const LEADERBOARD_MAX_SYNC_DELTA_SECONDS = 86400;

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

export type AuthErrorCode =
  | 'INVALID_NICKNAME'
  | 'INVALID_PASSWORD'
  | 'NICKNAME_TAKEN'
  | 'ACCOUNT_NOT_FOUND'
  | 'WRONG_PASSWORD'
  | 'TOO_MANY_ATTEMPTS'
  | 'FORBIDDEN_ORIGIN'
  | 'UNAUTHORIZED'
  | 'NETWORK_ERROR';

export interface AuthActionResult {
  ok: boolean;
  error?: AuthErrorCode;
  entry?: LeaderboardEntry;
  entries?: LeaderboardEntry[];
}

const PROFILE_STORAGE_KEY = 'airdef_player_profile_v2';
const LOCAL_ENTRIES_STORAGE_KEY = 'airdef_leaderboard_cache_v2';

// Kept strictly in JS memory (never written to localStorage, sessionStorage, or document.cookie)
let inMemorySessionToken: string | null = null;

export function getInMemorySessionToken(): string | null {
  return inMemorySessionToken;
}

export function setInMemorySessionToken(token: string | null): void {
  inMemorySessionToken = token && token.trim().length > 0 ? token.trim() : null;
}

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

export function generateRandomNickname(lang: AppLang = 'ru'): string {
  const pool = lang === 'en' ? CALLSIGN_PREFIXES_EN : CALLSIGN_PREFIXES_RU;
  const word = pool[Math.floor(Math.random() * pool.length)];
  const num = Math.floor(10 + Math.random() * 89);
  return `${word}-${num}`;
}

export function sanitizeNicknameInput(raw: string): string {
  const cleaned = raw
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, LEADERBOARD_NICKNAME_MAX_LENGTH);
  if (cleaned.length < LEADERBOARD_NICKNAME_MIN_LENGTH) return '';
  if (!LEADERBOARD_NICKNAME_PATTERN.test(cleaned)) return '';
  return cleaned;
}

export function isValidPasswordInput(raw: string): boolean {
  if (typeof raw !== 'string') return false;
  if (/[\u0000-\u001F\u007F]/.test(raw)) return false;
  if (raw.trim().length === 0) return false;
  return raw.length >= LEADERBOARD_PASSWORD_MIN_LENGTH && raw.length <= LEADERBOARD_PASSWORD_MAX_LENGTH;
}

function isValidPublicId(id: string): boolean {
  return typeof id === 'string' && id.length >= 1 && id.length <= 128 && /^[a-zA-Z0-9_-]+$/.test(id);
}

function parseServerEntry(raw: unknown): LeaderboardEntry | null {
  if (!raw || typeof raw !== 'object') return null;
  const rec = raw as Partial<LeaderboardEntry>;
  const playerId = typeof rec.playerId === 'string' && isValidPublicId(rec.playerId) ? rec.playerId : '';
  const nickname = typeof rec.nickname === 'string' ? sanitizeNicknameInput(rec.nickname) : '';
  const totalSeconds =
    typeof rec.totalSeconds === 'number' && Number.isFinite(rec.totalSeconds) && rec.totalSeconds >= 0
      ? Math.min(LEADERBOARD_MAX_TOTAL_SECONDS, Math.floor(rec.totalSeconds))
      : 0;
  const updatedAt =
    typeof rec.updatedAt === 'number' && Number.isFinite(rec.updatedAt) && rec.updatedAt > 0
      ? Math.floor(rec.updatedAt)
      : Date.now();
  if (!playerId || !nickname) return null;
  return { playerId, nickname, totalSeconds, updatedAt };
}

export function loadEmptyPlayerProfile(): LocalPlayerProfile {
  return {
    playerId: '',
    nickname: '',
    totalSeconds: 0,
  };
}

export function loadLocalPlayerProfile(): LocalPlayerProfile {
  if (typeof window === 'undefined') return loadEmptyPlayerProfile();
  try {
    const raw = window.localStorage.getItem(PROFILE_STORAGE_KEY);
    if (!raw) return loadEmptyPlayerProfile();
    const parsed = JSON.parse(raw) as Partial<LocalPlayerProfile>;
    const playerId = typeof parsed.playerId === 'string' && isValidPublicId(parsed.playerId) ? parsed.playerId : '';
    const nickname = typeof parsed.nickname === 'string' ? sanitizeNicknameInput(parsed.nickname) : '';
    const totalSeconds =
      typeof parsed.totalSeconds === 'number' && Number.isFinite(parsed.totalSeconds) && parsed.totalSeconds >= 0
        ? Math.min(LEADERBOARD_MAX_TOTAL_SECONDS, Math.floor(parsed.totalSeconds))
        : 0;
    if (!playerId || !nickname) return loadEmptyPlayerProfile();
    return { playerId, nickname, totalSeconds };
  } catch {
    return loadEmptyPlayerProfile();
  }
}

export function saveLocalPlayerProfile(profile: LocalPlayerProfile): void {
  if (typeof window === 'undefined') return;
  try {
    if (!profile.nickname || !profile.playerId) {
      window.localStorage.removeItem(PROFILE_STORAGE_KEY);
      return;
    }
    window.localStorage.setItem(
      PROFILE_STORAGE_KEY,
      JSON.stringify({
        playerId: profile.playerId,
        nickname: profile.nickname,
        totalSeconds: profile.totalSeconds,
      }),
    );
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
      .map(parseServerEntry)
      .filter((item): item is LeaderboardEntry => item !== null)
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
  if (!profile.nickname || !profile.playerId) return entries;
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

function buildAuthHeaders(includeJson = false): Record<string, string> {
  const headers: Record<string, string> = {
    'X-Requested-With': 'airdef-client',
  };
  if (includeJson) {
    headers['Content-Type'] = 'application/json';
  }
  if (inMemorySessionToken) {
    headers.Authorization = `Bearer ${inMemorySessionToken}`;
  }
  return headers;
}

export async function fetchLeaderboardEntries(): Promise<LeaderboardEntry[]> {
  try {
    const res = await fetch('/api/leaderboard', { cache: 'no-store' });
    if (!res.ok) return [];
    const data = (await res.json()) as { entries?: unknown };
    if (!Array.isArray(data.entries)) return [];
    const entries = data.entries
      .map(parseServerEntry)
      .filter((item): item is LeaderboardEntry => item !== null);
    saveCachedLeaderboard(entries);
    return entries;
  } catch {
    return [];
  }
}

export async function fetchSessionLeaderboardProfile(): Promise<{
  reachable: boolean;
  authenticated: boolean;
  entry: LeaderboardEntry | null;
}> {
  try {
    const res = await fetch('/api/leaderboard/session', {
      cache: 'no-store',
      headers: buildAuthHeaders(false),
    });
    if (!res.ok) {
      return { reachable: false, authenticated: false, entry: null };
    }
    const data = (await res.json()) as {
      authenticated?: unknown;
      entry?: unknown;
      sessionToken?: unknown;
    };
    if (data.authenticated === true) {
      const entry = parseServerEntry(data.entry);
      if (entry) {
        if (typeof data.sessionToken === 'string' && data.sessionToken.trim()) {
          setInMemorySessionToken(data.sessionToken);
        }
        return { reachable: true, authenticated: true, entry };
      }
    }
    setInMemorySessionToken(null);
    return { reachable: true, authenticated: false, entry: null };
  } catch {
    return { reachable: false, authenticated: false, entry: null };
  }
}

export async function registerPasswordAccount(
  nickname: string,
  password: string,
): Promise<AuthActionResult> {
  try {
    const res = await fetch('/api/leaderboard/register', {
      method: 'POST',
      headers: buildAuthHeaders(true),
      body: JSON.stringify({ nickname, password }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      error?: AuthErrorCode;
      entry?: unknown;
      entries?: unknown;
      sessionToken?: unknown;
    };
    if (!res.ok) {
      return { ok: false, error: data.error ?? 'NETWORK_ERROR' };
    }
    const entry = parseServerEntry(data.entry);
    if (!entry) return { ok: false, error: 'NETWORK_ERROR' };
    if (typeof data.sessionToken === 'string') {
      setInMemorySessionToken(data.sessionToken);
    }
    const entries = Array.isArray(data.entries)
      ? data.entries
          .map(parseServerEntry)
          .filter((item): item is LeaderboardEntry => item !== null)
      : [];
    saveCachedLeaderboard(entries);
    return { ok: true, entry, entries };
  } catch {
    return { ok: false, error: 'NETWORK_ERROR' };
  }
}

export async function loginPasswordAccount(
  nickname: string,
  password: string,
): Promise<AuthActionResult> {
  try {
    const res = await fetch('/api/leaderboard/login', {
      method: 'POST',
      headers: buildAuthHeaders(true),
      body: JSON.stringify({ nickname, password }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      error?: AuthErrorCode;
      entry?: unknown;
      entries?: unknown;
      sessionToken?: unknown;
    };
    if (!res.ok) {
      return { ok: false, error: data.error ?? 'NETWORK_ERROR' };
    }
    const entry = parseServerEntry(data.entry);
    if (!entry) return { ok: false, error: 'NETWORK_ERROR' };
    if (typeof data.sessionToken === 'string') {
      setInMemorySessionToken(data.sessionToken);
    }
    const entries = Array.isArray(data.entries)
      ? data.entries
          .map(parseServerEntry)
          .filter((item): item is LeaderboardEntry => item !== null)
      : [];
    saveCachedLeaderboard(entries);
    return { ok: true, entry, entries };
  } catch {
    return { ok: false, error: 'NETWORK_ERROR' };
  }
}

export async function logoutPasswordAccount(): Promise<void> {
  try {
    await fetch('/api/leaderboard/logout', {
      method: 'POST',
      headers: buildAuthHeaders(false),
    });
  } catch {
    // Best-effort cookie clear
  } finally {
    setInMemorySessionToken(null);
  }
}

export async function syncAuthenticatedPlaytime(
  addSeconds: number,
): Promise<{ entry: LeaderboardEntry; entries: LeaderboardEntry[]; unauthorized?: boolean } | null> {
  try {
    const res = await fetch('/api/leaderboard/sync', {
      method: 'POST',
      headers: buildAuthHeaders(true),
      body: JSON.stringify({
        addSeconds: Math.max(0, Math.min(LEADERBOARD_MAX_SYNC_DELTA_SECONDS, Math.floor(addSeconds))),
      }),
    });
    if (res.status === 401) {
      setInMemorySessionToken(null);
      return null;
    }
    if (!res.ok) return null;
    const data = (await res.json()) as { entry?: unknown; entries?: unknown };
    const entry = parseServerEntry(data.entry);
    if (!entry) return null;
    const entries = Array.isArray(data.entries)
      ? data.entries
          .map(parseServerEntry)
          .filter((item): item is LeaderboardEntry => item !== null)
      : [];
    saveCachedLeaderboard(entries);
    return { entry, entries };
  } catch {
    return null;
  }
}

export async function deleteAuthenticatedAccount(): Promise<{
  ok: boolean;
  entries?: LeaderboardEntry[];
}> {
  try {
    const res = await fetch('/api/leaderboard/account', {
      method: 'DELETE',
      headers: buildAuthHeaders(false),
    });
    if (!res.ok) return { ok: false };
    const data = (await res.json()) as { entries?: unknown };
    setInMemorySessionToken(null);
    const entries = Array.isArray(data.entries)
      ? data.entries
          .map(parseServerEntry)
          .filter((item): item is LeaderboardEntry => item !== null)
      : [];
    saveCachedLeaderboard(entries);
    return { ok: true, entries };
  } catch {
    return { ok: false };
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
