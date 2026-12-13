// Planeación: encargos de clientas (pestaña principal). El resurtido está en RestockPage.
import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router";
import { Plus, Search } from "lucide-react";
import { usePlanning } from "../store/PlanningContext";
import { useAuth } from "../store/AuthContext";
import { useEnsureLoaded } from "../hooks/useEnsureLoaded";
import { RefreshButton } from "../components/RefreshButton";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { PlanningTabs } from "../components/planning/PlanningTabs";
import {
  REQUEST_STATUS_LABEL, REQUEST_STATUS_STYLE, type PlanningRequest, type RequestLine, type RequestStatus,
} from "../types/planning";

const ACTIVE: RequestStatus[] = ["PENDING", "IN_RESTOCK", "ARRIVED"];
type Filter = "ACTIVE" | RequestStatus | "ALL";

export const lineLabel = (l: RequestLine) =>
  [l.kind === "manual" ? `✍️ ${l.description}` : l.productName ?? l.sku ?? "Producto", l.size && `talla ${l.size}`, l.color]
    .filter(Boolean).join(" · ") + (l.quantity > 1 ? ` ×${l.quantity}` : "");

export const money = (n?: number | null) =>
  n == null ? "—" : n.toLocaleString("es-MX", { style: "currency", currency: "MXN", maximumFractionDigits: 0 });

export const dateShort = (d?: string | null) =>
  d ? new Date(d).toLocaleDateString("es-MX", { day: "numeric", month: "short", timeZone: "UTC" }) : "—";

/** Dónde va el encargo: en la Caja (pedido en armado) o ya en un pedido enviado */
export function WhereTag({ req, withLink = false }: { req: PlanningRequest; withLink?: boolean }) {
  if (req.status === "PENDING" && (req.inCart ?? []).length > 0) {
    return (
      <span className="flex flex-wrap gap-1">
        {req.inCart!.map((c) => {
          const label = `🧺 En la Caja · ${c.folio}${c.supplierName ? ` · ${c.supplierName}` : ""}`;
          const cls = "inline-block px-2 py-0.5 text-xs rounded-full border bg-emerald-50 text-emerald-800 border-emerald-200";
          return withLink
            ? <Link key={c.folio} to={`/planning/purchase-orders/${c.purchaseOrderId}`} onClick={(e) => e.stopPropagation()} className={`${cls} hover:underline`}>{label}</Link>
            : <span key={c.folio} className={cls}>{label}</span>;
        })}
      </span>
    );
  }
  if (req.status === "IN_RESTOCK" && req.purchaseOrderFolio) {
    return <span className="inline-block px-2 py-0.5 text-xs rounded-full border bg-white text-blue-800 border-blue-200">Pedido {req.purchaseOrderFolio}</span>;
  }
  return null;
}

export function StatusPill({ status }: { status: RequestStatus }) {
  return <span className={`inline-block px-2 py-0.5 text-xs rounded-full border ${REQUEST_STATUS_STYLE[status]}`}>{REQUEST_STATUS_LABEL[status]}</span>;
}

export default function PlanningPage() {
  const navigate = useNavigate();
  const { requests, summary, status, error, lastFetch, refresh, ensureLoaded } = usePlanning();
  const { hasPermission } = useAuth();
  useEnsureLoaded(ensureLoaded);
  const canManage = hasPermission("planning:manage");

  const [filter, setFilter] = useState<Filter>("ACTIVE");
  const [search, setSearch] = useState("");

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return requests.filter((r: PlanningRequest) => {
      const okStatus = filter === "ALL" ? true : filter === "ACTIVE" ? ACTIVE.includes(r.status) : r.status === filter;
      if (!okStatus) return false;
      if (!q) return true;
      return [r.folio, r.customer.name, r.customer.phone, ...r.lines.map(lineLabel)]
        .filter(Boolean).some((t) => String(t).toLowerCase().includes(q));
    });
  }, [requests, filter, search]);

  const count = (s: RequestStatus) => summary?.byStatus?.[s] ?? requests.filter((r) => r.status === s).length;
  const chips: { key: Filter; label: string; n?: number }[] = [
    { key: "ACTIVE", label: "Activos", n: ACTIVE.reduce((a, s) => a + count(s), 0) },
    { key: "PENDING", label: "Pendientes", n: count("PENDING") },
    { key: "IN_RESTOCK", label: "En resurtido", n: count("IN_RESTOCK") },
    { key: "ARRIVED", label: "Llegó", n: count("ARRIVED") },
    { key: "PURCHASED", label: "Comprados", n: count("PURCHASED") },
    { key: "CANCELLED", label: "Cancelados", n: count("CANCELLED") },
    { key: "ALL", label: "Todos" },
  ];

  const topDemand = (summary?.demand ?? []).slice(0, 10);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Planeación</h1>
          <p className="text-sm text-gray-500">Encargos de clientas que esperan un modelo, talla o color que no hay en stock.</p>
        </div>
        <div className="flex items-center gap-2">
          <RefreshButton status={status} lastFetch={lastFetch} onRefresh={refresh} />
          {canManage && <Button onClick={() => navigate("/planning/requests/new")}><Plus className="w-4 h-4 mr-1" />Nuevo encargo</Button>}
        </div>
      </div>

      <PlanningTabs />

      {status === "error" && (
        <div className="flex items-center gap-3 text-sm text-red-700 bg-red-50 border border-red-200 rounded px-3 py-2">
          {error ?? "No se pudieron cargar los encargos."}
          <button type="button" onClick={() => void refresh()} className="underline font-medium">Reintentar</button>
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-[1fr_320px] gap-5">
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
              <Input className="pl-8" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar clienta, folio, modelo…" />
            </div>
          </div>

          <div className="bg-white border border-gray-200 rounded-lg overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-gray-500 text-xs">
                <tr>
                  <th className="text-left px-3 py-2">Folio</th>
                  <th className="text-left px-3 py-2">Clienta</th>
                  <th className="text-left px-3 py-2">Qué pide</th>
                  <th className="text-left px-3 py-2">Estado</th>
                  <th className="text-right px-3 py-2">Anticipo</th>
                  <th className="text-left px-3 py-2">Compromiso</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {status === "loading" && requests.length === 0 && (
                  <tr><td colSpan={6} className="px-3 py-6 text-center text-gray-500">Cargando encargos…</td></tr>
                )}
                {status !== "loading" && visible.length === 0 && (
                  <tr><td colSpan={6} className="px-3 py-6 text-center text-gray-400">No hay encargos {filter === "ALL" ? "" : "con este filtro"}.</td></tr>
                )}
                {visible.map((r) => (
                  <tr key={r.id} className="hover:bg-gray-50 cursor-pointer" onClick={() => navigate(`/planning/requests/${r.id}`)}>
                    <td className="px-3 py-2 font-medium text-gray-900 whitespace-nowrap">
                      <Link to={`/planning/requests/${r.id}`} onClick={(e) => e.stopPropagation()}>{r.folio}</Link>
                    </td>
                    <td className="px-3 py-2">
                      <div className="text-gray-900">{r.customer.name}</div>
                      {r.customer.phone && <div className="text-xs text-gray-500">{r.customer.phone}</div>}
                    </td>
                    <td className="px-3 py-2 text-gray-700">
                      {lineLabel(r.lines[0])}
                      {r.lines.length > 1 && <span className="text-xs text-gray-400"> +{r.lines.length - 1} más</span>}
                    </td>
                    <td className="px-3 py-2"><div className="flex flex-col items-start gap-1"><StatusPill status={r.status} /><WhereTag req={r} /></div></td>
                    <td className="px-3 py-2 text-right">{r.deposit ? money(r.deposit.amount) : "—"}</td>
                    <td className="px-3 py-2 whitespace-nowrap">{dateShort(r.dueDate)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Lo más pedido: base para el resurtido */}
        <aside className="bg-white border border-gray-200 rounded-lg p-4 h-fit">
          <p className="text-sm font-semibold text-gray-900">Lo más pedido</p>
          <p className="text-xs text-gray-500 mb-3">Piezas en encargos Pendientes y En resurtido.</p>
          {topDemand.length === 0 ? (
            <p className="text-sm text-gray-400">Sin encargos activos.</p>
          ) : (
            <ul className="space-y-2">
              {topDemand.map((d, i) => (
                <li key={i} className="flex items-start justify-between gap-2 text-sm">
                  <span className="text-gray-700">
                    {d.kind === "manual" ? `✍️ ${d.description}` : d.productName ?? d.sku ?? "Producto"}
                    <span className="block text-xs text-gray-500">{[d.size && `talla ${d.size}`, d.color].filter(Boolean).join(" · ") || "sin talla/color"}</span>
                  </span>
                  <span className="font-semibold text-gray-900 whitespace-nowrap">{d.quantity} pz</span>
                </li>
              ))}
            </ul>
          )}
        </aside>
      </div>
    </div>
  );
}
