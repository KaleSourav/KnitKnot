import type {
  CatalogItem, FlowerCategory, FlowerDesign, NoteCardStyle, RibbonOption, WrappingOption,
} from '../types/bouquet';

export const FILLERS = 'Fillers & Decorative Sticks';
export const FLOWER_CATEGORIES: readonly ('All Flowers' | FlowerCategory)[] = [
  'All Flowers', FILLERS, 'Roses', 'Sunflowers', 'Tulips', 'Lilies', 'Daisies', 'Dolls',
];

// A fixed INR price is specific to the Bouquet Bar. Mapped items still require
// live variant validation. Without either a mapping or a price, preview only.
// Head diameter and vertical centre in the 480 × 720 transparent asset.
type Option = [asset: string, headWidth: number, headCenter: number, label: string, swatch: string, mapping?: [
  handle: string, variant: string, title?: string,
], fixedPrice?: number];

function design(name: string, category: FlowerCategory, options: Option[], defaultScale = 1, price: number | null = null, fringe = false): FlowerDesign {
  const section = category === FILLERS ? 'fillers' : 'flowers';
  const variants = options.map(([asset, headWidth, headCenter, colorLabel, primaryColor, mapping, fixedPrice]): CatalogItem => Object.freeze({
    // Preserve the original heart IDs for existing bouquets.
    id: (section === 'flowers' || asset.startsWith('lavender-heart-') ? 'flower-' : 'filler-') + asset,
    imageUrl: '/bouquet-blooms/' + asset + '.webp',
    name: category === 'Dolls' ? colorLabel : colorLabel === 'Standard' || colorLabel === name
      ? name : name + ' (' + colorLabel + ')',
    category, headWidth, headCenter, colorLabel, primaryColor, defaultScale,
    section, fringe,
    handle: mapping?.[0] ?? '',
    shopifyVariantId: mapping && 'gid://shopify/ProductVariant/' + mapping[1],
    variantTitle: mapping && (mapping[2] ?? 'Default Title'),
    price: fixedPrice ?? price,
  }));
  Object.freeze(variants);
  return Object.freeze({ id: variants[0].id, name, category, variants });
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
  ], 1.15, 350),
  design('Sunflower', 'Sunflowers', [
    ['sunflower', 353, 182, 'Yellow', '#fac226', ['flowers-regular-sunflower-pack-of-2', '44407731060799'], 250],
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
  design('Spider-Man Tulip', 'Tulips', [
    ['spider-man-tulip', 278, 147, 'Red', '#ce162b'],
  ], 0.94, 250),
  design('Batman Tulip', 'Tulips', [
    ['batman-tulip', 301, 163, 'Black', '#27232b'],
  ], 0.94, 250),
  design('Lily', 'Lilies', [
    ['lily-pink', 375, 202, 'Pink', '#eb92a9', [lily, '44933492965439', 'Pink']],
    ['lily-butter-yellow', 382, 183, 'Butter Yellow', '#ffe391', [lily, '44933492998207', 'Butter Yellow']],
    ['lily-blue-shaded', 402, 189, 'Blue Shaded', '#92c4ed'],
  ], 1.08),
  design('Daisy', 'Daisies', [
    ['daisy-white', 346, 171, 'White', '#ffffff', ['flowers-daisy-white', '44296317534271']],
    ['daisy-pink', 366, 178, 'Pink', '#fd8fae', ['flowers-daisy-pink', '44296317567039']],
  ], 1, 300),
  design('Open Tulip with Heart', 'Tulips', [
    ['open-tulip-with-heart', 333, 155, 'Open Tulip with Heart', '#f299ad', undefined, 350],
  ]),
  design('Sunflower Doll / White-Pink Doll', 'Dolls', [
    ['sunflower-doll', 301, 158, 'Sunflower Doll', '#fac226', undefined, 1000],
    ['white-pink-doll', 315, 163, 'White-Pink Doll', '#ffc4d8', undefined, 1000],
  ]),
];

const character = 'flowers-character-';
const breath = 'flowers-baby-breath-off-white';
export const FILLER_DESIGNS: FlowerDesign[] = [
  design('Honeybee', FILLERS, [
    ['honeybee', 227, 122, 'Standard', '#ffbb22', [character + 'honey-bee', '44296319041599']],
  ], 0.77, 250),
  design('Dog', FILLERS, [
    ['dog', 304, 113, 'Standard', '#b87c53'],
  ], 0.8, 250),
  design('Hello Kitty', FILLERS, [
    ['hello-kitty', 226, 102, 'Standard', '#fff6ee', [character + 'hello-kitty', '44296318844991']],
  ], 0.78, 300),
  design('Penguin', FILLERS, [
    ['penguin-blue', 256, 138, 'Blue', '#73bffa', [character + 'blue-penguin', '44296318877759', 'Blue']],
    ['penguin-pink', 290, 148, 'Pink', '#ffa4bb', [character + 'blue-penguin', '44933493325887', 'Pink']],
  ], 0.8, 300),
  design('Birthday Bear', FILLERS, [
    ['birthday-bear', 232, 117, 'Standard', '#905035', [character + 'birthday-hat-bear', '44296319139903']],
  ], 0.85, 300),
  design('Graduation', FILLERS, [
    ['graduation', 278, 147, 'Standard', '#ffcf56', [character + 'graduation', '44296319107135']],
  ], 0.85, 300),
  design('Evil Eye', FILLERS, [
    ['evil-eye', 214, 114, 'Standard', '#2b4c7e'],
  ], 0.7, 200),
  design('Normal Leaf', FILLERS, [
    ['normal-leaf', 423, 206, 'Standard', '#8c9564', ['flowers-regular-leaf', '44296318058559']],
  ], 0.95, 200, true),
  design('Round Leaf', FILLERS, [
    ['round-leaf', 446, 214, 'Standard', '#93a575', ['flowers-round-leaf', '44296318091327']],
  ], 1, 200, true),
  design('Sage Leaf', FILLERS, [
    ['sage-leaf', 480, 229, 'Standard', '#96a580', ['flowers-sage-leaf', '44296318124095']],
  ], 0.95, 200, true),
  design('Baby Breath', FILLERS, [
    ['baby-breath-white', 358, 175, 'White', '#ffffff', [breath, '44296318189631', 'Off White']],
    ['baby-breath-pink', 356, 175, 'Pink', '#ff9ab5', [breath, '44933492736063', 'Pink']],
    ['baby-breath-shaded-blue', 382, 176, 'Shaded Blue', '#559cd7'],
  ], 0.94, 250),
  design('Dancing Lady', FILLERS, [
    ['dancing-lady-white', 490, 240, 'White', '#ffffff'],
    ['dancing-lady-butter-yellow', 505, 245, 'Butter Yellow', '#ffe28a'],
    ['dancing-lady-pink', 490, 234, 'Pink', '#ffa4bb'],
  ], 1.24, 250, true),
  design('Lavender Heart Stick', FILLERS, [
    ['lavender-heart-pink', 393, 180, 'Pink', '#f88eb7', [heart, '44296318681151', 'Pink']],
    ['lavender-heart-red', 392, 183, 'Red', '#d21937', [heart, '44933493227583', 'Red']],
  ], 0.88, 250),
];

Object.freeze(FLOWER_DESIGNS);
Object.freeze(FILLER_DESIGNS);

export const FLOWER_CATALOG = Object.freeze(
  [...FLOWER_DESIGNS, ...FILLER_DESIGNS].flatMap(design => design.variants)
);
export const CATALOG_MAP: Record<string, CatalogItem> = Object.assign(
  Object.create(null), Object.fromEntries(FLOWER_CATALOG.map(item => [item.id, item]))
);

Object.freeze(CATALOG_MAP);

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
