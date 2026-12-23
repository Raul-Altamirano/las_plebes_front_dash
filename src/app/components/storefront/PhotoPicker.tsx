// Escoger foto: de un producto, del dispositivo o de Mis banners.
import { useMemo, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, Loader2, Search, Upload } from "lucide-react";
import { useProducts } from "../../store/ProductsContext";
import { useStorefront } from "../../store/StorefrontContext";
import { useEnsureLoaded } from "../../hooks/useEnsureLoaded";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "../ui/dialog";
import { Input } from "../ui/input";
import { Thumb } from "../planning/Thumb";
import { uploadPhotos } from "../../../api/storefront.api";
import { normalize, productPhotos, storePrice, type Slot } from "../../types/storefront";
import type { Product } from "../../types/product";

export const pesos = (n: number) => n.toLocaleString("es-MX", { style: "currency", currency: "MXN", maximumFractionDigits: 0 });

/** Productos a la venta, buscables por nombre o SKU */
export function ProductList({ children, exclude, filter, compare, empty, autoFocus, listClass = "max-h-[45vh]" }: {
  children: (p: Product) => ReactNode; exclude?: Set<string>;
  filter?: (p: Product) => boolean;
  /** Orden; por nombre si no se da (y para los empates) */
  compare?: (a: Product, b: Product) => number;
  empty?: string;
  autoFocus?: boolean;
  listClass?: string;
}) {
  const { products, status, ensureLoaded, refresh } = useProducts();
  useEnsureLoaded(ensureLoaded);
  const [q, setQ] = useState("");
  const list = useMemo(() => {
    const n = normalize(q.trim());
    return products
      .filter((p) => p.status === "ACTIVE" && !exclude?.has(p.id) && (!filter || filter(p)) && (!n || normalize(`${p.name} ${p.sku ?? ""}`).includes(n)))
      .sort((a, b) => compare?.(a, b) || a.name.localeCompare(b.name, "es"));
  }, [products, q, exclude, filter, compare]);

  return (
    <div className="space-y-3 min-w-0">
      <div className="relative">
        <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
        <Input autoFocus={autoFocus} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar por nombre o SKU" aria-label="Buscar producto" className="pl-9" />
      </div>
      <div className={`${listClass} overflow-y-auto border border-gray-200 rounded-lg divide-y divide-gray-100`}>
        {list.map(children)}
        {list.length === 0 && (
          <p className="p-4 text-sm text-gray-500">
            {status === "loading" || status === "idle" ? "Cargando productos…"
              : status === "error" ? <>No se pudieron cargar. <button type="button" className="underline" onClick={() => void refresh()}>Reintentar</button></>
              : (!q.trim() && empty) || "No hay productos activos con ese nombre."}
          </p>
        )}
      </div>
    </div>
  );
}

export function PhotoGrid({ photos, onPick, selected }: { photos: { url: string; color?: string }[]; onPick: (url: string) => void; selected?: string | null }) {
  if (!photos.length) return <p className="text-sm text-gray-500">Este producto no tiene fotos.</p>;
  return (
    <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 max-h-[50vh] overflow-y-auto p-1">
      {photos.map((f) => (
        <button key={f.url} type="button" onClick={() => onPick(f.url)} aria-label={`Usar foto${f.color ? ` ${f.color}` : ""}`}
          className={`rounded-lg overflow-hidden border text-left hover:ring-2 hover:ring-emerald-500 ${selected === f.url ? "ring-2 ring-emerald-600" : "border-gray-200"}`}>
          <img src={f.url} alt="" loading="lazy" className="w-full aspect-square object-cover bg-gray-50" />
          {f.color && <span className="block px-2 py-1 text-xs text-gray-600 truncate">{f.color}</span>}
        </button>
      ))}
    </div>
  );
}

type Tab = "product" | "device" | "banners";
const blank = { alt: "", fit: "cover" as const, posX: 50, posY: 50 };

export function PhotoPicker({ open, onClose, onPick, multiple = 1, hint }: {
  open: boolean; onClose: () => void; onPick: (slots: Slot[]) => void;
  /** Cuántas fotos se pueden subir de una vez */
  multiple?: number; hint: string;
}) {
  const { banners, bannersStatus, ensureBanners } = useStorefront();
  const [tab, setTab] = useState<Tab>("product");
  const [product, setProduct] = useState<Product | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);

  const done = (slots: Slot[]) => { setProduct(null); setError(null); onPick(slots); };
  const close = () => { if (busy) return; setProduct(null); setError(null); onClose(); };

  const upload = async (files: File[]) => {
    if (!files.length) return;
    if (files.length > multiple) { setError(multiple === 1 ? "Aquí va solo una foto." : `Aquí caben ${multiple} fotos más.`); return; }
    setBusy(true); setError(null);
    try { done((await uploadPhotos(files)).map((imageUrl) => ({ ...blank, source: "upload", imageUrl, link: { type: "none" } }))); }
    catch (e: any) { setError(e?.message ?? "No se pudo subir la foto"); }
    finally { setBusy(false); if (input.current) input.current.value = ""; }
  };

  const savedPhotos = banners.flatMap((b) => b.slots.filter((s): s is Slot => !!s).map((s) => ({ slot: s, name: b.name })));
  const tabs: { key: Tab; label: string }[] = [
    { key: "product", label: "De un producto" }, { key: "device", label: "De mi dispositivo" }, { key: "banners", label: "De Mis banners" },
  ];

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) close(); }}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Escoger foto</DialogTitle>
          <DialogDescription>{hint}</DialogDescription>
        </DialogHeader>
        <div className="flex gap-1 border-b border-gray-200 overflow-x-auto" role="tablist">
          {tabs.map((t) => (
            <button key={t.key} type="button" role="tab" aria-selected={tab === t.key} disabled={busy}
              onClick={() => { setTab(t.key); setError(null); if (t.key === "banners") ensureBanners(); }}
              className={`px-3 py-2 text-sm whitespace-nowrap border-b-2 -mb-px ${tab === t.key ? "border-emerald-600 text-emerald-700 font-medium" : "border-transparent text-gray-600 hover:text-gray-900"}`}>
              {t.label}
            </button>
          ))}
        </div>

        {tab === "product" && (product ? (
          <div className="space-y-3 min-w-0">
            <button type="button" onClick={() => setProduct(null)} className="inline-flex items-center gap-1 text-sm text-gray-600 hover:text-gray-900"><ArrowLeft className="w-4 h-4" />Otro producto</button>
            <p className="font-medium text-gray-900">{product.name}</p>
            <PhotoGrid photos={productPhotos(product)} onPick={(imageUrl) => done([{ ...blank, alt: product.name, source: "product", productId: product.id, imageUrl, link: { type: "product", productId: product.id } }])} />
          </div>
        ) : (
          <ProductList>
            {(p) => (
              <button key={p.id} type="button" onClick={() => setProduct(p)} className="w-full flex items-center gap-3 p-2 text-left hover:bg-gray-50">
                <Thumb url={productPhotos(p)[0]?.url} alt={p.name} size={48} />
                <span className="min-w-0 flex-1"><span className="block text-sm font-medium text-gray-900 truncate">{p.name}</span><span className="block text-xs text-gray-500">{productPhotos(p).length} fotos</span></span>
                <span className="text-sm text-gray-600">{pesos(storePrice(p))}</span>
              </button>
            )}
          </ProductList>
        ))}

        {tab === "device" && (
          <div onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); if (!busy) void upload([...e.dataTransfer.files]); }}>
            <button type="button" disabled={busy} onClick={() => input.current?.click()}
              className="w-full border-2 border-dashed border-gray-300 rounded-lg py-12 flex flex-col items-center gap-2 text-sm text-gray-600 hover:bg-gray-50 disabled:opacity-60">
              {busy ? <Loader2 className="w-7 h-7 animate-spin" /> : <Upload className="w-7 h-7" />}
              <span className="font-medium text-gray-900">{busy ? "Subiendo…" : multiple > 1 ? "Escoger fotos o arrastrarlas aquí" : "Escoger foto o arrastrarla aquí"}</span>
              <span>JPG, PNG o WebP. Se ajusta sola para que cargue rápido.</span>
            </button>
            <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" multiple={multiple > 1} hidden onChange={(e) => void upload([...(e.target.files ?? [])])} />
          </div>
        )}

        {tab === "banners" && (savedPhotos.length ? (
          <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 max-h-[50vh] overflow-y-auto p-1">
            {savedPhotos.map(({ slot, name }, i) => (
              <button key={i} type="button" onClick={() => done([slot])} className="rounded-lg overflow-hidden border border-gray-200 text-left hover:ring-2 hover:ring-emerald-500">
                <img src={slot.imageUrl} alt={slot.alt} loading="lazy" className="w-full aspect-square object-cover bg-gray-50" />
                <span className="block px-2 py-1 text-xs text-gray-600 truncate">{name}</span>
              </button>
            ))}
          </div>
        ) : (
          <p className="py-8 text-center text-sm text-gray-500">
            {bannersStatus === "loading" ? "Cargando…" : bannersStatus === "error" ? "No se pudieron cargar tus banners." : "Todavía no tienes banners."}
          </p>
        ))}

        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      </DialogContent>
    </Dialog>
  );
}
