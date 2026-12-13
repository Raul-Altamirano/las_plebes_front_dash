// src/app/services/restockApi.ts — Planeación · Resurtido (gateway del dash, lambda de pedidos)
import { createApiClient } from "../../api/http";
import type { POLineInput, POStatus, PurchaseOrder, RestockRow } from "../types/restock";

const BASE_URL =
  (import.meta.env.VITE_ORDERS_API_BASE_URL as string | undefined) ??
  "https://8q4cr0oale.execute-api.us-east-1.amazonaws.com";
const apiFetch = createApiClient(BASE_URL);
const PO = "/api/v1/planning/purchase-orders";

const unwrap = <T,>(res: any): T => (res?.data ?? res) as T;

export interface RestockFilters {
  search?: string;
  supplierId?: string; // "none" = sin proveedor
  categoryId?: string;
  onlyOut?: boolean;
  withRequests?: boolean;
  page?: number;
  limit?: number;
}

export async function listRestockRows(f: RestockFilters = {}) {
  const q = new URLSearchParams();
  if (f.search) q.set("search", f.search);
  if (f.supplierId) q.set("supplierId", f.supplierId);
  if (f.categoryId) q.set("categoryId", f.categoryId);
  if (f.onlyOut) q.set("onlyOut", "true");
  if (f.withRequests) q.set("withRequests", "true");
  q.set("page", String(f.page ?? 1));
  q.set("limit", String(f.limit ?? 30));
  const res: any = await apiFetch(`/api/v1/planning/restock/rows?${q}`, { label: "restock.rows" });
  return {
    rows: (res?.data ?? []) as RestockRow[],
    days: Number(res?.days ?? 30),
    total: Number(res?.pagination?.total ?? 0),
    totalPages: Number(res?.pagination?.totalPages ?? 1),
  };
}

export async function listPurchaseOrders(params: { status?: string; supplierId?: string; search?: string } = {}) {
  const q = new URLSearchParams();
  if (params.status) q.set("status", params.status);
  if (params.supplierId) q.set("supplierId", params.supplierId);
  if (params.search) q.set("search", params.search);
  q.set("limit", "100");
  const res: any = await apiFetch(`${PO}?${q}`, { label: "po.list" });
  return { items: (res?.data ?? []) as PurchaseOrder[], total: Number(res?.pagination?.total ?? 0) };
}

export async function getPurchaseOrder(id: string) {
  return unwrap<PurchaseOrder>(await apiFetch(`${PO}/${id}`, { label: "po.get" }));
}

export async function addLinesToDraft(body: { supplierId: string; lines: POLineInput[] }) {
  const res: any = await apiFetch(`${PO}/add-lines`, { method: "POST", label: "po.addLines", body: JSON.stringify(body) });
  return { order: (res?.data ?? res) as PurchaseOrder, created: !!res?.created };
}

export async function updatePurchaseOrder(id: string, body: { supplierId?: string; lines?: POLineInput[]; notes?: string | null; expectedDate?: string | null }) {
  return unwrap<PurchaseOrder>(await apiFetch(`${PO}/${id}`, { method: "PUT", label: "po.update", body: JSON.stringify(body) }));
}

export async function changePurchaseOrderStatus(id: string, body: { status: POStatus; reason?: string; received?: { lineId: string; receivedQty: number }[] }) {
  return unwrap<PurchaseOrder>(await apiFetch(`${PO}/${id}/status`, { method: "PATCH", label: "po.status", body: JSON.stringify(body) }));
}
