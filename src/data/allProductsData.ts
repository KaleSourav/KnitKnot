import allProductsRaw from './allProductsData.json';

export interface ProductVariantOption {
  id: string;
  title: string;
  price: number;
  originalPrice?: number | null;
  image?: string;
  availableForSale: boolean;
  selectedOptions?: Array<{ name: string; value: string }>;
}

export interface ShopProduct {
  id: string;
  shopifyId?: string;
  variantId?: string;
  variants?: ProductVariantOption[];
  handle?: string;
  name: string;
  subtitle: string;
  category: string;
  rawCategory?: string;
  price: number;
  originalPrice?: number | null;
  discount?: string | null;
  badge?: string | null;
  image: string;
  images?: string[];
  colorSwatches: string[];
  inStock: boolean;
  occasions: string[];
  color: string;
  description?: string;
  tags?: string[];
  createdAt?: string;
  publishedAt?: string;
  collectionHandles?: string[];
  collectionIds?: string[];
}

export const ALL_PRODUCTS: ShopProduct[] = allProductsRaw as ShopProduct[];
