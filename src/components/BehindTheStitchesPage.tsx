import React, { useRef, useState, useMemo, useCallback } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ShoppingBag,
  Plus,
  Check,
  Clock,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useProducts } from '../context/ProductContext';
import { useCart } from '../context/CartContext';
import { ALL_FAQ_ITEMS } from '../data/faqData';

interface BehindTheStitchesPageProps {
  onNavigateHome: () => void;
  onNavigateShop: (category?: string) => void;
  onNavigateProduct?: (id: string) => void;
  onNavigateFaq?: () => void;
}

interface TransformationPair {
  id: string;
  label: string;
  shopifyHandle: string;
  hoursSpent: string;
  stitchEstimate: string;
  beforeImage: string;
  beforeAlt: string;
  afterImage: string;
  afterAlt: string;
  stages: {
    early: string;
    middle: string;
    finished: string;
  };
}

interface PerspectiveVoice {
  id: string;
  tab: string;
  salutation: string;
  paragraphs: string[];
  signOff: string;
}

interface PracticalFaqItem {
  id: string;
  question: string;
  answer: string;
}

const optimizeShopifyUrl = (url: string, width = 700) => {
  if (!url) return url;
  if (url.includes('cdn.shopify.com') && !url.includes('&width=')) {
    return `${url}&width=${width}&format=webp`;
  }
  return url;
};

const TRANSFORMATION_PAIRS: TransformationPair[] = [
  {
    id: 'full-of-sunshine',
    label: 'Full Of Sunshine',
    shopifyHandle: 'flowers-bouquet-full-of-sunshine',
    hoursSpent: '3–4 hrs crafted',
    stitchEstimate: '680+ loops',
    beforeImage: '/stories/before-full-of-sunshine.webp',
    beforeAlt: 'Close-up of Dadi hands with crochet hook stitching golden-yellow petals on a chocolate-brown sunflower beside cream daisies',
    afterImage: 'https://cdn.shopify.com/s/files/1/0688/9829/1775/files/zpc9P5wW_ZNM0MJ7TRS_2026-09-29_1.jpg?v=1793949872',
    afterAlt: 'Actual Knotsnco Bouquet Full Of Sunshine with crocheted sunflowers and daisies',
    stages: {
      early: 'Hour 01 — Soft milk cotton sits across her lap as she forms each brown center spiral by hand.',
      middle: 'Hour 02 — Afternoon tea beside her; 18 golden petals and white daisies shaped cleanly by touch.',
      finished: 'Hour 04 — Wired bendable stems wrapped in kraft paper and satin. Lasts for years without water.',
    },
  },
  {
    id: 'golden-glow',
    label: 'Golden Glow',
    shopifyHandle: 'flowers-golden-glow',
    hoursSpent: '2.5 hrs crafted',
    stitchEstimate: '520+ knots',
    beforeImage: '/stories/before-golden-glow.webp',
    beforeAlt: 'Close-up of Dadi hands crocheting a large mustard-gold sunflower beside tiny white chamomile florets and sage leaves',
    afterImage: 'https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_HlaGdz4d_1791261152985_uvfj3vvo6fyywq7.jpg?v=1793949877',
    afterAlt: 'Actual Knotsnco Golden Glow sunflower bouquet photographed outdoors',
    stages: {
      early: 'Hour 01 — Using her light 3mm crochet hook in morning window light.',
      middle: 'Hour 02 — Fine leaf veins and chamomile buds stitched tight enough to hold their curl.',
      finished: 'Hour 2.5 — Wrapped ready to gift in Golden Glow — bright cheer for study desks and shelves.',
    },
  },
  {
    id: 'tulip-valley',
    label: 'Tulip Valley',
    shopifyHandle: 'flowers-mini-crochet-tulip-valley',
    hoursSpent: '3 hrs crafted',
    stitchEstimate: '610+ rows',
    beforeImage: '/stories/before-tulip-valley.webp',
    beforeAlt: 'Close-up of Dadi hands crocheting a dusty-rose pink tulip bud beside unwrapped cream tulips and sage leaves',
    afterImage: 'https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_refTGTSD_1791261172997_ip1i5z5roefp22w.jpg?v=1793949970',
    afterAlt: 'Actual Knotsnco Mini Crochet Tulip Valley bouquet in blush paper wrap',
    stages: {
      early: 'Hour 01 — Strand looped twice around her finger so every tulip petal stays plump and uniform.',
      middle: 'Hour 02 — Stuffed softly with fibre-fill and sealed smoothly without visible knots.',
      finished: 'Hour 03 — Five cream and pink tulips tied in blush wrap with an organza bow.',
    },
  },
];

const PERSPECTIVE_VOICES: PerspectiveVoice[] = [
  {
    id: 'dadi',
    tab: "From Dadi's Room",
    salutation: '“I used to stitch only for grandchildren’s winters.”',
    paragraphs: [
      'Nobody imagines a grandmother’s afternoon hobby belongs inside modern apartments — until a young team brought fresh yellow cotton yarn to my door.',
      'Buying Diwali gifts for my grandkids with money I earned right next to my tea tray feels lighter and prouder than anything else.',
    ],
    signOff: '— One of 200+ Dadis in Surat',
  },
  {
    id: 'family',
    tab: 'From Her Daughter',
    salutation: '“Watching Maa take pride in her work changed our home.”',
    paragraphs: [
      'For thirty years she repaired sweaters and knitted booties for the building without ever counting the hours.',
      'Now when a customer orders a bouquet, she sets her spectacles carefully and asks which city her flowers are travelling to today.',
    ],
    signOff: '— Family of a Knotsnco Artisan',
  },
  {
    id: 'knots',
    tab: 'From Knotsnco',
    salutation: '“No factory assembly line — just doorstep deliveries.”',
    paragraphs: [
      'Started in 2019 at age sixteen, Knotsnco delivers soft cotton wool, stuffing, and brass hooks directly to women working from home.',
      'Every piece passes inspection for clean finishes while preserving genuine handmade character.',
    ],
    signOff: '— Team Knotsnco, Surat',
  },
];

const DADI_FAQ_IDS = [
  'delivery-timeline',
  'look-like-photo',
  'do-flowers-last',
  'how-to-care',
  'custom-bouquet',
] as const;

const PRACTICAL_FAQS: PracticalFaqItem[] = DADI_FAQ_IDS.map((faqId) => {
  const match = ALL_FAQ_ITEMS.find((item) => item.id === faqId);
  return {
    id: faqId,
    question: match?.question ?? '',
    answer: match?.answer ?? '',
  };
}).filter((item) => item.question.length > 0);

export const BehindTheStitchesPage: React.FC<BehindTheStitchesPageProps> = ({
  onNavigateHome: _onNavigateHome,
  onNavigateShop,
  onNavigateProduct,
  onNavigateFaq,
}) => {
  const { products } = useProducts();
  const { addToShopifyCart } = useCart();
  const prefersReduced = useReducedMotion();

  const sectionRefs = {
    craft: useRef<HTMLElement>(null),
    faq: useRef<HTMLElement>(null),
  };

  // Intentional comparison slider drag state
  const sliderBoxRef = useRef<HTMLDivElement>(null);
  const isDraggingSlider = useRef(false);

  // Interactive UI State
  const [selectedPairIndex, setSelectedPairIndex] = useState(0);
  const [sliderPercent, setSliderPercent] = useState(50);
  const [isPresetGlide, setIsPresetGlide] = useState(false);
  const [activeVoiceIndex, setActiveVoiceIndex] = useState(0);
  const [openFaqId, setOpenFaqId] = useState<string | null>('delivery-timeline');
  const [addedIds, setAddedIds] = useState<Record<string, boolean>>({});

  const currentPair = TRANSFORMATION_PAIRS[selectedPairIndex];
  const liveSliderProduct = useMemo(
    () =>
      products.find(
        (p) =>
          p.handle === currentPair.shopifyHandle ||
          p.name.toLowerCase() === currentPair.label.toLowerCase()
      ),
    [products, currentPair]
  );
  const resolvedSliderAfterImage = optimizeShopifyUrl(
    liveSliderProduct?.image || currentPair.afterImage,
    900
  );

  const currentVoice = PERSPECTIVE_VOICES[activeVoiceIndex];

  // Quick Add handler connected directly to Shopify Cart
  const handleQuickAdd = useCallback(
    async (item: { id: string; variantId?: string }, e?: React.MouseEvent) => {
      e?.stopPropagation();
      if (!item.variantId) {
        console.warn('[BehindTheStitchesPage] Missing variantId for quick add:', item.id);
        return;
      }

      try {
        await addToShopifyCart(item.variantId, 1);
        setAddedIds((prev) => ({ ...prev, [item.id]: true }));
        setTimeout(() => {
          setAddedIds((prev) => ({ ...prev, [item.id]: false }));
        }, 1500);
      } catch (err) {
        console.error('[BehindTheStitchesPage] Failed to add item to Shopify cart:', err);
      }
    },
    [addToShopifyCart]
  );

  // Scoped horizontal comparison slider drag handler (does NOT hijack vertical touch scrolling)
  const updateSliderFromClientX = useCallback((clientX: number) => {
    const box = sliderBoxRef.current;
    if (!box) return;
    setIsPresetGlide(false);
    const rect = box.getBoundingClientRect();
    const pct = Math.round(((clientX - rect.left) / rect.width) * 100);
    setSliderPercent(Math.max(6, Math.min(94, pct)));
  }, []);

  const handleSliderPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch') return; // Touch users use the dedicated thumb scrubber or explicit drag handle
    isDraggingSlider.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    updateSliderFromClientX(e.clientX);
  };

  const handleSliderPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingSlider.current) return;
    updateSliderFromClientX(e.clientX);
  };

  const handleSliderPointerUp = () => {
    isDraggingSlider.current = false;
  };

  const handleSliderHandleTouchMove = (e: React.TouchEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    updateSliderFromClientX(e.touches[0].clientX);
  };

  const scrollToSection = (key: keyof typeof sectionRefs) => {
    sectionRefs[key].current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const currentStageCopy =
    sliderPercent >= 68
      ? currentPair.stages.early
      : sliderPercent > 34
        ? currentPair.stages.middle
        : currentPair.stages.finished;

  const currentStageLabel =
    sliderPercent >= 68
      ? "Stage 1 · In Dadi's Hands"
      : sliderPercent > 34
        ? 'Stage 2 · Afternoon Patience'
        : 'Stage 3 · Ready to Keep';

  return (
    <div className="relative w-full min-h-screen bg-[#FBF8CF] text-[#2D2424] font-body overflow-x-hidden">
      {/* =====================================================================
          1. COMPACT RESPONSIVE EDITORIAL OPENING
          (Top padding clears Header's -mb-4 floating nav cleanly)
          ===================================================================== */}
      <section className="max-w-6xl mx-auto px-4 sm:px-8 lg:px-12 pt-9 sm:pt-12 lg:pt-14 pb-8 sm:pb-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-12 items-center">
          {/* Editorial Intro */}
          <div className="lg:col-span-6 text-left space-y-4">
            <p className="font-label text-[11px] sm:text-xs font-medium uppercase tracking-[0.08em] text-[#811B2B]">
              handmade by 200+ dadis in Surat
            </p>

            <h1
              className="font-editorial font-bold text-[#6E122B] tracking-[-0.02em] leading-[1.05]"
              style={{ fontSize: 'clamp(2.05rem, 1.2rem + 3.3vw, 3.8rem)' }}
            >
              <span>Empowering </span>
              <span className="font-script font-bold text-[1.2em] text-[#811B2B] inline-block -rotate-2 px-1">
                Dadis,
              </span>
              <span> one art piece at a time.</span>
            </h1>

            <p className="text-sm sm:text-lg text-[#2D2424]/85 leading-relaxed max-w-xl">
              Instead of factory floors, we deliver soft cotton wool straight to grandmothers and home artisans across Surat — handcrafted stitch by stitch and delivered in 4–7 days (or 8–10 days if crafted fresh when out of stock).
            </p>

            {/* Practical Trust Badges */}
            <div className="flex flex-wrap gap-2 pt-1 text-[11px] sm:text-xs font-bold text-[#641623]">
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#FFFDF8] border border-[#641623]/15">
                <Clock className="w-3.5 h-3.5 text-[#811B2B]" aria-hidden="true" />
                <span>4–7 Days Delivery (8–10 Days Made Fresh)</span>
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#FFFDF8] border border-[#641623]/15">
                <Sparkles className="w-3.5 h-3.5 text-[#811B2B]" aria-hidden="true" />
                <span>100% Cotton Yarn</span>
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#FFFDF8] border border-[#641623]/15">
                <ShieldCheck className="w-3.5 h-3.5 text-[#811B2B]" aria-hidden="true" />
                <span>Never Wilts</span>
              </span>
            </div>
          </div>

          {/* Framed Dadi Craft Photo (appears above CTA on mobile, right column on desktop) */}
          <div className="lg:col-span-6 flex justify-center lg:justify-end">
            <motion.figure
              initial={prefersReduced ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4 }}
              className="relative w-full max-w-[340px] sm:max-w-[390px] bg-[#FFFDF8] p-3 sm:p-4 pb-5 sm:pb-6 rounded-[6px] border border-[#641623]/12 shadow-[0_18px_45px_rgba(100,22,35,0.12)] -rotate-1"
            >
              <span
                aria-hidden="true"
                className="hidden sm:block absolute -top-2.5 left-6 w-16 h-5 bg-[#F3DF99]/85 border border-[#D4B86A]/40 -rotate-12 pointer-events-none"
              />
              <span
                aria-hidden="true"
                className="hidden sm:block absolute -top-2 right-6 w-14 h-5 bg-[#F3DF99]/85 border border-[#D4B86A]/40 rotate-12 pointer-events-none"
              />
              <div className="overflow-hidden bg-[#EFE6DC] aspect-[4/3.8] sm:aspect-[4/4.1]">
                <picture>
                  <source srcSet="/stories/artisan-2-hands-magic.webp" type="image/webp" />
                  <img
                    src="/stories/artisan-2-hands-magic.png"
                    alt="Macro portrait of Dadi hands guiding lilac yarn stitch by stitch"
                    loading="eager"
                    className="w-full h-full object-cover"
                  />
                </picture>
              </div>
              <figcaption className="mt-3 sm:mt-4 px-1 flex items-baseline justify-between gap-2">
                <span className="font-handwritten font-semibold text-xl sm:text-2xl text-[#641623]">
                  Forty years of craft in every loop.
                </span>
                <span className="text-[10px] sm:text-[11px] font-bold tracking-widest uppercase text-[#811B2B]/60 flex-shrink-0">
                  Surat
                </span>
              </figcaption>
            </motion.figure>
          </div>
        </div>

        {/* Centered Action CTA + Editorial Downward Scroll Guide */}
        <div className="mt-7 sm:mt-9 flex flex-col items-center text-center gap-3.5">
          <button
            type="button"
            onClick={() => onNavigateShop('all')}
            className="inline-flex items-center justify-center gap-2.5 min-h-[48px] px-7 sm:px-8 py-3 rounded-full bg-[#811B2B] text-white font-bold text-sm sm:text-base shadow-[0_6px_18px_rgba(129,27,43,0.24)] hover:bg-[#641623] active:scale-[0.98] transition-all cursor-pointer"
          >
            <ShoppingBag className="w-4 h-4" aria-hidden="true" />
            <span>Shop Dadi&apos;s Crafts</span>
          </button>

          <button
            type="button"
            onClick={() => scrollToSection('craft')}
            className="group inline-flex flex-col items-center gap-1 pt-0.5 text-[#641623]/80 hover:text-[#641623] transition-colors cursor-pointer focus:outline-none"
          >
            <span className="font-handwritten font-semibold text-xl sm:text-2xl text-[#811B2B] leading-snug">
              scroll to see how it&apos;s made
            </span>
            <span className="w-7 h-7 rounded-full border border-[#641623]/20 bg-[#FFFDF8]/80 flex items-center justify-center transition-transform duration-300 group-hover:translate-y-0.5 motion-safe:animate-bounce">
              <ChevronDown className="w-4 h-4 text-[#811B2B]" aria-hidden="true" />
            </span>
          </button>
        </div>
      </section>

      {/* =====================================================================
          3. ACT 2 — LIVE SHOPIFY BOUQUET TRANSFORMATION SLIDER (No Touch Scroll Hijack!)
          ===================================================================== */}
      <section ref={sectionRefs.craft} className="max-w-5xl mx-auto px-3.5 sm:px-8 lg:px-10 py-10 sm:py-16 border-t border-[#641623]/10 scroll-mt-14">
        <div className="text-center max-w-2xl mx-auto mb-6 sm:mb-8 space-y-2">
          <p className="font-label text-[11px] sm:text-xs font-medium uppercase tracking-[0.08em] text-[#811B2B]">
            Before vs After
          </p>
          <h2 className="font-heading-playful font-bold text-[clamp(1.5rem,2.5vw,1.875rem)] text-[#6E122B] leading-[1.15]">
            <span>From loose cotton thread to </span>
            <span className="font-script font-bold text-[1.22em] text-[#811B2B] inline-block -rotate-1">
              your room
            </span>
          </h2>
        </div>

        {/* Pair Selector Pills */}
        <div className="flex flex-wrap justify-center gap-2 mb-5">
          {TRANSFORMATION_PAIRS.map((pair, idx) => {
            const active = idx === selectedPairIndex;
            return (
              <button
                key={pair.id}
                type="button"
                aria-pressed={active}
                onClick={() => setSelectedPairIndex(idx)}
                className={`flex-none min-h-[40px] px-3.5 sm:px-4.5 py-1.5 rounded-full text-xs sm:text-sm font-bold border transition-colors cursor-pointer whitespace-nowrap ${active
                  ? 'bg-[#641623] text-[#FBF8CF] border-[#641623]'
                  : 'bg-[#FFFDF8] text-[#641623] border-[#641623]/20 hover:bg-[#FFF5CC]'
                  }`}
              >
                {pair.label}
              </button>
            );
          })}
        </div>

        {/* Interactive Box */}
        <div className="max-w-3xl mx-auto bg-[#FFFDF8] p-3 sm:p-5 rounded-[24px] sm:rounded-[34px] border border-[#641623]/12 shadow-[0_18px_48px_rgba(100,22,35,0.09)]">
          {/* Split Comparison Image — touch-pan-y preserves vertical scrolling on mobile! */}
          <div
            ref={sliderBoxRef}
            onPointerDown={handleSliderPointerDown}
            onPointerMove={handleSliderPointerMove}
            onPointerUp={handleSliderPointerUp}
            onPointerCancel={handleSliderPointerUp}
            className="relative w-full aspect-[4/3.7] sm:aspect-[16/11] max-h-[58dvh] rounded-[18px] sm:rounded-[24px] overflow-hidden bg-[#EFE6DC] select-none touch-pan-y sm:cursor-ew-resize"
          >
            {/* Underlayer: Actual Shopify Bouquet Image */}
            <img
              src={resolvedSliderAfterImage}
              alt={liveSliderProduct?.name || currentPair.afterAlt}
              className="absolute inset-0 w-full h-full object-cover object-center pointer-events-none"
              loading="eager"
              decoding="async"
            />

            {/* Overlayer: Dadi Crafting Yarn */}
            <div
              className={`absolute inset-0 pointer-events-none ${isPresetGlide ? 'transition-[clip-path] duration-300 ease-out' : ''}`}
              style={{ clipPath: `inset(0 ${100 - sliderPercent}% 0 0)` }}
            >
              <img
                src={currentPair.beforeImage}
                alt={currentPair.beforeAlt}
                className="w-full h-full object-cover object-[50%_58%]"
                loading="eager"
                decoding="async"
              />
            </div>

            {/* Side Badges */}
            <div className="absolute top-2.5 left-2.5 sm:top-4 sm:left-4 px-2.5 sm:px-3 py-1 rounded-full bg-[#2D2424]/80 text-[#FBF8CF] text-[10px] sm:text-xs font-bold pointer-events-none">
              In Dadi&apos;s Hands
            </div>
            <div className="absolute top-2.5 right-2.5 sm:top-4 sm:right-4 px-2.5 sm:px-3 py-1 rounded-full bg-[#FFFDF8]/92 text-[#641623] text-[10px] sm:text-xs font-bold pointer-events-none shadow-2xs">
              In Your Room
            </div>

            {/* Seam Divider + Mobile Touch Grab Knob */}
            <div
              className={`absolute top-0 bottom-0 w-[2.5px] bg-[#FFFDF8] shadow-[0_0_10px_rgba(45,36,36,0.35)] pointer-events-none ${isPresetGlide ? 'transition-[left] duration-300 ease-out' : ''}`}
              style={{ left: `${sliderPercent}%`, transform: 'translateX(-50%)' }}
            >
              <button
                type="button"
                aria-label="Drag comparison handle"
                onTouchMove={handleSliderHandleTouchMove}
                className="pointer-events-auto touch-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-[#FFFDF8] border-2 border-[#641623] shadow-lg flex items-center justify-center text-[#641623] cursor-ew-resize active:scale-105"
              >
                <ChevronLeft className="w-4 h-4 -mr-1" aria-hidden="true" />
                <ChevronRight className="w-4 h-4 -ml-1" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Native Dedicated Range Scrubber (Clean, Accessible, Zero Scroll Hijack) */}
          <div className="mt-3 px-1">
            <label htmlFor="dadi-craft-scrubber" className="sr-only">
              Slide between Dadi crafting yarn and finished {currentPair.label} bouquet
            </label>
            <input
              id="dadi-craft-scrubber"
              type="range"
              min={6}
              max={94}
              step={1}
              value={sliderPercent}
              aria-valuetext={`${sliderPercent}% — ${currentStageLabel}`}
              onChange={(e) => {
                setIsPresetGlide(false);
                setSliderPercent(Number(e.target.value));
              }}
              style={
                {
                  '--slider-progress': `${((sliderPercent - 6) / 88) * 100}%`,
                  '--slider-fill-color': '#E3CFC0',
                  '--slider-track-color': '#EFE4D6',
                } as React.CSSProperties
              }
              className="knots-range-slider"
            />
          </div>

          {/* Stage Story + Direct Order Action */}
          <div className="mt-1 px-1 sm:px-2 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
              <span className="text-[#811B2B]">{currentStageLabel}</span>
              <span className="text-[#641623]/70">
                {currentPair.hoursSpent} · {currentPair.stitchEstimate}
              </span>
            </div>

            <p className="text-sm sm:text-base text-[#2D2424]/85 leading-relaxed">
              {currentStageCopy}
            </p>

            {/* Quick Stage Buttons + Live Buy Now / View Bouquet */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-2 border-t border-[#641623]/10">
              <div className="grid grid-cols-3 gap-1.5 sm:flex sm:gap-2">
                {[
                  { label: '01 · Yarn', val: 88, active: sliderPercent >= 68 },
                  { label: '02 · Loops', val: 50, active: sliderPercent > 34 && sliderPercent < 68 },
                  { label: '03 · Finished', val: 12, active: sliderPercent <= 34 },
                ].map((st) => (
                  <button
                    key={st.label}
                    type="button"
                    aria-pressed={st.active}
                    onClick={() => {
                      setIsPresetGlide(true);
                      setSliderPercent(st.val);
                    }}
                    className={`min-h-[38px] px-3 rounded-xl border text-[11px] sm:text-xs font-bold cursor-pointer transition-colors ${st.active
                      ? 'bg-[#FFF5CC] border-[#641623]/45 text-[#641623]'
                      : 'bg-[#FBF8CF]/60 hover:bg-[#FFF5CC] border-[#641623]/15 text-[#641623]/75'
                      }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>

              {liveSliderProduct && (
                <div className="flex items-center justify-between sm:justify-end gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onNavigateProduct?.(liveSliderProduct.handle || liveSliderProduct.id)
                    }
                    className="text-xs font-bold text-[#811B2B] underline underline-offset-4 cursor-pointer px-2 py-1"
                  >
                    View details
                  </button>
                  <button
                    type="button"
                    onClick={() => handleQuickAdd(liveSliderProduct)}
                    className="inline-flex items-center gap-1.5 min-h-[38px] px-4 rounded-full bg-[#641623] text-[#FBF8CF] text-xs font-bold hover:bg-[#811B2B] active:scale-95 transition-all cursor-pointer"
                  >
                    {addedIds[liveSliderProduct.id] ? (
                      <>
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Added to Bag</span>
                      </>
                    ) : (
                      <>
                        <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Add Bouquet · ₹{liveSliderProduct.price.toLocaleString('en-IN')}</span>
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          3. ACT 3 — THREE-VOICE LETTER + PRACTICAL CARE FAQ (FAQs LAST)
          ===================================================================== */}
      <section ref={sectionRefs.faq} className="max-w-6xl mx-auto px-3.5 sm:px-8 lg:px-12 py-12 sm:py-20 border-t border-[#641623]/10 scroll-mt-14">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          {/* First / Left: Compact Three-Voice Letter */}
          <div className="lg:col-span-6 bg-[#FFFDF8] rounded-[24px] border border-[#641623]/15 p-5 sm:p-7 shadow-xs">
            <div className="flex items-center justify-between gap-3 pb-4 border-b border-[#641623]/10">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#811B2B]">
                  In Three Voices · Surat
                </p>
                <h2 className="mt-1 font-heading-playful font-bold text-[clamp(1.5rem,2.5vw,1.875rem)] text-[#6E122B] leading-[1.15]">
                  Why we chose homes over factories
                </h2>
              </div>
              <img
                src="/knotsnco_mascot_transparent.gif"
                alt="Knotsnco mascot"
                className="w-12 h-12 object-contain flex-shrink-0"
                loading="lazy"
              />
            </div>

            <div className="flex flex-wrap gap-1.5 py-4 border-b border-[#641623]/8">
              {PERSPECTIVE_VOICES.map((voice, idx) => {
                const selected = idx === activeVoiceIndex;
                return (
                  <button
                    key={voice.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setActiveVoiceIndex(idx)}
                    className={`flex-none min-h-[36px] px-3.5 py-1 rounded-full text-xs font-bold border transition-colors cursor-pointer whitespace-nowrap ${selected
                      ? 'bg-[#FFF5CC] text-[#641623] border-[#641623]'
                      : 'bg-transparent text-[#641623]/70 border-[#641623]/15 hover:text-[#641623]'
                      }`}
                  >
                    {voice.tab}
                  </button>
                );
              })}
            </div>

            <div className="pt-4 space-y-3 text-left">
              <p className="font-tagline italic text-xl sm:text-2xl text-[#811B2B] leading-snug">
                {currentVoice.salutation}
              </p>
              <div className="space-y-2.5 text-xs sm:text-sm text-[#2D2424]/85 leading-relaxed">
                {currentVoice.paragraphs.map((p, i) => (
                  <p key={i}>{p}</p>
                ))}
              </div>
              <p className="pt-1 text-xs font-bold text-[#641623]/75">{currentVoice.signOff}</p>
            </div>
          </div>

          {/* Last / Right: Real Practical Ordering & Care Answers (FAQs) */}
          <div className="lg:col-span-6 bg-[#FFFDF8] rounded-[24px] border border-[#641623]/15 p-5 sm:p-7 shadow-xs">
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#811B2B]">
              Practical Guide
            </p>
            <h2 className="mt-1 font-heading-playful font-bold text-[clamp(1.5rem,2.5vw,1.875rem)] text-[#6E122B] leading-[1.15] mb-4">
              Before you gift handmade
            </h2>

            <div className="divide-y divide-[#641623]/10">
              {PRACTICAL_FAQS.map((faq) => {
                const isOpen = openFaqId === faq.id;
                return (
                  <div key={faq.id} className="py-3">
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => setOpenFaqId(isOpen ? null : faq.id)}
                      className="w-full text-left flex items-center justify-between gap-3 py-1 font-bold text-sm sm:text-base text-[#641623] cursor-pointer"
                    >
                      <span>{faq.question}</span>
                      <ChevronDown
                        aria-hidden="true"
                        className={`w-4 h-4 text-[#811B2B] flex-shrink-0 transition-transform duration-150 ${isOpen ? 'rotate-180' : ''
                          }`}
                      />
                    </button>
                    {isOpen && (
                      <p className="mt-2 text-xs sm:text-sm text-[#2D2424]/80 leading-relaxed pr-4">
                        {faq.answer}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>

            {onNavigateFaq && (
              <div className="pt-3 mt-2 border-t border-[#641623]/10">
                <button
                  type="button"
                  onClick={onNavigateFaq}
                  className="inline-flex items-center gap-1.5 min-h-[44px] text-xs sm:text-sm font-bold text-[#811B2B] hover:text-[#641623] hover:underline cursor-pointer"
                >
                  <span>Read all 26 FAQs</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Clean Bottom CTA */}
        <div className="mt-10 sm:mt-14 text-center">
          <button
            type="button"
            onClick={() => onNavigateShop('all')}
            className="inline-flex items-center justify-center gap-2 min-h-[46px] px-8 py-3 rounded-full bg-[#811B2B] text-white font-bold text-sm sm:text-base shadow-md hover:bg-[#641623] active:scale-97 transition-all cursor-pointer"
          >
            <ShoppingBag className="w-4 h-4" aria-hidden="true" />
            <span>Explore Full Handmade Store</span>
          </button>
        </div>
      </section>
    </div>
  );
};
