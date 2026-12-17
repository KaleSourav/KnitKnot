import React, { useMemo, useState } from 'react';
import { formatINR } from '../utils/bouquetLogic';
import {
  STUDIO_ASSETS,
  useStudioSprite,
  type SpriteProcessOptions,
} from '../utils/studioSprites';

interface CashRegisterProps {
  total: number | null;
  stemCount: number;
  flowerCount: number;
  validationError: string | null;
  receiptOpen: boolean;
  onToggleReceipt: () => void;
  onSendBouquet: () => void;
  onQuickWrap: () => void;
}

export const CashRegister: React.FC<CashRegisterProps> = ({
  total,
  stemCount,
  flowerCount,
  validationError,
  receiptOpen,
  onToggleReceipt,
  onSendBouquet,
  onQuickWrap,
}) => {
  const [pressed, setPressed] = useState(false);

  const registerOpts = useMemo<SpriteProcessOptions>(
    () => ({
      quadrant: 'full',
      maxSize: 560,
      removeInteriorWhite: true,
      detailSharpen: 0.72,
      shadowDeepen: 0.24,
      highlightLift: 0.14,
      vibrancyBoost: 1.2,
      richnessShift: -0.03,
    }),
    []
  );
  const registerSprite = useStudioSprite(STUDIO_ASSETS.cashRegister, registerOpts);

  const handlePressSend = () => {
    setPressed(true);
    setTimeout(() => setPressed(false), 200);
    onSendBouquet();
  };

  return (
    <div className="flex flex-col items-center w-full max-w-[290px] mx-auto select-none">
      {/* Photorealistic 3D Vintage Knotsnco Cash Register */}
      <div
        className={`relative w-full aspect-square [container-type:inline-size] transition-transform duration-150 ${
          pressed ? 'scale-[0.985]' : ''
        }`}
      >
        {registerSprite ? (
          <img
            src={registerSprite}
            alt="Knotsnco vintage cream and burgundy cash register"
            draggable={false}
            className="w-full h-full object-contain pointer-events-none select-none brightness-[1.03] contrast-[1.12] saturate-[1.18] drop-shadow-[0_16px_22px_rgba(28,6,12,0.46)]"
          />
        ) : (
          <div className="w-full h-full rounded-3xl bg-[#FFF5CC]/80 border border-[#811B2B]/20" />
        )}

        {/* Clickable Curled Paper Receipt Slot on Top of Register */}
        <button
          type="button"
          onClick={onToggleReceipt}
          aria-expanded={receiptOpen}
          aria-label={receiptOpen ? 'Hide itemized receipt' : 'View itemized receipt'}
          title={receiptOpen ? 'Hide itemized receipt' : 'Click paper roll to view receipt'}
          className="group absolute left-[34%] top-[2%] w-[36%] h-[22%] max-lg:before:absolute max-lg:before:inset-x-0 max-lg:before:-inset-y-2 rounded-t-xl cursor-pointer focus-visible:outline-2 focus-visible:outline-[#811B2B] flex items-end justify-center pb-0.5 sm:pb-1"
        >
          <span className="px-2 py-0.5 rounded-full bg-[#2B1218]/92 text-[#FFE23B] text-[8.5px] sm:text-[9px] font-rounded font-bold tracking-wide opacity-95 group-hover:opacity-100 group-hover:-translate-y-0.5 transition-all shadow-sm whitespace-nowrap">
            {receiptOpen ? 'Hide' : 'Receipt'}
          </span>
        </button>

        {/* Live Glowing INR Total Directly Inside the Register's Dark Glass Bezel */}
        <div
          className="absolute left-[34.2%] top-[24.8%] w-[36.5%] h-[9.6%] flex items-center justify-center px-[2.5%] overflow-hidden pointer-events-none"
          style={{ transform: 'rotate(1.45deg)' }}
        >
          <p
            key={total}
            data-testid="cash-register-total"
            className="font-mono tabular-nums text-[8.2cqw] lg:text-[7.4cqw] font-bold text-[#FFFEF5] tracking-tight drop-shadow-[0_0_8px_rgba(255,245,204,0.55)] leading-none"
          >
            {total == null ? '—' : formatINR(total)}
          </p>
        </div>

        {/* Interactive SEND MY BOUQUET Action Bar Mounted Strictly Inside the Yellow Key */}
        <button
          type="button"
          onClick={handlePressSend}
          aria-label="SEND MY BOUQUET"
          className="absolute left-[16%] top-[64.5%] max-lg:top-[71.75%] max-lg:-translate-y-1/2 w-[43%] h-[14.5%] max-lg:min-h-11 px-[2.2%] rounded-md cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#811B2B] flex items-center justify-center overflow-hidden transition-transform hover:brightness-105 active:mt-0.5"
          style={{ transform: 'rotate(2.8deg)' }}
        >
          <svg
            viewBox="0 0 186 28"
            className="w-full h-full overflow-visible pointer-events-none select-none"
            aria-hidden="true"
          >
            <text
              x="93"
              y="19.5"
              textAnchor="middle"
              fill="#4A0F1A"
              fontFamily="var(--font-rounded)"
              fontWeight="800"
              fontSize="16.8"
              letterSpacing="0.4"
              style={{ filter: 'drop-shadow(0 0.8px 0 rgba(255,254,248,0.72))' }}
            >
              SEND MY BOUQUET
            </text>
          </svg>
        </button>
      </div>

      {/* Subtle Florist Counter Caption Beneath Register */}
      <div className="-mt-2.5 sm:-mt-3 text-center text-[10px] sm:text-[11px] text-[#5E2A36] leading-snug">
        <p className="font-semibold">
          {stemCount} {stemCount === 1 ? 'stem' : 'stems'} ({flowerCount}{' '}
          {flowerCount === 1 ? 'flower' : 'flowers'}) · Made by you
        </p>
        <button
          type="button"
          onClick={onQuickWrap}
          className="text-[#811B2B] font-semibold underline decoration-[#811B2B]/50 underline-offset-2 hover:decoration-[#811B2B] mt-0.5 cursor-pointer"
        >
          Change wrapping paper
        </button>
      </div>

      {/* Validation Error Feedback */}
      {validationError && (
        <div
          role="alert"
          className="mt-2 w-full rounded-xl bg-[#811B2B] text-[#FFFEF8] px-3 py-1.5 text-[11px] font-medium text-center shadow-md"
        >
          {validationError}
        </div>
      )}
    </div>
  );
};
