// Editar una foto del home: acomodo, versión para celular, enlace y descripción.
import { useState } from "react";
import { useProducts } from "../../store/ProductsContext";
import { useEnsureLoaded } from "../../hooks/useEnsureLoaded";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "../ui/dialog";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { selectCls } from "../planning/CatalogPickers";
import { FitToggle, PositionEditor } from "./PositionEditor";
import { PhotoPicker } from "./PhotoPicker";
import { frameLabel, type Frame, type Slot, type SlotLink } from "../../types/storefront";

export const badUrl = (url: string) => !/^\/(?![/\\])/.test(url) && !/^https:\/\/[^\s]+\.[^\s]+/.test(url);

export function SlotEditorDialog({ slot, frame, title, onSave, onRemove, onClose }: {
  slot: Slot; frame: Frame; title: string; onSave: (s: Slot) => void; onRemove: () => void; onClose: () => void;
}) {
  const { products, ensureLoaded } = useProducts();
  useEnsureLoaded(ensureLoaded);
  const [s, setS] = useState<Slot>(slot);
  const [picking, setPicking] = useState<"main" | "mobile" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const set = (patch: Partial<Slot>) => setS((p) => ({ ...p, ...patch }));
  const active = products.filter((p) => p.status === "ACTIVE" || (s.link.type === "product" && s.link.productId === p.id)).sort((a, b) => a.name.localeCompare(b.name, "es"));

  const setLink = (type: SlotLink["type"]) => {
    setError(null);
    set({ link: type === "product" ? { type, productId: s.productId ?? "" } : type === "url" ? { type, url: "" } : { type } });
  };

  const save = () => {
    if (s.link.type === "product" && !s.link.productId) return setError("Escoge a qué producto lleva la foto.");
    if (s.link.type === "url" && badUrl(s.link.url.trim())) return setError("El enlace debe empezar con https:// o con / si es de tu tienda.");
    onSave(s.link.type === "url" ? { ...s, link: { type: "url", url: s.link.url.trim() } } : s);
  };

  return (
    <>
      <Dialog open={!picking} onOpenChange={(o) => { if (!o && !picking) onClose(); }}>
        <DialogContent className="sm:max-w-2xl max-h-[92vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>Así se verá en la tienda.</DialogDescription>
          </DialogHeader>

          <div className="space-y-5 min-w-0">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <FitToggle fit={s.fit} onChange={(fit) => set({ fit })} />
                <Button type="button" variant="outline" size="sm" onClick={() => setPicking("main")}>Cambiar foto</Button>
              </div>
              <PositionEditor url={s.imageUrl} fit={s.fit} posX={s.posX} posY={s.posY} frame={frame} onChange={set} />
            </div>

            {frame === "wide" && (
              <div className="space-y-3 border-t border-gray-200 pt-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div><p className="text-sm font-medium text-gray-900">En celular</p><p className="text-xs text-gray-500">Una foto alta ({frameLabel("tall")}) se ve mucho mejor que recortar la de compu.</p></div>
                  <div className="flex gap-2">
                    {s.mobileImageUrl && <Button type="button" variant="ghost" size="sm" onClick={() => set({ mobileImageUrl: undefined, mobilePosX: undefined, mobilePosY: undefined })}>Quitar</Button>}
                    <Button type="button" variant="outline" size="sm" onClick={() => setPicking("mobile")}>{s.mobileImageUrl ? "Cambiar" : "Agregar foto"}</Button>
                  </div>
                </div>
                {s.mobileImageUrl && (
                  <PositionEditor url={s.mobileImageUrl} fit={s.fit} posX={s.mobilePosX ?? 50} posY={s.mobilePosY ?? 50} frame="tall"
                    onChange={(p) => set({ mobilePosX: p.posX, mobilePosY: p.posY })} />
                )}
              </div>
            )}

            <div className="grid sm:grid-cols-2 gap-4 border-t border-gray-200 pt-4">
              <div className="space-y-1">
                <Label htmlFor="slot-link">Al tocarla lleva a</Label>
                <select id="slot-link" className={selectCls} value={s.link.type} onChange={(e) => setLink(e.target.value as SlotLink["type"])}>
                  <option value="none">Ningún lado</option>
                  <option value="collection">Toda la colección</option>
                  <option value="product">Un producto</option>
                  <option value="url">Otro enlace</option>
                </select>
              </div>
              {s.link.type === "product" && (
                <div className="space-y-1">
                  <Label htmlFor="slot-product">Producto</Label>
                  <select id="slot-product" className={selectCls} value={s.link.productId} onChange={(e) => { setError(null); set({ link: { type: "product", productId: e.target.value } }); }}>
                    <option value="">Escoge un producto</option>
                    {active.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>
                </div>
              )}
              {s.link.type === "url" && (
                <div className="space-y-1">
                  <Label htmlFor="slot-url">Enlace</Label>
                  <Input id="slot-url" value={s.link.url} placeholder="https://… o /coleccion" onChange={(e) => { setError(null); set({ link: { type: "url", url: e.target.value } }); }} />
                </div>
              )}
              <div className="space-y-1 sm:col-span-2">
                <Label htmlFor="slot-alt">Descripción de la foto</Label>
                <Input id="slot-alt" value={s.alt} maxLength={140} placeholder="Botas cafés bordadas" onChange={(e) => set({ alt: e.target.value })} />
                <p className="text-xs text-gray-500">La leen Google y las personas que no pueden ver la imagen.</p>
              </div>
            </div>
            {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
          </div>

          <div className="flex flex-wrap justify-between gap-2 pt-2">
            <Button type="button" variant="ghost" className="text-red-600 hover:text-red-700" onClick={onRemove}>Quitar foto</Button>
            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={onClose}>Cancelar</Button>
              <Button type="button" onClick={save}>Listo</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
      <PhotoPicker open={!!picking} onClose={() => setPicking(null)}
        hint={`Medida sugerida: ${frameLabel(picking === "mobile" ? "tall" : frame)}`}
        onPick={([p]) => {
          if (picking === "mobile") set({ mobileImageUrl: p.imageUrl, mobilePosX: 50, mobilePosY: 50 });
          // Se conserva el enlace si ya habías puesto uno
          else set({ source: p.source, productId: p.productId, imageUrl: p.imageUrl, posX: 50, posY: 50, alt: s.alt || p.alt, link: s.link.type === "none" ? p.link : s.link });
          setPicking(null);
        }} />
    </>
  );
}
