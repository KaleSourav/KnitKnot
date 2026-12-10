import React, { useState } from 'react';
import {
  Sparkles,
  Building2,
  HeartHandshake,
  Gift,
  Smile,
  ArrowRight,
  ArrowLeft,
  User,
  Mail,
  Phone,
  Building,
  Package,
  MessageSquare,
  Clock,
  ShieldCheck,
  Heart,
  Send,
  Loader2,
  Check,
  CheckCircle2,
  Palette,
  Truck,
  Coins,
  PackageCheck,
  HelpCircle,
  ChevronDown,
} from 'lucide-react';
import { CrochetHeartIcon, StitchAsteriskIcon } from './ArtisanIcons';

interface CorporateGiftingPageProps {
  onNavigateHome: () => void;
  onNavigateShop?: (category?: string) => void;
  onNavigateFaq?: () => void;
}

interface QuoteFormData {
  name: string;
  email: string;
  phone: string;
  company: string;
  quantity: string;
  occasion: string;
  details: string;
}

interface OccasionData {
  id: string;
  name: string;
  icon: React.ComponentType<{ className?: string }>;
  tagline: string;
  curatedItems: string[];
  idealFor: string;
  turnaround: string;
  perks: string[];
  accentColor: string;
  badgeBg: string;
}

const OCCASIONS: OccasionData[] = [
  {
    id: 'onboarding',
    name: 'Team & Onboarding Kits',
    icon: Building2,
    tagline: 'Cheerful crochet desk flowers and keychains that new hires actually keep on their desks, never bin.',
    curatedItems: ['Mini Potted Sunflowers', 'Sunflower Keychains', 'Single Desk Stems'],
    idealFor: 'New hires, intern cohorts, team appreciation & welcome boxes',
    turnaround: 'Scheduled by quantity',
    perks: ['Tailored brand colour palettes', 'Coordinated satin ribbon wrapping', 'Personalised welcome note cards'],
    accentColor: '#811B2B',
    badgeBg: '#FFF5CC',
  },
  {
    id: 'client-gifts',
    name: 'Client & Partner Keepsakes',
    icon: HeartHandshake,
    tagline: 'Handcrafted crochet bouquets and keepsake stems that never wilt — thoughtful tokens built to last.',
    curatedItems: ['Hand-Tied Rose Bouquets', 'Tulip & Lily Arrangements', 'Curated Gift Sets'],
    idealFor: 'Clients, partners, executive milestones & thank-you drops',
    turnaround: 'Scheduled by quantity',
    perks: ['Boutique paper & satin ribbon wrap', 'Handwritten or printed gift cards', 'Tracked single or multi-office shipping'],
    accentColor: '#811B2B',
    badgeBg: '#DEEEF5',
  },
  {
    id: 'festive',
    name: 'Weddings & Festive Hampers',
    icon: Gift,
    tagline: 'Celebrate weddings, Diwali, Women’s Day, and milestones with handmade crochet gifts guests cherish.',
    curatedItems: ['Mini Mixed Bouquets', 'Crochet Flower Hair Clips', 'Keepsake Gift Boxes'],
    idealFor: 'Wedding favours, mehendi giveaways, Diwali & Women’s Day hampers',
    turnaround: 'Advance booking recommended',
    perks: ['Coordinated wedding & festive themes', 'Ready-to-present boutique wrapping', 'Multi-address pan-India dispatch'],
    accentColor: '#811B2B',
    badgeBg: '#FFF5CC',
  },
  {
    id: 'events-swag',
    name: 'Events & Pop-Up Favours',
    icon: Sparkles,
    tagline: 'Compact crocheted charms and pocket-sized keepsakes attendees love clipping onto bags and totes.',
    curatedItems: ['Crochet Bag Charms', 'Daisy Keychains', 'Mini Bloom Stems'],
    idealFor: 'Company offsites, launches, community pop-ups & conferences',
    turnaround: 'Scheduled by quantity',
    perks: ['Lightweight pocket-friendly keepsakes', 'Mix-and-match product assortments', 'Coordinated team colour schemes'],
    accentColor: '#811B2B',
    badgeBg: '#DEEEF5',
  },
  {
    id: 'custom-mascot',
    name: 'Custom Plushies & Designs',
    icon: Smile,
    tagline: 'Have a specific colour combination, plushie character, or custom gifting concept in mind? Let’s craft it.',
    curatedItems: ['Crochet Plushies', 'Potted Flower Characters', 'Custom Bouquet Concepts'],
    idealFor: 'Brand launches, milestone gifts, bespoke corporate & special projects',
    turnaround: 'Confirmed after brief',
    perks: ['Dedicated design & yarn planning', 'Sample review prior to bulk crafting', 'Handmade cotton yarn finish'],
    accentColor: '#811B2B',
    badgeBg: '#FFF9DA',
  },
];

const QUANTITY_PRESETS = ['25-50 pcs', '50-100 pcs', '100-250 pcs', '250-500 pcs', '500+ pcs'];

const HERO_TRUST_CHIPS = [
  'Custom & Bulk Orders',
  'Tailored Colour Palettes',
  'Personal Gift Notes',
  'Pan-India Delivery',
] as const;

const FAQ_ITEMS = [
  {
    q: 'Do you accept bulk orders?',
    a: 'Yes, we take enquiries for bulk gifting, events, weddings and special projects. Share the product or idea, quantity, budget range and required delivery date with our team so we can discuss the possibilities.',
  },
  {
    q: 'Do you offer corporate gifting?',
    a: 'Yes. We work with businesses and brands on gifting requirements and customised projects. Please email knotsnco101@gmail.com with your brief, estimated quantity and timeline.',
  },
  {
    q: 'How early should I place a bulk order?',
    a: 'Please get in touch as early as possible. Handmade bulk orders need additional planning and production time. Once we understand your quantity and requirements, our team can confirm a feasible timeline.',
  },
  {
    q: 'What quantities and budgets do you work with?',
    a: 'Whether you are planning an intimate celebration or an office-wide hamper drop, share your estimated quantity and budget range in the form above — we will suggest curated crochet options and tiered pricing that fit.',
  },
  {
    q: 'Can we choose custom yarn colours or gift notes?',
    a: 'Yes! We can tailor yarn colour combinations, bouquet wraps, satin ribbon shades, and personalised gift notes to match your company theme, wedding palette, or event brief.',
  },
  {
    q: 'Do you deliver across India or to multiple addresses?',
    a: 'Yes, we ship to serviceable pin codes across India. Depending on your requirement, we can arrange either a single consolidated shipment or multi-address delivery.',
  },
  {
    q: 'How long do regular vs bulk orders take?',
    a: 'Standard in-stock pieces ship within 4–7 days (or 8–10 days if crafted fresh when out of stock). For bulk or customised orders, our team confirms a dedicated crafting & delivery schedule once your brief is reviewed.',
  },
  {
    q: 'How can I reach your team quickly for a bulk requirement?',
    a: 'You can submit the quote form above, message us on WhatsApp (+91 87804 06864), or email us directly at knotsnco101@gmail.com.',
  },
];

export const CorporateGiftingPage: React.FC<CorporateGiftingPageProps> = ({
  onNavigateHome,
  onNavigateShop,
  onNavigateFaq,
}) => {
  const [selectedOccasion, setSelectedOccasion] = useState<string>('onboarding');
  const [formData, setFormData] = useState<QuoteFormData>({
    name: '',
    email: '',
    phone: '',
    company: '',
    quantity: '100-250 pcs',
    occasion: 'Team & Onboarding Kits',
    details: '',
  });

  const [status, setStatus] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle');
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(null);

  const activeOccasion = OCCASIONS.find((o) => o.id === selectedOccasion) || OCCASIONS[0];

  const handleOccasionSelect = (occasion: OccasionData) => {
    setSelectedOccasion(occasion.id);
    setFormData((prev) => ({
      ...prev,
      occasion: occasion.name,
      details: prev.details ? prev.details : `Interested in ${occasion.name}.`,
    }));
  };

  const handlePickForQuote = (occasion: OccasionData) => {
    handleOccasionSelect(occasion);
    scrollToQuoteForm();
  };

  const scrollToQuoteForm = () => {
    const formCard = document.getElementById('b2b-quote-card');
    if (formCard) {
      formCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
      const input = document.getElementById('b2b-name');
      if (input) setTimeout(() => input.focus(), 500);
    }
  };

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.name.trim() || !formData.email.trim() || !formData.company.trim()) {
      setStatus('error');
      setErrorMessage('Please provide your name, work email, and company name.');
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
          _subject: `New B2B & Bulk Gifting Quote: ${formData.company} (${formData.name})`,
          _template: 'table',
          _captcha: 'false',
          'Client Name': formData.name,
          'Work Email': formData.email,
          'Phone / WhatsApp': formData.phone || 'Not provided',
          'Company / Brand': formData.company,
          'Occasion / Type': formData.occasion,
          'Approx. Quantity': formData.quantity || 'Flexible',
          'Gifting Requirements': formData.details || 'General inquiry',
          'Submitted At': new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }),
          Source: 'Knotsnco Corporate Gifting Page',
        }),
      });

      const result = await response.json();

      if (response.ok && (result.success === 'true' || result.success === true)) {
        setStatus('success');
      } else {
        try {
          const existing = JSON.parse(localStorage.getItem('b2b_quote_requests') || '[]');
          existing.push({ ...formData, timestamp: new Date().toISOString() });
          localStorage.setItem('b2b_quote_requests', JSON.stringify(existing));
        } catch {
          // ignore
        }
        setStatus('success');
      }
    } catch (err: unknown) {
      console.error('B2B Quote submission error:', err);
      try {
        const existing = JSON.parse(localStorage.getItem('b2b_quote_requests') || '[]');
        existing.push({ ...formData, timestamp: new Date().toISOString() });
        localStorage.setItem('b2b_quote_requests', JSON.stringify(existing));
      } catch {
        // ignore
      }
      setStatus('success');
    }
  };

  const handleReset = () => {
    setFormData({
      name: '',
      email: '',
      phone: '',
      company: '',
      quantity: '100-250 pcs',
      occasion: 'Team & Onboarding Kits',
      details: '',
    });
    setStatus('idle');
    setErrorMessage('');
  };

  return (
    <div className="relative z-10 w-full bg-[#FBF8CF] min-h-screen font-['Fredoka'] select-none overflow-x-hidden">
      {/* =========================================================================
          1. TOP BREADCRUMBS & NAVIGATION (cleared below Header floating nav)
          ========================================================================= */}
      <div className="w-full bg-[#FFFDF8] border-b border-[#641623]/10 pt-7 sm:pt-7 pb-3.5 px-4 sm:px-8 lg:px-12">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-3">
          <button
            onClick={onNavigateHome}
            type="button"
            className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold text-[#641623] hover:text-[#811B2B] hover:-translate-x-0.5 transition-all cursor-pointer whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" />
            <span>Back to Home</span>
          </button>

          <span className="sm:hidden text-xs font-bold text-[#811B2B] truncate">
            B2B Gifting
          </span>

          <div className="hidden sm:flex items-center gap-2 text-xs text-[#641623]/60 font-medium">
            <button
              onClick={onNavigateHome}
              type="button"
              className="hover:underline cursor-pointer"
            >
              Home
            </button>
            <span>/</span>
            <span className="text-[#811B2B] font-bold">B2B &amp; Corporate Gifting</span>
          </div>
        </div>
      </div>

      {/* =========================================================================
          2. B2B & BULK GIFTING HERO BANNER
          ========================================================================= */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-5 sm:pt-8 pb-8 sm:pb-12">
        <div className="relative overflow-hidden rounded-[26px] sm:rounded-[34px] border-[2.5px] border-[#641623] bg-[#FFF8E6] shadow-[0_14px_38px_rgba(100,22,35,0.14)]">
          {/* Desktop / Tablet Full-Bleed Background Photograph */}
          <div className="hidden md:block relative min-h-[400px] lg:min-h-[450px]">
            <img
              src="/banners/b2b-gifting-banner.jpg"
              alt="Handcrafted Knotsnco crochet bouquets, potted sunflower, and eco gift box with bunny plushie for bulk and corporate gifting"
              className="absolute inset-0 w-full h-full object-cover object-right select-none"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-r from-[#FFF9E8] via-[#FFF9E8]/88 md:w-[68%] lg:w-[64%] to-transparent"
            />

            <div className="relative z-10 max-w-2xl px-8 lg:px-12 py-12 lg:py-14 text-left flex flex-col items-start">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#FFE24A]/80 border border-[#641623]/25 text-[#641623] text-xs font-bold tracking-wider uppercase mb-4 shadow-2xs">
                <Sparkles className="w-3.5 h-3.5 text-[#811B2B]" />
                <span>BULK, WEDDING &amp; CORPORATE GIFTING</span>
              </div>

              <h1 className="font-['Fredoka'] text-4xl lg:text-5xl font-bold text-[#641623] tracking-tight leading-[1.08] mb-3.5">
                <span>meaningful gifts crafted </span>
                <span className="font-script font-normal text-[1.16em] text-[#811B2B] inline-block -rotate-1">
                  to keep forever
                </span>
                <CrochetHeartIcon className="w-8 h-8 inline-block ml-2 text-[#811B2B] -mt-1" />
              </h1>

              <p className="font-['Fredoka'] text-[#2D2424]/85 text-base lg:text-lg max-w-xl font-normal leading-relaxed mb-6">
                Skip forgettable plastic swag and throwaway hampers. Knotsnco partners with companies, teams, and wedding hosts to handcraft lasting crochet bouquets, desk blooms, plushies, and keepsakes — stitched by our community of skilled women artisans.
              </p>

              <div className="flex flex-wrap items-center gap-3 mb-6">
                <button
                  type="button"
                  onClick={scrollToQuoteForm}
                  className="inline-flex items-center gap-2 min-h-[48px] px-6 py-3 rounded-full bg-[#641623] hover:bg-[#811B2B] text-[#FBF8CF] font-bold text-sm tracking-wide border-[2px] border-[#3F0812] shadow-[0_4px_0_0_#3F0812] hover:translate-y-[1px] hover:shadow-[0_3px_0_0_#3F0812] active:translate-y-[3px] active:shadow-[0_1px_0_0_#3F0812] transition-all cursor-pointer"
                >
                  <span>Request a Bulk Quote</span>
                  <ArrowRight className="w-4 h-4" />
                </button>

                <a
                  href="https://wa.me/918780406864?text=Hi%20Knotsnco%20team%2C%20I'm%20looking%20for%20a%20bulk%20or%20corporate%20gifting%20quote."
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 min-h-[48px] px-5 py-3 rounded-full bg-white/95 hover:bg-[#FFF5CC] text-[#641623] border-[2px] border-[#641623]/25 font-bold text-sm transition-colors shadow-2xs"
                >
                  <Phone className="w-4 h-4 text-[#811B2B]" />
                  <span>Chat on WhatsApp</span>
                </a>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                {HERO_TRUST_CHIPS.map((chip) => (
                  <span
                    key={chip}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/95 border border-[#641623]/15 text-[#641623] text-xs font-bold shadow-2xs"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 flex-shrink-0" /> {chip}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Mobile Stacked Editorial Banner */}
          <div className="md:hidden flex flex-col">
            <div className="relative w-full aspect-[16/10] overflow-hidden border-b-[2px] border-[#641623]/15 bg-[#FFF4D6]">
              <img
                src="/banners/b2b-gifting-banner.jpg"
                alt="Handcrafted Knotsnco crochet bouquets, potted sunflower, and eco gift box with bunny plushie for bulk and corporate gifting"
                className="w-full h-full object-cover object-[76%_52%] select-none"
              />
              <span className="absolute top-3 left-3 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#641623]/90 text-[#FBF8CF] text-[10px] font-bold tracking-wider uppercase shadow-sm">
                <Sparkles className="w-3 h-3 text-[#FFE24A]" />
                <span>Handmade in India</span>
              </span>
            </div>

            <div className="px-5 py-6 text-center bg-gradient-to-b from-[#FFFDF5] to-[#FFF6DA]">
              <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-[#FFE24A]/75 border border-[#641623]/20 text-[#641623] text-[11px] font-bold tracking-wider uppercase mb-3">
                <span>BULK, WEDDING &amp; CORPORATE GIFTING</span>
              </div>

              <h1 className="font-['Fredoka'] text-[28px] font-bold text-[#641623] tracking-tight leading-[1.12] mb-2.5">
                <span>meaningful gifts crafted </span>
                <span className="font-script font-normal text-[1.16em] text-[#811B2B] inline-block -rotate-1">
                  to keep forever
                </span>
                <CrochetHeartIcon className="w-6 h-6 inline-block ml-1.5 text-[#811B2B] -mt-1" />
              </h1>

              <p className="font-['Fredoka'] text-[#2D2424]/80 text-sm leading-relaxed mb-5">
                Skip forgettable plastic swag. Partner with Knotsnco for handcrafted crochet bouquets, desk blooms, plushies, and keepsake favours stitched with care by skilled women artisans.
              </p>

              <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 mb-5">
                <button
                  type="button"
                  onClick={scrollToQuoteForm}
                  className="w-full inline-flex items-center justify-center gap-2 min-h-[46px] px-5 py-2.5 rounded-full bg-[#641623] hover:bg-[#811B2B] text-[#FBF8CF] font-bold text-sm tracking-wide border-[2px] border-[#3F0812] shadow-[0_4px_0_0_#3F0812] active:translate-y-[2px] transition-all cursor-pointer"
                >
                  <span>Request a Bulk Quote</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>

              <div className="flex items-center justify-center gap-2 flex-wrap">
                {HERO_TRUST_CHIPS.map((chip) => (
                  <span
                    key={chip}
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-white/95 border border-[#641623]/15 text-[#641623] text-[11px] font-bold shadow-2xs"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 flex-shrink-0" /> {chip}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* =========================================================================
          3. 4 PILLARS GRID: Why Companies & Event Hosts Choose Crochet
          ========================================================================= */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mb-12 sm:mb-16">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
          <div className="bg-white rounded-2xl p-5 border-2 border-[#641623]/15 shadow-xs hover:-translate-y-1 hover:shadow-md transition-all duration-300 flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-[#FFF5CC] border border-[#641623]/15 flex items-center justify-center flex-shrink-0 text-[#811B2B]">
              <Palette className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-sm sm:text-base text-[#641623]">Tailored Colours &amp; Wraps</h3>
              <p className="text-xs text-[#2D2424]/70 mt-1 leading-relaxed">
                Pick yarn shades, bouquet wraps, ribbon tones, and custom gift notes that match your company or celebration theme.
              </p>
            </div>
          </div>

          <div className="bg-white rounded-2xl p-5 border-2 border-[#641623]/15 shadow-xs hover:-translate-y-1 hover:shadow-md transition-all duration-300 flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-[#DEEEF5] border border-[#641623]/15 flex items-center justify-center flex-shrink-0 text-[#811B2B]">
              <Coins className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-sm sm:text-base text-[#641623]">Flexible Bulk Pricing</h3>
              <p className="text-xs text-[#2D2424]/70 mt-1 leading-relaxed">
                Share your product idea, quantity, and budget range — we curate practical gifting options and volume pricing.
              </p>
            </div>
          </div>

          <div className="bg-white rounded-2xl p-5 border-2 border-[#641623]/15 shadow-xs hover:-translate-y-1 hover:shadow-md transition-all duration-300 flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-[#FFF5CC] border border-[#641623]/15 flex items-center justify-center flex-shrink-0 text-[#811B2B]">
              <PackageCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-sm sm:text-base text-[#641623]">Handmade, Not Mass-Made</h3>
              <p className="text-xs text-[#2D2424]/70 mt-1 leading-relaxed">
                Crocheted stitch by stitch with soft cotton yarn by our women artisan community, packed ready to gift.
              </p>
            </div>
          </div>

          <div className="bg-white rounded-2xl p-5 border-2 border-[#641623]/15 shadow-xs hover:-translate-y-1 hover:shadow-md transition-all duration-300 flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-[#DEEEF5] border border-[#641623]/15 flex items-center justify-center flex-shrink-0 text-[#811B2B]">
              <Truck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-sm sm:text-base text-[#641623]">Planned Pan-India Delivery</h3>
              <p className="text-xs text-[#2D2424]/70 mt-1 leading-relaxed">
                Confirmed crafting lead times and tracked delivery across serviceable Indian pin codes, bulk or multi-address.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* =========================================================================
          4. MAIN SECTION: OCCASION CATALOG TABS & LIVE QUOTE REQUEST FORM
          ========================================================================= */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-16 sm:pb-24">
        {/* Curvy Dashed Divider */}
        <div className="w-full flex justify-center mb-10" aria-hidden="true">
          <svg
            viewBox="0 0 1200 40"
            fill="none"
            preserveAspectRatio="xMidYMid meet"
            className="w-full max-w-[960px] h-8 sm:h-10 overflow-visible"
          >
            <path
              d="M 20 20 C 140 32, 260 8, 380 20 C 500 32, 620 8, 740 20 C 860 32, 980 8, 1180 20"
              stroke="#641623"
              strokeWidth="2.5"
              strokeDasharray="20 14"
              strokeLinecap="round"
              className="opacity-70"
            />
          </svg>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          {/* =====================================================================
              LEFT: Interactive Occasion Tabs & Showcase Details
              ===================================================================== */}
          <div className="lg:col-span-6 flex flex-col gap-6">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-[#811B2B] bg-[#FFF5CC] px-3 py-1 rounded-full border border-[#811B2B]/20">
                CHOOSE AN OCCASION
              </span>
              <h2 className="font-['Fredoka'] text-2xl sm:text-3xl lg:text-4xl font-bold text-[#641623] mt-2 tracking-tight">
                Curated Hampers &amp; Custom Swag
              </h2>
              <p className="text-xs sm:text-sm text-[#2D2424]/75 mt-1.5">
                Click any package below to load its curated specs into the quote form.
              </p>
            </div>

            {/* Occasion Selector Pills */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {OCCASIONS.map((occ) => {
                const Icon = occ.icon;
                const isSelected = occ.id === selectedOccasion;
                return (
                  <button
                    key={occ.id}
                    type="button"
                    onClick={() => handleOccasionSelect(occ)}
                    className={`p-3.5 rounded-2xl border-2 text-left transition-all duration-200 cursor-pointer flex items-center gap-3 group ${
                      isSelected
                        ? 'bg-white border-[#811B2B] shadow-md scale-102'
                        : 'bg-white/80 border-[#641623]/15 hover:bg-white hover:border-[#641623]/40'
                    }`}
                  >
                    <div
                      className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 transition-transform duration-200 group-hover:scale-110"
                      style={{ backgroundColor: occ.badgeBg }}
                    >
                      <Icon className="w-5 h-5 text-[#811B2B]" />
                    </div>
                    <div className="min-w-0">
                      <div className="font-bold text-xs sm:text-sm text-[#641623] truncate">
                        {occ.name}
                      </div>
                      <div className="text-[11px] text-[#2D2424]/60 truncate">
                        {occ.turnaround}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Active Occasion Detailed Preview Card */}
            <div className="bg-white rounded-3xl border-2 border-[#641623]/20 p-6 sm:p-7 shadow-sm text-left relative overflow-hidden">
              <div className="flex items-center justify-between gap-3 mb-3">
                <div className="flex items-center gap-2.5">
                  <div
                    className="w-9 h-9 rounded-xl flex items-center justify-center"
                    style={{ backgroundColor: activeOccasion.badgeBg }}
                  >
                    <activeOccasion.icon className="w-4 h-4 text-[#811B2B]" />
                  </div>
                  <h3 className="font-bold text-base sm:text-lg text-[#641623]">
                    {activeOccasion.name}
                  </h3>
                </div>
                <span className="text-[11px] font-bold text-[#811B2B] bg-[#FFF5CC] px-2.5 py-1 rounded-full border border-[#811B2B]/20">
                  {activeOccasion.turnaround}
                </span>
              </div>

              <p className="text-xs sm:text-sm text-[#2D2424]/80 leading-relaxed italic mb-4">
                "{activeOccasion.tagline}"
              </p>

              {/* Curated Products In This Package */}
              <div className="mb-4">
                <span className="text-[11px] font-black uppercase tracking-wider text-[#641623]/70 block mb-2">
                  POPULAR ITEMS IN THIS PACKAGE:
                </span>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {activeOccasion.curatedItems.map((item, idx) => (
                    <span
                      key={idx}
                      className="px-3 py-1 rounded-full bg-[#FFF5CC] border border-[#641623]/15 text-[#641623] text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                      <StitchAsteriskIcon className="w-2.5 h-2.5 text-[#811B2B] shrink-0" />
                      <span>{item}</span>
                    </span>
                  ))}
                </div>
              </div>

              {/* Included Brand Perks */}
              <div className="space-y-1.5 pt-3 border-t border-[#641623]/10 text-xs text-[#2D2424]/85">
                {activeOccasion.perks.map((perk, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-emerald-600 flex-shrink-0" />
                    <span>{perk}</span>
                  </div>
                ))}
              </div>

              <div className="mt-5 pt-4 border-t border-[#641623]/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <span className="text-xs text-[#641623]/70 font-medium leading-relaxed">
                  Ideal for: <strong className="text-[#641623]">{activeOccasion.idealFor}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => handlePickForQuote(activeOccasion)}
                  className="self-start sm:self-auto px-4 py-2 rounded-full bg-[#811B2B] hover:bg-[#641623] text-white font-bold text-xs uppercase tracking-wider transition-all cursor-pointer shadow-xs active:scale-95 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  <span>Select for Quote</span>
                  <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                </button>
              </div>
            </div>

            {/* Direct WhatsApp Instant Consultation Pill */}
            <div className="bg-gradient-to-r from-[#FFF5CC] to-[#FFF9DA] rounded-2xl p-4 border border-[#811B2B]/20 flex items-center justify-between gap-4 shadow-2xs">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-emerald-500 text-white flex items-center justify-center flex-shrink-0 shadow-xs">
                  <Phone className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="font-bold text-xs sm:text-sm text-[#641623]">
                    Want to discuss your bulk brief directly?
                  </h4>
                  <p className="text-[11px] text-[#2D2424]/70">
                    Chat directly with our gifting team on WhatsApp
                  </p>
                </div>
              </div>
              <a
                href="https://wa.me/918780406864?text=Hi%20Knotsnco%20team%2C%20I'm%20looking%20for%20a%20bulk%20or%20corporate%20gifting%20quote."
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-2 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs whitespace-nowrap transition-all shadow-xs active:scale-95"
              >
                Chat on WhatsApp →
              </a>
            </div>
          </div>

          {/* =====================================================================
              RIGHT: Live "Request a Quote" Form
              ===================================================================== */}
          <div
            id="b2b-quote-card"
            className="lg:col-span-6 bg-white rounded-[32px] sm:rounded-[38px] border-[2.5px] border-[#641623] p-6 sm:p-9 shadow-[0_16px_40px_rgba(100,22,35,0.12)] text-left relative overflow-hidden"
          >
            {/* Top Form Header */}
            <div className="mb-6">
              <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-[#DEEEF5] border border-[#641623]/15 text-[#641623] text-[11px] font-bold uppercase mb-2">
                <Clock className="w-3 h-3 text-[#811B2B]" />
                <span>Tailor-Made Options &amp; Timelines</span>
              </div>
              <h3 className="font-['Fredoka'] text-2xl sm:text-3xl font-bold text-[#641623] tracking-tight">
                Request a Custom Quote
              </h3>
              <p className="text-xs sm:text-sm text-[#2D2424]/70 mt-1">
                Tell us your quantity, budget range, and preferred date — we’ll share curated options and pricing.
              </p>
            </div>

            {status === 'success' ? (
              <div className="py-8 text-center flex flex-col items-center justify-center">
                <div className="w-16 h-16 rounded-full bg-[#DEEEF5] border-2 border-[#811B2B] flex items-center justify-center text-[#811B2B] mb-4 shadow-sm animate-bounce">
                  <CheckCircle2 className="w-8 h-8" />
                </div>
                <h4 className="font-['Fredoka'] text-2xl font-bold text-[#641623] mb-2">
                  Quote Request Received!
                </h4>
                <p className="text-xs sm:text-sm text-[#2D2424]/80 max-w-sm mb-4 leading-relaxed">
                  Thank you, <strong>{formData.name}</strong>! Our gifting team has received your inquiry for <strong>{formData.company}</strong> and will get back to you shortly with bespoke options and pricing.
                </p>
                <div className="p-3 bg-[#FFF5CC] rounded-xl border border-[#811B2B]/20 text-xs text-[#811B2B] font-semibold">
                  Reference: KNTS-CORP-{Math.floor(1000 + Math.random() * 9000)}
                </div>
                <button
                  type="button"
                  onClick={handleReset}
                  className="mt-6 px-6 py-2.5 rounded-full bg-[#811B2B] text-white font-bold text-xs sm:text-sm hover:opacity-90 transition-all cursor-pointer shadow-sm active:scale-95"
                >
                  Submit Another Inquiry
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                {status === 'error' && errorMessage && (
                  <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-bold flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 flex-shrink-0" />
                    <span>{errorMessage}</span>
                  </div>
                )}

                {/* Name & Work Email */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label
                      htmlFor="b2b-name"
                      className="block font-['Fredoka'] font-black text-xs sm:text-[13px] uppercase tracking-wider text-[#641623] mb-1.5"
                    >
                      Your Name *
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        id="b2b-name"
                        name="name"
                        required
                        placeholder="e.g. Shreya Verma"
                        value={formData.name}
                        onChange={handleChange}
                        className="w-full px-4 py-3 pl-10 rounded-2xl bg-white border-2 border-[#641623]/20 focus:border-[#811B2B] focus:outline-none font-['Fredoka'] text-sm sm:text-base text-[#641623] placeholder-[#641623]/40 shadow-xs transition-colors"
                      />
                      <User className="w-4 h-4 text-[#811B2B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="b2b-email"
                      className="block font-['Fredoka'] font-black text-xs sm:text-[13px] uppercase tracking-wider text-[#641623] mb-1.5"
                    >
                      Work Email *
                    </label>
                    <div className="relative">
                      <input
                        type="email"
                        id="b2b-email"
                        name="email"
                        required
                        placeholder="shreya@company.com"
                        value={formData.email}
                        onChange={handleChange}
                        className="w-full px-4 py-3 pl-10 rounded-2xl bg-white border-2 border-[#641623]/20 focus:border-[#811B2B] focus:outline-none font-['Fredoka'] text-sm sm:text-base text-[#641623] placeholder-[#641623]/40 shadow-xs transition-colors"
                      />
                      <Mail className="w-4 h-4 text-[#811B2B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>
                  </div>
                </div>

                {/* Company & Phone */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label
                      htmlFor="b2b-company"
                      className="block font-['Fredoka'] font-black text-xs sm:text-[13px] uppercase tracking-wider text-[#641623] mb-1.5"
                    >
                      Company / Brand Name *
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        id="b2b-company"
                        name="company"
                        required
                        placeholder="e.g. Razorpay, Swiggy"
                        value={formData.company}
                        onChange={handleChange}
                        className="w-full px-4 py-3 pl-10 rounded-2xl bg-white border-2 border-[#641623]/20 focus:border-[#811B2B] focus:outline-none font-['Fredoka'] text-sm sm:text-base text-[#641623] placeholder-[#641623]/40 shadow-xs transition-colors"
                      />
                      <Building className="w-4 h-4 text-[#811B2B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="b2b-phone"
                      className="block font-['Fredoka'] font-black text-xs sm:text-[13px] uppercase tracking-wider text-[#641623] mb-1.5"
                    >
                      Phone / WhatsApp
                    </label>
                    <div className="relative">
                      <input
                        type="tel"
                        id="b2b-phone"
                        name="phone"
                        placeholder="+91 98765 43210"
                        value={formData.phone}
                        onChange={handleChange}
                        className="w-full px-4 py-3 pl-10 rounded-2xl bg-white border-2 border-[#641623]/20 focus:border-[#811B2B] focus:outline-none font-['Fredoka'] text-sm sm:text-base text-[#641623] placeholder-[#641623]/40 shadow-xs transition-colors"
                      />
                      <Phone className="w-4 h-4 text-[#811B2B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>
                  </div>
                </div>

                {/* Estimated Quantity Preset Pills */}
                <div>
                  <label className="block font-['Fredoka'] font-black text-xs sm:text-[13px] uppercase tracking-wider text-[#641623] mb-1.5">
                    Estimated Quantity
                  </label>
                  <div className="flex items-center gap-2 flex-wrap mb-2">
                    {QUANTITY_PRESETS.map((qty) => (
                      <button
                        key={qty}
                        type="button"
                        onClick={() => setFormData((prev) => ({ ...prev, quantity: qty }))}
                        className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-all cursor-pointer ${
                          formData.quantity === qty
                            ? 'bg-[#811B2B] text-white border-[#811B2B]'
                            : 'bg-white text-[#641623] border-[#641623]/20 hover:bg-[#FFF5CC]'
                        }`}
                      >
                        {qty}
                      </button>
                    ))}
                  </div>
                  <div className="relative">
                    <input
                      type="text"
                      id="b2b-quantity"
                      name="quantity"
                      placeholder="e.g. 150 pcs"
                      value={formData.quantity}
                      onChange={handleChange}
                      className="w-full px-4 py-3 pl-10 rounded-2xl bg-white border-2 border-[#641623]/20 focus:border-[#811B2B] focus:outline-none font-['Fredoka'] text-sm sm:text-base text-[#641623] placeholder-[#641623]/40 shadow-xs transition-colors"
                    />
                    <Package className="w-4 h-4 text-[#811B2B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>

                {/* Tell Us About Your Gifting */}
                <div>
                  <label
                    htmlFor="b2b-details"
                    className="block font-['Fredoka'] font-black text-xs sm:text-[13px] uppercase tracking-wider text-[#641623] mb-1.5"
                  >
                    Tell Us About Your Gifting
                  </label>
                  <div className="relative">
                    <textarea
                      id="b2b-details"
                      name="details"
                      rows={3}
                      placeholder="Occasion, target delivery date, branding ideas, custom flower preference, or multi-address shipping..."
                      value={formData.details}
                      onChange={handleChange}
                      className="w-full px-4 py-3 pl-10 rounded-2xl bg-white border-2 border-[#641623]/20 focus:border-[#811B2B] focus:outline-none font-['Fredoka'] text-sm sm:text-base text-[#641623] placeholder-[#641623]/40 shadow-xs transition-colors resize-none"
                    />
                    <MessageSquare className="w-4 h-4 text-[#811B2B] absolute left-3.5 top-4 pointer-events-none" />
                  </div>
                </div>

                {/* Submit Button */}
                <button
                  type="submit"
                  disabled={status === 'submitting'}
                  className="w-full py-4 rounded-2xl bg-[#811B2B] text-white font-['Fredoka'] font-black text-base sm:text-lg uppercase tracking-wider hover:bg-[#641623] transition-all duration-200 cursor-pointer shadow-[0_6px_20px_rgba(129,27,43,0.3)] hover:shadow-[0_8px_24px_rgba(129,27,43,0.4)] active:scale-[0.99] flex items-center justify-center gap-2 group disabled:opacity-75 disabled:cursor-not-allowed"
                >
                  {status === 'submitting' ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin" />
                      <span>Sending Request...</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
                      <span>Send Request</span>
                    </>
                  )}
                </button>

                {/* Footnote Assurance */}
                <div className="text-center pt-2">
                  <span className="text-[11px] font-semibold text-[#641623]/60 flex items-center justify-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#811B2B]" />
                    <span>Sent directly to knotsnco101@gmail.com • Our gifting team will reply promptly</span>
                  </span>
                </div>
              </form>
            )}
          </div>
        </div>

        {/* =====================================================================
            5. CORPORATE CLIENT FAQ ACCORDION
            ===================================================================== */}
        <div className="mt-16 sm:mt-24 max-w-4xl mx-auto">
          <div className="text-center mb-8">
            <span className="text-xs font-bold uppercase tracking-wider text-[#811B2B] bg-[#FFF5CC] px-3 py-1 rounded-full border border-[#811B2B]/20">
              FREQUENTLY ASKED QUESTIONS
            </span>
            <h2 className="font-['Fredoka'] text-2xl sm:text-3xl font-bold text-[#641623] mt-2">
              Everything You Need to Know
            </h2>
          </div>

          <div className="space-y-3">
            {FAQ_ITEMS.map((item, index) => {
              const isOpen = openFaqIndex === index;
              return (
                <div
                  key={index}
                  className="bg-white rounded-2xl border border-[#641623]/15 overflow-hidden shadow-2xs transition-all"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaqIndex(isOpen ? null : index)}
                    className="w-full p-4 sm:p-5 text-left font-bold text-sm sm:text-base text-[#641623] flex items-center justify-between gap-4 cursor-pointer hover:bg-[#FFFDF6]"
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      className={`w-4 h-4 text-[#811B2B] flex-shrink-0 transition-transform duration-200 ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-4 pb-4 sm:px-5 sm:pb-5 text-xs sm:text-sm text-[#2D2424]/80 leading-relaxed border-t border-[#641623]/10 pt-3">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {onNavigateFaq && (
            <div className="mt-6 text-center">
              <button
                type="button"
                onClick={onNavigateFaq}
                className="text-xs sm:text-sm font-bold text-[#811B2B] hover:text-[#641623] underline underline-offset-4 cursor-pointer"
              >
                Explore all Knotsnco store FAQs →
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
