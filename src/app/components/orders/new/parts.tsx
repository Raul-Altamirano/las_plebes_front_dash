// Piezas del pedido manual. Las usan igual el celular (tarjetas) y el escritorio (dos columnas).
import { useMemo, useState, type ReactNode } from "react";
import { Link } from "react-router";
import { Loader2, Minus, PencilLine, Plus, Search, X } from "lucide-react";
import type { PaymentMethod } from "../../../services/ordersApi";
import { useAuth } from "../../../store/AuthContext";
import { Thumb } from "../../planning/Thumb";
import { money, parseMoney, searchCatalog, type PickOption, type PickProduct } from "./catalog";
import { linePrice, maxQty, type OrderDraftApi } from "./useOrderDraft";
import { digits, useCustomerLookup, type KnownCustomer } from "./useCustomerLookup";

const field = "w-full min-h-11 px-3 border border-gray-300 rounded-lg bg-white text-base sm:text-sm text-gray-900 placeholder:text-gray-500 focus:outline-none focus:ring-2 focus:ring-emerald-600";
const dashed = "w-full min-h-11 rounded-lg border border-dashed border-gray-400 bg-white text-sm font-semibold text-gray-700 hover:bg-gray-50";
const heading = "text-sm font-bold text-gray-700";
const PAGE = 40;

/** "2 pares" si todo son tallas; si no, "2 piezas" */
export function piecesLabel(d: OrderDraftApi["draft"], n: number) {
  const pairs = d.lines.length > 0 && d.lines.every((l) => l.option?.isSize && /^\d/.test(l.option.size ?? ""));
  const [one, many] = pairs ? ["par", "pares"] : ["pieza", "piezas"];
  return `${n} ${n === 1 ? one : many}`;
}

const priceLabel = (p: PickProduct) => (p.minPrice === p.maxPrice ? money(p.minPrice) : `desde ${money(p.minPrice)}`);

function summary(p: PickProduct) {
  const colors = p.colors.filter((c) => c.name).length;
  const names = p.optionNames;
  const options = names.length === 0 ? null
    : p.optionLabel !== "Talla" ? `${names.length} ${names.length === 1 ? "modelo" : "modelos"}`
    : names.length === 1 ? `talla ${names[0]}` : `${names.length} tallas`;
  return [colors > 1 && `${colors} colores`, options].filter(Boolean).join(" · ");
}

function Count({ n, className }: { n: number; className: string }) {
  if (n <= 0) return null;
  return <span className={`absolute min-w-6 h-6 px-1.5 rounded-full bg-emerald-700 text-white text-xs font-bold flex items-center justify-center ${className}`}>{n}</span>;
}

// ── Productos ─────────────────────────────────────────────────────────────────
export function ProductPicker({ catalog, api, selectedId, onOpen, loading, error, onRetry, onManual, gridClass, autoFocus }: {
  catalog: PickProduct[]; api: OrderDraftApi; selectedId: string | null;
  onOpen: (p: PickProduct, colorKey?: string) => void;
  loading: boolean; error: string | null; onRetry: () => void; onManual?: () => void;
  gridClass: string; autoFocus?: boolean;
}) {
  const [query, setQuery] = useState("");
  const [shown, setShown] = useState(PAGE);
  const hits = useMemo(() => searchCatalog(catalog, query), [catalog, query]);
  const inOrder = useMemo(() => {
    const m = new Map<string, number>();
    api.draft.lines.forEach((l) => l.option && m.set(l.option.productId, (m.get(l.option.productId) ?? 0) + l.qty));
    return m;
  }, [api.draft.lines]);

  return (
    <div className="space-y-3">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
        <input type="text" inputMode="search" enterKeyHint="search" autoComplete="off" autoFocus={autoFocus} aria-label="Buscar producto"
          placeholder="Nombre, talla y color juntos" value={query} onChange={(e) => { setQuery(e.target.value); setShown(PAGE); }}
          className={`${field} min-h-12 pl-9 pr-11`} />
        {query && <button type="button" aria-label="Borrar búsqueda" onClick={() => setQuery("")} className="absolute right-0 top-0 w-11 h-12 flex items-center justify-center text-gray-500"><X className="w-4 h-4" /></button>}
      </div>

      {catalog.length === 0 && loading && <p className="py-8 flex items-center justify-center gap-2 text-sm text-gray-600"><Loader2 className="w-4 h-4 animate-spin" />Cargando productos…</p>}
      {catalog.length === 0 && !loading && error && (
        <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800 space-y-2">
          <p>No se cargaron los productos: {error}</p>
          <button type="button" onClick={onRetry} className="min-h-11 px-4 rounded-lg border border-red-300 bg-white font-semibold">Reintentar</button>
        </div>
      )}
      {catalog.length === 0 && !loading && !error && <p className="py-6 text-center text-sm text-gray-600">Todavía no hay productos.</p>}
      {catalog.length > 0 && hits.length === 0 && <p className="py-4 text-sm text-gray-600">No hay productos con “{query}”. Puedes escribirlo a mano.</p>}

      <div className={`grid gap-3 ${gridClass}`}>
        {hits.slice(0, shown).map(({ product: p, colorKey, quick, soldOut }) => (
          <div key={p.id} className={`rounded-xl border-2 bg-white p-2 flex flex-col gap-2 ${selectedId === p.id ? "border-emerald-700" : "border-gray-200"}`}>
            <button type="button" onClick={() => onOpen(p, colorKey)} disabled={!!p.single && p.stock === 0}
              className="relative text-left flex flex-col gap-1.5 disabled:opacity-60">
              <ProductPhoto url={p.image} />
              <Count n={inOrder.get(p.id) ?? 0} className="top-1.5 right-1.5" />
              <span className="text-sm font-semibold text-gray-900 leading-tight break-words">{p.name}</span>
              <span className="text-sm font-bold text-gray-900">{priceLabel(p)}</span>
              <span className={`text-xs ${p.stock > 0 ? "text-gray-600" : "text-red-700 font-semibold"}`}>
                {p.stock <= 0 ? "Sin existencia" : p.single ? `Hay ${p.stock} · un toque agrega` : summary(p)}
              </span>
            </button>
            {quick.map((o) => {
              const full = api.qtyOf(o.key) >= o.stock;
              return (
                <button key={o.key} type="button" disabled={full} onClick={() => api.add(o)}
                  className="min-h-11 px-2 rounded-lg border border-emerald-700 bg-emerald-50 text-emerald-900 text-sm font-bold disabled:opacity-60">
                  {full ? `Ya llevas ${o.stock}` : "+"} {[o.size, o.color].filter(Boolean).join(" · ") || "Agregar"}
                </button>
              );
            })}
            {soldOut && <span className="text-xs text-red-700 font-semibold">Esa opción está agotada</span>}
          </div>
        ))}
      </div>
      {hits.length > shown && <button type="button" onClick={() => setShown((n) => n + PAGE)} className={dashed}>Ver más ({hits.length - shown})</button>}
      {onManual && <button type="button" onClick={onManual} className={dashed}>+ Escribir un renglón a mano</button>}
    </div>
  );
}

function ProductPhoto({ url }: { url?: string }) {
  const [broken, setBroken] = useState(false);
  return (
    <span className="block w-full aspect-square rounded-lg bg-gray-100 overflow-hidden">
      {url && !broken
        ? <img src={url} alt="" loading="lazy" draggable={false} onError={() => setBroken(true)} className="w-full h-full object-cover" />
        : <span className="w-full h-full flex items-center justify-center text-xs text-gray-500">Sin foto</span>}
    </span>
  );
}

// ── Color y talla ─────────────────────────────────────────────────────────────
export function OptionPicker({ product, colorKey, onColor, api, optionClass }: {
  product: PickProduct; colorKey: string | null; onColor: (key: string) => void; api: OrderDraftApi; optionClass: string;
}) {
  const { hasPermission } = useAuth();
  const [notice, setNotice] = useState<{ text: string; request: boolean; at: string } | null>(null);
  const color = product.colors.find((c) => c.key === colorKey) ?? product.colors[0];
  if (!color) return null;
  const at = `${product.id}:${color.key}`;
  const named = product.colors.filter((c) => c.name);

  const tap = (o: PickOption) => {
    const what = [o.size && `${product.optionLabel.toLowerCase()} ${o.size}`, o.color].filter(Boolean).join(", ") || product.name;
    if (o.stock <= 0) return setNotice({ text: `No hay existencia de ${what}.`, request: true, at });
    if (api.qtyOf(o.key) >= o.stock) return setNotice({ text: `Solo hay ${o.stock} de ${what}.`, request: false, at });
    setNotice(null);
    api.add(o);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-base sm:text-lg font-bold text-gray-900 min-w-0 break-words">{product.name}</p>
        <p className="text-base sm:text-lg font-bold text-gray-900 shrink-0">{color.options.every((o) => o.price === color.options[0].price) ? money(color.options[0].price) : priceLabel(product)}</p>
      </div>

      {named.length > 0 && (
        <div className="space-y-2">
          <p className="text-sm text-gray-700">Color: <b>{color.name ?? "Sin color"}</b></p>
          <div className="flex flex-wrap gap-2">
            {product.colors.map((c) => (
              <button key={c.key} type="button" aria-pressed={c.key === color.key} onClick={() => { onColor(c.key); setNotice(null); }}
                className={`relative p-1 rounded-xl border-2 flex flex-col items-center gap-1 ${c.key === color.key ? "border-gray-900" : "border-gray-200 hover:border-gray-400"}`}>
                <Thumb url={c.image} alt="" size={60} />
                <span className="text-xs text-gray-700 max-w-[72px] truncate">{c.name ?? "Sin color"}</span>
                <Count n={c.options.reduce((s, o) => s + api.qtyOf(o.key), 0)} className="-top-2 -right-1.5" />
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="space-y-2">
        <p className="text-sm text-gray-700"><b>{product.optionNames.length ? product.optionLabel : "Cantidad"}</b> · cada toque agrega 1</p>
        <div className={`grid gap-2 ${optionClass}`}>
          {color.options.map((o) => {
            const n = api.qtyOf(o.key), out = o.stock <= 0;
            return (
              <button key={o.key} type="button" onClick={() => tap(o)}
                className={`relative min-h-[60px] px-1 py-1.5 rounded-xl border-2 flex flex-col items-center justify-center gap-0.5 ${
                  n > 0 ? "border-emerald-700 bg-emerald-50" : out ? "border-dashed border-gray-300 bg-gray-100 text-gray-600" : "border-gray-300 bg-white hover:border-gray-500"}`}>
                <span className={`font-bold leading-tight ${o.label.length > 5 ? "text-xs" : "text-lg"}`}>{o.label}</span>
                <span className="text-xs text-gray-600">{out ? "agotado" : `hay ${o.stock}`}</span>
                <Count n={n} className="-top-2 -right-1.5" />
              </button>
            );
          })}
        </div>
      </div>

      {notice?.at === at && (
        <p role="status" className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-sm text-amber-900">
          {notice.text}{" "}
          {notice.request && hasPermission("planning:manage") && <Link to="/planning/requests/new" className="font-bold underline">Hacer un encargo</Link>}
        </p>
      )}
    </div>
  );
}

// ── Renglones ─────────────────────────────────────────────────────────────────
export function OrderLines({ api, showErrors }: { api: OrderDraftApi; showErrors: boolean }) {
  const { draft, updateLine, addManual } = api;
  const step = "w-10 h-10 rounded-lg border border-gray-300 bg-white flex items-center justify-center hover:bg-gray-50 disabled:opacity-40";
  return (
    <div className="space-y-3">
      {draft.lines.length === 0 && <p className="py-6 text-center text-sm text-gray-600">Toca un producto para empezar.</p>}
      <ul className="divide-y divide-gray-200">
        {draft.lines.map((l) => {
          const max = maxQty(l);
          const label = l.option ? [l.option.productName, l.option.size, l.option.color].filter(Boolean).join(" ") : l.name || "renglón a mano";
          const noPrice = showErrors && parseMoney(l.price) === null;
          return (
            <li key={l.key} className="py-3 flex gap-3">
              {l.option
                ? <Thumb url={l.option.image} alt="" size={52} />
                : <span className="w-[52px] h-[52px] shrink-0 rounded-md bg-gray-100 border border-gray-200 flex items-center justify-center"><PencilLine className="w-5 h-5 text-gray-600" /></span>}
              <div className="flex-1 min-w-0 space-y-2">
                {l.option ? (
                  <div className="flex justify-between gap-2 text-sm">
                    <span className="min-w-0"><span className="font-semibold text-gray-900 break-words">{l.option.productName}</span><br />
                      <span className="text-gray-600">{[l.option.color, l.option.size && (l.option.isSize ? `Talla ${l.option.size}` : l.option.size)].filter(Boolean).join(" · ")}</span></span>
                    <b className="shrink-0">{money(linePrice(l) * l.qty)}</b>
                  </div>
                ) : (
                  <input type="text" aria-label="Qué es" placeholder="¿Qué vendiste?" value={l.name} onChange={(e) => updateLine(l.key, { name: e.target.value })}
                    className={`${field} ${showErrors && !l.name.trim() ? "border-red-500" : ""}`} />
                )}
                <div className="flex items-center gap-1">
                  <button type="button" aria-label={l.qty === 1 ? `Quitar ${label}` : `Una menos de ${label}`} onClick={() => updateLine(l.key, { qty: l.qty - 1 })} className={step}>
                    {l.qty === 1 ? <X className="w-4 h-4" /> : <Minus className="w-4 h-4" />}</button>
                  <span className="w-7 text-center text-base font-bold" aria-live="polite">{l.qty}</span>
                  <button type="button" aria-label={`Una más de ${label}`} disabled={l.qty >= max} onClick={() => updateLine(l.key, { qty: l.qty + 1 })} className={step}><Plus className="w-4 h-4" /></button>
                  <label className="ml-auto flex items-center gap-1 text-sm text-gray-600">$
                    <input type="text" inputMode="decimal" aria-label={`Precio de ${label}`} value={l.price} onFocus={(e) => e.target.select()}
                      onChange={(e) => updateLine(l.key, { price: e.target.value.replace(/[^\d.,]/g, "") })}
                      className={`w-20 h-10 px-2 text-right border rounded-lg text-base font-semibold text-gray-900 focus:outline-none focus:ring-2 focus:ring-emerald-600 ${noPrice ? "border-red-500" : "border-gray-300"}`} />
                  </label>
                </div>
                {l.option && l.qty >= max && <p className="text-xs text-amber-800">{max === 1 ? "Es la última que hay." : `Son todas las que hay (${max}).`}</p>}
              </div>
            </li>
          );
        })}
      </ul>
      <button type="button" onClick={addManual} className={dashed}>+ Escribir un renglón a mano</button>
    </div>
  );
}

// ── Cliente ───────────────────────────────────────────────────────────────────
const boughtText = (c: KnownCustomer) => [
  `${c.orders}${c.more ? " o más" : ""} ${c.orders === 1 && !c.more ? "pedido" : "pedidos"}`,
  c.size && (c.sizeIsUsual ? `casi siempre talla ${c.size}` : `se ha llevado talla ${c.size}`),
].filter(Boolean).join(", ");

export function CustomerFields({ api, title = true }: { api: OrderDraftApi; title?: boolean }) {
  const { draft, patch } = api;
  const [term, setTerm] = useState("");
  const [picked, setPicked] = useState<KnownCustomer | null>(null);
  const found = useCustomerLookup(term);
  const same = (c: KnownCustomer) => (digits(c.phone) ? digits(c.phone) === digits(draft.phone) : c.name === draft.name.trim());
  const known = picked && same(picked) ? picked : found.find((c) => digits(c.phone).length === 10 && digits(c.phone) === digits(draft.phone));
  const choose = (c: KnownCustomer) => { patch({ name: c.name, phone: c.phone, email: c.email }); setPicked(c); setTerm(""); };
  const options = known && known.name === draft.name.trim() ? [] : found.slice(0, 4);

  return (
    <div className="space-y-2">
      {title && <h3 className={heading}>Cliente <span className="font-normal">(opcional)</span></h3>}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <input type="tel" autoComplete="off" aria-label="WhatsApp" placeholder="WhatsApp" value={draft.phone} onChange={(e) => { patch({ phone: e.target.value }); setTerm(e.target.value); }} className={field} />
        <input type="text" autoComplete="off" aria-label="Nombre" placeholder="Nombre" value={draft.name} onChange={(e) => { patch({ name: e.target.value }); setTerm(e.target.value); }} className={field} />
      </div>
      {options.length > 0 && (
        <ul aria-label="Ya te han comprado" className="rounded-lg border border-gray-200 divide-y divide-gray-200 overflow-hidden">
          {options.map((c) => (
            <li key={c.key}>
              <button type="button" onClick={() => choose(c)} className="w-full min-h-12 px-3 py-2 text-left bg-white hover:bg-emerald-50">
                <span className="block text-sm font-semibold text-gray-900">{c.name || c.phone}</span>
                <span className="block text-xs text-gray-600">{[c.name && c.phone, c.orders > 0 && boughtText(c)].filter(Boolean).join(" · ")}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {known && known.orders > 0 && options.length === 0 && <p className="text-sm text-emerald-800">Ya te ha comprado: {boughtText(known)}.</p>}
      <input type="email" autoComplete="off" aria-label="Correo" placeholder="Correo (opcional)" value={draft.email} onChange={(e) => patch({ email: e.target.value })} className={field} />
    </div>
  );
}

// ── Entrega y cobro ───────────────────────────────────────────────────────────
function Segmented<T extends string | boolean>({ label, value, options, onChange, className = "flex" }: {
  label: string; value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; className?: string;
}) {
  return (
    <div role="group" aria-label={label} className={`${className} gap-1.5`}>
      {options.map((o) => (
        <button key={String(o.value)} type="button" aria-pressed={o.value === value} onClick={() => onChange(o.value)}
          className={`flex-1 min-h-11 px-2 rounded-lg border text-sm font-semibold ${o.value === value ? "bg-gray-900 border-gray-900 text-white" : "bg-white border-gray-300 text-gray-700 hover:bg-gray-50"}`}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

const moneyText = (v: string) => v.replace(/[^\d.,]/g, "");

export function DeliveryFields({ api }: { api: OrderDraftApi }) {
  const { draft, patch } = api;
  return (
    <div className="space-y-2">
      <h3 className={heading}>Entrega</h3>
      <Segmented label="Entrega" value={draft.delivery} onChange={(delivery) => patch({ delivery })}
        options={[{ value: "store", label: "En persona" }, { value: "ship", label: "Envío" }]} />
      {draft.delivery === "ship" && (
        <div className="space-y-2">
          <input type="text" aria-label="Calle y número" placeholder="Calle, número y colonia" value={draft.line1} onChange={(e) => patch({ line1: e.target.value })} className={field} />
          <div className="grid grid-cols-2 gap-2">
            <input type="text" aria-label="Ciudad o alcaldía" placeholder="Ciudad o alcaldía" value={draft.city} onChange={(e) => patch({ city: e.target.value })} className={field} />
            <input type="text" inputMode="numeric" aria-label="Código postal" placeholder="C.P." maxLength={5} value={draft.cp} onChange={(e) => patch({ cp: e.target.value.replace(/\D/g, "") })} className={field} />
          </div>
          <input type="text" aria-label="Referencias" placeholder="Referencias" value={draft.reference} onChange={(e) => patch({ reference: e.target.value })} className={field} />
          <MoneyRow label="Costo de envío" value={draft.shipping} onChange={(shipping) => patch({ shipping })} />
        </div>
      )}
    </div>
  );
}

function MoneyRow({ label, value, onChange, error }: { label: string; value: string; onChange: (v: string) => void; error?: boolean }) {
  return (
    <label className="flex items-center justify-between gap-3 text-sm text-gray-700">{label}
      <span className="flex items-center gap-1">$<input type="text" inputMode="decimal" placeholder="0" value={value} onChange={(e) => onChange(moneyText(e.target.value))}
        className={`w-28 min-h-11 px-3 text-right border rounded-lg bg-white text-base text-gray-900 focus:outline-none focus:ring-2 focus:ring-emerald-600 ${error ? "border-red-500" : "border-gray-300"}`} /></span>
    </label>
  );
}

const METHODS: { value: PaymentMethod; label: string }[] = [
  { value: "CASH", label: "Efectivo" },
  { value: "TRANSFER", label: "Transferencia" },
  { value: "CARD_TERMINAL", label: "Terminal" },
  { value: "CARD_LINK", label: "Link de pago" },
  { value: "OTHER", label: "Otro" },
];

export function PaymentFields({ api }: { api: OrderDraftApi }) {
  const { draft, patch, problems } = api;
  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <h3 className={heading}>¿Ya pagó?</h3>
        <Segmented label="¿Ya pagó?" value={draft.paid} onChange={(paid) => patch({ paid })} options={[{ value: false, label: "Por cobrar" }, { value: true, label: "Pagado" }]} />
      </div>
      <div className="space-y-2">
        <h3 className={heading}>{draft.paid ? "¿Cómo pagó?" : "¿Cómo va a pagar?"}</h3>
        <Segmented label="Método de pago" value={draft.method} onChange={(method) => patch({ method })} options={METHODS} className="grid grid-cols-2" />
      </div>
      <MoneyRow label="Descuento" value={draft.discount} onChange={(discount) => patch({ discount })} error={!!problems.payment} />
      {problems.payment && <p className="text-sm text-red-700">{problems.payment}</p>}
      <textarea rows={2} aria-label="Notas" placeholder="Notas (salen en el comprobante)" value={draft.notes} onChange={(e) => patch({ notes: e.target.value })} className={`${field} py-2 resize-none`} />
    </div>
  );
}

export function TotalsSummary({ api, children }: { api: OrderDraftApi; children?: ReactNode }) {
  const { totals: t, draft } = api;
  const extra = t.shipping > 0 || t.discount > 0;
  return (
    <div className="rounded-lg bg-gray-100 p-3 space-y-1.5 text-sm text-gray-700">
      {extra && <div className="flex justify-between"><span>Productos</span><span>{money(t.subtotal)}</span></div>}
      {t.shipping > 0 && <div className="flex justify-between"><span>Envío</span><span>{money(t.shipping)}</span></div>}
      {t.discount > 0 && <div className="flex justify-between"><span>Descuento</span><span>−{money(t.discount)}</span></div>}
      <div className="flex justify-between items-baseline text-gray-900"><span>Total · {piecesLabel(draft, t.pieces)}</span><b className="text-xl">{money(t.total)}</b></div>
      {children}
    </div>
  );
}
