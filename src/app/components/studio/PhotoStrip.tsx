// Fotos del producto en una tira que se desliza
import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

export function PhotoStrip({ photos, selected, onPick }: {
  photos: { url: string; color?: string }[]; selected: string | null; onPick: (url: string) => void;
}) {
  const strip = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState({ left: false, right: false });
  const check = () => {
    const el = strip.current;
    if (el) setMore({ left: el.scrollLeft > 4, right: el.scrollLeft + el.clientWidth < el.scrollWidth - 4 });
  };
  useEffect(() => {
    check();
    const el = strip.current;
    if (!el) return;
    const o = new ResizeObserver(check);
    o.observe(el);
    return () => o.disconnect();
  }, [photos]);
  const slide = (d: number) => strip.current?.scrollBy({ left: d * strip.current.clientWidth * 0.8, behavior: "smooth" });
  const arrow = "absolute top-8 -translate-y-1/2 z-10 w-8 h-8 rounded-full border border-gray-200 bg-white text-gray-700 shadow-sm flex items-center justify-center hover:bg-gray-50";

  if (!photos.length) return <p className="text-sm text-gray-500">Este producto no tiene fotos.</p>;
  return (
    <div className="relative">
      <div ref={strip} onScroll={check} className="flex gap-2 overflow-x-auto p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {photos.map((f, i) => (
          <button key={f.url} type="button" onClick={() => onPick(f.url)} aria-pressed={selected === f.url} aria-label={`Usar foto ${i + 1}${f.color ? ` ${f.color}` : ""}`}
            className={`shrink-0 w-16 rounded-lg overflow-hidden border text-left ${i === 0 ? "ml-auto" : ""} ${i === photos.length - 1 ? "mr-auto" : ""} ${selected === f.url ? "ring-2 ring-emerald-600 border-transparent" : "border-gray-200 hover:ring-2 hover:ring-emerald-300"}`}>
            <img src={f.url} alt="" loading="lazy" className="w-full aspect-square object-cover bg-gray-50" />
            {f.color && <span className="block px-1.5 py-0.5 text-[11px] text-gray-600 truncate">{f.color}</span>}
          </button>
        ))}
      </div>
      {more.left && <button type="button" aria-label="Fotos anteriores" onClick={() => slide(-1)} className={`${arrow} left-0`}><ChevronLeft className="w-4 h-4" /></button>}
      {more.right && <button type="button" aria-label="Más fotos" onClick={() => slide(1)} className={`${arrow} right-0`}><ChevronRight className="w-4 h-4" /></button>}
    </div>
  );
}
