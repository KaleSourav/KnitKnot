import fs from 'node:fs';
import path from 'node:path';
import { getRedisClient } from '../db';
import {
  type CustomOrderInternalNote,
  type CustomOrderRequest,
  type CustomOrderStatus,
} from '../../shared/customOrders';

/**
 * Dedicated persistence for Knotsnco custom order requests.
 *
 * Redis namespace (never shared with paid Shopify orders):
 *   custom-order:{referenceNumber}        → full request JSON
 *   custom-orders:all                     → SET of every reference number
 *   custom-order:submission:{submissionId} → idempotency guard (SET NX)
 *
 * Falls back to a local JSON file in non-serverless dev runs.
 */
const KEY_PREFIX = 'custom-order:';
const INDEX_KEY = 'custom-orders:all';
const SUBMISSION_PREFIX = 'custom-order:submission:';

const isServerless = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
const DATA_DIR = isServerless
  ? path.resolve('/tmp', 'knotsnco_data')
  : path.resolve(process.cwd(), 'server', 'data');
const REQUESTS_FILE = path.join(DATA_DIR, 'custom-orders.json');

export class CustomOrdersStore {
  private requests: Map<string, CustomOrderRequest> = new Map();
  /**
   * Process-local idempotency fallback. Redis stays the shared source of truth
   * across serverless instances; this map only guards single-process dev runs.
   */
  private submissions: Map<string, string> = new Map();

  constructor() {
    this.loadFromFile();
  }

  private loadFromFile() {
    try {
      if (!fs.existsSync(REQUESTS_FILE)) return;
      const raw = fs.readFileSync(REQUESTS_FILE, 'utf-8');
      const parsed = JSON.parse(raw);
      const list: CustomOrderRequest[] = Array.isArray(parsed?.requests) ? parsed.requests : [];
      for (const req of list) {
        if (req?.referenceNumber) this.requests.set(req.referenceNumber, req);
      }
    } catch {
      // Ignore corrupt/missing file in clean environments
    }
  }

  private persistToFile() {
    if (!REQUESTS_FILE.startsWith(DATA_DIR + path.sep)) return;
    try {
      fs.mkdirSync(DATA_DIR, { recursive: true });
      fs.writeFileSync(
        REQUESTS_FILE,
        JSON.stringify({ requests: Array.from(this.requests.values()) }, null, 2),
        'utf-8'
      );
    } catch {
      // Read-only FS in serverless mode: Redis remains the source of truth
    }
  }

  private async writeRedis(req: CustomOrderRequest): Promise<void> {
    const redis = getRedisClient();
    if (!redis) return;
    try {
      await redis.set(`${KEY_PREFIX}${req.referenceNumber}`, JSON.stringify(req));
      await redis.sadd(INDEX_KEY, req.referenceNumber);
    } catch (err: any) {
      console.error('[CustomOrders:Redis] save error:', err?.message || err);
    }
  }

  /** Persists a brand new custom order request. */
  public async saveRequest(req: CustomOrderRequest): Promise<CustomOrderRequest> {
    req.updatedAt = new Date().toISOString();
    this.requests.set(req.referenceNumber, req);
    await this.writeRedis(req);
    this.persistToFile();
    return req;
  }

  public async getByReference(referenceNumber: string): Promise<CustomOrderRequest | null> {
    if (!referenceNumber) return null;

    const redis = getRedisClient();
    if (redis) {
      try {
        const raw = await redis.get(`${KEY_PREFIX}${referenceNumber}`);
        if (raw) {
          const parsed: CustomOrderRequest =
            typeof raw === 'string' ? JSON.parse(raw) : (raw as CustomOrderRequest);
          this.requests.set(parsed.referenceNumber, parsed);
          return parsed;
        }
      } catch (err: any) {
        console.warn('[CustomOrders:Redis] get error:', err?.message || err);
      }
    }

    return this.requests.get(referenceNumber) || null;
  }

  public async listRequests(): Promise<CustomOrderRequest[]> {
    const redis = getRedisClient();
    if (redis) {
      try {
        const refs = await redis.smembers(INDEX_KEY);
        if (refs && refs.length > 0) {
          const list: CustomOrderRequest[] = [];
          for (const ref of refs) {
            const req = await this.getByReference(String(ref));
            if (req) list.push(req);
          }
          if (list.length > 0) {
            return list.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
          }
        }
      } catch (err: any) {
        console.warn('[CustomOrders:Redis] list error:', err?.message || err);
      }
    }

    return Array.from(this.requests.values()).sort((a, b) =>
      a.createdAt < b.createdAt ? 1 : -1
    );
  }

  /** Idempotency guard: reserves a client submission id for a reference. */
  public async claimSubmission(
    submissionId: string,
    referenceNumber: string
  ): Promise<{ referenceNumber: string; duplicate: boolean }> {
    const id = (submissionId || '').trim();
    if (!id) return { referenceNumber, duplicate: false };

    const redis = getRedisClient();
    if (redis) {
      try {
        const existing = await redis.get<string>(`${SUBMISSION_PREFIX}${id}`);
        if (existing) return { referenceNumber: existing, duplicate: true };
        await redis.set(`${SUBMISSION_PREFIX}${id}`, referenceNumber, { nx: true, ex: 60 * 60 * 24 * 30 });
        return { referenceNumber, duplicate: false };
      } catch (err: any) {
        console.warn('[CustomOrders:Redis] claimSubmission error:', err?.message || err);
      }
    }

    const local = this.submissions.get(id);
    if (local) return { referenceNumber: local, duplicate: true };
    this.submissions.set(id, referenceNumber);
    return { referenceNumber, duplicate: false };
  }

  public async getSubmissionReference(submissionId: string): Promise<string | null> {
    const id = (submissionId || '').trim();
    if (!id) return null;
    const redis = getRedisClient();
    if (redis) {
      try {
        const existing = await redis.get<string>(`${SUBMISSION_PREFIX}${id}`);
        return existing || null;
      } catch {
        return null;
      }
    }
    return this.submissions.get(id) || null;
  }

  public async updateStatus(
    referenceNumber: string,
    status: CustomOrderStatus,
    author?: string
  ): Promise<CustomOrderRequest | null> {
    const req = await this.getByReference(referenceNumber);
    if (!req) return null;

    if (req.status !== status) {
      req.status = status;
      req.statusHistory = [...(req.statusHistory || []), { status, at: new Date().toISOString() }];
    }
    if (author) {
      req.internalNotes = [
        ...(req.internalNotes || []),
        {
          note: `Status changed to ${status}`,
          author,
          createdAt: new Date().toISOString(),
        },
      ];
    }
    return this.saveRequest(req);
  }

  public async addNote(
    referenceNumber: string,
    note: string,
    author?: string
  ): Promise<CustomOrderRequest | null> {
    const req = await this.getByReference(referenceNumber);
    if (!req) return null;

    const entry: CustomOrderInternalNote = {
      note,
      author,
      createdAt: new Date().toISOString(),
    };
    req.internalNotes = [...(req.internalNotes || []), entry];
    return this.saveRequest(req);
  }
}

export const customOrdersStore = new CustomOrdersStore();
