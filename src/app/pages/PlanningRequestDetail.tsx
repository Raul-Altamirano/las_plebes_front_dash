// Detalle de un encargo: qué pide, anticipo, historial y cambio de estado.
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { ChevronLeft, Pencil } from "lucide-react";
import { usePlanning } from "../store/PlanningContext";
import { useAuth } from "../store/AuthContext";
import { useToast } from "../store/ToastContext";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "../components/ui/dialog";
import {
  DEPOSIT_METHOD_LABEL, REQUEST_STATUS_LABEL, REQUEST_TRANSITIONS, type PlanningRequest, type RequestStatus,
} from "../types/planning";
import { StatusPill, WhereTag, dateShort, lineLabel, money } from "./PlanningPage";

const ACTION_LABEL: Partial<Record<RequestStatus, string>> = {
  IN_RESTOCK: "Regresar a En resurtido",
  ARRIVED: "Marcar que llegó",
  PURCHASED: "Marcar como comprado",
  PENDING: "Regresar a Pendiente",
  CANCELLED: "Cancelar encargo",
};

export default function PlanningRequestDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { getById, fetchOne, changeStatus } = usePlanning();
  const { hasPermission } = useAuth();
  const { showToast } = useToast();
  const canManage = hasPermission("planning:manage");

  const [req, setReq] = useState<PlanningRequest | null>(id ? getById(id) ?? null : null);
  const [target, setTarget] = useState<RequestStatus | null>(null);
  const [reason, setReason] = useState("");
  const [orderNumber, setOrderNumber] = useState("");
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    const mem = getById(id);
    if (mem) setReq(mem);
    // Siempre se trae la versión del backend (por si otra persona lo cambió)
    fetchOne(id).then(setReq).catch(() => { if (!mem) { showToast("error", "Encargo no encontrado"); navigate("/planning"); } });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  if (!req) return <p className="text-sm text-gray-500">Cargando encargo…</p>;

  const actions = REQUEST_TRANSITIONS[req.status];
  const terminal = actions.length === 0;

  const confirm = async () => {
    if (!target) return;
    if (target === "CANCELLED" && !reason.trim()) { setErr("Escribe el motivo"); return; }
    setSaving(true); setErr(null);
    try {
      const r = await changeStatus(req.id, { status: target, reason: reason.trim() || undefined, orderNumber: orderNumber.trim() || undefined });
      setReq(r);
      showToast("success", `${r.folio}: ${REQUEST_STATUS_LABEL[r.status]}`);
      setTarget(null); setReason(""); setOrderNumber("");
    } catch (e: any) {
      setErr(e?.message ?? "No se pudo cambiar el estado");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5 max-w-4xl">
      <Link to="/planning" className="text-sm text-blue-600 inline-flex items-center"><ChevronLeft className="w-4 h-4" />Planeación</Link>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900 flex flex-wrap items-center gap-3">{req.folio} <StatusPill status={req.status} /><WhereTag req={req} withLink /></h1>
          {req.status === "PENDING" && (req.inCart ?? []).length === 0 && (
            <p className="text-sm text-gray-500">Para pedirlo, agrégalo desde <Link to="/planning/restock" className="text-blue-600 underline">Resurtido → Caja</Link>. Pasa a En resurtido solo al terminar el pedido.</p>
          )}
          <p className="text-sm text-gray-500">Creado {dateShort(req.createdAt)}{req.dueDate && ` · compromiso ${dateShort(req.dueDate)}`}{req.orderNumber && ` · pedido ${req.orderNumber}`}</p>
        </div>
        {canManage && !terminal && (
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => navigate(`/planning/requests/${req.id}/edit`)}><Pencil className="w-4 h-4 mr-1" />Editar</Button>
            {actions.map((s) => (
              <Button key={s} variant={s === "CANCELLED" ? "outline" : "default"} className={s === "CANCELLED" ? "text-red-600" : ""}
                onClick={() => { setTarget(s); setErr(null); }}>
                {ACTION_LABEL[s]}
              </Button>
            ))}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white border border-gray-200 rounded-lg p-4">
          <p className="text-sm font-semibold text-gray-900 mb-1">Clienta</p>
          <p className="text-sm text-gray-900">{req.customer.name}</p>
          {req.customer.phone && (
            <a className="text-sm text-blue-600" href={`https://wa.me/${req.customer.phone.replace(/\D/g, "").replace(/^(\d{10})$/, "52$1")}`} target="_blank" rel="noreferrer">
              {req.customer.phone} · abrir WhatsApp
            </a>
          )}
        </div>
        <div className="bg-white border border-gray-200 rounded-lg p-4">
          <p className="text-sm font-semibold text-gray-900 mb-1">Anticipo</p>
          {req.deposit ? (
            <p className="text-sm text-gray-700">{money(req.deposit.amount)} · {DEPOSIT_METHOD_LABEL[req.deposit.method]} · {dateShort(req.deposit.paidAt)}</p>
          ) : <p className="text-sm text-gray-400">Sin anticipo</p>}
        </div>
      </div>

      <div className="bg-white border border-gray-200 rounded-lg p-4">
        <p className="text-sm font-semibold text-gray-900 mb-2">Qué pide</p>
        <ul className="divide-y divide-gray-100">
          {req.lines.map((l, i) => (
            <li key={l.lineId ?? i} className="py-2 text-sm">
              <span className="text-gray-900">{lineLabel(l)}</span>
              {l.kind === "catalog" && l.sku && <span className="ml-2 text-xs text-gray-400">{l.sku}</span>}
              {l.kind === "manual" && <span className="ml-2 text-xs text-amber-700">modelo nuevo</span>}
              {l.note && <span className="block text-xs text-gray-500">{l.note}</span>}
            </li>
          ))}
        </ul>
        {req.notes && <p className="text-sm text-gray-600 mt-2 border-t border-gray-100 pt-2">{req.notes}</p>}
      </div>

      <div className="bg-white border border-gray-200 rounded-lg p-4">
        <p className="text-sm font-semibold text-gray-900 mb-2">Historial</p>
        <ol className="space-y-1 text-sm">
          {[...req.statusHistory].reverse().map((h, i) => (
            <li key={i} className="text-gray-700">
              <span className="text-gray-400 text-xs mr-2">{new Date(h.at).toLocaleString("es-MX", { dateStyle: "short", timeStyle: "short" })}</span>
              {h.from ? `${REQUEST_STATUS_LABEL[h.from]} → ` : ""}{REQUEST_STATUS_LABEL[h.to]}
              {h.reason && <span className="text-gray-500"> · {h.reason}</span>}
            </li>
          ))}
        </ol>
      </div>

      <Dialog open={!!target} onOpenChange={(o) => { if (!o && !saving) setTarget(null); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{target ? ACTION_LABEL[target] : ""}</DialogTitle>
            <DialogDescription>{req.folio} · {req.customer.name}</DialogDescription>
          </DialogHeader>
          <div className="space-y-3 pt-2">
            {target === "PURCHASED" && (
              <div className="space-y-1"><Label htmlFor="req-order">Folio del pedido (opcional)</Label>
                <Input id="req-order" value={orderNumber} onChange={(e) => setOrderNumber(e.target.value)} placeholder="LP-2026-000123" disabled={saving} />
              </div>
            )}
            <div className="space-y-1">
              <Label htmlFor="req-reason">{target === "CANCELLED" ? "Motivo *" : "Nota (opcional)"}</Label>
              <Input id="req-reason" value={reason} onChange={(e) => setReason(e.target.value)} disabled={saving} />
            </div>
            {err && <p className="text-sm text-red-600">{err}</p>}
          </div>
          <div className="flex justify-end gap-2 pt-4">
            <Button variant="outline" onClick={() => setTarget(null)} disabled={saving}>Cancelar</Button>
            <Button onClick={confirm} disabled={saving}>{saving ? "Guardando…" : "Confirmar"}</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
