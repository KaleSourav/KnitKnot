/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { SHOPIFY_CATALOG } from './shopifyCatalog';

export interface Product {
  id: string;
  shopifyId?: string;
  variantId?: string;
  handle?: string;
  name: string;
  category: string;
  rawCategory?: string;
  group?: string;
  price: number;
  originalPrice?: number | null;
  image: string;
  images?: string[];
  rating: number;
  reviewsCount: number;
  badge?: string | null;
  description: string;
  details: string[];
  inStock: boolean;
  featuredInHero?: boolean;
  tags?: string[];
  createdAt?: string;
  publishedAt?: string;
  collectionHandles?: string[];
  collectionIds?: string[];
}

export interface CartItem {
  product: Product;
  quantity: number;
  customization?: {
    wrapping?: string;
    ribbonColor?: string;
    flowerBreakdown?: Array<{ name: string; qty: number }>;
    note?: string;
  };
}

export const PRODUCTS: Product[] = SHOPIFY_CATALOG as Product[];
