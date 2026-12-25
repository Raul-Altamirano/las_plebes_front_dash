import type { Product, ProductImage } from '../types/product';

/**
 * Calcula si un producto está agotado (stock = 0) de forma derivada
 * No es un estado manual, se calcula en tiempo real basado en stock
 */
export function isOutOfStockDerived(product: Product): boolean {
  if (!product.hasVariants) {
    // Producto simple: revisar stock directo
    return product.stock <= 0;
  }

  // Producto con variantes: sumar stock de todas las variantes
  if (!product.variants || product.variants.length === 0) {
    return true; // Sin variantes configuradas = agotado
  }

  const totalStock = product.variants.reduce((sum, variant) => sum + (variant.stock || 0), 0);
  return totalStock <= 0;
}

const num = (n?: number | null) => Math.max(0, Number(n) || 0);

/**
 * Stock total: la suma de las tallas y colores. El stock general solo cuenta sin variantes.
 */
export function getTotalStock(product: Product): number {
  return product.variants?.length
    ? product.variants.reduce((sum, v) => sum + num(v.stock), 0)
    : num(product.stock);
}

/** Pares que la tienda ya tiene para entregar (parte del stock) */
export function getReadyStock(product: Product): number {
  return product.variants?.length
    ? product.variants.reduce((sum, v) => sum + Math.min(num(v.readyStock), num(v.stock)), 0)
    : Math.min(num(product.readyStock), num(product.stock));
}

/** Foto para listas: la general o, si no hay, la principal del primer color con fotos */
export function getCoverImage(product: Product): ProductImage | undefined {
  const sets = [product.images, ...(product.colorGroups ?? []).map((g) => g.images)];
  const images = sets.find((list) => list?.length);
  return images?.find((img) => img.isPrimary) ?? images?.[0];
}

/**
 * Verifica si un producto tiene stock bajo (< 10)
 */
export function isLowStock(product: Product, threshold: number = 10): boolean {
  const totalStock = getTotalStock(product);
  return totalStock > 0 && totalStock < threshold;
}
