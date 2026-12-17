import type {
  CatalogItem, FlowerCategory, FlowerDesign, NoteCardStyle, RibbonOption, WrappingOption,
} from '../types/bouquet';

export const FLOWER_CATEGORIES: readonly ('All Flowers' | FlowerCategory)[] = [
  'All Flowers', 'Roses', 'Sunflowers', 'Tulips', 'Lilies', 'Daisies', 'Dolls', 'Hearts',
];

// One entry per approved stem. A missing mapping means preview only. To enable
// sales, supply the exact Storefront handle, variant ID and Shopify option title.
// Prices always come from that variant in the Indian market.
// Head diameter and vertical centre in the 480 × 720 transparent asset.
type Option = [asset: string, headWidth: number, headCenter: number, label: string, swatch: string, mapping?: [
  handle: string, variant: string, title?: string,
]];

function design(name: string, category: FlowerCategory, options: Option[], defaultScale = 1): FlowerDesign {
  const variants = options.map(([asset, headWidth, headCenter, colorLabel, primaryColor, mapping]): CatalogItem => ({
    id: 'flower-' + asset,
    imageUrl: '/bouquet-blooms/' + asset + '.webp',
    name: name.includes('/') || options.length === 1 ? colorLabel : name + ' (' + colorLabel + ')',
    category, headWidth, headCenter, colorLabel, primaryColor, defaultScale,
    section: 'flowers',
    handle: mapping?.[0] ?? '',
    shopifyVariantId: mapping && 'gid://shopify/ProductVariant/' + mapping[1],
    variantTitle: mapping && (mapping[2] ?? 'Default Title'),
    price: null,
  }));
  return { name, category, variants };
}

const rose = 'flowers-regular-rose-baby-pink';
const shadedRose = 'flowers-shaded-rose-blue';
const xlSunflower = 'flowers-xl-sunflower-double-layered-regular';
const tulip = 'flowers-regular-tulip-butter-yellow';
const lily = 'flowers-tiger-lily-makeup-pink';
const heart = 'flowers-lavender-heart-stick-pink';

export const FLOWER_DESIGNS: FlowerDesign[] = [
  design('Rose', 'Roses', [
    ['rose-off-white', 316, 150, 'Off White', '#fff6e5', [rose, '44933492834367', 'Off White']],
    ['rose-pink', 276, 129, 'Pink', '#ffa4bb', [rose, '44296315338815', 'Baby Pink']],
    ['rose-red', 300, 129, 'Red', '#ca1430', [rose, '44933492867135', 'Red']],
  ]),
  design('Shaded Rose', 'Roses', [
    ['shaded-rose-pink', 340, 150, 'Pink', '#df5984', [shadedRose, '44933493260351', 'Pink']],
    ['shaded-rose-blue', 337, 144, 'Blue', '#4aa6dd', [shadedRose, '44296316223551', 'Blue']],
    ['shaded-rose-purple', 350, 158, 'Purple', '#a458bf'],
  ]),
  design('XL Rose', 'Roses', [
    ['xl-rose-red', 349, 159, 'Red', '#bd1427', ['flowers-xl-rose-red', '44296315830335']],
    ['xl-rose-shaded-pink', 418, 179, 'Shaded Pink', '#ec7b9d'],
  ], 1.15),
  design('Sunflower', 'Sunflowers', [
    ['sunflower', 353, 182, 'Sunflower', '#fac226', ['flowers-regular-sunflower-pack-of-2', '44407731060799']],
  ]),
  design('XL Sunflower', 'Sunflowers', [
    ['xl-sunflower-yellow', 372, 185, 'Yellow', '#ffbf1a', [xlSunflower, '44296316387391', 'Regular']],
    ['xl-sunflower-red', 344, 172, 'Red', '#ba1834'],
    ['xl-sunflower-pink', 362, 186, 'Pink', '#ef92ac', [xlSunflower, '44933493424191', 'Pink']],
  ], 1.18),
  design('Tulip', 'Tulips', [
    ['tulip-white', 260, 144, 'White', '#ffffff', [tulip, '44933492899903', 'Off White']],
    ['tulip-pink', 237, 136, 'Pink', '#f391af', [tulip, '44933492932671', 'Pink']],
    ['tulip-blue', 271, 127, 'Blue', '#6dbcf2'],
    ['tulip-butter-yellow', 254, 146, 'Butter Yellow', '#ffe28a', [tulip, '44296316485695', 'Butter Yellow']],
  ], 0.9),
  design('Spider-Man / Batman Tulip', 'Tulips', [
    ['spider-man-tulip', 278, 147, 'Spider-Man Tulip', '#ce162b'],
    ['batman-tulip', 301, 163, 'Batman Tulip', '#27232b'],
  ]),
  design('Lily', 'Lilies', [
    ['lily-pink', 375, 202, 'Pink', '#eb92a9', [lily, '44933492965439', 'Pink']],
    ['lily-butter-yellow', 382, 183, 'Butter Yellow', '#ffe391', [lily, '44933492998207', 'Butter Yellow']],
    ['lily-blue-shaded', 402, 189, 'Blue Shaded', '#92c4ed'],
  ], 1.08),
  design('Daisy', 'Daisies', [
    ['daisy-white', 346, 171, 'White', '#ffffff', ['flowers-daisy-white', '44296317534271']],
    ['daisy-pink', 366, 178, 'Pink', '#fd8fae', ['flowers-daisy-pink', '44296317567039']],
  ]),
  design('Open Tulip with Heart', 'Tulips', [
    ['open-tulip-with-heart', 333, 155, 'Open Tulip with Heart', '#f299ad'],
  ]),
  design('Sunflower Doll / White-Pink Doll', 'Dolls', [
    ['sunflower-doll', 301, 158, 'Sunflower Doll', '#fac226'],
    ['white-pink-doll', 315, 163, 'White-Pink Doll', '#ffc4d8'],
  ]),
  design('Lavender Heart', 'Hearts', [
    ['lavender-heart-pink', 393, 180, 'Pink', '#f88eb7', [heart, '44296318681151', 'Pink']],
    ['lavender-heart-red', 392, 183, 'Red', '#d21937', [heart, '44933493227583', 'Red']],
  ]),
];

export const FLOWER_CATALOG = FLOWER_DESIGNS.flatMap(design => design.variants);
export const CATALOG_MAP: Record<string, CatalogItem> = Object.assign(
  Object.create(null), Object.fromEntries(FLOWER_CATALOG.map(item => [item.id, item]))
);

export const WRAPPING_OPTIONS: WrappingOption[] = [
  {
    id: 'wrap-butter-yellow',
    name: 'Butter Yellow Wrap',
    shortName: 'Butter Yellow',
    outerColor: '#F5D76E',
    innerColor: '#FFF5CC',
    foldShadow: '#D9B542',
    pattern: 'solid',
    price: 0,
  },
  {
    id: 'wrap-classic-cream',
    name: 'Classic Cream Wrap',
    shortName: 'Classic Cream',
    outerColor: '#F7EFE0',
    innerColor: '#FFFEF8',
    foldShadow: '#DDD0B6',
    pattern: 'stitch',
    price: 0,
  },
  {
    id: 'wrap-burgundy',
    name: 'Burgundy Wrap',
    shortName: 'Burgundy',
    outerColor: '#811B2B',
    innerColor: '#FFF5CC',
    foldShadow: '#5A101C',
    pattern: 'solid',
    price: 0,
  },
  {
    id: 'wrap-soft-pink',
    name: 'Soft Pink Wrap',
    shortName: 'Soft Pink',
    outerColor: '#F6C1C8',
    innerColor: '#FFF2F4',
    foldShadow: '#DC959F',
    pattern: 'solid',
    price: 0,
  },
  {
    id: 'wrap-pastel-blue',
    name: 'Pastel Blue Wrap',
    shortName: 'Pastel Blue',
    outerColor: '#BFE0EE',
    innerColor: '#EEF8FC',
    foldShadow: '#90BED4',
    pattern: 'solid',
    price: 0,
  },
  {
    id: 'wrap-floral-printed',
    name: 'Floral Printed Wrap',
    shortName: 'Floral Print',
    outerColor: '#FFF5CC',
    innerColor: '#FFFEF8',
    foldShadow: '#E5CE8B',
    pattern: 'floral',
    price: 0,
  },
];

// Configurable Ribbons ("The Finishing Touch") — no invented charges
export const RIBBON_OPTIONS: RibbonOption[] = [
  {
    id: 'ribbon-burgundy',
    name: 'Burgundy Ribbon',
    shortName: 'Burgundy',
    color: '#811B2B',
    highlight: '#B1364A',
    shadow: '#540E1A',
    style: 'satin',
    price: 0,
  },
  {
    id: 'ribbon-butter-yellow',
    name: 'Butter Yellow Ribbon',
    shortName: 'Butter Yellow',
    color: '#F5D76E',
    highlight: '#FFF0AE',
    shadow: '#C9A232',
    style: 'satin',
    price: 0,
  },
  {
    id: 'ribbon-soft-pink',
    name: 'Soft Pink Ribbon',
    shortName: 'Soft Pink',
    color: '#F09BB0',
    highlight: '#FCD0DC',
    shadow: '#C46880',
    style: 'satin',
    price: 0,
  },
  {
    id: 'ribbon-pastel-blue',
    name: 'Pastel Blue Ribbon',
    shortName: 'Pastel Blue',
    color: '#8EC5E0',
    highlight: '#D3ECF8',
    shadow: '#5B98B8',
    style: 'satin',
    price: 0,
  },
  {
    id: 'ribbon-cream',
    name: 'Cream Ribbon',
    shortName: 'Cream',
    color: '#EFE5CE',
    highlight: '#FFFEF8',
    shadow: '#CBBFA2',
    style: 'satin',
    price: 0,
  },
  {
    id: 'ribbon-maroon-bow',
    name: 'Maroon Bow',
    shortName: 'Maroon Bow',
    color: '#631320',
    highlight: '#96293B',
    shadow: '#3D0A12',
    style: 'velvet-bow',
    price: 0,
  },
];

export const NOTE_CARD_STYLES: NoteCardStyle[] = [
  {
    id: 'note-pink-scallop',
    name: 'Pink Scallop',
    bgColor: '#FFFEF8',
    borderColor: '#E88DA2',
    accentColor: '#811B2B',
    pattern: 'scallop',
  },
  {
    id: 'note-butter-check',
    name: 'Butter Cream Check',
    bgColor: '#FFFDF2',
    borderColor: '#E5BE4B',
    accentColor: '#811B2B',
    pattern: 'check',
  },
  {
    id: 'note-blue-floral',
    name: 'Pastel Blue Blossom',
    bgColor: '#F8FDFF',
    borderColor: '#8AC1DC',
    accentColor: '#366988',
    pattern: 'floral',
  },
  {
    id: 'note-burgundy-stitch',
    name: 'Burgundy Stitch',
    bgColor: '#FFFEF8',
    borderColor: '#811B2B',
    accentColor: '#811B2B',
    pattern: 'stitch',
  },
];

export const WRAPPING_MAP: Record<string, WrappingOption> = Object.fromEntries(
  WRAPPING_OPTIONS.map((w) => [w.id, w])
);

export const RIBBON_MAP: Record<string, RibbonOption> = Object.fromEntries(
  RIBBON_OPTIONS.map((r) => [r.id, r])
);

export const NOTE_STYLE_MAP: Record<string, NoteCardStyle> = Object.fromEntries(
  NOTE_CARD_STYLES.map((n) => [n.id, n])
);
