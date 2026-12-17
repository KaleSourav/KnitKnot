import type { CatalogItem } from '../types/bouquet';

export const BOUQUET_QUERY = `
    query BouquetPrices($ids: [ID!]!) @inContext(country: IN) {
      nodes(ids: $ids) {
        ... on ProductVariant {
          id title availableForSale product { handle } price { amount currencyCode }
        }
      }
    }
  `;

export interface Variant {
  id: string;
  title: string;
  product: { handle: string };
  availableForSale: boolean;
  price: { amount: string; currencyCode: string };
}

export function resolvePrice(item: CatalogItem, node?: Variant | null): number | null {
  if (!item.shopifyVariantId) return item.price;
  const amount = Number(node?.price.amount);
  return node && node.id === item.shopifyVariantId && node.availableForSale &&
    node.product.handle === item.handle && node.title === item.variantTitle &&
    node.price.currencyCode === 'INR' && Number.isFinite(amount) && amount > 0
    ? item.price ?? amount : null;
}
