// La Caja: los pedidos en armado (órdenes en Borrador, una por proveedor). Se guardan en el
// backend, así que no se pierden al recargar y todos ven lo mismo. Desde aquí se ajustan
// cantidades y se termina el pedido (pasa a Enviada y los encargos que cubre a En resurtido).
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router";
import { Loader2, Minus, Plus, ShoppingBasket, X } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "../ui/sheet";
import { Button } from "../ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "../ui/dialog";
import { useToast } from "../../store/ToastContext";
import { ColorDot, Thumb } from "./Thumb";
import * as api from "../../services/restockApi";
import { toLineInput, type POLine, type PurchaseOrder } from "../../types/restock";

const pares = (n: number) => `${n} ${n === 1 ? "par" : "pares"}`;
const money = (n: number) => n.toLocaleString("es-MX", { style: "currency", currency: "MXN", maximumFractionDigits: 0 });
const errMsg = api.errorMessage;

function DraftBlock({ po, canManage, onChanged, onFinish }: {
  po: PurchaseOrder; canManage: boolean; onChanged: (o: PurchaseOrder | null) => void; onFinish: (o: PurchaseOrder) => void;
}) {
  const { showToast } = useToast();
  const [lines, setLines] = useState<POLine[]>(po.lines);
  const [saving, setSaving] = useState(false);
  useEffect(() => { setLines(po.lines); }, [po]);
  const dirty = JSON.stringify(lines.map((l) => [l.lineId, l.quantity])) !== JSON.stringify(po.lines.map((l) => [l.lineId, l.quantity]));
  const pieces = lines.reduce((s, l) => s + l.quantity, 0);
  const cost = lines.reduce((s, l) => s + (l.unitCost ?? 0) * l.quantity, 0);
  const encargos = [...new Set(lines.flatMap((l) => l.requestFolios ?? []))];

  const setQty = (i: number, n: number) => setLines((ls) => ls.map((l, j) => (j === i ? { ...l, quantity: Math.max(1, Math.min(999, n)) } : l)));
  const remove = (i: number) => setLines((ls) => ls.filter((_, j) => j !== i));

  const save = async () => {
    setSaving(true);
    try {
      if (lines.length === 0) {
        // Sin líneas: el borrador se cancela (la orden necesita al menos una línea)
        await api.changePurchaseOrderStatus(po.id, { status: "CANCELLED", reason: "Se vació en la Caja" });
        showToast("success", `${po.folio} quedó vacío y se canceló`);
        onChanged(null);
      } else {
        const o = await api.updatePurchaseOrder(po.id, { lines: lines.map(toLineInput), updatedAt: po.updatedAt });
        showToast("success", `${po.folio} guardado`);
        onChanged(o);
      }
    } catch (e) {
      showToast("error", errMsg(e, "No se guardó"));
      try { onChanged(await api.getPurchaseOrder(po.id)); } catch { /* se queda como estaba */ }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="border border-gray-200 rounded-lg">
      <div className="flex items-center justify-between gap-2 px-3 py-2 bg-gray-50 rounded-t-lg">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-gray-900 truncate">{po.supplier.name}</p>
          <p className="text-xs text-gray-500">{po.folio} · {pares(pieces)} · {money(cost)}</p>
        </div>
        <Link to={`/planning/purchase-orders/${po.id}`} className="text-xs text-blue-600 underline whitespace-nowrap">Ver completo</Link>
      </div>
      <ul className="divide-y divide-gray-100">
        {lines.map((l, i) => (
          <li key={l.lineId ?? i} className="flex items-center gap-2 px-3 py-2">
            <Thumb url={l.thumbUrl} alt={l.productName ?? l.description ?? ""} size={40} />
            <div className="min-w-0 flex-1">
              <p className="text-sm text-gray-900 truncate">{l.productName ?? l.description}</p>
              <p className="text-xs text-gray-500 flex items-center gap-1.5">
                {l.size && <span>talla {l.size}</span>}
                {l.colorName && <ColorDot hex={l.colorHex} name={l.colorName} />}
              </p>
            </div>
            {canManage ? (
              <div className="flex items-center gap-1">
                <button type="button" aria-label={`Menos ${l.productName} ${l.size ?? ""}`} onClick={() => setQty(i, l.quantity - 1)} disabled={l.quantity <= 1}
                  className="w-6 h-6 rounded border border-gray-300 flex items-center justify-center disabled:opacity-30"><Minus className="w-3 h-3" /></button>
                <span className="w-7 text-center text-sm">{l.quantity}</span>
                <button type="button" aria-label={`Más ${l.productName} ${l.size ?? ""}`} onClick={() => setQty(i, l.quantity + 1)}
                  className="w-6 h-6 rounded border border-gray-300 flex items-center justify-center"><Plus className="w-3 h-3" /></button>
                <button type="button" aria-label={`Quitar ${l.productName} ${l.size ?? ""}`} onClick={() => remove(i)} className="ml-1 text-gray-400 hover:text-red-600"><X className="w-4 h-4" /></button>
              </div>
            ) : <span className="text-sm">{l.quantity}</span>}
          </li>
        ))}
        {lines.length === 0 && <li className="px-3 py-3 text-sm text-gray-400">Sin líneas: al guardar, este pedido se cancela.</li>}
      </ul>
      {canManage && (
        <div className="flex flex-wrap items-center gap-2 px-3 py-2 border-t border-gray-100">
          {encargos.length > 0 && <span className="text-xs text-amber-700">Cubre {encargos.length} {encargos.length === 1 ? "encargo" : "encargos"}</span>}
          <div className="ml-auto flex gap-2">
            {dirty && <Button size="sm" variant="outline" onClick={() => setLines(po.lines)} disabled={saving}>Deshacer</Button>}
            {dirty
              ? <Button size="sm" onClick={() => void save()} disabled={saving}>{saving && <Loader2 className="w-4 h-4 animate-spin" />}Guardar cambios</Button>
              : <Button size="sm" onClick={() => onFinish(po)}>Terminar pedido</Button>}
          </div>
        </div>
      )}
    </div>
  );
}

/** Botón "Caja" con el total + panel lateral. `version` cambia cuando se agrega algo. */
export function RestockCart({ canManage, version }: { canManage: boolean; version: number }) {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [open, setOpen] = useState(false);
  const [drafts, setDrafts] = useState<PurchaseOrder[]>([]);
  const [loading, setLoading] = useState(false);
  const [finishing, setFinishing] = useState<PurchaseOrder | null>(null);
  const [sending, setSending] = useState(false);

  const load = async () => {
    setLoading(true);
    try { setDrafts((await api.listPurchaseOrders({ status: "DRAFT" })).items); }
    catch (e) { showToast("error", errMsg(e, "No se pudo cargar la Caja")); }
    finally { setLoading(false); }
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { void load(); }, [version]);

  const pieces = drafts.reduce((s, d) => s + d.lines.reduce((a, l) => a + l.quantity, 0), 0);

  const finish = async () => {
    if (!finishing) return;
    setSending(true);
    try {
      const { order, requestsMoved } = await api.changePurchaseOrderStatus(finishing.id, { status: "SENT" });
      showToast("success", `${order.folio} enviado a ${order.supplier.name}${requestsMoved.length ? ` · ${requestsMoved.length} ${requestsMoved.length === 1 ? "encargo pasó" : "encargos pasaron"} a En resurtido` : ""}`);
      setFinishing(null); setOpen(false);
      navigate(`/planning/purchase-orders/${order.id}`);
    } catch (e) {
      showToast("error", errMsg(e, "No se pudo terminar el pedido"));
    } finally {
      setSending(false);
    }
  };

  const encargosOf = (po: PurchaseOrder) => [...new Set(po.lines.flatMap((l) => l.requestFolios ?? []))];

  return (
    <>
      <Button variant="outline" onClick={() => { setOpen(true); void load(); }} className="relative">
        <ShoppingBasket className="w-4 h-4" />Caja
        {pieces > 0 && <span className="ml-1 px-1.5 rounded-full bg-blue-600 text-white text-xs">{drafts.length} · {pares(pieces)}</span>}
      </Button>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="right" className="w-full sm:max-w-md overflow-y-auto">
          <SheetHeader>
            <SheetTitle className="flex items-center gap-2"><ShoppingBasket className="w-5 h-5" />Caja de pedidos</SheetTitle>
            <SheetDescription>Pedidos en armado, uno por proveedor. Se guardan solos al agregar; aquí ajustas y los terminas.</SheetDescription>
          </SheetHeader>
          <div className="px-4 pb-4 space-y-3">
            {loading && drafts.length === 0 && <p className="text-sm text-gray-500"><Loader2 className="w-4 h-4 animate-spin inline mr-2" />Cargando…</p>}
            {!loading && drafts.length === 0 && <p className="text-sm text-gray-400">La Caja está vacía. Escoge modelos en “Armar pedido” y dale “Agregar al pedido”.</p>}
            {drafts.map((d) => (
              <DraftBlock key={d.id} po={d} canManage={canManage}
                onChanged={(o) => setDrafts((ds) => (o ? ds.map((x) => (x.id === o.id ? o : x)) : ds.filter((x) => x.id !== d.id)))}
                onFinish={setFinishing} />
            ))}
          </div>
        </SheetContent>
      </Sheet>

      <Dialog open={!!finishing} onOpenChange={(o) => { if (!o) setFinishing(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Terminar pedido {finishing?.folio}</DialogTitle>
            <DialogDescription>
              Se marca como <b>Enviada</b> a {finishing?.supplier.name} ({pares(finishing?.lines.reduce((s, l) => s + l.quantity, 0) ?? 0)}).
              {finishing && encargosOf(finishing).length > 0 && <> Los encargos que cubre ({encargosOf(finishing).join(", ")}) pasan a <b>En resurtido</b>.</>}
              {" "}Después te muestro el texto para mandarlo por WhatsApp y ahí mismo registras pagos.
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setFinishing(null)} disabled={sending}>Volver</Button>
            <Button onClick={() => void finish()} disabled={sending}>{sending && <Loader2 className="w-4 h-4 animate-spin" />}Terminar y enviar</Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
