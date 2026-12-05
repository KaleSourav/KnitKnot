const LS_HAS_ORDERED = 'knotsnco_has_ordered';
const LS_ORDERED_EMAILS = 'knotsnco_ordered_emails';
const LS_ORDERED_PHONES = 'knotsnco_ordered_phones';

function normalizeEmail(email?: string | null): string {
  return (email || '').trim().toLowerCase();
}

function normalizePhone(phone?: string | null): string {
  const digits = (phone || '').replace(/\D/g, '');
  return digits.length >= 10 ? digits.slice(-10) : '';
}

function readList(key: string): string[] {
  try {
    const raw = localStorage.getItem(key);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function hasCompletedOrderBefore(email?: string | null, phone?: string | null): boolean {
  if (typeof window === 'undefined') return false;
  try {
    if (localStorage.getItem(LS_HAS_ORDERED) === 'true') return true;
    const normEmail = normalizeEmail(email);
    if (normEmail && readList(LS_ORDERED_EMAILS).includes(normEmail)) {
      return true;
    }
    const normPhone = normalizePhone(phone);
    if (normPhone && readList(LS_ORDERED_PHONES).includes(normPhone)) {
      return true;
    }
  } catch {}
  return false;
}

export function recordCompletedOrder(details?: {
  email?: string | null;
  phone?: string | null;
  markDeviceOrdered?: boolean;
}): void {
  if (typeof window === 'undefined') return;
  try {
    if (details?.markDeviceOrdered !== false) {
      localStorage.setItem(LS_HAS_ORDERED, 'true');
    }
    const normEmail = normalizeEmail(details?.email);
    if (normEmail) {
      const existing = readList(LS_ORDERED_EMAILS);
      if (!existing.includes(normEmail)) {
        localStorage.setItem(LS_ORDERED_EMAILS, JSON.stringify([...existing, normEmail].slice(-20)));
      }
    }
    const normPhone = normalizePhone(details?.phone);
    if (normPhone) {
      const existing = readList(LS_ORDERED_PHONES);
      if (!existing.includes(normPhone)) {
        localStorage.setItem(LS_ORDERED_PHONES, JSON.stringify([...existing, normPhone].slice(-20)));
      }
    }
  } catch {}
}
