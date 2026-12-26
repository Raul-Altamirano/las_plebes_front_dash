// Pedido manual: lo que se va armando, sus totales y cómo se manda.
import { useCallback, useEffect, useMemo, useState } from "react";
import { getStore } from "../../../../api/store";
import type { CreateOrderBody, OrderStatus, PaymentMethod } from "../../../services/ordersApi";
import { parseMoney, type PickOption } from "./catalog";

export interface DraftLine {
  key: string;
  /** null: renglón escrito a mano */
  option: PickOption | null;
  name: string;
  qty: number;
  /** Tal como se escribe; se convierte al sumar */
  price: string;
}

export interface OrderDraft {
  lines: DraftLine[];
  phone: string;
  name: string;
  email: string;
  delivery: "store" | "ship";
  line1: string;
  city: string;
  cp: string;
  reference: string;
  shipping: string;
  discount: string;
  paid: boolean;
  method: PaymentMethod;
  notes: string;
  manualCount: number;
}

const EMPTY: OrderDraft = {
  lines: [], phone: "", name: "", email: "", delivery: "store", line1: "", city: "", cp: "", reference: "",
  shipping: "", discount: "", paid: false, method: "CASH", notes: "", manualCount: 0,
};

/** Nombre que se guarda si no se escribe cliente (el servidor pide uno) */
export const COUNTER_SALE = "Venta de mostrador";
export const MAX_MANUAL_QTY = 999;

// Solo en memoria: si se sale de la pantalla (o se regresa con un gesto) el pedido no se pierde.
// No se guarda en el navegador porque lleva datos de la clienta.
let kept: { owner: string; draft: OrderDraft } | null = null;

export const maxQty = (l: DraftLine) => (l.option ? l.option.stock : MAX_MANUAL_QTY);
export const linePrice = (l: DraftLine) => parseMoney(l.price) ?? 0;

export function totalsOf(d: OrderDraft) {
  const cents = (n: number) => Math.round(n * 100) / 100;
  const subtotal = cents(d.lines.reduce((s, l) => s + linePrice(l) * l.qty, 0));
  const shipping = d.delivery === "ship" ? parseMoney(d.shipping) ?? 0 : 0;
  const discount = parseMoney(d.discount) ?? 0;
  return { subtotal, shipping, discount, total: cents(Math.max(0, subtotal + shipping - discount)), pieces: d.lines.reduce((s, l) => s + l.qty, 0) };
}

export interface DraftProblems { product?: string; lines?: string; payment?: string }

/** Lo que falta para poder crear el pedido, por paso */
export function problemsOf(d: OrderDraft): DraftProblems {
  const t = totalsOf(d);
  const out: DraftProblems = {};
  if (d.lines.length === 0) out.product = "Agrega al menos un producto.";
  if (d.lines.some((l) => !l.option && !l.name.trim())) out.lines = "Escribe qué es el renglón hecho a mano.";
  else if (d.lines.some((l) => parseMoney(l.price) === null)) out.lines = "Hay un renglón sin precio.";
  if (t.discount > t.subtotal + t.shipping) out.payment = "El descuento es mayor que el pedido.";
  return out;
}

export function toOrderBody(d: OrderDraft, status: OrderStatus): CreateOrderBody {
  const t = totalsOf(d);
  const clean = (s: string) => s.trim() || undefined;
  const ship = d.delivery === "ship";
  // El servidor solo guarda el CP: la dirección va en las notas para que no se pierda
  const address = ship ? [clean(d.line1), clean(d.city), clean(d.cp) && `CP ${d.cp.trim()}`, clean(d.reference) && `Ref.: ${d.reference.trim()}`].filter(Boolean).join(", ") : "";
  return {
    customer: { name: clean(d.name) ?? COUNTER_SALE, phone: clean(d.phone), email: clean(d.email) },
    items: d.lines.map((l) => {
      const o = l.option;
      if (!o) return { nameSnapshot: l.name.trim(), qty: l.qty, unitPrice: linePrice(l) };
      return {
        productId: o.productId,
        variantId: o.variantId,
        skuSnapshot: o.sku,
        nameSnapshot: o.fullName,
        size: o.size,
        color: o.color,
        qty: l.qty,
        unitPrice: linePrice(l),
        unitCost: o.cost,
        optionsSnapshot: o.size || o.color ? { ...(o.size ? { size: o.size } : {}), ...(o.color ? { color: o.color } : {}) } : undefined,
      };
    }),
    status,
    paymentMethod: d.method,
    channel: "MANUAL",
    shipping: t.shipping,
    discountTotal: t.discount || undefined,
    notes: [clean(d.notes), address && `Enviar a: ${address}`].filter(Boolean).join("\n") || undefined,
    deliveryZip: ship ? clean(d.cp) : undefined,
  };
}

export function useOrderDraft(userId: string) {
  const owner = `${getStore().tenantId}:${userId}`;
  const [draft, setDraft] = useState<OrderDraft>(() => (kept?.owner === owner ? kept.draft : EMPTY));
  useEffect(() => { kept = { owner, draft }; }, [owner, draft]);

  const patch = useCallback((p: Partial<OrderDraft>) => setDraft((d) => ({ ...d, ...p })), []);
  const reset = useCallback(() => setDraft(EMPTY), []);

  /** Agrega una pieza. No pasa de la existencia. */
  const add = useCallback((option: PickOption) => setDraft((d) => {
    const had = d.lines.find((l) => l.key === option.key);
    if ((had?.qty ?? 0) >= option.stock) return d;
    return {
      ...d,
      lines: had
        ? d.lines.map((l) => (l.key === option.key ? { ...l, qty: l.qty + 1 } : l))
        : [...d.lines, { key: option.key, option, name: option.productName, qty: 1, price: option.price ? String(option.price) : "" }],
    };
  }), []);

  const addManual = useCallback(() => setDraft((d) => ({
    ...d, manualCount: d.manualCount + 1,
    lines: [...d.lines, { key: `manual-${d.manualCount}`, option: null, name: "", qty: 1, price: "" }],
  })), []);

  /** Con cantidad 0 el renglón se quita */
  const updateLine = useCallback((key: string, p: Partial<Pick<DraftLine, "name" | "qty" | "price">>) => setDraft((d) => ({
    ...d,
    lines: d.lines
      .map((l) => (l.key === key ? { ...l, ...p, qty: Math.min(p.qty ?? l.qty, maxQty(l)) } : l))
      .filter((l) => l.qty > 0),
  })), []);

  const totals = useMemo(() => totalsOf(draft), [draft]);
  const problems = useMemo(() => problemsOf(draft), [draft]);
  const qtyOf = useMemo(() => {
    const byKey = new Map(draft.lines.map((l) => [l.key, l.qty]));
    return (key: string) => byKey.get(key) ?? 0;
  }, [draft.lines]);

  return { draft, patch, reset, add, addManual, updateLine, totals, problems, qtyOf };
}
export type OrderDraftApi = ReturnType<typeof useOrderDraft>;
