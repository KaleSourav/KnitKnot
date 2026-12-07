import { SCORE_VALUES } from './rules';
import type { ScoreSubmissionPayload } from './types';

export interface ValidationResult {
  ok: boolean;
  error?: string;
  sanitized?: ScoreSubmissionPayload;
}

const MAX_NICKNAME_LEN = 18;
const PLAYER_ID_REGEX = /^[a-zA-Z0-9_-]{6,64}$/;

export function sanitizeNickname(raw: unknown): string {
  if (typeof raw !== 'string') return 'Crochet Runner';
  // Remove HTML tags, control characters, and collapse whitespace
  const cleaned = raw
    .replace(/<[^>]*>/g, '')
    .replace(/[\u0000-\u001F\u007F<>'"`&;\\]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_NICKNAME_LEN);
  return cleaned.length >= 2 ? cleaned : 'Crochet Runner';
}

function isNonNegativeInt(val: unknown, max: number): val is number {
  return typeof val === 'number' && Number.isFinite(val) && val >= 0 && val <= max;
}

/**
 * Validates a run submission on the backend against physics and gameplay ceilings
 * so client-tampered scores cannot poison the leaderboard.
 */
export function validateScoreSubmission(body: unknown): ValidationResult {
  if (!body || typeof body !== 'object') {
    return { ok: false, error: 'Invalid payload.' };
  }

  const raw = body as Record<string, unknown>;
  const playerId = typeof raw.playerId === 'string' ? raw.playerId.trim() : '';
  if (!PLAYER_ID_REGEX.test(playerId)) {
    return { ok: false, error: 'Invalid anonymous player identifier.' };
  }

  const durationSec = Number(raw.durationSec);
  const distance = Math.round(Number(raw.distance));
  const score = Math.round(Number(raw.score));
  const flowers = Math.round(Number(raw.flowers ?? 0));
  const bouquets = Math.round(Number(raw.bouquets ?? 0));
  const rareBouquets = Math.round(Number(raw.rareBouquets ?? 0));
  const goldenFlowers = Math.round(Number(raw.goldenFlowers ?? 0));
  const hearts = Math.round(Number(raw.hearts ?? 0));
  const yarn = Math.round(Number(raw.yarn ?? 0));
  const nearMisses = Math.round(Number(raw.nearMisses ?? 0));

  if (!Number.isFinite(durationSec) || durationSec < 1 || durationSec > 7200) {
    return { ok: false, error: 'Run duration out of bounds.' };
  }
  if (!isNonNegativeInt(distance, 250000) || !isNonNegativeInt(score, 2000000)) {
    return { ok: false, error: 'Score or distance out of bounds.' };
  }
  if (
    !isNonNegativeInt(flowers, 20000) ||
    !isNonNegativeInt(bouquets, 4000) ||
    !isNonNegativeInt(rareBouquets, bouquets) ||
    !isNonNegativeInt(goldenFlowers, 500) ||
    !isNonNegativeInt(hearts, 4000) ||
    !isNonNegativeInt(yarn, 10000) ||
    !isNonNegativeInt(nearMisses, 4000)
  ) {
    return { ok: false, error: 'Collectible counts out of bounds.' };
  }

  // Physics ceiling: even with Golden Needle boost, average speed cannot exceed 45 m/s + small buffer
  const maxAllowedDistance = Math.ceil(durationSec * 45 + 35);
  if (distance > maxAllowedDistance) {
    return { ok: false, error: 'Distance exceeds physically achievable speed.' };
  }

  // Collectible pickup rate ceiling (max ~6 items per second average)
  const totalPickups = flowers + bouquets + goldenFlowers + hearts + yarn;
  if (totalPickups > Math.ceil(durationSec * 6.5 + 15)) {
    return { ok: false, error: 'Collectible rate exceeds gameplay limits.' };
  }

  // Score ceiling: distance + 2x max possible Double Bloom multiplier on flowers/bouquets + bonuses
  const standardBouquets = Math.max(0, bouquets - rareBouquets);
  const maxTheoreticalScore =
    distance * SCORE_VALUES.distancePerMeter +
    flowers * SCORE_VALUES.flower * 2 +
    standardBouquets * SCORE_VALUES.mixedBouquet * 2 +
    rareBouquets * SCORE_VALUES.signatureBouquet * 2 +
    goldenFlowers * SCORE_VALUES.goldenFlower * 2 +
    hearts * SCORE_VALUES.heart +
    yarn * SCORE_VALUES.yarn +
    nearMisses * SCORE_VALUES.nearMiss +
    40;

  if (score > maxTheoreticalScore) {
    return { ok: false, error: 'Submitted score exceeds validated gameplay total.' };
  }

  // Minimum consistency: score must at least cover distance traveled
  if (score < Math.floor(distance * 0.9)) {
    return { ok: false, error: 'Score inconsistent with distance.' };
  }

  return {
    ok: true,
    sanitized: {
      playerId,
      nickname: sanitizeNickname(raw.nickname),
      score,
      distance,
      flowers,
      bouquets,
      rareBouquets,
      goldenFlowers,
      hearts,
      yarn,
      nearMisses,
      durationSec: Number(durationSec.toFixed(1)),
    },
  };
}

export class SlidingWindowRateLimiter {
  private readonly hits = new Map<string, number[]>();
  private readonly maxRequests: number;
  private readonly windowMs: number;
  private readonly minIntervalMs: number;

  constructor(maxRequests = 15, windowMs = 5 * 60 * 1000, minIntervalMs = 2500) {
    this.maxRequests = maxRequests;
    this.windowMs = windowMs;
    this.minIntervalMs = minIntervalMs;
  }

  check(key: string, now: number = Date.now()): { allowed: boolean; retryAfterSec?: number } {
    const existing = this.hits.get(key) ?? [];
    const recent = existing.filter((ts) => now - ts < this.windowMs);

    if (recent.length > 0) {
      const sinceLast = now - recent[recent.length - 1];
      if (sinceLast < this.minIntervalMs) {
        return {
          allowed: false,
          retryAfterSec: Math.ceil((this.minIntervalMs - sinceLast) / 1000),
        };
      }
    }

    if (recent.length >= this.maxRequests) {
      const oldest = recent[0];
      return {
        allowed: false,
        retryAfterSec: Math.max(1, Math.ceil((this.windowMs - (now - oldest)) / 1000)),
      };
    }

    recent.push(now);
    this.hits.set(key, recent);
    return { allowed: true };
  }
}
