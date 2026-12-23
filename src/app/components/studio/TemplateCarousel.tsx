// Carrusel de plantillas con la elegida al centro y más grande. "cards" en escritorio, "circles" en celular.
import { useRef, type KeyboardEvent, type PointerEvent } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { StoryThumb } from "./StoryPreview";
import { SOON, TEMPLATES, type StoryTemplate } from "./templates";
import type { PhotoView, StoryContent } from "./storyImage";

const LOOK = {
  cards: { w: 128, h: 228, gap: 112, side: 0.72, step: 0.12, shown: 2, height: 236 },
  circles: { w: 60, h: 60, gap: 64, side: 0.76, step: 0, shown: 3, height: 66 },
};

export function TemplateCarousel({ kind, value, onChange, img, contentOf, view }: {
  kind: keyof typeof LOOK;
  value: StoryTemplate; onChange: (t: StoryTemplate) => void;
  img: ImageBitmap | null; contentOf: (t: string) => StoryContent; view: PhotoView;
}) {
  const look = LOOK[kind];
  const items = [...TEMPLATES.map((t) => ({ ...t, soon: false })), ...SOON.map((t) => ({ ...t, soon: true }))];
  const at = TEMPLATES.findIndex((t) => t.id === value);
  const go = (i: number) => { const t = TEMPLATES[i]; if (t) onChange(t.id); };
  const swipe = useRef<number | null>(null);
  const swiped = useRef(false);
  const radios = useRef<(HTMLButtonElement | null)[]>([]);

  const down = (e: PointerEvent) => { swipe.current = e.clientX; swiped.current = false; };
  const up = (e: PointerEvent) => {
    if (swipe.current === null) return;
    const d = e.clientX - swipe.current;
    swipe.current = null;
    if (Math.abs(d) < 30) return;
    swiped.current = true; // el clic que sigue al arrastre no elige
    go(Math.max(0, Math.min(TEMPLATES.length - 1, at - Math.sign(d) * Math.max(1, Math.round(Math.abs(d) / look.gap)))));
  };
  const keys = (e: KeyboardEvent) => {
    const d = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    const n = Math.max(0, Math.min(TEMPLATES.length - 1, at + d));
    go(n); radios.current[n]?.focus();
  };
  const arrow = "absolute top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full border border-gray-200 bg-white text-gray-700 flex items-center justify-center hover:bg-gray-50 disabled:opacity-30";

  return (
    <div className="relative isolate">
      <div role="radiogroup" aria-label="Plantilla" onKeyDown={keys} onPointerDown={down} onPointerUp={up} onPointerCancel={() => { swipe.current = null; }}
        className="relative overflow-hidden touch-pan-y select-none" style={{ height: look.height }}>
        {items.map((t, i) => {
          const d = i - at, far = Math.abs(d);
          const scale = d ? Math.max(0.4, look.side - look.step * (far - 1)) : 1;
          return (
            <button key={t.id} type="button" role="radio" aria-checked={!d} aria-label={t.soon ? `${t.label}, pronto` : t.label} aria-disabled={t.soon || undefined}
              ref={(el) => { radios.current[i] = el; }} tabIndex={d ? -1 : 0}
              onClick={() => { if (swiped.current) { swiped.current = false; return; } if (!t.soon) go(i); }}
              className={`absolute top-1/2 left-1/2 bg-gray-100 overflow-hidden transition-[transform,opacity] duration-200 motion-reduce:transition-none ${kind === "cards" ? "rounded-xl" : "rounded-full"} ${d ? "border border-gray-300" : "ring-[3px] ring-emerald-600"} ${t.soon ? "cursor-default" : ""}`}
              style={{
                width: look.w, height: look.h, marginLeft: -look.w / 2, marginTop: -look.h / 2, zIndex: 10 - far,
                transform: `translateX(${d * look.gap}px) scale(${scale})`,
                opacity: far > look.shown ? 0 : t.soon ? 0.45 : d ? 0.75 : 1, pointerEvents: far > look.shown ? "none" : undefined,
              }}>
              {far <= look.shown && (kind === "cards"
                ? <StoryThumb img={img} content={contentOf(t.id)} view={view} scale={0.24} />
                // En el círculo se asoma la parte de en medio: producto y etiqueta
                : <span className="absolute left-0 w-full aspect-[9/16]" style={{ top: "-52%" }}><StoryThumb img={img} content={contentOf(t.id)} view={view} scale={0.12} /></span>)}
              {t.soon && <span className={`absolute inset-x-0 bottom-0 bg-black/70 text-white font-semibold text-center ${kind === "cards" ? "py-1.5 text-sm" : "pb-1 text-[10px]"}`}>Pronto</span>}
            </button>
          );
        })}
      </div>
      {kind === "cards" && (
        <>
          <button type="button" aria-label="Plantilla anterior" disabled={at <= 0} onClick={() => go(at - 1)} className={`${arrow} left-0`}><ChevronLeft className="w-4 h-4" /></button>
          <button type="button" aria-label="Plantilla siguiente" disabled={at >= TEMPLATES.length - 1} onClick={() => go(at + 1)} className={`${arrow} right-0`}><ChevronRight className="w-4 h-4" /></button>
        </>
      )}
    </div>
  );
}
