import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { put } from '@vercel/blob';
import { ALLOWED_IMAGE_EXTENSIONS } from '../../shared/customOrders';
import { getRedisClient } from '../db';

/**
 * Object storage for custom-order reference images.
 *
 * Two interchangeable modes:
 *  - `blob`   → Vercel Blob (persistent public URLs). Enabled by BLOB_READ_WRITE_TOKEN.
 *  - `server` → local disk + Upstash Redis durable fallback (when Redis is configured)
 *               for environments without BLOB_READ_WRITE_TOKEN.
 *
 * Images are never embedded as Base64 inside custom-order enquiry records — only
 * clean URLs are saved on custom-order documents.
 */
export type UploadMode = 'blob' | 'server';

const REDIS_UPLOAD_PREFIX = 'custom-order-upload:';
const REDIS_UPLOAD_TTL_SEC = 60 * 60 * 24 * 90; // 90 days

const LOCAL_UPLOAD_DIR = process.env.VERCEL
  ? path.resolve('/tmp', 'knotsnco_custom_order_uploads')
  : path.resolve(process.cwd(), 'server', 'data', 'custom-order-uploads');

export function getBlobToken(): string | undefined {
  const token = (process.env.BLOB_READ_WRITE_TOKEN || '').trim();
  return token || undefined;
}

export function isBlobConfigured(): boolean {
  return Boolean(getBlobToken());
}

export function getUploadMode(): UploadMode {
  return isBlobConfigured() ? 'blob' : 'server';
}

export function getLocalUploadDir(): string {
  return LOCAL_UPLOAD_DIR;
}

function safeExtension(filename: string, contentType: string): string {
  const ext = (filename.split('.').pop() || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  if ((ALLOWED_IMAGE_EXTENSIONS as readonly string[]).includes(ext)) return ext;
  if (contentType === 'image/png') return 'png';
  if (contentType === 'image/webp') return 'webp';
  return 'jpg';
}

function inferContentTypeFromName(name: string): string {
  const lower = (name || '').toLowerCase();
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.webp')) return 'image/webp';
  return 'image/jpeg';
}

/** Builds an unguessable storage key for a reference image. */
export function buildImageKey(filename: string, contentType: string): string {
  const now = new Date();
  const yyyy = now.getUTCFullYear();
  const mm = String(now.getUTCMonth() + 1).padStart(2, '0');
  const ext = safeExtension(filename, contentType);
  const id = crypto.randomBytes(16).toString('hex');
  return `custom-order-references/${yyyy}${mm}/${id}.${ext}`;
}

export interface StoredImage {
  url: string;
  pathname: string;
}

/** Persists an image buffer and returns its durable URL. */
export async function storeImageBuffer(
  buffer: Buffer,
  opts: { filename: string; contentType: string }
): Promise<StoredImage> {
  const key = buildImageKey(opts.filename, opts.contentType);

  if (isBlobConfigured()) {
    const result = await put(key, buffer, {
      access: 'public',
      contentType: opts.contentType,
      addRandomSuffix: true,
      token: getBlobToken(),
    });
    return { url: result.url, pathname: result.pathname };
  }

  const localName = key.replace(/\//g, '__');

  // Local /tmp write (instant dev / warm serverless hit)
  try {
    fs.mkdirSync(LOCAL_UPLOAD_DIR, { recursive: true });
    fs.writeFileSync(path.join(LOCAL_UPLOAD_DIR, localName), buffer);
  } catch (err) {
    console.warn('[ObjectStorage] Local disk write warning:', err);
  }

  // Cross-lambda persistence on serverless deployments via Upstash Redis when Blob token is unset
  const redis = getRedisClient();
  if (redis) {
    try {
      await redis.set(
        `${REDIS_UPLOAD_PREFIX}${localName}`,
        JSON.stringify({
          contentType: opts.contentType,
          base64: buffer.toString('base64'),
        }),
        { ex: REDIS_UPLOAD_TTL_SEC }
      );
    } catch (err) {
      console.warn('[ObjectStorage] Redis upload fallback warning:', err);
    }
  }

  return { url: buildLocalFileUrl(localName), pathname: localName };
}

export function buildLocalFileUrl(localName: string): string {
  return `/api/custom-orders/uploads/${encodeURIComponent(localName)}`;
}

function sanitizeLocalUploadName(name: string): string | null {
  const decoded = decodeURIComponent(name || '').trim();
  if (!decoded || decoded.includes('/') || decoded.includes('\\') || decoded.includes('..')) {
    return null;
  }
  return decoded;
}

/** Resolves a requested local file name to an absolute path, or null if unsafe/missing. */
export function resolveLocalUploadFile(name: string): string | null {
  const decoded = sanitizeLocalUploadName(name);
  if (!decoded) return null;
  const full = path.resolve(LOCAL_UPLOAD_DIR, decoded);
  if (!full.startsWith(LOCAL_UPLOAD_DIR + path.sep) && full !== LOCAL_UPLOAD_DIR) {
    return null;
  }
  return fs.existsSync(full) ? full : null;
}

/** Reads an uploaded image from disk first, falling back to Upstash Redis across serverless instances. */
export async function readStoredUploadAsset(
  name: string
): Promise<{ buffer: Buffer; contentType: string } | null> {
  const cleanName = sanitizeLocalUploadName(name);
  if (!cleanName) return null;

  const localPath = resolveLocalUploadFile(cleanName);
  if (localPath) {
    return {
      buffer: fs.readFileSync(localPath),
      contentType: inferContentTypeFromName(cleanName),
    };
  }

  const redis = getRedisClient();
  if (!redis) return null;

  try {
    const raw = await redis.get<string | { contentType?: string; base64?: string }>(
      `${REDIS_UPLOAD_PREFIX}${cleanName}`
    );
    if (!raw) return null;
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (!parsed?.base64) return null;
    const buffer = Buffer.from(parsed.base64, 'base64');
    return {
      buffer,
      contentType: parsed.contentType || inferContentTypeFromName(cleanName),
    };
  } catch {
    return null;
  }
}
