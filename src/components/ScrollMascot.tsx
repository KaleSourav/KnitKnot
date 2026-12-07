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
  { id: 'section-occasions', pose: 'profile-flower', caption: 'gift a bloom' },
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
 * Reusable daisy flower prop matching the Knotsnco mascot turnaround design.
 */
const MascotDaisy: React.FC<{
  cx: number;
  cy: number;
  stemPath: string;
  rotation?: number;
}> = ({ cx, cy, stemPath, rotation = 0 }) => {
  const petalAngles = [0, 40, 80, 120, 160, 200, 240, 280, 320];
  return (
    <g>
      <path
        d={stemPath}
        fill="none"
        stroke="#641623"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <g transform={`translate(${cx}, ${cy}) rotate(${rotation})`}>
        {petalAngles.map((deg) => (
          <ellipse
            key={deg}
            cx="0"
            cy="-10.5"
            rx="4.2"
            ry="7"
            transform={`rotate(${deg})`}
            fill="#FFFDF8"
            stroke="#641623"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
        ))}
        <circle
          cx="0"
          cy="0"
          r="5.6"
          fill="#FCEB9F"
          stroke="#641623"
          strokeWidth="2.6"
        />
      </g>
    </g>
  );
};

/**
 * Hand-drawn left-facing profile pose based directly on the "Left" turnaround drawing.
 */
const MascotProfileView: React.FC<{ blush?: boolean }> = ({ blush = true }) => (
  <svg
    viewBox="0 0 160 175"
    className="w-full h-full overflow-visible"
    fill="none"
    aria-hidden="true"
  >
    {/* Ground Shadow */}
    <ellipse cx="84" cy="159" rx="28" ry="5.5" fill="#641623" opacity="0.14" />

    {/* Shoes (Left-facing) */}
    <path
      d="M 62 146 C 60 155, 70 158, 92 157 C 98 156, 100 151, 97 146 Z"
      fill="#FFFDF8"
      stroke="#641623"
      strokeWidth="3.3"
      strokeLinecap="round"
      strokeLinejoin="round"
    />

    {/* Trousers (Left-facing) */}
    <path
      d="M 65 123 L 64 146 Q 82 149 98 146 C 102 137, 103 128, 102 122 Z"
      fill="#FFFDF8"
      stroke="#641623"
      strokeWidth="3.3"
      strokeLinecap="round"
      strokeLinejoin="round"
    />

    {/* Cozy Pullover Torso */}
    <path
      d="M 67 91 C 59 97, 56 112, 57 121 Q 81 130 107 121 C 109 109, 103 94, 92 90 Z"
      fill="#FFFDF8"
      stroke="#641623"
      strokeWidth="3.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />

    {/* Profile Head Facing Left */}
    <path
      d="M 66 53 C 62 59, 57 65, 53 69 C 56 71.5, 59 71.5, 60 74 C 60 85, 67 92, 81 92 C 97 92, 105 80, 102 64 C 100 54, 88 47, 66 53 Z"
      fill="#FFFDF8"
      stroke="#641623"
      strokeWidth="3.3"
      strokeLinecap="round"
      strokeLinejoin="round"
    />

    {/* Soft Cheek Blush */}
    {blush && <ellipse cx="68" cy="73.5" rx="4.5" ry="2.6" fill="#FDA4AF" opacity="0.45" />}

    {/* Peaceful Closed Eyelid + Gentle Smile */}
    <path
      d="M 64 63.5 Q 68 67 73 63.5"
      stroke="#641623"
      strokeWidth="2.9"
      strokeLinecap="round"
    />
    <path
      d="M 60.5 78.5 Q 65 81 69 78"
      stroke="#641623"
      strokeWidth="2.9"
      strokeLinecap="round"
    />

    {/* Poofy Curly Hair Sweeping Back */}
    <path
      d="M 61 54 C 54 44, 60 32, 70 32 C 74 20, 91 19, 98 29 C 110 28, 118 40, 113 52 C 122 59, 118 75, 106 77 C 103 84, 93 87, 86 81 C 82 78, 80 71, 80 65 C 74 63, 66 60, 61 54 Z"
      fill="#FFFDF8"
      stroke="#641623"
      strokeWidth="3.3"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    {/* Iconic Forehead & Crown Curl Loops */}
    <path
      d="M 65 51 C 62 43, 72 39, 76 46 C 78 51, 72 54, 70 49"
      stroke="#641623"
      strokeWidth="3.1"
      strokeLinecap="round"
    />
    <path
      d="M 79 44 C 81 33, 96 34, 96 45 C 96 51, 88 53, 86 47"
      stroke="#641623"
      strokeWidth="3.1"
      strokeLinecap="round"
    />

    {/* Rounded C-Ear */}
    <path
      d="M 86 64 C 95 62, 97 76, 86 76"
      fill="#FFFDF8"
      stroke="#641623"
      strokeWidth="3.1"
      strokeLinecap="round"
    />
    <path
      d="M 89 68 C 86 68, 86 72, 89 72"
      stroke="#641623"
      strokeWidth="2.3"
      strokeLinecap="round"
    />

    {/* Daisy Held Up Near Face */}
    <MascotDaisy cx={42} cy={78} stemPath="M 55 110 Q 50 96 44 84" rotation={-18} />

    {/* Curved Sleeve & Hand Cradling Stem */}
    <path
      d="M 82 96 C 68 97, 56 105, 53 114 C 52 119, 59 122, 65 118 C 72 114, 79 111, 84 109"
      fill="#FFFDF8"
      stroke="#641623"
      strokeWidth="3.3"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <circle
      cx="54"
      cy="111"
      r="6"
      fill="#FFFDF8"
      stroke="#641623"
      strokeWidth="3.1"
    />
  </svg>
);

/**
 * Front-facing expressive mascot body with dynamic pointing arms, facial expressions, and blinking.
 */
const MascotFrontView: React.FC<{
  pose: MascotPose;
  showHeart?: boolean;
  isBlinking: boolean;
  lookOffset: { x: number; y: number };
}> = ({ pose, showHeart, isBlinking, lookOffset }) => {
  const isPointingUpLeft = pose === 'point-up-left';
  const isPointingLeft = pose === 'excited-point' || pose === 'wink-point';
  const isWaving = pose === 'wave-top';

  const renderRightArm = () => {
    if (isPointingUpLeft) {
      return (
        <g>
          {/* Extended sweater sleeve pointing up-left toward sections */}
          <path
            d="M 55 94 C 42 93, 33 86, 26 78 C 22 81, 26 90, 32 95 C 40 101, 47 104, 52 104"
            fill="#FFFDF8"
            stroke="#641623"
            strokeWidth="3.3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path d="M 33 83 L 28 91" stroke="#641623" strokeWidth="2.4" strokeLinecap="round" />
          {/* Hand + Extended Index Finger pointing up-left */}
          <path
            d="M 27 79 L 15 65 C 12 62, 16 58, 20 61 L 31 73 C 33 70, 37 73, 35 78 C 36 81, 33 85, 29 84 C 25 84, 24 81, 27 79 Z"
            fill="#FFFDF8"
            stroke="#641623"
            strokeWidth="3.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      );
    }

    if (isPointingLeft) {
      return (
        <g>
          {/* Extended arm pointing left toward product cards */}
          <path
            d="M 55 95 C 44 97, 36 101, 28 102 C 28 108, 35 112, 46 111 L 53 109"
            fill="#FFFDF8"
            stroke="#641623"
            strokeWidth="3.3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path d="M 32 101 L 33 110" stroke="#641623" strokeWidth="2.4" strokeLinecap="round" />
          {/* Hand with clear index finger pointing left */}
          <path
            d="M 29 101 L 11 101 C 7 101, 7 107, 11 107 L 26 107 C 24 111, 27 115, 31 114 C 35 113, 36 107, 33 103 Z"
            fill="#FFFDF8"
            stroke="#641623"
            strokeWidth="3.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      );
    }

    if (isWaving) {
      return (
        <g>
          {/* Cheerful raised waving arm */}
          <path
            d="M 55 94 C 42 93, 32 82, 28 69 C 24 72, 21 80, 26 89 C 32 99, 43 105, 52 106"
            fill="#FFFDF8"
            stroke="#641623"
            strokeWidth="3.3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path d="M 25 76 L 34 75" stroke="#641623" strokeWidth="2.4" strokeLinecap="round" />
          {/* Open friendly waving mitt */}
          <path
            d="M 25 70 C 20 62, 26 56, 31 61 C 35 58, 40 62, 37 68 C 39 71, 35 76, 29 75 Z"
            fill="#FFFDF8"
            stroke="#641623"
            strokeWidth="3.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Subtle wave motion arc */}
          <path d="M 15 62 Q 13 67 16 71" stroke="#641623" strokeWidth="2.1" strokeLinecap="round" opacity="0.7" />
        </g>
      );
    }

    // Default relaxed right arm matching Front sheet
    return (
      <g>
        <path
          d="M 55 93 C 42 97, 36 112, 39 124 C 43 128, 50 126, 51 118 L 53 108"
          fill="#FFFDF8"
          stroke="#641623"
          strokeWidth="3.3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path d="M 40 120 L 49 119" stroke="#641623" strokeWidth="2.3" strokeLinecap="round" />
        <path
          d="M 39 124 C 37 130, 44 134, 49 129 C 51 127, 51 123, 48 122"
          fill="#FFFDF8"
          stroke="#641623"
          strokeWidth="3.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>
    );
  };

  const renderFaceExpression = () => {
    if (pose === 'welcome' || pose === 'heart-blush') {
      const blushOpacity = pose === 'heart-blush' ? 0.55 : 0.25;
      return (
        <g>
          <ellipse cx="62" cy="72" rx="4.8" ry="2.7" fill="#FDA4AF" opacity={blushOpacity} />
          <ellipse cx="94" cy="72" rx="4.8" ry="2.7" fill="#FDA4AF" opacity={blushOpacity} />
          {/* Closed peaceful curved eyes matching Front sheet */}
          <path d="M 63 63.5 Q 68 67 73 63.5" stroke="#641623" strokeWidth="2.9" strokeLinecap="round" />
          <path d="M 85 63.5 Q 90 67 95 63.5" stroke="#641623" strokeWidth="2.9" strokeLinecap="round" />
          {/* Nose + Warm Smile */}
          <path d="M 76 66 L 80 70 L 75 72" stroke="#641623" strokeWidth="2.7" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M 69 78 Q 78 84 88 77.5" stroke="#641623" strokeWidth="2.9" strokeLinecap="round" />
        </g>
      );
    }

    if (pose === 'excited-point') {
      return (
        <g>
          <ellipse cx="61" cy="72" rx="5.2" ry="3" fill="#FDA4AF" opacity="0.55" />
          <ellipse cx="95" cy="72" rx="5.2" ry="3" fill="#FDA4AF" opacity="0.55" />
          {/* Joyful upturned smiling eyes (^ ^) */}
          <path d="M 63 66 Q 68 59.5 73 66" stroke="#641623" strokeWidth="3" strokeLinecap="round" />
          <path d="M 85 66 Q 90 59.5 95 66" stroke="#641623" strokeWidth="3" strokeLinecap="round" />
          {/* Nose + Delighted open grin */}
          <path d="M 76 66 L 80 70 L 75 72" stroke="#641623" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
          <path
            d="M 69 76.5 Q 78 78.5 88 76.5 C 87 84.5, 71 84.5, 69 76.5 Z"
            fill="#811B2B"
            stroke="#641623"
            strokeWidth="2.6"
            strokeLinejoin="round"
          />
        </g>
      );
    }

    if (pose === 'wink-point' && !isBlinking) {
      return (
        <g>
          <ellipse cx="61" cy="72" rx="4.5" ry="2.5" fill="#FDA4AF" opacity="0.35" />
          <ellipse cx="95" cy="72" rx="4.5" ry="2.5" fill="#FDA4AF" opacity="0.35" />
          {/* Left bright open eye glancing slightly toward content */}
          <circle cx={67 + lookOffset.x} cy={63.5 + lookOffset.y} r="3" fill="#641623" />
          <circle cx={66.2 + lookOffset.x} cy={62.4 + lookOffset.y} r="1" fill="#FFFDF8" />
          {/* Right playful wink arc */}
          <path d="M 84.5 64.5 Q 90 59.5 95.5 64.5" stroke="#641623" strokeWidth="3" strokeLinecap="round" />
          <path d="M 76 66 L 80 70 L 75 72" stroke="#641623" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M 70 78 Q 80 83.5 89 76" stroke="#641623" strokeWidth="2.9" strokeLinecap="round" />
        </g>
      );
    }

    // Curious / Wave / Blinking expression
    return (
      <g>
        <ellipse cx="61" cy="72" rx="4.5" ry="2.5" fill="#FDA4AF" opacity="0.32" />
        <ellipse cx="95" cy="72" rx="4.5" ry="2.5" fill="#FDA4AF" opacity="0.32" />
        {/* Soft brows */}
        <path d="M 63 57 Q 68 54.5 72.5 57" stroke="#641623" strokeWidth="2.2" strokeLinecap="round" />
        <path d="M 85.5 57 Q 90 54.5 95 57" stroke="#641623" strokeWidth="2.2" strokeLinecap="round" />
        {isBlinking ? (
          <>
            <path d="M 63 63.5 Q 68 66.5 73 63.5" stroke="#641623" strokeWidth="2.9" strokeLinecap="round" />
            <path d="M 85 63.5 Q 90 66.5 95 63.5" stroke="#641623" strokeWidth="2.9" strokeLinecap="round" />
          </>
        ) : (
          <>
            <circle cx={67.5 + lookOffset.x} cy={63.5 + lookOffset.y} r="3" fill="#641623" />
            <circle cx={66.7 + lookOffset.x} cy={62.4 + lookOffset.y} r="1" fill="#FFFDF8" />
            <circle cx={89.5 + lookOffset.x} cy={63.5 + lookOffset.y} r="3" fill="#641623" />
            <circle cx={88.7 + lookOffset.x} cy={62.4 + lookOffset.y} r="1" fill="#FFFDF8" />
          </>
        )}
        <path d="M 76 66 L 80 70 L 75 72" stroke="#641623" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M 70 78 Q 78.5 83.5 87 77.5" stroke="#641623" strokeWidth="2.9" strokeLinecap="round" />
      </g>
    );
  };

  return (
    <svg
      viewBox="0 0 160 175"
      className="w-full h-full overflow-visible"
      fill="none"
      aria-hidden="true"
    >
      {/* Floating Tiny Heart Outline (matching upper-left heart in Front turnaround) */}
      {showHeart && (
        <path
          d="M 33 41 C 29 36, 22 39, 25 45 C 27 49, 33 53, 33 53 C 33 53, 39 49, 41 45 C 44 39, 37 36, 33 41 Z"
          fill="#FFFDF8"
          stroke="#641623"
          strokeWidth="2.6"
          strokeLinejoin="round"
          className="animate-mascotHeart"
        />
      )}

      {/* Ground Shadow */}
      <ellipse cx="79" cy="159" rx="34" ry="6" fill="#641623" opacity="0.14" />

      {/* Left & Right Chunky Shoes */}
      <ellipse
        cx="65"
        cy="151.5"
        rx="13.5"
        ry="6.5"
        fill="#FFFDF8"
        stroke="#641623"
        strokeWidth="3.3"
      />
      <ellipse
        cx="93"
        cy="151.5"
        rx="13.5"
        ry="6.5"
        fill="#FFFDF8"
        stroke="#641623"
        strokeWidth="3.3"
      />

      {/* Wide Trousers + Center Seam */}
      <path
        d="M 55 123 L 54 147 Q 66 150 77 148 L 79 135 L 81 148 Q 92 150 104 147 L 103 123 Z"
        fill="#FFFDF8"
        stroke="#641623"
        strokeWidth="3.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Dynamic Right-Side Arm (relaxed / waving / pointing) */}
      {renderRightArm()}

      {/* Pullover Sweater Torso */}
      <path
        d="M 55 91 C 49 98, 49 114, 51 124 Q 79 132 107 124 C 109 114, 109 98, 103 91 Z"
        fill="#FFFDF8"
        stroke="#641623"
        strokeWidth="3.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Sweater Collar Seam */}
      <path d="M 66 91 Q 79 96 92 91" stroke="#641623" strokeWidth="2.8" strokeLinecap="round" />

      {/* Left-Side Daisy Flower & Arm Holding It */}
      <MascotDaisy
        cx={121}
        cy={73}
        stemPath="M 103 116 Q 112 97 119 79"
        rotation={pose === 'excited-point' ? -8 : 8}
      />
      <path
        d="M 102 93 C 115 97, 121 112, 114 119 C 110 123, 104 121, 102 114"
        fill="#FFFDF8"
        stroke="#641623"
        strokeWidth="3.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle
        cx="109"
        cy="115"
        r="5.5"
        fill="#FFFDF8"
        stroke="#641623"
        strokeWidth="3.1"
      />

      {/* Rounded Left Ear */}
      <path
        d="M 56 62 C 45 61, 45 77, 57 76"
        fill="#FFFDF8"
        stroke="#641623"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <path
        d="M 51 67 C 54 67, 54 71, 51 71"
        stroke="#641623"
        strokeWidth="2.3"
        strokeLinecap="round"
      />

      {/* Head Contour */}
      <path
        d="M 56 56 C 53 72, 59 91, 79 91 C 99 91, 105 74, 102 56 C 98 44, 60 44, 56 56 Z"
        fill="#FFFDF8"
        stroke="#641623"
        strokeWidth="3.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Facial Expression */}
      {renderFaceExpression()}

      {/* Signature Curly Cloud Hair (matching Front turnaround silhouette & loops) */}
      <path
        d="M 55 57 C 46 53, 45 41, 54 37 C 55 24, 71 20, 79 27 C 87 19, 104 23, 105 36 C 115 41, 113 55, 102 57 C 98 52, 87 50, 79 51 C 69 50, 61 52, 55 57 Z"
        fill="#FFFDF8"
        stroke="#641623"
        strokeWidth="3.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Forehead & Crown Curl Loops */}
      <path
        d="M 58 53 C 54 44, 65 40, 69 47 C 71 52, 65 55, 63 50"
        stroke="#641623"
        strokeWidth="3.1"
        strokeLinecap="round"
      />
      <path
        d="M 70 46 C 71 36, 86 35, 88 45 C 89 51, 81 53, 79 48"
        stroke="#641623"
        strokeWidth="3.1"
        strokeLinecap="round"
      />
      <path
        d="M 88 46 C 93 38, 103 42, 101 51 C 100 56, 94 56, 94 51"
        stroke="#641623"
        strokeWidth="3.1"
        strokeLinecap="round"
      />
    </svg>
  );
};

/**
 * Scroll-reactive mascot guide perched cleanly in the bottom-right corner.
 * Shifts expressions & points toward the active section as you scroll, and always clears FloatingCartBar.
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
  const [isBlinking, setIsBlinking] = useState<boolean>(false);
  const [scrollDir, setScrollDir] = useState<'up' | 'down'>('down');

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

  // Periodic natural blink every ~4.6 seconds
  useEffect(() => {
    let blinkTimeout: ReturnType<typeof setTimeout> | null = null;
    const interval = setInterval(() => {
      setIsBlinking(true);
      blinkTimeout = setTimeout(() => setIsBlinking(false), 150);
    }, 4600);
    return () => {
      clearInterval(interval);
      if (blinkTimeout) clearTimeout(blinkTimeout);
    };
  }, []);

  // Scroll choreography & velocity lean
  useEffect(() => {
    if (dismissed) return;

    let rafId: number | null = null;

    const evaluateScrollScene = () => {
      rafId = null;
      const y = window.scrollY;
      const delta = y - lastScrollYRef.current;
      lastScrollYRef.current = y;

      if (Math.abs(delta) > 2) {
        setScrollDir(delta > 0 ? 'down' : 'up');
        const clampedTilt = Math.max(-5, Math.min(5, delta * 0.18));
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
        // Bottom-of-page fallback so FAQ/Footer wave reliably shows
        const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
        if (maxScroll > 0 && y >= maxScroll - 140) {
          active = HOME_SCENES[HOME_SCENES.length - 1];
        }
        matched = active;
      } else {
        const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
        const progress = Math.min(1, Math.max(0, y / maxScroll));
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

  const lookOffset = {
    x: scene.pose === 'point-up-left' || scene.pose === 'excited-point' ? -1.4 : -0.4,
    y:
      scrollDir === 'up' || scene.pose === 'point-up-left'
        ? -1.1
        : scrollDir === 'down'
          ? 0.6
          : 0,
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
          <span className="font-['Fredoka'] font-bold text-[11px] sm:text-xs text-[#641623] whitespace-nowrap">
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
          className="relative w-[68px] h-[76px] sm:w-[92px] sm:h-[102px] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#641623] rounded-2xl"
          style={{
            transform: `rotate(${scrollTilt}deg) scale(${tapBounce ? 1.1 : 1}) translateY(${tapBounce ? '-6px' : '0px'})`,
            transition: 'transform 220ms cubic-bezier(0.34, 1.56, 0.64, 1)',
            filter:
              'drop-shadow(0 0 2px #FFFDF8) drop-shadow(0 0 1px #FFFDF8) drop-shadow(0 6px 12px rgba(100, 22, 35, 0.16))',
          }}
        >
          <div className="w-full h-full animate-mascotFloat">
            {scene.pose === 'profile-flower' ? (
              <MascotProfileView />
            ) : (
              <MascotFrontView
                pose={scene.pose}
                showHeart={scene.showHeart}
                isBlinking={isBlinking}
                lookOffset={lookOffset}
              />
            )}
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
