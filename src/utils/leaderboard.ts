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
  publicId?: string | null;
  nickname: string;
  totalSeconds: number;
  boundUid?: string | null;
  linkedEmailLabel?: string | null;
}

const PROFILE_STORAGE_KEY = 'airdef_player_profile_v1';
const PROFILE_COOKIE_KEY = 'airdef_prof_v1';
const LOCAL_ENTRIES_STORAGE_KEY = 'airdef_leaderboard_cache_v1';

function readProfileCookie(): string | null {
  if (typeof document === 'undefined' || !document.cookie) return null;
  try {
    const parts = document.cookie.split(';');
    for (const part of parts) {
      const idx = part.indexOf('=');
      if (idx < 0) continue;
      const key = part.slice(0, idx).trim();
      if (key === PROFILE_COOKIE_KEY) {
        return decodeURIComponent(part.slice(idx + 1).trim());
      }
    }
  } catch {
    // ignore cookie errors
  }
  return null;
}

function writeProfileCookie(rawJson: string): void {
  if (typeof document === 'undefined') return;
  try {
    const encoded = encodeURIComponent(rawJson);
    if (encoded.length > 3500) return;
    document.cookie = `${PROFILE_COOKIE_KEY}=${encoded}; path=/; max-age=31536000; SameSite=Lax`;
  } catch {
    // ignore cookie errors
  }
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

export function isValidEmailInput(raw: string): boolean {
  const normalized = raw.trim().toLowerCase();
  if (normalized.length < 5 || normalized.length > 160) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(normalized);
}

export async function deriveEmailAccountKey(rawEmail: string): Promise<string | null> {
  const normalized = rawEmail.trim().toLowerCase();
  if (!isValidEmailInput(normalized)) return null;
  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    const encoded = new TextEncoder().encode(`airdef_email_v1:${normalized}`);
    const digest = await window.crypto.subtle.digest('SHA-256', encoded);
    const hex = Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('')
      .slice(0, 32);
    return `em_${hex}`;
  }
  // Fallback deterministic hash for non-HTTPS local contexts without subtle crypto
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < normalized.length; i += 1) {
    const ch = normalized.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ (ch + i), 0x85ebca6b) >>> 0;
  }
  return `em_${h1.toString(16).padStart(8, '0')}${h2.toString(16).padStart(8, '0')}`;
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
  if (
    value &&
    typeof value === 'object' &&
    'toMillis' in value &&
    typeof (value as { toMillis: unknown }).toMillis === 'function'
  ) {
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

function parseServerEntry(raw: unknown): LeaderboardEntry | null {
  if (!raw || typeof raw !== 'object') return null;
  const rec = raw as Partial<LeaderboardEntry>;
  const playerId = typeof rec.playerId === 'string' && isValidUid(rec.playerId) ? rec.playerId : '';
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

export function mergeLeaderboardLists(...lists: LeaderboardEntry[][]): LeaderboardEntry[] {
  const map = new Map<string, LeaderboardEntry>();
  for (const list of lists) {
    for (const item of list) {
      if (!item.playerId || !item.nickname) continue;
      const existing = map.get(item.playerId);
      if (!existing) {
        map.set(item.playerId, item);
      } else {
        map.set(item.playerId, {
          playerId: item.playerId,
          nickname: item.updatedAt >= existing.updatedAt ? item.nickname : existing.nickname,
          totalSeconds: Math.max(existing.totalSeconds, item.totalSeconds),
          updatedAt: Math.max(existing.updatedAt, item.updatedAt),
        });
      }
    }
  }
  return Array.from(map.values())
    .sort((a, b) => {
      if (b.totalSeconds !== a.totalSeconds) return b.totalSeconds - a.totalSeconds;
      return b.updatedAt - a.updatedAt;
    })
    .slice(0, 100);
}

export function loadLocalPlayerProfile(): LocalPlayerProfile {
  if (typeof window === 'undefined') {
    return {
      playerId: createGuestPlayerId(),
      publicId: null,
      nickname: '',
      totalSeconds: 0,
      boundUid: null,
      linkedEmailLabel: null,
    };
  }
  try {
    const raw = window.localStorage.getItem(PROFILE_STORAGE_KEY) || readProfileCookie();
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<LocalPlayerProfile>;
      const playerId =
        typeof parsed.playerId === 'string' && isValidUid(parsed.playerId)
          ? parsed.playerId
          : createGuestPlayerId();
      const publicId =
        typeof parsed.publicId === 'string' && isValidUid(parsed.publicId) ? parsed.publicId : null;
      const nickname = typeof parsed.nickname === 'string' ? sanitizeNicknameInput(parsed.nickname) : '';
      const totalSeconds =
        typeof parsed.totalSeconds === 'number' && Number.isFinite(parsed.totalSeconds) && parsed.totalSeconds >= 0
          ? Math.min(LEADERBOARD_MAX_TOTAL_SECONDS, Math.floor(parsed.totalSeconds))
          : 0;
      const boundUid = typeof parsed.boundUid === 'string' && isValidUid(parsed.boundUid) ? parsed.boundUid : null;
      const linkedEmailLabel =
        typeof parsed.linkedEmailLabel === 'string' && isValidEmailInput(parsed.linkedEmailLabel)
          ? parsed.linkedEmailLabel.trim().toLowerCase()
          : null;
      const hydrated = { playerId, publicId, nickname, totalSeconds, boundUid, linkedEmailLabel };
      saveLocalPlayerProfile(hydrated);
      return hydrated;
    }
  } catch {
    // ignore storage errors
  }
  const fresh: LocalPlayerProfile = {
    playerId: createGuestPlayerId(),
    publicId: null,
    nickname: '',
    totalSeconds: 0,
    boundUid: null,
    linkedEmailLabel: null,
  };
  saveLocalPlayerProfile(fresh);
  return fresh;
}

export function saveLocalPlayerProfile(profile: LocalPlayerProfile): void {
  if (typeof window === 'undefined') return;
  try {
    const rawJson = JSON.stringify(profile);
    window.localStorage.setItem(PROFILE_STORAGE_KEY, rawJson);
    writeProfileCookie(rawJson);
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
  if (!profile.nickname) return entries;
  const entryId = profile.publicId || profile.playerId;
  const now = Date.now();
  const map = new Map<string, LeaderboardEntry>();
  for (const e of entries) {
    map.set(e.playerId, e);
  }
  const existing = map.get(entryId);
  map.set(entryId, {
    playerId: entryId,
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

export async function fetchServerLeaderboardEntries(): Promise<LeaderboardEntry[]> {
  try {
    const res = await fetch('/api/leaderboard', { cache: 'no-store' });
    if (!res.ok) return [];
    const data = (await res.json()) as { entries?: unknown };
    if (!Array.isArray(data.entries)) return [];
    return data.entries
      .map(parseServerEntry)
      .filter((item): item is LeaderboardEntry => item !== null);
  } catch {
    return [];
  }
}

export async function fetchServerProfile(accountKey: string): Promise<LeaderboardEntry | null> {
  if (!isValidUid(accountKey)) return null;
  try {
    const res = await fetch(`/api/leaderboard/profile/${encodeURIComponent(accountKey)}`, {
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { found?: boolean; entry?: unknown };
    if (!data.found || !data.entry) return null;
    return parseServerEntry(data.entry);
  } catch {
    return null;
  }
}

export async function syncServerLeaderboardProfile(params: {
  accountKey: string;
  nickname: string;
  addSeconds: number;
  initialSeconds?: number;
}): Promise<{ entry: LeaderboardEntry; entries: LeaderboardEntry[] } | null> {
  if (!isValidUid(params.accountKey)) return null;
  const cleanNick = sanitizeNicknameInput(params.nickname);
  if (!cleanNick) return null;
  try {
    const res = await fetch('/api/leaderboard/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        playerId: params.accountKey,
        nickname: cleanNick,
        addSeconds: Math.max(0, Math.min(LEADERBOARD_MAX_SYNC_DELTA_SECONDS, Math.floor(params.addSeconds))),
        initialSeconds: Math.max(
          0,
          Math.min(LEADERBOARD_MAX_SYNC_DELTA_SECONDS, Math.floor(params.initialSeconds ?? 0)),
        ),
      }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { entry?: unknown; entries?: unknown };
    const entry = parseServerEntry(data.entry);
    if (!entry) return null;
    const entries = Array.isArray(data.entries)
      ? data.entries
          .map(parseServerEntry)
          .filter((item): item is LeaderboardEntry => item !== null)
      : [];
    return { entry, entries };
  } catch {
    return null;
  }
}

export async function deleteServerLeaderboardProfile(accountKey: string): Promise<LeaderboardEntry[] | null> {
  if (!isValidUid(accountKey)) return null;
  try {
    const res = await fetch(`/api/leaderboard/profile/${encodeURIComponent(accountKey)}`, {
      method: 'DELETE',
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { entries?: unknown };
    if (!Array.isArray(data.entries)) return null;
    return data.entries
      .map(parseServerEntry)
      .filter((item): item is LeaderboardEntry => item !== null);
  } catch {
    return null;
  }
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

export async function fetchFirestoreLeaderboardEntries(): Promise<LeaderboardEntry[]> {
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
    return entries;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, LEADERBOARD_COLLECTION);
  }
}

export async function fetchLeaderboardEntries(): Promise<LeaderboardEntry[]> {
  const [firestoreResult, serverResult] = await Promise.allSettled([
    fetchFirestoreLeaderboardEntries(),
    fetchServerLeaderboardEntries(),
  ]);
  const firestoreEntries = firestoreResult.status === 'fulfilled' ? firestoreResult.value : [];
  const serverEntries = serverResult.status === 'fulfilled' ? serverResult.value : [];
  const merged = mergeLeaderboardLists(firestoreEntries, serverEntries);
  if (merged.length > 0) {
    saveCachedLeaderboard(merged);
  }
  return merged;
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
      const firestoreEntries: LeaderboardEntry[] = [];
      for (const d of snap.docs) {
        const parsed = parseLeaderboardDoc(d.data() as Record<string, unknown>, d.id);
        if (parsed) firestoreEntries.push(parsed);
      }
      void fetchServerLeaderboardEntries().then((serverEntries) => {
        const merged = mergeLeaderboardLists(firestoreEntries, serverEntries);
        saveCachedLeaderboard(merged);
        onUpdate(merged);
      });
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
