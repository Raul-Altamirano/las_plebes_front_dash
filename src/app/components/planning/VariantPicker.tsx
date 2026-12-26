// Resurtido por modelo: la fila del producto (foto + SKU principal + resumen) y el modal
// para escoger color y tallas, estilo tienda en línea. Solo aparecen las tallas y colores
// que el producto tiene dados de alta (aunque estén en 0 de stock).
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import { Loader2, Minus, Plus, ShoppingBasket } from "lucide-react";
import { Button } from "../ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "../ui/dialog";
import { ColorDot, Thumb } from "./Thumb";
import { SupplierSelect, selectCls, useSuppliers } from "./CatalogPickers";
import type { RestockRow } from "../../types/restock";

const pares = (n: number) => `${n} ${n === 1 ? "par" : "pares"}`;
const NO_COLOR = "__sin_color__";
const colorKey = (r: RestockRow) => r.colorId ?? r.colorName ?? NO_COLOR;

export function compareSize(a: string | null, b: string | null) {
  const na = parseFloat(a ?? ""), nb = parseFloat(b ?? "");
  if (Number.isFinite(na) && Number.isFinite(nb)) return na - nb;
  if (Number.isFinite(na)) return -1;
  if (Number.isFinite(nb)) return 1;
  return String(a ?? "").localeCompare(String(b ?? ""));
}

/** Colores del producto, cada uno con su foto y sus tallas ordenadas */
export function groupByColor(rows: RestockRow[]) {
  const map = new Map<string, { key: string; name: string | null; hex: string | null; thumbUrl: string | null; rows: RestockRow[] }>();
  for (const r of rows) {
    const k = colorKey(r);
    const g = map.get(k) ?? { key: k, name: r.colorName, hex: r.colorHex, thumbUrl: r.thumbUrl, rows: [] };
    g.rows.push(r);
    map.set(k, g);
  }
  const out = [...map.values()];
  out.forEach((g) => g.rows.sort((a, b) => compareSize(a.size, b.size)));
  return out;
}

// ── Fila del producto ─────────────────────────────────────────────────────────
export function RestockProductCard({ rows, qty, canManage, onOpen }: {
  rows: RestockRow[]; qty: Record<string, number>; canManage: boolean; onOpen: () => void;
}) {
  const first = rows[0];
  const colors = groupByColor(rows);
  const hasVariants = rows.some((r) => r.variantId);
  const out = rows.filter((r) => r.stock <= 0).length;
  const stock = rows.reduce((s, r) => s + r.stock, 0);
  const enc = rows.reduce((s, r) => s + r.pendingRequests, 0);
  const ped = rows.reduce((s, r) => s + r.onOrder, 0);
  const caja = rows.reduce((s, r) => s + (r.inCart ?? 0), 0);
  const sold = rows.reduce((s, r) => s + r.sold, 0);
  const picked = rows.reduce((s, r) => s + (qty[r.key] ?? 0), 0);
  const sizes = new Set(rows.map((r) => r.size).filter(Boolean)).size;

  return (
    <div className={`flex flex-wrap sm:flex-nowrap items-center gap-4 p-3 border-b border-gray-100 last:border-b-0 ${picked > 0 ? "bg-blue-50/50" : "bg-white"}`}>
      <button type="button" onClick={onOpen} className="shrink-0" title="Elegir tallas y colores">
        <Thumb url={first.thumbUrl} alt={first.productName} size={64} />
      </button>
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex flex-wrap items-baseline gap-x-2">
          <button type="button" onClick={onOpen} className="font-medium text-gray-900 hover:underline text-left">{first.productName}</button>
          <span className="text-xs text-gray-500 font-mono">{first.productSku ?? "sin SKU"}</span>
          <span className="text-xs">{first.supplierName ? <span className="text-gray-500">· {first.supplierName}</span> : <span className="text-amber-700">· sin proveedor</span>}</span>
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-gray-600">
          {hasVariants && (
            <span className="inline-flex items-center gap-1">
              {colors.slice(0, 6).map((c) => c.hex
                ? <span key={c.key} className="w-3 h-3 rounded-full border border-gray-300" style={{ background: c.hex }} title={c.name ?? ""} />
                : null)}
              {colors.length} {colors.length === 1 ? "color" : "colores"} · {sizes} {sizes === 1 ? "talla" : "tallas"}
            </span>
          )}
          <span>stock {stock}</span>
          {out > 0 && <span className="text-red-600">{hasVariants ? `${out} de ${rows.length} agotadas` : "agotado"}</span>}
          {enc > 0 && <span className="px-1.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">{enc} en encargos</span>}
          {caja > 0 && <span className="px-1.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">🧺 {caja} en la Caja</span>}
          {ped > 0 && <span className="px-1.5 rounded-full bg-blue-50 text-blue-800 border border-blue-200" title="Ya se mandó al proveedor y no ha llegado">{ped} {ped === 1 ? "pedido" : "pedidos"}</span>}
          {sold > 0 && <span className="text-gray-400">vendido 30 d: {sold}</span>}
        </div>
      </div>
      <div className="flex items-center gap-2 ml-auto">
        {picked > 0 && <span className="text-sm font-medium text-blue-700 whitespace-nowrap" title="Elegidos, todavía no están en la Caja">{pares(picked)} por agregar</span>}
        <Button variant={picked > 0 ? "outline" : "default"} size="sm" onClick={onOpen} disabled={!canManage && picked === 0}>
          {picked > 0 ? "Revisar" : hasVariants ? "Elegir tallas" : "Elegir cantidad"}
        </Button>
      </div>
    </div>
  );
}

// ── Modal: color y tallas ─────────────────────────────────────────────────────
function Stepper({ value, onChange, disabled, label }: { value: number; onChange: (n: number) => void; disabled?: boolean; label: string }) {
  return (
    <div className="flex items-center justify-center gap-1">
      <button type="button" aria-label={`Menos ${label}`} disabled={disabled || value <= 0} onClick={() => onChange(value - 1)}
        className="w-7 h-7 rounded-md border border-gray-300 flex items-center justify-center hover:bg-gray-100 disabled:opacity-30"><Minus className="w-3.5 h-3.5" /></button>
      <input type="number" min={0} max={999} value={value} disabled={disabled} aria-label={label}
        onFocus={(e) => e.target.select()} onChange={(e) => onChange(Number(e.target.value))}
        className="w-10 h-7 text-center text-sm border border-gray-300 rounded-md [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none" />
      <button type="button" aria-label={`Más ${label}`} disabled={disabled || value >= 999} onClick={() => onChange(value + 1)}
        className="w-7 h-7 rounded-md border border-gray-300 flex items-center justify-center hover:bg-gray-100 disabled:opacity-30"><Plus className="w-3.5 h-3.5" /></button>
    </div>
  );
}

export function VariantPickerModal({ rows, qty, canManage, onChange, onClose, onAdd, days }: {
  rows: RestockRow[] | null; qty: Record<string, number>; canManage: boolean; days: number;
  onChange: (key: string, n: number) => void; onClose: () => void;
  /** Guarda lo elegido en el pedido (borrador) del proveedor */
  onAdd: (supplierId: string) => Promise<void>;
}) {
  const colors = useMemo(() => (rows ? groupByColor(rows) : []), [rows]);
  const [colorSel, setColorSel] = useState<string | null>(null);
  const [supplierId, setSupplierId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const suppliers = useSuppliers();
  // Al abrir: el primer color que ya lleve algo, si no el primero
  useEffect(() => {
    if (!rows) return;
    const withQty = colors.find((c) => c.rows.some((r) => (qty[r.key] ?? 0) > 0));
    setColorSel((withQty ?? colors[0])?.key ?? null);
    setSupplierId(rows[0]?.supplierId ?? null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows]);

  if (!rows) return null;
  const first = rows[0];
  const hasVariants = rows.some((r) => r.variantId);
  const current = colors.find((c) => c.key === colorSel) ?? colors[0];
  const total = rows.reduce((s, r) => s + (qty[r.key] ?? 0), 0);
  const perColor = (k: string) => colors.find((c) => c.key === k)?.rows.reduce((s, r) => s + (qty[r.key] ?? 0), 0) ?? 0;
  const set = (key: string, n: number) => onChange(key, Math.max(0, Math.min(999, Math.floor(n) || 0)));

  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center gap-3 pr-6">
            <Thumb url={current?.thumbUrl ?? first.thumbUrl} alt={first.productName} size={72} />
            <div className="min-w-0">
              <DialogTitle className="text-left">{first.productName}</DialogTitle>
              <DialogDescription className="text-left">
                <span className="font-mono">{first.productSku ?? "sin SKU"}</span> · {first.supplierName ?? "sin proveedor"}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {hasVariants && colors.length > 0 && (
          <div className="space-y-2">
            <p className="text-sm text-gray-700">Color: <span className="font-medium">{current?.name ?? "Sin color"}</span></p>
            <div className="flex flex-wrap gap-2">
              {colors.map((c) => {
                const n = perColor(c.key);
                const active = c.key === current?.key;
                const inCaja = c.rows.some((r) => (r.inCart ?? 0) > 0);
                return (
                  <button key={c.key} type="button" onClick={() => setColorSel(c.key)} title={c.name ?? "Sin color"}
                    className={`relative flex flex-col items-center gap-1 p-1 rounded-lg border-2 ${active ? "border-gray-900" : "border-transparent hover:border-gray-300"}`}>
                    <Thumb url={c.thumbUrl} alt={c.name ?? ""} size={52} />
                    <span className="text-xs text-gray-700"><ColorDot hex={c.hex} name={c.name ?? "Sin color"} /></span>
                    {n > 0 && <span className="absolute -top-1 -right-1 min-w-5 h-5 px-1 rounded-full bg-blue-600 text-white text-[11px] flex items-center justify-center">{n}</span>}
                    {inCaja && <span className="absolute -top-1 -left-1 w-3.5 h-3.5 rounded-full bg-emerald-500 border-2 border-white" title="Tiene tallas en la Caja" />}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {current && (
          <div className="space-y-2">
            {hasVariants && (
              <p className="text-sm text-gray-700 flex flex-wrap items-center gap-x-3">
                <span>Tallas <span className="text-gray-400">(stock, encargos, Caja, pedido y vendido {days} d)</span></span>
                <span className="inline-flex items-center gap-1 text-xs text-gray-500"><span className="w-3 h-3 rounded bg-emerald-100 border border-emerald-300" />ya en la Caja</span>
                <span className="inline-flex items-center gap-1 text-xs text-gray-500"><span className="w-3 h-3 rounded bg-blue-100 border border-blue-400" />eligiendo ahora</span>
              </p>
            )}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {current.rows.map((r) => {
                const n = qty[r.key] ?? 0;
                const label = `${first.productName} talla ${r.size ?? ""} ${r.colorName ?? ""}`.trim();
                return (
                  <div key={r.key} className={`rounded-lg border-2 p-2 space-y-1.5 text-center ${
                    (r.inCart ?? 0) > 0 ? (n > 0 ? "border-blue-500 bg-emerald-50" : "border-emerald-300 bg-emerald-50") : n > 0 ? "border-blue-500 bg-blue-50" : "border-gray-200"}`}>
                    <p className="text-lg font-semibold text-gray-900 leading-none">{r.size ?? (hasVariants ? "—" : "Única")}</p>
                    <p className={`text-xs ${r.stock <= 0 ? "text-red-600 font-medium" : "text-gray-600"}`}>{r.stock <= 0 ? "agotado" : `stock ${r.stock}`}</p>
                    <div className="flex flex-wrap justify-center gap-1 min-h-[18px] text-[11px]">
                      {r.pendingRequests > 0 && <span className="px-1 rounded bg-amber-50 text-amber-800 border border-amber-200" title={r.requestFolios.join(", ")}>{r.pendingRequests} enc.</span>}
                      {(r.inCart ?? 0) > 0 && <span className="px-1 rounded bg-emerald-100 text-emerald-800 border border-emerald-300" title={(r.inCartFolios ?? []).join(", ")}>🧺 {r.inCart} en Caja</span>}
                      {r.onOrder > 0 && <span className="px-1 rounded bg-white text-blue-800 border border-blue-200" title={`Ya pedido: ${r.onOrderFolios.join(", ")}`}>{r.onOrder} {r.onOrder === 1 ? "pedido" : "pedidos"}</span>}
                      {r.sold > 0 && <span className="text-gray-400">vend. {r.sold}</span>}
                    </div>
                    <Stepper value={n} onChange={(v) => set(r.key, v)} disabled={!canManage} label={`Pedir ${label}`} />
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-gray-100">
          <Link to={`/products/${first.productId}/edit`} className="text-xs text-blue-600 underline">¿Falta una talla o color? Agrégalo en el producto</Link>
          {total > 0 && canManage && (
            <button type="button" className="text-xs text-gray-500 underline" onClick={() => rows.forEach((r) => onChange(r.key, 0))}>Quitar todo</button>
          )}
          <span className="ml-auto text-sm text-gray-700">{total > 0 ? <>Llevas <b>{pares(total)}</b></> : "Nada elegido"}</span>
        </div>
        {canManage && (
          <div className="flex flex-wrap items-center gap-2 -mt-1">
            {!first.supplierId && (
              <SupplierSelect value={supplierId} onChange={setSupplierId} placeholder="Sin proveedor → elige…" className={`${selectCls} sm:w-56`} />
            )}
            <Button variant="outline" className="ml-auto" onClick={onClose} disabled={adding}>Cerrar</Button>
            <Button disabled={adding || total === 0 || !supplierId}
              onClick={async () => { if (!supplierId) return; setAdding(true); try { await onAdd(supplierId); } finally { setAdding(false); } }}>
              {adding ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShoppingBasket className="w-4 h-4" />}
              Agregar al pedido de {first.supplierName ?? suppliers.find((x) => x.id === supplierId)?.name ?? "…"}
            </Button>
          </div>
        )}
        {!canManage && <div className="flex justify-end"><Button variant="outline" onClick={onClose}>Cerrar</Button></div>}
      </DialogContent>
    </Dialog>
  );
}
