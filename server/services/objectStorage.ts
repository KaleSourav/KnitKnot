import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { put } from '@vercel/blob';
import { ALLOWED_IMAGE_EXTENSIONS } from '../../shared/customOrders';

/**
 * Object storage for custom-order reference images.
 *
 * Two interchangeable modes:
 *  - `blob`   → Vercel Blob (persistent public URLs). Enabled by BLOB_READ_WRITE_TOKEN.
 *  - `server` → local disk + a read endpoint. Used for local/dev runs when no
 *               Blob token is configured. NOT persistent on Vercel serverless.
 *
 * Images are never stored as Base64 inside Redis — only their URLs are persisted
 * on the custom-order record.
 */
export type UploadMode = 'blob' | 'server';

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

  // Local disk fallback (development / self-hosted Node)
  fs.mkdirSync(LOCAL_UPLOAD_DIR, { recursive: true });
  const localName = key.replace(/\//g, '__');
  fs.writeFileSync(path.join(LOCAL_UPLOAD_DIR, localName), buffer);
  return { url: buildLocalFileUrl(localName), pathname: localName };
}

export function buildLocalFileUrl(localName: string): string {
  return `/api/custom-orders/uploads/${encodeURIComponent(localName)}`;
}

/** Resolves a requested local file name to an absolute path, or null if unsafe. */
export function resolveLocalUploadFile(name: string): string | null {
  const decoded = decodeURIComponent(name || '').trim();
  if (!decoded || decoded.includes('/') || decoded.includes('\\') || decoded.includes('..')) {
    return null;
  }
  const full = path.resolve(LOCAL_UPLOAD_DIR, decoded);
  if (!full.startsWith(LOCAL_UPLOAD_DIR + path.sep) && full !== LOCAL_UPLOAD_DIR) {
    return null;
  }
  return fs.existsSync(full) ? full : null;
}
