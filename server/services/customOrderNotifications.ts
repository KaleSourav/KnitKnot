import type { CustomOrderRequest } from '../../shared/customOrders';

/**
 * Custom-order email notifications.
 *
 * No email provider is bundled with this project. This module implements the
 * notification interface behind a single function and activates real delivery
 * ONLY when credentials are configured — no invented providers, no fake sends.
 *
 * Required environment variables to enable delivery (Resend HTTP API):
 *   RESEND_API_KEY          – Resend API key (https://resend.com)
 *   CUSTOM_ORDER_FROM_EMAIL – verified sender, e.g. "Knotsnco <hello@knotsnco.com>"
 *   CUSTOM_ORDER_NOTIFY_EMAIL – internal inbox that receives new requests (optional)
 *
 * When these are absent, sends are skipped and reported as `{ sent: false }`.
 * A failed email NEVER affects the stored request.
 */
export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
}

export interface EmailSendResult {
  sent: boolean;
  provider: 'resend' | 'none';
  skippedReason?: string;
  error?: string;
}

export function isEmailConfigured(): boolean {
  return Boolean((process.env.RESEND_API_KEY || '').trim() && (process.env.CUSTOM_ORDER_FROM_EMAIL || '').trim());
}

export async function sendEmail(message: EmailMessage): Promise<EmailSendResult> {
  const apiKey = (process.env.RESEND_API_KEY || '').trim();
  const from = (process.env.CUSTOM_ORDER_FROM_EMAIL || '').trim();

  if (!apiKey || !from) {
    return {
      sent: false,
      provider: 'none',
      skippedReason: 'Email provider not configured (set RESEND_API_KEY and CUSTOM_ORDER_FROM_EMAIL).',
    };
  }

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to: [message.to],
        subject: message.subject,
        text: message.text,
      }),
    });

    if (!res.ok) {
      const body = await res.text().catch(() => '');
      return { sent: false, provider: 'resend', error: `HTTP ${res.status}: ${body.slice(0, 300)}` };
    }
    return { sent: true, provider: 'resend' };
  } catch (err: any) {
    return { sent: false, provider: 'resend', error: err?.message || 'send_failed' };
  }
}

function buildCustomerBody(req: CustomOrderRequest): string {
  return [
    'Thank you for sharing your custom crochet idea with Knotsnco.',
    '',
    'Your request has been successfully submitted.',
    '',
    'Our team will review your details and contact you to discuss the design, availability, pricing and timeline.',
    '',
    `Your request reference: ${req.referenceNumber}`,
    '',
    `Product: ${req.customCategory || req.productCategory}`,
    `Quantity: ${req.quantity}`,
    `Budget preference: ${req.budgetRange}`,
    `Required by: ${req.requiredBy}`,
    '',
    'We are excited to see what we can create together!',
    '',
    '— Team Knotsnco',
  ].join('\n');
}

function buildTeamBody(req: CustomOrderRequest): string {
  return [
    'A new custom order request was submitted.',
    '',
    `Reference: ${req.referenceNumber}`,
    `Submitted: ${req.createdAt}`,
    `Customer: ${req.customer.name} <${req.customer.email}> · ${req.customer.phone}`,
    `Location: ${req.customer.city}, ${req.customer.state} — ${req.customer.pinCode}`,
    '',
    `Product: ${req.customCategory || req.productCategory}`,
    `Quantity: ${req.quantity}`,
    `Size: ${req.preferredSize}`,
    `Colours: ${(req.colours || []).join(', ') || 'No preference stated'}`,
    `Style: ${req.preferredStyle}`,
    `Budget: ${req.budgetRange}`,
    `Required by: ${req.requiredBy}${req.requiredByDate ? ` (${req.requiredByDate})` : ''}`,
    `Images: ${(req.referenceImages || []).length}`,
    '',
    'Description:',
    req.productDescription,
  ].join('\n');
}

/**
 * Fire-and-forget notifications. Failures are logged, never thrown, so a
 * stored request is never lost because email delivery failed.
 */
export async function notifyCustomOrderSubmitted(req: CustomOrderRequest): Promise<{
  customer: EmailSendResult;
  team: EmailSendResult;
}> {
  const customer = await sendEmail({
    to: req.customer.email,
    subject: 'We received your Knotsnco custom order idea!',
    text: buildCustomerBody(req),
  });

  const teamInbox = (process.env.CUSTOM_ORDER_NOTIFY_EMAIL || '').trim();
  const team = teamInbox
    ? await sendEmail({
        to: teamInbox,
        subject: `New custom order request — ${req.referenceNumber}`,
        text: buildTeamBody(req),
      })
    : {
        sent: false,
        provider: 'none' as const,
        skippedReason: 'CUSTOM_ORDER_NOTIFY_EMAIL not configured.',
      };

  if (!customer.sent) {
    console.warn('[CustomOrders:Email] Customer confirmation not sent:', customer.skippedReason || customer.error);
  }
  if (!team.sent && team.error) {
    console.warn('[CustomOrders:Email] Team notification failed:', team.error);
  }

  return { customer, team };
}
