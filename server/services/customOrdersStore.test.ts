import { describe, it, expect, beforeEach } from 'vitest';
import { CustomOrdersStore } from './customOrdersStore';
import type { CustomOrderRequest } from '../../shared/customOrders';

function makeRequest(overrides: Partial<CustomOrderRequest> = {}): CustomOrderRequest {
  const now = new Date().toISOString();
  return {
    customRequestId: crypto.randomUUID(),
    referenceNumber: `KCO-TEST-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
    status: 'PENDING_REVIEW',
    createdAt: now,
    updatedAt: now,
    internalNotes: [],
    statusHistory: [{ status: 'PENDING_REVIEW', at: now }],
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

let store: CustomOrdersStore;

beforeEach(() => {
  store = new CustomOrdersStore();
});

describe('CustomOrdersStore — persistence', () => {
  it('saves and retrieves a request by reference', async () => {
    const request = makeRequest();
    await store.saveRequest(request);
    const found = await store.getByReference(request.referenceNumber);
    expect(found?.referenceNumber).toBe(request.referenceNumber);
    expect(found?.customer.email).toBe('aarav@example.com');
  });

  it('returns null for an unknown reference', async () => {
    expect(await store.getByReference('KCO-NOPE-00000')).toBeNull();
  });

  it('lists requests newest first', async () => {
    const older = makeRequest({ createdAt: '2026-01-01T00:00:00.000Z' });
    const newer = makeRequest({ createdAt: '2026-06-01T00:00:00.000Z' });
    await store.saveRequest(older);
    await store.saveRequest(newer);
    const list = await store.listRequests();
    const olderIdx = list.findIndex((r) => r.referenceNumber === older.referenceNumber);
    const newerIdx = list.findIndex((r) => r.referenceNumber === newer.referenceNumber);
    expect(newerIdx).toBeLessThan(olderIdx);
  });

  it('persists across store instances via the file fallback', async () => {
    const request = makeRequest();
    await store.saveRequest(request);
    const freshStore = new CustomOrdersStore();
    const found = await freshStore.getByReference(request.referenceNumber);
    expect(found?.referenceNumber).toBe(request.referenceNumber);
  });
});

describe('CustomOrdersStore — duplicate-submission protection', () => {
  it('reports the first submission id as new', async () => {
    const result = await store.claimSubmission('submission-1', 'KCO-REF-11111');
    expect(result).toEqual({ referenceNumber: 'KCO-REF-11111', duplicate: false });
  });

  it('reports a repeated submission id as a duplicate with the original reference', async () => {
    await store.claimSubmission('submission-2', 'KCO-REF-22222');
    const second = await store.claimSubmission('submission-2', 'KCO-REF-99999');
    expect(second.duplicate).toBe(true);
    expect(second.referenceNumber).toBe('KCO-REF-22222');
  });

  it('resolves a stored submission reference', async () => {
    await store.claimSubmission('submission-3', 'KCO-REF-33333');
    expect(await store.getSubmissionReference('submission-3')).toBe('KCO-REF-33333');
  });

  it('ignores empty submission ids', async () => {
    expect(await store.claimSubmission('', 'KCO-REF-44444')).toEqual({
      referenceNumber: 'KCO-REF-44444',
      duplicate: false,
    });
    expect(await store.getSubmissionReference('')).toBeNull();
  });
});

describe('CustomOrdersStore — admin operations', () => {
  it('updates the status and appends to status history once', async () => {
    const request = makeRequest();
    await store.saveRequest(request);

    const updated = await store.updateStatus(request.referenceNumber, 'UNDER_REVIEW', 'admin@knotsnco');
    expect(updated?.status).toBe('UNDER_REVIEW');
    expect(updated?.statusHistory.at(-1)?.status).toBe('UNDER_REVIEW');

    const historyLen = updated!.statusHistory.length;
    const again = await store.updateStatus(request.referenceNumber, 'UNDER_REVIEW');
    expect(again?.statusHistory.length).toBe(historyLen);
  });

  it('returns null when updating an unknown reference', async () => {
    expect(await store.updateStatus('KCO-NOPE-00000', 'UNDER_REVIEW')).toBeNull();
  });

  it('appends an internal note', async () => {
    const request = makeRequest();
    await store.saveRequest(request);
    const updated = await store.addNote(request.referenceNumber, 'Called the customer', 'admin@knotsnco');
    expect(updated?.internalNotes.at(-1)?.note).toBe('Called the customer');
  });
});
