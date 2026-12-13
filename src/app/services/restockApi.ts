// src/app/services/restockApi.ts — Planeación · Resurtido (gateway del dash, lambda de pedidos)
import { createApiClient } from "../../api/http";
import type { Cart, PaymentMethod, POLineInput, POStatus, PurchaseOrder, ReceiptUpload, RestockRow } from "../types/restock";

const BASE_URL =
  (import.meta.env.VITE_ORDERS_API_BASE_URL as string | undefined) ??
  "https://8q4cr0oale.execute-api.us-east-1.amazonaws.com";
const apiFetch = createApiClient(BASE_URL);
const PO = "/api/v1/planning/purchase-orders";

const unwrap = <T,>(res: any): T => (res?.data ?? res) as T;

/** El cliente HTTP lanza objetos { status, message } (no Error): se toma el mensaje de cualquiera de los dos */
export function errorMessage(e: unknown, fallback: string): string {
  const m = (e as { message?: unknown } | null)?.message;
  return typeof m === "string" && m.trim() ? m : fallback;
}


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

/** `updatedAt`: el que tenías en pantalla; si alguien más cambió la orden, responde 409 */
export async function updatePurchaseOrder(id: string, body: { supplierId?: string; lines?: POLineInput[]; notes?: string | null; expectedDate?: string | null; updatedAt?: string }) {
  return unwrap<PurchaseOrder>(await apiFetch(`${PO}/${id}`, { method: "PUT", label: "po.update", body: JSON.stringify(body) }));
}

export async function changePurchaseOrderStatus(id: string, body: { status: POStatus; reason?: string; received?: { lineId: string; receivedQty: number }[] }) {
  const res: any = await apiFetch(`${PO}/${id}/status`, { method: "PATCH", label: "po.status", body: JSON.stringify(body) });
  return { order: (res?.data ?? res) as PurchaseOrder, requestsMoved: (res?.requestsMoved ?? []) as string[] };
}

export async function addPayment(id: string, body: { amount: number; method: PaymentMethod; paidAt?: string; note?: string | null; receipt?: ReceiptUpload | null }) {
  return unwrap<PurchaseOrder>(await apiFetch(`${PO}/${id}/payments`, { method: "POST", label: "po.payment", body: JSON.stringify(body) }));
}

export async function voidPayment(id: string, paymentId: string, reason: string) {
  return unwrap<PurchaseOrder>(await apiFetch(`${PO}/${id}/payments/${paymentId}/void`, { method: "POST", label: "po.paymentVoid", body: JSON.stringify({ reason }) }));
}

export async function getReceipt(id: string, paymentId: string) {
  return unwrap<ReceiptUpload>(await apiFetch(`${PO}/${id}/payments/${paymentId}/receipt`, { label: "po.receipt" }));
}

// ── Comprobantes ──────────────────────────────────────────────────────────────
const MAX_RECEIPT = 4 * 1024 * 1024;
const readAsDataUrl = (blob: Blob) => new Promise<string>((ok, fail) => {
  const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = () => fail(r.error); r.readAsDataURL(blob);
});

/** Prepara el comprobante: las fotos se reducen (1600 px, JPG) para que pesen poco; PDF tal cual (máx. 4 MB) */
export async function fileToReceipt(file: File): Promise<ReceiptUpload> {
  const isImage = /^image\/(jpeg|png|webp)$/.test(file.type);
  if (isImage) {
    try {
      const bmp = await createImageBitmap(file);
      const scale = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(bmp.width * scale); canvas.height = Math.round(bmp.height * scale);
      canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, "image/jpeg", 0.82));
      if (blob) {
        const name = file.name.replace(/\.[^.]+$/, "") + ".jpg";
        return { name, contentType: "image/jpeg", dataBase64: (await readAsDataUrl(blob)).split(",")[1] };
      }
    } catch { /* si no se puede reducir, va el original */ }
  }
  const okType = isImage || file.type === "application/pdf" || /heic/i.test(file.type) || /\.heic$/i.test(file.name);
  if (!okType) throw new Error("El comprobante debe ser foto (JPG, PNG, WEBP, HEIC) o PDF");
  if (file.size > MAX_RECEIPT) throw new Error("El comprobante es muy pesado (máximo 4 MB)");
  return { name: file.name, contentType: file.type || "image/heic", dataBase64: (await readAsDataUrl(file)).split(",")[1] };
}

/** Abre el comprobante en otra pestaña (se pide a la lambda; no hay liga pública) */
export async function openReceipt(id: string, paymentId: string) {
  const win = window.open("", "_blank");
  try {
    const r = await getReceipt(id, paymentId);
    const bytes = Uint8Array.from(atob(r.dataBase64), (c) => c.charCodeAt(0));
    const url = URL.createObjectURL(new Blob([bytes], { type: r.contentType }));
    if (win) win.location.href = url; else window.open(url, "_blank");
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  } catch (e) {
    win?.close();
    throw e;
  }
}

// ── La Caja y el PDF para proveedores ─────────────────────────────────────────
export async function getCart() {
  return unwrap<Cart>(await apiFetch(`/api/v1/planning/restock/cart`, { label: "restock.cart" }));
}

/** PDF para el proveedor (sin costos ni marcas). Regresa un Blob listo para ver o descargar. */
export async function getPurchaseOrderPdf(id: string) {
  const r = unwrap<{ name: string; contentType: string; dataBase64: string }>(await apiFetch(`${PO}/${id}/pdf`, { label: "po.pdf" }));
  const bytes = Uint8Array.from(atob(r.dataBase64), (c) => c.charCodeAt(0));
  return { name: r.name, blob: new Blob([bytes], { type: "application/pdf" }) };
}

export function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
