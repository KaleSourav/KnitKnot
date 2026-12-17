import React from 'react';
import type { CatalogItem } from '../types/bouquet';

export const CrochetStemArt: React.FC<{ item: CatalogItem; className?: string }> = ({
  item, className = '',
}) => (
  <img
    src={item.imageUrl}
    alt={item.name}
    draggable={false}
    className={`w-full h-full object-contain pointer-events-none select-none ${className}`}
  />
);
