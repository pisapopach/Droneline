import crypto from 'node:crypto';
import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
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

const PORT = Number(process.env.PORT) || 3000;
const DATA_DIR = path.resolve(process.cwd(), '.data');
const DATA_FILE = path.join(DATA_DIR, 'leaderboard.json');
const MAX_ENTRIES = 500;
const MAX_TOTAL_SECONDS = 315360000;
const MAX_INCREMENT_PER_SYNC = 86400;
const SESSION_COOKIE_NAME = 'airdef_sid';
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
const PASSWORD_MIN_LENGTH = 4;
const PASSWORD_MAX_LENGTH = 64;
const LOGIN_RATE_WINDOW_MS = 60_000;
const LOGIN_MAX_ATTEMPTS = 15;

const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 16
    ? process.env.SESSION_SECRET.trim()
    : crypto.randomBytes(32).toString('hex');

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
  const originHeader = req.get('origin');
  if (!originHeader) {
    return true;
  }
  try {
    const originHost = new URL(originHeader).host.toLowerCase();
    const forwardedHostRaw = req.get('x-forwarded-host') || req.get('host') || '';
    const expectedHost = forwardedHostRaw.split(',')[0].trim().toLowerCase();
    if (!expectedHost) return false;
    return originHost === expectedHost;
  } catch {
    return false;
  }
}

function setSessionCookie(res: Response, token: string): void {
  const maxAgeSec = Math.floor(SESSION_TTL_MS / 1000);
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; Max-Age=${maxAgeSec}; HttpOnly; Secure; SameSite=None; Partitioned`,
  );
}

function clearSessionCookie(res: Response): void {
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=None; Partitioned`,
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

async function startServer(): Promise<void> {
  loadLeaderboardFromDisk();

  const app = express();
  app.use(express.json({ limit: '16kb' }));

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
    setSessionCookie(res, sessionToken);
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
    setSessionCookie(res, sessionToken);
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
    clearSessionCookie(res);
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
    clearSessionCookie(res);
    res.json({
      deleted,
      entries: getSortedPublicEntries(100),
    });
  });

  const isProd =
    process.env.NODE_ENV === 'production' ||
    process.env.npm_lifecycle_event === 'start';

  if (isProd) {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
