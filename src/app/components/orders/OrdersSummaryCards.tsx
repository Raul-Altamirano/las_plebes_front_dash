import { AlertTriangle } from "lucide-react";
import type { OrdersSummary } from "../../services/ordersApi";

const fmt = (n: number) =>
  new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" }).format(n);
const pedidos = (n: number) => `${n} ${n === 1 ? "pedido" : "pedidos"}`;

/** Totales de todos los pedidos que cumplen los filtros (los calcula el servidor). */
export function OrdersSummaryCards({ summary, loading, onOpenOrder }: {
  summary: OrdersSummary | null;
  loading: boolean;
  onOpenOrder: (id: string) => void;
}) {
  if (!summary) {
    // Sin resumen y sin cargar: la lambda todavía no lo manda. La lista sigue funcionando igual.
    if (!loading) return null;
    return (
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 animate-pulse">
        {[0, 1, 2, 3].map((i) => <div key={i} className="h-[92px] bg-gray-100 rounded-xl" />)}
      </div>
    );
  }

  const { collected, toCollect, discounts, pairs, avgTicket, mismatch } = summary;
  const cards = [
    { label: "Cobrado", value: fmt(collected.amount), note: pedidos(collected.orders), color: "text-green-700" },
    { label: "Por cobrar", value: fmt(toCollect.amount), note: pedidos(toCollect.orders), color: toCollect.amount > 0 ? "text-amber-700" : "text-gray-900" },
    { label: "Descuentos", value: fmt(discounts.amount), note: `en ${pedidos(discounts.orders)}`, color: "text-gray-900" },
    { label: "Pares vendidos", value: String(pairs), note: `promedio ${fmt(avgTicket)} por pedido`, color: "text-gray-900" },
  ];

  return (
    <div className={`space-y-3 transition-opacity ${loading ? "opacity-60" : ""}`}>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {cards.map((c) => (
          <div key={c.label} className="bg-white rounded-xl border border-gray-200 p-3 sm:p-4 shadow-sm min-w-0">
            <p className="text-sm text-gray-500">{c.label}</p>
            <p className={`text-lg sm:text-2xl font-semibold tabular-nums ${c.color}`}>{c.value}</p>
            <p className="text-xs text-gray-500 mt-0.5">{c.note}</p>
          </div>
        ))}
      </div>

      {mismatch.count > 0 && (
        <div className="flex items-start gap-2 p-3 bg-amber-50 border border-amber-200 rounded-lg text-sm text-amber-900">
          <AlertTriangle size={16} className="mt-0.5 flex-shrink-0" />
          <div>
            <p>
              {mismatch.count === 1 ? "1 pedido no cuadra" : `${mismatch.count} pedidos no cuadran`} con el precio de sus productos:
            </p>
            <ul className="mt-1 space-y-0.5">
              {mismatch.orders.map((o) => (
                <li key={o.id}>
                  <button type="button" onClick={() => onOpenOrder(o.id)} className="text-sm font-medium underline underline-offset-2 hover:text-amber-700">
                    {o.orderNumber}
                  </button>{" "}
                  {o.diff > 0 ? `su total es ${fmt(o.diff)} menor` : `su total es ${fmt(-o.diff)} mayor`}
                </li>
              ))}
            </ul>
            {mismatch.count > mismatch.orders.length && (
              <p className="mt-1 text-xs">Se muestran los {mismatch.orders.length} más recientes.</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
