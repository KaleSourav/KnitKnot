import React from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  RefreshCw,
  ShoppingBag,
  X,
} from 'lucide-react';
import { RIBBON_MAP } from '../data/catalog';
import type {
  BouquetNote,
  BouquetReceiptData,
  CartBouquetEntry,
  PlacedStem,
  PriceMismatchWarning,
  RibbonOption,
  WrappingOption,
} from '../types/bouquet';
import { formatINR } from '../utils/bouquetLogic';
import { BouquetCanvas } from './BouquetCanvas';

interface BouquetSummaryProps {
  stems: PlacedStem[];
  wrapping: WrappingOption;
  ribbon: RibbonOption | null;
  note: BouquetNote;
  receipt: BouquetReceiptData;
  isAdding: boolean;
  addedEntry: CartBouquetEntry | null;
  priceMismatches: PriceMismatchWarning[];
  errorMessage: string | null;
  onAddToCart: () => void;
  onEditBouquet: () => void;
  onStartAgain: () => void;
  onOpenCart: () => void;
  onContinueShopping: () => void;
}

export const BouquetSummary: React.FC<BouquetSummaryProps> = ({
  stems,
  wrapping,
  ribbon,
  note,
  receipt,
  isAdding,
  addedEntry,
  priceMismatches,
  errorMessage,
  onAddToCart,
  onEditBouquet,
  onStartAgain,
  onOpenCart,
  onContinueShopping,
}) => {
  // Always present the finished bouquet beautifully wrapped & tied on the checkout stage
  const displayRibbon = ribbon ?? RIBBON_MAP['ribbon-soft-pink'];
  const hasWrittenNote = Boolean(
    note.hasContent && (note.typedMessage.trim().length > 0 || note.handwritingDataUrl)
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="bouquet-summary-heading"
      className="fixed inset-0 z-[100] overflow-y-auto bg-[#F6EFE6] text-[#3B1820]"
    >
      {/* Soft Sunlit Atelier Linen Backdrop */}
      <div
        aria-hidden="true"
        className="fixed inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse 80% 65% at 28% 22%, rgba(255, 253, 248, 0.96) 0%, rgba(246, 238, 228, 0.94) 55%, rgba(235, 221, 206, 0.98) 100%)',
        }}
      />

      {/* Main Editorial Checkout Stage */}
      <div className="relative z-10 min-h-full max-w-[1140px] mx-auto px-4 sm:px-8 py-5 sm:py-8 flex flex-col justify-center">
        {/* Clean 3-Zone Atelier Top Strip */}
        <div className="flex items-center justify-between gap-4 mb-5 sm:mb-6">
          <button
            type="button"
            onClick={onEditBouquet}
            className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-[#5E2A36] hover:text-[#7D1429] transition-colors cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to The Bouquet Bar</span>
          </button>

          <span
            className="hidden sm:inline-block text-lg font-semibold tracking-tight text-[#7D1429] select-none"
            style={{ fontFamily: 'var(--font-editorial)' }}
          >
            knotsnco.
          </span>

          <button
            type="button"
            onClick={onEditBouquet}
            aria-label="Close bouquet preview"
            className="w-9 h-9 rounded-full bg-[#FFFEFB] hover:bg-[#FAF1E6] border border-[#7D1429]/14 text-[#5E2A36] hover:text-[#7D1429] flex items-center justify-center transition-colors cursor-pointer shadow-xs"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Unified Single-Elevation Two-Column Atelier Sheet (No Nested Card Boxes) */}
        <div className="grid lg:grid-cols-12 items-stretch rounded-[28px] overflow-hidden bg-[#FFFEFB] border border-[#7D1429]/10 shadow-[0_28px_72px_rgba(74,14,27,0.11)]">
          {/* LEFT 6 COLUMNS: Sunlit Gallery Portrait Alcove */}
          <div className="lg:col-span-6 relative flex flex-col justify-between overflow-hidden min-h-[450px] sm:min-h-[560px] bg-gradient-to-b from-[#FBF7F0] via-[#F7F0E5] to-[#F1E6D8] px-6 sm:px-8 py-7 sm:py-9">
            {/* Whisper-Soft Architectural Arched Studio Spotlight */}
            <div
              aria-hidden="true"
              className="absolute left-1/2 top-8 -translate-x-1/2 w-[82%] h-[82%] rounded-t-full pointer-events-none"
              style={{
                background:
                  'radial-gradient(ellipse 68% 64% at 50% 44%, rgba(255, 254, 250, 0.94) 0%, rgba(255, 252, 245, 0.52) 58%, rgba(244, 232, 218, 0) 100%)',
                borderTop: '1px solid rgba(125, 20, 41, 0.06)',
              }}
            />

            {/* Subtle Top Left Editorial Edition Mark */}
            <div className="relative z-10 flex items-center justify-between text-[11px] font-medium text-[#7B525C]">
              <span>Hand-tied to order</span>
              <span className="font-mono tabular-nums">
                {receipt.totalStemCount}{' '}
                {receipt.totalStemCount === 1 ? 'stem' : 'stems'}
              </span>
            </div>

            {/* Hero Finished Wrapped Bouquet */}
            <div className="relative z-10 flex-1 flex flex-col items-center justify-center py-3 sm:py-5">
              <div className="transition-transform duration-300">
                <BouquetCanvas
                  stems={stems}
                  selectedStemId={null}
                  wrapping={wrapping}
                  ribbon={displayRibbon}
                  note={note}
                  encouragement=""
                  canUndo={false}
                  sparkleTick={0}
                  interactive={false}
                  forceWrapped
                  showcase
                />
              </div>
            </div>

            {/* Unboxed Florist Spec Strip & Keepsake Craft Line */}
            <div className="relative z-10 pt-3 border-t border-[#7D1429]/10 text-center space-y-1">
              <div className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-xs font-semibold text-[#4E1624]">
                <span className="whitespace-nowrap">{wrapping.name}</span>
                <span aria-hidden="true" className="text-[#7D1429]/35">
                  ·
                </span>
                <span className="whitespace-nowrap">
                  {ribbon ? ribbon.name : `${displayRibbon.name} (Complimentary)`}
                </span>
                {hasWrittenNote && (
                  <>
                    <span aria-hidden="true" className="text-[#7D1429]/35">
                      ·
                    </span>
                    <span className="whitespace-nowrap">Personal Note Tucked</span>
                  </>
                )}
              </div>
              <p className="text-[11px] text-[#7D5760]">
                Wrapped in silk-matte florist paper · Arrives in a keepsake gift box
              </p>
            </div>
          </div>

          {/* RIGHT 6 COLUMNS: Seamless Bespoke Floral Order Ledger */}
          <div
            data-testid="bouquet-receipt"
            className="lg:col-span-6 p-6 sm:p-8 flex flex-col justify-between gap-4 bg-[#FFFEFB] lg:border-l border-[#7D1429]/10"
          >
            <div className="space-y-4">
              {/* Editorial Display Header */}
              <div>
                <p className="text-xs font-medium text-[#8C4F5C] tracking-wide">
                  The Bouquet Bar · Custom Arrangement
                </p>
                <h2
                  id="bouquet-summary-heading"
                  className="text-2xl sm:text-[32px] font-semibold leading-[1.15] tracking-tight text-[#4A0E1B] mt-1 text-balance"
                  style={{ fontFamily: 'var(--font-editorial)' }}
                >
                  {addedEntry
                    ? 'Saved to Your Bag'
                    : 'Look What You Created'}
                </h2>
                <p className="text-sm text-[#6E4952] mt-1 leading-relaxed">
                  Every bloom is handcrafted to last and arranged exactly as you styled it.
                </p>
              </div>

              {/* Clean Itemized Stem Ledger (Whitespace & Hairline Dividers Only) */}
              <div className="border-t border-[#7D1429]/10 pt-4">
                <div className="flex items-baseline justify-between mb-3">
                  <h3 className="text-xs font-bold tracking-wide text-[#4A0E1B]">
                    Order Summary
                  </h3>
                  <span className="text-xs font-mono tabular-nums text-[#7A545E]">
                    {receipt.totalStemCount}{' '}
                    {receipt.totalStemCount === 1 ? 'stem' : 'stems'} ·{' '}
                    {receipt.flowerCount}{' '}
                    {receipt.flowerCount === 1 ? 'flower' : 'flowers'}
                  </span>
                </div>

                <div className="space-y-4 max-h-[210px] overflow-y-auto pr-1">
                  {receipt.flowerLines.length > 0 && (
                    <div>
                      <p className="text-[11px] font-semibold text-[#8A4E5B] mb-2">
                        Selected Blooms
                      </p>
                      <ul className="space-y-2">
                        {receipt.flowerLines.map((line) => (
                          <li
                            key={line.item.id}
                            className="flex items-baseline justify-between gap-3 text-[13px] text-[#3B1820]"
                          >
                            <div className="min-w-0 flex items-baseline gap-1.5">
                              <span className="font-semibold truncate">
                                {line.item.name}
                              </span>
                              <span className="text-xs font-mono tabular-nums text-[#845E67] shrink-0">
                                × {line.quantity}
                              </span>
                            </div>
                            <span className="font-mono tabular-nums font-semibold text-[#6F1326] shrink-0">
                              {formatINR(line.lineTotal)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {receipt.fillerLines.length > 0 && (
                    <div className="pt-3 border-t border-[#7D1429]/8">
                      <p className="text-[11px] font-semibold text-[#8A4E5B] mb-2">
                        Botanical Fillers
                      </p>
                      <ul className="space-y-2">
                        {receipt.fillerLines.map((line) => (
                          <li
                            key={line.item.id}
                            className="flex items-baseline justify-between gap-3 text-[13px] text-[#3B1820]"
                          >
                            <div className="min-w-0 flex items-baseline gap-1.5">
                              <span className="font-semibold truncate">
                                {line.item.name}
                              </span>
                              <span className="text-xs font-mono tabular-nums text-[#845E67] shrink-0">
                                × {line.quantity}
                              </span>
                            </div>
                            <span className="font-mono tabular-nums font-semibold text-[#6F1326] shrink-0">
                              {formatINR(line.lineTotal)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {receipt.characterLines.length > 0 && (
                    <div className="pt-3 border-t border-[#7D1429]/8">
                      <p className="text-[11px] font-semibold text-[#8A4E5B] mb-2">
                        Cute Companions
                      </p>
                      <ul className="space-y-2">
                        {receipt.characterLines.map((line) => (
                          <li
                            key={line.item.id}
                            className="flex items-baseline justify-between gap-3 text-[13px] text-[#3B1820]"
                          >
                            <div className="min-w-0 flex items-baseline gap-1.5">
                              <span className="font-semibold truncate">
                                {line.item.name}
                              </span>
                              <span className="text-xs font-mono tabular-nums text-[#845E67] shrink-0">
                                × {line.quantity}
                              </span>
                            </div>
                            <span className="font-mono tabular-nums font-semibold text-[#6F1326] shrink-0">
                              {formatINR(line.lineTotal)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>

                {/* Finishing Touches Summary */}
                <div className="mt-4 pt-3.5 border-t border-[#7D1429]/10 space-y-1.5 text-xs">
                  <div className="flex justify-between text-[#5E3841]">
                    <span>Wrapping · {wrapping.name}</span>
                    <span className="font-mono tabular-nums font-semibold text-[#236544]">
                      {wrapping.price > 0 ? formatINR(wrapping.price) : 'Complimentary'}
                    </span>
                  </div>
                  <div className="flex justify-between text-[#5E3841]">
                    <span>
                      Ribbon · {ribbon ? ribbon.name : displayRibbon.name}
                    </span>
                    <span className="font-mono tabular-nums font-semibold text-[#236544]">
                      {ribbon && ribbon.price > 0 ? formatINR(ribbon.price) : 'Complimentary'}
                    </span>
                  </div>
                  {hasWrittenNote && (
                    <div className="flex justify-between text-[#5E3841]">
                      <span>Personal Note Card</span>
                      <span className="font-mono font-semibold text-[#236544]">
                        Personalised · Free
                      </span>
                    </div>
                  )}
                </div>

                {/* Subtle Personal Note Excerpt If Provided */}
                {hasWrittenNote && (
                  <div className="mt-3.5 pt-3 border-t border-[#7D1429]/10 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold text-[#8A4E5B]">
                        Your Tucked Note
                      </p>
                      {note.typedMessage.trim() && (
                        <p
                          className="text-lg leading-snug text-[#4A0E1B] truncate mt-0.5"
                          style={{ fontFamily: 'var(--font-hand)' }}
                        >
                          &ldquo;{note.typedMessage.trim()}&rdquo;
                        </p>
                      )}
                    </div>
                    {note.handwritingDataUrl && (
                      <img
                        src={note.handwritingDataUrl}
                        alt="Your handwritten bouquet card"
                        className="h-9 max-w-[110px] object-contain shrink-0"
                      />
                    )}
                  </div>
                )}

                {/* Sculpted Grand Total Lockup */}
                <div className="mt-4 pt-3.5 border-t border-[#7D1429]/16 flex items-baseline justify-between">
                  <div>
                    <span
                      className="text-lg font-semibold text-[#4A0E1B]"
                      style={{ fontFamily: 'var(--font-editorial)' }}
                    >
                      Grand Total
                    </span>
                    <p className="text-[11px] text-[#845E67]">
                      Inclusive of handmade wrapping & ribbon
                    </p>
                  </div>
                  <span
                    data-testid="receipt-grand-total"
                    className="font-mono tabular-nums text-[28px] font-bold text-[#7D1429] tracking-tight"
                  >
                    {formatINR(receipt.grandTotal)}
                  </span>
                </div>
              </div>

              {/* Merchant Review Warning if Live Shopify Price Differs */}
              {priceMismatches.length > 0 && (
                <div
                  role="alert"
                  className="rounded-xl bg-[#FDF6E2] border border-[#C69320]/30 p-3.5 text-xs text-[#3B1820]"
                >
                  <div className="flex items-center gap-2 font-semibold text-[#7D1429] mb-1">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>Shopify Price Verification Notice</span>
                  </div>
                  <p className="text-[#5E3841] mb-1.5">
                    The following items differ between the Knotsnco catalogue and live
                    Shopify variant pricing and have been flagged for merchant review:
                  </p>
                  <ul className="space-y-0.5 font-mono tabular-nums">
                    {priceMismatches.map((m) => (
                      <li key={m.itemId}>
                        {m.itemName}: Catalogue {formatINR(m.cataloguePrice)} vs
                        Shopify {formatINR(m.shopifyPrice)}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {errorMessage && (
                <div
                  role="alert"
                  className="rounded-xl bg-[#7D1429] text-[#FFFEF8] px-4 py-3 text-xs font-semibold"
                >
                  {errorMessage}
                </div>
              )}
            </div>

            {/* Confirmation Banner or Single-Focus Atelier Actions */}
            {addedEntry ? (
              <div className="rounded-2xl bg-[#183E2C] text-[#FFFEF8] p-5 space-y-4">
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="w-5 h-5 text-[#F4D36A] shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-sm text-[#FFFEF8]">
                      Custom Bouquet Added · {addedEntry.bouquetId}
                    </p>
                    <p className="text-xs text-[#D6EBDF] mt-1 leading-relaxed">
                      All {addedEntry.totalStems} individual stems plus your wrapping,
                      ribbon, and note have been saved to your shopping bag.
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={onOpenCart}
                    className="flex-1 min-w-[180px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#F5D461] hover:bg-[#F9DE7B] text-[#3B1820] font-semibold text-sm transition-all cursor-pointer whitespace-nowrap"
                  >
                    <ShoppingBag className="w-4 h-4" />
                    <span>Proceed to Checkout</span>
                  </button>
                  <button
                    type="button"
                    onClick={onContinueShopping}
                    className="px-5 py-3 rounded-xl border border-[#FFFEF8]/28 text-[#FFFEF8] font-semibold text-sm hover:bg-[#FFFEF8]/10 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Continue Shopping
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-3 pt-1">
                <button
                  type="button"
                  disabled={isAdding}
                  onClick={onAddToCart}
                  className="w-full inline-flex items-center justify-center gap-2.5 px-6 py-4 rounded-xl bg-[#7D1429] hover:bg-[#610D1F] text-[#FFFEF8] font-semibold text-[15px] tracking-wide shadow-[0_12px_24px_rgba(125,20,41,0.24)] hover:shadow-[0_16px_28px_rgba(125,20,41,0.30)] active:translate-y-[1px] disabled:opacity-60 transition-all duration-150 cursor-pointer whitespace-nowrap"
                >
                  <ShoppingBag className="w-4 h-4" />
                  <span>
                    {isAdding
                      ? 'Adding Your Bouquet...'
                      : `Add to Cart · ${formatINR(receipt.grandTotal)}`}
                  </span>
                </button>

                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={onEditBouquet}
                    className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[#FAF4EB] hover:bg-[#F3E9DB] text-[#4A0E1B] border border-[#7D1429]/16 font-semibold text-xs sm:text-sm transition-colors duration-150 cursor-pointer whitespace-nowrap"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Edit My Bouquet</span>
                  </button>
                  <button
                    type="button"
                    onClick={onStartAgain}
                    className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-transparent hover:bg-[#FDF2F4] text-[#6E4952] hover:text-[#7D1429] border border-[#7D1429]/14 font-semibold text-xs sm:text-sm transition-colors duration-150 cursor-pointer whitespace-nowrap"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Start Again</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
