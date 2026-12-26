import type { ProductAttribute } from "./catalog";
// src/app/types/product.ts

export type ProductStatus = "DRAFT" | "ACTIVE" | "PAUSED" | "OUT_OF_STOCK";

export interface ProductImage {
  id: string;
  url: string;
  key?: string;
  alt?: string;
  isPrimary: boolean;
  /** "Usar para probador": la foto que el probador virtual manda a FASHN. Si ninguna, usa la principal. */
  isTryon?: boolean;
}

export interface ColorGroup {
  colorId:  string;
  colorName:    string;
  colorHex: string;
  images:   ProductImage[];
}

export interface ProductVariant {
  id: string;
  productId?: string;
  sku?: string;
  size?: string;
  color?: string;
  colorId?: string;
  price?: number;
  cost?: number;
  colorHex?: string;
  stock: number;
  /** Listos para entrega: cuántos del stock ya tiene la tienda. Nunca más que `stock`. */
  readyStock?: number;
  images?: ProductImage[];
  updatedAt?: string;
}

export interface Product {
  id: string;
  tenantId: string;
  name: string;
  slug?: string;
  sku?: string;
  description?: string;
  categoryId?: string | null;
  status: ProductStatus;
  price?: number;
  cost?: number;
  stock?: number;
  /** Solo cuando no tiene variantes (con variantes va en cada una) */
  readyStock?: number;
  images: ProductImage[];       // siempre vacío cuando usa colorGroups
  colorGroups?: ColorGroup[];
  hasVariants?: boolean;
  variants?: ProductVariant[];
  trackCost?: boolean;
  isArchived?: boolean;
  colorHex?: string;
  /** Proveedor (catálogo de proveedores) */
  supplierId?: string | null;
  supplierName?: string | null;
  /** Características { nombre, valor } de catálogos personalizados */
  attributes?: ProductAttribute[];
  createdAt: string;
  updatedAt: string;
}