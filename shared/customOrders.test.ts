import { describe, it, expect } from 'vitest';
import {
  MAX_CUSTOM_ORDER_IMAGES,
  MAX_CUSTOM_ORDER_IMAGE_BYTES,
  MAX_QUANTITY,
  validateCustomOrderPayload,
  validateImageMeta,
  normalizeCustomOrderPayload,
  generateCustomOrderReference,
  isValidEmail,
  isValidIndianMobile,
  isValidIndianPin,
  isValidIsoDate,
  toPublicCustomOrderSummary,
  toCustomOrderAdminListItem,
  type CustomOrderPayload,
  type CustomOrderRequest,
} from './customOrders';

/** Builds a fully valid payload; individual tests override one field to isolate failures. */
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

describe('validateCustomOrderPayload — required fields', () => {
  it('accepts a fully valid payload', () => {
    expect(validateCustomOrderPayload(validPayload())).toEqual({ valid: true, errors: {} });
  });

  it('rejects a missing customer name', () => {
    const result = validateCustomOrderPayload(
      validPayload({ customer: { ...validPayload().customer, name: '' } })
    );
    expect(result.valid).toBe(false);
    expect(result.errors['customer.name']).toBeTruthy();
  });

  it('rejects an invalid email', () => {
    const result = validateCustomOrderPayload(
      validPayload({ customer: { ...validPayload().customer, email: 'not-an-email' } })
    );
    expect(result.errors['customer.email']).toBeTruthy();
  });

  it('rejects an invalid Indian mobile', () => {
    const result = validateCustomOrderPayload(
      validPayload({ customer: { ...validPayload().customer, phone: '12345' } })
    );
    expect(result.errors['customer.phone']).toBeTruthy();
  });

  it('rejects an invalid PIN code', () => {
    const result = validateCustomOrderPayload(
      validPayload({ customer: { ...validPayload().customer, pinCode: '01234' } })
    );
    expect(result.errors['customer.pinCode']).toBeTruthy();
  });

  it('rejects an invalid product type when provided', () => {
    const result = validateCustomOrderPayload(validPayload({ productCategory: 'Invalid Category' }));
    expect(result.errors.productCategory).toBeTruthy();
  });

  it('requires a custom category when "Something Else" is chosen', () => {
    const result = validateCustomOrderPayload(
      validPayload({ productCategory: 'Something Else', customCategory: '' })
    );
    expect(result.errors.customCategory).toBeTruthy();
  });

  it('accepts a simplified payload with only optional idea fields skipped', () => {
    const result = validateCustomOrderPayload(
      validPayload({
        productCategory: '',
        productDescription: '',
        preferredSize: '',
        preferredStyle: '',
        budgetRange: '',
        requiredBy: '',
        colours: [],
      })
    );
    expect(result.valid).toBe(true);
    expect(result.errors).toEqual({});
  });

  it('rejects an unsupported size value', () => {
    const result = validateCustomOrderPayload(validPayload({ preferredSize: 'Extra Large' }));
    expect(result.errors.preferredSize).toBeTruthy();
  });

  it('accepts exact simplified sizes Small, Medium, and Big', () => {
    for (const s of ['Small', 'Medium', 'Big']) {
      expect(validateCustomOrderPayload(validPayload({ preferredSize: s })).errors.preferredSize).toBeUndefined();
    }
  });

  it('accepts exact simplified budget ranges and rejects unsupported values', () => {
    for (const b of ['₹0–₹500', '₹500–₹1,000', '₹1,000–₹1,500', '₹1,500–₹2,000', '₹2,000+']) {
      expect(validateCustomOrderPayload(validPayload({ budgetRange: b })).errors.budgetRange).toBeUndefined();
    }
    expect(validateCustomOrderPayload(validPayload({ budgetRange: 'Below ₹300' })).errors.budgetRange).toBeTruthy();
  });

  it('rejects a missing consent', () => {
    const result = validateCustomOrderPayload(validPayload({ consent: false }));
    expect(result.errors.consent).toBeTruthy();
  });

  it('rejects an invalid timeline enum when provided', () => {
    const result = validateCustomOrderPayload(validPayload({ requiredBy: 'Someday' }));
    expect(result.errors.requiredBy).toBeTruthy();
  });
});

describe('validateCustomOrderPayload — quantity bounds', () => {
  it.each([0, -1, 51, 100, 2.5, NaN])('rejects invalid quantity %s', (q) => {
    const result = validateCustomOrderPayload(validPayload({ quantity: q as number }));
    expect(result.errors.quantity).toBeTruthy();
  });

  it.each([1, 25, MAX_QUANTITY])('accepts valid quantity %s', (q) => {
    expect(validateCustomOrderPayload(validPayload({ quantity: q })).errors.quantity).toBeUndefined();
  });
});

describe('validateCustomOrderPayload — timeline dates', () => {
  it('allows skipping the required date', () => {
    const result = validateCustomOrderPayload(
      validPayload({ requiredBy: '', requiredByDate: '' })
    );
    expect(result.errors.requiredByDate).toBeUndefined();
  });

  it('rejects an invalid date format', () => {
    const result = validateCustomOrderPayload(
      validPayload({ requiredBy: 'Specific Date', requiredByDate: '31-02-2026' })
    );
    expect(result.errors.requiredByDate).toBeTruthy();
  });

  it('rejects a roll-over date like 2026-02-31', () => {
    const result = validateCustomOrderPayload(
      validPayload({ requiredBy: 'Specific Date', requiredByDate: '2026-02-31' })
    );
    expect(result.errors.requiredByDate).toBeTruthy();
  });

  it('rejects a past date', () => {
    const result = validateCustomOrderPayload(
      validPayload({ requiredBy: 'Specific Date', requiredByDate: '2000-01-01' })
    );
    expect(result.errors.requiredByDate).toBeTruthy();
  });

  it('accepts a future date', () => {
    const future = new Date();
    future.setDate(future.getDate() + 30);
    const iso = future.toISOString().slice(0, 10);
    const result = validateCustomOrderPayload(
      validPayload({ requiredBy: 'Specific Date', requiredByDate: iso })
    );
    expect(result.errors.requiredByDate).toBeUndefined();
  });
});

describe('validateCustomOrderPayload — images and colours', () => {
  it('rejects more than the max number of images', () => {
    const images = Array.from({ length: MAX_CUSTOM_ORDER_IMAGES + 1 }, (_, i) => ({
      url: `https://blob.example.com/${i}.jpg`,
      name: `${i}.jpg`,
      size: 1000,
      type: 'image/jpeg',
    }));
    const result = validateCustomOrderPayload(validPayload({ referenceImages: images }));
    expect(result.errors.referenceImages).toBeTruthy();
  });

  it('rejects an image missing a url', () => {
    const result = validateCustomOrderPayload(
      validPayload({ referenceImages: [{ url: '', name: 'a.jpg', size: 1, type: 'image/jpeg' }] })
    );
    expect(result.errors.referenceImages).toBeTruthy();
  });

  it('rejects unknown colour values', () => {
    const result = validateCustomOrderPayload(validPayload({ colours: ['Neon Green'] }));
    expect(result.errors.colours).toBeTruthy();
  });

  it('accepts known colour values', () => {
    const result = validateCustomOrderPayload(validPayload({ colours: ['Pink', 'Blue'] }));
    expect(result.errors.colours).toBeUndefined();
  });
});

describe('validateCustomOrderPayload — malformed input', () => {
  it('returns a form-level error for null payloads', () => {
    const result = validateCustomOrderPayload(null);
    expect(result.valid).toBe(false);
    expect(result.errors._form).toBeTruthy();
  });
});

describe('validateImageMeta — file upload rules', () => {
  it('accepts a valid JPG', () => {
    expect(validateImageMeta({ name: 'a.jpg', type: 'image/jpeg', size: 1024 })).toBeNull();
  });
  it('accepts a valid PNG', () => {
    expect(validateImageMeta({ name: 'a.png', type: 'image/png', size: 1024 })).toBeNull();
  });
  it('accepts a valid WEBP', () => {
    expect(validateImageMeta({ name: 'a.webp', type: 'image/webp', size: 1024 })).toBeNull();
  });
  it('rejects an unsupported type', () => {
    expect(validateImageMeta({ name: 'a.pdf', type: 'application/pdf', size: 1024 })).toBeTruthy();
  });
  it('rejects a file larger than 10 MB', () => {
    expect(
      validateImageMeta({ name: 'a.jpg', type: 'image/jpeg', size: MAX_CUSTOM_ORDER_IMAGE_BYTES + 1 })
    ).toBeTruthy();
  });
  it('rejects an empty file', () => {
    expect(validateImageMeta({ name: 'a.jpg', type: 'image/jpeg', size: 0 })).toBeTruthy();
  });
  it('falls back to the extension when the MIME type is missing', () => {
    expect(validateImageMeta({ name: 'a.png', size: 1024 })).toBeNull();
    expect(validateImageMeta({ name: 'a.txt', size: 1024 })).toBeTruthy();
  });
});

describe('contact format helpers', () => {
  it('validates emails', () => {
    expect(isValidEmail('a@b.co')).toBe(true);
    expect(isValidEmail('a@b')).toBe(false);
  });
  it('validates Indian mobiles incl. +91 prefix', () => {
    expect(isValidIndianMobile('9876543210')).toBe(true);
    expect(isValidIndianMobile('+91 9876543210')).toBe(true);
    expect(isValidIndianMobile('5876543210')).toBe(false);
  });
  it('validates Indian PIN codes', () => {
    expect(isValidIndianPin('411001')).toBe(true);
    expect(isValidIndianPin('012345')).toBe(false);
  });
  it('validates ISO dates', () => {
    expect(isValidIsoDate('2026-12-31')).toBe(true);
    expect(isValidIsoDate('2026-02-31')).toBe(false);
  });
});

describe('generateCustomOrderReference', () => {
  it('matches the KCO-YYYYMMDD-XXXXX format', () => {
    const ref = generateCustomOrderReference(new Date('2026-03-04T10:00:00Z'));
    expect(ref).toMatch(/^KCO-20260304-[A-Z0-9]{5}$/);
  });
  it('produces unique references', () => {
    const refs = new Set(Array.from({ length: 200 }, () => generateCustomOrderReference()));
    expect(refs.size).toBe(200);
  });
});

describe('normalizeCustomOrderPayload', () => {
  it('lowercases emails and normalizes the phone number', () => {
    const normalized = normalizeCustomOrderPayload(
      validPayload({
        customer: { ...validPayload().customer, email: 'AARAV@Example.COM', phone: '+91 98765 43210' },
      })
    );
    expect(normalized.customer.email).toBe('aarav@example.com');
    expect(normalized.customer.phone).toBe('9876543210');
  });

  it('clears measurements when no dimensions are given', () => {
    const normalized = normalizeCustomOrderPayload(
      validPayload({ measurements: { unit: 'cm', height: '', width: '' } })
    );
    expect(normalized.measurements).toBeNull();
  });

  it('keeps valid measurements', () => {
    const normalized = normalizeCustomOrderPayload(
      validPayload({ measurements: { unit: 'in', height: '12', width: '4' } })
    );
    expect(normalized.measurements).toEqual({ unit: 'in', height: '12', width: '4', depth: undefined });
  });

  it('clamps the quantity into the allowed range', () => {
    expect(normalizeCustomOrderPayload(validPayload({ quantity: 999 })).quantity).toBe(MAX_QUANTITY);
    expect(normalizeCustomOrderPayload(validPayload({ quantity: 0 })).quantity).toBe(1);
  });
});

describe('public/admin projections', () => {
  const request = {
    ...validPayload(),
    customRequestId: 'id-1',
    referenceNumber: 'KCO-20260304-ABCDE',
    status: 'PENDING_REVIEW',
    createdAt: '2026-03-04T10:00:00.000Z',
    updatedAt: '2026-03-04T10:00:00.000Z',
    internalNotes: [],
    statusHistory: [],
  } as CustomOrderRequest;

  it('never exposes contact details in the public summary', () => {
    const summary = toPublicCustomOrderSummary(request);
    expect(summary).not.toHaveProperty('customer');
    expect(summary).not.toHaveProperty('email');
    expect(summary).not.toHaveProperty('referenceImages');
    expect(summary.referenceNumber).toBe('KCO-20260304-ABCDE');
  });

  it('builds an admin list item with the image count', () => {
    const item = toCustomOrderAdminListItem(request);
    expect(item.imageCount).toBe(0);
    expect(item.customerName).toBe('Aarav Sharma');
  });
});
