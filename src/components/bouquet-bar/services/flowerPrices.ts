import { shopifyFetch } from '../../../services/shopify';
import { FLOWER_CATALOG } from '../data/catalog';
import type { CatalogItem } from '../types/bouquet';
import { BOUQUET_QUERY, resolvePrice, type Variant } from '../data/pricing';

export async function fetchFlowerPrices(): Promise<Record<string, CatalogItem>> {
  const ids = FLOWER_CATALOG.flatMap(item => item.shopifyVariantId ? [item.shopifyVariantId] : []);
  const { nodes } = await shopifyFetch<{ nodes: (Variant | null)[] }>(BOUQUET_QUERY, { ids });
  const prices: Record<string, CatalogItem> = Object.create(null);
  for (const item of FLOWER_CATALOG) {
    const node = nodes.find(v => v && v.id === item.shopifyVariantId);
    prices[item.id] = { ...item, price: resolvePrice(item, node) };
  }
  return prices;
}
