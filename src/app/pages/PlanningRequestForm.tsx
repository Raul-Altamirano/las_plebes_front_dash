// Nuevo / editar encargo.
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { ChevronLeft, Plus, X } from "lucide-react";
import { usePlanning } from "../store/PlanningContext";
import { useProductsStore } from "../store/ProductsContext";
import { useToast } from "../store/ToastContext";
import { useEnsureLoaded } from "../hooks/useEnsureLoaded";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import {
  DEPOSIT_METHOD_LABEL, EDITABLE_LINE_STATUSES, type DepositMethod, type PlanningRequest, type RequestLine,
} from "../types/planning";
import type { Product } from "../types/product";

const selectCls = "w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none bg-white disabled:bg-gray-50";
const newLine = (kind: RequestLine["kind"] = "catalog"): RequestLine => ({ kind, quantity: 1, productId: null, size: null, color: null, description: null });

function LineEditor({ line, products, disabled, onChange, onRemove, index }: {
  line: RequestLine; products: Product[]; disabled: boolean; index: number;
  onChange: (l: RequestLine) => void; onRemove: () => void;
}) {
  const [query, setQuery] = useState("");
  const product = products.find((p) => p.id === line.productId);
  const variants = product?.variants ?? [];
  const sizes = Array.from(new Set(variants.map((v) => v.size).filter(Boolean))) as string[];
  const colorsForSize = Array.from(new Set(variants.filter((v) => !line.size || v.size === line.size).map((v) => v.color).filter(Boolean))) as string[];

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q ? products.filter((p) => `${p.name} ${p.sku}`.toLowerCase().includes(q)) : products;
    return list.slice(0, 50);
  }, [products, query]);

  // Variante que coincide con talla y color → su SKU e id
  const setPart = (patch: Partial<RequestLine>) => {
    const next = { ...line, ...patch };
    const v = (products.find((p) => p.id === next.productId)?.variants ?? [])
      .find((x) => (!next.size || x.size === next.size) && (!next.color || x.color === next.color));
    onChange({ ...next, sku: v?.sku ?? (next.productId ? products.find((p) => p.id === next.productId)?.sku ?? null : null), variantId: v?.id ?? null, colorId: v?.colorId ?? null });
  };

  return (
    <div className="border border-gray-200 rounded-lg p-3 space-y-2">
      <div className="flex items-center gap-3 text-sm">
        <span className="font-medium text-gray-700">Línea {index + 1}</span>
        <label className="flex items-center gap-1"><input type="radio" checked={line.kind === "catalog"} disabled={disabled} onChange={() => onChange({ ...newLine("catalog"), quantity: line.quantity })} />Del catálogo</label>
        <label className="flex items-center gap-1"><input type="radio" checked={line.kind === "manual"} disabled={disabled} onChange={() => onChange({ ...newLine("manual"), quantity: line.quantity })} />Modelo nuevo</label>
        <button type="button" onClick={onRemove} disabled={disabled} className="ml-auto text-gray-400 hover:text-red-600" title="Quitar línea"><X className="w-4 h-4" /></button>
      </div>

      {line.kind === "catalog" ? (
        <div className="grid grid-cols-1 md:grid-cols-[2fr_1fr_1fr_80px] gap-2">
          <div className="space-y-1">
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar producto por nombre o SKU" disabled={disabled} />
            <select className={selectCls} value={line.productId ?? ""} disabled={disabled}
              onChange={(e) => { const p = products.find((x) => x.id === e.target.value); setPart({ productId: e.target.value || null, productName: p?.name ?? null, size: null, color: null }); }}>
              <option value="">— Elige el producto —</option>
              {line.productId && !matches.some((p) => p.id === line.productId) && <option value={line.productId}>{line.productName ?? line.sku ?? line.productId}</option>}
              {matches.map((p) => <option key={p.id} value={p.id}>{p.name} · {p.sku}</option>)}
            </select>
          </div>
          {sizes.length > 0 ? (
            <select className={selectCls} value={line.size ?? ""} disabled={disabled || !product} onChange={(e) => setPart({ size: e.target.value || null, color: null })}>
              <option value="">Talla</option>
              {sizes.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          ) : (
            <Input value={line.size ?? ""} onChange={(e) => setPart({ size: e.target.value || null })} placeholder="Talla" disabled={disabled || !line.productId} />
          )}
          {colorsForSize.length > 0 ? (
            <select className={selectCls} value={line.color ?? ""} disabled={disabled || !product} onChange={(e) => setPart({ color: e.target.value || null })}>
              <option value="">Color</option>
              {colorsForSize.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          ) : (
            <Input value={line.color ?? ""} onChange={(e) => setPart({ color: e.target.value || null })} placeholder="Color" disabled={disabled || !line.productId} />
          )}
          <Input type="number" min={1} max={99} value={line.quantity} disabled={disabled}
            onChange={(e) => onChange({ ...line, quantity: Math.max(1, Math.min(99, Number(e.target.value) || 1)) })} />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-[2fr_1fr_1fr_80px] gap-2">
          <Input value={line.description ?? ""} onChange={(e) => onChange({ ...line, description: e.target.value })} placeholder="Describe el modelo (ej. vaquera roja con flecos)" disabled={disabled} />
          <Input value={line.size ?? ""} onChange={(e) => onChange({ ...line, size: e.target.value || null })} placeholder="Talla" disabled={disabled} />
          <Input value={line.color ?? ""} onChange={(e) => onChange({ ...line, color: e.target.value || null })} placeholder="Color" disabled={disabled} />
          <Input type="number" min={1} max={99} value={line.quantity} disabled={disabled}
            onChange={(e) => onChange({ ...line, quantity: Math.max(1, Math.min(99, Number(e.target.value) || 1)) })} />
        </div>
      )}
      <Input value={line.note ?? ""} onChange={(e) => onChange({ ...line, note: e.target.value || null })} placeholder="Nota de la línea (opcional)" disabled={disabled} />
    </div>
  );
}

export default function PlanningRequestForm() {
  const { id } = useParams<{ id: string }>();
  const isEdit = !!id;
  const navigate = useNavigate();
  const { getById, fetchOne, createRequest, updateRequest } = usePlanning();
  const { products, ensureLoaded: ensureProducts } = useProductsStore();
  const { showToast } = useToast();
  useEnsureLoaded(ensureProducts);

  const [loaded, setLoaded] = useState<PlanningRequest | null>(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [lines, setLines] = useState<RequestLine[]>([newLine()]);
  const [hasDeposit, setHasDeposit] = useState(false);
  const [depositAmount, setDepositAmount] = useState("");
  const [depositMethod, setDepositMethod] = useState<DepositMethod>("TRANSFER");
  const [dueDate, setDueDate] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Editar: cargar el encargo (de memoria o del backend)
  useEffect(() => {
    if (!isEdit || !id) return;
    const apply = (r: PlanningRequest) => {
      setLoaded(r);
      setName(r.customer.name); setPhone(r.customer.phone ?? "");
      setLines(r.lines.length ? r.lines : [newLine()]);
      setHasDeposit(!!r.deposit); setDepositAmount(r.deposit ? String(r.deposit.amount) : ""); setDepositMethod(r.deposit?.method ?? "TRANSFER");
      setDueDate(r.dueDate ? r.dueDate.slice(0, 10) : ""); setNotes(r.notes ?? "");
    };
    const mem = getById(id);
    if (mem) { apply(mem); return; }
    fetchOne(id).then(apply).catch(() => { showToast("error", "Encargo no encontrado"); navigate("/planning"); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, isEdit]);

  const linesLocked = isEdit && !!loaded && !EDITABLE_LINE_STATUSES.includes(loaded.status);
  const activeProducts = useMemo(() => products.filter((p) => !(p as any).deletedAt), [products]);

  const problems = (): string | null => {
    if (!name.trim()) return "Escribe el nombre de la clienta";
    if (lines.length === 0) return "Agrega al menos una línea";
    for (const [i, l] of lines.entries()) {
      if (l.kind === "catalog" && !l.productId) return `Línea ${i + 1}: elige el producto`;
      if (l.kind === "manual" && !l.description?.trim()) return `Línea ${i + 1}: describe el modelo`;
    }
    if (hasDeposit && !(Number(depositAmount) > 0)) return "El anticipo debe ser mayor a 0";
    return null;
  };

  const save = async () => {
    const p = problems();
    if (p) { setFormError(p); return; }
    setSaving(true); setFormError(null);
    const body = {
      customer: { name: name.trim(), phone: phone.trim() || null },
      ...(linesLocked ? {} : { lines }),
      deposit: hasDeposit ? { amount: Number(depositAmount), method: depositMethod, paidAt: loaded?.deposit?.paidAt } : null,
      dueDate: dueDate || null,
      notes: notes.trim() || null,
    };
    try {
      const r = isEdit ? await updateRequest(id!, body) : await createRequest(body as any);
      showToast("success", isEdit ? `Encargo ${r.folio} guardado` : `Encargo ${r.folio} creado`);
      navigate(`/planning/requests/${r.id}`);
    } catch (e: any) {
      setFormError(e?.message ?? "No se pudo guardar el encargo");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5 max-w-4xl">
      <Link to={isEdit ? `/planning/requests/${id}` : "/planning"} className="text-sm text-blue-600 inline-flex items-center"><ChevronLeft className="w-4 h-4" />{isEdit ? "Encargo" : "Planeación"}</Link>
      <h1 className="text-2xl font-semibold text-gray-900">{isEdit ? `Editar encargo ${loaded?.folio ?? ""}` : "Nuevo encargo"}</h1>

      <div className="bg-white border border-gray-200 rounded-lg p-5 space-y-3">
        <p className="text-base font-semibold text-gray-900">Clienta</p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="space-y-1"><Label htmlFor="req-name">Nombre *</Label><Input id="req-name" value={name} onChange={(e) => setName(e.target.value)} disabled={saving} /></div>
          <div className="space-y-1"><Label htmlFor="req-phone">WhatsApp</Label><Input id="req-phone" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="33 1234 5678" disabled={saving} /></div>
        </div>
      </div>

      <div className="bg-white border border-gray-200 rounded-lg p-5 space-y-3">
        <div className="flex items-center justify-between">
          <p className="text-base font-semibold text-gray-900">Qué pide</p>
          {!linesLocked && (
            <div className="flex gap-2">
              <Button type="button" variant="outline" size="sm" disabled={saving} onClick={() => setLines([...lines, newLine("catalog")])}><Plus className="w-4 h-4 mr-1" />Del catálogo</Button>
              <Button type="button" variant="outline" size="sm" disabled={saving} onClick={() => setLines([...lines, newLine("manual")])}><Plus className="w-4 h-4 mr-1" />Modelo nuevo</Button>
            </div>
          )}
        </div>
        {linesLocked && <p className="text-xs text-amber-700">Este encargo ya llegó o se cerró: las líneas ya no se cambian.</p>}
        {lines.map((l, i) => (
          <LineEditor key={l.lineId ?? i} index={i} line={l} products={activeProducts} disabled={saving || linesLocked}
            onChange={(nl) => setLines(lines.map((x, j) => (j === i ? nl : x)))}
            onRemove={() => setLines(lines.filter((_, j) => j !== i))} />
        ))}
        {lines.length === 0 && <p className="text-sm text-gray-400">Agrega al menos una línea.</p>}
      </div>

      <div className="bg-white border border-gray-200 rounded-lg p-5 space-y-3">
        <p className="text-base font-semibold text-gray-900">Anticipo y fecha</p>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={hasDeposit} onChange={(e) => setHasDeposit(e.target.checked)} disabled={saving} />Dejó anticipo</label>
        {hasDeposit && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="space-y-1"><Label htmlFor="req-dep">Monto</Label><Input id="req-dep" type="number" min={1} value={depositAmount} onChange={(e) => setDepositAmount(e.target.value)} disabled={saving} /></div>
            <div className="space-y-1"><Label>Método</Label>
              <select className={selectCls} value={depositMethod} onChange={(e) => setDepositMethod(e.target.value as DepositMethod)} disabled={saving}>
                {(Object.keys(DEPOSIT_METHOD_LABEL) as DepositMethod[]).map((m) => <option key={m} value={m}>{DEPOSIT_METHOD_LABEL[m]}</option>)}
              </select>
            </div>
          </div>
        )}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="space-y-1"><Label htmlFor="req-due">Fecha compromiso</Label><Input id="req-due" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} disabled={saving} /></div>
        </div>
        <div className="space-y-1"><Label htmlFor="req-notes">Notas</Label>
          <textarea id="req-notes" className={`${selectCls} min-h-[70px]`} value={notes} onChange={(e) => setNotes(e.target.value)} disabled={saving} />
        </div>
      </div>

      {formError && <p className="text-sm text-red-600">{formError}</p>}
      <div className="flex justify-end gap-2">
        <Button variant="outline" onClick={() => navigate(isEdit ? `/planning/requests/${id}` : "/planning")} disabled={saving}>Cancelar</Button>
        <Button onClick={save} disabled={saving}>{saving ? "Guardando…" : isEdit ? "Guardar" : "Crear encargo"}</Button>
      </div>
    </div>
  );
}
