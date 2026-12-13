// Planeación · Resurtido (backend: FUNL-SAAS-MANAGEMENT-ORDERS, /api/v1/planning/restock y /purchase-orders)

/** Una fila de "Armar pedido": producto + talla + color */
export interface RestockRow {
  key: string;
  productId: string;
  variantId: string | null;
  productName: string;
  productSku: string | null;
  productStatus: string | null;
  categoryId: string | null;
  supplierId: string | null;
  supplierName: string | null;
  sku: string | null;
  size: string | null;
  colorId: string | null;
  colorName: string | null;
  colorHex: string | null;
  thumbUrl: string | null;
  stock: number;
  cost: number | null;
  price: number | null;
  /** Piezas vendidas en los últimos `days` días (solo informativo) */
  sold: number;
  pendingRequests: number;
  requestFolios: string[];
  /** Piezas en la Caja (pedidos en armado / borradores) */
  inCart: number;
  inCartFolios: string[];
  /** Piezas ya pedidas al proveedor (pedido enviado) que aún no llegan */
  onOrder: number;
  onOrderFolios: string[];
}

export type POStatus = "DRAFT" | "SENT" | "PARTIAL" | "RECEIVED" | "CANCELLED";

export const PO_STATUS_LABEL: Record<POStatus, string> = {
  DRAFT: "Borrador",
  SENT: "Enviada",
  PARTIAL: "Recibida parcial",
  RECEIVED: "Recibida",
  CANCELLED: "Cancelada",
};

export const PO_STATUS_STYLE: Record<POStatus, string> = {
  DRAFT: "bg-gray-100 text-gray-700 border-gray-200",
  SENT: "bg-blue-50 text-blue-800 border-blue-200",
  PARTIAL: "bg-amber-50 text-amber-800 border-amber-200",
  RECEIVED: "bg-emerald-50 text-emerald-800 border-emerald-200",
  CANCELLED: "bg-red-50 text-red-700 border-red-200",
};

// Igual que la lambda (PO_TRANSITIONS)
export const PO_TRANSITIONS: Record<POStatus, POStatus[]> = {
  DRAFT: ["SENT", "CANCELLED"],
  SENT: ["DRAFT", "PARTIAL", "RECEIVED", "CANCELLED"],
  PARTIAL: ["PARTIAL", "RECEIVED", "CANCELLED"],
  RECEIVED: [],
  CANCELLED: [],
};
export const PO_OPEN: POStatus[] = ["DRAFT", "SENT", "PARTIAL"];
export const PO_EDITABLE_LINES: POStatus[] = ["DRAFT", "SENT"];

export interface POLine {
  lineId?: string;
  kind: "catalog" | "manual";
  productId?: string | null;
  variantId?: string | null;
  productName?: string | null;
  sku?: string | null;
  description?: string | null;
  size?: string | null;
  colorId?: string | null;
  colorName?: string | null;
  colorHex?: string | null;
  thumbUrl?: string | null;
  quantity: number;
  unitCost?: number | null;
  receivedQty?: number;
  requestFolios?: string[];
  note?: string | null;
}

export interface POStatusChange {
  from: POStatus | null;
  to: POStatus;
  at: string;
  byName?: string | null;
  reason?: string | null;
}

export type PaymentStatus = "UNPAID" | "PARTIAL" | "PAID";
export const PAYMENT_STATUS_LABEL: Record<PaymentStatus, string> = { UNPAID: "Sin pagar", PARTIAL: "Anticipo", PAID: "Pagado" };
export const PAYMENT_STATUS_STYLE: Record<PaymentStatus, string> = {
  UNPAID: "bg-white text-gray-600 border-gray-300",
  PARTIAL: "bg-violet-50 text-violet-800 border-violet-200",
  PAID: "bg-emerald-50 text-emerald-800 border-emerald-200",
};

export type PaymentMethod = "CASH" | "TRANSFER" | "CARD" | "OTHER";
export const PAYMENT_METHOD_LABEL: Record<PaymentMethod, string> = { CASH: "Efectivo", TRANSFER: "Transferencia", CARD: "Tarjeta", OTHER: "Otro" };

export interface POPayment {
  paymentId: string;
  amount: number;
  method: PaymentMethod;
  paidAt: string;
  note?: string | null;
  receipt?: { name: string; contentType: string; size: number } | null;
  createdBy?: { name?: string | null } | null;
  createdAt: string;
  voidedAt?: string | null;
  voidReason?: string | null;
}

/** Comprobante listo para mandar (base64) */
export interface ReceiptUpload { name: string; contentType: string; dataBase64: string }

export interface PurchaseOrder {
  id: string;
  folio: string;
  supplier: { id: string; name: string; phone?: string | null; contactName?: string | null };
  lines: POLine[];
  totals: { pieces: number; received: number; cost: number; linesWithoutCost: number };
  expectedDate?: string | null;
  notes?: string | null;
  status: POStatus;
  statusHistory: POStatusChange[];
  payments?: POPayment[];
  paidTotal?: number;
  /** Órdenes viejas no lo traen: se toma como Sin pagar */
  paymentStatus?: PaymentStatus;
  createdAt: string;
  updatedAt: string;
}

/** Línea que se manda al backend: de catálogo solo variante y cantidad; el resto sale del catálogo */
export type POLineInput =
  | { kind: "catalog"; lineId?: string; productId: string; variantId?: string | null; quantity: number; unitCost?: number | null; note?: string | null }
  | { kind: "manual"; lineId?: string; description: string; size?: string | null; colorId?: string | null; quantity: number; unitCost?: number | null; note?: string | null };

export const toLineInput = (l: POLine): POLineInput =>
  l.kind === "manual"
    ? { kind: "manual", lineId: l.lineId, description: l.description ?? "", size: l.size ?? null, colorId: l.colorId ?? null, quantity: l.quantity, unitCost: l.unitCost ?? null, note: l.note ?? null }
    : { kind: "catalog", lineId: l.lineId, productId: l.productId ?? "", variantId: l.variantId ?? null, quantity: l.quantity, unitCost: l.unitCost ?? null, note: l.note ?? null };

/** Texto para mandar la orden por WhatsApp */
export function poWhatsAppText(po: PurchaseOrder): string {
  const hello = po.supplier.contactName ? `Hola ${po.supplier.contactName}` : "Hola";
  const lines = po.lines.map((l) => {
    const name = l.kind === "manual" ? `Modelo nuevo: ${l.description}` : l.productName ?? l.sku ?? "Producto";
    const parts = [name, l.size && `talla ${l.size}`, l.colorName, l.kind === "catalog" && l.sku && `SKU ${l.sku}`].filter(Boolean);
    return `• ${parts.join(" · ")} — ${l.quantity} ${l.quantity === 1 ? "par" : "pares"}${l.note ? ` (${l.note})` : ""}`;
  });
  return [
    `${hello}, te hago un pedido (${po.folio}):`,
    "",
    ...lines,
    "",
    `Total: ${po.totals.pieces} ${po.totals.pieces === 1 ? "par" : "pares"}.`,
    po.notes ? `Notas: ${po.notes}` : null,
    "¡Gracias!",
  ].filter((x) => x !== null).join("\n");
}

/** Liga de WhatsApp con el texto (si el proveedor tiene teléfono). 10 dígitos → México (+52). */
export function whatsAppLink(phone: string | null | undefined, text: string): string | null {
  const digits = String(phone ?? "").replace(/\D/g, "");
  if (digits.length < 10) return null;
  const full = digits.length === 10 ? `52${digits}` : digits;
  return `https://wa.me/${full}?text=${encodeURIComponent(text)}`;
}

// ── La Caja (GET /restock/cart) ───────────────────────────────────────────────
export interface CartRequestRef { requestId: string; folio: string; customerName: string | null; quantity: number }

export interface CartLine {
  lineId: string;
  variantId: string | null;
  sku: string | null;
  size: string | null;
  colorName: string | null;
  colorHex: string | null;
  thumbUrl: string | null;
  quantity: number;
  unitCost: number | null;
  /** Parte de la línea que es de encargos (los más viejos primero) */
  requestQty: number;
  /** Lo demás: para la tienda */
  restockQty: number;
  requests: CartRequestRef[];
}

/** Una bota/artículo dentro del pedido de un proveedor */
export interface CartItem {
  key: string;
  kind: "catalog" | "manual";
  productId: string | null;
  productName: string | null;
  productSku: string | null;
  thumbUrl: string | null;
  quantity: number;
  requestQty: number;
  restockQty: number;
  lines: CartLine[];
}

/** Encargo pendiente que todavía no está en ningún pedido */
export interface CartPending {
  requestId: string;
  folio: string;
  customerName: string | null;
  note: string | null;
  quantity: number;
  productId: string;
  variantId: string | null;
  productName: string;
  productSku: string | null;
  size: string | null;
  colorName: string | null;
  colorHex: string | null;
  thumbUrl: string | null;
  stock: number | null;
  /** false: la talla/color que pidió no existe en el producto */
  canAdd: boolean;
  reason: string | null;
}

/** Encargo de un modelo que no está en el catálogo (o cuyo producto se borró) */
export interface CartUnlinked {
  requestId: string;
  folio: string;
  customerName: string | null;
  quantity: number;
  description: string | null;
  size: string | null;
  color: string | null;
  reason: "NOT_IN_CATALOG" | "PRODUCT_DELETED";
}

export interface CartTotals { pieces: number; requestPieces: number; restockPieces: number; pendingPieces: number; cost: number }

export interface CartBlock {
  supplier: { id: string; name: string; phone?: string | null; contactName?: string | null } | null;
  draft: PurchaseOrder | null;
  items: CartItem[];
  pending: CartPending[];
  totals: CartTotals;
}

export interface Cart {
  blocks: CartBlock[];
  noSupplier: CartPending[];
  unlinked: CartUnlinked[];
  totals: CartTotals & { unlinkedPieces: number; suppliers: number };
}
