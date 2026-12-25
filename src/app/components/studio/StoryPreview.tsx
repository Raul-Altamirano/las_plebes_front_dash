// La historia en vivo. Se arrastran la foto, la tarjeta y el @; la foto se acerca pellizcando. Lo mismo se publica.
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, RotateCcw, ZoomIn, ZoomOut } from "lucide-react";
import { APP_LINE, MAX_ZOOM, START_VIEW, STORY_H, STORY_W, drawStory, type PhotoView, type Placement, type Rect, type StoryContent, type StoryStyle } from "./storyImage";

/** Lo que se puede mover */
export type Piece = "photo" | "card" | "handle";
const NUDGE = 24;

const viewOf = ({ zoom, dx, dy, card, hx, hy }: PhotoView): PhotoView => ({ zoom, dx, dy, card, hx, hy });
/** Mueve una pieza desde un acomodo dado */
function shift(from: PhotoView, piece: Piece, x: number, y: number): PhotoView {
  if (piece === "card") return { ...from, card: from.card + y };
  if (piece === "handle") return { ...from, hx: from.hx + x, hy: from.hy + y };
  return { ...from, dx: from.dx + x, dy: from.dy + y };
}
const inside = (r: Rect | null, x: number, y: number, pad = 0) => !!r && x >= r.x - pad && x <= r.x + r.w + pad && y >= r.y - pad && y <= r.y + r.h + pad;
const pct = (r: Rect) => ({ left: `${(r.x / STORY_W) * 100}%`, top: `${(r.y / STORY_H) * 100}%`, width: `${(r.w / STORY_W) * 100}%`, height: `${(r.h / STORY_H) * 100}%` });

export function StoryPreview({ img, content, view, onView, placed, onPlaced, piece, onPiece, label, marked = true }: {
  img: ImageBitmap | null; content: StoryContent;
  view: PhotoView; onView: (v: PhotoView) => void;
  placed: Placement | null; onPlaced: (p: Placement) => void;
  piece: Piece; onPiece: (p: Piece) => void;
  label: string;
  /** Dejar marcado lo elegido; si no, solo mientras se arrastra */
  marked?: boolean;
}) {
  const [dragging, setDragging] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const now = useRef<Placement | null>(null);
  const fingers = useRef(new Map<number, { x: number; y: number }>());
  const start = useRef<{ x: number; y: number; dist: number; view: PhotoView; piece: Piece } | null>(null);

  useEffect(() => {
    if (!canvas.current) return;
    now.current = drawStory(canvas.current, img, { ...content, view });
    onPlaced(now.current);
  }, [img, content, view, onPlaced]);

  /** Punto medio y separación de los dedos (o el mouse) */
  const gesture = () => {
    const pts = [...fingers.current.values()];
    const x = pts.reduce((s, p) => s + p.x, 0) / pts.length, y = pts.reduce((s, p) => s + p.y, 0) / pts.length;
    return { x, y, dist: pts.length > 1 ? Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) : 0 };
  };
  // Se parte de donde quedó de verdad cada pieza, no de lo que se intentó mover de más
  const begin = (what: Piece) => {
    start.current = fingers.current.size && now.current ? { ...gesture(), view: viewOf(now.current), piece: what } : null;
  };
  const scale = () => STORY_W / (canvas.current?.clientWidth || STORY_W);
  const down = (e: PointerEvent) => {
    const p = now.current;
    if (!img || !p || fingers.current.size >= 2) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const box = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - box.left) * scale(), y = (e.clientY - box.top) * scale();
    // Con dos dedos siempre es la foto
    const what: Piece = fingers.current.size > 1 ? "photo" : inside(p.handleRect, x, y, 40) ? "handle" : inside(p.cardRect, x, y) ? "card" : "photo";
    onPiece(what);
    setDragging(true);
    begin(what);
  };
  const move = (e: PointerEvent) => {
    if (!start.current || !fingers.current.has(e.pointerId)) return;
    fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const g = gesture(), s = start.current, k = scale();
    const next = shift(s.view, s.piece, (g.x - s.x) * k, (g.y - s.y) * k);
    onView(s.dist && g.dist ? { ...next, zoom: Math.max(now.current?.minZoom ?? 1, Math.min(MAX_ZOOM, s.view.zoom * (g.dist / s.dist))) } : next);
  };
  const up = (e: PointerEvent) => { if (fingers.current.delete(e.pointerId)) { begin(start.current?.piece ?? "photo"); setDragging(fingers.current.size > 0); } };
  const keys = (e: KeyboardEvent) => {
    const d = ({ ArrowLeft: [-NUDGE, 0], ArrowRight: [NUDGE, 0], ArrowUp: [0, -NUDGE], ArrowDown: [0, NUDGE] } as Record<string, number[]>)[e.key];
    if (!d || !img || !now.current) return;
    e.preventDefault();
    onView(shift(viewOf(now.current), piece, d[0], d[1]));
  };
  const mark = placed && img && (marked || dragging) && (piece === "card" ? placed.cardRect : piece === "handle" ? placed.handleRect : null);

  return (
    <>
      <canvas ref={canvas} role="img" aria-label={label} tabIndex={img ? 0 : -1}
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onKeyDown={keys}
        className={`block w-full h-full touch-none select-none focus-visible:outline-2 focus-visible:outline-emerald-600 ${img ? "cursor-grab active:cursor-grabbing" : ""}`} />
      {/* Marca de lo elegido: solo en pantalla, no sale en la imagen */}
      {mark && <span aria-hidden className={`absolute pointer-events-none border-2 border-emerald-400 ${piece === "handle" ? "rounded-full" : content.style === "card" ? "rounded-2xl" : ""}`} style={pct(mark)} />}
      {mark && piece === "card" && content.style === "card" && mark.y + mark.h > APP_LINE + 1 && (
        <span aria-hidden className="absolute inset-x-0 pointer-events-none border-t-2 border-dashed border-amber-400" style={{ top: `${(APP_LINE / STORY_H) * 100}%` }}>
          <span className="absolute right-1 -top-[18px] rounded bg-amber-400 px-1 text-[10px] leading-4 font-semibold text-amber-950">La app puede tapar esto</span>
        </span>
      )}
    </>
  );
}

const round = "w-11 h-11 lg:w-9 lg:h-9 shrink-0 rounded-full border border-gray-200 bg-white text-gray-700 flex items-center justify-center hover:bg-gray-50 disabled:opacity-40";

/** Lupa: de la foto completa hasta 150 % */
export function ZoomBar({ view, onView, placed, disabled }: { view: PhotoView; onView: (v: PhotoView) => void; placed: Placement | null; disabled?: boolean }) {
  const min = placed?.minZoom ?? 1, zoom = placed?.zoom ?? view.zoom;
  const to = (z: number) => onView({ ...view, zoom: Math.max(min, Math.min(MAX_ZOOM, Math.round(z * 10) / 10)) });
  return (
    <div className="flex items-center justify-center gap-1.5">
      <button type="button" className={round} aria-label="Alejar la foto" disabled={disabled || zoom <= min + 0.001} onClick={() => to(zoom - 0.1)}><ZoomOut className="w-4 h-4" /></button>
      <span aria-live="polite" className="w-12 text-center text-sm font-semibold tabular-nums text-gray-800">{Math.round(zoom * 100)}%</span>
      <button type="button" className={round} aria-label="Acercar la foto" disabled={disabled || zoom >= MAX_ZOOM} onClick={() => to(zoom + 0.1)}><ZoomIn className="w-4 h-4" /></button>
    </div>
  );
}

interface MoveProps {
  view: PhotoView; onView: (v: PhotoView) => void; placed: Placement | null;
  piece: Piece; onPiece: (p: Piece) => void; style: StoryStyle; disabled?: boolean;
}
function useMove({ view, onView, placed, piece, onPiece, style }: MoveProps) {
  const pieces: [Piece, string][] = [["photo", "Foto"], ["card", style === "card" ? "Tarjeta" : "Panel"], ...(placed?.handleRect ? [["handle", "@"] as [Piece, string]] : [])];
  return {
    pieces: pieces.map(([id, label]) => ({ id, label, name: id === "handle" ? "Mover el @" : `Mover ${label.toLowerCase()}` })),
    nudge: (x: number, y: number) => { if (placed) onView(shift(viewOf(placed), piece, x * NUDGE, y * NUDGE)); },
    moved: (Object.keys(START_VIEW) as (keyof PhotoView)[]).some((k) => view[k] !== START_VIEW[k]),
    reset: () => { onView(START_VIEW); onPiece("photo"); },
  };
}

/** Mover con botones lo mismo que se arrastra: se elige la pieza y se empuja con las flechas */
export function MoveBar(props: MoveProps) {
  const { placed, piece, onPiece, disabled } = props;
  const { pieces, nudge, moved, reset } = useMove(props);
  return (
    <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-2">
      <div role="radiogroup" aria-label="Qué mover" className="flex gap-1 bg-gray-100 rounded-full p-1">
        {pieces.map((p) => (
          <button key={p.id} type="button" role="radio" aria-checked={piece === p.id} aria-label={p.name} disabled={disabled} onClick={() => onPiece(p.id)}
            className={`min-h-[30px] px-3 rounded-full text-[13px] font-semibold ${piece === p.id ? "bg-white shadow-sm text-emerald-800" : "text-gray-600"}`}>{p.label}</button>
        ))}
      </div>
      <div className="flex gap-1.5">
        <button type="button" className={round} aria-label="Mover a la izquierda" disabled={disabled || piece === "card"} onClick={() => nudge(-1, 0)}><ArrowLeft className="w-4 h-4" /></button>
        <button type="button" className={round} aria-label="Mover arriba" disabled={disabled} onClick={() => nudge(0, -1)}><ArrowUp className="w-4 h-4" /></button>
        <button type="button" className={round} aria-label="Mover abajo" disabled={disabled} onClick={() => nudge(0, 1)}><ArrowDown className="w-4 h-4" /></button>
        <button type="button" className={round} aria-label="Mover a la derecha" disabled={disabled || piece === "card"} onClick={() => nudge(1, 0)}><ArrowRight className="w-4 h-4" /></button>
        <button type="button" className={round} aria-label="Regresar todo a su lugar" disabled={disabled || !moved} onClick={reset}><RotateCcw className="w-4 h-4" /></button>
      </div>
      {placed?.blurry && !disabled && <p className="basis-full text-center text-xs text-amber-800">La foto original es chica: puede verse borrosa.</p>}
    </div>
  );
}

/** Lo mismo para el celular: dos renglones que ocupan la barra de abajo, sin tapar la historia. La lupa sale solo con la foto. */
export function MobileMoveBar(props: MoveProps & { onDone: () => void }) {
  const { view, onView, placed, piece, onPiece, disabled, onDone } = props;
  const { pieces, nudge, moved, reset } = useMove(props);
  const min = placed?.minZoom ?? 1, zoom = placed?.zoom ?? view.zoom;
  const to = (z: number) => onView({ ...view, zoom: Math.max(min, Math.min(MAX_ZOOM, Math.round(z * 10) / 10)) });
  const btn = "w-11 h-11 shrink-0 rounded-full bg-neutral-800 text-white flex items-center justify-center active:bg-neutral-700 disabled:opacity-35";
  return (
    <div className="h-full px-3 flex flex-col justify-center gap-1.5">
      <div className="flex items-center justify-between gap-2">
        <div role="radiogroup" aria-label="Qué mover" className="flex bg-neutral-800 rounded-full p-1">
          {pieces.map((p) => (
            <button key={p.id} type="button" role="radio" aria-checked={piece === p.id} aria-label={p.name} disabled={disabled} onClick={() => onPiece(p.id)}
              className={`h-9 px-3.5 rounded-full text-[13px] font-semibold ${piece === p.id ? "bg-white text-neutral-900" : "text-neutral-200"}`}>{p.label}</button>
          ))}
        </div>
        {placed?.blurry && <span className="min-w-0 text-[11px] leading-tight text-amber-300">Puede verse borrosa</span>}
        <button type="button" onClick={onDone} className="h-11 px-5 shrink-0 rounded-full bg-emerald-600 text-white text-sm font-semibold">Listo</button>
      </div>
      <div className="flex items-center justify-center gap-1.5">
        {piece !== "card" && <button type="button" className={btn} aria-label="Mover a la izquierda" disabled={disabled} onClick={() => nudge(-1, 0)}><ArrowLeft className="w-4 h-4" /></button>}
        <button type="button" className={btn} aria-label="Mover arriba" disabled={disabled} onClick={() => nudge(0, -1)}><ArrowUp className="w-4 h-4" /></button>
        <button type="button" className={btn} aria-label="Mover abajo" disabled={disabled} onClick={() => nudge(0, 1)}><ArrowDown className="w-4 h-4" /></button>
        {piece !== "card" && <button type="button" className={btn} aria-label="Mover a la derecha" disabled={disabled} onClick={() => nudge(1, 0)}><ArrowRight className="w-4 h-4" /></button>}
        {piece === "photo" && (
          <>
            <button type="button" className={btn} aria-label="Alejar la foto" disabled={disabled || zoom <= min + 0.001} onClick={() => to(zoom - 0.1)}><ZoomOut className="w-4 h-4" /></button>
            <button type="button" className={btn} aria-label="Acercar la foto" disabled={disabled || zoom >= MAX_ZOOM} onClick={() => to(zoom + 0.1)}><ZoomIn className="w-4 h-4" /></button>
          </>
        )}
        <button type="button" className={btn} aria-label="Regresar todo a su lugar" disabled={disabled || !moved} onClick={reset}><RotateCcw className="w-4 h-4" /></button>
      </div>
    </div>
  );
}

/** Miniatura quieta de una plantilla */
export function StoryThumb({ img, content, view, scale }: { img: ImageBitmap | null; content: StoryContent; view: PhotoView; scale: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => { if (canvas.current) drawStory(canvas.current, img, { ...content, view }, scale); }, [img, content, view, scale]);
  return <canvas ref={canvas} aria-hidden className="block w-full h-full" />;
}

export function useDesktop() {
  const [desktop, setDesktop] = useState(() => window.matchMedia("(min-width: 1024px)").matches);
  useEffect(() => {
    const m = window.matchMedia("(min-width: 1024px)");
    const on = () => setDesktop(m.matches);
    m.addEventListener("change", on); on();
    return () => m.removeEventListener("change", on);
  }, []);
  return desktop;
}
