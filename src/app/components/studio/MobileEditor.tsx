// Editor de pantalla completa para celular: la historia al centro, herramientas encima y plantillas abajo.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Images, PanelBottom, Ruler, Search, Type, X, ZoomIn } from "lucide-react";

type Sheet = "product" | "photos" | "text" | "sizes" | "zoom" | "publish";
const TITLES: Record<Sheet, string> = { product: "Elige el producto", photos: "Fotos", text: "Texto y precio", sizes: "Tallas", zoom: "Acercar la foto", publish: "¿Dónde la publicas?" };

export function MobileEditor({ productName, templateName, styleName, preview, carousel, sheets, onStyle, onClose, notice, productKey }: {
  productName: string; templateName: string; styleName: string;
  preview: ReactNode; carousel: ReactNode;
  /** Contenido de cada hoja; si falta una, su botón no sale */
  sheets: Partial<Record<Sheet, ReactNode>>;
  onStyle: () => void; onClose: () => void;
  notice: string | null;
  /** Cambia al escoger otro producto: cierra la lista */
  productKey: string;
}) {
  const [open, setOpen] = useState<Sheet | null>(null);
  const panel = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const show = (s: Sheet) => { opener.current = document.activeElement as HTMLElement; setOpen(s); };
  const hide = () => { setOpen(null); opener.current?.focus(); };

  useEffect(() => { setOpen((s) => (s === "product" ? null : s)); }, [productKey]);
  useEffect(() => { if (open && !sheets[open]) setOpen(null); }, [open, sheets]);
  useEffect(() => { if (open) panel.current?.focus(); }, [open]);
  useEffect(() => {
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = before; };
  }, []);

  const glass = "bg-black/60 text-white flex items-center justify-center rounded-full";
  const tools: [Sheet, string, typeof Type][] = [["photos", "Fotos", Images], ["text", "Texto y precio", Type], ["sizes", "Tallas", Ruler], ["zoom", "Acercar la foto", ZoomIn]];

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label="Armar historia" className="fixed inset-0 z-40 bg-neutral-950 text-white flex flex-col"
      onKeyDown={(e) => { if (e.key === "Escape") { if (open) hide(); else onClose(); } }}>
      <div className="relative flex-1 min-h-0 flex items-start justify-center pt-[env(safe-area-inset-top)]">
        <div className="relative rounded-2xl overflow-hidden bg-gray-100" style={{ height: "min(100%, 177.78vw)", aspectRatio: "9 / 16" }}>{preview}</div>
        <div className="absolute inset-x-3 top-[calc(0.75rem+env(safe-area-inset-top))] flex items-center justify-between gap-3">
          <button type="button" aria-label="Cerrar el editor" onClick={onClose} className={`${glass} w-11 h-11 shrink-0`}><X className="w-5 h-5" /></button>
          <button type="button" onClick={() => show("product")} aria-label={`Cambiar producto: ${productName}`} className={`${glass} h-11 px-4 gap-2 min-w-0 text-sm font-semibold`}>
            <Search className="w-4 h-4 shrink-0" /><span className="truncate">{productName}</span>
          </button>
        </div>
        <div className="absolute right-3 top-[calc(4.5rem+env(safe-area-inset-top))] flex flex-col gap-2.5">
          {tools.filter(([id]) => sheets[id]).map(([id, label, Icon]) => (
            <button key={id} type="button" aria-label={label} onClick={() => show(id)} className={`${glass} w-11 h-11`}><Icon className="w-5 h-5" /></button>
          ))}
          <button type="button" aria-label={`Cambiar estilo. Ahora: ${styleName}`} onClick={onStyle} className={`${glass} w-11 h-11`}><PanelBottom className="w-5 h-5" /></button>
        </div>
        {notice && <p role="alert" className="absolute inset-x-6 top-1/3 rounded-xl bg-black/80 px-4 py-3 text-sm text-center">{notice}</p>}
      </div>

      <div className="shrink-0 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        {carousel}
        <div className="flex items-center justify-between gap-3 px-4 pt-2">
          <span aria-live="polite" className="text-sm font-semibold truncate">{templateName}</span>
          <button type="button" onClick={() => show("publish")} className="shrink-0 h-11 px-6 rounded-full bg-emerald-600 text-white text-sm font-semibold">Publicar</button>
        </div>
      </div>

      {open && (
        <>
          <button type="button" aria-label="Cerrar" tabIndex={-1} onClick={hide} className="absolute inset-0 bg-black/20" />
          <div ref={panel} tabIndex={-1} role="group" aria-label={TITLES[open]}
            className="absolute inset-x-0 bottom-0 max-h-[62dvh] overflow-y-auto rounded-t-2xl bg-white text-gray-900 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] space-y-4 outline-none">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold">{TITLES[open]}</h3>
              <button type="button" onClick={hide} className="min-h-[44px] px-3 -mr-3 text-sm font-semibold text-emerald-700">Listo</button>
            </div>
            {sheets[open]}
          </div>
        </>
      )}
    </div>,
    document.body,
  );
}
