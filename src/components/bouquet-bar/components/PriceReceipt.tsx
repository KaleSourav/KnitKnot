import React from 'react';
import { Minus, Plus, RotateCcw } from 'lucide-react';
import type {
  BouquetReceiptData,
  CatalogItem,
  RibbonOption,
  WrappingOption,
} from '../types/bouquet';
import { formatINR } from '../utils/bouquetLogic';

interface PriceReceiptProps {
  receipt: BouquetReceiptData;
  wrapping: WrappingOption;
  ribbon: RibbonOption | null;
  hasNote: boolean;
  onAdd?: (item: CatalogItem) => void;
  onDecrement?: (itemId: string) => void;
  onReset?: () => void;
  readOnly?: boolean;
}

export const PriceReceipt: React.FC<PriceReceiptProps> = ({
  receipt,
  wrapping,
  ribbon,
  hasNote,
  onAdd,
  onDecrement,
  onReset,
  readOnly = false,
}) => {
  const isEmpty = receipt.totalStemCount === 0;

  return (
    <div
      data-testid="bouquet-receipt"
      className="relative bg-[#FFFEF9] border-2 border-[#8B0822]/22 rounded-2xl shadow-[0_14px_30px_rgba(62,10,24,0.16)] overflow-hidden"
    >
      {/* Artisan Florist Receipt Header */}
      <div className="px-5 py-3.5 bg-gradient-to-r from-[#8B0822] via-[#A6102E] to-[#8B0822] border-b-2 border-[#FFE042]/70 flex items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-base font-bold text-[#FFE24A] tracking-tight leading-tight">
            Your Bouquet Receipt
          </h3>
          <p className="text-[11px] font-mono text-[#FFEDE8]/90 mt-0.5">
            {receipt.totalStemCount}{' '}
            {receipt.totalStemCount === 1 ? 'stem' : 'stems'} ·{' '}
            {receipt.flowerCount}{' '}
            {receipt.flowerCount === 1 ? 'flower' : 'flowers'}
          </p>
        </div>
        {!readOnly && !isEmpty && onReset && (
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#FFE24A] hover:underline cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Reset</span>
          </button>
        )}
      </div>

      {/* Line Items */}
      <div className="px-5 py-4 space-y-3.5 max-h-[250px] overflow-y-auto text-xs bg-[#FFFEF9]">
        {isEmpty ? (
          <p className="py-4 text-center text-[#704952]">
            No crochet blooms added yet. Pick flowers from the shelf to calculate
            your live bouquet price.
          </p>
        ) : (
          <>
            {receipt.flowerLines.length > 0 && (
              <div>
                <p className="font-display font-bold text-[11.5px] text-[#8B0822] mb-2">
                  Crochet Flowers ({formatINR(receipt.flowerSubtotal)})
                </p>
                <ul className="space-y-2">
                  {receipt.flowerLines.map((line) => (
                    <ReceiptRow
                      key={line.item.id}
                      item={line.item}
                      quantity={line.quantity}
                      lineTotal={line.lineTotal}
                      readOnly={readOnly}
                      onAdd={onAdd}
                      onDecrement={onDecrement}
                    />
                  ))}
                </ul>
              </div>
            )}

            {receipt.fillerLines.length > 0 && (
              <div className="pt-2.5 border-t border-dashed border-[#8B0822]/22">
                <p className="font-display font-bold text-[11.5px] text-[#8B0822] mb-2">
                  Optional Fillers ({formatINR(receipt.fillerSubtotal)})
                </p>
                <ul className="space-y-2">
                  {receipt.fillerLines.map((line) => (
                    <ReceiptRow
                      key={line.item.id}
                      item={line.item}
                      quantity={line.quantity}
                      lineTotal={line.lineTotal}
                      readOnly={readOnly}
                      onAdd={onAdd}
                      onDecrement={onDecrement}
                    />
                  ))}
                </ul>
              </div>
            )}

            {receipt.characterLines.length > 0 && (
              <div className="pt-2.5 border-t border-dashed border-[#8B0822]/22">
                <p className="font-display font-bold text-[11.5px] text-[#8B0822] mb-2">
                  Cute Companions ({formatINR(receipt.characterSubtotal)})
                </p>
                <ul className="space-y-2">
                  {receipt.characterLines.map((line) => (
                    <ReceiptRow
                      key={line.item.id}
                      item={line.item}
                      quantity={line.quantity}
                      lineTotal={line.lineTotal}
                      readOnly={readOnly}
                      onAdd={onAdd}
                      onDecrement={onDecrement}
                    />
                  ))}
                </ul>
              </div>
            )}
          </>
        )}
      </div>

      {/* Customisation Summary & Radiant Butter-Gold Grand Total */}
      <div className="px-5 py-3.5 bg-gradient-to-b from-[#FFF7DF] to-[#FFEBA8] border-t-2 border-dashed border-[#8B0822]/28 space-y-1.5 text-xs">
        <div className="flex justify-between text-[#4A1C27] font-medium">
          <span>Wrapping: {wrapping.name}</span>
          <span className="font-mono font-bold text-[#1D6B44]">
            {wrapping.price > 0 ? formatINR(wrapping.price) : 'Free'}
          </span>
        </div>
        <div className="flex justify-between text-[#4A1C27] font-medium">
          <span>Ribbon: {ribbon ? ribbon.name : 'Not tied yet'}</span>
          <span className="font-mono font-bold text-[#1D6B44]">
            {ribbon && ribbon.price > 0 ? formatINR(ribbon.price) : 'Free'}
          </span>
        </div>
        <div className="flex justify-between text-[#4A1C27] font-medium">
          <span>Personal Note Card</span>
          <span
            className={`font-mono font-semibold ${
              hasNote ? 'text-[#1D6B44]' : 'text-[#704952]'
            }`}
          >
            {hasNote ? 'Added · Free' : 'Optional'}
          </span>
        </div>

        <div className="pt-2.5 mt-2 border-t-2 border-dashed border-[#8B0822]/32 flex items-baseline justify-between">
          <span className="font-display text-base font-bold text-[#4A0916]">
            Grand Total
          </span>
          <span
            data-testid="receipt-grand-total"
            className="font-mono tabular-nums text-2xl font-extrabold text-[#8B0822] tracking-tight"
          >
            {formatINR(receipt.grandTotal)}
          </span>
        </div>
      </div>
    </div>
  );
};

interface ReceiptRowProps {
  item: CatalogItem;
  quantity: number;
  lineTotal: number;
  readOnly: boolean;
  onAdd?: (item: CatalogItem) => void;
  onDecrement?: (itemId: string) => void;
}

const ReceiptRow: React.FC<ReceiptRowProps> = ({
  item,
  quantity,
  lineTotal,
  readOnly,
  onAdd,
  onDecrement,
}) => (
  <li className="flex items-center justify-between gap-2 text-[#3B1820]">
    <div className="min-w-0 flex-1">
      <span className="font-semibold">{item.name}</span>
      <span className="text-[#704952] font-mono ml-1">× {quantity}</span>
    </div>

    <div className="flex items-center gap-1.5 shrink-0">
      {!readOnly && onDecrement && onAdd && (
        <div className="inline-flex items-center gap-0.5 mr-1">
          <button
            type="button"
            onClick={() => onDecrement(item.id)}
            aria-label={`Decrease quantity of ${item.name}`}
            className="w-5 h-5 rounded bg-[#F8D9D8] text-[#811B2B] flex items-center justify-center hover:bg-[#ebb5b4] cursor-pointer"
          >
            <Minus className="w-2.5 h-2.5" />
          </button>
          <button
            type="button"
            onClick={() => onAdd(item)}
            aria-label={`Increase quantity of ${item.name}`}
            className="w-5 h-5 rounded bg-[#FFF5CC] text-[#811B2B] flex items-center justify-center hover:bg-[#F5D76E] cursor-pointer"
          >
            <Plus className="w-2.5 h-2.5" />
          </button>
        </div>
      )}
      <span className="font-mono tabular-nums font-semibold text-[#811B2B]">
        {formatINR(lineTotal)}
      </span>
    </div>
  </li>
);
