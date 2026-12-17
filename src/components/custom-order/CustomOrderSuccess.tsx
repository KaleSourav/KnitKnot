import React from 'react';
import { ArrowLeft, CheckCircle2, MailCheck, MessageCircle, PartyPopper, Sparkles } from 'lucide-react';
import type { SubmitResult } from '../../lib/customOrdersApi';
import {
  KNOTSNCO_WHATSAPP_DIGITS,
  KNOTSNCO_WHATSAPP_DISPLAY,
  buildWhatsAppUrl,
} from '../../../shared/contact';

interface CustomOrderSuccessProps {
  result: SubmitResult;
  onNavigateHome: () => void;
}

function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  } catch {
    return iso;
  }
}

export const CustomOrderSuccess: React.FC<CustomOrderSuccessProps> = ({ result, onNavigateHome }) => {
  const whatsappNumber = (
    import.meta.env.VITE_CUSTOM_ORDER_WHATSAPP || KNOTSNCO_WHATSAPP_DIGITS
  ).replace(/\D/g, '');
  const summary = result.summary;

  return (
    <section className="mx-auto w-full max-w-3xl px-5 py-16 sm:py-24">
      <div className="relative overflow-hidden rounded-[28px] border-[3px] border-[#641623] bg-[#FFFEF8] px-6 py-10 text-center shadow-[10px_10px_0_0_#641623] sm:px-10">
        <div className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-[#F5D76E]/50" />
        <div className="pointer-events-none absolute -bottom-12 -left-12 h-36 w-36 rounded-full bg-[#D9EEF5]/70" />

        <div className="relative mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-[#FFF5CC] shadow-[5px_5px_0_0_#811B2B]">
          <PartyPopper className="h-9 w-9 text-[#811B2B]" strokeWidth={2.4} />
        </div>

        <h1 className="relative mt-6 font-editorial text-3xl font-bold tracking-[-0.02em] text-[#2D2424] sm:text-4xl">
          Your Idea Is on Its Way to Us!
        </h1>
        <p className="relative mx-auto mt-3 max-w-xl text-[15px] leading-relaxed text-[#2D2424]/75">
          Thank you for sharing your idea with Knotsnco. Our team will review your requirements and get in
          touch with you to discuss your custom creation.
        </p>

        <div className="relative mt-8 grid gap-3 text-left sm:grid-cols-2">
          <div className="rounded-2xl border-[3px] border-[#811B2B]/25 bg-[#FFF5CC] px-4 py-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#811B2B]/80">
              Your request reference
            </p>
            <p className="mt-1 font-ui text-xl font-extrabold tracking-wide text-[#811B2B]">
              {result.referenceNumber}
            </p>
          </div>
          <div className="rounded-2xl border-[3px] border-[#811B2B]/25 bg-[#D9EEF5] px-4 py-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#2D2424]/70">
              Submitted on
            </p>
            <p className="mt-1 font-ui text-lg font-bold text-[#2D2424]">
              {formatDate(result.createdAt)}
            </p>
          </div>
        </div>

        <div className="relative mt-4 rounded-2xl border-2 border-dashed border-[#811B2B]/35 bg-[#FFFDF8] px-5 py-5 text-left">
          <p className="flex items-center gap-2 font-ui text-sm font-bold text-[#2D2424]">
            <Sparkles className="h-4 w-4 text-[#811B2B]" strokeWidth={2.6} /> Your idea at a glance
          </p>
          <dl className="mt-3 grid gap-2 text-sm text-[#2D2424]/80 sm:grid-cols-2">
            <div className="flex gap-1.5">
              <dt className="font-semibold">Product:</dt>
              <dd>{summary.productCategory}</dd>
            </div>
            <div className="flex gap-1.5">
              <dt className="font-semibold">Quantity:</dt>
              <dd>{summary.quantity}</dd>
            </div>
            <div className="flex gap-1.5">
              <dt className="font-semibold">Budget:</dt>
              <dd>{summary.budgetRange}</dd>
            </div>
            <div className="flex gap-1.5">
              <dt className="font-semibold">Required by:</dt>
              <dd>{summary.requiredBy}</dd>
            </div>
          </dl>
        </div>

        {result.emailSent && (
          <p className="relative mt-5 inline-flex items-center gap-2 rounded-full bg-[#E6F4EA] px-4 py-2 text-sm font-medium text-emerald-800">
            <MailCheck className="h-4 w-4" strokeWidth={2.6} />
            A confirmation email is on its way to your inbox.
          </p>
        )}

        <div className="relative mt-6 rounded-2xl bg-[#FFF5CC]/70 px-4 py-4 text-left text-[13px] leading-relaxed text-[#2D2424]/80">
          <p className="flex items-start gap-2">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#811B2B]" strokeWidth={2.6} />
            <span>
              This is a request for review, not a confirmed order. Our team will assess feasibility and
              share a personalised quotation — final pricing and timelines are confirmed after we review
              your idea.
            </span>
          </p>
        </div>

        <div className="relative mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <button
            type="button"
            onClick={onNavigateHome}
            className="inline-flex items-center gap-2 rounded-full border-[3px] border-[#811B2B] bg-[#811B2B] px-7 py-3.5 font-ui text-sm font-semibold text-[#FFFEF8] shadow-[5px_5px_0_0_#641623] transition-transform hover:-translate-y-[2px] active:translate-y-[2px] active:shadow-[2px_2px_0_0_#641623]"
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={2.8} />
            Back to Knotsnco
          </button>

          {whatsappNumber && (
            <a
              href={buildWhatsAppUrl(
                `Hi Knotsnco! I just submitted a custom order request (${result.referenceNumber}).`,
                whatsappNumber
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-full border-[3px] border-[#641623] bg-[#FFFEF8] px-6 py-3.5 font-ui text-sm font-semibold text-[#641623] shadow-[5px_5px_0_0_#641623] transition-transform hover:-translate-y-[2px] active:translate-y-[2px]"
            >
              <MessageCircle className="h-4 w-4" strokeWidth={2.6} />
              Chat on WhatsApp ({KNOTSNCO_WHATSAPP_DISPLAY})
            </a>
          )}
        </div>
      </div>
    </section>
  );
};
