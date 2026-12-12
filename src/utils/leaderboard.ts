import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  Timestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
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

interface ActiveSessionState {
  accountKey: string;
  playerId: string;
  nickname: string;
  totalSeconds: number;
  verifier: string;
}

const PROFILE_STORAGE_KEY = 'airdef_player_profile_v2';
const SESSION_STORAGE_KEY = 'airdef_auth_session_v1';
const LOCAL_ENTRIES_STORAGE_KEY = 'airdef_leaderboard_cache_v2';

let activeSession: ActiveSessionState | null = null;

function isValidAccountKey(key: string): boolean {
  return typeof key === 'string' && key.length === 35 && /^nk_[a-f0-9]{32}$/.test(key);
}

function isValidVerifierHex(verifier: string): boolean {
  return typeof verifier === 'string' && verifier.length === 64 && /^[a-f0-9]{64}$/.test(verifier);
}

function loadPersistedSession(): ActiveSessionState | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ActiveSessionState>;
    const accountKey = typeof parsed.accountKey === 'string' && isValidAccountKey(parsed.accountKey) ? parsed.accountKey : '';
    const playerId = typeof parsed.playerId === 'string' && isValidPublicId(parsed.playerId) ? parsed.playerId : '';
    const nickname = typeof parsed.nickname === 'string' ? sanitizeNicknameInput(parsed.nickname) : '';
    const verifier = typeof parsed.verifier === 'string' && isValidVerifierHex(parsed.verifier) ? parsed.verifier : '';
    const totalSeconds =
      typeof parsed.totalSeconds === 'number' && Number.isFinite(parsed.totalSeconds) && parsed.totalSeconds >= 0
        ? Math.min(LEADERBOARD_MAX_TOTAL_SECONDS, Math.floor(parsed.totalSeconds))
        : 0;
    if (!accountKey || !playerId || !nickname || !verifier) {
      window.localStorage.removeItem(SESSION_STORAGE_KEY);
      return null;
    }
    return { accountKey, playerId, nickname, totalSeconds, verifier };
  } catch {
    return null;
  }
}

function setActiveSession(session: ActiveSessionState | null): void {
  activeSession = session;
  if (typeof window === 'undefined') return;
  try {
    if (!session) {
      window.localStorage.removeItem(SESSION_STORAGE_KEY);
      return;
    }
    window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
  } catch {
    // ignore storage errors
  }
}

export function hasSavedAuthSession(): boolean {
  return loadPersistedSession() !== null;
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

function bytesToHex(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 1) {
    out += bytes[i].toString(16).padStart(2, '0');
  }
  return out;
}

// Pure-JS SHA-256 fallback only when crypto.subtle is unavailable (e.g. non-HTTPS LAN dev)
function sha256FallbackBytes(input: string): Uint8Array {
  const utf8 = new TextEncoder().encode(input);
  const K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ]);
  const bitLen = utf8.length * 8;
  const paddedLen = Math.ceil((utf8.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(utf8);
  padded[utf8.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
  view.setUint32(paddedLen - 4, bitLen >>> 0, false);

  let h0 = 0x6a09e667;
  let h1 = 0xbb67ae85;
  let h2 = 0x3c6ef372;
  let h3 = 0xa54ff53a;
  let h4 = 0x510e527f;
  let h5 = 0x9b05688c;
  let h6 = 0x1f83d9ab;
  let h7 = 0x5be0cd19;

  const w = new Uint32Array(64);
  const rotr = (x: number, n: number) => (x >>> n) | (x << (32 - n));

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i += 1) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i += 1) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }
    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    let f = h5;
    let g = h6;
    let h = h7;
    for (let i = 0; i < 64; i += 1) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + K[i] + w[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;
      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }
    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
    h5 = (h5 + f) >>> 0;
    h6 = (h6 + g) >>> 0;
    h7 = (h7 + h) >>> 0;
  }

  const out = new Uint8Array(32);
  const outView = new DataView(out.buffer);
  [h0, h1, h2, h3, h4, h5, h6, h7].forEach((val, idx) => outView.setUint32(idx * 4, val, false));
  return out;
}

async function sha256Hex(text: string): Promise<string> {
  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    const encoded = new TextEncoder().encode(text);
    const digest = await window.crypto.subtle.digest('SHA-256', encoded);
    return bytesToHex(new Uint8Array(digest));
  }
  return bytesToHex(sha256FallbackBytes(text));
}

function normalizeNicknameKey(nickname: string): string {
  return nickname.trim().toLocaleLowerCase('ru');
}

async function deriveAccountIdentifiers(nickname: string): Promise<{
  accountKey: string;
  playerId: string;
  nickNorm: string;
}> {
  const nickNorm = normalizeNicknameKey(nickname);
  const nickHash = await sha256Hex(`airdef_nick_v1:${nickNorm}`);
  const accountKey = `nk_${nickHash.slice(0, 32)}`;
  const pubHash = await sha256Hex(`airdef_pub:${accountKey}`);
  const playerId = `u_${pubHash.slice(0, 16)}`;
  return { accountKey, playerId, nickNorm };
}

async function derivePasswordVerifier(nickNorm: string, password: string): Promise<string> {
  const saltStr = `airdef_pw_salt_v1:${nickNorm}`;
  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    const enc = new TextEncoder();
    const keyMaterial = await window.crypto.subtle.importKey(
      'raw',
      enc.encode(password),
      { name: 'PBKDF2' },
      false,
      ['deriveBits'],
    );
    const bits = await window.crypto.subtle.deriveBits(
      {
        name: 'PBKDF2',
        salt: enc.encode(saltStr),
        iterations: 100000,
        hash: 'SHA-256',
      },
      keyMaterial,
      256,
    );
    return bytesToHex(new Uint8Array(bits));
  }
  // Deterministic stretched fallback if crypto.subtle unavailable
  let acc = `${saltStr}:${password}`;
  for (let i = 0; i < 1200; i += 1) {
    acc = bytesToHex(sha256FallbackBytes(`${acc}:${i}`));
  }
  return acc;
}

function parseTimestampMs(raw: unknown): number {
  if (raw instanceof Timestamp) return raw.toMillis();
  if (typeof raw === 'number' && Number.isFinite(raw) && raw > 0) return Math.floor(raw);
  if (raw && typeof raw === 'object' && 'toMillis' in raw && typeof (raw as { toMillis?: unknown }).toMillis === 'function') {
    return (raw as { toMillis: () => number }).toMillis();
  }
  return Date.now();
}

function parseLeaderboardEntry(raw: unknown): LeaderboardEntry | null {
  if (!raw || typeof raw !== 'object') return null;
  const rec = raw as Record<string, unknown>;
  const rawId = typeof rec.playerId === 'string' ? rec.playerId : typeof rec.uid === 'string' ? rec.uid : '';
  const playerId = rawId && isValidPublicId(rawId) ? rawId : '';
  const nickname = typeof rec.nickname === 'string' ? sanitizeNicknameInput(rec.nickname) : '';
  const totalSeconds =
    typeof rec.totalSeconds === 'number' && Number.isFinite(rec.totalSeconds) && rec.totalSeconds >= 0
      ? Math.min(LEADERBOARD_MAX_TOTAL_SECONDS, Math.floor(rec.totalSeconds))
      : 0;
  const updatedAt = parseTimestampMs(rec.updatedAt);
  if (!playerId || !nickname) return null;
  return { playerId, nickname, totalSeconds, updatedAt };
}

function extractFirestoreErrorCode(error: unknown): string {
  if (error && typeof error === 'object' && 'code' in error && typeof (error as { code?: unknown }).code === 'string') {
    return (error as { code: string }).code;
  }
  return '';
}

function isPermissionDeniedError(error: unknown): boolean {
  const code = extractFirestoreErrorCode(error);
  if (code === 'permission-denied' || code === 'PERMISSION_DENIED') return true;
  const msg = error instanceof Error ? error.message.toLowerCase() : '';
  return msg.includes('missing or insufficient permissions') || msg.includes('permission_denied');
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
      .map(parseLeaderboardEntry)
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

export async function fetchLeaderboardEntries(): Promise<LeaderboardEntry[]> {
  const pathForGetDocs = 'leaderboard';
  try {
    const q = query(collection(db, pathForGetDocs), orderBy('totalSeconds', 'desc'), limit(100));
    const snap = await getDocs(q);
    const entries: LeaderboardEntry[] = [];
    snap.forEach((docSnap) => {
      const parsed = parseLeaderboardEntry(docSnap.data());
      if (parsed) {
        entries.push(parsed);
      }
    });
    entries.sort((a, b) => {
      if (b.totalSeconds !== a.totalSeconds) return b.totalSeconds - a.totalSeconds;
      return b.updatedAt - a.updatedAt;
    });
    saveCachedLeaderboard(entries);
    return entries;
  } catch (error) {
    if (isPermissionDeniedError(error)) {
      handleFirestoreError(error, OperationType.LIST, pathForGetDocs);
    }
    return loadCachedLeaderboard();
  }
}

export async function fetchSessionLeaderboardProfile(): Promise<{
  reachable: boolean;
  authenticated: boolean;
  entry: LeaderboardEntry | null;
}> {
  const session = activeSession ?? loadPersistedSession();
  if (!session) {
    return { reachable: true, authenticated: false, entry: null };
  }
  activeSession = session;

  try {
    const snap = await getDoc(doc(db, 'leaderboard', session.accountKey));
    if (!snap.exists()) {
      setActiveSession(null);
      return { reachable: true, authenticated: false, entry: null };
    }
    const parsed = parseLeaderboardEntry(snap.data());
    if (!parsed) {
      setActiveSession(null);
      return { reachable: true, authenticated: false, entry: null };
    }

    try {
      await updateDoc(doc(db, 'player_secrets', session.accountKey), {
        verifier: session.verifier,
        markedDeleted: false,
        lastSyncAt: serverTimestamp(),
      });
    } catch (verifyErr) {
      if (isPermissionDeniedError(verifyErr)) {
        setActiveSession(null);
        return { reachable: true, authenticated: false, entry: null };
      }
      throw verifyErr;
    }

    const updatedSession: ActiveSessionState = {
      ...session,
      playerId: parsed.playerId,
      nickname: parsed.nickname,
      totalSeconds: Math.max(session.totalSeconds, parsed.totalSeconds),
    };
    setActiveSession(updatedSession);
    return {
      reachable: true,
      authenticated: true,
      entry: {
        ...parsed,
        totalSeconds: updatedSession.totalSeconds,
      },
    };
  } catch (error) {
    if (isPermissionDeniedError(error)) {
      setActiveSession(null);
      return { reachable: true, authenticated: false, entry: null };
    }
    return { reachable: false, authenticated: false, entry: null };
  }
}

export async function registerPasswordAccount(
  nickname: string,
  password: string,
): Promise<AuthActionResult> {
  const cleanedNick = sanitizeNicknameInput(nickname);
  if (!cleanedNick) return { ok: false, error: 'INVALID_NICKNAME' };
  if (!isValidPasswordInput(password)) return { ok: false, error: 'INVALID_PASSWORD' };

  try {
    const { accountKey, playerId, nickNorm } = await deriveAccountIdentifiers(cleanedNick);
    const existingSnap = await getDoc(doc(db, 'leaderboard', accountKey));
    if (existingSnap.exists()) {
      return { ok: false, error: 'NICKNAME_TAKEN' };
    }

    const verifier = await derivePasswordVerifier(nickNorm, password);
    const batch = writeBatch(db);
    batch.set(doc(db, 'player_secrets', accountKey), {
      accountKey,
      verifier,
      markedDeleted: false,
      createdAt: serverTimestamp(),
      lastSyncAt: serverTimestamp(),
    });
    batch.set(doc(db, 'leaderboard', accountKey), {
      accountKey,
      playerId,
      nickname: cleanedNick,
      totalSeconds: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    try {
      await batch.commit();
    } catch (commitError) {
      if (isPermissionDeniedError(commitError) || extractFirestoreErrorCode(commitError) === 'already-exists') {
        const recheckSnap = await getDoc(doc(db, 'leaderboard', accountKey)).catch(() => null);
        if (recheckSnap?.exists()) {
          return { ok: false, error: 'NICKNAME_TAKEN' };
        }
        handleFirestoreError(commitError, OperationType.CREATE, `leaderboard/${accountKey}`);
      }
      throw commitError;
    }

    const createdEntry: LeaderboardEntry = {
      playerId,
      nickname: cleanedNick,
      totalSeconds: 0,
      updatedAt: Date.now(),
    };
    setActiveSession({
      accountKey,
      playerId,
      nickname: cleanedNick,
      totalSeconds: 0,
      verifier,
    });

    const entries = await fetchLeaderboardEntries();
    const merged = upsertLocalLeaderboardEntry(entries, {
      playerId,
      nickname: cleanedNick,
      totalSeconds: 0,
    });
    return { ok: true, entry: createdEntry, entries: merged };
  } catch {
    return { ok: false, error: 'NETWORK_ERROR' };
  }
}

export async function loginPasswordAccount(
  nickname: string,
  password: string,
): Promise<AuthActionResult> {
  const cleanedNick = sanitizeNicknameInput(nickname);
  if (!cleanedNick) return { ok: false, error: 'INVALID_NICKNAME' };
  if (typeof password !== 'string' || password.length === 0 || password.length > LEADERBOARD_PASSWORD_MAX_LENGTH || /[\u0000-\u001F\u007F]/.test(password)) {
    return { ok: false, error: 'INVALID_PASSWORD' };
  }

  try {
    const { accountKey, nickNorm } = await deriveAccountIdentifiers(cleanedNick);
    const snap = await getDoc(doc(db, 'leaderboard', accountKey));
    if (!snap.exists()) {
      return { ok: false, error: 'ACCOUNT_NOT_FOUND' };
    }
    const parsedEntry = parseLeaderboardEntry(snap.data());
    if (!parsedEntry) {
      return { ok: false, error: 'ACCOUNT_NOT_FOUND' };
    }

    const verifier = await derivePasswordVerifier(nickNorm, password);
    try {
      await updateDoc(doc(db, 'player_secrets', accountKey), {
        verifier,
        markedDeleted: false,
        lastSyncAt: serverTimestamp(),
      });
    } catch (verifyErr) {
      if (isPermissionDeniedError(verifyErr)) {
        return { ok: false, error: 'WRONG_PASSWORD' };
      }
      throw verifyErr;
    }

    setActiveSession({
      accountKey,
      playerId: parsedEntry.playerId,
      nickname: parsedEntry.nickname,
      totalSeconds: parsedEntry.totalSeconds,
      verifier,
    });

    const entries = await fetchLeaderboardEntries();
    return { ok: true, entry: parsedEntry, entries };
  } catch {
    return { ok: false, error: 'NETWORK_ERROR' };
  }
}

export async function logoutPasswordAccount(): Promise<void> {
  setActiveSession(null);
}

export async function syncAuthenticatedPlaytime(
  addSeconds: number,
): Promise<{ entry: LeaderboardEntry; entries: LeaderboardEntry[]; unauthorized?: boolean } | null> {
  const session = activeSession ?? loadPersistedSession();
  if (!session) return null;
  activeSession = session;
  const delta = Math.max(0, Math.min(LEADERBOARD_MAX_SYNC_DELTA_SECONDS, Math.floor(addSeconds)));

  try {
    const snap = await getDoc(doc(db, 'leaderboard', session.accountKey));
    if (!snap.exists()) {
      setActiveSession(null);
      return null;
    }
    const current = parseLeaderboardEntry(snap.data());
    const serverTotal = current?.totalSeconds ?? session.totalSeconds;
    const nextTotal = Math.min(LEADERBOARD_MAX_TOTAL_SECONDS, Math.max(serverTotal, session.totalSeconds) + delta);

    if (delta > 0) {
      const batch = writeBatch(db);
      batch.update(doc(db, 'player_secrets', session.accountKey), {
        verifier: session.verifier,
        markedDeleted: false,
        lastSyncAt: serverTimestamp(),
      });
      batch.update(doc(db, 'leaderboard', session.accountKey), {
        totalSeconds: nextTotal,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
    }

    const updatedSession: ActiveSessionState = {
      ...session,
      totalSeconds: nextTotal,
    };
    setActiveSession(updatedSession);
    const updatedEntry: LeaderboardEntry = {
      playerId: session.playerId,
      nickname: session.nickname,
      totalSeconds: nextTotal,
      updatedAt: Date.now(),
    };
    const cached = loadCachedLeaderboard();
    return {
      entry: updatedEntry,
      entries: upsertLocalLeaderboardEntry(cached, {
        playerId: updatedEntry.playerId,
        nickname: updatedEntry.nickname,
        totalSeconds: updatedEntry.totalSeconds,
      }),
    };
  } catch (error) {
    if (isPermissionDeniedError(error)) {
      setActiveSession(null);
    }
    return null;
  }
}

export async function deleteAuthenticatedAccount(): Promise<{
  ok: boolean;
  entries?: LeaderboardEntry[];
}> {
  const session = activeSession ?? loadPersistedSession();
  if (!session) return { ok: false };
  try {
    await updateDoc(doc(db, 'player_secrets', session.accountKey), {
      verifier: session.verifier,
      markedDeleted: true,
      lastSyncAt: serverTimestamp(),
    });

    const batch = writeBatch(db);
    batch.delete(doc(db, 'leaderboard', session.accountKey));
    batch.delete(doc(db, 'player_secrets', session.accountKey));
    await batch.commit();

    setActiveSession(null);
    const entries = await fetchLeaderboardEntries();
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
