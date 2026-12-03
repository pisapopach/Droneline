import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  type Unsubscribe,
} from 'firebase/firestore';
import { OperationType, db, handleFirestoreError } from '../firebase';
import type { AppLang } from './i18n';

export const LEADERBOARD_COLLECTION = 'leaderboard';
export const LEADERBOARD_UID_MIN_LENGTH = 1;
export const LEADERBOARD_UID_MAX_LENGTH = 128;
export const LEADERBOARD_UID_PATTERN = /^[a-zA-Z0-9_\-]+$/;
export const LEADERBOARD_NICKNAME_MIN_LENGTH = 1;
export const LEADERBOARD_NICKNAME_MAX_LENGTH = 24;
export const LEADERBOARD_NICKNAME_PATTERN = /^[^\n\r\t]+$/;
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
  boundUid?: string | null;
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

export function createGuestPlayerId(): string {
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
  const cleaned = raw
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, LEADERBOARD_NICKNAME_MAX_LENGTH);
  if (cleaned.length < LEADERBOARD_NICKNAME_MIN_LENGTH) return '';
  if (!LEADERBOARD_NICKNAME_PATTERN.test(cleaned)) return '';
  return cleaned;
}

function isValidUid(uid: string): boolean {
  return (
    typeof uid === 'string' &&
    uid.length >= LEADERBOARD_UID_MIN_LENGTH &&
    uid.length <= LEADERBOARD_UID_MAX_LENGTH &&
    LEADERBOARD_UID_PATTERN.test(uid)
  );
}

function toEpochMs(value: unknown): number {
  if (value instanceof Timestamp) return value.toMillis();
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (value && typeof value === 'object' && 'toMillis' in value && typeof (value as { toMillis: unknown }).toMillis === 'function') {
    return (value as { toMillis: () => number }).toMillis();
  }
  return Date.now();
}

function parseLeaderboardDoc(data: Record<string, unknown>, docId: string): LeaderboardEntry | null {
  const uid = typeof data.uid === 'string' && isValidUid(data.uid) ? data.uid : docId;
  const nickname = typeof data.nickname === 'string' ? sanitizeNicknameInput(data.nickname) : '';
  const totalSeconds =
    typeof data.totalSeconds === 'number' && Number.isFinite(data.totalSeconds) && data.totalSeconds >= 0
      ? Math.min(LEADERBOARD_MAX_TOTAL_SECONDS, Math.floor(data.totalSeconds))
      : 0;
  if (!isValidUid(uid) || !nickname) return null;
  return {
    playerId: uid,
    nickname,
    totalSeconds,
    updatedAt: toEpochMs(data.updatedAt),
  };
}

export function loadLocalPlayerProfile(): LocalPlayerProfile {
  if (typeof window === 'undefined') {
    return { playerId: createGuestPlayerId(), nickname: '', totalSeconds: 0, boundUid: null };
  }
  try {
    const raw = window.localStorage.getItem(PROFILE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<LocalPlayerProfile>;
      const playerId =
        typeof parsed.playerId === 'string' && isValidUid(parsed.playerId)
          ? parsed.playerId
          : createGuestPlayerId();
      const nickname = typeof parsed.nickname === 'string' ? sanitizeNicknameInput(parsed.nickname) : '';
      const totalSeconds =
        typeof parsed.totalSeconds === 'number' && Number.isFinite(parsed.totalSeconds) && parsed.totalSeconds >= 0
          ? Math.min(LEADERBOARD_MAX_TOTAL_SECONDS, Math.floor(parsed.totalSeconds))
          : 0;
      const boundUid = typeof parsed.boundUid === 'string' && isValidUid(parsed.boundUid) ? parsed.boundUid : null;
      return { playerId, nickname, totalSeconds, boundUid };
    }
  } catch {
    // ignore storage errors
  }
  const fresh: LocalPlayerProfile = {
    playerId: createGuestPlayerId(),
    nickname: '',
    totalSeconds: 0,
    boundUid: null,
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

export function removeLocalLeaderboardEntry(
  entries: LeaderboardEntry[],
  playerId: string,
): LeaderboardEntry[] {
  const next = entries.filter((e) => e.playerId !== playerId);
  saveCachedLeaderboard(next);
  return next;
}

export async function deleteCloudLeaderboardProfile(uid: string): Promise<void> {
  if (!isValidUid(uid)) return;
  const docPath = `${LEADERBOARD_COLLECTION}/${uid}`;
  try {
    await deleteDoc(doc(db, LEADERBOARD_COLLECTION, uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, docPath);
  }
}

export async function fetchCloudPlayerProfile(uid: string): Promise<LeaderboardEntry | null> {
  if (!isValidUid(uid)) return null;
  const docPath = `${LEADERBOARD_COLLECTION}/${uid}`;
  try {
    const snap = await getDoc(doc(db, LEADERBOARD_COLLECTION, uid));
    if (!snap.exists()) return null;
    return parseLeaderboardDoc(snap.data() as Record<string, unknown>, snap.id);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, docPath);
  }
}

export async function fetchLeaderboardEntries(): Promise<LeaderboardEntry[]> {
  try {
    const q = query(
      collection(db, LEADERBOARD_COLLECTION),
      orderBy('totalSeconds', 'desc'),
      limit(100),
    );
    const snap = await getDocs(q);
    const entries: LeaderboardEntry[] = [];
    for (const d of snap.docs) {
      const parsed = parseLeaderboardDoc(d.data() as Record<string, unknown>, d.id);
      if (parsed) entries.push(parsed);
    }
    saveCachedLeaderboard(entries);
    return entries;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, LEADERBOARD_COLLECTION);
  }
}

export function subscribeLeaderboardEntries(
  onUpdate: (entries: LeaderboardEntry[]) => void,
): Unsubscribe {
  const q = query(
    collection(db, LEADERBOARD_COLLECTION),
    orderBy('totalSeconds', 'desc'),
    limit(100),
  );
  return onSnapshot(
    q,
    (snap) => {
      const entries: LeaderboardEntry[] = [];
      for (const d of snap.docs) {
        const parsed = parseLeaderboardDoc(d.data() as Record<string, unknown>, d.id);
        if (parsed) entries.push(parsed);
      }
      saveCachedLeaderboard(entries);
      onUpdate(entries);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, LEADERBOARD_COLLECTION);
    },
  );
}

export async function syncLeaderboardProfile(params: {
  uid: string;
  nickname: string;
  addSeconds: number;
}): Promise<LeaderboardEntry | null> {
  if (!isValidUid(params.uid)) return null;
  const cleanNick = sanitizeNicknameInput(params.nickname);
  if (!cleanNick) return null;

  const docPath = `${LEADERBOARD_COLLECTION}/${params.uid}`;
  const docRef = doc(db, LEADERBOARD_COLLECTION, params.uid);
  const delta = Math.max(0, Math.min(LEADERBOARD_MAX_SYNC_DELTA_SECONDS, Math.floor(params.addSeconds)));

  let existingSnap;
  try {
    existingSnap = await getDoc(docRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, docPath);
  }

  if (!existingSnap.exists()) {
    const initialSeconds = Math.min(LEADERBOARD_MAX_TOTAL_SECONDS, delta);
    try {
      await setDoc(docRef, {
        uid: params.uid,
        nickname: cleanNick,
        totalSeconds: initialSeconds,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, docPath);
    }
    return {
      playerId: params.uid,
      nickname: cleanNick,
      totalSeconds: initialSeconds,
      updatedAt: Date.now(),
    };
  }

  const rawData = existingSnap.data() as Record<string, unknown>;
  const currentTotal =
    typeof rawData.totalSeconds === 'number' && Number.isFinite(rawData.totalSeconds) && rawData.totalSeconds >= 0
      ? Math.min(LEADERBOARD_MAX_TOTAL_SECONDS, Math.floor(rawData.totalSeconds))
      : 0;

  if (delta > 0) {
    const nextTotal = Math.min(LEADERBOARD_MAX_TOTAL_SECONDS, currentTotal + delta);
    try {
      await updateDoc(docRef, {
        nickname: cleanNick,
        totalSeconds: nextTotal,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, docPath);
    }
    return {
      playerId: params.uid,
      nickname: cleanNick,
      totalSeconds: nextTotal,
      updatedAt: Date.now(),
    };
  }

  try {
    await updateDoc(docRef, {
      nickname: cleanNick,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
  return {
    playerId: params.uid,
    nickname: cleanNick,
    totalSeconds: currentTotal,
    updatedAt: Date.now(),
  };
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
