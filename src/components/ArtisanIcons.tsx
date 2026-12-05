import React from 'react';

interface IconProps {
  className?: string;
  style?: React.CSSProperties;
}

/** 4-point sparkle star matching brand aesthetic */
export const SparkleIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none">
    <path
      d="M12 2L14.5 9.5L22 12L14.5 14.5L12 22L9.5 14.5L2 12L9.5 9.5L12 2Z"
      fill="#F7BE44"
      stroke="#641623"
      strokeWidth="1.8"
      strokeLinejoin="round"
    />
  </svg>
);

/** Handcrafted 5-petal daisy icon */
export const DaisyIcon: React.FC<IconProps> = ({ className = 'w-4 h-4', style }) => (
  <svg viewBox="0 0 24 24" className={className} style={style} fill="none">
    <circle cx="12" cy="6.5" r="3" fill="#FCE2EB" stroke="#641623" strokeWidth="1.6" />
    <circle cx="17.2" cy="10.2" r="3" fill="#FCE2EB" stroke="#641623" strokeWidth="1.6" />
    <circle cx="15.2" cy="16.2" r="3" fill="#FCE2EB" stroke="#641623" strokeWidth="1.6" />
    <circle cx="8.8" cy="16.2" r="3" fill="#FCE2EB" stroke="#641623" strokeWidth="1.6" />
    <circle cx="6.8" cy="10.2" r="3" fill="#FCE2EB" stroke="#641623" strokeWidth="1.6" />
    <circle cx="12" cy="12" r="3" fill="#F7BE44" stroke="#641623" strokeWidth="1.6" />
  </svg>
);

/** Soft yarn ball skein icon */
export const YarnBallIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none">
    <circle cx="12" cy="12" r="8.5" fill="#F9A8D4" stroke="#641623" strokeWidth="1.8" />
    <path d="M5.5 9.5C8.5 6.5 15.5 7 18.5 10" stroke="#641623" strokeWidth="1.5" strokeLinecap="round" />
    <path d="M5 13.5C8 10.5 15 11 19 13.5" stroke="#641623" strokeWidth="1.5" strokeLinecap="round" />
    <path d="M7.5 17.5C10 15 14 15.5 16.5 17.5" stroke="#641623" strokeWidth="1.5" strokeLinecap="round" />
    <path d="M16 19.5C18.5 21 21 20 22 18" stroke="#641623" strokeWidth="1.5" strokeLinecap="round" />
  </svg>
);

/** Yarn ball + crochet needle icon */
export const CrochetHookIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none">
    <circle cx="11" cy="13" r="7" fill="#D6E8EF" stroke="#641623" strokeWidth="1.7" />
    <path d="M6 11.5C8.5 9 13.5 9.5 16 12" stroke="#641623" strokeWidth="1.4" strokeLinecap="round" />
    <path d="M6.5 15C9 12.5 13.5 13 16 15.5" stroke="#641623" strokeWidth="1.4" strokeLinecap="round" />
    <line x1="4" y1="20" x2="20" y2="4" stroke="#F7BE44" strokeWidth="2.8" strokeLinecap="round" />
    <line x1="4" y1="20" x2="20" y2="4" stroke="#641623" strokeWidth="1.6" strokeLinecap="round" />
    <circle cx="19.5" cy="4.5" r="1.3" fill="#641623" />
  </svg>
);

/** Adorable Surat Daadi artisan icon */
export const DaadiIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none">
    <circle cx="12" cy="5.5" r="3" fill="#E2E8F0" stroke="#641623" strokeWidth="1.5" />
    <circle cx="12" cy="11.5" r="5" fill="#FFE4D6" stroke="#641623" strokeWidth="1.6" />
    <path d="M7.5 10.5C7.5 7.5 16.5 7.5 16.5 10.5" fill="#CBD5E1" stroke="#641623" strokeWidth="1.5" />
    <circle cx="10.2" cy="11.8" r="1.4" fill="white" stroke="#641623" strokeWidth="1.2" />
    <circle cx="13.8" cy="11.8" r="1.4" fill="white" stroke="#641623" strokeWidth="1.2" />
    <line x1="11.6" y1="11.8" x2="12.4" y2="11.8" stroke="#641623" strokeWidth="1.2" />
    <path d="M10.5 14.2Q12 15.5 13.5 14.2" stroke="#641623" strokeWidth="1.3" strokeLinecap="round" />
    <path d="M6.5 21C7 17.5 17 17.5 17.5 21Z" fill="#FCE2EB" stroke="#641623" strokeWidth="1.5" />
  </svg>
);

/** Envelope with heart wax seal for custom gift notes */
export const LoveLetterIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none">
    <rect x="3" y="5" width="18" height="14" rx="2.5" fill="#FFFDF9" stroke="#641623" strokeWidth="1.7" />
    <path d="M3 6.5L12 13L21 6.5" stroke="#641623" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    <path
      d="M12 16.2C10.5 14.9 9.5 13.9 9.5 12.8C9.5 11.9 10.2 11.2 11.1 11.2C11.5 11.2 11.8 11.4 12 11.7C12.2 11.4 12.5 11.2 12.9 11.2C13.8 11.2 14.5 11.9 14.5 12.8C14.5 13.9 13.5 14.9 12 16.2Z"
      fill="#D96B7D"
      stroke="#641623"
      strokeWidth="1"
    />
  </svg>
);

/** Gift box with ribbon bow icon */
export const GiftBoxIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none">
    <rect x="4" y="10" width="16" height="10.5" rx="1.5" fill="#FFE9A7" stroke="#641623" strokeWidth="1.7" />
    <rect x="3" y="7" width="18" height="3.5" rx="1" fill="#F9A8D4" stroke="#641623" strokeWidth="1.7" />
    <line x1="12" y1="7" x2="12" y2="20.5" stroke="#641623" strokeWidth="1.7" />
    <path d="M12 7C12 7 8 3 6.5 4.8C5.3 6.2 8.5 7 12 7Z" fill="#FCE2EB" stroke="#641623" strokeWidth="1.5" />
    <path d="M12 7C12 7 16 3 17.5 4.8C18.7 6.2 15.5 7 12 7Z" fill="#FCE2EB" stroke="#641623" strokeWidth="1.5" />
  </svg>
);

/** Tied forever bouquet icon */
export const BouquetIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none">
    <path d="M7 10L12 20L17 10Z" fill="#FFE9A7" stroke="#641623" strokeWidth="1.6" strokeLinejoin="round" />
    <circle cx="9.5" cy="7.5" r="2.8" fill="#FCE2EB" stroke="#641623" strokeWidth="1.5" />
    <circle cx="14.5" cy="7.5" r="2.8" fill="#D6E8EF" stroke="#641623" strokeWidth="1.5" />
    <circle cx="12" cy="5.5" r="2.8" fill="#F7BE44" stroke="#641623" strokeWidth="1.5" />
    <path d="M10.5 14.5L13.5 14.5" stroke="#D96B7D" strokeWidth="2" strokeLinecap="round" />
  </svg>
);

/** Courier delivery van icon */
export const DeliveryTruckIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none">
    <rect x="2" y="6" width="13" height="10" rx="1.5" fill="#D6E8EF" stroke="#641623" strokeWidth="1.7" />
    <path d="M15 9H19L22 12V16H15V9Z" fill="#FCF7D1" stroke="#641623" strokeWidth="1.7" strokeLinejoin="round" />
    <circle cx="6.5" cy="17.5" r="2" fill="#FFFDF9" stroke="#641623" strokeWidth="1.7" />
    <circle cx="18" cy="17.5" r="2" fill="#FFFDF9" stroke="#641623" strokeWidth="1.7" />
  </svg>
);

/** Eco-friendly crochet leaf icon */
export const LeafIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none">
    <path
      d="M11 20C5.5 20 3 15.5 3 11C3 6.5 7.5 3 14 3C16.5 3 19 4 21 6C21 14 16.5 20 11 20Z"
      fill="#E3F5E1"
      stroke="#641623"
      strokeWidth="1.7"
      strokeLinejoin="round"
    />
    <path d="M3.5 20.5C6.5 16.5 10.5 12.5 16 8.5" stroke="#641623" strokeWidth="1.6" strokeLinecap="round" />
  </svg>
);

/** Cozy clock icon for artisan hours */
export const ClockIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none">
    <circle cx="12" cy="12" r="8.5" fill="#FCF7D1" stroke="#641623" strokeWidth="1.7" />
    <polyline points="12 7.5 12 12 15 13.5" stroke="#641623" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/** Feather duster / brush icon for care instructions */
export const FeatherDusterIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none">
    <line x1="5" y1="19" x2="11.5" y2="12.5" stroke="#641623" strokeWidth="2.2" strokeLinecap="round" />
    <path
      d="M10.5 13.5C9 11 10 7 13 5C16 3 19.5 4.5 19.5 4.5C19.5 4.5 21 8 19 11C17 14 13 15 10.5 13.5Z"
      fill="#FCE2EB"
      stroke="#641623"
      strokeWidth="1.6"
      strokeLinejoin="round"
    />
    <path d="M13 10.5L17 6.5" stroke="#641623" strokeWidth="1.4" strokeLinecap="round" />
  </svg>
);

/** Water droplet icon for spot cleaning */
export const DropletIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none">
    <path
      d="M12 3.5C12 3.5 6 10.5 6 14.5C6 17.8 8.7 20.5 12 20.5C15.3 20.5 18 17.8 18 14.5C18 10.5 12 3.5 12 3.5Z"
      fill="#D6E8EF"
      stroke="#641623"
      strokeWidth="1.7"
      strokeLinejoin="round"
    />
    <path d="M9.5 15C9.5 16.5 10.5 17.5 11.5 17.8" stroke="#641623" strokeWidth="1.4" strokeLinecap="round" />
  </svg>
);

/** Cozy sun icon for display guidance */
export const SunIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none">
    <circle cx="12" cy="12" r="4.5" fill="#FDE047" stroke="#641623" strokeWidth="1.7" />
    <line x1="12" y1="3" x2="12" y2="5" stroke="#641623" strokeWidth="1.7" strokeLinecap="round" />
    <line x1="12" y1="19" x2="12" y2="21" stroke="#641623" strokeWidth="1.7" strokeLinecap="round" />
    <line x1="3" y1="12" x2="5" y2="12" stroke="#641623" strokeWidth="1.7" strokeLinecap="round" />
    <line x1="19" y1="12" x2="21" y2="12" stroke="#641623" strokeWidth="1.7" strokeLinecap="round" />
    <line x1="5.6" y1="5.6" x2="7.1" y2="7.1" stroke="#641623" strokeWidth="1.7" strokeLinecap="round" />
    <line x1="16.9" y1="16.9" x2="18.4" y2="18.4" stroke="#641623" strokeWidth="1.7" strokeLinecap="round" />
    <line x1="18.4" y1="5.6" x2="16.9" y2="7.1" stroke="#641623" strokeWidth="1.7" strokeLinecap="round" />
    <line x1="7.1" y1="16.9" x2="5.6" y2="18.4" stroke="#641623" strokeWidth="1.7" strokeLinecap="round" />
  </svg>
);

/** Drooping wilted flower icon for fresh flower comparison */
export const WiltedFlowerIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none">
    <path d="M9 21V11C9 7.5 11.5 6 14 7" stroke="#991B1B" strokeWidth="1.7" strokeLinecap="round" />
    <path d="M14 7C16.5 8 17.5 11 15 12.5C13 13.5 12.5 10.5 14 7Z" fill="#FECACA" stroke="#991B1B" strokeWidth="1.5" />
    <path d="M9 16L6 14.5" stroke="#991B1B" strokeWidth="1.5" strokeLinecap="round" />
  </svg>
);

/** Verified green checkmark icon */
export const CheckCircleIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none">
    <circle cx="12" cy="12" r="9" fill="#E3F5E1" stroke="#236E38" strokeWidth="1.8" />
    <polyline points="8.5 12.2 11 14.7 15.8 9.5" stroke="#236E38" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/** Wooden yarn spool with criss-cross embroidery thread & flowing tail */
export const YarnSpoolIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
    <rect x="6" y="4" width="12" height="3" rx="1.2" fill="#FFF5CC" stroke="#641623" strokeWidth="1.6" />
    <rect x="6" y="17" width="12" height="3" rx="1.2" fill="#FFF5CC" stroke="#641623" strokeWidth="1.6" />
    <rect x="7.5" y="7" width="9" height="10" fill="#FCE2EB" stroke="#641623" strokeWidth="1.5" />
    <path d="M7.5 9.5L16.5 12M7.5 12.5L16.5 15M16.5 9.5L7.5 12.5" stroke="#811B2B" strokeWidth="1.35" strokeLinecap="round" />
    <path d="M16.5 15.5C19 15.5 20.5 14 21 12" stroke="#641623" strokeWidth="1.5" strokeLinecap="round" />
  </svg>
);

/** Hand-stitched knit heart icon (outline or filled via currentColor) */
export const CrochetHeartIcon: React.FC<IconProps & { filled?: boolean }> = ({
  className = 'w-4 h-4',
  filled = false,
}) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
    <path
      d="M12 20.2C7.4 16.5 3.5 13 3.5 8.7C3.5 5.9 5.6 3.8 8.3 3.8C9.9 3.8 11.2 4.6 12 5.9C12.8 4.6 14.1 3.8 15.7 3.8C18.4 3.8 20.5 5.9 20.5 8.7C20.5 13 16.6 16.5 12 20.2Z"
      fill={filled ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    {!filled && (
      <path d="M8.5 7.5C8 8.5 8.2 9.6 8.8 10.4" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" opacity="0.55" />
    )}
  </svg>
);

/** Woven golden heart emblem for artisan chapter & heritage stats */
export const GoldenStitchHeartIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
    <path
      d="M12 20.2C7.4 16.5 3.5 13 3.5 8.7C3.5 5.9 5.6 3.8 8.3 3.8C9.9 3.8 11.2 4.6 12 5.9C12.8 4.6 14.1 3.8 15.7 3.8C18.4 3.8 20.5 5.9 20.5 8.7C20.5 13 16.6 16.5 12 20.2Z"
      fill="#F7BE44"
      stroke="#641623"
      strokeWidth="1.7"
      strokeLinejoin="round"
    />
    <path d="M8.5 8.5L15.5 12.5M9.5 13L15 8.5" stroke="#641623" strokeWidth="1.2" strokeLinecap="round" opacity="0.65" />
  </svg>
);

/** Notched craft coupon ticket with percentage seal for Craft Offers */
export const CraftOfferTicketIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
    <path
      d="M4 6.5C4 5.7 4.7 5 5.5 5H18.5C19.3 5 20 5.7 20 6.5V9.8C18.8 9.8 17.8 10.8 17.8 12C17.8 13.2 18.8 14.2 20 14.2V17.5C20 18.3 19.3 19 18.5 19H5.5C4.7 19 4 18.3 4 17.5V14.2C5.2 14.2 6.2 13.2 6.2 12C6.2 10.8 5.2 9.8 4 9.8V6.5Z"
      fill="#FFE9A7"
      stroke="#641623"
      strokeWidth="1.65"
      strokeLinejoin="round"
    />
    <line x1="9.5" y1="8.5" x2="9.5" y2="15.5" stroke="#641623" strokeWidth="1.3" strokeDasharray="1.8 1.8" strokeLinecap="round" />
    <circle cx="13.2" cy="10.2" r="1" fill="#811B2B" />
    <circle cx="16.4" cy="13.8" r="1" fill="#811B2B" />
    <line x1="16.5" y1="9.8" x2="13" y2="14.2" stroke="#811B2B" strokeWidth="1.5" strokeLinecap="round" />
  </svg>
);

/** Minimalist coupon tag icon for promo inputs */
export const CouponTagIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
    <path
      d="M11.8 3.8H5.5C4.6 3.8 3.8 4.6 3.8 5.5V11.8C3.8 12.3 4 12.7 4.3 13L11.5 20.2C12.2 20.9 13.3 20.9 14 20.2L20.2 14C20.9 13.3 20.9 12.2 20.2 11.5L13 4.3C12.7 4 12.3 3.8 11.8 3.8Z"
      fill="#FFF5CC"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinejoin="round"
    />
    <circle cx="8" cy="8" r="1.4" fill="currentColor" />
  </svg>
);

/** Crisp four-point woven sparkle emblem (inherits currentColor) */
export const SavingsGlowIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
    <path
      d="M11 3L12.8 8.4L18.2 10.2L12.8 12L11 17.4L9.2 12L3.8 10.2L9.2 8.4L11 3Z"
      fill="currentColor"
      stroke="currentColor"
      strokeWidth="1.2"
      strokeLinejoin="round"
    />
    <path
      d="M18.5 14L19.3 16.4L21.7 17.2L19.3 18L18.5 20.4L17.7 18L15.3 17.2L17.7 16.4L18.5 14Z"
      fill="currentColor"
    />
  </svg>
);

/** Architectural 6-point woven knot rosette */
export const StitchAsteriskIcon: React.FC<IconProps> = ({ className = 'w-3.5 h-3.5', style }) => (
  <svg viewBox="0 0 24 24" className={className} style={style} fill="none" aria-hidden="true">
    <line x1="12" y1="3" x2="12" y2="21" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
    <line x1="4.2" y1="7.5" x2="19.8" y2="16.5" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
    <line x1="19.8" y1="7.5" x2="4.2" y2="16.5" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
    <circle cx="12" cy="12" r="2.2" fill="#F7BE44" stroke="currentColor" strokeWidth="1.4" />
  </svg>
);

/** Cozy sunlit artisan cottage home icon */
export const CottageHomeIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
    <path d="M3 11L12 4L21 11" stroke="#641623" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M5.5 9.5V19.5C5.5 20.1 5.9 20.5 6.5 20.5H17.5C18.1 20.5 18.5 20.1 18.5 19.5V9.5" fill="#FFF5CC" stroke="#641623" strokeWidth="1.7" />
    <rect x="10" y="13.5" width="4" height="7" rx="1" fill="#FCE2EB" stroke="#641623" strokeWidth="1.5" />
    <path d="M12 10.5C11.4 10 10.9 9.5 10.9 9C10.9 8.6 11.2 8.3 11.6 8.3C11.8 8.3 11.9 8.4 12 8.5C12.1 8.4 12.2 8.3 12.4 8.3C12.8 8.3 13.1 8.6 13.1 9C13.1 9.5 12.6 10 12 10.5Z" fill="#811B2B" />
  </svg>
);

/** Rounded warning octagon/triangle badge */
export const AlertTriangleIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
    <path
      d="M10.4 4.2L3.1 16.9C2.4 18.1 3.3 19.6 4.7 19.6H19.3C20.7 19.6 21.6 18.1 20.9 16.9L13.6 4.2C12.9 3 11.1 3 10.4 4.2Z"
      fill="#FEE2E2"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinejoin="round"
    />
    <line x1="12" y1="9" x2="12" y2="13.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    <circle cx="12" cy="16.5" r="1" fill="currentColor" />
  </svg>
);

/** Crisp camcorder video reel icon */
export const VideoReelIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
    <rect x="3" y="6.5" width="13" height="11" rx="2.5" fill="#FCE2EB" stroke="currentColor" strokeWidth="1.7" />
    <path d="M16 10L21 7.2V16.8L16 14V10Z" fill="#FFF5CC" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
  </svg>
);

/** Crisp directional chevron icon */
export const ChevronIcon: React.FC<IconProps & { direction?: 'up' | 'down' | 'right' | 'left' }> = ({
  className = 'w-3.5 h-3.5',
  direction = 'down',
}) => {
  const rotation =
    direction === 'up'
      ? 'rotate-180'
      : direction === 'right'
      ? '-rotate-90'
      : direction === 'left'
      ? 'rotate-90'
      : '';
  return (
    <svg
      viewBox="0 0 24 24"
      className={`${className} ${rotation} transition-transform duration-200`}
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <polyline points="6 9 12 15 18 9" />
    </svg>
  );
};

/** Crisp check stroke icon */
export const CheckStrokeIcon: React.FC<IconProps> = ({ className = 'w-3 h-3' }) => (
  <svg
    viewBox="0 0 24 24"
    className={className}
    fill="none"
    stroke="currentColor"
    strokeWidth="3"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <polyline points="5 12.5 9.8 17.2 19.5 6.8" />
  </svg>
);

/** Crisp close (X) icon */
export const CloseXIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg
    viewBox="0 0 24 24"
    className={className}
    fill="none"
    stroke="currentColor"
    strokeWidth="2.3"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <line x1="18" y1="6" x2="6" y2="18" />
    <line x1="6" y1="6" x2="18" y2="18" />
  </svg>
);

/** Crisp star stitch rating icon */
export const StarStitchIcon: React.FC<IconProps> = ({ className = 'w-3.5 h-3.5' }) => (
  <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
    <path d="M12 2.6L14.9 8.6L21.5 9.5L16.7 14.1L17.9 20.7L12 17.5L6.1 20.7L7.3 14.1L2.5 9.5L9.1 8.6L12 2.6Z" />
  </svg>
);

/** Hand-tied satin bow icon */
export const RibbonBowIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
    <path d="M12 12C9 9 4.5 7.5 4.5 11C4.5 14 8.5 13 12 12Z" fill="#F9A8D4" stroke="#641623" strokeWidth="1.6" strokeLinejoin="round" />
    <path d="M12 12C15 9 19.5 7.5 19.5 11C19.5 14 15.5 13 12 12Z" fill="#F9A8D4" stroke="#641623" strokeWidth="1.6" strokeLinejoin="round" />
    <path d="M11 13L7 20M13 13L17 20" stroke="#641623" strokeWidth="1.6" strokeLinecap="round" />
    <circle cx="12" cy="12" r="2" fill="#FFF5CC" stroke="#641623" strokeWidth="1.6" />
  </svg>
);

/** Delicate pencil / pen nib icon for handwritten gift notes */
export const PenStitchIcon: React.FC<IconProps> = ({ className = 'w-3.5 h-3.5' }) => (
  <svg
    viewBox="0 0 24 24"
    className={className}
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M12 20h9" />
    <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
  </svg>
);

