import { shopifyFetch } from '../../../services/shopify';
import { FLOWER_CATALOG } from '../data/catalog';
import type { CatalogItem } from '../types/bouquet';

interface Variant {
  id: string;
  title: string;
  product: { handle: string };
  availableForSale: boolean;
  price: { amount: string; currencyCode: string };
}

export async function fetchFlowerPrices(): Promise<Record<string, CatalogItem>> {
  const ids = FLOWER_CATALOG.flatMap(item => item.shopifyVariantId ? [item.shopifyVariantId] : []);
  const { nodes } = await shopifyFetch<{ nodes: (Variant | null)[] }>(`
    query BouquetPrices($ids: [ID!]!) @inContext(country: IN) {
      nodes(ids: $ids) {
        ... on ProductVariant {
          id title availableForSale product { handle } price { amount currencyCode }
        }
      }
    }
  `, { ids });
  const prices: Record<string, CatalogItem> = Object.create(null);
  for (const item of FLOWER_CATALOG) {
    const node = nodes.find(v => v && v.id === item.shopifyVariantId);
    const amount = Number(node?.price.amount);
    const valid = node && node.availableForSale && node.product.handle === item.handle &&
      node.title === item.variantTitle && node.price.currencyCode === 'INR' &&
      Number.isFinite(amount) && amount > 0;
    prices[item.id] = { ...item, price: valid ? amount : null };
  }
  return prices;
}
