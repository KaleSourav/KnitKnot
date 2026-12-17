/**
 * Shared Knotsnco Custom Order Request contract.
 *
 * Used by BOTH the React storefront (src/**) and the Vercel serverless backend
 * (server/**) so option lists, limits and validation never drift apart.
 *
 * A custom order request is an ENQUIRY only — no payment is taken here.
 */

export const MAX_CUSTOM_ORDER_IMAGES = 5;
export const MAX_CUSTOM_ORDER_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB
export const MIN_DESCRIPTION_LENGTH = 20;
export const MAX_DESCRIPTION_LENGTH = 2000;
export const MAX_QUANTITY = 50;

export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export const ALLOWED_IMAGE_EXTENSIONS = ['jpg', 'jpeg', 'png', 'webp'] as const;

export const CUSTOM_ORDER_STATUSES = [
  'PENDING_REVIEW',
  'UNDER_REVIEW',
  'NEEDS_CLARIFICATION',
  'QUOTATION_SENT',
  'CUSTOMER_APPROVED',
  'REJECTED',
  'CANCELLED',
  'CONVERTED_TO_ORDER',
] as const;
export type CustomOrderStatus = (typeof CUSTOM_ORDER_STATUSES)[number];

export const CUSTOM_ORDER_STATUS_LABELS: Record<CustomOrderStatus, string> = {
  PENDING_REVIEW: 'Pending review',
  UNDER_REVIEW: 'Under review',
  NEEDS_CLARIFICATION: 'Needs clarification',
  QUOTATION_SENT: 'Quotation sent',
  CUSTOMER_APPROVED: 'Customer approved',
  REJECTED: 'Not feasible',
  CANCELLED: 'Cancelled',
  CONVERTED_TO_ORDER: 'Converted to order',
};

export interface SelectOption {
  value: string;
  label: string;
}

export const PRODUCT_CATEGORIES: SelectOption[] = [
  { value: 'Crochet Bouquet', label: 'Crochet Bouquet' },
  { value: 'Custom Plushie / Amigurumi', label: 'Custom Plushie / Amigurumi' },
  { value: 'Crochet Flowers', label: 'Crochet Flowers' },
  { value: 'Keychain or Bag Charm', label: 'Keychain or Bag Charm' },
  { value: 'Customised Bag', label: 'Customised Bag' },
  { value: 'Flower Pot', label: 'Flower Pot' },
  { value: 'Home Décor', label: 'Home Décor' },
  { value: 'Crochet Accessories', label: 'Crochet Accessories' },
  { value: 'Personalised Gift', label: 'Personalised Gift' },
  { value: 'Something Else', label: 'Something Else' },
];

export const RECIPIENT_OPTIONS: SelectOption[] = [
  { value: 'Myself', label: 'Myself' },
  { value: 'A friend', label: 'A friend' },
  { value: 'Partner', label: 'Partner' },
  { value: 'Family member', label: 'Family member' },
  { value: 'Birthday gift', label: 'Birthday gift' },
  { value: 'Anniversary gift', label: 'Anniversary gift' },
  { value: 'Wedding gift', label: 'Wedding gift' },
  { value: 'Other special occasion', label: 'Other special occasion' },
];

export const OCCASION_OPTIONS: SelectOption[] = [
  { value: 'Birthday', label: 'Birthday' },
  { value: "Valentine's Day", label: "Valentine's Day" },
  { value: 'Anniversary', label: 'Anniversary' },
  { value: 'Wedding', label: 'Wedding' },
  { value: 'Graduation', label: 'Graduation' },
  { value: 'Baby Shower', label: 'Baby Shower' },
  { value: 'Festival', label: 'Festival' },
  { value: 'Just Because', label: 'Just Because' },
  { value: 'Other', label: 'Other' },
];

export const SIZE_OPTIONS: SelectOption[] = [
  { value: 'Mini', label: 'Mini' },
  { value: 'Small', label: 'Small' },
  { value: 'Medium', label: 'Medium' },
  { value: 'Large', label: 'Large' },
  { value: 'Extra Large', label: 'Extra Large' },
  { value: 'Custom Size', label: 'Custom Size' },
  { value: 'Not Sure Yet', label: 'Not Sure Yet' },
];

export interface ColourOption extends SelectOption {
  hex: string;
}

export const COLOUR_OPTIONS: ColourOption[] = [
  { value: 'Pink', label: 'Pink', hex: '#F4A7BB' },
  { value: 'Burgundy / Maroon', label: 'Burgundy / Maroon', hex: '#811B2B' },
  { value: 'Red', label: 'Red', hex: '#D2312B' },
  { value: 'White', label: 'White', hex: '#FFFFFF' },
  { value: 'Cream', label: 'Cream', hex: '#FFF5CC' },
  { value: 'Yellow', label: 'Yellow', hex: '#F5D76E' },
  { value: 'Purple', label: 'Purple', hex: '#8E5FB0' },
  { value: 'Lavender', label: 'Lavender', hex: '#C9B6E4' },
  { value: 'Blue', label: 'Blue', hex: '#6FA8DC' },
  { value: 'Green', label: 'Green', hex: '#79B473' },
  { value: 'Brown', label: 'Brown', hex: '#8B5E3C' },
  { value: 'Pastel Mix', label: 'Pastel Mix', hex: '#E7D5F0' },
  { value: 'Custom Colour Combination', label: 'Custom Colour Combination', hex: '#C9A227' },
  { value: 'No Preference', label: 'No Preference', hex: '#DDD3C4' },
];

export const STYLE_OPTIONS: SelectOption[] = [
  { value: 'Cute and Playful', label: 'Cute and Playful' },
  { value: 'Minimal', label: 'Minimal' },
  { value: 'Realistic', label: 'Realistic' },
  { value: 'Pastel Aesthetic', label: 'Pastel Aesthetic' },
  { value: 'Bold and Colourful', label: 'Bold and Colourful' },
  { value: 'Elegant', label: 'Elegant' },
  { value: 'Vintage', label: 'Vintage' },
  { value: 'Similar to My Reference Image', label: 'Similar to My Reference Image' },
  { value: 'No Specific Preference', label: 'No Specific Preference' },
];

export const BUDGET_RANGES: SelectOption[] = [
  { value: 'Below ₹300', label: 'Below ₹300' },
  { value: '₹300–₹500', label: '₹300–₹500' },
  { value: '₹500–₹1,000', label: '₹500–₹1,000' },
  { value: '₹1,000–₹1,500', label: '₹1,000–₹1,500' },
  { value: '₹1,500–₹2,500', label: '₹1,500–₹2,500' },
  { value: '₹2,500–₹5,000', label: '₹2,500–₹5,000' },
  { value: 'Above ₹5,000', label: 'Above ₹5,000' },
  { value: 'I need your recommendation', label: 'I need your recommendation' },
];

export const TIMELINE_OPTIONS: SelectOption[] = [
  { value: 'No Rush', label: 'No Rush' },
  { value: 'Within 2 Weeks', label: 'Within 2 Weeks' },
  { value: 'Within 1 Month', label: 'Within 1 Month' },
  { value: 'Within 2 Months', label: 'Within 2 Months' },
  { value: 'Specific Date', label: 'Specific Date' },
];

export interface CustomOrderImageRef {
  url: string;
  name: string;
  size: number;
  type: string;
  dataBase64?: string;
  file?: File;
}

export interface CustomOrderMeasurements {
  unit: 'cm' | 'in';
  height?: string;
  width?: string;
  depth?: string;
}

export interface CustomOrderContact {
  name: string;
  email: string;
  phone: string;
  city: string;
  state: string;
  pinCode: string;
  contactPreference?: string;
}

export interface CustomOrderPayload {
  productCategory: string;
  customCategory?: string;
  productDescription: string;
  referenceImages: CustomOrderImageRef[];
  referenceNote?: string;
  recipient?: string;
  occasion?: string;
  occasionDate?: string;
  personalisation?: string;
  preferredSize: string;
  measurements?: CustomOrderMeasurements | null;
  quantity: number;
  quantityNotes?: string;
  colours: string[];
  colourDescription?: string;
  preferredStyle: string;
  budgetRange: string;
  requiredBy: string;
  requiredByDate?: string;
  additionalRequirements?: string;
  customer: CustomOrderContact;
  consent: boolean;
}

export interface CustomOrderInternalNote {
  note: string;
  author?: string;
  createdAt: string;
}

export interface CustomOrderRequest extends CustomOrderPayload {
  customRequestId: string;
  referenceNumber: string;
  status: CustomOrderStatus;
  createdAt: string;
  updatedAt: string;
  internalNotes: CustomOrderInternalNote[];
  statusHistory: Array<{ status: CustomOrderStatus; at: string }>;
}

/** Public (non-sensitive) projection returned for customer-facing lookups. */
export interface CustomOrderPublicSummary {
  referenceNumber: string;
  status: CustomOrderStatus;
  createdAt: string;
  productCategory: string;
  quantity: number;
  budgetRange: string;
  requiredBy: string;
}

/** Lightweight row used by the internal admin review list. */
export interface CustomOrderAdminListItem {
  referenceNumber: string;
  status: CustomOrderStatus;
  createdAt: string;
  customerName: string;
  productCategory: string;
  budgetRange: string;
  requiredBy: string;
  imageCount: number;
  imageUrls: string[];
}

// ─── Validation helpers ──────────────────────────────────────────────────────

export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function isValidEmail(value: string): boolean {
  return EMAIL_PATTERN.test((value || '').trim());
}

/** Indian mobile: 10 digits starting 6-9, optionally prefixed with +91 / 0. */
export function isValidIndianMobile(value: string): boolean {
  const digits = (value || '').replace(/\D/g, '');
  const national = digits.length > 10 ? digits.slice(-10) : digits;
  if (national.length !== 10) return false;
  return /^[6-9]\d{9}$/.test(national);
}

export function normalizeIndianMobile(value: string): string {
  const digits = (value || '').replace(/\D/g, '');
  return digits.length > 10 ? digits.slice(-10) : digits;
}

/** Indian PIN code: exactly 6 digits, first digit non-zero. */
export function isValidIndianPin(value: string): boolean {
  return /^[1-9]\d{5}$/.test((value || '').trim());
}

export function isValidIsoDate(value: string): boolean {
  const raw = (value || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) return false;
  const parsed = new Date(`${raw}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return false;
  // Reject roll-over dates like 2026-02-31
  return parsed.toISOString().slice(0, 10) === raw;
}

/**
 * Validates a single uploaded reference image by type + size.
 * Shared by the browser (pre-flight) and the server (authoritative).
 * Returns a friendly message, or null when the file is acceptable.
 */
export function validateImageMeta(meta: {
  name?: string;
  type?: string;
  size?: number;
}): string | null {
  const type = (meta?.type || '').toLowerCase().trim();
  const name = (meta?.name || '').toLowerCase().trim();
  const ext = name.includes('.') ? name.slice(name.lastIndexOf('.') + 1) : '';

  const typeAllowed = type
    ? (ALLOWED_IMAGE_TYPES as readonly string[]).includes(type)
    : (ALLOWED_IMAGE_EXTENSIONS as readonly string[]).includes(ext);

  if (!typeAllowed) {
    return 'Please upload JPG, PNG or WEBP images only.';
  }

  const size = Number(meta?.size);
  if (!Number.isFinite(size) || size <= 0) {
    return 'This file appears to be empty or unreadable.';
  }
  if (size > MAX_CUSTOM_ORDER_IMAGE_BYTES) {
    return `Each image must be ${MAX_CUSTOM_ORDER_IMAGE_BYTES / (1024 * 1024)} MB or smaller.`;
  }
  return null;
}

/** Maps a stored request to the lightweight admin review row. */
export function toCustomOrderAdminListItem(
  req: CustomOrderRequest
): CustomOrderAdminListItem {
  return {
    referenceNumber: req.referenceNumber,
    status: req.status,
    createdAt: req.createdAt,
    customerName: req.customer?.name || '',
    productCategory: req.customCategory || req.productCategory,
    budgetRange: req.budgetRange,
    requiredBy: req.requiredBy,
    imageCount: Array.isArray(req.referenceImages) ? req.referenceImages.length : 0,
    imageUrls: (req.referenceImages || []).map((img) => img.url).filter(Boolean),
  };
}

/** Collapses whitespace and caps length. Always returns a trimmed string. */
export function sanitizeText(input: unknown, maxLength = MAX_DESCRIPTION_LENGTH): string {
  if (input === null || input === undefined) return '';
  const str = String(input).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, ' ');
  const collapsed = str.replace(/\s+/g, ' ').trim();
  return collapsed.length > maxLength ? collapsed.slice(0, maxLength) : collapsed;
}

/** Same as sanitizeText but preserves intentional line breaks (for descriptions). */
export function sanitizeMultiline(input: unknown, maxLength = MAX_DESCRIPTION_LENGTH): string {
  if (input === null || input === undefined) return '';
  const str = String(input).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, ' ');
  const cleaned = str
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((line) => line.replace(/[ \t]+/g, ' ').trim())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  return cleaned.length > maxLength ? cleaned.slice(0, maxLength) : cleaned;
}

export function generateCustomOrderReference(date: Date = new Date()): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  const random = Math.random().toString(36).slice(2, 7).toUpperCase();
  return `KCO-${y}${m}${d}-${random}`;
}

export interface CustomOrderValidationResult {
  valid: boolean;
  errors: Record<string, string>;
}

const categoryValues = new Set(PRODUCT_CATEGORIES.map((o) => o.value));
const sizeValues = new Set(SIZE_OPTIONS.map((o) => o.value));
const styleValues = new Set(STYLE_OPTIONS.map((o) => o.value));
const budgetValues = new Set(BUDGET_RANGES.map((o) => o.value));
const timelineValues = new Set(TIMELINE_OPTIONS.map((o) => o.value));
const colourValues = new Set(COLOUR_OPTIONS.map((o) => o.value));
const recipientValues = new Set(RECIPIENT_OPTIONS.map((o) => o.value));
const occasionValues = new Set(OCCASION_OPTIONS.map((o) => o.value));

/**
 * Authoritative validation of a custom order payload.
 * Returns a map of fieldPath -> friendly message. `valid` is true when empty.
 */
export function validateCustomOrderPayload(
  payload: Partial<CustomOrderPayload> | null | undefined
): CustomOrderValidationResult {
  const errors: Record<string, string> = {};
  if (!payload || typeof payload !== 'object') {
    return { valid: false, errors: { _form: 'Request body is missing or malformed.' } };
  }

  // Product category
  if (!payload.productCategory || !categoryValues.has(payload.productCategory)) {
    errors.productCategory = 'Please choose what you would like us to make.';
  } else if (
    payload.productCategory === 'Something Else' &&
    !sanitizeText(payload.customCategory, 120)
  ) {
    errors.customCategory = 'Please tell us what you would like us to create.';
  }

  // Description
  const description = sanitizeMultiline(payload.productDescription, MAX_DESCRIPTION_LENGTH);
  if (!description) {
    errors.productDescription = 'Please describe what exactly you would like us to make.';
  } else if (description.length < MIN_DESCRIPTION_LENGTH) {
    errors.productDescription = `Please add a little more detail (at least ${MIN_DESCRIPTION_LENGTH} characters).`;
  }

  // Images (references are uploaded separately; validate the metadata shape)
  const images = Array.isArray(payload.referenceImages) ? payload.referenceImages : [];
  if (images.length > MAX_CUSTOM_ORDER_IMAGES) {
    errors.referenceImages = `Please upload at most ${MAX_CUSTOM_ORDER_IMAGES} images.`;
  } else if (images.some((img) => !img || typeof img.url !== 'string' || !img.url.trim())) {
    errors.referenceImages = 'One of your uploaded images could not be verified. Please re-upload it.';
  }

  // Colours (optional, but values must be from the known list)
  const colours = Array.isArray(payload.colours) ? payload.colours : [];
  if (colours.some((c) => !colourValues.has(c))) {
    errors.colours = 'Please pick your colours from the available options.';
  }

  // Size
  if (!payload.preferredSize || !sizeValues.has(payload.preferredSize)) {
    errors.preferredSize = 'Please choose a preferred size.';
  }

  // Quantity
  const quantity = Number(payload.quantity);
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_QUANTITY) {
    errors.quantity = `Please enter a quantity between 1 and ${MAX_QUANTITY}.`;
  }

  // Style
  if (!payload.preferredStyle || !styleValues.has(payload.preferredStyle)) {
    errors.preferredStyle = 'Please choose a preferred design or style.';
  }

  // Budget (required)
  if (!payload.budgetRange || !budgetValues.has(payload.budgetRange)) {
    errors.budgetRange = 'Please select an approximate budget.';
  }

  // Timeline
  if (!payload.requiredBy || !timelineValues.has(payload.requiredBy)) {
    errors.requiredBy = 'Please tell us when you need it.';
  } else if (payload.requiredBy === 'Specific Date') {
    const date = (payload.requiredByDate || '').trim();
    if (!date) {
      errors.requiredByDate = 'Please choose your required date.';
    } else if (!isValidIsoDate(date)) {
      errors.requiredByDate = 'Please enter a valid date.';
    } else {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      if (new Date(`${date}T00:00:00`).getTime() < today.getTime()) {
        errors.requiredByDate = 'Please choose today or a future date.';
      }
    }
  }

  // Optional selects should still be valid values when provided
  if (payload.recipient && !recipientValues.has(payload.recipient)) {
    errors.recipient = 'Please pick a valid option.';
  }
  if (payload.occasion && !occasionValues.has(payload.occasion)) {
    errors.occasion = 'Please pick a valid occasion.';
  }
  if (payload.occasionDate && !isValidIsoDate(payload.occasionDate)) {
    errors.occasionDate = 'Please enter a valid date.';
  }

  // Customer contact
  const customer = (payload.customer || {}) as Partial<CustomOrderContact>;
  if (!sanitizeText(customer.name, 120)) {
    errors['customer.name'] = 'Please enter your full name.';
  }
  if (!isValidEmail(String(customer.email || ''))) {
    errors['customer.email'] = 'Please enter a valid email address.';
  }
  if (!isValidIndianMobile(String(customer.phone || ''))) {
    errors['customer.phone'] = 'Please enter a valid 10-digit Indian mobile number.';
  }
  if (!sanitizeText(customer.city, 80)) {
    errors['customer.city'] = 'Please enter your city.';
  }
  if (!sanitizeText(customer.state, 80)) {
    errors['customer.state'] = 'Please enter your state.';
  }
  if (!isValidIndianPin(String(customer.pinCode || ''))) {
    errors['customer.pinCode'] = 'Please enter a valid 6-digit PIN code.';
  }

  if (payload.consent !== true) {
    errors.consent = 'Please agree that we may contact you about this request.';
  }

  return { valid: Object.keys(errors).length === 0, errors };
}

/** Normalises + sanitises a raw payload into a safe, storable shape. */
export function normalizeCustomOrderPayload(payload: Partial<CustomOrderPayload>): CustomOrderPayload {
  const images = Array.isArray(payload.referenceImages) ? payload.referenceImages : [];
  const customer = (payload.customer || {}) as Partial<CustomOrderContact>;
  const measurements = payload.measurements;

  return {
    productCategory: sanitizeText(payload.productCategory, 80),
    customCategory: sanitizeText(payload.customCategory, 160) || undefined,
    productDescription: sanitizeMultiline(payload.productDescription, MAX_DESCRIPTION_LENGTH),
    referenceImages: images
      .filter((img) => img && typeof img.name === 'string' && img.name.trim())
      .slice(0, MAX_CUSTOM_ORDER_IMAGES)
      .map((img) => ({
        url: sanitizeText(img.url || img.name, 600),
        name: sanitizeText(img.name, 200),
        size: Number.isFinite(Number(img.size)) ? Math.max(0, Number(img.size)) : 0,
        type: sanitizeText(img.type, 80),
      })),
    referenceNote: sanitizeMultiline(payload.referenceNote, 600) || undefined,
    recipient: payload.recipient ? sanitizeText(payload.recipient, 80) : undefined,
    occasion: payload.occasion ? sanitizeText(payload.occasion, 80) : undefined,
    occasionDate: payload.occasionDate && isValidIsoDate(payload.occasionDate) ? payload.occasionDate : undefined,
    personalisation: sanitizeMultiline(payload.personalisation, 400) || undefined,
    preferredSize: sanitizeText(payload.preferredSize, 80),
    measurements:
      measurements && (measurements.height || measurements.width || measurements.depth)
        ? {
            unit: measurements.unit === 'in' ? 'in' : 'cm',
            height: sanitizeText(measurements.height, 40) || undefined,
            width: sanitizeText(measurements.width, 40) || undefined,
            depth: sanitizeText(measurements.depth, 40) || undefined,
          }
        : null,
    quantity: Math.min(MAX_QUANTITY, Math.max(1, Math.floor(Number(payload.quantity) || 1))),
    quantityNotes: sanitizeMultiline(payload.quantityNotes, 400) || undefined,
    colours: (Array.isArray(payload.colours) ? payload.colours : [])
      .filter((c) => colourValues.has(c))
      .slice(0, COLOUR_OPTIONS.length),
    colourDescription: sanitizeMultiline(payload.colourDescription, 400) || undefined,
    preferredStyle: sanitizeText(payload.preferredStyle, 80),
    budgetRange: sanitizeText(payload.budgetRange, 80),
    requiredBy: sanitizeText(payload.requiredBy, 80),
    requiredByDate: payload.requiredByDate && isValidIsoDate(payload.requiredByDate) ? payload.requiredByDate : undefined,
    additionalRequirements: sanitizeMultiline(payload.additionalRequirements, 800) || undefined,
    customer: {
      name: sanitizeText(customer.name, 120),
      email: sanitizeText(customer.email, 160).toLowerCase(),
      phone: normalizeIndianMobile(String(customer.phone || '')),
      city: sanitizeText(customer.city, 80),
      state: sanitizeText(customer.state, 80),
      pinCode: sanitizeText(customer.pinCode, 10),
      contactPreference: sanitizeText(customer.contactPreference, 200) || undefined,
    },
    consent: payload.consent === true,
  };
}

export function toPublicCustomOrderSummary(req: CustomOrderRequest): CustomOrderPublicSummary {
  return {
    referenceNumber: req.referenceNumber,
    status: req.status,
    createdAt: req.createdAt,
    productCategory: req.customCategory || req.productCategory,
    quantity: req.quantity,
    budgetRange: req.budgetRange,
    requiredBy: req.requiredBy,
  };
}
