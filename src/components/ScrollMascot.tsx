import React, { useEffect, useRef, useState, useCallback } from 'react';
import { ArrowUp, X } from 'lucide-react';
import { useCart } from '../context/CartContext';

type MascotPose =
  | 'welcome'
  | 'point-up-left'
  | 'excited-point'
  | 'profile-flower'
  | 'heart-blush'
  | 'wink-point'
  | 'wave-top';

interface MascotScene {
  id: string;
  pose: MascotPose;
  caption: string;
  showHeart?: boolean;
  actionLabel?: string;
}

const HOME_SCENES: MascotScene[] = [
  { id: 'section-hero', pose: 'welcome', caption: 'welcome!', showHeart: true },
  { id: 'section-categories', pose: 'point-up-left', caption: 'pick a category', actionLabel: 'shop all' },
  { id: 'section-bestsellers', pose: 'excited-point', caption: 'crowd favs!', showHeart: true },
  { id: 'section-make-your-bouquet', pose: 'profile-flower', caption: 'custom bouquet!' },
  { id: 'section-knotty-dash', pose: 'excited-point', caption: "let's play!", showHeart: true },
  { id: 'section-story', pose: 'heart-blush', caption: 'by 200+ dadis', showHeart: true },
  { id: 'section-reels', pose: 'wink-point', caption: 'studio reels' },
  { id: 'section-why-choose', pose: 'point-up-left', caption: 'never wilts' },
  { id: 'section-faq', pose: 'wink-point', caption: 'got questions?' },
  { id: 'section-footer', pose: 'wave-top', caption: 'back to top', actionLabel: 'scroll top' },
];

const SUBPAGE_SCENES: MascotScene[] = [
  { id: 'sub-top', pose: 'welcome', caption: 'happy browsing', showHeart: true },
  { id: 'sub-mid', pose: 'point-up-left', caption: 'made with love' },
  { id: 'sub-low', pose: 'profile-flower', caption: 'stitched slow' },
  { id: 'sub-end', pose: 'wave-top', caption: 'back to top', actionLabel: 'scroll top' },
];

interface ScrollMascotProps {
  currentPage: string;
  onNavigateShop?: () => void;
}

/**
 * Reconstructed Knotsnco Mascot Stamp Medallion using the official circular line-art mascot
 * wrapped in a scroll-reactive progress ring, floating heart charm, and stitched bottom pill.
 */
const MascotMedallion: React.FC<{
  pose: MascotPose;
  showHeart?: boolean;
  scrollProgress: number;
}> = ({ pose, showHeart, scrollProgress }) => {
  const radius = 46;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0.06, Math.min(1, scrollProgress));
  const strokeDashoffset = circumference * (1 - clamped);
  const isTopReturn = pose === 'wave-top';

  return (
    <div className="relative w-full h-full flex items-center justify-center">
      {/* Warm cream die-cut outer cushion + live scroll progress ring */}
      <svg
        viewBox="0 0 100 100"
        className="absolute inset-0 w-full h-full -rotate-90 drop-shadow-[0_6px_14px_rgba(100,22,35,0.22)]"
        aria-hidden="true"
      >
        {/* Outer crisp sticker cushion */}
        <circle cx="50" cy="50" r="48.5" fill="#FFFDF8" />
        {/* Soft dashed atelier stitch track */}
        <circle
          cx="50"
          cy="50"
          r={radius}
          fill="none"
          stroke="#F5D76E"
          strokeWidth="4"
          opacity="0.55"
        />
        {/* Live scroll-progress arc */}
        <circle
          cx="50"
          cy="50"
          r={radius}
          fill="none"
          stroke="#811B2B"
          strokeWidth="3.8"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          style={{ transition: 'stroke-dashoffset 140ms ease-out' }}
        />
      </svg>

      {/* Official Knotsnco Circular Mascot Artwork */}
      <div className="relative w-[84%] h-[84%] rounded-full overflow-hidden bg-[#FFF9F0]">
        <img
          src="/favicon.png"
          alt=""
          draggable={false}
          className="w-full h-full object-cover scale-[1.04] select-none pointer-events-none"
        />
      </div>

      {/* Floating stitched heart badge peeking upper-left on joyful/welcome sections */}
      {(showHeart || pose === 'excited-point' || pose === 'heart-blush') && (
        <svg
          viewBox="0 0 24 24"
          aria-hidden="true"
          className="animate-mascotHeart absolute -top-1 -left-0.5 w-4 h-4 sm:w-[19px] sm:h-[19px] drop-shadow-[0_2px_4px_rgba(100,22,35,0.2)]"
        >
          <path
            d="M12 20.4C12 20.4 4.2 14.8 4.2 9.1C4.2 6.2 6.5 4.2 9.1 4.2C10.7 4.2 11.7 5.1 12 6C12.3 5.1 13.3 4.2 14.9 4.2C17.5 4.2 19.8 6.2 19.8 9.1C19.8 14.8 12 20.4 12 20.4Z"
            fill="#FFF5CC"
            stroke="#811B2B"
            strokeWidth="2.3"
            strokeLinejoin="round"
          />
        </svg>
      )}

      {/* Mini butter-cream sparkle star on upper-right when pointing/excited */}
      {(pose === 'excited-point' || pose === 'point-up-left') && (
        <span
          aria-hidden="true"
          className="absolute -top-0.5 right-0.5 w-3.5 h-3.5 rounded-full bg-[#FFE24A] border border-[#641623] text-[#641623] flex items-center justify-center text-[8px] font-black shadow-xs"
        >
          ✦
        </span>
      )}

      {/* Compact Atelier Bottom Badge (Scroll-Top indicator at footer or Craft Tag) */}
      <span
        aria-hidden="true"
        className={`absolute -bottom-1 left-1/2 -translate-x-1/2 px-1.5 py-[1px] rounded-full border border-[#FFFDF8] shadow-xs font-label font-medium tracking-[0.08em] uppercase whitespace-nowrap leading-none ${
          isTopReturn
            ? 'bg-[#FFE24A] text-[#641623] text-[7.5px] sm:text-[8.5px]'
            : 'bg-[#641623] text-[#FFF8E8] text-[6.5px] sm:text-[7.5px]'
        }`}
      >
        {isTopReturn ? '↑ top' : 'knotsnco'}
      </span>
    </div>
  );
};

/**
 * Scroll-reactive mascot guide perched cleanly in the bottom-right corner.
 * Displays the reconstructed Knotsnco emblem with a live scroll-progress ring and contextual prompts.
 */
export const ScrollMascot: React.FC<ScrollMascotProps> = ({
  currentPage,
  onNavigateShop,
}) => {
  const { cartCount, isCartOpen, isCheckoutOpen } = useCart();

  const [dismissed, setDismissed] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem('knotsnco_mascot_hidden') === '1';
    } catch {
      return false;
    }
  });
  const [scene, setScene] = useState<MascotScene>(
    currentPage === 'home' ? HOME_SCENES[0] : SUBPAGE_SCENES[0]
  );
  const [showBubble, setShowBubble] = useState<boolean>(false);
  const [scrollTilt, setScrollTilt] = useState<number>(0);
  const [tapBounce, setTapBounce] = useState<boolean>(false);
  const [scrollProgress, setScrollProgress] = useState<number>(0.08);

  const lastScrollYRef = useRef<number>(0);
  const lastSceneIdRef = useRef<string>(scene.id);
  const bubbleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const tiltTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const tapTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const revealBubble = useCallback((durationMs = 2600) => {
    setShowBubble(true);
    if (bubbleTimerRef.current) clearTimeout(bubbleTimerRef.current);
    bubbleTimerRef.current = setTimeout(() => {
      setShowBubble(false);
    }, durationMs);
  }, []);

  // Scroll choreography, live progress ring & velocity lean
  useEffect(() => {
    if (dismissed) return;

    let rafId: number | null = null;

    const evaluateScrollScene = () => {
      rafId = null;
      const y = window.scrollY;
      const delta = y - lastScrollYRef.current;
      lastScrollYRef.current = y;

      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const progress = Math.min(1, Math.max(0, y / maxScroll));
      setScrollProgress(progress);

      if (Math.abs(delta) > 2) {
        const clampedTilt = Math.max(-6, Math.min(6, delta * 0.2));
        setScrollTilt(clampedTilt);
        if (tiltTimerRef.current) clearTimeout(tiltTimerRef.current);
        tiltTimerRef.current = setTimeout(() => setScrollTilt(0), 180);
      }

      let matched: MascotScene;
      if (currentPage === 'home') {
        const focalY = window.innerHeight * 0.45;
        let active = HOME_SCENES[0];
        for (const item of HOME_SCENES) {
          const el = document.getElementById(item.id);
          if (!el) continue;
          const rect = el.getBoundingClientRect();
          if (rect.top <= focalY) {
            active = item;
          }
        }
        // Bottom-of-page fallback so FAQ/Footer return trigger reliably shows
        if (maxScroll > 0 && y >= maxScroll - 140) {
          active = HOME_SCENES[HOME_SCENES.length - 1];
        }
        matched = active;
      } else {
        if (progress < 0.2) matched = SUBPAGE_SCENES[0];
        else if (progress < 0.62) matched = SUBPAGE_SCENES[1];
        else if (progress < 0.88) matched = SUBPAGE_SCENES[2];
        else matched = SUBPAGE_SCENES[3];
      }

      if (matched.id !== lastSceneIdRef.current) {
        lastSceneIdRef.current = matched.id;
        setScene(matched);
        if (y > 40) {
          revealBubble(2400);
        }
      }
    };

    const onScroll = () => {
      if (rafId === null) {
        rafId = requestAnimationFrame(evaluateScrollScene);
      }
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    evaluateScrollScene();

    return () => {
      window.removeEventListener('scroll', onScroll);
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, [currentPage, dismissed, revealBubble]);

  // Clear timers on unmount
  useEffect(() => {
    return () => {
      if (bubbleTimerRef.current) clearTimeout(bubbleTimerRef.current);
      if (tiltTimerRef.current) clearTimeout(tiltTimerRef.current);
      if (tapTimerRef.current) clearTimeout(tapTimerRef.current);
    };
  }, []);

  const isHiddenRoute =
    currentPage === 'bouquet-builder' ||
    currentPage === 'knotty-dash' ||
    currentPage === 'checkout' ||
    currentPage === 'order-confirmation';

  if (dismissed || isHiddenRoute || isCartOpen || isCheckoutOpen) {
    return null;
  }

  const handleMascotClick = () => {
    setTapBounce(true);
    if (tapTimerRef.current) clearTimeout(tapTimerRef.current);
    tapTimerRef.current = setTimeout(() => setTapBounce(false), 450);

    if (scene.pose === 'wave-top') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    revealBubble(3200);
  };

  const handleDismiss = (e: React.MouseEvent) => {
    e.stopPropagation();
    setDismissed(true);
    try {
      sessionStorage.setItem('knotsnco_mascot_hidden', '1');
    } catch {
      // Ignore storage failures
    }
  };

  const handleActionClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (scene.actionLabel === 'scroll top') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else if (scene.actionLabel === 'shop all') {
      onNavigateShop?.();
    }
    setShowBubble(false);
  };

  const isFooterEnd = scene.id === 'section-footer' || scene.id === 'sub-end';
  const bottomOffsetClass =
    cartCount > 0
      ? 'bottom-[100px] sm:bottom-[98px] lg:bottom-5'
      : isFooterEnd
        ? 'bottom-14 sm:bottom-16'
        : 'bottom-3.5 sm:bottom-5';

  return (
    <div
      data-testid="scroll-mascot"
      data-pose={scene.pose}
      className={`fixed right-2.5 sm:right-5 ${bottomOffsetClass} z-30 flex items-end justify-end gap-1.5 sm:gap-2.5 pointer-events-none select-none transition-all duration-300 ease-out`}
    >
      {/* Compact Context Speech Bubble (appears briefly on section changes or tap/hover) */}
      <div
        className={`pointer-events-auto mb-4 sm:mb-6 origin-bottom-right transition-all duration-250 ${
          showBubble
            ? 'opacity-100 translate-y-0 scale-100'
            : 'opacity-0 translate-y-1.5 scale-95 pointer-events-none'
        }`}
      >
        <div className="bg-[#FFFDF8] border-[1.8px] border-[#641623] rounded-2xl px-3 py-1.5 sm:px-3.5 sm:py-2 shadow-[0_6px_16px_rgba(100,22,35,0.16)] flex items-center gap-2">
          <span className="font-ui font-semibold text-[11px] sm:text-xs text-[#641623] whitespace-nowrap">
            {scene.caption}
          </span>
          {scene.actionLabel && (
            <button
              type="button"
              onClick={handleActionClick}
              className="text-[10px] sm:text-[11px] font-bold text-[#811B2B] underline underline-offset-2 hover:text-[#641623] cursor-pointer whitespace-nowrap"
            >
              {scene.actionLabel === 'scroll top' ? (
                <span className="inline-flex items-center gap-0.5">
                  <ArrowUp className="w-3 h-3" />
                </span>
              ) : (
                scene.actionLabel
              )}
            </button>
          )}
          <button
            type="button"
            onClick={handleDismiss}
            aria-label="Hide mascot"
            className="text-[#641623]/45 hover:text-[#641623] transition-colors p-0.5 cursor-pointer"
          >
            <X className="w-3 h-3" />
          </button>
        </div>
      </div>

      {/* Mascot Sticker Button */}
      <div className="relative group pointer-events-auto">
        <button
          type="button"
          onClick={handleMascotClick}
          onMouseEnter={() => revealBubble(3500)}
          aria-label={`Knotsnco mascot: ${scene.caption}. Tap to interact.`}
          className="relative w-[64px] h-[64px] sm:w-[82px] sm:h-[82px] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#641623] rounded-full"
          style={{
            transform: `rotate(${scrollTilt}deg) scale(${tapBounce ? 1.1 : 1}) translateY(${tapBounce ? '-6px' : '0px'})`,
            transition: 'transform 220ms cubic-bezier(0.34, 1.56, 0.64, 1)',
          }}
        >
          <div className="w-full h-full animate-mascotFloat">
            <MascotMedallion
              pose={scene.pose}
              showHeart={scene.showHeart}
              scrollProgress={scrollProgress}
            />
          </div>
        </button>

        {/* Subtle desktop hover dismiss control */}
        <button
          type="button"
          onClick={handleDismiss}
          aria-label="Hide mascot guide"
          className="hidden sm:flex opacity-0 group-hover:opacity-100 absolute -top-1 -right-1 w-5 h-5 rounded-full bg-[#FFFDF8] border border-[#641623]/30 text-[#641623] items-center justify-center shadow-sm transition-opacity cursor-pointer"
        >
          <X className="w-2.5 h-2.5" />
        </button>
      </div>
    </div>
  );
};
