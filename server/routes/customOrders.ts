import crypto from 'node:crypto';
import type { Request, Response, Router } from 'express';
import {
  ALLOWED_IMAGE_TYPES,
  MAX_CUSTOM_ORDER_IMAGES,
  MAX_CUSTOM_ORDER_IMAGE_BYTES,
  generateCustomOrderReference,
  isValidEmail,
  normalizeCustomOrderPayload,
  sanitizeMultiline,
  sanitizeText,
  toPublicCustomOrderSummary,
  validateCustomOrderPayload,
  type CustomOrderPayload,
  type CustomOrderRequest,
} from '../../shared/customOrders';
import { KNOTSNCO_EMAIL } from '../../shared/contact';
import {
  isEmailConfigured,
  notifyB2BInquirySubmitted,
  notifyCustomOrderSubmitted,
  type EmailAttachment,
} from '../services/customOrderNotifications';

const MAX_EMAIL_ATTACHMENT_BYTES = 4 * 1024 * 1024;
const MAX_TOTAL_ATTACHMENTS_BYTES = 5.5 * 1024 * 1024;

/** Lightweight in-memory abuse guard for public inquiry endpoints. */
const submissionHits = new Map<string, number[]>();
function isRateLimited(key: string, max = 12, windowMs = 60 * 60 * 1000): boolean {
  const now = Date.now();
  const hits = (submissionHits.get(key) || []).filter((t) => now - t < windowMs);
  hits.push(now);
  submissionHits.set(key, hits);
  return hits.length > max;
}

interface RawAttachmentInput {
  filename?: unknown;
  name?: unknown;
  contentType?: unknown;
  type?: unknown;
  dataBase64?: unknown;
}

function extractEmailAttachments(
  bodyAttachments: unknown,
  rawImages: CustomOrderPayload['referenceImages'] | undefined
): EmailAttachment[] {
  const candidates: RawAttachmentInput[] = [];
  if (Array.isArray(bodyAttachments)) {
    candidates.push(...bodyAttachments);
  } else if (Array.isArray(rawImages)) {
    for (const img of rawImages) {
      if (img && img.dataBase64) {
        candidates.push({
          filename: img.name,
          contentType: img.type,
          dataBase64: img.dataBase64,
        });
      }
    }
  }

  const sanitized: EmailAttachment[] = [];
  let totalBytes = 0;

  for (const item of candidates.slice(0, MAX_CUSTOM_ORDER_IMAGES)) {
    const rawB64 = String(item?.dataBase64 || '')
      .replace(/^data:[^;]+;base64,/i, '')
      .replace(/\s+/g, '');
    if (!rawB64) continue;

    const mime = String(item?.contentType || item?.type || 'image/jpeg')
      .split(';')[0]
      .trim()
      .toLowerCase();
    if (!(ALLOWED_IMAGE_TYPES as readonly string[]).includes(mime)) continue;

    const buf = Buffer.from(rawB64, 'base64');
    if (buf.length === 0 || buf.length > MAX_EMAIL_ATTACHMENT_BYTES) continue;
    if (totalBytes + buf.length > MAX_TOTAL_ATTACHMENTS_BYTES) continue;

    totalBytes += buf.length;
    const ext = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg';
    const rawName = sanitizeText(item?.filename || item?.name || `reference-${sanitized.length + 1}.${ext}`, 120);
    sanitized.push({
      filename: rawName || `reference-${sanitized.length + 1}.${ext}`,
      contentType: mime,
      contentBase64: rawB64,
    });
  }

  return sanitized;
}

export function registerCustomOrdersRoutes(router: Router): void {
  // ─── Configuration (mail-only, zero-storage mode) ─────────────────────────
  router.get('/custom-orders/config', (_req: Request, res: Response) => {
    res.json({
      uploadMode: 'email-only',
      storageMode: 'none',
      deliveryTarget: KNOTSNCO_EMAIL,
      maxImages: MAX_CUSTOM_ORDER_IMAGES,
      maxImageBytes: MAX_CUSTOM_ORDER_IMAGE_BYTES,
      allowedTypes: [...ALLOWED_IMAGE_TYPES],
      emailConfigured: isEmailConfigured(),
      adminConfigured: false,
    });
  });

  // ─── Disabled server storage endpoints (images go straight to email) ──────
  router.post('/custom-orders/upload/token', (_req: Request, res: Response) => {
    res.status(410).json({
      error: 'storage_disabled',
      message: 'Reference images are attached directly via email and are not stored on the server.',
    });
  });

  router.post('/custom-orders/upload', (_req: Request, res: Response) => {
    res.status(410).json({
      error: 'storage_disabled',
      message: 'Reference images are attached directly via email and are not stored on the server.',
    });
  });

  router.get('/custom-orders/uploads/:name', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'File storage is disabled; images are sent by email only.' });
  });

  // ─── Email custom order + image attachments directly (zero persistence) ─────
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

      const emailAttachments = extractEmailAttachments(body.attachments, rawPayload.referenceImages);
      const normalized = normalizeCustomOrderPayload(rawPayload);
      const referenceNumber = generateCustomOrderReference();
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

      if (!isEmailConfigured()) {
        res.status(503).json({
          success: false,
          error: 'email_not_configured',
          deliveryMode: 'formsubmit',
          message: 'Server email transport is not configured. Use direct email form submission instead.',
        });
        return;
      }

      const notifications = await notifyCustomOrderSubmitted(request, emailAttachments);
      if (!notifications.team.sent) {
        res.status(502).json({
          success: false,
          error: 'email_delivery_failed',
          message:
            notifications.team.error ||
            'Could not deliver your custom order email right now. Please try WhatsApp (+91 87804 06864).',
        });
        return;
      }

      res.status(201).json({
        success: true,
        referenceNumber: request.referenceNumber,
        customRequestId: request.customRequestId,
        createdAt: request.createdAt,
        summary: toPublicCustomOrderSummary(request),
        emailSent: true,
        teamEmailSent: notifications.team.sent,
        customerEmailSent: notifications.customer.sent,
        attachmentCount: emailAttachments.length,
        storageMode: 'none',
      });
    } catch (error: any) {
      console.error('[CustomOrders] Email dispatch error:', error);
      res.status(500).json({
        success: false,
        error: 'server_error',
        message: 'Something went wrong while sending your custom order email. Please try again.',
      });
    }
  });

  // ─── Email B2B / Bulk inquiry directly to knotsnco101@gmail.com (zero storage)
  router.post('/b2b-inquiry', async (req: Request, res: Response) => {
    try {
      const forwarded = String(req.header('x-forwarded-for') || '').split(',')[0].trim();
      const clientKey = `b2b:${forwarded || req.ip || 'unknown'}`;
      if (isRateLimited(clientKey, 20)) {
        res.status(429).json({
          success: false,
          error: 'too_many_requests',
          message: 'Too many requests received. Please try again shortly.',
        });
        return;
      }

      const name = sanitizeText(req.body?.name, 120);
      const email = sanitizeText(req.body?.email, 160).toLowerCase();
      const company = sanitizeText(req.body?.company, 160);
      const phone = sanitizeText(req.body?.phone, 40);
      const occasion = sanitizeText(req.body?.occasion, 120) || 'Corporate & Bulk Gifting';
      const quantity = sanitizeText(req.body?.quantity, 80);
      const details = sanitizeMultiline(req.body?.details, 2000);
      const source = sanitizeText(req.body?.source, 120);

      if (!name || !company || !isValidEmail(email)) {
        res.status(400).json({
          success: false,
          error: 'validation_failed',
          message: 'Please provide your name, valid work email, and company name.',
        });
        return;
      }

      if (!isEmailConfigured()) {
        res.status(503).json({
          success: false,
          error: 'email_not_configured',
          deliveryMode: 'formsubmit',
          message: 'Server email transport is not configured.',
        });
        return;
      }

      const result = await notifyB2BInquirySubmitted({
        name,
        email,
        phone,
        company,
        occasion,
        quantity,
        details,
        source,
      });

      if (!result.team.sent) {
        res.status(502).json({
          success: false,
          error: 'email_delivery_failed',
          message: result.team.error || 'Could not deliver inquiry email.',
        });
        return;
      }

      res.status(200).json({
        success: true,
        emailSent: true,
        storageMode: 'none',
      });
    } catch (error: any) {
      console.error('[B2B] Email dispatch error:', error);
      res.status(500).json({
        success: false,
        error: 'server_error',
        message: 'Something went wrong while sending your bulk quote email.',
      });
    }
  });
}
