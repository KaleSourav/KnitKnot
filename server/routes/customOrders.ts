import crypto from 'node:crypto';
import express, { type Request, type Response, type Router } from 'express';
import { handleUpload, type HandleUploadBody } from '@vercel/blob/client';
import {
  ALLOWED_IMAGE_TYPES,
  CUSTOM_ORDER_STATUSES,
  MAX_CUSTOM_ORDER_IMAGES,
  MAX_CUSTOM_ORDER_IMAGE_BYTES,
  generateCustomOrderReference,
  normalizeCustomOrderPayload,
  toCustomOrderAdminListItem,
  toPublicCustomOrderSummary,
  validateCustomOrderPayload,
  validateImageMeta,
  type CustomOrderPayload,
  type CustomOrderRequest,
  type CustomOrderStatus,
} from '../../shared/customOrders';
import { customOrdersStore } from '../services/customOrdersStore';
import {
  getUploadMode,
  isBlobConfigured,
  readStoredUploadAsset,
  storeImageBuffer,
} from '../services/objectStorage';
import { isEmailConfigured, notifyCustomOrderSubmitted } from '../services/customOrderNotifications';

const IMAGE_KEY_PREFIX = 'custom-order-references/';

/** Lightweight in-memory abuse guard for the public submission endpoint. */
const submissionHits = new Map<string, number[]>();
function isRateLimited(key: string, max = 12, windowMs = 60 * 60 * 1000): boolean {
  const now = Date.now();
  const hits = (submissionHits.get(key) || []).filter((t) => now - t < windowMs);
  hits.push(now);
  submissionHits.set(key, hits);
  return hits.length > max;
}

function adminToken(): string {
  return (process.env.CUSTOM_ORDERS_ADMIN_TOKEN || '').trim();
}

function isAdminAuthorized(req: Request): boolean {
  const expected = adminToken();
  if (!expected) return false;
  const provided = String(req.header('x-admin-token') || '').trim();
  if (!provided || provided.length !== expected.length) return false;
  try {
    return crypto.timingSafeEqual(Buffer.from(provided), Buffer.from(expected));
  } catch {
    return false;
  }
}

function requireAdmin(req: Request, res: Response): boolean {
  if (!adminToken()) {
    res.status(503).json({
      error: 'Admin access is not configured. Set CUSTOM_ORDERS_ADMIN_TOKEN on the server.',
    });
    return false;
  }
  if (!isAdminAuthorized(req)) {
    res.status(401).json({ error: 'Unauthorized. Provide a valid x-admin-token header.' });
    return false;
  }
  return true;
}

export function registerCustomOrdersRoutes(router: Router): void {
  // ─── Upload configuration (drives the frontend upload strategy) ────────────
  router.get('/custom-orders/config', (_req: Request, res: Response) => {
    res.json({
      uploadMode: getUploadMode(),
      maxImages: MAX_CUSTOM_ORDER_IMAGES,
      maxImageBytes: MAX_CUSTOM_ORDER_IMAGE_BYTES,
      allowedTypes: [...ALLOWED_IMAGE_TYPES],
      emailConfigured: isEmailConfigured(),
      adminConfigured: Boolean(adminToken()),
    });
  });

  // ─── Client-direct Vercel Blob uploads (supports full 10 MB per image) ─────
  router.post('/custom-orders/upload/token', async (req: Request, res: Response) => {
    if (!isBlobConfigured()) {
      res.status(503).json({ error: 'Blob storage is not configured on this deployment.' });
      return;
    }
    try {
      const body = req.body as HandleUploadBody;
      const jsonResponse = await handleUpload({
        token: process.env.BLOB_READ_WRITE_TOKEN,
        request: req,
        body,
        onBeforeGenerateToken: async (pathname) => {
          if (!pathname.startsWith(IMAGE_KEY_PREFIX)) {
            throw new Error('Invalid upload path.');
          }
          return {
            allowedContentTypes: [...ALLOWED_IMAGE_TYPES],
            maximumSizeInBytes: MAX_CUSTOM_ORDER_IMAGE_BYTES,
            addRandomSuffix: true,
          };
        },
        onUploadCompleted: async () => {
          // Nothing to persist here — the reference URL is saved with the request.
        },
      });
      res.status(200).json(jsonResponse);
    } catch (error: any) {
      res.status(400).json({ error: error?.message || 'Upload authorization failed.' });
    }
  });

  // ─── Server-side raw upload (fallback when Blob is not configured) ─────────
  router.post(
    '/custom-orders/upload',
    express.raw({
      type: [...ALLOWED_IMAGE_TYPES],
      limit: MAX_CUSTOM_ORDER_IMAGE_BYTES + 1024,
    }),
    async (req: Request, res: Response) => {
      try {
        const contentType = String(req.header('content-type') || '')
          .split(';')[0]
          .trim()
          .toLowerCase();
        const rawName = String(req.header('x-file-name') || '');
        const filename = rawName ? decodeURIComponent(rawName) : `reference.${contentType.split('/')[1] || 'jpg'}`;

        if (!(req.body instanceof Buffer) || req.body.length === 0) {
          res.status(415).json({ error: 'Please upload JPG, PNG or WEBP images only.' });
          return;
        }

        const metaError = validateImageMeta({
          name: filename,
          type: contentType,
          size: req.body.length,
        });
        if (metaError) {
          res.status(400).json({ error: metaError });
          return;
        }

        const stored = await storeImageBuffer(req.body, { filename, contentType });
        res.json({
          url: stored.url,
          name: filename,
          size: req.body.length,
          type: contentType,
        });
      } catch (error: any) {
        console.error('[CustomOrders] Upload error:', error);
        res.status(500).json({ error: 'We could not store that image. Please try again.' });
      }
    }
  );

  // ─── Serve stored images (local disk or Redis cross-lambda fallback) ─────
  router.get('/custom-orders/uploads/:name', async (req: Request, res: Response) => {
    const asset = await readStoredUploadAsset(String(req.params.name || ''));
    if (!asset) {
      res.status(404).json({ error: 'File not found.' });
      return;
    }
    res.setHeader('Content-Type', asset.contentType);
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.send(asset.buffer);
  });

  // ─── Create a custom order request (public) ────────────────────────────────
  router.post('/custom-orders', async (req: Request, res: Response) => {
    try {
      const forwarded = String(req.header('x-forwarded-for') || '').split(',')[0].trim();
      const clientKey = forwarded || req.ip || 'unknown';
      if (isRateLimited(clientKey)) {
        res.status(429).json({
          success: false,
          error: 'too_many_requests',
          message: 'Too many requests received. Please try again a little later.',
        });
        return;
      }

      const body = req.body || {};
      const rawPayload: Partial<CustomOrderPayload> = body.payload ? body.payload : body;
      const clientSubmissionId = String(body.clientSubmissionId || '').trim();

      // Idempotency: return the original reference for a repeated submission id
      if (clientSubmissionId) {
        const existingRef = await customOrdersStore.getSubmissionReference(clientSubmissionId);
        if (existingRef) {
          const existing = await customOrdersStore.getByReference(existingRef);
          if (existing) {
            res.status(200).json({
              success: true,
              duplicate: true,
              referenceNumber: existing.referenceNumber,
              customRequestId: existing.customRequestId,
              createdAt: existing.createdAt,
              summary: toPublicCustomOrderSummary(existing),
            });
            return;
          }
        }
      }

      const { valid, errors } = validateCustomOrderPayload(rawPayload);
      if (!valid) {
        res.status(400).json({
          success: false,
          error: 'validation_failed',
          message: 'Please review the highlighted fields and try again.',
          errors,
        });
        return;
      }

      const normalized = normalizeCustomOrderPayload(rawPayload);

      // Generate a unique, human-readable reference
      let referenceNumber = generateCustomOrderReference();
      for (let attempt = 0; attempt < 5; attempt += 1) {
        const clash = await customOrdersStore.getByReference(referenceNumber);
        if (!clash) break;
        referenceNumber = generateCustomOrderReference();
      }

      const now = new Date().toISOString();
      const request: CustomOrderRequest = {
        ...normalized,
        customRequestId: crypto.randomUUID(),
        referenceNumber,
        status: 'PENDING_REVIEW',
        createdAt: now,
        updatedAt: now,
        internalNotes: [],
        statusHistory: [{ status: 'PENDING_REVIEW', at: now }],
      };

      await customOrdersStore.saveRequest(request);

      if (clientSubmissionId) {
        await customOrdersStore.claimSubmission(clientSubmissionId, referenceNumber);
      }

      // Notifications must never erase a stored request
      const notifications = await notifyCustomOrderSubmitted(request).catch((err) => {
        console.warn('[CustomOrders] Notification dispatch failed:', err?.message || err);
        return null;
      });

      res.status(201).json({
        success: true,
        referenceNumber: request.referenceNumber,
        customRequestId: request.customRequestId,
        createdAt: request.createdAt,
        summary: toPublicCustomOrderSummary(request),
        emailSent: Boolean(notifications?.customer?.sent),
      });
    } catch (error: any) {
      console.error('[CustomOrders] Create error:', error);
      res.status(500).json({
        success: false,
        error: 'server_error',
        message: 'Something went wrong while submitting your request. Please try again.',
      });
    }
  });

  // ─── Admin: list + detail + status management (token protected) ────────────
  router.get('/custom-orders/admin/requests', async (req: Request, res: Response) => {
    if (!requireAdmin(req, res)) return;
    try {
      const all = await customOrdersStore.listRequests();
      res.json({ requests: all.map(toCustomOrderAdminListItem) });
    } catch (error: any) {
      res.status(500).json({ error: error?.message || 'Failed to load requests.' });
    }
  });

  router.get('/custom-orders/admin/requests/:reference', async (req: Request, res: Response) => {
    if (!requireAdmin(req, res)) return;
    const request = await customOrdersStore.getByReference(String(req.params.reference || ''));
    if (!request) {
      res.status(404).json({ error: 'Request not found.' });
      return;
    }
    res.json({ request });
  });

  router.post('/custom-orders/admin/requests/:reference', async (req: Request, res: Response) => {
    if (!requireAdmin(req, res)) return;
    const reference = String(req.params.reference || '');
    const { status, note, author } = req.body || {};

    let updated = await customOrdersStore.getByReference(reference);
    if (!updated) {
      res.status(404).json({ error: 'Request not found.' });
      return;
    }

    if (status) {
      const next = String(status) as CustomOrderStatus;
      if (!CUSTOM_ORDER_STATUSES.includes(next)) {
        res.status(400).json({ error: 'Unknown status value.' });
        return;
      }
      updated = (await customOrdersStore.updateStatus(reference, next, author)) || updated;
    }

    if (note && String(note).trim()) {
      updated = (await customOrdersStore.addNote(reference, String(note).trim(), author)) || updated;
    }

    res.json({ success: true, request: updated });
  });

  // ─── Public safe lookup by reference (registered last: single segment) ─────
  router.get('/custom-orders/:reference', async (req: Request, res: Response) => {
    const request = await customOrdersStore.getByReference(String(req.params.reference || ''));
    if (!request) {
      res.status(404).json({ error: 'Request not found.' });
      return;
    }
    // Deliberately excludes all contact details and image URLs.
    res.json(toPublicCustomOrderSummary(request));
  });
}
