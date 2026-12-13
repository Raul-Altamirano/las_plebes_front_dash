// src/app/services/planningApi.ts — Planeación · Encargos (gateway del dash, lambda de pedidos)
import { createApiClient } from "../../api/http";
import type { PlanningRequest, PlanningSummary, RequestBody, RequestStatus } from "../types/planning";

const BASE_URL =
  (import.meta.env.VITE_ORDERS_API_BASE_URL as string | undefined) ??
  "https://8q4cr0oale.execute-api.us-east-1.amazonaws.com";
const apiFetch = createApiClient(BASE_URL);
const BASE = "/api/v1/planning/requests";

const unwrap = <T,>(res: any): T => (res?.data ?? res) as T;

export async function listRequests(params: { status?: string; search?: string; page?: number; limit?: number } = {}) {
  const q = new URLSearchParams();
  if (params.status) q.set("status", params.status);
  if (params.search) q.set("search", params.search);
  q.set("page", String(params.page ?? 1));
  q.set("limit", String(params.limit ?? 100));
  const res = await apiFetch<{ data: PlanningRequest[]; pagination: { total: number } }>(`${BASE}?${q}`, { label: "planning.list" });
  return { items: (res as any)?.data ?? [], total: (res as any)?.pagination?.total ?? 0 };
}

export async function getSummary() {
  return unwrap<PlanningSummary>(await apiFetch(`${BASE}/summary`, { label: "planning.summary" }));
}

export async function getRequest(id: string) {
  return unwrap<PlanningRequest>(await apiFetch(`${BASE}/${id}`, { label: "planning.get" }));
}

export async function createRequest(body: RequestBody) {
  return unwrap<PlanningRequest>(await apiFetch(BASE, { method: "POST", label: "planning.create", body: JSON.stringify(body) }));
}

export async function updateRequest(id: string, body: Partial<RequestBody>) {
  return unwrap<PlanningRequest>(await apiFetch(`${BASE}/${id}`, { method: "PUT", label: "planning.update", body: JSON.stringify(body) }));
}

export async function changeRequestStatus(id: string, body: { status: RequestStatus; reason?: string; orderNumber?: string }) {
  return unwrap<PlanningRequest>(await apiFetch(`${BASE}/${id}/status`, { method: "PATCH", label: "planning.status", body: JSON.stringify(body) }));
}
