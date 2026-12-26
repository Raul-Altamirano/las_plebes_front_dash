// Pasos en tarjetas con profundidad: se deslizan con el dedo, se tocan arriba o se usa Siguiente.
import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";

export interface DeckStep {
  id: string;
  /** Nombre corto, arriba */
  tab: string;
  title: string;
  state: "ok" | "warn" | "idle";
  content: ReactNode;
}

const TILT = 38;      // grados que giran las de al lado
const GAP = 0.66;     // separación, en anchos de tarjeta
const DEPTH = 130;    // cuánto se van hacia atrás
const START_PX = 10;  // antes de esto es un toque, no un arrastre
const SWIPE_PX = 50;

const TAB: Record<DeckStep["state"] | "on", string> = {
  on: "bg-gray-900 border-gray-900 text-white",
  ok: "bg-emerald-50 border-emerald-700 text-emerald-800",
  warn: "bg-amber-50 border-amber-700 text-amber-900",
  idle: "bg-white border-gray-300 text-gray-600",
};

export function StepTabs({ steps, step, onStep }: { steps: DeckStep[]; step: number; onStep: (n: number) => void }) {
  return (
    <div className="flex gap-1">
      {steps.map((s, i) => {
        const on = i === step;
        return (
          <button key={s.id} type="button" aria-current={on ? "step" : undefined} onClick={() => onStep(i)}
            className={`flex-auto min-h-11 px-1 rounded-lg border text-xs font-bold whitespace-nowrap ${TAB[on ? "on" : s.state]}`}>
            {!on && s.state === "ok" && <span aria-label="Listo">✓ </span>}
            {!on && s.state === "warn" && <span aria-label="Falta algo">! </span>}
            {s.tab}
          </button>
        );
      })}
    </div>
  );
}

function Card({ step, offset, moving, onGo }: { step: DeckStep; offset: number; moving: boolean; onGo: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const active = Math.abs(offset) < 0.5;
  const a = Math.abs(offset);
  // Las de al lado no reciben foco ni las lee el lector de pantalla
  useEffect(() => { ref.current?.toggleAttribute("inert", !active); }, [active]);
  return (
    <section aria-label={step.title}
      className={`absolute top-3 bottom-4 left-1/2 w-[82vw] max-w-[400px] -ml-[min(41vw,200px)] rounded-2xl bg-white shadow-[0_10px_28px_rgba(15,23,42,0.2)] overflow-hidden ${
        moving ? "" : "transition-[transform,opacity,visibility] duration-[420ms] ease-[cubic-bezier(0.2,0.8,0.2,1)] motion-reduce:transition-none"}`}
      style={{
        transform: `translateX(${offset * GAP * 100}%) translateZ(${-a * DEPTH}px) rotateY(${-offset * TILT}deg)`,
        opacity: a <= 1 ? 1 - a * 0.35 : Math.max(0, 0.65 - (a - 1) * 1.3),
        zIndex: 10 - Math.round(a),
        visibility: a > 1.6 ? "hidden" : "visible",
      }}>
      {/* pan-y también aquí: el área con scroll no hereda el touch-action de afuera y el navegador se quedaría con el gesto */}
      <div ref={ref} className="h-full overflow-y-auto overscroll-contain [touch-action:pan-y] px-4 py-4 space-y-4">
        <h2 className="text-xl font-extrabold text-gray-900">{step.title}</h2>
        {step.content}
      </div>
      {!active && <button type="button" tabIndex={-1} aria-label={`Ir a ${step.tab}`} onClick={onGo} className="absolute inset-0" />}
    </section>
  );
}

export function StepDeck({ steps, step, onStep }: { steps: DeckStep[]; step: number; onStep: (n: number) => void }) {
  const [drag, setDrag] = useState<number | null>(null); // en anchos de tarjeta
  const start = useRef<{ x: number; y: number; width: number; on: boolean } | null>(null);
  const swallow = useRef(false); // el toque con el que se soltó un arrastre no cuenta como clic
  const last = steps.length - 1;

  const down = (e: PointerEvent<HTMLDivElement>) => {
    swallow.current = false;
    if (!e.isPrimary || (e.target as HTMLElement).closest("input, textarea, select")) return;
    const card = e.currentTarget.querySelector("section");
    start.current = { x: e.clientX, y: e.clientY, width: (card?.offsetWidth ?? 320) * GAP, on: false };
  };
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const s = start.current;
    if (!s) return;
    const dx = e.clientX - s.x;
    if (!s.on) {
      if (Math.abs(dx) < START_PX) return;
      if (Math.abs(e.clientY - s.y) > Math.abs(dx)) { start.current = null; return; } // va hacia arriba o abajo
      s.on = true;
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    const edge = (step === 0 && dx > 0) || (step === last && dx < 0);
    setDrag((dx * (edge ? 0.3 : 1)) / s.width);
  };
  const up = (e: PointerEvent<HTMLDivElement>, cancelled = false) => {
    const s = start.current;
    start.current = null;
    if (!s?.on) return;
    swallow.current = true;
    setDrag(null);
    const dx = e.clientX - s.x;
    if (cancelled || Math.abs(dx) < SWIPE_PX) return;
    onStep(Math.max(0, Math.min(last, step + (dx < 0 ? 1 : -1))));
  };

  return (
    <div className="relative flex-1 min-h-0 overflow-hidden [perspective:1100px] [touch-action:pan-y] select-none [&_input]:select-text [&_textarea]:select-text"
      onPointerDown={down} onPointerMove={move} onPointerUp={(e) => up(e)} onPointerCancel={(e) => up(e, true)}
      onClickCapture={(e) => { if (swallow.current) { swallow.current = false; e.stopPropagation(); e.preventDefault(); } }}>
      {steps.map((s, i) => <Card key={s.id} step={s} offset={i - step + (drag ?? 0)} moving={drag !== null} onGo={() => onStep(i)} />)}
    </div>
  );
}
