import crypto from 'node:crypto';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';

interface StoredLeaderboardRecord {
  accountKey: string;
  publicId: string;
  nickname: string;
  totalSeconds: number;
  updatedAt: number;
}

interface PublicLeaderboardEntry {
  playerId: string;
  nickname: string;
  totalSeconds: number;
  updatedAt: number;
}

interface LeaderboardSyncBody {
  playerId?: unknown;
  nickname?: unknown;
  addSeconds?: unknown;
  initialSeconds?: unknown;
}

const PORT = Number(process.env.PORT) || 3000;
const DATA_DIR = path.resolve(process.cwd(), '.data');
const DATA_FILE = path.join(DATA_DIR, 'leaderboard.json');
const MAX_ENTRIES = 250;
const MAX_TOTAL_SECONDS = 315360000;
const MAX_INCREMENT_PER_SYNC = 86400;

const playerStore = new Map<string, StoredLeaderboardRecord>();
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

function sanitizeAccountKey(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!/^[a-zA-Z0-9_-]{4,64}$/.test(trimmed)) return null;
  return trimmed;
}

function derivePublicId(accountKey: string): string {
  const digest = crypto.createHash('sha256').update(`airdef_pub:${accountKey}`).digest('hex').slice(0, 16);
  return `u_${digest}`;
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
      const rec = item as Partial<StoredLeaderboardRecord & { playerId?: unknown }>;
      const accountKey = sanitizeAccountKey(rec.accountKey ?? rec.playerId);
      const nickname = sanitizeNickname(rec.nickname);
      const totalSeconds =
        typeof rec.totalSeconds === 'number' && Number.isFinite(rec.totalSeconds) && rec.totalSeconds >= 0
          ? Math.min(MAX_TOTAL_SECONDS, Math.floor(rec.totalSeconds))
          : 0;
      const updatedAt =
        typeof rec.updatedAt === 'number' && Number.isFinite(rec.updatedAt) && rec.updatedAt > 0
          ? Math.floor(rec.updatedAt)
          : Date.now();
      if (accountKey && nickname) {
        const publicId = sanitizeAccountKey(rec.publicId) ?? derivePublicId(accountKey);
        playerStore.set(accountKey, {
          accountKey,
          publicId,
          nickname,
          totalSeconds,
          updatedAt,
        });
      }
    }
  } catch {
    // Ignore unreadable persisted file on startup
  }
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
      const snapshot = getSortedStoredRecords(MAX_ENTRIES);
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

async function startServer(): Promise<void> {
  loadLeaderboardFromDisk();

  const app = express();
  app.use(express.json({ limit: '16kb' }));

  app.get('/api/leaderboard', (_req, res) => {
    res.json({ entries: getSortedPublicEntries(100) });
  });

  app.get('/api/leaderboard/profile/:accountKey', (req, res) => {
    const accountKey = sanitizeAccountKey(req.params.accountKey);
    if (!accountKey) {
      res.status(400).json({ error: 'Invalid player key' });
      return;
    }
    const existing = playerStore.get(accountKey);
    if (!existing) {
      res.json({ found: false, entry: null });
      return;
    }
    res.json({ found: true, entry: toPublicEntry(existing) });
  });

  app.post('/api/leaderboard/sync', (req, res) => {
    const body = (req.body ?? {}) as LeaderboardSyncBody;
    const accountKey = sanitizeAccountKey(body.playerId);
    const nickname = sanitizeNickname(body.nickname);
    if (!accountKey || !nickname) {
      res.status(400).json({ error: 'Invalid playerId or nickname' });
      return;
    }

    const rawAdd =
      typeof body.addSeconds === 'number' && Number.isFinite(body.addSeconds)
        ? Math.floor(body.addSeconds)
        : 0;
    const clampedAdd = Math.max(0, Math.min(MAX_INCREMENT_PER_SYNC, rawAdd));

    const rawInitial =
      typeof body.initialSeconds === 'number' && Number.isFinite(body.initialSeconds)
        ? Math.floor(body.initialSeconds)
        : 0;
    const clampedInitial = Math.max(0, Math.min(MAX_INCREMENT_PER_SYNC, rawInitial));

    const existing = playerStore.get(accountKey);
    const now = Date.now();
    const baseSeconds = existing ? existing.totalSeconds : clampedInitial;
    const nextTotal = Math.min(MAX_TOTAL_SECONDS, baseSeconds + clampedAdd);

    const nextRecord: StoredLeaderboardRecord = {
      accountKey,
      publicId: existing?.publicId ?? derivePublicId(accountKey),
      nickname,
      totalSeconds: nextTotal,
      updatedAt: now,
    };

    playerStore.set(accountKey, nextRecord);

    if (playerStore.size > MAX_ENTRIES) {
      const sorted = getSortedStoredRecords(MAX_ENTRIES);
      playerStore.clear();
      for (const item of sorted) {
        playerStore.set(item.accountKey, item);
      }
    }

    schedulePersistLeaderboard();
    res.json({
      entry: toPublicEntry(nextRecord),
      entries: getSortedPublicEntries(100),
    });
  });

  app.delete('/api/leaderboard/profile/:accountKey', (req, res) => {
    const accountKey = sanitizeAccountKey(req.params.accountKey);
    if (!accountKey) {
      res.status(400).json({ error: 'Invalid player key' });
      return;
    }
    const deleted = playerStore.delete(accountKey);
    if (deleted) {
      schedulePersistLeaderboard();
    }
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
