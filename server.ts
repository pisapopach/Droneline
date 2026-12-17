import crypto from 'node:crypto';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';

interface StoredLeaderboardRecord {
  accountKey: string;
  publicId: string;
  nickname: string;
  passwordHash: string;
  totalSeconds: number;
  createdAt: number;
  updatedAt: number;
  lastSyncAt?: number;
}

interface PublicLeaderboardEntry {
  playerId: string;
  nickname: string;
  totalSeconds: number;
  updatedAt: number;
}

interface SessionPayload {
  sub: string;
  pv: string;
  exp: number;
}

interface AuthBody {
  nickname?: unknown;
  password?: unknown;
}

interface SyncBody {
  addSeconds?: unknown;
}

function resolveWritableDataDir(): string {
  const candidates = [
    path.resolve(process.cwd(), '.data'),
    path.join(os.tmpdir(), 'airdef-data'),
  ];
  for (const dir of candidates) {
    try {
      fs.mkdirSync(dir, { recursive: true });
      const probe = path.join(dir, `.write_probe_${process.pid}`);
      fs.writeFileSync(probe, 'ok', 'utf8');
      fs.unlinkSync(probe);
      return dir;
    } catch {
      // Try next candidate
    }
  }
  return candidates[0];
}

const PORT = Number(process.env.PORT) || 3000;
const DATA_DIR = resolveWritableDataDir();
const DATA_FILE = path.join(DATA_DIR, 'leaderboard.json');
const SESSION_SECRET_FILE = path.join(DATA_DIR, '.session_secret');
const MAX_ENTRIES = 500;
const MAX_TOTAL_SECONDS = 315360000;
const MAX_INCREMENT_PER_SYNC = 86400;
const SESSION_COOKIE_NAME = 'airdef_sid';
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
const PASSWORD_MIN_LENGTH = 4;
const PASSWORD_MAX_LENGTH = 64;
const LOGIN_RATE_WINDOW_MS = 60_000;
const LOGIN_MAX_ATTEMPTS = 15;

function loadOrCreateSessionSecret(): string {
  if (process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 16) {
    return process.env.SESSION_SECRET.trim();
  }
  try {
    if (fs.existsSync(SESSION_SECRET_FILE)) {
      const saved = fs.readFileSync(SESSION_SECRET_FILE, 'utf8').trim();
      if (saved.length >= 32) {
        return saved;
      }
    }
  } catch {
    // Fall back to generating a new secret
  }
  const generated = crypto.randomBytes(32).toString('hex');
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(SESSION_SECRET_FILE, generated, { encoding: 'utf8', mode: 0o600 });
  } catch {
    // Non-fatal if disk is read-only
  }
  return generated;
}

const SESSION_SECRET = loadOrCreateSessionSecret();

const playerStore = new Map<string, StoredLeaderboardRecord>();
const loginFailuresByIp = new Map<string, { count: number; resetAt: number }>();
let writePending = false;
let writeInFlight = false;

function sanitizeNickname(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (cleaned.length < 1 || cleaned.length > 24) return null;
  return cleaned;
}

function normalizeNicknameKey(nickname: string): string {
  return nickname.trim().toLocaleLowerCase('ru');
}

function deriveAccountKey(nickname: string): string {
  const norm = normalizeNicknameKey(nickname);
  const digest = crypto.createHash('sha256').update(`airdef_nick_v1:${norm}`).digest('hex').slice(0, 32);
  return `nk_${digest}`;
}

function derivePublicId(accountKey: string): string {
  const digest = crypto.createHash('sha256').update(`airdef_pub:${accountKey}`).digest('hex').slice(0, 16);
  return `u_${digest}`;
}

function validatePassword(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  if (/[\u0000-\u001F\u007F]/.test(raw)) return null;
  if (raw.trim().length === 0) return null;
  if (raw.length < PASSWORD_MIN_LENGTH || raw.length > PASSWORD_MAX_LENGTH) return null;
  return raw;
}

function isValidStoredPasswordHash(raw: unknown): raw is string {
  return typeof raw === 'string' && /^[0-9a-f]{32}:[0-9a-f]{128}$/i.test(raw);
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  if (!isValidStoredPasswordHash(storedHash)) return false;
  const [salt, expectedHex] = storedHash.split(':');
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  const actualBuf = crypto.scryptSync(password, salt, expectedBuf.length);
  if (actualBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

function computeSessionVersion(passwordHash: string): string {
  return crypto.createHash('sha256').update(`pv:${passwordHash}`).digest('hex').slice(0, 16);
}

function signSessionToken(record: StoredLeaderboardRecord): string {
  const payload: SessionPayload = {
    sub: record.accountKey,
    pv: computeSessionVersion(record.passwordHash),
    exp: Date.now() + SESSION_TTL_MS,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encodedPayload)
    .digest('base64url');
  return `${encodedPayload}.${sig}`;
}

function verifySessionToken(token: string): StoredLeaderboardRecord | null {
  if (typeof token !== 'string' || token.length < 16 || token.length > 512) return null;
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0 || dotIdx === token.length - 1) return null;
  const encodedPayload = token.slice(0, dotIdx);
  const providedSig = token.slice(dotIdx + 1);
  if (!/^[A-Za-z0-9_-]+$/.test(encodedPayload) || !/^[A-Za-z0-9_-]+$/.test(providedSig)) {
    return null;
  }

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encodedPayload)
    .digest('base64url');
  const providedBuf = Buffer.from(providedSig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (providedBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(providedBuf, expectedBuf)) return null;

  try {
    const decoded = JSON.parse(
      Buffer.from(encodedPayload, 'base64url').toString('utf8'),
    ) as Partial<SessionPayload>;
    if (
      typeof decoded.sub !== 'string' ||
      typeof decoded.pv !== 'string' ||
      typeof decoded.exp !== 'number' ||
      !Number.isFinite(decoded.exp)
    ) {
      return null;
    }
    if (Date.now() >= decoded.exp) return null;
    const record = playerStore.get(decoded.sub);
    if (!record) return null;
    if (computeSessionVersion(record.passwordHash) !== decoded.pv) return null;
    return record;
  } catch {
    return null;
  }
}

function readCookieValue(req: Request, name: string): string | null {
  const cookieHeader = req.headers.cookie;
  if (!cookieHeader || typeof cookieHeader !== 'string') return null;
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const eqIdx = part.indexOf('=');
    if (eqIdx < 0) continue;
    const key = part.slice(0, eqIdx).trim();
    if (key === name) {
      try {
        return decodeURIComponent(part.slice(eqIdx + 1).trim());
      } catch {
        return null;
      }
    }
  }
  return null;
}

function isTrustedMutatingOrigin(req: Request): boolean {
  const xRequestedWith = req.get('x-requested-with');
  if (xRequestedWith !== 'airdef-client') {
    return false;
  }

  const secFetchSite = (req.get('sec-fetch-site') || '').trim().toLowerCase();
  if (secFetchSite === 'cross-site') {
    return false;
  }

  const originHeader = req.get('origin');
  if (!originHeader) {
    return true;
  }

  try {
    const originUrl = new URL(originHeader);
    const originHost = originUrl.host.toLowerCase();
    const originHostname = originUrl.hostname.toLowerCase();

    const hostCandidates = [
      req.get('x-forwarded-host'),
      req.get('x-original-host'),
      req.get('host'),
    ]
      .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
      .flatMap((v) => v.split(','))
      .map((v) => v.trim().toLowerCase())
      .filter(Boolean);

    const refererHeader = req.get('referer');
    if (refererHeader) {
      try {
        hostCandidates.push(new URL(refererHeader).host.toLowerCase());
      } catch {
        // Ignore malformed referer header
      }
    }

    if (hostCandidates.includes(originHost)) {
      return true;
    }

    // Reverse proxies (e.g. Cloud Run / AI Studio) often rewrite Host to localhost:3000 or an
    // internal service host while browser Origin stays the public HTTPS app host.
    // Same-origin fetches have Sec-Fetch-Site: same-origin, and cross-site XHR with custom
    // X-Requested-With headers are already blocked by CORS (no Access-Control-Allow-Origin).
    if (secFetchSite === 'same-origin' || secFetchSite === 'same-site') {
      return true;
    }

    const isProxiedInternalHost = hostCandidates.some(
      (h) =>
        /^(localhost|127\.0\.0\.1|0\.0\.0\.0)(:\d+)?$/.test(h) ||
        h.endsWith('.internal') ||
        h.endsWith('.a.run.app') ||
        h.endsWith('.run.app'),
    );
    if (
      isProxiedInternalHost &&
      (originUrl.protocol === 'https:' || originHostname === 'localhost' || originHostname === '127.0.0.1')
    ) {
      return true;
    }

    return false;
  } catch {
    return false;
  }
}

function isHttpsRequest(req: Request): boolean {
  if (req.secure) return true;
  const proto = req.get('x-forwarded-proto');
  if (proto && proto.split(',')[0].trim().toLowerCase() === 'https') return true;
  const origin = req.get('origin');
  return typeof origin === 'string' && origin.startsWith('https://');
}

function setSessionCookie(req: Request, res: Response, token: string): void {
  const maxAgeSec = Math.floor(SESSION_TTL_MS / 1000);
  const cookieAttrs = isHttpsRequest(req)
    ? 'HttpOnly; Secure; SameSite=None; Partitioned'
    : 'HttpOnly; SameSite=Lax';
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; Max-Age=${maxAgeSec}; ${cookieAttrs}`,
  );
}

function clearSessionCookie(req: Request, res: Response): void {
  const cookieAttrs = isHttpsRequest(req)
    ? 'HttpOnly; Secure; SameSite=None; Partitioned'
    : 'HttpOnly; SameSite=Lax';
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=; Path=/; Max-Age=0; ${cookieAttrs}`,
  );
}

function extractAuthenticatedRecord(
  req: Request,
  requireCsrfHeaderForCookie: boolean,
): { record: StoredLeaderboardRecord; token: string } | null {
  const authHeader = req.get('authorization');
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const bearerToken = authHeader.slice('Bearer '.length).trim();
    const record = verifySessionToken(bearerToken);
    if (record) return { record, token: bearerToken };
  }

  const cookieToken = readCookieValue(req, SESSION_COOKIE_NAME);
  if (cookieToken) {
    if (requireCsrfHeaderForCookie && !isTrustedMutatingOrigin(req)) {
      return null;
    }
    const record = verifySessionToken(cookieToken);
    if (record) return { record, token: cookieToken };
  }

  return null;
}

function getClientRateKey(req: Request): string {
  const forwarded = req.get('x-forwarded-for');
  if (forwarded) {
    return forwarded.split(',')[0].trim() || 'unknown';
  }
  return req.ip || 'unknown';
}

function isLoginRateLimited(req: Request): boolean {
  const key = getClientRateKey(req);
  const now = Date.now();
  const entry = loginFailuresByIp.get(key);
  if (!entry) return false;
  if (now >= entry.resetAt) {
    loginFailuresByIp.delete(key);
    return false;
  }
  return entry.count >= LOGIN_MAX_ATTEMPTS;
}

function recordLoginFailure(req: Request): void {
  const key = getClientRateKey(req);
  const now = Date.now();
  const entry = loginFailuresByIp.get(key);
  if (!entry || now >= entry.resetAt) {
    loginFailuresByIp.set(key, { count: 1, resetAt: now + LOGIN_RATE_WINDOW_MS });
  } else {
    entry.count += 1;
  }
}

function clearLoginFailures(req: Request): void {
  loginFailuresByIp.delete(getClientRateKey(req));
}

function toPublicEntry(record: StoredLeaderboardRecord): PublicLeaderboardEntry {
  return {
    playerId: record.publicId,
    nickname: record.nickname,
    totalSeconds: record.totalSeconds,
    updatedAt: record.updatedAt,
  };
}

function loadLeaderboardFromDisk(): void {
  try {
    if (!fs.existsSync(DATA_FILE)) return;
    const raw = fs.readFileSync(DATA_FILE, 'utf8');
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return;
    for (const item of parsed) {
      if (!item || typeof item !== 'object') continue;
      const rec = item as Partial<StoredLeaderboardRecord>;
      const nickname = sanitizeNickname(rec.nickname);
      if (!nickname || !isValidStoredPasswordHash(rec.passwordHash)) continue;
      const accountKey = deriveAccountKey(nickname);
      const totalSeconds =
        typeof rec.totalSeconds === 'number' && Number.isFinite(rec.totalSeconds) && rec.totalSeconds >= 0
          ? Math.min(MAX_TOTAL_SECONDS, Math.floor(rec.totalSeconds))
          : 0;
      const updatedAt =
        typeof rec.updatedAt === 'number' && Number.isFinite(rec.updatedAt) && rec.updatedAt > 0
          ? Math.floor(rec.updatedAt)
          : Date.now();
      const createdAt =
        typeof rec.createdAt === 'number' && Number.isFinite(rec.createdAt) && rec.createdAt > 0
          ? Math.floor(rec.createdAt)
          : updatedAt;
      playerStore.set(accountKey, {
        accountKey,
        publicId: derivePublicId(accountKey),
        nickname,
        passwordHash: rec.passwordHash,
        totalSeconds,
        createdAt,
        updatedAt,
      });
    }
  } catch {
    // Ignore unreadable persisted file on startup
  }
}

function getSortedStoredRecords(limitCount = 100): StoredLeaderboardRecord[] {
  return Array.from(playerStore.values())
    .sort((a, b) => {
      if (b.totalSeconds !== a.totalSeconds) return b.totalSeconds - a.totalSeconds;
      return b.updatedAt - a.updatedAt;
    })
    .slice(0, limitCount);
}

function getSortedPublicEntries(limitCount = 100): PublicLeaderboardEntry[] {
  return getSortedStoredRecords(limitCount).map(toPublicEntry);
}

function schedulePersistLeaderboard(): void {
  writePending = true;
  if (writeInFlight) return;
  writeInFlight = true;

  const flush = () => {
    if (!writePending) {
      writeInFlight = false;
      return;
    }
    writePending = false;
    try {
      fs.mkdirSync(DATA_DIR, { recursive: true });
      const snapshot = getSortedStoredRecords(MAX_ENTRIES).map((rec) => ({
        accountKey: rec.accountKey,
        publicId: rec.publicId,
        nickname: rec.nickname,
        passwordHash: rec.passwordHash,
        totalSeconds: rec.totalSeconds,
        createdAt: rec.createdAt,
        updatedAt: rec.updatedAt,
      }));
      const tmpFile = `${DATA_FILE}.tmp`;
      fs.writeFileSync(tmpFile, JSON.stringify(snapshot, null, 2), 'utf8');
      fs.renameSync(tmpFile, DATA_FILE);
    } catch {
      // Best-effort persistence
    }
    if (writePending) {
      setImmediate(flush);
    } else {
      writeInFlight = false;
    }
  };

  setImmediate(flush);
}

interface GeocodeSettlementHit {
  id: string;
  name: string;
  kind: string;
  oblast: string;
  raion?: string;
  country: 'UA' | 'RU';
  lat: number;
  lng: number;
  zoom: number;
  importance: number;
}

interface NominatimAddress {
  city?: string;
  town?: string;
  village?: string;
  hamlet?: string;
  suburb?: string;
  municipality?: string;
  county?: string;
  district?: string;
  state?: string;
  country_code?: string;
}

interface NominatimResult {
  place_id?: number;
  osm_id?: number;
  name?: string;
  category?: string;
  type?: string;
  addresstype?: string;
  lat?: string;
  lon?: string;
  importance?: number;
  address?: NominatimAddress;
}

interface PhotonFeature {
  properties?: {
    osm_id?: number;
    osm_key?: string;
    osm_value?: string;
    name?: string;
    county?: string;
    district?: string;
    state?: string;
    countrycode?: string;
  };
  geometry?: {
    coordinates?: [number, number];
  };
}

const GEOCODE_CACHE_TTL_MS = 30 * 60 * 1000;
const GEOCODE_CACHE_MAX = 500;
const geocodeCache = new Map<string, { expiresAt: number; results: GeocodeSettlementHit[] }>();
let nominatimCooldownUntil = 0;

function stripSettlementPrefix(raw: string): string {
  return raw
    .replace(/^\s*(г\.|гор\.|город|с\.|село|пгт\.?|п\.г\.т\.?|пос\.|посёлок|поселок|д\.|деревня|х\.|хутор|ст-ца|станица|м\.|смт\.?)\s+/i, '')
    .trim();
}

function cleanSettlementAdminName(raw: string): string {
  return raw
    .replace(/^(городское поселение|сельское поселение|муниципальное образование|городской округ|муниципальный округ)\s+/i, '')
    .trim();
}

function normalizeOblastDisplayName(rawState: string | undefined, rawCity?: string, country?: 'UA' | 'RU'): string {
  const s = (rawState || '').trim();
  if (!s) {
    if (rawCity === 'Киев' || rawCity === 'Київ') return 'г. Киев';
    if (rawCity === 'Москва') return 'г. Москва';
    if (rawCity === 'Санкт-Петербург') return 'г. Санкт-Петербург';
    if (rawCity === 'Севастополь') return 'г. Севастополь';
    return country === 'UA' ? 'Украина' : 'Россия';
  }
  const lower = s.toLowerCase();
  if (lower.includes('автономная республика крым') || lower === 'республика крым' || lower === 'крым') {
    return 'Крым';
  }
  if (lower === 'киев' || lower === 'київ' || lower === 'м. київ') return 'г. Киев';
  if (lower === 'москва' || lower === 'г. москва') return 'г. Москва';
  if (lower === 'санкт-петербург' || lower === 'г. санкт-петербург') return 'г. Санкт-Петербург';
  if (lower === 'севастополь' || lower === 'м. севастополь' || lower === 'г. севастополь') return 'г. Севастополь';
  return s;
}

function mapOsmPlaceKindAndZoom(osmType: string, importance: number): { kind: string; zoom: number } {
  switch (osmType) {
    case 'city':
      return { kind: 'г.', zoom: importance >= 0.72 ? 10 : 11 };
    case 'town':
      return { kind: 'г.', zoom: 12 };
    case 'village':
      return { kind: 'с.', zoom: 13 };
    case 'hamlet':
    case 'isolated_dwelling':
      return { kind: 'с.', zoom: 13.5 };
    case 'suburb':
    case 'quarter':
    case 'neighbourhood':
      return { kind: 'р-н', zoom: 13 };
    case 'locality':
      return { kind: 'пос.', zoom: 13 };
    default:
      return { kind: 'н.п.', zoom: 12.5 };
  }
}

const VALID_PLACE_KINDS = new Set([
  'city',
  'town',
  'village',
  'hamlet',
  'isolated_dwelling',
  'suburb',
  'quarter',
  'neighbourhood',
  'locality',
]);

function approxDistKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const dLat = (lat2 - lat1) * 111.32;
  const dLng = (lng2 - lng1) * 111.32 * Math.cos(((lat1 + lat2) * 0.5 * Math.PI) / 180);
  return Math.hypot(dLat, dLng);
}

function dedupeGeocodeHits(items: GeocodeSettlementHit[]): GeocodeSettlementHit[] {
  const out: GeocodeSettlementHit[] = [];
  for (const item of items) {
    const normName = item.name.toLowerCase().replace(/ё/g, 'е');
    const dupIdx = out.findIndex(
      (existing) =>
        existing.name.toLowerCase().replace(/ё/g, 'е') === normName &&
        approxDistKm(existing.lat, existing.lng, item.lat, item.lng) < 4,
    );
    if (dupIdx === -1) {
      out.push(item);
    } else if (item.importance > out[dupIdx].importance) {
      out[dupIdx] = item;
    }
  }
  return out;
}

async function queryNominatimSettlements(
  query: string,
  countryFilter: 'all' | 'ua' | 'ru',
): Promise<GeocodeSettlementHit[]> {
  if (Date.now() < nominatimCooldownUntil) {
    return [];
  }
  const codes = countryFilter === 'ua' ? 'ua' : countryFilter === 'ru' ? 'ru' : 'ua,ru';
  const url =
    `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(query)}` +
    `&format=jsonv2&addressdetails=1&countrycodes=${codes}&accept-language=ru&limit=24&dedupe=1`;
  const resp = await fetch(url, {
    headers: {
      'User-Agent': 'AirDefenseTacticalMap/1.0',
      Accept: 'application/json',
    },
    signal: AbortSignal.timeout(4000),
  });
  if (resp.status === 429) {
    nominatimCooldownUntil = Date.now() + 30_000;
    return [];
  }
  if (!resp.ok) return [];
  const raw = (await resp.json()) as NominatimResult[];
  if (!Array.isArray(raw)) return [];

  const hits: GeocodeSettlementHit[] = [];
  for (const row of raw) {
    const addr = row.address ?? {};
    const cc = (addr.country_code || '').toLowerCase();
    if (cc !== 'ua' && cc !== 'ru') continue;
    const country: 'UA' | 'RU' = cc === 'ua' ? 'UA' : 'RU';
    if (countryFilter === 'ua' && country !== 'UA') continue;
    if (countryFilter === 'ru' && country !== 'RU') continue;

    const placeType = row.addresstype || row.type || '';
    const isPlaceCat = !row.category || row.category === 'place' || row.category === 'boundary';
    if (!isPlaceCat || !VALID_PLACE_KINDS.has(placeType)) continue;
    // Skip non-specific administrative bounds that duplicate the core place node unless it's city/town/village
    const lat = Number(row.lat);
    const lng = Number(row.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;

    const rawName = cleanSettlementAdminName(
      row.name || addr.city || addr.town || addr.village || addr.hamlet || addr.suburb || '',
    );
    if (!rawName) continue;

    const importance = typeof row.importance === 'number' && Number.isFinite(row.importance) ? row.importance : 0.2;
    const { kind, zoom } = mapOsmPlaceKindAndZoom(placeType, importance);
    const oblast = normalizeOblastDisplayName(addr.state, rawName, country);
    const raionRaw = (addr.district || addr.county || '').trim();
    const raion =
      raionRaw && raionRaw.toLowerCase() !== rawName.toLowerCase() && raionRaw.toLowerCase() !== oblast.toLowerCase()
        ? raionRaw
        : undefined;

    hits.push({
      id: `nom_${row.osm_id ?? row.place_id ?? `${lat.toFixed(4)}_${lng.toFixed(4)}`}`,
      name: rawName,
      kind,
      oblast,
      raion,
      country,
      lat,
      lng,
      zoom,
      importance: row.type === 'administrative' ? importance - 0.05 : importance,
    });
  }
  return dedupeGeocodeHits(hits);
}

async function queryPhotonSettlements(
  query: string,
  countryFilter: 'all' | 'ua' | 'ru',
): Promise<GeocodeSettlementHit[]> {
  const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(query)}&limit=28`;
  const resp = await fetch(url, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(4000),
  });
  if (!resp.ok) return [];
  const data = (await resp.json()) as { features?: PhotonFeature[] };
  if (!Array.isArray(data?.features)) return [];

  const hits: GeocodeSettlementHit[] = [];
  for (const feat of data.features) {
    const props = feat.properties ?? {};
    const cc = (props.countrycode || '').toUpperCase();
    if (cc !== 'UA' && cc !== 'RU') continue;
    const country: 'UA' | 'RU' = cc === 'UA' ? 'UA' : 'RU';
    if (countryFilter === 'ua' && country !== 'UA') continue;
    if (countryFilter === 'ru' && country !== 'RU') continue;

    const placeValue = props.osm_value || '';
    if (props.osm_key !== 'place' || !VALID_PLACE_KINDS.has(placeValue)) continue;
    const coords = feat.geometry?.coordinates;
    if (!coords || coords.length < 2) continue;
    const lng = Number(coords[0]);
    const lat = Number(coords[1]);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;

    const rawName = cleanSettlementAdminName(props.name || '');
    if (!rawName) continue;
    const { kind, zoom } = mapOsmPlaceKindAndZoom(placeValue, 0.35);
    const oblast = normalizeOblastDisplayName(props.state, rawName, country);
    const raionRaw = (props.district || props.county || '').trim();
    const raion =
      raionRaw && raionRaw.toLowerCase() !== rawName.toLowerCase() && raionRaw.toLowerCase() !== oblast.toLowerCase()
        ? raionRaw
        : undefined;

    hits.push({
      id: `ph_${props.osm_id ?? `${lat.toFixed(4)}_${lng.toFixed(4)}`}`,
      name: rawName,
      kind,
      oblast,
      raion,
      country,
      lat,
      lng,
      zoom,
      importance: placeValue === 'city' ? 0.7 : placeValue === 'town' ? 0.5 : 0.3,
    });
  }
  return dedupeGeocodeHits(hits);
}

async function startServer(): Promise<void> {
  loadLeaderboardFromDisk();

  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '16kb' }));

  app.get('/api/geocode', async (req, res) => {
    const rawQ = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const cleanedQ = stripSettlementPrefix(rawQ);
    if (cleanedQ.length < 2 || cleanedQ.length > 80) {
      res.json({ results: [] });
      return;
    }
    const rawCountry = typeof req.query.country === 'string' ? req.query.country.toLowerCase() : 'all';
    const countryFilter: 'all' | 'ua' | 'ru' =
      rawCountry === 'ua' ? 'ua' : rawCountry === 'ru' ? 'ru' : 'all';

    const cacheKey = `${countryFilter}:${cleanedQ.toLowerCase().replace(/ё/g, 'е')}`;
    const now = Date.now();
    const cached = geocodeCache.get(cacheKey);
    if (cached && cached.expiresAt > now) {
      res.json({ results: cached.results });
      return;
    }

    let results: GeocodeSettlementHit[] = [];
    try {
      results = await queryNominatimSettlements(cleanedQ, countryFilter);
    } catch {
      results = [];
    }

    if (results.length === 0) {
      try {
        results = await queryPhotonSettlements(cleanedQ, countryFilter);
      } catch {
        results = [];
      }
    }

    if (geocodeCache.size >= GEOCODE_CACHE_MAX) {
      const oldestKey = geocodeCache.keys().next().value;
      if (oldestKey) geocodeCache.delete(oldestKey);
    }
    geocodeCache.set(cacheKey, {
      expiresAt: now + GEOCODE_CACHE_TTL_MS,
      results: results.slice(0, 18),
    });

    res.json({ results: results.slice(0, 18) });
  });

  app.get('/api/leaderboard', (_req, res) => {
    res.json({ entries: getSortedPublicEntries(100) });
  });

  app.get('/api/leaderboard/session', (req, res) => {
    const authCtx = extractAuthenticatedRecord(req, false);
    if (!authCtx) {
      res.json({ authenticated: false, entry: null });
      return;
    }
    res.json({
      authenticated: true,
      entry: toPublicEntry(authCtx.record),
      sessionToken: authCtx.token,
    });
  });

  app.post('/api/leaderboard/register', (req, res) => {
    if (!isTrustedMutatingOrigin(req)) {
      res.status(403).json({ error: 'FORBIDDEN_ORIGIN' });
      return;
    }
    const body = (req.body ?? {}) as AuthBody;
    const nickname = sanitizeNickname(body.nickname);
    if (!nickname) {
      res.status(400).json({ error: 'INVALID_NICKNAME' });
      return;
    }
    const password = validatePassword(body.password);
    if (!password) {
      res.status(400).json({ error: 'INVALID_PASSWORD' });
      return;
    }

    const accountKey = deriveAccountKey(nickname);
    if (playerStore.has(accountKey)) {
      res.status(409).json({ error: 'NICKNAME_TAKEN' });
      return;
    }

    const now = Date.now();
    const record: StoredLeaderboardRecord = {
      accountKey,
      publicId: derivePublicId(accountKey),
      nickname,
      passwordHash: hashPassword(password),
      totalSeconds: 0,
      createdAt: now,
      updatedAt: now,
      lastSyncAt: now,
    };

    playerStore.set(accountKey, record);
    if (playerStore.size > MAX_ENTRIES) {
      const sorted = getSortedStoredRecords(MAX_ENTRIES);
      playerStore.clear();
      for (const item of sorted) {
        playerStore.set(item.accountKey, item);
      }
      if (!playerStore.has(accountKey)) {
        playerStore.set(accountKey, record);
      }
    }

    schedulePersistLeaderboard();
    const sessionToken = signSessionToken(record);
    setSessionCookie(req, res, sessionToken);
    res.status(201).json({
      entry: toPublicEntry(record),
      entries: getSortedPublicEntries(100),
      sessionToken,
    });
  });

  app.post('/api/leaderboard/login', (req, res) => {
    if (!isTrustedMutatingOrigin(req)) {
      res.status(403).json({ error: 'FORBIDDEN_ORIGIN' });
      return;
    }
    if (isLoginRateLimited(req)) {
      res.status(429).json({ error: 'TOO_MANY_ATTEMPTS' });
      return;
    }

    const body = (req.body ?? {}) as AuthBody;
    const nickname = sanitizeNickname(body.nickname);
    if (!nickname) {
      res.status(400).json({ error: 'INVALID_NICKNAME' });
      return;
    }
    const rawPassword = typeof body.password === 'string' ? body.password : '';
    if (!rawPassword || rawPassword.length > PASSWORD_MAX_LENGTH || /[\u0000-\u001F\u007F]/.test(rawPassword)) {
      res.status(400).json({ error: 'INVALID_PASSWORD' });
      return;
    }

    const accountKey = deriveAccountKey(nickname);
    const existing = playerStore.get(accountKey);
    if (!existing) {
      recordLoginFailure(req);
      res.status(404).json({ error: 'ACCOUNT_NOT_FOUND' });
      return;
    }

    if (!verifyPassword(rawPassword, existing.passwordHash)) {
      recordLoginFailure(req);
      res.status(401).json({ error: 'WRONG_PASSWORD' });
      return;
    }

    clearLoginFailures(req);
    existing.lastSyncAt = Date.now();
    const sessionToken = signSessionToken(existing);
    setSessionCookie(req, res, sessionToken);
    res.json({
      entry: toPublicEntry(existing),
      entries: getSortedPublicEntries(100),
      sessionToken,
    });
  });

  app.post('/api/leaderboard/logout', (req, res) => {
    if (!isTrustedMutatingOrigin(req)) {
      res.status(403).json({ error: 'FORBIDDEN_ORIGIN' });
      return;
    }
    clearSessionCookie(req, res);
    res.json({ ok: true });
  });

  app.post('/api/leaderboard/sync', (req, res) => {
    const authCtx = extractAuthenticatedRecord(req, true);
    if (!authCtx) {
      res.status(401).json({ error: 'UNAUTHORIZED' });
      return;
    }

    const body = (req.body ?? {}) as SyncBody;
    const rawAdd =
      typeof body.addSeconds === 'number' && Number.isFinite(body.addSeconds)
        ? Math.floor(body.addSeconds)
        : 0;
    const requestedAdd = Math.max(0, Math.min(MAX_INCREMENT_PER_SYNC, rawAdd));

    const now = Date.now();
    const record = authCtx.record;
    const lastSyncMs = record.lastSyncAt ?? record.updatedAt ?? record.createdAt;
    const elapsedSec = Math.max(0, Math.ceil((now - lastSyncMs) / 1000));
    const boundedAdd = Math.min(requestedAdd, Math.max(20, elapsedSec + 15));

    record.totalSeconds = Math.min(MAX_TOTAL_SECONDS, record.totalSeconds + boundedAdd);
    record.updatedAt = now;
    record.lastSyncAt = now;

    if (boundedAdd > 0) {
      schedulePersistLeaderboard();
    }

    res.json({
      entry: toPublicEntry(record),
      entries: getSortedPublicEntries(100),
    });
  });

  app.delete('/api/leaderboard/account', (req, res) => {
    const authCtx = extractAuthenticatedRecord(req, true);
    if (!authCtx) {
      res.status(401).json({ error: 'UNAUTHORIZED' });
      return;
    }
    const deleted = playerStore.delete(authCtx.record.accountKey);
    if (deleted) {
      schedulePersistLeaderboard();
    }
    clearSessionCookie(req, res);
    res.json({
      deleted,
      entries: getSortedPublicEntries(100),
    });
  });

  app.use('/api', (err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err && typeof err === 'object' && 'type' in err && (err as { type?: string }).type === 'entity.parse.failed') {
      res.status(400).json({ error: 'INVALID_REQUEST' });
      return;
    }
    res.status(500).json({ error: 'SERVER_ERROR' });
  });

  const isProd =
    process.env.NODE_ENV === 'production' ||
    process.env.npm_lifecycle_event === 'start';

  const distDir = path.resolve(process.cwd(), 'dist');
  const distIndexPath = path.join(distDir, 'index.html');
  const serveProdStatic = () => {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(distIndexPath);
    });
  };

  if (isProd && fs.existsSync(distIndexPath)) {
    serveProdStatic();
  } else {
    try {
      const vite = await createViteServer({
        server: { middlewareMode: true },
        appType: 'spa',
      });
      app.use(vite.middlewares);
    } catch (viteErr) {
      if (fs.existsSync(distIndexPath)) {
        serveProdStatic();
      } else {
        throw viteErr;
      }
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
