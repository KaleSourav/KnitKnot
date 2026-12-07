import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { Request, Response, Router } from 'express';
import {
  SlidingWindowRateLimiter,
  validateScoreSubmission,
} from '../../src/components/knotty-dash/game/scoreValidation';
import type {
  LeaderboardEntry,
  LeaderboardPeriod,
} from '../../src/components/knotty-dash/game/types';

const ROOT_DIR = path.resolve(process.cwd());
const DATA_DIR = path.resolve(ROOT_DIR, 'server', 'data');
const LOCAL_LB_FILE = path.resolve(DATA_DIR, 'knotty-dash-leaderboard.json');

const UPSTASH_URL = (
  process.env.UPSTASH_REDIS_REST_URL ??
  process.env.KV_REST_API_URL ??
  ''
)
  .trim()
  .replace(/\/+$/, '');
const UPSTASH_TOKEN = (
  process.env.UPSTASH_REDIS_REST_TOKEN ??
  process.env.KV_REST_API_TOKEN ??
  ''
).trim();
const HAS_UPSTASH = Boolean(UPSTASH_URL && UPSTASH_TOKEN);

const REDIS_PREFIX = 'knotty_dash:v1';

const ipLimiter = new SlidingWindowRateLimiter(20, 5 * 60 * 1000, 2000);
const playerLimiter = new SlidingWindowRateLimiter(15, 5 * 60 * 1000, 2500);

function getIsoWeekKey(date: Date = new Date()): string {
  const tmp = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate())
  );
  const dayNum = tmp.getUTCDay() || 7;
  tmp.setUTCDate(tmp.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(tmp.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(
    ((tmp.getTime() - yearStart.getTime()) / 86400000 + 1) / 7
  );
  return `${tmp.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

function getDayKey(date: Date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

function buildSeedEntries(): LeaderboardEntry[] {
  const now = Date.now();
  const seeds = [
    { name: 'Riya Stitches', score: 4820, dist: 1480, flowers: 112, bouquets: 14, hoursAgo: 2 },
    { name: 'Aarav Loops', score: 3960, dist: 1210, flowers: 94, bouquets: 11, hoursAgo: 4 },
    { name: 'Meera Blooms', score: 3410, dist: 1090, flowers: 81, bouquets: 9, hoursAgo: 6 },
    { name: 'Zoya Yarn', score: 2890, dist: 920, flowers: 72, bouquets: 7, hoursAgo: 9 },
    { name: 'Kabir Knit', score: 2450, dist: 790, flowers: 61, bouquets: 6, hoursAgo: 12 },
    { name: 'Ananya Rose', score: 1980, dist: 650, flowers: 50, bouquets: 4, hoursAgo: 28 },
    { name: 'Dev Daisy', score: 1640, dist: 540, flowers: 42, bouquets: 4, hoursAgo: 48 },
    { name: 'Tara Tulip', score: 1320, dist: 460, flowers: 33, bouquets: 3, hoursAgo: 72 },
    { name: 'Nikhil Craft', score: 980, dist: 340, flowers: 24, bouquets: 2, hoursAgo: 120 },
    { name: 'Sana Pastel', score: 720, dist: 260, flowers: 19, bouquets: 1, hoursAgo: 210 },
  ];

  return seeds.map((s, idx) => ({
    id: `seed_${idx + 1}`,
    playerId: `seed_player_${idx + 1}`,
    nickname: s.name,
    score: s.score,
    distance: s.dist,
    flowers: s.flowers,
    bouquets: s.bouquets,
    createdAt: new Date(now - s.hoursAgo * 3600 * 1000).toISOString(),
  }));
}

let memoryEntries: LeaderboardEntry[] = loadLocalEntries();

function loadLocalEntries(): LeaderboardEntry[] {
  if (!LOCAL_LB_FILE.startsWith(DATA_DIR + path.sep)) {
    return buildSeedEntries();
  }
  try {
    if (fs.existsSync(LOCAL_LB_FILE)) {
      const raw = fs.readFileSync(LOCAL_LB_FILE, 'utf8');
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed as LeaderboardEntry[];
      }
    }
  } catch {
    // Fallback cleanly to deterministic seed entries
  }
  return buildSeedEntries();
}

function saveLocalEntries(entries: LeaderboardEntry[]) {
  if (!LOCAL_LB_FILE.startsWith(DATA_DIR + path.sep)) return;
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(
      LOCAL_LB_FILE,
      JSON.stringify(entries.slice(0, 300), null, 2),
      'utf8'
    );
  } catch {
    // Read-only / serverless FS fallback: keep running in memory cleanly
  }
}

async function upstashCommand(args: (string | number)[]): Promise<unknown> {
  const res = await fetch(UPSTASH_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${UPSTASH_TOKEN}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(args),
  });
  if (!res.ok) {
    throw new Error(`Upstash responded with ${res.status}`);
  }
  const data = (await res.json()) as { result?: unknown };
  return data.result;
}

function getRedisKeyForPeriod(period: LeaderboardPeriod): string {
  if (period === 'daily') return `${REDIS_PREFIX}:lb:daily:${getDayKey()}`;
  if (period === 'weekly') return `${REDIS_PREFIX}:lb:weekly:${getIsoWeekKey()}`;
  return `${REDIS_PREFIX}:lb:alltime`;
}

async function fetchLeaderboard(period: LeaderboardPeriod): Promise<{
  entries: LeaderboardEntry[];
  storageMode: 'upstash-redis' | 'local-server';
}> {
  if (HAS_UPSTASH) {
    try {
      const key = getRedisKeyForPeriod(period);
      const rawList = (await upstashCommand([
        'ZREVRANGE',
        key,
        0,
        9,
      ])) as string[] | null;
      if (Array.isArray(rawList) && rawList.length > 0) {
        const parsed: LeaderboardEntry[] = [];
        for (const item of rawList) {
          try {
            const entry = JSON.parse(item) as LeaderboardEntry;
            if (entry && typeof entry.score === 'number') parsed.push(entry);
          } catch {
            // Skip malformed member
          }
        }
        return { entries: parsed.slice(0, 10), storageMode: 'upstash-redis' };
      }
      return { entries: [], storageMode: 'upstash-redis' };
    } catch {
      // Safe fallback to in-memory/seed leaderboard
    }
  }

  const now = new Date();
  const today = getDayKey(now);
  const week = getIsoWeekKey(now);

  const filtered = memoryEntries.filter((entry) => {
    const entryDate = new Date(entry.createdAt);
    if (Number.isNaN(entryDate.getTime())) return period === 'alltime';
    if (period === 'daily') return getDayKey(entryDate) === today;
    if (period === 'weekly') return getIsoWeekKey(entryDate) === week;
    return true;
  });

  const bestByPlayer = new Map<string, LeaderboardEntry>();
  for (const entry of filtered) {
    const existing = bestByPlayer.get(entry.playerId);
    if (!existing || entry.score > existing.score) {
      bestByPlayer.set(entry.playerId, entry);
    }
  }

  const sorted = Array.from(bestByPlayer.values())
    .sort((a, b) => b.score - a.score || b.distance - a.distance)
    .slice(0, 10);

  return { entries: sorted, storageMode: 'local-server' };
}

async function persistEntry(
  entry: LeaderboardEntry
): Promise<'upstash-redis' | 'local-server'> {
  memoryEntries.push(entry);
  memoryEntries.sort((a, b) => b.score - a.score);
  if (memoryEntries.length > 300) {
    memoryEntries = memoryEntries.slice(0, 300);
  }
  saveLocalEntries(memoryEntries);

  if (HAS_UPSTASH) {
    try {
      const serialized = JSON.stringify(entry);
      const dailyKey = getRedisKeyForPeriod('daily');
      const weeklyKey = getRedisKeyForPeriod('weekly');
      const alltimeKey = getRedisKeyForPeriod('alltime');
      await Promise.all([
        upstashCommand(['ZADD', dailyKey, entry.score, serialized]),
        upstashCommand(['EXPIRE', dailyKey, 60 * 60 * 48]),
        upstashCommand(['ZADD', weeklyKey, entry.score, serialized]),
        upstashCommand(['EXPIRE', weeklyKey, 60 * 60 * 24 * 14]),
        upstashCommand(['ZADD', alltimeKey, entry.score, serialized]),
      ]);
      return 'upstash-redis';
    } catch {
      return 'local-server';
    }
  }
  return 'local-server';
}

export function registerKnottyDashRoutes(apiRouter: Router): void {
  apiRouter.get('/game/leaderboard', async (req: Request, res: Response) => {
    const rawPeriod = String(req.query.period ?? 'alltime').toLowerCase();
    const period: LeaderboardPeriod =
      rawPeriod === 'daily' || rawPeriod === 'weekly' ? rawPeriod : 'alltime';

    const { entries, storageMode } = await fetchLeaderboard(period);
    res.json({
      period,
      storageMode,
      entries: entries.map((e) => ({
        id: e.id,
        playerId: e.playerId,
        nickname: e.nickname,
        score: e.score,
        distance: e.distance,
        flowers: e.flowers,
        bouquets: e.bouquets,
        createdAt: e.createdAt,
      })),
    });
  });

  apiRouter.post('/game/scores', async (req: Request, res: Response) => {
    const clientIp = String(
      req.headers['x-forwarded-for'] ?? req.socket?.remoteAddress ?? 'local'
    )
      .split(',')[0]
      .trim();

    const ipCheck = ipLimiter.check(clientIp);
    if (!ipCheck.allowed) {
      res.status(429).json({
        error: `Too many submissions. Please wait ${ipCheck.retryAfterSec ?? 5}s.`,
      });
      return;
    }

    const validation = validateScoreSubmission(req.body);
    if (!validation.ok || !validation.sanitized) {
      res.status(400).json({ error: validation.error ?? 'Score validation failed.' });
      return;
    }

    const playerCheck = playerLimiter.check(validation.sanitized.playerId);
    if (!playerCheck.allowed) {
      res.status(429).json({
        error: `Please wait ${playerCheck.retryAfterSec ?? 3}s before posting another score.`,
      });
      return;
    }

    const entry: LeaderboardEntry = {
      id: `kd_${crypto.randomBytes(6).toString('hex')}`,
      playerId: validation.sanitized.playerId,
      nickname: validation.sanitized.nickname,
      score: validation.sanitized.score,
      distance: validation.sanitized.distance,
      flowers: validation.sanitized.flowers,
      bouquets: validation.sanitized.bouquets,
      createdAt: new Date().toISOString(),
    };

    const storageMode = await persistEntry(entry);
    const { entries } = await fetchLeaderboard('alltime');
    const rankIndex = entries.findIndex((item) => item.id === entry.id);

    res.status(201).json({
      ok: true,
      storageMode,
      entry,
      rank: rankIndex >= 0 ? rankIndex + 1 : null,
    });
  });
}
