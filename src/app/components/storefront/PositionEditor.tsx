// Acomodar la foto dentro de su recuadro: se arrastra, o se mueve con las barras.
import { useRef, useState } from "react";
import { AlertTriangle, Move } from "lucide-react";
import { DIAMOND, FRAMES, frameLabel, type Fit, type Frame } from "../../types/storefront";
import { FramedPhoto } from "./FramedPhoto";

const clamp = (n: number) => Math.min(100, Math.max(0, n));

export function PositionEditor({ url, fit, posX, posY, frame, onChange }: {
  url: string; fit: Fit; posX: number; posY: number; frame: Frame; onChange: (p: { posX: number; posY: number }) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; posX: number; posY: number } | null>(null);
  const [size, setSize] = useState<{ url: string; w: number; h: number } | null>(null);
  const nat = size?.url === url ? size : null;

  const { ratio, width } = FRAMES[frame];
  const photoRatio = nat ? nat.w / nat.h : ratio;
  // Solo se puede mover hacia el lado en que sobra foto
  const movesX = fit === "cover" && photoRatio > ratio * 1.01;
  const movesY = fit === "cover" && photoRatio < ratio / 1.01;
  // Ancho real que le toca al recuadro después de recortar
  const usable = nat ? Math.round(fit === "cover" ? Math.min(nat.w, nat.h * ratio) : nat.w) : null;
  const blurry = usable !== null && usable < width * 0.6;
  const cut = nat && fit === "cover" ? Math.round((1 - Math.min(photoRatio / ratio, ratio / photoRatio)) * 100) : 0;

  const move = (e: React.PointerEvent) => {
    if (!drag.current || !box.current || !nat) return;
    const r = box.current.getBoundingClientRect();
    const scale = Math.max(r.width / nat.w, r.height / nat.h);
    const extraX = nat.w * scale - r.width, extraY = nat.h * scale - r.height;
    onChange({
      posX: movesX && extraX > 0 ? Math.round(clamp(drag.current.posX - ((e.clientX - drag.current.x) / extraX) * 100)) : posX,
      posY: movesY && extraY > 0 ? Math.round(clamp(drag.current.posY - ((e.clientY - drag.current.y) / extraY) * 100)) : posY,
    });
  };

  return (
    <div className="space-y-2">
      <div ref={box} style={{ aspectRatio: ratio, maxHeight: "42vh", touchAction: movesX || movesY ? "none" : undefined }}
        className={`relative mx-auto max-w-full rounded-lg overflow-hidden border border-gray-300 ${movesX || movesY ? "cursor-grab active:cursor-grabbing" : ""}`}
        onPointerDown={(e) => { if (!(movesX || movesY)) return; e.currentTarget.setPointerCapture(e.pointerId); drag.current = { x: e.clientX, y: e.clientY, posX, posY }; }}
        onPointerMove={move} onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }}>
        <FramedPhoto url={url} fit={fit} posX={posX} posY={posY} onSize={(w, h) => setSize({ url, w, h })} />
        {frame === "diamond" && (
          // Lo que queda fuera del rombo no se ve en la tienda
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden className="absolute inset-0 w-full h-full pointer-events-none">
            <path d={`M0 0H100V100H0Z M${DIAMOND.join("L")}Z`} fillRule="evenodd" fill="black" fillOpacity="0.55" />
          </svg>
        )}
        {(movesX || movesY) && (
          <span className="absolute bottom-2 left-1/2 -translate-x-1/2 inline-flex items-center gap-1 px-2 py-1 rounded-full bg-black/60 text-white text-xs pointer-events-none whitespace-nowrap"><Move className="w-3 h-3" />Arrastra para acomodar</span>
        )}
      </div>
      {movesX && <label className="flex items-center gap-3 text-sm text-gray-700"><span className="w-32">Izquierda-derecha</span><input type="range" min={0} max={100} value={posX} onChange={(e) => onChange({ posX: Number(e.target.value), posY })} className="flex-1 accent-emerald-600" /></label>}
      {movesY && <label className="flex items-center gap-3 text-sm text-gray-700"><span className="w-32">Arriba-abajo</span><input type="range" min={0} max={100} value={posY} onChange={(e) => onChange({ posX, posY: Number(e.target.value) })} className="flex-1 accent-emerald-600" /></label>}
      {nat && (
        <p className="text-xs text-gray-500">
          Tu foto mide {nat.w} × {nat.h}. Sugerido: {frameLabel(frame)}.{cut >= 5 && ` Se recorta un ${cut}%.`}
        </p>
      )}
      {blurry && (
        <p className="flex items-start gap-2 text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded px-3 py-2"><AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />Esta foto es chica para este espacio y puede verse borrosa.</p>
      )}
    </div>
  );
}

export function FitToggle({ fit, onChange }: { fit: Fit; onChange: (f: Fit) => void }) {
  return (
    <div className="inline-flex rounded-lg border border-gray-300 overflow-hidden text-sm" role="group" aria-label="Cómo se acomoda">
      {([["cover", "Llenar el espacio"], ["contain", "Foto completa"]] as const).map(([v, label]) => (
        <button key={v} type="button" aria-pressed={fit === v} onClick={() => onChange(v)}
          className={`px-3 py-1.5 ${fit === v ? "bg-emerald-600 text-white" : "bg-white text-gray-700 hover:bg-gray-50"}`}>{label}</button>
      ))}
    </div>
  );
}
