import {
  MAX_CUSTOM_ORDER_IMAGES,
  MAX_CUSTOM_ORDER_IMAGE_BYTES,
  ALLOWED_IMAGE_TYPES,
  generateCustomOrderReference,
  validateImageMeta,
  type CustomOrderImageRef,
  type CustomOrderPayload,
  type CustomOrderPublicSummary,
  type CustomOrderStatus,
  type CustomOrderAdminListItem,
  type CustomOrderRequest,
} from '../../shared/customOrders';
import { KNOTSNCO_EMAIL, KNOTSNCO_WHATSAPP_DISPLAY } from '../../shared/contact';

export type UploadMode = 'email-only' | 'blob' | 'server';

export interface UploadConfig {
  uploadMode: UploadMode;
  storageMode?: 'none';
  deliveryTarget?: string;
  maxImages: number;
  maxImageBytes: number;
  allowedTypes: string[];
  emailConfigured: boolean;
  adminConfigured: boolean;
}

const FALLBACK_CONFIG: UploadConfig = {
  uploadMode: 'email-only',
  storageMode: 'none',
  deliveryTarget: KNOTSNCO_EMAIL,
  maxImages: MAX_CUSTOM_ORDER_IMAGES,
  maxImageBytes: MAX_CUSTOM_ORDER_IMAGE_BYTES,
  allowedTypes: [...ALLOWED_IMAGE_TYPES],
  emailConfigured: false,
  adminConfigured: false,
};

let cachedConfig: UploadConfig | null = null;

export async function fetchUploadConfig(force = false): Promise<UploadConfig> {
  if (cachedConfig && !force) return cachedConfig;
  try {
    const res = await fetch('/api/custom-orders/config');
    if (!res.ok) throw new Error('config_unavailable');
    const data = (await res.json()) as UploadConfig;
    cachedConfig = { ...FALLBACK_CONFIG, ...data };
    return cachedConfig;
  } catch {
    return FALLBACK_CONFIG;
  }
}

const EMAIL_SAFE_BYTES = 550 * 1024;

/**
 * Downscales large mobile/camera photos in browser memory so up to 5 reference
 * images stay comfortably within email & serverless payload limits without saving anything.
 */
async function prepareImageForEmailAttachment(file: File): Promise<File> {
  if (
    file.size <= EMAIL_SAFE_BYTES ||
    typeof document === 'undefined' ||
    typeof createImageBitmap === 'undefined'
  ) {
    return file;
  }

  try {
    const bitmap = await createImageBitmap(file);
    const maxDim = 1280;
    const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      bitmap.close?.();
      return file;
    }
    ctx.drawImage(bitmap, 0, 0, width, height);
    bitmap.close?.();

    const targetType = file.type === 'image/webp' ? 'image/webp' : 'image/jpeg';
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, targetType, 0.8));
    if (!blob || blob.size === 0 || blob.size >= file.size) {
      return file;
    }
    const baseName = (file.name || 'reference').replace(/\.[^.]+$/, '');
    const ext = targetType === 'image/webp' ? 'webp' : 'jpg';
    return new File([blob], `${baseName}.${ext}`, { type: targetType });
  } catch {
    return file;
  }
}

async function fileToBase64(file: File): Promise<string> {
  if (typeof FileReader !== 'undefined') {
    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = typeof reader.result === 'string' ? reader.result : '';
        const comma = result.indexOf(',');
        resolve(comma >= 0 ? result.slice(comma + 1) : result);
      };
      reader.onerror = () => reject(new Error('Could not read selected image.'));
      reader.readAsDataURL(file);
    });
  }
  const buf = await file.arrayBuffer();
  const bytes = new Uint8Array(buf);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToFile(base64: string, filename: string, mimeType: string): File | null {
  try {
    const clean = base64.replace(/^data:[^;]+;base64,/i, '').replace(/\s+/g, '');
    const binary = atob(clean);
    const len = binary.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new File([bytes], filename, { type: mimeType || 'image/jpeg' });
  } catch {
    return null;
  }
}

/**
 * Prepares one reference image strictly in browser memory for direct email attachment.
 * Zero bytes are uploaded to or persisted in Redis, Vercel Blob, or filesystem.
 */
export async function uploadReferenceImage(
  file: File,
  onProgress?: (percent: number) => void
): Promise<CustomOrderImageRef> {
  const metaError = validateImageMeta({ name: file.name, type: file.type, size: file.size });
  if (metaError) {
    throw new Error(metaError);
  }

  onProgress?.(25);
  const optimizedFile = await prepareImageForEmailAttachment(file);
  onProgress?.(65);
  const dataBase64 = await fileToBase64(optimizedFile);
  onProgress?.(95);

  const previewUrl =
    typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function'
      ? URL.createObjectURL(optimizedFile)
      : `data:${optimizedFile.type || 'image/jpeg'};base64,${dataBase64}`;

  onProgress?.(100);
  return {
    url: previewUrl,
    name: optimizedFile.name,
    size: optimizedFile.size,
    type: optimizedFile.type || 'image/jpeg',
    dataBase64,
    file: optimizedFile,
  };
}

export interface SubmitResult {
  success: boolean;
  referenceNumber: string;
  customRequestId: string;
  createdAt: string;
  summary: CustomOrderPublicSummary;
  emailSent?: boolean;
  duplicate?: boolean;
}

export class CustomOrderValidationError extends Error {
  errors: Record<string, string>;
  constructor(errors: Record<string, string>) {
    super('validation_failed');
    this.name = 'CustomOrderValidationError';
    this.errors = errors;
  }
}

async function submitCustomOrderViaFormSubmit(
  payload: CustomOrderPayload,
  referenceNumber: string
): Promise<SubmitResult> {
  const formData = new FormData();
  const categoryLabel = payload.customCategory || payload.productCategory;

  formData.append(
    '_subject',
    `New Custom Order (${referenceNumber}) — ${categoryLabel} — ${payload.customer.name}`
  );
  formData.append('_template', 'table');
  formData.append('_captcha', 'false');
  formData.append('_replyto', payload.customer.email);

  formData.append('Reference Number', referenceNumber);
  formData.append('Customer Name', payload.customer.name);
  formData.append('email', payload.customer.email);
  formData.append('Mobile Number', payload.customer.phone);
  formData.append(
    'Location',
    `${payload.customer.city}, ${payload.customer.state} - ${payload.customer.pinCode}`
  );
  if (payload.customer.contactPreference) {
    formData.append('Contact Preference', payload.customer.contactPreference);
  }
  formData.append('Product Type', categoryLabel);
  formData.append('Description', payload.productDescription);
  formData.append('Preferred Size', payload.preferredSize);
  if (payload.preferredSize === 'Custom Size' && payload.measurements) {
    const dims = [
      payload.measurements.height,
      payload.measurements.width,
      payload.measurements.depth,
    ]
      .filter(Boolean)
      .join(' x ');
    if (dims) formData.append('Measurements', `${dims} ${payload.measurements.unit}`);
  }
  formData.append('Quantity', String(payload.quantity));
  if (payload.quantityNotes) formData.append('Quantity Notes', payload.quantityNotes);
  formData.append(
    'Colours',
    payload.colours?.length ? payload.colours.join(', ') : 'No preference'
  );
  if (payload.colourDescription) formData.append('Colour Details', payload.colourDescription);
  formData.append('Preferred Style', payload.preferredStyle);
  formData.append('Budget Range', payload.budgetRange);
  formData.append(
    'Required By',
    payload.requiredByDate ? `${payload.requiredBy} (${payload.requiredByDate})` : payload.requiredBy
  );
  if (payload.occasion) {
    formData.append(
      'Occasion',
      payload.occasionDate ? `${payload.occasion} (${payload.occasionDate})` : payload.occasion
    );
  }
  if (payload.recipient) formData.append('Recipient', payload.recipient);
  if (payload.personalisation) formData.append('Personalisation', payload.personalisation);
  if (payload.referenceNote) formData.append('Reference Image Notes', payload.referenceNote);
  if (payload.additionalRequirements) {
    formData.append('Additional Requirements', payload.additionalRequirements);
  }

  let attachedCount = 0;
  payload.referenceImages.forEach((img, idx) => {
    const file =
      img.file ||
      (img.dataBase64 ? base64ToFile(img.dataBase64, img.name, img.type) : null);
    if (file) {
      attachedCount += 1;
      formData.append(`attachment_${attachedCount}`, file, img.name || `reference-${idx + 1}.jpg`);
    }
  });
  formData.append('Attached Images Count', String(attachedCount));

  const res = await fetch(`https://formsubmit.co/ajax/${KNOTSNCO_EMAIL}`, {
    method: 'POST',
    headers: { Accept: 'application/json' },
    body: formData,
  });

  const result = (await res.json().catch(() => ({}))) as {
    success?: string | boolean;
    message?: string;
  };

  if (!res.ok || (result.success !== true && result.success !== 'true')) {
    throw new Error(
      result.message ||
        `We could not send your request email to ${KNOTSNCO_EMAIL}. Please chat with us on WhatsApp (${KNOTSNCO_WHATSAPP_DISPLAY}).`
    );
  }

  const createdAt = new Date().toISOString();
  const requestId =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `kco-${Date.now()}`;

  return {
    success: true,
    referenceNumber,
    customRequestId: requestId,
    createdAt,
    emailSent: true,
    summary: {
      referenceNumber,
      status: 'PENDING_REVIEW',
      createdAt,
      productCategory: categoryLabel,
      quantity: payload.quantity,
      budgetRange: payload.budgetRange,
      requiredBy: payload.requiredBy,
    },
  };
}

export async function submitCustomOrder(
  payload: CustomOrderPayload,
  clientSubmissionId: string
): Promise<SubmitResult> {
  const cleanPayload: CustomOrderPayload = {
    ...payload,
    referenceImages: payload.referenceImages.map((img) => ({
      url: img.name,
      name: img.name,
      size: img.size,
      type: img.type,
    })),
  };

  const attachments = payload.referenceImages
    .filter((img) => Boolean(img.dataBase64))
    .map((img) => ({
      filename: img.name,
      contentType: img.type || 'image/jpeg',
      dataBase64: img.dataBase64!,
    }));

  const config = await fetchUploadConfig(true);
  if (config.emailConfigured) {
    const res = await fetch('/api/custom-orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        payload: cleanPayload,
        attachments,
        clientSubmissionId,
      }),
    });

    const data = await res.json().catch(() => ({}));

    if (res.status === 400 && data?.error === 'validation_failed') {
      throw new CustomOrderValidationError(data.errors || {});
    }

    if (res.ok && data?.success) {
      return data as SubmitResult;
    }

    if (res.status !== 503 || data?.deliveryMode !== 'formsubmit') {
      throw new Error(
        data?.message || data?.error || 'We could not send your custom order request right now.'
      );
    }
  }

  return submitCustomOrderViaFormSubmit(payload, generateCustomOrderReference());
}

export interface B2BInquiryInput {
  name: string;
  email: string;
  phone?: string;
  company: string;
  occasion: string;
  quantity?: string;
  details?: string;
  source: string;
}

export async function submitB2BInquiry(input: B2BInquiryInput): Promise<void> {
  const config = await fetchUploadConfig(true);
  if (config.emailConfigured) {
    const res = await fetch('/api/b2b-inquiry', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data?.success) {
      return;
    }
    if (res.status !== 503 || data?.deliveryMode !== 'formsubmit') {
      throw new Error(
        data?.message || data?.error || `Failed to send quote request to ${KNOTSNCO_EMAIL}.`
      );
    }
  }

  const res = await fetch(`https://formsubmit.co/ajax/${KNOTSNCO_EMAIL}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      _subject: `New Corporate / Bulk Gifting Quote: ${input.company} (${input.name})`,
      _template: 'table',
      _captcha: 'false',
      _replyto: input.email,
      'Client Name': input.name,
      'Work Email': input.email,
      'Phone / WhatsApp': input.phone || 'Not provided',
      'Company / Brand': input.company,
      'Occasion / Type': input.occasion,
      'Approx. Quantity': input.quantity || 'Flexible',
      'Gifting Requirements': input.details || 'General inquiry',
      'Submitted At': new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }),
      Source: input.source,
    }),
  });

  const result = (await res.json().catch(() => ({}))) as {
    success?: string | boolean;
    message?: string;
  };
  if (!res.ok || (result.success !== true && result.success !== 'true')) {
    throw new Error(
      result.message ||
        `Unable to send email to ${KNOTSNCO_EMAIL}. Please reach us on WhatsApp (${KNOTSNCO_WHATSAPP_DISPLAY}).`
    );
  }
}

export async function fetchCustomOrderSummary(): Promise<CustomOrderPublicSummary | null> {
  return null;
}

// Legacy exports kept type-compatible if referenced elsewhere
export type { CustomOrderStatus, CustomOrderAdminListItem, CustomOrderRequest };
export async function adminListCustomOrders(): Promise<CustomOrderAdminListItem[]> {
  return [];
}
export async function adminGetCustomOrder(): Promise<CustomOrderRequest | null> {
  return null;
}
export async function adminUpdateCustomOrder(): Promise<CustomOrderRequest | null> {
  return null;
}
