import React, { useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  RotateCcw,
  RotateCw,
  Trash2,
  Undo2,
  ZoomIn,
  ZoomOut,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import { CATALOG_MAP } from '../data/catalog';
import type {
  BouquetNote,
  PlacedStem,
  RibbonOption,
  WrappingOption,
} from '../types/bouquet';
import {
  BouquetWrapperBack,
  BouquetWrapperFront,
  RibbonBowArt,
  TuckedNoteCard,
} from './BouquetWrapperArt';
import { BouquetFlower } from './BouquetFlower';

interface BouquetCanvasProps {
  stems: PlacedStem[];
  selectedStemId: string | null;
  wrapping: WrappingOption;
  ribbon: RibbonOption | null;
  note: BouquetNote;
  encouragement: string;
  canUndo: boolean;
  sparkleTick: number;
  interactive?: boolean;
  compact?: boolean;
  studioCounter?: boolean;
  forceWrapped?: boolean;
  showcase?: boolean;
  externalDragOver?: boolean;
  onSelectStem?: (instanceId: string | null) => void;
  onMoveStem?: (instanceId: string, x: number, y: number, recordHistory: boolean) => void;
  onRotateStem?: (instanceId: string, delta: number) => void;
  onScaleStem?: (instanceId: string, delta: number) => void;
  onBringForward?: (instanceId: string) => void;
  onSendBackward?: (instanceId: string) => void;
  onRemoveStem?: (instanceId: string) => void;
  onDropCatalogItem?: (itemId: string, dropCoords: { x: number; y: number }) => void;
  onDropRibbon?: (ribbonId: string) => void;
  onUndo?: () => void;
  onReset?: () => void;
  onEditNote?: () => void;
}

export const BouquetCanvas: React.FC<BouquetCanvasProps> = ({
  stems,
  selectedStemId,
  wrapping,
  ribbon,
  note,
  encouragement,
  canUndo,
  sparkleTick,
  interactive = true,
  compact = false,
  studioCounter = false,
  forceWrapped = false,
  showcase = false,
  externalDragOver = false,
  onSelectStem,
  onMoveStem,
  onRotateStem,
  onScaleStem,
  onBringForward,
  onSendBackward,
  onRemoveStem,
  onDropCatalogItem,
  onDropRibbon,
  onUndo,
  onReset,
  onEditNote,
}) => {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);

  const selectedStem = selectedStemId
    ? stems.find((s) => s.instanceId === selectedStemId) ?? null
    : null;
  const selectedItem = selectedStem ? CATALOG_MAP[selectedStem.itemId] : null;

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    if (!interactive) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
    if (!isDragOver) setIsDragOver(true);
  };

  const handleDragLeave = () => {
    setIsDragOver(false);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    if (!interactive) return;
    e.preventDefault();
    setIsDragOver(false);

    const ribbonId = e.dataTransfer.getData('application/knotsnco-ribbon-id');
    if (ribbonId && onDropRibbon) {
      onDropRibbon(ribbonId);
      return;
    }

    const itemId =
      e.dataTransfer.getData('application/knotsnco-item-id') ||
      e.dataTransfer.getData('text/plain');
    if (!itemId || !onDropCatalogItem || !stageRef.current) return;

    const rect = stageRef.current.getBoundingClientRect();
    const xPct = ((e.clientX - rect.left) / rect.width) * 100 - 50;
    const yPct = ((e.clientY - rect.top) / rect.height) * 100 - 40;
    onDropCatalogItem(itemId, { x: xPct, y: yPct });
  };

  const isWrapped = Boolean(ribbon) || forceWrapped;
  const showDragOver = isDragOver || externalDragOver;

  return (
    <div className="flex flex-col items-center w-full">
      {/* Crisp Rounded Cream Florist Instruction Slip (compact mobile view only; studio counter renders it cleanly inside the open wrapper below the shelf) */}
      {interactive && stems.length === 0 && !studioCounter && (
        <div className="mb-2 max-w-md px-4 py-1.5 rounded-full bg-[#FFFEF8]/96 border border-[#811B2B]/18 shadow-sm text-center">
          <p className="text-[11px] sm:text-[11.5px] font-bold text-[#220B12] leading-tight">
            {encouragement}
          </p>
        </div>
      )}

      {/* Central Photorealistic Bouquet Stage */}
      <div
        ref={stageRef}
        data-testid="bouquet-canvas"
        data-stem-count={stems.length}
        data-wrapped={isWrapped ? 'true' : 'false'}
        onClick={() => interactive && onSelectStem?.(null)}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`relative isolate select-none transition-all duration-200 ${
          compact
            ? 'w-[272px] h-[278px]'
            : studioCounter
            ? 'w-[216px] h-[164px] sm:w-[258px] sm:h-[200px] lg:w-[276px] lg:h-[214px] xl:w-[300px] xl:h-[234px]'
            : showcase
            ? 'w-[336px] h-[356px] sm:w-[404px] sm:h-[424px]'
            : 'w-[314px] h-[318px] sm:w-[368px] sm:h-[364px]'
        } ${
          showDragOver
            ? 'scale-[1.05] drop-shadow-[0_0_26px_rgba(255,226,59,0.92)]'
            : ''
        } ${sparkleTick > 0 ? 'animate-bouquet-bounce' : ''}`}
      >
        {/* Sculpted Studio Contact Shadow */}
        <div
          aria-hidden="true"
          className={`absolute left-1/2 -translate-x-1/2 rounded-full blur-md pointer-events-none ${
            showcase
              ? 'bottom-[1.5%] w-[46%] h-[22px] bg-[#4A1C26]/18'
              : 'bottom-[2.5%] w-[62%] h-[24px] bg-[#440919]/34'
          }`}
        />

        {/* Drag-Over Glowing Drop Cue */}
        {showDragOver && (
          <div
            aria-hidden="true"
            className="absolute inset-x-4 top-1 z-70 flex justify-center pointer-events-none"
          >
            <span className="px-3 py-1 rounded-full bg-[#FFE23B] text-[#4C101C] text-[11px] font-display font-bold shadow-[0_6px_14px_rgba(45,14,22,0.28)] border border-[#FFFEF8] whitespace-nowrap">
              Drop into your bouquet
            </span>
          </div>
        )}

        {/* Back Photorealistic Crinkled Paper Layer (OPEN diamond sheet before ribbon -> WIDE FLARED wrapped cone after ribbon) */}
        <div className="absolute inset-0 z-0 transition-all duration-300">
          <BouquetWrapperBack wrapping={wrapping} isWrapped={isWrapped} />
        </div>

        {/* Empty State Prompt Inside Open Sunlit Wrapper (disappears as soon as the first flower is added) */}
        {stems.length === 0 && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center px-3 sm:px-6 text-center pointer-events-none">
            <div className="bg-[#FFFEF8]/96 border border-[#811B2B]/25 rounded-xl px-3 sm:px-4 py-2 sm:py-2.5 shadow-[0_8px_18px_rgba(48,10,20,0.22)] mt-1 sm:mt-2 max-w-[214px] sm:max-w-[238px]">
              <p className="font-display font-bold text-[10.5px] sm:text-xs text-[#6B0D22] leading-snug">
                {studioCounter && encouragement
                  ? encouragement
                  : 'Your bouquet is waiting for its first bloom.'}
              </p>
              <p className="text-[9.5px] sm:text-[10px] font-medium text-[#704952] mt-0.5 sm:mt-1">
                Tap or drag any flower from the shelf above
              </p>
            </div>
          </div>
        )}

        {/* Placed Photorealistic Crochet Stems Layer (z-10 to z-40) */}
        <div
          className="absolute inset-0"
          style={
            isWrapped
              ? {
                  // Gently trim any stray outer stem tips below the narrow wrapped paper cone
                  clipPath: 'polygon(-25% -40%, 125% -40%, 125% 66%, 68% 96%, 32% 96%, -25% 66%)',
                }
              : undefined
          }
        >
          {stems.map((stem) => {
            const item = CATALOG_MAP[stem.itemId];
            if (!item) return null;
            return (
              <BouquetFlower
                key={stem.instanceId}
                stem={stem}
                item={item}
                isSelected={stem.instanceId === selectedStemId}
                interactive={interactive}
                isWrapped={isWrapped}
                studioCounter={studioCounter}
                showcase={showcase}
                containerRef={stageRef}
                onSelect={(id) => onSelectStem?.(id)}
                onMove={(id, x, y, rec) => onMoveStem?.(id, x, y, rec)}
              />
            );
          })}
        </div>

        {/* Tucked-In Embossed Scalloped Florist Note Card (shown strictly if the customer wrote or drew a note) */}
        {note.hasContent && (note.typedMessage.trim().length > 0 || Boolean(note.handwritingDataUrl)) && (
          <div
            className={`absolute z-45 ${
              showcase
                ? 'right-[2%] sm:right-[3%] top-[8%] rotate-[2deg]'
                : 'right-0 sm:right-1 top-[9%] rotate-6'
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            <TuckedNoteCard
              note={note}
              compact={compact}
              showcase={showcase}
              onClick={interactive ? onEditNote : undefined}
            />
          </div>
        )}

        {/* Front Folded Photorealistic Paper Collar Overlapping Lower Stems (z-50) */}
        <div className="absolute inset-0 z-50 pointer-events-none">
          <BouquetWrapperFront wrapping={wrapping} isWrapped={isWrapped} />
        </div>

        {/* Tied Ultra-Glossy Liquid-Silk Satin Ribbon Bow Cinched Around Cone Waist (z-60) */}
        {ribbon && (
          <div
            className={`absolute left-1/2 -translate-x-1/2 z-60 pointer-events-none ${
              showcase
                ? 'bottom-[-3%]'
                : studioCounter
                ? 'bottom-[-4%]'
                : 'bottom-[-2%]'
            }`}
          >
            <RibbonBowArt
              ribbon={ribbon}
              animateKey={interactive ? ribbon.id : undefined}
              className={
                compact
                  ? 'w-32 h-28'
                  : showcase
                  ? 'w-44 h-40 sm:w-52 sm:h-46'
                  : studioCounter
                  ? 'w-34 h-30'
                  : 'w-42 h-36'
              }
            />
          </div>
        )}

        {/* Subtle Sparkle Feedback Micro-Burst on Stem Addition */}
        {sparkleTick > 0 && (
          <div
            key={sparkleTick}
            aria-hidden="true"
            className="absolute left-1/2 top-[16%] -translate-x-1/2 z-70 pointer-events-none animate-sparkle-pop text-[#FFE23B]"
          >
            <Sparkles className="w-7 h-7 fill-[#FFE23B] text-[#811B2B]" />
          </div>
        )}
      </div>

      {/* Minimal Undo & Reset Pills + Optional Selected Stem Toolbar Beneath Bouquet Tip */}
      {interactive && (
        <div className="-mt-1 relative z-30 flex flex-col items-center gap-1">
          {selectedStem && selectedItem ? (
            <div
              role="toolbar"
              aria-label={`Arrange ${selectedItem.name}`}
              className="flex items-center justify-center gap-0.5 bg-[#FFFEF8]/96 border border-[#811B2B]/22 rounded-full px-2.5 py-0.5 shadow-[0_6px_14px_rgba(45,18,24,0.2)] max-w-[330px] overflow-x-auto no-scrollbar"
            >
              <span className="text-[10.5px] font-display font-semibold text-[#811B2B] px-1 max-w-[96px] truncate shrink-0">
                {selectedItem.name}
              </span>
              <button
                type="button"
                onClick={() => onRotateStem?.(selectedStem.instanceId, -10)}
                aria-label="Rotate left"
                title="Rotate left"
                className="p-1 rounded-full hover:bg-[#FFF5CC] text-[#3B1820] cursor-pointer shrink-0"
              >
                <RotateCcw className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => onRotateStem?.(selectedStem.instanceId, 10)}
                aria-label="Rotate right"
                title="Rotate right"
                className="p-1 rounded-full hover:bg-[#FFF5CC] text-[#3B1820] cursor-pointer shrink-0"
              >
                <RotateCw className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => onScaleStem?.(selectedStem.instanceId, -0.1)}
                aria-label="Decrease flower size"
                title="Smaller"
                className="p-1 rounded-full hover:bg-[#FFF5CC] text-[#3B1820] cursor-pointer shrink-0"
              >
                <ZoomOut className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => onScaleStem?.(selectedStem.instanceId, 0.1)}
                aria-label="Increase flower size"
                title="Larger"
                className="p-1 rounded-full hover:bg-[#FFF5CC] text-[#3B1820] cursor-pointer shrink-0"
              >
                <ZoomIn className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => onBringForward?.(selectedStem.instanceId)}
                aria-label="Bring stem forward"
                title="Bring forward"
                className="p-1 rounded-full hover:bg-[#FFF5CC] text-[#3B1820] cursor-pointer shrink-0"
              >
                <ArrowUp className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => onSendBackward?.(selectedStem.instanceId)}
                aria-label="Send stem backward"
                title="Send backward"
                className="p-1 rounded-full hover:bg-[#FFF5CC] text-[#3B1820] cursor-pointer shrink-0"
              >
                <ArrowDown className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => onRemoveStem?.(selectedStem.instanceId)}
                aria-label={`Remove ${selectedItem.name}`}
                title="Remove stem"
                className="p-1 rounded-full hover:bg-[#F8D9D8] text-[#811B2B] cursor-pointer shrink-0"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={!canUndo}
                onClick={onUndo}
                className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#FFFEF8]/95 border border-[#811B2B]/15 text-[11px] font-semibold text-[#5E3841] shadow-sm hover:bg-[#FFF5CC] hover:text-[#811B2B] disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                <Undo2 className="w-3 h-3" />
                <span>Undo</span>
              </button>

              {stems.length > 0 && (
                <button
                  type="button"
                  onClick={onReset}
                  className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#FFFEF8]/95 border border-[#811B2B]/15 text-[11px] font-semibold text-[#5E3841] shadow-sm hover:bg-[#F8D9D8] hover:text-[#811B2B] transition-colors cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>Reset</span>
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
