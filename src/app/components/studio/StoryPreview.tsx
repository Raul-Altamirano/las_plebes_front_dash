// La historia en vivo. La foto se mueve arrastrando y se acerca pellizcando; lo mismo se publica.
import { useEffect, useRef, useState, type PointerEvent, type KeyboardEvent } from "react";
import { RotateCcw, ZoomIn, ZoomOut } from "lucide-react";
import { MAX_ZOOM, START_VIEW, drawStory, type PhotoView, type Placement, type StoryContent } from "./storyImage";

const limit = (z: number) => Math.min(MAX_ZOOM, Math.max(1, z));

export function StoryPreview({ img, content, view, onView, onPlaced, label }: {
  img: ImageBitmap | null; content: StoryContent;
  view: PhotoView; onView: (v: PhotoView) => void;
  onPlaced: (p: Placement | null) => void;
  label: string;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const placed = useRef<Placement | null>(null);
  const fingers = useRef(new Map<number, { x: number; y: number }>());
  const start = useRef<{ x: number; y: number; dist: number; view: PhotoView } | null>(null);

  useEffect(() => {
    if (!canvas.current) return;
    const p = drawStory(canvas.current, img, { ...content, view });
    placed.current = p;
    onPlaced(p);
  }, [img, content, view, onPlaced]);

  /** Punto medio y separación de los dedos (o el mouse) */
  const gesture = () => {
    const pts = [...fingers.current.values()];
    const x = pts.reduce((s, p) => s + p.x, 0) / pts.length, y = pts.reduce((s, p) => s + p.y, 0) / pts.length;
    return { x, y, dist: pts.length > 1 ? Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) : 0 };
  };
  // Se parte de donde quedó de verdad la foto, no de lo que se intentó mover de más
  const begin = () => {
    start.current = fingers.current.size
      ? { ...gesture(), view: { zoom: view.zoom, dx: placed.current?.dx ?? 0, dy: placed.current?.dy ?? 0 } } : null;
  };
  const down = (e: PointerEvent) => {
    if (!img || fingers.current.size >= 2) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    begin();
  };
  const move = (e: PointerEvent) => {
    if (!start.current || !fingers.current.has(e.pointerId)) return;
    fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const g = gesture(), s = start.current;
    const k = 1080 / (canvas.current?.clientWidth || 1080);
    onView({
      zoom: s.dist && g.dist ? limit(s.view.zoom * (g.dist / s.dist)) : s.view.zoom,
      dx: s.view.dx + (g.x - s.x) * k, dy: s.view.dy + (g.y - s.y) * k,
    });
  };
  const up = (e: PointerEvent) => { if (fingers.current.delete(e.pointerId)) begin(); };
  const keys = (e: KeyboardEvent) => {
    const d = ({ ArrowLeft: [-24, 0], ArrowRight: [24, 0], ArrowUp: [0, -24], ArrowDown: [0, 24] } as Record<string, number[]>)[e.key];
    if (!d || !img) return;
    e.preventDefault();
    onView({ zoom: view.zoom, dx: (placed.current?.dx ?? 0) + d[0], dy: (placed.current?.dy ?? 0) + d[1] });
  };

  return (
    <canvas ref={canvas} role="img" aria-label={label} tabIndex={img ? 0 : -1}
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onKeyDown={keys}
      className={`block w-full h-full touch-none select-none focus-visible:outline-2 focus-visible:outline-emerald-600 ${img ? "cursor-grab active:cursor-grabbing" : ""}`} />
  );
}

/** Lupa: acercar hasta 150 % y regresar al encuadre inicial */
export function ZoomBar({ view, onView, blurry, disabled }: { view: PhotoView; onView: (v: PhotoView) => void; blurry: boolean; disabled?: boolean }) {
  const pct = Math.round(view.zoom * 100);
  const to = (z: number) => onView({ ...view, zoom: limit(Math.round(z * 10) / 10) });
  const btn = "w-11 h-11 lg:w-9 lg:h-9 rounded-full border border-gray-200 bg-white text-gray-700 flex items-center justify-center hover:bg-gray-50 disabled:opacity-40";
  const moved = view.zoom !== 1 || view.dx !== 0 || view.dy !== 0;
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-center gap-2">
        <button type="button" className={btn} aria-label="Alejar la foto" disabled={disabled || view.zoom <= 1} onClick={() => to(view.zoom - 0.1)}><ZoomOut className="w-4 h-4" /></button>
        <span aria-live="polite" className="w-12 text-center text-sm font-semibold tabular-nums text-gray-800">{pct}%</span>
        <button type="button" className={btn} aria-label="Acercar la foto" disabled={disabled || view.zoom >= MAX_ZOOM} onClick={() => to(view.zoom + 0.1)}><ZoomIn className="w-4 h-4" /></button>
        <button type="button" className={btn} aria-label="Regresar la foto a como estaba" disabled={disabled || !moved} onClick={() => onView(START_VIEW)}><RotateCcw className="w-4 h-4" /></button>
      </div>
      {blurry && !disabled && <p className="text-center text-xs text-amber-800">La foto original es chica: puede verse borrosa.</p>}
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
