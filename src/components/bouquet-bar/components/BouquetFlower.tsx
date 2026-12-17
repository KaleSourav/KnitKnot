import React, { useRef } from 'react';
import { motion } from 'motion/react';
import type { CatalogItem, PlacedStem } from '../types/bouquet';
import { CrochetStemArt } from './CrochetStemArt';

interface BouquetFlowerProps {
  stem: PlacedStem;
  item: CatalogItem;
  isSelected: boolean;
  interactive: boolean;
  isWrapped?: boolean;
  diameter: number;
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
  diameter,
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

  // Anchor each head, then angle its stem towards the common tie point.
  const x = stem.x * (isWrapped ? 0.93 : 1);
  const y = 40 + stem.y + (isWrapped ? -3 : 4);
  const rotation = Math.atan2(x, 75 - y) * 180 / Math.PI + stem.rotation;
  const size = diameter * stem.scale;
  const imageWidth = size * 480 / item.headWidth;
  const imageHeight = imageWidth * 1.5;
  const above = imageHeight * item.headCenter / 720;
  const length = above + Math.hypot(x, (isWrapped ? 75 : 81) - y);

  const position = {
    left: (50 + x) + '%',
    top: y + '%',
    width: size + '%',
    height: size + '%',
    transform: `translate(-50%, -50%) rotate(${rotation}deg)`,
  };
  const cutout = {
    width: imageWidth / size * 100 + '%',
    top: (50 - above / size * 100) + '%',
  };
  const fade = {
    initial: { opacity: 0 },
    animate: { opacity: 1 },
    exit: { opacity: 0 },
    transition: { duration: 0.18 },
  };
  const movement = isDragging ? 'transition-none' : 'motion-safe:transition-[left,top,width,height,transform] duration-300';
  // Both layers use the same cutout. The upper portion stays in front of the
  // paper rim while the stalk and leaves sit inside the wrapping.
  const neck = (above + size * 0.46) / imageHeight * 100;
  return (
    <>
      <motion.div {...fade} aria-hidden="true" style={position}
        className={`absolute pointer-events-none ${movement}`}>
        <div className="absolute left-1/2 -translate-x-1/2 overflow-hidden"
          style={{ ...cutout, height: length / size * 100 + '%' }}>
          <div style={{
            height: imageHeight / length * 100 + '%',
            background: `url(${item.imageUrl}) center / contain no-repeat`,
            clipPath: `inset(${neck - 1}% 0 0)`,
          }} />
          {imageHeight * 0.96 < length && (
            <div className="absolute inset-x-0 bottom-0"
              style={{
                top: imageHeight * 0.88 / length * 100 + '%',
                background: `url(${item.imageUrl}) center 96% / 100% 1100% no-repeat`,
              }} />
          )}
        </div>
      </motion.div>
      <motion.div
        {...fade}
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
        style={{ ...position, zIndex: 2 + stem.zIndex, touchAction: interactive ? 'none' : 'auto' }}
        className={`absolute drop-shadow-[0_2px_2px_rgba(42,20,4,0.18)] ${movement} ${
          interactive
            ? 'cursor-grab active:cursor-grabbing focus-visible:outline-2 focus-visible:outline-[#811B2B] rounded-full'
            : 'pointer-events-none'
        } ${
          isSelected && interactive
            ? 'drop-shadow-[0_0_12px_rgba(255,226,59,0.75)]'
            : ''
        }`}
      >
        <div className="absolute left-1/2 -translate-x-1/2 pointer-events-none"
          style={{
            ...cutout,
            height: imageHeight / size * 100 + '%',
            clipPath: `inset(0 0 ${100 - neck}%)`,
          }}>
          <CrochetStemArt item={item} />
        </div>
        {isSelected && interactive && (
          <span
            aria-hidden="true"
            className="absolute -inset-1 rounded-full border-2 border-dashed border-[#811B2B]/75 pointer-events-none"
          />
        )}
      </motion.div>
    </>
  );
};
