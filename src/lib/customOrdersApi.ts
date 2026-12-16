import {
  MAX_CUSTOM_ORDER_IMAGES,
  MAX_CUSTOM_ORDER_IMAGE_BYTES,
  ALLOWED_IMAGE_TYPES,
  type CustomOrderImageRef,
  type CustomOrderPayload,
  type CustomOrderPublicSummary,
  type CustomOrderStatus,
  type CustomOrderAdminListItem,
  type CustomOrderRequest,
} from '../../shared/customOrders';

export type UploadMode = 'blob' | 'server';

export interface UploadConfig {
  uploadMode: UploadMode;
  maxImages: number;
  maxImageBytes: number;
  allowedTypes: string[];
  emailConfigured: boolean;
  adminConfigured: boolean;
}

const FALLBACK_CONFIG: UploadConfig = {
  uploadMode: 'server',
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
  } catch {
    cachedConfig = FALLBACK_CONFIG;
  }
  return cachedConfig;
}

function extensionFor(file: File): string {
  const ext = (file.name.split('.').pop() || '').toLowerCase();
  if (['jpg', 'jpeg', 'png', 'webp'].includes(ext)) return ext;
  if (file.type === 'image/png') return 'png';
  if (file.type === 'image/webp') return 'webp';
  return 'jpg';
}

/**
 * Uploads one reference image and returns its durable reference shape.
 * - `blob`  → direct browser → Vercel Blob upload (supports full 10 MB).
 * - `server` → multipart-free raw POST with real progress events.
 */
export async function uploadReferenceImage(
  file: File,
  onProgress?: (percent: number) => void
): Promise<CustomOrderImageRef> {
  const config = await fetchUploadConfig();

  if (config.uploadMode === 'blob') {
    const { upload } = await import('@vercel/blob/client');
    const pathname = `custom-order-references/${crypto.randomUUID()}.${extensionFor(file)}`;
    const result = await upload(pathname, file, {
      access: 'public',
      handleUploadUrl: '/api/custom-orders/upload/token',
      onUploadProgress: (event) => onProgress?.(Math.round(event.percentage)),
    });
    onProgress?.(100);
    return { url: result.url, name: file.name, size: file.size, type: file.type };
  }

  return new Promise<CustomOrderImageRef>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/custom-orders/upload');
    xhr.setRequestHeader('Content-Type', file.type || 'application/octet-stream');
    xhr.setRequestHeader('x-file-name', encodeURIComponent(file.name));

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) {
        onProgress?.(Math.round((event.loaded / event.total) * 100));
      }
    };
    xhr.onload = () => {
      let payload: any = {};
      try {
        payload = JSON.parse(xhr.responseText || '{}');
      } catch {
        payload = {};
      }
      if (xhr.status >= 200 && xhr.status < 300 && payload?.url) {
        onProgress?.(100);
        resolve({
          url: payload.url,
          name: payload.name || file.name,
          size: payload.size || file.size,
          type: payload.type || file.type,
        });
      } else {
        reject(new Error(payload?.error || 'Upload failed. Please try again.'));
      }
    };
    xhr.onerror = () => reject(new Error('Network error while uploading. Please check your connection.'));
    xhr.send(file);
  });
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

export async function submitCustomOrder(
  payload: CustomOrderPayload,
  clientSubmissionId: string
): Promise<SubmitResult> {
  const res = await fetch('/api/custom-orders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ payload, clientSubmissionId }),
  });

  const data = await res.json().catch(() => ({}));

  if (res.status === 400 && data?.error === 'validation_failed') {
    throw new CustomOrderValidationError(data.errors || {});
  }
  if (!res.ok || !data?.success) {
    throw new Error(data?.message || data?.error || 'We could not submit your request right now.');
  }
  return data as SubmitResult;
}

export async function fetchCustomOrderSummary(reference: string): Promise<CustomOrderPublicSummary | null> {
  try {
    const res = await fetch(`/api/custom-orders/${encodeURIComponent(reference)}`);
    if (!res.ok) return null;
    return (await res.json()) as CustomOrderPublicSummary;
  } catch {
    return null;
  }
}

// ─── Admin (token protected) ─────────────────────────────────────────────────

async function adminFetch(path: string, token: string, init?: RequestInit) {
  const res = await fetch(path, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      'x-admin-token': token,
      ...(init?.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error || 'Request failed.');
  return data;
}

export async function adminListCustomOrders(token: string): Promise<CustomOrderAdminListItem[]> {
  const data = await adminFetch('/api/custom-orders/admin/requests', token);
  return data.requests as CustomOrderAdminListItem[];
}

export async function adminGetCustomOrder(token: string, reference: string): Promise<CustomOrderRequest> {
  const data = await adminFetch(
    `/api/custom-orders/admin/requests/${encodeURIComponent(reference)}`,
    token
  );
  return data.request as CustomOrderRequest;
}

export async function adminUpdateCustomOrder(
  token: string,
  reference: string,
  update: { status?: CustomOrderStatus; note?: string; author?: string }
): Promise<CustomOrderRequest> {
  const data = await adminFetch(
    `/api/custom-orders/admin/requests/${encodeURIComponent(reference)}`,
    token,
    { method: 'POST', body: JSON.stringify(update) }
  );
  return data.request as CustomOrderRequest;
}
