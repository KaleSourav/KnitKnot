import React, { useState } from 'react';
import { COLLECTION_ROUTES, buildRouteUrl, handleSpaLinkClick, type PageId } from '../utils/routes';
import {
  buildKnotsnclubUrl,
  buildMainStoreUrl,
  isYarnCollectionSlug,
} from '../utils/storefrontHost';
import { buildWhatsAppUrl } from '../../shared/contact';

// Exact full-screen scalloped cloud path extracted directly from reference (viewBox: 0 0 1440 140)
const EXACT_FULLSCREEN_CLOUD_PATH =
  'M 0,36 ' +
  'Q 30,10 60,36 Q 90,10 120,36 Q 150,10 180,36 Q 210,10 240,36 Q 270,10 300,36 Q 330,10 360,36 ' +
  'Q 390,10 420,36 Q 450,10 480,36 Q 510,10 540,36 Q 570,10 600,36 Q 630,10 660,36 Q 690,10 720,36 ' +
  'Q 750,10 780,36 Q 810,10 840,36 Q 870,10 900,36 Q 930,10 960,36 Q 990,10 1020,36 Q 1050,10 1080,36 ' +
  'Q 1110,10 1140,36 Q 1170,10 1200,36 Q 1230,10 1260,36 Q 1290,10 1320,36 Q 1350,10 1380,36 Q 1410,10 1440,36 ' +
  'L 1440,104 ' +
  'Q 1410,130 1380,104 Q 1350,130 1320,104 Q 1290,130 1260,104 Q 1230,130 1200,104 Q 1170,130 1140,104 Q 1110,130 1080,104 ' +
  'Q 1050,130 1020,104 Q 990,130 960,104 Q 930,130 900,104 Q 870,130 840,104 Q 810,130 780,104 Q 750,130 720,104 ' +
  'Q 690,130 660,104 Q 630,130 600,104 Q 570,130 540,104 Q 510,130 480,104 Q 450,130 420,104 Q 390,130 360,104 ' +
  'Q 330,130 300,104 Q 270,130 240,104 Q 210,130 180,104 Q 150,130 120,104 Q 90,130 60,104 Q 30,130 0,104 ' +
  'Z';

// Continuous upward scallop wave for the top border of the maroon footer (viewBox: 0 0 1440 60)
const FOOTER_SCALLOP_WAVE =
  'M 0,60 L 0,32 ' +
  'Q 45,4 90,32 Q 135,4 180,32 Q 225,4 270,32 Q 315,4 360,32 ' +
  'Q 405,4 450,32 Q 495,4 540,32 Q 585,4 630,32 Q 675,4 720,32 ' +
  'Q 765,4 810,32 Q 855,4 900,32 Q 945,4 990,32 Q 1035,4 1080,32 ' +
  'Q 1125,4 1170,32 Q 1215,4 1260,32 Q 1305,4 1350,32 Q 1395,4 1440,32 ' +
  'L 1440,60 Z';

interface FooterProps {
  onNavigate?: (page: PageId, categoryOrTab?: string) => void;
  isKnotsnclub?: boolean;
}

const MASCOT_FOOTER_NOTES = [
  { text: 'thanks for blooming by!', sub: 'made slow in surat', withHeart: true, isTopPrompt: false },
  { text: '200+ dadis stitched the love', sub: 'one loop at a time', withHeart: false, isTopPrompt: false },
  { text: 'take a flower for the road', sub: 'never wilts ✿', withHeart: false, isTopPrompt: false },
  { text: 'every petal tells a story', sub: '100% handmade', withHeart: false, isTopPrompt: false },
  { text: 'back to the top, friend?', sub: 'tap to float up ↑', withHeart: false, isTopPrompt: true },
] as const;

export const Footer: React.FC<FooterProps> = ({ onNavigate, isKnotsnclub = false }) => {
  const [email, setEmail] = useState('');
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [noteIdx, setNoteIdx] = useState(0);
  const [hopCount, setHopCount] = useState(0);

  const activeNote = MASCOT_FOOTER_NOTES[noteIdx];

  const handleMascotClick = () => {
    setHopCount((c) => c + 1);
    setNoteIdx((idx) => (idx + 1) % MASCOT_FOOTER_NOTES.length);
  };

  const handleScrollTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (email.trim()) {
      setIsSubscribed(true);
      setEmail('');
      setTimeout(() => setIsSubscribed(false), 4000);
    }
  };

  return (
    <footer id="section-footer" className="relative w-full bg-[#FBF8CF] text-white font-ui overflow-hidden pt-4">
      {/* =========================================================================
          1. NEWSLETTER BANNER: "stay in the loop" (Full-Screen Scalloped Cloud Band)
         ========================================================================= */}
      <div className="relative w-full z-20">
        <div className="relative w-full min-h-[160px] sm:min-h-[145px] md:min-h-[155px] flex items-center justify-center">
          {/* Full Screen Exact Cloud SVG Background */}
          <svg
            viewBox="0 0 1440 140"
            fill="none"
            preserveAspectRatio="none"
            className="absolute inset-0 w-full h-full pointer-events-none"
          >
            <path d={EXACT_FULLSCREEN_CLOUD_PATH} fill="#DBEFF8" />
          </svg>

          {/* Centered responsive content container matching reference */}
          <div className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-7 flex flex-col lg:flex-row items-center justify-between gap-4 sm:gap-6 lg:gap-10">
            {/* Left Content: Vertically centered Envelope Icon + Heading + Description */}
            <div className="flex flex-col sm:flex-row items-center gap-2.5 sm:gap-5 text-center sm:text-left w-full lg:w-auto">
              {/* Mobile: icon + heading side-by-side, desktop: centered beside heading + description */}
              <div className="flex sm:hidden items-center justify-center gap-2.5">
                <div className="w-10 h-8 rounded-xl border-2 border-[#641623] bg-transparent flex items-center justify-center flex-shrink-0 text-[#641623]">
                  <svg
                    className="w-5 h-5"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <rect x="2" y="4" width="20" height="16" rx="4" />
                    <path d="M22 7l-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
                  </svg>
                </div>
                <h3 className="font-editorial text-2xl font-extrabold text-[#6E122B] tracking-[-0.02em] leading-none lowercase">
                  stay in the loop
                </h3>
              </div>

              {/* Desktop Rounded Envelope Icon — vertically centered with text group */}
              <div className="hidden sm:flex w-14 h-12 rounded-xl border-2 border-[#641623] bg-transparent items-center justify-center flex-shrink-0 text-[#641623]">
                <svg
                  className="w-7 h-7"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <rect x="2" y="4" width="20" height="16" rx="4" />
                  <path d="M22 7l-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
                </svg>
              </div>

              <div className="flex flex-col justify-center">
                <h3 className="hidden sm:block font-editorial text-3xl md:text-[2.25rem] font-extrabold text-[#6E122B] tracking-[-0.02em] leading-[1.05] lowercase">
                  stay in the loop
                </h3>
                <p className="font-body text-xs sm:text-sm md:text-[15px] text-[#641623]/80 font-normal sm:mt-1 lowercase leading-snug max-w-md">
                  new drops, special offers and little stories from our studio.
                </p>
              </div>
            </div>

            {/* Right Form: Pill Input + Sign up Button (vertically centered, rays positioned cleanly above button) */}
            <div className="relative w-full lg:w-auto flex flex-col sm:flex-row items-center justify-center flex-shrink-0">
              <form
                onSubmit={handleSubmit}
                className="relative flex flex-col sm:flex-row items-stretch sm:items-center gap-2 sm:gap-0 bg-white sm:rounded-full rounded-2xl p-2 sm:p-1.5 border border-[#641623]/15 shadow-sm max-w-md w-full lg:min-w-[380px]"
              >
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="your email address"
                  required
                  aria-label="Email address for newsletter"
                  className="flex-1 min-w-0 bg-transparent px-3.5 sm:px-5 py-2.5 text-sm text-[#641623] placeholder-[#641623]/50 focus:outline-none lowercase font-medium"
                />

                <div className="relative flex-shrink-0">
                  {/* Cute 3 red accent rays cleanly anchored above the sign-up button (never clipped by the pill) */}
                  <div
                    aria-hidden="true"
                    className="hidden sm:flex absolute -top-5 left-1/2 -translate-x-1/2 pointer-events-none gap-1.5 items-end"
                  >
                    <span className="w-[2px] h-2.5 bg-[#641623] rotate-[-24deg] rounded-full" />
                    <span className="w-[2px] h-3.5 bg-[#641623] -translate-y-0.5 rounded-full" />
                    <span className="w-[2px] h-2.5 bg-[#641623] rotate-[24deg] rounded-full" />
                  </div>
                  <button
                    type="submit"
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 sm:gap-2 bg-[#641623] hover:bg-[#7e1c2d] active:scale-95 text-white font-ui text-xs sm:text-sm font-semibold uppercase tracking-[0.05em] px-5 sm:px-7 py-2.5 sm:py-3 rounded-full transition-all duration-200 shadow-sm cursor-pointer whitespace-nowrap"
                  >
                    <span>{isSubscribed ? 'joined!' : 'sign up'}</span>
                    <svg
                      className="w-3.5 h-3.5 sm:w-4 sm:h-4 transition-transform duration-200 group-hover:translate-x-1"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <line x1="5" y1="12" x2="19" y2="12" />
                      <polyline points="12 5 19 12 12 19" />
                    </svg>
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      </div>

      {/* =========================================================================
          2. SCALLOPED WAVE DIVIDER (Top Edge of Maroon Footer)
         ========================================================================= */}
      <div className="relative w-full -mt-2 sm:-mt-3 z-10 leading-none">
        <svg
          viewBox="0 0 1440 60"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          preserveAspectRatio="none"
          className="w-full h-10 sm:h-14 md:h-16 block"
        >
          <path d={FOOTER_SCALLOP_WAVE} fill="#641623" />
        </svg>
      </div>

      {/* =========================================================================
          3. MAIN MAROON FOOTER BODY (#641623)
         ========================================================================= */}
      <div className="w-full bg-[#641623] pt-6 sm:pt-8 pb-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Main 5-Column Grid Layout */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start pb-6 sm:pb-8 lg:pb-8">
            {/* Column 1: Brand Info (Spans 4 columns on desktop with vertical divider) */}
            <div className="lg:col-span-4 flex flex-col items-start text-left lg:border-r lg:border-white/20 lg:pr-10">
              {/* Wordmark Logo in White (Exact same custom font as 2nd photo logo) */}
              <a
                href="/"
                onClick={(e) => handleSpaLinkClick(e, () => onNavigate?.('home'))}
                className="inline-block transition-opacity duration-200 hover:opacity-90 cursor-pointer"
              >
                <img
                  src="/logo-knotsnco-white.png"
                  alt="knotsnco."
                  className="h-10 sm:h-12 w-auto object-contain"
                />
              </a>

              {/* Sub-tagline */}
              <span className="text-white/80 text-xs sm:text-sm font-medium tracking-wide lowercase mt-1.5">
                everything crochet
              </span>

              {/* Description */}
              <p className="text-white/85 text-sm sm:text-base font-normal leading-relaxed lowercase mt-4 max-w-sm">
                handmade crochet gifts, accessories and little joys for a brighter, kinder everyday.
              </p>

              {/* Social Media Outline Icons (Instagram, YouTube, WhatsApp) */}
              <div className="flex items-center gap-3 mt-6">
                {/* Instagram */}
                <a
                  href="https://www.instagram.com/knotsnco._/"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Instagram"
                  className="w-9 h-9 rounded-lg border border-white/30 flex items-center justify-center text-white hover:bg-white hover:text-[#641623] hover:border-white transition-all duration-200 hover:scale-105"
                >
                  <svg
                    className="w-4 h-4"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
                    <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                    <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
                  </svg>
                </a>

                {/* YouTube */}
                <a
                  href="#"
                  aria-label="YouTube"
                  className="w-9 h-9 rounded-lg border border-white/30 flex items-center justify-center text-white hover:bg-white hover:text-[#641623] hover:border-white transition-all duration-200 hover:scale-105"
                >
                  <svg
                    className="w-4 h-4"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <rect x="2" y="4" width="20" height="16" rx="4" />
                    <polygon points="10 9 15 12 10 15 10 9" fill="currentColor" stroke="none" />
                  </svg>
                </a>

                {/* WhatsApp */}
                <a
                  href={buildWhatsAppUrl("Hi Knotsnco team! I have an inquiry.")}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="WhatsApp"
                  className="w-9 h-9 rounded-lg border border-white/30 flex items-center justify-center text-white hover:bg-white hover:text-[#641623] hover:border-white transition-all duration-200 hover:scale-105"
                >
                  <svg
                    className="w-4 h-4"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
                  </svg>
                </a>
              </div>
            </div>

            {/* Link Columns (Spans 8 columns on large screens) */}
            <div className="lg:col-span-8 grid grid-cols-2 sm:grid-cols-4 gap-6 sm:gap-8 text-left">
              {/* Column 2: shop */}
              <nav aria-label="Shop collections">
                <h4 className="font-editorial text-xl sm:text-2xl font-bold text-white lowercase tracking-[-0.02em] mb-3 sm:mb-4">
                  shop
                </h4>
                <ul className="space-y-2 text-sm sm:text-base text-white/80 lowercase">
                  <li>
                    {isKnotsnclub ? (
                      <a
                        href={buildMainStoreUrl('/shop')}
                        className="hover:text-white transition-colors duration-150 cursor-pointer inline-block"
                      >
                        all products
                      </a>
                    ) : (
                      <a
                        href={buildRouteUrl('shop', 'all')}
                        onClick={(e) => handleSpaLinkClick(e, () => onNavigate?.('shop', 'all'))}
                        className="hover:text-white transition-colors duration-150 cursor-pointer inline-block"
                      >
                        all products
                      </a>
                    )}
                  </li>
                  {COLLECTION_ROUTES.map((col) => {
                    const isYarn = isYarnCollectionSlug(col.slug);
                    if (!isKnotsnclub && isYarn) {
                      return (
                        <li key={col.slug}>
                          <a
                            href={buildKnotsnclubUrl(col.slug === 'yarn' ? '/' : col.path)}
                            className="hover:text-white transition-colors duration-150 cursor-pointer inline-block"
                          >
                            {col.label.toLowerCase()}
                          </a>
                        </li>
                      );
                    }
                    if (isKnotsnclub && !isYarn) {
                      return (
                        <li key={col.slug}>
                          <a
                            href={buildMainStoreUrl(col.path)}
                            className="hover:text-white transition-colors duration-150 cursor-pointer inline-block"
                          >
                            {col.label.toLowerCase()}
                          </a>
                        </li>
                      );
                    }
                    return (
                      <li key={col.slug}>
                        <a
                          href={isKnotsnclub && col.slug === 'yarn' ? '/' : col.path}
                          onClick={(e) => handleSpaLinkClick(e, () => onNavigate?.('shop', col.category))}
                          className="hover:text-white transition-colors duration-150 cursor-pointer inline-block"
                        >
                          {col.label.toLowerCase()}
                        </a>
                      </li>
                    );
                  })}
                </ul>
              </nav>

              {/* Column 3: about */}
              <nav aria-label="About Knotsnco">
                <h4 className="font-editorial text-xl sm:text-2xl font-bold text-white lowercase tracking-[-0.02em] mb-3 sm:mb-4">
                  about
                </h4>
                <ul className="space-y-2 text-sm sm:text-base text-white/80 lowercase">
                  <li>
                    <a
                      href={buildRouteUrl('bouquet-builder')}
                      onClick={(e) => handleSpaLinkClick(e, () => onNavigate?.('bouquet-builder'))}
                      className="hover:text-white transition-colors duration-150 cursor-pointer text-left inline-block"
                    >
                      build your bouquet
                    </a>
                  </li>
                  <li>
                    <a
                      href={buildRouteUrl('artisans')}
                      onClick={(e) => handleSpaLinkClick(e, () => onNavigate?.('artisans'))}
                      className="hover:text-white transition-colors duration-150 cursor-pointer text-left inline-block"
                    >
                      dadi (200+)
                    </a>
                  </li>
                  <li>
                    <a
                      href={buildRouteUrl('b2b')}
                      onClick={(e) => handleSpaLinkClick(e, () => onNavigate?.('b2b'))}
                      className="hover:text-white transition-colors duration-150 cursor-pointer text-left inline-block"
                    >
                      b2b corporate gifting
                    </a>
                  </li>
                  <li>
                    <a
                      href="/#section-story"
                      onClick={(e) =>
                        handleSpaLinkClick(e, () => {
                          onNavigate?.('home');
                          setTimeout(() => {
                            const el = document.getElementById('section-story');
                            if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
                          }, 150);
                        })
                      }
                      className="hover:text-white transition-colors duration-150 cursor-pointer text-left inline-block"
                    >
                      our story
                    </a>
                  </li>
                  <li>
                    <a
                      href={buildRouteUrl('custom-orders')}
                      onClick={(e) => handleSpaLinkClick(e, () => onNavigate?.('custom-orders'))}
                      className="hover:text-white transition-colors duration-150 cursor-pointer text-left inline-block"
                    >
                      custom orders
                    </a>
                  </li>
                </ul>
              </nav>

              {/* Column 4: help */}
              <nav aria-label="Help and policies">
                <h4 className="font-editorial text-xl sm:text-2xl font-bold text-white lowercase tracking-[-0.02em] mb-3 sm:mb-4">
                  help
                </h4>
                <ul className="space-y-2 text-sm sm:text-base text-white/80 lowercase">
                  <li>
                    <a
                      href={buildRouteUrl('policy', 'shipping')}
                      onClick={(e) => handleSpaLinkClick(e, () => onNavigate?.('policy', 'shipping'))}
                      className="hover:text-white transition-colors duration-150 cursor-pointer text-left inline-block"
                    >
                      shipping policy
                    </a>
                  </li>
                  <li>
                    <a
                      href={buildRouteUrl('policy', 'returns')}
                      onClick={(e) => handleSpaLinkClick(e, () => onNavigate?.('policy', 'returns'))}
                      className="hover:text-white transition-colors duration-150 cursor-pointer text-left inline-block"
                    >
                      return &amp; exchange policy
                    </a>
                  </li>
                  <li>
                    <a
                      href={buildRouteUrl('faq')}
                      onClick={(e) => handleSpaLinkClick(e, () => onNavigate?.('faq'))}
                      className="hover:text-white transition-colors duration-150 cursor-pointer text-left inline-block"
                    >
                      faq
                    </a>
                  </li>
                  <li>
                    <a
                      href={buildRouteUrl('account')}
                      onClick={(e) => handleSpaLinkClick(e, () => onNavigate?.('account'))}
                      className="hover:text-white transition-colors duration-150 inline-block"
                    >
                      my orders / track order
                    </a>
                  </li>
                </ul>
              </nav>

              {/* Column 5: contact */}
              <div>
                <h4 className="font-editorial text-xl sm:text-2xl font-bold text-white lowercase tracking-[-0.02em] mb-3 sm:mb-4">
                  contact
                </h4>
                <ul className="space-y-2 text-sm sm:text-base text-white/80 lowercase">
                  <li>
                    <a
                      href="mailto:knotsnco101@gmail.com"
                      className="hover:text-white transition-colors duration-150 underline underline-offset-4 decoration-white/40 break-words"
                    >
                      knotsnco101@gmail.com
                    </a>
                  </li>
                  <li>
                    <a
                      href={buildWhatsAppUrl("Hi Knotsnco team! I have an inquiry.")}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-white transition-colors duration-150 underline underline-offset-4 decoration-white/40"
                    >
                      whatsapp: 87804 06864
                    </a>
                  </li>
                  <li className="text-white/70">
                    surat, india
                  </li>
                </ul>
              </div>
            </div>
          </div>

          {/* =====================================================================
              3.5 CREATIVE MASCOT & STITCHED YARN HORIZON SCENE
             ===================================================================== */}
          <div className="relative pt-2 lg:-mt-16 pointer-events-none select-none">
            <div className="relative z-10 flex flex-col sm:flex-row items-center lg:items-end justify-center lg:justify-end lg:pr-[190px] xl:pr-[220px]">
              <div className="relative flex items-end gap-2.5 sm:gap-3.5 pointer-events-auto">
                {/* Tiny twinkling studio sparkles around the mascot's daisy bloom */}
                <span
                  aria-hidden="true"
                  className="animate-footerSparkle absolute -top-1 left-[76px] sm:left-[88px] text-[#FFE24A] text-xs sm:text-sm leading-none pointer-events-none"
                >
                  ✦
                </span>
                <span
                  aria-hidden="true"
                  style={{ animationDelay: '1.8s' }}
                  className="animate-footerSparkle absolute top-7 -left-3 text-[#FFF5CC] text-[10px] sm:text-xs leading-none pointer-events-none"
                >
                  ✦
                </span>

                {/* Fixed-aspect curly crochet yarn loop + daisy sprout beside mascot's left shoe */}
                <svg
                  viewBox="0 0 64 26"
                  aria-hidden="true"
                  className="hidden sm:block w-14 h-6 -mr-2 mb-[1px] flex-shrink-0 overflow-visible"
                >
                  <path
                    d="M2 23 C 16 23, 22 23, 27 23 C 34 23, 36 9, 28 9 C 20 9, 22 23, 35 23 L 62 23"
                    fill="none"
                    stroke="#FFE24A"
                    strokeOpacity="0.8"
                    strokeWidth="2.1"
                    strokeLinecap="round"
                  />
                  <path
                    d="M42 23 Q46 13 50 23 M49 23 Q54 11 58 23"
                    fill="none"
                    stroke="#FFF5CC"
                    strokeOpacity="0.78"
                    strokeWidth="1.9"
                    strokeLinecap="round"
                  />
                  <circle cx="28" cy="9" r="2.3" fill="#FFF9EE" />
                  <circle cx="54" cy="11" r="2.4" fill="#FFE24A" />
                </svg>

                {/* Standing Full-Body Die-Cut Mascot Interactive Trigger */}
                <button
                  type="button"
                  onClick={handleMascotClick}
                  aria-label={`Knotsnco mascot: ${activeNote.text}. Activate to see another handmade studio note.`}
                  className="group relative z-10 flex-shrink-0 w-[86px] sm:w-[100px] lg:w-[104px] focus:outline-none focus-visible:outline-[3px] focus-visible:outline-[#FFE24A] focus-visible:outline-offset-4 rounded-2xl cursor-pointer transition-transform duration-200 hover:-translate-y-0.5 active:scale-95"
                >
                  {/* Transient Bloom Confetti Burst on Click/Tap */}
                  {hopCount > 0 && (
                    <span key={`burst-${hopCount}`} aria-hidden="true" className="absolute inset-x-0 top-3 pointer-events-none">
                      <span
                        className="animate-footerPetalBurst absolute left-1/2 -top-1 text-[#FFE24A] text-xs sm:text-sm"
                        style={{ '--tx': '-24px', '--ty': '-34px', '--rot': '-22deg' } as React.CSSProperties}
                      >
                        ✿
                      </span>
                      <span
                        className="animate-footerPetalBurst absolute left-[64%] top-0 text-[#FFF5CC] text-xs"
                        style={{ '--tx': '22px', '--ty': '-40px', '--rot': '28deg', animationDelay: '40ms' } as React.CSSProperties}
                      >
                        ✦
                      </span>
                      <span
                        className="animate-footerPetalBurst absolute left-[52%] -top-2 text-[#FDA4AF] text-xs sm:text-sm"
                        style={{ '--tx': '6px', '--ty': '-44px', '--rot': '12deg', animationDelay: '70ms' } as React.CSSProperties}
                      >
                        ♡
                      </span>
                    </span>
                  )}

                  {/* Mascot Artwork (Hop wrapper on click + gentle idle sway) */}
                  <span
                    key={`hop-${hopCount}`}
                    className={`block w-full ${hopCount > 0 ? 'animate-footerMascotHop' : 'animate-footerMascotSway'}`}
                  >
                    <picture className="block w-full">
                      <source srcSet="/mascot/footer-mascot-sticker.webp" type="image/webp" />
                      <img
                        src="/mascot/footer-mascot-sticker.png"
                        alt=""
                        width={329}
                        height={510}
                        loading="eager"
                        decoding="async"
                        draggable={false}
                        className="w-full h-auto block drop-shadow-[0_6px_12px_rgba(35,6,11,0.34)] select-none pointer-events-none"
                      />
                    </picture>
                  </span>
                </button>

                {/* Stitched Butter-Cream Studio Note Bubble Beside Mascot */}
                <div
                  aria-live="polite"
                  className="relative mb-7 sm:mb-9 max-w-[195px] sm:max-w-[225px] bg-[#FFF9EE] text-[#641623] border-[2px] border-[#FFE24A] rounded-2xl px-3 py-2 shadow-[0_4px_0_0_rgba(35,6,11,0.38)] text-left"
                >
                  {/* Speech tail pointing left toward mascot's flower & smile */}
                  <span
                    aria-hidden="true"
                    className="absolute -left-[7px] bottom-3.5 w-3 h-3 bg-[#FFF9EE] border-l-[2px] border-b-[2px] border-[#FFE24A] rotate-45 rounded-[1px]"
                  />

                  <p className="font-ui font-medium text-xs sm:text-[13px] leading-snug lowercase">
                    {activeNote.text}
                  </p>
                  <div className="mt-0.5 flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 font-handwritten font-semibold text-lg sm:text-xl text-[#811B2B] leading-none">
                      <span>{activeNote.sub}</span>
                      {activeNote.withHeart && (
                        <svg viewBox="0 0 16 14" aria-hidden="true" className="w-3 h-3 text-[#811B2B] inline-block flex-shrink-0">
                          <path
                            d="M8 13C8 13 1.5 8.8 1.5 4.6C1.5 2.4 3.2 1 5.1 1C6.4 1 7.4 1.7 8 2.6C8.6 1.7 9.6 1 10.9 1C12.8 1 14.5 2.4 14.5 4.6C14.5 8.8 8 13 8 13Z"
                            fill="currentColor"
                          />
                        </svg>
                      )}
                    </span>
                    {activeNote.isTopPrompt ? (
                      <button
                        type="button"
                        onClick={handleScrollTop}
                        className="text-[11px] font-bold underline underline-offset-2 text-[#641623] hover:text-[#811B2B] focus-visible:outline-[2px] focus-visible:outline-[#641623] focus-visible:outline-offset-2 rounded px-1 py-0.5 cursor-pointer"
                      >
                        up
                      </button>
                    ) : (
                      <span
                        aria-hidden="true"
                        className="text-[10px] font-semibold text-[#641623]/45 lowercase whitespace-nowrap"
                      >
                        tap me
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Hand-Stitched Yarn Horizon Seam resting directly flush beneath mascot's shoes */}
            <div aria-hidden="true" className="relative -mt-[3px] w-full flex items-center">
              <div className="w-full border-t-[2px] border-dashed border-[#FFF5CC]/40" />
            </div>
          </div>

          {/* =====================================================================
              4. BOTTOM COPYRIGHT & LEGAL BAR
             ===================================================================== */}
          <div className="pt-4 sm:pt-5 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs sm:text-sm text-white/70 lowercase">
            <p>
              © 2024 knotsnco. all rights reserved.
            </p>

            <div className="flex items-center gap-3 text-white/75">
              <a href="#privacy" className="hover:text-white transition-colors duration-150">
                privacy policy
              </a>
              <span className="text-white/30">|</span>
              <a href="#terms" className="hover:text-white transition-colors duration-150">
                terms of service
              </a>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
};
