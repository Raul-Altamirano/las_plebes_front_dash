// El esqueleto del banner: los huecos del formato con su medida, que se van llenando con fotos.
import { ImagePlus, Monitor, Smartphone } from "lucide-react";
import { FRAMES, frameLabel, type Frame, type Layout, type Slot } from "../../types/storefront";
import { FramedPhoto } from "./FramedPhoto";

export type Device = "desktop" | "mobile";

export function DeviceToggle({ device, onChange }: { device: Device; onChange: (d: Device) => void }) {
  return (
    <div className="inline-flex rounded-lg border border-gray-300 overflow-hidden" role="group" aria-label="Ver como">
      {([["desktop", Monitor, "Compu"], ["mobile", Smartphone, "Celular"]] as const).map(([v, Icon, label]) => (
        <button key={v} type="button" aria-pressed={device === v} onClick={() => onChange(v)} className={`px-3 py-1.5 text-sm inline-flex items-center gap-1.5 ${device === v ? "bg-gray-900 text-white" : "bg-white text-gray-700 hover:bg-gray-50"}`}><Icon className="w-4 h-4" />{label}</button>
      ))}
    </div>
  );
}

export function SlotButton({ slot, frame, label, disabled, onClick, mobile = false, fill = false }: {
  slot: Slot | null; frame: Frame; label: string; disabled?: boolean; onClick?: () => void; mobile?: boolean; fill?: boolean;
}) {
  const useMobile = mobile && !!slot?.mobileImageUrl;
  return (
    <button type="button" onClick={onClick} disabled={disabled || !onClick} aria-label={slot ? `Editar ${label}` : `Agregar ${label}`}
      style={fill ? undefined : { aspectRatio: FRAMES[frame].ratio }}
      className={`relative block w-full rounded-lg overflow-hidden focus-visible:ring-2 focus-visible:ring-emerald-500 outline-none ${fill ? "h-full" : ""} ${
        slot ? "border border-gray-200 enabled:hover:ring-2 enabled:hover:ring-emerald-500"
             : "border-2 border-dashed border-emerald-300 bg-emerald-50 text-emerald-800 enabled:hover:bg-emerald-100"}`}>
      {slot ? (
        <FramedPhoto url={useMobile ? slot.mobileImageUrl! : slot.imageUrl} fit={slot.fit} alt={slot.alt}
          posX={useMobile ? slot.mobilePosX ?? 50 : slot.posX} posY={useMobile ? slot.mobilePosY ?? 50 : slot.posY} />
      ) : (
        <span className="absolute inset-0 flex flex-col items-center justify-center gap-0.5 p-1 text-center text-xs leading-tight">
          <ImagePlus className="w-5 h-5" />
          <span className="font-medium">{label}</span>
          <span className="hidden sm:block">{frameLabel(frame)}</span>
        </span>
      )}
    </button>
  );
}

export function LayoutPreview({ layout, slots, device, onPick, disabled }: {
  layout: Layout; slots: (Slot | null)[]; device: Device; onPick?: (index: number) => void; disabled?: boolean;
}) {
  const btn = (i: number, frame: Frame, fill = false) => (
    <SlotButton key={i} slot={slots[i] ?? null} frame={frame} fill={fill} mobile={device === "mobile"} disabled={disabled}
      label={layout === 1 ? "Foto" : `Foto ${i + 1}`} onClick={onPick && (() => onPick(i))} />
  );

  if (device === "mobile") {
    return (
      <div className="w-[300px] max-w-full mx-auto border border-gray-300 rounded-2xl p-3 pr-0 overflow-hidden bg-white">
        {layout === 1
          ? <div className="pr-3">{btn(0, "tall")}</div>
          : <div className="flex gap-2 overflow-x-auto pb-1">{Array.from({ length: layout }, (_, i) => <div key={i} className="w-[72%] shrink-0">{btn(i, "tall")}</div>)}</div>}
      </div>
    );
  }
  if (layout === 1) return btn(0, "wide");
  if (layout === 5) {
    // 1 grande y 4 chicas: la proporción total deja a las 5 muy cerca de 4:5
    return (
      <div className="grid grid-cols-[2fr_1fr_1fr] grid-rows-2 gap-2" style={{ aspectRatio: 8 / 5 }}>
        <div className="row-span-2 min-h-0">{btn(0, "tall", true)}</div>
        {[1, 2, 3, 4].map((i) => <div key={i} className="min-h-0">{btn(i, "tall", true)}</div>)}
      </div>
    );
  }
  return <div className={`grid gap-2 ${layout === 3 ? "grid-cols-3" : "grid-cols-4"}`}>{Array.from({ length: layout }, (_, i) => btn(i, "tall"))}</div>;
}

/** Dibujo chiquito del formato, para escogerlo */
export function LayoutIcon({ layout }: { layout: Layout }) {
  const c = "bg-current rounded-[2px]";
  if (layout === 1) return <span className={`block w-full h-8 ${c}`} />;
  if (layout === 5) return (
    <span className="grid grid-cols-[2fr_1fr_1fr] grid-rows-2 gap-0.5 w-full h-8"><span className={`row-span-2 ${c}`} />{[0, 1, 2, 3].map((i) => <span key={i} className={c} />)}</span>
  );
  return <span className="flex gap-0.5 w-full h-8">{Array.from({ length: layout }, (_, i) => <span key={i} className={`flex-1 ${c}`} />)}</span>;
}
