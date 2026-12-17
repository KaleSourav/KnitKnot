import type { Server } from 'node:http';
import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';

const hasPriorOrdersMock = vi.fn();

vi.mock('./services/shopifyAdmin', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./services/shopifyAdmin')>();
  return {
    ...actual,
    shopifyCustomerHasPriorOrders: (...args: unknown[]) => hasPriorOrdersMock(...args),
  };
});

vi.mock('./db', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./db')>();
  return {
    ...actual,
    db: {
      ...actual.db,
      hasCustomerOrderedBefore: vi.fn().mockResolvedValue(false),
      saveNewsletterSubscriber: vi.fn(async (email: string) => ({ email, alreadySubscribed: false })),
      saveOrder: vi.fn(async (o: any) => o),
    },
  };
});

let server: Server;
let baseUrl: string;

beforeAll(async () => {
  process.env.MOCK_RAZORPAY = '1';
  const { default: app } = await import('./app');
  await new Promise<void>((resolve) => {
    server = app.listen(0, () => resolve());
  });
  const address = server.address();
  const port = typeof address === 'object' && address ? address.port : 0;
  baseUrl = `http://127.0.0.1:${port}/api`;
});

afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

describe('Shopify checkout first-time 10% recognition', () => {
  it('recognizes a brand-new customer at checkout and unlocks WELCOME10 (10% off)', async () => {
    hasPriorOrdersMock.mockResolvedValueOnce(false);

    const res = await fetch(`${baseUrl}/checkout/validate-promo`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        promoCode: 'WELCOME10',
        email: 'firsttimer@example.com',
        phone: '9876500001',
        subtotal: 1000,
      }),
    });

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.eligible).toBe(true);
    expect(body.isReturningCustomer).toBe(false);
    expect(body.summary.discountCode).toBe('WELCOME10');
    expect(body.summary.discountPercent).toBe(10);
    expect(body.summary.discountAmount).toBe(100);
    expect(hasPriorOrdersMock).toHaveBeenCalledWith('firsttimer@example.com', '9876500001');
  });

  it('blocks WELCOME10 when Shopify reports a prior order for email or phone (once per customer)', async () => {
    hasPriorOrdersMock.mockResolvedValueOnce(true);

    const res = await fetch(`${baseUrl}/checkout/validate-promo`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        promoCode: 'WELCOME10',
        email: 'different-email@example.com',
        phone: '9876543210',
        subtotal: 1000,
      }),
    });

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.eligible).toBe(false);
    expect(body.isReturningCustomer).toBe(true);
    expect(body.summary.discountAmount).toBe(0);
    expect(body.summary.discountCode).toBeNull();
  });

  it('checks Shopify before unlocking WELCOME10 in the welcome email popup', async () => {
    hasPriorOrdersMock.mockResolvedValueOnce(true);

    const res = await fetch(`${baseUrl}/newsletter/subscribe`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'repeatbuyer@example.com' }),
    });

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.eligible).toBe(false);
    expect(body.isReturningCustomer).toBe(true);
    expect(body.promoCode).toBeNull();
  });

  it('enforces mandatory email + 10-digit phone and Shopify non-returning check inside create-order', async () => {
    hasPriorOrdersMock.mockResolvedValueOnce(true);

    const res = await fetch(`${baseUrl}/checkout/create-order`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        items: [{ variantId: 'gid://shopify/ProductVariant/1', title: 'Crochet Lily', unitPrice: 800, quantity: 1 }],
        promoCode: 'WELCOME10',
        customer: { name: 'Repeat Buyer', email: 'repeat@example.com', phone: '9876543210' },
        shippingAddress: { address1: '12 Bloom St', city: 'Surat', state: 'Gujarat', zip: '395007' },
      }),
    });

    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toContain('only valid for first-time customers');
  });
});
