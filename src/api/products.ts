// src/api/products.ts
import { createApiClient } from "./http";
const apiFetch = createApiClient(
  (import.meta.env.VITE_CATALOG_BASE_URL as string | undefined) ?? "/api/catalog-products"
);import type { Product, ProductStatus, ProductVariant } from "../app/types/product";

export type { Product, ProductVariant };

export type ListProductsParams = {
  q?: string;
  status?: ProductStatus;
  categoryId?: string;
  stockLow?: boolean;
  page?: number;
  limit?: number;
};

export type CreateProductPayload = Omit<Product, "id" | "tenantId" | "createdAt" | "updatedAt">;
export type UpdateProductPayload = Partial<CreateProductPayload>;

export type InventoryAdjustPayload = {
  productId: string;
  variantId?: string;
  delta: number;
  reason: "MANUAL" | "DAMAGE" | "COUNT" | "OTHER";
  note?: string;
};

const BASE = "/products";

export async function listProducts(params?: ListProductsParams) {
  const qs = params
    ? "?" + new URLSearchParams(Object.entries(params)
        .filter(([, v]) => v !== undefined)
        .map(([k, v]) => [k, String(v)]) as string[][]).toString()
    : "";
  return apiFetch<{ items: Product[]; total?: number }>(`${BASE}${qs}`, {
    label: "products.list",
  });
}

export async function getProduct(id: string) {
  return apiFetch<Product>(`${BASE}/${id}`, {
    label: "products.get",
  });
}

/** Siguiente SKU libre, calculado en el backend (cuenta también productos borrados). */
export async function getNextSku() {
  const res = await apiFetch<{ data?: { sku: string; number: number; prefix: string }; sku?: string }>(
    `${BASE}/next-sku`,
    { label: "products.nextSku" },
  );
  const data = (res as any)?.data ?? res;
  return data as { sku: string; number: number; prefix: string };
}

export type CloneProductBody = { sku?: string; name?: string; withImages?: boolean };
export type CloneProductResult = {
  product: Product;
  sourceId: string;
  photos: { copied: number; failed: number; skipped: number };
};

/** Clona un producto en el backend (borrador, stock 0, SKU nuevo, fotos copiadas si se pide). */
export async function cloneProduct(id: string, body: CloneProductBody) {
  const res = await apiFetch<{ data?: CloneProductResult }>(`${BASE}/${id}/clone`, {
    method: "POST",
    label: "products.clone",
    body: JSON.stringify(body),
  });
  return ((res as any)?.data ?? res) as CloneProductResult;
}

export async function createProduct(payload: CreateProductPayload) {
  return apiFetch<{ id: string }>(BASE, {
    method: "POST",
    label: "products.create",
    body: JSON.stringify(payload),
  });
}

export async function updateProduct(id: string, payload: UpdateProductPayload) {
  return apiFetch<{ ok: true }>(`${BASE}/${id}`, {
    method: "PUT",
    label: "products.update",
    body: JSON.stringify(payload),
  });
}

export async function deleteProduct(id: string) {
  return apiFetch<{ ok: true }>(`${BASE}/${id}`, {
    method: "DELETE",
    label: "products.delete",
  });
}

export async function updateProductStatus(id: string, status: ProductStatus) {
  return apiFetch<{ ok: true }>(`${BASE}/${id}/status`, {
    method: "PATCH",
    label: "products.status",
    body: JSON.stringify({ status }),
  });
}

export async function adjustInventory(payload: InventoryAdjustPayload) {
  return apiFetch<{ ok: true }>("/inventory/adjust", {
    method: "POST",
    label: "inventory.adjust",
    body: JSON.stringify(payload),
  });
}