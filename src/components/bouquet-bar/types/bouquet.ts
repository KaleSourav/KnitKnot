export type CatalogSection = 'flowers' | 'fillers' | 'characters';

export type FlowerCategory =
  | 'Roses'
  | 'Sunflowers'
  | 'Tulips'
  | 'Lilies'
  | 'Cosmos'
  | 'Lotus'
  | 'Other Flowers';

export type StemArtKind =
  | 'regular-rose'
  | 'xl-rose'
  | 'thai-rose'
  | 'shaded-rose'
  | 'sunflower'
  | 'xl-sunflower'
  | 'regular-tulip'
  | 'open-tulip'
  | 'heart-tulip'
  | 'rapunzel-lily'
  | 'tiger-lily'
  | 'cosmos'
  | 'lotus'
  | 'fairy-lotus'
  | 'vangogh'
  | 'carnation'
  | 'marigold'
  | 'cynthia'
  | 'daisy'
  | 'dahlia'
  | 'lavender'
  | 'jasmine'
  | 'cherry-blossom'
  // Fillers
  | 'regular-leaf'
  | 'round-leaf'
  | 'sage-leaf'
  | 'monster-leaf'
  | 'baby-breath'
  | 'baby-breath-pearl'
  | 'heart-stick'
  | 'evil-eye-stick'
  | 'dancing-lady'
  | 'twisted-line'
  | 'forget-me-not'
  | 'lavender-heart-stick'
  | 'mini-daisy'
  | 'pod'
  // Characters
  | 'char-chick'
  | 'char-hello-kitty'
  | 'char-penguin'
  | 'char-birthday-cake'
  | 'char-bunny'
  | 'char-honey-bee'
  | 'char-graduation'
  | 'char-birthday-bear';

export interface CatalogItem {
  id: string;
  handle: string;
  shopifyVariantId?: string;
  name: string;
  price: number; // Exact INR catalogue price
  section: CatalogSection;
  category: FlowerCategory | 'Fillers' | 'Companions';
  colorLabel: string;
  artKind: StemArtKind;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  crateColor: string;
  defaultScale?: number;
  imageUrl?: string; // Optional real Shopify CDN image override
}

export interface PlacedStem {
  instanceId: string;
  itemId: string;
  x: number; // Percentage relative to bouquet canvas center (-42 to +42)
  y: number; // Percentage vertical offset (-38 to +26)
  rotation: number; // Degrees (-65 to +65)
  scale: number; // 0.7 to 1.45
  zIndex: number;
}

export interface WrappingOption {
  id: string;
  name: string;
  shortName: string;
  outerColor: string;
  innerColor: string;
  foldShadow: string;
  pattern?: 'solid' | 'floral' | 'stitch';
  price: number; // 0 unless configured
}

export interface RibbonOption {
  id: string;
  name: string;
  shortName: string;
  color: string;
  highlight: string;
  shadow: string;
  style: 'satin' | 'velvet-bow';
  price: number; // 0 unless configured
}

export interface NoteCardStyle {
  id: string;
  name: string;
  bgColor: string;
  borderColor: string;
  accentColor: string;
  pattern: 'scallop' | 'stitch' | 'floral' | 'check';
}

export interface BouquetNote {
  cardStyleId: string;
  typedMessage: string;
  handwritingDataUrl: string | null;
  hasContent: boolean;
}

export interface BouquetSnapshot {
  stems: PlacedStem[];
  wrappingId: string;
  ribbonId: string | null;
  note: BouquetNote;
}

export interface BouquetState extends BouquetSnapshot {
  selectedStemId: string | null;
  history: BouquetSnapshot[];
}

export interface ReceiptLineItem {
  item: CatalogItem;
  quantity: number;
  lineTotal: number;
}

export interface BouquetReceiptData {
  flowerLines: ReceiptLineItem[];
  fillerLines: ReceiptLineItem[];
  characterLines: ReceiptLineItem[];
  flowerSubtotal: number;
  fillerSubtotal: number;
  characterSubtotal: number;
  packagingCost: number;
  grandTotal: number;
  flowerCount: number;
  fillerCount: number;
  characterCount: number;
  totalStemCount: number;
}

export interface PriceMismatchWarning {
  itemId: string;
  itemName: string;
  cataloguePrice: number;
  shopifyPrice: number;
}

export interface CartBouquetEntry {
  bouquetId: string;
  createdAt: string;
  lines: {
    itemId: string;
    handle: string;
    shopifyVariantId?: string;
    name: string;
    section: CatalogSection;
    colorLabel: string;
    unitPrice: number;
    quantity: number;
    lineTotal: number;
  }[];
  wrapping: WrappingOption;
  ribbon: RibbonOption | null;
  note: BouquetNote;
  stemsSnapshot: PlacedStem[];
  totalStems: number;
  flowerCount: number;
  grandTotal: number;
  shopifyCartUrl?: string;
  priceMismatches?: PriceMismatchWarning[];
}
