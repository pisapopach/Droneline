import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';

interface LeaderboardRecord {
  playerId: string;
  nickname: string;
  totalSeconds: number;
  updatedAt: number;
}

interface LeaderboardSyncBody {
  playerId?: unknown;
  nickname?: unknown;
  addSeconds?: unknown;
}

const PORT = Number(process.env.PORT) || 3000;
const DATA_DIR = path.resolve(process.cwd(), '.data');
const DATA_FILE = path.join(DATA_DIR, 'leaderboard.json');
const MAX_ENTRIES = 200;
const MAX_INCREMENT_PER_SYNC = 120;

const playerStore = new Map<string, LeaderboardRecord>();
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

function sanitizePlayerId(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!/^[a-zA-Z0-9_-]{4,64}$/.test(trimmed)) return null;
  return trimmed;
}

function loadLeaderboardFromDisk(): void {
  try {
    if (!fs.existsSync(DATA_FILE)) return;
    const raw = fs.readFileSync(DATA_FILE, 'utf8');
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return;
    for (const item of parsed) {
      if (!item || typeof item !== 'object') continue;
      const rec = item as Partial<LeaderboardRecord>;
      const playerId = sanitizePlayerId(rec.playerId);
      const nickname = sanitizeNickname(rec.nickname);
      const totalSeconds =
        typeof rec.totalSeconds === 'number' && Number.isFinite(rec.totalSeconds) && rec.totalSeconds >= 0
          ? Math.floor(rec.totalSeconds)
          : 0;
      const updatedAt =
        typeof rec.updatedAt === 'number' && Number.isFinite(rec.updatedAt) && rec.updatedAt > 0
          ? Math.floor(rec.updatedAt)
          : Date.now();
      if (playerId && nickname) {
        playerStore.set(playerId, { playerId, nickname, totalSeconds, updatedAt });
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
      const snapshot = getSortedEntries(MAX_ENTRIES);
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

function getSortedEntries(limit = 100): LeaderboardRecord[] {
  return Array.from(playerStore.values())
    .sort((a, b) => {
      if (b.totalSeconds !== a.totalSeconds) return b.totalSeconds - a.totalSeconds;
      return b.updatedAt - a.updatedAt;
    })
    .slice(0, limit);
}

async function startServer(): Promise<void> {
  loadLeaderboardFromDisk();

  const app = express();
  app.use(express.json({ limit: '16kb' }));

  app.get('/api/leaderboard', (_req, res) => {
    res.json({ entries: getSortedEntries(100) });
  });

  app.post('/api/leaderboard/sync', (req, res) => {
    const body = (req.body ?? {}) as LeaderboardSyncBody;
    const playerId = sanitizePlayerId(body.playerId);
    const nickname = sanitizeNickname(body.nickname);
    if (!playerId || !nickname) {
      res.status(400).json({ error: 'Invalid playerId or nickname' });
      return;
    }

    const rawAdd = typeof body.addSeconds === 'number' && Number.isFinite(body.addSeconds)
      ? Math.floor(body.addSeconds)
      : 0;
    const clampedAdd = Math.max(0, Math.min(MAX_INCREMENT_PER_SYNC, rawAdd));

    const existing = playerStore.get(playerId);
    const now = Date.now();
    const nextRecord: LeaderboardRecord = {
      playerId,
      nickname,
      totalSeconds: (existing?.totalSeconds ?? 0) + clampedAdd,
      updatedAt: now,
    };

    playerStore.set(playerId, nextRecord);

    // Prune oldest low-score entries if store grows large
    if (playerStore.size > MAX_ENTRIES) {
      const sorted = getSortedEntries(MAX_ENTRIES);
      playerStore.clear();
      for (const item of sorted) {
        playerStore.set(item.playerId, item);
      }
    }

    schedulePersistLeaderboard();
    res.json({
      entry: nextRecord,
      entries: getSortedEntries(100),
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
