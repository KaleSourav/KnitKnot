import React from 'react';
import type { CatalogItem, FlowerDesign } from '../types/bouquet';
import { FlowerProductCard } from './FlowerProductCard';

type FlowerShelfProps = Omit<React.ComponentProps<typeof FlowerProductCard>, 'item' | 'design' | 'onSelect'> & {
  designs: FlowerDesign[];
  selections: Record<string, string>;
  catalog: Record<string, CatalogItem>;
  onSelect: (design: string, id: string) => void;
};

export const FlowerShelf: React.FC<FlowerShelfProps> = ({
  designs, selections, catalog, onSelect, ...props
}) => (
  <>
    {designs.map((design, index) => {
      const selected = design.variants.find(v => v.id === selections[design.name]) ?? design.variants[0];
      return (
        <FlowerProductCard
          {...props}
          key={design.name}
          design={design}
          item={catalog[selected.id]}
          tiltIndex={index}
          onSelect={v => onSelect(design.name, v.id)}
        />
      );
    })}
  </>
);
