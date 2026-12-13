// Orden de surtido a un proveedor: líneas con miniatura, cantidades, costo, estados, llegada
// y texto para WhatsApp. También sirve para crear una orden solo de modelos nuevos (/new).
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { Check, ChevronLeft, Copy, MessageCircle, Plus, Trash2, X } from "lucide-react";
import { useAuth } from "../store/AuthContext";
import { useToast } from "../store/ToastContext";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "../components/ui/dialog";
import { ColorDot, Thumb } from "../components/planning/Thumb";
import { ColorSelect, SizeSelect, SupplierSelect } from "../components/planning/CatalogPickers";
import * as api from "../services/restockApi";
import {
  PO_EDITABLE_LINES, PO_STATUS_LABEL, PO_TRANSITIONS, poWhatsAppText, toLineInput, whatsAppLink,
  type POLine, type POStatus, type PurchaseOrder,
} from "../types/restock";
import { dateShort, money } from "./PlanningPage";
import { POStatusPill } from "./RestockPage";

const errMsg = (e: unknown, fallback: string) => (e instanceof Error && e.message ? e.message : fallback);
const ACTION_LABEL: Partial<Record<POStatus, string>> = {
  SENT: "Marcar como enviada",
  DRAFT: "Regresar a borrador",
  CANCELLED: "Cancelar orden",
};
const newManual = (): POLine => ({ kind: "manual", description: "", size: null, colorId: null, colorName: null, colorHex: null, quantity: 1, unitCost: null });
const toInputDate = (d?: string | null) => (d ? new Date(d).toISOString().slice(0, 10) : "");

export default function PurchaseOrderDetail() {
  const { id } = useParams<{ id: string }>();
  const isNew = !id || id === "new";
  const navigate = useNavigate();
  const { hasPermission } = useAuth();
  const { showToast } = useToast();
  const canManage = hasPermission("planning:manage");

  const [po, setPo] = useState<PurchaseOrder | null>(null);
  const [lines, setLines] = useState<POLine[]>(isNew ? [newManual()] : []);
  const [supplierId, setSupplierId] = useState<string | null>(null);
  const [notes, setNotes] = useState("");
  const [expectedDate, setExpectedDate] = useState("");
  const [dirty, setDirty] = useState(isNew);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [target, setTarget] = useState<POStatus | null>(null);
  const [reason, setReason] = useState("");
  const [receiving, setReceiving] = useState(false);
  const [received, setReceived] = useState<Record<string, number>>({});
  const [copied, setCopied] = useState(false);

  const fill = (o: PurchaseOrder) => {
    setPo(o); setLines(o.lines); setSupplierId(o.supplier.id); setNotes(o.notes ?? ""); setExpectedDate(toInputDate(o.expectedDate)); setDirty(false);
  };

  useEffect(() => {
    if (isNew || !id) return;
    api.getPurchaseOrder(id).then(fill).catch((e) => { showToast("error", errMsg(e, "Orden no encontrada")); navigate("/planning/restock?view=orders"); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const status: POStatus = po?.status ?? "DRAFT";
  const linesEditable = canManage && (isNew || PO_EDITABLE_LINES.includes(status));
  const closed = !isNew && PO_TRANSITIONS[status].length === 0;

  const totals = useMemo(() => {
    let pieces = 0, cost = 0, noCost = 0;
    for (const l of lines) { pieces += l.quantity; if (l.unitCost == null) noCost += 1; else cost += l.unitCost * l.quantity; }
    return { pieces, cost, noCost };
  }, [lines]);

  const patchLine = (i: number, patch: Partial<POLine>) => { setLines((ls) => ls.map((l, j) => (j === i ? { ...l, ...patch } : l))); setDirty(true); };
  const removeLine = (i: number) => { setLines((ls) => ls.filter((_, j) => j !== i)); setDirty(true); };

  const save = async () => {
    setFormError(null);
    if (!supplierId) { setFormError("Elige el proveedor"); return; }
    if (lines.length === 0) { setFormError("La orden necesita al menos una línea"); return; }
    const missing = lines.findIndex((l) => l.kind === "manual" && !l.description?.trim());
    if (missing >= 0) { setFormError(`Línea ${missing + 1}: escribe el nombre del modelo nuevo`); return; }
    setSaving(true);
    try {
      const body = { lines: lines.map(toLineInput), notes: notes.trim() || null, expectedDate: expectedDate || null };
      if (isNew) {
        const { order } = await api.addLinesToDraft({ supplierId, lines: body.lines });
        // Si había borrador de ese proveedor, se sumó ahí; se guardan también notas y fecha
        const o = (body.notes || body.expectedDate)
          ? await api.updatePurchaseOrder(order.id, { notes: body.notes ?? order.notes ?? null, ...(body.expectedDate ? { expectedDate: body.expectedDate } : {}) })
          : order;
        showToast("success", `Guardado en ${o.folio}`);
        navigate(`/planning/purchase-orders/${o.id}`, { replace: true });
      } else if (po) {
        const o = await api.updatePurchaseOrder(po.id, { ...(status === "DRAFT" && supplierId !== po.supplier.id ? { supplierId } : {}), ...(linesEditable ? { lines: body.lines } : {}), notes: body.notes, expectedDate: body.expectedDate });
        fill(o);
        showToast("success", "Orden guardada");
      }
    } catch (e) {
      setFormError(errMsg(e, "No se pudo guardar"));
    } finally {
      setSaving(false);
    }
  };

  const doStatus = async (st: POStatus, extra: { reason?: string; received?: { lineId: string; receivedQty: number }[] } = {}) => {
    if (!po) return;
    setSaving(true); setFormError(null);
    try {
      const o = await api.changePurchaseOrderStatus(po.id, { status: st, ...extra });
      fill(o);
      showToast("success", `${o.folio}: ${PO_STATUS_LABEL[o.status]}`);
      setTarget(null); setReason(""); setReceiving(false);
    } catch (e) {
      const m = errMsg(e, "No se pudo cambiar el estado");
      if (target) setFormError(m); else showToast("error", m);
    } finally {
      setSaving(false);
    }
  };

  const startReceive = () => {
    setReceived(Object.fromEntries((po?.lines ?? []).map((l) => [l.lineId ?? "", l.receivedQty ?? 0])));
    setReceiving(true);
  };
  const receivedPayload = () => Object.entries(received).map(([lineId, receivedQty]) => ({ lineId, receivedQty }));

  const waText = po ? poWhatsAppText({ ...po, lines, notes: notes || null, totals: { ...po.totals, pieces: totals.pieces } }) : "";
  const waLink = po ? whatsAppLink(po.supplier.phone, waText) : null;
  const copy = async () => {
    try { await navigator.clipboard.writeText(waText); setCopied(true); setTimeout(() => setCopied(false), 2000); }
    catch { showToast("error", "No se pudo copiar; selecciona el texto a mano"); }
  };

  if (!isNew && !po) return <p className="text-sm text-gray-500">Cargando orden…</p>;
  const actions = isNew ? [] : PO_TRANSITIONS[status].filter((s) => s !== "PARTIAL" && s !== "RECEIVED");
  const canReceive = !isNew && (status === "SENT" || status === "PARTIAL");

  return (
    <div className="space-y-5 max-w-6xl">
      <Link to="/planning/restock?view=orders" className="text-sm text-blue-600 inline-flex items-center"><ChevronLeft className="w-4 h-4" />Órdenes de surtido</Link>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900 flex items-center gap-3">
            {isNew ? "Orden de modelos nuevos" : po!.folio}
            {!isNew && <POStatusPill status={status} />}
          </h1>
          {!isNew && <p className="text-sm text-gray-500">Creada {dateShort(po!.createdAt)}{po!.statusHistory.length > 1 ? ` · último cambio ${dateShort(po!.updatedAt)}` : ""}</p>}
          {isNew && <p className="text-sm text-gray-500">Para modelos que aún no están en tu catálogo. Talla y color salen de tus catálogos. Lo que ya existe se agrega desde “Armar pedido”.</p>}
        </div>
        {canManage && !isNew && !closed && (
          <div className="flex flex-wrap gap-2">
            {canReceive && <Button onClick={startReceive} disabled={saving}>Registrar llegada</Button>}
            {actions.map((s) => (
              <Button key={s} variant={s === "CANCELLED" ? "outline" : "default"} className={s === "CANCELLED" ? "text-red-600" : ""}
                onClick={() => { if (dirty && s === "SENT") { showToast("error", "Guarda los cambios antes de enviarla"); return; } setTarget(s); setReason(""); setFormError(null); }} disabled={saving}>
                {ACTION_LABEL[s]}
              </Button>
            ))}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_300px] gap-5">
        <div className="space-y-4">
          {/* Proveedor y datos */}
          <div className="bg-white border border-gray-200 rounded-lg p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <Label className="text-xs text-gray-500">Proveedor</Label>
              {canManage && (isNew || status === "DRAFT")
                ? <SupplierSelect value={supplierId} onChange={(v) => { setSupplierId(v); setDirty(true); }} />
                : <p className="text-sm font-medium text-gray-900 mt-1">{po?.supplier.name}</p>}
              {po?.supplier.phone && <p className="text-xs text-gray-500 mt-1">{po.supplier.contactName ? `${po.supplier.contactName} · ` : ""}{po.supplier.phone}</p>}
            </div>
            <div>
              <Label className="text-xs text-gray-500">Llega aprox.</Label>
              <Input type="date" value={expectedDate} disabled={!canManage || closed} onChange={(e) => { setExpectedDate(e.target.value); setDirty(true); }} />
            </div>
            <div>
              <Label className="text-xs text-gray-500">Notas</Label>
              <Input value={notes} disabled={!canManage || closed} onChange={(e) => { setNotes(e.target.value); setDirty(true); }} placeholder="Ej. urge para el 20" />
            </div>
          </div>

          {/* Líneas */}
          <div className="bg-white border border-gray-200 rounded-lg overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-gray-500 text-xs">
                <tr>
                  <th className="text-left px-2 py-2">Modelo</th>
                  <th className="text-left px-2 py-2">Talla</th>
                  <th className="text-left px-2 py-2">Color</th>
                  <th className="text-right px-2 py-2">Pares</th>
                  <th className="text-right px-2 py-2">Costo c/u</th>
                  <th className="text-right px-2 py-2">Subtotal</th>
                  {!isNew && <th className="text-right px-2 py-2">Llegaron</th>}
                  {linesEditable && <th className="w-8" />}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {lines.map((l, i) => {
                  const manual = l.kind === "manual";
                  return (
                    <tr key={l.lineId ?? `new-${i}`} className="align-top">
                      <td className="px-2 py-2 min-w-[200px]">
                        <div className="flex items-start gap-2">
                          <Thumb url={l.thumbUrl} alt={l.productName ?? l.description ?? ""} size={40} />
                          <div className="min-w-0 flex-1">
                            {manual ? (
                              linesEditable
                                ? <Input value={l.description ?? ""} onChange={(e) => patchLine(i, { description: e.target.value })} placeholder="Nombre del modelo nuevo" />
                                : <p className="text-gray-900">✍️ {l.description}</p>
                            ) : (
                              <Link to={`/products/${l.productId}/edit`} className="text-gray-900 font-medium hover:underline">{l.productName}</Link>
                            )}
                            <p className="text-xs text-gray-500 font-mono whitespace-nowrap">{manual ? "modelo nuevo" : l.sku}</p>
                            {(l.requestFolios ?? []).length > 0 && (
                              <p className="text-xs text-amber-700 mt-0.5 flex flex-wrap gap-1 items-center">Cubre:{(l.requestFolios ?? []).map((f) => <span key={f} className="px-1.5 rounded bg-amber-50 border border-amber-200 whitespace-nowrap">{f}</span>)}</p>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-2 py-2 min-w-[90px]">
                        {manual && linesEditable
                          ? <SizeSelect value={l.size} onChange={(s) => patchLine(i, { size: s })} />
                          : <span className="font-medium">{l.size ?? "—"}</span>}
                      </td>
                      <td className="px-2 py-2 min-w-[120px]">
                        {manual && linesEditable
                          ? <ColorSelect value={l.colorId} onChange={(c) => patchLine(i, { colorId: c?.id ?? null, colorName: c?.name ?? null, colorHex: c?.hex ?? null })} />
                          : <ColorDot hex={l.colorHex} name={l.colorName} />}
                      </td>
                      <td className="px-2 py-2 text-right">
                        {linesEditable
                          ? <Input type="number" min={1} max={999} value={l.quantity} className="w-16 ml-auto text-right" aria-label="Pares"
                              onChange={(e) => patchLine(i, { quantity: Math.max(1, Math.min(999, Math.floor(Number(e.target.value)) || 1)) })} />
                          : l.quantity}
                      </td>
                      <td className="px-2 py-2 text-right">
                        {linesEditable
                          ? <Input type="number" min={0} step="1" value={l.unitCost ?? ""} placeholder="—" className="w-20 ml-auto text-right" aria-label="Costo"
                              onChange={(e) => patchLine(i, { unitCost: e.target.value === "" ? null : Math.max(0, Number(e.target.value)) })} />
                          : money(l.unitCost)}
                      </td>
                      <td className="px-2 py-2 text-right whitespace-nowrap">{l.unitCost == null ? "—" : money(l.unitCost * l.quantity)}</td>
                      {!isNew && (
                        <td className="px-2 py-2 text-right">
                          {receiving && l.lineId
                            ? <Input type="number" min={0} max={l.quantity} value={received[l.lineId] ?? 0} className="w-16 ml-auto text-right" aria-label="Llegaron"
                                onChange={(e) => setReceived((r) => ({ ...r, [l.lineId!]: Math.max(0, Math.min(l.quantity, Math.floor(Number(e.target.value)) || 0)) }))} />
                            : <span className={(l.receivedQty ?? 0) >= l.quantity ? "text-emerald-700 font-medium" : "text-gray-500"}>{l.receivedQty ?? 0}</span>}
                        </td>
                      )}
                      {linesEditable && (
                        <td className="px-2 py-2">
                          <button type="button" onClick={() => removeLine(i)} className="text-gray-400 hover:text-red-600 mt-2" title="Quitar línea"><Trash2 className="w-4 h-4" /></button>
                        </td>
                      )}
                    </tr>
                  );
                })}
                {lines.length === 0 && <tr><td colSpan={8} className="px-3 py-6 text-center text-gray-400">Sin líneas.</td></tr>}
              </tbody>
              <tfoot className="bg-gray-50 text-sm">
                <tr>
                  <td colSpan={3} className="px-2 py-2 text-gray-500">
                    {totals.noCost > 0 && `${totals.noCost} línea(s) sin costo`}
                  </td>
                  <td className="px-2 py-2 text-right font-semibold">{totals.pieces}</td>
                  <td />
                  <td className="px-2 py-2 text-right font-semibold whitespace-nowrap">{money(totals.cost)}</td>
                  {!isNew && <td className="px-2 py-2 text-right text-gray-500">{po?.totals.received ?? 0}</td>}
                  {linesEditable && <td />}
                </tr>
              </tfoot>
            </table>
          </div>

          {linesEditable && (
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" onClick={() => { setLines((ls) => [...ls, newManual()]); setDirty(true); }}><Plus className="w-4 h-4 mr-1" />Modelo nuevo</Button>
              {!isNew && po && (
                <Button variant="outline" onClick={() => navigate(`/planning/restock?supplier=${po.supplier.id}`)}>Agregar del catálogo</Button>
              )}
            </div>
          )}

          {receiving && (
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 flex flex-wrap items-center gap-2 text-sm">
              <span className="text-blue-900">Escribe cuántos pares llegaron de cada línea. Todavía no se suman al stock (eso viene en la fase 4).</span>
              <div className="ml-auto flex gap-2">
                <Button variant="outline" onClick={() => setReceiving(false)} disabled={saving}>Cancelar</Button>
                <Button variant="outline" onClick={() => void doStatus("PARTIAL", { received: receivedPayload() })} disabled={saving}>Guardar llegada parcial</Button>
                <Button onClick={() => void doStatus("RECEIVED")} disabled={saving}>Llegó todo lo que dice</Button>
              </div>
            </div>
          )}

          {formError && !target && <p className="text-sm text-red-600">{formError}</p>}
          {canManage && !closed && dirty && (
            <div className="flex gap-2">
              <Button onClick={() => void save()} disabled={saving}>{saving ? "Guardando…" : isNew ? "Guardar orden" : "Guardar cambios"}</Button>
              {!isNew && po && <Button variant="outline" onClick={() => fill(po)} disabled={saving}><X className="w-4 h-4 mr-1" />Descartar</Button>}
            </div>
          )}
        </div>

        {/* WhatsApp e historial */}
        {!isNew && po && (
          <aside className="space-y-4">
            <div className="bg-white border border-gray-200 rounded-lg p-4 space-y-2">
              <p className="text-sm font-semibold text-gray-900">Mandar al proveedor</p>
              <pre className="text-xs whitespace-pre-wrap bg-gray-50 border border-gray-200 rounded p-2 max-h-64 overflow-auto font-sans">{waText}</pre>
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" size="sm" onClick={() => void copy()}>{copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}{copied ? "Copiado" : "Copiar para WhatsApp"}</Button>
                {waLink && (
                  <a href={waLink} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 h-8 px-3 rounded-md text-sm bg-emerald-600 text-white hover:bg-emerald-700">
                    <MessageCircle className="w-4 h-4" />Abrir WhatsApp
                  </a>
                )}
              </div>
              {!po.supplier.phone && <p className="text-xs text-gray-500">Agrega el teléfono del proveedor en Catálogos para abrir WhatsApp directo.</p>}
              {dirty && <p className="text-xs text-amber-700">Tienes cambios sin guardar: el texto ya los incluye, pero guárdalos para que queden en la orden.</p>}
            </div>
            <div className="bg-white border border-gray-200 rounded-lg p-4">
              <p className="text-sm font-semibold text-gray-900 mb-2">Historial</p>
              <ul className="space-y-1.5 text-xs text-gray-600">
                {po.statusHistory.map((h, i) => (
                  <li key={i}>
                    <span className="font-medium text-gray-800">{PO_STATUS_LABEL[h.to]}</span> · {new Date(h.at).toLocaleString("es-MX", { dateStyle: "short", timeStyle: "short" })}
                    {h.byName ? ` · ${h.byName}` : ""}{h.reason ? ` — ${h.reason}` : ""}
                  </li>
                ))}
              </ul>
            </div>
          </aside>
        )}
      </div>

      <Dialog open={!!target} onOpenChange={(o) => { if (!o) setTarget(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{target ? ACTION_LABEL[target] : ""}</DialogTitle>
            <DialogDescription>
              {target === "SENT" && "Marca que ya le mandaste la orden al proveedor. Todavía puedes ajustar cantidades si te confirma otra cosa."}
              {target === "DRAFT" && "La orden vuelve a borrador para seguir armándola."}
              {target === "CANCELLED" && "La orden ya no se podrá editar. Escribe el motivo."}
            </DialogDescription>
          </DialogHeader>
          {target === "CANCELLED" && <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Motivo (ej. el proveedor no tiene ese modelo)" autoFocus />}
          {formError && <p className="text-sm text-red-600">{formError}</p>}
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setTarget(null)} disabled={saving}>Volver</Button>
            <Button onClick={() => { if (target === "CANCELLED" && !reason.trim()) { setFormError("Escribe el motivo"); return; } if (target) void doStatus(target, { reason: reason.trim() || undefined }); }} disabled={saving}>
              {saving ? "Guardando…" : "Confirmar"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
