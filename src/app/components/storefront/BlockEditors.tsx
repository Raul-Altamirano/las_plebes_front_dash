// Editores de cada tipo de sección del home.
import { useState } from "react";
import { ArrowLeft, ArrowRight, BookmarkPlus, Crop, FolderOpen, Plus, Trash2, X } from "lucide-react";
import { useProducts } from "../../store/ProductsContext";
import { useStorefront } from "../../store/StorefrontContext";
import { useToast } from "../../store/ToastContext";
import { useEnsureLoaded } from "../../hooks/useEnsureLoaded";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "../ui/dialog";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { Thumb } from "../planning/Thumb";
import { FramedPhoto } from "./FramedPhoto";
import { FitToggle, PositionEditor } from "./PositionEditor";
import { LayoutIcon, LayoutPreview, SlotButton, type Device } from "./LayoutPreview";
import { PhotoGrid, PhotoPicker, ProductList, pesos } from "./PhotoPicker";
import { SlotEditorDialog } from "./SlotEditorDialog";
import {
  LAYOUTS, MAX_HERO, MAX_ITEMS, frameLabel, productPhotos, storePrice,
  type BannerBlock, type Frame, type HeroBlock, type Layout, type ProductItem, type ProductsBlock, type Slot,
} from "../../types/storefront";

type Edit<T> = { block: T; onChange: (b: T) => void; canManage: boolean; device: Device };
const swap = <T,>(a: T[], i: number, j: number) => { const n = [...a]; [n[i], n[j]] = [n[j], n[i]]; return n; };
const iconBtn = "p-1.5 rounded-md text-gray-600 hover:bg-gray-100 disabled:opacity-30 disabled:hover:bg-transparent";

/** Abre el selector si el hueco está vacío, o el editor si ya tiene foto */
function useSlotDialogs({ get, put, frame, name }: { get: (i: number) => Slot | null; put: (i: number, s: Slot | null) => void; frame: Frame; name: (i: number) => string }) {
  const [at, setAt] = useState<number | null>(null);
  const slot = at === null ? null : get(at);
  const node = at === null ? null : slot
    ? <SlotEditorDialog key={`${at}-${slot.imageUrl}`} slot={slot} frame={frame} title={name(at)} onClose={() => setAt(null)} onSave={(s) => { put(at, s); setAt(null); }} onRemove={() => { put(at, null); setAt(null); }} />
    : <PhotoPicker open onClose={() => setAt(null)} hint={`${name(at)}. Medida sugerida: ${frameLabel(frame)}`} onPick={([s]) => { put(at, s); /* sigue abierto en el editor para acomodarla */ }} />;
  return { open: setAt, node };
}

// ── Carrusel principal ────────────────────────────────────────────────────────
export function HeroEditor({ block, onChange, canManage }: Edit<HeroBlock>) {
  const [adding, setAdding] = useState(false);
  const put = (i: number, s: Slot | null) => onChange({ ...block, slots: s ? block.slots.map((x, k) => (k === i ? s : x)) : block.slots.filter((_, k) => k !== i) });
  const dialogs = useSlotDialogs({ get: (i) => block.slots[i] ?? null, put, frame: "tall", name: (i) => `Foto ${i + 1} del carrusel` });

  return (
    <div className="space-y-3">
      <p className="text-sm text-gray-600">
        {block.slots.length === 0 ? "Sin fotos tuyas: la tienda sigue con las que ya trae." : `${block.slots.length} de ${MAX_HERO} fotos. Pasan solas, en este orden.`}
        {" "}Medida sugerida: {frameLabel("tall")}.
      </p>
      <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-6 gap-3">
        {block.slots.map((s, i) => (
          <div key={`${s.imageUrl}-${i}`}>
            <SlotButton slot={s} frame="tall" label={`foto ${i + 1}`} onClick={canManage ? () => dialogs.open(i) : undefined} />
            {canManage && (
              <div className="flex justify-center gap-1 mt-1">
                <button type="button" className={iconBtn} disabled={i === 0} aria-label={`Mover foto ${i + 1} antes`} onClick={() => onChange({ ...block, slots: swap(block.slots, i, i - 1) })}><ArrowLeft className="w-4 h-4" /></button>
                <button type="button" className={iconBtn} aria-label={`Quitar foto ${i + 1}`} onClick={() => put(i, null)}><Trash2 className="w-4 h-4" /></button>
                <button type="button" className={iconBtn} disabled={i === block.slots.length - 1} aria-label={`Mover foto ${i + 1} después`} onClick={() => onChange({ ...block, slots: swap(block.slots, i, i + 1) })}><ArrowRight className="w-4 h-4" /></button>
              </div>
            )}
          </div>
        ))}
        {canManage && block.slots.length < MAX_HERO && <div><SlotButton slot={null} frame="tall" label="Agregar fotos" onClick={() => setAdding(true)} /></div>}
      </div>
      <PhotoPicker open={adding} onClose={() => setAdding(false)} multiple={MAX_HERO - block.slots.length} hint={`Carrusel principal. Medida sugerida: ${frameLabel("tall")}`}
        onPick={(slots) => { onChange({ ...block, slots: [...block.slots, ...slots].slice(0, MAX_HERO) }); setAdding(false); }} />
      {dialogs.node}
    </div>
  );
}

// ── Banner de 1, 3, 4 o 5 fotos ───────────────────────────────────────────────
export function BannerEditor({ block, onChange, canManage, device }: Edit<BannerBlock>) {
  const { showToast } = useToast();
  const { saveBanner } = useStorefront();
  const [saving, setSaving] = useState(false);
  const [naming, setNaming] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [pendingLayout, setPendingLayout] = useState<Layout | null>(null);
  const frame: Frame = block.layout === 1 ? "wide" : "tall";
  const filled = block.slots.filter(Boolean).length;
  const dialogs = useSlotDialogs({
    get: (i) => block.slots[i] ?? null, frame, name: (i) => (block.layout === 1 ? "Foto del banner" : `Foto ${i + 1}`),
    put: (i, s) => onChange({ ...block, slots: block.slots.map((x, k) => (k === i ? s : x)) }),
  });

  const applyLayout = (layout: Layout) => {
    // Las fotos que ya pusiste se acomodan en los primeros huecos
    const kept = block.slots.filter((s): s is Slot => !!s);
    onChange({ ...block, layout, slots: Array.from({ length: layout }, (_, i) => kept[i] ?? null) });
    setPendingLayout(null);
  };

  const saveAs = async () => {
    if (!naming?.trim()) return;
    setSaving(true);
    try { await saveBanner({ name: naming.trim(), layout: block.layout, title: block.title, slots: block.slots }); showToast("success", `"${naming.trim()}" está en Mis banners`); setNaming(null); }
    catch (e: any) { showToast("error", e?.message ?? "No se pudo guardar el banner"); }
    finally { setSaving(false); }
  };

  return (
    <div className="space-y-4">
      <fieldset disabled={!canManage} className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <legend className="sr-only">Formato</legend>
        {LAYOUTS.map((l) => (
          <button key={l.value} type="button" aria-pressed={block.layout === l.value}
            onClick={() => { if (l.value === block.layout) return; if (filled > l.value) setPendingLayout(l.value); else applyLayout(l.value); }}
            className={`rounded-lg border p-3 text-left ${block.layout === l.value ? "border-emerald-600 bg-emerald-50 text-emerald-700" : "border-gray-200 text-gray-400 hover:border-gray-400"}`}>
            <LayoutIcon layout={l.value} />
            <span className="block mt-2 text-sm font-medium text-gray-900">{l.label}</span>
            <span className="block text-xs text-gray-500">{l.help}</span>
          </button>
        ))}
      </fieldset>

      <LayoutPreview layout={block.layout} slots={block.slots} device={device} onPick={canManage ? dialogs.open : undefined} />
      <p className="text-xs text-gray-500">
        Medida sugerida: {block.layout === 1 ? `${frameLabel("wide")} en compu y ${frameLabel("tall")} en celular` : `${frameLabel("tall")} cada foto`}.
        {block.layout > 1 && " En celular se deslizan con el dedo."}
      </p>

      <div className="grid sm:grid-cols-3 gap-4">
        <div className="space-y-1"><Label htmlFor={`t-${block.id}`}>Título (opcional)</Label><Input id={`t-${block.id}`} value={block.title} maxLength={80} disabled={!canManage} placeholder="Promos de diciembre" onChange={(e) => onChange({ ...block, title: e.target.value })} /></div>
        <div className="space-y-1"><Label htmlFor={`s-${block.id}`}>Se muestra desde (opcional)</Label><Input id={`s-${block.id}`} type="date" value={block.startsAt ?? ""} max={block.endsAt ?? undefined} disabled={!canManage} onChange={(e) => onChange({ ...block, startsAt: e.target.value || null })} /></div>
        <div className="space-y-1"><Label htmlFor={`e-${block.id}`}>Hasta (opcional)</Label><Input id={`e-${block.id}`} type="date" value={block.endsAt ?? ""} min={block.startsAt ?? undefined} disabled={!canManage} onChange={(e) => onChange({ ...block, endsAt: e.target.value || null })} /></div>
      </div>

      {canManage && (
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => setLoading(true)}><FolderOpen className="w-4 h-4 mr-1" />Usar uno de Mis banners</Button>
          <Button type="button" variant="outline" size="sm" onClick={() => filled ? setNaming(block.title) : showToast("warning", "Ponle al menos una foto antes de guardarlo")}><BookmarkPlus className="w-4 h-4 mr-1" />Guardar en Mis banners</Button>
        </div>
      )}

      {dialogs.node}
      <SavedBannersDialog open={loading} onClose={() => setLoading(false)} canManage={canManage}
        onUse={(b) => { onChange({ ...block, layout: b.layout, title: b.title, slots: b.slots }); setLoading(false); }} />
      <Dialog open={naming !== null} onOpenChange={(o) => { if (!o && !saving) setNaming(null); }}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Guardar en Mis banners</DialogTitle><DialogDescription>Para volver a usarlo después con las mismas fotos.</DialogDescription></DialogHeader>
          <form onSubmit={(e) => { e.preventDefault(); void saveAs(); }} className="space-y-4">
            <div className="space-y-1"><Label htmlFor="banner-name">Nombre</Label><Input id="banner-name" autoFocus value={naming ?? ""} maxLength={60} placeholder="Navidad 2026" onChange={(e) => setNaming(e.target.value)} /></div>
            <div className="flex justify-end gap-2"><Button type="button" variant="outline" disabled={saving} onClick={() => setNaming(null)}>Cancelar</Button><Button type="submit" disabled={saving || !naming?.trim()}>{saving ? "Guardando…" : "Guardar"}</Button></div>
          </form>
        </DialogContent>
      </Dialog>
      <Dialog open={pendingLayout !== null} onOpenChange={(o) => { if (!o) setPendingLayout(null); }}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Este formato lleva menos fotos</DialogTitle><DialogDescription>Se {pendingLayout === 1 ? "queda la primera foto" : `quedan las primeras ${pendingLayout} fotos`} y se {filled - (pendingLayout ?? 0) === 1 ? "quita la última" : `quitan las últimas ${filled - (pendingLayout ?? 0)}`}.</DialogDescription></DialogHeader>
          <div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={() => setPendingLayout(null)}>Cancelar</Button><Button type="button" onClick={() => pendingLayout && applyLayout(pendingLayout)}>Cambiar formato</Button></div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function SavedBannersDialog({ open, onClose, onUse, canManage }: { open: boolean; onClose: () => void; canManage: boolean; onUse: (b: { layout: Layout; title: string; slots: (Slot | null)[] }) => void }) {
  if (!open) return null;
  return <SavedBannersInner onClose={onClose} onUse={onUse} canManage={canManage} />;
}

function SavedBannersInner({ onClose, onUse, canManage }: { onClose: () => void; canManage: boolean; onUse: (b: { layout: Layout; title: string; slots: (Slot | null)[] }) => void }) {
  const { banners, bannersStatus, ensureBanners, removeBanner } = useStorefront();
  const { showToast } = useToast();
  const [confirm, setConfirm] = useState<string | null>(null);
  useEnsureLoaded(ensureBanners);
  const remove = async (id: string) => {
    try { await removeBanner(id); } catch (e: any) { showToast("error", e?.message ?? "No se pudo borrar"); } finally { setConfirm(null); }
  };
  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>Mis banners</DialogTitle><DialogDescription>Al usar uno se cambian las fotos y el formato de este banner.</DialogDescription></DialogHeader>
        {banners.length === 0 && <p className="py-8 text-center text-sm text-gray-500">{bannersStatus === "success" ? "Todavía no guardas ninguno." : bannersStatus === "error" ? "No se pudieron cargar. Cierra e intenta de nuevo." : "Cargando…"}</p>}
        <div className="space-y-3">
          {banners.map((b) => (
            <div key={b.id} className="border border-gray-200 rounded-lg p-3 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-medium text-gray-900">{b.name}</p>
                {confirm === b.id ? (
                  <span className="flex items-center gap-2 text-sm">¿Borrarlo de Mis banners?
                    <Button type="button" size="sm" variant="destructive" onClick={() => void remove(b.id)}>Borrar</Button><Button type="button" size="sm" variant="outline" onClick={() => setConfirm(null)}>No</Button></span>
                ) : (
                  <span className="flex gap-2">{canManage && <Button type="button" size="sm" variant="ghost" aria-label={`Borrar ${b.name}`} onClick={() => setConfirm(b.id)}><Trash2 className="w-4 h-4" /></Button>}<Button type="button" size="sm" onClick={() => onUse(b)}>Usar</Button></span>
                )}
              </div>
              <LayoutPreview layout={b.layout} slots={b.slots} device="desktop" />
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ── Fila de productos (Más vendidos, Destacados, Recomendados…) ───────────────
export function ProductsEditor({ block, onChange, canManage }: Edit<ProductsBlock>) {
  const { products, ensureLoaded, status } = useProducts();
  useEnsureLoaded(ensureLoaded);
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<number | null>(null);
  const byId = new Map(products.map((p) => [p.id, p]));
  const setItem = (i: number, it: ProductItem) => onChange({ ...block, items: block.items.map((x, k) => (k === i ? it : x)) });
  const chosen = new Set(block.items.map((i) => i.productId));

  return (
    <div className="space-y-4">
      <div className="max-w-sm space-y-1">
        <Label htmlFor={`t-${block.id}`}>Título</Label>
        <Input id={`t-${block.id}`} value={block.title} maxLength={80} disabled={!canManage} placeholder="Más vendidos" onChange={(e) => onChange({ ...block, title: e.target.value })} />
      </div>
      {block.items.length === 0 && (
        <p className="text-sm text-gray-600">{block.id === "destacados" ? "Sin productos tuyos: la tienda sigue con los destacados que ya trae." : "Agrega los productos que quieres mostrar."}</p>
      )}
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3">
        {block.items.map((it, i) => {
          const p = byId.get(it.productId);
          const url = it.imageUrl ?? (p && productPhotos(p)[0]?.url);
          const off = p ? p.status !== "ACTIVE" : status === "ready";
          return (
            <div key={it.productId} className={`border rounded-lg overflow-hidden bg-white ${off ? "border-amber-300" : "border-gray-200"}`}>
              <div className="aspect-square bg-gray-50">{url ? <FramedPhoto url={url} fit={it.fit} posX={it.posX} posY={it.posY} alt={p?.name} /> : <div className="w-full h-full flex items-center justify-center text-xs text-gray-400">{p ? "Sin foto" : "Cargando…"}</div>}</div>
              <div className="p-2">
                <p className="text-sm font-medium text-gray-900 truncate">{p?.name ?? (off ? "Producto borrado" : "…")}</p>
                <p className="text-xs text-gray-500">{p && pesos(storePrice(p))}</p>
                {off && <p className="text-xs text-amber-700">No está activo: no saldrá en la tienda</p>}
                {canManage && (
                  <div className="flex justify-between mt-1 -mx-1">
                    <button type="button" className={iconBtn} disabled={i === 0} aria-label="Mover antes" onClick={() => onChange({ ...block, items: swap(block.items, i, i - 1) })}><ArrowLeft className="w-4 h-4" /></button>
                    <button type="button" className={iconBtn} disabled={!p} aria-label={`Foto de ${p?.name ?? "producto"}`} title="Escoger y acomodar foto" onClick={() => setEditing(i)}><Crop className="w-4 h-4" /></button>
                    <button type="button" className={iconBtn} aria-label="Quitar de la fila" onClick={() => onChange({ ...block, items: block.items.filter((_, k) => k !== i) })}><X className="w-4 h-4" /></button>
                    <button type="button" className={iconBtn} disabled={i === block.items.length - 1} aria-label="Mover después" onClick={() => onChange({ ...block, items: swap(block.items, i, i + 1) })}><ArrowRight className="w-4 h-4" /></button>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
      {canManage && (block.items.length < MAX_ITEMS
        ? <Button type="button" variant="outline" size="sm" onClick={() => setAdding(true)}><Plus className="w-4 h-4 mr-1" />Agregar productos</Button>
        : <p className="text-xs text-gray-500">Llegaste al máximo de {MAX_ITEMS} productos.</p>)}

      {adding && <AddProductsDialog exclude={chosen} max={MAX_ITEMS - block.items.length} onClose={() => setAdding(false)}
        onAdd={(ids) => { onChange({ ...block, items: [...block.items, ...ids.map((productId) => ({ productId, imageUrl: null, fit: "cover" as const, posX: 50, posY: 50 }))] }); setAdding(false); }} />}
      {editing !== null && block.items[editing] && byId.get(block.items[editing].productId) && (
        <ItemPhotoDialog item={block.items[editing]} name={byId.get(block.items[editing].productId)!.name} photos={productPhotos(byId.get(block.items[editing].productId)!)}
          onClose={() => setEditing(null)} onSave={(it) => { setItem(editing, it); setEditing(null); }} />
      )}
    </div>
  );
}

function AddProductsDialog({ exclude, max, onAdd, onClose }: { exclude: Set<string>; max: number; onAdd: (ids: string[]) => void; onClose: () => void }) {
  const [picked, setPicked] = useState<string[]>([]);
  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="sm:max-w-xl max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>Agregar productos</DialogTitle><DialogDescription>Salen en el orden en que los marcas. Caben {max} más.</DialogDescription></DialogHeader>
        <ProductList exclude={exclude}>
          {(p) => {
            const n = picked.indexOf(p.id);
            return (
              <label key={p.id} className={`flex items-center gap-3 p-2 cursor-pointer hover:bg-gray-50 ${n >= 0 ? "bg-emerald-50" : ""}`}>
                <input type="checkbox" checked={n >= 0} disabled={n < 0 && picked.length >= max} className="w-4 h-4 accent-emerald-600"
                  onChange={() => setPicked((x) => (n >= 0 ? x.filter((id) => id !== p.id) : [...x, p.id]))} />
                <Thumb url={productPhotos(p)[0]?.url} alt={p.name} size={48} />
                <span className="min-w-0 flex-1 text-sm font-medium text-gray-900 truncate">{p.name}</span>
                <span className="text-sm text-gray-600">{pesos(storePrice(p))}</span>
              </label>
            );
          }}
        </ProductList>
        <div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={onClose}>Cancelar</Button><Button type="button" disabled={!picked.length} onClick={() => onAdd(picked)}>Agregar {picked.length || ""}</Button></div>
      </DialogContent>
    </Dialog>
  );
}

function ItemPhotoDialog({ item, name, photos, onSave, onClose }: { item: ProductItem; name: string; photos: { url: string; color?: string }[]; onSave: (i: ProductItem) => void; onClose: () => void }) {
  const [it, setIt] = useState(item);
  const url = it.imageUrl && photos.some((p) => p.url === it.imageUrl) ? it.imageUrl : photos[0]?.url;
  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="sm:max-w-xl max-h-[92vh] overflow-y-auto">
        <DialogHeader><DialogTitle>Foto de {name}</DialogTitle><DialogDescription>Escoge cuál sale en la tarjeta y acomódala.</DialogDescription></DialogHeader>
        {url && <><div><FitToggle fit={it.fit} onChange={(fit) => setIt({ ...it, fit })} /></div><PositionEditor url={url} fit={it.fit} posX={it.posX} posY={it.posY} frame="square" onChange={(p) => setIt({ ...it, ...p })} /></>}
        <PhotoGrid photos={photos} selected={url} onPick={(imageUrl) => setIt({ ...it, imageUrl, posX: 50, posY: 50 })} />
        <div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={onClose}>Cancelar</Button><Button type="button" onClick={() => onSave({ ...it, imageUrl: url ?? null })}>Listo</Button></div>
      </DialogContent>
    </Dialog>
  );
}
