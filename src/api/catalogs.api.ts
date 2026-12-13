// src/api/catalogs.api.ts — catálogos genéricos (tallas, proveedores, características)
import { createApiClient } from "./http";
import type { Catalog, CatalogItem, CatalogType, SupplierData } from "../app/types/catalog";

const apiFetch = createApiClient(
  (import.meta.env.VITE_CATALOG_BASE_URL as string | undefined) ?? "/api/catalog-products"
);

const unwrap = <T,>(res: any): T => (res?.data ?? res) as T;

export async function listCatalogs(params: { withItems?: boolean; type?: CatalogType } = {}) {
  const q = new URLSearchParams();
  if (params.withItems) q.set("withItems", "true");
  if (params.type) q.set("type", params.type);
  const res = await apiFetch<{ items: Catalog[]; total: number }>(`/catalogs${q.toString() ? `?${q}` : ""}`, { label: "catalogs.list" });
  return (res as any)?.items ?? [];
}

export async function listCatalogItems(catalogId: string) {
  const res = await apiFetch<{ catalog: Catalog; items: CatalogItem[] }>(`/catalogs/${catalogId}/items`, { label: "catalogs.items" });
  return res as { catalog: Catalog; items: CatalogItem[]; total: number };
}

export async function createCatalog(body: { name: string; type: CatalogType; appliesTo?: string[] }) {
  return unwrap<Catalog>(await apiFetch(`/catalogs`, { method: "POST", label: "catalogs.create", body: JSON.stringify(body) }));
}

export async function updateCatalog(id: string, body: { name?: string; appliesTo?: string[] }) {
  return unwrap<Catalog>(await apiFetch(`/catalogs/${id}`, { method: "PUT", label: "catalogs.update", body: JSON.stringify(body) }));
}

export async function toggleCatalog(id: string) {
  return unwrap<Catalog>(await apiFetch(`/catalogs/${id}/toggle`, { method: "PATCH", label: "catalogs.toggle" }));
}

export type CatalogItemBody = { name?: string; code?: string; data?: SupplierData; order?: number };

export async function createCatalogItem(catalogId: string, body: CatalogItemBody) {
  return unwrap<CatalogItem>(await apiFetch(`/catalogs/${catalogId}/items`, { method: "POST", label: "catalogs.items.create", body: JSON.stringify(body) }));
}

export async function updateCatalogItem(catalogId: string, itemId: string, body: CatalogItemBody) {
  return unwrap<CatalogItem>(await apiFetch(`/catalogs/${catalogId}/items/${itemId}`, { method: "PUT", label: "catalogs.items.update", body: JSON.stringify(body) }));
}

export async function toggleCatalogItem(catalogId: string, itemId: string) {
  return unwrap<CatalogItem>(await apiFetch(`/catalogs/${catalogId}/items/${itemId}/toggle`, { method: "PATCH", label: "catalogs.items.toggle" }));
}

export async function reorderCatalogItems(catalogId: string, ids: string[]) {
  return (await apiFetch(`/catalogs/${catalogId}/items/order`, { method: "PUT", label: "catalogs.items.order", body: JSON.stringify({ ids }) })) as { items: CatalogItem[] };
}
