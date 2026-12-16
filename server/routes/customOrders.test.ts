import express from 'express';
import type { Server } from 'node:http';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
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

beforeAll(async () => {
  const app = express();
  app.use(express.json());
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

afterAll(async () => {
  delete process.env.CUSTOM_ORDERS_ADMIN_TOKEN;
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

describe('POST /api/custom-orders', () => {
  it('creates a request and returns a unique reference in PENDING_REVIEW', async () => {
    const res = await fetch(`${baseUrl}/custom-orders`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ payload: validPayload() }),
    });
    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.referenceNumber).toMatch(/^KCO-\d{8}-[A-Z0-9]{5}$/);
    expect(body.summary.status).toBe('PENDING_REVIEW');
    expect(body.emailSent).toBe(false); // no provider configured in tests
  });

  it('rejects an invalid payload with a 400 and field errors', async () => {
    const res = await fetch(`${baseUrl}/custom-orders`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ payload: validPayload({ customer: { ...validPayload().customer, email: 'bad' } }) }),
    });
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toBe('validation_failed');
    expect(body.errors['customer.email']).toBeTruthy();
  });

  it('returns the original reference for a repeated clientSubmissionId (duplicate protection)', async () => {
    const submissionId = `sub-${Math.random().toString(36).slice(2)}`;
    const first = await fetch(`${baseUrl}/custom-orders`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ payload: validPayload(), clientSubmissionId: submissionId }),
    }).then((r) => r.json());

    const second = await fetch(`${baseUrl}/custom-orders`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ payload: validPayload(), clientSubmissionId: submissionId }),
    }).then((r) => r.json());

    expect(second.duplicate).toBe(true);
    expect(second.referenceNumber).toBe(first.referenceNumber);
  });
});

describe('GET /api/custom-orders/:reference (public, safe)', () => {
  it('returns only a non-sensitive summary', async () => {
    const created = await fetch(`${baseUrl}/custom-orders`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ payload: validPayload() }),
    }).then((r) => r.json());

    const res = await fetch(`${baseUrl}/custom-orders/${created.referenceNumber}`);
    expect(res.status).toBe(200);
    const summary = await res.json();
    expect(summary.referenceNumber).toBe(created.referenceNumber);
    expect(summary).not.toHaveProperty('customer');
    expect(summary).not.toHaveProperty('referenceImages');
    expect(JSON.stringify(summary)).not.toContain('aarav@example.com');
  });

  it('404s for an unknown reference', async () => {
    const res = await fetch(`${baseUrl}/custom-orders/KCO-19700101-ZZZZZ`);
    expect(res.status).toBe(404);
  });
});

describe('admin endpoints are token protected', () => {
  it('returns 503 when no admin token is configured', async () => {
    const res = await fetch(`${baseUrl}/custom-orders/admin/requests`);
    expect(res.status).toBe(503);
  });

  it('returns 401 for a wrong token and 200 for the correct token', async () => {
    process.env.CUSTOM_ORDERS_ADMIN_TOKEN = 'super-secret-token';

    const unauthorized = await fetch(`${baseUrl}/custom-orders/admin/requests`, {
      headers: { 'x-admin-token': 'wrong' },
    });
    expect(unauthorized.status).toBe(401);

    const authorized = await fetch(`${baseUrl}/custom-orders/admin/requests`, {
      headers: { 'x-admin-token': 'super-secret-token' },
    });
    expect(authorized.status).toBe(200);
    const body = await authorized.json();
    expect(Array.isArray(body.requests)).toBe(true);
  });

  it('supports status + note updates through the admin endpoint', async () => {
    process.env.CUSTOM_ORDERS_ADMIN_TOKEN = 'super-secret-token';

    const created = await fetch(`${baseUrl}/custom-orders`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ payload: validPayload() }),
    }).then((r) => r.json());

    const res = await fetch(`${baseUrl}/custom-orders/admin/requests/${created.referenceNumber}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-admin-token': 'super-secret-token' },
      body: JSON.stringify({ status: 'UNDER_REVIEW', note: 'Reviewed', author: 'admin' }),
    });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.request.status).toBe('UNDER_REVIEW');
    expect(body.request.internalNotes.at(-1).note).toBe('Reviewed');
  });
});

describe('GET /api/custom-orders/config', () => {
  it('reports the upload + integration configuration', async () => {
    const res = await fetch(`${baseUrl}/custom-orders/config`);
    expect(res.status).toBe(200);
    const config = await res.json();
    expect(config.maxImages).toBe(5);
    expect(config.maxImageBytes).toBe(10 * 1024 * 1024);
    expect(config.allowedTypes).toContain('image/jpeg');
  });
});
