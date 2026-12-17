import { CATALOG_MAP } from '../../src/components/bouquet-bar/data/catalog';
import { BOUQUET_QUERY, resolvePrice, type Variant } from '../../src/components/bouquet-bar/data/pricing';
import type { OrderItem } from '../types';

type Input = Pick<OrderItem, 'productId' | 'variantId' | 'bouquet' | 'quantity' | 'unitPrice'>;

const noteKeys = new Set([
  'Wrapping Paper', 'Ribbon', 'Note Card', 'Note Ink', 'Personal Note', 'Handwritten Note Attached',
]);

// Called before creating any pending order. Recheck the selected merchandise in
// one India-market read and reject stale totals instead of silently repricing.
export async function verifyBouquetItems(items: Input[], drawings: Record<string, string> = {}) {
  const verified = new Map<Input, OrderItem>();
  const ids = new Set<string>();
  const selections: {
    item: (typeof CATALOG_MAP)[string];
    input: Input;
    group: string;
    fields: Map<string, string>;
  }[] = [];
  const seen = new Set<string>();
  for (const input of items) {
    if (input.bouquet === undefined && !String(input.variantId).startsWith('byob:')) continue;
    if (!Array.isArray(input.bouquet)) throw new Error('Missing bouquet attributes');
    const fields = new Map(input.bouquet.map(a => [a.key, a.value]));
    const group = fields.get('_custom_bouquet_id');
    const item = CATALOG_MAP[fields.get('_byob_item') ?? ''];
    if (!item || !group || !/^KNC-BQ-[A-Z0-9]{6,12}$/.test(group) ||
        input.variantId !== (item.shopifyVariantId ?? 'byob:' + item.id) ||
        !Number.isSafeInteger(input.quantity) || input.quantity < 1 ||
        seen.has(group + ':' + item.id)) throw new Error('Invalid bouquet selection');
    seen.add(group + ':' + item.id);
    if (item.shopifyVariantId) ids.add(item.shopifyVariantId);
    selections.push({ item, input, group, fields });
  }

  let nodes: (Variant | null)[] = [];
  if (ids.size) {
    const domain = process.env.VITE_SHOPIFY_STORE_DOMAIN || process.env.SHOPIFY_STORE_DOMAIN;
    const version = process.env.VITE_SHOPIFY_API_VERSION || '2026-10';
    const token = process.env.VITE_SHOPIFY_STOREFRONT_TOKEN;
    if (!token || !domain) throw new Error('Storefront unavailable');
    const response = await fetch(`https://${domain}/api/${version}/graphql.json`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Shopify-Storefront-Access-Token': token },
      body: JSON.stringify({ query: BOUQUET_QUERY, variables: { ids: [...ids] } }),
      signal: AbortSignal.timeout(9000),
    });
    if (!response.ok) throw new Error('Unable to check bouquet prices');
    nodes = (await response.json()).data.nodes;
  }
  const attached = new Set<string>();
  for (const { item, input, group, fields } of selections) {
    const price = resolvePrice(item, nodes.find(v => v?.id === item.shopifyVariantId));
    if (!price || price !== input.unitPrice) throw new Error('Bouquet price changed');
    const bouquet = [
      { key: '_custom_bouquet_id', value: group },
      { key: '_byob_item', value: item.id },
      { key: 'Selection', value: item.name },
    ];
    for (const key of noteKeys) {
      const value = fields.get(key);
      if (typeof value === 'string' && value) bouquet.push({ key, value: value.slice(0, 240) });
    }
    let drawing: string | undefined;
    if (fields.has('Handwritten Note Attached') && !attached.has(group)) {
      drawing = drawings[group];
      if (typeof drawing !== 'string' || !/^data:image\/png;base64,iVBORw0KGgo[A-Za-z0-9+/]+=*$/.test(drawing)) {
        throw new Error('Invalid handwritten card');
      }
      attached.add(group);
    }
    verified.set(input, {
      ...(drawing ? { drawing } : {}),
      productId: item.id, variantId: input.variantId, title: item.name,
      subtitle: 'The Bouquet Bar · ' + group, image: item.imageUrl,
      quantity: input.quantity, unitPrice: price, lineTotal: price * input.quantity, bouquet,
    });
  }
  return verified;
}

export function shopifyItemIdentity(item: OrderItem) {
  const properties = item.bouquet?.map(({ key, value }) => ({ name: key, value }));
  if (item.bouquet && item.variantId.startsWith('byob:')) {
    return { title: item.title, sku: item.productId, requiresShipping: true, properties };
  }
  return {
    variantId: item.variantId.startsWith('gid://') ? item.variantId : 'gid://shopify/ProductVariant/' + item.variantId,
    ...(properties ? { properties } : {}),
  };
}
