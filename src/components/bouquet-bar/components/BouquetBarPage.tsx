import React, { useCallback } from 'react';
import { useCart } from '../../../context/CartContext';
import {
  buildBouquetEntry,
  buildShopifyCartLines,
  type AddBouquetToCartResult,
} from '../services/shopifyCart';
import type { BouquetState, FlowerCategory } from '../types/bouquet';
import { validateBouquetForCheckout } from '../utils/bouquetLogic';
import { FloristStudio } from './FloristStudio';

interface BouquetBarPageProps {
  initialCategory?: 'All Flowers' | FlowerCategory;
  initialSeedItemIds?: string[];
  onNavigateHome: () => void;
}

export const BouquetBarPage: React.FC<BouquetBarPageProps> = ({
  initialCategory,
  initialSeedItemIds,
  onNavigateHome,
}) => {
  const { cartCount, openCart, addBouquetToShopifyCart } = useCart();

  const handleSubmitBouquet = useCallback(
    async (state: BouquetState): Promise<AddBouquetToCartResult> => {
      const validation = validateBouquetForCheckout(state);
      if (!validation.valid) {
        return { ok: false, error: validation.error };
      }

      const entry = buildBouquetEntry(state);
      const lines = buildShopifyCartLines(entry);
      await addBouquetToShopifyCart(lines);
      return { ok: true, entry };
    },
    [addBouquetToShopifyCart]
  );

  return (
    <main aria-label="Knotsnco The Bouquet Bar">
      <FloristStudio
        initialCategory={initialCategory}
        initialSeedItemIds={initialSeedItemIds}
        cartCount={cartCount}
        submitBouquetToCart={handleSubmitBouquet}
        onBouquetAddedToCart={() => {}}
        onOpenCart={openCart}
        onBackHome={onNavigateHome}
      />
    </main>
  );
};
