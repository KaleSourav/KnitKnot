import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Sparkles,
  Palette,
  Flower2,
  Gift,
  Mail,
  Instagram,
  Send,
  Loader2,
  CheckCircle2,
  Clock,
  HeartHandshake,
} from 'lucide-react';

interface CustomOrdersPageProps {
  onNavigateHome: () => void;
  onNavigateShop: (category?: string) => void;
  onNavigateBouquetBuilder: () => void;
  onNavigateB2B: () => void;
}

const CUSTOM_CATEGORIES = [
  {
    id: 'Custom Bouquet',
    title: 'Custom Flower Bouquets',
    icon: Flower2,
    description:
      'Pick your favourite stems (roses, tulips, sunflowers, lilies, daisies), wrapper shade, and handwritten message card.',
    tag: 'Most Popular',
  },
  {
    id: 'Custom Colours',
    title: 'Colour & Yarn Personalisation',
    icon: Palette,
    description:
      'Match an outfit, bedroom palette, or brand hue across 140+ soft 100% cotton yarn shades.',
    tag: 'Bespoke Shades',
  },
  {
    id: 'Wedding / Event Favours',
    title: 'Events & Special Projects',
    icon: Gift,
    description:
      'Bridesmaid keepsakes, baby shower favours, custom character plushies, and milestone hampers.',
    tag: 'Events & Gifting',
  },
];

export const CustomOrdersPage: React.FC<CustomOrdersPageProps> = ({
  onNavigateHome,
  onNavigateShop,
  onNavigateBouquetBuilder,
  onNavigateB2B,
}) => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [orderType, setOrderType] = useState('Custom Bouquet');
  const [details, setDetails] = useState('');
  const [status, setStatus] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle');
  const [errorMessage, setErrorMessage] = useState('');

  const handleRequestSelect = (type: string) => {
    setOrderType(type);
    const form = document.getElementById('custom-order-form');
    if (form) {
      form.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !details.trim()) {
      setStatus('error');
      setErrorMessage('Please enter your name, email, and what you would like custom-made.');
      return;
    }

    setStatus('submitting');
    setErrorMessage('');

    try {
      const response = await fetch('https://formsubmit.co/ajax/knotsnco101@gmail.com', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          _subject: `New Custom Order Request (${orderType}) — ${name}`,
          _template: 'table',
          name,
          email,
          phone: phone || 'Not provided',
          orderType,
          details,
        }),
      });

      const result = await response.json().catch(() => ({}));
      if (response.ok && (result.success === 'true' || result.success === true || !result.message)) {
        setStatus('success');
      } else {
        throw new Error(result.message || 'Submission could not be completed');
      }
    } catch {
      setStatus('error');
      setErrorMessage(
        'Could not send automatically right now. Please email knotsnco101@gmail.com or DM @knotsnco._ on Instagram.'
      );
    }
  };

  return (
    <div className="relative z-10 w-full min-h-screen bg-[#FBF8CF] text-[#2D2424] font-ui overflow-x-hidden">
      {/* Top Breadcrumb Bar (cleared below Header floating nav pills) */}
      <div className="relative z-10 w-full bg-[#FFFDF8] border-b border-[#641623]/10 pt-6 sm:pt-7 pb-3.5 px-4 sm:px-8 lg:px-12">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onNavigateHome}
            className="inline-flex items-center gap-2 min-h-[38px] text-xs sm:text-sm font-bold text-[#641623] hover:text-[#811B2B] cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Back to Home</span>
          </button>

          <nav
            aria-label="Breadcrumb"
            className="hidden sm:flex items-center gap-2 text-xs text-[#641623]/65 font-medium"
          >
            <button type="button" onClick={onNavigateHome} className="hover:underline cursor-pointer">
              Home
            </button>
            <span aria-hidden="true">/</span>
            <span className="text-[#811B2B] font-bold" aria-current="page">
              Custom Orders
            </span>
          </nav>
        </div>
      </div>

      {/* Hero Section */}
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 sm:pt-14 pb-10 text-center">
        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#FFF5CC] border border-[#811B2B]/20 text-[#811B2B] font-label text-xs font-medium tracking-[0.08em] uppercase mb-4">
          <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Made-to-Order Handcraft</span>
        </div>

        <h1
          className="font-editorial font-bold text-[#6E122B] tracking-[-0.02em] leading-[1.05]"
          style={{ fontSize: 'clamp(2.1rem, 1.3rem + 3.5vw, 3.6rem)' }}
        >
          <span>Custom Orders, </span>
          <span className="font-script font-bold text-[1.2em] text-[#811B2B] inline-block -rotate-1">
            stitched for you
          </span>
        </h1>

        <p className="mt-3 text-sm sm:text-base md:text-lg text-[#2D2424]/80 max-w-2xl mx-auto leading-relaxed">
          Have a specific colour combination, favourite flower mix, custom crochet keepsake, or event hamper in mind? Share your idea and our 200+ Dadis will handcraft it for you.
        </p>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => {
              const el = document.getElementById('custom-order-form');
              el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }}
            className="inline-flex items-center gap-2 min-h-[44px] px-6 py-3 rounded-full bg-[#641623] text-[#FBF8CF] text-sm font-bold hover:bg-[#811B2B] transition-colors cursor-pointer shadow-sm"
          >
            <span>Request a Custom Order</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onNavigateBouquetBuilder}
            className="inline-flex items-center gap-2 min-h-[44px] px-6 py-3 rounded-full bg-[#FFE9A7] border border-[#641623]/20 text-[#641623] text-sm font-bold hover:bg-[#FDE18B] transition-colors cursor-pointer"
          >
            <Flower2 className="w-4 h-4 text-[#811B2B]" aria-hidden="true" />
            <span>Build Your Own Bouquet</span>
          </button>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-4 text-xs font-semibold text-[#641623]/80">
          <span className="inline-flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-[#811B2B]" aria-hidden="true" />
            Delivered in 4–7 days · 8–10 days if crafted fresh (out of stock)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <HeartHandshake className="w-3.5 h-3.5 text-[#811B2B]" aria-hidden="true" />
            Handmade in Surat by 200+ Dadis
          </span>
        </div>
      </div>

      {/* What We Customise Grid */}
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pb-10">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6">
          {CUSTOM_CATEGORIES.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.id}
                className="bg-[#FFFDF8] rounded-[24px] border border-[#641623]/15 p-5 sm:p-6 flex flex-col justify-between shadow-xs"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <div className="w-10 h-10 rounded-full bg-[#FFE9A7] border border-[#641623]/15 flex items-center justify-center text-[#641623]">
                      <Icon className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <span className="px-2.5 py-1 rounded-full bg-[#FBF8CF] text-[#811B2B] text-[11px] font-bold">
                      {item.tag}
                    </span>
                  </div>
                  <h2 className="font-ui font-bold text-lg sm:text-xl text-[#641623]">{item.title}</h2>
                  <p className="mt-2 text-xs sm:text-sm text-[#2D2424]/80 leading-relaxed">
                    {item.description}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => handleRequestSelect(item.id)}
                  className="mt-5 inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-[#811B2B] hover:text-[#641623] underline underline-offset-4 cursor-pointer self-start"
                >
                  <span>Start with this option</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Custom Order Request Form */}
      <div id="custom-order-form" className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 pb-16 sm:pb-24">
        <div className="bg-[#FFFDF8] rounded-[28px] sm:rounded-[34px] border-2 border-[#641623]/15 p-5 sm:p-8 shadow-[0_14px_38px_rgba(100,22,35,0.06)]">
          <h2 className="font-heading-playful font-bold text-[clamp(1.5rem,2.5vw,1.875rem)] text-[#6E122B] text-center">
            Tell us your custom idea
          </h2>
          <p className="mt-1.5 text-xs sm:text-sm text-[#2D2424]/75 text-center max-w-lg mx-auto">
            Share your flowers, colour shades, quantity, and target delivery date — we&apos;ll confirm design feasibility and pricing before you place your order.
          </p>

          {status === 'success' ? (
            <div className="mt-6 p-6 rounded-2xl bg-[#FFF5CC] border border-[#811B2B]/25 text-center space-y-3">
              <CheckCircle2 className="w-10 h-10 text-emerald-700 mx-auto" />
              <h3 className="font-handwritten font-semibold text-2xl text-[#641623]">Custom request received!</h3>
              <p className="text-sm text-[#2D2424]/85 max-w-md mx-auto">
                Thank you, <strong>{name}</strong>! Our team will review your <strong>{orderType}</strong> idea and reach out within 24 hours.
              </p>
              <button
                type="button"
                onClick={() => {
                  setStatus('idle');
                  setDetails('');
                }}
                className="px-5 py-2 rounded-full bg-[#641623] text-[#FBF8CF] text-xs font-bold cursor-pointer"
              >
                Send another request
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              {status === 'error' && errorMessage && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs sm:text-sm text-red-800 font-medium">
                  {errorMessage}
                </div>
              )}

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#641623] mb-2">
                  Customisation Type
                </label>
                <div className="flex flex-wrap gap-2">
                  {[
                    'Custom Bouquet',
                    'Custom Colours',
                    'Custom Plushie / Character',
                    'Wedding / Event Favours',
                    'Other',
                  ].map((type) => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => setOrderType(type)}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition-colors cursor-pointer ${
                        orderType === type
                          ? 'bg-[#641623] text-[#FBF8CF] border-[#641623]'
                          : 'bg-[#FFFDF8] text-[#641623] border-[#641623]/20 hover:bg-[#FFF5CC]'
                      }`}
                    >
                      {type}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="custom-name" className="block text-xs font-bold uppercase tracking-wider text-[#641623] mb-1.5">
                    Your Name *
                  </label>
                  <input
                    id="custom-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Ananya Sharma"
                    className="w-full px-4 py-2.5 rounded-xl bg-white border border-[#641623]/25 text-sm text-[#2D2424] focus:outline-none focus:border-[#641623]"
                  />
                </div>
                <div>
                  <label htmlFor="custom-email" className="block text-xs font-bold uppercase tracking-wider text-[#641623] mb-1.5">
                    Email *
                  </label>
                  <input
                    id="custom-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full px-4 py-2.5 rounded-xl bg-white border border-[#641623]/25 text-sm text-[#2D2424] focus:outline-none focus:border-[#641623]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="custom-phone" className="block text-xs font-bold uppercase tracking-wider text-[#641623] mb-1.5">
                  Phone / WhatsApp (Optional)
                </label>
                <input
                  id="custom-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                  className="w-full px-4 py-2.5 rounded-xl bg-white border border-[#641623]/25 text-sm text-[#2D2424] focus:outline-none focus:border-[#641623]"
                />
              </div>

              <div>
                <label htmlFor="custom-details" className="block text-xs font-bold uppercase tracking-wider text-[#641623] mb-1.5">
                  Flowers, Colours, Quantity & Required Date *
                </label>
                <textarea
                  id="custom-details"
                  required
                  rows={4}
                  value={details}
                  onChange={(e) => setDetails(e.target.value)}
                  placeholder="Share preferred product/flowers, yarn colours, gift note, quantity, and city/date needed..."
                  className="w-full px-4 py-3 rounded-xl bg-white border border-[#641623]/25 text-sm text-[#2D2424] focus:outline-none focus:border-[#641623] resize-none"
                />
              </div>

              <button
                type="submit"
                disabled={status === 'submitting'}
                className="w-full py-3.5 rounded-full bg-[#641623] hover:bg-[#811B2B] text-[#FBF8CF] font-bold text-sm sm:text-base flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-70"
              >
                {status === 'submitting' ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Sending Request...</span>
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4" />
                    <span>Send Custom Order Request</span>
                  </>
                )}
              </button>
            </form>
          )}

          <div className="mt-6 pt-5 border-t border-[#641623]/12 flex flex-wrap items-center justify-center gap-2.5 text-xs">
            <a
              href="mailto:knotsnco101@gmail.com?subject=Custom%20Order%20Enquiry"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#FBF8CF] border border-[#641623]/20 text-[#641623] font-bold hover:bg-[#FFE9A7] transition-colors"
            >
              <Mail className="w-3.5 h-3.5 text-[#811B2B]" aria-hidden="true" />
              <span>knotsnco101@gmail.com</span>
            </a>
            <a
              href="https://www.instagram.com/knotsnco._/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#FBF8CF] border border-[#641623]/20 text-[#641623] font-bold hover:bg-[#FFE9A7] transition-colors"
            >
              <Instagram className="w-3.5 h-3.5 text-[#811B2B]" aria-hidden="true" />
              <span>DM @knotsnco._</span>
            </a>
            <button
              type="button"
              onClick={onNavigateB2B}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#FFFDF8] border border-[#641623]/20 text-[#641623] font-bold hover:bg-[#FFF5CC] transition-colors cursor-pointer"
            >
              <span>Bulk / Corporate (25+ pcs)?</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigateShop('all')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#FFFDF8] border border-[#641623]/20 text-[#641623] font-bold hover:bg-[#FFF5CC] transition-colors cursor-pointer"
            >
              <span>Shop Ready-Made Crafts</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
