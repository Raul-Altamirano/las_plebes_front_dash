// La Caja: todo lo que hay que pedir, partido por proveedor (como un carrito por vendedor) y,
// dentro de cada proveedor, por bota con sus tallas. Cada talla se marca 🟠 Encargo o 🔵 Resurtido.
// Los encargos que aún no están en un pedido salen como "sin pedir" con su botón Agregar.
// Todo sale de una sola llamada (/restock/cart).
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router";
import { AlertTriangle, FileText, Loader2, Minus, Plus, ShoppingBasket, X } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "../ui/sheet";
import { Button } from "../ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "../ui/dialog";
import { useToast } from "../../store/ToastContext";
import { ColorDot, Thumb } from "./Thumb";
import { SupplierSelect, selectCls } from "./CatalogPickers";
import { PdfPreviewDialog, type PdfOrderRef } from "./PdfPreviewDialog";
import * as api from "../../services/restockApi";
import { toLineInput, type Cart, type CartBlock, type CartPending, type CartRequestRef, type PurchaseOrder } from "../../types/restock";

const pares = (n: number) => `${n} ${n === 1 ? "par" : "pares"}`;
const money = (n: number) => n.toLocaleString("es-MX", { style: "currency", currency: "MXN", maximumFractionDigits: 0 });
const errMsg = api.errorMessage;
const who = (rs: CartRequestRef[]) => rs.map((r) => `${r.folio}${r.customerName ? ` ${r.customerName}` : ""}${r.quantity > 1 ? ` ×${r.quantity}` : ""}`).join(", ");

export function MarkEncargo({ n, title }: { n: number; title?: string }) {
  return <span className="inline-block px-1.5 rounded-full text-[11px] bg-amber-50 text-amber-800 border border-amber-200 whitespace-nowrap" title={title}>🟠 Encargo {n}</span>;
}
export function MarkResurtido({ n }: { n: number }) {
  return <span className="inline-block px-1.5 rounded-full text-[11px] bg-sky-50 text-sky-800 border border-sky-200 whitespace-nowrap">🔵 Resurtido {n}</span>;
}

// ── Encargos sin pedir ────────────────────────────────────────────────────────
function PendingList({ items, supplierId, canManage, locked, onAdd, chooseSupplier }: {
  items: CartPending[]; supplierId: string | null; canManage: boolean; locked: boolean;
  onAdd: (supplierId: string, items: CartPending[]) => Promise<void>; chooseSupplier?: boolean;
}) {
  const [busy, setBusy] = useState<string | null>(null);
  const [target, setTarget] = useState<Record<string, string | null>>({});
  if (items.length === 0) return null;
  const addable = items.filter((p) => p.canAdd);
  const run = async (key: string, sid: string | null, list: CartPending[]) => {
    if (!sid) return;
    setBusy(key);
    try { await onAdd(sid, list); } finally { setBusy(null); }
  };
  return (
    <div className="border-t border-dashed border-amber-200 bg-amber-50/40 px-3 py-2 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-medium text-amber-800">Encargos sin pedir ({items.reduce((s, p) => s + p.quantity, 0)})</p>
        {canManage && !chooseSupplier && addable.length > 1 && (
          <Button size="sm" variant="outline" disabled={locked || busy !== null} onClick={() => void run("all", supplierId, addable)}>
            {busy === "all" && <Loader2 className="w-4 h-4 animate-spin" />}Agregar todos
          </Button>
        )}
      </div>
      {locked && <p className="text-[11px] text-amber-700">Guarda los cambios del pedido antes de agregar.</p>}
      <ul className="space-y-1.5">
        {items.map((p) => {
          const key = `${p.requestId}-${p.variantId ?? p.size}`;
          const sid = chooseSupplier ? target[key] ?? null : supplierId;
          return (
            <li key={key} className="flex items-center gap-2">
              <Thumb url={p.thumbUrl} alt={p.productName} size={36} />
              <div className="min-w-0 flex-1">
                <p className="text-sm text-gray-900 truncate">{p.productName}</p>
                <p className="text-xs text-gray-600 flex flex-wrap items-center gap-x-1.5">
                  {p.colorName && <ColorDot hex={p.colorHex} name={p.colorName} />}
                  {p.size && <span>talla {p.size}</span>}
                  <span className="text-amber-800">· {p.folio}{p.customerName ? ` ${p.customerName}` : ""}</span>
                </p>
                {!p.canAdd && <p className="text-[11px] text-red-600">Esa talla/color no existe en el producto. <Link to={`/products/${p.productId}/edit`} className="underline">Agrégala</Link></p>}
              </div>
              <span className="text-sm font-medium w-6 text-right">{p.quantity}</span>
              {canManage && p.canAdd && (
                <div className="flex items-center gap-1">
                  {chooseSupplier && (
                    <SupplierSelect value={target[key] ?? null} onChange={(v) => setTarget((t) => ({ ...t, [key]: v }))} placeholder="Proveedor…" className={`${selectCls} w-32 py-1`} />
                  )}
                  <Button size="sm" variant="outline" disabled={locked || busy !== null || !sid} onClick={() => void run(key, sid, [p])}>
                    {busy === key && <Loader2 className="w-4 h-4 animate-spin" />}Agregar
                  </Button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

// ── Bloque de un proveedor ────────────────────────────────────────────────────
function SupplierBlock({ block, canManage, onReload, onFinish, onAdd, onChanged }: {
  block: CartBlock; canManage: boolean; onReload: () => Promise<void>; onChanged?: () => void;
  onFinish: (po: PurchaseOrder) => void; onAdd: (supplierId: string, items: CartPending[]) => Promise<void>;
}) {
  const { showToast } = useToast();
  const po = block.draft;
  const [qty, setQty] = useState<Record<string, number>>({});
  const [saving, setSaving] = useState(false);
  useEffect(() => { setQty({}); }, [po?.updatedAt]);

  const dirty = Object.keys(qty).length > 0;
  const q = (lineId: string, base: number) => qty[lineId] ?? base;
  const change = (lineId: string, base: number, n: number) => setQty((m) => {
    const next = { ...m, [lineId]: Math.max(0, Math.min(999, n)) };
    if (next[lineId] === base) delete next[lineId];
    return next;
  });
  const pieces = block.items.reduce((s, it) => s + it.lines.reduce((a, l) => a + q(l.lineId, l.quantity), 0), 0);

  const save = async () => {
    if (!po) return;
    setSaving(true);
    try {
      const lines = po.lines.map((l) => ({ ...l, quantity: qty[l.lineId ?? ""] ?? l.quantity })).filter((l) => l.quantity > 0);
      if (lines.length === 0) {
        await api.changePurchaseOrderStatus(po.id, { status: "CANCELLED", reason: "Se vació en la Caja" });
        showToast("success", `${po.folio} quedó vacío y se canceló`);
      } else {
        await api.updatePurchaseOrder(po.id, { lines: lines.map(toLineInput), updatedAt: po.updatedAt });
        showToast("success", `${po.folio} guardado`);
      }
      onChanged?.(); // Armar pedido se pone al día
    } catch (e) {
      showToast("error", errMsg(e, "No se guardó"));
    } finally {
      setSaving(false);
      await onReload();
    }
  };

  return (
    <div className="border border-gray-200 rounded-lg overflow-hidden">
      <div className="flex items-center justify-between gap-2 px-3 py-2 bg-gray-50">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-gray-900 truncate">{block.supplier?.name ?? "Proveedor"}</p>
          <p className="text-xs text-gray-500">
            {po ? <>{po.folio} · {pares(pieces)} · {money(block.totals.cost)}</> : "Sin pedido en armado"}
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          {block.totals.requestPieces > 0 && <MarkEncargo n={block.totals.requestPieces} />}
          {block.totals.restockPieces > 0 && <MarkResurtido n={block.totals.restockPieces} />}
          {po && <Link to={`/planning/purchase-orders/${po.id}`} className="text-xs text-blue-600 underline whitespace-nowrap ml-1">Ver completo</Link>}
        </div>
      </div>

      {block.items.map((it) => (
        <div key={it.key} className="px-3 py-2 border-t border-gray-100">
          <div className="flex items-center gap-2">
            <Thumb url={it.thumbUrl} alt={it.productName ?? ""} size={44} />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-gray-900 truncate">{it.kind === "manual" ? `✍️ ${it.productName}` : it.productName}</p>
              <p className="text-xs text-gray-500">{it.productSku ? <span className="font-mono">{it.productSku} · </span> : null}{pares(it.lines.reduce((a, l) => a + q(l.lineId, l.quantity), 0))}</p>
            </div>
          </div>
          <ul className="mt-1.5 ml-[52px] space-y-1">
            {it.lines.map((l) => {
              const n = q(l.lineId, l.quantity);
              const changed = n !== l.quantity;
              return (
                <li key={l.lineId} className={`flex flex-wrap items-center gap-x-2 gap-y-1 text-sm ${n === 0 ? "opacity-40 line-through" : ""}`}>
                  <span className="min-w-[110px] flex items-center gap-1.5 text-gray-700">
                    {l.colorName && <ColorDot hex={l.colorHex} name={l.colorName} />}
                    {l.size && <span className="font-medium text-gray-900">{l.size}</span>}
                  </span>
                  {!changed && l.requestQty > 0 && <MarkEncargo n={l.requestQty} title={who(l.requests)} />}
                  {!changed && l.restockQty > 0 && <MarkResurtido n={l.restockQty} />}
                  {!changed && l.requests.length > 0 && <span className="text-[11px] text-amber-800 truncate max-w-[180px]" title={who(l.requests)}>{who(l.requests)}</span>}
                  {changed && <span className="text-[11px] text-gray-400">sin guardar</span>}
                  {canManage ? (
                    <span className="ml-auto flex items-center gap-1">
                      <button type="button" aria-label={`Menos ${it.productName} ${l.colorName ?? ""} ${l.size ?? ""}`} onClick={() => change(l.lineId, l.quantity, n - 1)} disabled={n <= 0}
                        className="w-6 h-6 rounded border border-gray-300 flex items-center justify-center disabled:opacity-30"><Minus className="w-3 h-3" /></button>
                      <span className="w-7 text-center">{n}</span>
                      <button type="button" aria-label={`Más ${it.productName} ${l.colorName ?? ""} ${l.size ?? ""}`} onClick={() => change(l.lineId, l.quantity, n + 1)}
                        className="w-6 h-6 rounded border border-gray-300 flex items-center justify-center"><Plus className="w-3 h-3" /></button>
                      <button type="button" aria-label={`Quitar ${it.productName} ${l.colorName ?? ""} ${l.size ?? ""}`} onClick={() => change(l.lineId, l.quantity, 0)} className="ml-1 text-gray-400 hover:text-red-600"><X className="w-4 h-4" /></button>
                    </span>
                  ) : <span className="ml-auto">{n}</span>}
                </li>
              );
            })}
          </ul>
        </div>
      ))}

      <PendingList items={block.pending} supplierId={block.supplier?.id ?? null} canManage={canManage} locked={dirty} onAdd={onAdd} />

      {canManage && po && (
        <div className="flex flex-wrap items-center justify-end gap-2 px-3 py-2 border-t border-gray-100">
          {dirty && <Button size="sm" variant="outline" onClick={() => setQty({})} disabled={saving}>Deshacer</Button>}
          {dirty
            ? <Button size="sm" onClick={() => void save()} disabled={saving}>{saving && <Loader2 className="w-4 h-4 animate-spin" />}Guardar cambios</Button>
            : <Button size="sm" onClick={() => onFinish(po)}>Terminar pedido</Button>}
        </div>
      )}
    </div>
  );
}

/** Botón "Caja" con el total + panel lateral. `version` cambia cuando se agrega algo desde Armar pedido. */
export function RestockCart({ canManage, version, onChanged }: { canManage: boolean; version: number; onChanged?: () => void }) {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [open, setOpen] = useState(false);
  const [cart, setCart] = useState<Cart | null>(null);
  const [loading, setLoading] = useState(false);
  const [finishing, setFinishing] = useState<PurchaseOrder | null>(null);
  const [sending, setSending] = useState(false);
  const [pdfOpen, setPdfOpen] = useState(false);

  const load = async () => {
    setLoading(true);
    try { setCart(await api.getCart()); }
    catch (e) { showToast("error", errMsg(e, "No se pudo cargar la Caja")); }
    finally { setLoading(false); }
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { void load(); }, [version]);

  const t = cart?.totals;
  const drafts = useMemo(() => (cart?.blocks ?? []).filter((b) => b.draft), [cart]);
  const pdfOrders: PdfOrderRef[] = drafts.map((b) => ({ id: b.draft!.id, folio: b.draft!.folio, supplierName: b.supplier?.name ?? "Proveedor", pendingPieces: b.totals.pendingPieces }));

  /** Agregar encargos sin pedir al pedido del proveedor (se juntan los de la misma variante) */
  const addPending = async (supplierId: string, items: CartPending[]) => {
    const byVariant = new Map<string, { productId: string; variantId: string | null; quantity: number }>();
    for (const p of items) {
      const k = `${p.productId}|${p.variantId ?? ""}`;
      const cur = byVariant.get(k) ?? { productId: p.productId, variantId: p.variantId, quantity: 0 };
      cur.quantity += p.quantity;
      byVariant.set(k, cur);
    }
    try {
      const { order, created } = await api.addLinesToDraft({ supplierId, lines: [...byVariant.values()].map((l) => ({ kind: "catalog" as const, ...l })) });
      const n = items.reduce((s, p) => s + p.quantity, 0);
      showToast("success", `${pares(n)} de encargos en ${order.folio}${created ? " (pedido nuevo)" : ""} · ${order.supplier.name}`);
      onChanged?.();
    } catch (e) {
      showToast("error", errMsg(e, "No se agregó"));
    } finally {
      await load();
    }
  };

  const finish = async () => {
    if (!finishing) return;
    setSending(true);
    try {
      const { order, requestsMoved } = await api.changePurchaseOrderStatus(finishing.id, { status: "SENT" });
      showToast("success", `${order.folio} enviado a ${order.supplier.name}${requestsMoved.length ? ` · ${requestsMoved.length} ${requestsMoved.length === 1 ? "encargo pasó" : "encargos pasaron"} a En resurtido` : ""}`);
      setFinishing(null); setOpen(false);
      onChanged?.();
      navigate(`/planning/purchase-orders/${order.id}`);
    } catch (e) {
      showToast("error", errMsg(e, "No se pudo terminar el pedido"));
    } finally {
      setSending(false);
    }
  };

  const finishingBlock = cart?.blocks.find((b) => b.draft?.id === finishing?.id);
  const finishingRequests = finishingBlock ? [...new Set(finishingBlock.items.flatMap((it) => it.lines.flatMap((l) => l.requests.map((r) => r.folio))))] : [];

  return (
    <>
      <Button variant="outline" onClick={() => { setOpen(true); void load(); }} className="relative">
        <ShoppingBasket className="w-4 h-4" />Caja
        {t && t.pieces > 0 && <span className="ml-1 px-1.5 rounded-full bg-blue-600 text-white text-xs">{pares(t.pieces)}</span>}
        {t && t.pendingPieces > 0 && <span className="px-1.5 rounded-full bg-amber-500 text-white text-xs" title="Encargos sin pedir">+{t.pendingPieces}</span>}
      </Button>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="right" className="w-full sm:max-w-xl overflow-y-auto">
          <SheetHeader>
            <SheetTitle className="flex items-center gap-2"><ShoppingBasket className="w-5 h-5" />Caja de pedidos</SheetTitle>
            <SheetDescription>Todo lo que vas a pedir, por proveedor y por bota. Se guarda solo al agregar.</SheetDescription>
          </SheetHeader>
          <div className="px-4 pb-6 space-y-3">
            {t && (
              <div className="rounded-lg border border-gray-200 p-3 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-lg font-semibold text-gray-900">{pares(t.pieces)} por pedir</span>
                  {t.requestPieces > 0 && <MarkEncargo n={t.requestPieces} />}
                  {t.restockPieces > 0 && <MarkResurtido n={t.restockPieces} />}
                  <span className="text-xs text-gray-500">· {t.suppliers} {t.suppliers === 1 ? "proveedor" : "proveedores"} · {money(t.cost)}</span>
                </div>
                {t.pendingPieces > 0 && (
                  <p className="text-xs text-amber-800 flex items-center gap-1.5"><AlertTriangle className="w-3.5 h-3.5" />{pares(t.pendingPieces)} de encargos todavía sin pedir (abajo, en cada proveedor).</p>
                )}
                {drafts.length > 0 && (
                  <Button size="sm" variant="outline" onClick={() => setPdfOpen(true)}><FileText className="w-4 h-4" />PDF para proveedores</Button>
                )}
              </div>
            )}

            {loading && !cart && <p className="text-sm text-gray-500"><Loader2 className="w-4 h-4 animate-spin inline mr-2" />Cargando…</p>}
            {cart && cart.blocks.length === 0 && cart.noSupplier.length === 0 && cart.unlinked.length === 0 && (
              <p className="text-sm text-gray-400">La Caja está vacía. Escoge modelos en “Armar pedido” y dale “Agregar al pedido”.</p>
            )}

            {cart?.blocks.map((b) => (
              <SupplierBlock key={b.supplier?.id ?? "x"} block={b} canManage={canManage} onReload={load} onFinish={setFinishing} onAdd={addPending} onChanged={onChanged} />
            ))}

            {cart && cart.noSupplier.length > 0 && (
              <div className="border border-gray-200 rounded-lg overflow-hidden">
                <div className="px-3 py-2 bg-gray-50">
                  <p className="text-sm font-semibold text-gray-900">Sin proveedor</p>
                  <p className="text-xs text-gray-500">Encargos de productos sin proveedor asignado. Escoge a quién pedirlos.</p>
                </div>
                <PendingList items={cart.noSupplier} supplierId={null} canManage={canManage} locked={false} onAdd={addPending} chooseSupplier />
              </div>
            )}

            {cart && cart.unlinked.length > 0 && (
              <div className="border border-gray-200 rounded-lg overflow-hidden">
                <div className="px-3 py-2 bg-gray-50">
                  <p className="text-sm font-semibold text-gray-900">Modelos que no están en el catálogo</p>
                  <p className="text-xs text-gray-500">Encargos de modelos nuevos. Dalos de alta en Productos para poder pedirlos.</p>
                </div>
                <ul className="divide-y divide-gray-100">
                  {cart.unlinked.map((u) => (
                    <li key={`${u.requestId}-${u.description}`} className="px-3 py-2 text-sm flex items-center gap-2">
                      <div className="min-w-0 flex-1">
                        <p className="text-gray-900 truncate">✍️ {u.description ?? "Modelo"}</p>
                        <p className="text-xs text-gray-600">{[u.color, u.size && `talla ${u.size}`].filter(Boolean).join(" · ")} <span className="text-amber-800">· {u.folio}{u.customerName ? ` ${u.customerName}` : ""}</span>{u.reason === "PRODUCT_DELETED" && <span className="text-red-600"> · el producto se borró</span>}</p>
                      </div>
                      <span className="font-medium w-6 text-right">{u.quantity}</span>
                      <Link to={`/planning/requests/${u.requestId}`} className="text-xs text-blue-600 underline">Ver encargo</Link>
                      {canManage && <Link to="/products/new" className="text-xs text-blue-600 underline whitespace-nowrap">Dar de alta</Link>}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </SheetContent>
      </Sheet>

      <Dialog open={!!finishing} onOpenChange={(o) => { if (!o) setFinishing(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Terminar pedido {finishing?.folio}</DialogTitle>
            <DialogDescription>
              Se marca como <b>Enviada</b> a {finishing?.supplier.name} ({pares(finishingBlock?.totals.pieces ?? 0)}).
              {finishingRequests.length > 0 && <> Los encargos que cubre ({finishingRequests.join(", ")}) pasan a <b>En resurtido</b>.</>}
              {(finishingBlock?.totals.pendingPieces ?? 0) > 0 && <> Ojo: {finishingBlock!.totals.pendingPieces === 1 ? "queda 1 par" : `quedan ${finishingBlock!.totals.pendingPieces} pares`} de encargos de este proveedor sin agregar.</>}
              {" "}Después te muestro el texto para WhatsApp y el PDF, y ahí registras pagos.
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setFinishing(null)} disabled={sending}>Volver</Button>
            <Button onClick={() => void finish()} disabled={sending}>{sending && <Loader2 className="w-4 h-4 animate-spin" />}Terminar y enviar</Button>
          </div>
        </DialogContent>
      </Dialog>

      <PdfPreviewDialog orders={pdfOrders} open={pdfOpen} onClose={() => setPdfOpen(false)} />
    </>
  );
}
