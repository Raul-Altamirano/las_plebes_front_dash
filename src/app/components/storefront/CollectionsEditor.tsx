// Colecciones del home: de 2 a 6, cada una con nombre, foto en rombo y a dónde lleva.
import { useState } from "react";
import { ArrowDown, ArrowUp, ImagePlus, Plus, Trash2 } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "../ui/dialog";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { FramedPhoto } from "./FramedPhoto";
import { PositionEditor } from "./PositionEditor";
import { PhotoPicker } from "./PhotoPicker";
import { LinkFields, linkProblem } from "./LinkFields";
import { iconBtn, swap, type Edit } from "./BlockEditors";
import { DIAMOND, MAX_COLLECTIONS, MIN_COLLECTIONS, frameLabel, newId, type CollectionItem, type CollectionsBlock } from "../../types/storefront";

const clip = { clipPath: `polygon(${DIAMOND.map((p) => p.split(" ").map((n) => `${n}%`).join(" ")).join(",")})` };

export function CollectionsEditor({ block, onChange, canManage }: Edit<CollectionsBlock>) {
  const [photoOf, setPhotoOf] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const { items } = block;
  const set = (id: string, patch: Partial<CollectionItem>) => onChange({ ...block, items: items.map((x) => (x.id === id ? { ...x, ...patch } : x)) });
  const current = items.find((x) => x.id === photoOf);
  const openPhoto = (it: CollectionItem) => { setPhotoOf(it.id); setPicking(!it.imageUrl); };
  const close = () => { setPhotoOf(null); setPicking(false); };

  return (
    <div className="space-y-4">
      <div className="max-w-sm space-y-1">
        <Label htmlFor={`t-${block.id}`}>Título</Label>
        <Input id={`t-${block.id}`} value={block.title} maxLength={80} disabled={!canManage} placeholder="Colecciones" onChange={(e) => onChange({ ...block, title: e.target.value })} />
      </div>
      <p className="text-sm text-gray-600">
        {items.length === 0
          ? "Sin colecciones tuyas: la tienda sigue con las 3 que ya trae (Clásicas, Premium y Artesanales)."
          : `${items.length} de ${MAX_COLLECTIONS}. La foto se ve en rombo: deja la bota al centro.`} Medida sugerida: {frameLabel("diamond")}.
      </p>
      {items.length > 0 && items.length < MIN_COLLECTIONS && <p className="text-sm text-amber-700">Agrega al menos {MIN_COLLECTIONS} para poder publicar.</p>}

      <ol className="grid lg:grid-cols-2 gap-3">
        {items.map((it, i) => {
          const name = it.name || `colección ${i + 1}`;
          const problem = linkProblem(it.link);
          return (
            <li key={it.id} className="border border-gray-200 rounded-lg p-3 flex flex-col sm:flex-row gap-4">
              <button type="button" disabled={!canManage} onClick={() => openPhoto(it)} aria-label={`${it.imageUrl ? "Cambiar" : "Agregar"} foto de ${name}`}
                className="w-36 h-36 self-center sm:self-start shrink-0 rounded-lg bg-gray-200 outline-none focus-visible:ring-2 focus-visible:ring-emerald-500">
                <span className={`block w-full h-full ${it.imageUrl ? "" : "bg-emerald-50 text-emerald-800"}`} style={clip}>
                  {it.imageUrl
                    ? <FramedPhoto url={it.imageUrl} fit="cover" posX={it.posX ?? 50} posY={it.posY ?? 50} alt={it.alt} />
                    : <span className="w-full h-full flex flex-col items-center justify-center text-xs font-medium"><ImagePlus className="w-5 h-5" />Foto</span>}
                </span>
              </button>
              <div className="flex-1 min-w-0 space-y-3">
                <fieldset disabled={!canManage} className="space-y-3">
                  <legend className="sr-only">{name}</legend>
                  <div className="space-y-1"><Label htmlFor={`n-${it.id}`}>Nombre</Label><Input id={`n-${it.id}`} value={it.name} maxLength={40} placeholder="Botas" onChange={(e) => set(it.id, { name: e.target.value })} /></div>
                  <LinkFields id={it.id} link={it.link} productId={it.productId} allowNone={false} onChange={(link) => set(it.id, { link })}
                    onNamed={(n, link) => set(it.id, it.name.trim() ? { link } : { link, name: n.slice(0, 40) })} />
                </fieldset>
                {problem && <p className="text-xs text-amber-700">{problem}</p>}
                {canManage && (
                  <div className="flex gap-1">
                    <button type="button" className={iconBtn} disabled={i === 0} aria-label={`Subir ${name}`} onClick={() => onChange({ ...block, items: swap(items, i, i - 1) })}><ArrowUp className="w-4 h-4" /></button>
                    <button type="button" className={iconBtn} disabled={i === items.length - 1} aria-label={`Bajar ${name}`} onClick={() => onChange({ ...block, items: swap(items, i, i + 1) })}><ArrowDown className="w-4 h-4" /></button>
                    <button type="button" className={iconBtn} aria-label={`Quitar ${name}`} onClick={() => onChange({ ...block, items: items.filter((x) => x.id !== it.id) })}><Trash2 className="w-4 h-4" /></button>
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ol>
      {canManage && (items.length < MAX_COLLECTIONS
        ? <Button type="button" variant="outline" size="sm" onClick={() => onChange({ ...block, items: [...items, { id: newId(), name: "", imageUrl: null, link: { type: "collection" } }] })}><Plus className="w-4 h-4 mr-1" />Agregar colección</Button>
        : <p className="text-xs text-gray-500">Llegaste al máximo de {MAX_COLLECTIONS} colecciones.</p>)}

      <PhotoPicker open={!!current && picking} hint={`Foto de ${current?.name || "la colección"}. Medida sugerida: ${frameLabel("diamond")}`}
        onClose={() => (current?.imageUrl ? setPicking(false) : close())}
        onPick={([s]) => {
          // Se queda el enlace de la colección; la foto solo cambia la imagen
          set(current!.id, { source: s.source, productId: s.productId, imageUrl: s.imageUrl, alt: s.alt, posX: 50, posY: 50 });
          setPicking(false);
        }} />
      {current?.imageUrl && !picking && (
        <PhotoDialog item={current} onClose={close} onChange={() => setPicking(true)} onSave={(p) => { set(current.id, p); close(); }} />
      )}
    </div>
  );
}

function PhotoDialog({ item, onSave, onChange, onClose }: { item: CollectionItem; onSave: (p: { posX: number; posY: number }) => void; onChange: () => void; onClose: () => void }) {
  const [pos, setPos] = useState({ posX: item.posX ?? 50, posY: item.posY ?? 50 });
  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="sm:max-w-lg max-h-[92vh] overflow-y-auto">
        <DialogHeader><DialogTitle>Foto de {item.name || "la colección"}</DialogTitle><DialogDescription>Solo se ve lo que queda dentro del rombo.</DialogDescription></DialogHeader>
        <PositionEditor url={item.imageUrl!} fit="cover" {...pos} frame="diamond" onChange={setPos} />
        <div className="flex flex-wrap justify-between gap-2">
          <Button type="button" variant="ghost" onClick={onChange}>Cambiar foto</Button>
          <span className="flex gap-2"><Button type="button" variant="outline" onClick={onClose}>Cancelar</Button><Button type="button" onClick={() => onSave(pos)}>Listo</Button></span>
        </div>
      </DialogContent>
    </Dialog>
  );
}
