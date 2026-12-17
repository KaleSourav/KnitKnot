export type FlowerCategory = 'Roses' | 'Sunflowers' | 'Tulips' | 'Lilies' | 'Daisies' | 'Dolls' | 'Fillers & Decorative Sticks';

export interface FlowerDesign {
  id: string;
  name: string;
  category: FlowerCategory;
  variants: CatalogItem[];
}

export interface CatalogItem {
  id: string;
  handle: string;
  shopifyVariantId?: string;
  variantTitle?: string;
  name: string;
  price: number | null;
  section: 'flowers' | 'fillers';
  category: FlowerCategory;
  colorLabel: string;
  primaryColor: string;
  fringe?: boolean;
  defaultScale: number;
  imageUrl: string;
  headWidth: number;
  headCenter: number;
}

export interface PlacedStem {
  instanceId: string;
  manual?: boolean;
  itemId: string;
  x: number; // Percentage relative to bouquet canvas center (-42 to +42)
  y: number; // Percentage vertical offset from 40% of the canvas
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
  inkColor?: string;
  strokes?: { color: string; width: number; points: { x: number; y: number }[] }[];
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
  lineTotal: number | null;
}

export interface BouquetReceiptData {
  flowerLines: ReceiptLineItem[];
  flowerSubtotal: number | null;
  packagingCost: number;
  grandTotal: number | null;
  flowerCount: number;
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
    section: 'flowers' | 'fillers';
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
