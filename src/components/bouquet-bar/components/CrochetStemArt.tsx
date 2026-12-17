import React from 'react';
import type { CatalogItem } from '../types/bouquet';

export const CrochetStemArt: React.FC<{ item: CatalogItem; className?: string; scale?: number }> = ({
  item, className = '', scale = 1,
}) => (
  <img
    src={item.imageUrl}
    style={scale === 1 ? undefined : { transform: `scale(${scale})` }}
    alt={item.name}
    draggable={false}
    className={`w-full h-full object-contain pointer-events-none select-none ${className}`}
  />
);
