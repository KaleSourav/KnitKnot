import React, { useCallback } from 'react';
import { storeDrawing } from '../services/cartLines';
import { useCart } from '../../../context/CartContext';
import {
  buildBouquetEntry,
  buildShopifyCartLines,
  type AddBouquetToCartResult,
} from '../services/shopifyCart';
import type { BouquetState, CatalogItem, FlowerCategory } from '../types/bouquet';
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
    async (state: BouquetState, catalog: Record<string, CatalogItem>): Promise<AddBouquetToCartResult> => {
      const validation = validateBouquetForCheckout(state, catalog);
      if (!validation.valid) {
        return { ok: false, error: validation.error };
      }

      const entry = buildBouquetEntry(state, catalog);
      const lines = buildShopifyCartLines(entry);
      if (entry.note.handwritingDataUrl) {
        try {
          storeDrawing(entry.bouquetId, entry.note.handwritingDataUrl);
        } catch {
          return { ok: false, error: 'Could not save the handwritten card on this device. Please check available browser storage.' };
        }
      }
      try {
        await addBouquetToShopifyCart(lines);
      } catch (error) {
        if (entry.note.handwritingDataUrl) storeDrawing(entry.bouquetId, null);
        throw error;
      }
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
