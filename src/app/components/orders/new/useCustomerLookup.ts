// Clientas que ya han comprado, sacadas de los pedidos reales de la tienda
// (la sección Clientes todavía guarda en el navegador y trae personas de ejemplo).
import { useEffect, useState } from "react";
import { ordersApi, type OrderDTO } from "../../../services/ordersApi";
import { normalizeCatalogName as norm } from "../../../types/catalog";
import { useDebounce } from "../../../hooks/useDebounce";
import { isSizeName } from "./catalog";

export interface KnownCustomer {
  key: string;
  name: string;
  phone: string;
  email: string;
  orders: number;
  /** Hay más pedidos de los que se revisaron */
  more: boolean;
  /** Talla que más se lleva */
  size: string | null;
  sizeIsUsual: boolean;
}

export const digits = (s?: string | null) => (s ?? "").replace(/\D/g, "").slice(-10);
const LIMIT = 30;

export function groupCustomers(orders: OrderDTO[], more = false): KnownCustomer[] {
  const map = new Map<string, OrderDTO[]>();
  for (const o of orders) {
    const name = o.customer?.name?.trim();
    const phone = digits(o.customer?.phone);
    if (!name && !phone) continue;
    if (!phone && norm(name) === "venta de mostrador") continue;
    const key = phone || norm(name);
    map.set(key, [...(map.get(key) ?? []), o]);
  }
  return [...map.entries()].map(([key, list]) => {
    const real = list.filter((o) => !["DRAFT", "CANCELLED", "REFUNDED"].includes(o.status));
    const count = new Map<string, number>();
    real.forEach((o) => o.items.forEach((i) => {
      const s = i.optionsSnapshot?.size ?? i.size;
      if (isSizeName(s)) count.set(s!, (count.get(s!) ?? 0) + i.qty);
    }));
    const pairs = [...count.values()].reduce((a, b) => a + b, 0);
    const top = [...count.entries()].sort((a, b) => b[1] - a[1])[0];
    const pick = (f: (o: OrderDTO) => string | undefined) => list.map(f).find((x) => x?.trim())?.trim() ?? "";
    return {
      key,
      name: pick((o) => o.customer?.name),
      phone: pick((o) => o.customer?.phone),
      email: pick((o) => o.customer?.email),
      orders: real.length,
      more,
      size: top?.[0] ?? null,
      sizeIsUsual: !!top && top[1] >= 2 && top[1] / pairs > 0.5,
    };
  });
}

/** Busca con lo último que se escribió (WhatsApp o nombre). Si falla, simplemente no sugiere. */
export function useCustomerLookup(term: string) {
  const [found, setFound] = useState<KnownCustomer[]>([]);
  const phone = digits(term);
  const isPhone = phone.length >= 4 && !/[a-záéíóúñ]/i.test(term);
  // El servidor busca con expresión regular: solo letras, números y espacios
  const clean = isPhone ? phone : term.replace(/[^\p{L}\p{N} ]/gu, " ").replace(/\s+/g, " ").trim();
  const search = useDebounce(clean, 400);

  useEffect(() => {
    if (search.length < 3) { setFound([]); return; }
    let live = true;
    ordersApi.list({ search, limit: LIMIT })
      .then((r) => { if (live) setFound(groupCustomers(r.data, r.pagination.total > LIMIT)); })
      .catch(() => { if (live) setFound([]); });
    return () => { live = false; };
  }, [search]);
  return found;
}
