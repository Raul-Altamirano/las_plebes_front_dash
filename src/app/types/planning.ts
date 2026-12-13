// Planeación · Encargos (backend: FUNL-SAAS-MANAGEMENT-ORDERS, /api/v1/planning/requests)
export type RequestStatus = "PENDING" | "IN_RESTOCK" | "ARRIVED" | "PURCHASED" | "CANCELLED";

export const REQUEST_STATUS_LABEL: Record<RequestStatus, string> = {
  PENDING: "Pendiente",
  IN_RESTOCK: "En resurtido",
  ARRIVED: "Llegó",
  PURCHASED: "Comprado",
  CANCELLED: "Cancelado",
};

export const REQUEST_STATUS_STYLE: Record<RequestStatus, string> = {
  PENDING: "bg-amber-50 text-amber-800 border-amber-200",
  IN_RESTOCK: "bg-blue-50 text-blue-800 border-blue-200",
  ARRIVED: "bg-emerald-50 text-emerald-800 border-emerald-200",
  PURCHASED: "bg-gray-100 text-gray-700 border-gray-200",
  CANCELLED: "bg-red-50 text-red-700 border-red-200",
};

// Igual que en la lambda (REQUEST_TRANSITIONS)
// Igual que la lambda. PENDING → IN_RESTOCK ya no es a mano: pasa solo al terminar el pedido en la Caja.
export const REQUEST_TRANSITIONS: Record<RequestStatus, RequestStatus[]> = {
  PENDING: ["ARRIVED", "CANCELLED"],
  IN_RESTOCK: ["PENDING", "ARRIVED", "CANCELLED"],
  ARRIVED: ["PURCHASED", "IN_RESTOCK", "CANCELLED"],
  PURCHASED: [],
  CANCELLED: [],
};

export const EDITABLE_LINE_STATUSES: RequestStatus[] = ["PENDING", "IN_RESTOCK"];

export type DepositMethod = "CASH" | "TRANSFER" | "CARD" | "OTHER";
export const DEPOSIT_METHOD_LABEL: Record<DepositMethod, string> = {
  CASH: "Efectivo",
  TRANSFER: "Transferencia",
  CARD: "Tarjeta",
  OTHER: "Otro",
};

export interface RequestLine {
  lineId?: string;
  kind: "catalog" | "manual";
  productId?: string | null;
  productName?: string | null;
  sku?: string | null;
  variantId?: string | null;
  description?: string | null;
  size?: string | null;
  color?: string | null;
  colorId?: string | null;
  quantity: number;
  note?: string | null;
}

export interface RequestDeposit {
  amount: number;
  method: DepositMethod;
  paidAt?: string;
  note?: string | null;
}

export interface StatusChange {
  from: RequestStatus | null;
  to: RequestStatus;
  at: string;
  byUser?: string | null;
  byName?: string | null;
  reason?: string | null;
}

export interface PlanningRequest {
  id: string;
  folio: string;
  customer: { name: string; phone?: string | null; customerId?: string | null };
  lines: RequestLine[];
  deposit?: RequestDeposit | null;
  dueDate?: string | null;
  notes?: string | null;
  status: RequestStatus;
  statusHistory: StatusChange[];
  orderNumber?: string | null;
  /** Pedido al proveedor en el que va (lo pone "Terminar pedido") */
  purchaseOrderFolio?: string | null;
  /** Pedidos en armado (la Caja) donde ya está este encargo Pendiente */
  inCart?: { folio: string; purchaseOrderId: string; supplierName: string | null; quantity: number }[];
  createdAt: string;
  updatedAt: string;
}

export interface DemandRow {
  kind: "catalog" | "manual";
  productId: string | null;
  productName: string | null;
  description: string | null;
  sku: string | null;
  size: string | null;
  color: string | null;
  quantity: number;
  requests: string[];
}

export interface PlanningSummary {
  byStatus: Record<RequestStatus, number>;
  demand: DemandRow[];
}

export type RequestBody = {
  customer: { name: string; phone?: string | null };
  lines: RequestLine[];
  deposit?: { amount: number; method: DepositMethod; paidAt?: string; note?: string | null } | null;
  dueDate?: string | null;
  notes?: string | null;
};
