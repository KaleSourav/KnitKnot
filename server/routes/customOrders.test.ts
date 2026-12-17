import express from 'express';
import type { Server } from 'node:http';
import { describe, it, expect, beforeAll, afterAll, afterEach, vi } from 'vitest';
import { registerCustomOrdersRoutes } from './customOrders';
import type { CustomOrderPayload } from '../../shared/customOrders';

function validPayload(overrides: Partial<CustomOrderPayload> = {}): CustomOrderPayload {
  return {
    productCategory: 'Crochet Bouquet',
    productDescription: 'A bouquet of pastel crochet roses for my mother.',
    referenceImages: [],
    preferredSize: 'Medium',
    quantity: 1,
    colours: ['Pink'],
    preferredStyle: 'Pastel Aesthetic',
    budgetRange: '₹500–₹1,000',
    requiredBy: 'Within 2 Weeks',
    customer: {
      name: 'Aarav Sharma',
      email: 'aarav@example.com',
      phone: '9876543210',
      city: 'Pune',
      state: 'Maharashtra',
      pinCode: '411001',
    },
    consent: true,
    ...overrides,
  };
}

let server: Server;
let baseUrl: string;
const originalFetch = globalThis.fetch;

beforeAll(async () => {
  const app = express();
  app.use(express.json({ limit: '6mb' }));
  const router = express.Router();
  registerCustomOrdersRoutes(router);
  app.use('/api', router);
  await new Promise<void>((resolve) => {
    server = app.listen(0, () => resolve());
  });
  const address = server.address();
  const port = typeof address === 'object' && address ? address.port : 0;
  baseUrl = `http://127.0.0.1:${port}/api`;
});

afterEach(() => {
  delete process.env.RESEND_API_KEY;
  delete process.env.CUSTOM_ORDER_FROM_EMAIL;
  delete process.env.CUSTOM_ORDER_NOTIFY_EMAIL;
  delete process.env.GMAIL_APP_PASSWORD;
  globalThis.fetch = originalFetch;
});

afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

describe('GET /api/custom-orders/config', () => {
  it('reports mail-only, zero-storage configuration targeting knotsnco101@gmail.com', async () => {
    const res = await fetch(`${baseUrl}/custom-orders/config`);
    expect(res.status).toBe(200);
    const config = await res.json();
    expect(config.uploadMode).toBe('email-only');
    expect(config.storageMode).toBe('none');
    expect(config.deliveryTarget).toBe('knotsnco101@gmail.com');
    expect(config.maxImages).toBe(5);
    expect(config.maxImageBytes).toBe(10 * 1024 * 1024);
    expect(config.allowedTypes).toContain('image/jpeg');
  });
});

describe('Server upload endpoints are disabled (mail-only, zero storage)', () => {
  it('returns 410 on /custom-orders/upload so images are never saved on server or Redis', async () => {
    const res = await fetch(`${baseUrl}/custom-orders/upload`, { method: 'POST' });
    expect(res.status).toBe(410);
    const body = await res.json();
    expect(body.error).toBe('storage_disabled');
  });
});

describe('POST /api/custom-orders (mail-only delivery)', () => {
  it('rejects an invalid payload with 400 and field errors', async () => {
    const res = await fetch(`${baseUrl}/custom-orders`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        payload: validPayload({ customer: { ...validPayload().customer, email: 'bad' } }),
      }),
    });
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toBe('validation_failed');
    expect(body.errors['customer.email']).toBeTruthy();
  });

  it('signals formsubmit fallback with 503 when server mail provider is unconfigured', async () => {
    const res = await fetch(`${baseUrl}/custom-orders`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ payload: validPayload() }),
    });
    expect(res.status).toBe(503);
    const body = await res.json();
    expect(body.error).toBe('email_not_configured');
    expect(body.deliveryMode).toBe('formsubmit');
  });

  it('emails custom order details and attached images directly to knotsnco101@gmail.com without storing anything', async () => {
    process.env.RESEND_API_KEY = 're_test_key';
    process.env.CUSTOM_ORDER_FROM_EMAIL = 'Knotsnco <orders@knotsnco.com>';

    const capturedEmails: Array<{ to: string[]; subject: string; attachments?: any[] }> = [];
    globalThis.fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url === 'https://api.resend.com/emails') {
        const parsed = JSON.parse(String(init?.body || '{}'));
        capturedEmails.push(parsed);
        return new Response(JSON.stringify({ id: 'email_123' }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        });
      }
      return originalFetch(input, init);
    }) as typeof fetch;

    const samplePngBase64 = Buffer.from('fake-image-bytes').toString('base64');
    const res = await originalFetch(`${baseUrl}/custom-orders`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        payload: validPayload({
          referenceImages: [{ url: 'inspo.png', name: 'inspo.png', size: 16, type: 'image/png' }],
        }),
        attachments: [
          {
            filename: 'inspo.png',
            contentType: 'image/png',
            dataBase64: samplePngBase64,
          },
        ],
      }),
    });

    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.referenceNumber).toMatch(/^KCO-\d{8}-[A-Z0-9]{5}$/);
    expect(body.emailSent).toBe(true);
    expect(body.attachmentCount).toBe(1);
    expect(body.storageMode).toBe('none');

    // First email goes to knotsnco101@gmail.com WITH the image attachment; second goes to customer
    expect(capturedEmails).toHaveLength(2);
    expect(capturedEmails[0].to).toEqual(['knotsnco101@gmail.com']);
    expect(capturedEmails[0].attachments).toHaveLength(1);
    expect(capturedEmails[0].attachments?.[0]?.filename).toBe('inspo.png');
    expect(capturedEmails[0].attachments?.[0]?.content).toBe(samplePngBase64);
    expect(capturedEmails[1].to).toEqual(['aarav@example.com']);
  });
});

describe('POST /api/b2b-inquiry', () => {
  it('emails B2B quote requests directly to knotsnco101@gmail.com', async () => {
    process.env.RESEND_API_KEY = 're_test_key';
    process.env.CUSTOM_ORDER_FROM_EMAIL = 'Knotsnco <orders@knotsnco.com>';

    const capturedEmails: Array<{ to: string[]; subject: string }> = [];
    globalThis.fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url === 'https://api.resend.com/emails') {
        capturedEmails.push(JSON.parse(String(init?.body || '{}')));
        return new Response(JSON.stringify({ id: 'b2b_123' }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        });
      }
      return originalFetch(input, init);
    }) as typeof fetch;

    const res = await originalFetch(`${baseUrl}/b2b-inquiry`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        name: 'Riya Kapoor',
        email: 'riya@acme.co',
        phone: '9876543210',
        company: 'Acme Studio',
        occasion: 'Corporate Event Favors',
        quantity: '50-100',
        details: 'Need custom yellow tulip favours',
        source: 'Test',
      }),
    });

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.storageMode).toBe('none');
    expect(capturedEmails).toHaveLength(1);
    expect(capturedEmails[0].to).toEqual(['knotsnco101@gmail.com']);
    expect(capturedEmails[0].subject).toContain('Acme Studio');
  });
});
