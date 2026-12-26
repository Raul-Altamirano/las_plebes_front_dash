// Editor de pantalla completa para celular: la historia, las herramientas en una columna aparte (no la tapan) y abajo las plantillas o los controles para mover.
import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { BadgePercent, Images, Move, Palette, Ruler, Search, Type, X } from "lucide-react";

type Sheet = "product" | "photos" | "text" | "sizes" | "promo" | "publish";
/** Controles que ocupan la barra de abajo */
export type Bar = "move" | "color";
const SLIDE_MS = 300;
/** Alto de la historia: todo lo que quepa, dejando 74 px a un lado para las herramientas */
const STORY_FIT = "min(100%, calc((100vw - 74px) * 16 / 9))";
const TITLES: Record<Sheet, string> = { product: "Elige el producto", photos: "Fotos", text: "Texto y precio", sizes: "Tallas", promo: "Promo", publish: "¿Dónde la publicas?" };

export function MobileEditor({ productName, templateName, preview, carousel, sheets, bar, onBar, bars, onClose, notice, closeKey }: {
  productName: string; templateName: string;
  preview: ReactNode; carousel: ReactNode;
  /** Contenido de cada hoja; si falta una, su botón no sale */
  sheets: Partial<Record<Sheet, ReactNode>>;
  /** Moviendo o cambiando el color: la barra de abajo cambia por sus controles, sin tapar la historia */
  bar: Bar | null; onBar: (b: Bar | null) => void; bars: Record<Bar, ReactNode>;
  onClose: () => void;
  notice: string | null;
  /** Cambia al escoger producto o al confirmar la publicación: cierra la hoja */
  closeKey: string;
}) {
  const [open, setOpen] = useState<Sheet | null>(null);
  const [up, setUp] = useState(false); // la hoja está arriba (o subiendo)
  const [drag, setDrag] = useState<number | null>(null); // cuánto la van jalando hacia abajo
  const panel = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const grip = useRef<{ y: number; at: number } | null>(null);
  const show = (s: Sheet) => { opener.current = document.activeElement as HTMLElement; setOpen(s); };
  const hide = () => { setUp(false); setDrag(null); opener.current?.focus({ preventScroll: true }); };

  // Entra abajo y en el siguiente cuadro sube; al cerrar baja y luego se quita
  useEffect(() => {
    if (!open) return;
    panel.current?.focus({ preventScroll: true });
    panel.current?.getBoundingClientRect(); // fija la posición de abajo para que haya desde dónde subir
    setUp(true);
  }, [open]);
  useEffect(() => {
    if (!open || up) return;
    const id = setTimeout(() => setOpen(null), SLIDE_MS);
    return () => clearTimeout(id);
  }, [open, up]);
  const first = useRef(true);
  useEffect(() => { if (first.current) first.current = false; else setUp(false); }, [closeKey]);
  useEffect(() => { if (open && !sheets[open]) setOpen(null); }, [open, sheets]);

  const gripDown = (e: PointerEvent) => { e.currentTarget.setPointerCapture(e.pointerId); grip.current = { y: e.clientY, at: e.timeStamp }; };
  const gripMove = (e: PointerEvent) => { if (grip.current) setDrag(Math.max(0, e.clientY - grip.current.y)); };
  const gripUp = (e: PointerEvent) => {
    const g = grip.current;
    grip.current = null;
    if (!g) return;
    const d = e.clientY - g.y, fast = d / Math.max(1, e.timeStamp - g.at) > 0.6;
    if (d > 90 || (d > 24 && fast)) hide(); else setDrag(null);
  };
  useEffect(() => {
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = before; };
  }, []);

  // El nombre de la plantilla sale un momento al cambiarla
  const [toast, setToast] = useState(true);
  useEffect(() => { setToast(true); const id = setTimeout(() => setToast(false), 1400); return () => clearTimeout(id); }, [templateName]);

  const tool = "w-11 h-11 shrink-0 rounded-full flex items-center justify-center bg-neutral-800 text-white active:bg-neutral-700";
  const tools: [Sheet, string, typeof Type][] = [["promo", "Promo", BadgePercent], ["photos", "Fotos", Images], ["text", "Texto y precio", Type], ["sizes", "Tallas", Ruler]];

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label="Armar historia" className="fixed inset-0 z-40 bg-neutral-950 text-white flex flex-col"
      onKeyDown={(e) => { if (e.key === "Escape") { if (open) hide(); else if (bar) onBar(null); else onClose(); } }}>
      <div className="flex-1 min-h-0 flex items-center justify-center gap-2.5 px-2.5 pt-[max(0.75rem,env(safe-area-inset-top))]">
        {/* Lo más grande que quepa a lo alto, dejando a un lado la columna de herramientas */}
        <div className="relative shrink-0 rounded-2xl overflow-hidden bg-gray-100" style={{ height: STORY_FIT, aspectRatio: "9 / 16" }}>
          {preview}
          <p aria-live="polite" className={`absolute left-1/2 -translate-x-1/2 bottom-3 max-w-[90%] truncate pointer-events-none rounded-full bg-black/75 px-3.5 py-1.5 text-[13px] font-semibold transition-opacity duration-300 ${toast ? "" : "opacity-0"}`}>{templateName}</p>
          {notice && <p role="alert" className="absolute inset-x-4 top-1/3 rounded-xl bg-black/80 px-4 py-3 text-sm text-center">{notice}</p>}
        </div>
        <div style={{ height: STORY_FIT }} className="overflow-y-auto flex flex-col gap-2.5 [scrollbar-width:none]">
          <button type="button" aria-label="Cerrar el editor" onClick={onClose} className={tool}><X className="w-5 h-5" /></button>
          <button type="button" aria-label={`Cambiar producto: ${productName}`} onClick={() => show("product")} className={tool}><Search className="w-5 h-5" /></button>
          {tools.filter(([id]) => sheets[id]).map(([id, label, Icon]) => (
            <button key={id} type="button" aria-label={label} onClick={() => show(id)} className={tool}><Icon className="w-5 h-5" /></button>
          ))}
          {([["move", "Acercar y mover", Move], ["color", "Color y estilo", Palette]] as const).map(([id, label, Icon]) => (
            <button key={id} type="button" aria-label={label} aria-pressed={bar === id} onClick={() => onBar(bar === id ? null : id)} className={bar === id ? tool.replace("bg-neutral-800 text-white", "bg-white text-neutral-900") : tool}><Icon className="w-5 h-5" /></button>
          ))}
        </div>
      </div>

      {/* Mide lo mismo en los dos modos: la historia no brinca al cambiar */}
      <div className="shrink-0 pb-[env(safe-area-inset-bottom)]">
        <div className="h-[106px]">
          {bar ? bars[bar] : (
            <div className="h-full flex items-center gap-3 pr-3">
              <div className="flex-1 min-w-0">{carousel}</div>
              <button type="button" onClick={() => show("publish")} className="shrink-0 h-12 px-6 rounded-full bg-emerald-600 text-white text-[15px] font-semibold">Publicar</button>
            </div>
          )}
        </div>
      </div>

      {open && (
        <>
          <button type="button" aria-label="Cerrar" tabIndex={-1} onClick={hide} className={`absolute inset-0 z-20 bg-black/25 transition-opacity duration-300 ${up ? "" : "opacity-0"}`} />
          <div ref={panel} tabIndex={-1} role="group" aria-label={TITLES[open]}
            style={{ transform: up ? `translateY(${drag ?? 0}px)` : "translateY(100%)", transition: drag === null ? `transform ${SLIDE_MS}ms cubic-bezier(.2,.8,.2,1)` : "none" }}
            className="motion-reduce:!transition-none absolute z-30 inset-x-0 bottom-0 max-h-[62dvh] overflow-y-auto rounded-t-2xl bg-white text-gray-900 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] space-y-4 outline-none">
            <div onPointerDown={gripDown} onPointerMove={gripMove} onPointerUp={gripUp} onPointerCancel={() => { grip.current = null; setDrag(null); }}
              className="sticky top-0 z-10 -mx-4 px-4 pt-2 bg-white touch-none select-none">
            <span aria-hidden className="block mx-auto w-10 h-1 rounded-full bg-gray-300" />
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold">{TITLES[open]}</h3>
              <button type="button" onPointerDown={(e) => e.stopPropagation()} onClick={hide} className="min-h-[44px] px-3 -mr-3 text-sm font-semibold text-emerald-700">Listo</button>
            </div>
            </div>
            {sheets[open]}
          </div>
        </>
      )}
    </div>,
    document.body,
  );
}
