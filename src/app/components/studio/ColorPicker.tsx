// Color y acabado de la tarjeta o el panel: en escritorio, junto al estilo; en celular, en la barra de abajo para no tapar la historia.
import { Check } from "lucide-react";
import { CARD_COLORS, FINISHES, inkFor, rgbOf, type CardColor, type Finish } from "./cardColor";
import type { StoryStyle } from "./storyImage";

export interface ColorProps {
  color: CardColor; onColor: (c: CardColor) => void;
  /** Color de la foto en el catálogo; null = no tiene */
  boot: { hex: string; name: string } | null;
  finish: Finish; onFinish: (f: Finish) => void;
}

function Dots({ color, onColor, boot, dark }: Pick<ColorProps, "color" | "onColor" | "boot"> & { dark?: boolean }) {
  const items = [...CARD_COLORS, { id: "bota" as const, label: boot ? `Color de la bota: ${boot.name}` : "Color de la bota: esta foto no tiene color en el catálogo", hex: boot?.hex ?? null }];
  return (
    <div role="radiogroup" aria-label="Color" className="flex items-center gap-1 lg:gap-2">
      {items.map((c) => {
        const on = c.id === color;
        return (
          <button key={c.id} type="button" role="radio" aria-checked={on} aria-label={c.label} title={c.label} disabled={!c.hex} onClick={() => onColor(c.id)}
            className={`shrink-0 flex items-center justify-center rounded-full disabled:opacity-40 ${dark ? "w-10 h-11" : "h-9"} ${c.id === "bota" && !dark ? "gap-2 pl-1 pr-3 border border-gray-200 text-[13px] font-semibold text-gray-700" : dark ? "" : "w-9"}`}>
            <span className={`w-7 h-7 shrink-0 rounded-full flex items-center justify-center border ${on ? `ring-2 ring-offset-2 ${dark ? "ring-white ring-offset-neutral-950" : "ring-emerald-600"}` : ""} ${dark ? "border-neutral-500" : "border-gray-300"}`}
              style={c.hex ? { background: c.hex, color: inkFor(rgbOf(c.hex)).main } : undefined}>
              {on ? <Check className="w-4 h-4" /> : c.id === "bota" && dark ? <span aria-hidden className="text-[11px]">🥾</span> : null}
            </span>
            {c.id === "bota" && !dark && "De la bota"}
          </button>
        );
      })}
    </div>
  );
}

export function ColorFields(p: ColorProps) {
  return (
    <div className="flex flex-col items-center gap-3">
      <Dots {...p} />
      <div role="radiogroup" aria-label="Acabado" className="flex gap-1 bg-gray-100 rounded-full p-1">
        {FINISHES.map((f) => (
          <button key={f.id} type="button" role="radio" aria-checked={p.finish === f.id} onClick={() => p.onFinish(f.id)}
            className={`min-h-[30px] px-3 rounded-full text-[13px] font-semibold ${p.finish === f.id ? "bg-white shadow-sm text-emerald-800" : "text-gray-600"}`}>{f.label}</button>
        ))}
      </div>
    </div>
  );
}

export function MobileColorBar({ style, onStyle, onDone, ...p }: ColorProps & { style: StoryStyle; onStyle: (s: StoryStyle) => void; onDone: () => void }) {
  const seg = (on: boolean) => `h-9 px-2.5 rounded-full text-[13px] font-semibold ${on ? "bg-white text-neutral-900" : "text-neutral-200"}`;
  return (
    <div className="h-full px-3 flex flex-col justify-center gap-1.5">
      <div className="flex items-center justify-between gap-2">
        <div role="radiogroup" aria-label="Acabado" className="flex bg-neutral-800 rounded-full p-1">
          {FINISHES.map((f) => <button key={f.id} type="button" role="radio" aria-checked={p.finish === f.id} onClick={() => p.onFinish(f.id)} className={seg(p.finish === f.id)}>{f.label}</button>)}
        </div>
        <button type="button" onClick={onDone} className="h-11 px-4 shrink-0 rounded-full bg-emerald-600 text-white text-sm font-semibold">Listo</button>
      </div>
      <div className="flex items-center justify-between gap-1">
        <Dots {...p} dark />
        <div role="radiogroup" aria-label="Estilo" className="flex bg-neutral-800 rounded-full p-1">
          {([["card", "Tarjeta"], ["panel", "Panel"]] as const).map(([id, label]) => <button key={id} type="button" role="radio" aria-checked={style === id} onClick={() => onStyle(id)} className={seg(style === id).replace("px-2.5", "px-2")}>{label}</button>)}
        </div>
      </div>
    </div>
  );
}
