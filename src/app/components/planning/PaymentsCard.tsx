// Pagos al proveedor de una orden de surtido: anticipos y abonos con comprobante (foto o PDF).
// El estado (Sin pagar / Anticipo / Pagado) lo calcula el backend contra el costo total.
import { useRef, useState } from "react";
import { FileText, Loader2, Paperclip, Plus } from "lucide-react";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { useToast } from "../../store/ToastContext";
import * as api from "../../services/restockApi";
import { PAYMENT_METHOD_LABEL, type PaymentMethod, type PurchaseOrder } from "../../types/restock";
import { selectCls } from "./CatalogPickers";

const money = (n?: number | null) => (n ?? 0).toLocaleString("es-MX", { style: "currency", currency: "MXN", maximumFractionDigits: 2 });
const errMsg = api.errorMessage;
const today = () => new Date().toISOString().slice(0, 10);

export function PaymentsCard({ po, canManage, onChange }: { po: PurchaseOrder; canManage: boolean; onChange: (o: PurchaseOrder) => void }) {
  const { showToast } = useToast();
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState<PaymentMethod>("TRANSFER");
  const [paidAt, setPaidAt] = useState(today());
  const [note, setNote] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [voiding, setVoiding] = useState<string | null>(null);
  const [voidReason, setVoidReason] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const cost = po.totals?.cost ?? 0;
  const paid = po.paidTotal ?? 0;
  const left = Math.max(0, Math.round((cost - paid) * 100) / 100);
  const payments = po.payments ?? [];
  const canPay = canManage && po.status !== "CANCELLED";

  const reset = () => { setAmount(""); setMethod("TRANSFER"); setPaidAt(today()); setNote(""); setFile(null); setErr(null); if (fileRef.current) fileRef.current.value = ""; };

  const save = async () => {
    const n = Number(amount);
    if (!(n > 0)) { setErr("Escribe el monto"); return; }
    setSaving(true); setErr(null);
    try {
      const receipt = file ? await api.fileToReceipt(file) : null;
      const o = await api.addPayment(po.id, { amount: n, method, paidAt, note: note.trim() || null, receipt });
      onChange(o);
      showToast("success", `Pago de ${money(n)} registrado`);
      reset(); setOpen(false);
    } catch (e) {
      setErr(errMsg(e, "No se registró el pago"));
    } finally {
      setSaving(false);
    }
  };

  const doVoid = async (paymentId: string) => {
    if (!voidReason.trim()) { showToast("error", "Escribe por qué se anula"); return; }
    try {
      onChange(await api.voidPayment(po.id, paymentId, voidReason.trim()));
      showToast("success", "Pago anulado");
      setVoiding(null); setVoidReason("");
    } catch (e) { showToast("error", errMsg(e, "No se anuló")); }
  };

  const view = async (paymentId: string) => {
    try { await api.openReceipt(po.id, paymentId); } catch (e) { showToast("error", errMsg(e, "No se pudo abrir el comprobante")); }
  };

  return (
    <div className="bg-white border border-gray-200 rounded-lg p-4 space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-sm font-semibold text-gray-900">Pagos al proveedor</p>
        {canPay && !open && <Button size="sm" variant="outline" onClick={() => { setOpen(true); setAmount(left ? String(left) : ""); }}><Plus className="w-4 h-4" />Registrar pago</Button>}
      </div>
      <div className="grid grid-cols-3 gap-2 text-center">
        <div className="rounded bg-gray-50 p-2"><p className="text-[11px] text-gray-500">Costo</p><p className="text-sm font-semibold">{money(cost)}</p></div>
        <div className="rounded bg-gray-50 p-2"><p className="text-[11px] text-gray-500">Pagado</p><p className="text-sm font-semibold text-emerald-700">{money(paid)}</p></div>
        <div className="rounded bg-gray-50 p-2"><p className="text-[11px] text-gray-500">Falta</p><p className={`text-sm font-semibold ${left > 0 ? "text-amber-700" : "text-gray-900"}`}>{money(left)}</p></div>
      </div>
      {po.totals?.linesWithoutCost > 0 && <p className="text-xs text-amber-700">{po.totals.linesWithoutCost} línea(s) sin costo: el total puede no ser el real.</p>}

      {open && (
        <div className="border border-blue-200 bg-blue-50/40 rounded-lg p-3 space-y-2">
          <div className="grid grid-cols-2 gap-2">
            <Input type="number" min={0} step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Monto" aria-label="Monto" />
            <select className={selectCls} value={method} onChange={(e) => setMethod(e.target.value as PaymentMethod)} aria-label="Forma de pago">
              {Object.entries(PAYMENT_METHOD_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
            <Input type="date" value={paidAt} onChange={(e) => setPaidAt(e.target.value)} aria-label="Fecha del pago" />
            <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Nota (ej. anticipo 50%)" aria-label="Nota del pago" />
          </div>
          <label className="flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
            <Paperclip className="w-4 h-4" />
            <span className="truncate">{file ? file.name : "Adjuntar comprobante (foto o PDF, opcional)"}</span>
            <input ref={fileRef} type="file" accept="image/*,application/pdf,.heic" className="hidden" aria-label="Comprobante"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
          </label>
          {err && <p className="text-sm text-red-600">{err}</p>}
          <div className="flex justify-end gap-2">
            <Button size="sm" variant="outline" onClick={() => { reset(); setOpen(false); }} disabled={saving}>Cancelar</Button>
            <Button size="sm" onClick={() => void save()} disabled={saving}>{saving && <Loader2 className="w-4 h-4 animate-spin" />}Guardar pago</Button>
          </div>
        </div>
      )}

      {payments.length === 0 && !open && <p className="text-xs text-gray-400">Sin pagos registrados.</p>}
      <ul className="space-y-2">
        {payments.map((p) => (
          <li key={p.paymentId} className={`text-sm border border-gray-100 rounded p-2 ${p.voidedAt ? "opacity-60" : ""}`}>
            <div className="flex items-center justify-between gap-2">
              <span className={`font-medium ${p.voidedAt ? "line-through" : ""}`}>{money(p.amount)}</span>
              <span className="text-xs text-gray-500">{PAYMENT_METHOD_LABEL[p.method]} · {new Date(p.paidAt).toLocaleDateString("es-MX", { day: "numeric", month: "short", timeZone: "UTC" })}</span>
            </div>
            {p.note && <p className="text-xs text-gray-600">{p.note}</p>}
            {p.voidedAt && <p className="text-xs text-red-600">Anulado: {p.voidReason}</p>}
            <div className="flex items-center gap-3 mt-1">
              {p.receipt && (
                <button type="button" onClick={() => void view(p.paymentId)} className="text-xs text-blue-600 underline inline-flex items-center gap-1">
                  <FileText className="w-3.5 h-3.5" />Ver comprobante
                </button>
              )}
              {canManage && !p.voidedAt && voiding !== p.paymentId && (
                <button type="button" onClick={() => { setVoiding(p.paymentId); setVoidReason(""); }} className="text-xs text-gray-500 underline ml-auto">Anular</button>
              )}
            </div>
            {voiding === p.paymentId && (
              <div className="flex gap-2 mt-2">
                <Input value={voidReason} onChange={(e) => setVoidReason(e.target.value)} placeholder="¿Por qué se anula?" aria-label="Motivo para anular" />
                <Button size="sm" variant="outline" onClick={() => setVoiding(null)}>No</Button>
                <Button size="sm" onClick={() => void doVoid(p.paymentId)}>Anular</Button>
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
