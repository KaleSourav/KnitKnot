import nodemailer from 'nodemailer';
import type { CustomOrderRequest } from '../../shared/customOrders';
import { KNOTSNCO_EMAIL } from '../../shared/contact';

/**
 * Custom-order & B2B inquiry email notifications (zero-storage mail-only delivery).
 *
 * Supported server providers (no attachments or requests persisted anywhere):
 *   1. Resend HTTP API: RESEND_API_KEY + CUSTOM_ORDER_FROM_EMAIL
 *   2. Gmail SMTP:      GMAIL_APP_PASSWORD (+ optional GMAIL_USER, defaults to knotsnco101@gmail.com)
 *   CUSTOM_ORDER_NOTIFY_EMAIL defaults to knotsnco101@gmail.com
 */
export interface EmailAttachment {
  filename: string;
  contentType: string;
  contentBase64: string;
}

export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
  replyTo?: string;
  attachments?: EmailAttachment[];
}

export interface EmailSendResult {
  sent: boolean;
  provider: 'resend' | 'gmail_smtp' | 'none';
  skippedReason?: string;
  error?: string;
}

export interface B2BInquiryEmailPayload {
  name: string;
  email: string;
  phone?: string;
  company: string;
  occasion: string;
  quantity?: string;
  details?: string;
  source?: string;
}

export function isResendConfigured(): boolean {
  return Boolean((process.env.RESEND_API_KEY || '').trim() && (process.env.CUSTOM_ORDER_FROM_EMAIL || '').trim());
}

export function isGmailSmtpConfigured(): boolean {
  return Boolean((process.env.GMAIL_APP_PASSWORD || '').trim());
}

export function isEmailConfigured(): boolean {
  return isResendConfigured() || isGmailSmtpConfigured();
}

export function getTeamNotificationEmail(): string {
  return (process.env.CUSTOM_ORDER_NOTIFY_EMAIL || KNOTSNCO_EMAIL).trim();
}

export async function sendEmail(message: EmailMessage): Promise<EmailSendResult> {
  const apiKey = (process.env.RESEND_API_KEY || '').trim();
  const from = (process.env.CUSTOM_ORDER_FROM_EMAIL || '').trim();

  if (apiKey && from) {
    try {
      const payload: Record<string, unknown> = {
        from,
        to: [message.to],
        subject: message.subject,
        text: message.text,
      };
      if (message.replyTo) {
        payload.reply_to = message.replyTo;
      }
      if (message.attachments?.length) {
        payload.attachments = message.attachments.map((att) => ({
          filename: att.filename,
          content: att.contentBase64,
          content_type: att.contentType,
        }));
      }

      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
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

  const gmailPass = (process.env.GMAIL_APP_PASSWORD || '').trim();
  if (gmailPass) {
    const gmailUser = (process.env.GMAIL_USER || KNOTSNCO_EMAIL).trim();
    try {
      const transporter = nodemailer.createTransport({
        service: 'gmail',
        auth: {
          user: gmailUser,
          pass: gmailPass,
        },
      });

      await transporter.sendMail({
        from: `Knotsnco <${gmailUser}>`,
        to: message.to,
        replyTo: message.replyTo,
        subject: message.subject,
        text: message.text,
        attachments: message.attachments?.map((att) => ({
          filename: att.filename,
          content: Buffer.from(att.contentBase64, 'base64'),
          contentType: att.contentType,
        })),
      });
      return { sent: true, provider: 'gmail_smtp' };
    } catch (err: any) {
      return { sent: false, provider: 'gmail_smtp', error: err?.message || 'smtp_send_failed' };
    }
  }

  return {
    sent: false,
    provider: 'none',
    skippedReason:
      'Email provider not configured (set GMAIL_APP_PASSWORD or RESEND_API_KEY + CUSTOM_ORDER_FROM_EMAIL).',
  };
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
    req.preferredSize ? `Size: ${req.preferredSize}` : '',
    `Quantity: ${req.quantity}`,
    req.budgetRange ? `Budget preference: ${req.budgetRange}` : '',
    req.requiredByDate
      ? `Required date: ${req.requiredByDate}`
      : req.requiredBy
      ? `Required by: ${req.requiredBy}`
      : '',
    '',
    'We are excited to see what we can create together!',
    '',
    '— Team Knotsnco',
  ]
    .filter(Boolean)
    .join('\n');
}

function buildTeamBody(req: CustomOrderRequest, attachmentCount = 0): string {
  const measurementText =
    req.preferredSize === 'Custom Size' && req.measurements
      ? `${[req.measurements.height, req.measurements.width, req.measurements.depth].filter(Boolean).join(' x ')} ${req.measurements.unit}`
      : '';

  return [
    'A new custom order request was submitted on Knotsnco.',
    '',
    `Reference: ${req.referenceNumber}`,
    `Submitted: ${req.createdAt}`,
    `Customer: ${req.customer.name} <${req.customer.email}> · ${req.customer.phone}`,
    `Location: ${req.customer.city}, ${req.customer.state} — ${req.customer.pinCode}`,
    req.customer.contactPreference ? `Contact Preference: ${req.customer.contactPreference}` : '',
    '',
    req.customCategory || req.productCategory ? `Product: ${req.customCategory || req.productCategory}` : '',
    `Quantity: ${req.quantity}${req.quantityNotes ? ` (${req.quantityNotes})` : ''}`,
    req.preferredSize ? `Size: ${req.preferredSize}${measurementText ? ` (${measurementText})` : ''}` : '',
    req.colourDescription
      ? `Preferred Colour: ${req.colourDescription}`
      : req.colours?.length
      ? `Colours: ${req.colours.join(', ')}`
      : '',
    req.preferredMaterial ? `Preferred Material: ${req.preferredMaterial}` : '',
    req.preferredStyle ? `Style: ${req.preferredStyle}` : '',
    req.budgetRange ? `Budget: ${req.budgetRange}` : '',
    req.requiredByDate
      ? `Required Date: ${req.requiredByDate}`
      : req.requiredBy
      ? `Required by: ${req.requiredBy}`
      : '',
    req.occasion ? `Occasion: ${req.occasion}${req.occasionDate ? ` (${req.occasionDate})` : ''}` : '',
    req.recipient ? `Recipient: ${req.recipient}` : '',
    req.personalisation ? `Personal Touch: ${req.personalisation}` : '',
    `Attached reference images: ${attachmentCount || (req.referenceImages || []).length}`,
    req.referenceNote ? `Image notes: ${req.referenceNote}` : '',
    '',
    req.productDescription ? `Description:\n${req.productDescription}` : '',
    req.additionalRequirements ? `\nAdditional requirements:\n${req.additionalRequirements}` : '',
  ]
    .filter((line) => line !== undefined && line !== '')
    .join('\n');
}

/**
 * Mail-only delivery: sends full request + reference image attachments to
 * knotsnco101@gmail.com (or CUSTOM_ORDER_NOTIFY_EMAIL) and confirmation to customer.
 */
export async function notifyCustomOrderSubmitted(
  req: CustomOrderRequest,
  attachments: EmailAttachment[] = []
): Promise<{
  customer: EmailSendResult;
  team: EmailSendResult;
}> {
  const teamInbox = getTeamNotificationEmail();
  const team = await sendEmail({
    to: teamInbox,
    replyTo: req.customer.email,
    subject: `New Custom Order (${req.referenceNumber}) — ${req.customCategory || req.productCategory || 'Custom Creation'} — ${req.customer.name}`,
    text: buildTeamBody(req, attachments.length),
    attachments,
  });

  const customer = await sendEmail({
    to: req.customer.email,
    replyTo: teamInbox,
    subject: 'We received your Knotsnco custom order idea!',
    text: buildCustomerBody(req),
  });

  if (!customer.sent) {
    console.warn('[CustomOrders:Email] Customer confirmation not sent:', customer.skippedReason || customer.error);
  }
  if (!team.sent && team.error) {
    console.warn('[CustomOrders:Email] Team notification failed:', team.error);
  }

  return { customer, team };
}

export async function notifyB2BInquirySubmitted(inquiry: B2BInquiryEmailPayload): Promise<{
  team: EmailSendResult;
}> {
  const teamInbox = getTeamNotificationEmail();
  const text = [
    `New B2B / Bulk Gifting Inquiry from ${inquiry.company} (${inquiry.name})`,
    '',
    `Client Name: ${inquiry.name}`,
    `Work Email: ${inquiry.email}`,
    `Phone / WhatsApp: ${inquiry.phone || 'Not provided'}`,
    `Company / Brand: ${inquiry.company}`,
    `Occasion / Type: ${inquiry.occasion}`,
    `Approx. Quantity: ${inquiry.quantity || 'Flexible'}`,
    `Source: ${inquiry.source || 'Knotsnco Corporate Gifting'}`,
    `Submitted At: ${new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}`,
    '',
    'Gifting Requirements:',
    inquiry.details || 'General inquiry',
  ].join('\n');

  const team = await sendEmail({
    to: teamInbox,
    replyTo: inquiry.email,
    subject: `New B2B & Bulk Gifting Quote: ${inquiry.company} (${inquiry.name})`,
    text,
  });

  if (!team.sent && team.error) {
    console.warn('[B2B:Email] Team notification failed:', team.error);
  }

  return { team };
}
