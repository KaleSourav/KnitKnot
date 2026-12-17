import React, { useState } from 'react';
import {
  Flower,
  Flower2,
  Gift,
  Home,
  Info,
  MessageCircle,
  ShoppingBag,
  Sparkles,
} from 'lucide-react';
import { KNOTSNCO_EMAIL, KNOTSNCO_WHATSAPP_DISPLAY, buildWhatsAppUrl } from '../../shared/contact';
import { CustomOrderForm } from './custom-order/CustomOrderForm';
import { CustomOrderSuccess } from './custom-order/CustomOrderSuccess';
import type { SubmitResult } from '../lib/customOrdersApi';

interface CustomOrdersPageProps {
  onNavigateHome: () => void;
  onNavigateShop: (category?: string) => void;
  onNavigateBouquetBuilder: () => void;
  onNavigateB2B: () => void;
}

const EXAMPLES = [
  { label: 'Custom crochet bouquets', icon: Flower2 },
  { label: 'Personalised plushies', icon: Sparkles },
  { label: 'Special occasion gifts', icon: Gift },
  { label: 'Customised flower arrangements', icon: Flower },
  { label: 'Personalised bags & accessories', icon: ShoppingBag },
  { label: 'Unique home décor', icon: Home },
];

export const CustomOrdersPage: React.FC<CustomOrdersPageProps> = ({ onNavigateHome }) => {
  const [result, setResult] = useState<SubmitResult | null>(null);

  const scrollToForm = () => {
    document.getElementById('custom-order-form')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="relative z-10 min-h-screen w-full overflow-x-hidden bg-gradient-to-b from-[#FFFEF8] via-[#FFFDF8] to-[#FFF5CC] font-ui text-[#2D2424]">
      {result ? (
        <div className="pt-24">
          <CustomOrderSuccess result={result} onNavigateHome={onNavigateHome} />
        </div>
      ) : (
        <>
          {/* ─── SECTION ONE — INTRODUCTION ─────────────────────────────── */}
          <section className="relative overflow-hidden px-5 pt-28 pb-14 sm:pt-32">
            <div className="pointer-events-none absolute -left-16 top-24 h-52 w-52 rounded-full bg-[#D9EEF5]/70 blur-2xl" />
            <div className="pointer-events-none absolute -right-20 top-10 h-60 w-60 rounded-full bg-[#F8D9D8]/70 blur-2xl" />
            <div className="pointer-events-none absolute right-1/4 bottom-0 h-40 w-40 rounded-full bg-[#F5D76E]/45 blur-2xl" />

            <div className="relative mx-auto w-full max-w-5xl text-center">
              <span className="inline-flex items-center gap-2 rounded-full border-2 border-[#811B2B]/25 bg-[#FFFEF8] px-4 py-1.5 font-ui text-[11px] font-bold uppercase tracking-[0.18em] text-[#811B2B]">
                <Sparkles className="h-3.5 w-3.5" strokeWidth={2.6} />
                Let's Create Something Special
              </span>

              <h1 className="mt-6 font-editorial text-4xl font-bold leading-[1.08] tracking-[-0.02em] text-[#2D2424] sm:text-5xl lg:text-6xl">
                Dream It. Sketch It.
                <span className="block font-script text-[1.15em] leading-[1.1] text-[#811B2B]">We'll Crochet It.</span>
              </h1>

              <p className="mx-auto mt-5 max-w-2xl text-[15px] leading-relaxed text-[#2D2424]/75 sm:text-base">
                Something special in your mind? Maybe a plushie of your favourite character, a bouquet in your
                favourite colours, a personalised gift or something completely different. We love bringing
                unique ideas to life.
              </p>

              <div className="mt-7 flex flex-wrap justify-center gap-2.5">
                {EXAMPLES.map((ex) => (
                  <span
                    key={ex.label}
                    className="inline-flex items-center gap-2 rounded-full border-2 border-[#811B2B]/20 bg-[#FFFEF8]/90 px-4 py-2 font-ui text-xs font-semibold text-[#2D2424]/85 shadow-[0_6px_16px_-12px_rgba(100,22,35,0.6)]"
                  >
                    <ex.icon className="h-4 w-4 text-[#811B2B]" strokeWidth={2.4} />
                    {ex.label}
                  </span>
                ))}
              </div>

              <div className="mt-9 flex flex-col items-center gap-4">
                <div className="flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={scrollToForm}
                    className="inline-flex items-center gap-2 rounded-full border-[3px] border-[#811B2B] bg-[#811B2B] px-8 py-4 font-ui text-sm font-bold text-[#FFFEF8] shadow-[6px_6px_0_0_#641623] transition-transform hover:-translate-y-[3px] active:translate-y-[2px] active:shadow-[3px_3px_0_0_#641623]"
                  >
                    <Sparkles className="h-4 w-4" strokeWidth={2.8} />
                    Let's Make Your Idea
                  </button>
                  <a
                    href={buildWhatsAppUrl(
                      "Hi Knotsnco team! I have a custom order inquiry and would like to share details."
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-full border-[3px] border-[#641623] bg-[#FFFEF8] px-6 py-4 font-ui text-sm font-bold text-[#641623] shadow-[5px_5px_0_0_#641623] transition-transform hover:-translate-y-[3px] active:translate-y-[2px]"
                  >
                    <MessageCircle className="h-4 w-4 text-[#811B2B]" strokeWidth={2.6} />
                    WhatsApp Inquiry: {KNOTSNCO_WHATSAPP_DISPLAY}
                  </a>
                </div>
                <p className="text-sm font-medium text-[#2D2424]/70">
                  Your idea &amp; reference photos go straight to {KNOTSNCO_EMAIL}, or WhatsApp us for other details.
                </p>
              </div>

              <p className="mx-auto mt-6 flex max-w-xl items-start justify-center gap-2 rounded-2xl bg-[#FFFEF8]/80 px-4 py-3 text-left text-xs leading-relaxed text-[#2D2424]/70">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#811B2B]" strokeWidth={2.4} />
                <span>
                  Custom requests are reviewed individually. Final pricing and feasibility will be confirmed by
                  our team.
                </span>
              </p>
            </div>
          </section>

          {/* ─── SECTIONS TWO–FIVE — MULTI-STEP FORM ────────────────────── */}
          <CustomOrderForm onSubmitted={setResult} />
        </>
      )}
    </div>
  );
};
