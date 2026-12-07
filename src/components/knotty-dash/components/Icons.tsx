import type { PowerUpType } from '../game/types';

export function KnottyDashEmblem({ className = 'w-full max-w-[430px]' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 460 148"
      className={className}
      role="img"
      aria-label="KNOTTY DASH – THE BLOOM RUN"
    >
      {/* Warm handcrafted stitched banner ribbon behind title */}
      <g>
        <rect
          x="10"
          y="14"
          width="440"
          height="92"
          rx="26"
          fill="#FFF5CC"
          stroke="#811B2B"
          strokeWidth="5"
        />
        <rect
          x="20"
          y="23"
          width="420"
          height="74"
          rx="19"
          fill="none"
          stroke="#F5D76E"
          strokeWidth="2.5"
          strokeDasharray="9 7"
        />
        {/* Corner crochet flowers */}
        <g transform="translate(32, 34)">
          <circle cx="0" cy="-10" r="7" fill="#F8D9D8" stroke="#811B2B" strokeWidth="2" />
          <circle cx="9.5" cy="-3" r="7" fill="#F8D9D8" stroke="#811B2B" strokeWidth="2" />
          <circle cx="6" cy="8" r="7" fill="#F8D9D8" stroke="#811B2B" strokeWidth="2" />
          <circle cx="-6" cy="8" r="7" fill="#F8D9D8" stroke="#811B2B" strokeWidth="2" />
          <circle cx="-9.5" cy="-3" r="7" fill="#F8D9D8" stroke="#811B2B" strokeWidth="2" />
          <circle cx="0" cy="0" r="6" fill="#F5D76E" stroke="#811B2B" strokeWidth="2" />
        </g>
        <g transform="translate(428, 34)">
          <circle cx="0" cy="-10" r="7" fill="#C5E7D4" stroke="#811B2B" strokeWidth="2" />
          <circle cx="9.5" cy="-3" r="7" fill="#C5E7D4" stroke="#811B2B" strokeWidth="2" />
          <circle cx="6" cy="8" r="7" fill="#C5E7D4" stroke="#811B2B" strokeWidth="2" />
          <circle cx="-6" cy="8" r="7" fill="#C5E7D4" stroke="#811B2B" strokeWidth="2" />
          <circle cx="-9.5" cy="-3" r="7" fill="#C5E7D4" stroke="#811B2B" strokeWidth="2" />
          <circle cx="0" cy="0" r="6" fill="#F5D76E" stroke="#811B2B" strokeWidth="2" />
        </g>

        {/* Chunky stitched KNOTTY DASH lettering */}
        <text
          x="230"
          y="74"
          textAnchor="middle"
          fontFamily="'Bricolage Grotesque', sans-serif"
          fontWeight="800"
          fontSize="48"
          letterSpacing="-0.5"
          fill="#811B2B"
          stroke="#FFFEF8"
          strokeWidth="6"
          paintOrder="stroke fill"
        >
          KNOTTY DASH
        </text>
      </g>

      {/* Burgundy stitched subtitle plaque */}
      <g transform="translate(92, 96)">
        <rect
          x="0"
          y="0"
          width="276"
          height="36"
          rx="18"
          fill="#811B2B"
          stroke="#FFF5CC"
          strokeWidth="3"
        />
        <text
          x="138"
          y="23.5"
          textAnchor="middle"
          fontFamily="'Bricolage Grotesque', sans-serif"
          fontWeight="700"
          fontSize="16"
          letterSpacing="2.4"
          fill="#FFF5CC"
        >
          THE BLOOM RUN
        </text>
      </g>
    </svg>
  );
}

export function FlowerIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <circle cx="12" cy="5.5" r="3.6" fill="#F497A9" stroke="#2A161A" strokeWidth="1.5" />
      <circle cx="18.2" cy="10" r="3.6" fill="#F497A9" stroke="#2A161A" strokeWidth="1.5" />
      <circle cx="15.8" cy="17.2" r="3.6" fill="#F497A9" stroke="#2A161A" strokeWidth="1.5" />
      <circle cx="8.2" cy="17.2" r="3.6" fill="#F497A9" stroke="#2A161A" strokeWidth="1.5" />
      <circle cx="5.8" cy="10" r="3.6" fill="#F497A9" stroke="#2A161A" strokeWidth="1.5" />
      <circle cx="12" cy="12" r="3.5" fill="#F5D76E" stroke="#2A161A" strokeWidth="1.5" />
    </svg>
  );
}

export function BouquetIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path d="M6.5 11.5L12 22L17.5 11.5Z" fill="#EAD5B4" stroke="#2A161A" strokeWidth="1.6" strokeLinejoin="round" />
      <circle cx="8.5" cy="8.5" r="3.2" fill="#F497A9" stroke="#2A161A" strokeWidth="1.4" />
      <circle cx="15.5" cy="8.5" r="3.2" fill="#F5D76E" stroke="#2A161A" strokeWidth="1.4" />
      <circle cx="12" cy="6.2" r="3.4" fill="#811B2B" stroke="#2A161A" strokeWidth="1.4" />
      <path d="M9.5 14.5H14.5" stroke="#811B2B" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

export function YarnSpoolIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <rect x="6" y="6.5" width="12" height="11" rx="2" fill="#811B2B" stroke="#2A161A" strokeWidth="1.5" />
      <path d="M6 10H18M6 14H18" stroke="#F5D76E" strokeWidth="1.6" />
      <rect x="4" y="4" width="16" height="3.2" rx="1.6" fill="#D9A76A" stroke="#2A161A" strokeWidth="1.5" />
      <rect x="4" y="16.8" width="16" height="3.2" rx="1.6" fill="#D9A76A" stroke="#2A161A" strokeWidth="1.5" />
    </svg>
  );
}

export function PowerUpIcon({ type, className = 'w-5 h-5' }: { type: PowerUpType; className?: string }) {
  switch (type) {
    case 'yarn_shield':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path
            d="M12 3L4.5 6.2V11.5C4.5 16.2 7.7 20.1 12 21.5C16.3 20.1 19.5 16.2 19.5 11.5V6.2L12 3Z"
            fill="#D9EEF5"
            stroke="#2A161A"
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
          <circle cx="12" cy="11.8" r="3.4" fill="none" stroke="#811B2B" strokeWidth="1.6" />
        </svg>
      );
    case 'flower_magnet':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path
            d="M6 4V12C6 15.3 8.7 18 12 18C15.3 18 18 15.3 18 12V4H14.5V12C14.5 13.4 13.4 14.5 12 14.5C10.6 14.5 9.5 13.4 9.5 12V4H6Z"
            fill="#F497A9"
            stroke="#2A161A"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <rect x="6" y="4" width="3.5" height="3.5" fill="#FFF5CC" stroke="#2A161A" strokeWidth="1.3" />
          <rect x="14.5" y="4" width="3.5" height="3.5" fill="#FFF5CC" stroke="#2A161A" strokeWidth="1.3" />
        </svg>
      );
    case 'golden_needle':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path
            d="M19 4L5 18L4 20L6 19L20 5L19 4Z"
            fill="#F5D76E"
            stroke="#2A161A"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <path d="M10 6C12 4 16 6 17 9" fill="none" stroke="#811B2B" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case 'double_bloom':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <circle cx="12" cy="12" r="9" fill="#811B2B" stroke="#2A161A" strokeWidth="1.6" />
          <text
            x="12"
            y="15.8"
            textAnchor="middle"
            fontFamily="'Bricolage Grotesque', sans-serif"
            fontWeight="800"
            fontSize="11"
            fill="#FFF5CC"
          >
            2x
          </text>
        </svg>
      );
    case 'bouquet_frenzy':
      return <BouquetIcon className={className} />;
  }
}
