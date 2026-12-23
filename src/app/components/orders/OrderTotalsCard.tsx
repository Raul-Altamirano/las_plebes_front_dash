import { useState, type FormEvent } from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";
import { useOrders } from "../../store/OrdersContext";
import type { OrderDTO, OrderStatus, UpdateDiscountBody } from "../../services/ordersApi";

const fmt = (n: number) =>
  new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" }).format(n);
const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString("es-MX", { day: "numeric", month: "short", year: "numeric" });

// Mismas reglas que la lambda: solo se cambia el total de lo que no se ha cobrado
const UNPAID: OrderStatus[] = ["DRAFT", "PENDING_CONTACT", "PLACED", "HOLD_REVIEW"];
const EXCLUDED: OrderStatus[] = ["DRAFT", "CANCELLED", "REFUNDED"];

export function OrderTotalsCard({ order, canEdit, onUpdated }: {
  order: OrderDTO;
  canEdit: boolean;
  onUpdated: (o: OrderDTO) => void;
}) {
  const { updateDiscount } = useOrders();
  const [editing, setEditing] = useState(false);
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const subtotal = Number(order.subtotal) || 0;
  const discount = Number(order.discountTotal) || 0;
  const shipping = Number(order.shipping) || 0;
  const total = Number(order.total) || 0;
  const diff = EXCLUDED.includes(order.status) ? 0 : Number(order.totalDiff) || 0;
  // `totalDiff` solo lo manda la lambda nueva; sin ella no hay ruta para guardar
  const supported = order.totalDiff !== undefined;
  const canAdjust = canEdit && supported && diff <= 0 && subtotal > 0 && UNPAID.includes(order.status);

  const next = Number(amount);
  const validAmount = amount.trim() !== "" && Number.isFinite(next) && next >= 0 && next <= subtotal;

  const save = async (body: UpdateDiscountBody) => {
    setSaving(true);
    setError(null);
    try {
      onUpdated(await updateDiscount(order.id, body));
      setEditing(false);
      setReason("");
    } catch (err: any) {
      setError(err?.message ?? "No se pudo guardar el descuento");
    } finally {
      setSaving(false);
    }
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!validAmount) return setError(`Escribe un descuento entre $0 y ${fmt(subtotal)}.`);
    if (!reason.trim()) return setError("Escribe el motivo del descuento.");
    void save({ mode: "set", discountTotal: next, reason: reason.trim() });
  };

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm">
      <div className="space-y-2">
        <Row label="Subtotal" value={fmt(subtotal)} />
        {discount > 0 && <Row label="Descuento" value={`− ${fmt(discount)}`} color="text-green-700" />}
        {diff > 0 && <Row label="Descuento sin registrar" value={`− ${fmt(diff)}`} color="text-amber-700" />}
        <Row label="Envío" value={shipping > 0 ? fmt(shipping) : "Gratis"} />
        <div className="flex justify-between text-base font-bold pt-2 border-t border-gray-200">
          <span>Total</span>
          <span className="text-gray-900">{fmt(total)}</span>
        </div>
      </div>

      {diff > 0 && (
        <div className="mt-4 p-3 bg-amber-50 border border-amber-200 rounded-lg text-sm text-amber-900">
          <p className="flex items-start gap-2">
            <AlertTriangle size={16} className="mt-0.5 flex-shrink-0" />
            El total es {fmt(diff)} menor que sus productos y no hay un descuento anotado.
          </p>
          {canEdit && (
            <>
              <button
                type="button"
                disabled={saving}
                onClick={() => void save({ mode: "register", amount: diff })}
                className="mt-2 px-3 py-2 bg-white border border-amber-300 rounded-lg text-sm font-medium hover:bg-amber-100 transition disabled:opacity-50"
              >
                {saving ? "Guardando…" : `Registrar descuento de ${fmt(diff)}`}
              </button>
              <p className="mt-1.5 text-xs">El total de {fmt(total)} no cambia.</p>
            </>
          )}
        </div>
      )}

      {diff < 0 && (
        <p className="mt-4 p-3 flex items-start gap-2 bg-amber-50 border border-amber-200 rounded-lg text-sm text-amber-900">
          <AlertTriangle size={16} className="mt-0.5 flex-shrink-0" />
          El total es {fmt(-diff)} mayor que sus productos. Revisa el pedido.
        </p>
      )}

      {canAdjust && !editing && (
        <button
          type="button"
          onClick={() => { setAmount(discount ? String(discount) : ""); setError(null); setEditing(true); }}
          className="mt-4 px-3 py-2 border border-gray-300 rounded-lg text-sm text-gray-700 hover:bg-gray-50 transition"
        >
          {discount > 0 ? "Ajustar descuento" : "Agregar descuento"}
        </button>
      )}

      {canAdjust && editing && (
        <form onSubmit={submit} className="mt-4 pt-4 border-t border-gray-100 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="block text-xs font-medium text-gray-600">
              Descuento en pesos
              <input
                type="number" inputMode="decimal" min={0} max={subtotal} step="0.01" autoFocus
                value={amount} onChange={(e) => { setAmount(e.target.value); setError(null); }}
                className="mt-1 w-full text-sm border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </label>
            <label className="block text-xs font-medium text-gray-600 sm:col-span-2">
              Motivo
              <input
                type="text" maxLength={300} placeholder="Ej. 15% por primera compra"
                value={reason} onChange={(e) => { setReason(e.target.value); setError(null); }}
                className="mt-1 w-full text-sm border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </label>
          </div>
          {validAmount && (
            <p className="text-sm text-gray-700">
              Total nuevo: <strong>{fmt(subtotal + shipping - next)}</strong>
            </p>
          )}
          <p className="text-xs text-gray-500">No se avisa a la clienta, y el PDF que ya se generó no cambia.</p>
          <div className="flex gap-2">
            <button type="submit" disabled={saving}
              className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 transition disabled:opacity-50">
              {saving && <RefreshCw size={14} className="animate-spin" />}
              {saving ? "Guardando…" : "Guardar"}
            </button>
            <button type="button" disabled={saving} onClick={() => { setEditing(false); setError(null); }}
              className="px-4 py-2 border border-gray-300 rounded-lg text-sm text-gray-600 hover:bg-gray-50 transition">
              Cancelar
            </button>
          </div>
        </form>
      )}

      {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}

      {!!order.amountHistory?.length && (
        <ul className="mt-4 pt-3 border-t border-gray-100 space-y-1 text-xs text-gray-500">
          {order.amountHistory.map((h, i) => (
            <li key={i}>
              {fmtDate(h.at)} · {h.type === "DISCOUNT_REGISTERED" ? "Se registró" : "Descuento cambiado a"}{" "}
              {h.type === "DISCOUNT_REGISTERED"
                ? `un descuento de ${fmt(h.to.discountTotal - h.from.discountTotal)}`
                : fmt(h.to.discountTotal)}
              {h.byName ? ` · ${h.byName}` : ""}
              {h.reason ? ` · ${h.reason}` : ""}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Row({ label, value, color = "text-gray-800" }: { label: string; value: string; color?: string }) {
  return (
    <div className="flex justify-between text-sm">
      <span className="text-gray-500">{label}</span>
      <span className={color}>{value}</span>
    </div>
  );
}
