export const KNOTSNCO_EMAIL = 'knotsnco101@gmail.com';
export const KNOTSNCO_WHATSAPP_DIGITS = '918780406864';
export const KNOTSNCO_WHATSAPP_DISPLAY = '+91 87804 06864';
export const KNOTSNCO_PHONE_DISPLAY = '87804 06864';

export function buildWhatsAppUrl(
  message = "Hi Knotsnco team! I have an inquiry.",
  phoneDigits = KNOTSNCO_WHATSAPP_DIGITS
): string {
  return `https://wa.me/${phoneDigits}?text=${encodeURIComponent(message)}`;
}
