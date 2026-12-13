// Planeación · Resurtido: armar pedidos a proveedores (con miniatura) y ver las órdenes de surtido.
// Sin mínimos de stock: las cantidades las decides tú. Lo vendido es solo de referencia.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { Loader2, Plus, Search, ShoppingCart } from "lucide-react";
import { useAuth } from "../store/AuthContext";
import { useToast } from "../store/ToastContext";
import { useCategoriesStore } from "../store/CategoryContext";
import { useEnsureLoaded } from "../hooks/useEnsureLoaded";
import { useDebounce } from "../hooks/useDebounce";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { PlanningTabs } from "../components/planning/PlanningTabs";
import { ColorDot, Thumb } from "../components/planning/Thumb";
import { SupplierSelect, selectCls, useSuppliers } from "../components/planning/CatalogPickers";
import * as api from "../services/restockApi";
import { PO_OPEN, PO_STATUS_LABEL, PO_STATUS_STYLE, type POStatus, type PurchaseOrder, type RestockRow } from "../types/restock";
import { dateShort, money } from "./PlanningPage";

export function POStatusPill({ status }: { status: POStatus }) {
  return <span className={`inline-block px-2 py-0.5 text-xs rounded-full border whitespace-nowrap ${PO_STATUS_STYLE[status]}`}>{PO_STATUS_LABEL[status]}</span>;
}

const errMsg = (e: unknown, fallback: string) => (e instanceof Error && e.message ? e.message : fallback);
const pares = (n: number) => `${n} ${n === 1 ? "par" : "pares"}`;
/** Cantidad con la que arranca una fila: lo que piden los encargos menos lo que ya está pedido */
const defaultQty = (r: RestockRow) => Math.max(0, r.pendingRequests - r.onOrder);

// ── Armar pedido ──────────────────────────────────────────────────────────────
function BuildOrder({ canManage, onAdded }: { canManage: boolean; onAdded: () => void }) {
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { categories, ensureLoaded: ensureCategories } = useCategoriesStore();
  useEnsureLoaded(ensureCategories);
  const suppliers = useSuppliers();

  const [search, setSearch] = useState("");
  const q = useDebounce(search, 350);
  const [supplierId, setSupplierId] = useState(params.get("supplier") ?? "");
  const [categoryId, setCategoryId] = useState("");
  const [onlyOut, setOnlyOut] = useState(false);
  const [withRequests, setWithRequests] = useState(false);

  const [rows, setRows] = useState<RestockRow[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [days, setDays] = useState(30);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Cantidades por fila (se conservan aunque cambies los filtros)
  const [qty, setQty] = useState<Record<string, number>>({});
  const [seen, setSeen] = useState<Record<string, RestockRow>>({});
  const [noSupplierTarget, setNoSupplierTarget] = useState<string | null>(null);
  const [adding, setAdding] = useState<string | null>(null);
  const reqId = useRef(0);

  const load = useCallback(async (pg: number) => {
    const my = ++reqId.current;
    setLoading(true); setError(null);
    try {
      const r = await api.listRestockRows({ search: q.trim() || undefined, supplierId: supplierId || undefined, categoryId: categoryId || undefined, onlyOut, withRequests, page: pg });
      if (my !== reqId.current) return;
      setRows((prev) => (pg === 1 ? r.rows : [...prev, ...r.rows]));
      setPage(pg); setTotalPages(r.totalPages); setTotal(r.total); setDays(r.days);
      setSeen((prev) => { const next = { ...prev }; r.rows.forEach((row) => { next[row.key] = row; }); return next; });
      setQty((prev) => {
        const next = { ...prev };
        r.rows.forEach((row) => { if (next[row.key] === undefined) next[row.key] = defaultQty(row); });
        return next;
      });
    } catch (e) {
      if (my === reqId.current) setError(errMsg(e, "No se pudo cargar el resurtido"));
    } finally {
      if (my === reqId.current) setLoading(false);
    }
  }, [q, supplierId, categoryId, onlyOut, withRequests]);

  useEffect(() => { void load(1); }, [load]);

  // Agrupado por producto para la tabla
  const groups = useMemo(() => {
    const out: { productId: string; rows: RestockRow[] }[] = [];
    for (const r of rows) {
      const g = out[out.length - 1];
      if (g && g.productId === r.productId) g.rows.push(r);
      else out.push({ productId: r.productId, rows: [r] });
    }
    return out;
  }, [rows]);

  // Lo elegido, agrupado por proveedor
  const picked = useMemo(() => {
    const bySupplier = new Map<string, { supplierId: string | null; name: string; rows: { row: RestockRow; qty: number }[]; pieces: number }>();
    for (const [key, n] of Object.entries(qty)) {
      const row = seen[key];
      if (!row || !n) continue;
      const id = row.supplierId ?? "none";
      const g = bySupplier.get(id) ?? { supplierId: row.supplierId, name: row.supplierName ?? "Sin proveedor", rows: [], pieces: 0 };
      g.rows.push({ row, qty: n });
      g.pieces += n;
      bySupplier.set(id, g);
    }
    return [...bySupplier.values()].sort((a, b) => (a.supplierId ? 0 : 1) - (b.supplierId ? 0 : 1) || a.name.localeCompare(b.name));
  }, [qty, seen]);
  const pickedPieces = picked.reduce((s, g) => s + g.pieces, 0);

  const setRowQty = (key: string, v: number) => setQty((p) => ({ ...p, [key]: Math.max(0, Math.min(999, Math.floor(v) || 0)) }));

  const addGroup = async (g: (typeof picked)[number]) => {
    const target = g.supplierId ?? noSupplierTarget;
    if (!target) { showToast("error", "Elige a qué proveedor mandar los productos sin proveedor"); return; }
    setAdding(g.supplierId ?? "none");
    try {
      const { order, created } = await api.addLinesToDraft({
        supplierId: target,
        lines: g.rows.map(({ row, qty: n }) => ({ kind: "catalog" as const, productId: row.productId, variantId: row.variantId, quantity: n })),
      });
      setQty((p) => { const next = { ...p }; g.rows.forEach(({ row }) => { next[row.key] = 0; }); return next; });
      showToast("success", `${pares(g.pieces)} agregados a ${order.folio}${created ? " (borrador nuevo)" : ""} · ${order.supplier.name}`);
      onAdded();
      void load(1);
    } catch (e) {
      showToast("error", `No se agregó: ${errMsg(e, "error desconocido")}`);
    } finally {
      setAdding(null);
    }
  };

  const clearAll = () => setQty((p) => Object.fromEntries(Object.keys(p).map((k) => [k, 0])));

  return (
    <div className="space-y-3 pb-28">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-gray-400 absolute left-2 top-2.5" />
          <Input className="pl-8" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar modelo o SKU…" />
        </div>
        <select className={`${selectCls} sm:w-48`} value={supplierId} onChange={(e) => setSupplierId(e.target.value)} aria-label="Proveedor">
          <option value="">Todos los proveedores</option>
          <option value="none">Sin proveedor</option>
          {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        <select className={`${selectCls} sm:w-44`} value={categoryId} onChange={(e) => setCategoryId(e.target.value)} aria-label="Categoría">
          <option value="">Todas las categorías</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <label className="flex items-center gap-1.5 text-sm text-gray-700"><input type="checkbox" checked={onlyOut} onChange={(e) => setOnlyOut(e.target.checked)} />Solo agotados</label>
        <label className="flex items-center gap-1.5 text-sm text-gray-700"><input type="checkbox" checked={withRequests} onChange={(e) => setWithRequests(e.target.checked)} />Solo con encargos</label>
      </div>
      <p className="text-xs text-gray-500">
        La cantidad arranca con lo que piden tus encargos (menos lo que ya pediste); cámbiala como quieras. “Vendido” es de los últimos {days} días y solo es de referencia.
      </p>

      {error && (
        <div className="flex items-center gap-3 text-sm text-red-700 bg-red-50 border border-red-200 rounded px-3 py-2">
          {error}
          <button type="button" onClick={() => void load(1)} className="underline font-medium">Reintentar</button>
        </div>
      )}

      <div className="bg-white border border-gray-200 rounded-lg overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-gray-500 text-xs">
            <tr>
              <th className="text-left px-3 py-2">Modelo</th>
              <th className="text-left px-3 py-2">Talla</th>
              <th className="text-left px-3 py-2">Color</th>
              <th className="text-right px-3 py-2">Stock</th>
              <th className="text-right px-3 py-2" title="Solo de referencia">Vendido {days} d</th>
              <th className="text-left px-3 py-2">Encargos</th>
              <th className="text-left px-3 py-2">Ya pedido</th>
              <th className="text-right px-3 py-2 w-28">Pedir</th>
            </tr>
          </thead>
          <tbody>
            {loading && rows.length === 0 && (
              <tr><td colSpan={8} className="px-3 py-8 text-center text-gray-500"><Loader2 className="w-4 h-4 animate-spin inline mr-2" />Cargando productos…</td></tr>
            )}
            {!loading && rows.length === 0 && !error && (
              <tr><td colSpan={8} className="px-3 py-8 text-center text-gray-400">No hay productos con estos filtros.</td></tr>
            )}
            {groups.map((g) => {
              const first = g.rows[0];
              return [
                <tr key={`${g.productId}-h`} className="bg-gray-50/70 border-t border-gray-200">
                  <td colSpan={8} className="px-3 py-2">
                    <div className="flex items-center gap-3">
                      <Thumb url={first.thumbUrl} alt={first.productName} size={40} />
                      <div className="min-w-0">
                        <Link to={`/products/${first.productId}/edit`} className="font-medium text-gray-900 hover:underline">{first.productName}</Link>
                        <div className="text-xs text-gray-500">
                          {first.productSku ?? "sin SKU"} · {first.supplierName ?? <span className="text-amber-700">sin proveedor</span>}
                        </div>
                      </div>
                    </div>
                  </td>
                </tr>,
                ...g.rows.map((r) => {
                  const n = qty[r.key] ?? 0;
                  return (
                    <tr key={r.key} className={`border-t border-gray-100 ${n > 0 ? "bg-blue-50/40" : ""}`}>
                      <td className="px-3 py-1.5">
                        <div className="flex items-center gap-2 pl-6">
                          <Thumb url={r.thumbUrl} alt={`${r.productName} ${r.colorName ?? ""}`} size={34} />
                          <span className="text-xs text-gray-500 font-mono">{r.sku ?? "—"}</span>
                        </div>
                      </td>
                      <td className="px-3 py-1.5 font-medium text-gray-900">{r.size ?? "—"}</td>
                      <td className="px-3 py-1.5"><ColorDot hex={r.colorHex} name={r.colorName} /></td>
                      <td className={`px-3 py-1.5 text-right font-medium ${r.stock <= 0 ? "text-red-600" : "text-gray-900"}`}>{r.stock}</td>
                      <td className="px-3 py-1.5 text-right text-gray-400">{r.sold || "—"}</td>
                      <td className="px-3 py-1.5">
                        {r.pendingRequests > 0
                          ? <span className="inline-block px-2 py-0.5 rounded-full text-xs bg-amber-50 text-amber-800 border border-amber-200" title={r.requestFolios.join(", ")}>{r.pendingRequests} en encargos</span>
                          : <span className="text-gray-300">—</span>}
                      </td>
                      <td className="px-3 py-1.5">
                        {r.onOrder > 0
                          ? <span className="inline-block px-2 py-0.5 rounded-full text-xs bg-blue-50 text-blue-800 border border-blue-200" title={r.onOrderFolios.join(", ")}>{r.onOrder} pedidos</span>
                          : <span className="text-gray-300">—</span>}
                      </td>
                      <td className="px-3 py-1.5 text-right">
                        <Input type="number" min={0} max={999} value={n} disabled={!canManage} aria-label={`Pedir ${r.productName} talla ${r.size ?? ""} ${r.colorName ?? ""}`}
                          className="w-20 ml-auto text-right" onChange={(e) => setRowQty(r.key, Number(e.target.value))} onFocus={(e) => e.target.select()} />
                      </td>
                    </tr>
                  );
                }),
              ];
            })}
          </tbody>
        </table>
      </div>
      {page < totalPages && (
        <div className="text-center">
          <Button variant="outline" onClick={() => void load(page + 1)} disabled={loading}>
            {loading ? <Loader2 className="w-4 h-4 animate-spin mr-1" /> : null}Cargar más productos ({Math.min(page * 30, total)} de {total})
          </Button>
        </div>
      )}

      {/* Lo elegido, listo para mandar a cada proveedor */}
      {canManage && pickedPieces > 0 && (
        <div className="fixed bottom-0 left-0 right-0 lg:left-64 z-30 bg-white border-t border-gray-200 shadow-[0_-4px_12px_rgba(0,0,0,0.06)] px-4 py-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-medium text-gray-900 inline-flex items-center gap-1.5 mr-2">
              <ShoppingCart className="w-4 h-4" />{pares(pickedPieces)}
            </span>
            {picked.map((g) => (
              <div key={g.supplierId ?? "none"} className="flex items-center gap-1.5">
                {!g.supplierId && (
                  <SupplierSelect value={noSupplierTarget} onChange={setNoSupplierTarget} placeholder="Sin proveedor → elige…" className={`${selectCls} w-48`} />
                )}
                <Button size="sm" onClick={() => void addGroup(g)} disabled={adding !== null || (!g.supplierId && !noSupplierTarget)}>
                  {adding === (g.supplierId ?? "none") ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                  Agregar a orden de {g.supplierId ? g.name : suppliers.find((s) => s.id === noSupplierTarget)?.name ?? "…"} ({g.pieces})
                </Button>
              </div>
            ))}
            <button type="button" onClick={clearAll} className="ml-auto text-xs text-gray-500 underline">Poner todo en 0</button>
            <button type="button" onClick={() => navigate("/planning/restock?view=orders")} className="text-xs text-blue-600 underline">Ver órdenes</button>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Órdenes de surtido ────────────────────────────────────────────────────────
type OrdersFilter = "OPEN" | POStatus | "ALL";

function OrdersList({ canManage, version }: { canManage: boolean; version: number }) {
  const navigate = useNavigate();
  const [orders, setOrders] = useState<PurchaseOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<OrdersFilter>("OPEN");
  const [search, setSearch] = useState("");

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try { setOrders((await api.listPurchaseOrders()).items); }
    catch (e) { setError(errMsg(e, "No se pudieron cargar las órdenes")); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load, version]);

  const visible = useMemo(() => {
    const s = search.trim().toLowerCase();
    return orders.filter((o) => {
      const ok = filter === "ALL" ? true : filter === "OPEN" ? PO_OPEN.includes(o.status) : o.status === filter;
      if (!ok) return false;
      if (!s) return true;
      return [o.folio, o.supplier.name, ...o.lines.map((l) => l.productName ?? l.description ?? "")].some((t) => String(t).toLowerCase().includes(s));
    });
  }, [orders, filter, search]);

  const count = (st: POStatus) => orders.filter((o) => o.status === st).length;
  const chips: { key: OrdersFilter; label: string; n?: number }[] = [
    { key: "OPEN", label: "Abiertas", n: PO_OPEN.reduce((a, s) => a + count(s), 0) },
    { key: "DRAFT", label: "Borradores", n: count("DRAFT") },
    { key: "SENT", label: "Enviadas", n: count("SENT") },
    { key: "PARTIAL", label: "Parciales", n: count("PARTIAL") },
    { key: "RECEIVED", label: "Recibidas", n: count("RECEIVED") },
    { key: "CANCELLED", label: "Canceladas", n: count("CANCELLED") },
    { key: "ALL", label: "Todas" },
  ];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        {chips.map((c) => (
          <button key={c.key} type="button" onClick={() => setFilter(c.key)}
            className={`px-3 py-1 rounded-full text-xs font-medium border ${filter === c.key ? "bg-gray-900 text-white border-gray-900" : "bg-white text-gray-600 border-gray-300 hover:border-gray-400"}`}>
            {c.label}{c.n !== undefined ? ` (${c.n})` : ""}
          </button>
        ))}
        <div className="relative ml-auto w-full sm:w-64">
          <Search className="w-4 h-4 text-gray-400 absolute left-2 top-2.5" />
          <Input className="pl-8" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar folio, proveedor, modelo…" />
        </div>
        {canManage && <Button variant="outline" onClick={() => navigate("/planning/purchase-orders/new")}><Plus className="w-4 h-4 mr-1" />Orden de modelos nuevos</Button>}
      </div>
      {error && (
        <div className="flex items-center gap-3 text-sm text-red-700 bg-red-50 border border-red-200 rounded px-3 py-2">
          {error}<button type="button" onClick={() => void load()} className="underline font-medium">Reintentar</button>
        </div>
      )}
      <div className="bg-white border border-gray-200 rounded-lg overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-gray-500 text-xs">
            <tr>
              <th className="text-left px-3 py-2">Folio</th>
              <th className="text-left px-3 py-2">Proveedor</th>
              <th className="text-left px-3 py-2">Qué lleva</th>
              <th className="text-right px-3 py-2">Pares</th>
              <th className="text-right px-3 py-2">Costo</th>
              <th className="text-left px-3 py-2">Estado</th>
              <th className="text-left px-3 py-2">Creada</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {loading && orders.length === 0 && <tr><td colSpan={7} className="px-3 py-6 text-center text-gray-500">Cargando órdenes…</td></tr>}
            {!loading && visible.length === 0 && <tr><td colSpan={7} className="px-3 py-6 text-center text-gray-400">No hay órdenes {filter === "ALL" ? "" : "con este filtro"}. Ármalas en “Armar pedido”.</td></tr>}
            {visible.map((o) => (
              <tr key={o.id} className="hover:bg-gray-50 cursor-pointer" onClick={() => navigate(`/planning/purchase-orders/${o.id}`)}>
                <td className="px-3 py-2 font-medium text-gray-900 whitespace-nowrap">
                  <Link to={`/planning/purchase-orders/${o.id}`} onClick={(e) => e.stopPropagation()}>{o.folio}</Link>
                </td>
                <td className="px-3 py-2">{o.supplier.name}</td>
                <td className="px-3 py-2">
                  <div className="flex items-center gap-1">
                    {o.lines.slice(0, 5).map((l, i) => <Thumb key={l.lineId ?? i} url={l.thumbUrl} alt={l.productName ?? l.description ?? ""} size={28} />)}
                    {o.lines.length > 5 && <span className="text-xs text-gray-400 ml-1">+{o.lines.length - 5}</span>}
                  </div>
                </td>
                <td className="px-3 py-2 text-right">
                  {o.totals.pieces}
                  {o.totals.received > 0 && o.status !== "RECEIVED" && <span className="block text-xs text-gray-500">llegaron {o.totals.received}</span>}
                </td>
                <td className="px-3 py-2 text-right">{money(o.totals.cost)}</td>
                <td className="px-3 py-2"><POStatusPill status={o.status} /></td>
                <td className="px-3 py-2 whitespace-nowrap">{dateShort(o.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function RestockPage() {
  const [params, setParams] = useSearchParams();
  const view = params.get("view") === "orders" ? "orders" : "build";
  const { hasPermission } = useAuth();
  const canManage = hasPermission("planning:manage");
  const [version, setVersion] = useState(0);

  const setView = (v: "build" | "orders") => {
    const next = new URLSearchParams(params);
    if (v === "orders") next.set("view", "orders"); else next.delete("view");
    setParams(next, { replace: true });
  };
  const sub = (active: boolean) =>
    `px-3 py-1.5 text-sm rounded-md ${active ? "bg-white shadow-sm font-medium text-gray-900" : "text-gray-600 hover:text-gray-900"}`;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold text-gray-900">Planeación</h1>
        <p className="text-sm text-gray-500">Resurtido: arma tus pedidos a proveedores viendo cada modelo con su foto.</p>
      </div>
      <PlanningTabs />
      <div className="inline-flex bg-gray-100 rounded-lg p-1 gap-1">
        <button type="button" className={sub(view === "build")} onClick={() => setView("build")}>Armar pedido</button>
        <button type="button" className={sub(view === "orders")} onClick={() => setView("orders")}>Órdenes de surtido</button>
      </div>
      {view === "build"
        ? <BuildOrder canManage={canManage} onAdded={() => setVersion((v) => v + 1)} />
        : <OrdersList canManage={canManage} version={version} />}
    </div>
  );
}
