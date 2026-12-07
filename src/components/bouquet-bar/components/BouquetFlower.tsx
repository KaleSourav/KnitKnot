import React, { useRef } from 'react';
import type { CatalogItem, PlacedStem } from '../types/bouquet';
import { CrochetStemArt } from './CrochetStemArt';

interface BouquetFlowerProps {
  stem: PlacedStem;
  item: CatalogItem;
  isSelected: boolean;
  interactive: boolean;
  isWrapped?: boolean;
  studioCounter?: boolean;
  showcase?: boolean;
  containerRef: React.RefObject<HTMLDivElement | null>;
  onSelect: (instanceId: string) => void;
  onMove: (instanceId: string, x: number, y: number, recordHistory: boolean) => void;
}

export const BouquetFlower: React.FC<BouquetFlowerProps> = ({
  stem,
  item,
  isSelected,
  interactive,
  isWrapped = false,
  studioCounter = false,
  showcase = false,
  containerRef,
  onSelect,
  onMove,
}) => {
  const [isDragging, setIsDragging] = React.useState(false);
  const dragOrigin = useRef<{
    pointerId: number;
    startClientX: number;
    startClientY: number;
    startX: number;
    startY: number;
    moved: boolean;
  } | null>(null);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!interactive) return;
    e.stopPropagation();
    onSelect(stem.instanceId);

    dragOrigin.current = {
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startX: stem.x,
      startY: stem.y,
      moved: false,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!interactive || !dragOrigin.current) return;
    if (dragOrigin.current.pointerId !== e.pointerId) return;
    const container = containerRef.current;
    if (!container) return;

    const rect = container.getBoundingClientRect();
    const dxPct = ((e.clientX - dragOrigin.current.startClientX) / rect.width) * 100;
    const dyPct = ((e.clientY - dragOrigin.current.startClientY) / rect.height) * 100;

    if (!dragOrigin.current.moved && (Math.abs(dxPct) > 0.6 || Math.abs(dyPct) > 0.6)) {
      dragOrigin.current.moved = true;
      setIsDragging(true);
      onMove(
        stem.instanceId,
        dragOrigin.current.startX + dxPct,
        dragOrigin.current.startY + dyPct,
        true
      );
      return;
    }

    if (dragOrigin.current.moved) {
      onMove(
        stem.instanceId,
        dragOrigin.current.startX + dxPct,
        dragOrigin.current.startY + dyPct,
        false
      );
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragOrigin.current && dragOrigin.current.pointerId === e.pointerId) {
      dragOrigin.current = null;
      setIsDragging(false);
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    }
  };

  // When tied into a wrapped cone, gather stems snugly inward into the sculptural V-neck
  const displayX = isWrapped ? stem.x * 0.7 : stem.x * 0.92;
  const displayY = isWrapped ? stem.y - (showcase ? 5.5 : 4.5) : stem.y;
  const displayRot = isWrapped ? stem.rotation * 0.84 : stem.rotation;
  const baseTopPct = studioCounter ? 42 : showcase ? 43 : 45;

  return (
    <div
      role={interactive ? 'button' : undefined}
      tabIndex={interactive ? 0 : undefined}
      aria-label={interactive ? `Arrange ${item.name}` : undefined}
      onClick={(e) => {
        if (!interactive) return;
        e.stopPropagation();
        onSelect(stem.instanceId);
      }}
      onKeyDown={(e) => {
        if (!interactive) return;
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(stem.instanceId);
        }
      }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      style={{
        left: `${50 + displayX}%`,
        top: `${baseTopPct + displayY}%`,
        zIndex: stem.zIndex,
        transform: `translate(-50%, -50%) rotate(${displayRot}deg) scale(${stem.scale})`,
        touchAction: interactive ? 'none' : 'auto',
      }}
      className={`absolute origin-[50%_94%] ${
        isDragging ? 'transition-none' : 'transition-[left,top,transform,filter] duration-300'
      } ${
        studioCounter
          ? 'w-[104px] h-[142px] sm:w-[118px] sm:h-[160px] lg:w-[128px] lg:h-[174px] xl:w-[144px] xl:h-[194px]'
          : showcase
          ? 'w-[164px] h-[222px] sm:w-[192px] sm:h-[260px]'
          : 'w-[144px] h-[196px] sm:w-[162px] sm:h-[218px]'
      } ${
        interactive
          ? 'cursor-grab active:cursor-grabbing focus-visible:outline-2 focus-visible:outline-[#811B2B] rounded-full'
          : 'pointer-events-none'
      } ${
        isSelected && interactive
          ? 'drop-shadow-[0_0_12px_rgba(255,226,59,0.75)]'
          : ''
      }`}
    >
      <CrochetStemArt item={item} />
      {isSelected && interactive && (
        <span
          aria-hidden="true"
          className="absolute inset-x-3 top-1 bottom-12 rounded-full border-2 border-dashed border-[#811B2B]/75 pointer-events-none"
        />
      )}
    </div>
  );
};
